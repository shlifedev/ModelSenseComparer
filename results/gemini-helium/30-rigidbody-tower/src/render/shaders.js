// GLSL 300 es Shaders:
// 1. Shadow depth pass (instanced)
// 2. Cook-Torrance GGX PBR lit pass with 3x3 PCF shadows, procedural material shaders
//    (studio grid, wood grain, crate braces, stone speckles, domino slot, brushed metal),
//    sleep tint overlay, rim light, horizon fog, and ACES Filmic tone mapping!
// 3. Studio cyclorama / deep space sky dome
// 4. Translucent Fresnel glass pass (ballistic target wall + frosted bowl)
// 5. Crisp debug lines & point sprites pass

export const SHADOW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 3) in vec4 aInstCol0;
layout(location = 4) in vec4 aInstCol1;
layout(location = 5) in vec4 aInstCol2;
layout(location = 6) in vec4 aInstCol3;

uniform mat4 uLightVP;
uniform int uInstanced;
uniform mat4 uModel;

void main() {
  mat4 model = uInstanced == 1 ? mat4(aInstCol0, aInstCol1, aInstCol2, aInstCol3) : uModel;
  gl_Position = uLightVP * model * vec4(aPos, 1.0);
}
`;

export const SHADOW_FS = `#version 300 es
precision highp float;
void main() {}
`;

export const PBR_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;

layout(location = 3) in vec4 aInstCol0;
layout(location = 4) in vec4 aInstCol1;
layout(location = 5) in vec4 aInstCol2;
layout(location = 6) in vec4 aInstCol3;
layout(location = 7) in vec4 aInstColor;
layout(location = 8) in vec4 aInstParams; // x=roughness, y=metalness, z=matId, w=sleepMix

uniform mat4 uVP;
uniform mat4 uLightVP;
uniform int uInstanced;
uniform mat4 uModel;
uniform vec4 uColor;
uniform vec4 uParams;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec2 vUV;
out vec4 vColor;
out vec4 vParams;
out vec4 vShadowPos;

void main() {
  mat4 model = uInstanced == 1 ? mat4(aInstCol0, aInstCol1, aInstCol2, aInstCol3) : uModel;
  vec4 wp = model * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  // Cofactor approximation handles non-uniform box scaling accurately for orthogonal rotations
  vec3 c0 = model[0].xyz;
  vec3 c1 = model[1].xyz;
  vec3 c2 = model[2].xyz;
  vec3 invScale = vec3(
    1.0 / max(dot(c0, c0), 1e-8),
    1.0 / max(dot(c1, c1), 1e-8),
    1.0 / max(dot(c2, c2), 1e-8)
  );
  vNormal = normalize(c0 * (aNormal.x * invScale.x) + c1 * (aNormal.y * invScale.y) + c2 * (aNormal.z * invScale.z));
  vUV = aUV;
  vColor = uInstanced == 1 ? aInstColor : uColor;
  vParams = uInstanced == 1 ? aInstParams : uParams;
  vShadowPos = uLightVP * vec4(wp.xyz + vNormal * 0.025, 1.0);
  gl_Position = uVP * wp;
}
`;

export const PBR_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNormal;
in vec2 vUV;
in vec4 vColor;
in vec4 vParams;
in vec4 vShadowPos;

uniform vec3 uCamPos;
uniform vec3 uSunDir;     // unit vector pointing TOWARD sun
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform int uMoodSpace;
uniform int uShowSleep;
uniform sampler2D uShadowMap;
uniform float uShadowSize;
uniform int uHasShadow;

out vec4 outColor;

// Compact deterministic hash noise for procedural wood/stone/terrazzo textures
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise2(p);
    p *= 2.07;
    a *= 0.5;
  }
  return v;
}

