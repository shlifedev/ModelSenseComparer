// Main entry point: URL params (?scene=1..8, ?demo=1, ?verify=1), simulation loop,
// mouse orbit/pan/zoom/grab/throw/shoot interactions, keyboard shortcuts, and audio hooks.

import { SoundEngine } from './audio/sound.js';
import { PhysicsWorld } from './physics/world.js';
import { makeSphere } from './physics/shapes.js';
import { OrbitCamera } from './render/camera.js';
import { createGL } from './render/gl.js';
import { SceneRenderer } from './render/renderer.js';
import { SCENES } from './scenes/registry.js';
import { buildUI } from './ui/app_ui.js';
import { runFullVerification } from './verify/verifier.js';

const params = new URLSearchParams(window.location.search);
const paramScene = parseInt(params.get('scene') || '1', 10);
const isDemo = params.get('demo') === '1';
const isVerify = params.get('verify') === '1';

const canvas = document.getElementById('canvas');
const gl = createGL(canvas);
const renderer = new SceneRenderer(gl);
const camera = new OrbitCamera();
const sound = new SoundEngine();

let currentSceneId = (paramScene >= 1 && paramScene <= SCENES.length) ? paramScene : 1;
let world = new PhysicsWorld();
let scene = null;
let paused = false;
let slowMo = false;
let mode = 'grab'; // 'grab' | 'shoot'
let demoTimer = 0;
let demoActionFired = false;
let accumulator = 0;
let lastTime = performance.now();
let lastHudUpdate = 0;

const debug = {
  contacts: false,
  normals: true,
  sleep: false,
  joints: false,
};

// Mouse drag / grab state
let dragState = null; // { kind: 'orbit'|'pan'|'grab', ... }
const cannonShape = makeSphere(0.45);

const ui = buildUI({
  onSelectScene: (id) => loadScene(id),
  onAction: () => triggerSceneAction(),
  onTogglePause: () => { paused = !paused; ui.setPaused(paused); },
  onStepOnce: () => { paused = true; ui.setPaused(true); stepWorldOnce(); },
  onToggleSlow: () => { slowMo = !slowMo; ui.setSlow(slowMo); },
  onReset: () => loadScene(currentSceneId),
  onSetMode: (m) => {
    mode = m;
    ui.setMode(m);
    canvas.classList.toggle('shoot', m === 'shoot');
  },
  onToggleDebug: (key) => {
    if (key === 'contacts') {
      debug.contacts = !debug.contacts;
      debug.normals = debug.contacts;
    } else if (key === 'sleep') {
      debug.sleep = !debug.sleep;
    } else if (key === 'joints') {
      debug.joints = !debug.joints;
    }
    ui.setDebug(debug);
  },
  onToggleSound: () => {
    sound.unlock();
    sound.setEnabled(!sound.enabled);
    ui.setSound(sound.enabled);
  },
  onRunVerify: () => startVerification(),
});

function loadScene(id) {
  currentSceneId = id;
  demoTimer = 0;
  demoActionFired = false;
  accumulator = 0;
  dragState = null;
  world = new PhysicsWorld();
  const meta = SCENES.find((s) => s.id === id) || SCENES[0];
  scene = meta.build(world);
  camera.setFromPose(scene.camera.pos, scene.camera.target, scene.camera.fov);
  renderer.onSceneChanged(scene);
  ui.setScene(scene);
  ui.setDebug(debug);
  ui.setPaused(paused);
  // Show joints automatically on Suspension Bridge (4) & Ragdoll (5) for instant clarity? Keep clean by default.
  debug.joints = (id === 4);
  ui.setDebug(debug);
}

function triggerSceneAction() {
  sound.unlock();
  if (!scene || !scene.triggerAction) return;
  const fwd = {
    x: camera.target.x - camera.pos.x,
    y: camera.target.y - camera.pos.y,
    z: camera.target.z - camera.pos.z,
  };
  const res = scene.triggerAction(camera.pos, fwd);
  if (scene.id === 1 && res && res.fired) sound.playCannon();
}

function shootProjectileFromClick(ndcX, ndcY) {
  sound.unlock();
  const ray = camera.getRay(ndcX, ndcY);
  const speed = 28;
  world.wakeAll();
  world.addBody(cannonShape, {
    pos: { x: ray.origin.x + ray.dir.x * 1.2, y: ray.origin.y + ray.dir.y * 1.2, z: ray.origin.z + ray.dir.z * 1.2 },
    vel: { x: ray.dir.x * speed, y: ray.dir.y * speed + 1.0, z: ray.dir.z * speed },
    mass: 16,
    friction: 0.45,
    restitution: 0.25,
    ccd: true,
    color: [0.20, 0.24, 0.30, 1.0],
    material: 'metal',
    roughness: 0.22,
    metalness: 0.90,
  });
  sound.playCannon();
}

