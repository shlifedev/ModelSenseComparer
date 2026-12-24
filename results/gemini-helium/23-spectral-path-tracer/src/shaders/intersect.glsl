// Shared analytic & BVH geometry intersection for all 5 scenes + white furnace test.

#ifndef SCENE_ID
#define SCENE_ID 1
#endif

// Material IDs
#define MAT_DIFFUSE   0
#define MAT_METAL     1
#define MAT_GLASS     2
#define MAT_THINFILM  3
#define MAT_OIL_FLOOR 4
#define MAT_LIGHT     5
#define MAT_FURNACE   6

// Mesh & BVH textures (bound for SCENE_ID == 4 or 5, and BVH verify)
uniform sampler2D uMeshPos;
uniform sampler2D uMeshNorm;
uniform sampler2D uMeshTri;
uniform sampler2D uBvhA;
uniform sampler2D uBvhB;
uniform int uMeshTexW;
uniform int uBvhNodeCount;
uniform int uTriCount;

struct Hit {
  float t;
  vec3 pos;
  vec3 normal;      // outward geometric/shading normal (always unit length)
  vec3 geoNormal;   // un-smoothed face normal for ray offsetting
  vec3 albedo;
  float roughness;
  int matType;
  int subId;        // metalId (0=Au,1=Cu,2=Ag,99=perfect) or glassType (0=BK7,1=SF11,2=Diamond,3=Water) or film/object id
  bool frontFace;
  float filmD;      // thin-film thickness in nm (when matType == MAT_THINFILM or MAT_OIL_FLOOR)
  bool isHeroObject;// responds to UI Material / Roughness controls
  bool isCausticReceiver; // floor/wall eligible to receive photon caustic splat
};

Hit makeMiss() {
  Hit h;
  h.t = INF;
  h.pos = vec3(0.0);
  h.normal = vec3(0.0, 1.0, 0.0);
  h.geoNormal = vec3(0.0, 1.0, 0.0);
  h.albedo = vec3(0.0);
  h.roughness = 1.0;
  h.matType = MAT_DIFFUSE;
  h.subId = 0;
  h.frontFace = true;
  h.filmD = 0.0;
  h.isHeroObject = false;
  h.isCausticReceiver = false;
  return h;
}

void setHitNormal(inout Hit h, vec3 ro, vec3 rd, vec3 outwardN, vec3 geoN) {
  h.frontFace = dot(rd, geoN) < 0.0;
  h.geoNormal = h.frontFace ? geoN : -geoN;
  h.normal = dot(rd, outwardN) < 0.0 ? outwardN : -outwardN;
}

// -------- Analytic Primitives --------
bool intersectSphere(vec3 ro, vec3 rd, vec3 c, float r, float tMin, float tMax, out float tHit, out vec3 nOut) {
  vec3 oc = ro - c;
  float b = dot(oc, rd);
  float cc = dot(oc, oc) - r * r;
  float disc = b * b - cc;
  if (disc < 0.0) return false;
  float s = sqrt(disc);
  float t = -b - s;
  if (t < tMin || t > tMax) {
    t = -b + s;
    if (t < tMin || t > tMax) return false;
  }
  tHit = t;
  nOut = normalize((ro + rd * t - c) / r);
  return true;
}

bool intersectPlaneY(vec3 ro, vec3 rd, float yVal, float tMin, float tMax, out float tHit) {
  if (abs(rd.y) < 1e-7) return false;
  float t = (yVal - ro.y) / rd.y;
  if (t < tMin || t > tMax) return false;
  tHit = t;
  return true;
}

bool intersectQuadY(vec3 ro, vec3 rd, float yVal, float x0, float x1, float z0, float z1, float tMin, float tMax, out float tHit) {
  if (!intersectPlaneY(ro, rd, yVal, tMin, tMax, tHit)) return false;
  vec3 p = ro + rd * tHit;
  return (p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1);
}

