/* GLSL ES 3.00 shaders for HDR sky, Gerstner storm ocean, weathered PBR architecture,
 * volumetric Fresnel beams, instanced rain & spray, multi-level bloom & ACES composite.
 */
(function (root) {
  'use strict';

  const COMMON_NOISE = /* glsl */ `
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// High-entropy integer PCG-like screen hash for zero vertical-stripe artifacts!
float hashScreen(uvec2 p, uint frame) {
  uint n = p.x * 1664525u + p.y * 1013904223u + frame * 374761393u;
  n = (n ^ (n >> 13u)) * 1274126177u;
  n = n ^ (n >> 16u);
  return float(n & 0x00FFFFFFu) / float(0x01000000u);
}
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm2(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * vnoise2(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return v;
}
float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0,0,0));
  float n100 = hash31(i + vec3(1,0,0));
  float n010 = hash31(i + vec3(0,1,0));
  float n110 = hash31(i + vec3(1,1,0));
  float n001 = hash31(i + vec3(0,0,1));
  float n101 = hash31(i + vec3(1,0,1));
  float n011 = hash31(i + vec3(0,1,1));
  float n111 = hash31(i + vec3(1,1,1));
  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);
  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}
float fbm3(vec3 p) {
  float v = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 3; i++) {
    v += amp * vnoise3(p);
    p = p * 2.05 + vec3(11.3, 7.1, 19.4);
    amp *= 0.45;
  }
  return v;
}

// Analytical dual-beam spotlight contribution from the lighthouse lantern
float beamFactorAt(vec3 worldPos, vec3 lanternPos, vec3 beamDirA, vec3 beamDirB, float beamPower, out float distOut, out vec3 toLanternOut) {
  vec3 rel = worldPos - lanternPos;
  distOut = length(rel);
  vec3 dir = rel / max(distOut, 1e-4);
  toLanternOut = -dir;
  if (beamPower <= 0.001 || distOut < 0.8) return 0.0;
  float ca = max(dot(dir, beamDirA), 0.0);
  float cb = max(dot(dir, beamDirB), 0.0);
  float cMax = max(ca, cb);
  // Crisp narrow golden core + softer atmospheric halo
  float core = pow(cMax, 38.0);
  float halo = pow(cMax, 9.0) * 0.32;
  // Smooth physical-ish atmospheric attenuation over sea distances
  float att = 1.0 / (1.0 + distOut * 0.0055 + distOut * distOut * 0.000018);
  float reach = smoothstep(0.5, 5.0, distOut) * exp(-distOut * 0.0020);
  return (core + halo) * att * reach * beamPower;
}

vec3 fogColorAt(vec3 dir, float time, float lightning, vec3 lightningDir, float storm) {
  float calm = clamp(1.0 - (storm - 0.65) * 2.0, 0.0, 1.0);
  float h = clamp(dir.y, 0.0, 1.0);
  // True stormy night linear radiance (remember: pow(1/2.2) lifts small linear values steeply!)
  vec3 lowCol = mix(vec3(0.0042, 0.0085, 0.0175), vec3(0.0105, 0.0185, 0.034), calm);
  vec3 highCol = mix(vec3(0.0012, 0.0028, 0.0068), vec3(0.0032, 0.0062, 0.0135), calm);
  vec3 col = mix(lowCol, highCol, pow(h, 0.55));
  // Subtle moonlit break above horizon
  vec3 moonDir = normalize(vec3(-0.42, 0.24, -0.87));
  float moonGlow = pow(max(dot(dir, moonDir), 0.0), 7.0);
  col += vec3(0.014, 0.024, 0.044) * moonGlow * (0.65 + 0.55 * calm);
  // Lightning cloud scatter — punchy contrast against dark night sky!
  float lScatter = 0.14 + 0.86 * pow(max(dot(dir, lightningDir), 0.0), 3.6);
  col += vec3(0.24, 0.34, 0.58) * lightning * lScatter * 0.45;
  return col;
}

// Shared Gerstner ocean height function (EXACTLY mirrors timeline.js!)
vec3 evalOceanPos(vec2 xz, float t, float storm, out float steepnessCrest) {
  float ampScale = 0.72 + 0.38 * storm;
  float dist = length(xz);
  float shoal = smoothstep(7.5, 22.0, dist);
  float kShoal = mix(0.55, 1.0, shoal);

  float y = 0.0;
  float dx = 0.0;
  float dz = 0.0;
  steepnessCrest = 0.0;

  const vec2 dirs[6] = vec2[6](
    vec2( 0.86,  0.51),
    vec2( 0.42,  0.91),
    vec2(-0.28,  0.96),
    vec2( 0.96, -0.28),
    vec2( 0.65, -0.76),
    vec2(-0.78,  0.62)
  );
  const float amps[6] = float[6](1.55, 1.05, 0.68, 0.46, 0.28, 0.16);
  const float wlens[6] = float[6](58.0, 36.0, 22.0, 15.5, 9.2, 5.6);
  const float spds[6] = float[6](1.00, 1.05, 1.12, 1.08, 1.16, 1.24);

  for (int i = 0; i < 6; i++) {
    float k = 6.28318530718 / wlens[i];
    float c = sqrt(9.81 / k) * spds[i];
    float a = amps[i] * ampScale * kShoal;
    float phase = k * dot(dirs[i], xz) - c * k * t + float(i) * 1.37;
    float s = sin(phase);
    float co = cos(phase);
    y += a * s;
    float deriv = a * k * co;
    dx += dirs[i].x * deriv;
    dz += dirs[i].y * deriv;
    steepnessCrest += max(s, 0.0) * (amps[i] / 1.55);
  }
  return vec3(dx, y, dz);
}
`;

  const FULLSCREEN_VERT = /* glsl */ `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vUv = POS[gl_VertexID] * 0.5 + 0.5;
  gl_Position = vec4(POS[gl_VertexID], 0.9999, 1.0);
}`;

  const SKY_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uStorm;
uniform float uLightning;
uniform vec3 uLightningDir;
uniform float uLightningAz;
uniform float uLightningSeed;
uniform vec3 uLanternPos;
uniform vec3 uBeamDirA;
uniform vec3 uBeamDirB;
uniform float uBeamPower;
uniform float uFade;

${COMMON_NOISE}

void main() {
  vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec4 worldH = uInvViewProj * ndc;
  vec3 dir = normalize(worldH.xyz / worldH.w - uCamPos);
  float elev = dir.y;
  float calm = clamp(1.0 - (uStorm - 0.65) * 2.0, 0.0, 1.0);

  vec3 col = fogColorAt(dir, uTime, uLightning, uLightningDir, uStorm);

  // Brooding layered storm clouds mapped onto a flat-curved sky dome
  if (elev > -0.02) {
    float projH = max(elev, 0.045);
    vec2 cloudUv = dir.xz / (projH + 0.14);
    vec2 wind = vec2(uTime * 0.055, -uTime * 0.028);
    float c1 = fbm2(cloudUv * 0.55 + wind);
    float c2 = fbm2(cloudUv * 1.25 + wind * 1.7 + vec2(c1 * 0.6, -c1 * 0.4));
    float cloud = smoothstep(0.28, 0.80, c1 * 0.62 + c2 * 0.48);

    // Subtle break near moon edge for dramatic depth in Act 5
    vec3 moonDir = normalize(vec3(-0.42, 0.24, -0.87));
    float mCos = max(dot(dir, moonDir), 0.0);
    float rim = (1.0 - cloud * 0.85) * pow(mCos, 8.0);
    vec3 cloudDark = mix(vec3(0.0014, 0.0030, 0.0068), vec3(0.0035, 0.0068, 0.014), calm);
    vec3 cloudEdge = mix(vec3(0.012, 0.022, 0.038), vec3(0.026, 0.042, 0.068), calm);
    vec3 cCol = mix(cloudDark, cloudEdge, pow(c2, 1.75) * 0.72 + rim * 0.85);

    // Warm golden ambient glow on clouds overhead after ignition!
    if (uBeamPower > 0.01) {
      float bAlign = max(max(dot(dir, uBeamDirA), dot(dir, uBeamDirB)), 0.0);
      cCol += vec3(0.55, 0.34, 0.12) * uBeamPower * (0.018 * (1.0 - cloud * 0.4) + 0.075 * pow(bAlign, 18.0)) * smoothstep(0.0, 0.22, elev);
    }

    // Dramatic lightning sheet illuminating cloud undersides from within!
    if (uLightning > 0.005) {
      float lDist = acos(clamp(dot(dir, uLightningDir), -1.0, 1.0));
      float lFlash = exp(-lDist * 2.8) * (0.28 + 1.15 * (1.0 - cloud * 0.72));
      float boltMask = smoothstep(0.10, 0.58, 1.0 - cloud);
      cCol += vec3(0.32, 0.44, 0.76) * uLightning * (lFlash * 0.72 + boltMask * exp(-lDist * 5.2) * 1.15);
    }

    float horizonFade = smoothstep(-0.01, 0.14, elev);
    col = mix(col, cCol, horizonFade * (0.68 + 0.28 * cloud));

    // Subtle twilight blue-grey edge hint softening in Act 5
    float dawn = smoothstep(-0.04, 0.15, elev) * (1.0 - smoothstep(0.08, 0.36, elev));
    col += vec3(0.016, 0.030, 0.052) * calm * dawn * pow(mCos, 2.2) * 0.85;
  }

  // Crisp razor-sharp jagged lightning bolt with triangle-wave kinks & forked branches!
  if (uLightning > 0.08 && elev > 0.0) {
    float az = atan(dir.x, -dir.z);
    float dAz = az - uLightningAz;
    dAz = mod(dAz + 3.14159265, 6.2831853) - 3.14159265;
    if (abs(dAz) < 0.26 && elev < 0.48) {
      float z1 = (abs(fract(elev * 7.5 + uLightningSeed * 1.37) - 0.5) * 4.0 - 1.0) * 0.042;
      float z2 = (abs(fract(elev * 19.0 + uLightningSeed * 3.91) - 0.5) * 4.0 - 1.0) * 0.016;
      float z3 = (abs(fract(elev * 47.0 + uLightningSeed * 7.13) - 0.5) * 4.0 - 1.0) * 0.0055;
      float jagged = (z1 + z2 + z3) * (1.0 - elev * 0.9);
      float boltDist = abs(dAz - jagged);
      float boltCore = exp(-boltDist * 1350.0);
      float boltGlow = exp(-boltDist * 130.0) * 0.28;
      // Crisp secondary fork
      float forkZ = (abs(fract(elev * 24.0 + uLightningSeed * 5.2) - 0.5) * 4.0 - 1.0) * 0.012;
      float forkOff = (elev - 0.25) * 0.36 + forkZ;
      float forkMask = smoothstep(0.26, 0.22, elev) * smoothstep(0.01, 0.06, elev);
      float fork = exp(-abs(dAz - jagged * 0.72 - forkOff) * 1100.0) * forkMask * 0.65;
      float topFade = smoothstep(0.46, 0.32, elev) * smoothstep(0.0, 0.025, elev);
      col += vec3(1.1, 1.35, 2.3) * (boltCore * 5.5 + boltGlow + fork * 3.5) * uLightning * topFade;
    }
  }

  fragColor = vec4(col, 1.0);
}`;

  const OCEAN_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 aLocalPos;
layout(location = 1) in vec2 aPolar; // x = fr, y = angle

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uStorm;

out vec3 vWorldPos;
out float vCrest;
out vec2 vSlope;
out float vDistFromOrigin;

${COMMON_NOISE}

void main() {
  // Snap polar grid center smoothly to camera XZ so foreground swells are always razor sharp!
  vec2 anchor = floor(uCamPos.xz * 0.5) * 2.0;
  vec2 xz = anchor + aLocalPos.xz;
  float crest = 0.0;
  vec3 ocean = evalOceanPos(xz, uTime, uStorm, crest);
  vec3 wp = vec3(xz.x, ocean.y, xz.y);

  vWorldPos = wp;
  vCrest = crest;
  vSlope = vec2(ocean.x, ocean.z);
  vDistFromOrigin = length(xz);

  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

  const OCEAN_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorldPos;
in float vCrest;
in vec2 vSlope;
in float vDistFromOrigin;

out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uStorm;
uniform float uLightning;
uniform vec3 uLightningDir;
uniform vec3 uLanternPos;
uniform vec3 uBeamDirA;
uniform vec3 uBeamDirB;
uniform float uBeamPower;
uniform vec3 uShipPos;
uniform vec3 uShipLampPos;
uniform float uShipSignal;
uniform float uFogDensity;

${COMMON_NOISE}

void main() {
  vec3 V = normalize(uCamPos - vWorldPos);
  float dist = length(uCamPos - vWorldPos);
  float calm = clamp(1.0 - (uStorm - 0.65) * 2.0, 0.0, 1.0);

  // High-frequency multi-octave scrolling capillary ripples for glossy storm silk!
  float microFade = 1.0 / (1.0 + dist * 0.012);
  vec2 p1 = vWorldPos.xz * 0.28 + vec2(uTime * 0.42, uTime * 0.24);
  vec2 p2 = mat2(0.75, -0.66, 0.66, 0.75) * (vWorldPos.xz * 0.63) + vec2(-uTime * 0.56, uTime * 0.31);
  vec2 p3 = vWorldPos.xz * 1.45 + vec2(uTime * 0.78, -uTime * 0.48);
  float h0 = fbm2(p1) * 0.55 + vnoise2(p2) * 0.30 + vnoise2(p3) * 0.15;
  float hx = fbm2(p1 + vec2(0.18, 0.0)) * 0.55 + vnoise2(p2 + vec2(0.22, 0.0)) * 0.30 + vnoise2(p3 + vec2(0.24, 0.0)) * 0.15;
  float hz = fbm2(p1 + vec2(0.0, 0.18)) * 0.55 + vnoise2(p2 + vec2(0.0, 0.22)) * 0.30 + vnoise2(p3 + vec2(0.0, 0.24)) * 0.15;
  float microStrength = (0.85 + 0.55 * uStorm) * (0.28 + 0.72 * microFade);
  vec2 microGrad = vec2(hx - h0, hz - h0) * 1.85 * microStrength;

  // Combine Gerstner vertex slope with crisp capillary normal
  vec3 N = normalize(vec3(-vSlope.x - microGrad.x, 1.0, -vSlope.y - microGrad.y));
  if (dot(N, V) < 0.0) N = normalize(N + V * 0.35);

  float NdotV = max(dot(N, V), 0.001);
  float fresnel = 0.025 + 0.975 * pow(1.0 - NdotV, 4.4);

  // Reflected storm sky + subtle cloud streaks
  vec3 R = reflect(-V, N);
  R.y = max(R.y, 0.02);
  vec3 reflSky = fogColorAt(R, uTime, uLightning, uLightningDir, uStorm);
  float rCloud = fbm2(R.xz / (R.y + 0.22) * 0.65 + vec2(uTime * 0.05, -uTime * 0.02));
  reflSky *= (0.72 + 0.52 * rCloud);

  // Deep cold Atlantic storm ocean albedo + backlit emerald-teal subsurface crest glow!
  vec3 deepCol = mix(vec3(0.0014, 0.0048, 0.0105), vec3(0.0028, 0.0085, 0.0175), calm);
  vec3 sssCol = vec3(0.009, 0.056, 0.068);
  float sssMask = pow(clamp(vCrest * 0.72 + max(dot(-V, N), 0.0) * 0.35, 0.0, 1.0), 2.6);
  float crestLit = 0.14 + uLightning * 0.65 + 0.30 * calm;
  vec3 waterBody = deepCol + sssCol * sssMask * crestLit * 0.48;

  // Moon specular glint across dark ocean swells
  vec3 moonDir = normalize(vec3(-0.42, 0.24, -0.87));
  vec3 Hmoon = normalize(moonDir + V);
  float moonSpec = pow(max(dot(N, Hmoon), 0.0), 140.0);
  vec3 col = mix(waterBody, reflSky, fresnel * 0.92) + vec3(0.14, 0.22, 0.36) * moonSpec * (0.45 + 0.45 * calm);

  // Crisp storm lightning flash specular across rolling crests
  if (uLightning > 0.005) {
    vec3 Hl = normalize(uLightningDir + V);
    float lSpec = pow(max(dot(N, Hl), 0.0), 96.0);
    float lDiff = max(dot(N, uLightningDir), 0.0);
    col += vec3(0.32, 0.46, 0.78) * uLightning * (lDiff * 0.05 + lSpec * 0.85);
  }

  // Lacy storm whitecap foam + violent cliff-base shoreline surge collar!
  float foamNoise = fbm2(vWorldPos.xz * 0.48 + vec2(uTime * 0.22, -uTime * 0.18));
  float foamFine = vnoise2(vWorldPos.xz * 1.9 - vec2(uTime * 0.45, uTime * 0.25));
  float waveFoam = smoothstep(0.66, 1.18, vCrest * 0.85 + length(vSlope) * 0.62 + (foamNoise - 0.5) * 0.65);
  waveFoam *= (0.45 + 0.55 * foamFine) * (0.55 + 0.45 * uStorm);

  // Cliff-base radial churning surf ring around the rock island (r ~ 11..28m)
  float rockDist = vDistFromOrigin;
  float shoreWave = sin(rockDist * 0.75 - uTime * 2.2 + foamNoise * 3.0) * 0.5 + 0.5;
  float shoreFoam = (1.0 - smoothstep(10.0, 29.0, rockDist)) * (0.35 + 0.65 * shoreWave);
  shoreFoam = clamp(shoreFoam * (0.55 + 0.65 * foamNoise), 0.0, 1.0);

  // Subtle foaming wake around the distant ship hull
  float shipDist = length(vWorldPos.xz - uShipPos.xz);
  float shipFoam = (1.0 - smoothstep(5.5, 22.0, shipDist)) * (0.45 + 0.55 * foamNoise) * 0.65;

  float totalFoam = clamp(waveFoam * 0.82 + shoreFoam * 0.95 + shipFoam, 0.0, 1.0);
  // Ambient foam brightness (crisp cold blue-grey in darkness so storm stays moody!)
  vec3 foamColor = mix(vec3(0.024, 0.038, 0.058), vec3(0.045, 0.068, 0.098), calm);
  foamColor += vec3(0.26, 0.36, 0.62) * uLightning * 0.42;

  // HERO: Lighthouse golden beam sweeping across waves, foam & water faces!
  float beamDist = 0.0;
  vec3 toLantern = vec3(0.0, 1.0, 0.0);
  float beam = beamFactorAt(vWorldPos, uLanternPos, uBeamDirA, uBeamDirB, uBeamPower, beamDist, toLantern);
  if (uBeamPower > 0.01) {
    // Broad golden scatter directly where beam cone grazes sea surface
    vec3 beamGold = vec3(1.55, 1.05, 0.42);
    float bNdotL = max(dot(N, toLantern), 0.0);
    vec3 Hb = normalize(toLantern + V);
    float bSpec = pow(max(dot(N, Hb), 0.0), 48.0);
    float bSpecBroad = pow(max(dot(N, Hb), 0.0), 10.0);
    // Warm golden reflection streak even outside tight cone from the lantern house itself
    float lanternAtt = 1.0 / (1.0 + beamDist * 0.010 + beamDist * beamDist * 0.00004);
    float lanternSpec = pow(max(dot(N, Hb), 0.0), 96.0) * lanternAtt * uBeamPower;

    col += beamGold * beam * (bNdotL * 0.65 + bSpec * 4.8 + bSpecBroad * 0.95 + sssMask * 0.42);
    col += beamGold * lanternSpec * 1.45;
    foamColor += beamGold * beam * (0.95 + 0.45 * bNdotL) + beamGold * lanternAtt * 0.10 * uBeamPower;
  }

  // Hero reflection shimmer from the distant ship's warm answering beacon!
  if (uShipSignal > 0.01) {
    vec3 toLamp = uShipLampPos - vWorldPos;
    float ld = length(toLamp);
    vec3 lDir = toLamp / max(ld, 1e-4);
    vec3 Hs = normalize(lDir + V);
    float sSpec = pow(max(dot(N, Hs), 0.0), 110.0);
    float sBroad = pow(max(dot(N, Hs), 0.0), 16.0);
    float sAtt = 1.0 / (1.0 + ld * 0.016 + ld * ld * 0.00010);
    vec3 sigCol = vec3(1.65, 1.32, 0.78) * uShipSignal * sAtt;
    col += sigCol * (sSpec * 12.0 + sBroad * 1.35 + max(dot(N, lDir), 0.0) * 0.20);
    foamColor += sigCol * 0.35;
  }

  col = mix(col, foamColor, totalFoam * (0.85 - 0.15 * (1.0 - microFade)));

  // Seamless atmospheric horizon fog blending into storm sky!
  vec3 fogCol = fogColorAt(normalize(vWorldPos - uCamPos), uTime, uLightning, uLightningDir, uStorm);
  float fogF = 1.0 - exp(-pow(dist * uFogDensity, 1.18));
  col = mix(col, fogCol, clamp(fogF, 0.0, 1.0));

  fragColor = vec4(col, 1.0);
}`;

  const SOLID_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in float aMatId;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat3 uNormalMat;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vLocalPos;
out vec2 vUv;
flat out float vMatId;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(uNormalMat * aNormal);
  vLocalPos = aPos;
  vUv = aUv;
  vMatId = aMatId;
  gl_Position = uViewProj * wp;
}`;

  const SOLID_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vLocalPos;
in vec2 vUv;
flat in float vMatId;

out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uStorm;
uniform float uLightning;
uniform vec3 uLightningDir;
uniform vec3 uLanternPos;
uniform vec3 uBeamDirA;
uniform vec3 uBeamDirB;
uniform float uBeamPower;
uniform float uFilamentGlow;
uniform float uWinLit[4];
uniform float uCottageGlow;
uniform float uShipDeckLight;
uniform float uShipSignal;
uniform vec3 uShipLampPos;
uniform float uFogDensity;
uniform float uInteriorMode;

${COMMON_NOISE}

void main() {
  int mat = int(vMatId + 0.5);
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  float dist = length(uCamPos - vWorldPos);
  float calm = clamp(1.0 - (uStorm - 0.65) * 2.0, 0.0, 1.0);

  // Default PBR parameters
  vec3 albedo = vec3(0.18, 0.20, 0.22);
  float rough = 0.55;
  float metal = 0.0;
  vec3 emissive = vec3(0.0);

  // Procedural world-space textures & weathering per material ID!
  if (mat == 0) {
    // Wet basalt cliff rock with strata, cracks, and glossy tidal sheen near wave line
    float strata = fbm2(vec2(vWorldPos.x * 0.16 + vWorldPos.z * 0.11, vWorldPos.y * 0.52));
    float detail = fbm2(vWorldPos.xz * 0.55 + vWorldPos.y * 0.35);
    float wetness = 1.0 - smoothstep(1.2, 5.4, vWorldPos.y);
    albedo = mix(vec3(0.042, 0.046, 0.054), vec3(0.095, 0.102, 0.112), strata * 0.7 + detail * 0.3);
    albedo *= mix(1.0, 0.42, wetness);
    rough = mix(0.62, 0.18, wetness);
    // Subtle surface bump perturbation
    vec3 bump = vec3(detail - 0.5, strata - 0.5, detail * strata - 0.25) * 0.28;
    N = normalize(N + bump);
    // Sea-foam crest clinging to lowest wet rock ledges
    float ledgeFoam = (1.0 - smoothstep(0.2, 2.5, vWorldPos.y)) * smoothstep(0.45, 0.75, detail);
    albedo = mix(albedo, vec3(0.22, 0.27, 0.34), ledgeFoam * 0.38);
  } else if (mat == 1) {
    // Weathered stone masonry lighthouse tower with storm-worn classic dark/ivory bands!
    float courseY = fract(vWorldPos.y * 1.45);
    float rowIdx = floor(vWorldPos.y * 1.45);
    float azimuth = atan(vWorldPos.x, vWorldPos.z);
    float brickX = fract(azimuth * 4.8 + mod(rowIdx, 2.0) * 0.5);
    float mortar = (1.0 - smoothstep(0.0, 0.09, courseY)) + (1.0 - smoothstep(0.0, 0.06, brickX));
    mortar = clamp(mortar, 0.0, 1.0);
    float grime = fbm2(vec2(azimuth * 2.8, vWorldPos.y * 0.22));
    float streaks = fbm2(vec2(azimuth * 14.0, vWorldPos.y * 0.08));
    // Subtle weathered horizontal band (darker slate lower/upper bands & faded bone-ivory middle!)
    float band = smoothstep(13.8, 14.4, vWorldPos.y) * (1.0 - smoothstep(18.6, 19.2, vWorldPos.y))
               + smoothstep(23.0, 23.5, vWorldPos.y) * (1.0 - smoothstep(26.6, 27.1, vWorldPos.y));
    vec3 darkStone = vec3(0.11, 0.125, 0.145);
    vec3 paleStone = vec3(0.46, 0.45, 0.43);
    albedo = mix(darkStone, paleStone, clamp(band, 0.0, 1.0) * (0.68 + 0.32 * grime));
    albedo *= mix(1.0, 0.55, mortar);
    albedo *= (0.68 + 0.38 * streaks);
    // Rain-slicked tower surface
    rough = mix(0.42, 0.72, mortar) - 0.12 * streaks;
    N = normalize(N + vec3(0.0, (courseY - 0.5) * mortar * 0.65, 0.0));
  } else if (mat == 2) {
    // Dark weathered wrought iron (gallery railing, astragals, watch room)
    float rust = fbm2(vWorldPos.xz * 2.2 + vWorldPos.y * 1.4);
    albedo = mix(vec3(0.05, 0.06, 0.075), vec3(0.18, 0.085, 0.045), smoothstep(0.55, 0.85, rust));
    metal = mix(0.75, 0.25, smoothstep(0.55, 0.85, rust));
    rough = mix(0.28, 0.56, rust);
  } else if (mat == 3) {
    // Aged verdigris copper cupola dome
    float pat = fbm2(vWorldPos.xz * 1.6 + vWorldPos.y * 1.2);
    albedo = mix(vec3(0.08, 0.20, 0.18), vec3(0.16, 0.31, 0.26), pat);
    metal = 0.52;
    rough = mix(0.24, 0.44, pat);
  } else if (mat == 4) {
    // Polished-aged brass (Fresnel struts, gear teeth, bulb frame)
    float wear = fbm2(vLocalPos.xz * 6.0 + vLocalPos.y * 5.0);
    albedo = mix(vec3(0.62, 0.44, 0.16), vec3(0.92, 0.72, 0.32), wear);
    metal = 0.90;
    rough = mix(0.18, 0.38, wear);
  } else if (mat == 5) {
    // Crystal Fresnel glass prism rings — gorgeous sparkling refractive rim catching inner ember/flame!
    float ndv = max(dot(N, V), 0.0);
    float f = pow(1.0 - ndv, 2.2);
    float sparkle = pow(abs(sin(vLocalPos.y * 28.0 + vLocalPos.x * 16.0)), 6.0);
    albedo = vec3(0.32, 0.48, 0.56);
    metal = 0.25;
    rough = 0.06;
    // Inner filament glow transmits and refracts intensely through the crystal bullseyes!
    vec3 prismWarm = mix(vec3(0.95, 0.34, 0.06), vec3(1.65, 1.12, 0.46), clamp(uFilamentGlow, 0.0, 1.0));
    emissive = prismWarm * (uFilamentGlow * (0.14 + 0.68 * f + 0.32 * sparkle) + uBeamPower * 0.26);
    // Faint cold moon/lightning refraction when dormant (Shot 3!)
    emissive += vec3(0.08, 0.14, 0.24) * (0.18 + uLightning * 0.95) * f;
  } else if (mat == 7) {
    // Dark slate cottage roof shingles
    float sh = fract(vWorldPos.y * 3.0 + vWorldPos.x * 0.8);
    albedo = mix(vec3(0.05, 0.06, 0.08), vec3(0.11, 0.13, 0.16), sh);
    rough = 0.32;
  } else if (mat == 8) {
    // Emissive tower slit windows (vUv.x encodes window index 0..3!)
    int wIdx = int(clamp(floor(vUv.x * 3.0 + 0.5), 0.0, 3.0));
    float lit = uWinLit[0];
    if (wIdx == 1) lit = uWinLit[1];
    else if (wIdx == 2) lit = uWinLit[2];
    else if (wIdx == 3) lit = uWinLit[3];
    albedo = vec3(0.03, 0.04, 0.06);
    rough = 0.12;
    // Rich warm amber oil-lamp flicker shining through dark rainy panes
    emissive = vec3(2.6, 1.25, 0.28) * lit * 2.4;
  } else if (mat == 9) {
    // Hero incandescent filament coil inside Fresnel lens — hot orange-amber blackbody!
    float ndv = max(dot(N, V), 0.0);
    float coreHot = pow(ndv, 1.8);
    float g = max(uFilamentGlow, 0.0);
    vec3 coldCoil = vec3(0.08, 0.07, 0.06);
    vec3 ember = vec3(2.4, 0.42, 0.05);
    vec3 hotWhiteGold = vec3(5.8, 3.9, 1.55);
    albedo = coldCoil;
    rough = 0.22;
    metal = 0.7;
    emissive = mix(ember * (0.35 + 1.2 * g), hotWhiteGold, smoothstep(0.65, 1.15, g) * (0.35 + 0.65 * coreHot));
    emissive *= smoothstep(0.01, 0.14, g);
  } else if (mat == 10) {
    // Ship weathered dark steel hull
    float rust = fbm2(vLocalPos.zy * 0.45 + vLocalPos.x * 0.3);
    albedo = mix(vec3(0.055, 0.068, 0.088), vec3(0.14, 0.07, 0.05), smoothstep(0.6, 0.9, rust) * 0.6);
    rough = 0.36;
    metal = 0.45;
  } else if (mat == 11) {
    // Ship superstructure pale-grey wet steel
    albedo = vec3(0.32, 0.35, 0.39);
    rough = 0.38;
    metal = 0.18;
  } else if (mat == 12) {
    // Ship warm porthole / wheelhouse windows
    albedo = vec3(0.08, 0.08, 0.10);
    emissive = vec3(2.4, 1.55, 0.68) * uShipDeckLight;
  } else if (mat == 13) {
    // Ship hero Aldis answering signal lamp!
    albedo = vec3(0.25, 0.22, 0.18);
    emissive = vec3(12.5, 9.8, 5.8) * (0.04 + uShipSignal * 1.4);
  } else if (mat == 14) {
    // Cottage window
    albedo = vec3(0.05, 0.06, 0.08);
    emissive = vec3(1.8, 0.95, 0.32) * uCottageGlow;
  } else if (mat == 15) {
    // Navigation lights (port red / starboard green)
    albedo = vec3(0.1);
    emissive = vUv.x < 0.5 ? vec3(2.6, 0.22, 0.12) : vec3(0.18, 2.2, 0.45);
  } else if (mat == 16) {
    // Lighthouse plinth concrete / gallery deck stone
    float g = fbm2(vWorldPos.xz * 0.8 + vWorldPos.y * 0.5);
    albedo = mix(vec3(0.12, 0.13, 0.145), vec3(0.22, 0.23, 0.24), g);
    rough = 0.48;
  }

  // --- PBR Lighting Accumulation ---
  // 1. Storm sky hemisphere ambient (moody dark slate blue zenith / near-black ocean bounce)
  vec3 hemiCol = mix(vec3(0.004, 0.008, 0.014), vec3(0.024, 0.040, 0.068), N.y * 0.5 + 0.5);
  hemiCol *= (0.72 + 0.45 * calm);
  vec3 color = albedo * hemiCol * (1.0 - metal * 0.55);

  // Subtle moonlight directional key
  vec3 moonDir = normalize(vec3(-0.42, 0.34, -0.84));
  vec3 Hm = normalize(moonDir + V);
  float mDiff = max(dot(N, moonDir), 0.0);
  float mSpec = pow(max(dot(N, Hm), 0.0), mix(128.0, 14.0, rough));
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 moonF = F0 + (1.0 - F0) * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  color += (albedo * mDiff * (1.0 - metal) + moonF * mSpec * 1.1) * vec3(0.12, 0.19, 0.32) * (0.45 + 0.55 * calm);

  // 2. Storm lightning directional fill
  if (uLightning > 0.005) {
    vec3 Hl = normalize(uLightningDir + V);
    float lDiff = max(dot(N, uLightningDir), 0.0);
    float lSpec = pow(max(dot(N, Hl), 0.0), mix(128.0, 18.0, rough));
    color += (albedo * lDiff * (1.0 - metal) + moonF * lSpec * 1.4) * vec3(0.42, 0.56, 0.92) * uLightning * 0.85;
  }

  // 3. Local point light inside lantern room (warms brass struts, gear teeth, pedestal & glass mullions!)
  vec3 toCore = uLanternPos - vWorldPos;
  float coreDist = length(toCore);
  if (coreDist < 22.0 && (uFilamentGlow > 0.005 || uBeamPower > 0.005)) {
    vec3 lDir = toCore / max(coreDist, 1e-4);
    float att = 1.0 / (1.0 + coreDist * coreDist * 0.24);
    float pDiff = max(dot(N, lDir), 0.0);
    vec3 Hp = normalize(lDir + V);
    float pSpec = pow(max(dot(N, Hp), 0.0), mix(140.0, 16.0, rough));
    // Strong interior brass brilliance in Shot 6 without clipping brass struts to white!
    float localPower = (uFilamentGlow * 1.45 + uBeamPower * 2.2) * mix(1.0, 1.45, uInteriorMode);
    vec3 lampCol = mix(vec3(1.5, 0.48, 0.10), vec3(2.1, 1.45, 0.65), clamp(uFilamentGlow, 0.0, 1.0));
    color += (albedo * pDiff * (1.0 - metal * 0.4) + mix(vec3(0.06), albedo, metal) * pSpec * 2.4) * lampCol * att * localPower;
  }

  // 4. Lighthouse sweeping golden beam lighting the cliff rocks, cottage & distant ship hull!
  float bDist = 0.0;
  vec3 toLantern = vec3(0.0, 1.0, 0.0);
  float beam = beamFactorAt(vWorldPos, uLanternPos, uBeamDirA, uBeamDirB, uBeamPower, bDist, toLantern);
  if (beam > 0.001 && bDist > 4.5) {
    float bDiff = max(dot(N, toLantern), 0.0);
    vec3 Hb = normalize(toLantern + V);
    float bSpec = pow(max(dot(N, Hb), 0.0), mix(96.0, 14.0, rough));
    color += (albedo * bDiff + moonF * bSpec * 2.2) * vec3(2.2, 1.48, 0.58) * beam * 2.6;
  }

  // 5. Warm rim spillover on tower stone near the lit rising slit windows (Shot 5!)
  if (mat == 1 || mat == 16) {
    const float wHeights[4] = float[4](10.6, 15.2, 19.8, 24.4);
    float wa = 0.42;
    for (int i = 0; i < 4; i++) {
      if (uWinLit[i] > 0.01) {
        vec3 wp = vec3(sin(wa) * 4.1, wHeights[i], cos(wa) * 4.1);
        float wd = length(vWorldPos - wp);
        float wAtt = exp(-wd * 0.82) * uWinLit[i];
        color += albedo * vec3(2.6, 1.3, 0.35) * wAtt * 1.4;
      }
    }
  }

  // 6. Subtle lantern rim reflection on top edge of lighthouse tower below gallery
  if (mat == 1 && vWorldPos.y > 22.0 && uBeamPower > 0.01) {
    float rim = smoothstep(22.0, 28.4, vWorldPos.y);
    color += albedo * vec3(1.5, 0.95, 0.38) * rim * uBeamPower * 0.28;
  }

  // 7. Ship signal lamp bounce on bridge steel
  if (uShipSignal > 0.01 && (mat == 10 || mat == 11)) {
    vec3 ts = uShipLampPos - vWorldPos;
    float sd = length(ts);
    float sAtt = 1.0 / (1.0 + sd * sd * 0.05);
    color += albedo * max(dot(N, ts / max(sd, 1e-4)), 0.0) * vec3(2.0, 1.5, 0.8) * uShipSignal * sAtt * 2.2;
  }

  color += emissive;

  // Atmospheric distance fog
  vec3 fogCol = fogColorAt(normalize(vWorldPos - uCamPos), uTime, uLightning, uLightningDir, uStorm);
  float fogF = 1.0 - exp(-pow(dist * uFogDensity, 1.15));
  color = mix(color, fogCol, clamp(fogF, 0.0, 1.0) * (1.0 - uInteriorMode * 0.92));

  fragColor = vec4(color, 1.0);
}`;

  // Outer translucent rain-streaked lantern glass cylinder
  const GLASS_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec2 vUv;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uLightning;
uniform float uFilamentGlow;
uniform float uBeamPower;
uniform float uInteriorMode;

${COMMON_NOISE}

void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndv = abs(dot(N, V));
  float fresnel = pow(1.0 - ndv, 2.8);

  // Sliding deterministic rain beads streaming down curved outer panes!
  vec2 dropUv = vec2(vUv.x * 26.0, vUv.y * 5.2 + uTime * 2.2);
  float streak = smoothstep(0.76, 0.96, vnoise2(vec2(dropUv.x, dropUv.y * 0.45))) *
                 smoothstep(0.42, 0.82, vnoise2(vec2(dropUv.x * 2.1, dropUv.y + uTime * 0.8)));

  vec3 skyCol = vec3(0.14, 0.22, 0.34) + vec3(0.65, 0.84, 1.25) * uLightning * 1.1;
  vec3 warmCol = mix(vec3(1.1, 0.45, 0.12), vec3(2.4, 1.65, 0.72), clamp(uFilamentGlow, 0.0, 1.0)) * (uFilamentGlow * 0.4 + uBeamPower * 0.65);

  vec3 col = skyCol * (0.14 + 0.65 * fresnel + streak * 0.85) + warmCol * (0.22 + streak * 1.15);
  float alpha = clamp(0.12 + fresnel * 0.42 + streak * 0.32, 0.06, 0.72);
  // Keep inner view crystal clear in Shot 6 while rain beads visibly catch warm backlight on far panes!
  if (uInteriorMode > 0.5 && dot(vWorldNormal, V) > 0.0) {
    alpha *= 0.22;
  }
  fragColor = vec4(col * alpha, alpha);
}`;

  // Dedicated HALF-RES depth-aware volumetric raymarched beam scattering pass!
  const VOLUMETRIC_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uDepthTex;
uniform mat4 uInvViewProj;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uNear;
uniform float uFar;
uniform vec3 uLanternPos;
uniform vec3 uBeamDirA;
uniform vec3 uBeamDirB;
uniform float uBeamPower;
uniform float uFilamentGlow;
uniform vec3 uShipLampPos;
uniform vec3 uShipSignalDir;
uniform float uShipSignal;
uniform float uStorm;
uniform float uInteriorMode;

${COMMON_NOISE}

float linearizeDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
}

void main() {
  if (uBeamPower <= 0.005 && uShipSignal <= 0.005) {
    fragColor = vec4(0.0);
    return;
  }

  vec4 farH = uInvViewProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rayDir = normalize(farH.xyz / farH.w - uCamPos);

  float rawDepth = texture(uDepthTex, vUv).r;
  float sceneDist = linearizeDepth(rawDepth);
  // Convert view-Z to ray distance (approximate via dot with camera forward)
  vec4 nearH = uInvViewProj * vec4(0.0, 0.0, -1.0, 1.0);
  vec4 midH = uInvViewProj * vec4(0.0, 0.0, 1.0, 1.0);
  vec3 camFwd = normalize(midH.xyz / midH.w - nearH.xyz / nearH.w);
  float rayLimit = min(sceneDist / max(dot(rayDir, camFwd), 0.15), 420.0);

  vec3 accum = vec3(0.0);
  // Subtle ordered dither avoids grainy stippling while remaining 100% pure f(t)!
  float jitter = hashScreen(uvec2(gl_FragCoord.xy), uint(uTime * 24.0)) * 0.35 + 0.32;

  // 1. Twin Volumetric Lighthouse Fresnel Beams (silky smooth 48-step depth-aware searchlights!)
  if (uBeamPower > 0.005) {
    const int STEPS = 48;
    float maxT = min(rayLimit, 360.0);
    vec3 beamColor = mix(vec3(1.25, 0.60, 0.18), vec3(1.38, 0.98, 0.44), smoothstep(0.05, 0.45, uBeamPower));
    if (uInteriorMode > 0.5) beamColor = vec3(1.15, 0.52, 0.14);

    vec3 toL = normalize(uLanternPos - uCamPos);
    float haloPhase = pow(max(dot(rayDir, toL), 0.0), 14.0);

    for (int i = 0; i < STEPS; i++) {
      float fi0 = (float(i) + jitter) / float(STEPS);
      float tRay = maxT * (fi0 * fi0 * 0.55 + fi0 * 0.45);
      float dt = maxT * (2.0 * fi0 * 0.55 + 0.45) / float(STEPS);
      vec3 p = uCamPos + rayDir * tRay;

      vec3 rel = p - uLanternPos;
      float d = length(rel);
      if (d < 1.8 || d > 340.0) continue;
      vec3 pd = rel / d;

      float ca = max(dot(pd, uBeamDirA), 0.0);
      float cb = max(dot(pd, uBeamDirB), 0.0);
      float cMax = max(ca, cb);
      if (cMax < 0.925) continue;

      // Crisp focused searchlight shaft + tight fog sheath so surrounding night sky stays deep indigo!
      float cone = smoothstep(0.928, 0.996, cMax);
      float tight = pow(cMax, 64.0);
      float wide = pow(cMax, 28.0) * 0.24;

      vec3 windShift = vec3(uTime * 3.4, -uTime * 1.9, -uTime * 1.2);
      float fogN = fbm3(p * 0.036 + windShift * 0.10);
      float rainSheet = 0.78 + 0.22 * sin(p.x * 0.14 + p.z * 0.12 - uTime * 2.1 + fogN * 2.8);
      float density = (0.48 + 0.65 * fogN) * rainSheet * (0.65 + 0.45 * uStorm);

      float att = (1.0 / (1.0 + d * 0.016 + d * d * 0.00009)) * exp(-d * 0.0032);
      float mie = 0.78 + 0.45 * pow(max(dot(rayDir, ca > cb ? uBeamDirA : uBeamDirB), 0.0), 3.0);
      float camFade = smoothstep(8.0, 26.0, tRay);
      float outFade = smoothstep(2.0, 6.0, d);

      accum += beamColor * (tight * 1.15 + wide * cone) * density * att * mie * camFade * outFade * dt * 0.0135 * uBeamPower;
    }

    // Soft atmospheric mist corona right around the lantern glass dome
    float tClosest = clamp(dot(uLanternPos - uCamPos, rayDir), 0.0, rayLimit);
    float dClosest = length(uCamPos + rayDir * tClosest - uLanternPos);
    if (dClosest < 20.0 && tClosest > 1.5) {
      float corona = exp(-dClosest * 0.34) * (0.25 + 0.75 * haloPhase);
      accum += beamColor * corona * uBeamPower * (1.0 - uInteriorMode * 0.85) * 0.26;
    }
  }

  // 2. Answering ship signal lamp crisp halo & tight beam (Shots 9 & 10!)
  if (uShipSignal > 0.005) {
    float tClosest = clamp(dot(uShipLampPos - uCamPos, rayDir), 0.0, rayLimit);
    float dClosest = length(uCamPos + rayDir * tClosest - uShipLampPos);
    vec3 sigColor = vec3(1.65, 1.32, 0.74) * uShipSignal;
    if (dClosest < 18.0 && tClosest > 1.0) {
      float glow = exp(-dClosest * 0.62) * 0.52 + exp(-dClosest * 0.16) * 0.08;
      accum += sigColor * glow;
    }
    vec3 pNear = uCamPos + rayDir * tClosest;
    vec3 sRel = pNear - uShipLampPos;
    float sd = length(sRel);
    if (sd > 1.5 && sd < 65.0) {
      float sc = max(dot(sRel / sd, uShipSignalDir), 0.0);
      accum += sigColor * pow(sc, 48.0) * exp(-sd * 0.055) * 0.16;
    }
  }

  // Soft HDR rolloff so volumetric shafts NEVER whitewash the frame even looking straight near the beam!
  accum = accum / (1.0 + accum * 0.42);
  fragColor = vec4(accum, 1.0);
}`;

  // Instanced 3D deterministic storm rain streaks (world-wrapped around camera, lit by golden beams!)
  const RAIN_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner; // quad vertex: x in [-1,1], y in [0,1]
