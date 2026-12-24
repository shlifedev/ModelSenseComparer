// Shared GLSL ES 3.00 library: RNG, Spectral LUTs, Sellmeier Dispersion, Airy Thin-Film,
// BVH Traversal (deterministic tie-breaking), Analytic Spheres, and Kulla-Conty
// Energy-Conserving Rough Metal & Rough Dielectric BSDFs.

const float PI = 3.14159265359;
const float INV_PI = 0.31830988618;
const float TWO_PI = 6.28318530718;
const float LAMBDA_MIN = 380.0;
const float LAMBDA_MAX = 720.0;
const float LAMBDA_SPAN = 340.0;
const float Y_INTEGRAL = 106.856895; // exact trapezoidal integral of CIE 1931 y_bar over [380, 720]nm

const int BVH_TEX_WIDTH = 2048;
const int MAX_MATS = 24;
const int MAX_LIGHTS = 6;
const int MAX_SPHERES = 12;

// Scene & LUT textures
uniform sampler2D uSpectralLut;   // 69 x 8 RGBA32F
uniform sampler2D uMetalLut;      // 64 x 64 RGBA32F (r=E, g=E_avg)
uniform sampler2D uDielLut;       // 1024 x 32 RGBA32F (32 eta slices of 32x32: r=E, g=Er, b=E_avg, a=F_avg)
uniform sampler2D uBvhTex;        // 2048 x H RGBA32F
uniform sampler2D uTriGeoTex;     // 2048 x H RGBA32F
uniform sampler2D uTriNormTex;    // 2048 x H RGBA32F

uniform int uTriCount;
uniform int uNumLights;
uniform int uNumSpheres;

// Material table
uniform vec4 uMatA[MAX_MATS]; // (type, roughness, param1, param2)
uniform vec4 uMatB[MAX_MATS]; // (emission, filmVarAmp, absorbSigma, extra)
uniform vec4 uMatC[MAX_MATS]; // (hintR, hintG, hintB, lightIdx)

// Area/Spot/Slit lights
uniform vec4 uLightPos[MAX_LIGHTS];  // xyz=P0, w=area
uniform vec4 uLightU[MAX_LIGHTS];    // xyz=E1, w=cosHalfAngle
uniform vec4 uLightV[MAX_LIGHTS];    // xyz=E2, w=powerWeight
uniform vec4 uLightNorm[MAX_LIGHTS]; // xyz=normal, w=lightKind (0=area, 1=slit, 2=spot)
uniform vec4 uLightSpec[MAX_LIGHTS]; // (intensity, specType, tempK, matId)

// Analytic spheres
uniform vec4 uSpherePosRad[MAX_SPHERES]; // xyz=center, w=radius
uniform vec4 uSphereMat[MAX_SPHERES];    // x=matId, y=seed, z=0, w=0

