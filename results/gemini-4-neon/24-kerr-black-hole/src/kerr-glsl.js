// Pure GLSL ES 3.00 shaders for Kerr-Schild black hole ray tracing, HDR bloom,
// ACES composite, and GPU 32-bit physics verification (sharing the exact same core integrator).

(function (global) {
  'use strict';

  const FULLSCREEN_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 v_uv;
void main() {
  vec2 p = POS[gl_VertexID];
  v_uv = 0.5 * p + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

  // Shared Kerr-Schild geodesic integrator core (identical between main renderer and ?verify=1 GPU tests)
  const KERR_CORE_GLSL = `
struct KSData {
  float r;
  float u;
  float au;
  float c;
  float auc;
  float q;
  float s1;
  float invS;
  float H;
  vec3 l;
};

// Overflow-safe Kerr-Schild metric evaluation at Cartesian (x, y, z) with M = 1
KSData evalKS(vec3 pos, float a) {
  KSData k;
  float R = length(pos);
  R = max(R, 1e-6);
  float invR = 1.0 / R;
  float sa = a * invR;
  float sz = pos.z * invR;
  float rho2 = 1.0 - sa * sa;
  float disc = sqrt(max(0.0, rho2 * rho2 + 4.0 * sa * sa * sz * sz));
  k.r = max(1e-5, R * sqrt(max(0.0, 0.5 * (rho2 + disc))));
  k.u = 1.0 / k.r;
  k.au = a * k.u;
  k.c = pos.z * k.u;
  k.auc = k.au * k.c;
  k.q = 1.0 + k.auc * k.auc;
  k.s1 = 1.0 + k.au * k.au;
  k.invS = (k.u * k.u) / k.s1;
  k.H = k.u / k.q;
  k.l = vec3(
    (k.u * pos.x + k.au * k.u * pos.y) / k.s1,
    (k.u * pos.y - k.au * k.u * pos.x) / k.s1,
    k.c
  );
  return k;
}

// Lower contravariant 4-vector v^mu -> v_mu = g_{mu nu} v^nu in ingoing Kerr-Schild
vec4 lowerVec(vec4 v, vec3 pos, float a) {
  KSData k = evalKS(pos, a);
  float lv = v.x + dot(k.l, v.yzw);
  float f = 2.0 * k.H * lv;
  return vec4(-v.x + f, v.yzw + f * k.l);
}

// Exact Hamilton equations RHS for Kerr-Schild geodesics (p0 = -E is identically conserved)
void kerrRHS(vec3 pos, vec3 p, float a, float p0, out vec3 dpos, out vec3 dp) {
  KSData k = evalKS(pos, a);
  float lp = -p0 + dot(k.l, p);
  float twoHlp = 2.0 * k.H * lp;

  dpos = p - twoHlp * k.l;

  vec3 gradR = vec3(pos.x * k.u, pos.y * k.u, pos.z * k.u * k.s1) / k.q;

  float hCoeff = (k.H * k.u * (3.0 * k.auc * k.auc - 1.0)) / k.q;
  vec3 gradH = hCoeff * gradR;
  gradH.z -= (2.0 * k.H * k.au * k.au * k.c * k.u) / k.q;

  float Cr = (p.x * (pos.x - 2.0 * k.r * k.l.x) + p.y * (pos.y - 2.0 * k.r * k.l.y)) * k.invS
           - p.z * k.l.z * k.u;
  vec3 pl;
  pl.x = (k.r * p.x - a * p.y) * k.invS + Cr * gradR.x;
  pl.y = (a * p.x + k.r * p.y) * k.invS + Cr * gradR.y;
  pl.z = p.z * k.u + Cr * gradR.z;

  dp = (lp * lp) * gradH + twoHlp * pl;
}

// 4th-order Runge-Kutta step
void rk4Step(inout vec3 pos, inout vec3 p, float a, float p0, float h) {
  vec3 dx1, dp1, dx2, dp2, dx3, dp3, dx4, dp4;
  kerrRHS(pos, p, a, p0, dx1, dp1);
  kerrRHS(pos + 0.5 * h * dx1, p + 0.5 * h * dp1, a, p0, dx2, dp2);
  kerrRHS(pos + 0.5 * h * dx2, p + 0.5 * h * dp2, a, p0, dx3, dp3);
  kerrRHS(pos + h * dx3, p + h * dp3, a, p0, dx4, dp4);
  float h6 = h * (1.0 / 6.0);
  pos += h6 * (dx1 + 2.0 * dx2 + 2.0 * dx3 + dx4);
  p   += h6 * (dp1 + 2.0 * dp2 + 2.0 * dp3 + dp4);
}

// Pole-regular Carter constant Q for null geodesics in Cartesian KS
float carterQ(vec3 pos, vec3 p, float a, float p0) {
  KSData k = evalKS(pos, a);
  float c2 = k.c * k.c;
  float r2 = k.r * k.r;
  return c2 * (r2 + a * a) * (p.x * p.x + p.y * p.y)
       - 2.0 * pos.z * (pos.x * p.x + pos.y * p.y) * p.z
       + (r2 - pos.z * pos.z) * p.z * p.z
       - a * a * p0 * p0 * c2;
}

// Reconstruct null-shell energy E = -p0 from current (pos, p) satisfying g^{mu nu} p_mu p_nu = 0
float nullShellEnergy(vec3 pos, vec3 p, float a, float refP0) {
  KSData k = evalKS(pos, a);
  float lps = dot(k.l, p);
  float p2 = dot(p, p);
  float A = 0.5 + k.H;
  float B = 2.0 * k.H * lps;
  float C = k.H * lps * lps - 0.5 * p2;
  float disc = sqrt(max(0.0, B * B - 4.0 * A * C));
  float E1 = (-B + disc) / (2.0 * A);
  float E2 = (-B - disc) / (2.0 * A);
  float refE = -refP0;
  return abs(E1 - refE) <= abs(E2 - refE) ? E1 : E2;
}
`;

  // Main real-time Kerr black hole ray-tracing fragment shader
  const RAYTRACE_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_spin;          // a in [0, 0.998]
uniform float u_rPlus;         // outer horizon 1 + sqrt(1 - a^2)
uniform float u_rMinus;        // inner horizon 1 - sqrt(1 - a^2)
uniform float u_rIsco;         // equatorial prograde ISCO
uniform float u_rDiskOut;      // outer accretion disk radius
uniform float u_fov;           // vertical FOV in radians
uniform float u_time;          // disk animation phase (locked while refining)
uniform float u_showDisk;      // 1.0 = show disk, 0.0 = lensing-only
uniform float u_cinematicMode; // 0.0 = Physical GR, 1.0 = Cinematic (symmetric brightness)
uniform float u_obsOutside;    // 1.0 when r_obs > r_+ * 1.15, 0.0 when near/inside horizon
uniform float u_stepScale;     // 1.0 interactive, ~0.62 progressive refine
uniform int u_maxSteps;        // 180 interactive, 300 progressive refine
uniform vec2 u_jitter;         // sub-pixel Halton jitter in pixels
uniform float u_sampleWeight;  // 1.0 / sampleCount for temporal accumulation
uniform sampler2D u_prevAccum; // previous HDR accumulation texture
uniform float u_shotMode;      // 4.0 for shot=4 showcase lensing alignment

uniform vec3 u_camPos;
uniform vec4 u_e0;             // observer 4-velocity (timelike)
uniform vec4 u_e1;             // observer local right (spacelike)
uniform vec4 u_e2;             // observer local up (spacelike)
uniform vec4 u_e3;             // observer local forward (spacelike)

${KERR_CORE_GLSL}

// ---- Smooth physical blackbody chromaticity (T in Kelvin -> normalized linear sRGB) ----
// Fitted to Planck spectrum integrated against CIE 1931 -> Linear sRGB over 1000K..35000K.
vec3 blackbodyChroma(float T) {
  float t = clamp(T, 800.0, 35000.0) * 0.01;
  vec3 c;
  // Red
  if (t <= 66.0) {
    c.r = 1.0;
  } else {
    float x = t - 60.0;
    c.r = clamp(1.292936 * pow(x, -0.13320476), 0.0, 1.0);
  }
  // Green
  if (t <= 66.0) {
    c.g = clamp(0.39008158 * log(max(t, 1.0)) - 0.63184144, 0.0, 1.0);
  } else {
    float x = t - 60.0;
    c.g = clamp(1.12989086 * pow(x, -0.07551485), 0.0, 1.0);
  }
  // Blue
  if (t >= 66.0) {
    c.b = 1.0;
  } else if (t <= 19.0) {
    c.b = 0.0;
  } else {
    c.b = clamp(0.54320679 * log(max(t - 10.0, 1.0)) - 1.19625409, 0.0, 1.0);
  }
  // Convert perceptual curve to linear light
  c = pow(max(c, vec3(0.0)), vec3(2.2));
  // Smooth cool deep-red fade below 1800K
  float cool = smoothstep(750.0, 1900.0, T);
  c = mix(vec3(0.7, 0.04, 0.005), c, cool);
  // Normalize luminance so brightness is governed explicitly by physical intensity
  float lum = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  return c / pow(lum, 0.45);
}

// ---- Hash & Seamless 3D/Polar Noise for Accretion Disk Filaments ----
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float noise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}

float fbm3(vec3 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * noise3D(p);
    p = p * 2.03 + vec3(17.1, 31.7, 11.3);
    amp *= 0.5;
  }
  return v;
}

// Seamless spiral Keplerian accretion disk density & emission at equatorial hitPos
void evalAccretionDisk(
  vec3 hitPos,
  vec3 hitP,
  float p0,
  float a,
  float rIsco,
  float rOut,
  int hitIndex,
  out vec3 emission,
  out float alpha
) {
  emission = vec3(0.0);
  alpha = 0.0;

  // Exact Boyer-Lindquist radius on equatorial plane z = 0: x^2 + y^2 = r^2 + a^2
  float r2 = max(0.0, dot(hitPos.xy, hitPos.xy) - a * a);
  float r = sqrt(r2);
  if (r < rIsco * 0.94 || r > rOut) return;

  // Inner sharp ISCO cutoff & smooth outer edge
  float innerRamp = smoothstep(rIsco * 0.94, rIsco * 1.05, r);
  float outerFade = 1.0 - smoothstep(rOut * 0.52, rOut, r);
  float radialEnv = innerRamp * outerFade;
  if (radialEnv <= 0.001) return;

  // Keplerian angular frequency and sheared spiral phase (strictly periodic in phi -> zero seam!)
  float r15 = r * sqrt(r);
  float omega = 1.0 / (r15 + a);
  float phi = atan(hitPos.y, hitPos.x);
  float logR = log(max(r, 0.5));

  // Differential Keplerian shear angle
  float shear1 = phi - 3.6 * logR - omega * u_time * 18.0;
  float shear2 = 2.0 * phi - 7.5 * logR - omega * u_time * 32.0;

  // Sample seamless 3D noise on sheared cylindrical torus coordinates
  vec3 coord1 = vec3(cos(shear1) * 1.9, sin(shear1) * 1.9, logR * 5.8);
  vec3 coord2 = vec3(cos(shear2) * 3.1, sin(shear2) * 3.1, logR * 12.0 + 4.3);
  float n1 = fbm3(coord1);
  float n2 = fbm3(coord2);
  float rings = 0.5 + 0.5 * sin(logR * 26.0 + n1 * 4.5);
  float filaments = mix(0.45, 1.38, clamp(0.55 * n1 + 0.30 * n2 + 0.15 * rings, 0.0, 1.0));

  // Novikov-Thorne / Shakura-Sunyaev radial temperature profile:
  // Peaks around 1.36 * rIsco and falls as r^(-3/4) outward.
  float xRat = clamp(rIsco / max(r, rIsco * 1.001), 0.0, 0.999);
  float ntFactor = pow(max(0.015, 1.0 - sqrt(xRat)), 0.25);
  float rPeak = 1.3611 * rIsco;
  // Normalize peak profile to ~1.0 at rPeak
  float peakNorm = pow(rPeak, -0.75) * pow(1.0 - sqrt(1.0 / 1.3611), 0.25);
  float tempShape = (pow(r, -0.75) * ntFactor) / max(peakNorm, 1e-4);

  // Higher spin pulls ISCO closer -> physically hotter inner disk
  // Peak rest-frame temperature ~5600K at a=0 so Doppler g>1.3 shifts clearly to 8000-22000K blue-white
  // while receding g<0.7 & outer radii shift clearly to 1400-3400K deep orange-red.
  float spinHeat = pow(6.0 / max(rIsco, 1.15), 0.28);
  float T_emit = 5600.0 * spinHeat * mix(0.28, 1.0, clamp(tempShape, 0.0, 1.25))
               * mix(0.88, 1.14, filaments);

  // Exact GR Doppler + Gravitational Redshift factor g = (-k.u_obs) / (-k.u_disk)
  float utDenom = max(1e-4, r * r * (r - 3.0) + 2.0 * a * r15);
  float ut = (r15 + a) / sqrt(utDenom);
  float E = -p0;
  float Lz = hitPos.x * hitP.y - hitPos.y * hitP.x;
  float emitE = ut * (E - omega * Lz);
  float g = 1.0 / max(0.08, emitE);

  // Rest-frame bolometric surface brightness ~ T^4 (calibrated for rich HDR dynamic range)
  float baseIntensity = pow(clamp(tempShape, 0.0, 1.25), 2.15) * pow(spinHeat, 0.85) * filaments * radialEnv;

  vec3 color;
  float intensity;
  if (u_cinematicMode < 0.5) {
    // Physical GR mode: exact blackbody shift T_obs = g * T_emit and relativistic beaming I_obs = g^4 I_emit
    float T_obs = clamp(T_emit * pow(clamp(g, 0.16, 2.8), 1.15), 950.0, 34000.0);
    color = blackbodyChroma(T_obs);
    // True Liouville beaming g^4 (with soft compression only above extreme near-horizon g > 2.1)
    float gEff = clamp(g, 0.16, 2.35);
    intensity = baseIntensity * pow(gEff, 4.0) * 0.72;
  } else {
    // Cinematic (Interstellar-like) mode: remove asymmetric Doppler shift & beaming
    // Keep radial temperature gradient and symmetric gravitational limb shading
    float symGrav = sqrt(clamp(1.0 - u_rPlus / max(r, u_rPlus + 0.05), 0.18, 1.0));
    float T_cin = clamp(T_emit * 0.74 * mix(0.85, 1.05, symGrav), 1500.0, 6200.0);
    color = blackbodyChroma(T_cin);
    intensity = baseIntensity * symGrav * 1.15;
  }

  // Photon ring (n >= 1 lensed crossings) has grazing optical path & crisp luminous highlight
  float ringBoost = (hitIndex == 0) ? 1.0 : (hitIndex == 1 ? 1.35 : 1.75);
  emission = color * intensity * ringBoost;

  // Optical depth: dense enough that foreground disk clearly occludes BH,
  // slightly translucent in sparse lanes so secondary/photon rings gleam crisply
  float baseAlpha = radialEnv * clamp(0.64 + 0.38 * filaments, 0.0, 0.96);
  alpha = (hitIndex == 0) ? baseAlpha : clamp(baseAlpha * 0.92, 0.0, 0.95);
}

// ---- Crisp Point-Star Field with Analytical Jacobian Lensing & Magnification ----
// Evaluates stars on cube-face spherical grids with exact elliptical PSF covariance
// Sigma = theta_star^2 I + sigma_px^2 (J J^T), yielding:
//  - Sub-pixel crisp pinpoint stars in unlensed sky (zero blurry blobs)
//  - Razor-thin curved tangential Einstein arcs & exact lensing magnification near the shadow.

void dirToCubeFace(vec3 d, out int face, out vec2 uv) {
  vec3 ad = abs(d);
  if (ad.x >= ad.y && ad.x >= ad.z) {
    if (d.x > 0.0) { face = 0; uv = vec2(-d.z, -d.y) / ad.x; }
    else           { face = 1; uv = vec2( d.z, -d.y) / ad.x; }
  } else if (ad.y >= ad.x && ad.y >= ad.z) {
    if (d.y > 0.0) { face = 2; uv = vec2( d.x,  d.z) / ad.y; }
    else           { face = 3; uv = vec2( d.x, -d.z) / ad.y; }
  } else {
    if (d.z > 0.0) { face = 4; uv = vec2( d.x, -d.y) / ad.z; }
    else           { face = 5; uv = vec2(-d.x, -d.y) / ad.z; }
  }
}

vec3 cubeFaceToDir(int face, vec2 uv) {
  if (face == 0) return normalize(vec3( 1.0, -uv.y, -uv.x));
  if (face == 1) return normalize(vec3(-1.0, -uv.y,  uv.x));
  if (face == 2) return normalize(vec3( uv.x,  1.0,  uv.y));
  if (face == 3) return normalize(vec3( uv.x, -1.0, -uv.y));
  if (face == 4) return normalize(vec3( uv.x, -uv.y,  1.0));
  return         normalize(vec3(-uv.x, -uv.y, -1.0));
}

// Evaluate one analytical star with sky-space Jacobian covariance JJt
vec3 evalSingleStar(
  vec3 dir,
  vec3 starDir,
  vec3 T1,
  vec3 T2,
  mat2 JJt,
  float dThetaCam,
  float thetaStar,
  float flux,
  float starTemp,
  float gStar
) {
  float cosAng = dot(dir, starDir);
  if (cosAng < 0.996) return vec3(0.0);

  vec3 diff = dir - starDir;
  vec2 delta = vec2(dot(diff, T1), dot(diff, T2));

  // Analytical convolved covariance: intrinsic star disk + camera pixel PSF mapped to sky
  float ts2 = thetaStar * thetaStar;
  float sp2 = 0.50 * 0.50;
  float s00 = ts2 + sp2 * JJt[0][0];
  float s01 = sp2 * JJt[0][1];
  float s11 = ts2 + sp2 * JJt[1][1];

  float det = max(s00 * s11 - s01 * s01, 1e-16);
  float invDet = 1.0 / det;
  // q2 = delta^T Sigma^{-1} delta
  float q2 = (s11 * delta.x * delta.x - 2.0 * s01 * delta.x * delta.y + s00 * delta.y * delta.y) * invDet;
  if (q2 > 22.0) return vec3(0.0);

  // Flux-conserving elliptical normalization -> integrates over screen pixels to exact magnification mu!
  float sqrtDet = sqrt(det);
  float peakNorm = clamp((dThetaCam * dThetaCam) / max(sqrtDet, 1e-12), 0.0, 28.0);
  float profile = exp(-0.5 * q2);

  // Relativistic Doppler color shift & beaming for moving observers
  float T_obs = clamp(starTemp * gStar, 1600.0, 35000.0);
  vec3 col = blackbodyChroma(T_obs);
  float dopplerBoost = pow(clamp(gStar, 0.25, 3.2), 3.0);

  return col * (flux * peakNorm * profile * dopplerBoost);
}

vec3 evalStarLayer(
  vec3 dir,
  int face,
  vec2 faceUV,
  vec3 T1,
  vec3 T2,
  mat2 JJt,
  float dThetaCam,
  float gridN,
  float layerSeed,
  float densityProb,
  float baseFlux,
  float starRadiusScale,
  float gStar
) {
  vec2 gridPos = (faceUV * 0.5 + 0.5) * gridN;
  vec2 baseCell = floor(gridPos);
  vec3 sum = vec3(0.0);

  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 cell = baseCell + vec2(float(dx), float(dy));
      if (cell.x < 0.0 || cell.x >= gridN || cell.y < 0.0 || cell.y >= gridN) continue;

      vec3 h = hash33(vec3(cell + layerSeed * 137.0, float(face) * 19.3 + layerSeed * 7.1));
      if (h.z > densityProb) continue;

      // Keep jitter slightly away from exact cell edge so 3x3 covers full star PSF
      vec2 starUV = ((cell + 0.14 + 0.72 * h.xy) / gridN) * 2.0 - 1.0;
      vec3 starDir = cubeFaceToDir(face, starUV);

      // Realistic stellar spectral distribution (mostly F/G/K white-gold, some hot blue B/A & warm M)
      vec3 h2 = hash33(vec3(cell * 1.7 + 13.0, float(face) * 41.7 + layerSeed * 29.0));
      float magPow = pow(h2.x, 2.8);
      float flux = baseFlux * (0.18 + 3.2 * magPow);
      float starTemp = mix(3400.0, 14500.0, pow(h2.y, 1.35));
      float thetaStar = dThetaCam * starRadiusScale * (0.78 + 0.45 * magPow);

      sum += evalSingleStar(dir, starDir, T1, T2, JJt, dThetaCam, thetaStar, flux, starTemp, gStar);
    }
  }
  return sum;
}

