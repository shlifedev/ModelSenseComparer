// Startup GPU Precomputation Shaders (all procedural, 0 external assets!):
// 1. Transmittance LUT (256x64 RGBA16F)
// 2. Multi-Scattering LUT (32x32 RGBA16F, Hillaire EGSR 2020)
// 3. 3D Cloud Base Shape Texture (128^3 RGBA8, tileable Perlin-Worley + 3 Worley FBM octaves)
// 4. 3D Cloud Detail Erosion Texture (32^3 RGB8, tileable Worley FBM)
// 5. Global Weather Cube Map (512x512x6 RGBA8, realistic continent-scale cyclonic vortices!)

import { COMMON_GLSL } from './common.glsl.js';

// 1. Transmittance LUT Fragment Shader
export const TRANSMITTANCE_LUT_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
${COMMON_GLSL}

void main() {
  float H = sqrt(ATMO_H_KM * (2.0 * RP_KM + ATMO_H_KM));
  float rho = H * v_uv.y;
  float r = sqrt(rho * rho + RP_KM * RP_KM);
  float altKm = max(0.0, r - RP_KM);

  float dMin = RA_KM - r;
  float dMax = rho + H;
  float d = dMin + v_uv.x * (dMax - dMin);
  float mu = (d < 1e-5) ? 1.0 : (H * H - rho * rho - d * d) / (2.0 * r * d);
  mu = clamp(mu, -1.0, 1.0);

  const int STEPS = 48;
  float dt = d / float(STEPS);
  vec3 opticalDepth = vec3(0.0);

  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + 0.5) * dt;
    float ri = sqrt(max(RP_KM * RP_KM, r * r + t * t + 2.0 * r * mu * t));
    float hi = max(0.0, ri - RP_KM);
    vec3 sR, sM, ext;
    sampleMedium(hi, sR, sM, ext);
    opticalDepth += ext * dt;
  }

  fragColor = vec4(exp(-opticalDepth), 1.0);
}
`;

// 2. Multi-Scattering LUT Fragment Shader (Hillaire 2020)
export const MULTISCATTER_LUT_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform sampler2D u_transmittanceLut;
${COMMON_GLSL}

void main() {
  float muS = v_uv.x * 1.25 - 0.25;
  float altKm = v_uv.y * ATMO_H_KM;
  vec3 camUp = vec3(0.0, 1.0, 0.0);
  vec3 sunDir = vec3(sqrt(max(0.0, 1.0 - muS * muS)), muS, 0.0);

  const int DIR_SAMPLES = 64;
  const int RAY_STEPS = 20;
  const float GOLDEN_ANGLE = 2.399963229728653;

  vec3 lumTotal = vec3(0.0);
  vec3 fmsTotal = vec3(0.0);

  for (int s = 0; s < DIR_SAMPLES; s++) {
    // Fibonacci sphere uniform direction distribution
    float y = 1.0 - (float(s) + 0.5) / float(DIR_SAMPLES) * 2.0;
    float rad = sqrt(max(0.0, 1.0 - y * y));
    float phi = float(s) * GOLDEN_ANGLE;
    vec3 rayDir = vec3(cos(phi) * rad, y, sin(phi) * rad);

    vec2 hitAtmo = raySphereAltKm(altKm, camUp, rayDir, ATMO_H_KM);
    vec2 hitGround = raySphereAltKm(altKm, camUp, rayDir, 0.0);
    bool hitsGround = (hitGround.x > 0.0);
    float tMax = hitsGround ? hitGround.x : hitAtmo.y;

    float dt = tMax / float(RAY_STEPS);
    vec3 throughput = vec3(1.0);
    vec3 L = vec3(0.0);
    vec3 fms = vec3(0.0);

    for (int i = 0; i < RAY_STEPS; i++) {
      float t = (float(i) + 0.5) * dt;
      float hi = altitudeAtT(altKm, camUp, rayDir, t);
      vec3 pDir = sphereDirAtT(altKm, camUp, rayDir, t);
      float localMuS = dot(pDir, sunDir);

      vec3 sR, sM, ext;
      sampleMedium(hi, sR, sM, ext);
      vec3 scatter = sR + sM;

      vec3 transSun = sampleTransmittance(u_transmittanceLut, hi, localMuS);
      float pShadow = planetShadow(hi, localMuS);

      vec3 stepTrans = exp(-ext * dt);
      vec3 integFactor = (1.0 - stepTrans) / max(ext, vec3(1e-7));

      // Isotropic phase = 1/(4*PI)
      L += throughput * (scatter * INV_4PI * transSun * pShadow) * integFactor;
      fms += throughput * (scatter * INV_4PI) * integFactor;
      throughput *= stepTrans;
    }

    // Ground bounce contribution
    if (hitsGround) {
      vec3 gDir = sphereDirAtT(altKm, camUp, rayDir, tMax);
      float gMuS = max(0.0, dot(gDir, sunDir));
      vec3 transSun = sampleTransmittance(u_transmittanceLut, 0.0, gMuS);
      L += throughput * (GROUND_ALBEDO / PI) * transSun * gMuS;
    }

    // Hillaire 2020 Eq. 5: isotropic 2nd-order radiance = (1/4pi) * integral(L dOmega) = (1/N) * sum(L)
    lumTotal += L * (1.0 / float(DIR_SAMPLES));
    fmsTotal += fms * (1.0 / float(DIR_SAMPLES));
  }

  vec3 psi = lumTotal / max(vec3(0.05), vec3(1.0) - fmsTotal);
  fragColor = vec4(psi, 1.0);
}
`;

