// HUD, Command Card, Selection Panel, Replay Bar, Title Overlay, Stress & Verify UI.
import { UNIT_DEFS, BUILDING_DEFS, U_WORKER, CMD_CANCEL_QUEUE, TICK_HZ } from './sim/defs.js';

export function formatClock(ticks) {
  const sec = Math.floor(ticks / TICK_HZ);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export class UIController {
  constructor(handlers) {
    this.h = handlers;
    this.el = {
      titleOverlay: document.getElementById('title-overlay'),
      hudTop: document.getElementById('hud-top'),
      hudBottom: document.getElementById('hud-bottom'),
      selPanel: document.getElementById('selection-panel'),
      cmdCard: document.getElementById('command-card'),
      topLeft: document.getElementById('top-left'),
      topCenter: document.getElementById('top-center'),
      topRight: document.getElementById('top-right'),
      replayBar: document.getElementById('replay-bar'),
      replaySlider: document.getElementById('replay-slider'),
      replayTime: document.getElementById('replay-time'),
      replayMarkers: document.getElementById('replay-markers'),
      replayPlayBtn: document.getElementById('replay-play'),
      stressHud: document.getElementById('stress-hud'),
      verifyOverlay: document.getElementById('verify-overlay'),
      verifyProgress: document.getElementById('verify-progress'),
      verifyBody: document.getElementById('verify-body'),
      victoryOverlay: document.getElementById('victory-overlay'),
      victoryTitle: document.getElementById('victory-title'),
      victorySub: document.getElementById('victory-sub'),
      fileInput: document.getElementById('replay-file-input'),
      fogBtn: document.getElementById('btn-fog'),
      autoCamBtn: document.getElementById('btn-autocam'),
      muteBtn: document.getElementById('btn-mute'),
      pauseBtn: document.getElementById('btn-pause'),
      seedInput: document.getElementById('seed-input'),
      diffSelect: document.getElementById('diff-select'),
      modeBadge: document.getElementById('mode-badge'),
      groupBar: document.getElementById('group-bar'),
    };
    this._lastCmdSig = '';
    this._lastSelSig = '';
    this._bind();
  }

  _bind() {
    document.getElementById('btn-start-play').onclick = () => {
      const seed = parseInt(this.el.seedInput.value, 10) || 20261224;
      const diff = this.el.diffSelect.value || 'normal';
      this.h.startPlay(seed, diff);
    };
    document.getElementById('btn-start-demo').onclick = () => {
      const seed = parseInt(this.el.seedInput.value, 10) || 20261224;
      this.h.startDemo(seed);
    };
    document.getElementById('btn-start-stress').onclick = () => this.h.startStress();
    document.getElementById('btn-start-verify').onclick = () => this.h.startVerify();
    document.getElementById('btn-load-title').onclick = () => this.el.fileInput.click();
    document.getElementById('btn-load-top').onclick = () => this.el.fileInput.click();
    document.getElementById('btn-save-top').onclick = () => this.h.exportReplay();
    document.getElementById('btn-menu').onclick = () => this.h.goTitle();
    document.getElementById('btn-victory-menu').onclick = () => this.h.goTitle();
    document.getElementById('btn-victory-save').onclick = () => this.h.exportReplay();
    document.getElementById('btn-victory-replay').onclick = () => this.h.watchLastReplay();
    document.getElementById('btn-stress-restart').onclick = () => this.h.startStress();

    this.el.muteBtn.onclick = () => this.h.toggleMute();
    this.el.pauseBtn.onclick = () => this.h.togglePause();
    this.el.fogBtn.onclick = () => this.h.cycleFog();
    this.el.autoCamBtn.onclick = () => this.h.toggleAutoCam();

    document.querySelectorAll('[data-speed]').forEach(btn => {
      btn.onclick = () => this.h.setSpeed(parseInt(btn.dataset.speed, 10));
    });

    this.el.replayPlayBtn.onclick = () => this.h.togglePause();
    this.el.replaySlider.oninput = () => {
      const t = parseInt(this.el.replaySlider.value, 10);
      this.h.seekReplay(t);
    };
    document.getElementById('btn-replay-export').onclick = () => this.h.exportReplay();
    document.getElementById('btn-replay-close').onclick = () => this.h.goTitle();

    this.el.fileInput.onchange = e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          this.h.importReplay(String(reader.result));
        } catch (err) {
          alert('리플레이 불러오기 실패: ' + err.message);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    };
  }

  setModeVisibility(mode) {
    this.el.titleOverlay.classList.toggle('hidden', mode !== 'title');
    this.el.hudTop.classList.toggle('hidden', mode === 'title' || mode === 'verify');
    this.el.hudBottom.classList.toggle('hidden', mode === 'title' || mode === 'verify');
    this.el.replayBar.classList.toggle('hidden', mode !== 'replay');
    this.el.stressHud.classList.toggle('hidden', mode !== 'stress');
    this.el.verifyOverlay.classList.toggle('hidden', mode !== 'verify');
    this.el.victoryOverlay.classList.add('hidden');
    this.el.fogBtn.classList.toggle('hidden', mode === 'play' || mode === 'stress');
    this.el.autoCamBtn.classList.toggle('hidden', mode !== 'demo');
    this.el.groupBar.classList.toggle('hidden', mode !== 'play');
    this._lastCmdSig = '';
    this._lastSelSig = '';
  }

  showVictory(winner, mode, sim) {
    this.el.victoryOverlay.classList.remove('hidden');
    if (mode === 'play') {
      this.el.victoryTitle.textContent = winner === 0 ? '승리!' : (winner === 1 ? '패배' : '무승부');
    } else {
      this.el.victoryTitle.textContent = winner === 0 ? '블루 진영 승리' : (winner === 1 ? '레드 진영 승리' : '무승부');
    }
    this.el.victorySub.textContent = `경기 시간 ${formatClock(sim.tick)} · 처치 ${sim.teamKills[0]} : ${sim.teamKills[1]} · 채취 광물 ${sim.teamGatheredMin[0]} / ${sim.teamGatheredMin[1]}`;
  }

  updateTopBar(sim, mode, paused, speed, muted, autoCam) {
    if (mode === 'play') {
      this.el.topLeft.innerHTML =
        `<span class="res min">◆ ${sim.minerals[0]}</span>` +
        `<span class="res gas">● ${sim.gas[0]}</span>` +
        `<span class="res sup ${sim.supplyUsed[0] >= sim.supplyMax[0] ? 'cap' : ''}">▲ ${sim.supplyUsed[0]}/${sim.supplyMax[0]}</span>`;
      this.el.modeBadge.textContent = '대전';
    } else {
      this.el.topLeft.innerHTML =
        `<span class="team-tag blue">BLUE ${sim.teamUnitCount[0]}기 · ◆${sim.minerals[0]} ●${sim.gas[0]} (${sim.supplyUsed[0]}/${sim.supplyMax[0]})</span>` +
        `<span class="team-tag red">RED ${sim.teamUnitCount[1]}기 · ◆${sim.minerals[1]} ●${sim.gas[1]} (${sim.supplyUsed[1]}/${sim.supplyMax[1]})</span>`;
      this.el.modeBadge.textContent = mode === 'demo' ? 'DEMO' : (mode === 'replay' ? 'REPLAY' : 'STRESS');
    }
    this.el.topCenter.textContent = formatClock(sim.tick);
    this.el.pauseBtn.textContent = paused ? '▶' : '⏸';
    this.el.muteBtn.textContent = muted ? '🔇' : '🔊';
    this.el.fogBtn.textContent = sim.fogOverride === -1 ? '시야: 전체' : (sim.fogOverride === 0 ? '시야: 블루' : '시야: 레드');
    this.el.autoCamBtn.textContent = autoCam ? '자동카메라 ON' : '자동카메라 OFF';
    document.querySelectorAll('[data-speed]').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.dataset.speed, 10) === speed);
    });
  }

  updateStressHud(stats, sim) {
    this.el.stressHud.innerHTML =
      `<div class="stress-title">500 vs 500 스트레스 테스트</div>` +
      `<div class="stress-row"><span>FPS</span><b>${stats.fps.toFixed(1)}</b></div>` +
      `<div class="stress-row"><span>Sim ms</span><b>${stats.simAvg.toFixed(2)} / ${stats.simMax.toFixed(2)}</b></div>` +
      `<div class="stress-row"><span>Render ms</span><b>${stats.renAvg.toFixed(2)} / ${stats.renMax.toFixed(2)}</b></div>` +
      `<div class="stress-row"><span>유닛</span><b>${sim.teamUnitCount[0]} + ${sim.teamUnitCount[1]} = ${sim.teamUnitCount[0] + sim.teamUnitCount[1]}</b></div>` +
      `<div class="stress-row"><span>Tick</span><b>${sim.tick}</b></div>` +
      `<div class="stress-row"><span>Hash</span><b>${stats.hash}</b></div>` +
      `<button id="btn-stress-restart-dyn" class="btn-mini">재시작</button>`;
    const rb = document.getElementById('btn-stress-restart-dyn');
    if (rb) rb.onclick = () => this.h.startStress();
  }

  updateReplayBar(rp) {
    const total = rp.totalTicks;
    this.el.replaySlider.max = String(total);
    this.el.replaySlider.value = String(rp.sim.tick);
    this.el.replayTime.textContent = `${formatClock(rp.sim.tick)} / ${formatClock(total)}`;
    this.el.replayPlayBtn.textContent = rp.playing ? '⏸' : '▶';
    if (rp.killTicks.length > 0 && this.el.replayMarkers.childElementCount !== Math.min(80, rp.killTicks.length)) {
      const frag = document.createDocumentFragment();
      const step = Math.max(1, Math.floor(rp.killTicks.length / 80));
      for (let i = 0; i < rp.killTicks.length; i += step) {
        const dot = document.createElement('span');
        dot.className = 'r-marker';
        dot.style.left = `${(rp.killTicks[i] / Math.max(1, total)) * 100}%`;
        frag.appendChild(dot);
      }
      this.el.replayMarkers.innerHTML = '';
      this.el.replayMarkers.appendChild(frag);
    }
  }

  updateGroupBar(input) {
    const html = [];
    for (let i = 1; i <= 9; i++) {
      const g = input.controlGroups[i];
      const cnt = g.units.length + g.bldgs.length;
      if (cnt > 0) html.push(`<button class="grp-pill" data-grp="${i}"><span>${i}</span><em>${cnt}</em></button>`);
    }
    this.el.groupBar.innerHTML = html.join('');
    this.el.groupBar.querySelectorAll('[data-grp]').forEach(btn => {
      btn.onclick = () => {
        const num = parseInt(btn.dataset.grp, 10);
        const ev = new KeyboardEvent('keydown', { code: 'Digit' + num, key: String(num) });
        window.dispatchEvent(ev);
      };
    });
  }

  updateSelectionAndCard(sim, input, mode) {
    if (mode !== 'play') {
      const counts = [new Int32Array(6), new Int32Array(6)];
      for (let i = 0; i < sim.uCount; i++) {
        if (sim.uAlive[i]) counts[sim.uTeam[i]][sim.uType[i]]++;
      }
      this.el.selPanel.innerHTML =
        `<div class="spec-grid">` +
        `<div class="spec-row blue"><b>BLUE</b><span>처치 ${sim.teamKills[0]}</span><span>건물 ${sim.teamBldgCount[0]}</span><span>보병${counts[0][1]}·대전${counts[0][2]}·돌격${counts[0][3]}·전차${counts[0][4]}·포${counts[0][5]}</span></div>` +
        `<div class="spec-row red"><b>RED</b><span>처치 ${sim.teamKills[1]}</span><span>건물 ${sim.teamBldgCount[1]}</span><span>보병${counts[1][1]}·대전${counts[1][2]}·돌격${counts[1][3]}·전차${counts[1][4]}·포${counts[1][5]}</span></div>` +
        `<div class="spec-hint">${mode === 'demo' ? 'AI vs AI 관전 · 휠 확대/축소 · 미니맵 이동' : (mode === 'replay' ? '리플레이 재생 · 위 타임라인으로 즉시 이동' : '500 vs 500 대규모 교전 테스트 진행 중')}</div></div>`;
      this.el.cmdCard.classList.add('hidden');
      this._lastCmdSig = '';
      this._lastSelSig = '';
      return;
    }
    this.el.cmdCard.classList.remove('hidden');

    input.pruneDead(sim);
    const uIds = Array.from(input.selectedUnits);
    const bIds = Array.from(input.selectedBldgs);

    // Build selection panel signature (avoids rebuilding DOM unnecessarily every frame)
    const selSig = `${uIds.length}:${bIds.length}:${input.activeSubType}:${sim.tick >> 2}`;
    if (selSig !== this._lastSelSig) {
      this._lastSelSig = selSig;
      this._renderSelectionPanel(sim, input, uIds, bIds);
    }

    const hasWorker = uIds.some(id => {
      const i = sim.unitIdToIdx.get(id);
      return i !== undefined && sim.uAlive[i] && UNIT_DEFS[sim.uType[i]].isWorker;
    });
    const firstBldgType = bIds.length ? (() => {
      const bi = sim.bldgIdToIdx.get(bIds[0]);
      return bi !== undefined && sim.bAlive[bi] ? sim.bType[bi] : -1;
    })() : -1;
    const cmdSig = `${uIds.length > 0 ? 1 : 0}:${hasWorker ? 1 : 0}:${firstBldgType}:${input.commandMode}:${input.buildMode}:${sim.minerals[0] >= 50 ? 1 : 0}:${sim.hasCompletedBuilding(0, 3) ? 1 : 0}`;
    if (cmdSig !== this._lastCmdSig) {
      this._lastCmdSig = cmdSig;
      this._renderCommandCard(sim, input, uIds, bIds, hasWorker, firstBldgType);
    }
  }

  _renderSelectionPanel(sim, input, uIds, bIds) {
    if (uIds.length === 1) {
      const si = sim.unitIdToIdx.get(uIds[0]);
      const d = UNIT_DEFS[sim.uType[si]];
      const hp = sim.uHp[si];
      this.el.selPanel.innerHTML =
        `<div class="sel-card">` +
        `<div class="sel-title">${d.name} <span class="badge">${d.armorClass === 1 ? '중장갑' : '경장갑'}</span></div>` +
        `<div class="hp-bar"><div style="width:${Math.round((hp / d.hp) * 100)}%"></div></div>` +
        `<div class="sel-stats">HP ${hp}/${d.hp} · 공격 ${d.dmg} · 방어 ${d.armor} · 처치 ${sim.uKills[si]}</div>` +
        `<div class="sel-role">${d.role}</div></div>`;
      return;
    }

    if (uIds.length > 1) {
      const counts = new Int32Array(6);
      for (const id of uIds) {
        const si = sim.unitIdToIdx.get(id);
        if (si !== undefined) counts[sim.uType[si]]++;
      }
      let html = `<div class="sel-multi-head">선택됨: <b>${uIds.length}기</b> (클릭하여 종류 필터 · Tab 전환)</div><div class="sel-badges">`;
      for (let t = 0; t < 6; t++) {
        if (!counts[t]) continue;
        const active = input.activeSubType === t ? 'active' : '';
        html += `<button class="u-badge ${active}" data-filter-type="${t}">${UNIT_DEFS[t].short} <b>${counts[t]}</b></button>`;
      }
      html += '</div>';
      this.el.selPanel.innerHTML = html;
      this.el.selPanel.querySelectorAll('[data-filter-type]').forEach(btn => {
        btn.onclick = () => {
          const ft = parseInt(btn.dataset.filterType, 10);
          const next = new Set();
          for (const id of input.selectedUnits) {
            const si = sim.unitIdToIdx.get(id);
            if (si !== undefined && sim.uType[si] === ft) next.add(id);
          }
          input.selectedUnits = next;
          input.activeSubType = ft;
          this._lastSelSig = '';
          this._lastCmdSig = '';
        };
      });
      return;
    }

    if (bIds.length >= 1) {
      const bi = sim.bldgIdToIdx.get(bIds[0]);
      if (bi === undefined) { this.el.selPanel.innerHTML = ''; return; }
      const d = BUILDING_DEFS[sim.bType[bi]];
      const hp = sim.bHp[bi];
      let html = `<div class="sel-card"><div class="sel-title">${d.name}${bIds.length > 1 ? ` ×${bIds.length}` : ''}</div>` +
        `<div class="hp-bar"><div style="width:${Math.round((hp / d.hp) * 100)}%"></div></div>` +
        `<div class="sel-stats">HP ${hp}/${d.hp} · ${sim.bBuilt[bi] ? '가동 중' : `건설 중 ${Math.round((sim.bBuildProg[bi] / d.buildTicks) * 100)}%`}</div>`;
      const qLen = sim.bQLen[bi];
      if (qLen > 0) {
        const base = bi * 5;
        html += `<div class="queue-row">`;
        for (let q = 0; q < qLen; q++) {
          const uDef = UNIT_DEFS[sim.bQTypes[base + q]];
          const pct = q === 0 ? Math.round((sim.bTrainProg[bi] / uDef.buildTicks) * 100) : 0;
          html += `<button class="q-slot" data-cancel-bldg="${sim.bId[bi]}" data-cancel-slot="${q}" title="클릭하여 취소(100% 환불)">${uDef.short}${q === 0 ? ` <em>${pct}%</em>` : ''}</button>`;
        }
        html += `</div>`;
      } else {
        html += `<div class="sel-role">${d.role}</div>`;
      }
      html += `</div>`;
      this.el.selPanel.innerHTML = html;
      this.el.selPanel.querySelectorAll('[data-cancel-slot]').forEach(btn => {
        btn.onclick = () => {
          this.h.issuePlayerCmd({
            type: CMD_CANCEL_QUEUE,
            bldgId: parseInt(btn.dataset.cancelBldg, 10),
            slot: parseInt(btn.dataset.cancelSlot, 10),
          });
          this._lastSelSig = '';
        };
      });
      return;
    }

    this.el.selPanel.innerHTML = '<div class="sel-empty">드래그 선택 · 더블클릭 같은 종류 · Ctrl+숫자 부대 지정 · 우클릭 이동/채취/공격/랠리</div>';
  }

  _renderCommandCard(sim, input, uIds, bIds, hasWorker, firstBldgType) {
    const btns = [];
    const addBtn = (label, hotkey, action, sub = '', active = false, disabled = false) => {
      btns.push(
        `<button class="cmd-btn ${active ? 'active' : ''} ${disabled ? 'disabled' : ''}" data-act="${action}" title="${label} ${sub}">` +
        `<span class="hk">${hotkey}</span><span class="lbl">${label}</span>${sub ? `<span class="cost">${sub}</span>` : ''}</button>`
      );
    };

    if (uIds.length > 0) {
      addBtn('이동', 'M', 'move', '', input.commandMode === 'move');
      addBtn('정지', 'S', 'stop');
      addBtn('홀드', 'H', 'hold');
      addBtn('어택땅', 'A', 'attack', '', input.commandMode === 'attack');
      addBtn('순찰', 'P', 'patrol', '', input.commandMode === 'patrol');
      if (hasWorker) {
        for (const bd of BUILDING_DEFS) {
          const reqOk = bd.req < 0 || sim.hasCompletedBuilding(0, bd.req);
          const cost = `${bd.minerals}${bd.gas ? '/' + bd.gas : ''}`;
          addBtn(bd.short, bd.hotkey, 'build:' + bd.id, cost, input.buildMode === bd.id, !reqOk);
        }
      }
    } else if (firstBldgType >= 0) {
      const bDef = BUILDING_DEFS[firstBldgType];
      for (const ut of bDef.trains) {
        const uDef = UNIT_DEFS[ut];
        const cost = `${uDef.minerals}${uDef.gas ? '/' + uDef.gas : ''}`;
        addBtn(uDef.short, uDef.hotkey, 'train:' + ut, cost, false, false);
      }
    }

    this.el.cmdCard.innerHTML = btns.join('');
    this.el.cmdCard.querySelectorAll('.cmd-btn').forEach(btn => {
      btn.onclick = () => input.triggerCommandKey(btn.dataset.act);
    });
  }

  setVerifyProgress(msg) {
    this.el.verifyProgress.textContent = msg;
  }

  renderVerifyResults(result) {
    const allPass = result.checks.every(c => c.pass);
    this.el.verifyProgress.textContent = allPass
      ? `모든 검증 항목 통과 (${result.checks.length}/${result.checks.length})`
      : `일부 항목 실패 (${result.checks.filter(c => c.pass).length}/${result.checks.length} 통과)`;
    this.el.verifyProgress.className = allPass ? 'verify-status pass' : 'verify-status fail';
    this.el.verifyBody.innerHTML = result.checks.map(c =>
      `<tr class="${c.pass ? 'row-pass' : 'row-fail'}">` +
      `<td><span class="pill ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>` +
      `<td>${c.name}</td>` +
      `<td class="mono">${c.measured}</td>` +
      `<td class="mono muted">${c.expected}</td></tr>`
    ).join('');
  }
}
