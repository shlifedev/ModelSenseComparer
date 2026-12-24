// Procedural high-craft code illustrations for all 12 Nocturne Carillon characters.
// Zero image files: every character is rendered on a 440x580 canonical artboard with
// unmistakable silhouettes, layered gradients, rim highlights, filigree, and offscreen caching.

import { CHARACTERS_BY_ID } from './characters.js';

export const ART_W = 440;
export const ART_H = 580;

const spriteCache = new Map();

function createOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function linearGrad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (let i = 0; i < stops.length; i += 2) {
    g.addColorStop(stops[i], stops[i + 1]);
  }
  return g;
}

function radialGrad(ctx, x0, y0, r0, x1, y1, r1, stops) {
  const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (let i = 0; i < stops.length; i += 2) {
    g.addColorStop(stops[i], stops[i + 1]);
  }
  return g;
}

function drawPolygon(ctx, pts, fill, stroke = null, lineWidth = 2) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawStar4(ctx, cx, cy, rOuter, rInner, fill) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawFace(ctx, cx, cy, r, skinTone, eyeColor, opts = {}) {
  // Subtle jaw & chin silhouette
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.85, cy - r * 0.25);
  ctx.quadraticCurveTo(cx - r * 0.9, cy + r * 0.55, cx, cy + r * 1.05);
  ctx.quadraticCurveTo(cx + r * 0.9, cy + r * 0.55, cx + r * 0.85, cy - r * 0.25);
  ctx.arc(cx, cy - r * 0.2, r * 0.86, 0, Math.PI, true);
  ctx.closePath();
  ctx.fillStyle = skinTone;
  ctx.fill();

  // Cheekbone shadow
  ctx.fillStyle = 'rgba(15, 10, 28, 0.14)';
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.12, cy + r * 0.96);
  ctx.quadraticCurveTo(cx + r * 0.82, cy + r * 0.52, cx + r * 0.82, cy - r * 0.2);
  ctx.lineTo(cx + r * 0.45, cy - r * 0.1);
  ctx.quadraticCurveTo(cx + r * 0.48, cy + r * 0.52, cx + r * 0.12, cy + r * 0.96);
  ctx.fill();

  if (!opts.noEyes) {
    const eyeY = cy + r * 0.16;
    const dx = r * 0.36;
    for (const dir of [-1, 1]) {
      const ex = cx + dir * dx;
      // Lash arc
      ctx.strokeStyle = '#120d1a';
      ctx.lineWidth = Math.max(1.8, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(ex - dir * r * 0.2, eyeY - r * 0.04);
      ctx.quadraticCurveTo(ex, eyeY - r * 0.16, ex + dir * r * 0.18, eyeY);
      ctx.stroke();
      // Luminous iris
      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + r * 0.04, r * 0.12, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      // Catchlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - r * 0.04, eyeY + r * 0.01, r * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ============================================================================
// 1. SOLARIS (5★) — Sovereign of the Shattered Sun
// Silhouette: Giant spiked broken solar halo + 6 wide fan-spears + raised arms holding sun + flaring cathedral gown
// ============================================================================
function drawSolaris(ctx, forSilhouette = false) {
  const cx = 220;

  // Backlayer: 6 dramatic radiating golden lance-rays fanning wide symmetrically
  const rayAngles = [-2.42, -2.04, -1.72, -1.42, -1.10, -0.72];
  for (let i = 0; i < rayAngles.length; i++) {
    const a = rayAngles[i];
    const len = i === 1 || i === 4 ? 215 : 182;
    ctx.save();
    ctx.translate(cx, 235);
    ctx.rotate(a + Math.PI / 2);
    const spearGrad = linearGrad(ctx, 0, 0, 0, -len, [
      0, '#92400e',
      0.45, '#f59e0b',
      0.85, '#fef3c7',
      1, '#ffffff'
    ]);
    drawPolygon(ctx, [
      [0, -len],
      [9, -len + 46],
      [4, -36],
      [0, -18],
      [-4, -36],
      [-9, -len + 46]
    ], spearGrad, '#fffbeb', 1);
    // Crossbar filigree on each lance
    drawPolygon(ctx, [[-14, -len + 62], [0, -len + 54], [14, -len + 62], [0, -len + 70]], '#fbbf24');
    ctx.restore();
  }

  // Colossal spiked broken eclipse halo behind head
  ctx.save();
  ctx.translate(cx, 168);
  const haloGrad = linearGrad(ctx, -110, -110, 110, 110, [
    0, '#fffbeb',
    0.35, '#fbbf24',
    0.75, '#b45309',
    1, '#fde68a'
  ]);
  // Outer notched eclipse ring
  ctx.strokeStyle = haloGrad;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0.25, Math.PI * 1.85);
  ctx.stroke();
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 72, -0.4, Math.PI * 1.55);
  ctx.stroke();

  // Sharp radial solar spikes around halo (unmistakable crown silhouette!)
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 - Math.PI / 2;
    const spikeLen = i % 2 === 0 ? 34 : 18;
    ctx.save();
    ctx.rotate(ang);
    drawPolygon(ctx, [
      [0, -88 - spikeLen],
      [5.5, -86],
      [-5.5, -86]
    ], i % 2 === 0 ? '#fef3c7' : '#d97706');
    ctx.restore();
  }
  ctx.restore();

  // Sweeping obsidian-and-gold outer cathedral mantle (wide inverted-V levitating silhouette)
  const mantleGrad = linearGrad(ctx, cx, 195, cx, 555, [
    0, '#1c120d',
    0.55, '#2b1810',
    0.85, '#78350f',
    1, '#fbbf24'
  ]);
  ctx.beginPath();
  ctx.moveTo(cx - 28, 206);
  ctx.bezierCurveTo(cx - 88, 250, cx - 122, 390, cx - 134, 536);
  ctx.lineTo(cx - 64, 504);
  ctx.lineTo(cx - 32, 548);
  ctx.lineTo(cx, 514);
  ctx.lineTo(cx + 32, 548);
  ctx.lineTo(cx + 64, 504);
  ctx.lineTo(cx + 134, 536);
  ctx.bezierCurveTo(cx + 122, 390, cx + 88, 250, cx + 28, 206);
  ctx.closePath();
  ctx.fillStyle = mantleGrad;
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Inner luminous ivory liturgical gown
  const gownGrad = linearGrad(ctx, cx, 212, cx, 530, [
    0, '#fffbeb',
    0.5, '#fde68a',
    0.88, '#d97706',
    1, '#78350f'
  ]);
  ctx.beginPath();
  ctx.moveTo(cx - 24, 214);
  ctx.lineTo(cx - 58, 494);
  ctx.lineTo(cx, 526);
  ctx.lineTo(cx + 58, 494);
  ctx.lineTo(cx + 24, 214);
  ctx.closePath();
  ctx.fillStyle = gownGrad;
  ctx.fill();

  // Central obsidian stole with gold sacred geometry
  drawPolygon(ctx, [
    [cx - 14, 224],
    [cx + 14, 224],
    [cx + 20, 488],
    [cx, 512],
    [cx - 20, 488]
  ], '#160d0a', '#fbbf24', 1.8);
  for (let y = 264; y <= 454; y += 46) {
    drawStar4(ctx, cx, y, 10, 3.5, '#fbbf24');
  }

  // Long billowing white-gold hair flowing behind shoulders
  ctx.beginPath();
  ctx.moveTo(cx - 26, 154);
  ctx.bezierCurveTo(cx - 64, 200, cx - 72, 286, cx - 54, 354);
  ctx.quadraticCurveTo(cx - 34, 326, cx - 22, 270);
  ctx.lineTo(cx + 22, 270);
  ctx.quadraticCurveTo(cx + 34, 326, cx + 54, 354);
  ctx.bezierCurveTo(cx + 72, 286, cx + 64, 200, cx + 26, 154);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, cx, 140, cx, 350, [0, '#fffbeb', 0.6, '#fde68a', 1, '#d97706']);
  ctx.fill();

  // Raised priestly arms holding the miniature eclipsed sun overhead!
  for (const dir of [-1, 1]) {
    // Winged gold shoulder pauldron
    drawPolygon(ctx, [
      [cx + dir * 20, 212],
      [cx + dir * 64, 194],
      [cx + dir * 56, 226],
      [cx + dir * 26, 234]
    ], linearGrad(ctx, cx, 190, cx + dir * 64, 234, [0, '#fef3c7', 1, '#b45309']), '#fffbeb', 1.5);

    // Raised sleeve & graceful forearm reaching up toward the miniature eclipse
    ctx.beginPath();
    ctx.moveTo(cx + dir * 32, 214);
    ctx.quadraticCurveTo(cx + dir * 74, 166, cx + dir * 36, 98);
    ctx.lineTo(cx + dir * 24, 104);
    ctx.quadraticCurveTo(cx + dir * 52, 162, cx + dir * 20, 224);
    ctx.closePath();
    ctx.fillStyle = '#fffbeb';
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Draped golden sleeve ribbon hanging from elbows
    ctx.beginPath();
    ctx.moveTo(cx + dir * 54, 166);
    ctx.quadraticCurveTo(cx + dir * 92, 238, cx + dir * 78, 316);
    ctx.lineTo(cx + dir * 62, 294);
    ctx.quadraticCurveTo(cx + dir * 66, 228, cx + dir * 42, 178);
    ctx.closePath();
    ctx.fillStyle = linearGrad(ctx, cx, 166, cx, 316, [0, '#fef3c7', 1, '#ea580c']);
    ctx.fill();
  }

  // Miniature blazing eclipsed sun held between her hands at top!
  ctx.save();
  ctx.translate(cx, 84);
  if (!forSilhouette) {
    const sunCorona = radialGrad(ctx, 0, 0, 8, 0, 0, 38, [
      0, '#ffffff',
      0.45, '#fbbf24',
      0.78, 'rgba(234, 88, 12, 0.55)',
      1, 'rgba(234, 88, 12, 0)'
    ]);
    ctx.fillStyle = sunCorona;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#09070a';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore();

  // Neck, face, crown & luminous golden eyes
  ctx.fillStyle = '#f8e6d5';
  ctx.fillRect(cx - 7, 188, 14, 24);
  drawFace(ctx, cx, 168, 22, '#fcecdf', '#fbbf24');

  // Front framing hair bangs
  ctx.beginPath();
  ctx.moveTo(cx - 24, 156);
  ctx.quadraticCurveTo(cx - 10, 134, cx, 138);
  ctx.quadraticCurveTo(cx + 10, 134, cx + 24, 156);
  ctx.lineTo(cx + 22, 184);
  ctx.lineTo(cx + 14, 158);
  ctx.lineTo(cx, 166);
  ctx.lineTo(cx - 14, 158);
  ctx.lineTo(cx - 22, 184);
  ctx.closePath();
  ctx.fillStyle = '#fffbeb';
  ctx.fill();

  // High cathedral tiara crown
  drawPolygon(ctx, [
    [cx - 20, 146],
    [cx - 12, 122],
    [cx - 5, 138],
    [cx, 112],
    [cx + 5, 138],
    [cx + 12, 122],
    [cx + 20, 146]
  ], '#fbbf24', '#fffbeb', 1.4);

  // Ornamental gold breastplate ring
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 232, 16, 0, Math.PI * 2);
  ctx.stroke();
  drawStar4(ctx, cx, 232, 12, 4, '#fffbeb');
}

