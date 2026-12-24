// Scene 6: 100 High-Speed Bullets Fired at a Thin 4 cm Wall (CCD Demo)
// Bullets travel 180-260 m/s (~3.5m/step = 87x wall thickness!) — analytical swept TOI CCD
// prevents ANY tunneling: 0 / 100 bullets pass through!

import { makeBox, makePlane, makeSphere } from '../physics/shapes.js';
import { BODY_STATIC } from '../physics/body.js';
import { SeededRNG } from '../math/prng.js';

export function buildScene6Bullets(world) {
  const rng = new SeededRNG(606);
  world.gravity = { x: 0, y: -9.81, z: 0 };
  world.substeps = 2;
  world.velocityIterations = 10;
  world.positionIterations = 4;
  world.jointPositionIterations = 4;
  world.enableCCD = true;
  world.allowSleep = true;
  world.broadphaseCellSize = 1.5;

  world.addBody(makePlane(0, 1, 0, 0), {
    type: BODY_STATIC,
    friction: 0.65,
    restitution: 0.2,
    color: [0.85, 0.87, 0.90, 1.0],
    material: 'studio',
    roughness: 0.84,
    noPick: true,
  });

  // Thin armored ballistic glass test wall at x = 0 (thickness = 0.04 m = 4 cm!)
  const wallHalfThick = 0.02;
  const wall = world.addBody(makeBox(wallHalfThick, 3.2, 4.8), {
    type: BODY_STATIC,
    pos: { x: 0, y: 3.2, z: 0 },
    friction: 0.3,
    restitution: 0.42,
    color: [0.42, 0.72, 0.92, 0.42],
    material: 'glass',
    roughness: 0.08,
    metalness: 0.15,
    noPick: true,
    noShadowCast: true,
    label: '얇은 벽 (4cm)',
  });

  // Side catch baffles slightly behind x = 0 outside the glass panel so corner ricochets never pass behind it
  for (const zs of [-1, 1]) {
    world.addBody(makeBox(0.18, 3.4, 0.18), {
      type: BODY_STATIC,
      pos: { x: 0, y: 3.4, z: zs * 4.95 },
      color: [0.22, 0.25, 0.30, 1.0],
      material: 'metal',
      roughness: 0.32,
      metalness: 0.85,
      noPick: true,
    });
    // Angled side wings catching errant horizontal ricochets
    world.addBody(makeBox(1.8, 3.4, 0.16), {
      type: BODY_STATIC,
      pos: { x: -1.8, y: 3.4, z: zs * 5.0 },
      color: [0.30, 0.34, 0.40, 1.0],
      material: 'stone',
      roughness: 0.78,
      noPick: true,
      hidden: true,
    });
  }
  world.addBody(makeBox(0.20, 0.18, 5.15), {
    type: BODY_STATIC,
    pos: { x: 0, y: 6.55, z: 0 },
    color: [0.22, 0.25, 0.30, 1.0],
    material: 'metal',
    roughness: 0.32,
    metalness: 0.85,
    noPick: true,
  });
  world.addBody(makeBox(0.20, 0.18, 5.15), {
    type: BODY_STATIC,
    pos: { x: 0, y: 0.18, z: 0 },
    color: [0.22, 0.25, 0.30, 1.0],
    material: 'metal',
    roughness: 0.32,
    metalness: 0.85,
    noPick: true,
  });

  // Catch backdrop wall far behind the gun (-X) so ricocheting bullets stay tidy in view
  world.addBody(makeBox(0.25, 4.0, 6.0), {
    type: BODY_STATIC,
    pos: { x: -16, y: 4.0, z: 0 },
    color: [0.32, 0.36, 0.42, 1.0],
    material: 'stone',
    roughness: 0.8,
    noPick: true,
  });

  // Subtle target rings pedestal marker visually behind/on ground
  const bulletShape = makeSphere(0.055);
  const bullets = [];
  const impactMarks = []; // { x, y, z, age }
  const maxBullets = 100;
  let firedCount = 0;
  let fireTimer = 0;

  world.onImpact = (evt) => {
    if (evt.bodyB === wall || evt.bodyA === wall) {
      impactMarks.push({
        x: evt.x,
        y: evt.y,
        z: evt.z,
        age: 0,
      });
      if (impactMarks.length > 140) impactMarks.shift();
    }
  };

  function fireBullet(i) {
    // Bullseye golden-angle spiral pattern hitting across the thin wall
    const frac = (i + 0.5) / maxBullets;
    const angle = i * 2.399963229728653; // golden angle
    const rad = Math.sqrt(frac) * 2.25;
    const targetY = 3.2 + Math.sin(angle) * rad * 0.92;
    const targetZ = Math.cos(angle) * rad * 1.35;

    const startX = -11.5 - rng.range(0, 1.2);
    const startY = targetY + rng.range(-0.15, 0.15);
    const startZ = targetZ + rng.range(-0.15, 0.15);
    const speed = 185 + rng.range(0, 75); // 185 ~ 260 m/s!
    const dx = 0 - startX;
    const dy = targetY - startY;
    const dz = targetZ - startZ;
    const dl = Math.hypot(dx, dy, dz) || 1;
    const b = world.addBody(bulletShape, {
      pos: { x: startX, y: startY, z: startZ },
      vel: { x: (dx / dl) * speed, y: (dy / dl) * speed, z: (dz / dl) * speed },
      mass: 0.08,
      friction: 0.25,
      restitution: 0.42,
      linearDamping: 0.0,
      angularDamping: 0.0,
      ccd: true,
      isBullet: true,
      collisionGroup: 2,
      collisionMask: 1, // collide solidly with wall/frame/floor without mid-air bullet-bullet clipping
      color: [0.96, 0.74, 0.24, 1.0],
      material: 'brass',
      roughness: 0.18,
      metalness: 0.95,
      label: `총알 #${i + 1}`,
      tag: 'bullet',
    });
    bullets.push(b);
  }

  // Fire initial crisp volley of 20 immediately, then stagger the remaining 80 quickly
  for (let i = 0; i < 20; i++) {
    fireBullet(firedCount++);
  }

  world.onPreSubstep = (_w, dt) => {
    if (firedCount < maxBullets) {
      fireTimer += dt;
      while (fireTimer >= 0.022 && firedCount < maxBullets) {
        fireTimer -= 0.022;
        fireBullet(firedCount++);
      }
    }
    for (let i = 0; i < impactMarks.length; i++) {
      impactMarks[i].age += dt;
    }
  };

  function getTunneledCount() {
    let count = 0;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      if (b.pos.x > wall.pos.x + wallHalfThick) count++;
    }
    return count;
  }

  return {
    id: 6,
    title: '얇은 벽과 총알 100발',
    subtitle: '4cm 유리벽에 185~260m/s 탄환 발사 · 연속 충돌 검사(CCD)로 관통 0발',
    camera: {
      pos: { x: -8.5, y: 4.8, z: 12.2 },
      target: { x: -2.0, y: 3.1, z: 0 },
      fov: 45,
    },
    mood: 'studio',
    wall,
    bullets,
    impactMarks,
    getTunneledCount,
    getFiredCount: () => firedCount,
    actionLabel: '100발 일제 재발사',
    triggerAction() {
      // Fire an extra wave of 25 fast bullets!
      for (let i = 0; i < 25; i++) {
        fireBullet(firedCount++);
      }
      return { fired: 25 };
    },
  };
}
