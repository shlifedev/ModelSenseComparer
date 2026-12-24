// Grapple City — Main Entry & Game Loop
import * as THREE from 'three';
import { generateCity, getDistrictAt } from './cityData.js';
import {
  FIXED_DT,
  STATE,
  createPlayerState,
  resetPlayer,
  stepPhysics,
  findGrappleTarget,
} from './physics.js';
import { buildCityScene } from './cityRenderer.js';
import { createCharacterRig, createFXPool } from './character.js';
import { createAudioEngine } from './audio.js';
import { createDemoBot } from './bot.js';
import { createHUD } from './hud.js';
import { runVerificationSuite } from './verify.js';
import { clamp, damp, lerp } from './rng.js';

const params = new URLSearchParams(window.location.search);
const SEED = Number(params.get('seed')) || 20261224;
const IS_DEMO = params.get('demo') === '1';
const IS_VERIFY = params.get('verify') === '1';

// 1. Build pure city data & spatial hash
const city = generateCity(SEED);

// 2. Renderer, Scene, Camera, Lighting
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.body.style.margin = '0';
document.body.style.overflow = 'hidden';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#c8d8e6');
scene.fog = new THREE.FogExp2('#d8d6d0', 0.00052);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.25, 4200);

// Sunlit late-afternoon golden-hour urban lighting
const hemi = new THREE.HemisphereLight('#a8d0f5', '#6e645b', 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe4bc', 1.85);
sun.position.set(-450, 360, 820);
scene.add(sun);
const rim = new THREE.DirectionalLight('#7db6e8', 0.55);
rim.position.set(500, 180, -600);
scene.add(rim);

const cityScene = buildCityScene(city);
scene.add(cityScene.group);

const player = createPlayerState(city.spawn);
const charRig = createCharacterRig(false);
scene.add(charRig.root);

const ghostRig = createCharacterRig(true);
ghostRig.setVisible(false);
scene.add(ghostRig.root);

const fx = createFXPool(scene);
const audio = createAudioEngine();
const bot = createDemoBot();

// 3. Time Attack + PB Ghost storage (safe fallback when localStorage blocked on file://)
const memStore = new Map();
function savePB(courseId, time, samples) {
  const key = `grapplecity_pb_${city.seed}_${courseId}`;
  const payload = JSON.stringify({ time, samples });
  memStore.set(key, payload);
  try { localStorage.setItem(key, payload); } catch { /* ignore */ }
}
function loadPB(courseId) {
  const key = `grapplecity_pb_${city.seed}_${courseId}`;
  try {
    const raw = localStorage.getItem(key) || memStore.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    const raw = memStore.get(key);
    return raw ? JSON.parse(raw) : null;
  }
}

let activeCourseId = null;
let courseState = null; // { course, gateIdx, elapsed, finished, pbTime, pbSamples, recSamples, recTimer }

function startCourse(courseId) {
  activeCourseId = courseId;
  hud.hideCourseFinish();
  hud.setActiveModeBtn(courseId);
  if (courseId === null) {
    courseState = null;
    cityScene.setCourseGates(null, 0);
    ghostRig.setVisible(false);
    resetPlayer(player, city.spawn);
    camYaw = city.spawn.yaw;
    camPitch = -0.06;
    charRig.resetScarf();
    return;
  }
  const course = city.courses[courseId];
  if (!course) return;
  const pb = loadPB(courseId);
  courseState = {
    course,
    gateIdx: 0,
    elapsed: 0,
    finished: false,
    pbTime: pb ? pb.time : null,
    pbSamples: pb ? pb.samples : null,
    recSamples: [],
    recTimer: 0,
  };
  cityScene.setCourseGates(course, 0);
  ghostRig.setVisible(Boolean(pb && pb.samples && pb.samples.length > 1));
  ghostRig.resetScarf();
  resetPlayer(player, course.start);
  camYaw = course.start.yaw;
  camPitch = -0.08;
  charRig.resetScarf();
}

// 4. Input state (Keyboard + Mouse + Gamepad API)
let started = IS_DEMO || IS_VERIFY;
let camYaw = city.spawn.yaw;
let camPitch = -0.06;
let smoothFov = 68;
let smoothCamDist = 7.4;
let smoothCamRoll = 0;
let camCurrentDist = 7.4;
let camPos = new THREE.Vector3(player.x, player.y + 4, player.z - 8);
let camLookAt = new THREE.Vector3(player.x, player.y + 1, player.z);
let lastTarget = null;
let dragging = false;
let lastMouseX = 0, lastMouseY = 0;

const keys = new Set();
let mouseGrapple = false;
let mouseDive = false;
let queuedGrapple = false;
let queuedJump = false;
let queuedDash = false;
let gpPrevGrapple = false;
let gpPrevJump = false;
let gpPrevDash = false;
let gpPrevReset = false;

const hud = createHUD({
  onPlay() {
    started = true;
    hud.hideTitle();
    audio.init();
    try { renderer.domElement.requestPointerLock(); } catch { /* ignore */ }
  },
  onToggleMute() {
    audio.init();
    const next = !audio.isMuted();
    audio.setMuted(next);
    return next;
  },
  onRetry() {
    startCourse(activeCourseId);
    try { renderer.domElement.requestPointerLock(); } catch { /* ignore */ }
  },
  onSelectMode(courseId) {
    started = true;
    hud.hideTitle();
    audio.init();
    startCourse(courseId);
  },
});

if (IS_DEMO || IS_VERIFY) {
  hud.hideTitle();
  if (IS_DEMO) hud.showDemoBadge(true);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'F3') {
    e.preventDefault();
    hud.toggleF3();
    return;
  }
  if (!started) return;
  audio.init();
  if (e.code === 'Space') {
    e.preventDefault();
    if (!keys.has('Space')) queuedJump = true;
  }
  if (e.code === 'KeyE' && !keys.has('KeyE')) queuedGrapple = true;
  if ((e.code === 'KeyQ' || e.code === 'KeyF') && !keys.has(e.code)) queuedDash = true;
  if (e.code === 'KeyR') startCourse(activeCourseId);
  if (e.code === 'Digit1') startCourse(0);
  if (e.code === 'Digit2') startCourse(1);
  if (e.code === 'Digit3') startCourse(2);
  if (e.code === 'Digit0' || e.code === 'Backquote') startCourse(null);
  keys.add(e.code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
renderer.domElement.addEventListener('mousedown', (e) => {
  if (!started || IS_DEMO || IS_VERIFY) return;
  audio.init();
  if (document.pointerLockElement !== renderer.domElement && e.button === 0) {
    try { renderer.domElement.requestPointerLock(); } catch { /* ignore */ }
  }
  if (e.button === 0) {
    mouseGrapple = true;
    queuedGrapple = true;
    dragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  } else if (e.button === 2) {
    mouseDive = true;
  }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) { mouseGrapple = false; dragging = false; }
  if (e.button === 2) { mouseDive = false; }
});
window.addEventListener('mousemove', (e) => {
  if (!started || IS_DEMO || IS_VERIFY) return;
  const sens = 0.0024;
  if (document.pointerLockElement === renderer.domElement) {
    camYaw -= e.movementX * sens;
    camPitch = clamp(camPitch - e.movementY * sens, -1.18, 1.18);
  } else if (dragging) {
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    camYaw -= dx * sens * 1.4;
    camPitch = clamp(camPitch - dy * sens * 1.4, -1.18, 1.18);
  }
});

function pollGamepad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && Array.from(pads).find((g) => g && g.connected);
  if (!gp) return null;
  const dz = (v) => (Math.abs(v) < 0.14 ? 0 : v);
  const lx = dz(gp.axes[0] || 0);
  const ly = dz(gp.axes[1] || 0);
  const rx = dz(gp.axes[2] || 0);
  const ry = dz(gp.axes[3] || 0);
  camYaw -= rx * 2.4 * dt;
  camPitch = clamp(camPitch - ry * 1.8 * dt, -1.18, 1.18);

  const gGrapple = (gp.buttons[7] && gp.buttons[7].pressed) || (gp.buttons[5] && gp.buttons[5].pressed);
  const gReel = (gp.buttons[6] && gp.buttons[6].pressed) || (gp.buttons[4] && gp.buttons[4].pressed);
  const gJump = Boolean(gp.buttons[0] && gp.buttons[0].pressed);
  const gDive = Boolean(gp.buttons[1] && gp.buttons[1].pressed);
  const gDash = Boolean(gp.buttons[2] && gp.buttons[2].pressed);
  const gReset = Boolean(gp.buttons[3] && gp.buttons[3].pressed);

  if (gGrapple && !gpPrevGrapple) queuedGrapple = true;
  if (gJump && !gpPrevJump) queuedJump = true;
  if (gDash && !gpPrevDash) queuedDash = true;
  if (gReset && !gpPrevReset) startCourse(activeCourseId);

  gpPrevGrapple = gGrapple;
  gpPrevJump = gJump;
  gpPrevDash = gDash;
  gpPrevReset = gReset;

  return { lx, ly, gGrapple, gReel, gDive };
}