layout(location = 1) in vec4 aSeed;   // seedX, seedY, seedZ, speed

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uRainLevel;
uniform float uInteriorMode;
uniform vec3 uLanternPos;
uniform vec3 uBeamDirA;
uniform vec3 uBeamDirB;
uniform float uBeamPower;
uniform float uLightning;

out float vAlpha;
out vec3 vColor;
out float vAlong;

${COMMON_NOISE}

void main() {
  if (uRainLevel <= 0.02) {
    gl_Position = vec4(-2.0, -2.0, -2.0, 1.0);
    return;
  }

  // Wrap box centered on camera for dense parallax rain anywhere on the ocean or beside the tower!
  vec3 box = mix(vec3(54.0, 38.0, 54.0), vec3(18.0, 14.0, 18.0), uInteriorMode);
  vec3 windVel = vec3(6.8, -22.5, -3.4) * (0.82 + 0.36 * aSeed.w);
  vec3 p = fract(aSeed.xyz + (windVel * uTime - uCamPos) / box) - 0.5;
  vec3 wp = uCamPos + p * box;

  // Inside Shot 6 lantern room: push rain streaks strictly outside lantern glass radius!
  if (uInteriorMode > 0.5 && length(wp.xz - uLanternPos.xz) < 3.0) {
    vec2 outDir = normalize(wp.xz - uLanternPos.xz + vec2(0.01, 0.02));
    wp.xz = uLanternPos.xz + outDir * (3.1 + aSeed.x * 4.5);
  }

  vec3 streakDir = normalize(windVel);
  float streakLen = mix(1.1, 2.2, aSeed.w) * (0.7 + 0.35 * uRainLevel);
  float width = mix(0.0045, 0.011, aSeed.w);
  vec3 toCam = normalize(uCamPos - wp);
  vec3 side = normalize(cross(streakDir, toCam));
  vec3 finalPos = wp + streakDir * (aCorner.y - 0.5) * streakLen + side * aCorner.x * width;

  float camDist = length(wp - uCamPos);
  float distFade = smoothstep(1.4, 3.8, camDist) * (1.0 - smoothstep(16.0, 29.0, camDist));

  // Raindrops delicate cold slate in storm / molten gold where beam cuts through!
  float bd = 0.0;
  vec3 toL = vec3(0.0);
  float beam = beamFactorAt(wp, uLanternPos, uBeamDirA, uBeamDirB, uBeamPower, bd, toL);
  vec3 col = vec3(0.11, 0.16, 0.24) + vec3(0.45, 0.62, 0.96) * uLightning * 0.72;
  col += vec3(2.4, 1.65, 0.68) * beam * 3.4;
  if (uInteriorMode > 0.5) {
    float nearLantern = exp(-length(wp - uLanternPos) * 0.28);
    col += vec3(1.8, 0.98, 0.32) * nearLantern * (uBeamPower + 0.32);
  }

  vColor = col;
  vAlpha = distFade * uRainLevel * (0.075 + 0.11 * aSeed.w + clamp(beam * 0.36, 0.0, 0.38));
  vAlong = aCorner.y;
  gl_Position = uViewProj * vec4(finalPos, 1.0);
}`;

  const RAIN_FRAG = /* glsl */ `#version 300 es
