// Final Display Shader:
// Combines unbiased Spectral CIE XYZ Path-Traced Radiance + Calibrated Spectral Caustics
// (or interactively denoised buffer when moving), converts CIE XYZ -> linear sRGB with
// luminance-preserving gamut mapping + Khronos PBR Neutral tone mapping -> sRGB!

// @SHADER: display_frag
#version 300 es
precision highp float;

uniform sampler2D uAccumTex;
uniform sampler2D uCausticTex;
uniform sampler2D uDenoisedTex;

uniform vec2 uResolution;
uniform vec2 uRenderRes;
uniform float uCausticFrames;
uniform float uDenoiseBlend; // 1.0 = denoised (moving), 0.0 = 100% pure ground truth (converged)
uniform float uExposure;
uniform int uToneMapMode; // 0 = Khronos PBR Neutral, 1 = Soft Filmic, 2 = Linear Clamp

out vec4 outColor;

// Exact CIE 1931 XYZ (D65) -> linear sRGB matrix
vec3 xyzToLinearSRGB(vec3 xyz) {
  return vec3(
     3.2404542 * xyz.x - 1.5371385 * xyz.y - 0.4985314 * xyz.z,
    -0.9692660 * xyz.x + 1.8760108 * xyz.y + 0.0415560 * xyz.z,
     0.0556434 * xyz.x - 0.2040259 * xyz.y + 1.0572252 * xyz.z
  );
}

// Luminance-preserving soft gamut mapping for monochromatic spectral colors (prism rainbow / thin film)
vec3 softGamutMap(vec3 rgb, float Y) {
  float minC = min(rgb.r, min(rgb.g, rgb.b));
  if (minC < 0.0 && Y > 0.0) {
    // Desaturate minimally toward luminance Y so min channel reaches 0 without hue shift
    float t = Y / max(Y - minC, 1e-6);
    rgb = mix(vec3(Y), rgb, clamp(t, 0.0, 1.0));
  }
  return max(rgb, vec3(0.0));
}

// Khronos PBR Neutral Tone Mapper: preserves vivid pure rainbow colors without hue twisting!
vec3 toneMapPBRNeutral(vec3 color) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return color;
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}

// Gentle luminance-based Reinhard-Filmic (extra vivid for darkroom rainbows)
vec3 toneMapSoftFilmic(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  if (peak <= 1e-6) return vec3(0.0);
  float mapped = peak * (1.0 + peak * 0.12) / (1.0 + peak);
  return c * (mapped / peak);
}

vec3 linearToSRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  ivec2 px = clamp(ivec2(uv * uRenderRes), ivec2(0), ivec2(uRenderRes) - 1);

  vec4 acc = texelFetch(uAccumTex, px, 0);
  vec3 rawXYZ = acc.rgb / max(acc.a, 1.0);

  if (uCausticFrames > 0.5) {
    vec3 caustXYZ = texelFetch(uCausticTex, px, 0).rgb / uCausticFrames;
    rawXYZ += caustXYZ;
  }

  vec3 xyz = rawXYZ;
  if (uDenoiseBlend > 0.001) {
    // Bilinear sample denoised buffer for smooth interactive resolution scaling
    vec3 denXYZ = texture(uDenoisedTex, uv).rgb;
    xyz = mix(rawXYZ, denXYZ, uDenoiseBlend);
  }

  float expGain = exp2(uExposure);
  xyz *= expGain;

  vec3 linRGB = xyzToLinearSRGB(xyz);
  linRGB = softGamutMap(linRGB, max(0.0, xyz.y));

  vec3 mapped;
  if (uToneMapMode == 0) {
    mapped = toneMapPBRNeutral(linRGB);
  } else if (uToneMapMode == 1) {
    mapped = toneMapSoftFilmic(linRGB);
  } else {
    mapped = clamp(linRGB, 0.0, 1.0);
  }

  // Subtle photographic vignette (only at very corners, disabled in linear mode)
  if (uToneMapMode != 2) {
    vec2 vig = uv * 2.0 - 1.0;
    mapped *= 1.0 - 0.08 * dot(vig, vig);
  }

  outColor = vec4(linearToSRGB(mapped), 1.0);
}