// ============================================================================
// 2. NEREID (5★) — Weaver of the Abyssal Tide
// Silhouette: Graceful S-curved reclining float + massive looping figure-8 veil + oversized crescent whale-bone harp + trailing jellyfish tail
// ============================================================================
function drawNereid(ctx) {
  // Huge figure-8 sweeping silk tidal ribbon behind her (distinct wide flowing silhouette)
  ctx.save();
  const veilGrad = linearGrad(ctx, 30, 80, 410, 520, [
    0, '#0c4a6e',
    0.35, '#06b6d4',
    0.65, '#67e8f9',
    1, '#2dd4bf'
  ]);
  ctx.beginPath();
  ctx.moveTo(46, 210);
  ctx.bezierCurveTo(22, 92, 178, 56, 238, 152);
  ctx.bezierCurveTo(298, 248, 396, 178, 404, 294);
  ctx.bezierCurveTo(410, 392, 314, 434, 270, 384);
  ctx.bezierCurveTo(324, 388, 368, 336, 356, 282);
  ctx.bezierCurveTo(342, 224, 256, 274, 206, 184);
  ctx.bezierCurveTo(160, 102, 74, 134, 86, 220);
  ctx.closePath();
  ctx.fillStyle = veilGrad;
  ctx.fill();
  ctx.strokeStyle = '#cffafe';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Flowing bioluminescent jellyfish tail / mermaid train sweeping down-left
  const tailGrad = linearGrad(ctx, 210, 320, 60, 555, [
    0, '#082f49',
    0.45, '#0e7490',
    0.82, '#22d3ee',
    1, '#a5f3fc'
  ]);
  ctx.beginPath();
  ctx.moveTo(192, 320);
  ctx.bezierCurveTo(154, 392, 92, 436, 48, 536);
  ctx.quadraticCurveTo(96, 514, 128, 488);
  ctx.lineTo(106, 554);
  ctx.quadraticCurveTo(164, 504, 182, 464);
  ctx.lineTo(186, 536);
  ctx.bezierCurveTo(234, 466, 256, 396, 244, 326);
  ctx.closePath();
  ctx.fillStyle = tailGrad;
  ctx.fill();
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Long luminous flowing underwater hair fanning left
  ctx.beginPath();
  ctx.moveTo(176, 152);
  ctx.bezierCurveTo(108, 148, 54, 212, 44, 306);
  ctx.quadraticCurveTo(88, 280, 110, 246);
  ctx.quadraticCurveTo(92, 306, 86, 358);
  ctx.bezierCurveTo(140, 314, 168, 254, 198, 204);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, 50, 150, 200, 350, [0, '#e0f2fe', 0.45, '#22d3ee', 1, '#155e75']);
  ctx.fill();

  // Reclining S-curved torso & abyssal gown
  const dressGrad = linearGrad(ctx, 160, 200, 260, 380, [
    0, '#0f172a',
    0.5, '#0e7490',
    1, '#2dd4bf'
  ]);
  ctx.beginPath();
  ctx.moveTo(178, 204);
  ctx.quadraticCurveTo(152, 264, 184, 336);
  ctx.lineTo(256, 334);
  ctx.quadraticCurveTo(246, 264, 214, 206);
  ctx.closePath();
  ctx.fillStyle = dressGrad;
  ctx.fill();
  ctx.strokeStyle = '#a5f3fc';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Graceful extended arms plucking the oversized crescent harp on the right
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(212, 222);
  ctx.quadraticCurveTo(254, 232, 294, 226);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(180, 226);
  ctx.quadraticCurveTo(222, 268, 272, 266);
  ctx.stroke();

  // Oversized Curved Whale-Bone Celestial Harp sweeping prominently on the right side!
  ctx.save();
  const harpGrad = linearGrad(ctx, 250, 108, 396, 444, [
    0, '#f0f9ff',
    0.45, '#67e8f9',
    0.85, '#0284c7',
    1, '#082f49'
  ]);
  ctx.beginPath();
  ctx.moveTo(278, 106);
  ctx.bezierCurveTo(382, 134, 412, 296, 334, 424);
  ctx.lineTo(270, 388);
  ctx.bezierCurveTo(340, 304, 336, 188, 256, 134);
  ctx.closePath();
  ctx.fillStyle = harpGrad;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Harp pillar + luminous cyan strings
  ctx.strokeStyle = '#a5f3fc';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(272, 114);
  ctx.lineTo(274, 394);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const t = (i + 1) / 7;
    const xTop = 276 + t * 72;
    const yTop = 132 + t * 54;
    const xBot = 276 + t * 52;
    const yBot = 384 - t * 28;
    ctx.beginPath();
    ctx.moveTo(xTop, yTop);
    ctx.lineTo(xBot, yBot);
    ctx.stroke();
  }
  ctx.restore();

  // Head tilted serenely with twin coral-horn hairpins (distinct head silhouette!)
  ctx.save();
  ctx.translate(194, 174);
  ctx.rotate(-0.14);
  drawFace(ctx, 0, 0, 21, '#eff6ff', '#06b6d4');
  // Hair crown + twin sweeping sea-antler hairpins
  ctx.fillStyle = '#cffafe';
  ctx.beginPath();
  ctx.arc(0, -6, 22, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  for (const dir of [-1, 1]) {
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(dir * 14, -18);
    ctx.quadraticCurveTo(dir * 38, -42, dir * 48, -68);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(dir * 34, -44);
    ctx.lineTo(dir * 54, -48);
    ctx.stroke();
  }
  ctx.restore();

  // Bioluminescent pearl stars floating near her harp
  drawStar4(ctx, 308, 248, 12, 4, '#ffffff');
  drawStar4(ctx, 134, 380, 9, 3, '#67e8f9');
  drawStar4(ctx, 360, 174, 8, 2.5, '#2dd4bf');
}

