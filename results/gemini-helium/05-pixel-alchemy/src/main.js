import { World, WORLD_W, WORLD_H } from './world.js';
import { MAT, MAT_DEFS } from './materials.js';
import { RigidBodyManager } from './rigidbody.js';
import { ProjectileManager, createStarterWands, SPELLS } from './spells.js';
import { Player, Enemy, spawnEnemyDeathBurst, renderEntity, computeBotInput } from './entities.js';
import { generateDungeon, buildSandboxWorld, buildDemoScene, DEMO_SCENES, getBiomeAt } from './worldgen.js';
import { LightingEngine } from './lighting.js';
import { AudioEngine } from './audio.js';
import { renderHud, renderMinimap, buildWandEditorUI, buildSandboxBar } from './ui.js';
import { mountVerifyScreen } from './verify.js';

// Viewport world pixel resolution (crisp pixel art scaled up cleanly to fit screen!)
const VIEW_W = 480;
const VIEW_H = 270;

const params = new URLSearchParams(window.location.search);
const MODE = params.has('verify') ? 'verify'
  : params.has('sandbox') ? 'sandbox'
  : params.has('demo') ? 'demo'
  : 'game';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });

// Offscreen pixel buffer matching world viewport size
const worldCanvas = document.createElement('canvas');
worldCanvas.width = VIEW_W;
worldCanvas.height = VIEW_H;
const worldCtx = worldCanvas.getContext('2d');
const worldImg = worldCtx.createImageData(VIEW_W, VIEW_H);
const worldBuf32 = new Uint32Array(worldImg.data.buffer);

const world = new World(WORLD_W, WORLD_H, 2026);
const rigidBodies = new RigidBodyManager();
const projectiles = new ProjectileManager();
const lighting = new LightingEngine(3);
const audio = new AudioEngine();

let player = null;
let enemies = [];
let boss = null;
let pickups = [];
let floaters = [];

let camX = 0;
let camY = 0;
let shake = 0;
let runningState = 'title'; // 'title' | 'play' | 'editor' | 'over' | 'win' | 'sandbox' | 'demo_chain' | 'demo_bot'
let fps = 60;
let frameCount = 0;
let lastFpsAt = performance.now();
let lastFrameAt = performance.now();
let simAccum = 0;
let startTime = performance.now();

// Sandbox state
const sandboxState = {
  tool: 'mat',
  mat: MAT.SAND,
  brushSize: 5,
  paused: false,
  bounds: null,
  lastPaintX: null,
  lastPaintY: null,
};

// Demo state
const demoState = {
  sceneIdx: 0,
  timer: 0,
  bounds: null,
  firedVolley1: false,
  firedVolley2: false,
};

// Input
const keys = {};
let jumpJustPressed = false;
let mouseDown = false;
let mouseScreenX = window.innerWidth * 0.6;
let mouseScreenY = window.innerHeight * 0.5;
let mouseWorldX = 120;
let mouseWorldY = 480;

// Hook simulation callbacks for explosions, reactions, audio & flashes!
world.onExplosion = (x, y, r) => {
  shake = Math.min(10, shake + r * 0.25);
  lighting.addFlash(x, y, r * 3.4, 255, 200, 96, 0.28);
  audio.playExplosion(r);
  if (rigidBodies) rigidBodies.damageCircle(x, y, r, 4, world);
};
world.onReaction = (tag) => {
  if (tag === 'water_lava' || tag === 'water_fire' || tag === 'acid_stone' || tag === 'acid_metal') {
    audio.playSizzle();
  }
};
rigidBodies.onImpact = (rb, spd) => {
  audio.playImpact(spd);
  if (spd > 130) shake = Math.min(5, shake + 1.5);
};
projectiles.onCast = (spellId) => audio.playCast(spellId);
projectiles.onTeleport = (ent, tx, ty) => {
  // Find nearby open space so player never gets stuck inside terrain
  for (let r = 0; r <= 24; r += 3) {
    const spots = r === 0 ? [[0, 0]] : [[0, -r], [r, 0], [-r, 0], [0, r]];
    for (const [ox, oy] of spots) {
      const px = tx + ox, py = ty + oy;
      if (!world.isSolid(px | 0, py | 0) && !world.isSolid(px | 0, (py - 8) | 0)) {
        ent.x = px;
        ent.y = py;
        lighting.addFlash(px, py, 64, 200, 140, 255, 0.24);
        return;
      }
    }
  }
};

