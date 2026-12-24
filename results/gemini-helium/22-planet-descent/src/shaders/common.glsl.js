// Shared GLSL helpers: weather/cloud sampling, cloud shadows, depth encoding/decoding, noise.

export const SHARED_GLSL = `
const float R_PLANET_M = 6000000.0;
const float CLOUD_BOT_M = 2600.0;
const float CLOUD_TOP_M = 7800.0;
const float CLOUD_THICK_M = 5200.0;
const float PI_S = 3.14159265358979323846;

// Interleaved gradient noise (fast high-frequency blue-like dither)
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

// Compute equirectangular weather UV from 3D unit planet normal (zero seam with REPEAT S)
vec2 dirToWeatherUV(vec3 dir, float timeDrift) {
  float lon = atan(dir.x, dir.z);
  float lat = asin(clamp(dir.y, -1.0, 1.0));
  return vec2(lon / (2.0 * PI_S) + 0.5 + timeDrift, lat / PI_S + 0.5);
}

// Sample macro weather data: R=coverage, G=type, B=density, A=anvil
vec4 sampleWeather(sampler2D weatherMap, vec3 dir, float timeDrift) {
  vec2 uv = dirToWeatherUV(dir, timeDrift);
  return texture(weatherMap, uv);
}

// Fast cloud shadow factor [0.12, 1.0] projected along sun direction onto cloud deck (~4.2 km).
// Works seamlessly from 2m height up to full planetary orbit!
float computeCloudShadow(
  vec3 surfDir,
  float surfElevM,
  vec3 sunDir,
  sampler2D weatherMap,
  sampler3D cloudBase3D,
  vec3 anchorPosRelSurf, // optional local offset for high-res shadow carving near ground
  float timeSec,
  bool highDetail
) {
  float mu = dot(surfDir, sunDir);
  if (mu <= 0.0) return 1.0;
  float hCloud = 4100.0;
  if (surfElevM >= CLOUD_TOP_M) return 1.0;
  float dh = max(0.0, hCloud - surfElevM);
  // Ray-sphere distance approx to mid-cloud shell (exact enough for shadows)
  float r = R_PLANET_M + surfElevM;
  float b = r * mu;
  float targetR = R_PLANET_M + hCloud;
  float disc = b * b + (targetR * targetR - r * r);
  float distToCloud = (disc > 0.0) ? (-b + sqrt(disc)) : (dh / max(0.05, mu));
  // Offset direction along sphere to cloud hit point
  vec3 hitDir = normalize(surfDir * r + sunDir * distToCloud);
  float drift = timeSec * 0.00018;
  vec4 w = sampleWeather(weatherMap, hitDir, drift);
  float cov = w.r;
  float dens = cov * (0.55 + 0.45 * w.b);
  if (highDetail && distToCloud < 60000.0) {
    // Carve matching 3D cumulus puffs into shadow when near camera (< 60km)
    vec3 pRel = anchorPosRelSurf + sunDir * distToCloud;
    vec3 wind = vec3(timeSec * 14.0, 0.0, timeSec * 5.0);
    vec3 uvw = (pRel + wind) / 22000.0;
    float baseShape = texture(cloudBase3D, uvw).r;
    float hFactor = smoothstep(0.28, 0.72, baseShape + (cov - 0.5) * 0.72);
    dens = mix(dens, hFactor * (0.65 + 0.35 * w.b), 0.78);
  }
  float tau = smoothstep(0.22, 0.78, dens) * 2.25;
  return mix(1.0, exp(-tau), clamp(smoothstep(0.0, 0.14, mu), 0.0, 1.0));
}

// Reconstruct linear ray distance (meters) from depth texture value d in either:
//  - Reversed-Z infinite [0, 1]: d = near / z_view
//  - Logarithmic depth [-1, 1] -> [0, 1]: d = log2(1 + z_view) / log2(1 + far)
float depthToViewZ(float d, float nearM, float farM, bool useRevZ) {
  if (useRevZ) {
    if (d <= 1e-7) return 1e10;
    return nearM / d;
  } else {
    float logFar = log2(1.0 + farM);
    return max(0.0, exp2(d * logFar) - 1.0);
  }
}

// Encode clip-space depth when using logarithmic fallback
float calcLogDepth(float w, float farM) {
  return log2(max(1e-6, 1.0 + w)) / log2(1.0 + farM);
}

// ACES Filmic / AgX-inspired HDR tone mapping (rich highlights without orange shift)
vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// Linear -> sRGB encoding
vec3 linearToSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
`;