// ============================================================================
// 3. VESPER (5★) — Crimson Blade of the Frozen Hour
// Silhouette: Low aggressive battle lunge + enormous diagonal notched clock-hand greatsword + jagged whipping cloak + single cracked crescent horn
// ============================================================================
function drawVesper(ctx) {
  // Orbiting shattered clockwork gears behind upper blade
  ctx.save();
  ctx.translate(330, 140);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0.3, Math.PI * 1.65);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 1.5 + 0.3;
    ctx.fillStyle = '#dc2626';
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(-5, -54, 10, 12);
    ctx.restore();
  }
  ctx.restore();

  // Jagged whipping crimson-black tattered cloak flying aggressively left!
  const cloakGrad = linearGrad(ctx, 20, 220, 260, 480, [
    0, '#dc2626',
    0.4, '#7f1d1d',
    0.85, '#18181b',
    1, '#09090b'
  ]);
  ctx.beginPath();
  ctx.moveTo(222, 212);
  ctx.lineTo(94, 196);
  ctx.lineTo(126, 238);
  ctx.lineTo(24, 266);
  ctx.lineTo(98, 294);
  ctx.lineTo(36, 354);
  ctx.lineTo(128, 352);
  ctx.lineTo(74, 424);
  ctx.lineTo(192, 376);
  ctx.lineTo(234, 290);
  ctx.closePath();
  ctx.fillStyle = cloakGrad;
  ctx.fill();
  ctx.strokeStyle = '#f87171';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Low lunging armored knight legs (wide aggressive asymmetrical battle stance)
  // Back left braced leg
  drawPolygon(ctx, [
    [200, 352],
    [146, 446],
    [98, 534],
    [138, 538],
    [184, 456],
    [232, 372]
  ], '#18181b', '#52525b', 2);
  // Front right lunging knee-bent leg
  drawPolygon(ctx, [
    [232, 352],
    [306, 422],
    [340, 536],
    [296, 540],
    [268, 442],
    [212, 384]
  ], '#27272a', '#ef4444', 2);

  // Armored waist plates & crimson sash
  drawPolygon(ctx, [
    [186, 296],
    [266, 292],
    [282, 380],
    [176, 386]
  ], '#18181b', '#dc2626', 2);

  // Forward-leaning armored torso with sharp gothic ribs
  drawPolygon(ctx, [
    [194, 210],
    [276, 224],
    [260, 312],
    [188, 304]
  ], linearGrad(ctx, 190, 210, 276, 312, [0, '#3f3f46', 0.5, '#18181b', 1, '#7f1d1d']), '#fafafa', 1.6);

  // Spiked gothic shoulder pauldrons
  drawPolygon(ctx, [
    [178, 218],
    [218, 186],
    [232, 232],
    [182, 248]
  ], '#27272a', '#ef4444', 2);
  drawPolygon(ctx, [
    [256, 214],
    [308, 200],
    [298, 246],
    [254, 244]
  ], '#27272a', '#fafafa', 1.8);

  // ENORMOUS Diagonal Notched Clock-Hand Greatsword slashing from bottom-left to top-right!
  ctx.save();
  ctx.translate(228, 308);
  ctx.rotate(-0.78);
  const bladeGrad = linearGrad(ctx, -20, 0, 340, 0, [
    0, '#18181b',
    0.35, '#7f1d1d',
    0.72, '#ef4444',
    0.92, '#fafafa',
    1, '#ffffff'
  ]);
  // Giant clock-hand blade with distinctive ornate hollow circle & jagged notch
  drawPolygon(ctx, [
    [-124, -6],
    [0, -9],
    [0, 9],
    [-124, 6]
  ], '#27272a', '#ef4444', 1.5); // long hilt & counterweight
  drawPolygon(ctx, [
    [-142, 0],
    [-120, -16],
    [-108, 0],
    [-120, 16]
  ], '#ef4444'); // pommel diamond
  // Crossguard clock-gear arc
  drawPolygon(ctx, [
    [-12, -40],
    [18, -32],
    [18, 32],
    [-12, 40],
    [0, 0]
  ], '#18181b', '#fafafa', 2);
  // Colossal tapered blade with clock-hand ring cutout and fierce notch
  drawPolygon(ctx, [
    [16, -24],
    [195, -30],
    [215, -14],
    [244, -28],
    [328, 0],
    [232, 26],
    [16, 18]
  ], bladeGrad, '#fafafa', 2);
  // Iconic clock-hand ring aperture near blade center
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(138, -2, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fafafa';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Armored Knight Visor Head tilted down + SINGLE dramatic cracked crescent horn!
  ctx.save();
  ctx.translate(248, 184);
  ctx.rotate(0.18);
  drawPolygon(ctx, [
    [-22, -26],
    [18, -28],
    [30, 0],
    [16, 26],
    [-18, 22],
    [-26, -4]
  ], '#18181b', '#e4e4e7', 2);
  // Single huge crimson-edged crescent horn sweeping back-upward
  ctx.beginPath();
  ctx.moveTo(4, -22);
  ctx.quadraticCurveTo(36, -68, -24, -84);
  ctx.quadraticCurveTo(14, -52, -10, -24);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, -20, -84, 24, -22, [0, '#fafafa', 0.45, '#ef4444', 1, '#18181b']);
  ctx.fill();
  // Razor-sharp glowing crimson visor eye-slit + light streak
  drawPolygon(ctx, [[4, -4], [26, -1], [22, 6], [2, 3]], '#ff1e42');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(44, -8);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 4. MYRRH (4★) — Amethyst Hourglass Astrologer
