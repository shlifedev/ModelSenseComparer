#version 300 es
// Edge-Aware À-Trous Wavelet Denoiser (guided by world normal, linear depth, and albedo).
// Used smoothly while moving the camera, and completely bypassed (strength=0) once stopped
// so the converged image is 100% pure unbiased ground-truth path tracing!

precision highp float;
uniform sampler2D uInput;
uniform sampler2D uGBuf0;   // worldPos.xyz, linearDepth
uniform sampler2D uGBuf1;   // worldNormal.xyz, matTag
uniform sampler2D uGBuf2;   // guideRGB.xyz, roughness
uniform ivec2 uResolution;
uniform int uStepWidth;
uniform float uSigmaColor;
uniform float uSigmaNormal;
uniform float uSigmaDepth;

out vec4 fragColor;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 c0 = texelFetch(uInput, px, 0);
  vec4 g0c = texelFetch(uGBuf0, px, 0);
  vec4 g1c = texelFetch(uGBuf1, px, 0);
  vec4 g2c = texelFetch(uGBuf2, px, 0);

  // Skip smoothing on emissive lights & smooth glass/thinfilm edges slightly less aggressively
  if (g1c.w > 2.5 || g1c.w < 0.5) {
    fragColor = c0;
    return;
  }

  vec3 sumXYZ = vec3(0.0);
  float sumW = 0.0;
  float h[5];
  h[0] = 1.0 / 16.0; h[1] = 4.0 / 16.0; h[2] = 6.0 / 16.0; h[3] = 4.0 / 16.0; h[4] = 1.0 / 16.0;

  float depthC = max(0.05, g0c.w);
  vec3 normC = g1c.xyz;
  float lumC = max(0.0, c0.y);

  for (int dy = -2; dy <= 2; dy++) {
    for (int dx = -2; dx <= 2; dx++) {
      ivec2 q = clamp(px + ivec2(dx, dy) * uStepWidth, ivec2(0), uResolution - ivec2(1));
      vec4 cq = texelFetch(uInput, q, 0);
      vec4 g0q = texelFetch(uGBuf0, q, 0);
      vec4 g1q = texelFetch(uGBuf1, q, 0);
      vec4 g2q = texelFetch(uGBuf2, q, 0);

      float kW = h[dx + 2] * h[dy + 2];
      float dLum = abs(cq.y - lumC) / max(0.08, uSigmaColor * (0.25 + lumC));
      float wLum = exp(-dLum * dLum);

      float nDot = max(0.0, dot(normC, g1q.xyz));
      float wNorm = pow(nDot, uSigmaNormal);

      float dDepth = abs(g0q.w - depthC) / max(0.02, uSigmaDepth * depthC);
      float wDepth = exp(-dDepth * dDepth);

      float dAlb = length(g2q.xyz - g2c.xyz);
      float wAlb = exp(-dAlb * dAlb * 18.0);

      float wTag = (abs(g1q.w - g1c.w) < 0.25) ? 1.0 : 0.0;

      float w = kW * wLum * wNorm * wDepth * wAlb * wTag;
      sumXYZ += cq.xyz * w;
      sumW += w;
    }
  }

  fragColor = vec4(sumW > 1e-6 ? (sumXYZ / sumW) : c0.xyz, c0.w);
}
