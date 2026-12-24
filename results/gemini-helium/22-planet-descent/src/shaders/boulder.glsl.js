import { ATMO_GLSL_COMMON } from '../atmosphere.js';
import { SHARED_GLSL } from './common.glsl.js';

export const BOULDER_VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;

// Per-instance attributes (RTE camera-relative, exact Float64 computed on CPU!)
layout(location = 2) in vec3 iPosRelCam;
layout(location = 3) in vec4 iScaleYaw;     // xyz = non-uniform scale, w = yaw radians
layout(location = 4) in vec3 iPosRelAnchor; // anchored to 4096 m grid
layout(location = 5) in vec4 iColorSeed;    // rgb tint, w = fade alpha

uniform mat4 uViewProj;
uniform float uFarPlane;
uniform int uUseRevZ;
uniform vec3 uLocalEast;
uniform vec3 uLocalUp;
uniform vec3 uLocalNorth;

out vec3 vPosRelCam;
out vec3 vPosRelAnchor;
out vec3 vNormal;
out vec3 vTint;
out float vFade;
out float vLogDepthZ;

${SHARED_GLSL}

void main() {
  float yaw = iScaleYaw.w;
  float cy = cos(yaw), sy = sin(yaw);
  vec3 sp = aPos * iScaleYaw.xyz;
  // Rotate around local vertical up axis, then transform from ENU tangent space into planet world space!
  vec3 lp = vec3(sp.x * cy - sp.z * sy, sp.y, sp.x * sy + sp.z * cy);
  vec3 rp = uLocalEast * lp.x + uLocalUp * lp.y + uLocalNorth * lp.z;

  vec3 sn = aNormal / max(vec3(0.05), iScaleYaw.xyz);
  vec3 ln = vec3(sn.x * cy - sn.z * sy, sn.y, sn.x * sy + sn.z * cy);
  vec3 rn = normalize(uLocalEast * ln.x + uLocalUp * ln.y + uLocalNorth * ln.z);

  vPosRelCam = iPosRelCam + rp;
  vPosRelAnchor = iPosRelAnchor + rp;
  vNormal = rn;
  vTint = iColorSeed.rgb;
  vFade = iColorSeed.w;

  vec4 clip = uViewProj * vec4(vPosRelCam, 1.0);
  vLogDepthZ = clip.w;
#if USE_LOG_DEPTH
  if (clip.w > 0.0) {
    float z01 = calcLogDepth(clip.w, uFarPlane);
    clip.z = (z01 * 2.0 - 1.0) * clip.w;
  }
#endif
  gl_Position = clip;
}
`;

export const BOULDER_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;

in vec3 vPosRelCam;
in vec3 vPosRelAnchor;
in vec3 vNormal;
in vec3 vTint;
in float vFade;
in float vLogDepthZ;

uniform sampler2D uRockTex;
uniform sampler2D uSandTex;
uniform sampler2D uWeatherMap;
uniform sampler3D uCloudBase3D;
uniform sampler2D uTransLUT;
uniform sampler2D uMsLUT;
uniform vec3 uCamUp;
uniform float uCamAltKm;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uFarPlane;
uniform int uUseRevZ;
uniform int uDebugMode;

out vec4 fragColor;

${ATMO_GLSL_COMMON}
${SHARED_GLSL}

void main() {
#if USE_LOG_DEPTH
  if (vLogDepthZ > 0.0) {
    gl_FragDepth = calcLogDepth(vLogDepthZ, uFarPlane);
  } else {
    gl_FragDepth = 0.0;
  }
#endif
  if (uDebugMode == 3 || uDebugMode == 4) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  float d = length(vPosRelCam);
  if (uDebugMode == 2) {
    float logD = clamp((log2(max(0.2, d)) - log2(0.2)) / (log2(50000000.0) - log2(0.2)), 0.0, 1.0);
    fragColor = vec4(vec3(1.0 - logD), 1.0);
    return;
  }
  if (uDebugMode == 1) {
    fragColor = vec4(0.95, 0.25, 0.72, 1.0);
    return;
  }

  vec3 n0 = normalize(vNormal);
  vec3 w = pow(abs(n0), vec3(4.0));
  w /= max(1e-5, w.x + w.y + w.z);
  vec4 rx = texture(uRockTex, vPosRelAnchor.yz * 0.75);
  vec4 ry = texture(uRockTex, vPosRelAnchor.xz * 0.75);
  vec4 rz = texture(uRockTex, vPosRelAnchor.xy * 0.75);
  float rh = rx.r * w.x + ry.r * w.y + rz.r * w.z;
  float rao = rx.a * w.x + ry.a * w.y + rz.a * w.z;
  vec2 nxy = ((rx.gb * w.x + ry.gb * w.y + rz.gb * w.z) * 2.0 - 1.0) * 0.7;
  vec3 N = normalize(n0 + vec3(nxy.x, 0.0, nxy.y));

  // Dusting of warm sand collecting on upward-facing boulder ledges
  float topDust = smoothstep(0.55, 0.92, dot(n0, uCamUp));
  vec3 alb = mix(vTint * (0.65 + 0.55 * rh), vec3(0.58, 0.45, 0.28), topDust * 0.42);

  float muSun = dot(uCamUp, uSunDir);
  vec3 sunTrans = sampleTransmittanceShadowed(uTransLUT, R_EARTH + max(0.0, uCamAltKm), muSun);
  float cloudSh = computeCloudShadow(uCamUp, max(0.0, uCamAltKm * 1000.0), uSunDir, uWeatherMap, uCloudBase3D, vPosRelAnchor, uTime, true);

  vec3 V = normalize(-vPosRelCam);
  float NdotL = max(0.0, dot(N, uSunDir));
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(0.0, dot(N, H)), 24.0) * 0.06 * NdotL;

  vec3 msAmb = sampleMultiScatter(uMsLUT, max(0.0, uCamAltKm), muSun);
  vec3 amb = SUN_ILLUM * (msAmb * 0.52 + vec3(0.024, 0.032, 0.052) * smoothstep(-0.15, 0.25, muSun)) * alb * rao * (0.35 + 0.65 * (0.5 + 0.5 * dot(N, uCamUp)));
  vec3 lit = SUN_ILLUM * sunTrans * cloudSh * (NdotL * alb / PI_A + vec3(spec)) + amb;

  fragColor = vec4(max(vec3(0.0), lit), 1.0);
}
`;
