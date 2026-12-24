(function (root) {
  'use strict';

  var ctx = null;
  var muted = false;

  try {
    muted = localStorage.getItem('yeojung_muted') === '1';
  } catch (e) {}

  function ensureContext() {
    if (muted) return null;
    if (ctx) {
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) {}
      }
      return ctx;
    }
    var AudioCtx = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch (e) {
      return null;
    }
    return ctx;
  }

  function tone(freqStart, freqEnd, dur, gainPeak, type) {
    var c = ensureContext();
    if (!c || c.state !== 'running') return;
    var now = c.currentTime;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(val) {
    muted = !!val;
    try { localStorage.setItem('yeojung_muted', muted ? '1' : '0'); } catch (e) {}
    return muted;
  }

  function isMuted() {
    return muted;
  }

  // Tactile, subtle, photographic foley sounds (no external files)
  var api = {
    unlock: unlock,
    setMuted: setMuted,
    isMuted: isMuted,
    open: function () { tone(260, 420, 0.085, 0.035, 'triangle'); },
    close: function () { tone(360, 190, 0.075, 0.028, 'triangle'); },
    tick: function () { tone(760, 620, 0.03, 0.022, 'sine'); },
    detent: function () { tone(420, 310, 0.045, 0.026, 'triangle'); },
    lift: function () { tone(210, 340, 0.07, 0.04, 'sine'); },
    drop: function () { tone(310, 160, 0.065, 0.035, 'triangle'); },
    remove: function () { tone(240, 110, 0.11, 0.035, 'sine'); },
    undo: function () {
      tone(392, 523.25, 0.09, 0.032, 'sine');
      setTimeout(function () { tone(523.25, 659.25, 0.11, 0.028, 'sine'); }, 55);
    },
    refresh: function () { tone(520, 740, 0.09, 0.024, 'sine'); }
  };

  root.Yeojung = root.Yeojung || {};
  root.Yeojung.audio = api;
})(window);
