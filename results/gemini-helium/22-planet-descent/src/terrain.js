// Planetary constants, landmarks, and deterministic Float64 terrain height & biome evaluator.
// All elevation & coordinate calculations happen in IEEE-754 Float64 (~1.3 nm precision at 6,000 km).

import {
  clamp, mix, smoothstep, smootherstep,
  latLonToDir, makeTangentFrame, v3Dot
} from './math64.js';
import { gradNoise3, fbm3, ridged3 } from './noise.js';

export const R_PLANET = 6_000_000.0;        // 6,000 km radius
export const R_ATMO = 6_100_000.0;          // 100 km atmosphere
export const CLOUD_BOTTOM = 2_600.0;        // 2.6 km cloud base
export const CLOUD_TOP = 7_800.0;           // 7.8 km cloud tops
export const MAX_TERRAIN_HEIGHT = 7_500.0;  // Conservative bounding max for culling
export const MIN_TERRAIN_HEIGHT = -6_500.0;

// Local origin centered at the iconic Sunset Beach on the western coast of the main continent.
// Facing West (-east) opens onto a vast ocean for uninterrupted sunset reflections.
export const BEACH_LAT = 16.0;
export const BEACH_LON = 0.0;
export const BEACH_UP = latLonToDir(BEACH_LAT, BEACH_LON);
export const BEACH_FRAME = makeTangentFrame(BEACH_UP);

// Convert local tangent-plane meters (east, north) near the Sunset Beach to a unit sphere dir
export function beachLocalToDir(eastM, northM, out = [0, 0, 0]) {
  const e = BEACH_FRAME.east;
  const n = BEACH_FRAME.north;
  const u = BEACH_FRAME.up;
  const te = eastM / R_PLANET;
  const tn = northM / R_PLANET;
  const x = u[0] + e[0] * te + n[0] * tn;
  const y = u[1] + e[1] * te + n[1] * tn;
  const z = u[2] + e[2] * te + n[2] * tn;
  const inv = 1 / Math.hypot(x, y, z);
  out[0] = x * inv;
  out[1] = y * inv;
  out[2] = z * inv;
  return out;
}

// Convert unit sphere dir to approximate local tangent meters (east, north) around BEACH_UP.
// Accurate to sub-mm near the beach and clean out to ~600 km.
function dirToBeachLocal(dx, dy, dz, out) {
  const u = BEACH_FRAME.up;
  const d = dx * u[0] + dy * u[1] + dz * u[2];
  if (d <= 0.1) return false;
  const e = BEACH_FRAME.east;
  const n = BEACH_FRAME.north;
  const inv = R_PLANET / d;
  out[0] = (dx * e[0] + dy * e[1] + dz * e[2]) * inv;
  out[1] = (dx * n[0] + dy * n[1] + dz * n[2]) * inv;
  return true;
}

// Winding Grand Canyon centerline: north(east) in local meters
export function canyonCenterNorth(eastM) {
  return (
    1_750.0 +
    2_600.0 * Math.sin(eastM / 5_400.0 + 0.35) +
    1_150.0 * Math.sin(eastM / 2_150.0 - 0.6)
  );
}

// Canyon width as a function of eastM (wider near coast mouth)
export function canyonHalfWidth(eastM) {
  const mouthFlare = smoothstep(14_000, 3_000, eastM) * 950;
  return 420 + mouthFlare + 120 * Math.sin(eastM / 3_100 + 1.2);
}

// Canonical landmarks used by shots & the 90s demo flight
export const LANDMARKS = {
  beach: { east: 0, north: 0 },
  beachGround2m: { east: 24, north: -18 },
  beachSunsetCam: { east: 62, north: -148 },
  canyonMouth: { east: 4_000, north: canyonCenterNorth(4_000) },
  canyonMid: { east: 18_500, north: canyonCenterNorth(18_500) },
  canyonHead: { east: 34_000, north: canyonCenterNorth(34_000) },
  // Alpine valley looking northeast at jagged snow-capped peaks beneath the cloud deck
  alpineValley: { east: 39_000, north: 18_000 },
  alpinePeakMain: { east: 51_500, north: 26_500 },
  alpinePeakWest: { east: 45_500, north: 30_000 },
  alpinePeakEast: { east: 58_000, north: 21_500 },
};