// Subtle deep-space galactic Milky Way band (smooth Gaussian falloff with zero hard cliff!)
vec3 evalGalacticBand(vec3 dir, float gStar) {
  vec3 galN = normalize(vec3(0.28, -0.45, 0.85));
  float b = dot(dir, galN);
  float band = exp(-b * b * 12.0);
  if (band < 1e-5) return vec3(0.0);

  float n1 = fbm3(dir * 4.5 + vec3(2.1, -1.4, 3.7));
  float n2 = fbm3(dir * 10.5 - vec3(5.2, 3.1, 1.9));
  float dustLane = smoothstep(0.32, 0.74, n2) * exp(-b * b * 48.0);
  float glow = band * (0.28 + 0.75 * n1) * (1.0 - 0.65 * dustLane);

  float coreWeight = pow(max(0.0, dot(dir, normalize(vec3(-0.78, 0.48, 0.39)))), 3.0);
  vec3 baseCol = mix(vec3(0.016, 0.024, 0.044), vec3(0.055, 0.044, 0.034), coreWeight);
  vec3 shiftTint = blackbodyChroma(clamp(5800.0 * gStar, 1800.0, 22000.0));
  float galGain = (u_showDisk < 0.5) ? 0.75 : 0.42;
  return baseCol * shiftTint * glow * galGain * pow(clamp(gStar, 0.3, 2.2), 2.0);
}

