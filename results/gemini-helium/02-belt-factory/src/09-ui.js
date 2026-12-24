/* 09-ui.js — Crisp HUD, Goal Strip (no tutorial paragraphs!), Hotbar, Inspector, Tech Drawer, Minimap, Save/Load */
'use strict';

class GameUI {
  constructor(app) {
    this.app = app;
    this.atlas = app.atlas;
    this.iconCache = Object.create(null);
    this.minimapCanvas = null;
    this.minimapCtx = null;
    this.lastUiUpdate = 0;
    this.buildDOM();
  }

  getIconURL(atlasKey) {
    if (this.iconCache[atlasKey]) return this.iconCache[atlasKey];
    const c = renderAtlasIconToCanvas(this.atlas, atlasKey, 40);
    const url = c.toDataURL();
    this.iconCache[atlasKey] = url;
    return url;
  }

  entityIconKey(kind) {
    if (kind === ENT_BELT) return 'belt_s_0';
    if (kind === ENT_BELT2) return 'belt2_s_0';
    if (kind === ENT_UG_IN) return 'ug_in';
    if (kind === ENT_UG_OUT) return 'ug_out';
    if (kind === ENT_UG2_IN) return 'ug2_in';
    if (kind === ENT_UG2_OUT) return 'ug2_out';
    if (kind === ENT_INSERTER) return 'ins_base';
    if (kind === ENT_FAST_INSERTER) return 'fast_ins_base';
    return ENTITY_SPECS[kind].key;
  }

