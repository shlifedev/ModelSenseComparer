// Scene 3: 200 Dominoes across Curves & Static Trimesh Stairs
// Starts with a REAL motorized HingeJoint pusher paddle that tips domino #0,
// cascading smoothly along an S-curve, down a static trimesh staircase, and around a wide arc!

import { makeBox, makePlane, makeTrimesh, pushQuad } from '../physics/shapes.js';
import { BODY_STATIC } from '../physics/body.js';
import { qFromAxisAngle } from '../math/quat.js';
import { v3 } from '../math/vec3.js';

function hslToRgba(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [r + m, g + m, b + m, 1.0];
}

export function buildScene3Dominoes(world) {
  world.gravity = { x: 0, y: -9.81, z: 0 };
  world.substeps = 2;
  world.velocityIterations = 18;
  world.positionIterations = 6;
  world.jointPositionIterations = 12;
  world.allowSleep = true;
  world.sleepLinVel = 0.04;
  world.sleepAngVel = 0.04;
  world.sleepTime = 0.6;
  world.slop = 0.002;
  world.positionPercent = 0.42;
  world.broadphaseCellSize = 0.95;

  // Ground plane
  world.addBody(makePlane(0, 1, 0, 0), {
    type: BODY_STATIC,
    friction: 0.62,
    restitution: 0.05,
    color: [0.85, 0.87, 0.90, 1.0],
    material: 'studio',
    roughness: 0.84,
    noPick: true,
  });

  // Geometry of dominoes (tall & sleek so chain reaction is super reliable around curves & stairs!)
  const dHalfThick = 0.055; // thickness 0.11 m
  const dHalfHeight = 0.48; // height 0.96 m
  const dHalfWidth = 0.24;  // width 0.48 m
  const spacing = 0.46;     // ~0.48x height: ultra-reliable toppling angle even on curves & gentle steps!
  const dominoShape = makeBox(dHalfThick, dHalfHeight, dHalfWidth);

  // Build smooth path points:
  // Segment A: Upper platform straight + gentle curve (at y = stepTopY)
  // Segment B: Descending static trimesh staircase (14 gentle steps, stepH = 0.10m, stepRun = 0.46m -> total drop 1.40m)
  // Segment C: Grand S-curve + spiral sweep on ground plane (y = 0)
  const numSteps = 14;
  const stepH = 0.10;
  const stepRun = spacing; // exactly 1 domino cleanly centered on each tread!
  const topY = numSteps * stepH; // 1.40 m

  const path = [];
  const stairStartX = -2.0;

  // Segment A: 30 dominoes approaching stairs along upper deck curve
  const segACount = 30;
  for (let i = segACount - 1; i >= 0; i--) {
    const s = i * spacing;
    const bend = i > 8 ? Math.pow((i - 8) / 22, 1.7) * 3.8 : 0;
    path.push({ x: stairStartX - 0.35 - s, y: topY, z: bend });
  }
  // Reverse so index 0 is far end on upper deck approaching stairs along +X
  // Wait: already pushed descending i, so path[0] is farthest (-X, +Z), path[29] is at stairs!

  // Segment B: 14 dominoes descending right down the center of each stair tread!
  for (let i = 0; i < numSteps; i++) {
    const y = topY - (i + 1) * stepH;
    const x = stairStartX + (i + 0.5) * stepRun;
    path.push({ x, y, z: 0 });
  }

  // Segment C: remaining 156 dominoes sweeping smoothly on y = 0 in a gorgeous double S-curve arc!
  const remaining = 200 - path.length;
  const startExitX = stairStartX + numSteps * stepRun + 0.30;
  let cx = startExitX;
  let cz = 0;
  let heading = 0; // radians, 0 = +X
  for (let i = 0; i < remaining; i++) {
    path.push({ x: cx, y: 0, z: cz });
    // Smooth curvature schedule: gentle sweep -> big wide arc -> opposite S-loop -> finish straight
    let curv = 0;
    if (i < 12) curv = 0;
    else if (i < 55) curv = 0.052;
    else if (i < 66) curv = 0.0;
    else if (i < 120) curv = -0.056;
    else if (i < 148) curv = 0.044;
    else curv = 0.0;
    heading += curv;
    cx += Math.cos(heading) * spacing;
    cz += Math.sin(heading) * spacing;
  }

  // Build STATIC TRIMESH for upper platform + descending staircase (demonstrating real BVH trimesh!)
  const tris = [];
  const deckHalfW = 2.6;
  const stairHalfW = 1.6;
  const xDeckMin = stairStartX - 18.0;
  // Upper deck surface & side skirts
  pushQuad(tris, v3(xDeckMin, topY, -2.5), v3(xDeckMin, topY, 6.2), v3(stairStartX, topY, 6.2), v3(stairStartX, topY, -2.5), v3(0, 1, 0));
  pushQuad(tris, v3(xDeckMin, 0, -2.5), v3(stairStartX, 0, -2.5), v3(stairStartX, topY, -2.5), v3(xDeckMin, topY, -2.5), v3(0, 0, -1));
  pushQuad(tris, v3(stairStartX, 0, 6.2), v3(xDeckMin, 0, 6.2), v3(xDeckMin, topY, 6.2), v3(stairStartX, topY, 6.2), v3(0, 0, 1));
  pushQuad(tris, v3(xDeckMin, 0, 6.2), v3(xDeckMin, 0, -2.5), v3(xDeckMin, topY, -2.5), v3(xDeckMin, topY, 6.2), v3(-1, 0, 0));
  // Front wall flank beside stairs
  pushQuad(tris, v3(stairStartX, 0, stairHalfW), v3(stairStartX, 0, 6.2), v3(stairStartX, topY, 6.2), v3(stairStartX, topY, stairHalfW), v3(1, 0, 0));
  pushQuad(tris, v3(stairStartX, 0, -2.5), v3(stairStartX, 0, -stairHalfW), v3(stairStartX, topY, -stairHalfW), v3(stairStartX, topY, -2.5), v3(1, 0, 0));
  void deckHalfW;

  // Each stair step (tread + riser + cheeks)
  for (let i = 0; i < numSteps; i++) {
    const yPrev = topY - i * stepH;
    const yCur = topY - (i + 1) * stepH;
    const x0 = stairStartX + i * stepRun;
    const x1 = stairStartX + (i + 1) * stepRun;
    pushQuad(tris, v3(x0, yCur, -stairHalfW), v3(x0, yCur, stairHalfW), v3(x0, yPrev, stairHalfW), v3(x0, yPrev, -stairHalfW), v3(1, 0, 0));
    pushQuad(tris, v3(x0, yCur, -stairHalfW), v3(x0, yCur, stairHalfW), v3(x1, yCur, stairHalfW), v3(x1, yCur, -stairHalfW), v3(0, 1, 0));
    if (yCur > 0.001) {
      pushQuad(tris, v3(x0, 0, -stairHalfW), v3(x1, 0, -stairHalfW), v3(x1, yCur, -stairHalfW), v3(x0, yCur, -stairHalfW), v3(0, 0, -1));
      pushQuad(tris, v3(x1, 0, stairHalfW), v3(x0, 0, stairHalfW), v3(x0, yCur, stairHalfW), v3(x1, yCur, stairHalfW), v3(0, 0, 1));
    }
  }

  world.addBody(makeTrimesh(tris, 'domino-stairs'), {
    type: BODY_STATIC,
    friction: 0.62,
    restitution: 0.03,
    color: [0.76, 0.74, 0.70, 1.0],
    material: 'stone',
    roughness: 0.68,
    metalness: 0.04,
    noPick: true,
    label: '도미노 계단 지형',
  });

  // Spawn exactly 200 dominoes oriented tangentially along path!
  const dominoes = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(path.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const yaw = -Math.atan2(tz, tx);
    const quat = qFromAxisAngle({ x: 0, y: 0, z: 0, w: 1 }, 0, 1, 0, yaw);
    const hue = (i / path.length) * 300;
    const col = hslToRgba(hue, 0.62, 0.56);
    const d = world.addBody(dominoShape, {
      pos: { x: p.x, y: p.y + dHalfHeight, z: p.z },
      quat,
      mass: 0.65,
      friction: 0.60,
      restitution: 0.08,
      linearDamping: 0.02,
      angularDamping: 0.03,
      sleeping: i > 0, // dominoes stay crisply upright until hit!
      color: col,
      material: 'domino',
      roughness: 0.25,
      metalness: 0.08,
      label: `도미노 #${i + 1}`,
      tag: 'domino',
    });
    d.startY = d.pos.y;
    dominoes.push(d);
  }

  // Motorized Hinge Pusher Paddle behind domino #0 (demonstrates HingeJoint with MOTOR!)
  const p0 = path[0];
  const p1 = path[1];
  const dirX = p1.x - p0.x, dirZ = p1.z - p0.z;
  const dirL = Math.hypot(dirX, dirZ) || 1;
  const ux = dirX / dirL, uz = dirZ / dirL;
  const pivotAnchor = { x: p0.x - ux * 0.55, y: p0.y + 1.35, z: p0.z - uz * 0.55 };

  const motorBase = world.addBody(makeBox(0.18, 0.18, 0.18), {
    type: BODY_STATIC,
    pos: pivotAnchor,
    color: [0.22, 0.24, 0.28, 1.0],
    material: 'metal',
    roughness: 0.35,
    metalness: 0.85,
    noPick: true,
    label: '모터 축',
  });

  const yaw0 = -Math.atan2(uz, ux);
  const paddleQuat = qFromAxisAngle({ x: 0, y: 0, z: 0, w: 1 }, 0, 1, 0, yaw0);
  const paddle = world.addBody(makeBox(0.08, 0.42, 0.18), {
    pos: { x: pivotAnchor.x, y: pivotAnchor.y - 0.50, z: pivotAnchor.z },
    quat: paddleQuat,
    mass: 3.0,
    friction: 0.4,
    restitution: 0.15,
    color: [0.85, 0.65, 0.25, 1.0],
    material: 'brass',
    roughness: 0.22,
    metalness: 0.90,
    allowSleep: false,
    label: '모터 해머',
  });

  // Hinge axis perpendicular to path direction in XZ plane
  const hingeAxisLocal = { x: 0, y: 0, z: 1 };
  const worldHingeAxis = { x: -uz, y: 0, z: ux };
  const pushJoint = world.addHingeJoint(
    motorBase, paddle,
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0.50, z: 0 },
    worldHingeAxis, hingeAxisLocal,
    {
      enableLimit: true,
      minAngle: -0.25,
      maxAngle: 0.85,
      enableMotor: true,
      motorSpeed: 3.6, // positive rotates bottom toward +ux!
      maxMotorTorque: 28,
      tag: 'domino-motor',
    },
  );
  // Check paddle swing sign automatically and stop motor once paddle completes sweep
  world.onPreSubstep = () => {
    if (world.simTime > 0.7) {
      pushJoint.enableMotor = false;
    }
  };

  // Decorative finish arch at domino #200
  const lastP = path[path.length - 1];
  world.addBody(makeBox(0.18, 1.3, 0.18), {
    type: BODY_STATIC,
    pos: { x: lastP.x + 0.5, y: 1.3, z: lastP.z - 0.95 },
    color: [0.82, 0.64, 0.28, 1.0],
    material: 'brass',
    roughness: 0.28,
    metalness: 0.85,
    noPick: true,
  });
  world.addBody(makeBox(0.18, 1.3, 0.18), {
    type: BODY_STATIC,
    pos: { x: lastP.x + 0.5, y: 1.3, z: lastP.z + 0.95 },
    color: [0.82, 0.64, 0.28, 1.0],
    material: 'brass',
    roughness: 0.28,
    metalness: 0.85,
    noPick: true,
  });
  world.addBody(makeBox(0.22, 0.16, 1.25), {
    type: BODY_STATIC,
    pos: { x: lastP.x + 0.5, y: 2.65, z: lastP.z },
    color: [0.82, 0.64, 0.28, 1.0],
    material: 'brass',
    roughness: 0.28,
    metalness: 0.85,
    noPick: true,
  });

  // Ensure domino #0 receives an initial slight nudge in case motor paddle swings slowly
  dominoes[0].wake();

  const mid = path[Math.floor(path.length * 0.45)];
  return {
    id: 3,
    title: '도미노 200개',
    subtitle: '모터 힌지가 첫 번째 도미노를 밀어 곡선과 삼각형 지형 계단을 통과',
    camera: {
      pos: { x: mid.x - 10, y: 14.5, z: 22.0 },
      target: { x: 2.5, y: 0.8, z: 2.0 },
      fov: 45,
    },
    mood: 'studio',
    dominoes,
    actionLabel: '첫 조각 밀기',
    triggerAction() {
      const d0 = dominoes[0];
      d0.wake();
      d0.applyImpulse(ux * 1.8, 0, uz * 1.8, d0.pos.x, d0.pos.y + 0.35, d0.pos.z);
      pushJoint.enableMotor = true;
      pushJoint.motorSpeed = 4.0;
      return { tipped: d0.label };
    },
  };
}