function buildHumanInput(dt) {
  const gp = pollGamepad(dt);
  // Keyboard arrow fallback for camera turn
  if (keys.has('ArrowLeft')) camYaw += 1.9 * dt;
  if (keys.has('ArrowRight')) camYaw -= 1.9 * dt;
  if (keys.has('ArrowUp')) camPitch = clamp(camPitch + 1.3 * dt, -1.18, 1.18);
  if (keys.has('ArrowDown')) camPitch = clamp(camPitch - 1.3 * dt, -1.18, 1.18);

  let f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  let r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  if (gp) {
    if (Math.abs(gp.ly) > 0) f -= gp.ly;
    if (Math.abs(gp.lx) > 0) r += gp.lx;
  }

  // Right-handed basis: fwd = (sin(y), 0, cos(y)), right = fwd x up = (-cos(y), 0, sin(y))
  const sy = Math.sin(camYaw);
  const cy = Math.cos(camYaw);
  const cp = Math.cos(camPitch);
  const fwdX = sy, fwdZ = cy;
  const rightX = -cy, rightZ = sy;

  let moveX = fwdX * f + rightX * r;
  let moveZ = fwdZ * f + rightZ * r;
  const ml = Math.hypot(moveX, moveZ);
  if (ml > 1) { moveX /= ml; moveZ /= ml; }

  const grappleHeld = mouseGrapple || keys.has('KeyE') || Boolean(gp && gp.gGrapple);
  const reelHeld = keys.has('ShiftLeft') || keys.has('ShiftRight') || Boolean(gp && gp.gReel);
  const diveHeld = mouseDive || keys.has('KeyC') || keys.has('ControlLeft') || Boolean(gp && gp.gDive);

  const inp = {
    moveX,
    moveZ,
    aimX: sy * cp,
    aimY: Math.sin(camPitch),
    aimZ: cy * cp,
    grappleHeld,
    grappleJustPressed: queuedGrapple,
    reelHeld,
    jumpJustPressed: queuedJump,
    diveHeld,
    dashJustPressed: queuedDash,
  };
  queuedGrapple = false;
  queuedJump = false;
  queuedDash = false;
  return inp;
}

