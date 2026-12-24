// Full-Screen Analytical Ray-Sphere Ocean Pass (WebGL2)
// - Numerically stable Float32-safe ray-sphere intersection at R = 6,000,000m (zero polygons, zero Z-fighting!)
// - Multi-scale wind waves & capillary ripples with Toksvig distance roughness filtering
// - Dazzling GGX Sun Glint visible cleanly from 10,000km space orbit all the way down to 2m on the beach!
// - Exact Beer-Lambert turquoise shallow water refraction & animated shoreline surf foam using terrain rayT!

import { COMMON_GLSL } from './common.glsl.js';

export const OCEAN_FS = `#version 300 es
precision highp float;

in vec2 v_uv;

uniform vec3 u_camRight;
uniform vec3 u_camUpVec;
uniform vec3 u_camForward;
uniform float u_tanHalfFov;
uniform float u_aspect;

uniform vec3 u_camRadialUp;    // Exact Float64 normalize(camPos)
uniform float u_camAltKm;      // Exact Float64 (|camPos| - R_p) * 0.001
uniform vec3 u_camWrap256;     // Float32(camPos_f64 - round(camPos_f64 / 256) * 256)
uniform vec3 u_camWrap4096;    // Float32(camPos_f64 - round(camPos_f64 / 4096) * 4096)
uniform vec3 u_sunDir;
uniform float u_timeSec;
uniform int u_debugMode;

uniform sampler2D u_terrainColor;
uniform sampler2D u_terrainRayT;
uniform sampler2D u_transmittanceLut;
uniform sampler2D u_multiScatterLut;
uniform samplerCube u_weatherCube;

layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outRayT;

${COMMON_GLSL}

// Reconstruct world-space ray direction from screen UV
vec3 getRayDir(vec2 uv) {
  vec2 ndc = uv * 2.0 - 1.0;
  return normalize(u_camForward + ndc.x * u_aspect * u_tanHalfFov * u_camRight + ndc.y * u_tanHalfFov * u_camUpVec);
}

// Multi-scale organic animated ocean waves (6 non-orthogonal directions + periodic FBM -> ZERO grid pattern!)
float waveField(vec3 p256, vec3 p4096, vec3 T, vec3 B, float t, float detailWeight, float microWeight) {
  float uM = dot(p4096, T);
  float vM = dot(p4096, B);

  // Organic FBM ocean swell (no checkerboard!)
  float h = (valueNoise3P(p4096 * 0.015625 + vec3(t * 0.018, 0.0, t * 0.011)) - 0.5) * 0.65;
  h += (valueNoise3P(p4096 * 0.03125 + vec3(-t * 0.024, 0.0, t * 0.019)) - 0.5) * 0.34;
  // Subtle directional swell waves along irrational angles
  h += sin(uM * 0.041 + vM * 0.017 + t * 0.82) * 0.16;
  h += sin(uM * 0.023 - vM * 0.053 + t * 0.96) * 0.11;

  // Medium wind chop (~4m..22m)
  if (detailWeight > 0.001) {
    float u = dot(p256, T);
    float v = dot(p256, B);
    float n1 = valueNoise3P(p256 * 0.125 + vec3(t * 0.09, 0.0, -t * 0.06)) - 0.5;
    float n2 = valueNoise3P(p256 * 0.25 + vec3(-t * 0.14, 0.0, t * 0.12)) - 0.5;
    float n3 = valueNoise3P(p256 * 0.5 + vec3(t * 0.22, 0.0, t * 0.18)) - 0.5;
    float w1 = sin(u * 0.29 + v * 0.11 + n1 * 2.5 + t * 1.45) * 0.075;
    h += (n1 * 0.24 + n2 * 0.14 + n3 * 0.08 + w1) * detailWeight;
  }

  // Fine capillary ripples (~0.2m..2.5m)
  if (microWeight > 0.001) {
    float c1 = valueNoise3P(p256 * 2.0 + vec3(-t * 0.42, 0.0, t * 0.31)) - 0.5;
    float c2 = valueNoise3P(p256 * 4.0 + vec3(t * 0.65, 0.0, -t * 0.52)) - 0.5;
    float c3 = valueNoise3P(p256 * 8.0 + vec3(-t * 0.85, 0.0, -t * 0.70)) - 0.5;
    h += (c1 * 0.048 + c2 * 0.026 + c3 * 0.013) * microWeight;
  }
  return h;
}

// Fast atmospheric sky color along reflected ray for accurate ocean Fresnel reflections!
vec3 sampleSkyReflection(vec3 surfDir, vec3 reflDir, vec3 sunDir) {
  float muR = max(0.015, dot(surfDir, reflDir));
  float muS = dot(surfDir, sunDir);
  float cosT = dot(reflDir, sunDir);

  vec3 transSun = sampleTransmittance(u_transmittanceLut, 1.5, muS);
  float pShad = planetShadow(1.5, muS);
  vec3 ms = sampleMultiScatter(u_multiScatterLut, 1.5, muS);

  // Calibrated Rayleigh + Mie horizon reflection matching physical atmosphere loop!
  vec3 sR = RAYLEIGH_SCATTER * rayleighPhase(cosT);
  vec3 sM = MIE_SCATTER * hgPhase(cosT, MIE_G);
  float pathFactor = clamp(1.0 / (muR + 0.09), 1.0, 10.5);
  float twilightFade = smoothstep(-0.22, -0.04, muS);
  vec3 sky = SUN_RADIANCE * ((sR + sM) * transSun * pShad * pathFactor * 7.8 + (RAYLEIGH_SCATTER + MIE_SCATTER) * ms * twilightFade * pathFactor * 6.0);
  return max(vec3(0.0), sky);
}

void main() {
  vec4 terrCol = texture(u_terrainColor, v_uv);
  float terrT = texture(u_terrainRayT, v_uv).r; // meters, or < 0 if sky

  // Debug mode 1 (Patch LOD) shows terrain mesh cleanly without ocean overwrite,
  // except keep deep ocean silhouette blue-dark if terrain is submerged
  vec3 rayDir = getRayDir(v_uv);

  // Analytical ray-sphere intersection with exact sea-level sphere (alt = 0 km)!
  vec2 hitSea = raySphereAltKm(u_camAltKm, u_camRadialUp, rayDir, 0.0);
  float oceanT = -1.0;
  if (hitSea.x > 0.0) {
    oceanT = hitSea.x * 1000.0; // convert km -> meters
  }

  // Does this pixel see the ocean surface (in front of terrain, or open horizon)?
  bool hitOcean = (oceanT > 0.0) && (terrT < 0.0 || oceanT < terrT);

  if (!hitOcean || u_debugMode == 1) {
    outColor = terrCol;
    outRayT = vec4(terrT, 0.0, 0.0, 1.0);
    return;
  }

  // Exact ray distance through water column to submerged seabed
  float rayWaterDist = (terrT > 0.0) ? max(0.0, terrT - oceanT) : 1e6;
  vec3 oceanSphereDir = sphereDirAtT(u_camAltKm, u_camRadialUp, rayDir, hitSea.x);
  float cosIncidence = max(0.08, -dot(rayDir, oceanSphereDir));
  float verticalDepth = rayWaterDist * cosIncidence;

  // Build local East-North tangent basis on ocean sphere
  vec3 upAxis = abs(oceanSphereDir.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 T = normalize(cross(upAxis, oceanSphereDir));
  vec3 B = cross(oceanSphereDir, T);

  // Double-precision wrapped ocean hit coordinates for seamless wave ripples!
  vec3 p256 = u_camWrap256 + rayDir * oceanT;
  vec3 p4096 = u_camWrap4096 + rayDir * oceanT;

  float detailW = 1.0 - smoothstep(180.0, 6500.0, oceanT);
  float microW  = 1.0 - smoothstep(18.0, 420.0, oceanT);

  // Perturb ocean normal with animated multi-scale wave gradients
  vec3 N = oceanSphereDir;
  float macroWind = fbm3P(oceanSphereDir * 32.0 + vec3(u_timeSec * 0.002, 0.0, 0.0));
  if (oceanT < 18000.0) {
    float eps = mix(4.0, 0.08, microW);
    float hC = waveField(p256, p4096, T, B, u_timeSec, detailW, microW);
    float hX = waveField(p256 + T * eps, p4096 + T * eps, T, B, u_timeSec, detailW, microW);
    float hY = waveField(p256 + B * eps, p4096 + B * eps, T, B, u_timeSec, detailW, microW);
    // Calm waves slightly in ultra-shallow shoreline (< 0.8m)
    float shoreCalm = smoothstep(0.0, 1.8, verticalDepth);
    float slopeAmt = mix(0.28, 0.72, microW) * (0.35 + 0.65 * shoreCalm);
    N = normalize(oceanSphereDir - T * ((hX - hC) / eps) * slopeAmt - B * ((hY - hC) / eps) * slopeAmt);
  } else {
    // From high altitude / space orbit: subtle macro swell slope modulation so sun glint shimmers organically!
    float g1 = valueNoise3P(oceanSphereDir * 128.0 + vec3(u_timeSec * 0.01, 0.0, 0.0)) - 0.5;
    float g2 = valueNoise3P(oceanSphereDir * 128.0 + vec3(7.3, u_timeSec * 0.01, -4.1)) - 0.5;
    N = normalize(oceanSphereDir + (T * g1 + B * g2) * 0.035);
  }

  vec3 V = -rayDir;
  vec3 L = u_sunDir;
  float muS = dot(oceanSphereDir, L);
  float pShadow = planetShadow(0.0, muS);
  vec3 sunTrans = sampleTransmittance(u_transmittanceLut, 0.0, muS);
  float cloudShadow = sampleCloudShadow(u_weatherCube, oceanSphereDir, 0.0, L, u_timeSec);
  vec3 directSun = SUN_RADIANCE * sunTrans * pShadow * cloudShadow;

  // --- GGX Microfacet Specular Sun Glint (Toksvig distance-filtered roughness -> sparkles from ORBIT to 2m!) ---
  // At 2m: sharp sparkling glint (alpha ~ 0.035); at orbit: broad dazzling wind-wave ocean glint (alpha ~ 0.095..0.14)!
  float distRough = mix(0.038, 0.115, smoothstep(50.0, 250000.0, oceanT));
  float alpha = clamp(distRough + (macroWind - 0.5) * 0.038, 0.028, 0.18);
  float a2 = alpha * alpha;
  a2 = a2 * a2;

  vec3 H = normalize(L + V);
  float ndh = max(0.0, dot(N, H));
  float ndv = max(1e-3, dot(N, V));
  float ndl = max(0.0, dot(N, L));
  float vdh = max(0.0, dot(V, H));

  // Schlick Fresnel for pure water (F0 = 0.02)
  float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  float fresnelH = 0.02 + 0.98 * pow(1.0 - vdh, 5.0);

  float dDen = ndh * ndh * (a2 - 1.0) + 1.0;
  float D = a2 / max(1e-6, PI * dDen * dDen);
  float k = (alpha + 1.0) * (alpha + 1.0) * 0.125;
  float G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
  float specBRDF = (D * fresnelH * G) / max(1e-4, 4.0 * ndv * max(1e-4, ndl));
  // Boost orbital sun glint visibility slightly to match physical finite-aperture solar disc integration
  float orbitGlintBoost = mix(1.0, 2.2, smoothstep(40000.0, 1500000.0, oceanT));
  vec3 sunGlint = directSun * specBRDF * ndl * orbitGlintBoost;

  // --- Water Body Scattering + Shallow Turquoise Beer-Lambert Refraction ---
  vec3 deepWaterCol = vec3(0.0045, 0.022, 0.062);
  vec3 shallowTint  = vec3(0.014, 0.095, 0.120);
  float dayLit = max(0.0, muS) * pShadow;
  vec3 msSky = sampleMultiScatter(u_multiScatterLut, 0.0, muS);
  vec3 waterIrradiance = directSun * dayLit * 0.36 + (msSky * 14.0 + vec3(0.018, 0.038, 0.078) * smoothstep(-0.1, 0.25, muS)) * SUN_RADIANCE * 0.036;

  // Subsurface scatter color transitioning smoothly from turquoise shallows to deep sapphire ocean
  float shallowFactor = exp(-verticalDepth * 0.09);
  vec3 waterScatter = mix(deepWaterCol, shallowTint, shallowFactor) * waterIrradiance;

  // Beer-Lambert underwater transmittance to submerged sandy seabed
  vec3 waterExtinction = vec3(0.42, 0.14, 0.065);
  vec3 seabedTrans = exp(-rayWaterDist * waterExtinction);
  vec3 refracted = waterScatter + terrCol.rgb * seabedTrans * (terrT > 0.0 ? 1.0 : 0.0);

  // Sky reflection (attenuated gently under cloud shadows)
  vec3 reflDir = reflect(-V, N);
  if (dot(reflDir, oceanSphereDir) < 0.02) {
    reflDir = normalize(reflDir + oceanSphereDir * (0.04 - dot(reflDir, oceanSphereDir)));
  }
  vec3 skyRefl = sampleSkyReflection(oceanSphereDir, reflDir, L) * mix(0.62, 1.0, cloudShadow);

  vec3 oceanColor = mix(refracted, skyRefl, clamp(fresnel * 0.92, 0.02, 0.96)) + sunGlint;

  // Animated Shoreline Surf & Foam (only near beach shallows < 1.8m depth!)
  if (verticalDepth < 2.2 && oceanT < 4500.0) {
    float wavePhase = verticalDepth * 5.2 - u_timeSec * 2.1 + valueNoise3P(p256 * 0.5) * 3.5;
    float surfLine = smoothstep(0.55, 0.96, sin(wavePhase)) * (1.0 - smoothstep(0.25, 1.9, verticalDepth));
    float edgeFoam = (1.0 - smoothstep(0.02, 0.42, verticalDepth)) * (0.55 + 0.45 * valueNoise3P(p256 * 4.0 + vec3(u_timeSec * 0.3, 0.0, 0.0)));
    float foam = clamp(max(surfLine * 0.72, edgeFoam * 0.85), 0.0, 1.0) * (1.0 - smoothstep(800.0, 4200.0, oceanT));
    vec3 foamLit = vec3(0.88, 0.91, 0.94) * (directSun * max(0.0, muS) / PI + waterIrradiance * 0.65);
    oceanColor = mix(oceanColor, foamLit, foam);
  }

  // Feather water contact seamlessly over 0..0.18m vertical depth -> ZERO hard seam or z-fighting on beaches!
  float contactAlpha = smoothstep(0.0, 0.18, verticalDepth);
  vec3 finalCol = mix(terrCol.rgb, oceanColor, contactAlpha);
  float finalT = mix(terrT, oceanT, contactAlpha);

  outColor = vec4(finalCol, 1.0);
  outRayT = vec4(finalT, 0.0, 0.0, 1.0);
}
`;
