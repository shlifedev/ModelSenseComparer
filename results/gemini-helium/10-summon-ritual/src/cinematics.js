/* cinematics.js — 3 completely distinct 9s+ 5★ character entrance cinematics */
(function (MK) {
  'use strict';

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function seg(t, a, b) { return clamp01((t - a) / (b - a)); }
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function easeInCubic(x) { return x * x * x; }
  function easeInOutCubic(x) {
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
  function easeOutBack(x) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function drawRarityStarsAndTitle(ctx, ch, w, h, s, u, theme) {
    if (u <= 0) return;
    const e = easeOutCubic(u);
    const cy = h * 0.785;
    ctx.save();
    ctx.globalAlpha = e;
    ctx.translate(0, (1 - e) * 26 * s);

    // Subtle backing readability strip
    const strip = ctx.createLinearGradient(0, cy - 42 * s, 0, cy + 78 * s);
    strip.addColorStop(0, 'rgba(0,0,0,0)');
    strip.addColorStop(0.5, theme === 'light' ? 'rgba(18,36,84,0.68)' : 'rgba(8,10,18,0.62)');
    strip.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = strip;
    ctx.fillRect(0, cy - 42 * s, w, 120 * s);

    // 5 stars
    const starColor = theme === 'light' ? '#a5d8ff' : theme === 'fire' ? '#ffd166' : '#f0d284';
    ctx.fillStyle = starColor;
    ctx.font = `700 ${Math.round(17 * s)}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★ ★ ★ ★ ★', w * 0.5, cy - 18 * s);

    // Character Name
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(40 * s)}px "AppleMyungjo","Nanum Myeongjo","Batang","Georgia",serif`;
    ctx.fillText(ch.name, w * 0.5, cy + 16 * s);

    // Epithet title
    ctx.fillStyle = theme === 'light' ? '#bae6fd' : theme === 'fire' ? '#fed7aa' : '#c4f1e6';
    ctx.font = `500 ${Math.round(13.5 * s)}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`;
    ctx.fillText(ch.title, w * 0.5, cy + 48 * s);
    ctx.restore();
  }

  // =========================================================================
  // 5★ #1: BAEKSEOL (청화백자 검귀) — 9.1s
  // Composition: High-key IVORY rice-paper void + DIAGONAL side-sweep + ink cuts
  // =========================================================================
  function renderBaekseol(ctx, w, h, s, t, ch) {
    const cx = w * 0.5;
    const cy = h * 0.45;
    const spr = MK.Sprites.ensure();

    // Base high-key rice-paper -> cobalt wash transition
    const paperToDeep = easeInOutCubic(seg(t, 4.0, 7.6));
    const bg = ctx.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, lerpColor('#f4f7fc', '#dce9ff', paperToDeep));
    bg.addColorStop(0.58, lerpColor('#e3ecf9', '#2b58bf', paperToDeep));
    bg.addColorStop(1, lerpColor('#c2d5f2', '#0d1f52', paperToDeep));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle hanji grain texture
    ctx.save();
    ctx.globalAlpha = 0.25;
    const pat = ctx.createPattern(spr.grain, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    // ---- Phase 1 (0.0 - 1.9s): Stark diagonal cobalt calligraphy slash & porcelain crack ----
    const slashIn = easeOutCubic(seg(t, 0.08, 0.65));
    if (t < 4.5) {
      const fadeOut = 1 - seg(t, 3.2, 4.5);
      ctx.save();
      ctx.globalAlpha = fadeOut;
      // Giant wet cobalt brush stroke from bottom-left to top-right
      ctx.translate(cx, cy + 10 * s);
      ctx.rotate(-0.62);
      const len = (w + h) * 0.78 * slashIn;
      ctx.fillStyle = '#143694';
      ctx.beginPath();
      ctx.moveTo(-len * 0.5, -14 * s);
      ctx.quadraticCurveTo(0, -34 * s, len * 0.5, -4 * s);
      ctx.lineTo(len * 0.5, 8 * s);
      ctx.quadraticCurveTo(0, 22 * s, -len * 0.5, 18 * s);
      ctx.closePath();
      ctx.fill();

      // Secondary dry-brush hairlines
      ctx.strokeStyle = 'rgba(22,60,158,0.42)';
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.moveTo(-len * 0.45, -24 * s);
      ctx.lineTo(len * 0.48, -14 * s);
      ctx.moveTo(-len * 0.48, 28 * s);
      ctx.lineTo(len * 0.44, 16 * s);
      ctx.stroke();

      // Flying wet ink droplets
      for (let i = 0; i < 24; i++) {
        const px = lerp(-len * 0.46, len * 0.46, hash(i * 3.1));
        const spread = (hash(i * 7.7) - 0.5) * 140 * s * seg(t, 0.25, 1.3);
        const r = (1.5 + hash(i * 5.2) * 5.5) * s;
        ctx.fillStyle = i % 3 === 0 ? '#5bbcff' : '#13328a';
        ctx.globalAlpha = fadeOut * (0.4 + hash(i * 2.9) * 0.5);
        ctx.beginPath();
        ctx.arc(px, spread, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Porcelain hairline fracture branches spreading quietly across top-left
      const cr = easeOutCubic(seg(t, 0.65, 1.75));
      if (cr > 0) {
        ctx.save();
        ctx.globalAlpha = fadeOut * 0.55;
        ctx.strokeStyle = '#1e40af';
        ctx.lineWidth = 1.6 * s;
        for (let b = 0; b < 5; b++) {
          ctx.beginPath();
          let x = cx + (hash(b * 11) - 0.5) * 80 * s;
          let y = cy + (hash(b * 13) - 0.5) * 60 * s;
          ctx.moveTo(x, y);
          for (let step = 0; step < 5; step++) {
            if (step / 5 > cr) break;
            x += (hash(b * 31 + step * 7) - 0.35) * 58 * s;
            y += (hash(b * 19 + step * 5) - 0.65) * 44 * s;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // ---- Phase 2 (1.6 - 4.3s): Side-scrolling snow-porcelain ridges & sprinting sword silhouette ----
    const ridgeIn = seg(t, 1.55, 2.15);
    const ridgeOut = 1 - seg(t, 4.05, 4.85);
    if (ridgeIn > 0 && ridgeOut > 0) {
      ctx.save();
      ctx.globalAlpha = ridgeIn * ridgeOut;
      const scroll = (t - 1.55) * 340 * s;
      // 3 layered parallax mountain ridges in crisp cobalt ink-wash
      const layers = [
        { yOff: 0.56, amp: 52, freq: 0.0045, speed: 0.35, color: '#9bbbf0' },
        { yOff: 0.64, amp: 44, freq: 0.0062, speed: 0.72, color: '#4c7ad6' },
        { yOff: 0.73, amp: 34, freq: 0.008, speed: 1.25, color: '#143380' },
      ];
      for (const L of layers) {
        ctx.fillStyle = L.color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w + 24; x += 24) {
          const v = (x + scroll * L.speed) * L.freq;
          const ry = h * L.yOff - Math.abs(Math.sin(v)) * L.amp * s - Math.sin(v * 2.1) * 14 * s;
          ctx.lineTo(x, ry);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp horizontal wind speed lines
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.6 * s;
      for (let i = 0; i < 16; i++) {
        const lx = ((w + 200) - ((t * 950 + hash(i * 4.3) * 900) % (w + 260)));
        const ly = hash(i * 9.1) * h * 0.85;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + (60 + hash(i) * 90) * s, ly - 10 * s);
        ctx.stroke();
      }

      // Sprinting silhouette diagonally across the ridge
      const runP = easeInOutCubic(seg(t, 1.85, 3.65));
      const sx = lerp(-110 * s, w * 0.52, runP);
      const sy = lerp(h * 0.58, h * 0.44, runP);
      MK.Characters.drawCharacter(ctx, 'baekseol', sx, sy, {
        scale: 1.05 * s,
        t: t * 2.2,
        silhouette: true,
        silhouetteColor: '#0e2461',
        alpha: 0.96,
      });
      ctx.restore();
    }

    // ---- Impact Frame (3.85 - 4.08s): Razor-sharp white-blue horizontal sword flash! ----
    if (t >= 3.82 && t <= 4.14) {
      const fp = 1 - Math.abs((t - 3.94) / 0.16);
      if (fp > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(218,244,255,${fp * 0.85})`;
        ctx.fillRect(0, 0, w, h);
        // Horizontal sword slice negative band
        ctx.translate(cx, cy - 12 * s);
        ctx.rotate(-0.18);
        ctx.fillStyle = '#0c1f57';
        ctx.fillRect(-w, -18 * fp * s, w * 2, 36 * fp * s);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-w, -3 * fp * s, w * 2, 6 * fp * s);
        ctx.restore();
      }
    }

    // ---- Phase 3 (4.0 - 9.1s): Soaring cobalt plum blossoms + giant blade lock + full reveal ----
    if (t >= 4.0) {
      // Cobalt moon-brush halo expanding behind character
      const haloIn = easeOutCubic(seg(t, 4.1, 6.2));
      const freeze = t >= 6.2 && t <= 7.55 ? (t - 6.2) * 0.08 : t - 4.0;
      ctx.save();
      ctx.translate(cx, cy - 8 * s);
      // Giant broken brushstroke circle (Enso)
      ctx.strokeStyle = `rgba(240,248,255,${0.72 * haloIn})`;
      ctx.lineWidth = 22 * s * haloIn;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 134 * s * (0.85 + 0.15 * haloIn), -0.8 + freeze * 0.08, Math.PI * 1.48 + freeze * 0.08);
      ctx.stroke();

      ctx.strokeStyle = `rgba(110,231,255,${0.58 * haloIn})`;
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.arc(0, 0, 158 * s, 0.2 - freeze * 0.12, Math.PI * 1.82 - freeze * 0.12);
      ctx.stroke();
      ctx.restore();

      // Layered drifting cobalt plum blossom petals (slows almost to zero during freeze beat!)
      const petalTime = t < 6.2 ? t : (t < 7.55 ? 6.2 + (t - 6.2) * 0.08 : 6.3 + (t - 7.55) * 0.55);
      for (let i = 0; i < 34; i++) {
        const px = ((hash(i * 5.7) * w * 1.3 + petalTime * (90 + hash(i * 2.1) * 120) * s) % (w + 80)) - 40;
        const py = ((hash(i * 8.3) * h * 1.2 - petalTime * (45 + hash(i * 3.7) * 60) * s) % (h + 80) + h + 80) % (h + 80) - 40;
        const ps = (10 + hash(i * 6.9) * 18) * s;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(petalTime * (1.2 + hash(i) * 2) + i);
        ctx.globalAlpha = lerp(0.85, 0.45, seg(t, 7.2, 9.0)) * (0.5 + hash(i * 1.7) * 0.5);
        ctx.drawImage(spr.cobaltPetal, -ps * 0.5, -ps * 0.5, ps, ps);
        ctx.restore();
      }

      // Dramatic giant diagonal blade descending & locking at 6.35s
      const lockIn = easeOutBack(seg(t, 5.75, 6.45));
      if (t >= 5.65 && t < 7.75) {
        const bladeFade = 1 - seg(t, 7.15, 7.75);
        ctx.save();
        ctx.globalAlpha = bladeFade;
        ctx.translate(cx + 12 * s, lerp(-h * 0.5, cy + 4 * s, clamp01(lockIn)));
        ctx.rotate(-0.32);
        const bg2 = ctx.createLinearGradient(0, -260 * s, 0, 220 * s);
        bg2.addColorStop(0, '#ffffff');
        bg2.addColorStop(0.5, '#7be8ff');
        bg2.addColorStop(1, '#1d4ed8');
        ctx.fillStyle = bg2;
        ctx.beginPath();
        ctx.moveTo(0, -260 * s);
        ctx.lineTo(14 * s, -190 * s);
        ctx.lineTo(10 * s, 180 * s);
        ctx.lineTo(-10 * s, 180 * s);
        ctx.lineTo(-14 * s, -190 * s);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Character silhouette -> full crisp reveal after blade lock!
      const charIn = easeOutCubic(seg(t, 4.15, 5.5));
      const colorReveal = easeOutCubic(seg(t, 6.95, 7.85));
      const scaleAnim = lerp(0.86, 1.32, easeOutCubic(seg(t, 4.15, 7.6))) + Math.sin(t * 1.6) * 0.012;
      const offsetY = lerp(42 * s, -8 * s, easeOutCubic(seg(t, 4.15, 7.6)));

      MK.Sprites.drawGlow(ctx, 'cyan', cx, cy - 16 * s, 190 * s * haloIn, 0.52 * colorReveal);

      if (colorReveal < 1) {
        MK.Characters.drawCharacter(ctx, 'baekseol', cx, cy + offsetY, {
          scale: scaleAnim * s,
          t,
          silhouette: true,
          silhouetteColor: '#0e245c',
          alpha: charIn * (1 - colorReveal * 0.85),
        });
      }
      if (colorReveal > 0) {
        MK.Characters.drawCharacter(ctx, 'baekseol', cx, cy + offsetY, {
          scale: scaleAnim * s,
          t,
          alpha: colorReveal,
        });
      }

      // Crisp calligraphy seal stamp (白)
      const sealP = easeOutBack(seg(t, 6.55, 7.05));
      if (sealP > 0) {
        const sealScale = lerp(2.1, 1.0, clamp01(sealP));
        MK.Sprites.drawSeal(
          ctx,
          ch.seal,
          w * 0.84,
          h * 0.65,
          48 * s * sealScale,
          '#1b46b8',
          clamp01(sealP) * 0.94,
          -0.06
        );
      }

      // Final crisp title card
      drawRarityStarsAndTitle(ctx, ch, w, h, s, seg(t, 7.55, 8.35), 'light');
    }
  }

  // =========================================================================
  // 5★ #2: JUJAKRYEON (적요 화신) — 9.2s
  // Composition: Dark FURNACE chiaroscuro + WORM'S-EYE VERTICAL ERUPTION + mandala
  // =========================================================================
  function renderJujakryeon(ctx, w, h, s, t, ch) {
    const cx = w * 0.5;
    const cy = h * 0.45;
    const spr = MK.Sprites.ensure();

    // Base deep soot obsidian -> fiery crimson horizon
    const fireHeat = easeInOutCubic(seg(t, 1.6, 4.4));
    const bg = ctx.createLinearGradient(0, h, 0, 0);
    bg.addColorStop(0, lerpColor('#1d0606', '#cc2d1a', fireHeat * 0.85));
    bg.addColorStop(0.55, lerpColor('#120405', '#4f0c0b', fireHeat));
    bg.addColorStop(1, lerpColor('#060203', '#160405', fireHeat));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // ---- Phase 1 (0.0 - 2.0s): Worm's-eye view looking UP the circular kiln chimney ----
    if (t < 2.6) {
      const fade = 1 - seg(t, 1.9, 2.6);
      const zoom = 1 + easeInCubic(seg(t, 0.0, 2.1)) * 0.85;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(cx, h * 0.42);
      ctx.scale(zoom, zoom);

      // Circular vent opening above
      MK.Sprites.drawGlow(ctx, 'vermilion', 0, 0, 95 * s, 0.55 + Math.sin(t * 9) * 0.12);
      ctx.fillStyle = '#090203';
      ctx.beginPath();
      ctx.rect(-w, -h, w * 2, h * 2);
      ctx.arc(0, 0, 58 * s, 0, Math.PI * 2, true);
      ctx.fill('evenodd');

      // Glowing magma veins crawling rapidly DOWN kiln bricks toward viewer
      const crawl = easeOutCubic(seg(t, 0.15, 1.85));
      ctx.strokeStyle = '#ff9833';
      ctx.lineWidth = 3.2 * s;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.18;
        const rMax = 58 * s + crawl * 280 * s;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 58 * s, Math.sin(a) * 58 * s);
        for (let k = 1; k <= 5; k++) {
          const rr = 58 * s + (rMax - 58 * s) * (k / 5);
          const jitter = (hash(i * 19 + k * 7) - 0.5) * 0.16;
          ctx.lineTo(Math.cos(a + jitter) * rr, Math.sin(a + jitter) * rr);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // ---- Phase 2 (1.85 - 4.6s): Massive VERTICAL pillar of fire erupting upward ----
    const pillarIn = easeOutCubic(seg(t, 1.85, 2.55));
    const pillarOut = 1 - seg(t, 4.1, 4.95);
    if (pillarIn > 0 && pillarOut > 0) {
      ctx.save();
      ctx.globalAlpha = pillarOut;
      const shake = (1 - seg(t, 2.0, 3.6)) * 7 * s;
      ctx.translate(Math.sin(t * 72) * shake, Math.cos(t * 64) * shake * 0.6);

      // Blazing central column shooting bottom -> top
      const colW = (110 + 95 * pillarIn) * s;
      const pg = ctx.createLinearGradient(cx - colW * 0.5, 0, cx + colW * 0.5, 0);
      pg.addColorStop(0, 'rgba(230,52,40,0)');
      pg.addColorStop(0.22, 'rgba(230,52,40,0.85)');
      pg.addColorStop(0.5, 'rgba(255,240,184,1)');
      pg.addColorStop(0.78, 'rgba(230,52,40,0.85)');
      pg.addColorStop(1, 'rgba(230,52,40,0)');
      ctx.fillStyle = pg;
      ctx.fillRect(cx - colW * 0.5, h * (1 - pillarIn * 1.15), colW, h * 1.25);

      // Expanding concentric shock-rings flying toward edges
      for (let i = 0; i < 4; i++) {
        const rp = ((t - 1.9 + i * 0.45) % 1.8) / 1.8;
        if (rp < 0) continue;
        ctx.strokeStyle = `rgba(255,190,82,${(1 - rp) * 0.72})`;
        ctx.lineWidth = (10 - rp * 7) * s;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 40 * s, (40 + rp * 260) * s, (16 + rp * 95) * s, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Giant fiery feathered phoenix wings unfurling behind pillar
      const wf = easeOutBack(seg(t, 2.45, 3.8));
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(cx, cy + 28 * s);
        ctx.scale(dir * wf, wf);
        ctx.rotate(-0.18 + Math.sin(t * 6) * 0.05);
        const wg = ctx.createLinearGradient(0, 0, 215 * s, -155 * s);
        wg.addColorStop(0, '#fff4c8');
        wg.addColorStop(0.45, '#ff8d29');
        wg.addColorStop(0.82, '#cc2319');
        wg.addColorStop(1, 'rgba(90,10,8,0)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(0, 6 * s);
        ctx.bezierCurveTo(56 * s, -86 * s, 134 * s, -148 * s, 212 * s, -158 * s);
        ctx.bezierCurveTo(176 * s, -104 * s, 166 * s, -86 * s, 198 * s, -72 * s);
        ctx.bezierCurveTo(156 * s, -42 * s, 146 * s, -22 * s, 178 * s, -4 * s);
        ctx.bezierCurveTo(126 * s, 12 * s, 96 * s, 26 * s, 126 * s, 46 * s);
        ctx.bezierCurveTo(72 * s, 40 * s, 32 * s, 36 * s, 0, 32 * s);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // ---- Phase 3 (4.1 - 9.2s): Low-angle blazing crimson sun mandala & volcanic lotus ----
    if (t >= 4.0) {
      const mIn = easeOutCubic(seg(t, 4.15, 5.5));
      // Giant rising phoenix sun mandala behind hero
      ctx.save();
      ctx.translate(cx, cy - 34 * s);
      MK.Sprites.drawGlow(ctx, 'vermilion', 0, 0, 240 * s * mIn, 0.72 * mIn);
      ctx.rotate(t * 0.14);
      // 12 radial lotus flame petals
      ctx.fillStyle = `rgba(255,104,40,${0.32 * mIn})`;
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.rotate((i / 12) * Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(0, -68 * s * mIn);
        ctx.quadraticCurveTo(18 * s, -128 * s * mIn, 0, -172 * s * mIn);
        ctx.quadraticCurveTo(-18 * s, -128 * s * mIn, 0, -68 * s * mIn);
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = `rgba(255,210,112,${0.66 * mIn})`;
      ctx.lineWidth = 2.8 * s;
      ctx.beginPath();
      ctx.arc(0, 0, 128 * s * mIn, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,80,40,${0.55 * mIn})`;
      ctx.lineWidth = 6 * s;
      ctx.beginPath();
      ctx.arc(0, 0, 146 * s * mIn, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Continuous rising ember vortex particles
      for (let i = 0; i < 42; i++) {
        const speed = 90 + hash(i * 3.1) * 160;
        const life = ((t * speed * 0.008 + hash(i * 7.4)) % 1);
        const py = lerp(h + 20, -40, life);
        const swirl = Math.sin(life * 6 + i) * 58 * s;
        const px = cx + (hash(i * 2.3) - 0.5) * w * 1.1 + swirl;
        const ps = (6 + hash(i * 4.7) * 14) * s * (1 - life * 0.4);
        ctx.save();
        ctx.globalAlpha = Math.sin(life * Math.PI) * 0.88;
        ctx.translate(px, py);
        ctx.rotate(life * 4 + i);
        ctx.drawImage(spr.emberPetal, -ps * 0.5, -ps * 0.5, ps, ps);
        ctx.restore();
      }

      // 6.45 - 6.85s: Burning diamond fold-in & explosive radial detonation!
      if (t >= 6.42 && t <= 7.45) {
        const det = seg(t, 6.42, 6.72);
        const burst = seg(t, 6.68, 7.45);
        if (det < 1) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.fillStyle = `rgba(255,220,130,${det * 0.65})`;
          const r = lerp(190 * s, 26 * s, easeInCubic(det));
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.4);
          ctx.lineTo(r, 0);
          ctx.lineTo(0, r * 1.4);
          ctx.lineTo(-r, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        if (burst > 0) {
          const bf = 1 - burst;
          ctx.save();
          ctx.fillStyle = `rgba(255,232,175,${bf * 0.72})`;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = `rgba(255,180,64,${bf * 0.9})`;
          ctx.lineWidth = (16 * bf + 2) * s;
          ctx.beginPath();
          ctx.arc(cx, cy, (20 + easeOutCubic(burst) * 320) * s, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Hero Jujakryeon hovers upward with radiant chiaroscuro glow
      const hover = Math.sin(t * 1.8) * 7 * s;
      const charRise = easeOutCubic(seg(t, 4.2, 6.1));
      const fullReveal = easeOutCubic(seg(t, 6.68, 7.35));
      const yPos = lerp(cy + 140 * s, cy - 12 * s, charRise) + hover;
      const sc = lerp(0.95, 1.24, easeOutCubic(seg(t, 4.2, 7.0)));

      if (fullReveal < 1) {
        MK.Characters.drawCharacter(ctx, 'jujakryeon', cx, yPos, {
          scale: sc * s,
          t,
          silhouette: true,
          silhouetteColor: '#2d0606',
          alpha: charRise * (1 - fullReveal * 0.8),
        });
      }
      if (fullReveal > 0) {
        MK.Characters.drawCharacter(ctx, 'jujakryeon', cx, yPos, {
          scale: sc * s,
          t,
          alpha: fullReveal,
        });
      }

      // Royal vermilion seal burn (朱)
      const sealP = easeOutBack(seg(t, 6.95, 7.45));
      if (sealP > 0) {
        MK.Sprites.drawSeal(
          ctx,
          ch.seal,
          w * 0.20,
          h * 0.62,
          50 * s * lerp(2.0, 1.0, clamp01(sealP)),
          '#b91c1c',
          clamp01(sealP) * 0.94,
          0.07
        );
      }

      drawRarityStarsAndTitle(ctx, ch, w, h, s, seg(t, 7.6, 8.4), 'fire');
    }
  }

  // =========================================================================
  // 5★ #3: YUNHOEOK (성운 황동 · 혼천의) — 9.4s
  // Composition: Deep TEAL-VIOLET cosmos + OVERHEAD ORBITAL ZOOM-OUT + 3D rings
  // =========================================================================
  function renderYunhoeok(ctx, w, h, s, t, ch) {
    const cx = w * 0.5;
    const cy = h * 0.45;
    const spr = MK.Sprites.ensure();

    // Deep malachite-teal -> indigo-violet nocturnal cosmos
    const bg = ctx.createRadialGradient(cx, cy - 30 * s, 10, cx, cy, Math.max(w, h) * 0.85);
    bg.addColorStop(0, '#133a45');
    bg.addColorStop(0.45, '#111b3b');
    bg.addColorStop(1, '#050814');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle twinkling starfield
    for (let i = 0; i < 64; i++) {
      const sx = hash(i * 11.3) * w;
      const sy = hash(i * 17.9) * h;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1.2 + hash(i) * 2.5) + i));
      const sr = (0.7 + hash(i * 5.3) * 1.8) * s;
      ctx.fillStyle = i % 4 === 0 ? '#a7f3d0' : i % 3 === 0 ? '#ddd6fe' : '#fef3c7';
      ctx.globalAlpha = tw * 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Shimmering diagonal opal-lavender aurora ribbons
    const aurIn = easeOutCubic(seg(t, 1.5, 4.2));
    if (aurIn > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let b = 0; b < 3; b++) {
        ctx.strokeStyle = b === 0 ? `rgba(92,240,208,${0.12 * aurIn})` : b === 1 ? `rgba(204,184,255,${0.11 * aurIn})` : `rgba(212,162,76,${0.08 * aurIn})`;
        ctx.lineWidth = (42 + b * 18) * s;
        ctx.beginPath();
        const oy = h * (0.28 + b * 0.14);
        ctx.moveTo(-40, oy + Math.sin(t * 0.8 + b) * 28 * s);
        ctx.bezierCurveTo(w * 0.33, oy - 55 * s + Math.cos(t * 0.7 + b) * 24 * s, w * 0.66, oy + 65 * s, w + 40, oy - 18 * s);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ---- Phase 1 & 2 (0.0 - 5.2s): Overhead spinning brass clockwork zoom-out ----
    const zoomOut = easeInOutCubic(seg(t, 1.4, 4.6));
    const camScale = lerp(2.55, 1.0, zoomOut);
    const camSpin = (1 - zoomOut) * 1.15;

    ctx.save();
    ctx.translate(cx, cy - 12 * s);
    ctx.rotate(camSpin * 0.3);
    ctx.scale(camScale, camScale);

    // Compass precision concentric longitude rings drawing outward
    const drawP = easeOutCubic(seg(t, 0.08, 2.2));
    const ringDefs = [
      { r: 52, col: '#e5be6d', w: 2.2, dash: [] },
      { r: 96, col: '#5cf0d0', w: 1.5, dash: [6, 6] },
      { r: 142, col: '#d4a24c', w: 2.4, dash: [] },
      { r: 186, col: '#ccb8ff', w: 1.2, dash: [3, 9] },
    ];
    for (let i = 0; i < ringDefs.length; i++) {
      const rd = ringDefs[i];
      ctx.save();
      ctx.strokeStyle = rd.col;
      ctx.globalAlpha = lerp(0.85, 0.42, seg(t, 5.2, 8.0)) * drawP;
      ctx.lineWidth = rd.w * s * (1 / Math.sqrt(camScale));
      ctx.setLineDash(rd.dash.map((v) => v * s));
      ctx.beginPath();
      ctx.arc(0, 0, rd.r * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * drawP);
      ctx.stroke();
      ctx.restore();
    }

    // Ticking clockwork measurement notches on outer brass ring
    const tickFade = easeOutCubic(seg(t, 0.5, 2.8)) * lerp(1, 0.55, seg(t, 7.0, 9.0));
    const notchAngle = Math.floor(t * 3.125) * (Math.PI / 24);
    ctx.save();
    ctx.rotate(notchAngle);
    ctx.strokeStyle = `rgba(229,190,109,${0.65 * tickFade})`;
    ctx.lineWidth = 1.6 * s;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r0 = (i % 3 === 0 ? 128 : 136) * s;
      const r1 = 148 * s;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // Constellation laser threads snapping between 7 miniature planets
    const conP = easeOutCubic(seg(t, 2.4, 4.6));
    const planetCount = 7;
    const planetPts = [];
    for (let i = 0; i < planetCount; i++) {
      const a = t * 0.55 + (i / planetCount) * Math.PI * 2;
      const rx = lerp(92, 136, easeInOutCubic(seg(t, 4.5, 6.8))) * s;
      const ry = lerp(92, 46, easeInOutCubic(seg(t, 4.5, 6.8))) * s;
      planetPts.push([Math.cos(a) * rx, Math.sin(a) * ry, a]);
    }
    if (conP > 0 && t < 7.2) {
      ctx.save();
      ctx.strokeStyle = `rgba(204,184,255,${0.48 * conP * (1 - seg(t, 6.2, 7.2))})`;
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      for (let i = 0; i < planetPts.length; i++) {
        const [px, py] = planetPts[i];
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Central eclipse alignment glow at 4.5 - 6.8s
    const eclipse = Math.sin(seg(t, 4.2, 7.0) * Math.PI);
    MK.Sprites.drawGlow(ctx, 'opal', cx, cy - 16 * s, (110 + eclipse * 130) * s, 0.35 + eclipse * 0.52);

    // Three interlocking ring click-locks at 6.8, 7.18, 7.56s!
    [6.8, 7.18, 7.56].forEach((lockT, i) => {
      const lp = seg(t, lockT, lockT + 0.38);
      if (lp > 0 && lp < 1) {
        ctx.save();
        ctx.strokeStyle = i === 1 ? `rgba(92,240,208,${1 - lp})` : `rgba(235,198,116,${1 - lp})`;
        ctx.lineWidth = (5 * (1 - lp) + 1) * s;
        ctx.beginPath();
        ctx.arc(cx, cy - 14 * s, (96 + i * 26 + easeOutCubic(lp) * 65) * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    });

    // Back orbiting porcelain planets (depth < 0)
    const showPlanets = easeOutCubic(seg(t, 2.2, 3.6));
    if (showPlanets > 0) {
      for (let i = 0; i < planetPts.length; i++) {
        const [px, py, a] = planetPts[i];
        if (Math.sin(a) < 0) {
          ctx.save();
          ctx.globalAlpha = showPlanets * 0.72;
          ctx.fillStyle = i % 2 === 0 ? '#5cf0d0' : '#f3e8ff';
          ctx.beginPath();
          ctx.arc(cx + px, cy - 12 * s + py, (4.5 + (i % 3)) * s, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Character materializes softly inside the astral rings
    const silIn = easeOutCubic(seg(t, 3.8, 5.2));
    const fullIn = easeOutCubic(seg(t, 6.2, 7.45));
    const sc = lerp(0.75, 1.24, easeOutCubic(seg(t, 3.8, 7.4)));
    if (silIn > 0 && fullIn < 1) {
      MK.Characters.drawCharacter(ctx, 'yunhoeok', cx, cy - 6 * s, {
        scale: sc * s,
        t,
        silhouette: true,
        silhouetteColor: '#0e283b',
        alpha: silIn * (1 - fullIn * 0.8),
      });
    }
    if (fullIn > 0) {
      MK.Characters.drawCharacter(ctx, 'yunhoeok', cx, cy - 6 * s, {
        scale: sc * s,
        t,
        alpha: fullIn,
      });
    }

    // Front orbiting porcelain planets crossing IN FRONT of character!
    if (showPlanets > 0) {
      for (let i = 0; i < planetPts.length; i++) {
        const [px, py, a] = planetPts[i];
        if (Math.sin(a) >= 0) {
          const r = (5.5 + (i % 3)) * s;
          MK.Sprites.drawGlow(ctx, i % 2 === 0 ? 'jade' : 'lavender', cx + px, cy - 12 * s + py, r * 3.4, 0.55 * showPlanets);
          ctx.save();
          ctx.globalAlpha = showPlanets;
          ctx.fillStyle = i % 2 === 0 ? '#a7f3d0' : '#fef3c7';
          ctx.beginPath();
          ctx.arc(cx + px, cy - 12 * s + py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Opal petals slowly floating diagonally
    for (let i = 0; i < 20; i++) {
      const px = ((hash(i * 6.1) * w + t * 18 * s) % (w + 40)) - 20;
      const py = ((hash(i * 9.7) * h - t * 22 * s) % (h + 40) + h + 40) % (h + 40) - 20;
      const ps = (8 + hash(i * 2.8) * 12) * s;
      ctx.save();
      ctx.globalAlpha = 0.42 * showPlanets;
      ctx.translate(px, py);
      ctx.rotate(t * 0.8 + i);
      ctx.drawImage(spr.opalPetal, -ps * 0.5, -ps * 0.5, ps, ps);
      ctx.restore();
    }

    // Compass seal inscription (星)
    const sealP = easeOutBack(seg(t, 7.25, 7.8));
    if (sealP > 0) {
      MK.Sprites.drawSeal(
        ctx,
        ch.seal,
        w * 0.80,
        h * 0.62,
        48 * s * lerp(1.9, 1.0, clamp01(sealP)),
        '#8a6424',
        clamp01(sealP) * 0.94,
        0
      );
    }

    drawRarityStarsAndTitle(ctx, ch, w, h, s, seg(t, 7.75, 8.55), 'astral');
  }

  function lerpColor(hexA, hexB, t) {
    const a = parseInt(hexA.slice(1), 16);
    const b = parseInt(hexB.slice(1), 16);
    const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
    const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
    const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
    return `rgb(${r},${g},${bl})`;
  }

  function render(ctx, w, h, s, charId, t) {
    const ch = MK.ROSTER_BY_ID[charId];
    if (!ch) return;
    if (charId === 'baekseol') renderBaekseol(ctx, w, h, s, t, ch);
    else if (charId === 'jujakryeon') renderJujakryeon(ctx, w, h, s, t, ch);
    else if (charId === 'yunhoeok') renderYunhoeok(ctx, w, h, s, t, ch);
  }

  MK.Cinematics = {
    render,
  };
})(window.MK = window.MK || {});
