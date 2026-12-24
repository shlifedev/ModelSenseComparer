(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.GB = root.GB || {};
    root.GB.PPU = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SCREEN_W = 160;
  const SCREEN_H = 144;
  const DOTS_PER_LINE = 456;
  const TOTAL_LINES = 154;

  class PPU {
    constructor(requestInterrupt) {
      this.requestInterrupt = requestInterrupt;
      this.vram = new Uint8Array(0x2000); // $8000-$9FFF
      this.oam = new Uint8Array(0xA0);    // $FE00-$FE9F
      this.frameBuffer = new Uint8Array(SCREEN_W * SCREEN_H); // DMG shades 0..3
      this.lineSprites = []; // up to 10 objects sorted by (x, oamIdx)
      this.frameReady = false;
      this.reset();
    }

    reset() {
      this.vram.fill(0);
      this.oam.fill(0);
      this.frameBuffer.fill(0);

      // Post-boot DMG PPU registers
      this.lcdc = 0x91;
      this.stat = 0x85; // bit 7 always 1; lower 3 bits computed dynamically
      this.scy = 0x00;
      this.scx = 0x00;
      this.ly = 0x00;
      this.lyc = 0x00;
      this.bgp = 0xFC;
      this.obp0 = 0xFF;
      this.obp1 = 0xFF;
      this.wy = 0x00;
      this.wx = 0x00;

      this.dot = 0;
      this.mode = 2;
      this.mode3Lead = 12;       // initial fetcher/discard lead-in before pixel 0
      this.mode3WinPenalty = 0;  // +6 dots when window activates
      this.pixelX = 0;
      this.windowLine = 0;
      this.wyTriggered = false;
      this.windowActiveOnLine = false;
      this.windowUsedThisLine = false;
      this.lineSprites = [];
      this.statIrqLine = false;
      this.lcdJustEnabled = false;
      this.frameReady = false;
      this._updateCoincidenceAndStat(false);
    }

    _lcdOn() {
      return (this.lcdc & 0x80) !== 0;
    }

    _updateCoincidenceAndStat(vblankOamQuirk) {
      if (!this._lcdOn()) {
        this.stat = (this.stat & 0xF8) | 0x80;
        this.statIrqLine = false;
        return;
      }
      const match = this.ly === this.lyc;
      this.stat = (this.stat & 0xF8) | 0x80 | (match ? 0x04 : 0x00) | (this.mode & 0x03);
      const nextLine =
        (((this.stat & 0x40) !== 0) && match) ||
        (((this.stat & 0x20) !== 0) && (this.mode === 2 || vblankOamQuirk)) ||
        (((this.stat & 0x10) !== 0) && this.mode === 1) ||
        (((this.stat & 0x08) !== 0) && this.mode === 0);
      if (nextLine && !this.statIrqLine) {
        this.requestInterrupt(0x02); // LCD STAT (bit 1)
      }
      this.statIrqLine = nextLine;
    }

    _scanOAM() {
      this.lineSprites.length = 0;
      const tall = (this.lcdc & 0x04) !== 0;
      const height = tall ? 16 : 8;
      const ly = this.ly;
      for (let i = 0; i < 40; i++) {
        const base = i * 4;
        const y = this.oam[base] - 16;
        if (ly >= y && ly < y + height) {
          this.lineSprites.push({
            y,
            x: this.oam[base + 1],
            tile: this.oam[base + 2],
            flags: this.oam[base + 3],
            oamIdx: i,
          });
          if (this.lineSprites.length === 10) break; // DMG 10 sprites per scanline limit
        }
      }
      // Sort by smallest X, then lowest OAM index for priority resolution
      this.lineSprites.sort((a, b) => (a.x !== b.x ? a.x - b.x : a.oamIdx - b.oamIdx));
    }

    _renderPixel(x) {
      const ly = this.ly;
      const lcdc = this.lcdc;
      const bgEnabled = (lcdc & 0x01) !== 0;
      const winEnabled = bgEnabled && (lcdc & 0x20) !== 0;
      const objEnabled = (lcdc & 0x02) !== 0;

      // Window trigger check (per pixel using live WX)
      if (!this.windowActiveOnLine && winEnabled && this.wyTriggered && this.wx <= 166) {
        if (x + 7 >= this.wx) {
          this.windowActiveOnLine = true;
          this.windowUsedThisLine = true;
          this.mode3WinPenalty = 6;
        }
      }

      let bgColorIdx = 0;
      let bgShade = 0;

      if (this.windowActiveOnLine && winEnabled && this.wx <= 166) {
        const winX = x + 7 - this.wx;
        const winY = this.windowLine;
        const mapBase = (lcdc & 0x40) ? 0x1C00 : 0x1800;
        const tileCol = (winX >> 3) & 31;
        const tileRow = (winY >> 3) & 31;
        const tileNum = this.vram[mapBase + tileRow * 32 + tileCol];
        const tileAddr = (lcdc & 0x10)
          ? (tileNum << 4)
          : (0x1000 + ((tileNum << 24 >> 24) << 4));
        const row = winY & 7;
        const lo = this.vram[tileAddr + row * 2];
        const hi = this.vram[tileAddr + row * 2 + 1];
        const bit = 7 - (winX & 7);
        bgColorIdx = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        bgShade = (this.bgp >> (bgColorIdx * 2)) & 0x03;
      } else if (bgEnabled) {
        const bgX = (x + this.scx) & 0xFF;
        const bgY = (ly + this.scy) & 0xFF;
        const mapBase = (lcdc & 0x08) ? 0x1C00 : 0x1800;
        const tileCol = bgX >> 3;
        const tileRow = bgY >> 3;
        const tileNum = this.vram[mapBase + tileRow * 32 + tileCol];
        const tileAddr = (lcdc & 0x10)
          ? (tileNum << 4)
          : (0x1000 + ((tileNum << 24 >> 24) << 4));
        const row = bgY & 7;
        const lo = this.vram[tileAddr + row * 2];
        const hi = this.vram[tileAddr + row * 2 + 1];
        const bit = 7 - (bgX & 7);
        bgColorIdx = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        bgShade = (this.bgp >> (bgColorIdx * 2)) & 0x03;
      } else {
        // DMG: LCDC.0 == 0 blanks BG/Window to white (shade 0)
        bgColorIdx = 0;
        bgShade = 0;
      }

      let finalShade = bgShade;

      if (objEnabled && this.lineSprites.length > 0) {
        const tall = (lcdc & 0x04) !== 0;
        const height = tall ? 16 : 8;
        const sprites = this.lineSprites;
        for (let i = 0; i < sprites.length; i++) {
          const s = sprites[i];
          const sx = s.x - 8;
          if (x < sx || x >= sx + 8) continue;
          let row = ly - s.y;
          if (row < 0 || row >= height) continue;
          let col = x - sx;
          if (s.flags & 0x20) col = 7 - col;         // X flip
          if (s.flags & 0x40) row = height - 1 - row; // Y flip
          const tileIdx = tall ? (s.tile & 0xFE) : s.tile;
          const tileAddr = (tileIdx << 4) + row * 2;
          const lo = this.vram[tileAddr];
          const hi = this.vram[tileAddr + 1];
          const bit = 7 - col;
          const colorIdx = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
          if (colorIdx === 0) continue; // transparent pixel lets lower-priority sprite show through
          // Check BG-over-OBJ priority bit (attr bit 7)
          if ((s.flags & 0x80) !== 0 && bgColorIdx !== 0) {
            finalShade = bgShade;
          } else {
            const pal = (s.flags & 0x10) ? this.obp1 : this.obp0;
            finalShade = (pal >> (colorIdx * 2)) & 0x03;
          }
          break; // highest-priority opaque sprite wins
        }
      }

      this.frameBuffer[ly * SCREEN_W + x] = finalShade;
    }

    tick(tCycles) {
      if (!this._lcdOn()) return;

      let remaining = tCycles;
      while (remaining > 0) {
        // Mode 1 (VBlank): scanlines 144..153
        if (this.mode === 1) {
          const leftInLine = DOTS_PER_LINE - this.dot;
          const step = remaining < leftInLine ? remaining : leftInLine;
          this.dot += step;
          remaining -= step;
          if (this.dot >= DOTS_PER_LINE) {
            this.dot = 0;
            this.ly++;
            if (this.ly >= TOTAL_LINES) {
              this.ly = 0;
              this.windowLine = 0;
              this.wyTriggered = false;
              this.mode = 2;
              if ((this.lcdc & 0x20) !== 0 && this.ly === this.wy) this.wyTriggered = true;
              this._scanOAM();
              this._updateCoincidenceAndStat(false);
            } else {
              this._updateCoincidenceAndStat(false);
            }
          }
          continue;
        }

        // Mode 2 (OAM Scan): dots 0..79
        if (this.mode === 2) {
          const leftInMode2 = 80 - this.dot;
          const step = remaining < leftInMode2 ? remaining : leftInMode2;
          this.dot += step;
          remaining -= step;
          if (this.dot >= 80) {
            this.mode = 3;
            this.pixelX = 0;
            this.mode3Lead = 12 + (this.scx & 7);
            this.mode3WinPenalty = 0;
            this.windowActiveOnLine = false;
            this.windowUsedThisLine = false;
            if ((this.lcdc & 0x20) !== 0 && this.ly === this.wy) {
              this.wyTriggered = true;
            }
            this._scanOAM();
            this._updateCoincidenceAndStat(false);
          }
          continue;
        }

        // Mode 3 (Pixel Transfer): dot-by-dot live register reads
        if (this.mode === 3) {
          if (this.mode3Lead > 0) {
            const step = remaining < this.mode3Lead ? remaining : this.mode3Lead;
            this.mode3Lead -= step;
            this.dot += step;
            remaining -= step;
            continue;
          }
          if (this.mode3WinPenalty > 0) {
            const step = remaining < this.mode3WinPenalty ? remaining : this.mode3WinPenalty;
            this.mode3WinPenalty -= step;
            this.dot += step;
            remaining -= step;
            continue;
          }
          // Render 1 pixel per dot so mid-scanline SCX/SCY/BGP/OBP/LCDC writes apply at the exact pixel
          this._renderPixel(this.pixelX);
          this.pixelX++;
          this.dot++;
          remaining--;
          if (this.pixelX >= SCREEN_W) {
            if (this.windowUsedThisLine) this.windowLine++;
            this.mode = 0;
            this._updateCoincidenceAndStat(false);
          }
          continue;
        }

        // Mode 0 (HBlank): remainder of 456 dots
        const leftInLine = DOTS_PER_LINE - this.dot;
        const step = remaining < leftInLine ? remaining : leftInLine;
        this.dot += step;
        remaining -= step;
        if (this.dot >= DOTS_PER_LINE) {
          this.dot = 0;
          this.ly++;
          if (this.ly === SCREEN_H) {
            this.mode = 1;
            this.frameReady = true;
            this.requestInterrupt(0x01); // VBlank interrupt (bit 0)
            // Authentic DMG quirk: OAM STAT interrupt (bit 5) also checks at LY=144 entry
            this._updateCoincidenceAndStat(true);
          } else {
            this.mode = 2;
            if ((this.lcdc & 0x20) !== 0 && this.ly === this.wy) this.wyTriggered = true;
            this._updateCoincidenceAndStat(false);
          }
        }
      }
    }

    // VRAM/OAM CPU bus lock helpers (bypassed by OAM DMA)
    canReadVRAM() {
      return !this._lcdOn() || this.mode !== 3;
    }

    canWriteVRAM() {
      return !this._lcdOn() || this.mode !== 3;
    }

    canReadOAM() {
      return !this._lcdOn() || (this.mode !== 2 && this.mode !== 3);
    }

    canWriteOAM() {
      return !this._lcdOn() || (this.mode !== 2 && this.mode !== 3);
    }

    readReg(addr) {
      switch (addr) {
        case 0xFF40: return this.lcdc;
        case 0xFF41: return this.stat | 0x80;
        case 0xFF42: return this.scy;
        case 0xFF43: return this.scx;
        case 0xFF44: return this._lcdOn() ? this.ly : 0;
        case 0xFF45: return this.lyc;
        case 0xFF47: return this.bgp;
        case 0xFF48: return this.obp0;
        case 0xFF49: return this.obp1;
        case 0xFF4A: return this.wy;
        case 0xFF4B: return this.wx;
        default: return 0xFF;
      }
    }

    writeReg(addr, val) {
      val &= 0xFF;
      switch (addr) {
        case 0xFF40: {
          const wasOn = this._lcdOn();
          this.lcdc = val;
          const isOn = this._lcdOn();
          if (wasOn && !isOn) {
            // LCD turned off: reset counters and clear screen to white
            this.ly = 0;
            this.dot = 0;
            this.mode = 0;
            this.pixelX = 0;
            this.windowLine = 0;
            this.wyTriggered = false;
            this.windowActiveOnLine = false;
            this.windowUsedThisLine = false;
            this.statIrqLine = false;
            this.stat = (this.stat & 0xF8) | 0x80;
            this.frameBuffer.fill(0);
          } else if (!wasOn && isOn) {
            this.ly = 0;
            this.dot = 0;
            this.mode = 2;
            this.windowLine = 0;
            this.wyTriggered = ((this.lcdc & 0x20) !== 0 && this.ly === this.wy);
            this._scanOAM();
            this._updateCoincidenceAndStat(false);
          }
          break;
        }
        case 0xFF41:
          this.stat = (this.stat & 0x07) | (val & 0x78) | 0x80;
          this._updateCoincidenceAndStat(false);
          break;
        case 0xFF42: this.scy = val; break;
        case 0xFF43: this.scx = val; break;
        case 0xFF44: break; // LY is read-only
        case 0xFF45:
          this.lyc = val;
          this._updateCoincidenceAndStat(false);
          break;
        case 0xFF47: this.bgp = val; break;
        case 0xFF48: this.obp0 = val; break;
        case 0xFF49: this.obp1 = val; break;
        case 0xFF4A: this.wy = val; break;
        case 0xFF4B: this.wx = val; break;
      }
    }

    saveState() {
      return {
        vram: new Uint8Array(this.vram),
        oam: new Uint8Array(this.oam),
        frameBuffer: new Uint8Array(this.frameBuffer),
        lcdc: this.lcdc, stat: this.stat, scy: this.scy, scx: this.scx,
        ly: this.ly, lyc: this.lyc, bgp: this.bgp, obp0: this.obp0, obp1: this.obp1,
        wy: this.wy, wx: this.wx,
        dot: this.dot, mode: this.mode, mode3Lead: this.mode3Lead,
        mode3WinPenalty: this.mode3WinPenalty, pixelX: this.pixelX,
        windowLine: this.windowLine, wyTriggered: this.wyTriggered ? 1 : 0,
        windowActiveOnLine: this.windowActiveOnLine ? 1 : 0,
        windowUsedThisLine: this.windowUsedThisLine ? 1 : 0,
        statIrqLine: this.statIrqLine ? 1 : 0,
      };
    }

    loadState(s) {
      this.vram.set(s.vram);
      this.oam.set(s.oam);
      this.frameBuffer.set(s.frameBuffer);
      this.lcdc = s.lcdc; this.stat = s.stat; this.scy = s.scy; this.scx = s.scx;
      this.ly = s.ly; this.lyc = s.lyc; this.bgp = s.bgp; this.obp0 = s.obp0; this.obp1 = s.obp1;
      this.wy = s.wy; this.wx = s.wx;
      this.dot = s.dot; this.mode = s.mode; this.mode3Lead = s.mode3Lead;
      this.mode3WinPenalty = s.mode3WinPenalty; this.pixelX = s.pixelX;
      this.windowLine = s.windowLine; this.wyTriggered = !!s.wyTriggered;
      this.windowActiveOnLine = !!s.windowActiveOnLine;
      this.windowUsedThisLine = !!s.windowUsedThisLine;
      this.statIrqLine = !!s.statIrqLine;
      if (this.mode === 3 || this.mode === 2) this._scanOAM();
    }
  }

  return PPU;
});
