/* global window */
(function (global) {
  'use strict';

  const FULLSCREEN_VERT = `#version 300 es
  precision highp float;
  out vec2 vUv;
  void main() {
    vec2 pos = vec2(
      (gl_VertexID == 1) ? 3.0 : -1.0,
      (gl_VertexID == 2) ? 3.0 : -1.0
    );
    vUv = pos * 0.5 + 0.5;
    gl_Position = vec4(pos, 0.0, 1.0);
  }`;

  // Shared exact Cartesian Kerr-Schild Hamiltonian geodesic integrator
  // Used identically by both the real-time renderer and the GPU float32 verification pass.
  const KERR_GEODESIC_GLSL = `
  struct KSData {
    float r;
    float invR;
    float u;
    float gFactor;
    float H;
    float w;
    vec3 l;
  };

  KSData kerrSchildData(vec3 pos, float a) {
    float a2 = a * a;
    float R2 = dot(pos, pos);
    float s = R2 - a2;
    float disc = sqrt(max(s * s + 4.0 * a2 * pos.z * pos.z, 0.0));
    float r2;
    if (s >= 0.0) {
      r2 = 0.5 * (s + disc);
    } else {
      float denom = disc - s;
      r2 = denom > 1e-20 ? (2.0 * a2 * pos.z * pos.z) / denom : 0.0;
    }
    float r = sqrt(max(r2, 1e-12));
    float invR = 1.0 / r;
    float u = a * pos.z * invR * invR;
    float gFactor = 1.0 + u * u;
    float H = 2.0 / (r * gFactor);
    float w = 1.0 / (r2 + a2);
    vec3 l = vec3(
      w * (r * pos.x + a * pos.y),
      w * (r * pos.y - a * pos.x),
      pos.z * invR
    );
    KSData d;
    d.r = r;
    d.invR = invR;
    d.u = u;
    d.gFactor = gFactor;
    d.H = H;
    d.w = w;
    d.l = l;
    return d;
  }

  void geodesicRHS(
    vec3 pos, vec3 p, float pt, float a,
    out vec3 dpos, out vec3 dp, out KSData d
  ) {
    d = kerrSchildData(pos, a);
    float invG = 1.0 / d.gFactor;
    float invR2 = d.invR * d.invR;
    float a2 = a * a;

    // l^alpha p_alpha with l^mu = (-1, l.x, l.y, l.z)
    float lp = -pt + dot(d.l, p);
    float Hlp = d.H * lp;

    // dx^i / dlambda = p_i - H (l^alpha p_alpha) l_i
    dpos = p - Hlp * d.l;

    // dr / dx^i
    float drScale = d.invR * invG;
    vec3 drdx = vec3(
      pos.x * drScale,
      pos.y * drScale,
      (1.0 + a2 * invR2) * pos.z * drScale
    );

    // dH / dx^i
    float hCoeff = (2.0 * invR2) * invG * invG;
    vec3 dH = (hCoeff * (3.0 * d.u * d.u - 1.0)) * drdx;
    dH.z -= hCoeff * (2.0 * a * d.u * d.invR);

    // (d_i l^alpha) p_alpha
    float cr = (d.w * pos.x - 2.0 * d.r * d.w * d.l.x) * p.x
             + (d.w * pos.y - 2.0 * d.r * d.w * d.l.y) * p.y
             - (pos.z * invR2) * p.z;
    vec3 dlp = vec3(
      d.w * (d.r * p.x - a * p.y),
      d.w * (a * p.x + d.r * p.y),
      p.z * d.invR
    ) + cr * drdx;

    // dp_i / dlambda = 0.5 * (d_i H) * lp^2 + H * lp * (d_i l^alpha) p_alpha
    dp = (0.5 * lp * lp) * dH + Hlp * dlp;
  }

  void rk4Step(inout vec3 pos, inout vec3 p, float pt, float a, float h) {
    vec3 k1x, k1p, k2x, k2p, k3x, k3p, k4x, k4p;
    KSData dTmp;
    geodesicRHS(pos, p, pt, a, k1x, k1p, dTmp);
    geodesicRHS(pos + (0.5 * h) * k1x, p + (0.5 * h) * k1p, pt, a, k2x, k2p, dTmp);
    geodesicRHS(pos + (0.5 * h) * k2x, p + (0.5 * h) * k2p, pt, a, k3x, k3p, dTmp);
    geodesicRHS(pos + h * k3x, p + h * k3p, pt, a, k4x, k4p, dTmp);
    float h6 = h * (1.0 / 6.0);
    pos += h6 * (k1x + 2.0 * k2x + 2.0 * k3x + k4x);
    p   += h6 * (k1p + 2.0 * k2p + 2.0 * k3p + k4p);
  }
  `;

  const RAYTRACE_FRAG = `#version 300 es
  precision highp float;
  precision highp int;

  in vec2 vUv;
  out vec4 fragColor;

  uniform vec2 uResolution;
  uniform vec2 uJitter;
  uniform float uSpin;
  uniform float uRPlus;
  uniform float uRMinus;
  uniform float uRISCO;
  uniform float uROut;
  uniform float uTime;
  uniform float uFovTan;
  uniform float uPixelAng;
  uniform float uExposure;
  uniform int uDiskEnabled;
  uniform int uCinematic;
  uniform int uObserverInside;
  uniform int uFrameIndex;
  uniform int uMaxSteps;
  uniform vec3 uCamPos;
  uniform vec4 uE0;
  uniform vec4 uE1;
  uniform vec4 uE2;
  uniform vec4 uE3;
  uniform sampler2D uAccumTex;
  uniform float uBlendWeight;
  uniform float uStarBoost;
  uniform int uIsVerifyShot;

  ${KERR_GEODESIC_GLSL}

  // Exact covariant metric contraction g_{mu nu} v^nu = v_mu
  vec4 lowerKS(vec3 pos, float a, vec4 v) {
    KSData d = kerrSchildData(pos, a);
    vec4 lCov = vec4(1.0, d.l);
    float lv = dot(lCov, v);
    vec4 etaV = vec4(-v.x, v.y, v.z, v.w);
    return etaV + (d.H * lv) * lCov;
  }

  // Hash helpers (integer-free portable float hashes)
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yxx) * p3.zyx);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash33(i + vec3(0, 0, 0)).x;
    float n100 = hash33(i + vec3(1, 0, 0)).x;
    float n010 = hash33(i + vec3(0, 1, 0)).x;
    float n110 = hash33(i + vec3(1, 1, 0)).x;
    float n001 = hash33(i + vec3(0, 0, 1)).x;
    float n101 = hash33(i + vec3(1, 0, 1)).x;
    float n011 = hash33(i + vec3(0, 1, 1)).x;
    float n111 = hash33(i + vec3(1, 1, 1)).x;

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.54;
    for (int i = 0; i < 3; i++) {
      v += a * noise3(p);
      p = p * 2.07 + vec3(13.7, -7.3, 5.1);
      a *= 0.48;
    }
    return v;
  }

  // Smooth Planckian blackbody color in linear sRGB (T in Kelvin, ~1000K..40000K)
  vec3 blackbodyLinear(float tempK) {
    float t = clamp(tempK, 900.0, 40000.0) * 0.01;
    float r, g, b;
    if (t <= 66.0) {
      r = 1.0;
      g = clamp((99.4708025861 * log(max(t, 1.0)) - 161.1195681661) / 255.0, 0.0, 1.0);
      if (t <= 19.0) {
        b = 0.0;
      } else {
        b = clamp((138.5177312231 * log(max(t - 10.0, 1.0)) - 305.0447927307) / 255.0, 0.0, 1.0);
      }
    } else {
      r = clamp((329.698727446 * pow(t - 60.0, -0.1332047592)) / 255.0, 0.0, 1.0);
      g = clamp((288.1221695283 * pow(t - 60.0, -0.0755148492)) / 255.0, 0.0, 1.0);
      b = 1.0;
    }
    // Deep red ember falloff below 2200K
    float ember = smoothstep(750.0, 2100.0, tempK);
    vec3 srgb = vec3(r, g, b) * vec3(1.0, mix(0.28, 1.0, ember), mix(0.12, 1.0, ember));
    // Convert approx sRGB -> linear
    vec3 lin = pow(max(srgb, vec3(0.0)), vec3(2.2));
    // Normalize chroma while keeping rich Planckian color fidelity
    return lin;
  }

  // Cube-map coordinates without seam artifacts
  void dirToCube(vec3 dir, out float faceId, out vec2 faceUv) {
    vec3 ad = abs(dir);
    if (ad.x >= ad.y && ad.x >= ad.z) {
      faceId = dir.x > 0.0 ? 0.0 : 1.0;
      faceUv = vec2(dir.x > 0.0 ? -dir.z : dir.z, dir.y) / ad.x;
    } else if (ad.y >= ad.x && ad.y >= ad.z) {
      faceId = dir.y > 0.0 ? 2.0 : 3.0;
      faceUv = vec2(dir.x, dir.y > 0.0 ? -dir.z : dir.z) / ad.y;
    } else {
      faceId = dir.z > 0.0 ? 4.0 : 5.0;
      faceUv = vec2(dir.z > 0.0 ? dir.x : -dir.x, dir.y) / ad.z;
    }
    faceUv = faceUv * 0.5 + 0.5;
  }

  vec3 cubeToDir(float faceId, vec2 faceUv) {
    vec2 s = faceUv * 2.0 - 1.0;
    vec3 d;
    if (faceId < 0.5) d = vec3(1.0, s.y, -s.x);
    else if (faceId < 1.5) d = vec3(-1.0, s.y, s.x);
    else if (faceId < 2.5) d = vec3(s.x, 1.0, -s.y);
    else if (faceId < 3.5) d = vec3(s.x, -1.0, s.y);
    else if (faceId < 4.5) d = vec3(s.x, s.y, 1.0);
    else d = vec3(-s.x, s.y, -1.0);
    return normalize(d);
  }

  // Crisp single-layer procedural stars evaluated on the unit sphere (zero blurry blobs!)
  vec3 starLayer(
    vec3 dir, float faceId, vec2 faceUv,
    float gridSize, float density, float baseRadius, float baseLum,
    float pxAng, float bandBoost
  ) {
    vec2 g = faceUv * gridSize;
    vec2 cell = floor(g);
    vec3 rnd = hash33(vec3(cell, faceId * 17.3 + gridSize * 0.37));
    float prob = clamp(density + bandBoost, 0.0, 0.92);
    if (rnd.x > prob) return vec3(0.0);

    // Keep star center away from cell edges so no neighbor search or seam artifacts
    vec2 jitter = mix(vec2(0.20), vec2(0.80), hash33(vec3(cell + 11.7, faceId * 31.1 + gridSize)).xy);
    vec2 starUv = (cell + jitter) / gridSize;
    vec3 starDir = cubeToDir(faceId, starUv);

    // Exact chord distance on the unit sphere
    float dist = length(dir - starDir);

    // Magnitude distribution (few very bright stars, many crisp dim ones)
    float magRand = rnd.y;
    float lum = baseLum * (0.28 + 3.2 * pow(magRand, 4.2));
    float rTrue = baseRadius * mix(0.75, 1.38, pow(magRand, 1.8));

    // Crisp anti-aliased radius: never turns into a fat fuzzy blob,
    // and stretches into sharp Einstein arcs when lensed (pxAng shrinks relative to rTrue)!
    float rEff = max(rTrue, pxAng * 0.62);
    float normD = dist / rEff;
    if (normD > 3.6) return vec3(0.0);

    // Razor-sharp Gaussian core + subtle tiny hot pin for brightest stars
    float core = exp(-normD * normD * 3.8);
    // Keep lensed stars brighter (flux scaling only when subpixel)
    float areaScale = clamp(pow(rTrue / rEff, 1.15), 0.14, 1.0);
    float intensity = lum * core * areaScale;

    // Realistic stellar temperature distribution (O/B blue, A/F white, G yellow, K/M orange-red)
    float sp = rnd.z;
    float tempK = sp < 0.16 ? mix(12500.0, 26000.0, sp / 0.16)
                : sp < 0.45 ? mix(7200.0, 12500.0, (sp - 0.16) / 0.29)
                : sp < 0.78 ? mix(5000.0, 7200.0, (sp - 0.45) / 0.33)
                            : mix(3000.0, 5000.0, (sp - 0.78) / 0.22);
    vec3 starCol = blackbodyLinear(tempK);
    return starCol * intensity;
  }

  // Background celestial sphere: tilted Milky Way + 3 layers of sharp point stars
  // Plus gravitational lensing flux boost and relativistic Doppler shift (gStar = 1/E)
  vec3 sampleSky(vec3 dir, float pxAng, float magBoost, float gStar, bool diskOn) {
    // Galactic plane sweeps diagonally right behind the black hole (-X)
    vec3 galN = normalize(vec3(0.0, 0.50, 0.866));
    float galLat = dot(dir, galN);
    float galBand = exp(-galLat * galLat * 18.0);
    float galWide = exp(-galLat * galLat * 4.5);

    // Subtle Milky Way dust & luminous clouds
    float n1 = fbm3(dir * 5.2 + vec3(1.4, -2.3, 0.8));
    float n2 = fbm3(dir * 12.5 + vec3(-3.1, 4.7, 2.2));
    float dust = smoothstep(0.36, 0.74, n1 * 0.65 + n2 * 0.35);

    // Galactic core subtly behind the black hole (makes ?shot=4 lensing unmistakable!)
    float coreDot = max(dot(dir, normalize(vec3(-0.96, -0.22, 0.14))), 0.0);
    float coreGlow = pow(coreDot, 3.6) * galBand;
    float nebulaAmt = diskOn ? 0.30 : 0.68;

    vec3 galCool = vec3(0.015, 0.026, 0.058) * galWide * (0.45 + 0.65 * n1);
    vec3 galWarm = vec3(0.095, 0.062, 0.042) * coreGlow * (0.65 + 0.55 * n2);
    vec3 galArm = vec3(0.036, 0.044, 0.082) * galBand * (0.55 + 0.60 * n2);
    vec3 skyBg = (galCool + galWarm + galArm) * (1.0 - 0.72 * dust * galBand) * nebulaAmt;
    // Deep velvet space floor
    skyBg += vec3(0.0005, 0.0008, 0.0016);

    // Procedural cube-grid stars (3 sharpness scales)
    float faceId;
    vec2 faceUv;
    dirToCube(dir, faceId, faceUv);

    float mwBoost = galBand * 0.30;
    vec3 stars = vec3(0.0);
    float starGain = (diskOn ? 0.95 : 1.55) * uStarBoost;
    stars += starLayer(dir, faceId, faceUv, 20.0, 0.24, 0.00135, 3.1 * starGain, pxAng, mwBoost * 0.45);
    stars += starLayer(dir, faceId, faceUv, 46.0, 0.36, 0.00082, 1.55 * starGain, pxAng, mwBoost * 0.85);
    stars += starLayer(dir, faceId, faceUv, 96.0, 0.42, 0.00054, 0.72 * starGain, pxAng, mwBoost * 1.1);

    // Subtle hero arc stars right behind the BH in star-only mode (?shot=4)
    if (!diskOn) {
      vec3 sA = normalize(vec3(-0.996, 0.055, 0.052));
      vec3 sB = normalize(vec3(-0.989, -0.105, 0.088));
      vec3 sC = normalize(vec3(-0.986, 0.118, -0.102));
      vec3 sD = normalize(vec3(-0.993, -0.048, -0.086));
      float rH = max(0.00155, pxAng * 0.62);
      stars += blackbodyLinear(16500.0) * 4.4 * exp(-pow(length(dir - sA) / rH, 2.0) * 4.0);
      stars += blackbodyLinear(6200.0)  * 3.8 * exp(-pow(length(dir - sB) / rH, 2.0) * 4.0);
      stars += blackbodyLinear(10500.0) * 3.6 * exp(-pow(length(dir - sC) / rH, 2.0) * 4.0);
      stars += blackbodyLinear(4100.0)  * 3.4 * exp(-pow(length(dir - sD) / rH, 2.0) * 4.0);
    }

    // Apply subtle gravitational magnification boost (on top of exact geometric solid-angle stretching!)
    // Clamp gently so photon ring edge stays crisp and clean
    float lensGlow = mix(1.0, clamp(magBoost, 0.9, 2.4), 0.32);
    stars *= lensGlow;

    // Apply special + general relativistic Doppler shift for moving observers
    // gStar = omega_obs / omega_inf = 1 / E_inf
    float gClamped = clamp(gStar, 0.35, 2.6);
    if (uCinematic == 0 && abs(gClamped - 1.0) > 0.015) {
      // Shift color temperature (bluer ahead, redder behind) and relativistic brightness
      float shiftT = clamp(pow(gClamped, 1.35), 0.45, 2.3);
      vec3 dopplerTint = mix(
        vec3(1.28, 0.72, 0.46),
        vec3(0.68, 0.86, 1.38),
        smoothstep(0.55, 1.55, gClamped)
      );
      float beam = clamp(pow(gClamped, 2.1), 0.16, 4.2);
      stars = stars * dopplerTint * beam;
      skyBg = skyBg * mix(vec3(1.0), dopplerTint, 0.65) * clamp(pow(shiftT, 1.15), 0.25, 2.6);
    }

    return skyBg + stars;
  }

  // Evaluate Novikov-Thorne / Shakura-Sunyaev relativistic accretion disk emission at equatorial crossing
  vec4 shadeDisk(vec3 pos, vec3 p, float pt, float a, float dirZ, int crossingIdx) {
    KSData d = kerrSchildData(pos, a);
    float r = d.r;
    if (r < uRISCO || r > uROut) return vec4(0.0);

    // Exact prograde Keplerian 4-velocity on z=0: u^mu = u^t (1, -Omega y, Omega x, 0)
    float omega = 1.0 / (pow(r, 1.5) + a);
    vec4 vDisk = vec4(1.0, -omega * pos.y, omega * pos.x, 0.0);
    // Exact norm on z=0 in Kerr-Schild: -1 + Omega^2 (r^2 + a^2) + (2M/r)(1 - a Omega)^2
    float r2 = r * r;
    float a2 = a * a;
    float oneMinusAO = 1.0 - a * omega;
    float negNorm2 = 1.0 - omega * omega * (r2 + a2) - (2.0 / r) * oneMinusAO * oneMinusAO;
    float ut = 1.0 / sqrt(max(negNorm2, 1e-4));
    vec4 uDisk = vDisk * ut;

    // Exact redshift factor g = omega_obs / omega_emit = 1 / (-u_disk^mu p_mu)
    float wEmit = -(uDisk.x * pt + dot(uDisk.yzw, p));
    float g = clamp(1.0 / max(wEmit, 0.08), 0.18, 2.35);

    // Novikov-Thorne radial temperature profile (zero at r_ISCO, peak at 1.361 * r_ISCO)
    float uRatio = clamp(uRISCO / r, 0.0, 1.0);
    float fNT = pow(uRatio, 3.0) * max(1.0 - sqrt(uRatio), 0.0);
    float tProfile = clamp(pow(fNT, 0.25) / 0.48766, 0.0, 1.0);

    // Inner & outer soft edges (strictly zero inside r_ISCO)
    float innerFeather = smoothstep(uRISCO, uRISCO + max(0.18, 0.06 * uRISCO), r);
    float outerFeather = 1.0 - smoothstep(uROut * 0.56, uROut, r);
    float radialMask = innerFeather * outerFeather;

    // Periodic azimuthal sheared turbulent plasma filaments (ZERO seam at phi = +-pi!)
    float phi = atan(pos.y, pos.x);
    float logR = log(max(r / max(uRISCO, 0.9), 0.25));
    float shear = uTime * omega * 2.4;
    float ang1 = phi - shear + 4.2 * logR;
    float ang2 = phi * 2.0 - shear * 1.18 + 6.8 * logR;
    float ang3 = phi * 3.0 - shear * 0.92 - 3.6 * logR;

    vec3 np1 = vec3(cos(ang1) * 1.65, sin(ang1) * 1.65, r * 0.42);
    vec3 np2 = vec3(cos(ang2) * 2.45, sin(ang2) * 2.45, r * 0.88 + 4.3);
    vec3 np3 = vec3(cos(ang3) * 1.9, sin(ang3) * 1.9, r * 1.4 - 2.1);
    float f1 = fbm3(np1);
    float f2 = fbm3(np2);
    float f3 = noise3(np3);
    // Wispy magnetized spiral streaks rather than uniform concentric rings
    float warp = (f1 - 0.5) * 4.5 + (f2 - 0.5) * 2.2;
    float lanes = 0.52 + 0.48 * sin(logR * 12.0 + warp + phi * 1.0);
    float streaks = smoothstep(0.20, 0.88, 0.52 * f1 + 0.30 * f2 + 0.18 * f3);
    float filament = clamp(0.16 + 1.05 * streaks * mix(0.55, 1.25, lanes), 0.0, 1.40);

    // Physically hotter disk as spin increases and r_ISCO shrinks toward horizon
    float spinTempMult = clamp(pow(6.0 / max(uRISCO, 1.0), 0.32), 1.0, 1.62);
    float tEmitBase = (1650.0 + 3650.0 * tProfile) * spinTempMult;
    float tEmit = tEmitBase * mix(0.76, 1.18, clamp(filament, 0.0, 1.0));

    vec3 color;
    float alpha;
    // Grazing slant path-length optical depth boost (sharpens secondary arch & photon ring!)
    float slantBoost = clamp(1.0 / max(abs(dirZ), 0.30), 1.0, 2.25);

    if (uCinematic == 0) {
      // PHYSICAL MODE: full relativistic Doppler shift + gravitational redshift + g^4 beaming
      float tObs = g * tEmit;
      vec3 bb = blackbodyLinear(tObs);
      // Richer chromatic separation between approaching blue-white and receding deep ember-orange
      float blueMask = smoothstep(1.04, 1.48, g);
      float redMask = smoothstep(0.96, 0.54, g);
      bb = mix(bb, bb * vec3(0.62, 0.84, 1.45), blueMask * 0.72);
      bb = mix(bb, bb * vec3(1.38, 0.62, 0.24), redMask * 0.75);
      // Bolometric intensity scales as g^4; gentle power keeps crisp plasma detail visible on left
      float beam = pow(g, 3.35);
      float ringBoost = crossingIdx == 0 ? 1.0 : (crossingIdx == 1 ? 1.22 : 1.75);
      float baseBright = (0.28 + 1.62 * pow(tProfile, 1.18)) * (0.42 + 0.96 * filament);
      color = bb * baseBright * beam * ringBoost * mix(1.0, slantBoost, 0.42) * radialMask;
      alpha = clamp((0.30 + 0.58 * filament) * radialMask * (0.48 + 0.52 * pow(tProfile, 0.45)) * mix(1.0, 1.38, crossingIdx > 0 ? 1.0 : 0.0), 0.0, 0.95);
    } else {
      // CINEMATIC MODE (Interstellar style): remove azimuthal Doppler asymmetry!
      // Keep symmetric gravitational redshift + warm golden-amber Gargantua palette.
      float rRatio = clamp(2.0 / max(r, 2.04), 0.0, 0.88);
      float gGrav = sqrt(max(1.0 - rRatio, 0.16));
      float gSym = mix(gGrav, max(gGrav, 0.78), smoothstep(0.0, 0.9, a));
      float tObs = gSym * tEmit * 0.92;
      vec3 bb = blackbodyLinear(tObs) * vec3(1.16, 0.84, 0.52);
      float ringBoost = crossingIdx == 0 ? 1.0 : (crossingIdx == 1 ? 1.22 : 1.70);
      float baseBright = (0.34 + 1.55 * pow(tProfile, 1.10)) * (0.44 + 0.94 * filament);
      color = bb * baseBright * pow(gSym, 1.45) * ringBoost * mix(1.0, slantBoost, 0.40) * radialMask;
      alpha = clamp((0.32 + 0.58 * filament) * radialMask * (0.50 + 0.50 * pow(tProfile, 0.42)) * mix(1.0, 1.36, crossingIdx > 0 ? 1.0 : 0.0), 0.0, 0.95);
    }

    return vec4(color, alpha);
  }

  void main() {
    vec2 frag = gl_FragCoord.xy + uJitter;
    vec2 ndc = (frag / uResolution) * 2.0 - 1.0;
    float aspect = uResolution.x / uResolution.y;

    // Local sky direction in observer's orthonormal tetrad frame
    vec3 localDir = normalize(vec3(ndc.x * aspect * uFovTan, ndc.y * uFovTan, 1.0));

    // Future-directed photon 4-momentum arriving from localDir travels along -localDir
    vec4 pContra = uE0 - localDir.x * uE1 - localDir.y * uE2 - localDir.z * uE3;
    vec4 pCov = lowerKS(uCamPos, uSpin, pContra);
    float pt = pCov.x; // strictly conserved (-E_inf)
    vec3 p = pCov.yzw;
    vec3 pos = uCamPos;

    float rStop = (uObserverInside == 1)
      ? max(0.16, uRMinus + 0.025)
      : (uRPlus * 1.006);
    float rEscape = max(180.0, length(uCamPos) * 1.6 + 60.0);

    vec3 accum = vec3(0.0);
    float trans = 1.0;
    bool captured = false;
    bool escaped = false;
    bool hasExited = (uObserverInside == 0);
    int crossings = 0;
    float minR = 1e6;
    float prevZ = pos.z;
    vec3 prevPos = pos;
    vec3 prevP = p;
    vec3 lastDpos = vec3(0.0, 0.0, -1.0);
    float lastR = length(pos);

    // Exact GR theorem: any null ray with Killing energy E = -p_t <= 0 cannot reach exterior infinity!
    if (uObserverInside == 1 && pt >= 0.0) {
      captured = true;
    }

    for (int i = 0; i < 640; i++) {
      if (captured || i >= uMaxSteps) break;
      vec3 dpos, dp;
      KSData d;
      geodesicRHS(pos, p, pt, uSpin, dpos, dp, d);
      lastDpos = dpos;
      lastR = d.r;
      minR = min(minR, d.r);

      if (uObserverInside == 1) {
        if (d.r > uRPlus * 1.03) hasExited = true;
        // If a ray exited r+ and fell back to the horizon, it came from the past horizon (shadow)
        if (hasExited && d.r <= uRPlus * 1.006) {
          captured = true;
          break;
        }
      } else {
        if (d.r <= rStop) {
          captured = true;
          break;
        }
      }

      // Backward ray propagation direction is -dpos
      if (d.r >= rEscape && dot(pos, -dpos) > 0.0) {
        escaped = true;
        break;
      }

      // Adaptive step size: tracks BOTH spatial curvature and momentum growth near r+
      // (crucial because outgoing null rays traced backward in ingoing KS have p_r ~ 1/Delta!)
      float vMag = max(length(dpos), 1e-4);
      float pMag = max(length(p), 1e-4);
      float dpMag = max(length(dp), 1e-4);
      float dist;
      if (d.r > uRPlus * 1.02) {
        dist = max(d.r - 0.56 * uRPlus, 0.06);
      } else {
        dist = max(0.045 * d.r, 0.024);
      }

      // Early capture for rays plunging into the past horizon outside r+ (also big FPS win!)
      if (uObserverInside == 0 && pMag > 65.0 && d.r < uRPlus * 1.15) {
        captured = true;
        break;
      }
      if (uObserverInside == 1 && !hasExited && pMag > 120.0 && d.r <= uRPlus * 1.03) {
        captured = true;
        break;
      }

      float hSpace = (0.078 * dist) / vMag;
      float hMom = (0.072 * pMag) / dpMag;
      float hMag = min(hSpace, hMom);
      // Tighten around photon sphere so n=1,2 photon rings stay continuous and razor sharp
      if (d.r < 6.5 && d.r > uRPlus * 0.98) {
        hMag = min(hMag, (0.060 * max(d.r - 0.45 * uRPlus, 0.075)) / vMag);
      }
      // Tighten gently when approaching the accretion disk midplane
      if (uDiskEnabled == 1 && d.r > uRISCO * 0.8 && d.r < uROut * 1.15) {
        float vz = max(abs(dpos.z), 0.05);
        if (abs(pos.z) < 2.2) {
          float planeH = max(abs(pos.z) / vz * 0.65, 0.024);
          hMag = min(hMag, max(planeH, 0.030));
        }
      }
      // Fast escape in weak far field
      if (d.r > 16.0) {
        hMag = max(hMag, (0.16 * d.r) / vMag);
      }
      hMag = clamp(hMag, 1e-4, 26.0);

      prevPos = pos;
      prevP = p;
      prevZ = pos.z;

      // Integrate BACKWARD in affine parameter (h < 0)
      rk4Step(pos, p, pt, uSpin, -hMag);

      // Exact equatorial plane crossing test for accretion disk
      if (uDiskEnabled == 1 && trans > 0.008 && crossings < 6) {
        bool validStart = !(i == 0 && abs(prevZ) < 1e-3);
        if (validStart && ((prevZ > 0.0 && pos.z <= 0.0) || (prevZ < 0.0 && pos.z >= 0.0))) {
          float denom = pos.z - prevZ;
          float tc = abs(denom) > 1e-8 ? clamp(-prevZ / denom, 0.0, 1.0) : 0.5;
          vec3 cPos = mix(prevPos, pos, tc);
          vec3 cP = mix(prevP, p, tc);
          vec3 rayBack = normalize(-(pos - prevPos));
          vec4 dCol = shadeDisk(cPos, cP, pt, uSpin, rayBack.z, crossings);
          if (dCol.a > 0.001) {
            accum += trans * dCol.rgb * dCol.a;
            trans *= (1.0 - dCol.a);
            crossings++;
          }
        }
      }

      if (trans < 0.006) break;
    }

    // If a ray exhausted steps while still trapped close to the black hole, treat as shadow (never paint fake sky inside D-edge!)
    if (!escaped && lastR < 8.0) {
      captured = true;
    }

    // Outgoing ray direction toward distant celestial sphere
    vec3 skyDir = normalize(-lastDpos);

    // Guarded screen-space angular derivative for sharp stars + lensing magnification
    vec3 ddx = dFdx(skyDir);
    vec3 ddy = dFdy(skyDir);
    float rawPxAng = max(length(ddx), length(ddy));
    // Clamp derivative spikes at shadow/disk discontinuities
    float pxAng = clamp(rawPxAng, 0.00018, uPixelAng * 2.2);
    float jac = length(cross(ddx, ddy));
    float unlensedJac = max(uPixelAng * uPixelAng, 1e-10);
    float magBoost = (!captured && rawPxAng < 0.04 && jac > 1e-9)
      ? clamp(sqrt(unlensedJac / jac), 0.85, 3.0)
      : 1.0;

    if (!captured && trans > 0.004) {
      float gStar = 1.0 / max(-pt, 0.12);
      vec3 skyCol = sampleSky(skyDir, pxAng, magBoost, gStar, uDiskEnabled == 1);
      accum += trans * skyCol;
    }

    // Clamp extreme fireflies safely while preserving rich HDR dynamic range for bloom
    accum = clamp(accum * uExposure, vec3(0.0), vec3(18.0));

    if (uFrameIndex <= 0 || uBlendWeight >= 0.999) {
      fragColor = vec4(accum, 1.0);
    } else {
      vec3 prev = texture(uAccumTex, vUv).rgb;
      fragColor = vec4(mix(prev, accum, uBlendWeight), 1.0);
    }
  }`;

  // Bright-pass extract for clean selective HDR bloom (keeps background stars razor-sharp!)
  const BLOOM_EXTRACT_FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uTex;
  uniform float uThreshold;
  void main() {
    vec3 c = texture(uTex, vUv).rgb;
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float soft = clamp((lum - uThreshold + 0.35) / 0.70, 0.0, 1.0);
    float contrib = max(lum - uThreshold, 0.0) + soft * soft * 0.18;
    float weight = lum > 1e-4 ? contrib / lum : 0.0;
    fragColor = vec4(c * weight, 1.0);
  }`;

  const BLUR_FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uTex;
  uniform vec2 uDir;
  void main() {
    // 9-tap separable Gaussian blur
    vec3 sum = texture(uTex, vUv).rgb * 0.227027;
    sum += texture(uTex, vUv + uDir * 1.384615).rgb * 0.316216;
    sum += texture(uTex, vUv - uDir * 1.384615).rgb * 0.316216;
    sum += texture(uTex, vUv + uDir * 3.230769).rgb * 0.070270;
    sum += texture(uTex, vUv - uDir * 3.230769).rgb * 0.070270;
    fragColor = vec4(sum, 1.0);
  }`;

  const PRESENT_FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uSceneTex;
  uniform sampler2D uBloomTex;
  uniform float uBloomStrength;

  vec3 acesFilm(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec3 scene = texture(uSceneTex, vUv).rgb;
    vec3 bloom = texture(uBloomTex, vUv).rgb;
    vec3 hdr = scene + bloom * uBloomStrength;

    // Gentle cinematic vignette
    vec2 centered = vUv * 2.0 - 1.0;
    float vig = 1.0 - dot(centered, centered) * 0.09;
    hdr *= clamp(vig, 0.82, 1.0);

    vec3 mapped = acesFilm(hdr);
    vec3 srgb = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));
    fragColor = vec4(srgb, 1.0);
  }`;

  // GPU Float32 verification shader using the EXACT same KERR_GEODESIC_GLSL!
  // Outputs RGBA32F directly to a framebuffer read via readPixels(FLOAT).
  const VERIFY_GPU_FRAG = `#version 300 es
  precision highp float;
  precision highp int;

  out vec4 fragColor;

  uniform int uMode;       // 0: b_crit sweep, 1: weak-field b=1000M, 2: 1000-ray conservation
  uniform int uCount;
  uniform float uSpin;
  uniform float uRPlus;
  uniform float uStartR;
  uniform float uBMin;
  uniform float uBMax;

  ${KERR_GEODESIC_GLSL}

  void computeConserved(vec3 pos, vec3 p, float pt, float a, out float E, out float Lz, out float Q, out float Hval) {
    KSData d = kerrSchildData(pos, a);
    E = -pt;
    Lz = pos.x * p.y - pos.y * p.x;
    float Lx = pos.y * p.z - pos.z * p.y;
    float Ly = pos.z * p.x - pos.x * p.z;
    float u = pos.z * d.invR;
    float u2 = u * u;
    float s2 = max(1.0 - u2, 0.0);
    Q = Lx * Lx + Ly * Ly + a * a * (u2 * (p.x * p.x + p.y * p.y - E * E) - s2 * p.z * p.z);
    float lp = -pt + dot(d.l, p);
    Hval = 0.5 * (-pt * pt + dot(p, p) - d.H * lp * lp);
  }

  // Exact covariant lowering for null ray initialization in flat/far field or KS metric
  vec4 lowerKS(vec3 pos, float a, vec4 v) {
    KSData d = kerrSchildData(pos, a);
    vec4 lCov = vec4(1.0, d.l);
    float lv = dot(lCov, v);
    return vec4(-v.x, v.y, v.z, v.w) + (d.H * lv) * lCov;
  }

  void initEquatorialNull(float r0, float b, float a, out vec3 pos, out vec3 p, out float pt) {
    pos = vec3(r0, b, 0.0);
    // Approximate far-field ray aimed along -x (normalized with metric g(v,v)=0)
    vec3 dir = normalize(vec3(-1.0, 0.0, 0.0));
    KSData d = kerrSchildData(pos, a);
    vec4 lCov = vec4(1.0, d.l);
    float ld = dot(d.l, dir);
    // Solve g_{mu nu} (alpha e_t + dir)^mu (alpha e_t + dir)^nu = 0 for future-directed alpha > 0
    // (-1 + H) alpha^2 + 2 H ld alpha + (1 + H ld^2) = 0
    float A = -1.0 + d.H;
    float B = 2.0 * d.H * ld;
    float C = 1.0 + d.H * ld * ld;
    float disc = sqrt(max(B * B - 4.0 * A * C, 0.0));
    float alpha = (-B - disc) / (2.0 * A);
    vec4 vContra = vec4(alpha, dir);
    vec4 pCov = lowerKS(pos, a, vContra);
    // Normalize energy to E = -pt = 1
    float invE = 1.0 / max(-pCov.x, 1e-6);
    pt = -1.0;
    p = pCov.yzw * invE;
  }

  void main() {
    int idx = int(gl_FragCoord.x);
    if (idx >= uCount) {
      fragColor = vec4(0.0);
      return;
    }

    if (uMode == 0) {
      // Mode 0: Critical impact parameter sweep at a = 0
      float t = (uCount > 1) ? float(idx) / float(uCount - 1) : 0.0;
      float b = mix(uBMin, uBMax, t);
      vec3 pos, p;
      float pt;
      initEquatorialNull(uStartR, b, uSpin, pos, p, pt);

      float captured = 0.0;
      float minR = 1e6;
      float rStop = uRPlus * 1.006;
      vec3 lastDpos = vec3(1.0, 0.0, 0.0);
      // Note: initEquatorialNull gives future-directed photon moving along -x,
      // so integrating FORWARD (+h) sends the photon toward the black hole!
      for (int i = 0; i < 1600; i++) {
        vec3 dpos, dp;
        KSData d;
        geodesicRHS(pos, p, pt, uSpin, dpos, dp, d);
        lastDpos = dpos;
        minR = min(minR, d.r);
        if (d.r <= rStop) { captured = 1.0; break; }
        if (d.r > uStartR * 1.2 && dot(pos, dpos) > 0.0) break;
        float dist = max(d.r - 0.56 * uRPlus, 0.06);
        float vMag = max(length(dpos), 1e-4);
        float pMag = max(length(p), 1e-4);
        float dpMag = max(length(dp), 1e-4);
        if (pMag > 160.0 && d.r < uRPlus * 1.15) { captured = 1.0; break; }
        float hMag = min((0.045 * dist) / vMag, (0.045 * pMag) / dpMag);
        hMag = clamp(hMag, 1e-4, 12.0);
        rk4Step(pos, p, pt, uSpin, hMag);
      }
      fragColor = vec4(b, captured, minR, atan(lastDpos.y, lastDpos.x));
      return;
    }

    if (uMode == 1) {
      // Mode 1: Weak-field deflection at b = 1000M, a = 0 (float32 GPU)
      float b = uBMin;
      float startX = uStartR;
      vec3 pos, p;
      float pt;
      initEquatorialNull(startX, b, 0.0, pos, p, pt);

      // Note: initEquatorialNull sets future-directed ray moving along -x,
      // so integrating FORWARD (+h) sends photon from +startX past BH to -startX!
      vec3 lastDpos = vec3(-1.0, 0.0, 0.0);
      float minR = 1e6;
      int steps = 0;
      for (int i = 0; i < 2400; i++) {
        vec3 dpos, dp;
        KSData d;
        geodesicRHS(pos, p, pt, 0.0, dpos, dp, d);
        lastDpos = dpos;
        minR = min(minR, d.r);
        if (d.r > startX * 1.05 && dot(pos, dpos) > 0.0) break;
        float hMag = clamp(0.04 * d.r, 1.0, 120.0);
        rk4Step(pos, p, pt, 0.0, hMag);
        steps++;
      }
      vec3 dirOut = normalize(lastDpos);
      float defl = atan(-dirOut.y, -dirOut.x);
      fragColor = vec4(defl, minR, float(steps), dirOut.y);
      return;
    }

    // Mode 2: 1,000 rays at spin = 0.9 tracking max relative error of (E, Lz, Q, H)
    float fi = float(idx);
    // Deterministic quasi-random distribution across angles & impact parameters
    float f1 = fract(fi * 0.61803398875);
    float f2 = fract(fi * 0.38196601125 + 0.13);
    float f3 = fract(fi * 0.75487766625 + 0.27);
    float inc = mix(0.18, 2.96, f1);
    float az = f2 * 6.2831853;
    float r0 = 28.0;
    vec3 camPos = r0 * vec3(sin(inc) * cos(az), sin(inc) * sin(az), cos(inc));

    // Aim near the black hole across impact parameters b ~ [2.0, 14.0]
    float bAng = mix(0.08, 0.48, f3);
    float roll = fract(fi * 0.56984029) * 6.2831853;
    vec3 fwd = normalize(-camPos);
    vec3 ref = abs(fwd.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    vec3 right = normalize(cross(fwd, ref));
    vec3 up = normalize(cross(right, fwd));
    vec3 rayDir = normalize(fwd * cos(bAng) + (right * cos(roll) + up * sin(roll)) * sin(bAng));

    // Exact null photon in KS metric from future-directed dir = -rayDir
    vec3 propDir = -rayDir;
    KSData d0 = kerrSchildData(camPos, uSpin);
    float ld = dot(d0.l, propDir);
    float A = -1.0 + d0.H;
    float B = 2.0 * d0.H * ld;
    float C = 1.0 + d0.H * ld * ld;
    float disc = sqrt(max(B * B - 4.0 * A * C, 0.0));
    float alpha = (-B - disc) / (2.0 * A);
    vec4 pCov0 = lowerKS(camPos, uSpin, vec4(alpha, propDir));
    float invE = 1.0 / max(-pCov0.x, 1e-6);
    float pt = -1.0;
    vec3 p = pCov0.yzw * invE;
    vec3 pos = camPos;

    float E0, L0, Q0, H0;
    computeConserved(pos, p, pt, uSpin, E0, L0, Q0, H0);
    float EScale = max(abs(E0), 1e-6);
    float LScale = max(abs(L0), EScale);
    float QScale = max(abs(Q0), EScale * EScale);

    float maxErrE = 0.0, maxErrL = 0.0, maxErrQ = 0.0, maxErrH = 0.0;
    float rStop = uRPlus * 1.006;

    for (int i = 0; i < 600; i++) {
      vec3 dpos, dp;
      KSData d;
      geodesicRHS(pos, p, pt, uSpin, dpos, dp, d);
      if (d.r <= rStop) break;
      if (d.r > 120.0 && dot(pos, -dpos) > 0.0) break;

      float dist = max(d.r - 0.56 * uRPlus, 0.06);
      float vMag = max(length(dpos), 1e-4);
      float pMag = max(length(p), 1e-4);
      float dpMag = max(length(dp), 1e-4);
      if (pMag > 160.0 && d.r < uRPlus * 1.15) break;
      float hMag = min((0.056 * dist) / vMag, (0.052 * pMag) / dpMag);
      if (d.r > 28.0) hMag = max(hMag, (0.095 * d.r) / vMag);
      hMag = clamp(hMag, 1e-4, 12.0);
      rk4Step(pos, p, pt, uSpin, -hMag);

      float E, Lz, Q, Hv;
      computeConserved(pos, p, pt, uSpin, E, Lz, Q, Hv);
      float p2 = dot(p, p);
      maxErrE = max(maxErrE, abs(E - E0) / EScale);
      maxErrL = max(maxErrL, abs(Lz - L0) / LScale);
      maxErrQ = max(maxErrQ, abs(Q - Q0) / QScale);
      maxErrH = max(maxErrH, abs(Hv) / (EScale * EScale + p2));
    }

    fragColor = vec4(maxErrE, maxErrL, maxErrQ, maxErrH);
  }`;

  global.KerrShaders = {
    FULLSCREEN_VERT,
    RAYTRACE_FRAG,
    BLOOM_EXTRACT_FRAG,
    BLUR_FRAG,
    PRESENT_FRAG,
    VERIFY_GPU_FRAG,
  };
})(window);
