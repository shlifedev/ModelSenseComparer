// 비교 화면 안에서 돌릴 때만 serve.mjs가 결과물 맨 앞에 끼워 넣는 코드예요. 결과물 파일은 바꾸지 않아요.
// 상태 세 가지: watch(돌지만 소리 없음), play(돌고 소리도 남), hold(시간이 멈춤)
(() => {
  document.currentScript.remove();
  const clock = performance.now.bind(performance), raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window);
  const timeout = setTimeout.bind(window), interval = setInterval.bind(window), clear = clearTimeout.bind(window);
  let state = "watch", stoppedAt = 0, lost = 0, last = 0, id = 0, resting = [];
  const live = new Map(), held = new Map(), late = new Map(), sounds = new Set(), on = () => state !== "hold";

  // 멈춘 시간만큼 시계를 빼서, 다시 돌 때 시간이 껑충 뛰지 않게 해요
  performance.now = () => (on() ? clock() : stoppedAt) - lost;
  const ask = (k, f) => live.set(k, raf((t) => { live.delete(k); if (on()) f((last = Math.max(last, t - lost))); else held.set(k, f); }));
  window.requestAnimationFrame = (f) => { on() ? ask(++id, f) : held.set(++id, f); return id; };
  window.cancelAnimationFrame = (k) => { caf(live.get(k)); live.delete(k); held.delete(k); };
  window.setTimeout = (f, ms, ...a) => { const k = timeout(typeof f === "function" ? () => (on() ? f(...a) : late.set(k, () => f(...a))) : f, ms); return k; };
  window.setInterval = (f, ms, ...a) => interval(typeof f === "function" ? () => { if (on()) f(...a); } : f, ms);
  window.clearTimeout = window.clearInterval = (k) => { clear(k); late.delete(k); };

  // 소리는 마지막 단계에 볼륨을 하나 끼워서 플레이 중인 것만 들려요
  const Base = window.AudioContext;
  if (Base) window.AudioContext = window.webkitAudioContext = class AudioContext extends Base {
    constructor(...a) { super(...a); const out = this.createGain(); out.gain.value = state === "play" ? 1 : 0; out.maxChannelCount = super.destination.maxChannelCount; out.connect(super.destination); Object.defineProperty(this, "destination", { value: out }); sounds.add({ ctx: this, out, paused: false }); }
  };

  Object.defineProperty(window, "__arena", { value: (next) => {
    if (next === state) return;
    const was = on(); state = next;
    for (const s of sounds) {
      s.out.gain.value = next === "play" ? 1 : 0;
      if (!on() && s.ctx.state === "running") { s.paused = true; s.ctx.suspend(); } else if (on() && s.paused) { s.paused = false; s.ctx.resume(); }
    }
    if (was && !on()) { stoppedAt = clock(); resting = document.getAnimations().filter((x) => x.playState === "running"); resting.forEach((x) => x.pause()); }
    if (!was && on()) {
      lost += clock() - stoppedAt; resting.forEach((x) => { try { x.play(); } catch {} });
      const frames = [...held], timers = [...late.values()]; held.clear(); late.clear();
      frames.forEach(([k, f]) => ask(k, f)); timers.forEach((f) => timeout(f, 0));
    }
  } });
})();
