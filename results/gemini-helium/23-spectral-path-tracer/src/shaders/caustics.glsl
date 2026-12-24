// Progressive Spectral Caustic Photon Splatting & Prism Volumetric Beam Shaders
// All rainbows and fire caustics come purely from tracing physical spectral photons (380-720 nm)
// through the exact same Sellmeier n(λ) dispersion equations and scene/BVH geometry.

#ifdef CAUSTIC_SPLAT_VERT
uniform ivec2 uResolution;
uniform vec3 uCamPos;
uniform vec3 uCamForward;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTanHalfFov;

uniform uint uFrame;
uniform int uPhotonCount;
uniform float uSplatRadius;
uniform float uMaxPointSize;
uniform float uLightIntensity;
uniform float uLightTempK;
uniform float uLightAzimuthDeg;
uniform float uDispersionScale;
uniform int uGlassType;

out vec3 vPhotonPos;
out vec3 vPhotonNorm;
out vec3 vPhotonXYZ;
out float vRadius;

bool projectToScreen(vec3 p, out vec4 clipOut, out float viewZ) {
  vec3 rel = p - uCamPos;
  viewZ = dot(rel, uCamForward);
  if (viewZ <= 0.05) {
    clipOut = vec4(-2.0, -2.0, -2.0, 1.0);
    return false;
  }
  float aspect = float(uResolution.x) / float(uResolution.y);
  float nx = dot(rel, uCamRight) / (viewZ * aspect * uTanHalfFov);
  float ny = dot(rel, uCamUp) / (viewZ * uTanHalfFov);
  clipOut = vec4(nx, ny, 0.0, 1.0);
  return true;
}

