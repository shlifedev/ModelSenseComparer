// All WebGL2 GLSL 300 es shaders for the multi-pass cinematic lighthouse renderer.
// Pure functions of uniform time uTime — zero stateful temporal accumulation.
const Shaders = (() => {
  const HEADER = `#version 300 es
precision highp float;
precision highp int;
`;

  // Shared procedural noise, blackbody ramp, and analytical storm/beam lighting functions
  const COMMON_GLSL = `
const vec3 BEAM_ORIGIN = vec3(0.0, 37.5, 0.0);

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise2(p);
    p = rot * p * 2.03 + vec2(13.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise3(p);
    p = p * 2.07 + vec3(11.3, 5.7, 17.9);
    a *= 0.48;
  }
  return v;
}

// Physically inspired filament/beam blackbody color from heat [0..1]
vec3 beamTint(float heat) {
  vec3 cCold = vec3(0.85, 0.16, 0.03);
  vec3 cWarm = vec3(1.00, 0.52, 0.14);
  vec3 cGold = vec3(1.00, 0.80, 0.46);
  vec3 cHot  = vec3(1.00, 0.94, 0.78);
  vec3 c = mix(cCold, cWarm, smoothstep(0.0, 0.42, heat));
  c = mix(c, cGold, smoothstep(0.38, 0.80, heat));
  c = mix(c, cHot,  smoothstep(0.78, 1.00, heat));
  return c;
}

// Evaluate sweeping twin-cone Fresnel lighthouse beam intensity & direction at world position P
// Returns vec4(dirToOrigin.xyz, intensity)
vec4 evalLighthouseBeam(vec3 worldPos, vec3 beamDir, float beamPower) {
  if (beamPower <= 0.001) return vec4(0.0, 1.0, 0.0, 0.0);
  vec3 fromOrigin = worldPos - BEAM_ORIGIN;
  float dist = length(fromOrigin);
  if (dist < 1.35) return vec4(0.0, 1.0, 0.0, 0.0);
  vec3 dir = fromOrigin / dist;

  // Twin opposing beams (+beamDir and -beamDir, both pitched slightly downward)
  vec3 b1 = normalize(beamDir);
  vec3 b2 = normalize(vec3(-beamDir.x, beamDir.y, -beamDir.z));

  float d1 = max(0.0, dot(dir, b1));
  float d2 = max(0.0, dot(dir, b2));
  float dMax = max(d1, d2);

  // Crisp intense bullseye core + wider atmospheric misty skirt
  float core = pow(smoothstep(0.955, 0.9985, dMax), 2.4);
  float skirt = pow(smoothstep(0.84, 0.992, dMax), 2.8) * 0.36;
  // Subtle ambient lantern spill near the tower
  float nearSpill = exp(-dist * 0.045) * 0.24 * smoothstep(-0.85, 0.1, dir.y);

  // Realistic distance falloff calibrated to reach the distant ship (~170m) vibrantly
  float atten = 1.0 / (1.0 + dist * 0.0052 + dist * dist * 0.000018);

  // Soft cliff occlusion shadow wedge when beam grazes very low behind the headland
  float cliffShadow = 1.0;
  float rHoriz = length(worldPos.xz);
  if (rHoriz > 20.0 && worldPos.y < 6.0) {
    float slope = (BEAM_ORIGIN.y - worldPos.y) / max(1.0, rHoriz);
    cliffShadow = smoothstep(0.42, 0.14, slope) * 0.45 + 0.55;
  }

  float intensity = beamPower * ((core * 4.2 + skirt) * atten * cliffShadow + nearSpill);
  return vec4(-dir, intensity);
}

// Compute storm horizon fog color responding to lightning, beam glow, and late-act clearing
vec3 evalFogColor(vec3 rayDir, float lightning, vec3 boltDir, float beamPower, float t) {
  float clearing = smoothstep(74.0, 89.5, t);
  vec3 baseLow  = mix(vec3(0.014, 0.028, 0.044), vec3(0.024, 0.044, 0.068), clearing);
  vec3 baseHigh = mix(vec3(0.007, 0.015, 0.028), vec3(0.014, 0.028, 0.050), clearing);
  vec3 col = mix(baseLow, baseHigh, smoothstep(-0.05, 0.45, rayDir.y));

  // Lightning illuminates distant storm clouds near the bolt without washing out the whole night!
  float boltAlign = pow(max(0.0, dot(normalize(rayDir), normalize(boltDir))), 4.0);
  col += vec3(0.14, 0.24, 0.42) * lightning * (0.14 + 0.72 * boltAlign);

  // Subtle warm atmospheric haze lift once lighthouse awakens
  col += vec3(0.026, 0.015, 0.005) * beamPower * smoothstep(0.45, -0.05, rayDir.y);
  return col;
}
`;

  // =========================================================================
  // PASS 0: FULLSCREEN QUAD VERTEX SHADER (shared by sky, volumetric, bloom, post)
  // =========================================================================
  const FULLSCREEN_VS = `${HEADER}
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.9999, 1.0);
}
`;

  // =========================================================================
  // PASS 1: STORM SKY, ROLLING CLOUD DECK, MOONLIT BREAK & JAGGED LIGHTNING BOLT
  // =========================================================================
  const SKY_FS = `${HEADER}
${COMMON_GLSL}

in vec2 vUv;
out vec4 fragColor;

uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uLightning;
uniform float uBoltIntensity;
uniform vec3 uBoltDir;
uniform float uBoltSeed;
uniform float uBeamPower;
uniform vec3 uBeamDir;
uniform float uFilamentHeat;

void main() {
  vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec4 worldH = uInvViewProj * ndc;
  vec3 rd = normalize(worldH.xyz / worldH.w - uCamPos);

  float clearing = smoothstep(72.0, 89.5, uTime);

  // Deep brooding storm sky gradient
  vec3 zenith  = mix(vec3(0.008, 0.016, 0.032), vec3(0.018, 0.034, 0.064), clearing);
  vec3 midSky  = mix(vec3(0.022, 0.042, 0.068), vec3(0.036, 0.066, 0.102), clearing);
  vec3 horizon = mix(vec3(0.036, 0.062, 0.088), vec3(0.054, 0.088, 0.122), clearing);

  float el = clamp(rd.y, 0.0, 1.0);
  vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.22, el));
  col = mix(col, zenith, smoothstep(0.18, 0.72, el));

  // Projected multi-layer wind-driven storm clouds (only above horizon)
  if (rd.y > -0.02) {
    float h = max(0.045, rd.y + 0.03);
    vec2 cloudUv = rd.xz / h * 0.42;
    vec2 wind = vec2(-0.045, -0.028) * uTime;

    float c1 = fbm2(cloudUv * 1.15 + wind);
    float c2 = fbm2(cloudUv * 2.45 + wind * 1.65 + vec2(4.3, 1.9));
    float density = smoothstep(0.30 + clearing * 0.16, 0.82, c1 * 0.68 + c2 * 0.32);

    // Subtle moon glow peeking behind thinning clouds in final act (Shot 10)
    vec3 moonDir = normalize(vec3(0.32, 0.34, 0.88));
    float moonDot = max(0.0, dot(rd, moonDir));
    float moonHalo = pow(moonDot, 12.0) * 0.35 + pow(moonDot, 160.0) * 1.25;
    col += vec3(0.55, 0.74, 0.96) * moonHalo * clearing * (1.0 - density * 0.72);

    // Cloud underside shading
    vec3 cloudDark = mix(vec3(0.012, 0.022, 0.036), vec3(0.022, 0.038, 0.060), clearing);
    vec3 cloudRim  = mix(vec3(0.045, 0.075, 0.105), vec3(0.09, 0.14, 0.20), clearing);
    float edgeLight = smoothstep(0.42, 0.85, c2) * (1.0 - density * 0.45);
    vec3 cloudCol = mix(cloudDark, cloudRim, edgeLight);

    // Lightning internal cloud-scattering burst!
    vec3 bDir = normalize(uBoltDir);
    float boltCos = max(0.0, dot(rd, bDir));
    float cloudFlash = pow(boltCos, 3.0) * 1.45 + pow(boltCos, 16.0) * 1.65 + 0.25;
    cloudCol += vec3(0.52, 0.76, 1.0) * uLightning * cloudFlash * (0.4 + 0.8 * c2);

    // Warm golden lighthouse beam brushing low cloud decks!
    if (uBeamPower > 0.01) {
      vec3 b1 = normalize(vec3(uBeamDir.x, 0.06, uBeamDir.z));
      vec3 b2 = normalize(vec3(-uBeamDir.x, 0.06, -uBeamDir.z));
      float bAlign = max(max(0.0, dot(rd, b1)), max(0.0, dot(rd, b2)));
      float beamCloud = pow(bAlign, 9.0) * smoothstep(0.45, 0.03, rd.y) * smoothstep(-0.02, 0.08, rd.y);
      cloudCol += beamTint(uFilamentHeat) * uBeamPower * beamCloud * 0.32 * (0.4 + 0.6 * density);
    }

    float horizonFade = smoothstep(-0.01, 0.12, rd.y);
    col = mix(col, cloudCol, density * horizonFade * 0.92);
  }

  // Procedural jagged branching lightning bolt in sky
  if (uBoltIntensity > 0.015 && rd.y > -0.02) {
    vec3 bDir = normalize(uBoltDir);
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 right = normalize(cross(up, bDir));
    float dx = dot(rd, right);
    float dy = rd.y;
    float inFront = smoothstep(0.35, 0.75, dot(rd, bDir));
    if (inFront > 0.001 && dy > 0.0 && dy < 0.48) {
      // Jagged stepped horizontal offset along bolt height
      float j1 = (vnoise2(vec2(dy * 22.0, uBoltSeed * 7.3)) - 0.5) * 0.075;
      float j2 = (vnoise2(vec2(dy * 64.0, uBoltSeed * 19.1)) - 0.5) * 0.024;
      float trunkX = j1 + j2;
      float distTrunk = abs(dx - trunkX);
      float boltCore = exp(-distTrunk * 340.0) * 3.8 + exp(-distTrunk * 62.0) * 0.65;

      // Secondary jagged fork splitting around mid-height
      float forkMask = smoothstep(0.30, 0.27, dy) * smoothstep(0.04, 0.14, dy);
      float forkSign = (fract(uBoltSeed * 3.17) > 0.5) ? 1.0 : -1.0;
      float forkX = trunkX + forkSign * (0.30 - dy) * 0.42 + (vnoise2(vec2(dy * 48.0, uBoltSeed * 11.7)) - 0.5) * 0.028;
      float distFork = abs(dx - forkX);
      float forkGlow = (exp(-distFork * 380.0) * 1.9 + exp(-distFork * 75.0) * 0.30) * forkMask;

      float vertFade = smoothstep(0.46, 0.34, dy) * smoothstep(0.0, 0.04, dy);
      vec3 boltCol = vec3(0.76, 0.90, 1.0) * (boltCore + forkGlow) * uBoltIntensity * inFront * vertFade;
      col += boltCol;
    }
  }

  // Horizon storm mist veil
  vec3 fogCol = evalFogColor(rd, uLightning, uBoltDir, uBeamPower, uTime);
  col = mix(col, fogCol, smoothstep(0.14, -0.02, rd.y));

  fragColor = vec4(col, 1.0);
}
`;

  // =========================================================================
  // PASS 2: LIVING GERSTNER OCEAN VERTEX & FRAGMENT SHADERS
  // =========================================================================
  const OCEAN_VS = `${HEADER}
${OceanModel.glslWaveChunk()}

layout(location = 0) in vec2 aPolarXZ;

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uStormScale;

out vec3 vWorldPos;
out vec3 vBaseNormal;
out float vCrest;
out float vWaveH;

void main() {
  // Center polar ocean grid smoothly on camera XZ (zero snapping pops, 100% pure function of t!)
  vec2 xz = uCamPos.xz + aPolarXZ;

  vec3 pos = vec3(xz.x, 0.0, xz.y);
  vec3 tangX = vec3(1.0, 0.0, 0.0);
  vec3 tangZ = vec3(0.0, 0.0, 1.0);
  float jacobian = 1.0;

  for (int i = 0; i < NUM_WAVES; i++) {
    vec2 d = WAVE_DIR_AMP_K[i].xy;
    float amp = WAVE_DIR_AMP_K[i].z * uStormScale;
    float k = WAVE_DIR_AMP_K[i].w;
    float omega = WAVE_OM_ST_PH[i].x;
    float steep = WAVE_OM_ST_PH[i].y;
    float phase = WAVE_OM_ST_PH[i].z;

    float theta = k * dot(d, xz) - omega * uTime + phase;
    float c = cos(theta);
    float s = sin(theta);
    float q = steep / (k * amp * float(NUM_WAVES) + 0.0001);
    float qa = q * amp;

    pos.x += qa * d.x * c;
    pos.z += qa * d.y * c;
    pos.y += amp * s;

    float wa = k * amp;
    tangX += vec3(-q * d.x * d.x * wa * s, d.x * wa * c, -q * d.x * d.y * wa * s);
    tangZ += vec3(-q * d.x * d.y * wa * s, d.y * wa * c, -q * d.y * d.y * wa * s);
    jacobian -= q * wa * s;
  }

  vWorldPos = pos;
  vBaseNormal = normalize(cross(tangZ, tangX));
  vCrest = clamp(1.0 - jacobian, 0.0, 1.5);
  vWaveH = pos.y;

  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

  const OCEAN_FS = `${HEADER}
${COMMON_GLSL}
${OceanModel.glslWaveChunk()}

in vec3 vWorldPos;
in vec3 vBaseNormal;
in float vCrest;
in float vWaveH;

out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uStormScale;
uniform float uLightning;
uniform vec3 uBoltDir;
uniform float uBeamPower;
uniform vec3 uBeamDir;
uniform float uFilamentHeat;
uniform float uFogDensity;
uniform vec3 uShipPos;
uniform vec3 uShipLampPos;
uniform float uShipSignal;
uniform float uShipCabin;

// Multi-octave capillary micro-ripple normal perturbation (pure function of world XZ and uTime)
vec3 perturbWaterNormal(vec3 baseN, vec2 xz, float dist) {
  float detailFade = 1.0 / (1.0 + dist * 0.011);
  vec2 p1 = xz * 0.42 + vec2(0.75, 0.55) * uTime;
  vec2 p2 = xz * 1.15 + vec2(-0.62, 0.94) * uTime;
  vec2 p3 = xz * 2.85 + vec2(1.18, 0.82) * uTime;
  float eps = 0.08;

  float h0 = fbm2(p1) * 0.55 + vnoise2(p2) * 0.30 + vnoise2(p3) * 0.15;
  float hx = fbm2(p1 + vec2(eps, 0.0)) * 0.55 + vnoise2(p2 + vec2(eps * 2.5, 0.0)) * 0.30 + vnoise2(p3 + vec2(eps * 5.0, 0.0)) * 0.15;
  float hz = fbm2(p1 + vec2(0.0, eps)) * 0.55 + vnoise2(p2 + vec2(0.0, eps * 2.5)) * 0.30 + vnoise2(p3 + vec2(0.0, eps * 5.0)) * 0.15;

  vec3 micro = vec3((h0 - hx) * 2.8, 1.0, (h0 - hz) * 2.8);
  return normalize(mix(baseN, normalize(baseN + vec3(micro.x, 0.0, micro.z) * 0.48), detailFade));
}

void main() {
  vec3 toCam = uCamPos - vWorldPos;
  float dist = length(toCam);
  vec3 V = toCam / max(dist, 0.001);

  vec3 N = perturbWaterNormal(normalize(vBaseNormal), vWorldPos.xz, dist);
  if (dot(N, V) < 0.0) N = normalize(N - V * dot(N, V) * 1.02);

  float NdotV = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);

  // 1. Living Storm Foam Mask: wave-crest whitecaps + wind-blown streaks + headland/reef surf collars + ship wake!
  float fNoise1 = fbm2(vWorldPos.xz * 0.22 + vec2(0.9, 0.6) * uTime);
  float fNoise2 = fbm2(vWorldPos.xz * 0.78 - vec2(1.4, 0.85) * uTime);
  // Elongated wind foam streaks aligned with gale direction
  vec2 streakUv = vec2(dot(vWorldPos.xz, vec2(0.82, 0.57)) * 0.09, dot(vWorldPos.xz, vec2(-0.57, 0.82)) * 0.48);
  float windStreaks = smoothstep(0.56, 0.84, fbm2(streakUv + vec2(0.45 * uTime, 0.0))) * smoothstep(-0.3, 1.4, vWaveH) * 0.42;

  float crestFoam = smoothstep(0.28, 0.82, vCrest * 0.72 + vWaveH * 0.18 + (fNoise1 - 0.35) * 0.65)
                  * smoothstep(0.32, 0.72, fNoise2);

  // Headland & reef rock collision surf foam rings
  float shoreFoam = 0.0;
  for (int i = 0; i < NUM_ROCKS; i++) {
    vec4 rk = ROCK_CIRCLES[i];
    float dRock = length(vWorldPos.xz - rk.xy) - rk.z * 0.94;
    if (dRock < 12.0 && dRock > -4.0) {
      float waveSurge = sin(dRock * 0.75 - uTime * 2.8 + fNoise1 * 4.5) * 0.5 + 0.5;
      float ring = exp(-max(0.0, dRock) * 0.26) * smoothstep(-3.5, 0.8, dRock);
      shoreFoam = max(shoreFoam, ring * (0.48 + 0.52 * waveSurge) * (0.55 + 0.65 * fNoise2));
    }
  }

  // Ship hull splash & bow foam wake collar
  float dShip = length(vWorldPos.xz - uShipPos.xz);
  float shipFoam = exp(-max(0.0, dShip - 8.5) * 0.14) * smoothstep(28.0, 6.0, dShip) * (0.45 + 0.55 * fNoise2) * 0.75;

  float foam = clamp(crestFoam * 0.88 + windStreaks + shoreFoam * 1.15 + shipFoam, 0.0, 1.0);

  // 2. Deep Brooding Obsidian-Teal Night Sea Base & Subsurface Scatter
  float clearing = smoothstep(74.0, 89.5, uTime);
  vec3 deepWater = mix(vec3(0.002, 0.009, 0.017), vec3(0.004, 0.014, 0.026), clearing);
  vec3 sssTint   = vec3(0.010, 0.075, 0.095);

  // Sleek dark storm-sky Fresnel reflection (never milky!)
  vec3 R = reflect(-V, N);
  vec3 skyRefl = evalFogColor(vec3(R.x, max(0.01, R.y), R.z), uLightning, uBoltDir, uBeamPower, uTime) * 0.92;
  // Subtle moon reflection shimmer in Shot 10
  vec3 moonDir = normalize(vec3(0.32, 0.34, 0.88));
  float moonSpec = pow(max(0.0, dot(R, moonDir)), 72.0) * clearing * 1.10;
  skyRefl += vec3(0.52, 0.74, 1.0) * moonSpec;

  vec3 col = mix(deepWater, skyRefl, fresnel * 0.82);

  // Subsurface sea-green translucency through backlit wave crests
  float sssFactor = pow(clamp(vWaveH * 0.32 + 0.30, 0.0, 1.0), 2.2) * (1.0 - NdotV * 0.65);
  col += sssTint * sssFactor * (0.20 + 0.65 * uLightning);

  // 3. Lightning Specular Flash across dark turbulent wave facets
  if (uLightning > 0.005) {
    vec3 L = normalize(uBoltDir);
    vec3 H = normalize(L + V);
    float diff = max(0.0, dot(N, L));
    float spec = pow(max(0.0, dot(N, H)), 64.0);
    col += vec3(0.50, 0.74, 1.0) * uLightning * (diff * 0.09 + spec * 1.15);
  }

  // 4. HERO SWEEPING LIGHTHOUSE BEAM ACROSS WAVE FACES & FOAM!
  vec4 beam = evalLighthouseBeam(vWorldPos, uBeamDir, uBeamPower);
  if (beam.w > 0.0005) {
    vec3 L = beam.xyz;
    vec3 H = normalize(L + V);
    float NdotL = max(0.0, dot(N, L));
    float broadSpec = pow(max(0.0, dot(N, H)), 26.0) * 1.35;
    float sharpSpec = pow(max(0.0, dot(N, H)), 140.0) * 4.50;
    vec3 bColor = beamTint(uFilamentHeat) * vec3(1.0, 0.88, 0.68);
    col += bColor * beam.w * (NdotL * 0.28 + broadSpec + sharpSpec + sssFactor * 0.18);
  }

  // 5. Ship Aldis Signal Lamp & Bridge Warm Reflection on Dark Waves!
  vec3 toLamp = uShipLampPos - vWorldPos;
  float lampDist = length(toLamp);
  if (lampDist < 190.0 && (uShipSignal > 0.005 || uShipCabin > 0.12)) {
    vec3 L = toLamp / max(lampDist, 0.001);
    vec3 H = normalize(L + V);
    float att = 1.0 / (1.0 + lampDist * 0.038 + lampDist * lampDist * 0.0012);
    float spec = pow(max(0.0, dot(N, H)), 48.0) * 3.6 + pow(max(0.0, dot(N, H)), 12.0) * 0.45;
    col += vec3(1.0, 0.88, 0.58) * uShipSignal * att * (spec * 6.5 + max(0.0, dot(N, L)) * 0.35);
    col += vec3(1.0, 0.58, 0.20) * uShipCabin * att * spec * 0.65;
  }

  // 6. Crisp Frothy Foam Albedo & Dynamic Storm/Beam Lighting
  if (foam > 0.01) {
    vec3 foamAmbient = vec3(0.048, 0.082, 0.112) * (0.85 + 0.35 * clearing) + vec3(0.32, 0.50, 0.72) * uLightning * 0.52;
    vec3 foamCol = foamAmbient;
    if (beam.w > 0.0005) {
      foamCol += beamTint(uFilamentHeat) * beam.w * (0.72 + 0.65 * max(0.0, dot(N, beam.xyz)));
    }
    if (lampDist < 95.0) {
      float att = 1.0 / (1.0 + lampDist * lampDist * 0.0035);
      foamCol += vec3(1.0, 0.88, 0.58) * uShipSignal * att * 2.5;
    }
    col = mix(col, foamCol, foam * 0.86);
  }

  // 7. Exponential Storm Mist Distance Fog
  vec3 rd = -V;
  float fogAmt = 1.0 - exp(-dist * uFogDensity * (1.0 + 0.28 * exp(-max(0.0, vWorldPos.y) * 0.12)));
  vec3 fogCol = evalFogColor(rd, uLightning, uBoltDir, uBeamPower, uTime);
  col = mix(col, fogCol, clamp(fogAmt, 0.0, 0.985));

  fragColor = vec4(col, 1.0);
}
`;

  // =========================================================================
  // PASS 3: PROCEDURAL PBR STORM WORLD SHADER (Headland, Lighthouse, Gears, Switch, Fresnel, Ship)
  // =========================================================================
  const WORLD_VS = `${HEADER}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec2 aUv;
layout(location = 3) in float aMatId;
layout(location = 4) in float aExtra;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec2 vUv;
out float vMatId;
out float vExtra;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  vNormal = normalize(uNormalMat * aNorm);
  vUv = aUv;
  vMatId = aMatId;
  vExtra = aExtra;
  gl_Position = uViewProj * wp;
}
`;

  const WORLD_FS = `${HEADER}