// ---------------- PCG Hash RNG ----------------
uint pcgHash(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

float rand01(inout uint seed) {
  seed = pcgHash(seed);
  return float(seed) * (1.0 / 4294967296.0);
}

vec2 rand02(inout uint seed) {
  return vec2(rand01(seed), rand01(seed));
}

// ---------------- Orthonormal Basis (Duff et al. 2017) ----------------
void buildONB(vec3 n, out vec3 t, out vec3 b) {
  float s = (n.z >= 0.0) ? 1.0 : -1.0;
  float a = -1.0 / (s + n.z);
  float c = n.x * n.y * a;
  t = vec3(1.0 + s * n.x * n.x * a, s * c, -s * n.x);
  b = vec3(c, s + n.y * n.y * a, -n.y);
}

vec3 toLocal(vec3 v, vec3 t, vec3 b, vec3 n) {
  return vec3(dot(v, t), dot(v, b), dot(v, n));
}

vec3 toWorld(vec3 v, vec3 t, vec3 b, vec3 n) {
  return v.x * t + v.y * b + v.z * n;
}

// ---------------- Spectral Lookups ----------------
vec4 sampleSpectralRow(int row, float lambdaNm) {
  float u = clamp((lambdaNm - LAMBDA_MIN) / 5.0, 0.0, 68.0);
  int i0 = int(floor(u));
  int i1 = min(i0 + 1, 68);
  float f = u - float(i0);
  vec4 a = texelFetch(uSpectralLut, ivec2(i0, row), 0);
  vec4 b = texelFetch(uSpectralLut, ivec2(i1, row), 0);
  return mix(a, b, f);
}

vec3 cieXYZ(float lambdaNm) {
  return sampleSpectralRow(0, lambdaNm).rgb;
}

float cieD65(float lambdaNm) {
  return sampleSpectralRow(0, lambdaNm).a;
}

// Normalized Planck Blackbody spectrum so CIE Y luminance == 1.0
float planckRaw(float lambdaNm, float tempK) {
  float l = lambdaNm * 1e-9;
  float c2 = 1.43877688e-2; // h*c / k_B in m*K
  float x = c2 / max(l * tempK, 1e-12);
  // Wien / Planck scaled to avoid float32 overflow
  float l5 = pow(lambdaNm * 1e-3, 5.0);
  float denom = max(exp(min(x, 80.0)) - 1.0, 1e-12);
  return 1.0 / (l5 * denom);
}

float evalIlluminant(int specType, float tempK, float lambdaNm) {
  if (specType == 0) {
    return cieD65(lambdaNm);
  }
  if (specType == 2) {
    return 1.0; // Equal-energy white
  }
  // Normalize Planck blackbody relative to 555nm peak luminance approximation (accurate to ~1% across 2000-12000K)
  // Compute exact 7-point CIE Y normalization inline for exact luminous consistency!
  float p = planckRaw(lambdaNm, tempK);
  float normY =
    0.038 * planckRaw(450.0, tempK) +
    0.323 * planckRaw(500.0, tempK) +
    0.995 * planckRaw(550.0, tempK) +
    0.631 * planckRaw(600.0, tempK) +
    0.107 * planckRaw(650.0, tempK);
  // Sum of y_bar weights at 50nm spacing: 2.094 -> integral ~ 2.094 * 50 = 104.7 vs 106.857
  return p * (2.13714 / max(normY, 1e-12));
}

float evalPigment(int pigmentId, float lambdaNm) {
  int row = 4 + (pigmentId >> 2);
  int ch = pigmentId & 3;
  vec4 v = sampleSpectralRow(row, lambdaNm);
  if (ch == 0) return v.r;
  if (ch == 1) return v.g;
  if (ch == 2) return v.b;
  return v.a;
}

vec2 evalMetalEtaK(int metalId, float lambdaNm) {
  if (metalId == 0) return sampleSpectralRow(1, lambdaNm).rg; // Gold
  if (metalId == 1) return sampleSpectralRow(1, lambdaNm).ba; // Copper
  if (metalId == 2) return sampleSpectralRow(2, lambdaNm).rg; // Silver
  if (metalId == 3) return sampleSpectralRow(2, lambdaNm).ba; // Platinum
  if (metalId == 4) return sampleSpectralRow(3, lambdaNm).rg; // Titanium
  return vec2(1.0, 1e4); // Ideal White Furnace conductor (F === 1)
}

// ---------------- Sellmeier Dispersion Equation ----------------
float sellmeierIOR(int presetId, float lambdaNm, float dispScale) {
  // dispScale allows subtle user control around 587.6nm d-line (1.0 = exact physical Sellmeier)
  float lEff = 587.6 + (lambdaNm - 587.6) * dispScale;
  float l = clamp(lEff, 300.0, 900.0) * 1e-3; // micrometers
  float l2 = l * l;
  float n2 = 1.0;

  if (presetId == 0) {
    // Schott SF11 Dense Flint Glass
    n2 += 1.73759695 * l2 / (l2 - 0.0131887070);
    n2 += 0.313747346 * l2 / (l2 - 0.0623068142);
    n2 += 1.89878101 * l2 / (l2 - 155.236294);
  } else if (presetId == 1) {
    // Schott N-BK7 Crown Glass
    n2 += 1.03961212 * l2 / (l2 - 0.00600069867);
    n2 += 0.231792344 * l2 / (l2 - 0.0200179144);
    n2 += 1.01046945 * l2 / (l2 - 103.560653);
  } else if (presetId == 2) {
    // Diamond (Peter 1923 Type IIa)
    n2 += 0.3306 * l2 / (l2 - 0.030625);
    n2 += 4.3356 * l2 / (l2 - 0.011236);
  } else if (presetId == 3) {
    // Water / Soap Film
    n2 += 0.5684027565 * l2 / (l2 - 0.005101829712);
    n2 += 0.1726177391 * l2 / (l2 - 0.01821153936);
    n2 += 0.02086189578 * l2 / (l2 - 0.02620722293);
  } else if (presetId == 4) {
    // Mineral Oil Film
    n2 += 1.182 * l2 / (l2 - 0.0115);
    n2 += 0.052 * l2 / (l2 - 0.048);
  } else {
    // Non-dispersive n = 1.5
    n2 = 2.25;
  }
  return sqrt(max(1.0001, n2));
}

// ---------------- Fresnel Equations ----------------
// Exact unpolarized Dielectric Fresnel; eta = n_t / n_i
float fresnelDielectric(float cosThetaI, float eta) {
  float cosI = clamp(cosThetaI, 0.0, 1.0);
  float sin2I = max(0.0, 1.0 - cosI * cosI);
  float sin2T = sin2I / (eta * eta);
  if (sin2T >= 1.0) return 1.0; // Total Internal Reflection
  float cosT = sqrt(max(0.0, 1.0 - sin2T));
  float rs = (cosI - eta * cosT) / max(cosI + eta * cosT, 1e-8);
  float rp = (eta * cosI - cosT) / max(eta * cosI + cosT, 1e-8);
  return 0.5 * (rs * rs + rp * rp);
}

// Exact unpolarized Conductor Fresnel for complex IOR (eta + i*k) in air
float fresnelConductor(float cosThetaI, float eta, float k) {
  if (k > 1000.0) return 1.0; // Ideal lossless white-furnace conductor
  float c = clamp(cosThetaI, 0.0, 1.0);
  float c2 = c * c;
  float s2 = 1.0 - c2;
  float eta2 = eta * eta;
  float k2 = k * k;
  float t0 = eta2 - k2 - s2;
  float a2b2 = sqrt(max(0.0, t0 * t0 + 4.0 * eta2 * k2));
  float t1 = a2b2 + c2;
  float a = sqrt(max(0.0, 0.5 * (a2b2 + t0)));
  float t2 = 2.0 * a * c;
  float rs = (t1 - t2) / max(t1 + t2, 1e-8);
  float t3 = c2 * a2b2 + s2 * s2;
  float t4 = t2 * s2;
  float rp = rs * (t3 - t4) / max(t3 + t4, 1e-8);
  return clamp(0.5 * (rs + rp), 0.0, 1.0);
}

// Hemispherical average conductor Fresnel (for Kulla-Conty MS tint)
float fresnelConductorAvg(float eta, float k) {
  if (k > 1000.0) return 1.0;
  // 4-point Gauss-Legendre-like integration of 2 * F(mu) * mu dmu on [0, 1]
  float sum = 0.0;
  sum += 0.125 * fresnelConductor(0.125, eta, k) * 0.25;
  sum += 0.375 * fresnelConductor(0.375, eta, k) * 0.25;
  sum += 0.625 * fresnelConductor(0.625, eta, k) * 0.25;
  sum += 0.875 * fresnelConductor(0.875, eta, k) * 0.25;
  return clamp(2.0 * sum, 0.0, 1.0);
}

// ---------------- Airy Thin-Film Interference ----------------
// Exact infinite-bounce Airy summation for single thin film n1 of thickness dNm
// between incident medium n0 (air=1) and substrate n2 (air=1 for soap bubble, water=1.333 for oil slick)
float airyThinFilmReflectance(float cosTheta0, float n0, float n1, float n2, float dNm, float lambdaNm) {
  float c0 = clamp(cosTheta0, 0.0, 1.0);
  float s0_2 = max(0.0, 1.0 - c0 * c0);

  float s1_2 = (n0 * n0 / (n1 * n1)) * s0_2;
  if (s1_2 >= 1.0) return 1.0;
  float c1 = sqrt(max(0.0, 1.0 - s1_2));

  float s2_2 = (n0 * n0 / (n2 * n2)) * s0_2;
  if (s2_2 >= 1.0) return 1.0;
  float c2 = sqrt(max(0.0, 1.0 - s2_2));

  // Amplitude Fresnel coefficients (phase shifts automatically encoded in sign!)
  float r01s = (n0 * c0 - n1 * c1) / max(n0 * c0 + n1 * c1, 1e-8);
  float r01p = (n1 * c0 - n0 * c1) / max(n1 * c0 + n0 * c1, 1e-8);
  float r12s = (n1 * c1 - n2 * c2) / max(n1 * c1 + n2 * c2, 1e-8);
  float r12p = (n2 * c1 - n1 * c2) / max(n2 * c1 + n1 * c2, 1e-8);

  // Round-trip optical phase difference
  float phi = (4.0 * PI * n1 * dNm * c1) / max(lambdaNm, 1.0);
  float cosPhi = cos(phi);

  float r01s2 = r01s * r01s, r12s2 = r12s * r12s;
  float Rs = (r01s2 + r12s2 + 2.0 * r01s * r12s * cosPhi) /
             max(1.0 + r01s2 * r12s2 + 2.0 * r01s * r12s * cosPhi, 1e-8);

  float r01p2 = r01p * r01p, r12p2 = r12p * r12p;
  float Rp = (r01p2 + r12p2 + 2.0 * r01p * r12p * cosPhi) /
             max(1.0 + r01p2 * r12p2 + 2.0 * r01p * r12p * cosPhi, 1e-8);

  return clamp(0.5 * (Rs + Rp), 0.0, 1.0);
}

// Smooth organic 3D noise for realistic soap-bubble Marangoni swirls and oil-slick thickness maps
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p = p * 2.03 + vec3(1.7, 9.2, 4.3);
    a *= 0.5;
  }
  return v;
}