// Reusable scratch buffers to keep per-vertex evaluation allocation-free
const _loc = new Float64Array(2);

// Primary continent mask: vast ocean west of lon=0, main continent east of lon=0,
// secondary continent & island chains elsewhere for rich orbital silhouette.
function globalContinentMask(dx, dy, dz) {
  // Subtle domain warp for realistic organic tectonic coastlines
  const wx = gradNoise3(dx * 1.9 + 2.1, dy * 1.9 - 1.3, dz * 1.9 + 4.7) * 0.24;
  const wy = gradNoise3(dx * 1.9 - 3.4, dy * 1.9 + 2.6, dz * 1.9 - 1.8) * 0.24;
  const wz = gradNoise3(dx * 1.9 + 5.2, dy * 1.9 + 0.9, dz * 1.9 - 3.1) * 0.24;

  const pnx = dx + wx;
  const pny = dy + wy;
  const pnz = dz + wz;

  const f = fbm3(pnx * 1.65, pny * 1.65, pnz * 1.65, 5, 2.05, 0.5);
  const fFine = gradNoise3(dx * 6.5 + 1.3, dy * 6.5 - 2.2, dz * 6.5 + 0.8) * 0.08;

  // Bias: prime hemisphere east of BEACH_LON rises into a grand continent; west drops to ocean
  const lon = Math.atan2(dx, dz); // [-pi, pi]
  const lat = Math.asin(clamp(dy, -1, 1));

  // Strong organic domain-warped longitude/latitude so coastlines form natural peninsulas, bays, and archipelagos
  const coastWarpLon = fbm3(dx * 2.4 + 4.1, dy * 2.4 - 1.7, dz * 2.4 + 2.3, 4, 2.05, 0.5) * 0.42;
  const coastWarpLat = fbm3(dx * 2.4 - 3.3, dy * 2.4 + 2.9, dz * 2.4 - 1.2, 4, 2.05, 0.5) * 0.28;
  const wLon = lon + coastWarpLon;
  const wLat = lat + coastWarpLat;

  // Main Eurasia-scale continent roughly east of lon=0 with rich organic bays
  const mainLonMask = smoothstep(-0.14, 0.28, wLon) * smoothstep(1.65, 1.02, wLon);
  const mainLatMask = smoothstep(-0.58, -0.06, wLat) * smoothstep(1.30, 0.78, wLat);
  const mainBias = mainLonMask * mainLatMask * 0.44;

  // Secondary western continent far across the sunset ocean (for rich globe rotation)
  const westLonMask = smoothstep(-0.92, -1.42, wLon) * smoothstep(-2.6, -2.02, wLon);
  const westLatMask = smoothstep(-0.62, 0.02, wLat) * smoothstep(0.92, 0.34, wLat);
  const westBias = westLonMask * westLatMask * 0.36;

  // Southern polar landmass / ice continent
  const southBias = smoothstep(-0.94, -1.25, lat) * 0.38;

  // Gently guarantee open western ocean right off the Sunset Beach (small smooth regional basin)
  const beachSea = Math.exp(-Math.pow((lon + 0.24) / 0.26, 2) - Math.pow((lat - 0.28) / 0.34, 2));

  const continentVal = f + fFine + mainBias + westBias + southBias - beachSea * 0.28 - 0.05;
  return continentVal;
}

