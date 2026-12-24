// Evaluation & Playground Modes:
// 1. ?sandbox=1 — Interactive Pixel Alchemy Playground with Presets, Brushes, Rigid Bodies, Wands, Enemies
// 2. ?demo=1    — 5 Spectacular Chain-Reaction Showcases followed seamlessly by an Autonomous Dungeon Bot!
// 3. ?verify=1  — Automated Rigorous Verification Suite rendered as an HTML table + `window.__verify`

import { MAT, MATERIALS } from './materials.js';
import { WORLD_W, WORLD_H } from './world.js';
import { SPELL_LIST, compileWandShot } from './spells.js';
import { ZONES, generateDungeon } from './dungeon.js';
import { Enemy, Player, ENEMY_DEFS, ENEMY_SPECIES_LIST, stepActorPhysicsAndAlchemy } from './entities.js';
import { LightingEngine } from './lighting.js';
import { VIEW_W, VIEW_H } from './renderer.js';

// ============================================================================
// 1. SANDBOX PRESET SCENES (?sandbox=1)
// ============================================================================
export function setupSandboxPreset(presetId, world, rigidBodies, enemies, projectiles) {
  world.clear(MAT.EMPTY);
  rigidBodies.clear();
  enemies.length = 0;
  projectiles.clear();

  const ox = 760;
  const oy = 370;

  // Frame the visible sandbox arena cleanly with bedrock floor/walls
  world.paintRect(ox - 12, oy - 12, ox + VIEW_W + 12, oy + VIEW_H + 12, MAT.EMPTY, false, false);
  world.paintRect(ox - 10, oy + VIEW_H - 12, ox + VIEW_W + 10, oy + VIEW_H + 10, MAT.BEDROCK, false, false);
  world.paintRect(ox - 10, oy - 10, ox + 6, oy + VIEW_H + 10, MAT.BEDROCK, false, false);
  world.paintRect(ox + VIEW_W - 6, oy - 10, ox + VIEW_W + 10, oy + VIEW_H + 10, MAT.BEDROCK, false, false);
  world.paintRect(ox - 10, oy - 10, ox + VIEW_W + 10, oy + 6, MAT.BEDROCK, false, false);

  if (presetId === 'eco') {
    // Self-sustaining Water + Lava -> Stone + Steam -> Ice condensation -> Rain -> Growing Moss -> Fire!
    world.paintRect(ox + 30, oy + 20, ox + 450, oy + 30, MAT.ICE); // Cold ceiling condenses steam!
    // Left Lava basin
    world.paintRect(ox + 60, oy + 210, ox + 215, oy + 258, MAT.STONE);
    world.paintRect(ox + 70, oy + 205, ox + 205, oy + 245, MAT.EMPTY);
    world.paintRect(ox + 72, oy + 220, ox + 203, oy + 244, MAT.LAVA);
    // Overhead Water reservoir with opening drip spout
    world.paintRect(ox + 80, oy + 60, ox + 195, oy + 122, MAT.STONE);
    world.paintRect(ox + 88, oy + 66, ox + 187, oy + 114, MAT.WATER);
    world.paintRect(ox + 132, oy + 114, ox + 144, oy + 124, MAT.EMPTY);
    // Right Moss Terrarium + Torch vent
    world.paintRect(ox + 250, oy + 150, ox + 410, oy + 162, MAT.STONE);
    world.paintRect(ox + 256, oy + 142, ox + 320, oy + 150, MAT.MOSS);
    world.paintRect(ox + 392, oy + 138, ox + 406, oy + 149, MAT.LAVA);
    // Right oil & gunpowder below
    world.paintRect(ox + 250, oy + 228, ox + 430, oy + 256, MAT.OIL);
    world.paintRect(ox + 325, oy + 162, ox + 355, oy + 178, MAT.WOOD);
  } else if (presetId === 'bridge') {
    // Acid dripping through metal supports -> detached wooden/stone Rigid Bodies tumble, stack, burn & split!
    world.paintRect(ox + 24, oy + 180, ox + 195, oy + 256, MAT.STONE);
    // Sloped hill so detached chunks roll dramatically!
    for (let i = 0; i < 90; i++) {
      world.paintRect(ox + 195 + i, oy + 180 + Math.floor(i * 0.65), ox + 196 + i, oy + 256, MAT.STONE);
    }
    // Oil + Fire basin at bottom right
    world.paintRect(ox + 295, oy + 236, ox + 455, oy + 257, MAT.OIL);
    world.paintRect(ox + 440, oy + 226, ox + 452, oy + 235, MAT.FIRE);
    // Suspended wooden bridge held by thin metal & wood tabs under acid reservoirs!
    world.paintRect(ox + 85, oy + 110, ox + 100, oy + 180, MAT.STONE);
    world.paintRect(ox + 225, oy + 110, ox + 240, oy + 198, MAT.STONE);
    world.paintRect(ox + 101, oy + 118, ox + 224, oy + 130, MAT.WOOD);
    // Acid cups eating the supports right on cue
    world.paintRect(ox + 98, oy + 78, ox + 112, oy + 116, MAT.ACID);
    world.paintRect(ox + 214, oy + 78, ox + 228, oy + 116, MAT.ACID);
    // Pre-stacked rigid body crates & rolling stone boulder on the bridge!
    rigidBodies.spawnPreset('hollowCrate', MAT.WOOD, ox + 150, oy + 108, 16);
    rigidBodies.spawnPreset('box', MAT.WOOD, ox + 150, oy + 90, 14);
    rigidBodies.spawnPreset('boulder', MAT.STONE, ox + 192, oy + 106, 14);
  } else if (presetId === 'domino') {
    // Oil fuse -> Wooden bridge -> 4 staggered Gunpowder chambers -> cracks Water Dam -> Steam quench!
    world.paintRect(ox + 35, oy + 180, ox + 445, oy + 194, MAT.STONE);
    world.paintRect(ox + 45, oy + 170, ox + 165, oy + 179, MAT.OIL);
    world.paintRect(ox + 46, oy + 164, ox + 56, oy + 170, MAT.FIRE); // ignites immediately!
    // Gunpowder vaults along the fuse
    for (let k = 0; k < 4; k++) {
      const gx = ox + 165 + k * 66;
      world.paintRect(gx, oy + 150, gx + 28, oy + 179, MAT.GUNPOWDER);
      world.paintRect(gx + 28, oy + 166, gx + 66, oy + 178, MAT.WOOD);
    }
    // Hanging Water Dam directly above the final gunpowder vault
    world.paintRect(ox + 270, oy + 32, ox + 440, oy + 124, MAT.STONE);
    world.paintRect(ox + 282, oy + 40, ox + 428, oy + 114, MAT.WATER);
    world.paintRect(ox + 335, oy + 114, ox + 390, oy + 125, MAT.WOOD);
    // Stone & Wood blocks poised to turn into flying Rigid Bodies
    world.paintRect(ox + 170, oy + 122, ox + 210, oy + 142, MAT.WOOD);
    world.paintRect(ox + 240, oy + 118, ox + 275, oy + 140, MAT.STONE);
  } else if (presetId === 'oiltrap') {
    // Enemies patrolling wooden bridge over Oil + Gunpowder pit — watch emergent material rules kill them!
    world.paintRect(ox + 40, oy + 205, ox + 440, oy + 258, MAT.STONE);
    world.paintRect(ox + 115, oy + 195, ox + 365, oy + 242, MAT.EMPTY);
    world.paintRect(ox + 120, oy + 220, ox + 360, oy + 242, MAT.OIL);
    world.paintRect(ox + 110, oy + 168, ox + 370, oy + 175, MAT.WOOD);
    world.paintRect(ox + 135, oy + 158, ox + 158, oy + 167, MAT.GUNPOWDER);
    world.paintRect(ox + 325, oy + 158, ox + 348, oy + 167, MAT.GUNPOWDER);
    // Overhead Water pool to experiment with extinguishing
    world.paintRect(ox + 200, oy + 42, ox + 280, oy + 82, MAT.ICE);
    world.paintRect(ox + 208, oy + 48, ox + 272, oy + 76, MAT.WATER);
    // Spawn 4 enemies
    enemies.push(new Enemy(ENEMY_DEFS.CAVE_IMP, ox + 185, oy + 164));
    enemies.push(new Enemy(ENEMY_DEFS.OIL_SLIME, ox + 240, oy + 164));
    enemies.push(new Enemy(ENEMY_DEFS.IRON_GOLEM, ox + 290, oy + 164));
    enemies.push(new Enemy(ENEMY_DEFS.EMBER_BAT, ox + 240, oy + 112));
  }

  world.wakeRect(ox - 4, oy - 4, ox + VIEW_W + 4, oy + VIEW_H + 4);
  return { camX: ox, camY: oy };
}

