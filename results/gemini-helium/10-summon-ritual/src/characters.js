/* characters.js — 12 unmistakable procedural character illustrations (full-color + silhouette mode) */
(function (MK) {
  'use strict';

  const INK = '#12151e';

  function drawHeadFace(ctx, x, y, r, skin, hairColor, eyeColor, facing) {
    const f = facing || 0;
    // Neck
    ctx.fillStyle = skin;
    ctx.fillRect(x - r * 0.28, y + r * 0.6, r * 0.56, r * 0.75);
    // Face oval
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.84, r, 0, 0, Math.PI * 2);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.07);
    ctx.strokeStyle = 'rgba(18,21,30,0.3)';
    ctx.stroke();

    // Soft side-swept hair bangs framing brow & temples
    ctx.fillStyle = hairColor || '#1e293b';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.86, y - r * 0.16);
    ctx.quadraticCurveTo(x - r * 0.85, y - r * 1.02, x, y - r * 1.02);
    ctx.quadraticCurveTo(x + r * 0.85, y - r * 1.02, x + r * 0.86, y - r * 0.16);
    ctx.quadraticCurveTo(x + r * 0.56, y - r * 0.54, x + r * 0.22, y - r * 0.24);
    ctx.quadraticCurveTo(x, y - r * 0.58, x - r * 0.28, y - r * 0.22);
    ctx.quadraticCurveTo(x - r * 0.58, y - r * 0.56, x - r * 0.86, y - r * 0.16);
    ctx.closePath();
    ctx.fill();

    // Eyes (minimal expressive ink strokes)
    const ex = x + f * r * 0.14;
    ctx.fillStyle = eyeColor || '#1e293b';
    ctx.beginPath();
    ctx.ellipse(ex - r * 0.32, y + r * 0.12, r * 0.115, r * 0.07, -0.1, 0, Math.PI * 2);
    ctx.ellipse(ex + r * 0.28, y + r * 0.12, r * 0.115, r * 0.07, 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Eye catchlight dots
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(ex - r * 0.35, y + r * 0.095, r * 0.036, 0, Math.PI * 2);
    ctx.arc(ex + r * 0.25, y + r * 0.095, r * 0.036, 0, Math.PI * 2);
    ctx.fill();
    // Graceful upper lash / brow
    ctx.strokeStyle = hairColor || '#1e293b';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(ex - r * 0.48, y + r * 0.01);
    ctx.quadraticCurveTo(ex - r * 0.32, y - r * 0.05, ex - r * 0.16, y + r * 0.03);
    ctx.moveTo(ex + r * 0.14, y + r * 0.03);
    ctx.quadraticCurveTo(ex + r * 0.28, y - r * 0.05, ex + r * 0.44, y + r * 0.01);
    ctx.stroke();
    // Soft lip hint
    ctx.strokeStyle = 'rgba(180,82,78,0.55)';
    ctx.lineWidth = Math.max(0.8, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(ex - r * 0.1, y + r * 0.50);
    ctx.quadraticCurveTo(ex, y + r * 0.56, ex + r * 0.1, y + r * 0.50);
    ctx.stroke();
  }

  // ==================== 5★ #1: BAEKSEOL (청화백자 검귀) ====================
  // Unmistakable silhouette: slanted giant bamboo-hat + long diagonal greatsword + twin whipping ink-ribbon sleeves
  function drawBaekseol(ctx, t, compact) {
    const sway = Math.sin(t * 2.1) * 6;
    const sway2 = Math.cos(t * 1.7) * 8;

    // Back whipping ink-ribbon sleeves (huge dynamic curves)
    ctx.save();
    ctx.fillStyle = '#163c9e';
    ctx.beginPath();
    ctx.moveTo(-12, -52);
    ctx.bezierCurveTo(-78, -68 + sway, -126, -16 - sway2, -138, 42 + sway);
    ctx.bezierCurveTo(-110, 26, -74, 8 - sway * 0.5, -26, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6ee7ff';
    ctx.beginPath();
    ctx.moveTo(-36, -34);
    ctx.bezierCurveTo(-82, -40 + sway, -114, -4, -128, 32 + sway);
    ctx.bezierCurveTo(-102, 14, -68, -8, -28, -18);
    ctx.closePath();
    ctx.fill();

    // Right sweeping ribbon tail
    ctx.fillStyle = '#1a49ba';
    ctx.beginPath();
    ctx.moveTo(14, -36);
    ctx.bezierCurveTo(66, -24 - sway, 108, 22 + sway2, 118, 96 - sway);
    ctx.bezierCurveTo(96, 62, 62, 26, 16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Giant diagonal cobalt-porcelain greatsword (slashes bottom-left -> top-right)
    ctx.save();
    ctx.rotate(-0.58 + Math.sin(t * 1.4) * 0.015);
    // Blade body
    const bg = ctx.createLinearGradient(0, -210, 0, 120);
    bg.addColorStop(0, '#eef7ff');
    bg.addColorStop(0.55, '#89d4ff');
    bg.addColorStop(1, '#183f9c');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, -206);
    ctx.lineTo(13, -158);
    ctx.lineTo(11, 86);
    ctx.lineTo(-10, 86);
    ctx.lineTo(-9, -158);
    ctx.closePath();
    ctx.fill();
    // Cobalt ink spine vein
    ctx.fillStyle = '#163a94';
    ctx.beginPath();
    ctx.moveTo(0, -196);
    ctx.lineTo(4, -150);
    ctx.lineTo(3, 80);
    ctx.lineTo(-2, 80);
    ctx.lineTo(-2, -150);
    ctx.closePath();
    ctx.fill();
    // Crescent guard
    ctx.fillStyle = '#0f2354';
    ctx.beginPath();
    ctx.moveTo(-30, 82);
    ctx.quadraticCurveTo(0, 102, 30, 82);
    ctx.quadraticCurveTo(0, 74, -30, 82);
    ctx.fill();
    // Hilt + tassel
    ctx.fillStyle = '#f4f8ff';
    ctx.fillRect(-4, 86, 8, 52);
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(0, 138);
    ctx.lineTo(-8, 168);
    ctx.lineTo(4, 162);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Long flowing obsidian hair (BEHIND robe & collar!)
    ctx.fillStyle = '#0c1630';
    ctx.beginPath();
    ctx.moveTo(-20, -98);
    ctx.bezierCurveTo(-40, -52, -50 + sway * 0.4, 8, -36 + sway * 0.5, 58);
    ctx.lineTo(32 - sway * 0.2, 52);
    ctx.bezierCurveTo(42, -12, 34, -58, 20, -98);
    ctx.closePath();
    ctx.fill();

    // Tall porcelain inner robe (high-key ivory white with cobalt hems)
    const rg = ctx.createLinearGradient(0, -56, 0, 152);
    rg.addColorStop(0, '#f8fbff');
    rg.addColorStop(0.62, '#dceaff');
    rg.addColorStop(1, '#204ab5');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(-24, -56);
    ctx.lineTo(24, -56);
    ctx.bezierCurveTo(38, 12, 54, 82, 66, 152);
    ctx.lineTo(14, 144);
    ctx.lineTo(2, 92);
    ctx.lineTo(-14, 148);
    ctx.lineTo(-60, 142);
    ctx.bezierCurveTo(-48, 72, -36, 16, -24, -56);
    ctx.closePath();
    ctx.fill();

    // Dark cobalt outer haori panels + lapels
    ctx.fillStyle = '#14307c';
    ctx.beginPath();
    ctx.moveTo(-24, -56);
    ctx.lineTo(-6, -42);
    ctx.lineTo(-16, 146);
    ctx.lineTo(-56, 138);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(24, -56);
    ctx.lineTo(8, -42);
    ctx.lineTo(24, 142);
    ctx.lineTo(62, 148);
    ctx.closePath();
    ctx.fill();

    // Crisp crossed porcelain collar (동정)
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, -56);
    ctx.lineTo(6, -18);
    ctx.moveTo(16, -56);
    ctx.lineTo(-6, -18);
    ctx.stroke();

    // White porcelain sash & waist knot
    ctx.fillStyle = '#edf5ff';
    ctx.fillRect(-29, -4, 58, 18);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-29, 3, 58, 5);
    // Flowing sash ribbon
    ctx.strokeStyle = '#6ee7ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, 14);
    ctx.quadraticCurveTo(-24 + sway * 0.6, 56, -40 + sway, 98);
    ctx.stroke();

    drawHeadFace(ctx, 2, -88, 18, '#f5f8ff', '#0f1d3e', '#2563eb', 0.2);

    // Wide asymmetric winged bamboo hat (삿갓) — iconic silhouette anchor!
    ctx.save();
    ctx.translate(-2, -104);
    ctx.rotate(-0.16);
    const hg = ctx.createLinearGradient(-84, -36, 86, 22);
    hg.addColorStop(0, '#0f2354');
    hg.addColorStop(0.5, '#f0f7ff');
    hg.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(-86, 10);
    ctx.quadraticCurveTo(-18, -48, 0, -42);
    ctx.quadraticCurveTo(22, -46, 88, 16);
    ctx.quadraticCurveTo(0, 0, -86, 10);
    ctx.closePath();
    ctx.fill();
    // Hat rim cobalt stripe
    ctx.strokeStyle = '#6ee7ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-84, 9);
    ctx.quadraticCurveTo(0, -1, 86, 15);
    ctx.stroke();
    // Crescent hairpin spike jutting high on right
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(14, -28);
    ctx.lineTo(62, -62);
    ctx.lineTo(22, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (!compact) {
      // Cobalt plum-blossom accents on hem
      ctx.fillStyle = '#a5d8ff';
      [[-32, 92], [38, 110], [22, 62]].forEach(([px, py]) => {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + t * 0.1;
          ctx.beginPath();
          ctx.arc(px + Math.cos(a) * 5, py + Math.sin(a) * 5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
  }

  // ==================== 5★ #2: JUJAKRYEON (적요 화신) ====================
  // Unmistakable silhouette: huge twin blazing phoenix wings + tall lotus crown + ascending flame sash
  function drawJujakryeon(ctx, t, compact) {
    const flap = Math.sin(t * 2.4) * 0.08;
    const wave = Math.sin(t * 2.8) * 10;

    // Back blazing lotus-sun mandala ring
    if (!compact) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,179,64,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -56, 86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Twin massive phoenix wings (symmetrical dramatic silhouette!)
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.scale(dir, 1);
      ctx.translate(18, -50);
      ctx.rotate(-0.18 + flap);
      // Outer flame wing feather fan
      const wg = ctx.createLinearGradient(0, -80, 150, 40);
      wg.addColorStop(0, '#fff0b8');
      wg.addColorStop(0.32, '#ffb340');
      wg.addColorStop(0.7, '#e63428');
      wg.addColorStop(1, '#5e0f0c');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(36, -68, 96, -108, 138, -112);
      ctx.bezierCurveTo(118, -72, 108, -56, 132, -48);
      ctx.bezierCurveTo(106, -24, 96, -10, 118, 4);
      ctx.bezierCurveTo(86, 18, 68, 26, 88, 44);
      ctx.bezierCurveTo(50, 44, 24, 34, 0, 26);
      ctx.closePath();
      ctx.fill();
      // Dark ember feather spines
      if (!compact) {
        ctx.strokeStyle = '#6b0f0c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(6, 4);
        ctx.quadraticCurveTo(64, -58, 126, -102);
        ctx.moveTo(10, 12);
        ctx.quadraticCurveTo(62, -22, 122, -44);
        ctx.moveTo(8, 20);
        ctx.quadraticCurveTo(54, 4, 106, 6);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Swirling molten ribbon arcs behind knees (upward eruption look)
    ctx.save();
    ctx.fillStyle = '#ff6b2b';
    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.bezierCurveTo(-78, 42 + wave, -92, 112, -32, 162);
    ctx.bezierCurveTo(-56, 114, -46, 56, -8, 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb340';
    ctx.beginPath();
    ctx.moveTo(26, 10);
    ctx.bezierCurveTo(80, 38 - wave, 96, 108, 36, 164);
    ctx.bezierCurveTo(58, 116, 48, 58, 10, 28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Long billowing crimson-black hair (BEHIND sovereign dress & armor!)
    ctx.fillStyle = '#240709';
    ctx.beginPath();
    ctx.moveTo(-22, -98);
    ctx.bezierCurveTo(-48, -56, -46, -12, -30, 32);
    ctx.lineTo(30, 32);
    ctx.bezierCurveTo(46, -12, 48, -56, 22, -98);
    ctx.closePath();
    ctx.fill();

    // Sovereign vermilion court dress (inverted flame skirt)
    const dg = ctx.createLinearGradient(0, -64, 0, 164);
    dg.addColorStop(0, '#4f0c0b');
    dg.addColorStop(0.38, '#b81d18');
    dg.addColorStop(0.76, '#f25729');
    dg.addColorStop(1, '#ffd166');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(-22, -58);
    ctx.lineTo(22, -58);
    ctx.bezierCurveTo(30, -8, 46, 70, 56, 148);
    ctx.lineTo(24, 134);
    ctx.lineTo(0, 166);
    ctx.lineTo(-22, 132);
    ctx.lineTo(-54, 150);
    ctx.bezierCurveTo(-44, 68, -28, -8, -22, -58);
    ctx.closePath();
    ctx.fill();

    // Gold armor breastplate & royal sash
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-26, -50);
    ctx.lineTo(0, -24);
    ctx.lineTo(26, -50);
    ctx.lineTo(20, -10);
    ctx.lineTo(0, 10);
    ctx.lineTo(-20, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c81e1e';
    ctx.beginPath();
    ctx.moveTo(-14, -44);
    ctx.lineTo(0, -28);
    ctx.lineTo(14, -44);
    ctx.lineTo(0, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, -22, 6, 0, Math.PI * 2);
    ctx.fill();

    // Layered waist belt gold trim
    ctx.fillStyle = '#ffb340';
    ctx.fillRect(-26, 8, 52, 9);

    drawHeadFace(ctx, 0, -88, 17, '#ffece0', '#2b090b', '#ff4a2f', 0);

    // Tall blazing 5-petal Phoenix Lotus Crown (iconic crown silhouette!)
    ctx.save();
    ctx.translate(0, -108);
    const cg = ctx.createLinearGradient(0, -56, 0, 6);
    cg.addColorStop(0, '#fff2b8');
    cg.addColorStop(0.55, '#ffb340');
    cg.addColorStop(1, '#e63428');
    ctx.fillStyle = cg;
    const crownTips = [
      [-42, -14], [-24, -40], [0, -58], [24, -40], [42, -14],
    ];
    ctx.beginPath();
    ctx.moveTo(-36, 4);
    for (const [cx, cy] of crownTips) {
      ctx.quadraticCurveTo(cx * 0.65, cy * 0.4, cx, cy);
      ctx.quadraticCurveTo(cx * 0.55, cy * 0.25, cx * 0.42, 2);
    }
    ctx.lineTo(36, 4);
    ctx.closePath();
    ctx.fill();
    // Glowing forehead ember gem
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(6, -12);
    ctx.lineTo(0, -4);
    ctx.lineTo(-6, -12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ==================== 5★ #3: YUNHOEOK (성운 황동 · 혼천의) ====================
  // Unmistakable silhouette: 3 interlocking brass astrolabe rings + twin crescent horns + wide bell-shaped cloak
  function drawYunhoeok(ctx, t, compact) {
    const hover = Math.sin(t * 1.45) * 5;
    ctx.save();
    ctx.translate(0, hover);

    // Back halves of 3 interlocking 3D-projected brass rings (gently precessing so face always stays clear!)
    const ringCy = 22;
    const rings = [
      { rx: 112, ry: 30, rot: 0.28 + Math.sin(t * 0.45) * 0.14, color: '#d4a24c', lw: 4.6 },
      { rx: 98, ry: 36, rot: -0.26 - Math.sin(t * 0.38) * 0.13, color: '#5cf0d0', lw: 3.4 },
      { rx: 124, ry: 22, rot: -0.04 + Math.sin(t * 0.30) * 0.08, color: '#ccb8ff', lw: 2.6 },
    ];
    for (const r of rings) {
      ctx.save();
      ctx.translate(0, ringCy);
      ctx.rotate(r.rot);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, r.rx, r.ry, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Wide geometric fan-pleated bell/chalice cloak
    const cg = ctx.createLinearGradient(0, -64, 0, 148);
    cg.addColorStop(0, '#10243d');
    cg.addColorStop(0.55, '#193b52');
    cg.addColorStop(0.92, '#2d245e');
    cg.addColorStop(1, '#d4a24c');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-24, -56);
    ctx.lineTo(24, -56);
    ctx.bezierCurveTo(64, -14, 96, 62, 102, 136);
    // Scalloped astrolabe hem
    ctx.quadraticCurveTo(56, 152, 0, 142);
    ctx.quadraticCurveTo(-56, 152, -102, 136);
    ctx.bezierCurveTo(-96, 62, -64, -14, -24, -56);
    ctx.closePath();
    ctx.fill();

    // Inner opal-starlight skirt pleat glow
    ctx.fillStyle = '#5cf0d0';
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(-10, -30);
    ctx.lineTo(10, -30);
    ctx.lineTo(38, 138);
    ctx.lineTo(-38, 138);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Brass meridian ribs on cloak
    if (!compact) {
      ctx.strokeStyle = 'rgba(212,162,76,0.72)';
      ctx.lineWidth = 2;
      for (const f of [-0.65, -0.32, 0, 0.32, 0.65]) {
        ctx.beginPath();
        ctx.moveTo(f * 20, -48);
        ctx.quadraticCurveTo(f * 68, 34, f * 94, 132);
        ctx.stroke();
      }
      ctx.strokeStyle = '#d4a24c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-100, 134);
      ctx.quadraticCurveTo(0, 150, 100, 134);
      ctx.stroke();
    }

    // Gold astronomical stole collar
    ctx.fillStyle = '#d4a24c';
    ctx.beginPath();
    ctx.moveTo(-36, -54);
    ctx.quadraticCurveTo(0, -16, 36, -54);
    ctx.lineTo(26, -62);
    ctx.quadraticCurveTo(0, -32, -26, -62);
    ctx.closePath();
    ctx.fill();

    // Deep starry bob hair
    ctx.fillStyle = '#121a36';
    ctx.beginPath();
    ctx.ellipse(0, -90, 26, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    drawHeadFace(ctx, 0, -88, 17, '#f2f0ff', '#1d2850', '#5cf0d0', 0);

    // Tall twin crescent-moon horned crown (upward sweeping horns!)
    ctx.save();
    ctx.translate(0, -108);
    ctx.fillStyle = '#e5be6d';
    ctx.beginPath();
    ctx.moveTo(-40, -34);
    ctx.quadraticCurveTo(-24, 6, 0, 2);
    ctx.quadraticCurveTo(24, 6, 40, -34);
    ctx.quadraticCurveTo(32, -8, 12, -4);
    ctx.quadraticCurveTo(0, -2, -12, -4);
    ctx.quadraticCurveTo(-32, -8, -40, -34);
    ctx.closePath();
    ctx.fill();
    // Floating opal orb suspended between horns
    ctx.fillStyle = '#8ef7e4';
    ctx.beginPath();
    ctx.arc(0, -34, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5f0ff';
    ctx.beginPath();
    ctx.arc(-3, -37, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Outstretched hand + floating mini moon-lantern
    ctx.fillStyle = '#e5be6d';
    ctx.beginPath();
    ctx.arc(68, -16 + Math.sin(t * 2.2) * 5, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ccf7ff';
    ctx.beginPath();
    ctx.arc(68, -16 + Math.sin(t * 2.2) * 5, 7, 0, Math.PI * 2);
    ctx.fill();

    // Front halves of brass rings crossing IN FRONT of cloak (below face!)
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      ctx.save();
      ctx.translate(0, ringCy);
      ctx.rotate(r.rot);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI);
      ctx.stroke();
      // Orbiting planet node
      const a = t * (0.9 + i * 0.35) + i * 2.1;
      const px = Math.cos(a) * r.rx;
      const py = Math.sin(a) * r.ry;
      if (Math.sin(a) >= -0.15) {
        ctx.fillStyle = i === 1 ? '#5cf0d0' : '#fff0c8';
        ctx.beginPath();
        ctx.arc(px, py, 6.5 - i * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ==================== 4★ #1: CHEONGU (비취 우산객) ====================
  // Unmistakable silhouette: huge slanted oil-paper umbrella + slender tilted cape + hanging jade tassel
  function drawCheongu(ctx, t, compact) {
    const sway = Math.sin(t * 1.9) * 3;
    // Tall slender leaning body
    ctx.fillStyle = '#154242';
    ctx.beginPath();
    ctx.moveTo(-22, -48);
    ctx.lineTo(18, -48);
    ctx.bezierCurveTo(32, 22, 42, 92, 54, 152);
    ctx.lineTo(-42, 148);
    ctx.bezierCurveTo(-36, 86, -32, 18, -22, -48);
    ctx.closePath();
    ctx.fill();
    // Celadon inner tunic
    ctx.fillStyle = '#42d6b4';
    ctx.beginPath();
    ctx.moveTo(-6, -44);
    ctx.lineTo(16, -44);
    ctx.lineTo(22, 148);
    ctx.lineTo(-14, 148);
    ctx.closePath();
    ctx.fill();
    // Trailing scarf
    ctx.fillStyle = '#a8ffea';
    ctx.beginPath();
    ctx.moveTo(14, -36);
    ctx.quadraticCurveTo(56, 2 + sway, 72, 48 + sway);
    ctx.quadraticCurveTo(46, 22, 12, -16);
    ctx.closePath();
    ctx.fill();

    drawHeadFace(ctx, -4, -76, 15, '#eafaf6', '#102d2f', '#219b83', -0.2);

    // Umbrella handle diagonal
    ctx.strokeStyle = '#c8b47c';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(18, 22);
    ctx.lineTo(-22, -124);
    ctx.stroke();

    // Giant slanted oil-paper umbrella dome (mushroom silhouette!)
    ctx.save();
    ctx.translate(-12, -106);
    ctx.rotate(-0.34 + Math.sin(t * 1.4) * 0.02);
    const ug = ctx.createLinearGradient(-110, -40, 110, 20);
    ug.addColorStop(0, '#0f383a');
    ug.addColorStop(0.5, '#3fd1ab');
    ug.addColorStop(1, '#c2fff0');
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.moveTo(-108, 26);
    ctx.quadraticCurveTo(-18, -56, 0, -56);
    ctx.quadraticCurveTo(18, -56, 108, 26);
    ctx.quadraticCurveTo(0, 4, -108, 26);
    ctx.closePath();
    ctx.fill();
    if (!compact) {
      ctx.strokeStyle = 'rgba(12,48,46,0.45)';
      ctx.lineWidth = 1.6;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, -52);
        ctx.lineTo(i * 30, 16);
        ctx.stroke();
      }
    }
    // Dangling jade rain-drop tassel from left rim
    ctx.strokeStyle = '#c2fff0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-98, 24);
    ctx.lineTo(-98 + sway, 68);
    ctx.stroke();
    ctx.fillStyle = '#42d6b4';
    ctx.beginPath();
    ctx.ellipse(-98 + sway, 78, 7, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ==================== 4★ #2: MUKJONG (흑요 종지기) ====================
  // Unmistakable silhouette: giant cylindrical temple bell carried behind hunched broad shoulders + long striker log
  function drawMukjong(ctx, t, compact) {
    const breath = Math.sin(t * 1.6) * 2;
    // Huge bronze temple bell slung behind back!
    ctx.save();
    ctx.translate(16, -30 + breath);
    ctx.rotate(0.14);
    const bg = ctx.createLinearGradient(-64, -90, 64, 90);
    bg.addColorStop(0, '#5cc4b0');
    bg.addColorStop(0.45, '#2b4d52');
    bg.addColorStop(1, '#122026');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-42, -88);
    ctx.lineTo(42, -88);
    ctx.bezierCurveTo(60, -40, 68, 20, 74, 72);
    ctx.lineTo(-74, 72);
    ctx.bezierCurveTo(-68, 20, -60, -40, -42, -88);
    ctx.closePath();
    ctx.fill();
    // Bell crown dragon loop
    ctx.strokeStyle = '#d9d09c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, -90, 18, Math.PI, Math.PI * 2);
    ctx.stroke();
    if (!compact) {
      ctx.strokeStyle = 'rgba(217,208,156,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-64, 48);
      ctx.lineTo(64, 48);
      ctx.moveTo(-50, -34);
      ctx.lineTo(50, -34);
      ctx.stroke();
    }
    ctx.restore();

    // Long heavy wooden bell striker beam held horizontally across front
    ctx.save();
    ctx.rotate(-0.18);
    ctx.fillStyle = '#5c4632';
    ctx.beginPath();
    ctx.roundRect(-124, 18, 210, 16, 6);
    ctx.fill();
    ctx.fillStyle = '#d9d09c';
    ctx.fillRect(-122, 18, 12, 16);
    ctx.restore();

    // Broad hunched stocky torso
    ctx.fillStyle = '#1b2b34';
    ctx.beginPath();
    ctx.moveTo(-58, -46);
    ctx.lineTo(36, -54);
    ctx.bezierCurveTo(54, 8, 52, 92, 48, 148);
    ctx.lineTo(-68, 148);
    ctx.bezierCurveTo(-72, 82, -68, 10, -58, -46);
    ctx.closePath();
    ctx.fill();
    // Rope strap binding bell
    ctx.strokeStyle = '#d9d09c';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-48, -40);
    ctx.lineTo(38, 64);
    ctx.stroke();

    drawHeadFace(ctx, -18, -74, 18, '#e3e8e2', '#172226', '#72e3c8', -0.2);
    // Low monk iron headband & conical collar cap
    ctx.fillStyle = '#2d474d';
    ctx.beginPath();
    ctx.arc(-18, -82, 21, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5cc4b0';
    ctx.fillRect(-39, -82, 42, 6);
  }

  // ==================== 4★ #3: SEOLMYO (월백 호령) ====================
  // Unmistakable silhouette: tall fox ears + 3 sweeping fanned brush tails + horizontal flute
  function drawSeolmyo(ctx, t, compact) {
    const tailWag = Math.sin(t * 2.5) * 8;
    // Three giant fanned brush-stroke fox tails rising on the left!
    const tails = [
      { cx1: -62, cy1: 12, cx2: -132, cy2: -12 + tailWag, ex: -122, ey: -96 + tailWag, w: 28 },
      { cx1: -56, cy1: 36, cx2: -138, cy2: 36 + tailWag * 0.6, ex: -140, ey: -18 + tailWag, w: 24 },
      { cx1: -44, cy1: 68, cx2: -112, cy2: 96, ex: -118, ey: 56 + tailWag * 0.5, w: 22 },
    ];
    for (const tl of tails) {
      const tg = ctx.createLinearGradient(0, 60, tl.ex, tl.ey);
      tg.addColorStop(0, '#36688a');
      tg.addColorStop(0.55, '#80f0d8');
      tg.addColorStop(1, '#f4fbff');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(-14, 48);
      ctx.quadraticCurveTo(tl.cx1, tl.cy1, tl.ex, tl.ey);
      ctx.quadraticCurveTo(tl.cx2 + tl.w, tl.cy2 + tl.w, -2, 64);
      ctx.closePath();
      ctx.fill();
    }

    // Agile kneeling/crouched spirit robe
    ctx.fillStyle = '#edf7fc';
    ctx.beginPath();
    ctx.moveTo(-8, -54);
    ctx.lineTo(28, -52);
    ctx.bezierCurveTo(46, 2, 62, 66, 78, 136);
    ctx.lineTo(8, 146);
    ctx.lineTo(-28, 132);
    ctx.bezierCurveTo(-30, 68, -22, -4, -8, -54);
    ctx.closePath();
    ctx.fill();
    // Celadon waist wrap
    ctx.fillStyle = '#38b59f';
    ctx.beginPath();
    ctx.moveTo(-20, 8);
    ctx.lineTo(36, 4);
    ctx.lineTo(44, 34);
    ctx.lineTo(-24, 36);
    ctx.closePath();
    ctx.fill();

    // Long silver hair
    ctx.fillStyle = '#dcebf7';
    ctx.beginPath();
    ctx.ellipse(12, -82, 24, 28, 0.1, 0, Math.PI * 2);
    ctx.fill();

    drawHeadFace(ctx, 14, -80, 16, '#fff8f5', '#2a4a6e', '#26b095', 0.35);

    // Tall pointed twin fox ears (iconic!)
    for (const ex of [-2, 22]) {
      ctx.fillStyle = '#eef8ff';
      ctx.beginPath();
      ctx.moveTo(ex - 9, -98);
      ctx.lineTo(ex + (ex < 10 ? -16 : 8), -152);
      ctx.lineTo(ex + 10, -98);
      ctx.closePath();
      ctx.fill();
      if (!compact) {
        ctx.fillStyle = '#4ad1b5';
        ctx.beginPath();
        ctx.moveTo(ex - 4, -100);
        ctx.lineTo(ex + (ex < 10 ? -10 : 5), -138);
        ctx.lineTo(ex + 5, -100);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Horizontal bamboo flute held out right
    ctx.fillStyle = '#d4f5ec';
    ctx.save();
    ctx.translate(22, -70);
    ctx.rotate(-0.14);
    ctx.fillRect(0, -3, 86, 6);
    ctx.fillStyle = '#1d6b66';
    ctx.fillRect(72, -4, 8, 8);
    ctx.restore();
  }

  // ==================== 4★ #4: DAYEON (금박 다완) ====================
  // Unmistakable silhouette: giant circular court halo crown + floating pouring teapot & curving tea stream
  function drawDayeon(ctx, t, compact) {
    const bob = Math.sin(t * 2.1) * 5;
    // Huge circular court hair-ornament halo (떨잠 가체!)
    ctx.save();
    ctx.translate(-8, -96);
    ctx.fillStyle = '#182b27';
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4b468';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.stroke();
    if (!compact) {
      // Three jade hairpin flowers radiating off halo rim
      for (const a of [-2.4, -1.57, -0.7]) {
        ctx.fillStyle = '#42d6b4';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 56, Math.sin(a) * 56, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Flowing royal celadon hanbok dome skirt
    const dg = ctx.createLinearGradient(0, -48, 0, 152);
    dg.addColorStop(0, '#143832');
    dg.addColorStop(0.55, '#3fd1ab');
    dg.addColorStop(1, '#d4b468');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(-28, -50);
    ctx.lineTo(14, -50);
    ctx.bezierCurveTo(46, 2, 68, 72, 74, 150);
    ctx.lineTo(-82, 150);
    ctx.bezierCurveTo(-76, 72, -56, 4, -28, -50);
    ctx.closePath();
    ctx.fill();
    // Gold ribbon bodice
    ctx.fillStyle = '#e5cb84';
    ctx.fillRect(-30, -34, 48, 12);

    drawHeadFace(ctx, -8, -82, 16, '#f6fffb', '#142622', '#1d8a72', 0.15);

    // Floating giant celadon teapot on right + arching liquid stream!
    ctx.save();
    ctx.translate(82, -58 + bob);
    ctx.rotate(-0.32);
    ctx.fillStyle = '#3fd1ab';
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    // Spout
    ctx.beginPath();
    ctx.moveTo(-20, -4);
    ctx.quadraticCurveTo(-48, -14, -52, -26);
    ctx.lineTo(-42, -26);
    ctx.quadraticCurveTo(-36, -6, -18, 6);
    ctx.fill();
    // Top handle arc
    ctx.strokeStyle = '#d4b468';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(4, -8, 24, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.restore();

    // Curving luminous tea stream pouring into hovering teacup
    ctx.strokeStyle = '#c8fff0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(42, -62 + bob);
    ctx.bezierCurveTo(18, -32 + bob, 48, 4, 54, 46);
    ctx.stroke();
    ctx.fillStyle = '#d4b468';
    ctx.beginPath();
    ctx.moveTo(34, 44);
    ctx.lineTo(74, 44);
    ctx.quadraticCurveTo(68, 72, 54, 72);
    ctx.quadraticCurveTo(40, 72, 34, 44);
    ctx.closePath();
    ctx.fill();
  }

  // ==================== 3★ #1: ONGGI (토기 파수) ====================
  // Unmistakable silhouette: stout round jar-body + flat lid hat + twin chimney shoulder horns
  function drawOnggi(ctx, t, compact) {
    const hop = Math.abs(Math.sin(t * 2.2)) * -4;
    ctx.save();
    ctx.translate(0, 12 + hop);
    // Twin kiln-chimney shoulder horns
    ctx.fillStyle = '#6b3e24';
    ctx.fillRect(-70, -64, 24, 54);
    ctx.fillRect(46, -64, 24, 54);
    ctx.fillStyle = '#d4945a';
    ctx.fillRect(-76, -70, 36, 10);
    ctx.fillRect(40, -70, 36, 10);

    // Big round stout clay jar torso
    const jg = ctx.createRadialGradient(-18, -10, 10, 0, 20, 86);
    jg.addColorStop(0, '#e3ad76');
    jg.addColorStop(0.65, '#8c5330');
    jg.addColorStop(1, '#3b2114');
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.moveTo(-48, -60);
    ctx.bezierCurveTo(-92, -16, -92, 74, -52, 118);
    ctx.lineTo(52, 118);
    ctx.bezierCurveTo(92, 74, 92, -16, 48, -60);
    ctx.closePath();
    ctx.fill();

    // Glowing peephole face on belly
    ctx.fillStyle = '#24130b';
    ctx.beginPath();
    ctx.roundRect(-34, -18, 68, 34, 14);
    ctx.fill();
    ctx.fillStyle = '#ffcb74';
    ctx.beginPath();
    ctx.arc(-14, -1, 7, 0, Math.PI * 2);
    ctx.arc(14, -1, 7, 0, Math.PI * 2);
    ctx.fill();

    // Thick stubby clay legs
    ctx.fillStyle = '#59341f';
    ctx.fillRect(-44, 114, 30, 32);
    ctx.fillRect(14, 114, 30, 32);

    // Wide flat pottery lid hat with knob
    ctx.fillStyle = '#5e3620';
    ctx.beginPath();
    ctx.ellipse(0, -68, 66, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4945a';
    ctx.beginPath();
    ctx.arc(0, -88, 16, 0, Math.PI * 2);
    ctx.fill();
    if (!compact) {
      ctx.strokeStyle = 'rgba(245,212,173,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-72, 46);
      ctx.quadraticCurveTo(0, 62, 72, 46);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==================== 3★ #2: CHORONG (등불 사냥) ====================
  // Unmistakable silhouette: thin vertical figure + huge inverted-L bamboo pole drooping oval lantern far right
  function drawChorong(ctx, t, compact) {
    const swing = Math.sin(t * 2.1) * 9;
    // Tall thin coat silhouette
    ctx.fillStyle = '#4f433d';
    ctx.beginPath();
    ctx.moveTo(-50, -52);
    ctx.lineTo(-14, -52);
    ctx.lineTo(-4, 148);
    ctx.lineTo(-64, 148);
    ctx.closePath();
    ctx.fill();
    // Pointed conical hood-scarf
    ctx.fillStyle = '#6a5b53';
    ctx.beginPath();
    ctx.moveTo(-52, -74);
    ctx.lineTo(-32, -138);
    ctx.lineTo(-12, -74);
    ctx.closePath();
    ctx.fill();

    drawHeadFace(ctx, -32, -76, 14, '#f5e8d8', '#2a221f', '#b07a3f', 0.35);

    // Long curved bamboo fishing pole reaching high and far right!
    ctx.strokeStyle = '#c49658';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-18, 22);
    ctx.bezierCurveTo(6, -110, 56, -158, 108, -118);
    ctx.stroke();

    // Hanging cord & large glowing oval paper lantern
    const lx = 104 + swing;
    const ly = -34;
    ctx.strokeStyle = '#e0c69a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(108, -118);
    ctx.lineTo(lx, ly - 44);
    ctx.stroke();

    const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 46);
    lg.addColorStop(0, '#fff3cf');
    lg.addColorStop(0.6, '#e0a960');
    lg.addColorStop(1, '#7a4d22');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 30, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#382a23';
    ctx.fillRect(lx - 14, ly - 48, 28, 9);
    ctx.fillRect(lx - 14, ly + 40, 28, 9);
    if (!compact) {
      ctx.strokeStyle = 'rgba(56,42,35,0.4)';
      ctx.lineWidth = 1.5;
      for (const dy of [-22, 0, 22]) {
        ctx.beginPath();
        ctx.moveTo(lx - 26, ly + dy);
        ctx.quadraticCurveTo(lx, ly + dy + 6, lx + 26, ly + dy);
        ctx.stroke();
      }
    }
  }

  // ==================== 3★ #3: PUNGSEOK (부채 무사) ====================
  // Unmistakable silhouette: wide X-winged twin jagged folding fans + sharp armored shoulders
  function drawPungseok(ctx, t, compact) {
    const snap = Math.sin(t * 2.6) * 0.04;
    // Huge twin open folding fans left & right (wing-pincer X silhouette!)
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 26, -12);
      ctx.scale(dir, 1);
      ctx.rotate(-0.42 + snap);
      ctx.fillStyle = '#c98856';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 108, -1.18, 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3b3330';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 46, -1.18, 0.25);
      ctx.closePath();
      ctx.fill();
      if (!compact) {
        ctx.strokeStyle = '#f2d9b8';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const a = -1.15 + i * 0.28;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 106, Math.sin(a) * 106);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Angular warrior body with flared split hakama legs
    ctx.fillStyle = '#3c3431';
    ctx.beginPath();
    ctx.moveTo(-42, -48);
    ctx.lineTo(42, -48);
    ctx.lineTo(28, 30);
    ctx.lineTo(54, 148);
    ctx.lineTo(14, 148);
    ctx.lineTo(0, 62);
    ctx.lineTo(-14, 148);
    ctx.lineTo(-54, 148);
    ctx.lineTo(-28, 30);
    ctx.closePath();
    ctx.fill();

    // High sharp headband & ponytail spike
    ctx.fillStyle = '#241e1c';
    ctx.beginPath();
    ctx.moveTo(-12, -104);
    ctx.lineTo(26, -142);
    ctx.lineTo(16, -98);
    ctx.closePath();
    ctx.fill();

    drawHeadFace(ctx, 0, -82, 16, '#f2dfcc', '#29211e', '#9c623a', 0);
    ctx.fillStyle = '#c98856';
    ctx.fillRect(-17, -96, 34, 7);
  }

  // ==================== 3★ #4: JIHAK (학지 서생) ====================
  // Unmistakable silhouette: very tall narrow scholar crown (정자관) + tall long-necked paper crane on shoulder
  function drawJihak(ctx, t, compact) {
    const nod = Math.sin(t * 1.5) * 4;
    // Tall slender robed scholar body
    ctx.fillStyle = '#524943';
    ctx.beginPath();
    ctx.moveTo(-18, -56);
    ctx.lineTo(18, -56);
    ctx.lineTo(30, 152);
    ctx.lineTo(-34, 152);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8dcc9';
    ctx.beginPath();
    ctx.moveTo(-12, -52);
    ctx.lineTo(12, -52);
    ctx.lineTo(16, 152);
    ctx.lineTo(-16, 152);
    ctx.closePath();
    ctx.fill();

    drawHeadFace(ctx, 0, -82, 15, '#f7ece0', '#2b2623', '#6b5c4d', -0.15);

    // Tall vertical stepped scholar hat (정자관 — skyscraper silhouette!)
    ctx.fillStyle = '#23201e';
    ctx.beginPath();
    ctx.rect(-19, -114, 38, 22);
    ctx.rect(-13, -158, 26, 46);
    ctx.fill();
    if (!compact) {
      ctx.strokeStyle = '#cfbc9f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-12, -156, 24, 42);
    }

    // Perched tall paper crane on left shoulder (unmistakable long beak & wing!)
    ctx.save();
    ctx.translate(-50, -32 + nod * 0.4);
    ctx.fillStyle = '#fff5e6';
    // Body triangle
    ctx.beginPath();
    ctx.moveTo(-28, 12);
    ctx.lineTo(24, -8);
    ctx.lineTo(4, 34);
    ctx.closePath();
    ctx.fill();
    // Spread upper wing
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.lineTo(-56, -42);
    ctx.lineTo(10, -8);
    ctx.closePath();
    ctx.fill();
    // Long angled neck & sharp beak pointing up-left
    ctx.strokeStyle = '#fff5e6';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(-18, -74 + nod);
    ctx.stroke();
    ctx.fillStyle = '#b8503c';
    ctx.beginPath();
    ctx.moveTo(-18, -74 + nod);
    ctx.lineTo(-54, -82 + nod);
    ctx.lineTo(-14, -64 + nod);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ==================== 3★ #5: TANHYANG (비파 유랑) ====================
  // Unmistakable silhouette: giant pear-shaped lute rising above head + flowing leaning skirt left
  function drawTanhyang(ctx, t, compact) {
    const sway = Math.sin(t * 2.0) * 4;
    // Flowing musician dress leaning left
    ctx.fillStyle = '#5c3934';
    ctx.beginPath();
    ctx.moveTo(-22, -48);
    ctx.lineTo(14, -48);
    ctx.bezierCurveTo(22, 24, 18, 92, 26, 152);
    ctx.lineTo(-68, 148);
    ctx.bezierCurveTo(-56, 82, -40, 14, -22, -48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d47f5d';
    ctx.beginPath();
    ctx.moveTo(-20, -28);
    ctx.lineTo(16, -24);
    ctx.lineTo(-42, 146);
    ctx.lineTo(-64, 146);
    ctx.closePath();
    ctx.fill();

    // Long braided hair whipping left
    ctx.fillStyle = '#261816';
    ctx.beginPath();
    ctx.moveTo(-18, -94);
    ctx.quadraticCurveTo(-58, -56 + sway, -84, -8 + sway);
    ctx.quadraticCurveTo(-48, -32, -14, -68);
    ctx.closePath();
    ctx.fill();

    drawHeadFace(ctx, -10, -82, 15, '#f7e6da', '#261816', '#8a4c3b', 0.25);

    // Giant tear-drop lute (비파) hugging right side rising above head!
    ctx.save();
    ctx.translate(38, 12);
    ctx.rotate(0.24);
    const lg = ctx.createLinearGradient(-34, -40, 34, 80);
    lg.addColorStop(0, '#f2cfa9');
    lg.addColorStop(0.5, '#c46f4f');
    lg.addColorStop(1, '#542a22');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(0, -142);
    ctx.lineTo(10, -142);
    ctx.lineTo(12, -32);
    ctx.bezierCurveTo(48, 4, 48, 74, 0, 86);
    ctx.bezierCurveTo(-48, 74, -48, 4, -12, -32);
    ctx.lineTo(-10, -142);
    ctx.closePath();
    ctx.fill();
    // Bent scroll headstock + pegs
    ctx.fillStyle = '#381e1a';
    ctx.beginPath();
    ctx.moveTo(-8, -138);
    ctx.lineTo(28, -162);
    ctx.lineTo(32, -148);
    ctx.lineTo(8, -126);
    ctx.closePath();
    ctx.fill();
    if (!compact) {
      ctx.strokeStyle = 'rgba(255,244,224,0.65)';
      ctx.lineWidth = 1.4;
      for (const sx of [-4, -1.3, 1.3, 4]) {
        ctx.beginPath();
        ctx.moveTo(sx, -134);
        ctx.lineTo(sx, 68);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  const DRAWERS = {
    baekseol: drawBaekseol,
    jujakryeon: drawJujakryeon,
    yunhoeok: drawYunhoeok,
    cheongu: drawCheongu,
    mukjong: drawMukjong,
    seolmyo: drawSeolmyo,
    dayeon: drawDayeon,
    onggi: drawOnggi,
    chorong: drawChorong,
    pungseok: drawPungseok,
    jihak: drawJihak,
    tanhyang: drawTanhyang,
  };

  /**
   * Draw any of the 12 characters centered around (x, y).
   * opts: { scale, t, alpha, silhouette, silhouetteColor, compact, flipX }
   */
  function drawCharacter(ctx, id, x, y, opts) {
    const o = opts || {};
    const drawer = DRAWERS[id];
    if (!drawer) return;
    const scale = o.scale !== undefined ? o.scale : 1;
    const t = o.t || 0;
    const alpha = o.alpha !== undefined ? o.alpha : 1;
    if (alpha <= 0.005 || scale <= 0.001) return;

    if (o.silhouette) {
      // Render offscreen once then mask with solid color for 100% accurate silhouette
      const buf = MK.Sprites.ensure().silBuf;
      const bctx = buf.getContext('2d');
      bctx.clearRect(0, 0, buf.width, buf.height);
      bctx.save();
      bctx.translate(256, 256);
      if (o.flipX) bctx.scale(-1, 1);
      bctx.scale(1.15, 1.15);
      drawer(bctx, t, Boolean(o.compact));
      bctx.restore();

      bctx.save();
      bctx.globalCompositeOperation = 'source-in';
      bctx.fillStyle = o.silhouetteColor || INK;
      bctx.fillRect(0, 0, buf.width, buf.height);
      bctx.restore();

      const drawSize = (512 / 1.15) * scale;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(buf, x - drawSize * 0.5, y - drawSize * 0.5, drawSize, drawSize);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    if (o.flipX) ctx.scale(-1, 1);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    drawer(ctx, t, Boolean(o.compact));
    ctx.restore();
  }

  MK.Characters = {
    drawCharacter,
    DRAWERS,
  };
})(window.MK = window.MK || {});
