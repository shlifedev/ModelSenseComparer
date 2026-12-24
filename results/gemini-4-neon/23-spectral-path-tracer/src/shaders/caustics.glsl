// Spectral Caustic Light Tracer (L S+ D E) + Darkroom Volumetric Beam Haze
// Runs in a WebGL2 Vertex Shader over N photons (gl.POINTS) with additive RGBA32F blending!

// @SHADER: caustics_vert
// Camera uniforms
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform float uTanHalfFov;
uniform float uAspect;
uniform float uFocalDist;
uniform float uAperture;
uniform vec2 uResolution;

uniform int uFrameIndex;
uniform int uPhotonCount;
uniform float uPointSize;
uniform vec4 uTargetSphere; // xyz=target center, w=radius (>0 enables cone importance sampling)
uniform float uHazeDensity; // >0 for Scene 2 darkroom beam mist
uniform float uCausticGain; // 1.0 = exact calibrated radiometry

out vec3 vSplatXYZ;

void emitMiss() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = 0.0;
  vSplatXYZ = vec3(0.0);
}

// Project a world point x to camera NDC (with Thin-Lens DOF matching camera path tracer!)
// Returns true if visible and inside viewport; outputs ndc, dist, cosCam, dirToLens
bool projectToCamera(vec3 x, vec3 surfNormal, bool checkNormal, inout uint seed,
                     out vec2 ndcOut, out float distOut, out float cosCamOut, out vec3 dirToLensOut) {
  vec3 lensPos = uCamPos;
  if (uAperture > 1e-5) {
    vec2 uL = rand02(seed);
    float r = uAperture * sqrt(uL.x);
    float phi = TWO_PI * uL.y;
    lensPos = uCamPos + (cos(phi) * uCamRight + sin(phi) * uCamUp) * r;
  }

  vec3 toLens = lensPos - x;
  float dist = length(toLens);
  if (dist < 1e-4) return false;
  vec3 dirToLens = toLens / dist;

  if (checkNormal && dot(dirToLens, surfNormal) <= 1e-5) return false;

  // Direction from lens to x
  vec3 lensToX = -dirToLens;
  float cosCam = dot(lensToX, uCamFwd);
  if (cosCam <= 1e-4) return false;

  // Thin-lens conjugate projection onto focal plane
  vec3 focalPt = lensPos + lensToX * (uFocalDist / cosCam);
  vec3 fromCam = focalPt - uCamPos;
  float zProj = dot(fromCam, uCamFwd);
  if (zProj <= 1e-4) return false;

  float xProj = dot(fromCam, uCamRight) / (zProj * uAspect * uTanHalfFov);
  float yProj = dot(fromCam, uCamUp) / (zProj * uTanHalfFov);
  if (abs(xProj) > 1.0 || abs(yProj) > 1.0) return false;

  // Visibility check from x to camera lens
  vec3 visOrigin = checkNormal ? (x + surfNormal * max(2e-4, 1e-4 * length(x))) : x;
  if (isOccluded(visOrigin, dirToLens, dist)) return false;

  ndcOut = vec2(xProj, yProj);
  distOut = dist;
  cosCamOut = cosCam;
  dirToLensOut = dirToLens;
  return true;
}

