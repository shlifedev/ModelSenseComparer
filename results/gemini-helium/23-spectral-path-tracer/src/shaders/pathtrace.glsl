#version 300 es
// Spectral Hero-Wavelength Path Tracer (380-720 nm, CIE 1931 CMFs)
// Supports Kulla-Conty multiple-scattering GGX (energy-conserving rough metal & rough glass),
// exact Airy thin-film interference, Sellmeier glass dispersion, NEE + BSDF + MIS,
// thin-lens DoF, MRT G-buffer for interactive edge-aware denoising, and ?verify=1 modes.

// ---------- MRT Outputs ----------
layout(location = 0) out vec4 outAccum; // (X, Y, Z, sampleCount)
layout(location = 1) out vec4 outGBuf0; // (worldPos.xyz, depth)
layout(location = 2) out vec4 outGBuf1; // (worldNormal.xyz, matTag)
layout(location = 3) out vec4 outGBuf2; // (guideRGB.xyz, roughness)

// ---------- LUTs & Accumulation ----------
uniform sampler2D uLutE;        // 64x64: R = E_ggx(mu, rough)
uniform sampler2D uLutEAvg;     // 1x64:  R = E_avg_ggx(rough)
uniform sampler2D uLutDiel;     // 1024x32: R = E_enter, G = E_exit
uniform sampler2D uLutDielAvg;  // 32x32: R = E_avg_enter, G = E_avg_exit
uniform sampler2D uPrevAccum;

// ---------- Frame & Camera Uniforms ----------
uniform ivec2 uResolution;
uniform uint uFrame;
uniform int uAccumCount;
uniform int uSamplesPerFrame;
uniform int uMaxBounces;
uniform int uResetAccum;

uniform vec3 uCamPos;
uniform vec3 uCamForward;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTanHalfFov;
uniform float uAperture;
uniform float uFocusDist;

// ---------- Scene / Material / Light Controls ----------
uniform float uRoughness;
uniform int uMaterialMode;      // 0=scene default, 1=gold/metal, 2=dispersive glass, 3=thin film, 4=copper, 5=silver
uniform float uLightIntensity;
uniform float uLightTempK;
uniform float uLightAzimuthDeg;
uniform float uFilmThicknessNm;
uniform float uDispersionScale;
uniform int uGlassType;         // 0=BK7, 1=SF11, 2=Diamond, 3=Water

// ---------- Verification & Hybrid Caustic Uniforms ----------
uniform int uSampleMode;        // 0=MIS, 1=NEE-only, 2=BSDF-only
uniform int uCornellPureMode;   // 1 = pure Lambertian Cornell Box for verify parity check
uniform int uCausticEnabled;    // 1 = suppress L->S+->D->Cam already rendered by photon pass
uniform int uFurnaceMatType;    // 0=diffuse, 1=roughMetal(F=1), 2=roughGlass(lossless), 3=thinFilm
uniform float uFurnaceRough;
uniform float uFurnaceIOR;
uniform float uFurnaceFilmD;

// ---------- Manual Bilinear Kulla-Conty LUT Lookups (100% portable WebGL2) ----------
float sampleBilinear1(sampler2D tex, float x, float y, int w, int h) {
  float fx = clamp(x, 0.0, 1.0) * float(w - 1);
  float fy = clamp(y, 0.0, 1.0) * float(h - 1);
  int x0 = int(floor(fx));
  int y0 = int(floor(fy));
  int x1 = min(x0 + 1, w - 1);
  int y1 = min(y0 + 1, h - 1);
  float tx = fx - float(x0);
  float ty = fy - float(y0);
  float v00 = texelFetch(tex, ivec2(x0, y0), 0).r;
  float v10 = texelFetch(tex, ivec2(x1, y0), 0).r;
  float v01 = texelFetch(tex, ivec2(x0, y1), 0).r;
  float v11 = texelFetch(tex, ivec2(x1, y1), 0).r;
  return mix(mix(v00, v10, tx), mix(v01, v11, tx), ty);
}

float lookupEGgx(float mu, float rough) {
  return sampleBilinear1(uLutE, mu, rough, 64, 64);
}

float lookupEAvgGgx(float rough) {
  float fy = clamp(rough, 0.0, 1.0) * 63.0;
  int y0 = int(floor(fy));
  int y1 = min(y0 + 1, 63);
  float ty = fy - float(y0);
  float v0 = texelFetch(uLutEAvg, ivec2(0, y0), 0).r;
  float v1 = texelFetch(uLutEAvg, ivec2(0, y1), 0).r;
  return mix(v0, v1, ty);
}

float lookupDielSlice(int slice, float mu, float rough, bool isEnter) {
  float fx = clamp(mu, 0.0, 1.0) * 31.0;
  float fy = clamp(rough, 0.0, 1.0) * 31.0;
  int x0 = int(floor(fx));
  int y0 = int(floor(fy));
  int x1 = min(x0 + 1, 31);
  int y1 = min(y0 + 1, 31);
  float tx = fx - float(x0);
  float ty = fy - float(y0);
  int ox = slice * 32;
  vec2 v00 = texelFetch(uLutDiel, ivec2(ox + x0, y0), 0).rg;
  vec2 v10 = texelFetch(uLutDiel, ivec2(ox + x1, y0), 0).rg;
  vec2 v01 = texelFetch(uLutDiel, ivec2(ox + x0, y1), 0).rg;
  vec2 v11 = texelFetch(uLutDiel, ivec2(ox + x1, y1), 0).rg;
  vec2 r = mix(mix(v00, v10, tx), mix(v01, v11, tx), ty);
  return isEnter ? r.x : r.y;
}

float lookupEDiel(float mu, float rough, float n, bool isEnter) {
  float fn = clamp((n - 1.0) / 1.6, 0.0, 1.0) * 31.0;
  int s0 = int(floor(fn));
  int s1 = min(s0 + 1, 31);
  float tn = fn - float(s0);
  return mix(
    lookupDielSlice(s0, mu, rough, isEnter),
    lookupDielSlice(s1, mu, rough, isEnter),
    tn
  );
}

float lookupEAvgDiel(float rough, float n, bool isEnter) {
  float fn = clamp((n - 1.0) / 1.6, 0.0, 1.0) * 31.0;
  float fy = clamp(rough, 0.0, 1.0) * 31.0;
  int s0 = int(floor(fn)); int s1 = min(s0 + 1, 31);
  int y0 = int(floor(fy)); int y1 = min(y0 + 1, 31);
  float tn = fn - float(s0);
  float ty = fy - float(y0);
  vec2 v00 = texelFetch(uLutDielAvg, ivec2(s0, y0), 0).rg;
  vec2 v10 = texelFetch(uLutDielAvg, ivec2(s1, y0), 0).rg;
  vec2 v01 = texelFetch(uLutDielAvg, ivec2(s0, y1), 0).rg;
  vec2 v11 = texelFetch(uLutDielAvg, ivec2(s1, y1), 0).rg;
  vec2 r = mix(mix(v00, v10, tn), mix(v01, v11, tn), ty);
  return isEnter ? r.x : r.y;
}

// Compute approximate spectral average Fresnel for Kulla-Conty metal multi-bounce tinting
vec4 approxMetalFAvg(vec4 wl, int metalId) {
  if (metalId == 99) return vec4(1.0);
  vec4 f0 = fresnelConductor4(1.0, wl, metalId);
  // Schlick-consistent integral average: F_avg = (20/21)*F0 + (1/21)
  return f0 * (20.0 / 21.0) + vec4(1.0 / 21.0);
}

// ---------- Rect Area Light Definitions ----------
struct RectLight {
  vec3 center;
  vec3 uVec;    // half-width vector
  vec3 vVec;    // half-height vector
  vec3 normal;  // points into illuminated scene
  float area;
  float intensity;
  float kelvin;
};

RectLight makeRectLight(vec3 center, vec3 uVec, vec3 vVec, vec3 normal, float intensity, float kelvin) {
  RectLight l;
  l.center = center;
  l.uVec = uVec;
  l.vVec = vVec;
  l.normal = normalize(normal);
  l.area = 4.0 * length(cross(uVec, vVec));
  l.intensity = intensity;
  l.kelvin = kelvin;
  return l;
}

bool intersectRectLight(vec3 ro, vec3 rd, RectLight l, float tMin, float tMax, out float tHit) {
  float denom = dot(rd, l.normal);
  if (denom >= -1e-6) return false; // one-sided emitter facing l.normal
  float t = dot(l.center - ro, l.normal) / denom;
  if (t < tMin || t > tMax) return false;
  vec3 d = (ro + rd * t) - l.center;
  float uLen2 = dot(l.uVec, l.uVec);
  float vLen2 = dot(l.vVec, l.vVec);
  float uCoord = dot(d, l.uVec) / uLen2;
  float vCoord = dot(d, l.vVec) / vLen2;
  if (abs(uCoord) <= 1.0 && abs(vCoord) <= 1.0) {
    tHit = t;
    return true;
  }
  return false;
}

// Returns number of area lights for the current scene & populates light `idx`
int getSceneLightCount() {
#if SCENE_ID == 1
  return 1;
#elif SCENE_ID == 2
  return 2; // subtle overhead fill + slit housing glow
#elif SCENE_ID == 3
  return 3; // skylight softbox + warm right accent + cool left accent
#elif SCENE_ID == 4
  return 3; // overhead jeweler key + left cool strip + right warm strip
#elif SCENE_ID == 5
  return 3; // warm key + cool rim + soft overhead fill
#else
  return 0;
#endif
}

