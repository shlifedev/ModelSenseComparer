// Interactive Denoiser: Temporal Reprojection + Variance Clamping + Edge-Stopping A-Trous Wavelet
// Active while moving camera; fades cleanly to 0 when stationary so image converges to ground truth!

// @SHADER: temporal_frag
#version 300 es
precision highp float;

uniform sampler2D uCurrInstant;    // Current frame raw XYZ (or Accum XYZ when uStationaryAccum == 1)
uniform sampler2D uCurrCaustic;    // Current frame caustic XYZ
uniform float uCausticScale;       // 1 / causticFrames when active, 0 when off
uniform int uStationaryAccum;      // 1 = divide uCurrInstant.rgb by uCurrInstant.a and skip temporal
uniform sampler2D uCurrNormDepth;  // Current world normal + linear depth
uniform sampler2D uPrevHistory;    // Previous temporal XYZ
uniform sampler2D uPrevNormDepth;  // Previous world normal + linear depth

uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform float uTanHalfFov;
uniform float uAspect;

uniform vec3 uPrevCamPos;
uniform vec3 uPrevCamRight;
uniform vec3 uPrevCamUp;
uniform vec3 uPrevCamFwd;
uniform float uPrevTanHalfFov;

uniform vec2 uResolution;
uniform int uResetHistory;

out vec4 outHistory;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  ivec2 maxPx = ivec2(uResolution) - 1;
  vec4 curr = texelFetch(uCurrInstant, px, 0);
  if (uStationaryAccum == 1) {
    vec3 avg = curr.rgb / max(curr.a, 1.0);
    if (uCausticScale > 0.0) {
      avg += texelFetch(uCurrCaustic, px, 0).rgb * uCausticScale;
    }
    outHistory = vec4(avg, 1.0);
    return;
  }
  if (uCausticScale > 0.0) {
    curr.rgb += texelFetch(uCurrCaustic, px, 0).rgb * uCausticScale;
  }
  vec4 currND = texelFetch(uCurrNormDepth, px, 0);

  if (uResetHistory == 1) {
    outHistory = vec4(curr.rgb, 1.0);
    return;
  }

  // Reconstruct primary hit world position
  vec2 uv = (vec2(px) + 0.5) / uResolution;
  vec2 ndc = uv * 2.0 - 1.0;
  vec3 rd = normalize(uCamFwd + uCamRight * (ndc.x * uAspect * uTanHalfFov) + uCamUp * (ndc.y * uTanHalfFov));
  float depth = currND.w;
  vec3 worldPos = (depth > 0.0) ? (uCamPos + rd * depth) : (uCamPos + rd * 100.0);

  // Project worldPos into previous camera
  vec3 fromPrev = worldPos - uPrevCamPos;
  float zPrev = dot(fromPrev, uPrevCamFwd);
  if (zPrev <= 1e-4) {
    outHistory = vec4(curr.rgb, 1.0);
    return;
  }

  float xPrev = dot(fromPrev, uPrevCamRight) / (zPrev * uAspect * uPrevTanHalfFov);
  float yPrev = dot(fromPrev, uPrevCamUp) / (zPrev * uPrevTanHalfFov);
  vec2 prevUV = vec2(xPrev, yPrev) * 0.5 + 0.5;
  if (prevUV.x < 0.0 || prevUV.x > 1.0 || prevUV.y < 0.0 || prevUV.y > 1.0) {
    outHistory = vec4(curr.rgb, 1.0);
    return;
  }

  ivec2 prevPx = clamp(ivec2(prevUV * uResolution), ivec2(0), maxPx);
  vec4 prevND = texelFetch(uPrevNormDepth, prevPx, 0);
  vec4 prevH = texelFetch(uPrevHistory, prevPx, 0);

  // Disocclusion check (normal + depth consistency)
  bool valid = true;
  if (depth > 0.0 && prevND.w > 0.0) {
    float nDot = dot(currND.xyz, prevND.xyz);
    float relDepth = abs(length(fromPrev) - prevND.w) / max(prevND.w, 0.25);
    if (nDot < 0.88 || relDepth > 0.12) valid = false;
  } else if ((depth > 0.0) != (prevND.w > 0.0)) {
    valid = false;
  }

  if (!valid || prevH.a < 0.5) {
    outHistory = vec4(curr.rgb, 1.0);
    return;
  }

  // 3x3 neighborhood variance clamping (eliminates ghosting during camera orbit!)
  vec3 m1 = vec3(0.0);
  vec3 m2 = vec3(0.0);
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      ivec2 q = clamp(px + ivec2(dx, dy), ivec2(0), maxPx);
      vec3 c = texelFetch(uCurrInstant, q, 0).rgb;
      if (uCausticScale > 0.0) {
        c += texelFetch(uCurrCaustic, q, 0).rgb * uCausticScale;
      }
      m1 += c;
      m2 += c * c;
    }
  }
  vec3 mean = m1 * (1.0 / 9.0);
  vec3 stdDev = sqrt(max(vec3(0.0), m2 * (1.0 / 9.0) - mean * mean));
  vec3 clampedPrev = clamp(prevH.rgb, mean - 1.65 * stdDev, mean + 1.65 * stdDev);

  float histLen = min(prevH.a + 1.0, 12.0);
  float blend = max(0.18, 1.0 / histLen);
  outHistory = vec4(mix(clampedPrev, curr.rgb, blend), histLen);
}

