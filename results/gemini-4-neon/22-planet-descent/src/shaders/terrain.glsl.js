// Terrain CDLOD Vertex & PBR Biome + Sub-mm Micro-Detail Fragment Shader
// Uses Float64-computed RTE patch origins, continuous vertex/normal geomorphing,
// exact logarithmic gl_FragDepth, wrapped 256m/4096m detail coordinates,
// physical atmosphere LUT sunlight/skylight, and cloud shadows!

import { COMMON_GLSL } from './common.glsl.js';

export const TERRAIN_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 a_posLocal;
layout(location = 1) in vec3 a_posCoarseLocal;
layout(location = 2) in vec3 a_normal;
layout(location = 3) in vec3 a_normalCoarse;
layout(location = 4) in vec4 a_biome; // elev_m, moisture, sand, rock
layout(location = 5) in vec4 a_extra; // snow, canyon, gridU, gridV

uniform mat4 u_viewProjRot;      // Pure rotation view * projection (RTE: camera is at origin!)
uniform vec3 u_patchOriginRTE;   // Float32(O_patch_f64 - P_cam_f64)
uniform vec3 u_patchWrap256;     // Float32(O_patch_f64 - round(P_cam_f64 / 256) * 256)
uniform vec3 u_patchWrap4096;    // Float32(O_patch_f64 - round(P_cam_f64 / 4096) * 4096)
uniform vec3 u_camPosKm;         // Camera position in km (for unit sphere dir on macro scale)
uniform vec2 u_morphRange;       // [morphStart, morphEnd] meters
uniform float u_logDepthFcoef;   // 1.0 / log2(far * C + 1.0)
uniform float u_logDepthC;

out vec3 v_posRTE;
out vec3 v_normal;
out vec3 v_wrap256;
out vec3 v_wrap4096;
out vec3 v_sphereDir;
out vec4 v_biome;
out vec4 v_extra;
out float v_viewZ;
out float v_morph;

void main() {
  // Compute CDLOD morph factor from vertex's RTE distance to camera (guarantees zero T-junction cracks!)
  vec3 fineRTE = u_patchOriginRTE + a_posLocal;
  float vertDist = length(fineRTE);
  float m = clamp((vertDist - u_morphRange.x) / max(1e-3, u_morphRange.y - u_morphRange.x), 0.0, 1.0);

  vec3 posLocal = mix(a_posLocal, a_posCoarseLocal, m);
  vec3 posRTE = u_patchOriginRTE + posLocal;
  vec3 norm = normalize(mix(a_normal, a_normalCoarse, m));

  vec4 clip = u_viewProjRot * vec4(posRTE, 1.0);
  // View-space depth = clip.w for standard perspective projection
  float viewZ = max(1e-4, clip.w);

  // Vertex log-depth (refined per-fragment via gl_FragDepth for zero Z-fighting across huge triangles!)
  clip.z = (2.0 * log2(max(1e-6, viewZ * u_logDepthC + 1.0)) * u_logDepthFcoef - 1.0) * clip.w;
  gl_Position = clip;

  v_posRTE = posRTE;
  v_normal = norm;
  v_wrap256 = u_patchWrap256 + posLocal;
  v_wrap4096 = u_patchWrap4096 + posLocal;
  v_sphereDir = normalize(u_camPosKm + posRTE * 0.001);
  v_biome = a_biome;
  v_extra = a_extra;
  v_viewZ = viewZ;
  v_morph = m;
}
`;

export const TERRAIN_FS = `#version 300 es
precision highp float;

in vec3 v_posRTE;
in vec3 v_normal;
in vec3 v_wrap256;
in vec3 v_wrap4096;
in vec3 v_sphereDir;
in vec4 v_biome;
in vec4 v_extra;
in float v_viewZ;
in float v_morph;

uniform vec3 u_sunDir;
uniform float u_timeSec;
uniform float u_logDepthFcoef;
uniform float u_logDepthC;
uniform int u_debugMode;
uniform float u_patchLevel;
uniform float u_patchWidth;

uniform sampler2D u_transmittanceLut;
uniform sampler2D u_multiScatterLut;
uniform samplerCube u_weatherCube;

layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outRayT;

${COMMON_GLSL}