RectLight getSceneLight(int idx) {
  float az = uLightAzimuthDeg * (PI / 180.0);
  float cA = cos(az), sA = sin(az);
#if SCENE_ID == 1
  vec3 lc = vec3(sA * 0.28, 1.994, -0.05);
  return makeRectLight(lc, vec3(0.28, 0.0, 0.0), vec3(0.0, 0.0, 0.24), vec3(0.0, -1.0, 0.0), uLightIntensity, uLightTempK);
#elif SCENE_ID == 2
  if (idx == 0) {
    // Gentle wide overhead rim softbox well above prism refraction line of sight!
    return makeRectLight(vec3(-0.32 + sA * 0.5, 3.25, -0.55), vec3(1.85, 0.0, 0.0), vec3(0.0, 0.0, 0.65), vec3(0.0, -0.95, 0.30), uLightIntensity * 0.09, uLightTempK);
  }
  // Subtle front-left grazing highlight revealing left prism face & base edge cleanly
  return makeRectLight(vec3(-2.6, 2.35, 2.1), vec3(0.85, 0.0, 0.0), vec3(0.0, 0.55, 0.0), vec3(0.68, -0.45, -0.58), uLightIntensity * 0.06, 6800.0);
#elif SCENE_ID == 3
  if (idx == 0) {
    vec3 p = vec3(sA * 1.6, 3.6, -1.8);
    vec3 n = normalize(vec3(0.0, 0.55, 0.0) - p);
    vec3 r = normalize(cross(n, vec3(0.0, 0.0, -1.0)));
    if (length(r) < 0.1) r = vec3(1.0, 0.0, 0.0);
    vec3 u = normalize(cross(r, n));
    return makeRectLight(p, r * 2.2, u * 1.4, n, uLightIntensity * 0.42, uLightTempK);
  } else if (idx == 1) {
    vec3 p = vec3(3.4, 1.9, 1.1);
    vec3 n = normalize(vec3(0.0, 0.55, 0.0) - p);
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vec3 u = normalize(cross(n, r));
    return makeRectLight(p, r * 1.25, u * 1.35, n, uLightIntensity * 0.34, 4300.0);
  } else {
    vec3 p = vec3(-3.3, 2.1, 0.9);
    vec3 n = normalize(vec3(0.0, 0.55, 0.0) - p);
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vec3 u = normalize(cross(n, r));
    return makeRectLight(p, r * 1.25, u * 1.25, n, uLightIntensity * 0.32, 8200.0);
  }
#elif SCENE_ID == 4
  if (idx == 0) {
    vec3 p = vec3(sA * 1.25, 2.55, cA * 0.55);
    vec3 n = normalize(vec3(0.0, 0.40, 0.0) - p);
    vec3 r = normalize(cross(vec3(0.0, 0.0, 1.0), n));
    vec3 u = normalize(cross(n, r));
    return makeRectLight(p, r * 0.78, u * 0.52, n, uLightIntensity * 1.25, uLightTempK);
  } else if (idx == 1) {
    vec3 p = vec3(-2.15, 1.55, 0.95);
    vec3 n = normalize(vec3(0.0, 0.35, 0.0) - p);
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vec3 u = normalize(cross(n, r));
    return makeRectLight(p, r * 0.34, u * 0.92, n, uLightIntensity * 0.88, 9200.0);
  } else {
    vec3 p = vec3(2.05, 1.38, 1.15);
    vec3 n = normalize(vec3(0.0, 0.35, 0.0) - p);
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vec3 u = normalize(cross(n, r));
    return makeRectLight(p, r * 0.32, u * 0.84, n, uLightIntensity * 0.78, 4200.0);
  }
#elif SCENE_ID == 5
  if (idx == 0) {
    vec3 p = vec3(-2.6 * cA - 1.2 * sA, 3.1, 2.2 * cA - 2.6 * sA);
    vec3 n = normalize(vec3(0.0, 0.85, 0.0) - p);
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vec3 u = normalize(cross(n, r));
    return makeRectLight(p, r * 1.25, u * 1.25, n, uLightIntensity * 0.82, uLightTempK);
  } else if (idx == 1) {
    vec3 p = vec3(3.1 * cA, 2.15, -2.5 * cA - 1.5 * sA);
    vec3 n = normalize(vec3(0.0, 0.85, 0.0) - p);
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vec3 u = normalize(cross(n, r));
    return makeRectLight(p, r * 0.95, u * 1.45, n, uLightIntensity * 0.72, 8400.0);
  } else {
    return makeRectLight(vec3(0.0, 4.15, -0.2), vec3(1.5, 0.0, 0.0), vec3(0.0, 0.0, 1.5), vec3(0.0, -1.0, 0.0), uLightIntensity * 0.24, 6200.0);
  }
#else
  return makeRectLight(vec3(0.0, 5.0, 0.0), vec3(0.1, 0.0, 0.0), vec3(0.0, 0.0, 0.1), vec3(0.0, -1.0, 0.0), 0.0, 6504.0);
#endif
}

// ---------- Scene Ray Intersection ----------
Hit intersectScene(vec3 ro, vec3 rd, bool isPrimary, out int hitLightIdx) {
  Hit h = makeMiss();
  hitLightIdx = -1;
  float tH;
  vec3 nH;

  // Test area lights first (in Scene 1 keep ceiling light visible; in Scenes 2-5 hide floating studio softboxes from primary camera rays)
  int nLights = getSceneLightCount();
#if SCENE_ID == 1
  for (int i = 0; i < 3; i++) {
    if (i >= nLights) break;
    RectLight lt = getSceneLight(i);
    if (intersectRectLight(ro, rd, lt, EPS, h.t, tH)) {
      h.t = tH;
      h.pos = ro + rd * tH;
      h.normal = lt.normal;
      h.geoNormal = lt.normal;
      h.frontFace = true;
      h.matType = MAT_LIGHT;
      h.subId = i;
      h.albedo = vec3(1.0);
      h.roughness = 0.0;
      hitLightIdx = i;
    }
  }
#else
  if (!isPrimary) {
    for (int i = 0; i < 3; i++) {
      if (i >= nLights) break;
      RectLight lt = getSceneLight(i);
      if (intersectRectLight(ro, rd, lt, EPS, h.t, tH)) {
        h.t = tH;
        h.pos = ro + rd * tH;
        h.normal = lt.normal;
        h.geoNormal = lt.normal;
        h.frontFace = true;
        h.matType = MAT_LIGHT;
        h.subId = i;
        h.albedo = vec3(1.0);
        h.roughness = 0.0;
        hitLightIdx = i;
      }
    }
  }
#endif

#if SCENE_ID == 1
  // ---- Cornell Box ----
  vec3 ivory = vec3(0.75, 0.73, 0.69);
  vec3 redWall = vec3(0.66, 0.11, 0.09);
  vec3 greenWall = vec3(0.12, 0.45, 0.18);

  // Floor (y = 0)
  if (intersectQuadY(ro, rd, 0.0, -1.0, 1.0, -1.0, 1.0, EPS, h.t, tH)) {
    h.t = tH; h.pos = ro + rd * tH;
    setHitNormal(h, ro, rd, vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0));
    h.albedo = ivory; h.roughness = 1.0; h.matType = MAT_DIFFUSE;
    h.isCausticReceiver = true; hitLightIdx = -1;
  }
  // Ceiling (y = 2)
  if (intersectQuadY(ro, rd, 2.0, -1.0, 1.0, -1.0, 1.0, EPS, h.t, tH)) {
    h.t = tH; h.pos = ro + rd * tH;
    setHitNormal(h, ro, rd, vec3(0.0, -1.0, 0.0), vec3(0.0, -1.0, 0.0));
    h.albedo = ivory; h.roughness = 1.0; h.matType = MAT_DIFFUSE;
    h.isCausticReceiver = false; hitLightIdx = -1;
  }
  // Back wall (z = -1)
  if (abs(rd.z) > 1e-7) {
    tH = (-1.0 - ro.z) / rd.z;
    if (tH > EPS && tH < h.t) {
      vec3 p = ro + rd * tH;
      if (p.x >= -1.0 && p.x <= 1.0 && p.y >= 0.0 && p.y <= 2.0) {
        h.t = tH; h.pos = p;
        setHitNormal(h, ro, rd, vec3(0.0, 0.0, 1.0), vec3(0.0, 0.0, 1.0));
        h.albedo = ivory; h.roughness = 1.0; h.matType = MAT_DIFFUSE;
        h.isCausticReceiver = true; hitLightIdx = -1;
      }
    }
  }
  // Left wall (x = -1, red) & Right wall (x = +1, green)
  if (abs(rd.x) > 1e-7) {
    tH = (-1.0 - ro.x) / rd.x;
    if (tH > EPS && tH < h.t) {
      vec3 p = ro + rd * tH;
      if (p.z >= -1.0 && p.z <= 1.0 && p.y >= 0.0 && p.y <= 2.0) {
        h.t = tH; h.pos = p;
        setHitNormal(h, ro, rd, vec3(1.0, 0.0, 0.0), vec3(1.0, 0.0, 0.0));
        h.albedo = redWall; h.roughness = 1.0; h.matType = MAT_DIFFUSE;
        h.isCausticReceiver = false; hitLightIdx = -1;
      }
    }
    tH = (1.0 - ro.x) / rd.x;
    if (tH > EPS && tH < h.t) {
      vec3 p = ro + rd * tH;
      if (p.z >= -1.0 && p.z <= 1.0 && p.y >= 0.0 && p.y <= 2.0) {
        h.t = tH; h.pos = p;
        setHitNormal(h, ro, rd, vec3(-1.0, 0.0, 0.0), vec3(-1.0, 0.0, 0.0));
        h.albedo = greenWall; h.roughness = 1.0; h.matType = MAT_DIFFUSE;
        h.isCausticReceiver = false; hitLightIdx = -1;
      }
    }
  }

  if (uCornellPureMode == 1) {
    // Classic pure Lambertian Cornell Box for exact NEE vs BSDF vs MIS parity verification
    if (intersectBoxRotatedY(ro, rd, vec3(-0.34, 0.58, -0.30), vec3(0.27, 0.58, 0.27), 0.30, EPS, h.t, tH, nH)) {
      h.t = tH; h.pos = ro + rd * tH;
      setHitNormal(h, ro, rd, nH, nH);
      h.albedo = ivory; h.roughness = 1.0; h.matType = MAT_DIFFUSE; hitLightIdx = -1;
    }
    if (intersectBoxRotatedY(ro, rd, vec3(0.35, 0.29, 0.26), vec3(0.27, 0.29, 0.27), -0.32, EPS, h.t, tH, nH)) {
      h.t = tH; h.pos = ro + rd * tH;
      setHitNormal(h, ro, rd, nH, nH);
      h.albedo = ivory; h.roughness = 1.0; h.matType = MAT_DIFFUSE; hitLightIdx = -1;
    }
  } else {
    // Gallery Cornell Box: matte tall plinth + energy-conserving rough gold sphere + dispersive glass sphere + frosted sphere
    if (intersectBoxRotatedY(ro, rd, vec3(-0.36, 0.56, -0.38), vec3(0.26, 0.56, 0.26), 0.32, EPS, h.t, tH, nH)) {
      h.t = tH; h.pos = ro + rd * tH;
      setHitNormal(h, ro, rd, nH, nH);
      h.albedo = ivory; h.roughness = 1.0; h.matType = MAT_DIFFUSE;
      h.isCausticReceiver = true; hitLightIdx = -1;
    }
    // Front-left: Energy-conserving Rough Gold Sphere (tracks UI roughness & material mode)
    if (intersectSphere(ro, rd, vec3(-0.38, 0.28, 0.32), 0.28, EPS, h.t, tH, nH)) {
      h.t = tH; h.pos = ro + rd * tH;
      setHitNormal(h, ro, rd, nH, nH);
      h.isHeroObject = true; hitLightIdx = -1;
      if (uMaterialMode == 2) {
        h.matType = MAT_GLASS; h.subId = uGlassType; h.roughness = uRoughness; h.albedo = vec3(0.95);
      } else if (uMaterialMode == 3) {
        h.matType = MAT_THINFILM; h.filmD = uFilmThicknessNm + 120.0 * nH.y; h.roughness = 0.0; h.albedo = vec3(0.95);
      } else if (uMaterialMode == 4) {
        h.matType = MAT_METAL; h.subId = 1; h.roughness = uRoughness; h.albedo = vec3(0.95, 0.65, 0.52);
      } else if (uMaterialMode == 5) {
        h.matType = MAT_METAL; h.subId = 2; h.roughness = uRoughness; h.albedo = vec3(0.95);
      } else {
        h.matType = MAT_METAL; h.subId = 0; h.roughness = uRoughness; h.albedo = vec3(1.0, 0.78, 0.34);
      }
    }
    // Front-right: Clear Dispersive Glass Sphere casting luminous spectral caustics!
    if (intersectSphere(ro, rd, vec3(0.36, 0.35, 0.14), 0.35, EPS, h.t, tH, nH)) {
      h.t = tH; h.pos = ro + rd * tH;
      setHitNormal(h, ro, rd, nH, nH);
      h.matType = MAT_GLASS; h.subId = uGlassType;
      h.roughness = (uMaterialMode == 2) ? uRoughness : 0.0;
      h.albedo = vec3(0.99);
      h.isHeroObject = true; hitLightIdx = -1;
    }
    // Back-right: Frosted Rough Glass Sphere clearly visible beside tall block
    if (intersectSphere(ro, rd, vec3(0.14, 0.22, -0.58), 0.22, EPS, h.t, tH, nH)) {
      h.t = tH; h.pos = ro + rd * tH;
      setHitNormal(h, ro, rd, nH, nH);
      h.matType = MAT_GLASS; h.subId = 0;
      h.roughness = max(0.30, uRoughness);
      h.albedo = vec3(0.97);
      h.isHeroObject = true; hitLightIdx = -1;
    }
  }

