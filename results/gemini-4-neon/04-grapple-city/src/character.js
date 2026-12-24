// Procedural 3D articulated parkour runner with analytical 2-bone IK for arms & legs,
// exact hand-to-rope lock, proper-acceleration torso banking, landing knee compression,
// fluid gait/wall-run/dive/roll/dash animation, and Verlet cloth scarf trail.

import * as THREE from 'three';
import { PHYSICS, STATES } from './config.js';

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vAxis = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _qTmp = new THREE.Quaternion();
const _upY = new THREE.Vector3(0, 1, 0);
const _invMat = new THREE.Matrix4();

/**
 * Analytical 2-bone IK solver in 3D.
 * Given root position A, target T, pole direction P (bend hint), and bone lengths L1, L2,
 * outputs exact elbow/knee position `outMid` and clamped end-effector `outEnd`.
 */
function solveTwoBoneIK(ax, ay, az, tx, ty, tz, px, py, pz, L1, L2, outMid, outEnd) {
  let dx = tx - ax, dy = ty - ay, dz = tz - az;
  let dist = Math.hypot(dx, dy, dz);
  const maxReach = (L1 + L2) * 0.996;
  const minReach = Math.abs(L1 - L2) + 0.02;

  if (dist < 1e-5) {
    dx = 0; dy = -1; dz = 0; dist = minReach;
  }
  const dirX = dx / dist, dirY = dy / dist, dirZ = dz / dist;
  const clampedDist = Math.max(minReach, Math.min(maxReach, dist));

  outEnd.set(ax + dirX * clampedDist, ay + dirY * clampedDist, az + dirZ * clampedDist);

  // Law of cosines for angle at root A
  const cosAngle = Math.max(-1, Math.min(1, (L1 * L1 + clampedDist * clampedDist - L2 * L2) / (2 * L1 * clampedDist)));
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  // Orthonormalize pole vector perpendicular to dir
  let poleX = px - (px * dirX + py * dirY + pz * dirZ) * dirX;
  let poleY = py - (px * dirX + py * dirY + pz * dirZ) * dirY;
  let poleZ = pz - (px * dirX + py * dirY + pz * dirZ) * dirZ;
  let poleLen = Math.hypot(poleX, poleY, poleZ);
  if (poleLen < 1e-4) {
    // Fallback orthogonal vector
    poleX = -dirZ; poleY = 0; poleZ = dirX;
    poleLen = Math.hypot(poleX, poleY, poleZ);
    if (poleLen < 1e-4) { poleX = 1; poleY = 0; poleZ = 0; poleLen = 1; }
  }
  poleX /= poleLen; poleY /= poleLen; poleZ /= poleLen;

  outMid.set(
    ax + dirX * (L1 * cosAngle) + poleX * (L1 * sinAngle),
    ay + dirY * (L1 * cosAngle) + poleY * (L1 * sinAngle),
    az + dirZ * (L1 * cosAngle) + poleZ * (L1 * sinAngle)
  );
}

/** Position & orient a Y-aligned limb mesh spanning from point A to point B. */
function placeLimbMesh(mesh, a, b) {
  _vMid.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(_vMid);
  _vDir.subVectors(b, a);
  const len = _vDir.length();
  if (len > 1e-5) {
    _vDir.divideScalar(len);
    _qTmp.setFromUnitVectors(_upY, _vDir);
    mesh.quaternion.copy(_qTmp);
  }
}

export class ProceduralCharacter {
  constructor(options = {}) {
    this.isGhost = !!options.isGhost;
    this.group = new THREE.Group();

    // Articulated limb segment lengths (athletic 1.80m human proportions)
    this.L_UPPER_ARM = 0.31;
    this.L_FOREARM = 0.29;
    this.L_THIGH = 0.44;
    this.L_SHIN = 0.44;

    // Animation state
    this.stridePhase = 0;
    this.lastFootStepHalf = 0;
    this.landingSquash = 0;
    this.landingSquashVel = 0;
    this.leanPitch = 0;
    this.leanRoll = 0;
    this.bodyTiltQuat = new THREE.Quaternion();
    this.targetTiltQuat = new THREE.Quaternion();
    this.rollAngle = 0;
    this.handWorldPos = new THREE.Vector3();
    this.footstepTriggered = false;

    this._buildMaterials();
    this._buildRig();
    if (!this.isGhost) {
      this._buildScarf();
    }
  }

