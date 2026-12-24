// Speed-reactive, zero-nausea third-person chase camera with multi-ray building anti-clipping.

import * as THREE from 'three';
import { CAMERA_CFG, STATES } from './config.js';

export class ChaseCamera {
  constructor(city, aspect = 16 / 9) {
    this.city = city;
    this.camera = new THREE.PerspectiveCamera(CAMERA_CFG.BASE_FOV, aspect, 0.2, 2600);

    this.yaw = 0;
    this.pitch = -0.14;
    this.fov = CAMERA_CFG.BASE_FOV;
    this.dist = CAMERA_CFG.BASE_DIST;
    this.currentDist = CAMERA_CFG.BASE_DIST;
    this.roll = 0;

    this.lookAheadX = 0;
    this.lookAheadY = 0;
    this.lookAheadZ = 0;
    this.manualLookIdle = 0;

    this.aimDir = new THREE.Vector3(0, 0, -1);
    this._pivot = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();
    this._lookAt = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
  }

  resize(width, height) {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  reset(yaw = 0, pitch = -0.14) {
    this.yaw = yaw;
    this.pitch = pitch;
    this.fov = CAMERA_CFG.BASE_FOV;
    this.dist = CAMERA_CFG.BASE_DIST;
    this.currentDist = CAMERA_CFG.BASE_DIST;
    this.roll = 0;
    this.lookAheadX = 0;
    this.lookAheadY = 0;
    this.lookAheadZ = 0;
    this.manualLookIdle = 0;
  }

  applyLookDelta(dYaw, dPitch) {
    if (Math.abs(dYaw) > 1e-5 || Math.abs(dPitch) > 1e-5) {
      this.yaw -= dYaw;
      this.pitch = Math.max(CAMERA_CFG.MIN_PITCH, Math.min(CAMERA_CFG.MAX_PITCH, this.pitch - dPitch));
      this.manualLookIdle = 0;
    }
  }

  getAimDirection(out = this.aimDir) {
    const cosP = Math.cos(this.pitch);
    out.set(
      -Math.sin(this.yaw) * cosP,
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * cosP
    ).normalize();
    return out;
  }

  update(dt, player, autoAlign = false) {
    const safeDt = Math.min(Math.max(dt, 1e-4), 0.05);
    this.manualLookIdle += safeDt;

    const speed = player.speed;
    const hSpeed = Math.hypot(player.vx, player.vz);

    // Gentle non-fighting velocity alignment when player hasn't touched look for > 0.7s (or during demo mode)
    if ((autoAlign || this.manualLookIdle > 0.85) && hSpeed > 8.0) {
      const velYaw = Math.atan2(-player.vx, -player.vz);
      let dYaw = velYaw - this.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const alignRate = autoAlign ? 3.4 : 1.05;
      this.yaw += dYaw * (1 - Math.exp(-safeDt * alignRate));

      if (autoAlign) {
        const targetPitch = player.state === STATES.DIVE ? -0.45 : (player.vy > 8 ? 0.08 : -0.12);
        this.pitch += (targetPitch - this.pitch) * (1 - Math.exp(-safeDt * 2.5));
      }
    }

    // 1. Speed-reactive FOV (critically smoothed -> exhilarating without nausea)
    const speedNorm = Math.min(1, Math.max(0, (speed - 10) / 52));
    const stateFovBonus =
      player.state === STATES.DIVE ? 7.5 :
      player.state === STATES.AIR_DASH ? 9.5 :
      player.state === STATES.SWING && player.reeling ? 4.5 : 0;
    const targetFov = Math.min(
      CAMERA_CFG.MAX_FOV,
      CAMERA_CFG.BASE_FOV + speedNorm * (CAMERA_CFG.MAX_FOV - CAMERA_CFG.BASE_FOV - 4) + stateFovBonus
    );
    this.fov += (targetFov - this.fov) * (1 - Math.exp(-safeDt * 5.2));
    if (Math.abs(this.camera.fov - this.fov) > 0.02) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }

    // 2. Speed-reactive follow distance
    const swingDistBonus = player.state === STATES.SWING ? 1.15 : (player.state === STATES.DIVE ? 0.85 : 0);
    const targetDist = Math.min(
      CAMERA_CFG.MAX_DIST,
      CAMERA_CFG.BASE_DIST + speedNorm * 2.1 + swingDistBonus
    );
    this.dist += (targetDist - this.dist) * (1 - Math.exp(-safeDt * 4.5));

    // 3. Subtle anti-nausea Dutch roll (strictly clamped & smoothly damped!)
    let targetRoll = 0;
    const camRightX = Math.cos(this.yaw);
    const camRightZ = -Math.sin(this.yaw);
    if (player.state === STATES.WALL_RUN) {
      targetRoll = player.wallSide * CAMERA_CFG.WALL_ROLL_RAD;
    } else if (player.state === STATES.SWING || speed > 14) {
      const latAcc = player.ax * camRightX + player.az * camRightZ;
      targetRoll = Math.max(
        -CAMERA_CFG.MAX_ROLL_RAD,
        Math.min(CAMERA_CFG.MAX_ROLL_RAD, -latAcc * 0.0042)
      );
    }
    this.roll += (targetRoll - this.roll) * (1 - Math.exp(-safeDt * 4.2));

    // 4. Smooth subtle look-ahead offset so skyline & upcoming turns frame cleanly
    const laScale = Math.min(1.9, speed * 0.036);
    const invSpd = speed > 1 ? 1 / speed : 0;
    const tLaX = player.vx * invSpd * laScale;
    const tLaY = Math.max(-0.9, Math.min(1.2, player.vy * invSpd * laScale * 0.6));
    const tLaZ = player.vz * invSpd * laScale;
    const laAlpha = 1 - Math.exp(-safeDt * 5.5);
    this.lookAheadX += (tLaX - this.lookAheadX) * laAlpha;
    this.lookAheadY += (tLaY - this.lookAheadY) * laAlpha;
    this.lookAheadZ += (tLaZ - this.lookAheadZ) * laAlpha;

    // Pivot sits slightly above head so the character frames cleanly below the center reticle
    this._pivot.set(
      player.x,
      player.y + CAMERA_CFG.HEIGHT_OFFSET * 0.92,
      player.z
    );

    const aim = this.getAimDirection();
    // Desired camera position behind aim ray
    const backX = -aim.x;
    const backY = -aim.y;
    const backZ = -aim.z;

    // 5. Multi-ray anti-building-clipping spring arm (center + 4 frustum-corner rays!)
    this._right.set(camRightX, 0, camRightZ).normalize();
    this._up.crossVectors(this._right, aim).normalize();

    const probeOff = CAMERA_CFG.CAM_RADIUS * 0.85;
    const offsets = [
      [0, 0],
      [probeOff, probeOff],
      [-probeOff, probeOff],
      [probeOff, -probeOff],
      [-probeOff, -probeOff],
    ];

    let safeDist = this.dist;
    for (let i = 0; i < offsets.length; i++) {
      const ox = this._pivot.x + this._right.x * offsets[i][0] + this._up.x * offsets[i][1];
      const oy = this._pivot.y + this._right.y * offsets[i][0] + this._up.y * offsets[i][1];
      const oz = this._pivot.z + this._right.z * offsets[i][0] + this._up.z * offsets[i][1];

      const hit = this.city.raycast(ox, oy, oz, backX, backY, backZ, safeDist + CAMERA_CFG.CAM_RADIUS, -1, 0.05);
      if (hit) {
        safeDist = Math.min(safeDist, Math.max(0.95, hit.dist - CAMERA_CFG.CAM_RADIUS));
      }
    }

    // Also avoid clipping below ground y = 0.45
    if (backY < -1e-4) {
      const groundT = (0.45 - this._pivot.y) / backY;
      if (groundT > 0 && groundT < safeDist) {
        safeDist = Math.max(0.95, groundT);
      }
    }

    // Fast snap INWARD (zero building clipping!), smooth ease OUTWARD (no jarring pop!)
    if (safeDist < this.currentDist) {
      this.currentDist = safeDist;
    } else {
      this.currentDist += (safeDist - this.currentDist) * (1 - Math.exp(-safeDt * 7.5));
    }

    this._desiredPos.set(
      this._pivot.x + backX * this.currentDist,
      Math.max(0.45, this._pivot.y + backY * this.currentDist),
      this._pivot.z + backZ * this.currentDist
    );

    // Extra safety: if camera somehow sits inside any building AABB, push straight toward pivot
    const camPen = this.city.getBuildingPenetration(this._desiredPos.x, this._desiredPos.y, this._desiredPos.z, -0.15);
    if (camPen.depth > 0) {
      this._desiredPos.lerp(this._pivot, 0.55);
    }

    this.camera.position.copy(this._desiredPos);

    this._lookAt.set(
      this._pivot.x + aim.x * 16 + this.lookAheadX,
      this._pivot.y + aim.y * 16 + this.lookAheadY,
      this._pivot.z + aim.z * 16 + this.lookAheadZ
    );

    // Apply subtle banked up-vector
    this.camera.up.set(
      Math.sin(this.roll) * camRightX,
      Math.cos(this.roll),
      Math.sin(this.roll) * camRightZ
    );
    this.camera.lookAt(this._lookAt);
  }
}
