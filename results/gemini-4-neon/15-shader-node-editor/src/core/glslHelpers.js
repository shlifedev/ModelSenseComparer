// Reusable, clean GLSL ES 3.00 helper functions.
// Only helpers actually referenced by active nodes are emitted into the final shader.

export const GLSL_HELPERS = {
  hash21: {
    deps: [],
    code: `float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}`,
  },

  hash22: {
    deps: [],
    code: `vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}`,
  },

  valueNoise2D: {
    deps: ['hash21'],
    code: `float valueNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}`,
  },

  simplexNoise2D: {
    deps: [],
    code: `vec3 mod289_3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289_2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute_3(vec3 x) { return mod289_3(((x * 34.0) + 1.0) * x); }

float simplexNoise2D(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289_2(i);
  vec3 p = permute_3(permute_3(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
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
  return 0.5 + 0.5 * clamp(130.0 * dot(m, g), -1.0, 1.0);
}`,
  },

  fbm2D: {
    deps: ['simplexNoise2D'],
    code: `float fbm2D(vec2 p, int octaves, float lacunarity, float gain) {
  float sum = 0.0;
  float amp = 0.5;
  float norm = 0.0;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    sum += amp * simplexNoise2D(p);
    norm += amp;
    p = rot * p * lacunarity + vec2(19.19, 7.31);
    amp *= gain;
  }
  return sum / max(norm, 1e-4);
}`,
  },

  voronoi2D: {
    deps: ['hash22'],
    code: `// Returns vec3(F1 distance, F2 - F1 edge distance, cell ID)
vec3 voronoi2D(vec2 x, float angleOffset) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float f1 = 8.0;
  float f2 = 8.0;
  float cellId = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = 0.5 + 0.45 * sin(angleOffset + 6.2831853 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        cellId = fract(sin(dot(n + g, vec2(127.1, 311.7))) * 43758.5453);
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  float d1 = sqrt(f1);
  float d2 = sqrt(f2);
  return vec3(d1, d2 - d1, cellId);
}`,
  },

  rotate2D: {
    deps: [],
    code: `vec2 rotate2D(vec2 uv, vec2 center, float angle) {
  vec2 p = uv - center;
  float s = sin(angle);
  float c = cos(angle);
  return mat2(c, -s, s, c) * p + center;
}`,
  },

  twirlUV: {
    deps: [],
    code: `vec2 twirlUV(vec2 uv, vec2 center, float strength, vec2 offset) {
  vec2 delta = uv - center;
  float angle = strength * length(delta);
  float s = sin(angle);
  float c = cos(angle);
  return vec2(c * delta.x - s * delta.y, s * delta.x + c * delta.y) + center + offset;
}`,
  },

  polarCoords: {
    deps: [],
    code: `vec2 polarCoords(vec2 uv, vec2 center, float radialScale, float lengthScale) {
  vec2 delta = uv - center;
  float radius = length(delta) * 2.0 * radialScale;
  float angle = atan(delta.y, delta.x) * (1.0 / 6.2831853) * lengthScale + 0.5;
  return vec2(radius, angle);
}`,
  },

  checkerboard: {
    deps: [],
    code: `float checkerboard(vec2 uv, float scale) {
  vec2 c = floor(uv * max(scale, 0.001));
  return mod(c.x + c.y, 2.0);
}`,
  },

  wavePattern: {
    deps: ['simplexNoise2D'],
    code: `float wavePattern(vec2 uv, float freq, float phase, float distort) {
  float n = distort > 0.0001 ? (simplexNoise2D(uv * 2.5 + vec2(phase * 0.15, -phase * 0.1)) - 0.5) * distort : 0.0;
  return 0.5 + 0.5 * sin((uv.y + n) * freq * 6.2831853 + phase);
}`,
  },

  hsv2rgb: {
    deps: [],
    code: `vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}`,
  },

  rgb2hsv: {
    deps: [],
    code: `vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-5;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}`,
  },

  hueShift: {
    deps: ['rgb2hsv', 'hsv2rgb'],
    code: `vec3 hueShift(vec3 col, float shift) {
  vec3 hsv = rgb2hsv(col);
  hsv.x = fract(hsv.x + shift);
  return hsv2rgb(hsv);
}`,
  },

  blendColor: {
    deps: [],
    code: `vec3 blendColor(vec3 base, vec3 blend, float opacity, int mode) {
  vec3 res = blend;
  if (mode == 1) res = base * blend;
  else if (mode == 2) res = 1.0 - (1.0 - base) * (1.0 - blend);
  else if (mode == 3) res = mix(2.0 * base * blend, 1.0 - 2.0 * (1.0 - base) * (1.0 - blend), step(0.5, base));
  else if (mode == 4) res = base + blend;
  else if (mode == 5) res = (1.0 - 2.0 * blend) * base * base + 2.0 * blend * base;
  return mix(base, res, clamp(opacity, 0.0, 1.0));
}`,
  },

  fresnelTerm: {
    deps: [],
    code: `float fresnelTerm(vec3 n, vec3 v, float power) {
  return pow(1.0 - clamp(dot(normalize(n), normalize(v)), 0.0, 1.0), max(power, 0.05));
}`,
  },

  blinnPhongSpec: {
    deps: [],
    code: `float blinnPhongSpec(vec3 n, vec3 v, vec3 l, float shininess) {
  vec3 N = normalize(n);
  vec3 L = normalize(l);
  vec3 H = normalize(L + normalize(v));
  return pow(max(dot(N, H), 0.0), max(shininess, 1.0)) * step(0.0, dot(N, L));
}`,
  },

  toonRamp: {
    deps: [],
    code: `vec3 toonRamp(vec3 n, vec3 l, float bands, float smoothness, vec3 shadowCol, vec3 lightCol) {
  float ndl = dot(normalize(n), normalize(l)) * 0.5 + 0.5;
  float b = max(bands, 2.0);
  float scaled = ndl * b;
  float cell = floor(scaled);
  float f = fract(scaled);
  float sm = clamp(smoothness, 0.005, 0.49);
  float stepped = (cell + smoothstep(0.5 - sm, 0.5 + sm, f)) / b;
  return mix(shadowCol, lightCol, clamp(stepped, 0.0, 1.0));
}`,
  },

  normalPerturb: {
    deps: [],
    code: `// Screen-space bump mapping using fragment derivatives (dFdx/dFdy)
vec3 perturbNormal(vec3 worldPos, vec3 baseNormal, float height, float strength) {
  vec3 N = normalize(baseNormal);
  vec3 dpdx = dFdx(worldPos);
  vec3 dpdy = dFdy(worldPos);
  float dhdx = dFdx(height);
  float dhdy = dFdy(height);
  vec3 r1 = cross(dpdy, N);
  vec3 r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  if (abs(det) < 1e-6) return N;
  vec3 surfGrad = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * N - strength * surfGrad);
}`,
  },
};

/**
 * Resolve transitive helper dependencies in deterministic topological order.
 */
export function resolveHelperOrder(requestedSet) {
  const visited = new Set();
  const order = [];
  function visit(name) {
    if (visited.has(name) || !GLSL_HELPERS[name]) return;
    visited.add(name);
    for (const dep of GLSL_HELPERS[name].deps) {
      visit(dep);
    }
    order.push(name);
  }
  for (const name of requestedSet) {
    visit(name);
  }
  return order;
}
