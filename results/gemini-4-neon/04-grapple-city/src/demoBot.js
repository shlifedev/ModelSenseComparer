// Autonomous ?demo=1 showcase bot:
// Flies endlessly (60s+) across the city without ever touching the ground,
// reliably showcasing Pendulum Swings, Wall-Running + Wall-Kicks, and High-Speed Dives!

import { PHYSICS, STATES } from './config.js';
import { findBestGrappleTarget } from './targeting.js';

export class DemoBot {
  constructor(city) {
    this.city = city;
    this.reset();
  }

  reset() {
    this.elapsed = 0;
    this.touchedGround = false;
    this.minY = Infinity;
    this.swingCount = 0;
    this.wallRunCount = 0;
    this.diveCount = 0;
    this.swingTime = 0;
    this.wallRunTime = 0;
    this.diveTime = 0;
    this.distanceTraveled = 0;

    this.prevState = STATES.AIR;
    this.prevX = 0;
    this.prevY = 0;
    this.prevZ = 0;

    this.desiredHeading = 0; // radians, 0 = -Z
    this.swingTimer = 0;
    this.diveCooldown = 4.5;
    this.wallSeekCooldown = 3.0;
    this.activeDiveTimer = 0;
    this.releaseCooldown = 0;
    this.wallTarget = null;
    this.waypointIdx = 0;

    // Scenic urban flight loop threading through tall Financial -> Midtown -> Redev -> Financial canyons
    this.waypoints = [
      [25, -240],
      [240, -280],
      [350, -40],
      [280, 220],
      [40, 320],
      [-210, 240],
      [-320, -20],
      [-230, -260],
    ];
  }

  /** Choose a dramatic high airborne start in the Financial Core skyscraper canyon. */
  getStartState() {
    let sx = 0, sy = 96, sz = 40;
    const pen = this.city.getBuildingPenetration(sx, sy, sz, -8);
    if (pen.depth > 0 && pen.building) {
      sy = Math.max(sy, pen.building.maxY + 18);
    }
    return { x: sx, y: sy, z: sz, yaw: 0, vx: 3, vy: 4, vz: -26 };
  }

  initPlayer(player, chaseCam) {
    this.reset();
    const st = this.getStartState();
    player.reset(st.x, st.y, st.z, st.yaw);
    player.vx = st.vx;
    player.vy = st.vy;
    player.vz = st.vz;
    chaseCam.reset(st.yaw, -0.14);
    this.prevX = player.x;
    this.prevY = player.y;
    this.prevZ = player.z;
    this._publishTelemetry(player);
  }

  /**
   * Scan nearby tall skyscraper facades to find an ideal side wall to stylishly wall-run along!
   */
  _findNearbyWallRunTarget(player, fwdX, fwdZ) {
    const cands = this.city.queryXZ(player.x - 36, player.x + 36, player.z - 36, player.z + 36);
    let best = null;
    let bestScore = -1e9;

    for (let i = 0; i < cands.length; i++) {
      const b = cands[i];
      // Need a tall, clean skyscraper facade spanning well above and below our current altitude
      if (b.maxY < player.y + 14 || b.minY > player.y - 12) continue;
      if (b.w < 14 || b.d < 14) continue;

      const dx = b.cx - player.x;
      const dz = b.cz - player.z;
      const fwdDist = dx * fwdX + dz * fwdZ;
      if (fwdDist < 4 || fwdDist > 34) continue;

      // Check closest wall face distance
      const clampedX = Math.max(b.minX, Math.min(b.maxX, player.x));
      const clampedZ = Math.max(b.minZ, Math.min(b.maxZ, player.z));
      const faceDist = Math.hypot(player.x - clampedX, player.z - clampedZ);
      if (faceDist < 1.2 || faceDist > 22) continue;

      // Choose a point grazing the side face slightly ahead of player
      const tx = clampedX + fwdX * 8;
      const tz = clampedZ + fwdZ * 8;
      const score = 30 - faceDist + (b.maxY - player.y) * 0.12;
      if (score > bestScore) {
        bestScore = score;
        best = { b, tx, tz, faceDist };
      }
    }
    return best;
  }

