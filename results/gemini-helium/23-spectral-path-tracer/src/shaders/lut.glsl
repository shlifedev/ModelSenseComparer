#version 300 es
// GPU precomputation shaders for Kulla-Conty (2017) energy-conserving GGX LUTs.
// LUT_MODE 0: Conductor single-scattering directional albedo E(mu, alpha) [64x64]
// LUT_MODE 1: Conductor average albedo E_avg(alpha) [64x1]
// LUT_MODE 2: Dielectric single-scattering albedo atlas E_enter, E_exit [1024x32] (32 slices of 32x32)
// LUT_MODE 3: Dielectric average albedo atlas E_avg_enter, E_avg_exit [32x32] (n slice x alpha)

out vec4 fragColor;

#ifndef LUT_MODE
#define LUT_MODE 0
#endif

// R2 low-discrepancy sequence (Martin Roberts) for ultra-low variance integration
vec2 r2Seq(int i) {
  float n = float(i) + 0.5;
  return fract(vec2(n * 0.7548776662466927, n * 0.5698402909980532));
}

#if LUT_MODE == 0
void main() {
  float px = gl_FragCoord.x - 0.5;
  float py = gl_FragCoord.y - 0.5;
  float mu = clamp(px / 63.0, 0.002, 0.9999);
  float rough = clamp(py / 63.0, 0.0, 1.0);
  float a = max(0.001, rough * rough);
  vec3 ve = vec3(sqrt(max(0.0, 1.0 - mu * mu)), 0.0, mu);

  float sum = 0.0;
  const int SAMPLES = 1024;
  for (int i = 0; i < SAMPLES; i++) {
    vec2 u = r2Seq(i);
    vec3 m = sampleGGXVNDF_Local(ve, a, u);
    vec3 l = reflect(-ve, m);
    if (l.z > 0.0) {
      float g1 = smithG1(mu, a);
      float g2 = smithG2(mu, l.z, a);
      sum += g2 / max(1e-6, g1);
    }
  }
  float E = rough <= 0.002 ? 1.0 : clamp(sum / float(SAMPLES), 0.0, 1.0);
  fragColor = vec4(E, 0.0, 0.0, 1.0);
}

#elif LUT_MODE == 1
uniform sampler2D uLutE;
void main() {
  int row = int(floor(gl_FragCoord.y));
  float sum = 0.0;
  float wSum = 0.0;
  for (int i = 0; i < 64; i++) {
    float mu = float(i) / 63.0;
    float tw = (i == 0 || i == 63) ? 0.5 : 1.0;
    float E = texelFetch(uLutE, ivec2(i, row), 0).r;
    sum += E * mu * tw;
    wSum += mu * tw;
  }
  float Eavg = clamp(sum / max(1e-6, wSum), 0.0, 1.0);
  fragColor = vec4(Eavg, 0.0, 0.0, 1.0);
}

#elif LUT_MODE == 2
void main() {
  // 1024x32 = 32 slices of n in [1.0, 2.6], each 32 texels wide (mu) x 32 texels tall (roughness)
  int px = int(floor(gl_FragCoord.x));
  int py = int(floor(gl_FragCoord.y));
  int slice = px / 32;
  int muIdx = px - slice * 32;

  float mu = clamp(float(muIdx) / 31.0, 0.004, 0.9999);
  float rough = clamp(float(py) / 31.0, 0.0, 1.0);
  float a = max(0.001, rough * rough);
  float n = mix(1.0, 2.6, float(slice) / 31.0);

  vec3 ve = vec3(sqrt(max(0.0, 1.0 - mu * mu)), 0.0, mu);
  float sumEnter = 0.0;
  float sumExit = 0.0;
  const int SAMPLES = 1024;
  for (int i = 0; i < SAMPLES; i++) {
    vec2 u = r2Seq(i);
    vec3 m = sampleGGXVNDF_Local(ve, a, u);
    float voM = clamp(dot(ve, m), 0.0, 1.0);
    float g1 = smithG1(mu, a);

    // Entering: etaI = 1.0, etaT = n
    {
      float F = fresnelDielectric(voM, 1.0, n);
      vec3 lr = reflect(-ve, m);
      if (lr.z > 0.0) {
        sumEnter += F * (smithG2(mu, lr.z, a) / max(1e-6, g1));
      }
      vec3 lt = refract(-ve, m, 1.0 / n);
      if (dot(lt, lt) > 0.5 && lt.z < 0.0) {
        sumEnter += (1.0 - F) * (smithG2(mu, -lt.z, a) / max(1e-6, g1));
      }
    }

    // Exiting: etaI = n, etaT = 1.0 (handles TIR automatically!)
    {
      float F = fresnelDielectric(voM, n, 1.0);
      vec3 lr = reflect(-ve, m);
      if (lr.z > 0.0) {
        sumExit += F * (smithG2(mu, lr.z, a) / max(1e-6, g1));
      }
      if (F < 0.99999) {
        vec3 lt = refract(-ve, m, n);
        if (dot(lt, lt) > 0.5 && lt.z < 0.0) {
          sumExit += (1.0 - F) * (smithG2(mu, -lt.z, a) / max(1e-6, g1));
        }
      }
    }
  }
  float E_in = (n <= 1.0001 || rough <= 0.002) ? 1.0 : clamp(sumEnter / float(SAMPLES), 0.0, 1.0);
  float E_out = (n <= 1.0001 || rough <= 0.002) ? 1.0 : clamp(sumExit / float(SAMPLES), 0.0, 1.0);
  fragColor = vec4(E_in, E_out, 0.0, 1.0);
}

#elif LUT_MODE == 3
uniform sampler2D uLutDiel;
void main() {
  // 32x32: x = slice (n), y = roughness row
  int slice = int(floor(gl_FragCoord.x));
  int row = int(floor(gl_FragCoord.y));
  float sIn = 0.0, sOut = 0.0, wSum = 0.0;
  for (int i = 0; i < 32; i++) {
    float mu = float(i) / 31.0;
    float tw = (i == 0 || i == 31) ? 0.5 : 1.0;
    vec2 e = texelFetch(uLutDiel, ivec2(slice * 32 + i, row), 0).rg;
    sIn += e.r * mu * tw;
    sOut += e.g * mu * tw;
    wSum += mu * tw;
  }
  fragColor = vec4(
    clamp(sIn / max(1e-6, wSum), 0.0, 1.0),
    clamp(sOut / max(1e-6, wSum), 0.0, 1.0),
    0.0, 1.0
  );
}
#endif
