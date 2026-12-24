// Planetary tangent-frame free-flight camera (Float64), altitude-adaptive speed,
// 6 curated ?shot=1..6 viewpoints, and the 90-second ?demo=1 automated descent flight.

import {
  DEG2RAD, RAD2DEG, clamp, mix, smoothstep, smootherstep,
  v3, v3Copy, v3Add, v3Sub, v3Scale, v3AddScaled, v3Cross, v3Dot, v3Len, v3Normalize, v3Slerp,
  latLonToDir, makeTangentFrame, rotateAroundAxis
} from './math64.js';
import {
  R_PLANET, BEACH_UP, BEACH_FRAME, LANDMARKS,
  beachLocalToDir, canyonCenterNorth, sampleGroundHeightAtDir
} from './terrain.js';

export const DEMO_DURATION_SEC = 90.0;

// Helper: convert local azimuth (deg clockwise from North) & elevation (deg above horizon) at `up` to unit dir
export function localAzElToDir(up, azDeg, elDeg) {
  const f = makeTangentFrame(up);
  const az = azDeg * DEG2RAD;
  const el = elDeg * DEG2RAD;
  const ce = Math.cos(el);
  const h = [
    f.north[0] * Math.cos(az) + f.east[0] * Math.sin(az),
    f.north[1] * Math.cos(az) + f.east[1] * Math.sin(az),
    f.north[2] * Math.cos(az) + f.east[2] * Math.sin(az),
  ];
  return v3Normalize([0, 0, 0], [
    h[0] * ce + up[0] * Math.sin(el),
    h[1] * ce + up[1] * Math.sin(el),
    h[2] * ce + up[2] * Math.sin(el),
  ]);
}

