// Scene 7: Zero-Gravity Dzhanibekov T-Handle (Tennis Racket Theorem!)
// Exact analytical principal moments of inertia I_min < I_mid < I_max around Center of Mass.
// World-angular-momentum-preserving RK4 gyroscopic drift produces periodic 180° flips!

import { makeBox } from '../physics/shapes.js';
import { qNorm } from '../math/quat.js';

// Analytical principal inertia tensor for a T-handle whose COM is at origin:
// - Crossbar cylinder/bar along local X axis (length Lc, radius rc, mass mc)
// - Stem cylinder/bar along local Y axis (extending toward -Y from crossbar junction, length Ls, radius rs, mass ms)
export function computeTHandleInertia() {
  const mc = 2.4;  // crossbar mass (kg)
  const Lc = 2.2;  // full crossbar length along X (m)
  const rc = 0.14; // crossbar radius

  const ms = 0.9;  // stem mass (kg)
  const Ls = 1.4;  // stem length along -Y (m)
  const rs = 0.10; // stem radius

  // Crossbar center relative to junction = (0, 0, 0)
  // Stem center relative to junction = (0, -Ls/2, 0)
  const M = mc + ms;
  const comY = (ms * (-Ls * 0.5)) / M; // COM shifted slightly toward stem

  // Distances from COM
  const dcY = 0 - comY;
  const dsY = -Ls * 0.5 - comY;

  // Crossbar (oriented along X, rectangular approx or cylinder)
  const Ic_x = 0.5 * mc * rc * rc;
  const Ic_y = mc * (Lc * Lc / 12 + rc * rc / 4);
  const Ic_z = Ic_y;

  // Stem (oriented along Y)
  const Is_y = 0.5 * ms * rs * rs;
  const Is_x = ms * (Ls * Ls / 12 + rs * rs / 4);
  const Is_z = Is_x;

  // Parallel-axis theorem to COM (shifted only along Y, so I_yy unchanged!)
  const Ixx = (Ic_x + mc * dcY * dcY) + (Is_x + ms * dsY * dsY);
  const Iyy = Ic_y + Is_y;
  const Izz = (Ic_z + mc * dcY * dcY) + (Is_z + ms * dsY * dsY);

  // Verify strict ordering! Usually: Ixx < Iyy < Izz
  // With mc=2.4, Lc=2.2, ms=0.9, Ls=1.4:
  // comY = -0.1909, dcY = 0.1909, dsY = -0.5091
  // Ixx ≈ 0.023 + 0.087 + 0.149 + 0.233 = 0.493 (MINIMUM!)
  // Iyy ≈ 0.980 + 0.0045 = 0.984              (INTERMEDIATE! Stem spin axis!)
  // Izz ≈ 0.980 + 0.087 + 0.149 + 0.233 = 1.449 (MAXIMUM!)
  return {
    mass: M,
    ix: Ixx,
    iy: Iyy,
    iz: Izz,
    comY,
    crossbarLen: Lc,
    crossbarRadius: rc,
    stemLen: Ls,
    stemRadius: rs,
  };
}