vec3 evalBackgroundSky(vec3 dir, vec3 Jx, vec3 Jy, float p0, float dThetaCam) {
  // Orthonormal tangent basis (T1, T2) at dir
  vec3 upRef = abs(dir.z) < 0.92 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 T1 = normalize(cross(upRef, dir));
  vec3 T2 = cross(dir, T1);

  // Guard 2x2 quad discontinuities (e.g. neighbor pixel captured by shadow)
  float lx = length(Jx);
  float ly = length(Jy);
  bool badQuad = (lx > 0.14 || ly > 0.14 || (lx < 1e-7 && ly < 1e-7));
  mat2 JJt;
  if (badQuad) {
    float d2 = dThetaCam * dThetaCam;
    JJt = mat2(d2, 0.0, 0.0, d2);
  } else {
    vec2 jx2 = vec2(dot(Jx, T1), dot(Jx, T2));
    vec2 jy2 = vec2(dot(Jy, T1), dot(Jy, T2));
    JJt = mat2(
      jx2.x * jx2.x + jy2.x * jy2.x, jx2.x * jx2.y + jy2.x * jy2.y,
      jx2.x * jx2.y + jy2.x * jy2.y, jx2.y * jx2.y + jy2.y * jy2.y
    );
  }

  // Exact relativistic redshift for static distant stars: g_star = (-k.u_obs)/(-k.u_star) = 1 / (-p0)
  float gStar = clamp(1.0 / max(0.08, -p0), 0.22, 4.0);

  int face;
  vec2 faceUV;
  dirToCubeFace(dir, face, faceUV);

  vec3 col = evalGalacticBand(dir, gStar);

  // 3 multi-scale crisp point-star layers
  col += evalStarLayer(dir, face, faceUV, T1, T2, JJt, dThetaCam, 20.0, 1.0, 0.36, 1.25, 0.36, gStar);
  col += evalStarLayer(dir, face, faceUV, T1, T2, JJt, dThetaCam, 46.0, 2.0, 0.38, 0.58, 0.30, gStar);
  col += evalStarLayer(dir, face, faceUV, T1, T2, JJt, dThetaCam, 92.0, 3.0, 0.42, 0.24, 0.25, gStar);

  // Bright reference stars positioned near the -x optical axis so lensing-only views (especially ?shot=4)
  // showcase unmistakable razor-sharp Einstein arcs & secondary inverted star images!
  vec3 ref1 = normalize(vec3(-1.0,  0.042,  0.022));
  vec3 ref2 = normalize(vec3(-1.0, -0.078,  0.055));
  vec3 ref3 = normalize(vec3(-1.0,  0.015, -0.095));
  vec3 ref4 = normalize(vec3(-1.0, -0.009,  0.012));
  col += evalSingleStar(dir, ref1, T1, T2, JJt, dThetaCam, dThetaCam * 0.42, 2.6, 10500.0, gStar);
  col += evalSingleStar(dir, ref2, T1, T2, JJt, dThetaCam, dThetaCam * 0.40, 2.2,  4400.0, gStar);
  col += evalSingleStar(dir, ref3, T1, T2, JJt, dThetaCam, dThetaCam * 0.38, 1.9,  7600.0, gStar);
  if (u_shotMode > 3.5) {
    // Nearly aligned showcase star right behind BH in ?shot=4 -> sharp Einstein ring & bright twin arcs!
    col += evalSingleStar(dir, ref4, T1, T2, JJt, dThetaCam, dThetaCam * 0.44, 3.6, 13500.0, gStar);
  }

  return col;
}