${COMMON_GLSL}

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNormal;
in vec2 vUv;
in float vMatId;
in float vExtra;

out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uLightning;
uniform vec3 uBoltDir;
uniform float uBeamPower;
uniform vec3 uBeamDir;
uniform float uFilamentHeat;
uniform float uFogDensity;
uniform vec4 uStairWins;
uniform float uKeeperLamp;
uniform float uSparkPulse;
uniform vec3 uShipLampPos;
uniform float uShipSignal;
uniform float uShipCabin;

vec3 shadeBlinnPBR(vec3 N, vec3 V, vec3 L, vec3 lightCol, vec3 albedo, float metallic, float roughness) {
  float NdotL = max(0.0, dot(N, L));
  if (NdotL <= 0.0) return vec3(0.0);
  vec3 H = normalize(L + V);
  float NdotH = max(0.0, dot(N, H));
  float specPow = mix(140.0, 8.0, roughness * roughness);
  float specNorm = (specPow + 8.0) / 25.1327;
  vec3 F0 = mix(vec3(0.04), albedo, metallic);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - clamp(dot(H, V), 0.0, 1.0), 5.0);
  vec3 spec = F * pow(NdotH, specPow) * specNorm * 0.22;
  vec3 diff = albedo * (1.0 - metallic) * 0.3183;
  return (diff + spec) * lightCol * NdotL;
}

