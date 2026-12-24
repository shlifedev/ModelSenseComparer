// Main application controller: connects WebGL2 RadianceEngine, DungeonGame,
// Sandbox drawing tools, Ground Truth Comparison, Cascade Debug viewer, and ?verify=1.

(() => {
  const params = new URLSearchParams(window.location.search);
  const startSandbox = params.get('sandbox') === '1';
  const startDemo = params.get('demo') === '1';
  const startVerify = params.get('verify') === '1';

  const canvas = document.getElementById('gl-canvas');
  let engine;
  try {
    engine = new RadianceEngine(canvas);
  } catch (err) {
    const box = document.getElementById('webgl-error');
    box.classList.remove('hidden');
    box.textContent = err.message;
    console.error(err);
    return;
  }

  // Expose minimal handle for debugging/inspection
  window.__engine = engine;

  // UI elements
  const titleScreen = document.getElementById('title-screen');
  const victoryOverlay = document.getElementById('victory-overlay');
  const roomBadge = document.getElementById('room-badge');
  const roomGoal = document.getElementById('room-goal');
  const roomBanner = document.getElementById('room-banner');
  const botBadge = document.getElementById('bot-badge');
  const heldIndicator = document.getElementById('held-indicator');
  const heldDot = document.getElementById('held-dot');
  const heldText = document.getElementById('held-text');
  const statFps = document.getElementById('stat-fps');
  const statMs = document.getElementById('stat-ms');
  const statLights = document.getElementById('stat-lights');
  const hudHint = document.getElementById('hud-hint');
  const sensorReadout = document.getElementById('sensor-readout');

  const sandboxPanel = document.getElementById('sandbox-panel');
  const inspectorPanel = document.getElementById('inspector-panel');
  const compareSection = document.getElementById('compare-section');
  const cascadeSection = document.getElementById('cascade-section');
  const compareLabels = document.getElementById('compare-labels');
  const compareRightLabel = document.getElementById('compare-right-label');
  const verifyPanel = document.getElementById('verify-panel');

  const btnModeGame = document.getElementById('btn-mode-game');
  const btnModeSandbox = document.getElementById('btn-mode-sandbox');
  const btnModeDemo = document.getElementById('btn-mode-demo');
  const btnCompare = document.getElementById('btn-compare');
  const btnDebug = document.getElementById('btn-debug');
  const btnVerify = document.getElementById('btn-verify');
  const btnMute = document.getElementById('btn-mute');

  // App state
  let mode = 'game'; // 'game' | 'sandbox' | 'demo' | 'verify'
  let viewMode = 0;  // 0=final, 1=split, 2=diff, 3=reference, 4=cascade
  let splitX = 0.5;
  let debugCascade = 0;
  let debugSubMode = 0;
  let refRays = 256;
  let inspectorOpen = false;
  let pausedForTitle = !startSandbox && !startDemo && !startVerify;

  // Sandbox scene state
  let sbWalls = [];
  let sbLights = [];
  let sbFireflies = [];
  let sbTool = 'wall';
  let sbBrushSize = 14;
  let sbLightPower = 4.0;
  let sbDrawing = false;
  let sbLastPos = null;
  let sbActivePreset = 'cornell';

  // Active verify preview scene (when inspecting ?verify=1 scenes)
  let verifyScene = null;

  const SWATCHES = [
    { hex: '#f04030', rgb: [0.88, 0.16, 0.12] },
    { hex: '#38d664', rgb: [0.16, 0.80, 0.28] },
    { hex: '#3a78f2', rgb: [0.16, 0.36, 0.88] },
    { hex: '#f2b840', rgb: [0.86, 0.64, 0.20] },
    { hex: '#d44cf0', rgb: [0.76, 0.24, 0.82] },
    { hex: '#3de0f0', rgb: [0.18, 0.80, 0.86] },
    { hex: '#dcd9d0', rgb: [0.82, 0.81, 0.78] },
    { hex: '#484852', rgb: [0.24, 0.24, 0.28] },
  ];
  let sbColor = SWATCHES[0].rgb.slice();
  document.getElementById('color-label').textContent = SWATCHES[0].hex;

  // Banner helper
  let bannerTimeout = null;
  function clearBanner() {
    if (bannerTimeout) { clearTimeout(bannerTimeout); bannerTimeout = null; }
    roomBanner.classList.remove('show');
  }
  function showBanner(text) {
    roomBanner.textContent = text;
    roomBanner.classList.add('show');
    if (bannerTimeout) clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => roomBanner.classList.remove('show'), 2200);
  }

  // Dungeon game instance
  const game = new DungeonGame({
    onRoomChange: (room, idx, total) => {
      roomBadge.textContent = `방 ${idx + 1} / ${total}`;
      roomGoal.textContent = room.goal;
      showBanner(room.name);
      engine.resetBounceHistory();
      if (viewMode === 1 || viewMode === 2 || viewMode === 3) {
        engine.hasReference = false;
      }
    },
    onVictory: (elapsed, hits) => {
      document.getElementById('victory-stats').textContent =
        `클리어 시간 ${elapsed.toFixed(1)}초 · 피격 ${hits}회 · Radiance Cascades 실시간 판정`;
      if (!game.botActive) {
        victoryOverlay.classList.remove('hidden');
      } else {
        showBanner(`봇 데모 완주! (${elapsed.toFixed(1)}초)`);
      }
    },
  });
  window.__game = game;

  // Helpers to fetch current scene geometry in top-down world coords
  function getCurrentScene(time) {
    if (mode === 'verify' && verifyScene) {
      return { walls: verifyScene.walls, lights: verifyScene.lights, isGame: false };
    }
    if (mode === 'sandbox') {
      const lights = sbLights.slice();
      for (let i = 0; i < sbFireflies.length; i++) {
        const f = sbFireflies[i];
        lights.push({
          type: 'disk',
          x: f.bx + Math.sin(time * f.fx + f.ph) * f.ax,
          y: f.by + Math.cos(time * f.fy + f.ph * 1.3) * f.ay,
          r: f.r,
          color: f.color,
        });
      }
      return { walls: sbWalls, lights, isGame: false };
    }
    return {
      walls: game.getWalls(),
      lights: game.getLights(time),
      isGame: true,
    };
  }

  function loadPreset(presetId) {
    const p = Levels.SANDBOX_PRESETS.find((x) => x.id === presetId) || Levels.SANDBOX_PRESETS[0];
    sbActivePreset = p.id;
    sbWalls = p.walls.map((w) => ({ ...w }));
    sbLights = p.lights.map((l) => ({ ...l }));
    sbFireflies = p.animatedFireflies ? Levels.createFireflies(p.animatedFireflies, 2026) : [];
    engine.resetBounceHistory();
    engine.hasReference = false;
    roomGoal.textContent = `샌드박스 — ${p.name}`;
    document.querySelectorAll('#preset-buttons .btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.preset === p.id);
    });
    if (viewMode === 1 || viewMode === 2 || viewMode === 3) {
      recomputeGT();
    }
  }

  function setMode(newMode) {
    mode = newMode;
    pausedForTitle = false;
    titleScreen.classList.add('hidden');
    victoryOverlay.classList.add('hidden');

    btnModeGame.classList.toggle('active', mode === 'game');
    btnModeSandbox.classList.toggle('active', mode === 'sandbox');
    btnModeDemo.classList.toggle('active', mode === 'demo');
    btnVerify.classList.toggle('active', mode === 'verify');

    sandboxPanel.classList.toggle('hidden', mode !== 'sandbox');
    botBadge.classList.toggle('hidden', mode !== 'demo');
    verifyPanel.classList.toggle('hidden', mode !== 'verify');
    sensorReadout.classList.toggle('hidden', mode !== 'game' && mode !== 'demo');

    if (mode === 'game') {
      game.setBotActive(false);
      game.loadRoom(0, false);
      hudHint.innerHTML = '<kbd>WASD</kbd>/<kbd>화살표</kbd> 이동 · <kbd>E</kbd>/<kbd>Space</kbd> 등불 들기/놓기 · <kbd>R</kbd> 재시작 · <kbd>M</kbd> 소리';
      setViewMode(0);
    } else if (mode === 'demo') {
      game.loadRoom(0, false);
      game.setBotActive(true);
      hudHint.innerHTML = '자율 봇이 5개 방의 빛 규칙을 실시간 GPU 판정으로 통과하는 중입니다';
      setViewMode(0);
    } else if (mode === 'sandbox') {
      clearBanner();
      game.setBotActive(false);
      roomBadge.textContent = '샌드박스';
      heldIndicator.classList.add('hidden');
      loadPreset(sbActivePreset);
      hudHint.innerHTML = '좌클릭 드래그로 벽/광원 그리기 · <kbd>나란히</kbd>/<kbd>차이</kbd>로 기준 화면과 비교';
      setViewMode(0);
    } else if (mode === 'verify') {
      clearBanner();
      game.setBotActive(false);
      roomBadge.textContent = '검증 모드';
      roomGoal.textContent = '자동 검증 실행 중...';
      heldIndicator.classList.add('hidden');
      hudHint.innerHTML = '정해진 장면 3개의 오차, 밀실 빛샘, 1 vs 1,000 광원 성능, 판정 일관성을 검증합니다';
      Verifier.runSuite(engine, {
        onSelectVerifyScene: (sc) => {
          verifyScene = sc;
          roomGoal.textContent = sc.name;
          const fw = RadianceEngine.flipShapesY(sc.walls);
          const fl = RadianceEngine.flipShapesY(sc.lights);
          engine.settleLighting(fw, fl, 12);
          const m = engine.computeGroundTruth(fw, fl, 256, 4, 12);
          compareRightLabel.textContent = '기준 화면 (1,024 rays)';
          updateMetricUI(m);
          setViewMode(1);
        },
      });
    }
  }

  function updateMetricUI(m) {
    document.getElementById('m-mae').textContent = m ? m.mae.toFixed(4) : '--';
    document.getElementById('m-rmse').textContent = m ? m.rmse.toFixed(4) : '--';
    document.getElementById('m-psnr').textContent = m ? `${m.psnr.toFixed(1)}dB` : '--';
    document.getElementById('m-max').textContent = m ? m.maxErr.toFixed(4) : '--';
  }

  function recomputeGT() {
    const sc = getCurrentScene(appTime);
    const fw = RadianceEngine.flipShapesY(sc.walls);
    const fl = RadianceEngine.flipShapesY(sc.lights);
    engine.settleLighting(fw, fl, 10);
    const passes = refRays >= 512 ? 2 : 1;
    const perPass = refRays >= 512 ? 256 : refRays;
    const m = engine.computeGroundTruth(fw, fl, perPass, passes, 10);
    compareRightLabel.textContent = `기준 화면 (${refRays} rays)`;
    updateMetricUI(m);
  }

  function setViewMode(vm) {
    viewMode = vm;
    document.querySelectorAll('[data-view]').forEach((el) => {
      const target = el.dataset.view;
      const map = { final: 0, split: 1, diff: 2, reference: 3, cascade: 4 };
      el.classList.toggle('active', map[target] === vm);
    });
    compareSection.classList.toggle('hidden', vm === 4);
    cascadeSection.classList.toggle('hidden', vm !== 4);
    compareLabels.classList.toggle('hidden', vm !== 1);
    btnCompare.classList.toggle('active', vm === 1 || vm === 2 || vm === 3);
    btnDebug.classList.toggle('active', vm === 4);

    if ((vm === 1 || vm === 2 || vm === 3) && !engine.hasReference) {
      recomputeGT();
    }
    updateCascadeDetail();
  }

  function updateCascadeDetail() {
    const c = engine.cascades[debugCascade];
    document.getElementById('cascade-info').textContent = `L${c.level} (${c.probesX}×${c.probesY})`;
    document.getElementById('cascade-detail').innerHTML =
      `간격: ${c.spacing}px · 방향: ${c.numDirs}개 (${c.dirSide}×${c.dirSide})<br/>` +
      `구간: [${c.tStart.toFixed(1)}, ${c.tEnd.toFixed(1)}] px<br/>` +
      `텍스처: ${engine.TEX_W}×${engine.TEX_H} RGBA16F`;
  }

  // --- Populate Sandbox presets, swatches, cascade buttons ---
  const presetWrap = document.getElementById('preset-buttons');
  for (const p of Levels.SANDBOX_PRESETS) {
    const b = document.createElement('button');
    b.className = 'btn small';
    b.dataset.preset = p.id;
    b.textContent = p.name;
    b.addEventListener('click', () => loadPreset(p.id));
    presetWrap.appendChild(b);
  }

  const swatchWrap = document.getElementById('color-swatches');
  SWATCHES.forEach((sw, i) => {
    const el = document.createElement('div');
    el.className = 'swatch' + (i === 0 ? ' active' : '');
    el.style.background = sw.hex;
    el.title = sw.hex;
    el.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
      el.classList.add('active');
      sbColor = sw.rgb.slice();
      document.getElementById('color-label').textContent = sw.hex;
    });
    swatchWrap.appendChild(el);
  });

  const cascadeBtnWrap = document.getElementById('cascade-buttons');
  for (let k = 0; k < engine.NUM_CASCADES; k++) {
    const b = document.createElement('button');
    b.className = 'btn small' + (k === 0 ? ' active' : '');
    b.textContent = `L${k}`;
    b.addEventListener('click', () => {
      debugCascade = k;
      Array.from(cascadeBtnWrap.children).forEach((el, idx) => el.classList.toggle('active', idx === k));
      updateCascadeDetail();
    });
    cascadeBtnWrap.appendChild(b);
  }

  // --- UI event listeners ---
  document.getElementById('btn-start-game').addEventListener('click', () => { AudioFX.unlock(); setMode('game'); });
  document.getElementById('btn-start-sandbox').addEventListener('click', () => { AudioFX.unlock(); setMode('sandbox'); });
  document.getElementById('btn-start-demo').addEventListener('click', () => { AudioFX.unlock(); setMode('demo'); });
  document.getElementById('btn-start-verify').addEventListener('click', () => { AudioFX.unlock(); setMode('verify'); });
  document.getElementById('btn-replay').addEventListener('click', () => { AudioFX.unlock(); setMode('game'); });
  document.getElementById('btn-victory-sandbox').addEventListener('click', () => { AudioFX.unlock(); setMode('sandbox'); });

  btnModeGame.addEventListener('click', () => { AudioFX.unlock(); setMode('game'); });
  btnModeSandbox.addEventListener('click', () => { AudioFX.unlock(); setMode('sandbox'); });
  btnModeDemo.addEventListener('click', () => { AudioFX.unlock(); setMode('demo'); });
  btnVerify.addEventListener('click', () => { AudioFX.unlock(); setMode('verify'); });

  btnCompare.addEventListener('click', () => {
    if (inspectorOpen && (viewMode === 1 || viewMode === 2 || viewMode === 3)) {
      inspectorOpen = false;
      inspectorPanel.classList.add('hidden');
      setViewMode(0);
    } else {
      inspectorOpen = true;
      inspectorPanel.classList.remove('hidden');
      engine.hasReference = false;
      setViewMode(1);
    }
  });

  btnDebug.addEventListener('click', () => {
    if (inspectorOpen && viewMode === 4) {
      inspectorOpen = false;
      inspectorPanel.classList.add('hidden');
      setViewMode(0);
    } else {
      inspectorOpen = true;
      inspectorPanel.classList.remove('hidden');
      setViewMode(4);
    }
  });

  btnMute.addEventListener('click', () => {
    AudioFX.unlock();
    const m = AudioFX.setMuted(!AudioFX.isMuted());
    btnMute.textContent = m ? '🔇' : '🔊';
  });

  document.querySelectorAll('[data-view]').forEach((el) => {
    el.addEventListener('click', () => {
      const map = { final: 0, split: 1, diff: 2, reference: 3, cascade: 4 };
      setViewMode(map[el.dataset.view]);
    });
  });

  document.querySelectorAll('[data-cmode]').forEach((el) => {
    el.addEventListener('click', () => {
      debugSubMode = parseInt(el.dataset.cmode, 10);
      document.querySelectorAll('[data-cmode]').forEach((b) => b.classList.toggle('active', b === el));
    });
  });

  document.querySelectorAll('[data-tool]').forEach((el) => {
    el.addEventListener('click', () => {
      sbTool = el.dataset.tool;
      document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('active', b === el));
    });
  });

  document.getElementById('brush-size').addEventListener('input', (e) => {
    sbBrushSize = parseFloat(e.target.value);
    document.getElementById('brush-size-val').textContent = String(sbBrushSize);
  });

  document.getElementById('light-power').addEventListener('input', (e) => {
    sbLightPower = parseFloat(e.target.value);
    document.getElementById('light-power-val').textContent = sbLightPower.toFixed(1);
  });

  document.getElementById('bounce-slider').addEventListener('input', (e) => {
    engine.bounceStrength = parseFloat(e.target.value);
    document.getElementById('bounce-val').textContent = engine.bounceStrength.toFixed(2);
    engine.hasReference = false;
  });

  document.getElementById('ref-rays-slider').addEventListener('input', (e) => {
    refRays = parseInt(e.target.value, 10);
    document.getElementById('ref-rays-val').textContent = String(refRays);
  });

  document.getElementById('btn-recompute-gt').addEventListener('click', () => recomputeGT());

  document.getElementById('btn-stress-1').addEventListener('click', () => {
    sbFireflies = [];
    sbLights = [Levels.disk(512, 288, 16, [5.8, 4.4, 2.8])];
    engine.hasReference = false;
    showBanner('광원 1개 모드');
  });

  document.getElementById('btn-stress-1000').addEventListener('click', () => {
    sbLights = [];
    sbFireflies = Levels.createFireflies(1000, 777);
    engine.hasReference = false;
    showBanner('광원 1,000개 실시간 GI');
  });

  document.getElementById('btn-clear-scene').addEventListener('click', () => {
    sbWalls = [];
    sbLights = [];
    sbFireflies = [];
    engine.resetBounceHistory();
    engine.hasReference = false;
  });

  document.getElementById('btn-rerun-verify').addEventListener('click', () => setMode('verify'));
  document.getElementById('btn-close-verify').addEventListener('click', () => {
    verifyPanel.classList.add('hidden');
  });

  // --- Keyboard input ---
  window.addEventListener('keydown', (e) => {
    AudioFX.unlock();
    game.keys[e.code] = true;
    if (mode === 'game') {
      if (e.code === 'KeyE' || e.code === 'Space') {
        e.preventDefault();
        game.toggleInteract();
      } else if (e.code === 'KeyR') {
        game.loadRoom(game.roomIndex, true);
      }
    }
    if (e.code === 'KeyM') {
      const m = AudioFX.setMuted(!AudioFX.isMuted());
      btnMute.textContent = m ? '🔇' : '🔊';
    }
  });
  window.addEventListener('keyup', (e) => {
    game.keys[e.code] = false;
  });

  // --- Canvas pointer input (Sandbox drawing + Split comparison drag) ---
  function canvasToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * WORLD_W;
    const y = ((clientY - rect.top) / rect.height) * WORLD_H;
    return {
      x: Math.max(0, Math.min(WORLD_W, x)),
      y: Math.max(0, Math.min(WORLD_H, y)),
      nx: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
    };
  }

  function applySandboxStroke(a, b) {
    if (sbTool === 'wall') {
      sbWalls.push(Levels.seg(a.x, a.y, b.x, b.y, sbBrushSize * 0.55, sbColor.slice()));
      if (sbWalls.length > 1500) sbWalls.splice(0, 1);
      AudioFX.playDrawTick(false);
    } else if (sbTool === 'light') {
      const hdr = [
        sbColor[0] * sbLightPower,
        sbColor[1] * sbLightPower,
        sbColor[2] * sbLightPower,
      ];
      sbLights.push(Levels.disk(b.x, b.y, Math.max(5, sbBrushSize * 0.65), hdr));
      if (sbLights.length > 1500) sbLights.splice(0, 1);
      AudioFX.playDrawTick(true);
    } else if (sbTool === 'erase') {
      const r = sbBrushSize * 1.4;
      sbWalls = sbWalls.filter((w) => {
        if (w.type === 'box') {
          return Math.abs(b.x - w.cx) > w.hw + r || Math.abs(b.y - w.cy) > w.hh + r;
        }
        if (w.type === 'seg') {
          const mx = (w.x0 + w.x1) * 0.5;
          const my = (w.y0 + w.y1) * 0.5;
          return Math.hypot(b.x - mx, b.y - my) > r + w.r + Math.hypot(w.x1 - w.x0, w.y1 - w.y0) * 0.5;
        }
        return true;
      });
      sbLights = sbLights.filter((l) => Math.hypot(b.x - l.x, b.y - l.y) > r + l.r);
    }
    engine.hasReference = false;
  }

  let draggingSplit = false;
  canvas.addEventListener('pointerdown', (e) => {
    AudioFX.unlock();
    const p = canvasToWorld(e.clientX, e.clientY);
    if (viewMode === 1 && Math.abs(p.nx - splitX) < 0.04) {
      draggingSplit = true;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (mode === 'sandbox' && viewMode === 0) {
      sbDrawing = true;
      sbLastPos = p;
      applySandboxStroke(p, p);
      canvas.setPointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = canvasToWorld(e.clientX, e.clientY);
    if (draggingSplit) {
      splitX = Math.max(0.05, Math.min(0.95, p.nx));
      return;
    }
    if (sbDrawing && mode === 'sandbox') {
      const dist = Math.hypot(p.x - sbLastPos.x, p.y - sbLastPos.y);
      if (dist >= 4) {
        applySandboxStroke(sbLastPos, p);
        sbLastPos = p;
      }
    }
  });
  canvas.addEventListener('pointerup', () => {
    sbDrawing = false;
    draggingSplit = false;
    sbLastPos = null;
  });

  // --- Initial launch mode ---
  if (startSandbox) {
    setMode('sandbox');
  } else if (startDemo) {
    setMode('demo');
  } else if (startVerify) {
    setMode('verify');
  } else {
    // Show gorgeous atmospheric Room 1 live behind the title card
    engine.settleLighting(
      RadianceEngine.flipShapesY(game.getWalls()),
      RadianceEngine.flipShapesY(game.getLights(0)),
      8
    );
  }

  // --- Main loop ---
  let lastT = performance.now();
  let appTime = 0;
  let fpsAccum = 0;
  let fpsFrames = 0;
  let lastFrameMs = 0;

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    const frameStart = performance.now();
    lastT = now;
    appTime += dt;

    // During ?verify=1 before suite finishes, skip fighting over FBOs
    if (mode === 'verify' && !window.__verify?.done) {
      requestAnimationFrame(frame);
      return;
    }

    const sc = getCurrentScene(appTime);
    const isPlay = (mode === 'game' || mode === 'demo') && !pausedForTitle;

    // 1. Update game simulation using PREVIOUS async PBO sensor readback (ZERO GPU stall!)
    if (isPlay) {
      const sensors = game.getSensors();
      game.update(dt, engine.sensorCpuData, engine.sensorReadValid);

      // Update held badge & compact live sensor readout
      const held = game.heldLanternId ? game.lanterns.find((l) => l.id === game.heldLanternId) : null;
      heldIndicator.classList.toggle('hidden', !held);
      if (held) {
        heldDot.style.background = held.uiColor;
        heldText.textContent = held.label;
      }
      const d = game.doors.find((x) => !x.open) || game.doors[0];
      if (d) {
        const [sr, sg, sb] = d.sensorRGB;
        sensorReadout.textContent =
          `문 센서 RGB(${sr.toFixed(2)}, ${sg.toFixed(2)}, ${sb.toFixed(2)}) · 목표 ${d.req.label} · 읽기 ${engine.lastReadbackMs.toFixed(2)}ms`;
      }
      window.__demo = {
        active: game.botActive,
        room: game.roomIndex + 1,
        won: game.won,
        elapsed: game.elapsed,
        history: game.botHistory,
      };
    }

    // 2. Render Radiance Cascades lighting (unless paused on verify view which uses settled buffers)
    const activeScene = getCurrentScene(appTime);
    const fw = RadianceEngine.flipShapesY(activeScene.walls);
    const fl = RadianceEngine.flipShapesY(activeScene.lights);
    engine.pollGpuTimers();
    let gpuQ = null;
    if (mode !== 'verify') {
      gpuQ = engine.beginGpuTimer();
      engine.renderLighting(fw, fl);
    }

    // 3. Queue next non-blocking async PBO sensor readback
    if (isPlay) {
      engine.updateSensorsAsync(game.getSensors());
    }

    // 4. Draw crisp 1024x576 game overlay if active
    const hasOv = activeScene.isGame;
    if (hasOv) {
      game.drawOverlay(engine.overlayCtx, engine.overlayCanvas.width, engine.overlayCanvas.height, appTime);
    }

    // 5. Final full-res composite (1920x1080)
    engine.composite({
      viewMode,
      splitX,
      isGame: activeScene.isGame,
      hasOverlay: hasOv,
      debugCascade,
      debugSubMode,
      time: appTime,
    });
    if (gpuQ) engine.endGpuTimer(gpuQ);

    // Stats (display real hardware GPU ms when available)
    const fms = performance.now() - frameStart;
    lastFrameMs = lastFrameMs * 0.85 + fms * 0.15;
    fpsAccum += dt;
    fpsFrames++;
    if (fpsAccum >= 0.4) {
      const fps = fpsFrames / fpsAccum;
      statFps.textContent = fps.toFixed(0);
      statMs.textContent = (engine.lastGpuMs > 0 ? engine.lastGpuMs : lastFrameMs).toFixed(1);
      statLights.textContent = String(activeScene.lights.length);
      fpsAccum = 0;
      fpsFrames = 0;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