// Silhouette: Giant tilted pointed witch-astrologer hat + large floating crystal hourglass + billowy sleeves
// ============================================================================
function drawMyrrh(ctx) {
  const cx = 236;

  // Floating Giant Crystalline Hourglass hovering on the left side!
  ctx.save();
  ctx.translate(92, 294);
  ctx.rotate(-0.1);
  // Brass frame pillars & caps
  drawPolygon(ctx, [[-44, -84], [44, -84], [38, -70], [-38, -70]], '#d4a574', '#fef3c7', 1.5);
  drawPolygon(ctx, [[-44, 84], [44, 84], [38, 70], [-38, 70]], '#d4a574', '#fef3c7', 1.5);
  ctx.strokeStyle = '#d4a574';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-36, -72); ctx.lineTo(-36, 72);
  ctx.moveTo(36, -72); ctx.lineTo(36, 72);
  ctx.stroke();
  // Amethyst glass bulbs
  const glassGrad = linearGrad(ctx, -30, -70, 30, 70, [0, '#f3e8ff', 0.5, '#a855f7', 1, '#581c87']);
  drawPolygon(ctx, [[-30, -70], [30, -70], [4, 0], [30, 70], [-30, 70], [-4, 0]], glassGrad, '#e9d5ff', 1.8);
  // Glowing golden stardust sand inside
  drawPolygon(ctx, [[-18, -32], [18, -32], [0, -2]], '#fde047');
  drawPolygon(ctx, [[0, 26], [24, 68], [-24, 68]], '#facc15');
  drawStar4(ctx, 0, 0, 9, 3, '#ffffff');
  ctx.restore();

  // Flowing dark-amethyst astrologer skirt & star-lined cloak
  ctx.beginPath();
  ctx.moveTo(cx - 26, 250);
  ctx.bezierCurveTo(cx - 72, 340, cx - 86, 444, cx - 92, 520);
  ctx.quadraticCurveTo(cx, 548, cx + 96, 514);
  ctx.bezierCurveTo(cx + 84, 424, cx + 64, 326, cx + 28, 250);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, cx, 250, cx, 540, [0, '#2e1065', 0.65, '#581c87', 1, '#a855f7']);
  ctx.fill();
  ctx.strokeStyle = '#e2b874';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Wide bell-shaped lantern sleeves
  ctx.beginPath();
  ctx.moveTo(cx - 24, 248);
  ctx.quadraticCurveTo(cx - 86, 286, cx - 96, 340);
  ctx.lineTo(cx - 48, 356);
  ctx.quadraticCurveTo(cx - 44, 306, cx - 18, 278);
  ctx.closePath();
  ctx.fillStyle = '#4c1d95';
  ctx.fill();
  ctx.strokeStyle = '#e9d5ff';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + 24, 248);
  ctx.quadraticCurveTo(cx + 88, 290, cx + 94, 358);
  ctx.lineTo(cx + 46, 366);
  ctx.quadraticCurveTo(cx + 44, 310, cx + 18, 278);
  ctx.closePath();
  ctx.fillStyle = '#4c1d95';
  ctx.fill();
  ctx.stroke();

  // Long lilac twin braids + face
  ctx.fillStyle = '#c084fc';
  ctx.beginPath();
  ctx.ellipse(cx, 212, 30, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  drawFace(ctx, cx, 206, 21, '#fdf2f8', '#9333ea');

  // GIANT Oversized Tilted Pointed Witch-Astrologer Hat (Signature Silhouette!)
  ctx.save();
  ctx.translate(cx, 184);
  ctx.rotate(0.12);
  // Wide curved brim
  ctx.beginPath();
  ctx.ellipse(0, 6, 114, 24, 0, 0, Math.PI * 2);
  ctx.fillStyle = linearGrad(ctx, -114, 0, 114, 0, [0, '#1e1b4b', 0.5, '#4c1d95', 1, '#2e1065']);
  ctx.fill();
  ctx.strokeStyle = '#e2b874';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // Tall crooked steeple crown
  ctx.beginPath();
  ctx.moveTo(-48, 2);
  ctx.quadraticCurveTo(-28, -86, 32, -138);
  ctx.quadraticCurveTo(8, -68, 48, 2);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, -40, -130, 48, 4, [0, '#a855f7', 0.45, '#3b0764', 1, '#1e1b4b']);
  ctx.fill();
  ctx.strokeStyle = '#e2b874';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Crescent moon brooch on hat band
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(-8, -16, 10, 0.3, Math.PI * 1.7);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// 5. CHIRON (4★) — Bastion of the Starwall
// Silhouette: Towering broad heavy armor + colossal hexagonal cathedral tower shield + upright spear
// ============================================================================
function drawChiron(ctx) {
  // Tall upright halberd/spear on right
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(356, 62);
  ctx.lineTo(356, 540);
  ctx.stroke();
  drawPolygon(ctx, [[356, 40], [374, 104], [356, 134], [338, 104]], '#e2e8f0', '#818cf8', 2);

  // Broad armored legs & cape
  drawPolygon(ctx, [[168, 360], [312, 360], [336, 536], [148, 536]], '#1e1b4b', '#6366f1', 2);
  drawPolygon(ctx, [[192, 370], [238, 370], [230, 542], [180, 542]], '#334155', '#cbd5e1', 2);
  drawPolygon(ctx, [[262, 370], [308, 370], [318, 542], [268, 542]], '#334155', '#cbd5e1', 2);

  // Massive broad torso & towering spiked paladin pauldrons
  drawPolygon(ctx, [[174, 198], [326, 198], [306, 372], [194, 372]],
    linearGrad(ctx, 174, 198, 326, 372, [0, '#475569', 0.5, '#1e293b', 1, '#312e81']), '#cbd5e1', 2);
  // Left & Right giant spiked shoulders
  drawPolygon(ctx, [[122, 184], [192, 162], [202, 246], [134, 248]], '#334155', '#e2e8f0', 2);
  drawPolygon(ctx, [[304, 162], [378, 184], [366, 248], [298, 246]], '#334155', '#e2e8f0', 2);

  // Crested Closed Knight Helm
  drawPolygon(ctx, [[222, 126], [278, 126], [286, 176], [250, 202], [214, 176]], '#475569', '#e2e8f0', 2);
  drawPolygon(ctx, [[250, 82], [262, 128], [238, 128]], '#818cf8', '#e2e8f0', 1.5);
  // Glowing T-visor
  drawPolygon(ctx, [[228, 154], [272, 154], [272, 162], [254, 162], [254, 184], [246, 184], [246, 162], [228, 162]], '#a5b4fc');

  // COLOSSAL Hexagonal Cathedral Tower Shield dominating the left side!
  const shieldGrad = linearGrad(ctx, 56, 190, 224, 520, [
    0, '#e2e8f0',
    0.35, '#4f46e5',
    0.75, '#1e1b4b',
    1, '#312e81'
  ]);
  drawPolygon(ctx, [
    [140, 178],
    [226, 220],
    [218, 444],
    [140, 526],
    [62, 444],
    [54, 220]
  ], shieldGrad, '#e2e8f0', 4);
  // Inner glowing amethyst-indigo bastion emblem
  drawPolygon(ctx, [
    [140, 220],
    [194, 248],
    [188, 424],
    [140, 480],
    [92, 424],
    [86, 248]
  ], '#0f172a', '#818cf8', 2.5);
  drawStar4(ctx, 140, 338, 34, 11, '#c7d2fe');
}