void main() {
  uint pid = uint(gl_VertexID);
  uint rng = pcgHash(pid * 747796405u + uFrame * 2654435761u + 1234567u);

  // Stratified wavelength across [380, 720] nm
  float wl = LAMBDA_MIN + fract((float(pid) + randFloat(rng)) / max(1.0, float(uPhotonCount))) * LAMBDA_SPAN;
  float nG = sellmeierIOR(wl, uGlassType, uDispersionScale);
  float fluxBase = blackbodySPD(wl, uLightTempK) * uLightIntensity;

  vec3 ro = vec3(0.0);
  vec3 rd = vec3(0.0, -1.0, 0.0);
  float power = 0.0;
  bool valid = false;
  vec3 hitPos = vec3(0.0);
  vec3 hitNorm = vec3(0.0, 1.0, 0.0);
  vec3 recvAlbedo = vec3(1.0);

  float az = uLightAzimuthDeg * (PI / 180.0);

#if SCENE_ID == 1
  // Cornell Box ceiling area light aimed onto the dispersive glass sphere (0.36, 0.35, 0.14), r=0.35
  vec3 lc = vec3(sin(az) * 0.28, 1.994, -0.05);
  vec2 lu = randVec2(rng) * 2.0 - 1.0;
  ro = lc + vec3(lu.x * 0.28, 0.0, lu.y * 0.24);

  // Importance-sample the glass sphere cone from light point for crisp fast convergence!
  vec3 sc = vec3(0.36, 0.35, 0.14);
  float sr = 0.35;
  vec3 toS = sc - ro;
  float dS = length(toS);
  vec3 dirS = toS / dS;
  float sinMax = clamp(sr / dS, 0.0, 0.999);
  float cosMax = sqrt(max(0.0, 1.0 - sinMax * sinMax));
  float u1 = randFloat(rng), u2 = randFloat(rng);
  float cosT = mix(cosMax, 1.0, u1);
  float sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
  float phi = TWO_PI * u2;
  vec3 tB, bB; buildONB(dirS, tB, bB);
  rd = normalize(tB * (cos(phi) * sinT) + bB * (sin(phi) * sinT) + dirS * cosT);

  float solidAngle = TWO_PI * (1.0 - cosMax);
  float cosLight = max(0.0, dot(vec3(0.0, -1.0, 0.0), rd));
  float areaLight = 4.0 * 0.28 * 0.24;
  // Flux carried per emitted photon hitting the cone
  power = fluxBase * areaLight * cosLight * solidAngle;

  // Trace through the glass sphere (enter -> bounce inside -> exit -> hit Cornell floor/wall!)
  float tH; vec3 nH;
  if (intersectSphere(ro, rd, sc, sr, EPS, INF, tH, nH)) {
    bool inside = false;
    vec3 p = ro + rd * tH;
    vec3 curD = rd;
    bool exited = false;
    for (int b = 0; b < 6; b++) {
      vec3 nf = inside ? -nH : nH;
      float etaI = inside ? nG : 1.0;
      float etaT = inside ? 1.0 : nG;
      float cosI = clamp(dot(-curD, nf), 0.0, 1.0);
      float F = fresnelDielectric(cosI, etaI, etaT);
      bool doRefl = (randFloat(rng) < F);
      if (doRefl) {
        curD = reflect(curD, nf);
        p = p + nf * (EPS * 2.0);
      } else {
        vec3 td = refract(curD, nf, etaI / etaT);
        if (dot(td, td) < 0.5) {
          curD = reflect(curD, nf);
          p = p + nf * (EPS * 2.0);
        } else {
          curD = normalize(td);
          p = p - nf * (EPS * 2.0);
          inside = !inside;
          if (!inside && b >= 1) { exited = true; break; }
        }
      }
      if (!intersectSphere(p, curD, sc, sr, EPS, INF, tH, nH)) break;
      p = p + curD * tH;
    }

    if (exited) {
      // Intersect diffuse floor y = 0 or back wall z = -1 or tall block
      float bestT = INF;
      vec3 bN = vec3(0.0, 1.0, 0.0);
      vec3 bAlb = vec3(0.75, 0.73, 0.69);
      float tTest; vec3 nTest;
      if (intersectQuadY(p, curD, 0.0, -1.0, 1.0, -1.0, 1.0, EPS, bestT, tTest)) {
        bestT = tTest; bN = vec3(0.0, 1.0, 0.0); bAlb = vec3(0.75, 0.73, 0.69); valid = true;
      }
      if (abs(curD.z) > 1e-7) {
        tTest = (-1.0 - p.z) / curD.z;
        if (tTest > EPS && tTest < bestT) {
          vec3 q = p + curD * tTest;
          if (q.x >= -1.0 && q.x <= 1.0 && q.y >= 0.0 && q.y <= 2.0) {
            bestT = tTest; bN = vec3(0.0, 0.0, 1.0); bAlb = vec3(0.75, 0.73, 0.69); valid = true;
          }
        }
      }
      if (intersectBoxRotatedY(p, curD, vec3(-0.36, 0.56, -0.38), vec3(0.26, 0.56, 0.26), 0.32, EPS, bestT, tTest, nTest)) {
        bestT = tTest; bN = nTest; bAlb = vec3(0.75, 0.73, 0.69); valid = true;
      }
      if (valid) {
        hitPos = p + curD * bestT;
        hitNorm = bN;
        recvAlbedo = bAlb;
      }
    }
  }

#elif SCENE_ID == 2
  // Darkroom Prism: narrow collimated white slit beam hitting DEAD CENTER of left prism face at theta1 = 63°!
  vec3 beamDir = normalize(vec3(cos(33.0 * PI / 180.0), sin(33.0 * PI / 180.0), 0.0));
  vec3 targetPt = vec3(-0.581, 1.192, 0.0);
  vec3 perp = normalize(vec3(-beamDir.y, beamDir.x, 0.0));
  float sThick = (randFloat(rng) - 0.5) * 0.068;
  float sWidth = (randFloat(rng) - 0.5) * 0.34;
  ro = targetPt - beamDir * 1.9 + perp * sThick + vec3(0.0, 0.0, sWidth);
  rd = beamDir;
  power = fluxBase * 1.75;

  float tH; vec3 nH;
  if (intersectPrism(ro, rd, EPS, INF, tH, nH)) {
    vec3 p = ro + rd * tH;
    vec3 curD = rd;
    bool inside = false;
    bool exited = false;
    // Exact Snell + Fresnel (first transmission into prism, second transmission out!)
    for (int b = 0; b < 4; b++) {
      vec3 nf = inside ? -nH : nH;
      float etaI = inside ? nG : 1.0;
      float etaT = inside ? 1.0 : nG;
      float cosI = clamp(dot(-curD, nf), 0.0, 1.0);
      float F = fresnelDielectric(cosI, etaI, etaT);
      // Use deterministic transmission weight so ZERO photons are wasted on reflection noise!
      power *= (1.0 - F);
      vec3 td = refract(curD, nf, etaI / etaT);
      if (dot(td, td) < 0.5) { power = 0.0; break; }
      curD = normalize(td);
      p = p - nf * (EPS * 2.0);
      inside = !inside;
      if (!inside) { exited = true; break; }
      if (!intersectPrism(p, curD, EPS, INF, tH, nH)) break;
      p = p + curD * tH;
    }

    if (exited && power > 1e-4) {
      float bestT = INF; vec3 bN = vec3(0.0, 1.0, 0.0); vec3 bAlb = vec3(0.16);
      float tTest; vec3 nTest;
      // Right matte projection screen
      if (intersectBoxRotatedY(p, curD, vec3(1.16, 0.72, -0.05), vec3(0.045, 0.72, 0.88), -0.22, EPS, bestT, tTest, nTest)) {
        bestT = tTest; bN = nTest;
        vec3 hp = p + curD * tTest;
        float g = fbm2(hp.yz * 4.5);
        bAlb = vec3(0.20 + 0.025 * g); valid = true;
      }
      // Floor
      if (intersectPlaneY(p, curD, 0.0, EPS, bestT, tTest)) {
        vec3 hp = p + curD * tTest;
        if (length(hp.xz) < 18.0) {
          float g = fbm2(hp.xz * 2.5);
          bestT = tTest; bN = vec3(0.0, 1.0, 0.0); bAlb = vec3(0.075 + 0.025 * g); valid = true;
        }
      }
      // Back wall
      if (abs(curD.z) > 1e-7) {
        tTest = (-2.4 - p.z) / curD.z;
        if (tTest > EPS && tTest < bestT) {
          vec3 hp = p + curD * tTest;
          if (hp.y >= 0.0 && hp.y <= 5.5 && abs(hp.x) < 10.0) {
            bestT = tTest; bN = vec3(0.0, 0.0, 1.0); bAlb = vec3(0.032); valid = true;
          }
        }
      }
      if (valid) {
        hitPos = p + curD * bestT;
        hitNorm = bN;
        recvAlbedo = bAlb;
      }
    }
  }

#elif SCENE_ID == 4
  // Brilliant-cut Diamond radial fire caustics from overhead jewelers' spotlights!
  int lightPick = int(pid % 3u);
  vec3 lc; vec3 lU; vec3 lV; vec3 lN; float lPow; float lK;
  if (lightPick == 0) {
    lc = vec3(sin(az) * 1.25, 2.55, cos(az) * 0.55);
    lPow = uLightIntensity * 1.65; lK = uLightTempK;
  } else if (lightPick == 1) {
    lc = vec3(-1.45, 2.05, 0.65);
    lPow = uLightIntensity * 1.15; lK = 9200.0;
  } else {
    lc = vec3(1.45, 1.95, 0.85);
    lPow = uLightIntensity * 1.10; lK = 4400.0;
  }
  vec3 toD = normalize(vec3(0.0, 0.40, 0.0) - lc);
  vec3 rB, uB; buildONB(toD, rB, uB);
  vec2 j = randVec2(rng) * 2.0 - 1.0;
  ro = lc + rB * (j.x * 0.35) + uB * (j.y * 0.35);
  // Aim narrowly into the diamond's crown/bounding sphere (center ~ (0, 0.42, 0), r ≈ 0.56)
  vec3 aimPt = vec3(0.0, 0.42, 0.0) + sampleUniformSphere(randVec2(rng)) * 0.56;
  rd = normalize(aimPt - ro);
  power = blackbodySPD(wl, lK) * lPow * 1.45;

  float bt, bu, bv; int bTri;
  if (intersectBVH(ro, rd, EPS, INF, bt, bTri, bu, bv)) {
    vec3 p = ro + rd * bt;
    vec3 curD = rd;
    bool exited = false;
    for (int b = 0; b < 10; b++) {
      vec4 triData = texelFetch(uMeshTri, texCoord1D(bTri), 0);
      vec3 v0 = texelFetch(uMeshPos, texCoord1D(int(triData.x + 0.5)), 0).xyz;
      vec3 v1 = texelFetch(uMeshPos, texCoord1D(int(triData.y + 0.5)), 0).xyz;
      vec3 v2 = texelFetch(uMeshPos, texCoord1D(int(triData.z + 0.5)), 0).xyz;
      vec3 gn = normalize(cross(v1 - v0, v2 - v0));
      bool inside = dot(curD, gn) > 0.0;
      vec3 nf = inside ? -gn : gn;
      float etaI = inside ? nG : 1.0;
      float etaT = inside ? 1.0 : nG;
      float cosI = clamp(dot(-curD, nf), 0.0, 1.0);
      float F = fresnelDielectric(cosI, etaI, etaT);
      bool doRefl = (randFloat(rng) < F);
      if (doRefl) {
        curD = reflect(curD, nf);
        p = p + nf * (EPS * 2.0);
      } else {
        vec3 td = refract(curD, nf, etaI / etaT);
        if (dot(td, td) < 0.5) {
          curD = reflect(curD, nf);
          p = p + nf * (EPS * 2.0);
        } else {
          curD = normalize(td);
          p = p - nf * (EPS * 2.0);
          if (inside) { exited = true; break; }
        }
      }
      if (!intersectBVH(p, curD, EPS, INF, bt, bTri, bu, bv)) break;
      p = p + curD * bt;
    }

    if (exited) {
      float tFloor;
      if (intersectPlaneY(p, curD, 0.0, EPS, INF, tFloor)) {
        vec3 hp = p + curD * tFloor;
        if (length(hp.xz) < 3.8) {
          hitPos = hp;
          hitNorm = vec3(0.0, 1.0, 0.0);
          float g = fbm2(hp.xz * 7.5) * 0.5 + fbm2(hp.xz * 22.0) * 0.5;
          recvAlbedo = vec3(0.72 + 0.14 * g);
          valid = true;
        }
      }
    }
  }
#endif

  if (!valid || power <= 1e-6) {
    gl_Position = vec4(-2.0, -2.0, -2.0, 1.0);
    gl_PointSize = 0.0;
    vPhotonXYZ = vec3(0.0);
    vPhotonPos = vec3(0.0);
    vPhotonNorm = vec3(0.0, 1.0, 0.0);
    vRadius = 0.01;
    return;
  }

  vec4 clip; float vz;
  if (!projectToScreen(hitPos, clip, vz)) {
    gl_Position = vec4(-2.0, -2.0, -2.0, 1.0);
    gl_PointSize = 0.0;
    vPhotonXYZ = vec3(0.0);
    vPhotonPos = vec3(0.0);
    vPhotonNorm = vec3(0.0, 1.0, 0.0);
    vRadius = 0.01;
    return;
  }

  float focalPx = (0.5 * float(uResolution.y)) / uTanHalfFov;
  float pxRadius = clamp(uSplatRadius * focalPx / vz, 1.5, uMaxPointSize * 0.5);
  gl_Position = clip;
  gl_PointSize = pxRadius * 2.4;

  // Spectral photon flux converted to CIE XYZ radiance estimate (normalized per emitted photon & world kernel area)
  float specAlbedo = rgbToSpectrum(recvAlbedo, wl);
  float area = PI * uSplatRadius * uSplatRadius;
  float val = (power * specAlbedo * INV_PI) / (max(1.0, float(uPhotonCount)) * max(1e-6, area));
  float scale = LAMBDA_SPAN / CMF_Y_NORM;
  vPhotonXYZ = cieCMF(wl) * (val * scale);
  vPhotonPos = hitPos;
  vPhotonNorm = hitNorm;
  vRadius = uSplatRadius;
}
#endif

