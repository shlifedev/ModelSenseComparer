// Procedural texture generator (100% code, zero external requests).
// Generates:
//  - 2D seamless sand ripples + quartz grain sparkle texture (512x512)
//  - 2D seamless fractured granite/basalt rock texture (512x512)
//  - 2D seamless coastal pebble / scree texture (512x512)
//  - GPU 2D global weather & cyclonic cloud coverage map (1024x512, zero polar seam)
//  - GPU 3D tileable Perlin-Worley cloud shape volume (96x96x96)
//  - GPU 3D tileable Worley cloud erosion volume (32x32x32)

import { BEACH_UP } from './terrain.js';

// Fast deterministic JS PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tileable 2D value noise on integer period `p`
function makePeriodic2D(size, seed) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  return (x, y, p) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % p) + p) % p;
    const y0 = ((yi % p) + p) % p;
    const x1 = (x0 + 1) % p;
    const y1 = (y0 + 1) % p;
    const mask = (v) => v % size;
    const a = grid[mask(y0) * size + mask(x0)];
    const b = grid[mask(y0) * size + mask(x1)];
    const c = grid[mask(y1) * size + mask(x0)];
    const d = grid[mask(y1) * size + mask(x1)];
    return a + ux * (b - a) + uy * (c - a) + ux * uy * (a - b - c + d);
  };
}

// Build RGBA8 texture with height (R), tangent normal XY (G, B), aux/AO/sparkle (A)
function uploadSeamlessTexture(gl, size, height, aux, normalStrength) {
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = (at(x + 1, y) - at(x - 1, y)) * normalStrength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * normalStrength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const nx = -dx * inv;
      const ny = -dy * inv;
      const o = i * 4;
      data[o] = Math.min(255, Math.max(0, Math.round(height[i] * 255)));
      data[o + 1] = Math.min(255, Math.max(0, Math.round((nx * 0.5 + 0.5) * 255)));
      data[o + 2] = Math.min(255, Math.max(0, Math.round((ny * 0.5 + 0.5) * 255)));
      data[o + 3] = Math.min(255, Math.max(0, Math.round(aux[i] * 255)));
    }
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) {
    const maxA = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxA));
  }
  return tex;
}

function createSandRippleTex(gl) {
  const N = 256;
  const p2 = makePeriodic2D(64, 101);
  const rng = mulberry32(202);
  const h = new Float32Array(N * N);
  const sparkle = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const warp = p2(u * 4, v * 4, 4) * 1.45 + p2(u * 8 + 2.3, v * 8 + 1.1, 8) * 0.45;
      // Asymmetric wind-blown sand ripples (gentle windward slope, steeper lee face)
      const phase = (u * 10.0 + v * 2.0 + warp * 0.42) * Math.PI * 2;
      const r1 = Math.sin(phase) * 0.5 + Math.sin(phase * 2.0 - 0.55) * 0.14;
      const phase2 = (u * 21.0 - v * 3.0 + warp * 0.8) * Math.PI * 2;
      const r2 = Math.sin(phase2) * 0.18;
      // Fine individual sand grains
      const grain = (rng() - 0.5) * 0.22 + p2(u * 64, v * 64, 64) * 0.14;
      const val = 0.5 + r1 * 0.30 + r2 * 0.22 + grain * 0.5;
      h[y * N + x] = Math.min(1, Math.max(0, val));
      // Sparse glittering quartz grains
      const sp = rng();
      sparkle[y * N + x] = sp > 0.94 ? (sp - 0.94) / 0.06 : sp * 0.12;
    }
  }
  return uploadSeamlessTexture(gl, N, h, sparkle, 12.0);
}

