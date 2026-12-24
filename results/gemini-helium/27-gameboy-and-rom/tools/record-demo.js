#!/usr/bin/env node
'use strict';

// Records a genuine full-clear joypad input tape by driving the real game.gb
// through Title -> Stage 1 -> Stage 2 -> Stage 3 -> Boss -> Victory Ending!
// Only reads emulator RAM/OAM to decide which joypad buttons to press (never writes game RAM!).

const fs = require('fs');
const path = require('path');
const GameBoy = require('../emulator/gameboy');

const root = path.resolve(__dirname, '..');
const romBytes = fs.readFileSync(path.join(root, 'roms/game.gb'));
const symText = fs.readFileSync(path.join(root, 'generated/game.sym'), 'utf8');

function loadSymbols(text) {
  const map = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^[0-9A-Fa-f]{2}:([0-9A-Fa-f]{4})\s+(\S+)$/);
    if (m) map[m[2]] = parseInt(m[1], 16);
  }
  return map;
}

const sym = loadSymbols(symText);
const aState = sym.wState;
const aStage = sym.wStage;
const aPlayerX = sym.wPlayerX;
const aPlayerY = sym.wPlayerY;
const aPlayerHP = sym.wPlayerHP;
const aDashCd = sym.wDashCooldown;
const aEnemies = sym.wEnemies;
const aEBullets = sym.wEBullets;
const aBossActive = sym.wBossActive;
const aBossY = sym.wBossY;
const aBossHP = sym.wBossHP;
const aScore = sym.wScore;
const aClearCount = sym.wClearCount;

const gb = new GameBoy();
gb.apu.enabledOutput = false;
gb.loadROM(romBytes);

const rawInputs = [];
let maxFrames = 6500;
let reachedVictory = false;
let stagesVisited = new Set();

for (let f = 0; f < maxFrames; f++) {
  const state = gb.peek(aState);
  const stage = gb.peek(aStage);
  let mask = 0;

  if (state === 0 && f >= 30 && f < 34) {
    // Pause briefly on Title so viewer sees the wavy title screen & ship, then press START
    mask = GameBoy.BTN_START;
  } else if (state === 2) {
    stagesVisited.add(stage + 1);
    const px = gb.peek(aPlayerX);
    const py = gb.peek(aPlayerY);
    const dashCd = gb.peek(aDashCd);

    // Default: rapid fire laser!
    mask |= GameBoy.BTN_A;

    // Choose target Y (prioritize grabbing nearby Energy Pearl, dodging enemy bullets, aligning with enemy/boss!)
    let targetX = 30;
    let targetY = 64;
    let nearestDanger = 999;

    // Check enemy bullets first to dodge cleanly
    let dodging = false;
    for (let i = 0; i < 6; i++) {
      const base = aEBullets + i * 4;
      if (!gb.peek(base)) continue;
      const bx = gb.peek(base + 1);
      const by = gb.peek(base + 2);
      if (bx > px - 4 && bx < px + 56 && Math.abs(by - py) < 15) {
        dodging = true;
        targetY = by > 64 ? by - 26 : by + 26;
        if (dashCd === 0 && bx < px + 26) mask |= GameBoy.BTN_B;
        break;
      }
    }

    if (!dodging) {
      // Boss battle steering: align cleanly with boss core!
      if (gb.peek(aBossActive)) {
        targetY = Math.max(20, Math.min(110, gb.peek(aBossY) + 12));
        targetX = 28;
      } else {
        // Track closest pearl or enemy on screen
        let bestPearlDist = 999;
        let pearlY = -1;
        let bestEnemyDist = 999;
        let enemyY = -1;
        for (let i = 0; i < 6; i++) {
          const base = aEnemies + i * 6;
          const type = gb.peek(base);
          if (!type) continue;
          const ex = gb.peek(base + 1);
          const ey = gb.peek(base + 2);
          if (ex <= px - 2 || ex > 162) continue;
          const dist = ex - px;
          if (type === 5) { // EN_PEARL
            if (dist < bestPearlDist) { bestPearlDist = dist; pearlY = ey; }
          } else {
            if (dist < bestEnemyDist) { bestEnemyDist = dist; enemyY = ey; }
            if (dist < 28 && Math.abs(ey - py) < 16) nearestDanger = dist;
          }
        }
        if (enemyY !== -1 && bestEnemyDist < 120) {
          targetY = enemyY;
        } else if (pearlY !== -1 && bestPearlDist < 130) {
          targetY = pearlY;
        } else {
          targetY = 64 + Math.round(Math.sin(f * 0.05) * 18);
        }
        if (nearestDanger < 26 && dashCd === 0) mask |= GameBoy.BTN_B;
      }
    }

    if (py < targetY - 2) mask |= GameBoy.BTN_DOWN;
    else if (py > targetY + 2) mask |= GameBoy.BTN_UP;
    if (px < targetX - 2) mask |= GameBoy.BTN_RIGHT;
    else if (px > targetX + 2) mask |= GameBoy.BTN_LEFT;
  } else if (state === 4) {
    console.error(`Demo player died at frame ${f} (stage ${stage + 1}, hp=${gb.peek(aPlayerHP)})!`);
    process.exit(1);
  } else if (state === 5) {
    // Stay on Victory screen for 180 frames (~3s) to showcase ending + waves + saved clear count
    if (rawInputs.length > 0 && reachedVictory) {
      if (f - reachedVictory >= 180) {
        rawInputs.push(0);
        break;
      }
    } else {
      reachedVictory = f;
    }
  }

  rawInputs.push(mask);
  gb.setButtons(mask);
  gb.runFrame(false);
}

