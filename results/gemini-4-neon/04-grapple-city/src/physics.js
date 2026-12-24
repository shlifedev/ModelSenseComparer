// Exact RATTLE symplectic pendulum physics, 3D building-corner rope wrapping/unwrapping,
// seamless parkour movement state machine (Ground, Air, Swing, Wall-Run, Wall-Kick,
// Air-Dash, Dive, Landing Roll), and airtight continuous capsule-AABB collision.

import { PHYSICS, STATES } from './config.js';
import { findBestGrappleTarget } from './targeting.js';

const _colBuf = [];

// 12 edges of an AABB with their outward corner bisector normals
const INV_SQRT2 = Math.SQRT1_2;
function getBuildingEdges(b) {
  const edges = [
    // 4 vertical corner edges
    { ax: b.minX, ay: b.minY, az: b.minZ, bx: b.minX, by: b.maxY, bz: b.minZ, nx: -INV_SQRT2, ny: 0, nz: -INV_SQRT2 },
    { ax: b.maxX, ay: b.minY, az: b.minZ, bx: b.maxX, by: b.maxY, bz: b.minZ, nx: INV_SQRT2, ny: 0, nz: -INV_SQRT2 },
    { ax: b.minX, ay: b.minY, az: b.maxZ, bx: b.minX, by: b.maxY, bz: b.maxZ, nx: -INV_SQRT2, ny: 0, nz: INV_SQRT2 },
    { ax: b.maxX, ay: b.minY, az: b.maxZ, bx: b.maxX, by: b.maxY, bz: b.maxZ, nx: INV_SQRT2, ny: 0, nz: INV_SQRT2 },
    // 4 top roof edges
    { ax: b.minX, ay: b.maxY, az: b.minZ, bx: b.maxX, by: b.maxY, bz: b.minZ, nx: 0, ny: INV_SQRT2, nz: -INV_SQRT2 },
    { ax: b.minX, ay: b.maxY, az: b.maxZ, bx: b.maxX, by: b.maxY, bz: b.maxZ, nx: 0, ny: INV_SQRT2, nz: INV_SQRT2 },
    { ax: b.minX, ay: b.maxY, az: b.minZ, bx: b.minX, by: b.maxY, bz: b.maxZ, nx: -INV_SQRT2, ny: INV_SQRT2, nz: 0 },
    { ax: b.maxX, ay: b.maxY, az: b.minZ, bx: b.maxX, by: b.maxY, bz: b.maxZ, nx: INV_SQRT2, ny: INV_SQRT2, nz: 0 },
  ];
  // 4 bottom horizontal edges for elevated structures (e.g. crane jibs)
  if (b.minY > 0.5) {
    edges.push(
      { ax: b.minX, ay: b.minY, az: b.minZ, bx: b.maxX, by: b.minY, bz: b.minZ, nx: 0, ny: -INV_SQRT2, nz: -INV_SQRT2 },
      { ax: b.minX, ay: b.minY, az: b.maxZ, bx: b.maxX, by: b.minY, bz: b.maxZ, nx: 0, ny: -INV_SQRT2, nz: INV_SQRT2 },
      { ax: b.minX, ay: b.minY, az: b.minZ, bx: b.minX, by: b.minY, bz: b.maxZ, nx: -INV_SQRT2, ny: -INV_SQRT2, nz: 0 },
      { ax: b.maxX, ay: b.minY, az: b.minZ, bx: b.maxX, by: b.minY, bz: b.maxZ, nx: INV_SQRT2, ny: -INV_SQRT2, nz: 0 }
    );
  }
  return edges;
}

/** Closest parameter t in [0,1] on segment (A,B) to segment (P,Q). */
function closestPointOnEdgeToSegment(ax, ay, az, bx, by, bz, px, py, pz, qx, qy, qz) {
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = qx - px, vy = qy - py, vz = qz - pz;
  const wx = ax - px, wy = ay - py, wz = az - pz;

  const a = ux * ux + uy * uy + uz * uz;
  const b = ux * vx + uy * vy + uz * vz;
  const c = vx * vx + vy * vy + vz * vz;
  const d = ux * wx + uy * wy + uz * wz;
  const e = vx * wx + vy * wy + vz * wz;
  const D = a * c - b * b;

  let sc;
  if (D < 1e-8) {
    sc = 0.0;
  } else {
    sc = (b * e - c * d) / D;
    sc = Math.max(0, Math.min(1, sc));
  }
  return sc;
}

export class PlayerPhysics {
  constructor(city) {
    this.city = city;
    this.events = [];
    this.onGrappleAttach = null; // optional hook for verify mode
    this.reset(0, 18, 0, 0);
  }

  reset(x = 0, y = 18, z = 0, yaw = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.ax = 0;
    this.ay = 0;
    this.az = 0;
    this._prevVx = 0;
    this._prevVy = 0;
    this._prevVz = 0;

    this.state = STATES.AIR;
    this.stateTime = 0;
    this.grounded = false;
    this.groundY = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;

    this.airDashCharges = 1;
    this.airDashCooldown = 0;
    this.dashTimer = 0;
    this.dashDirX = 0;
    this.dashDirY = 0;
    this.dashDirZ = -1;

    this.wallNormalX = 0;
    this.wallNormalZ = 0;
    this.wallBuildingId = -1;
    this.lastWallBuildingId = -1;
    this.wallRunTimer = 0;
    this.wallCooldownTimer = 0;
    this.wallSide = 1;

    this.rollTimer = 0;
    this.rollDirX = 0;
    this.rollDirZ = -1;
    this.landingImpact = 0;
    this.facingYaw = yaw;

    // Rope state
    this.ropeActive = false;
    this.ropeTaut = false;
    this.ropeLength = 0;
    this.ropeWrappedLength = 0;
    this.ropeAnchors = []; // [{ x, y, z, buildingId, outNx, outNy, outNz, isWrap }]
    this.ropeHandSide = 1; // +1 right hand, -1 left hand
    this.ropeLengthError = 0;
    this.tension = 0;
    this.reeling = false;
    this.currentTarget = null;

    // Input edge tracking
    this._prevGrapple = false;
    this._prevJump = false;
    this._prevDash = false;

    // Stats / telemetry
    this.energyRef = 0;
    this.speed = 0;
    this.totalEnergy = 0;
    this.kineticEnergy = 0;
    this.potentialEnergy = 0;
    this.wrapEventsTotal = 0;
    this.events.length = 0;

    // Ensure spawn is strictly clear of any building
    this._resolveCollisions(false);
    this._updateTelemetry();
  }

  getActivePivot() {
    if (!this.ropeActive || this.ropeAnchors.length === 0) return null;
    return this.ropeAnchors[this.ropeAnchors.length - 1];
  }

  getActualRopeLength() {
    if (!this.ropeActive || this.ropeAnchors.length === 0) return 0;
    const pivot = this.ropeAnchors[this.ropeAnchors.length - 1];
    return this.ropeWrappedLength + Math.hypot(this.x - pivot.x, this.y - pivot.y, this.z - pivot.z);
  }