function resize() {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
resize();

function screenToWorld(sx, sy) {
  const rect = canvas.getBoundingClientRect();
  const u = (sx - rect.left) / Math.max(1, rect.width);
  const v = (sy - rect.top) / Math.max(1, rect.height);
  return { x: camX + u * VIEW_W, y: camY + v * VIEW_H };
}

function attachEntityHooks(ent) {
  ent.onDamage = (e, dmg, kind) => {
    floaters.push({ x: e.x + (Math.random() - 0.5) * 6, y: e.y - e.h * 0.6, txt: `${Math.ceil(dmg)}`, color: kind === 'fire' ? '#ff9d3b' : kind === 'acid' ? '#8cff66' : kind === 'water' ? '#6cc4ff' : '#ffe680', life: 0.65 });
    audio.playHit(e.isPlayer);
    if (e.isPlayer) shake = Math.min(7, shake + 2.2);
  };
  ent.onDeath = (e, w) => {
    if (e.isPlayer) {
      runningState = 'over';
      showEndOverlay('연금술사가 쓰러졌습니다', `처치: ${player.kills} · 금화: ${player.gold} · 반응: ${world.reactionsTriggered}회`);
    } else {
      if (player) player.kills++;
      spawnEnemyDeathBurst(e, w);
      if (e.kind === 'boss') {
        runningState = 'win';
        lighting.addFlash(e.x, e.y, 180, 255, 224, 120, 0.8);
        audio.playPickup();
        showEndOverlay('승리! 연금술의 성소 정복', `소요 시간: ${((performance.now() - startTime) / 1000).toFixed(1)}초 · 처치: ${player.kills} · 금화: ${player.gold} · 반응: ${world.reactionsTriggered}회`);
      }
    }
  };
}

function initDungeonRun() {
  const gen = generateDungeon(world, rigidBodies, 2026);
  projectiles.clear();
  floaters.length = 0;
  enemies = gen.enemies;
  boss = gen.boss;
  pickups = gen.pickups;
  player = new Player(gen.spawnX, gen.spawnY, createStarterWands());
  player.onPickup = (kind, val, x, y) => {
    audio.playPickup();
    floaters.push({ x, y: y - 4, txt: kind === 'gold' ? `+${val}G` : `+${val}`, color: '#ffe169', life: 0.7 });
  };
  attachEntityHooks(player);
  for (const e of enemies) attachEntityHooks(e);
  camX = Math.max(0, player.x - VIEW_W * 0.38);
  camY = Math.max(0, player.y - VIEW_H * 0.54);
  startTime = performance.now();
}

function initSandbox() {
  sandboxState.bounds = buildSandboxWorld(world, rigidBodies);
  projectiles.clear();
  enemies = [];
  boss = null;
  pickups = [];
  floaters.length = 0;
  player = new Player(sandboxState.bounds.cx, sandboxState.bounds.cy, createStarterWands());
  camX = sandboxState.bounds.cx - VIEW_W * 0.5;
  camY = sandboxState.bounds.cy - VIEW_H * 0.5 + 34;
  runningState = 'sandbox';
  document.getElementById('title-overlay').classList.add('hidden');
  document.getElementById('hud').classList.add('hidden');
  buildSandboxBar(sandboxState, {
    spawnRB: (m) => {
      const rx = sandboxState.bounds.cx + (Math.random() - 0.5) * 160;
      const ry = sandboxState.bounds.y0 + 36;
      rigidBodies.createRectBody(rx, ry, m === MAT.WOOD ? 28 : 22, m === MAT.WOOD ? 16 : 20, m, (Math.random() * 99) | 0);
    },
    spawnDummy: () => {
      const e = new Enemy('goblin', sandboxState.bounds.cx + (Math.random() - 0.5) * 120, sandboxState.bounds.y0 + 70);
      e.oiled = 85;
      attachEntityHooks(e);
      enemies.push(e);
    },
    stepOnce: () => { world.step(); rigidBodies.step(world, 1 / 60, enemies); },
    reset: () => initSandbox(),
    clearAll: () => {
      const b = sandboxState.bounds;
      world.fillRect(b.x0 + 2, b.y0 + 2, b.x1 - 2, b.y1 - 2, MAT.EMPTY, true);
      rigidBodies.clear();
      enemies = [];
      projectiles.clear();
    },
  });
}

function startDemoScene(idx) {
  demoState.sceneIdx = idx;
  demoState.timer = 0;
  demoState.firedVolley1 = false;
  demoState.firedVolley2 = false;
  boss = null;
  demoState.bounds = buildDemoScene(idx, world, rigidBodies, projectiles, enemies);
  for (const e of enemies) attachEntityHooks(e);
  camX = demoState.bounds.cx - VIEW_W * 0.5;
  camY = demoState.bounds.cy - VIEW_H * 0.5;
  runningState = 'demo_chain';
  const meta = DEMO_SCENES[idx];
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('demo-banner').classList.remove('hidden');
  document.getElementById('demo-title').textContent = meta.title;
  document.getElementById('demo-desc').textContent = meta.desc;
  document.getElementById('demo-next').textContent = '다음 장면';
}

function startDemoBot() {
  initDungeonRun();
  runningState = 'demo_bot';
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('demo-banner').classList.remove('hidden');
  document.getElementById('demo-title').textContent = 'AI 봇 던전 플레이';
  document.getElementById('demo-desc').textContent = '연쇄 반응 5종 완료 — 이제 봇이 직접 마법봉을 쏘며 던전을 탐험합니다.';
  document.getElementById('demo-next').textContent = '데모 다시 보기';
}

function showEndOverlay(title, desc) {
  const el = document.getElementById('end-overlay');
  el.querySelector('h2').textContent = title;
  el.querySelector('p').textContent = desc;
  el.classList.remove('hidden');
}

// --- Input Listeners ---
window.addEventListener('keydown', (e) => {
  audio.unlock();
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) e.preventDefault();
  if (!keys[code] && (code === 'Space' || code === 'KeyW' || code === 'ArrowUp')) jumpJustPressed = true;
  keys[code] = true;

  if (code === 'Digit1' && player) player.activeWand = 0;
  else if (code === 'Digit2' && player) player.activeWand = 1;
  else if (code === 'Digit3' && player) player.activeWand = 2;
  else if (code === 'KeyM') {
    const muted = audio.toggleMute();
    const b = document.getElementById('btn-mute');
    if (b) b.textContent = muted ? '음소거 해제' : '음소거';
  } else if ((code === 'Tab' || code === 'KeyE') && (runningState === 'play' || runningState === 'editor')) {
    toggleEditor();
  } else if (code === 'Escape' && runningState === 'editor') {
    toggleEditor();
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('mousemove', (e) => {
  mouseScreenX = e.clientX;
  mouseScreenY = e.clientY;
  const wp = screenToWorld(e.clientX, e.clientY);
  mouseWorldX = wp.x;
  mouseWorldY = wp.y;
});
canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  if (e.button === 0) mouseDown = true;
  const wp = screenToWorld(e.clientX, e.clientY);
  mouseWorldX = wp.x;
  mouseWorldY = wp.y;
  sandboxState.lastPaintX = null;
  sandboxState.lastPaintY = null;
});
window.addEventListener('mouseup', () => {
  mouseDown = false;
  sandboxState.lastPaintX = null;
  sandboxState.lastPaintY = null;
});
canvas.addEventListener('wheel', (e) => {
  if (!player) return;
  if (runningState === 'play') {
    player.activeWand = (player.activeWand + (e.deltaY > 0 ? 1 : 2)) % player.wands.length;
  } else if (runningState === 'sandbox') {
    sandboxState.brushSize = Math.max(1, Math.min(24, sandboxState.brushSize + (e.deltaY > 0 ? -1 : 1)));
    const sv = document.getElementById('sb-size-val');
    const sl = document.getElementById('sb-size');
    if (sv) sv.textContent = sandboxState.brushSize;
    if (sl) sl.value = sandboxState.brushSize;
  }
}, { passive: true });

function toggleEditor() {
  if (runningState === 'play') {
    runningState = 'editor';
    buildWandEditorUI(player, () => { runningState = 'play'; }, () => {});
  } else if (runningState === 'editor') {
    document.getElementById('wand-editor').classList.add('hidden');
    runningState = 'play';
  }
}

// Button bindings
document.getElementById('btn-play').onclick = () => {
  audio.unlock();
  document.getElementById('title-overlay').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  initDungeonRun();
  runningState = 'play';
};
document.getElementById('btn-sandbox').onclick = () => { audio.unlock(); initSandbox(); };
document.getElementById('btn-demo').onclick = () => {
  audio.unlock();
  document.getElementById('title-overlay').classList.add('hidden');
  startDemoScene(0);
};
document.getElementById('btn-wand-ui').onclick = () => { if (runningState === 'play' || runningState === 'editor') toggleEditor(); };
document.getElementById('btn-mute').onclick = () => {
  const muted = audio.toggleMute();
  document.getElementById('btn-mute').textContent = muted ? '음소거 해제' : '음소거';
};
document.getElementById('btn-restart').onclick = () => {
  document.getElementById('end-overlay').classList.add('hidden');
  initDungeonRun();
  runningState = 'play';
};
document.getElementById('demo-next').onclick = () => {
  if (runningState === 'demo_chain') {
    if (demoState.sceneIdx < DEMO_SCENES.length - 1) startDemoScene(demoState.sceneIdx + 1);
    else startDemoBot();
  } else if (runningState === 'demo_bot') {
    startDemoScene(0);
  }
};
document.getElementById('demo-bot').onclick = () => startDemoBot();
document.getElementById('wand-bar').onclick = (e) => {
  const pill = e.target.closest('[data-wand]');
  if (pill && player) player.activeWand = +pill.dataset.wand;
};

// Expose tiny read-only inspection handle for verification / debugging
window.__gameState = () => ({
  mode: MODE,
  runningState,
  tick: world.tick,
  activeChunks: world.activeChunksLast,
  lastStepMs: world.lastStepMs,
  rigidBodies: rigidBodies.bodies.length,
  reactions: world.reactionsTriggered,
  player: player ? { x: Math.round(player.x), y: Math.round(player.y), hp: Math.round(player.hp), wet: Math.round(player.wet), oiled: Math.round(player.oiled), onFire: Math.round(player.onFire) } : null,
  enemiesAlive: enemies.filter((e) => e.alive).length,
  demoScene: demoState.sceneIdx,
  fps,
});

// --- Rendering Helpers ---
function drawBackground() {
  const biome = getBiomeAt(camX + VIEW_W * 0.5);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, biome.bgTop);
  grad.addColorStop(1, biome.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Subtle parallax cavern pillars & distant ruins behind carved holes
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  const pShift = (camX * 0.25) % 80;
  for (let x = -pShift; x < VIEW_W + 80; x += 80) {
    ctx.fillRect(x, 0, 22, VIEW_H);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  const pShift2 = (camX * 0.45) % 120;
  for (let x = -pShift2; x < VIEW_W + 120; x += 120) {
    ctx.fillRect(x + 12, 24, 34, VIEW_H - 48);
  }
}

function drawPickups() {
  const t = performance.now() * 0.005;
  for (const pk of pickups) {
    if (pk.taken || pk.y < 0) continue;
    const sx = pk.x - camX;
    const sy = pk.y - camY + Math.sin(t + pk.x) * 2.5;
    if (sx < -20 || sx > VIEW_W + 20) continue;
    ctx.save();
    if (pk.kind === 'spell') {
      const sp = SPELLS[pk.spellId];
      ctx.fillStyle = sp ? sp.color : '#ffe169';
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ff5768';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 3, 2, 6);
      ctx.fillRect(sx - 3, sy - 1, 6, 2);
    }
    ctx.restore();
  }
}

function collectDynamicLights() {
  const out = [];
  if (player && runningState !== 'demo_chain' && runningState !== 'title') {
    out.push({ x: player.x, y: player.y - 2, radius: 105, r: 255, g: 230, b: 185, alpha: 0.9 });
  }
  for (const p of projectiles.list) {
    const col = hexToRgb(p.spell.color);
    out.push({ x: p.x, y: p.y, radius: p.spell.lightRad || 70, r: col[0], g: col[1], b: col[2], alpha: 0.95 });
  }
  for (const rb of rigidBodies.bodies) {
    if (rb.burning) {
      out.push({ x: rb.x, y: rb.y, radius: rb.radius + 54, r: 255, g: 145, b: 48, alpha: 0.8 });
    }
  }
  if (boss && boss.alive && Math.abs(boss.x - (camX + VIEW_W * 0.5)) < VIEW_W) {
    out.push({ x: boss.x, y: boss.y, radius: 118, r: boss.bossPhase === 3 ? 255 : 255, g: boss.bossPhase === 3 ? 80 : 155, b: 48, alpha: 0.9 });
  }
  return out;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// --- Main Update & Render Loop ---
function stepFrame(dt) {
  const wp = screenToWorld(mouseScreenX, mouseScreenY);
  mouseWorldX = wp.x;
  mouseWorldY = wp.y;

  if (runningState === 'title') {
    world.step();
    rigidBodies.step(world, dt, null);
    // Keep campfire crackling nicely on title diorama
    if (world.tick % 10 === 0) world.paintCircle(68, player.y - 1, 2, MAT.FIRE, true);
    camX = 10;
    camY = Math.max(0, player.y - VIEW_H * 0.6);
    return;
  }

  if (runningState === 'editor' || runningState === 'over' || runningState === 'win') {
    return;
  }

  if (runningState === 'sandbox') {
    if (mouseDown) {
      if (sandboxState.tool === 'mat') {
        const px = mouseWorldX, py = mouseWorldY;
        if (sandboxState.lastPaintX !== null) {
          world.paintLine(sandboxState.lastPaintX, sandboxState.lastPaintY, px, py, sandboxState.brushSize, sandboxState.mat, false, 1.0);
        } else {
          world.paintCircle(px, py, sandboxState.brushSize, sandboxState.mat, false, 1.0, true);
        }
        if (sandboxState.mat === MAT.EMPTY) {
          world.markStructuralDirty(px - sandboxState.brushSize - 24, py - sandboxState.brushSize - 24, px + sandboxState.brushSize + 24, py + sandboxState.brushSize + 24);
        }
        sandboxState.lastPaintX = px;
        sandboxState.lastPaintY = py;
      } else if (sandboxState.tool === 'wand' && player) {
        player.x = sandboxState.bounds.x0 + 40;
        player.y = sandboxState.bounds.cy;
        player.aimX = mouseWorldX;
        player.aimY = mouseWorldY;
        player.getWand().mana = player.getWand().maxMana;
        player.tryCast(projectiles);
      }
    }
    if (!sandboxState.paused) {
      world.step();
      rigidBodies.step(world, dt, enemies);
      projectiles.step(world, rigidBodies, enemies, dt);
      for (const e of enemies) {
        if (e.alive) {
          e.updateMaterials(world, dt);
          e.moveWithTerrain(world, rigidBodies, dt);
          e.hurtFlash = Math.max(0, e.hurtFlash - dt);
        }
      }
    }
    lighting.step(dt);
    return;
  }

  if (runningState === 'demo_chain') {
    demoState.timer += dt;
    // Scene 5 fires showcase wand combos mid-scene (timer-driven, zero leaked setTimeouts!)
    if (demoState.sceneIdx === 4) {
      const b = demoState.bounds;
      if (!demoState.firedVolley1 && demoState.timer > 0.2) {
        demoState.firedVolley1 = true;
        const w1 = createStarterWands()[0];
        projectiles.castNode(w1.getCompiled()[0], b.x0 + 44, b.cy - 22, 0.22, true, null);
      }
      if (!demoState.firedVolley2 && demoState.timer > 1.05) {
        demoState.firedVolley2 = true;
        const w2 = createStarterWands()[1];
        projectiles.castNode(w2.getCompiled()[0], b.x0 + 44, b.cy - 34, 0.08, true, null);
      }
    }
    world.step();
    rigidBodies.step(world, dt, enemies);
    projectiles.step(world, rigidBodies, enemies, dt);
    for (const e of enemies) {
      if (e.alive) {
        e.updateMaterials(world, dt);
        e.moveWithTerrain(world, rigidBodies, dt);
        e.hurtFlash = Math.max(0, e.hurtFlash - dt);
      }
    }
    lighting.step(dt);
    if (demoState.timer >= 6.8) {
      if (demoState.sceneIdx < DEMO_SCENES.length - 1) startDemoScene(demoState.sceneIdx + 1);
      else startDemoBot();
    }
    return;
  }

  // Active Dungeon Play OR Demo Bot Play
  const input = runningState === 'demo_bot'
    ? computeBotInput(player, enemies, world, dt)
    : {
        moveX: (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0),
        jump: !!(keys['Space'] || keys['KeyW'] || keys['ArrowUp']),
        jumpPressed: jumpJustPressed,
        fire: mouseDown,
      };
  jumpJustPressed = false;
  if (runningState === 'play') {
    player.aimX = mouseWorldX;
    player.aimY = mouseWorldY;
  }

  world.step();
  const allEnts = [player, ...enemies];
  rigidBodies.step(world, dt, allEnts);
  projectiles.step(world, rigidBodies, allEnts, dt);
  player.updatePlayer(input, world, rigidBodies, projectiles, dt);

  for (const e of enemies) {
    if (!e.alive) continue;
    if (Math.abs(e.x - player.x) < 420 || e.kind === 'boss') {
      e.updateAI(player, world, rigidBodies, projectiles, dt);
    }
  }

  // Collect pickups
  for (const pk of pickups) {
    if (pk.taken || pk.y < 0) continue;
    if (Math.hypot(player.x - pk.x, player.y - pk.y) < 16) {
      pk.taken = true;
      audio.playPickup();
      if (pk.kind === 'spell') {
        player.inventorySpells.push(pk.spellId);
        floaters.push({ x: pk.x, y: pk.y - 8, txt: `주문: ${SPELLS[pk.spellId].name}`, color: '#ffe169', life: 1.8 });
      } else {
        player.hp = Math.min(player.maxHp, player.hp + pk.amount);
        floaters.push({ x: pk.x, y: pk.y - 8, txt: `+${pk.amount} HP`, color: '#ff7084', life: 1.1 });
      }
    }
  }

  // Update floating text
  let fw = 0;
  for (let i = 0; i < floaters.length; i++) {
    const f = floaters[i];
    f.y -= 18 * dt;
    f.life -= dt;
    if (f.life > 0) floaters[fw++] = f;
  }
  floaters.length = fw;

  // Smooth camera tracking
  const lookAheadX = runningState === 'play' ? (mouseWorldX - player.x) * 0.14 : 45;
  const tgtCamX = Math.max(0, Math.min(world.w - VIEW_W, player.x + lookAheadX - VIEW_W * 0.45));
  const tgtCamY = Math.max(0, Math.min(world.h - VIEW_H, player.y - VIEW_H * 0.54));
  camX += (tgtCamX - camX) * Math.min(1, 6.5 * dt);
  camY += (tgtCamY - camY) * Math.min(1, 6.5 * dt);
  shake *= Math.pow(0.01, dt);
  lighting.step(dt);
}

function renderFrame() {
  const sx = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
  const sy = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
  const rx = Math.round(camX + sx);
  const ry = Math.round(camY + sy);

  // 1. Background cavern parallax
  drawBackground();

  // 2. Blit crisp simulated world pixels
  world.renderToBuffer(worldBuf32, rx, ry, VIEW_W, VIEW_H);
  worldCtx.putImageData(worldImg, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(worldCanvas, 0, 0);

  // 3. Pickups & Entities & Rigid Bodies
  drawPickups();
  rigidBodies.render(ctx, rx, ry, VIEW_W, VIEW_H);
  for (const e of enemies) {
    if (e.alive && e.x > rx - 48 && e.x < rx + VIEW_W + 48) {
      renderEntity(ctx, e, rx, ry);
    }
  }
  if (player && runningState !== 'sandbox' && runningState !== 'demo_chain') {
    renderEntity(ctx, player, rx, ry);
  }
  projectiles.render(ctx, rx, ry);

  // 4. Raycasted terrain-occluding dynamic lighting!
  const biome = runningState === 'sandbox' ? { ambient: [165, 165, 178] }
    : runningState === 'demo_chain' ? { ambient: [130, 128, 145] }
    : getBiomeAt(camX + VIEW_W * 0.5);
  lighting.render(ctx, world, rx, ry, VIEW_W, VIEW_H, biome.ambient, collectDynamicLights());

  // 5. Crisp floating damage numbers (unlit so always legible!)
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.fillStyle = '#000';
    ctx.fillText(f.txt, f.x - rx + 0.5, f.y - ry + 0.5);
    ctx.fillStyle = f.color;
    ctx.fillText(f.txt, f.x - rx, f.y - ry);
  }

  // 6. Sandbox brush preview ring
  if (runningState === 'sandbox' && sandboxState.tool === 'mat') {
    const bx = mouseWorldX - rx;
    const by = mouseWorldY - ry;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,240,180,0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx, by, sandboxState.brushSize, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Update HUD & minimap periodically
  if ((runningState === 'play' || runningState === 'demo_bot') && player && frameCount % 3 === 0) {
    renderHud(player, boss, world, rigidBodies.bodies.length, fps);
    if (frameCount % 12 === 0) renderMinimap(world, player, boss, enemies);
  } else if (runningState === 'sandbox' && frameCount % 6 === 0) {
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(VIEW_W - 142, 4, 138, 12);
    ctx.fillStyle = '#efe9dc';
    ctx.fillText(`${fps} FPS · 청크 ${world.activeChunksLast}/${world.chunkCount} · ${world.lastStepMs.toFixed(1)}ms`, VIEW_W - 7, 12);
  }
}

function loop(now) {
  const rawDt = Math.min(0.05, (now - lastFrameAt) / 1000);
  lastFrameAt = now;
  frameCount++;
  if (now - lastFpsAt >= 500) {
    fps = Math.round((frameCount * 1000) / (now - lastFpsAt));
    frameCount = 0;
    lastFpsAt = now;
  }

  simAccum += rawDt;
  const fixedDt = 1 / 60;
  let steps = 0;
  while (simAccum >= fixedDt && steps < 2) {
    stepFrame(fixedDt);
    simAccum -= fixedDt;
    steps++;
  }
  renderFrame();
  requestAnimationFrame(loop);
}

// --- Boot Mode Router ---
if (MODE === 'verify') {
  mountVerifyScreen(document.getElementById('verify-screen'));
} else if (MODE === 'sandbox') {
  initSandbox();
  requestAnimationFrame(loop);
} else if (MODE === 'demo') {
  document.getElementById('title-overlay').classList.add('hidden');
  startDemoScene(0);
  requestAnimationFrame(loop);
} else {
  // Default title screen with live simulated dungeon diorama behind overlay!
  initDungeonRun();
  runningState = 'title';
  requestAnimationFrame(loop);
}