  buildDOM() {
    const root = document.getElementById('ui-layer');
    root.innerHTML = `
      <!-- Top Bar -->
      <div class="hud-top">
        <div class="hud-group brand">
          <span class="brand-dot"></span>
          <strong>벨트 위의 공장</strong>
          <span id="hud-mode-tag" class="pill subtle">PLAY</span>
        </div>

        <div class="hud-group metrics">
          <div class="metric" title="프레임률"><span class="m-lbl">FPS</span><span id="m-fps" class="m-val">60</span></div>
          <div class="metric" title="벨트 위 아이템 수"><span class="m-lbl">벨트</span><span id="m-belt-items" class="m-val">0</span></div>
          <div class="metric" title="총 기계 수"><span class="m-lbl">기계</span><span id="m-machines" class="m-val">0</span></div>
          <div class="metric" title="분당 생산량"><span class="m-lbl">/분</span><span id="m-ipm" class="m-val">0</span></div>
          <div class="metric power-metric" title="전력망 만족도">
            <span class="m-lbl">전력</span>
            <span id="m-pwr" class="m-val">100%</span>
            <span class="pwr-bar"><i id="m-pwr-fill"></i></span>
          </div>
        </div>

        <div class="hud-group actions">
          <button id="btn-pause" class="tbtn" title="일시정지 (Space)">⏸</button>
          <button id="btn-speed" class="tbtn" title="시뮬레이션 배속">1× <span class="k">▸</span></button>
          <button id="btn-bottleneck" class="tbtn warn" title="병목 오버레이 (F)">병목 <span class="k">F</span></button>
          <button id="btn-power-ov" class="tbtn" title="전력 범위 표시 (P)">전력</button>
          <button id="btn-alt" class="tbtn active" title="레시피 아이콘 (Alt)">ALT</button>
          <button id="btn-tech" class="tbtn" title="연구 트리 (T)">연구 <span class="k">T</span></button>
          <button id="btn-overview" class="tbtn" title="전체 보기 (Home)">전체</button>
          <button id="btn-save" class="tbtn" title="브라우저 저장">저장</button>
          <button id="btn-load" class="tbtn" title="저장 불러오기">불러오기</button>
          <button id="btn-sandbox" class="tbtn" title="무료 건설 토글">자유건설</button>
          <button id="btn-mute" class="tbtn" title="소리 켜기/끄기">🔊</button>
        </div>
      </div>

      <!-- Compact Icon Progression Strip (Zero tutorial paragraphs!) -->
      <div id="goal-strip" class="goal-strip"></div>

      <!-- Bottleneck Summary Bar (only shown when Bottleneck Overlay ON) -->
      <div id="bn-bar" class="bn-bar hidden">
        <button data-jump="output" class="bn-pill red">출력 막힘 <b id="bn-out">0</b></button>
        <button data-jump="input" class="bn-pill orange">재료 부족 <b id="bn-in">0</b></button>
        <button data-jump="power" class="bn-pill yellow">전력 문제 <b id="bn-pwr">0</b></button>
        <span class="bn-pill dim">정체 벨트 <b id="bn-jb">0</b></span>
        <span class="bn-pill dim">빈 벨트 <b id="bn-sb">0</b></span>
        <span class="bn-hint">클릭하면 해당 기계로 이동</span>
      </div>

      <!-- Active Tech Mini Pill -->
      <div id="tech-pill" class="tech-pill" title="클릭하여 연구창 열기">
        <img id="tech-pill-ico" alt="">
        <div class="tp-info">
          <div id="tech-pill-name">고속 물류</div>
          <div class="tp-bar"><i id="tech-pill-fill"></i></div>
        </div>
        <div id="tech-pill-pct" class="tp-pct">0%</div>
      </div>

      <!-- Minimap -->
      <div class="minimap-wrap">
        <canvas id="minimap" width="128" height="128"></canvas>
      </div>

      <!-- Selected Entity Inspector Card -->
      <div id="inspector" class="inspector hidden"></div>

      <!-- Tech Drawer -->
      <div id="tech-drawer" class="drawer hidden">
        <div class="drawer-hdr">
          <strong>연구 트리</strong>
          <button id="btn-tech-close" class="tbtn">✕</button>
        </div>
        <div id="tech-list" class="tech-list"></div>
      </div>

      <!-- Inventory / Quick Hand-Craft Strip (left compact) -->
      <div id="inv-strip" class="inv-strip"></div>

      <!-- Bottom Hotbar + Build Action Tools -->
      <div class="hud-bottom">
        <div class="hotbar-tools">
          <button id="tool-copy" class="hbtn tool-act" title="영역 복사 블루프린트 (C)"><span>복사</span><span class="k">C</span></button>
          <button id="tool-paste" class="hbtn tool-act" title="블루프린트 붙여넣기 (V)"><span>붙이기</span><span class="k">V</span></button>
          <button id="tool-undo" class="hbtn tool-act" title="실행 취소 (Ctrl+Z)"><span>↩</span><span class="k">Z</span></button>
          <button id="tool-redo" class="hbtn tool-act" title="다시 실행 (Ctrl+Y)"><span>↪</span><span class="k">Y</span></button>
          <button id="tool-del" class="hbtn tool-act del" title="철거 (X / 우클릭)"><span>철거</span><span class="k">X</span></button>
          <button id="tool-rot" class="hbtn tool-act" title="회전 (R)"><span>회전</span><span class="k">R</span></button>
        </div>
        <div id="hotbar" class="hotbar"></div>
      </div>

      <!-- Compact Toast Notification -->
      <div id="toast" class="toast hidden"></div>

      <!-- Rocket Launch Victory Banner -->
      <div id="victory-modal" class="modal hidden">
        <div class="modal-card">
          <div class="v-emoji">🚀</div>
          <h2>로켓 발사 성공!</h2>
          <div id="victory-stats" class="victory-stats"></div>
          <div class="modal-btns">
            <button id="btn-vic-continue" class="btn primary">계속 확장하기</button>
            <button id="btn-vic-new" class="btn">새 공장</button>
          </div>
        </div>
      </div>
    `;

    this.minimapCanvas = document.getElementById('minimap');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this._buildHotbar();
    this._bindUIEvents();
  }