function stepWorldOnce() {
  // Apply mouse spring-damper grab force smoothly before stepping!
  if (dragState && dragState.kind === 'grab') {
    const b = dragState.body;
    b.wake();
    const wp = b.localToWorld({ x: 0, y: 0, z: 0 }, dragState.localAnchor);
    const tgt = dragState.target;
    const dx = tgt.x - wp.x, dy = tgt.y - wp.y, dz = tgt.z - wp.z;
    const dist = Math.hypot(dx, dy, dz);
    const maxPull = scene.id === 2 ? 12 : 45; // gentler spring on Jenga so pieces slide cleanly!
    const k = Math.min(maxPull, (b.mass * 38) / Math.max(1, dist * 0.2));
    const fx = dx * k - b.vel.x * b.mass * 6.5;
    const fy = dy * k - b.vel.y * b.mass * 6.5;
    const fz = dz * k - b.vel.z * b.mass * 6.5;
    b.force.x += fx; b.force.y += fy; b.force.z += fz;
    const rx = wp.x - b.pos.x, ry = wp.y - b.pos.y, rz = wp.z - b.pos.z;
    b.torque.x += (ry * fz - rz * fy) * 0.35;
    b.torque.y += (rz * fx - rx * fz) * 0.35;
    b.torque.z += (rx * fy - ry * fx) * 0.35;
  }

  world.impactEvents.length = 0;
  world.step();

  // Trigger procedural impact audio (cap 1-2 per frame so it sounds crisp & natural)
  if (sound.enabled && world.impactEvents.length > 0) {
    let best = world.impactEvents[0];
    for (let i = 1; i < world.impactEvents.length; i++) {
      if (world.impactEvents[i].impulse > best.impulse) best = world.impactEvents[i];
    }
    sound.playImpact(best);
  }
}

function getSceneMetric() {
  if (!scene) return '';
  if (scene.id === 1 && scene.topBox && scene.topStartPos) {
    const d = Math.hypot(scene.topBox.pos.x - scene.topStartPos.x, scene.topBox.pos.z - scene.topStartPos.z);
    return `꼭대기 이동: ${(d * 100).toFixed(3)} cm`;
  }
  if (scene.id === 2) {
    return `젠가 잔여 조각: ${scene.blocks.length}개`;
  }
  if (scene.id === 3 && scene.dominoes) {
    let fallen = 0;
    for (let i = 0; i < scene.dominoes.length; i++) {
      if (scene.dominoes[i].rotMat[4] < 0.72) fallen++;
    }
    return `쓰러진 도미노: ${fallen} / 200`;
  }
  if (scene.id === 4 && scene.getMaxJointSep) {
    const s = scene.getMaxJointSep();
    return `관절 최대 벌어짐: ${(s * 1000).toFixed(3)} mm`;
  }
  if (scene.id === 5) {
    let maxK = -10, minE = 10;
    for (const k of scene.kneeJoints) maxK = Math.max(maxK, k.getAngle());
    for (const e of scene.elbowJoints) minE = Math.min(minE, e.getAngle());
    return `무릎 최대 ${(maxK * 57.3).toFixed(1)}° · 팔꿈치 최소 ${(minE * 57.3).toFixed(1)}°`;
  }
  if (scene.id === 6 && scene.getTunneledCount) {
    return `관통: ${scene.getTunneledCount()} / ${scene.getFiredCount()}발`;
  }
  if (scene.id === 7 && scene.handle) {
    const w = scene.handle.angVel;
    return `|ω| = ${Math.hypot(w.x, w.y, w.z).toFixed(2)} rad/s`;
  }
  if (scene.id === 8 && scene.items) {
    return `혼합 강체: ${scene.items.length.toLocaleString()}개`;
  }
  return '';
}

function getNDC(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * 2 - 1,
    y: -(((e.clientY - r.top) / r.height) * 2 - 1),
  };
}