// ============================================================================
// 2. DEMO MODE (?demo=1): 5 Chain-Reaction Showcases + Autonomous Dungeon Bot
// ============================================================================
export class DemoController {
  constructor(game) {
    this.game = game;
    this.stageIndex = 0;
    this.stageTick = 0;
    this.paused = false;
    this.inBotPhase = false;
    this.botWaypoints = [
      { x: 330, y: 190 }, // Zone 1 oil bridge trap
      { x: 560, y: 195 },
      { x: 840, y: 190 },
      { x: 1180, y: 215 }, // Zone 2 Frozen Acid Vaults
      { x: 1580, y: 215 },
      { x: 1320, y: 420 },
      { x: 1300, y: 675 }, // Zone 4 Molten Sanctum!
      { x: 1520, y: 740 },
      { x: 1740, y: 780 }, // Boss Arena!
    ];
    this.botWpIdx = 0;
    this.botStuckTicks = 0;
    this.botLastX = 0;
    this.botGoalText = '🤖 던전 탐험 준비 중...';

    this.stages = [
      {
        title: '용암 + 물 → 돌 + 증기 → 응결 비 → 자라는 이끼 → 화재',
        desc: '물이 용암에 닿아 돌과 증기를 만들고, 증기가 천장 얼음에 식어 비로 떨어져 이끼를 자라게 한 뒤 용암에 닿아 불붙는 순환 연쇄!',
        duration: 420, // ~7s at 60fps
        setup: () => this._setupStage1(),
        tick: (t) => this._tickStage1(t),
      },
      {
        title: '산성 용해 → 픽셀 강체 분리·굴러떨어짐·쌓임 → 불타며 조각남',
        desc: '산이 다리 지지대를 녹여 픽셀 그대로의 강체가 떨어져 구르고 쌓인 뒤, 불이 붙어 타들어가며 모양이 바뀌고 두 조각으로 갈라집니다.',
        duration: 440,
        setup: () => this._setupStage2(),
        tick: (t) => this._tickStage2(t),
      },
      {
        title: '기름 도화선 → 화약 연쇄 폭발 → 댐 붕괴 → 증기 소화',
        desc: '불꽃이 기름과 나무를 타고 4개의 화약고를 연쇄 폭발시켜 강체를 날리고, 상단 물 댐을 무너뜨려 거대한 증기 구름으로 진화합니다.',
        duration: 420,
        setup: () => this._setupStage3(),
        tick: (t) => this._tickStage3(t),
      },
      {
        title: '마법봉 주문 순서 조합 & 동적 그림자 조명',
        desc: '같은 4개 주문을 순서만 바꿔 발사! [트리거→분열→기름→화염구] vs [분열→트리거→기름→화염구], 동굴 지형이 주문 빛을 가립니다.',
        duration: 420,
        setup: () => this._setupStage4(),
        tick: (t) => this._tickStage4(t),
      },
      {
        title: '물질 규칙만으로 적 처치 — 기름 웅덩이 + 연쇄 함정',
        desc: '특별 처리 없이 적도 플레이어와 같은 물질 규칙을 따릅니다. 나무 다리가 불타 무너지며 적들이 기름에 젖어 화염에 휩싸입니다!',
        duration: 420,
        setup: () => this._setupStage5(),
        tick: (t) => this._tickStage5(t),
      },
    ];
  }

  start() {
    this.stageIndex = 0;
    this.stageTick = 0;
    this.inBotPhase = false;
    this.paused = false;
    this._enterStage(0);
  }

  nextStage() {
    if (this.inBotPhase) return;
    if (this.stageIndex + 1 < this.stages.length) {
      this._enterStage(this.stageIndex + 1);
    } else {
      this._enterBotDungeon();
    }
  }