  _buildHotbar() {
    const bar = document.getElementById('hotbar');
    bar.innerHTML = '';
    for (const kind of HOTBAR_KINDS) {
      const spec = ENTITY_SPECS[kind];
      const btn = document.createElement('button');
      btn.className = 'hbtn';
      btn.dataset.kind = String(kind);
      btn.title = `${spec.name}${spec.hotkey ? ` (${spec.hotkey})` : ''}`;
      btn.innerHTML = `
        <img src="${this.getIconURL(this.entityIconKey(kind))}" alt="${spec.name}">
        <span class="hn">${spec.name}</span>
        ${spec.hotkey ? `<span class="k">${spec.hotkey}</span>` : ''}
        <span class="lock hidden">🔒</span>
      `;
      btn.addEventListener('click', () => {
        SFX.unlock();
        if (spec.reqTech && !this.app.world.unlockedTechs[spec.reqTech] && !this.app.world.sandboxMode) {
          SFX.playError();
          this.showToast(`'${TECH_BY_ID[spec.reqTech].name}' 연구가 필요합니다`);
          return;
        }
        SFX.playClick();
        this.app.setTool(this.app.uiState.tool === kind ? ENT_NONE : kind);
      });
      bar.appendChild(btn);
    }
  }

  _bindUIEvents() {
    const app = this.app;
    document.getElementById('btn-pause').addEventListener('click', () => app.togglePause());
    document.getElementById('btn-speed').addEventListener('click', () => app.cycleSpeed());
    document.getElementById('btn-bottleneck').addEventListener('click', () => app.toggleBottleneck());
    document.getElementById('btn-power-ov').addEventListener('click', () => app.togglePowerOverlay());
    document.getElementById('btn-alt').addEventListener('click', () => app.toggleAltInfo());
    document.getElementById('btn-tech').addEventListener('click', () => this.toggleTechDrawer());
    document.getElementById('tech-pill').addEventListener('click', () => this.toggleTechDrawer());
    document.getElementById('btn-tech-close').addEventListener('click', () => this.toggleTechDrawer(false));
    document.getElementById('btn-overview').addEventListener('click', () => app.zoomOverview());
    document.getElementById('btn-save').addEventListener('click', () => app.saveToLocal());
    document.getElementById('btn-load').addEventListener('click', () => app.loadFromLocal());
    document.getElementById('btn-sandbox').addEventListener('click', () => app.toggleSandbox());
    document.getElementById('btn-mute').addEventListener('click', () => {
      SFX.unlock();
      const m = SFX.toggleMute();
      document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
    });

    document.getElementById('tool-copy').addEventListener('click', () => app.startCopyMode());
    document.getElementById('tool-paste').addEventListener('click', () => app.startPasteMode());
    document.getElementById('tool-undo').addEventListener('click', () => app.doUndo());
    document.getElementById('tool-redo').addEventListener('click', () => app.doRedo());
    document.getElementById('tool-del').addEventListener('click', () => app.setTool(app.uiState.tool === 'deconstruct' ? ENT_NONE : 'deconstruct'));
    document.getElementById('tool-rot').addEventListener('click', () => app.rotateAction(1));

    document.querySelectorAll('#bn-bar button[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => app.jumpToBottleneck(btn.dataset.jump));
    });

    document.getElementById('btn-vic-continue').addEventListener('click', () => {
      app.world.victoryDismissed = true;
      document.getElementById('victory-modal').classList.add('hidden');
    });
    document.getElementById('btn-vic-new').addEventListener('click', () => {
      location.search = '';
    });