// Compute camera pos & look direction for the 6 curated shots
export function getShotPreset(id) {
  const beachDir = beachLocalToDir(0, 0);
  switch (id) {
    case 1: {
      // 1: 궤도 (Orbit) — balanced framing showing continent, ocean sun glint, cyclones, terminator & blue limb
      const camDir = latLonToDir(18.0, -16.0);
      const alt = 12_400_000.0;
      const pos = v3Scale([0, 0, 0], camDir, R_PLANET + alt);
      const targetDir = latLonToDir(15.0, -4.0);
      const target = v3Scale([0, 0, 0], targetDir, R_PLANET);
      const forward = v3Normalize([0, 0, 0], v3Sub([0, 0, 0], target, pos));
      // Oblique sun lights organic continents richly, hits open ocean sun glint, and frames left terminator!
      const sunDir = latLonToDir(20.0, 26.0);
      return { name: '궤도', pos, forward, upHint: [0, 1, 0], sunDir, fovDeg: 45 };
    }
    case 2: {
      // 2: 대기 가장자리 (Atmosphere Limb) — Karman line grazing sunrise/sunset terminator
      const camDir = latLonToDir(16.0, -14.0);
      const alt = 118_000.0;
      const pos = v3Scale([0, 0, 0], camDir, R_PLANET + alt);
      const f = makeTangentFrame(camDir);
      // Aim across curved horizon toward the golden terminator limb
      const forward = localAzElToDir(camDir, 76.0, -10.8);
      // Grazing sun right near the far eastern limb (~1° above horizon arc ahead!)
      const sunDir = latLonToDir(20.5, 81.2);
      return { name: '대기 가장자리', pos, forward, upHint: f.up, sunDir, fovDeg: 52 };
    }
    case 3: {
      // 3: 구름 위 (Above Clouds) — sea of billowing sunlit cumulus tops & ocean glint beyond
      const camDir = beachLocalToDir(14_000, 11_000);
      const alt = 11_800.0;
      const pos = v3Scale([0, 0, 0], camDir, R_PLANET + alt);
      const forward = localAzElToDir(camDir, 248.0, -13.5);
      const sunDir = localAzElToDir(camDir, 276.0, 22.0);
      return { name: '구름 위', pos, forward, upHint: camDir, sunDir, fovDeg: 54 };
    }
    case 4: {
      // 4: 구름 아래 산맥 (Mountains Below Clouds) — jagged snow-and-granite peaks beneath flat cloud deck
      const camDir = beachLocalToDir(41_000, 19_000);
      const gH = sampleGroundHeightAtDir(camDir[0], camDir[1], camDir[2]);
      const alt = clamp(gH + 520.0, 1_900.0, 2_280.0);
      const pos = v3Scale([0, 0, 0], camDir, R_PLANET + alt);
      const peakDir = beachLocalToDir(LANDMARKS.alpinePeakMain.east, LANDMARKS.alpinePeakMain.north);
      const peakH = sampleGroundHeightAtDir(peakDir[0], peakDir[1], peakDir[2]);
      const peakPos = v3Scale([0, 0, 0], peakDir, R_PLANET + Math.max(2_400, peakH * 0.56));
      const forward = v3Normalize([0, 0, 0], v3Sub([0, 0, 0], peakPos, pos));
      const sunDir = localAzElToDir(camDir, 218.0, 17.5);
      return { name: '구름 아래 산맥', pos, forward, upHint: camDir, sunDir, fovDeg: 58 };
    }
    case 5: {
      // 5: 해변의 노을 (Sunset Beach) — crescent golden bay, wet sand, surf foam, blazing sun path
      const camDir = beachLocalToDir(LANDMARKS.beachSunsetCam.east, LANDMARKS.beachSunsetCam.north);
      const gH = sampleGroundHeightAtDir(camDir[0], camDir[1], camDir[2]);
      const pos = v3Scale([0, 0, 0], camDir, R_PLANET + gH + 16.0);
      const lookTargetDir = beachLocalToDir(-320, 40);
      const lookTarget = v3Scale([0, 0, 0], lookTargetDir, R_PLANET + 2.0);
      const forward = v3Normalize([0, 0, 0], v3Sub([0, 0, 0], lookTarget, pos));
      const sunDir = localAzElToDir(beachDir, 274.0, 2.7);
      return { name: '해변의 노을', pos, forward, upHint: camDir, sunDir, fovDeg: 54 };
    }
    case 6: {
      // 6: 지표면 2m (Surface 2m) — sand ripples, quartz sparkles, pebbles, 3D boulders, surf
      const camDir = beachLocalToDir(LANDMARKS.beachGround2m.east, LANDMARKS.beachGround2m.north);
      const gH = sampleGroundHeightAtDir(camDir[0], camDir[1], camDir[2], 0.25);
      const pos = v3Scale([0, 0, 0], camDir, R_PLANET + gH + 2.0);
      const forward = localAzElToDir(camDir, 278.0, -7.2);
      const sunDir = localAzElToDir(camDir, 266.0, 5.8);
      return { name: '지표면 2m', pos, forward, upHint: camDir, sunDir, fovDeg: 56 };
    }
    default:
      return getShotPreset(1);
  }
}

export class PlanetCamera {
  constructor() {
    this.pos = [0, 0, R_PLANET + 11_600_000];
    this.forward = [0, 0, -1];
    this.up = [0, 1, 0];
    this.right = [1, 0, 0];
    this.sunDir = latLonToDir(21.0, -52.0);
    this.fovDeg = 50;

    // Movement state
    this.keys = new Set();
    this.speedMultiplier = 1.0;
    this.vel = [0, 0, 0];

    // Local yaw/pitch deltas (applied smoothly relative to local tangent frame)
    this.agl = 0;
    this.currentSpeed = 0;
    this.applyPreset(getShotPreset(1));
  }

