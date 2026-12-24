(function (HFL) {
  'use strict';

  /**
   * Frame-by-frame multi-track timeline scrubber.
   * Draws exact per-frame attack phases and active hit-feel element blocks
   * from the simulation snapshot ring buffer.
   */
  const TIMELINE_TRACKS = [
    { id: 'phase', label: '구간', isPhase: true },
    { id: 'hitstop', label: '히트스톱', color: '#ff6b4a' },
    { id: 'cameraShake', label: '셰이크', color: '#ff9248' },
    { id: 'hitFlash', label: '플래시', color: '#f8fafc' },
    { id: 'smearFrame', label: '스미어', color: '#67e8f9' },
    { id: 'squashStretch', label: '스쿼시', color: '#2dd4bf' },
    { id: 'knockback', label: '넉백', color: '#38bdf8' },
    { id: 'staggerPose', label: '경직', color: '#fb923c' },
    { id: 'zoomPunch', label: '줌', color: '#f5b041' },
    { id: 'slowMotion', label: '슬로모', color: '#c084fc' },
    { id: 'microVibration', label: '지터', color: '#fb7185' },
    { id: 'impactRing', label: '충격파', color: '#fde047' },
    { id: 'debris', label: '파편', color: '#fbbf24' },
    { id: 'floorDecal', label: '자국', color: '#a8a29e' },
    { id: 'damageNumber', label: '숫자', color: '#fde68a' },
    { id: 'afterimage', label: '잔상', color: '#60a5fa' },
    { id: 'attackLunge', label: '전진', color: '#34d399' },
    { id: 'sfxLayers', label: '타격음', color: '#f472b6' },
    { id: 'subPunch', label: '저역', color: '#e879f9' },
    { id: 'toneBrightness', label: '밝기', color: '#a78bfa' },
    { id: 'pitchVariation', label: '피치', color: '#818cf8' },
    { id: 'inputBuffer', label: '버퍼', color: '#4ade80' },
    { id: 'aimAssist', label: '보정', color: '#22d3ee' }
  ];

  const COMPACT_TRACK_IDS = new Set([
    'phase', 'hitstop', 'cameraShake', 'hitFlash', 'smearFrame',
    'impactRing', 'slowMotion', 'sfxLayers', 'inputBuffer'
  ]);

  const PHASE_COLORS = {
    idle: 'rgba(100, 116, 139, 0.14)',
    startup: '#d97706',
    active: '#ef4444',
    recovery: '#3b82f6',
    dash: '#06b6d4'
  };

  class TimelineView {
    constructor(canvas, onScrub) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onScrub = onScrub;
      this.expanded = false;
      this.labelW = 62;
      this.dpr = 1;
      this.width = 800;
      this.height = 136;
      this.dragging = false;
      this.hoverIdx = -1;
      this.visibleCount = 96; // show last 96 frames clearly (1.6s window, scrollable via snapshot head)
      this._lastSnapshots = [];
      this._lastSelected = 0;

      this._bindEvents();
    }

    setExpanded(expanded) {
      this.expanded = !!expanded;
      this.height = this.expanded ? 286 : 136;
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(300, Math.floor(rect.width || 800));
      this.height = this.expanded ? 286 : 136;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.height = `${this.height}px`;
    }

    _getTracks() {
      return this.expanded
        ? TIMELINE_TRACKS
        : TIMELINE_TRACKS.filter((t) => COMPACT_TRACK_IDS.has(t.id));
    }

    _idxFromEvent(ev) {
      const rect = this.canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left - this.labelW;
      const trackW = Math.max(1, this.width - this.labelW - 8);
      const count = this._lastSnapshots.length;
      if (count <= 0) return 0;
      const start = Math.max(0, count - this.visibleCount);
      const shown = Math.max(1, count - start);
      const frac = Math.max(0, Math.min(1, x / trackW));
      return Math.min(count - 1, start + Math.floor(frac * shown));
    }

    _bindEvents() {
      this.canvas.addEventListener('pointerdown', (ev) => {
        this.dragging = true;
        this.canvas.setPointerCapture(ev.pointerId);
        const idx = this._idxFromEvent(ev);
        if (this.onScrub) this.onScrub(idx);
      });
      this.canvas.addEventListener('pointermove', (ev) => {
        const idx = this._idxFromEvent(ev);
        this.hoverIdx = idx;
        if (this.dragging && this.onScrub) {
          this.onScrub(idx);
        }
      });
      this.canvas.addEventListener('pointerup', () => {
        this.dragging = false;
      });
      this.canvas.addEventListener('pointerleave', () => {
        this.hoverIdx = -1;
      });
    }

    render(snapshots, selectedIdx) {
      this._lastSnapshots = snapshots || [];
      this._lastSelected = selectedIdx;
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      const w = this.width;
      const h = this.height;
      ctx.fillStyle = '#0f1319';
      ctx.fillRect(0, 0, w, h);

      const tracks = this._getTracks();
      const headerH = 16;
      const trackH = (h - headerH - 4) / tracks.length;
      const trackW = Math.max(10, w - this.labelW - 8);

      const count = this._lastSnapshots.length;
      const start = Math.max(0, count - this.visibleCount);
      const shown = Math.max(1, count - start);
      const cellW = trackW / Math.max(this.visibleCount, shown);

      // Frame ruler header
      ctx.fillStyle = '#151a22';
      ctx.fillRect(0, 0, w, headerH);
      ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'left';
      ctx.fillText('요소', 8, 11.5);

      ctx.textAlign = 'center';
      for (let i = 0; i < shown; i++) {
        const snap = this._lastSnapshots[start + i];
        if (!snap) continue;
        if (snap.tick % 10 === 0) {
          const x = this.labelW + i * cellW + cellW * 0.5;
          ctx.fillStyle = '#64748b';
          ctx.fillText(`f${snap.tick}`, x, 11.5);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.beginPath();
          ctx.moveTo(x, headerH);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
      }

      // Draw tracks
      for (let ti = 0; ti < tracks.length; ti++) {
        const tr = tracks[ti];
        const y = headerH + ti * trackH;

        // Subtle zebra row
        if (ti % 2 === 1) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
          ctx.fillRect(0, y, w, trackH);
        }

        // Row label
        ctx.fillStyle = tr.isPhase ? '#e2e8f0' : '#94a3b8';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = `600 ${this.expanded ? 8.5 : 9.5}px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif`;
        ctx.fillText(tr.label, this.labelW - 6, y + trackH * 0.5);

        // Cells
        for (let i = 0; i < shown; i++) {
          const snap = this._lastSnapshots[start + i];
          if (!snap) continue;
          const x = this.labelW + i * cellW;
          const bw = Math.max(1.2, cellW - 0.8);

          if (tr.isPhase) {
            ctx.fillStyle = PHASE_COLORS[snap.phase] || PHASE_COLORS.idle;
            ctx.fillRect(x, y + 1, bw, Math.max(2, trackH - 2));
            if (snap.hitstopRemaining > 0) {
              ctx.fillStyle = '#ff6b4a';
              ctx.fillRect(x, y + trackH - 2.2, bw, 2.2);
            }
          } else {
            const val = snap.events ? snap.events[tr.id] : 0;
            if (val > 0) {
              ctx.fillStyle = tr.color;
              ctx.globalAlpha = 0.92;
              ctx.fillRect(x, y + 1.2, bw, Math.max(2, trackH - 2.4));
              ctx.globalAlpha = 1;
            }
          }
        }
      }

      // Label column divider
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.fillRect(this.labelW - 2, 0, 1, h);

      // Hover cursor
      if (this.hoverIdx >= start && this.hoverIdx < count) {
        const hx = this.labelW + (this.hoverIdx - start) * cellW + cellW * 0.5;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.fillRect(hx - cellW * 0.5, headerH, Math.max(2, cellW), h - headerH);
      }

      // Selected playhead
      if (selectedIdx >= start && selectedIdx < count) {
        const sx = this.labelW + (selectedIdx - start) * cellW + cellW * 0.5;
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(sx - 1, 0, 2, h);
        ctx.beginPath();
        ctx.moveTo(sx - 4, 0);
        ctx.lineTo(sx + 4, 0);
        ctx.lineTo(sx, 6);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  HFL.TimelineView = TimelineView;
  HFL.TIMELINE_TRACKS = TIMELINE_TRACKS;
})((window.HFL = window.HFL || {}));