// ============================================================================
// 6. SYLVIA (4★) — Nocturne Owl Ranger
// Silhouette: Nimble archer + tall drawn crescent recurve longbow + perched horned owl with spread wings on shoulder + fluttering scarf
// ============================================================================
function drawSylvia(ctx) {
  // Fluttering twin moonlight scarf ribbons streaming right
  ctx.beginPath();
  ctx.moveTo(212, 210);
  ctx.bezierCurveTo(286, 196, 346, 232, 404, 198);
  ctx.lineTo(382, 236);
  ctx.bezierCurveTo(324, 260, 268, 228, 214, 238);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, 212, 210, 404, 220, [0, '#581c87', 1, '#10b981']);
  ctx.fill();

  // Nimble archer stance (side-turned lean)
  drawPolygon(ctx, [[192, 342], [224, 342], [182, 536], [150, 534]], '#1e1b4b', '#a855f7', 1.6);
  drawPolygon(ctx, [[224, 342], [256, 342], [294, 534], [262, 536]], '#1e1b4b', '#a855f7', 1.6);
  // Ranger tunic & asymmetrical hood-cloak
  drawPolygon(ctx, [[184, 210], [254, 216], [272, 368], [174, 376]],
    linearGrad(ctx, 180, 210, 272, 376, [0, '#3b0764', 0.65, '#1e1b4b', 1, '#065f46']), '#c084fc', 1.8);

  // PERCHED HORNED OWL with half-spread wings on her raised right shoulder! (Unmistakable Silhouette!)
  ctx.save();
  ctx.translate(292, 168);
  // Spread owl wings
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(46, -54, 108, -44);
  ctx.quadraticCurveTo(86, 8, 22, 26);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, 0, -40, 108, 26, [0, '#e2e8f0', 0.6, '#64748b', 1, '#3b0764']);
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.quadraticCurveTo(-36, -42, -62, -26);
  ctx.quadraticCurveTo(-44, 10, -12, 24);
  ctx.closePath();
  ctx.fillStyle = '#475569';
  ctx.fill();
  // Owl body & horned head
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.ellipse(0, 14, 18, 26, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -14, 15, 0, Math.PI * 2);
  ctx.fill();
  // Owl ear tufts
  drawPolygon(ctx, [[-12, -22], [-18, -38], [-4, -26]], '#cbd5e1');
  drawPolygon(ctx, [[12, -22], [18, -38], [4, -26]], '#cbd5e1');
  // Glowing emerald owl eyes
  ctx.fillStyle = '#10b981';
  ctx.beginPath(); ctx.arc(-6, -15, 3.5, 0, Math.PI * 2); ctx.arc(6, -15, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Head & ranger hood
  drawFace(ctx, 214, 178, 20, '#f8fafc', '#10b981');
  ctx.beginPath();
  ctx.moveTo(186, 174);
  ctx.quadraticCurveTo(214, 134, 246, 166);
  ctx.lineTo(240, 198);
  ctx.lineTo(226, 166);
  ctx.lineTo(192, 186);
  ctx.closePath();
  ctx.fillStyle = '#581c87';
  ctx.fill();

  // TALL Curved Crescent Recurve Longbow held prominently to the left!
  ctx.save();
  ctx.strokeStyle = linearGrad(ctx, 64, 72, 132, 470, [0, '#ecfdf5', 0.5, '#c084fc', 1, '#581c87']);
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(154, 76);
  ctx.bezierCurveTo(64, 136, 56, 214, 96, 266);
  ctx.bezierCurveTo(56, 326, 68, 412, 162, 468);
  ctx.stroke();
  // Taut glowing bowstring pulled back + luminous emerald moon-arrow!
  ctx.strokeStyle = '#a7f3d0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(154, 76);
  ctx.lineTo(192, 266);
  ctx.lineTo(162, 468);
  ctx.stroke();
  // Glowing arrow
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(194, 266);
  ctx.lineTo(44, 266);
  ctx.stroke();
  drawPolygon(ctx, [[28, 266], [56, 256], [50, 266], [56, 276]], '#ecfdf5');
  ctx.restore();
}

