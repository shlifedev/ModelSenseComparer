(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.GB = root.GB || {};
    root.GB.verifyRunner = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CHECK_META = {
    1:  { name: 'CPU: ADD8 half-carry ($0F+$01)',        basis: 'SM83 bit-3 carry sets H=1; result=$10, Z=0 N=0 H=1 C=0 -> F=$20.' },
    2:  { name: 'CPU: SUB8 half-borrow ($10-$01)',       basis: 'Low nibble 0 < 1 triggers half-borrow H=1; N=1, F=$60.' },
    3:  { name: 'CPU: ADD HL, BC preserves Z, sets H',   basis: 'SM83 16-bit ADD preserves Z, clears N, sets H on bit-11 carry ($0FFF+$0001).' },
    4:  { name: 'CPU: ADD SP, +8 unsigned byte flags',   basis: 'SM83 computes H/C on low byte as unsigned: $F8+$08 overflows bits 3 and 7 (F=$30).' },
    5:  { name: 'CPU: ADD SP, -1 ($FF) no carry',        basis: 'Low byte $00+$FF=$FF has no bit-3 or bit-7 carry, so Z=N=H=C=0 (F=$00).' },
    6:  { name: 'CPU: DAA after BCD add ($19+$28)',      basis: 'Raw $41 has H=1 so DAA adds $06 -> $47, F=$00.' },
    7:  { name: 'CPU: DAA after BCD add carry ($99+$01)',basis: 'Raw $9A > $99 so DAA adds $66 -> $00 with Z=1, C=1, H=0 (F=$90).' },
    8:  { name: 'CPU: DAA after BCD sub ($41-$08)',      basis: 'Raw $39 has N=1, H=1 so DAA subtracts $06 -> $33, F=$40.' },
    9:  { name: 'CPU: RLA clears Z vs CB RL updates Z',  basis: 'Unprefixed rotate-A always clears Z ($00); CB-prefixed RL A sets Z=1 ($80).' },
    10: { name: 'CPU: F lower 4 bits hardwired to 0',    basis: 'POP AF masks bits 0..3 to 0 on SM83 hardware ($12FF -> $12F0).' },
    11: { name: 'CPU: INC [HL] preserves C, sets Z/H',   basis: 'INC ($FF->$00) preserves prior C=1 and sets Z=1, H=1 (F=$B0).' },
    12: { name: 'CPU: CB SWAP + BIT 7 non-destructive',  basis: 'SWAP $3C->$C3; BIT 7 tests bit 7 (=1 -> Z=0), sets H=1, N=0 (F=$20).' },
    13: { name: 'IRQ: EI delayed by 1 instruction',      basis: 'EI enables IME after the following instruction, so ISR sees B=$42 and C=$00.' },
    14: { name: 'IRQ: EI then DI cancels enable',        basis: 'DI runs inside EI delay slot, clearing pending enable; IF.2 stays latched.' },
    15: { name: 'CPU: HALT bug repeats next opcode',     basis: 'With IME=0 and IE&IF!=0, PC fails to increment after HALT so INC B runs twice.' },
    16: { name: 'CPU: HALT wakes without IME',           basis: 'Pending enabled IRQ exits HALT even when IME=0 without dispatching ISR.' },
    17: { name: 'IRQ: Hardware priority VBlank > Timer', basis: 'When IF.0 and IF.2 are both set, vector $0040 (bit 0) runs before $0050 (bit 2).' },
    18: { name: 'Timer: 4096 Hz rate (2048T = 2 ticks)', basis: '4,194,304 Hz / 4,096 Hz = 1,024 T-cycles per TIMA increment.' },
    19: { name: 'Timer: DIV write falling-edge glitch',  basis: 'Resetting DIV while selected bit 3 is 1 causes a 1->0 edge incrementing TIMA.' },
    20: { name: 'Timer: TIMA 1 M-cycle overflow delay',  basis: 'TIMA reads $00 on overflow cycle, then reloads TMA ($5A) 4 T-cycles later.' },
    21: { name: 'Timer: Write cancels pending reload',   basis: 'Writing TIMA ($77) during cycle A aborts TMA reload and Timer IRQ (IF.2=0).' },
    22: { name: 'DMA: OAM DMA copies 160 bytes intact',  basis: 'Writing $FF46 transfers $C400-$C49F to $FE00-$FE9F in 160 M-cycles.' },
    23: { name: 'MBC1: ROM bank 0->1 quirk and bank 2',  basis: 'Writing 0 to $2000 maps bank 1 ($B1); writing 2 maps bank 2 ($B2).' },
    24: { name: 'MBC1: SRAM enable gating ($0A vs $00)', basis: 'External RAM ignores writes unless ($0000 & $0F) == $0A.' },
    25: { name: 'PPU: STAT mode sequence 2/3/0/1 seen',  basis: 'Visible lines cycle Mode 2 -> 3 -> 0; VBlank (LY>=144) enters Mode 1.' },
    26: { name: 'PPU: LYC==LY coincidence flag (STAT.2)',basis: 'STAT bit 2 reads 1 when LY==42 and clears to 0 when LY==43.' },
  };

  const h4 = (v) => '$' + (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
  const h2 = (v) => '$' + (v & 0xFF).toString(16).toUpperCase().padStart(2, '0');

  function runVerification(gb, maxFrames = 60) {
    const start = gb.frameCount;
    let doneSig = false;

    for (let f = 0; f < maxFrames; f++) {
      gb.runFrame(false);
      if (
        gb.peek(0xC800) === 71 && // 'G'
        gb.peek(0xC801) === 66 && // 'B'
        gb.peek(0xC802) === 79 && // 'O'
        gb.peek(0xC803) === 75    // 'K'
      ) {
        doneSig = true;
        break;
      }
    }

    const checks = [];
    const count = gb.peek(0xC804);
    for (let i = 0; i < count; i++) {
      const base = 0xC808 + i * 6;
      const id = gb.peek(base);
      const measLo = gb.peek(base + 2);
      const measHi = gb.peek(base + 3);
      const expLo = gb.peek(base + 4);
      const expHi = gb.peek(base + 5);
      const pass = (measLo === expLo) && (measHi === expHi);
      const meta = CHECK_META[id] || { name: `ROM Check #${id}`, basis: 'Defined in tests/test.asm.' };
      checks.push({
        name: meta.name,
        pass,
        measured: `${h2(measLo)}:${h2(measHi)}`,
        expected: `${h2(expLo)}:${h2(expHi)}`,
        basis: meta.basis,
      });
    }

    if (!doneSig) {
      checks.push({
        name: 'ROM: Test suite completion signature',
        pass: false,
        measured: 'TIMEOUT',
        expected: 'GBOK',
        basis: 'tests/test.asm writes "GBOK" to $C800 after completing all ROM checks and rendering 2 frames.',
      });
    }

    // PPU framebuffer pixel checks measured directly from the rendered DMG screen of test.gb!
    const fb = gb.ppu.frameBuffer;
    const px = (x, y) => fb[y * 160 + x];

    // 27. Window internal line counter:
    //   LY=10 renders tile row 0 (color 1). LY=11..14 Window OFF. LY=15 must render tile row 1 (color 2), NOT row 5 (color 3).
    const w10 = px(4, 10);
    const w12 = px(4, 12);
    const w15 = px(4, 15);
    checks.push({
      name: 'PPU: Window internal line counter pauses when hidden',
      pass: w10 === 1 && w12 === 0 && w15 === 2,
      measured: `LY10=${w10},LY12=${w12},LY15=${w15}`,
      expected: 'LY10=1,LY12=0,LY15=2',
      basis: 'DMG window line counter increments only on scanlines where Window is displayed (not while LCDC.5=0).',
    });

    // 28. Sprite priority:
    //   OAM#0 (X=56, color 1) vs OAM#1 (X=54, color 2) at x=48 -> color 2 (smaller X wins).
    //   OAM#2 (X=80, color 3) vs OAM#3 (X=80, color 1) at x=72 -> color 3 (lower OAM index wins).
    //   OAM#4 (X=104, color 0 at px 0) vs OAM#5 (X=104, color 3) at x=96 -> color 3 (transparent pass-through).
    const spX = px(48, 42);
    const spIdx = px(72, 42);
    const spTrans = px(96, 40);
    checks.push({
      name: 'PPU: Sprite priority (X coord, OAM index, transparency)',
      pass: spX === 2 && spIdx === 3 && spTrans === 3,
      measured: `x48=${spX},x72=${spIdx},x96=${spTrans}`,
      expected: 'x48=2,x72=3,x96=3',
      basis: 'On DMG, opaque OBJ pixels resolve by smallest X first, then lowest OAM index; color 0 is transparent.',
    });

    // 29. 10 sprites per scanline limit:
    //   12 sprites placed on LY=60 at screen x=0,8,...,88 (OAM#6..#17, color 3).
    //   Sprite #10 (x=72) renders (3), sprites #11/#12 (x=80, x=88) are dropped (0).
    const lim10 = px(72, 62);
    const lim11 = px(80, 62);
    const lim12 = px(88, 62);
    checks.push({
      name: 'PPU: 10 sprites per scanline limit',
      pass: lim10 === 3 && lim11 === 0 && lim12 === 0,
      measured: `s10=${lim10},s11=${lim11},s12=${lim12}`,
      expected: 's10=3,s11=0,s12=0',
      basis: 'DMG OAM scan latches at most 10 sprites per scanline; 11th and 12th sprites are ignored.',
    });

    // 30. BG-over-OBJ priority bit (OAM attr bit 7):
    //   Sprite at x=20..27 (color 3, attr=$80). BG x=16..23 is color 1, BG x=24..31 is color 0.
    const behind = px(20, 100);
    const inFront = px(26, 100);
    checks.push({
      name: 'PPU: BG-over-OBJ priority (attr bit 7)',
      pass: behind === 1 && inFront === 3,
      measured: `overBG1=${behind},overBG0=${inFront}`,
      expected: 'overBG1=1,overBG0=3',
      basis: 'With OBJ attr bit 7 set, sprite draws behind BG colors 1..3 and only appears over BG color 0.',
    });

    // 31. Mid-scanline HBlank SCX raster scroll:
    //   BG rows LY=80..95 alternate Tile 0 (color 0) and Tile 12 (color 3); HBlank toggles SCX 0/8 per line.
    const r80 = px(2, 80);
    const r81 = px(2, 81);
    const r82 = px(2, 82);
    const r83 = px(2, 83);
    checks.push({
      name: 'PPU: Per-scanline HBlank SCX raster scroll',
      pass: r80 === 0 && r81 === 3 && r82 === 0 && r83 === 3,
      measured: `${r80},${r81},${r82},${r83}`,
      expected: '0,3,0,3',
      basis: 'Changing SCX in HBlank STAT interrupt shifts the immediately following scanline by 8px.',
    });

    return {
      done: true,
      framesRun: gb.frameCount - start,
      checks: checks.map((c) => ({
        name: c.name,
        pass: c.pass,
        measured: c.measured,
        expected: c.expected,
        basis: c.basis,
      })),
    };
  }

  return { runVerification, CHECK_META };
});