// Stable spherical tangent basis (depends ONLY on sphere radial upDir, NEVER on bumpy vertex normal!)
// Prevents normal-curvature phase distortion & bullseye contours on sand ripples!
vec3 buildSphereTangent(vec3 upDir) {
  vec3 pole = abs(upDir.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  return normalize(cross(pole, upDir));
}

// Natural wind-blown sand ripples (constant-basis, organic branching ridges ~0.38m wavelength)
// + fine multi-scale sand grain micro-relief down to sub-centimeter grit!
float sampleSandHeight(vec3 p256, vec3 sT, vec3 sB, float rippleWeight, float grainWeight) {
  float u = dot(p256, sT);
  float v = dot(p256, sB);
  // Subtle organic domain warp so ripples fork and meander like real desert/beach wind ripples
  float w1 = valueNoise3P(p256 * 0.5) * 1.45 + valueNoise3P(p256 * 1.0) * 0.45;
  float w2 = valueNoise3P(p256 * 0.25 + vec3(7.3, 1.9, -4.1));
  float phase = u * 16.0 + v * 2.4 + w1 * 2.2;
  // Asymmetric sawtooth-like wind ripple profile (sharp lee crest, gentle windward slope)
  float ripple = (sin(phase) + 0.32 * sin(phase * 2.0 + 0.85)) * (0.45 + 0.55 * w2);
  // Secondary subtle cross-swell undulation (~2m scale)
  float swell = (valueNoise3P(p256 * 0.5 + vec3(2.1, -3.4, 5.2)) - 0.5) * 0.04;
  // Fine crystalline sand grains (1cm..4cm grit & sub-cm micro-pitting)
  float g1 = valueNoise3P(p256 * 32.0) - 0.5;
  float g2 = valueNoise3P(p256 * 64.0) - 0.5;
  float g3 = valueNoise3P(p256 * 128.0) - 0.5;
  float grains = (g1 * 0.42 + g2 * 0.36 + g3 * 0.22) * grainWeight;
  return ripple * 0.011 * rippleWeight + swell + grains * 0.0085;
}

// Stratified fractured rock + weathered coastal cobbles & pebbles
float sampleRockHeight(vec3 p256, vec3 p4096, float elevM, float microWeight) {
  float strataWarp = valueNoise3P(p4096 * 0.0625) * 14.0 + valueNoise3P(p256 * 0.25) * 1.1;
  float strata = sin((elevM + strataWarp) * 0.42) * 0.45 + sin((elevM + strataWarp) * 1.35) * 0.20;
  float crack1 = 1.0 - abs(valueNoise3P(p256 * 1.0) * 2.0 - 1.0);
  float crack2 = 1.0 - abs(valueNoise3P(p256 * 4.0) * 2.0 - 1.0);
  float rough = (valueNoise3P(p256 * 16.0) * 0.55 + valueNoise3P(p256 * 64.0) * 0.45) - 0.5;
  return strata * 0.14 + crack1 * 0.14 + crack2 * 0.065 + rough * 0.032 * microWeight;
}

// Vibrant turbo-like palette for LOD level debug visualization
vec3 lodColor(float lvl) {
  float t = clamp(lvl / 22.0, 0.0, 1.0);
  vec3 c0 = vec3(0.14, 0.22, 0.72);
  vec3 c1 = vec3(0.06, 0.68, 0.78);
  vec3 c2 = vec3(0.28, 0.85, 0.34);
  vec3 c3 = vec3(0.95, 0.78, 0.15);
  vec3 c4 = vec3(0.95, 0.25, 0.18);
  vec3 c5 = vec3(0.92, 0.28, 0.88);
  if (t < 0.2) return mix(c0, c1, t * 5.0);
  if (t < 0.4) return mix(c1, c2, (t - 0.2) * 5.0);
  if (t < 0.6) return mix(c2, c3, (t - 0.4) * 5.0);
  if (t < 0.8) return mix(c3, c4, (t - 0.6) * 5.0);
  return mix(c4, c5, (t - 0.8) * 5.0);
}

void main() {
  // Exact fragment logarithmic depth (eliminates Z-fighting across 0.15m .. 40,000km!)
  gl_FragDepth = log2(max(1e-6, v_viewZ * u_logDepthC + 1.0)) * u_logDepthFcoef;

  float rayDistM = length(v_posRTE);
  outRayT = vec4(rayDistM, 0.0, 0.0, 1.0);

  vec3 N = normalize(v_normal);
  vec3 upDir = normalize(v_sphereDir);
  vec3 V = normalize(-v_posRTE);
  float elevM = v_biome.x;
  float moisture = v_biome.y;
  float sandW = v_biome.z;
  float rockW = v_biome.w;
  float snowW = v_extra.x;
  float canyonW = v_extra.y;
  vec2 patchUV = v_extra.zw;

  // --- Debug Mode 1: Patch LOD size & wireframe visualization ---
  if (u_debugMode == 1) {
    vec3 col = lodColor(u_patchLevel);
    // Crisp dark patch border outline + subtle 16x16 cell grid lines!
    vec2 edge = min(patchUV, 1.0 - patchUV);
    float border = 1.0 - smoothstep(0.0, 0.022, min(edge.x, edge.y));
    vec2 cell = abs(fract(patchUV * 16.0 - 0.5) - 0.5) / max(vec2(1e-4), fwidth(patchUV * 16.0));
    float wire = 1.0 - smoothstep(0.4, 1.3, min(cell.x, cell.y));
    float ndl = max(0.25, dot(N, u_sunDir) * 0.75 + 0.35);
    col *= ndl;
    col = mix(col, vec3(0.04, 0.06, 0.08), wire * 0.42);
    col = mix(col, vec3(1.0, 1.0, 1.0), border * 0.85);
    outColor = vec4(col, 1.0);
    return;
  }

  // --- Distance-adaptive multi-scale procedural surface shading & micro-normals ---
  float slope = 1.0 - clamp(dot(N, upDir), 0.0, 1.0);

  // Macro & meso noise (zero seams, double-precision wrapped!)
  float macroN = valueNoise3P(upDir * 64.0);
  float mesoN  = fbm3P(v_wrap4096 * 0.0625);  // ~16m features (exact periodic on 4096m wrap!)
  float fineN  = fbm3P(v_wrap256 * 1.0);      // ~1m features (exact periodic on 256m wrap!)

  // Distance weights for close-up detail (fade out smoothly to eliminate moire from orbit!)
  float nearDetail = 1.0 - smoothstep(80.0, 900.0, rayDistM);
  float microDetail = 1.0 - smoothstep(6.0, 65.0, rayDistM);
  float grainDetail = 1.0 - smoothstep(1.5, 16.0, rayDistM);

  // --- Biome Albedo Blending (linear PBR reflectance!) ---
  // 1. Ocean floor / wet sand / dry golden beach sand / ochre desert sand
  vec3 seabedCol = mix(vec3(0.03, 0.05, 0.065), vec3(0.16, 0.14, 0.10), smoothstep(-35.0, -1.0, elevM));
  vec3 drySandCol = mix(vec3(0.44, 0.35, 0.23), vec3(0.54, 0.42, 0.26), fineN * 0.55 + mesoN * 0.45);
  vec3 desertCol  = mix(vec3(0.46, 0.26, 0.14), vec3(0.58, 0.35, 0.19), mesoN * 0.6 + macroN * 0.4);
  vec3 sandCol = mix(drySandCol, desertCol, smoothstep(80.0, 550.0, elevM));

  // Wet sand near shoreline (elev < 1.3m: darker albedo, lower roughness, wave-lapped sheen!)
  float wetMask = (1.0 - smoothstep(-0.2, 1.65, elevM)) * smoothstep(-6.0, -0.4, elevM);
  sandCol = mix(sandCol, sandCol * 0.46, wetMask * 0.85);

  // 2. Vegetation: lush coastal valleys, temperate forests, alpine tundra
  vec3 forestCol = mix(vec3(0.055, 0.115, 0.042), vec3(0.11, 0.175, 0.062), mesoN);
  vec3 grassCol  = mix(vec3(0.13, 0.18, 0.068), vec3(0.22, 0.23, 0.095), macroN);
  vec3 vegCol = mix(grassCol, forestCol, smoothstep(0.35, 0.78, moisture));
  // Subtle dry scrub in arid foothills
  vegCol = mix(vec3(0.24, 0.20, 0.12), vegCol, smoothstep(0.18, 0.46, moisture));

  // 3. Stratified Canyon Sandstone & Alpine Granite Rock
  float strataPhase = (elevM + (mesoN - 0.5) * 45.0) * 0.085;
  float band1 = 0.5 + 0.5 * sin(strataPhase);
  float band2 = 0.5 + 0.5 * sin(strataPhase * 3.1 + 1.4);
  vec3 canyonRock = mix(vec3(0.32, 0.14, 0.085), vec3(0.52, 0.27, 0.15), band1);
  canyonRock = mix(canyonRock, vec3(0.22, 0.12, 0.09), band2 * 0.38);
  vec3 graniteRock = mix(vec3(0.14, 0.135, 0.13), vec3(0.27, 0.255, 0.24), mesoN * 0.6 + fineN * 0.4);
  vec3 rockCol = mix(graniteRock, canyonRock, clamp(canyonW * 1.25 + (1.0 - moisture) * 0.35, 0.0, 1.0));

  // 4. Eternal Snow & Glaciers (accumulates naturally on flatter slopes, sheds off sheer cliffs!)
  float snowSlopeMask = smoothstep(0.46, 0.14, slope + (mesoN - 0.5) * 0.18);
  float finalSnow = clamp(snowW * mix(0.25, 1.15, snowSlopeMask), 0.0, 1.0);
  // Polar ice caps cover even moderately sloped terrain
  finalSnow = max(finalSnow, smoothstep(0.87, 0.94, abs(upDir.y)));
  vec3 snowCol = mix(vec3(0.68, 0.75, 0.84), vec3(0.84, 0.87, 0.91), mesoN * 0.5 + 0.5);

  // Combine biomes with physical slope transitions
  float steepRock = smoothstep(0.13, 0.34, slope + (mesoN - 0.5) * 0.10);
  float finalRock = clamp(max(rockW * 0.9, steepRock), 0.0, 1.0);
  float finalSand = clamp(sandW * (1.0 - finalRock * 0.78), 0.0, 1.0);

  vec3 albedo = vegCol;
  albedo = mix(albedo, sandCol, finalSand);
  albedo = mix(albedo, rockCol, finalRock);
  albedo = mix(albedo, seabedCol, smoothstep(0.4, -4.5, elevM));
  albedo = mix(albedo, snowCol, finalSnow);

  // Close-up scattered coastal pebbles, small cobbles & sand grain variation at 2m!
  float pebbleMask = 0.0;
  float pebbleBump = 0.0;
  if (microDetail > 0.001) {
    // Organic rounded beach pebbles & shell/quartz grit clusters
    float pCluster = smoothstep(0.38, 0.72, valueNoise3P(v_wrap256 * 2.0));
    float pCell1 = valueNoise3P(v_wrap256 * 16.0);
    float pCell2 = valueNoise3P(v_wrap256 * 32.0 + vec3(4.2, -1.7, 3.1));
    float pFine = valueNoise3P(v_wrap256 * 64.0);
    float grit  = valueNoise3P(v_wrap256 * 128.0);
    float pBig = smoothstep(0.64, 0.78, pCell1) * pCluster;
    float pSmall = smoothstep(0.66, 0.80, pCell2) * (0.4 + 0.6 * pCluster);
    pebbleMask = clamp(max(pBig, pSmall * 0.85), 0.0, 1.0) * finalSand * microDetail * (1.0 - finalSnow);
    pebbleBump = pebbleMask * 0.014;
    vec3 pebbleCol = mix(vec3(0.11, 0.10, 0.095), vec3(0.32, 0.27, 0.22), pFine);
    albedo = mix(albedo, pebbleCol, pebbleMask * 0.85);
    // Multi-tone quartz & dark basalt sand grain speckle right down to millimeter scale!
    float grainTone = ((grit - 0.5) * 0.28 + (pFine - 0.5) * 0.14) * grainDetail;
    albedo *= (1.0 + grainTone);
  }

  // --- High-Frequency Micro-Normal Synthesis (Sand Ripples, Sand Grains, Rock Crevices!) ---
  vec3 shadedN = N;
  float roughness = mix(0.86, 0.74, finalSand);
  roughness = mix(roughness, 0.86, finalRock);
  roughness = mix(roughness, 0.52, finalSnow);
  roughness = mix(roughness, 0.16, wetMask * finalSand); // Wet shoreline sand reflects sunset!
  roughness = mix(roughness, 0.42, pebbleMask * 0.6);    // Smooth wave-worn pebbles!

  if (nearDetail > 0.001) {
    // Use STABLE sphere tangent basis (zero vertex-normal curvature distortion!)
    vec3 sT = buildSphereTangent(upDir);
    vec3 sB = normalize(cross(upDir, sT));
    // Project onto actual surface tangent plane for accurate bump perturbation
    vec3 T = normalize(sT - N * dot(sT, N));
    vec3 B = normalize(cross(N, T));
    float eps = mix(0.35, 0.012, microDetail);
    float rippleW = (1.0 - smoothstep(14.0, 95.0, rayDistM)) * (1.0 - wetMask * 0.65);

    float hC = 0.0, hX = 0.0, hY = 0.0;
    if (finalSand > 0.05) {
      float sw = finalSand * (1.0 - finalSnow * 0.8);
      hC += sw * sampleSandHeight(v_wrap256, sT, sB, rippleW, grainDetail);
      hX += sw * sampleSandHeight(v_wrap256 + T * eps, sT, sB, rippleW, grainDetail);
      hY += sw * sampleSandHeight(v_wrap256 + B * eps, sT, sB, rippleW, grainDetail);
    }
    if (finalRock > 0.05 || finalSand < 0.95) {
      float rw = (1.0 - finalSand * 0.85) * (1.0 - finalSnow * 0.6);
      hC += rw * sampleRockHeight(v_wrap256, v_wrap4096, elevM, microDetail);
      hX += rw * sampleRockHeight(v_wrap256 + T * eps, v_wrap4096 + T * eps, elevM, microDetail);
      hY += rw * sampleRockHeight(v_wrap256 + B * eps, v_wrap4096 + B * eps, elevM, microDetail);
    }
    if (pebbleMask > 0.01) {
      float pX = smoothstep(0.64, 0.78, valueNoise3P((v_wrap256 + T * eps) * 16.0)) * 0.014;
      float pY = smoothstep(0.64, 0.78, valueNoise3P((v_wrap256 + B * eps) * 16.0)) * 0.014;
      hC += pebbleBump;
      hX += pX * finalSand * microDetail;
      hY += pY * finalSand * microDetail;
    }

    float bumpScale = nearDetail * mix(0.45, 1.15, microDetail);
    float dhdu = clamp(((hX - hC) / eps) * bumpScale, -2.2, 2.2);
    float dhdv = clamp(((hY - hC) / eps) * bumpScale, -2.2, 2.2);
    shadedN = normalize(N - T * dhdu - B * dhdv);
  }

  // --- Physically-Based Lighting using Unified Atmosphere LUTs + Cloud Shadows ---
  float altKm = max(0.0, elevM * 0.001);
  float muS = dot(upDir, u_sunDir);
  float pShadow = planetShadow(altKm, muS);
  vec3 sunTrans = sampleTransmittance(u_transmittanceLut, altKm, muS);
  float cloudShadow = sampleCloudShadow(u_weatherCube, upDir, elevM, u_sunDir, u_timeSec);

  vec3 directSun = SUN_RADIANCE * sunTrans * pShadow * cloudShadow;
  float ndl = max(0.0, dot(shadedN, u_sunDir));
  // Soft macro self-shadowing terminator from planet horizon curvature
  float macroNdl = smoothstep(-0.04, 0.08, dot(N, u_sunDir));
  ndl *= macroNdl;

  // GGX Microfacet Specular (wet beach sheen, snow glints, quartz sand sparkle!)
  vec3 H = normalize(u_sunDir + V);
  float ndh = max(0.0, dot(shadedN, H));
  float ndv = max(1e-4, dot(shadedN, V));
  float vdh = max(0.0, dot(V, H));
  float a2 = roughness * roughness;
  a2 = max(1e-4, a2 * a2);
  float dDenom = ndh * ndh * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * dDenom * dDenom);
  float F0 = mix(0.035, 0.025, wetMask);
  float F = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
  float k = (roughness + 1.0) * (roughness + 1.0) * 0.125;
  float G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
  vec3 spec = vec3((D * F * G) / max(1e-4, 4.0 * ndv * max(1e-4, ndl)));

  // Subtle crystalline quartz sand grain sparkle when viewing sunlit dry sand up close!
  if (grainDetail > 0.01 && finalSand > 0.3 && wetMask < 0.5) {
    float sparkHash = hash31Periodic(floor(v_wrap256 * 128.0));
    float spark = pow(max(0.0, sparkHash - 0.965) / 0.035, 3.0) * pow(ndh, 24.0);
    spec += vec3(1.0, 0.95, 0.85) * spark * 1.4 * grainDetail * finalSand;
  }

  // Physically-derived Skylight / Multi-Scattering Ambient Irradiance (calibrated to exact Hillaire LUT!)
  vec3 msSky = sampleMultiScatter(u_multiScatterLut, altKm, muS);
  float dayFactor = smoothstep(-0.14, 0.25, muS);
  vec3 skyAmb = (msSky * 18.0 + vec3(0.028, 0.052, 0.105) * dayFactor) * SUN_RADIANCE * 0.042;
  float hemi = 0.50 + 0.50 * clamp(dot(shadedN, upDir), -1.0, 1.0);
  // Subtle ambient occlusion in steep crevices & canyons + realistic dark cloud shadow umbra
  float ao = mix(1.0, 0.65, slope * 0.55) * mix(0.68, 1.0, cloudShadow);
  vec3 ambient = albedo * skyAmb * hemi * ao;

  // Faint cool starlight/nightglow on dark hemisphere
  vec3 nightGlow = albedo * vec3(0.0012, 0.0018, 0.0032);

  vec3 lit = (albedo / PI + spec) * directSun * ndl + ambient + nightGlow;
  outColor = vec4(lit, 1.0);
}
`;
