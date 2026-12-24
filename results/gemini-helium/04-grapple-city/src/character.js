// Stylized articulated procedural courier rig with:
// - Analytical 2-bone arm IK (rope hand locked EXACTLY to rope start point!)
// - Analytical 2-bone leg bend / knee compression on landing & running stride
// - Acceleration-driven torso/pelvis lean & roll
// - 8-segment Verlet physics scarf flowing in velocity wind
// - Multi-segment rope renderer (with wrap corner sparks & grapple claw head)
// - Particle bursts (latch sparks, wall sparks, landing dust) + speed ribbons
// - Translucent PB Ghost runner

import * as THREE from 'three';
import { STATE } from './physics.js';
import { clamp, damp, dampAngle } from './rng.js';

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _qTmp = new THREE.Quaternion();
const _qTmp2 = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();

// Solve 2-bone IK in world space: places limb segment A (shoulder/hip)->B (elbow/knee)->C (hand/foot)
function orientLimbSegment(mesh, a, b, radiusScale = 1) {
  _vD.subVectors(b, a);
  const len = _vD.length();
  if (len < 1e-4) return;
  mesh.position.copy(a).addScaledVector(_vD, 0.5);
  _vD.divideScalar(len);
  mesh.quaternion.setFromUnitVectors(_vUp, _vD);
  mesh.scale.set(radiusScale, len, radiusScale);
}

function solveTwoBoneIK(root, target, l1, l2, poleDir, outMid, outEnd) {
  _vA.subVectors(target, root);
  let dist = _vA.length();
  const maxReach = l1 + l2 - 0.002;
  const minReach = Math.abs(l1 - l2) + 0.002;
  if (dist < 1e-5) {
    outMid.copy(root).addScaledVector(poleDir, l1);
    outEnd.copy(root);
    return;
  }
  const dir = _vB.copy(_vA).divideScalar(dist);
  if (dist > maxReach) {
    dist = maxReach;
    outEnd.copy(root).addScaledVector(dir, maxReach);
  } else {
    if (dist < minReach) dist = minReach;
    outEnd.copy(target);
  }
  // Law of cosines for elbow/knee bend angle
  const cosAngle = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));
  // Orthonormalize pole vector against dir
  const dot = poleDir.dot(dir);
  _vC.copy(poleDir).addScaledVector(dir, -dot);
  if (_vC.lengthSq() < 1e-5) _vC.set(0, -1, 0).addScaledVector(dir, -dir.y);
  _vC.normalize();

  outMid.copy(root)
    .addScaledVector(dir, l1 * cosAngle)
    .addScaledVector(_vC, l1 * sinAngle);
}