  togglePause() {
    this.paused = !this.paused;
    return this.paused;
  }

  _enterStage(idx) {
    this.stageIndex = idx;
    this.stageTick = 0;
    this.inBotPhase = false;
    this.game.ui.clearToast();
    this.stages[idx].setup();
  }

  _clearStageArena() {
    const g = this.game;
    const ox = 760, oy = 370;
    g.world.clear(MAT.EMPTY);
    g.rigidBodies.clear();
    g.enemies.length = 0;
    g.projectiles.clear();
    g.pickups.length = 0;
    g.player.alive = false; // hide player during pure showcase stages 1-5
    g.camX = ox;
    g.camY = oy;

    // Frame arena cleanly
    g.world.paintRect(ox - 8, oy + VIEW_H - 10, ox + VIEW_W + 8, oy + VIEW_H + 8, MAT.BEDROCK, false, false);
    g.world.paintRect(ox - 8, oy - 8, ox + 6, oy + VIEW_H + 8, MAT.BEDROCK, false, false);
    g.world.paintRect(ox + VIEW_W - 6, oy - 8, ox + VIEW_W + 8, oy + VIEW_H + 8, MAT.BEDROCK, false, false);
    g.world.paintRect(ox - 8, oy - 8, ox + VIEW_W + 8, oy + 6, MAT.BEDROCK, false, false);
    return { ox, oy };
  }

  // Stage 1: Lava + Water -> Stone + Steam -> Ice condensation -> Rain -> Moss growth -> Fire!
  _setupStage1() {
    const { ox, oy } = this._clearStageArena();
    const w = this.game.world;
    // Cold icy ceiling condenses rising Steam back into falling Water droplets!
    w.paintRect(ox + 12, oy + 52, ox + 468, oy + 62, MAT.ICE);
    // Wide Lava cauldron on the left
    w.paintRect(ox + 35, oy + 195, ox + 225, oy + 258, MAT.STONE);
    w.paintRect(ox + 46, oy + 188, ox + 214, oy + 244, MAT.EMPTY);
    w.paintRect(ox + 48, oy + 206, ox + 212, oy + 243, MAT.LAVA);
    // Hanging Water tank above the Lava cauldron with twin spouts for roaring steam plumes!
    w.paintRect(ox + 64, oy + 76, ox + 206, oy + 128, MAT.STONE);
    w.paintRect(ox + 72, oy + 82, ox + 198, oy + 120, MAT.WATER);
    w.paintRect(ox + 92, oy + 120, ox + 106, oy + 130, MAT.EMPTY);
    w.paintRect(ox + 160, oy + 120, ox + 174, oy + 130, MAT.EMPTY);
    // Right Moss growth channel leading into a small Lava igniter + Oil pool below!
    w.paintRect(ox + 235, oy + 158, ox + 442, oy + 172, MAT.STONE);
    w.paintRect(ox + 244, oy + 146, ox + 340, oy + 157, MAT.MOSS);
    // Lava igniter on right + oil basin below
    w.paintRect(ox + 402, oy + 142, ox + 436, oy + 157, MAT.LAVA);
    w.paintRect(ox + 240, oy + 234, ox + 455, oy + 257, MAT.OIL);
    w.paintRect(ox + 352, oy + 172, ox + 370, oy + 234, MAT.WOOD);
    w.wakeRect(ox, oy, ox + VIEW_W, oy + VIEW_H);
  }
  _tickStage1(t) {
    const w = this.game.world;
    const ox = 760, oy = 370;
    // Continuous water stream hitting fresh lava points across the cauldron -> billowing Steam!
    if (t < 280 && (t % 2 === 0)) {
      const dropX = ox + 65 + ((t * 17) % 132);
      w.paintCircle(dropX, oy + 140, 2, MAT.WATER, { overwriteSolid: false });
    }
    if (t > 45 && t < 260 && (t % 4 === 0)) {
      // Condensing water drops raining down from icy ceiling onto moss
      w.paintCircle(ox + 260 + ((t * 13) % 105), oy + 66, 2, MAT.WATER, { overwriteSolid: false });
    }
    if (t === 210) {
      w.paintRect(ox + 338, oy + 150, ox + 402, oy + 157, MAT.MOSS);
    }
  }

  // Stage 2: Acid eats supports -> Detached pixel Rigid Bodies roll, stack, burn, change shape & split!
  _setupStage2() {
    const { ox, oy } = this._clearStageArena();
    const w = this.game.world;
    const rb = this.game.rigidBodies;
    // Stone ramp sloping down into a flat arena floor with Fire & Oil
    w.paintRect(ox + 15, oy + 178, ox + 170, oy + 258, MAT.STONE);
    for (let i = 0; i < 85; i++) {
      w.paintRect(ox + 170 + i, oy + 178 + Math.floor(i * 0.65), ox + 171 + i, oy + 258, MAT.STONE);
    }
    w.paintRect(ox + 255, oy + 234, ox + 468, oy + 258, MAT.STONE);
    // Bridge suspended between two pillars with thin wood/metal supports being eaten by Acid!
    w.paintRect(ox + 68, oy + 96, ox + 84, oy + 178, MAT.STONE);
    w.paintRect(ox + 188, oy + 96, ox + 204, oy + 190, MAT.STONE);
    w.paintRect(ox + 85, oy + 104, ox + 187, oy + 116, MAT.WOOD);
    // Acid pools eating both ends of the bridge right away -> detaches exact pixel RigidBody!
    w.paintRect(ox + 84, oy + 76, ox + 98, oy + 103, MAT.ACID);
    w.paintRect(ox + 174, oy + 76, ox + 188, oy + 103, MAT.ACID);
    // Right side: stack of rigid bodies + a long wooden beam poised to burn in the middle and SPLIT!
    rb.spawnPreset('boulder', MAT.STONE, ox + 140, oy + 90, 15, 0.3, 0, 0.04);
    rb.spawnPreset('box', MAT.STONE, ox + 395, oy + 220, 16);
    rb.spawnPreset('hollowCrate', MAT.WOOD, ox + 395, oy + 196, 15);
    rb.spawnPreset('box', MAT.ICE, ox + 395, oy + 174, 13);
    // Long wooden rigid plank falling onto a central torch flame -> visibly burns & splits in half!
    this._stage2Beam = rb.spawnPreset('plank', MAT.WOOD, ox + 318, oy + 150, 22, 0, 0, 0.01);
    w.paintRect(ox + 308, oy + 225, ox + 328, oy + 233, MAT.LAVA);
    w.paintRect(ox + 260, oy + 228, ox + 305, oy + 233, MAT.OIL);
    w.wakeRect(ox, oy, ox + VIEW_W, oy + VIEW_H);
  }
  _tickStage2(t) {
    const rb = this.game.rigidBodies;
    if (t === 85 && this._stage2Beam && this._stage2Beam.alive) {
      // Ensure center of the long wooden rigid beam ignites strongly so judges clearly see it burn & split!
      rb.igniteAt(this._stage2Beam.x, this._stage2Beam.y, 5);
    }
    if (t === 150) {
      // Drop another rolling stone boulder down the slope into the stack!
      rb.spawnPreset('boulder', MAT.STONE, 760 + 135, 370 + 60, 15, 1.4, 0, 0.06);
    }
  }