// Compute terrain elevation (meters) and biome weights at unit direction (dx, dy, dz).
// When `detailScale` is true (or always for close patches), high-frequency micro-relief is included.
// Writes to `out`: [elev, moisture, temp, rockness, snowMask, sandMask, canyonStrata]
export function evaluateTerrain(dx, dy, dz, maxFreqMeters = 0.25, out = null) {
  const cont = globalContinentMask(dx, dy, dz);
  const latAbs = Math.abs(Math.asin(clamp(dy, -1, 1))); // [0, pi/2]
  const lat = Math.asin(clamp(dy, -1, 1));

  // Base land vs deep ocean curve
  let elev;
  if (cont < 0) {
    // Ocean shelf -> abyssal plain (-6000m)
    const d = clamp(-cont, 0, 1);
    const shelf = smoothstep(0, 0.09, d);
    const oceanRough = gradNoise3(dx * 12, dy * 12, dz * 12) * 380;
    elev = -shelf * 220 - Math.pow(d, 0.85) * 5_600 + oceanRough * shelf;
  } else {
    // Coastal plain -> interior rolling highlands
    const l = clamp(cont, 0, 1);
    const plain = smoothstep(0, 0.25, l) * 650;
    const hillNoise = fbm3(dx * 14 + 3.1, dy * 14 - 1.7, dz * 14 + 2.4, 4, 2.1, 0.5);
    const highland = Math.pow(l, 1.35) * 1_650 + hillNoise * smoothstep(0.02, 0.22, l) * 420;
    elev = plain + highland;

    // Tectonic mountain belts (ridged multifractal)
    const beltMask = smoothstep(0.08, 0.36, l) * smoothstep(-0.25, 0.45, gradNoise3(dx * 3.8 - 2.3, dy * 3.8 + 1.9, dz * 3.8 - 0.7));
    if (beltMask > 0.001) {
      const ridge = ridged3(dx * 18.0 + 4.2, dy * 18.0 - 3.6, dz * 18.0 + 1.1, 5, 2.15, 0.52);
      const ridgeDetail = maxFreqMeters < 800
        ? ridged3(dx * 95.0, dy * 95.0, dz * 95.0, 3, 2.1, 0.5) * 260
        : 0;
      elev += beltMask * (Math.pow(ridge, 1.45) * 5_200 + ridgeDetail * ridge);
    }
  }

  // Regional biomes: desert belt ~15°-33° latitude, tempered by continental interior noise
  const moistureNoise = fbm3(dx * 4.5 + 8.1, dy * 4.5 - 3.2, dz * 4.5 + 6.7, 3);
  const subtropical = Math.exp(-Math.pow((latAbs - 0.40) / 0.22, 2));
  let moisture = clamp(0.55 + moistureNoise * 0.65 - subtropical * 0.52, 0, 1);
  let canyonStrata = 0;
  let localSandBoost = 0;
  let localRockBoost = 0;
  let riverMask = 0;

  // High-precision local showcase region (Sunset Beach + Grand Canyon + Alpine Range)
  // Blended seamlessly over the global planet so shots & demo are dramatic and coherent.
  if (dirToBeachLocal(dx, dy, dz, _loc)) {
    const east = _loc[0];
    const north = _loc[1];
    const distFromOrigin = Math.hypot(east, north);

    if (distFromOrigin < 160_000) {
      // --- 1. Sculpted Sunset Beach & Crescent Bay (east ∈ [-4km, +3.5km], north ∈ [-4.5km, +4.5km]) ---
      const bayFade = 1 - smoothstep(22_000, 110_000, distFromOrigin);

      // Gentle overall coastline placing sea to the west (east < 0) and continent to the east (east > 0)
      const coastWave =
        Math.sin(north / 4_200 + 0.2) * 850 +
        Math.sin(north / 1_350 - 0.8) * 240 +
        gradNoise3(dx * 160, dy * 160, dz * 160) * 180;

      // Crescent cove curve wrapping gently around (east=0, north=0)
      const coveCurve = Math.pow(north / 1_650, 2) * 165;
      const coveBlend = Math.exp(-Math.pow(north / 2_100, 2) - Math.pow(east / 2_800, 2));
      const shoreX = mix(coastWave, -coveCurve * 0.85, coveBlend * 0.92);
      const signedEast = east - shoreX;

      // Base beach + shelf profile
      let localElev;
      if (signedEast < 0) {
        // Gentle golden shallow shelf dropping smoothly into deep sapphire ocean
        const dSea = -signedEast;
        const shallow = smoothstep(0, 420, dSea) * 18.0;
        const midSlope = smoothstep(350, 6_000, dSea) * 320.0;
        const abyss = smoothstep(3_000, 75_000, dSea) * 3_800.0;
        localElev = -(shallow + midSlope + abyss);
      } else {
        // Flat gentle beach rising into dunes and inland plateau
        const beachRise = smoothstep(0, 55, signedEast) * 3.4 + smoothstep(0, 220, signedEast) * 6.5;
        const duneRise = smoothstep(55, 1_400, signedEast) * 42.0;
        const plateauRise = smoothstep(1_200, 12_000, signedEast) * 1_180.0;
        localElev = beachRise + duneRise + plateauRise;

        // Flanking rocky headland cliffs north & south of the crescent sunset bay
        const headlandDist = Math.abs(north - 120) - 380;
        const headlandN = smoothstep(40, 650, headlandDist) * Math.exp(-Math.pow(signedEast / 900, 2)) * (1 - smoothstep(1_400, 4_200, Math.abs(north)));
        const headlandShape = ridged3(east * 0.0022 + 1.1, north * 0.0022 - 0.7, 0.5, 3);
        localElev += headlandN * (45 + headlandShape * 115);

        // Coastal ridge line behind the beach (east ~1.2..4km)
        const rearHills = smoothstep(650, 3_200, signedEast) * smoothstep(25_000, 6_000, signedEast);
        localElev += rearHills * fbm3(east * 0.00055, north * 0.00055, 1.3, 3) * 180;
      }

      // Fine beach dunes & sand hummocks near the shore (subtle so 2m shot has real relief!)
      if (maxFreqMeters < 200) {
        const beachZone = Math.exp(-Math.pow(signedEast / 260, 2)) * Math.exp(-Math.pow(north / 900, 2));
        if (beachZone > 0.01) {
          const micro = gradNoise3(east * 0.055 + 3.1, north * 0.055 - 1.4, 2.2) * 0.42;
          const micro2 = maxFreqMeters < 30
            ? gradNoise3(east * 0.22 - 0.7, north * 0.22 + 4.3, 5.1) * 0.09
            : 0;
          // Smooth wet waterline right near signedEast = 0
          const wetFlatten = smoothstep(-8, 12, signedEast);
          localElev += (micro + micro2) * beachZone * (0.25 + 0.75 * wetFlatten);
        }
      }

      // --- 2. Grand Canyon Gorge (east ∈ [2.2km, 38km]) ---
      if (east > 1_200 && east < 42_000 && Math.abs(north - 1_800) < 9_500) {
        const along = smoothstep(1_800, 6_500, east) * (1 - smoothstep(33_000, 40_500, east));
        const cn = canyonCenterNorth(east);
        const warpN = gradNoise3(east * 0.00045 + 7.2, north * 0.00045 - 2.1, 3.3) * 280;
        const distC = Math.abs(north + warpN - cn);
        const hw = canyonHalfWidth(east);

        // Canyon carved cleanly into the red-rock desert plateau
        const rimProfile = smoothstep(hw * 0.85, hw * 2.45, distC);
        // Sedimentary stepped terraces along canyon walls
        const terrRaw = rimProfile * 4.5;
        const terraced = (Math.floor(terrRaw) + smoothstep(0.15, 0.85, terrRaw - Math.floor(terrRaw))) / 4.5;
        const wallHeight = mix(rimProfile, terraced, 0.58);

        const floorElev = 14 + smoothstep(2_000, 38_000, east) * 190
          + gradNoise3(east * 0.0012, north * 0.0012, 8.1) * 18;
        const plateauElev = 1_240 + fbm3(east * 0.00018, north * 0.00018, 4.7, 3) * 210;

        // Craggy rock buttresses on canyon rim walls
        const crag = (maxFreqMeters < 400
          ? ridged3(east * 0.0022, north * 0.0022, 6.4, 3) * 95
          : 0) * (1 - Math.abs(wallHeight - 0.5) * 1.9);

        const canyonElev = mix(floorElev, plateauElev, wallHeight) + Math.max(0, crag);
        const canyonMask = along * (1 - smoothstep(hw * 2.4, hw * 4.8, distC));
        localElev = mix(localElev, canyonElev, canyonMask);

        canyonStrata = Math.max(canyonStrata, along * (1 - smoothstep(hw * 0.9, hw * 3.8, distC)));
        moisture = mix(moisture, 0.14, canyonMask * 0.9);
        localRockBoost = Math.max(localRockBoost, canyonMask * (1 - smoothstep(hw * 0.5, hw * 1.1, distC)) * 0.35 + canyonMask * smoothstep(0.12, 0.3, rimProfile) * (1 - smoothstep(0.75, 0.98, rimProfile)) * 0.95);
        // Subtle river channel along canyon floor
        riverMask = along * (1 - smoothstep(35, 110, distC));
      }

      // --- 3. Dramatic Alpine Mountain Range (northeast of beach & framing the canyon head) ---
      const alpineCenter = Math.hypot((east - 52_000) / 26_000, (north - 27_000) / 20_000);
      if (alpineCenter < 2.2) {
        const aMask = Math.pow(clamp(1 - alpineCenter / 2.2, 0, 1), 1.35);
        // Sculpted hero peaks around (51.5km, 26.5km), (45.5km, 30km), (58km, 21.5km)
        const p1 = Math.exp(-((east - 51_500) ** 2 + (north - 26_500) ** 2) / (5_800 ** 2)) * 4_400;
        const p2 = Math.exp(-((east - 45_500) ** 2 + (north - 30_000) ** 2) / (4_800 ** 2)) * 4_000;
        const p3 = Math.exp(-((east - 58_000) ** 2 + (north - 21_500) ** 2) / (5_200 ** 2)) * 4_200;
        const p4 = Math.exp(-((east - 49_000) ** 2 + (north - 35_500) ** 2) / (5_000 ** 2)) * 3_750;

        // Sharp jagged alpine ridged multifractal sculpting (dramatic rocky arêtes & spires!)
        const alpineRidge = ridged3(dx * 82 + 2.4, dy * 82 - 1.1, dz * 82 + 3.8, 5, 2.28, 0.58);
        const cragRidge = ridged3(dx * 210 - 1.3, dy * 210 + 2.1, dz * 210 - 0.8, 4, 2.20, 0.56);
        const fineRidge = maxFreqMeters < 600
          ? ridged3(dx * 460 + 0.5, dy * 460 - 1.7, dz * 460 + 2.3, 3, 2.1, 0.5) * 480
          : 0;

        // Carve a sweeping glacial valley around alpineValley (41km, 19km) so shot 4 has a majestic open vista
        const vDist = Math.hypot((east - 41_000) / 6_800, (north - 19_000) / 5_800);
        const valleyCarve = 1 - Math.exp(-vDist * vDist * 1.3) * 0.78;

        const peakSum = (p1 + p2 + p3 + p4) * (0.25 + 1.18 * Math.pow(alpineRidge, 1.8))
          + aMask * (Math.pow(alpineRidge, 1.9) * 4_300 + Math.pow(cragRidge, 1.65) * 1_550);
        localElev += (peakSum + fineRidge * (aMask + (p1 + p2 + p3) / 4_500)) * valleyCarve;
        localRockBoost = Math.max(localRockBoost, aMask * smoothstep(1_200, 2_400, localElev) * 0.95);
        // Sub-alpine meadow/green moisture boost on the alpine valley floor (instead of desert beige)
        moisture = mix(moisture, 0.62, aMask * 0.72);
      }

      // Blend local showcase cleanly into global planet
      elev = mix(elev, localElev, bayFade);

      // Golden sandy beach & dunes biome boost
      const beachSandZone = Math.exp(-Math.pow((signedEast - 12) / 145, 2)) * Math.exp(-Math.pow(north / 1_400, 2));
      localSandBoost = Math.max(localSandBoost, beachSandZone);
      // Warm arid desert plateau east of the beach
      const desertZone = smoothstep(2_200, 6_000, signedEast) * (1 - smoothstep(38_000, 65_000, signedEast)) * Math.exp(-Math.pow((north - 2_000) / 12_000, 2));
      moisture = mix(moisture, 0.16, desertZone * 0.85);
    }
  }

  // Temperature: cooler with latitude and altitude (lapse rate ~6.5°C / km)
  const seaTemp = 1.0 - Math.pow(latAbs / (Math.PI * 0.5), 1.45) * 1.15;
  const temp = clamp(seaTemp - Math.max(0, elev) / 5_400.0, -0.5, 1.2);

  // Subtle polar sea-ice / snowcap threshold
  const snowLineElev = mix(2_250, 100, smoothstep(0.65, 1.22, latAbs));
  const snowJitter = gradNoise3(dx * 42 + 1.5, dy * 42 - 0.8, dz * 42 + 3.2) * 360;
  const snowMask = elev > 0
    ? smoothstep(snowLineElev - 420, snowLineElev + 360, elev + snowJitter)
    : (latAbs > 1.24 ? smoothstep(1.24, 1.38, latAbs + snowJitter * 0.00018) * 0.85 : 0);

  // Desert sand mask (warm & dry lowlands/plateaus + local beach)
  const sandMask = clamp(
    Math.max(
      localSandBoost,
      smoothstep(0.38, 0.12, moisture) * smoothstep(0.28, 0.62, temp) * smoothstep(0, 80, elev) * (1 - smoothstep(2_200, 3_600, elev)) * 0.9,
      elev > -20 && elev < 26 ? smoothstep(26, 2, elev) * 0.72 : 0
    ),
    0, 1
  );

  // Exposed rock mask
  const rockness = clamp(
    Math.max(
      localRockBoost,
      smoothstep(1_800, 3_500, elev) * 0.75,
      smoothstep(0.32, 0.08, moisture) * 0.3
    ),
    0, 1
  );

  if (out) {
    out[0] = elev;
    out[1] = moisture;
    out[2] = temp;
    out[3] = rockness;
    out[4] = snowMask;
    out[5] = sandMask;
    out[6] = canyonStrata;
    out[7] = riverMask;
  }
  return elev;
}

