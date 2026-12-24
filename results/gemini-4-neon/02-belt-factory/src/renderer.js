// High-performance WebGL2 Instanced Sprite Renderer (+ automatic Canvas2D fallback)
// + 2D overlay canvas for ghosts, blueprint preview, wires, selection box, and minimap.

import {
  WORK_SCALE, DX, DY, RECIPES, BUILDINGS, getFootprint,
  CURVE_LEFT, CURVE_RIGHT,
  ENT_BELT, ENT_FAST_BELT, ENT_UG_IN, ENT_UG_OUT, ENT_FAST_UG_IN, ENT_FAST_UG_OUT,
  ENT_SPLITTER, ENT_FAST_SPLITTER, ENT_INSERTER, ENT_FAST_INSERTER,
  ENT_CHEST, ENT_MINER, ENT_FURNACE, ENT_ASSEMBLER, ENT_GENERATOR, ENT_TURBINE,
  ENT_POLE, ENT_SUBSTATION, ENT_LAB, ENT_SILO, ENT_LANDING_POD,
  STATUS_WORKING, STATUS_NO_POWER, STATUS_LOW_POWER, STATUS_NO_INPUT,
  STATUS_OUTPUT_FULL, STATUS_NO_RECIPE, STATUS_NO_FUEL, STATUS_NO_ORE,
  ROCKET_PARTS_REQUIRED,
} from './constants.js';

const MAX_INSTANCES = 120000;
const FLOATS_PER_INST = 13; // cx, cy, w, h, rot, u0, v0, u1, v1, r, g, b, a

const VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec4 a_rect;   // cx, cy, w, h
layout(location = 2) in float a_rot;
layout(location = 3) in vec4 a_uv;     // u0, v0, u1, v1
layout(location = 4) in vec4 a_color;  // r, g, b, a

uniform vec2 u_cam;
uniform vec2 u_scale; // (2*zoom/viewW, 2*zoom/viewH)

out vec2 v_uv;
out vec4 v_color;

