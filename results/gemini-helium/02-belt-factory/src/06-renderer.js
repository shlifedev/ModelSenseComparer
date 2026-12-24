/* 06-renderer.js — High-throughput WebGL2 instanced quad renderer (+ Canvas2D fallback) */
'use strict';

class FactoryRenderer {
  constructor(canvas, atlas) {
    this.canvas = canvas;
    this.atlas = atlas;
    this.gl = null;
    this.ctx2d = null;
    this.useGL = false;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.viewW = 1280;
    this.viewH = 720;

    // Pre-allocated dynamic instance buffer: 10 floats (40 bytes) per quad!
    // [cx, cy, w, h, rot, u0, v0, u1, v1, colorUint32]
    this.maxQuads = 65536;
    this.buf = new ArrayBuffer(this.maxQuads * 40);
    this.f32 = new Float32Array(this.buf);
    this.u32 = new Uint32Array(this.buf);
    this.quadCount = 0;

    this.tmpXY = [0, 0];
    this._initGL();
    this.resize();
  }

  _initGL() {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      this.ctx2d = this.canvas.getContext('2d');
      this.useGL = false;
      return;
    }

    const vsSrc = `#version 300 es
      layout(location=0) in vec2 a_corner;
      layout(location=1) in vec4 a_rect;      // cx, cy, w, h (world tiles)
      layout(location=2) in float a_rot;
      layout(location=3) in vec4 a_uv;        // u0, v0, u1, v1
      layout(location=4) in vec4 a_color;     // normalized RGBA8

      uniform vec2 u_cam;
      uniform vec2 u_halfView;                // half viewport in world tiles

      out vec2 v_uv;
      out vec4 v_color;

      void main() {
        float c = cos(a_rot);
        float s = sin(a_rot);
        vec2 p = a_corner * a_rect.zw;
        vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + a_rect.xy;
        vec2 ndc = (rp - u_cam) / u_halfView;
        ndc.y = -ndc.y;
        gl_Position = vec4(ndc, 0.0, 1.0);
        vec2 t = a_corner + 0.5;
        v_uv = mix(a_uv.xy, a_uv.zw, t);
        v_color = a_color;
      }
    `;
    const fsSrc = `#version 300 es
      precision mediump float;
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

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Shader error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) {
      this.ctx2d = this.canvas.getContext('2d');
      this.useGL = false;
      return;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Link error:', gl.getProgramInfoLog(prog));
      this.ctx2d = this.canvas.getContext('2d');
      this.useGL = false;
      return;
    }

    this.gl = gl;
    this.prog = prog;
    this.uCam = gl.getUniformLocation(prog, 'u_cam');
    this.uHalfView = gl.getUniformLocation(prog, 'u_halfView');
    this.uTex = gl.getUniformLocation(prog, 'u_tex');

    // Static quad geometry (2 triangles, centered [-0.5..0.5])
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const qBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -0.5, -0.5,  0.5, -0.5,  0.5,  0.5,
      -0.5, -0.5,  0.5,  0.5, -0.5,  0.5,
    ]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Dynamic instance buffer (40 bytes stride)
    this.instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW);

    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 40, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 40, 20);
    gl.vertexAttribDivisor(3, 1);

    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 40, 36);
    gl.vertexAttribDivisor(4, 1);

    gl.bindVertexArray(null);

    // Upload atlas texture with mipmaps for silky zoom-out clarity!
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.11, 0.13, 0.12, 1.0);
    this.useGL = true;
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(1, Math.floor(rect.height || window.innerHeight));
    this.viewW = w;
    this.viewH = h;
    if (this.canvas.width !== w * this.dpr || this.canvas.height !== h * this.dpr) {
      this.canvas.width = w * this.dpr;
      this.canvas.height = h * this.dpr;
    }
    if (this.useGL) {
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  // Pack RGBA (0..255 each) into little-endian uint32
  _rgba(r, g, b, a = 255) {
    return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
  }

  _push(cx, cy, w, h, rot, uv, colU32) {
    if (this.quadCount >= this.maxQuads) this._flush();
    const o = this.quadCount * 10;
    const f = this.f32;
    f[o] = cx; f[o + 1] = cy; f[o + 2] = w; f[o + 3] = h;
    f[o + 4] = rot;
    f[o + 5] = uv[0]; f[o + 6] = uv[1]; f[o + 7] = uv[2]; f[o + 8] = uv[3];
    this.u32[o + 9] = colU32;
    this.quadCount++;
  }

  _pushLine(x0, y0, x1, y1, thickness, colU32) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 0.001) return;
    this._push((x0 + x1) * 0.5, (y0 + y1) * 0.5, len, thickness, Math.atan2(dy, dx), this.atlas.uv('white'), colU32);
  }

  _flush() {
    if (this.quadCount === 0) return;
    if (this.useGL) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f32.subarray(0, this.quadCount * 10));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.quadCount);
    }
    this.quadCount = 0;
  }

  render(world, cam, uiState) {
    if (this.useGL) {
      this._renderGL(world, cam, uiState);
    } else {
      this._render2DFallback(world, cam, uiState);
    }
  }

  _renderGL(world, cam, uiState) {
    const gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(this.uTex, 0);

    const halfW = (this.viewW * 0.5) / cam.zoom;
    const halfH = (this.viewH * 0.5) / cam.zoom;
    // Screen shake during rocket launch
    let sx = 0, sy = 0;
    if (world.launchAnimTick > 180) {
      const mag = (world.launchAnimTick - 180) / 120 * 0.25;
      sx = Math.sin(world.tick * 1.9) * mag;
      sy = Math.cos(world.tick * 2.3) * mag;
    }
    gl.uniform2f(this.uCam, cam.x + sx, cam.y + sy);
    gl.uniform2f(this.uHalfView, halfW, halfH);

    this.quadCount = 0;
    const x0 = Math.max(0, Math.floor(cam.x - halfW - 2));
    const y0 = Math.max(0, Math.floor(cam.y - halfH - 2));
    const x1 = Math.min(GRID_W - 1, Math.ceil(cam.x + halfW + 2));
    const y1 = Math.min(GRID_H - 1, Math.ceil(cam.y + halfH + 2));

    const atlas = this.atlas;
    const uvWhite = atlas.uv('white');
    const WHITE = this._rgba(255, 255, 255, 255);
    const SHADOW = this._rgba(0, 0, 0, 120);
    const uvShadow = atlas.uv('shadow_soft');
    const showDetailed = cam.zoom >= 7;

    // 1. Terrain & Ores (viewport culled; coarse merged background when deeply zoomed out!)
    if (cam.zoom < 9) {
      // Single giant textured ground slab + crisp ore tiles
      this._push(GRID_W * 0.5, GRID_H * 0.5, GRID_W, GRID_H, 0, uvWhite, this._rgba(60, 68, 60, 255));
      for (let y = y0; y <= y1; y++) {
        const base = y * GRID_W;
        for (let x = x0; x <= x1; x++) {
          const ok = world.oreKind[base + x];
          if (ok !== 0) {
            const c = ok === 1 ? this._rgba(110, 152, 186, 255)
              : ok === 2 ? this._rgba(210, 118, 68, 255)
              : ok === 3 ? this._rgba(35, 39, 46, 255)
              : this._rgba(165, 158, 140, 255);
            this._push(x + 0.5, y + 0.5, 1.0, 1.0, 0, uvWhite, c);
          }
        }
      }
    } else {
      const gUVs = [atlas.uv('ground_0'), atlas.uv('ground_1'), atlas.uv('ground_2'), atlas.uv('ground_3')];
      const oUVs = [null, atlas.uv('ore_1'), atlas.uv('ore_2'), atlas.uv('ore_3'), atlas.uv('ore_4')];
      for (let y = y0; y <= y1; y++) {
        const base = y * GRID_W;
        for (let x = x0; x <= x1; x++) {
          const h = ((x * 73856093) ^ (y * 19349663)) & 3;
          this._push(x + 0.5, y + 0.5, 1.005, 1.005, 0, gUVs[h], WHITE);
          const ok = world.oreKind[base + x];
          if (ok !== 0) {
            this._push(x + 0.5, y + 0.5, 1.0, 1.0, 0, oUVs[ok], WHITE);
          }
        }
      }
    }

    // Power supply area grid highlight (when placing Pole or holding power overlay)
    if (uiState.showPowerOverlay || uiState.tool === ENT_POLE) {
      const r = ENTITY_SPECS[ENT_POLE].supplyRadius;
      const colPow = this._rgba(56, 189, 248, 48);
      for (let i = 0; i < world.poleIds.length; i++) {
        const pe = world.entities[world.poleIds[i]];
        if (!pe) continue;
        if (pe.x + r < x0 || pe.x - r > x1 || pe.y + r < y0 || pe.y - r > y1) continue;
        this._push(pe.x + 0.5, pe.y + 0.5, r * 2 + 1, r * 2 + 1, 0, uvWhite, colPow);
      }
    }

    // 2. Belts & Underground hoods (animated frames!)
    const f1 = ((world.tick >> 2) & 3);
    const f2 = ((world.tick >> 1) & 3);
    const b1S = [atlas.uv('belt_s_0'), atlas.uv('belt_s_1'), atlas.uv('belt_s_2'), atlas.uv('belt_s_3')];
    const b1L = [atlas.uv('belt_l_0'), atlas.uv('belt_l_1'), atlas.uv('belt_l_2'), atlas.uv('belt_l_3')];
    const b1R = [atlas.uv('belt_r_0'), atlas.uv('belt_r_1'), atlas.uv('belt_r_2'), atlas.uv('belt_r_3')];
    const b2S = [atlas.uv('belt2_s_0'), atlas.uv('belt2_s_1'), atlas.uv('belt2_s_2'), atlas.uv('belt2_s_3')];
    const b2L = [atlas.uv('belt2_l_0'), atlas.uv('belt2_l_1'), atlas.uv('belt2_l_2'), atlas.uv('belt2_l_3')];
    const b2R = [atlas.uv('belt2_r_0'), atlas.uv('belt2_r_1'), atlas.uv('belt2_r_2'), atlas.uv('belt2_r_3')];
    const uvUg1In = atlas.uv('ug_in'), uvUg1Out = atlas.uv('ug_out');
    const uvUg2In = atlas.uv('ug2_in'), uvUg2Out = atlas.uv('ug2_out');

    const beltTint = uiState.bottleneckOverlay ? this._rgba(145, 150, 160, 255) : WHITE;
    for (let y = y0; y <= y1; y++) {
      const base = y * GRID_W;
      for (let x = x0; x <= x1; x++) {
        const idx = base + x;
        const k = world.tileKind[idx];
        if (!isBeltKind(k)) continue;
        const dir = world.tileDir[idx];
        const rot = dir * (Math.PI * 0.5);
        let uv;
        if (k === ENT_BELT) {
          const c = world.tileCurve[idx];
          uv = c === 1 ? b1L[f1] : c === 2 ? b1R[f1] : b1S[f1];
        } else if (k === ENT_BELT2) {
          const c = world.tileCurve[idx];
          uv = c === 1 ? b2L[f2] : c === 2 ? b2R[f2] : b2S[f2];
        } else if (k === ENT_UG_IN) uv = uvUg1In;
        else if (k === ENT_UG_OUT) uv = uvUg1Out;
        else if (k === ENT_UG2_IN) uv = uvUg2In;
        else uv = uvUg2Out;
        this._push(x + 0.5, y + 0.5, 1.0, 1.0, rot, uv, beltTint);
      }
    }

    // 3. Items on belts (fast culling by TransportLine bounding box; ZERO JS object allocs!)
    const itemUVs = new Array(ITEMS.length);
    for (let i = 1; i < ITEMS.length; i++) itemUVs[i] = atlas.uv(`item_${ITEMS[i].id}`);
    const outXY = this.tmpXY;
    const lines = world.lines;
    const drawItemShadow = cam.zoom >= 14;
    const itemSize = cam.zoom < 10 ? 0.56 : 0.44;
    const itemTint = uiState.bottleneckOverlay ? this._rgba(210, 210, 220, 235) : WHITE;

    for (let i = 0; i < lines.length; i++) {
      const L = lines[i];
      if (L.count === 0) continue;
      if (L.maxX < x0 - 1 || L.minX > x1 + 1 || L.maxY < y0 - 1 || L.minY > y1 + 1) continue;

      let lead = L.len - L.frontGap;
      let segIdx = L.segs.length - 1;
      const cap = L.cap, head = L.head;
      for (let k = 0; k < L.count; k++) {
        const p = (head + k) % cap;
        const center = lead - (ITEM_LEN >> 1);
        while (segIdx > 0 && center < L.segs[segIdx].start) segIdx--;
        const seg = L.segs[segIdx];
        if (!seg.ug && seg.x >= x0 - 1 && seg.x <= x1 + 1 && seg.y >= y0 - 1 && seg.y <= y1 + 1) {
          computeItemWorldPos(seg, center - seg.start, L.lane, outXY);
          if (drawItemShadow) {
            this._push(outXY[0] + 0.04, outXY[1] + 0.06, itemSize * 1.05, itemSize * 0.9, 0, uvShadow, SHADOW);
          }
          this._push(outXY[0], outXY[1], itemSize, itemSize, 0, itemUVs[L.items[p]], itemTint);
        }
        if (k < L.count - 1) {
          const np = (head + k + 1) % cap;
          lead = lead - ITEM_LEN - L.gaps[np];
        }
      }
    }

    // 4. Machines, Splitters, Chests, Poles, Silo (viewport culled)
    const machTint = uiState.bottleneckOverlay ? this._rgba(155, 160, 175, 255) : WHITE;
    const tSpin = world.tick * 0.06;
    const pulse = 0.72 + Math.sin(world.tick * 0.14) * 0.28;

    // Splitters
    for (let i = 0; i < world.splitterIds.length; i++) {
      const e = world.entities[world.splitterIds[i]];
      if (!e || e.x < x0 - 2 || e.x > x1 + 2 || e.y < y0 - 2 || e.y > y1 + 2) continue;
      const rd = DIR_RIGHT[e.dir];
      const cx = e.x + 0.5 + DX[rd] * 0.5;
      const cy = e.y + 0.5 + DY[rd] * 0.5;
      this._push(cx, cy, 2.0, 1.0, e.dir * Math.PI * 0.5, atlas.uv(isFastTier(e.kind) ? 'splitter2' : 'splitter'), machTint);
      if (e.splitPriority > 0 && showDetailed) {
        const side = e.splitPriority === 1 ? -0.5 : 0.5;
        this._push(cx + DX[rd] * side, cy + DY[rd] * side, 0.35, 0.35, e.dir * Math.PI * 0.5, atlas.uv('arrow'), this._rgba(56, 189, 248, 230));
      }
    }

    // Chests
    const uvChest = atlas.uv('chest');
    for (let i = 0; i < world.chestIds.length; i++) {
      const e = world.entities[world.chestIds[i]];
      if (!e || e.x < x0 - 1 || e.x > x1 + 1 || e.y < y0 - 1 || e.y > y1 + 1) continue;
      this._push(e.x + 0.56, e.y + 0.58, 0.95, 0.95, 0, uvShadow, SHADOW);
      this._push(e.x + 0.5, e.y + 0.5, 0.96, 0.96, 0, uvChest, machTint);
    }

    // Sources & Sinks (verify mode visual)
    for (let i = 0; i < world.srcIds.length; i++) {
      const e = world.entities[world.srcIds[i]];
      if (e) this._push(e.x + 0.5, e.y + 0.5, 1.0, 1.0, e.dir * Math.PI * 0.5, atlas.uv('src_box'), WHITE);
    }
    for (let i = 0; i < world.sinkIds.length; i++) {
      const e = world.entities[world.sinkIds[i]];
      if (e) this._push(e.x + 0.5, e.y + 0.5, 1.0, 1.0, e.dir * Math.PI * 0.5, atlas.uv('sink_box'), WHITE);
    }

    // Drills (2x2)
    const uvDrill = atlas.uv('drill'), uvAuger = atlas.uv('drill_auger');
    for (let i = 0; i < world.drillIds.length; i++) {
      const e = world.entities[world.drillIds[i]];
      if (!e || e.x + 2 < x0 || e.x > x1 + 1 || e.y + 2 < y0 || e.y > y1 + 1) continue;
      const cx = e.x + 1, cy = e.y + 1;
      this._push(cx + 0.12, cy + 0.14, 2.1, 2.1, 0, uvShadow, SHADOW);
      this._push(cx, cy, 2.0, 2.0, e.dir * Math.PI * 0.5, uvDrill, machTint);
      const aRot = e.status === ST_WORKING || e.status === ST_LOW_POWER ? (e.activeTicks * 0.12) : 0;
      const acx = cx + DX[DIR_OPP[e.dir]] * 0.06, acy = cy + DY[DIR_OPP[e.dir]] * 0.06;
      this._push(acx, acy, 1.08, 1.08, aRot, uvAuger, machTint);
    }

    // Furnaces (2x2)
    const uvFurnace = atlas.uv('furnace'), uvFGlow = atlas.uv('furnace_glow');
    for (let i = 0; i < world.furnaceIds.length; i++) {
      const e = world.entities[world.furnaceIds[i]];
      if (!e || e.x + 2 < x0 || e.x > x1 + 1 || e.y + 2 < y0 || e.y > y1 + 1) continue;
      const cx = e.x + 1, cy = e.y + 1;
      this._push(cx + 0.12, cy + 0.14, 2.1, 2.1, 0, uvShadow, SHADOW);
      this._push(cx, cy, 2.0, 2.0, 0, uvFurnace, machTint);
      if (e.status === ST_WORKING || e.status === ST_LOW_POWER) {
        this._push(cx, cy, 1.45, 1.45, 0, uvFGlow, this._rgba(255, 210, 140, Math.floor(215 * pulse)));
      }
    }

    // Assemblers (2x2)
    const uvAsm = atlas.uv('assembler'), uvAsmGear = atlas.uv('assembler_gear');
    for (let i = 0; i < world.assemblerIds.length; i++) {
      const e = world.entities[world.assemblerIds[i]];
      if (!e || e.x + 2 < x0 || e.x > x1 + 1 || e.y + 2 < y0 || e.y > y1 + 1) continue;
      const cx = e.x + 1, cy = e.y + 1;
      this._push(cx + 0.12, cy + 0.14, 2.1, 2.1, 0, uvShadow, SHADOW);
      this._push(cx, cy, 2.0, 2.0, 0, uvAsm, machTint);
      const rot = (e.status === ST_WORKING || e.status === ST_LOW_POWER) ? (e.activeTicks * 0.09) : 0;
      this._push(cx, cy, 0.92, 0.92, rot, uvAsmGear, machTint);
    }

    // Generators (2x2)
    const uvGen = atlas.uv('generator'), uvGGlow = atlas.uv('generator_glow');
    for (let i = 0; i < world.generatorIds.length; i++) {
      const e = world.entities[world.generatorIds[i]];
      if (!e || e.x + 2 < x0 || e.x > x1 + 1 || e.y + 2 < y0 || e.y > y1 + 1) continue;
      const cx = e.x + 1, cy = e.y + 1;
      this._push(cx + 0.12, cy + 0.14, 2.1, 2.1, 0, uvShadow, SHADOW);
      this._push(cx, cy, 2.0, 2.0, 0, uvGen, machTint);
      if (e.fuelTicksLeft > 0) {
        this._push(cx, cy, 2.0, 2.0, 0, uvGGlow, this._rgba(255, 220, 150, Math.floor(200 * pulse)));
      }
    }

    // Labs (2x2)
    const uvLab = atlas.uv('lab'), uvLabGlow = atlas.uv('lab_glow');
    for (let i = 0; i < world.labIds.length; i++) {
      const e = world.entities[world.labIds[i]];
      if (!e || e.x + 2 < x0 || e.x > x1 + 1 || e.y + 2 < y0 || e.y > y1 + 1) continue;
      const cx = e.x + 1, cy = e.y + 1;
      this._push(cx + 0.12, cy + 0.14, 2.1, 2.1, 0, uvShadow, SHADOW);
      this._push(cx, cy, 2.0, 2.0, 0, uvLab, machTint);
      if (e.status === ST_WORKING || e.status === ST_LOW_POWER) {
        const gp = 0.55 + 0.45 * Math.sin(tSpin * 2 + e.id);
        this._push(cx, cy, 2.2, 2.2, 0, uvLabGlow, this._rgba(120, 220, 255, Math.floor(170 * gp)));
      }
    }

    // Rocket Silos (3x3) + Launch sequence!
    const uvSilo = atlas.uv('silo'), uvRocket = atlas.uv('rocket'), uvPlume = atlas.uv('plume');
    for (let i = 0; i < world.siloIds.length; i++) {
      const e = world.entities[world.siloIds[i]];
      if (!e) continue;
      const cx = e.x + 1.5, cy = e.y + 1.5;
      this._push(cx + 0.16, cy + 0.18, 3.2, 3.2, 0, uvShadow, SHADOW);
      this._push(cx, cy, 3.0, 3.0, 0, uvSilo, machTint);
      // Growing rocket progress inside silo OR soaring launch animation!
      if (world.launchAnimTick > 0) {
        const p = 1 - world.launchAnimTick / 300; // 0 -> 1
        const lift = p * p * 26;
        const scale = 1 + p * 0.25;
        this._push(cx, cy - lift + 1.55 * scale, 1.4 * scale, 2.6 * scale, 0, uvPlume, this._rgba(255, 220, 140, Math.min(255, Math.floor((1 - p * 0.6) * 255))));
        this._push(cx, cy - lift - 0.15, 1.7 * scale, 2.55 * scale, 0, uvRocket, WHITE);
      } else if (e.rocketParts > 0) {
        const f = Math.min(1, e.rocketParts / ROCKET_PARTS_REQUIRED);
        this._push(cx, cy - 0.1, 0.9 + f * 0.75, 1.35 + f * 1.15, 0, uvRocket, this._rgba(255, 255, 255, Math.floor(130 + 125 * f)));
      }
    }

    // Inserters (base + rotating arm + held item)
    const uvInsB = atlas.uv('ins_base'), uvInsA = atlas.uv('ins_arm');
    const uvFInsB = atlas.uv('fast_ins_base'), uvFInsA = atlas.uv('fast_ins_arm');
    for (let i = 0; i < world.inserterIds.length; i++) {
      const e = world.entities[world.inserterIds[i]];
      if (!e || e.x < x0 - 2 || e.x > x1 + 2 || e.y < y0 - 2 || e.y > y1 + 2) continue;
      const fast = e.kind === ENT_FAST_INSERTER;
      const cx = e.x + 0.5, cy = e.y + 0.5;
      this._push(cx, cy, 0.92, 0.92, 0, fast ? uvFInsB : uvInsB, machTint);

      // Compute exact arm angle (-PI/2 = North)
      const fwdAngle = (e.dir - 1) * Math.PI * 0.5; // dir 0->-pi/2, 1->0, 2->pi/2, 3->pi
      const backAngle = fwdAngle + Math.PI;
      const swingTarget = ENTITY_SPECS[e.kind].swingTicks * PWR_SCALE;
      const t = swingTarget > 0 ? Math.min(1, e.insProgress / swingTarget) : 0;
      let armAngle = backAngle;
      if (e.insPhase === 1) armAngle = backAngle + t * Math.PI;
      else if (e.insPhase === 2) armAngle = fwdAngle;
      else if (e.insPhase === 3) armAngle = fwdAngle + t * Math.PI;

      this._push(cx + Math.cos(armAngle) * 0.28, cy + Math.sin(armAngle) * 0.28, 0.72, 0.45, armAngle, fast ? uvFInsA : uvInsA, machTint);
      if (e.heldItem) {
        const hx = cx + Math.cos(armAngle) * 0.52;
        const hy = cy + Math.sin(armAngle) * 0.52;
        this._push(hx, hy, 0.36, 0.36, 0, itemUVs[e.heldItem], WHITE);
      }
    }

    // Electric Poles & Overhead Copper Wires
    const uvPole = atlas.uv('pole');
    for (let i = 0; i < world.poleIds.length; i++) {
      const e = world.entities[world.poleIds[i]];
      if (!e || e.x < x0 - 1 || e.x > x1 + 1 || e.y < y0 - 1 || e.y > y1 + 1) continue;
      this._push(e.x + 0.58, e.y + 0.6, 0.75, 0.75, 0, uvShadow, SHADOW);
      this._push(e.x + 0.5, e.y + 0.5, 0.88, 0.88, 0, uvPole, machTint);
    }
    const wireCol = this._rgba(217, 138, 66, cam.zoom < 12 ? 115 : 165);
    const wireShadow = this._rgba(0, 0, 0, 55);
    for (let i = 0; i < world.poleEdges.length; i++) {
      const [aid, bid] = world.poleEdges[i];
      const a = world.entities[aid], b = world.entities[bid];
      if (!a || !b) continue;
      if (Math.max(a.x, b.x) < x0 - 1 || Math.min(a.x, b.x) > x1 + 1 || Math.max(a.y, b.y) < y0 - 1 || Math.min(a.y, b.y) > y1 + 1) continue;
      this._pushLine(a.x + 0.5, a.y + 0.56, b.x + 0.5, b.y + 0.56, 0.06, wireShadow);
      this._pushLine(a.x + 0.5, a.y + 0.44, b.x + 0.5, b.y + 0.44, 0.045, wireCol);
    }

    // 5. Alt-Mode Recipe Icons & Diegetic Status Icons ("Why Did It Stop?")
    const uvBadge = atlas.uv('ico_badge_bg');
    const stUVs = {
      [ST_NO_POWER]: atlas.uv('ico_no_power'),
      [ST_LOW_POWER]: atlas.uv('ico_low_power'),
      [ST_NO_INPUT]: atlas.uv('ico_no_input'),
      [ST_OUTPUT_FULL]: atlas.uv('ico_output_full'),
      [ST_NO_ORE]: atlas.uv('ico_no_ore'),
      [ST_NO_RECIPE]: atlas.uv('ico_no_recipe'),
      [ST_NO_FUEL]: atlas.uv('ico_no_fuel'),
    };
    const blink = (Math.floor(world.tick / 18) & 1) === 0;

    const drawMachineOverlays = (ids, halfW, isAssembler, isFurnace) => {
      for (let i = 0; i < ids.length; i++) {
        const e = world.entities[ids[i]];
        if (!e || e.x + halfW * 2 < x0 || e.x > x1 + 1 || e.y + halfW * 2 < y0 || e.y > y1 + 1) continue;
        const cx = e.x + halfW, cy = e.y + halfW;

        // Alt-mode recipe badge
        if (uiState.showAltInfo && showDetailed && (isAssembler || isFurnace) && e.recipeId) {
          const rec = RECIPE_BY_ID[e.recipeId];
          if (rec) {
            const outId = rec.outIds[0];
            this._push(cx, cy, 0.78, 0.78, 0, uvBadge, this._rgba(255, 255, 255, 225));
            this._push(cx, cy, 0.60, 0.60, 0, itemUVs[outId], WHITE);
          }
        }

        // Corner status LED dot when working
        if (e.status === ST_WORKING && showDetailed && !uiState.bottleneckOverlay) {
          this._push(e.x + 0.24, e.y + 0.24, 0.22, 0.22, 0, atlas.uv('circle'), this._rgba(74, 222, 128, 255));
        }

        // Bottleneck Overlay Highlight (works at ALL zoom levels!)
        if (uiState.bottleneckOverlay) {
          let ovCol = 0;
          if (e.status === ST_OUTPUT_FULL) ovCol = this._rgba(239, 68, 68, blink ? 185 : 135);
          else if (e.status === ST_NO_INPUT || e.status === ST_NO_ORE) ovCol = this._rgba(249, 115, 22, blink ? 165 : 115);
          else if (e.status === ST_NO_POWER || e.status === ST_NO_FUEL) ovCol = this._rgba(234, 179, 8, blink ? 190 : 120);
          else if (e.status === ST_LOW_POWER) ovCol = this._rgba(236, 72, 153, 150);
          else if (e.status === ST_WORKING) ovCol = this._rgba(34, 197, 94, 55);
          if (ovCol !== 0) {
            const s = halfW * 2;
            this._push(cx, cy, s, s, 0, uvWhite, ovCol);
            if (e.status === ST_OUTPUT_FULL || e.status === ST_NO_INPUT || e.status === ST_NO_POWER) {
              this._push(cx, cy, s + 0.14, s + 0.14, 0, atlas.uv('frame'), ovCol | 0xff000000);
            }
          }
        }

        // Diegetic stopped icon above machine
        const sUV = stUVs[e.status];
        if (sUV && (uiState.bottleneckOverlay || showDetailed || e.status === ST_NO_POWER || e.status === ST_OUTPUT_FULL)) {
          const alpha = (e.status === ST_NO_POWER || e.status === ST_OUTPUT_FULL) ? (blink ? 255 : 175) : 235;
          const sz = cam.zoom < 12 ? 1.1 : 0.72;
          const iy = e.y + (cam.zoom < 12 ? halfW : 0.15);
          this._push(cx, iy, sz, sz, 0, sUV, this._rgba(255, 255, 255, alpha));
          // Show exact missing item icon next to NO_INPUT!
          if (e.status === ST_NO_INPUT && e.statusDetail > 0 && showDetailed) {
            this._push(cx + 0.56, iy, 0.48, 0.48, 0, uvBadge, WHITE);
            this._push(cx + 0.56, iy, 0.36, 0.36, 0, itemUVs[e.statusDetail], WHITE);
          }
        }
      }
    };
    drawMachineOverlays(world.drillIds, 1.0, false, false);
    drawMachineOverlays(world.furnaceIds, 1.0, false, true);
    drawMachineOverlays(world.assemblerIds, 1.0, true, false);
    drawMachineOverlays(world.generatorIds, 1.0, false, false);
    drawMachineOverlays(world.labIds, 1.0, false, false);
    drawMachineOverlays(world.siloIds, 1.5, false, false);

    // Belt flow highlight during Bottleneck Overlay
    if (uiState.bottleneckOverlay) {
      const jamCol = this._rgba(239, 68, 68, 120);
      const starvCol = this._rgba(251, 146, 60, 72);
      const flowCol = this._rgba(56, 189, 248, 70);
      for (let i = 0; i < lines.length; i++) {
        const L = lines[i];
        if (L.len === 0) continue;
        if (L.maxX < x0 - 1 || L.minX > x1 + 1 || L.maxY < y0 - 1 || L.minY > y1 + 1) continue;
        const cap = Math.floor(L.len / ITEM_LEN);
        let col = 0;
        if (L.stalled && cap > 0 && L.count >= cap * 0.85) col = jamCol;
        else if (L.count === 0 && L.segs.length >= 2) col = starvCol;
        else if (!L.stalled && L.count > 0) col = flowCol;
        if (col === 0) continue;
        for (let s = 0; s < L.segs.length; s++) {
          const sg = L.segs[s];
          if (sg.ug || sg.x < x0 - 1 || sg.x > x1 + 1 || sg.y < y0 - 1 || sg.y > y1 + 1) continue;
          this._push(sg.x + 0.5, sg.y + 0.5, 0.96, 0.96, 0, uvWhite, col);
        }
      }
    }

    // 6. Underground tunnel link line (when hovered or placing UG)
    if (uiState.hoverTile && inBounds(uiState.hoverTile.x, uiState.hoverTile.y)) {
      const hIdx = tileIdx(uiState.hoverTile.x, uiState.hoverTile.y);
      const pairIdx = world.tileUgPair[hIdx];
      if (pairIdx !== -1) {
        const px = pairIdx % GRID_W, py = (pairIdx / GRID_W) | 0;
        this._pushLine(uiState.hoverTile.x + 0.5, uiState.hoverTile.y + 0.5, px + 0.5, py + 0.5, 0.14, this._rgba(250, 204, 21, 180));
      }
    }

    // 7. Particles (smoke / rocket exhaust / build pops)
    const parts = world.particles;
    if (parts.length > 0) {
      const uvSmoke = atlas.uv('smoke');
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= 1 / 60;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.x += p.vx; p.y += p.vy;
        const a = Math.max(0, Math.min(255, Math.floor((p.life / p.maxLife) * p.alpha * 255)));
        this._push(p.x, p.y, p.size, p.size, 0, p.glow ? atlas.uv('glow') : uvSmoke, this._rgba(p.r, p.g, p.b, a));
      }
    }

    // 8. Selection / Selected entity ring
    if (uiState.selectedEntityId !== -1) {
      const e = world.entities[uiState.selectedEntityId];
      if (e) {
        const fp = getFootprint(e.kind, e.dir);
        const rd = DIR_RIGHT[e.dir];
        const cx = isSplitterKind(e.kind) ? e.x + 0.5 + DX[rd] * 0.5 : e.x + fp.w * 0.5;
        const cy = isSplitterKind(e.kind) ? e.y + 0.5 + DY[rd] * 0.5 : e.y + fp.h * 0.5;
        this._push(cx, cy, fp.w + 0.18, fp.h + 0.18, 0, atlas.uv('frame'), this._rgba(56, 189, 248, 255));
      }
    }

    // 9. Ghost Placement Preview, Blueprint Paste Preview, Copy Marquee
    if (uiState.copyRect) {
      const r = uiState.copyRect;
      const rx0 = Math.min(r.x0, r.x1), rx1 = Math.max(r.x0, r.x1) + 1;
      const ry0 = Math.min(r.y0, r.y1), ry1 = Math.max(r.y0, r.y1) + 1;
      this._push((rx0 + rx1) * 0.5, (ry0 + ry1) * 0.5, rx1 - rx0, ry1 - ry0, 0, uvWhite, this._rgba(56, 189, 248, 60));
      this._push((rx0 + rx1) * 0.5, (ry0 + ry1) * 0.5, rx1 - rx0, ry1 - ry0, 0, atlas.uv('frame'), this._rgba(56, 189, 248, 230));
    } else if (uiState.hoverTile && uiState.pasteMode && uiState.blueprint) {
      const bp = uiState.blueprint;
      const tx = uiState.hoverTile.x, ty = uiState.hoverTile.y;
      for (const it of bp.entities) {
        const px = tx + it.rx, py = ty + it.ry;
        const ok = canPlaceEntity(world, it.kind, px, py, it.dir, false);
        this._drawGhostEntity(it.kind, px, py, it.dir, ok, it.recipeId);
      }
    } else if (uiState.hoverTile && uiState.tool !== ENT_NONE && uiState.tool !== 'deconstruct' && uiState.tool !== 'copy') {
      const tx = uiState.hoverTile.x, ty = uiState.hoverTile.y;
      const ok = canPlaceEntity(world, uiState.tool, tx, ty, uiState.dir, isPlainBeltKind(uiState.tool));
      // Pole supply radius preview
      if (uiState.tool === ENT_POLE) {
        const r = ENTITY_SPECS[ENT_POLE].supplyRadius;
        this._push(tx + 0.5, ty + 0.5, r * 2 + 1, r * 2 + 1, 0, uvWhite, this._rgba(56, 189, 248, 52));
        // Preview wire connections to existing poles within range
        for (let i = 0; i < world.poleIds.length; i++) {
          const pe = world.entities[world.poleIds[i]];
          if (!pe) continue;
          const dx = pe.x - tx, dy = pe.y - ty;
          if (dx * dx + dy * dy <= 64) {
            this._pushLine(tx + 0.5, ty + 0.5, pe.x + 0.5, pe.y + 0.5, 0.08, this._rgba(56, 189, 248, 200));
          }
        }
      }
      // Underground partner preview
      if (isUgOutKind(uiState.tool) || isUgInKind(uiState.tool)) {
        const searchDir = isUgOutKind(uiState.tool) ? DIR_OPP[uiState.dir] : uiState.dir;
        const matchKind = isUgOutKind(uiState.tool) ? ugPairInKind(uiState.tool) : ugPairOutKind(uiState.tool);
        for (let d = 1; d <= MAX_UG_GAP + 1; d++) {
          const sx = tx + DX[searchDir] * d, sy = ty + DY[searchDir] * d;
          if (!inBounds(sx, sy)) break;
          const sidx = tileIdx(sx, sy);
          if (world.tileKind[sidx] === matchKind && world.tileDir[sidx] === uiState.dir) {
            this._pushLine(tx + 0.5, ty + 0.5, sx + 0.5, sy + 0.5, 0.14, this._rgba(250, 204, 21, 210));
            break;
          }
        }
      }
      this._drawGhostEntity(uiState.tool, tx, ty, uiState.dir, ok, uiState.toolRecipeId);
    } else if (uiState.hoverTile && uiState.tool === 'deconstruct') {
      const tx = uiState.hoverTile.x, ty = uiState.hoverTile.y;
      this._push(tx + 0.5, ty + 0.5, 1.0, 1.0, 0, uvWhite, this._rgba(239, 68, 68, 85));
      this._push(tx + 0.5, ty + 0.5, 1.04, 1.04, 0, atlas.uv('frame'), this._rgba(239, 68, 68, 240));
    } else if (uiState.hoverTile && inBounds(uiState.hoverTile.x, uiState.hoverTile.y)) {
      const tx = uiState.hoverTile.x, ty = uiState.hoverTile.y;
      this._push(tx + 0.5, ty + 0.5, 1.02, 1.02, 0, atlas.uv('frame'), this._rgba(255, 255, 255, 100));
    }

    this._flush();
  }

  _drawGhostEntity(kind, x, y, dir, ok, recipeId) {
    const atlas = this.atlas;
    const tint = ok ? this._rgba(120, 255, 170, 165) : this._rgba(255, 95, 95, 165);
    const fp = getFootprint(kind, dir);
    let cx = x + fp.w * 0.5, cy = y + fp.h * 0.5;
    let rot = 0;
    let key = ENTITY_SPECS[kind].key;
    if (kind === ENT_BELT) { key = 'belt_s_0'; rot = dir * Math.PI * 0.5; }
    else if (kind === ENT_BELT2) { key = 'belt2_s_0'; rot = dir * Math.PI * 0.5; }
    else if (kind === ENT_UG_IN) { key = 'ug_in'; rot = dir * Math.PI * 0.5; }
    else if (kind === ENT_UG_OUT) { key = 'ug_out'; rot = dir * Math.PI * 0.5; }
    else if (kind === ENT_UG2_IN) { key = 'ug2_in'; rot = dir * Math.PI * 0.5; }
    else if (kind === ENT_UG2_OUT) { key = 'ug2_out'; rot = dir * Math.PI * 0.5; }
    else if (isSplitterKind(kind)) {
      key = isFastTier(kind) ? 'splitter2' : 'splitter';
      const rd = DIR_RIGHT[dir];
      cx = x + 0.5 + DX[rd] * 0.5;
      cy = y + 0.5 + DY[rd] * 0.5;
      rot = dir * Math.PI * 0.5;
      this._push(cx, cy, 2.0, 1.0, rot, atlas.uv(key), tint);
      this._push(cx + DX[dir] * 0.55, cy + DY[dir] * 0.55, 0.55, 0.55, rot, atlas.uv('arrow'), tint);
      return;
    } else if (kind === ENT_DRILL) { rot = dir * Math.PI * 0.5; }
    else if (kind === ENT_INSERTER) { key = 'ins_base'; }
    else if (kind === ENT_FAST_INSERTER) { key = 'fast_ins_base'; }

    this._push(cx, cy, fp.w, fp.h, rot, atlas.uv(key), tint);
    if (isInserterKind(kind)) {
      // Show pickup & drop arrows clearly!
      const aRot = dir * Math.PI * 0.5;
      this._push(cx + DX[dir] * 0.9, cy + DY[dir] * 0.9, 0.48, 0.48, aRot, atlas.uv('arrow'), this._rgba(74, 222, 128, 225));
      this._push(cx - DX[dir] * 0.9, cy - DY[dir] * 0.9, 0.36, 0.36, aRot, atlas.uv('circle'), this._rgba(250, 204, 21, 215));
    }
    if (kind === ENT_ASSEMBLER && recipeId && RECIPE_BY_ID[recipeId]) {
      const oid = RECIPE_BY_ID[recipeId].outIds[0];
      this._push(cx, cy, 0.72, 0.72, 0, atlas.uv(`item_${ITEMS[oid].id}`), this._rgba(255, 255, 255, 200));
    }
  }

  // Minimal Canvas 2D fallback (only if browser lacks WebGL2)
  _render2DFallback(world, cam, uiState) {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#252b26';
    ctx.fillRect(0, 0, this.viewW, this.viewH);
    const z = cam.zoom;
    const ox = this.viewW * 0.5 - cam.x * z;
    const oy = this.viewH * 0.5 - cam.y * z;
    const atlas = this.atlas;

    const blit = (name, cx, cy, w, h, rot = 0) => {
      const r = atlas.rect(name);
      ctx.save();
      ctx.translate(ox + cx * z, oy + cy * z);
      if (rot) ctx.rotate(rot);
      ctx.drawImage(atlas.canvas, r[0], r[1], r[2], r[3], -w * z * 0.5, -h * z * 0.5, w * z, h * z);
      ctx.restore();
    };

    const x0 = Math.max(0, Math.floor(cam.x - this.viewW * 0.5 / z - 1));
    const y0 = Math.max(0, Math.floor(cam.y - this.viewH * 0.5 / z - 1));
    const x1 = Math.min(GRID_W - 1, Math.ceil(cam.x + this.viewW * 0.5 / z + 1));
    const y1 = Math.min(GRID_H - 1, Math.ceil(cam.y + this.viewH * 0.5 / z + 1));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = tileIdx(x, y);
        const ok = world.oreKind[idx];
        if (ok) blit(`ore_${ok}`, x + 0.5, y + 0.5, 1, 1);
        const k = world.tileKind[idx];
        if (isBeltKind(k)) blit(isFastTier(k) ? 'belt2_s_0' : 'belt_s_0', x + 0.5, y + 0.5, 1, 1, world.tileDir[idx] * Math.PI * 0.5);
      }
    }
    const xy = this.tmpXY;
    for (const L of world.lines) {
      if (L.count === 0) continue;
      let lead = L.len - L.frontGap;
      let si = L.segs.length - 1;
      for (let k = 0; k < L.count; k++) {
        const p = (L.head + k) % L.cap;
        const c = lead - 32;
        while (si > 0 && c < L.segs[si].start) si--;
        const sg = L.segs[si];
        if (!sg.ug && sg.x >= x0 && sg.x <= x1 && sg.y >= y0 && sg.y <= y1) {
          computeItemWorldPos(sg, c - sg.start, L.lane, xy);
          blit(`item_${ITEMS[L.items[p]].id}`, xy[0], xy[1], 0.42, 0.42);
        }
        if (k < L.count - 1) lead = lead - ITEM_LEN - L.gaps[(L.head + k + 1) % L.cap];
      }
    }
    for (const e of world.entities) {
      if (!e || isBeltKind(e.kind)) continue;
      if (e.x < x0 - 2 || e.x > x1 + 2 || e.y < y0 - 2 || e.y > y1 + 2) continue;
      const fp = getFootprint(e.kind, e.dir);
      const key = e.kind === ENT_INSERTER ? 'ins_base' : e.kind === ENT_FAST_INSERTER ? 'fast_ins_base' : ENTITY_SPECS[e.kind].key;
      blit(key, e.x + fp.w * 0.5, e.y + fp.h * 0.5, fp.w, fp.h);
    }
    void uiState;
  }
}
