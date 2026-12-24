import { ATMO_GLSL_COMMON } from '../atmosphere.js';
import { SHARED_GLSL } from './common.glsl.js';

// Exact cancellation-free ray-sphere ocean rendering pass with:
//  - Multi-octave animated waves anchored to 4096 m Float64 cell grid
//  - Distance-filtered GGX roughness (Toksvig/LEAN) so solar glint blazes from orbit AND sparkles at 2m!
//  - Real sky + cloud Fresnel reflection
//  - Beer-Lambert shallow turquoise -> abyssal sapphire absorption + shoreline surf foam
//  - Drifting cloud shadows & exact unified aerial perspective

export const OCEAN_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;

in vec2 vUV;

uniform sampler2D uSceneColor;
uniform sampler2D uSceneDepth;
uniform sampler2D uWeatherMap;
uniform sampler3D uCloudBase3D;
uniform sampler2D uTransLUT;
uniform sampler2D uMsLUT;

uniform mat4 uInvView;
uniform float uTanHalfFov;
uniform float uAspect;
uniform vec3 uCamUp;
uniform float uCamAltKm;
uniform float uCamAltM;
uniform vec3 uCamRelAnchor; // Float64(camPos - anchorPos4096)
uniform vec3 uSunDir;
uniform float uTime;
uniform float uNearPlane;
uniform float uFarPlane;
uniform int uUseRevZ;
uniform int uDebugMode;

// Exact Float64-computed cancellation-free ocean sphere params (meters)
uniform float uOceanC0;
uniform float uOceanNum;
uniform int uInsideOcean;

// Exact Float64-computed atmosphere sphere params (km)
uniform float uGroundC0;
uniform float uGroundNum;
uniform int uInsideGround;
uniform float uAtmoC0;
uniform float uAtmoNum;
uniform int uInsideAtmo;

out vec4 fragColor;

${ATMO_GLSL_COMMON}
${SHARED_GLSL}

// Smooth 2D wave noise for organic ocean swells (anchored with periodic wrap!)
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Compute ocean wave slope in local tangent plane (east, north)
vec2 waveGrad(vec2 p, float t, float detailAtten) {
  vec2 g = vec2(0.0);
  // Broad rolling ocean swells
  vec2 d1 = vec2(0.86, 0.51);
  vec2 d2 = vec2(-0.42, 0.91);
  vec2 d3 = vec2(0.28, -0.96);
  vec2 d4 = vec2(-0.92, -0.39);

  float ph1 = dot(p, d1) * 0.24 + t * 1.15;
  float ph2 = dot(p, d2) * 0.41 + t * 1.48;
  float ph3 = dot(p, d3) * 0.78 - t * 1.92;
  float ph4 = dot(p, d4) * 1.45 + t * 2.45;

  g += d1 * cos(ph1) * 0.048;
  g += d2 * cos(ph2) * 0.036;
  g += d3 * cos(ph3) * 0.026 * detailAtten;
  g += d4 * cos(ph4) * 0.018 * detailAtten;

  // Fine wind ripples & sparkling capillary wavelets when close
  if (detailAtten > 0.05) {
    vec2 q = p * 0.65 + vec2(t * 0.45, -t * 0.28);
    float eps = 0.12;
    float h0 = vnoise2(q) + 0.5 * vnoise2(q * 2.4 + vec2(-t * 0.8, t * 0.6)) + 0.25 * vnoise2(q * 5.2 + vec2(t * 1.3, t * 0.4));
    float hx = vnoise2(q + vec2(eps, 0.0)) + 0.5 * vnoise2((q + vec2(eps, 0.0)) * 2.4 + vec2(-t * 0.8, t * 0.6)) + 0.25 * vnoise2((q + vec2(eps, 0.0)) * 5.2 + vec2(t * 1.3, t * 0.4));
    float hy = vnoise2(q + vec2(0.0, eps)) + 0.5 * vnoise2((q + vec2(0.0, eps)) * 2.4 + vec2(-t * 0.8, t * 0.6)) + 0.25 * vnoise2((q + vec2(0.0, eps)) * 5.2 + vec2(t * 1.3, t * 0.4));
    g += vec2(hx - h0, hy - h0) * (1.25 * detailAtten);
  }
  return g;
}