#elif SCENE_ID == 2
  // ---- Darkroom Prism ----
  // Dark honed slate floor (y = 0)
  if (intersectPlaneY(ro, rd, 0.0, EPS, h.t, tH)) {
    vec3 p = ro + rd * tH;
    if (length(p.xz) < 18.0) {
      float grain = fbm2(p.xz * 2.5);
      h.t = tH; h.pos = p;
      setHitNormal(h, ro, rd, vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0));
      h.albedo = vec3(0.055 + 0.018 * grain);
      h.roughness = 1.0; h.matType = MAT_DIFFUSE;
      h.isCausticReceiver = true; hitLightIdx = -1;
    }
  }

  // Dark matte back wall (z = -2.4)
  if (abs(rd.z) > 1e-7) {
    tH = (-2.4 - ro.z) / rd.z;
    if (tH > EPS && tH < h.t) {
      vec3 p = ro + rd * tH;
      if (p.y >= 0.0 && p.y <= 5.5 && abs(p.x) < 10.0) {
        h.t = tH; h.pos = p;
        setHitNormal(h, ro, rd, vec3(0.0, 0.0, 1.0), vec3(0.0, 0.0, 1.0));
        h.albedo = vec3(0.025); h.roughness = 1.0; h.matType = MAT_DIFFUSE;
        h.isCausticReceiver = true; hitLightIdx = -1;
      }
    }
  }

  // Matte charcoal projection monolith on the right (x = 1.12, tilted slightly toward camera)
  // Captures the ENTIRE glowing 380-720 nm spectral rainbow band upright!
  if (intersectBoxRotatedY(ro, rd, vec3(1.16, 0.72, -0.05), vec3(0.045, 0.72, 0.88), -0.22, EPS, h.t, tH, nH)) {
    vec3 p = ro + rd * tH;
    float g = fbm2(p.yz * 4.5);
    h.t = tH; h.pos = p;
    setHitNormal(h, ro, rd, nH, nH);
    h.albedo = vec3(0.20 + 0.025 * g);
    h.roughness = 1.0; h.matType = MAT_DIFFUSE;
    h.isCausticReceiver = true; hitLightIdx = -1;
  }

  // Slim architectural dark obsidian pedestal beneath the prism (y ∈ [0, 0.64])
  if (intersectBoxRotatedY(ro, rd, vec3(PRISM_CENTER_BASE.x, 0.32, 0.0), vec3(0.38, 0.32, 0.40), 0.0, EPS, h.t, tH, nH)) {
    h.t = tH; h.pos = ro + rd * tH;
    setHitNormal(h, ro, rd, nH, nH);
    h.albedo = vec3(0.055, 0.057, 0.062); h.roughness = 0.28;
    h.matType = MAT_METAL; h.subId = 2;
    if (nH.y < 0.5) {
      h.matType = MAT_DIFFUSE; h.albedo = vec3(0.045, 0.046, 0.050); h.roughness = 1.0;
    } else {
      h.matType = MAT_DIFFUSE; h.albedo = vec3(0.065, 0.066, 0.070); h.roughness = 1.0;
    }
    h.isCausticReceiver = true; hitLightIdx = -1;
  }

  // Dark collimator aperture housing on the lower-left emitting the crisp white slit beam
  if (intersectBoxRotatedY(ro, rd, vec3(-2.14, 0.24, 0.0), vec3(0.18, 0.24, 0.26), 0.576, EPS, h.t, tH, nH)) {
    h.t = tH; h.pos = ro + rd * tH;
    setHitNormal(h, ro, rd, nH, nH);
    h.albedo = vec3(0.06, 0.062, 0.068); h.roughness = 0.55; h.matType = MAT_DIFFUSE;
    hitLightIdx = -1;
  }

  // Hero Equilateral Schott N-SF11 Flint Glass Prism!
  if (intersectPrism(ro, rd, EPS, h.t, tH, nH)) {
    h.t = tH; h.pos = ro + rd * tH;
    setHitNormal(h, ro, rd, nH, nH);
    h.matType = MAT_GLASS;
    h.subId = uGlassType;
    h.roughness = uRoughness;
    h.albedo = vec3(0.99);
    h.isHeroObject = true; hitLightIdx = -1;
  }

#elif SCENE_ID == 3
  // ---- Soap Bubbles & Oil Film ----
  // Dark wet basalt floor with bold swirling multi-order oil-film interference puddle
  if (intersectPlaneY(ro, rd, 0.0, EPS, h.t, tH)) {
    vec3 p = ro + rd * tH;
    float dist = length(p.xz * vec2(0.78, 1.02));
    if (dist < 14.0) {
      h.t = tH; h.pos = p;
      setHitNormal(h, ro, rd, vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0));
      vec2 q = p.xz * 1.45;
      vec2 warp = vec2(fbm2(q + vec2(1.7, 9.2)), fbm2(q + vec2(8.3, 2.8)));
      vec2 warp2 = vec2(fbm2(q * 1.8 + warp * 2.2), fbm2(q * 1.6 - warp * 1.8));
      float swirl = fbm2(q * 1.55 + warp2 * 2.3);
      float oilMask = smoothstep(3.4, 1.15, dist + 0.65 * (swirl - 0.5));
      if (oilMask > 0.0) {
        h.matType = MAT_OIL_FLOOR;
        // Bold multi-order rainbow bands fading smoothly to thin edge (zero sharp cutout!)
        h.filmD = clamp(uFilmThicknessNm * (0.28 + 1.55 * swirl) * oilMask, 20.0, 1150.0);
        float rx = fbm2(p.xz * 4.5 + vec2(0.04, 0.0)) - fbm2(p.xz * 4.5 - vec2(0.04, 0.0));
        float rz = fbm2(p.xz * 4.5 + vec2(0.0, 0.04)) - fbm2(p.xz * 4.5 - vec2(0.0, 0.04));
        vec3 rippleN = normalize(vec3(-rx * 0.08 * oilMask, 1.0, -rz * 0.08 * oilMask));
        setHitNormal(h, ro, rd, rippleN, vec3(0.0, 1.0, 0.0));
        h.albedo = vec3(0.010, 0.012, 0.017);
        h.roughness = mix(0.32, max(0.022, uRoughness * 0.35), smoothstep(0.0, 0.45, oilMask));
        h.isHeroObject = true;
      } else {
        float g = fbm2(p.xz * 3.6);
        h.matType = MAT_DIFFUSE;
        h.albedo = vec3(0.012 + 0.012 * g, 0.013 + 0.012 * g, 0.018 + 0.014 * g);
        h.roughness = 1.0;
      }
      hitLightIdx = -1;
    }
  }

  // 4 floating iridescent soap bubbles (exact Airy thin-film in air: n0=1, n1=1.34, n2=1)
  vec4 bubbles[4];
  bubbles[0] = vec4(-0.18, 0.78, 0.02, 0.52);   // Hero bubble
  bubbles[1] = vec4(0.66, 0.52, 0.24, 0.33);    // Foreground right
  bubbles[2] = vec4(-0.92, 0.58, -0.32, 0.29);  // Mid left
  bubbles[3] = vec4(0.32, 1.18, -0.44, 0.21);   // Upper back accent
  for (int i = 0; i < 4; i++) {
    vec3 bc = bubbles[i].xyz;
    float br = bubbles[i].w;
    if (intersectSphere(ro, rd, bc, br, EPS, h.t, tH, nH)) {
      h.t = tH; h.pos = ro + rd * tH;
      setHitNormal(h, ro, rd, nH, nH);
      h.matType = MAT_THINFILM;
      h.subId = i;
      vec2 sp = vec2(atan(nH.z, nH.x) * 0.9 + float(i) * 2.1, nH.y * 2.2);
      float w1 = fbm2(sp + vec2(3.1, 1.7));
      float w2 = fbm2(sp * 2.1 + w1 * 1.9);
      float grav = 0.60 + 0.72 * (0.5 - 0.5 * nH.y);
      h.filmD = clamp(uFilmThicknessNm * grav * (0.64 + 0.72 * w2), 80.0, 980.0);
      h.roughness = 0.0;
      h.albedo = vec3(0.98);
      h.isHeroObject = true;
      hitLightIdx = -1;
    }
  }