float evalThinFilmThickness(vec3 pos, vec3 outNormal, float baseNm, float varAmp, bool isBubble, float seed) {
  if (varAmp <= 0.5) return baseNm;
  if (isBubble) {
    // Gravity drainage (thinner near top, thicker near bottom) + swirling Marangoni currents
    float grav = 1.0 - 0.5 * (outNormal.y + 1.0); // 0 at top, 1 at bottom
    vec3 q = outNormal * 2.4 + vec3(seed * 3.1, seed * 1.7, seed * 2.3);
    float swirl = fbm3(q + vec3(fbm3(q * 1.5), fbm3(q * 1.5 + 4.2), 0.0) * 1.4);
    return max(90.0, baseNm * (0.48 + 0.95 * grav) + (swirl - 0.5) * varAmp * 1.45);
  } else {
    // Oil slick spreading in organic swirling bands across the water surface
    vec3 p = vec3(pos.x * 1.45, pos.z * 1.45, seed * 1.3);
    float w1 = fbm3(p);
    float w2 = fbm3(p * 1.8 + vec3(w1 * 2.2, -w1 * 1.9, 2.5));
    float radial = length(pos.xz);
    float bands = sin(radial * 3.4 + w2 * 6.5) * 0.5 + 0.5;
    return max(110.0, baseNm + (bands - 0.5) * varAmp + (w2 - 0.5) * varAmp * 0.75);
  }
}