// 5. Dynamic Anti-Nausea Building-Collision-Free Chase Camera
const _projVec = new THREE.Vector3();
function updateCamera(dt) {
  if (!started && !IS_DEMO && !IS_VERIFY) {
    // Graceful centered hero vista straight down the sunlit Financial Canyon toward the harbor!
    const t = performance.now() * 0.00022;
    const ox = 46 + Math.sin(t) * 5.5;
    const oz = -230 + Math.cos(t * 0.8) * 18;
    const oy = 96 + Math.sin(t * 1.3) * 5;
    camera.position.set(ox, oy, oz);
    camera.lookAt(46, 54, 180);
    camera.fov = 66;
    camera.updateProjectionMatrix();
    return;
  }

  const speed = Math.hypot(player.vx, player.vy, player.vz);
  const targetFov = clamp(68 + (speed - 12) * 0.42, 68, 91);
  smoothFov = damp(smoothFov, targetFov, 4.2, dt);

  let targetDist = clamp(6.9 + (speed - 14) * 0.055, 6.6, 10.2);
  if (player.state === STATE.WALLRUN) targetDist = 5.9;
  if (player.state === STATE.DIVE) targetDist = 8.4;
  smoothCamDist = damp(smoothCamDist, targetDist, 5.0, dt);

  // Subtle capped Dutch roll (<= 6 degrees!) driven by lateral accel / wall run
  const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
  const rightX = -cy, rightZ = sy;
  const latAcc = clamp(player.ax * rightX + player.az * rightZ, -30, 30);
  let targetRoll = clamp(-latAcc * 0.0028, -0.095, 0.095);
  if (player.state === STATE.WALLRUN) {
    targetRoll = clamp((player.wallSide || 1) * 0.085, -0.095, 0.095);
  }
  smoothCamRoll = damp(smoothCamRoll, targetRoll, 6.0, dt);

  // Camera pivot slightly above player's shoulders
  const pivX = player.x;
  const pivY = player.y + 1.15 - player.landingSquash * 0.25;
  const pivZ = player.z;

  const cp = Math.cos(camPitch);
  const dirX = -Math.sin(camYaw) * cp;
  const dirY = -Math.sin(camPitch) + 0.16;
  const dirZ = -Math.cos(camYaw) * cp;
  const dLen = Math.hypot(dirX, dirY, dirZ) || 1;
  const ndx = dirX / dLen, ndy = dirY / dLen, ndz = dirZ / dLen;

  // Building occlusion raycast: pull camera immediately ahead of any wall!
  let allowedDist = smoothCamDist;
  const hit = city.raycast(pivX, pivY, pivZ, ndx, ndy, ndz, smoothCamDist + 0.8, -1, 0.1);
  if (hit) {
    allowedDist = Math.max(1.2, hit.t - 0.72);
  }
  // Ground floor clearance
  if (ndy < -0.01) {
    const tGround = (1.3 - pivY) / ndy;
    if (tGround > 0 && tGround < allowedDist) allowedDist = Math.max(1.2, tGround);
  }
  // Pull inward instantaneously if blocked; ease smoothly outward when clear!
  if (allowedDist < camCurrentDist) camCurrentDist = allowedDist;
  else camCurrentDist = damp(camCurrentDist, allowedDist, 8.5, dt);

  const desX = pivX + ndx * camCurrentDist;
  const desY = Math.max(1.3, pivY + ndy * camCurrentDist);
  const desZ = pivZ + ndz * camCurrentDist;

  // Extra safety check: if camera somehow sits strictly inside a box, pull straight to pivot
  if (city.pointInsideAnyAABB(desX, desY, desZ, 0)) {
    camPos.set(pivX + ndx * 1.0, Math.max(1.3, pivY + ndy * 1.0), pivZ + ndz * 1.0);
  } else {
    const follow = IS_DEMO ? 12 : 24;
    camPos.x = damp(camPos.x, desX, follow, dt);
    camPos.y = damp(camPos.y, desY, follow * 0.85, dt);
    camPos.z = damp(camPos.z, desZ, follow, dt);
    if (city.pointInsideAnyAABB(camPos.x, camPos.y, camPos.z, 0)) {
      camPos.set(desX, desY, desZ);
    }
  }

  camLookAt.x = damp(camLookAt.x, pivX + sy * 4.0, 18, dt);
  camLookAt.y = damp(camLookAt.y, pivY + Math.sin(camPitch) * 3.0, 16, dt);
  camLookAt.z = damp(camLookAt.z, pivZ + cy * 4.0, 18, dt);

  camera.position.copy(camPos);
  camera.lookAt(camLookAt);
  camera.rotateZ(smoothCamRoll);
  if (Math.abs(camera.fov - smoothFov) > 0.05) {
    camera.fov = smoothFov;
    camera.updateProjectionMatrix();
  }
}