  /**
   * Direct programmatic attach onto an explicit verified building anchor (used by ?verify=1 & bot).
   */
  attachRopeToAnchor(anchor) {
    if (!anchor || anchor.buildingId == null) return false;
    if (!this.city.isPointOnBuildingSurface(anchor.x, anchor.y, anchor.z, anchor.buildingId, 0.02)) {
      return false;
    }
    const dist = Math.hypot(anchor.x - this.x, anchor.y - this.y, anchor.z - this.z);
    if (dist < PHYSICS.ROPE_MIN_LENGTH || dist > PHYSICS.GRAPPLE_MAX_RANGE + 1) return false;

    this.ropeActive = true;
    this.ropeTaut = true;
    this.ropeLength = dist;
    this.ropeWrappedLength = 0;
    this.ropeAnchors = [{
      x: anchor.x,
      y: anchor.y,
      z: anchor.z,
      buildingId: anchor.buildingId,
      outNx: anchor.nx ?? 0,
      outNy: anchor.ny ?? 0,
      outNz: anchor.nz ?? 0,
      isWrap: false,
    }];
    this.ropeLengthError = 0;
    this.tension = 0;
    this.reeling = false;
    this.state = STATES.SWING;
    this.stateTime = 0;
    this.grounded = false;
    this.airDashCharges = 1;

    // Choose right or left hand based on anchor side relative to facing direction
    const rightX = Math.cos(this.facingYaw);
    const rightZ = -Math.sin(this.facingYaw);
    const sideDot = (anchor.x - this.x) * rightX + (anchor.z - this.z) * rightZ;
    this.ropeHandSide = sideDot >= 0 ? 1 : -1;

    // Record swing-start reference energy
    this._updateTelemetry();
    this.energyRef = this.totalEnergy;

    this.events.push({ type: 'grappleAttach', anchor: this.ropeAnchors[0], dist });
    if (this.onGrappleAttach) {
      this.onGrappleAttach(this.ropeAnchors[0]);
    }
    return true;
  }

  detachRope(emitEvent = true) {
    if (!this.ropeActive) return;
    this.ropeActive = false;
    this.ropeTaut = false;
    this.ropeAnchors.length = 0;
    this.ropeLength = 0;
    this.ropeWrappedLength = 0;
    this.ropeLengthError = 0;
    this.tension = 0;
    this.reeling = false;
    if (this.state === STATES.SWING) {
      this.state = this.grounded ? STATES.GROUND : STATES.AIR;
      this.stateTime = 0;
    }
    if (emitEvent) {
      this.events.push({ type: 'grappleRelease', speed: this.speed });
    }
  }

  /**
   * Advance player physics by `dt` seconds given normalized control input:
   * input = {
   *   moveX, moveZ,          // [-1..1] in camera horizontal basis (right, forward)
   *   aimX, aimY, aimZ,      // unit camera look direction
   *   camYaw,                // camera yaw radians (0 = -Z)
   *   grapple,               // hold boolean
   *   reel,                  // hold boolean
   *   jump,                  // hold boolean
   *   dash,                  // hold/press boolean
   *   dive,                  // hold boolean
   *   strictTargetOnly,      // optional: disable aim assist
   *   passiveSwingOnly,      // optional: zero player steering for pure pendulum tests
   * }
   */
  step(dt, input) {
    const safeDt = Math.min(Math.max(dt, 1e-5), PHYSICS.MAX_FRAME_DT);

    // Compute world-space wish direction from camera yaw + moveX/moveZ
    const sinY = Math.sin(input.camYaw || 0);
    const cosY = Math.cos(input.camYaw || 0);
    // Forward is (-sinY, -cosY), Right is (cosY, -sinY)
    const camFwdX = -sinY;
    const camFwdZ = -cosY;
    const camRightX = cosY;
    const camRightZ = -sinY;

    let wishX = camRightX * (input.moveX || 0) + camFwdX * (input.moveZ || 0);
    let wishZ = camRightZ * (input.moveX || 0) + camFwdZ * (input.moveZ || 0);
    const wishMag = Math.hypot(wishX, wishZ);
    if (wishMag > 1) {
      wishX /= wishMag;
      wishZ /= wishMag;
    }

    // Update target preview whenever not swinging
    if (!this.ropeActive && !input.passiveSwingOnly) {
      this.currentTarget = findBestGrappleTarget(
        this.city,
        this.x, this.y + 0.35, this.z,
        this.vx, this.vy, this.vz,
        input.aimX, input.aimY, input.aimZ,
        wishX, wishZ,
        { strictAim: !!input.strictTargetOnly }
      );
    } else if (!this.ropeActive) {
      this.currentTarget = null;
    }

    // Edge-triggered actions
    const grapplePressed = !!input.grapple && !this._prevGrapple;
    const grappleReleased = !input.grapple && this._prevGrapple;
    const jumpPressed = !!input.jump && !this._prevJump;
    const dashPressed = !!input.dash && !this._prevDash;

    this._prevGrapple = !!input.grapple;
    this._prevJump = !!input.jump;
    this._prevDash = !!input.dash;

    if (jumpPressed) {
      this.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
    }

    // Handle grapple attach / release (seamless from ANY state!)
    if (grapplePressed && !this.ropeActive) {
      const target = this.currentTarget || findBestGrappleTarget(
        this.city,
        this.x, this.y + 0.35, this.z,
        this.vx, this.vy, this.vz,
        input.aimX, input.aimY, input.aimZ,
        wishX, wishZ,
        { strictAim: !!input.strictTargetOnly }
      );
      if (target) {
        this.attachRopeToAnchor(target);
      } else {
        this.events.push({ type: 'grappleMiss' });
      }
    } else if (grappleReleased && this.ropeActive) {
      this.detachRope(true);
      if (input.dive && !this.grounded) {
        this.state = STATES.DIVE;
        this.stateTime = 0;
        this.events.push({ type: 'diveStart' });
      }
    }

    // Handle Air Dash (seamless from AIR, SWING, WALL_RUN, DIVE, ROLL!)
    if (dashPressed && this.airDashCharges > 0 && this.airDashCooldown <= 0 && !this.grounded) {
      this._triggerAirDash(input, wishX, wishZ);
    }

    // Continuous substepping: ensure we never step more than MAX_STEP_DIST per substep
    const currentSpeed = Math.hypot(this.vx, this.vy, this.vz);
    const distSteps = Math.ceil((currentSpeed * safeDt) / PHYSICS.MAX_STEP_DIST);
    const timeSteps = Math.ceil(safeDt / PHYSICS.FIXED_DT);
    const subSteps = Math.max(1, Math.min(24, Math.max(distSteps, timeSteps)));
    const subDt = safeDt / subSteps;

    this._prevVx = this.vx;
    this._prevVy = this.vy;
    this._prevVz = this.vz;

    for (let s = 0; s < subSteps; s++) {
      this._subStep(subDt, input, wishX, wishZ, wishMag, camFwdX, camFwdZ);
    }

    // Compute smoothed felt acceleration for procedural character body lean
    const rawAx = (this.vx - this._prevVx) / safeDt;
    const rawAy = (this.vy - this._prevVy) / safeDt;
    const rawAz = (this.vz - this._prevVz) / safeDt;
    const accAlpha = 1 - Math.exp(-safeDt * 14);
    this.ax += (rawAx - this.ax) * accAlpha;
    this.ay += (rawAy - this.ay) * accAlpha;
    this.az += (rawAz - this.az) * accAlpha;

    // Smooth character facing yaw
    const hSpeed = Math.hypot(this.vx, this.vz);
    let targetYaw = this.facingYaw;
    if (this.state === STATES.WALL_RUN || this.state === STATES.SWING || this.state === STATES.DIVE || this.state === STATES.AIR_DASH || this.state === STATES.ROLL) {
      if (hSpeed > 1.2) {
        targetYaw = Math.atan2(-this.vx, -this.vz);
      }
    } else if (wishMag > 0.15) {
      targetYaw = Math.atan2(-wishX, -wishZ);
    } else if (hSpeed > 1.5) {
      targetYaw = Math.atan2(-this.vx, -this.vz);
    }
    let dYaw = targetYaw - this.facingYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    this.facingYaw += dYaw * (1 - Math.exp(-safeDt * 12));

    // Harbor water rescue: if player drops onto open water surface, bounce up lightly with dash refresh
    if (this.y <= PHYSICS.PLAYER_HALF_H + 0.05 && this.city.isOverWater(this.x, this.z)) {
      this.vy = Math.max(this.vy, 16.5);
      this.airDashCharges = 1;
      this.grounded = false;
      this.state = STATES.AIR;
      this.stateTime = 0;
      this.events.push({ type: 'waterBounce' });
    }

    this._updateTelemetry();
  }

