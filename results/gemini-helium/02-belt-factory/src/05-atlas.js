/* 05-atlas.js — Procedural high-res Canvas2D sprite atlas generator (1024x1024, zero external images) */
'use strict';

const ATLAS_SIZE = 1024;
const ATLAS_CELL = 64;

// Returns { canvas, uv(name) -> [u0, v0, u1, v1], rect(name) -> [x, y, w, h] }
function buildSpriteAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  const rects = Object.create(null);
  const uvs = Object.create(null);

  function reg(name, x, y, w, h, pad = 1) {
    rects[name] = [x, y, w, h];
    uvs[name] = [
      (x + pad) / ATLAS_SIZE,
      (y + pad) / ATLAS_SIZE,
      (x + w - pad) / ATLAS_SIZE,
      (y + h - pad) / ATLAS_SIZE,
    ];
  }

  function withCell(x, y, w, h, name, fn, pad = 1) {
    reg(name, x, y, w, h, pad);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x, y);
    fn(ctx, w, h);
    ctx.restore();
  }

  // ---- Row 0: Utility shapes & Status Icons (64x64) ----
  withCell(0, 0, 64, 64, 'white', (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 64); }, 4);
  withCell(64, 0, 64, 64, 'circle', (c) => {
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(32, 32, 26, 0, Math.PI * 2); c.fill();
  });
  withCell(128, 0, 64, 64, 'glow', (c) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  withCell(192, 0, 64, 64, 'frame', (c) => {
    c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.strokeRect(4, 4, 56, 56);
  });
  withCell(256, 0, 64, 64, 'arrow', (c) => {
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(32, 8); c.lineTo(54, 34); c.lineTo(40, 34);
    c.lineTo(40, 56); c.lineTo(24, 56); c.lineTo(24, 34); c.lineTo(10, 34);
    c.closePath(); c.fill();
  });
  // Status: No Power / Low Power (Lightning)
  withCell(320, 0, 64, 64, 'ico_no_power', (c) => {
    c.fillStyle = 'rgba(20,24,30,0.88)';
    c.beginPath(); c.arc(32, 32, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#facc15'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#facc15';
    c.beginPath();
    c.moveTo(36, 10); c.lineTo(16, 36); c.lineTo(30, 36);
    c.lineTo(26, 54); c.lineTo(48, 28); c.lineTo(34, 28);
    c.closePath(); c.fill();
    c.strokeStyle = '#ef4444'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(14, 14); c.lineTo(50, 50); c.stroke();
  });
  withCell(384, 0, 64, 64, 'ico_low_power', (c) => {
    c.fillStyle = 'rgba(20,24,30,0.88)';
    c.beginPath(); c.arc(32, 32, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fbbf24'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#fbbf24';
    c.beginPath();
    c.moveTo(36, 11); c.lineTo(17, 36); c.lineTo(30, 36);
    c.lineTo(27, 53); c.lineTo(47, 28); c.lineTo(34, 28);
    c.closePath(); c.fill();
  });
  withCell(448, 0, 64, 64, 'ico_no_input', (c) => {
    c.fillStyle = 'rgba(20,24,30,0.88)';
    c.beginPath(); c.arc(32, 32, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fb923c'; c.lineWidth = 4; c.stroke();
    c.strokeStyle = '#fed7aa'; c.lineWidth = 3.5;
    c.setLineDash([6, 4]); c.strokeRect(18, 18, 28, 28); c.setLineDash([]);
    c.fillStyle = '#fb923c'; c.fillRect(29, 24, 6, 10); c.fillRect(29, 38, 6, 5);
  });
  withCell(512, 0, 64, 64, 'ico_output_full', (c) => {
    c.fillStyle = 'rgba(20,24,30,0.9)';
    c.beginPath(); c.arc(32, 32, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#f87171'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#ef4444';
    c.beginPath(); c.arc(32, 32, 16, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.fillRect(20, 28, 24, 8);
  });
  withCell(576, 0, 64, 64, 'ico_no_ore', (c) => {
    c.fillStyle = 'rgba(20,24,30,0.88)';
    c.beginPath(); c.arc(32, 32, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#94a3b8'; c.lineWidth = 4; c.stroke();
    c.strokeStyle = '#cbd5e1'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(20, 44); c.lineTo(44, 20); c.stroke();
    c.strokeStyle = '#ef4444'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(18, 18); c.lineTo(46, 46); c.stroke();
  });
  withCell(640, 0, 64, 64, 'ico_no_recipe', (c) => {
    c.fillStyle = 'rgba(20,24,30,0.88)';
    c.beginPath(); c.arc(32, 32, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#c084fc'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#e9d5ff'; c.font = 'bold 34px system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 32, 34);
  });
  withCell(704, 0, 64, 64, 'ico_no_fuel', (c) => {
    c.fillStyle = 'rgba(20,24,30,0.88)';
    c.beginPath(); c.arc(32, 32, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#f97316'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#fb923c';
    c.beginPath();
    c.moveTo(32, 13); c.quadraticCurveTo(47, 29, 43, 43);
    c.quadraticCurveTo(32, 54, 21, 43); c.quadraticCurveTo(17, 29, 32, 13); c.fill();
    c.fillStyle = '#fef08a';
    c.beginPath(); c.arc(32, 39, 6, 0, Math.PI * 2); c.fill();
  });
  withCell(768, 0, 64, 64, 'shadow_soft', (c) => {
    const g = c.createRadialGradient(32, 32, 8, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.52)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  withCell(832, 0, 64, 64, 'ico_badge_bg', (c) => {
    c.fillStyle = 'rgba(15,23,42,0.78)';
    c.beginPath(); c.roundRect(6, 6, 52, 52, 14); c.fill();
    c.strokeStyle = 'rgba(226,232,240,0.45)'; c.lineWidth = 2.5; c.stroke();
  });
  withCell(896, 0, 64, 64, 'smoke', (c) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 28);
    g.addColorStop(0, 'rgba(230,235,240,0.8)');
    g.addColorStop(0.6, 'rgba(190,200,210,0.35)');
    g.addColorStop(1, 'rgba(170,180,190,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });

  // ---- Helper: draw animated belt tread facing NORTH (up, -y) ----
  function drawStraightBelt(c, frame, fast) {
    const rail = fast ? '#b91c1c' : '#b48a1e';
    const railHi = fast ? '#f87171' : '#fde047';
    const base = fast ? '#373038' : '#333840';
    const tread = fast ? '#524452' : '#4a525c';
    const chev = fast ? '#f87171' : '#facc15';
    // Side steel frame
    c.fillStyle = '#1f242b'; c.fillRect(0, 0, 64, 64);
    c.fillStyle = rail; c.fillRect(2, 0, 5, 64); c.fillRect(57, 0, 5, 64);
    c.fillStyle = railHi; c.fillRect(3, 0, 2, 64); c.fillRect(59, 0, 2, 64);
    // Belt mat
    c.fillStyle = base; c.fillRect(7, 0, 50, 64);
    // Subtle lane divider
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(31, 0, 2, 64);
    // Animated chevrons moving UP (-y)
    const off = (frame * 8) % 32;
    c.strokeStyle = tread; c.lineWidth = 4;
    for (let y = -32; y < 96; y += 16) {
      const yy = y - off;
      c.beginPath(); c.moveTo(8, yy + 4); c.lineTo(56, yy + 4); c.stroke();
    }
    c.strokeStyle = chev; c.lineWidth = 3; c.lineCap = 'round';
    for (let y = -32; y < 96; y += 32) {
      const yy = y - off;
      c.beginPath(); c.moveTo(15, yy + 22); c.lineTo(32, yy + 10); c.lineTo(49, yy + 22); c.stroke();
    }
  }

  function drawCurveBelt(c, frame, fast, isRight) {
    // Facing NORTH (exiting top y=0). If isRight (curveR): enters from RIGHT side (x=64) -> corner (64,0).
    // If !isRight (curveL): enters from LEFT side (x=0) -> corner (0,0).
    const rail = fast ? '#b91c1c' : '#b48a1e';
    const railHi = fast ? '#f87171' : '#fde047';
    const base = fast ? '#373038' : '#333840';
    const tread = fast ? '#524452' : '#4a525c';
    const chev = fast ? '#f87171' : '#facc15';
    const cx = isRight ? 64 : 0;
    const cy = 0;

    // Frame arc
    c.beginPath(); c.arc(cx, cy, 64, 0, Math.PI * 2); c.fillStyle = '#1f242b'; c.fill();
    c.beginPath(); c.arc(cx, cy, 62, 0, Math.PI * 2); c.fillStyle = rail; c.fill();
    c.beginPath(); c.arc(cx, cy, 60, 0, Math.PI * 2); c.fillStyle = railHi; c.fill();
    c.beginPath(); c.arc(cx, cy, 57, 0, Math.PI * 2); c.fillStyle = base; c.fill();

    // Inner lane divider
    c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 2;
    c.beginPath(); c.arc(cx, cy, 32, 0, Math.PI * 2); c.stroke();

    // Animated radial treads & chevrons
    const frac = (frame % 4) / 4;
    const startA = isRight ? Math.PI * 0.5 : Math.PI * 0.5;
    for (let k = -1; k < 5; k++) {
      const t = (k + frac) / 3;
      if (t < -0.15 || t > 1.15) continue;
      const a = isRight ? (Math.PI * 0.5 + t * Math.PI * 0.5) : (Math.PI * 0.5 - t * Math.PI * 0.5);
      c.strokeStyle = tread; c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
      c.lineTo(cx + Math.cos(a) * 55, cy + Math.sin(a) * 55);
      c.stroke();
    }
    for (let k = 0; k < 2; k++) {
      const t = (k + frac) / 2;
      const a = isRight ? (Math.PI * 0.5 + t * Math.PI * 0.5) : (Math.PI * 0.5 - t * Math.PI * 0.5);
      const da = isRight ? 0.16 : -0.16;
      c.strokeStyle = chev; c.lineWidth = 2.8; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx + Math.cos(a - da) * 18, cy + Math.sin(a - da) * 18);
      c.lineTo(cx + Math.cos(a + da * 0.4) * 32, cy + Math.sin(a + da * 0.4) * 32);
      c.lineTo(cx + Math.cos(a - da) * 46, cy + Math.sin(a - da) * 46);
      c.stroke();
    }

    // Inner cutout rail
    c.beginPath(); c.arc(cx, cy, 8, 0, Math.PI * 2); c.fillStyle = railHi; c.fill();
    c.beginPath(); c.arc(cx, cy, 5, 0, Math.PI * 2); c.fillStyle = rail; c.fill();
    c.beginPath(); c.arc(cx, cy, 2, 0, Math.PI * 2); c.fillStyle = '#1f242b'; c.fill();
  }

  // Row 2: Mk1 Belt frames (straight, curveL, curveR)
  for (let f = 0; f < 4; f++) {
    withCell(f * 64, 128, 64, 64, `belt_s_${f}`, (c) => drawStraightBelt(c, f, false), 0.5);
    withCell((4 + f) * 64, 128, 64, 64, `belt_l_${f}`, (c) => drawCurveBelt(c, f, false, false), 0.5);
    withCell((8 + f) * 64, 128, 64, 64, `belt_r_${f}`, (c) => drawCurveBelt(c, f, false, true), 0.5);
  }
  // Row 3: Mk2 Fast Belt frames
  for (let f = 0; f < 4; f++) {
    withCell(f * 64, 192, 64, 64, `belt2_s_${f}`, (c) => drawStraightBelt(c, f, true), 0.5);
    withCell((4 + f) * 64, 192, 64, 64, `belt2_l_${f}`, (c) => drawCurveBelt(c, f, true, false), 0.5);
    withCell((8 + f) * 64, 192, 64, 64, `belt2_r_${f}`, (c) => drawCurveBelt(c, f, true, true), 0.5);
  }

  // ---- Row 4: Underground hoods, Splitters, Inserter, Chest, Pole ----
  function drawUgHood(c, isOut, fast) {
    // Facing NORTH (-y): for IN, items enter from bottom and disappear under hood at top; for OUT, emerge from top hood downward?
    // Wait: belt always travels SOUTH->NORTH (-y). So IN has belt on SOUTH half, hood on NORTH half. OUT has hood on SOUTH half, belt on NORTH half!
    drawStraightBelt(c, 0, fast);
    const body = fast ? '#991b1b' : '#b45309';
    const top = fast ? '#ef4444' : '#f59e0b';
    const y0 = isOut ? 28 : 0;
    const h = 36;
    c.fillStyle = '#181c22'; c.fillRect(0, y0, 64, h);
    c.fillStyle = body; c.fillRect(3, y0 + 2, 58, h - 4);
    c.fillStyle = top; c.fillRect(5, y0 + 4, 54, h - 14);
    // Hazard stripes
    c.save();
    c.beginPath(); c.rect(5, y0 + 4, 54, 10); c.clip();
    c.fillStyle = '#181c22';
    for (let x = -16; x < 72; x += 14) {
      c.beginPath(); c.moveTo(x, y0 + 4); c.lineTo(x + 7, y0 + 4); c.lineTo(x, y0 + 14); c.lineTo(x - 7, y0 + 14); c.closePath(); c.fill();
    }
    c.restore();
    // Arrow chevron on hood showing travel direction (always NORTH)
    c.fillStyle = '#fef08a';
    c.beginPath(); c.moveTo(32, y0 + 16); c.lineTo(44, y0 + 29); c.lineTo(20, y0 + 29); c.closePath(); c.fill();
    // Dark tunnel slot
    c.fillStyle = '#090b0f';
    if (isOut) c.fillRect(8, y0 - 2, 48, 5);
    else c.fillRect(8, y0 + h - 3, 48, 5);
  }
  withCell(0, 256, 64, 64, 'ug_in', (c) => drawUgHood(c, false, false), 0.5);
  withCell(64, 256, 64, 64, 'ug_out', (c) => drawUgHood(c, true, false), 0.5);
  withCell(128, 256, 64, 64, 'ug2_in', (c) => drawUgHood(c, false, true), 0.5);
  withCell(192, 256, 64, 64, 'ug2_out', (c) => drawUgHood(c, true, true), 0.5);

  function drawSplitter(c, fast) {
    // 128x64 facing NORTH (left half + right half)
    c.fillStyle = '#1f242b'; c.fillRect(0, 0, 128, 64);
    // Belt tracks underneath
    c.fillStyle = fast ? '#373038' : '#333840';
    c.fillRect(8, 0, 48, 64); c.fillRect(72, 0, 48, 64);
    // Industrial housing bridge
    const trim = fast ? '#dc2626' : '#d97706';
    const hi = fast ? '#f87171' : '#facc15';
    c.fillStyle = '#334155'; c.fillRect(2, 12, 124, 40);
    c.fillStyle = '#475569'; c.fillRect(6, 16, 116, 32);
    c.strokeStyle = trim; c.lineWidth = 4; c.strokeRect(4, 14, 120, 36);
    // Cross-balance arrow bars
    c.fillStyle = hi;
    c.beginPath(); c.moveTo(32, 18); c.lineTo(44, 30); c.lineTo(20, 30); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(96, 18); c.lineTo(108, 30); c.lineTo(84, 30); c.closePath(); c.fill();
    c.fillStyle = '#94a3b8'; c.fillRect(20, 35, 88, 6);
    c.fillStyle = hi; c.fillRect(38, 36, 52, 4);
  }
  withCell(256, 256, 128, 64, 'splitter', (c) => drawSplitter(c, false), 0.5);
  withCell(384, 256, 128, 64, 'splitter2', (c) => drawSplitter(c, true), 0.5);

  // Inserter bases + arms
  withCell(512, 256, 64, 64, 'ins_base', (c) => {
    c.fillStyle = '#1f2937'; c.beginPath(); c.roundRect(14, 14, 36, 36, 8); c.fill();
    c.fillStyle = '#eab308'; c.beginPath(); c.roundRect(17, 17, 30, 30, 6); c.fill();
    c.fillStyle = '#374151'; c.beginPath(); c.arc(32, 32, 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#facc15'; c.beginPath(); c.arc(32, 32, 5, 0, Math.PI * 2); c.fill();
  });
  withCell(576, 256, 64, 64, 'fast_ins_base', (c) => {
    c.fillStyle = '#1e293b'; c.beginPath(); c.roundRect(14, 14, 36, 36, 8); c.fill();
    c.fillStyle = '#2563eb'; c.beginPath(); c.roundRect(17, 17, 30, 30, 6); c.fill();
    c.fillStyle = '#1e3a8a'; c.beginPath(); c.arc(32, 32, 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#60a5fa'; c.beginPath(); c.arc(32, 32, 5, 0, Math.PI * 2); c.fill();
  });
  withCell(640, 256, 64, 64, 'chest', (c) => {
    c.fillStyle = '#1e2329'; c.beginPath(); c.roundRect(7, 7, 50, 50, 6); c.fill();
    c.fillStyle = '#64748b'; c.beginPath(); c.roundRect(10, 10, 44, 44, 5); c.fill();
    c.fillStyle = '#94a3b8'; c.fillRect(13, 13, 38, 12);
    c.fillStyle = '#475569'; c.fillRect(13, 29, 38, 22);
    c.fillStyle = '#cbd5e1'; c.fillRect(10, 26, 44, 4);
    c.fillStyle = '#facc15'; c.fillRect(28, 24, 8, 8);
    // Corner rivets
    c.fillStyle = '#e2e8f0';
    for (const [rx, ry] of [[15,15],[49,15],[15,49],[49,49]]) {
      c.beginPath(); c.arc(rx, ry, 2.2, 0, Math.PI * 2); c.fill();
    }
  });
  withCell(704, 256, 64, 64, 'pole', (c) => {
    // Baseplate
    c.fillStyle = '#475569'; c.beginPath(); c.roundRect(22, 22, 20, 20, 4); c.fill();
    c.fillStyle = '#7c5333'; c.beginPath(); c.arc(32, 32, 9, 0, Math.PI * 2); c.fill();
    // Crossbar
    c.fillStyle = '#5c3c22'; c.fillRect(12, 27, 40, 10);
    // Copper insulators
    c.fillStyle = '#38bdf8';
    c.beginPath(); c.arc(16, 32, 4.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(48, 32, 4.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#b45309';
    c.beginPath(); c.arc(32, 32, 4, 0, Math.PI * 2); c.fill();
  });
  // Inserter arm segment (horizontal pointing RIGHT, drawn rotated)
  withCell(768, 256, 64, 64, 'ins_arm', (c) => {
    c.fillStyle = '#1f2937'; c.fillRect(4, 25, 56, 14);
    c.fillStyle = '#facc15'; c.fillRect(6, 27, 50, 10);
    c.fillStyle = '#fef08a'; c.fillRect(6, 28, 50, 3);
    // Claw jaws
    c.fillStyle = '#475569';
    c.fillRect(50, 20, 10, 6); c.fillRect(50, 38, 10, 6);
  });
  withCell(832, 256, 64, 64, 'fast_ins_arm', (c) => {
    c.fillStyle = '#0f172a'; c.fillRect(4, 25, 56, 14);
    c.fillStyle = '#3b82f6'; c.fillRect(6, 27, 50, 10);
    c.fillStyle = '#93c5fd'; c.fillRect(6, 28, 50, 3);
    c.fillStyle = '#cbd5e1';
    c.fillRect(50, 20, 10, 6); c.fillRect(50, 38, 10, 6);
  });
  withCell(896, 256, 64, 64, 'src_box', (c) => {
    c.fillStyle = '#065f46'; c.fillRect(4, 4, 56, 56);
    c.strokeStyle = '#34d399'; c.lineWidth = 4; c.strokeRect(6, 6, 52, 52);
    c.fillStyle = '#a7f3d0'; c.font = 'bold 20px sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('IN', 32, 34);
  });
  withCell(960, 256, 64, 64, 'sink_box', (c) => {
    c.fillStyle = '#7f1d1d'; c.fillRect(4, 4, 56, 56);
    c.strokeStyle = '#f87171'; c.lineWidth = 4; c.strokeRect(6, 6, 52, 52);
    c.fillStyle = '#fecaca'; c.font = 'bold 18px sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OUT', 32, 34);
  });

  // ---- Rows 5-6 (y=320..448): 2x2 Machines (128x128 each) ----
  // Mining Drill
  withCell(0, 320, 128, 128, 'drill', (c) => {
    c.fillStyle = '#1e242b'; c.beginPath(); c.roundRect(6, 6, 116, 116, 10); c.fill();
    c.fillStyle = '#475569'; c.beginPath(); c.roundRect(10, 10, 108, 108, 8); c.fill();
    // Steel trusses
    c.fillStyle = '#334155'; c.fillRect(16, 16, 96, 96);
    c.fillStyle = '#d97706'; c.fillRect(10, 10, 108, 14);
    c.fillStyle = '#f59e0b'; c.fillRect(14, 13, 100, 5);
    // Output chute facing NORTH (top)
    c.fillStyle = '#0f172a'; c.fillRect(40, 2, 48, 18);
    c.fillStyle = '#facc15';
    c.beginPath(); c.moveTo(64, 4); c.lineTo(78, 16); c.lineTo(50, 16); c.closePath(); c.fill();
    // Circular pit
    c.fillStyle = '#0f172a'; c.beginPath(); c.arc(64, 68, 36, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#94a3b8'; c.lineWidth = 4; c.stroke();
    // Corner bolts
    c.fillStyle = '#cbd5e1';
    for (const [bx, by] of [[20, 108], [108, 108], [20, 32], [108, 32]]) {
      c.beginPath(); c.arc(bx, by, 4, 0, Math.PI * 2); c.fill();
    }
  });
  withCell(128, 320, 128, 128, 'drill_auger', (c) => {
    c.translate(64, 64);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.fillStyle = '#cbd5e1';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(30, -8); c.lineTo(24, 10); c.closePath(); c.fill();
      c.fillStyle = '#64748b';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(24, 10); c.lineTo(8, 12); c.closePath(); c.fill();
    }
    c.fillStyle = '#f59e0b'; c.beginPath(); c.arc(0, 0, 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1e293b'; c.beginPath(); c.arc(0, 0, 4, 0, Math.PI * 2); c.fill();
  });

  // Electric Furnace
  withCell(256, 320, 128, 128, 'furnace', (c) => {
    c.fillStyle = '#1c1f24'; c.beginPath(); c.roundRect(6, 6, 116, 116, 10); c.fill();
    c.fillStyle = '#52525b'; c.beginPath(); c.roundRect(10, 10, 108, 108, 8); c.fill();
    // Brick border rings
    c.fillStyle = '#71717a'; c.fillRect(16, 16, 96, 96);
    c.fillStyle = '#3f3f46'; c.fillRect(26, 26, 76, 76);
    // Chamber grate
    c.fillStyle = '#18181b'; c.beginPath(); c.arc(64, 64, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#a1a1aa'; c.lineWidth = 4; c.stroke();
    // Vents
    c.fillStyle = '#27272a';
    for (let i = 0; i < 4; i++) {
      c.fillRect(14, 30 + i * 18, 10, 8);
      c.fillRect(104, 30 + i * 18, 10, 8);
    }
    // Red accent pipes
    c.fillStyle = '#c2410c';
    c.fillRect(28, 12, 18, 12); c.fillRect(82, 12, 18, 12);
  });
  withCell(384, 320, 128, 128, 'furnace_glow', (c) => {
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 34);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.45, '#f97316');
    g.addColorStop(0.85, 'rgba(234,88,12,0.55)');
    g.addColorStop(1, 'rgba(234,88,12,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });

  // Assembler
  withCell(512, 320, 128, 128, 'assembler', (c) => {
    c.fillStyle = '#0f172a'; c.beginPath(); c.roundRect(6, 6, 116, 116, 10); c.fill();
    c.fillStyle = '#1d4ed8'; c.beginPath(); c.roundRect(10, 10, 108, 108, 8); c.fill();
    c.fillStyle = '#1e3a8a'; c.fillRect(18, 18, 92, 92);
    c.fillStyle = '#334155'; c.beginPath(); c.roundRect(24, 24, 80, 80, 8); c.fill();
    // Side brass bumpers
    c.fillStyle = '#94a3b8';
    c.fillRect(8, 38, 12, 52); c.fillRect(108, 38, 12, 52);
    c.fillRect(38, 8, 52, 12); c.fillRect(38, 108, 52, 12);
    // Center pit
    c.fillStyle = '#0f172a'; c.beginPath(); c.arc(64, 64, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#60a5fa'; c.lineWidth = 3; c.stroke();
  });
  withCell(640, 320, 128, 128, 'assembler_gear', (c) => {
    c.translate(64, 64);
    c.fillStyle = '#93c5fd';
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.fillRect(-5, -26, 10, 12);
    }
    c.fillStyle = '#60a5fa'; c.beginPath(); c.arc(0, 0, 19, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1e293b'; c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.fill();
  });

  // Generator (Steam/Coal power plant)
  withCell(768, 320, 128, 128, 'generator', (c) => {
    c.fillStyle = '#1c1f24'; c.beginPath(); c.roundRect(6, 6, 116, 116, 10); c.fill();
    c.fillStyle = '#475569'; c.beginPath(); c.roundRect(10, 10, 108, 108, 8); c.fill();
    // Turbine cylinder left
    c.fillStyle = '#334155'; c.beginPath(); c.roundRect(18, 22, 44, 84, 12); c.fill();
    c.fillStyle = '#64748b';
    for (let y = 30; y < 98; y += 14) c.fillRect(20, y, 40, 6);
    // Boiler right
    c.fillStyle = '#292524'; c.beginPath(); c.roundRect(68, 18, 44, 92, 8); c.fill();
    c.strokeStyle = '#d97706'; c.lineWidth = 4; c.stroke();
    // Smokestack
    c.fillStyle = '#0f172a'; c.beginPath(); c.arc(90, 42, 16, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#78716c'; c.lineWidth = 4; c.stroke();
    // Copper coil
    c.fillStyle = '#ea580c'; c.fillRect(62, 54, 8, 20);
  });
  withCell(896, 320, 128, 128, 'generator_glow', (c) => {
    const g = c.createRadialGradient(90, 84, 3, 90, 84, 24);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.5, '#f97316');
    g.addColorStop(1, 'rgba(234,88,12,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });

  // ---- Rows 7-9 (y=448..640): Lab, Rocket Silo (192x192), Rocket, Plume ----
  withCell(0, 448, 128, 128, 'lab', (c) => {
    c.fillStyle = '#0f172a'; c.beginPath(); c.roundRect(6, 6, 116, 116, 12); c.fill();
    c.fillStyle = '#334155'; c.beginPath(); c.roundRect(12, 12, 104, 104, 10); c.fill();
    c.strokeStyle = '#38bdf8'; c.lineWidth = 4; c.stroke();
    // Dome ring
    c.fillStyle = '#0c4a6e'; c.beginPath(); c.arc(64, 64, 40, 0, Math.PI * 2); c.fill();
    const g = c.createRadialGradient(54, 52, 6, 64, 64, 40);
    g.addColorStop(0, '#bae6fd');
    g.addColorStop(0.45, '#0284c7');
    g.addColorStop(1, '#082f49');
    c.fillStyle = g; c.beginPath(); c.arc(64, 64, 34, 0, Math.PI * 2); c.fill();
    // Specular highlight
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); c.ellipse(50, 48, 12, 6, -0.6, 0, Math.PI * 2); c.fill();
  });
  withCell(128, 448, 128, 128, 'lab_glow', (c) => {
    const g = c.createRadialGradient(64, 64, 6, 64, 64, 56);
    g.addColorStop(0, 'rgba(186,230,253,0.95)');
    g.addColorStop(0.4, 'rgba(56,189,248,0.6)');
    g.addColorStop(1, 'rgba(56,189,248,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });

  // Rocket Silo 3x3 (192x192)
  withCell(256, 448, 192, 192, 'silo', (c) => {
    c.fillStyle = '#18181b'; c.fillRect(0, 0, 192, 192);
    c.fillStyle = '#52525b'; c.fillRect(6, 6, 180, 180);
    // Hazard border stripes
    c.save();
    c.beginPath(); c.rect(6, 6, 180, 180); c.rect(20, 20, 152, 152); c.clip('evenodd');
    c.fillStyle = '#facc15'; c.fillRect(0, 0, 192, 192);
    c.fillStyle = '#18181b';
    for (let i = -192; i < 384; i += 24) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 12, 0); c.lineTo(i - 180, 192); c.lineTo(i - 192, 192); c.closePath(); c.fill();
    }
    c.restore();
    // Concrete pad
    c.fillStyle = '#3f3f46'; c.fillRect(20, 20, 152, 152);
    // Deep launch pit
    const g = c.createRadialGradient(96, 96, 18, 96, 96, 68);
    g.addColorStop(0, '#09090b'); g.addColorStop(0.75, '#18181b'); g.addColorStop(1, '#27272a');
    c.fillStyle = g; c.beginPath(); c.arc(96, 96, 64, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#71717a'; c.lineWidth = 5; c.stroke();
    // Launch gantry arms
    c.fillStyle = '#dc2626';
    c.fillRect(22, 86, 26, 20); c.fillRect(144, 86, 26, 20);
    c.fillRect(86, 22, 20, 26); c.fillRect(86, 144, 20, 26);
    // Corner beacons
    c.fillStyle = '#f97316';
    for (const [bx, by] of [[30,30],[162,30],[30,162],[162,162]]) {
      c.beginPath(); c.arc(bx, by, 6, 0, Math.PI * 2); c.fill();
    }
  });

  // Rocket body (128x192)
  withCell(448, 448, 128, 192, 'rocket', (c) => {
    // Fins
    c.fillStyle = '#dc2626';
    c.beginPath(); c.moveTo(40, 126); c.lineTo(14, 178); c.lineTo(44, 166); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(88, 126); c.lineTo(114, 178); c.lineTo(84, 166); c.closePath(); c.fill();
    // Fuselage
    const g = c.createLinearGradient(36, 0, 92, 0);
    g.addColorStop(0, '#94a3b8'); g.addColorStop(0.35, '#f8fafc'); g.addColorStop(0.75, '#e2e8f0'); g.addColorStop(1, '#64748b');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(64, 8);
    c.quadraticCurveTo(96, 52, 92, 166);
    c.lineTo(36, 166);
    c.quadraticCurveTo(32, 52, 64, 8);
    c.fill();
    // Nose stripe
    c.fillStyle = '#ef4444';
    c.beginPath(); c.moveTo(64, 8); c.quadraticCurveTo(80, 30, 84, 52); c.lineTo(44, 52); c.quadraticCurveTo(48, 30, 64, 8); c.fill();
    // Porthole
    c.fillStyle = '#0ea5e9'; c.beginPath(); c.arc(64, 86, 11, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#334155'; c.lineWidth = 4; c.stroke();
    // Nozzle
    c.fillStyle = '#1e293b';
    c.beginPath(); c.moveTo(46, 166); c.lineTo(82, 166); c.lineTo(90, 186); c.lineTo(38, 186); c.closePath(); c.fill();
  });

  // Exhaust plume (64x128)
  withCell(576, 448, 64, 128, 'plume', (c) => {
    const g = c.createRadialGradient(32, 16, 4, 32, 52, 60);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(253,224,71,0.95)');
    g.addColorStop(0.6, 'rgba(249,115,22,0.75)');
    g.addColorStop(1, 'rgba(239,68,68,0)');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(32, 54, 28, 60, 0, 0, Math.PI * 2); c.fill();
  });

  // ---- Rows 10-11 (y=640..768): 22 Distinct Item Sprites (64x64) ----
  function drawItem(id, fn) {
    const num = ITEM_ID[id];
    const col = (num - 1) % 16;
    const row = Math.floor((num - 1) / 16);
    withCell(col * 64, 640 + row * 64, 64, 64, `item_${id}`, (c) => {
      c.save();
      fn(c, ITEMS[num]);
      c.restore();
    });
  }

  function oreCluster(c, col, acc) {
    const blobs = [[20,38,14],[42,36,13],[30,22,13],[34,44,12]];
    c.fillStyle = '#0f172a';
    for (const [x,y,r] of blobs) { c.beginPath(); c.arc(x, y, r + 2, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = col;
    for (const [x,y,r] of blobs) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = acc;
    c.beginPath(); c.arc(26, 18, 6, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(17, 34, 5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(40, 31, 5, 0, Math.PI * 2); c.fill();
  }
  function plateIcon(c, col, acc, doubleBar) {
    c.save();
    c.translate(32, 32); c.rotate(-0.22);
    c.fillStyle = '#0f172a'; c.beginPath(); c.roundRect(-24, -15, 48, 30, 5); c.fill();
    c.fillStyle = col; c.beginPath(); c.roundRect(-21, -12, 42, 24, 4); c.fill();
    c.fillStyle = acc; c.fillRect(-19, -10, 38, 8);
    if (doubleBar) {
      c.fillStyle = '#334155'; c.fillRect(-21, 0, 42, 3);
      c.fillStyle = acc; c.fillRect(-19, 4, 38, 4);
    }
    c.restore();
  }

  drawItem('iron_ore', (c, it) => oreCluster(c, it.color, it.accent));
  drawItem('copper_ore', (c, it) => oreCluster(c, it.color, it.accent));
  drawItem('coal', (c, it) => oreCluster(c, it.color, it.accent));
  drawItem('stone', (c, it) => oreCluster(c, it.color, it.accent));
  drawItem('iron_plate', (c, it) => plateIcon(c, it.color, it.accent, false));
  drawItem('copper_plate', (c, it) => plateIcon(c, it.color, it.accent, false));
  drawItem('stone_brick', (c, it) => {
    c.fillStyle = '#1c1917'; c.fillRect(10, 14, 44, 36);
    c.fillStyle = it.color; c.fillRect(13, 17, 19, 14); c.fillRect(34, 17, 17, 14);
    c.fillRect(13, 33, 11, 14); c.fillRect(26, 33, 25, 14);
    c.fillStyle = it.accent; c.fillRect(14, 18, 17, 4); c.fillRect(35, 18, 15, 4);
  });
  drawItem('steel_plate', (c, it) => plateIcon(c, it.color, it.accent, true));
  drawItem('gear', (c, it) => {
    c.translate(32, 32);
    c.fillStyle = '#0f172a'; c.beginPath(); c.arc(0, 0, 24, 0, Math.PI * 2); c.fill();
    c.fillStyle = it.accent;
    for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.fillRect(-5, -24, 10, 12); }
    c.fillStyle = it.color; c.beginPath(); c.arc(0, 0, 17, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1e293b'; c.beginPath(); c.arc(0, 0, 7, 0, Math.PI * 2); c.fill();
  });
  drawItem('copper_wire', (c, it) => {
    c.strokeStyle = '#451a03'; c.lineWidth = 10;
    c.beginPath(); c.arc(26, 32, 13, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(38, 32, 13, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = it.color; c.lineWidth = 6;
    c.beginPath(); c.arc(26, 32, 13, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(38, 32, 13, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = it.accent; c.lineWidth = 2;
    c.beginPath(); c.arc(26, 32, 13, -1.5, 0.3); c.stroke();
    c.beginPath(); c.arc(38, 32, 13, -1.5, 0.3); c.stroke();
  });
  drawItem('pipe', (c, it) => {
    c.fillStyle = '#0f172a'; c.fillRect(10, 20, 44, 24);
    c.fillStyle = it.color; c.fillRect(12, 23, 40, 18);
    c.fillStyle = it.accent; c.fillRect(12, 25, 40, 6);
    c.fillStyle = '#334155'; c.fillRect(10, 18, 7, 28); c.fillRect(47, 18, 7, 28);
  });
  drawItem('circuit', (c, it) => {
    c.fillStyle = '#052e16'; c.beginPath(); c.roundRect(10, 12, 44, 40, 5); c.fill();
    c.fillStyle = it.color; c.beginPath(); c.roundRect(13, 15, 38, 34, 4); c.fill();
    c.strokeStyle = '#facc15'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(16, 24); c.lineTo(30, 24); c.lineTo(36, 32); c.lineTo(48, 32); c.stroke();
    c.beginPath(); c.moveTo(16, 39); c.lineTo(28, 39); c.lineTo(34, 42); c.stroke();
    c.fillStyle = '#18181b'; c.fillRect(24, 24, 16, 16);
    c.fillStyle = it.accent; c.fillRect(28, 28, 8, 8);
  });
  drawItem('belt_part', (c, it) => {
    c.fillStyle = '#18181b'; c.beginPath(); c.roundRect(12, 16, 40, 32, 6); c.fill();
    c.fillStyle = it.color; c.fillRect(15, 19, 34, 6); c.fillRect(15, 39, 34, 6);
    c.fillStyle = '#475569'; c.fillRect(15, 25, 34, 14);
    c.strokeStyle = it.accent; c.lineWidth = 3;
    c.beginPath(); c.moveTo(26, 26); c.lineTo(36, 32); c.lineTo(26, 38); c.stroke();
  });
  drawItem('ins_part', (c, it) => {
    c.fillStyle = '#0f172a'; c.beginPath(); c.arc(20, 42, 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = it.color; c.beginPath(); c.arc(20, 42, 7, 0, Math.PI * 2); c.fill();
    c.strokeStyle = it.accent; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(20, 42); c.lineTo(42, 20); c.stroke();
    c.fillStyle = '#e2e8f0'; c.fillRect(38, 12, 14, 5); c.fillRect(46, 16, 5, 14);
  });
  drawItem('engine', (c, it) => {
    c.fillStyle = '#0f172a'; c.beginPath(); c.roundRect(10, 14, 44, 36, 6); c.fill();
    c.fillStyle = it.color; c.beginPath(); c.roundRect(13, 17, 38, 30, 5); c.fill();
    c.fillStyle = '#e2e8f0';
    c.beginPath(); c.arc(24, 32, 9, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(42, 32, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f97316'; c.fillRect(28, 14, 8, 8);
    c.fillStyle = '#334155'; c.beginPath(); c.arc(24, 32, 4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(42, 32, 4, 0, Math.PI * 2); c.fill();
  });
  drawItem('adv_circuit', (c, it) => {
    c.fillStyle = '#450a0a'; c.beginPath(); c.roundRect(10, 12, 44, 40, 5); c.fill();
    c.fillStyle = it.color; c.beginPath(); c.roundRect(13, 15, 38, 34, 4); c.fill();
    c.fillStyle = '#18181b'; c.fillRect(20, 22, 24, 20);
    c.strokeStyle = '#fde047'; c.lineWidth = 2.5;
    c.strokeRect(16, 18, 32, 28);
    c.fillStyle = '#22c55e'; c.fillRect(24, 27, 6, 10);
    c.fillStyle = '#38bdf8'; c.fillRect(34, 27, 6, 10);
  });
  drawItem('rocket_fuel', (c, it) => {
    c.fillStyle = '#1c1917'; c.beginPath(); c.roundRect(16, 10, 32, 44, 7); c.fill();
    c.fillStyle = it.color; c.beginPath(); c.roundRect(19, 14, 26, 36, 5); c.fill();
    c.fillStyle = '#18181b'; c.fillRect(19, 25, 26, 14);
    c.fillStyle = it.accent;
    c.beginPath(); c.moveTo(32, 26); c.quadraticCurveTo(38, 33, 32, 38); c.quadraticCurveTo(26, 33, 32, 26); c.fill();
  });
  drawItem('rocket_frame', (c, it) => {
    c.fillStyle = '#0f172a';
    c.beginPath(); c.moveTo(32, 8); c.lineTo(52, 50); c.lineTo(12, 50); c.closePath(); c.fill();
    c.fillStyle = it.color;
    c.beginPath(); c.moveTo(32, 13); c.lineTo(47, 47); c.lineTo(17, 47); c.closePath(); c.fill();
    c.fillStyle = '#ef4444'; c.fillRect(20, 36, 24, 6);
    c.fillStyle = '#334155'; c.beginPath(); c.arc(32, 29, 4, 0, Math.PI * 2); c.fill();
  });
  function drawSciFlask(c, col, acc) {
    c.fillStyle = '#0f172a';
    c.beginPath(); c.arc(32, 38, 17, 0, Math.PI * 2); c.fill();
    c.fillRect(25, 11, 14, 14);
    c.fillStyle = '#e2e8f0';
    c.fillRect(27, 13, 10, 12);
    c.fillRect(24, 11, 16, 4);
    c.fillStyle = col;
    c.beginPath(); c.arc(32, 38, 14, 0, Math.PI * 2); c.fill();
    c.fillStyle = acc;
    c.beginPath(); c.ellipse(27, 34, 5, 3, -0.5, 0, Math.PI * 2); c.fill();
  }
  drawItem('sci_red', (c, it) => drawSciFlask(c, it.color, it.accent));
  drawItem('sci_green', (c, it) => drawSciFlask(c, it.color, it.accent));
  drawItem('sci_blue', (c, it) => drawSciFlask(c, it.color, it.accent));

  // ---- Row 13 (y=832..896): Terrain & Ore tile textures ----
  function drawGroundTile(c, base, speckA, speckB, seed) {
    c.fillStyle = base; c.fillRect(0, 0, 64, 64);
    const rng = mulberry32(seed);
    for (let i = 0; i < 42; i++) {
      c.fillStyle = i % 2 === 0 ? speckA : speckB;
      const x = Math.floor(rng() * 62), y = Math.floor(rng() * 62);
      const s = 1 + Math.floor(rng() * 3);
      c.fillRect(x, y, s, s);
    }
    // Subtle industrial tile border
    c.strokeStyle = 'rgba(0,0,0,0.10)'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, 63, 63);
  }
  withCell(0, 832, 64, 64, 'ground_0', (c) => drawGroundTile(c, '#3b423a', '#424a41', '#353c34', 11), 0.5);
  withCell(64, 832, 64, 64, 'ground_1', (c) => drawGroundTile(c, '#3a4139', '#414940', '#343b33', 22), 0.5);
  withCell(128, 832, 64, 64, 'ground_2', (c) => drawGroundTile(c, '#3c433b', '#434b42', '#363d35', 33), 0.5);
  withCell(192, 832, 64, 64, 'ground_3', (c) => drawGroundTile(c, '#3b423a', '#40483f', '#353c34', 44), 0.5);

  function drawOreTile(c, dark, mid, hi, seed) {
    const rng = mulberry32(seed);
    for (let i = 0; i < 9; i++) {
      const x = 10 + rng() * 44, y = 10 + rng() * 44, r = 5 + rng() * 7;
      c.fillStyle = dark; c.beginPath(); c.arc(x + 1, y + 2, r, 0, Math.PI * 2); c.fill();
      c.fillStyle = mid; c.beginPath(); c.arc(x, y, r * 0.88, 0, Math.PI * 2); c.fill();
      c.fillStyle = hi; c.beginPath(); c.arc(x - r * 0.25, y - r * 0.25, r * 0.34, 0, Math.PI * 2); c.fill();
    }
  }
  withCell(256, 832, 64, 64, 'ore_1', (c) => drawOreTile(c, '#1e293b', '#5d84a3', '#a6c8e0', 101));
  withCell(320, 832, 64, 64, 'ore_2', (c) => drawOreTile(c, '#451a03', '#c86e3c', '#f5ab78', 202));
  withCell(384, 832, 64, 64, 'ore_3', (c) => drawOreTile(c, '#090b0f', '#262b33', '#525b69', 303));
  withCell(448, 832, 64, 64, 'ore_4', (c) => drawOreTile(c, '#44403c', '#9c9584', '#d6d0c0', 404));

  return {
    canvas,
    uv(name) { return uvs[name] || uvs.white; },
    rect(name) { return rects[name] || rects.white; },
    has(name) { return !!uvs[name]; },
  };
}

// Helper to stamp a procedural sprite onto a tiny DOM canvas (for toolbar buttons, inspector, recipes)
function renderAtlasIconToCanvas(atlas, name, size = 32) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const r = atlas.rect(name);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(atlas.canvas, r[0], r[1], r[2], r[3], 2, 2, size - 4, size - 4);
  return c;
}
