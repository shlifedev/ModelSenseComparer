// GPU Verification Shaders (?verify=1):
// 1. Prism Deviation Angle Test: traces monochromatic rays (450nm, 550nm, 650nm)
//    through the ACTUAL Scene 2 equilateral SF11 prism mesh in the GPU BVH using the exact
//    same traceScene() + sellmeierIOR() + refract() path-tracer code!
// 2. BVH vs Brute-Force Test: traces 10,000 rays (100x100) through the ACTUAL Scene 5
//    131,000+ triangle mesh using BOTH GPU BVH traversal AND chunked brute-force all-triangle
//    intersection with identical tie-breaking!

// @SHADER: verify_prism_frag
uniform vec3 uRayOriginBase;
uniform vec3 uRayDir;
uniform vec3 uSpreadAxis;
uniform float uLambdaNm;
uniform int uSellmeierId;

out vec4 outExitDir;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  // Trace 64 slightly offset rays across the prism's left optical face
  float offset = ((float(px.x) + 0.5) / 64.0 - 0.5) * 0.24;
  vec3 ro = uRayOriginBase + uSpreadAxis * offset;
  vec3 rd = normalize(uRayDir);

  float nGlass = sellmeierIOR(uSellmeierId, uLambdaNm, 1.0);
  int refractions = 0;

  for (int step = 0; step < 6; step++) {
    HitInfo hit;
    if (!traceScene(ro, rd, 20.0, hit)) break;

    float eta = hit.frontFace ? nGlass : (1.0 / nGlass);
    // Exact Snell refraction across the prism triangle's geometric normal
    vec3 wt = refract(rd, hit.geoNormal, 1.0 / eta);
    if (dot(wt, wt) < 1e-6) {
      // Total internal reflection (should not occur at our chosen incidence angle)
      outExitDir = vec4(0.0, 0.0, 0.0, -1.0);
      return;
    }
    rd = normalize(wt);
    ro = hit.pos - hit.geoNormal * 2e-4;
    refractions++;
    if (refractions == 2) break; // Entered face 1, exited face 2!
  }

  outExitDir = vec4(rd, float(refractions));
}

// @SHADER: verify_bvh_frag
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform float uTanHalfFov;
uniform float uAspect;
uniform vec2 uGridRes;

out vec4 outHit; // (t, origTriId, hitFlag, 0)

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec2 uv = (vec2(px) + 0.5) / uGridRes;
  vec2 ndc = uv * 2.0 - 1.0;
  vec3 rd = normalize(
    uCamFwd +
    uCamRight * (ndc.x * uAspect * uTanHalfFov) +
    uCamUp * (ndc.y * uTanHalfFov)
  );

  HitInfo hit;
  if (traceScene(uCamPos, rd, 1e20, hit)) {
    outHit = vec4(hit.t, float(hit.origTriId), 1.0, 0.0);
  } else {
    outHit = vec4(1e20, -1.0, 0.0, 0.0);
  }
}

// @SHADER: verify_bf_chunk_frag
uniform sampler2D uPrevBest;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform float uTanHalfFov;
uniform float uAspect;
uniform vec2 uGridRes;
uniform int uTriStart;
uniform int uTriEnd;

out vec4 outHit; // (t, origTriId, hitFlag, 0)

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec2 uv = (vec2(px) + 0.5) / uGridRes;
  vec2 ndc = uv * 2.0 - 1.0;
  vec3 rd = normalize(
    uCamFwd +
    uCamRight * (ndc.x * uAspect * uTanHalfFov) +
    uCamUp * (ndc.y * uTanHalfFov)
  );

  vec4 best = (uTriStart == 0) ? vec4(1e20, -1.0, 0.0, 0.0) : texelFetch(uPrevBest, px, 0);
  float bestT = best.x;
  int bestOrig = (best.z > 0.5) ? int(round(best.y)) : 2147483647;
  float hitAny = best.z;

  for (int ti = uTriStart; ti < uTriEnd; ti++) {
    vec4 g0 = fetchTex1D(uTriGeoTex, ti * 3);
    vec4 g1 = fetchTex1D(uTriGeoTex, ti * 3 + 1);
    vec4 g2 = fetchTex1D(uTriGeoTex, ti * 3 + 2);
    float tHit, uHit, vHit;
    if (intersectTriangle(uCamPos, rd, g0.xyz, g1.xyz, g2.xyz, tHit, uHit, vHit)) {
      int origId = int(round(g0.w));
      if (tHit < bestT - 1e-6 || (abs(tHit - bestT) <= 1e-6 && origId < bestOrig)) {
        bestT = tHit;
        bestOrig = origId;
        hitAny = 1.0;
      }
    }
  }

  outHit = vec4(bestT, (hitAny > 0.5) ? float(bestOrig) : -1.0, hitAny, 0.0);
}
