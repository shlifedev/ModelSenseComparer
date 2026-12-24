// Shared single-WebGL2-context Node Preview Atlas Renderer.
// Renders live 64x64 previews for visible nodes into a 1024x1024 offscreen atlas
// (16x16 = 256 tile slots) with strict per-frame time budgeting so 500 nodes run at 60fps.

import { compileNodePreview } from '../core/compiler.js';

const TILE_SIZE = 64;
const GRID_DIM = 16; // 16x16 = 256 tiles in 1024x1024 atlas
const MAX_TILES = GRID_DIM * GRID_DIM;

const THUMB_VS = `#version 300 es
precision mediump float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`;

export class NodeThumbnailAtlas {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = TILE_SIZE * GRID_DIM;
    this.canvas.height = TILE_SIZE * GRID_DIM;
    this.gl = this.canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    this.available = !!this.gl;
    this.tileSize = TILE_SIZE;
    this.revision = 0;

    // nodeKey (scopeId:nodeId) -> { slot, hash, isAnimated, renderedRev, error, lastUsed }
    this.entries = new Map();
    // fragmentSource -> { program, uTimeLoc, ok }
    this.progCache = new Map();
    this.freeSlots = [];
    for (let i = MAX_TILES - 1; i >= 0; i--) this.freeSlots.push(i);
    this.clock = 0;
    this.animCursor = 0;

    if (this.available) {
      const gl = this.gl;
      this.vao = gl.createVertexArray();
      this.vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(this.vs, THUMB_VS);
      gl.compileShader(this.vs);
      gl.clearColor(0.08, 0.1, 0.14, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  invalidateAll() {
    this.revision++;
  }

  _allocSlot() {
    if (this.freeSlots.length) return this.freeSlots.pop();
    // Evict least-recently-used entry
    let oldestKey = null;
    let oldestTick = Infinity;
    for (const [k, ent] of this.entries.entries()) {
      if (ent.lastUsed < oldestTick) {
        oldestTick = ent.lastUsed;
        oldestKey = k;
      }
    }
    if (oldestKey !== null) {
      const slot = this.entries.get(oldestKey).slot;
      this.entries.delete(oldestKey);
      return slot;
    }
    return 0;
  }

  _getProgram(fsSource) {
    let cached = this.progCache.get(fsSource);
    if (cached) return cached;
    const gl = this.gl;
    // Cap program cache to avoid unbounded GPU memory on edits
    if (this.progCache.size > 160) {
      const firstKey = this.progCache.keys().next().value;
      const old = this.progCache.get(firstKey);
      if (old?.program) gl.deleteProgram(old.program);
      this.progCache.delete(firstKey);
    }
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSource);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      gl.deleteShader(fs);
      cached = { program: null, uTimeLoc: null, ok: false };
      this.progCache.set(fsSource, cached);
      return cached;
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, this.vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      cached = { program: null, uTimeLoc: null, ok: false };
      this.progCache.set(fsSource, cached);
      return cached;
    }
    cached = {
      program: prog,
      uTimeLoc: gl.getUniformLocation(prog, 'uTime'),
      ok: true,
    };
    this.progCache.set(fsSource, cached);
    return cached;
  }

  _renderSlot(slot, progInfo, time) {
    const gl = this.gl;
    const col = slot % GRID_DIM;
    const row = Math.floor(slot / GRID_DIM);
    const x = col * TILE_SIZE;
    // Flip Y so Canvas2D drawImage reads upright without extra transform
    const y = (GRID_DIM - 1 - row) * TILE_SIZE;
    gl.viewport(x, y, TILE_SIZE, TILE_SIZE);
    gl.scissor(x, y, TILE_SIZE, TILE_SIZE);
    gl.enable(gl.SCISSOR_TEST);
    gl.useProgram(progInfo.program);
    if (progInfo.uTimeLoc) gl.uniform1f(progInfo.uTimeLoc, time);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  /**
   * Update thumbnails for currently visible nodes within a strict time budget
   * so rendering 500 nodes never drops below 60fps.
   */
  updateVisible(doc, scopeId, visibleNodeIds, time, budgetMs = 2.0) {
    if (!this.available || !visibleNodeIds.length) return;
    const start = performance.now();
    this.clock++;
    let compiledThisFrame = 0;
    const animatedList = [];

    const maxCompile = doc.nodes.length > 120 ? 1 : 2;
    for (const nodeId of visibleNodeIds) {
      const key = `${scopeId || 'root'}:${nodeId}`;
      let ent = this.entries.get(key);
      if (ent) ent.lastUsed = this.clock;

      const needsRecompile = !ent || ent.renderedRev !== this.revision;
      if (needsRecompile) {
        if (compiledThisFrame >= maxCompile || performance.now() - start > budgetMs) continue;
        const compiled = compileNodePreview(doc, scopeId, nodeId);
        if (!compiled) continue;
        compiledThisFrame++;
        const progInfo = this._getProgram(compiled.fragmentSource);
        if (!ent) {
          ent = {
            slot: this._allocSlot(),
            fs: compiled.fragmentSource,
            isAnimated: compiled.isAnimated,
            renderedRev: this.revision,
            error: !progInfo.ok,
            lastUsed: this.clock,
          };
          this.entries.set(key, ent);
        } else {
          ent.fs = compiled.fragmentSource;
          ent.isAnimated = compiled.isAnimated;
          ent.renderedRev = this.revision;
          ent.error = !progInfo.ok;
        }
        if (progInfo.ok) {
          this._renderSlot(ent.slot, progInfo, time);
        }
      } else if (ent.isAnimated && !ent.error) {
        animatedList.push(ent);
      }
    }

    // Round-robin animate visible time-dependent thumbnails within remaining budget
    if (animatedList.length) {
      const count = Math.min(animatedList.length, 14);
      for (let i = 0; i < count; i++) {
        if (performance.now() - start > budgetMs) break;
        const ent = animatedList[(this.animCursor + i) % animatedList.length];
        const progInfo = this.progCache.get(ent.fs);
        if (progInfo?.ok) {
          this._renderSlot(ent.slot, progInfo, time);
        }
      }
      this.animCursor = (this.animCursor + count) % Math.max(1, animatedList.length);
    }
  }

  /**
   * Return atlas source rect `{ sx, sy, sw, sh, error }` for a node, or null if not yet rendered.
   */
  getTileRect(scopeId, nodeId) {
    const ent = this.entries.get(`${scopeId || 'root'}:${nodeId}`);
    if (!ent) return null;
    const col = ent.slot % GRID_DIM;
    const row = Math.floor(ent.slot / GRID_DIM);
    return {
      sx: col * TILE_SIZE,
      sy: row * TILE_SIZE,
      sw: TILE_SIZE,
      sh: TILE_SIZE,
      error: ent.error,
    };
  }
}