// ============================================================================
// 7. ORPHEO (4★) — Clockwork Puppeteer
// Silhouette: Tall slender gentleman with HIGH TOP-HAT + GIANT HORIZONTAL WINDING KEY protruding from back + raised marionette crossbar
// ============================================================================
function drawOrpheo(ctx) {
  const cx = 224;

  // GIANT Brass Wind-Up Key protruding dramatically to the left from his back!
  ctx.save();
  ctx.translate(cx - 28, 268);
  ctx.fillStyle = linearGrad(ctx, -165, -50, 0, 50, [0, '#fef3c7', 0.5, '#f59e0b', 1, '#92400e']);
  ctx.fillRect(-108, -11, 108, 22);
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(-136, -34, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-136, 34, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Tall slender legs & swallowtail coat
  drawPolygon(ctx, [[cx - 22, 344], [cx - 4, 344], [cx - 12, 540], [cx - 28, 540]], '#18181b');
  drawPolygon(ctx, [[cx + 4, 344], [cx + 22, 344], [cx + 30, 540], [cx + 12, 540]], '#18181b');

  // Flared swallowtail coattails
  ctx.beginPath();
  ctx.moveTo(cx - 26, 304);
  ctx.lineTo(cx - 88, 494);
  ctx.lineTo(cx - 32, 466);
  ctx.lineTo(cx - 6, 356);
  ctx.lineTo(cx + 6, 356);
  ctx.lineTo(cx + 38, 472);
  ctx.lineTo(cx + 84, 502);
  ctx.lineTo(cx + 26, 304);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, cx, 210, cx, 500, [0, '#4a044e', 0.55, '#1e1b4b', 1, '#86198f']);
  ctx.fill();
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Tailored waistcoat torso
  drawPolygon(ctx, [[cx - 26, 210], [cx + 26, 210], [cx + 20, 326], [cx - 20, 326]], '#3b0764', '#f59e0b', 2);

  // Raised right arm holding Marionette Crossbar with glowing strings!
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 22, 224);
  ctx.lineTo(cx + 76, 198);
  ctx.lineTo(cx + 114, 152);
  ctx.stroke();

  // Wooden/gold marionette crossbar & hanging luminous strings
  ctx.save();
  ctx.translate(cx + 124, 154);
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-42, -14); ctx.lineTo(42, 14);
  ctx.moveTo(-14, 34); ctx.lineTo(14, -34);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240, 171, 252, 0.9)';
  ctx.lineWidth = 1.6;
  for (const sx of [-36, -12, 12, 36]) {
    ctx.beginPath();
    ctx.moveTo(sx, sx * 0.3);
    ctx.lineTo(sx * 0.8, 224);
    ctx.stroke();
  }
  // Tiny luminous silhouette doll charm at string bottom
  drawStar4(ctx, 0, 232, 16, 6, '#e879f9');
  ctx.restore();

  // Face with monocle
  drawFace(ctx, cx, 180, 19, '#faf5ff', '#e879f9');
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx + 7, 182, 7, 0, Math.PI * 2);
  ctx.stroke();

  // TALL Iconic Top-Hat (Unmistakable vertical silhouette!)
  ctx.save();
  ctx.translate(cx, 156);
  ctx.rotate(-0.06);
  drawPolygon(ctx, [[-44, 0], [44, 0], [40, 10], [-40, 10]], '#1e1b4b', '#fcd34d', 2);
  drawPolygon(ctx, [[-26, 0], [-34, -84], [34, -84], [26, 0]],
    linearGrad(ctx, 0, -84, 0, 0, [0, '#4a044e', 1, '#0f172a']), '#fcd34d', 2);
  // Magenta ribbon band
  ctx.fillStyle = '#e879f9';
  ctx.fillRect(-27, -14, 54, 12);
  ctx.restore();
}