precision highp float;
in float vAlpha;
in vec3 vColor;
in float vAlong;
out vec4 fragColor;
void main() {
  float endFade = sin(vAlong * 3.14159265);
  float a = vAlpha * endFade;
  fragColor = vec4(vColor * a, a);
}`;

  // Instanced deterministic particles: cliff spray plumes (0), sea mist (1), lantern dust motes (2), ship steam (3)
  const PARTICLE_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner; // [-1, 1] quad
layout(location = 1) in vec4 aData;   // seedA, seedB, seedC, type

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTime;
uniform float uStorm;
uniform float uLightning;
uniform vec3 uLanternPos;
uniform vec3 uBeamDirA;
uniform vec3 uBeamDirB;
uniform float uBeamPower;
uniform float uFilamentGlow;
uniform vec3 uShipPos;
uniform float uInteriorMode;

out vec2 vUv;
out float vAlpha;
out vec3 vColor;
flat out float vType;

${COMMON_NOISE}

void main() {
  vUv = aCorner * 0.5 + 0.5;
  vType = aData.w;
  vec3 wp = vec3(0.0);
  float size = 1.0;
  float alpha = 0.0;
  vec3 col = vec3(0.1);

  if (vType < 0.5) {
    // Type 0: Violent cliff-base surf spray plumes (pure cycle f(t)!)
    float period = mix(2.2, 4.0, aData.z);
    float age = fract(uTime / period + aData.x);
    float az = aData.y * 6.2831853;
    float r = 10.5 + aData.z * 6.5;
    // Bigger surges rhythmically every 3.0s bar & dramatic burst right after ignition (t=51.75s!)
    float beatSurge = 0.72 + 0.48 * pow(max(sin(uTime * 1.0471975 + aData.y * 1.2), 0.0), 3.0);
    float igSurge = 1.0 + 0.85 * exp(-pow((uTime - 51.75) * 1.4, 2.0));
    float rise = sin(age * 3.14159265);
    wp = vec3(
      sin(az) * (r + age * 4.2),
      -0.2 + age * (7.5 + aData.z * 9.5) * beatSurge * igSurge * uStorm - age * age * 5.2,
      cos(az) * (r + age * 4.2)
    );
    size = mix(2.8, 7.2, age) * (0.75 + 0.4 * uStorm);
    alpha = rise * (1.0 - age * 0.45) * 0.16 * (1.0 - uInteriorMode);
    col = vec3(0.045, 0.068, 0.102) + vec3(0.32, 0.46, 0.78) * uLightning * 0.48;
  } else if (vType < 1.5) {
    // Type 1: Drifting low sea mist hugging cliff and water
    float az = aData.x * 6.2831853 + uTime * 0.015;
    float r = 16.0 + aData.y * 52.0;
    float drift = sin(uTime * 0.22 + aData.z * 12.0) * 8.0;
    wp = vec3(sin(az) * r + drift, 2.5 + aData.z * 11.0, cos(az) * r);
    size = mix(14.0, 28.0, aData.y);
    alpha = 0.055 * (1.0 - uInteriorMode);
    col = vec3(0.06, 0.09, 0.14) + vec3(0.4, 0.56, 0.88) * uLightning * 0.4;
  } else if (vType < 2.5) {
    // Type 2: Warm glowing dust motes / heat sparks floating strictly inside lantern room (Shot 6!)
    float period = mix(3.2, 6.0, aData.z);
    float age = fract(uTime / period + aData.x);
    float az = aData.y * 6.2831853 + uTime * 0.35;
    float r = 0.22 + aData.z * 1.45;
    wp = uLanternPos + vec3(sin(az) * r, -1.0 + age * 2.4, cos(az) * r);
    size = mix(0.018, 0.048, aData.z);
    alpha = sin(age * 3.14159265) * uInteriorMode * (0.28 + 0.72 * clamp(uFilamentGlow, 0.0, 1.0));
    col = mix(vec3(0.8, 0.5, 0.25), vec3(3.2, 1.8, 0.55), clamp(uFilamentGlow, 0.0, 1.0));
  } else {
    // Type 3: Distant ship smokestack funnel steam drifting with wind
    float age = fract(uTime * 0.32 + aData.x);
    float yaw = 1.96;
    vec3 funnelLocal = vec3(0.0, 13.6, -6.7);
    vec3 funnelW = uShipPos + vec3(funnelLocal.z * sin(yaw), funnelLocal.y, funnelLocal.z * cos(yaw));
    wp = funnelW + vec3(age * 16.0, age * 6.5, -age * 8.0) + (aData.xyz - 0.5) * 2.2 * age;
    size = mix(1.4, 5.2, age);
    alpha = sin(age * 3.14159265) * 0.14 * (1.0 - uInteriorMode);
    col = vec3(0.05, 0.07, 0.10) + vec3(0.32, 0.44, 0.68) * uLightning * 0.4;
  }

  // All outdoor sprays & mist catch the sweeping golden lighthouse beam!
  if (vType < 1.5 || vType > 2.5) {
    float bd = 0.0;
    vec3 toL = vec3(0.0);
    float beam = beamFactorAt(wp, uLanternPos, uBeamDirA, uBeamDirB, uBeamPower, bd, toL);
    col += vec3(1.9, 1.32, 0.52) * beam * 2.2;
    // Slight warm glow near base of lit tower
    if (vType < 0.5 && uBeamPower > 0.05) {
      col += vec3(0.95, 0.62, 0.24) * uBeamPower * 0.16;
    }
  }

  vec3 cornerW = wp + (uCamRight * aCorner.x + uCamUp * aCorner.y) * size;
  vAlpha = alpha;
  vColor = col;
  gl_Position = uViewProj * vec4(cornerW, 1.0);
}`;

  const PARTICLE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