export function createCharacterRig(isGhost = false) {
  const root = new THREE.Group();

  const jacketMat = isGhost
    ? new THREE.MeshBasicMaterial({ color: '#38f2ff', transparent: true, opacity: 0.42, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: '#e64938', roughness: 0.55, metalness: 0.15 });
  const pantsMat = isGhost
    ? new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.34, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.72, metalness: 0.12 });
  const trimMat = isGhost
    ? new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.65, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4, metalness: 0.2 });
  const darkMat = isGhost
    ? new THREE.MeshBasicMaterial({ color: '#0ea5e9', transparent: true, opacity: 0.4, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.6 });
  const visorMat = isGhost
    ? new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 })
    : new THREE.MeshBasicMaterial({ color: '#38f2ff' });
  const skinMat = isGhost ? pantsMat : new THREE.MeshStandardMaterial({ color: '#e6b89c', roughness: 0.65 });

  // Torso group (positioned dynamically in world space for seamless lean/roll/hang)
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.21), pantsMat);
  pelvis.position.set(0, 0, 0);
  bodyGroup.add(pelvis);

  // Jacket Torso (tapered V athletic chest!)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.48, 8), jacketMat);
  torso.scale.set(1.18, 1, 0.72);
  torso.position.set(0, 0.30, 0);
  bodyGroup.add(torso);

  // White harness chest strap & pack
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.30), trimMat);
  strap.position.set(0, 0.32, 0.01);
  bodyGroup.add(strap);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.12), darkMat);
  pack.position.set(0, 0.31, -0.17);
  bodyGroup.add(pack);

  const packGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.02), visorMat);
  packGlow.position.set(0, 0.34, -0.235);
  bodyGroup.add(packGlow);

  // Collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.1, 8), trimMat);
  collar.position.set(0, 0.56, 0);
  bodyGroup.add(collar);

  // Helmet Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.70, 0.02);
  bodyGroup.add(headGroup);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), darkMat);
  head.scale.set(0.95, 1.05, 1.08);
  headGroup.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.075, 0.12), visorMat);
  visor.position.set(0, 0.01, 0.11);
  headGroup.add(visor);
  const capStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.24), jacketMat);
  capStripe.position.set(0, 0.15, -0.01);
  headGroup.add(capStripe);

  // Shoulder & hip local attachment sockets (bodyGroup +Z forward => local -X is screen-right!)
  const shoulderOffL = new THREE.Vector3(0.26, 0.48, 0);
  const shoulderOffR = new THREE.Vector3(-0.26, 0.48, 0);
  const hipOffL = new THREE.Vector3(0.11, -0.06, 0);
  const hipOffR = new THREE.Vector3(-0.11, -0.06, 0);

  // Limbs positioned in WORLD space each frame via 2-bone IK!
  const limbsGroup = new THREE.Group();
  root.add(limbsGroup);

  function makeLimbTube(mat, topR, botR) {
    return new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, 1, 7), mat);
  }
  const upperArmL = makeLimbTube(jacketMat, 0.065, 0.055);
  const foreArmL = makeLimbTube(trimMat, 0.054, 0.044);
  const upperArmR = makeLimbTube(jacketMat, 0.065, 0.055);
  const foreArmR = makeLimbTube(trimMat, 0.054, 0.044);

  const thighL = makeLimbTube(pantsMat, 0.088, 0.066);
  const shinL = makeLimbTube(pantsMat, 0.064, 0.05);
  const thighR = makeLimbTube(pantsMat, 0.088, 0.066);
  const shinR = makeLimbTube(pantsMat, 0.064, 0.05);

  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), darkMat);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), darkMat);
  const elbowL = new THREE.Mesh(new THREE.SphereGeometry(0.054, 7, 7), trimMat);
  const elbowR = new THREE.Mesh(new THREE.SphereGeometry(0.054, 7, 7), trimMat);
  const kneeL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 7), darkMat);
  const kneeR = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 7), darkMat);
  const footL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.24), trimMat);
  const footR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.24), trimMat);

  // Grapple wrist emitters glow cyan
  const gauntletR = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 6, 12), visorMat);
  const gauntletL = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 6, 12), visorMat);

  limbsGroup.add(
    upperArmL, foreArmL, upperArmR, foreArmR,
    thighL, shinL, thighR, shinR,
    handL, handR, elbowL, elbowR, kneeL, kneeR,
    footL, footR, gauntletL, gauntletR
  );

  // Flowing Verlet Scarf (8 nodes => smooth ribbon!)
  const scarfCount = 8;
  const scarfNodes = [];
  for (let i = 0; i < scarfCount; i++) {
    scarfNodes.push({
      x: 0, y: 65, z: -270,
      px: 0, py: 65, pz: -270,
    });
  }
  const scarfSegGeo = new THREE.PlaneGeometry(1, 1, scarfCount - 1, 1);
  const scarfMat = isGhost
    ? new THREE.MeshBasicMaterial({ color: '#38f2ff', side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
    : new THREE.MeshStandardMaterial({ color: '#ff7043', side: THREE.DoubleSide, roughness: 0.6 });
  const scarfMesh = new THREE.Mesh(scarfSegGeo, scarfMat);
  scarfMesh.frustumCulled = false;
  root.add(scarfMesh);

  // Rope visual (supports up to 7 multi-segment corner wraps!) — sleek taut wire
  const ropeGroup = new THREE.Group();
  const maxRopeSegs = 7;
  const ropeSegGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 6);
  const ropeMat = isGhost
    ? new THREE.MeshBasicMaterial({ color: '#38f2ff', transparent: true, opacity: 0.35 })
    : new THREE.MeshBasicMaterial({ color: '#f1f5f9' });
  const ropeGlowGeo = new THREE.CylinderGeometry(0.058, 0.058, 1, 6);
  const ropeGlowMat = new THREE.MeshBasicMaterial({
    color: '#38e8ff',
    transparent: true,
    opacity: isGhost ? 0.12 : 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ropeSegs = [];
  const ropeGlows = [];
  for (let i = 0; i < maxRopeSegs; i++) {
    const s = new THREE.Mesh(ropeSegGeo, ropeMat);
    const g = new THREE.Mesh(ropeGlowGeo, ropeGlowMat);
    s.visible = false;
    g.visible = false;
    ropeGroup.add(s, g);
    ropeSegs.push(s);
    ropeGlows.push(g);
  }
  // Grapple claw head attached to anchors[0] & corner wrap nodes
  const hookHead = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({ color: isGhost ? '#38f2ff' : '#ffd166' })
  );
  hookHead.visible = false;
  ropeGroup.add(hookHead);
  const wrapSpheres = [];
  for (let i = 0; i < 6; i++) {
    const ws = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 7, 7),
      new THREE.MeshBasicMaterial({ color: '#38f2ff' })
    );
    ws.visible = false;
    ropeGroup.add(ws);
    wrapSpheres.push(ws);
  }
  root.add(ropeGroup);

  // Subtle dynamic ground contact shadow blob
  let shadowBlob = null;
  if (!isGhost) {
    const sbGeo = new THREE.CircleGeometry(0.75, 16);
    sbGeo.rotateX(-Math.PI / 2);
    const sbMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.34, depthWrite: false });
    shadowBlob = new THREE.Mesh(sbGeo, sbMat);
    root.add(shadowBlob);
  }

  // Smoothed animation state
  const anim = {
    yaw: Math.PI,
    pitch: 0,
    roll: 0,
    smoothAx: 0,
    smoothAy: 0,
    smoothAz: 0,
    gaitPhase: 0,
    hangBlend: 0,
    rollAngle: 0,
    lastRopeHandPos: new THREE.Vector3(),
    scarfInit: false,
  };

  // Pre-allocated temp vectors for zero-GC update
  const sL = new THREE.Vector3(), sR = new THREE.Vector3();
  const hL = new THREE.Vector3(), hR = new THREE.Vector3();
  const targetHL = new THREE.Vector3(), targetHR = new THREE.Vector3();
  const targetFL = new THREE.Vector3(), targetFR = new THREE.Vector3();
  const poleArmL = new THREE.Vector3(), poleArmR = new THREE.Vector3();
  const poleLegL = new THREE.Vector3(), poleLegR = new THREE.Vector3();
  const midAL = new THREE.Vector3(), endAL = new THREE.Vector3();
  const midAR = new THREE.Vector3(), endAR = new THREE.Vector3();
  const midLL = new THREE.Vector3(), endLL = new THREE.Vector3();
  const midLR = new THREE.Vector3(), endLR = new THREE.Vector3();
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), upV = new THREE.Vector3();
  const ropeDir = new THREE.Vector3();
  const torsoPos = new THREE.Vector3();

  function updateScarf(anchorPos, vx, vy, vz, dt) {
    if (!anim.scarfInit) {
      for (let i = 0; i < scarfCount; i++) {
        const n = scarfNodes[i];
        n.x = n.px = anchorPos.x - fwd.x * i * 0.135;
        n.y = n.py = anchorPos.y - i * 0.025;
        n.z = n.pz = anchorPos.z - fwd.z * i * 0.135;
      }
      anim.scarfInit = true;
    }
    const segLen = 0.135;
    // Pin node 0 to neck collar
    scarfNodes[0].x = scarfNodes[0].px = anchorPos.x;
    scarfNodes[0].y = scarfNodes[0].py = anchorPos.y;
    scarfNodes[0].z = scarfNodes[0].pz = anchorPos.z;
    const t = performance.now() * 0.008;
    const spd = Math.hypot(vx, vy, vz);
    const windDirX = spd > 1 ? -vx / spd : -fwd.x;
    const windDirY = spd > 1 ? clamp(-vy / spd * 0.16, -0.14, 0.14) : -0.12;
    const windDirZ = spd > 1 ? -vz / spd : -fwd.z;
    const windStrength = clamp(0.22 + spd * 0.014, 0.22, 0.82);

    for (let i = 1; i < scarfCount; i++) {
      const n = scarfNodes[i];
      const nvx = (n.x - n.px) * 0.78;
      const nvy = (n.y - n.py) * 0.78;
      const nvz = (n.z - n.pz) * 0.78;
      n.px = n.x; n.py = n.y; n.pz = n.z;
      const flutter = Math.sin(t * 2.1 + i * 0.95) * (0.018 + clamp(spd / 45, 0, 1) * 0.035);
      // Stream gracefully backward along airflow (never stiff upward plank during fall!)
      n.x += nvx + windDirX * windStrength * 0.09 + right.x * flutter;
      n.y += nvy + (windDirY * windStrength * 0.06) - 0.008 + flutter * 0.25;
      n.z += nvz + windDirZ * windStrength * 0.09 + right.z * flutter;
    }
    // Distance constraints
    for (let iter = 0; iter < 5; iter++) {
      for (let i = 1; i < scarfCount; i++) {
        const a = scarfNodes[i - 1];
        const b = scarfNodes[i];
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        const diff = (d - segLen) / d;
        b.x -= dx * diff;
        b.y -= dy * diff;
        b.z -= dz * diff;
      }
    }
    // Update ribbon geometry vertices (sleek tapered pennant width)
    const posAttr = scarfMesh.geometry.attributes.position;
    for (let i = 0; i < scarfCount; i++) {
      const n = scarfNodes[i];
      const w = 0.092 * (1 - i * 0.115);
      posAttr.setXYZ(i, n.x + right.x * w, n.y + 0.025, n.z + right.z * w);
      posAttr.setXYZ(i + scarfCount, n.x - right.x * w, n.y - 0.025, n.z - right.z * w);
    }
    posAttr.needsUpdate = true;
    scarfMesh.geometry.computeVertexNormals();
  }

  function update(p, dt) {
    const hSpd = Math.hypot(p.vx, p.vz);
    const spd = Math.hypot(p.vx, p.vy, p.vz);

    // Smooth acceleration in world space (clamped so snaps never twitch limbs)
    const rawAx = clamp(p.ax || 0, -45, 45);
    const rawAy = clamp(p.ay || 0, -45, 45);
    const rawAz = clamp(p.az || 0, -45, 45);
    anim.smoothAx = damp(anim.smoothAx, rawAx, 7, dt);
    anim.smoothAy = damp(anim.smoothAy, rawAy, 7, dt);
    anim.smoothAz = damp(anim.smoothAz, rawAz, 7, dt);

    // Orientation basis from smoothed yaw
    anim.yaw = dampAngle(anim.yaw, p.facingYaw ?? Math.PI, 14, dt);
    const sy = Math.sin(anim.yaw);
    const cy = Math.cos(anim.yaw);
    fwd.set(sy, 0, cy);
    // Right-handed screen-right basis: fwd x up = (-cos(y), 0, sin(y))
    right.set(-cy, 0, sy);

    // Local forward & lateral acceleration for physical lean & bank!
    const localForwardAcc = anim.smoothAx * fwd.x + anim.smoothAz * fwd.z;
    const localSideAcc = anim.smoothAx * right.x + anim.smoothAz * right.z;

    let targetPitch = clamp(localForwardAcc * 0.015 + hSpd * 0.008, -0.35, 0.55);
    let targetRoll = clamp(localSideAcc * 0.022, -0.52, 0.52);

    // State-specific torso pitch/roll
    const isHanging = Boolean(p.ropeActive && p.anchors && p.anchors.length > 0);
    anim.hangBlend = damp(anim.hangBlend, isHanging ? 1 : 0, 14, dt);

    if (p.state === STATE.DIVE) {
      targetPitch = 1.65; // dramatic aerodynamic head-first dive!
      targetRoll *= 0.4;
    } else if (p.state === STATE.WALLRUN) {
      targetPitch = 0.28;
      targetRoll = (p.wallSide || 1) * 0.48; // lean away from wall!
    } else if (p.state === STATE.DASH) {
      targetPitch = 1.15;
    } else if (p.state === STATE.ROLL) {
      anim.rollAngle += dt * 15.5;
      targetPitch = anim.rollAngle;
      targetRoll = 0;
    } else {
      anim.rollAngle = 0;
      if (isHanging) {
        // Centripetal pitch & sway during true pendulum swing!
        targetPitch = clamp(localForwardAcc * 0.018 + (-p.vy * 0.012) + 0.22, -0.5, 0.72);
        targetRoll = clamp(localSideAcc * 0.025, -0.62, 0.62);
      }
    }

    if (p.state === STATE.ROLL) {
      anim.pitch = anim.rollAngle;
    } else {
      anim.pitch = damp(anim.pitch, targetPitch, 10, dt);
    }
    anim.roll = damp(anim.roll, targetRoll, 10, dt);

    // Compute rope direction if active
    let activePivot = null;
    if (isHanging) {
      activePivot = p.anchors[p.anchors.length - 1];
      ropeDir.set(activePivot.x - p.x, activePivot.y - p.y, activePivot.z - p.z);
      const rLen = ropeDir.length();
      if (rLen > 1e-4) ropeDir.divideScalar(rLen);
      else ropeDir.set(0, 1, 0);
    } else {
      ropeDir.set(0, 1, 0);
    }

    // Torso center:
    // On ground/air: centered around p.y - 0.14 - landingSquash * 0.36 (deep knee bend!).
    // When hanging on rope: shift torso down & slightly behind ropeDir so the grappling HAND lands LITERALLY at p!
    const squashDrop = p.landingSquash * 0.38;
    const rollDrop = p.state === STATE.ROLL ? 0.32 : 0;
    const baseTorsoX = p.x;
    const baseTorsoY = p.y - 0.14 - squashDrop - rollDrop;
    const baseTorsoZ = p.z;
    const hangX = p.x - ropeDir.x * 0.68 - right.x * (p.swingArm || 1) * 0.14;
    const hangY = p.y - ropeDir.y * 0.68 - 0.22;
    const hangZ = p.z - ropeDir.z * 0.68 - right.z * (p.swingArm || 1) * 0.14;

    torsoPos.set(
      baseTorsoX + (hangX - baseTorsoX) * anim.hangBlend,
      baseTorsoY + (hangY - baseTorsoY) * anim.hangBlend,
      baseTorsoZ + (hangZ - baseTorsoZ) * anim.hangBlend
    );

    bodyGroup.position.copy(torsoPos);
    bodyGroup.rotation.order = 'YXZ';
    bodyGroup.rotation.set(anim.pitch, anim.yaw, anim.roll);

    // Sync exact world positions of shoulder/hip sockets
    bodyGroup.updateMatrixWorld(true);
    sL.copy(shoulderOffL).applyMatrix4(bodyGroup.matrixWorld);
    sR.copy(shoulderOffR).applyMatrix4(bodyGroup.matrixWorld);
    hL.copy(hipOffL).applyMatrix4(bodyGroup.matrixWorld);
    hR.copy(hipOffR).applyMatrix4(bodyGroup.matrixWorld);

    // Extract rotated torso up vector for pole hints
    upV.set(0, 1, 0).applyQuaternion(bodyGroup.quaternion);

    // Running gait phase
    if (p.grounded || p.state === STATE.WALLRUN) {
      anim.gaitPhase += dt * Math.max(2.5, hSpd * 0.92);
    } else {
      anim.gaitPhase += dt * 3.0;
    }
    const ph = anim.gaitPhase;

    // -------------------------------------------------------------
    // TARGET HAND & FOOT POSITIONS (per movement state!)
    // -------------------------------------------------------------
    const armLen1 = 0.34, armLen2 = 0.34;
    const legLen1 = 0.42, legLen2 = 0.42;

    const useRightRope = (p.swingArm || 1) > 0;
    const exactHandPos = _vD.set(p.x, p.y, p.z); // EXACT physics rope point!

    if (p.state === STATE.GROUND && hSpd > 1.2) {
      // Athletic running stride with opposite arm swing
      const swing = Math.sin(ph);
      const liftL = Math.max(0, Math.cos(ph)) * 0.28;
      const liftR = Math.max(0, -Math.cos(ph)) * 0.28;
      const stride = clamp(hSpd / 12, 0.25, 1.0) * 0.42;

      targetFL.set(p.x + right.x * -0.14 + fwd.x * swing * stride, p.groundY + 0.06 + liftL, p.z + right.z * -0.14 + fwd.z * swing * stride);
      targetFR.set(p.x + right.x * 0.14 - fwd.x * swing * stride, p.groundY + 0.06 + liftR, p.z + right.z * 0.14 - fwd.z * swing * stride);

      targetHL.copy(sL).addScaledVector(fwd, -swing * 0.34).addScaledVector(upV, -0.35 + Math.abs(swing) * 0.12).addScaledVector(right, -0.1);
      targetHR.copy(sR).addScaledVector(fwd, swing * 0.34).addScaledVector(upV, -0.35 + Math.abs(swing) * 0.12).addScaledVector(right, 0.1);
    } else if (p.state === STATE.GROUND) {
      // Balanced idle stance with subtle breathing + landing squat
      const breath = Math.sin(performance.now() * 0.003) * 0.02;
      targetFL.set(p.x + right.x * -0.15 + fwd.x * 0.06, p.groundY + 0.05, p.z + right.z * -0.15 + fwd.z * 0.06);
      targetFR.set(p.x + right.x * 0.15 - fwd.x * 0.06, p.groundY + 0.05, p.z + right.z * 0.15 - fwd.z * 0.06);
      targetHL.copy(sL).addScaledVector(upV, -0.52 + breath).addScaledVector(right, -0.09);
      targetHR.copy(sR).addScaledVector(upV, -0.52 + breath).addScaledVector(right, 0.09);
    } else if (p.state === STATE.ROLL) {
      // Tight somersault tuck
      targetFL.copy(hL).addScaledVector(fwd, 0.24).addScaledVector(upV, -0.22);
      targetFR.copy(hR).addScaledVector(fwd, 0.24).addScaledVector(upV, -0.22);
      targetHL.copy(sL).addScaledVector(fwd, 0.26).addScaledVector(upV, -0.3);
      targetHR.copy(sR).addScaledVector(fwd, 0.26).addScaledVector(upV, -0.3);
    } else if (p.state === STATE.WALLRUN) {
      const swing = Math.sin(ph * 1.4);
      const wallSide = p.wallSide || 1;
      targetFL.copy(hL).addScaledVector(fwd, swing * 0.45).addScaledVector(right, wallSide * 0.2).addScaledVector(upV, -0.55 + Math.max(0, -swing) * 0.25);
      targetFR.copy(hR).addScaledVector(fwd, -swing * 0.45).addScaledVector(right, wallSide * 0.2).addScaledVector(upV, -0.55 + Math.max(0, swing) * 0.25);
      targetHL.copy(sL).addScaledVector(fwd, -swing * 0.35).addScaledVector(right, -0.18).addScaledVector(upV, -0.25);
      targetHR.copy(sR).addScaledVector(fwd, swing * 0.35).addScaledVector(right, 0.18).addScaledVector(upV, -0.25);
    } else if (p.state === STATE.DIVE) {
      // Sleek head-first dive streamline
      targetHL.copy(sL).addScaledVector(fwd, 0.2).addScaledVector(right, -0.26).addScaledVector(upV, -0.45);
      targetHR.copy(sR).addScaledVector(fwd, 0.2).addScaledVector(right, 0.26).addScaledVector(upV, -0.45);
      targetFL.copy(hL).addScaledVector(upV, -0.78).addScaledVector(fwd, -0.14);
      targetFR.copy(hR).addScaledVector(upV, -0.72).addScaledVector(fwd, -0.28);
    } else if (p.state === STATE.DASH) {
      targetHR.copy(sR).addScaledVector(upV, 0.56).addScaledVector(fwd, 0.24);
      targetHL.copy(sL).addScaledVector(upV, -0.44).addScaledVector(right, -0.2);
      targetFL.copy(hL).addScaledVector(upV, -0.52).addScaledVector(fwd, 0.26);
      targetFR.copy(hR).addScaledVector(upV, -0.74).addScaledVector(fwd, -0.22);
    } else if (isHanging) {
      // Dynamic superhero swing! Grappling hand LOCKED to exact rope point (p.x, p.y, p.z)!
      const tuck = p.reeling ? 0.38 : clamp(spd / 55, 0.08, 0.42);
      targetFL.copy(hL).addScaledVector(fwd, 0.38 * tuck - 0.18).addScaledVector(upV, -0.72 + tuck * 0.38);
      targetFR.copy(hR).addScaledVector(fwd, -0.22 + tuck * 0.12).addScaledVector(upV, -0.54 + tuck * 0.28);
      if (useRightRope) {
        targetHR.copy(exactHandPos);
        // Counterbalance free arm wide for epic silhouette
        targetHL.copy(sL).addScaledVector(right, -0.42).addScaledVector(fwd, -0.25).addScaledVector(upV, -0.18);
      } else {
        targetHL.copy(exactHandPos);
        targetHR.copy(sR).addScaledVector(right, 0.42).addScaledVector(fwd, -0.25).addScaledVector(upV, -0.18);
      }
    } else {
      // Freefall airborne dynamic pose
      const vyFactor = clamp(p.vy / 24, -1, 1);
      targetFL.copy(hL).addScaledVector(fwd, 0.18).addScaledVector(upV, -0.62 - vyFactor * 0.08);
      targetFR.copy(hR).addScaledVector(fwd, -0.22).addScaledVector(upV, -0.48 + vyFactor * 0.1);
      targetHL.copy(sL).addScaledVector(right, -0.34).addScaledVector(upV, -0.22 - vyFactor * 0.18);
      targetHR.copy(sR).addScaledVector(right, 0.34).addScaledVector(upV, -0.22 - vyFactor * 0.18);
    }

    // Pole hints: elbows bend backward/downward, knees ALWAYS bend forward!
    poleArmL.copy(right).multiplyScalar(-0.7).addScaledVector(fwd, -0.55).addScaledVector(upV, -0.35).normalize();
    poleArmR.copy(right).multiplyScalar(0.7).addScaledVector(fwd, -0.55).addScaledVector(upV, -0.35).normalize();
    poleLegL.copy(fwd).addScaledVector(right, -0.16).normalize();
    poleLegR.copy(fwd).addScaledVector(right, 0.16).normalize();

    solveTwoBoneIK(sL, targetHL, armLen1, armLen2, poleArmL, midAL, endAL);
    solveTwoBoneIK(sR, targetHR, armLen1, armLen2, poleArmR, midAR, endAR);
    solveTwoBoneIK(hL, targetFL, legLen1, legLen2, poleLegL, midLL, endLL);
    solveTwoBoneIK(hR, targetFR, legLen1, legLen2, poleLegR, midLR, endLR);

    orientLimbSegment(upperArmL, sL, midAL, 1);
    orientLimbSegment(foreArmL, midAL, endAL, 1);
    orientLimbSegment(upperArmR, sR, midAR, 1);
    orientLimbSegment(foreArmR, midAR, endAR, 1);
    orientLimbSegment(thighL, hL, midLL, 1);
    orientLimbSegment(shinL, midLL, endLL, 1);
    orientLimbSegment(thighR, hR, midLR, 1);
    orientLimbSegment(shinR, midLR, endLR, 1);

    elbowL.position.copy(midAL);
    elbowR.position.copy(midAR);
    handL.position.copy(endAL);
    handR.position.copy(endAR);
    gauntletL.position.copy(endAL);
    gauntletR.position.copy(endAR);
    kneeL.position.copy(midLL);
    kneeR.position.copy(midLR);
    footL.position.copy(endLL);
    footL.rotation.set(0, anim.yaw, 0);
    footR.position.copy(endLR);
    footR.rotation.set(0, anim.yaw, 0);

    // Record exact world position of active grappling hand (rope connects directly here!)
    const activeHandWorld = useRightRope ? endAR : endAL;
    anim.lastRopeHandPos.copy(activeHandWorld);

    // Scarf attached to back of collar
    const neckPos = _vA.set(0, 0.56, -0.10).applyMatrix4(bodyGroup.matrixWorld);
    updateScarf(neckPos, p.vx, p.vy, p.vz, Math.min(dt, 0.05));

    // Update multi-segment rope mesh starting literally at the grasping hand!
    for (let i = 0; i < maxRopeSegs; i++) {
      ropeSegs[i].visible = false;
      ropeGlows[i].visible = false;
    }
    for (let i = 0; i < wrapSpheres.length; i++) wrapSpheres[i].visible = false;
    hookHead.visible = false;

    if (isHanging && p.anchors.length > 0) {
      // Build polyline: activeHandWorld -> anchors[last] -> ... -> anchors[0]
      let segIdx = 0;
      let ax = activeHandWorld.x, ay = activeHandWorld.y, az = activeHandWorld.z;
      for (let i = p.anchors.length - 1; i >= 0 && segIdx < maxRopeSegs; i--) {
        const node = p.anchors[i];
        _vA.set(ax, ay, az);
        _vB.set(node.x, node.y, node.z);
        orientLimbSegment(ropeSegs[segIdx], _vA, _vB, 1);
        orientLimbSegment(ropeGlows[segIdx], _vA, _vB, 1);
        ropeSegs[segIdx].visible = true;
        ropeGlows[segIdx].visible = true;
        segIdx++;
        if (i > 0 && i - 1 < wrapSpheres.length) {
          wrapSpheres[i - 1].position.set(node.x, node.y, node.z);
          wrapSpheres[i - 1].visible = true;
        }
        ax = node.x; ay = node.y; az = node.z;
      }
      hookHead.position.set(p.anchors[0].x, p.anchors[0].y, p.anchors[0].z);
      hookHead.rotation.y += dt * 4;
      hookHead.visible = true;
    }

    // Contact shadow blob beneath feet
    if (shadowBlob) {
      const distFloor = Math.max(0, p.y - 1.0 - (p.groundY || 0));
      const show = distFloor < 16;
      shadowBlob.visible = show;
      if (show) {
        const f = clamp(1 - distFloor / 16, 0, 1);
        shadowBlob.position.set(p.x, (p.groundY || 0) + 0.04, p.z);
        shadowBlob.scale.setScalar(0.8 + (1 - f) * 1.1);
        shadowBlob.material.opacity = f * 0.38;
      }
    }
  }

  return {
    root,
    update,
    getHandPos: () => anim.lastRopeHandPos,
    setVisible: (v) => { root.visible = v; },
    resetScarf: () => { anim.scarfInit = false; },
  };
}

