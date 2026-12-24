import { ATMO_GLSL_COMMON } from '../atmosphere.js';
import { SHARED_GLSL } from './common.glsl.js';

// Unified Half-Resolution Volumetric Cloud Raymarch Shader:
//  - Orbit: Continental swirling cyclones & storm fronts over the 6,000 km sphere
//  - Mid-air: Sculpted 3D billowing cumulus seas (silver lining, Beer-Powder, multi-scatter)
//  - Inside clouds: Dense luminous mist naturally engulfing the camera!
//  - Below clouds: Dark dramatic cloud bases casting shadows & glowing orange/violet at sunset!

export const CLOUD_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;

in vec2 vUV;

uniform sampler2D uSceneDepth;
uniform sampler2D uWeatherMap;
uniform sampler3D uCloudBase3D;
uniform sampler3D uCloudDetail3D;
uniform sampler2D uTransLUT;
uniform sampler2D uMsLUT;

uniform mat4 uInvView;
uniform float uTanHalfFov;
uniform float uAspect;
uniform vec3 uCamUp;
uniform float uCamAltKm;
uniform float uCamAltM;
uniform vec3 uCamRelAnchor;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uNearPlane;
uniform float uFarPlane;
uniform int uUseRevZ;
uniform int uDebugMode;

// Exact Float64-computed cancellation-free sphere params (km)
uniform float uGroundC0;
uniform float uGroundNum;
uniform int uInsideGround;
uniform float uAtmoC0;
uniform float uAtmoNum;
uniform int uInsideAtmo;
uniform float uCloudBotC0;
uniform float uCloudBotNum;
uniform int uInsideCloudBot;
uniform float uCloudTopC0;
uniform float uCloudTopNum;
uniform int uInsideCloudTop;

out vec4 fragColor; // rgb = in-scattered cloud radiance, a = transmittance (1=clear, 0=opaque)

${ATMO_GLSL_COMMON}
${SHARED_GLSL}

