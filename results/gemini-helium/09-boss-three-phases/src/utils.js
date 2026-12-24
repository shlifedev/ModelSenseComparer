(function (S) {
  'use strict';

  S.utils = {
    clamp(v, a, b) { return v < a ? a : v > b ? b : v; },
    lerp(a, b, t) { return a + (b - a) * t; },
    invLerp(a, b, v) { return a === b ? 0 : S.utils.clamp((v - a) / (b - a), 0, 1); },
    damp(a, b, lambda, dt) { return a + (b - a) * (1 - Math.exp(-lambda * dt)); },
    sign(v) { return v < 0 ? -1 : v > 0 ? 1 : 0; },
    dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); },
    distSq(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; },
    rand(a, b) { return a + Math.random() * (b - a); },
    randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },

    angleLerp(a, b, t) {
      let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return a + d * t;
    },

    easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); },
    easeInCubic(t) { return t * t * t; },
    easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    easeOutExpo(t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); },
    easeOutBack(t) {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },

    // Deterministic seeded PRNG for procedural stone/star textures
    mulberry32(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },

    // Safe localStorage (file:// origins can throw in strict privacy modes)
    _memStore: Object.create(null),
    storeGet(key, fallback) {
      try {
        const v = window.localStorage.getItem('solvex_' + key);
        if (v !== null) return JSON.parse(v);
      } catch (_) {}
      return key in S.utils._memStore ? S.utils._memStore[key] : fallback;
    },
    storeSet(key, value) {
      S.utils._memStore[key] = value;
      try {
        window.localStorage.setItem('solvex_' + key, JSON.stringify(value));
      } catch (_) {}
    },

    // Shared collision geometry (single source of truth for hitboxes, collision & F3 overlay!)
    // Shape types:
    //   { type: 'circle', x, y, r }
    //   { type: 'rect', x, y, w, h }           (x, y = center)
    //   { type: 'obb', x, y, w, h, angle }     (oriented box centered at x,y)
    //   { type: 'capsule', x1, y1, x2, y2, r } (swept segment)
    //   { type: 'ring', x, y, r, thickness, gapAngle?, gapHalf? }
    circleIntersectsRect(cx, cy, cr, rx, ry, rw, rh) {
      const hw = rw * 0.5, hh = rh * 0.5;
      const nx = S.utils.clamp(cx, rx - hw, rx + hw);
      const ny = S.utils.clamp(cy, ry - hh, ry + hh);
      const dx = cx - nx, dy = cy - ny;
      return dx * dx + dy * dy <= cr * cr;
    },

    pointToSegmentDist(px, py, x1, y1, x2, y2) {
      const vx = x2 - x1, vy = y2 - y1;
      const wx = px - x1, wy = py - y1;
      const lenSq = vx * vx + vy * vy;
      if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
      const t = S.utils.clamp((wx * vx + wy * vy) / lenSq, 0, 1);
      return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
    },

    // Test a world-space player hurtbox (approximated by core rect cx, cy, w, h, optionally rotated angle)
    // against any boss hazard shape. Uses slight player-favoring shrink factor (0.94) on dangerous shapes.
    shapeHitsBox(shape, bx, by, bw, bh, shrink) {
      const s = shrink === undefined ? 0.92 : shrink;
      const pr = Math.min(bw, bh) * 0.44;
      const pTop = by - bh * 0.22;
      const pBot = by + bh * 0.22;

      if (shape.type === 'circle') {
        return S.utils.circleIntersectsRect(shape.x, shape.y, shape.r * s, bx, by, bw, bh);
      }
      if (shape.type === 'rect') {
        const sw = shape.w * s, sh = shape.h * s;
        return Math.abs(bx - shape.x) <= (bw + sw) * 0.5 && Math.abs(by - shape.y) <= (bh + sh) * 0.5;
      }
      if (shape.type === 'obb') {
        const cos = Math.cos(-shape.angle), sin = Math.sin(-shape.angle);
        const samples = [
          [bx, by],
          [bx, pTop],
          [bx, pBot],
        ];
        const hw = shape.w * 0.5 * s + pr * 0.72;
        const hh = shape.h * 0.5 * s + pr * 0.72;
        for (let i = 0; i < samples.length; i++) {
          const dx = samples[i][0] - shape.x;
          const dy = samples[i][1] - shape.y;
          const lx = dx * cos - dy * sin;
          const ly = dx * sin + dy * cos;
          if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return true;
        }
        return false;
      }
      if (shape.type === 'capsule') {
        const r = shape.r * s + pr * 0.75;
        return (
          S.utils.pointToSegmentDist(bx, by, shape.x1, shape.y1, shape.x2, shape.y2) <= r ||
          S.utils.pointToSegmentDist(bx, pTop, shape.x1, shape.y1, shape.x2, shape.y2) <= r * 0.9 ||
          S.utils.pointToSegmentDist(bx, pBot, shape.x1, shape.y1, shape.x2, shape.y2) <= r * 0.9
        );
      }
      if (shape.type === 'ring') {
        const dx = bx - shape.x, dy = by - shape.y;
        const d = Math.hypot(dx, dy);
        const halfT = shape.thickness * 0.5 * s + pr * 0.5;
        if (Math.abs(d - shape.r) > halfT) return false;
        if (shape.gapHalf > 0) {
          const ang = Math.atan2(dy, dx);
          let diff = ((ang - shape.gapAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          if (Math.abs(diff) < shape.gapHalf * 1.08) return false;
        }
        return true;
      }
      return false;
    },

    // Check overlap between two axis-aligned boxes (or center+size)
    boxesOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
      return Math.abs(ax - bx) <= (aw + bw) * 0.5 && Math.abs(ay - by) <= (ah + bh) * 0.5;
    },

    formatTime(sec) {
      const s = Math.max(0, sec);
      const m = Math.floor(s / 60);
      const r = Math.floor(s % 60);
      const ms = Math.floor((s % 1) * 10);
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}.${ms}`;
    },
  };
})(window.Solvex = window.Solvex || {});
