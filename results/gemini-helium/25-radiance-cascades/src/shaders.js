// All WebGL2 GLSL 300 es shaders for Radiance Cascades 2D GI,
// JFA SDF, multi-bounce color bleeding, brute-force reference,
// cascade debug viewer, composite tonemap, and zero-stall sensor readback.

const Shaders = (() => {
  const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`;

  // Instanced primitive rasterizer for walls and emissive lights/strokes.
  // Instance attributes:
  //   aP0   (vec2): start point (or center for circle) in RC/world coords
  //   aP1   (vec2): end point (or (radius, 0) for circle; half-size for box)
  //   aColor(vec4): rgb color (albedo or HDR radiance), a = shape type:
  //                 0 = capsule/segment, 1 = disk/circle, 2 = rounded/AA box (center p0, half-size p1)
  //   aMeta (vec2): x = radius/thickness (capsule) or softness/edge, y = extra (glow falloff power or 0=flat)
  const SHAPE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner; // [-1, 1] quad
layout(location = 1) in vec4 aGeom;   // p0.xy, p1.xy
layout(location = 2) in vec4 aColor;  // rgb, shapeType
layout(location = 3) in vec2 aMeta;   // radius, softness

uniform vec2 uWorldSize;

out vec2 vWorldPos;
flat out vec4 vGeom;
flat out vec4 vColor;
flat out vec2 vMeta;

void main() {
  vec2 p0 = aGeom.xy;
  vec2 p1 = aGeom.zw;
  float shape = aColor.a;
  float pad = aMeta.x + 2.0;
  vec2 bmin, bmax;
  if (shape < 0.5) {
    // Capsule segment from p0 to p1 with radius aMeta.x
    bmin = min(p0, p1) - pad;
    bmax = max(p0, p1) + pad;
  } else if (shape < 1.5) {
    // Disk centered at p0 with radius aMeta.x (aGeom.z optional ry)
    float r = aMeta.x + 2.0;
    bmin = p0 - r;
    bmax = p0 + r;
  } else {
    // Axis-aligned box centered at p0 with half-size p1
    bmin = p0 - p1 - 2.0;
    bmax = p0 + p1 + 2.0;
  }
  vec2 wp = mix(bmin, bmax, aCorner * 0.5 + 0.5);
  vWorldPos = wp;
  vGeom = aGeom;
  vColor = aColor;
  vMeta = aMeta;
  vec2 ndc = (wp / uWorldSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

  const SHAPE_FS = `#version 300 es
precision highp float;
in vec2 vWorldPos;
flat in vec4 vGeom;
flat in vec4 vColor;
flat in vec2 vMeta;

uniform int uIsEmitter;
uniform float uAaWidth;
out vec4 fragColor;

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdBox(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

void main() {
  float shape = vColor.a;
  float d;
  if (shape < 0.5) {
    d = sdSegment(vWorldPos, vGeom.xy, vGeom.zw) - vMeta.x;
  } else if (shape < 1.5) {
    d = length(vWorldPos - vGeom.xy) - vMeta.x;
  } else {
    d = sdBox(vWorldPos, vGeom.xy, vGeom.zw);
  }

  if (uIsEmitter == 1) {
    // Hard-edged uniform emitter disk/capsule matching brute-force exactly
    // Optional gentle core shading if vMeta.y > 0.5
    if (d > 0.35) discard;
    float cov = 1.0 - smoothstep(-uAaWidth, uAaWidth, d);
    if (cov <= 0.01) discard;
    float radial = 1.0;
    if (vMeta.y > 0.0 && shape > 0.5 && shape < 1.5) {
      float rn = clamp(length(vWorldPos - vGeom.xy) / max(vMeta.x, 1.0), 0.0, 1.0);
      radial = mix(1.0, 0.72, rn * rn * vMeta.y);
    }
    fragColor = vec4(vColor.rgb * cov * radial, cov);
  } else {
    // Solid wall with crisp coverage (no gaps in thin walls)
    if (d > 0.45) discard;
    // Slight procedural stone micro-variation in albedo so bounce light feels organic
    float h = sin(vWorldPos.x * 0.19) * cos(vWorldPos.y * 0.23) * 0.04;
    vec3 albedo = clamp(vColor.rgb * (1.0 + h), vec3(0.0), vec3(0.88));
    // Clamp alpha hard to 1.0 inside walls so JFA/raymarch never leaks
    float cov = d <= 0.2 ? 1.0 : (1.0 - smoothstep(0.2, 0.45, d));
    if (cov < 0.5) discard;
    fragColor = vec4(albedo, 1.0);
  }
}`;

  // Seed JFA texture with integer pixel coords of every wall and emitter pixel (RG16UI).
  // Empty pixels get (65535, 65535). Exact integer coords + half bandwidth vs RG32F!
  const JFA_SEED_FS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWallTex;
uniform sampler2D uEmitTex;
uniform ivec2 uSize;
out uvec2 fragColor;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  float w = texelFetch(uWallTex, px, 0).a;
  float e = texelFetch(uEmitTex, px, 0).a;
  if (w > 0.5 || e > 0.15) {
    fragColor = uvec2(px);
  } else {
    fragColor = uvec2(65535u, 65535u);
  }
}`;

  // Jump Flooding step (RG16UI integer coordinates)
  const JFA_STEP_FS = `#version 300 es
precision highp float;
precision highp int;
uniform highp usampler2D uJfaTex;
uniform ivec2 uSize;
uniform int uStep;
out uvec2 fragColor;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  ivec2 bestSeed = ivec2(texelFetch(uJfaTex, px, 0).xy);
  int bestDistSq = 2000000000;
  if (bestSeed.x != 65535) {
    ivec2 diff = px - bestSeed;
    bestDistSq = diff.x * diff.x + diff.y * diff.y;
  }

  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) continue;
      ivec2 np = px + ivec2(dx, dy) * uStep;
      if (np.x < 0 || np.y < 0 || np.x >= uSize.x || np.y >= uSize.y) continue;
      ivec2 seed = ivec2(texelFetch(uJfaTex, np, 0).xy);
      if (seed.x != 65535) {
        ivec2 diff = px - seed;
        int dSq = diff.x * diff.x + diff.y * diff.y;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestSeed = seed;
        }
      }
    }
  }
  fragColor = uvec2(bestSeed);
}`;

  // Convert nearest integer seed coordinate to Euclidean SDF distance + packed flags:
  //   r = Euclidean distance to nearest wall or emitter
  //   g = wall mask (1.0 if solid wall, else 0.0)
  //   b = emitter mask (1.0 if emitter, else 0.0)
  // Packing all 3 cuts raymarch texture fetches by 3x inside traceSegment!
  const SDF_FS = `#version 300 es
precision highp float;
precision highp int;
uniform highp usampler2D uJfaTex;
uniform sampler2D uWallTex;
uniform sampler2D uEmitTex;
out vec4 fragColor;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  uvec2 seed = texelFetch(uJfaTex, px, 0).xy;
  float dist = 4096.0;
  if (seed.x != 65535u) {
    vec2 diff = vec2(px) - vec2(seed);
    dist = length(diff);
  }
  float wm = texelFetch(uWallTex, px, 0).a > 0.5 ? 1.0 : 0.0;
  float em = texelFetch(uEmitTex, px, 0).a > 0.15 ? 1.0 : 0.0;
  fragColor = vec4(dist, wm, em, 1.0);
}`;

  // Common SDF raymarching helper shared between Radiance Cascades and Brute-Force Reference.
  // Conservative stepping guarantees rays never tunnel through 1px-2px walls or miss small emitters.
  const RAYMARCH_COMMON = `
const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;

uniform sampler2D uWallTex;
uniform sampler2D uEmitTex;
uniform sampler2D uSdfTex;
uniform sampler2D uPrevIrrTex;
uniform vec2 uRcSize;
uniform float uBounceStrength;

vec3 evalWallBounce(vec2 hitPos, vec2 airPos, vec3 albedo) {
  if (uBounceStrength <= 0.001) return vec3(0.0);
  // Sample strictly on the air side facing the incoming ray so thin walls never transmit bounce light.
  vec2 samplePos = clamp(airPos, vec2(0.5), uRcSize - vec2(0.5));
  ivec2 sp = clamp(ivec2(samplePos), ivec2(0), ivec2(uRcSize) - 1);
  // Double-check sample pixel is not inside a wall
  if (texelFetch(uWallTex, sp, 0).a > 0.5) {
    return vec3(0.0);
  }
  vec3 prev = texelFetch(uPrevIrrTex, sp, 0).rgb;
  // Soft HDR clamp for rock-solid geometric convergence
  prev = min(max(prev, vec3(0.0)), vec3(6.0));
  return albedo * prev * uBounceStrength;
}

// Trace segment from start to end in RC pixel coordinates.
// Uses packed sdfTex (r=dist, g=wallMask, b=emitMask) -> 1 fetch per step (3x faster!).
// Returns vec4(radiance.rgb, missFlag): missFlag = 1.0 if clear, 0.0 if hit wall/emitter/bounds/budget.
vec4 traceSegment(vec2 start, vec2 end, int maxSteps) {
  vec2 delta = end - start;
  float maxDist = length(delta);
  ivec2 maxPx = ivec2(uRcSize) - 1;
  if (maxDist < 0.001) {
    if (start.x < 0.0 || start.y < 0.0 || start.x >= uRcSize.x || start.y >= uRcSize.y) {
      return vec4(0.0, 0.0, 0.0, 0.0);
    }
    ivec2 px = ivec2(start);
    vec3 sd = texelFetch(uSdfTex, px, 0).rgb;
    if (sd.g > 0.5) return vec4(0.0, 0.0, 0.0, 0.0);
    if (sd.b > 0.5) return vec4(texelFetch(uEmitTex, px, 0).rgb, 0.0);
    return vec4(0.0, 0.0, 0.0, 1.0);
  }

  vec2 dir = delta / maxDist;
  vec2 lastAir = start;
  float t = 0.0;

  for (int i = 0; i < 64; i++) {
    if (i >= maxSteps) break;
    vec2 p = start + dir * t;
    if (p.x < 0.0 || p.y < 0.0 || p.x >= uRcSize.x || p.y >= uRcSize.y) {
      return vec4(0.0, 0.0, 0.0, 0.0);
    }
    ivec2 ip = clamp(ivec2(p), ivec2(0), maxPx);
    vec3 sd = texelFetch(uSdfTex, ip, 0).rgb;
    if (sd.g > 0.5) {
      vec2 airPos = lastAir;
      ivec2 ap = clamp(ivec2(airPos), ivec2(0), maxPx);
      if (texelFetch(uSdfTex, ap, 0).g > 0.5) {
        return vec4(0.0, 0.0, 0.0, 0.0);
      }
      if (length(p - airPos) > 1.75) {
        vec2 cand = p - dir * 1.5;
        ivec2 cp = clamp(ivec2(cand), ivec2(0), maxPx);
        if (texelFetch(uSdfTex, cp, 0).g < 0.5) airPos = cand;
      }
      vec3 wallAlbedo = texelFetch(uWallTex, ip, 0).rgb;
      return vec4(evalWallBounce(p, airPos, wallAlbedo), 0.0);
    }
    if (sd.b > 0.5) {
      return vec4(texelFetch(uEmitTex, ip, 0).rgb, 0.0);
    }

    lastAir = p;
    float d = sd.r;
    if (t >= maxDist) {
      return vec4(0.0, 0.0, 0.0, 1.0);
    }
    // Slightly faster stepLen (0.55px min) avoids grazing crawl around dense emitters while remaining strictly conservative for walls (>=2px)
    float stepLen = clamp(d - 0.35, 0.55, max(0.55, maxDist - t));
    if (t + stepLen >= maxDist) {
      vec2 ep = end;
      if (ep.x < 0.0 || ep.y < 0.0 || ep.x >= uRcSize.x || ep.y >= uRcSize.y) {
        return vec4(0.0, 0.0, 0.0, 0.0);
      }
      ivec2 eip = clamp(ivec2(ep), ivec2(0), maxPx);
      vec3 esd = texelFetch(uSdfTex, eip, 0).rgb;
      if (esd.g > 0.5) {
        vec3 walb = texelFetch(uWallTex, eip, 0).rgb;
        return vec4(evalWallBounce(ep, lastAir, walb), 0.0);
      }
      if (esd.b > 0.5) {
        return vec4(texelFetch(uEmitTex, eip, 0).rgb, 0.0);
      }
      return vec4(0.0, 0.0, 0.0, 1.0);
    }
    t += stepLen;
  }

  // If ray exhausted step budget while grazing closely along geometry, treat as occluded (never leak!).
  return vec4(0.0, 0.0, 0.0, 0.0);
}
`;

  // Radiance Cascade level shader (top-down merge with Exact Bilinear Fix).
  // Direction-grouped atlas layout: tex size = (probesX * dirSide, probesY * dirSide).
  // Every cascade has the exact same texture resolution (RC_W * 2, RC_H * 2).
  const RC_CASCADE_FS = `#version 300 es
precision highp float;
${RAYMARCH_COMMON}

uniform sampler2D uParentTex;
uniform int uLevel;
uniform int uNumLevels;
uniform ivec2 uProbes;       // probe grid dims for current cascade k
uniform int uDirSide;        // sqrt(numDirs) for current cascade k
uniform int uSpacing;        // 1 << k
uniform float uTStart;
uniform float uTEnd;
uniform int uUseBilinearFix; // 1 = Bilinear Fix (eliminates ringing & thin-wall leaks), 0 = naive comparison

out vec4 fragColor;

vec3 fetchParentDir(ivec2 p1, int dirIdx, ivec2 probesNext, int dirSideNext) {
  int tx = dirIdx % dirSideNext;
  int ty = dirIdx / dirSideNext;
  ivec2 coord = ivec2(tx * probesNext.x + p1.x, ty * probesNext.y + p1.y);
  return texelFetch(uParentTex, coord, 0).rgb;
}

void main() {
  ivec2 texCoord = ivec2(gl_FragCoord.xy);
  int tileX = texCoord.x / uProbes.x;
  int tileY = texCoord.y / uProbes.y;
  int px = texCoord.x - tileX * uProbes.x;
  int py = texCoord.y - tileY * uProbes.y;

  int dirIdx = tileY * uDirSide + tileX;
  int numDirs = uDirSide * uDirSide;

  vec2 probePos = (vec2(px, py) + 0.5) * float(uSpacing);
  float angle = (float(dirIdx) + 0.5) * (TWO_PI / float(numDirs));
  vec2 dir = vec2(cos(angle), sin(angle));

  vec2 start = probePos + dir * uTStart;

  // Top-most cascade: trace straight ray to uTEnd (no parent cascade to merge)
  int maxSteps = uLevel <= 1 ? 16 : (uLevel == 2 ? 28 : 44);
  if (uLevel >= uNumLevels - 1) {
    vec2 end = probePos + dir * uTEnd;
    vec4 hit = traceSegment(start, end, 64);
    fragColor = hit;
    return;
  }

  ivec2 probesNext = max(ivec2(1), uProbes / 2);
  int dirSideNext = uDirSide * 2;
  float spacingNext = float(uSpacing * 2);

  vec2 p1f = probePos / spacingNext - 0.5;
  ivec2 p1Base = ivec2(floor(p1f));
  vec2 frac = clamp(p1f - vec2(p1Base), 0.0, 1.0);
  int baseChild = dirIdx * 4;

  if (uUseBilinearFix == 0) {
    // Naive RC (for comparison/documentation only): single ray + blind bilinear merge
    vec2 end = probePos + dir * uTEnd;
    vec4 seg = traceSegment(start, end, maxSteps);
    if (seg.a < 0.5) {
      fragColor = vec4(seg.rgb, 0.0);
      return;
    }
    vec3 parentAccum = vec3(0.0);
    for (int oy = 0; oy < 2; oy++) {
      for (int ox = 0; ox < 2; ox++) {
        ivec2 p1 = clamp(p1Base + ivec2(ox, oy), ivec2(0), probesNext - 1);
        float wx = ox == 0 ? (1.0 - frac.x) : frac.x;
        float wy = oy == 0 ? (1.0 - frac.y) : frac.y;
        vec3 pr = vec3(0.0);
        for (int j = 0; j < 4; j++) {
          pr += fetchParentDir(p1, baseChild + j, probesNext, dirSideNext);
        }
        parentAccum += (pr * 0.25) * (wx * wy);
      }
    }
    fragColor = vec4(seg.rgb + parentAccum, 1.0);
    return;
  }

  // Exact Bilinear Fix:
  // For each of the 4 bilinear parent probes p1, trace the connecting bridge segment
  // from (probePos + dir * tStart(k)) to (pos1 + dir * tEnd(k)).
  // Wait: tEnd(k) == tStart(k+1), so the segment lands EXACTLY on the start of parent p1's ray!
  // This simultaneously eliminates parallax ringing AND prevents light leaking across thin walls.
  vec3 accum = vec3(0.0);
  float visAccum = 0.0;
  for (int oy = 0; oy < 2; oy++) {
    for (int ox = 0; ox < 2; ox++) {
      ivec2 p1 = clamp(p1Base + ivec2(ox, oy), ivec2(0), probesNext - 1);
      float wx = ox == 0 ? (1.0 - frac.x) : frac.x;
      float wy = oy == 0 ? (1.0 - frac.y) : frac.y;
      float w = wx * wy;
      if (w <= 0.0001) continue;

      vec2 pos1 = (vec2(p1) + 0.5) * spacingNext;
      vec2 end = pos1 + dir * uTEnd;
      vec4 seg = traceSegment(start, end, maxSteps);

      vec3 contrib = seg.rgb;
      if (seg.a > 0.5) {
        vec3 pr = vec3(0.0);
        for (int j = 0; j < 4; j++) {
          pr += fetchParentDir(p1, baseChild + j, probesNext, dirSideNext);
        }
        contrib += pr * 0.25;
      }
      accum += contrib * w;
      visAccum += seg.a * w;
    }
  }

  fragColor = vec4(accum, visAccum);
}`;

  // Resolve cascade 0 (baseSpacing=1 or 2) into a clean 1024x576 linear HDR irradiance texture.
  // When uBaseSpacing > 1, performs a wall-masked bilinear blend over the 4 nearest L0 probes
  // WITH a tiny visibility check so ZERO light ever leaks across a wall during resolve!
  const RC_RESOLVE_FS = `#version 300 es
precision highp float;
${RAYMARCH_COMMON}
uniform sampler2D uCascade0;
uniform int uDirSide0;     // 2 (4 directions)
uniform int uBaseSpacing;  // 1 or 2
uniform ivec2 uProbes0;    // probe grid dims of cascade 0
out vec4 fragColor;

vec3 fetchL0Avg(ivec2 p0) {
  vec3 sum = vec3(0.0);
  for (int ty = 0; ty < uDirSide0; ty++) {
    for (int tx = 0; tx < uDirSide0; tx++) {
      ivec2 coord = ivec2(tx * uProbes0.x + p0.x, ty * uProbes0.y + p0.y);
      sum += texelFetch(uCascade0, coord, 0).rgb;
    }
  }
  return sum / float(uDirSide0 * uDirSide0);
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 wall = texelFetch(uWallTex, px, 0);
  if (wall.a > 0.5) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  vec4 em = texelFetch(uEmitTex, px, 0);
  if (em.a > 0.15) {
    fragColor = vec4(em.rgb, 1.0);
    return;
  }

  if (uBaseSpacing == 1) {
    fragColor = vec4(max(fetchL0Avg(px), vec3(0.0)), 1.0);
    return;
  }

  vec2 pos = vec2(px) + 0.5;
  vec2 p0f = pos / float(uBaseSpacing) - 0.5;
  ivec2 p0Base = ivec2(floor(p0f));
  vec2 f = clamp(p0f - vec2(p0Base), 0.0, 1.0);
  // Distance from pixel to any of its 4 baseSpacing=2 probes is at most sqrt(1.5^2+1.5^2) = 2.12 px.
  // If SDF > 2.6, zero walls or emitters can possibly occlude any of the 4 short bridges!
  bool allClear = texelFetch(uSdfTex, px, 0).r > 2.6;
  ivec2 maxPx = ivec2(uRcSize) - 1;

  vec3 sum = vec3(0.0);
  float wSum = 0.0;
  for (int oy = 0; oy < 2; oy++) {
    for (int ox = 0; ox < 2; ox++) {
      ivec2 p0 = clamp(p0Base + ivec2(ox, oy), ivec2(0), uProbes0 - 1);
      float wx = ox == 0 ? (1.0 - f.x) : f.x;
      float wy = oy == 0 ? (1.0 - f.y) : f.y;
      float w = wx * wy;
      if (allClear) {
        sum += fetchL0Avg(p0) * w;
        wSum += w;
        continue;
      }
      // Fast zero-loop 4-tap visibility check across the <=2.12px bridge segment!
      vec2 probePos = (vec2(p0) + 0.5) * float(uBaseSpacing);
      vec2 lastAir = pos;
      bool hit = false;
      vec3 hitRad = vec3(0.0);
      for (int s = 1; s <= 4; s++) {
        vec2 sp = mix(pos, probePos, float(s) * 0.25);
        ivec2 ip = clamp(ivec2(sp), ivec2(0), maxPx);
        vec4 sw = texelFetch(uWallTex, ip, 0);
        if (sw.a > 0.5) {
          hitRad = evalWallBounce(sp, lastAir, sw.rgb);
          hit = true;
          break;
        }
        vec4 se = texelFetch(uEmitTex, ip, 0);
        if (se.a > 0.15) {
          hitRad = se.rgb;
          hit = true;
          break;
        }
        lastAir = sp;
      }
      sum += (hit ? hitRad : fetchL0Avg(p0)) * w;
      wSum += w;
    }
  }
  fragColor = vec4(max(wSum > 0.0001 ? sum / wSum : vec3(0.0), vec3(0.0)), 1.0);
}`;

  // Brute-force Ground Truth raytracer (exact same scene, SDF, and bounce equation!)
  // Runs N uniformly stratified rays per pixel on demand for reference comparison & ?verify=1.
  const BRUTE_FORCE_FS = `#version 300 es
precision highp float;
${RAYMARCH_COMMON}

uniform int uNumRays;
uniform float uMaxDist;
uniform float uPhaseOffset;
out vec4 fragColor;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 wall = texelFetch(uWallTex, px, 0);
  if (wall.a > 0.5) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  vec4 em = texelFetch(uEmitTex, px, 0);
  if (em.a > 0.15) {
    fragColor = vec4(em.rgb, 1.0);
    return;
  }

  vec2 pos = vec2(px) + 0.5;
  vec3 sum = vec3(0.0);
  float invN = 1.0 / float(uNumRays);
  for (int i = 0; i < 512; i++) {
    if (i >= uNumRays) break;
    float angle = (float(i) + 0.5 + uPhaseOffset) * TWO_PI * invN;
    vec2 dir = vec2(cos(angle), sin(angle));
    vec2 end = pos + dir * uMaxDist;
    // Use extended march for brute force (up to 160 steps across entire canvas)
    vec2 delta = end - pos;
    float maxLen = length(delta);
    vec2 lastAir = pos;
    float t = 0.0;
    ivec2 maxPx = ivec2(uRcSize) - 1;
    vec3 rayRad = vec3(0.0);
    for (int s = 0; s < 160; s++) {
      vec2 p = pos + dir * t;
      if (p.x < 0.0 || p.y < 0.0 || p.x >= uRcSize.x || p.y >= uRcSize.y) break;
      ivec2 ip = clamp(ivec2(p), ivec2(0), maxPx);
      vec4 w = texelFetch(uWallTex, ip, 0);
      if (w.a > 0.5) {
        vec2 airPos = lastAir;
        if (length(p - airPos) > 1.75) {
          vec2 cand = p - dir * 1.5;
          ivec2 cp = clamp(ivec2(cand), ivec2(0), maxPx);
          if (texelFetch(uWallTex, cp, 0).a < 0.5) airPos = cand;
        }
        rayRad = evalWallBounce(p, airPos, w.rgb);
        break;
      }
      vec4 e = texelFetch(uEmitTex, ip, 0);
      if (e.a > 0.15) {
        rayRad = e.rgb;
        break;
      }
      lastAir = p;
      float d = texelFetch(uSdfTex, ip, 0).r;
      float stepLen = clamp(d - 0.45, 0.45, max(0.45, maxLen - t));
      if (t + stepLen >= maxLen) break;
      t += stepLen;
    }
    sum += rayRad;
  }
  fragColor = vec4(max(sum * invN, vec3(0.0)), 1.0);
}`;

  // Final Display Composite (runs at full canvas resolution, e.g. 1920x1080).
  // Features:
  // - Edge-aware (wall-masked) bilinear upsampling so light NEVER bleeds across walls when upscaled!
  // - Procedural subtle stone floor grain & wall bevel shading (no external textures!)
  // - Clean predictable tonemapping (shared verbatim with sensor readback & verification!)
  // - Views: final, split compare (RC | GT), diff heatmap (x4), reference (GT), cascade debug
  const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uIrrTex;
uniform sampler2D uRefTex;
uniform sampler2D uWallTex;
uniform sampler2D uEmitTex;
uniform sampler2D uSdfTex;
uniform sampler2D uDebugTex;
uniform sampler2D uOverlayTex; // crisp 1920x1080 dynamic game graphics (player, stalkers, crystals, UI rings)

uniform vec2 uRcSize;
uniform int uViewMode;     // 0=final, 1=split, 2=diff*4, 3=reference, 4=cascade debug
uniform float uSplitX;     // [0,1] split divider
uniform float uExposure;
uniform int uIsGame;
uniform int uHasOverlay;
uniform int uDebugSubMode; // 0=integrated irradiance, 1=direction tiles, 2=SDF, 3=wall albedo, 4=emitters
uniform ivec2 uDebugProbes;
uniform int uDebugDirSide;
uniform float uTime;

// Shared tonemap curve: linear HDR irradiance -> display sRGB [0,1].
// Kept smooth, monotonic, and color-preserving for exact visual-logic parity.
vec3 tonemapLinearToDisplay(vec3 hdr) {
  vec3 c = max(hdr * uExposure, vec3(0.0));
  // Soft shoulder Reinhard with subtle highlight lift
  c = c / (vec3(1.0) + c * 0.65);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}

// Wall-masked bilinear upsample prevents any 1px bilinear halo leaking into dark rooms.
vec3 sampleIrrMasked(sampler2D tex, vec2 uv) {
  vec2 pos = uv * uRcSize - 0.5;
  ivec2 base = ivec2(floor(pos));
  vec2 f = clamp(pos - vec2(base), 0.0, 1.0);
  ivec2 maxPx = ivec2(uRcSize) - 1;

  // Determine if center nearest texel is wall
  ivec2 center = clamp(ivec2(uv * uRcSize), ivec2(0), maxPx);
  if (texelFetch(uWallTex, center, 0).a > 0.5) {
    return vec3(0.0);
  }

  vec3 sum = vec3(0.0);
  float wSum = 0.0;
  for (int oy = 0; oy < 2; oy++) {
    for (int ox = 0; ox < 2; ox++) {
      ivec2 p = clamp(base + ivec2(ox, oy), ivec2(0), maxPx);
      float wx = ox == 0 ? (1.0 - f.x) : f.x;
      float wy = oy == 0 ? (1.0 - f.y) : f.y;
      float w = wx * wy;
      // Exclude solid wall texels from blending into air pixels
      float isWall = texelFetch(uWallTex, p, 0).a > 0.5 ? 1.0 : 0.0;
      if (isWall < 0.5) {
        sum += texelFetch(tex, p, 0).rgb * w;
        wSum += w;
      }
    }
  }
  return wSum > 0.0001 ? (sum / wSum) : texelFetch(tex, center, 0).rgb;
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Subtle procedural dungeon stone tile modulation (strictly multiplies actual GPU light!)
vec3 floorPattern(vec2 worldPos) {
  vec2 tile = worldPos / 48.0;
  vec2 tid = floor(tile);
  vec2 tf = fract(tile);
  float grout = smoothstep(0.0, 0.05, tf.x) * smoothstep(0.0, 0.05, tf.y)
              * smoothstep(0.0, 0.05, 1.0 - tf.x) * smoothstep(0.0, 0.05, 1.0 - tf.y);
  float grain = (hash21(floor(worldPos * 0.5)) - 0.5) * 0.06;
  float tone = 0.88 + (hash21(tid) - 0.5) * 0.14 + grain;
  return vec3(tone * mix(0.76, 1.0, grout));
}

vec3 shadePixel(sampler2D irrTex, vec2 uv) {
  vec2 wp = uv * uRcSize;
  ivec2 px = clamp(ivec2(wp), ivec2(0), ivec2(uRcSize) - 1);
  vec4 wall = texelFetch(uWallTex, px, 0);
  vec4 em = texelFetch(uEmitTex, px, 0);

  if (wall.a > 0.5) {
    // Crisp bounce-lit rim sampled strictly from nearby air pixels (radius 1..2 px),
    // keeping deep wall interiors dark and sealed vaults 100% black.
    vec3 rimColor = vec3(0.0);
    float airCount = 0.0;
    for (int dy = -2; dy <= 2; dy++) {
      for (int dx = -2; dx <= 2; dx++) {
        if (dx == 0 && dy == 0) continue;
        float dist = length(vec2(float(dx), float(dy)));
        if (dist > 2.3) continue;
        ivec2 np = clamp(px + ivec2(dx, dy), ivec2(0), ivec2(uRcSize) - 1);
        if (texelFetch(uWallTex, np, 0).a < 0.5) {
          float w = 1.0 / dist;
          rimColor += texelFetch(irrTex, np, 0).rgb * w;
          airCount += w;
        }
      }
    }
    if (airCount <= 0.001) {
      return vec3(0.0);
    }
    rimColor = (rimColor / airCount) * wall.rgb * 1.35;
    float litAmt = max(max(rimColor.r, rimColor.g), rimColor.b);
    if (litAmt < 0.001) {
      return vec3(0.0);
    }
    vec2 stoneCell = fract(wp / 32.0);
    float mortar = smoothstep(0.0, 0.06, stoneCell.x) * smoothstep(0.0, 0.06, stoneCell.y)
                 * smoothstep(0.0, 0.06, 1.0 - stoneCell.x) * smoothstep(0.0, 0.06, 1.0 - stoneCell.y);
    float wallTexNoise = 0.90 + (hash21(floor(wp * 0.4)) - 0.5) * 0.14;
    vec3 finalWall = (rimColor * 0.95 + wall.rgb * min(litAmt, 0.10) * 0.45) * wallTexNoise * mix(0.75, 1.0, mortar);
    return tonemapLinearToDisplay(finalWall);
  }

  vec3 irr = sampleIrrMasked(irrTex, uv);
  if (em.a > 0.15) {
    // Crisp glowing emitter core
    return tonemapLinearToDisplay(max(irr, em.rgb));
  }

  if (uIsGame == 1) {
    // Floor tile modulation strictly multiplies actual irradiance so dark stays dark!
    irr *= floorPattern(wp);
  }
  return tonemapLinearToDisplay(irr);
}

vec3 turboColormap(float t) {
  t = clamp(t, 0.0, 1.0);
  const vec3 c0 = vec3(0.11, 0.06, 0.28);
  const vec3 c1 = vec3(0.12, 0.55, 0.92);
  const vec3 c2 = vec3(0.24, 0.92, 0.48);
  const vec3 c3 = vec3(0.99, 0.79, 0.16);
  const vec3 c4 = vec3(0.95, 0.18, 0.16);
  if (t < 0.25) return mix(c0, c1, t * 4.0);
  if (t < 0.50) return mix(c1, c2, (t - 0.25) * 4.0);
  if (t < 0.75) return mix(c2, c3, (t - 0.50) * 4.0);
  return mix(c3, c4, (t - 0.75) * 4.0);
}

void main() {
  vec2 uv = vUv;
  vec3 col = vec3(0.0);

  if (uViewMode == 0) {
    col = shadePixel(uIrrTex, uv);
  } else if (uViewMode == 1) {
    // Side-by-side split wipe: Left = Radiance Cascades, Right = Ground Truth
    if (uv.x < uSplitX) {
      col = shadePixel(uIrrTex, uv);
    } else {
      col = shadePixel(uRefTex, uv);
    }
    if (abs(uv.x - uSplitX) < 0.0018) {
      col = vec3(1.0, 0.85, 0.45);
    }
  } else if (uViewMode == 2) {
    // Amplified difference heatmap (|RC - GT| * 4 in display space)
    vec3 a = shadePixel(uIrrTex, uv);
    vec3 b = shadePixel(uRefTex, uv);
    float diff = length(a - b) * 4.0 / sqrt(3.0);
    col = turboColormap(diff);
    // Faint dark wall outline for orientation
    ivec2 px = clamp(ivec2(uv * uRcSize), ivec2(0), ivec2(uRcSize) - 1);
    if (texelFetch(uWallTex, px, 0).a > 0.5) col *= 0.25;
  } else if (uViewMode == 3) {
    col = shadePixel(uRefTex, uv);
  } else {
    // Cascade / buffer debug viewer
    if (uDebugSubMode == 0) {
      // Integrated irradiance over all directions at selected cascade k!
      ivec2 probe = clamp(ivec2(uv * vec2(uDebugProbes)), ivec2(0), uDebugProbes - 1);
      int numDirs = uDebugDirSide * uDebugDirSide;
      vec3 sum = vec3(0.0);
      // Subsample evenly if numDirs is large (>64) so fragment shader stays 60fps
      int step = max(1, numDirs / 64);
      int count = 0;
      for (int i = 0; i < 96; i++) {
        int dirIdx = i * step;
        if (dirIdx >= numDirs) break;
        int tx = dirIdx % uDebugDirSide;
        int ty = dirIdx / uDebugDirSide;
        sum += texelFetch(uDebugTex, ivec2(tx * uDebugProbes.x + probe.x, ty * uDebugProbes.y + probe.y), 0).rgb;
        count++;
      }
      col = tonemapLinearToDisplay(sum / max(float(count), 1.0));
    } else if (uDebugSubMode == 1) {
      // Raw directional atlas texture view (normalized tiles)
      vec3 raw = texture(uDebugTex, uv).rgb;
      col = tonemapLinearToDisplay(raw);
    } else if (uDebugSubMode == 2) {
      // Distance field (SDF) visualization with crisp contour bands
      float d = texture(uSdfTex, uv).r;
      float norm = clamp(d / 280.0, 0.0, 1.0);
      float band = 0.85 + 0.15 * sin(d * 0.45);
      col = mix(vec3(1.0, 0.72, 0.25), vec3(0.08, 0.18, 0.36), sqrt(norm)) * band;
      if (d < 0.8) col = vec3(1.0, 0.95, 0.85);
    } else if (uDebugSubMode == 3) {
      // Wall diffuse albedo map
      vec4 w = texture(uWallTex, uv);
      col = w.a > 0.5 ? w.rgb : vec3(0.03);
    } else {
      // Emissive HDR input texture
      vec4 e = texture(uEmitTex, uv);
      col = tonemapLinearToDisplay(e.rgb);
    }
  }

  // Blend crisp 1920x1080 2D overlay (player, stalkers, crystal rings, UI cues)
  if (uHasOverlay == 1 && uViewMode != 4 && uViewMode != 2) {
    // Flip Y because Canvas2D y=0 is top while WebGL UV y=0 is bottom
    vec4 ov = texture(uOverlayTex, vec2(uv.x, 1.0 - uv.y));
    col = col * (1.0 - ov.a) + ov.rgb;
  }

  fragColor = vec4(col, 1.0);
}`;

  // Sensor readback shader: samples a tiny (SENSOR_COUNT x 1) RGBA32F strip
  // directly from the exact irradiance texture displayed on screen.
  // Each sensor averages a small 5-tap disk matching the visual receptor/enemy radius.
  const SENSOR_FS = `#version 300 es
precision highp float;
uniform sampler2D uIrrTex;
uniform sampler2D uWallTex;
uniform vec2 uRcSize;
uniform vec2 uSensorPos[64];
uniform float uSensorRadius[64];
uniform int uSensorCount;
out vec4 fragColor;

vec3 sampleIrrPoint(vec2 wp) {
  ivec2 p = clamp(ivec2(wp), ivec2(0), ivec2(uRcSize) - 1);
  if (texelFetch(uWallTex, p, 0).a > 0.5) return vec3(0.0);
  return texelFetch(uIrrTex, p, 0).rgb;
}

void main() {
  int idx = int(gl_FragCoord.x);
  if (idx >= uSensorCount) {
    fragColor = vec4(0.0);
    return;
  }
  vec2 pos = uSensorPos[idx];
  float r = uSensorRadius[idx];
  if (r <= 0.1) {
    vec3 c = sampleIrrPoint(pos);
    fragColor = vec4(c, dot(c, vec3(0.2126, 0.7152, 0.0722)));
    return;
  }
  // 5-tap cross sample around receptor / enemy matching what the eye sees
  vec3 c0 = sampleIrrPoint(pos);
  vec3 c1 = sampleIrrPoint(pos + vec2(r, 0.0));
  vec3 c2 = sampleIrrPoint(pos + vec2(-r, 0.0));
  vec3 c3 = sampleIrrPoint(pos + vec2(0.0, r));
  vec3 c4 = sampleIrrPoint(pos + vec2(0.0, -r));
  vec3 avg = (c0 * 2.0 + c1 + c2 + c3 + c4) / 6.0;
  float lum = dot(avg, vec3(0.2126, 0.7152, 0.0722));
  fragColor = vec4(avg, lum);
}`;

  // Downsampled error computation / display-independent irradiance difference helper
  // Computes exact tonemapped display RGB from RC and GT on a 256x144 grid for fast verification stats.
  const METRIC_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uIrrTex;
uniform sampler2D uRefTex;
uniform sampler2D uWallTex;
uniform float uExposure;
out vec4 fragColor;

vec3 tm(vec3 hdr) {
  vec3 c = max(hdr * uExposure, vec3(0.0));
  c = c / (vec3(1.0) + c * 0.65);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  if (texture(uWallTex, vUv).a > 0.5) {
    // Store sentinel alpha = 0 for solid walls so metrics measure visible air/floor lighting
    fragColor = vec4(0.0, 0.0, 0.0, 0.0);
    return;
  }
  vec3 a = tm(texture(uIrrTex, vUv).rgb);
  vec3 b = tm(texture(uRefTex, vUv).rgb);
  vec3 diff = abs(a - b);
  float mse = dot(diff, diff) / 3.0;
  float mae = (diff.r + diff.g + diff.b) / 3.0;
  float maxd = max(diff.r, max(diff.g, diff.b));
  fragColor = vec4(mae, mse, maxd, 1.0);
}`;

  return {
    FULLSCREEN_VS,
    SHAPE_VS,
    SHAPE_FS,
    JFA_SEED_FS,
    JFA_STEP_FS,
    SDF_FS,
    RC_CASCADE_FS,
    RC_RESOLVE_FS,
    BRUTE_FORCE_FS,
    COMPOSITE_FS,
    SENSOR_FS,
    METRIC_FS,
  };
})();
