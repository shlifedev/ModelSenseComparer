// Procedural Neo-Arcade Cyber-Dojo stage renderer with parallax skyline,
// reflective perspective grid floor, floating embers, and Super Freeze dimming + speedlines.

import { VIEW_W, VIEW_H, GROUND_SCREEN_Y, STAGE_W } from '../core/constants.js';

const BUILDINGS = [
  { x: 40, w: 68, h: 155, neon: '#e63946' },
  { x: 122, w: 54, h: 190, neon: '#00b4d8' },
  { x: 192, w: 86, h: 135, neon: '#ffb703' },
  { x: 294, w: 62, h: 210, neon: '#e63946' },
  { x: 376, w: 94, h: 168, neon: '#2ec4b6' },
  { x: 492, w: 58, h: 220, neon: '#00b4d8' },
  { x: 568, w: 84, h: 148, neon: '#e63946' },
  { x: 672, w: 72, h: 195, neon: '#ffb703' },
  { x: 760, w: 90, h: 162, neon: '#2ec4b6' },
  { x: 866, w: 78, h: 185, neon: '#e63946' },
];

export function renderStageBackground(ctx, cam, frame) {
  // Deep dusk cyber-sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#090d1a');
  sky.addColorStop(0.55, '#131c33');
  sky.addColorStop(0.84, '#1e2742');
  sky.addColorStop(1, '#0c101c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Subtle glowing moon / orbital ring in far parallax
  const moonX = VIEW_W * 0.52 - (cam.x - STAGE_W * 0.5) * 0.08;
  const moonY = 82 - cam.y * 0.12;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 82);
  moonGlow.addColorStop(0, 'rgba(255, 224, 178, 0.35)');
  moonGlow.addColorStop(0.45, 'rgba(230, 57, 70, 0.14)');
  moonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 82, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 240, 214, 0.72)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
  ctx.fill();

  // Parallax city silhouette
  ctx.save();
  const paraX = -(cam.x - STAGE_W * 0.5) * 0.35;
  const paraY = -cam.y * 0.25;
  ctx.translate(paraX, paraY);
  for (let i = 0; i < BUILDINGS.length; i++) {
    const b = BUILDINGS[i];
    const bx = b.x - 160;
    const by = GROUND_SCREEN_Y - 12 - b.h;
    ctx.fillStyle = '#0e1528';
    ctx.fillRect(bx, by, b.w, b.h + 12);

    // Subtle neon roof accent
    ctx.fillStyle = b.neon;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(bx + 4, by + 4, b.w - 8, 2);
    ctx.globalAlpha = 0.18;
    // Lit windows pattern
    for (let wy = by + 16; wy < GROUND_SCREEN_Y - 24; wy += 16) {
      for (let wx = bx + 10; wx < bx + b.w - 12; wx += 14) {
        if (((wx + wy + i * 7) & 3) !== 0) {
          ctx.fillStyle = (wx + i) % 5 === 0 ? b.neon : '#7ea8d8';
          ctx.fillRect(wx, wy, 6, 6);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // World-space stage elements (dojo pillars, railing, floor) transformed by camera zoom!
  ctx.save();
  ctx.translate(VIEW_W * 0.5, GROUND_SCREEN_Y);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  // Midground Dojo Torii / Neon Pillars
  const pillarPositions = [110, 320, 480, 640, 850];
  for (let i = 0; i < pillarPositions.length; i++) {
    const px = pillarPositions[i];
    ctx.fillStyle = '#192238';
    ctx.fillRect(px - 8, -165, 16, 165);
    ctx.fillStyle = i === 2 ? '#ffb703' : i < 2 ? '#e63946' : '#00b4d8';
    ctx.globalAlpha = 0.45;
    ctx.fillRect(px - 2, -155, 4, 140);
    ctx.globalAlpha = 1;
  }

  // Horizon guardrail
  ctx.fillStyle = '#24324f';
  ctx.fillRect(0, -34, STAGE_W, 5);
  ctx.fillStyle = 'rgba(100, 223, 223, 0.25)';
  ctx.fillRect(0, -35, STAGE_W, 1.5);

  // Arena Floor (reflective slate deck with clear spacing markers!)
  const floorGrad = ctx.createLinearGradient(0, 0, 0, 90);
  floorGrad.addColorStop(0, '#1e2940');
  floorGrad.addColorStop(0.25, '#141c2f');
  floorGrad.addColorStop(1, '#090d17');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-120, 0, STAGE_W + 240, 110);

  // Glowing floor rim
  ctx.fillStyle = '#3e547a';
  ctx.fillRect(0, 0, STAGE_W, 2);

  // Perspective distance grid lines (makes dash speed & camera pan unmistakably crisp)
  ctx.strokeStyle = 'rgba(125, 170, 230, 0.16)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx <= STAGE_W - 40; gx += 40) {
    const spread = (gx - STAGE_W * 0.5) * 0.35;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx + spread, 88);
    ctx.stroke();
  }
  for (let gy = 14; gy <= 70; gy += 18) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(STAGE_W, gy);
    ctx.stroke();
  }

  // Stage Corner Boundaries
  ctx.fillStyle = 'rgba(230, 57, 70, 0.55)';
  ctx.fillRect(46, -12, 4, 24);
  ctx.fillRect(STAGE_W - 50, -12, 4, 24);

  // Center Dojo Ring Emblem
  ctx.strokeStyle = 'rgba(255, 183, 3, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(STAGE_W * 0.5, 22, 62, 12, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Drifting ambient embers (deterministic from frame)
  ctx.fillStyle = 'rgba(255, 183, 3, 0.45)';
  for (let i = 0; i < 16; i++) {
    const ex = ((i * 73 + frame * (0.4 + (i % 3) * 0.2)) % STAGE_W);
    const ey = -((i * 41 + frame * (0.5 + (i % 4) * 0.15)) % 190) - 8;
    const sz = 1.5 + (i % 2);
    ctx.fillRect(ex, ey, sz, sz);
  }

  ctx.restore();

  // Super Freeze Dimming Scrim + Kinetic Radial Speedlines!
  if (cam.dim > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(4, 6, 16, ${Math.min(0.84, cam.dim)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Subtle radial focus burst lines when deeply dimmed
    if (cam.dim > 0.25) {
      ctx.translate(VIEW_W * 0.5, VIEW_H * 0.48);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(cam.dim - 0.2) * 0.18})`;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + frame * 0.015;
        const r1 = 120 + ((i * 19 + frame * 5) % 60);
        const r2 = 380;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
        ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