// 3. 3D Tileable Perlin-Worley Cloud Shape Generator (rendered slice by slice into 128^3 RGBA8)
export const CLOUD_SHAPE_3D_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform float u_sliceZ;

vec3 hash33(vec3 p, float period) {
  p = mod(p, period);
  p = vec3(
    dot(p, vec3(127.1, 311.7, 74.7)),
    dot(p, vec3(269.5, 183.3, 246.1)),
    dot(p, vec3(113.5, 271.9, 124.6))
  );
  return fract(sin(p) * 43758.5453123);
}

// Tileable 3D Gradient (Perlin) noise with exact integer period
float perlin3D(vec3 p, float period) {
  vec3 x = p * period;
  vec3 i = floor(x);
  vec3 f = fract(x);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

  float res = 0.0;
  for (int dz = 0; dz <= 1; dz++) {
    for (int dy = 0; dy <= 1; dy++) {
      for (int dx = 0; dx <= 1; dx++) {
        vec3 off = vec3(float(dx), float(dy), float(dz));
        vec3 g = hash33(i + off, period) * 2.0 - 1.0;
        vec3 d = f - off;
        float w = mix(1.0 - u.x, u.x, float(dx))
                * mix(1.0 - u.y, u.y, float(dy))
                * mix(1.0 - u.z, u.z, float(dz));
        res += w * dot(g, d);
      }
    }
  }
  return res * 0.5 + 0.5;
}

// Tileable 3D Inverted Worley cellular noise (billowy puffy cloud shapes!)
float worley3D(vec3 p, float period) {
  vec3 x = p * period;
  vec3 i = floor(x);
  vec3 f = fract(x);
  float minD = 1.0;
  for (int dz = -1; dz <= 1; dz++) {
    for (int dy = -1; dy <= 1; dy++) {
      for (int dx = -1; dx <= 1; dx++) {
        vec3 off = vec3(float(dx), float(dy), float(dz));
        vec3 pt = hash33(i + off, period);
        vec3 diff = off + pt - f;
        minD = min(minD, dot(diff, diff));
      }
    }
  }
  return 1.0 - clamp(sqrt(minD), 0.0, 1.0);
}

float perlinFbm(vec3 p, float baseFreq) {
  float s = 0.0;
  float a = 0.5;
  float f = baseFreq;
  for (int i = 0; i < 4; i++) {
    s += a * perlin3D(p, f);
    f *= 2.0;
    a *= 0.5;
  }
  return s;
}

float worleyFbm(vec3 p, float f) {
  return worley3D(p, f) * 0.625 + worley3D(p, f * 2.0) * 0.25 + worley3D(p, f * 4.0) * 0.125;
}

float remap(float v, float lo, float hi, float nlo, float nhi) {
  return nlo + clamp((v - lo) / max(1e-5, hi - lo), 0.0, 1.0) * (nhi - nlo);
}

