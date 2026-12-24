// Physically based Hillaire (EGSR 2020) Atmosphere LUT Precomputation.
// Computes:
//  - Transmittance LUT (256x64, RGBA16F): Rayleigh + Mie + Ozone optical depth
//  - Multi-Scattering LUT (32x32, RGBA16F): Infinite-order isotropic bounce scattering
// Uses exact kilometers (R = 6000 km, Atmo = 6100 km) for clean Float32 precision.

export const ATMO_GLSL_COMMON = `
const float R_EARTH = 6000.0;        // km
const float R_ATMO_KM = 6100.0;      // km (100 km atmosphere)
const float ATMO_H = 100.0;          // km

const float HR = 8.0;                // Rayleigh scale height (km)
const float HM = 1.2;                // Mie scale height (km)
const float MIE_G = 0.80;            // Mie forward scattering anisotropy

// Physically based extinction/scattering coefficients (per km)
const vec3 BETA_R_SCAT = vec3(5.802e-3, 13.558e-3, 33.100e-3);
const float BETA_M_SCAT = 3.996e-3;
const float BETA_M_ABS  = 4.400e-3;
const vec3 BETA_O_ABS  = vec3(0.650e-3, 1.881e-3, 0.085e-3);

const vec3 GROUND_ALBEDO = vec3(0.16, 0.20, 0.26);
const vec3 SUN_ILLUM = vec3(1.0, 0.985, 0.96) * 19.0;

const float PI_A = 3.14159265358979323846;

void getMediumParams(float h, out vec3 scatR, out float scatM, out vec3 ext) {
  float hc = max(0.0, h);
  float dR = exp(-hc / HR);
  float dM = exp(-hc / HM);
  // Ozone tent profile peaked at 25 km, half-width 15 km (Chappuis band)
  float dO = max(0.0, 1.0 - abs(hc - 25.0) / 15.0);
  scatR = BETA_R_SCAT * dR;
  scatM = BETA_M_SCAT * dM;
  ext = scatR + (BETA_M_SCAT + BETA_M_ABS) * dM + BETA_O_ABS * dO;
}

float rayleighPhase(float cosTheta) {
  return (3.0 / (16.0 * PI_A)) * (1.0 + cosTheta * cosTheta);
}

float miePhase(float cosTheta, float g) {
  float g2 = g * g;
  float denom = max(1e-4, 1.0 + g2 - 2.0 * g * cosTheta);
  return (3.0 / (8.0 * PI_A)) * ((1.0 - g2) * (1.0 + cosTheta * cosTheta)) / ((2.0 + g2) * pow(denom, 1.5));
}

// Standard ray-sphere intersection from p along unit d (used for LUTs & far sample points)
vec2 raySphereKm(vec3 p, vec3 d, float radius) {
  float b = dot(p, d);
  float c = dot(p, p) - radius * radius;
  float disc = b * b - c;
  if (disc < 0.0) return vec2(-1.0, -1.0);
  float s = sqrt(disc);
  return vec2(-b - s, -b + s);
}

// Cancellation-free height along ray from camera (km)
float sampleAltKm(vec3 camUp, float camAltKm, vec3 rd, float tKm) {
  if (camAltKm < 120.0 && tKm < 600.0) {
    float u = dot(camUp, rd);
    float dR = camAltKm + tKm * u + (tKm * tKm) / (2.0 * R_EARTH) + (camAltKm * tKm * u) / R_EARTH;
    return max(0.0, dR - (dR * dR) / (2.0 * R_EARTH));
  }
  vec3 p = camUp * (R_EARTH + camAltKm) + rd * tKm;
  return max(0.0, length(p) - R_EARTH);
}

// Parameterize Transmittance LUT UV <-> (r, mu) following Bruneton (2008) / Hillaire (2020)
vec2 transUvFromRMu(float r, float mu) {
  float H = sqrt(max(0.0, R_ATMO_KM * R_ATMO_KM - R_EARTH * R_EARTH));
  float rho = sqrt(max(0.0, r * r - R_EARTH * R_EARTH));
  float disc = r * r * (mu * mu - 1.0) + R_ATMO_KM * R_ATMO_KM;
  float d = max(0.0, (-r * mu + sqrt(max(0.0, disc))));
  float dMin = R_ATMO_KM - r;
  float dMax = rho + H;
  float xMu = (d - dMin) / max(1e-5, dMax - dMin);
  float xR = rho / H;
  return clamp(vec2(xMu, xR), vec2(0.002), vec2(0.998));
}

vec3 sampleTransmittance(sampler2D tLUT, float r, float mu) {
  return texture(tLUT, transUvFromRMu(clamp(r, R_EARTH + 0.001, R_ATMO_KM - 0.001), clamp(mu, -1.0, 1.0))).rgb;
}

// Sample transmittance checking planetary horizon occlusion cleanly (enables razor-sharp Earth's shadow!)
vec3 sampleTransmittanceShadowed(sampler2D tLUT, float r, float mu) {
  float rClamped = max(r, R_EARTH + 0.001);
  // Horizon cosine: ray hits solid planet if mu < -sqrt(1 - (R/r)^2)
  float sinH = min(1.0, R_EARTH / rClamped);
  float cosH = -sqrt(max(0.0, 1.0 - sinH * sinH));
  if (mu < cosH - 0.003) return vec3(0.0);
  // Soft angular solar disk penumbra (~0.5 deg ~ 0.0046 in cos near horizon)
  float sunVis = smoothstep(cosH - 0.0025, cosH + 0.0045, mu);
  return sampleTransmittance(tLUT, rClamped, max(mu, cosH + 0.001)) * sunVis;
}

vec3 sampleMultiScatter(sampler2D msLUT, float h, float muSun) {
  vec2 uv = vec2(muSun * 0.5 + 0.5, clamp(h / ATMO_H, 0.0, 1.0));
  return texture(msLUT, clamp(uv, vec2(0.01), vec2(0.99))).rgb;
}

// Unified single-scattering + multi-scattering integral from camera along rd over [t0, t1] (km).
// Uses exact Float64-assisted camera horizon parameters for jitter-free 2m -> 100,000km precision.
void integrateAtmosphere(
  vec3 camUp,
  float camAltKm,
  vec3 rd,
  vec3 sunDir,
  float t0,
  float t1,
  int steps,
  sampler2D tLUT,
  sampler2D msLUT,
  float jitter,
  out vec3 outScatter,
  out vec3 outTrans
) {
  outScatter = vec3(0.0);
  outTrans = vec3(1.0);
  if (t1 <= t0) return;

  float dt = (t1 - t0) / float(steps);
  float cosTheta = dot(rd, sunDir);
  float pR = rayleighPhase(cosTheta);
  float pM = miePhase(cosTheta, MIE_G);

  // Sample in world direction relative to planet center (safe even at small t because camUp is unit)
  float camR = R_EARTH + camAltKm;
  vec3 camP = camUp * camR;

  vec3 throughput = vec3(1.0);
  vec3 accum = vec3(0.0);

  // Exponentially cluster slightly toward camera when grazing low altitudes so horizon & Earth's shadow are silky smooth
  for (int i = 0; i < 40; i++) {
    if (i >= steps) break;
    float sNext = (float(i + 1)) / float(steps);
    float sPrev = (float(i)) / float(steps);
    // Mild non-linear warp when near ground looking far (guard x==0 for GLSL pow())
    float power = (camAltKm < 30.0 && (t1 - t0) > 60.0) ? 1.55 : 1.0;
    float pPrev = sPrev <= 0.0 ? 0.0 : pow(sPrev, power);
    float pNext = pow(sNext, power);
    float tA = mix(t0, t1, pPrev);
    float tB = mix(t0, t1, pNext);
    float stepLen = tB - tA;
    float t = mix(tA, tB, jitter);

    float h = sampleAltKm(camUp, camAltKm, rd, t);
    if (h > ATMO_H) continue;

    vec3 scatR; float scatM; vec3 ext;
    getMediumParams(h, scatR, scatM, ext);

    // Direction from planet center to sample point
    float rSample = R_EARTH + h;
    // Compute normalized radial up cleanly (use chord offset accurately at ground level)
    vec3 pLocal = camUp * camAltKm + rd * t;
    vec3 nUp = normalize(camUp * R_EARTH + pLocal);
    float muSun = dot(nUp, sunDir);

    vec3 tSun = sampleTransmittanceShadowed(tLUT, rSample, muSun);
    vec3 ms = sampleMultiScatter(msLUT, h, muSun);

    vec3 sPhase = scatR * pR + vec3(scatM) * pM;
    vec3 sIsotropic = scatR + vec3(scatM);

    vec3 S = SUN_ILLUM * (tSun * sPhase + ms * sIsotropic);
    vec3 stepTrans = exp(-ext * stepLen);
    vec3 safeExt = max(ext, vec3(1e-7));
    vec3 sInt = (S - S * stepTrans) / safeExt;

    accum += throughput * sInt;
    throughput *= stepTrans;
  }

  outScatter = accum;
  outTrans = throughput;
}

// Compute exact cancellation-free [tEnter, tExit] interval intersecting atmosphere shell
// and optionally returning ground hit distance using Float64-computed uniforms.
bool atmosphereInterval(
  vec3 camUp, float camAltKm, vec3 rd,
  float groundC0, float groundNum, bool insideGround,
  float atmoC0, float atmoNum, bool insideAtmo,
  out float t0, out float t1, out float tGround
) {
  float c = -dot(camUp, rd);
  tGround = -1.0;

  if (!insideGround && c >= groundC0) {
    float s = sqrt(max(0.0, (c - groundC0) * (c + groundC0)));
    tGround = groundNum / max(1e-7, c + s);
  }

  if (insideAtmo) {
    t0 = 0.0;
    // Always exits outer atmosphere sphere ahead of camera
    float camR = R_EARTH + camAltKm;
    vec2 hAtmo = raySphereKm(camUp * camR, rd, R_ATMO_KM);
    t1 = max(0.0, hAtmo.y);
    return t1 > 0.0;
  } else {
    if (c < atmoC0) return false;
    float s = sqrt(max(0.0, (c - atmoC0) * (c + atmoC0)));
    t0 = atmoNum / max(1e-7, c + s);
    // Find exit of atmosphere sphere from orbit
    float camR = R_EARTH + camAltKm;
    float b = -c * camR;
    float disc = b * b - (camR * camR - R_ATMO_KM * R_ATMO_KM);
    if (disc <= 0.0) return false;
    t1 = -b + sqrt(disc);
    return t1 > t0;
  }
}
`;