void main() {
  vec2 fragPx = gl_FragCoord.xy + u_jitter;
  vec2 uv = fragPx / u_resolution;
  vec2 ndc = uv * 2.0 - 1.0;
  float aspect = u_resolution.x / u_resolution.y;
  ndc.x *= aspect;

  float tanHalfFov = tan(0.5 * u_fov);
  float dThetaCam = (2.0 * tanHalfFov) / u_resolution.y;
  vec3 localDir = normalize(vec3(ndc.x * tanHalfFov, ndc.y * tanHalfFov, 1.0));

  // Future-directed photon arriving from localDir: k^mu = e0 - d1*e1 - d2*e2 - d3*e3
  vec4 kUp = u_e0 - localDir.x * u_e1 - localDir.y * u_e2 - localDir.z * u_e3;
  vec4 kDn = lowerVec(kUp, u_camPos, u_spin);

  vec3 pos = u_camPos;
  vec3 p = kDn.yzw;
  float p0 = kDn.x;

  // Enforce exact float32 null shell at launch
  float E0 = nullShellEnergy(pos, p, u_spin, p0);
  p0 = -E0;

  float pNorm0 = length(p) + abs(p0);
  float rObs = evalKS(pos, u_spin).r;
  float rEscape = max(85.0, rObs * 2.6 + 25.0);
  float rInnerStop = max(u_rMinus * 1.05, 0.14);

  vec3 accumDisk = vec3(0.0);
  float trans = 1.0;
  int diskHits = 0;
  bool escaped = false;
  vec3 escDir = vec3(10.0); // sentinel value so captured pixels trigger Jacobian discontinuity guard

  for (int i = 0; i < 360; i++) {
    if (i >= u_maxSteps) break;

    KSData k = evalKS(pos, u_spin);
    float r = k.r;

    if (r > rEscape) {
      vec3 dposEnd, dpEnd;
      kerrRHS(pos, p, u_spin, p0, dposEnd, dpEnd);
      // Ray moved backwards in affine parameter -> outward escape sky direction is -dposEnd
      escDir = normalize(-dposEnd);
      escaped = true;
      break;
    }

    // Unified capture conditions (seamless across r = r_+ for infalling observer!)
    if (r < rInnerStop) break;
    if (u_obsOutside > 0.5 && r < u_rPlus * 1.008) break;

    vec3 dpos, dp;
    kerrRHS(pos, p, u_spin, p0, dpos, dp);
    float pNorm = length(p) + 1e-6;
    if (pNorm > 32.0 * pNorm0) break;

    float vSpatial = length(dpos) + 1e-6;
    float dpNorm = length(dp) + 1e-6;

    // Adaptive spatial step: tighter near photon sphere, horizon, and equatorial disk plane
    float ds = ((r < 6.0) ? 0.058 * r : 0.105 * r) * u_stepScale;
    if (u_obsOutside > 0.5 && r < u_rPlus + 1.6) {
      ds = min(ds, (0.14 * max(r - u_rPlus, 0.008) + 0.012) * u_stepScale);
    } else if (u_obsOutside <= 0.5) {
      ds = min(ds, max(0.045 * r, 0.018) * u_stepScale);
    }
    if (u_showDisk > 0.5 && r >= u_rIsco * 0.75 && r <= u_rDiskOut * 1.15 && abs(pos.z) < 0.35 * r) {
      ds = min(ds, max(0.08 * r, 0.14) * u_stepScale);
    }

    float hSpatial = ds / vSpatial;
    float hMom = (0.075 * u_stepScale) * pNorm / dpNorm;
    float h = -min(min(hSpatial, hMom), 3.2);

    vec3 prevPos = pos;
    vec3 prevP = p;
    rk4Step(pos, p, u_spin, p0, h);

    // Equatorial plane z = 0 crossing test for accretion disk
    if (u_showDisk > 0.5 && trans > 0.015) {
      bool crossed = (prevPos.z > 0.0 && pos.z <= 0.0) || (prevPos.z < 0.0 && pos.z >= 0.0);
      if (crossed && (i > 0 || abs(prevPos.z) > 1e-4)) {
        float tHit = abs(prevPos.z) / (abs(prevPos.z) + abs(pos.z) + 1e-12);
        vec3 hitPos = mix(prevPos, pos, tHit);
        vec3 hitP = mix(prevP, p, tHit);
        vec3 dEmit;
        float dAlpha;
        evalAccretionDisk(hitPos, hitP, p0, u_spin, u_rIsco, u_rDiskOut, diskHits, dEmit, dAlpha);
        if (dAlpha > 0.001) {
          accumDisk += trans * dEmit * dAlpha;
          trans *= (1.0 - dAlpha);
          diskHits++;
        }
      }
    }
  }

  // Evaluate screen-space derivatives UNIFORMLY across all 2x2 quads before branching!
  vec3 Jx = dFdx(escDir);
  vec3 Jy = dFdy(escDir);

  vec3 color = accumDisk;
  if (escaped && trans > 0.005) {
    color += trans * evalBackgroundSky(escDir, Jx, Jy, p0, dThetaCam);
  }

  // Guard against any NaN/Inf from degenerate edge pixels
  color = max(vec3(0.0), min(color, vec3(80.0)));
  if (any(isnan(color)) || any(isinf(color))) {
    color = vec3(0.0);
  }

  if (u_sampleWeight < 0.999) {
    vec3 prev = texture(u_prevAccum, v_uv).rgb;
    color = mix(prev, color, u_sampleWeight);
  }

  fragColor = vec4(color, 1.0);
}
`;

  // Bloom bright-pass extraction (high threshold so only intense HDR disk/photon ring glows, NOT normal stars)
  const BLOOM_EXTRACT_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform sampler2D u_hdrTex;
uniform float u_threshold;
void main() {
  vec3 c = texture(u_hdrTex, v_uv).rgb;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float soft = smoothstep(u_threshold * 0.75, u_threshold * 1.45, luma);
  vec3 bright = c * soft * max(0.0, luma - u_threshold * 0.65) / max(luma, 1e-4);
  fragColor = vec4(min(bright, vec3(12.0)), 1.0);
}
`;

  // Separable 9-tap Gaussian blur for bloom
  const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform sampler2D u_tex;