void main() {
  vec3 toCam = uCamPos - vWorldPos;
  float dist = length(toCam);
  vec3 V = toCam / max(dist, 0.001);
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;

  int mat = int(floor(vMatId + 0.5));

  vec3 albedo = vec3(0.2);
  float metallic = 0.0;
  float roughness = 0.55;
  vec3 emissive = vec3(0.0);

  // Micro surface grain from 3D world/local coords
  float nFine = fbm3(vWorldPos * 1.45);
  float nMed  = fbm3(vWorldPos * 0.32);

  if (mat == 0) {
    // Wet volcanic basalt cliff rock
    float strata = sin(vWorldPos.y * 2.2 + nMed * 3.5) * 0.5 + 0.5;
    albedo = mix(vec3(0.045, 0.052, 0.062), vec3(0.095, 0.102, 0.112), nFine * 0.7 + strata * 0.3);
    // Wet tide-line sheen near ocean level
    float wetness = smoothstep(8.5, 0.5, vWorldPos.y);
    albedo *= mix(1.0, 0.55, wetness);
    roughness = mix(0.42, 0.18, wetness) + nFine * 0.12;
  } else if (mat == 1) {
    // Classic weathered lighthouse masonry tower (off-white stone + deep faded crimson maritime bands + rain grime)
    float yNorm = clamp((vWorldPos.y - 12.0) / 21.0, 0.0, 1.0);
    // Horizontal stone block mortar relief
    float brickRow = floor(vWorldPos.y * 2.4);
    float ang = atan(vWorldPos.x, vWorldPos.z);
    float brickU = fract(ang * 3.8 + mod(brickRow, 2.0) * 0.5);
    float brickV = fract(vWorldPos.y * 2.4);
    float mortar = smoothstep(0.0, 0.08, brickU) * smoothstep(0.0, 0.08, brickV);

    // Classic red maritime band across middle third (y = 18..25.5m)
    float bandMask = smoothstep(17.7, 18.2, vWorldPos.y) * smoothstep(26.1, 25.6, vWorldPos.y);
    vec3 stoneWhite = vec3(0.56, 0.55, 0.51);
    vec3 bandRed    = vec3(0.34, 0.085, 0.070);
    albedo = mix(stoneWhite, bandRed, bandMask * (1.0 - vExtra));
    // Weathering, salt stains, vertical rain streaks
    float grime = fbm2(vec2(ang * 5.0, vWorldPos.y * 0.18));
    albedo *= mix(0.58, 1.05, nFine) * mix(0.68, 1.0, mortar) * mix(0.62, 1.02, grime);
    // Wet rain gloss
    roughness = 0.36 + (1.0 - grime) * 0.22;
  } else if (mat == 2) {
    // Corroded dark cast iron (door, railings, mullions, watchroom interior)
    float rust = smoothstep(0.52, 0.80, nFine);
    albedo = mix(vec3(0.065, 0.072, 0.082), vec3(0.19, 0.095, 0.055), rust * 0.65);
    metallic = mix(0.75, 0.25, rust);
    roughness = mix(0.32, 0.68, rust);
  } else if (mat == 3) {
    // Aged oiled maritime brass (rich deep bronze crevices + gleaming brushed highlights!)
    float patina = smoothstep(0.42, 0.82, nFine);
    albedo = mix(vec3(0.66, 0.45, 0.14), vec3(0.22, 0.15, 0.06), patina * 0.68);
    metallic = 0.88;
    roughness = 0.24 + patina * 0.28;
  } else if (mat == 4) {
    // Verdigris copper dome roof
    albedo = mix(vec3(0.09, 0.21, 0.19), vec3(0.18, 0.33, 0.28), nFine);
    metallic = 0.55;
    roughness = 0.38;
  } else if (mat == 5) {
    // Wet dark coastal granite / slate roof / electrical switch slate
    albedo = mix(vec3(0.06, 0.07, 0.085), vec3(0.13, 0.14, 0.155), nFine);
    roughness = 0.35 + vExtra * 0.15;
  } else if (mat == 6) {
    // Fresnel crystal dioptric prism glass — dark refractive glass edges catching warm internal caustics!
    albedo = vec3(0.16, 0.22, 0.26);
    metallic = 0.25;
    roughness = 0.08;
    float rim = pow(1.0 - abs(dot(N, V)), 2.4);
    float prismFacet = 0.18 + 0.82 * rim;
    vec3 coreCol = beamTint(uFilamentHeat);
    emissive = coreCol * (pow(uFilamentHeat, 1.5) * 0.85 + uBeamPower * 1.45) * prismFacet * (0.45 + 0.55 * vExtra);
  } else if (mat == 7) {
    // HERO CARBON-ARC / FILAMENT CORE inside Fresnel lens!
    // Fiery molten amber at t=47.3s -> searing solar gold-white at t=48.0s+ (controlled HDR so silhouette stays sharp!)
    albedo = vec3(0.08, 0.08, 0.10);
    metallic = 0.6;
    roughness = 0.25;
    vec3 coreCol = beamTint(uFilamentHeat);
    float incan = pow(uFilamentHeat, 1.6) * 2.4 + uBeamPower * 5.2;
    emissive = coreCol * incan * (0.88 + 0.12 * sin(uTime * 24.0 + vLocalPos.y * 18.0));
  } else if (mat == 8) {
    // Ship weathered dark navy-steel hull & wet deck
    float rustBand = smoothstep(0.55, 0.80, fbm3(vLocalPos * 0.45));
    albedo = mix(vec3(0.055, 0.072, 0.095), vec3(0.22, 0.09, 0.05), rustBand * 0.55);
    metallic = 0.42;
    roughness = 0.34;
  } else if (mat == 9) {
    // Ship superstructure & funnel
    albedo = mix(vec3(0.42, 0.44, 0.46), vec3(0.32, 0.11, 0.08), smoothstep(0.4, 0.6, vExtra));
    albedo *= mix(0.78, 1.0, nFine);
    roughness = 0.44;
  } else if (mat >= 10 && mat <= 13) {
    // 4 Narrow spiral-stair windows climbing the tower (Shot 04!)
    float wVal = (mat == 10) ? uStairWins.x : (mat == 11) ? uStairWins.y : (mat == 12) ? uStairWins.z : uStairWins.w;
    albedo = vec3(0.03, 0.04, 0.05);
    roughness = 0.12;
    emissive = vec3(1.0, 0.56, 0.16) * wVal * 5.2;
  } else if (mat == 14) {
    // Ship bridge & cabin windows (glow warm amber upon response!)
    albedo = vec3(0.03, 0.05, 0.07);
    roughness = 0.10;
    emissive = vec3(1.0, 0.66, 0.26) * uShipCabin * 3.8 * vExtra;
  } else if (mat == 15) {
    // HERO SHIP ALDIS SIGNAL LAMP (blazing HDR warm-white flash!)
    albedo = vec3(0.25, 0.26, 0.28);
    metallic = 0.8;
    roughness = 0.15;
    emissive = vec3(1.0, 0.94, 0.78) * (0.20 + uShipSignal * 28.0);
  } else if (mat == 16) {
    // Ship Navigation Lights (0=red port, 1=green starboard, 2=white masthead)
    albedo = vec3(0.1);
    vec3 navCol = (vExtra < 0.5) ? vec3(1.0, 0.14, 0.08) : (vExtra < 1.5) ? vec3(0.12, 1.0, 0.42) : vec3(1.0, 0.92, 0.76);
    emissive = navCol * 4.5;
  } else if (mat == 17) {
    // Insulated dark mahogany switch handle
    albedo = vec3(0.20, 0.075, 0.038);
    roughness = 0.32;
  }

  // === LIGHTING ACCUMULATION ===
  float clearing = smoothstep(74.0, 89.5, uTime);
  vec3 skyTop = mix(vec3(0.06, 0.11, 0.17), vec3(0.10, 0.17, 0.25), clearing);
  vec3 skyBot = vec3(0.02, 0.035, 0.05);
  vec3 ambient = mix(skyBot, skyTop, N.y * 0.5 + 0.5);
  // Subtle metallic env reflection
  vec3 R = reflect(-V, N);
  vec3 envRefl = mix(skyBot, skyTop * 1.6, clamp(R.y * 0.5 + 0.5, 0.0, 1.0));
  vec3 col = albedo * ambient * (1.0 - metallic * 0.7) + envRefl * mix(vec3(0.04), albedo, metallic) * (1.0 - roughness * 0.7);

  // 1. Lightning Directional Flash
  if (uLightning > 0.005) {
    vec3 lCol = vec3(0.68, 0.86, 1.0) * uLightning * 2.8;
    col += shadeBlinnPBR(N, V, normalize(uBoltDir), lCol, albedo, metallic, roughness);
  }

  // 2. Sweeping Lighthouse Beam illuminating headland cliffs, outer reef rocks, and the distant ship!
  vec4 beam = evalLighthouseBeam(vWorldPos, uBeamDir, uBeamPower);
  if (beam.w > 0.0005 && mat != 6 && mat != 7) {
    vec3 bCol = beamTint(uFilamentHeat) * beam.w * 2.4;
    col += shadeBlinnPBR(N, V, beam.xyz, bCol, albedo, metallic, roughness);
  }

  // 3. Intense Internal Lantern Core Light (rich golden chiaroscuro inside lantern & watchroom!)
  vec3 toCore = BEAM_ORIGIN - vWorldPos;
  float coreDist = length(toCore);
  if (coreDist < 26.0 && (uFilamentHeat > 0.005 || uBeamPower > 0.005)) {
    float coreAtt = 1.0 / (0.65 + coreDist * coreDist * 0.28);
    vec3 coreLight = beamTint(uFilamentHeat) * (uFilamentHeat * 2.0 + uBeamPower * 4.6) * coreAtt;
    col += shadeBlinnPBR(N, V, toCore / max(coreDist, 0.001), coreLight, albedo, metallic, roughness);
  }

  // 4. Keeper's Warm Handheld Storm Lantern inside Watchroom (moody warm amber chiaroscuro!)
  if (uKeeperLamp > 0.01 && vWorldPos.y > 33.2 && vWorldPos.y < 39.8) {
    vec3 lampPos = vec3(-0.35 + sin(uTime * 1.4) * 0.08, 35.15 + cos(uTime * 1.9) * 0.05, 1.25);
    vec3 toL = lampPos - vWorldPos;
    float dL = length(toL);
    float att = 1.0 / (0.28 + dL * dL * 0.85);
    float flk = 0.92 + 0.08 * sin(uTime * 15.0) * cos(uTime * 6.3);
    vec3 kCol = vec3(1.0, 0.50, 0.14) * uKeeperLamp * 3.8 * att * flk;
    col += shadeBlinnPBR(N, V, toL / max(dL, 0.001), kCol, albedo, metallic, roughness);
  }

  // 5. Electric Arc Flash on Master Switch Contacts at t = 42.0..44.5s (crisp blue-white directional key!)
  if (uSparkPulse > 0.005 && vWorldPos.y > 33.5 && vWorldPos.y < 38.5) {
    vec3 arcPos = vec3(0.82, 35.10, 0.58);
    vec3 toA = arcPos - vWorldPos;
    float dA = length(toA);
    float att = 1.0 / (0.12 + dA * dA * 3.2);
    vec3 aCol = vec3(0.55, 0.84, 1.0) * uSparkPulse * 5.2 * att;
    col += shadeBlinnPBR(N, V, toA / max(dA, 0.001), aCol, albedo, metallic, roughness);
  }

  // 6. Climbing Stair-Window Warm Spill onto Tower Stone (Shot 04!)
  if (vWorldPos.y > 13.0 && vWorldPos.y < 31.5 && length(vWorldPos.xz) < 6.5) {
    float wSum = uStairWins.x + uStairWins.y + uStairWins.z + uStairWins.w;
    if (wSum > 0.01) {
      float wy[4] = float[4](17.2, 21.1, 25.0, 28.9);
      float waz[4] = float[4](0.42, 0.58, 0.46, 0.60);
      float wv[4] = float[4](uStairWins.x, uStairWins.y, uStairWins.z, uStairWins.w);
      for (int i = 0; i < 4; i++) {
        if (wv[i] > 0.01) {
          vec3 wp = vec3(sin(waz[i]) * 3.8, wy[i], cos(waz[i]) * 3.8);
          vec3 toW = wp - vWorldPos;
          float dW = length(toW);
          if (dW < 4.5) {
            float att = 1.0 / (0.25 + dW * dW * 1.1);
            col += shadeBlinnPBR(N, V, toW / max(dW, 0.001), vec3(1.0, 0.56, 0.16) * wv[i] * 3.5 * att, albedo, metallic, roughness);
          }
        }
      }
    }
  }

  // 7. Ship Aldis Signal Lamp Local Spill on Ship Superstructure & Masts (Shots 09 & 10)
  if (uShipSignal > 0.01) {
    vec3 toS = uShipLampPos - vWorldPos;
    float dS = length(toS);
    if (dS < 35.0) {
      float att = 1.0 / (0.6 + dS * dS * 0.08);
      col += shadeBlinnPBR(N, V, toS / max(dS, 0.001), vec3(1.0, 0.92, 0.72) * uShipSignal * 10.0 * att, albedo, metallic, roughness);
    }
  }

  col += emissive;

  // Apply distance storm mist (bypass near interior camera)
  float fogAmt = 1.0 - exp(-max(0.0, dist - 2.5) * uFogDensity);
  vec3 fogCol = evalFogColor(-V, uLightning, uBoltDir, uBeamPower, uTime);
  // Keep strong emissive lights (Fresnel core, ship Aldis signal, nav lights) punching through mist!
  float emissivePunch = clamp(length(emissive) * 0.14, 0.0, 0.85);
  col = mix(col, fogCol, clamp(fogAmt * (1.0 - emissivePunch), 0.0, 0.96));

  fragColor = vec4(col, 1.0);
}
`;

  // =========================================================================
  // PASS 3b: TRANSLUCENT RAIN-STREAKED LANTERN STORM GLASS SHADER
  // =========================================================================
  const GLASS_FS = `${HEADER}