bool intersectBoxRotatedY(vec3 ro, vec3 rd, vec3 center, vec3 halfSize, float yaw, float tMin, float tMax, out float tHit, out vec3 nOut) {
  float c = cos(-yaw), s = sin(-yaw);
  vec3 o = ro - center;
  vec3 lo = vec3(c * o.x - s * o.z, o.y, s * o.x + c * o.z);
  vec3 ld = vec3(c * rd.x - s * rd.z, rd.y, s * rd.x + c * rd.z);
  vec3 invD = 1.0 / (ld + vec3(
    abs(ld.x) < 1e-8 ? 1e-8 : 0.0,
    abs(ld.y) < 1e-8 ? 1e-8 : 0.0,
    abs(ld.z) < 1e-8 ? 1e-8 : 0.0
  ));
  vec3 t0 = (-halfSize - lo) * invD;
  vec3 t1 = (halfSize - lo) * invD;
  vec3 tNearV = min(t0, t1);
  vec3 tFarV = max(t0, t1);
  float tNear = max(max(tNearV.x, tNearV.y), tNearV.z);
  float tFar = min(min(tFarV.x, tFarV.y), tFarV.z);
  if (tNear > tFar || tFar < tMin) return false;
  float t = tNear >= tMin ? tNear : tFar;
  if (t > tMax || t < tMin) return false;
  tHit = t;

  vec3 ln = vec3(0.0);
  if (t == tNear) {
    if (tNearV.x >= tNearV.y && tNearV.x >= tNearV.z) ln.x = ld.x > 0.0 ? -1.0 : 1.0;
    else if (tNearV.y >= tNearV.z) ln.y = ld.y > 0.0 ? -1.0 : 1.0;
    else ln.z = ld.z > 0.0 ? -1.0 : 1.0;
  } else {
    if (tFarV.x <= tFarV.y && tFarV.x <= tFarV.z) ln.x = ld.x > 0.0 ? 1.0 : -1.0;
    else if (tFarV.y <= tFarV.z) ln.y = ld.y > 0.0 ? 1.0 : -1.0;
    else ln.z = ld.z > 0.0 ? 1.0 : -1.0;
  }
  float cw = cos(yaw), sw = sin(yaw);
  nOut = normalize(vec3(cw * ln.x - sw * ln.z, ln.y, sw * ln.x + cw * ln.z));
  return true;
}

bool intersectCylinderY(vec3 ro, vec3 rd, vec2 cxz, float y0, float y1, float r, float tMin, float tMax, out float tHit, out vec3 nOut) {
  float bestT = tMax;
  vec3 bestN = vec3(0.0, 1.0, 0.0);
  bool hit = false;

  // Curved side
  vec2 oc = ro.xz - cxz;
  float a = dot(rd.xz, rd.xz);
  if (a > 1e-8) {
    float b = dot(oc, rd.xz);
    float c = dot(oc, oc) - r * r;
    float disc = b * b - a * c;
    if (disc >= 0.0) {
      float s = sqrt(disc);
      float t = (-b - s) / a;
      if (t >= tMin && t < bestT) {
        float y = ro.y + rd.y * t;
        if (y >= y0 && y <= y1) {
          bestT = t;
          vec2 p = ro.xz + rd.xz * t - cxz;
          bestN = normalize(vec3(p.x, 0.0, p.y));
          hit = true;
        }
      }
      t = (-b + s) / a;
      if (t >= tMin && t < bestT) {
        float y = ro.y + rd.y * t;
        if (y >= y0 && y <= y1) {
          bestT = t;
          vec2 p = ro.xz + rd.xz * t - cxz;
          bestN = normalize(vec3(p.x, 0.0, p.y));
          hit = true;
        }
      }
    }
  }

  // Top & bottom caps
  if (abs(rd.y) > 1e-7) {
    float tTop = (y1 - ro.y) / rd.y;
    if (tTop >= tMin && tTop < bestT) {
      vec2 p = ro.xz + rd.xz * tTop - cxz;
      if (dot(p, p) <= r * r) {
        bestT = tTop;
        bestN = vec3(0.0, 1.0, 0.0);
        hit = true;
      }
    }
    float tBot = (y0 - ro.y) / rd.y;
    if (tBot >= tMin && tBot < bestT) {
      vec2 p = ro.xz + rd.xz * tBot - cxz;
      if (dot(p, p) <= r * r) {
        bestT = tBot;
        bestN = vec3(0.0, -1.0, 0.0);
        hit = true;
      }
    }
  }

  tHit = bestT;
  nOut = bestN;
  return hit;
}

// -------- Exact Equilateral Triangular Prism (apex up, extruded along Z) --------
// Half-space intersection of 5 convex planes guarantees razor-sharp watertight normals
// AND exact agreement with the analytic Snell deviation formula!
const vec3 PRISM_CENTER_BASE = vec3(-0.32, 0.64, 0.0);
const float PRISM_SIDE = 1.16;
const float PRISM_HALF_Z = 0.46;
const float PRISM_HEIGHT = 1.004589468; // 1.16 * sqrt(3)/2

