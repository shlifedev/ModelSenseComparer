// Core physics, movement, city, and camera constants

export const PHYSICS = {
  GRAVITY: 24.0,              // Snappy superhero gravity (m/s^2)
  FIXED_DT: 1 / 120,          // Base physics substep (120 Hz)
  MAX_FRAME_DT: 0.05,         // Clamp frame delta to prevent spiral of death
  MAX_STEP_DIST: 0.14,        // Continuous collision substep threshold (< R/3)

  // Player collision capsule
  PLAYER_RADIUS: 0.45,        // Horizontal capsule radius (m)
  PLAYER_HEIGHT: 1.80,        // Total standing height (m)
  PLAYER_HALF_H: 0.90,        // Center height above feet (m)

  // Ground movement
  GROUND_SPEED: 13.5,
  GROUND_ACCEL: 72.0,
  GROUND_FRICTION: 10.5,
  JUMP_SPEED: 12.2,
  COYOTE_TIME: 0.15,
  JUMP_BUFFER: 0.15,

  // Air control
  AIR_ACCEL: 18.0,
  AIR_MAX_STEER_SPEED: 22.0,
  AIR_DRAG_THRESHOLD: 48.0,   // Progressive aero drag above 173 km/h in free air
  AIR_HIGH_DRAG: 0.042,
  MAX_AIR_SPEED: 68.0,        // ~245 km/h readable thrilling superhero top speed

  // Grapple & pendulum
  GRAPPLE_MIN_RANGE: 6.0,
  GRAPPLE_MAX_RANGE: 138.0,
  ROPE_MIN_LENGTH: 3.2,
  REEL_SPEED: 21.0,           // Active reel-in rate (m/s)
  REEL_PUMP_BONUS: 5.5,       // Extra tangential pump boost during lower-arc reel-in
  SWING_STEER_ACCEL: 13.5,    // Player input tangential steering acceleration while swinging
  SWING_RELEASE_JUMP_UP: 8.8, // Launch kick on Space during swing
  SWING_RELEASE_JUMP_FWD: 5.2,
  WRAP_MARGIN: 0.025,         // Corner clearance outside building edges (m)
  MAX_WRAPS: 8,

  // Wall run & wall kick
  WALL_RUN_MIN_SPEED: 7.0,
  WALL_RUN_CRUISE_SPEED: 20.5,
  WALL_RUN_GRAVITY_SCALE: 0.16,
  WALL_RUN_MAX_TIME: 2.8,
  WALL_RUN_COOLDOWN: 0.22,
  WALL_KICK_OUT: 13.5,
  WALL_KICK_UP: 14.2,
  WALL_KICK_FWD: 7.5,

  // Dive
  DIVE_GRAVITY_SCALE: 1.82,
  DIVE_MAX_FALL: 72.0,
  DIVE_STEER_ACCEL: 24.0,

  // Air dash
  DASH_SPEED: 34.0,
  DASH_ADD_SPEED: 16.0,
  DASH_DURATION: 0.21,
  DASH_COOLDOWN: 0.35,

  // Landing roll
  ROLL_DURATION: 0.40,
  ROLL_MIN_IMPACT_VY: 11.5,
  ROLL_DIVE_CONVERT: 0.42,    // Fraction of vertical dive speed converted to forward burst on roll
  ROLL_MIN_SPEED: 15.0,
};

export const CAMERA_CFG = {
  BASE_FOV: 68,
  MAX_FOV: 92,
  BASE_DIST: 5.8,
  MAX_DIST: 8.8,
  HEIGHT_OFFSET: 1.45,
  MAX_ROLL_RAD: 0.145,        // ~8.3 deg max banking (zero nausea)
  WALL_ROLL_RAD: 0.17,        // ~9.7 deg away from wall during wall run
  CAM_RADIUS: 0.38,           // Anti-clipping clearance from buildings
  MIN_PITCH: -1.32,
  MAX_PITCH: 1.38,
};

export const CITY_CFG = {
  HALF_SIZE: 1200,            // 2400m x 2400m (> 2km x 2km)
  HARBOR_WATER_Z: 1020,       // Seawall line; south of this is harbor water & piers
  CELL_SIZE: 60,
  DEFAULT_SEED: 202604,
};

export const DISTRICTS = {
  FINANCIAL: 'financial',
  REDEV: 'redev',
  HARBOR: 'harbor',
  MIDTOWN: 'midtown',
};

export const DISTRICT_LABELS = {
  financial: '금융가 · Financial Core',
  redev: '재개발 지구 · Crane District',
  harbor: '항만 지구 · Harbor Quay',
  midtown: '미드타운 · Terrace Quarter',
};

export const STATES = {
  GROUND: 'GROUND',
  AIR: 'AIR',
  SWING: 'SWING',
  WALL_RUN: 'WALL_RUN',
  DIVE: 'DIVE',
  AIR_DASH: 'AIR_DASH',
  ROLL: 'ROLL',
};