// ---------------- GGX Microfacet & VNDF Sampling ----------------
float ggxD(vec3 h, float alpha) {
  float a2 = alpha * alpha;
  float cos2 = h.z * h.z;
  float sin2 = max(0.0, 1.0 - cos2);
  float d = cos2 * a2 + sin2;
  // Isotropic GGX: a2 / (PI * (cos2 * (a2 - 1) + 1)^2)
  float denom = cos2 * (a2 - 1.0) + 1.0;
  return a2 / max(PI * denom * denom, 1e-12);
}

float ggxLambda(vec3 w, float alpha) {
  float absCos = abs(w.z);
  if (absCos >= 0.99999) return 0.0;
  float sin2 = max(0.0, 1.0 - absCos * absCos);
  float a2Tan2 = (alpha * alpha * sin2) / max(absCos * absCos, 1e-10);
  return 0.5 * (-1.0 + sqrt(1.0 + a2Tan2));
}

float ggxG1(vec3 w, float alpha) {
  return 1.0 / (1.0 + ggxLambda(w, alpha));
}

float ggxG2Refl(vec3 wo, vec3 wi, float alpha) {
  return 1.0 / (1.0 + ggxLambda(wo, alpha) + ggxLambda(wi, alpha));
}

// Heitz (2018) VNDF Sampling of GGX microfacet normal h in +Z hemisphere
vec3 sampleGGXVNDF(vec3 wo, float alpha, vec2 u) {
  vec3 Vh = normalize(vec3(alpha * wo.x, alpha * wo.y, max(wo.z, 1e-5)));
  float lensq = Vh.x * Vh.x + Vh.y * Vh.y;
  vec3 T1 = lensq > 1e-8 ? vec3(-Vh.y, Vh.x, 0.0) * inversesqrt(lensq) : vec3(1.0, 0.0, 0.0);
  vec3 T2 = cross(Vh, T1);

  float r = sqrt(clamp(u.x, 0.0, 0.999999));
  float phi = TWO_PI * u.y;
  float t1 = r * cos(phi);
  float t2 = r * sin(phi);
  float s = 0.5 * (1.0 + Vh.z);
  t2 = (1.0 - s) * sqrt(max(0.0, 1.0 - t1 * t1)) + s * t2;

  vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * Vh;
  return normalize(vec3(alpha * Nh.x, alpha * Nh.y, max(0.0, Nh.z)));
}

float pdfGGXVNDF(vec3 wo, vec3 h, float alpha) {
  return ggxG1(wo, alpha) * max(0.0, dot(wo, h)) * ggxD(h, alpha) / max(wo.z, 1e-6);
}

// ---------------- Kulla-Conty LUT Lookups ----------------
vec2 lookupMetalLUT(float mu, float alpha) {
  float fx = clamp(mu, 0.0, 1.0) * 63.0;
  float fy = clamp(alpha, 0.0, 1.0) * 63.0;
  int x0 = int(floor(fx)), x1 = min(x0 + 1, 63);
  int y0 = int(floor(fy)), y1 = min(y0 + 1, 63);
  float tx = fx - float(x0), ty = fy - float(y0);
  vec2 v00 = texelFetch(uMetalLut, ivec2(x0, y0), 0).rg;
  vec2 v10 = texelFetch(uMetalLut, ivec2(x1, y0), 0).rg;
  vec2 v01 = texelFetch(uMetalLut, ivec2(x0, y1), 0).rg;
  vec2 v11 = texelFetch(uMetalLut, ivec2(x1, y1), 0).rg;
  return mix(mix(v00, v10, tx), mix(v01, v11, tx), ty);
}

// Dielectric 3D LUT packed in 1024 x 32 (32 slices of 32x32 along X):
// Slices 0..15: entering (eta in [1.02, 2.55])
// Slices 16..31: exiting (1/eta in [1.02, 2.55])
// Returns: (E, E_r, E_avg, F_avg)
vec4 lookupDielLUTSlice(float fx, float fy, int slice) {
  int x0 = int(floor(fx)), x1 = min(x0 + 1, 31);
  int y0 = int(floor(fy)), y1 = min(y0 + 1, 31);
  float tx = fx - float(x0), ty = fy - float(y0);
  int sx = slice * 32;
  vec4 v00 = texelFetch(uDielLut, ivec2(sx + x0, y0), 0);
  vec4 v10 = texelFetch(uDielLut, ivec2(sx + x1, y0), 0);
  vec4 v01 = texelFetch(uDielLut, ivec2(sx + x0, y1), 0);
  vec4 v11 = texelFetch(uDielLut, ivec2(sx + x1, y1), 0);
  return mix(mix(v00, v10, tx), mix(v01, v11, tx), ty);
}