bool intersectPrism(vec3 ro, vec3 rd, float tMin, float tMax, out float tHit, out vec3 nOut) {
  float y0 = PRISM_CENTER_BASE.y;
  float xC = PRISM_CENTER_BASE.x;
  float yApex = y0 + PRISM_HEIGHT;

  // 5 outward unit normals & signed offsets (dot(p, n) <= d)
  vec3 n0 = vec3(0.0, -1.0, 0.0);       float d0 = -y0;
  vec3 n1 = vec3(-0.8660254038, 0.5, 0.0); float d1 = dot(n1, vec3(xC, yApex, 0.0));
  vec3 n2 = vec3(0.8660254038, 0.5, 0.0);  float d2 = dot(n2, vec3(xC, yApex, 0.0));
  vec3 n3 = vec3(0.0, 0.0, -1.0);       float d3 = PRISM_HALF_Z;
  vec3 n4 = vec3(0.0, 0.0, 1.0);        float d4 = PRISM_HALF_Z;

  float tEnter = -INF;
  float tExit = INF;
  vec3 nEnter = vec3(0.0, 1.0, 0.0);
  vec3 nExit = vec3(0.0, 1.0, 0.0);

  vec3 ns[5]; float ds[5];
  ns[0] = n0; ds[0] = d0;
  ns[1] = n1; ds[1] = d1;
  ns[2] = n2; ds[2] = d2;
  ns[3] = n3; ds[3] = d3;
  ns[4] = n4; ds[4] = d4;

  for (int i = 0; i < 5; i++) {
    float denom = dot(rd, ns[i]);
    float dist = ds[i] - dot(ro, ns[i]);
    if (abs(denom) < 1e-8) {
      if (dist < 0.0) return false;
    } else {
      float t = dist / denom;
      if (denom < 0.0) {
        if (t > tEnter) { tEnter = t; nEnter = ns[i]; }
      } else {
        if (t < tExit) { tExit = t; nExit = ns[i]; }
      }
      if (tEnter > tExit) return false;
    }
  }

  float t = tEnter >= tMin ? tEnter : tExit;
  if (t < tMin || t > tMax) return false;
  tHit = t;
  nOut = (t == tEnter) ? nEnter : nExit;
  return true;
}

// -------- Mesh & BVH Traversal (Exact Texture Fetch) --------
ivec2 texCoord1D(int idx) {
  int y = idx / uMeshTexW;
  int x = idx - y * uMeshTexW;
  return ivec2(x, y);
}

bool intersectTriangle(vec3 ro, vec3 rd, vec3 v0, vec3 v1, vec3 v2, float tMin, float tMax, out float tHit, out float u, out float v) {
  vec3 e1 = v1 - v0;
  vec3 e2 = v2 - v0;
  vec3 pvec = cross(rd, e2);
  float det = dot(e1, pvec);
  if (abs(det) < 1e-9) return false;
  float invDet = 1.0 / det;
  vec3 tvec = ro - v0;
  u = dot(tvec, pvec) * invDet;
  if (u < 0.0 || u > 1.0) return false;
  vec3 qvec = cross(tvec, e1);
  v = dot(rd, qvec) * invDet;
  if (v < 0.0 || u + v > 1.0) return false;
  float t = dot(e2, qvec) * invDet;
  if (t < tMin || t > tMax) return false;
  tHit = t;
  return true;
}

float intersectAABB(vec3 ro, vec3 invD, vec3 bMin, vec3 bMax, float tMin, float tMax) {
  vec3 t0 = (bMin - ro) * invD;
  vec3 t1 = (bMax - ro) * invD;
  vec3 tSmall = min(t0, t1);
  vec3 tBig = max(t0, t1);
  float tNear = max(max(tSmall.x, tSmall.y), max(tSmall.z, tMin));
  float tFar = min(min(tBig.x, tBig.y), min(tBig.z, tMax));
  return tNear <= tFar ? tNear : INF;
}

