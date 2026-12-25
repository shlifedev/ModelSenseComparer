// 소리 출력. AudioWorklet을 먼저 쓰고, 안 되는 환경에서는 ScriptProcessor로 돌아간다
(function (root) {
  'use strict';
  const UI = root.UI;
  const WORKLET = `registerProcessor('dmg', class extends AudioWorkletProcessor {
    constructor() { super(); this.q = []; this.at = 0; this.n = 0; this.l = 0; this.r = 0; this.k = 0;
      this.port.onmessage = (e) => { if (e.data === 'flush') { this.q = []; this.n = 0; this.at = 0; } else { this.q.push(e.data); this.n += e.data[0].length; } }; }
    process(_, [o]) {
      const L = o[0], R = o[1] || o[0];
      for (let i = 0; i < L.length; i++) {
        const b = this.q[0];
        if (b) { this.l = b[0][this.at]; this.r = b[1][this.at]; this.n--; if (++this.at >= b[0].length) { this.q.shift(); this.at = 0; } }
        else { this.l *= 0.995; this.r *= 0.995; }
        L[i] = this.l; R[i] = this.r;
      }
      if (++this.k % 8 === 0) this.port.postMessage(this.n);
      return true;
    } });`;

  UI.Sound = class {
    constructor() { this.ctx = null; this.rate = 0; this.fill = 0; this.sent = 0; this.volume = 0.6; this.kind = '꺼짐'; }
    // 브라우저 정책 때문에 사용자의 첫 입력에서 부른다
    async start() {
      if (this.ctx) { if (this.ctx.state === 'suspended') await this.ctx.resume(); return; }
      const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
      const ctx = (this.ctx = new AC({ latencyHint: 'interactive' }));
      this.gain = ctx.createGain(); this.gain.gain.value = this.volume; this.gain.connect(ctx.destination);
      try {
        // file://에서는 blob: 모듈이 막히고 data: 모듈은 읽힌다
        await ctx.audioWorklet.addModule('data:text/javascript,' + encodeURIComponent(WORKLET));
        const n = new AudioWorkletNode(ctx, 'dmg', { numberOfInputs: 0, outputChannelCount: [2] });
        n.port.onmessage = (e) => { this.fill = e.data; };
        n.connect(this.gain); this.node = n; this.kind = 'AudioWorklet';
        this.send = (l, r) => { this.fill += l.length; n.port.postMessage([l, r], [l.buffer, r.buffer]); };
        this.flush = () => n.port.postMessage('flush');
      } catch {
        const n = ctx.createScriptProcessor(1024, 0, 2); let q = [], at = 0;
        n.onaudioprocess = (e) => {
          const L = e.outputBuffer.getChannelData(0), R = e.outputBuffer.getChannelData(1);
          for (let i = 0; i < L.length; i++) { const b = q[0]; if (!b) { L[i] = R[i] = 0; continue; } L[i] = b[0][at]; R[i] = b[1][at]; this.fill--; if (++at >= b[0].length) { q.shift(); at = 0; } }
        };
        n.connect(this.gain); this.node = n; this.kind = 'ScriptProcessor';
        this.send = (l, r) => { this.fill += l.length; q.push([l, r]); };
        this.flush = () => { q = []; at = 0; this.fill = 0; };
      }
      this.rate = ctx.sampleRate;
      if (ctx.state === 'suspended') await ctx.resume();
    }
    setVolume(v) { this.volume = v; if (this.gain) this.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
    // 한 프레임치 샘플을 넘긴다. 버퍼가 목표(약 50ms)에서 벗어난 만큼 샘플레이트를 아주 조금 바꿔 맞춘다
    pump(apu, speed) {
      if (!this.rate) { apu.bufN = 0; return; }
      const want = this.rate / speed;
      if (!apu.rate) apu.setRate(want);
      const target = this.rate * 0.05, err = Math.max(-1, Math.min(1, (target - this.fill) / target));
      apu.rate = want * (1 + err * 0.005);
      if (apu.bufN && this.send && this.fill < this.rate * 0.2) this.send(apu.bufL.slice(0, apu.bufN), apu.bufR.slice(0, apu.bufN));
      apu.bufN = 0;
    }
  };
})(globalThis);
