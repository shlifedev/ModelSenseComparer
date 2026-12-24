// Master Modular Scale-Ring Compositor (Zero cuts, zero crossfades, zero floating-point jitter!)
// Every parent layer leaves an exact geometric opening for its nested child layer:
//   Cosmic Web (L12) -> clipped inside Center Phosphor Subpixel Well (L13)
//   Subpixel/Eye (L13/L0) -> aligned on exact 10x pixel grid of Pixel Game Monitor (L1)
//   Monitor (L1) -> sits inside Messy Developer Desk & Room (L2)
//   Desk & Room (L2) -> clipped inside Rainy Apartment Window Opening (L3)
//   Window (L3) -> sits in exact (0,0) bay of Apartment Tower (L4)
//   Apartment Tower (L4) -> stands in downtown heart of Rainy Night City (L5)
//   Night City (L5) -> shines through the natural cloud clearing of Storm Clouds (L6)
//   Storm Clouds (L6) -> rests on coastal night metropolis of Planet (L7)
//   Planet (L7) -> orbits Sun in Inner System (L8) -> Outer System (L9) -> Nebula (L10) -> Galaxy (L11) -> Cosmic Web (L12)!
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const M = OZ.Math;

  function renderFrame(ctx, w, h, t) {
    const u = M.timeToLogScale(t);
    const dL0 = M.wrapSigned(OZ.L.eye - u, OZ.U_TOTAL);

    const S_Eye = OZ.Scenes.EyeSubpixel;
    const S_Mon = OZ.Scenes.MonitorDesk;
    const S_Win = OZ.Scenes.WindowCity;
    const S_Cld = OZ.Scenes.CloudsPlanet;
    const S_Cos = OZ.Scenes.Cosmos;

    // Determine whether we are in the Subpixel -> Eye -> Monitor wrap sector
    // Boundary check:
    //   at u = 21.35 (dL0 = +2.65): central phosphor well is > 6x viewport width (no-op clip!)
    //   at u = 1.85  (dL0 = -1.85): central phosphor well is < 0.3px wide (subpixel invisible!)
    // Thus both regimes match pixel-for-pixel at both boundaries with 0.000 discontinuity!
    const inWrapSector = (dL0 > -1.85 && dL0 < 2.65);

    if (inWrapSector) {
      // === SECTOR 1: Subpixel -> Pixel Eye -> Monitor -> Desk -> Window -> Tower ===
      // 1. Outermost nocturnal backdrop for Desk / Window / Tower scales
      ctx.fillStyle = '#070b18';
      ctx.fillRect(0, 0, w, h);

      // 2. Apartment Tower (L4) if already peeking outside window
      S_Win.drawApartmentTower(ctx, w, h, u, t);

      // 3. Rainy Window Exterior Wall (L3) + Clipped Developer Room/Desk (L2) + Monitor (L1) + Eye/Subpixel (L0/L13)
      const winRect = S_Win.getWindowOpeningRect(u, w, h);
      const shouldClipWin = winRect && (winRect.x > 0 || winRect.y > 0 || winRect.x + winRect.w < w || winRect.y + winRect.h < h);

      if (shouldClipWin) {
        S_Win.drawWindowWall(ctx, w, h, u, t);
        ctx.save();
        ctx.beginPath();
        ctx.rect(winRect.x, winRect.y, winRect.w, winRect.h);
        ctx.clip();
      }

      S_Mon.drawDeskRoom(ctx, w, h, u, t);
      S_Mon.drawMonitor(ctx, w, h, u, t);
      S_Eye.drawSubpixelAndEyeBase(ctx, w, h, u, t);

      // 4. Inside the exact Central Starlight Phosphor Well (L13), render our real Cosmic Web -> Galaxy -> Nebula!
      const well = S_Eye.getCenterWellScreenRect(u, w, h);
      if (well && well.w > 0.6 && well.h > 0.6) {
        const wellFullyCovers = (well.x <= -2 && well.y <= -2 && well.x + well.w >= w + 2 && well.y + well.h >= h + 2);
        ctx.save();
        if (!wellFullyCovers) {
          M.roundRectPath(ctx, well.x, well.y, well.w, well.h, well.r);
          ctx.clip();
        }
        // Only draw deep cosmos inside the phosphor well when cosmic layers are visible there!
        if (dL0 > -0.75) {
          S_Cos.drawDeepSpaceBackdrop(ctx, w, h, u, t);
          S_Cos.drawCosmicWeb(ctx, w, h, u, t);
          S_Cos.drawGalaxy(ctx, w, h, u, t);
          S_Cos.drawNebula(ctx, w, h, u, t);
        }
        ctx.restore();

        // Crisp luminous phosphor cavity glass rim & starlight catchlight glow over the well!
        S_Eye.drawCenterWellOverlay(ctx, w, h, u, t);
      }

      if (shouldClipWin) {
        ctx.restore();
        S_Win.drawWindowGlassOverlay(ctx, w, h, u, t);
      }
      S_Win.drawFallingRainOverlay(ctx, w, h, u, t);
    } else {
      // === SECTOR 2: Desk -> Window -> Tower -> City -> Clouds -> Planet -> Star System -> Nebula -> Galaxy -> Cosmic Web ===
      // Draw strictly outermost-to-innermost!
      S_Cos.drawDeepSpaceBackdrop(ctx, w, h, u, t);
      S_Cos.drawCosmicWeb(ctx, w, h, u, t);
      S_Cos.drawGalaxy(ctx, w, h, u, t);
      S_Cos.drawNebula(ctx, w, h, u, t);
      S_Cos.drawOuterSystem(ctx, w, h, u, t);
      S_Cos.drawInnerSystem(ctx, w, h, u, t);
      S_Cld.drawPlanet(ctx, w, h, u, t);
      S_Cld.drawCloudsUnderlay(ctx, w, h, u, t);
      S_Win.drawNightCity(ctx, w, h, u, t);
      S_Win.drawApartmentTower(ctx, w, h, u, t);

      // Developer Room + Monitor clipped strictly inside the Rainy Apartment Window aperture!
      const winRect = S_Win.getWindowOpeningRect(u, w, h);
      if (winRect && winRect.w > 0.7 && winRect.h > 0.7) {
        const winFullyCovers = (winRect.x <= -2 && winRect.y <= -2 && winRect.x + winRect.w >= w + 2 && winRect.y + winRect.h >= h + 2);
        if (!winFullyCovers) {
          S_Win.drawWindowWall(ctx, w, h, u, t);
        }
        ctx.save();
        if (!winFullyCovers) {
          ctx.beginPath();
          ctx.rect(winRect.x, winRect.y, winRect.w, winRect.h);
          ctx.clip();
        }
        S_Mon.drawDeskRoom(ctx, w, h, u, t);
        S_Mon.drawMonitor(ctx, w, h, u, t);
        ctx.restore();

        S_Win.drawWindowGlassOverlay(ctx, w, h, u, t);
      }

      // Overhanging storm clouds (clear natural eye right over (0,0) city!) & atmospheric falling rain
      S_Cld.drawStormClouds(ctx, w, h, u, t);
      S_Win.drawFallingRainOverlay(ctx, w, h, u, t);
    }
  }

  OZ.Renderer = {
    renderFrame,
  };
})(window);