#ifdef CAUSTIC_SPLAT_FRAG
precision highp float;
precision highp int;
uniform sampler2D uGBuf0;
uniform sampler2D uGBuf1;
uniform ivec2 uResolution;

in vec3 vPhotonPos;
in vec3 vPhotonNorm;
in vec3 vPhotonXYZ;
in float vRadius;

out vec4 fragColor;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  if (px.x < 0 || px.y < 0 || px.x >= uResolution.x || px.y >= uResolution.y) discard;
  vec4 g0 = texelFetch(uGBuf0, px, 0);
  vec4 g1 = texelFetch(uGBuf1, px, 0);
  if (g1.w < 0.5 || g1.w > 1.5) discard; // only receive on diffuse surfaces!
  if (dot(g1.xyz, vPhotonNorm) < 0.72) discard;

  vec3 diff = g0.xyz - vPhotonPos;
  // Reject light leaking across perpendicular walls/thin surfaces
  if (abs(dot(diff, vPhotonNorm)) > vRadius * 0.65) discard;
  float d2 = dot(diff, diff);
  float r2 = vRadius * vRadius;
  if (d2 >= r2) discard;

  // Epanechnikov-like smooth normalized disk kernel (integral over unit disk = 1)
  float u = d2 / r2;
  float k = 2.0 * (1.0 - u);
  fragColor = vec4(vPhotonXYZ * k, 0.0);
}
#endif

