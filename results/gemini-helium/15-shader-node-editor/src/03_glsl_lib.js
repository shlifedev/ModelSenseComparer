/* =====================================================================
 * 03_glsl_lib.js — Reusable GLSL ES 3.00 library helpers (emitted on demand)
 * ===================================================================== */
(function (SGE) {
  'use strict';

  const GLSL_HELPERS = {
    hash21: {
      deps: [],
      code: `float sge_hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}`,
    },
    hash22: {
      deps: [],
      code: `vec2 sge_hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}`,
    },
    valueNoise: {
      deps: ['hash21'],
      code: `float sge_valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = sge_hash21(i);
  float b = sge_hash21(i + vec2(1.0, 0.0));
  float c = sge_hash21(i + vec2(0.0, 1.0));
  float d = sge_hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}`,
    },
    gradNoise: {
      deps: ['hash22'],
      code: `float sge_gradNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 ga = normalize(sge_hash22(i) * 2.0 - 1.0 + 1e-4);
  vec2 gb = normalize(sge_hash22(i + vec2(1.0, 0.0)) * 2.0 - 1.0 + 1e-4);
  vec2 gc = normalize(sge_hash22(i + vec2(0.0, 1.0)) * 2.0 - 1.0 + 1e-4);
  vec2 gd = normalize(sge_hash22(i + vec2(1.0, 1.0)) * 2.0 - 1.0 + 1e-4);
  float va = dot(ga, f);
  float vb = dot(gb, f - vec2(1.0, 0.0));
  float vc = dot(gc, f - vec2(0.0, 1.0));
  float vd = dot(gd, f - vec2(1.0, 1.0));
  return mix(mix(va, vb, u.x), mix(vc, vd, u.x), u.y) * 0.5 + 0.5;
}`,
    },
    simplexNoise: {
      deps: [],
      code: `vec3 sge_mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 sge_mod289_2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 sge_permute(vec3 x) { return sge_mod289(((x * 34.0) + 1.0) * x); }
float sge_simplexNoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = sge_mod289_2(i);
  vec3 p = sge_permute(sge_permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 0.5 + 0.5 * (130.0 * dot(m, g));
}`,
    },
    fbm: {
      deps: ['gradNoise'],
      code: `float sge_fbm(vec2 p, int octaves, float lacunarity, float gain) {
  float sum = 0.0;
  float amp = 0.5;
  float norm = 0.0;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    sum += amp * sge_gradNoise(p);
    norm += amp;
    p = rot * p * lacunarity + vec2(1.7, 9.2);
    amp *= gain;
  }
  return norm > 0.0 ? sum / norm : 0.0;
}`,
    },
    voronoi: {
      deps: ['hash22'],
      code: `vec2 sge_voronoi(vec2 uv, float angleOffset) {
  vec2 g = floor(uv);
  vec2 f = fract(uv);
  float minDist = 8.0;
  float cellId = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 lattice = vec2(float(x), float(y));
      vec2 rnd = sge_hash22(g + lattice);
      vec2 offset = 0.5 + 0.45 * sin(angleOffset + 6.28318 * rnd);
      vec2 diff = lattice + offset - f;
      float d = length(diff);
      if (d < minDist) {
        minDist = d;
        cellId = rnd.x;
      }
    }
  }
  return vec2(minDist, cellId);
}`,
    },
    worley: {
      deps: ['hash22'],
      code: `float sge_worleyEdge(vec2 uv, float angleOffset) {
  vec2 g = floor(uv);
  vec2 f = fract(uv);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 lattice = vec2(float(x), float(y));
      vec2 rnd = sge_hash22(g + lattice);
      vec2 offset = 0.5 + 0.42 * sin(angleOffset + 6.28318 * rnd);
      float d = length(lattice + offset - f);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  return d2 - d1;
}`,
    },
    hsv: {
      deps: [],
      code: `vec3 sge_rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
vec3 sge_hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}`,
    },
    rotate2d: {
      deps: [],
      code: `vec2 sge_rotateUV(vec2 uv, vec2 center, float angle) {
  uv -= center;
  float s = sin(angle);
  float c = cos(angle);
  uv = mat2(c, -s, s, c) * uv;
  return uv + center;
}`,
    },
    normalFromHeight: {
      deps: [],
      code: `vec3 sge_normalFromHeight(float h, float strength, vec3 baseN, vec3 wp) {
  vec3 dpdx = dFdx(wp);
  vec3 dpdy = dFdy(wp);
  float dhdx = dFdx(h) * strength;
  float dhdy = dFdy(h) * strength;
  vec3 r1 = cross(dpdy, baseN);
  vec3 r2 = cross(baseN, dpdx);
  float det = dot(dpdx, r1);
  if (abs(det) < 1e-6) return baseN;
  vec3 surfGrad = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * baseN - surfGrad);
}`,
    },
    blend: {
      deps: [],
      code: `vec3 sge_blend(vec3 a, vec3 b, float t, int mode) {
  vec3 r = b;
  if (mode == 0) r = b;
  else if (mode == 1) r = a * b;
  else if (mode == 2) r = 1.0 - (1.0 - a) * (1.0 - b);
  else if (mode == 3) r = mix(2.0 * a * b, 1.0 - 2.0 * (1.0 - a) * (1.0 - b), step(0.5, a));
  else if (mode == 4) r = a + b;
  else if (mode == 5) r = min(a, b);
  else if (mode == 6) r = max(a, b);
  else if (mode == 7) r = abs(a - b);
  return mix(a, r, clamp(t, 0.0, 1.0));
}`,
    },
    aces: {
      deps: [],
      code: `vec3 sge_aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}`,
    },
  };

  function collectHelperCode(neededSet) {
    const ordered = [];
    const visited = new Set();
    const visit = (key) => {
      if (visited.has(key)) return;
      const def = GLSL_HELPERS[key];
      if (!def) return;
      visited.add(key);
      for (const dep of def.deps) visit(dep);
      ordered.push(def.code);
    };
    neededSet.forEach((k) => visit(k));
    return ordered.join('\n\n');
  }

  SGE.GLSL_HELPERS = GLSL_HELPERS;
  SGE.collectHelperCode = collectHelperCode;
})((window.SGE = window.SGE || {}));
