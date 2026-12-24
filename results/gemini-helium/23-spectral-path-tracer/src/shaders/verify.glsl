// Dedicated GPU Verification Shaders for ?verify=1
// 1. PRISM_ANGLE_VERIFY: traces real rays for 450nm, 550nm, 650nm through the exact
//    Scene 2 equilateral prism geometry & Sellmeier n(λ) dispersion equation.
// 2. BVH_VERIFY: traces 10,000 rays against the actual 131K-triangle Scene 5 BVH vs
//    chunked brute-force triangle loop over ALL triangles!

#ifdef PRISM_ANGLE_VERIFY
out vec4 fragColor;

uniform int uGlassType;
uniform float uDispersionScale;
uniform float uTheta1Deg;

void main() {
  // 3 pixels wide: x=0 -> 450nm, x=1 -> 550nm, x=2 -> 650nm
  int idx = int(floor(gl_FragCoord.x));
  float wl = (idx == 0) ? 450.0 : (idx == 1 ? 550.0 : 650.0);
  float nG = sellmeierIOR(wl, uGlassType, uDispersionScale);

  // Exact left-face inward normal (-n_L) is (+0.8660254, -0.5, 0.0) (-30°).
  // Incoming beam angle = -30° + theta1Deg!
  float inAngle = (-30.0 + uTheta1Deg) * (PI / 180.0);
  vec3 dIn = normalize(vec3(cos(inAngle), sin(inAngle), 0.0));
  vec3 targetPt = vec3(-0.581, 1.192, 0.0);
  vec3 ro = targetPt - dIn * 1.5;

  float t1; vec3 n1;
  float devDeg = -1.0;
  float valid = 0.0;
  vec3 dOut = vec3(0.0);

  if (intersectPrism(ro, dIn, EPS, INF, t1, n1)) {
    vec3 p1 = ro + dIn * t1;
    vec3 d1 = refract(dIn, n1, 1.0 / nG);
    if (dot(d1, d1) > 0.5) {
      d1 = normalize(d1);
      float t2; vec3 n2;
      if (intersectPrism(p1 - n1 * (EPS * 2.0), d1, EPS, INF, t2, n2)) {
        // Exiting face normal returned by intersectPrism points OUT (+0.866, +0.5, 0)
        // So negate n2 for refract(incident, faceForwardNormal, eta)
        vec3 d2 = refract(d1, -n2, nG);
        if (dot(d2, d2) > 0.5) {
          dOut = normalize(d2);
          float c = clamp(dot(dIn, dOut), -1.0, 1.0);
          devDeg = acos(c) * (180.0 / PI);
          valid = 1.0;
        }
      }
    }
  }
  fragColor = vec4(devDeg, nG, valid, wl);
}
#endif

#ifdef BVH_VERIFY_PASS
// Runs across 100x100 = 10,000 rays!
// uMode == 0: BVH traversal over full mesh
// uMode == 1: Chunked brute-force triangle loop [uTriStart, uTriEnd) merging with uPrevBF
out vec4 fragColor;

uniform int uMode;
uniform int uTriStart;
uniform int uTriEnd;
uniform sampler2D uPrevBF;
uniform vec3 uBoundsMin;
uniform vec3 uBoundsMax;

void makeTestRay(int rid, out vec3 ro, out vec3 rd) {
  uint rng = pcgHash(uint(rid) * 747796405u + 2891336453u);
  vec3 center = 0.5 * (uBoundsMin + uBoundsMax);
  vec3 ext = uBoundsMax - uBoundsMin;
  float rad = 0.55 * length(ext);

  int kind = rid % 4;
  if (kind == 0) {
    // External rays aimed straight at random interior box points (high hit rate!)
    vec3 p1 = sampleUniformSphere(randVec2(rng)) * (rad * 1.4) + center;
    vec3 p2 = uBoundsMin + vec3(randFloat(rng), randFloat(rng), randFloat(rng)) * ext;
    ro = p1;
    rd = normalize(p2 - p1);
  } else if (kind == 1) {
    // Orbiting camera-like rays
    float theta = randFloat(rng) * TWO_PI;
    float yOff = (randFloat(rng) - 0.5) * ext.y * 1.8;
    ro = center + vec3(cos(theta) * rad * 1.9, yOff, sin(theta) * rad * 1.9);
    vec3 tgt = center + (vec3(randFloat(rng), randFloat(rng), randFloat(rng)) - 0.5) * ext * 0.9;
    rd = normalize(tgt - ro);
  } else if (kind == 2) {
    // Interior rays shooting outward (self-intersection / grazing checks)
    ro = uBoundsMin + vec3(randFloat(rng), randFloat(rng), randFloat(rng)) * ext;
    rd = sampleUniformSphere(randVec2(rng));
  } else {
    // Random grazing / miss rays crossing expanded bounding sphere
    vec3 dir = sampleUniformSphere(randVec2(rng));
    vec3 tB, bB; buildONB(dir, tB, bB);
    vec2 disk = sampleUniformDisk(randVec2(rng)) * (rad * 1.15);
    ro = center - dir * (rad * 2.0) + tB * disk.x + bB * disk.y;
    rd = dir;
  }
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int rid = px.y * 100 + px.x;
  vec3 ro, rd;
  makeTestRay(rid, ro, rd);

  if (uMode == 0) {
    float bt, bu, bv;
    int bTri;
    bool hit = intersectBVH(ro, rd, EPS, INF, bt, bTri, bu, bv);
    fragColor = hit ? vec4(bt, float(bTri), bu, bv) : vec4(INF, -1.0, 0.0, 0.0);
  } else {
    vec4 prev = (uTriStart == 0) ? vec4(INF, -1.0, 0.0, 0.0) : texelFetch(uPrevBF, px, 0);
    float bestT = prev.x;
    int bestTri = prev.y < 0.0 ? -1 : int(prev.y + 0.5);
    float bestU = prev.z;
    float bestV = prev.w;
    int count = uTriEnd - uTriStart;
    for (int i = 0; i < count; i++) {
      int triIdx = uTriStart + i;
      vec4 triData = texelFetch(uMeshTri, texCoord1D(triIdx), 0);
      vec3 v0 = texelFetch(uMeshPos, texCoord1D(int(triData.x + 0.5)), 0).xyz;
      vec3 v1 = texelFetch(uMeshPos, texCoord1D(int(triData.y + 0.5)), 0).xyz;
      vec3 v2 = texelFetch(uMeshPos, texCoord1D(int(triData.z + 0.5)), 0).xyz;
      float tHit, u, v;
      if (intersectTriangle(ro, rd, v0, v1, v2, EPS, bestT, tHit, u, v)) {
        bestT = tHit;
        bestTri = triIdx;
        bestU = u;
        bestV = v;
      }
    }
    fragColor = vec4(bestT, float(bestTri), bestU, bestV);
  }
}
#endif