float sampleShadowPCF(vec4 sp, float ndl) {
  if (uHasShadow == 0) return 1.0;
  vec3 proj = sp.xyz / sp.w;
  proj = proj * 0.5 + 0.5;
  if (proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z > 1.0) {
    return 1.0;
  }
  float bias = max(0.0012 * (1.0 - ndl), 0.00045);
  float texel = 1.0 / uShadowSize;
  float vis = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float d = texture(uShadowMap, proj.xy + vec2(float(x), float(y)) * texel * 1.35).r;
      vis += (proj.z - bias > d) ? 0.0 : 1.0;
    }
  }
  return vis / 9.0;
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 albedo = vColor.rgb;
  float roughness = clamp(vParams.x, 0.05, 0.98);
  float metalness = clamp(vParams.y, 0.0, 1.0);
  int matId = int(vParams.z + 0.5);
  float sleepMix = vParams.w;

  // Procedural material patterns:
  // 0=matte/default, 1=studio floor grid, 2=wood grain, 3=stone/concrete, 4=metal/brass, 5=ceramic, 6=crate, 7=domino
  if (matId == 1) {
    // Crisp architectural metric floor grid with subtle terrazzo speckle
    vec2 wp = vWorldPos.xz;
    float fine = noise2(wp * 3.8);
    float macro = fbm(wp * 0.35);
    albedo *= 0.96 + macro * 0.05 + (fine - 0.5) * 0.025;

    vec2 g1 = abs(fract(wp - 0.5) - 0.5) / max(fwidth(wp), vec2(1e-4));
    float line1 = 1.0 - min(min(g1.x, g1.y), 1.0);
    vec2 g5 = abs(fract(wp * 0.2 - 0.5) - 0.5) / max(fwidth(wp * 0.2), vec2(1e-4));
    float line5 = 1.0 - min(min(g5.x, g5.y), 1.0);

    float distFade = exp(-length(wp) * 0.024);
    albedo = mix(albedo, albedo * 0.87, line1 * 0.35 * distFade);
    albedo = mix(albedo, albedo * 0.72, line5 * 0.55 * distFade);

    // Subtle origin crosshairs (wp = vWorldPos.xz)
    float axisX = 1.0 - clamp(abs(wp.y) / max(fwidth(wp.y) * 1.4, 1e-4), 0.0, 1.0);
    float axisZ = 1.0 - clamp(abs(wp.x) / max(fwidth(wp.x) * 1.4, 1e-4), 0.0, 1.0);
    albedo = mix(albedo, vec3(0.76, 0.36, 0.32), axisX * 0.25 * exp(-abs(wp.x) * 0.08));
    albedo = mix(albedo, vec3(0.32, 0.52, 0.78), axisZ * 0.25 * exp(-abs(wp.y) * 0.08));
  } else if (matId == 2) {
    // Warm procedural wood grain rings + crisp subtle beveled seam edge
    vec3 lp = vLocalPos * vec3(5.5, 16.0, 5.5);
    float warp = fbm(lp.xz * 0.9 + vec2(lp.y * 0.25, 0.0)) * 2.4;
    float rings = sin(length(vec2(lp.x * 0.8, lp.z * 0.45) + warp) * 5.0) * 0.5 + 0.5;
    float streak = noise2(vec2(lp.x * 12.0 + warp, lp.y * 1.8));
    float grain = mix(rings, streak, 0.42);
    albedo *= 0.84 + grain * 0.24;
    // Chamfered block edge accent on unit boxes
    vec2 fuv = abs(N.y) > 0.7 ? abs(vLocalPos.xz) : (abs(N.x) > 0.7 ? abs(vLocalPos.yz) : abs(vLocalPos.xy));
    float edge = smoothstep(0.455, 0.495, max(fuv.x, fuv.y));
    albedo *= 1.0 - edge * 0.22;
    roughness = clamp(roughness + (0.5 - grain) * 0.14, 0.25, 0.9);
  } else if (matId == 5) {
    // Crisp architectural ceramic block with subtle bevel seam
    vec2 fuv = abs(N.y) > 0.7 ? abs(vLocalPos.xz) : (abs(N.x) > 0.7 ? abs(vLocalPos.yz) : abs(vLocalPos.xy));
    float edge = smoothstep(0.455, 0.495, max(fuv.x, fuv.y));
    albedo *= 1.0 - edge * 0.18;
  } else if (matId == 3) {
    // Architectural travertine / concrete stone
    vec2 tp = abs(N.y) > 0.7 ? vWorldPos.xz : (abs(N.x) > 0.7 ? vWorldPos.zy : vWorldPos.xy);
    float n = fbm(tp * 2.4);
    float speck = noise2(tp * 14.0);
    albedo *= 0.88 + n * 0.16 + (speck - 0.5) * 0.06;
    roughness = clamp(roughness + (0.5 - n) * 0.12, 0.4, 0.95);
  } else if (matId == 4) {
    // Subtle brushed anodized metal / brass micro-streak
    float b = noise2(vec2(vLocalPos.x * 28.0, vLocalPos.y * 6.0 + vLocalPos.z * 28.0));
    albedo *= 0.94 + b * 0.10;
    roughness = clamp(roughness + (b - 0.5) * 0.06, 0.12, 0.6);
  } else if (matId == 6) {
    // Heavy industrial shipping crate with crisp corner borders & diagonal cross brace
    vec2 uv = abs(vLocalPos.xy);
    if (abs(N.x) > 0.7) uv = abs(vLocalPos.yz);
    else if (abs(N.y) > 0.7) uv = abs(vLocalPos.xz);
    float m = max(uv.x, uv.y);
    float border = smoothstep(0.39, 0.41, m);
    float diag = smoothstep(0.055, 0.035, abs(uv.x - uv.y));
    float brace = max(border, diag * (1.0 - smoothstep(0.39, 0.42, m)));
    vec3 steelCol = vec3(0.22, 0.24, 0.27);
    albedo = mix(albedo * (0.9 + noise2(vLocalPos.xz * 10.0) * 0.15), steelCol, brace * 0.85);
    roughness = mix(roughness, 0.34, brace * 0.85);
    metalness = mix(metalness, 0.78, brace * 0.85);
  } else if (matId == 7) {
    // Crisp lacquered domino tile with subtle dark divider groove
    if (abs(N.x) > 0.7) {
      float band = 1.0 - smoothstep(0.025, 0.045, abs(vLocalPos.y));
      albedo = mix(albedo, vec3(0.14, 0.16, 0.20), band * 0.65);
    }
  }

  // Sleep state debug overlay tint (clearly visible desaturated cool-blue glow)
  if (uShowSleep == 1 && sleepMix > 0.5) {
    float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
    albedo = mix(vec3(lum) * vec3(0.62, 0.78, 1.05), albedo, 0.30);
    roughness = max(roughness, 0.72);
  }

  // Convert albedo from sRGB-like authored color to linear space
  vec3 baseLin = pow(max(albedo, vec3(0.0)), vec3(2.2));

  // Direct sun PBR (Cook-Torrance GGX)
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(V + L);
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 1e-4);
  float ndh = max(dot(N, H), 0.0);
  float hdv = max(dot(H, V), 0.0);

  float a = roughness * roughness;
  float a2 = a * a;
  float denom = ndh * ndh * (a2 - 1.0) + 1.0;
  float D = a2 / max(3.14159265 * denom * denom, 1e-6);

  float k = (roughness + 1.0);
  k = (k * k) * 0.125;
  float gV = ndv / (ndv * (1.0 - k) + k);
  float gL = ndl / (ndl * (1.0 - k) + k);
  float G = gV * gL;

  vec3 F0 = mix(vec3(0.04), baseLin, metalness);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - hdv, 5.0);

  vec3 spec = (D * G * F) / max(4.0 * ndv * ndl, 1e-4);
  vec3 kD = (vec3(1.0) - F) * (1.0 - metalness);

  float shadow = sampleShadowPCF(vShadowPos, ndl);
  // Subtle cool-tinted soft shadow fill so shadows stay sculptural & rich
  vec3 direct = (kD * baseLin / 3.14159265 + spec) * uSunColor * ndl * mix(0.18, 1.0, shadow);

  // Secondary cool fill / rim light opposite the sun for crisp silhouette separation
  vec3 rimDir = normalize(vec3(-L.x, 0.45, -L.z));
  float rimNdl = max(dot(N, rimDir), 0.0);
  vec3 rimH = normalize(V + rimDir);
  float rimSpec = pow(max(dot(N, rimH), 0.0), mix(48.0, 6.0, roughness)) * (1.0 - roughness * 0.65);
  vec3 rimLight = (baseLin * (1.0 - metalness) * 0.18 + mix(vec3(0.04), baseLin, metalness) * rimSpec * 0.65)
                * rimNdl * (uMoodSpace == 1 ? vec3(0.45, 0.68, 1.15) : vec3(0.76, 0.86, 1.0));

  // Hemisphere ambient + procedural studio environment reflection
  float hemi = N.y * 0.5 + 0.5;
  vec3 irr = mix(uGroundColor, uSkyColor, hemi);
  vec3 R = reflect(-V, N);
  float reflHemi = R.y * 0.5 + 0.5;
  vec3 envRefl = mix(uGroundColor * 0.75, uSkyColor * 1.15, reflHemi);
  vec3 envF = F0 + (max(vec3(1.0 - roughness), F0) - F0) * pow(1.0 - ndv, 5.0);
  vec3 ambient = kD * baseLin * irr * 0.62 + envRefl * envF * (1.0 - roughness * 0.75) * 0.68;

  // Soft edge contact darkening near floor
  float floorAO = matId == 1 ? 1.0 : clamp(0.78 + vWorldPos.y * 0.35, 0.78, 1.0);
  vec3 color = (ambient * floorAO) + direct + rimLight;

  // Subtle horizon atmospheric fog in studio mode
  if (uMoodSpace == 0) {
    float dist = length(vWorldPos - uCamPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity, 1.55));
    vec3 fogLin = pow(uFogColor, vec3(2.2));
    color = mix(color, fogLin, clamp(fogF, 0.0, 0.92));
  }

  color = acesToneMap(color);
  color = pow(color, vec3(1.0 / 2.2));
  outColor = vec4(color, vColor.a);
}
`;

export const SKY_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vNDC;
void main() {
  vNDC = aPos;
  gl_Position = vec4(aPos, 0.9999, 1.0);
}
`;

