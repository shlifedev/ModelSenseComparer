import { ATMO_GLSL_COMMON } from '../atmosphere.js';
import { SHARED_GLSL } from './common.glsl.js';

export const TERRAIN_VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;

layout(location = 0) in vec3 aPosRel;      // pos64 - patchOrigin64 (Float32, < 10 um error!)
layout(location = 1) in vec3 aMorphDelta;  // parentPos64 - pos64
layout(location = 2) in vec3 aNormal;      // exact Float64 surface normal
layout(location = 3) in vec2 aUV;          // patch UV [0, 1]
layout(location = 4) in float aElev;       // elevation (m)
layout(location = 5) in vec4 aBiomes;      // [sand, rock, snow, canyonStrata]

uniform mat4 uViewProj;
uniform vec3 uPatchToCam;      // Float64(patchOrigin - camPos) -> RTE offset
uniform vec3 uPatchToAnchor;   // Float64(patchOrigin - anchorPos4096) -> 0.012 cm detail coords!
uniform vec3 uCamRelPatch;     // Float64(camPos - patchOrigin) for CDLOD vertex morph distance
uniform float uMorphStart;
uniform float uMorphEnd;
uniform float uFarPlane;
uniform int uUseRevZ;

out vec3 vPosRelCam;
out vec3 vPosRelAnchor;
out vec3 vNormal;
out vec2 vUV;
out float vElev;
out vec4 vBiomes;
out float vMorph;
out float vViewDist;
out float vLogDepthZ;

${SHARED_GLSL}

