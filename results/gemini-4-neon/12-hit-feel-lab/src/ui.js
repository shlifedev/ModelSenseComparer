(function (App) {
  'use strict';

  const { CATEGORIES, ELEMENT_DEFS, PRESET_DEFS, VFX_BUDGET_POLICY } = App.Config;

  class LabUI {
    constructor(app) {
      this.app = app;
      this.activeCategory = 'all';
      this.editTarget = 'A'; // 'A' or 'B' in split mode
      this.cardRefs = new Map();
      this.toastTimer = null;

      this.cacheElements();
      this.buildCategoryTabs();
      this.buildElementCards();
      this.buildBudgetPolicyList();
      this.bindEvents();
      this.syncAll();
    }

    cacheElements() {
      this.el = {
        presetBtns: Array.from(document.querySelectorAll('#presetButtons [data-preset]')),
        viewBtns: Array.from(document.querySelectorAll('#viewModeButtons [data-view]')),
        countBtns: Array.from(document.querySelectorAll('#enemyCountButtons [data-count]')),
        btnReset: document.getElementById('btnReset'),
        btnDemoToggle: document.getElementById('btnDemoToggle'),
        btnAudioMute: document.getElementById('btnAudioMute'),
        btnExportJson: document.getElementById('btnExportJson'),

        demoBanner: document.getElementById('demoBanner'),
        demoStageTitle: document.getElementById('demoStageTitle'),
        demoStageDesc: document.getElementById('demoStageDesc'),
        demoProgressFill: document.getElementById('demoProgressFill'),
        btnDemoPrev: document.getElementById('btnDemoPrev'),
        btnDemoNext: document.getElementById('btnDemoNext'),
        btnDemoTakeover: document.getElementById('btnDemoTakeover'),
        audioUnlockPill: document.getElementById('audioUnlockPill'),

        splitControlsBar: document.getElementById('splitControlsBar'),
        selectPresetA: document.getElementById('selectPresetA'),
        selectPresetB: document.getElementById('selectPresetB'),
        selectSplitAudio: document.getElementById('selectSplitAudio'),

        controlsLegend: document.getElementById('controlsLegend'),
        budgetPill: document.getElementById('budgetPill'),
        budgetDot: document.getElementById('budgetDot'),
        budgetSummary: document.getElementById('budgetSummary'),
        budgetPopover: document.getElementById('budgetPopover'),
        budgetMeters: document.getElementById('budgetMeters'),
        budgetTierList: document.getElementById('budgetTierList'),
        btnToggleBudget: document.getElementById('btnToggleBudget'),
        btnCloseBudget: document.getElementById('btnCloseBudget'),

        btnStepBack: document.getElementById('btnStepBack'),
        btnPausePlay: document.getElementById('btnPausePlay'),
        btnStepFwd: document.getElementById('btnStepFwd'),
        btnStepFwd5: document.getElementById('btnStepFwd5'),
        btnReturnLive: document.getElementById('btnReturnLive'),
        speedBtns: Array.from(document.querySelectorAll('#speedButtons [data-speed]')),
        btnDebugOverlay: document.getElementById('btnDebugOverlay'),
        fpsReadout: document.getElementById('fpsReadout'),
        frameReadout: document.getElementById('frameReadout'),

        enabledCountLabel: document.getElementById('enabledCountLabel'),
        btnAllOn: document.getElementById('btnAllOn'),
        btnAllOff: document.getElementById('btnAllOff'),
        editTargetBar: document.getElementById('editTargetBar'),
        editTargetBtns: Array.from(document.querySelectorAll('#editTargetBar [data-target]')),
        catTabs: document.getElementById('catTabs'),
        anatomyList: document.getElementById('anatomyList'),

        jsonModal: document.getElementById('jsonModal'),
        jsonTextarea: document.getElementById('jsonTextarea'),
        jsonStatus: document.getElementById('jsonStatus'),
        btnCloseModal: document.getElementById('btnCloseModal'),
        btnCopyJsonNow: document.getElementById('btnCopyJsonNow'),
        btnImportJson: document.getElementById('btnImportJson'),
        toast: document.getElementById('toast'),
      };
    }

    buildCategoryTabs() {
      this.el.catTabs.innerHTML = '';
      for (const cat of CATEGORIES) {
        const btn = document.createElement('button');
        btn.className = 'cat-tab' + (cat.id === this.activeCategory ? ' active' : '');
        btn.textContent = cat.label;
        btn.dataset.cat = cat.id;
        btn.addEventListener('click', () => {
          this.activeCategory = cat.id;
          this.el.catTabs.querySelectorAll('.cat-tab').forEach((b) => {
            b.classList.toggle('active', b.dataset.cat === cat.id);
          });
          this.filterCards();
        });
        this.el.catTabs.appendChild(btn);
      }
    }

    buildElementCards() {
      this.el.anatomyList.innerHTML = '';
      this.cardRefs.clear();

      for (const def of ELEMENT_DEFS) {
        const card = document.createElement('div');
        card.className = 'elem-card';
        card.dataset.key = def.key;
        card.dataset.cat = def.category;

        const head = document.createElement('div');
        head.className = 'elem-head';

        const left = document.createElement('div');
        left.className = 'elem-left';

        const dot = document.createElement('span');
        dot.className = 'pulse-dot';

        const toggle = document.createElement('input');
        toggle.type = 'checkbox';
        toggle.className = 'elem-toggle';
        toggle.setAttribute('aria-label', `${def.name} 켜기/끄기`);

        const nameSpan = document.createElement('span');
        nameSpan.className = 'elem-name';
        nameSpan.textContent = def.name;

        left.append(dot, toggle, nameSpan);
        if (!def.core) {
          const ext = document.createElement('span');
          ext.className = 'elem-badge-ext';
          ext.textContent = '확장';
          left.appendChild(ext);
        }

        const valSpan = document.createElement('span');
        valSpan.className = 'elem-val';

        head.append(left, valSpan);

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'elem-slider';
        slider.min = String(def.min);
        slider.max = String(def.max);
        slider.step = String(def.step);

        const notes = document.createElement('div');
        notes.className = 'elem-notes';

        const why = document.createElement('div');
        why.className = 'note-why';
        why.innerHTML = `<b>먹힘</b>${def.whyWorks}`;

        const brk = document.createElement('div');
        brk.className = 'note-break';
        brk.innerHTML = `<b>과함</b>${def.whyBreaks}`;

        notes.append(why, brk);
        card.append(head, slider, notes);

        toggle.addEventListener('change', () => {
          this.app.audio.unlock();
          const cfg = this.getEditingConfig();
          const entry = cfg.elements[def.key];
          entry.enabled = toggle.checked;
          if (entry.enabled && entry.value === 0) {
            // Give a sensible non-zero default from heavy preset when re-enabling from 0
            const fallback = PRESET_DEFS.heavy.values[def.key][1];
            entry.value = fallback > 0 ? fallback : def.step * 2;
          }
          this.onConfigMutated();
        });

        slider.addEventListener('input', () => {
          this.app.audio.unlock();
          const cfg = this.getEditingConfig();
          const v = Number(slider.value);
          cfg.elements[def.key].value = v;
          if (v > 0 && !cfg.elements[def.key].enabled) {
            cfg.elements[def.key].enabled = true;
          }
          this.onConfigMutated();
        });

        this.el.anatomyList.appendChild(card);
        this.cardRefs.set(def.key, { card, toggle, slider, valSpan, def });
      }
    }

    buildBudgetPolicyList() {
      this.el.budgetTierList.innerHTML = '';
      for (const t of VFX_BUDGET_POLICY.tiers) {
        const row = document.createElement('div');
        row.className = 'budget-tier-row';
        row.innerHTML = `
          <span class="tier-tag" style="background:${t.color}">${t.tier}</span>
          <div>
            <div class="tier-name">${t.name}</div>
            <div class="tier-items">${t.items}</div>
            <div class="tier-rule">${t.rule}</div>
          </div>
        `;
        this.el.budgetTierList.appendChild(row);
      }
    }

    bindEvents() {
      this.el.presetBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.app.audio.unlock();
          if (this.app.demo.active) this.app.demo.stop();
          const presetId = btn.dataset.preset;
          this.app.applyPreset(this.app.viewMode === 'split' ? this.editTarget : 'A', presetId);
          this.showToast(`프리셋 적용: ${PRESET_DEFS[presetId].name}`);
        });
      });

      this.el.viewBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.app.audio.unlock();
          if (this.app.demo.active) this.app.demo.stop();
          this.app.setViewMode(btn.dataset.view);
        });
      });

      this.el.countBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.app.audio.unlock();
          if (this.app.demo.active) this.app.demo.stop();
          this.app.setEnemyCount(Number(btn.dataset.count));
        });
      });

      this.el.btnReset.addEventListener('click', () => {
        this.app.audio.unlock();
        this.app.syncReset();
        this.showToast('동일 시드로 전투를 리셋했습니다');
      });

      this.el.btnDemoToggle.addEventListener('click', () => {
        this.app.audio.unlock();
        if (this.app.demo.active) {
          this.app.demo.stop();
        } else {
          this.app.demo.start(0);
        }
      });

      this.el.btnDemoPrev.addEventListener('click', () => {
        this.app.audio.unlock();
        this.app.demo.prevStage();
      });
      this.el.btnDemoNext.addEventListener('click', () => {
        this.app.audio.unlock();
        this.app.demo.nextStage();
      });
      this.el.btnDemoTakeover.addEventListener('click', () => {
        this.app.audio.unlock();
        this.app.demo.stop();
        this.showToast('직접 조작 모드로 전환했습니다');
      });

      this.el.audioUnlockPill.addEventListener('click', () => {
        this.app.audio.unlock();
        this.updateAudioUnlockBanner();
      });

      this.el.btnAudioMute.addEventListener('click', () => {
        this.app.audio.unlock();
        this.app.audio.setMuted(!this.app.audio.muted);
        this.syncTopbar();
      });

      // Split controls
      this.el.selectPresetA.addEventListener('change', () => {
        const val = this.el.selectPresetA.value;
        if (val !== 'custom') this.app.applyPreset('A', val);
      });
      this.el.selectPresetB.addEventListener('change', () => {
        const val = this.el.selectPresetB.value;
        if (val !== 'custom') this.app.applyPreset('B', val);
      });
      this.el.selectSplitAudio.addEventListener('change', () => {
        this.app.setSplitAudioMode(this.el.selectSplitAudio.value);
      });

      this.el.editTargetBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.editTarget = btn.dataset.target;
          this.syncAll();
        });
      });

      // Clickable controls legend chips for quick mouse testing
      this.el.controlsLegend.querySelectorAll('.key-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          this.app.audio.unlock();
          const act = chip.dataset.action;
          if (act === 'attack' || act === 'heavy' || act === 'dash' || act === 'finisher') {
            if (this.app.demo.active) this.app.demo.stop();
            this.app.triggerManualAction(act);
          }
        });
      });

      // Budget popover
      this.el.budgetPill.addEventListener('click', () => {
        this.el.budgetPopover.classList.toggle('visible');
      });
      this.el.btnCloseBudget.addEventListener('click', () => {
        this.el.budgetPopover.classList.remove('visible');
      });
      this.el.btnToggleBudget.addEventListener('click', () => {
        this.app.setBudgetEnabled(!this.app.budgetEnabled);
        this.syncBudgetStatus();
      });

      // Timeline controls
      this.el.btnStepBack.addEventListener('click', () => this.app.stepHistory(-1));
      this.el.btnPausePlay.addEventListener('click', () => this.app.togglePause());
      this.el.btnStepFwd.addEventListener('click', () => this.app.stepForward(1));
      this.el.btnStepFwd5.addEventListener('click', () => this.app.stepForward(5));
      this.el.btnReturnLive.addEventListener('click', () => this.app.returnToLive());

      this.el.speedBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.app.playbackSpeed = Number(btn.dataset.speed);
          this.syncTimelineControls();
        });
      });

      this.el.btnDebugOverlay.addEventListener('click', () => {
        this.app.showDebug = !this.app.showDebug;
        this.el.btnDebugOverlay.classList.toggle('active', this.app.showDebug);
      });

      // All ON / OFF
      this.el.btnAllOn.addEventListener('click', () => {
        const cfg = this.getEditingConfig();
        for (const def of ELEMENT_DEFS) {
          cfg.elements[def.key].enabled = true;
          if (cfg.elements[def.key].value === 0) {
            cfg.elements[def.key].value = PRESET_DEFS.heavy.values[def.key][1];
          }
        }
        this.onConfigMutated();
      });
      this.el.btnAllOff.addEventListener('click', () => {
        const cfg = this.getEditingConfig();
        for (const def of ELEMENT_DEFS) {
          cfg.elements[def.key].enabled = false;
        }
        this.onConfigMutated();
      });

      // JSON export/import modal
      this.el.btnExportJson.addEventListener('click', () => this.openJsonModal());
      this.el.btnCloseModal.addEventListener('click', () => this.closeJsonModal());
      this.el.jsonModal.addEventListener('click', (e) => {
        if (e.target === this.el.jsonModal) this.closeJsonModal();
      });
      this.el.btnCopyJsonNow.addEventListener('click', () => this.copyJsonText());
      this.el.btnImportJson.addEventListener('click', () => this.applyJsonFromTextarea());
    }

    getEditingConfig() {
      if (this.app.viewMode === 'split' && this.editTarget === 'B') {
        return this.app.worldB.config;
      }
      return this.app.worldA.config;
    }

    onConfigMutated() {
      const cfg = this.getEditingConfig();
      cfg.presetId = App.Config.detectMatchingPreset(cfg);
      this.syncAll();
    }

    filterCards() {
      this.cardRefs.forEach(({ card, def }) => {
        const show = this.activeCategory === 'all' || def.category === this.activeCategory;
        card.style.display = show ? 'flex' : 'none';
      });
    }

    syncAll() {
      this.syncTopbar();
      this.syncCards();
      this.syncSplitControls();
      this.syncTimelineControls();
      this.syncBudgetStatus();
      this.updateAudioUnlockBanner();
    }

    syncTopbar() {
      const activeCfg = this.getEditingConfig();
      const matched = App.Config.detectMatchingPreset(activeCfg);

      this.el.presetBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.preset === matched);
      });
      this.el.viewBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.view === this.app.viewMode);
      });
      this.el.countBtns.forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.count) === this.app.enemyCount);
      });

      this.el.btnDemoToggle.classList.toggle('active', this.app.demo.active);
      this.el.btnDemoToggle.textContent = this.app.demo.active ? '⏹ 데모 중지' : '▶ 자동 데모';
      this.el.demoBanner.classList.toggle('visible', this.app.demo.active);

      this.el.btnAudioMute.textContent = this.app.audio.muted ? '🔇 음소거' : '🔊 소리 ON';
      this.el.btnAudioMute.classList.toggle('active', !this.app.audio.muted);
    }

    syncSplitControls() {
      const isSplit = this.app.viewMode === 'split';
      this.el.splitControlsBar.classList.toggle('visible', isSplit);
      this.el.editTargetBar.classList.toggle('visible', isSplit);

      const mA = App.Config.detectMatchingPreset(this.app.worldA.config);
      const mB = App.Config.detectMatchingPreset(this.app.worldB.config);
      this.el.selectPresetA.value = mA;
      this.el.selectPresetB.value = mB;
      this.el.selectSplitAudio.value = this.app.splitAudioMode;

      this.el.editTargetBtns.forEach((btn) => {
        const isTarget = btn.dataset.target === this.editTarget;
        btn.classList.toggle('active', isTarget);
        const side = btn.dataset.target;
        btn.textContent = isTarget ? `${side} 설정 편집 중` : `${side} 설정 편집`;
        btn.style.borderColor = isTarget ? (side === 'A' ? '#38bdf8' : '#ff6b3d') : '';
        btn.style.color = isTarget ? (side === 'A' ? '#bae6fd' : '#ffd0bf') : '';
      });
    }

    syncCards() {
      const cfg = this.getEditingConfig();
      let enabledCount = 0;

      this.cardRefs.forEach(({ card, toggle, slider, valSpan, def }) => {
        const entry = cfg.elements[def.key];
        if (entry.enabled) enabledCount++;
        toggle.checked = entry.enabled;
        slider.value = String(entry.value);
        valSpan.textContent = entry.enabled ? def.format(entry.value) : `OFF (${def.format(entry.value)})`;
        card.classList.toggle('disabled', !entry.enabled);
      });

      this.el.enabledCountLabel.textContent = `(${enabledCount}/${ELEMENT_DEFS.length} 활성)`;
    }

    syncTimelineControls() {
      this.el.btnPausePlay.textContent = this.app.paused ? '▶ 재생' : '⏸ 일시정지';
      this.el.btnReturnLive.style.display = this.app.scrubIndex !== null ? 'inline-flex' : 'none';
      this.el.speedBtns.forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.speed) === this.app.playbackSpeed);
      });
    }

    syncBudgetStatus() {
      const on = this.app.budgetEnabled;
      this.el.budgetDot.classList.toggle('off', !on);
      this.el.btnToggleBudget.textContent = on ? '예산 보호: ON' : '예산 보호: OFF (무제한)';
      this.el.btnToggleBudget.classList.toggle('active', on);
    }

    updateLiveTelemetry(world, fps) {
      this.el.fpsReadout.textContent = `${Math.round(fps)} fps`;

      // Pulse active sidebar cards when their elements trigger in combat
      const inspectWorld =
        this.app.viewMode === 'split' && this.editTarget === 'B' ? this.app.worldB : this.app.worldA;
      const curFrame = inspectWorld.frame;
      this.cardRefs.forEach(({ card, def }) => {
        const last = inspectWorld.elementPulses[def.key];
        const pulsing = last !== undefined && curFrame - last <= 10;
        card.classList.toggle('pulsing', pulsing);
      });

      // VFX Budget summary & meters
      const counts = world.getVFXCounts();
      const caps = VFX_BUDGET_POLICY.caps;
      const bs = world.budgetStats;
      const on = this.app.budgetEnabled;
      this.el.budgetSummary.textContent =
        `시인성 예산 ${on ? 'ON' : 'OFF'} · 파편 ${counts.particles}/${caps.maxParticles} · 숫자 ${counts.damageNumbers}/${caps.maxDamageNumbers} · 병합/컷 ${bs.mergedDamageNumbers + bs.droppedParticles}`;

      if (this.el.budgetPopover.classList.contains('visible')) {
        this.el.budgetMeters.innerHTML = `
          <div class="meter-box"><div class="meter-label">파편 (P3)</div><div class="meter-val">${counts.particles} / ${caps.maxParticles} (컷 ${bs.droppedParticles})</div></div>
          <div class="meter-box"><div class="meter-label">데미지 숫자 (P2)</div><div class="meter-val">${counts.damageNumbers} / ${caps.maxDamageNumbers} (병합 ${bs.mergedDamageNumbers})</div></div>
          <div class="meter-box"><div class="meter-label">바닥 자국 (P4)</div><div class="meter-val">${counts.decals} / ${caps.maxGroundDecals} (컷 ${bs.droppedDecals})</div></div>
          <div class="meter-box"><div class="meter-label">임팩트 링 (P1)</div><div class="meter-val">${counts.rings} / ${caps.maxImpactRings} (컷 ${bs.droppedRings})</div></div>
          <div class="meter-box"><div class="meter-label">오디오 보이스 (P1)</div><div class="meter-val">${this.app.audio.activeVoices} / ${caps.maxAudioVoices} (병합 ${this.app.audio.coalescedCount})</div></div>
          <div class="meter-box"><div class="meter-label">활성 적 수</div><div class="meter-val">${counts.enemies} 마리</div></div>
        `;
      }

      // Demo progress bar
      if (this.app.demo.active) {
        const stage = this.app.demo.getCurrentStage();
        this.el.demoStageTitle.textContent = stage.title;
        this.el.demoStageDesc.textContent = stage.desc;
        this.el.demoProgressFill.style.width = `${Math.round(this.app.demo.getProgress() * 100)}%`;
      }

      this.updateAudioUnlockBanner();
    }

    updateAudioUnlockBanner() {
      const show = !this.app.audio.muted && this.app.audio.isSuspended();
      this.el.audioUnlockPill.classList.toggle('visible', show);
    }

    updateFrameReadout(snap, sideLabel) {
      if (!snap) return;
      const prefix = sideLabel ? `[${sideLabel}] ` : '';
      this.el.frameReadout.textContent = prefix + App.Timeline.summarizeFrameEvent(snap.event);
    }

    openJsonModal() {
      const cfg = this.getEditingConfig();
      const json = App.Config.exportConfigToJSON(cfg, this.app.budgetEnabled);
      this.el.jsonTextarea.value = json;
      this.el.jsonStatus.textContent = '';
      this.el.jsonModal.classList.add('visible');
      this.copyJsonText();
    }

    closeJsonModal() {
      this.el.jsonModal.classList.remove('visible');
    }

    copyJsonText() {
      const text = this.el.jsonTextarea.value;
      const markCopied = () => {
        this.el.jsonStatus.style.color = 'var(--accent-green)';
        this.el.jsonStatus.textContent = '클립보드에 복사되었습니다.';
        this.showToast('단위 포함 타격감 JSON을 복사했습니다');
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(markCopied).catch(() => {
          this.el.jsonTextarea.select();
          try {
            document.execCommand('copy');
            markCopied();
          } catch (_) {
            this.el.jsonStatus.textContent = '텍스트를 선택했습니다 (Cmd/Ctrl+C로 복사).';
          }
        });
      } else {
        this.el.jsonTextarea.select();
        try {
          document.execCommand('copy');
          markCopied();
        } catch (_) {
          this.el.jsonStatus.textContent = '텍스트를 선택했습니다 (Cmd/Ctrl+C로 복사).';
        }
      }
    }

    applyJsonFromTextarea() {
      try {
        const imported = App.Config.importConfigFromJSON(this.el.jsonTextarea.value);
        if (this.app.viewMode === 'split' && this.editTarget === 'B') {
          this.app.worldB.config = imported;
        } else {
          this.app.worldA.config = imported;
        }
        this.syncAll();
        this.el.jsonStatus.style.color = 'var(--accent-cyan)';
        this.el.jsonStatus.textContent = 'JSON 설정을 현재 실험실에 적용했습니다.';
        this.showToast('JSON 설정이 적용되었습니다');
      } catch (err) {
        this.el.jsonStatus.style.color = 'var(--accent-rose)';
        this.el.jsonStatus.textContent = `JSON 파싱 오류: ${err.message}`;
      }
    }

    showToast(msg) {
      this.el.toast.textContent = msg;
      this.el.toast.classList.add('visible');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.el.toast.classList.remove('visible');
      }, 2000);
    }
  }

  App.LabUI = LabUI;
})(window.HitFeelLab = window.HitFeelLab || {});