void main() {
  vec3 p = vec3(v_uv, u_sliceZ);
  float pFbm = perlinFbm(p, 4.0);
  float w0 = worleyFbm(p, 4.0);
  float w1 = worleyFbm(p, 8.0);
  float w2 = worleyFbm(p, 16.0);
  // Schneider Perlin-Worley blend for rich cauliflower cumulus silhouettes
  float pw = remap(pFbm, 1.0 - w0, 1.0, 0.0, 1.0);
  pw = clamp(mix(pw, w0, 0.35), 0.0, 1.0);
  fragColor = vec4(pw, w0, w1, w2);
}
`;

// 4. 3D Tileable High-Frequency Cloud Detail Texture (32^3 RGB8)
export const CLOUD_DETAIL_3D_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform float u_sliceZ;

vec3 hash33(vec3 p, float period) {
  p = mod(p, period);
  p = vec3(
    dot(p, vec3(127.1, 311.7, 74.7)),
    dot(p, vec3(269.5, 183.3, 246.1)),
    dot(p, vec3(113.5, 271.9, 124.6))
  );
  return fract(sin(p) * 43758.5453123);
}

float worley3D(vec3 p, float period) {
  vec3 x = p * period;
  vec3 i = floor(x);
  vec3 f = fract(x);
  float minD = 1.0;
  for (int dz = -1; dz <= 1; dz++) {
    for (int dy = -1; dy <= 1; dy++) {
      for (int dx = -1; dx <= 1; dx++) {
        vec3 off = vec3(float(dx), float(dy), float(dz));
        vec3 pt = hash33(i + off, period);
        vec3 diff = off + pt - f;
        minD = min(minD, dot(diff, diff));
      }
    }
  }
  return 1.0 - clamp(sqrt(minD), 0.0, 1.0);
}

void main() {
  vec3 p = vec3(v_uv, u_sliceZ);
  float w0 = worley3D(p, 4.0);
  float w1 = worley3D(p, 8.0);
  float w2 = worley3D(p, 16.0);
  fragColor = vec4(w0, w1, w2, 1.0);
}
`;

// 5. Global Weather Cube Map Generator (512x512x6 RGBA8)
// Produces dramatic continent-scale synoptic cyclones/vortices, trade-wind bands,
// and sculpted cumulus fields around the hero region (ensuring dramatic clouds for all 6 shots & demo!).
export const WEATHER_CUBE_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform vec3 u_faceN;
uniform vec3 u_faceU;
uniform vec3 u_faceV;

float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i+vec3(0,0,0)), hash31(i+vec3(1,0,0)), u.x),
        mix(hash31(i+vec3(0,1,0)), hash31(i+vec3(1,1,0)), u.x), u.y),
    mix(mix(hash31(i+vec3(0,0,1)), hash31(i+vec3(1,0,1)), u.x),
        mix(hash31(i+vec3(0,1,1)), hash31(i+vec3(1,1,1)), u.x), u.y),
    u.z
  );
}

float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) {
    s += a * noise3(p);
    p = p * 2.04 + vec3(1.7, -2.3, 3.1);
    a *= 0.5;
  }
  return s;
}

// Rotate point p around storm center c on sphere to create realistic logarithmic spiral cyclone arms!
vec3 applyCycloneSwirl(vec3 p, vec3 center, float radiusRad, float strength, float signSpin) {
  vec3 c = normalize(center);
  float cosAng = clamp(dot(p, c), -1.0, 1.0);
  float ang = acos(cosAng);
  if (ang > radiusRad * 2.2) return p;

  float t = ang / radiusRad;
  // Smoothly taper swirl to exact 0.0 before radiusRad * 2.2 so ZERO ring seam ever appears!
  float outerFade = 1.0 - smoothstep(0.85, 2.15, t);
  float swirlAngle = signSpin * strength * exp(-t * 1.15) * smoothstep(0.02, 0.18, t) * outerFade;
  float cs = cos(swirlAngle), sn = sin(swirlAngle);
  // Rodrigues rotation around axis c
  return p * cs + cross(c, p) * sn + c * dot(c, p) * (1.0 - cs);
}

