// Hero-Wavelength Spectral Path Tracer Fragment Shader (WebGL2 MRT)
// Outputs:
//   loc 0: outAccum       (accumulated CIE XYZ + sampleCount)
//   loc 1: outInstant     (current frame raw CIE XYZ + hitFlag)
//   loc 2: outNormalDepth (primary hit world normal + linear depth)
//   loc 3: outAlbedoRough (primary hit albedo hint + roughness)

// Camera & frame uniforms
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
uniform int uSampleCount; // 0 when resetting accumulation
uniform int uSppPerFrame;
uniform int uMaxBounces;
uniform int uSamplingMode; // 0 = MIS, 1 = NEE-only, 2 = BSDF-only
uniform int uSuppressCausticPaths; // 1 when Light Tracer handles L S+ D E (0 during verify)
uniform int uWhiteFurnace; // 1 for White Furnace verification (uniform L_env = 1.0)
uniform vec3 uBgRadianceXYZ; // subtle dark studio backdrop (0 for enclosed/darkroom)

uniform sampler2D uPrevAccum;

layout(location = 0) out vec4 outAccum;
layout(location = 1) out vec4 outInstant;
layout(location = 2) out vec4 outNormalDepth;
layout(location = 3) out vec4 outAlbedoRough;

// Power Heuristic MIS weight (beta = 2)
float powerHeuristic(float pdfA, float pdfB) {
  float a2 = pdfA * pdfA;
  float b2 = pdfB * pdfB;
  return a2 / max(a2 + b2, 1e-20);
}

// Convert 4 stratified spectral radiances (or hero-only) to CIE XYZ
vec3 spectralToXYZ(vec4 specVal, vec4 lambdas, bool heroOnly) {
  float scale = LAMBDA_SPAN / Y_INTEGRAL;
  if (heroOnly) {
    // Note: when heroOnly switches on, throughput.x was already multiplied by 4.0 and .yzw zeroed!
    // So 0.25 * (4.0 * val) * cieXYZ = val * cieXYZ, identical to keeping 0.25 * sum!
    return 0.25 * scale * specVal.x * cieXYZ(lambdas.x);
  }
  vec3 xyz = vec3(0.0);
  xyz += specVal.x * cieXYZ(lambdas.x);
  xyz += specVal.y * cieXYZ(lambdas.y);
  xyz += specVal.z * cieXYZ(lambdas.z);
  xyz += specVal.w * cieXYZ(lambdas.w);
  return (0.25 * scale) * xyz;
}

// Evaluate directional light emission Le(lambda) for 4 wavelengths
vec4 evalLightEmission4(int lightIdx, vec3 dirFromLight, vec4 lambdas) {
  vec4 normKind = uLightNorm[lightIdx];
  float cosL = dot(normKind.xyz, dirFromLight);
  if (cosL <= 0.0) return vec4(0.0);
  int kind = int(round(normKind.w));
  float cosHalf = uLightU[lightIdx].w;
  if (kind > 0 && cosL < cosHalf) return vec4(0.0);

  vec4 spec = uLightSpec[lightIdx];
  int specType = int(round(spec.y));
  float tempK = spec.z;
  float intensity = spec.x;
  return intensity * vec4(
    evalIlluminant(specType, tempK, lambdas.x),
    evalIlluminant(specType, tempK, lambdas.y),
    evalIlluminant(specType, tempK, lambdas.z),
    evalIlluminant(specType, tempK, lambdas.w)
  );
}

