// Main application entry point:
// Dual side-by-side rollback fighting game clients connected via configurable FakeNetwork,
// with 1P vs CPU, 2P Local same-keyboard, CPU Demo (?demo=1), Debug Mode (F1), and 10k-frame Verifier (?verify=1).

import { VIEW_W, VIEW_H, SIM_STEP_MS } from './core/constants.js';
import { formatHash } from './core/hash.js';
import { FakeNetwork } from './net/fakeNetwork.js';
import { RollbackClient } from './net/rollbackClient.js';
import { FighterAI } from './sim/ai.js';
import { sharedSynth, AudioReconciler } from './presentation/audioEngine.js';
import { VFXManager } from './presentation/vfxManager.js';
import { SuperCinematicReconciler } from './presentation/superCinematic.js';
import { renderStageBackground } from './presentation/stageRenderer.js';
import { renderFightersAndWorld, renderSuperCutIn } from './presentation/fighterRenderer.js';
import { HudTracker, renderHud } from './presentation/hudRenderer.js';
import { InputManager } from './ui/inputManager.js';
import { DebugPanel } from './ui/debugPanel.js';
import { startBrowserVerification } from './ui/verifier.js';

function parseQuery() {
  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  return {
    demo: params.get('demo') === '1',
    verify: params.get('verify') === '1',
    debug: params.get('debug') === '1',
  };
}

function setupCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function drawNetworkWire(canvas, network, nowMs, clientA, clientB) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#090f1d';
  ctx.fillRect(0, 0, w, h);

  const yAB = 14;
  const yBA = 30;
  const padX = 22;

  // Base lanes
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, yAB);
  ctx.lineTo(w - padX, yAB);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.beginPath();
  ctx.moveTo(padX, yBA);
  ctx.lineTo(w - padX, yBA);
  ctx.stroke();

  // Endpoint labels
  ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#f87171';
  ctx.textAlign = 'left';
  ctx.fillText('A', 6, 25);
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'right';
  ctx.fillText('B', w - 6, 25);

  const pulses = network.getVisualPulses(nowMs);
  for (let i = 0; i < pulses.length; i++) {
    const p = pulses[i];
    const span = Math.max(25, p.deliverAt - p.sentAt);
    const t = Math.max(0, Math.min(1, (nowMs - p.sentAt) / span));
    const isAB = p.from === 0;
    const x = isAB ? padX + t * (w - padX * 2) : w - padX - t * (w - padX * 2);
    const y = isAB ? yAB : yBA;

    if (p.dropped && nowMs >= p.deliverAt) {
      const fade = Math.max(0, 1 - (nowMs - p.deliverAt) / 220);
      ctx.strokeStyle = `rgba(239, 68, 68, ${fade})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 4);
      ctx.lineTo(x + 4, y + 4);
      ctx.moveTo(x + 4, y - 4);
      ctx.lineTo(x - 4, y + 4);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.dropped ? '#fb7185' : isAB ? '#fca5a5' : '#7dd3fc';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sync status center label
  const sameHash =
    clientA.confirmedFrame >= 0 &&
    clientB.confirmedFrame >= 0 &&
    clientA.lastConfirmedHash === clientB.lastConfirmedHash;
  ctx.textAlign = 'center';
  ctx.font = '700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `PKT ${network.deliveredCount} ok / ${network.droppedCount} drop`,
    w * 0.5,
    h - 3
  );
  if (sameHash) {
    ctx.fillStyle = 'rgba(74, 222, 128, 0.7)';
    ctx.fillRect(w * 0.5 - 3, 2, 6, 3);
  }
}

function boot() {
  const query = parseQuery();

  const canvasA = document.getElementById('canvas-a');
  const canvasB = document.getElementById('canvas-b');
  const wireCanvas = document.getElementById('net-wire');
  const debugDrawer = document.getElementById('debug-drawer');
  const verifyOverlay = document.getElementById('verify-overlay');
  const controlsLegend = document.getElementById('controls-legend');

  const ctxA = setupCanvas(canvasA);
  const ctxB = setupCanvas(canvasB);
  const debugPanel = new DebugPanel(debugDrawer);

  // App state
  let mode = query.demo ? 'demo' : '1p'; // '1p' | '2p' | 'demo'
  let showDebug = query.debug;
  let audioChannel = 'a'; // 'a' | 'b' | 'stereo' | 'mute'
  let p1Char = 'kaze';
  let p2Char = 'tetsuo';
  let pausedForVerify = query.verify;

  const initialNet = query.demo
    ? { latencyMs: 120, jitterMs: 30, lossPct: 5 }
    : { latencyMs: 50, jitterMs: 10, lossPct: 1 };

  const network = new FakeNetwork({
    ...initialNet,
    seed: 0x2026cafe,
  });

  const aiP1 = new FighterAI(0, 0xa1001111);
  const aiP2 = new FighterAI(1, 0xb2002222);

  const inputManager = new InputManager(() => {
    sharedSynth.unlock();
  });
  inputManager.setMode(mode);

  const pushDebugEvent = (entry) => debugPanel.pushEvent(entry);

  const reconA = {
    audio: new AudioReconciler({ clientId: 0, audible: true, pan: 0, onLog: pushDebugEvent }),
    vfx: new VFXManager({ clientId: 0, onLog: pushDebugEvent }),
    superCin: new SuperCinematicReconciler({ clientId: 0, onLog: pushDebugEvent }),
    hud: new HudTracker(),
  };

  const reconB = {
    audio: new AudioReconciler({ clientId: 1, audible: false, pan: 0, onLog: pushDebugEvent }),
    vfx: new VFXManager({ clientId: 1, onLog: pushDebugEvent }),
    superCin: new SuperCinematicReconciler({ clientId: 1, onLog: pushDebugEvent }),
    hud: new HudTracker(),
  };

  const confirmedHashesA = new Map();
  const confirmedHashesB = new Map();
  let lastCommonSynced = true;

  function checkCommonSync(frame, clientId, hash) {
    if (clientId === 0) {
      confirmedHashesA.set(frame, hash);
      if (confirmedHashesB.has(frame)) {
        lastCommonSynced = confirmedHashesB.get(frame) === hash;
        confirmedHashesA.delete(frame);
        confirmedHashesB.delete(frame);
      }
      if (confirmedHashesA.size > 64) {
        const firstKey = confirmedHashesA.keys().next().value;
        confirmedHashesA.delete(firstKey);
      }
    } else {
      confirmedHashesB.set(frame, hash);
      if (confirmedHashesA.has(frame)) {
        lastCommonSynced = confirmedHashesA.get(frame) === hash;
        confirmedHashesA.delete(frame);
        confirmedHashesB.delete(frame);
      }
      if (confirmedHashesB.size > 64) {
        const firstKey = confirmedHashesB.keys().next().value;
        confirmedHashesB.delete(firstKey);
      }
    }
  }

  function wireReconciler(recon, clientId) {
    return {
      onEventsPredicted(info) {
        recon.audio.onEventsPredicted(info);
        recon.vfx.onEventsPredicted(info);
        for (let i = 0; i < info.events.length; i++) {
          const ev = info.events[i];
          if (ev.category === 'sfx' && (ev.type === 'hit_heavy' || ev.type === 'hit_super' || ev.type === 'ko')) {
            recon.superCin.triggerImpactShake(ev.type === 'ko' ? 8 : 4.2);
          }
        }
      },
      onRollback(info) {
        recon.audio.onRollback(info);
        recon.vfx.onRollback(info);
      },
      onFrameConfirmed(info) {
        recon.audio.onFrameConfirmed(info);
        recon.vfx.onFrameConfirmed(info);
        checkCommonSync(info.frame, clientId, info.hash);
      },
    };
  }

  const clientA = new RollbackClient({
    id: 0,
    network,
    p1Char,
    p2Char,
    seed: 0x51a7f00d,
    ...wireReconciler(reconA, 0),
  });

  const clientB = new RollbackClient({
    id: 1,
    network,
    p1Char,
    p2Char,
    seed: 0x51a7f00d,
    ...wireReconciler(reconB, 1),
  });

  // Expose live debug handle for inspection/testing
  window.__app = {
    getClients: () => ({ clientA, clientB, network, reconA, reconB }),
    getMode: () => mode,
    setDebug: (v) => setDebugVisible(v),
  };

  function resetMatch() {
    network.reset((Date.now() & 0xfffffff) || 0x2026cafe);
    const seed = 0x51a7f00d;
    aiP1.reset(0xa1001111);
    aiP2.reset(0xb2002222);
    confirmedHashesA.clear();
    confirmedHashesB.clear();
    lastCommonSynced = true;
    reconA.audio.reset();
    reconA.vfx.reset();
    reconA.superCin.reset();
    reconB.audio.reset();
    reconB.vfx.reset();
    reconB.superCin.reset();
    debugPanel.clear();
    clientA.reset({ p1Char, p2Char, seed });
    clientB.reset({ p1Char, p2Char, seed });
    reconA.hud.reset(clientA.state);
    reconB.hud.reset(clientB.state);
  }

  // === UI BINDINGS ===
  const sliderLat = document.getElementById('slider-latency');
  const sliderJit = document.getElementById('slider-jitter');
  const sliderLoss = document.getElementById('slider-loss');
  const valLat = document.getElementById('val-latency');
  const valJit = document.getElementById('val-jitter');
  const valLoss = document.getElementById('val-loss');
  const syncPill = document.getElementById('sync-pill');
  const netPolicyPill = document.getElementById('net-policy-pill');

  function syncSlidersFromNetwork() {
    sliderLat.value = String(network.latencyMs);
    sliderJit.value = String(network.jitterMs);
    sliderLoss.value = String(network.lossPct);
    const oneWayF = (network.latencyMs / SIM_STEP_MS).toFixed(1);
    valLat.textContent = `${network.latencyMs}ms (${oneWayF}f)`;
    valLat.title = `One-way ${network.latencyMs}ms (~${network.latencyMs * 2}ms RTT)`;
    valJit.textContent = `±${network.jitterMs}ms`;
    valLoss.textContent = `${network.lossPct}%`;
  }

  sliderLat.addEventListener('input', () => {
    network.configure({ latencyMs: Number(sliderLat.value) });
    syncSlidersFromNetwork();
  });
  sliderJit.addEventListener('input', () => {
    network.configure({ jitterMs: Number(sliderJit.value) });
    syncSlidersFromNetwork();
  });
  sliderLoss.addEventListener('input', () => {
    network.configure({ lossPct: Number(sliderLoss.value) });
    syncSlidersFromNetwork();
  });
  syncSlidersFromNetwork();

  // Network quick presets
  document.querySelectorAll('[data-net-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.getAttribute('data-net-preset');
      if (p === 'lan') network.configure({ latencyMs: 0, jitterMs: 0, lossPct: 0 });
      else if (p === 'good') network.configure({ latencyMs: 50, jitterMs: 10, lossPct: 1 });
      else if (p === 'demo') network.configure({ latencyMs: 120, jitterMs: 30, lossPct: 5 });
      else if (p === 'chaos') network.configure({ latencyMs: 185, jitterMs: 45, lossPct: 12 });
      syncSlidersFromNetwork();
    });
  });

  // Mode buttons
  const modeBtns = document.querySelectorAll('[data-mode]');
  function setMode(nextMode) {
    mode = nextMode;
    inputManager.setMode(mode);
    modeBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-mode') === mode));
    updateControlsLegend();
  }
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sharedSynth.unlock();
      setMode(btn.getAttribute('data-mode'));
    });
  });

  // Character matchup selector
  const matchupSel = document.getElementById('select-matchup');
  matchupSel.addEventListener('change', () => {
    const [c1, c2] = matchupSel.value.split(':');
    p1Char = c1;
    p2Char = c2;
    resetMatch();
  });

  // Reset button
  document.getElementById('btn-reset').addEventListener('click', () => {
    sharedSynth.unlock();
    resetMatch();
  });

  // Debug toggle button + F1 hotkey
  const btnDebug = document.getElementById('btn-debug');
  function setDebugVisible(v) {
    showDebug = Boolean(v);
    debugDrawer.classList.toggle('hidden', !showDebug);
    btnDebug.classList.toggle('active', showDebug);
  }
  btnDebug.addEventListener('click', () => setDebugVisible(!showDebug));
  setDebugVisible(showDebug);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'F1') {
      e.preventDefault();
      setDebugVisible(!showDebug);
    }
  });

  // Audio channel toggle
  const btnAudio = document.getElementById('btn-audio');
  function applyAudioChannel() {
    if (audioChannel === 'mute') {
      sharedSynth.setMuted(true);
      reconA.audio.setOutput({ audible: false, pan: 0 });
      reconB.audio.setOutput({ audible: false, pan: 0 });
      btnAudio.textContent = 'SFX: Mute';
    } else if (audioChannel === 'a') {
      sharedSynth.setMuted(false);
      reconA.audio.setOutput({ audible: true, pan: 0 });
      reconB.audio.setOutput({ audible: false, pan: 0 });
      btnAudio.textContent = 'SFX: Client A';
    } else if (audioChannel === 'b') {
      sharedSynth.setMuted(false);
      reconA.audio.setOutput({ audible: false, pan: 0 });
      reconB.audio.setOutput({ audible: true, pan: 0 });
      btnAudio.textContent = 'SFX: Client B';
    } else {
      sharedSynth.setMuted(false);
      reconA.audio.setOutput({ audible: true, pan: -0.75 });
      reconB.audio.setOutput({ audible: true, pan: 0.75 });
      btnAudio.textContent = 'SFX: Stereo A/B';
    }
  }
  btnAudio.addEventListener('click', () => {
    sharedSynth.unlock();
    const order = ['a', 'b', 'stereo', 'mute'];
    audioChannel = order[(order.indexOf(audioChannel) + 1) % order.length];
    applyAudioChannel();
  });
  applyAudioChannel();

  // Verify button
  document.getElementById('btn-verify').addEventListener('click', () => {
    pausedForVerify = true;
    startBrowserVerification(verifyOverlay, () => {
      pausedForVerify = false;
      resetMatch();
    });
  });

  function updateControlsLegend() {
    if (!controlsLegend) return;
    if (mode === 'demo') {
      controlsLegend.innerHTML =
        `<span><b>CPU vs CPU Demo</b> — KAZE (Rushdown) vs TETSUO (Armored Zoner)</span>` +
        `<span>Motions: <b>236</b> Gale/Plasma · <b>623</b> DP/Pillar · <b>214</b> Whirl/Ram · <b>236236+H</b> Super Art</span>` +
        `<span>Press <b>F1</b> for Hitboxes, Frame Data, Rollback Graph &amp; Event Log</span>`;
    } else if (mode === '2p') {
      controlsLegend.innerHTML =
        `<span><b class="p1-txt">P1 (Left):</b> WASD Move · F/G/H L/M/H · R Throw(L+M)</span>` +
        `<span><b class="p2-txt">P2 (Right):</b> Arrows Move · J/K/L (or ,/./, Num1-3) L/M/H · U Throw</span>` +
        `<span><b>Specials:</b> 236 / 623 / 214 + Atk · <b>Super (100%):</b> 236236+H or 236+M+H · <b>Guard:</b> Hold Back / Down-Back</span>`;
    } else {
      controlsLegend.innerHTML =
        `<span><b class="p1-txt">P1 Controls:</b> WASD Move · J/K/L (or F/G/H) Light/Med/Heavy · U (or R) Throw(L+M)</span>` +
        `<span><b>Specials:</b> 236 / 623 / 214 + L/M/H · <b>Super (100%):</b> 236236+H or 236+M+H</span>` +
        `<span><b>Guard:</b> Hold Back (High/Overhead) or Down-Back (High/Low) · <b>F1:</b> Debug</span>`;
    }
  }
  setMode(mode);

  // If ?verify=1, run verification immediately!
  if (query.verify) {
    startBrowserVerification(verifyOverlay, () => {
      pausedForVerify = false;
      resetMatch();
    });
  }

  // === MAIN 60FPS ANIMATION LOOP ===
  let lastNow = performance.now();
  let lastHudDom = 0;

  function tick(nowMs) {
    const dtMs = Math.min(48, Math.max(0, nowMs - lastNow));
    lastNow = nowMs;
    const dtFrames = dtMs / SIM_STEP_MS;

    if (!pausedForVerify) {
      // Gather live inputs per client (each client ONLY supplies its own local player!)
      const p1InputFn = () => (mode === 'demo' ? aiP1.decide(clientA.state) : inputManager.samplePlayer(0));
      const p2InputFn = () => (mode === '2p' ? inputManager.samplePlayer(1) : aiP2.decide(clientB.state));

      clientA.updateRealtime(nowMs, dtMs, p1InputFn);
      clientB.updateRealtime(nowMs, dtMs, p2InputFn);

      // Presentation reconcilers advance smoothly at 60fps even if sim micro-paces!
      reconA.vfx.tickVisual(clientA.state.frame, dtFrames);
      reconB.vfx.tickVisual(clientB.state.frame, dtFrames);
      reconA.superCin.syncWithSimState(clientA.state, dtFrames);
      reconB.superCin.syncWithSimState(clientB.state, dtFrames);

      // Render Client A canvas
      const camA = reconA.superCin.getCamera();
      renderStageBackground(ctxA, camA, clientA.state.frame);
      renderFightersAndWorld(ctxA, clientA.state, camA, reconA.vfx.getActiveEffects(), showDebug);
      renderSuperCutIn(ctxA, reconA.superCin.getCutInState(), showDebug);
      renderHud(ctxA, clientA.state, reconA.hud, clientA.getTelemetry(), lastCommonSynced);

      // Render Client B canvas
      const camB = reconB.superCin.getCamera();
      renderStageBackground(ctxB, camB, clientB.state.frame);
      renderFightersAndWorld(ctxB, clientB.state, camB, reconB.vfx.getActiveEffects(), showDebug);
      renderSuperCutIn(ctxB, reconB.superCin.getCutInState(), showDebug);
      renderHud(ctxB, clientB.state, reconB.hud, clientB.getTelemetry(), lastCommonSynced);

      // Network pulse visualizer
      drawNetworkWire(wireCanvas, network, nowMs, clientA, clientB);

      // Top status pills (throttled ~12Hz)
      if (nowMs - lastHudDom > 80) {
        lastHudDom = nowMs;
        const tA = clientA.getTelemetry();
        const tB = clientB.getTelemetry();
        if (syncPill) {
          syncPill.className = `sync-pill ${lastCommonSynced ? 'synced' : 'desync'}`;
          syncPill.textContent = lastCommonSynced
            ? `SYNC OK · #${formatHash(tA.lastConfirmedHash)}`
            : 'SYNC CHECK!';
        }
        if (netPolicyPill) {
          netPolicyPill.textContent =
            `Delay A:${tA.inputDelay}f / B:${tB.inputDelay}f · ` +
            `RB A:${tA.totalRollbacks}(max ${tA.maxRollbackDepth}f) / B:${tB.totalRollbacks}(max ${tB.maxRollbackDepth}f) · ` +
            `Pace ${tA.effectiveHz.toFixed(0)}Hz`;
        }
      }

      if (showDebug) {
        debugPanel.update(clientA, clientB, reconA, reconB, nowMs);
      }
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
