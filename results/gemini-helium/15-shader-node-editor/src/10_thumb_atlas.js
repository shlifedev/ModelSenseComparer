/* =====================================================================
 * 10_thumb_atlas.js — Single Shared WebGL2 Offscreen Thumbnail Atlas
 *   Renders live GLSL ES 3.00 previews for visible nodes into a 16x16 atlas
 *   (256 tiles x 64px) using a single WebGL2 context + LRU program cache.
 *   Enforces a strict per-frame ms budget so 500-node drag stays at 60fps.
 * ===================================================================== */
(function (SGE) {
  'use strict';

  const TILE = 64;
  const COLS = 16;
  const MAX_TILES = COLS * COLS; // 256 visible slots

  const THUMB_VERT = `#version 300 es
precision mediump float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

  class ThumbAtlas {
    constructor() {
      this.canvas = document.createElement('canvas');
      this.canvas.width = COLS * TILE;
      this.canvas.height = COLS * TILE;
      this.gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
      this.enabled = !!this.gl;

      this.nodeSlots = new Map(); // nodeKey -> { slot, sx, sy, exprKey, prog, isTime, dirty, lastUsed, failed }
      this.freeSlots = [];
      for (let i = MAX_TILES - 1; i >= 0; i--) this.freeSlots.push(i);

      this.progCache = new Map(); // exprKey -> { prog, uTime, failed, refs }
      this.lastGraphVersion = -1;
      this.rrCursor = 0;
      this.updatesThisFrame = 0;

      if (this.gl) {
        const gl = this.gl;
        this.vao = gl.createVertexArray();
        this.vs = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(this.vs, THUMB_VERT);
        gl.compileShader(this.vs);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.clearColor(0.08, 0.09, 0.12, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    }

    invalidateAll() {
      for (const entry of this.nodeSlots.values()) {
        entry.dirty = true;
      }
    }

    /**
     * Mark previews needing recompilation after graph topology/param changes.
     */
    syncGraph(scope, rootGraph) {
      if (!this.enabled) return;
      const alive = new Set();
      for (const n of scope.nodes || []) {
        if (n.showPreview === false || n.collapsed) continue;
        const key = (scope.id || 'root') + '::' + n.id;
        alive.add(key);
        const existing = this.nodeSlots.get(key);
        if (existing) {
          existing.needsRecompile = true;
        }
      }
      // Reclaim slots for removed nodes
      for (const [k, entry] of this.nodeSlots.entries()) {
        if (!alive.has(k)) {
          this.freeSlots.push(entry.slot);
          this.nodeSlots.delete(k);
        }
      }
    }

    _getOrCompileProg(exprKey, fragSrc) {
      const hit = this.progCache.get(exprKey);
      if (hit) return hit;

      // Simple LRU cap to avoid unbounded GPU programs
      if (this.progCache.size > 220) {
        const firstKey = this.progCache.keys().next().value;
        const old = this.progCache.get(firstKey);
        if (old && old.prog) this.gl.deleteProgram(old.prog);
        this.progCache.delete(firstKey);
      }

      const gl = this.gl;
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, fragSrc);
      gl.compileShader(fs);
      if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
        gl.deleteShader(fs);
        const fail = { prog: null, uTime: null, failed: true };
        this.progCache.set(exprKey, fail);
        return fail;
      }
      const prog = gl.createProgram();
      gl.attachShader(prog, this.vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        const fail = { prog: null, uTime: null, failed: true };
        this.progCache.set(exprKey, fail);
        return fail;
      }
      const rec = {
        prog,
        uTime: gl.getUniformLocation(prog, 'uTime'),
        failed: false,
      };
      this.progCache.set(exprKey, rec);
      return rec;
    }

    _allocSlot(key) {
      if (this.freeSlots.length > 0) return this.freeSlots.pop();
      // Evict oldest used slot
      let oldestKey = null;
      let oldestTime = Infinity;
      for (const [k, v] of this.nodeSlots.entries()) {
        if (v.lastUsed < oldestTime) {
          oldestTime = v.lastUsed;
          oldestKey = k;
        }
      }
      if (oldestKey) {
        const slot = this.nodeSlots.get(oldestKey).slot;
        this.nodeSlots.delete(oldestKey);
        return slot;
      }
      return -1;
    }

    /**
     * Render visible node thumbnails within strict `budgetMs` time budget.
     * Skips shader recompilation while `isDragging` is true for locked 60fps dragging.
     */
    updateVisible(visibleNodes, scope, rootGraph, timeSec, isDragging, budgetMs = 3.5) {
      this.updatesThisFrame = 0;
      if (!this.enabled || !visibleNodes.length) return;
      const gl = this.gl;
      const now = performance.now();
      const deadline = now + (isDragging ? 0.8 : budgetMs);

      gl.bindVertexArray(this.vao);
      gl.enable(gl.SCISSOR_TEST);

      const n = visibleNodes.length;
      const start = this.rrCursor % n;
      for (let i = 0; i < n; i++) {
        if (performance.now() > deadline && this.updatesThisFrame >= 2) {
          this.rrCursor = (start + i) % n;
          break;
        }
        const node = visibleNodes[(start + i) % n];
        const key = (scope.id || 'root') + '::' + node.id;
        let entry = this.nodeSlots.get(key);
        if (!entry) {
          if (isDragging) continue; // Don't stall mid-drag allocating new shaders
          const slot = this._allocSlot(key);
          if (slot < 0) break;
          entry = {
            slot,
            sx: (slot % COLS) * TILE,
            sy: Math.floor(slot / COLS) * TILE,
            exprKey: null,
            progRec: null,
            isTime: false,
            dirty: true,
            needsRecompile: true,
            lastUsed: now,
          };
          this.nodeSlots.set(key, entry);
        }
        entry.lastUsed = now;

        if (!isDragging && entry.needsRecompile) {
          const spec = SGE.compileNodePreview(scope, rootGraph, node.id, null);
          entry.needsRecompile = false;
          if (!spec) {
            entry.progRec = { failed: true, prog: null };
            entry.isTime = false;
            entry.dirty = false;
            continue;
          }
          if (spec.key !== entry.exprKey) {
            entry.exprKey = spec.key;
            entry.progRec = this._getOrCompileProg(spec.key, spec.frag);
            entry.isTime = spec.isTime;
            entry.dirty = true;
          }
        }

        const shouldDraw = entry.progRec && !entry.progRec.failed && (entry.dirty || (entry.isTime && !isDragging));
        if (!shouldDraw) continue;

        const glY = (COLS - 1 - Math.floor(entry.slot / COLS)) * TILE;
        gl.viewport(entry.sx, glY, TILE, TILE);
        gl.scissor(entry.sx, glY, TILE, TILE);
        gl.useProgram(entry.progRec.prog);
        if (entry.progRec.uTime) gl.uniform1f(entry.progRec.uTime, timeSec);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        entry.dirty = false;
        this.updatesThisFrame++;
      }

      gl.disable(gl.SCISSOR_TEST);
      gl.bindVertexArray(null);
    }

    /**
     * Fast 2D canvas blit of node preview tile (microseconds).
     * Returns true if a valid tile was drawn.
     */
    drawNodeTile(ctx2d, scope, node, dx, dy, dw, dh) {
      if (!this.enabled) return false;
      const key = (scope.id || 'root') + '::' + node.id;
      const entry = this.nodeSlots.get(key);
      if (!entry || !entry.progRec || entry.progRec.failed) return false;
      // Note: WebGL canvas Y=0 is bottom; drawImage uses Y=0 at top, matching our glY inversion!
      ctx2d.drawImage(this.canvas, entry.sx, entry.sy, TILE, TILE, dx, dy, dw, dh);
      return true;
    }

    isNodeFailed(scope, node) {
      const key = (scope.id || 'root') + '::' + node.id;
      const entry = this.nodeSlots.get(key);
      return !!(entry && entry.progRec && entry.progRec.failed);
    }
  }

  SGE.ThumbAtlas = ThumbAtlas;
})((window.SGE = window.SGE || {}));
