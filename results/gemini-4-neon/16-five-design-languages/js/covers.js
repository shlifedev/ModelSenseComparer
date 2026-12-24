/* 48 Distinct Procedural Cover Artworks (Canvas 2D) + Geometric Friend Avatars
   Every single one of the 48 games gets its own unique visual motif, palette, and composition. */
(function () {
  'use strict';

  const coverCache = Object.create(null);

  function seeded(seed) {
    let s = (seed * 2654435761) >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function addGrain(ctx, w, h, seed, alpha) {
    const rnd = seeded(seed + 911);
    ctx.save();
    for (let i = 0; i < 650; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const a = (rnd() * 0.6 + 0.2) * (alpha || 0.08);
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.restore();
  }

  function drawTitlePlate(ctx, w, h, game, fg, bg, accent, style) {
    ctx.save();
    const label = game.enTitle || game.title;
    const code = game.code;
    if (style === 'top-strip') {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, 54);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 52, w, 3);
      ctx.fillStyle = fg;
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.fillText(code, 18, 22);
      ctx.font = '700 17px "Space Grotesk", sans-serif';
      ctx.fillText(label.slice(0, 24), 18, 42);
    } else if (style === 'bottom-band') {
      ctx.fillStyle = bg;
      ctx.fillRect(0, h - 72, w, 72);
      ctx.fillStyle = accent;
      ctx.fillRect(0, h - 72, w, 4);
      ctx.fillStyle = fg;
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.fillText(code + '  //  ' + game.year, 18, h - 46);
      ctx.font = '700 18px "Space Grotesk", sans-serif';
      ctx.fillText(label.slice(0, 22), 18, h - 20);
    } else if (style === 'corner-tag') {
      ctx.fillStyle = bg;
      ctx.fillRect(16, h - 68, w - 32, 52);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(16, h - 68, w - 32, 52);
      ctx.fillStyle = fg;
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.fillText(code, 26, h - 46);
      ctx.font = '700 16px "Space Grotesk", sans-serif';
      ctx.fillText(label.slice(0, 22), 26, h - 26);
    } else {
      ctx.fillStyle = bg;
      ctx.fillRect(16, 16, 86, 26);
      ctx.fillStyle = fg;
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.fillText(code, 24, 33);
    }
    ctx.restore();
  }

  /* 48 Unique Hand-Crafted Procedural Cover Recipes */
  const RECIPES = [
    // 01: ASHEN VANGUARD — Fortress spire + crimson eclipse + diagonal ash
    function (ctx, w, h, game) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#1B1416');
      g.addColorStop(0.55, '#3E1A1E');
      g.addColorStop(1, '#120E10');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Crimson eclipse
      ctx.fillStyle = '#D93B2B';
      ctx.beginPath(); ctx.arc(w * 0.52, h * 0.34, 88, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#191113';
      ctx.beginPath(); ctx.arc(w * 0.55, h * 0.33, 74, 0, Math.PI * 2); ctx.fill();
      // Jagged citadel silhouette
      ctx.fillStyle = '#0D0A0B';
      ctx.beginPath();
      ctx.moveTo(0, h); ctx.lineTo(0, h * 0.68); ctx.lineTo(65, h * 0.64);
      ctx.lineTo(100, h * 0.52); ctx.lineTo(145, h * 0.56);
      ctx.lineTo(182, h * 0.24); ctx.lineTo(205, h * 0.16); ctx.lineTo(228, h * 0.24);
      ctx.lineTo(255, h * 0.53); ctx.lineTo(310, h * 0.49); ctx.lineTo(w, h * 0.65);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      // Glowing slit windows
      ctx.fillStyle = '#F7B267';
      [0.34, 0.41, 0.48].forEach(function (ry) { ctx.fillRect(201, h * ry, 8, 18); });
      // Ash streaks
      const rnd = seeded(1);
      ctx.strokeStyle = 'rgba(240, 210, 190, 0.45)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 42; i++) {
        const x = rnd() * w, y = rnd() * h;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 16, y + 20); ctx.stroke();
      }
      drawTitlePlate(ctx, w, h, game, '#F7ECE6', 'rgba(13,10,11,0.9)', '#D93B2B', 'bottom-band');
    },

    // 02: ORBITAL SALVAGE '94 — Tilted orbital rings + truss + space telemetry
    function (ctx, w, h, game) {
      ctx.fillStyle = '#09111F';
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(2);
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = rnd() > 0.8 ? '#8CE0FF' : 'rgba(255,255,255,0.6)';
        ctx.fillRect(rnd() * w, rnd() * h, rnd() * 2 + 1, rnd() * 2 + 1);
      }
      // Planet limb
      ctx.fillStyle = '#183A5A';
      ctx.beginPath(); ctx.arc(w * 0.85, h * 0.88, 175, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#60C5F1';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(w * 0.85, h * 0.88, 178, Math.PI, Math.PI * 1.65); ctx.stroke();
      // Concentric tilted orbit ellipses
      ctx.save();
      ctx.translate(w * 0.48, h * 0.42);
      ctx.rotate(-0.38);
      ctx.strokeStyle = '#F4B942';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 155, 58, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(96,197,241,0.55)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.ellipse(0, 0, 120, 42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // Broken station truss
      ctx.strokeStyle = '#E6F1F8';
      ctx.lineWidth = 3;
      ctx.strokeRect(-72, -16, 144, 32);
      for (let x = -72; x < 72; x += 24) {
        ctx.beginPath(); ctx.moveTo(x, -16); ctx.lineTo(x + 24, 16);
        ctx.moveTo(x + 24, -16); ctx.lineTo(x, 16); ctx.stroke();
      }
      ctx.fillStyle = '#F4B942';
      ctx.fillRect(-16, -54, 32, 108);
      ctx.restore();
      drawTitlePlate(ctx, w, h, game, '#E9F5FF', 'rgba(9,17,31,0.92)', '#F4B942', 'top-strip');
    },

    // 03: KILNWORKS 1892 — Brick furnace arches + glowing hearth + chimney plumes
    function (ctx, w, h, game) {
      ctx.fillStyle = '#261712';
      ctx.fillRect(0, 0, w, h);
      // Warm clay brickwork rows
      for (let r = 0; r < 24; r++) {
        const y = r * 22;
        const offset = (r % 2) * 24;
        for (let c = -1; c < 10; c++) {
          ctx.fillStyle = (r + c) % 3 === 0 ? '#7D3521' : '#964228';
          ctx.fillRect(c * 48 + offset + 2, y + 2, 44, 18);
        }
      }
      // Three Roman furnace arches
      [74, 200, 326].forEach(function (cx, idx) {
        ctx.fillStyle = '#1A0E0A';
        ctx.beginPath();
        ctx.arc(cx, h * 0.56, 48, Math.PI, 0);
        ctx.lineTo(cx + 48, h); ctx.lineTo(cx - 48, h); ctx.closePath(); ctx.fill();
        // Glowing fire inside center arch
        const glow = ctx.createRadialGradient(cx, h * 0.68, 6, cx, h * 0.68, 52);
        glow.addColorStop(0, idx === 1 ? '#FFF2B2' : '#F49342');
        glow.addColorStop(0.5, '#D9531E');
        glow.addColorStop(1, 'rgba(26,14,10,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cx - 46, h * 0.45, 92, 190);
      });
      // Smoke ribbons top
      ctx.fillStyle = 'rgba(232,216,196,0.22)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.arc(80 + i * 62, 62 - (i % 2) * 18, 46, 0, Math.PI * 2); ctx.fill();
      }
      drawTitlePlate(ctx, w, h, game, '#FDF3E4', 'rgba(30,16,12,0.94)', '#F49342', 'corner-tag');
    },

    // 04: ABYSSAL STATION K-7 — Deep sonar arcs + bathymetry + bioluminescence
    function (ctx, w, h, game) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#041A24');
      g.addColorStop(1, '#02090F');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Bathymetric wavy contours
      ctx.strokeStyle = 'rgba(42, 179, 177, 0.25)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const y = 70 + i * 28 + Math.sin(x * 0.02 + i) * 14;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Sonar center rings
      const cx = w * 0.5, cy = h * 0.44;
      [40, 82, 124, 166].forEach(function (r) {
        ctx.strokeStyle = 'rgba(92, 242, 214, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      });
      // Sweep wedge
      ctx.fillStyle = 'rgba(92, 242, 214, 0.22)';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 166, -0.7, -0.15); ctx.closePath(); ctx.fill();
      // Contact blips
      [[cx + 76, cy - 42], [cx - 95, cy + 54], [cx + 28, cy + 92]].forEach(function (pt) {
        ctx.fillStyle = '#7CFFE8';
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7CFFE8';
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 13, 0, Math.PI * 2); ctx.stroke();
      });
      drawTitlePlate(ctx, w, h, game, '#C7FFF4', 'rgba(2,12,18,0.9)', '#5CF2D6', 'bottom-band');
    },

    // 05: TWILIGHT RAIL AUTHORITY — Vanishing-point railway + amber dusk + gantry
    function (ctx, w, h, game) {
      const g = ctx.createLinearGradient(0, 0, 0, h * 0.58);
      g.addColorStop(0, '#222842');
      g.addColorStop(0.55, '#9E4638');
      g.addColorStop(1, '#F2AE52');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Sun disk
      ctx.fillStyle = '#FFE099';
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.54, 62, 0, Math.PI * 2); ctx.fill();
      // Mountain horizon
      ctx.fillStyle = '#1E1D2B';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.56); ctx.lineTo(90, h * 0.42); ctx.lineTo(175, h * 0.52);
      ctx.lineTo(295, h * 0.39); ctx.lineTo(w, h * 0.54); ctx.lineTo(w, h); ctx.lineTo(0, h);
      ctx.closePath(); ctx.fill();
      // Perspective ties
      const vx = w * 0.5, vy = h * 0.54;
      for (let i = 1; i <= 18; i++) {
        const t = Math.pow(i / 18, 2.1);
        const y = vy + t * (h - vy);
        const half = 12 + t * 185;
        ctx.strokeStyle = '#6E5A4E';
        ctx.lineWidth = 2 + t * 5;
        ctx.beginPath(); ctx.moveTo(vx - half, y); ctx.lineTo(vx + half, y); ctx.stroke();
      }
      // Two gleaming rails
      ctx.strokeStyle = '#FFD38A';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(vx - 8, vy); ctx.lineTo(vx - 135, h);
      ctx.moveTo(vx + 8, vy); ctx.lineTo(vx + 135, h);
      ctx.stroke();
      // Signal gantry silhouette
      ctx.strokeStyle = '#12111B';
      ctx.lineWidth = 7;
      ctx.strokeRect(46, h * 0.24, w - 92, 12);
      ctx.fillStyle = '#12111B';
      ctx.fillRect(46, h * 0.24, 10, h * 0.52);
      ctx.fillRect(w - 56, h * 0.24, 10, h * 0.52);
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath(); ctx.arc(w * 0.36, h * 0.26, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F87171';
      ctx.beginPath(); ctx.arc(w * 0.64, h * 0.26, 6, 0, Math.PI * 2); ctx.fill();
      drawTitlePlate(ctx, w, h, game, '#FFF5E0', 'rgba(20,18,28,0.9)', '#F2AE52', 'top-strip');
    },

    // 06: BOTANICA SOLARIS — Symmetrical botanical fern + gold sundial arcs on emerald
    function (ctx, w, h, game) {
      ctx.fillStyle = '#10352A';
      ctx.fillRect(0, 0, w, h);
      // Decorative art-nouveau frame
      ctx.strokeStyle = '#D9B86C';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      ctx.strokeRect(26, 26, w - 52, h - 52);
      // Golden sundial circles
      ctx.strokeStyle = 'rgba(217,184,108,0.5)';
      ctx.beginPath(); ctx.arc(w / 2, h * 0.38, 118, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(w / 2, h * 0.38, 86, 0, Math.PI * 2); ctx.stroke();
      // Central stem + symmetrical leaves
      ctx.strokeStyle = '#E8D5A3';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(w / 2, h * 0.14); ctx.lineTo(w / 2, h * 0.78); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const y = h * 0.22 + i * 32;
        const span = 28 + Math.sin((i / 7) * Math.PI) * 76;
        ctx.fillStyle = i % 2 === 0 ? '#2D7D5F' : '#439E78';
        [-1, 1].forEach(function (dir) {
          ctx.beginPath();
          ctx.moveTo(w / 2, y);
          ctx.quadraticCurveTo(w / 2 + dir * span * 0.65, y - 22, w / 2 + dir * span, y - 6);
          ctx.quadraticCurveTo(w / 2 + dir * span * 0.55, y + 18, w / 2, y + 6);
          ctx.fill();
          ctx.strokeStyle = '#D9B86C';
          ctx.lineWidth = 1;
          ctx.stroke();
        });
      }
      drawTitlePlate(ctx, w, h, game, '#F4EBD1', 'rgba(12,40,31,0.95)', '#D9B86C', 'corner-tag');
    },

    // 07: PROTOCOL ZERO: GLACIER — Sharp faceted ice polygons + tactical crosshair
    function (ctx, w, h, game) {
      ctx.fillStyle = '#0D2233';
      ctx.fillRect(0, 0, w, h);
      const polys = [
        [[0, 260], [120, 140], [210, 290], [0, 380], '#BCE5F5'],
        [[120, 140], [240, 88], [320, 240], [210, 290], '#7BBBD6'],
        [[240, 88], [400, 170], [400, 350], [320, 240], '#4784A3'],
        [[0, 380], [210, 290], [400, 350], [400, 500], [0, 500], '#183C54']
      ];
      polys.forEach(function (p) {
        ctx.fillStyle = p[p.length - 1];
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length - 1; i++) ctx.lineTo(p[i][0], p[i][1]);
        ctx.closePath(); ctx.fill();
      });
      // Red tactical reticle
      ctx.strokeStyle = '#FF4D3D';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(w * 0.55, h * 0.36, 56, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * 0.55 - 82, h * 0.36); ctx.lineTo(w * 0.55 + 82, h * 0.36);
      ctx.moveTo(w * 0.55, h * 0.36 - 82); ctx.lineTo(w * 0.55, h * 0.36 + 82);
      ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#F0FAFF', 'rgba(10,25,38,0.92)', '#FF4D3D', 'bottom-band');
    },

    // 08: CLOCKWORK SCRIBE — Interlocking brass gears + watch dial on parchment
    function (ctx, w, h, game) {
      ctx.fillStyle = '#EFE3C8';
      ctx.fillRect(0, 0, w, h);
      function gear(cx, cy, r, teeth, color) {
        ctx.save(); ctx.translate(cx, cy);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
          const a = (i / (teeth * 2)) * Math.PI * 2;
          const rad = i % 2 === 0 ? r + 10 : r - 3;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#EFE3C8';
        ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2B2014'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      gear(130, 170, 74, 14, '#8A6228');
      gear(268, 250, 86, 16, '#2E2318');
      gear(145, 345, 56, 10, '#B5893E');
      // Clock hands
      ctx.strokeStyle = '#9B1B1B'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(268, 250); ctx.lineTo(268, 175);
      ctx.moveTo(268, 250); ctx.lineTo(324, 275); ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#1F160E', 'rgba(239,227,200,0.94)', '#8A6228', 'top-strip');
    },

    // 09: PIER FOUR NOIR — Venetian blind shadow slats + streetlamp reflection
    function (ctx, w, h, game) {
      ctx.fillStyle = '#141311';
      ctx.fillRect(0, 0, w, h);
      // Warm sepia lamp cone
      const cone = ctx.createRadialGradient(w * 0.34, h * 0.28, 12, w * 0.45, h * 0.5, 250);
      cone.addColorStop(0, '#E8D8B5');
      cone.addColorStop(0.5, '#73654E');
      cone.addColorStop(1, '#141311');
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, w, h);
      // Dramatic diagonal venetian blind shadow bars
      ctx.save();
      ctx.rotate(-0.18);
      ctx.fillStyle = 'rgba(14,13,12,0.88)';
      for (let y = -40; y < h + 140; y += 30) {
        ctx.fillRect(-100, y, w + 240, 16);
      }
      ctx.restore();
      // Rain streaks
      const rnd = seeded(9);
      ctx.strokeStyle = 'rgba(232,216,181,0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 65; i++) {
        const x = rnd() * w, y = rnd() * h;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 34); ctx.stroke();
      }
      drawTitlePlate(ctx, w, h, game, '#F0E4CC', 'rgba(18,16,14,0.94)', '#C2A878', 'bottom-band');
    },

    // 10: DUNE CARAVAN — Layered ochre desert dunes + twin moons
    function (ctx, w, h, game) {
      const g = ctx.createLinearGradient(0, 0, 0, h * 0.55);
      g.addColorStop(0, '#4E2A1E');
      g.addColorStop(1, '#E8A45D');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFF0CF';
      ctx.beginPath(); ctx.arc(w * 0.7, h * 0.22, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F7C98B';
      ctx.beginPath(); ctx.arc(w * 0.56, h * 0.16, 16, 0, Math.PI * 2); ctx.fill();
      const layers = [
        { y: 0.48, amp: 28, freq: 0.011, color: '#C86D3B' },
        { y: 0.59, amp: 36, freq: 0.009, color: '#9C4823' },
        { y: 0.72, amp: 26, freq: 0.013, color: '#5E2712' }
      ];
      layers.forEach(function (L, idx) {
        ctx.fillStyle = L.color;
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) {
          ctx.lineTo(x, h * L.y + Math.sin(x * L.freq + idx * 2.1) * L.amp);
        }
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      });
      // Tiny caravan dots along ridge
      ctx.fillStyle = '#1E0D07';
      for (let i = 0; i < 6; i++) {
        const x = 110 + i * 24;
        const y = h * 0.59 + Math.sin(x * 0.009 + 2.1) * 36 - 8;
        ctx.fillRect(x, y, 10, 7);
      }
      drawTitlePlate(ctx, w, h, game, '#FFF3DF', 'rgba(46,19,9,0.92)', '#E8A45D', 'corner-tag');
    },

    // 11: ACOUSTICS OF STONE — Gothic stained-glass rose window mandala
    function (ctx, w, h, game) {
      ctx.fillStyle = '#15141A';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.44;
      const colors = ['#1E4E8C', '#A62639', '#D9A441', '#1F7A6E'];
      for (let i = 0; i < 12; i++) {
        const a1 = (i / 12) * Math.PI * 2;
        const a2 = ((i + 1) / 12) * Math.PI * 2;
        ctx.fillStyle = colors[i % 4];
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 152, a1, a2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#111015'; ctx.lineWidth = 5; ctx.stroke();
      }
      // Inner gothic tracery petals
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.fillStyle = '#F2CF66';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98, 18, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#111015'; ctx.lineWidth = 4; ctx.stroke();
      }
      ctx.fillStyle = '#A62639';
      ctx.beginPath(); ctx.arc(cx, cy, 44, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111015'; ctx.lineWidth = 6; ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#F7EFE0', 'rgba(17,16,21,0.94)', '#D9A441', 'bottom-band');
    },

    // 12: CONVEYOR REPUBLIC — Crisp isometric industrial factory belts + hazard stripes
    function (ctx, w, h, game) {
      ctx.fillStyle = '#212529';
      ctx.fillRect(0, 0, w, h);
      // Hazard stripe border top
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, 28); ctx.clip();
      ctx.fillStyle = '#F2B705'; ctx.fillRect(0, 0, w, 28);
      ctx.fillStyle = '#1A1A1A';
      for (let x = -40; x < w + 40; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 14, 0); ctx.lineTo(x, 28); ctx.lineTo(x - 14, 28); ctx.fill();
      }
      ctx.restore();
      // Orthogonal conveyor loops
      ctx.strokeStyle = '#495057';
      ctx.lineWidth = 28;
      ctx.strokeRect(56, 84, 288, 250);
      ctx.beginPath(); ctx.moveTo(56, 210); ctx.lineTo(344, 210); ctx.stroke();
      // Yellow directional arrows on belts
      ctx.fillStyle = '#F2B705';
      for (let x = 80; x <= 310; x += 46) {
        ctx.fillRect(x, 78, 20, 12);
        ctx.fillRect(x, 204, 20, 12);
        ctx.fillRect(x, 328, 20, 12);
      }
      // Factory machines
      ctx.fillStyle = '#D94E28'; ctx.fillRect(108, 118, 72, 62);
      ctx.fillStyle = '#339AF0'; ctx.fillRect(220, 240, 82, 66);
      ctx.strokeStyle = '#F8F9FA'; ctx.lineWidth = 2;
      ctx.strokeRect(108, 118, 72, 62); ctx.strokeRect(220, 240, 82, 66);
      drawTitlePlate(ctx, w, h, game, '#F8F9FA', 'rgba(26,28,31,0.95)', '#F2B705', 'bottom-band');
    },

    // 13: ARCTIC ICEBREAKER — Constructivist red wedge bow splitting white pack ice
    function (ctx, w, h, game) {
      ctx.fillStyle = '#2B3E4F';
      ctx.fillRect(0, 0, w, h);
      // Angular pack ice slabs
      ctx.fillStyle = '#E8F1F5';
      ctx.beginPath(); ctx.moveTo(0, 170); ctx.lineTo(185, 220); ctx.lineTo(130, 420); ctx.lineTo(0, 420); ctx.fill();
      ctx.fillStyle = '#CFE2EC';
      ctx.beginPath(); ctx.moveTo(w, 150); ctx.lineTo(225, 230); ctx.lineTo(275, 420); ctx.lineTo(w, 420); ctx.fill();
      // Bold Constructivist red wedge ship bow
      ctx.fillStyle = '#C92A2A';
      ctx.beginPath(); ctx.moveTo(200, 48); ctx.lineTo(295, 390); ctx.lineTo(105, 390); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#111417';
      ctx.beginPath(); ctx.moveTo(200, 48); ctx.lineTo(200, 390); ctx.lineTo(105, 390); ctx.closePath(); ctx.fill();
      // Sun circle behind
      ctx.strokeStyle = '#E8F1F5'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(200, 145, 92, Math.PI, 0); ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#F4F8FA', 'rgba(17,20,23,0.94)', '#C92A2A', 'bottom-band');
    },

    // 14: LABYRINTH SURVEYOR — Crisp architectural maze plan + red thread path
    function (ctx, w, h, game) {
      ctx.fillStyle = '#F3EFE4';
      ctx.fillRect(0, 0, w, h);
      // Grid maze walls
      const rnd = seeded(14);
      const cols = 10, rows = 10, cw = 32, ch = 32, ox = 40, oy = 62;
      ctx.strokeStyle = '#1E1D1B';
      ctx.lineWidth = 4;
      ctx.strokeRect(ox, oy, cols * cw, rows * ch);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = ox + c * cw, y = oy + r * ch;
          if (rnd() > 0.45) {
            ctx.beginPath(); ctx.moveTo(x + cw, y); ctx.lineTo(x + cw, y + ch); ctx.stroke();
          }
          if (rnd() > 0.45) {
            ctx.beginPath(); ctx.moveTo(x, y + ch); ctx.lineTo(x + cw, y + ch); ctx.stroke();
          }
        }
      }
      // Ariadne red path through maze
      ctx.strokeStyle = '#D62828';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ox + 16, oy + 16);
      ctx.lineTo(ox + 112, oy + 16); ctx.lineTo(ox + 112, oy + 112);
      ctx.lineTo(ox + 208, oy + 112); ctx.lineTo(ox + 208, oy + 208);
      ctx.lineTo(ox + 304, oy + 208); ctx.lineTo(ox + 304, oy + 304);
      ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#1A1917', 'rgba(243,239,228,0.96)', '#D62828', 'top-strip');
    },

    // 15: WHITE NIGHT RADIO — Nordic twilight + radio mast + expanding sine ripples
    function (ctx, w, h, game) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#9FB8C9');
      g.addColorStop(0.55, '#E4D8C8');
      g.addColorStop(1, '#26394A');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Concentric signal circles from tower tip
      const tx = w * 0.5, ty = h * 0.24;
      for (let r = 24; r <= 220; r += 28) {
        ctx.strokeStyle = 'rgba(28, 49, 68, ' + (0.65 - r / 340) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.stroke();
      }
      // Island horizon
      ctx.fillStyle = '#1C2B38';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72); ctx.quadraticCurveTo(w * 0.5, h * 0.62, w, h * 0.74);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      // Lattice radio tower
      ctx.strokeStyle = '#141D26'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tx, ty); ctx.lineTo(tx - 34, h * 0.68);
      ctx.moveTo(tx, ty); ctx.lineTo(tx + 34, h * 0.68);
      ctx.stroke();
      ctx.fillStyle = '#D94436';
      ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.fill();
      drawTitlePlate(ctx, w, h, game, '#F0F5F9', 'rgba(20,29,38,0.92)', '#D94436', 'bottom-band');
    },

    // 16: EQUATORIAL FREIGHT — Top-down mosaic of bright shipping containers
    function (ctx, w, h, game) {
      ctx.fillStyle = '#0F3D5E';
      ctx.fillRect(0, 0, w, h);
      const palette = ['#D9483B', '#E8A838', '#2A7B5F', '#2B5EA3', '#D9D2C5'];
      const rnd = seeded(16);
      // Deck outline
      ctx.fillStyle = '#1E2A36';
      ctx.fillRect(36, 46, w - 72, h - 130);
      for (let r = 0; r < 11; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
          ctx.fillRect(48 + c * 78, 58 + r * 30, 70, 24);
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 1;
          for (let k = 8; k < 66; k += 8) {
            ctx.beginPath();
            ctx.moveTo(48 + c * 78 + k, 58 + r * 30);
            ctx.lineTo(48 + c * 78 + k, 58 + r * 30 + 24);
            ctx.stroke();
          }
        }
      }
      drawTitlePlate(ctx, w, h, game, '#F7F4EC', 'rgba(15,40,62,0.94)', '#E8A838', 'bottom-band');
    },

    // 17: VALLEY OF BLACK SALT — Stark ink mountain peaks mirrored on black salt flat
    function (ctx, w, h, game) {
      ctx.fillStyle = '#ECEAE2';
      ctx.fillRect(0, 0, w, h * 0.52);
      ctx.fillStyle = '#111214';
      ctx.fillRect(0, h * 0.52, w, h * 0.48);
      // Upper black mountain silhouette
      ctx.fillStyle = '#141517';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.52); ctx.lineTo(75, h * 0.28); ctx.lineTo(145, h * 0.42);
      ctx.lineTo(220, h * 0.16); ctx.lineTo(310, h * 0.38); ctx.lineTo(w, h * 0.24);
      ctx.lineTo(w, h * 0.52); ctx.closePath(); ctx.fill();
      // Inverted pale reflection below
      ctx.fillStyle = '#D5D2C7';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.52); ctx.lineTo(75, h * 0.76); ctx.lineTo(145, h * 0.62);
      ctx.lineTo(220, h * 0.88); ctx.lineTo(310, h * 0.66); ctx.lineTo(w, h * 0.8);
      ctx.lineTo(w, h * 0.52); ctx.closePath(); ctx.fill();
      // Single red horizon seal
      ctx.fillStyle = '#B82525';
      ctx.fillRect(w - 58, 28, 28, 28);
      drawTitlePlate(ctx, w, h, game, '#ECEAE2', 'rgba(17,18,20,0.94)', '#B82525', 'corner-tag');
    },

    // 18: SHORTWAVE 1978 — Analog radio tuning dial + glowing needle + waveform
    function (ctx, w, h, game) {
      ctx.fillStyle = '#2B2017';
      ctx.fillRect(0, 0, w, h);
      // Dial faceplate well
      ctx.fillStyle = '#14110E';
      ctx.fillRect(24, 68, w - 48, 160);
      ctx.strokeStyle = '#9C7B53'; ctx.lineWidth = 3;
      ctx.strokeRect(24, 68, w - 48, 160);
      // Scale ticks
      ctx.strokeStyle = '#E8D5A8';
      for (let x = 44; x <= w - 44; x += 12) {
        const tall = (x - 44) % 48 === 0;
        ctx.lineWidth = tall ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(x, 128); ctx.lineTo(x, tall ? 166 : 150); ctx.stroke();
      }
      // Red-orange tuning needle
      ctx.fillStyle = '#FF5722';
      ctx.fillRect(w * 0.62, 74, 5, 148);
      // Waveform bay below
      ctx.strokeStyle = '#7CE89B'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 32; x <= w - 32; x += 4) {
        const y = 318 + Math.sin(x * 0.08) * 34 * Math.sin((x - 32) / (w - 64) * Math.PI);
        if (x === 32) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#F5E6C8', 'rgba(20,16,12,0.94)', '#FF5722', 'bottom-band');
    },

    // 19: IRON LANCERS — Medieval heraldic shield with diagonal chevrons & steel rivets
    function (ctx, w, h, game) {
      ctx.fillStyle = '#262B30';
      ctx.fillRect(0, 0, w, h);
      // Shield path
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(75, 58); ctx.lineTo(325, 58); ctx.lineTo(325, 250);
      ctx.quadraticCurveTo(325, 365, 200, 412);
      ctx.quadraticCurveTo(75, 365, 75, 250); ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#8F1D24'; ctx.fillRect(75, 58, 250, 360);
      ctx.fillStyle = '#E6D6B0';
      for (let i = -2; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(75, 90 + i * 68); ctx.lineTo(200, 150 + i * 68);
        ctx.lineTo(325, 90 + i * 68); ctx.lineTo(325, 118 + i * 68);
        ctx.lineTo(200, 178 + i * 68); ctx.lineTo(75, 118 + i * 68);
        ctx.fill();
      }
      ctx.restore();
      // Steel shield border
      ctx.strokeStyle = '#C4CDD4'; ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(75, 58); ctx.lineTo(325, 58); ctx.lineTo(325, 250);
      ctx.quadraticCurveTo(325, 365, 200, 412);
      ctx.quadraticCurveTo(75, 365, 75, 250); ctx.closePath(); ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#F4EFE4', 'rgba(25,28,32,0.94)', '#C4CDD4', 'bottom-band');
    },

    // 20: PAPERWING POST — Origami plane + airmail stripe border + postage perforation
    function (ctx, w, h, game) {
      ctx.fillStyle = '#F6F1E3';
      ctx.fillRect(0, 0, w, h);
      // Airmail diagonal stripes border
      for (let x = 0; x < w; x += 36) {
        ctx.fillStyle = (x / 36) % 2 === 0 ? '#C93838' : '#26538D';
        ctx.fillRect(x, 0, 22, 16);
        ctx.fillRect(x, h - 16, 22, 16);
      }
      // Dashed flight trajectory
      ctx.strokeStyle = '#26538D'; ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(28, 360); ctx.quadraticCurveTo(165, 310, 240, 215); ctx.stroke();
      ctx.setLineDash([]);
      // Crisp geometric origami plane
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.moveTo(335, 110); ctx.lineTo(95, 205); ctx.lineTo(222, 232); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#D9D1BE';
      ctx.beginPath(); ctx.moveTo(335, 110); ctx.lineTo(222, 232); ctx.lineTo(246, 295); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#B8AF9B';
      ctx.beginPath(); ctx.moveTo(335, 110); ctx.lineTo(246, 295); ctx.lineTo(302, 252); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1E2A38'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(335, 110); ctx.lineTo(95, 205); ctx.lineTo(222, 232);
      ctx.lineTo(246, 295); ctx.lineTo(302, 252); ctx.closePath(); ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#1E2A38', 'rgba(246,241,227,0.95)', '#C93838', 'corner-tag');
    },

    // 21: CALDERA WATCH — Topographic elevation contours spiraling into magma core
    function (ctx, w, h, game) {
      ctx.fillStyle = '#1A1615';
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5, cy = h * 0.44;
      for (let i = 14; i >= 1; i--) {
        const r = i * 16;
        ctx.strokeStyle = i <= 4 ? '#FF6B2B' : (i <= 8 ? '#B85A34' : '#574E4A');
        ctx.lineWidth = i <= 4 ? 3 : 1.8;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.15) {
          const wobble = Math.sin(a * 3 + i * 0.5) * (6 + i * 0.9);
          const x = cx + Math.cos(a) * (r + wobble);
          const y = cy + Math.sin(a) * (r * 0.92 + wobble);
          if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.stroke();
      }
      ctx.fillStyle = '#FFAE2B';
      ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
      drawTitlePlate(ctx, w, h, game, '#FFF0DE', 'rgba(26,22,21,0.94)', '#FF6B2B', 'bottom-band');
    },

    // 22: SUBWAY LINE ZERO — Vignelli colorful transit map lines + station circles
    function (ctx, w, h, game) {
      ctx.fillStyle = '#14171A';
      ctx.fillRect(0, 0, w, h);
      const lines = [
        { color: '#E63946', pts: [[20, 120], [160, 120], [240, 200], [380, 200]] },
        { color: '#2A9D8F', pts: [[90, 40], [90, 240], [190, 340], [380, 340]] },
        { color: '#F4A261', pts: [[20, 310], [150, 310], [260, 200], [260, 40]] },
        { color: '#457B9D', pts: [[20, 200], [240, 200], [320, 280], [320, 420]] }
      ];
      lines.forEach(function (L) {
        ctx.strokeStyle = L.color; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        L.pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
        ctx.stroke();
      });
      [[90, 120], [240, 200], [150, 310], [260, 200], [190, 340], [320, 280]].forEach(function (pt) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 10, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#14171A'; ctx.lineWidth = 3; ctx.stroke();
      });
      drawTitlePlate(ctx, w, h, game, '#FFFFFF', 'rgba(20,23,26,0.95)', '#E63946', 'bottom-band');
    },

    // 23: STARBINDER'S PRESS — Celestial astrolabe constellation web in gold on midnight
    function (ctx, w, h, game) {
      ctx.fillStyle = '#10162B';
      ctx.fillRect(0, 0, w, h);
      // Stitched left book spine
      ctx.fillStyle = '#1C2645'; ctx.fillRect(0, 0, 36, h);
      ctx.strokeStyle = '#DFC07A'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(36, 0); ctx.lineTo(36, h); ctx.stroke();
      const cx = w * 0.54, cy = h * 0.42;
      [60, 110, 148].forEach(function (r) {
        ctx.strokeStyle = 'rgba(223,192,122,0.55)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      });
      const stars = [[135, 130], [215, 95], [305, 165], [275, 265], [175, 290], [120, 225]];
      ctx.strokeStyle = '#F2D68B'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      stars.forEach(function (s, i) { if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]); });
      ctx.closePath(); ctx.stroke();
      stars.forEach(function (s) {
        ctx.fillStyle = '#FFF3C4';
        ctx.beginPath(); ctx.arc(s[0], s[1], 5, 0, Math.PI * 2); ctx.fill();
      });
      drawTitlePlate(ctx, w, h, game, '#F7E7B8', 'rgba(16,22,43,0.94)', '#DFC07A', 'bottom-band');
    },

    // 24: CONCRETE GARDEN — Brutalist gray cantilevered slabs + vivid moss courtyard tree
    function (ctx, w, h, game) {
      ctx.fillStyle = '#D7D5CE';
      ctx.fillRect(0, 0, w, h);
      // Concrete slabs
      ctx.fillStyle = '#8C8B85'; ctx.fillRect(0, 56, 265, 64);
      ctx.fillStyle = '#5E5E5A'; ctx.fillRect(120, 120, 280, 52);
      ctx.fillStyle = '#A3A29C'; ctx.fillRect(36, 250, 210, 140);
      ctx.fillStyle = '#40403D'; ctx.fillRect(246, 290, 154, 130);
      // Vivid green botanical tree burst inside concrete recess
      ctx.fillStyle = '#2B7A3B';
      ctx.beginPath(); ctx.arc(285, 228, 48, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#47A354';
      ctx.beginPath(); ctx.arc(255, 214, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E1E1C';
      ctx.fillRect(280, 250, 10, 48);
      drawTitlePlate(ctx, w, h, game, '#1A1A18', 'rgba(235,233,227,0.95)', '#2B7A3B', 'top-strip');
    },

    // 25: WINDMILL GORGE — Giant geometric wind turbine blades on warm canyon strata
    function (ctx, w, h, game) {
      const strata = ['#3F2127', '#7A352E', '#B85437', '#DE8244', '#F0B76A'];
      strata.forEach(function (col, i) {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * 100, w, 105);
      });
      // Canyon silhouettes
      ctx.fillStyle = '#241418';
      ctx.beginPath(); ctx.moveTo(0, 240); ctx.lineTo(135, 310); ctx.lineTo(135, h); ctx.lineTo(0, h); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w, 210); ctx.lineTo(265, 320); ctx.lineTo(265, h); ctx.lineTo(w, h); ctx.fill();
      // Turbine mast & 3 blades
      const cx = w * 0.5, cy = h * 0.36;
      ctx.fillStyle = '#FAF3E3';
      ctx.fillRect(cx - 5, cy, 10, 250);
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(i * (Math.PI * 2 / 3) - 0.35);
        ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(0, -142); ctx.lineTo(7, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      drawTitlePlate(ctx, w, h, game, '#FAF3E3', 'rgba(36,20,24,0.92)', '#F0B76A', 'bottom-band');
    },

    // 26: DARKROOM MEMORIES — 35mm perforated filmstrip frames in safelight crimson
    function (ctx, w, h, game) {
      ctx.fillStyle = '#24080A';
      ctx.fillRect(0, 0, w, h);
      // Sprocket tracks left & right
      ctx.fillStyle = '#120304';
      ctx.fillRect(0, 0, 44, h);
      ctx.fillRect(w - 44, 0, 44, h);
      ctx.fillStyle = '#E04848';
      for (let y = 16; y < h; y += 34) {
        ctx.fillRect(12, y, 20, 16);
        ctx.fillRect(w - 32, y, 20, 16);
      }
      // Three negative frames
      [48, 182, 316].forEach(function (y, i) {
        ctx.fillStyle = i === 1 ? '#D63838' : '#7A1B1E';
        ctx.fillRect(62, y, w - 124, 112);
        ctx.fillStyle = '#190506';
        ctx.beginPath(); ctx.arc(140 + i * 48, y + 56, 32, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FF9C9C'; ctx.lineWidth = 2;
        ctx.strokeRect(62, y, w - 124, 112);
      });
      drawTitlePlate(ctx, w, h, game, '#FFE3E3', 'rgba(18,3,4,0.94)', '#E04848', 'corner-tag');
    },

    // 27: TRANSOCEANIC BALLOON — Striped vintage balloon over cloud strata
    function (ctx, w, h, game) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#1D4363');
      g.addColorStop(0.65, '#86B3CC');
      g.addColorStop(1, '#DCE8EE');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Cloud bands
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(0, 320, w, 28);
      ctx.fillRect(0, 366, w, 46);
      // Balloon envelope
      const cx = w / 2, cy = 178;
      ctx.fillStyle = '#C9422C';
      ctx.beginPath(); ctx.arc(cx, cy, 98, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F5E9CE';
      ctx.beginPath(); ctx.ellipse(cx, cy, 62, 98, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1D4363';
      ctx.beginPath(); ctx.ellipse(cx, cy, 24, 98, 0, 0, Math.PI * 2); ctx.fill();
      // Basket + rigging lines
      ctx.strokeStyle = '#1A2530'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 42, cy + 88); ctx.lineTo(cx - 16, cy + 148);
      ctx.moveTo(cx + 42, cy + 88); ctx.lineTo(cx + 16, cy + 148); ctx.stroke();
      ctx.fillStyle = '#5C3A21'; ctx.fillRect(cx - 22, cy + 148, 44, 30);
      drawTitlePlate(ctx, w, h, game, '#F7F3E9', 'rgba(22,48,72,0.93)', '#C9422C', 'top-strip');
    },

    // 28: DIPLOMAT'S GAMBIT — Bold perspective chessboard + monumental piece silhouette
    function (ctx, w, h, game) {
      ctx.fillStyle = '#171717';
      ctx.fillRect(0, 0, w, h);
      const size = 50;
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 8; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#F2EDE2' : '#171717';
          ctx.fillRect(c * size, r * size, size, size);
        }
      }
      // Bold vermilion king silhouette centered
      ctx.fillStyle = '#C81E2B';
      ctx.beginPath();
      ctx.moveTo(132, 376); ctx.lineTo(268, 376); ctx.lineTo(246, 336);
      ctx.lineTo(222, 200); ctx.lineTo(248, 166); ctx.lineTo(152, 166);
      ctx.lineTo(178, 200); ctx.lineTo(154, 336); ctx.closePath(); ctx.fill();
      ctx.fillRect(190, 96, 20, 74);
      ctx.fillRect(168, 118, 64, 18);
      drawTitlePlate(ctx, w, h, game, '#F2EDE2', 'rgba(20,20,20,0.95)', '#C81E2B', 'bottom-band');
    },

    // 29: WIRELINE CROW — Woodblock sun + telephone poles & sagging power lines
    function (ctx, w, h, game) {
      ctx.fillStyle = '#E8C58E';
      ctx.fillRect(0, 0, w, h);
      // Giant harvest sun
      ctx.fillStyle = '#C94B2B';
      ctx.beginPath(); ctx.arc(w * 0.52, h * 0.36, 118, 0, Math.PI * 2); ctx.fill();
      // Power poles
      ctx.fillStyle = '#1A1614';
      ctx.fillRect(72, 92, 12, 350);
      ctx.fillRect(42, 116, 72, 8);
      ctx.fillRect(42, 148, 72, 8);
      ctx.fillRect(318, 124, 10, 320);
      ctx.fillRect(294, 146, 58, 7);
      // Sagging catenary cables
      ctx.strokeStyle = '#1A1614'; ctx.lineWidth = 3;
      [120, 152, 180].forEach(function (y) {
        ctx.beginPath();
        ctx.moveTo(0, y - 14); ctx.quadraticCurveTo(195, y + 66, w, y + 18);
        ctx.stroke();
      });
      // Perched crow silhouette
      ctx.fillStyle = '#14110F';
      ctx.beginPath(); ctx.ellipse(214, 178, 22, 12, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(232, 168, 10, 0, Math.PI * 2); ctx.fill();
      drawTitlePlate(ctx, w, h, game, '#FAF0DF', 'rgba(26,22,20,0.94)', '#C94B2B', 'bottom-band');
    },

    // 30: MINE CART 402 — Receding concentric timber tunnel frames to lantern glow
    function (ctx, w, h, game) {
      ctx.fillStyle = '#0D0B0A';
      ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w / 2, h * 0.46, 8, w / 2, h * 0.46, 175);
      glow.addColorStop(0, '#FFE499');
      glow.addColorStop(0.35, '#8A4E1D');
      glow.addColorStop(1, '#0D0B0A');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const inset = i * 22;
        ctx.strokeStyle = i % 2 === 0 ? '#4A311D' : '#2E1E12';
        ctx.lineWidth = 10 - i * 0.8;
        ctx.strokeRect(18 + inset, 36 + inset * 0.85, w - 36 - inset * 2, h - 120 - inset * 1.5);
      }
      drawTitlePlate(ctx, w, h, game, '#F5E7CE', 'rgba(13,11,10,0.94)', '#E09F3E', 'bottom-band');
    },

    // 31: CORAL REEF ARCHIVE — Branching coral silhouettes + schooling fish in teal/coral
    function (ctx, w, h, game) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0D5E6B');
      g.addColorStop(1, '#062C36');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Branching coral
      ctx.strokeStyle = '#F26A4B'; ctx.lineCap = 'round';
      function branch(x, y, len, angle, depth) {
        if (depth === 0) return;
        const nx = x + Math.cos(angle) * len;
        const ny = y + Math.sin(angle) * len;
        ctx.lineWidth = depth * 3.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
        branch(nx, ny, len * 0.72, angle - 0.45, depth - 1);
        branch(nx, ny, len * 0.72, angle + 0.42, depth - 1);
      }
      branch(110, 420, 86, -Math.PI / 2, 5);
      ctx.strokeStyle = '#F7B267';
      branch(295, 430, 74, -Math.PI / 2 - 0.1, 4);
      // Geometric fish school
      ctx.fillStyle = '#CCFBF1';
      for (let i = 0; i < 12; i++) {
        const fx = 70 + (i * 27) % 270;
        const fy = 86 + (i * 23) % 130;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx - 18, fy - 7); ctx.lineTo(fx - 18, fy + 7); ctx.closePath(); ctx.fill();
      }
      drawTitlePlate(ctx, w, h, game, '#E6FFFA', 'rgba(6,44,54,0.94)', '#F26A4B', 'top-strip');
    },

    // 32: ICE CIRCUIT GP — Bird's-eye racing track ribbon + red-white apex kerbs
    function (ctx, w, h, game) {
      ctx.fillStyle = '#E6EEF5';
      ctx.fillRect(0, 0, w, h);
      // Sweeping track ribbon
      ctx.strokeStyle = '#1E2A38'; ctx.lineWidth = 42; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(84, 340); ctx.bezierCurveTo(40, 140, 210, 72, 310, 145);
      ctx.bezierCurveTo(375, 195, 290, 290, 215, 255);
      ctx.bezierCurveTo(130, 215, 345, 365, 290, 395);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]); ctx.stroke(); ctx.setLineDash([]);
      // Red apex kerb accent
      ctx.strokeStyle = '#D62828'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(286, 158, 34, -0.8, 1.1); ctx.stroke();
      // Checkered banner strip
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#111' : '#FFF';
        ctx.fillRect(i * 20, 0, 20, 18);
        ctx.fillStyle = i % 2 === 1 ? '#111' : '#FFF';
        ctx.fillRect(i * 20, 18, 20, 18);
      }
      drawTitlePlate(ctx, w, h, game, '#F5F9FC', 'rgba(20,30,42,0.94)', '#D62828', 'bottom-band');
    },

    // 33: INDEX LIBRORUM — Vertical antique leather book spines with gold-foil bands
    function (ctx, w, h, game) {
      ctx.fillStyle = '#1C1410';
      ctx.fillRect(0, 0, w, h);
      const spines = [
        { w: 46, h: 360, c: '#6E1E24' }, { w: 38, h: 330, c: '#1E3F3B' },
        { w: 54, h: 382, c: '#23304A' }, { w: 42, h: 348, c: '#6B4E23' },
        { w: 58, h: 372, c: '#4A2535' }, { w: 44, h: 340, c: '#2B3E2B' },
        { w: 48, h: 366, c: '#7A2E1D' }, { w: 46, h: 350, c: '#2C2A35' }
      ];
      let x = 12;
      spines.forEach(function (b) {
        const y = 418 - b.h;
        ctx.fillStyle = b.c;
        ctx.fillRect(x, y, b.w - 4, b.h);
        ctx.fillStyle = '#D9B664';
        ctx.fillRect(x, y + 36, b.w - 4, 5);
        ctx.fillRect(x, y + 48, b.w - 4, 2);
        ctx.fillRect(x, y + b.h - 46, b.w - 4, 5);
        x += b.w;
      });
      drawTitlePlate(ctx, w, h, game, '#F7EBCD', 'rgba(22,15,11,0.95)', '#D9B664', 'bottom-band');
    },

    // 34: SOLAR SAILOR — Giant gold-foil diamond solar sail catching sun rays
    function (ctx, w, h, game) {
      ctx.fillStyle = '#070912';
      ctx.fillRect(0, 0, w, h);
      // Sun rays from top-left
      ctx.fillStyle = 'rgba(255, 206, 84, 0.14)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 80 + i * 74); ctx.lineTo(w, 114 + i * 74); ctx.closePath(); ctx.fill();
      }
      // Diamond gold sail (4 quadrants with shading)
      const cx = w * 0.54, cy = h * 0.45;
      const q = [
        [[cx, cy - 140], [cx + 126, cy], [cx, cy], '#F6C945'],
        [[cx, cy - 140], [cx - 126, cy], [cx, cy], '#D49A2A'],
        [[cx, cy + 140], [cx + 126, cy], [cx, cy], '#B87C1A'],
        [[cx, cy + 140], [cx - 126, cy], [cx, cy], '#7D4E0D']
      ];
      q.forEach(function (t) {
        ctx.fillStyle = t[3];
        ctx.beginPath(); ctx.moveTo(t[0][0], t[0][1]); ctx.lineTo(t[1][0], t[1][1]); ctx.lineTo(t[2][0], t[2][1]); ctx.closePath(); ctx.fill();
      });
      ctx.strokeStyle = '#FFF0B8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy - 154); ctx.lineTo(cx, cy + 154);
      ctx.moveTo(cx - 140, cy); ctx.lineTo(cx + 140, cy); ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#FFF3C9', 'rgba(7,9,18,0.92)', '#F6C945', 'top-strip');
    },

    // 35: COPPER PIPE ORGAN — Symmetrical cathedral rank of gleaming copper pipes
    function (ctx, w, h, game) {
      ctx.fillStyle = '#171C21';
      ctx.fillRect(0, 0, w, h);
      const count = 13;
      const step = (w - 40) / count;
      for (let i = 0; i < count; i++) {
        const dist = Math.abs(i - 6);
        const ph = 330 - dist * 28;
        const x = 20 + i * step;
        const y = 415 - ph;
        const g = ctx.createLinearGradient(x, 0, x + step - 4, 0);
        g.addColorStop(0, '#6E351B');
        g.addColorStop(0.45, '#E39A64');
        g.addColorStop(1, '#542613');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, step - 5, ph);
        ctx.fillStyle = '#171C21';
        ctx.fillRect(x + 4, y + ph - 52, step - 13, 10);
      }
      ctx.fillStyle = '#3B281E';
      ctx.fillRect(14, 376, w - 28, 32);
      drawTitlePlate(ctx, w, h, game, '#FDE8D7', 'rgba(20,24,28,0.95)', '#E39A64', 'bottom-band');
    },

    // 36: FOGHORN KEEPER — Red/white lighthouse casting triangular beam through mist
    function (ctx, w, h, game) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#32424E');
      g.addColorStop(0.6, '#758996');
      g.addColorStop(1, '#1E2A33');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Sweeping lantern beam
      ctx.fillStyle = 'rgba(255, 241, 179, 0.34)';
      ctx.beginPath(); ctx.moveTo(132, 134); ctx.lineTo(w, 46); ctx.lineTo(w, 224); ctx.closePath(); ctx.fill();
      // Lighthouse tower
      const bands = ['#C9302C', '#F2EFE9', '#C9302C', '#F2EFE9', '#C9302C'];
      bands.forEach(function (col, i) {
        const y = 160 + i * 48;
        const half = 24 + i * 5;
        ctx.fillStyle = col;
        ctx.fillRect(132 - half, y, half * 2, 48);
      });
      // Lantern house
      ctx.fillStyle = '#FFF3B0'; ctx.fillRect(114, 114, 36, 44);
      ctx.fillStyle = '#182128';
      ctx.beginPath(); ctx.moveTo(106, 114); ctx.lineTo(132, 84); ctx.lineTo(158, 114); ctx.closePath(); ctx.fill();
      drawTitlePlate(ctx, w, h, game, '#F7F5EE', 'rgba(24,33,40,0.94)', '#FFF3B0', 'bottom-band');
    },

    // 37: MOLECULAR KITCHEN — Crisp hexagonal chemical lattice on vivid cobalt/citron
    function (ctx, w, h, game) {
      ctx.fillStyle = '#0F2A5C';
      ctx.fillRect(0, 0, w, h);
      function hex(cx, cy, r) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
      const pts = [[145, 170], [248, 170], [196, 260], [299, 260], [145, 350]];
      ctx.strokeStyle = '#DCEB4E'; ctx.lineWidth = 4;
      pts.forEach(function (p) { hex(p[0], p[1], 56); ctx.stroke(); });
      pts.forEach(function (p, i) {
        ctx.fillStyle = i % 2 === 0 ? '#DCEB4E' : '#5EEAD4';
        ctx.beginPath(); ctx.arc(p[0], p[1], 12, 0, Math.PI * 2); ctx.fill();
      });
      drawTitlePlate(ctx, w, h, game, '#F6FFBF', 'rgba(12,32,74,0.94)', '#DCEB4E', 'top-strip');
    },

    // 38: GOLDEN RATIO BUREAU — Nested golden rectangles + Fibonacci spiral
    function (ctx, w, h, game) {
      ctx.fillStyle = '#F2EFE6';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#1A365D'; ctx.lineWidth = 2.5;
      // Golden rectangle frame
      ctx.strokeRect(32, 82, 336, 208);
      ctx.beginPath();
      ctx.moveTo(240, 82); ctx.lineTo(240, 290);
      ctx.moveTo(240, 210); ctx.lineTo(368, 210);
      ctx.moveTo(290, 210); ctx.lineTo(290, 290);
      ctx.stroke();
      // Fibonacci arcs
      ctx.strokeStyle = '#C53030'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(240, 290, 208, Math.PI, Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(240, 210, 128, Math.PI * 1.5, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(290, 210, 78, 0, Math.PI * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(290, 240, 48, Math.PI * 0.5, Math.PI); ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#1A202C', 'rgba(242,239,230,0.96)', '#1A365D', 'bottom-band');
    },

    // 39: SUNSET SHIPYARD — Towering harbor gantry cranes against burnt amber dusk
    function (ctx, w, h, game) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#3D2335');
      g.addColorStop(0.55, '#D96B27');
      g.addColorStop(1, '#1A1418');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Goliath gantry crane silhouette
      ctx.fillStyle = '#171216';
      ctx.fillRect(48, 126, 304, 24);
      ctx.fillRect(82, 150, 18, 250);
      ctx.fillRect(298, 150, 18, 250);
      // Giant vessel hull in drydock
      ctx.fillStyle = '#8C2318';
      ctx.beginPath(); ctx.moveTo(58, 340); ctx.lineTo(342, 340); ctx.lineTo(312, 412); ctx.lineTo(88, 412); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#171216';
      ctx.fillRect(108, 286, 184, 54);
      // Crane hook cables
      ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(188, 150); ctx.lineTo(188, 286); ctx.moveTo(212, 150); ctx.lineTo(212, 286); ctx.stroke();
      drawTitlePlate(ctx, w, h, game, '#FFF0D4', 'rgba(23,18,22,0.94)', '#D96B27', 'top-strip');
    },

    // 40: CRYSTAL CAVERN — Jagged faceted emerald/cyan mineral crystals
    function (ctx, w, h, game) {
      ctx.fillStyle = '#0A1C1E';
      ctx.fillRect(0, 0, w, h);
      const shards = [
        [[40, 440], [95, 165], [148, 440], '#1E827A'],
        [[95, 165], [148, 440], [182, 230], '#45C4B0'],
        [[190, 440], [248, 95], [312, 440], '#279B8E'],
        [[248, 95], [312, 440], [360, 210], '#9EF0E1'],
        [[20, 0], [88, 130], [134, 0], '#165E59'],
        [[275, 0], [326, 145], [385, 0], '#279B8E']
      ];
      shards.forEach(function (s) {
        ctx.fillStyle = s[3];
        ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.lineTo(s[2][0], s[2][1]); ctx.closePath(); ctx.fill();
      });
      drawTitlePlate(ctx, w, h, game, '#E3FFF9', 'rgba(10,28,30,0.94)', '#45C4B0', 'bottom-band');
    },

    // 41: NIGHT TOWER ATC — Circular phosphor ATC radar with flight vector paths
    function (ctx, w, h, game) {
      ctx.fillStyle = '#07120E';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.44;
      [48, 96, 144, 180].forEach(function (r) {
        ctx.strokeStyle = 'rgba(72, 219, 132, 0.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      });
      // Runway cross
      ctx.strokeStyle = '#7CE89B'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx - 32, cy - 12); ctx.lineTo(cx + 32, cy + 12); ctx.stroke();
      // Flight tracks + callsign tags
      const planes = [[92, 134, 'KE204'], [304, 152, 'OZ811'], [118, 312, 'NH409'], [286, 294, 'LH712']];
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      planes.forEach(function (p) {
        ctx.strokeStyle = '#F5B841'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(cx, cy); ctx.stroke();
        ctx.fillStyle = '#F5B841'; ctx.fillRect(p[0] - 4, p[1] - 4, 8, 8);
        ctx.fillStyle = '#B8F7C9'; ctx.fillText(p[2], p[0] + 8, p[1] - 6);
      });
      drawTitlePlate(ctx, w, h, game, '#B8F7C9', 'rgba(7,18,14,0.94)', '#48DB84', 'bottom-band');
    },

    // 42: AQUEDUCT BUILDER — Double-tiered Roman stone viaduct arches over river
    function (ctx, w, h, game) {
      ctx.fillStyle = '#D9C7A3';
      ctx.fillRect(0, 0, w, h);
      // Sky band
      ctx.fillStyle = '#4B749F'; ctx.fillRect(0, 0, w, 132);
      // Water channel at top
      ctx.fillStyle = '#2B5982'; ctx.fillRect(0, 126, w, 14);
      // Upper arches
      ctx.fillStyle = '#8F7756'; ctx.fillRect(0, 140, w, 110);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = '#4B749F';
        ctx.beginPath(); ctx.arc(34 + i * 66, 212, 22, Math.PI, 0);
        ctx.lineTo(56 + i * 66, 250); ctx.lineTo(12 + i * 66, 250); ctx.closePath(); ctx.fill();
      }
      // Lower tall arches
      ctx.fillStyle = '#756043'; ctx.fillRect(0, 250, w, 190);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#2A5A78';
        ctx.beginPath(); ctx.arc(52 + i * 98, 336, 36, Math.PI, 0);
        ctx.lineTo(88 + i * 98, 440); ctx.lineTo(16 + i * 98, 440); ctx.closePath(); ctx.fill();
      }
      drawTitlePlate(ctx, w, h, game, '#FAF2E1', 'rgba(46,37,26,0.94)', '#D9B066', 'top-strip');
    },

    // 43: AUTOMATON THEATER — Proscenium velvet curtains + spotlight + marionette strings
    function (ctx, w, h, game) {
      ctx.fillStyle = '#18141C';
      ctx.fillRect(0, 0, w, h);
      // Golden stage spotlight cone
      ctx.fillStyle = 'rgba(245, 215, 130, 0.25)';
      ctx.beginPath(); ctx.moveTo(w / 2, 40); ctx.lineTo(75, 420); ctx.lineTo(325, 420); ctx.closePath(); ctx.fill();
      // Marionette strings + geometric puppet
      ctx.strokeStyle = '#F2D68B'; ctx.lineWidth = 1.5;
      [168, 200, 232].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, 260); ctx.stroke(); });
      ctx.fillStyle = '#E8D8B5';
      ctx.beginPath(); ctx.arc(200, 212, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(172, 244, 56, 76);
      // Crimson side curtains
      ctx.fillStyle = '#7D1924';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(118, 0); ctx.quadraticCurveTo(64, 210, 96, h); ctx.lineTo(0, h); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w - 118, 0); ctx.quadraticCurveTo(w - 64, 210, w - 96, h); ctx.lineTo(w, h); ctx.fill();
      drawTitlePlate(ctx, w, h, game, '#FBF0D9', 'rgba(24,20,28,0.94)', '#D9A74A', 'bottom-band');
    },

    // 44: SEISMOGRAPH CLERK — Ruled graph paper + dramatic spiking multi-channel seismogram
    function (ctx, w, h, game) {
      ctx.fillStyle = '#F5F0E1';
      ctx.fillRect(0, 0, w, h);
      // Graph paper grid
      ctx.strokeStyle = 'rgba(52, 118, 128, 0.22)'; ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      // Three seismogram traces
      const rnd = seeded(44);
      const traces = [{ y: 145, c: '#1A1917', p: 0.42 }, { y: 245, c: '#C82829', p: 0.54 }, { y: 345, c: '#1A4B7C', p: 0.62 }];
      traces.forEach(function (T) {
        ctx.strokeStyle = T.c; ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = 16; x <= w - 16; x += 4) {
          const dist = Math.abs(x / w - T.p);
          const amp = dist < 0.14 ? (1 - dist / 0.14) * 52 : 4;
          const y = T.y + (rnd() - 0.5) * 2 * amp;
          if (x === 16) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      drawTitlePlate(ctx, w, h, game, '#1A1917', 'rgba(245,240,225,0.96)', '#C82829', 'top-strip');
    },

    // 45: HARBOR BEFORE STORM — Diagonal rain sheets + angular storm waves + trawler
    function (ctx, w, h, game) {
      ctx.fillStyle = '#1E2A33';
      ctx.fillRect(0, 0, w, h);
      // Lightning slash
      ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(270, 30); ctx.lineTo(234, 122); ctx.lineTo(258, 134); ctx.lineTo(212, 232); ctx.stroke();
      // Storm wave crests
      ['#2E4454', '#16232D', '#0D171F'].forEach(function (col, i) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 40) {
          ctx.lineTo(x, 265 + i * 48 + (x % 80 === 0 ? -18 : 14));
        }
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      });
      // Diagonal heavy rain
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 48; i++) {
        const x = (i * 23) % (w + 80);
        const y = (i * 37) % h;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 24, y + 48); ctx.stroke();
      }
      drawTitlePlate(ctx, w, h, game, '#F1F5F9', 'rgba(13,23,31,0.94)', '#94A3B8', 'bottom-band');
    },

    // 46: QUANTUM CIRCUIT — Gold-plated PCB traces radiating from silicon die on forest green
    function (ctx, w, h, game) {
      ctx.fillStyle = '#0C3B2E';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.44;
      ctx.strokeStyle = '#E6B84C'; ctx.lineWidth = 3;
      for (let i = -3; i <= 3; i++) {
        const off = i * 16;
        // Horizontal traces
        ctx.beginPath(); ctx.moveTo(cx - 56, cy + off); ctx.lineTo(cx - 108, cy + off); ctx.lineTo(cx - 140, cy + off * 1.8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 56, cy + off); ctx.lineTo(cx + 108, cy + off); ctx.lineTo(cx + 140, cy + off * 1.8); ctx.stroke();
        // Vertical traces
        ctx.beginPath(); ctx.moveTo(cx + off, cy - 56); ctx.lineTo(cx + off, cy - 110); ctx.lineTo(cx + off * 1.6, cy - 150); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + off, cy + 56); ctx.lineTo(cx + off, cy + 110); ctx.lineTo(cx + off * 1.6, cy + 150); ctx.stroke();
      }
      // Central silicon chip package
      ctx.fillStyle = '#141918'; ctx.fillRect(cx - 56, cy - 56, 112, 112);
      ctx.strokeStyle = '#E6B84C'; ctx.lineWidth = 4; ctx.strokeRect(cx - 56, cy - 56, 112, 112);
      ctx.fillStyle = '#E6B84C'; ctx.fillRect(cx - 22, cy - 22, 44, 44);
      drawTitlePlate(ctx, w, h, game, '#FFF4D2', 'rgba(10,36,28,0.95)', '#E6B84C', 'bottom-band');
    },

    // 47: WINTER RANGER — Repeating stark birch trunks + snow slope + signal-red cabin
    function (ctx, w, h, game) {
      ctx.fillStyle = '#D8E3EC';
      ctx.fillRect(0, 0, w, h);
      // Snow drift hill
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath(); ctx.moveTo(0, 320); ctx.quadraticCurveTo(w * 0.55, 250, w, 340); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
      // Signal-red ranger cabin
      ctx.fillStyle = '#B82925';
      ctx.fillRect(218, 254, 74, 52);
      ctx.fillStyle = '#1F2937';
      ctx.beginPath(); ctx.moveTo(208, 254); ctx.lineTo(255, 218); ctx.lineTo(302, 254); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FDE047'; ctx.fillRect(246, 270, 18, 18);
      // Foreground vertical winter trunks
      [26, 78, 146, 336, 372].forEach(function (x, i) {
        ctx.fillStyle = i % 2 === 0 ? '#1E293B' : '#334155';
        ctx.fillRect(x, 0, 18 + (i % 2) * 8, h);
      });
      drawTitlePlate(ctx, w, h, game, '#F8FAFC', 'rgba(24,34,48,0.94)', '#B82925', 'top-strip');
    },

    // 48: LAST LIGHTSHIP: SOUTH — Polar stereographic projection + aurora ribbon
    function (ctx, w, h, game) {
      ctx.fillStyle = '#091526';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.44;
      // Aurora emerald ribbon across top
      const ag = ctx.createLinearGradient(0, 40, w, 180);
      ag.addColorStop(0, 'rgba(56, 217, 169, 0.05)');
      ag.addColorStop(0.5, 'rgba(56, 217, 169, 0.55)');
      ag.addColorStop(1, 'rgba(116, 192, 252, 0.12)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.moveTo(0, 90); ctx.quadraticCurveTo(200, 18, w, 128);
      ctx.lineTo(w, 174); ctx.quadraticCurveTo(200, 74, 0, 142); ctx.closePath(); ctx.fill();
      // Polar latitude circles & meridians
      ctx.strokeStyle = 'rgba(186, 224, 255, 0.35)'; ctx.lineWidth = 1.5;
      [42, 84, 126, 168].forEach(function (r) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168); ctx.stroke();
      }
      // Crisp white Antarctic continent polygon
      ctx.fillStyle = '#E8F3FC';
      ctx.beginPath();
      ctx.moveTo(cx - 58, cy - 34); ctx.lineTo(cx + 12, cy - 66); ctx.lineTo(cx + 76, cy - 18);
      ctx.lineTo(cx + 62, cy + 54); ctx.lineTo(cx - 18, cy + 68); ctx.lineTo(cx - 72, cy + 20);
      ctx.closePath(); ctx.fill();
      // South pole beacon
      ctx.fillStyle = '#FF5A36';
      ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
      drawTitlePlate(ctx, w, h, game, '#EDF6FF', 'rgba(9,21,38,0.94)', '#38D9A9', 'bottom-band');
    }
  ];

  function getCoverDataUrl(game, index) {
    if (coverCache[game.id]) return coverCache[game.id];
    const w = 400;
    const h = 500;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const recipe = RECIPES[index % RECIPES.length];
    recipe(ctx, w, h, game);
    addGrain(ctx, w, h, index + 1, 0.06);
    const url = canvas.toDataURL('image/png');
    coverCache[game.id] = url;
    return url;
  }

  function getAvatarDataUrl(friend, index) {
    const key = 'av-' + friend.id;
    if (coverCache[key]) return coverCache[key];
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = friend.color;
    ctx.fillRect(0, 0, size, size);
    // Distinct geometric pattern per friend
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    const mode = index % 4;
    if (mode === 0) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(size, 0); ctx.lineTo(0, size); ctx.fill();
    } else if (mode === 1) {
      ctx.beginPath(); ctx.arc(size * 0.8, size * 0.25, 42, 0, Math.PI * 2); ctx.fill();
    } else if (mode === 2) {
      ctx.fillRect(0, size * 0.55, size, size * 0.45);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, size - 24, size - 24);
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 42px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(friend.glyph, size / 2, size / 2 + 2);
    const url = canvas.toDataURL('image/png');
    coverCache[key] = url;
    return url;
  }

  window.LauncherCovers = {
    getCoverDataUrl: getCoverDataUrl,
    getAvatarDataUrl: getAvatarDataUrl
  };
})();