    // Minimap click/drag pans camera instantly
    const mm = this.minimapCanvas;
    let mmDrag = false;
    const moveCamFromMM = (ev) => {
      const r = mm.getBoundingClientRect();
      const fx = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      const fy = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
      app.cam.x = fx * GRID_W;
      app.cam.y = fy * GRID_H;
    };
    mm.addEventListener('pointerdown', (e) => { mmDrag = true; mm.setPointerCapture(e.pointerId); moveCamFromMM(e); });
    mm.addEventListener('pointermove', (e) => { if (mmDrag) moveCamFromMM(e); });
    mm.addEventListener('pointerup', () => { mmDrag = false; });
  }

  toggleTechDrawer(force) {
    const el = document.getElementById('tech-drawer');
    const show = force !== undefined ? force : el.classList.contains('hidden');
    el.classList.toggle('hidden', !show);
    if (show) this.renderTechDrawer();
  }

  renderTechDrawer() {
    const w = this.app.world;
    const list = document.getElementById('tech-list');
    list.innerHTML = '';
    for (const t of TECHS) {
      const done = !!w.unlockedTechs[t.id];
      const active = w.activeTech === t.id;
      const prog = w.techProgress[t.id] || {};
      const card = document.createElement('div');
      card.className = 'tech-card' + (done ? ' done' : active ? ' active' : '');
      const costHtml = t.costIds.map((iid, i) => {
        const have = Math.min(t.costCounts[i], prog[iid] || 0);
        return `<span class="tcost"><img src="${this.getIconURL(`item_${ITEMS[iid].id}`)}">${have}/${t.costCounts[i]}</span>`;
      }).join('');
      card.innerHTML = `
        <img class="t-ico" src="${this.getIconURL(`item_${t.icon}`)}" alt="">
        <div class="t-body">
          <div class="t-title">${t.name} ${done ? '<span class="v-badge">완료</span>' : active ? '<span class="v-badge blue">연구 중</span>' : ''}</div>
          <div class="t-desc">${t.desc}</div>
          <div class="t-costs">${costHtml}</div>
        </div>
      `;
      if (!done) {
        card.addEventListener('click', () => {
          w.activeTech = t.id;
          SFX.playClick();
          this.renderTechDrawer();
        });
      }
      list.appendChild(card);
    }
  }

  showToast(msg, ms = 1800) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  update(force = false) {
    const now = performance.now();
    if (!force && now - this.lastUiUpdate < 160) return;
    this.lastUiUpdate = now;

    const app = this.app;
    const w = app.world;
    const us = app.uiState;

    // Top bar metrics
    document.getElementById('hud-mode-tag').textContent = w.sandboxMode ? 'SANDBOX' : 'PLAY';
    document.getElementById('m-fps').textContent = String(Math.round(app.fps));
    document.getElementById('m-belt-items').textContent = countItemsOnBelts(w).toLocaleString();
    document.getElementById('m-machines').textContent = w.totalMachines.toLocaleString();
    const rates = getRatesPerMin(w);
    document.getElementById('m-ipm').textContent = rates.itemsPerMin.toLocaleString();

    // Worst connected power network satisfaction
    let pwrPct = 100;
    if (w.powerNets.length > 0) {
      let minSat = PWR_SCALE;
      let anyConsumer = false;
      for (const n of w.powerNets) {
        if (n.demandKW > 0) { anyConsumer = true; if (n.satisfaction < minSat) minSat = n.satisfaction; }
      }
      pwrPct = anyConsumer ? Math.round(minSat / 10) : 100;
    } else if (w.drillIds.length + w.furnaceIds.length + w.assemblerIds.length > 0) {
      pwrPct = 0;
    }
    document.getElementById('m-pwr').textContent = `${pwrPct}%`;
    const fill = document.getElementById('m-pwr-fill');
    fill.style.width = `${pwrPct}%`;
    fill.style.background = pwrPct >= 95 ? '#4ade80' : pwrPct >= 50 ? '#fbbf24' : '#ef4444';

    // Top action button states
    document.getElementById('btn-pause').textContent = app.paused ? '▶' : '⏸';
    document.getElementById('btn-pause').classList.toggle('active', app.paused);
    document.getElementById('btn-speed').textContent = `${app.simSpeed}×`;
    document.getElementById('btn-bottleneck').classList.toggle('active', us.bottleneckOverlay);
    document.getElementById('btn-power-ov').classList.toggle('active', us.showPowerOverlay);
    document.getElementById('btn-alt').classList.toggle('active', us.showAltInfo);
    document.getElementById('btn-sandbox').classList.toggle('active', w.sandboxMode);

    // Bottleneck summary bar
    const bnBar = document.getElementById('bn-bar');
    bnBar.classList.toggle('hidden', !us.bottleneckOverlay);
    if (us.bottleneckOverlay) {
      document.getElementById('bn-out').textContent = w.bottlenecks.outputFull;
      document.getElementById('bn-in').textContent = w.bottlenecks.noInput;
      document.getElementById('bn-pwr').textContent = w.bottlenecks.noPower + w.bottlenecks.lowPower;
      document.getElementById('bn-jb').textContent = w.bottlenecks.jammedBelts;
      document.getElementById('bn-sb').textContent = w.bottlenecks.starvedBelts;
    }

    // Hotbar active + tech lock state + next-goal pulse
    const suggestedKind = this._updateGoalStrip(w);
    document.querySelectorAll('#hotbar .hbtn').forEach((btn) => {
      const k = +btn.dataset.kind;
      const spec = ENTITY_SPECS[k];
      const locked = !!(spec.reqTech && !w.unlockedTechs[spec.reqTech] && !w.sandboxMode);
      btn.classList.toggle('active', us.tool === k && !us.pasteMode);
      btn.classList.toggle('locked', locked);
      btn.classList.toggle('pulse-hint', suggestedKind === k && !locked && us.tool !== k);
      btn.querySelector('.lock').classList.toggle('hidden', !locked);
    });
    document.getElementById('tool-copy').classList.toggle('active', us.tool === 'copy');
    document.getElementById('tool-paste').classList.toggle('active', us.pasteMode);
    document.getElementById('tool-del').classList.toggle('active', us.tool === 'deconstruct');

    // Tech pill
    const pill = document.getElementById('tech-pill');
    if (w.activeTech && TECH_BY_ID[w.activeTech]) {
      pill.classList.remove('hidden');
      const t = TECH_BY_ID[w.activeTech];
      const prog = w.techProgress[t.id] || {};
      let sum = 0, req = 0;
      for (let i = 0; i < t.costIds.length; i++) {
        sum += Math.min(t.costCounts[i], prog[t.costIds[i]] || 0);
        req += t.costCounts[i];
      }
      const pct = req > 0 ? Math.floor((sum / req) * 100) : 0;
      document.getElementById('tech-pill-ico').src = this.getIconURL(`item_${t.icon}`);
      document.getElementById('tech-pill-name').textContent = t.name;
      document.getElementById('tech-pill-fill').style.width = `${pct}%`;
      document.getElementById('tech-pill-pct').textContent = `${pct}%`;
    } else {
      pill.classList.add('hidden');
    }

    // Compact inventory strip (only non-zero items in play mode)
    const invEl = document.getElementById('inv-strip');
    if (w.sandboxMode) {
      invEl.classList.add('hidden');
    } else {
      invEl.classList.remove('hidden');
      const keys = [
        ITEM_ID.iron_plate, ITEM_ID.copper_plate, ITEM_ID.steel_plate,
        ITEM_ID.stone, ITEM_ID.stone_brick, ITEM_ID.coal,
        ITEM_ID.gear, ITEM_ID.copper_wire, ITEM_ID.circuit, ITEM_ID.pipe,
      ];
      invEl.innerHTML = keys
        .filter((id) => (w.playerInv[id] || 0) > 0)
        .map((id) => `<span class="inv-chip" title="${ITEMS[id].name}"><img src="${this.getIconURL(`item_${ITEMS[id].id}`)}">${w.playerInv[id]}</span>`)
        .join('');
    }

    // Inspector
    this.renderInspector();

    // Tech drawer live refresh if open
    if (!document.getElementById('tech-drawer').classList.contains('hidden')) {
      this.renderTechDrawer();
    }

    // Victory banner
    if (w.rocketLaunches > 0 && !w.victoryDismissed && !w.sandboxMode) {
      const m = document.getElementById('victory-modal');
      if (m.classList.contains('hidden')) {
        const mins = Math.floor(w.tick / TICK_HZ / 60);
        const secs = Math.floor((w.tick / TICK_HZ) % 60);
        document.getElementById('victory-stats').innerHTML = `
          <div><span>소요 시간</span><b>${mins}분 ${secs}초</b></div>
          <div><span>총 생산량</span><b>${w.stats.produced.toLocaleString()}개</b></div>
          <div><span>기계 수</span><b>${w.totalMachines.toLocaleString()}대</b></div>
          <div><span>발사 횟수</span><b>${w.rocketLaunches}회</b></div>
        `;
        m.classList.remove('hidden');
      }
    }

    // Minimap render
    this._renderMinimap(w, app.cam);
  }

  _updateGoalStrip(w) {
    let siloParts = 0;
    for (const id of w.siloIds) {
      const s = w.entities[id];
      if (s && s.rocketParts > siloParts) siloParts = s.rocketParts;
    }
    const goals = [
      { label: '발전', done: w.generatorIds.length > 0 && w.poleIds.length > 0, kind: ENT_GENERATOR },
      { label: '채굴', done: w.drillIds.length >= 2, kind: ENT_DRILL },
      { label: '제련', done: w.furnaceIds.length >= 2, kind: ENT_FURNACE },
      { label: '조립', done: w.assemblerIds.length >= 1, kind: ENT_ASSEMBLER },
      { label: '연구', done: w.labIds.length >= 1, kind: ENT_LAB },
      { label: '로켓공학', done: !!w.unlockedTechs.rocketry, kind: ENT_LAB },
      { label: `발사 ${w.rocketLaunches > 0 ? '✓' : `${siloParts}/${ROCKET_PARTS_REQUIRED}`}`, done: w.rocketLaunches > 0, kind: ENT_SILO },
    ];
    let firstUndone = -1;
    for (let i = 0; i < goals.length; i++) {
      if (!goals[i].done) { firstUndone = i; break; }
    }
    document.getElementById('goal-strip').innerHTML = goals.map((g, i) => `
      <span class="goal-chip ${g.done ? 'done' : i === firstUndone ? 'next' : ''}">
        <span class="g-dot">${g.done ? '✓' : i + 1}</span>${g.label}
      </span>
    `).join('<span class="g-arr">›</span>');
    return firstUndone >= 0 ? goals[firstUndone].kind : -1;
  }

  renderInspector() {
    const el = document.getElementById('inspector');
    const id = this.app.uiState.selectedEntityId;
    const w = this.app.world;
    const e = id !== -1 ? w.entities[id] : null;
    if (!e) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');

    const spec = ENTITY_SPECS[e.kind];
    const sm = STATUS_META[e.status] || STATUS_META[ST_IDLE];
    const sat = getSatisfaction(w, e);

    let reason = '';
    if (e.status === ST_NO_POWER) reason = '전봇대 공급 범위 밖입니다. 전봇대를 가까이 배치하세요.';
    else if (e.status === ST_LOW_POWER) reason = `발전량 부족으로 속도가 ${Math.round(sat / 10)}%로 저하되었습니다.`;
    else if (e.status === ST_OUTPUT_FULL) reason = '출력 벨트나 버퍼가 가득 차서 대기 중입니다.';
    else if (e.status === ST_NO_INPUT) {
      reason = e.statusDetail > 0
        ? `재료 '${ITEMS[e.statusDetail].name}' 부족으로 대기 중입니다.`
        : '입력 재료를 기다리는 중입니다.';
    } else if (e.status === ST_NO_ORE) reason = '채굴기 아래 광석이 고갈되었습니다.';
    else if (e.status === ST_NO_RECIPE) reason = '아래에서 레시피를 선택하세요.';
    else if (e.status === ST_NO_FUEL) reason = '석탄 연료를 넣어주세요.';
    else if (e.status === ST_WORKING) reason = '정상 가동 중입니다.';

    // Progress percentage
    let progPct = 0;
    if (e.kind === ENT_DRILL) progPct = Math.min(100, Math.round(e.progress / (ENTITY_SPECS[ENT_DRILL].mineTicks * PWR_SCALE) * 100));
    else if ((e.kind === ENT_FURNACE || e.kind === ENT_ASSEMBLER) && e.recipeId) {
      const r = RECIPE_BY_ID[e.recipeId];
      if (r) progPct = Math.min(100, Math.round(e.progress / (r.ticks * PWR_SCALE) * 100));
    } else if (e.kind === ENT_LAB) progPct = Math.min(100, Math.round(e.progress / (LAB_CYCLE_TICKS * PWR_SCALE) * 100));
    else if (e.kind === ENT_SILO) progPct = Math.min(100, Math.round(e.rocketParts / ROCKET_PARTS_REQUIRED * 100));
    else if (e.kind === ENT_GENERATOR) progPct = Math.min(100, Math.round(e.fuelTicksLeft / (ITEMS[ITEM_ID.coal].fuelTicks * PWR_SCALE) * 100));

    const bufChips = (buf) => {
      if (!buf) return '';
      const es = Object.entries(buf).filter(([, v]) => v > 0);
      if (es.length === 0) return '<span class="muted">비어 있음</span>';
      return es.map(([k, v]) => `<span class="buf-chip"><img src="${this.getIconURL(`item_${ITEMS[+k].id}`)}">${ITEMS[+k].name} <b>${v}</b></span>`).join('');
    };

    let extra = '';
    if (e.kind === ENT_ASSEMBLER) {
      extra = `<div class="insp-sec"><div class="insp-lbl">레시피 선택</div><div class="rec-grid">${
        ASSEMBLER_RECIPES.map((r) => {
          const out = ITEMS[r.outIds[0]];
          return `<button class="rec-btn ${e.recipeId === r.id ? 'active' : ''}" data-rec="${r.id}" title="${r.name} (${r.inIds.map((iid, i) => `${ITEMS[iid].name} ${r.inCounts[i]}`).join(' + ')})">
            <img src="${this.getIconURL(`item_${out.id}`)}">
          </button>`;
        }).join('')
      }</div></div>`;
    } else if (isSplitterKind(e.kind)) {
      extra = `<div class="insp-sec"><div class="insp-lbl">출력 우선순위</div><div class="pri-row">
        ${[['균등',0],['좌측 우선',1],['우측 우선',2]].map(([lbl, v]) => `<button class="tbtn ${e.splitPriority === v ? 'active' : ''}" data-pri="${v}">${lbl}</button>`).join('')}
      </div></div>`;
    } else if (e.kind === ENT_GENERATOR) {
      extra = `<div class="insp-sec"><div class="insp-lbl">연료: 석탄 ${e.fuelCount}개</div><button id="btn-feed-coal" class="tbtn">+ 석탄 5개 투입</button></div>`;
    } else if (e.kind === ENT_CHEST) {
      extra = `<div class="insp-sec"><div class="insp-lbl">보관함 (${countBufMap(e.inBuf)}/${MAX_CHEST_ITEMS})</div><div class="buf-list">${bufChips(e.inBuf)}</div></div>`;
    } else if (e.kind === ENT_SILO) {
      extra = `<div class="insp-sec"><div class="insp-lbl">로켓 부품 ${e.rocketParts}/${ROCKET_PARTS_REQUIRED}</div><div class="buf-list">${bufChips(e.inBuf)}</div></div>`;
    }

    el.innerHTML = `
      <div class="insp-hdr">
        <img src="${this.getIconURL(this.entityIconKey(e.kind))}" alt="">
        <div>
          <div class="insp-title">${spec.name} <span class="muted">(${e.x}, ${e.y})</span></div>
          <span class="st-badge" style="border-color:${sm.color};color:${sm.color}">${sm.label}</span>
        </div>
        <button id="insp-close" class="tbtn">✕</button>
      </div>
      ${reason ? `<div class="insp-reason">${reason}</div>` : ''}
      ${!isSplitterKind(e.kind) && e.kind !== ENT_CHEST && e.kind !== ENT_POLE && !isBeltKind(e.kind) ? `<div class="insp-bar"><i style="width:${progPct}%;background:${sm.color}"></i></div>` : ''}
      ${(e.inBuf && e.kind !== ENT_CHEST) ? `<div class="insp-sec"><div class="insp-lbl">입력 버퍼</div><div class="buf-list">${bufChips(e.inBuf)}</div></div>` : ''}
      ${e.outBuf ? `<div class="insp-sec"><div class="insp-lbl">출력 버퍼</div><div class="buf-list">${bufChips(e.outBuf)}</div></div>` : ''}
      ${extra}
      <div class="insp-foot">
        <span>전력: ${spec.powerKW ? `${spec.powerKW} kW (${Math.round(sat / 10)}%)` : spec.genKW ? `+${Math.round(spec.genKW * w.genMult / 1000)} kW` : '-'}</span>
        <button id="insp-del" class="tbtn danger">철거</button>
      </div>
    `;

    el.querySelector('#insp-close').addEventListener('click', () => { this.app.uiState.selectedEntityId = -1; el.classList.add('hidden'); });
    el.querySelector('#insp-del').addEventListener('click', () => {
      this.app.removeEntityWithUndo(e.id);
      this.app.uiState.selectedEntityId = -1;
      el.classList.add('hidden');
    });
    el.querySelectorAll('button[data-rec]').forEach((b) => {
      b.addEventListener('click', () => {
        const before = { x: e.x, y: e.y, dir: e.dir, recipeId: e.recipeId, splitPriority: e.splitPriority };
        e.recipeId = b.dataset.rec;
        e.progress = 0;
        const after = { x: e.x, y: e.y, dir: e.dir, recipeId: e.recipeId, splitPriority: e.splitPriority };
        pushUndo(w, { ops: [{ type: 'mutate', invType: 'mutate', before, after }] });
        this.app.uiState.toolRecipeId = b.dataset.rec;
        SFX.playClick();
        this.renderInspector();
      });
    });
    el.querySelectorAll('button[data-pri]').forEach((b) => {
      b.addEventListener('click', () => {
        e.splitPriority = +b.dataset.pri;
        SFX.playClick();
        this.renderInspector();
      });
    });
    const feedBtn = el.querySelector('#btn-feed-coal');
    if (feedBtn) {
      feedBtn.addEventListener('click', () => {
        const avail = w.sandboxMode ? 5 : Math.min(5, w.playerInv[ITEM_ID.coal] || 0);
        if (avail <= 0) { SFX.playError(); this.showToast('인벤토리에 석탄이 부족합니다'); return; }
        if (!w.sandboxMode) w.playerInv[ITEM_ID.coal] -= avail;
        else addProduced(w, ITEM_ID.coal, avail);
        e.fuelItem = ITEM_ID.coal;
        e.fuelCount += avail;
        SFX.playClick();
        this.renderInspector();
      });
    }
  }

  _renderMinimap(w, cam) {
    const ctx = this.minimapCtx;
    const S = 128;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const scale = GRID_W / S;

    for (let py = 0; py < S; py++) {
      const gy = Math.floor(py * scale);
      const base = gy * GRID_W;
      for (let px = 0; px < S; px++) {
        const gx = Math.floor(px * scale);
        const idx = base + gx;
        const p = (py * S + px) * 4;
        const k = w.tileKind[idx];
        if (k !== 0) {
          if (isBeltKind(k)) { d[p] = 234; d[p + 1] = 179; d[p + 2] = 8; }
          else if (k === ENT_SILO) { d[p] = 248; d[p + 1] = 113; d[p + 2] = 113; }
          else if (k === ENT_LAB) { d[p] = 56; d[p + 1] = 189; d[p + 2] = 248; }
          else if (k === ENT_GENERATOR) { d[p] = 249; d[p + 1] = 115; d[p + 2] = 22; }
          else if (k === ENT_ASSEMBLER) { d[p] = 96; d[p + 1] = 165; d[p + 2] = 250; }
          else if (k === ENT_FURNACE) { d[p] = 161; d[p + 1] = 161; d[p + 2] = 170; }
          else { d[p] = 203; d[p + 1] = 213; d[p + 2] = 225; }
        } else {
          const ok = w.oreKind[idx];
          if (ok === 1) { d[p] = 96; d[p + 1] = 135; d[p + 2] = 165; }
          else if (ok === 2) { d[p] = 195; d[p + 1] = 110; d[p + 2] = 66; }
          else if (ok === 3) { d[p] = 30; d[p + 1] = 34; d[p + 2] = 40; }
          else if (ok === 4) { d[p] = 148; d[p + 1] = 142; d[p + 2] = 128; }
          else { d[p] = 48; d[p + 1] = 55; d[p + 2] = 49; }
        }
        d[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Draw viewport frame
    const halfW = (this.app.renderer.viewW * 0.5) / cam.zoom;
    const halfH = (this.app.renderer.viewH * 0.5) / cam.zoom;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      (cam.x - halfW) / scale,
      (cam.y - halfH) / scale,
      (halfW * 2) / scale,
      (halfH * 2) / scale
    );
  }
}
