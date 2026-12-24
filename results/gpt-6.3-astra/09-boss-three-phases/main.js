'use strict';
const actions = { KeyJ: 'attack', KeyK: 'parry', Space: 'dodge', KeyL: 'ult' };
const walkKeys = {
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
function pause() {
  paused = !paused;
  keys.clear();
  selected = 0;
  hover = '';
  canvas.style.cursor = 'default';
}
function menuSelect(i, dir = 1) {
  if (i === 0) {
    pause();
    return;
  }
  if (i === 1) {
    settings.sound = !settings.sound;
    score.volume();
  }
  if (i === 2 || i === 3) {
    let k = i === 2 ? 'shake' : 'flash',
      v = [1, 0.35, 0];
    settings[k] = v[(v.indexOf(settings[k]) + dir + 3) % 3];
  }
  if (i === 4) {
    demo = false;
    reset(1);
  }
  save('options', settings);
}
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || (/^F[0-9]+$/.test(e.code) && e.code !== 'F3')) return;
  const code = e.code;
  e.preventDefault();
  if (e.repeat) return;
  score.open();
  if (code === 'F3') {
    debug = !debug;
    return;
  }
  if (code === 'Escape') {
    pause();
    return;
  }
  if (paused) {
    if (code === 'ArrowUp' || code === 'ArrowDown') selected = (selected + (code === 'ArrowUp' ? 4 : 1)) % 5;
    if (code === 'Enter' || code === 'Space') menuSelect(selected);
    if (['ArrowLeft', 'ArrowRight'].includes(code) && selected > 0 && selected < 4)
      menuSelect(selected, code === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (code === 'KeyM') {
    menuSelect(1);
    return;
  }
  if (g.mode === 'won' && code === 'Enter') {
    demo = false;
    reset(1);
    return;
  }
  if (g.shift?.short && code === 'Enter') {
    skipShift();
    return;
  }
  if (demo) return;
  start();
  keys.add(code);
  if (walkKeys[code] && (g.mode === 'shift' || g.pending || g.prologue > 0 || g.stop > 0)) {
    let [dx, dy] = walkKeys[code];
    g.bufferWalk = { dx, dy, left: 0.125 };
  }
  if (actions[code]) enqueue(actions[code]);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
function pointer(e) {
  let bounds = canvas.getBoundingClientRect(),
    x = ((e.clientX - bounds.left) * W) / bounds.width,
    y = ((e.clientY - bounds.top) * H) / bounds.height;
  if (paused) {
    const i = Math.round((y - 346) / 62);
    if (x > 569 && x < 1031 && i >= 0 && i < 5 && abs(y - 346 - i * 62) < 27) {
      selected = i;
      return 'item';
    }
  } else if (!['ending', 'shift', 'won', 'dead'].includes(g.mode)) {
    if (hypot(x - 1458, y - 59) < 31) return 'sound';
    if (hypot(x - 1528, y - 59) < 31) return 'pause';
  }
  return '';
}
canvas.addEventListener('pointermove', (e) => {
  hover = pointer(e);
  canvas.style.cursor = hover ? 'pointer' : 'default';
});
canvas.addEventListener('pointerdown', (e) => {
  const wake = score.debug().status === 'suspended' && settings.sound;
  score.open();
  let hit = pointer(e);
  if (wake && hit === 'sound') return;
  if (hit === 'item') menuSelect(selected);
  else if (hit === 'pause') pause();
  else if (hit === 'sound') menuSelect(1);
  else if (!paused) {
    if (g.mode === 'won') {
      demo = false;
      reset(1);
    } else if (g.shift?.short) skipShift();
    else start();
  }
});
function resize() {
  const scale = clamp(min(innerWidth / W, innerHeight / H) * devicePixelRatio, 0.68, 1.4);
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}
addEventListener('resize', resize);
let prev = 0,
  accum = 0,
  frames = 0,
  lastCount = 0,
  fps = 0;
const fixed = 1 / 120;
function frame(now) {
  if (!prev) prev = now;
  accum += min(0.15, (now - prev) / 1000);
  prev = now;
  while (accum >= fixed) {
    step(fixed);
    accum -= fixed;
  }
  render();
  frames++;
  if (now - lastCount > 1000) {
    fps = Math.round((1000 * frames) / (now - lastCount));
    frames = 0;
    lastCount = now;
  }
  requestAnimationFrame(frame);
}
prepareWorld();
prepareKnights();
resize();
reset();
render();
if (demo || previewPhase > 1) score.open();
requestAnimationFrame(frame);