function createRockDetailTex(gl) {
  const N = 256;
  const p2 = makePeriodic2D(64, 303);
  const h = new Float32Array(N * N);
  const ao = new Float32Array(N * N);
  // Tileable cellular Voronoi cracks for authentic fractured basalt/granite
  const rng = mulberry32(404);
  const cells = 12;
  const pts = [];
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      pts.push([cx + rng() * 0.88 + 0.06, cy + rng() * 0.88 + 0.06]);
    }
  }
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const wx = (p2(u * 8, v * 8, 8) - 0.5) * 0.35;
      const wy = (p2(u * 8 + 4.1, v * 8 + 2.7, 8) - 0.5) * 0.35;
      const gx = ((u * cells + wx) % cells + cells) % cells;
      const gy = ((v * cells + wy) % cells + cells) % cells;
      const ix = Math.floor(gx), iy = Math.floor(gy);
      let d1 = 99, d2 = 99;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (ix + ox + cells) % cells;
          const ny = (iy + oy + cells) % cells;
          const pt = pts[ny * cells + nx];
          let dx = pt[0] - gx;
          let dy = pt[1] - gy;
          if (dx > cells * 0.5) dx -= cells;
          if (dx < -cells * 0.5) dx += cells;
          if (dy > cells * 0.5) dy -= cells;
          if (dy < -cells * 0.5) dy += cells;
          const d = Math.hypot(dx, dy);
          if (d < d1) { d2 = d1; d1 = d; }
          else if (d < d2) { d2 = d; }
        }
      }
      const edge = Math.min(1, (d2 - d1) * 4.5);
      const strata = Math.sin((v * 7.0 + p2(u * 4, v * 4, 4) * 1.4) * Math.PI * 2) * 0.12;
      const micro = p2(u * 16, v * 16, 16) * 0.22 + p2(u * 32, v * 32, 32) * 0.14 + p2(u * 64, v * 64, 64) * 0.08;
      const hv = Math.min(1, Math.max(0, 0.25 + edge * 0.45 + strata + micro * 0.65));
      h[y * N + x] = hv;
      ao[y * N + x] = Math.min(1, 0.28 + edge * 0.72);
    }
  }
  return uploadSeamlessTexture(gl, N, h, ao, 18.0);
}

function createPebbleTex(gl) {
  const N = 256;
  const rng = mulberry32(505);
  const h = new Float32Array(N * N);
  const tint = new Float32Array(N * N);
  const p2 = makePeriodic2D(64, 606);
  const cells = 18;
  const pts = [];
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      pts.push([cx + rng() * 0.8 + 0.1, cy + rng() * 0.8 + 0.1, 0.35 + rng() * 0.65, 0.3 + rng() * 0.65]);
    }
  }
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const gx = u * cells, gy = v * cells;
      const ix = Math.floor(gx), iy = Math.floor(gy);
      let maxDome = 0;
      let tVal = 0.5;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (ix + ox + cells) % cells;
          const ny = (iy + oy + cells) % cells;
          const pt = pts[ny * cells + nx];
          let dx = pt[0] - gx;
          let dy = pt[1] - gy;
          if (dx > cells * 0.5) dx -= cells;
          if (dx < -cells * 0.5) dx += cells;
          if (dy > cells * 0.5) dy -= cells;
          if (dy < -cells * 0.5) dy += cells;
          const r = Math.hypot(dx * 1.15, dy) / (0.48 * Math.sqrt(pt[2]));
          if (r < 1.0) {
            const dome = Math.sqrt(1 - r * r) * pt[2];
            if (dome > maxDome) {
              maxDome = dome;
              tVal = pt[3];
            }
          }
        }
      }
      const grain = p2(u * 48, v * 48, 48) * 0.08;
      h[y * N + x] = Math.min(1, maxDome * 0.9 + grain);
      tint[y * N + x] = tVal;
    }
  }
  return uploadSeamlessTexture(gl, N, h, tint, 15.0);
}