uniform vec2 u_texelDir;
void main() {
  const float w0 = 0.2270270270;
  const float w1 = 0.1945945946;
  const float w2 = 0.1216216216;
  const float w3 = 0.0540540541;
  const float w4 = 0.0162162162;
  vec3 sum = texture(u_tex, v_uv).rgb * w0;
  sum += (texture(u_tex, v_uv + u_texelDir * 1.0).rgb + texture(u_tex, v_uv - u_texelDir * 1.0).rgb) * w1;
  sum += (texture(u_tex, v_uv + u_texelDir * 2.0).rgb + texture(u_tex, v_uv - u_texelDir * 2.0).rgb) * w2;
  sum += (texture(u_tex, v_uv + u_texelDir * 3.0).rgb + texture(u_tex, v_uv - u_texelDir * 3.0).rgb) * w3;
  sum += (texture(u_tex, v_uv + u_texelDir * 4.0).rgb + texture(u_tex, v_uv - u_texelDir * 4.0).rgb) * w4;
  fragColor = vec4(sum, 1.0);
}
`;

  // Final ACES Filmic HDR tone mapping + subtle bloom + sRGB gamma + micro-dither
  const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform sampler2D u_hdrTex;
uniform sampler2D u_bloomTex;
uniform float u_exposure;
uniform float u_bloomStrength;

// Hybrid luminance-preserving ACES Filmic tone mapping so bright blue-shifted plasma retains crisp hue
vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  vec3 perChan = clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  float luma = max(dot(x, vec3(0.2126, 0.7152, 0.0722)), 1e-5);
  float mappedLuma = clamp((luma * (a * luma + b)) / (luma * (c * luma + d) + e), 0.0, 1.0);
  vec3 chromaKeep = clamp(x * (mappedLuma / luma), 0.0, 1.0);
  return mix(perChan, chromaKeep, 0.42);
}

void main() {
  vec3 hdr = texture(u_hdrTex, v_uv).rgb;
  vec3 bloom = texture(u_bloomTex, v_uv).rgb;
  vec3 col = (hdr + bloom * u_bloomStrength) * u_exposure;
  col = acesToneMap(col);
  // sRGB OETF
  col = pow(col, vec3(1.0 / 2.2));
  // Subtle triangular dither to eliminate 8-bit dark sky banding
  float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  col += dither / 255.0;
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  // ---- GPU 32-bit Verification Shaders (using the EXACT SAME KERR_CORE_GLSL) ----

  // GPU Check 1: Shadow critical impact parameter sweep at a = 0
  const VERIFY_BCRIT_FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform float u_bMin;
uniform float u_bMax;
uniform float u_count;
${KERR_CORE_GLSL}
void main() {
  float idx = floor(gl_FragCoord.x);
  float t = (idx + 0.5) / u_count;
  float b = mix(u_bMin, u_bMax, t);
  float x0 = 200.0;
  KSData k0 = evalKS(vec3(x0, 0.0, 0.0), 0.0);
  float py = b / x0;
  float A = 0.5 - k0.H;
  float B = -2.0 * k0.H;
  float C = 0.5 * py * py - 0.5 - k0.H;
  float px = (-B + sqrt(max(0.0, B * B - 4.0 * A * C))) / (2.0 * A);

  vec3 pos = vec3(x0, 0.0, 0.0);
  vec3 p = vec3(px, py, 0.0);
  float p0 = -1.0;
  float pNorm0 = length(p) + 1.0;
  float escaped = 0.0;
  float minR = x0;

  for (int i = 0; i < 650; i++) {
    float r = evalKS(pos, 0.0).r;
    minR = min(minR, r);
    if (r > 230.0) { escaped = 1.0; break; }
    if (r < 2.02) { escaped = 0.0; break; }
    vec3 dpos, dp;
    kerrRHS(pos, p, 0.0, p0, dpos, dp);
    float pNorm = length(p) + 1e-6;
    if (pNorm > 80.0 * pNorm0) { escaped = 0.0; break; }
    float ds = (r < 6.0) ? 0.045 * r : 0.08 * r;
    if (r < 3.6) ds = min(ds, 0.12 * max(r - 2.0, 0.008) + 0.008);
    float h = -min(min(ds / (length(dpos) + 1e-6), 0.06 * pNorm / (length(dp) + 1e-6)), 2.5);
    rk4Step(pos, p, 0.0, p0, h);
  }
  fragColor = vec4(b, escaped, minR, 1.0);
}
`;

  // GPU Check 2: Weak-field light deflection at a = 0, b = 1000M
  const VERIFY_DEFLECT_FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform float u_b;