export const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNDC;
uniform mat4 uInvVP;
uniform int uMoodSpace;
out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

void main() {
  vec4 pFar = uInvVP * vec4(vNDC, 1.0, 1.0);
  vec3 dir = normalize(pFar.xyz / pFar.w);
  float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

  if (uMoodSpace == 1) {
    // Deep orbital space observatory mood for Zero-G T-Handle
    vec3 bot = vec3(0.038, 0.056, 0.098);
    vec3 mid = vec3(0.068, 0.102, 0.172);
    vec3 top = vec3(0.024, 0.038, 0.075);
    vec3 col = h < 0.5 ? mix(bot, mid, h * 2.0) : mix(mid, top, (h - 0.5) * 2.0);
    // Crisp round anti-aliased starfield (triplanar-free octahedral-like grid)
    vec2 gPos = vec2(atan(dir.z, dir.x) * 42.0, asin(clamp(dir.y, -1.0, 1.0)) * 42.0);
    vec2 cell = floor(gPos);
    vec2 local = fract(gPos) - 0.5;
    float st = hash21(cell);
    if (st > 0.962) {
      vec2 jitter = vec2(hash21(cell + 17.3), hash21(cell + 31.7)) - 0.5;
      float d = length(local - jitter * 0.55);
      float bright = smoothstep(0.11, 0.015, d) * mix(0.35, 0.95, (st - 0.962) / 0.038);
      col += mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.93, 0.82), hash21(cell + 9.1)) * bright;
    }
    // Faint orbital glow halo
    col += vec3(0.09, 0.16, 0.28) * pow(max(0.0, 1.0 - abs(dir.y)), 4.0) * 0.35;
    outColor = vec4(col, 1.0);
    return;
  }

  // Warm daylight architectural studio cyclorama
  vec3 horizon = vec3(0.92, 0.93, 0.95);
  vec3 zenith = vec3(0.76, 0.83, 0.91);
  vec3 ground = vec3(0.84, 0.86, 0.89);
  vec3 col = dir.y >= 0.0
    ? mix(horizon, zenith, pow(clamp(dir.y, 0.0, 1.0), 0.65))
    : mix(horizon, ground, pow(clamp(-dir.y, 0.0, 1.0), 0.5));
  // Gentle warm studio sun halo
  vec3 sunDir = normalize(vec3(0.55, 0.78, 0.42));
  float sunHalo = pow(max(dot(dir, sunDir), 0.0), 16.0);
  col += vec3(1.0, 0.94, 0.82) * sunHalo * 0.14;
  outColor = vec4(col, 1.0);
}
`;

export const GLASS_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uVP;
uniform mat4 uModel;
out vec3 vWorldPos;
out vec3 vNormal;
out vec3 vLocalPos;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  vNormal = normalize(mat3(uModel) * aNormal);
  gl_Position = uVP * wp;
}
`;

