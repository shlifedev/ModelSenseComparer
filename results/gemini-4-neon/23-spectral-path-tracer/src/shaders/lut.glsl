// GPU Startup Precomputation Shaders for Kulla-Conty Multiple-Scattering LUTs:
// Uses the EXACT same GGX VNDF, G2, and Dielectric Fresnel math as the path tracer!

// @SHADER: lut_metal_e
#version 300 es
precision highp float;
out vec4 outVal;

const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;

float radicalInverseVdC(uint bits) {
  bits = (bits << 16u) | (bits >> 16u);
  bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
  bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
  bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
  bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
  return float(bits) * 2.3283064365386963e-10;
}

float ggxLambda(vec3 w, float alpha) {
  float c = abs(w.z);
  if (c >= 0.99999) return 0.0;
  float s2 = max(0.0, 1.0 - c * c);
  return 0.5 * (-1.0 + sqrt(1.0 + (alpha * alpha * s2) / max(c * c, 1e-10)));
}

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

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float mu = max(0.002, float(p.x) / 63.0);
  float alpha = max(0.002, float(p.y) / 63.0);
  vec3 wo = vec3(sqrt(max(0.0, 1.0 - mu * mu)), 0.0, mu);
  float lo = ggxLambda(wo, alpha);

  const int N = 1024;
  float sumE = 0.0;
  for (int i = 0; i < N; i++) {
    vec2 u = vec2((float(i) + 0.5) / float(N), radicalInverseVdC(uint(i)));
    vec3 h = sampleGGXVNDF(wo, alpha, u);
    vec3 wi = reflect(-wo, h);
    if (wi.z > 0.0) {
      float li = ggxLambda(wi, alpha);
      // G2 / G1(wo) = (1 + lo) / (1 + lo + li)
      sumE += (1.0 + lo) / (1.0 + lo + li);
    }
  }
  float E = clamp(sumE / float(N), 0.0, 1.0);
  outVal = vec4(E, 0.0, 0.0, 1.0);
}

// @SHADER: lut_metal_avg
#version 300 es
precision highp float;
uniform sampler2D uPrev;
out vec4 outVal;

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float E = texelFetch(uPrev, p, 0).r;
  // Trapezoidal integration of 2 * E(mu) * mu dmu over x = 0..63
  float integral = 0.0;
  float h = 1.0 / 63.0;
  for (int x = 0; x < 64; x++) {
    float mu = float(x) * h;
    float ex = texelFetch(uPrev, ivec2(x, p.y), 0).r;
    float w = (x == 0 || x == 63) ? 0.5 : 1.0;
    integral += w * 2.0 * ex * mu * h;
  }
  outVal = vec4(E, clamp(integral, 0.0, 1.0), 0.0, 1.0);
}

// @SHADER: lut_diel_e
#version 300 es
precision highp float;
out vec4 outVal;

const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;

float radicalInverseVdC(uint bits) {
  bits = (bits << 16u) | (bits >> 16u);
  bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
  bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
  bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
  bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
  return float(bits) * 2.3283064365386963e-10;
}

float ggxLambda(vec3 w, float alpha) {
  float c = abs(w.z);
  if (c >= 0.99999) return 0.0;
  float s2 = max(0.0, 1.0 - c * c);
  return 0.5 * (-1.0 + sqrt(1.0 + (alpha * alpha * s2) / max(c * c, 1e-10)));
}

