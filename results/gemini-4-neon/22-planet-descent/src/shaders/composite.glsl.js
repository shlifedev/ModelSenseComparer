// Full-Resolution Unified Physical Atmosphere + Bilateral Cloud Composite + Tone Mapping + Debug Modes
// SINGLE physical scattering loop produces:
//   1. Ground sunset / golden hour / ozone-cobalt twilight zenith
//   2. Blue atmospheric limb + orange terminator from space orbit
//   3. Post-sunset eastern dark shadow band (Earth's shadow) + pink Belt of Venus
//   4. Accurate aerial perspective across mountains, canyons, beaches, and clouds!

import { COMMON_GLSL } from './common.glsl.js';

export const COMPOSITE_FS = `#version 300 es
precision highp float;

in vec2 v_uv;

uniform vec3 u_camRight;
uniform vec3 u_camUpVec;
uniform vec3 u_camForward;
uniform float u_tanHalfFov;
uniform float u_aspect;

uniform vec3 u_camRadialUp;
uniform float u_camAltKm;
uniform vec3 u_sunDir;
uniform float u_exposure;
uniform float u_frameIdx;
uniform int u_debugMode;
uniform vec2 u_invCloudRes;

uniform sampler2D u_surfaceColor;
uniform sampler2D u_surfaceRayT;
uniform sampler2D u_cloudColor;
uniform sampler2D u_cloudT;
uniform sampler2D u_transmittanceLut;
uniform sampler2D u_multiScatterLut;

out vec4 fragColor;

${COMMON_GLSL}

vec3 getRayDir(vec2 uv) {
  vec2 ndc = uv * 2.0 - 1.0;
  return normalize(u_camForward + ndc.x * u_aspect * u_tanHalfFov * u_camRight + ndc.y * u_tanHalfFov * u_camUpVec);
}

// Unified physical atmosphere integration (Rayleigh + Mie + Ozone + Multi-Scattering + Planet Shadow!)
// Simultaneously tracks atmosphere up to cloudTKm so clouds composite with exact optical ordering!
void integrateAtmosphere(
  vec3 rayDir,
  float surfTKm,
  float cloudTKm,
  out vec3 totalScatter,
  out vec3 totalTrans,
  out vec3 cloudScatter,
  out vec3 cloudTrans
) {
  totalScatter = vec3(0.0);
  totalTrans = vec3(1.0);
  cloudScatter = vec3(0.0);
  cloudTrans = vec3(1.0);

  vec2 hitAtmo = raySphereAltKm(u_camAltKm, u_camRadialUp, rayDir, ATMO_H_KM);
  if (hitAtmo.y <= 0.0) return; // Ray misses atmosphere completely (deep space!)

  float tStart = max(0.0, hitAtmo.x);
  float tEnd = hitAtmo.y;
  bool hitsSurface = (surfTKm > 0.0 && surfTKm < 1e8);
  if (hitsSurface) {
    tEnd = min(tEnd, surfTKm);
  }
  if (tEnd <= tStart + 1e-5) return;

  float cosTheta = dot(rayDir, u_sunDir);
  float pR = rayleighPhase(cosTheta);
  float pM = hgPhase(cosTheta, MIE_G);

  const int STEPS = 32;
  bool fromSpace = (u_camAltKm > ATMO_H_KM);
  float jitter = (ignNoise(gl_FragCoord.xy, u_frameIdx) - 0.5) * 0.45;
  float span = tEnd - tStart;

  bool hasCloudSplit = (cloudTKm > tStart && cloudTKm < tEnd);
  bool recordedCloud = !hasCloudSplit;
  if (cloudTKm >= tEnd) {
    // Cloud is behind or at tEnd
    recordedCloud = true;
  }

  float prevT = tStart;
  for (int i = 0; i < STEPS; i++) {
    float u1 = float(i + 1) / float(STEPS);
    // Concentrate steps near dense lower atmosphere when inside atmosphere; uniform when grazing limb from space!
    float frac1 = fromSpace ? u1 : mix(u1, u1 * u1, 0.55);
    float nextT = tStart + span * frac1;
    float dt = nextT - prevT;
    float sampleT = prevT + dt * clamp(0.5 + jitter / float(STEPS), 0.15, 0.85);

    float altKm = altitudeAtT(u_camAltKm, u_camRadialUp, rayDir, sampleT);
    vec3 pDir = sphereDirAtT(u_camAltKm, u_camRadialUp, rayDir, sampleT);
    float muS = dot(pDir, u_sunDir);

    vec3 sR, sM, ext;
    sampleMedium(altKm, sR, sM, ext);

    // Exact sunlight transmittance + planet geometric umbra (gives Earth's shadow band & Belt of Venus!)
    vec3 sunTrans = sampleTransmittance(u_transmittanceLut, altKm, muS);
    float pShad = planetShadow(altKm, muS);
    vec3 singleScatter = (sR * pR + sM * pM) * sunTrans * pShad;

    // Hillaire multiple scattering (gives rich twilight blue sky & realistic indigo Earth's shadow!)
    vec3 ms = sampleMultiScatter(u_multiScatterLut, altKm, muS);
    // Smooth night fade only deep inside night hemisphere (muS < -0.22) so Belt of Venus / shadow arch stays vivid!
    float twilightFade = smoothstep(-0.24, -0.05, muS);
    vec3 multiScatter = (sR + sM) * ms * twilightFade;

    vec3 S = (singleScatter + multiScatter) * SUN_RADIANCE;

    // Analytical step integration
    vec3 stepTrans = exp(-ext * dt);
    vec3 stepInteg = (S - S * stepTrans) / max(vec3(1e-7), ext);

    // Capture exact foreground atmosphere at cloud depth split
    if (!recordedCloud && nextT >= cloudTKm) {
      float subDt = max(0.0, cloudTKm - prevT);
      vec3 subTrans = exp(-ext * subDt);
      vec3 subInteg = (S - S * subTrans) / max(vec3(1e-7), ext);
      cloudScatter = totalScatter + totalTrans * subInteg;
      cloudTrans = totalTrans * subTrans;
      recordedCloud = true;
    }

    totalScatter += totalTrans * stepInteg;
    totalTrans *= stepTrans;
    prevT = nextT;
  }

  if (cloudTKm >= tEnd) {
    cloudScatter = totalScatter;
    cloudTrans = totalTrans;
  }
}

// Depth-aware 4-tap bilateral upsample of half-res volumetric clouds (razor-sharp mountain silhouettes!)
void sampleCloudsBilateral(vec2 uv, float surfTKm, out vec4 cloudRGBA, out float cloudTKm) {
  vec2 halfCoord = uv / u_invCloudRes - 0.5;
  vec2 base = (floor(halfCoord) + 0.5) * u_invCloudRes;
  vec2 f = fract(halfCoord);

  vec4 wBilinear = vec4(
    (1.0 - f.x) * (1.0 - f.y),
    f.x * (1.0 - f.y),
    (1.0 - f.x) * f.y,
    f.x * f.y
  );

  vec2 offs[4];
  offs[0] = vec2(0.0, 0.0);
  offs[1] = vec2(u_invCloudRes.x, 0.0);
  offs[2] = vec2(0.0, u_invCloudRes.y);
  offs[3] = u_invCloudRes;

  vec4 sumCol = vec4(0.0);
  float sumT = 0.0;
  float sumW = 0.0;
  float sumTW = 0.0;
  bool hasSurf = (surfTKm > 0.0 && surfTKm < 1e8);

  for (int i = 0; i < 4; i++) {
    vec2 tapUV = clamp(base + offs[i], vec2(0.001), vec2(0.999));
    vec4 c = texture(u_cloudColor, tapUV);
    float ct = texture(u_cloudT, tapUV).r;

    // Reject cloud taps located behind a closer mountain/cliff!
    float depthW = 1.0;
    if (hasSurf && ct > 0.0 && ct > surfTKm * 1.04 + 0.15) {
      depthW = 0.04;
    }
    float w = wBilinear[i] * depthW;
    sumCol += c * w;
    sumW += w;
    if (ct > 0.0) {
      sumT += ct * w;
      sumTW += w;
    }
  }

  cloudRGBA = (sumW > 1e-4) ? (sumCol / sumW) : vec4(0.0, 0.0, 0.0, 1.0);
  cloudTKm = (sumTW > 1e-4) ? (sumT / sumTW) : -1.0;
}

// Procedural starfield on celestial sphere (visible naturally in space & dark night sky)
vec3 sampleStars(vec3 dir) {
  vec3 p = dir * 240.0;
  vec3 cell = floor(p);
  vec3 f = fract(p) - 0.5;
  // Deterministic 3D hash
  vec3 h = fract(sin(vec3(
    dot(cell, vec3(127.1, 311.7, 74.7)),
    dot(cell, vec3(269.5, 183.3, 246.1)),
    dot(cell, vec3(113.5, 271.9, 124.6))
  )) * 43758.5453);

  float star = 0.0;
  if (h.x > 0.968) {
    vec3 offset = (h - 0.5) * 0.65;
    float d = length(f - offset);
    float mag = pow((h.x - 0.968) / 0.032, 3.0);
    star = smoothstep(0.14, 0.01, d) * mag * 2.2;
  }
  // Subtle blackbody color temperature (blue-white to warm amber)
  vec3 tint = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.88, 0.72), h.y);
  return tint * star;
}

// Perceptual magma/viridis-inspired colormap for logarithmic depth debug mode
vec3 depthColorMap(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c0 = vec3(0.99, 0.96, 0.72); // Very close (~0.2m..2m): bright warm ivory
  vec3 c1 = vec3(0.96, 0.50, 0.18); // Near (~10m..100m): amber-orange
  vec3 c2 = vec3(0.76, 0.16, 0.42); // Mid (~1km..10km): crimson-magenta
  vec3 c3 = vec3(0.32, 0.10, 0.58); // Far (~100km): deep violet
  vec3 c4 = vec3(0.05, 0.06, 0.22); // Orbit (~10,000km): midnight indigo
  if (t < 0.25) return mix(c0, c1, t * 4.0);
  if (t < 0.50) return mix(c1, c2, (t - 0.25) * 4.0);
  if (t < 0.75) return mix(c2, c3, (t - 0.50) * 4.0);
  return mix(c3, c4, (t - 0.75) * 4.0);
}

void main() {
  vec3 rayDir = getRayDir(v_uv);
  vec3 surfCol = texture(u_surfaceColor, v_uv).rgb;
  float surfTM = texture(u_surfaceRayT, v_uv).r;
  float surfTKm = (surfTM > 0.0) ? (surfTM * 0.001) : -1.0;

  // --- Debug Mode 1: Patch LOD / Wireframe ---
  if (u_debugMode == 1) {
    vec3 col = (surfTM > 0.0) ? surfCol : vec3(0.03, 0.04, 0.07);
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    return;
  }

  // --- Debug Mode 2: Exact Logarithmic Depth Buffer Visualization ---
  if (u_debugMode == 2) {
    if (surfTM <= 0.0) {
      fragColor = vec4(0.015, 0.018, 0.032, 1.0);
      return;
    }
    // Map log10(distance_m) smoothly from 0.2m (log10 = -0.7) to 30,000km (log10 = 7.48)
    float logD = log(max(0.15, surfTM)) / log(10.0);
    float normD = clamp((logD + 0.7) / 8.2, 0.0, 1.0);
    vec3 col = depthColorMap(normD);
    // Crisp decade contour rings (1m, 10m, 100m, 1km, 10km, 100km, 1000km, 10000km!)
    float decadeDist = abs(fract(logD + 0.5) - 0.5);
    float contour = 1.0 - smoothstep(0.0, 0.025, decadeDist);
    col = mix(col, vec3(1.0), contour * 0.22);
    fragColor = vec4(col, 1.0);
    return;
  }

  // --- Debug Mode 4: Volumetric Clouds Only ---
  if (u_debugMode == 4) {
    vec4 cloudRGBA;
    float cloudTKm;
    sampleCloudsBilateral(v_uv, -1.0, cloudRGBA, cloudTKm);
    vec2 hitPlanet = raySphereAltKm(u_camAltKm, u_camRadialUp, rayDir, 0.0);
    vec3 backdrop = (hitPlanet.x > 0.0) ? vec3(0.028, 0.036, 0.055) : vec3(0.008, 0.010, 0.018);
    vec3 hdr = backdrop * cloudRGBA.a + cloudRGBA.rgb;
    vec3 mapped = acesToneMap(hdr * u_exposure);
    fragColor = vec4(pow(mapped, vec3(1.0 / 2.2)), 1.0);
    return;
  }

  // --- Debug Mode 3 (Atmosphere Only) & Mode 0 (Final Composite) ---
  vec4 cloudRGBA = vec4(0.0, 0.0, 0.0, 1.0);
  float cloudTKm = -1.0;
  if (u_debugMode == 0) {
    sampleCloudsBilateral(v_uv, surfTKm, cloudRGBA, cloudTKm);
  }

  // For Atmosphere Only mode, treat exact sphere (or terrain) as black silhouette occluder
  float atmSurfTKm = surfTKm;
  if (u_debugMode == 3) {
    vec2 hitP = raySphereAltKm(u_camAltKm, u_camRadialUp, rayDir, 0.0);
    atmSurfTKm = (hitP.x > 0.0) ? hitP.x : -1.0;
    surfCol = vec3(0.0);
  }

  vec3 totalScatter, totalTrans, cloudScatter, cloudTrans;
  integrateAtmosphere(rayDir, atmSurfTKm, cloudTKm, totalScatter, totalTrans, cloudScatter, cloudTrans);

  // Solar Disk + subtle celestial stars for sky rays
  vec3 spaceBg = vec3(0.0);
  if (atmSurfTKm < 0.0) {
    float cosSun = dot(rayDir, u_sunDir);
    // Crisp physical solar angular diameter (~0.53 deg, cos(0.265 deg) = 0.999989) + subtle limb aureole
    float sunDisk = smoothstep(0.999958, 0.999988, cosSun);
    float sunCorona = pow(max(0.0, cosSun), 6000.0) * 0.14;
    float pShadCam = planetShadow(u_camAltKm, dot(u_camRadialUp, rayDir));
    spaceBg += SUN_RADIANCE * (sunDisk * 28.0 + sunCorona) * pShadCam;

    // Stars appear naturally where sky brightness is low (space orbit & twilight/night!)
    float skyLuma = dot(totalScatter, vec3(0.2126, 0.7152, 0.0722));
    spaceBg += sampleStars(rayDir) * exp(-skyLuma * 22.0);
  }

  vec3 baseScene = (atmSurfTKm > 0.0) ? surfCol : spaceBg;
  // Scene with full atmospheric scattering & aerial perspective
  vec3 sceneWithAtmo = baseScene * totalTrans + totalScatter;

  // Exact optical cloud composite:
  // L_final = tau_c * (L_surf * T(0->t_s) + L_atm(0->t_s)) + (1 - tau_c) * L_atm(0->t_c) + T(0->t_c) * L_cloud
  vec3 hdrColor;
  if (u_debugMode == 0 && cloudRGBA.a < 0.9995) {
    hdrColor = cloudRGBA.a * sceneWithAtmo
             + (1.0 - cloudRGBA.a) * cloudScatter
             + cloudTrans * cloudRGBA.rgb;
  } else {
    hdrColor = sceneWithAtmo;
  }

  // ACES Filmic Tone Mapping + sRGB gamma encoding
  vec3 mapped = acesToneMap(max(vec3(0.0), hdrColor * u_exposure));
  // Subtle triangular dithering in 8-bit sRGB to completely eliminate sky gradient banding!
  float dither = (ignNoise(gl_FragCoord.xy, u_frameIdx) - 0.5) / 255.0;
  vec3 srgb = pow(mapped, vec3(1.0 / 2.2)) + dither;
  fragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
}
`;