// ============================================================================
// 8. ROWAN (3★) — Belfry Lantern Keeper
// Silhouette: Slightly hunched hooded watcher in wide bell-shaped rain poncho + tall hooked crook with hanging lantern far right
// ============================================================================
function drawRowan(ctx, forSilhouette = false) {
  // Boots beneath bell poncho
  drawPolygon(ctx, [[146, 446], [174, 446], [166, 534], [136, 534]], '#1e293b');
  drawPolygon(ctx, [[202, 446], [232, 446], [244, 534], [214, 534]], '#1e293b');

  // Wide bell-shaped hooded rain poncho (unmistakable bell silhouette!)
  ctx.beginPath();
  ctx.moveTo(156, 190);
  ctx.bezierCurveTo(106, 250, 82, 366, 68, 456);
  ctx.quadraticCurveTo(186, 488, 286, 448);
  ctx.bezierCurveTo(268, 356, 244, 246, 212, 190);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, 180, 190, 180, 470, [0, '#1e293b', 0.55, '#334155', 1, '#0f766e']);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Deep pointed watcher hood leaning slightly forward
  ctx.beginPath();
  ctx.moveTo(148, 206);
  ctx.quadraticCurveTo(136, 126, 196, 122);
  ctx.quadraticCurveTo(240, 132, 232, 196);
  ctx.lineTo(192, 216);
  ctx.closePath();
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Warm amber eyes gleaming under dark hood shadow
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(198, 174, 3.2, 0, Math.PI * 2);
  ctx.arc(214, 174, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Tall Hooked Iron Shepherd's Crook reaching high and forward!
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(278, 536);
  ctx.lineTo(304, 152);
  ctx.arc(338, 152, 34, Math.PI, 0.25);
  ctx.stroke();

  // Hanging Glowing Brass Lantern suspended from hook!
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(370, 166);
  ctx.lineTo(370, 214);
  ctx.stroke();

  if (!forSilhouette) {
    const glow = radialGrad(ctx, 370, 248, 4, 370, 248, 56, [
      0, '#fffbeb',
      0.35, 'rgba(251, 191, 36, 0.85)',
      1, 'rgba(251, 191, 36, 0)'
    ]);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(370, 248, 56, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPolygon(ctx, [[348, 224], [392, 224], [384, 274], [356, 274]], '#fef3c7', '#475569', 3);
  drawPolygon(ctx, [[344, 224], [370, 206], [396, 224]], '#475569');
  drawPolygon(ctx, [[352, 274], [388, 274], [370, 290]], '#475569');
}

// ============================================================================
// 9. TESSA (3★) — Rooftop Twin-Blade Acrobat
// Silhouette: Compact airborne crouching leap + spiky twin high ponytails + dual wide-spread curved reverse daggers (X silhouette!)
// ============================================================================
function drawTessa(ctx) {
  // High spiky twin ponytails flying upward-outward!
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(220 + dir * 18, 148);
    ctx.quadraticCurveTo(220 + dir * 72, 92, 220 + dir * 116, 126);
    ctx.quadraticCurveTo(220 + dir * 76, 148, 220 + dir * 92, 184);
    ctx.quadraticCurveTo(220 + dir * 50, 166, 220 + dir * 22, 174);
    ctx.closePath();
    ctx.fillStyle = linearGrad(ctx, 220, 100, 220 + dir * 116, 184, [0, '#e0f2fe', 0.5, '#38bdf8', 1, '#1d4ed8']);
    ctx.fill();
  }

  // Dynamic crouched airborne legs tucked mid-leap!
  drawPolygon(ctx, [[192, 306], [126, 360], [166, 444], [198, 434], [168, 366], [220, 326]], '#1e293b', '#38bdf8', 2);
  drawPolygon(ctx, [[236, 306], [312, 344], [280, 442], [248, 432], [272, 358], [218, 326]], '#0f172a', '#38bdf8', 2);

  // Compact acrobat vest & short scarf
  drawPolygon(ctx, [[188, 210], [252, 210], [242, 316], [198, 316]], '#1e3a8a', '#7dd3fc', 2);

  // Outstretched arms holding TWO large curved reverse-grip daggers forming an unmistakable X!
  for (const dir of [-1, 1]) {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(220 + dir * 24, 226);
    ctx.lineTo(220 + dir * 94, 250);
    ctx.stroke();

    // Sweeping curved crescent dagger blade
    ctx.save();
    ctx.translate(220 + dir * 96, 250);
    ctx.scale(dir, 1);
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.quadraticCurveTo(54, -44, 106, -92);
    ctx.quadraticCurveTo(84, -18, 12, 16);
    ctx.closePath();
    ctx.fillStyle = linearGrad(ctx, 0, 0, 106, -92, [0, '#0284c7', 0.65, '#bae6fd', 1, '#ffffff']);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  // Head & playful scarf
  drawFace(ctx, 220, 176, 20, '#fef2f2', '#38bdf8');
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(220, 166, 22, Math.PI, Math.PI * 2);
  ctx.fill();
}

// ============================================================================
// 10. BRAM (3★) — Bronze Bellsmith
// Silhouette: Wide stocky stance + HUGE cylindrical forge hammer slung horizontally across shoulders + thick square beard + heavy flared apron
// ============================================================================
function drawBram(ctx) {
  const cx = 220;

  // HUGE Horizontal Cylindrical Forge Hammer slung across his shoulders! (Unmistakable T-bar Silhouette!)
  ctx.save();
  ctx.translate(cx, 204);
  ctx.rotate(-0.14);
  // Thick oak handle
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-178, -9, 340, 18);
  // Massive riveted bronze-iron cylindrical hammerhead on right
  const headGrad = linearGrad(ctx, 74, -56, 174, 56, [0, '#fed7aa', 0.35, '#b45309', 0.8, '#451a03', 1, '#78350f']);
  drawPolygon(ctx, [
    [76, -54],
    [172, -54],
    [182, -38],
    [182, 38],
    [172, 54],
    [76, 54],
    [66, 38],
    [66, -38]
  ], headGrad, '#fb923c', 2.4);
  // Glowing forge rune seam on hammer
  ctx.strokeStyle = '#fdba74';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(124, -46); ctx.lineTo(124, 46);
  ctx.stroke();
  ctx.restore();

  // Wide sturdy planted boots
  drawPolygon(ctx, [[132, 434], [186, 434], [174, 538], [116, 538]], '#1e293b', '#64748b', 2);
  drawPolygon(ctx, [[254, 434], [308, 434], [324, 538], [266, 538]], '#1e293b', '#64748b', 2);

  // Stocky broad smith torso & flaring heavy leather apron
  drawPolygon(ctx, [[146, 208], [294, 208], [326, 456], [114, 456]],
    linearGrad(ctx, cx, 208, cx, 456, [0, '#475569', 0.45, '#334155', 1, '#7c2d12']), '#fb923c', 2.2);
  // Muscular folded arms gripping hammer handle
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(148, 240); ctx.lineTo(110, 224);
  ctx.moveTo(292, 240); ctx.lineTo(318, 198);
  ctx.stroke();

  // Head + Welder Goggles + Thick Square Beard!
  drawFace(ctx, cx, 166, 24, '#f5d0b5', '#fb923c');
  // Thick unmistakable square beard
  drawPolygon(ctx, [
    [cx - 26, 172],
    [cx + 26, 172],
    [cx + 32, 232],
    [cx, 246],
    [cx - 32, 232]
  ], '#475569', '#94a3b8', 2);
  // Brass smith goggles resting on forehead
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cx - 26, 134, 52, 16);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx - 12, 142, 8, 0, Math.PI * 2);
  ctx.arc(cx + 12, 142, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

// ============================================================================
// 11. IRIS (3★) — Floating Archive Scribe
// Silhouette: Slim upright robed scholar + open grimoire at chest + TWO FLAPPING OPEN BOOKS like wings above shoulders!
// ============================================================================
function drawIris(ctx) {
  const cx = 220;

  // TWO Floating Open Books flapping like butterfly/angel wings above her shoulders! (Signature Silhouette!)
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + dir * 108, 168);
    ctx.rotate(dir * 0.24);
    // Open book cover & fanning pages
    drawPolygon(ctx, [[-48, -32], [0, -14], [48, -32], [44, 28], [0, 38], [-44, 28]], '#0f766e', '#5eead4', 2);
    drawPolygon(ctx, [[-42, -26], [0, -10], [42, -26], [38, 22], [0, 30], [-38, 22]], '#fef3c7', '#94a3b8', 1.4);
    ctx.strokeStyle = '#0d9488';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(0, 30);
    ctx.stroke();
    ctx.restore();
  }

  // Slim vertical scholar robe with teal stole
  drawPolygon(ctx, [
    [cx - 24, 206],
    [cx + 24, 206],
    [cx + 58, 534],
    [cx - 58, 534]
  ], linearGrad(ctx, cx, 206, cx, 534, [0, '#134e4a', 0.6, '#0f172a', 1, '#0d9488']), '#5eead4', 2);
  drawPolygon(ctx, [[cx - 10, 214], [cx + 10, 214], [cx + 14, 524], [cx - 14, 524]], '#fef3c7');

  // Giant Open Grimoire held open at chest
  drawPolygon(ctx, [[cx - 64, 258], [cx, 276], [cx + 64, 258], [cx + 56, 336], [cx, 348], [cx - 56, 336]], '#0f766e', '#5eead4', 2);
  drawPolygon(ctx, [[cx - 56, 264], [cx, 280], [cx + 56, 264], [cx + 50, 328], [cx, 340], [cx - 50, 328]], '#fef3c7');
  drawStar4(ctx, cx, 250, 12, 4, '#5eead4');

  // Neat braided bun hair + round scholar spectacles
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.arc(cx, 134, 15, 0, Math.PI * 2); // high top bun!
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, 168, 24, 0, Math.PI * 2);
  ctx.fill();
  drawFace(ctx, cx, 174, 20, '#fefce8', '#0d9488');
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx - 8, 176, 6.5, 0, Math.PI * 2);
  ctx.arc(cx + 8, 176, 6.5, 0, Math.PI * 2);
  ctx.stroke();
}