// @SHADER: atrous_frag
#version 300 es
precision highp float;

uniform sampler2D uInputTex;
uniform sampler2D uNormalDepthTex;
uniform sampler2D uAlbedoRoughTex;
uniform vec2 uResolution;
uniform int uStepSize;
uniform float uSigmaColor;

out vec4 outColor;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  ivec2 maxPx = ivec2(uResolution) - 1;

  vec4 cVal = texelFetch(uInputTex, px, 0);
  vec4 cND = texelFetch(uNormalDepthTex, px, 0);
  vec4 cAR = texelFetch(uAlbedoRoughTex, px, 0);

  // Skip filtering background sky or ultra-sharp smooth specular surfaces? Keep mild filter on glossy
  if (cND.w <= 0.0) {
    outColor = cVal;
    return;
  }

  // Preserve sharp reflections/refractions slightly more tightly on low-roughness surfaces
  float roughBoost = mix(0.35, 1.0, clamp(cAR.w * 2.5, 0.0, 1.0));
  float lumC = max(0.0, cVal.g); // CIE Y luminance!

  const float kernel[3] = float[3](1.0, 2.0 / 3.0, 1.0 / 6.0);

  vec3 sum = cVal.rgb;
  float wSum = 1.0;

  for (int dy = -2; dy <= 2; dy++) {
    for (int dx = -2; dx <= 2; dx++) {
      if (dx == 0 && dy == 0) continue;
      ivec2 q = clamp(px + ivec2(dx, dy) * uStepSize, ivec2(0), maxPx);
      vec4 qVal = texelFetch(uInputTex, q, 0);
      vec4 qND = texelFetch(uNormalDepthTex, q, 0);
      vec4 qAR = texelFetch(uAlbedoRoughTex, q, 0);

      if (qND.w <= 0.0) continue;

      float wK = kernel[abs(dx)] * kernel[abs(dy)];

      // Normal edge-stopping
      float wN = pow(max(0.0, dot(cND.xyz, qND.xyz)), 48.0);

      // Depth edge-stopping
      float dDiff = abs(cND.w - qND.w) / max(cND.w * 0.06, 0.02);
      float wD = exp(-dDiff * dDiff);

      // Albedo edge-stopping (preserves material edges & shadow sharpness)
      vec3 aDiff = cAR.rgb - qAR.rgb;
      float wA = exp(-dot(aDiff, aDiff) * 28.0);

      // Luminance edge-stopping (preserves bright caustics & sharp highlights!)
      float lumQ = max(0.0, qVal.g);
      float lDiff = abs(lumC - lumQ) / max(uSigmaColor * roughBoost * (0.25 + lumC), 0.03);
      float wL = exp(-lDiff * lDiff);

      float w = wK * wN * wD * wA * wL;
      sum += qVal.rgb * w;
      wSum += w;
    }
  }

  outColor = vec4(sum / max(wSum, 1e-6), cVal.a);
}
