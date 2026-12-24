// Half-Resolution Volumetric Cloud Raymarcher + Temporal Reprojection Filter
// Seamless transition from continent-scale spiral cyclones in orbit ->
// sculpted 3D volumetric cumulus -> misty envelopment when flying inside clouds!

import { COMMON_GLSL } from './common.glsl.js';

export const CLOUDS_FS = `#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 v_uv;

uniform vec3 u_camRight;
uniform vec3 u_camUpVec;
uniform vec3 u_camForward;
uniform float u_tanHalfFov;
uniform float u_aspect;

uniform vec3 u_camRadialUp;
uniform float u_camAltKm;
uniform vec3 u_camPosKmMod64;   // Exact Float64 (camPosKm - round(camPosKm/64)*64) for seamless 3D tiling!
uniform vec3 u_sunDir;
uniform float u_timeSec;
uniform float u_frameIdx;
uniform vec2 u_cloudRes;
uniform int u_debugMode;

uniform sampler2D u_surfaceRayT;
uniform sampler2D u_transmittanceLut;
uniform sampler2D u_multiScatterLut;
uniform sampler3D u_cloudShape3D;
uniform sampler3D u_cloudDetail3D;
uniform samplerCube u_weatherCube;

layout(location = 0) out vec4 outCloud;   // rgb = in-scattered radiance, a = transmittance
layout(location = 1) out vec4 outCloudT;  // r = transmittance-weighted mean cloud distance (km), or -1

${COMMON_GLSL}

vec3 getRayDir(vec2 uv) {
  vec2 ndc = uv * 2.0 - 1.0;
  return normalize(u_camForward + ndc.x * u_aspect * u_tanHalfFov * u_camRight + ndc.y * u_tanHalfFov * u_camUpVec);
}

float remap(float v, float lo, float hi, float nlo, float nhi) {
  return nlo + clamp((v - lo) / max(1e-5, hi - lo), 0.0, 1.0) * (nhi - nlo);
}

// Dual-lobe Henyey-Greenstein phase function (crisp silver lining + luminous back-scatter)
float cloudPhase(float cosTheta) {
  return mix(hgPhase(cosTheta, 0.78), hgPhase(cosTheta, -0.32), 0.28);
}

// Sample global weather cube map with slow planetary drift (matches sampleCloudShadow in common.glsl!)
vec4 sampleWeather(vec3 sphereDir) {
  float drift = u_timeSec * 0.000012;
  float cd = cos(drift), sd = sin(drift);
  vec3 dir = vec3(sphereDir.x * cd - sphereDir.z * sd, sphereDir.y, sphereDir.x * sd + sphereDir.z * cd);
  return texture(u_weatherCube, dir);
}

// Evaluate volumetric cloud extinction density at point along ray
// fastMode: true during light-march or orbital far view to save detail texture tap
float sampleCloudDensity(vec3 pMod64, vec3 sphereDir, float altKm, float distKm, bool fastMode) {
  float hNorm = (altKm - CLOUD_BOT_KM) / (CLOUD_TOP_KM - CLOUD_BOT_KM);
  if (hNorm <= 0.0 || hNorm >= 1.0) return 0.0;

  vec4 weather = sampleWeather(sphereDir);
  float coverage = weather.r;
  if (coverage < 0.06) return 0.0;

  // Height gradient shaped by cloud type (flat cumulus base, rounded billowing tops!)
  float topScale = mix(0.48, 1.0, weather.g);
  float hGrad = smoothstep(0.0, 0.14, hNorm) * (1.0 - smoothstep(topScale * 0.58, topScale, hNorm));
  if (hGrad <= 0.001) return 0.0;

  // Blend smoothly between crisp macro synoptic swirls (from orbit) and full 3D Perlin-Worley cumulus (closer in)!
  float orbitBlend = smoothstep(75.0, 420.0, u_camAltKm);

  // Seamless 3D cloud shape coordinates (period 16 km divides 64 km exactly!)
  vec3 windOff = vec3(u_timeSec * 0.012, 0.0, -u_timeSec * 0.008);
  vec3 uvw = (pMod64 + windOff) / 16.0;
  vec4 shape = texture(u_cloudShape3D, uvw);
  float baseFbm = shape.g * 0.625 + shape.b * 0.25 + shape.a * 0.125;
  float baseShape = remap(shape.r, -(1.0 - baseFbm), 1.0, 0.0, 1.0);
  baseShape *= hGrad;

  // Remap by macro weather coverage
  float cov3D = clamp(mix(coverage, 0.35 + coverage * 0.65, 0.25), 0.0, 1.0);
  float d3D = remap(baseShape, 1.0 - cov3D * 0.92, 1.0, 0.0, 1.0);

  // High-frequency 3D detail erosion near cloud edges when close up (period 2 km divides 64 km!)
  if (!fastMode && d3D > 0.01 && distKm < 85.0 && orbitBlend < 0.85) {
    float detailFade = (1.0 - smoothstep(25.0, 85.0, distKm)) * (1.0 - orbitBlend);
    vec3 detailUVW = (pMod64 + windOff * 1.4) / 2.0;
    vec3 det = texture(u_cloudDetail3D, detailUVW).rgb;
    float detFbm = det.r * 0.625 + det.g * 0.25 + det.b * 0.125;
    // Wispy streaks near base, cauliflower billows near top
    float detMod = mix(detFbm, 1.0 - detFbm, clamp(hNorm * 1.6, 0.0, 1.0));
    d3D = remap(d3D, detMod * 0.34 * detailFade, 1.0, 0.0, 1.0);
  }

  // From space orbit, lean more strongly on the high-res cyclonic weather map so spiral arms are razor crisp!
  float dOrbit = smoothstep(0.16, 0.78, coverage) * hGrad * (0.55 + 0.45 * shape.r);
  float density = mix(d3D, dOrbit, orbitBlend * 0.82);

  // Optical density scaling (km^-1): dense puffy clouds close up, crisp luminous shell from orbit
  float sigmaScale = mix(1.35, 0.95, orbitBlend) * (0.65 + 0.65 * weather.b);
  return max(0.0, density) * sigmaScale;
}

// Short light-march toward the sun for self-shadowing & multi-scattering radiance
float lightMarch(vec3 pMod64, vec3 sphereDir, float altKm, float distKm, vec3 sunDir) {
  float od = 0.0;
  float stepLen = mix(0.28, 0.55, smoothstep(50.0, 400.0, u_camAltKm));
  float t = stepLen * 0.5;
  for (int i = 0; i < 4; i++) {
    vec3 sp = pMod64 + sunDir * t;
    float sAlt = altKm + dot(sphereDir, sunDir) * t;
    if (sAlt > CLOUD_TOP_KM || sAlt < CLOUD_BOT_KM) break;
    vec3 sDir = normalize(sphereDir + (t / (RP_KM + altKm)) * sunDir);
    od += sampleCloudDensity(sp, sDir, sAlt, distKm, true) * stepLen;
    t += stepLen;
    stepLen *= 1.65;
  }
  return od;
}

void main() {
  if (u_debugMode == 1 || u_debugMode == 2 || u_debugMode == 3) {
    outCloud = vec4(0.0, 0.0, 0.0, 1.0);
    outCloudT = vec4(-1.0, 0.0, 0.0, 1.0);
    return;
  }

  vec3 rayDir = getRayDir(v_uv);

  // Read surface ray distance (meters -> km). In Clouds-Only mode, still occlude behind the planet sphere!
  float surfTM = texture(u_surfaceRayT, v_uv).r;
  float surfTKm = (surfTM > 0.0) ? surfTM * 0.001 : 1e9;
  if (u_debugMode == 4) {
    vec2 hitPlanet = raySphereAltKm(u_camAltKm, u_camRadialUp, rayDir, 0.0);
    surfTKm = (hitPlanet.x > 0.0) ? hitPlanet.x : 1e9;
  }

  // Intersect ray with spherical cloud shell [CLOUD_BOT_KM, CLOUD_TOP_KM]
  vec2 hitBot = raySphereAltKm(u_camAltKm, u_camRadialUp, rayDir, CLOUD_BOT_KM);
  vec2 hitTop = raySphereAltKm(u_camAltKm, u_camRadialUp, rayDir, CLOUD_TOP_KM);

  float tStart = -1.0;
  float tEnd = -1.0;

  if (u_camAltKm > CLOUD_TOP_KM) {
    // Above clouds (orbit, atmosphere edge, Shot 3)
    if (hitTop.y > 0.0) {
      tStart = max(0.0, hitTop.x);
      tEnd = (hitBot.x > 0.0) ? hitBot.x : hitTop.y;
    }
  } else if (u_camAltKm >= CLOUD_BOT_KM) {
    // INSIDE cloud layer! Start right at camera (tStart = 0) so we get enveloped in volumetric mist!
    tStart = 0.0;
    tEnd = (hitBot.x > 0.0) ? hitBot.x : hitTop.y;
    tEnd = min(tEnd, 140.0);
  } else {
    // Below clouds (Shot 4 mountains, Shot 5 beach, Shot 6 2m surface)
    if (hitBot.y > 0.0 && hitTop.y > hitBot.y) {
      tStart = hitBot.y;
      tEnd = min(hitTop.y, tStart + 145.0);
    }
  }

  // Clip ray end to terrain/ocean surface occlusion
  tEnd = min(tEnd, surfTKm);

  if (tStart < 0.0 || tEnd <= tStart + 0.001) {
    outCloud = vec4(0.0, 0.0, 0.0, 1.0);
    outCloudT = vec4(-1.0, 0.0, 0.0, 1.0);
    return;
  }

  // Adaptive step count based on regime (orbit vs atmospheric flight)
  bool isOrbit = (u_camAltKm > 180.0);
  int steps = isOrbit ? 18 : 44;

  // Limit max march distance smoothly near grazing horizon
  float marchLen = tEnd - tStart;
  float dt = marchLen / float(steps);
  float jitter = ignNoise(gl_FragCoord.xy, u_frameIdx);
  float t = tStart + dt * jitter;

  float cosTheta = dot(rayDir, u_sunDir);
  float phase0 = cloudPhase(cosTheta);
  float phase1 = mix(hgPhase(cosTheta, 0.35), INV_4PI, 0.4);

  vec3 accumLight = vec3(0.0);
  float transmittance = 1.0;
  float weightedT = 0.0;
  float weightSum = 0.0;

  // Precompute approximate sun color at midpoint for orbit speedup (still exact per-sample inside atmosphere!)
  for (int i = 0; i < 48; i++) {
    if (i >= steps || transmittance < 0.015) break;

    float altKm = altitudeAtT(u_camAltKm, u_camRadialUp, rayDir, t);
    if (altKm >= CLOUD_BOT_KM && altKm <= CLOUD_TOP_KM) {
      vec3 sDir = sphereDirAtT(u_camAltKm, u_camRadialUp, rayDir, t);
      vec3 pMod64 = u_camPosKmMod64 + rayDir * t;

      float dens = sampleCloudDensity(pMod64, sDir, altKm, t, isOrbit);
      if (dens > 0.0015) {
        float hNorm = clamp((altKm - CLOUD_BOT_KM) / (CLOUD_TOP_KM - CLOUD_BOT_KM), 0.0, 1.0);
        float muS = dot(sDir, u_sunDir);
        float pShad = planetShadow(altKm, muS);
        vec3 sunTrans = sampleTransmittance(u_transmittanceLut, altKm, muS);
        vec3 sunCol = SUN_RADIANCE * sunTrans * pShad;

        // Self-shadow optical depth toward sun
        float lightOD = lightMarch(pMod64, sDir, altKm, t, u_sunDir);

        // Multi-scattering approximation (Wrenninge / Hillaire 3-octave energy-conserving scattering)
        // Gives rich silver linings, sunlit puffy tops, and softly illuminated translucent interiors!
        float powder = 1.0 - 0.65 * exp(-dens * 3.8);
        vec3 scatterSun = sunCol * (
            exp(-lightOD) * phase0 * powder
          + 0.42 * exp(-lightOD * 0.36) * phase1
          + 0.16 * exp(-lightOD * 0.12) * INV_4PI
        );

        // Physically-based sky ambient lighting from Multi-Scattering LUT + vertical cloud shading gradient
        vec3 msSky = sampleMultiScatter(u_multiScatterLut, altKm, muS);
        float dayLit = smoothstep(-0.12, 0.22, muS);
        vec3 skyTop = (msSky * 16.0 + vec3(0.038, 0.068, 0.14) * dayLit) * SUN_RADIANCE * 0.038;
        vec3 skyBot = skyTop * vec3(0.42, 0.48, 0.64);
        vec3 ambient = mix(skyBot, skyTop, 0.22 + 0.78 * hNorm);

        vec3 S = (scatterSun + ambient * 0.82) * dens;

        // Exact analytical energy-conserving step integration (zero banding!)
        float stepTrans = exp(-dens * dt);
        vec3 stepInteg = (S - S * stepTrans) / max(1e-5, dens);

        float contribution = transmittance * (1.0 - stepTrans);
        accumLight += transmittance * stepInteg;
        weightedT += t * contribution;
        weightSum += contribution;
        transmittance *= stepTrans;
      }
    }
    t += dt;
  }

  // Smooth horizon fade far away to eliminate distant clipping edge
  if (!isOrbit && weightSum > 0.0) {
    float avgT = weightedT / weightSum;
    float farFade = 1.0 - smoothstep(105.0, 145.0, avgT);
    accumLight *= farFade;
    transmittance = mix(1.0, transmittance, farFade);
  }

  float finalT = (weightSum > 1e-4) ? (weightedT / weightSum) : -1.0;
  outCloud = vec4(accumLight, clamp(transmittance, 0.0, 1.0));
  outCloudT = vec4(finalT, 0.0, 0.0, 1.0);
}
`;