  applyPreset(preset) {
    v3Copy(this.pos, preset.pos);
    v3Normalize(this.forward, preset.forward);
    if (preset.sunDir) v3Normalize(this.sunDir, preset.sunDir);
    if (preset.fovDeg) this.fovDeg = preset.fovDeg;

    const upHint = preset.upHint ? v3Normalize([0, 0, 0], preset.upHint) : v3Normalize([0, 0, 0], this.pos);
    // Avoid degenerate parallel forward/up
    let r = v3Cross([0, 0, 0], this.forward, upHint);
    if (v3Len(r) < 1e-4) {
      r = v3Cross([0, 0, 0], this.forward, [1, 0, 0]);
    }
    v3Normalize(this.right, r);
    v3Normalize(this.up, v3Cross([0, 0, 0], this.right, this.forward));
    this.vel[0] = this.vel[1] = this.vel[2] = 0;
    this.refreshAltitude();
  }

  refreshAltitude() {
    const r = v3Len(this.pos);
    const dir = [this.pos[0] / r, this.pos[1] / r, this.pos[2] / r];
    const gH = sampleGroundHeightAtDir(dir[0], dir[1], dir[2], r - R_PLANET < 500 ? 0.25 : 200);
    this.agl = Math.max(0, r - (R_PLANET + gH));
    return this.agl;
  }

  // Rotate camera view smoothly around local planet up (yaw) and camera right (pitch)
  lookDelta(dxRad, dyRad) {
    const r = v3Len(this.pos);
    const localUp = [this.pos[0] / r, this.pos[1] / r, this.pos[2] / r];

    // Yaw around planet local up when close to surface, or camera up when far in orbit
    const yawAxis = this.agl < 800_000 ? localUp : this.up;
    rotateAroundAxis(this.forward, yawAxis, -dxRad, this.forward);
    rotateAroundAxis(this.right, yawAxis, -dxRad, this.right);
    rotateAroundAxis(this.up, yawAxis, -dxRad, this.up);

    // Pitch around camera right with gentle pole clamping when near ground
    const nextFwd = rotateAroundAxis(this.forward, this.right, -dyRad, [0, 0, 0]);
    const elevDot = v3Dot(nextFwd, localUp);
    if (this.agl > 800_000 || Math.abs(elevDot) < 0.992) {
      v3Copy(this.forward, nextFwd);
      v3Normalize(this.up, v3Cross([0, 0, 0], this.right, this.forward));
    }

    // Gently keep horizon level with planet curvature below 800km
    if (this.agl < 800_000) {
      const targetR = v3Cross([0, 0, 0], this.forward, localUp);
      if (v3Len(targetR) > 1e-4) {
        v3Normalize(this.right, targetR);
        v3Normalize(this.up, v3Cross([0, 0, 0], this.right, this.forward));
      }
    }
  }

  // Drag sun smoothly in azimuth/elevation relative to local camera sky frame
  dragSun(dAzRad, dElRad) {
    const r = v3Len(this.pos);
    const localUp = [this.pos[0] / r, this.pos[1] / r, this.pos[2] / r];
    rotateAroundAxis(this.sunDir, localUp, dAzRad, this.sunDir);
    const sunRight = v3Cross([0, 0, 0], localUp, this.sunDir);
    if (v3Len(sunRight) > 1e-4) {
      v3Normalize(sunRight, sunRight);
      const next = rotateAroundAxis(this.sunDir, sunRight, dElRad, [0, 0, 0]);
      const elDot = v3Dot(next, localUp);
      if (elDot > -0.42 && elDot < 0.998) {
        v3Copy(this.sunDir, next);
      }
    }
  }

  // Set sun directly by local elevation/azimuth relative to current camera position
  setSunLocalAzEl(azDeg, elDeg) {
    const r = v3Len(this.pos);
    const localUp = [this.pos[0] / r, this.pos[1] / r, this.pos[2] / r];
    this.sunDir = localAzElToDir(localUp, azDeg, elDeg);
  }

  getSunLocalAzEl() {
    const r = v3Len(this.pos);
    const localUp = [this.pos[0] / r, this.pos[1] / r, this.pos[2] / r];
    const f = makeTangentFrame(localUp);
    const elDeg = Math.asin(clamp(v3Dot(this.sunDir, localUp), -1, 1)) * RAD2DEG;
    const xE = v3Dot(this.sunDir, f.east);
    const yN = v3Dot(this.sunDir, f.north);
    let azDeg = Math.atan2(xE, yN) * RAD2DEG;
    if (azDeg < 0) azDeg += 360;
    return { azDeg, elDeg };
  }

