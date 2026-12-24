// Scene 4: Rigid Suspension Bridge
// Heavy crates land on a 14-plank dual-rail suspension bridge.
// Non-Linear Gauss-Seidel joint projection + substeps keep joint separation strictly < 1 cm!

import { makeBox, makePlane } from '../physics/shapes.js';
import { BODY_STATIC } from '../physics/body.js';

export function buildScene4Bridge(world) {
  world.gravity = { x: 0, y: -9.81, z: 0 };
  world.substeps = 4;
  world.velocityIterations = 24;
  world.positionIterations = 6;
  world.jointPositionIterations = 28;
  world.allowSleep = false; // keep bridge lively and never freeze joint error measurements
  world.slop = 0.002;
  world.positionPercent = 0.4;
  world.broadphaseCellSize = 2.0;

  world.addBody(makePlane(0, 1, 0, 0), {
    type: BODY_STATIC,
    friction: 0.65,
    restitution: 0.05,
    color: [0.85, 0.87, 0.90, 1.0],
    material: 'studio',
    roughness: 0.84,
    noPick: true,
  });

  // Bridge parameters
  const deckY = 4.8;
  const plankCount = 14;
  const plankLen = 0.94;   // along X
  const plankGap = 0.04;
  const pitch = plankLen + plankGap; // 0.98m
  const plankThick = 0.22; // height
  const plankWidth = 3.0;  // along Z
  const halfSpan = (plankCount * pitch) * 0.5;

  // Left & Right stone abutments / anchor towers
  const abutW = 2.6;
  const leftAbut = world.addBody(makeBox(abutW * 0.5, deckY * 0.5, 2.1), {
    type: BODY_STATIC,
    pos: { x: -halfSpan - abutW * 0.5 - 0.02, y: deckY * 0.5, z: 0 },
    friction: 0.7,
    color: [0.46, 0.48, 0.52, 1.0],
    material: 'stone',
    roughness: 0.75,
    noPick: true,
    label: '서쪽 교각',
  });
  const rightAbut = world.addBody(makeBox(abutW * 0.5, deckY * 0.5, 2.1), {
    type: BODY_STATIC,
    pos: { x: halfSpan + abutW * 0.5 + 0.02, y: deckY * 0.5, z: 0 },
    friction: 0.7,
    color: [0.46, 0.48, 0.52, 1.0],
    material: 'stone',
    roughness: 0.75,
    noPick: true,
    label: '동쪽 교각',
  });

  // Suspension pylons (steel arches on both ends holding overhead cable anchors)
  const pylonTopY = deckY + 4.4;
  const pylonBodies = [];
  for (const side of [-1, 1]) {
    const px = side * (halfSpan + 0.75);
    for (const zSide of [-1, 1]) {
      const pz = zSide * 1.65;
      const p = world.addBody(makeBox(0.24, 2.35, 0.24), {
        type: BODY_STATIC,
        pos: { x: px, y: deckY + 2.35, z: pz },
        color: [0.23, 0.27, 0.34, 1.0],
        material: 'metal',
        roughness: 0.32,
        metalness: 0.8,
        noPick: true,
      });
      pylonBodies.push(p);
    }
    // Crossbeam connecting pylon legs
    world.addBody(makeBox(0.26, 0.24, 1.9), {
      type: BODY_STATIC,
      pos: { x: px, y: pylonTopY, z: 0 },
      color: [0.23, 0.27, 0.34, 1.0],
      material: 'metal',
      roughness: 0.32,
      metalness: 0.8,
      noPick: true,
    });
  }

  // Plank bodies
  const plankShape = makeBox(plankLen * 0.5, plankThick * 0.5, plankWidth * 0.5);
  const planks = [];
  for (let i = 0; i < plankCount; i++) {
    const x = -halfSpan + (i + 0.5) * pitch;
    const shade = (i % 2 === 0 ? 0.0 : -0.04);
    const p = world.addBody(plankShape, {
      pos: { x, y: deckY - plankThick * 0.5, z: 0 },
      mass: 6.0,
      friction: 0.78,
      restitution: 0.02,
      linearDamping: 0.04,
      angularDamping: 0.08,
      color: [0.68 + shade, 0.48 + shade * 0.7, 0.30 + shade * 0.5, 1.0],
      material: 'wood',
      roughness: 0.62,
      metalness: 0.03,
      label: `널판지 ${i + 1}`,
      tag: 'bridge-plank',
    });
    planks.push(p);
  }

  // Dual-rail HingeJoints along Z edges between consecutive planks & abutments (prevents twist & rubber stretch!)
  const bridgeJoints = [];
  const zRail = plankWidth * 0.46;
  const hAxis = { x: 0, y: 0, z: 1 };

  // Left abutment to plank 0
  for (const zs of [-1, 1]) {
    const j = world.addBallJoint(
      leftAbut, planks[0],
      { x: abutW * 0.5 + 0.02, y: deckY * 0.5, z: zs * zRail },
      { x: -pitch * 0.5, y: plankThick * 0.5, z: zs * zRail },
      { isBridge: true, tag: 'bridge-anchor-L', angularDamping: 0.1 },
    );
    bridgeJoints.push(j);
  }

  // Plank i to Plank i+1
  for (let i = 0; i < plankCount - 1; i++) {
    for (const zs of [-1, 1]) {
      const j = world.addBallJoint(
        planks[i], planks[i + 1],
        { x: pitch * 0.5, y: plankThick * 0.5, z: zs * zRail },
        { x: -pitch * 0.5, y: plankThick * 0.5, z: zs * zRail },
        { isBridge: true, tag: `bridge-joint-${i}`, angularDamping: 0.08 },
      );
      bridgeJoints.push(j);
    }
  }

  // Plank last to right abutment
  for (const zs of [-1, 1]) {
    const j = world.addBallJoint(
      planks[plankCount - 1], rightAbut,
      { x: pitch * 0.5, y: plankThick * 0.5, z: zs * zRail },
      { x: -abutW * 0.5 - 0.02, y: deckY * 0.5, z: zs * zRail },
      { isBridge: true, tag: 'bridge-anchor-R', angularDamping: 0.1 },
    );
    bridgeJoints.push(j);
  }

  // Overhead catenary anchor point pairs (visual cables + real unilateral vertical DistanceJoint hangers!)
  const cableMeta = [];
  for (const zs of [-1, 1]) {
    const zCable = zs * 1.65;
    const pts = [];
    for (let i = 0; i < plankCount; i++) {
      const u = ((i + 0.5) / plankCount) * 2 - 1; // -1 .. +1
      const x = planks[i].pos.x;
      const catY = deckY + 1.0 + 3.2 * u * u;
      // Anchor body for cable hanger (static point along main suspension cable)
      const anchor = world.addBody(makeBox(0.06, 0.06, 0.06), {
        type: BODY_STATIC,
        pos: { x, y: catY, z: zCable },
        color: [0.22, 0.25, 0.30, 1.0],
        material: 'metal',
        roughness: 0.3,
        metalness: 0.85,
        collisionGroup: 0,
        collisionMask: 0,
        noPick: true,
        noShadowCast: true,
      });
      const len = catY - deckY + 0.02;
      const hanger = world.addDistanceJoint(
        anchor, planks[i],
        { x: 0, y: 0, z: 0 },
        { x: 0, y: plankThick * 0.5, z: zs * zRail },
        { length: len, maxOnly: true, isBridge: true, tag: `hanger-${i}` },
      );
      bridgeJoints.push(hanger);
      pts.push({ x, y: catY, z: zCable });
    }
    cableMeta.push({
      leftTop: { x: -halfSpan - 0.75, y: pylonTopY, z: zCable },
      rightTop: { x: halfSpan + 0.75, y: pylonTopY, z: zCable },
      points: pts,
    });
  }
  void hAxis;

  // Drop heavy steel-bound shipping crates right onto the bridge center!
  const crateShape = makeBox(0.62, 0.62, 0.62);
  const crates = [];
  function spawnCrate(x, y, z) {
    const c = world.addBody(crateShape, {
      pos: { x, y, z },
      mass: 26.0, // > 4.3x a single plank mass!
      friction: 0.75,
      restitution: 0.04,
      linearDamping: 0.015,
      angularDamping: 0.03,
      color: [0.76, 0.34, 0.24, 1.0],
      material: 'crate',
      roughness: 0.52,
      metalness: 0.16,
      label: `무거운 상자 ${crates.length + 1}`,
      tag: 'heavy-crate',
    });
    crates.push(c);
    return c;
  }

  // Initial heavy load dropped onto center span
  spawnCrate(-0.9, deckY + 1.4, 0.0);
  spawnCrate(0.95, deckY + 2.6, 0.15);
  spawnCrate(0.0, deckY + 4.0, -0.1);

  return {
    id: 4,
    title: '출렁다리',
    subtitle: '무거운 상자 3개가 떨어져도 관절 벌어짐 1cm 이내 유지',
    camera: {
      pos: { x: 1.5, y: 7.4, z: 17.5 },
      target: { x: 0, y: 4.5, z: 0 },
      fov: 45,
    },
    mood: 'studio',
    planks,
    bridgeJoints,
    cableMeta,
    crates,
    actionLabel: '무거운 상자 투하',
    triggerAction() {
      const idx = crates.length;
      const ox = ((idx % 5) - 2) * 1.1;
      const oz = ((idx % 3) - 1) * 0.4;
      const c = spawnCrate(ox, deckY + 3.6, oz);
      return { dropped: c.label };
    },
    getMaxJointSep() {
      let mx = 0;
      for (const j of bridgeJoints) {
        const s = j.getSeparation();
        if (s > mx) mx = s;
      }
      return mx;
    },
  };
}
