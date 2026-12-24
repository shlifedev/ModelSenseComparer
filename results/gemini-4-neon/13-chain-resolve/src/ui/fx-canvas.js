// Layered HTML5 Canvas Visual FX Renderer overlaid pixel-perfectly on the 5x5 Conduit Lattice.
// Draws causal energy beams (parallel branches simultaneously!), lightning arcs, wormhole curves,
// fusion/supernova shockwaves, Breath Hold convergence tendrils, Detonation bursts, and floating delta labels.

import { CATEGORY_COLORS } from './icons.js';

export class FxCanvas {
  constructor(canvasEl, boardGridEl) {
    this.canvas = canvasEl;
    this.boardEl = boardGridEl;
    this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.beams = [];
    this.rings = [];
    this.particles = [];
    this.popups = [];
    this.breathState = null; // { progress, activeCells[], durationMs, elapsedMs }
    this.shakeMs = 0;
    this.shakeAmp = 0;
    this.cellCenters = new Array(25).fill(null);
    this.popupStagger = new Map();
  }

  resize() {
    if (!this.canvas || !this.boardEl) return;
    const rect = this.boardEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;

    const cells = this.boardEl.querySelectorAll('[data-cell-index]');
    for (let i = 0; i < cells.length; i++) {
      const idx = Number(cells[i].dataset.cellIndex);
      const cr = cells[i].getBoundingClientRect();
      this.cellCenters[idx] = {
        x: cr.left - rect.left + cr.width / 2,
        y: cr.top - rect.top + cr.height / 2,
        w: cr.width,
        h: cr.height,
      };
    }
  }

  getCellPos(cellIdx) {
    if (cellIdx === null || cellIdx === undefined || cellIdx < 0 || cellIdx >= 25) {
      return { x: this.width / 2, y: this.height / 2, w: 60, h: 60 };
    }
    if (!this.cellCenters[cellIdx]) this.resize();
    return this.cellCenters[cellIdx] || { x: this.width / 2, y: this.height / 2, w: 60, h: 60 };
  }

  clearAll() {
    this.beams = [];
    this.rings = [];
    this.particles = [];
    this.popups = [];
    this.breathState = null;
    this.shakeMs = 0;
    this.shakeAmp = 0;
    this.popupStagger.clear();
    if (this.ctx) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  spawnWaveFx(wave, speedMult = 1, activeHeatCells = []) {
    if (!this.ctx) return;
    if (!this.width) this.resize();

    const lifeScale = speedMult >= 4 ? 0.52 : speedMult >= 2 ? 0.72 : 1.0;

    if (wave.phase === 'breath') {
      const lit = [];
      for (let i = 0; i < activeHeatCells.length; i++) {
        if (activeHeatCells[i] > 0) lit.push(i);
      }
      this.breathState = {
        elapsedMs: 0,
        durationMs: Math.max(180, wave.durationMs / Math.max(1, speedMult)),
        cells: lit.length > 0 ? lit : [12],
      };
      return;
    }

    if (wave.phase === 'detonate') {
      this.breathState = null;
      this.triggerDetonationBurst();
      return;
    }

    if (wave.phase === 'epilogue') {
      this.breathState = null;
      return;
    }

    const events = wave.events;
    this.popupStagger.clear();

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const col = (CATEGORY_COLORS[ev.category] || CATEGORY_COLORS.chain).main;
      const dest = this.getCellPos(ev.cell);

      // Causal beam from parent cell -> destination cell
      if (ev.fromCell !== null && ev.fromCell !== undefined && ev.cell !== null && ev.cell !== undefined && ev.fromCell !== ev.cell) {
        const src = this.getCellPos(ev.fromCell);
        this.beams.push({
          x1: src.x,
          y1: src.y,
          x2: dest.x,
          y2: dest.y,
          color: col,
          style: ev.beamStyle || 'conduit',
          age: 0,
          ttl: Math.max(160, 460 * lifeScale),
        });
      }

      // Impact ring + burst particles at active node
      if (ev.cell !== null && ev.cell !== undefined) {
        const isBig = ev.kind === 'FUSION' || ev.kind === 'SUPERNOVA';
        this.rings.push({
          x: dest.x,
          y: dest.y,
          r0: dest.w * 0.22,
          r1: isBig ? dest.w * 2.1 : dest.w * 0.85,
          color: isBig ? '#fef08a' : col,
          lineWidth: isBig ? 4.5 : 2.4,
          age: 0,
          ttl: Math.max(170, (isBig ? 620 : 380) * lifeScale),
        });

        const pCount = isBig ? 18 : ev.kind === 'IGNITE' ? 12 : 5;
        for (let p = 0; p < pCount; p++) {
          const ang = (Math.PI * 2 * p) / pCount + (ev.seq % 7) * 0.3;
          const spd = (isBig ? 170 : 85) + ((p * 37 + ev.seq * 13) % 70);
          this.particles.push({
            x: dest.x,
            y: dest.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: isBig ? 3.2 : 2.1,
            color: isBig ? '#fde047' : col,
            age: 0,
            ttl: Math.max(180, (isBig ? 560 : 320) * lifeScale),
          });
        }

        if (isBig) {
          this.shakeMs = 220;
          this.shakeAmp = ev.kind === 'SUPERNOVA' ? 6 : 4.5;
        }

        // Floating crisp delta popup with per-cell stagger
        if (ev.delta && ev.delta.label && ev.kind !== 'IGNITE') {
          const stackIdx = this.popupStagger.get(ev.cell) || 0;
          this.popupStagger.set(ev.cell, stackIdx + 1);
          this.popups.push({
            x: dest.x + (stackIdx % 2 === 0 ? 0 : 12),
            y: dest.y - dest.h * 0.25 - stackIdx * 18,
            text: ev.delta.label,
            color: isBig ? '#fef08a' : col,
            isBig,
            age: 0,
            ttl: Math.max(360, (isBig ? 1050 : 720) * lifeScale),
          });
        }
      }
    }

    // Keep pools bounded during blazing 4x chains
    if (this.beams.length > 90) this.beams.splice(0, this.beams.length - 90);
    if (this.particles.length > 180) this.particles.splice(0, this.particles.length - 180);
    if (this.popups.length > 36) this.popups.splice(0, this.popups.length - 36);
  }

