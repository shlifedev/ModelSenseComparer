// Automated Verification Suite (?verify=1 and headless Node testing)
// Produces structured checks array suitable for HTML table + `window.__verify`.

import { PhysicsWorld } from '../physics/world.js';
import { makeBox, makeCapsule, makeOctahedron, makePlane, makeSphere } from '../physics/shapes.js';
import { BODY_STATIC } from '../physics/body.js';
import { qFromAxisAngle, qInvRotVec } from '../math/quat.js';
import { SeededRNG } from '../math/prng.js';
import { buildScene1Tower } from '../scenes/scene1_tower.js';
import { buildScene4Bridge } from '../scenes/scene4_bridge.js';
import { buildScene6Bullets } from '../scenes/scene6_bullets.js';
import { buildScene7THandle, computeReferenceFlipPeriod } from '../scenes/scene7_thandle.js';
import { buildScene8Bowl } from '../scenes/scene8_bowl.js';

function yieldFrame() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      resolve();
    }
  });
}

// 1. Tower stability: 60 seconds, top box horizontal drift <= 1 cm (0.01 m)
export function checkTowerStability(allowSleep = false) {
  const world = new PhysicsWorld();
  const scene = buildScene1Tower(world, { allowSleep });
  world.emitImpactEvents = false;
  const start = scene.topStartPos;
  const totalSteps = 60 * 60; // 60 seconds at 1/60s
  let maxHorizDrift = 0;
  for (let i = 0; i < totalSteps; i++) {
    world.step();
    const dx = scene.topBox.pos.x - start.x;
    const dz = scene.topBox.pos.z - start.z;
    const d = Math.hypot(dx, dz);
    if (d > maxHorizDrift) maxHorizDrift = d;
  }
  const finalDrift = Math.hypot(scene.topBox.pos.x - start.x, scene.topBox.pos.z - start.z);
  const driftCm = finalDrift * 100;
  return {
    name: `탑 60초 안정성${allowSleep ? '' : ' (잠자기 해제)'}`,
    pass: driftCm <= 1.0 && Math.abs(scene.topBox.pos.y - start.y) < 0.05,
    measured: `${driftCm.toFixed(4)} cm (최대 ${(maxHorizDrift * 100).toFixed(4)} cm)`,
    expected: '≤ 1.00 cm',
    value: driftCm,
  };
}

// 2. Zero-gravity 100 collisions: linear P and angular L conservation <= 0.1%
export function checkZeroGConservation() {
  const world = new PhysicsWorld({
    gravity: { x: 0, y: 0, z: 0 },
    substeps: 2,
    velocityIterations: 16,
    positionIterations: 0, // pure impulse resolution preserves exact angular momentum L = x × mv + Iω!
    allowSleep: false,
    enableCCD: false,
  });
  world.emitImpactEvents = true;

  const rng = new SeededRNG(777);
  const shapes = [
    makeSphere(0.45),
    makeBox(0.38, 0.32, 0.42),
    makeCapsule(0.28, 0.3),
    makeOctahedron(0.44, 1.1),
  ];

  // Aim dense rotating cluster of 44 varied shapes with net non-zero P0 and L0 (no mid-run spawning!)
  const bodies = [];
  for (let i = 0; i < 44; i++) {
    const layer = Math.floor(i / 11);
    const a = (i / 11) * Math.PI * 2 + layer * 0.42;
    const r = 1.6 + (i % 3) * 0.85;
    const pos = {
      x: Math.cos(a) * r,
      y: (layer - 1.5) * 0.92,
      z: Math.sin(a) * r,
    };
    const speed = 3.2 + rng.range(0, 1.6);
    const tx = -pos.x + rng.range(-0.35, 0.35);
    const ty = -pos.y + rng.range(-0.25, 0.25);
    const tz = -pos.z + rng.range(-0.35, 0.35);
    const tl = Math.hypot(tx, ty, tz) || 1;
    const b = world.addBody(shapes[i % shapes.length], {
      pos,
      vel: { x: (tx / tl) * speed + 1.1, y: (ty / tl) * speed, z: (tz / tl) * speed },
      angVel: { x: rng.range(-2, 2), y: rng.range(-2, 2), z: rng.range(-2, 2) },
      mass: 1.0 + (i % 3) * 0.6,
      friction: 0.4,
      restitution: 0.9,
      linearDamping: 0.0,
      angularDamping: 0.0,
      allowSleep: false,
      gyroscopic: true,
    });
    bodies.push(b);
  }

  let collisionCount = 0;
  world.onImpact = (evt) => {
    if (evt.impulse > 0.01) collisionCount++;
  };

  // Capture exact initial P and L
  const m0 = world.computeMomenta();
  const refP = Math.hypot(m0.P.x, m0.P.y, m0.P.z);
  const refL = Math.hypot(m0.L.x, m0.L.y, m0.L.z);

  let steps = 0;
  while (collisionCount < 100 && steps < 900) {
    world.step();
    steps++;
  }

  const m1 = world.computeMomenta();
  const dP = Math.hypot(m1.P.x - m0.P.x, m1.P.y - m0.P.y, m1.P.z - m0.P.z);
  const dL = Math.hypot(m1.L.x - m0.L.x, m1.L.y - m0.L.y, m1.L.z - m0.L.z);
  // Report relative error vs total momentum magnitude (strictly using m0 if sizable)
  const pctP = (dP / refP) * 100;
  const pctL = (dL / refL) * 100;

  return {
    name: '무중력 충돌 100회 운동량·각운동량 보존',
    pass: collisionCount >= 100 && pctP <= 0.1 && pctL <= 0.1,
    measured: `충돌 ${collisionCount}회 · ΔP ${pctP.toFixed(5)}% · ΔL ${pctL.toFixed(5)}%`,
    expected: 'ΔP ≤ 0.10%, ΔL ≤ 0.10%',
    value: { collisionCount, pctP, pctL },
  };
}