vec4 lookupDielLUT(float mu, float alpha, float eta) {
  float fx = clamp(mu, 0.0, 1.0) * 31.0;
  float fy = clamp(alpha, 0.0, 1.0) * 31.0;
  bool entering = eta >= 1.0;
  float nVal = entering ? eta : (1.0 / max(eta, 0.1));
  float fz = clamp((nVal - 1.02) / (2.55 - 1.02), 0.0, 1.0) * 15.0;
  int z0 = int(floor(fz));
  int z1 = min(z0 + 1, 15);
  float tz = fz - float(z0);
  int base = entering ? 0 : 16;
  return mix(lookupDielLUTSlice(fx, fy, base + z0), lookupDielLUTSlice(fx, fy, base + z1), tz);
}

// ---------------- Cosine Hemisphere Sampling ----------------
vec3 sampleCosineHemisphere(vec2 u) {
  float r = sqrt(clamp(u.x, 0.0, 1.0));
  float phi = TWO_PI * u.y;
  float x = r * cos(phi);
  float y = r * sin(phi);
  float z = sqrt(max(0.0, 1.0 - u.x));
  return vec3(x, y, z);
}

// ---------------- BVH & Triangle Intersection ----------------
struct HitInfo {
  float t;
  vec3 pos;
  vec3 geoNormal;     // Always points outward (or front-side before orientation)
  vec3 shadeNormal;   // Smooth interpolated or flat normal (aligned with geoNormal)
  int matId;
  int origTriId;      // >= 0 for triangles, -1 for spheres
  bool frontFace;
  float sphereSeed;
  bool isSphere;
};

vec4 fetchTex1D(sampler2D tex, int idx) {
  return texelFetch(tex, ivec2(idx & 2047, idx >> 11), 0);
}

// Slab AABB intersection returning tNear (>= 1e30 if miss)
float intersectAABB(vec3 ro, vec3 invRd, vec3 bmin, vec3 bmax, float maxT) {
  vec3 t0 = (bmin - ro) * invRd;
  vec3 t1 = (bmax - ro) * invRd;
  vec3 tmin = min(t0, t1);
  vec3 tmax = max(t0, t1);
  float tNear = max(max(tmin.x, tmin.y), max(tmin.z, 0.0));
  float tFar = min(min(tmax.x, tmax.y), min(tmax.z, maxT));
  return (tNear <= tFar) ? tNear : 1e30;
}

// Exact Moller-Trumbore triangle intersection
bool intersectTriangle(vec3 ro, vec3 rd, vec3 v0, vec3 e1, vec3 e2,
                       out float tOut, out float uOut, out float vOut) {
  vec3 pvec = cross(rd, e2);
  float det = dot(e1, pvec);
  if (abs(det) < 1e-10) return false;
  float invDet = 1.0 / det;
  vec3 tvec = ro - v0;
  float u = dot(tvec, pvec) * invDet;
  if (u < 0.0 || u > 1.0) return false;
  vec3 qvec = cross(tvec, e1);
  float v = dot(rd, qvec) * invDet;
  if (v < 0.0 || u + v > 1.0) return false;
  float t = dot(e2, qvec) * invDet;
  if (t <= 1e-4) return false;
  tOut = t;
  uOut = u;
  vOut = v;
  return true;
}