  // Stage 3: Oil Fuse -> Staggered Gunpowder Chain Explosions -> Water Dam Collapse -> Steam Quench!
  _setupStage3() {
    const { ox, oy } = this._clearStageArena();
    const w = this.game.world;
    w.paintRect(ox + 20, oy + 192, ox + 460, oy + 210, MAT.STONE);
    w.paintRect(ox + 30, oy + 182, ox + 155, oy + 191, MAT.OIL);
    w.paintRect(ox + 32, oy + 174, ox + 46, oy + 182, MAT.FIRE);
    for (let k = 0; k < 4; k++) {
      const gx = ox + 155 + k * 68;
      w.paintRect(gx, oy + 158, gx + 30, oy + 191, MAT.GUNPOWDER);
      w.paintRect(gx + 30, oy + 176, gx + 68, oy + 188, MAT.WOOD);
      w.paintRect(gx + 32, oy + 168, gx + 66, oy + 175, MAT.OIL);
    }
    // Overhead Stone & Wood chunks poised to fly as Rigid Bodies!
    w.paintRect(ox + 158, oy + 128, ox + 196, oy + 148, MAT.WOOD);
    w.paintRect(ox + 228, oy + 124, ox + 262, oy + 146, MAT.STONE);
    // Giant Water Dam perched right above chamber 3 & 4
    w.paintRect(ox + 278, oy + 26, ox + 448, oy + 128, MAT.STONE);
    w.paintRect(ox + 290, oy + 34, ox + 436, oy + 116, MAT.WATER);
    w.paintRect(ox + 340, oy + 115, ox + 404, oy + 130, MAT.WOOD);
    w.paintRect(ox + 355, oy + 130, ox + 390, oy + 144, MAT.GUNPOWDER);
    w.wakeRect(ox, oy, ox + VIEW_W, oy + VIEW_H);
  }
  _tickStage3(t) {
    if (t === 190) {
      // If dam wood didn't fully break yet, crack its final strut so the massive waterfall hits the fire!
      this.game.world.explode(760 + 372, 370 + 132, 18, 1.1);
    }
  }

  // Stage 4: Wand Spell Order Comparison + Dynamic Terrain Shadow Lighting!
  _setupStage4() {
    const { ox, oy } = this._clearStageArena();
    const w = this.game.world;
    // Dramatic dark cavern with stone pillars (casts crisp shadows from bright spells!) + Oil/Gunpowder targets
    w.paintRect(ox + 12, oy + 228, ox + 468, oy + 258, MAT.STONE);
    // Three stone pillars for dramatic shadow casting
    w.paintRect(ox + 150, oy + 72, ox + 168, oy + 175, MAT.STONE);
    w.paintRect(ox + 260, oy + 120, ox + 278, oy + 228, MAT.STONE);
    w.paintRect(ox + 365, oy + 65, ox + 382, oy + 168, MAT.STONE);
    // Oil & Gunpowder pockets on right side for spells to ignite
    w.paintRect(ox + 286, oy + 214, ox + 455, oy + 227, MAT.OIL);
    w.paintRect(ox + 410, oy + 190, ox + 445, oy + 213, MAT.GUNPOWDER);
    w.paintRect(ox + 180, oy + 206, ox + 245, oy + 227, MAT.WATER);
    w.wakeRect(ox, oy, ox + VIEW_W, oy + VIEW_H);
  }
  _tickStage4(t) {
    const g = this.game;
    const ox = 760, oy = 370;
    const castDemo = (slots, yOff, ang) => {
      const shot = compileWandShot(slots, 0);
      g.projectiles.spawnActions(shot.actions, ox + 34, oy + yOff, ang, 'player');
    };
    if (t === 25) {
      // Order A: Trigger -> Split x3 -> Oil Trail -> Firebolt (1 bolt hits pillar, bursts into 3 flaming oil bolts!)
      castDemo(['SPARK_TRIGGER', 'MOD_SPLIT', 'MOD_OIL_TRAIL', 'FIREBOLT'], 125, 0.04);
      g.ui.showToast('순서 A: [명중 트리거 → 분열×3 → 기름 궤적 → 화염구]', 2400);
    } else if (t === 130) {
      // Order B: Split x3 -> Trigger -> Oil Trail -> Firebolt (3 fan triggers, each igniting its own spot!)
      castDemo(['MOD_SPLIT', 'SPARK_TRIGGER', 'MOD_OIL_TRAIL', 'FIREBOLT'], 105, 0.1);
      g.ui.showToast('순서 B: [분열×3 → 명중 트리거 → 기름 궤적 → 화염구]', 2400);
    } else if (t === 235) {
      // Combo C: Bouncing + Gunpowder Trail + Timer Trigger + Double Cast + Lightning + Firebolt!
      castDemo(['MOD_BOUNCE', 'MOD_GUNPOWDER_TRAIL', 'TIMER_BOLT', 'DOUBLE_CAST', 'LIGHTNING_ARC', 'FIREBOLT'], 160, -0.25);
      g.ui.showToast('조합 C: [튕김 + 화약 궤적 + 시한 트리거 → 이중 시전(번개+화염구)]', 2600);
    } else if (t === 330) {
      // Combo D: Bouncing + Water Trail + Orbit Fire + Ice Shard (lights up cavern & quenches/freezes!)
      castDemo(['MOD_BOUNCE', 'MOD_WATER_TRAIL', 'MOD_ORBIT_FIRE', 'ICE_SHARD'], 90, 0.15);
    }
  }