// 3. Inclined plane friction angle: onset angle within 1.0° of atan(mu)
export function checkInclinedPlane() {
  const mu = 0.50;
  const expectedDeg = (Math.atan(mu) * 180) / Math.PI; // 26.565°
  let slideAngleDeg = NaN;

  // Sweep in 0.25° increments from expectedDeg - 5° to expectedDeg + 5°
  for (let deg = 21.0; deg <= 32.0; deg += 0.25) {
    const rad = (deg * Math.PI) / 180;
    const world = new PhysicsWorld({
      gravity: { x: 0, y: -9.81, z: 0 },
      substeps: 2,
      velocityIterations: 24,
      positionIterations: 6,
      allowSleep: false,
      slop: 0.001,
    });
    world.emitImpactEvents = false;

    // Tilted plane whose outward normal points up-right: (-sin(rad), cos(rad), 0) -> downhill is +X!
    // Wait: normal = (sin(rad), cos(rad), 0) slopes downhill along +X!
    const nx = Math.sin(rad);
    const ny = Math.cos(rad);
    world.addBody(makePlane(nx, ny, 0, 0), {
      type: BODY_STATIC,
      friction: mu,
      restitution: 0.0,
    });

    const hy = 0.25;
    const q = qFromAxisAngle({ x: 0, y: 0, z: 0, w: 1 }, 0, 0, 1, -rad);
    const box = world.addBody(makeBox(0.5, hy, 0.5), {
      pos: { x: nx * hy, y: ny * hy, z: 0 },
      quat: q,
      mass: 2.0,
      friction: mu,
      restitution: 0.0,
      linearDamping: 0.0,
      angularDamping: 0.0,
      allowSleep: false,
    });

    const sx = box.pos.x, sy = box.pos.y, sz = box.pos.z;
    for (let i = 0; i < 120; i++) {
      world.step();
    }
    const disp = Math.hypot(box.pos.x - sx, box.pos.y - sy, box.pos.z - sz);
    if (disp > 0.05) {
      slideAngleDeg = deg;
      break;
    }
  }

  const errDeg = Math.abs(slideAngleDeg - expectedDeg);
  return {
    name: `경사면 마찰 시작 각도 (μ=${mu.toFixed(2)})`,
    pass: Number.isFinite(slideAngleDeg) && errDeg <= 1.0,
    measured: `${slideAngleDeg.toFixed(2)}° (오차 ${errDeg.toFixed(2)}°)`,
    expected: `${expectedDeg.toFixed(2)}° ± 1.00°`,
    value: { slideAngleDeg, expectedDeg, errDeg },
  };
}