// Lightweight pooled FX particles (grapple latch sparks, wall sparks, landing dust, dash burst)
export function createFXPool(scene) {
  const maxP = 180;
  const geo = new THREE.SphereGeometry(0.18, 5, 5);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 });
  const mesh = new THREE.InstancedMesh(geo, mat, maxP);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const particles = [];
  for (let i = 0; i < maxP; i++) {
    particles.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 1, color: new THREE.Color('#38f2ff') });
  }
  let cursor = 0;
  const dummy = new THREE.Object3D();

  function spawn(x, y, z, vx, vy, vz, life, size, colorHex) {
    const pt = particles[cursor];
    cursor = (cursor + 1) % maxP;
    pt.active = true;
    pt.x = x; pt.y = y; pt.z = z;
    pt.vx = vx; pt.vy = vy; pt.vz = vz;
    pt.life = life; pt.maxLife = life;
    pt.size = size;
    pt.color.set(colorHex);
  }

  function burst(x, y, z, count, speed, colorHex, size = 0.85, life = 0.45) {
    for (let i = 0; i < count; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = (Math.random() - 0.35) * Math.PI;
      const sp = speed * (0.4 + Math.random() * 0.7);
      spawn(
        x, y, z,
        Math.cos(th) * Math.cos(ph) * sp,
        Math.sin(ph) * sp + 1.5,
        Math.sin(th) * Math.cos(ph) * sp,
        life * (0.6 + Math.random() * 0.6),
        size * (0.7 + Math.random() * 0.7),
        colorHex
      );
    }
  }

  function update(dt) {
    for (let i = 0; i < maxP; i++) {
      const pt = particles[i];
      if (!pt.active) {
        dummy.position.set(0, -9999, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        dummy.position.set(0, -9999, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      pt.vy -= 12 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      const f = pt.life / pt.maxLife;
      dummy.position.set(pt.x, pt.y, pt.z);
      dummy.scale.setScalar(pt.size * f);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, pt.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  return { burst, update };
}
