# DMG Lab — NOTES

An original, zero-dependency **Game Boy (DMG) emulator**, **RGBDS-like assembler**, **self-test ROM**, and **WAVE RUNNER** homebrew game ROM — all built together from scratch with no commercial ROMs, no boot ROM, no third-party test ROMs, and no Nintendo logo data (`$0104-$0133` is all `$00`).

## Quick Start

- **Play directly (no server needed):** double-click [`index.html`](index.html) (`file://`).
- **Verification mode:** open `index.html?verify=1` — executes `roms/test.gb` inside the emulator, renders the full results table with hardware rationale, and exposes `window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }`.
- **Full-clear demo mode:** open `index.html?demo=1` — replays the recorded joypad input tape (`generated/demo-inputs.json` embedded in `generated/roms.js`) from Title through Stage 1, Stage 2, Stage 3, the CORE GUARDIAN boss, and the Victory/Ending screen.
- **One-shot rebuild:** run `./build.sh` (or `node build.js`). This assembles `roms/game.gb` and `roms/test.gb`, runs `tools/verify-node.js`, runs `tools/record-demo.js`, and regenerates `generated/roms.js` for offline `file://` loading.

## Architecture

| Path | Role |
| --- | --- |
| `assembler/` | Two-pass RGBDS-like assembler (`opcodes.js`, `expr.js`, `assembler.js`, `cli.js`). Supports global/local labels, constants (`EQU`/`=`/`EQUS`/`RSRESET`/`RB`/`RW`), macros (`\1..\9`, `\#`, `\_NARG`, `\@`, `SHIFT`), `REPT/ENDR`, nested `IF/ELIF/ELSE/ENDC` with `DEF()`, `INCLUDE`/`INCBIN`, `SECTION` across `ROM0`/`ROMX`/`WRAM0`/`SRAM`/`VRAM`/`OAM`/`HRAM` with `BANK[]`, `DB`/`DW`/`DL`/`DS`/`ALIGN`, 2bpp pixel literals (`` `01230123 ``), header & global checksums, `.sym` output, and `file:line: error:` diagnostics. |
| `emulator/` | UMD modules executed directly by both Node.js and the browser (`file://` classic `<script>` tags, no bundler/CORS issues): `cpu.js`, `ppu.js`, `timer.js`, `apu.js`, `cartridge.js`, `disasm.js`, `gameboy.js`. |
| `game/` | **WAVE RUNNER** assembly source: `hw.inc`, `tiles.asm` (Bank 1 — 2bpp pixel art & maps), `data.asm` (Bank 2 — raster tables, wave spawns, 4-channel chiptune music), `ending.asm` (Bank 3 — ending map & strings), `main.asm` (ROM0 engine, HBlank raster driver, Window HUD, MBC1 switching, SRAM save/load). |
| `tests/` | `test.asm` + `hw.inc` (self-written 64 KB MBC1+RAM+Battery verification ROM) and `verify-runner.js` (shared Node/browser runner reading WRAM mailbox `$C800` and live PPU framebuffer pixels). |
| `roms/` | Assembled 64 KB cartridges: `game.gb` (`WAVE RUNNER`, MBC1+RAM+Battery) and `test.gb` (`GBTEST`, MBC1+RAM+Battery). |
| `generated/` | `game.sym`, `test.sym`, `demo-inputs.json` (RLE joypad tape), and `roms.js` (offline base64 bundle loaded by `index.html`). |
| `ui/` | Browser frontend (`audio.js`, `styles.css`, `app.js`): DMG handheld LCD, keyboard/Gamepad/pointer-touch input, palette switcher, Web Audio 4-channel output (`ScriptProcessorNode` for `file://` compatibility), 10s rewind buffer (300 snapshots @ 30 Hz), 3 save-state slots + `.sav` export/reset, live disassembler with breakpoints & single-step, and VRAM tile viewer. |
| `tools/` | `verify-node.js` (headless self-test + checksum + save-state round-trip check) and `record-demo.js` (runs `game.gb` with real joypad input to Victory, RLE-encodes the tape, and verifies exact deterministic replay). |

## Hardware Accuracy

### Implemented accurately
- **Boot skip:** Starts from standard post-boot DMG register values (`A=$01, F=$B0, B=$00, C=$13, D=$00, E=$D8, H=$01, L=$4D, SP=$FFFE, PC=$0100, LCDC=$91, DIV=$ABCC, IF=$E1, BGP=$FC, NR52=$F1`).
- **CPU (SM83):** All 256 base opcodes and 256 `0xCB`-prefixed opcodes; exact `Z/N/H/C` flags with lower 4 bits of `F` hardwired to `0`; `DAA`; `ADD HL, rr` preserving `Z`; `ADD SP, e8` / `LD HL, SP+e8` unsigned low-byte `H/C` flags; unprefixed `RLCA/RRCA/RLA/RRA` clearing `Z` vs CB rotates updating `Z`; `EI` 1-instruction delay and `EI; DI` cancellation; DMG `HALT` bug (including `EI; HALT` pending IRQ pushing `HALT` address); `HALT` wake without `IME`; 5 M-cycle interrupt dispatch including `IE=$FFFF` push re-evaluation quirk; undefined opcodes lock the CPU.
- **M-cycle bus timing:** Each memory read/write ticks peripherals by 4 T-cycles right after the access, placing memory reads and writes at their instruction M-cycle boundaries.
- **Timer:** 16-bit `DIV` counter, falling-edge `TAC` detector (reproducing `DIV`-reset and `TAC`-write glitches), 1 M-cycle (4 T-cycle) `TIMA` overflow delay, cycle-A `TIMA` write cancellation, and cycle-B `TIMA` write-ignore / `TMA` mirror.
- **OAM DMA:** `$FF46` triggers a 1 M-cycle startup delay followed by 160 bytes copied at 1 byte/M-cycle into OAM, blocking non-HRAM/non-IO CPU accesses during active transfer.
- **MBC1 + Battery Save:** ROM0/ROMX bank switching with `0 -> 1` translation, mode 0/1 handling, RAM enable gating (`$0A`), dirty tracking, `localStorage` persistence (best-effort `try/catch` for `file://`), and `.sav` export.
- **PPU:** 160×144, 456 dots/line, 154 lines/frame. Modes 2 (80 dots), 3 (dot-by-dot pixel rendering starting after `12 + (SCX & 7)` lead-in, +6 dot window penalty, live `LCDC`/`SCX`/`SCY`/`BGP`/`OBP0`/`OBP1`/`WX`/`WY` sampling), 0 (HBlank), and 1 (VBlank). Rising-edge `STAT` IRQ line (including STAT blocking and the LY=144 Mode-2 OAM IRQ check). Window `WY` latch per frame and internal `windowLine` counter incrementing only on lines where the window actually renders. OAM scan limited to 10 sprites/scanline, priority resolved by smallest `X` then lowest OAM index, transparent pixel pass-through, `BG-over-OBJ` bit 7, X/Y flip, 8×8 and 8×16 modes. VRAM/OAM CPU bus lock during Mode 3 / Modes 2–3.
- **APU:** 4 DMG channels (CH1 square+sweep, CH2 square, CH3 wave + `$FF30-$FF3F`, CH4 15-bit/7-bit LFSR noise), 512 Hz frame sequencer driven from `DIV` bit 12 falling edge, `NR50`/`NR51`/`NR52` power/mask semantics, DC-blocking high-pass filter, stereo float32 ring buffer.

### Game (`WAVE RUNNER`)
- **Title screen:** HBlank per-scanline `SCX` wavy `WAVE RUNNER` emblem and shimmering ocean reflection waves (keeping `PRESS START` and `HI/STG` rows crisp), hovering ship sprite, loaded SRAM high score & best stage.
- **3 stages + Boss + Ending:**
  1. *EMERALD TIDE* — parallax clouds/islands, HBlank wavy ocean reflection.
  2. *CANYON MIRAGE* — mesas, HBlank desert heat-mirage distortion, Dart-Wasps & shooting Turrets.
  3. *STAR CORRIDOR* — HBlank curved pseudo-3D perspective highway floor + **CORE GUARDIAN** 3×3 multi-sprite boss with pulsing core and Window boss-HP bar.
  4. *Victory Ending* (Bank 3) — mid-screen `BGP` split (`$1B` night sky / `$E4` waves at `LY=72`), final score, persisted clear count.
- **HUD:** Zero-jitter bottom Window HUD at `WY=128, WX=7` (6-digit BCD score, stage, 3 HP hearts, Dash/Boss bar).
- **Audio:** CH2 melody, CH3 wave-table bass, CH4 drum groove, CH1 sweep SFX.

## Verification & Measured Results

All commands were executed directly in this workspace after the final build:

1. **One-shot build (`./out/build.sh`):**
   - `roms/game.gb`: 65,536 bytes, 4 banks, header checksum `$B3` (valid), global checksum valid, `$0104-$0133` all zero.
   - `roms/test.gb`: 65,536 bytes, 4 banks, header checksum `$17` (valid), global checksum `$CC65` (valid), `$0104-$0133` all zero.
   - `generated/roms.js`: 184.4 KB offline bundle.
2. **Self-test ROM (`node tools/verify-node.js` and `file://.../index.html?verify=1` in headless Chrome):**
   - **31 / 31 checks passed** in 14 frames (`window.__verify.done === true`, 0 failures):
     - 12 CPU flag/ALU/DAA/rotate/F-mask/CB checks
     - 5 IRQ & HALT-bug checks (`EI` 1-instruction delay, `EI;DI` cancel, HALT bug repeat, HALT wake without IME, VBlank > Timer priority)
     - 4 Timer checks (4096 Hz rate, `DIV` reset falling-edge glitch, 1 M-cycle overflow delay, cycle-A `TIMA` write cancel)
     - 1 OAM DMA check (160-byte copy intact)
     - 2 MBC1 checks (`0->1` bank quirk & bank 2, SRAM `$0A`/`$00` gating)
     - 7 PPU checks (Mode sequence `2/3/0/1`, `LYC==LY`, Window internal line counter `LY10=1,LY12=0,LY15=2`, Sprite priority `x48=2,x72=3,x96=3`, 10-sprite limit `s10=3,s11=0,s12=0`, BG-over-OBJ `overBG1=1,overBG0=3`, HBlank `SCX` raster `0,3,0,3`).
   - Save-state round-trip determinism check: `true`.
3. **Additional headless emulator & assembler checks:**
   - Exhaustive `DAA` check across all 2,048 `(A, N, H, C)` combinations against reference formula: **0 failures**.
   - `EI; HALT` with pending Timer IRQ: jumped to `$0050`, pushed `$0101` (`HALT` address).
   - `IE=$FFFF` push cancel quirk (`PC=$0200, SP=$0000, IE=$04, IF=$04`): jumped to `$0000`, `IE=$02`.
   - APU activity while running `WAVE RUNNER`: title peak amplitude `0.2297`; during Stage 1 laser SFX `NR52 & $0F = 0b1111` (all 4 channels active).
   - Assembler line-numbered error tests: `undef.asm:3`, `dup.asm:4`, `unclosed_if.asm:2`, `unclosed_macro.asm:1`, `jr_range.asm:2` all reported exact file and line numbers.
   - Assembler feature test (`DEF`, `EQU`, `EQUS`, `MACRO` with `\@`, `REPT` with mutable `=`, `IF/ELIF/ELSE/ENDC`, `DEF()`): emitted exact expected bytes `[16, 17, 18, 19, 0, 170, 34]`.
4. **Demo recording & replay (`tools/record-demo.js`):**
   - Full-clear run visited Stages `[1, 2, 3]`, reached Victory at frame `2818` (`47.0s`), total tape `2999` frames (`50.0s`, 709 RLE spans), final score `008900`, `wClearCount = 1`, SRAM magic `"WVRN"`, `ramDirty = true`.
   - Fresh replay check reproduced `victoryFrame = 2818, finalState = 5, score = 008900, clears = 1`.
5. **Browser `file://` verification (headless Google Chrome via CDP, no server):**
   - `file://.../out/index.html?verify=1`: `reqs=13, external=0, exceptions=0, consoleErrs=0`, `window.__verify = { done: true, total: 31, passed: 31, fails: [] }`.
   - `file://.../out/index.html`: `reqs=13, external=0, exceptions=0, consoleErrs=0`; ran cleanly into Title Screen (`RUN · F52`), inspected Title Screen and VRAM Tile Viewer tab visually via screenshots.
   - `file://.../out/index.html?demo=1`: `reqs=13, external=0, exceptions=0, consoleErrs=0`; `DEMO PLAYBACK` active (`Demo 3.5s / 50.0s`), inspected Stage 1 gameplay visually via screenshot.
   - Stage 2 (`frame 1101`), Stage 3 Boss (`frame 2381`), and Victory (`frame 2861`) frames rendered from the demo replay and inspected visually as PNGs.

## Known Limitations / Not Verified

- **Not tested against third-party test ROMs** (Blargg, Mooneye, dmg-acid2) per project constraints. Sub-instruction T-cycle phase nuances inside a single M-cycle (e.g., exact T2/T3 bus conflict bytes during OAM DMA, OAM corruption bug, exact `STAT` Mode-0/Mode-3 pixel-FIFO variable sprite fetch penalties, mid-scanline `WX=0` quirk, Wave RAM corrupt-on-retrigger quirk, and full zombie-mode envelope behavior) are not modeled.
- **Physical Gamepad hardware and real mobile touchscreens** were not tested in this environment (Gamepad API polling and multi-touch pointer event handlers are implemented and wired, but only verified in desktop headless Chrome).
- **Audio listening:** Web Audio `ScriptProcessorNode` output was not subjectively listened to in headless Chrome; PCM generation and all 4 active channels were verified numerically in Node (`maxAmp=0.2297`, `NR52=0b1111`).
- **Full 50-second real-time `?demo=1` wait in Chrome** was only sampled to `3.5s` in headless Chrome; full-clear completion (`frame 2818`, Victory screen, SRAM `"WVRN"`) was verified deterministically in Node via `record-demo.js`.
- **Rewind scrubber, Save/Load slots, breakpoints, and single-step UI buttons** were implemented and save-state round-trip was verified in Node (`true`), but interactive clicking of every button was not automated in Chrome.
- **MBC1 upper ROM banks (`>32`) and multi-bank SRAM** are implemented in `cartridge.js`, while `test.gb` and `game.gb` only exercise 4 ROM banks (`64 KB`) and 8 KB SRAM (bank 0).
- **Nintendo logo bytes (`$0104-$0133`)** are intentionally zeroed, so real DMG hardware boot ROM would reject the cartridges without a logo patch.
- **Assembler** does not implement a separate linker/object format (`.o`); multi-file programs use `INCLUDE`, and `romBanks` defaults to power-of-two sizing covering the highest used `ROMX` bank.
