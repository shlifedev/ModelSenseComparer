// Procedural Sprite Atlas generator (1024x1024 Canvas2D, zero external image assets!).
// Generates distinct sci-fi top-down vector sprites for all 6 units (+ turrets), 6 buildings,
// resources, shadows, selection rings, projectiles, and explosion particles.

import {
  U_HARVESTER, U_TROOPER, U_LANCER, U_PYRO, U_RAILWALKER, U_ARTILLERY,
  B_NEXUS, B_PYLON, B_REFINERY, B_BARRACKS, B_FOUNDRY, B_TURRET,
} from '../sim/constants.js';

export const ATLAS_SIZE = 1024;
const CELL = 64;

const TEAM_COLORS = [
  { main: '#2ea8ff', dark: '#10497d', light: '#8ce6ff', core: '#5cf2ff' }, // Team 0 Blue
  { main: '#ff4254', dark: '#7a1220', light: '#ff9ca6', core: '#ffae52' }, // Team 1 Red
];

function uvRect(px, py, pw, ph) {
  return {
    u: px / ATLAS_SIZE,
    v: py / ATLAS_SIZE,
    uw: pw / ATLAS_SIZE,
    vh: ph / ATLAS_SIZE,
    px, py, pw, ph,
  };
}

export function createSpriteAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  const sprites = {
    unit: [[], []],     // [team][uType]
    turret: [[], []],   // [team][uType] (for Railwalker, Artillery)
    building: [[], []], // [team][bType]
    bTurret: [null, null], // Defense turret top
    crystal: null,
    geyser: null,
    shadow: null,
    ring: null,
    glow: null,
    white: null,
    bolt: null,
  };

  // --- Row 0 & Row 1: Units for Team 0 & Team 1 (64x64 each) ---
  for (let team = 0; team < 2; team++) {
    const pal = TEAM_COLORS[team];
    const rowY = team * CELL;

    for (let ut = 0; ut < 6; ut++) {
      const cx = ut * CELL + CELL / 2;
      const cy = rowY + CELL / 2;
      ctx.save();
      ctx.translate(cx, cy);
      drawUnitSprite(ctx, ut, pal);
      ctx.restore();
      sprites.unit[team][ut] = uvRect(ut * CELL, rowY, CELL, CELL);
    }

    // Independent Turrets for Railwalker (col 6), Artillery (col 7), Defense Turret (col 8)
    drawTurretSlot(ctx, 6 * CELL + 32, rowY + 32, 'rail', pal);
    sprites.turret[team][U_RAILWALKER] = uvRect(6 * CELL, rowY, CELL, CELL);

    drawTurretSlot(ctx, 7 * CELL + 32, rowY + 32, 'artillery', pal);
    sprites.turret[team][U_ARTILLERY] = uvRect(7 * CELL, rowY, CELL, CELL);

    drawTurretSlot(ctx, 8 * CELL + 32, rowY + 32, 'defense', pal);
    sprites.bTurret[team] = uvRect(8 * CELL, rowY, CELL, CELL);
  }

  // --- Row 2..5: Buildings (128x128 each! Team 0 at y=128, Team 1 at y=256) ---
  for (let team = 0; team < 2; team++) {
    const pal = TEAM_COLORS[team];
    const rowY = 128 + team * 128;
    for (let bt = 0; bt < 6; bt++) {
      const bx = bt * 128;
      ctx.save();
      ctx.translate(bx + 64, rowY + 64);
      drawBuildingSprite(ctx, bt, pal);
      ctx.restore();
      sprites.building[team][bt] = uvRect(bx, rowY, 128, 128);
    }
  }

  // --- Row y=384: Resources & FX primitives (64x64 each) ---
  // Crystal cluster (0, 384)
  ctx.save();
  ctx.translate(32, 384 + 32);
  drawCrystalSprite(ctx);
  ctx.restore();
  sprites.crystal = uvRect(0, 384, 64, 64);

  // Flux Geyser (64, 384)
  ctx.save();
  ctx.translate(96, 384 + 32);
  drawGeyserSprite(ctx);
  ctx.restore();
  sprites.geyser = uvRect(64, 384, 64, 64);

  // Soft shadow disc (128, 384)
  {
    const g = ctx.createRadialGradient(160, 416, 4, 160, 416, 28);
    g.addColorStop(0, 'rgba(0,0,0,0.52)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(160, 416, 28, 0, Math.PI * 2);
    ctx.fill();
    sprites.shadow = uvRect(128, 384, 64, 64);
  }

  // Crisp selection ring (192, 384)
  {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(224, 416, 26, 0, Math.PI * 2);
    ctx.stroke();
    sprites.ring = uvRect(192, 384, 64, 64);
  }

  // Soft additive glow / explosion particle (256, 384)
  {
    const g = ctx.createRadialGradient(288, 416, 1, 288, 416, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,245,210,0.8)');
    g.addColorStop(0.7, 'rgba(255,160,60,0.3)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(288, 416, 30, 0, Math.PI * 2);
    ctx.fill();
    sprites.glow = uvRect(256, 384, 64, 64);
  }

  // Elongated laser/tracer bolt (320, 384)
  {
    const g = ctx.createLinearGradient(324, 416, 380, 416);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(324, 408, 56, 16, 8);
    ctx.fill();
    sprites.bolt = uvRect(320, 384, 64, 64);
  }

  // Solid white square for crisp HP bars & quads (384, 384)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(388, 388, 56, 56);
  sprites.white = uvRect(390, 390, 52, 52);

  return { canvas, sprites };
}

function drawUnitSprite(ctx, uType, pal) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (uType === U_HARVESTER) {
    // Compact industrial hover-worker with front mining pincers & yellow accent
    ctx.fillStyle = '#2c3642';
    ctx.strokeStyle = '#0e1319';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -13, 28, 26, 7);
    ctx.fill();
    ctx.stroke();

    // Team hull plate
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.roundRect(-12, -9, 20, 18, 5);
    ctx.fill();

    // Industrial yellow hazard stripe
    ctx.fillStyle = '#f5c542';
    ctx.fillRect(-10, -3, 10, 6);

    // Front pincers
    ctx.strokeStyle = '#cfd8e3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -8); ctx.lineTo(20, -5);
    ctx.moveTo(10, 8); ctx.lineTo(20, 5);
    ctx.stroke();

    // Glowing drill core
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(11, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (uType === U_TROOPER) {
    // Agile exo-armor marine with shoulder pads & pulse rifle
    // Twin rifle barrel
    ctx.fillStyle = '#d0dce8';
    ctx.fillRect(4, -5, 19, 3.5);
    ctx.fillStyle = pal.core;
    ctx.fillRect(19, -4.5, 4, 2.5);

    // Armored shoulder pauldrons
    ctx.fillStyle = pal.dark;
    ctx.strokeStyle = '#0d1218';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-2, -10, 8, 0, Math.PI * 2);
    ctx.arc(-2, 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(-1, -9, 5.5, 0, Math.PI * 2);
    ctx.arc(-1, 9, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Helmet & bright visor
    ctx.fillStyle = '#dce6f2';
    ctx.beginPath();
    ctx.arc(1, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(5, 0, 4.2, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();
  } else if (uType === U_LANCER) {
    // Sleek delta-wing fast hover raider with glowing forward energy lance!
    // Thruster glow
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.ellipse(-18, -7, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(-18, 7, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Forward energy blade/lance
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(8, -3.5);
    ctx.lineTo(27, 0);
    ctx.lineTo(8, 3.5);
    ctx.closePath();
    ctx.fill();

    // Swept delta wings
    ctx.fillStyle = pal.dark;
    ctx.strokeStyle = '#0b0f14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-14, -18);
    ctx.lineTo(-9, -6);
    ctx.lineTo(-17, 0);
    ctx.lineTo(-9, 6);
    ctx.lineTo(-14, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner team chassis
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-9, 11);
    ctx.closePath();
    ctx.fill();

    // Cockpit glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(2, 0, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (uType === U_PYRO) {
    // Broad heavy flame-trooper juggernaut with twin orange fuel canisters & dual nozzles!
    // Dual flamethrower barrels
    ctx.fillStyle = '#53606e';
    ctx.fillRect(6, -10, 17, 5);
    ctx.fillRect(6, 5, 17, 5);
    ctx.fillStyle = '#ff9838';
    ctx.fillRect(20, -9.5, 4, 4);
    ctx.fillRect(20, 5.5, 4, 4);

    // Wide armored hull
    ctx.fillStyle = pal.dark;
    ctx.strokeStyle = '#0b0e14';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-17, -17, 30, 34, 9);
    ctx.fill();
    ctx.stroke();

    // Fuel canisters on rear corners
    ctx.fillStyle = '#ff7b29';
    ctx.beginPath();
    ctx.roundRect(-16, -14, 10, 11, 3);
    ctx.roundRect(-16, 3, 10, 11, 3);
    ctx.fill();

    // Team armor chest plate
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.roundRect(-6, -12, 16, 24, 5);
    ctx.fill();

    // Heavy dome helm
    ctx.fillStyle = '#c8d4e0';
    ctx.beginPath();
    ctx.arc(2, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(4, -4, 5, 8);
  } else if (uType === U_RAILWALKER) {
    // Heavy mech legs + base chassis (turret drawn separately!)
    ctx.fillStyle = '#25303c';
    ctx.strokeStyle = '#0a0e14';
    ctx.lineWidth = 2;
    // 4 heavy mechanical legs splayed out
    const legs = [[-16, -17], [10, -17], [-16, 11], [10, 11]];
    for (const [lx, ly] of legs) {
      ctx.beginPath();
      ctx.roundRect(lx, ly, 12, 7, 2);
      ctx.fill();
      ctx.stroke();
    }
    // Octagonal lower chassis
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.roundRect(-16, -14, 32, 28, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.roundRect(-11, -10, 22, 20, 4);
    ctx.fill();
  } else if (uType === U_ARTILLERY) {
    // Wide tracked heavy siege tank hull (turret drawn separately!)
    // Treads
    ctx.fillStyle = '#1e252e';
    ctx.strokeStyle = '#090c10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-24, -22, 48, 10, 3);
    ctx.roundRect(-24, 12, 48, 10, 3);
    ctx.fill();
    ctx.stroke();
    // Tread cleats
    ctx.fillStyle = '#384554';
    for (let x = -20; x <= 18; x += 6) {
      ctx.fillRect(x, -21, 3, 8);
      ctx.fillRect(x, 13, 3, 8);
    }
    // Armored body
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.roundRect(-20, -14, 40, 28, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.roundRect(-15, -10, 30, 20, 3);
    ctx.fill();
    // Rear engine vents
    ctx.fillStyle = '#182028';
    ctx.fillRect(-18, -7, 6, 14);
  }
}

function drawTurretSlot(ctx, cx, cy, kind, pal) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 2;

  if (kind === 'rail') {
    // Twin magnetic railgun barrels with glowing accelerator coils
    ctx.fillStyle = '#48596b';
    ctx.fillRect(2, -7, 24, 4.5);
    ctx.fillRect(2, 2.5, 24, 4.5);
    ctx.fillStyle = pal.core;
    ctx.fillRect(6, -1.5, 19, 3);
    // Turret housing
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.roundRect(-11, -9, 19, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(-2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'artillery') {
    // Massive long siege cannon barrel + muzzle brake
    ctx.fillStyle = '#607285';
    ctx.fillRect(2, -4, 24, 8);
    ctx.strokeRect(2, -4, 24, 8);
    ctx.fillStyle = '#8ea2b8';
    ctx.fillRect(23, -6, 6, 12);
    ctx.strokeRect(23, -6, 6, 12);
    // Heavy turret breech
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.roundRect(-13, -10, 22, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(-4, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'defense') {
    // Twin autocannon defense turret head
    ctx.fillStyle = '#8fa3b8';
    ctx.fillRect(4, -6, 22, 4);
    ctx.fillRect(4, 2, 22, 4);
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBuildingSprite(ctx, bType, pal) {
  ctx.strokeStyle = '#0a0f16';
  ctx.lineWidth = 3;

  if (bType === B_NEXUS) {
    // Octagonal Command Citadel
    ctx.fillStyle = '#24303e';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const r = 56;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner armored wings
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.roundRect(-42, -42, 84, 84, 14);
    ctx.fill();
    ctx.stroke();

    // Team corner armor plates
    ctx.fillStyle = pal.main;
    ctx.fillRect(-38, -38, 22, 22);
    ctx.fillRect(16, -38, 22, 22);
    ctx.fillRect(-38, 16, 22, 22);
    ctx.fillRect(16, 16, 22, 22);

    // Central reactor core
    const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 22);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, pal.core);
    g.addColorStop(1, pal.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (bType === B_PYLON) {
    // Supply Pylon energy spire
    ctx.fillStyle = '#253140';
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing diamond spire
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (bType === B_REFINERY) {
    // Industrial Flux Extractor with emerald gas dome
    ctx.fillStyle = '#243336';
    ctx.beginPath();
    ctx.roundRect(-50, -50, 100, 100, 18);
    ctx.fill();
    ctx.stroke();

    // Extractor pipes
    ctx.fillStyle = pal.main;
    ctx.fillRect(-44, -10, 88, 20);
    ctx.fillRect(-10, -44, 20, 88);

    // Glowing emerald containment dome
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
    g.addColorStop(0, '#b8ffd0');
    g.addColorStop(0.55, '#2ae878');
    g.addColorStop(1, '#0d4f2a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (bType === B_BARRACKS) {
    // Military Barracks with deployment bay & team markings
    ctx.fillStyle = '#293440';
    ctx.beginPath();
    ctx.roundRect(-52, -48, 104, 96, 10);
    ctx.fill();
    ctx.stroke();

    // Roof wing plates
    ctx.fillStyle = pal.dark;
    ctx.fillRect(-44, -40, 36, 80);
    ctx.fillRect(8, -40, 36, 80);

    // Center runway tarmac
    ctx.fillStyle = '#182028';
    ctx.fillRect(-10, -42, 20, 84);
    ctx.fillStyle = pal.core;
    for (let y = -32; y <= 30; y += 14) {
      ctx.fillRect(-4, y, 8, 5);
    }

    // Team chevrons
    ctx.fillStyle = pal.main;
    ctx.fillRect(-38, -28, 24, 18);
    ctx.fillRect(14, -28, 24, 18);
    ctx.fillRect(-38, 10, 24, 18);
    ctx.fillRect(14, 10, 24, 18);
  } else if (bType === B_FOUNDRY) {
    // Heavy Mech Foundry with forge core & gantry bars
    ctx.fillStyle = '#2a2e38';
    ctx.beginPath();
    ctx.roundRect(-52, -52, 104, 104, 8);
    ctx.fill();
    ctx.stroke();

    // Molten forge vents
    ctx.fillStyle = '#ff7b29';
    ctx.fillRect(-40, -38, 24, 24);
    ctx.fillRect(16, 14, 24, 24);

    // Team assembly bay
    ctx.fillStyle = pal.dark;
    ctx.fillRect(-14, -44, 58, 50);
    ctx.strokeRect(-14, -44, 58, 50);
    ctx.fillStyle = pal.main;
    ctx.fillRect(-8, -36, 46, 14);
    ctx.fillRect(-42, 14, 48, 24);

    // Gantry beam
    ctx.fillStyle = '#8c9eb0';
    ctx.fillRect(-50, -6, 100, 12);
    ctx.strokeRect(-50, -6, 100, 12);
  } else if (bType === B_TURRET) {
    // Armored octagonal bunker base (turret top drawn separately!)
    ctx.fillStyle = '#25313e';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const r = 46;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawCrystalSprite(ctx) {
  // Glowing blue-cyan mineral shard cluster
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
  g.addColorStop(0, 'rgba(70,255,245,0.55)');
  g.addColorStop(1, 'rgba(0,180,220,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();

  const shards = [
    { a: -0.4, l: 24, w: 9, c: '#1ad6e8' },
    { a: 0.7, l: 21, w: 8, c: '#3ff2ff' },
    { a: 2.1, l: 22, w: 9, c: '#14b2d4' },
    { a: -2.2, l: 19, w: 8, c: '#5ff9ff' },
    { a: 3.0, l: 16, w: 7, c: '#9cfcff' },
  ];
  for (const s of shards) {
    ctx.save();
    ctx.rotate(s.a);
    ctx.fillStyle = s.c;
    ctx.strokeStyle = '#083a4f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -s.w * 0.5);
    ctx.lineTo(s.l, 0);
    ctx.lineTo(0, s.w * 0.5);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#e0ffff';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawGeyserSprite(ctx) {
  // Crater rim + glowing emerald flux gas
  ctx.fillStyle = '#24302a';
  ctx.strokeStyle = '#0f1612';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
  g.addColorStop(0, '#d8ffdf');
  g.addColorStop(0.45, '#3ef57a');
  g.addColorStop(0.85, '#137a3b');
  g.addColorStop(1, 'rgba(10,60,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
}