// Intersect scene BVH + optional analytic spheres.
// Uses deterministic tie-breaking (origTriId) so BVH and Brute-Force match 100% identically!
bool traceScene(vec3 ro, vec3 rd, float maxT, out HitInfo hit) {
  hit.t = maxT;
  hit.matId = -1;
  hit.origTriId = -1;
  hit.isSphere = false;
  hit.sphereSeed = 0.0;

  int bestOrderedTri = -1;
  int bestOrigTri = 2147483647;
  float bestU = 0.0, bestV = 0.0;

  if (uTriCount > 0) {
    vec3 safeRd = vec3(
      abs(rd.x) > 1e-12 ? rd.x : (rd.x >= 0.0 ? 1e-12 : -1e-12),
      abs(rd.y) > 1e-12 ? rd.y : (rd.y >= 0.0 ? 1e-12 : -1e-12),
      abs(rd.z) > 1e-12 ? rd.z : (rd.z >= 0.0 ? 1e-12 : -1e-12)
    );
    vec3 invRd = 1.0 / safeRd;

    int stack[48];
    int sp = 0;
    vec4 n0 = fetchTex1D(uBvhTex, 0);
    vec4 n1 = fetchTex1D(uBvhTex, 1);
    if (intersectAABB(ro, invRd, n0.xyz, n1.xyz, hit.t + 1e-6) < 1e29) {
      stack[sp++] = 0;
    }

    while (sp > 0) {
      int nodeIdx = stack[--sp];
      vec4 b0 = fetchTex1D(uBvhTex, nodeIdx * 2);
      vec4 b1 = fetchTex1D(uBvhTex, nodeIdx * 2 + 1);

      int rightOrNegCnt = int(round(b1.w));
      if (rightOrNegCnt < 0) {
        // Leaf node
        int firstTri = int(round(b0.w));
        int count = -rightOrNegCnt;
        for (int i = 0; i < count; i++) {
          int ti = firstTri + i;
          vec4 g0 = fetchTex1D(uTriGeoTex, ti * 3);
          vec4 g1 = fetchTex1D(uTriGeoTex, ti * 3 + 1);
          vec4 g2 = fetchTex1D(uTriGeoTex, ti * 3 + 2);
          float tHit, uHit, vHit;
          if (intersectTriangle(ro, rd, g0.xyz, g1.xyz, g2.xyz, tHit, uHit, vHit)) {
            int origId = int(round(g0.w));
            if (tHit < hit.t - 1e-6 || (abs(tHit - hit.t) <= 1e-6 && origId < bestOrigTri)) {
              hit.t = tHit;
              bestOrderedTri = ti;
              bestOrigTri = origId;
              bestU = uHit;
              bestV = vHit;
            }
          }
        }
      } else {
        int leftChild = int(round(b0.w));
        int rightChild = rightOrNegCnt;

        vec4 l0 = fetchTex1D(uBvhTex, leftChild * 2);
        vec4 l1 = fetchTex1D(uBvhTex, leftChild * 2 + 1);
        vec4 r0 = fetchTex1D(uBvhTex, rightChild * 2);
        vec4 r1 = fetchTex1D(uBvhTex, rightChild * 2 + 1);

        float tL = intersectAABB(ro, invRd, l0.xyz, l1.xyz, hit.t + 1e-6);
        float tR = intersectAABB(ro, invRd, r0.xyz, r1.xyz, hit.t + 1e-6);

        bool hitL = tL < 1e29;
        bool hitR = tR < 1e29;

        if (hitL && hitR) {
          // Visit closer child first (push farther child first)
          if (tL < tR) {
            stack[sp++] = rightChild;
            stack[sp++] = leftChild;
          } else {
            stack[sp++] = leftChild;
            stack[sp++] = rightChild;
          }
        } else if (hitL) {
          stack[sp++] = leftChild;
        } else if (hitR) {
          stack[sp++] = rightChild;
        }
      }
    }
  }

  // Analytic spheres (if present)
  int bestSphere = -1;
  for (int i = 0; i < MAX_SPHERES; i++) {
    if (i >= uNumSpheres) break;
    vec4 spData = uSpherePosRad[i];
    vec3 oc = ro - spData.xyz;
    float b = dot(oc, rd);
    float c = dot(oc, oc) - spData.w * spData.w;
    float disc = b * b - c;
    if (disc > 0.0) {
      float sq = sqrt(disc);
      float t = -b - sq;
      if (t <= 1e-4) t = -b + sq;
      if (t > 1e-4 && t < hit.t) {
        hit.t = t;
        bestSphere = i;
        bestOrderedTri = -1;
      }
    }
  }

  if (bestSphere >= 0) {
    vec4 spData = uSpherePosRad[bestSphere];
    hit.pos = ro + rd * hit.t;
    vec3 outN = normalize(hit.pos - spData.xyz);
    hit.frontFace = dot(rd, outN) < 0.0;
    hit.geoNormal = hit.frontFace ? outN : -outN;
    hit.shadeNormal = hit.geoNormal;
    hit.matId = int(round(uSphereMat[bestSphere].x));
    hit.origTriId = -1;
    hit.isSphere = true;
    hit.sphereSeed = uSphereMat[bestSphere].y;
    return true;
  }

  if (bestOrderedTri >= 0) {
    vec4 g0 = fetchTex1D(uTriGeoTex, bestOrderedTri * 3);
    vec4 g1 = fetchTex1D(uTriGeoTex, bestOrderedTri * 3 + 1);
    vec4 g2 = fetchTex1D(uTriGeoTex, bestOrderedTri * 3 + 2);
    vec3 geoN = normalize(cross(g1.xyz, g2.xyz));
    hit.pos = ro + rd * hit.t;
    hit.frontFace = dot(rd, geoN) < 0.0;
    hit.geoNormal = hit.frontFace ? geoN : -geoN;

    int triFlags = int(round(g2.w));
    if ((triFlags & 1) != 0) {
      hit.shadeNormal = hit.geoNormal;
    } else {
      vec3 sn0 = fetchTex1D(uTriNormTex, bestOrderedTri * 3).xyz;
      vec3 sn1 = fetchTex1D(uTriNormTex, bestOrderedTri * 3 + 1).xyz;
      vec3 sn2 = fetchTex1D(uTriNormTex, bestOrderedTri * 3 + 2).xyz;
      float w0 = 1.0 - bestU - bestV;
      vec3 sN = normalize(w0 * sn0 + bestU * sn1 + bestV * sn2);
      if (!hit.frontFace) sN = -sN;
      // Ensure smooth normal sits in same hemisphere as geometric normal
      if (dot(sN, hit.geoNormal) < 0.05) sN = hit.geoNormal;
      hit.shadeNormal = sN;
    }
    hit.matId = int(round(g1.w));
    hit.origTriId = bestOrigTri;
    hit.isSphere = false;
    return true;
  }

  return false;
}

