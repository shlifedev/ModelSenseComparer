// Planet-wide Float64 procedural terrain & biome generator
// Seamless 6,000 km planet with continents, oceans, alpine mountain ranges,
// deserts, polar/alpine eternal snow, plus smoothly integrated hero canyon & sunset beach.

import {
  PLANET_RADIUS,
  HERO_UP,
  HERO_EAST,
  HERO_NORTH,
} from './constants.js';
import { clamp, smoothstep, smootherstep } from './math.js';
import { simplex3D, fbm3D, ridged3D } from './noise.js';

// Exact meandering canyon centerline in Hero local coordinates (eastM in meters)
export function canyonCenterNorth(eastM) {
  // Smooth S-curve canyon winding from alpine basin (east ~ 45km) down to beach bay (east ~ 0)
  return (
    2600.0 * Math.sin(eastM * 0.000145) +
    950.0 * Math.sin(eastM * 0.00037 + 0.9) +
    280.0 * Math.sin(eastM * 0.00092 - 0.5)
  ) * smoothstep(200.0, 2600.0, eastM);
}

// Compute signed local coordinates (eastM, northM) relative to HERO_UP in exact Float64
export function sphereDirToHeroMeters(nx, ny, nz) {
  const dotUp = nx * HERO_UP[0] + ny * HERO_UP[1] + nz * HERO_UP[2];
  if (dotUp < 0.75) return null; // > ~41 degrees away (~4,300 km), outside hero blend zone

  // Chord projection onto local tangent plane, scaled by exact geodesic arc ratio
  const dotE = nx * HERO_EAST[0] + ny * HERO_EAST[1] + nz * HERO_EAST[2];
  const dotN = nx * HERO_NORTH[0] + ny * HERO_NORTH[1] + nz * HERO_NORTH[2];
  const sinT = Math.hypot(dotE, dotN);
  let arcScale = PLANET_RADIUS;
  if (sinT > 1e-8) {
    const theta = Math.atan2(sinT, dotUp);
    arcScale = (theta / sinT) * PLANET_RADIUS;
  }
  return {
    east: dotE * arcScale,
    north: dotN * arcScale,
    dist: Math.hypot(dotE, dotN) * arcScale,
  };
}

