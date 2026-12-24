// ?inspect=1 Real-time Physics & Gesture Telemetry HUD:
// Shows gesture arbitrator state, live velocity vector arrow + projected landing point,
// active spring table (value, target, velocity, k, c, zeta), and frame-time sparkline.

export class InspectHud {
  constructor(app) {
    this.app = app;
    this.mounted = false;
    this.collapsed = false;
    this.frameHistory = new Float32Array(72);
    this.frameIdx = 0;
    this.frameCount = 0;
    this._lastTextUpdate = 0;
  }

  mount() {
    if (this.mounted) return;
    this.mounted = true;

    // Transparent vector canvas spanning #app
    this.vecCanvas = document.createElement('canvas');
    this.vecCanvas.className = 'inspect-vector-canvas';
    this.app.appEl.appendChild(this.vecCanvas);
    this.vecCtx = this.vecCanvas.getContext('2d');

    // Telemetry panel
    this.panelEl = document.createElement('aside');
    this.panelEl.className = 'inspect-hud';
    this.panelEl.innerHTML = `
      <div class="inspect-head">
        <span class="inspect-badge">INSPECT</span>
        <span class="inspect-state" data-f="state">idle</span>
        <button type="button" class="inspect-toggle" title="접기/펼치기">▾</button>
      </div>
      <div class="inspect-body">
        <div class="inspect-row">
          <span class="inspect-k">제스처</span>
          <span class="inspect-v" data-f="reason">-</span>
        </div>
        <div class="inspect-row">
          <span class="inspect-k">속도 벡터</span>
          <span class="inspect-v mono" data-f="vel">0, 0 px/s</span>
        </div>
        <div class="inspect-row">
          <span class="inspect-k">프레임</span>
          <span class="inspect-v mono" data-f="frame">16.7ms · 60fps</span>
        </div>
        <canvas class="inspect-spark" width="216" height="30"></canvas>
        <div class="inspect-springs-title">활성 스프링 (x → target · v · k/c)</div>
        <div class="inspect-springs mono" data-f="springs">정지 상태</div>
      </div>
    `;
    this.app.appEl.appendChild(this.panelEl);

    this.stateEl = this.panelEl.querySelector('[data-f="state"]');
    this.reasonEl = this.panelEl.querySelector('[data-f="reason"]');
    this.velEl = this.panelEl.querySelector('[data-f="vel"]');
    this.frameEl = this.panelEl.querySelector('[data-f="frame"]');
    this.springsEl = this.panelEl.querySelector('[data-f="springs"]');
    this.sparkCanvas = this.panelEl.querySelector('.inspect-spark');
    this.sparkCtx = this.sparkCanvas.getContext('2d');

    const toggleBtn = this.panelEl.querySelector('.inspect-toggle');
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.collapsed = !this.collapsed;
      this.panelEl.classList.toggle('is-collapsed', this.collapsed);
      toggleBtn.textContent = this.collapsed ? '▸' : '▾';
    });

    this.resize();
  }

  resize() {
    if (!this.mounted) return;
    const rect = this.app.appEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.vecCanvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.vecCanvas.height = Math.max(1, Math.round(rect.height * dpr));
    this.vecCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  update(dtMs) {
    if (!this.mounted) return;
    this.frameHistory[this.frameIdx] = dtMs;
    this.frameIdx = (this.frameIdx + 1) % this.frameHistory.length;
    this.frameCount++;

    this._drawVectorOverlay();

    const now = performance.now();
    if (now - this._lastTextUpdate < 50) return;
    this._lastTextUpdate = now;

    const arb = this.app.arbitrator;
    this.stateEl.textContent = `${arb.state} (${arb.activePointers.size}p)`;
    this.stateEl.dataset.active = arb.state !== 'idle' ? '1' : '0';
    this.reasonEl.textContent = arb.reason || '대기 중';

    const { vx, vy } = arb.velocity;
    const mag = Math.hypot(vx, vy);
    this.velEl.textContent = `(${Math.round(vx)}, ${Math.round(vy)}) |${Math.round(mag)}| px/s`;

    // Frame timing stats
    const n = Math.min(this.frameCount, this.frameHistory.length);
    let sum = 0;
    const sorted = [];
    for (let i = 0; i < n; i++) {
      sum += this.frameHistory[i];
      sorted.push(this.frameHistory[i]);
    }
    sorted.sort((a, b) => a - b);
    const avg = n > 0 ? sum / n : 16.67;
    const p95 = n > 0 ? sorted[Math.min(n - 1, Math.floor(n * 0.95))] : 16.67;
    const fps = Math.min(120, Math.round(1000 / Math.max(1, avg)));
    this.frameEl.textContent = `${dtMs.toFixed(1)}ms · ${fps}fps · p95 ${p95.toFixed(1)}ms`;

    this._drawSparkline();

    // Active springs readout
    const springs = this.app.getAllActiveSprings();
    if (!springs.length) {
      this.springsEl.textContent = '활성 스프링 없음 (정지)';
    } else {
      const lines = springs.slice(0, 6).map((s) => {
        const valStr = Math.abs(s.value) < 10 ? s.value.toFixed(2) : Math.round(s.value);
        const tgtStr = Math.abs(s.target) < 10 ? s.target.toFixed(2) : Math.round(s.target);
        const velStr = Math.abs(s.velocity) < 10 ? s.velocity.toFixed(1) : Math.round(s.velocity);
        return `${s.name.padEnd(11, ' ')} ${String(valStr).padStart(5, ' ')}→${String(tgtStr).padEnd(5, ' ')} v:${String(velStr).padStart(5, ' ')} ζ:${s.zeta.toFixed(2)}`;
      });
      this.springsEl.textContent = lines.join('\n');
    }
  }

  _drawSparkline() {
    const ctx = this.sparkCtx;
    const w = this.sparkCanvas.width;
    const h = this.sparkCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // 16.67ms baseline
    const lineY = h - (16.67 / 40) * h;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(w, lineY);
    ctx.stroke();

    const len = this.frameHistory.length;
    const barW = w / len;
    for (let i = 0; i < len; i++) {
      const idx = (this.frameIdx + i) % len;
      const ms = this.frameHistory[idx];
      if (!ms) continue;
      const bh = Math.min(h, (ms / 40) * h);
      ctx.fillStyle = ms <= 19 ? '#4be39a' : ms <= 28 ? '#f7c948' : '#ff5e6c';
      ctx.fillRect(i * barW, h - bh, Math.max(1.5, barW - 0.8), bh);
    }
  }

  _drawVectorOverlay() {
    const ctx = this.vecCtx;
    const rect = this.app.appEl.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);

    const arb = this.app.arbitrator;
    if (arb.activePointers.size === 0) return;

    // Draw active touch circles
    for (const [, p] of arb.activePointers.entries()) {
      ctx.strokeStyle = 'rgba(75, 227, 154, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw velocity vector arrow from primary pointer
    if (arb.pointerAnchor) {
      const { x, y } = arb.pointerAnchor;
      const { vx, vy } = arb.velocity;
      const mag = Math.hypot(vx, vy);
      if (mag > 25) {
        const scale = 0.085;
        const ex = x + Math.max(-130, Math.min(130, vx * scale));
        const ey = y + Math.max(-130, Math.min(130, vy * scale));
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Arrowhead
        const ang = Math.atan2(ey - y, ex - x);
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 9 * Math.cos(ang - 0.45), ey - 9 * Math.sin(ang - 0.45));
        ctx.lineTo(ex - 9 * Math.cos(ang + 0.45), ey - 9 * Math.sin(ang + 0.45));
        ctx.closePath();
        ctx.fill();
      }

      // Projected landing point indicator
      if (arb.projected) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(105, 195, 255, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(arb.projected.x, arb.projected.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#69c3ff';
        ctx.beginPath();
        ctx.arc(arb.projected.x, arb.projected.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
