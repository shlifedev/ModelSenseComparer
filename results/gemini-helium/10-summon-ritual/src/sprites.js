/* sprites.js — Pre-baked offscreen glow orbs, paper grain, and kiln motif stamps for 60fps */
(function (MK) {
  'use strict';

  const GLOW_COLORS = {
    amber: ['255,214,148', '238,132,48'],
    gold: ['255,244,196', '247,184,56'],
    jade: ['204,255,240', '46,209,172'],
    cyan: ['214,248,255', '56,146,245'],
    cobalt: ['196,222,255', '29,78,216'],
    vermilion: ['255,232,178', '235,62,40'],
    opal: ['234,255,248', '132,168,255'],
    lavender: ['244,234,255', '172,132,255'],
    white: ['255,255,255', '224,234,255'],
  };

  let cache = null;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function makeGlow(size, innerRgb, outerRgb) {
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const r = size / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, `rgba(${innerRgb}, 1)`);
    g.addColorStop(0.28, `rgba(${innerRgb}, 0.62)`);
    g.addColorStop(0.58, `rgba(${outerRgb}, 0.24)`);
    g.addColorStop(1, `rgba(${outerRgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  function makePaperGrain(size) {
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    // Deterministic seeded noise so textures look crisp & consistent
    let s = 0x517cc1b7;
    const next = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < d.length; i += 4) {
      const n = 220 + (next() * 35) | 0;
      d[i] = n;
      d[i + 1] = n - 2;
      d[i + 2] = n - 6;
      d[i + 3] = 10 + ((next() * 14) | 0);
    }
    ctx.putImageData(img, 0, 0);
    // Subtle horizontal hanji fibers
    ctx.strokeStyle = 'rgba(255,248,236,0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 42; i++) {
      const y = next() * size;
      const x = next() * size;
      const len = 18 + next() * 54;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y + (next() - 0.5) * 4, x + len, y + (next() - 0.5) * 3);
      ctx.stroke();
    }
    return c;
  }

  function makeShardShape(variant) {
    const c = makeCanvas(64, 64);
    const ctx = c.getContext('2d');
    ctx.translate(32, 32);
    ctx.beginPath();
    if (variant === 0) {
      ctx.moveTo(-18, -10);
      ctx.lineTo(14, -18);
      ctx.lineTo(22, 6);
      ctx.lineTo(-8, 18);
    } else if (variant === 1) {
      ctx.moveTo(0, -22);
      ctx.lineTo(20, 8);
      ctx.lineTo(-6, 16);
      ctx.lineTo(-18, -4);
    } else {
      ctx.moveTo(-14, -16);
      ctx.lineTo(16, -8);
      ctx.lineTo(6, 20);
      ctx.lineTo(-20, 8);
    }
    ctx.closePath();
    ctx.fillStyle = '#fff';
    ctx.fill();
    return c;
  }

  function makePetal(size, c1, c2) {
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = size / 2;
    ctx.translate(h, h);
    const g = ctx.createRadialGradient(0, -h * 0.1, 1, 0, 0, h * 0.8);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.72);
    ctx.bezierCurveTo(h * 0.58, -h * 0.45, h * 0.55, h * 0.4, 0, h * 0.72);
    ctx.bezierCurveTo(-h * 0.55, h * 0.4, -h * 0.58, -h * 0.45, 0, -h * 0.72);
    ctx.fill();
    return c;
  }

  function ensure() {
    if (cache) return cache;
    const glows = {};
    for (const [k, [inner, outer]] of Object.entries(GLOW_COLORS)) {
      glows[k] = makeGlow(128, inner, outer);
    }
    cache = {
      glows,
      grain: makePaperGrain(192),
      shards: [makeShardShape(0), makeShardShape(1), makeShardShape(2)],
      cobaltPetal: makePetal(40, '#e8f4ff', '#2558d6'),
      emberPetal: makePetal(40, '#fff2c2', '#e83e28'),
      jadePetal: makePetal(40, '#e0fff6', '#2bc9a5'),
      opalPetal: makePetal(40, '#f4eeff', '#62d9c8'),
      silBuf: makeCanvas(512, 512),
    };
    return cache;
  }

  function drawGlow(ctx, name, x, y, radius, alpha) {
    const s = ensure();
    const img = s.glows[name] || s.glows.amber;
    if (!img || alpha <= 0.005 || radius <= 0.5) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(img, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function drawSeal(ctx, ch, x, y, size, color, alpha, rotation) {
    if (!ch || alpha <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    if (rotation) ctx.rotate(rotation);
    ctx.globalAlpha = Math.min(1, alpha);
    const half = size * 0.5;
    // Slightly carved stamp frame
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-half, -half, size, size, size * 0.14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1, size * 0.045);
    ctx.strokeRect(-half + size * 0.09, -half + size * 0.09, size - size * 0.18, size - size * 0.18);
    ctx.fillStyle = 'rgba(255,248,236,0.95)';
    ctx.font = `700 ${Math.round(size * 0.58)}px "AppleMyungjo","Nanum Myeongjo","Batang","Georgia",serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, 0, size * 0.03);
    ctx.restore();
  }

  MK.Sprites = {
    ensure,
    drawGlow,
    drawSeal,
  };
})(window.MK = window.MK || {});
