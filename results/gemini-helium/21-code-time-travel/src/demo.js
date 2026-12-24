// ?demo=1 sequential auto-player: 재귀 -> 얕은 복사 -> 정렬

export const DEMO_SEQUENCE = ['recursion', 'shallow-copy', 'sorting'];

export function createDemoController({ loadExample, getTrace, getStep, setStep, setPlaying, showBanner, hideBanner }) {
  let active = false;
  let seqIdx = 0;
  let timer = null;
  let paused = false;

  const stopTimer = () => {
    if (timer) { clearTimeout(timer); timer = null; }
  };

  const advanceDemo = () => {
    if (!active || paused) return;
    const trace = getTrace();
    if (!trace || trace.stepCount === 0) return;
    const cur = getStep();
    if (cur < trace.stepCount - 1) {
      setStep(cur + 1);
      // Calibrated pacing per example so viewers can clearly watch stack/arrows/bars!
      const id = DEMO_SEQUENCE[seqIdx];
      const delay = id === 'sorting' ? 210 : (id === 'shallow-copy' ? 880 : 480);
      timer = setTimeout(advanceDemo, delay);
    } else {
      // Brief pause on the finished state, then move to next example
      timer = setTimeout(() => {
        if (!active || paused) return;
        seqIdx = (seqIdx + 1) % DEMO_SEQUENCE.length;
        startCurrent();
      }, 1700);
    }
  };

  const startCurrent = () => {
    stopTimer();
    const id = DEMO_SEQUENCE[seqIdx];
    const titles = { recursion: '재귀 함수', 'shallow-copy': '얕은 복사', sorting: '버블 정렬' };
    loadExample(id, { autoPlay: false, suppressQuiz: true });
    showBanner(`자동 시연 · ${seqIdx + 1}/${DEMO_SEQUENCE.length} ${titles[id] || id}`, { paused });
    timer = setTimeout(advanceDemo, 650);
  };

  return {
    start() {
      active = true;
      paused = false;
      seqIdx = 0;
      setPlaying(false);
      startCurrent();
    },
    togglePause() {
      if (!active) return;
      paused = !paused;
      const id = DEMO_SEQUENCE[seqIdx];
      const titles = { recursion: '재귀 함수', 'shallow-copy': '얕은 복사', sorting: '버블 정렬' };
      showBanner(`자동 시연 · ${seqIdx + 1}/${DEMO_SEQUENCE.length} ${titles[id] || id}`, { paused });
      if (paused) stopTimer();
      else advanceDemo();
    },
    next() {
      if (!active) return;
      seqIdx = (seqIdx + 1) % DEMO_SEQUENCE.length;
      paused = false;
      startCurrent();
    },
    stop() {
      active = false;
      paused = false;
      stopTimer();
      hideBanner();
    },
    isActive() { return active; },
  };
}