  // Dolly along look direction scaled smoothly by altitude
  dolly(scrollDelta) {
    const alt = this.refreshAltitude();
    const step = clamp(alt * 0.14, 0.8, 1_200_000) * this.speedMultiplier * scrollDelta;
    v3AddScaled(this.pos, this.pos, this.forward, step);
    this._clampGround();
    this.refreshAltitude();
  }

  _clampGround() {
    const r = v3Len(this.pos);
    const dir = [this.pos[0] / r, this.pos[1] / r, this.pos[2] / r];
    const gH = sampleGroundHeightAtDir(dir[0], dir[1], dir[2], r - R_PLANET < 200 ? 0.25 : 50);
    const minR = R_PLANET + gH + 1.5;
    if (r < minR) {
      v3Scale(this.pos, dir, minR);
    }
  }

  update(dt) {
    const alt = this.refreshAltitude();
    // Altitude-adaptive speed across 7 orders of magnitude!
    const baseSpeed = clamp(alt * 0.45, 2.5, 4_200_000.0) * this.speedMultiplier;
    const boost = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) ? 3.0 : 1.0;

    const r = v3Len(this.pos);
    const localUp = [this.pos[0] / r, this.pos[1] / r, this.pos[2] / r];

    let mx = 0, my = 0, mz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) { mx += this.forward[0]; my += this.forward[1]; mz += this.forward[2]; }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) { mx -= this.forward[0]; my -= this.forward[1]; mz -= this.forward[2]; }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) { mx += this.right[0]; my += this.right[1]; mz += this.right[2]; }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) { mx -= this.right[0]; my -= this.right[1]; mz -= this.right[2]; }
    if (this.keys.has('KeyE') || this.keys.has('Space')) { mx += localUp[0]; my += localUp[1]; mz += localUp[2]; }
    if (this.keys.has('KeyQ') || this.keys.has('KeyC')) { mx -= localUp[0]; my -= localUp[1]; mz -= localUp[2]; }

    const ml = Math.hypot(mx, my, mz);
    let tx = 0, ty = 0, tz = 0;
    if (ml > 0) {
      const spd = (baseSpeed * boost) / ml;
      tx = mx * spd; ty = my * spd; tz = mz * spd;
    }

    // Smooth exponential damping
    const damp = 1 - Math.exp(-dt * 9.0);
    this.vel[0] += (tx - this.vel[0]) * damp;
    this.vel[1] += (ty - this.vel[1]) * damp;
    this.vel[2] += (tz - this.vel[2]) * damp;

    const spdNow = Math.hypot(this.vel[0], this.vel[1], this.vel[2]);
    this.currentSpeed = spdNow;
    if (spdNow > 1e-4) {
      this.pos[0] += this.vel[0] * dt;
      this.pos[1] += this.vel[1] * dt;
      this.pos[2] += this.vel[2] * dt;
      this._clampGround();

      // Re-level horizon smoothly as camera travels across curved 6,000km sphere
      if (alt < 800_000) {
        const nr = v3Len(this.pos);
        const nUp = [this.pos[0] / nr, this.pos[1] / nr, this.pos[2] / nr];
        const targetR = v3Cross([0, 0, 0], this.forward, nUp);
        if (v3Len(targetR) > 1e-4) {
          v3Normalize(this.right, targetR);
          v3Normalize(this.up, v3Cross([0, 0, 0], this.right, this.forward));
        }
      }
      this.refreshAltitude();
    }
  }
}

