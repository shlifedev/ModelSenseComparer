'use strict';
// The transport is independent of gameplay time dilation. A bar owns a single arrangement.
const score = (() => {
  let ac,
    master,
    music,
    noise,
    send,
    tick = 0,
    next = 0,
    wanted = 1,
    current = 0,
    bar = 0,
    changes = [];
  const beat = 0.5,
    hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function open() {
    if (!ac) {
      try {
        ac = new AudioContext();
      } catch {
        return;
      }
      master = ac.createGain();
      music = ac.createGain();
      music.gain.value = 0.57;
      const limit = ac.createDynamicsCompressor();
      limit.threshold.value = -14;
      limit.ratio.value = 6;
      const headroom = ac.createGain();
      headroom.gain.value = 0.66;
      master.connect(limit).connect(headroom).connect(ac.destination);
      music.connect(master);
      const echo = ac.createDelay(),
        fb = ac.createGain(),
        lp = ac.createBiquadFilter();
      send = ac.createGain();
      send.gain.value = 0.27;
      echo.delayTime.value = 0.375;
      lp.frequency.value = 2400;
      fb.gain.value = 0.32;
      send.connect(echo).connect(lp).connect(master);
      lp.connect(fb).connect(echo);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      next = ac.currentTime + 0.06;
      volume();
      setInterval(schedule, 26);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function volume() {
    if (ac) master.gain.setTargetAtTime(settings.sound ? 0.67 : 0, ac.currentTime, 0.025);
  }
  function tone(f, t, d, v, wave = 'sine', last = 0, attack = 0.008, bus = master, wet = false) {
    const osc = ac.createOscillator(),
      g = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(f, t);
    if (last) osc.frequency.exponentialRampToValueAtTime(last, t + d * 0.83);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g).connect(bus);
    if (wet) g.connect(send);
    osc.start(t);
    osc.stop(t + d + 0.015);
  }
  function rush(t, f, end, d, v, bus = master, q = 0.9) {
    const src = ac.createBufferSource(),
      g = ac.createGain(),
      filter = ac.createBiquadFilter();
    src.buffer = noise;
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, t);
    filter.frequency.exponentialRampToValueAtTime(end, t + d);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(filter).connect(g).connect(bus);
    src.start(t);
    src.stop(t + d);
  }
  function drum(t, k = 1) {
    tone(131, t, 0.44, 0.48 * k, 'sine', 36, 0.005, music);
    tone(74, t, 0.68, 0.29 * k, 'triangle', 34, 0.012, music);
    rush(t, 900, 70, 0.5, 0.33 * k, music);
  }
  function bell(t, f, v, d = 2, bus = master) {
    [1, 2.01, 3.96, 5.42].forEach((p, i) =>
      tone(f * p, t, d / (1 + i * 0.4), v / (1 + i * 1.6), 'sine', 0, 0.007, bus, true)
    );
  }
  function arrange(i, t) {
    if (!i) {
      if (current !== wanted) {
        current = wanted;
        changes.push({ bar, t, phase: current });
      }
      bar++;
    }
    let p = current,
      root = [38, 34, 41, 36, 38, 34, 31, 33][(bar - 1) % 8],
      third = [38, 31].includes(root) ? 3 : 4;
    if (p === 4) {
      if (bar % 4 === 1) bell(t, 293.66, 0.115, 4, music);
      return;
    }
    if (!i) {
      for (let a of [0, 7, 12, 12 + third]) {
        tone(hz(root + a), t, 3.8, a === 0 ? 0.26 : 0.088, 'triangle', 0, 0.33, music, true);
        tone(hz(root + a) * 1.006, t, 3.4, 0.083, 'sine', 0, 0.53, music);
      }
      bell(t, hz(root + 24 + (bar % 2 ? 7 : 0)), 0.082, 2.6, music);
    }
    if ([0, 8].includes(i) || (p === 3 && [3, 6, 11, 14].includes(i)) || (p === 2 && i === 13))
      drum(t, i === 0 ? 1 : 0.57);
    if (i % 4 === 0 || (p === 3 && i % 2 === 0)) {
      tone(hz(root - 12), t, 0.47, 0.27, 'triangle', 0, 0.023, music);
      tone(hz(root + 7), t, 0.34, 0.075, 'sawtooth', 0, 0.07, music);
    }
    if (p >= 2) {
      if (i % 2 === 0 || p === 3) {
        let n = [0, 7, 12, 7, third + 12, 12, 19, 7][(i / (p === 2 ? 2 : 1)) % 8];
        tone(hz(root + 12 + n), t, 0.61, 0.069, 'triangle', 0, 0.027, music, true);
        rush(t, 5900, 2300, 0.145, 0.064, music);
      }
      if (i === 4 || i === 12) rush(t, 2100, 220, 0.54, 0.28, music);
    }
    if (p === 3 && (i === 0 || i === 8)) {
      let melody = [12, 14, 15, 19, 17, 15, 12, 10, 7, 10, 12, 15, 14, 12, 11, 7][((bar - 1) * 2 + i / 8) % 16];
      for (let cents of [0.994, 1.006, 2])
        tone(hz(50 + melody) * cents, t, 1.92, 0.061, 'triangle', 0, 0.18, music, true);
    }
  }
  function schedule() {
    if (!ac || ac.state !== 'running') return;
    if (next < ac.currentTime - 0.2) next = ac.currentTime + 0.025;
    while (next < ac.currentTime + 0.115) {
      arrange(tick % 16, next);
      next += beat / 4;
      tick++;
    }
  }
  function fx(type, n = 0) {
    if (!ac || !settings.sound) return;
    const t = ac.currentTime + 0.002;
    switch (type) {
      case 'cut':
        rush(t, 560 + n * 215, 5100, 0.24, 0.49);
        tone(280, t, 0.19, 0.14, 'triangle', 51);
        break;
      case 'hit':
        tone(141 + n * 20, t, 0.28, 0.46, 'triangle', 36);
        rush(t, 2500, 97, 0.25, 0.71);
        bell(t, 680 + n * 155, 0.052, 0.35);
        break;
      case 'warn':
        bell(t, n ? 311 : 660, 0.1, 0.54);
        tone(n ? 132 : 330, t, 0.32, 0.086, 'triangle', n ? 82 : 495);
        break;
      case 'ready':
        tone(990, t, 0.12, 0.089, 'sine', 1320);
        break;
      case 'dodge':
        rush(t, 1100, 110, 0.43, 0.48);
        break;
      case 'guard':
        rush(t, 5400, 1700, 0.18, 0.28);
        bell(t, 740, 0.055, 0.29);
        break;
      case 'parry':
        rush(t, 8700, 390, 0.49, 1.3);
        tone(215, t, 0.77, 0.75, 'sine', 30);
        for (let f of [1175, 1760, 2350, 3525, 5108])
          tone(f, t, 1.4, 0.145, 'sine', f * 0.97, 0.003, master, true);
        bell(t + 0.115, 587, 0.29, 1.95);
        bell(t + 0.194, 880, 0.17);
        break;
      case 'slam':
        rush(t, 1700, 52, 0.92, 0.94);
        tone(133, t, 0.59, 0.64, 'sine', 25);
        break;
      case 'hurt':
        rush(t, 810, 68, 0.48, 1.1);
        tone(124, t, 0.47, 0.4, 'sawtooth', 41);
        break;
      case 'ult':
      case 'end':
      case 'change':
        rush(t, 4600, 68, 1.98, 1.28);
        tone(137, t, 1.96, 0.79, 'sine', 23);
        (type === 'end' ? [38, 45, 50, 57, 62, 69, 74, 81] : [50, 57, 65, 74]).forEach((v, i) =>
          bell(t + i * 0.083, hz(v), 0.22, 3.3)
        );
        break;
      case 'death':
        tone(220, t, 1.36, 0.25, 'triangle', 26);
        break;
    }
  }
  return {
    open,
    volume,
    fx,
    phase: (p) => (wanted = p),
    debug: () => ({ current, wanted, bar, tick, changes, status: ac?.state || 'locked' }),
  };
})();
