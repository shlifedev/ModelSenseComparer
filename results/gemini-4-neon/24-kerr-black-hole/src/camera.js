// Observer & Camera controller:
//  - Free camera (ZAMO frame, drag orbit + wheel zoom + WASD/QE free-look/fly)
//  - Circular orbit observer (exact Kerr equatorial geodesic, relativistic aberration & headlighting)
//  - Infalling observer (exact Kerr-Schild timelike geodesic crossing r = r_+ cleanly without glitch)
//  - 60-second autonomous choreographed camera tour (idle auto-start & ?demo=1)
//  - Judging presets (?shot=1..4)

(function (global) {
  'use strict';

  const KP = global.KerrPhysics;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function normalize3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function cross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
  }

  // Rotate vector v around unit axis k by angle rad (Rodrigues)
  function rotateAxis(v, k, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const kdv = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
    const kxv = cross3(k, v);
    return [
      v[0] * c + kxv[0] * s + k[0] * kdv * (1 - c),
      v[1] * c + kxv[1] * s + k[1] * kdv * (1 - c),
      v[2] * c + kxv[2] * s + k[2] * kdv * (1 - c),
    ];
  }

  // Build spatial camera basis from forward & worldUp, applying user look yaw/pitch
  function orientBasis(baseFwd, worldUp, yaw, pitch) {
    let f = normalize3(baseFwd);
    let r = cross3(f, worldUp);
    if (Math.hypot(r[0], r[1], r[2]) < 1e-4) {
      r = cross3(f, [1, 0, 0]);
    }
    r = normalize3(r);
    let u = normalize3(cross3(r, f));

    if (Math.abs(yaw) > 1e-6) {
      f = normalize3(rotateAxis(f, u, yaw));
      r = normalize3(cross3(f, u));
    }
    if (Math.abs(pitch) > 1e-6) {
      f = normalize3(rotateAxis(f, r, pitch));
      u = normalize3(cross3(r, f));
    }
    return { right: r, up: u, fwd: f };
  }

  class ObserverController {
    constructor() {
      this.mode = 'free'; // 'free' | 'orbit' | 'infall'
      this.spin = 0.9;
      this.showDisk = true;
      this.cinematicMode = false;
      this.fov = (48 * Math.PI) / 180;
      this.exposure = 1.05;
      this.shotMode = 0;

      // Free orbit camera spherical coords (BL-like)
      this.r = 24.5;
      this.theta = (82.5 * Math.PI) / 180; // inclination from +z spin axis
      this.phi = 0.0;
      this.lookYaw = 0.0;
      this.lookPitch = 0.0;

      // Circular orbit observer state
      this.orbitR = 9.0;
      this.orbitPhi = 0.0;
      this.orbitLookYaw = 0.34; // angled forward-inward to frame BH + disk + forward-aberrated stars
      this.orbitLookPitch = 0.03;
      this.orbitSpeedScale = 1.0;

      // Infalling observer state (timelike geodesic in Kerr-Schild)
      this.infallState = null; // [x, y, z, px, py, pz]
      this.infallP0 = -1.0;
      this.infallTau = 0.0;
      this.infallPaused = false;
      this.infallLookYaw = 0.72; // slightly off-axis so both horizon shadow & exterior sky/disk stay in view
      this.infallLookPitch = 0.08;
      this.infallStartR = 16.0;
      this.infallStartTheta = (78 * Math.PI) / 180;
      this.infallCrossedHorizon = false;
      this.infallReachedInner = false;
      this.infallSpeedScale = 1.0;

      // 60-second choreographed camera tour
      this.tourActive = false;
      this.tourTime = 0.0;
      this.tourDuration = 60.0;
      this.idleSeconds = 0.0;
      this.idleTimeout = 14.0;
      this.allowIdleTour = true;

      // Disk phase & motion tracking
      this.diskTime = 0.0;
      this.dirty = true;
      this.isMoving = false;
      this.keys = new Set();

      // Telemetry output updated every frame
      this.telemetry = {
        r: this.r,
        thetaDeg: 83,
        beta: 0,
        gamma: 1,
        rPlus: 1.4359,
        rIsco: 2.3209,
        insideHorizon: false,
        infallTau: 0,
        tourPhaseLabel: '',
      };

      this.resetInfall();
    }

    markDirty() {
      this.dirty = true;
    }

    noteUserInteraction() {
      this.idleSeconds = 0.0;
      if (this.tourActive) {
        this.stopTour();
      }
      this.dirty = true;
    }

    setSpin(a) {
      const clamped = clamp(a, 0, 0.998);
      if (Math.abs(clamped - this.spin) < 1e-6) return;
      this.spin = clamped;
      // Ensure free/orbit radii remain valid outside horizon/ISCO
      const { rPlus } = KP.horizonRadii(this.spin);
      const rIsco = KP.computeISCO(this.spin, true);
      if (this.r < rPlus + 0.8) this.r = rPlus + 0.8;
      if (this.orbitR < Math.max(rIsco, 3.2)) {
        this.orbitR = Math.max(rIsco + 0.4, 3.4);
      }
      if (this.mode === 'infall') {
        this.resetInfall();
      }
      this.dirty = true;
    }

    setMode(mode) {
      if (this.mode === mode) return;
      this.mode = mode;
      if (mode === 'orbit') {
        const rIsco = KP.computeISCO(this.spin, true);
        this.orbitR = clamp(this.orbitR, Math.max(rIsco, 3.3), 24.0);
        this.orbitPhi = this.phi;
      } else if (mode === 'infall') {
        this.resetInfall();
      }
      this.dirty = true;
    }

    resetInfall(startR = this.infallStartR) {
      const a = this.spin;
      const r0 = Math.max(startR, KP.horizonRadii(a).rPlus + 2.5);
      const th0 = this.infallStartTheta;
      const pos = KP.blToCartesianKS(r0, th0, 0.0, a);
      const k = KP.evalMetric(pos[0], pos[1], pos[2], a);

      // Purely radial infall from rest at infinity (E = 1 -> p0 = -1, Lz = 0)
      // Solve g^{mu nu} p_mu p_nu = -1 with p_spatial = alpha * n_in (inward unit vector)
      const nIn = normalize3([-pos[0], -pos[1], -pos[2]]);
      const lDotN = k.lx * nIn[0] + k.ly * nIn[1] + k.lz * nIn[2];
      const s2H = Math.sqrt(2 * k.H);
      // alpha^2 = 2 H (1 + alpha * lDotN)^2, alpha > 0, lDotN < 0 -> alpha = s2H / (1 - s2H * lDotN)
      const alpha = s2H / (1 - s2H * lDotN);

      this.infallState = [
        pos[0], pos[1], pos[2],
        alpha * nIn[0], alpha * nIn[1], alpha * nIn[2],
      ];
      this.infallP0 = -1.0;
      this.infallTau = 0.0;
      this.infallPaused = false;
      this.infallCrossedHorizon = false;
      this.infallReachedInner = false;
      this.dirty = true;
    }

    applyShotPreset(shotNum) {
      this.stopTour();
      this.allowIdleTour = false;
      this.mode = 'free';
      this.lookYaw = 0.0;
      this.lookPitch = 0.0;
      this.cinematicMode = false;
      this.shotMode = shotNum;
      this.diskTime = 2.4;

      if (shotNum === 1) {
        // ?shot=1: Disk side view (spin 0) — full accretion disk framed cleanly with stars around
        this.spin = 0.0;
        this.r = 25.0;
        this.theta = (82.5 * Math.PI) / 180;
        this.phi = 0.0;
        this.fov = (44 * Math.PI) / 180;
        this.showDisk = true;
        this.exposure = 1.08;
      } else if (shotNum === 2) {
        // ?shot=2: EXACT SAME viewpoint as shot=1, spin 0.998
        this.spin = 0.998;
        this.r = 25.0;
        this.theta = (82.5 * Math.PI) / 180;
        this.phi = 0.0;
        this.fov = (44 * Math.PI) / 180;
        this.showDisk = true;
        this.exposure = 1.08;
      } else if (shotNum === 3) {
        // ?shot=3: Top-down accretion disk view — full disk, ISCO, photon ring & shadow framed
        this.spin = 0.9;
        this.r = 31.5;
        this.theta = (6.5 * Math.PI) / 180;
        this.phi = 0.0;
        this.fov = (44 * Math.PI) / 180;
        this.showDisk = true;
        this.exposure = 1.04;
      } else if (shotNum === 4) {
        // ?shot=4: Pure gravitational lensing of stars without disk — full 360 deg Einstein ring visible
        this.spin = 0.0;
        this.r = 24.0;
        this.theta = (88.0 * Math.PI) / 180;
        this.phi = 0.0;
        this.fov = (54 * Math.PI) / 180;
        this.showDisk = false;
        this.exposure = 1.18;
      }
      this.dirty = true;
    }

    startTour() {
      this.tourActive = true;
      this.tourTime = 0.0;
      this.shotMode = 0;
      this.lookYaw = 0;
      this.lookPitch = 0;
      this.dirty = true;
    }

    stopTour() {
      if (!this.tourActive) return;
      this.tourActive = false;
      this.telemetry.tourPhaseLabel = '';
      this.dirty = true;
    }

    // 60-second choreographed tour showcasing all physical phenomena
    _updateTour(dt) {
      this.tourTime = (this.tourTime + dt) % this.tourDuration;
      const t = this.tourTime;
      this.diskTime += dt * 0.55;

      if (t < 10) {
        // 0-10s: Establishing Schwarzschild (a = 0) edge-on sweep
        const s = smoothstep(0, 10, t);
        this.mode = 'free';
        this.spin = 0.0;
        this.showDisk = true;
        this.cinematicMode = false;
        this.r = lerp(27.0, 23.0, s);
        this.theta = (lerp(84.0, 81.5, s) * Math.PI) / 180;
        this.phi = lerp(-0.35, 0.25, s);
        this.fov = (44 * Math.PI) / 180;
        this.lookYaw = 0;
        this.lookPitch = 0;
        this.telemetry.tourPhaseLabel = '1/6 · 슈바르츠실트 원반 옆모습 (a = 0)';
      } else if (t < 22) {
        // 10-22s: Spin up a: 0 -> 0.998 (ISCO shrinks, D-shaped shadow emerges)
        const s = smoothstep(10, 22, t);
        this.mode = 'free';
        this.spin = lerp(0.0, 0.998, s);
        this.showDisk = true;
        this.cinematicMode = false;
        this.r = lerp(23.0, 21.5, s);
        this.theta = (lerp(81.5, 84.5, s) * Math.PI) / 180;
        this.phi = lerp(0.25, 1.05, s);
        this.fov = (44 * Math.PI) / 180;
        this.telemetry.tourPhaseLabel = `2/6 · 회전 가속 & 그림자 D자 변형 (a = ${this.spin.toFixed(3)})`;
      } else if (t < 32) {
        // 22-32s: Climb over the north pole (D-shape restores to circle, top-down photon ring)
        const s = smoothstep(22, 32, t);
        this.mode = 'free';
        this.spin = lerp(0.998, 0.92, s);
        this.showDisk = true;
        this.cinematicMode = false;
        this.r = lerp(21.5, 31.0, s);
        this.theta = (lerp(84.5, 8.0, s) * Math.PI) / 180;
        this.phi = lerp(1.05, 2.25, s);
        this.fov = (44 * Math.PI) / 180;
        this.telemetry.tourPhaseLabel = '3/6 · 북극 상공 시점 — 광자 고리와 대칭 회복';
      } else if (t < 42) {
        // 32-42s: Descend to equator, compare Cinematic mode vs Physical GR mode
        const s = smoothstep(32, 42, t);
        this.mode = 'free';
        this.spin = 0.95;
        this.showDisk = true;
        this.cinematicMode = t >= 34.5 && t < 39.5;
        this.r = lerp(31.0, 23.0, s);
        this.theta = (lerp(8.0, 82.0, s) * Math.PI) / 180;
        this.phi = lerp(2.25, 3.2, s);
        this.fov = (44 * Math.PI) / 180;
        this.telemetry.tourPhaseLabel = this.cinematicMode
          ? '4/6 · 영화 모드 (도플러 비대칭 억제 비교)'
          : '4/6 · 물리 모드 복귀 (상대론적 비밍 g⁴)';
      } else if (t < 51) {
        // 42-51s: Relativistic circular orbit observer (starlight aberration & blueshift)
        const s = smoothstep(42, 51, t);
        this.mode = 'orbit';
        this.spin = 0.92;
        this.showDisk = true;
        this.cinematicMode = false;
        this.orbitR = lerp(10.5, 6.8, s);
        this.orbitPhi += dt * (1 / (Math.pow(this.orbitR, 1.5) + this.spin)) * 6.0;
        this.orbitLookYaw = lerp(0.42, 0.25, s);
        this.orbitLookPitch = 0.04;
        this.fov = (52 * Math.PI) / 180;
        this.telemetry.tourPhaseLabel = '5/6 · 원 궤도 관측자 — 상대론적 광행차와 청색편이';
      } else {
        // 51-60s: Pure gravitational lensing of crisp background stars (disk OFF)
        const s = smoothstep(51, 60, t);
        this.mode = 'free';
        this.spin = lerp(0.92, 0.0, smoothstep(51, 55, t));
        this.showDisk = false;
        this.cinematicMode = false;
        this.r = lerp(22.0, 25.0, s);
        this.theta = (lerp(82.0, 88.0, s) * Math.PI) / 180;
        this.phi = lerp(0.35, -0.35, s);
        this.fov = (52 * Math.PI) / 180;
        this.lookYaw = 0;
        this.lookPitch = 0;
        this.telemetry.tourPhaseLabel = '6/6 · 순수 중력렌즈 — 아인슈타인 호와 별빛 증폭';
      }
      this.dirty = true;
    }

    onDrag(dx, dy) {
      this.noteUserInteraction();
      const sens = 0.0055;
      if (this.mode === 'free') {
        this.phi -= dx * sens;
        this.theta = clamp(this.theta - dy * sens, 0.04, Math.PI - 0.04);
      } else if (this.mode === 'orbit') {
        this.orbitLookYaw = clamp(this.orbitLookYaw - dx * sens, -Math.PI, Math.PI);
        this.orbitLookPitch = clamp(this.orbitLookPitch - dy * sens, -1.25, 1.25);
      } else if (this.mode === 'infall') {
        this.infallLookYaw = clamp(this.infallLookYaw - dx * sens, -Math.PI, Math.PI);
        this.infallLookPitch = clamp(this.infallLookPitch - dy * sens, -1.25, 1.25);
      }
    }

    onWheel(deltaY) {
      this.noteUserInteraction();
      const factor = Math.exp(deltaY * 0.0011);
      if (this.mode === 'free') {
        const { rPlus } = KP.horizonRadii(this.spin);
        this.r = clamp(this.r * factor, rPlus + 0.85, 65.0);
      } else if (this.mode === 'orbit') {
        const rIsco = KP.computeISCO(this.spin, true);
        this.orbitR = clamp(this.orbitR * factor, Math.max(rIsco, 3.2), 26.0);
      } else if (this.mode === 'infall') {
        this.fov = clamp(this.fov * factor, (28 * Math.PI) / 180, (95 * Math.PI) / 180);
      }
    }

    update(dt) {
      const safeDt = Math.min(dt, 0.05);
      let moved = this.dirty;

      // Keyboard navigation in free/orbit/infall modes
      if (this.keys.size > 0) {
        this.idleSeconds = 0;
        if (this.tourActive) this.stopTour();
        const { rPlus } = KP.horizonRadii(this.spin);
        if (this.mode === 'free') {
          const rSpeed = this.r * 0.75 * safeDt;
          const angSpeed = 1.05 * safeDt;
          if (this.keys.has('KeyW')) { this.r = Math.max(rPlus + 0.85, this.r - rSpeed); moved = true; }
          if (this.keys.has('KeyS')) { this.r = Math.min(65.0, this.r + rSpeed); moved = true; }
          if (this.keys.has('KeyA')) { this.phi -= angSpeed; moved = true; }
          if (this.keys.has('KeyD')) { this.phi += angSpeed; moved = true; }
          if (this.keys.has('KeyE')) { this.theta = Math.max(0.04, this.theta - angSpeed * 0.8); moved = true; }
          if (this.keys.has('KeyQ')) { this.theta = Math.min(Math.PI - 0.04, this.theta + angSpeed * 0.8); moved = true; }
        } else if (this.mode === 'orbit') {
          const angSpeed = 1.1 * safeDt;
          if (this.keys.has('KeyA')) { this.orbitLookYaw -= angSpeed; moved = true; }
          if (this.keys.has('KeyD')) { this.orbitLookYaw += angSpeed; moved = true; }
          if (this.keys.has('KeyW')) { this.orbitLookPitch = Math.min(1.25, this.orbitLookPitch + angSpeed); moved = true; }
          if (this.keys.has('KeyS')) { this.orbitLookPitch = Math.max(-1.25, this.orbitLookPitch - angSpeed); moved = true; }
        } else if (this.mode === 'infall') {
          const angSpeed = 1.1 * safeDt;
          if (this.keys.has('KeyA')) { this.infallLookYaw -= angSpeed; moved = true; }
          if (this.keys.has('KeyD')) { this.infallLookYaw += angSpeed; moved = true; }
          if (this.keys.has('KeyW')) { this.infallLookPitch = Math.min(1.25, this.infallLookPitch + angSpeed); moved = true; }
          if (this.keys.has('KeyS')) { this.infallLookPitch = Math.max(-1.25, this.infallLookPitch - angSpeed); moved = true; }
        }
      }

      // Autonomous 60s tour trigger on idle (only when in free mode and allowed)
      if (!this.tourActive && this.allowIdleTour && this.mode === 'free' && !moved) {
        this.idleSeconds += safeDt;
        if (this.idleSeconds >= this.idleTimeout) {
          this.startTour();
        }
      }

      if (this.tourActive) {
        this._updateTour(safeDt);
        moved = true;
      } else if (this.mode === 'orbit') {
        const omega = 1.0 / (Math.pow(this.orbitR, 1.5) + this.spin);
        // Scale time so orbital motion is smoothly appreciable visually
        this.orbitPhi += safeDt * omega * 7.5 * this.orbitSpeedScale;
        this.diskTime += safeDt * 0.65;
        moved = true;
      } else if (this.mode === 'infall') {
        if (!this.infallPaused && !this.infallReachedInner) {
          this._stepInfallGeodesic(safeDt * this.infallSpeedScale);
          this.diskTime += safeDt * 0.5;
          moved = true;
        }
      }

      this.isMoving = moved;
      this.dirty = false;
      return this._buildRenderParams();
    }

    _stepInfallGeodesic(dt) {
      const a = this.spin;
      const { rPlus, rMinus } = KP.horizonRadii(a);
      const rStop = Math.max(rMinus + 0.16, 0.32);

      // Adaptive proper-time step: steady descent far away, slower right around & inside horizon
      // so the viewer can clearly experience crossing r = r_+ without flashing past in 1 frame!
      const kNow = KP.evalMetric(this.infallState[0], this.infallState[1], this.infallState[2], a);
      const slowFactor = kNow.r < rPlus * 2.2 ? lerp(0.28, 1.0, clamp((kNow.r - rStop) / (rPlus * 2.2 - rStop), 0, 1)) : 1.0;
      const dTauTotal = dt * 2.8 * slowFactor;
      const subSteps = 6;
      const h = dTauTotal / subSteps;

      for (let i = 0; i < subSteps; i++) {
        const next = KP.rk4Step(this.infallState, a, this.infallP0, h);
        const kNext = KP.evalMetric(next[0], next[1], next[2], a);
        if (kNext.r <= rStop) {
          this.infallReachedInner = true;
          this.infallPaused = true;
          break;
        }
        this.infallState = next;
        this.infallTau += h;
        if (kNext.r <= rPlus) {
          this.infallCrossedHorizon = true;
        }
      }
    }

    // Jump infalling observer directly to a specific radius (used for UI scrub / automated horizon test)
    advanceInfallToRadius(targetR) {
      this.mode = 'infall';
      this.resetInfall(Math.max(16.0, targetR + 3.0));
      const a = this.spin;
      const { rPlus, rMinus } = KP.horizonRadii(a);
      const rStop = Math.max(rMinus + 0.14, 0.30);
      const clampedTarget = Math.max(targetR, rStop);
      for (let i = 0; i < 4000; i++) {
        const k = KP.evalMetric(this.infallState[0], this.infallState[1], this.infallState[2], a);
        if (k.r <= clampedTarget) break;
        const h = Math.min(0.05, Math.max(0.005, (k.r - clampedTarget) * 0.2));
        this.infallState = KP.rk4Step(this.infallState, a, this.infallP0, h);
        this.infallTau += h;
        if (k.r <= rPlus) this.infallCrossedHorizon = true;
      }
      this.infallPaused = true;
      this.dirty = true;
    }

    _buildRenderParams() {
      const a = this.spin;
      const { rPlus, rMinus } = KP.horizonRadii(a);
      const rIsco = KP.computeISCO(a, true);
      const rDiskOut = 17.8;

      let camPos, tetrad, rObs, thetaObs, beta = 0, gamma = 1, obsOutside = true;

      if (this.mode === 'free') {
        camPos = KP.blToCartesianKS(this.r, this.theta, this.phi, a);
        const zamo = KP.zamoFourVelocity(camPos[0], camPos[1], camPos[2], a);
        const baseFwd = normalize3([-camPos[0], -camPos[1], -camPos[2]]);
        const basis = orientBasis(baseFwd, [0, 0, 1], this.lookYaw, this.lookPitch);
        tetrad = KP.buildOrthonormalTetrad(
          camPos[0], camPos[1], camPos[2], a,
          zamo.u, basis.right, basis.up, basis.fwd
        );
        rObs = this.r;
        thetaObs = this.theta;
        obsOutside = rObs > rPlus * 1.15;
      } else if (this.mode === 'orbit') {
        const th = (84.0 * Math.PI) / 180; // tiny tilt above equator so disk surface is visible
        camPos = KP.blToCartesianKS(this.orbitR, th, this.orbitPhi, a);
        const circ = KP.circularOrbitFourVelocity(camPos[0], camPos[1], camPos[2], a, true);
        const uObs = circ ? circ.u : KP.zamoFourVelocity(camPos[0], camPos[1], camPos[2], a).u;
        beta = circ ? circ.beta : 0;
        gamma = circ ? circ.gamma : 1;

        // Default forward looks inward toward BH, rotated by orbitLookYaw toward tangent motion!
        const inward = normalize3([-camPos[0], -camPos[1], -camPos[2]]);
        const basis = orientBasis(inward, [0, 0, 1], this.orbitLookYaw, this.orbitLookPitch);
        tetrad = KP.buildOrthonormalTetrad(
          camPos[0], camPos[1], camPos[2], a,
          uObs, basis.right, basis.up, basis.fwd
        );
        rObs = this.orbitR;
        thetaObs = th;
        obsOutside = rObs > rPlus * 1.15;
      } else {
        // Infalling timelike geodesic observer (smooth right across r = r_+!)
        const st = this.infallState;
        camPos = [st[0], st[1], st[2]];
        const k = KP.evalMetric(st[0], st[1], st[2], a);
        rObs = k.r;
        thetaObs = Math.acos(clamp(k.c, -1, 1));

        const uObs = KP.raiseVector([this.infallP0, st[3], st[4], st[5]], st[0], st[1], st[2], a);
        // Local velocity relative to ZAMO (well-defined outside horizon; inside r_+, show >= 1c infall indicator)
        if (rObs > rPlus * 1.01) {
          const zamo = KP.zamoFourVelocity(st[0], st[1], st[2], a);
          gamma = Math.max(1, -KP.metricDot(uObs, zamo.u, st[0], st[1], st[2], a));
          beta = Math.sqrt(Math.max(0, 1 - 1 / (gamma * gamma)));
        } else {
          beta = 1.0;
          gamma = Infinity;
        }

        const inward = normalize3([-camPos[0], -camPos[1], -camPos[2]]);
        const basis = orientBasis(inward, [0, 0, 1], this.infallLookYaw, this.infallLookPitch);
        tetrad = KP.buildOrthonormalTetrad(
          camPos[0], camPos[1], camPos[2], a,
          uObs, basis.right, basis.up, basis.fwd
        );
        // Use unified seamless horizon-crossing termination once within 1.25 * r_+
        obsOutside = rObs > rPlus * 1.25;
      }

      this.telemetry.r = rObs;
      this.telemetry.thetaDeg = (thetaObs * 180) / Math.PI;
      this.telemetry.beta = beta;
      this.telemetry.gamma = gamma;
      this.telemetry.rPlus = rPlus;
      this.telemetry.rIsco = rIsco;
      this.telemetry.insideHorizon = rObs <= rPlus;
      this.telemetry.infallTau = this.infallTau;

      return {
        spin: a,
        rPlus,
        rMinus,
        rIsco,
        rDiskOut,
        fov: this.fov,
        diskTime: this.diskTime,
        showDisk: this.showDisk,
        cinematicMode: this.cinematicMode,
        obsOutside,
        isMoving: this.isMoving,
        exposure: this.exposure,
        shotMode: this.shotMode,
        camPos,
        tetrad,
      };
    }
  }

  global.ObserverController = ObserverController;
})(typeof window !== 'undefined' ? window : globalThis);