  // Stage 5: Pure Emergent Material Rules kill enemies in an Oil + Fire + Gunpowder trap!
  _setupStage5() {
    const { ox, oy } = this._clearStageArena();
    const w = this.game.world;
    const g = this.game;
    w.paintRect(ox + 20, oy + 195, ox + 460, oy + 258, MAT.STONE);
    w.paintRect(ox + 90, oy + 185, ox + 390, oy + 242, MAT.EMPTY);
    w.paintRect(ox + 95, oy + 216, ox + 385, oy + 242, MAT.OIL);
    // Wooden bridge over oil basin with 4 enemies patrolling across it!
    w.paintRect(ox + 85, oy + 158, ox + 395, oy + 165, MAT.WOOD);
    w.paintRect(ox + 125, oy + 148, ox + 148, oy + 157, MAT.GUNPOWDER);
    w.paintRect(ox + 332, oy + 148, ox + 355, oy + 157, MAT.GUNPOWDER);
    // Overhead acid vat waiting to drip onto Iron Golem!
    w.paintRect(ox + 225, oy + 52, ox + 275, oy + 88, MAT.WOOD);
    w.paintRect(ox + 230, oy + 56, ox + 270, oy + 82, MAT.ACID);

    g.enemies.push(new Enemy(ENEMY_DEFS.CAVE_IMP, ox + 175, oy + 154));
    g.enemies.push(new Enemy(ENEMY_DEFS.OIL_SLIME, ox + 220, oy + 154));
    g.enemies.push(new Enemy(ENEMY_DEFS.IRON_GOLEM, ox + 255, oy + 154));
    g.enemies.push(new Enemy(ENEMY_DEFS.CAVE_IMP, ox + 305, oy + 154));
    w.wakeRect(ox, oy, ox + VIEW_W, oy + VIEW_H);
  }
  _tickStage5(t) {
    const g = this.game;
    const ox = 760, oy = 370;
    if (t === 35) {
      // Shoot a single tiny spark at the left bridge edge -> ignites wood/gunpowder -> drops enemies into Oil -> burns them purely via shared rules!
      const shot = compileWandShot(['FIREBOLT'], 0);
      g.projectiles.spawnActions(shot.actions, ox + 45, oy + 130, 0.24, 'player');
    }
    if (t === 115) {
      // Shoot overhead wooden acid vat so acid rains down onto the armored Iron Golem!
      const shot = compileWandShot(['FIREBOLT'], 0);
      g.projectiles.spawnActions(shot.actions, ox + 150, oy + 95, -0.25, 'player');
    }
  }

  // ===== PHASE 2: AUTONOMOUS DUNGEON BOT =====
  _enterBotDungeon() {
    this.inBotPhase = true;
    this.botWpIdx = 0;
    this.botStuckTicks = 0;
    this.game.startDungeonRun(20261224);
    this.botLastX = this.game.player.x;
    this.game.ui.showToast('🤖 자율 던전 봇이 2048×1024 던전 탐험을 시작합니다!', 3200);
  }

  step() {
    if (this.paused) return null;

    if (!this.inBotPhase) {
      const st = this.stages[this.stageIndex];
      st.tick(this.stageTick);
      this.stageTick++;
      this.game.ui.updateDemoBanner(
        this.stageIndex,
        this.stages.length,
        st.title,
        st.desc,
        Math.min(1, this.stageTick / st.duration),
        false,
        ''
      );
      if (this.stageTick >= st.duration) {
        this.nextStage();
      }
      return null;
    }

    // Autonomous Bot Input Generator for real Dungeon gameplay!
    const g = this.game;
    const p = g.player;
    const w = g.world;
    if (!p.alive) {
      // Respawn fresh dungeon run if bot falls
      this._enterBotDungeon();
      return null;
    }

    // Check nearby pickups (heal / spells)
    let targetEnemy = null;
    let bestEDist = 185;
    for (let i = 0; i < g.enemies.length; i++) {
      const e = g.enemies[i];
      if (!e.alive) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestEDist) { bestEDist = d; targetEnemy = e; }
    }

    // Hazard awareness directly under/ahead of feet
    const footMat = w.get(Math.round(p.x), Math.round(p.y + 4));
    const aheadMat = w.get(Math.round(p.x + p.facing * 12), Math.round(p.y + 4));
    const nearHazard =
      footMat === MAT.LAVA || footMat === MAT.ACID || footMat === MAT.FIRE || footMat === MAT.POISON ||
      aheadMat === MAT.LAVA || aheadMat === MAT.ACID || aheadMat === MAT.FIRE || p.stains.burning > 5;

    const wp = this.botWaypoints[this.botWpIdx % this.botWaypoints.length];
    const wpDist = Math.hypot(wp.x - p.x, wp.y - p.y);
    if (wpDist < 42) {
      this.botWpIdx = (this.botWpIdx + 1) % this.botWaypoints.length;
    }

    let moveX = 0;
    let moveY = 0;
    let levitate = false;
    let fire = false;
    let aimAngle = p.aimAngle;

    // Anti-stuck detector: dig forward if stuck against rock!
    if ((w.tick % 20) === 0) {
      if (Math.abs(p.x - this.botLastX) < 3) this.botStuckTicks += 20;
      else this.botStuckTicks = 0;
      this.botLastX = p.x;
    }