#elif SCENE_ID == 4
  // ---- Brilliant-Cut Diamond (57 facets in BVH!) ----
  // Deep brushed charcoal-obsidian velvet tabletop (y = 0)
  if (intersectPlaneY(ro, rd, 0.0, EPS, h.t, tH)) {
    vec3 p = ro + rd * tH;
    float r = length(p.xz);
    if (r < 12.0) {
      float grain = fbm2(p.xz * 7.5) * 0.5 + fbm2(p.xz * 22.0) * 0.5;
      float vig = smoothstep(5.5, 0.4, r);
      h.t = tH; h.pos = p;
      setHitNormal(h, ro, rd, vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0));
      h.albedo = vec3(0.020 + 0.015 * grain) * (0.45 + 0.55 * vig);
      h.roughness = 1.0; h.matType = MAT_DIFFUSE;
      h.isCausticReceiver = true; hitLightIdx = -1;
    }
  }

  // Subtle recessed dark stage rim ring
  if (intersectCylinderY(ro, rd, vec2(0.0, 0.0), -0.08, 0.0005, 1.95, EPS, h.t, tH, nH)) {
    // Only side/bottom bevel
    h.t = tH; h.pos = ro + rd * tH;
    setHitNormal(h, ro, rd, nH, nH);
    h.albedo = vec3(0.04, 0.042, 0.048); h.roughness = 0.45; h.matType = MAT_DIFFUSE;
    hitLightIdx = -1;
  }

  // 57-facet Tolkowsky Diamond via BVH
  {
    float bt, bu, bv;
    int bTri;
    if (intersectBVH(ro, rd, EPS, h.t, bt, bTri, bu, bv)) {
      int mType = MAT_GLASS;
      int sId = uGlassType; // default 2 = Diamond
      if (uMaterialMode == 1) { mType = MAT_METAL; sId = 0; }
      else if (uMaterialMode == 4) { mType = MAT_METAL; sId = 1; }
      else if (uMaterialMode == 5) { mType = MAT_METAL; sId = 2; }
      else if (uMaterialMode == 3) { mType = MAT_THINFILM; }
      fillMeshHit(h, ro, rd, bt, bTri, bu, bv, mType, sId, vec3(0.995), uRoughness, true);
      h.filmD = uFilmThicknessNm;
      hitLightIdx = -1;
    }
  }

#elif SCENE_ID == 5
  // ---- Procedural 131,072-Triangle Fluted Trefoil Sculpture ----
  // Dark gallery floor (y = -0.36)
  if (intersectPlaneY(ro, rd, -0.36, EPS, h.t, tH)) {
    vec3 p = ro + rd * tH;
    if (length(p.xz) < 18.0) {
      float g = fbm2(p.xz * 2.2);
      h.t = tH; h.pos = p;
      setHitNormal(h, ro, rd, vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0));
      h.albedo = vec3(0.085 + 0.03 * g, 0.083 + 0.028 * g, 0.086 + 0.026 * g);
      h.roughness = 1.0; h.matType = MAT_DIFFUSE;
      hitLightIdx = -1;
    }
  }

  // Honed dark slate circular museum plinth (y ∈ [-0.36, 0.0], r = 1.32)
  if (intersectCylinderY(ro, rd, vec2(0.0, 0.0), -0.36, 0.0, 1.32, EPS, h.t, tH, nH)) {
    vec3 p = ro + rd * tH;
    float g = fbm2(p.xz * 3.8 + p.y * 2.5);
    h.t = tH; h.pos = p;
    setHitNormal(h, ro, rd, nH, nH);
    h.albedo = vec3(0.11 + 0.04 * g, 0.112 + 0.038 * g, 0.118 + 0.038 * g);
    h.roughness = 1.0; h.matType = MAT_DIFFUSE;
    hitLightIdx = -1;
  }

  // 131,072-Triangle Sculpture via Custom SAH BVH!
  {
    float bt, bu, bv;
    int bTri;
    if (intersectBVH(ro, rd, EPS, h.t, bt, bTri, bu, bv)) {
      int mType = MAT_METAL;
      int sId = 0; // Gold/bronze default
      vec3 alb = vec3(0.95);
      if (uMaterialMode == 2) { mType = MAT_GLASS; sId = uGlassType; }
      else if (uMaterialMode == 3) { mType = MAT_THINFILM; }
      else if (uMaterialMode == 4) { mType = MAT_METAL; sId = 1; }
      else if (uMaterialMode == 5) { mType = MAT_METAL; sId = 2; }
      else if (uMaterialMode == 6) { mType = MAT_DIFFUSE; alb = vec3(0.78, 0.75, 0.70); }
      else { mType = MAT_METAL; sId = 0; }
      fillMeshHit(h, ro, rd, bt, bTri, bu, bv, mType, sId, alb, uRoughness, true);
      h.filmD = uFilmThicknessNm;
      hitLightIdx = -1;
    }
  }

#elif SCENE_ID == 99
  // ---- White Furnace Verification Scene ----
  if (intersectSphere(ro, rd, vec3(0.0, 0.0, 0.0), 1.0, EPS, h.t, tH, nH)) {
    h.t = tH; h.pos = ro + rd * tH;
    setHitNormal(h, ro, rd, nH, nH);
    h.matType = MAT_FURNACE;
    h.subId = uFurnaceMatType;
    h.roughness = uFurnaceRough;
    h.filmD = uFurnaceFilmD;
    h.albedo = vec3(1.0);
  }
#endif

  return h;
}

// Fast visibility shadow ray (returns true if unoccluded between ro and target)
bool isVisible(vec3 ro, vec3 dir, float maxDist) {
  int dummy;
  Hit h = intersectScene(ro, dir, false, dummy);
  if (h.matType == MAT_LIGHT) return true;
  return h.t > maxDist - 2e-3;
}

// Subtle studio environment dome (strictly equal-energy 1.0 for SCENE_ID == 99!)
vec4 evaluateEnv(vec3 rd, vec4 wl) {
#if SCENE_ID == 99
  return vec4(1.0); // Exact equal-energy white furnace L_e(λ) = 1.0!
#elif SCENE_ID == 1
  // Subtle warm studio bounce outside Cornell box opening so gold/glass front rims gleam richly
  float frontBounce = smoothstep(0.1, 0.9, rd.z) * 0.24;
  float g = 0.5 + 0.5 * rd.y;
  return rgbToSpectrum4(vec3(0.055 * (0.6 + 0.4 * g) + frontBounce), wl);
#elif SCENE_ID == 2
  // Pitch-dark optical lab chamber with smooth cool-neutral grazing ambient so the crystal prism silhouette gleams cleanly
  float rim = pow(clamp(1.0 - abs(rd.y), 0.0, 1.0), 3.0) * 0.018;
  float edgeBack = pow(max(0.0, -rd.z), 4.0) * 0.022;
  return vec4(0.004 + rim + edgeBack);
#elif SCENE_ID == 3
  // Deep velvety moody backdrop with a luminous soft cyclorama bounce behind the bubbles
  // so grazing reflections ignite the swirling multi-order oil-film puddle with vivid rainbows!
  float h = clamp(rd.y, 0.0, 1.0);
  vec3 skyCol = mix(vec3(0.032, 0.038, 0.056), vec3(0.007, 0.010, 0.018), pow(h, 0.52));
  // Broad soft luminous band reflected by the oil puddle (peaks slightly away from camera horizon)
  float puddleBounce = exp(-pow((rd.y - 0.24) / 0.18, 2.0)) * smoothstep(0.45, -0.65, rd.z) * 0.42;
  float softHorizon = exp(-abs(rd.y - 0.08) * 14.0) * 0.08;
  float win = pow(max(0.0, dot(rd, normalize(vec3(-0.35, 0.48, 0.80)))), 5.0) * 0.36;
  float win2 = pow(max(0.0, dot(rd, normalize(vec3(0.55, 0.36, 0.74)))), 6.0) * 0.30;
  vec3 envRGB = skyCol
    + vec3(0.95, 0.96, 1.0) * puddleBounce
    + vec3(0.28, 0.32, 0.42) * softHorizon
    + vec3(1.0, 0.96, 0.90) * win
    + vec3(0.75, 0.86, 1.0) * win2;
  return rgbToSpectrum4(clamp(envRGB, 0.0, 1.8), wl);
#elif SCENE_ID == 4
  // High-contrast dark jeweler's dome with crisp subtle rim highlights
  float h = clamp(rd.y, 0.0, 1.0);
  float ring = exp(-abs(rd.y - 0.38) * 18.0) * 0.16;
  float spot = pow(max(0.0, dot(rd, normalize(vec3(0.3, 0.85, 0.4)))), 12.0) * 0.38;
  vec3 envRGB = mix(vec3(0.008, 0.009, 0.012), vec3(0.024, 0.027, 0.036), h) + vec3(ring + spot);
  return rgbToSpectrum4(envRGB, wl);
#elif SCENE_ID == 5
  // Deep moody museum charcoal cyclorama making 24k brushed gold flutes blaze!
  float h = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 envRGB = mix(vec3(0.022, 0.022, 0.026), vec3(0.068, 0.072, 0.084), pow(h, 1.4));
  float topGlow = pow(max(0.0, rd.y), 3.0) * 0.09;
  envRGB += vec3(0.14, 0.135, 0.125) * topGlow;
  return rgbToSpectrum4(envRGB, wl);
#else
  return vec4(0.0);
#endif
}

