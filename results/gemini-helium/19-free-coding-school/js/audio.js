/* Web Audio API 절차적 효과음 생성기 (외부 오디오 파일 없음) */
(function (global) {
  'use strict';

  var ctx = null;
  var muted = false;
  var lastPlayed = {};

  function getContext() {
    if (muted) return null;
    if (!ctx) {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch (e) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      try {
        ctx.resume().catch(function () {});
      } catch (e) {}
    }
    return ctx;
  }

  function setMuted(value) {
    muted = Boolean(value);
  }

  function isMuted() {
    return muted;
  }

  function unlock() {
    getContext();
  }

  function tone(c, opts) {
    var now = c.currentTime + (opts.delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.endFreq), now + opts.dur);
    }
    var peak = opts.gain || 0.08;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + opts.dur + 0.02);
  }

  function play(kind) {
    if (muted) return;
    var nowMs = Date.now();
    if (lastPlayed[kind] && nowMs - lastPlayed[kind] < 55) return;
    lastPlayed[kind] = nowMs;

    var c = getContext();
    if (!c) return;

    try {
      if (kind === 'star' || kind === 'coin') {
        tone(c, { type: 'triangle', freq: 587.33, endFreq: 880, dur: 0.14, gain: 0.09 });
        tone(c, { type: 'sine', freq: 880, endFreq: 1174.66, dur: 0.16, delay: 0.06, gain: 0.06 });
      } else if (kind === 'hit' || kind === 'hurt') {
        tone(c, { type: 'sawtooth', freq: 190, endFreq: 82, dur: 0.18, gain: 0.065 });
      } else if (kind === 'jump' || kind === 'bounce') {
        tone(c, { type: 'sine', freq: 290, endFreq: 520, dur: 0.11, gain: 0.07 });
      } else if (kind === 'over') {
        tone(c, { type: 'triangle', freq: 330, dur: 0.18, delay: 0, gain: 0.08 });
        tone(c, { type: 'triangle', freq: 277.18, dur: 0.18, delay: 0.14, gain: 0.08 });
        tone(c, { type: 'triangle', freq: 220, dur: 0.34, delay: 0.28, gain: 0.08 });
      } else if (kind === 'start') {
        tone(c, { type: 'triangle', freq: 392, dur: 0.12, delay: 0, gain: 0.07 });
        tone(c, { type: 'triangle', freq: 523.25, dur: 0.16, delay: 0.09, gain: 0.07 });
      } else if (kind === 'pass') {
        tone(c, { type: 'triangle', freq: 523.25, dur: 0.14, delay: 0, gain: 0.075 });
        tone(c, { type: 'triangle', freq: 659.25, dur: 0.14, delay: 0.09, gain: 0.075 });
        tone(c, { type: 'triangle', freq: 783.99, dur: 0.26, delay: 0.18, gain: 0.08 });
      } else if (kind === 'tick') {
        tone(c, { type: 'sine', freq: 520, dur: 0.04, gain: 0.03 });
      }
    } catch (e) {
      // 일부 제한 환경에서는 오디오가 무시되어도 실행에 지장 없음
    }
  }

  global.FCSAudio = {
    play: play,
    setMuted: setMuted,
    isMuted: isMuted,
    unlock: unlock
  };
})(window);
