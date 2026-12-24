// Autonomous demo pilot for ?demo=1
// Stays continuously airborne (> 60s with 0 ground touches) while showcasing:
// - True pendulum swings & reel-in bursts
// - Wall runs & wall kicks along tall skyscrapers
// - High-altitude dives into canyons caught by low dramatic grapples
// - Air dashes across wide boulevards

import { STATE, findGrappleTarget } from './physics.js';
import { clamp } from './rng.js';

export function createDemoBot() {
  let headingYaw = 0; // faces +Z initially down Financial Canyon
  let swingHoldTimer = 0;
  let diveTimer = 0;
  let wantWallRun = false;
  let phaseTimer = 0;
  let mode = 'swing'; // 'swing' | 'dive' | 'wall'
  let lastActionTime = 0;

  function reset() {
    headingYaw = 0;
    swingHoldTimer = 0;
    diveTimer = 0;
    phaseTimer = 0;
    mode = 'swing';
    wantWallRun = false;
    lastActionTime = 0;
  }

  function update(city, p, dt) {
    phaseTimer += dt;
    const alt = p.y;
    const speed = Math.hypot(p.vx, p.vz);

    // Cycle showcase modes so viewer sees swings, dives, and wall runs clearly!
    if (phaseTimer > 7.5) {
      phaseTimer = 0;
      if (mode === 'swing') mode = alt > 60 ? 'dive' : 'wall';
      else if (mode === 'dive') mode = 'wall';
      else mode = 'swing';
    }

    // Keep smoothly inside the dense skyscraper/mid-rise skyline (avoid open low harbor edge during dive!)
    const distCenter = Math.hypot(p.x - 120, p.z + 40);
    if (p.z > 280 || p.z < -620 || p.x > 640 || p.x < -460) {
      const toCenterYaw = Math.atan2(120 - p.x, -80 - p.z);
      let diff = toCenterYaw - headingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      headingYaw += diff * Math.min(1, dt * 3.6);
    } else if (distCenter < 900 && speed > 5 && !p.ropeActive) {
      // Gentle scenic curve toward velocity
      const velYaw = Math.atan2(p.vx, p.vz);
      let diff = velYaw - headingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      headingYaw += diff * Math.min(1, dt * 0.55);
    }

    const fwdX = Math.sin(headingYaw);
    const fwdZ = Math.cos(headingYaw);

    // Default input
    const input = {
      moveX: fwdX,
      moveZ: fwdZ,
      aimX: fwdX,
      aimY: 0.45,
      aimZ: fwdZ,
      grappleHeld: false,
      grappleJustPressed: false,
      reelHeld: false,
      jumpJustPressed: false,
      diveHeld: false,
      dashJustPressed: false,
      overrideTarget: null,
    };

    // EMERGENCY ALTITUDE GUARD: Never touch the street floor!
    const criticalLow = alt < 36;
    const lowAltDanger = alt < 52 || (alt < 70 && p.vy < -11);

    if (p.ropeActive) {
      swingHoldTimer += dt;
      input.grappleHeld = true;
      // Reel hard when low or climbing slowly so bot stays soaring effortlessly
      input.reelHeld = alt < 72 || p.vy < 5 || swingHoldTimer < 1.35;

      const pivot = p.anchors[p.anchors.length - 1];
      const dx = p.x - pivot.x;
      const dz = p.z - pivot.z;
      const passedUnder = (dx * p.vx + dz * p.vz) > 0 && p.vy > 4.5;

      // Release at sweet ascending apex once safely high!
      if ((passedUnder && swingHoldTimer > 0.7 && alt > 56) || (swingHoldTimer > 2.4 && alt > 48) || (p.ropeFreeLen < 16 && p.vy > 3 && alt > 44)) {
        input.grappleHeld = false;
        input.jumpJustPressed = alt < 76;
        swingHoldTimer = 0;
        lastActionTime = p.time;
      }
      return { input, yaw: headingYaw, pitch: clamp(p.vy * 0.012, -0.25, 0.25) };
    }

    // Wall Run showcase: kick cleanly after running along facade for ~0.65s
    if (p.state === STATE.WALLRUN) {
      if (p.wallRunTime > 0.65 || lowAltDanger) {
        input.jumpJustPressed = true;
      }
      return { input, yaw: headingYaw, pitch: 0.08 };
    }

    // Try finding a nearby wall to brush along during 'wall' mode
    if (mode === 'wall' && !lowAltDanger && alt > 48 && alt < 140) {
      const rightX = Math.cos(headingYaw);
      const rightZ = -Math.sin(headingYaw);
      const leftHit = city.raycast(p.x, p.y, p.z, -rightX, 0, -rightZ, 28, -1, 0.5);
      const rightHit = city.raycast(p.x, p.y, p.z, rightX, 0, rightZ, 28, -1, 0.5);
      const sideHit = leftHit && (!rightHit || leftHit.t < rightHit.t) ? leftHit : rightHit;
      if (sideHit && sideHit.t > 0.8 && sideHit.building.maxY > p.y + 12) {
        const pull = sideHit === leftHit ? -0.68 : 0.68;
        input.moveX = fwdX * 0.8 + rightX * pull;
        input.moveZ = fwdZ * 0.8 + rightZ * pull;
        return { input, yaw: headingYaw, pitch: -0.05 };
      }
    }

    // Dramatic Dive showcase: dive from high altitude until ~54m, then fire grapple!
    if ((mode === 'dive' && alt > 78 && p.time - lastActionTime > 0.45) || (diveTimer > 0 && alt > 56)) {
      diveTimer += dt;
      input.diveHeld = true;
      if (diveTimer > 1.25 || alt <= 58) {
        diveTimer = 0;
        mode = 'swing';
      } else {
        return { input, yaw: headingYaw, pitch: -0.32 };
      }
    } else {
      diveTimer = 0;
    }

    // Look for an elevated real building grapple anchor ahead (or left/right sweep if needed)
    const shouldGrapple =
      lowAltDanger ||
      (p.vy < -2 && alt < 98) ||
      (p.time - lastActionTime > 0.85 && alt < 118);

    if (shouldGrapple && p.grappleCooldown <= 0) {
      const scanAngles = [0, 0.35, -0.35, 0.72, -0.72, 1.15, -1.15, 1.65, -1.65, Math.PI];
      let best = null;
      let bestScore = -1e9;
      for (let i = 0; i < scanAngles.length; i++) {
        const ang = headingYaw + scanAngles[i];
        const ax = Math.sin(ang);
        const az = Math.cos(ang);
        const ay = lowAltDanger ? 0.72 : 0.48;
        const cand = findGrappleTarget(city, p, ax, ay, az, ax, az);
        if (!cand) continue;
        // Prefer high anchor points ahead so bot swings UP continuously!
        const heightGain = cand.y - p.y;
        if (lowAltDanger && heightGain < 12) continue;
        const sc = heightGain * 1.6 - Math.abs(cand.dist - 55) * 0.35 - Math.abs(scanAngles[i]) * 14;
        if (sc > bestScore) {
          bestScore = sc;
          best = cand;
        }
      }
      if (best) {
        input.overrideTarget = best;
        input.grappleJustPressed = true;
        input.grappleHeld = true;
        input.reelHeld = lowAltDanger || best.y - p.y < 22;
        swingHoldTimer = 0;
        lastActionTime = p.time;
        // Smoothly steer camera yaw toward anchor direction
        const toYaw = Math.atan2(best.x - p.x, best.z - p.z);
        let d = toYaw - headingYaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        headingYaw += d * 0.4;
      } else if (criticalLow && p.dashCharges > 0 && p.dashCooldown <= 0) {
        // Emergency upward air dash if caught low
        input.aimX = fwdX * 0.35;
        input.aimY = 0.92;
        input.aimZ = fwdZ * 0.35;
        input.dashJustPressed = true;
      } else {
        headingYaw += 1.6 * dt;
      }
    }

    // Occasional fun air dash in mid-air
    if (!input.grappleJustPressed && p.state === STATE.AIR && p.dashCharges > 0 && p.dashCooldown <= 0 && alt > 60 && p.vy > 4) {
      if (Math.random() < 0.015) {
        input.dashJustPressed = true;
      }
    }

    // Ensure bot lifts off rooftop if it ever started on launchpad
    if (p.grounded) {
      input.jumpJustPressed = true;
      input.dashJustPressed = p.dashCharges > 0;
    }

    return {
      input,
      yaw: headingYaw,
      pitch: clamp(p.vy * 0.008 - (input.diveHeld ? 0.25 : 0), -0.35, 0.28),
    };
  }

  return { reset, update };
}