// ---------- Direct Area Light Sampling (NEE + MIS Power Heuristic) ----------
float powerHeuristic(float pdfA, float pdfB) {
  float a2 = pdfA * pdfA;
  float b2 = pdfB * pdfB;
  return a2 / max(1e-20, a2 + b2);
}

// Evaluate diffuse + rough-metal + rough-glass BRDF/PDF for NEE toward light direction `wi`
void evalBSDFForNEE(
  Hit h, vec3 wo, vec3 wi, vec4 wl, bool heroOnly,
  out vec4 fCos, out float pdfBsdf
) {
  fCos = vec4(0.0);
  pdfBsdf = 0.0;
  vec3 n = h.normal;
  float NoL = dot(n, wi);
  float NoV = max(1e-5, dot(n, wo));

  if (h.matType == MAT_DIFFUSE) {
    if (NoL <= 0.0) return;
    vec4 alb = rgbToSpectrum4(h.albedo, wl);
    fCos = alb * (INV_PI * NoL);
    pdfBsdf = NoL * INV_PI;
    return;
  }

  if (h.matType == MAT_METAL) {
    if (NoL <= 0.0) return;
    float r = clamp(h.roughness, 0.0, 1.0);
    if (r <= 0.005) return; // delta mirror
    float a = max(0.001, r * r);
    vec3 halfV = normalize(wo + wi);
    float NoH = max(0.0, dot(n, halfV));
    float VoH = clamp(dot(wo, halfV), 0.0, 1.0);
    float D = ggxD(NoH, a);
    float G1 = smithG1(NoV, a);
    float G2 = smithG2(NoV, NoL, a);
    vec4 F = fresnelConductor4(VoH, wl, h.subId);
    vec4 fss = F * (D * G2 / max(1e-6, 4.0 * NoV * NoL));

    // Kulla-Conty multiple-scattering lobe
    float Ev = lookupEGgx(NoV, r);
    float El = lookupEGgx(NoL, r);
    float Eavg = lookupEAvgGgx(r);
    vec4 Favg = approxMetalFAvg(wl, h.subId);
    vec4 Fms = (Favg * Favg * Eavg) / max(vec4(1e-5), vec4(1.0) - Favg * (1.0 - Eavg));
    float msGeom = (1.0 - Ev) * (1.0 - El) / max(1e-5, PI * (1.0 - Eavg));
    vec4 fms = Fms * msGeom;

    fCos = (fss + fms) * NoL;

    // Combined MIS sampling PDF (VNDF single-scattering + cosine multi-scattering)
    float wMs = clamp(1.0 - Ev, 0.0, 1.0);
    float pdfSpec = (D * G1 * VoH) / max(1e-6, 4.0 * NoV * max(1e-6, VoH));
    float pdfMs = NoL * INV_PI;
    pdfBsdf = mix(pdfSpec, pdfMs, wMs);
    return;
  }

  if (h.matType == MAT_GLASS) {
    float r = clamp(h.roughness, 0.0, 1.0);
    if (r <= 0.005) return; // smooth delta glass
    float a = max(0.001, r * r);
    float nGlass = sellmeierIOR(wl.x, h.subId, uDispersionScale);
    float etaI = h.frontFace ? 1.0 : nGlass;
    float etaT = h.frontFace ? nGlass : 1.0;
    float eta = etaI / etaT;
    bool isEnter = h.frontFace;

    float Ev = lookupEDiel(NoV, r, nGlass, isEnter);
    float EavgV = lookupEAvgDiel(r, nGlass, isEnter);
    float EavgOther = lookupEAvgDiel(r, nGlass, !isEnter);
    float tMsShare = (1.0 - EavgOther) / max(1e-5, (1.0 - EavgV) + (1.0 - EavgOther));
    float rMsShare = 1.0 - tMsShare;
    float wMs = clamp(1.0 - Ev, 0.0, 1.0);

    if (NoL > 0.0) {
      // Reflection lobe
      vec3 halfV = normalize(wo + wi);
      float NoH = max(0.0, dot(n, halfV));
      float VoH = clamp(dot(wo, halfV), 0.0, 1.0);
      float D = ggxD(NoH, a);
      float G1 = smithG1(NoV, a);
      float G2 = smithG2(NoV, NoL, a);
      float F = fresnelDielectric(VoH, etaI, etaT);
      float fss = F * D * G2 / max(1e-6, 4.0 * NoV * NoL);
      float El = lookupEDiel(NoL, r, nGlass, isEnter);
      float fms = rMsShare * (1.0 - Ev) * (1.0 - El) / max(1e-5, PI * (1.0 - EavgV));
      fCos = vec4(heroOnly ? (fss + fms) * NoL : (fss + fms) * NoL);
      float pdfSpec = F * (D * G1 / max(1e-6, 4.0 * NoV));
      float pdfMs = rMsShare * NoL * INV_PI;
      pdfBsdf = mix(pdfSpec, pdfMs, wMs);
    } else if (NoL < 0.0) {
      // Transmission lobe evaluated at hero wavelength (consistent for heroOnly and multi-wl)
      float absNoL = -NoL;
      vec3 ht = -(etaI * wo + etaT * wi);
      float hLen = length(ht);
      if (hLen > 1e-6) {
        ht /= hLen;
        if (dot(ht, n) < 0.0) ht = -ht;
        float VoH = dot(wo, ht);
        float LiH = dot(wi, ht);
        if (VoH > 0.0 && LiH < 0.0) {
          float F = fresnelDielectric(VoH, etaI, etaT);
          float D = ggxD(max(0.0, dot(n, ht)), a);
          float G1 = smithG1(NoV, a);
          float G2 = smithG2(NoV, absNoL, a);
          float denom = etaI * VoH + etaT * LiH;
          float denom2 = max(1e-8, denom * denom);
          float fss = (1.0 - F) * D * G2 * abs(VoH * LiH) * (etaT * etaT) / max(1e-6, NoV * absNoL * denom2);
          float El = lookupEDiel(absNoL, r, nGlass, !isEnter);
          float fms = tMsShare * (1.0 - Ev) * (1.0 - El) / max(1e-5, PI * (1.0 - EavgOther));
          fCos = vec4((fss + fms) * absNoL);
          float pdfSpec = (1.0 - F) * (D * G1 * VoH / max(1e-6, NoV)) * (etaT * etaT * abs(LiH) / denom2);
          float pdfMs = tMsShare * absNoL * INV_PI;
          pdfBsdf = mix(pdfSpec, pdfMs, wMs);
        }
      }
    }
    return;
  }

  if (h.matType == MAT_OIL_FLOOR && NoL > 0.0) {
    // Oil film on dark wet substrate: thin-film specular reflection + dark diffuse base underneath
    float r = clamp(h.roughness, 0.02, 1.0);
    float a = max(0.001, r * r);
    vec3 halfV = normalize(wo + wi);
    float NoH = max(0.0, dot(n, halfV));
    float VoH = clamp(dot(wo, halfV), 0.0, 1.0);
    float D = ggxD(NoH, a);
    float G1 = smithG1(NoV, a);
    float G2 = smithG2(NoV, NoL, a);
    vec4 R = thinFilmReflectance4(wl, VoH, h.filmD, 1.0, 1.49, 1.333, 0.0);
    vec4 baseAlb = rgbToSpectrum4(h.albedo, wl);
    fCos = (R * (D * G2 / max(1e-6, 4.0 * NoV * NoL)) + (vec4(1.0) - R) * baseAlb * INV_PI) * NoL;
    float pSpec = clamp(0.25 * (R.x + R.y + R.z + R.w), 0.05, 0.95);
    float pdfSpec = D * G1 / max(1e-6, 4.0 * NoV);
    float pdfDiff = NoL * INV_PI;
    pdfBsdf = mix(pdfDiff, pdfSpec, pSpec);
    return;
  }
}

vec4 sampleDirectLights(Hit h, vec3 wo, vec4 wl, bool heroOnly, inout uint rng) {
  if (uSampleMode == 2) return vec4(0.0); // BSDF-only mode
  int nLights = getSceneLightCount();
  if (nLights == 0) return vec4(0.0);

  int li = int(min(float(nLights - 1), floor(randFloat(rng) * float(nLights))));
  RectLight lt = getSceneLight(li);
  vec2 u = randVec2(rng) * 2.0 - 1.0;
  vec3 lp = lt.center + lt.uVec * u.x + lt.vVec * u.y;
  vec3 toL = lp - h.pos;
  float dist2 = dot(toL, toL);
  float dist = sqrt(max(1e-10, dist2));
  vec3 wi = toL / dist;

  float cosLight = dot(lt.normal, -wi);
  if (cosLight <= 0.0) return vec4(0.0);

  // Offset shadow ray origin toward hemisphere of wi
  float side = dot(wi, h.geoNormal) >= 0.0 ? 1.0 : -1.0;
  vec3 shadowOrig = h.pos + h.geoNormal * (side * EPS * 2.0);
  if (!isVisible(shadowOrig, wi, dist)) return vec4(0.0);

  vec4 fCos;
  float pdfBsdf;
  evalBSDFForNEE(h, wo, wi, wl, heroOnly, fCos, pdfBsdf);
  if (dot(fCos, fCos) <= 0.0) return vec4(0.0);

  float pdfLight = dist2 / max(1e-8, lt.area * cosLight);
  float misW = (uSampleMode == 1) ? 1.0 : powerHeuristic(pdfLight, pdfBsdf);
  vec4 Le = blackbodySPD4(wl, lt.kelvin) * lt.intensity;

  return fCos * Le * (misW * float(nLights) / max(1e-8, pdfLight));
}

