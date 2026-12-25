/* 소리. 전부 WebAudio로 만든다. 천 스치는 소리, 바늘 뽑는 소리, 단추 소리, 실 풀리는 소리. */
const Sfx = (() => {
  let ac, out, noise, vol = 0.6;
  const boot = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    out = ac.createGain(); out.gain.value = vol * 0.8;
    const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) { b = b * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = b * 1.6; }
  };
  /* 천: 걸러 낸 잡음 */
  const cloth = (t, dur, f0, f1, g, q = 0.8) => {
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const a = ac.createGain(); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + dur * 0.25); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(a); a.connect(out); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.02);
  };
  /* 실 튕김과 단추: 짧은 울림 */
  const pluck = (t, f, dur, g, type = 'triangle', bend = 1) => {
    const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * bend, t + dur);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a); a.connect(out); o.start(t); o.stop(t + dur + 0.02);
  };
  const S_ = {
    move: (t) => cloth(t, 0.035, 2600, 1900, 0.05, 2),
    pick: (t, o) => { cloth(t, 0.13, 900, 2600, 0.24); if (o.mat === 'metal') pluck(t + 0.02, 1900, 0.12, 0.035, 'sine'); pluck(t, 420 - o.size * 22, 0.09, 0.06); },
    place: (t, o) => { cloth(t, 0.12, 1700, 420, 0.32); pluck(t, 190 - o.size * 9, 0.13, 0.28, 'sine', 0.6); if (o.mat === 'metal') pluck(t + 0.012, 1350, 0.16, 0.03, 'sine'); if (o.mat === 'wood') pluck(t + 0.01, 520, 0.06, 0.08, 'triangle', 0.8); },
    swap: (t, o) => { S_.place(t, o); cloth(t + 0.09, 0.14, 700, 2300, 0.2); },
    turn: (t) => { cloth(t, 0.09, 1200, 3200, 0.17, 1.4); },
    wear: (t, o) => { S_.place(t, o); [0, 0.05, 0.1].forEach((d, i) => pluck(t + 0.06 + d, 520 + i * 130, 0.16, 0.07)); },
    button: (t) => { pluck(t, 2100, 0.03, 0.16, 'square', 0.7); pluck(t + 0.05, 1500, 0.05, 0.14, 'triangle', 0.7); cloth(t, 0.06, 3000, 1500, 0.12); },
    bad: (t) => { pluck(t, 150, 0.11, 0.2, 'triangle', 0.8); cloth(t, 0.07, 500, 300, 0.16); },
    sort: (t) => { cloth(t, 0.5, 500, 3400, 0.2, 1.2); for (let i = 0; i < 9; i++) pluck(t + 0.05 + i * 0.045, 330 * Math.pow(1.122, i), 0.1, 0.045); },
    toss: (t) => { pluck(t, 2800, 0.03, 0.1, 'square', 0.6); pluck(t + 0.07, 2300, 0.03, 0.1, 'square', 0.6); cloth(t + 0.08, 0.2, 1600, 300, 0.22); },
    back: (t) => { cloth(t, 0.16, 2400, 800, 0.2); pluck(t + 0.02, 480, 0.12, 0.06, 'triangle', 0.75); },
    rip: (t, o) => { pluck(t, 700 + (o.p || 0) * 900, 0.03, 0.06, 'square', 0.8); cloth(t, 0.04, 2500, 3600, 0.1, 2); },
    undone: (t) => { cloth(t, 0.36, 3200, 600, 0.26); [0, 0.06, 0.12, 0.18].forEach((d, i) => pluck(t + d, 880 - i * 120, 0.14, 0.06)); },
    set: (t) => [392, 494, 587, 784].forEach((f, i) => pluck(t + i * 0.07, f, 0.4, 0.07)),
  };
  return {
    boot, setVol: (v) => { vol = v; if (out) out.gain.value = v * 0.8; },
    play: (n, o = {}) => { if (!ac || !vol || ac.state !== 'running') return; S_[n](ac.currentTime + 0.001, { size: 2, mat: 'cloth', ...o }); },
    get state() { return ac ? ac.state : 'none'; },
  };
})();
const sizeOf = (id) => ({ size: ITEMS[id].w * ITEMS[id].h, mat: BASES[ITEMS[id].base].mat });