${COMMON_GLSL}

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNormal;
in vec2 vUv;
in float vMatId;
in float vExtra;

out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uLightning;
uniform vec3 uBoltDir;
uniform float uBeamPower;
uniform vec3 uBeamDir;
uniform float uFilamentHeat;
uniform float uKeeperLamp;

void main() {
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;

  // Procedural rain rivulets streaming down the lantern glass panes (pure function of uTime!)
  vec2 gUv = vec2(vUv.x * 28.0, vUv.y * 5.0);
  float colId = floor(gUv.x);
  float dropSpeed = 0.65 + 0.55 * hash12(vec2(colId, 3.1));
  float dropPhase = hash12(vec2(colId, 9.7));
  float yDrop = fract(gUv.y * 0.55 + uTime * dropSpeed + dropPhase);
  float xWobble = sin(gUv.y * 4.5 + colId * 2.1) * 0.16;
  float dx = fract(gUv.x) - 0.5 + xWobble;
  // Bright bead head + trailing wet streak
  float head = smoothstep(0.16, 0.02, length(vec2(dx * 1.4, (yDrop - 0.18) * 3.8)));
  float trail = smoothstep(0.09, 0.0, abs(dx)) * smoothstep(0.18, 0.85, yDrop) * smoothstep(0.95, 0.5, yDrop) * 0.45;
  float wetBeads = clamp(head + trail + vnoise2(gUv * 4.2) * 0.12, 0.0, 1.0);

  float fresnel = 0.08 + 0.92 * pow(1.0 - abs(dot(N, V)), 3.2);
  vec3 col = vec3(0.04, 0.07, 0.10) * (1.0 + uLightning * 2.5);

  // Rain droplets catch golden interior glow & cold storm lightning!
  vec3 warmGlow = beamTint(uFilamentHeat) * (uFilamentHeat * 0.55 + uBeamPower * 1.25);
  warmGlow += vec3(1.0, 0.52, 0.16) * uKeeperLamp * 0.30;
  col += warmGlow * (0.20 + wetBeads * 1.25);
  col += vec3(0.55, 0.78, 1.0) * uLightning * (0.18 + wetBeads * 0.95);

  // Crisp glowing beam exit spot on lantern glass
  vec3 dirOut = normalize(vec3(vWorldPos.x, 0.0, vWorldPos.z));
  vec3 bHoriz = normalize(vec3(uBeamDir.x, 0.0, uBeamDir.z));
  float exitHotspot = pow(abs(dot(dirOut, bHoriz)), 14.0) * uBeamPower;
  col += beamTint(uFilamentHeat) * exitHotspot * 1.65;

  float alpha = clamp(0.12 + fresnel * 0.28 + wetBeads * 0.22 + exitHotspot * 0.18, 0.0, 0.68);
  fragColor = vec4(col, alpha);
}
`;

  // =========================================================================
  // PASS 4: HALF-RES VOLUMETRIC LIGHTHOUSE BEAM, MIST SCATTERING & SIGNAL HALO
  // =========================================================================
  const VOLUMETRIC_FS = `${HEADER}
