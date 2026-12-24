// Tactical RTS HUD Manager:
// Top bar (resources, supply, clock, speed, mode/replay controls),
// Bottom bar (minimap wrapper, selection info + prod queue, StarCraft command card, control groups),
// Replay timeline scrubber, Stress perf overlay, Demo scoreboard & Winner banner.

import {
  TICK_RATE, MAX_PROD_QUEUE,
  U_HARVESTER, UNIT_DEFS, BUILDING_DEFS,
} from '../sim/constants.js';

function fmtTime(ticks) {
  const sec = Math.floor(ticks / TICK_RATE);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export class HUDController {
  constructor(app) {
    this.app = app;
    this._lastCardKey = '';
    this._lastHudUpdate = 0;

    // Grab DOM elements
    this.elMinerals = document.getElementById('hud-minerals');
    this.elGas = document.getElementById('hud-gas');
    this.elSupply = document.getElementById('hud-supply');
    this.elClock = document.getElementById('hud-clock');
    this.elSpeed = document.getElementById('hud-speed');
    this.elModeBadge = document.getElementById('hud-mode-badge');
    this.elFogBtn = document.getElementById('btn-fog');
    this.elMuteBtn = document.getElementById('btn-mute');
    this.elAutoCamBtn = document.getElementById('btn-autocam');
    this.elSelTitle = document.getElementById('sel-title');
    this.elSelDetails = document.getElementById('sel-details');
    this.elProdQueue = document.getElementById('prod-queue');
    this.elCmdCard = document.getElementById('cmd-card');
    this.elGroupBar = document.getElementById('group-bar');
    this.elReplayBar = document.getElementById('replay-bar');
    this.elReplaySlider = document.getElementById('replay-slider');
    this.elReplayTime = document.getElementById('replay-time');
    this.elReplaySeekMs = document.getElementById('replay-seek-ms');
    this.elReplayPlayBtn = document.getElementById('btn-replay-play');
    this.elStressOverlay = document.getElementById('stress-overlay');
    this.elDemoScore = document.getElementById('demo-scoreboard');
    this.elWinnerBanner = document.getElementById('winner-banner');

    this._bindButtons();
  }

  _bindButtons() {
    document.getElementById('btn-speed').addEventListener('click', () => {
      const speeds = [1, 2, 4, 0.5];
      const idx = speeds.indexOf(this.app.gameSpeed);
      this.app.gameSpeed = speeds[(idx + 1) % speeds.length];
      this.elSpeed.textContent = `${this.app.gameSpeed}x`;
    });

    this.elFogBtn.addEventListener('click', () => {
      if (this.app.mode === 'skirmish') {
        this.app.viewTeam = this.app.viewTeam === 0 ? -1 : 0;
      } else {
        // Cycle All (-1) -> Blue (0) -> Red (1)
        this.app.viewTeam = this.app.viewTeam === -1 ? 0 : this.app.viewTeam === 0 ? 1 : -1;
      }
      this._updateFogLabel();
    });

    this.elMuteBtn.addEventListener('click', () => {
      this.app.audio.muted = !this.app.audio.muted;
      this.elMuteBtn.textContent = this.app.audio.muted ? 'SFX: OFF' : 'SFX: ON';
    });

    this.elAutoCamBtn.addEventListener('click', () => {
      this.app.autoCamEnabled = !this.app.autoCamEnabled;
      this.elAutoCamBtn.classList.toggle('active', this.app.autoCamEnabled);
    });

    document.getElementById('btn-export-replay').addEventListener('click', () => {
      this.app.exportReplayFile();
    });

    const fileInput = document.getElementById('replay-file-input');
    document.getElementById('btn-import-replay').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          this.app.loadReplayJSON(String(reader.result));
        } catch (err) {
          alert('Replay load failed: ' + err.message);
        }
      };
      reader.readAsText(file);
      fileInput.value = '';
    });

    document.getElementById('btn-watch-current').addEventListener('click', () => {
      this.app.enterCurrentReplay();
    });

    // Replay scrubber: click/drag to seek to ANY tick in < 1s!
    this.elReplaySlider.addEventListener('input', () => {
      const targetTick = parseInt(this.elReplaySlider.value, 10) || 0;
      const ms = this.app.seekReplay(targetTick);
      this.elReplaySeekMs.textContent = `Seek: ${ms.toFixed(1)}ms`;
    });

    this.elReplayPlayBtn.addEventListener('click', () => {
      this.app.paused = !this.app.paused;
      this.elReplayPlayBtn.textContent = this.app.paused ? 'Play' : 'Pause';
    });

    document.getElementById('btn-exit-replay').addEventListener('click', () => {
      this.app.startSkirmish(1337);
    });

    // Mode switcher buttons
    document.getElementById('btn-mode-skirmish').addEventListener('click', () => this.app.startSkirmish(1337));
    document.getElementById('btn-mode-demo').addEventListener('click', () => this.app.startDemo(2026));
    document.getElementById('btn-mode-stress').addEventListener('click', () => this.app.startStress());
    document.getElementById('btn-mode-bridge').addEventListener('click', () => this.app.startBridgeSandbox());
    document.getElementById('btn-mode-verify').addEventListener('click', () => this.app.startVerify());

    // Build 10 control group tabs
    this.elGroupBar.innerHTML = '';
    this.groupButtons = [];
    for (let i = 1; i <= 10; i++) {
      const d = i % 10;
      const btn = document.createElement('button');
      btn.className = 'grp-btn empty';
      btn.textContent = `${d}`;
      btn.title = `Group ${d} (Ctrl+${d} assign, ${d} select, double-tap center)`;
      btn.addEventListener('click', () => this.app.input.handleControlGroup(d, false, false));
      this.elGroupBar.appendChild(btn);
      this.groupButtons[d] = btn;
    }
  }

  _updateFogLabel() {
    const vt = this.app.viewTeam;
    this.elFogBtn.textContent = vt === -1 ? 'Fog: OFF' : vt === 0 ? 'Fog: Blue' : 'Fog: Red';
  }

  onModeChanged() {
    this._lastCardKey = '';
    const m = this.app.mode;
    const labels = {
      skirmish: 'SKIRMISH (Player vs Fair AI)',
      demo: 'DEMO MODE (AI vs AI)',
      stress: 'STRESS TEST (500 vs 500)',
      bridge: 'BRIDGE TEST (500 Units)',
      replay: 'REPLAY PLAYBACK',
      verify: 'VERIFICATION SUITE',
    };
    this.elModeBadge.textContent = labels[m] || m;
    this.elStressOverlay.style.display = m === 'stress' ? 'block' : 'none';
    this.elDemoScore.style.display = (m === 'demo' || m === 'replay') ? 'flex' : 'none';
    this.elReplayBar.style.display = m === 'replay' ? 'flex' : 'none';
    this.elAutoCamBtn.style.display = (m === 'demo' || m === 'replay') ? 'inline-block' : 'none';
    this.elAutoCamBtn.classList.toggle('active', this.app.autoCamEnabled);
    this.elWinnerBanner.style.display = 'none';
    this.elSpeed.textContent = `${this.app.gameSpeed}x`;
    this._updateFogLabel();
  }

  update(nowMs) {
    if (nowMs - this._lastHudUpdate < 80) return; // ~12.5 Hz DOM updates (zero UI lag!)
    this._lastHudUpdate = nowMs;

    const sim = this.app.sim;
    const team = this.app.viewTeam >= 0 ? this.app.viewTeam : 0;

    this.elMinerals.textContent = String(sim.minerals[team]);
    this.elGas.textContent = String(sim.gas[team]);
    this.elSupply.textContent = sim.ignoreSupplyCap ? `${sim.supplyUsed[team]}/∞` : `${sim.supplyUsed[team]}/${sim.supplyCap[team]}`;
    this.elClock.textContent = fmtTime(sim.tick);

    // Update control group badges
    const groups = this.app.input.groups;
    for (let d = 0; d < 10; d++) {
      const cnt = groups[d].units.length + groups[d].buildings.length;
      const btn = this.groupButtons[d];
      btn.classList.toggle('empty', cnt === 0);
      btn.innerHTML = cnt > 0 ? `${d}<span>${cnt}</span>` : `${d}`;
    }

    // Update Replay Scrubber
    if (this.app.mode === 'replay' && this.app.replayPlayer) {
      const tot = this.app.replayPlayer.totalTicks;
      this.elReplaySlider.max = String(tot);
      this.elReplaySlider.value = String(sim.tick);
      this.elReplayTime.textContent = `${fmtTime(sim.tick)} / ${fmtTime(tot)}`;
      this.elReplayPlayBtn.textContent = this.app.paused ? 'Play' : 'Pause';
    }

    // Update Demo / Replay Scoreboard
    if (this.app.mode === 'demo' || this.app.mode === 'replay') {
      let bUnits = 0, rUnits = 0;
      for (let u = 0; u < sim.unitHighWater; u++) {
        if (!sim.uAlive[u]) continue;
        if (sim.uTeam[u] === 0) bUnits++; else rUnits++;
      }
      this.elDemoScore.innerHTML =
        `<div class="sc-team blue"><b>BLUE AI</b><span>M:${sim.minerals[0]} G:${sim.gas[0]}</span><span>Sup:${sim.supplyUsed[0]}/${sim.supplyCap[0]}</span><span>Units:${bUnits}</span><span>Kills:${sim.totalKills[0]}</span></div>` +
        `<div class="sc-vs">VS</div>` +
        `<div class="sc-team red"><b>RED AI</b><span>M:${sim.minerals[1]} G:${sim.gas[1]}</span><span>Sup:${sim.supplyUsed[1]}/${sim.supplyCap[1]}</span><span>Units:${rUnits}</span><span>Kills:${sim.totalKills[1]}</span></div>`;
    }

    // Winner banner
    if (sim.winner >= 0) {
      const txt = sim.winner === 0 ? 'BLUE VICTORY!' : sim.winner === 1 ? 'RED VICTORY!' : 'DRAW';
      this.elWinnerBanner.textContent = `${txt} (${fmtTime(sim.tick)})`;
      this.elWinnerBanner.style.display = 'block';
    } else {
      this.elWinnerBanner.style.display = 'none';
    }

    this._updateSelectionPanel();
  }

  updateStressMetrics(metrics) {
    if (this.app.mode !== 'stress') return;
    this.elStressOverlay.innerHTML =
      `<div class="st-title">500 vs 500 STRESS BENCHMARK</div>` +
      `<div class="st-row"><span>FPS</span><b class="${metrics.fps >= 55 ? 'ok' : 'warn'}">${metrics.fps.toFixed(1)}</b></div>` +
      `<div class="st-row"><span>Sim / tick</span><b>${metrics.simMs.toFixed(2)} ms</b></div>` +
      `<div class="st-row"><span>Render / frame</span><b>${metrics.renderMs.toFixed(2)} ms</b></div>` +
      `<div class="st-row"><span>Active Units</span><b>${metrics.unitCount} (${metrics.blueCount} vs ${metrics.redCount})</b></div>` +
      `<div class="st-row"><span>Renderer</span><b>${metrics.backend}</b></div>` +
      `<button id="btn-stress-reset" class="st-btn">Reset 500 vs 500</button>`;
    const rb = document.getElementById('btn-stress-reset');
    if (rb) rb.onclick = () => this.app.startStress();
  }

  _updateSelectionPanel() {
    const sim = this.app.sim;
    const sel = this.app.input.selection;
    const uIds = Array.from(sel.units);
    const bIds = Array.from(sel.buildings);

    if (uIds.length === 0 && bIds.length === 0) {
      this.elSelTitle.textContent = 'No Selection';
      this.elSelDetails.textContent = 'Drag to select units | Double-click same type | Ctrl+1..9 groups | A: Attack-Move | P: Patrol | H: Hold | Shift: Queue';
      this.elProdQueue.innerHTML = '';
      this._renderCommandCard('none', null);
      return;
    }

    if (uIds.length === 1) {
      const u = uIds[0];
      const def = UNIT_DEFS[sim.uType[u]];
      const tagStr = def.tag === 1 ? 'Light' : 'Armored';
      const bonusStr = def.bonusDmg > 0 ? ` (+${def.bonusDmg} vs ${def.bonusTag === 1 ? 'Light' : 'Armored'})` : '';
      this.elSelTitle.textContent = `${def.name} (${def.koName})`;
      this.elSelDetails.textContent = `HP ${sim.uHp[u]}/${def.maxHp} | Armor ${def.armor} (${tagStr}) | Dmg ${def.dmg}${bonusStr} | Orders: ${sim.uOrderCount[u]}`;
      this.elProdQueue.innerHTML = '';
      this._renderCommandCard(def.isWorker && sim.uTeam[u] === 0 ? 'worker' : sim.uTeam[u] === 0 ? 'combat' : 'enemy', null);
      return;
    }

    if (uIds.length > 1) {
      const counts = new Map();
      let hasWorker = false;
      for (const u of uIds) {
        const ut = sim.uType[u];
        counts.set(ut, (counts.get(ut) || 0) + 1);
        if (ut === U_HARVESTER && sim.uTeam[u] === 0) hasWorker = true;
      }
      const summary = Array.from(counts.entries())
        .map(([ut, c]) => `${UNIT_DEFS[ut].name} x${c}`)
        .join(' · ');
      this.elSelTitle.textContent = `${uIds.length} Units Selected`;
      this.elSelDetails.textContent = summary;
      this.elProdQueue.innerHTML = '';
      this._renderCommandCard(hasWorker ? 'worker' : 'combat', null);
      return;
    }

    // Building(s) selected
    const b = bIds[0];
    const bType = sim.bType[b];
    const bDef = BUILDING_DEFS[bType];
    this.elSelTitle.textContent = bIds.length > 1 ? `${bDef.name} x${bIds.length}` : `${bDef.name} (${bDef.koName})`;
    const status = sim.bBuilt[b] ? `HP ${sim.bHp[b]}/${bDef.maxHp}` : `Building ${Math.floor((sim.bBuildProg[b] / bDef.buildTicks) * 100)}%`;
    this.elSelDetails.textContent = status + (bDef.canTrain.length > 0 ? ' | Right-click to set Rally Point' : '');

    // Render production queue (clickable to cancel!)
    if (sim.bTeam[b] === 0 && sim.bQueueCount[b] > 0) {
      let html = '';
      const base = b * MAX_PROD_QUEUE;
      for (let k = 0; k < sim.bQueueCount[b]; k++) {
        const ut = sim.bQueueType[base + k];
        const pct = k === 0 ? Math.floor((sim.bQueueProg[b] / UNIT_DEFS[ut].buildTicks) * 100) : 0;
        html += `<button class="q-item" data-b="${b}" data-slot="${k}" title="Click to cancel (100% refund)">${UNIT_DEFS[ut].name.slice(0, 4)}${k === 0 ? ` ${pct}%` : ''}</button>`;
      }
      this.elProdQueue.innerHTML = html;
      this.elProdQueue.querySelectorAll('.q-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.app.input.triggerCancelTrain(parseInt(btn.dataset.b, 10), parseInt(btn.dataset.slot, 10));
        });
      });
    } else {
      this.elProdQueue.innerHTML = '';
    }

    this._renderCommandCard(sim.bTeam[b] === 0 ? `b_${bType}` : 'enemy', bDef);
  }

  _renderCommandCard(cardKey, bDef) {
    if (cardKey === this._lastCardKey) return;
    this._lastCardKey = cardKey;
    const el = this.elCmdCard;
    el.innerHTML = '';

    const addBtn = (label, hotkey, sub, onClick) => {
      const btn = document.createElement('button');
      btn.className = 'cmd-btn';
      btn.innerHTML = `<span class="hk">${hotkey}</span><b>${label}</b><small>${sub}</small>`;
      btn.addEventListener('click', onClick);
      el.appendChild(btn);
    };

    if (cardKey === 'combat' || cardKey === 'worker') {
      addBtn('Attack-Move', 'A', 'Engage en route', () => this.app.input.triggerUnitCommand('attack_move'));
      addBtn('Patrol', 'P', 'Loop route', () => this.app.input.triggerUnitCommand('patrol'));
      addBtn('Hold', 'H', 'Hold ground', () => this.app.input.triggerUnitCommand('hold'));
      addBtn('Stop', 'S', 'Clear orders', () => this.app.input.triggerUnitCommand('stop'));
    }

    if (cardKey === 'worker') {
      for (let bt = 0; bt < BUILDING_DEFS.length; bt++) {
        const d = BUILDING_DEFS[bt];
        const cost = d.costG > 0 ? `${d.costM}M ${d.costG}G` : `${d.costM}M`;
        addBtn(d.name.replace('Command ', '').replace('Defense ', '').replace('Flux ', '').replace('Supply ', ''), d.hotkey, cost, () => this.app.input.triggerBuild(bt));
      }
    }

    if (cardKey.startsWith('b_') && bDef && bDef.canTrain.length > 0) {
      for (let i = 0; i < bDef.canTrain.length; i++) {
        const ut = bDef.canTrain[i];
        const ud = UNIT_DEFS[ut];
        const cost = ud.costG > 0 ? `${ud.costM}M ${ud.costG}G` : `${ud.costM}M`;
        addBtn(ud.name, ud.hotkey, cost, () => this.app.input.triggerTrain(ut));
      }
      addBtn('Rally Point', 'Y', 'Right-click map', () => this.app.input.triggerUnitCommand('rally'));
    }
  }
}