// Convenience wrapper returning exact surface elevation (clamped >= 0 for ocean surface queries)
export function sampleHeightAtDir(dx, dy, dz, maxFreqMeters = 0.25) {
  return evaluateTerrain(dx, dy, dz, maxFreqMeters, null);
}

export function sampleGroundHeightAtDir(dx, dy, dz, maxFreqMeters = 0.25) {
  return Math.max(0, evaluateTerrain(dx, dy, dz, maxFreqMeters, null));
}

// Compute exact Float64 surface normal by central finite differences along the local tangent frame
const _tn = new Float64Array(8);
export function computeSurfaceNormal(dx, dy, dz, stepMeters, out = [0, 0, 0]) {
  const refY = Math.abs(dy) > 0.99 ? 0 : 1;
  const refZ = Math.abs(dy) > 0.99 ? 1 : 0;
  // e1 = normalize(ref × dir)
  let e1x = refY * dz - refZ * dy;
  let e1y = refZ * dx;
  let e1z = -refY * dx;
  const l1 = 1 / Math.hypot(e1x, e1y, e1z);
  e1x *= l1; e1y *= l1; e1z *= l1;
  // e2 = dir × e1
  const e2x = dy * e1z - dz * e1y;
  const e2y = dz * e1x - dx * e1z;
  const e2z = dx * e1y - dy * e1x;

  const eps = Math.max(0.25, stepMeters) / R_PLANET;
  const inv2 = 1 / (2 * Math.max(0.25, stepMeters));

  const p = (sx, sy, sz) => {
    const l = 1 / Math.hypot(sx, sy, sz);
    return evaluateTerrain(sx * l, sy * l, sz * l, stepMeters, _tn);
  };

  const hE = p(dx + e1x * eps, dy + e1y * eps, dz + e1z * eps);
  const hW = p(dx - e1x * eps, dy - e1y * eps, dz - e1z * eps);
  const hN = p(dx + e2x * eps, dy + e2y * eps, dz + e2z * eps);
  const hS = p(dx - e2x * eps, dy - e2y * eps, dz - e2z * eps);

  const dhde1 = (hE - hW) * inv2;
  const dhde2 = (hN - hS) * inv2;

  let nx = dx - e1x * dhde1 - e2x * dhde2;
  let ny = dy - e1y * dhde1 - e2y * dhde2;
  let nz = dz - e1z * dhde1 - e2z * dhde2;
  const nl = 1 / Math.hypot(nx, ny, nz);
  out[0] = nx * nl;
  out[1] = ny * nl;
  out[2] = nz * nl;
  return out;
}