void main() {
  if (uNumLights <= 0 || uPhotonCount <= 0) {
    emitMiss();
    return;
  }

  uint pid = uint(gl_VertexID);
  uint seed = pcgHash(pid * 747796405u ^ uint(uFrameIndex) * 2891336453u ^ 1337u);

  // Determine whether this photon samples volumetric darkroom haze (Scene 2) or surface caustics
  bool wantHaze = (uHazeDensity > 1e-5) && ((pid & 3u) == 0u);
  float roleScale = (uHazeDensity > 1e-5) ? (wantHaze ? 4.0 : (4.0 / 3.0)) : 1.0;

  // Stratified wavelength across [380, 720]nm
  float uLam = (float(pid & 63u) + rand01(seed)) * (1.0 / 64.0);
  float lambda = LAMBDA_MIN + uLam * LAMBDA_SPAN;

  // Pick a light source proportional to power weight
  float uPick = rand01(seed);
  int lightIdx = uNumLights - 1;
  float cdf = 0.0;
  for (int li = 0; li < MAX_LIGHTS; li++) {
    if (li >= uNumLights) break;
    cdf += uLightV[li].w;
    if (uPick <= cdf) {
      lightIdx = li;
      break;
    }
  }

  vec2 uRect = rand02(seed);
  vec3 ro = uLightPos[lightIdx].xyz + uLightU[lightIdx].xyz * uRect.x + uLightV[lightIdx].xyz * uRect.y;
  vec3 lNorm = uLightNorm[lightIdx].xyz;
  float area = uLightPos[lightIdx].w;
  float lightPickProb = uLightV[lightIdx].w;
  int lightKind = int(round(uLightNorm[lightIdx].w));
  float cosHalf = uLightU[lightIdx].w;

  // Sample emitted photon direction
  vec3 rd;
  float pdfDir;
  if (lightKind > 0) {
    // Collimated slit beam or focused spotlight: sample uniformly inside emission cone
    vec3 lT, lB;
    buildONB(lNorm, lT, lB);
    vec2 uDir = rand02(seed);
    float cosTheta = mix(cosHalf, 1.0, uDir.x);
    float sinTheta = sqrt(max(0.0, 1.0 - cosTheta * cosTheta));
    float phi = TWO_PI * uDir.y;
    rd = normalize(lT * (sinTheta * cos(phi)) + lB * (sinTheta * sin(phi)) + lNorm * cosTheta);
    pdfDir = 1.0 / max(TWO_PI * (1.0 - cosHalf), 1e-10);
  } else if (uTargetSphere.w > 0.0) {
    // Importance sample toward specular target bounding sphere!
    vec3 toT = uTargetSphere.xyz - ro;
    float dT = length(toT);
    vec3 axis = toT / max(dT, 1e-6);
    float sinMax = min(0.999, uTargetSphere.w / max(dT, uTargetSphere.w * 1.01));
    float cosMax = sqrt(max(0.0, 1.0 - sinMax * sinMax));
    vec3 aT, aB;
    buildONB(axis, aT, aB);
    vec2 uDir = rand02(seed);
    float cosTheta = mix(cosMax, 1.0, uDir.x);
    float sinTheta = sqrt(max(0.0, 1.0 - cosTheta * cosTheta));
    float phi = TWO_PI * uDir.y;
    rd = normalize(aT * (sinTheta * cos(phi)) + aB * (sinTheta * sin(phi)) + axis * cosTheta);
    pdfDir = 1.0 / max(TWO_PI * (1.0 - cosMax), 1e-10);
  } else {
    // Cosine-weighted hemisphere
    vec3 lT, lB;
    buildONB(lNorm, lT, lB);
    vec3 localD = sampleCosineHemisphere(rand02(seed));
    rd = normalize(toWorld(localD, lT, lB, lNorm));
    pdfDir = max(localD.z * INV_PI, 1e-8);
  }

  float cosEmit = dot(rd, lNorm);
  if (cosEmit <= 1e-5) {
    emitMiss();
    return;
  }

  // Initial photon spectral flux (Watts/nm per photon * roleScale)
  vec4 lSpec = uLightSpec[lightIdx];
  float Le = lSpec.x * evalIlluminant(int(round(lSpec.y)), lSpec.z, lambda);
  float flux = (Le * area * cosEmit / max(lightPickProb * pdfDir, 1e-12)) * roleScale;

  ro += lNorm * 5e-4;

  // Sensor pixel solid angle factor A_pix = 4 * aspect * tan^2(fov/2) / (W * H)
  float pixelArea = (4.0 * uAspect * uTanHalfFov * uTanHalfFov) / max(uResolution.x * uResolution.y, 1.0);
  float specToXYZScale = (LAMBDA_SPAN / Y_INTEGRAL) * uCausticGain / float(uPhotonCount);

  int specBounces = 0;
  bool splatted = false;
  vec2 splatNDC = vec2(2.0);
  vec3 splatXYZ = vec3(0.0);

  // Pre-choose whether a haze photon scatters on incoming white beam (bounce 0) or exiting rainbow beam (bounce >= 2)
  bool hazeIncoming = wantHaze && (rand01(seed) < 0.25);

  for (int bounce = 0; bounce < 16; bounce++) {
    HitInfo hit;
    bool didHit = traceScene(ro, rd, 30.0, hit);
    float segLen = didHit ? hit.t : 8.0;

    // Darkroom beam haze scattering (incoming beam or post-prism dispersed rays in air!)
    if (wantHaze) {
      bool doScatterHere = (hazeIncoming && bounce == 0) || (!hazeIncoming && specBounces >= 2 && didHit && hit.frontFace);
      if (!hazeIncoming && specBounces >= 2 && !didHit) doScatterHere = true;
      if (doScatterHere) {
        float hWeight = hazeIncoming ? 4.0 : (4.0 / 3.0); // compensate 25% / 75% split
        float s = rand01(seed) * min(segLen, 7.0);
        vec3 xHaze = ro + rd * s;
        vec2 ndc; float dist; float cosCam; vec3 dirToLens;
        if (projectToCamera(xHaze, vec3(0.0), false, seed, ndc, dist, cosCam, dirToLens)) {
          // Volumetric single-scattering radiance: flux * sigma_s * segLen * phase(1/4PI) / (dist^2 * A_pix * cosCam^3)
          float phase = 0.25 * INV_PI;
          float rad = (flux * hWeight * uHazeDensity * min(segLen, 7.0) * phase) /
                      max(dist * dist * pixelArea * cosCam * cosCam * cosCam, 1e-10);
          splatNDC = ndc;
          splatXYZ = cieXYZ(lambda) * (rad * specToXYZScale);
          splatted = true;
        }
        break;
      }
    }

    if (!didHit) break;

    vec4 mA = uMatA[hit.matId];
    vec4 mB = uMatB[hit.matId];
    int mType = int(round(mA.x));
    float rough = clamp(mA.y, 0.0, 1.0);

    // Stop if hitting light source
    if (mType == 5) break;

    // Beer-Lambert inside glass
    if (!hit.frontFace && mType == 2 && mB.z > 0.0) {
      flux *= exp(-mB.z * hit.t);
    }

    // Specular Dielectric (Glass / Prism / Diamond)
    if (mType == 2) {
      int sellId = int(round(mA.z));
      float dispScale = mA.w;
      float nGlass = sellmeierIOR(sellId, lambda, dispScale);
      float eta = hit.frontFace ? nGlass : (1.0 / nGlass);

      vec3 N = hit.shadeNormal;
      vec3 wo = -rd;
      if (dot(wo, N) <= 1e-4) N = hit.geoNormal;
      vec3 T, B;
      buildONB(N, T, B);
      vec3 woLocal = toLocal(wo, T, B, N);

      vec3 hLocal = vec3(0.0, 0.0, 1.0);
      if (rough >= 0.015) {
        float alpha = max(0.002, rough * rough);
        hLocal = sampleGGXVNDF(woLocal, alpha, rand02(seed));
      }
      float F = fresnelDielectric(max(0.0, dot(woLocal, hLocal)), eta);
      vec3 wiLocal;
      bool transmitted = false;
      if (rand01(seed) < F) {
        wiLocal = reflect(-woLocal, hLocal);
        if (wiLocal.z <= 1e-5) break;
      } else {
        vec3 wt = refract(-woLocal, hLocal, 1.0 / eta);
        if (dot(wt, wt) < 1e-6 || wt.z >= -1e-5) {
          wiLocal = reflect(-woLocal, hLocal);
        } else {
          wiLocal = normalize(wt);
          transmitted = true;
        }
      }
      vec3 wiWorld = normalize(toWorld(wiLocal, T, B, N));
      float eps = max(2e-4, 1e-4 * length(hit.pos));
      ro = hit.pos + hit.geoNormal * (transmitted ? -eps : eps);
      rd = wiWorld;
      specBounces++;
      continue;
    }

    // Specular Metal Mirror Bounce
    if (mType == 1 && rough < 0.08) {
      int metalId = int(round(mA.z));
      vec2 ek = evalMetalEtaK(metalId, lambda);
      vec3 N = hit.shadeNormal;
      float cosI = max(0.0, dot(-rd, N));
      flux *= fresnelConductor(cosI, ek.x, ek.y);
      rd = normalize(reflect(rd, N));
      ro = hit.pos + hit.geoNormal * max(2e-4, 1e-4 * length(hit.pos));
      specBounces++;
      continue;
    }

    // Diffuse or Rough Receiver Surface: Splat Caustic (if passed through >= 1 specular bounce!)
    if (!wantHaze && specBounces >= 1) {
      vec3 N = hit.shadeNormal;
      vec2 ndc; float dist; float cosCam; vec3 dirToLens;
      if (projectToCamera(hit.pos, N, true, seed, ndc, dist, cosCam, dirToLens)) {
        float brdf = 0.0;
        if (mType == 0) {
          int pigId = int(round(mA.z));
          brdf = evalPigment(pigId, lambda) * mA.w * INV_PI;
        } else if (mType == 1) {
          vec3 T, B; buildONB(N, T, B);
          vec3 woL = toLocal(dirToLens, T, B, N);
          vec3 wiL = toLocal(-rd, T, B, N);
          vec2 ek = evalMetalEtaK(int(round(mA.z)), lambda);
          brdf = evalRoughMetalBSDF(woL, wiL, max(0.002, rough * rough), ek.x, ek.y);
        } else if (mType == 4) {
          int subPig = int(round(mB.w));
          brdf = evalPigment(subPig, lambda) * INV_PI;
        }

        float cosCamSurf = max(0.0, dot(dirToLens, N));
        if (brdf > 0.0 && cosCamSurf > 1e-5) {
          // Exact calibrated radiometry:
          // DeltaL = flux * brdf * cosSurf / (dist^2 * pixelArea * cosCam^3)
          float rad = (flux * brdf * cosCamSurf) /
                      max(dist * dist * pixelArea * cosCam * cosCam * cosCam, 1e-10);
          // Clamp extreme grazing singularity spikes gently (> 50000 per single photon) to avoid NaN
          rad = min(rad, 5e4);
          splatNDC = ndc;
          splatXYZ = cieXYZ(lambda) * (rad * specToXYZScale);
          splatted = true;
        }
      }
    }
    break;
  }

  if (splatted && !any(isnan(splatXYZ)) && !any(isinf(splatXYZ))) {
    gl_Position = vec4(splatNDC, 0.0, 1.0);
    gl_PointSize = uPointSize;
    vSplatXYZ = splatXYZ;
  } else {
    emitMiss();
  }
}

// @SHADER: caustics_frag
#version 300 es
precision highp float;
in vec3 vSplatXYZ;
out vec4 outColor;
void main() {
  outColor = vec4(vSplatXYZ, 0.0);
}
