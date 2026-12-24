// High-performance WebGL2 Instanced RTS Renderer.
// Renders terrain, 1,000+ interpolated units, turrets, buildings, resources, projectiles,
// particles, selection rings, health bars, and bilinear Fog of War in ~4 draw calls (<2ms)!

import {
  MAP_W, MAP_H, MAP_TILES, TILE_FP,
  FOG_VISIBLE, FOG_EXPLORED,
  RES_CRYSTAL, U_RAILWALKER, U_ARTILLERY, B_TURRET,
  PROJ_BULLET, PROJ_LANCE, PROJ_FLAME, PROJ_RAIL, PROJ_SHELL, PROJ_TURRET,
  UNIT_DEFS, BUILDING_DEFS,
} from '../sim/constants.js';
import { FP_ONE, TILE_PX, ANGLE_COUNT } from '../sim/fixed.js';

const MAX_INSTANCES = 12288;
const FLOATS_PER_INST = 13; // x, y, w, h, rot, u, v, uw, vh, r, g, b, a
const MAX_PARTICLES = 1024;
const TWO_PI = Math.PI * 2;
const ANG_TO_RAD = TWO_PI / ANGLE_COUNT;
const INV_FP = 1 / FP_ONE;

const QUAD_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
uniform vec2 uCamPos;
uniform vec2 uViewSize;
uniform float uZoom;
uniform vec2 uWorldSize;
out vec2 vUv;
void main() {
  vUv = aPos;
  vec2 worldPos = aPos * uWorldSize;
  vec2 screen = (worldPos - uCamPos) * uZoom + uViewSize * 0.5;
  vec2 ndc = (screen / uViewSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}
`;

const TERRAIN_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
out vec4 outColor;
void main() {
  outColor = texture(uTex, vUv);
}
`;

const FOG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uFog;
out vec4 outColor;
void main() {
  // uFog stores 0.0 (unexplored), 0.5 (explored shroud), 1.0 (visible)
  float f = texture(uFog, vUv).r;
  float alpha = 0.0;
  if (f < 0.5) {
    alpha = mix(0.92, 0.52, f * 2.0);
  } else {
    alpha = mix(0.52, 0.0, (f - 0.5) * 2.0);
  }
  outColor = vec4(0.03, 0.05, 0.08, alpha);
}
`;

const INST_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner; // -0.5..0.5
layout(location = 1) in vec4 aPosSize; // x, y, w, h
layout(location = 2) in float aRot;
layout(location = 3) in vec4 aUvRect;  // u, v, uw, vh
layout(location = 4) in vec4 aColor;   // r, g, b, a

uniform vec2 uCamPos;
uniform vec2 uViewSize;
uniform float uZoom;

out vec2 vUv;
out vec4 vColor;

void main() {
  float c = cos(aRot);
  float s = sin(aRot);
  vec2 local = aCorner * aPosSize.zw;
  vec2 rotated = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
  vec2 worldPos = aPosSize.xy + rotated;
  vec2 screen = (worldPos - uCamPos) * uZoom + uViewSize * 0.5;
  vec2 ndc = (screen / uViewSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
  vUv = aUvRect.xy + (aCorner + 0.5) * aUvRect.zw;
  vColor = aColor;
}
`;

const INST_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vColor;
uniform sampler2D uAtlas;
out vec4 outColor;
void main() {
  vec4 tex = texture(uAtlas, vUv);
  outColor = tex * vColor;
  if (outColor.a < 0.01) discard;
}
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error('Shader compile failed: ' + log);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error('Program link failed: ' + gl.getProgramInfoLog(prog));
  }
  return prog;
}

function lerpAngleRad(prevA, currA, alpha) {
  let diff = (currA - prevA) & 1023;
  if (diff >= 512) diff -= 1024;
  return (prevA + diff * alpha) * ANG_TO_RAD;
}

