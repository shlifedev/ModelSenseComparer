#version 300 es
// Final Composite & Display Shader:
// Combines progressive spectral XYZ accumulation + caustic photon buffer (+ volumetric prism beam),
// converts CIE XYZ -> linear sRGB with hue-preserving spectral gamut mapping,
// applies gentle ACES-inspired filmic tonemapping and sRGB OETF.

precision highp float;
uniform sampler2D uMainTex;
uniform sampler2D uCausticTex;
uniform int uHasCaustics;
uniform float uExposure;
uniform float uCausticScale;
uniform int uRawMode; // 1 = un-tonemapped linear sRGB (for furnace thumbnail inspection)

out vec4 fragColor;

// Hue-preserving gamut compression for vivid monochromatic spectral colors (380-720 nm)
vec3 gamutMapSRGB(vec3 lin) {
  float lum = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  if (lum <= 0.0) return vec3(0.0);
  float mn = min(lin.r, min(lin.g, lin.b));
  if (mn < 0.0) {
    // Gently desaturate toward luminance only as much as needed to stay >= 0
    float t = lum / max(1e-6, lum - mn);
    lin = mix(vec3(lum), lin, clamp(t, 0.0, 1.0));
  }
  return max(vec3(0.0), lin);
}

// ACES Narkowicz fitted filmic curve (smooth highlights without hue washout)
vec3 acesFilm(vec3 x) {
  float a = 2.51;
  float b = 0.03;
  float c = 2.43;
  float d = 0.59;
  float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 linearToSRGB(vec3 c) {
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec3 xyz = texelFetch(uMainTex, px, 0).xyz;
  if (uHasCaustics == 1) {
    xyz += texelFetch(uCausticTex, px, 0).xyz * uCausticScale;
  }

  vec3 lin = xyzToLinearSRGB(xyz) * uExposure;
  lin = gamutMapSRGB(lin);

  vec3 mapped = (uRawMode == 1) ? clamp(lin, 0.0, 1.0) : acesFilm(lin);
  vec3 srgb = linearToSRGB(mapped);
  fragColor = vec4(srgb, 1.0);
}