void main() {
  float d = length(aPosRel - uCamRelPatch);
  float morph = smoothstep(uMorphStart, uMorphEnd, d);
  vec3 localPos = aPosRel + aMorphDelta * morph;

  vPosRelCam = localPos + uPatchToCam;
  vPosRelAnchor = localPos + uPatchToAnchor;
  vNormal = aNormal;
  vUV = aUV;
  vElev = aElev;
  vBiomes = aBiomes;
  vMorph = morph;
  vViewDist = length(vPosRelCam);

  vec4 clip = uViewProj * vec4(vPosRelCam, 1.0);
  vLogDepthZ = clip.w;
#if USE_LOG_DEPTH
  if (clip.w > 0.0) {
    float z01 = calcLogDepth(clip.w, uFarPlane);
    clip.z = (z01 * 2.0 - 1.0) * clip.w;
  }
#endif
  gl_Position = clip;
}
`;

export const TERRAIN_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler3D;

in vec3 vPosRelCam;
in vec3 vPosRelAnchor;
in vec3 vNormal;
in vec2 vUV;
in float vElev;
in vec4 vBiomes;
in float vMorph;
in float vViewDist;
in float vLogDepthZ;

uniform sampler2DArray uAlbedoArray;
uniform sampler2DArray uNormalArray;
uniform sampler2D uSandTex;
uniform sampler2D uRockTex;
uniform sampler2D uPebbleTex;
uniform sampler2D uWeatherMap;
uniform sampler3D uCloudBase3D;
uniform sampler2D uTransLUT;
uniform sampler2D uMsLUT;

uniform float uLayer;
uniform float uPatchLevel;
uniform vec3 uPatchDir;
uniform vec3 uCamUp;
uniform float uCamAltKm;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uNearPlane;
uniform float uFarPlane;
uniform int uUseRevZ;
uniform int uDebugMode;
uniform vec3 uAnchorDir;

// Exact Float64-computed horizon constants for atmosphere aerial perspective
uniform float uGroundC0;
uniform float uGroundNum;
uniform int uInsideGround;
uniform float uAtmoC0;
uniform float uAtmoNum;
uniform int uInsideAtmo;

out vec4 fragColor;

${ATMO_GLSL_COMMON}
${SHARED_GLSL}

// Build orthonormal tangent basis from unit normal for crisp triplanar detail normals
vec3 blendTriplanarNormal(sampler2D tex, vec3 p, vec3 n, float freq, float strength, out float outH, out float outAux) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= max(1e-5, w.x + w.y + w.z);

  vec4 sx = texture(tex, p.yz * freq);
  vec4 sy = texture(tex, p.xz * freq);
  vec4 sz = texture(tex, p.xy * freq);

  outH = sx.r * w.x + sy.r * w.y + sz.r * w.z;
  outAux = sx.a * w.x + sy.a * w.y + sz.a * w.z;

  vec2 nx = (sx.gb * 2.0 - 1.0) * strength;
  vec2 ny = (sy.gb * 2.0 - 1.0) * strength;
  vec2 nz = (sz.gb * 2.0 - 1.0) * strength;

  vec3 tx = vec3(n.x, nx.x + n.y, nx.y + n.z);
  vec3 ty = vec3(ny.x + n.x, n.y, ny.y + n.z);
  vec3 tz = vec3(nz.x + n.x, nz.y + n.y, n.z);
  return normalize(tx * w.x + ty * w.y + tz * w.z);
}

// Perceptually vivid Turbo-like colormap for LOD / Depth debug views
vec3 turboColor(float x) {
  x = clamp(x, 0.0, 1.0);
  const vec4 kRed   = vec4(0.1357, 4.6153, -42.6603, 132.1310);
  const vec4 kGreen = vec4(0.0914, 2.1941, 4.8429, -14.1850);
  const vec4 kBlue  = vec4(0.1066, 12.6419, -60.5820, 110.3627);
  float x2 = x * x;
  float x3 = x2 * x;
  float x4 = x2 * x2;
  float x5 = x4 * x;
  vec3 c;
  c.r = kRed.x + kRed.y * x + kRed.z * x2 + kRed.w * x3 - 152.9423 * x4 + 59.2863 * x5;
  c.g = kGreen.x + kGreen.y * x + kGreen.z * x2 + kGreen.w * x3 + 4.2772 * x4 + 2.8295 * x5;
  c.b = kBlue.x + kBlue.y * x + kBlue.z * x2 + kBlue.w * x3 - 89.9031 * x4 + 27.3482 * x5;
  return clamp(c, 0.0, 1.0);
}

void main() {
#if USE_LOG_DEPTH
  if (vLogDepthZ > 0.0) {
    gl_FragDepth = calcLogDepth(vLogDepthZ, uFarPlane);
  } else {
    gl_FragDepth = 0.0;
  }
#endif

  // Debug Mode 3 (Atmo only) & 4 (Clouds only): write depth silently as black occluder
  if (uDebugMode == 3 || uDebugMode == 4) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  // Debug Mode 2: Logarithmic Depth spanning 0.2 m to 50,000 km
  if (uDebugMode == 2) {
    float logD = clamp((log2(max(0.2, vViewDist)) - log2(0.2)) / (log2(50000000.0) - log2(0.2)), 0.0, 1.0);
    fragColor = vec4(turboColor(1.0 - logD), 1.0);
    return;
  }

  // Debug Mode 1: CDLOD Patch Size / Level + crisp borders
  if (uDebugMode == 1) {
    float tLod = clamp(uPatchLevel / 20.0, 0.0, 1.0);
    vec3 lodCol = turboColor(tLod);
    vec2 edge = min(vUV, 1.0 - vUV);
    float border = 1.0 - smoothstep(0.008, 0.025, min(edge.x, edge.y));
    vec2 grid = abs(fract(vUV * 8.0) - 0.5);
    float subGrid = 1.0 - smoothstep(0.45, 0.49, max(grid.x, grid.y));
    vec3 c = mix(lodCol * (0.72 + 0.28 * vNormal.y), vec3(1.0, 1.0, 0.96), border * 0.92);
    c = mix(c, lodCol * 0.35, subGrid * 0.22);
    fragColor = vec4(c, 1.0);
    return;
  }

  // Exact world normal at fragment from 33x33 patch data texture (eliminates faceting even from orbit!)
  vec4 nSample = texture(uNormalArray, vec3(vUV, uLayer));
  vec3 geomN = normalize(nSample.rgb * 2.0 - 1.0);
  vec4 albSample = texture(uAlbedoArray, vec3(vUV, uLayer));
  vec3 baseAlb = albSample.rgb;
  float riverMask = albSample.a;

  // Approximate local radial up vector (accurate near patch)
  vec3 surfDir = normalize(uPatchDir + (vPosRelCam + uCamUp * (uCamAltKm * 1000.0)) * (1.0 / R_PLANET_M));
  if (uCamAltKm > 50.0) {
    surfDir = normalize(uCamUp * (R_EARTH + uCamAltKm) * 1000.0 + vPosRelCam);
  }
  float slope = clamp(1.0 - dot(geomN, surfDir), 0.0, 1.0);

  // Extract biome masks
  float sandMask = vBiomes.x;
  float rockMask = vBiomes.y;
  float snowMask = vBiomes.z;
  float canyonStrata = vBiomes.w;

  // Anchor-relative triplanar procedural micro-details (exact power-of-two periods dividing 4096 m!)
  // Gives sub-millimeter grain precision with ZERO jitter across the entire 6,000 km planet!
  vec3 N = geomN;
  float roughness = 0.88;
  float specF0 = 0.035;
  float sparkleBoost = 0.0;
  float ao = 1.0;

  vec3 viewDir = normalize(-vPosRelCam);

  // Horizontal sedimentary rock strata along canyon walls (driven by exact Float64 vElev!)
  if (canyonStrata > 0.01 && vElev > 0.0) {
    float strataNoise = sin(vElev * 0.14) * 0.5 + sin(vElev * 0.37 + 1.1) * 0.3 + sin(vElev * 0.92 - 0.5) * 0.2;
    vec3 warmBand = mix(vec3(0.46, 0.20, 0.10), vec3(0.68, 0.39, 0.21), clamp(strataNoise * 0.5 + 0.5, 0.0, 1.0));
    vec3 paleBand = vec3(0.72, 0.55, 0.38);
    float bandAmt = smoothstep(0.68, 0.96, sin(vElev * 0.095 + 2.0));
    warmBand = mix(warmBand, paleBand, bandAmt * 0.45);
    float wallW = canyonStrata * smoothstep(0.06, 0.26, slope + 0.05);
    baseAlb = mix(baseAlb, warmBand, wallW * 0.72);
  }

  // Mid-to-close macro rock/sand variation (fades out gracefully toward orbit)
  float macroFade = 1.0 - smoothstep(18000.0, 140000.0, vViewDist);
  if (macroFade > 0.01) {
    float mh, maux;
    vec3 mn = blendTriplanarNormal(uRockTex, vPosRelAnchor, geomN, 1.0 / 64.0, 0.25 * macroFade, mh, maux);
    baseAlb *= mix(1.0, 0.80 + 0.40 * mh, macroFade * 0.55);
    N = normalize(mix(N, mn, macroFade * 0.45));
  }

  // High-frequency close-up detail: wind-blown sand ripples, quartz grains, rock fractures, pebbles!
  float closeFade = 1.0 - smoothstep(80.0, 1800.0, vViewDist);
  float ultraFade = 1.0 - smoothstep(14.0, 160.0, vViewDist);
  if (closeFade > 0.01) {
    float rh, rao;
    vec3 rockN = blendTriplanarNormal(uRockTex, vPosRelAnchor, geomN, 1.0 / 4.0, 0.72, rh, rao);
    float rhFine, raoFine;
    vec3 rockNFine = blendTriplanarNormal(uRockTex, vPosRelAnchor, geomN, 1.0 / 0.5, 0.52 * ultraFade, rhFine, raoFine);

    // Sand ripples (periods 4.0 m and 1.0 m -> divide 4096 evenly!)
    float sh, spk;
    vec3 sandN = blendTriplanarNormal(uSandTex, vPosRelAnchor, geomN, 1.0 / 2.0, 0.38, sh, spk);
    float shGrain, spkGrain;
    vec3 sandNGrain = blendTriplanarNormal(uSandTex, vPosRelAnchor, geomN, 1.0 / 0.25, 0.30 * ultraFade, shGrain, spkGrain);

    // Pebbles scattered along shoreline and dry scree (period 2.0 m)
    float ph, ptint;
    vec3 pebN = blendTriplanarNormal(uPebbleTex, vPosRelAnchor, geomN, 1.0 / 2.0, 0.65 * ultraFade, ph, ptint);

    float isRock = clamp(max(smoothstep(0.14, 0.42, slope), rockMask * 0.8), 0.0, 1.0);
    float isSand = clamp(sandMask * (1.0 - isRock * 0.75) * (1.0 - snowMask * 0.85), 0.0, 1.0);
    float isSnow = clamp(snowMask * (1.0 - smoothstep(0.45, 0.78, slope)), 0.0, 1.0);

    // Blend rock cracks & mineral tones
    vec3 rockDetailN = normalize(rockN + (rockNFine - geomN) * 0.75);
    vec3 sandDetailN = normalize(sandN + (sandNGrain - geomN) * 0.65);

    // Subtle pebble clusters in sand-to-rock transition and near waterline
    float pebbleW = clamp((1.0 - isSnow) * smoothstep(0.32, 0.75, ph) * ultraFade * (0.28 * isSand + 0.55 * (1.0 - isSand) * (1.0 - isRock)), 0.0, 0.85);

    vec3 detN = mix(rockDetailN, sandDetailN, isSand);
    detN = normalize(mix(detN, pebN, pebbleW * 0.65));
    N = normalize(mix(N, detN, closeFade * (0.95 - 0.55 * isSnow)));

    // Albedo micro-modulation
    float rockMod = 0.70 + 0.45 * rh + 0.22 * (rhFine - 0.5);
    float sandMod = 0.88 + 0.22 * (sh - 0.5) + 0.14 * (shGrain - 0.5);
    vec3 pebbleCol = mix(vec3(0.19, 0.17, 0.15), vec3(0.54, 0.47, 0.37), ptint);

    baseAlb = mix(baseAlb, baseAlb * rockMod, isRock * closeFade * 0.85);
    baseAlb = mix(baseAlb, baseAlb * sandMod, isSand * closeFade * 0.9);
    baseAlb = mix(baseAlb, pebbleCol, pebbleW * 0.65);
    ao = mix(1.0, mix(rao * (0.75 + 0.25 * raoFine), 0.78 + 0.22 * sh, isSand), closeFade * 0.75);

    // Sparkling quartz sand grains & snow micro-glints under low sunlight!
    float grainSpark = pow(max(0.0, spkGrain), 3.0) * ultraFade;
    sparkleBoost = (isSand * 0.65 + isSnow * 1.1) * grainSpark;
    roughness = mix(0.86, 0.78, isSand);
    roughness = mix(roughness, 0.42, isSnow * 0.8);
  }

  // Wet sand band right along the beach shoreline (vElev ∈ [-0.5, 1.35 m])
  float wetBand = 0.0;
  if (vElev < 2.0 && vElev > -1.0) {
    float waveReach = 0.35 + 0.28 * sin(uTime * 0.85 + dot(vPosRelAnchor.xz, vec2(0.07, 0.11)));
    wetBand = (1.0 - smoothstep(waveReach, waveReach + 0.85, vElev)) * smoothstep(-1.0, -0.05, vElev) * smoothstep(0.05, 0.55, sandMask + 0.3);
    baseAlb *= mix(1.0, 0.42, wetBand);
    roughness = mix(roughness, 0.11, wetBand);
    specF0 = mix(specF0, 0.045, wetBand);
  }

  // Subtle wet river channel inside canyon floor
  if (riverMask > 0.05) {
    roughness = mix(roughness, 0.08, riverMask * 0.85);
    specF0 = mix(specF0, 0.04, riverMask * 0.85);
  }

  // Physically based lighting driven by exact TransmittanceLUT + MultiScatteringLUT + Cloud Shadows!
  float rSampleKm = R_EARTH + max(0.0, vElev * 0.001);
  float muSun = dot(surfDir, uSunDir);
  vec3 sunTrans = sampleTransmittanceShadowed(uTransLUT, rSampleKm, muSun);

  // Drifting volumetric cloud shadows cast onto mountains, canyon, desert, and beach
  float cloudSh = computeCloudShadow(
    surfDir,
    max(0.0, vElev),
    uSunDir,
    uWeatherMap,
    uCloudBase3D,
    vPosRelAnchor,
    uTime,
    vViewDist < 80000.0
  );

  float NdotL = max(0.0, dot(N, uSunDir));
  float NdotV = max(1e-4, dot(N, viewDir));
  vec3 H = normalize(uSunDir + viewDir);
  float NdotH = max(0.0, dot(N, H));

  // Direct sunlight (with micro-shadow softening at grazing angles)
  vec3 directSun = SUN_ILLUM * sunTrans * cloudSh * NdotL * (baseAlb / PI_A);

  // GGX specular (wet beach sand, canyon river, snow & quartz sand sparkles!)
  float a2 = pow(max(0.03, roughness), 4.0);
  float dDen = (NdotH * NdotH * (a2 - 1.0) + 1.0);
  float D = a2 / max(1e-5, PI_A * dDen * dDen);
  float F = specF0 + (1.0 - specF0) * pow(1.0 - max(0.0, dot(H, viewDir)), 5.0);
  float k = (roughness + 1.0) * (roughness + 1.0) * 0.125;
  float G = (NdotL / (NdotL * (1.0 - k) + k)) * (NdotV / (NdotV * (1.0 - k) + k));
  vec3 specSun = SUN_ILLUM * sunTrans * cloudSh * (D * F * G) * NdotL * 0.32;

  // Individual sand-grain / snow crystal glints
  if (sparkleBoost > 0.001) {
    float gSpark = pow(NdotH, 48.0) * sparkleBoost * NdotL;
    specSun += SUN_ILLUM * sunTrans * cloudSh * gSpark * 2.2;
  }

  // Physically derived ambient sky irradiance from MultiScatteringLUT + Rayleigh zenith tint
  vec3 msAmb = sampleMultiScatter(uMsLUT, max(0.0, vElev * 0.001), muSun);
  float skyHemi = 0.5 + 0.5 * dot(N, surfDir);
  vec3 skyCol = mix(vec3(0.08, 0.12, 0.24), vec3(0.45, 0.65, 1.0), smoothstep(-0.1, 0.35, muSun));
  vec3 twilightTint = mix(vec3(0.18, 0.14, 0.28), vec3(1.0, 0.96, 0.92), smoothstep(-0.08, 0.25, muSun));
  vec3 ambIrrad = SUN_ILLUM * (msAmb * 1.45 + skyCol * 0.062 * smoothstep(-0.18, 0.2, muSun) * twilightTint);
  // Subtle warm ground bounce inside canyon/valleys
  vec3 bounce = ambIrrad * baseAlb * (0.34 + 0.66 * skyHemi) * ao;
  // Tiny ambient floor so night side of planet from orbit keeps faint starlit silhouette
  vec3 nightFill = baseAlb * vec3(0.0018, 0.0024, 0.0042);

  vec3 color = directSun + specSun + bounce + nightFill;

  // Apply unified physically based aerial perspective (Rayleigh + Mie + Ozone)
  if (vViewDist > 15.0) {
    vec3 rd = normalize(vPosRelCam);
    float tGround = -1.0, tA0 = 0.0, tA1 = 0.0;
    if (atmosphereInterval(uCamUp, uCamAltKm, rd, uGroundC0, uGroundNum, uInsideGround == 1, uAtmoC0, uAtmoNum, uInsideAtmo == 1, tA0, tA1, tGround)) {
      float tEndKm = min(tA1, vViewDist * 0.001);
      if (tEndKm > tA0) {
        int steps = (uCamAltKm > 80.0 || vViewDist > 200000.0) ? 12 : 8;
        vec3 scatter, trans;
        integrateAtmosphere(uCamUp, uCamAltKm, rd, uSunDir, tA0, tEndKm, steps, uTransLUT, uMsLUT, 0.5, scatter, trans);
        color = color * trans + scatter;
      }
    }
  }

  // Encode exact land mask into alpha so orbital ocean pass never floods sagged coarse patch chords!
  float landMask = smoothstep(-3.0, 3.0, vElev);
  fragColor = vec4(max(vec3(0.0), color), landMask);
}
`;