// 6. Demo Setup
if (IS_DEMO) {
  // Start soaring high in the sunlit Financial Canyon!
  resetPlayer(player, { x: 46, y: 92, z: -260, yaw: 0 });
  player.vx = 0;
  player.vy = 2;
  player.vz = 26;
  camYaw = 0;
  camPitch = -0.05;
  window.__demo = {
    elapsed: 0,
    groundTouches: 0,
    statesSeen: [],
    maxSpeed: 0,
    wraps: 0,
    pos: { x: 0, y: 0, z: 0 },
  };
}

// 7. Verification Suite (?verify=1)
if (IS_VERIFY) {
  runVerificationSuite(city, () => {
    // Allow interactive inspection after verify overlay closed
    started = true;
  });
}

// 8. Main fixed-timestep simulation loop
let lastFrameTime = performance.now();
let accumulator = 0;
let worldTime = 0;
let fpsSmooth = 60;
let ghostSampleState = {
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 0,
  facingYaw: 0, state: STATE.AIR, ropeActive: false, anchors: [],
  landingSquash: 0, wallSide: 1, grounded: false, groundY: 0, swingArm: 1, reeling: false,
};

function updateGhost(dt) {
  if (!courseState || !courseState.pbSamples || courseState.pbSamples.length < 2) {
    ghostRig.setVisible(false);
    return;
  }
  const samples = courseState.pbSamples;
  const t = courseState.elapsed;
  let i = 0;
  while (i < samples.length - 2 && samples[i + 1].t < t) i++;
  const a = samples[i];
  const b = samples[i + 1];
  const f = clamp((t - a.t) / Math.max(0.001, b.t - a.t), 0, 1);
  ghostSampleState.x = lerp(a.x, b.x, f);
  ghostSampleState.y = lerp(a.y, b.y, f);
  ghostSampleState.z = lerp(a.z, b.z, f);
  ghostSampleState.vx = lerp(a.vx, b.vx, f);
  ghostSampleState.vy = lerp(a.vy, b.vy, f);
  ghostSampleState.vz = lerp(a.vz, b.vz, f);
  ghostSampleState.facingYaw = a.yaw;
  ghostSampleState.state = a.state;
  ghostSampleState.ropeActive = a.ropeActive;
  ghostSampleState.anchors = a.ropeActive && a.anchor ? [a.anchor] : [];
  ghostRig.setVisible(true);
  ghostRig.update(ghostSampleState, dt);
}

