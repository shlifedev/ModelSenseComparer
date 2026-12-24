#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const GameBoy = require('../emulator/gameboy');
const { runVerification } = require('../tests/verify-runner');

const romPath = path.resolve(__dirname, '../roms/test.gb');
const romBytes = fs.readFileSync(romPath);

const gb = new GameBoy();
gb.loadROM(romBytes);
const result = runVerification(gb, 60);

let passCount = 0;
for (const c of result.checks) {
  if (c.pass) passCount++;
  const tag = c.pass ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${c.name} | measured=${c.measured} | expected=${c.expected}`);
}
console.log(`\nSummary: ${passCount}/${result.checks.length} checks passed in ${result.framesRun} frame(s).`);

// Also test header checksum validity (and confirm Nintendo logo bytes $0104-$0133 are all zero)
const logoZero = romBytes.slice(0x0104, 0x0134).every((b) => b === 0);
console.log(`Header checksum valid: ${gb.cart.verifyHeaderChecksum()}, Logo zeroed: ${logoZero}`);

// Also verify saveState / loadState determinism!
const snap = gb.saveState();
const frameBefore = gb.frameCount;
const fbBefore = Buffer.from(gb.ppu.frameBuffer);
gb.runFrame(false);
gb.loadState(snap);
const stateOk = gb.frameCount === frameBefore && Buffer.compare(fbBefore, gb.ppu.frameBuffer) === 0;
console.log(`SaveState round-trip OK: ${stateOk}`);

if (passCount !== result.checks.length || !gb.cart.verifyHeaderChecksum() || !logoZero || !stateOk) {
  process.exit(1);
}