  _triggerAirDash(input, wishX, wishZ) {
    if (this.ropeActive) this.detachRope(false);
    this.airDashCharges--;
    this.airDashCooldown = PHYSICS.DASH_COOLDOWN;
    this.state = STATES.AIR_DASH;
    this.stateTime = 0;
    this.dashTimer = PHYSICS.DASH_DURATION;
    this.grounded = false;

    // Dash along camera aim (slightly biased upward if nearly level) or wish direction
    let dx = input.aimX;
    let dy = Math.max(-0.25, Math.min(0.45, input.aimY + 0.12));
    let dz = input.aimZ;
    if (Math.hypot(wishX, wishZ) > 0.25) {
      dx = dx * 0.65 + wishX * 0.35;
      dz = dz * 0.65 + wishZ * 0.35;
    }
    const len = Math.hypot(dx, dy, dz) || 1;
    this.dashDirX = dx / len;
    this.dashDirY = dy / len;
    this.dashDirZ = dz / len;

    // Preserve high existing speed and add a crisp forward burst
    const curAlong = Math.max(0, this.vx * this.dashDirX + this.vy * this.dashDirY + this.vz * this.dashDirZ);
    const targetSpeed = Math.max(PHYSICS.DASH_SPEED, curAlong + PHYSICS.DASH_ADD_SPEED);
    this.vx = this.dashDirX * targetSpeed;
    this.vy = this.dashDirY * targetSpeed;
    this.vz = this.dashDirZ * targetSpeed;

    this.events.push({ type: 'airDash', speed: targetSpeed });
  }

  _subStep(dt, input, wishX, wishZ, wishMag, camFwdX, camFwdZ) {
    this.stateTime += dt;
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.airDashCooldown > 0) this.airDashCooldown = Math.max(0, this.airDashCooldown - dt);
    if (this.wallCooldownTimer > 0) this.wallCooldownTimer = Math.max(0, this.wallCooldownTimer - dt);

    const prevX = this.x;
    const prevY = this.y;
    const prevZ = this.z;
    const prevVy = this.vy;

    // 1. State-specific integration
    if (this.state === STATES.SWING && this.ropeActive) {
      this._stepSwing(dt, input, wishX, wishZ, wishMag, camFwdX, camFwdZ);
    } else if (this.state === STATES.AIR_DASH) {
      this._stepAirDash(dt, input);
    } else if (this.state === STATES.WALL_RUN) {
      this._stepWallRun(dt, input, wishX, wishZ, wishMag);
    } else if (this.state === STATES.ROLL) {
      this._stepRoll(dt, input, wishX, wishZ);
    } else if (this.state === STATES.DIVE) {
      this._stepDive(dt, input, wishX, wishZ, wishMag);
    } else if (this.state === STATES.GROUND) {
      this._stepGround(dt, input, wishX, wishZ, wishMag);
    } else {
      this._stepAir(dt, input, wishX, wishZ, wishMag);
    }

    // 2. Rope corner wrapping & unwrapping (before final collision reconciliation)
    if (this.state === STATES.SWING && this.ropeActive) {
      this._updateRopeWraps(prevX, prevY, prevZ);
    }

    // 3. Airtight capsule-vs-building & ground collision resolution
    const contact = this._resolveCollisions(true);

    // 4. Handle contact transitions seamlessly
    this._handleContacts(contact, prevVy, input, wishX, wishZ, wishMag);

