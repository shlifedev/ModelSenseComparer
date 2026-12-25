// 소리: 전부 합성. 각 층의 크기는 λ(배율)의 함수라서 스크롤로 되감아도 화면과 맞는다.
const bump = (l, a, b, c, d) => sstep(a, b, l) * (1 - sstep(c, d, l));
const wrapG = f => l => f(l) + f(l - LOOP_DEC); // 21자릿수 바깥의 모니터 소리가 미리 들려온다
const MIX = {
  hum: wrapG(l => (1 - sstep(-1.2, .3, l)) * sstep(-4.6, -2.4, l) * .050),
  chip: wrapG(l => (1 - sstep(-.6, .75, l)) * sstep(-3.6, -1.9, l) * .17 + bump(l, -.6, 0, .6, 1.3) * .010),
  fan: l => bump(l, -.7, .1, .35, .8) * .17,
  tick: l => bump(l, -.3, .1, .5, .9) * .10,
  rain: l => bump(l, -.4, .5, 2.3, 3.5) * lerp(.05, .135, sstep(.35, .62, l)),
  city: l => bump(l, .7, 2.0, 3.1, 4.3) * .42,
  wind: l => bump(l, 2.9, 3.9, 5.0, 6.4) * .55,
  radio: l => bump(l, 5.2, 6.6, 7.8, 9.0) * .045,
  sun: l => bump(l, 7.2, 8.6, 9.6, 11.2) * .20,
  pad: l => bump(l, 4.4, 6.6, 15.6, 18.2) * .20,
  shim: l => bump(l, 11.5, 14.6, 17.2, 18.9) * .13
};
class Sound {
  constructor(ctx) {
    this.ctx = ctx; const c = ctx, sr = c.sampleRate, out = this.out = c.createGain(), comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; out.gain.value = .0001; out.connect(comp).connect(c.destination);
    const mk = brown => { const n = sr * 5 | 0, b = c.createBuffer(2, n, sr), r = RNG(brown ? 2 : 1); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const x = r() * 2 - 1; d[i] = brown ? (y = (y + .02 * x) / 1.02) * 3.2 : x; } const f = sr * .3 | 0; for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * Math.sqrt(1 - k) + d[i] * Math.sqrt(k); } b.fadeStart = f; } return b; };
    const W = mk(false), B = mk(true); this.g = {}; for (const k in MIX) { const g = this.g[k] = c.createGain(); g.gain.value = 0; g.connect(out); }
    const src = (b, rate = 1) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = b.fadeStart / sr; s.loopEnd = b.length / sr; s.playbackRate.value = rate; s.start(); return s; }, flt = (t, f, q = .7) => { const x = c.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; }, gain = v => { const x = c.createGain(); x.gain.value = v; return x; }, osc = (t, f, d = 0) => { const o = c.createOscillator(); o.type = t; o.frequency.value = f; o.detune.value = d; o.start(); return o; };
    const lfo = (f, a, p) => { osc('sine', f).connect(gain(a)).connect(p); };
    osc('sine', 120).connect(this.g.hum); osc('sine', 240).connect(gain(.35)).connect(this.g.hum); osc('triangle', 60).connect(gain(.6)).connect(this.g.hum); osc('sine', 7840).connect(gain(.018)).connect(this.g.hum);
    this.chipLP = flt('lowpass', 6000); this.chipLP.connect(this.g.chip);
    src(B).connect(flt('bandpass', 210, .8)).connect(this.g.fan); osc('sine', 97).connect(gain(.10)).connect(this.g.fan);
    this.rainLP = flt('lowpass', 900); src(W).connect(flt('highpass', 350)).connect(this.rainLP).connect(this.g.rain); src(B, 1.3).connect(gain(.35)).connect(this.g.rain);
    src(B, .7).connect(flt('lowpass', 420)).connect(this.g.city); const cb = flt('bandpass', 700, 1.2); src(W, .5).connect(cb).connect(gain(.10)).connect(this.g.city); lfo(.13, 200, cb.frequency);
    const wf = flt('bandpass', 420, 1.6); src(W, .8).connect(wf).connect(gain(.8)).connect(this.g.wind); lfo(.11, 190, wf.frequency); lfo(.043, 120, wf.frequency); src(B, .5).connect(gain(.5)).connect(this.g.wind);
    const sf = flt('lowpass', 95, 2); src(B, .35).connect(sf).connect(this.g.sun); osc('sine', 41).connect(gain(.30)).connect(this.g.sun);
    this.padLP = flt('lowpass', 700, .5); this.padLP.connect(this.g.pad);[[110, .30], [164.81, .22], [220, .20], [246.94, .13], [329.63, .10], [55, .32]].forEach(([f, a], i) => { for (const d of [-5, 6]) { const o = osc(i === 5 ? 'sine' : 'sawtooth', f, d + i), g = gain(a * .5); o.connect(g).connect(this.padLP); lfo(.05 + i * .017, a * .22, g.gain); } });
    const dl = c.createDelay(2), fb = gain(.45); dl.delayTime.value = .47; this.echo = gain(.5); this.echo.connect(dl); dl.connect(fb).connect(dl); dl.connect(this.g.shim); dl.connect(gain(.4)).connect(this.g.radio);
    this.next = c.currentTime + .1; this.step = 0; this.rand = RNG(9);
  }
  note(type, f, t, d, v, to, echo) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(to); if (echo) g.connect(this.echo); o.start(t); o.stop(t + d + .02); }
  update(lam, on = true, at = this.ctx.currentTime, horizon = .25) {
    const lv = this.lv = {}; for (const k in MIX) { lv[k] = MIX[k](lam); this.g[k].gain.setTargetAtTime(lv[k], at, .12); }
    const near = lam > 12 ? lam - LOOP_DEC : lam; this.chipLP.frequency.setTargetAtTime(lerp(6500, 700, sstep(-.7, .6, near)), at, .1); this.rainLP.frequency.setTargetAtTime(lerp(700, 7800, sstep(.40, .62, lam)) * lerp(1, .45, sstep(1.6, 3.2, lam)), at, .1); this.padLP.frequency.setTargetAtTime(420 + 900 * bump(lam, 11, 14.5, 16, 18), at, .3);
    this.out.gain.setTargetAtTime(on ? .85 : .0001, at, .25);
    // 게임 음악과 은하단의 반짝임은 같은 선율이다. 바깥에서는 느린 종소리, 안쪽에서는 칩튠
    const M = [69, 0, 76, 74, 72, 0, 71, 72, 69, 0, 64, 67, 69, 0, 0, 0, 65, 0, 72, 71, 69, 0, 67, 69, 64, 0, 71, 69, 67, 64, 0, 0], B = [45, 45, 52, 45, 41, 41, 48, 41], hz = m => 440 * Math.pow(2, (m - 69) / 12), S = .21;
    if (this.next < at - 1) this.next = at + .05;
    while (this.next < at + horizon) { const t = this.next, i = this.step, m = M[i % 32];
      if (lv.chip > .002) { if (m) this.note('square', hz(m), t, .19, .28, this.chipLP); if (i % 4 === 0) this.note('triangle', hz(B[(i >> 2) % 8]), t, .5, .6, this.chipLP); }
      if (lv.shim > .002 && i % 3 === 0) { const q = M[(i / 3 | 0) % 32]; if (q) this.note('sine', hz(q + 12), t, 1.6, .5, this.g.shim, true); }
      if (lv.tick > .002 && i % 5 === 0) this.note('square', i % 2 ? 2100 : 1750, t, .018, .10, this.g.tick);
      if (lv.city > .03 && i % 29 === 7) { const f = 300 + this.rand() * 160; this.note('triangle', f, t, .5, .05, this.g.city); this.note('triangle', f * 1.26, t, .5, .04, this.g.city); }
      if (lv.radio > .002 && this.rand() < .3) this.note('sine', this.rand.pick([880, 1320, 1760, 2640]), t, .07, .5, this.g.radio, true);
      this.next += S; this.step++; }
  }
}