// Temporal Reprojection & 3x3 Variance-Clamped Denoise Pass (keeps half-res clouds silky smooth with zero ghosting!)
export const CLOUDS_TEMPORAL_FS = `#version 300 es
precision highp float;

in vec2 v_uv;

uniform vec3 u_camRight;
uniform vec3 u_camUpVec;
uniform vec3 u_camForward;
uniform float u_tanHalfFov;
uniform float u_aspect;
uniform mat4 u_prevViewProjRot;
uniform vec3 u_camDeltaM;       // Float32(camPos_f64 - prevCamPos_f64)
uniform float u_historyWeight;  // 0.0 on camera cut/shot switch, ~0.82 during smooth motion
uniform vec2 u_invCloudRes;

uniform sampler2D u_currCloud;
uniform sampler2D u_currCloudT;
uniform sampler2D u_prevCloud;

out vec4 fragColor;

vec3 getRayDir(vec2 uv) {
  vec2 ndc = uv * 2.0 - 1.0;
  return normalize(u_camForward + ndc.x * u_aspect * u_tanHalfFov * u_camRight + ndc.y * u_tanHalfFov * u_camUpVec);
}

void main() {
  vec4 curr = texture(u_currCloud, v_uv);
  if (u_historyWeight <= 0.001) {
    fragColor = curr;
    return;
  }

  float cloudTKm = texture(u_currCloudT, v_uv).r;
  vec3 rayDir = getRayDir(v_uv);

  // Reproject cloud hit position (or far sky direction if empty) into previous frame's screen UV
  float reprojDistM = (cloudTKm > 0.0) ? (cloudTKm * 1000.0) : 50000.0;
  vec3 prevPosRTE = rayDir * reprojDistM + u_camDeltaM;
  vec4 prevClip = u_prevViewProjRot * vec4(prevPosRTE, 1.0);
  if (prevClip.w <= 0.0) {
    fragColor = curr;
    return;
  }
  vec2 prevUV = (prevClip.xy / prevClip.w) * 0.5 + 0.5;
  if (any(lessThan(prevUV, vec2(0.002))) || any(greaterThan(prevUV, vec2(0.998)))) {
    fragColor = curr;
    return;
  }

  // 3x3 neighborhood AABB clamp prevents ghosting during fast flight or cloud penetration
  vec4 cMin = curr;
  vec4 cMax = curr;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) continue;
      vec4 s = texture(u_currCloud, v_uv + vec2(float(dx), float(dy)) * u_invCloudRes);
      cMin = min(cMin, s);
      cMax = max(cMax, s);
    }
  }

  vec4 hist = clamp(texture(u_prevCloud, prevUV), cMin, cMax);
  fragColor = mix(curr, hist, u_historyWeight);
}
`;