  _buildMaterials() {
    if (this.isGhost) {
      this.matSuit = new THREE.MeshStandardMaterial({
        color: 0x38e8ff,
        emissive: 0x16b8e8,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.46,
        roughness: 0.2,
        depthWrite: false,
      });
      this.matJacket = this.matSuit;
      this.matAccent = new THREE.MeshStandardMaterial({
        color: 0xb8f8ff,
        emissive: 0x4df0ff,
        emissiveIntensity: 1.4,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      this.matDark = this.matSuit;
      this.matSkin = this.matSuit;
    } else {
      // Sleek high-contrast urban parkour runner palette (readable against sunlit glass & concrete!)
      this.matJacket = new THREE.MeshStandardMaterial({
        color: 0xf4f6f9, // Crisp pearl-white aero jacket
        roughness: 0.42,
        metalness: 0.08,
      });
      this.matSuit = new THREE.MeshStandardMaterial({
        color: 0x1d2633, // Deep navy-charcoal athletic pants & inner sleeves
        roughness: 0.55,
        metalness: 0.12,
      });
      this.matAccent = new THREE.MeshStandardMaterial({
        color: 0xff5a36, // Vibrant coral-orange kinetic accents & gloves
        emissive: 0x6b1c08,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.15,
      });
      this.matVisor = new THREE.MeshStandardMaterial({
        color: 0x32ecff,
        emissive: 0x19c8f0,
        emissiveIntensity: 1.15,
        roughness: 0.15,
        metalness: 0.65,
      });
      this.matDark = new THREE.MeshStandardMaterial({
        color: 0x111722,
        roughness: 0.4,
        metalness: 0.3,
      });
      this.matSkin = new THREE.MeshStandardMaterial({
        color: 0x253041,
        roughness: 0.5,
      });
    }
  }

  _buildRig() {
    // Root pivot at player physics center (y = feetY + 0.90)
    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    // Sculpted Athletic Pelvis & Hips
    this.pelvisGroup = new THREE.Group();
    this.bodyRoot.add(this.pelvisGroup);

    const pelvisGeo = new THREE.CapsuleGeometry(0.128, 0.10, 6, 12);
    pelvisGeo.scale(1.16, 0.85, 0.78);
    this.pelvisMesh = new THREE.Mesh(pelvisGeo, this.matSuit);
    this.pelvisMesh.castShadow = !this.isGhost;
    this.pelvisGroup.add(this.pelvisMesh);

    // Sleek climbing harness belt accent
    const beltGeo = new THREE.CylinderGeometry(0.145, 0.138, 0.055, 12);
    beltGeo.scale(1.14, 1, 0.80);
    const belt = new THREE.Mesh(beltGeo, this.matAccent);
    belt.position.y = 0.055;
    this.pelvisGroup.add(belt);

    // Articulated Spine -> Tapered Athletic Chest / Aero Jacket
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.08, 0);
    this.pelvisGroup.add(this.torsoGroup);

    // Tapered upper torso (broader shoulders, athletic V-taper waist)
    const chestGeo = new THREE.CylinderGeometry(0.185, 0.135, 0.42, 12);
    chestGeo.scale(1.12, 1.0, 0.72);
    this.chestMesh = new THREE.Mesh(chestGeo, this.matJacket);
    this.chestMesh.position.set(0, 0.23, 0);
    this.chestMesh.castShadow = !this.isGhost;
    this.torsoGroup.add(this.chestMesh);

    // Sculpted shoulder yoke / collar trim
    const yokeGeo = new THREE.CapsuleGeometry(0.085, 0.25, 6, 10);
    yokeGeo.rotateZ(Math.PI * 0.5);
    yokeGeo.scale(1.0, 0.82, 0.92);
    const yoke = new THREE.Mesh(yokeGeo, this.matDark);
    yoke.position.set(0, 0.41, 0);
    yoke.castShadow = !this.isGhost;
    this.torsoGroup.add(yoke);

    // Sleek compact grapple winch pack on upper back
    const packGeo = new THREE.BoxGeometry(0.21, 0.24, 0.095);
    const pack = new THREE.Mesh(packGeo, this.matDark);
    pack.position.set(0, 0.28, 0.135);
    pack.castShadow = !this.isGhost;
    this.torsoGroup.add(pack);

    const packCoreGeo = new THREE.BoxGeometry(0.065, 0.14, 0.03);
    const packCore = new THREE.Mesh(packCoreGeo, this.matVisor || this.matAccent);
    packCore.position.set(0, 0.28, 0.182);
    this.torsoGroup.add(packCore);

    // Collar + Neck + Sculpted Aero Helmet + Strictly Front-Facing Visor (-Z)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.47, 0);
    this.torsoGroup.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.09, 10), this.matSkin);
    neck.position.y = 0.04;
    this.headGroup.add(neck);

    const headGeo = new THREE.SphereGeometry(0.125, 14, 12);
    headGeo.scale(0.90, 1.05, 1.04);
    const head = new THREE.Mesh(headGeo, this.matJacket);
    head.position.set(0, 0.165, -0.005);
    head.castShadow = !this.isGhost;
    this.headGroup.add(head);

