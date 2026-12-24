// Fixed Judging Camera Presets (?shot=1..6 + East Twilight) &
// 90-Second Choreographed Cinematic Descent (?demo=1):
// Orbit Sunrise -> Atmospheric Entry -> Cloud Penetration -> Canyon Flight -> Sunset Beach Landing (2m)

import {
  PLANET_RADIUS,
  HERO_UP,
  HERO_EAST,
  HERO_NORTH,
} from './constants.js';
import {
  localToECEF,
  normalize3,
  slerpDir,
  lerp3,
  clamp,
  smootherstep,
  localENU,
} from './math.js';
import {
  canyonCenterNorth,
  sampleTerrainElevationExact,
} from './terrain.js';

const DEG = Math.PI / 180.0;

// Helper: build sun direction vector in Hero ENU frame from azimuth (deg from East, 180=West) & elevation (deg)
export function sunDirFromHeroAngles(azimDeg, elevDeg) {
  const a = azimDeg * DEG;
  const e = elevDeg * DEG;
  const cosE = Math.cos(e);
  const sinE = Math.sin(e);
  const cosA = Math.cos(a);
  const sinA = Math.sin(a);
  return normalize3([
    HERO_UP[0] * sinE + (HERO_EAST[0] * cosA + HERO_NORTH[0] * sinA) * cosE,
    HERO_UP[1] * sinE + (HERO_EAST[1] * cosA + HERO_NORTH[1] * sinA) * cosE,
    HERO_UP[2] * sinE + (HERO_EAST[2] * cosA + HERO_NORTH[2] * sinA) * cosE,
  ]);
}

// Helper: place ECEF Float64 point at Hero local (eastM, northM) and either absolute sea altitude OR height above terrain
export function heroPos(eastM, northM, altM, aboveGround = false) {
  const dir = localToECEF(HERO_UP, HERO_EAST, HERO_NORTH, eastM, northM, PLANET_RADIUS);
  let r;
  if (aboveGround) {
    const gElev = Math.max(0.0, sampleTerrainElevationExact(dir[0], dir[1], dir[2]));
    r = PLANET_RADIUS + gElev + altM;
  } else {
    r = PLANET_RADIUS + altM;
  }
  return [dir[0] * r, dir[1] * r, dir[2] * r];
}

// =============================================================================
// 6 FIXED JUDGING SHOTS (?shot=1 .. ?shot=6) + Bonus East Twilight Verification
// =============================================================================