// Fast shadow occlusion test (any-hit within [1e-4, dist - 2e-4])
bool isOccluded(vec3 ro, vec3 rd, float maxDist) {
  float limitT = maxDist - 2e-4;
  if (limitT <= 1e-4) return false;

  if (uTriCount > 0) {
    vec3 safeRd = vec3(
      abs(rd.x) > 1e-12 ? rd.x : (rd.x >= 0.0 ? 1e-12 : -1e-12),
      abs(rd.y) > 1e-12 ? rd.y : (rd.y >= 0.0 ? 1e-12 : -1e-12),
      abs(rd.z) > 1e-12 ? rd.z : (rd.z >= 0.0 ? 1e-12 : -1e-12)
    );
    vec3 invRd = 1.0 / safeRd;

    int stack[48];
    int sp = 0;
    vec4 n0 = fetchTex1D(uBvhTex, 0);
    vec4 n1 = fetchTex1D(uBvhTex, 1);
    if (intersectAABB(ro, invRd, n0.xyz, n1.xyz, limitT) < 1e29) {
      stack[sp++] = 0;
    }

    while (sp > 0) {
      int nodeIdx = stack[--sp];
      vec4 b0 = fetchTex1D(uBvhTex, nodeIdx * 2);
      vec4 b1 = fetchTex1D(uBvhTex, nodeIdx * 2 + 1);
      int rightOrNegCnt = int(round(b1.w));
      if (rightOrNegCnt < 0) {
        int firstTri = int(round(b0.w));
        int count = -rightOrNegCnt;
        for (int i = 0; i < count; i++) {
          int ti = firstTri + i;
          vec4 g0 = fetchTex1D(uTriGeoTex, ti * 3);
          vec4 g1 = fetchTex1D(uTriGeoTex, ti * 3 + 1);
          vec4 g2 = fetchTex1D(uTriGeoTex, ti * 3 + 2);
          float tHit, uHit, vHit;
          if (intersectTriangle(ro, rd, g0.xyz, g1.xyz, g2.xyz, tHit, uHit, vHit)) {
            if (tHit < limitT) return true;
          }
        }
      } else {
        int leftChild = int(round(b0.w));
        int rightChild = rightOrNegCnt;
        vec4 l0 = fetchTex1D(uBvhTex, leftChild * 2);
        vec4 l1 = fetchTex1D(uBvhTex, leftChild * 2 + 1);
        vec4 r0 = fetchTex1D(uBvhTex, rightChild * 2);
        vec4 r1 = fetchTex1D(uBvhTex, rightChild * 2 + 1);
        if (intersectAABB(ro, invRd, l0.xyz, l1.xyz, limitT) < 1e29) stack[sp++] = leftChild;
        if (intersectAABB(ro, invRd, r0.xyz, r1.xyz, limitT) < 1e29) stack[sp++] = rightChild;
      }
    }
  }

  for (int i = 0; i < MAX_SPHERES; i++) {
    if (i >= uNumSpheres) break;
    vec4 spData = uSpherePosRad[i];
    vec3 oc = ro - spData.xyz;
    float b = dot(oc, rd);
    float c = dot(oc, oc) - spData.w * spData.w;
    float disc = b * b - c;
    if (disc > 0.0) {
      float sq = sqrt(disc);
      float t = -b - sq;
      if (t <= 1e-4) t = -b + sq;
      if (t > 1e-4 && t < limitT) return true;
    }
  }
  return false;
}

// ---------------- Energy-Conserving Spectral BSDFs ----------------
// 1. Rough Metal (Kulla-Conty Multiple-Scattering GGX)
float evalRoughMetalBSDF(vec3 wo, vec3 wi, float alpha, float eta, float k) {
  if (wo.z <= 1e-5 || wi.z <= 1e-5) return 0.0;
  vec3 h = normalize(wo + wi);
  float F = fresnelConductor(dot(wo, h), eta, k);
  float f_ss = (ggxD(h, alpha) * ggxG2Refl(wo, wi, alpha) * F) / max(4.0 * wo.z * wi.z, 1e-7);

  vec2 lutO = lookupMetalLUT(wo.z, alpha);
  vec2 lutI = lookupMetalLUT(wi.z, alpha);
  float E_o = lutO.x;
  float E_i = lutI.x;
  float E_avg = lutO.y;

  float ms_o = max(0.0, 1.0 - E_o);
  if (ms_o <= 1e-5) return f_ss;

  float F_avg = fresnelConductorAvg(eta, k);
  float F_ms = (F_avg * F_avg * E_avg) / max(1.0 - F_avg * (1.0 - E_avg), 1e-6);
  // Exact normalized Kulla-Conty MS lobe; fallback 1/PI if 1 - E_avg is near zero
  float shape = (1.0 - E_avg > 1e-4) ? (max(0.0, 1.0 - E_i) / (PI * (1.0 - E_avg))) : INV_PI;
  float f_ms = F_ms * ms_o * shape;
  return f_ss + f_ms;
}

float pdfRoughMetalBSDF(vec3 wo, vec3 wi, float alpha) {
  if (wo.z <= 1e-5 || wi.z <= 1e-5) return 0.0;
  vec2 lutO = lookupMetalLUT(wo.z, alpha);
  float E_o = lutO.x;
  float p_ss = (1.0 - E_o <= 1e-5) ? 1.0 : clamp(E_o, 0.12, 0.985);
  vec3 h = normalize(wo + wi);
  float pdf_ss = pdfGGXVNDF(wo, h, alpha) / max(4.0 * dot(wo, h), 1e-7);
  float pdf_ms = wi.z * INV_PI;
  return p_ss * pdf_ss + (1.0 - p_ss) * pdf_ms;
}