// ---------- Path Tracer Main ----------
vec4 tracePath(vec3 ro, vec3 rd, vec4 wl, inout uint rng, out vec3 firstPos, out vec3 firstNorm, out vec3 firstAlb, out float firstDepth, out float firstRough, out float firstTag) {
  vec4 radiance = vec4(0.0);
  vec4 throughput = vec4(1.0);
  bool heroOnly = false;
  bool lastSpecular = true;
  float lastBsdfPdf = 1.0;
  bool sawDiffuseReceiver = false;
  bool sawSmoothGlassAfterDiff = false;

  firstPos = ro + rd * 50.0;
  firstNorm = vec3(0.0, 1.0, 0.0);
  firstAlb = vec3(0.0);
  firstDepth = 50.0;
  firstRough = 1.0;
  firstTag = 0.0;

  int maxB = uMaxBounces;
  for (int bounce = 0; bounce < 48; bounce++) {
    if (bounce >= maxB) break;

    int hitLightIdx;
    Hit h = intersectScene(ro, rd, bounce == 0, hitLightIdx);

    if (h.t >= INF * 0.5) {
      vec4 env = evaluateEnv(rd, wl);
      radiance += throughput * env;
      break;
    }

    if (bounce == 0) {
      firstPos = h.pos;
      firstNorm = h.normal;
      firstDepth = h.t;
      firstRough = h.roughness;
      if (h.matType == MAT_DIFFUSE) {
        firstAlb = h.albedo;
        firstTag = 1.0;
      } else if (h.matType == MAT_LIGHT) {
        firstAlb = vec3(1.0);
        firstTag = 3.0;
      } else if (h.matType == MAT_OIL_FLOOR) {
        firstAlb = vec3(0.45);
        firstTag = 2.0;
      } else {
        firstAlb = vec3(0.85);
        firstTag = 2.0;
      }
    }

    vec3 wo = -rd;

    // Area Light Hit
    if (h.matType == MAT_LIGHT) {
      if (uCausticEnabled == 1 && sawDiffuseReceiver && sawSmoothGlassAfterDiff) {
        // Already rendered crisply by progressive spectral caustic photon pass
        break;
      }
      RectLight lt = getSceneLight(hitLightIdx);
      vec4 Le = blackbodySPD4(wl, lt.kelvin) * lt.intensity;
      if (bounce == 0 || lastSpecular || uSampleMode == 2) {
        radiance += throughput * Le;
      } else if (uSampleMode == 0) {
        // MIS weight for BSDF hitting area light
        float dist2 = h.t * h.t;
        float cosLight = max(1e-6, dot(lt.normal, wo));
        float pdfLight = (dist2 / max(1e-8, lt.area * cosLight)) / float(getSceneLightCount());
        float misW = powerHeuristic(lastBsdfPdf, pdfLight);
        radiance += throughput * Le * misW;
      }
      // In NEE-only mode (uSampleMode == 1), bounce hits to area light return 0 to avoid double-counting!
      break;
    }

    // ---- Material Scattering ----
    if (h.matType == MAT_DIFFUSE) {
      sawDiffuseReceiver = sawDiffuseReceiver || h.isCausticReceiver;
      // NEE direct light sampling
      radiance += throughput * sampleDirectLights(h, wo, wl, heroOnly, rng);
      vec4 alb = rgbToSpectrum4(h.albedo, wl);
      vec3 wi = sampleCosineHemisphere(randVec2(rng), h.normal);
      lastBsdfPdf = max(1e-6, dot(h.normal, wi) * INV_PI);
      lastSpecular = false;
      throughput *= alb;
      ro = h.pos + h.geoNormal * (EPS * 2.0);
      rd = wi;

    } else if (h.matType == MAT_FURNACE) {
      // Exact white furnace test materials (lossless energy conservation verification!)
      float NoV = max(1e-5, dot(h.normal, wo));
      if (h.subId == 0) {
        // Lossless Lambertian (albedo = 1.0)
        rd = sampleCosineHemisphere(randVec2(rng), h.normal);
        ro = h.pos + h.geoNormal * (EPS * 2.0);
      } else if (h.subId == 1) {
        // Lossless Rough Metal (F = 1.0) with Kulla-Conty multiple-scattering GGX
        float r = clamp(h.roughness, 0.0, 1.0);
        if (r <= 0.005) {
          rd = reflect(-wo, h.normal);
          ro = h.pos + h.geoNormal * (EPS * 2.0);
        } else {
          float a = max(0.001, r * r);
          float Ev = lookupEGgx(NoV, r);
          float wMs = clamp(1.0 - Ev, 0.0, 1.0);
          if (randFloat(rng) < wMs) {
            // Multiple-scattering lobe: integral = 1 - Ev -> weight = 1.0!
            rd = sampleCosineHemisphere(randVec2(rng), h.normal);
            float NoL = max(1e-5, dot(h.normal, rd));
            float El = lookupEGgx(NoL, r);
            float Eavg = lookupEAvgGgx(r);
            // Divide by wMs since selected with prob wMs:
            float w = (1.0 - El) / max(1e-5, 1.0 - Eavg);
            throughput *= vec4(w);
          } else {
            vec3 t, b; buildONB(h.normal, t, b);
            vec3 ve = vec3(dot(wo, t), dot(wo, b), NoV);
            vec3 mLocal = sampleGGXVNDF_Local(ve, a, randVec2(rng));
            vec3 m = normalize(t * mLocal.x + b * mLocal.y + h.normal * mLocal.z);
            rd = reflect(-wo, m);
            float NoL = dot(h.normal, rd);
            if (NoL <= 0.0) { throughput = vec4(0.0); break; }
            float w = (smithG2(NoV, NoL, a) / max(1e-6, smithG1(NoV, a))) / max(1e-5, Ev);
            throughput *= vec4(w);
          }
          ro = h.pos + h.geoNormal * (EPS * 2.0);
        }
      } else if (h.subId == 2) {
        // Lossless Rough Glass (n = uFurnaceIOR) with Kulla-Conty multiple scattering!
        float r = clamp(h.roughness, 0.0, 1.0);
        float nG = uFurnaceIOR;
        float etaI = h.frontFace ? 1.0 : nG;
        float etaT = h.frontFace ? nG : 1.0;
        if (r <= 0.005) {
          float F = fresnelDielectric(NoV, etaI, etaT);
          if (randFloat(rng) < F) {
            rd = reflect(-wo, h.normal);
            ro = h.pos + h.geoNormal * (EPS * 2.0);
          } else {
            vec3 tDir = refract(-wo, h.normal, etaI / etaT);
            if (dot(tDir, tDir) < 0.5) {
              rd = reflect(-wo, h.normal);
              ro = h.pos + h.geoNormal * (EPS * 2.0);
            } else {
              rd = normalize(tDir);
              ro = h.pos - h.geoNormal * (EPS * 2.0);
            }
          }
        } else {
          float a = max(0.001, r * r);
          bool isEnter = h.frontFace;
          float Ev = lookupEDiel(NoV, r, nG, isEnter);
          float wMs = clamp(1.0 - Ev, 0.0, 1.0);
          if (randFloat(rng) < wMs) {
            float EavgV = lookupEAvgDiel(r, nG, isEnter);
            float EavgO = lookupEAvgDiel(r, nG, !isEnter);
            float tShare = (1.0 - EavgO) / max(1e-5, (1.0 - EavgV) + (1.0 - EavgO));
            if (randFloat(rng) < tShare) {
              // Transmission MS lobe
              rd = sampleCosineHemisphere(randVec2(rng), -h.normal);
              float absNoL = max(1e-5, dot(-h.normal, rd));
              float El = lookupEDiel(absNoL, r, nG, !isEnter);
              float w = (1.0 - El) / max(1e-5, 1.0 - EavgO);
              throughput *= vec4(w);
              ro = h.pos - h.geoNormal * (EPS * 2.0);
            } else {
              // Reflection MS lobe
              rd = sampleCosineHemisphere(randVec2(rng), h.normal);
              float NoL = max(1e-5, dot(h.normal, rd));
              float El = lookupEDiel(NoL, r, nG, isEnter);
              float w = (1.0 - El) / max(1e-5, 1.0 - EavgV);
              throughput *= vec4(w);
              ro = h.pos + h.geoNormal * (EPS * 2.0);
            }
          } else {
            vec3 t, b; buildONB(h.normal, t, b);
            vec3 ve = vec3(dot(wo, t), dot(wo, b), NoV);
            vec3 mLocal = sampleGGXVNDF_Local(ve, a, randVec2(rng));
            vec3 m = normalize(t * mLocal.x + b * mLocal.y + h.normal * mLocal.z);
            float voM = clamp(dot(wo, m), 0.0, 1.0);
            float F = fresnelDielectric(voM, etaI, etaT);
            if (randFloat(rng) < F) {
              rd = reflect(-wo, m);
              float NoL = dot(h.normal, rd);
              if (NoL <= 0.0) { throughput = vec4(0.0); break; }
              float w = (smithG2(NoV, NoL, a) / max(1e-6, smithG1(NoV, a))) / max(1e-5, Ev);
              throughput *= vec4(w);
              ro = h.pos + h.geoNormal * (EPS * 2.0);
            } else {
              vec3 tDir = refract(-wo, m, etaI / etaT);
              if (dot(tDir, tDir) < 0.5 || dot(tDir, h.normal) >= 0.0) {
                throughput = vec4(0.0); break;
              }
              rd = normalize(tDir);
              float absNoL = -dot(rd, h.normal);
              float w = (smithG2(NoV, absNoL, a) / max(1e-6, smithG1(NoV, a))) / max(1e-5, Ev);
              throughput *= vec4(w);
              ro = h.pos - h.geoNormal * (EPS * 2.0);
            }
          }
        }
      } else {
        // Lossless Airy Thin-Film Soap Bubble (n0=1, n1=1.34, n2=1)
        vec4 R = thinFilmReflectance4(wl, NoV, h.filmD, 1.0, 1.34, 1.0, 0.0);
        float pRefl = clamp(0.25 * (R.x + R.y + R.z + R.w), 0.05, 0.95);
        if (randFloat(rng) < pRefl) {
          throughput *= R / pRefl;
          rd = reflect(-wo, h.normal);
          ro = h.pos + h.geoNormal * (EPS * 2.0);
        } else {
          throughput *= (vec4(1.0) - R) / (1.0 - pRefl);
          rd = -wo;
          ro = h.pos - h.geoNormal * (EPS * 2.0);
        }
      }
      lastSpecular = true;

    } else if (h.matType == MAT_METAL) {
      float NoV = max(1e-5, dot(h.normal, wo));
      float r = clamp(h.roughness, 0.0, 1.0);
      if (r <= 0.005) {
        vec4 F = fresnelConductor4(NoV, wl, h.subId);
        throughput *= F;
        rd = reflect(-wo, h.normal);
        ro = h.pos + h.geoNormal * (EPS * 2.0);
        lastSpecular = true;
      } else {
        radiance += throughput * sampleDirectLights(h, wo, wl, heroOnly, rng);
        float a = max(0.001, r * r);
        float Ev = lookupEGgx(NoV, r);
        float Eavg = lookupEAvgGgx(r);
        vec4 Favg = approxMetalFAvg(wl, h.subId);
        vec4 Fms = (Favg * Favg * Eavg) / max(vec4(1e-5), vec4(1.0) - Favg * (1.0 - Eavg));
        float wMs = clamp(1.0 - Ev, 0.0, 1.0);

        vec3 wi;
        if (randFloat(rng) < wMs) {
          wi = sampleCosineHemisphere(randVec2(rng), h.normal);
          float NoL = max(1e-5, dot(h.normal, wi));
          float El = lookupEGgx(NoL, r);
          float w = (1.0 - El) / max(1e-5, 1.0 - Eavg);
          throughput *= Fms * w;
          float pdfSpec = ggxD(max(0.0, dot(h.normal, normalize(wo + wi))), a) * smithG1(NoV, a) / max(1e-6, 4.0 * NoV);
          lastBsdfPdf = mix(pdfSpec, NoL * INV_PI, wMs);
        } else {
          vec3 t, b; buildONB(h.normal, t, b);
          vec3 ve = vec3(dot(wo, t), dot(wo, b), NoV);
          vec3 mLocal = sampleGGXVNDF_Local(ve, a, randVec2(rng));
          vec3 m = normalize(t * mLocal.x + b * mLocal.y + h.normal * mLocal.z);
          wi = reflect(-wo, m);
          float NoL = dot(h.normal, wi);
          if (NoL <= 0.0) break;
          float VoH = clamp(dot(wo, m), 0.0, 1.0);
          vec4 F = fresnelConductor4(VoH, wl, h.subId);
          float gRatio = (smithG2(NoV, NoL, a) / max(1e-6, smithG1(NoV, a))) / max(1e-5, Ev);
          throughput *= F * gRatio;
          float pdfSpec = ggxD(max(0.0, dot(h.normal, m)), a) * smithG1(NoV, a) / max(1e-6, 4.0 * NoV);
          lastBsdfPdf = mix(pdfSpec, NoL * INV_PI, wMs);
        }
        lastSpecular = false;
        ro = h.pos + h.geoNormal * (EPS * 2.0);
        rd = wi;
      }

    } else if (h.matType == MAT_GLASS) {
      float NoV = max(1e-5, dot(h.normal, wo));
      float r = clamp(h.roughness, 0.0, 1.0);
      float nG = sellmeierIOR(wl.x, h.subId, uDispersionScale);
      float etaI = h.frontFace ? 1.0 : nG;
      float etaT = h.frontFace ? nG : 1.0;

      if (r <= 0.005) {
        if (sawDiffuseReceiver) sawSmoothGlassAfterDiff = true;
        // Exact dispersive reflection/refraction with Sellmeier n(λ)
        float F;
        if (!heroOnly) {
          vec4 F4 = vec4(
            fresnelDielectric(NoV, h.frontFace ? 1.0 : sellmeierIOR(wl.x, h.subId, uDispersionScale), h.frontFace ? sellmeierIOR(wl.x, h.subId, uDispersionScale) : 1.0),
            fresnelDielectric(NoV, h.frontFace ? 1.0 : sellmeierIOR(wl.y, h.subId, uDispersionScale), h.frontFace ? sellmeierIOR(wl.y, h.subId, uDispersionScale) : 1.0),
            fresnelDielectric(NoV, h.frontFace ? 1.0 : sellmeierIOR(wl.z, h.subId, uDispersionScale), h.frontFace ? sellmeierIOR(wl.z, h.subId, uDispersionScale) : 1.0),
            fresnelDielectric(NoV, h.frontFace ? 1.0 : sellmeierIOR(wl.w, h.subId, uDispersionScale), h.frontFace ? sellmeierIOR(wl.w, h.subId, uDispersionScale) : 1.0)
          );
          F = clamp(0.25 * (F4.x + F4.y + F4.z + F4.w), 0.02, 0.9999);
          if (randFloat(rng) < F) {
            throughput *= F4 / F;
            rd = reflect(-wo, h.normal);
            ro = h.pos + h.geoNormal * (EPS * 2.0);
          } else {
            // Collapse to hero wavelength on dispersive refraction!
            float nHero = sellmeierIOR(wl.x, h.subId, uDispersionScale);
            float nComp = sellmeierIOR(wl.y, h.subId, uDispersionScale);
            if (abs(nHero - nComp) > 1e-5) {
              throughput *= vec4(4.0 * (1.0 - F4.x) / (1.0 - F), 0.0, 0.0, 0.0);
              heroOnly = true;
            } else {
              throughput *= (vec4(1.0) - F4) / (1.0 - F);
            }
            vec3 tDir = refract(-wo, h.normal, etaI / etaT);
            if (dot(tDir, tDir) < 0.5) {
              rd = reflect(-wo, h.normal);
              ro = h.pos + h.geoNormal * (EPS * 2.0);
            } else {
              rd = normalize(tDir);
              ro = h.pos - h.geoNormal * (EPS * 2.0);
            }
          }
        } else {
          F = fresnelDielectric(NoV, etaI, etaT);
          if (randFloat(rng) < F) {
            rd = reflect(-wo, h.normal);
            ro = h.pos + h.geoNormal * (EPS * 2.0);
          } else {
            vec3 tDir = refract(-wo, h.normal, etaI / etaT);
            if (dot(tDir, tDir) < 0.5) {
              rd = reflect(-wo, h.normal);
              ro = h.pos + h.geoNormal * (EPS * 2.0);
            } else {
              rd = normalize(tDir);
              ro = h.pos - h.geoNormal * (EPS * 2.0);
            }
          }
        }
        lastSpecular = true;
      } else {
        // Energy-conserving Rough Dispersive Dielectric (Kulla-Conty 2017)
        if (!heroOnly && uDispersionScale > 0.0) {
          float nH0 = sellmeierIOR(wl.x, h.subId, uDispersionScale);
          float nH1 = sellmeierIOR(wl.y, h.subId, uDispersionScale);
          if (abs(nH0 - nH1) > 1e-5) {
            throughput *= vec4(4.0, 0.0, 0.0, 0.0);
            heroOnly = true;
          }
        }
        radiance += throughput * sampleDirectLights(h, wo, wl, heroOnly, rng);

        float a = max(0.001, r * r);
        bool isEnter = h.frontFace;
        float Ev = lookupEDiel(NoV, r, nG, isEnter);
        float EavgV = lookupEAvgDiel(r, nG, isEnter);
        float EavgO = lookupEAvgDiel(r, nG, !isEnter);
        float tShare = (1.0 - EavgO) / max(1e-5, (1.0 - EavgV) + (1.0 - EavgO));
        float wMs = clamp(1.0 - Ev, 0.0, 1.0);

        if (randFloat(rng) < wMs) {
          if (randFloat(rng) < tShare) {
            rd = sampleCosineHemisphere(randVec2(rng), -h.normal);
            float absNoL = max(1e-5, dot(-h.normal, rd));
            float El = lookupEDiel(absNoL, r, nG, !isEnter);
            throughput *= vec4((1.0 - El) / max(1e-5, 1.0 - EavgO));
            lastBsdfPdf = max(1e-6, wMs * tShare * absNoL * INV_PI);
            ro = h.pos - h.geoNormal * (EPS * 2.0);
          } else {
            rd = sampleCosineHemisphere(randVec2(rng), h.normal);
            float NoL = max(1e-5, dot(h.normal, rd));
            float El = lookupEDiel(NoL, r, nG, isEnter);
            throughput *= vec4((1.0 - El) / max(1e-5, 1.0 - EavgV));
            lastBsdfPdf = max(1e-6, wMs * (1.0 - tShare) * NoL * INV_PI);
            ro = h.pos + h.geoNormal * (EPS * 2.0);
          }
          lastSpecular = false;
        } else {
          vec3 t, b; buildONB(h.normal, t, b);
          vec3 ve = vec3(dot(wo, t), dot(wo, b), NoV);
          vec3 mLocal = sampleGGXVNDF_Local(ve, a, randVec2(rng));
          vec3 m = normalize(t * mLocal.x + b * mLocal.y + h.normal * mLocal.z);
          float voM = clamp(dot(wo, m), 0.0, 1.0);
          float F = fresnelDielectric(voM, etaI, etaT);
          if (randFloat(rng) < F) {
            rd = reflect(-wo, m);
            float NoL = dot(h.normal, rd);
            if (NoL <= 0.0) break;
            float w = (smithG2(NoV, NoL, a) / max(1e-6, smithG1(NoV, a))) / max(1e-5, Ev);
            throughput *= vec4(w);
            float pdfSpec = F * (ggxD(max(0.0, dot(h.normal, m)), a) * smithG1(NoV, a) / max(1e-6, 4.0 * NoV));
            lastBsdfPdf = max(1e-6, (1.0 - wMs) * pdfSpec + wMs * (1.0 - tShare) * NoL * INV_PI);
            ro = h.pos + h.geoNormal * (EPS * 2.0);
            lastSpecular = false;
          } else {
            vec3 tDir = refract(-wo, m, etaI / etaT);
            if (dot(tDir, tDir) < 0.5 || dot(tDir, h.normal) >= 0.0) break;
            rd = normalize(tDir);
            float absNoL = -dot(rd, h.normal);
            float w = (smithG2(NoV, absNoL, a) / max(1e-6, smithG1(NoV, a))) / max(1e-5, Ev);
            throughput *= vec4(w);
            float liM = dot(rd, m);
            float denom = etaI * voM + etaT * liM;
            float pdfSpec = (1.0 - F) * (ggxD(max(0.0, dot(h.normal, m)), a) * smithG1(NoV, a) * voM / max(1e-6, NoV)) * (etaT * etaT * abs(liM) / max(1e-8, denom * denom));
            lastBsdfPdf = max(1e-6, (1.0 - wMs) * pdfSpec + wMs * tShare * absNoL * INV_PI);
            ro = h.pos - h.geoNormal * (EPS * 2.0);
            lastSpecular = false;
          }
        }
      }

    } else if (h.matType == MAT_THINFILM) {
      // Exact Airy Thin-Film Soap Bubble in air (n0=1.0, n1=1.34 dispersive, n2=1.0)
      float NoV = max(1e-5, dot(h.normal, wo));
      float n1 = sellmeierIOR(wl.x, 3, 1.0); // water/soap dispersion
      vec4 R = thinFilmReflectance4(wl, NoV, h.filmD, 1.0, n1, 1.0, 0.0);
      float pRefl = clamp(0.25 * (R.x + R.y + R.z + R.w), 0.06, 0.94);
      if (randFloat(rng) < pRefl) {
        throughput *= R / pRefl;
        rd = reflect(-wo, h.normal);
        ro = h.pos + h.geoNormal * (EPS * 2.0);
      } else {
        throughput *= (vec4(1.0) - R) / (1.0 - pRefl);
        rd = -wo; // thin film (<1μm): straight-through transmission
        ro = h.pos - h.geoNormal * (EPS * 2.0);
      }
      lastSpecular = true;

    } else if (h.matType == MAT_OIL_FLOOR) {
      // Iridescent oil film on dark wet substrate (n0=1.0, n1=1.49 oil, n2=1.333 water)
      float NoV = max(1e-5, dot(h.normal, wo));
      float r = clamp(h.roughness, 0.02, 1.0);
      float a = max(0.001, r * r);
      vec4 R = thinFilmReflectance4(wl, NoV, h.filmD, 1.0, 1.49, 1.333, 0.0);
      radiance += throughput * sampleDirectLights(h, wo, wl, heroOnly, rng);

      float pSpec = clamp(0.25 * (R.x + R.y + R.z + R.w), 0.08, 0.95);
      if (randFloat(rng) < pSpec) {
        vec3 t, b; buildONB(h.normal, t, b);
        vec3 ve = vec3(dot(wo, t), dot(wo, b), NoV);
        vec3 mLocal = sampleGGXVNDF_Local(ve, a, randVec2(rng));
        vec3 m = normalize(t * mLocal.x + b * mLocal.y + h.normal * mLocal.z);
        vec3 wi = reflect(-wo, m);
        float NoL = dot(h.normal, wi);
        if (NoL <= 0.0) break;
        float VoH = clamp(dot(wo, m), 0.0, 1.0);
        vec4 R2 = thinFilmReflectance4(wl, VoH, h.filmD, 1.0, 1.49, 1.333, 0.0);
        float gRatio = smithG2(NoV, NoL, a) / max(1e-6, smithG1(NoV, a));
        throughput *= (R2 * gRatio) / pSpec;
        float pdfSpec = ggxD(max(0.0, dot(h.normal, m)), a) * smithG1(NoV, a) / max(1e-6, 4.0 * NoV);
        lastBsdfPdf = max(1e-6, mix(NoL * INV_PI, pdfSpec, pSpec));
        rd = wi;
      } else {
        vec3 wi = sampleCosineHemisphere(randVec2(rng), h.normal);
        vec4 baseAlb = rgbToSpectrum4(h.albedo, wl);
        throughput *= ((vec4(1.0) - R) * baseAlb) / (1.0 - pSpec);
        float NoL = max(1e-5, dot(h.normal, wi));
        float pdfSpec = ggxD(max(0.0, dot(h.normal, normalize(wo + wi))), a) * smithG1(NoV, a) / max(1e-6, 4.0 * NoV);
        lastBsdfPdf = max(1e-6, mix(NoL * INV_PI, pdfSpec, pSpec));
        rd = wi;
      }
      lastSpecular = false;
      ro = h.pos + h.geoNormal * (EPS * 2.0);
    }

    // Russian roulette ONLY for normal rendering (disabled in white furnace & verify checks for exactness!)
#if SCENE_ID != 99
    if (bounce >= 6 && uSampleMode == 0 && uCornellPureMode == 0) {
      float maxT = max(max(throughput.x, throughput.y), max(throughput.z, throughput.w));
      float q = clamp(maxT, 0.05, 0.96);
      if (randFloat(rng) > q) break;
      throughput /= q;
    }
#endif
    if (max(max(throughput.x, throughput.y), max(throughput.z, throughput.w)) <= 1e-6) break;
  }

  // Gentle firefly clamp only during interactive normal view (never during verify modes!)
#if SCENE_ID != 99
  if (uCornellPureMode == 0) {
    float maxL = max(max(radiance.x, radiance.y), max(radiance.z, radiance.w));
    if (maxL > 85.0) radiance *= (85.0 / maxL);
  }
#endif
  return max(vec4(0.0), radiance);
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  uint baseSeed = uint(px.x) * 1973u + uint(px.y) * 9277u + uFrame * 26699u + 911u;
  uint rng = pcgHash(baseSeed);

  vec3 sumXYZ = vec3(0.0);
  vec3 gPos = vec3(0.0);
  vec3 gNorm = vec3(0.0, 1.0, 0.0);
  vec3 gAlb = vec3(0.0);
  float gDepth = 50.0;
  float gRough = 1.0;
  float gTag = 0.0;

  float aspect = float(uResolution.x) / float(uResolution.y);

  for (int s = 0; s < 32; s++) {
    if (s >= uSamplesPerFrame) break;

    vec2 jitter = randVec2(rng);
#if SCENE_ID == 99
    // Uniform orthographic directions facing the furnace sphere center so every pixel hits sphere evenly
    vec2 ndc = (vec2(px) + jitter) / vec2(uResolution) * 2.0 - 1.0;
    vec3 ro = vec3(ndc.x * 0.85, ndc.y * 0.85, 3.0);
    vec3 rd = vec3(0.0, 0.0, -1.0);
#else
    vec2 ndc = (vec2(px) + jitter) / vec2(uResolution) * 2.0 - 1.0;
    vec3 rayDir = normalize(uCamForward + uCamRight * (ndc.x * aspect * uTanHalfFov) + uCamUp * (ndc.y * uTanHalfFov));
    vec3 ro = uCamPos;
    vec3 rd = rayDir;
    if (uAperture > 1e-5) {
      vec2 lens = sampleUniformDisk(randVec2(rng)) * uAperture;
      float tFocus = uFocusDist / max(1e-4, dot(rayDir, uCamForward));
      vec3 focusPt = uCamPos + rayDir * tFocus;
      ro = uCamPos + uCamRight * lens.x + uCamUp * lens.y;
      rd = normalize(focusPt - ro);
    }
#endif

    // Stratified Hero Wavelength + 3 equidistant companion wavelengths across [380, 720] nm
    float uWl = randFloat(rng);
    float wl0 = LAMBDA_MIN + uWl * LAMBDA_SPAN;
    vec4 wl = vec4(
      wl0,
      LAMBDA_MIN + mod(wl0 - LAMBDA_MIN + 85.0, LAMBDA_SPAN),
      LAMBDA_MIN + mod(wl0 - LAMBDA_MIN + 170.0, LAMBDA_SPAN),
      LAMBDA_MIN + mod(wl0 - LAMBDA_MIN + 255.0, LAMBDA_SPAN)
    );

    vec3 fp, fn, fa;
    float fd, fr, ft;
    vec4 L = tracePath(ro, rd, wl, rng, fp, fn, fa, fd, fr, ft);
    sumXYZ += heroToXYZ(wl, L);

    if (s == 0) {
      gPos = fp; gNorm = fn; gAlb = fa; gDepth = fd; gRough = fr; gTag = ft;
    }
  }

  vec3 newXYZ = sumXYZ / float(max(1, uSamplesPerFrame));
  if (uResetAccum == 1 || uAccumCount <= 0) {
    outAccum = vec4(newXYZ, float(uSamplesPerFrame));
  } else {
    vec4 prev = texelFetch(uPrevAccum, px, 0);
    float total = prev.w + float(uSamplesPerFrame);
    vec3 avg = (prev.xyz * prev.w + newXYZ * float(uSamplesPerFrame)) / total;
    outAccum = vec4(avg, total);
  }

  outGBuf0 = vec4(gPos, gDepth);
  outGBuf1 = vec4(gNorm, gTag);
  outGBuf2 = vec4(gAlb, gRough);
}