// Biome RGB albedo approximation used inside per-patch 65x65 GPU data texture (sRGB-ish linear values).
// Fragment shader enriches this with Float64-anchored rock/sand/ripple/snow micro-details & strata.
export function computeBiomeAlbedo(elev, slope, moisture, temp, rockness, snowMask, sandMask, canyonStrata, riverMask, out) {
  let r, g, b;
  if (elev < 0) {
    // Seafloor: warm bright golden-tan sand in shallows, darker rocky silt deeper down
    const s = smoothstep(-28, -0.5, elev);
    r = mix(0.11, 0.56, s);
    g = mix(0.11, 0.47, s);
    b = mix(0.10, 0.31, s);
  } else {
    // Base lowland lush forest/vegetation vs arid savanna/desert
    const vegR = mix(0.11, 0.055, moisture);
    const vegG = mix(0.21, 0.145, moisture);
    const vegB = mix(0.06, 0.042, moisture);

    const dryR = 0.48;
    const dryG = 0.31;
    const dryB = 0.16;

    const arid = smoothstep(0.45, 0.15, moisture);
    r = mix(vegR, dryR, arid);
    g = mix(vegG, dryG, arid);
    b = mix(vegB, dryB, arid);

    // Golden beach / desert sand (warm sunlit golden-cream tone)
    const sandR = 0.66;
    const sandG = 0.52;
    const sandB = 0.34;
    r = mix(r, sandR, sandMask * 0.85);
    g = mix(g, sandG, sandMask * 0.85);
    b = mix(b, sandB, sandMask * 0.85);

    // Warm terracotta canyon walls (banded further in fragment shader using exact elevation!)
    if (canyonStrata > 0.01) {
      const band = 0.5 + 0.5 * Math.sin(elev * 0.075);
      const canR = mix(0.42, 0.58, band);
      const canG = mix(0.19, 0.30, band);
      const canB = mix(0.11, 0.17, band);
      const cAmt = canyonStrata * smoothstep(0.08, 0.42, slope + 0.18);
      r = mix(r, canR, cAmt);
      g = mix(g, canG, cAmt);
      b = mix(b, canB, cAmt);
    }

    // Exposed granite/basalt rock on steep cliffs and high altitudes
    const cliffRock = Math.max(smoothstep(0.18, 0.42, slope), rockness * smoothstep(0.10, 0.36, slope + 0.10));
    const rkR = mix(0.14, 0.22, clamp(temp, 0, 1));
    const rkG = mix(0.14, 0.20, clamp(temp, 0, 1));
    const rkB = mix(0.15, 0.19, clamp(temp, 0, 1));
    r = mix(r, rkR, cliffRock * 0.92);
    g = mix(g, rkG, cliffRock * 0.92);
    b = mix(b, rkB, cliffRock * 0.92);

    // Perpetual snowcaps (shed sharply off steep alpine rock cliffs -> dramatic dark granite & white couloirs!)
    const snowOnSlope = snowMask * (1 - smoothstep(0.15, 0.34, slope));
    r = mix(r, 0.90, snowOnSlope);
    g = mix(g, 0.93, snowOnSlope);
    b = mix(b, 0.98, snowOnSlope);

    // Thin canyon river ribbon (reflective teal-slate wash)
    if (riverMask > 0.01) {
      r = mix(r, 0.06, riverMask * 0.75);
      g = mix(g, 0.14, riverMask * 0.75);
      b = mix(b, 0.18, riverMask * 0.75);
    }
  }
  out[0] = r;
  out[1] = g;
  out[2] = b;
}

// Compute camera look-at direction dot helper for sun elevation checks
export function localSunElevationDeg(dir, sunDir) {
  return Math.asin(clamp(v3Dot(dir, sunDir), -1, 1)) * (180 / Math.PI);
}