const float C_BOT_KM = 2.6;
const float C_TOP_KM = 7.8;
const float C_THICK_KM = 5.2;

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI_A * pow(max(1e-4, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
}

// Dual-lobe phase function (bright silver lining forward + soft back-scattering)
float cloudPhase(float cosTheta, float gScale) {
  float f = hgPhase(cosTheta, 0.72 * gScale);
  float b = hgPhase(cosTheta, -0.28 * gScale);
  return mix(f, b, 0.34);
}

// Evaluate height gradient inside cloud deck [0, 1] shaped by cloud type (0=stratus, 1=cumulus)
float cloudHeightGrad(float hN, float cType) {
  float bot = smoothstep(0.0, mix(0.14, 0.08, cType), hN);
  float top = 1.0 - smoothstep(mix(0.32, 0.72, cType), mix(0.55, 1.0, cType), hN);
  return bot * top;
}

// Unified volumetric cloud density at ray distance tKm along unit ray rd
float sampleDensity(float tKm, vec3 rd, float hKm, vec3 surfDir, float distM, out float outHeightN, out float outType, bool highDetail) {
  outHeightN = clamp((hKm - C_BOT_KM) / C_THICK_KM, 0.0, 1.0);
  float drift = uTime * 0.00018;
  vec4 w = sampleWeather(uWeatherMap, surfDir, drift);
  float cov = w.r;
  float cType = w.g;
  float densBoost = w.b;
  outType = cType;

  float hGrad = cloudHeightGrad(outHeightN, cType);
  if (hGrad <= 0.002 || cov <= 0.08) return 0.0;

  // Use global swirling coverage seamlessly from orbit, blended into puffy 3D Worley cumulus closer in!
  float orbitBlend = smoothstep(90000.0, 420000.0, distM);
  float macroDens = smoothstep(0.42, 0.84, cov) * hGrad * (0.55 + 0.45 * densBoost);

  if (orbitBlend > 0.99) {
    return macroDens * 0.34;
  }

  // Anchor-relative 3D coordinates (zero jitter when flying!)
  vec3 wind = vec3(uTime * 14.0, 0.0, uTime * 5.0);
  vec3 pAnchor = uCamRelAnchor + rd * (tKm * 1000.0) + wind;
  // Slightly flatten vertical height ratio for majestic broad cumulus shelves
  vec3 uvwBase = vec3(pAnchor.x, pAnchor.y * 1.45, pAnchor.z) / 22000.0;
  vec4 baseSample = texture(uCloudBase3D, uvwBase);
  float worleyFbm = baseSample.g * 0.625 + baseSample.b * 0.25 + baseSample.a * 0.125;
  float baseShape = clamp((baseSample.r - (1.0 - worleyFbm) * 0.35) / 0.65, 0.0, 1.0);
  baseShape *= hGrad;

  float coverageScaled = clamp(cov * 1.15 + 0.04, 0.0, 1.0);
  float d = smoothstep(1.0 - coverageScaled, min(1.0, 1.0 - coverageScaled * 0.25), baseShape + coverageScaled * 0.22);

  // High-frequency 3D Worley erosion around sunlit edges (fades out at long range)
  if (highDetail && d > 0.01 && distM < 90000.0) {
    vec3 uvwDet = pAnchor / 3600.0 + vec3(uTime * 0.002, 0.0, 0.0);
    vec3 detN = texture(uCloudDetail3D, uvwDet).rgb;
    float detFbm = detN.r * 0.625 + detN.g * 0.25 + detN.b * 0.125;
    float erodeMod = mix(detFbm, 1.0 - detFbm, smoothstep(0.15, 0.72, outHeightN));
    float erodeStrength = (1.0 - d) * 0.34 * (1.0 - smoothstep(25000.0, 88000.0, distM));
    d = clamp((d - erodeMod * erodeStrength) / max(0.05, 1.0 - erodeMod * erodeStrength), 0.0, 1.0);
  }

  return mix(d * (0.65 + 0.45 * densBoost), macroDens * 0.34, orbitBlend);
}

// Compute raymarch interval [t0, t1] inside cloud shell [6002.6, 6007.8] km (exact cancellation-free!)
bool cloudShellInterval(vec3 rd, out float t0, out float t1, out float tGround) {
  float c = -dot(uCamUp, rd);
  tGround = -1.0;
  if (uInsideGround == 0 && c >= uGroundC0) {
    float s = sqrt(max(0.0, (c - uGroundC0) * (c + uGroundC0)));
    tGround = uGroundNum / max(1e-7, c + s);
  }

  float camR = R_EARTH + uCamAltKm;
  vec2 hTop = raySphereKm(uCamUp * camR, rd, R_EARTH + C_TOP_KM);
  vec2 hBot = raySphereKm(uCamUp * camR, rd, R_EARTH + C_BOT_KM);

  if (uInsideCloudTop == 0) {
    // Above cloud top (> 7.8 km)
    if (c < uCloudTopC0) return false;
    float sT = sqrt(max(0.0, (c - uCloudTopC0) * (c + uCloudTopC0)));
    t0 = uCloudTopNum / max(1e-7, c + sT);
    if (c >= uCloudBotC0) {
      float sB = sqrt(max(0.0, (c - uCloudBotC0) * (c + uCloudBotC0)));
      t1 = uCloudBotNum / max(1e-7, c + sB);
    } else {
      t1 = max(t0, hTop.y);
    }
  } else if (uInsideCloudBot == 1) {
    // Below cloud base (< 2.6 km)
    if (tGround > 0.0) {
      // Looking downward hits ground before ever reaching clouds
      return false;
    }
    if (hBot.y <= 0.0) return false;
    t0 = hBot.y;
    t1 = hTop.y;
  } else {
    // INSIDE the volumetric cloud deck (2.6 km <= alt <= 7.8 km)!
    t0 = 0.0;
    if (c >= uCloudBotC0 && uInsideCloudBot == 0) {
      float sB = sqrt(max(0.0, (c - uCloudBotC0) * (c + uCloudBotC0)));
      t1 = uCloudBotNum / max(1e-7, c + sB);
    } else {
      t1 = max(0.0, hTop.y);
    }
  }

  // Clamp very long grazing rays for clean performance & haze fade
  float maxSpan = (uCamAltKm > 80.0) ? 140.0 : 85.0;
  t1 = min(t1, t0 + maxSpan);
  return t1 > t0;
}

void main() {
  vec2 ndc = vUV * 2.0 - 1.0;
  vec3 rdView = normalize(vec3(ndc.x * uAspect * uTanHalfFov, ndc.y * uTanHalfFov, -1.0));
  vec3 rd = normalize((uInvView * vec4(rdView, 0.0)).xyz);

  if (uDebugMode == 1 || uDebugMode == 2 || uDebugMode == 3) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  float rawDepth = texture(uSceneDepth, vUV).r;
  float zView = depthToViewZ(rawDepth, uNearPlane, uFarPlane, uUseRevZ == 1);
  float tSceneKm = (rawDepth <= 1e-6) ? 1e8 : (zView / max(1e-4, -rdView.z)) * 0.001;

  float t0, t1, tGround;
  if (!cloudShellInterval(rd, t0, t1, tGround)) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  // Clip cloud ray against solid mountains/terrain (skip coarse L=3 chord clipping from high orbit -> zero bars!)
  if (uCamAltKm <= 80.0) {
    t1 = min(t1, tSceneKm);
  }
  if (t1 <= t0) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  float span = t1 - t0;
  int steps = (uCamAltKm > 80.0) ? 24 : 46;
  float dt = span / float(steps);
  float jitter = (uCamAltKm > 80.0) ? 0.5 : (0.5 + (ign(gl_FragCoord.xy) - 0.5) * 0.72);
  float cosTheta = dot(rd, uSunDir);

  // Extinction coefficient tuned so cumulus feel crisp & billowing yet soft when flying inside
  float sigmaE = (uCamAltKm > 80.0) ? 0.34 : 0.92;
  vec3 accum = vec3(0.0);
  float trans = 1.0;
  bool highDet = (uCamAltKm < 45.0);

  for (int i = 0; i < 48; i++) {
    if (i >= steps) break;
    float t = t0 + (float(i) + jitter) * dt;
    float hKm = sampleAltKm(uCamUp, uCamAltKm, rd, t);
    vec3 surfDir = normalize(uCamUp * (R_EARTH + uCamAltKm) + rd * t);

    float hN, cType;
    float dens = sampleDensity(t, rd, hKm, surfDir, t * 1000.0, hN, cType, highDet);
    if (dens < 0.004) continue;

    // Short 3-tap sunlight marching inside cloud (Beer-Powder multi-scattering approximation!)
    float sunOD = 0.0;
    float sunDistSteps[3] = float[3](0.45, 1.35, 3.6);
    for (int s = 0; s < 3; s++) {
      float hS = clamp(hKm + uSunDir.y * sunDistSteps[s], C_BOT_KM, C_TOP_KM);
      vec3 dirS = normalize(surfDir * (R_EARTH + hKm) + uSunDir * sunDistSteps[s]);
      vec3 wS = uCamRelAnchor + rd * (t * 1000.0) + uSunDir * (sunDistSteps[s] * 1000.0) + vec3(uTime * 14.0, 0.0, uTime * 5.0);
      float shDens;
      if (uCamAltKm > 80.0) {
        shDens = sampleWeather(uWeatherMap, dirS, uTime * 0.00018).r * 0.55;
      } else {
        vec4 bS = texture(uCloudBase3D, vec3(wS.x, wS.y * 1.45, wS.z) / 22000.0);
        float cS = sampleWeather(uWeatherMap, dirS, uTime * 0.00018).r;
        shDens = smoothstep(1.0 - cS, 1.0, bS.r * cloudHeightGrad(clamp((hS - C_BOT_KM) / C_THICK_KM, 0.0, 1.0), cType) + cS * 0.25);
      }
      sunOD += shDens * (s == 2 ? 1.8 : 0.9);
    }

    float muSun = dot(surfDir, uSunDir);
    vec3 sunTrans = sampleTransmittanceShadowed(uTransLUT, R_EARTH + hKm, muSun);
    vec3 msAmb = sampleMultiScatter(uMsLUT, hKm, muSun);

    // 3-octave multi-scattering light energy (prevents dark muddy cumulus!)
    float tau = sunOD * 1.15;
    float powder = 1.0 - exp(-tau * 2.1);
    float energy = 0.0;
    float aExt = 1.0, bLum = 1.0, cPh = 1.0;
    for (int oct = 0; oct < 3; oct++) {
      energy += bLum * exp(-tau * aExt) * cloudPhase(cosTheta, cPh) * mix(0.65, 1.0, powder);
      aExt *= 0.42;
      bLum *= 0.52;
      cPh *= 0.55;
    }

    // Direct sun scatter + sunset-tinted cloud underside ambient
    vec3 directL = SUN_ILLUM * sunTrans * energy * 0.92;
    float topLight = mix(0.28, 1.0, hN);
    vec3 ambCol = mix(vec3(0.14, 0.17, 0.26), vec3(0.68, 0.78, 0.96), smoothstep(-0.08, 0.25, muSun));
    vec3 ambL = SUN_ILLUM * (msAmb * 1.15 + ambCol * 0.055 * smoothstep(-0.18, 0.22, muSun)) * topLight;
    // Slight warm crimson under-glow right around sunset/sunrise!
    float sunsetGlow = exp(-pow((muSun - 0.03) / 0.11, 2.0));
    ambL += SUN_ILLUM * sunTrans * vec3(0.32, 0.12, 0.05) * sunsetGlow * (1.0 - hN * 0.7) * 0.42;

    vec3 S = directL + ambL;
    float stepExt = dens * sigmaE;
    float stepT = exp(-stepExt * dt);
    vec3 sInt = S * (1.0 - stepT);

    // Distance atmospheric fade so distant horizon clouds dissolve seamlessly into haze (skipped in Clouds-Only debug)
    if (uDebugMode != 4 && t > 2.0) {
      float haze = 1.0 - exp(-t * (uCamAltKm > 80.0 ? 0.0001 : 0.0095));
      if (uCamAltKm < 80.0) {
        vec3 hazeTint = SUN_ILLUM * (msAmb * 0.5 + sunTrans * 0.055);
        sInt = mix(sInt, hazeTint * (1.0 - stepT), haze * 0.55);
      }
    }

    accum += trans * sInt;
    trans *= stepT;
    if (trans < 0.015) {
      trans = 0.0;
      break;
    }
  }

  fragColor = vec4(max(vec3(0.0), accum), clamp(trans, 0.0, 1.0));
}
`;

// Depth-aware bilateral upsample + unified sky background / stars / sun disk / cloud composite pass!
export const COMPOSITE_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;

in vec2 vUV;

uniform sampler2D uSceneColor;
uniform sampler2D uSceneDepth;
uniform sampler2D uCloudHalf;
uniform sampler2D uTransLUT;
uniform sampler2D uMsLUT;

uniform mat4 uInvView;
uniform float uTanHalfFov;
uniform float uAspect;
uniform vec2 uTexelSize; // half-res cloud texel size
uniform vec3 uCamUp;
uniform float uCamAltKm;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uNearPlane;
uniform float uFarPlane;
uniform int uUseRevZ;
uniform int uDebugMode;
uniform float uExposure;
uniform float uInCloudFog; // [0..1] subtle soft volumetric mist when inside dense cloud core

uniform float uGroundC0;
uniform float uGroundNum;
uniform int uInsideGround;
uniform float uAtmoC0;
uniform float uAtmoNum;
uniform int uInsideAtmo;

out vec4 fragColor;

${ATMO_GLSL_COMMON}
${SHARED_GLSL}

// Crisp procedural starfield on unit celestial sphere (naturally vanishes behind bright daylight sky!)
vec3 starField(vec3 rd) {
  vec3 p = rd * 380.0;
  vec3 id = floor(p);
  vec3 f = fract(p) - 0.5;
  float h = fract(sin(dot(id, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
  if (h < 0.992) return vec3(0.0);
  vec3 offset = (vec3(
    fract(h * 17.3),
    fract(h * 41.7),
    fract(h * 93.1)
  ) - 0.5) * 0.55;
  float d = length(f - offset);
  float bright = smoothstep(0.18, 0.015, d) * pow((h - 0.992) / 0.008, 2.2);
  // Subtle spectral tint (O/B blue-white -> K/M warm gold)
  vec3 tint = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.84, 0.68), fract(h * 131.7));
  return tint * bright * 0.85;
}

void main() {
  vec2 ndc = vUV * 2.0 - 1.0;
  vec3 rdView = normalize(vec3(ndc.x * uAspect * uTanHalfFov, ndc.y * uTanHalfFov, -1.0));
  vec3 rd = normalize((uInvView * vec4(rdView, 0.0)).xyz);

  float rawDepth = texture(uSceneDepth, vUV).r;
  bool isSky = (rawDepth <= 1e-6);

  // Debug 1 (Patch Size) and Debug 2 (Depth): clean un-tonemapped diagnostic output
  if (uDebugMode == 1 || uDebugMode == 2) {
    vec3 dbg = texture(uSceneColor, vUV).rgb;
    if (isSky) dbg = vec3(0.03, 0.04, 0.06);
    fragColor = vec4(dbg, 1.0);
    return;
  }

  // Depth-aware 9-tap bilateral upsample of half-res volumetric clouds (crisp silhouettes, zero dots!)
  vec4 cloud = texture(uCloudHalf, vUV);
  if (uDebugMode != 1 && uDebugMode != 2 && uDebugMode != 3) {
    float centerD = depthToViewZ(rawDepth, uNearPlane, uFarPlane, uUseRevZ == 1);
    vec4 sum = vec4(0.0);
    float wSum = 0.0;
    for (int iy = -1; iy <= 1; iy++) {
      for (int ix = -1; ix <= 1; ix++) {
        vec2 suv = vUV + vec2(float(ix), float(iy)) * uTexelSize * 1.1;
        float sd = depthToViewZ(texture(uSceneDepth, suv).r, uNearPlane, uFarPlane, uUseRevZ == 1);
        float relDiff = abs(sd - centerD) / max(15.0, centerD);
        float gw = (ix == 0 && iy == 0) ? 0.35 : ((ix == 0 || iy == 0) ? 0.11 : 0.0525);
        float w = gw * exp(-relDiff * 24.0);
        sum += texture(uCloudHalf, suv) * w;
        wSum += w;
      }
    }
    cloud = wSum > 1e-4 ? (sum / wSum) : cloud;
  }

  // Debug Mode 4: Clouds Only against dark slate backdrop
  if (uDebugMode == 4) {
    vec3 bg = isSky ? vec3(0.015, 0.022, 0.038) : vec3(0.008, 0.01, 0.015);
    vec3 col = bg * cloud.a + cloud.rgb;
    col = acesToneMap(col * uExposure);
    fragColor = vec4(linearToSrgb(col), 1.0);
    return;
  }

  // Compute exact physically based sky / space atmosphere ray for sky pixels (and limb halo in orbit!)
  vec3 color;
  if (isSky) {
    float tA0 = 0.0, tA1 = 0.0, tGround = -1.0;
    vec3 skyScatter = vec3(0.0);
    vec3 skyTrans = vec3(1.0);
    if (atmosphereInterval(uCamUp, uCamAltKm, rd, uGroundC0, uGroundNum, uInsideGround == 1, uAtmoC0, uAtmoNum, uInsideAtmo == 1, tA0, tA1, tGround)) {
      // Because isSky == true means NO terrain and NO ocean pixel was hit, NEVER truncate sky rays by
      // analytic tGround inside the atmosphere (fixes dark horizon band caused by Float32 tangent rounding!).
      float tEnd = (uCamAltKm > 80.0 && tGround > 0.0) ? min(tA1, tGround) : tA1;
      int steps = (uCamAltKm > 50.0) ? 34 : 30;
      integrateAtmosphere(uCamUp, uCamAltKm, rd, uSunDir, tA0, tEnd, steps, uTransLUT, uMsLUT, 0.5, skyScatter, skyTrans);
    }

    // Starfield attenuated by exact atmospheric transmittance (disappears automatically in daytime!)
    bool hitSolidFar = (uCamAltKm > 80.0 && tGround > 0.0);
    vec3 stars = hitSolidFar ? vec3(0.0) : starField(rd) * skyTrans;
    // Crisp solar disk + warm Mie corona attenuated by exact atmospheric transmittance
    float sunCos = dot(rd, uSunDir);
    float sunDisk = smoothstep(0.99992, 0.99996, sunCos);
    float sunGlow = pow(max(0.0, sunCos), 3200.0) * 0.95;
    vec3 sunRad = hitSolidFar ? vec3(0.0) : (vec3(sunDisk * 18.0) + vec3(sunGlow)) * skyTrans * SUN_ILLUM * 0.24;

    color = skyScatter + stars + sunRad;
  } else {
    color = texture(uSceneColor, vUV).rgb;
  }

  // Debug Mode 3: Atmosphere Only (no terrain albedo, no clouds — pure Rayleigh + Mie + Ozone + planet shadow!)
  if (uDebugMode == 3) {
    if (!isSky) {
      // Trace atmosphere ray segment stopping cleanly at ground surface
      float zView = depthToViewZ(rawDepth, uNearPlane, uFarPlane, uUseRevZ == 1);
      float tEndKm = (zView / max(1e-4, -rdView.z)) * 0.001;
      float tA0 = 0.0, tA1 = 0.0, tGround = -1.0;
      vec3 sc = vec3(0.0), tr = vec3(1.0);
      if (atmosphereInterval(uCamUp, uCamAltKm, rd, uGroundC0, uGroundNum, uInsideGround == 1, uAtmoC0, uAtmoNum, uInsideAtmo == 1, tA0, tA1, tGround)) {
        integrateAtmosphere(uCamUp, uCamAltKm, rd, uSunDir, tA0, min(tA1, tEndKm), 24, uTransLUT, uMsLUT, 0.5, sc, tr);
      }
      color = sc;
    }
    vec3 mapped = acesToneMap(color * uExposure);
    fragColor = vec4(linearToSrgb(mapped), 1.0);
    return;
  }

  // Composite volumetric clouds cleanly over terrain, ocean, and sky!
  color = color * cloud.a + cloud.rgb;

  // When physically passing through the dense core of a volumetric cloud, subtle forward-scattered mist
  if (uInCloudFog > 0.005) {
    float muSun = dot(uCamUp, uSunDir);
    vec3 sunT = sampleTransmittanceShadowed(uTransLUT, R_EARTH + max(0.0, uCamAltKm), muSun);
    vec3 ms = sampleMultiScatter(uMsLUT, max(0.0, uCamAltKm), muSun);
    float fwd = pow(max(0.0, dot(rd, uSunDir)), 6.0) * 0.55;
    vec3 fogCol = SUN_ILLUM * (ms * 0.65 + sunT * (0.14 + fwd));
    color = mix(color, fogCol, uInCloudFog * 0.72);
  }

  // ACES HDR tone mapping + subtle photographic vignette
  vec3 mapped = acesToneMap(color * uExposure);
  float vig = 1.0 - dot(ndc, ndc) * 0.045;
  mapped *= clamp(vig, 0.85, 1.0);

  fragColor = vec4(linearToSrgb(mapped), 1.0);
}
`;