void main() {
  vec2 p = a_corner * a_rect.zw;
  float c = cos(a_rot);
  float s = sin(a_rot);
  vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  vec2 world = a_rect.xy + rp;
  vec2 delta = world - u_cam;
  gl_Position = vec4(delta.x * u_scale.x, -delta.y * u_scale.y, 0.0, 1.0);
  vec2 t = a_corner + 0.5;
  v_uv = mix(a_uv.xy, a_uv.zw, t);
  v_color = a_color;
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
in vec2 v_uv;
in vec4 v_color;
out vec4 outColor;

void main() {
  vec4 tex = texture(u_tex, v_uv);
  outColor = tex * v_color;
  if (outColor.a < 0.01) discard;
}
`;

export class FactoryRenderer {
  constructor(glCanvas, overlayCanvas, minimapCanvas, atlas) {
    this.glCanvas = glCanvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.atlas = atlas;
    this.sprites = atlas.sprites;

    // Camera state
    this.camX = 96;
    this.camY = 96;
    this.zoom = 44; // CSS pixels per tile
    this.viewW = 1280;
    this.viewH = 720;
    this.dpr = window.devicePixelRatio || 1;

    // Overlay toggles
    this.bottleneckMode = false;
    this.showPowerGrid = false;

    // Instance buffer
    this.instData = new Float32Array(MAX_INSTANCES * FLOATS_PER_INST);
    this.instCount = 0;

    // WebGL2 initialization (with Canvas2D fallback if unavailable)
    this.gl = null;
    this.fallback2d = null;
    this._initWebGL();

    // Minimap static terrain cache
    this._minimapBase = null;
    this._minimapTick = -1;
  }

  _initWebGL() {
    const gl = this.glCanvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      this.fallback2d = this.glCanvas.getContext('2d');
      return;
    }
    this.gl = gl;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(prog));
      this.gl = null;
      this.fallback2d = this.glCanvas.getContext('2d');
      return;
    }
    this.prog = prog;
    this.uCam = gl.getUniformLocation(prog, 'u_cam');
    this.uScale = gl.getUniformLocation(prog, 'u_scale');
    this.uTex = gl.getUniformLocation(prog, 'u_tex');

    // VAO with static unit quad + dynamic instance buffer
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    const quadVerts = new Float32Array([
      -0.5, -0.5,
       0.5, -0.5,
      -0.5,  0.5,
       0.5,  0.5,
    ]);
    const qbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qbo);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.ibo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ARRAY_BUFFER, this.instData.byteLength, gl.DYNAMIC_DRAW);

    const stride = FLOATS_PER_INST * 4;
    // loc 1: rect (4 floats)
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);
    // loc 2: rot (1 float)
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 16);
    gl.vertexAttribDivisor(2, 1);
    // loc 3: uv (4 floats)
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 20);
    gl.vertexAttribDivisor(3, 1);
    // loc 4: color (4 floats)
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, stride, 36);
    gl.vertexAttribDivisor(4, 1);

    gl.bindVertexArray(null);

    // Upload procedural sprite atlas texture
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  resize(width, height) {
    this.viewW = Math.max(1, width);
    this.viewH = Math.max(1, height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.floor(this.viewW * this.dpr);
    const ph = Math.floor(this.viewH * this.dpr);
    if (this.glCanvas.width !== pw || this.glCanvas.height !== ph) {
      this.glCanvas.width = pw;
      this.glCanvas.height = ph;
    }
    if (this.overlayCanvas.width !== pw || this.overlayCanvas.height !== ph) {
      this.overlayCanvas.width = pw;
      this.overlayCanvas.height = ph;
    }
    if (this.gl) {
      this.gl.viewport(0, 0, pw, ph);
    }
  }

  screenToWorld(sx, sy) {
    return {
      x: this.camX + (sx - this.viewW * 0.5) / this.zoom,
      y: this.camY + (sy - this.viewH * 0.5) / this.zoom,
    };
  }

  worldToScreen(wx, wy) {
    return {
      x: (wx - this.camX) * this.zoom + this.viewW * 0.5,
      y: (wy - this.camY) * this.zoom + this.viewH * 0.5,
    };
  }

  _push(sp, cx, cy, w, h, rot = 0, r = 1, g = 1, b = 1, a = 1) {
    if (this.instCount >= MAX_INSTANCES || !sp) return;
    const o = this.instCount * FLOATS_PER_INST;
    const d = this.instData;
    d[o] = cx;
    d[o + 1] = cy;
    d[o + 2] = w;
    d[o + 3] = h;
    d[o + 4] = rot;
    d[o + 5] = sp.u0;
    d[o + 6] = sp.v0;
    d[o + 7] = sp.u1;
    d[o + 8] = sp.v1;
    d[o + 9] = r;
    d[o + 10] = g;
    d[o + 11] = b;
    d[o + 12] = a;
    this.instCount++;
  }

  render(world, editorState) {
    this.instCount = 0;

    // Subtle camera rumble during rocket liftoff!
    let shakeX = 0;
    let shakeY = 0;
    if (world.launchAnimTick > 140) {
      const intensity = Math.min(1, (world.launchAnimTick - 140) / 140) * 0.16;
      shakeX = (Math.sin(world.tick * 1.9) * intensity);
      shakeY = (Math.cos(world.tick * 2.3) * intensity);
    }
    const camX = this.camX + shakeX;
    const camY = this.camY + shakeY;

    const halfW = (this.viewW * 0.5) / this.zoom + 2;
    const halfH = (this.viewH * 0.5) / this.zoom + 2;
    const minX = Math.max(0, Math.floor(camX - halfW));
    const maxX = Math.min(world.w - 1, Math.ceil(camX + halfW));
    const minY = Math.max(0, Math.floor(camY - halfH));
    const maxY = Math.min(world.h - 1, Math.ceil(camY + halfH));

    const sp = this.sprites;
    const white = sp.white;
    const dim = this.bottleneckMode ? 0.58 : 1.0;

    // 1. Ground & Ore Tiles
    const showGridTiles = this.zoom >= 10;
    if (showGridTiles) {
      const groundSp = [sp.ground_0, sp.ground_1, sp.ground_2, sp.ground_3];
      const oreSp = [null, sp.ore_1, sp.ore_2, sp.ore_3, sp.ore_4];
      for (let ty = minY; ty <= maxY; ty++) {
        const row = ty * world.w;
        for (let tx = minX; tx <= maxX; tx++) {
          const idx = row + tx;
          this._push(groundSp[world.groundVar[idx]], tx + 0.5, ty + 0.5, 1.0, 1.0, 0, dim, dim, dim, 1);
          const ore = world.ore[idx];
          if (ore !== 0) {
            this._push(oreSp[ore], tx + 0.5, ty + 0.5, 1.0, 1.0, 0, dim, dim, dim, 1);
          }
        }
      }
    } else {
      // Far zoom-out optimization: single ground backdrop + ore tiles only!
      this._push(white, world.w * 0.5, world.h * 0.5, world.w, world.h, 0, 0.16 * dim, 0.18 * dim, 0.20 * dim, 1);
      const oreColors = [null, [0.42, 0.58, 0.72], [0.85, 0.45, 0.22], [0.16, 0.18, 0.22], [0.70, 0.64, 0.51]];
      for (let ty = minY; ty <= maxY; ty++) {
        const row = ty * world.w;
        for (let tx = minX; tx <= maxX; tx++) {
          const ore = world.ore[row + tx];
          if (ore !== 0) {
            const c = oreColors[ore];
            this._push(white, tx + 0.5, ty + 0.5, 1.0, 1.0, 0, c[0] * dim, c[1] * dim, c[2] * dim, 1);
          }
        }
      }
    }

    // Power Grid coverage tint (when placing poles, holding pole, or bottleneck/power overlay active)
    const placingPole = editorState && editorState.tool && BUILDINGS[editorState.tool]?.isPole;
    if (this.showPowerGrid || placingPole || this.bottleneckMode) {
      for (let i = 0; i < world.poles.length; i++) {
        const p = world.poles[i];
        const rad = BUILDINGS[p.type].supplyRadius;
        const sizeW = p.w + rad * 2;
        const sizeH = p.h + rad * 2;
        const pcx = p.x + p.w * 0.5;
        const pcy = p.y + p.h * 0.5;
        if (pcx + sizeW * 0.5 < minX || pcx - sizeW * 0.5 > maxX || pcy + sizeH * 0.5 < minY || pcy - sizeH * 0.5 > maxY) continue;
        const net = p.netId !== -1 ? world.powerNets[p.netId] : null;
        const low = net && net.demandKW > 0 && net.satisfaction < 0.95;
        if (low) {
          this._push(white, pcx, pcy, sizeW, sizeH, 0, 1.0, 0.75, 0.15, 0.18);
        } else if (this.showPowerGrid || placingPole) {
          this._push(white, pcx, pcy, sizeW, sizeH, 0, 0.22, 0.62, 1.0, 0.12);
        }
      }
    }

    // 2. Belts, Undergrounds, Splitters
    const f1 = (world.tick >> 2) & 3;
    const f2 = (world.tick >> 1) & 3;
    const HALF_PI = Math.PI * 0.5;

    const ents = world.entityList;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.x + e.w < minX || e.x > maxX + 1 || e.y + e.h < minY || e.y > maxY + 1) continue;
      const def = BUILDINGS[e.type];
      if (!def.isBelt && !def.isSplitter) continue;

      const isFast = def.speed > 8;
      const prefix = isFast ? 'belt2' : 'belt1';
      const animF = isFast ? f2 : f1;
      const rot = e.dir * HALF_PI;

      if (def.isSplitter) {
        this._push(sp[`${prefix}_splitter`], e.x + e.w * 0.5, e.y + e.h * 0.5, 2.0, 1.0, rot, dim, dim, dim, 1);
      } else if (def.isUG) {
        const k = def.ugDir === 'in' ? `${prefix}_ug_in` : `${prefix}_ug_out`;
        this._push(sp[k], e.x + 0.5, e.y + 0.5, 1.0, 1.0, rot, dim, dim, dim, 1);
      } else {
        const curve = world.tileCurve[world.idx(e.x, e.y)];
        let sprName;
        if (curve === CURVE_LEFT) sprName = `${prefix}_curveL_${animF}`;
        else if (curve === CURVE_RIGHT) sprName = `${prefix}_curveR_${animF}`;
        else sprName = `${prefix}_straight_${animF}`;
        this._push(sp[sprName], e.x + 0.5, e.y + 0.5, 1.0, 1.0, rot, dim, dim, dim, 1);
      }

      // Bottleneck highlight on stalled belts!
      if (this.bottleneckMode && def.isBelt) {
        const tidx = world.idx(e.x, e.y);
        const l0 = world.tileLine0[tidx];
        const l1 = world.tileLine1[tidx];
        const stalled = (l0 !== -1 && world.lines[l0].stalled) || (l1 !== -1 && world.lines[l1].stalled);
        if (stalled) {
          const pulse = 0.35 + 0.2 * Math.sin(world.tick * 0.15);
          this._push(white, e.x + 0.5, e.y + 0.5, 0.96, 0.96, 0, 1.0, 0.22, 0.12, pulse);
        }
      }
    }

    // 3. Belt Items — O(items + segments) sequential scan per TransportLine!
    const itemSize = 0.36;
    const itemSprites = [null];
    for (let id = 1; id <= 17; id++) itemSprites.push(sp[`item_${id}`]);

    const lines = world.lines;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const count = line.count;
      if (count === 0) continue;
      const segs = line.segs;
      let sIdx = segs.length - 1;
      const head = line.head;
      const mask = line.mask;
      const posArr = line.pos;
      const typeArr = line.type;

      for (let i = 0; i < count; i++) {
        const pi = (head + i) & mask;
        const p = posArr[pi];
        while (sIdx > 0 && p < segs[sIdx].startPos) sIdx--;
        const seg = segs[sIdx];
        if (seg.hidden) continue;

        const t = (p - seg.startPos) / seg.len;
        let wx, wy;
        if (seg.isCurve) {
          const ang = seg.a0 + seg.da * t;
          wx = seg.cx + seg.r * Math.cos(ang);
          wy = seg.cy + seg.r * Math.sin(ang);
        } else {
          wx = seg.x0 + seg.dx * t;
          wy = seg.y0 + seg.dy * t;
        }

        if (wx < minX - 0.5 || wx > maxX + 1.5 || wy < minY - 0.5 || wy > maxY + 1.5) continue;
        this._push(itemSprites[typeArr[pi]], wx, wy, itemSize, itemSize, 0, 1, 1, 1, 1);
      }
    }

    // 4. Machines, Chests, Poles, Rocket Silo
    const pulseAnim = 0.65 + 0.35 * Math.sin(world.tick * 0.14);
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.x + e.w < minX || e.x > maxX + 1 || e.y + e.h < minY || e.y > maxY + 1) continue;
      const def = BUILDINGS[e.type];
      if (def.isBelt || def.isSplitter || def.isInserter) continue;

      const cx = e.x + e.w * 0.5;
      const cy = e.y + e.h * 0.5;
      const rot = def.rotatable ? e.dir * HALF_PI : 0;
      const tint = this.bottleneckMode ? 0.85 : 1.0;

      this._push(sp[e.type], cx, cy, e.w, e.h, rot, tint, tint, tint, 1);

      // Animated working details
      const active = e.status === STATUS_WORKING || e.status === STATUS_LOW_POWER;
      if (e.type === ENT_MINER) {
        const spin = active ? (world.tick * 0.18 + e.id) : e.id;
        this._push(sp.miner_drill, cx, cy, 0.95, 0.95, spin, tint, tint, tint, 1);
      } else if (e.type === ENT_FURNACE) {
        if (active) {
          this._push(sp.furnace_glow, cx, cy + 0.22, 1.45, 0.95, 0, 1, 0.85, 0.55, 0.72 * pulseAnim);
        }
        if (e.recipeId >= 0) {
          const outItem = RECIPES[e.recipeId].outputs[0][0];
          this._push(itemSprites[outItem], cx, cy - 0.18, 0.62, 0.62, 0, 1, 1, 1, 0.92);
        }
      } else if (e.type === ENT_ASSEMBLER) {
        const spin = active ? (world.tick * 0.12 + e.id) : 0;
        this._push(sp.gear_spin, cx - 0.42, cy - 0.32, 0.72, 0.72, spin, 0.9, 0.95, 1, 0.85);
        this._push(sp.gear_spin, cx + 0.42, cy + 0.32, 0.62, 0.62, -spin * 1.2, 0.9, 0.95, 1, 0.85);
        if (e.recipeId >= 0) {
          const outItem = RECIPES[e.recipeId].outputs[0][0];
          // Crisp badge backdrop + output item icon
          this._push(sp.glow, cx, cy, 1.35, 1.35, 0, 0.08, 0.12, 0.18, 0.75);
          this._push(itemSprites[outItem], cx, cy, 0.95, 0.95, 0, 1, 1, 1, 1);
        }
      } else if (e.type === ENT_GENERATOR || e.type === ENT_TURBINE) {
        if (active) {
          this._push(sp.glow, cx, cy, e.w * 0.9, e.h * 0.9, 0, 1.0, 0.65, 0.25, 0.25 * pulseAnim);
        }
      } else if (e.type === ENT_LAB) {
        if (active) {
          this._push(sp.glow, cx, cy, 2.3, 2.3, 0, 0.35, 0.88, 1.0, 0.48 * pulseAnim);
        }
      } else if (e.type === ENT_SILO) {
        // Draw rocket emerging from the silo pit based on rocketParts (0..50) or launch animation!
        const isLaunching = world.launchAnimTick > 0 && world.launchSiloId === e.id;
        if (isLaunching) {
          const elapsed = 360 - world.launchAnimTick; // 0 -> 360
          const lift = elapsed > 60 ? Math.pow((elapsed - 60) / 36, 2.1) : 0;
          const ry = cy - 0.5 - lift;
          // Engine flame & smoke
          const flameH = 1.6 + Math.sin(world.tick * 0.9) * 0.45;
          this._push(sp.glow, cx, ry + 1.8, 3.8, 3.8, 0, 1.0, 0.65, 0.2, 0.85);
          this._push(sp.glow, cx, ry + 2.2, 2.2, flameH * 1.4, 0, 1.0, 0.92, 0.65, 0.95);
          // Smoke clouds billowing from silo pad
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + world.tick * 0.03;
            const spread = 0.6 + ((elapsed + k * 25) % 90) * 0.04;
            const alpha = Math.max(0, 0.65 - spread * 0.14);
            this._push(sp.glow, cx + Math.cos(ang) * spread, cy + Math.sin(ang) * spread * 0.7, 2.4, 2.4, 0, 0.85, 0.88, 0.92, alpha);
          }
          this._push(sp.rocket, cx, ry, 2.2, 3.3, 0, 1, 1, 1, 1);
        } else if (e.rocketParts > 0) {
          const frac = e.rocketParts / ROCKET_PARTS_REQUIRED;
          const scale = 0.45 + 0.55 * frac;
          this._push(sp.rocket, cx, cy - 0.1 - frac * 0.4, 2.0 * scale, 3.0 * scale, 0, 1, 1, 1, 0.6 + 0.4 * frac);
        }
      }

      // Status indicators & Bottleneck Overlay highlights on every machine
      if (def.isMachine && e.type !== ENT_LANDING_POD) {
        const st = e.status;
        if (this.bottleneckMode) {
          let r = 0.2, g = 0.85, b = 0.45, a = 0.25;
          if (st === STATUS_NO_INPUT || st === STATUS_NO_FUEL) { r = 1.0; g = 0.22; b = 0.22; a = 0.55; }
          else if (st === STATUS_OUTPUT_FULL) { r = 0.88; g = 0.30; b = 1.0; a = 0.55; }
          else if (st === STATUS_NO_POWER || st === STATUS_LOW_POWER) { r = 1.0; g = 0.78; b = 0.15; a = 0.58; }
          else if (st === STATUS_NO_RECIPE) { r = 0.30; g = 0.68; b = 1.0; a = 0.45; }
          else if (st === STATUS_NO_ORE) { r = 0.6; g = 0.6; b = 0.65; a = 0.45; }
          this._push(white, cx, cy, e.w - 0.08, e.h - 0.08, 0, r, g, b, a);
          this._push(sp.ring, cx, cy, e.w, e.h, 0, r, g, b, Math.min(1, a + 0.35));
        }

        // Corner status indicator light (always visible when zoomed in enough)
        if (this.zoom >= 14) {
          let lr = 0.22, lg = 0.88, lb = 0.52;
          if (st === STATUS_NO_POWER || st === STATUS_NO_INPUT || st === STATUS_NO_FUEL) { lr = 1.0; lg = 0.28; lb = 0.32; }
          else if (st === STATUS_LOW_POWER) { lr = 1.0; lg = 0.76; lb = 0.22; }
          else if (st === STATUS_OUTPUT_FULL) { lr = 0.85; lg = 0.40; lb = 1.0; }
          else if (st === STATUS_NO_RECIPE) { lr = 0.32; lg = 0.66; lb = 1.0; }
          else if (st === STATUS_NO_ORE) { lr = 0.6; lg = 0.64; lb = 0.7; }
          this._push(sp.glow, e.x + e.w - 0.28, e.y + 0.28, 0.42, 0.42, 0, lr, lg, lb, 0.95);
        }

        // Floating problem glyph on stopped machines
        if (st !== STATUS_WORKING && (this.zoom >= 18 || this.bottleneckMode)) {
          const blink = 0.72 + 0.28 * Math.sin(world.tick * 0.16);
          let icon = null;
          if (st === STATUS_NO_POWER || st === STATUS_LOW_POWER) icon = sp.status_power;
          else if (st === STATUS_NO_INPUT) icon = sp.status_input;
          else if (st === STATUS_OUTPUT_FULL) icon = sp.status_output;
          else if (st === STATUS_NO_RECIPE) icon = sp.status_question;
          else if (st === STATUS_NO_FUEL) icon = sp.status_fuel;
          if (icon) {
            const s = Math.min(0.88, Math.max(0.58, e.w * 0.35));
            this._push(icon, cx, cy - e.h * 0.15, s, s, 0, 1, 1, 1, blink);
          }
        }
      }
    }

    // 5. Inserters (Base + Swinging Arm + Carried Item!)
    const inserters = world.inserters;
    for (let i = 0; i < inserters.length; i++) {
      const ins = inserters[i];
      if (ins.x < minX - 1 || ins.x > maxX + 1 || ins.y < minY - 1 || ins.y > maxY + 1) continue;
      const def = BUILDINGS[ins.type];
      const prefix = ins.type === ENT_FAST_INSERTER ? 'ins2' : 'ins1';
      const cx = ins.x + 0.5;
      const cy = ins.y + 0.5;

      this._push(sp[`${prefix}_base`], cx, cy, 0.9, 0.9, 0, dim, dim, dim, 1);

      // Compute smooth swing angle from pickup side (dir + 2) to drop side (dir)
      const halfSwing = (def.swingTicks >> 1) * WORK_SCALE;
      const frac = halfSwing > 0 ? (ins.armProgress / halfSwing) : 0;
      const pickupAngle = ((ins.dir + 2) & 3) * HALF_PI;
      const armRot = pickupAngle + frac * Math.PI;

      // Arm quad pivot offset: arm sprite extends from center (0, 0) toward -Y by ~0.55 tiles
      const ax = cx + Math.sin(armRot) * 0.35;
      const ay = cy - Math.cos(armRot) * 0.35;
      this._push(sp[`${prefix}_arm`], ax, ay, 0.85, 0.85, armRot, 1, 1, 1, 1);

      // Held item in claw
      if (ins.heldItem > 0) {
        const hx = cx + Math.sin(armRot) * 0.68;
        const hy = cy - Math.cos(armRot) * 0.68;
        this._push(itemSprites[ins.heldItem], hx, hy, 0.38, 0.38, 0, 1, 1, 1, 1);
      }

      if (ins.status === STATUS_NO_POWER && (this.zoom >= 22 || this.bottleneckMode)) {
        this._push(sp.status_power, cx, cy, 0.52, 0.52, 0, 1, 1, 1, 0.85);
      }
    }

    // 6. Power Wires (rendered cleanly as thin rotated quads in the SAME WebGL batch!)
    if (this.zoom >= 10) {
      const wireThick = Math.max(0.035, 1.4 / this.zoom);
      for (let i = 0; i < world.powerWires.length; i++) {
        const w = world.powerWires[i];
        const minWx = Math.min(w.x1, w.x2);
        const maxWx = Math.max(w.x1, w.x2);
        const minWy = Math.min(w.y1, w.y2);
        const maxWy = Math.max(w.y1, w.y2);
        if (maxWx < minX || minWx > maxX + 1 || maxWy < minY || minWy > maxY + 1) continue;
        const dx = w.x2 - w.x1;
        const dy = w.y2 - w.y1;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const net = world.powerNets[w.netId];
        const low = net && net.demandKW > 0 && net.satisfaction < 0.95;
        if (low) {
          this._push(white, (w.x1 + w.x2) * 0.5, (w.y1 + w.y2) * 0.5, dist, wireThick * 1.4, ang, 1.0, 0.72, 0.15, 0.85);
        } else {
          this._push(white, (w.x1 + w.x2) * 0.5, (w.y1 + w.y2) * 0.5, dist, wireThick, ang, 0.84, 0.56, 0.30, 0.62);
        }
      }
    }

    // Flush WebGL2 or Canvas2D fallback!
    if (this.gl) {
      this._flushWebGL(camX, camY);
    } else if (this.fallback2d) {
      this._flushFallback2D(camX, camY);
    }

    // 7. Render 2D Interactive Overlay (ghosts, blueprint, selection marquee, hover highlight, underground preview)
    this._renderOverlay2D(world, editorState, camX, camY);

    // 8. Update Minimap (throttled to ~10 Hz so zero cost)
    if (this.minimapCtx && (world.tick !== this._minimapTick && (world.tick % 6 === 0 || this._minimapTick < 0))) {
      this._minimapTick = world.tick;
      this._renderMinimap(world);
    }
  }

  _flushWebGL(camX, camY) {
    const gl = this.gl;
    gl.clearColor(0.11, 0.13, 0.15, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.instCount === 0) return;

    gl.useProgram(this.prog);
    gl.uniform2f(this.uCam, camX, camY);
    gl.uniform2f(this.uScale, (2.0 * this.zoom) / this.viewW, (2.0 * this.zoom) / this.viewH);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(this.uTex, 0);

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instData.subarray(0, this.instCount * FLOATS_PER_INST));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.instCount);
    gl.bindVertexArray(null);
  }

  _flushFallback2D(camX, camY) {
    const ctx = this.fallback2d;
    const pw = this.glCanvas.width;
    const ph = this.glCanvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1c2026';
    ctx.fillRect(0, 0, pw, ph);
    const scale = this.zoom * this.dpr;
    const hw = pw * 0.5;
    const hh = ph * 0.5;
    const d = this.instData;
    const atlasCanvas = this.atlas.canvas;
    const as = atlasCanvas.width;

    for (let i = 0; i < this.instCount; i++) {
      const o = i * FLOATS_PER_INST;
      const sx = (d[o] - camX) * scale + hw;
      const sy = (d[o + 1] - camY) * scale + hh;
      const sw = d[o + 2] * scale;
      const sh = d[o + 3] * scale;
      const rot = d[o + 4];
      const ux = d[o + 5] * as;
      const uy = d[o + 6] * as;
      const uw = (d[o + 7] - d[o + 5]) * as;
      const uh = (d[o + 8] - d[o + 6]) * as;
      ctx.save();
      ctx.globalAlpha = d[o + 12];
      ctx.translate(sx, sy);
      if (rot !== 0) ctx.rotate(rot);
      ctx.drawImage(atlasCanvas, ux, uy, uw, uh, -sw * 0.5, -sh * 0.5, sw, sh);
      ctx.restore();
    }
  }

  _renderOverlay2D(world, ed, camX, camY) {
    const ctx = this.overlayCtx;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    if (!ed) return;

    const toS = (wx, wy) => ({
      x: (wx - camX) * this.zoom + this.viewW * 0.5,
      y: (wy - camY) * this.zoom + this.viewH * 0.5,
    });
    const z = this.zoom;

    // 1. Selected / Hovered entity highlight outline
    const drawEntOutline = (ent, color, lineW = 2) => {
      const p = toS(ent.x, ent.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineW;
      ctx.strokeRect(p.x + 1, p.y + 1, ent.w * z - 2, ent.h * z - 2);
      // If underground belt is paired, draw dashed tunnel line to its partner!
      const def = BUILDINGS[ent.type];
      if (def.isUG) {
        const pid = world.ugPair.get(ent.id);
        if (pid != null) {
          const partner = world.entities.get(pid);
          if (partner) {
            const p1 = toS(ent.x + 0.5, ent.y + 0.5);
            const p2 = toS(partner.x + 0.5, partner.y + 0.5);
            ctx.save();
            ctx.strokeStyle = '#ffda59';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    };

    if (ed.selectedEntId !== -1) {
      const sel = world.entities.get(ed.selectedEntId);
      if (sel) drawEntOutline(sel, '#4fd1ff', 2.5);
    }
    if (ed.hoverTile) {
      const hEnt = world.getEntityAt(ed.hoverTile.x, ed.hoverTile.y);
      if (hEnt && hEnt.id !== ed.selectedEntId) {
        drawEntOutline(hEnt, 'rgba(255,255,255,0.55)', 1.5);
      }
    }

    // 2. Placement Ghost (single building)
    if (ed.tool && ed.hoverTile && !ed.blueprint && !ed.copyBox) {
      const tx = ed.hoverTile.x;
      const ty = ed.hoverTile.y;
      const type = ed.tool;
      const dir = ed.dir;
      const def = BUILDINGS[type];
      const fp = getFootprint(type, dir);
      const valid = world.canPlace(type, tx, ty, dir);
      const p = toS(tx, ty);

      // Power pole supply preview + prospective wires
      if (def.isPole) {
        const rad = def.supplyRadius;
        const spArea = toS(tx - rad, ty - rad);
        ctx.fillStyle = 'rgba(70, 170, 255, 0.14)';
        ctx.strokeStyle = 'rgba(95, 195, 255, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.fillRect(spArea.x, spArea.y, (fp.w + rad * 2) * z, (fp.h + rad * 2) * z);
        ctx.strokeRect(spArea.x, spArea.y, (fp.w + rad * 2) * z, (fp.h + rad * 2) * z);
        // Preview wires to nearby poles
        const cx = tx + fp.w * 0.5;
        const cy = ty + fp.h * 0.5;
        const pCenter = toS(cx, cy);
        ctx.strokeStyle = 'rgba(255, 210, 110, 0.8)';
        ctx.setLineDash([4, 4]);
        for (const pole of world.poles) {
          const pcx = pole.x + pole.w * 0.5;
          const pcy = pole.y + pole.h * 0.5;
          const reach = Math.max(def.wireReach, BUILDINGS[pole.type].wireReach);
          if ((pcx - cx) ** 2 + (pcy - cy) ** 2 <= reach * reach) {
            const p2 = toS(pcx, pcy);
            ctx.beginPath(); ctx.moveTo(pCenter.x, pCenter.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
          }
        }
        ctx.setLineDash([]);
      }

      // Underground belt dashed tunnel pairing preview!
      if (def.isUG) {
        const isOut = def.ugDir === 'out';
        const dx = DX[dir] * (isOut ? -1 : 1);
        const dy = DY[dir] * (isOut ? -1 : 1);
        const wantType = isOut
          ? (type === ENT_UG_OUT ? ENT_UG_IN : ENT_FAST_UG_IN)
          : (type === ENT_UG_IN ? ENT_UG_OUT : ENT_FAST_UG_OUT);
        const maxD = def.maxGap + 1;
        for (let d = 1; d <= maxD; d++) {
          const nx = tx + dx * d;
          const ny = ty + dy * d;
          const other = world.getEntityAt(nx, ny);
          if (other && other.type === wantType && other.dir === dir) {
            const p1 = toS(tx + 0.5, ty + 0.5);
            const p2 = toS(nx + 0.5, ny + 0.5);
            ctx.save();
            ctx.strokeStyle = '#ffda59';
            ctx.lineWidth = 3;
            ctx.setLineDash([7, 5]);
            ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
            ctx.restore();
            break;
          }
        }
      }

      // Ghost footprint box
      ctx.fillStyle = valid ? 'rgba(65, 225, 130, 0.25)' : 'rgba(255, 75, 85, 0.32)';
      ctx.strokeStyle = valid ? '#45e68b' : '#ff525c';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x, p.y, fp.w * z, fp.h * z);
      ctx.strokeRect(p.x, p.y, fp.w * z, fp.h * z);

      // Draw crisp ghost sprite
      const sprKey = def.isSplitter
        ? (def.speed > 8 ? 'belt2_splitter' : 'belt1_splitter')
        : def.isUG
          ? `${def.speed > 8 ? 'belt2' : 'belt1'}_ug_${def.ugDir}`
          : def.isBelt
            ? `${def.speed > 8 ? 'belt2' : 'belt1'}_straight_0`
            : def.isInserter
              ? `${type === ENT_FAST_INSERTER ? 'ins2' : 'ins1'}_base`
              : type;
      const gsp = this.sprites[sprKey];
      if (gsp) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.translate(p.x + fp.w * z * 0.5, p.y + fp.h * z * 0.5);
        if (def.rotatable) ctx.rotate(dir * Math.PI * 0.5);
        const dw = (def.isSplitter ? 2 : fp.w) * z;
        const dh = (def.isSplitter ? 1 : fp.h) * z;
        ctx.drawImage(this.atlas.canvas, gsp.x, gsp.y, gsp.w, gsp.h, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
      }

      // Direction arrow for rotatable buildings (extra clear for inserters & miners!)
      if (def.rotatable) {
        const cx = p.x + fp.w * z * 0.5;
        const cy = p.y + fp.h * z * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(dir * Math.PI * 0.5);
        ctx.fillStyle = '#ffe052';
        ctx.strokeStyle = '#14171c';
        ctx.lineWidth = 1.5;
        const sz = Math.max(6, z * 0.28);
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.15);
        ctx.lineTo(sz * 0.75, sz * 0.35);
        ctx.lineTo(-sz * 0.75, sz * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Inserter pickup/drop markers
        if (def.isInserter) {
          ctx.fillStyle = '#4ad4ff';
          ctx.beginPath(); ctx.arc(0, z, Math.max(3, z * 0.14), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#45e68b';
          ctx.beginPath(); ctx.arc(0, -z, Math.max(3, z * 0.14), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    // 3. Blueprint Stamp Preview
    if (ed.blueprint && ed.hoverTile) {
      const ox = ed.hoverTile.x;
      const oy = ed.hoverTile.y;
      for (const item of ed.blueprint.items) {
        const tx = ox + item.rx;
        const ty = oy + item.ry;
        const fp = getFootprint(item.type, item.dir);
        const valid = world.canPlace(item.type, tx, ty, item.dir);
        const p = toS(tx, ty);
        ctx.fillStyle = valid ? 'rgba(72, 185, 255, 0.32)' : 'rgba(255, 75, 85, 0.38)';
        ctx.strokeStyle = valid ? '#6ad4ff' : '#ff525c';
        ctx.lineWidth = 1.5;
        ctx.fillRect(p.x, p.y, fp.w * z, fp.h * z);
        ctx.strokeRect(p.x, p.y, fp.w * z, fp.h * z);
      }
      // Bounding frame
      const bp = toS(ox, oy);
      ctx.strokeStyle = '#8ce0ff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(bp.x, bp.y, ed.blueprint.w * z, ed.blueprint.h * z);
      ctx.setLineDash([]);
    }

    // 4. Copy / Cut Selection Marquee Box
    if (ed.copyBox) {
      const x0 = Math.min(ed.copyBox.x0, ed.copyBox.x1);
      const y0 = Math.min(ed.copyBox.y0, ed.copyBox.y1);
      const x1 = Math.max(ed.copyBox.x0, ed.copyBox.x1) + 1;
      const y1 = Math.max(ed.copyBox.y0, ed.copyBox.y1) + 1;
      const p = toS(x0, y0);
      ctx.fillStyle = ed.copyMode === 'cut' ? 'rgba(255, 110, 80, 0.2)' : 'rgba(80, 195, 255, 0.2)';
      ctx.strokeStyle = ed.copyMode === 'cut' ? '#ff7c5c' : '#66d4ff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(p.x, p.y, (x1 - x0) * z, (y1 - y0) * z);
      ctx.strokeRect(p.x, p.y, (x1 - x0) * z, (y1 - y0) * z);
      ctx.setLineDash([]);
    }
  }

  _renderMinimap(world) {
    const ctx = this.minimapCtx;
    const cw = this.minimapCanvas.width;
    const ch = this.minimapCanvas.height;

    if (!this._minimapBase || this._minimapBase.width !== world.w) {
      const off = document.createElement('canvas');
      off.width = world.w;
      off.height = world.h;
      const octx = off.getContext('2d');
      const img = octx.createImageData(world.w, world.h);
      const d = img.data;
      for (let i = 0; i < world.size; i++) {
        const ore = world.ore[i];
        let r = 34, g = 40, b = 46;
        if (ore === 1) { r = 95; g = 142; b = 180; }
        else if (ore === 2) { r = 212; g = 112; b = 55; }
        else if (ore === 3) { r = 20; g = 22; b = 26; }
        else if (ore === 4) { r = 176; g = 158; b = 125; }
        const p = i * 4;
        d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
      }
      octx.putImageData(img, 0, 0);
      this._minimapBase = off;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this._minimapBase, 0, 0, cw, ch);

    const sx = cw / world.w;
    const sy = ch / world.h;

    for (let i = 0; i < world.entityList.length; i++) {
      const e = world.entityList[i];
      const def = BUILDINGS[e.type];
      if (this.bottleneckMode && def.isMachine && e.type !== ENT_LANDING_POD) {
        if (e.status === STATUS_NO_INPUT || e.status === STATUS_NO_FUEL) ctx.fillStyle = '#ff3838';
        else if (e.status === STATUS_OUTPUT_FULL) ctx.fillStyle = '#e066ff';
        else if (e.status === STATUS_NO_POWER || e.status === STATUS_LOW_POWER) ctx.fillStyle = '#ffd033';
        else ctx.fillStyle = '#3ad97b';
      } else if (def.isBelt || def.isSplitter) {
        ctx.fillStyle = def.speed > 8 ? '#e05040' : '#d6a438';
      } else if (def.isPole) {
        ctx.fillStyle = '#6ad4ff';
      } else if (e.type === ENT_SILO) {
        ctx.fillStyle = '#ffffff';
      } else if (def.isMachine) {
        ctx.fillStyle = '#6da4d9';
      } else {
        ctx.fillStyle = '#9ea8b4';
      }
      ctx.fillRect(e.x * sx, e.y * sy, Math.max(1.2, e.w * sx), Math.max(1.2, e.h * sy));
    }

    // Camera viewport rectangle
    const halfW = (this.viewW * 0.5) / this.zoom;
    const halfH = (this.viewH * 0.5) / this.zoom;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      (this.camX - halfW) * sx,
      (this.camY - halfH) * sy,
      (halfW * 2) * sx,
      (halfH * 2) * sy
    );
  }
}