float fresnelDielectric(float cosThetaI, float eta) {
  float cosI = clamp(cosThetaI, 0.0, 1.0);
  float sin2I = max(0.0, 1.0 - cosI * cosI);
  float sin2T = sin2I / (eta * eta);
  if (sin2T >= 1.0) return 1.0;
  float cosT = sqrt(max(0.0, 1.0 - sin2T));
  float rs = (cosI - eta * cosT) / max(cosI + eta * cosT, 1e-8);
  float rp = (eta * cosI - cosT) / max(eta * cosI + cosT, 1e-8);
  return 0.5 * (rs * rs + rp * rp);
}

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

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int slice = p.x >> 5;  // 0..31
  int ix = p.x & 31;     // mu: 0..31
  int iy = p.y;          // alpha: 0..31

  float mu = max(0.002, float(ix) / 31.0);
  float alpha = max(0.002, float(iy) / 31.0);
  bool entering = slice < 16;
  int z = entering ? slice : (slice - 16);
  float nVal = 1.02 + (2.55 - 1.02) * (float(z) / 15.0);
  float eta = entering ? nVal : (1.0 / nVal);

  vec3 wo = vec3(sqrt(max(0.0, 1.0 - mu * mu)), 0.0, mu);
  float lo = ggxLambda(wo, alpha);

  const int N = 512;
  float sumEr = 0.0;
  float sumEt = 0.0;
  for (int i = 0; i < N; i++) {
    vec2 u = vec2((float(i) + 0.5) / float(N), radicalInverseVdC(uint(i)));
    vec3 h = sampleGGXVNDF(wo, alpha, u);
    float woDotH = dot(wo, h);
    float F = fresnelDielectric(woDotH, eta);

    vec3 wr = reflect(-wo, h);
    if (wr.z > 0.0) {
      float lr = ggxLambda(wr, alpha);
      sumEr += F * (1.0 + lo) / (1.0 + lo + lr);
    }

    if (F < 0.999999) {
      vec3 wt = refract(-wo, h, 1.0 / eta);
      if (wt.z < 0.0) {
        // Separable transmission G2 / G1(wo) = G1(-wt)
        float lt = ggxLambda(vec3(wt.x, wt.y, -wt.z), alpha);
        sumEt += (1.0 - F) / (1.0 + lt);
      }
    }
  }

  float Er = clamp(sumEr / float(N), 0.0, 1.0);
  float Et = clamp(sumEt / float(N), 0.0, 1.0);
  float E = clamp(Er + Et, 0.0, 1.0);
  outVal = vec4(E, Er, 0.0, 0.0);
}

// @SHADER: lut_diel_avg
#version 300 es
precision highp float;
uniform sampler2D uPrev;
out vec4 outVal;

float fresnelDielectric(float cosThetaI, float eta) {
  float cosI = clamp(cosThetaI, 0.0, 1.0);
  float sin2I = max(0.0, 1.0 - cosI * cosI);
  float sin2T = sin2I / (eta * eta);
  if (sin2T >= 1.0) return 1.0;
  float cosT = sqrt(max(0.0, 1.0 - sin2T));
  float rs = (cosI - eta * cosT) / max(cosI + eta * cosT, 1e-8);
  float rp = (eta * cosI - cosT) / max(eta * cosI + cosT, 1e-8);
  return 0.5 * (rs * rs + rp * rp);
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int slice = p.x >> 5;
  int sx = slice * 32;
  vec4 cur = texelFetch(uPrev, p, 0);

  bool entering = slice < 16;
  int z = entering ? slice : (slice - 16);
  float nVal = 1.02 + (2.55 - 1.02) * (float(z) / 15.0);
  float eta = entering ? nVal : (1.0 / nVal);

  float h = 1.0 / 31.0;
  float eAvg = 0.0;
  float fAvg = 0.0;
  for (int x = 0; x < 32; x++) {
    float mu = float(x) * h;
    float ex = texelFetch(uPrev, ivec2(sx + x, p.y), 0).r;
    float w = (x == 0 || x == 31) ? 0.5 : 1.0;
    eAvg += w * 2.0 * ex * mu * h;
    fAvg += w * 2.0 * fresnelDielectric(max(0.001, mu), eta) * mu * h;
  }
  outVal = vec4(cur.r, cur.g, clamp(eAvg, 0.0, 1.0), clamp(fAvg, 0.0, 1.0));
}