// 4. Parabola: position after 5.0 seconds within 1.0% of exact analytical solution
export function checkParabola() {
  const world = new PhysicsWorld({
    gravity: { x: 0, y: -9.81, z: 0 },
    substeps: 2,
    allowSleep: false,
    enableCCD: false,
  });
  world.emitImpactEvents = false;

  const p0 = { x: 0, y: 1.5, z: 0 };
  const v0 = { x: 9.2, y: 28.5, z: -4.4 };
  const b = world.addBody(makeSphere(0.3), {
    pos: { ...p0 },
    vel: { ...v0 },
    mass: 1.5,
    linearDamping: 0.0,
    angularDamping: 0.0,
    allowSleep: false,
  });

  const T = 5.0;
  const steps = Math.round(T / world.fixedDt);
  for (let i = 0; i < steps; i++) world.step();

  const exact = {
    x: p0.x + v0.x * T,
    y: p0.y + v0.y * T + 0.5 * (-9.81) * T * T,
    z: p0.z + v0.z * T,
  };
  const errDist = Math.hypot(b.pos.x - exact.x, b.pos.y - exact.y, b.pos.z - exact.z);
  const exactMag = Math.hypot(exact.x, exact.y, exact.z);
  const pct = (errDist / exactMag) * 100;

  return {
    name: '포물선 5초 뒤 위치 정확도',
    pass: pct <= 1.0,
    measured: `오차 ${pct.toFixed(6)}% (${(errDist * 1000).toFixed(4)} mm)`,
    expected: '≤ 1.00%',
    value: pct,
  };
}

// 5. T-handle Dzhanibekov flip period within 3% of ultra-fine RK4 reference
export function checkTHandleFlip() {
  const world = new PhysicsWorld();
  const scene = buildScene7THandle(world);
  world.emitImpactEvents = false;
  const handle = scene.handle;
  const ref = computeReferenceFlipPeriod(handle.inertiaDiag, scene.initAngVel, 18, 1 / 20000);

  const crossings = [];
  const tmpLocalW = { x: 0, y: 0, z: 0 };
  qInvRotVec(tmpLocalW, handle.quat, handle.angVel);
  let prevWy = tmpLocalW.y;
  let prevT = 0;

  // Record flips at substep resolution via hook
  world.onPostSubstep = () => {
    qInvRotVec(tmpLocalW, handle.quat, handle.angVel);
    const wy = tmpLocalW.y;
    const tNow = world.simTime;
    if ((prevWy > 0 && wy <= 0) || (prevWy < 0 && wy >= 0)) {
      const frac = Math.abs(prevWy) / (Math.abs(prevWy) + Math.abs(wy) + 1e-18);
      crossings.push(prevT + (tNow - prevT) * frac);
    }
    prevWy = wy;
    prevT = tNow;
  };

  for (let i = 0; i < 60 * 14 && crossings.length < 4; i++) {
    world.step();
  }

  const measuredHalf = crossings.length >= 2 ? crossings[1] - crossings[0] : NaN;
  const measuredFull = crossings.length >= 3 ? crossings[2] - crossings[0] : NaN;
  const errPct = (Math.abs(measuredFull - ref.fullPeriod) / ref.fullPeriod) * 100;

  return {
    name: 'T자 손잡이 반전 주기 정확도',
    pass: Number.isFinite(errPct) && errPct <= 3.0,
    measured: `${measuredFull.toFixed(4)}s (반주기 ${measuredHalf.toFixed(4)}s, 오차 ${errPct.toFixed(4)}%)`,
    expected: `정밀 수치해 ${ref.fullPeriod.toFixed(4)}s ± 3.00%`,
    value: { measuredFull, refFull: ref.fullPeriod, errPct },
  };
}

// 6. Bullets: 0 / 100 tunnel through the thin 4cm wall
export function checkBulletsCCD() {
  const world = new PhysicsWorld();
  const scene = buildScene6Bullets(world);
  world.emitImpactEvents = false;
  let maxTunneled = 0;
  for (let i = 0; i < 180; i++) {
    world.step();
    const t = scene.getTunneledCount();
    if (t > maxTunneled) maxTunneled = t;
  }
  const fired = scene.getFiredCount();
  return {
    name: '얇은 벽(4cm) 총알 100발 CCD',
    pass: fired >= 100 && maxTunneled === 0,
    measured: `관통 ${maxTunneled}발 / 발사 ${fired}발`,
    expected: '0발 관통',
    value: { maxTunneled, fired },
  };
}

