// Planet & physical atmosphere constants (meters for world/terrain, km for atmosphere)

export const PLANET_RADIUS = 6000000.0;        // 6,000 km real planetary scale (meters)
export const PLANET_RADIUS_KM = 6000.0;
export const ATMO_HEIGHT = 100000.0;           // 100 km atmosphere height
export const ATMO_RADIUS = PLANET_RADIUS + ATMO_HEIGHT;
export const ATMO_RADIUS_KM = 6100.0;

export const CLOUD_BOTTOM_M = 2800.0;          // 2.8 km cloud base
export const CLOUD_TOP_M = 6400.0;             // 6.4 km cloud tops
export const CLOUD_BOTTOM_KM = 2.8;
export const CLOUD_TOP_KM = 6.4;

export const SEA_LEVEL_M = 0.0;
export const MAX_TERRAIN_ELEV_M = 6200.0;
export const MIN_TERRAIN_ELEV_M = -4200.0;

// Quadtree LOD settings
export const PATCH_SEGMENTS = 16;              // 16x16 quads = 17x17 interior grid + skirts
export const PATCH_GRID = PATCH_SEGMENTS + 1;  // 17
export const MAX_LOD_LEVEL = 22;               // ~0.14m vertex spacing at deepest level
export const LOD_SPLIT_FACTOR = 2.15;          // Distance/patchWidth ratio for splitting

// Hero landing region center on unit sphere (near +X face, ~14 deg N)
const hx = 1.0, hy = 0.24, hz = 0.0;
const hLen = Math.hypot(hx, hy, hz);
export const HERO_UP = [hx / hLen, hy / hLen, hz / hLen];

// Right-handed local East-North-Up basis at HERO_UP:
// East = normalize(cross(NorthPole(0,1,0), HERO_UP)) -> (0, 0, -1)
// North = normalize(cross(HERO_UP, East))
function _constCross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function _constNorm3(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

export const HERO_EAST = _constNorm3(_constCross3([0, 1, 0], HERO_UP));
export const HERO_NORTH = _constNorm3(_constCross3(HERO_UP, HERO_EAST));

// Debug visualization modes
export const DEBUG_MODES = {
  FINAL: 0,
  PATCH_LOD: 1,
  DEPTH: 2,
  ATMOSPHERE_ONLY: 3,
  CLOUDS_ONLY: 4,
};
