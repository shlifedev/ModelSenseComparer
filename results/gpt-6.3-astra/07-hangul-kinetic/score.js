// 20 measures × 4 beats, 80 BPM. The entire tail of every note survives a
// seek because the stereo master is synthesised once in an offline Web Audio graph.
const Score = (() => {
  const beat = 0.75,
    rate = 32000;
  let master;
  function render() {
    const a = new OfflineAudioContext(2, 60 * rate, rate);
    const R = Print.seed(18472),
      hz = (n) => 440 * 2 ** ((n - 69) / 12);
    const bus = a.createGain(),
      room = a.createGain(),
      tail = a.createGain();
    bus.gain.value = 0.78;
    const compressor = a.createDynamicsCompressor();
    compressor.threshold.value = -17;
    compressor.knee.value = 15;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.42;
    bus.connect(compressor);
    compressor.connect(tail);
    tail.connect(a.destination);
    tail.gain.setValueAtTime(1, 57.3);
    tail.gain.linearRampToValueAtTime(0, 59.95);
    const echo = a.createDelay(1),
      filter = a.createBiquadFilter(),
      loop = a.createGain();
    echo.delayTime.value = 0.75 * beat;
    loop.gain.value = 0.35;
    filter.frequency.value = 2600;
    room.gain.value = 0.24;
    room.connect(echo);
    echo.connect(filter);
    filter.connect(loop);
    loop.connect(echo);
    filter.connect(bus);
    const noise = a.createBuffer(1, rate * 5, rate);
    const data = noise.getChannelData(0);
    for (let j = 0; j < data.length; j++) data[j] = R() * 2 - 1;
    const hall = a.createConvolver(),
      ir = a.createBuffer(2, rate * 3, rate);
    for (let ch = 0; ch < 2; ch++) {
      const f = ir.getChannelData(ch);
      for (let j = 800; j < f.length; j++) f[j] = (R() * 2 - 1) * Math.exp(-j / (rate * 0.44));
    }
    hall.buffer = ir;
    room.connect(hall);
    hall.connect(bus);
    // Mix the partials into a stereo AudioBuffer before room processing.
    // A wavetable keeps the hundreds of short modes out of the live graph.
    const dry = a.createBuffer(2, 60 * rate, rate);
    const left = dry.getChannelData(0),
      right = dry.getChannelData(1);
    const table = new Float32Array(8193);
    for (let i = 0; i < table.length; i++) table[i] = Math.sin((i * Math.PI) / 4096);
    const route = (pan) => ({
      l: Math.cos(((pan + 1) * Math.PI) / 4),
      r: Math.sin(((pan + 1) * Math.PI) / 4),
    });
    function voice(t, f, end, level, attack, duration, out, bow = false, decay = 0.001) {
      const first = Math.round(t * rate),
        length = Math.round(duration * rate),
        up = Math.round(attack * rate);
      const bend = Math.round(Math.min(duration * 0.4, 0.212) * rate),
        release = 288;
      const damp = decay ** (1 / (length - up - release)),
        ratio = (end / f) ** (1 / bend);
      const step = level / up,
        stepBend = bow ? 1.00000003 : 1;
      let phase = 0,
        inc = (f * 8192) / rate,
        amp = 0;
      const count = Math.min(length, left.length - first);
      for (let i = 0; i < count; i++) {
        const k = phase | 0;
        const sample = (table[k] + (table[k + 1] - table[k]) * (phase - k)) * amp;
        left[first + i] += sample * out.l;
        right[first + i] += sample * out.r;
        phase += inc;
        if (phase >= 8192) phase -= 8192;
        if (i < bend) inc *= ratio;
        inc *= stepBend;
        if (i < up) amp += step;
        else if (i < length - release) amp *= damp;
        else amp -= (level * decay) / release;
      }
    }
    function breath(b, f, vol, d, attack, pan) {
      const t = Math.round(b * beat * rate),
        up = Math.round(attack * rate),
        span = Math.round(d * rate);
      const pos = route(pan),
        damp = (0.0001 / vol) ** (1 / (span - up)),
        q = 1 / 2.8;
      let low = 0,
        band = 0,
        amp = 0,
        j = Math.floor(R() * (data.length - span));
      for (let i = 0; i < span && i + t < left.length; i++) {
        const w = 2 * Math.sin((Math.PI * f * (1 + 1.2 * Math.min(1, i / up))) / rate);
        low += w * band;
        band += w * (data[j++] - low - q * band);
        amp = i < up ? (vol * i) / up : amp * damp;
        left[t + i] += pos.l * amp * band * q;
        right[t + i] += pos.r * amp * band * q;
      }
    }
    // A Web Audio oscillator carries the thin metal overtones of the bells.
    const bell = a.createOscillator(),
      strike = a.createGain();
    bell.type = 'sine';
    strike.gain.value = 0;
    bell.connect(strike);
    strike.connect(room);
    strike.connect(bus);
    bell.start();
    // Pairs of nearly unison strings. The upper modes damp faster.
    function pluck(b, key, v = 0.13, pan = 0, chime = false) {
      const t = b * beat,
        f = hz(key),
        out = route(pan);
      const d = chime ? 4.3 : 2.61;
      voice(t, f * 1.018, f, v, 0.008, d, out);
      voice(t + 0.006, f * 0.998, f * 0.996, v * 0.32, 0.012, d * 0.95, out);
      voice(t, f * 2.016, f * 2.004, v * 0.45, 0.005, d * 0.47, out);
      voice(t, f * (chime ? 3.72 : 3.025), f * (chime ? 3.72 : 3.013), v * 0.18, 0.004, d * 0.29, out);
      voice(t, f * 4.07, f * 4.07, v * 0.085, 0.002, d * 0.14, out);
      breath(b, 1000, v * 0.41, 0.078, 0.001, pan);
    }
    function gong(b, key, amp) {
      const t = b * beat,
        f = hz(key),
        out = route(0);
      voice(t, f * 1.69, f, amp, 0.009, 2.35, out);
      voice(t, f * 2.47, f * 2.1, amp * 0.27, 0.006, 1.1, out);
      voice(t, f * 3.98, f * 3.9, amp * 0.1, 0.019, 2.65, out);
      breath(b, 123, 0.24, 0.52, 0.003, 0.05);
    }
    function bowed(b, key, span, pan) {
      const t = b * beat,
        d = span * beat,
        out = route(pan),
        f = hz(key);
      for (const [m, v] of [
        [1, 0.083],
        [1.005, 0.048],
        [2.001, 0.027],
        [3.003, 0.011],
      ]) {
        voice(t, f * m * 0.998, f * m * 0.998, v, d * 0.29, d, out, true, 0.01);
      }
    }
    const chords = [
      [38, 45],
      [38, 50],
      [36, 43],
      [33, 45],
      [38, 45],
      [41, 48],
      [43, 50],
      [33, 45],
      [38, 50],
      [36, 48],
      [34, 41],
      [33, 45],
      [31, 43],
      [36, 43],
      [38, 45],
      [33, 45],
      [31, 43],
      [33, 45],
      [38, 45],
      [38, 50],
    ];
    chords.forEach(([low, high], i) => {
      bowed(i * 4, low, 7, -0.32);
      bowed(i * 4, high, 6.24, 0.36);
    });
    for (const b of [
      0, 4, 8, 10, 12, 16, 18, 20, 22, 24, 26, 28, 32, 33, 34, 35, 36, 40, 44, 48, 52, 55, 58, 60, 64, 68, 72,
    ]) {
      gong(b, b === 35 ? 38 : b === 34 ? 33 : chords[Math.floor(b / 4)][0], b % 4 === 0 ? 0.218 : 0.149);
    }
    const melody = [
      [0, 74],
      [1.5, 69],
      [2, 67],
      [3.5, 64],
      [4, 50],
      [5, 57],
      [6, 62],
      [7.5, 76],
      [8, 72],
      [9, 67],
      [10, 62],
      [10.5, 64],
      [11.5, 67],
      [12, 69],
      [14, 57],
      [15, 60],
      [16, 62],
      [17, 69],
      [18, 74],
      [19.5, 64],
      [20, 65],
      [21, 72],
      [22, 77],
      [23.5, 69],
      [24, 67],
      [25, 74],
      [26, 79],
      [27.5, 76],
      [28, 69],
      [29, 67],
      [30, 64],
      [31, 57],
      [32, 50],
      [33, 62],
      [34, 69],
      [35, 74],
      [36, 72],
      [36.5, 67],
      [37, 64],
      [37.5, 60],
      [38, 55],
      [38.5, 60],
      [39, 67],
      [39.5, 72],
      [40, 70],
      [41, 65],
      [42, 62],
      [43, 58],
      [44, 57],
      [45, 64],
      [46, 69],
      [47.5, 67],
      [48, 55],
      [49, 62],
      [50, 67],
      [51, 74],
      [52, 72],
      [53, 67],
      [54.5, 64],
      [55, 60],
      [56, 62],
      [57, 69],
      [58, 74],
      [59, 76],
      [60, 69],
      [61.5, 64],
      [62, 62],
      [63, 57],
      [64, 55],
      [65, 62],
      [66, 67],
      [67, 71],
      [68, 69],
      [69, 76],
      [70, 73],
      [71, 69],
      [72, 62],
      [72.5, 69],
      [73, 78],
      [74, 81],
      [76, 74],
    ];
    for (const [b, n] of melody) {
      const p = b >= 16 && b < 28 ? -0.6 + 0.6 * Math.floor((b - 16) / 4) : 0.38 * Math.sin(b * 0.73);
      pluck(b, n, b % 1 ? 0.083 : 0.151, p, n >= 72);
    }
    for (const b of [
      4, 9, 10, 11.5, 18, 22, 26, 33, 34, 35, 36, 40, 41, 42, 43, 51, 52, 53, 55, 56, 57, 69, 70, 71, 72,
    ]) {
      const t = b * beat;
      bell.frequency.setValueAtTime(hz(b % 3 === 0 ? 86 : b % 3 === 1 ? 81 : 79) * 2.014, t);
      strike.gain.setValueAtTime(0, t);
      strike.gain.linearRampToValueAtTime(0.009, t + 0.012);
      strike.gain.exponentialRampToValueAtTime(0.00001, t + 0.35);
      pluck(b, b % 3 === 0 ? 86 : b % 3 === 1 ? 81 : 79, 0.04, 0.64 * Math.sin(b * 17), true);
    }
    for (const b of [0, 4, 8, 16, 20, 24, 32, 36, 44, 48, 56, 64, 68, 72]) {
      breath(Math.max(0, b - 1.5), 430, 0.087, 2.88, 1.123, R() - 0.5);
    }
    const player = a.createBufferSource();
    player.buffer = dry;
    player.connect(bus);
    player.connect(room);
    player.start(0);
    return a.startRendering();
  }
  function prepare() {
    if (!master) master = render();
    return master;
  }
  function create() {
    const ctx = new AudioContext(),
      output = ctx.createGain();
    output.connect(ctx.destination);
    let source = null,
      serial = 0,
      started = null;
    function stop() {
      serial++;
      if (source) {
        const { node, gate } = source;
        gate.gain.cancelScheduledValues(ctx.currentTime);
        gate.gain.setTargetAtTime(0, ctx.currentTime, 0.004);
        node.stop(ctx.currentTime + 0.026);
        source = null;
      }
      started = null;
    }
    function mute(off) {
      output.gain.setTargetAtTime(off ? 0 : 1, ctx.currentTime, 0.012);
    }
    function start(offset, off) {
      stop();
      ctx.resume();
      output.gain.setValueAtTime(off ? 0 : 1, ctx.currentTime);
      const id = serial;
      prepare().then((buffer) => {
        if (id !== serial) return;
        const node = ctx.createBufferSource(),
          gate = ctx.createGain();
        source = { node, gate };
        node.buffer = buffer;
        node.connect(gate);
        gate.connect(output);
        node.onended = () => {
          node.disconnect();
          gate.disconnect();
        };
        started = ctx.currentTime + 0.012;
        gate.gain.setValueAtTime(0, started);
        gate.gain.linearRampToValueAtTime(1, started + 0.008);
        node.start(started, offset);
      });
      return 0;
    }
    return { stop, start, mute, now: () => (started === null ? 0 : ctx.currentTime - started) };
  }
  create.prepare = prepare;
  return create;
})();