function handleEvents() {
  for (let i = 0; i < player.events.length; i++) {
    const ev = player.events[i];
    audio.playEvent(ev);
    if (ev.type === 'attach') {
      fx.burst(ev.x, ev.y, ev.z, 14, 9, '#38f2ff', 0.9, 0.35);
    } else if (ev.type === 'wrap') {
      fx.burst(ev.x, ev.y, ev.z, 8, 6, '#ffd166', 0.7, 0.28);
    } else if (ev.type === 'dash') {
      fx.burst(ev.x, ev.y, ev.z, 12, 11, '#7dd3fc', 0.9, 0.3);
    } else if (ev.type === 'wallstep' || ev.type === 'wallkick') {
      fx.burst(ev.x, ev.y, ev.z, 6, 5, '#fef08a', 0.55, 0.25);
    } else if (ev.type === 'roll' || ev.type === 'land') {
      fx.burst(ev.x, ev.y + 0.15, ev.z, ev.type === 'roll' ? 14 : 7, 6, '#e2e8f0', 0.85, 0.42);
    }
  }
  player.events.length = 0;
}

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;
  worldTime += rawDt;
  if (rawDt > 0.001) fpsSmooth = damp(fpsSmooth, 1 / rawDt, 6, rawDt);

  if (started && !IS_VERIFY) {
    accumulator += rawDt;
    const maxSteps = 12; // cap frame catch-up at 0.05s
    let stepCount = 0;
    while (accumulator >= FIXED_DT && stepCount < maxSteps) {
      let input;
      if (IS_DEMO) {
        const out = bot.update(city, player, FIXED_DT);
        input = out.input;
        camYaw = damp(camYaw, out.yaw + Math.round((camYaw - out.yaw) / (Math.PI * 2)) * Math.PI * 2, 2.8, FIXED_DT);
        camPitch = damp(camPitch, out.pitch, 3.0, FIXED_DT);
      } else {
        input = buildHumanInput(FIXED_DT);
      }
      stepPhysics(city, player, input, FIXED_DT);
      accumulator -= FIXED_DT;
      stepCount++;

      // Course checkpoint collision & ghost recording
      if (courseState && !courseState.finished) {
        courseState.elapsed += FIXED_DT;
        courseState.recTimer += FIXED_DT;
        if (courseState.recTimer >= 0.05) {
          courseState.recTimer = 0;
          courseState.recSamples.push({
            t: courseState.elapsed,
            x: player.x, y: player.y, z: player.z,
            vx: player.vx, vy: player.vy, vz: player.vz,
            yaw: player.facingYaw, state: player.state,
            ropeActive: player.ropeActive,
            anchor: player.ropeActive && player.anchors[0]
              ? { x: player.anchors[0].x, y: player.anchors[0].y, z: player.anchors[0].z }
              : null,
          });
        }
        const gate = courseState.course.gates[courseState.gateIdx];
        if (gate) {
          const d = Math.hypot(player.x - gate.x, player.y - gate.y, player.z - gate.z);
          if (d <= gate.r + 2.8) {
            courseState.gateIdx++;
            audio.playEvent({ type: 'checkpoint' });
            fx.burst(gate.x, gate.y, gate.z, 22, 16, '#4ade80', 1.2, 0.55);
            if (courseState.gateIdx >= courseState.course.gates.length) {
              courseState.finished = true;
              const isNewPb = courseState.pbTime === null || courseState.elapsed < courseState.pbTime;
              if (isNewPb) {
                courseState.pbTime = courseState.elapsed;
                courseState.pbSamples = courseState.recSamples;
                savePB(courseState.course.id, courseState.elapsed, courseState.recSamples);
              }
              audio.playEvent({ type: 'finish' });
              hud.showCourseFinish(courseState.elapsed, courseState.pbTime, isNewPb);
            }
          }
        }
      }
    }
    handleEvents();

    // Update audio wind
    const spd = Math.hypot(player.vx, player.vy, player.vz);
    audio.updateWind(spd, player.y, player.reeling, player.state === STATE.DIVE);

    // Update Demo telemetry
    if (IS_DEMO) {
      window.__demo = {
        elapsed: player.time,
        groundTouches: player.groundTouches,
        statesSeen: Array.from(player.statesVisited),
        maxSpeed: player.maxSpeed,
        wraps: player.wrapCount,
        validHooks: player.validHooks,
        airHooks: player.airHooks,
        penetrations: player.penetrations,
        pos: { x: Math.round(player.x), y: Math.round(player.y), z: Math.round(player.z) },
      };
    }
  }

  // Update visuals
  charRig.update(player, rawDt);
  updateGhost(rawDt);
  fx.update(rawDt);
  updateCamera(rawDt);
  cityScene.update(rawDt, worldTime, camera.position);
  if (courseState) cityScene.updateCourseGates(courseState.course, courseState.gateIdx, worldTime);

  // Real-surface grapple target reticle projection
  if (started && !IS_DEMO && !IS_VERIFY && !player.ropeActive) {
    const sy = Math.sin(camYaw), cy = Math.cos(camYaw), cp = Math.cos(camPitch);
    lastTarget = findGrappleTarget(city, player, sy * cp, Math.sin(camPitch), cy * cp, 0, 0);
    if (lastTarget) {
      _projVec.set(lastTarget.x, lastTarget.y, lastTarget.z).project(camera);
      if (_projVec.z < 1) {
        const sx = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
        const syt = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
        hud.setReticleScreen(sx, syt, true);
      } else {
        hud.setReticleScreen(0, 0, false);
      }
    } else {
      hud.setReticleScreen(0, 0, false);
    }
  } else {
    hud.setReticleScreen(0, 0, false);
  }

  const district = getDistrictAt(player.x, player.z);
  hud.update(player, rawDt, fpsSmooth, district, courseState);

  renderer.render(scene, camera);
}

requestAnimationFrame(frame);
