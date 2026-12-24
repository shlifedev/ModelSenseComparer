(function (root) {
  'use strict';

  // Web Audio bridge using ScriptProcessorNode for reliable file:// execution
  // (AudioWorklet external modules are blocked under opaque file:// origins in Chromium).
  class AudioBridge {
    constructor(gb) {
      this.gb = gb;
      this.ctx = null;
      this.node = null;
      this.gain = null;
      this.muted = false;
      this.volume = 0.55;
      this.started = false;
    }

    unlock() {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.gb.apu.setSampleRate(this.ctx.sampleRate);
        this.gb.apu.clearBuffer();
        this.gain = this.ctx.createGain();
        this.gain.gain.value = this.muted ? 0 : this.volume;

        const bufferSize = 1024;
        this.node = this.ctx.createScriptProcessor(bufferSize, 0, 2);
        this.node.onaudioprocess = (ev) => {
          const outL = ev.outputBuffer.getChannelData(0);
          const outR = ev.outputBuffer.getChannelData(1);
          if (this.muted) {
            outL.fill(0);
            outR.fill(0);
            this.gb.apu.clearBuffer();
            return;
          }
          this.gb.apu.pullSamples(outL, outR);
        };
        this.node.connect(this.gain);
        this.gain.connect(this.ctx.destination);
        this.started = true;
      } catch (e) {
        this.started = false;
      }
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.gain) {
        this.gain.gain.value = this.muted ? 0 : this.volume;
      }
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.gain) {
        this.gain.gain.value = this.muted ? 0 : this.volume;
      }
    }

    destroy() {
      if (this.node) {
        try { this.node.disconnect(); } catch (_) {}
        this.node = null;
      }
      if (this.gain) {
        try { this.gain.disconnect(); } catch (_) {}
        this.gain = null;
      }
      if (this.ctx) {
        try { this.ctx.close(); } catch (_) {}
        this.ctx = null;
      }
      this.started = false;
    }
  }

  root.GB = root.GB || {};
  root.GB.AudioBridge = AudioBridge;
})(window);