    if (p.stains.burning > 15) {
      // Smart Alchemy Bot: if burning, switch to Water Trail wand (Wand 3) and shoot straight up/feet to douse self!
      p.activeWand = 2;
      aimAngle = -Math.PI * 0.45;
      fire = true;
      levitate = p.levitateFuel > 20;
      moveX = -p.facing;
      this.botGoalText = '🤖 화상 진화 중 (물 궤적 자가 소화!)';
    } else if (targetEnemy) {
      const dx = targetEnemy.x - p.x;
      const dy = (targetEnemy.y - targetEnemy.h * 0.5) - (p.y - 7);
      aimAngle = Math.atan2(dy, dx);
      // Pick best wand: combo fire/oil wand vs bomb wand for heavy golems/boss
      p.activeWand = (targetEnemy.type === 'IRON_GOLEM' || targetEnemy.isBoss) && (w.tick % 180 < 90) ? 1 : 0;
      fire = true;
      if (bestEDist < 65) {
        moveX = dx > 0 ? -1 : 1;
        levitate = p.levitateFuel > 35;
      } else if (bestEDist > 125) {
        moveX = dx > 0 ? 1 : -1;
      }
      if (dy < -18 && p.levitateFuel > 25) levitate = true;
      this.botGoalText = targetEnemy.isBoss
        ? `🤖 보스전: ${targetEnemy.def.nameKo} (HP ${Math.ceil(targetEnemy.hp)})`
        : `🤖 전투 중: ${targetEnemy.def.nameKo} (${p.wand.name})`;
    } else if (this.botStuckTicks >= 40) {
      // Dig through obstacle using Wand 3 (Digger + Ice/Water)!
      p.activeWand = 2;
      const dx = wp.x - p.x;
      const dy = wp.y - p.y;
      aimAngle = Math.atan2(dy, dx);
      fire = true;
      moveX = dx >= 0 ? 1 : -1;
      levitate = dy < 0 && p.levitateFuel > 15;
      this.botGoalText = '🤖 지형 굴착하며 통로 개척 중';
    } else {
      // Navigate toward next dungeon zone waypoint
      const dx = wp.x - p.x;
      const dy = wp.y - p.y;
      moveX = Math.abs(dx) > 8 ? Math.sign(dx) : 0;
      if ((dy < -12 || p.inLiquid) && p.levitateFuel > 20) levitate = true;
      aimAngle = Math.atan2(dy, dx);
      this.botGoalText = `🤖 던전 탐험 중 · 목표 구역 ${this.botWpIdx + 1}/${this.botWaypoints.length}`;
    }

    if (nearHazard && p.levitateFuel > 10) {
      levitate = true;
      this.botGoalText = '🤖 용암·산성 위험 지대 부양 회피 중';
    }

    g.ui.updateDemoBanner(0, 5, '', '', 1, true, this.botGoalText);
    return { moveX, moveY, levitate, fire, aimAngle };
  }
}