// 90-second choreographed ?demo=1 flight:
//  0-14s : Orbital Sunrise (terminator limb bursts into sapphire & gold glow)
// 14-30s : Atmospheric Entry (dive past glowing blue Karman line horizon)
// 30-48s : Piercing Volumetric Clouds (above cumulus -> straight through dense mist -> below cloud base)
// 48-70s : Alpine Peaks & Grand Canyon (sweeping between snowy ridges & flying along red-rock gorge)
// 70-90s : Sunset Beach Landing (burst out over golden bay, flare, settle at 2.0 m AGL on sand ripples)
export function sampleDemoFlight(tSec) {
  const t = clamp(tSec, 0, DEMO_DURATION_SEC);
  const beachDir = beachLocalToDir(0, 0);

  // Segment waypoints in [time, dir, altMSL_or_AGL, isAGL, lookAheadEast, lookAheadNorth, lookPitchDeg, sunAz, sunEl, fov]
  if (t < 16) {
    // 0 -> 16s: Orbital sunrise sweeping around the planet toward the lit hemisphere
    const u = smootherstep(0, 16, t);
    const lat = mix(14.0, 16.2, u);
    const lon = mix(-28.0, -14.5, u);
    const alt = Math.exp(mix(Math.log(12_800_000), Math.log(480_000), smootherstep(0.2, 1.0, u)));
    const camDir = latLonToDir(lat, lon);
    const pos = v3Scale([0, 0, 0], camDir, R_PLANET + alt);
    const targetDir = latLonToDir(mix(14.0, 16.0, u), mix(2.0, 2.0, u));
    const target = v3Scale([0, 0, 0], targetDir, R_PLANET + mix(0, 40_000, u));
    const forward = v3Normalize([0, 0, 0], v3Sub([0, 0, 0], target, pos));
    // Sun rises dramatically over the curved terminator!
    const sunDir = latLonToDir(mix(19.0, 18.0, u), mix(64.0, 18.0, u));
    const phaseLabel = t < 9 ? '궤도 일출' : '대기권 진입';
    return { pos, forward, upHint: camDir, sunDir, fovDeg: mix(46, 52, u), phaseLabel };
  }

  if (t < 32) {
    // 16 -> 32s: Atmospheric entry skimming the glowing Karman line limb down above the clouds
    const u = smootherstep(16, 32, t);
    const lat = mix(16.2, 16.12, u);
    const lon = mix(-14.5, 0.24, u);
    const alt = Math.exp(mix(Math.log(480_000), Math.log(11_500), u));
    const camDir = latLonToDir(lat, lon);
    const pos = v3Scale([0, 0, 0], camDir, R_PLANET + alt);
    const forward = localAzElToDir(camDir, mix(78, 86, u), mix(-10.2, -16.5, u));
    const sunDir = localAzElToDir(beachDir, mix(252, 268, u), mix(18.0, 22.0, u));
    return { pos, forward, upHint: camDir, sunDir, fovDeg: mix(52, 55, u), phaseLabel: t < 24 ? '대기 가장자리 통과' : '구름층 상공 접근' };
  }

  if (t < 50) {
    // 32 -> 50s: Soar over sunlit cumulus tops, plunge STRAIGHT THROUGH dense volumetric cloud deck, break out below!
    const u = (t - 32) / 18;
    const ue = smootherstep(0, 1, u);
    const east = mix(24_000, 41_500, ue);
    const north = mix(10_500, 19_500, ue);
    const camDir = beachLocalToDir(east, north);
    const alt = mix(11_500, 2_280, Math.pow(u, 0.78));
    const pos = v3Scale([0, 0, 0], camDir, R_PLANET + alt);
    const peakDir = beachLocalToDir(LANDMARKS.alpinePeakMain.east, LANDMARKS.alpinePeakMain.north);
    const peakPos = v3Scale([0, 0, 0], peakDir, R_PLANET + 2_600);
    const aimLook = v3Normalize([0, 0, 0], v3Sub([0, 0, 0], peakPos, pos));
    const levelLook = localAzElToDir(camDir, 62, mix(-19, -4, ue));
    const forward = v3Slerp([0, 0, 0], levelLook, aimLook, smootherstep(0.35, 0.9, u));
    const sunDir = localAzElToDir(beachDir, mix(268, 250, ue), mix(22.0, 19.0, ue));
    const phaseLabel = alt > 7_600 ? '구름 위 비행' : alt > 2_700 ? '구름 관통' : '구름 아래 산맥';
    return { pos, forward, upHint: camDir, sunDir, fovDeg: mix(55, 56, ue), phaseLabel };
  }

  if (t < 72) {
    // 50 -> 72s: Sweep from alpine ridges into the terraced red-rock Grand Canyon gorge, flying west toward the sea!
    const u = (t - 50) / 22;
    const ue = smoothstep(0, 1, u);
    let east, north, altAGL, lookE, lookN, lookAltAdd;
    if (u < 0.28) {
      // Transition from alpine valley (41.5km, 19.5km) to canyon head (33.5km, canyonCenter)
      const k = smootherstep(0, 0.28, u);
      east = mix(41_500, 33_500, k);
      north = mix(19_500, canyonCenterNorth(33_500), k);
      altAGL = mix(650, 340, k);
      lookE = east - 2_200;
      lookN = mix(22_000, canyonCenterNorth(east - 2_200), k);
      lookAltAdd = mix(200, -40, k);
    } else {
      // Follow winding S-curve canyon westward from 33.5km to 3.8km mouth!
      const k = (u - 0.28) / 0.72;
      east = mix(33_500, 3_800, k);
      north = canyonCenterNorth(east);
      altAGL = mix(330, 120, smoothstep(0.1, 0.9, k));
      lookE = Math.max(0, east - 2_100);
      lookN = canyonCenterNorth(lookE);
      lookAltAdd = -28;
    }
    const camDir = beachLocalToDir(east, north);
    const gH = sampleGroundHeightAtDir(camDir[0], camDir[1], camDir[2], 15);
    const pos = v3Scale([0, 0, 0], camDir, R_PLANET + gH + altAGL);

    const tgtDir = beachLocalToDir(lookE, lookN);
    const tgtG = sampleGroundHeightAtDir(tgtDir[0], tgtDir[1], tgtDir[2], 25);
    const tgtPos = v3Scale([0, 0, 0], tgtDir, R_PLANET + tgtG + Math.max(15, altAGL + lookAltAdd));
    const forward = v3Normalize([0, 0, 0], v3Sub([0, 0, 0], tgtPos, pos));

    const sunDir = localAzElToDir(beachDir, mix(250, 272, ue), mix(19.0, 8.2, ue));
    return { pos, forward, upHint: camDir, sunDir, fovDeg: 56, phaseLabel: u < 0.28 ? '만년설 능선 선회' : '협곡 저공 비행' };
  }

  // 72 -> 90s: Burst out over the crescent golden bay, drop sun to glowing sunset, gently flare & touch down at 2.0 m AGL!
  const u = (t - 72) / 18;
  const ue = smootherstep(0, 1, u);
  const east = mix(3_800, LANDMARKS.beachGround2m.east, ue);
  const north = mix(canyonCenterNorth(3_800), LANDMARKS.beachGround2m.north, ue);
  const camDir = beachLocalToDir(east, north);
  const gH = sampleGroundHeightAtDir(camDir[0], camDir[1], camDir[2], u > 0.7 ? 0.25 : 8);
  // Exponentially smooth flare down to EXACT 2.0 m AGL
  const altAGL = Math.exp(mix(Math.log(120), Math.log(2.0), ue));
  const pos = v3Scale([0, 0, 0], camDir, R_PLANET + gH + altAGL);

  const forward = localAzElToDir(camDir, mix(264, 280, ue), mix(-6.5, -8.5, ue));
  const sunDir = localAzElToDir(beachDir, 273.0, mix(8.2, 2.2, ue));
  return { pos, forward, upHint: camDir, sunDir, fovDeg: 56, phaseLabel: u < 0.75 ? '노을 해변 접근' : '지표면 2m 착륙' };
}