if (!reachedVictory) {
  console.error(`Demo did not reach Victory within ${maxFrames} frames (last state=${gb.peek(aState)}, stage=${gb.peek(aStage) + 1}, bossHP=${gb.peek(aBossHP)})`);
  process.exit(1);
}

const scoreBcd = [gb.peek(aScore), gb.peek(aScore + 1), gb.peek(aScore + 2)]
  .map((b) => b.toString(16).padStart(2, '0')).join('');
console.log(`Recorded full-clear demo! Victory at frame ${reachedVictory} (${(reachedVictory / 60).toFixed(1)}s), total frames=${rawInputs.length}`);
console.log(`Stages visited: [${Array.from(stagesVisited).join(', ')}], Final score: ${scoreBcd}, Clears saved: ${gb.peek(aClearCount)}`);
console.log(`SRAM dirty: ${gb.cart.ramDirty}, SRAM magic: ${String.fromCharCode(gb.cart.ram[0], gb.cart.ram[1], gb.cart.ram[2], gb.cart.ram[3])}`);

// RLE encode [mask, count, mask, count, ...]
const rle = [];
for (let i = 0; i < rawInputs.length; i++) {
  const m = rawInputs[i];
  if (rle.length >= 2 && rle[rle.length - 2] === m) {
    rle[rle.length - 1]++;
  } else {
    rle.push(m, 1);
  }
}

// Verify exact deterministic playback from fresh GameBoy instance!
const verifyGb = new GameBoy();
verifyGb.apu.enabledOutput = false;
verifyGb.loadROM(romBytes);
let cursor = 0;
let replayVictoryFrame = -1;
for (let i = 0; i < rle.length; i += 2) {
  const mask = rle[i];
  const count = rle[i + 1];
  verifyGb.setButtons(mask);
  for (let c = 0; c < count; c++) {
    verifyGb.runFrame(false);
    cursor++;
    if (replayVictoryFrame === -1 && verifyGb.peek(aState) === 5) {
      replayVictoryFrame = cursor;
    }
  }
}
const replayScore = [verifyGb.peek(aScore), verifyGb.peek(aScore + 1), verifyGb.peek(aScore + 2)]
  .map((b) => b.toString(16).padStart(2, '0')).join('');
console.log(`Replay check: victoryFrame=${replayVictoryFrame}, finalState=${verifyGb.peek(aState)}, score=${replayScore}, clears=${verifyGb.peek(aClearCount)}`);
if (verifyGb.peek(aState) !== 5 || replayScore !== scoreBcd) {
  console.error('Deterministic replay mismatch!');
  process.exit(1);
}

const outPath = path.join(root, 'generated/demo-inputs.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify({
  totalFrames: rawInputs.length,
  victoryFrame: reachedVictory,
  finalScore: scoreBcd,
  stages: Array.from(stagesVisited),
  rle,
}));
console.log(`Saved ${outPath} (${rle.length / 2} RLE spans, ${rawInputs.length} frames).`);
