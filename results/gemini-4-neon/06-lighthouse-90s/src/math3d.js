// Minimal deterministic 3D math utilities (column-major Float32Array matrices for WebGL2)
const Math3D = (() => {
  function clamp(x, lo, hi) {
    return x < lo ? lo : x > hi ? hi : x;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function smootherstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  // Exact analytical integral of smoothstep(0, 1, s) from 0 to u:
  // For u <= 0: 0
  // For 0 < u < 1: u^3 - 0.5 * u^4
  // For u >= 1: 0.5 + (u - 1)
  function integrateSmoothRamp(t, t0, t1) {
    const dur = Math.max(1e-6, t1 - t0);
    const u = (t - t0) / dur;
    if (u <= 0) return 0;
    if (u >= 1) return dur * (0.5 + (u - 1));
    return dur * (u * u * u - 0.5 * u * u * u * u);
  }

  function hash11(p) {
    let x = Math.sin(p * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function noise1D(x) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return lerp(hash11(i), hash11(i + 1), u) * 2 - 1;
  }

  function fbm1D(x) {
    return noise1D(x) * 0.55 + noise1D(x * 2.13 + 17.3) * 0.30 + noise1D(x * 4.71 + 41.9) * 0.15;
  }

  function vec3(x = 0, y = 0, z = 0) {
    return [x, y, z];
  }

  function add3(a, b) {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  }

  function sub3(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }

  function scale3(a, s) {
    return [a[0] * s, a[1] * s, a[2] * s];
  }

  function lerp3(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function cross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
  }

  function len3(a) {
    return Math.hypot(a[0], a[1], a[2]);
  }

  function norm3(a) {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }

  function mat4Identity() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function mat4Perspective(fovYRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovYRad * 0.5);
    const nf = 1.0 / (near - far);
    const m = new Float32Array(16);
    m[0] = f / aspect;
    m[5] = f;
    m[10] = (far + near) * nf;
    m[11] = -1;
    m[14] = 2 * far * near * nf;
    return m;
  }

  function mat4LookAt(eye, target, up, rollRad = 0) {
    const z = norm3(sub3(eye, target));
    let x = norm3(cross3(up, z));
    let y = cross3(z, x);
    if (rollRad !== 0) {
      const c = Math.cos(rollRad);
      const s = Math.sin(rollRad);
      const rx = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s];
      const ry = [-x[0] * s + y[0] * c, -x[1] * s + y[1] * c, -x[2] * s + y[2] * c];
      x = rx;
      y = ry;
    }
    const m = new Float32Array(16);
    m[0] = x[0]; m[4] = x[1]; m[8]  = x[2]; m[12] = -dot3(x, eye);
    m[1] = y[0]; m[5] = y[1]; m[9]  = y[2]; m[13] = -dot3(y, eye);
    m[2] = z[0]; m[6] = z[1]; m[10] = z[2]; m[14] = -dot3(z, eye);
    m[3] = 0;    m[7] = 0;    m[11] = 0;    m[15] = 1;
    return m;
  }

  function mat4TRS(tx, ty, tz, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
    // Rotation order: Y * X * Z (yaw, pitch, roll)
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);

    const m00 = (cy * cz + syr * sxr * szr) * sx;
    const m01 = (cx * szr) * sx;
    const m02 = (-syr * cz + cy * sxr * szr) * sx;

    const m10 = (-cy * szr + syr * sxr * cz) * sy;
    const m11 = (cx * cz) * sy;
    const m12 = (syr * szr + cy * sxr * cz) * sy;

    const m20 = (syr * cx) * sz;
    const m21 = (-sxr) * sz;
    const m22 = (cy * cx) * sz;

    const m = new Float32Array(16);
    m[0] = m00; m[1] = m01; m[2] = m02; m[3] = 0;
    m[4] = m10; m[5] = m11; m[6] = m12; m[7] = 0;
    m[8] = m20; m[9] = m21; m[10] = m22; m[11] = 0;
    m[12] = tx; m[13] = ty; m[14] = tz; m[15] = 1;
    return m;
  }

  function mat4Invert(m) {
    const inv = new Float32Array(16);
    const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
    const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
    const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (Math.abs(det) < 1e-12) return mat4Identity();
    det = 1.0 / det;

    inv[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    inv[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    inv[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    inv[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    inv[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    inv[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    inv[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    inv[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    inv[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    inv[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    inv[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    inv[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    inv[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    inv[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    inv[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    inv[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return inv;
  }

  // Convert full-frame 35mm focal length (mm) to vertical FOV (radians) for 16:9 sensor (height 20.25mm)
  function lensToFovY(mm) {
    return 2.0 * Math.atan(20.25 / (2.0 * mm));
  }

  return {
    clamp, lerp, smoothstep, smootherstep, integrateSmoothRamp,
    hash11, noise1D, fbm1D,
    vec3, add3, sub3, scale3, lerp3, dot3, cross3, len3, norm3,
    mat4Identity, mat4Mul, mat4Perspective, mat4LookAt, mat4TRS, mat4Invert,
    lensToFovY,
  };
})();