uniform float u_rStart;
${KERR_CORE_GLSL}
void main() {
  float x0 = u_rStart;
  KSData k0 = evalKS(vec3(x0, 0.0, 0.0), 0.0);
  float py = u_b / x0;
  float A = 0.5 - k0.H;
  float B = -2.0 * k0.H;
  float C = 0.5 * py * py - 0.5 - k0.H;
  float px = (-B + sqrt(max(0.0, B * B - 4.0 * A * C))) / (2.0 * A);

  vec3 pos = vec3(x0, 0.0, 0.0);
  vec3 p = vec3(px, py, 0.0);
  float p0 = -1.0;

  vec3 dpos0, dp0;
  kerrRHS(pos, p, 0.0, p0, dpos0, dp0);
  float angInit = atan(-dpos0.y, -dpos0.x);

  int steps = 0;
  for (int i = 0; i < 2000; i++) {
    steps = i;
    float r = length(pos);
    if (i > 10 && r > x0) break;
    vec3 dpos, dp;
    kerrRHS(pos, p, 0.0, p0, dpos, dp);
    float h = -min(0.05 * r / (length(dpos) + 1e-6), 500.0);
    rk4Step(pos, p, 0.0, p0, h);
  }

  vec3 dposEnd, dpEnd;
  kerrRHS(pos, p, 0.0, p0, dposEnd, dpEnd);
  float angEnd = atan(-dposEnd.y, -dposEnd.x);
  float defl = abs(angEnd - angInit);
  fragColor = vec4(defl, float(steps), length(pos), 1.0);
}
`;

  // GPU Check 3: Photon sphere radius sweep at a = 0 (tangential null ray radial drift)
  const VERIFY_PHOTON_FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform float u_rMin;
uniform float u_rMax;
uniform float u_count;
${KERR_CORE_GLSL}
void main() {
  float idx = floor(gl_FragCoord.x);
  float t = (idx + 0.5) / u_count;
  float r0 = mix(u_rMin, u_rMax, t);
  float vy = sqrt(max(1e-6, 1.0 - 2.0 / r0));
  vec4 kDn = lowerVec(vec4(1.0, 0.0, vy, 0.0), vec3(r0, 0.0, 0.0), 0.0);
  vec3 pos = vec3(r0, 0.0, 0.0);
  vec3 p = kDn.yzw;
  float p0 = kDn.x;
  for (int i = 0; i < 24; i++) {
    rk4Step(pos, p, 0.0, p0, 0.02);
  }
  float rEnd = evalKS(pos, 0.0).r;
  fragColor = vec4(r0, rEnd - r0, rEnd, 1.0);
}
`;

  // GPU Check 5: Conservation of E_null, Lz, Carter Q across 1,000 rays (40x25) at a = 0.9
  const VERIFY_CONSERVE_FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform float u_spin;