// Evaluate non-delta BSDF value f(wo, wi) for all 4 wavelengths AND scalar PDF
void evalMaterialBSDF4(
  HitInfo hit, vec3 woLocal, vec3 wiLocal, vec4 lambdas, bool heroOnly,
  out vec4 fOut, out float pdfOut
) {
  fOut = vec4(0.0);
  pdfOut = 0.0;

  vec4 mA = uMatA[hit.matId];
  vec4 mB = uMatB[hit.matId];
  int mType = int(round(mA.x));
  float rough = clamp(mA.y, 0.0, 1.0);
  float alpha = max(0.002, rough * rough);

  if (mType == 0) {
    // Lambertian Diffuse
    if (woLocal.z <= 1e-5 || wiLocal.z <= 1e-5) return;
    int pigId = int(round(mA.z));
    float scale = mA.w;
    fOut.x = evalPigment(pigId, lambdas.x) * scale * INV_PI;
    if (!heroOnly) {
      fOut.y = evalPigment(pigId, lambdas.y) * scale * INV_PI;
      fOut.z = evalPigment(pigId, lambdas.z) * scale * INV_PI;
      fOut.w = evalPigment(pigId, lambdas.w) * scale * INV_PI;
    }
    pdfOut = wiLocal.z * INV_PI;
  } else if (mType == 1) {
    // Energy-Conserving Rough Metal (Kulla-Conty GGX)
    if (rough < 0.015) return; // Smooth delta mirror
    int metalId = int(round(mA.z));
    vec2 ek0 = evalMetalEtaK(metalId, lambdas.x);
    fOut.x = evalRoughMetalBSDF(woLocal, wiLocal, alpha, ek0.x, ek0.y);
    if (!heroOnly) {
      vec2 ek1 = evalMetalEtaK(metalId, lambdas.y);
      vec2 ek2 = evalMetalEtaK(metalId, lambdas.z);
      vec2 ek3 = evalMetalEtaK(metalId, lambdas.w);
      fOut.y = evalRoughMetalBSDF(woLocal, wiLocal, alpha, ek1.x, ek1.y);
      fOut.z = evalRoughMetalBSDF(woLocal, wiLocal, alpha, ek2.x, ek2.y);
      fOut.w = evalRoughMetalBSDF(woLocal, wiLocal, alpha, ek3.x, ek3.y);
    }
    pdfOut = pdfRoughMetalBSDF(woLocal, wiLocal, alpha);
  } else if (mType == 2) {
    // Energy-Conserving Rough Dispersive Dielectric (hero wavelength!)
    if (rough < 0.015) return; // Smooth delta glass
    int sellId = int(round(mA.z));
    float dispScale = mA.w;
    float nGlass = sellmeierIOR(sellId, lambdas.x, dispScale);
    float eta = hit.frontFace ? nGlass : (1.0 / nGlass);
    fOut.x = evalRoughDielBSDF(woLocal, wiLocal, alpha, eta);
    pdfOut = pdfRoughDielBSDF(woLocal, wiLocal, alpha, eta);
  } else if (mType == 4) {
    // Oil Slick on Water: glossy Airy thin-film reflection + dark diffuse substrate under water
    if (woLocal.z <= 1e-5 || wiLocal.z <= 1e-5) return;
    float oilAlpha = max(0.015, rough * rough);
    vec3 h = normalize(woLocal + wiLocal);
    float cH = max(0.0, dot(woLocal, h));
    float dNm = evalThinFilmThickness(hit.pos, hit.geoNormal, mA.w, mB.y, false, 1.0);
    int filmId = int(round(mA.z));
    int subPigId = int(round(mB.w));

    float D = ggxD(h, oilAlpha);
    float G2 = ggxG2Refl(woLocal, wiLocal, oilAlpha);
    float micro = (D * G2) / max(4.0 * woLocal.z * wiLocal.z, 1e-7);

    float n1_0 = sellmeierIOR(filmId, lambdas.x, 1.0);
    float n2_0 = sellmeierIOR(3, lambdas.x, 1.0); // water substrate
    float R0 = airyThinFilmReflectance(cH, 1.0, n1_0, n2_0, dNm, lambdas.x);
    float sub0 = evalPigment(subPigId, lambdas.x);
    fOut.x = R0 * micro + (1.0 - R0) * sub0 * INV_PI;

    if (!heroOnly) {
      float R1 = airyThinFilmReflectance(cH, 1.0, sellmeierIOR(filmId, lambdas.y, 1.0), sellmeierIOR(3, lambdas.y, 1.0), dNm, lambdas.y);
      float R2 = airyThinFilmReflectance(cH, 1.0, sellmeierIOR(filmId, lambdas.z, 1.0), sellmeierIOR(3, lambdas.z, 1.0), dNm, lambdas.z);
      float R3 = airyThinFilmReflectance(cH, 1.0, sellmeierIOR(filmId, lambdas.w, 1.0), sellmeierIOR(3, lambdas.w, 1.0), dNm, lambdas.w);
      fOut.y = R1 * micro + (1.0 - R1) * evalPigment(subPigId, lambdas.y) * INV_PI;
      fOut.z = R2 * micro + (1.0 - R2) * evalPigment(subPigId, lambdas.z) * INV_PI;
      fOut.w = R3 * micro + (1.0 - R3) * evalPigment(subPigId, lambdas.w) * INV_PI;
    }
    float pSpec = 0.65;
    float pdfSpec = pdfGGXVNDF(woLocal, h, oilAlpha) / max(4.0 * cH, 1e-7);
    pdfOut = pSpec * pdfSpec + (1.0 - pSpec) * (wiLocal.z * INV_PI);
  }
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec3 totalXYZ = vec3(0.0);
  vec3 primaryNormal = vec3(0.0);
  float primaryDepth = 0.0;
  vec3 primaryAlbedo = vec3(0.0);
  float primaryRough = 1.0;
  float hitAny = 0.0;

  for (int spp = 0; spp < 8; spp++) {
    if (spp >= uSppPerFrame) break;

    uint seed = pcgHash(uint(px.x) * 1973u ^ uint(px.y) * 9277u ^ uint(uFrameIndex * 8 + spp) * 26699u ^ 911u);

    // Stratified Hero Wavelength + 3 companion wavelengths across [380, 720]nm
    float uLam = (float((uFrameIndex * uSppPerFrame + spp) & 15) + rand01(seed)) * (1.0 / 16.0);
    float l0 = LAMBDA_MIN + uLam * LAMBDA_SPAN;
    vec4 lambdas = vec4(
      l0,
      LAMBDA_MIN + mod(l0 - LAMBDA_MIN + 85.0, LAMBDA_SPAN),
      LAMBDA_MIN + mod(l0 - LAMBDA_MIN + 170.0, LAMBDA_SPAN),
      LAMBDA_MIN + mod(l0 - LAMBDA_MIN + 255.0, LAMBDA_SPAN)
    );

    // Jittered sub-pixel camera ray + Thin-Lens Depth of Field
    vec2 jitter = rand02(seed);
    vec2 uv = (vec2(px) + jitter) / uResolution;
    vec2 ndc = uv * 2.0 - 1.0;

    vec3 pinholeDir = normalize(
      uCamFwd +
      uCamRight * (ndc.x * uAspect * uTanHalfFov) +
      uCamUp * (ndc.y * uTanHalfFov)
    );

    vec3 ro = uCamPos;
    vec3 rd = pinholeDir;
    if (uAperture > 1e-5) {
      vec2 uLens = rand02(seed);
      float rLens = uAperture * sqrt(uLens.x);
      float phiLens = TWO_PI * uLens.y;
      vec3 lensOffset = (cos(phiLens) * uCamRight + sin(phiLens) * uCamUp) * rLens;
      float ft = uFocalDist / max(dot(pinholeDir, uCamFwd), 1e-4);
      vec3 focalPoint = uCamPos + pinholeDir * ft;
      ro = uCamPos + lensOffset;
      rd = normalize(focalPoint - ro);
    }

    vec4 throughput = vec4(1.0);
    vec3 pathXYZ = vec3(0.0);
    bool heroOnly = false;
    bool prevWasDelta = true;
    float prevBsdfPdf = 0.0;
    bool cameFromDiffuse = false;
    bool passedSpecularSinceDiffuse = false;

    for (int bounce = 0; bounce < 32; bounce++) {
      if (bounce >= uMaxBounces) break;

      HitInfo hit;
      if (!traceScene(ro, rd, 1e20, hit)) {
        if (uWhiteFurnace == 1) {
          // Uniform white furnace L_env(lambda) === 1.0
          pathXYZ += spectralToXYZ(throughput, lambdas, heroOnly);
        } else {
          // Subtle studio backdrop (if non-zero)
          vec3 envXYZ = uBgRadianceXYZ * (0.65 + 0.35 * clamp(rd.y * 0.5 + 0.5, 0.0, 1.0));
          // Weight by average spectral throughput
          float tAvg = heroOnly ? (0.25 * throughput.x) : (0.25 * (throughput.x + throughput.y + throughput.z + throughput.w));
          pathXYZ += envXYZ * tAvg;
        }
        break;
      }

      if (spp == 0 && bounce == 0) {
        primaryNormal = hit.shadeNormal;
        primaryDepth = hit.t;
        primaryAlbedo = uMatC[hit.matId].rgb;
        primaryRough = uMatA[hit.matId].y;
        hitAny = 1.0;
      }

      vec4 mA = uMatA[hit.matId];
      vec4 mB = uMatB[hit.matId];
      vec4 mC = uMatC[hit.matId];
      int mType = int(round(mA.x));

      // ---- Emissive Area Light Hit ----
      if (mType == 5) {
        if (uWhiteFurnace == 0 && hit.frontFace) {
          int lightIdx = int(round(mC.w));
          // Suppress E D S+ L caustic hits ONLY when Light Tracer handles them
          bool suppressCaustic = (uSuppressCausticPaths == 1 && cameFromDiffuse && passedSpecularSinceDiffuse);
          if (!suppressCaustic && lightIdx >= 0 && lightIdx < uNumLights) {
            vec4 Le = evalLightEmission4(lightIdx, -rd, lambdas);
            float misW = 0.0;
            if (bounce == 0 || prevWasDelta) {
              misW = 1.0;
            } else if (uSamplingMode == 2) {
              // BSDF-only
              misW = 1.0;
            } else if (uSamplingMode == 1) {
              // NEE-only: emission already handled at previous non-delta vertex
              misW = 0.0;
            } else {
              // MIS (Power Heuristic)
              float area = uLightPos[lightIdx].w;
              float cosL = max(dot(uLightNorm[lightIdx].xyz, -rd), 1e-6);
              float lightPickProb = uLightV[lightIdx].w;
              float pdfLight = lightPickProb * (hit.t * hit.t) / max(area * cosL, 1e-10);
              misW = powerHeuristic(prevBsdfPdf, pdfLight);
            }
            if (misW > 0.0) {
              pathXYZ += spectralToXYZ(throughput * Le * misW, lambdas, heroOnly);
            }
          }
        }
        break;
      }

      // Apply Beer-Lambert volume absorption when traveling inside glass
      if (!hit.frontFace && mType == 2 && mB.z > 0.0) {
        throughput *= exp(-mB.z * hit.t);
      }

      // Switch to Hero-Wavelength-Only BEFORE any dispersive dielectric interaction
      // (Exact unbiased Hero Wavelength MIS: weight 1.0 on hero = 4x pre-dispersion 0.25)
      if (mType == 2 && !heroOnly) {
        throughput = vec4(throughput.x * 4.0, 0.0, 0.0, 0.0);
        heroOnly = true;
      }

      float rough = clamp(mA.y, 0.0, 1.0);
      float alpha = max(0.002, rough * rough);
      bool isDelta = (mType == 3) || ((mType == 1 || mType == 2) && rough < 0.015);

      // Build shading ONB around shadeNormal (ensure woLocal.z > 0)
      vec3 N = hit.shadeNormal;
      vec3 wo = -rd;
      if (dot(wo, N) <= 1e-4) {
        N = hit.geoNormal;
      }
      vec3 T, B;
      buildONB(N, T, B);
      vec3 woLocal = toLocal(wo, T, B, N);
      if (woLocal.z <= 1e-5) {
        woLocal = normalize(vec3(woLocal.x, woLocal.y, 1e-4));
      }

      // ---- Next Event Estimation (Direct Light Sampling) ----
      if (!isDelta && uWhiteFurnace == 0 && uNumLights > 0 && uSamplingMode != 2) {
        // Choose light proportional to power weight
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
        vec3 lp = uLightPos[lightIdx].xyz + uLightU[lightIdx].xyz * uRect.x + uLightV[lightIdx].xyz * uRect.y;
        vec3 toLight = lp - hit.pos;
        float dist2 = dot(toLight, toLight);
        float dist = sqrt(dist2);
        vec3 wi = toLight / max(dist, 1e-7);

        vec3 lNorm = uLightNorm[lightIdx].xyz;
        float cosL = dot(lNorm, -wi);
        float wiDotGeo = dot(wi, hit.geoNormal);
        bool validSide = (mType == 2) ? (abs(wiDotGeo) > 1e-5) : (wiDotGeo > 1e-5);

        if (cosL > 1e-5 && validSide) {
          vec4 Le = evalLightEmission4(lightIdx, -wi, lambdas);
          if (Le.x > 0.0 || (!heroOnly && (Le.y + Le.z + Le.w) > 0.0)) {
            vec3 wiLocal = toLocal(wi, T, B, N);
            vec4 fVal;
            float pdfBsdf;
            evalMaterialBSDF4(hit, woLocal, wiLocal, lambdas, heroOnly, fVal, pdfBsdf);

            if (fVal.x > 0.0 || (!heroOnly && (fVal.y + fVal.z + fVal.w) > 0.0)) {
              float eps = max(2e-4, 1e-4 * length(hit.pos));
              vec3 shadowOrigin = hit.pos + hit.geoNormal * (wiDotGeo >= 0.0 ? eps : -eps);
              if (!isOccluded(shadowOrigin, wi, dist)) {
                float area = uLightPos[lightIdx].w;
                float lightPickProb = uLightV[lightIdx].w;
                float pdfLight = lightPickProb * dist2 / max(area * cosL, 1e-10);
                float misW = (uSamplingMode == 1) ? 1.0 : powerHeuristic(pdfLight, pdfBsdf);
                vec4 contrib = throughput * fVal * Le * (abs(wiLocal.z) * misW / max(pdfLight, 1e-12));
                pathXYZ += spectralToXYZ(contrib, lambdas, heroOnly);
              }
            }
          }
        }
      }

      // ---- Sample Next Bounce Direction (BSDF Sampling) ----
      vec3 wiLocal = vec3(0.0, 0.0, 1.0);
      vec3 wiWorld = vec3(0.0, 1.0, 0.0);
      float pdfBsdf = 1.0;
      bool transmitted = false;
      bool validSample = true;

      if (mType == 0) {
        // Lambertian Diffuse
        wiLocal = sampleCosineHemisphere(rand02(seed));
        wiWorld = toWorld(wiLocal, T, B, N);
        int pigId = int(round(mA.z));
        float scale = mA.w;
        throughput.x *= evalPigment(pigId, lambdas.x) * scale;
        if (!heroOnly) {
          throughput.y *= evalPigment(pigId, lambdas.y) * scale;
          throughput.z *= evalPigment(pigId, lambdas.z) * scale;
          throughput.w *= evalPigment(pigId, lambdas.w) * scale;
        }
        pdfBsdf = wiLocal.z * INV_PI;
        prevWasDelta = false;
        cameFromDiffuse = true;
        passedSpecularSinceDiffuse = false;
      } else if (mType == 1) {
        // Conductor (Smooth or Kulla-Conty Rough Metal)
        int metalId = int(round(mA.z));
        if (isDelta) {
          wiLocal = vec3(-woLocal.x, -woLocal.y, woLocal.z);
          wiWorld = toWorld(wiLocal, T, B, N);
          vec2 ek0 = evalMetalEtaK(metalId, lambdas.x);
          throughput.x *= fresnelConductor(woLocal.z, ek0.x, ek0.y);
          if (!heroOnly) {
            vec2 ek1 = evalMetalEtaK(metalId, lambdas.y);
            vec2 ek2 = evalMetalEtaK(metalId, lambdas.z);
            vec2 ek3 = evalMetalEtaK(metalId, lambdas.w);
            throughput.y *= fresnelConductor(woLocal.z, ek1.x, ek1.y);
            throughput.z *= fresnelConductor(woLocal.z, ek2.x, ek2.y);
            throughput.w *= fresnelConductor(woLocal.z, ek3.x, ek3.y);
          }
          prevWasDelta = true;
          if (cameFromDiffuse) passedSpecularSinceDiffuse = true;
        } else {
          vec2 lutO = lookupMetalLUT(woLocal.z, alpha);
          float E_o = lutO.x;
          float p_ss = (1.0 - E_o <= 1e-5) ? 1.0 : clamp(E_o, 0.12, 0.985);
          if (rand01(seed) < p_ss) {
            vec3 h = sampleGGXVNDF(woLocal, alpha, rand02(seed));
            wiLocal = reflect(-woLocal, h);
          } else {
            wiLocal = sampleCosineHemisphere(rand02(seed));
          }
          if (wiLocal.z <= 1e-5) {
            validSample = false;
          } else {
            wiWorld = toWorld(wiLocal, T, B, N);
            vec4 fVal;
            evalMaterialBSDF4(hit, woLocal, wiLocal, lambdas, heroOnly, fVal, pdfBsdf);
            if (pdfBsdf <= 1e-10) {
              validSample = false;
            } else {
              throughput *= fVal * (wiLocal.z / pdfBsdf);
            }
          }
          prevWasDelta = false;
          if (rough > 0.25) cameFromDiffuse = true;
        }
      } else if (mType == 2) {
        // Dispersive Dielectric (Smooth or Kulla-Conty Rough Glass/Diamond)
        int sellId = int(round(mA.z));
        float dispScale = mA.w;
        float nGlass = sellmeierIOR(sellId, lambdas.x, dispScale);
        float eta = hit.frontFace ? nGlass : (1.0 / nGlass);

        if (isDelta) {
          float F = fresnelDielectric(woLocal.z, eta);
          if (rand01(seed) < F) {
            wiLocal = vec3(-woLocal.x, -woLocal.y, woLocal.z);
            transmitted = false;
          } else {
            vec3 wt = refract(-woLocal, vec3(0.0, 0.0, 1.0), 1.0 / eta);
            if (dot(wt, wt) < 1e-6) {
              wiLocal = vec3(-woLocal.x, -woLocal.y, woLocal.z);
              transmitted = false;
            } else {
              wiLocal = normalize(wt);
              transmitted = true;
            }
          }
          wiWorld = toWorld(wiLocal, T, B, N);
          prevWasDelta = true;
          if (cameFromDiffuse) passedSpecularSinceDiffuse = true;
        } else {
          vec4 lutO = lookupDielLUT(woLocal.z, alpha, eta);
          float E_o = lutO.x;
          float F_avg_o = lutO.w;
          float ms_o = max(0.0, 1.0 - E_o);
          float p_ss = (ms_o <= 1e-5) ? 1.0 : clamp(E_o, 0.12, 0.985);
          float w_r = clamp(F_avg_o, 0.02, 0.98);

          if (rand01(seed) < p_ss) {
            vec3 h = sampleGGXVNDF(woLocal, alpha, rand02(seed));
            float F = fresnelDielectric(dot(woLocal, h), eta);
            if (rand01(seed) < F) {
              wiLocal = reflect(-woLocal, h);
              if (wiLocal.z <= 1e-5) validSample = false;
              transmitted = false;
            } else {
              vec3 wt = refract(-woLocal, h, 1.0 / eta);
              if (dot(wt, wt) < 1e-6 || wt.z >= -1e-5) {
                validSample = false;
              } else {
                wiLocal = normalize(wt);
                transmitted = true;
              }
            }
          } else {
            vec3 hemi = sampleCosineHemisphere(rand02(seed));
            if (rand01(seed) < w_r) {
              wiLocal = hemi;
              transmitted = false;
            } else {
              wiLocal = vec3(hemi.x, hemi.y, -hemi.z);
              transmitted = true;
            }
          }

          if (validSample) {
            wiWorld = toWorld(wiLocal, T, B, N);
            float fVal = evalRoughDielBSDF(woLocal, wiLocal, alpha, eta);
            pdfBsdf = pdfRoughDielBSDF(woLocal, wiLocal, alpha, eta);
            if (pdfBsdf <= 1e-10) {
              validSample = false;
            } else {
              throughput.x *= fVal * (abs(wiLocal.z) / pdfBsdf);
            }
          }
          prevWasDelta = false;
        }
      } else if (mType == 3) {
        // Soap Bubble: Ultra-thin shell Airy interference (n0=1, n1=water, n2=1)
        // Energy conserving: R(lambda) + T(lambda) === 1.0!
        int filmId = int(round(mA.z));
        vec3 outN = hit.frontFace ? hit.geoNormal : -hit.geoNormal;
        float dNm = evalThinFilmThickness(hit.pos, outN, mA.w, mB.y, true, hit.sphereSeed);
        float c0 = woLocal.z;
        vec4 R;
        R.x = airyThinFilmReflectance(c0, 1.0, sellmeierIOR(filmId, lambdas.x, 1.0), 1.0, dNm, lambdas.x);
        if (!heroOnly) {
          R.y = airyThinFilmReflectance(c0, 1.0, sellmeierIOR(filmId, lambdas.y, 1.0), 1.0, dNm, lambdas.y);
          R.z = airyThinFilmReflectance(c0, 1.0, sellmeierIOR(filmId, lambdas.z, 1.0), 1.0, dNm, lambdas.z);
          R.w = airyThinFilmReflectance(c0, 1.0, sellmeierIOR(filmId, lambdas.w, 1.0), 1.0, dNm, lambdas.w);
        } else {
          R.yzw = vec3(R.x);
        }
        float pRefl = heroOnly ? R.x : 0.25 * (R.x + R.y + R.z + R.w);
        pRefl = clamp(pRefl, 0.05, 0.95);
        if (rand01(seed) < pRefl) {
          wiLocal = vec3(-woLocal.x, -woLocal.y, woLocal.z);
          wiWorld = toWorld(wiLocal, T, B, N);
          throughput *= R / pRefl;
          transmitted = false;
        } else {
          wiWorld = rd; // Straight transmission through ~400nm soap film
          throughput *= (vec4(1.0) - R) / (1.0 - pRefl);
          transmitted = true;
        }
        prevWasDelta = true;
      } else if (mType == 4) {
        // Oil Slick on Water: Glossy Airy thin-film + dark diffuse substrate
        float oilAlpha = max(0.015, rough * rough);
        float pSpec = 0.65;
        if (rand01(seed) < pSpec) {
          vec3 h = sampleGGXVNDF(woLocal, oilAlpha, rand02(seed));
          wiLocal = reflect(-woLocal, h);
        } else {
          wiLocal = sampleCosineHemisphere(rand02(seed));
        }
        if (wiLocal.z <= 1e-5) {
          validSample = false;
        } else {
          wiWorld = toWorld(wiLocal, T, B, N);
          vec4 fVal;
          evalMaterialBSDF4(hit, woLocal, wiLocal, lambdas, heroOnly, fVal, pdfBsdf);
          if (pdfBsdf <= 1e-10) {
            validSample = false;
          } else {
            throughput *= fVal * (wiLocal.z / pdfBsdf);
          }
        }
        prevWasDelta = false;
      }

      if (!validSample) break;

      // Guard geometric hemisphere for non-transmitting smooth-normal bounces
      if (!transmitted && dot(wiWorld, hit.geoNormal) <= 1e-5) {
        if (mType == 0) {
          // Fallback to geometric hemisphere only if smooth normal pointed below geometric horizon
          break;
        } else {
          break;
        }
      }

      prevBsdfPdf = pdfBsdf;
      float eps = max(2e-4, 1e-4 * length(hit.pos));
      ro = hit.pos + hit.geoNormal * (transmitted ? -eps : eps);
      rd = normalize(wiWorld);

      // Russian Roulette (disabled during White Furnace so rough-glass internal paths escape 100%)
      if (uWhiteFurnace == 0 && bounce >= 5) {
        float maxT = heroOnly
          ? (0.25 * throughput.x)
          : max(max(throughput.x, throughput.y), max(throughput.z, throughput.w));
        float pSurvive = clamp(maxT, 0.05, 0.95);
        if (rand01(seed) > pSurvive) break;
        throughput /= pSurvive;
      }
    }

    // Sanity guard against NaN/Inf only (no energy clamping!)
    if (!any(isnan(pathXYZ)) && !any(isinf(pathXYZ))) {
      totalXYZ += pathXYZ;
    }
  }

  vec3 frameAvgXYZ = totalXYZ / float(max(uSppPerFrame, 1));
  vec4 prev = (uSampleCount > 0) ? texelFetch(uPrevAccum, px, 0) : vec4(0.0);
  outAccum = vec4(prev.rgb + totalXYZ, prev.a + float(uSppPerFrame));
  outInstant = vec4(frameAvgXYZ, hitAny);
  outNormalDepth = vec4(primaryNormal, primaryDepth);
  outAlbedoRough = vec4(primaryAlbedo, primaryRough);
}