// Mouse bindings
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  canvas.setPointerCapture(e.pointerId);
  const ndc = getNDC(e);

  if (e.button === 2 || e.shiftKey || e.button === 1) {
    dragState = { kind: 'pan', lastX: e.clientX, lastY: e.clientY };
    return;
  }
  if (mode === 'shoot') {
    shootProjectileFromClick(ndc.x, ndc.y);
    return;
  }

  // Try picking a dynamic body first
  const ray = camera.getRay(ndc.x, ndc.y);
  const hit = world.raycast(ray.origin, ray.dir, 140, true);
  if (hit) {
    const body = hit.body;
    body.wake();
    const localAnchor = body.worldDirToLocal(
      { x: 0, y: 0, z: 0 },
      { x: hit.point.x - body.pos.x, y: hit.point.y - body.pos.y, z: hit.point.z - body.pos.z },
    );
    // Plane normal facing camera
    const pnX = camera.pos.x - hit.point.x;
    const pnY = camera.pos.y - hit.point.y;
    const pnZ = camera.pos.z - hit.point.z;
    const pnl = Math.hypot(pnX, pnY, pnZ) || 1;
    dragState = {
      kind: 'grab',
      body,
      localAnchor,
      target: { ...hit.point },
      planePt: { ...hit.point },
      planeN: { x: pnX / pnl, y: pnY / pnl, z: pnZ / pnl },
    };
    canvas.classList.add('grabbing');
  } else {
    dragState = { kind: 'orbit', lastX: e.clientX, lastY: e.clientY };
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragState) return;
  if (dragState.kind === 'orbit') {
    camera.orbit((e.clientX - dragState.lastX) * 0.0065, (e.clientY - dragState.lastY) * 0.0055);
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
  } else if (dragState.kind === 'pan') {
    camera.pan(e.clientX - dragState.lastX, e.clientY - dragState.lastY);
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
  } else if (dragState.kind === 'grab') {
    const ndc = getNDC(e);
    const ray = camera.getRay(ndc.x, ndc.y);
    const n = dragState.planeN;
    const denom = ray.dir.x * n.x + ray.dir.y * n.y + ray.dir.z * n.z;
    if (Math.abs(denom) > 1e-5) {
      const t = (
        (dragState.planePt.x - ray.origin.x) * n.x +
        (dragState.planePt.y - ray.origin.y) * n.y +
        (dragState.planePt.z - ray.origin.z) * n.z
      ) / denom;
      if (t > 0.2 && t < 150) {
        dragState.target.x = ray.origin.x + ray.dir.x * t;
        dragState.target.y = ray.origin.y + ray.dir.y * t;
        dragState.target.z = ray.origin.z + ray.dir.z * t;
      }
    }
  }
});

const endDrag = () => {
  dragState = null;
  canvas.classList.remove('grabbing');
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  camera.zoom(e.deltaY > 0 ? 1.09 : 0.91);
}, { passive: false });

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    paused = !paused;
    ui.setPaused(paused);
  } else if (e.key === 'n' || e.key === 'N') {
    paused = true;
    ui.setPaused(true);
    stepWorldOnce();
  } else if (e.key === 'r' || e.key === 'R') {
    loadScene(currentSceneId);
  } else if (e.key === 'f' || e.key === 'F') {
    shootProjectileFromClick(0, 0);
  } else if (e.key >= '1' && e.key <= '8') {
    loadScene(parseInt(e.key, 10));
  }
});

let verifyRunning = false;
async function startVerification() {
  if (verifyRunning) return;
  verifyRunning = true;
  const wasPaused = paused;
  paused = true;
  ui.setPaused(true);
  ui.showVerifyModal(true);
  ui.setVerifyProgress('9개 자동 검증 항목을 실제로 시뮬레이션하는 중…');
  try {
    const result = await runFullVerification((msg) => ui.setVerifyProgress(msg));
    ui.renderVerifyResults(result);
  } catch (err) {
    ui.setVerifyProgress(`검증 오류: ${err.message}`);
  } finally {
    verifyRunning = false;
    paused = wasPaused;
    ui.setPaused(paused);
  }
}

// Initial boot
loadScene(currentSceneId);
if (isVerify) {
  setTimeout(() => startVerification(), 120);
}

function frame(now) {
  const realDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (!paused && !verifyRunning) {
    const timeScale = slowMo ? 0.25 : 1.0;
    accumulator += realDt * timeScale;
    const stepDt = world.fixedDt;
    let sub = 0;
    const maxSub = scene && scene.id === 8 ? 1 : 3;
    while (accumulator >= stepDt && sub < maxSub) {
      stepWorldOnce();
      accumulator -= stepDt;
      sub++;
    }
    if (accumulator > stepDt * 3) accumulator = 0;

    if (isDemo) {
      const meta = SCENES.find((s) => s.id === currentSceneId) || SCENES[0];
      demoTimer += realDt;
      // Trigger dramatic mid-scene demo action on Tower / Jenga / Bridge
      if (!demoActionFired && demoTimer > meta.demoSeconds * 0.45 && (currentSceneId === 1 || currentSceneId === 2)) {
        demoActionFired = true;
        triggerSceneAction();
      }
      ui.setDemoProgress(true, demoTimer / meta.demoSeconds);
      if (demoTimer >= meta.demoSeconds) {
        loadScene((currentSceneId % SCENES.length) + 1);
      }
    }
  }

  let grabLine = null;
  if (dragState && dragState.kind === 'grab') {
    const wp = dragState.body.localToWorld({ x: 0, y: 0, z: 0 }, dragState.localAnchor);
    grabLine = { a: wp, b: dragState.target };
  }

  renderer.render(world, scene, camera, {
    showContacts: debug.contacts,
    showNormals: debug.normals,
    showSleep: debug.sleep,
    showJoints: debug.joints,
    grabLine,
  });

  if (now - lastHudUpdate > 100) {
    lastHudUpdate = now;
    ui.updateStats(world, getSceneMetric());
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
