// High-DPI Canvas FX Renderer for conduit arcs, parallel wave sync rings,
// readable floating delta pills, breath-hold contraction, and climax detonation.
// Zero external images or libraries.

import { FAMILIES } from './effects.js';

export function createFxRenderer(canvas, boardEl, cellEls) {
  const ctx = canvas.getContext('2d');
  let width = 1;
  let height = 1;
  let dpr = 1;

  const beams = [];
  const ripples = [];
  const popups = [];
  const particles = [];
  const syncLinks = [];
  let preview = null; // { fromCell, targets: [], color }
  let holdState = null; // { active, progress, cells, text, color }
  let flashAlpha = 0;
  let flashColor = '#f4cf7a';
  let shakeAmp = 0;
  let cellCenters = [];
  let centerPt = { x: 0, y: 0 };

  function resize() {
    const rect = boardEl.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    centerPt = { x: width / 2, y: height / 2 };
    cellCenters = cellEls.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.left - rect.left + r.width / 2,
        y: r.top - rect.top + r.height / 2,
        w: r.width,
        h: r.height,
      };
    });
  }

  function getColor(family) {
    if (family === 'gold') return '#f2c96b';
    return (FAMILIES[family] && FAMILIES[family].color) || '#f2c96b';
  }

  function spawnBeam(fromCell, toCell, family, durationMs = 420) {
    if (fromCell < 0 || toCell < 0 || !cellCenters[fromCell] || !cellCenters[toCell]) return;
    const a = cellCenters[fromCell];
    const b = cellCenters[toCell];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const bend = Math.min(36, Math.max(12, dist * 0.16)) * ((fromCell + toCell) % 2 === 0 ? 1 : -1);
    beams.push({
      ax: a.x, ay: a.y,
      cx: (a.x + b.x) / 2 + nx * bend,
      cy: (a.y + b.y) / 2 + ny * bend,
      bx: b.x, by: b.y,
      color: getColor(family),
      age: 0,
      life: Math.max(180, durationMs),
    });
  }

  function spawnRipple(cell, family, radiusScale = 1) {
    if (cell < 0 || !cellCenters[cell]) return;
    const pt = cellCenters[cell];
    ripples.push({
      x: pt.x,
      y: pt.y,
      color: getColor(family),
      age: 0,
      life: 480,
      maxR: (pt.w || 96) * 0.72 * radiusScale,
    });
  }

  function spawnSyncLink(cells, family) {
    if (!cells || cells.length < 2) return;
    const pts = cells.map((c) => cellCenters[c]).filter(Boolean);
    if (pts.length < 2) return;
    syncLinks.push({
      pts,
      color: getColor(family),
      age: 0,
      life: 380,
    });
  }

  function spawnPopup(cell, text, family, staggerIdx = 0, durationHintMs = 720) {
    if (!text) return;
    // Evict any prior non-hero popup anchored to the same cell so pills NEVER stack/overlap!
    for (let i = popups.length - 1; i >= 0; i--) {
      if (!popups[i].hero && popups[i].cell === cell) {
        popups.splice(i, 1);
      }
    }
    const pt = cell >= 0 && cellCenters[cell] ? cellCenters[cell] : centerPt;
    const oy = -24;
    popups.push({
      cell,
      x: pt.x,
      y: pt.y + oy,
      text,
      color: getColor(family),
      age: 0,
      life: Math.min(820, Math.max(420, durationHintMs)),
    });
  }

  function spawnSparks(x, y, color, count = 14, speed = 170) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = speed * (0.45 + Math.random() * 0.75);
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 1.8 + Math.random() * 2.8,
        color,
        age: 0,
        life: 420 + Math.random() * 440,
      });
    }
  }

  function triggerHold(active, progress, cells, text) {
    if (!active) {
      holdState = null;
      return;
    }
    holdState = {
      active: true,
      progress: Math.max(0, Math.min(1, progress)),
      cells: cells || [],
      text: text || '',
    };
  }

  function triggerBurst(tier = 0, burstText = '') {
    holdState = null;
    flashColor = tier >= 4 ? '#7efce2' : tier >= 3 ? '#d8b4fe' : '#f4cf7a';
    flashAlpha = 0.48;
    shakeAmp = Math.min(12, 4 + tier * 2);
    ripples.push({ x: centerPt.x, y: centerPt.y, color: '#f4cf7a', age: 0, life: 780, maxR: Math.max(width, height) * 0.65 });
    ripples.push({ x: centerPt.x, y: centerPt.y, color: flashColor, age: -90, life: 880, maxR: Math.max(width, height) * 0.52 });
    spawnSparks(centerPt.x, centerPt.y, '#f4cf7a', 42, 320);
    spawnSparks(centerPt.x, centerPt.y, '#2dd4cf', 24, 260);
    spawnSparks(centerPt.x, centerPt.y, '#ff8e57', 20, 220);
    if (burstText) {
      popups.push({
        x: centerPt.x,
        y: centerPt.y - 8,
        text: burstText,
        color: '#fff4d6',
        age: 0,
        life: 1350,
        hero: true,
      });
    }
  }

  function setPreview(fromCell, targets, family) {
    if (fromCell < 0 || !targets || !targets.length) {
      preview = null;
      return;
    }
    preview = { fromCell, targets, color: getColor(family) };
  }

  function clearFx() {
    beams.length = 0;
    ripples.length = 0;
    popups.length = 0;
    particles.length = 0;
    syncLinks.length = 0;
    holdState = null;
    flashAlpha = 0;
    shakeAmp = 0;
  }

  function quadPoint(ax, ay, cx, cy, bx, by, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * ax + 2 * inv * t * cx + t * t * bx,
      y: inv * inv * ay + 2 * inv * t * cy + t * t * by,
    };
  }

  function drawPreview(timeMs) {
    if (!preview || !cellCenters[preview.fromCell]) return;
    const a = cellCenters[preview.fromCell];
    ctx.save();
    for (let i = 0; i < preview.targets.length; i++) {
      const tCell = preview.targets[i];
      const b = cellCenters[tCell];
      if (!b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const bend = Math.min(28, dist * 0.14) * ((preview.fromCell + tCell) % 2 === 0 ? 1 : -1);
      const cx = (a.x + b.x) / 2 + nx * bend;
      const cy = (a.y + b.y) / 2 + ny * bend;

      ctx.strokeStyle = preview.color;
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -(timeMs * 0.035);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(cx, cy, b.x, b.y);
      ctx.stroke();

      // Travelling chevron dot
      const prog = ((timeMs / 950) + i * 0.17) % 1;
      const p = quadPoint(a.x, a.y, cx, cy, b.x, b.y, prog);
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = preview.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();

      // Target reticle ring
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = preview.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 13 + Math.sin(timeMs * 0.006) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function render(dtMs, timeMs) {
    if (!cellCenters.length) resize();
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (shakeAmp > 0.1) {
      const sx = (Math.random() - 0.5) * shakeAmp * 2;
      const sy = (Math.random() - 0.5) * shakeAmp * 2;
      ctx.translate(sx, sy);
      shakeAmp *= Math.pow(0.08, dtMs / 1000);
    } else {
      shakeAmp = 0;
    }

    // Preview arrows when hovering/selecting
    drawPreview(timeMs);

    // Parallel wave sync web (shows simultaneous causal fan-out visually)
    for (let i = syncLinks.length - 1; i >= 0; i--) {
      const sl = syncLinks[i];
      sl.age += dtMs;
      if (sl.age >= sl.life) {
        syncLinks.splice(i, 1);
        continue;
      }
      const alpha = (1 - sl.age / sl.life) * 0.34;
      ctx.save();
      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      for (let j = 0; j < sl.pts.length; j++) {
        const p = sl.pts[j];
        if (j === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Active signal beams
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      b.age += dtMs;
      if (b.age >= b.life) {
        beams.splice(i, 1);
        continue;
      }
      const t = b.age / b.life;
      const alpha = t < 0.7 ? 0.92 : (1 - t) / 0.3;
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = alpha * 0.5;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.ax, b.ay);
      ctx.quadraticCurveTo(b.cx, b.cy, b.bx, b.by);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.95;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff9ea';
      ctx.beginPath();
      ctx.moveTo(b.ax, b.ay);
      ctx.quadraticCurveTo(b.cx, b.cy, b.bx, b.by);
      ctx.stroke();

      // Travelling comet head
      const p = quadPoint(b.ax, b.ay, b.cx, b.cy, b.bx, b.by, Math.min(1, t * 1.15));
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.6 * (1 - t * 0.3), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dtMs;
      if (r.age < 0) continue;
      if (r.age >= r.life) {
        ripples.splice(i, 1);
        continue;
      }
      const t = r.age / r.life;
      const ease = 1 - Math.pow(1 - t, 3);
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.lineWidth = 3 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(r.x, r.y, 10 + ease * r.maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Breath-hold contraction overlay (Act 4)
    if (holdState && holdState.active) {
      const p = holdState.progress;
      const ease = p * p * (3 - 2 * p);
      ctx.save();
      ctx.fillStyle = `rgba(6, 9, 15, ${0.48 * ease})`;
      ctx.fillRect(0, 0, width, height);

      // Inward energy filaments from fired cells to center core
      const cells = holdState.cells.length ? holdState.cells : cellCenters.map((_, i) => i);
      for (const cIdx of cells) {
        const pt = cellCenters[cIdx];
        if (!pt) continue;
        const headX = pt.x + (centerPt.x - pt.x) * ease;
        const headY = pt.y + (centerPt.y - pt.y) * ease;
        ctx.strokeStyle = `rgba(242, 201, 107, ${0.55 * (0.4 + ease * 0.6)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(headX, headY);
        ctx.stroke();

        ctx.fillStyle = '#fff3cf';
        ctx.beginPath();
        ctx.arc(headX, headY, 3.5 + ease * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shrinking golden ring at center
      const ringR = (1 - ease * 0.78) * Math.min(width, height) * 0.42;
      ctx.strokeStyle = '#f2c96b';
      ctx.lineWidth = 2.6 + ease * 2.5;
      ctx.shadowColor = '#f2c96b';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(centerPt.x, centerPt.y, Math.max(12, ringR), 0, Math.PI * 2);
      ctx.stroke();

      // Core orb
      const orbR = 16 + ease * 22;
      const grad = ctx.createRadialGradient(centerPt.x, centerPt.y, 2, centerPt.x, centerPt.y, orbR * 2);
      grad.addColorStop(0, 'rgba(255, 250, 230, 0.95)');
      grad.addColorStop(0.45, 'rgba(242, 201, 107, 0.7)');
      grad.addColorStop(1, 'rgba(242, 201, 107, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(centerPt.x, centerPt.y, orbR * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sparks / particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dtMs;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      const dt = dtMs / 1000;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.18, dt);
      p.vy *= Math.pow(0.18, dt);
      const t = p.age / p.life;
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating delta pills (ultra-crisp dark backdrop so fast cascades stay legible!)
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.age += dtMs;
      if (pop.age >= pop.life) {
        popups.splice(i, 1);
        continue;
      }
      const t = pop.age / pop.life;
      const easeOut = 1 - Math.pow(1 - Math.min(1, t * 2.2), 3);
      const alpha = t < 0.65 ? 1 : (1 - t) / 0.35;
      const rise = t * (pop.hero ? 42 : 30);
      const fontSize = pop.hero ? 24 : 12.5;
      ctx.save();
      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const metrics = ctx.measureText(pop.text);
      const pw = metrics.width + (pop.hero ? 26 : 12);
      const ph = pop.hero ? 38 : 20;
      const px = pop.x;
      const py = pop.y - rise;
      const scale = pop.hero ? 0.85 + easeOut * 0.3 : 0.9 + easeOut * 0.12;
      ctx.translate(px, py);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      ctx.fillStyle = pop.hero ? 'rgba(18, 22, 34, 0.92)' : 'rgba(10, 14, 22, 0.88)';
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = pop.hero ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pop.hero ? '#fff4d6' : pop.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pop.text, 0, 0.5);
      ctx.restore();
    }

    // Screen flash
    if (flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      flashAlpha *= Math.pow(0.025, dtMs / 1000);
    }

    ctx.restore();
  }

  return {
    resize,
    spawnBeam,
    spawnRipple,
    spawnSyncLink,
    spawnPopup,
    spawnSparks,
    triggerHold,
    triggerBurst,
    setPreview,
    clearFx,
    render,
  };
}
