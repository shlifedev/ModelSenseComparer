// Scene 5: Articulated Ragdoll Rolling Down Static Trimesh Stairs
// Every joint enforces strict physiological limits: knees & elbows NEVER bend backward,
// neck/waist/shoulders/hips stay inside swing-twist cones!

import { buildStairsTriangles, makeBox, makeCapsule, makePlane, makeSphere, makeTrimesh } from '../physics/shapes.js';
import { BODY_STATIC } from '../physics/body.js';
import { qFromEulerXYZ } from '../math/quat.js';

export function buildScene5Ragdoll(world) {
  world.gravity = { x: 0, y: -9.81, z: 0 };
  world.substeps = 4;
  world.velocityIterations = 22;
  world.positionIterations = 6;
  world.jointPositionIterations = 20;
  world.allowSleep = true;
  world.sleepLinVel = 0.035;
  world.sleepAngVel = 0.035;
  world.sleepTime = 0.8;
  world.slop = 0.002;
  world.positionPercent = 0.42;
  world.broadphaseCellSize = 1.2;

  world.addBody(makePlane(0, 1, 0, 0), {
    type: BODY_STATIC,
    friction: 0.68,
    restitution: 0.05,
    color: [0.85, 0.87, 0.90, 1.0],
    material: 'studio',
    roughness: 0.84,
    noPick: true,
  });

  // Grand architectural static trimesh staircase descending along +X
  const steps = 14;
  const stepH = 0.30;
  const stepRun = 0.58;
  const startY = steps * stepH; // 4.20 m
  const stairTris = buildStairsTriangles({
    steps,
    width: 5.2,
    stepHeight: stepH,
    stepRun,
    startX: -1.5,
    startY,
    startZ: 0,
    includeLandingTop: 2.6,
    includeLandingBottom: 0,
    direction: 'x',
  });
  world.addBody(makeTrimesh(stairTris, 'ragdoll-stairs'), {
    type: BODY_STATIC,
    friction: 0.68,
    restitution: 0.06,
    color: [0.78, 0.76, 0.72, 1.0],
    material: 'stone',
    roughness: 0.66,
    metalness: 0.03,
    noPick: true,
    label: '계단 지형',
  });

  // Low side curbs visually framing the stairs (static)
  for (const zs of [-1, 1]) {
    world.addBody(makeBox(0.3, startY * 0.5 + 0.3, 0.14), {
      type: BODY_STATIC,
      pos: { x: -3.8, y: startY * 0.5 + 0.3, z: zs * 2.55 },
      color: [0.30, 0.34, 0.40, 1.0],
      material: 'metal',
      roughness: 0.35,
      metalness: 0.75,
      noPick: true,
    });
  }

  // Helper to spawn an articulated artist-mannequin ragdoll facing +X
  const allLimbs = [];
  const allJoints = [];
  const kneeJoints = [];
  const elbowJoints = [];

  function spawnRagdoll(ox, oy, oz) {
    const bodyCol = [0.91, 0.87, 0.80, 1.0];   // warm matte ceramic
    const accentCol = [0.24, 0.38, 0.52, 1.0]; // slate blue torso/pelvis
    const limbCol = [0.80, 0.44, 0.32, 1.0];   // terracotta forearms/shins
    const mat = { friction: 0.62, restitution: 0.06, linearDamping: 0.02, angularDamping: 0.08, material: 'ceramic', roughness: 0.48, metalness: 0.05 };

    // Pelvis (centered at oy)
    const pelvis = world.addBody(makeBox(0.14, 0.11, 0.19), {
      pos: { x: ox, y: oy, z: oz },
      mass: 9.0,
      color: accentCol,
      label: '골반',
      ...mat,
    });
    // Chest / Torso
    const chest = world.addBody(makeBox(0.15, 0.24, 0.22), {
      pos: { x: ox, y: oy + 0.38, z: oz },
      mass: 12.0,
      color: accentCol,
      label: '몸통',
      ...mat,
    });
    // Head (+ visor bar on +X front so orientation is unmistakable!)
    const head = world.addBody(makeSphere(0.145), {
      pos: { x: ox, y: oy + 0.80, z: oz },
      mass: 4.5,
      color: bodyCol,
      label: '머리',
      ...mat,
    });
    // Slight visor tint via separate visual child or distinct tag
    head.tag = 'ragdoll-head';

    // Arms (extending along +/- Z slightly angled down)
    const upperArmShape = makeCapsule(0.065, 0.14);
    const foreArmShape = makeCapsule(0.056, 0.13);
    const zArm = 0.29;
    const armQuat = qFromEulerXYZ(0, 0, 0);

    const lUpperArm = world.addBody(upperArmShape, {
      pos: { x: ox, y: oy + 0.41, z: oz - zArm },
      quat: armQuat,
      mass: 2.5,
      color: bodyCol,
      label: '왼 위팔',
      ...mat,
    });
    const lForeArm = world.addBody(foreArmShape, {
      pos: { x: ox, y: oy + 0.04, z: oz - zArm },
      quat: armQuat,
      mass: 1.8,
      color: limbCol,
      label: '왼 아래팔',
      ...mat,
    });
    const rUpperArm = world.addBody(upperArmShape, {
      pos: { x: ox, y: oy + 0.41, z: oz + zArm },
      quat: armQuat,
      mass: 2.5,
      color: bodyCol,
      label: '오른 위팔',
      ...mat,
    });
    const rForeArm = world.addBody(foreArmShape, {
      pos: { x: ox, y: oy + 0.04, z: oz + zArm },
      quat: armQuat,
      mass: 1.8,
      color: limbCol,
      label: '오른 아래팔',
      ...mat,
    });

    // Legs (extending downward along -Y; feet face +X!)
    const thighShape = makeCapsule(0.082, 0.17);
    const shinShape = makeCapsule(0.070, 0.17);
    const zLeg = 0.115;

    const lThigh = world.addBody(thighShape, {
      pos: { x: ox, y: oy - 0.36, z: oz - zLeg },
      mass: 5.5,
      color: bodyCol,
      label: '왼 허벅지',
      ...mat,
    });
    const lShin = world.addBody(shinShape, {
      pos: { x: ox, y: oy - 0.85, z: oz - zLeg },
      mass: 4.0,
      color: limbCol,
      label: '왼 정강이',
      ...mat,
    });
    const rThigh = world.addBody(thighShape, {
      pos: { x: ox, y: oy - 0.36, z: oz + zLeg },
      mass: 5.5,
      color: bodyCol,
      label: '오른 허벅지',
      ...mat,
    });
    const rShin = world.addBody(shinShape, {
      pos: { x: ox, y: oy - 0.85, z: oz + zLeg },
      mass: 4.0,
      color: limbCol,
      label: '오른 정강이',
      ...mat,
    });

    // Feet boxes pointing +X so knee bend direction reads visually in 1 second!
    const footShape = makeBox(0.11, 0.045, 0.068);
    const lFoot = world.addBody(footShape, {
      pos: { x: ox + 0.06, y: oy - 1.11, z: oz - zLeg },
      mass: 1.2,
      color: [0.22, 0.25, 0.30, 1.0],
      label: '왼 발',
      ...mat,
    });
    const rFoot = world.addBody(footShape, {
      pos: { x: ox + 0.06, y: oy - 1.11, z: oz + zLeg },
      mass: 1.2,
      color: [0.22, 0.25, 0.30, 1.0],
      label: '오른 발',
      ...mat,
    });

    const parts = [pelvis, chest, head, lUpperArm, lForeArm, rUpperArm, rForeArm, lThigh, lShin, rThigh, rShin, lFoot, rFoot];
    allLimbs.push(...parts);

    // Waist (BallJoint with strict cone & twist limits)
    allJoints.push(world.addBallJoint(
      pelvis, chest,
      { x: 0, y: 0.125, z: 0 },
      { x: 0, y: -0.255, z: 0 },
      { enableLimits: true, twistAxisA: { x: 0, y: 1, z: 0 }, maxConeAngle: 0.55, maxTwistAngle: 0.42, angularDamping: 0.35, tag: 'waist' },
    ));

    // Neck (BallJoint with strict cone & twist limits)
    allJoints.push(world.addBallJoint(
      chest, head,
      { x: 0, y: 0.26, z: 0 },
      { x: 0, y: -0.16, z: 0 },
      { enableLimits: true, twistAxisA: { x: 0, y: 1, z: 0 }, maxConeAngle: 0.62, maxTwistAngle: 0.65, angularDamping: 0.35, tag: 'neck' },
    ));

    // Shoulders (BallJoint with realistic cone & twist)
    allJoints.push(world.addBallJoint(
      chest, lUpperArm,
      { x: 0, y: 0.20, z: -0.24 },
      { x: 0, y: 0.17, z: 0.05 },
      { enableLimits: true, twistAxisA: { x: 0, y: -1, z: 0 }, maxConeAngle: 1.45, maxTwistAngle: 0.7, angularDamping: 0.25, tag: 'shoulder-L' },
    ));
    allJoints.push(world.addBallJoint(
      chest, rUpperArm,
      { x: 0, y: 0.20, z: 0.24 },
      { x: 0, y: 0.17, z: -0.05 },
      { enableLimits: true, twistAxisA: { x: 0, y: -1, z: 0 }, maxConeAngle: 1.45, maxTwistAngle: 0.7, angularDamping: 0.25, tag: 'shoulder-R' },
    ));

    // Elbows (HingeJoint around +Z: rotating forearm (0,-1,0) by +angle moves it toward +X FORWARD ONLY!)
    const lElbow = world.addHingeJoint(
      lUpperArm, lForeArm,
      { x: 0, y: -0.19, z: 0 },
      { x: 0, y: 0.18, z: 0 },
      { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 },
      { enableLimit: true, minAngle: 0.0, maxAngle: 2.35, enableMotor: true, motorSpeed: 0, maxMotorTorque: 0.8, tag: 'elbow-L' },
    );
    const rElbow = world.addHingeJoint(
      rUpperArm, rForeArm,
      { x: 0, y: -0.19, z: 0 },
      { x: 0, y: 0.18, z: 0 },
      { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 },
      { enableLimit: true, minAngle: 0.0, maxAngle: 2.35, enableMotor: true, motorSpeed: 0, maxMotorTorque: 0.8, tag: 'elbow-R' },
    );
    elbowJoints.push(lElbow, rElbow);
    allJoints.push(lElbow, rElbow);

    // Hips (BallJoint with realistic range)
    allJoints.push(world.addBallJoint(
      pelvis, lThigh,
      { x: 0, y: -0.11, z: -zLeg },
      { x: 0, y: 0.25, z: 0 },
      { enableLimits: true, twistAxisA: { x: 0, y: -1, z: 0 }, maxConeAngle: 1.15, maxTwistAngle: 0.5, angularDamping: 0.3, tag: 'hip-L' },
    ));
    allJoints.push(world.addBallJoint(
      pelvis, rThigh,
      { x: 0, y: -0.11, z: zLeg },
      { x: 0, y: 0.25, z: 0 },
      { enableLimits: true, twistAxisA: { x: 0, y: -1, z: 0 }, maxConeAngle: 1.15, maxTwistAngle: 0.5, angularDamping: 0.3, tag: 'hip-R' },
    ));

    // Knees (HingeJoint around +Z: rotating shin (0,-1,0) by -angle moves it toward -X BACKWARD ONLY! NEVER hyperextends!)
    const lKnee = world.addHingeJoint(
      lThigh, lShin,
      { x: 0, y: -0.25, z: 0 },
      { x: 0, y: 0.24, z: 0 },
      { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 },
      { enableLimit: true, minAngle: -2.25, maxAngle: 0.0, enableMotor: true, motorSpeed: 0, maxMotorTorque: 1.2, tag: 'knee-L' },
    );
    const rKnee = world.addHingeJoint(
      rThigh, rShin,
      { x: 0, y: -0.25, z: 0 },
      { x: 0, y: 0.24, z: 0 },
      { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 },
      { enableLimit: true, minAngle: -2.25, maxAngle: 0.0, enableMotor: true, motorSpeed: 0, maxMotorTorque: 1.2, tag: 'knee-R' },
    );
    kneeJoints.push(lKnee, rKnee);
    allJoints.push(lKnee, rKnee);

    // Ankles (tight hinge)
    allJoints.push(world.addHingeJoint(
      lShin, lFoot,
      { x: 0, y: -0.24, z: 0 },
      { x: -0.06, y: 0.02, z: 0 },
      { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 },
      { enableLimit: true, minAngle: -0.45, maxAngle: 0.45, enableMotor: true, motorSpeed: 0, maxMotorTorque: 0.6, tag: 'ankle-L' },
    ));
    allJoints.push(world.addHingeJoint(
      rShin, rFoot,
      { x: 0, y: -0.24, z: 0 },
      { x: -0.06, y: 0.02, z: 0 },
      { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 },
      { enableLimit: true, minAngle: -0.45, maxAngle: 0.45, enableMotor: true, motorSpeed: 0, maxMotorTorque: 0.6, tag: 'ankle-R' },
    ));

    // Disable torso-to-adjacent-limb spurious self collisions
    world._disablePairCollision(pelvis, lFoot);
    world._disablePairCollision(pelvis, rFoot);
    world._disablePairCollision(lUpperArm, rUpperArm);
    world._disablePairCollision(lThigh, rThigh);
    world._disablePairCollision(lShin, rShin);

    // Gentle forward tumble push right off the top stair edge!
    chest.vel.x = 3.2; chest.vel.y = 1.2;
    chest.angVel.z = -3.6;
    pelvis.vel.x = 2.6;
    head.vel.x = 3.8;
    return parts;
  }

  // Spawn primary hero ragdoll poised just above top landing
  spawnRagdoll(-2.2, startY + 1.45, 0);

  return {
    id: 5,
    title: '계단에서 구르는 래그돌',
    subtitle: '무릎·팔꿈치 힌지 한계 + 목·허리·어깨·고관절 원추·비틀림 한계로 역꺾임 방지',
    camera: {
      pos: { x: 4.5, y: 4.8, z: 10.5 },
      target: { x: 2.0, y: 2.0, z: 0 },
      fov: 45,
    },
    mood: 'studio',
    allLimbs,
    allJoints,
    kneeJoints,
    elbowJoints,
    actionLabel: '래그돌 한 번 더 밀기',
    triggerAction() {
      const chest = allLimbs[1];
      if (chest) {
        world.wakeAll();
        chest.applyImpulse(22, 16, 4, chest.pos.x, chest.pos.y, chest.pos.z);
        chest.angVel.z -= 4.0;
      }
      return { pushed: true };
    },
  };
}
