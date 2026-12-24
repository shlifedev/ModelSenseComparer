(function (HFL) {
  'use strict';

  /**
   * Builds and updates the Hit-Feel Dissection Inspector panel,
   * JSON export modal (with file:// safe copy fallback), and live active-pulse dots.
   */
  class UIController {
    constructor(callbacks) {
      this.cb = callbacks;
      this.category = 'all';
      this.cards = {}; // id -> DOM refs
      this.editTarget = 'A'; // 'A' or 'B' in split mode

      this.elPanelList = document.getElementById('param-list');
      this.elCategoryTabs = document.getElementById('category-tabs');
      this.elEditTargetBar = document.getElementById('edit-target-bar');
      this.elJsonModal = document.getElementById('json-modal');
      this.elJsonText = document.getElementById('json-output');
      this.elJsonTitle = document.getElementById('json-modal-title');
      this.elJsonStatus = document.getElementById('json-copy-status');
      this.elBudgetModal = document.getElementById('budget-modal');
      this.elToast = document.getElementById('toast');

      this._buildCategories();
      this._buildParamCards();
      this._bindModals();
    }

    _buildCategories() {
      this.elCategoryTabs.innerHTML = '';
      for (const cat of HFL.CATEGORIES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cat-tab' + (cat.id === this.category ? ' active' : '');
        btn.textContent = cat.label;
        btn.addEventListener('click', () => {
          this.category = cat.id;
          for (const child of this.elCategoryTabs.children) child.classList.remove('active');
          btn.classList.add('active');
          this._filterCards();
        });
        this.elCategoryTabs.appendChild(btn);
      }
    }

    _buildParamCards() {
      this.elPanelList.innerHTML = '';
      this.cards = {};

      for (const def of HFL.PARAM_DEFS) {
        const card = document.createElement('div');
        card.className = 'param-card';
        card.dataset.category = def.category;
        card.dataset.paramId = def.id;

        const header = document.createElement('div');
        header.className = 'param-head';

        const left = document.createElement('label');
        left.className = 'param-toggle';

        const check = document.createElement('input');
        check.type = 'checkbox';
        check.addEventListener('change', () => {
          this.cb.onParamChange(def.id, check.checked, Number(slider.value), this.editTarget);
        });

        const dot = document.createElement('span');
        dot.className = 'pulse-dot';
        dot.style.setProperty('--dot-color', def.color);

        const title = document.createElement('span');
        title.className = 'param-name';
        title.textContent = def.label;

        left.appendChild(check);
        left.appendChild(dot);
        left.appendChild(title);

        const readout = document.createElement('span');
        readout.className = 'param-readout';

        header.appendChild(left);
        header.appendChild(readout);

        const sliderRow = document.createElement('div');
        sliderRow.className = 'param-slider-row';

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = String(def.min);
        slider.max = String(def.max);
        slider.step = String(def.step);
        slider.addEventListener('input', () => {
          const val = Number(slider.value);
          // Auto-enable when dragging a disabled slider upward for smooth feel
          if (!check.checked && val > def.min) {
            check.checked = true;
          }
          this.cb.onParamChange(def.id, check.checked, val, this.editTarget);
        });
        sliderRow.appendChild(slider);

        const notes = document.createElement('div');
        notes.className = 'param-notes';
        const why = document.createElement('div');
        why.className = 'note-why';
        why.innerHTML = `<span class="tag-why">먹힘</span> ${def.why}`;
        const bad = document.createElement('div');
        bad.className = 'note-bad';
        bad.innerHTML = `<span class="tag-bad">과함</span> ${def.tooMuch}`;
        notes.appendChild(why);
        notes.appendChild(bad);

        card.appendChild(header);
        card.appendChild(sliderRow);
        card.appendChild(notes);

        this.elPanelList.appendChild(card);
        this.cards[def.id] = { card, check, slider, readout, dot, def };
      }
      this._filterCards();
    }

    _filterCards() {
      for (const id of Object.keys(this.cards)) {
        const ref = this.cards[id];
        const show = this.category === 'all' || ref.def.category === this.category;
        ref.card.style.display = show ? '' : 'none';
      }
    }

    syncParams(params) {
      for (const def of HFL.PARAM_DEFS) {
        const ref = this.cards[def.id];
        if (!ref) continue;
        const p = params[def.id] || { enabled: false, value: 0 };
        ref.check.checked = !!p.enabled;
        ref.slider.value = String(p.value);
        ref.readout.textContent = p.enabled ? def.format(Number(p.value)) : 'OFF';
        ref.card.classList.toggle('disabled', !p.enabled);
      }
    }

    updateActivePulses(events) {
      if (!events) return;
      for (const def of HFL.PARAM_DEFS) {
        const ref = this.cards[def.id];
        if (!ref) continue;
        const on = events[def.id] > 0;
        ref.dot.classList.toggle('lit', on);
      }
    }

    setSplitModeUI(isSplit) {
      this.elEditTargetBar.classList.toggle('hidden', !isSplit);
      if (!isSplit) this.editTarget = 'A';
    }

    setEditTarget(target) {
      this.editTarget = target === 'B' ? 'B' : 'A';
      const btns = this.elEditTargetBar.querySelectorAll('button[data-target]');
      btns.forEach((b) => b.classList.toggle('active', b.dataset.target === this.editTarget));
    }

    _bindModals() {
      document.getElementById('btn-json-close').addEventListener('click', () => {
        this.elJsonModal.classList.add('hidden');
      });
      this.elJsonModal.addEventListener('click', (ev) => {
        if (ev.target === this.elJsonModal) this.elJsonModal.classList.add('hidden');
      });
      document.getElementById('btn-json-copy-inner').addEventListener('click', () => {
        this._copyText(this.elJsonText.value, (ok) => {
          this.elJsonStatus.textContent = ok ? '클립보드에 복사되었습니다.' : '아래 텍스트를 직접 복사하세요 (Ctrl/Cmd+C).';
          this.showToast(ok ? 'JSON 복사 완료' : '텍스트 선택 후 복사하세요');
        });
      });
      document.getElementById('btn-json-download').addEventListener('click', () => {
        const blob = new Blob([this.elJsonText.value], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'hit-feel-config.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 500);
        this.showToast('hit-feel-config.json 저장됨');
      });

      const budgetBtn = document.getElementById('btn-budget-info');
      if (budgetBtn) {
        budgetBtn.addEventListener('click', () => this.elBudgetModal.classList.remove('hidden'));
      }
      document.getElementById('btn-budget-close').addEventListener('click', () => {
        this.elBudgetModal.classList.add('hidden');
      });
      this.elBudgetModal.addEventListener('click', (ev) => {
        if (ev.target === this.elBudgetModal) this.elBudgetModal.classList.add('hidden');
      });

      this.elEditTargetBar.querySelectorAll('button[data-target]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.setEditTarget(btn.dataset.target);
          this.cb.onEditTargetChange(this.editTarget);
        });
      });
    }

    openJsonModal(jsonString, titleLabel) {
      this.elJsonTitle.textContent = `JSON 내보내기 · ${titleLabel}`;
      this.elJsonText.value = jsonString;
      this.elJsonStatus.textContent = '';
      this.elJsonModal.classList.remove('hidden');
      this._copyText(jsonString, (ok) => {
        this.elJsonStatus.textContent = ok
          ? '클립보드에 자동 복사되었습니다. 실제 프로젝트에 그대로 붙여넣으세요.'
          : 'file:// 권한 제한 시 텍스트를 선택해 Ctrl/Cmd+C 또는 파일 저장을 사용하세요.';
      });
    }

    _copyText(text, done) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => done(true),
          () => this._fallbackCopy(text, done)
        );
      } else {
        this._fallbackCopy(text, done);
      }
    }

    _fallbackCopy(text, done) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        done(!!ok);
      } catch (_err) {
        done(false);
      }
    }

    showToast(msg) {
      this.elToast.textContent = msg;
      this.elToast.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        this.elToast.classList.remove('show');
      }, 1900);
    }
  }

  HFL.UIController = UIController;
})((window.HFL = window.HFL || {}));
