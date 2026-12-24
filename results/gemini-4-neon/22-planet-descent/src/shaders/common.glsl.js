// Shared GLSL ES 3.00 library: physical atmosphere, stabilized sphere math,
// periodic wrap-safe 3D noise, cloud shadow projection, and ACES tone mapping.

export const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 v_uv;
void main() {
  // Oversized triangle covering [-1, 1] clip space with zero vertex buffers
  vec2 pos = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  v_uv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const COMMON_GLSL = `
const float PI = 3.14159265359;
const float INV_4PI = 0.07957747155;

// Planet & Atmosphere constants (kilometers for atmospheric optical integration)
const float RP_KM = 6000.0;
const float RA_KM = 6100.0;
const float ATMO_H_KM = 100.0;
const float CLOUD_BOT_KM = 2.8;
const float CLOUD_TOP_KM = 6.4;

// Physically-based Earth-like atmospheric coefficients (km^-1, Hillaire EGSR 2020 / Bruneton)
const vec3 RAYLEIGH_SCATTER = vec3(5.802e-3, 13.558e-3, 33.100e-3);
const float H_RAYLEIGH = 8.0;

const vec3 MIE_SCATTER = vec3(3.996e-3);
const vec3 MIE_ABSORB  = vec3(0.440e-3);
const vec3 MIE_EXTINCT = vec3(4.436e-3);
const float H_MIE = 1.2;
const float MIE_G = 0.80;

// Chappuis-band Ozone absorption peaking at 25km altitude (essential for deep twilight blue & Belt of Venus!)
const vec3 OZONE_ABSORB = vec3(0.650e-3, 1.881e-3, 0.085e-3);
const float OZONE_CENTER = 25.0;
const float OZONE_HALFWIDTH = 15.0;

const vec3 SUN_RADIANCE = vec3(1.0, 0.965, 0.91) * 24.0;
const vec3 GROUND_ALBEDO = vec3(0.18, 0.22, 0.28);

// ---- Atmospheric medium densities & phase functions ----

void sampleMedium(float altKm, out vec3 scatterR, out vec3 scatterM, out vec3 extinction) {
  float h = max(0.0, altKm);
  float rhoR = exp(-h / H_RAYLEIGH);
  float rhoM = exp(-h / H_MIE);
  float rhoO = max(0.0, 1.0 - abs(h - OZONE_CENTER) / OZONE_HALFWIDTH);

  scatterR = RAYLEIGH_SCATTER * rhoR;
  scatterM = MIE_SCATTER * rhoM;
  extinction = scatterR + MIE_EXTINCT * rhoM + OZONE_ABSORB * rhoO;
}

float rayleighPhase(float cosTheta) {
  return (3.0 / (16.0 * PI)) * (1.0 + cosTheta * cosTheta);
}

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  float denom = max(1e-5, 1.0 + g2 - 2.0 * g * cosTheta);
  return (1.0 - g2) / (4.0 * PI * denom * sqrt(denom));
}

// ---- Numerically stable Float32-safe sphere math (zero cancellation even at 2m altitude!) ----

// Intersect ray starting at radius (RP_KM + camAltKm) along camUp in direction rayDir
// with sphere of radius (RP_KM + targetAltKm). Returns vec2(tNear, tFar) in km, or (-1,-1) on miss.
vec2 raySphereAltKm(float camAltKm, vec3 camUp, vec3 rayDir, float targetAltKm) {
  float r0 = RP_KM + camAltKm;
  float b = r0 * dot(camUp, rayDir);
  // Factored c = r0^2 - R_target^2 = (camAlt - targetAlt) * (2*RP + camAlt + targetAlt)
  float c = (camAltKm - targetAltKm) * (2.0 * RP_KM + camAltKm + targetAltKm);
  float disc = b * b - c;
  if (disc < 0.0) return vec2(-1.0);
  float s = sqrt(disc);
  // Citardauq stable root pairing prevents catastrophic cancellation when |c| << b^2
  float t0, t1;
  if (b < 0.0) {
    float q = -b + s;
    t0 = c / q;
    t1 = q;
  } else {
    float q = -b - s;
    t0 = q;
    t1 = c / q;
  }
  return (t0 < t1) ? vec2(t0, t1) : vec2(t1, t0);
}

// Exact cancellation-free altitude (km) at distance tKm along ray
float altitudeAtT(float camAltKm, vec3 camUp, vec3 rayDir, float tKm) {
  float mu = dot(camUp, rayDir);
  float delta = camAltKm * (2.0 * RP_KM + camAltKm) + 2.0 * (RP_KM + camAltKm) * mu * tKm + tKm * tKm;
  return delta / (sqrt(max(0.0, RP_KM * RP_KM + delta)) + RP_KM);
}

// Unit sphere radial direction at distance tKm along ray
vec3 sphereDirAtT(float camAltKm, vec3 camUp, vec3 rayDir, float tKm) {
  return normalize(camUp + (tKm / (RP_KM + camAltKm)) * rayDir);
}

// Distance from altitude altKm along zenith cosine mu to top of atmosphere (RA_KM)
float distToAtmoTop(float altKm, float mu) {
  float r = RP_KM + max(0.0, altKm);
  float b = r * mu;
  float c = (altKm - ATMO_H_KM) * (2.0 * RP_KM + altKm + ATMO_H_KM);
  float disc = max(0.0, b * b - c);
  return max(0.0, -b + sqrt(disc));
}

// Exact cancellation-free soft solar-disk planet occlusion (creates sunset terminator & Earth's shadow arch!)
float planetShadow(float altKm, float muS) {
  float h = max(0.0, altKm);
  float r = RP_KM + h;
  float sinHorizon = -sqrt(h * (2.0 * RP_KM + h)) / r;
  return smoothstep(sinHorizon - 0.0065, sinHorizon + 0.0065, muS);
}

// ---- Bruneton / Hillaire Transmittance & Multi-Scattering LUT Parameterization ----

vec2 transmittanceLutUv(float altKm, float mu) {
  float h = clamp(altKm, 0.0, ATMO_H_KM);
  float r = RP_KM + h;
  float H = sqrt(ATMO_H_KM * (2.0 * RP_KM + ATMO_H_KM));
  float rho = sqrt(max(0.0, h * (2.0 * RP_KM + h)));
  float d = distToAtmoTop(h, mu);
  float dMin = RA_KM - r;
  float dMax = rho + H;
  float u = clamp((d - dMin) / max(1e-5, dMax - dMin), 0.0, 1.0);
  float v = clamp(rho / H, 0.0, 1.0);
  return vec2(u, v);
}

vec3 sampleTransmittance(sampler2D lut, float altKm, float mu) {
  return texture(lut, transmittanceLutUv(altKm, mu)).rgb;
}

vec3 sampleMultiScatter(sampler2D lut, float altKm, float muS) {
  float u = clamp((muS + 0.25) / 1.25, 0.0, 1.0);
  float v = clamp(altKm / ATMO_H_KM, 0.0, 1.0);
  return texture(lut, vec2(u, v)).rgb;
}

// ---- Periodic Wrap-Safe 3D Value Noise (100% invariant under 256m / 4096m Float64 camera origin snaps!) ----

float hash31Periodic(vec3 p) {
  vec3 q = mod(p, 256.0);
  q = fract(q * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.x + q.y) * q.z);
}

float valueNoise3P(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);

  float n000 = hash31Periodic(i + vec3(0, 0, 0));
  float n100 = hash31Periodic(i + vec3(1, 0, 0));
  float n010 = hash31Periodic(i + vec3(0, 1, 0));
  float n110 = hash31Periodic(i + vec3(1, 1, 0));
  float n001 = hash31Periodic(i + vec3(0, 0, 1));
  float n101 = hash31Periodic(i + vec3(1, 0, 1));
  float n011 = hash31Periodic(i + vec3(0, 1, 1));
  float n111 = hash31Periodic(i + vec3(1, 1, 1));

  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);
  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

// Periodic 3D FBM (use power-of-2 frequencies so shift by 256m or 4096m is exact!)
float fbm3P(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * valueNoise3P(p);
    p *= 2.0;
    a *= 0.5;
  }
  return s;
}

// ---- Cloud Shadow Projection onto Terrain & Ocean ----
// Intersects sun ray from surface point with cloud layer midpoint (4.2 km) and samples Weather CubeMap!
float sampleCloudShadow(samplerCube weatherCube, vec3 sphereDir, float elevM, vec3 sunDir, float timeSec) {
  float muS = dot(sphereDir, sunDir);
  if (muS < -0.02) return 1.0;

  // Approximate chord to cloud midpoint (4.2 km altitude) along sun ray
  float altKm = max(0.0, elevM * 0.001);
  float dh = max(0.0, 4.2 - altKm);
  float sinElev = max(0.14, muS);
  float distKm = min(36.0, dh / sinElev);
  vec3 cloudDir = normalize(sphereDir + (distKm / (RP_KM + altKm)) * sunDir);

  // Subtle slow global wind drift matching volumetric cloud shader
  float drift = timeSec * 0.000012;
  float cd = cos(drift), sd = sin(drift);
  vec3 sampleDir = vec3(cloudDir.x * cd - cloudDir.z * sd, cloudDir.y, cloudDir.x * sd + cloudDir.z * cd);

  vec4 w = texture(weatherCube, sampleDir);
  float cov = smoothstep(0.32, 0.78, w.r);
  // Modulate slightly with mid-scale cloud breakup so shadows look natural & dappled on mountains
  float breakup = valueNoise3P(cloudDir * 512.0 + vec3(timeSec * 0.002, 0.0, 0.0));
  float dens = clamp(cov * (0.65 + 0.55 * breakup) * w.b, 0.0, 1.0);

  // Fade shadow smoothly near horizon so low grazing sunset rays aren't blackened unnaturally
  float horizonFade = smoothstep(-0.02, 0.14, muS);
  return mix(1.0, exp(-dens * 1.45), horizonFade);
}

// ---- ACES Filmic Tone Mapping (Narkowicz fit) ----
vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// Interleaved Gradient Noise (Jimenez) for ultra-clean raymarch dithering
float ignNoise(vec2 pixelPos, float frameIdx) {
  vec2 p = pixelPos + 5.588238 * fract(frameIdx * 0.61803398875) * 64.0;
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
`;
