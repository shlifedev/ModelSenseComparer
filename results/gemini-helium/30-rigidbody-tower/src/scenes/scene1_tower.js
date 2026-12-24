// Scene 1: 20-Story Box Tower
// Rock-solid single-column stack of 20 boxes that stands within < 1 cm horizontal drift for 60s.
// Fire cannonballs to shatter and collapse it dramatically!

import { makeBox, makePlane, makeSphere } from '../physics/shapes.js';
import { BODY_STATIC } from '../physics/body.js';
import { SeededRNG } from '../math/prng.js';

export function buildScene1Tower(world, opts = {}) {
  const rng = new SeededRNG(101);
  world.gravity = { x: 0, y: -9.81, z: 0 };
  world.substeps = 4;
  world.velocityIterations = 40;
  world.positionIterations = 4;
  world.jointPositionIterations = 4;
  world.allowSleep = opts.allowSleep !== undefined ? opts.allowSleep : true;
  world.sleepLinVel = 0.03;
  world.sleepAngVel = 0.03;
  world.sleepTime = 0.8;
  world.slop = 0.002;
  world.positionPercent = 0.22;
  world.restitutionSlop = 0.8;
  world.broadphaseCellSize = 1.6;

  // Ground plane
  const ground = world.addBody(makePlane(0, 1, 0, 0), {
    type: BODY_STATIC,
    friction: 0.72,
    restitution: 0.05,
    color: [0.85, 0.87, 0.90, 1.0],
    material: 'studio',
    roughness: 0.82,
    metalness: 0.02,
    noPick: true,
    label: '바닥',
  });
  void ground;

  // Architectural base plinth
  const plinth = world.addBody(makeBox(3.4, 0.16, 3.4), {
    type: BODY_STATIC,
    pos: { x: 0, y: 0.16, z: 0 },
    friction: 0.72,
    restitution: 0.02,
    color: [0.24, 0.27, 0.32, 1.0],
    material: 'stone',
    roughness: 0.65,
    metalness: 0.08,
    noPick: true,
    label: '받침대',
  });
  const baseY = plinth.pos.y + 0.16;

  // 20-story uniform tower
  const floors = 20;
  const hx = 0.68, hy = 0.275, hz = 0.68;
  const boxShape = makeBox(hx, hy, hz);
  const towerBoxes = [];

  const palette = [
    [0.86, 0.75, 0.59, 1.0], // warm birch
    [0.78, 0.44, 0.33, 1.0], // terracotta accent
    [0.82, 0.70, 0.54, 1.0], // light oak
    [0.31, 0.42, 0.50, 1.0], // architectural slate blue
  ];

  for (let i = 0; i < floors; i++) {
    const isBand = i % 5 === 0 || i === floors - 1;
    const col = i === floors - 1
      ? [0.86, 0.66, 0.24, 1.0] // golden crown top box
      : (isBand ? palette[1] : (i % 2 === 0 ? palette[0] : palette[2]));
    const y = baseY + (2 * i + 1) * hy;
    const box = world.addBody(boxShape, {
      pos: { x: 0, y, z: 0 },
      mass: 2.2,
      friction: 0.72,
      restitution: 0.01,
      linearDamping: 0.01,
      angularDamping: 0.02,
      allowSleep: world.allowSleep,
      sleeping: false,
      color: col,
      material: isBand ? 'ceramic' : 'wood',
      roughness: isBand ? 0.38 : 0.58,
      metalness: i === floors - 1 ? 0.35 : 0.04,
      label: `층 ${i + 1}`,
      tag: 'tower-box',
    });
    towerBoxes.push(box);
  }

  // Subtle decorative bollard markers around perimeter (static, non-interfering)
  const markerShape = makeSphere(0.14);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
    world.addBody(markerShape, {
      type: BODY_STATIC,
      pos: { x: Math.cos(a) * 3.1, y: baseY + 0.14, z: Math.sin(a) * 3.1 },
      color: [0.35, 0.40, 0.47, 1.0],
      material: 'metal',
      roughness: 0.3,
      metalness: 0.8,
      noPick: true,
    });
  }

  const cannonShape = makeSphere(0.58);
  let shots = 0;

  return {
    id: 1,
    title: '20층 박스 탑',
    subtitle: '60초 동안 1cm 이내 흔들림으로 버팀 · 발사 버튼으로 붕괴',
    camera: {
      pos: { x: 13.8, y: 8.8, z: 16.8 },
      target: { x: 0, y: 5.5, z: 0 },
      fov: 44,
    },
    mood: 'studio',
    towerBoxes,
    topBox: towerBoxes[floors - 1],
    topStartPos: { ...towerBoxes[floors - 1].pos },
    actionLabel: '대포 발사',
    triggerAction(camPos, targetDir) {
      shots++;
      world.wakeAll();
      const origin = camPos || { x: 11, y: 6.2, z: 4 };
      const aim = targetDir || { x: -origin.x, y: 4.5 - origin.y, z: -origin.z };
      const len = Math.hypot(aim.x, aim.y, aim.z) || 1;
      const dx = aim.x / len, dy = aim.y / len, dz = aim.z / len;
      const speed = 26 + rng.range(-1, 2);
      const ball = world.addBody(cannonShape, {
        pos: { x: origin.x + dx * 1.4, y: origin.y + dy * 1.4, z: origin.z + dz * 1.4 },
        vel: { x: dx * speed, y: dy * speed + 1.8, z: dz * speed },
        mass: 24,
        friction: 0.45,
        restitution: 0.25,
        linearDamping: 0.005,
        angularDamping: 0.01,
        ccd: true,
        color: [0.18, 0.21, 0.26, 1.0],
        material: 'metal',
        roughness: 0.24,
        metalness: 0.88,
        label: `포탄 ${shots}`,
        tag: 'cannonball',
      });
      return { fired: ball, muzzlePos: ball.pos, muzzleDir: { x: dx, y: dy, z: dz } };
    },
  };
}