export class WebGLRenderer {
  constructor(canvas, atlas, terrainCanvas) {
    this.canvas = canvas;
    this.atlas = atlas;
    this.sprites = atlas.sprites;

    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;

    this.terrainProg = createProgram(gl, QUAD_VS, TERRAIN_FS);
    this.fogProg = createProgram(gl, QUAD_VS, FOG_FS);
    this.instProg = createProgram(gl, INST_VS, INST_FS);

    // Full-quad VAO (0..1)
    this.quadVao = gl.createVertexArray();
    gl.bindVertexArray(this.quadVao);
    const qBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Instanced sprite VAO
    this.instVao = gl.createVertexArray();
    gl.bindVertexArray(this.instVao);
    const cBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -0.5, -0.5, 0.5, -0.5, -0.5, 0.5,
      -0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
    ]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.instData = new Float32Array(MAX_INSTANCES * FLOATS_PER_INST);
    this.instCount = 0;
    this.instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.instData.byteLength, gl.DYNAMIC_DRAW);

    const stride = FLOATS_PER_INST * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 20);
    gl.vertexAttribDivisor(3, 1);

    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, stride, 36);
    gl.vertexAttribDivisor(4, 1);

    gl.bindVertexArray(null);

    // Textures
    this.terrainTex = this._uploadCanvasTex(terrainCanvas, true);
    this.atlasTex = this._uploadCanvasTex(atlas.canvas, true);

    // Fog texture (128x128 R8)
    this.fogBytes = new Uint8Array(MAP_TILES);
    this.fogTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fogTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, MAP_W, MAP_H, 0, gl.RED, gl.UNSIGNED_BYTE, this.fogBytes);

    // Cache uniform locations
    this.uTerrain = {
      camPos: gl.getUniformLocation(this.terrainProg, 'uCamPos'),
      viewSize: gl.getUniformLocation(this.terrainProg, 'uViewSize'),
      zoom: gl.getUniformLocation(this.terrainProg, 'uZoom'),
      worldSize: gl.getUniformLocation(this.terrainProg, 'uWorldSize'),
    };
    this.uFog = {
      camPos: gl.getUniformLocation(this.fogProg, 'uCamPos'),
      viewSize: gl.getUniformLocation(this.fogProg, 'uViewSize'),
      zoom: gl.getUniformLocation(this.fogProg, 'uZoom'),
      worldSize: gl.getUniformLocation(this.fogProg, 'uWorldSize'),
    };
    this.uInst = {
      camPos: gl.getUniformLocation(this.instProg, 'uCamPos'),
      viewSize: gl.getUniformLocation(this.instProg, 'uViewSize'),
      zoom: gl.getUniformLocation(this.instProg, 'uZoom'),
    };

    // Pooled cosmetic particle arrays (zero GC allocations!)
    this.ptAlive = new Uint8Array(MAX_PARTICLES);
    this.ptX = new Float32Array(MAX_PARTICLES);
    this.ptY = new Float32Array(MAX_PARTICLES);
    this.ptVx = new Float32Array(MAX_PARTICLES);
    this.ptVy = new Float32Array(MAX_PARTICLES);
    this.ptSize = new Float32Array(MAX_PARTICLES);
    this.ptLife = new Float32Array(MAX_PARTICLES);
    this.ptMaxLife = new Float32Array(MAX_PARTICLES);
    this.ptR = new Float32Array(MAX_PARTICLES);
    this.ptG = new Float32Array(MAX_PARTICLES);
    this.ptB = new Float32Array(MAX_PARTICLES);
    this.ptCursor = 0;

    // Instant laser/beam visual trails
    this.beams = [];

    this.backend = 'WebGL2';
    this._lastFogTick = -1;
    this._lastFogMode = -99;
  }

  _uploadCanvasTex(srcCanvas, mipmap) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    if (mipmap) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  updateTerrainTexture(terrainCanvas) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.terrainTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, terrainCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  spawnParticle(x, y, vx, vy, size, life, r, g, b) {
    const i = this.ptCursor;
    this.ptCursor = (i + 1) & (MAX_PARTICLES - 1);
    this.ptAlive[i] = 1;
    this.ptX[i] = x;
    this.ptY[i] = y;
    this.ptVx[i] = vx;
    this.ptVy[i] = vy;
    this.ptSize[i] = size;
    this.ptLife[i] = life;
    this.ptMaxLife[i] = life;
    this.ptR[i] = r;
    this.ptG[i] = g;
    this.ptB[i] = b;
  }

  ingestSimEvents(events) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const x = ev.x * INV_FP;
      const y = ev.y * INV_FP;
      if (ev.type === 'fire') {
        if (ev.style === PROJ_LANCE && ev.tx !== undefined) {
          this.beams.push({
            x0: x, y0: y, x1: ev.tx * INV_FP, y1: ev.ty * INV_FP,
            life: 0.14, maxLife: 0.14,
            r: ev.team === 0 ? 0.45 : 1.0, g: ev.team === 0 ? 0.92 : 0.45, b: ev.team === 0 ? 1.0 : 0.35, w: 3.5,
          });
        } else {
          this.spawnParticle(x, y, 0, 0, 14, 0.1, 1.0, 0.9, 0.55);
        }
      } else if (ev.type === 'explode') {
        const rad = ev.big ? 68 : Math.max(24, (ev.radius * INV_FP) * 1.15);
        this.spawnParticle(x, y, 0, 0, rad, ev.big ? 0.45 : 0.25, 1.0, 0.65, 0.25);
        const count = ev.big ? 10 : 3;
        for (let k = 0; k < count; k++) {
          const ang = ((k * 1.9 + i * 0.7) % TWO_PI);
          const spd = 30 + (k & 3) * 28;
          this.spawnParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, ev.big ? 22 : 12, 0.3, 1.0, 0.48, 0.15);
        }
      } else if (ev.type === 'hit') {
        this.spawnParticle(x, y, 0, 0, 13, 0.12, 1.0, 0.88, 0.5);
      } else if (ev.type === 'die') {
        const isBlue = ev.team === 0;
        this.spawnParticle(x, y, 0, 0, 26, 0.28, 1.0, 0.55, 0.2);
        this.spawnParticle(x, y, 16, -18, 12, 0.24, isBlue ? 0.35 : 1.0, isBlue ? 0.8 : 0.3, isBlue ? 1.0 : 0.35);
        this.spawnParticle(x, y, -18, 14, 12, 0.24, 1.0, 0.78, 0.3);
      }
    }
  }

  stepParticles(dt) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.ptAlive[i]) continue;
      this.ptLife[i] -= dt;
      if (this.ptLife[i] <= 0) {
        this.ptAlive[i] = 0;
        continue;
      }
      this.ptX[i] += this.ptVx[i] * dt;
      this.ptY[i] += this.ptVy[i] * dt;
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
  }

  _push(x, y, w, h, rot, uv, r, g, b, a) {
    if (this.instCount >= MAX_INSTANCES) return;
    let o = this.instCount * FLOATS_PER_INST;
    const d = this.instData;
    d[o] = x; d[o + 1] = y; d[o + 2] = w; d[o + 3] = h;
    d[o + 4] = rot;
    d[o + 5] = uv.u; d[o + 6] = uv.v; d[o + 7] = uv.uw; d[o + 8] = uv.vh;
    d[o + 9] = r; d[o + 10] = g; d[o + 11] = b; d[o + 12] = a;
    this.instCount++;
  }

  render(sim, cam, alpha, selection, viewTeam) {
    const gl = this.gl;
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    gl.viewport(0, 0, vw, vh);
    gl.clearColor(0.04, 0.07, 0.11, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const worldW = MAP_W * TILE_PX;
    const worldH = MAP_H * TILE_PX;

    // 1. Draw Terrain Quad
    gl.useProgram(this.terrainProg);
    gl.bindVertexArray(this.quadVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.terrainTex);
    gl.uniform2f(this.uTerrain.camPos, cam.x, cam.y);
    gl.uniform2f(this.uTerrain.viewSize, vw, vh);
    gl.uniform1f(this.uTerrain.zoom, cam.zoom);
    gl.uniform2f(this.uTerrain.worldSize, worldW, worldH);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Compute camera frustum cull bounds in world px (with generous margin)
    const halfW = (vw * 0.5) / cam.zoom + 128;
    const halfH = (vh * 0.5) / cam.zoom + 128;
    const minX = cam.x - halfW;
    const maxX = cam.x + halfW;
    const minY = cam.y - halfH;
    const maxY = cam.y + halfH;

    const fog = (viewTeam >= 0 && sim.enableFog) ? sim.fog[viewTeam] : null;
    const sp = this.sprites;
    this.instCount = 0;

    // 2. Pack Resources (visible or explored!)
    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r]) continue;
      const rx = sim.rX[r] * INV_FP;
      const ry = sim.rY[r] * INV_FP;
      if (rx < minX || rx > maxX || ry < minY || ry > maxY) continue;
      if (fog && fog[sim.rTileY[r] * MAP_W + sim.rTileX[r]] === 0) continue;
      const uv = sim.rType[r] === RES_CRYSTAL ? sp.crystal : sp.geyser;
      const sz = sim.rType[r] === RES_CRYSTAL ? 34 : 52;
      this._push(rx, ry, sz, sz, 0, uv, 1, 1, 1, 1);
    }

    // 3. Pack Buildings
    const bSel = selection.buildings;
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b]) continue;
      const bx = sim.bX[b] * INV_FP;
      const by = sim.bY[b] * INV_FP;
      if (bx < minX || bx > maxX || by < minY || by > maxY) continue;
      const bTeam = sim.bTeam[b];
      if (fog && bTeam !== viewTeam) {
        const fState = fog[sim.bTileY[b] * MAP_W + sim.bTileX[b]];
        if (fState === 0) continue;
      }
      const def = BUILDING_DEFS[sim.bType[b]];
      const sizePx = def.size * TILE_PX;

      // Ground shadow
      this._push(bx + 4, by + 6, sizePx * 1.12, sizePx * 1.12, 0, sp.shadow, 1, 1, 1, 0.85);
      // Selection ring
      if (bSel.has(b)) {
        const isOwn = bTeam === viewTeam || viewTeam < 0;
        this._push(bx, by, sizePx * 1.16, sizePx * 1.16, 0, sp.ring, isOwn ? 0.2 : 1.0, isOwn ? 1.0 : 0.25, isOwn ? 0.45 : 0.25, 0.92);
      }
      const built = sim.bBuilt[b];
      const a = built ? 1.0 : 0.65;
      const tint = built ? 1.0 : 0.85;
      this._push(bx, by, sizePx, sizePx, 0, sp.building[bTeam][sim.bType[b]], tint, tint, 1.0, a);

      if (sim.bType[b] === B_TURRET && built) {
        this._push(bx, by, 42, 42, sim.bAngle[b] * ANG_TO_RAD, sp.bTurret[bTeam], 1, 1, 1, 1);
      }

      // Building HP / Build progress bar
      const hp = sim.bHp[b];
      if (hp < def.maxHp || bSel.has(b) || !built) {
        const bw = sizePx * 0.82;
        const barY = by - sizePx * 0.56;
        this._push(bx, barY, bw + 2, 7, 0, sp.white, 0.05, 0.08, 0.12, 0.85);
        const ratio = Math.max(0, Math.min(1, hp / def.maxHp));
        const hr = ratio > 0.5 ? (1 - ratio) * 2 : 1;
        const hg = ratio > 0.5 ? 0.95 : ratio * 1.8;
        this._push(bx - bw * 0.5 + bw * ratio * 0.5, barY, bw * ratio, 4.5, 0, sp.white, hr, hg, 0.2, 0.95);
        if (!built) {
          const pr = Math.min(1, sim.bBuildProg[b] / def.buildTicks);
          this._push(bx - bw * 0.5 + bw * pr * 0.5, barY + 6, bw * pr, 3.5, 0, sp.white, 0.25, 0.82, 1.0, 0.95);
        } else if (sim.bQueueCount[b] > 0 && (bTeam === viewTeam || viewTeam < 0)) {
          const qType = sim.bQueueType[b * 8];
          const pr = Math.min(1, sim.bQueueProg[b] / UNIT_DEFS[qType].buildTicks);
          this._push(bx - bw * 0.5 + bw * pr * 0.5, barY + 6, bw * pr, 3.5, 0, sp.white, 0.95, 0.85, 0.25, 0.95);
        }
      }
    }

    // 4. Pack Units (with smooth fixed-tick render interpolation!)
    const uSel = selection.units;
    const uAlive = sim.uAlive;
    const uTeam = sim.uTeam;
    const uType = sim.uType;
    const uX = sim.uX;
    const uY = sim.uY;
    const uPrevX = sim.uPrevX;
    const uPrevY = sim.uPrevY;
    const uAngle = sim.uAngle;
    const uPrevAngle = sim.uPrevAngle;
    const uTurretAngle = sim.uTurretAngle;
    const uPrevTurretAngle = sim.uPrevTurretAngle;
    const uHp = sim.uHp;

    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!uAlive[u]) continue;
      const team = uTeam[u];
      const wx = (uPrevX[u] + (uX[u] - uPrevX[u]) * alpha) * INV_FP;
      const wy = (uPrevY[u] + (uY[u] - uPrevY[u]) * alpha) * INV_FP;
      if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;

      if (fog && team !== viewTeam) {
        const tx = Math.max(0, Math.min(MAP_W - 1, uX[u] >> 13));
        const ty = Math.max(0, Math.min(MAP_H - 1, uY[u] >> 13));
        if (fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }

      const ut = uType[u];
      const def = UNIT_DEFS[ut];
      const sprSize = (def.radius * INV_FP) * 2.55;
      const rot = lerpAngleRad(uPrevAngle[u], uAngle[u], alpha);

      // Shadow
      this._push(wx + 2, wy + 3, sprSize * 0.95, sprSize * 0.95, 0, sp.shadow, 1, 1, 1, 0.72);

      // Selection ring
      const isSel = uSel.has(u);
      if (isSel) {
        const own = team === viewTeam || viewTeam < 0;
        this._push(wx, wy, sprSize * 1.1, sprSize * 1.1, 0, sp.ring, own ? 0.2 : 1.0, own ? 1.0 : 0.3, own ? 0.45 : 0.3, 0.95);
      }

      // Main unit body
      const flash = sim.uAttackFlash[u] > 0 ? 1.2 : 1.0;
      this._push(wx, wy, sprSize, sprSize, rot, sp.unit[team][ut], flash, flash, flash, 1.0);

      // Independent turret for Railwalker / Artillery
      if (ut === U_RAILWALKER || ut === U_ARTILLERY) {
        const tRot = lerpAngleRad(uPrevTurretAngle[u], uTurretAngle[u], alpha);
        this._push(wx, wy, sprSize, sprSize, tRot, sp.turret[team][ut], flash, flash, flash, 1.0);
      }

      // Carrying resource glow indicator for Harvester
      if (sim.uCarryAmt[u] > 0) {
        const isCrys = sim.uCarryType[u] === RES_CRYSTAL;
        this._push(wx + Math.cos(rot) * 7, wy + Math.sin(rot) * 7, 7, 7, 0, sp.glow, isCrys ? 0.25 : 0.3, isCrys ? 0.95 : 1.0, isCrys ? 1.0 : 0.45, 0.95);
      }

      // Crisp HP bar (shown when selected or damaged)
      const hp = uHp[u];
      if (isSel || hp < def.maxHp) {
        const bw = sprSize * 0.85;
        const barY = wy - sprSize * 0.56;
        const ratio = Math.max(0, Math.min(1, hp / def.maxHp));
        this._push(wx, barY, bw + 1.5, 4.2, 0, sp.white, 0.05, 0.08, 0.12, 0.82);
        const hr = ratio > 0.5 ? (1 - ratio) * 2 : 1.0;
        const hg = ratio > 0.5 ? 0.95 : ratio * 1.85;
        this._push(wx - bw * 0.5 + bw * ratio * 0.5, barY, bw * ratio, 2.6, 0, sp.white, hr, hg, 0.18, 0.96);
      }
    }

    // 5. Pack Projectiles
    for (let p = 0; p < sim.projHighWater; p++) {
      if (!sim.pAlive[p]) continue;
      const px = (sim.pPrevX[p] + (sim.pX[p] - sim.pPrevX[p]) * alpha) * INV_FP;
      const py = (sim.pPrevY[p] + (sim.pY[p] - sim.pPrevY[p]) * alpha) * INV_FP;
      if (px < minX || px > maxX || py < minY || py > maxY) continue;
      if (fog) {
        const tx = Math.max(0, Math.min(MAP_W - 1, sim.pX[p] >> 13));
        const ty = Math.max(0, Math.min(MAP_H - 1, sim.pY[p] >> 13));
        if (fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }
      const rot = Math.atan2(sim.pTargetY[p] - sim.pY[p], sim.pTargetX[p] - sim.pX[p]);
      const st = sim.pStyle[p];
      if (st === PROJ_SHELL) {
        this._push(px, py, 16, 7, rot, sp.bolt, 1.0, 0.72, 0.25, 1.0);
      } else if (st === PROJ_RAIL) {
        this._push(px, py, 28, 5, rot, sp.bolt, sim.pTeam[p] === 0 ? 0.45 : 1.0, 0.92, 1.0, 1.0);
      } else if (st === PROJ_FLAME) {
        this._push(px, py, 20, 20, rot, sp.glow, 1.0, 0.52, 0.12, 0.92);
      } else if (st === PROJ_TURRET) {
        this._push(px, py, 18, 4.5, rot, sp.bolt, 1.0, 0.95, 0.4, 1.0);
      } else {
        this._push(px, py, 12, 3.2, rot, sp.bolt, sim.pTeam[p] === 0 ? 0.65 : 1.0, sim.pTeam[p] === 0 ? 0.92 : 0.65, 0.45, 0.95);
      }
    }

    // 6. Pack Instant Energy Beams (Lancers)
    for (let i = 0; i < this.beams.length; i++) {
      const bm = this.beams[i];
      const mx = (bm.x0 + bm.x1) * 0.5;
      const my = (bm.y0 + bm.y1) * 0.5;
      const dx = bm.x1 - bm.x0;
      const dy = bm.y1 - bm.y0;
      const len = Math.hypot(dx, dy);
      const rot = Math.atan2(dy, dx);
      const a = Math.max(0, bm.life / bm.maxLife);
      this._push(mx, my, len, bm.w, rot, sp.bolt, bm.r, bm.g, bm.b, a);
    }

    // 7. Pack Particles & Explosions
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.ptAlive[i]) continue;
      const px = this.ptX[i];
      const py = this.ptY[i];
      if (px < minX || px > maxX || py < minY || py > maxY) continue;
      const t = Math.max(0, this.ptLife[i] / this.ptMaxLife[i]);
      const sz = this.ptSize[i] * (1.25 - t * 0.4);
      this._push(px, py, sz, sz, 0, sp.glow, this.ptR[i], this.ptG[i], this.ptB[i], t * 0.92);
    }

    // Draw all instances in ONE single GPU draw call!
    if (this.instCount > 0) {
      gl.useProgram(this.instProg);
      gl.bindVertexArray(this.instVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform2f(this.uInst.camPos, cam.x, cam.y);
      gl.uniform2f(this.uInst.viewSize, vw, vh);
      gl.uniform1f(this.uInst.zoom, cam.zoom);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instData.subarray(0, this.instCount * FLOATS_PER_INST));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.instCount);
    }

    // 8. Draw Fog of War Quad (only when viewing a specific team's fog)
    if (fog) {
      if (this._lastFogTick !== sim.tick || this._lastFogMode !== viewTeam) {
        const fb = this.fogBytes;
        for (let i = 0; i < MAP_TILES; i++) {
          const s = fog[i];
          fb[i] = s === FOG_VISIBLE ? 255 : s === FOG_EXPLORED ? 128 : 0;
        }
        gl.bindTexture(gl.TEXTURE_2D, this.fogTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAP_W, MAP_H, gl.RED, gl.UNSIGNED_BYTE, fb);
        this._lastFogTick = sim.tick;
        this._lastFogMode = viewTeam;
      }
      gl.useProgram(this.fogProg);
      gl.bindVertexArray(this.quadVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fogTex);
      gl.uniform2f(this.uFog.camPos, cam.x, cam.y);
      gl.uniform2f(this.uFog.viewSize, vw, vh);
      gl.uniform1f(this.uFog.zoom, cam.zoom);
      gl.uniform2f(this.uFog.worldSize, worldW, worldH);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }
}