function compileAtmoPass(gl, fsSrc) {
  const vsSrc = `#version 300 es
    out vec2 vUV;
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      vUV = p;
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Atmosphere LUT shader error:', gl.getShaderInfoLog(sh));
    }
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('Atmosphere LUT link error:', gl.getProgramInfoLog(prog));
  }
  return prog;
}

export function createAtmosphereLUTs(gl, quadVAO) {
  const canFloat = !!gl.getExtension('EXT_color_buffer_float');
  const texFormat = canFloat ? gl.RGBA16F : gl.RGBA8;
  const texType = canFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const fbo = gl.createFramebuffer();

  // 1. Transmittance LUT (256 x 64)
  const TW = 256, TH = 64;
  const transTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, transTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, texFormat, TW, TH, 0, gl.RGBA, texType, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const transFS = `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 fragColor;
  ${ATMO_GLSL_COMMON}

  void main() {
    float H = sqrt(R_ATMO_KM * R_ATMO_KM - R_EARTH * R_EARTH);
    float rho = H * vUV.y;
    float r = sqrt(rho * rho + R_EARTH * R_EARTH);
    float dMin = R_ATMO_KM - r;
    float dMax = rho + H;
    float d = dMin + vUV.x * (dMax - dMin);
    float mu = (d == 0.0) ? 1.0 : (H * H - rho * rho - d * d) / (2.0 * r * d);
    mu = clamp(mu, -1.0, 1.0);

    vec3 p = vec3(0.0, r, 0.0);
    vec3 rd = vec3(sqrt(max(0.0, 1.0 - mu * mu)), mu, 0.0);
    vec2 hit = raySphereKm(p, rd, R_ATMO_KM);
    float tMax = max(0.0, hit.y);

    const int STEPS = 48;
    float dt = tMax / float(STEPS);
    vec3 od = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      float t = (float(i) + 0.5) * dt;
      float h = length(p + rd * t) - R_EARTH;
      vec3 sR; float sM; vec3 ext;
      getMediumParams(h, sR, sM, ext);
      od += ext * dt;
    }
    fragColor = vec4(exp(-od), 1.0);
  }`;

  const transProg = compileAtmoPass(gl, transFS);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, transTex, 0);
  gl.viewport(0, 0, TW, TH);
  gl.useProgram(transProg);
  gl.bindVertexArray(quadVAO);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.deleteProgram(transProg);

  // 2. Multi-Scattering LUT (32 x 32)
  const MW = 32, MH = 32;
  const msTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, msTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, texFormat, MW, MH, 0, gl.RGBA, texType, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const msFS = `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 fragColor;
  uniform sampler2D uTransLUT;
  ${ATMO_GLSL_COMMON}

  void main() {
    float muSun = vUV.x * 2.0 - 1.0;
    float h = clamp(vUV.y, 0.001, 0.999) * ATMO_H;
    float r = R_EARTH + h;
    vec3 p0 = vec3(0.0, r, 0.0);
    vec3 sunDir = vec3(sqrt(max(0.0, 1.0 - muSun * muSun)), muSun, 0.0);

    vec3 L2nd = vec3(0.0);
    vec3 fms = vec3(0.0);

    // 64 Fibonacci directions over the unit sphere
    const int N_DIR = 48;
    const float GOLDEN = 2.399963229728653;
    const float isoPhase = 1.0 / (4.0 * PI_A);
    const float dw = (4.0 * PI_A) / float(N_DIR);

    for (int d = 0; d < N_DIR; d++) {
      float z = 1.0 - 2.0 * (float(d) + 0.5) / float(N_DIR);
      float rad = sqrt(max(0.0, 1.0 - z * z));
      float phi = float(d) * GOLDEN;
      vec3 rd = vec3(rad * cos(phi), z, rad * sin(phi));

      vec2 hitG = raySphereKm(p0, rd, R_EARTH);
      vec2 hitA = raySphereKm(p0, rd, R_ATMO_KM);
      bool hitsGround = hitG.x > 0.0;
      float tMax = hitsGround ? hitG.x : max(0.0, hitA.y);

      const int STEPS = 18;
      float dt = tMax / float(STEPS);
      vec3 thru = vec3(1.0);
      vec3 L = vec3(0.0);
      vec3 F = vec3(0.0);
      for (int i = 0; i < STEPS; i++) {
        float t = (float(i) + 0.5) * dt;
        vec3 p = p0 + rd * t;
        float rp = length(p);
        vec3 upP = p / rp;
        float hp = rp - R_EARTH;
        vec3 sR; float sM; vec3 ext;
        getMediumParams(hp, sR, sM, ext);
        vec3 scat = sR + vec3(sM);
        float muS = dot(upP, sunDir);
        vec3 tSun = sampleTransmittanceShadowed(uTransLUT, rp, muS);
        vec3 stepT = exp(-ext * dt);
        vec3 safeE = max(ext, vec3(1e-7));
        vec3 sint = (1.0 - stepT) / safeE;
        L += thru * tSun * scat * isoPhase * sint;
        F += thru * scat * sint;
        thru *= stepT;
      }
      if (hitsGround) {
        vec3 pg = p0 + rd * tMax;
        vec3 ng = normalize(pg);
        float muG = dot(ng, sunDir);
        if (muG > 0.0) {
          vec3 tG = sampleTransmittanceShadowed(uTransLUT, R_EARTH + 0.01, muG);
          L += thru * tG * muG * (GROUND_ALBEDO / PI_A);
        }
      }
      // Hillaire (2020) Eq. 5: integrate over 4pi steradians with isotropic phase p_u = 1/(4*pi)
      L2nd += L * isoPhase * dw;
      fms += F * isoPhase * dw;
    }

    vec3 psi = L2nd / max(vec3(0.05), vec3(1.0) - fms);
    fragColor = vec4(psi, 1.0);
  }`;

  const msProg = compileAtmoPass(gl, msFS);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, msTex, 0);
  gl.viewport(0, 0, MW, MH);
  gl.useProgram(msProg);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, transTex);
  gl.uniform1i(gl.getUniformLocation(msProg, 'uTransLUT'), 0);
  gl.bindVertexArray(quadVAO);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.deleteProgram(msProg);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fbo);

  return { transTex, msTex };
}
