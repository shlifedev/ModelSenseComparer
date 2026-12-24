'use strict';
// Compose the score on a circular sample buffer. All note tails wrap at 90 seconds.
function compose() {
  const rate = 24000,
    frames = 90 * rate,
    L = new Float32Array(frames),
    R = new Float32Array(frames);
  let seed = 594;
  const { sin, cos, exp, PI, floor, min, max } = Math;
  function rand() {
    return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  const freq = (k) => 440 * 2 ** ((k - 69) / 12);
  function note(start, length, pitch, level, pan, voice) {
    const offset = floor(start * rate),
      step = (2 * PI * freq(pitch)) / rate,
      ampL = level * (1 - pan),
      ampR = level * (1 + pan);
    for (let j = 0; j < length * rate; j++) {
      const sec = j / rate,
        q = sec / length,
        x = step * j,
        idx = (offset + j) % frames;
      let v;
      if (voice === 0) {
        // Soft, slowly beating chords
        v = sin(PI * q) ** 2 * (sin(x) + 0.45 * sin(x * 1.003) + 0.23 * sin(x * 1.997));
      } else if (voice === 1) {
        v = min(1, sec * 126) * exp(-4 * q) * (1 - q) * (sin(x) + 0.27 * sin(x * 2.01) + 0.14 * sin(x * 4.17));
      } else {
        v =
          min(1, sec * 170) *
          exp(-2 * q) *
          (1 - q) *
          (0.71 * sin(x) + 0.21 * sin(3 * x) + 0.12 * sin(5 * x) + 0.08 * sin(7 * x));
      }
      L[idx] += ampL * v;
      R[idx] += ampR * v;
    }
  }
  const chords = [
    [38, 45, 52, 57, 64],
    [34, 41, 50, 57, 62],
    [41, 48, 55, 60, 64],
    [36, 43, 50, 55, 60],
    [38, 45, 53, 60, 65],
    [34, 41, 48, 53, 60],
  ];
  const motif = [74, 81, 76, 77, 69, 72, 74, 64];
  for (let i = 0; i < 18; i++) {
    let start = i * 5,
      chord = chords[i % 6],
      wide = i > 6 && i < 16;
    chord.forEach((p, j) =>
      note(start, 10, p, (wide ? 0.061 : 0.034) / (1 + j * 0.42), (j % 2 ? 1 : -1) * (0.07 + 0.073 * j), 0),
    );
    if (wide) {
      note(start, 9.76, chord[0] - 12, 0.035, 0, 0);
      note(start + 0.34, 6.85, chord[2] + 24, 0.046, 0.41, 1);
      note(start + 2, 5.56, chord[3] + 24, 0.032, -0.5, 1);
    }
    if (i < 4 || i > 15)
      for (let j = 0; j < 8; j++) {
        note(start + j * 0.625, 0.49, motif[j] - (i % 2 ? 5 : 0), i < 2 ? 0.079 : 0.046, sin(j * 2) * 0.23, 2);
        if (j % 2 === 0) note(start + j * 0.625, 1.23, chord[j % 3] + 12, 0.046, -0.12, 1);
      }
  }
  // Stereo rain, distant thunder, and individual drops
  for (let side of [L, R]) {
    let low = 0,
      mid = 0,
      rumble = 0;
    for (let i = 0; i < frames; i++) {
      let sec = i / rate;
      let rain = max(0, min(1, (sec - 12) / 9, (40 - sec) / 10));
      let white = rand() * 2 - 1;
      low += 0.009 * (white - low);
      mid += 0.38 * (white - mid);
      rumble += 0.002 * (low - rumble);
      side[i] += rain * (mid * 0.069 + low * 0.26 + rumble * (0.68 + 1.42 * sin(sec * 0.6) ** 4));
    }
  }
  for (let i = 0; i < 330; i++)
    note(17 + 17 * rand(), 0.094 + rand() * 0.093, 78 + floor(rand() * 25), 0.005 + 0.019 * rand(), rand() - 0.5, 1);
  for (let i = 0; i < 6; i++) note(76 + i * 0.729, 4.247, [74, 77, 81, 84, 88, 93][i], 0.041, cos(i) * 0.27, 1);
  for (let i = 0; i < frames; i++) {
    let j = (i + 8550) % frames,
      u = L[i],
      v = R[i];
    L[j] += 0.23 * v;
    R[j] += 0.23 * u;
  }
  return [L, R];
}
const score = (() => {
  let ac,
    pcm,
    source,
    bus,
    worker,
    offset = 0,
    enabled = false;
  function prepare() {
    if (worker || pcm) return;
    if (!window.Worker) {
      pcm = compose();
      return;
    }
    const code = compose.toString() + ';const result=compose();postMessage(result,result.map(x=>x.buffer))';
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    worker = new Worker(url);
    function finish(data) {
      URL.revokeObjectURL(url);
      worker.terminate();
      worker = null;
      pcm = data;
      if (enabled) sync(true);
    }
    worker.onmessage = (e) => finish(e.data);
    worker.onerror = () => finish(compose());
  }
  function stop() {
    if (!source) return;
    let now = ac.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(0, now, 0.016);
    source.stop(now + 0.09);
    source = null;
  }
  let buffer;
  function sync(force = false) {
    if (!enabled || !playing || scrubbing || document.hidden) {
      stop();
      return;
    }
    if (!pcm && !buffer) {
      prepare();
      return;
    }
    if (!buffer) {
      buffer = ac.createBuffer(2, pcm[0].length, 24000);
      for (let i = 0; i < 2; i++) buffer.copyToChannel(pcm[i], i);
      pcm = null;
    }
    const now = ac.currentTime;
    if (!force && source && Math.abs(mod(now + offset - position + 45) - 45) < 0.14) return;
    stop();
    source = ac.createBufferSource();
    source.loop = true;
    source.buffer = buffer;
    bus = ac.createGain();
    bus.gain.setValueAtTime(0, now);
    bus.gain.setTargetAtTime(0.81, now, 0.027);
    source.connect(bus);
    bus.connect(ac.destination);
    source.start(now, mod(position));
    offset = position - now;
  }
  function toggle() {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    enabled = !enabled;
    if (enabled) ac.resume();
    $('soundIcon').setAttribute('d', enabled ? 'M16 9q3 3 0 6m3-9q6 6 0 12' : 'M16 10l5 5m0-5l-5 5');
    $('sound').setAttribute('aria-label', enabled ? '소리 끄기' : '소리 켜기');
    sync(true);
  }
  return { toggle, sync, prepare };
})();
