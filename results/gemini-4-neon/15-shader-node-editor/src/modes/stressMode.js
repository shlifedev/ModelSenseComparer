// ?stress=1 500-Node Performance Mode & Live Frame-Time HUD.
// Opens a 500-node graph, plots real-time frame time (avg, p95, max, FPS) on a
// sparkline HUD with a 16.67ms (60fps) target line, and supports automated drag testing.

import { createStressGraph500 } from '../core/presets.js';

export class StressController {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.samples = new Float32Array(120);
    this.sampleIdx = 0;
    this.sampleCount = 0;
    this.hudEl = null;
    this.sparkCanvas = null;
    this.sparkCtx = null;
    this.autoDrag = false;
    this.dragPhase = 0;
    this.dragOrigPos = new Map();
    this.lastHudUpdate = 0;
  }

  start() {
    this.active = true;
    const doc = createStressGraph500();
    this.app.store.loadDoc(doc, true);
    this.app.canvasView.fitToView(40);
    // Zoom in slightly so users see rich nodes & live thumbnails clearly while all 500 live in graph
    this.app.canvasView.zoom = Math.max(this.app.canvasView.zoom, 0.48);
    this.app.canvasView.panX = 160;
    this.app.canvasView.panY = 260;

    this._mountHud();
    this.sampleIdx = 0;
    this.sampleCount = 0;
  }

  stop() {
    this.active = false;
    this.autoDrag = false;
    if (this.hudEl) {
      this.hudEl.remove();
      this.hudEl = null;
    }
  }

  _mountHud() {
    if (this.hudEl) this.hudEl.remove();
    const el = document.createElement('div');
    el.className = 'stress-hud';
    el.innerHTML = `
      <div class="stress-head">
        <span class="mode-pill warn">STRESS 500</span>
        <span class="stress-counts"></span>
        <button type="button" class="btn tiny" id="stress-autodrag">자동 드래그 테스트</button>
      </div>
      <div class="stress-metrics">
        <div class="metric"><span class="m-lbl">FPS</span><span class="m-val" id="st-fps">--</span></div>
        <div class="metric"><span class="m-lbl">평균</span><span class="m-val" id="st-avg">--</span></div>
        <div class="metric"><span class="m-lbl">P95</span><span class="m-val" id="st-p95">--</span></div>
        <div class="metric"><span class="m-lbl">최대</span><span class="m-val" id="st-max">--</span></div>
      </div>
      <canvas class="stress-spark" width="260" height="48"></canvas>
      <div class="stress-foot">녹색 점선 = 16.67ms (60fps 목표) · 자유롭게 노드를 드래그해 보세요</div>
    `;
    document.body.appendChild(el);
    this.hudEl = el;
    this.countsEl = el.querySelector('.stress-counts');
    this.fpsEl = el.querySelector('#st-fps');
    this.avgEl = el.querySelector('#st-avg');
    this.p95El = el.querySelector('#st-p95');
    this.maxEl = el.querySelector('#st-max');
    this.sparkCanvas = el.querySelector('.stress-spark');
    this.sparkCtx = this.sparkCanvas.getContext('2d');

    const btn = el.querySelector('#stress-autodrag');
    btn.onclick = () => {
      this.toggleAutoDrag();
      btn.textContent = this.autoDrag ? '드래그 중지' : '자동 드래그 테스트';
      btn.classList.toggle('primary', this.autoDrag);
    };
  }

  toggleAutoDrag() {
    this.autoDrag = !this.autoDrag;
    this.dragOrigPos.clear();
    if (this.autoDrag) {
      // Select 30 nodes and move them smoothly every frame to prove 60fps during heavy drag
      const nodes = this.app.store.scope.nodes.slice(0, 30);
      this.app.store.selectedNodeIds = new Set(nodes.map(n => n.id));
      for (const n of nodes) this.dragOrigPos.set(n.id, { x: n.x, y: n.y });
      this.dragPhase = 0;
    }
  }

  recordFrame(frameMs, now) {
    if (!this.active) return;

    if (this.autoDrag && this.dragOrigPos.size) {
      this.dragPhase += frameMs * 0.004;
      const ox = Math.cos(this.dragPhase) * 65;
      const oy = Math.sin(this.dragPhase) * 45;
      for (const n of this.app.store.scope.nodes) {
        const base = this.dragOrigPos.get(n.id);
        if (base) {
          n.x = Math.round(base.x + ox);
          n.y = Math.round(base.y + oy);
        }
      }
    }

    const clamped = Math.min(200, Math.max(0.1, frameMs));
    this.samples[this.sampleIdx] = clamped;
    this.sampleIdx = (this.sampleIdx + 1) % this.samples.length;
    this.sampleCount = Math.min(this.samples.length, this.sampleCount + 1);

    if (now - this.lastHudUpdate < 100) return;
    this.lastHudUpdate = now;

    const arr = [];
    for (let i = 0; i < this.sampleCount; i++) arr.push(this.samples[i]);
    const sorted = [...arr].sort((a, b) => a - b);
    const avg = arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] || avg;
    const max = sorted[sorted.length - 1] || avg;
    const fps = 1000 / Math.max(1, avg);

    const nodeCount = this.app.store.scope.nodes.length;
    const edgeCount = this.app.store.scope.edges.length;
    this.countsEl.textContent = `${nodeCount} 노드 · ${edgeCount} 연결선`;
    this.fpsEl.textContent = fps.toFixed(1);
    this.fpsEl.style.color = fps >= 55 ? '#34d399' : fps >= 40 ? '#fbbf24' : '#f87171';
    this.avgEl.textContent = `${avg.toFixed(2)}ms`;
    this.p95El.textContent = `${p95.toFixed(2)}ms`;
    this.maxEl.textContent = `${max.toFixed(1)}ms`;

    window.__stressStats = {
      nodes: nodeCount,
      edges: edgeCount,
      fps: Number(fps.toFixed(1)),
      avgMs: Number(avg.toFixed(2)),
      p95Ms: Number(p95.toFixed(2)),
      maxMs: Number(max.toFixed(2)),
      samples: this.sampleCount,
      autoDrag: this.autoDrag,
    };

    this._drawSparkline();
  }

  _drawSparkline() {
    const ctx = this.sparkCtx;
    const w = this.sparkCanvas.width;
    const h = this.sparkCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 0, w, h);

    const maxScale = 34; // ms top of graph
    // 16.67ms (60fps) dashed target line
    const y60 = h - (16.67 / maxScale) * h;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, y60);
    ctx.lineTo(w, y60);
    ctx.stroke();
    ctx.setLineDash([]);

    const n = this.sampleCount;
    if (!n) return;
    const barW = w / this.samples.length;
    for (let i = 0; i < n; i++) {
      const idx = (this.sampleIdx - n + i + this.samples.length) % this.samples.length;
      const ms = this.samples[idx];
      const bh = Math.min(h, (ms / maxScale) * h);
      ctx.fillStyle = ms <= 17.5 ? '#38bdf8' : ms <= 25 ? '#fbbf24' : '#ef4444';
      ctx.fillRect(i * barW, h - bh, Math.max(1.2, barW - 0.6), bh);
    }
  }
}