in float vAlpha;
in vec3 vColor;
flat in float vType;
out vec4 fragColor;

void main() {
  float d = length(vUv - 0.5) * 2.0;
  float soft = pow(max(1.0 - d, 0.0), vType > 1.5 && vType < 2.5 ? 2.0 : 1.75);
  float a = vAlpha * soft;
  fragColor = vec4(vColor * a, a);
}`;

  // Bright-pass combining Scene HDR + Half-res Volumetric Beam Buffer
  const BRIGHT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSceneTex;
uniform sampler2D uVolTex;
void main() {
  vec3 c = texture(uSceneTex, vUv).rgb + texture(uVolTex, vUv).rgb;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float thresh = 1.25;
  float knee = smoothstep(thresh, thresh + 1.45, lum);
  fragColor = vec4(min(c * knee, vec3(6.0)), 1.0);
}`;

  // Separable 9-tap Gaussian Blur
  const BLUR_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform vec2 uDir; // (1/w, 0) or (0, 1/h)
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += texture(uTex, vUv + uDir * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv - uDir * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv + uDir * 3.230769).rgb * 0.070270;
  sum += texture(uTex, vUv - uDir * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}`;

  // Final ACES Filmic Composite + Anamorphic Flare + Subtle Lens Rain + Grading + Grain!
  const COMPOSITE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;
uniform sampler2D uVolTex;
uniform sampler2D uBloom0;
uniform sampler2D uBloom1;
uniform sampler2D uBloom2;
uniform sampler2D uBloom3;
uniform float uTime;
uniform float uExposure;
uniform float uFade;
uniform float uStorm;
uniform float uInteriorMode;
uniform vec2 uResolution;
uniform vec2 uLanternUv;
uniform float uLanternVisible;
uniform float uBeamPower;
uniform vec2 uShipUv;
uniform float uShipVisible;
uniform float uShipSignal;

${COMMON_NOISE}

vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  float calm = clamp(1.0 - (uStorm - 0.65) * 2.0, 0.0, 1.0);

  // Subtle deterministic raindrop distortion along screen edges (off inside Shot 6!)
  vec2 cUv = uv - 0.5;
  float edgeDist = length(cUv);
  if (uInteriorMode < 0.5) {
    vec2 dropGrid = uv * vec2(18.0, 10.0) + vec2(0.0, uTime * 0.65);
    float drop = smoothstep(0.84, 0.96, vnoise2(dropGrid)) * smoothstep(0.28, 0.72, edgeDist);
    uv += (vec2(vnoise2(dropGrid + 1.3), vnoise2(dropGrid + 4.7)) - 0.5) * drop * 0.008 * uStorm;
  }

  vec3 hdr = texture(uSceneTex, uv).rgb + texture(uVolTex, uv).rgb;
  vec3 bloom = texture(uBloom0, uv).rgb * 0.36
             + texture(uBloom1, uv).rgb * 0.28
             + texture(uBloom2, uv).rgb * 0.20
             + texture(uBloom3, uv).rgb * 0.16;
  hdr += bloom * 0.42;

  // Classic cinema golden horizontal anamorphic lens flare from blazing lantern & ship beacon!
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  if (uLanternVisible > 0.01 && uBeamPower > 0.05 && uInteriorMode < 0.5) {
    vec2 d = (vUv - uLanternUv) * vec2(aspect, 1.0);
    float streak = exp(-abs(d.y) * 72.0) * exp(-abs(d.x) * 3.0);
    float softStreak = exp(-abs(d.y) * 24.0) * exp(-abs(d.x) * 1.8) * 0.20;
    hdr += vec3(1.15, 0.72, 0.28) * (streak + softStreak) * uLanternVisible * uBeamPower * 0.32;
  }
  if (uShipVisible > 0.01 && uShipSignal > 0.05) {
    vec2 d = (vUv - uShipUv) * vec2(aspect, 1.0);
    float streak = exp(-abs(d.y) * 86.0) * exp(-abs(d.x) * 4.2);
    hdr += vec3(1.45, 1.15, 0.65) * streak * uShipVisible * uShipSignal * 0.38;
  }

  // Exposure & ACES Filmic Tonemap
  vec3 col = acesFilm(hdr * uExposure);

  // Subtle theatrical color grading (deep slate-blue shadows vs. warm amber highlights)
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 shadowTint = mix(vec3(0.90, 0.96, 1.08), vec3(0.92, 0.99, 1.12), calm);
  vec3 highTint = vec3(1.07, 1.01, 0.92);
  col *= mix(shadowTint, highTint, smoothstep(0.14, 0.82, lum));

  // Subtle edge vignette
  float vig = 1.0 - smoothstep(0.46, 1.04, edgeDist * 1.14);
  col *= mix(0.56, 1.0, vig);

  // Crisp integer PCG film grain (ZERO vertical stripe aliasing, 100% pure f(t)!)
  uint frameIdx = uint(max(uTime, 0.0) * 24.0);
  float grain = (hashScreen(uvec2(gl_FragCoord.xy), frameIdx) - 0.5) * 0.014;
  col = clamp(col + grain * (0.35 + 0.65 * (1.0 - lum)), 0.0, 1.0);

  // Master fade in/out
  col *= uFade;

  // sRGB encoding
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}`;

  root.LH = root.LH || {};
  root.LH.Shaders = {
    FULLSCREEN_VERT,
    SKY_FRAG,
    OCEAN_VERT,
    OCEAN_FRAG,
    SOLID_VERT,
    SOLID_FRAG,
    GLASS_FRAG,
    VOLUMETRIC_FRAG,
    RAIN_VERT,
    RAIN_FRAG,
    PARTICLE_VERT,
    PARTICLE_FRAG,
    BRIGHT_FRAG,
    BLUR_FRAG,
    COMPOSITE_FRAG
  };
})(window);