void main() {
  vec2 st = v_uv * 2.0 - 1.0;
  vec3 dir = normalize(u_faceN + st.x * u_faceU + st.y * u_faceV);

  // Place 4 continent-scale synoptic cyclones across the globe (2 visible on hero orbital hemisphere!)
  vec3 p = dir;
  p = applyCycloneSwirl(p, vec3(0.72, 0.52,  0.46), 0.34, 4.6,  1.0); // Hero Northern ocean cyclone (huge spiral in Shot 1!)
  p = applyCycloneSwirl(p, vec3(0.84, -0.34, 0.42), 0.28, 4.2, -1.0); // Southern hemisphere counter-rotating cyclone!
  p = applyCycloneSwirl(p, vec3(0.68, 0.12, -0.72), 0.30, 3.8,  1.0); // Eastern continental frontal system
  p = applyCycloneSwirl(p, vec3(-0.75, 0.44, 0.49), 0.35, 4.4,  1.0); // Far-side ocean super-typhoon

  // Synoptic planetary wind shear & domain warp
  vec3 windWarp = vec3(
    fbm(p * 3.2 + vec3(4.1, 0.0, 1.3)),
    fbm(p * 3.2 + vec3(-2.4, 5.7, -1.9)),
    fbm(p * 3.2 + vec3(1.2, -3.3, 6.4))
  ) - 0.5;
  vec3 q = normalize(p + windWarp * 0.24);

  // Base global synoptic cloud streaks & trade-wind belts (ITCZ near equator + mid-lat storm tracks)
  float lat = dir.y;
  float stormTracks = 0.62 + 0.38 * cos(lat * 7.2);
  float baseClouds = fbm(q * vec3(4.8, 7.2, 4.8) + windWarp * 1.3);
  float fineBands = fbm(q * 13.5 - windWarp * 1.6);
  // Keep ~45-55% global coverage so blue oceans, sun glint, and continents shine cleanly between swirling weather systems!
  float coverage = smoothstep(0.40, 0.74, baseClouds * 0.70 + fineBands * 0.30) * stormTracks;

  // Enhance spiral arm definition around the main cyclones (with crisp dark eye & zero outer ring!)
  vec3 c1 = normalize(vec3(0.72, 0.52, 0.46));
  float a1 = acos(clamp(dot(dir, c1), -1.0, 1.0));
  float eye1 = smoothstep(0.012, 0.032, a1) * (1.0 - smoothstep(0.06, 0.42, a1));
  float arms1 = fbm(q * 13.0 + vec3(2.0, 1.0, 0.0));
  coverage = max(coverage, eye1 * smoothstep(0.32, 0.68, arms1) * 0.96);
  coverage *= mix(1.0, smoothstep(0.008, 0.025, a1), 1.0 - smoothstep(0.024, 0.06, a1));

  vec3 c2 = normalize(vec3(0.84, -0.34, 0.42));
  float a2 = acos(clamp(dot(dir, c2), -1.0, 1.0));
  float eye2 = smoothstep(0.010, 0.026, a2) * (1.0 - smoothstep(0.05, 0.32, a2));
  float arms2 = fbm(q * 14.0 + vec3(-4.0, 2.0, 1.0));
  coverage = max(coverage, eye2 * smoothstep(0.34, 0.70, arms2) * 0.92);

  // Smoothly enrich broken cumulus cloud field over the Hero region (near normalize(1, 0.24, 0))
  // using gentle matching frequencies so it's 100% seamless from orbit AND lush for Shots 3, 4, 5 & Demo!
  vec3 heroDir = normalize(vec3(1.0, 0.24, 0.0));
  float heroAng = acos(clamp(dot(dir, heroDir), -1.0, 1.0));
  if (heroAng < 0.16) {
    float heroEnv = 1.0 - smoothstep(0.03, 0.16, heroAng);
    float heroCumulus = fbm(dir * 38.0 + vec3(3.2, -1.7, 4.4));
    float heroPuffs = fbm(dir * 76.0 + vec3(-5.1, 2.8, 1.3));
    float sculpted = smoothstep(0.30, 0.64, heroCumulus * 0.68 + heroPuffs * 0.32);

    // Rich sunlit cumulus deck across alpine/canyon corridor + demo cloud descent zone
    vec3 eastAxis = vec3(0.0, 0.0, -1.0);
    float localEast = dot(dir - heroDir, eastAxis);
    float demoCloudDeck = exp(-pow((localEast - 0.0055) / 0.0065, 2.0) - pow((dir.y - heroDir.y) / 0.0075, 2.0));
    sculpted = clamp(sculpted + demoCloudDeck * 0.38, 0.0, 0.96);

    // Keep slight dramatic clearing low on western sunset horizon so sunset rays paint the beach & clouds gold!
    float sunsetWindow = exp(-pow((localEast + 0.009) / 0.007, 2.0) - pow((dir.y - heroDir.y) / 0.007, 2.0));
    sculpted *= (1.0 - sunsetWindow * 0.38);

    coverage = mix(coverage, sculpted, heroEnv * 0.85);
  }

  float cloudType = clamp(fbm(q * 9.0 + vec3(11.3, -4.2, 2.1)) * 1.15, 0.15, 1.0);
  float density = clamp(0.65 + 0.45 * fbm(q * 18.0 - vec3(3.1, 7.2, 1.4)), 0.35, 1.0);
  float phase = fbm(q * 12.0 + vec3(5.5, 2.2, -6.1));

  fragColor = vec4(clamp(coverage, 0.0, 1.0), cloudType, density, phase);
}
`;
