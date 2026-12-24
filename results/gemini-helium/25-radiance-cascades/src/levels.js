// Canonical world coordinate system: 1024 x 576 (exact 16:9, matches RC lighting grid).
// Defines:
//  - 5 Dungeon Rooms (progressive light mechanics: color door, shadow stalkers, RGB mixing)
//  - 4 Sandbox Presets (color bounce, CMY shadows, 1000 fireflies, sealed vault & pinhole)
//  - 3 Verification Scenes (used by ?verify=1 and GT comparison)

const WORLD_W = 1024;
const WORLD_H = 576;

const Levels = (() => {
  // Helper constructors
  const box = (x, y, w, h, rgb = [0.52, 0.50, 0.48]) => ({
    type: 'box',
    cx: x + w * 0.5,
    cy: y + h * 0.5,
    hw: w * 0.5,
    hh: h * 0.5,
    color: rgb,
  });

  const seg = (x0, y0, x1, y1, r, rgb = [0.52, 0.50, 0.48]) => ({
    type: 'seg',
    x0, y0, x1, y1, r,
    color: rgb,
  });

  const disk = (x, y, r, rgb, soft = 0.0) => ({
    type: 'disk',
    x, y, r,
    color: rgb,
    soft,
  });

  // Outer perimeter walls (18px thick) for dungeon rooms
  const outerWalls = (tint = [0.46, 0.44, 0.44]) => [
    box(0, 0, WORLD_W, 18, tint),
    box(0, WORLD_H - 18, WORLD_W, 18, tint),
    box(0, 0, 18, WORLD_H, tint),
    box(WORLD_W - 18, 0, 18, WORLD_H, tint),
  ];

  // Preset wall colors
  const STONE_WARM = [0.58, 0.50, 0.44];
  const STONE_COOL = [0.42, 0.46, 0.54];
  const STONE_DARK = [0.34, 0.34, 0.38];
  const WALL_RED   = [0.84, 0.16, 0.12];
  const WALL_GREEN = [0.16, 0.80, 0.28];
  const WALL_BLUE  = [0.16, 0.36, 0.86];
  const WALL_WHITE = [0.82, 0.81, 0.78];
  const WALL_GOLD  = [0.84, 0.64, 0.20];
  const WALL_PLUM  = [0.68, 0.24, 0.72];

  // ---------------------------------------------------------------------------
  // 5 DUNGEON ROOMS
  // Each room has:
  //   name, goal, spawn, exit, walls, staticLights, lanterns, doors, enemies, botScript
  // ---------------------------------------------------------------------------
  const ROOMS = [
    // Room 1: Warm torch + bringing Red Brazier to Red Sealed Gate, vivid terracotta wall bounce
    {
      id: 1,
      name: '1. 첫 불빛',
      goal: '붉은 등불을 들고(E) 문 앞 수정에 놓아 붉은 빛으로 문을 여세요',
      spawn: { x: 112, y: 288 },
      exit: { x: 960, y: 288, r: 34 },
      walls: [
        ...outerWalls(STONE_WARM),
        // Decorative terracotta bounce alcove
        box(280, 18, 22, 190, WALL_RED),
        box(280, 368, 22, 190, WALL_RED),
        // Central stone divider with generous passages
        box(560, 18, 26, 150, WALL_WHITE),
        box(560, 408, 26, 150, WALL_WHITE),
        box(560, 232, 26, 112, WALL_RED),
        // Exit doorway frame (top/bottom walls flanking the sliding door)
        box(874, 18, 28, 210, STONE_WARM),
        box(874, 348, 28, 210, STONE_WARM),
      ],
      staticLights: [
        // Subtle entry brazier so start room glows atmospherically
        { x: 92, y: 116, r: 10, color: [3.2, 1.5, 0.45] },
        { x: 92, y: 460, r: 10, color: [3.2, 1.5, 0.45] },
        // Small warm beacon just inside the exit hallway
        { x: 968, y: 288, r: 9, color: [2.2, 2.0, 1.4] },
      ],
      lanterns: [
        { id: 'r1_red', label: '붉은 등불', x: 405, y: 170, r: 13, color: [6.0, 0.42, 0.28], uiColor: '#ff4b3a' },
      ],
      doors: [
        {
          id: 'd1_exit',
          x: 888, y: 288, w: 24, h: 120,
          sensorX: 832, sensorY: 288, sensorR: 16,
          req: { r: 0.34, g: 0.0, b: 0.0, label: 'R', color: '#ff4b3a', mode: 'red' },
          wallColor: [0.68, 0.22, 0.18],
        },
      ],
      enemies: [],
      botPlan: [
        { action: 'goto', x: 260, y: 288 },
        { action: 'goto', x: 340, y: 170 },
        { action: 'goto', x: 405, y: 170 },
        { action: 'pickup', id: 'r1_red' },
        { action: 'goto', x: 573, y: 198 },
        { action: 'goto', x: 760, y: 210 },
        { action: 'goto', x: 798, y: 288 },
        { action: 'drop' },
        { action: 'waitDoor', id: 'd1_exit' },
        { action: 'goto', x: 962, y: 288 },
      ],
    },

    // Room 2: Shadow Stalkers (only move in darkness!) + Blue Door
    {
      id: 2,
      name: '2. 어둠의 추격자',
      goal: '빛을 비추면 적은 멈춥니다 · 푸른 등불로 봉인 문을 여세요',
      spawn: { x: 100, y: 288 },
      exit: { x: 960, y: 288, r: 34 },
      walls: [
        ...outerWalls(STONE_COOL),
        // Pillars casting sweeping dramatic shadows across the hall
        box(320, 120, 34, 110, WALL_BLUE),
        box(320, 346, 34, 110, WALL_BLUE),
        box(580, 210, 34, 156, WALL_WHITE),
        // Exit doorway frame
        box(874, 18, 28, 210, STONE_COOL),
        box(874, 348, 28, 210, STONE_COOL),
      ],
      staticLights: [
        { x: 104, y: 160, r: 10, color: [2.8, 1.9, 0.85] },
        { x: 104, y: 416, r: 10, color: [2.8, 1.9, 0.85] },
        { x: 968, y: 288, r: 9, color: [1.4, 2.0, 2.8] },
      ],
      lanterns: [
        { id: 'r2_blue', label: '푸른 등불', x: 460, y: 430, r: 13, color: [0.35, 1.45, 6.4], uiColor: '#3ea0ff' },
      ],
      doors: [
        {
          id: 'd2_exit',
          x: 888, y: 288, w: 24, h: 120,
          sensorX: 832, sensorY: 288, sensorR: 16,
          req: { r: 0.0, g: 0.0, b: 0.34, label: 'B', color: '#3ea0ff', mode: 'blue' },
          wallColor: [0.18, 0.38, 0.72],
        },
      ],
      enemies: [
        { id: 'e2_1', x: 510, y: 130, r: 14, speed: 68 },
        { id: 'e2_2', x: 700, y: 430, r: 14, speed: 68 },
      ],
      botPlan: [
        { action: 'goto', x: 250, y: 496 },
        { action: 'goto', x: 360, y: 496 },
        { action: 'goto', x: 460, y: 430 },
        { action: 'pickup', id: 'r2_blue' },
        { action: 'goto', x: 597, y: 420 },
        { action: 'goto', x: 760, y: 310 },
        { action: 'goto', x: 798, y: 288 },
        { action: 'drop' },
        { action: 'waitDoor', id: 'd2_exit' },
        { action: 'goto', x: 962, y: 288 },
      ],
    },

    // Room 3: Light Mixing #1 — Magenta (Red + Blue)
    {
      id: 3,
      name: '3. 색의 교차 (자주빛)',
      goal: '붉은 등불과 푸른 등불을 문 앞 수정에 함께 비춰 자주빛(R+B)으로 여세요',
      spawn: { x: 100, y: 288 },
      exit: { x: 960, y: 288, r: 34 },
      walls: [
        ...outerWalls(STONE_DARK),
        // Upper red wing wall, lower blue wing wall (gorgeous colored bounce!)
        box(250, 18, 22, 165, WALL_RED),
        box(250, 393, 22, 165, WALL_BLUE),
        // Central prism pillar
        box(520, 232, 30, 112, WALL_WHITE),
        box(650, 18, 22, 110, WALL_PLUM),
        box(650, 448, 22, 110, WALL_PLUM),
        // Exit doorway frame
        box(874, 18, 28, 210, STONE_DARK),
        box(874, 348, 28, 210, STONE_DARK),
      ],
      staticLights: [
        { x: 90, y: 288, r: 10, color: [2.6, 1.8, 0.9] },
        { x: 968, y: 288, r: 9, color: [2.6, 0.8, 2.8] },
      ],
      lanterns: [
        { id: 'r3_red', label: '붉은 등불', x: 350, y: 120, r: 13, color: [6.4, 0.30, 0.25], uiColor: '#ff4238' },
        { id: 'r3_blue', label: '푸른 등불', x: 350, y: 456, r: 13, color: [0.25, 0.55, 6.8], uiColor: '#4888ff' },
      ],
      doors: [
        {
          id: 'd3_exit',
          x: 888, y: 288, w: 24, h: 120,
          sensorX: 830, sensorY: 288, sensorR: 17,
          req: { r: 0.28, g: 0.0, b: 0.28, label: 'R+B', color: '#e45cff', mode: 'magenta' },
          wallColor: [0.58, 0.20, 0.68],
        },
      ],
      enemies: [
        { id: 'e3_1', x: 640, y: 288, r: 14, speed: 62 },
      ],
      botPlan: [
        { action: 'goto', x: 260, y: 260 },
        { action: 'goto', x: 350, y: 120 },
        { action: 'pickup', id: 'r3_red' },
        { action: 'goto', x: 470, y: 165 },
        { action: 'goto', x: 660, y: 190 },
        { action: 'goto', x: 794, y: 256 },
        { action: 'drop' },
        { action: 'goto', x: 660, y: 390 },
        { action: 'goto', x: 450, y: 420 },
        { action: 'goto', x: 350, y: 456 },
        { action: 'pickup', id: 'r3_blue' },
        { action: 'goto', x: 450, y: 410 },
        { action: 'goto', x: 660, y: 385 },
        { action: 'goto', x: 794, y: 320 },
        { action: 'drop' },
        { action: 'waitDoor', id: 'd3_exit' },
        { action: 'goto', x: 962, y: 288 },
      ],
    },

    // Room 4: Two-step puzzle — Green inner gate + Cyan (G+B) exit + colored bounce + 2 stalkers
    {
      id: 4,
      name: '4. 초록 회랑과 청록 문',
      goal: '초록 등불로 내문을 열고 두 등불을 섞어 청록빛(G+B) 출구를 여세요',
      spawn: { x: 92, y: 288 },
      exit: { x: 960, y: 288, r: 34 },
      walls: [
        ...outerWalls(STONE_DARK),
        // Mid-divider with inner Green gate at y=288
        box(492, 18, 26, 206, WALL_GREEN),
        box(492, 352, 26, 206, WALL_GREEN),
        // Colored bounce pillars
        box(270, 210, 28, 156, WALL_WHITE),
        box(670, 120, 26, 100, WALL_BLUE),
        box(670, 356, 26, 100, WALL_GREEN),
        // Exit doorway frame
        box(874, 18, 28, 210, STONE_DARK),
        box(874, 348, 28, 210, STONE_DARK),
      ],
      staticLights: [
        { x: 84, y: 120, r: 10, color: [2.5, 1.8, 0.9] },
        { x: 968, y: 288, r: 9, color: [0.8, 2.8, 2.8] },
      ],
      lanterns: [
        { id: 'r4_green', label: '초록 등불', x: 185, y: 455, r: 13, color: [0.25, 6.8, 0.45], uiColor: '#3cff74' },
        { id: 'r4_blue', label: '푸른 등불', x: 350, y: 112, r: 13, color: [0.25, 0.72, 6.8], uiColor: '#3ea4ff' },
      ],
      doors: [
        {
          id: 'd4_inner',
          x: 505, y: 288, w: 22, h: 128,
          sensorX: 446, sensorY: 288, sensorR: 16,
          req: { r: 0.0, g: 0.34, b: 0.0, label: 'G', color: '#3cff74', mode: 'green' },
          wallColor: [0.16, 0.65, 0.30],
        },
        {
          id: 'd4_exit',
          x: 888, y: 288, w: 24, h: 120,
          sensorX: 830, sensorY: 288, sensorR: 17,
          req: { r: 0.0, g: 0.28, b: 0.28, label: 'G+B', color: '#45f4ff', mode: 'cyan' },
          wallColor: [0.16, 0.58, 0.68],
        },
      ],
      enemies: [
        { id: 'e4_1', x: 390, y: 450, r: 14, speed: 58 },
        { id: 'e4_2', x: 750, y: 288, r: 14, speed: 60 },
      ],
      botPlan: [
        { action: 'goto', x: 185, y: 455 },
        { action: 'pickup', id: 'r4_green' },
        { action: 'goto', x: 360, y: 450 },
        { action: 'goto', x: 422, y: 288 },
        { action: 'drop' },
        { action: 'waitDoor', id: 'd4_inner' },
        { action: 'pickup', id: 'r4_green' },
        { action: 'goto', x: 610, y: 288 },
        { action: 'goto', x: 794, y: 256 },
        { action: 'drop' },
        { action: 'goto', x: 580, y: 288 },
        { action: 'goto', x: 450, y: 288 },
        { action: 'goto', x: 390, y: 150 },
        { action: 'goto', x: 350, y: 112 },
        { action: 'pickup', id: 'r4_blue' },
        { action: 'goto', x: 430, y: 288 },
        { action: 'goto', x: 580, y: 288 },
        { action: 'goto', x: 794, y: 320 },
        { action: 'drop' },
        { action: 'waitDoor', id: 'd4_exit' },
        { action: 'goto', x: 962, y: 288 },
      ],
    },

    // Room 5: Final Altar — White light (Red + Green + Blue) + CMY triple shadows + 3 stalkers!
    {
      id: 5,
      name: '5. 삼색의 제단',
      goal: '빨강 · 초록 · 파랑 등불을 모두 모아 순백의 빛(R+G+B)으로 마지막 문을 여세요',
      spawn: { x: 90, y: 288 },
      exit: { x: 960, y: 288, r: 36 },
      walls: [
        ...outerWalls(WALL_WHITE.map((c) => c * 0.65)),
        // Three alcoves / pillars producing vivid CMY shadows on white floor
        box(280, 18, 22, 130, WALL_RED),
        box(280, 428, 22, 130, WALL_BLUE),
        box(510, 140, 26, 70, WALL_WHITE),
        box(510, 366, 26, 70, WALL_WHITE),
        box(640, 256, 24, 64, WALL_GREEN),
        // Exit doorway frame
        box(874, 18, 28, 210, STONE_WARM),
        box(874, 348, 28, 210, STONE_WARM),
      ],
      staticLights: [
        { x: 84, y: 288, r: 10, color: [2.6, 1.8, 0.9] },
        { x: 968, y: 288, r: 11, color: [3.2, 3.0, 2.8] },
      ],
      lanterns: [
        { id: 'r5_red',   label: '붉은 등불', x: 185, y: 100, r: 13, color: [6.5, 0.25, 0.25], uiColor: '#ff4238' },
        { id: 'r5_green', label: '초록 등불', x: 400, y: 288, r: 13, color: [0.25, 6.5, 0.35], uiColor: '#3cff74' },
        { id: 'r5_blue',  label: '푸른 등불', x: 185, y: 476, r: 13, color: [0.25, 0.45, 6.8], uiColor: '#4888ff' },
      ],
      doors: [
        {
          id: 'd5_exit',
          x: 888, y: 288, w: 24, h: 120,
          sensorX: 830, sensorY: 288, sensorR: 18,
          req: { r: 0.24, g: 0.24, b: 0.24, label: 'R+G+B', color: '#fff8e6', mode: 'white' },
          wallColor: [0.76, 0.72, 0.65],
        },
      ],
      enemies: [
        { id: 'e5_1', x: 440, y: 90, r: 14, speed: 55 },
        { id: 'e5_2', x: 440, y: 486, r: 14, speed: 55 },
        { id: 'e5_3', x: 740, y: 170, r: 14, speed: 55 },
      ],
      botPlan: [
        { action: 'goto', x: 185, y: 100 },
        { action: 'pickup', id: 'r5_red' },
        { action: 'goto', x: 240, y: 200 },
        { action: 'goto', x: 390, y: 165 },
        { action: 'goto', x: 600, y: 225 },
        { action: 'goto', x: 788, y: 246 },
        { action: 'drop' },
        { action: 'goto', x: 580, y: 240 },
        { action: 'goto', x: 400, y: 288 },
        { action: 'pickup', id: 'r5_green' },
        { action: 'goto', x: 575, y: 220 },
        { action: 'goto', x: 710, y: 220 },
        { action: 'goto', x: 774, y: 288 },
        { action: 'drop' },
        { action: 'goto', x: 720, y: 380 },
        { action: 'goto', x: 650, y: 476 },
        { action: 'goto', x: 420, y: 476 },
        { action: 'goto', x: 380, y: 360 },
        { action: 'goto', x: 240, y: 360 },
        { action: 'goto', x: 185, y: 476 },
        { action: 'pickup', id: 'r5_blue' },
        { action: 'goto', x: 240, y: 360 },
        { action: 'goto', x: 380, y: 360 },
        { action: 'goto', x: 420, y: 476 },
        { action: 'goto', x: 650, y: 476 },
        { action: 'goto', x: 720, y: 380 },
        { action: 'goto', x: 788, y: 330 },
        { action: 'drop' },
        { action: 'waitDoor', id: 'd5_exit' },
        { action: 'goto', x: 962, y: 288 },
      ],
    },
  ];

  // ---------------------------------------------------------------------------
  // 4 SANDBOX PRESET SCENES
  // ---------------------------------------------------------------------------
  const SANDBOX_PRESETS = [
    {
      id: 'cornell',
      name: '색이 번지는 회랑',
      walls: [
        box(180, 70, 664, 24, WALL_WHITE),
        box(180, 482, 664, 24, WALL_WHITE),
        box(180, 70, 24, 436, WALL_RED),
        box(820, 70, 24, 436, WALL_GREEN),
        // Two white pillars catching red & green bounce light on their shaded sides!
        box(340, 210, 86, 156, WALL_WHITE),
        box(598, 210, 86, 156, WALL_WHITE),
        // Small baffle blocking direct top light onto center floor
        box(462, 165, 100, 18, WALL_WHITE),
      ],
      lights: [
        disk(512, 128, 24, [7.2, 6.2, 4.8]),
        disk(260, 288, 12, [4.8, 0.9, 0.6]),
        disk(764, 288, 12, [0.8, 4.6, 1.4]),
      ],
    },
    {
      id: 'cmy',
      name: '삼색 그림자 극장',
      walls: [
        ...outerWalls(WALL_WHITE.map((c) => c * 0.72)),
        // Angled & vertical stone pillars casting vivid Cyan/Magenta/Yellow overlapping shadows
        box(482, 248, 60, 80, WALL_WHITE),
        seg(310, 195, 365, 255, 12, WALL_WHITE),
        seg(659, 255, 714, 195, 12, WALL_WHITE),
        seg(325, 395, 395, 370, 12, WALL_GOLD),
        seg(629, 370, 699, 395, 12, WALL_PLUM),
      ],
      lights: [
        disk(210, 150, 18, [6.5, 0.35, 0.35]), // Red
        disk(512, 105, 18, [0.35, 6.5, 0.45]), // Green
        disk(814, 150, 18, [0.35, 0.55, 6.8]), // Blue
      ],
    },
    {
      id: 'fireflies',
      name: '반딧불 1,000개 동굴',
      animatedFireflies: 1000,
      walls: [
        ...outerWalls(STONE_COOL),
        box(240, 120, 44, 120, WALL_BLUE),
        box(240, 340, 44, 120, WALL_WHITE),
        box(490, 210, 44, 156, WALL_GOLD),
        box(740, 120, 44, 120, WALL_RED),
        box(740, 340, 44, 120, WALL_GREEN),
      ],
      lights: [], // Populated procedurally with 1,000 animated colored lights
    },
    {
      id: 'pinhole',
      name: '밀실과 바늘구멍',
      walls: [
        ...outerWalls(WALL_WHITE),
        // Left furnace chamber -> tiny slit into middle chamber -> completely sealed dark vault on right!
        box(340, 18, 28, 260, WALL_WHITE),
        box(340, 298, 28, 260, WALL_WHITE), // 20px pinhole slit at y = 278..298!
        // Completely sealed right-hand vault (zero openings!)
        box(680, 100, 26, 376, WALL_WHITE),
        box(680, 100, 240, 26, WALL_WHITE),
        box(680, 450, 240, 26, WALL_WHITE),
        box(894, 100, 26, 376, WALL_WHITE),
        // Colored reflector wall right across the pinhole
        box(520, 180, 22, 216, WALL_RED),
      ],
      lights: [
        disk(180, 288, 30, [8.5, 5.2, 1.8]),
        disk(140, 140, 16, [5.5, 0.8, 0.4]),
        disk(140, 436, 16, [0.8, 2.6, 6.0]),
        // Bright outer halo lamps pressing against the sealed vault exterior
        disk(640, 288, 16, [7.5, 7.5, 7.5]),
        disk(800, 62, 14, [7.5, 1.5, 1.5]),
        disk(800, 514, 14, [1.5, 7.5, 2.5]),
      ],
    },
  ];

  // ---------------------------------------------------------------------------
  // 3 CANONICAL VERIFICATION SCENES (?verify=1)
  // ---------------------------------------------------------------------------
  const VERIFY_SCENES = [
    {
      id: 'v_cornell',
      name: '장면 1: 색 반사 코넬 박스',
      walls: [
        box(120, 50, 784, 24, WALL_WHITE),
        box(120, 502, 784, 24, WALL_WHITE),
        box(120, 50, 24, 476, WALL_RED),
        box(880, 50, 24, 476, WALL_GREEN),
        box(320, 210, 90, 156, WALL_WHITE),
        box(614, 210, 90, 156, WALL_WHITE),
      ],
      lights: [
        disk(512, 130, 26, [6.5, 5.5, 4.2]),
      ],
      // Consistency probe points (guaranteed air pixels in varying colors/brightness)
      probes: [
        { x: 512, y: 240, label: '중앙 밝음' },
        { x: 220, y: 288, label: '붉은 벽 근처' },
        { x: 800, y: 288, label: '초록 벽 근처' },
        { x: 512, y: 450, label: '아래 그림자' },
        { x: 40,  y: 40,  label: '외부 어둠' },
      ],
    },
    {
      id: 'v_cmy',
      name: '장면 2: 삼색 그림자 기둥',
      walls: [
        ...outerWalls(WALL_WHITE.map((c) => c * 0.72)),
        box(470, 244, 84, 88, WALL_WHITE),
        box(280, 190, 32, 140, WALL_WHITE),
        box(712, 190, 32, 140, WALL_WHITE),
      ],
      lights: [
        disk(180, 140, 22, [6.0, 0.35, 0.35]),
        disk(512, 95,  22, [0.35, 6.0, 0.40]),
        disk(844, 140, 22, [0.35, 0.55, 6.2]),
      ],
      probes: [
        { x: 512, y: 180, label: '초록 조명' },
        { x: 350, y: 400, label: '그림자 혼합' },
        { x: 680, y: 400, label: '그림자 혼합' },
        { x: 200, y: 380, label: '붉은 그림자' },
      ],
    },
    {
      id: 'v_sealed',
      name: '장면 3: 좁은 슬릿 + 완전 밀실',
      walls: [
        ...outerWalls(WALL_WHITE),
        // Left blazing room separated by slit wall
        box(320, 18, 28, 252, WALL_WHITE),
        box(320, 306, 28, 252, WALL_WHITE),
        // Completely sealed vault on right (28px thick walls, zero openings!)
        box(620, 100, 28, 376, WALL_WHITE),
        box(620, 100, 280, 28, WALL_WHITE),
        box(620, 448, 280, 28, WALL_WHITE),
        box(872, 100, 28, 376, WALL_WHITE),
      ],
      lights: [
        disk(160, 288, 34, [9.0, 6.8, 3.2]),
        disk(575, 288, 24, [8.5, 8.5, 8.5]), // Right outside sealed vault left wall!
        disk(760, 56,  18, [8.5, 1.5, 1.5]), // Right above sealed vault top wall!
        disk(760, 520, 18, [1.5, 8.5, 2.0]), // Right below sealed vault bottom wall!
        disk(955, 288, 18, [1.5, 3.0, 8.5]), // Right outside sealed vault right wall!
      ],
      // Sealed room interior region (strictly inside the 28px walls: x in [656, 864], y in [136, 440])
      sealedRect: { x0: 660, y0: 140, x1: 860, y1: 436 },
      probes: [
        { x: 460, y: 288, label: '슬릿 빛줄기' },
        { x: 540, y: 180, label: '외부 밝음' },
        { x: 760, y: 288, label: '밀실 중앙' },
        { x: 675, y: 288, label: '밀실 벽안쪽' },
        { x: 760, y: 155, label: '밀실 상단안쪽' },
      ],
    },
  ];

  // Deterministic 1,000 firefly generator (positions/colors/phases)
  function createFireflies(count, seed = 42) {
    let s = seed >>> 0;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const palette = [
      [0.72, 0.14, 0.06],
      [0.08, 0.68, 0.28],
      [0.09, 0.26, 0.82],
      [0.68, 0.10, 0.56],
      [0.72, 0.52, 0.10],
      [0.10, 0.62, 0.68],
    ];
    const flies = [];
    for (let i = 0; i < count; i++) {
      const col = palette[Math.floor(rand() * palette.length)];
      flies.push({
        bx: 50 + rand() * (WORLD_W - 100),
        by: 50 + rand() * (WORLD_H - 100),
        ax: 10 + rand() * 34,
        ay: 10 + rand() * 28,
        fx: 0.4 + rand() * 1.1,
        fy: 0.4 + rand() * 1.1,
        ph: rand() * Math.PI * 2,
        r: 2.0 + rand() * 1.2,
        color: col,
      });
    }
    return flies;
  }

  return {
    WORLD_W,
    WORLD_H,
    ROOMS,
    SANDBOX_PRESETS,
    VERIFY_SCENES,
    box,
    seg,
    disk,
    createFireflies,
  };
})();