void main() {
  vec4 sceneCol = texture(uSceneColor, vUV);
  float rawDepth = texture(uSceneDepth, vUV).r;

  // Bypass ocean styling for debug views except depth/final
  if (uDebugMode == 1 || uDebugMode == 3 || uDebugMode == 4) {
    fragColor = sceneCol;
    return;
  }

  // Reconstruct world ray direction from screen UV
  vec2 ndc = vUV * 2.0 - 1.0;
  vec3 rdView = normalize(vec3(ndc.x * uAspect * uTanHalfFov, ndc.y * uTanHalfFov, -1.0));
  vec3 rd = normalize((uInvView * vec4(rdView, 0.0)).xyz);

  // Exact cancellation-free ray-sphere intersection with ocean sphere R = 6,000,000 m
  float c = -dot(uCamUp, rd);
  if (uInsideOcean == 1 || c < uOceanC0) {
    fragColor = sceneCol;
    return;
  }
  float s = sqrt(max(0.0, (c - uOceanC0) * (c + uOceanC0)));
  float tOcean = uOceanNum / max(1e-7, c + s);

  // Convert terrain depth buffer value to ray distance along rd
  float zViewTerrain = depthToViewZ(rawDepth, uNearPlane, uFarPlane, uUseRevZ == 1);
  float cosView = max(1e-4, -rdView.z);
  float tTerrain = zViewTerrain / cosView;

  // Close range (< 45 km): exact depth buffer intersection for crystal-clear shallow beaches & surf.
  // Orbit range (> 120 km): exact per-texel landMask (sceneCol.a) eliminates coarse patch chord sag flooding!
  float orbitCoastBlend = smoothstep(45000.0, 140000.0, tOcean);
  float landMask = sceneCol.a;
  if (orbitCoastBlend > 0.99 && landMask > 0.98 && rawDepth > 1e-6) {
    fragColor = sceneCol;
    return;
  }
  if (orbitCoastBlend < 0.01 && tTerrain < tOcean && rawDepth > 1e-6) {
    fragColor = sceneCol;
    return;
  }

  if (uDebugMode == 2) {
    if (tTerrain < tOcean && rawDepth > 1e-6) {
      fragColor = sceneCol;
      return;
    }
    float logD = clamp((log2(max(0.2, tOcean)) - log2(0.2)) / (log2(50000000.0) - log2(0.2)), 0.0, 1.0);
    // Distinct ocean tint in depth debug
    fragColor = vec4(mix(vec3(0.08, 0.45, 0.95), vec3(0.02, 0.08, 0.25), logD), 1.0);
    return;
  }

  float waterDepth = (rawDepth <= 1e-6) ? 4000.0 : (orbitCoastBlend > 0.5 ? mix(4000.0, 0.0, landMask) : max(0.0, tTerrain - tOcean));

  // Surface normal (radial sphere dir) at hit point
  vec3 hitRelCam = rd * tOcean;
  vec3 surfDir = normalize(uCamUp * (R_PLANET_M + uCamAltM) + hitRelCam);
  vec3 V = -rd;

  // Build local East/North tangent frame on ocean sphere
  vec3 ref = abs(surfDir.y) > 0.99 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 tangentE = normalize(cross(ref, surfDir));
  vec3 tangentN = normalize(cross(surfDir, tangentE));

  // Distance-filtered effective roughness (Toksvig/LEAN trick):
  // Wave geometry fades smoothly to zero before pixel Nyquist frequency (zero moiré!),
  // while unresolved wave slopes fold into GGX roughness so solar glint blazes from orbit down to 2m!
  float detailAtten = 1.0 - smoothstep(140.0, 3200.0, tOcean);
  float orbitFactor = smoothstep(8000.0, 1200000.0, tOcean);
  vec2 gWave = vec2(0.0);
  if (tOcean < 3500.0 && detailAtten > 0.005) {
    vec3 pAnchor = uCamRelAnchor + hitRelCam;
    vec2 waveUV = vec2(dot(pAnchor, tangentE), dot(pAnchor, tangentN));
    gWave = waveGrad(waveUV, uTime, detailAtten) * detailAtten;
  }
  vec3 N = normalize(surfDir - tangentE * gWave.x - tangentN * gWave.y);

  // Effective microfacet roughness smoothly increases from glassy ripples (0.045) to orbital wave distribution (0.19)
  float roughness = mix(0.048, 0.18, smoothstep(80.0, 180000.0, tOcean));
  // Slight grazing wave smoothing
  float muSun = dot(surfDir, uSunDir);
  vec3 sunTrans = sampleTransmittanceShadowed(uTransLUT, R_EARTH + 0.002, muSun);
  float cloudSh = computeCloudShadow(
    surfDir,
    0.0,
    uSunDir,
    uWeatherMap,
    uCloudBase3D,
    uCamRelAnchor + hitRelCam,
    uTime,
    tOcean < 80000.0
  );

  // Fresnel reflectance (Schlick F0 = 0.02 for seawater)
  float NdotV = max(1e-3, dot(N, V));
  float F = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);

  // Reflected ray sky radiance (real Rayleigh + Mie + Ozone!)
  vec3 R = reflect(-V, N);
  // Keep reflection slightly above tangent plane so dark underside never bleeds through
  float rUp = dot(R, surfDir);
  if (rUp < 0.01) R = normalize(R + surfDir * (0.015 - rUp));

  // Fast sky reflection integral along R (using hit point on ocean sphere)
  vec3 skyScatter, skyTrans;
  float reflAtmoLen = min(400.0, max(40.0, 220.0 / max(0.08, dot(R, surfDir) + 0.12)));
  integrateAtmosphere(surfDir, 0.005, R, uSunDir, 0.0, reflAtmoLen, 8, uTransLUT, uMsLUT, 0.5, skyScatter, skyTrans);

  // Reflect bright clouds overhead on water surface
  vec4 refW = sampleWeather(uWeatherMap, normalize(surfDir + R * 0.003), uTime * 0.00018);
  float refCloud = smoothstep(0.36, 0.72, refW.r) * (1.0 - orbitFactor * 0.6);
  vec3 refCloudCol = SUN_ILLUM * sunTrans * mix(vec3(0.42, 0.45, 0.56), vec3(1.0, 0.92, 0.85), smoothstep(0.0, 0.25, muSun)) * 0.24;
  vec3 skyRefl = mix(skyScatter, refCloudCol * 0.55 + skyScatter * 0.6, refCloud * 0.55);

  // Direct GGX solar glint (blazing molten path on sunset beach & sparkling sun disk from orbit!)
  float NdotL = max(0.0, dot(N, uSunDir));
  vec3 H = normalize(uSunDir + V);
  float NdotH = max(0.0, dot(N, H));
  float a2 = pow(roughness, 4.0);
  float dDen = NdotH * NdotH * (a2 - 1.0) + 1.0;
  float D = a2 / max(1e-6, PI_A * dDen * dDen);
  float gVis = 0.25 / max(1e-4, NdotL + NdotV);
  float glintBoost = mix(1.0, 3.2, orbitFactor);
  vec3 sunGlint = SUN_ILLUM * sunTrans * cloudSh * (D * (0.04 + F) * (0.35 + gVis * 0.2)) * NdotL * glintBoost;

  // Deep ocean scattering vs shallow turquoise water + refracted seafloor (Beer-Lambert!)
  vec3 abyssCol = vec3(0.006, 0.026, 0.072);
  vec3 shallowTint = vec3(0.025, 0.165, 0.195);
  vec3 sunLitWater = SUN_ILLUM * (sunTrans * cloudSh * 0.26 + sampleMultiScatter(uMsLUT, 0.0, muSun) * 0.45);
  float depthFade = 1.0 - exp(-waterDepth * 0.055);
  vec3 waterScatter = mix(shallowTint, abyssCol, depthFade) * sunLitWater * (0.25 + 0.75 * max(0.0, muSun));

  // Beer-Lambert underwater transmittance revealing sandy seafloor on shallow beaches!
  vec3 absorbSigma = vec3(0.26, 0.068, 0.032);
  vec3 seaFloorTrans = exp(-absorbSigma * waterDepth);
  // Seafloor slightly softened by surface ripples
  vec3 underWater = sceneCol.rgb * seaFloorTrans + waterScatter * (vec3(1.0) - seaFloorTrans);

  // Subtle shoreline white surf foam waves lapping gently onto the beach!
  if (waterDepth < 4.5 && tOcean < 4500.0) {
    vec3 pAnchorF = uCamRelAnchor + hitRelCam;
    vec2 foamUV = vec2(dot(pAnchorF, tangentE), dot(pAnchorF, tangentN));
    float wavePhase = waterDepth * 2.2 - uTime * 1.65 + vnoise2(foamUV * 0.18) * 3.8;
    float surfLine = smoothstep(0.65, 0.96, sin(wavePhase)) * (1.0 - smoothstep(0.1, 3.8, waterDepth));
    float shoreEdge = 1.0 - smoothstep(0.0, 0.55, waterDepth);
    float foamTex = vnoise2(foamUV * 2.2 + vec2(uTime * 0.3, 0.0));
    float foam = clamp((shoreEdge * 0.75 + surfLine * 0.65) * (0.55 + 0.65 * foamTex), 0.0, 1.0);
    vec3 foamLit = SUN_ILLUM * (sunTrans * cloudSh * 0.32 + sampleMultiScatter(uMsLUT, 0.0, muSun) * 0.52) * vec3(0.88, 0.92, 0.96);
    underWater = mix(underWater, foamLit, foam * 0.78);
  }

  // Blend refracted seafloor/ocean with Fresnel sky/cloud reflection + dazzling sun glint
  vec3 color = mix(underWater, skyRefl, F) + sunGlint;

  // Apply unified physically based aerial perspective (same equation as terrain!)
  float tGround = -1.0, tA0 = 0.0, tA1 = 0.0;
  if (atmosphereInterval(uCamUp, uCamAltKm, rd, uGroundC0, uGroundNum, uInsideGround == 1, uAtmoC0, uAtmoNum, uInsideAtmo == 1, tA0, tA1, tGround)) {
    float tEndKm = min(tA1, tOcean * 0.001);
    if (tEndKm > tA0) {
      int steps = (uCamAltKm > 80.0 || tOcean > 200000.0) ? 12 : 8;
      vec3 scatter, trans;
      integrateAtmosphere(uCamUp, uCamAltKm, rd, uSunDir, tA0, tEndKm, steps, uTransLUT, uMsLUT, 0.5, scatter, trans);
      color = color * trans + scatter;
    }
  }

  // Smooth coastline antialiasing (depth-based up close, exact per-texel landMask from orbit!)
  float depthAlpha = (rawDepth <= 1e-6) ? 1.0 : smoothstep(0.0, 0.14, max(0.0, tTerrain - tOcean));
  float maskAlpha = 1.0 - landMask;
  float edgeAlpha = mix(depthAlpha, maskAlpha, orbitCoastBlend);
  fragColor = vec4(mix(sceneCol.rgb, max(vec3(0.0), color), edgeAlpha), 1.0);
}
`;