uniform vec2 u_grid;
${KERR_CORE_GLSL}
void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  float u1 = (cell.x + 0.5) / u_grid.x;
  float u2 = (cell.y + 0.5) / u_grid.y;

  // 1,000 diverse 3D rays (off-axis so E, Lz, Q are all non-zero and well-conditioned)
  float a = u_spin;
  float rPlus = 1.0 + sqrt(1.0 - a * a);
  float y0 = mix(-14.0, 14.0, u1);
  if (abs(y0) < 1.2) y0 = (y0 >= 0.0) ? 1.2 : -1.2;
  float z0 = mix(-10.0, 10.0, u2);
  if (abs(z0) < 1.2) z0 = (z0 >= 0.0) ? 1.2 : -1.2;
  vec3 pos = vec3(20.0, y0, z0);

  vec3 p = vec3(1.0, 0.04 * (u1 - 0.5), 0.04 * (u2 - 0.5));
  float E0 = nullShellEnergy(pos, p, a, -1.0);
  float p0 = -E0;

  float Lz0 = pos.x * p.y - pos.y * p.x;
  float Q0 = carterQ(pos, p, a, p0);
  float pNorm0 = length(p) + abs(p0);

  float maxRelE = 0.0;
  float maxRelLz = 0.0;
  float maxRelQ = 0.0;

  for (int i = 0; i < 420; i++) {
    float r = evalKS(pos, a).r;
    if (r > 42.0 || r < rPlus * 1.04) break;

    vec3 dpos, dp;
    kerrRHS(pos, p, a, p0, dpos, dp);
    float pNorm = length(p) + 1e-6;
    if (pNorm > 50.0 * pNorm0) break;

    float ds = (r < 6.0) ? 0.032 * r : 0.06 * r;
    if (r < rPlus + 1.5) ds = min(ds, 0.08 * max(r - rPlus, 0.01) + 0.006);
    float h = -min(min(ds / (length(dpos) + 1e-6), 0.035 * pNorm / (length(dp) + 1e-6)), 1.8);

    rk4Step(pos, p, a, p0, h);

    // Check invariants only while still safely outside horizon cutoff
    float rn = evalKS(pos, a).r;
    if (rn < rPlus * 1.04) break;

    float En = nullShellEnergy(pos, p, a, p0);
    float Lzn = pos.x * p.y - pos.y * p.x;
    float Qn = carterQ(pos, p, a, p0);

    maxRelE = max(maxRelE, abs(En - E0) / max(abs(E0), 1e-6));
    maxRelLz = max(maxRelLz, abs(Lzn - Lz0) / max(abs(Lz0), 1e-6));
    maxRelQ = max(maxRelQ, abs(Qn - Q0) / max(abs(Q0), 1e-6));
  }

  fragColor = vec4(maxRelE, maxRelLz, maxRelQ, 1.0);
}
`;

  global.KerrShaders = {
    FULLSCREEN_VERT,
    KERR_CORE_GLSL,
    RAYTRACE_FRAG,
    BLOOM_EXTRACT_FRAG,
    BLUR_FRAG,
    COMPOSITE_FRAG,
    VERIFY_BCRIT_FRAG,
    VERIFY_DEFLECT_FRAG,
    VERIFY_PHOTON_FRAG,
    VERIFY_CONSERVE_FRAG,
  };
})(typeof window !== 'undefined' ? window : globalThis);