// Evaluate terrain elevation (meters) and biome attributes at exact Float64 unit sphere direction (nx, ny, nz).
// maxDetailFreq: spatial frequency limit in cycles per planet-radius (used for CDLOD Nyquist band-limiting!).
// Pass Infinity (or 1e7) for exact ground height queries (camera collision, Shot 6 exact 2m placement).
export function sampleTerrain(nx, ny, nz, maxDetailFreq = 1e7, out = null) {
  const res = out || { elev: 0, moisture: 0.5, rock: 0.0, sand: 0.0, snow: 0.0, canyon: 0.0 };

  // --- 1. Global Tectonic Continents & Oceans ---
  // Domain warp for realistic organic coastlines and tectonic arcs
  const wx = simplex3D(nx * 1.9 + 3.1, ny * 1.9 - 1.7, nz * 1.9 + 0.8) * 0.24;
  const wy = simplex3D(nx * 1.9 - 2.4, ny * 1.9 + 4.3, nz * 1.9 - 1.1) * 0.24;
  const wz = simplex3D(nx * 1.9 + 1.2, ny * 1.9 + 2.1, nz * 1.9 + 5.7) * 0.24;

  const pwx = nx + wx, pwy = ny + wy, pwz = nz + wz;
  let continent = fbm3D(pwx, pwy, pwz, 6, 2.05, 0.52, 1.45, maxDetailFreq);

  // Subtle macro continent bias around the hero region so the hero continent sits naturally
  // with vast shimmering ocean to the west (sun glint!) and grand continent to the east.
  const dotHero = nx * HERO_UP[0] + ny * HERO_UP[1] + nz * HERO_UP[2];
  if (dotHero > 0.45) {
    const dotE = nx * HERO_EAST[0] + ny * HERO_EAST[1] + nz * HERO_EAST[2];
    const dotN = nx * HERO_NORTH[0] + ny * HERO_NORTH[1] + nz * HERO_NORTH[2];
    const macroEnv = smootherstep(0.45, 0.82, dotHero);
    // East of hero -> land (+0.48), West of hero -> deep ocean (-0.52)
    const eastWestBias = Math.tanh((dotE + 0.015) * 14.0) * 0.48;
    // Also taper north/south slightly so the hero continent has dramatic bays & peninsulas visible from space
    const latShape = 1.0 - 0.55 * smoothstep(0.18, 0.50, Math.abs(dotN));
    const targetCont = eastWestBias * latShape + 0.05;
    continent = continent * (1.0 - macroEnv * 0.72) + targetCont * (macroEnv * 0.72);
  }

  // Convert continent scalar into ocean floor / coastal shelf / landmass base height
  let elev;
  const seaThreshold = 0.02;
  const landRaw = continent - seaThreshold;
  if (landRaw < 0.0) {
    // Ocean shelf dropping cleanly into abyssal ocean basin
    const shelf = smoothstep(-0.18, 0.0, landRaw);
    elev = -3400.0 * (1.0 - shelf) + landRaw * 1200.0;
  } else {
    // Smooth lowland plains rising gradually inland
    elev = Math.pow(landRaw, 1.15) * 1850.0;
  }

  // --- 2. Global Mountain Chains (Ridged Multifractal) ---
  const ridgeMask = smoothstep(0.03, 0.28, landRaw);
  const mountainBelt = smoothstep(-0.12, 0.45, simplex3D(pwx * 3.1 + 7.2, pwy * 3.1, pwz * 3.1 - 4.1));
  const globalRidge = ridged3D(pwx + 11.3, pwy - 5.2, pwz + 2.7, 7, 2.12, 0.52, 4.2, maxDetailFreq);
  const mountainHeight = Math.pow(globalRidge, 1.45) * 4400.0 * ridgeMask * (0.28 + 0.92 * mountainBelt);
  elev += mountainHeight;

  // --- 3. Global Biome Moisture & Aridity (Deserts vs Forests/Meadows) ---
  const absLat = Math.abs(ny);
  const subtropics = Math.exp(-Math.pow((absLat - 0.36) / 0.24, 2.0));
  const humidNoise = fbm3D(nx + 19.4, ny - 8.2, nz + 3.7, 4, 2.0, 0.5, 2.6, Math.min(maxDetailFreq, 60.0));
  let moisture = clamp(0.55 + humidNoise * 0.55 - subtropics * 0.42 - smoothstep(1400, 4200, elev) * 0.25, 0.0, 1.0);
  let desertMask = smoothstep(0.42, 0.16, moisture) * smoothstep(20.0, 400.0, elev) * smoothstep(2800.0, 1400.0, elev);

  // Add desert mesa / dune undulation globally
  if (desertMask > 0.01 && maxDetailFreq > 20.0) {
    const dune = fbm3D(nx, ny, nz, 4, 2.1, 0.48, 35.0, Math.min(maxDetailFreq, 900.0));
    elev += dune * 95.0 * desertMask;
  }

  let canyonMask = 0.0;
  let beachMask = 0.0;
  let rockBoost = 0.0;

  // --- 4. Hero Region Seamless Sculpting (Beach -> Grand Canyon -> Alpine Range -> Red Desert) ---
  const hero = sphereDirToHeroMeters(nx, ny, nz);
  if (hero && hero.dist < 580000.0) {
    const e = hero.east;   // meters east of beach shoreline
    const n = hero.north;  // meters north of bay center
    const blend = 1.0 - smootherstep(340000.0, 580000.0, hero.dist);

    // 4a. Curved Crescent Bay Coastline (west = open sea, east = beach rising to canyon & highlands)
    // Bay curves nicely: shoreline is at e = bayCurve(n)
    const bayCurve = 240.0 * Math.pow(n / 1400.0, 2.0) * smoothstep(3200.0, 400.0, Math.abs(n))
      - 380.0 * Math.exp(-Math.pow((Math.abs(n) - 1850.0) / 800.0, 2.0));
    const shoreDist = e - bayCurve; // < 0 is ocean, > 0 is land

    // Base hero elevation profile
    let heroElev;
    if (shoreDist < 0.0) {
      // Gentle sandy beach seabed sloping into deep pelagic ocean
      const nearShore = -shoreDist;
      const gentle = -nearShore * 0.028; // ~2.8m depth at 100m offshore -> gorgeous turquoise shallows!
      const deepDrop = -2400.0 * smootherstep(450.0, 38000.0, nearShore);
      heroElev = gentle + deepDrop;
    } else {
      // Gentle beach berm (0..180m) rising into coastal terraces & highlands (180m..45km)
      const beachSlope = shoreDist * 0.036 * (1.0 - smoothstep(45.0, 260.0, shoreDist));
      const coastalRise = 850.0 * smootherstep(140.0, 6800.0, shoreDist);
      const highlandPlateau = 1150.0 * smootherstep(5000.0, 32000.0, shoreDist);
      heroElev = 0.15 + beachSlope + coastalRise + highlandPlateau;
    }

    // Coastal headlands flanking the crescent beach (dramatic dark sea-cliffs framing Shot 5 & Shot 6!)
    const northHeadland = Math.exp(-Math.pow((n - 1550.0) / 720.0, 2.0)) * Math.exp(-Math.pow((e - 220.0) / 1400.0, 2.0));
    const southHeadland = Math.exp(-Math.pow((n + 1650.0) / 760.0, 2.0)) * Math.exp(-Math.pow((e - 180.0) / 1500.0, 2.0));
    const headlandFactor = Math.max(northHeadland, southHeadland);
    const headlandNoise = 0.65 + 0.35 * ridged3D(nx + 4.1, ny + 1.2, nz - 2.3, 4, 2.1, 0.5, 180.0, maxDetailFreq);
    heroElev += headlandFactor * 290.0 * headlandNoise;
    rockBoost = Math.max(rockBoost, headlandFactor * 0.9);

    // 4b. Towering Alpine Mountain Range (east 24km..190km, north -110km..+110km)
    const alpineEnv = smootherstep(14000.0, 42000.0, e)
      * (1.0 - smootherstep(115000.0, 210000.0, e))
      * (1.0 - smootherstep(45000.0, 140000.0, Math.abs(n)));
    if (alpineEnv > 0.001) {
      const alpRidge1 = ridged3D(nx * 1.0 + 2.3, ny * 1.0 - 1.4, nz * 1.0 + 4.8, 7, 2.08, 0.53, 62.0, maxDetailFreq);
      const alpRidge2 = ridged3D(nx * 1.0 - 5.7, ny * 1.0 + 3.1, nz * 1.0 - 2.2, 5, 2.15, 0.5, 210.0, maxDetailFreq);
      const peaks = (Math.pow(alpRidge1, 1.35) * 3750.0 + Math.pow(alpRidge2, 1.5) * 950.0);
      heroElev += alpineEnv * peaks;
    }

    // Flanking canyon plateau peaks & mesas (east 2km..48km) for dramatic Shot 4 & Canyon Flight!
    const canyonZoneEnv = smootherstep(450.0, 3500.0, e) * (1.0 - smootherstep(38000.0, 56000.0, e))
      * (1.0 - smootherstep(12000.0, 34000.0, Math.abs(n)));
    if (canyonZoneEnv > 0.001) {
      const wallRough = ridged3D(nx - 3.3, ny + 6.1, nz + 1.7, 6, 2.08, 0.52, 110.0, maxDetailFreq);
      heroElev += canyonZoneEnv * (320.0 + Math.pow(wallRough, 1.3) * 1450.0);
    }

    // 4c. Grand Carved Canyon cutting from alpine mountains (east ~46km) right down to the crescent beach bay!
    if (e > -500.0 && e < 52000.0) {
      const cNorth = canyonCenterNorth(Math.max(0, e));
      const dCanyon = Math.abs(n - cNorth);
      const canyonLengthMask = smootherstep(-180.0, 950.0, e) * (1.0 - smootherstep(40000.0, 51000.0, e));
      // Canyon width widens slightly at mouth & upper basin; natural 40-52 deg terraced Grand Canyon rim slopes!
      const halfWidth = 340.0 + 180.0 * Math.sin(e * 0.00022 + 0.5) + 460.0 * (1.0 - smoothstep(0.0, 3800.0, e));
      const rimWidth = halfWidth * 4.4;

      if (dCanyon < rimWidth * 1.35 && canyonLengthMask > 0.001) {
        // Organic meandering wall variation
        const wallWarp = fbm3D(nx + 8.4, ny - 2.1, nz + 5.5, 4, 2.05, 0.5, 240.0, Math.min(maxDetailFreq, 6000.0)) * 210.0;
        const dw = Math.max(0.0, dCanyon + wallWarp * 0.42);
        const uWall = clamp((dw - halfWidth * 0.35) / (rimWidth - halfWidth * 0.35), 0.0, 1.0);

        // Stepped Grand-Canyon sedimentary terrace profile (flat floor + terraced cliff walls!)
        const smoothWall = uWall * uWall * (3.0 - 2.0 * uWall);
        const strataStep = smoothWall + 0.035 * Math.sin(smoothWall * Math.PI * 5.0) * (1.0 - Math.abs(2.0 * smoothWall - 1.0));
        const profile = clamp(strataStep, 0.0, 1.0);

        // Gently sloping canyon river floor from 4m at mouth to 680m at 42km
        const riverFloorElev = 2.0 + Math.pow(Math.max(0, e) / 42000.0, 1.25) * 720.0;
        // Subtle river channel groove along very center
        const riverGroove = (1.0 - smoothstep(25.0, 110.0, dw)) * 8.0 * smoothstep(600.0, 3000.0, e);

        const carvedElev = riverFloorElev - riverGroove;
        const carveStrength = (1.0 - profile) * canyonLengthMask;
        heroElev = heroElev * (1.0 - carveStrength) + carvedElev * carveStrength;

        // Mark steep canyon walls for rich red-ochre sedimentary strata shading
        const wallBand = smoothstep(0.06, 0.25, uWall) * (1.0 - smoothstep(0.75, 0.98, uWall)) * canyonLengthMask;
        canyonMask = Math.max(canyonMask, wallBand);
        rockBoost = Math.max(rockBoost, wallBand * 0.95);
      }
    }

    // 4d. Hero Red-Ochre Desert Plateau (southeast of alpine range: east 130..360km, north -230..-20km)
    const heroDesert = smootherstep(95000.0, 150000.0, e)
      * (1.0 - smootherstep(290000.0, 380000.0, e))
      * smootherstep(-250000.0, -170000.0, n)
      * (1.0 - smootherstep(-45000.0, 15000.0, n));
    if (heroDesert > 0.01) {
      const duneRidges = fbm3D(nx * 1.4, ny * 0.9, nz * 1.4, 5, 2.05, 0.5, 85.0, Math.min(maxDetailFreq, 3000.0));
      heroElev = heroElev * (1.0 - heroDesert * 0.45) + (680.0 + duneRidges * 180.0) * (heroDesert * 0.45);
      desertMask = Math.max(desertMask, heroDesert * 0.95);
      moisture = moisture * (1.0 - heroDesert * 0.85);
    }

    // 4e. Beach & micro-topography around the crescent bay (Shot 5 & Shot 6!)
    const beachZone = smootherstep(-120.0, 12.0, shoreDist) * (1.0 - smootherstep(55.0, 260.0, shoreDist))
      * (1.0 - smootherstep(850.0, 1650.0, Math.abs(n)));
    beachMask = beachZone;

    // Gentle natural beach berm ripples & coastal rock outcrops at fine LODs (no popping due to Nyquist band-limit!)
    if (hero.dist < 18000.0 && maxDetailFreq > 400.0) {
      // Medium-scale beach undulations & rocky coastal outcrops (wavelength ~15m to 80m)
      const medDetail = fbm3D(nx + 2.7, ny - 4.1, nz + 9.3, 4, 2.05, 0.5, 4200.0, Math.min(maxDetailFreq, 120000.0));
      const coastalRocks = smoothstep(0.28, 0.62, simplex3D(nx * 14000.0, ny * 14000.0, nz * 14000.0));

      // Keep sandy beach near Shot 6 gently sloped with real tactile micro-dunes & scattered coastal rock boulders!
      const outcropMask = smoothstep(-2.0, 4.0, heroElev) * (1.0 - smoothstep(40.0, 180.0, heroElev));
      const nearShot6 = Math.exp(-Math.pow((e - 22.0) / 16.0, 2.0) - Math.pow((n + 14.0) / 16.0, 2.0));

      heroElev += medDetail * (1.4 * (1.0 - beachZone * 0.65));

      // Add sculpted coastal rock clusters & weathered beach boulders right around shoreline & Shot 6!
      if (maxDetailFreq > 80000.0) {
        const boulderField = ridged3D(nx - 1.3, ny + 7.4, nz - 4.2, 4, 2.1, 0.5, 180000.0, Math.min(maxDetailFreq, 4500000.0));
        const pebbleWave = fbm3D(nx + 5.1, ny - 2.9, nz + 1.8, 3, 2.1, 0.45, 750000.0, Math.min(maxDetailFreq, 9000000.0));

        // Realistic coastal rock outcrop clusters flanking the sandy beach path (0.35m..1.4m sculpted boulders!)
        const rockCluster = smoothstep(0.18, 0.54, simplex3D(nx * 95000.0 + 3.1, ny * 95000.0, nz * 95000.0 - 1.7));
        // Hero sculpted coastal rock formation just 6-14m off to the left/right of Shot 6's view
        const heroBoulder1 = Math.exp(-Math.pow((e - 10.5) / 2.6, 2.0) - Math.pow((n + 20.5) / 2.4, 2.0)) * (0.65 + 0.55 * boulderField);
        const heroBoulder2 = Math.exp(-Math.pow((e - 13.0) / 1.8, 2.0) - Math.pow((n + 35.0) / 2.2, 2.0)) * (0.55 + 0.50 * boulderField);
        const heroBoulder3 = Math.exp(-Math.pow((e - 4.5) / 3.5, 2.0) - Math.pow((n + 11.0) / 3.0, 2.0)) * (0.95 + 0.65 * boulderField);
        const heroRocks = Math.max(heroBoulder1, Math.max(heroBoulder2, heroBoulder3));

        const boulderH = Math.pow(boulderField, 2.0) * 0.95 * rockCluster * outcropMask * (1.0 - nearShot6 * 0.45) + heroRocks;
        heroElev += boulderH + pebbleWave * 0.065 * smoothstep(-0.5, 1.0, heroElev);
        rockBoost = Math.max(rockBoost, smoothstep(0.06, 0.24, boulderH));
      }
    }

    // Blend hero region seamlessly into global planet terrain
    elev = elev * (1.0 - blend) + heroElev * blend;
  }

  // --- 5. Global Fine Terrain Micro-Relief (all across the planet at high LOD!) ---
  if (elev > -15.0 && maxDetailFreq > 200.0) {
    const landFactor = smoothstep(-5.0, 35.0, elev);
    const fineAmp = (22.0 * smoothstep(80.0, 1200.0, elev) + 1.8 * (1.0 - beachMask * 0.75)) * landFactor;
    const fine = fbm3D(nx + 13.7, ny - 9.1, nz + 4.4, 5, 2.1, 0.5, 350.0, Math.min(maxDetailFreq, 45000.0));
    elev += fine * fineAmp;

    if (maxDetailFreq > 50000.0) {
      const micro = fbm3D(nx - 6.3, ny + 3.8, nz - 11.2, 4, 2.15, 0.48, 55000.0, Math.min(maxDetailFreq, 3500000.0));
      elev += micro * (0.45 * (1.0 - beachMask * 0.85) + 0.06) * landFactor;
    }
  }

  // --- 6. Biome Weights (Snow, Sand, Rock) ---
  // Eternal snow: high alpine peaks + polar ice caps (above ~62 deg latitude)
  const polarSnow = smoothstep(0.84, 0.93, absLat + simplex3D(nx * 4.0, ny * 4.0, nz * 4.0) * 0.045);
  const snowLine = 2650.0 - absLat * 1850.0 + simplex3D(nx * 14.0, ny * 14.0, nz * 14.0) * 280.0;
  const alpineSnow = smoothstep(snowLine, snowLine + 750.0, elev);
  const snow = clamp(Math.max(polarSnow, alpineSnow), 0.0, 1.0);

  // Sand: beaches + desert interiors
  const coastalSand = smoothstep(-8.0, 1.0, elev) * (1.0 - smoothstep(14.0, 65.0, elev));
  const sand = clamp(Math.max(beachMask * 0.95, Math.max(desertMask, coastalSand * (1.0 - rockBoost * 0.75))), 0.0, 1.0);

  const rock = clamp(Math.max(rockBoost, smoothstep(1250.0, 2900.0, elev) * 0.75), 0.0, 1.0);

  res.elev = elev;
  res.moisture = moisture;
  res.rock = rock;
  res.sand = sand;
  res.snow = snow;
  res.canyon = canyonMask;
  return res;
}

// Convenience helper: exact terrain radius at unit sphere direction (nx, ny, nz)
export function sampleTerrainElevationExact(nx, ny, nz) {
  return sampleTerrain(nx, ny, nz, 1e8).elev;
}