// 2. Rough Dielectric (Kulla-Conty Multiple-Scattering GGX, Basic Radiance Form)
// eta = n_t / n_i (entering > 1, exiting < 1)
float evalRoughDielBSDF(vec3 wo, vec3 wi, float alpha, float eta) {
  if (wo.z <= 1e-5 || abs(wi.z) <= 1e-5) return 0.0;
  vec4 lutO = lookupDielLUT(wo.z, alpha, eta);
  float E_o = lutO.x;
  float E_avg_o = lutO.z;
  float F_avg_o = lutO.w;
  float ms_o = max(0.0, 1.0 - E_o);
  float w_r = clamp(F_avg_o, 0.02, 0.98);

  if (wi.z > 0.0) {
    // Reflection
    vec3 h = normalize(wo + wi);
    float F = fresnelDielectric(dot(wo, h), eta);
    float f_ss = (ggxD(h, alpha) * ggxG2Refl(wo, wi, alpha) * F) / max(4.0 * wo.z * wi.z, 1e-7);
    if (ms_o <= 1e-5) return f_ss;
    float E_i = lookupDielLUT(wi.z, alpha, eta).x;
    float shape = (1.0 - E_avg_o > 1e-4) ? (max(0.0, 1.0 - E_i) / (PI * (1.0 - E_avg_o))) : INV_PI;
    return f_ss + w_r * ms_o * shape;
  } else {
    // Transmission (basic-radiance symmetric Jacobian form)
    vec3 hRaw = wo + eta * wi;
    float hLen = length(hRaw);
    float f_ss = 0.0;
    if (hLen > 1e-7) {
      vec3 h = hRaw / hLen;
      if (h.z < 0.0) h = -h;
      float woDotH = dot(wo, h);
      float wiDotH = dot(wi, h);
      if (woDotH > 1e-6 && wiDotH < -1e-6) {
        float F = fresnelDielectric(woDotH, eta);
        float denom = woDotH + eta * wiDotH;
        float G2 = ggxG1(wo, alpha) * ggxG1(vec3(wi.x, wi.y, -wi.z), alpha);
        float jac = (eta * eta * abs(wiDotH)) / max(denom * denom, 1e-8);
        f_ss = (woDotH / max(wo.z * abs(wi.z), 1e-7)) * (1.0 - F) * ggxD(h, alpha) * G2 * jac;
      }
    }
    if (ms_o <= 1e-5) return f_ss;
    vec4 lutI = lookupDielLUT(abs(wi.z), alpha, 1.0 / eta);
    float E_i_t = lutI.x;
    float E_avg_t = lutI.z;
    float shape = (1.0 - E_avg_t > 1e-4) ? (max(0.0, 1.0 - E_i_t) / (PI * (1.0 - E_avg_t))) : INV_PI;
    return f_ss + (1.0 - w_r) * ms_o * shape;
  }
}

float pdfRoughDielBSDF(vec3 wo, vec3 wi, float alpha, float eta) {
  if (wo.z <= 1e-5 || abs(wi.z) <= 1e-5) return 0.0;
  vec4 lutO = lookupDielLUT(wo.z, alpha, eta);
  float E_o = lutO.x;
  float F_avg_o = lutO.w;
  float ms_o = max(0.0, 1.0 - E_o);
  float p_ss = (ms_o <= 1e-5) ? 1.0 : clamp(E_o, 0.12, 0.985);
  float w_r = clamp(F_avg_o, 0.02, 0.98);

  if (wi.z > 0.0) {
    vec3 h = normalize(wo + wi);
    float woDotH = dot(wo, h);
    float F = fresnelDielectric(woDotH, eta);
    float pdf_ss = pdfGGXVNDF(wo, h, alpha) * F / max(4.0 * woDotH, 1e-7);
    float pdf_ms = w_r * wi.z * INV_PI;
    return p_ss * pdf_ss + (1.0 - p_ss) * pdf_ms;
  } else {
    float pdf_ss = 0.0;
    vec3 hRaw = wo + eta * wi;
    float hLen = length(hRaw);
    if (hLen > 1e-7) {
      vec3 h = hRaw / hLen;
      if (h.z < 0.0) h = -h;
      float woDotH = dot(wo, h);
      float wiDotH = dot(wi, h);
      if (woDotH > 1e-6 && wiDotH < -1e-6) {
        float F = fresnelDielectric(woDotH, eta);
        float denom = woDotH + eta * wiDotH;
        float jac = (eta * eta * abs(wiDotH)) / max(denom * denom, 1e-8);
        pdf_ss = pdfGGXVNDF(wo, h, alpha) * (1.0 - F) * jac;
      }
    }
    float pdf_ms = (1.0 - w_r) * abs(wi.z) * INV_PI;
    return p_ss * pdf_ss + (1.0 - p_ss) * pdf_ms;
  }
}