// High-precision reference RK4 integrator directly on Euler's equations for ?verify=1 comparison
// Returns the exact period between consecutive 180° flips (stem direction sign reversals relative to L).
export function computeReferenceFlipPeriod(inertiaDiag, w0, totalTime = 20, dt = 1 / 20000) {
  const Ix = inertiaDiag.x, Iy = inertiaDiag.y, Iz = inertiaDiag.z;
  let wx = w0.x, wy = w0.y, wz = w0.z;
  const dOmega = (x, y, z) => ({
    x: ((Iy - Iz) * y * z) / Ix,
    y: ((Iz - Ix) * z * x) / Iy,
    z: ((Ix - Iy) * x * y) / Iz,
  });

  // Track zero-crossings of wy (since stem = local Y axis, wy flips sign every half-period!)
  const crossings = [];
  let prevWy = wy;
  const steps = Math.floor(totalTime / dt);
  for (let i = 1; i <= steps; i++) {
    const k1 = dOmega(wx, wy, wz);
    const k2 = dOmega(wx + k1.x * dt * 0.5, wy + k1.y * dt * 0.5, wz + k1.z * dt * 0.5);
    const k3 = dOmega(wx + k2.x * dt * 0.5, wy + k2.y * dt * 0.5, wz + k2.z * dt * 0.5);
    const k4 = dOmega(wx + k3.x * dt, wy + k3.y * dt, wz + k3.z * dt);
    wx += (k1.x + 2 * k2.x + 2 * k3.x + k4.x) * (dt / 6);
    wy += (k1.y + 2 * k2.y + 2 * k3.y + k4.y) * (dt / 6);
    wz += (k1.z + 2 * k2.z + 2 * k3.z + k4.z) * (dt / 6);

    if ((prevWy > 0 && wy <= 0) || (prevWy < 0 && wy >= 0)) {
      const frac = Math.abs(prevWy) / (Math.abs(prevWy) + Math.abs(wy) + 1e-18);
      crossings.push((i - 1 + frac) * dt);
      if (crossings.length >= 4) break;
    }
    prevWy = wy;
  }

  // Flip period (one full 180° -> -180° -> +180° flip time is crossing[2] - crossing[0];
  // half-flip interval between consecutive flips is crossing[1] - crossing[0])
  if (crossings.length >= 3) {
    return {
      halfFlipPeriod: crossings[1] - crossings[0],
      fullPeriod: crossings[2] - crossings[0],
      crossings,
    };
  }
  return { halfFlipPeriod: NaN, fullPeriod: NaN, crossings };
}

export function buildScene7THandle(world) {
  world.gravity = { x: 0, y: 0, z: 0 };
  world.substeps = 2;
  world.velocityIterations = 8;
  world.positionIterations = 4;
  world.jointPositionIterations = 4;
  world.allowSleep = false;

  const spec = computeTHandleInertia();
  // Initial spin dominated by intermediate axis (local Y = stem) with small perturbation!
  const initAngVel = { x: 0.22, y: 5.8, z: 0.14 };

  const handle = world.addBody(makeBox(spec.crossbarLen * 0.5, spec.stemLen * 0.55, 0.25), {
    pos: { x: 0, y: 0, z: 0 },
    quat: qNorm({ x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: 0, z: 0, w: 1 }),
    angVel: { ...initAngVel },
    mass: spec.mass,
    inertiaDiag: { x: spec.ix, y: spec.iy, z: spec.iz },
    linearDamping: 0.0,
    angularDamping: 0.0,
    gyroscopic: true,
    allowSleep: false,
    renderMesh: 'thandle',
    color: [0.82, 0.86, 0.92, 1.0],
    material: 'metal',
    roughness: 0.22,
    metalness: 0.9,
    label: '자니베코프 T자 손잡이',
  });
  handle.tHandleSpec = spec;

  // Store initial exact angular momentum L for HUD vector visualization
  const L0 = handle.getWorldAngularMomentum({ x: 0, y: 0, z: 0 });
  const trail = [];
  const trail2 = [];
  const maxTrail = 240;

  world.onPostSubstep = () => {
    const tip = handle.localToWorld({ x: 0, y: 0, z: 0 }, { x: 0, y: -spec.stemLen - spec.comY, z: 0 });
    const wing = handle.localToWorld({ x: 0, y: 0, z: 0 }, { x: spec.crossbarLen * 0.5, y: -spec.comY, z: 0 });
    trail.push({ x: tip.x, y: tip.y, z: tip.z });
    trail2.push({ x: wing.x, y: wing.y, z: wing.z });
    if (trail.length > maxTrail) trail.shift();
    if (trail2.length > maxTrail) trail2.shift();
  };

  return {
    id: 7,
    title: '무중력 T자 손잡이',
    subtitle: '중간 관성축(I₁ < I₂ < I₃) 불안정성 · 자니베코프 효과로 주기적 180° 반전',
    camera: {
      pos: { x: 3.1, y: 1.9, z: 4.3 },
      target: { x: 0, y: 0, z: 0 },
      fov: 42,
    },
    mood: 'space',
    handle,
    spec,
    initAngVel,
    L0,
    trail,
    trail2,
    actionLabel: '각속도 다시 주기',
    triggerAction() {
      trail.length = 0;
      trail2.length = 0;
      handle.angVel = { x: 0.22, y: 6.2, z: 0.14 };
      handle.getWorldAngularMomentum(L0);
      return { spun: true };
    },
  };
}