export const SHOTS = {
  1: {
    id: 1,
    name: '1. Orbit (궤도)',
    shortName: '1 궤도',
    apply(camera) {
      // High orbit (~8,400 km) framing full curved globe, dazzling ocean sun glint,
      // giant swirling cyclonic clouds, sunlit hero continent, orange terminator & blue Rayleigh limb!
      const camDir = normalize3([
        HERO_UP[0] * 0.87 - HERO_EAST[0] * 0.45 - HERO_NORTH[0] * 0.20,
        HERO_UP[1] * 0.87 - HERO_EAST[1] * 0.45 - HERO_NORTH[1] * 0.20,
        HERO_UP[2] * 0.87 - HERO_EAST[2] * 0.45 - HERO_NORTH[2] * 0.20,
      ]);
      const r = PLANET_RADIUS + 8600000.0;
      const pos = [camDir[0] * r, camDir[1] * r, camDir[2] * r];
      // Look slightly offset from planet center so glowing limb & continent fill the frame heroically
      const target = [
        HERO_UP[0] * 500000.0 + HERO_EAST[0] * 350000.0 + HERO_NORTH[0] * 200000.0,
        HERO_UP[1] * 500000.0 + HERO_EAST[1] * 350000.0 + HERO_NORTH[1] * 200000.0,
        HERO_UP[2] * 500000.0 + HERO_EAST[2] * 350000.0 + HERO_NORTH[2] * 200000.0,
      ];
      camera.setPose(pos, target, [0, 1, 0]);
      // Sun angle chosen so specular reflection hits the open western ocean right in front of the camera!
      camera.sunDir = normalize3([
        HERO_UP[0] * 0.46 - HERO_EAST[0] * 0.62 + HERO_NORTH[0] * 0.63,
        HERO_UP[1] * 0.46 - HERO_EAST[1] * 0.62 + HERO_NORTH[1] * 0.63,
        HERO_UP[2] * 0.46 - HERO_EAST[2] * 0.62 + HERO_NORTH[2] * 0.63,
      ]);
    },
  },

  2: {
    id: 2,
    name: '2. Atmosphere Edge (대기 가장자리)',
    shortName: '2 대기 가장자리',
    apply(camera) {
      // Right at the Karman edge (92 km altitude) gazing across the curved planetary limb,
      // showing the razor-sharp electric-blue Rayleigh limb, golden twilight terminator, clouds & stars!
      const pos = heroPos(-680000.0, -240000.0, 92000.0, false);
      camera.setPoseFromAngles(pos, 26.0 * DEG, -11.2 * DEG);
      // Place sun gracefully off-axis near the limb so we see BOTH bright blue day limb & golden terminator glow!
      camera.sunDir = sunDirFromHeroAngles(10.0, 14.0);
    },
  },

  3: {
    id: 3,
    name: '3. Above Clouds (구름 위)',
    shortName: '3 구름 위',
    apply(camera) {
      // 10.6 km altitude above the 2.8-6.4 km volumetric cloud sea, looking across sunlit 3D billowing
      // cumulus tops, snow-capped alpine peaks piercing toward the clouds, and deep ozone-blue sky!
      const pos = heroPos(18000.0, -22000.0, 10600.0, false);
      camera.setPoseFromAngles(pos, 64.0 * DEG, -13.0 * DEG);
      camera.sunDir = sunDirFromHeroAngles(185.0, 18.0);
    },
  },

  4: {
    id: 4,
    name: '4. Mountains Below Clouds (구름 아래 산맥)',
    shortName: '4 구름 아래 산맥',
    apply(camera) {
      // 1,620 m ASL inside the wide carved canyon valley (floor ~260m -> ~1,360m AGL, safely BELOW the 2,800m cloud base!)
      // Looking ENE across towering snow-capped alpine peaks, terraced red-rock canyon walls, and volumetric clouds + shadows overhead!
      const east = 15500.0;
      const north = canyonCenterNorth(east);
      const pos = heroPos(east, north, 1620.0, false);
      camera.setPoseFromAngles(pos, 18.0 * DEG, 2.5 * DEG);
      camera.sunDir = sunDirFromHeroAngles(145.0, 22.0);
    },
  },

  5: {
    id: 5,
    name: '5. Sunset Beach (해변의 노을)',
    shortName: '5 해변의 노을',
    apply(camera) {
      // 22 m ABOVE GROUND overlooking the curved golden crescent beach, turquoise shoreline waves,
      // dramatic rocky headland, and blazing low sunset over the open western ocean!
      const pos = heroPos(48.0, -290.0, 22.0, true);
      camera.setPoseFromAngles(pos, 164.0 * DEG, -4.2 * DEG);
      camera.sunDir = sunDirFromHeroAngles(172.0, 2.2);
    },
  },

  6: {
    id: 6,
    name: '6. Surface 2m (지표면 2m)',
    shortName: '6 지표면 2m',
    apply(camera) {
      // EXACT 2.00 meters above ground on the golden sand & coastal rock transition right by the surf!
      // Low raking golden sunlight brings out wind-rippled sand, crystalline sand grains, weathered boulders, pebbles & waves!
      const pos = heroPos(18.0, -28.0, 2.0, true);
      camera.setPoseFromAngles(pos, 148.0 * DEG, -14.5 * DEG);
      camera.sunDir = sunDirFromHeroAngles(192.0, 8.5);
    },
  },

  // Bonus physical verification shot (accessible via HUD button or ?shot=7) for Earth's shadow + Belt of Venus!
  7: {
    id: 7,
    name: 'East Twilight (지구 그림자 / 금성대)',
    shortName: '동쪽 박명',
    apply(camera) {
      // Perched out over the open western sea looking South-East/East across low horizon while sun is -2.2 deg below West!
      // Unmistakably shows the dark indigo-slate Earth's shadow band rising in the east topped by the rosy pink Belt of Venus!
      const pos = heroPos(-65000.0, -2000.0, 220.0, false);
      camera.setPoseFromAngles(pos, 0.0 * DEG, 5.2 * DEG);
      camera.sunDir = sunDirFromHeroAngles(180.0, -2.2);
    },
  },
};