  triggerDetonationBurst() {
    if (!this.width) this.resize();
    const cx = this.width / 2;
    const cy = this.height / 2;
    this.shakeMs = 360;
    this.shakeAmp = 7.5;

    const ringColors = ['#fef08a', '#e879f9', '#38bdf8'];
    ringColors.forEach((color, idx) => {
      this.rings.push({
        x: cx,
        y: cy,
        r0: 14,
        r1: Math.max(this.width, this.height) * (0.68 + idx * 0.14),
        color,
        lineWidth: 5 - idx,
        age: -idx * 55,
        ttl: 760,
      });
    });

    for (let i = 0; i < 42; i++) {
      const ang = (Math.PI * 2 * i) / 42;
      const spd = 120 + (i % 5) * 65;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + (i % 3),
        color: ringColors[i % ringColors.length],
        age: 0,
        ttl: 720,
      });
    }
  }

  // Highlight causal dependency arrows statically when inspecting a wave via the Replay Scrubber
  drawStaticInspectWave(wave, allEventsMap) {
    if (!this.ctx) return;
    if (!this.width) this.resize();
    this.clearAll();
    if (!wave) return;
    for (let i = 0; i < wave.events.length; i++) {
      const ev = wave.events[i];
      const col = (CATEGORY_COLORS[ev.category] || CATEGORY_COLORS.chain).main;
      if (ev.fromCell !== null && ev.fromCell !== undefined && ev.cell !== null && ev.cell !== undefined && ev.fromCell !== ev.cell) {
        const src = this.getCellPos(ev.fromCell);
        const dst = this.getCellPos(ev.cell);
        this.beams.push({
          x1: src.x,
          y1: src.y,
          x2: dst.x,
          y2: dst.y,
          color: col,
          style: ev.beamStyle || 'conduit',
          age: 120,
          ttl: 999999,
        });
      }
      if (ev.cell !== null && ev.cell !== undefined && ev.delta && ev.delta.label) {
        const dst = this.getCellPos(ev.cell);
        this.popups.push({
          x: dst.x,
          y: dst.y - dst.h * 0.28,
          text: ev.delta.label,
          color: col,
          isBig: ev.kind === 'FUSION' || ev.kind === 'SUPERNOVA',
          age: 50,
          ttl: 999999,
        });
      }
    }
    this.render(0);
  }

  render(dtMs) {
    if (!this.ctx || !this.width) return;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle capped screen shake
    if (this.shakeMs > 0) {
      this.shakeMs = Math.max(0, this.shakeMs - dtMs);
      const decay = this.shakeMs / 360;
      const sx = (Math.sin(this.shakeMs * 0.14) * this.shakeAmp) * decay;
      const sy = (Math.cos(this.shakeMs * 0.19) * this.shakeAmp) * decay;
      ctx.translate(sx, sy);
    }

    // 1. Breath Hold (숨 멈춤) inward convergence tendrils & vacuum vignette
    if (this.breathState) {
      this.breathState.elapsedMs += dtMs;
      const p = Math.min(1, this.breathState.elapsedMs / this.breathState.durationMs);
      const cx = this.width / 2;
      const cy = this.height / 2;

      // Vignette tightening inward
      const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, this.width * 0.7);
      grad.addColorStop(0, `rgba(232, 121, 249, ${0.18 * p})`);
      grad.addColorStop(0.55, `rgba(10, 14, 28, ${0.28 * p})`);
      grad.addColorStop(1, `rgba(4, 6, 14, ${0.58 * p})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Inward energy threads pulling from every lit cell to center core!
      const eased = 1 - Math.pow(1 - p, 3);
      ctx.save();
      for (let i = 0; i < this.breathState.cells.length; i++) {
        const pos = this.getCellPos(this.breathState.cells[i]);
        const headX = pos.x + (cx - pos.x) * eased;
        const headY = pos.y + (cy - pos.y) * eased;
        const tailX = pos.x + (cx - pos.x) * Math.max(0, eased - 0.35);
        const tailY = pos.y + (cy - pos.y) * Math.max(0, eased - 0.35);

        ctx.strokeStyle = `rgba(240, 171, 252, ${0.25 + 0.65 * p})`;
        ctx.lineWidth = 1.6 + p * 1.6;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(headX, headY);
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(headX, headY, 2.5 + p * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pulsing core singularity orb contracting tightly before detonation!
      const orbR = Math.max(6, 36 * (1 - p * 0.72));
      const orbGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, orbR * 2.2);
      orbGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      orbGrad.addColorStop(0.4, 'rgba(232, 121, 249, 0.75)');
      orbGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, orbR * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Causal Beams & Arcs
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dtMs;
      if (b.age >= b.ttl) {
        this.beams.splice(i, 1);
        continue;
      }
      const t = b.age / b.ttl;
      const alpha = b.ttl > 99999 ? 0.9 : Math.max(0, 1 - t);
      const travel = b.ttl > 99999 ? 1 : Math.min(1, t * 2.4);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.lineCap = 'round';

      if (b.style === 'wormhole') {
        const mx = (b.x1 + b.x2) / 2;
        const my = (b.y1 + b.y2) / 2 - 38;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.quadraticCurveTo(mx, my, b.x2, b.y2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (b.style === 'lightning') {
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        const steps = 4;
        for (let s = 1; s < steps; s++) {
          const frac = s / steps;
          const jitter = ((s % 2 === 0 ? 1 : -1) * 9);
          const dx = b.x2 - b.x1;
          const dy = b.y2 - b.y1;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          ctx.lineTo(b.x1 + dx * frac + nx * jitter, b.y1 + dy * frac + ny * jitter);
        }
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      } else {
        ctx.lineWidth = b.style === 'supernova' || b.style === 'fusion' ? 4.2 : 2.8;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x1 + (b.x2 - b.x1) * travel, b.y1 + (b.y2 - b.y1) * travel);
        ctx.stroke();

        // Bright white pulse core traveling along beam
        const hx = b.x1 + (b.x2 - b.x1) * travel;
        const hy = b.y1 + (b.y2 - b.y1) * travel;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hx, hy, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Expanding Shockwave Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dtMs;
      if (r.age < 0) continue;
      if (r.age >= r.ttl) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.ttl;
      const eased = 1 - Math.pow(1 - t, 3);
      const rad = r.r0 + (r.r1 - r.r0) * eased;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * (1 - t * 0.6));
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Particles
    const dtSec = dtMs / 1000;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dtMs;
      if (p.age >= p.ttl) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vx *= 0.94;
      p.vy *= 0.94;
      const alpha = Math.max(0, 1 - p.age / p.ttl);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Floating Crisp Delta Popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dtMs;
      if (pop.age >= pop.ttl) {
        this.popups.splice(i, 1);
        continue;
      }
      const t = pop.ttl > 99999 ? 0.2 : pop.age / pop.ttl;
      const rise = pop.ttl > 99999 ? 0 : t * 26;
      const alpha = pop.ttl > 99999 ? 1 : t < 0.72 ? 1 : Math.max(0, (1 - t) / 0.28);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = pop.isBig
        ? '700 13px ui-monospace, SFMono-Regular, Menlo, sans-serif'
        : '700 11px ui-monospace, SFMono-Regular, Menlo, sans-serif';
      const tw = ctx.measureText(pop.text).width;
      const padX = 7;
      const bh = pop.isBig ? 22 : 19;
      const bx = Math.max(4, Math.min(this.width - tw - padX * 2 - 4, pop.x - tw / 2 - padX));
      const by = Math.max(4, pop.y - rise - bh / 2);

      // Pill backdrop for ultra-high readability even at 4x rapid-fire!
      ctx.fillStyle = 'rgba(7, 11, 22, 0.88)';
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = pop.isBig ? 1.6 : 1.1;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(bx, by, tw + padX * 2, bh, 6);
      } else {
        ctx.rect(bx, by, tw + padX * 2, bh);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pop.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pop.text, bx + (tw + padX * 2) / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }
  }
}
