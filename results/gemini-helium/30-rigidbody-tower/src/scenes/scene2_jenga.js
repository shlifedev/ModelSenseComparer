// Scene 2: Jenga Tower (18 layers = 54 hardwood blocks)
// Balanced blocks tolerate carefully pulling out middle/side pieces!

import { makeBox, makePlane } from '../physics/shapes.js';
import { BODY_STATIC } from '../physics/body.js';
import { qFromAxisAngle } from '../math/quat.js';
import { SeededRNG } from '../math/prng.js';

export function buildScene2Jenga(world) {
  const rng = new SeededRNG(202);
  world.gravity = { x: 0, y: -9.81, z: 0 };
  world.substeps = 2;
  world.velocityIterations = 28;
  world.positionIterations = 8;
  world.jointPositionIterations = 8;
  world.allowSleep = true;
  world.sleepLinVel = 0.03;
  world.sleepAngVel = 0.03;
  world.sleepTime = 0.7;
  world.slop = 0.0015;
  world.positionPercent = 0.45;
  world.broadphaseCellSize = 1.2;

  world.addBody(makePlane(0, 1, 0, 0), {
    type: BODY_STATIC,
    friction: 0.65,
    restitution: 0.05,
    color: [0.85, 0.87, 0.90, 1.0],
    material: 'studio',
    roughness: 0.84,
    noPick: true,
  });

  // Dark walnut pedestal turntable
  const table = world.addBody(makeBox(2.4, 0.25, 2.4), {
    type: BODY_STATIC,
    pos: { x: 0, y: 0.25, z: 0 },
    friction: 0.55,
    restitution: 0.02,
    color: [0.19, 0.20, 0.23, 1.0],
    material: 'stone',
    roughness: 0.55,
    metalness: 0.12,
    noPick: true,
  });
  const baseY = table.pos.y + 0.25;

  // Classic Jenga proportions scaled cleanly for studio physics
  const bw = 0.25, bh = 0.15, bl = 0.75; // half-extents: 0.50 x 0.30 x 1.50
  const gap = 0.012;
  const blockShape = makeBox(bw, bh, bl);
  const layers = 18;
  const blocks = [];
  const pullQueue = [];

  for (let layer = 0; layer < layers; layer++) {
    const alongX = layer % 2 === 1;
    const y = baseY + (2 * layer + 1) * bh;
    const quat = alongX ? qFromAxisAngle({ x: 0, y: 0, z: 0, w: 1 }, 0, 1, 0, Math.PI * 0.5) : null;

    for (let slot = -1; slot <= 1; slot++) {
      const offset = slot * (bw * 2 + gap);
      const pos = alongX ? { x: 0, y, z: offset } : { x: offset, y, z: 0 };
      const tone = rng.range(-0.05, 0.05);
      const b = world.addBody(blockShape, {
        pos,
        quat,
        mass: 0.9,
        friction: 0.42, // tuned so middle pieces slide smoothly while outer blocks lock cleanly
        restitution: 0.02,
        linearDamping: 0.015,
        angularDamping: 0.03,
        color: [0.85 + tone, 0.68 + tone * 0.85, 0.46 + tone * 0.6, 1.0],
        material: 'wood',
        roughness: 0.48,
        metalness: 0.02,
        label: `젠가 ${layer + 1}-${slot + 2}`,
        tag: `jenga-l${layer}-s${slot}`,
      });
      b.jengaMeta = { layer, slot, alongX };
      blocks.push(b);
    }
  }

  // Deterministic demo pull sequence: safely extract middle pieces from alternating layers
  const safeLayers = [2, 5, 8, 11, 4, 7, 10, 13, 3, 6, 9, 12];
  for (const li of safeLayers) {
    const blk = blocks.find((b) => b.jengaMeta.layer === li && b.jengaMeta.slot === 0);
    if (blk) pullQueue.push(blk);
  }

  // Active smooth-pull animation state (applies real physics velocity/force!)
  let activePull = null;
  world.onPreSubstep = () => {
    if (!activePull) return;
    const b = activePull.body;
    b.wake();
    const dir = activePull.dir;
    const speed = 2.6;
    b.vel.x = dir.x * speed;
    b.vel.y = 0;
    b.vel.z = dir.z * speed;
    b.angVel.x *= 0.85;
    b.angVel.y *= 0.85;
    b.angVel.z *= 0.85;
    activePull.elapsed += world.fixedDt / world.substeps;
    if (activePull.elapsed > 0.72) {
      // Gently release once cleared from the tower!
      b.vel.x = dir.x * 1.4;
      b.vel.y = 0.2;
      b.vel.z = dir.z * 1.4;
      activePull = null;
    }
  };

  return {
    id: 2,
    title: '젠가 타워',
    subtitle: '54조각 · 조각을 직접 끌어내거나 버튼으로 중간 조각을 빼 보세요',
    camera: {
      pos: { x: 6.9, y: 5.2, z: 8.1 },
      target: { x: 0, y: 3.05, z: 0 },
      fov: 42,
    },
    mood: 'studio',
    blocks,
    actionLabel: '중간 조각 빼기',
    triggerAction() {
      if (activePull || pullQueue.length === 0) return null;
      const blk = pullQueue.shift();
      // Wake neighbors gently so physics reacts immediately
      world.wakeAll();
      const sign = blk.jengaMeta.layer % 4 < 2 ? 1 : -1;
      const dir = blk.jengaMeta.alongX ? { x: sign, y: 0, z: 0 } : { x: 0, y: 0, z: sign };
      blk.color = [0.89, 0.49, 0.29, 1.0];
      activePull = { body: blk, dir, elapsed: 0 };
      return { pulled: blk.label };
    },
  };
}
