// Unified Layer 13 (Phosphor Subpixel Matrix, L=22.80) + Layer 0 (Pixel Character's Eye, L=0.00)
// The Final Link: Our Cosmic Web lives inside the luminous central phosphor subpixel well of the
// catchlight pixel (EYE_CATCH_PX, EYE_CATCH_PY) in the pixel character's eye.
// As the camera pulls back continuously from L=22.80 -> L=24.00 (= L=0.00) -> L=1.00,
// sibling R/G/B phosphor wells and neighboring eye pixels emerge on a dark silicon TFT matrix,
// optically fusing via realistic diffraction bloom into crisp pixel-art squares with zero crossfade.
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const M = OZ.Math;
  const G = OZ.GEOM;

  // Pre-generate deterministic mini cosmic-web filament sets inside sibling Red & Blue phosphor wells
  function buildSiblingFilaments(seed) {
    const rng = M.mulberry32(seed);
    const nodes = [];
    for (let i = 0; i < 24; i++) {
      nodes.push({
        x: (rng() - 0.5) * 0.82,
        y: (rng() - 0.5) * 0.88,
        r: 0.018 + rng() * 0.038,
        phase: rng() * M.TAU,
      });
    }
    const edges = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.34) {
          edges.push([i, j, 1 - dist / 0.34]);
        }
      }
    }
    return { nodes, edges };
  }

  const redWeb = buildSiblingFilaments(9011);
  const blueWeb = buildSiblingFilaments(9029);
  const altWeb = buildSiblingFilaments(9047);

  // Draw glowing mini cosmic filaments inside a sibling R/G/B phosphor chamber
  function drawChamberFilaments(ctx, x, y, w, h, web, colCore, colLine, intensity, t) {
    if (intensity < 0.04 || w < 10) return;
    ctx.save();
    M.roundRectPath(ctx, x, y, w, h, Math.min(w, h) * 0.14);
    ctx.clip();

    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const pulse = 0.88 + 0.12 * M.pSin(t, 6, 0.7);

    // Subtle internal luminous nebula gradient
    const bg = ctx.createRadialGradient(cx, cy, w * 0.05, cx, cy, Math.max(w, h) * 0.62);
    bg.addColorStop(0, `rgba(${colCore[0]},${colCore[1]},${colCore[2]},${(0.32 * intensity * pulse).toFixed(3)})`);
    bg.addColorStop(0.65, `rgba(${colLine[0]},${colLine[1]},${colLine[2]},${(0.14 * intensity).toFixed(3)})`);
    bg.addColorStop(1, 'rgba(3,5,14,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    // Filament strands
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < web.edges.length; i++) {
      const [a, b, str] = web.edges[i];
      const na = web.nodes[a];
      const nb = web.nodes[b];
      ctx.strokeStyle = `rgba(${colLine[0]},${colLine[1]},${colLine[2]},${(0.42 * str * intensity).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.7, w * 0.016 * str);
      ctx.beginPath();
      ctx.moveTo(cx + na.x * w, cy + na.y * h);
      ctx.lineTo(cx + nb.x * w, cy + nb.y * h);
      ctx.stroke();
    }

    // Glowing galaxy nodes inside the sibling subpixel
    for (let i = 0; i < web.nodes.length; i++) {
      const n = web.nodes[i];
      const nx = cx + n.x * w;
      const ny = cy + n.y * h;
      const nr = Math.max(1.0, n.r * w * 1.6);
      const tw = 0.75 + 0.25 * M.pSin(t, 12, n.phase);
      const ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr * 2.4);
      ng.addColorStop(0, `rgba(${colCore[0]},${colCore[1]},${colCore[2]},${(0.85 * intensity * tw).toFixed(3)})`);
      ng.addColorStop(0.4, `rgba(${colLine[0]},${colLine[1]},${colLine[2]},${(0.35 * intensity * tw).toFixed(3)})`);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(nx, ny, nr * 2.4, 0, M.TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Compute the exact screen rect of the central Starlight Phosphor Well (at catchlight pixel 0,0)
  // This is used by renderer.js to clip the Cosmic Web & Galaxy physically inside the subpixel well!
  function getCenterWellScreenRect(u, w, h) {
    const R = Math.min(w, h) * 0.5;
    const dL0 = M.wrapSigned(OZ.L.eye - u, OZ.U_TOTAL);
    // Must strictly exceed renderer.js inWrapSector bound (2.65) so zero 1-frame gap can ever occur!
    if (dL0 > 3.2 || dL0 < -2.2) return null;
    const scaleL0 = R * Math.pow(10, dL0);
    const pxSize = G.PIXEL_L0 * scaleL0;
    const barW = pxSize * G.SUB_BAR_W;
    const barH = pxSize * G.SUB_BAR_H;
    const cx = w * 0.5;
    const cy = h * 0.5;
    return {
      x: cx - barW * 0.5,
      y: cy - barH * 0.5,
      w: barW,
      h: barH,
      r: pxSize * G.SUB_CORNER,
      pxSize,
    };
  }

  // Draw the silicon black-matrix background, TFT circuit traces, sibling subpixels,
  // and surrounding pixel-art eye tiles. Called BEFORE drawing the clipped Cosmic Web inside the center well.
  function drawSubpixelAndEyeBase(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL0 = M.wrapSigned(OZ.L.eye - u, OZ.U_TOTAL);
    const scaleL0 = R * Math.pow(10, dL0);
    const pxSize = G.PIXEL_L0 * scaleL0;

    // If pixels are < 8px, Layer 1 (Monitor) already draws the crisp 160x100 pixel grid identically
    if (pxSize < 8.5) return;

    // If the central phosphor well already completely swallows the entire viewport,
    // no matrix borders or neighboring bars can fall inside the screen!
    const barW = pxSize * G.SUB_BAR_W;
    const barH = pxSize * G.SUB_BAR_H;
    if (barW > w * 1.15 && barH > h * 1.15) return;

    const cx = w * 0.5;
    const cy = h * 0.5;

    // Optical diffraction blend:
    // At huge zoom (pxSize >= 260px), pure physical silicon black matrix + sharp separate R/W/B chambers (subDetail = 1.0).
    // As pxSize shrinks from 180px -> 10px, realistic emissive phosphor bloom smoothly blends each pixel tile
    // into its exact solid RGB game pixel color (matching Layer 1 with 0.000 discontinuity at pxSize = 10px!).
    const logPx = Math.log10(pxSize);
    // subVis: 0 at pxSize=16px (log10=1.20), delicate 0.25 OLED sheen at Eye scale (pxSize=54px, log10=1.73),
    // rising smoothly to full physical RGB silicon matrix at Subpixel scale (pxSize>=260px, log10=2.42)!
    const subVis = M.smoothstep(1.22, 2.42, logPx);
    // macroTraceVis: TFT gold circuit traces visible when zoomed deeply into the subpixel matrix
    const traceVis = M.smoothstep(2.05, 2.75, logPx);
    // chamberWebVis: sibling cosmic filaments visible inside the sibling R/B chambers
    const siblingWebVis = M.smoothstep(1.95, 2.62, logPx);

    // Determine visible game pixel index range [ix0..ix1] x [iy0..iy1]
    const halfCols = Math.ceil((w * 0.5) / pxSize) + 1;
    const halfRows = Math.ceil((h * 0.5) / pxSize) + 1;
    const ix0 = Math.max(0, G.EYE_CATCH_PX - halfCols);
    const ix1 = Math.min(G.GAME_W - 1, G.EYE_CATCH_PX + halfCols);
    const iy0 = Math.max(0, G.EYE_CATCH_PY - halfRows);
    const iy1 = Math.min(G.GAME_H - 1, G.EYE_CATCH_PY + halfRows);

    // Clip to the exact monitor game screen bounds so we never paint outside the monitor bezel!
    const scrX0 = cx + (-G.EYE_CATCH_PX - 0.5) * pxSize;
    const scrY0 = cy + (-G.EYE_CATCH_PY - 0.5) * pxSize;
    const scrW = G.GAME_W * pxSize;
    const scrH = G.GAME_H * pxSize;

    ctx.save();
    ctx.beginPath();
    ctx.rect(scrX0, scrY0, scrW, scrH);
    ctx.clip();

    // Base dark silicon wafer substrate visible in the black matrix gaps
    if (subVis > 0.01) {
      ctx.fillStyle = '#050712';
      ctx.fillRect(
        Math.max(0, scrX0),
        Math.max(0, scrY0),
        Math.min(w, scrX0 + scrW) - Math.max(0, scrX0),
        Math.min(h, scrY0 + scrH) - Math.max(0, scrY0)
      );
    }

    const barDx = pxSize * G.SUB_BAR_DX;
    const cornerR = Math.max(0.5, pxSize * G.SUB_CORNER);

    // Render every visible pixel tile
    for (let iy = iy0; iy <= iy1; iy++) {
      const tileCy = cy + (iy - G.EYE_CATCH_PY) * pxSize;
      const tileY = tileCy - pxSize * 0.5;
      for (let ix = ix0; ix <= ix1; ix++) {
        const tileCx = cx + (ix - G.EYE_CATCH_PX) * pxSize;
        const tileX = tileCx - pxSize * 0.5;
        const isHeroTile = (ix === G.EYE_CATCH_PX && iy === G.EYE_CATCH_PY);
        const [r, g, b] = OZ.PixelArt.getPixelRGB(ix, iy, t);

        // 1. Optical solid pixel fill (rich crisp pixel-art eye at u=0.0, smoothly opening into dark matrix at subpixel scale!)
        const solidAlpha = 1.0 - M.smoothstep(0.22, 0.92, subVis) * 0.94;
        if (solidAlpha > 0.01) {
          ctx.fillStyle = `rgba(${r},${g},${b},${solidAlpha.toFixed(3)})`;
          ctx.fillRect(tileX - 0.35, tileY - 0.35, pxSize + 0.7, pxSize + 0.7);
        }

        // 2. Physical 3-bar emissive phosphor subpixel structure [R] [G/Starlight] [B]
        if (subVis > 0.02) {
          const rNorm = r / 255;
          const gNorm = g / 255;
          const bNorm = b / 255;
          // At Eye scale (subVis ~ 0.35), phosphor bars sit gently at low overlay alpha so true pixel colors shine!
          const barAlphaScale = M.smoothstep(0.05, 0.85, subVis);

          // Subtle silicon dark bevel inside pixel cell
          if (subVis > 0.25) {
            ctx.strokeStyle = `rgba(38,52,92,${(0.32 * subVis).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.7, pxSize * 0.012);
            ctx.strokeRect(tileX + pxSize * 0.02, tileY + pxSize * 0.02, pxSize * 0.96, pxSize * 0.96);
          }

          // --- Left bar: RED phosphor chamber ---
          const rx = tileCx - barDx - barW * 0.5;
          const by = tileCy - barH * 0.5;
          const redBright = Math.round(28 + rNorm * 227);
          const redMid = Math.round(rNorm * 62);
          const redBlue = Math.round(rNorm * 78);
          M.roundRectPath(ctx, rx, by, barW, barH, cornerR);
          const rGrad = ctx.createLinearGradient(rx, by, rx + barW, by + barH);
          const rAlpha = barAlphaScale * (0.28 + 0.72 * subVis) * (0.25 + 0.75 * rNorm);
          if (isHeroTile && siblingWebVis > 0.1) {
            // Deep luminous ruby chamber hosting its crimson cosmic web
            rGrad.addColorStop(0, `rgba(92,16,34,${(0.85 * subVis).toFixed(3)})`);
            rGrad.addColorStop(0.5, `rgba(180,32,64,${(0.75 * subVis).toFixed(3)})`);
            rGrad.addColorStop(1, `rgba(74,12,28,${(0.85 * subVis).toFixed(3)})`);
          } else {
            rGrad.addColorStop(0, `rgba(${redBright},${redMid},${redBlue},${rAlpha.toFixed(3)})`);
            rGrad.addColorStop(0.5, `rgba(${Math.min(255, redBright + 20)},${Math.min(255, redMid + 38)},${redBlue + 22},${rAlpha.toFixed(3)})`);
            rGrad.addColorStop(1, `rgba(${Math.round(redBright * 0.75)},${Math.round(redMid * 0.6)},${redBlue},${rAlpha.toFixed(3)})`);
          }
          ctx.fillStyle = rGrad;
          ctx.fill();

          if (isHeroTile && siblingWebVis > 0.04) {
            drawChamberFilaments(ctx, rx, by, barW, barH, redWeb, [255, 195, 185], [255, 72, 108], siblingWebVis, t);
          }

          // --- Right bar: BLUE phosphor chamber ---
          const bx = tileCx + barDx - barW * 0.5;
          const blueBright = Math.round(32 + bNorm * 223);
          const blueMid = Math.round(bNorm * 138);
          const blueRed = Math.round(bNorm * 52);
          M.roundRectPath(ctx, bx, by, barW, barH, cornerR);
          const bGrad = ctx.createLinearGradient(bx, by, bx + barW, by + barH);
          const bAlpha = barAlphaScale * (0.28 + 0.72 * subVis) * (0.25 + 0.75 * bNorm);
          if (isHeroTile && siblingWebVis > 0.1) {
            bGrad.addColorStop(0, `rgba(14,34,96,${(0.85 * subVis).toFixed(3)})`);
            bGrad.addColorStop(0.5, `rgba(28,88,205,${(0.75 * subVis).toFixed(3)})`);
            bGrad.addColorStop(1, `rgba(12,28,82,${(0.85 * subVis).toFixed(3)})`);
          } else {
            bGrad.addColorStop(0, `rgba(${blueRed},${blueMid},${blueBright},${bAlpha.toFixed(3)})`);
            bGrad.addColorStop(0.5, `rgba(${blueRed + 36},${Math.min(255, blueMid + 55)},${Math.min(255, blueBright + 18)},${bAlpha.toFixed(3)})`);
            bGrad.addColorStop(1, `rgba(${Math.round(blueRed * 0.6)},${Math.round(blueMid * 0.75)},${Math.round(blueBright * 0.78)},${bAlpha.toFixed(3)})`);
          }
          ctx.fillStyle = bGrad;
          ctx.fill();

          if (isHeroTile && siblingWebVis > 0.04) {
            drawChamberFilaments(ctx, bx, by, barW, barH, blueWeb, [195, 238, 255], [78, 172, 255], siblingWebVis, t);
          }

          // --- Center bar: GREEN / STARLIGHT-CYAN phosphor chamber ---
          const gx = tileCx - barW * 0.5;
          M.roundRectPath(ctx, gx, by, barW, barH, cornerR);
          if (isHeroTile) {
            // HERO CATCHLIGHT SUBPIXEL CHAMBER!
            // Deep cosmic indigo interior when zoomed in (hosting our actual Cosmic Web + Galaxy!),
            // transitioning smoothly to radiant starlight white-cyan as it shrinks into the eye's catchlight pixel!
            const deepRatio = M.smoothstep(1.65, 2.35, logPx);
            const rC = Math.round(M.lerp(240, 5, deepRatio));
            const gC = Math.round(M.lerp(252, 8, deepRatio));
            const bC = Math.round(M.lerp(255, 22, deepRatio));
            ctx.fillStyle = `rgb(${rC},${gC},${bC})`;
            ctx.fill();
          } else {
            const gBright = Math.round(24 + gNorm * 231);
            const gRed = Math.round(gNorm * 68);
            const gBlue = Math.round(gNorm * 145);
            const gAlpha = barAlphaScale * (0.28 + 0.72 * subVis) * (0.22 + 0.78 * gNorm);
            const gGrad = ctx.createLinearGradient(gx, by, gx + barW, by + barH);
            gGrad.addColorStop(0, `rgba(${gRed},${gBright},${gBlue},${gAlpha.toFixed(3)})`);
            gGrad.addColorStop(0.5, `rgba(${Math.min(255, gRed + 45)},${Math.min(255, gBright + 20)},${Math.min(255, gBlue + 48)},${gAlpha.toFixed(3)})`);
            gGrad.addColorStop(1, `rgba(${Math.round(gRed * 0.7)},${Math.round(gBright * 0.75)},${Math.round(gBlue * 0.75)},${gAlpha.toFixed(3)})`);
            ctx.fillStyle = gGrad;
            ctx.fill();

            // Subtle shimmering filaments in bright neighboring pixels when deeply zoomed
            if (siblingWebVis > 0.2 && (rNorm + gNorm + bNorm) > 1.2 && pxSize > 160) {
              drawChamberFilaments(ctx, gx, by, barW, barH, altWeb, [200, 255, 235], [70, 230, 175], siblingWebVis * 0.45, t);
            }
          }

          // Crisp emissive inner bevel rim on all three bars
          if (subVis > 0.2) {
            ctx.lineWidth = Math.max(0.8, pxSize * 0.008);
            ctx.strokeStyle = `rgba(255,140,165,${(0.28 * subVis * (0.3 + 0.7 * rNorm)).toFixed(3)})`;
            M.roundRectPath(ctx, rx, by, barW, barH, cornerR);
            ctx.stroke();

            ctx.strokeStyle = `rgba(140,220,255,${(0.28 * subVis * (0.3 + 0.7 * bNorm)).toFixed(3)})`;
            M.roundRectPath(ctx, bx, by, barW, barH, cornerR);
            ctx.stroke();

            ctx.strokeStyle = isHeroTile
              ? `rgba(175,245,255,${(0.55 * subVis).toFixed(3)})`
              : `rgba(145,255,220,${(0.26 * subVis * (0.3 + 0.7 * gNorm)).toFixed(3)})`;
            M.roundRectPath(ctx, gx, by, barW, barH, cornerR);
            ctx.stroke();
          }

          // Etched metallic TFT thin-film transistor circuit bus lines & micro-vias in the dark silicon matrix
          if (traceVis > 0.02) {
            const busY = tileY + pxSize * 0.055;
            const busY2 = tileY + pxSize * 0.945;
            const busX = tileX + pxSize * 0.04;
            ctx.strokeStyle = `rgba(176,148,96,${(0.38 * traceVis).toFixed(3)})`;
            ctx.lineWidth = Math.max(1.0, pxSize * 0.009);
            ctx.beginPath();
            ctx.moveTo(tileX, busY);
            ctx.lineTo(tileX + pxSize, busY);
            ctx.moveTo(tileX, busY2);
            ctx.lineTo(tileX + pxSize, busY2);
            ctx.moveTo(busX, tileY);
            ctx.lineTo(busX, tileY + pxSize);
            ctx.stroke();

            // Corner TFT transistor node pads
            const padR = Math.max(1.2, pxSize * 0.018);
            ctx.fillStyle = `rgba(220,185,115,${(0.55 * traceVis).toFixed(3)})`;
            ctx.fillRect(busX - padR, busY - padR, padR * 2, padR * 2);
            ctx.fillRect(tileX + pxSize - pxSize * 0.04 - padR, busY2 - padR, padR * 2, padR * 2);

            // Micro data pulse glinting softly along the TFT gate line (periodic!)
            const sigPos = M.pCycle(t, 12, (ix * 0.17 + iy * 0.31) % 1);
            const pulseX = tileX + sigPos * pxSize;
            const pg = ctx.createRadialGradient(pulseX, busY, 0, pulseX, busY, pxSize * 0.06);
            pg.addColorStop(0, `rgba(140,245,255,${(0.65 * traceVis).toFixed(3)})`);
            pg.addColorStop(1, 'rgba(140,245,255,0)');
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.arc(pulseX, busY, pxSize * 0.06, 0, M.TAU);
            ctx.fill();
          }
        }
      }
    }

    ctx.restore();
  }

  // Draw sleek phosphor glass rim & subtle optical specular sheen OVER the center subpixel chamber
  // after our Cosmic Web & Galaxy have been rendered inside it!
  function drawCenterWellOverlay(ctx, w, h, u, t) {
    const well = getCenterWellScreenRect(u, w, h);
    if (!well) return;
    const { x, y, w: bw, h: bh, r, pxSize } = well;
    if (bw > w * 1.15 && bh > h * 1.15) return;
    if (pxSize < 12) return;

    const logPx = Math.log10(pxSize);
    const rimVis = M.smoothstep(1.25, 2.25, logPx);
    const starGlow = 1.0 - M.smoothstep(1.75, 2.45, logPx);

    ctx.save();
    // Emissive starlight glow tying the shrinking Cosmic Web right into the bright catchlight pixel!
    if (starGlow > 0.01) {
      const cx = x + bw * 0.5;
      const cy = y + bh * 0.5;
      const pulse = 0.92 + 0.08 * M.pSin(t, 15, 0);
      const rad = Math.max(bw, bh) * 0.85;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, `rgba(248,254,255,${(0.72 * starGlow * pulse).toFixed(3)})`);
      g.addColorStop(0.42, `rgba(175,240,255,${(0.32 * starGlow * pulse).toFixed(3)})`);
      g.addColorStop(1, 'rgba(120,210,255,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, M.TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    // Crisp metallic-cyan inner phosphor well border framing our universe
    if (rimVis > 0.02) {
      M.roundRectPath(ctx, x, y, bw, bh, r);
      const edgeGrad = ctx.createLinearGradient(x, y, x + bw, y + bh);
      edgeGrad.addColorStop(0, `rgba(180,248,255,${(0.75 * rimVis).toFixed(3)})`);
      edgeGrad.addColorStop(0.5, `rgba(92,190,255,${(0.45 * rimVis).toFixed(3)})`);
      edgeGrad.addColorStop(1, `rgba(210,245,255,${(0.72 * rimVis).toFixed(3)})`);
      ctx.strokeStyle = edgeGrad;
      ctx.lineWidth = Math.max(1.2, pxSize * 0.011);
      ctx.stroke();

      // Subtle curved glass sheen inside top-left corner of the phosphor cavity
      ctx.beginPath();
      ctx.moveTo(x + bw * 0.08, y + bh * 0.14);
      ctx.quadraticCurveTo(x + bw * 0.10, y + bh * 0.04, x + bw * 0.45, y + bh * 0.04);
      ctx.strokeStyle = `rgba(220,252,255,${(0.28 * rimVis).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, pxSize * 0.008);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  OZ.Scenes = OZ.Scenes || {};
  OZ.Scenes.EyeSubpixel = {
    getCenterWellScreenRect,
    drawSubpixelAndEyeBase,
    drawCenterWellOverlay,
  };
})(window);
