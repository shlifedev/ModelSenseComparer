// Scene 8: 3,000 Mixed Rigid Body Shapes Poured into a Static Trimesh Bowl
// Showcases spheres, boxes, capsules, tetrahedra, octahedra, and pentagonal prisms,
// deterministic spatial-hash broadphase, zero-allocation fast paths, and GPU instanced rendering!

import {
  buildBowlTriangles,
  makeBox,
  makeCapsule,
  makeOctahedron,
  makePlane,
  makePrism,
  makeSphere,
  makeTetrahedron,
  makeTrimesh,
} from '../physics/shapes.js';
import { BODY_STATIC } from '../physics/body.js';
import { qFromEulerXYZ } from '../math/quat.js';
import { SeededRNG } from '../math/prng.js';

export function buildScene8Bowl(world, opts = {}) {
  const rng = new SeededRNG(808);
  const count = opts.count !== undefined ? opts.count : 3000;

  world.gravity = { x: 0, y: -9.81, z: 0 };
  world.substeps = 1;
  world.velocityIterations = 6;
  world.positionIterations = 2;
  world.jointPositionIterations = 0;
  world.allowSleep = true;
  world.sleepLinVel = 0.08;
  world.sleepAngVel = 0.08;
  world.sleepTime = 0.45;
  world.slop = 0.004;
  world.positionPercent = 0.42;
  world.restitutionSlop = 1.2;
  world.enableCCD = false;
  world.emitImpactEvents = true;
  world.broadphaseCellSize = 0.65;

  // Ground plane
  world.addBody(makePlane(0, 1, 0, 0), {
    type: BODY_STATIC,
    friction: 0.6,
    restitution: 0.15,
    color: [0.85, 0.87, 0.90, 1.0],
    material: 'studio',
    roughness: 0.84,
    noPick: true,
  });

  // Concave bowl physics mesh (single-sided inward facing triangles + BVH)
  const bowlRadius = 4.9;
  const bowlRimH = 3.8;
  const physBowl = buildBowlTriangles({
    radius: bowlRadius,
    rimHeight: bowlRimH,
    rings: 9,
    segments: 24,
    centerY: 0.55,
    includeOuter: false,
  });
  const bowlBody = world.addBody(makeTrimesh(physBowl.tris, 'bowl'), {
    type: BODY_STATIC,
    friction: 0.52,
    restitution: 0.12,
    color: [0.76, 0.84, 0.92, 0.34],
    material: 'glass',
    roughness: 0.14,
    metalness: 0.1,
    noPick: true,
    noShadowCast: true,
    hidden: true, // render sleek outer+inner double-walled bowl mesh separately!
    label: '그릇 (삼각형 지형)',
  });

  // Build sleek solid double-walled visual mesh for the bowl
  const visBowl = buildBowlTriangles({
    radius: bowlRadius,
    rimHeight: bowlRimH,
    rings: 12,
    segments: 36,
    centerY: 0.55,
    wallThickness: 0.24,
    includeOuter: true,
  });

  // Pedestal supporting bowl
  world.addBody(makeBox(2.2, 0.28, 2.2), {
    type: BODY_STATIC,
    pos: { x: 0, y: 0.28, z: 0 },
    color: [0.22, 0.25, 0.30, 1.0],
    material: 'stone',
    roughness: 0.55,
    metalness: 0.15,
    noPick: true,
  });

  // 6 distinct shared shapes (super fast instanced rendering!)
  const shapes = [
    makeSphere(0.18),
    makeBox(0.15, 0.13, 0.17),
    makeCapsule(0.115, 0.12),
    makeTetrahedron(0.21),
    makeOctahedron(0.20, 1.15),
    makePrism(5, 0.17, 0.125),
  ];

  // Curated studio jewel-pastel palette
  const palette = [
    [0.91, 0.42, 0.35, 1.0], // coral
    [0.94, 0.67, 0.26, 1.0], // ochre amber
    [0.42, 0.72, 0.56, 1.0], // sage emerald
    [0.26, 0.62, 0.74, 1.0], // teal blue
    [0.36, 0.44, 0.78, 1.0], // cobalt indigo
    [0.90, 0.87, 0.81, 1.0], // warm pearl
    [0.72, 0.42, 0.64, 1.0], // muted plum
  ];

  // Spawn all 3,000 bodies in a tall deterministic spiral waterfall column above the bowl!
  // Spacing guarantees zero initial overlap while showering dynamically over ~2.5s.
  const perLayer = 54;
  const layerSpacingY = 0.50;
  const startY = 3.2;
  const items = [];

  for (let i = 0; i < count; i++) {
    const layer = Math.floor(i / perLayer);
    const slot = i % perLayer;
    const golden = slot * 2.399963229728653 + layer * 0.41;
    const radial = Math.sqrt((slot + 0.5) / perLayer) * 3.15;
    const px = Math.cos(golden) * radial + rng.range(-0.04, 0.04);
    const pz = Math.sin(golden) * radial + rng.range(-0.04, 0.04);
    const py = startY + layer * layerSpacingY + rng.range(-0.03, 0.03);

    const shapeIdx = i % shapes.length;
    const col = palette[(shapeIdx + Math.floor(layer / 2)) % palette.length];
    const quat = qFromEulerXYZ(rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28));

    const b = world.addBody(shapes[shapeIdx], {
      pos: { x: px, y: py, z: pz },
      quat,
      vel: { x: -px * 0.15, y: -1.5, z: -pz * 0.15 },
      mass: 0.35 + (shapeIdx % 3) * 0.12,
      friction: 0.45,
      restitution: 0.18,
      linearDamping: 0.015,
      angularDamping: 0.03,
      color: col,
      material: shapeIdx === 0 ? 'ceramic' : (shapeIdx === 4 ? 'metal' : 'matte'),
      roughness: shapeIdx === 0 ? 0.24 : (shapeIdx === 4 ? 0.28 : 0.48),
      metalness: shapeIdx === 4 ? 0.65 : 0.08,
      noShadowCast: false,
      tag: 'pour-item',
    });
    items.push(b);
  }

  return {
    id: 8,
    title: '그릇에 쏟아붓는 3,000개',
    subtitle: '구·박스·캡슐·사면체·팔면체·오각기둥 3,000개를 삼각형 지형 그릇에 투하 · 결정론 보장',
    camera: {
      pos: { x: 9.8, y: 10.6, z: 12.2 },
      target: { x: 0, y: 2.2, z: 0 },
      fov: 45,
    },
    mood: 'studio',
    bowlBody,
    visualBowlTris: visBowl.tris,
    items,
    actionLabel: '폭풍 저어주기',
    triggerAction() {
      world.wakeAll();
      for (let i = 0; i < items.length; i++) {
        const b = items[i];
        if (b.pos.y < 3.6) {
          b.vel.x += -b.pos.z * 1.4;
          b.vel.z += b.pos.x * 1.4;
          b.vel.y += 4.2 + (i % 7) * 0.4;
        }
      }
      return { stirred: items.length };
    },
  };
}