bool intersectBVH(vec3 ro, vec3 rd, float tMin, float tMax, out float bestT, out int bestTri, out float bestU, out float bestV) {
  bestT = tMax;
  bestTri = -1;
  bestU = 0.0;
  bestV = 0.0;
  if (uBvhNodeCount <= 0) return false;

  vec3 safeD = vec3(
    abs(rd.x) < 1e-9 ? (rd.x >= 0.0 ? 1e-9 : -1e-9) : rd.x,
    abs(rd.y) < 1e-9 ? (rd.y >= 0.0 ? 1e-9 : -1e-9) : rd.y,
    abs(rd.z) < 1e-9 ? (rd.z >= 0.0 ? 1e-9 : -1e-9) : rd.z
  );
  vec3 invD = 1.0 / safeD;

  int stack[48];
  int sp = 0;
  stack[sp++] = 0;

  while (sp > 0) {
    int nodeIdx = stack[--sp];
    ivec2 nc = texCoord1D(nodeIdx);
    vec4 nA = texelFetch(uBvhA, nc, 0);
    vec4 nB = texelFetch(uBvhB, nc, 0);
    vec3 bMin = nA.xyz;
    vec3 bMax = vec3(nA.w, nB.xy);

    float tBox = intersectAABB(ro, invD, bMin, bMax, tMin, bestT);
    if (tBox >= bestT) continue;

    int meta0 = int(nB.z + 0.5);
    int meta1 = int(nB.w + 0.5);

    if (meta1 > 0) {
      // Leaf node: test contiguous triangles [meta0 .. meta0 + meta1 - 1]
      for (int i = 0; i < meta1; i++) {
        int triIdx = meta0 + i;
        vec4 triData = texelFetch(uMeshTri, texCoord1D(triIdx), 0);
        int i0 = int(triData.x + 0.5);
        int i1 = int(triData.y + 0.5);
        int i2 = int(triData.z + 0.5);
        vec3 v0 = texelFetch(uMeshPos, texCoord1D(i0), 0).xyz;
        vec3 v1 = texelFetch(uMeshPos, texCoord1D(i1), 0).xyz;
        vec3 v2 = texelFetch(uMeshPos, texCoord1D(i2), 0).xyz;
        float tHit, u, v;
        if (intersectTriangle(ro, rd, v0, v1, v2, tMin, bestT, tHit, u, v)) {
          bestT = tHit;
          bestTri = triIdx;
          bestU = u;
          bestV = v;
        }
      }
    } else {
      // Internal node: implicit left child = nodeIdx + 1, right child = meta0
      int leftIdx = nodeIdx + 1;
      int rightIdx = meta0;

      ivec2 lc = texCoord1D(leftIdx);
      vec4 lA = texelFetch(uBvhA, lc, 0);
      vec4 lB = texelFetch(uBvhB, lc, 0);
      float tL = intersectAABB(ro, invD, lA.xyz, vec3(lA.w, lB.xy), tMin, bestT);

      ivec2 rc = texCoord1D(rightIdx);
      vec4 rA = texelFetch(uBvhA, rc, 0);
      vec4 rB = texelFetch(uBvhB, rc, 0);
      float tR = intersectAABB(ro, invD, rA.xyz, vec3(rA.w, rB.xy), tMin, bestT);

      bool hitL = tL < bestT;
      bool hitR = tR < bestT;
      if (hitL && hitR) {
        if (tL <= tR) {
          stack[sp++] = rightIdx;
          stack[sp++] = leftIdx;
        } else {
          stack[sp++] = leftIdx;
          stack[sp++] = rightIdx;
        }
      } else if (hitL) {
        stack[sp++] = leftIdx;
      } else if (hitR) {
        stack[sp++] = rightIdx;
      }
    }
  }
  return bestTri >= 0;
}

void fillMeshHit(inout Hit h, vec3 ro, vec3 rd, float tHit, int triIdx, float u, float v, int matType, int subId, vec3 albedo, float rough, bool isHero) {
  vec4 triData = texelFetch(uMeshTri, texCoord1D(triIdx), 0);
  int i0 = int(triData.x + 0.5);
  int i1 = int(triData.y + 0.5);
  int i2 = int(triData.z + 0.5);
  vec3 v0 = texelFetch(uMeshPos, texCoord1D(i0), 0).xyz;
  vec3 v1 = texelFetch(uMeshPos, texCoord1D(i1), 0).xyz;
  vec3 v2 = texelFetch(uMeshPos, texCoord1D(i2), 0).xyz;
  vec3 geoN = normalize(cross(v1 - v0, v2 - v0));

  vec3 n0 = texelFetch(uMeshNorm, texCoord1D(i0), 0).xyz;
  vec3 n1 = texelFetch(uMeshNorm, texCoord1D(i1), 0).xyz;
  vec3 n2 = texelFetch(uMeshNorm, texCoord1D(i2), 0).xyz;
  float w = 1.0 - u - v;
  vec3 smoothN = normalize(n0 * w + n1 * u + n2 * v);

  h.t = tHit;
  h.pos = ro + rd * tHit;
  setHitNormal(h, ro, rd, smoothN, geoN);
  h.albedo = albedo;
  h.roughness = rough;
  h.matType = matType;
  h.subId = subId;
  h.isHeroObject = isHero;
  h.isCausticReceiver = false;
}
