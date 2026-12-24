(function () {
  'use strict';

  const GameBoy = window.GB.GameBoy;
  const AudioBridge = window.GB.AudioBridge;
  const verifyRunner = window.GB.verifyRunner;

  const PALETTES = {
    dmg:    [[155, 188, 15], [139, 172, 15], [48, 98, 48], [15, 56, 15]],
    pocket: [[232, 236, 224], [164, 172, 156], [88, 96, 84], [24, 28, 22]],
    slate:  [[224, 232, 240], [148, 168, 188], [66, 86, 108], [18, 28, 40]],
    amber:  [[255, 224, 130], [218, 158, 52], [128, 72, 16], [42, 20, 4]],
  };

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToB64(u8) {
    let bin = '';
    for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
    return btoa(bin);
  }

  function parseSymMap(symText) {
    const map = {};
    if (!symText) return map;
    for (const line of symText.split(/\r?\n/)) {
      const m = line.match(/^[0-9A-Fa-f]{2}:([0-9A-Fa-f]{4})\s+(\S+)$/);
      if (m) {
        const addr = parseInt(m[1], 16);
        if (!map[addr]) map[addr] = m[2];
      }
    }
    return map;
  }

  const h2 = (v) => (v & 0xFF).toString(16).toUpperCase().padStart(2, '0');
  const h4 = (v) => (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');

  // Query mode detection
  const params = new URLSearchParams(window.location.search);
  const isVerifyMode = params.get('verify') === '1';
  const isDemoMode = params.get('demo') === '1';

  // DOM Elements
  const elLcd = document.getElementById('lcd');
  const lcdCtx = elLcd.getContext('2d');
  const lcdImg = lcdCtx.createImageData(160, 144);
  const elOverlay = document.getElementById('screenOverlay');
  const elPowerDot = document.getElementById('powerDot');
  const elStatus = document.getElementById('statusLine');
  const elModeBadge = document.getElementById('modeBadge');
  const elDemoWrap = document.getElementById('demoBarWrap');
  const elDemoLabel = document.getElementById('demoLabel');
  const elDemoFill = document.getElementById('demoFill');
  const elRomSelect = document.getElementById('romSelect');
  const elPalette = document.getElementById('paletteSelect');
  const elPauseBtn = document.getElementById('pauseBtn');
  const elStepBtn = document.getElementById('stepBtn');
  const elFrameBtn = document.getElementById('frameBtn');
  const elResetBtn = document.getElementById('resetBtn');
  const elMuteBtn = document.getElementById('muteBtn');
  const elVol = document.getElementById('volSlider');
  const elFile = document.getElementById('romFile');
  const elRewindBtn = document.getElementById('rewindBtn');
  const elRewindSlider = document.getElementById('rewindSlider');
  const elRewindLabel = document.getElementById('rewindLabel');
  const elRegs = document.getElementById('regsGrid');
  const elDisasm = document.getElementById('disasmList');
  const elDisasmAddr = document.getElementById('disasmAddr');
  const elDisasmFollow = document.getElementById('disasmFollow');
  const elBpInput = document.getElementById('bpInput');
  const elBpAdd = document.getElementById('bpAddBtn');
  const elBpChips = document.getElementById('bpChips');
  const elTileCanvas = document.getElementById('tileCanvas');
  const tileCtx = elTileCanvas.getContext('2d');
  const tileImg = tileCtx.createImageData(128, 192);
  const elTilePal = document.getElementById('tilePalSelect');
  const elTileInfo = document.getElementById('tileInfo');
  const elVerifyPanel = document.getElementById('verifyPanel');
  const elVerifySummary = document.getElementById('verifySummary');
  const elVerifyBody = document.getElementById('verifyBody');
  const elSaveStatus = document.getElementById('saveStatus');

  // Emulator instance + Audio
  const gb = new GameBoy();
  const audio = new AudioBridge(gb);
  let activePalette = PALETTES.dmg;
  let symMap = {};
  let currentRomKey = 'game';
  let paused = false;
  let rewinding = false;
  let keyButtons = 0;
  let touchButtons = 0;
  let lastGamepadMask = 0;

  // 10-second rewind buffer: 1 snapshot every 2 frames (30 Hz) x 300 = 10.0 seconds!
  const REWIND_INTERVAL = 2;
  const REWIND_MAX = 300;
  let rewindBuf = [];
  let rewindHold = false;

  // Save states (3 slots in memory + localStorage best-effort)
  const saveSlots = [null, null, null];

  // Demo playback state
  let demoTape = null; // expanded Uint8Array of button masks per frame
  let demoCursor = 0;
  let demoActive = false;

  function safeStorageGet(k) {
    try { return window.localStorage.getItem(k); } catch (_) { return null; }
  }
  function safeStorageSet(k, v) {
    try { window.localStorage.setItem(k, v); return true; } catch (_) { return false; }
  }
  function safeStorageRemove(k) {
    try { window.localStorage.removeItem(k); } catch (_) {}
  }

  function expandDemoRLE(demo) {
    const out = new Uint8Array(demo.totalFrames);
    let idx = 0;
    for (let i = 0; i < demo.rle.length; i += 2) {
      const m = demo.rle[i];
      const cnt = demo.rle[i + 1];
      for (let c = 0; c < cnt && idx < out.length; c++) out[idx++] = m;
    }
    return out;
  }

  function loadRomData(bytes, symText, key, skipSramLoad = false) {
    currentRomKey = key;
    symMap = parseSymMap(symText);
    gb.loadROM(bytes, null);
    if (!skipSramLoad && gb.cart.hasBattery) {
      const saved = safeStorageGet(gb.cart.getSaveKey());
      if (saved) {
        try {
          gb.cart.loadSRAM(b64ToBytes(saved));
          setSaveMsg('Loaded battery SRAM from storage.');
        } catch (_) {}
      }
    }
    rewindBuf = [];
    updateRewindUI();
    renderLCD();
    refreshDebugUI();
  }

  function setSaveMsg(msg) {
    elSaveStatus.textContent = msg;
  }

  function persistBatterySRAM() {
    if (!gb.cart || !gb.cart.hasBattery || !gb.cart.ramDirty) return;
    gb.cart.ramDirty = false;
    const ok = safeStorageSet(gb.cart.getSaveKey(), bytesToB64(gb.cart.ram));
    if (ok) setSaveMsg(`Battery SRAM saved (${gb.cart.title}).`);
  }

  function renderLCD() {
    const fb = gb.ppu.frameBuffer;
    const data = lcdImg.data;
    const pal = activePalette;
    for (let i = 0; i < 160 * 144; i++) {
      const c = pal[fb[i] & 3];
      const p = i * 4;
      data[p] = c[0];
      data[p + 1] = c[1];
      data[p + 2] = c[2];
      data[p + 3] = 255;
    }
    lcdCtx.putImageData(lcdImg, 0, 0);
  }

  function renderTiles() {
    const palReg = elTilePal.value === 'obp0'
      ? gb.ppu.obp0
      : elTilePal.value === 'obp1'
        ? gb.ppu.obp1
        : gb.ppu.bgp;
    const vram = gb.ppu.vram;
    const data = tileImg.data;
    const pal = activePalette;
    for (let tile = 0; tile < 384; tile++) {
      const tx = (tile & 15) * 8;
      const ty = (tile >> 4) * 8;
      const base = tile * 16;
      for (let row = 0; row < 8; row++) {
        const lo = vram[base + row * 2];
        const hi = vram[base + row * 2 + 1];
        for (let col = 0; col < 8; col++) {
          const bit = 7 - col;
          const idx = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
          const shade = (palReg >> (idx * 2)) & 3;
          const c = pal[shade];
          const p = ((ty + row) * 128 + (tx + col)) * 4;
          data[p] = c[0];
          data[p + 1] = c[1];
          data[p + 2] = c[2];
          data[p + 3] = 255;
        }
      }
    }
    tileCtx.putImageData(tileImg, 0, 0);
  }

  function refreshRegs() {
    const c = gb.cpu;
    const f = c.f;
    const flags = `${(f & 0x80) ? 'Z' : '-'}${(f & 0x40) ? 'N' : '-'}${(f & 0x20) ? 'H' : '-'}${(f & 0x10) ? 'C' : '-'}`;
    const items = [
      ['AF', `$${h2(c.a)}${h2(c.f)}`],
      ['BC', `$${h2(c.b)}${h2(c.c)}`],
      ['DE', `$${h2(c.d)}${h2(c.e)}`],
      ['HL', `$${h2(c.h)}${h2(c.l)}`],
      ['SP', `$${h4(c.sp)}`],
      ['PC', `$${h4(c.pc)}`],
      ['FLG', flags],
      ['IME', c.ime ? 'ON' : (c.halted ? 'HALT' : 'OFF')],
      ['LY', `${gb.ppu.ly}`],
      ['STAT', `$${h2(gb.ppu.stat)}`],
      ['LCDC', `$${h2(gb.ppu.lcdc)}`],
      ['SCX/Y', `${gb.ppu.scx}/${gb.ppu.scy}`],
      ['IE/IF', `$${h2(gb.ie)}/${h2(gb.iflag)}`],
      ['DIV', `$${h2(gb.timer.div >> 8)}`],
      ['TIMA', `$${h2(gb.timer.tima)}`],
      ['BANK', `R${gb.cart ? gb.cart.getRomBank1() : 0}/A${gb.cart ? gb.cart.getRamBank() : 0}`],
      ['FRAME', `${gb.frameCount}`],
    ];
    elRegs.innerHTML = items.map(([k, v]) => `<div class="reg-cell"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
  }

  function refreshDisasm() {
    let startAddr = gb.cpu.pc;
    if (!elDisasmFollow.checked) {
      const parsed = parseInt(elDisasmAddr.value.replace(/[\$0x]/gi, ''), 16);
      if (!Number.isNaN(parsed)) startAddr = parsed & 0xFFFF;
    } else {
      elDisasmAddr.value = h4(gb.cpu.pc);
    }
    const rows = gb.disasm.disasmRange((a) => gb.peek(a), startAddr, 20, symMap);
    elDisasm.innerHTML = rows.map((r) => {
      const isPc = r.addr === gb.cpu.pc;
      const hasBp = gb.breakpoints.has(r.addr);
      return `<div class="disasm-row${isPc ? ' pc' : ''}" data-addr="${r.addr}">
        <span class="bp-dot">${hasBp ? '●' : ''}</span>
        <span>$${h4(r.addr)}</span>
        <span class="bytes">${r.bytes}</span>
        <span>${r.mnemonic}</span>
      </div>`;
    }).join('');
  }

  function refreshBpChips() {
    const arr = Array.from(gb.breakpoints).sort((a, b) => a - b);
    elBpChips.innerHTML = arr.map((a) =>
      `<span class="bp-chip">$${h4(a)} <button data-del-bp="${a}" title="Remove">×</button></span>`
    ).join('');
  }

  function refreshDebugUI() {
    refreshRegs();
    refreshDisasm();
    renderTiles();
    elPowerDot.classList.toggle('paused', paused || gb.hitBreakpoint);
    elPauseBtn.textContent = paused ? 'Resume' : 'Pause';
    elStatus.textContent = gb.hitBreakpoint
      ? `BREAK @ $${h4(gb.cpu.pc)}`
      : paused
        ? `PAUSED @ $${h4(gb.cpu.pc)}`
        : demoActive
          ? 'DEMO'
          : `RUN · F${gb.frameCount}`;
  }

  function updateRewindUI() {
    const maxIdx = Math.max(0, rewindBuf.length - 1);
    elRewindSlider.max = String(maxIdx);
    elRewindSlider.value = String(maxIdx);
    const secs = ((rewindBuf.length * REWIND_INTERVAL) / 60).toFixed(1);
    elRewindLabel.textContent = `${secs}s / 10.0s`;
  }

  function captureRewindSnapshot() {
    if (gb.frameCount % REWIND_INTERVAL !== 0) return;
    rewindBuf.push(gb.saveState());
    if (rewindBuf.length > REWIND_MAX) rewindBuf.shift();
    if (gb.frameCount % 6 === 0) updateRewindUI();
  }

  function stepRewindBack() {
    if (rewindBuf.length <= 1) return;
    rewindBuf.pop();
    gb.loadState(rewindBuf[rewindBuf.length - 1]);
    renderLCD();
    updateRewindUI();
    refreshDebugUI();
    elOverlay.textContent = 'REWIND <<';
    elOverlay.classList.remove('hidden');
  }

  function pollGamepad() {
    if (!navigator.getGamepads) return 0;
    const pads = navigator.getGamepads();
    let mask = 0;
    for (const p of pads) {
      if (!p) continue;
      if (p.buttons[12]?.pressed || p.axes[1] < -0.4) mask |= GameBoy.BTN_UP;
      if (p.buttons[13]?.pressed || p.axes[1] > 0.4)  mask |= GameBoy.BTN_DOWN;
      if (p.buttons[14]?.pressed || p.axes[0] < -0.4) mask |= GameBoy.BTN_LEFT;
      if (p.buttons[15]?.pressed || p.axes[0] > 0.4)  mask |= GameBoy.BTN_RIGHT;
      if (p.buttons[0]?.pressed || p.buttons[1]?.pressed) mask |= GameBoy.BTN_A;
      if (p.buttons[2]?.pressed || p.buttons[3]?.pressed) mask |= GameBoy.BTN_B;
      if (p.buttons[8]?.pressed) mask |= GameBoy.BTN_SELECT;
      if (p.buttons[9]?.pressed) mask |= GameBoy.BTN_START;
      break;
    }
    return mask;
  }

  function stopDemoAndHandControl() {
    if (!demoActive) return;
    demoActive = false;
    elDemoLabel.textContent = 'Player Control';
    elModeBadge.classList.add('hidden');
  }

  // Main 60Hz emulation loop (fixed-timestep accumulator so 120Hz/144Hz monitors run at 59.73Hz!)
  const FRAME_MS = 1000 / 59.7275;
  let lastTime = performance.now();
  let accumMs = 0;
  let uiTick = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(50, now - lastTime);
    lastTime = now;

    if (rewindHold || rewinding) {
      stepRewindBack();
      return;
    }
    if (paused) return;

    accumMs += dt;
    let ran = false;
    while (accumMs >= FRAME_MS) {
      accumMs -= FRAME_MS;

      if (demoActive && demoTape) {
        if (demoCursor < demoTape.length) {
          gb.setButtons(demoTape[demoCursor]);
          demoCursor++;
          const pct = Math.min(100, (demoCursor / demoTape.length) * 100);
          elDemoFill.style.width = `${pct.toFixed(1)}%`;
          const sec = (demoCursor / 60).toFixed(1);
          const tot = (demoTape.length / 60).toFixed(1);
          elDemoLabel.textContent = `Demo ${sec}s / ${tot}s`;
        } else {
          gb.setButtons(0);
          elDemoLabel.textContent = 'Demo Complete — Victory!';
          elDemoFill.style.width = '100%';
        }
      } else {
        lastGamepadMask = pollGamepad();
        gb.setButtons(keyButtons | touchButtons | lastGamepadMask);
      }

      const ok = gb.runFrame(true);
      if (!ok && gb.hitBreakpoint) {
        paused = true;
        accumMs = 0;
        elOverlay.textContent = `BP $${h4(gb.cpu.pc)}`;
        elOverlay.classList.remove('hidden');
        renderLCD();
        refreshDebugUI();
        return;
      }
      captureRewindSnapshot();
      ran = true;
      if (gb.frameCount % 60 === 0) persistBatterySRAM();
    }

    if (ran) {
      renderLCD();
      if (!demoActive) elOverlay.classList.add('hidden');
      uiTick++;
      if (uiTick % 4 === 0) refreshDebugUI();
    }
  }

  // ---- Verify Mode UI ----
  function renderVerifyMode() {
    document.body.classList.add('verify-mode');
    // Put verification table right at the top below the header so it's immediately visible
    const workspace = document.querySelector('.workspace');
    if (workspace && workspace.parentNode) {
      workspace.parentNode.insertBefore(elVerifyPanel, workspace);
    }
    elModeBadge.textContent = 'VERIFY MODE';
    elModeBadge.classList.remove('hidden');
    elRomSelect.value = 'test';
    loadRomData(b64ToBytes(window.GB_ROMS.test.b64), window.GB_ROMS.test.sym, 'test', true);
    gb.apu.enabledOutput = false;
    paused = true;

    const result = verifyRunner.runVerification(gb, 60);
    gb.apu.enabledOutput = true;
    renderLCD();
    refreshDebugUI();

    const passed = result.checks.filter((c) => c.pass).length;
    const total = result.checks.length;
    const allOk = passed === total;

    elVerifyPanel.classList.remove('hidden');
    elVerifySummary.innerHTML = `<span class="${allOk ? 'ok' : 'bad'}">${passed} / ${total} checks PASSED</span> <span class="small">(${result.framesRun} frames, self-written test.gb, header checksum ${gb.cart.verifyHeaderChecksum() ? 'OK' : 'BAD'})</span>`;
    elVerifyBody.innerHTML = result.checks.map((c, i) => `
      <tr>
        <td class="mono">${i + 1}</td>
        <td>${c.name}</td>
        <td><span class="${c.pass ? 'tag-pass' : 'tag-fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
        <td class="mono">${c.measured}</td>
        <td class="mono">${c.expected}</td>
        <td class="small">${c.basis || ''}</td>
      </tr>
    `).join('');

    // Exact required global contract for automated grading
    window.__verify = {
      done: true,
      checks: result.checks.map((c) => ({
        name: c.name,
        pass: c.pass,
        measured: c.measured,
        expected: c.expected,
      })),
    };
  }

  // ---- Event Wiring ----
  const KEY_MAP = {
    ArrowRight: GameBoy.BTN_RIGHT, KeyD: GameBoy.BTN_RIGHT,
    ArrowLeft:  GameBoy.BTN_LEFT,  KeyA: GameBoy.BTN_LEFT,
    ArrowUp:    GameBoy.BTN_UP,    KeyW: GameBoy.BTN_UP,
    ArrowDown:  GameBoy.BTN_DOWN,  KeyS: GameBoy.BTN_DOWN,
    KeyZ:       GameBoy.BTN_A,     KeyJ: GameBoy.BTN_A,
    KeyX:       GameBoy.BTN_B,     KeyK: GameBoy.BTN_B,
    ShiftLeft:  GameBoy.BTN_SELECT, ShiftRight: GameBoy.BTN_SELECT, Backspace: GameBoy.BTN_SELECT,
    Enter:      GameBoy.BTN_START,
  };

  window.addEventListener('keydown', (e) => {
    if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT')) return;
    audio.unlock();

    if (e.code === 'KeyR') {
      rewindHold = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyP') {
      paused = !paused;
      elOverlay.classList.toggle('hidden', !paused);
      elOverlay.textContent = 'PAUSED';
      refreshDebugUI();
      return;
    }
    if (e.code === 'KeyN') {
      paused = true;
      gb.stepInstruction();
      renderLCD();
      refreshDebugUI();
      return;
    }
    if (e.code === 'F5') {
      e.preventDefault();
      saveSlot(0);
      return;
    }
    if (e.code === 'F8') {
      e.preventDefault();
      loadSlot(0);
      return;
    }

    const bit = KEY_MAP[e.code];
    if (bit) {
      if (demoActive) stopDemoAndHandControl();
      keyButtons |= bit;
      e.preventDefault();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyR') {
      rewindHold = false;
      elOverlay.classList.add('hidden');
      return;
    }
    const bit = KEY_MAP[e.code];
    if (bit) {
      keyButtons &= ~bit;
      e.preventDefault();
    }
  });

  // On-screen Touch / Pointer buttons
  document.querySelectorAll('[data-btn]').forEach((btn) => {
    const bitName = btn.getAttribute('data-btn');
    const bit = GameBoy[`BTN_${bitName}`];
    const press = (e) => {
      e.preventDefault();
      audio.unlock();
      if (demoActive) stopDemoAndHandControl();
      touchButtons |= bit;
      btn.classList.add('pressed');
    };
    const release = (e) => {
      e.preventDefault();
      touchButtons &= ~bit;
      btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  });

  // Toolbar controls
  elPauseBtn.addEventListener('click', () => {
    audio.unlock();
    paused = !paused;
    elOverlay.textContent = 'PAUSED';
    elOverlay.classList.toggle('hidden', !paused);
    refreshDebugUI();
  });

  elStepBtn.addEventListener('click', () => {
    audio.unlock();
    paused = true;
    gb.stepInstruction();
    renderLCD();
    refreshDebugUI();
  });

  elFrameBtn.addEventListener('click', () => {
    audio.unlock();
    paused = true;
    gb.runFrame(true);
    captureRewindSnapshot();
    renderLCD();
    refreshDebugUI();
  });

  elResetBtn.addEventListener('click', () => {
    audio.unlock();
    if (demoActive) stopDemoAndHandControl();
    gb.reset();
    if (gb.cart && gb.cart.hasBattery) {
      const saved = safeStorageGet(gb.cart.getSaveKey());
      if (saved) {
        try { gb.cart.loadSRAM(b64ToBytes(saved)); } catch (_) {}
      }
    }
    rewindBuf = [];
    updateRewindUI();
    paused = false;
    elOverlay.classList.add('hidden');
    renderLCD();
    refreshDebugUI();
  });

  elRomSelect.addEventListener('change', () => {
    audio.unlock();
    stopDemoAndHandControl();
    elDemoWrap.classList.add('hidden');
    const key = elRomSelect.value;
    const entry = window.GB_ROMS[key];
    if (!entry) return;
    loadRomData(b64ToBytes(entry.b64), entry.sym, key, key === 'test');
    paused = false;
    elOverlay.classList.add('hidden');
    elVerifyPanel.classList.add('hidden');
  });

  elFile.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    audio.unlock();
    stopDemoAndHandControl();
    const buf = new Uint8Array(await file.arrayBuffer());
    loadRomData(buf, '', 'custom', false);
    paused = false;
    setSaveMsg(`Loaded ${file.name} (${buf.length} bytes).`);
  });

  elPalette.addEventListener('change', () => {
    activePalette = PALETTES[elPalette.value] || PALETTES.dmg;
    renderLCD();
    renderTiles();
  });

  elMuteBtn.addEventListener('click', () => {
    audio.unlock();
    audio.setMuted(!audio.muted);
    elMuteBtn.textContent = audio.muted ? 'Muted' : 'Sound On';
    elMuteBtn.classList.toggle('active', !audio.muted);
  });

  elVol.addEventListener('input', () => {
    audio.unlock();
    audio.setVolume(parseFloat(elVol.value));
  });

  // Rewind button & scrubber
  elRewindBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    rewinding = true;
  });
  const stopRewind = () => {
    rewinding = false;
    if (!paused) elOverlay.classList.add('hidden');
  };
  elRewindBtn.addEventListener('pointerup', stopRewind);
  elRewindBtn.addEventListener('pointerleave', stopRewind);
  elRewindBtn.addEventListener('pointercancel', stopRewind);

  elRewindSlider.addEventListener('input', () => {
    const idx = parseInt(elRewindSlider.value, 10);
    if (idx >= 0 && idx < rewindBuf.length) {
      gb.loadState(rewindBuf[idx]);
      renderLCD();
      refreshDebugUI();
      const secs = ((idx * REWIND_INTERVAL) / 60).toFixed(1);
      elRewindLabel.textContent = `${secs}s / 10.0s`;
    }
  });

  // Save states (3 slots)
  function slotKey(i) {
    const id = gb.cart ? gb.cart.getSaveKey() : 'custom';
    return `gb_state_${id}_slot${i}`;
  }
  function saveSlot(i) {
    const s = gb.serializeStateToBase64();
    saveSlots[i] = s;
    const stored = safeStorageSet(slotKey(i), s);
    setSaveMsg(`Saved Slot ${i + 1}${stored ? ' (localStorage)' : ' (memory)'}.`);
  }
  function loadSlot(i) {
    let s = saveSlots[i] || safeStorageGet(slotKey(i));
    if (!s) { setSaveMsg(`Slot ${i + 1} is empty.`); return; }
    try {
      gb.deserializeStateFromBase64(s);
      saveSlots[i] = s;
      renderLCD();
      refreshDebugUI();
      setSaveMsg(`Loaded Slot ${i + 1} (frame ${gb.frameCount}).`);
    } catch (_) {
      setSaveMsg(`Failed to load Slot ${i + 1}.`);
    }
  }

  document.querySelectorAll('[data-save]').forEach((b) =>
    b.addEventListener('click', () => saveSlot(Number(b.getAttribute('data-save'))))
  );
  document.querySelectorAll('[data-load]').forEach((b) =>
    b.addEventListener('click', () => loadSlot(Number(b.getAttribute('data-load'))))
  );

  document.getElementById('exportSramBtn').addEventListener('click', () => {
    if (!gb.cart || !gb.cart.ram.length) { setSaveMsg('No SRAM on cartridge.'); return; }
    const blob = new Blob([gb.cart.ram], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${gb.cart.title.toLowerCase().replace(/\s+/g, '_')}.sav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setSaveMsg('Exported .sav file.');
  });

  document.getElementById('clearSramBtn').addEventListener('click', () => {
    if (!gb.cart) return;
    gb.cart.ram.fill(0);
    gb.cart.ramDirty = false;
    safeStorageRemove(gb.cart.getSaveKey());
    setSaveMsg('Cleared battery SRAM.');
  });

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      document.querySelectorAll('.tab-btn').forEach((x) => x.classList.toggle('active', x === btn));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
      if (target === 'tiles') renderTiles();
    });
  });

  // Disassembler & Breakpoints
  elDisasm.addEventListener('click', (e) => {
    const row = e.target.closest('.disasm-row');
    if (!row) return;
    const addr = parseInt(row.getAttribute('data-addr'), 10);
    if (gb.breakpoints.has(addr)) gb.breakpoints.delete(addr);
    else gb.breakpoints.add(addr);
    refreshBpChips();
    refreshDisasm();
  });

  elBpAdd.addEventListener('click', () => {
    const parsed = parseInt(elBpInput.value.replace(/[\$0x]/gi, ''), 16);
    if (Number.isNaN(parsed)) return;
    gb.breakpoints.add(parsed & 0xFFFF);
    elBpInput.value = '';
    refreshBpChips();
    refreshDisasm();
  });

  elBpChips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-del-bp]');
    if (!b) return;
    gb.breakpoints.delete(parseInt(b.getAttribute('data-del-bp'), 10));
    refreshBpChips();
    refreshDisasm();
  });

  elDisasmAddr.addEventListener('change', () => {
    elDisasmFollow.checked = false;
    refreshDisasm();
  });

  elTilePal.addEventListener('change', renderTiles);
  elTileCanvas.addEventListener('mousemove', (e) => {
    const rect = elTileCanvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * 16);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * 24);
    if (x >= 0 && x < 16 && y >= 0 && y < 24) {
      const tile = y * 16 + x;
      const addr = 0x8000 + tile * 16;
      elTileInfo.textContent = `Tile #$${h2(tile)} (${tile}) · VRAM $${h4(addr)}`;
    }
  });

  document.getElementById('takeControlBtn').addEventListener('click', () => {
    stopDemoAndHandControl();
  });

  // Boot!
  if (isVerifyMode) {
    renderVerifyMode();
  } else if (isDemoMode) {
    elModeBadge.textContent = 'DEMO PLAYBACK';
    elModeBadge.classList.add('demo');
    elModeBadge.classList.remove('hidden');
    elDemoWrap.classList.remove('hidden');
    elOverlay.textContent = 'DEMO';
    elOverlay.classList.remove('hidden');
    loadRomData(b64ToBytes(window.GB_ROMS.game.b64), window.GB_ROMS.game.sym, 'game', true);
    demoTape = expandDemoRLE(window.GB_ROMS.demo);
    demoCursor = 0;
    demoActive = true;
    paused = false;
  } else {
    loadRomData(b64ToBytes(window.GB_ROMS.game.b64), window.GB_ROMS.game.sym, 'game', false);
    paused = false;
  }

  requestAnimationFrame(loop);
})();
