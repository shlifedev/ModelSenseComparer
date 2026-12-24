(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.GB = root.GB || {};
    root.GB.APU = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CPU_CLOCK = 4194304;
  const DUTY_TABLE = [
    [0, 0, 0, 0, 0, 0, 0, 1], // 12.5%
    [1, 0, 0, 0, 0, 0, 0, 1], // 25%
    [1, 0, 0, 0, 0, 1, 1, 1], // 50%
    [0, 1, 1, 1, 1, 1, 1, 0], // 75%
  ];
  const NOISE_DIVISORS = [8, 16, 32, 48, 64, 80, 96, 112];
  const WAVE_SHIFT = [4, 0, 1, 2]; // 0%, 100%, 50%, 25%

  // DMG read OR masks for $FF10-$FF26
  const READ_MASK = [
    0x80, 0x3F, 0x00, 0xFF, 0xBF, // NR10-NR14
    0xFF, 0x3F, 0x00, 0xFF, 0xBF, // (FF15), NR21-NR24
    0x7F, 0xFF, 0x9F, 0xFF, 0xBF, // NR30-NR34
    0xFF, 0xFF, 0x00, 0x00, 0xBF, // (FF1F), NR41-NR44
    0x00, 0x00, 0x70,             // NR50, NR51, NR52
  ];

  class APU {
    constructor(sampleRate = 44100) {
      this.sampleRate = sampleRate;
      this.enabledOutput = true;
      this.ringSize = 16384; // stereo pairs
      this.ringL = new Float32Array(this.ringSize);
      this.ringR = new Float32Array(this.ringSize);
      this.writePos = 0;
      this.readPos = 0;
      this.sampleAccum = 0;
      this.hpPrevInL = 0;
      this.hpPrevOutL = 0;
      this.hpPrevInR = 0;
      this.hpPrevOutR = 0;

      this.regs = new Uint8Array(0x30);
      this.waveRam = new Uint8Array(16);
      this.reset();
    }

    reset() {
      this.regs.fill(0);
      this.waveRam.fill(0);
      this.powerOn = true;
      this.frameSeqStep = 0;

      // Post-boot DMG sound register defaults (idx = addr - $FF10)
      this.regs[0x10 - 0x10] = 0x80; // NR10
      this.regs[0x11 - 0x10] = 0xBF; // NR11
      this.regs[0x12 - 0x10] = 0xF3; // NR12
      this.regs[0x14 - 0x10] = 0xBF; // NR14
      this.regs[0x16 - 0x10] = 0x3F; // NR21
      this.regs[0x19 - 0x10] = 0xBF; // NR24
      this.regs[0x1A - 0x10] = 0x7F; // NR30
      this.regs[0x1B - 0x10] = 0xFF; // NR31
      this.regs[0x1C - 0x10] = 0x9F; // NR32
      this.regs[0x1E - 0x10] = 0xBF; // NR34
      this.regs[0x20 - 0x10] = 0xFF; // NR41
      this.regs[0x23 - 0x10] = 0xBF; // NR44
      this.regs[0x24 - 0x10] = 0x77; // NR50
      this.regs[0x25 - 0x10] = 0xF3; // NR51
      this.regs[0x26 - 0x10] = 0xF1; // NR52

      this.ch1 = this._newSquare(true);
      this.ch2 = this._newSquare(false);
      this.ch3 = {
        enabled: false, dac: false, length: 0, lengthEnabled: false,
        timer: 0, pos: 0, sampleBuf: 0,
      };
      this.ch4 = {
        enabled: false, dac: false, length: 0, lengthEnabled: false,
        timer: 0, lfsr: 0x7FFF, vol: 0, envTimer: 0, envPeriod: 0, envDir: 0,
      };
      this.sampleAccum = 0;
      this.readPos = this.writePos;
    }

    _newSquare(hasSweep) {
      return {
        hasSweep,
        enabled: false, dac: false,
        duty: 0, dutyPos: 0,
        length: 0, lengthEnabled: false,
        timer: 0,
        vol: 0, envTimer: 0, envPeriod: 0, envDir: 0,
        sweepTimer: 0, sweepPeriod: 0, sweepShift: 0, sweepNeg: false,
        sweepEnabled: false, sweepNegUsed: false, shadowFreq: 0,
      };
    }

    setSampleRate(rate) {
      this.sampleRate = rate > 0 ? rate : 44100;
    }

    clearBuffer() {
      this.readPos = this.writePos;
    }

    // Called from Timer when DIV bit 12 falls (512 Hz)
    clockFrameSequencer() {
      if (!this.powerOn) return;
      const step = this.frameSeqStep;
      if ((step & 1) === 0) {
        this._clockLength(this.ch1);
        this._clockLength(this.ch2);
        this._clockLength(this.ch3);
        this._clockLength(this.ch4);
      }
      if (step === 2 || step === 6) {
        this._clockSweep();
      }
      if (step === 7) {
        this._clockEnvelope(this.ch1);
        this._clockEnvelope(this.ch2);
        this._clockEnvelope(this.ch4);
      }
      this.frameSeqStep = (step + 1) & 7;
    }

    _clockLength(ch) {
      if (ch.lengthEnabled && ch.length > 0) {
        ch.length--;
        if (ch.length === 0) ch.enabled = false;
      }
    }

    _clockEnvelope(ch) {
      if (ch.envPeriod === 0) return;
      if (ch.envTimer > 0) ch.envTimer--;
      if (ch.envTimer === 0) {
        ch.envTimer = ch.envPeriod;
        if (ch.envDir === 1 && ch.vol < 15) ch.vol++;
        else if (ch.envDir === 0 && ch.vol > 0) ch.vol--;
      }
    }

    _calcSweepFreq() {
      const ch = this.ch1;
      let delta = ch.shadowFreq >> ch.sweepShift;
      if (ch.sweepNeg) {
        ch.sweepNegUsed = true;
        delta = -delta;
      }
      const next = ch.shadowFreq + delta;
      if (next > 2047) ch.enabled = false;
      return next;
    }

    _clockSweep() {
      const ch = this.ch1;
      if (ch.sweepTimer > 0) ch.sweepTimer--;
      if (ch.sweepTimer === 0) {
        ch.sweepTimer = ch.sweepPeriod > 0 ? ch.sweepPeriod : 8;
        if (ch.sweepEnabled && ch.sweepPeriod > 0) {
          const next = this._calcSweepFreq();
          if (next <= 2047 && ch.sweepShift > 0) {
            ch.shadowFreq = next;
            this.regs[0x03] = next & 0xFF;
            this.regs[0x04] = (this.regs[0x04] & 0xF8) | ((next >> 8) & 0x07);
            this._calcSweepFreq();
          }
        }
      }
    }

    _squarePeriod(idxLo, idxHi) {
      const freq = this.regs[idxLo] | ((this.regs[idxHi] & 0x07) << 8);
      return (2048 - freq) * 4;
    }

    _wavePeriod() {
      const freq = this.regs[0x0D] | ((this.regs[0x0E] & 0x07) << 8);
      return (2048 - freq) * 2;
    }

    _noisePeriod() {
      const nr43 = this.regs[0x12];
      const shift = (nr43 >> 4) & 0x0F;
      const div = NOISE_DIVISORS[nr43 & 0x07];
      return div << shift;
    }

    tick(tCycles) {
      if (!this.powerOn) {
        if (this.enabledOutput) {
          this.sampleAccum += tCycles * this.sampleRate;
          while (this.sampleAccum >= CPU_CLOCK) {
            this.sampleAccum -= CPU_CLOCK;
            this._pushSample(0, 0);
          }
        }
        return;
      }

      // Advance oscillators
      this._stepSquare(this.ch1, tCycles, 0x03, 0x04);
      this._stepSquare(this.ch2, tCycles, 0x08, 0x09);
      this._stepWave(tCycles);
      this._stepNoise(tCycles);

      if (!this.enabledOutput) return;

      this.sampleAccum += tCycles * this.sampleRate;
      while (this.sampleAccum >= CPU_CLOCK) {
        this.sampleAccum -= CPU_CLOCK;
        const [l, r] = this._mix();
        this._pushSample(l, r);
      }
    }

    _stepSquare(ch, t, loIdx, hiIdx) {
      if (!ch.enabled) return;
      ch.timer -= t;
      let guard = 0;
      while (ch.timer <= 0 && guard < 16) {
        const period = Math.max(4, this._squarePeriod(loIdx, hiIdx));
        ch.timer += period;
        ch.dutyPos = (ch.dutyPos + 1) & 7;
        guard++;
      }
      if (ch.timer < 0) ch.timer = this._squarePeriod(loIdx, hiIdx);
    }

    _stepWave(t) {
      const ch = this.ch3;
      if (!ch.enabled) return;
      ch.timer -= t;
      let guard = 0;
      while (ch.timer <= 0 && guard < 16) {
        const period = Math.max(2, this._wavePeriod());
        ch.timer += period;
        ch.pos = (ch.pos + 1) & 31;
        const byte = this.waveRam[ch.pos >> 1];
        ch.sampleBuf = (ch.pos & 1) === 0 ? (byte >> 4) : (byte & 0x0F);
        guard++;
      }
      if (ch.timer < 0) ch.timer = this._wavePeriod();
    }

    _stepNoise(t) {
      const ch = this.ch4;
      if (!ch.enabled) return;
      const nr43 = this.regs[0x12];
      const shift = (nr43 >> 4) & 0x0F;
      if (shift >= 14) return;
      const shortMode = (nr43 & 0x08) !== 0;
      ch.timer -= t;
      let guard = 0;
      while (ch.timer <= 0 && guard < 16) {
        const period = Math.max(8, this._noisePeriod());
        ch.timer += period;
        const xorBit = (ch.lfsr ^ (ch.lfsr >> 1)) & 1;
        ch.lfsr = (ch.lfsr >> 1) | (xorBit << 14);
        if (shortMode) {
          ch.lfsr = (ch.lfsr & ~(1 << 6)) | (xorBit << 6);
        }
        guard++;
      }
      if (ch.timer < 0) ch.timer = this._noisePeriod();
    }

    _mix() {
      const s1 = (this.ch1.enabled && this.ch1.dac)
        ? ((DUTY_TABLE[this.ch1.duty][this.ch1.dutyPos] ? this.ch1.vol : -this.ch1.vol) / 15)
        : 0;
      const s2 = (this.ch2.enabled && this.ch2.dac)
        ? ((DUTY_TABLE[this.ch2.duty][this.ch2.dutyPos] ? this.ch2.vol : -this.ch2.vol) / 15)
        : 0;
      let s3 = 0;
      if (this.ch3.enabled && this.ch3.dac) {
        const code = (this.regs[0x0C] >> 5) & 0x03;
        if (code !== 0) {
          const val = this.ch3.sampleBuf >> WAVE_SHIFT[code];
          s3 = (val / 7.5) - 1.0;
        }
      }
      const s4 = (this.ch4.enabled && this.ch4.dac)
        ? (((this.ch4.lfsr & 1) === 0 ? this.ch4.vol : -this.ch4.vol) / 15)
        : 0;

      const nr51 = this.regs[0x15];
      let left = 0;
      let right = 0;
      if (nr51 & 0x10) left += s1;
      if (nr51 & 0x20) left += s2;
      if (nr51 & 0x40) left += s3;
      if (nr51 & 0x80) left += s4;
      if (nr51 & 0x01) right += s1;
      if (nr51 & 0x02) right += s2;
      if (nr51 & 0x04) right += s3;
      if (nr51 & 0x08) right += s4;

      const nr50 = this.regs[0x14];
      const volL = ((nr50 >> 4) & 0x07) + 1;
      const volR = (nr50 & 0x07) + 1;
      left = (left * 0.25) * (volL / 8);
      right = (right * 0.25) * (volR / 8);

      // Gentle DC-blocking high-pass filter (like DMG output capacitor)
      const hpL = left - this.hpPrevInL + 0.995 * this.hpPrevOutL;
      this.hpPrevInL = left;
      this.hpPrevOutL = hpL;
      const hpR = right - this.hpPrevInR + 0.995 * this.hpPrevOutR;
      this.hpPrevInR = right;
      this.hpPrevOutR = hpR;

      return [hpL, hpR];
    }

    _pushSample(l, r) {
      const next = (this.writePos + 1) & (this.ringSize - 1);
      if (next === this.readPos) {
        // Drop oldest sample on overflow
        this.readPos = (this.readPos + 1) & (this.ringSize - 1);
      }
      this.ringL[this.writePos] = l;
      this.ringR[this.writePos] = r;
      this.writePos = next;
    }

    pullSamples(outL, outR) {
      const len = outL.length;
      let lastL = 0;
      let lastR = 0;
      for (let i = 0; i < len; i++) {
        if (this.readPos !== this.writePos) {
          lastL = this.ringL[this.readPos];
          lastR = this.ringR[this.readPos];
          this.readPos = (this.readPos + 1) & (this.ringSize - 1);
        }
        outL[i] = lastL;
        outR[i] = lastR;
      }
    }

    read(addr) {
      if (addr >= 0xFF30 && addr <= 0xFF3F) {
        return this.waveRam[addr - 0xFF30];
      }
      if (addr === 0xFF26) {
        let status = this.powerOn ? 0x80 : 0x00;
        if (this.ch1.enabled) status |= 0x01;
        if (this.ch2.enabled) status |= 0x02;
        if (this.ch3.enabled) status |= 0x04;
        if (this.ch4.enabled) status |= 0x08;
        return status | 0x70;
      }
      if (addr >= 0xFF10 && addr <= 0xFF25) {
        const idx = addr - 0xFF10;
        return this.regs[idx] | READ_MASK[idx];
      }
      return 0xFF;
    }

    write(addr, val) {
      val &= 0xFF;
      if (addr >= 0xFF30 && addr <= 0xFF3F) {
        this.waveRam[addr - 0xFF30] = val;
        return;
      }
      if (addr === 0xFF26) {
        const nextOn = (val & 0x80) !== 0;
        if (this.powerOn && !nextOn) {
          // Powering off clears registers $FF10-$FF25 (length preserved on DMG)
          for (let i = 0; i <= 0x15; i++) this.regs[i] = 0;
          this.ch1.enabled = this.ch1.dac = false;
          this.ch2.enabled = this.ch2.dac = false;
          this.ch3.enabled = this.ch3.dac = false;
          this.ch4.enabled = this.ch4.dac = false;
        } else if (!this.powerOn && nextOn) {
          this.frameSeqStep = 0;
        }
        this.powerOn = nextOn;
        return;
      }
      if (!this.powerOn) {
        // On DMG, length counters can still be written while APU is off
        if (addr === 0xFF11) this.ch1.length = 64 - (val & 0x3F);
        else if (addr === 0xFF16) this.ch2.length = 64 - (val & 0x3F);
        else if (addr === 0xFF1B) this.ch3.length = 256 - val;
        else if (addr === 0xFF20) this.ch4.length = 64 - (val & 0x3F);
        return;
      }

      const idx = addr - 0xFF10;
      if (idx < 0 || idx > 0x15) return;
      this.regs[idx] = val;

      switch (addr) {
        // CH1
        case 0xFF10: {
          const newNeg = (val & 0x08) !== 0;
          if (this.ch1.sweepNegUsed && !newNeg) this.ch1.enabled = false;
          this.ch1.sweepPeriod = (val >> 4) & 0x07;
          this.ch1.sweepNeg = newNeg;
          this.ch1.sweepShift = val & 0x07;
          break;
        }
        case 0xFF11:
          this.ch1.duty = (val >> 6) & 0x03;
          this.ch1.length = 64 - (val & 0x3F);
          break;
        case 0xFF12:
          this.ch1.dac = (val & 0xF8) !== 0;
          if (!this.ch1.dac) this.ch1.enabled = false;
          break;
        case 0xFF14:
          this.ch1.lengthEnabled = (val & 0x40) !== 0;
          if (val & 0x80) this._triggerSquare(this.ch1, 0x02, 0x03, 0x04);
          break;
        // CH2
        case 0xFF16:
          this.ch2.duty = (val >> 6) & 0x03;
          this.ch2.length = 64 - (val & 0x3F);
          break;
        case 0xFF17:
          this.ch2.dac = (val & 0xF8) !== 0;
          if (!this.ch2.dac) this.ch2.enabled = false;
          break;
        case 0xFF19:
          this.ch2.lengthEnabled = (val & 0x40) !== 0;
          if (val & 0x80) this._triggerSquare(this.ch2, 0x07, 0x08, 0x09);
          break;
        // CH3
        case 0xFF1A:
          this.ch3.dac = (val & 0x80) !== 0;
          if (!this.ch3.dac) this.ch3.enabled = false;
          break;
        case 0xFF1B:
          this.ch3.length = 256 - val;
          break;
        case 0xFF1E:
          this.ch3.lengthEnabled = (val & 0x40) !== 0;
          if (val & 0x80) {
            if (this.ch3.length === 0) this.ch3.length = 256;
            this.ch3.timer = this._wavePeriod();
            this.ch3.pos = 0;
            this.ch3.enabled = this.ch3.dac;
          }
          break;
        // CH4
        case 0xFF20:
          this.ch4.length = 64 - (val & 0x3F);
          break;
        case 0xFF21:
          this.ch4.dac = (val & 0xF8) !== 0;
          if (!this.ch4.dac) this.ch4.enabled = false;
          break;
        case 0xFF23:
          this.ch4.lengthEnabled = (val & 0x40) !== 0;
          if (val & 0x80) {
            if (this.ch4.length === 0) this.ch4.length = 64;
            const env = this.regs[0x11];
            this.ch4.vol = (env >> 4) & 0x0F;
            this.ch4.envDir = (env >> 3) & 1;
            this.ch4.envPeriod = env & 0x07;
            this.ch4.envTimer = this.ch4.envPeriod;
            this.ch4.lfsr = 0x7FFF;
            this.ch4.timer = this._noisePeriod();
            this.ch4.enabled = this.ch4.dac;
          }
          break;
      }
    }

    _triggerSquare(ch, envIdx, loIdx, hiIdx) {
      if (ch.length === 0) ch.length = 64;
      ch.timer = this._squarePeriod(loIdx, hiIdx);
      const env = this.regs[envIdx];
      ch.vol = (env >> 4) & 0x0F;
      ch.envDir = (env >> 3) & 1;
      ch.envPeriod = env & 0x07;
      ch.envTimer = ch.envPeriod;
      ch.enabled = ch.dac;

      if (ch.hasSweep) {
        const nr10 = this.regs[0x00];
        ch.shadowFreq = this.regs[loIdx] | ((this.regs[hiIdx] & 0x07) << 8);
        ch.sweepPeriod = (nr10 >> 4) & 0x07;
        ch.sweepNeg = (nr10 & 0x08) !== 0;
        ch.sweepShift = nr10 & 0x07;
        ch.sweepTimer = ch.sweepPeriod > 0 ? ch.sweepPeriod : 8;
        ch.sweepEnabled = ch.sweepPeriod > 0 || ch.sweepShift > 0;
        ch.sweepNegUsed = false;
        if (ch.sweepShift > 0) this._calcSweepFreq();
      }
    }

    saveState() {
      return {
        powerOn: this.powerOn ? 1 : 0,
        frameSeqStep: this.frameSeqStep,
        regs: new Uint8Array(this.regs),
        waveRam: new Uint8Array(this.waveRam),
        ch1: Object.assign({}, this.ch1),
        ch2: Object.assign({}, this.ch2),
        ch3: Object.assign({}, this.ch3),
        ch4: Object.assign({}, this.ch4),
      };
    }

    loadState(s) {
      this.powerOn = !!s.powerOn;
      this.frameSeqStep = s.frameSeqStep;
      this.regs.set(s.regs);
      this.waveRam.set(s.waveRam);
      Object.assign(this.ch1, s.ch1);
      Object.assign(this.ch2, s.ch2);
      Object.assign(this.ch3, s.ch3);
      Object.assign(this.ch4, s.ch4);
    }
  }

  return APU;
});