#ifdef PRISM_BEAM_VERT
// Volumetric dusty-air prism beam rendered as additive screen-aligned quads
// traced through the EXACT SAME Sellmeier n(λ) dispersion equation!
uniform ivec2 uResolution;
uniform vec3 uCamPos;
uniform vec3 uCamForward;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTanHalfFov;

uniform uint uFrame;
uniform int uBeamCount;
uniform float uLightIntensity;
uniform float uLightTempK;
uniform float uDispersionScale;
uniform int uGlassType;

out vec2 vQuadUV;
out vec3 vRayXYZ;
out float vFade;

vec2 projectNDC(vec3 p, out float viewZ) {
  vec3 rel = p - uCamPos;
  viewZ = max(0.08, dot(rel, uCamForward));
  float aspect = float(uResolution.x) / float(uResolution.y);
  return vec2(
    dot(rel, uCamRight) / (viewZ * aspect * uTanHalfFov),
    dot(rel, uCamUp) / (viewZ * uTanHalfFov)
  );
}

void main() {
  // 6 vertices per quad, 3 segments per beam (incoming, internal, exiting rainbow)
  int vertInQuad = gl_VertexID % 6;
  int quadIdx = gl_VertexID / 6;
  int segType = quadIdx % 3; // 0 = incoming white, 1 = internal, 2 = exiting rainbow!
  int beamId = quadIdx / 3;

  uint rng = pcgHash(uint(beamId) * 1973u + uFrame * 9277u + 551u);
  float wl = LAMBDA_MIN + fract((float(beamId) + randFloat(rng)) / max(1.0, float(uBeamCount))) * LAMBDA_SPAN;
  float nG = sellmeierIOR(wl, uGlassType, uDispersionScale);
  float flux = blackbodySPD(wl, uLightTempK) * uLightIntensity;

  vec3 beamDir = normalize(vec3(cos(33.0 * PI / 180.0), sin(33.0 * PI / 180.0), 0.0));
  vec3 targetPt = vec3(-0.581, 1.192, 0.0);
  vec3 perp = normalize(vec3(-beamDir.y, beamDir.x, 0.0));
  float sThick = (randFloat(rng) - 0.5) * 0.052;
  float sWidth = (randFloat(rng) - 0.5) * 0.24;
  vec3 p0 = targetPt - beamDir * 1.9 + perp * sThick + vec3(0.0, 0.0, sWidth);
  vec3 d0 = beamDir;

  vec3 segA = p0, segB = p0;
  float energy = 0.0;
  float halfWorldW = 0.022;

  float t1; vec3 n1;
  if (intersectPrism(p0, d0, EPS, INF, t1, n1)) {
    vec3 p1 = p0 + d0 * t1;
    float F1 = fresnelDielectric(clamp(dot(-d0, n1), 0.0, 1.0), 1.0, nG);
    vec3 d1 = refract(d0, n1, 1.0 / nG);
    if (segType == 0) {
      segA = p0; segB = p1;
      energy = flux * 0.014;
      halfWorldW = 0.026;
    } else if (dot(d1, d1) > 0.5) {
      d1 = normalize(d1);
      float t2; vec3 n2;
      if (intersectPrism(p1 - n1 * (EPS * 2.0), d1, EPS, INF, t2, n2)) {
        vec3 p2 = p1 - n1 * (EPS * 2.0) + d1 * t2;
        if (segType == 1) {
          segA = p1; segB = p2;
          energy = flux * (1.0 - F1) * 0.024;
          halfWorldW = 0.022;
        } else {
          // Exiting face normal points OUT, so refract with -n2
          float F2 = fresnelDielectric(clamp(dot(-d1, -n2), 0.0, 1.0), nG, 1.0);
          vec3 d2 = refract(d1, -n2, nG);
          if (dot(d2, d2) > 0.5) {
            d2 = normalize(d2);
            float tOut = 4.2; float tTest; vec3 nTest;
            if (intersectBoxRotatedY(p2 + n2 * (EPS * 2.0), d2, vec3(1.16, 0.72, -0.05), vec3(0.045, 0.72, 0.88), -0.22, EPS, tOut, tTest, nTest)) tOut = tTest;
            if (intersectPlaneY(p2 + n2 * (EPS * 2.0), d2, 0.0, EPS, tOut, tTest)) tOut = tTest;
            segA = p2; segB = p2 + d2 * tOut;
            energy = flux * (1.0 - F1) * (1.0 - F2) * 0.018;
            halfWorldW = 0.032;
          }
        }
      }
    }
  }

  if (energy <= 1e-6) {
    gl_Position = vec4(-2.0, -2.0, -2.0, 1.0);
    vQuadUV = vec2(0.0);
    vRayXYZ = vec3(0.0);
    vFade = 0.0;
    return;
  }

  // Quad corners (u along segment 0..1, v across width -1..1)
  float cu = (vertInQuad == 1 || vertInQuad == 2 || vertInQuad == 4) ? 1.0 : 0.0;
  float cv = (vertInQuad == 2 || vertInQuad == 4 || vertInQuad == 5) ? 1.0 : -1.0;

  float zA, zB;
  vec2 ndcA = projectNDC(segA, zA);
  vec2 ndcB = projectNDC(segB, zB);
  vec2 dir2 = ndcB - ndcA;
  float aspect = float(uResolution.x) / float(uResolution.y);
  vec2 dirPx = vec2(dir2.x * aspect, dir2.y);
  float lenPx = max(1e-5, length(dirPx));
  vec2 nPx = vec2(-dirPx.y, dirPx.x) / lenPx;
  vec2 nNdc = vec2(nPx.x / aspect, nPx.y);

  float zC = mix(zA, zB, cu);
  float wNdc = (halfWorldW / (zC * uTanHalfFov));
  vec2 pos = mix(ndcA, ndcB, cu) + nNdc * (cv * wNdc);
  gl_Position = vec4(pos, 0.0, 1.0);
  vQuadUV = vec2(cu, cv);
  float scale = (LAMBDA_SPAN / CMF_Y_NORM) / max(1.0, float(uBeamCount));
  vRayXYZ = cieCMF(wl) * (energy * scale * 2.2);
  vFade = (segType == 2) ? mix(1.0, 0.72, cu) : 1.0;
}
#endif

#ifdef PRISM_BEAM_FRAG
precision highp float;
precision highp int;
in vec2 vQuadUV;
in vec3 vRayXYZ;
in float vFade;
out vec4 fragColor;

void main() {
  float prof = exp(-vQuadUV.y * vQuadUV.y * 5.2);
  fragColor = vec4(vRayXYZ * (prof * vFade), 0.0);
}
#endif