// Compile helper local to texture generation
function compilePass(gl, fsSrc) {
  const vsSrc = `#version 300 es
    out vec2 vUV;
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      vUV = p;
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Procedural texture shader error:', gl.getShaderInfoLog(sh));
    }
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('Procedural texture link error:', gl.getProgramInfoLog(prog));
  }
  return prog;
}

// GPU-generated 1024x512 seamless global cloud & cyclone weather map (sampled via 3D direction!).
function createWeatherMap(gl, quadVAO) {
  const W = 1024, H = 512;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const fs = `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 fragColor;
  uniform vec3 uBeachDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float fbm3(vec3 p, int oct) {
    float v = 0.0, a = 0.5, n = 0.0;
    for (int i = 0; i < 6; i++) {
      if (i >= oct) break;
      v += a * noise3(p);
      n += a;
      p = p * 2.07 + vec3(13.1, 7.7, -5.3);
      a *= 0.5;
    }
    return v / n;
  }

  // Rotate vector p around axis k by angle
  vec3 rotAxis(vec3 p, vec3 k, float ang) {
    float c = cos(ang), s = sin(ang);
    return p * c + cross(k, p) * s + k * dot(k, p) * (1.0 - c);
  }

  void main() {
    float lon = (vUV.x - 0.5) * 6.28318530718;
    float lat = (vUV.y - 0.5) * 3.14159265359;
    float cl = cos(lat);
    vec3 d = vec3(cl * sin(lon), sin(lat), cl * cos(lon));

    // Apply global swirling cyclone vortices (visible from orbit!)
    vec3 sw = d;
    vec3 cyc[6];
    cyc[0] = normalize(vec3(-0.32,  0.54,  0.78));
    cyc[1] = normalize(vec3( 0.45,  0.42,  0.79));
    cyc[2] = normalize(vec3(-0.62, -0.35,  0.70));
    cyc[3] = normalize(vec3( 0.25, -0.56,  0.79));
    cyc[4] = normalize(vec3( 0.78,  0.22, -0.58));
    cyc[5] = normalize(vec3(-0.74,  0.46, -0.49));
    float cycSign[6] = float[6](1.0, 1.0, -1.0, -1.0, 1.0, 1.0);
    float cycBand = 0.0;

    for (int i = 0; i < 6; i++) {
      float angDist = acos(clamp(dot(d, cyc[i]), -1.0, 1.0));
      if (angDist < 0.52) {
        float w = exp(-angDist * angDist * 14.0);
        float twist = cycSign[i] * w * 2.85;
        sw = rotAxis(sw, cyc[i], twist);
        // Spiral arm rain-band boost around eye
        float eye = smoothstep(0.025, 0.08, angDist);
        cycBand += w * eye * 0.42;
      }
    }

    // Domain-warped zonal trade-wind jet streams & fronts
    vec3 warp = vec3(
      fbm3(sw * 3.1 + vec3(1.2, 3.4, 5.6), 4),
      fbm3(sw * 3.1 + vec3(-4.1, 2.3, 1.9), 4),
      fbm3(sw * 3.1 + vec3(2.8, -3.7, -2.2), 4)
    ) - 0.5;
    vec3 p = sw * 4.2 + warp * 1.45;
    // Slight latitudinal banding (ITCZ + mid-latitude storm tracks)
    float band = 0.55 * exp(-pow(abs(lat) / 0.19, 2.0))
               + 0.65 * exp(-pow((abs(lat) - 0.78) / 0.24, 2.0));
    float n = fbm3(p, 6);
    float fine = fbm3(sw * 14.0 + warp * 2.0, 4);

    float cov = smoothstep(0.36, 0.76, n * 0.85 + fine * 0.22 + band * 0.26 + cycBand - 0.12);

    // Sculpt dramatic broken cumulus clouds around the local showcase region (beach/mountains/canyon)
    float localAng = acos(clamp(dot(d, uBeachDir), -1.0, 1.0));
    float localMask = 1.0 - smoothstep(0.015, 0.075, localAng);
    float localPuffs = smoothstep(0.34, 0.68, fbm3(d * 88.0 + vec3(3.1, -1.7, 5.2), 4));
    // Clear enough right over the sunset horizon so molten sunset hits the beach cleanly,
    // yet rich billowing cumulus overhead & casting shadows over the alpine peaks!
    cov = mix(cov, 0.22 + localPuffs * 0.66, localMask * 0.78);

    // G: cloud type (0=high wispy stratus, 1=towering cumulus)
    float cType = clamp(fbm3(sw * 6.5 + vec3(9.2, 4.1, -3.7), 3) * 1.15 + cycBand * 0.6, 0.0, 1.0);
    cType = mix(cType, 0.82, localMask * 0.7);
    // B: moisture / density
    float dens = clamp(smoothstep(0.25, 0.9, n + cycBand * 0.75 + localPuffs * localMask * 0.25), 0.0, 1.0);
    // A: height anvil factor
    float anvil = clamp(0.45 + cType * 0.55, 0.0, 1.0);

    fragColor = vec4(cov, cType, dens, anvil);
  }`;

  const prog = compilePass(gl, fs);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.viewport(0, 0, W, H);
  gl.useProgram(prog);
  gl.uniform3fv(gl.getUniformLocation(prog, 'uBeachDir'), new Float32Array(BEACH_UP));
  gl.bindVertexArray(quadVAO);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.deleteFramebuffer(fbo);
  gl.deleteProgram(prog);
  return tex;
}

// GPU-generated tileable 3D Perlin-Worley base shape texture (96x96x96)
function createCloud3DBase(gl, quadVAO) {
  const S = 96;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, S, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);

  const fs = `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 fragColor;
  uniform float uSlice;

  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float tileValue(vec3 uvw, float freq) {
    vec3 p = uvw * freq;
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float r = 0.0;
    for (int z = 0; z <= 1; z++)
      for (int y = 0; y <= 1; y++)
        for (int x = 0; x <= 1; x++) {
          vec3 c = mod(i + vec3(x, y, z), freq);
          float h = hash31(c);
          float wx = x == 0 ? 1.0 - f.x : f.x;
          float wy = y == 0 ? 1.0 - f.y : f.y;
          float wz = z == 0 ? 1.0 - f.z : f.z;
          r += h * wx * wy * wz;
        }
    return r;
  }
  float tileWorley(vec3 uvw, float freq) {
    vec3 p = uvw * freq;
    vec3 i = floor(p);
    vec3 f = fract(p);
    float minD = 9.0;
    for (int z = -1; z <= 1; z++)
      for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++) {
          vec3 o = vec3(x, y, z);
          vec3 c = mod(i + o, freq);
          vec3 pt = o + hash33(c) * 0.85 + 0.075 - f;
          minD = min(minD, dot(pt, pt));
        }
    return 1.0 - clamp(sqrt(minD), 0.0, 1.0);
  }
  void main() {
    vec3 uvw = vec3(vUV, uSlice);
    float perlin =
      tileValue(uvw, 4.0) * 0.50 +
      tileValue(uvw, 8.0) * 0.25 +
      tileValue(uvw, 16.0) * 0.15 +
      tileValue(uvw, 32.0) * 0.10;
    float w1 = tileWorley(uvw, 4.0);
    float w2 = tileWorley(uvw, 8.0);
    float w3 = tileWorley(uvw, 16.0);
    float worleyFbm = w1 * 0.625 + w2 * 0.25 + w3 * 0.125;
    // Remap Perlin using Worley-fBm for puffy cauliflower cumulus lobes
    float pw = clamp((perlin - (1.0 - worleyFbm) * 0.65) / max(0.01, 1.0 - (1.0 - worleyFbm) * 0.65), 0.0, 1.0);
    pw = mix(perlin, pw, 0.72);
    fragColor = vec4(pw, w1, w2, w3);
  }`;

  const prog = compilePass(gl, fs);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.viewport(0, 0, S, S);
  gl.useProgram(prog);
  const uSlice = gl.getUniformLocation(prog, 'uSlice');
  gl.bindVertexArray(quadVAO);
  for (let z = 0; z < S; z++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, z);
    gl.uniform1f(uSlice, (z + 0.5) / S);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.generateMipmap(gl.TEXTURE_3D);
  gl.deleteFramebuffer(fbo);
  gl.deleteProgram(prog);
  return tex;
}

// GPU-generated tileable 3D high-frequency Worley erosion noise (32x32x32)
function createCloud3DDetail(gl, quadVAO) {
  const S = 32;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, S, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);

  const fs = `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 fragColor;
  uniform float uSlice;
  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  float tileWorley(vec3 uvw, float freq) {
    vec3 p = uvw * freq;
    vec3 i = floor(p);
    vec3 f = fract(p);
    float minD = 9.0;
    for (int z = -1; z <= 1; z++)
      for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++) {
          vec3 o = vec3(x, y, z);
          vec3 c = mod(i + o, freq);
          vec3 pt = o + hash33(c) * 0.85 + 0.075 - f;
          minD = min(minD, dot(pt, pt));
        }
    return 1.0 - clamp(sqrt(minD), 0.0, 1.0);
  }
  void main() {
    vec3 uvw = vec3(vUV, uSlice);
    float w1 = tileWorley(uvw, 4.0);
    float w2 = tileWorley(uvw, 8.0);
    float w3 = tileWorley(uvw, 16.0);
    fragColor = vec4(w1, w2, w3, 1.0);
  }`;

  const prog = compilePass(gl, fs);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.viewport(0, 0, S, S);
  gl.useProgram(prog);
  const uSlice = gl.getUniformLocation(prog, 'uSlice');
  gl.bindVertexArray(quadVAO);
  for (let z = 0; z < S; z++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, z);
    gl.uniform1f(uSlice, (z + 0.5) / S);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.generateMipmap(gl.TEXTURE_3D);
  gl.deleteFramebuffer(fbo);
  gl.deleteProgram(prog);
  return tex;
}

export function generateProceduralTextures(gl, quadVAO) {
  return {
    sandRipple: createSandRippleTex(gl),
    rockDetail: createRockDetailTex(gl),
    pebble: createPebbleTex(gl),
    weatherMap: createWeatherMap(gl, quadVAO),
    cloudBase3D: createCloud3DBase(gl, quadVAO),
    cloudDetail3D: createCloud3DDetail(gl, quadVAO),
  };
}