// ============================================================================
// 12. GAREN (3★) — Watchtower Pikeman
// Silhouette: Disciplined upright vertical soldier + VERY TALL VERTICAL LANCE WITH TRIANGULAR PENNANT BANNER + plumed helmet crest + triangular half-cape
// ============================================================================
function drawGaren(ctx) {
  const cx = 188;

  // VERY TALL Vertical Lance + Large Fluttering Triangular Pennant Banner on the right!
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(304, 34);
  ctx.lineTo(304, 544);
  ctx.stroke();
  // Lance spearhead
  drawPolygon(ctx, [[304, 18], [316, 78], [304, 96], [292, 78]], '#f8fafc', '#60a5fa', 1.8);
  // Iconic large triangular fluttering pennant flag
  ctx.beginPath();
  ctx.moveTo(307, 94);
  ctx.quadraticCurveTo(366, 108, 412, 134);
  ctx.quadraticCurveTo(364, 162, 307, 178);
  ctx.closePath();
  ctx.fillStyle = linearGrad(ctx, 307, 94, 412, 140, [0, '#1e3a8a', 0.65, '#3b82f6', 1, '#93c5fd']);
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Triangular half-cape sweeping cleanly to the left
  drawPolygon(ctx, [
    [cx - 26, 204],
    [cx - 102, 412],
    [cx - 18, 390],
    [cx + 12, 224]
  ], '#1e3a8a', '#93c5fd', 2);

  // Upright disciplined armored soldier stance
  drawPolygon(ctx, [[cx - 26, 356], [cx - 4, 356], [cx - 8, 540], [cx - 32, 540]], '#334155', '#94a3b8', 1.8);
  drawPolygon(ctx, [[cx + 4, 356], [cx + 26, 356], [cx + 34, 540], [cx + 8, 540]], '#334155', '#94a3b8', 1.8);
  drawPolygon(ctx, [[cx - 32, 204], [cx + 32, 204], [cx + 26, 362], [cx - 26, 362]],
    linearGrad(ctx, cx - 32, 204, cx + 32, 362, [0, '#94a3b8', 0.5, '#334155', 1, '#1e3a8a']), '#f1f5f9', 2);

  // Extended arm holding the vertical lance
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 28, 226);
  ctx.lineTo(298, 252);
  ctx.stroke();

  // Plumed Watchtower Helmet
  drawFace(ctx, cx, 174, 19, '#f1f5f9', '#60a5fa');
  ctx.beginPath();
  ctx.arc(cx, 166, 23, Math.PI * 0.92, Math.PI * 2.08);
  ctx.closePath();
  ctx.fillStyle = '#94a3b8';
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Flowing helmet plume sweeping back
  ctx.beginPath();
  ctx.moveTo(cx, 144);
  ctx.quadraticCurveTo(cx - 12, 92, cx - 64, 118);
  ctx.quadraticCurveTo(cx - 22, 128, cx - 6, 152);
  ctx.closePath();
  ctx.fillStyle = '#60a5fa';
  ctx.fill();
}

const DRAWERS = {
  solaris: drawSolaris,
  nereid: drawNereid,
  vesper: drawVesper,
  myrrh: drawMyrrh,
  chiron: drawChiron,
  sylvia: drawSylvia,
  orpheo: drawOrpheo,
  rowan: drawRowan,
  tessa: drawTessa,
  bram: drawBram,
  iris: drawIris,
  garen: drawGaren
};

/**
 * Returns a cached offscreen canvas of the character illustration (440x580).
 * mode: 'full' | 'silhouette' | 'glow-silhouette'
 */
export function getCharacterSprite(characterId, mode = 'full', tintColor = null) {
  const key = `${characterId}__${mode}__${tintColor || ''}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const isSil = mode !== 'full';
  const baseKey = `${characterId}__${isSil ? 'silbase' : 'full'}__`;
  let baseCanvas = spriteCache.get(baseKey);
  if (!baseCanvas) {
    baseCanvas = createOffscreen(ART_W, ART_H);
    const bctx = baseCanvas.getContext('2d');
    const drawer = DRAWERS[characterId] || drawSolaris;
    bctx.save();
    drawer(bctx, isSil);
    bctx.restore();
    spriteCache.set(baseKey, baseCanvas);
  }

  if (mode === 'full') {
    return baseCanvas;
  }

  const out = createOffscreen(ART_W, ART_H);
  const ctx = out.getContext('2d');
  ctx.drawImage(baseCanvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  if (mode === 'silhouette') {
    ctx.fillStyle = tintColor || '#07090f';
  } else {
    const ch = CHARACTERS_BY_ID[characterId];
    ctx.fillStyle = tintColor || (ch ? ch.palette.primary : '#ffffff');
  }
  ctx.fillRect(0, 0, ART_W, ART_H);
  ctx.globalCompositeOperation = 'source-over';

  spriteCache.set(key, out);
  return out;
}

/**
 * Draws a character sprite cleanly centered and fitted into a target rect (with optional subtle breathing).
 */
export function drawCharacterFitted(ctx, characterId, cx, cy, targetHeight, opts = {}) {
  const mode = opts.mode || 'full';
  const tint = opts.tint || null;
  const sprite = getCharacterSprite(characterId, mode, tint);
  const scale = targetHeight / ART_H;
  const drawW = ART_W * scale;
  const drawH = ART_H * scale;
  const breatheY = opts.breathePhase ? Math.sin(opts.breathePhase) * (targetHeight * 0.012) : 0;

  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  ctx.translate(cx + (opts.offsetX || 0), cy + (opts.offsetY || 0) + breatheY);
  if (opts.rotation) ctx.rotate(opts.rotation);
  if (opts.scaleX || opts.scaleY) ctx.scale(opts.scaleX || 1, opts.scaleY || 1);
  if (opts.shadowColor) {
    ctx.shadowColor = opts.shadowColor;
    ctx.shadowBlur = opts.shadowBlur || 24;
  }
  ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}