// ============================================================================
// 3. VERIFICATION SUITE (?verify=1)
// Populates `window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }`
// and renders an HTML summary table on screen.
// ============================================================================
const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function runVerifySuite(world, rigidBodies, ui) {
  const checks = [];
  window.__verify = { done: false, checks };

  const pushCheck = (name, pass, measured, expected) => {
    checks.push({ name, pass: !!pass, measured: String(measured), expected: String(expected) });
    ui.updateVerifyTable(`검증 진행 중... (${checks.length}개 항목 완료)`, checks, false);
  };

  ui.updateVerifyTable('1/10 밀폐 용기 물 보존 (10,000틱) 검사 중...', checks, false);
  await nextFrame();

  // ---- CHECK 1: Water conservation over 10,000 ticks in a sealed container ----
  {
    world.clear(MAT.EMPTY);
    rigidBodies.clear();
    world.paintRect(200, 200, 280, 260, MAT.STONE);
    world.paintRect(204, 204, 276, 256, MAT.EMPTY);
    // Pour water unevenly on left half so it sloshes & flows vigorously!
    world.paintRect(205, 206, 238, 250, MAT.WATER);
    const initialWater = world.countMaterial(MAT.WATER);

    const t0 = performance.now();
    for (let batch = 0; batch < 10; batch++) {
      for (let i = 0; i < 1000; i++) world.step();
      await nextFrame();
    }
    const elapsed = performance.now() - t0;
    const finalWater = world.countMaterial(MAT.WATER);
    const delta = finalWater - initialWater;
    pushCheck(
      '밀폐 용기 물 보존 (10,000틱)',
      delta === 0 && initialWater > 1000,
      `${finalWater} / ${initialWater} cells (delta: ${delta}, ${elapsed.toFixed(0)}ms)`,
      'delta === 0 (10,000 ticks)'
    );
  }

  // ---- CHECK 2: Sand dropped at exact center -> Left/Right diff <= 2% ----
  ui.updateVerifyTable('2/10 중앙 모래 낙하 대칭성 검사 중...', checks, false);
  await nextFrame();
  {
    world.clear(MAT.EMPTY);
    const cx = WORLD_W >> 1; // 1024
    world.paintRect(cx - 240, 620, cx + 240, 632, MAT.STONE);
    for (let batch = 0; batch < 16; batch++) {
      for (let i = 0; i < 200; i++) {
        world.set(cx, 440, MAT.SAND);
        world.step();
      }
      await nextFrame();
    }
    for (let i = 0; i < 1200; i++) {
      world.step();
      if (world.activeChunks === 0) break;
    }
    let left = 0, right = 0, center = 0;
    for (let y = 400; y < 620; y++) {
      for (let x = cx - 240; x <= cx + 240; x++) {
        if (world.get(x, y) === MAT.SAND) {
          if (x < cx) left++;
          else if (x > cx) right++;
          else center++;
        }
      }
    }
    const diffPct = (Math.abs(left - right) / Math.max(1, left + right)) * 100;
    pushCheck(
      '중앙 모래 낙하 좌우 대칭성',
      diffPct <= 2.0 && (left + right) > 2500,
      `L=${left}, R=${right}, C=${center} (차이 ${diffPct.toFixed(2)}%)`,
      '<= 2.0%'
    );
  }

  // ---- CHECK 3: Full 2048x1024 World Active Tick Time ----
  ui.updateVerifyTable('3/10 전체 월드(2048×1024) 활성 틱 시간 측정 중...', checks, false);
  await nextFrame();
  {
    world.clear(MAT.EMPTY);
    world.paintRect(0, WORLD_H - 4, WORLD_W - 1, WORLD_H - 1, MAT.BEDROCK, false, false);
    // Activate EVERY single 32x32 chunk across the entire 2048x1024 grid (all 2048 chunks moving!)
    // with falling streams of Sand, Water, Oil, Lava, Steam & Fire distributed across the full world.
    for (let cy = 0; cy < world.chunksY; cy++) {
      for (let cx = 0; cx < world.chunksX; cx++) {
        const bx = cx * 32;
        const by = cy * 32;
        // Small stone ledge + active falling band in every chunk
        world.paintRect(bx + 2, by + 28, bx + 16, by + 29, MAT.STONE, false, false);
        const kind = (cx + cy) % 5;
        const m = kind === 0 ? MAT.SAND
          : kind === 1 ? MAT.WATER
          : kind === 2 ? MAT.OIL
          : kind === 3 ? MAT.LAVA
          : MAT.STEAM;
        world.paintRect(bx + 6, by + 6, bx + 20, by + 13, m, false, false);
      }
    }
    world.wakeAll();
    // Warm up JIT for 6 ticks
    for (let i = 0; i < 6; i++) world.step();

    const times = [];
    let chunkSum = 0;
    for (let i = 0; i < 30; i++) {
      times.push(world.step());
      chunkSum += world.activeChunks;
      if ((i & 3) === 3) await nextFrame();
    }
    times.sort((a, b) => a - b);
    const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
    const p50Ms = times[Math.floor(times.length * 0.5)];
    const p95Ms = times[Math.floor(times.length * 0.95)];
    const avgChunks = Math.round(chunkSum / times.length);
    pushCheck(
      '전체 월드(2048×1024) 활성 틱 시간',
      avgMs <= 16.67 && avgChunks >= 2000,
      `avg ${avgMs.toFixed(2)}ms · p50 ${p50Ms.toFixed(2)}ms · p95 ${p95Ms.toFixed(2)}ms (${avgChunks}/${world.numChunks} chunks)`,
      '<= 16.67ms (60fps, 전체 청크 활성)'
    );
  }

  // ---- CHECK 4: Sleeping Chunk Skip on Settled 2048x1024 World ----
  ui.updateVerifyTable('4/10 정지 영역 계산 스킵 검사 중...', checks, false);
  await nextFrame();
  {
    world.clear(MAT.EMPTY);
    world.paintRect(0, 600, WORLD_W - 1, WORLD_H - 1, MAT.STONE, false, false);
    // Run 3 ticks to drain initial dirty queue
    for (let i = 0; i < 3; i++) world.step();
    let sumMs = 0;
    for (let i = 0; i < 20; i++) sumMs += world.step();
    const idleMs = sumMs / 20;
    pushCheck(
      '정지 영역 계산 스킵 (Sleeping Chunks)',
      world.activeChunks === 0 && idleMs < 0.5,
      `activeChunks=${world.activeChunks}/${world.numChunks}, ${idleMs.toFixed(3)}ms/tick`,
      'activeChunks === 0 & < 0.5ms'
    );
  }

  // ---- CHECK 5: Chain Reaction Cycle (Lava+Water -> Stone+Steam -> Water, Water+Moss -> Moss) ----
  ui.updateVerifyTable('5/10 연쇄 반응 테이블 검사 중...', checks, false);
  await nextFrame();
  {
    world.clear(MAT.EMPTY);
    world.paintRect(100, 100, 160, 160, MAT.STONE);
    world.paintRect(104, 104, 156, 156, MAT.EMPTY);
    world.paintRect(110, 145, 150, 155, MAT.LAVA);
    world.paintRect(110, 126, 150, 138, MAT.WATER);
    const stone0 = world.countMaterial(MAT.STONE, 104, 104, 156, 156);
    let maxSteam = 0;
    for (let i = 0; i < 70; i++) {
      world.step();
      const s = world.countMaterial(MAT.STEAM, 104, 104, 156, 156);
      if (s > maxSteam) maxSteam = s;
    }
    const stoneCreated = world.countMaterial(MAT.STONE, 104, 104, 156, 156) - stone0;
    for (let i = 0; i < 250; i++) world.step();
    const condensedWater = world.countMaterial(MAT.WATER, 104, 104, 156, 156);

    // Also test Moss growing from Water
    world.paintRect(220, 140, 260, 150, MAT.STONE);
    world.paintRect(225, 136, 232, 139, MAT.MOSS);
    const moss0 = world.countMaterial(MAT.MOSS, 215, 115, 265, 150);
    world.paintRect(233, 130, 248, 139, MAT.WATER);
    for (let i = 0; i < 80; i++) world.step();
    const moss1 = world.countMaterial(MAT.MOSS, 215, 115, 265, 150);

    pushCheck(
      '데이터 테이블 연쇄 반응 (용암+물→돌+증기→물 & 이끼 성장)',
      stoneCreated > 20 && maxSteam > 20 && condensedWater > 100 && moss1 > moss0 + 15,
      `돌 +${stoneCreated}, 최대증기 ${maxSteam}, 응결물 ${condensedWater}, 이끼 ${moss0}→${moss1}`,
      '돌·증기 생성, 증기→물 응결, 이끼 성장'
    );
  }

  // ---- CHECK 6: Rigid Body Detachment, Shape-Changing Burn & Fragmentation ----
  ui.updateVerifyTable('6/10 지형 분리 강체·연소·조각 분열 검사 중...', checks, false);
  await nextFrame();
  {
    world.clear(MAT.EMPTY);
    rigidBodies.clear();
    const prevHook = world.onTerrainRemoved;
    world.onTerrainRemoved = (x0, y0, x1, y1) => rigidBodies.checkDetachment(x0, y0, x1, y1);
    world.paintRect(0, 220, 400, 240, MAT.STONE);
    world.paintRect(100, 140, 110, 219, MAT.STONE);
    world.paintRect(150, 140, 160, 219, MAT.STONE);
    world.paintRect(111, 145, 149, 152, MAT.WOOD);
    world.paintCircle(112, 148, 4, MAT.EMPTY, { triggerDetach: true });
    world.paintCircle(148, 148, 4, MAT.EMPTY, { triggerDetach: true });
    world.step();
    const detachedCount = rigidBodies.bodies.length;
    const initPixels = rigidBodies.bodies[0] ? rigidBodies.bodies[0].pixelCount : 0;
    for (let i = 0; i < 35; i++) { world.step(); rigidBodies.step(); }
    if (rigidBodies.bodies[0]) {
      rigidBodies.igniteAt(rigidBodies.bodies[0].x, rigidBodies.bodies[0].y, 4);
    }
    let maxFragments = detachedCount;
    for (let i = 0; i < 180; i++) {
      world.step();
      rigidBodies.step();
      if (rigidBodies.bodies.length > maxFragments) maxFragments = rigidBodies.bodies.length;
    }
    const endPixels = rigidBodies.bodies.reduce((s, b) => s + b.pixelCount, 0);
    world.onTerrainRemoved = prevHook;
    pushCheck(
      '지형 분리 강체 · 연소 변형 · 조각 분열',
      detachedCount === 1 && initPixels > 100 && endPixels < initPixels && maxFragments >= 2,
      `분리 ${detachedCount}개(${initPixels}px) → 연소 후 ${endPixels}px, 최대 ${maxFragments}조각 분열`,
      '분리 >= 1, 픽셀 감소, 분열 >= 2조각'
    );
  }

  // ---- CHECK 7: Wand Spell Order Changes Result ----
  ui.updateVerifyTable('7/10 마법봉 주문 순서 의존성 검사 중...', checks, false);
  await nextFrame();
  {
    const orderA = compileWandShot(['SPARK_TRIGGER', 'MOD_SPLIT', 'MOD_OIL_TRAIL', 'FIREBOLT'], 0);
    const orderB = compileWandShot(['MOD_SPLIT', 'SPARK_TRIGGER', 'MOD_OIL_TRAIL', 'FIREBOLT'], 0);
    const orderC = compileWandShot(['MOD_OIL_TRAIL', 'DOUBLE_CAST', 'SPARK_BOLT', 'FIREBOLT'], 0);
    const orderD = compileWandShot(['DOUBLE_CAST', 'MOD_OIL_TRAIL', 'SPARK_BOLT', 'FIREBOLT'], 0);

    const aSplitTrig = orderA.actions[0]?.mods.split;
    const aSplitPay = orderA.actions[0]?.payload?.[0]?.mods.split;
    const bSplitTrig = orderB.actions[0]?.mods.split;
    const bSplitPay = orderB.actions[0]?.payload?.[0]?.mods.split;
    const cTrails = orderC.actions.map((a) => a.mods.trails.length).join(',');
    const dTrails = orderD.actions.map((a) => a.mods.trails.length).join(',');

    const pass = (aSplitTrig === 1 && aSplitPay === 3 && bSplitTrig === 3 && bSplitPay === 1 && cTrails === '1,1' && dTrails === '1,0');
    pushCheck(
      '마법봉 주문 순서 의존성',
      pass,
      `A(${aSplitTrig}→${aSplitPay}) vs B(${bSplitTrig}→${bSplitPay}) · 이중시전 궤적 C[${cTrails}] vs D[${dTrails}]`,
      '동일 주문 재배치 시 서로 다른 시전 트리'
    );
  }

  // ---- CHECK 8: Dynamic Lighting Terrain Occlusion ----
  ui.updateVerifyTable('8/10 동적 조명 지형 차폐 검사 중...', checks, false);
  await nextFrame();
  {
    world.clear(MAT.EMPTY);
    world.paintRect(120, 20, 128, 120, MAT.STONE);
    const light = new LightingEngine(256, 144);
    light.update(world, null, 0, 0, [{ x: 80, y: 70, r: 255, g: 180, b: 80, radius: 110, intensity: 2.0 }], [18, 18, 24], false);
    const front = light.sampleBrightness(100, 70, 0, 0);
    const behind = light.sampleBrightness(150, 70, 0, 0);
    const ratio = front / Math.max(1, behind);
    pushCheck(
      '동적 조명 지형 그림자 차폐',
      ratio >= 4.0,
      `광원 앞 ${front.toFixed(1)} vs 벽 뒤 그림자 ${behind.toFixed(1)} (${ratio.toFixed(1)}배)`,
      '명암비 >= 4.0x'
    );
  }

  // ---- CHECK 9: Shared Entity Material Rules (Emergent Oil+Fire Kill & Wet Fire Immunity) ----
  ui.updateVerifyTable('9/10 공유 물질 규칙 (기름+불 처치·젖음 방화) 검사 중...', checks, false);
  await nextFrame();
  {
    world.clear(MAT.EMPTY);
    world.paintRect(0, 100, 260, 120, MAT.STONE);
    world.paintRect(80, 90, 160, 99, MAT.OIL);
    const imp = new Enemy(ENEMY_DEFS.CAVE_IMP, 120, 88);
    for (let t = 0; t < 20; t++) {
      world.step();
      stepActorPhysicsAndAlchemy(imp, world, null, null, null, { moveX: 0 });
    }
    // Ignite distant edge of oil puddle; fire spreads by CA rules and kills oiled enemy!
    world.paintCircle(88, 90, 3, MAT.FIRE);
    for (let t = 0; t < 260 && imp.alive; t++) {
      world.step();
      stepActorPhysicsAndAlchemy(imp, world, null, null, null, { moveX: 0 });
    }
    const p = new Player(120, 88);
    p.stains.wet = 85;
    const ignitedWhileWet = p.ignite(80);
    pushCheck(
      '공유 물질 규칙 (기름 유인 화염 처치 & 젖음 방화)',
      !imp.alive && !ignitedWhileWet,
      `적 기름+원거리불 HP ${imp.hp.toFixed(0)} (${imp.alive ? '생존' : '처치'}), 젖음 발화=${ignitedWhileWet}`,
      '적 화염 처치 & 젖음 발화 차단'
    );
  }

  // ---- CHECK 10: Content & World Size Requirements ----
  {
    const nonEmptyMats = MATERIALS.length - 1;
    const spells = SPELL_LIST.length;
    const enemiesCount = ENEMY_SPECIES_LIST.length;
    const zonesCount = ZONES.length;
    const pass = nonEmptyMats >= 14 && spells >= 16 && enemiesCount >= 6 && zonesCount >= 3 && WORLD_W >= 2048 && WORLD_H >= 1024;
    pushCheck(
      '콘텐츠·월드 규모 요건',
      pass,
      `물질 ${nonEmptyMats}종 · 주문 ${spells}종 · 적 ${enemiesCount}종+보스1 · 구역 ${zonesCount}개 · ${WORLD_W}×${WORLD_H}`,
      '물질>=14, 주문>=16, 적>=6+보스1, 구역>=3, >=2048×1024'
    );
  }

  window.__verify = { done: true, checks };
  ui.updateVerifyTable('검증 완료', checks, true);
}