// =============================================================================
// 90-SECOND CHOREOGRAPHED AUTOMATIC DESCENT (?demo=1)
// 0-18s:  Orbit Sunrise (sun rising over curved limb, blue rim, ocean glint, spiral cyclones)
// 18-36s: Atmospheric Entry (8,000km -> 14km dive through upper atmosphere)
// 36-52s: Cloud Penetration (14km -> 6.2km -> INSIDE 3D cloud at 4.5km -> emerge below at 1.9km!)
// 52-72s: Canyon Flight (weave gracefully down the meandering red-rock grand canyon toward the sea)
// 72-90s: Sunset Beach Landing (emerge onto crescent bay, glide smoothly down to 2.0m at sunset!)
// =============================================================================

export class DemoDirector {
  constructor() {
    this.active = false;
    this.paused = false;
    this.time = 0.0;
    this.duration = 90.0;
    this.phaseLabel = 'Orbit Sunrise';
  }

  start(startTimeSec = 0.0) {
    this.active = true;
    this.paused = false;
    this.time = clamp(startTimeSec, 0.0, this.duration);
  }

  stop() {
    this.active = false;
  }

  // Smooth waypoint evaluation (exact Float64, logarithmic altitude interpolation for silky descent!)
  evaluate(tSec, camera) {
    const t = clamp(tSec, 0.0, this.duration);

    if (t < 18.0) {
      // --- PHASE 1: ORBIT SUNRISE (0s -> 18s) ---
      this.phaseLabel = 'Phase 1 / 5 · Orbit Sunrise (궤도 일출)';
      const u = smootherstep(0.0, 18.0, t);

      // Orbit gently around limb from night-terminator side into golden sunrise & ocean glint
      const dir0 = normalize3([
        HERO_UP[0] * 0.78 - HERO_EAST[0] * 0.54 - HERO_NORTH[0] * 0.31,
        HERO_UP[1] * 0.78 - HERO_EAST[1] * 0.54 - HERO_NORTH[1] * 0.31,
        HERO_UP[2] * 0.78 - HERO_EAST[2] * 0.54 - HERO_NORTH[2] * 0.31,
      ]);
      const dir1 = normalize3([
        HERO_UP[0] * 0.96 - HERO_EAST[0] * 0.25 - HERO_NORTH[0] * 0.12,
        HERO_UP[1] * 0.96 - HERO_EAST[1] * 0.25 - HERO_NORTH[1] * 0.12,
        HERO_UP[2] * 0.96 - HERO_EAST[2] * 0.25 - HERO_NORTH[2] * 0.12,
      ]);
      const camDir = slerpDir(dir0, dir1, u);
      const alt = Math.exp(Math.log(8200000.0) * (1 - u) + Math.log(3200000.0) * u);
      const r = PLANET_RADIUS + alt;
      const pos = [camDir[0] * r, camDir[1] * r, camDir[2] * r];

      // Look transitions from grazing sunlit limb -> hero continent
      const look0 = [
        HERO_UP[0] * 2600000.0 + HERO_EAST[0] * 2400000.0 + HERO_NORTH[0] * 900000.0,
        HERO_UP[1] * 2600000.0 + HERO_EAST[1] * 2400000.0 + HERO_NORTH[1] * 900000.0,
        HERO_UP[2] * 2600000.0 + HERO_EAST[2] * 2400000.0 + HERO_NORTH[2] * 900000.0,
      ];
      const look1 = heroPos(26000.0, 0.0, 0.0, false);
      const target = lerp3(look0, look1, u);
      camera.setPose(pos, target, [0, 1, 0]);

      // Sun rises smoothly over the planet's curved limb! (from behind limb -> crisp sunlit terminator!)
      const sunElev = -28.0 + u * 54.0;
      const sunAzim = 32.0 + u * 118.0;
      camera.sunDir = sunDirFromHeroAngles(sunAzim, sunElev);

    } else if (t < 36.0) {
      // --- PHASE 2: ATMOSPHERIC ENTRY (18s -> 36s) ---
      this.phaseLabel = 'Phase 2 / 5 · Atmospheric Entry (대기 진입)';
      const u = smootherstep(18.0, 36.0, t);

      // Exponential descent from 3,200 km -> 13 km above the alpine clouds!
      const alt = Math.exp(Math.log(3200000.0) * (1 - u) + Math.log(13500.0) * u);
      const dir0 = normalize3([
        HERO_UP[0] * 0.96 - HERO_EAST[0] * 0.25 - HERO_NORTH[0] * 0.12,
        HERO_UP[1] * 0.96 - HERO_EAST[1] * 0.25 - HERO_NORTH[1] * 0.12,
        HERO_UP[2] * 0.96 - HERO_EAST[2] * 0.25 - HERO_NORTH[2] * 0.12,
      ]);
      const dir1 = localToECEF(HERO_UP, HERO_EAST, HERO_NORTH, 42000.0, canyonCenterNorth(42000.0), PLANET_RADIUS);
      const camDir = slerpDir(dir0, dir1, u);
      const r = PLANET_RADIUS + alt;
      const pos = [camDir[0] * r, camDir[1] * r, camDir[2] * r];

      const look0 = heroPos(26000.0, 0.0, 0.0, false);
      const look1 = heroPos(33500.0, canyonCenterNorth(33500.0), 6075.0, false);
      const target = lerp3(look0, look1, u);
      const upHint = slerpDir([0, 1, 0], camDir, u);
      camera.setPose(pos, target, upHint);

      camera.sunDir = sunDirFromHeroAngles(150.0 + u * 25.0, 26.0 - u * 4.0);

    } else if (t < 52.0) {
      // --- PHASE 3: CLOUD PENETRATION (36s -> 52s) ---
      // Dive cleanly right down the carved canyon corridor through the 6.4km..2.8km cloud deck -> 1.7km below clouds!
      this.phaseLabel = 'Phase 3 / 5 · Cloud Penetration (구름 돌파)';
      const u = smootherstep(36.0, 52.0, t);

      const east = 42000.0 * (1 - u) + 30000.0 * u;
      const north = canyonCenterNorth(east);
      const targetAltASL = Math.exp(Math.log(13500.0) * (1 - u) + Math.log(1680.0) * u);
      // Guarantee safe clearance above canyon floor at every second!
      const dir = localToECEF(HERO_UP, HERO_EAST, HERO_NORTH, east, north, PLANET_RADIUS);
      const groundElev = Math.max(0.0, sampleTerrainElevationExact(dir[0], dir[1], dir[2]));
      const safeAlt = Math.max(targetAltASL, groundElev + 650.0);
      const pos = [dir[0] * (PLANET_RADIUS + safeAlt), dir[1] * (PLANET_RADIUS + safeAlt), dir[2] * (PLANET_RADIUS + safeAlt)];

      // Look ahead along descent path into the billowing cloud tops, through the mist toward the canyon!
      const lookEast = east - 8500.0;
      const lookNorth = canyonCenterNorth(Math.max(0, lookEast));
      const lookAlt = Math.max(580.0, safeAlt * 0.45);
      const target = heroPos(lookEast, lookNorth, lookAlt, false);
      camera.setPose(pos, target, normalize3(pos));

      camera.sunDir = sunDirFromHeroAngles(175.0, 22.0 - u * 8.0);

    } else if (t < 72.0) {
      // --- PHASE 4: CANYON FLIGHT (52s -> 72s) ---
      // Swoop smoothly along the winding river canyon floor (east 30km -> 1.1km) between stratified red cliffs!
      this.phaseLabel = 'Phase 4 / 5 · Canyon Flight (협곡 비행)';
      const u = (t - 52.0) / 20.0;
      const us = smootherstep(0.0, 1.0, u);

      const east = 30000.0 * (1 - us) + 1150.0 * us;
      const north = canyonCenterNorth(east);
      const altAboveGround = 1050.0 * Math.pow(1 - us, 1.55) + 165.0;
      const pos = heroPos(east, north, altAboveGround, true);

      // Look 1.8 km ahead down the winding canyon centerline!
      const lookEast = Math.max(-400.0, east - 1800.0);
      const lookNorth = canyonCenterNorth(Math.max(0.0, lookEast));
      const lookAlt = Math.max(25.0, altAboveGround * 0.52);
      const target = heroPos(lookEast, lookNorth, lookAlt, true);

      // Subtle natural flight banking around canyon bends
      const nAhead = canyonCenterNorth(Math.max(0, east - 600.0));
      const nBehind = canyonCenterNorth(east + 600.0);
      const curvature = clamp((nAhead + nBehind - 2.0 * north) * 0.0022, -0.20, 0.20);
      const enu = localENU(pos);
      const bankedUp = normalize3([
        enu.up[0] + enu.north[0] * curvature,
        enu.up[1] + enu.north[1] * curvature,
        enu.up[2] + enu.north[2] * curvature,
      ]);
      camera.setPose(pos, target, bankedUp);

      // Sun smoothly descends toward golden sunset over the western ocean ahead!
      camera.sunDir = sunDirFromHeroAngles(175.0 - us * 4.0, 14.0 - us * 10.5);

    } else {
      // --- PHASE 5: SUNSET BEACH LANDING (72s -> 90s) ---
      // Glide out of canyon mouth onto the curved golden crescent bay and settle to EXACT 2.00m above the sand!
      this.phaseLabel = 'Phase 5 / 5 · Sunset Beach Landing (노을 해변 착륙 · 2m)';
      const u = smootherstep(72.0, 90.0, t);

      const east = 1150.0 * Math.pow(1 - u, 1.75) + 18.0 * (1 - Math.pow(1 - u, 1.75));
      const north = canyonCenterNorth(Math.max(0, east)) * (1 - u) + (-28.0) * u;
      // Exponential flare descent from 165m down to exact 2.00m!
      const altAboveGround = Math.exp(Math.log(165.0) * (1 - u) + Math.log(2.0) * u);
      const pos = heroPos(east, north, altAboveGround, true);

      // Smoothly transition look from glowing sunset bay -> downward glance over rippling sand grains, rocks & surf!
      const azim = (176.0 * (1 - u) + 148.0 * u) * DEG;
      const pitch = (-5.5 * (1 - u) + (-13.0) * u) * DEG;
      camera.setPoseFromAngles(pos, azim, pitch);

      // Rich glowing sunset dipping gently down to +2.6 deg over the open ocean!
      camera.sunDir = sunDirFromHeroAngles(172.0, 3.5 - u * 0.9);
    }
  }

  update(dtSec, camera) {
    if (!this.active) return;
    if (!this.paused) {
      this.time += dtSec;
      if (this.time >= this.duration) {
        this.time = this.duration;
        this.paused = true;
      }
    }
    this.evaluate(this.time, camera);
  }
}