${COMMON_GLSL}

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uDepthTex;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uBeamPower;
uniform vec3 uBeamDir;
uniform float uFilamentHeat;
uniform float uFogDensity;
uniform float uKeeperLamp;
uniform float uSparkPulse;
uniform vec3 uShipLampPos;
uniform float uShipSignal;
uniform float uRainIntensity;

// Deterministic Interleaved Gradient Noise (pixel-only -> zero temporal jitter, 100% pure function of t!)
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

// Henyey-Greenstein Mie scattering phase function
float phaseHG(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (12.56637 * pow(max(0.05, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
}

// Ray-sphere intersection (returns vec2(tEnter, tExit); tEnter > tExit if miss)
vec2 intersectSphere(vec3 ro, vec3 rd, vec3 center, float radius) {
  vec3 oc = ro - center;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - radius * radius;
  float disc = b * b - c;
  if (disc < 0.0) return vec2(1.0, -1.0);
  float sq = sqrt(disc);
  return vec2(-b - sq, -b + sq);
}

void main() {
  float depth = texture(uDepthTex, vUv).r;
  vec4 clipNear = vec4(vUv * 2.0 - 1.0, -1.0, 1.0);
  vec4 clipFar  = vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wNear = uInvViewProj * clipNear;
  vec4 wFar  = uInvViewProj * clipFar;
  vec3 pNear = wNear.xyz / wNear.w;
  vec3 pFar  = wFar.xyz / wFar.w;

  vec3 seg = pFar - uCamPos;
  float sceneDist = (depth >= 0.99985) ? 550.0 : length(seg);
  vec3 rd = normalize(pFar - pNear);

  vec3 accum = vec3(0.0);
  float jitter = ign(gl_FragCoord.xy);

  // 1. VOLUMETRIC TWIN FRESNEL BEAM CONES SLICING THROUGH STORM FOG & RAIN!
  // Smooth adaptive stepping (dense near beam neck + smooth far range) eliminates ring gaps & stipple!
  if (uBeamPower > 0.004) {
    vec2 hit = intersectSphere(uCamPos, rd, BEAM_ORIGIN, 400.0);
    float t0 = max(1.2, hit.x);
    float t1 = min(sceneDist, hit.y);

    if (t1 > t0) {
      // Closest approach of camera ray to BEAM_ORIGIN so we can concentrate extra resolution near the lantern neck!
      float tClosest = clamp(dot(BEAM_ORIGIN - uCamPos, rd), t0, t1);
      const int STEPS = 56;
      vec3 b1 = normalize(uBeamDir);
      vec3 b2 = normalize(vec3(-uBeamDir.x, uBeamDir.y, -uBeamDir.z));
      vec3 bCol = beamTint(uFilamentHeat) * vec3(1.06, 0.80, 0.42);
      vec3 windShift = vec3(6.8, -1.2, 4.2) * uTime;

      float totalScatter = 0.0;
      float prevS = t0;
      for (int i = 0; i < STEPS; i++) {
        // Non-uniform smooth parameterization: focuses step density cleanly around closest point to beacon!
        float f0 = float(i) / float(STEPS);
        float f1 = float(i + 1) / float(STEPS);
        float s0 = mix(t0, t1, f0);
        float s1 = mix(t0, t1, f1);
        // Smooth pull toward tClosest for silky beam neck emergence with zero stipple
        float midF = (f0 + f1) * 0.5;
        float s = mix(s0, s1, 0.42 + 0.16 * jitter);
        float dt = s1 - s0;
        vec3 p = uCamPos + rd * s;

        vec3 rel = p - BEAM_ORIGIN;
        float distO = length(rel);
        if (distO < 1.35) continue;
        vec3 dirO = rel / distO;

        float d1 = max(0.0, dot(dirO, b1));
        float d2 = max(0.0, dot(dirO, b2));
        float dMax = max(d1, d2);

        // Smooth angular aperture widens slightly right at glass face (finite 1.1m bullseye radius!)
        float finiteRadiusPad = clamp(1.25 / max(2.2, distO), 0.0, 0.12);
        float coreCone  = pow(smoothstep(0.985 - finiteRadiusPad, 0.9994, dMax), 1.8);
        float outerCone = pow(smoothstep(0.956 - finiteRadiusPad, 0.996,  dMax), 2.3) * 0.24;
        float cone = coreCone + outerCone;

        // Warm misty lantern corona right outside glass
        float halo = exp(-distO * 0.24) * 0.22;
        if (cone + halo < 0.0006) continue;

        float az = atan(dirO.x, dirO.z);
        float slats = 0.82 + 0.18 * sin(az * 12.0 + dirO.y * 18.0);

        float fogNoise = fbm3(p * 0.036 + windShift * 0.028);
        float heightMist = 0.62 + 0.55 * exp(-max(0.0, p.y) * 0.038);
        float mediumDensity = (0.42 + 0.98 * fogNoise) * heightMist * (0.65 + 0.35 * uRainIntensity);

        float forwardScatter = clamp(phaseHG(-dot(rd, dirO), 0.48) * 1.35 + 0.30, 0.0, 1.30);

        float beamAtten = 1.0 / (1.0 + distO * 0.010 + distO * distO * 0.000025);
        float viewExt = exp(-s * uFogDensity * 0.72);
        float nearCamFade = smoothstep(3.0, 18.0, s);
        float startFade = smoothstep(1.35, 2.25, distO);

        float sampleContrib = (cone * slats * startFade * forwardScatter + halo * 0.22)
                            * mediumDensity * beamAtten * viewExt * nearCamFade * dt;
        totalScatter += sampleContrib;
        prevS = s;
      }

      float sat = 1.65 * (1.0 - exp(-totalScatter * uBeamPower * 0.052));
      accum += bCol * sat;
    }
  }

  // 2. Interior Watchroom Warm Lantern Haze & Switch Electric Spark Glow (subtle moody depth, zero washout!)
  if (uKeeperLamp > 0.01 && length(uCamPos - vec3(0.0, 35.5, 0.0)) < 10.0) {
    vec3 lp = vec3(-0.35 + sin(uTime * 1.4) * 0.08, 35.15, 1.25);
    float proj = clamp(dot(lp - uCamPos, rd), 0.0, sceneDist);
    float dMin = length((uCamPos + rd * proj) - lp);
    accum += vec3(1.0, 0.52, 0.14) * uKeeperLamp * exp(-dMin * 3.4) * 0.08;
  }
  if (uSparkPulse > 0.01 && length(uCamPos - vec3(0.82, 35.10, 0.58)) < 8.0) {
    vec3 ap = vec3(0.82, 35.10, 0.58);
    float proj = clamp(dot(ap - uCamPos, rd), 0.0, sceneDist);
    float dMin = length((uCamPos + rd * proj) - ap);
    accum += vec3(0.55, 0.88, 1.0) * uSparkPulse * exp(-dMin * 8.5) * 0.85;
  }

  // 3. DISTANT SHIP ALDIS SIGNAL LAMP VOLUMETRIC MIST HALO & ANSWERING BEAM CONE (Shots 08, 09, 10!)
  if (uShipSignal > 0.01) {
    vec3 toLamp = uShipLampPos - uCamPos;
    float lampCamDist = length(toLamp);
    float proj = clamp(dot(toLamp, rd), 0.0, sceneDist + 3.0);
    vec3 closest = uCamPos + rd * proj;
    float dMin = length(closest - uShipLampPos);
    float tightHalo = exp(-dMin * 1.15) * 2.6;
    float wideMist  = exp(-dMin * 0.24) * 0.24;
    float shipVis = smoothstep(-3.0, 3.0, sceneDist - lampCamDist + 6.0);
    accum += vec3(1.0, 0.91, 0.66) * uShipSignal * (tightHalo + wideMist) * shipVis;

    // Directional answering beam projecting crisply from ship's bridge wing back toward the lighthouse!
    vec3 ansDir = normalize(BEAM_ORIGIN - uShipLampPos);
    vec2 hitS = intersectSphere(uCamPos, rd, uShipLampPos, 68.0);
    float s0 = max(1.0, hitS.x);
    float s1 = min(sceneDist, hitS.y);
    if (s1 > s0) {
      float ansAcc = 0.0;
      float sDt = (s1 - s0) / 18.0;
      for (int j = 0; j < 18; j++) {
        vec3 sp = uCamPos + rd * (s0 + (float(j) + 0.5) * sDt);
        vec3 sRel = sp - uShipLampPos;
        float sDist = length(sRel);
        if (sDist < 0.5) continue;
        float align = max(0.0, dot(sRel / sDist, ansDir));
        float sCone = pow(smoothstep(0.955, 0.998, align), 2.2);
        ansAcc += sCone * exp(-sDist * 0.036) * sDt;
      }
      accum += vec3(1.0, 0.90, 0.60) * uShipSignal * (1.0 - exp(-ansAcc * 0.085)) * 1.25;
    }
  }

  fragColor = vec4(accum, 1.0);
}
`;

  // =========================================================================
  // PASS 5a: DETERMINISTIC 3D RAIN STREAKS (GPU Instanced, Beam-Lit!)
  // =========================================================================
  const RAIN_VS = `${HEADER}
${COMMON_GLSL}

layout(location = 0) in vec2 aQuad;     // [-0.5..0.5, 0..1]
layout(location = 1) in vec4 aSeed;     // [sx, sy, sz, speedScale]

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform float uTime;
uniform float uRainIntensity;
uniform float uBeamPower;
uniform vec3 uBeamDir;
uniform float uFilamentHeat;
uniform float uLightning;
uniform vec3 uShipLampPos;
uniform float uShipSignal;

out vec2 vUv;
out vec3 vColor;
out float vAlpha;

void main() {
  // 3D world-locked tiling box centered on camera -> 100% pure function of t!
  vec3 boxSize = vec3(46.0, 30.0, 46.0);
  vec3 rainVel = vec3(-7.8, -24.5, -4.2) * aSeed.w;
  vec3 basePos = aSeed.xyz * boxSize + rainVel * uTime;
  vec3 rel = mod(basePos - (uCamPos - boxSize * 0.5), boxSize) - boxSize * 0.5;
  vec3 wp = uCamPos + rel;

  // Keep rain strictly outside the enclosed lantern room glass (r < 2.38, y in 33.8..41.5)!
  float insideLantern = step(length(wp.xz), 2.42) * step(33.5, wp.y) * step(wp.y, 41.8);
  float activeMask = (1.0 - insideLantern) * step(fract(aSeed.x * 17.3 + aSeed.z * 9.1), uRainIntensity);

  // Align delicate rain streak along slanted velocity vector
  vec3 streakDir = normalize(rainVel);
  vec3 side = normalize(cross(streakDir, normalize(wp - uCamPos)) + vec3(1e-4, 0.0, 0.0));
  float dist = length(wp - uCamPos);
  float streakLen = (0.48 + 0.42 * aSeed.w) * (1.0 + dist * 0.012);
  float streakW   = (0.0075 + dist * 0.00075);

  vec3 pos = wp + side * (aQuad.x * streakW) + streakDir * (aQuad.y * streakLen);
  vUv = aQuad;

  // Delicate cool storm rain outside beam -> EXPLODES into shimmering gold inside lighthouse beam!
  vec3 c = vec3(0.16, 0.24, 0.34) * (0.36 + uLightning * 1.6);
  vec4 beam = evalLighthouseBeam(wp, uBeamDir, uBeamPower);
  if (beam.w > 0.001) {
    c += beamTint(uFilamentHeat) * beam.w * 2.8;
  }
  float dLamp = length(wp - uShipLampPos);
  if (dLamp < 45.0 && uShipSignal > 0.01) {
    c += vec3(1.0, 0.90, 0.65) * uShipSignal * (1.0 / (1.0 + dLamp * dLamp * 0.04)) * 2.8;
  }

  vColor = c;
  float distFade = smoothstep(1.6, 4.5, dist) * smoothstep(24.0, 10.0, dist);
  vAlpha = activeMask * distFade * (0.17 + clamp(beam.w * 0.55 + uLightning * 0.25, 0.0, 0.55));

  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

  const RAIN_FS = `${HEADER}
in vec2 vUv;
in vec3 vColor;
in float vAlpha;
out vec4 fragColor;

void main() {
  float across = 1.0 - abs(vUv.x * 2.0);
  float along  = sin(vUv.y * 3.14159265);
  float a = across * across * along * vAlpha;
  if (a < 0.004) discard;
  fragColor = vec4(vColor * a, a);
}
`;

  // =========================================================================
  // PASS 5b: DETERMINISTIC COASTAL SURF & BREAKING SPRAY BILLBOARDS
  // =========================================================================
  const SPRAY_VS = `${HEADER}
${COMMON_GLSL}

layout(location = 0) in vec2 aQuad;      // [-0.5..0.5, -0.5..0.5]
layout(location = 1) in vec4 aBaseRad;   // [bx, by, bz, radius]
layout(location = 2) in vec4 aCycleDir;  // [phase, freq, dirX, dirZ]

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTime;
uniform float uStormScale;
uniform float uBeamPower;
uniform vec3 uBeamDir;
uniform float uFilamentHeat;
uniform float uLightning;

out vec2 vUv;
out vec3 vColor;
out float vAlpha;
out float vSeed;

void main() {
  // Pure cyclical ballistic puff: zero simulation state!
  float life = fract(uTime * aCycleDir.y + aCycleDir.x);
  float rise = sin(life * 3.14159265);
  float expand = 0.55 + life * 1.15;

  // Spray erupts upward from rock collision and blows downwind (-X, -Z)
  vec3 wp = aBaseRad.xyz
    + vec3(aCycleDir.z * 1.8, 0.0, aCycleDir.w * 1.8) * life
    + vec3(-4.2 * life, rise * 7.2 * uStormScale, -2.5 * life);

  float sz = aBaseRad.w * expand;
  vec3 pos = wp + uCamRight * (aQuad.x * sz) + uCamUp * (aQuad.y * sz);

  vUv = aQuad + 0.5;
  vSeed = aCycleDir.x * 37.0;

  vec3 c = vec3(0.08, 0.13, 0.18) * (0.9 + uLightning * 3.2);
  vec4 beam = evalLighthouseBeam(wp, uBeamDir, uBeamPower);
  if (beam.w > 0.001) {
    c += beamTint(uFilamentHeat) * beam.w * 1.85;
  }

  vColor = c;
  float dist = length(wp - uCamPos);
  float camFade = smoothstep(3.5, 9.0, dist) * smoothstep(240.0, 80.0, dist);
  vAlpha = pow(rise, 1.35) * camFade * 0.24 * uStormScale;

  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

  const SPRAY_FS = `${HEADER}
${COMMON_GLSL}

in vec2 vUv;
in vec3 vColor;
in float vAlpha;
in float vSeed;
out vec4 fragColor;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float cloud = fbm2(vUv * 3.2 + vec2(vSeed, vSeed * 0.6));
  float mask = smoothstep(1.0, 0.15, r) * smoothstep(0.28, 0.78, cloud);
  float a = mask * vAlpha;
  if (a < 0.003) discard;
  fragColor = vec4(vColor * a, a);
}
`;

  // =========================================================================
  // PASS 5c: WATCHROOM ELECTRIC ARC SPARKS & FLOATING GOLDEN DUST MOTES
  // =========================================================================
  const SPARK_VS = `${HEADER}
${COMMON_GLSL}

layout(location = 0) in vec2 aQuad;   // [-0.5..0.5, -0.5..0.5]
layout(location = 1) in vec4 aSeed;   // [sx, sy, sz, typePhase (>=0 spark, <0 dust mote)]

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTime;
uniform float uKeeperLamp;
uniform float uFilamentHeat;
uniform float uBeamPower;

out vec2 vUv;
out vec3 vColor;
out float vAlpha;

void main() {
  vUv = aQuad + 0.5;
  vec3 wp = vec3(0.0);
  float sz = 0.02;
  vec3 col = vec3(1.0);
  float alpha = 0.0;

  // Only active when camera is near the lantern room / watchroom (Shots 05 & 06)
  float nearInterior = step(length(uCamPos - vec3(0.0, 36.2, 0.0)), 6.0);

  if (nearInterior > 0.5) {
    if (aSeed.w >= 0.0) {
      // Ballistic electrical sparks erupting from master switch at (0.82, 35.10, 0.58) right at t = 42.0s!
      // Staggered over 0..1.4s after 42.0s, pure closed-form parabola!
      float tLaunch = 42.00 + aSeed.w * 1.15;
      float dt = uTime - tLaunch;
      if (dt >= 0.0 && dt < 0.85) {
        float life = dt / 0.85;
        vec3 origin = vec3(0.82, 35.10, 0.58) + (aSeed.xyz - 0.5) * 0.12;
        vec3 vel = vec3(
          -1.8 - aSeed.x * 2.4,
           0.6 + aSeed.y * 2.6,
           0.5 + aSeed.z * 2.2
        );
        wp = origin + vel * dt + vec3(0.0, -4.6 * dt * dt, 0.0);
        // Stretch spark along instantaneous velocity!
        vec3 instVel = vel + vec3(0.0, -9.2 * dt, 0.0);
        vec3 sDir = normalize(instVel);
        vec3 sSide = normalize(cross(sDir, normalize(wp - uCamPos)));
        float sLen = 0.035 + length(instVel) * 0.026;
        vec3 pos = wp + sSide * (aQuad.x * 0.014) + sDir * (aQuad.y * sLen);
        col = mix(vec3(0.72, 0.92, 1.0), vec3(1.0, 0.72, 0.25), smoothstep(0.05, 0.55, life)) * 7.5;
        alpha = (1.0 - life) * (1.0 - life);
        vColor = col;
        vAlpha = alpha;
        gl_Position = uViewProj * vec4(pos, 1.0);
        return;
      }
    } else {
      // Floating warm dust/mist motes drifting lazily inside watchroom & Fresnel chamber
      float phase = -aSeed.w;
      float ang = aSeed.x * 6.28318 + uTime * (0.12 + 0.10 * phase);
      float rad = 0.35 + aSeed.y * 1.75;
      float yy  = 34.4 + fract(aSeed.z + uTime * 0.035 * (0.5 + phase)) * 4.4;
      wp = vec3(sin(ang) * rad, yy, cos(ang) * rad);
      sz = 0.018 + 0.018 * phase;
      vec3 warm = vec3(1.0, 0.62, 0.22) * uKeeperLamp * 1.6 + beamTint(uFilamentHeat) * (uFilamentHeat * 2.2 + uBeamPower * 4.0);
      col = warm;
      alpha = 0.32 * (0.5 + 0.5 * sin(uTime * 3.1 + phase * 18.0));
    }
  }

  vec3 pos = wp + uCamRight * (aQuad.x * sz) + uCamUp * (aQuad.y * sz);
  vColor = col;
  vAlpha = alpha;
  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

  const SPARK_FS = `${HEADER}
in vec2 vUv;
in vec3 vColor;
in float vAlpha;
out vec4 fragColor;

void main() {
  float d = length(vUv * 2.0 - 1.0);
  if (d > 1.0 || vAlpha < 0.005) discard;
  float glow = exp(-d * d * 4.5);
  fragColor = vec4(vColor * glow * vAlpha, glow * vAlpha);
}
`;

  // =========================================================================
  // PASS 6: BLOOM EXTRACT, SEPARABLE BLUR, ANAMORPHIC FLARE & FILMIC ACES COMPOSITE
  // =========================================================================
  const BLOOM_EXTRACT_FS = `${HEADER}
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;
uniform sampler2D uVolTex;
uniform float uThreshold;

void main() {
  vec3 c = texture(uSceneTex, vUv).rgb + texture(uVolTex, vUv).rgb * 0.65;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float knee = 0.35;
  float soft = clamp((lum - uThreshold + knee) / (2.0 * knee), 0.0, 1.0);
  float contrib = max(lum - uThreshold, soft * soft * knee) / max(lum, 0.0001);
  fragColor = vec4(c * contrib, 1.0);
}
`;

  const BLUR_FS = `${HEADER}
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uDir; // texelSize * direction

void main() {
  // 9-tap wide Gaussian kernel
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += (texture(uTex, vUv + uDir * 1.384615).rgb + texture(uTex, vUv - uDir * 1.384615).rgb) * 0.316216;
  sum += (texture(uTex, vUv + uDir * 3.230769).rgb + texture(uTex, vUv - uDir * 3.230769).rgb) * 0.070270;
  fragColor = vec4(sum, 1.0);
}
`;

  const ANAMORPHIC_FS = `${HEADER}
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform float uTexelX;

void main() {
  // Smooth velvety horizontal anamorphic lens flare (strictly from ultra-bright HDR flares > 2.2!)
  vec3 sum = vec3(0.0);
  float totalW = 0.0;
  for (int i = -14; i <= 14; i++) {
    float fi = float(i);
    float w = exp(-fi * fi * 0.022);
    vec3 s = texture(uTex, vUv + vec2(fi * uTexelX * 1.9, 0.0)).rgb;
    float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
    float hi = smoothstep(1.35, 3.2, lum);
    sum += s * hi * w;
    totalW += w;
  }
  vec3 streak = (sum / totalW) * vec3(1.04, 0.94, 0.80);
  fragColor = vec4(streak, 1.0);
}
`;

  const COMPOSITE_FS = `${HEADER}
${COMMON_GLSL}

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;
uniform sampler2D uVolTex;
uniform sampler2D uBloomTex;
uniform sampler2D uAnamTex;
uniform float uTime;
uniform float uExposure;
uniform float uFade;
uniform float uRainOnLens;
uniform vec2 uResolution;

// ACES Narkowicz filmic tone mapping
vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// Subtle deterministic rain droplets on outer cinema lens (pure function of uTime!)
vec2 evalLensDrops(vec2 uv, float strength) {
  if (strength <= 0.01) return vec2(0.0);
  vec2 aspectUv = vec2(uv.x * (uResolution.x / uResolution.y), uv.y);
  vec2 grid = aspectUv * vec2(7.5, 4.5);
  vec2 cell = floor(grid);
  vec2 f = fract(grid);

  float h1 = hash12(cell + vec2(11.3, 4.7));
  float h2 = hash12(cell + vec2(27.1, 19.3));
  if (h1 > 0.34) return vec2(0.0);

  // Slow downward gravity slide cycle
  float slide = fract(h2 + uTime * (0.04 + 0.04 * h1));
  vec2 center = vec2(0.25 + 0.5 * hash12(cell + 5.1), 1.0 - slide);
  vec2 delta = f - center;
  float r = length(delta * vec2(1.0, 0.82));
  float dropR = 0.055 + 0.055 * h2;
  if (r < dropR) {
    float edge = smoothstep(dropR, 0.0, r);
    return -delta * edge * 0.022 * strength;
  }
  return vec2(0.0);
}

void main() {
  // Subtle raindrop refraction on exterior shots (masked near center so focal subject stays razor crisp)
  float edgeMask = smoothstep(0.18, 0.65, length(vUv - 0.5));
  vec2 dropOffset = evalLensDrops(vUv, uRainOnLens * edgeMask);
  vec2 uv = clamp(vUv + dropOffset, vec2(0.001), vec2(0.999));

  // Subtle peripheral cinema chromatic aberration
  vec2 caDir = (uv - 0.5) * 0.0022;
  float rChan = texture(uSceneTex, uv + caDir).r;
  float gChan = texture(uSceneTex, uv).g;
  float bChan = texture(uSceneTex, uv - caDir).b;
  vec3 scene = vec3(rChan, gChan, bChan);

  vec3 vol   = texture(uVolTex, uv).rgb;
  vec3 bloom = texture(uBloomTex, uv).rgb;
  vec3 anam  = texture(uAnamTex, uv).rgb;

  vec3 hdr = scene + vol + bloom * 0.44 + anam * 0.36;

  // Exposure + ACES filmic tone map
  vec3 col = acesToneMap(hdr * uExposure);

  // Cinema color grading: deepen Prussian-slate shadows, warm golden highlights
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 shadowGrade = vec3(0.90, 0.98, 1.07);
  vec3 hiGrade     = vec3(1.04, 1.00, 0.93);
  col *= mix(shadowGrade, hiGrade, smoothstep(0.15, 0.75, lum));

  // Subtle natural lens vignette
  vec2 vigUv = (vUv - 0.5) * vec2(1.18, 1.0);
  float vig = 1.0 - dot(vigUv, vigUv) * 0.52;
  col *= clamp(vig, 0.42, 1.0);

  // Gamma encode sRGB
  col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));

  // Fine deterministic 24fps-cadence film grain (pure function of pixel & floor(t*24)!)
  float grainFrame = floor(uTime * 24.0);
  float grain = (hash12(gl_FragCoord.xy + vec2(grainFrame * 17.3, grainFrame * 31.7)) - 0.5) * 0.022;
  col = clamp(col + grain, 0.0, 1.0);

  // Smooth opening fade-in & closing fade-out
  col *= uFade;

  fragColor = vec4(col, 1.0);
}
`;

  return {
    FULLSCREEN_VS,
    SKY_FS,
    OCEAN_VS,
    OCEAN_FS,
    WORLD_VS,
    WORLD_FS,
    GLASS_FS,
    VOLUMETRIC_FS,
    RAIN_VS,
    RAIN_FS,
    SPRAY_VS,
    SPRAY_FS,
    SPARK_VS,
    SPARK_FS,
    BLOOM_EXTRACT_FS,
    BLUR_FS,
    ANAMORPHIC_FS,
    COMPOSITE_FS,
  };
})();
