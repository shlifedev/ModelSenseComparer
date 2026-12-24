(function (App) {
  'use strict';

  const TRACKS = [
    { id: 'phase', label: '동작 구간', color: '#f5b841' },
    { id: 'hitstop', label: '히트스톱', color: '#ff5e3a' },
    { id: 'camera', label: '셰이크·줌·슬로', color: '#fb923c' },
    { id: 'body', label: '플래시·경직·진동', color: '#f43f5e' },
    { id: 'vfx', label: '스미어·파편·링', color: '#38bdf8' },
    { id: 'audio', label: '타격음·저음·피치', color: '#a78bfa' },
    { id: 'feel', label: '전진·넉백·버퍼', color: '#22c55e' },
  ];

  const LABEL_COL_W = 104;
  const VISIBLE_FRAMES = 100;

  class TimelineView {
    constructor(canvas, onSelectIndex) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onSelectIndex = onSelectIndex;
      this.dragging = false;
      this.lastHistoryLen = 0;
      this.windowStart = 0;

      this.bindEvents();
    }

    bindEvents() {
      const pick = (clientX) => {
        const rect = this.canvas.getBoundingClientRect();
        const localX = clientX - rect.left - LABEL_COL_W;
        const gridW = Math.max(1, rect.width - LABEL_COL_W - 8);
        if (localX < 0 || this.lastHistoryLen <= 0) return;
        const ratio = Math.max(0, Math.min(0.9999, localX / gridW));
        const count = Math.min(VISIBLE_FRAMES, this.lastHistoryLen);
        const offset = Math.floor(ratio * count);
        const idx = Math.max(0, Math.min(this.lastHistoryLen - 1, this.windowStart + offset));
        if (this.onSelectIndex) this.onSelectIndex(idx);
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        this.dragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        pick(e.clientX);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (this.dragging) pick(e.clientX);
      });
      this.canvas.addEventListener('pointerup', (e) => {
        this.dragging = false;
        try {
          this.canvas.releasePointerCapture(e.pointerId);
        } catch (_) {}
      });
    }

    render(history, selectedIdx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(100, Math.floor(rect.height));

      if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
        this.canvas.width = Math.floor(w * dpr);
        this.canvas.height = Math.floor(h * dpr);
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Clear background
      ctx.fillStyle = '#0e131c';
      ctx.fillRect(0, 0, w, h);

      const headerH = 18;
      const trackH = (h - headerH - 4) / TRACKS.length;
      const gridW = Math.max(1, w - LABEL_COL_W - 8);

      const len = history.length;
      this.lastHistoryLen = len;
      const count = Math.min(VISIBLE_FRAMES, len);
      const start = Math.max(0, len - count);
      this.windowStart = start;

      const cellW = gridW / Math.max(1, count);

      // Draw track labels & subtle stripes
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      for (let t = 0; t < TRACKS.length; t++) {
        const y = headerH + t * trackH;
        ctx.fillStyle = t % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y, w, trackH);

        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'left';
        ctx.fillText(TRACKS[t].label, 8, y + trackH * 0.5);

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Label divider
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.beginPath();
      ctx.moveTo(LABEL_COL_W, 0);
      ctx.lineTo(LABEL_COL_W, h);
      ctx.stroke();

      // Render each frame column
      for (let i = 0; i < count; i++) {
        const idx = start + i;
        const snap = history[idx];
        const ev = snap.event;
        const x = LABEL_COL_W + i * cellW;
        const cw = Math.max(1.5, cellW - 0.8);

        // Frame ruler ticks every 10 frames
        if (ev.frame % 10 === 0) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
          ctx.font = '600 9px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`F${ev.frame}`, x + 1, 9);

          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.beginPath();
          ctx.moveTo(x, headerH);
          ctx.lineTo(x, h);
          ctx.stroke();
        }

        // Track 0: Action Phase (Anticipation / Active / Recovery / Dash)
        if (ev.phase && ev.phase !== 'idle') {
          const pm = App.Render.PHASE_META[ev.phase];
          ctx.fillStyle = pm ? pm.color : '#64748b';
          ctx.fillRect(x, headerH + 2, cw, trackH - 4);
        }

        // Track 1: Hitstop
        if (ev.hitstop) {
          ctx.fillStyle = '#ff5e3a';
          ctx.fillRect(x, headerH + trackH + 2, cw, trackH - 4);
        }

        // Track 2: Camera (Shake + Zoom + SlowMo)
        const y2 = headerH + trackH * 2;
        if (ev.timeScale < 0.96) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.fillRect(x, y2 + 1, cw, trackH - 2);
        }
        if (ev.shakePx > 0.4) {
          const barH = Math.min(trackH - 3, Math.max(3, (ev.shakePx / 24) * (trackH - 3)));
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(x, y2 + trackH - 2 - barH, cw, barH);
        }
        if (ev.zoomDelta > 0.008) {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(x, y2 + 2, cw, 3);
        }

        // Track 3: Hit Flash / Squash / Vibrate / Stagger
        const y3 = headerH + trackH * 3;
        if (ev.enemyStagger) {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
          ctx.fillRect(x, y3 + 2, cw, trackH - 4);
        }
        if (ev.hitVibrate) {
          ctx.fillStyle = '#fb7185';
          ctx.fillRect(x, y3 + trackH * 0.45, cw, trackH * 0.45);
        }
        if (ev.hitFlash) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y3 + 2, cw, Math.max(3, trackH * 0.38));
        }

        // Track 4: Smear / Afterimage / Debris / Ground Mark / Ring
        const y4 = headerH + trackH * 4;
        if (ev.smear || ev.afterimage) {
          ctx.fillStyle = ev.smear ? '#38bdf8' : 'rgba(56, 189, 248, 0.45)';
          ctx.fillRect(x, y4 + 2, cw, trackH * 0.45);
        }
        if (ev.debrisCount > 0 || ev.impactRing || ev.groundMark) {
          ctx.fillStyle = ev.impactRing ? '#fef08a' : '#7dd3fc';
          ctx.fillRect(x, y4 + trackH * 0.52, cw, trackH * 0.38);
        }

        // Track 5: Audio (Impact layer + Sub-Bass + Pitch)
        const y5 = headerH + trackH * 5;
        if (ev.audioTriggered) {
          ctx.fillStyle = ev.audioSubBass ? '#c084fc' : '#a78bfa';
          ctx.fillRect(x, y5 + 2, Math.max(cw, 3), trackH - 4);
        }

        // Track 6: Feel & Physics (Lunge, Knockback, Buffer, Assist, Damage Pop)
        const y6 = headerH + trackH * 6;
        if (ev.lunge || ev.knockback) {
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(x, y6 + 2, cw, trackH * 0.48);
        }
        if (ev.bufferConsumed || ev.directionAssistDeg > 0 || ev.damagePop) {
          ctx.fillStyle = ev.bufferConsumed ? '#fde047' : '#86efac';
          ctx.fillRect(x, y6 + trackH * 0.54, cw, trackH * 0.36);
        }

        // Selected playhead highlight
        if (idx === selectedIdx) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.fillRect(x, headerH, Math.max(cw, 2), h - headerH);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x + cw * 0.5, 0);
          ctx.lineTo(x + cw * 0.5, h);
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  function summarizeFrameEvent(ev) {
    if (!ev) return '기록 없음';
    const parts = [];
    const pm = App.Render.PHASE_META[ev.phase] || App.Render.PHASE_META.idle;
    const moveName = ev.moveId && App.Sim.MOVES[ev.moveId] ? App.Sim.MOVES[ev.moveId].shortName : '';
    parts.push(`F#${ev.frame}`);
    parts.push(
      ev.phase === 'idle'
        ? '대기'
        : `${moveName ? moveName + ' ' : ''}${pm.label} ${ev.phaseFrame + 1}/${Math.max(1, ev.phaseDuration)}f`
    );

    if (ev.hitstop) parts.push(`히트스톱(잔여 ${ev.hitstopRemaining}f)`);
    if (ev.shakePx > 0.4) parts.push(`셰이크 ${ev.shakePx}px`);
    if (ev.zoomDelta > 0.008) parts.push(`줌 +${Math.round(ev.zoomDelta * 100)}%`);
    if (ev.timeScale > 0 && ev.timeScale < 0.96) parts.push(`슬로 ${ev.timeScale.toFixed(2)}x`);
    if (ev.hitFlash) parts.push('히트플래시');
    if (ev.smear) parts.push('스미어');
    if (ev.afterimage) parts.push('잔상');
    if (ev.squash) parts.push('스쿼시');
    if (ev.hitVibrate) parts.push('타격진동');
    if (ev.enemyStagger) parts.push('적경직');
    if (ev.debrisCount > 0) parts.push(`파편+${ev.debrisCount}`);
    if (ev.groundMark) parts.push('바닥자국');
    if (ev.impactRing) parts.push('임팩트링');
    if (ev.damagePop) parts.push('데미지숫자');
    if (ev.audioTriggered) {
      const pitchStr = ev.audioPitchSt !== 0 ? `(${ev.audioPitchSt > 0 ? '+' : ''}${ev.audioPitchSt}st)` : '';
      parts.push(`타격음${ev.audioSubBass ? '+저음' : ''}${pitchStr}`);
    }
    if (ev.lunge) parts.push('공격전진');
    if (ev.knockback) parts.push('넉백');
    if (ev.bufferConsumed) parts.push('입력버퍼발동');
    if (ev.directionAssistDeg > 0) parts.push(`방향보정 ${ev.directionAssistDeg}°`);
    if (ev.blockedThisFrame) parts.push('방패가드');
    if (ev.guardBrokenThisFrame) parts.push('가드브레이크!');

    return parts.join(' · ');
  }

  App.Timeline = {
    TRACKS,
    TimelineView,
    summarizeFrameEvent,
  };
})(window.HitFeelLab = window.HitFeelLab || {});