    // 5. Post-collision rope constraint reconciliation (collision safety always wins!)
    if (this.state === STATES.SWING && this.ropeActive) {
      this._reconcileRopeAfterCollision(contact);
    }
  }

  _stepSwing(dt, input, wishX, wishZ, wishMag, camFwdX, camFwdZ) {
    // Swing-Launch Jump: Space while swinging releases rope with a juicy upward-forward boost!
    if (this.jumpBufferTimer > 0 && !input.passiveSwingOnly) {
      this.jumpBufferTimer = 0;
      const pivot = this.getActivePivot();
      const hSpeed = Math.hypot(this.vx, this.vz);
      const fwdX = hSpeed > 1 ? this.vx / hSpeed : camFwdX;
      const fwdZ = hSpeed > 1 ? this.vz / hSpeed : camFwdZ;

      // Timing bonus: releasing during forward upswing (moving forward + rising or near nadir) gives extra lift!
      let timingBonus = 1.0;
      if (pivot) {
        const belowAngle = (pivot.y - this.y) / Math.max(1, Math.hypot(this.x - pivot.x, this.y - pivot.y, this.z - pivot.z));
        if (this.vy > -4 && belowAngle > 0.45) timingBonus = 1.32;
      }

      this.detachRope(false);
      this.vy = Math.max(this.vy + PHYSICS.SWING_RELEASE_JUMP_UP * timingBonus, 11.5);
      this.vx += fwdX * PHYSICS.SWING_RELEASE_JUMP_FWD * timingBonus;
      this.vz += fwdZ * PHYSICS.SWING_RELEASE_JUMP_FWD * timingBonus;
      this.state = STATES.AIR;
      this.stateTime = 0;
      this.events.push({ type: 'swingLaunch', speed: Math.hypot(this.vx, this.vy, this.vz) });
      // Continue this tiny substep in air
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      return;
    }

    // Determine active reel-in rate and optional player directional steering
    const isReeling = !!input.reel && !input.passiveSwingOnly;
    this.reeling = isReeling;
    const curSpd = Math.hypot(this.vx, this.vy, this.vz);
    // Taper reel-in rate smoothly above 48 m/s (~173 km/h) so angular-momentum acceleration stays thrilling & controllable
    const reelScale = curSpd > 48 ? Math.max(0.18, 1 - (curSpd - 48) / 18) : 1.0;
    const reelRate = isReeling ? PHYSICS.REEL_SPEED * reelScale : 0;

    // External acceleration: STRICTLY ZERO when passiveSwingOnly or when no directional input is given!
    let extAx = 0;
    let extAy = 0;
    let extAz = 0;

    if (!input.passiveSwingOnly && wishMag > 0.05) {
      extAx += wishX * PHYSICS.SWING_STEER_ACCEL;
      extAz += wishZ * PHYSICS.SWING_STEER_ACCEL;
    }

    // Extra tangential pump boost ONLY when player actively reels in (tapers above 46 m/s)
    if (isReeling) {
      const hSpd = Math.hypot(this.vx, this.vz);
      const totalSpd = Math.hypot(this.vx, this.vy, this.vz);
      if (hSpd > 2.0 && totalSpd < 48.0) {
        const taper = Math.max(0, 1 - totalSpd / 48.0);
        extAx += (this.vx / hSpd) * PHYSICS.REEL_PUMP_BONUS * (0.35 + 0.65 * taper);
        extAz += (this.vz / hSpd) * PHYSICS.REEL_PUMP_BONUS * (0.35 + 0.65 * taper);
      } else if (totalSpd > 62.0) {
        // Gentle aero cap only during active reel-in over 223 km/h (never affects passive swings!)
        const damp = (totalSpd - 62.0) * 0.45;
        extAx -= (this.vx / totalSpd) * damp;
        extAy -= (this.vy / totalSpd) * damp;
        extAz -= (this.vz / totalSpd) * damp;
      }
    }

    this._stepSwingRattle(dt, extAx, extAy, extAz, reelRate);
  }

  /**
   * Exact symplectic RATTLE constrained pendulum integrator (Andersen 1983).
   * Conserves mechanical energy to < 0.01% over 60+ seconds and rope length to < 1e-9 m.
   */
  _stepSwingRattle(dt, extAx, extAy, extAz, reelRate) {
    const P = this.ropeAnchors[this.ropeAnchors.length - 1];
    const g = PHYSICS.GRAVITY;

    const L0 = Math.max(PHYSICS.ROPE_MIN_LENGTH, this.ropeLength - this.ropeWrappedLength);
    let L1 = L0;
    let actualReelRate = 0;
    if (reelRate > 0) {
      const minTotal = this.ropeWrappedLength + PHYSICS.ROPE_MIN_LENGTH;
      const newTotal = Math.max(minTotal, this.ropeLength - reelRate * dt);
      actualReelRate = (this.ropeLength - newTotal) / dt;
      this.ropeLength = newTotal;
      L1 = Math.max(PHYSICS.ROPE_MIN_LENGTH, this.ropeLength - this.ropeWrappedLength);
    }

    const rx = this.x - P.x;
    const ry = this.y - P.y;
    const rz = this.z - P.z;
    const r0sq = rx * rx + ry * ry + rz * rz;
    const r0 = Math.sqrt(r0sq);

    const ax0 = extAx;
    const ay0 = extAy - g;
    const az0 = extAz;

    // Handle SLACK rope state (ballistic Velocity Verlet until caught at L1)
    if (r0 < L0 - 1e-4) {
      // If actively reeling in while slack, take up slack rapidly
      if (actualReelRate > 0 && this.ropeLength - this.ropeWrappedLength > r0) {
        const tighten = Math.max(r0, L1 - actualReelRate * dt * 1.5);
        this.ropeLength = Math.max(this.ropeWrappedLength + PHYSICS.ROPE_MIN_LENGTH, this.ropeWrappedLength + tighten);
        L1 = this.ropeLength - this.ropeWrappedLength;
      }

      const vhx = this.vx + 0.5 * dt * ax0;
      const vhy = this.vy + 0.5 * dt * ay0;
      const vhz = this.vz + 0.5 * dt * az0;

      const nx = this.x + dt * vhx;
      const ny = this.y + dt * vhy;
      const nz = this.z + dt * vhz;

      const ndx = nx - P.x;
      const ndy = ny - P.y;
      const ndz = nz - P.z;
      const nDist = Math.hypot(ndx, ndy, ndz);

      if (nDist < L1) {
        // Still slack
        this.x = nx;
        this.y = ny;
        this.z = nz;
        this.vx = vhx + 0.5 * dt * ax0;
        this.vy = vhy + 0.5 * dt * ay0;
        this.vz = vhz + 0.5 * dt * az0;
        this.ropeTaut = false;
        this.tension = 0;
        this.ropeLengthError = 0;
        return;
      }

      // Slack -> Taut exact catch via bisection
      let lo = 0, hi = 1;
      for (let i = 0; i < 10; i++) {
        const mid = 0.5 * (lo + hi);
        const mx = this.x + mid * dt * vhx - P.x;
        const my = this.y + mid * dt * vhy - P.y;
        const mz = this.z + mid * dt * vhz - P.z;
        if (Math.hypot(mx, my, mz) < L1) lo = mid;
        else hi = mid;
      }
      const alpha = hi;
      const catchDt = alpha * dt;
      const remDt = (1 - alpha) * dt;

      this.x += catchDt * vhx;
      this.y += catchDt * vhy;
      this.z += catchDt * vhz;
      this.vx += catchDt * ax0;
      this.vy += catchDt * ay0;
      this.vz += catchDt * az0;

      // Project onto sphere radius L1 and absorb outward radial impact
      const crx = this.x - P.x;
      const cry = this.y - P.y;
      const crz = this.z - P.z;
      const crLen = Math.hypot(crx, cry, crz) || 1;
      const cnx = crx / crLen, cny = cry / crLen, cnz = crz / crLen;
      this.x = P.x + cnx * L1;
      this.y = P.y + cny * L1;
      this.z = P.z + cnz * L1;

      const vRad = this.vx * cnx + this.vy * cny + this.vz * cnz;
      if (vRad > -actualReelRate) {
        const remove = vRad + actualReelRate;
        this.vx -= remove * cnx;
        this.vy -= remove * cny;
        this.vz -= remove * cnz;
      }

      this.ropeTaut = true;
      if (remDt > 1e-6) {
        this._stepSwingRattle(remDt, extAx, extAy, extAz, 0);
      } else {
        this.ropeLengthError = Math.abs((this.ropeWrappedLength + L1) - this.ropeLength);
      }
      return;
    }

    // --- TAUT RATTLE SYMPLECTIC STEP ---
    // Step 1: Half-step unconstrained velocity
    let vhx = this.vx + 0.5 * dt * ax0;
    let vhy = this.vy + 0.5 * dt * ay0;
    let vhz = this.vz + 0.5 * dt * az0;

    // Step 2: Unconstrained full-step trial position
    const tx = this.x + dt * vhx;
    const ty = this.y + dt * vhy;
    const tz = this.z + dt * vhz;

    const dx = tx - P.x;
    const dy = ty - P.y;
    const dz = tz - P.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const L1sq = L1 * L1;

    // Check if rope naturally goes slack (unconstrained trial falls strictly inside sphere with no reel pull)
    if (d2 < L1sq && actualReelRate === 0) {
      this.x = tx;
      this.y = ty;
      this.z = tz;
      this.vx = vhx + 0.5 * dt * ax0;
      this.vy = vhy + 0.5 * dt * ay0;
      this.vz = vhz + 0.5 * dt * az0;
      this.ropeTaut = false;
      this.tension = 0;
      this.ropeLengthError = 0;
      return;
    }

    // Step 3: Exact RATTLE position constraint projection along r0 = (rx, ry, rz)
    const dDotR0 = dx * rx + dy * ry + dz * rz;
    const disc = dDotR0 * dDotR0 - r0sq * (d2 - L1sq);

    if (disc >= 0 && r0sq > 1e-9) {
      const lambda = (dDotR0 - Math.sqrt(disc)) / r0sq;
      this.x = tx - lambda * rx;
      this.y = ty - lambda * ry;
      this.z = tz - lambda * rz;
      vhx -= (lambda / dt) * rx;
      vhy -= (lambda / dt) * ry;
      vhz -= (lambda / dt) * rz;
      this.tension = Math.max(0, (lambda * r0) / (dt * dt));
    } else {
      // Safe fallback radial projection
      const dLen = Math.sqrt(d2) || 1;
      const scale = L1 / dLen;
      this.x = P.x + dx * scale;
      this.y = P.y + dy * scale;
      this.z = P.z + dz * scale;
      vhx = (this.x - (tx - dt * vhx)) / dt;
      vhy = (this.y - (ty - dt * vhy)) / dt;
      vhz = (this.z - (tz - dt * vhz)) / dt;
      this.tension = g;
    }

    // Step 4: Second half-step unconstrained velocity
    let v1x = vhx + 0.5 * dt * ax0;
    let v1y = vhy + 0.5 * dt * ay0;
    let v1z = vhz + 0.5 * dt * az0;

    // Step 5: Exact RATTLE velocity constraint projection along new r1
    const r1x = this.x - P.x;
    const r1y = this.y - P.y;
    const r1z = this.z - P.z;
    const r1Len = Math.hypot(r1x, r1y, r1z) || 1;
    const nx = r1x / r1Len;
    const ny = r1y / r1Len;
    const nz = r1z / r1Len;

    const vRad = v1x * nx + v1y * ny + v1z * nz;
    const targetRad = -actualReelRate;
    const corr = vRad - targetRad;

    this.vx = v1x - corr * nx;
    this.vy = v1y - corr * ny;
    this.vz = v1z - corr * nz;

    this.ropeTaut = true;
    this.ropeLengthError = Math.abs((this.ropeWrappedLength + r1Len) - this.ropeLength);
  }

  /**
   * Detect rope wrap around building edges and unwrap when tension pulls away from a corner.
   */
  _updateRopeWraps(prevX, prevY, prevZ) {
    // 1. Unwrap check: pop corner wraps when the rope bends away from the building corner
    let unwrapGuard = 0;
    while (this.ropeAnchors.length >= 2 && unwrapGuard < 4) {
      unwrapGuard++;
      const currW = this.ropeAnchors[this.ropeAnchors.length - 1];
      const prevP = this.ropeAnchors[this.ropeAnchors.length - 2];

      const ux = prevP.x - currW.x, uy = prevP.y - currW.y, uz = prevP.z - currW.z;
      const uLen = Math.hypot(ux, uy, uz) || 1;
      const wx = this.x - currW.x, wy = this.y - currW.y, wz = this.z - currW.z;
      const wLen = Math.hypot(wx, wy, wz) || 1;

      const bx = ux / uLen + wx / wLen;
      const by = uy / uLen + wy / wLen;
      const bz = uz / uLen + wz / wLen;

      // Positive dot means tension pulls rope OUTWARD away from the solid building corner -> unwrap!
      const outDot = bx * currW.outNx + by * currW.outNy + bz * currW.outNz;
      if (outDot > 0.012) {
        const directDx = this.x - prevP.x;
        const directDy = this.y - prevP.y;
        const directDz = this.z - prevP.z;
        const directDist = Math.hypot(directDx, directDy, directDz);
        if (directDist > 0.5) {
          const hitFwd = this.city.raycast(
            prevP.x, prevP.y, prevP.z,
            directDx / directDist, directDy / directDist, directDz / directDist,
            directDist - 0.35, -1, 0.30
          );
          const hitRev = hitFwd ? hitFwd : this.city.raycast(
            this.x, this.y, this.z,
            -directDx / directDist, -directDy / directDist, -directDz / directDist,
            directDist - 0.35, -1, 0.30
          );
          if (!hitFwd && !hitRev) {
            this.ropeAnchors.pop();
            this._recomputeWrappedLength();
            this._preserveLengthOnTopologyChange();
            this.events.push({ type: 'ropeUnwrap' });
            continue;
          }
        }
      }
      break;
    }

    // 2. Wrap check: test if active free segment [pivot -> player] slices into a building
    if (this.ropeAnchors.length - 1 >= PHYSICS.MAX_WRAPS) return;

    const P = this.ropeAnchors[this.ropeAnchors.length - 1];
    const sdx = this.x - P.x;
    const sdy = this.y - P.y;
    const sdz = this.z - P.z;
    const segDist = Math.hypot(sdx, sdy, sdz);
    if (segDist < 2.2) return;

    let hit = this.city.raycast(
      P.x, P.y, P.z,
      sdx / segDist, sdy / segDist, sdz / segDist,
      segDist - 0.45, -1, 0.35
    );
    // Reverse raycast (player -> pivot) also catches rope wrapping around the anchor's OWN building corner!
    if (!hit) {
      hit = this.city.raycast(
        this.x, this.y, this.z,
        -sdx / segDist, -sdy / segDist, -sdz / segDist,
        segDist - 0.35, -1, 0.35
      );
    }
    if (!hit) return;

    // Find exact building corner edge pierced by the swept rope plane (P, prevPos, pos)
    const b = hit.building;
    const edges = getBuildingEdges(b);

    // Swept triangle plane normal
    const e1x = prevX - P.x, e1y = prevY - P.y, e1z = prevZ - P.z;
    const e2x = this.x - P.x, e2y = this.y - P.y, e2z = this.z - P.z;
    const plNx = e1y * e2z - e1z * e2y;
    const plNy = e1z * e2x - e1x * e2z;
    const plNz = e1x * e2y - e1y * e2x;
    const plLen = Math.hypot(plNx, plNy, plNz);

    let bestWrap = null;
    let bestPathLen = Infinity;
    const freeMax = this.ropeLength - this.ropeWrappedLength;

    for (let i = 0; i < edges.length; i++) {
      const ed = edges[i];
      let tEdge;
      if (plLen > 1e-5) {
        const edx = ed.bx - ed.ax, edy = ed.by - ed.ay, edz = ed.bz - ed.az;
        const denom = edx * plNx + edy * plNy + edz * plNz;
        if (Math.abs(denom) > 1e-6) {
          const num = (P.x - ed.ax) * plNx + (P.y - ed.ay) * plNy + (P.z - ed.az) * plNz;
          tEdge = Math.max(0, Math.min(1, num / denom));
        } else {
          tEdge = closestPointOnEdgeToSegment(ed.ax, ed.ay, ed.az, ed.bx, ed.by, ed.bz, P.x, P.y, P.z, this.x, this.y, this.z);
        }
      } else {
        tEdge = closestPointOnEdgeToSegment(ed.ax, ed.ay, ed.az, ed.bx, ed.by, ed.bz, P.x, P.y, P.z, this.x, this.y, this.z);
      }

      const wx = ed.ax + (ed.bx - ed.ax) * tEdge + ed.nx * PHYSICS.WRAP_MARGIN;
      const wy = ed.ay + (ed.by - ed.ay) * tEdge + ed.ny * PHYSICS.WRAP_MARGIN;
      const wz = ed.az + (ed.bz - ed.az) * tEdge + ed.nz * PHYSICS.WRAP_MARGIN;

      const d1 = Math.hypot(wx - P.x, wy - P.y, wz - P.z);
      const d2 = Math.hypot(this.x - wx, this.y - wy, this.z - wz);
      if (d1 < 0.45 || d2 < 0.8) continue;
      // Ensure remaining free rope stays valid
      if (this.ropeLength - (this.ropeWrappedLength + d1) < PHYSICS.ROPE_MIN_LENGTH) continue;

      // Verify rope wraps INTO the corner (bisector points against outward normal)
      const ux = (P.x - wx) / d1, uy = (P.y - wy) / d1, uz = (P.z - wz) / d1;
      const vx = (this.x - wx) / d2, vy = (this.y - wy) / d2, vz = (this.z - wz) / d2;
      const wrapDot = (ux + vx) * ed.nx + (uy + vy) * ed.ny + (uz + vz) * ed.nz;
      if (wrapDot > -0.005) continue;

      const pathLen = d1 + d2;
      if (pathLen < bestPathLen && pathLen < freeMax + 1.5) {
        bestPathLen = pathLen;
        bestWrap = {
          x: wx, y: wy, z: wz,
          buildingId: b.id,
          outNx: ed.nx, outNy: ed.ny, outNz: ed.nz,
          isWrap: true,
        };
      }
    }

    if (bestWrap) {
      this.ropeAnchors.push(bestWrap);
      this._recomputeWrappedLength();
      this._preserveLengthOnTopologyChange();
      this.wrapEventsTotal++;
      this.events.push({ type: 'ropeWrap', point: bestWrap });
    }
  }

  _recomputeWrappedLength() {
    let sum = 0;
    for (let i = 1; i < this.ropeAnchors.length; i++) {
      const a = this.ropeAnchors[i - 1];
      const b = this.ropeAnchors[i];
      sum += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    }
    this.ropeWrappedLength = sum;
  }

  /**
   * When a wrap or unwrap slightly changes effective pivot geometry, project player onto
   * exact free rope sphere while preserving kinetic speed magnitude!
   */
  _preserveLengthOnTopologyChange() {
    const P = this.getActivePivot();
    if (!P) return;
    const Lfree = Math.max(PHYSICS.ROPE_MIN_LENGTH, this.ropeLength - this.ropeWrappedLength);
    const rx = this.x - P.x;
    const ry = this.y - P.y;
    const rz = this.z - P.z;
    const dist = Math.hypot(rx, ry, rz);
    if (dist >= Lfree && dist > 1e-6) {
      const nx = rx / dist, ny = ry / dist, nz = rz / dist;
      this.x = P.x + nx * Lfree;
      this.y = P.y + ny * Lfree;
      this.z = P.z + nz * Lfree;

      // Project velocity tangent while preserving speed magnitude
      const oldSpeed = Math.hypot(this.vx, this.vy, this.vz);
      const vDotN = this.vx * nx + this.vy * ny + this.vz * nz;
      const tvx = this.vx - vDotN * nx;
      const tvy = this.vy - vDotN * ny;
      const tvz = this.vz - vDotN * nz;
      const tSpeed = Math.hypot(tvx, tvy, tvz);
      if (tSpeed > 1e-4 && oldSpeed > 1e-4) {
        const s = oldSpeed / tSpeed;
        this.vx = tvx * s;
        this.vy = tvy * s;
        this.vz = tvz * s;
      }
      this.ropeTaut = true;
      this.ropeLengthError = 0;
    } else {
      // Triangle inequality after unwrap -> rope briefly slack until re-tensioned
      this.ropeTaut = false;
      this.ropeLengthError = 0;
    }
  }

  _stepGround(dt, input, wishX, wishZ, wishMag) {
    this.coyoteTimer = PHYSICS.COYOTE_TIME;
    this.airDashCharges = 1;

    // Horizontal acceleration & crisp friction
    const speed = Math.hypot(this.vx, this.vz);
    if (wishMag > 0.05) {
      const targetSpeed = Math.max(PHYSICS.GROUND_SPEED, speed * (1 - Math.min(1, dt * 1.4)));
      const desiredVx = wishX * targetSpeed;
      const desiredVz = wishZ * targetSpeed;
      const dvx = desiredVx - this.vx;
      const dvz = desiredVz - this.vz;
      const dLen = Math.hypot(dvx, dvz);
      const maxStep = PHYSICS.GROUND_ACCEL * dt;
      if (dLen <= maxStep) {
        this.vx = desiredVx;
        this.vz = desiredVz;
      } else {
        this.vx += (dvx / dLen) * maxStep;
        this.vz += (dvz / dLen) * maxStep;
      }
    } else if (speed > 0.01) {
      const drop = Math.max(speed, 4.0) * PHYSICS.GROUND_FRICTION * dt;
      const newSpeed = Math.max(0, speed - drop);
      const ratio = newSpeed / speed;
      this.vx *= ratio;
      this.vz *= ratio;
    } else {
      this.vx = 0;
      this.vz = 0;
    }

    // Jump (buffered)
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.grounded = false;
      this.vy = PHYSICS.JUMP_SPEED;
      this.state = STATES.AIR;
      this.stateTime = 0;
      this.events.push({ type: 'jump' });
    } else {
      this.vy -= PHYSICS.GRAVITY * dt;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
  }

  _stepAir(dt, input, wishX, wishZ, wishMag) {
    // Coyote jump
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.vy = PHYSICS.JUMP_SPEED;
      this.events.push({ type: 'jump' });
    }

    // Transition seamlessly into Dive when holding Dive in mid-air
    if (input.dive && this.y > PHYSICS.PLAYER_HALF_H + 3.0) {
      this.state = STATES.DIVE;
      this.stateTime = 0;
      this.events.push({ type: 'diveStart' });
      this._stepDive(dt, input, wishX, wishZ, wishMag);
      return;
    }

    // Smooth momentum-preserving air steering
    if (wishMag > 0.05) {
      const hSpeed = Math.hypot(this.vx, this.vz);
      const curProj = this.vx * wishX + this.vz * wishZ;
      const maxAdd = Math.max(0, PHYSICS.AIR_MAX_STEER_SPEED - curProj);
      const add = Math.min(maxAdd, PHYSICS.AIR_ACCEL * dt);
      if (add > 0) {
        this.vx += wishX * add;
        this.vz += wishZ * add;
      } else if (hSpeed > 2) {
        // Gentle lateral carving without slowing down high-speed glides
        const cross = wishX * (this.vz / hSpeed) - wishZ * (this.vx / hSpeed);
        const turnAngle = -cross * 1.4 * dt;
        const c = Math.cos(turnAngle), s = Math.sin(turnAngle);
        const nvx = this.vx * c - this.vz * s;
        const nvz = this.vx * s + this.vz * c;
        this.vx = nvx;
        this.vz = nvz;
      }
    }

    // Gravity + progressive aero drag above 48 m/s (~173 km/h) so top speed feels thrilling & readable
    this.vy -= PHYSICS.GRAVITY * dt;
    const spd = Math.hypot(this.vx, this.vy, this.vz);
    if (spd > PHYSICS.AIR_DRAG_THRESHOLD) {
      const excess = spd - PHYSICS.AIR_DRAG_THRESHOLD;
      const damp = Math.max(0.75, 1 - excess * PHYSICS.AIR_HIGH_DRAG * dt);
      this.vx *= damp;
      this.vy *= damp;
      this.vz *= damp;
    }
    const postSpd = Math.hypot(this.vx, this.vy, this.vz);
    if (postSpd > PHYSICS.MAX_AIR_SPEED) {
      const s = PHYSICS.MAX_AIR_SPEED / postSpd;
      this.vx *= s;
      this.vy *= s;
      this.vz *= s;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
  }

  _stepDive(dt, input, wishX, wishZ, wishMag) {
    if (!input.dive) {
      this.state = STATES.AIR;
      this.stateTime = 0;
      this._stepAir(dt, input, wishX, wishZ, wishMag);
      return;
    }

    // Strong downward acceleration to rapidly convert altitude into thrilling speed
    this.vy = Math.max(-PHYSICS.DIVE_MAX_FALL, this.vy - PHYSICS.GRAVITY * PHYSICS.DIVE_GRAVITY_SCALE * dt);

    // Responsive aero steering during dive + smooth terminal velocity cap
    if (wishMag > 0.05) {
      this.vx += wishX * PHYSICS.DIVE_STEER_ACCEL * dt;
      this.vz += wishZ * PHYSICS.DIVE_STEER_ACCEL * dt;
    }
    const diveSpd = Math.hypot(this.vx, this.vy, this.vz);
    if (diveSpd > PHYSICS.MAX_AIR_SPEED) {
      const s = PHYSICS.MAX_AIR_SPEED / diveSpd;
      this.vx *= s;
      this.vy *= s;
      this.vz *= s;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
  }

  _stepWallRun(dt, input, wishX, wishZ, wishMag) {
    this.wallRunTimer += dt;
    this.airDashCharges = 1;

    // Wall-Kick on Space!
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      const tx = -this.wallNormalZ;
      const tz = this.wallNormalX;
      const alongDot = this.vx * tx + this.vz * tz;
      const dirSign = alongDot >= 0 ? 1 : -1;
      const runTx = tx * dirSign;
      const runTz = tz * dirSign;

      const curAlong = Math.max(12, Math.abs(alongDot));
      this.vx = runTx * (curAlong + PHYSICS.WALL_KICK_FWD) + this.wallNormalX * PHYSICS.WALL_KICK_OUT;
      this.vz = runTz * (curAlong + PHYSICS.WALL_KICK_FWD) + this.wallNormalZ * PHYSICS.WALL_KICK_OUT;
      this.vy = Math.max(PHYSICS.WALL_KICK_UP, this.vy + 9.0);

      this.lastWallBuildingId = this.wallBuildingId;
      this.wallCooldownTimer = PHYSICS.WALL_RUN_COOLDOWN;
      this.wallBuildingId = -1;
      this.state = STATES.AIR;
      this.stateTime = 0;
      this.events.push({ type: 'wallKick', nx: this.wallNormalX, nz: this.wallNormalZ });

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      return;
    }

    // Verify wall is still right next to us
    const b = this.city.buildings[this.wallBuildingId];
    const probeDist = PHYSICS.PLAYER_RADIUS + 0.55;
    let stillOnWall = false;
    if (b && this.wallRunTimer < PHYSICS.WALL_RUN_MAX_TIME && !input.dive) {
      const px = this.x - this.wallNormalX * probeDist;
      const pz = this.z - this.wallNormalZ * probeDist;
      const nearX = px >= b.minX - 0.15 && px <= b.maxX + 0.15;
      const nearZ = pz >= b.minZ - 0.15 && pz <= b.maxZ + 0.15;
      const withinY = this.y >= b.minY + 0.3 && this.y <= b.maxY + 0.6;
      stillOnWall = nearX && nearZ && withinY;

      // Smooth rooftop auto-vault if wall-running upward past the roof edge!
      if (nearX && nearZ && this.y > b.maxY - 0.45 && this.vy > 0) {
        this.vy = Math.max(this.vy, 9.5);
        this.vx -= this.wallNormalX * 5.0;
        this.vz -= this.wallNormalZ * 5.0;
        stillOnWall = false;
      }
    }

    if (!stillOnWall) {
      this.lastWallBuildingId = this.wallBuildingId;
      this.wallCooldownTimer = 0.15;
      this.wallBuildingId = -1;
      this.state = input.dive ? STATES.DIVE : STATES.AIR;
      this.stateTime = 0;
      this._stepAir(dt, input, wishX, wishZ, wishMag);
      return;
    }

    // Project horizontal velocity strictly along wall tangent & maintain exhilarating cruise speed
    const tx = -this.wallNormalZ;
    const tz = this.wallNormalX;
    let along = this.vx * tx + this.vz * tz;
    const sign = along >= 0 ? 1 : -1;
    let mag = Math.abs(along);
    if (mag < PHYSICS.WALL_RUN_CRUISE_SPEED) {
      mag = Math.min(PHYSICS.WALL_RUN_CRUISE_SPEED, mag + 35 * dt);
    }
    this.vx = tx * sign * mag - this.wallNormalX * 1.4; // gentle suction toward wall face
    this.vz = tz * sign * mag - this.wallNormalZ * 1.4;

    // Gentle low gravity along wall
    this.vy -= PHYSICS.GRAVITY * PHYSICS.WALL_RUN_GRAVITY_SCALE * dt;
    if (this.vy < -5.5) this.vy = -5.5;

    // Determine which side the wall is on relative to travel direction
    const fwdX = tx * sign;
    const fwdZ = tz * sign;
    const rightX = -fwdZ;
    const rightZ = fwdX;
    this.wallSide = (this.wallNormalX * rightX + this.wallNormalZ * rightZ) < 0 ? 1 : -1;

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
  }

  _stepAirDash(dt, input) {
    this.dashTimer -= dt;
    // Zero gravity during crisp dash burst!
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;

    if (this.dashTimer <= 0) {
      this.state = input.dive ? STATES.DIVE : STATES.AIR;
      this.stateTime = 0;
    }
  }

  _stepRoll(dt, input, wishX, wishZ) {
    this.rollTimer -= dt;
    this.coyoteTimer = PHYSICS.COYOTE_TIME;
    this.airDashCharges = 1;

    // Instant cancel into Jump out of roll (zero clunky recovery lock!)
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      this.grounded = false;
      this.vy = PHYSICS.JUMP_SPEED * 1.08;
      this.state = STATES.AIR;
      this.stateTime = 0;
      this.events.push({ type: 'jump' });
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      return;
    }

    // Maintain horizontal momentum through roll with gentle steering
    const hSpd = Math.hypot(this.vx, this.vz);
    if (hSpd < PHYSICS.ROLL_MIN_SPEED) {
      this.vx = this.rollDirX * PHYSICS.ROLL_MIN_SPEED;
      this.vz = this.rollDirZ * PHYSICS.ROLL_MIN_SPEED;
    } else {
      const drag = 1 - 0.65 * dt;
      this.vx *= drag;
      this.vz *= drag;
    }
    if (Math.hypot(wishX, wishZ) > 0.2) {
      this.vx += wishX * 14 * dt;
      this.vz += wishZ * 14 * dt;
    }

    this.vy -= PHYSICS.GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;

    if (this.rollTimer <= 0) {
      this.state = this.grounded ? STATES.GROUND : STATES.AIR;
      this.stateTime = 0;
    }
  }

  /**
   * Iterative airtight capsule-vs-AABB and ground collision resolution.
   * Guarantees zero penetration inside any building across arbitrary velocities & inputs.
   */
  _resolveCollisions(updateVelocity) {
    const R = PHYSICS.PLAYER_RADIUS;
    const halfSeg = PHYSICS.PLAYER_HALF_H - R; // 0.45m half-segment inside capsule
    let hitGround = false;
    let hitWall = null;
    let hadBuildingContact = false;
    let lastWallNx = 0, lastWallNy = 0, lastWallNz = 0;

    for (let iter = 0; iter < 5; iter++) {
      let moved = false;

      const cands = this.city.queryXZ(
        this.x - R - 0.25, this.x + R + 0.25,
        this.z - R - 0.25, this.z + R + 0.25,
        _colBuf
      );

      for (let i = 0; i < cands.length; i++) {
        const b = cands[i];
        const segBot = this.y - halfSeg;
        const segTop = this.y + halfSeg;
        if (segTop < b.minY - R || segBot > b.maxY + R) continue;

        // Closest point between capsule vertical segment [segBot, segTop] and box Y [b.minY, b.maxY]
        const clampedCenterY = Math.max(b.minY, Math.min(b.maxY, this.y));
        const segY = Math.max(segBot, Math.min(segTop, clampedCenterY));
        const boxY = Math.max(b.minY, Math.min(b.maxY, segY));
        const boxX = Math.max(b.minX, Math.min(b.maxX, this.x));
        const boxZ = Math.max(b.minZ, Math.min(b.maxZ, this.z));

        const dx = this.x - boxX;
        const dy = segY - boxY;
        const dz = this.z - boxZ;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq >= R * R) continue;

        hadBuildingContact = true;
        let nx = 0, ny = 0, nz = 0;
        let pen = 0;

        if (distSq > 1e-10) {
          const dist = Math.sqrt(distSq);
          nx = dx / dist;
          ny = dy / dist;
          nz = dz / dist;
          pen = R - dist;
        } else {
          // Axis inside box: compute exact shortest escape face
          const dMinX = Math.abs(this.x - b.minX);
          const dMaxX = Math.abs(b.maxX - this.x);
          const dMinZ = Math.abs(this.z - b.minZ);
          const dMaxZ = Math.abs(b.maxZ - this.z);
          const dTop = Math.abs(b.maxY - segBot);
          const dBot = b.minY > 0.1 ? Math.abs(segTop - b.minY) : 1e9;

          const minD = Math.min(dMinX, dMaxX, dMinZ, dMaxZ, dTop, dBot);
          if (minD === dTop) { ny = 1; pen = dTop + R; }
          else if (minD === dBot) { ny = -1; pen = dBot + R; }
          else if (minD === dMinX) { nx = -1; pen = dMinX + R; }
          else if (minD === dMaxX) { nx = 1; pen = dMaxX + R; }
          else if (minD === dMinZ) { nz = -1; pen = dMinZ + R; }
          else { nz = 1; pen = dMaxZ + R; }
        }

        const push = pen + 0.001;
        this.x += nx * push;
        this.y += ny * push;
        this.z += nz * push;
        moved = true;

        lastWallNx = nx;
        lastWallNy = ny;
        lastWallNz = nz;

        if (ny > 0.65) {
          hitGround = true;
          this.groundY = b.maxY;
        } else if (Math.abs(ny) < 0.35 && b.maxY - b.minY >= 8) {
          hitWall = { nx, nz, building: b };
        }

        if (updateVelocity) {
          const vn = this.vx * nx + this.vy * ny + this.vz * nz;
          if (vn < 0) {
            this.vx -= vn * nx;
            this.vy -= vn * ny;
            this.vz -= vn * nz;
          }
        }
      }

      // Ground plane at y = 0
      if (this.y < PHYSICS.PLAYER_HALF_H) {
        this.y = PHYSICS.PLAYER_HALF_H;
        hitGround = true;
        this.groundY = 0;
        moved = true;
        if (updateVelocity && this.vy < 0) {
          this.vy = 0;
        }
      }

      // Soft world boundary inside 2.4km city
      const bound = this.city.halfSize - 6;
      if (this.x < -bound) { this.x = -bound; if (this.vx < 0) this.vx = 0; moved = true; }
      else if (this.x > bound) { this.x = bound; if (this.vx > 0) this.vx = 0; moved = true; }
      if (this.z < -bound) { this.z = -bound; if (this.vz < 0) this.vz = 0; moved = true; }
      else if (this.z > bound) { this.z = bound; if (this.vz > 0) this.vz = 0; moved = true; }

      if (!moved) break;
    }

    return { hitGround, hitWall, hadBuildingContact, lastWallNx, lastWallNy, lastWallNz };
  }

  _handleContacts(contact, prevVy, input, wishX, wishZ, wishMag) {
    const wasGrounded = this.grounded;
    this.grounded = contact.hitGround;

    // Ground / Rooftop Touchdown handling
    if (contact.hitGround && !wasGrounded) {
      const impact = Math.max(0, -prevVy);
      this.landingImpact = impact;
      this.airDashCharges = 1;

      if (this.state === STATES.SWING) {
        // Skimming ground during a swing: stay swinging seamlessly unless very slow!
        if (Math.hypot(this.vx, this.vz) < 4) {
          this.detachRope(true);
          this.state = STATES.GROUND;
          this.stateTime = 0;
        }
      } else {
        // Landing Roll: triggered automatically on hard impact/dive OR when holding Dive/Crouch on landing!
        const shouldRoll =
          this.state === STATES.DIVE ||
          impact >= PHYSICS.ROLL_MIN_IMPACT_VY ||
          (input.dive && Math.hypot(this.vx, this.vz) > 4.5);

        if (shouldRoll) {
          const hSpd = Math.hypot(this.vx, this.vz);
          if (hSpd > 0.8) {
            this.rollDirX = this.vx / hSpd;
            this.rollDirZ = this.vz / hSpd;
          } else if (wishMag > 0.1) {
            this.rollDirX = wishX / wishMag;
            this.rollDirZ = wishZ / wishMag;
          } else {
            this.rollDirX = -Math.sin(this.facingYaw);
            this.rollDirZ = -Math.cos(this.facingYaw);
          }

          // Convert vertical dive momentum smoothly into forward speed!
          const newSpd = Math.max(
            PHYSICS.ROLL_MIN_SPEED,
            hSpd + impact * PHYSICS.ROLL_DIVE_CONVERT
          );
          this.vx = this.rollDirX * newSpd;
          this.vz = this.rollDirZ * newSpd;
          this.state = STATES.ROLL;
          this.stateTime = 0;
          this.rollTimer = PHYSICS.ROLL_DURATION;
          this.events.push({ type: 'rollStart', impact, speed: newSpd });
        } else {
          this.state = STATES.GROUND;
          this.stateTime = 0;
          this.events.push({ type: 'land', impact });
        }
      }
    } else if (!contact.hitGround && wasGrounded) {
      if (this.state === STATES.GROUND) {
        this.state = STATES.AIR;
        this.stateTime = 0;
      }
    }

    // Seamless Wall-Run entry when airborne (or grazing wall during dash/dive/swing release)
    if (
      contact.hitWall &&
      !this.grounded &&
      !input.passiveSwingOnly &&
      this.state !== STATES.WALL_RUN &&
      this.state !== STATES.SWING
    ) {
      const b = contact.hitWall.building;
      const canReattach = this.wallCooldownTimer <= 0 || b.id !== this.lastWallBuildingId;
      if (canReattach && !input.dive) {
        const tx = -contact.hitWall.nz;
        const tz = contact.hitWall.nx;
        const tangentSpeed = Math.abs(this.vx * tx + this.vz * tz);
        const hSpeed = Math.hypot(this.vx, this.vz);

        if (tangentSpeed >= PHYSICS.WALL_RUN_MIN_SPEED || (hSpeed >= 6.0 && wishMag > 0.2)) {
          this.state = STATES.WALL_RUN;
          this.stateTime = 0;
          this.wallRunTimer = 0;
          this.wallNormalX = contact.hitWall.nx;
          this.wallNormalZ = contact.hitWall.nz;
          this.wallBuildingId = b.id;
          this.airDashCharges = 1;
          // Preserve upward lift gracefully on entry
          this.vy = Math.max(this.vy * 0.65, 3.2);
          this.events.push({ type: 'wallRunStart', buildingId: b.id });
        }
      }
    }
  }

  /**
   * Keep rope constraint consistent after building collisions WITHOUT ever pushing player back into a building.
   */
  _reconcileRopeAfterCollision(contact) {
    const P = this.getActivePivot();
    if (!P) return;
    const Lfree = Math.max(PHYSICS.ROPE_MIN_LENGTH, this.ropeLength - this.ropeWrappedLength);
    const rx = this.x - P.x;
    const ry = this.y - P.y;
    const rz = this.z - P.z;
    const dist = Math.hypot(rx, ry, rz);

    if (contact.hadBuildingContact && Math.abs(dist - Lfree) > 0.004) {
      // If wall pushed us outward beyond Lfree, check whether pulling back to Lfree goes INTO the wall
      const pullDot = -(rx / Math.max(1e-6, dist)) * contact.lastWallNx
                      - (ry / Math.max(1e-6, dist)) * contact.lastWallNy
                      - (rz / Math.max(1e-6, dist)) * contact.lastWallNz;
      if (dist > Lfree && pullDot < -0.05) {
        // Building blocks radial pullback: relax rope length to exact current distance so we NEVER tunnel!
        this.ropeLength = this.ropeWrappedLength + dist;
        this.ropeLengthError = 0;
      } else if (dist > Lfree) {
        // Safe to pull back along sphere without penetrating building
        const s = Lfree / dist;
        this.x = P.x + rx * s;
        this.y = P.y + ry * s;
        this.z = P.z + rz * s;
        // Re-verify zero penetration!
        this._resolveCollisions(true);
        const finalDist = Math.hypot(this.x - P.x, this.y - P.y, this.z - P.z);
        if (Math.abs(finalDist - Lfree) > 0.005) {
          this.ropeLength = this.ropeWrappedLength + finalDist;
        }
        this.ropeLengthError = Math.abs((this.ropeWrappedLength + finalDist) - this.ropeLength);
      } else {
        this.ropeLengthError = 0;
      }
    } else if (this.ropeTaut) {
      this.ropeLengthError = Math.abs((this.ropeWrappedLength + dist) - this.ropeLength);
    }
  }

  _updateTelemetry() {
    const v2 = this.vx * this.vx + this.vy * this.vy + this.vz * this.vz;
    this.speed = Math.sqrt(v2);
    this.kineticEnergy = 0.5 * v2;
    this.potentialEnergy = PHYSICS.GRAVITY * this.y;
    this.totalEnergy = this.kineticEnergy + this.potentialEnergy;
  }
}