  /**
   * High-reliability building anchor finder for the bot (searches forward first, then full 360 if low!).
   */
  _findEmergencyOrForwardAnchor(player, aimX, aimY, aimZ, urgent) {
    // Try primary forward targeting first
    const primary = findBestGrappleTarget(
      this.city,
      player.x, player.y + 0.35, player.z,
      player.vx, player.vy, player.vz,
      aimX, aimY, aimZ,
      aimX, aimZ,
      { preferHigh: true }
    );
    if (primary && (!urgent || primary.y > player.y + 10)) {
      return primary;
    }

    // Broad scan across 8 azimuth directions tilted upward (+35 deg) to guarantee a real building anchor!
    let best = primary;
    let bestVal = primary ? primary.y - player.y : -1e9;
    const baseYaw = Math.atan2(-aimX, -aimZ);
    const offsets = [0, 0.55, -0.55, 1.15, -1.15, 1.85, -1.85, Math.PI];

    for (let i = 0; i < offsets.length; i++) {
      const yw = baseYaw + offsets[i];
      const cosP = Math.cos(0.55);
      const ax = -Math.sin(yw) * cosP;
      const ay = Math.sin(0.55);
      const az = -Math.cos(yw) * cosP;
      const cand = findBestGrappleTarget(
        this.city,
        player.x, player.y + 0.35, player.z,
        player.vx, player.vy, player.vz,
        ax, ay, az,
        ax, az,
        { preferHigh: true }
      );
      if (cand) {
        const alignBonus = Math.cos(offsets[i]) * 18;
        const val = (cand.y - player.y) + alignBonus - Math.abs(cand.dist - 55) * 0.25;
        if (val > bestVal) {
          bestVal = val;
          best = cand;
        }
      }
    }
    return best;
  }