    // Sleek dark aero crest stripe along top-back of helmet
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.18), this.matDark);
    crest.position.set(0, 0.265, 0.02);
    this.headGroup.add(crest);

    // Strictly front-facing curved ski-goggle visor on -Z face only (theta centered at PI = -Z)!
    const visorGeo = new THREE.CylinderGeometry(0.119, 0.117, 0.068, 14, 1, true, Math.PI * 0.68, Math.PI * 0.64);
    const visor = new THREE.Mesh(visorGeo, this.matVisor || this.matAccent);
    visor.position.set(0, 0.17, -0.015);
    this.headGroup.add(visor);

    // Limbs live in character local space (bodyRoot) so analytical IK places every joint smoothly!
    const makeLimbSegment = (rTop, rBot, len, mat) => {
      const geo = new THREE.CapsuleGeometry((rTop + rBot) * 0.5, Math.max(0.04, len - (rTop + rBot)), 6, 10);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = !this.isGhost;
      this.bodyRoot.add(mesh);
      return mesh;
    };

    const makeJointBall = (r, mat) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), mat);
      mesh.castShadow = !this.isGhost;
      this.bodyRoot.add(mesh);
      return mesh;
    };

    // Arms (Left & Right)
    this.armL = {
      upper: makeLimbSegment(0.058, 0.048, this.L_UPPER_ARM, this.matJacket),
      fore: makeLimbSegment(0.046, 0.036, this.L_FOREARM, this.matSuit),
      elbow: makeJointBall(0.048, this.matDark),
      hand: makeJointBall(0.054, this.matAccent),
    };
    this.armR = {
      upper: makeLimbSegment(0.058, 0.048, this.L_UPPER_ARM, this.matJacket),
      fore: makeLimbSegment(0.046, 0.036, this.L_FOREARM, this.matSuit),
      elbow: makeJointBall(0.048, this.matDark),
      hand: makeJointBall(0.054, this.matAccent),
    };

    // Legs (Left & Right) with sculpted knee pads & sneakers
    const makeShoe = () => {
      const shoeGroup = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.24), this.matJacket);
      body.position.set(0, -0.02, -0.045);
      body.castShadow = !this.isGhost;
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.032, 0.25), this.matAccent);
      sole.position.set(0, -0.058, -0.045);
      shoeGroup.add(body, sole);
      this.bodyRoot.add(shoeGroup);
      return shoeGroup;
    };

    this.legL = {
      thigh: makeLimbSegment(0.082, 0.064, this.L_THIGH, this.matSuit),
      shin: makeLimbSegment(0.060, 0.045, this.L_SHIN, this.matSuit),
      knee: makeJointBall(0.062, this.matDark),
      foot: makeShoe(),
    };
    this.legR = {
      thigh: makeLimbSegment(0.082, 0.064, this.L_THIGH, this.matSuit),
      shin: makeLimbSegment(0.060, 0.045, this.L_SHIN, this.matSuit),
      knee: makeJointBall(0.062, this.matDark),
      foot: makeShoe(),
    };

    // Temp vectors for IK
    this._shL = new THREE.Vector3();
    this._shR = new THREE.Vector3();
    this._hipL = new THREE.Vector3();
    this._hipR = new THREE.Vector3();
    this._tArmL = new THREE.Vector3();
    this._tArmR = new THREE.Vector3();
    this._tLegL = new THREE.Vector3();
    this._tLegR = new THREE.Vector3();
    this._mid = new THREE.Vector3();
    this._end = new THREE.Vector3();
    this._pole = new THREE.Vector3();
  }

  _buildScarf() {
    // 7-node flowing Verlet scarf ribbon attached to collar — massive dynamic silhouette & speed feel!
    this.scarfCount = 7;
    this.scarfSegLen = 0.21;
    this.scarfNodes = [];
    this.scarfPrev = [];
    for (let i = 0; i < this.scarfCount; i++) {
      this.scarfNodes.push(new THREE.Vector3(0, 18, i * 0.2));
      this.scarfPrev.push(new THREE.Vector3(0, 18, i * 0.2));
    }

    const posArr = new Float32Array(this.scarfCount * 2 * 3);
    const indices = [];
    for (let i = 0; i < this.scarfCount - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this.scarfGeo = new THREE.BufferGeometry();
    this.scarfGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    this.scarfGeo.setIndex(indices);

    this.scarfMat = new THREE.MeshStandardMaterial({
      color: 0xff5a36,
      emissive: 0x701a06,
      emissiveIntensity: 0.4,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    this.scarfMesh = new THREE.Mesh(this.scarfGeo, this.scarfMat);
    this.scarfMesh.frustumCulled = false;
  }

  getScarfMesh() {
    return this.scarfMesh || null;
  }

  /** Returns the exact world-space position of the grappling hand (guaranteed on the rope!). */
  getRopeAttachWorldPos(out = new THREE.Vector3()) {
    return out.copy(this.handWorldPos);
  }

  /**
   * Update procedural rig pose, acceleration lean, knee landing compression, 2-bone IK, and Verlet scarf.
   */
  update(dt, p) {
    const safeDt = Math.min(Math.max(dt, 1e-4), 0.05);
    this.footstepTriggered = false;

    // 1. Place character root at physics position & smooth facing yaw
    this.group.position.set(p.x, p.y, p.z);
    this.group.rotation.set(0, p.facingYaw, 0);

    // 2. Landing knee compression spring!
    if (p.landingImpact > 0.5) {
      const impulse = Math.min(0.46, 0.14 + p.landingImpact * 0.017);
      this.landingSquash = Math.min(0.50, Math.max(this.landingSquash, impulse));
      this.landingSquashVel = 0;
      p.landingImpact = 0;
    }
    // Critically damped spring back to 0
    const kSpring = 88.0;
    const cDamp = 15.5;
    const sqAcc = -kSpring * this.landingSquash - cDamp * this.landingSquashVel;
    this.landingSquashVel += sqAcc * safeDt;
    this.landingSquash += this.landingSquashVel * safeDt;
    if (Math.abs(this.landingSquash) < 0.002 && Math.abs(this.landingSquashVel) < 0.01) {
      this.landingSquash = 0;
      this.landingSquashVel = 0;
    }
    const squash = Math.max(0, Math.min(0.52, this.landingSquash));

    // 3. Stride phase for ground running & wall-running
    const hSpeed = Math.hypot(p.vx, p.vz);
    if (p.state === STATES.GROUND && hSpeed > 0.8) {
      this.stridePhase += safeDt * (6.2 + hSpeed * 0.55);
      const half = Math.floor(this.stridePhase / Math.PI);
      if (half !== this.lastFootStepHalf) {
        this.lastFootStepHalf = half;
        this.footstepTriggered = true;
      }
    } else if (p.state === STATES.WALL_RUN) {
      this.stridePhase += safeDt * (9.5 + hSpeed * 0.42);
      const half = Math.floor(this.stridePhase / Math.PI);
      if (half !== this.lastFootStepHalf) {
        this.lastFootStepHalf = half;
        this.footstepTriggered = true;
      }
    } else {
      // Gentle idle breathing / aerial rhythm
      this.stridePhase += safeDt * 2.2;
    }

    // 4. Compute dynamic body orientation driven by PROPER ACCELERATION (a - g) & state!
    const sinY = Math.sin(p.facingYaw);
    const cosY = Math.cos(p.facingYaw);
    // Transform world acceleration into character local space (+X right, +Y up, -Z forward)
    const locAx = p.ax * cosY - p.az * sinY;
    const locAz = p.ax * sinY + p.az * cosY; // positive = backward, negative = forward
    const locVx = p.vx * cosY - p.vz * sinY;
    const locVz = p.vx * sinY + p.vz * cosY;

    let targetPitch = 0;
    let targetRoll = 0;
    let pelvisY = 0.02 - squash * 0.62;
    let torsoTwist = 0;
    let rollSpin = 0;

    if (p.state === STATES.SWING && p.ropeActive) {
      // Align torso organically with proper acceleration (rope tension + centripetal acceleration!)
      const pivot = p.getActivePivot();
      if (pivot) {
        const toPx = pivot.x - p.x;
        const toPy = pivot.y - p.y;
        const toPz = pivot.z - p.z;
        const toLen = Math.hypot(toPx, toPy, toPz) || 1;
        // Rope vector in local character coords
        const rLocX = (toPx * cosY - toPz * sinY) / toLen;
        const rLocY = toPy / toLen;
        const rLocZ = (toPx * sinY + toPz * cosY) / toLen;

        // Bank into the pendulum curve + pitch into speed!
        targetRoll = Math.max(-0.75, Math.min(0.75, -rLocX * 0.72 - locAx * 0.012));
        targetPitch = Math.max(-0.78, Math.min(0.65, rLocZ * 0.55 - Math.min(0.32, hSpeed * 0.009) + p.vy * 0.012));
        torsoTwist = p.ropeHandSide * 0.28;
        pelvisY = 0.06;
      }
    } else if (p.state === STATES.WALL_RUN) {
      // Lean ~32 degrees AWAY from the building facade!
      targetRoll = p.wallSide * 0.56;
      targetPitch = -0.26;
      pelvisY = 0.02 + Math.abs(Math.sin(this.stridePhase)) * 0.06;
      torsoTwist = Math.sin(this.stridePhase) * 0.16;
    } else if (p.state === STATES.DIVE) {
      // Streamlined head-first aero dive pitched steeply along velocity!
      const diveAngle = Math.atan2(-p.vy, Math.max(8, hSpeed));
      targetPitch = -(0.88 + diveAngle * 0.45);
      targetRoll = Math.max(-0.35, Math.min(0.35, -locVx * 0.02));
      pelvisY = 0.08;
    } else if (p.state === STATES.AIR_DASH) {
      targetPitch = -0.72;
      targetRoll = Math.max(-0.28, Math.min(0.28, -locVx * 0.018));
      torsoTwist = 0.25;
      pelvisY = 0.04;
    } else if (p.state === STATES.ROLL) {
      // Full crisp 360-degree tucked forward somersault!
      const prog = 1 - Math.max(0, p.rollTimer / PHYSICS.ROLL_DURATION);
      rollSpin = -prog * Math.PI * 2;
      targetPitch = -0.25;
      pelvisY = -0.34;
    } else if (p.state === STATES.GROUND) {
      // Forward sprint lean proportional to speed & acceleration!
      targetPitch = -Math.min(0.36, hSpeed * 0.019) + Math.max(-0.22, Math.min(0.22, locAz * 0.008));
      targetRoll = Math.max(-0.26, Math.min(0.26, -locAx * 0.011));
      const runAmp = Math.min(1, hSpeed / 10);
      pelvisY = 0.02 - squash * 0.65 + Math.abs(Math.sin(this.stridePhase)) * 0.065 * runAmp;
      torsoTwist = Math.sin(this.stridePhase) * 0.18 * runAmp;
    } else {
      // Airborne vault/glide: reacts smoothly to vertical velocity & acceleration!
      targetPitch = Math.max(-0.52, Math.min(0.45, -Math.min(0.28, hSpeed * 0.008) + p.vy * 0.016));
      targetRoll = Math.max(-0.35, Math.min(0.35, -locAx * 0.012));
      pelvisY = 0.04;
    }

    const smooth = 1 - Math.exp(-safeDt * 13);
    this.leanPitch += (targetPitch - this.leanPitch) * smooth;
    this.leanRoll += (targetRoll - this.leanRoll) * smooth;

    // Apply torso/pelvis transforms
    this.bodyRoot.position.set(0, 0, 0);
    if (p.state === STATES.ROLL) {
      this.bodyRoot.rotation.set(rollSpin, 0, 0);
      this.pelvisGroup.position.set(0, -0.28, 0);
      this.pelvisGroup.rotation.set(0.55, 0, 0);
      this.torsoGroup.rotation.set(0.45, 0, 0);
    } else {
      this.bodyRoot.rotation.set(0, 0, 0);
      this.pelvisGroup.position.set(0, pelvisY, 0);
      this.pelvisGroup.rotation.set(this.leanPitch * 0.45, -torsoTwist * 0.5, this.leanRoll * 0.65);
      this.torsoGroup.rotation.set(this.leanPitch * 0.55 + squash * 0.48, torsoTwist, this.leanRoll * 0.35);
    }

    // Head stabilizes smoothly & looks forward/slightly into turns
    this.headGroup.rotation.set(
      -this.leanPitch * 0.45 - squash * 0.25,
      -torsoTwist * 0.6,
      -this.leanRoll * 0.4
    );

    // Update world matrices of pelvis/torso so exact shoulder & hip positions are available in bodyRoot space!
    this.group.updateMatrixWorld(true);
    _invMat.copy(this.bodyRoot.matrixWorld).invert();

    // Compute exact shoulder & hip anchors in bodyRoot local coordinates
    this._localFromNode(this.torsoGroup, -0.21, 0.38, 0.0, this._shL);
    this._localFromNode(this.torsoGroup, 0.21, 0.38, 0.0, this._shR);
    this._localFromNode(this.pelvisGroup, -0.105, -0.05, 0.0, this._hipL);
    this._localFromNode(this.pelvisGroup, 0.105, -0.05, 0.0, this._hipR);

    // 5. Solve 2-Bone IK for BOTH ARMS!
    let ropeTargetLocal = null;
    if (p.state === STATES.SWING && p.ropeActive) {
      const pivot = p.getActivePivot();
      if (pivot) {
        ropeTargetLocal = _vA.set(pivot.x, pivot.y, pivot.z).applyMatrix4(_invMat);
      }
    }

    const runFactor = p.state === STATES.GROUND ? Math.min(1, hSpeed / 9) : (p.state === STATES.WALL_RUN ? 1 : 0);
    const armSwing = Math.sin(this.stridePhase);

    // Default athletic arm targets in bodyRoot space
    if (p.state === STATES.DIVE) {
      // Aerodynamic swept-back dive arms
      this._tArmL.set(this._shL.x - 0.14, this._shL.y + 0.12, this._shL.z + 0.46);
      this._tArmR.set(this._shR.x + 0.14, this._shR.y + 0.12, this._shR.z + 0.46);
    } else if (p.state === STATES.ROLL) {
      // Tucked arms tightly over knees
      this._tArmL.set(-0.18, -0.10, -0.26);
      this._tArmR.set(0.18, -0.10, -0.26);
    } else if (p.state === STATES.AIR_DASH) {
      // Explosive forward punch + trailing arm
      this._tArmL.set(this._shL.x - 0.12, this._shL.y - 0.05, this._shL.z + 0.42);
      this._tArmR.set(this._shR.x + 0.02, this._shR.y + 0.10, this._shR.z - 0.54);
    } else if (p.state === STATES.SWING && ropeTargetLocal) {
      // Active grappling arm reaches DIRECTLY toward the rope pivot -> 100% locked onto rope!
      const reachLen = (this.L_UPPER_ARM + this.L_FOREARM) * 0.94;
      if (p.ropeHandSide >= 0) {
        _vB.subVectors(ropeTargetLocal, this._shR);
        const d = _vB.length();
        if (d > 1e-4) _vB.multiplyScalar(Math.min(reachLen, d) / d);
        this._tArmR.copy(this._shR).add(_vB);
        // Free left arm dynamically counter-balances out and slightly back
        this._tArmL.set(this._shL.x - 0.34, this._shL.y - 0.18 + Math.sin(this.stridePhase) * 0.06, this._shL.z + 0.24);
      } else {
        _vB.subVectors(ropeTargetLocal, this._shL);
        const d = _vB.length();
        if (d > 1e-4) _vB.multiplyScalar(Math.min(reachLen, d) / d);
        this._tArmL.copy(this._shL).add(_vB);
        // Free right arm dynamically counter-balances
        this._tArmR.set(this._shR.x + 0.34, this._shR.y - 0.18 + Math.sin(this.stridePhase) * 0.06, this._shR.z + 0.24);
      }
    } else if (runFactor > 0.08) {
      // Athletic running / wall-running arm pump
      this._tArmL.set(
        this._shL.x - 0.06,
        this._shL.y - 0.34 + Math.max(0, -armSwing) * 0.18 * runFactor,
        this._shL.z + armSwing * 0.34 * runFactor
      );
      this._tArmR.set(
        this._shR.x + 0.06,
        this._shR.y - 0.34 + Math.max(0, armSwing) * 0.18 * runFactor,
        this._shR.z - armSwing * 0.34 * runFactor
      );
      if (p.state === STATES.WALL_RUN) {
        // Wall-side arm steadies near wall, outside arm balances wide!
        if (p.wallSide > 0) {
          this._tArmR.x += 0.12;
          this._tArmL.x -= 0.18;
          this._tArmL.y += 0.16;
        } else {
          this._tArmL.x -= 0.12;
          this._tArmR.x += 0.18;
          this._tArmR.y += 0.16;
        }
      }
    } else if (p.state === STATES.GROUND) {
      // Relaxed athletic stance with subtle breathing & landing arm balance
      const breath = Math.sin(this.stridePhase) * 0.025;
      this._tArmL.set(this._shL.x - 0.09 - squash * 0.25, this._shL.y - 0.48 + breath + squash * 0.15, this._shL.z + 0.02 - squash * 0.2);
      this._tArmR.set(this._shR.x + 0.09 + squash * 0.25, this._shR.y - 0.48 + breath + squash * 0.15, this._shR.z + 0.02 - squash * 0.2);
    } else {
      // Airborne agile parkour pose
      const rise = Math.max(-1, Math.min(1, p.vy / 16));
      this._tArmL.set(this._shL.x - 0.28, this._shL.y - 0.16 + rise * 0.22, this._shL.z + 0.12);
      this._tArmR.set(this._shR.x + 0.28, this._shR.y - 0.16 + rise * 0.22, this._shR.z - 0.12);
    }

    // Solve & place Left Arm
    this._pole.set(-0.45, -0.35, 0.85);
    solveTwoBoneIK(
      this._shL.x, this._shL.y, this._shL.z,
      this._tArmL.x, this._tArmL.y, this._tArmL.z,
      this._pole.x, this._pole.y, this._pole.z,
      this.L_UPPER_ARM, this.L_FOREARM, this._mid, this._end
    );
    placeLimbMesh(this.armL.upper, this._shL, this._mid);
    placeLimbMesh(this.armL.fore, this._mid, this._end);
    this.armL.elbow.position.copy(this._mid);
    this.armL.hand.position.copy(this._end);
    const handLLocal = _vC.copy(this._end);

    // Solve & place Right Arm
    this._pole.set(0.45, -0.35, 0.85);
    solveTwoBoneIK(
      this._shR.x, this._shR.y, this._shR.z,
      this._tArmR.x, this._tArmR.y, this._tArmR.z,
      this._pole.x, this._pole.y, this._pole.z,
      this.L_UPPER_ARM, this.L_FOREARM, this._mid, this._end
    );
    placeLimbMesh(this.armR.upper, this._shR, this._mid);
    placeLimbMesh(this.armR.fore, this._mid, this._end);
    this.armR.elbow.position.copy(this._mid);
    this.armR.hand.position.copy(this._end);

    // Record exact world-space position of the active grappling hand!
    const activeHandLocal = p.ropeHandSide >= 0 ? this._end : handLLocal;
    this.handWorldPos.copy(activeHandLocal).applyMatrix4(this.bodyRoot.matrixWorld);

    // 6. Solve 2-Bone IK for BOTH LEGS (feet grounded + knee compression on landing!)
    const footGroundY = -PHYSICS.PLAYER_HALF_H + 0.08; // exact foot ankle height touching ground!

    if (p.state === STATES.GROUND) {
      if (runFactor > 0.08) {
        const sL = Math.sin(this.stridePhase);
        const sR = Math.sin(this.stridePhase + Math.PI);
        const liftL = Math.max(0, Math.cos(this.stridePhase)) * 0.28 * runFactor;
        const liftR = Math.max(0, Math.cos(this.stridePhase + Math.PI)) * 0.28 * runFactor;
        const stepLen = 0.42 * runFactor;
        this._tLegL.set(-0.12, footGroundY + liftL, -sL * stepLen);
        this._tLegR.set(0.12, footGroundY + liftR, -sR * stepLen);
      } else {
        // Standing / landing compression: feet STAY firmly planted at footGroundY while pelvis drops -> knees bend deeply!
        const stanceWide = 0.13 + squash * 0.08;
        this._tLegL.set(-stanceWide, footGroundY, -0.04 - squash * 0.06);
        this._tLegR.set(stanceWide, footGroundY, 0.04 + squash * 0.06);
      }
    } else if (p.state === STATES.WALL_RUN) {
      const sL = Math.sin(this.stridePhase);
      const sR = Math.sin(this.stridePhase + Math.PI);
      const wallOffset = p.wallSide * 0.24;
      this._tLegL.set(-0.10 + wallOffset, -0.58 + Math.max(0, Math.cos(this.stridePhase)) * 0.26, -sL * 0.42);
      this._tLegR.set(0.10 + wallOffset, -0.58 + Math.max(0, Math.cos(this.stridePhase + Math.PI)) * 0.26, -sR * 0.42);
    } else if (p.state === STATES.SWING) {
      // Iconic superhero athletic swing pose: one knee driven high forward, trailing leg dynamically swept!
      const riseFactor = Math.max(-1, Math.min(1, p.vy / 18));
      const tuck = 0.22 + Math.max(0, riseFactor) * 0.22;
      this._tLegL.set(-0.14, -0.52 + tuck, -0.26 - riseFactor * 0.12);
      this._tLegR.set(0.16, -0.76 + tuck * 0.35, 0.28 - riseFactor * 0.16);
    } else if (p.state === STATES.DIVE) {
      // Streamlined aero legs trailing upward/backward behind torso
      const flutter = Math.sin(this.stridePhase * 4.5) * 0.05;
      this._tLegL.set(-0.10, 0.36 + flutter, 0.68);
      this._tLegR.set(0.10, 0.36 - flutter, 0.72);
    } else if (p.state === STATES.ROLL) {
      // Tightly tucked knees for crisp forward parkour roll
      this._tLegL.set(-0.14, -0.26, -0.22);
      this._tLegR.set(0.14, -0.26, -0.22);
    } else if (p.state === STATES.AIR_DASH) {
      // Dynamic forward knee-drive burst pose
      this._tLegL.set(-0.14, -0.42, -0.28);
      this._tLegR.set(0.14, -0.68, 0.44);
    } else {
      // Airborne jump / fall pose: knees slightly bent, ready to absorb impact!
      const fallTuck = Math.max(0, Math.min(0.28, -p.vy * 0.01));
      this._tLegL.set(-0.14, -0.62 + fallTuck, -0.18);
      this._tLegR.set(0.14, -0.74 + fallTuck * 0.5, 0.20);
    }

    // Knees ALWAYS bend forward (-Z in character local space!)
    const kneePoleZ = p.state === STATES.DIVE ? -0.35 : -1.0;
    const kneePoleY = p.state === STATES.DIVE ? -0.9 : 0.15;

    this._pole.set(-0.15, kneePoleY, kneePoleZ);
    solveTwoBoneIK(
      this._hipL.x, this._hipL.y, this._hipL.z,
      this._tLegL.x, this._tLegL.y, this._tLegL.z,
      this._pole.x, this._pole.y, this._pole.z,
      this.L_THIGH, this.L_SHIN, this._mid, this._end
    );
    placeLimbMesh(this.legL.thigh, this._hipL, this._mid);
    placeLimbMesh(this.legL.shin, this._mid, this._end);
    this.legL.knee.position.copy(this._mid);
    this.legL.foot.position.copy(this._end);
    this.legL.foot.rotation.set(p.state === STATES.GROUND ? 0 : 0.35, 0, 0);

    this._pole.set(0.15, kneePoleY, kneePoleZ);
    solveTwoBoneIK(
      this._hipR.x, this._hipR.y, this._hipR.z,
      this._tLegR.x, this._tLegR.y, this._tLegR.z,
      this._pole.x, this._pole.y, this._pole.z,
      this.L_THIGH, this.L_SHIN, this._mid, this._end
    );
    placeLimbMesh(this.legR.thigh, this._hipR, this._mid);
    placeLimbMesh(this.legR.shin, this._mid, this._end);
    this.legR.knee.position.copy(this._mid);
    this.legR.foot.position.copy(this._end);
    this.legR.foot.rotation.set(p.state === STATES.GROUND ? 0 : 0.25, 0, 0);

    // 7. Update Verlet Cloth Scarf in World Space
    if (this.scarfMesh) {
      this._updateScarf(safeDt, p);
    }
  }

  _localFromNode(node, lx, ly, lz, out) {
    out.set(lx, ly, lz).applyMatrix4(node.matrixWorld).applyMatrix4(_invMat);
  }

  _updateScarf(dt, p) {
    // Anchor node 0 to upper back collar in world space
    _vA.set(0, 0.45, 0.10).applyMatrix4(this.torsoGroup.matrixWorld);

    // Reset scarf if teleported
    if (this.scarfNodes[0].distanceToSquared(_vA) > 25) {
      for (let i = 0; i < this.scarfCount; i++) {
        this.scarfNodes[i].copy(_vA).addScaledVector(_upY, -i * 0.05);
        this.scarfPrev[i].copy(this.scarfNodes[i]);
      }
    }

    this.scarfNodes[0].copy(_vA);
    this.scarfPrev[0].copy(_vA);

    const speed = p.speed;
    const flutterT = performance.now() * 0.015;
    const drag = 0.90;

    // Relative wind pushes opposite player velocity + light atmospheric breeze
    const windX = -p.vx * 0.65 + Math.sin(flutterT) * (1.2 + speed * 0.14);
    const windY = -p.vy * 0.55 - 4.5 + Math.cos(flutterT * 1.3) * (0.8 + speed * 0.08);
    const windZ = -p.vz * 0.65 + Math.cos(flutterT * 0.9) * (1.2 + speed * 0.14);

    for (let i = 1; i < this.scarfCount; i++) {
      const cur = this.scarfNodes[i];
      const prv = this.scarfPrev[i];
      const vx = (cur.x - prv.x) * drag;
      const vy = (cur.y - prv.y) * drag;
      const vz = (cur.z - prv.z) * drag;
      prv.copy(cur);

      const wave = Math.sin(flutterT * 1.7 - i * 0.95) * (0.015 + Math.min(0.06, speed * 0.0012));
      cur.x += vx + windX * dt * dt * 16 + wave;
      cur.y += vy + windY * dt * dt * 16;
      cur.z += vz + windZ * dt * dt * 16 + wave;
    }

    // Distance constraints (4 relaxation passes)
    for (let iter = 0; iter < 4; iter++) {
      this.scarfNodes[0].copy(_vA);
      for (let i = 1; i < this.scarfCount; i++) {
        const a = this.scarfNodes[i - 1];
        const b = this.scarfNodes[i];
        _vDir.subVectors(b, a);
        const d = _vDir.length() || 1e-4;
        const diff = (d - this.scarfSegLen) / d;
        b.addScaledVector(_vDir, -diff);
      }
    }

    // Build ribbon geometry vertices (wide bold flowing ribbon visible from every angle!)
    const pos = this.scarfGeo.attributes.position.array;
    const rightX = Math.cos(p.facingYaw);
    const rightZ = -Math.sin(p.facingYaw);
    for (let i = 0; i < this.scarfCount; i++) {
      const n = this.scarfNodes[i];
      const halfW = 0.105 * (1 - (i / (this.scarfCount - 1)) * 0.45);
      const idx = i * 6;
      pos[idx] = n.x - rightX * halfW;
      pos[idx + 1] = n.y;
      pos[idx + 2] = n.z - rightZ * halfW;
      pos[idx + 3] = n.x + rightX * halfW;
      pos[idx + 4] = n.y;
      pos[idx + 5] = n.z + rightZ * halfW;
    }
    this.scarfGeo.attributes.position.needsUpdate = true;
    this.scarfGeo.computeVertexNormals();
  }
}