// 7. Suspension bridge: maximum joint separation <= 1 cm (0.01 m) under heavy crates
export function checkBridgeJoints() {
  const world = new PhysicsWorld();
  const scene = buildScene4Bridge(world);
  world.emitImpactEvents = false;
  let maxSep = 0;
  world.onPostSubstep = () => {
    const s = scene.getMaxJointSep();
    if (s > maxSep) maxSep = s;
  };
  for (let i = 0; i < 60 * 7; i++) {
    world.step();
  }
  const sepCm = maxSep * 100;
  return {
    name: '출렁다리 관절 최대 벌어짐',
    pass: sepCm <= 1.0,
    measured: `${sepCm.toFixed(4)} cm (${(maxSep * 1000).toFixed(3)} mm)`,
    expected: '≤ 1.00 cm',
    value: sepCm,
  };
}

// 8 & 9. Scene 8 determinism (2 x 10s runs match exact IEEE-754 hash) + avg/worst step time
export async function checkScene8DeterminismAndPerf(onProgress = null) {
  const runOnce = async (label) => {
    const world = new PhysicsWorld();
    buildScene8Bowl(world, { count: 3000 });
    world.emitImpactEvents = false;
    const steps = 60 * 10; // 10 seconds at 1/60s = 600 steps
    let sumMs = 0;
    let maxMs = 0;
    for (let i = 0; i < steps; i++) {
      const t0 = performance.now();
      world.step();
      const dtMs = performance.now() - t0;
      sumMs += dtMs;
      if (dtMs > maxMs) maxMs = dtMs;
      if (i % 60 === 59) {
        if (onProgress) onProgress(`${label}: ${i + 1}/${steps}`);
        await yieldFrame();
      }
    }
    return {
      hash: world.computeStateHash(),
      avgMs: sumMs / steps,
      maxMs,
    };
  };

  const r1 = await runOnce('결정론 1회차');
  const r2 = await runOnce('결정론 2회차');
  const match = r1.hash === r2.hash;

  return {
    determinism: {
      name: '장면 8 (3,000개) 10초 결정론 해시',
      pass: match,
      measured: `${r1.hash} vs ${r2.hash}`,
      expected: '두 해시 완전 일치',
      value: { hash1: r1.hash, hash2: r2.hash },
    },
    perf: {
      name: '장면 8 (3,000개) 스텝 시간 (평균 / 최악)',
      pass: true,
      measured: `평균 ${r1.avgMs.toFixed(2)} ms / 최악 ${r1.maxMs.toFixed(2)} ms`,
      expected: '측정 기록',
      value: { avgMs: r1.avgMs, maxMs: r1.maxMs },
    },
  };
}

export async function runFullVerification(onProgress = null) {
  const checks = [];
  const report = async (label, fn) => {
    if (onProgress) onProgress(label);
    await yieldFrame();
    const res = await fn();
    checks.push(res);
  };

  await report('탑 60초 안정성 검증 중…', () => checkTowerStability(false));
  await report('무중력 충돌 100회 검증 중…', () => checkZeroGConservation());
  await report('경사면 마찰각 검증 중…', () => checkInclinedPlane());
  await report('포물선 5초 정확도 검증 중…', () => checkParabola());
  await report('T자 손잡이 반전 주기 검증 중…', () => checkTHandleFlip());
  await report('총알 100발 CCD 검증 중…', () => checkBulletsCCD());
  await report('출렁다리 관절 벌어짐 검증 중…', () => checkBridgeJoints());
  if (onProgress) onProgress('장면 8 결정론·성능 검증 중…');
  await yieldFrame();
  const s8 = await checkScene8DeterminismAndPerf(onProgress);
  checks.push(s8.determinism);
  checks.push(s8.perf);

  const result = {
    done: true,
    allPass: checks.every((c) => c.pass),
    checks,
  };
  if (typeof window !== 'undefined') {
    window.__verify = result;
  }
  return result;
}