export const GLASS_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
in vec3 vLocalPos;
uniform vec3 uCamPos;
uniform vec4 uGlassColor;
uniform int uTargetPattern;
out vec4 outColor;

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.8);
  vec3 sun = normalize(vec3(0.55, 0.78, 0.42));
  vec3 H = normalize(V + sun);
  float spec = pow(max(dot(N, H), 0.0), 96.0);

  vec3 col = uGlassColor.rgb;
  float alpha = clamp(uGlassColor.a + fres * 0.42, 0.08, 0.88);

  if (uTargetPattern == 1 && abs(N.x) > 0.7) {
    // Ballistic target rings printed on the 4cm thin glass wall
    float r = length(vec2(vLocalPos.z * 0.65, vLocalPos.y));
    float ring = smoothstep(0.03, 0.015, abs(fract(r * 1.4) - 0.5));
    float cross = max(
      1.0 - smoothstep(0.012, 0.028, abs(vLocalPos.y)),
      1.0 - smoothstep(0.012, 0.028, abs(vLocalPos.z))
    );
    float edge = smoothstep(0.46, 0.5, max(abs(vLocalPos.z) / 1.0, abs(vLocalPos.y) / 1.0));
    col = mix(col, vec3(0.95, 0.98, 1.0), ring * 0.35 + cross * 0.25 + edge * 0.1);
    alpha += ring * 0.14 + cross * 0.12;
  }

  col += vec3(0.95, 0.98, 1.0) * (fres * 0.38 + spec * 0.95);
  outColor = vec4(col, alpha);
}
`;

export const LINE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aColor;
uniform mat4 uVP;
uniform float uPointSize;
out vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = uVP * vec4(aPos, 1.0);
  gl_PointSize = uPointSize;
}
`;

export const LINE_FS = `#version 300 es
precision highp float;
in vec4 vColor;
uniform int uIsPoint;
out vec4 outColor;
void main() {
  if (uIsPoint == 1) {
    vec2 c = gl_PointCoord - 0.5;
    float d2 = dot(c, c);
    if (d2 > 0.25) discard;
    float edge = smoothstep(0.25, 0.10, d2);
    outColor = vec4(vColor.rgb, vColor.a * edge);
  } else {
    outColor = vColor;
  }
}
`;
