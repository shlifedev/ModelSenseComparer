precision highp float;
precision highp int;

#define PI 3.14159265359
#define INV_PI 0.31830988618
#define TWO_PI 6.28318530718
#define LAMBDA_MIN 380.0
#define LAMBDA_MAX 720.0
#define LAMBDA_SPAN 340.0
#define CMF_Y_NORM 106.935965944

#define INF 1e20
#define EPS 1e-4

// -------- Fast PCG32-style Hash RNG (high quality, zero patterns) --------
uint pcgHash(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

float randFloat(inout uint rng) {
  rng = pcgHash(rng);
  return float(rng) * (1.0 / 4294967296.0);
}

vec2 randVec2(inout uint rng) {
  return vec2(randFloat(rng), randFloat(rng));
}

// -------- Orthonormal Basis (Duff et al. 2017 branchless) --------
void buildONB(vec3 n, out vec3 t, out vec3 b) {
  float s = n.z >= 0.0 ? 1.0 : -1.0;
  float a = -1.0 / (s + n.z);
  float bb = n.x * n.y * a;
  t = vec3(1.0 + s * n.x * n.x * a, s * bb, -s * n.x);
  b = vec3(bb, s + n.y * n.y * a, -n.y);
}

vec3 sampleCosineHemisphere(vec2 u, vec3 n) {
  float r = sqrt(u.x);
  float phi = TWO_PI * u.y;
  float x = r * cos(phi);
  float y = r * sin(phi);
  float z = sqrt(max(0.0, 1.0 - u.x));
  vec3 t, b;
  buildONB(n, t, b);
  return normalize(t * x + b * y + n * z);
}

vec3 sampleUniformSphere(vec2 u) {
  float z = 1.0 - 2.0 * u.x;
  float r = sqrt(max(0.0, 1.0 - z * z));
  float phi = TWO_PI * u.y;
  return vec3(r * cos(phi), r * sin(phi), z);
}

vec2 sampleUniformDisk(vec2 u) {
  float r = sqrt(u.x);
  float phi = TWO_PI * u.y;
  return vec2(r * cos(phi), r * sin(phi));
}

// -------- CIE 1931 2-deg Color Matching Functions (Wyman-Sloan-Shirley 2013) --------
vec3 cieCMF(float wl) {
  if (wl < LAMBDA_MIN || wl > LAMBDA_MAX) return vec3(0.0);
  float tx1 = (wl - 442.0) * (wl < 442.0 ? 0.0624 : 0.0374);
  float tx2 = (wl - 599.8) * (wl < 599.8 ? 0.0264 : 0.0323);
  float tx3 = (wl - 501.1) * (wl < 501.1 ? 0.0490 : 0.0382);
  float x = 0.362 * exp(-0.5 * tx1 * tx1) + 1.056 * exp(-0.5 * tx2 * tx2) - 0.065 * exp(-0.5 * tx3 * tx3);

  float ty1 = (wl - 568.8) * (wl < 568.8 ? 0.0213 : 0.0247);
  float ty2 = (wl - 530.9) * (wl < 530.9 ? 0.0613 : 0.0322);
  float y = 0.821 * exp(-0.5 * ty1 * ty1) + 0.286 * exp(-0.5 * ty2 * ty2);

  float tz1 = (wl - 437.0) * (wl < 437.0 ? 0.0845 : 0.0278);
  float tz2 = (wl - 459.0) * (wl < 459.0 ? 0.0385 : 0.0725);
  float z = 1.217 * exp(-0.5 * tz1 * tz1) + 0.681 * exp(-0.5 * tz2 * tz2);

  return vec3(max(0.0, x), max(0.0, y), max(0.0, z));
}

// Convert hero wavelength packet (4 wavelengths) to XYZ radiance estimate
// Since each wavelength spans Δλ/4 = 85nm and integral is normalized by CMF_Y_NORM:
// Equal-energy L(λ) = 1.0 -> E[X, Y, Z] = CMF_INTEGRALS / CMF_Y_NORM ≈ (0.9979, 1.0000, 0.9988)
vec3 heroToXYZ(vec4 wl, vec4 L) {
  float scale = (LAMBDA_SPAN * 0.25) / CMF_Y_NORM;
  vec3 xyz = vec3(0.0);
  xyz += cieCMF(wl.x) * L.x;
  xyz += cieCMF(wl.y) * L.y;
  xyz += cieCMF(wl.z) * L.z;
  xyz += cieCMF(wl.w) * L.w;
  return xyz * scale;
}

vec3 xyzToLinearSRGB(vec3 xyz) {
  return vec3(
    3.2404542 * xyz.x - 1.5371385 * xyz.y - 0.4985314 * xyz.z,
    -0.9692660 * xyz.x + 1.8760108 * xyz.y + 0.0415560 * xyz.z,
    0.0556434 * xyz.x - 0.2040259 * xyz.y + 1.0572252 * xyz.z
  );
}

// -------- Planck Blackbody SPD (normalized relative to luminance at given Kelvin) --------
float planckRaw(float wlNm, float kelvin) {
  // Exact second radiation constant c2 = hc/k = 1.438776877e7 nm*K (wlNm in nm!)
  float lUm = wlNm * 1e-3;
  float x = 1.438776877e7 / max(1.0, wlNm * kelvin);
  float denom = exp(min(60.0, x)) - 1.0;
  float l5 = lUm * lUm * lUm * lUm * lUm;
  return 1.0 / max(1e-20, l5 * denom);
}

// Approximate luminance normalization via 8-point Gauss/midpoint quadrature (accurate < 0.2%)
float blackbodySPD(float wlNm, float kelvin) {
  float k = clamp(kelvin, 1800.0, 14000.0);
  // Pre-integrated reference at 6504K or quick 9-point integral
  float norm = 0.0;
  float stepW = LAMBDA_SPAN / 9.0;
  for (int i = 0; i < 9; i++) {
    float w = LAMBDA_MIN + (float(i) + 0.5) * stepW;
    norm += planckRaw(w, k) * cieCMF(w).y * stepW;
  }
  norm /= CMF_Y_NORM;
  return planckRaw(wlNm, k) / max(1e-20, norm);
}

vec4 blackbodySPD4(vec4 wl, float kelvin) {
  float k = clamp(kelvin, 1800.0, 14000.0);
  float norm = 0.0;
  float stepW = LAMBDA_SPAN / 9.0;
  for (int i = 0; i < 9; i++) {
    float w = LAMBDA_MIN + (float(i) + 0.5) * stepW;
    norm += planckRaw(w, k) * cieCMF(w).y * stepW;
  }
  norm /= CMF_Y_NORM;
  float invN = 1.0 / max(1e-20, norm);
  return vec4(
    planckRaw(wl.x, k),
    planckRaw(wl.y, k),
    planckRaw(wl.z, k),
    planckRaw(wl.w, k)
  ) * invN;
}

// -------- Sellmeier Dispersion Equations (glassType: 0=BK7, 1=SF11, 2=Diamond, 3=Water) --------
float sellmeierIOR(float wlNm, int glassType, float dispersionScale) {
  // Optionally scale deviation around 587.6nm reference wavelength for artistic control
  float effWl = mix(587.56, wlNm, dispersionScale);
  effWl = clamp(effWl, 320.0, 900.0);
  float l = effWl * 1e-3;
  float l2 = l * l;
  float n2 = 1.0;
  if (glassType == 0) {
    // Schott N-BK7
    n2 += (1.03961212 * l2) / (l2 - 0.00600069867);
    n2 += (0.231792344 * l2) / (l2 - 0.0200179144);
    n2 += (1.01046945 * l2) / (l2 - 103.560653);
  } else if (glassType == 1) {
    // Schott N-SF11 dense flint glass
    n2 += (1.73759695 * l2) / (l2 - 0.013188707);
    n2 += (0.313747346 * l2) / (l2 - 0.0623068142);
    n2 += (1.89878101 * l2) / (l2 - 155.23629);
  } else if (glassType == 2) {
    // Diamond (Peter 1923)
    n2 += (4.3356 * l2) / (l2 - 0.011236);
    n2 += (0.3306 * l2) / (l2 - 0.030625);
  } else {
    // Water / Soap Base
    n2 += (0.56840277565 * l2) / (l2 - 0.0051018297121);
    n2 += (0.17261773912 * l2) / (l2 - 0.018211539362);
    n2 += (0.02086189578 * l2) / (l2 - 0.026207222932);
  }
  return sqrt(max(1.0, n2));
}

// -------- Physically Smooth Spectral Reflectance Uplifting (bounded [0, 1]) --------
// Uses smooth Gaussian-lobe basis functions in 380..720nm so neutral colors stay flat
// and saturated hues remain vivid & strictly energy-conserving.
float rgbToSpectrum(vec3 rgb, float wl) {
  float t = (wl - 380.0) / 340.0;
  // Normalize into smooth complementary partitions summing closely to 1.0
  float rCurve = smoothstep(0.40, 0.72, t);
  float bCurve = 1.0 - smoothstep(0.18, 0.48, t);
  float gCurve = clamp(1.0 - rCurve - bCurve, 0.0, 1.0);
  // Subtle refinement so mid-yellow/red/green match human perception cleanly
  float sumW = rCurve + gCurve + bCurve;
  float val = (rgb.r * rCurve + rgb.g * gCurve + rgb.b * bCurve) / max(1e-4, sumW);
  // Add gentle neutral white floor preservation when color is near neutral
  float mn = min(rgb.r, min(rgb.g, rgb.b));
  float mx = max(rgb.r, max(rgb.g, rgb.b));
  float sat = mx > 1e-4 ? (mx - mn) / mx : 0.0;
  float flatVal = mix(mn, mx, 0.5);
  return clamp(mix(flatVal, val, clamp(sat * 1.15, 0.0, 1.0)), 0.0, 1.0);
}

vec4 rgbToSpectrum4(vec3 rgb, vec4 wl) {
  return vec4(
    rgbToSpectrum(rgb, wl.x),
    rgbToSpectrum(rgb, wl.y),
    rgbToSpectrum(rgb, wl.z),
    rgbToSpectrum(rgb, wl.w)
  );
}

// -------- Spectral Complex IOR for Conductors (Gold, Copper, Silver) --------
float sampleTab11(float t, float v0, float v1, float v2, float v3, float v4, float v5, float v6, float v7, float v8, float v9, float v10) {
  float f = clamp(t, 0.0, 1.0) * 10.0;
  int idx = int(min(9.0, floor(f)));
  float frac = f - float(idx);
  float a = v0, b = v1;
  if (idx == 0) { a = v0; b = v1; }
  else if (idx == 1) { a = v1; b = v2; }
  else if (idx == 2) { a = v2; b = v3; }
  else if (idx == 3) { a = v3; b = v4; }
  else if (idx == 4) { a = v4; b = v5; }
  else if (idx == 5) { a = v5; b = v6; }
  else if (idx == 6) { a = v6; b = v7; }
  else if (idx == 7) { a = v7; b = v8; }
  else if (idx == 8) { a = v8; b = v9; }
  else { a = v9; b = v10; }
  return mix(a, b, frac);
}

void metalEtaK(float wl, int metalId, out float eta, out float k) {
  float t = (wl - LAMBDA_MIN) / LAMBDA_SPAN;
  if (metalId == 0) {
    // Gold (Au)
    eta = sampleTab11(t, 1.66, 1.54, 1.46, 1.25, 0.72, 0.35, 0.24, 0.19, 0.16, 0.14, 0.13);
    k   = sampleTab11(t, 1.95, 1.94, 1.91, 1.83, 1.97, 2.48, 2.97, 3.39, 3.74, 4.02, 4.26);
  } else if (metalId == 1) {
    // Copper (Cu)
    eta = sampleTab11(t, 1.34, 1.24, 1.18, 1.14, 1.10, 0.90, 0.45, 0.28, 0.23, 0.21, 0.21);
    k   = sampleTab11(t, 2.02, 2.13, 2.27, 2.42, 2.55, 2.66, 2.91, 3.30, 3.67, 4.00, 4.30);
  } else {
    // Silver (Ag)
    eta = sampleTab11(t, 0.05, 0.05, 0.04, 0.05, 0.05, 0.05, 0.05, 0.05, 0.04, 0.04, 0.04);
    k   = sampleTab11(t, 1.86, 2.28, 2.66, 3.00, 3.32, 3.62, 3.91, 4.18, 4.44, 4.68, 4.91);
  }
}

// Exact unpolarized Fresnel reflectance for conductor (air η=1 -> complex η + i*k)
float fresnelConductor(float cosI, float eta, float k) {
  float c = clamp(cosI, 0.0, 1.0);
  float c2 = c * c;
  float s2 = 1.0 - c2;
  float eta2 = eta * eta;
  float k2 = k * k;

  float t0 = eta2 - k2 - s2;
  float a2pb2 = sqrt(max(0.0, t0 * t0 + 4.0 * eta2 * k2));
  float t1 = a2pb2 + c2;
  float a = sqrt(max(0.0, 0.5 * (a2pb2 + t0)));
  float t2 = 2.0 * a * c;
  float rs = (t1 - t2) / max(1e-8, t1 + t2);

  float t3 = c2 * a2pb2 + s2 * s2;
  float t4 = t2 * s2;
  float rp = rs * (t3 - t4) / max(1e-8, t3 + t4);
  return clamp(0.5 * (rs + rp), 0.0, 1.0);
}

vec4 fresnelConductor4(float cosI, vec4 wl, int metalId) {
  if (metalId == 99) return vec4(1.0); // Perfect lossless mirror for white furnace test
  vec4 res;
  float e, k;
  metalEtaK(wl.x, metalId, e, k); res.x = fresnelConductor(cosI, e, k);
  metalEtaK(wl.y, metalId, e, k); res.y = fresnelConductor(cosI, e, k);
  metalEtaK(wl.z, metalId, e, k); res.z = fresnelConductor(cosI, e, k);
  metalEtaK(wl.w, metalId, e, k); res.w = fresnelConductor(cosI, e, k);
  return res;
}

// Exact unpolarized Fresnel reflectance for dielectric (etaI -> etaT)
float fresnelDielectric(float cosI, float etaI, float etaT) {
  float cI = clamp(cosI, 0.0, 1.0);
  float sinT2 = (etaI / etaT) * (etaI / etaT) * max(0.0, 1.0 - cI * cI);
  if (sinT2 >= 1.0) return 1.0; // Total internal reflection!
  float cT = sqrt(max(0.0, 1.0 - sinT2));
  float rs = (etaI * cI - etaT * cT) / max(1e-8, etaI * cI + etaT * cT);
  float rp = (etaT * cI - etaI * cT) / max(1e-8, etaT * cI + etaI * cT);
  return clamp(0.5 * (rs * rs + rp * rp), 0.0, 1.0);
}

// -------- Complex Arithmetic Helpers for Exact Airy Thin-Film Interference --------
vec2 cMul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 cDiv(vec2 a, vec2 b) {
  float d = max(1e-12, dot(b, b));
  return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / d;
}
vec2 cSqrt(vec2 z) {
  float r = length(z);
  float re = sqrt(max(0.0, 0.5 * (r + z.x)));
  float im = (z.y < 0.0 ? -1.0 : 1.0) * sqrt(max(0.0, 0.5 * (r - z.x)));
  return vec2(re, im);
}

// Exact single-layer Airy thin-film reflectance R(λ, cosθ0, d_nm, n0, n1, n2_re, n2_im)
// Automatically handles constructive/destructive interference, all internal film bounces,
// π phase shifts, and TIR / absorbing substrates with exact energy conservation (0 <= R <= 1)!
float thinFilmReflectance(float wlNm, float cosT0, float dNm, float n0, float n1, float n2Re, float n2Im) {
  float c0 = clamp(cosT0, 1e-4, 1.0);
  float s02 = max(0.0, 1.0 - c0 * c0);

  // Snell inside film (n1 is real dielectric)
  float s12 = (n0 * n0 / (n1 * n1)) * s02;
  vec2 c1 = cSqrt(vec2(1.0 - s12, 0.0));

  // Complex substrate n2 = n2Re + i*n2Im
  vec2 cn0 = vec2(n0, 0.0);
  vec2 cn1 = vec2(n1, 0.0);
  vec2 cn2 = vec2(n2Re, n2Im);
  vec2 cn2_2 = cMul(cn2, cn2);
  vec2 c2 = cSqrt(vec2(1.0, 0.0) - cDiv(vec2(n0 * n0 * s02, 0.0), cn2_2));

  // Fresnel amplitude reflection coefficients (s and p polarizations)
  vec2 r01s = cDiv(cn0 * c0 - cMul(cn1, c1), cn0 * c0 + cMul(cn1, c1));
  vec2 r01p = cDiv(cn1 * c0 - cn0 * c1, cn1 * c0 + cn0 * c1);

  vec2 r12s = cDiv(cMul(cn1, c1) - cMul(cn2, c2), cMul(cn1, c1) + cMul(cn2, c2));
  vec2 r12p = cDiv(cMul(cn2, c1) - cMul(cn1, c2), cMul(cn2, c1) + cMul(cn1, c2));

  // Optical phase shift δ = 4π n1 d cosθ1 / λ
  float opd = 2.0 * n1 * dNm;
  vec2 phaseArg = c1 * (TWO_PI * opd / max(1.0, wlNm));
  // e^(i * phaseArg) = e^(-phaseArg.y) * (cos(phaseArg.x) + i sin(phaseArg.x))
  float damp = exp(-max(0.0, phaseArg.y));
  vec2 eip = damp * vec2(cos(phaseArg.x), sin(phaseArg.x));

  vec2 rs = cDiv(r01s + cMul(r12s, eip), vec2(1.0, 0.0) + cMul(cMul(r01s, r12s), eip));
  vec2 rp = cDiv(r01p + cMul(r12p, eip), vec2(1.0, 0.0) + cMul(cMul(r01p, r12p), eip));

  float R = 0.5 * (dot(rs, rs) + dot(rp, rp));
  return clamp(R, 0.0, 1.0);
}

vec4 thinFilmReflectance4(vec4 wl, float cosT0, float dNm, float n0, float n1, float n2Re, float n2Im) {
  return vec4(
    thinFilmReflectance(wl.x, cosT0, dNm, n0, n1, n2Re, n2Im),
    thinFilmReflectance(wl.y, cosT0, dNm, n0, n1, n2Re, n2Im),
    thinFilmReflectance(wl.z, cosT0, dNm, n0, n1, n2Re, n2Im),
    thinFilmReflectance(wl.w, cosT0, dNm, n0, n1, n2Re, n2Im)
  );
}

// -------- GGX Microfacet Distribution, Smith Height-Correlated G2 & VNDF Sampling --------
float ggxD(float NoH, float alpha) {
  float a2 = alpha * alpha;
  float nh2 = NoH * NoH;
  float denom = nh2 * (a2 - 1.0) + 1.0;
  return a2 / max(1e-10, PI * denom * denom);
}

float smithLambda(float NoV, float alpha) {
  float v = clamp(NoV, 1e-5, 1.0);
  float a2 = alpha * alpha;
  float v2 = v * v;
  return 0.5 * (sqrt(1.0 + a2 * (1.0 - v2) / v2) - 1.0);
}

float smithG1(float NoV, float alpha) {
  return 1.0 / (1.0 + smithLambda(NoV, alpha));
}

float smithG2(float NoV, float NoL, float alpha) {
  return 1.0 / (1.0 + smithLambda(NoV, alpha) + smithLambda(NoL, alpha));
}

// Heitz (2018) VNDF importance sampling (isotropic, local frame with N = (0,0,1))
vec3 sampleGGXVNDF_Local(vec3 ve, float alpha, vec2 u) {
  vec3 vh = normalize(vec3(alpha * ve.x, alpha * ve.y, max(1e-5, ve.z)));
  float lensq = vh.x * vh.x + vh.y * vh.y;
  vec3 T1 = lensq > 1e-7 ? vec3(-vh.y, vh.x, 0.0) * inversesqrt(lensq) : vec3(1.0, 0.0, 0.0);
  vec3 T2 = cross(vh, T1);
  float r = sqrt(u.x);
  float phi = TWO_PI * u.y;
  float t1 = r * cos(phi);
  float t2 = r * sin(phi);
  float s = 0.5 * (1.0 + vh.z);
  t2 = (1.0 - s) * sqrt(max(0.0, 1.0 - t1 * t1)) + s * t2;
  vec3 nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * vh;
  return normalize(vec3(alpha * nh.x, alpha * nh.y, max(1e-6, nh.z)));
}

// -------- Procedural 3D Noise for Thin-Film Swirls & Subtle Stone Grain --------
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise2(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}