  /**
   * Generate natural physics control input for the current frame.
   */
  computeInput(dt, player, chaseCam) {
    this.elapsed += dt;
    this.diveCooldown = Math.max(0, this.diveCooldown - dt);
    this.wallSeekCooldown = Math.max(0, this.wallSeekCooldown - dt);
    this.releaseCooldown = Math.max(0, this.releaseCooldown - dt);

    // Track distance & move stats
    const dStep = Math.hypot(player.x - this.prevX, player.y - this.prevY, player.z - this.prevZ);
    this.distanceTraveled += dStep;
    this.prevX = player.x;
    this.prevY = player.y;
    this.prevZ = player.z;

    if (player.y < this.minY) this.minY = player.y;
    if (player.grounded || player.y <= PHYSICS.PLAYER_HALF_H + 0.35) {
      this.touchedGround = true;
    }

    if (player.state === STATES.SWING) this.swingTime += dt;
    else if (player.state === STATES.WALL_RUN) this.wallRunTime += dt;
    else if (player.state === STATES.DIVE) this.diveTime += dt;

    if (player.state !== this.prevState) {
      if (player.state === STATES.SWING) this.swingCount++;
      else if (player.state === STATES.WALL_RUN) this.wallRunCount++;
      else if (player.state === STATES.DIVE) this.diveCount++;
      this.prevState = player.state;
    }

    // Advance scenic waypoint loop inside the skyscraper canyons
    const wp = this.waypoints[this.waypointIdx];
    const distToWp = Math.hypot(wp[0] - player.x, wp[1] - player.z);
    if (distToWp < 120) {
      this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
    }
    const targetWp = this.waypoints[this.waypointIdx];
    const toWpX = targetWp[0] - player.x;
    const toWpZ = targetWp[1] - player.z;
    const toWpLen = Math.hypot(toWpX, toWpZ) || 1;
    const navX = toWpX / toWpLen;
    const navZ = toWpZ / toWpLen;
    const navYaw = Math.atan2(-navX, -navZ);

    // Smooth desired heading
    let dH = navYaw - this.desiredHeading;
    while (dH > Math.PI) dH -= Math.PI * 2;
    while (dH < -Math.PI) dH += Math.PI * 2;
    this.desiredHeading += dH * Math.min(1, dt * 2.2);

    const fwdX = -Math.sin(this.desiredHeading);
    const fwdZ = -Math.cos(this.desiredHeading);

    // Control signals
    let moveX = 0;
    let moveZ = 1.0;
    let grapple = false;
    let reel = false;
    let jump = false;
    let dash = false;
    let dive = false;

    const aimYaw = this.desiredHeading;
    let aimPitch = 0.28;
    let aimX = -Math.sin(aimYaw) * Math.cos(aimPitch);
    let aimY = Math.sin(aimPitch);
    let aimZ = -Math.cos(aimYaw) * Math.cos(aimPitch);

    const urgentLow = player.y < 38 || (player.y < 52 && player.vy < -12);

    // --- 1. ACTIVE WALL-RUN BEHAVIOR ---
    if (player.state === STATES.WALL_RUN) {
      this.wallTarget = null;
      moveZ = 1.0;
      // Run dramatically across the glass facade for ~0.85s, then execute a high Wall-Kick!
      if (player.wallRunTimer > 0.85 || player.y < 28) {
        jump = true;
        this.wallSeekCooldown = 8.5;
      }
    }
    // --- 2. ACTIVE DIVE BEHAVIOR ---
    else if (player.state === STATES.DIVE) {
      this.activeDiveTimer += dt;
      // Hold dive for thrilling speed gain while safely above floor (y > 46m), then slingshot into swing!
      if (player.y > 46 && this.activeDiveTimer < 1.65) {
        dive = true;
        aimPitch = -0.35;
      } else {
        dive = false;
        this.diveCooldown = 11.0;
        this.activeDiveTimer = 0;
        // Immediately fire grapple at bottom of dive to convert huge dive speed into swing!
        const anchor = this._findEmergencyOrForwardAnchor(player, fwdX * 0.85, 0.52, fwdZ * 0.85, true);
        if (anchor) {
          player.attachRopeToAnchor(anchor);
          grapple = true;
          reel = true;
          this.swingTimer = 0;
        } else if (player.airDashCharges > 0) {
          aimPitch = 0.45;
          dash = true;
        }
      }
    }
    // --- 3. ACTIVE SWING BEHAVIOR ---
    else if (player.state === STATES.SWING && player.ropeActive) {
      this.swingTimer += dt;
      grapple = true;

      const pivot = player.getActivePivot();
      const relY = pivot ? pivot.y - player.y : 20;

      // Reel in through bottom & climb when low or building huge momentum!
      if (player.y < 68 || player.speed < 34 || this.swingTimer > 0.55) {
        reel = true;
      }

      // Optimal release timing: swinging upward with solid speed & altitude -> Swing-Launch Jump!
      const goodAltitude = player.y > 48;
      const risingWell = player.vy > 7.5 && player.speed > 24;
      const tooLong = this.swingTimer > 2.4 && player.y > 42 && player.vy > 1.5;
      const pastPivot = pivot && ((player.x - pivot.x) * fwdX + (player.z - pivot.z) * fwdZ > 8);

      if ((goodAltitude && risingWell && (this.swingTimer > 0.85 || pastPivot)) || tooLong || (relY < 8 && player.y > 55)) {
        jump = true;   // triggers juicy Swing-Launch Release!
        grapple = false;
        reel = false;
        this.releaseCooldown = 0.42;
        this.swingTimer = 0;
      }
    }
    // --- 4. AIRBORNE DECISION: DIVE vs WALL-RUN SEEK vs NEXT SWING ---
    else {
      // Priority A: Safety altitude rescue (NEVER let bot get close to the ground!)
      if (urgentLow) {
        const rescue = this._findEmergencyOrForwardAnchor(player, fwdX * 0.8, 0.60, fwdZ * 0.8, true);
        if (rescue) {
          player.attachRopeToAnchor(rescue);
          grapple = true;
          reel = true;
          this.swingTimer = 0;
        } else if (player.airDashCharges > 0) {
          aimPitch = 0.55;
          dash = true;
        }
      }
      // Priority B: Showcase High-Speed Dive when soaring high with open canyon below!
      else if (
        this.diveCooldown <= 0 &&
        player.y > 76 &&
        player.vy < 4 &&
        this.releaseCooldown <= 0
      ) {
        // Check open space straight below before diving
        const belowClear = this.city.getSupportHeightAt(player.x + player.vx * 0.7, player.z + player.vz * 0.7);
        if (player.y - belowClear > 52) {
          dive = true;
          this.activeDiveTimer = 0;
        }
      }
      // Priority C: Showcase Wall-Run when gliding near a tall glass skyscraper facade!
      else if (
        this.wallSeekCooldown <= 0 &&
        player.y > 40 &&
        player.y < 145 &&
        player.vy > -11 &&
        player.speed > 12
      ) {
        const wallCand = this._findNearbyWallRunTarget(player, fwdX, fwdZ);
        if (wallCand) {
          this.wallTarget = wallCand;
          // Steer cleanly into the side of the skyscraper facade to latch onto Wall-Run!
          const tx = wallCand.tx - player.x;
          const tz = wallCand.tz - player.z;
          const tLen = Math.hypot(tx, tz) || 1;
          const camRightX = Math.cos(chaseCam.yaw);
          const camRightZ = -Math.sin(chaseCam.yaw);
          const camFwdX = -Math.sin(chaseCam.yaw);
          const camFwdZ = -Math.cos(chaseCam.yaw);
          moveX = Math.max(-1, Math.min(1, ((tx / tLen) * camRightX + (tz / tLen) * camRightZ) * 1.6));
          moveZ = Math.max(-1, Math.min(1, ((tx / tLen) * camFwdX + (tz / tLen) * camFwdZ) * 1.4));
          // Use air dash to zip smoothly onto the facade if slightly far
          if (wallCand.faceDist > 9 && wallCand.faceDist < 19 && player.airDashCharges > 0 && player.y > 46) {
            aimX = tx / tLen;
            aimY = 0.08;
            aimZ = tz / tLen;
            dash = true;
          }
        }
      }

      // Priority D: Latch next glorious pendulum swing once falling or losing altitude!
      if (!dive && !grapple && this.releaseCooldown <= 0 && (player.vy < -2.5 || player.y < 60)) {
        const anchor = this._findEmergencyOrForwardAnchor(player, fwdX * 0.85, 0.48, fwdZ * 0.85, player.y < 52);
        if (anchor && anchor.y > player.y + 8) {
          player.attachRopeToAnchor(anchor);
          grapple = true;
          reel = player.y < 64;
          this.swingTimer = 0;
        } else if (player.airDashCharges > 0 && player.y < 50) {
          aimPitch = 0.45;
          dash = true;
        }
      }
    }

    // Recompute normalized aim vector
    const aLen = Math.hypot(aimX, aimY, aimZ) || 1;
    aimX /= aLen; aimY /= aLen; aimZ /= aLen;

    this._publishTelemetry(player);

    return {
      moveX,
      moveZ,
      aimX,
      aimY,
      aimZ,
      camYaw: chaseCam.yaw,
      grapple,
      reel,
      jump,
      dash,
      dive,
    };
  }

  _publishTelemetry(player) {
    window.__demo = {
      active: true,
      elapsed: +this.elapsed.toFixed(2),
      touchedGround: this.touchedGround,
      minY: this.minY === Infinity ? +player.y.toFixed(2) : +this.minY.toFixed(2),
      swingCount: this.swingCount,
      wallRunCount: this.wallRunCount,
      diveCount: this.diveCount,
      swingTime: +this.swingTime.toFixed(2),
      wallRunTime: +this.wallRunTime.toFixed(2),
      diveTime: +this.diveTime.toFixed(2),
      distanceTraveled: Math.round(this.distanceTraveled),
      state: player.state,
      speedKmh: Math.round(player.speed * 3.6),
    };
  }
}
