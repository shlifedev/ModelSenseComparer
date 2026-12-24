// Bilingual (EN + KO) Command & Wire-Filtered Node Search Popup.
// Opens via Space/Tab/Double-click (all nodes) OR dropping a wire on empty space
// (filtered strictly to nodes with a compatible port!).

import { CATEGORY_META, TYPE_COLORS } from '../core/types.js';
import { CREATABLE_NODE_DEFS } from '../core/nodes.js';
import { filterNodesForWire } from '../core/graph.js';

export class SearchPopup {
  constructor(rootEl, onSelect) {
    this.rootEl = rootEl;
    this.onSelect = onSelect;
    this.isOpen = false;
    this.items = [];
    this.filtered = [];
    this.activeIdx = 0;
    this.context = null;

    this.el = document.createElement('div');
    this.el.className = 'search-popup hidden';
    this.el.innerHTML = `
      <div class="search-popup-header">
        <span class="search-badge">노드 추가</span>
        <input type="text" class="search-input" placeholder="노드 이름 검색 (예: noise, 노이즈, fresnel, lerp)..." autocomplete="off" />
      </div>
      <div class="search-list"></div>
      <div class="search-footer">↑↓ 선택 · Enter 추가 · Esc 닫기</div>
    `;
    this.rootEl.appendChild(this.el);

    this.badgeEl = this.el.querySelector('.search-badge');
    this.inputEl = this.el.querySelector('.search-input');
    this.listEl = this.el.querySelector('.search-list');

    this.inputEl.addEventListener('input', () => this._filter());
    this.inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.activeIdx = Math.min(this.filtered.length - 1, this.activeIdx + 1);
        this._renderList();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.activeIdx = Math.max(0, this.activeIdx - 1);
        this._renderList();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this._commit(this.filtered[this.activeIdx]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      }
    });

    document.addEventListener('pointerdown', (e) => {
      if (this.isOpen && !this.el.contains(e.target)) this.close();
    });
  }

  open(ctx) {
    this.context = ctx || {};
    this.isOpen = true;

    if (ctx.wireFilter) {
      const { dragKind, portType, portDef } = ctx.wireFilter;
      const matches = filterNodesForWire(CREATABLE_NODE_DEFS, dragKind, portType, portDef);
      this.items = matches.map(m => ({ def: m.def, targetPortId: m.targetPortId }));
      const dirLabel = dragKind === 'output' ? `${portType} → 호환 입력` : `호환 출력 → ${portType}`;
      this.badgeEl.textContent = `타입 필터 (${dirLabel} · ${this.items.length}종)`;
      this.badgeEl.style.borderColor = TYPE_COLORS[portType] || '#38bdf8';
      this.badgeEl.style.color = TYPE_COLORS[portType] || '#38bdf8';
    } else {
      this.items = CREATABLE_NODE_DEFS.map(def => ({ def, targetPortId: null }));
      this.badgeEl.textContent = `전체 노드 (${this.items.length}종)`;
      this.badgeEl.style.borderColor = 'rgba(148,163,184,0.35)';
      this.badgeEl.style.color = '#cbd5e1';
    }

    this.inputEl.value = '';
    this.activeIdx = 0;
    this._filter();

    // Position inside viewport cleanly
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popW = 320;
    const popH = 340;
    const x = Math.min(Math.max(12, ctx.clientX ?? vw * 0.4), vw - popW - 12);
    const y = Math.min(Math.max(52, ctx.clientY ?? vh * 0.3), vh - popH - 12);
    this.el.style.left = `${x}px`;
    this.el.style.top = `${y}px`;
    this.el.classList.remove('hidden');

    requestAnimationFrame(() => this.inputEl.focus());
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
  }

  _filter() {
    const q = this.inputEl.value.trim().toLowerCase();
    if (!q) {
      this.filtered = this.items;
    } else {
      const scored = [];
      for (const item of this.items) {
        const d = item.def;
        const tEn = d.title.toLowerCase();
        const tKo = (d.titleKo || '').toLowerCase();
        const cat = (CATEGORY_META[d.category]?.label || '') + ' ' + d.category;
        const kws = (d.keywords || []).join(' ').toLowerCase();
        let score = 0;
        if (tEn.startsWith(q) || d.type.toLowerCase().startsWith(q)) score = 100;
        else if (tEn.includes(q) || tKo.includes(q)) score = 70;
        else if (kws.includes(q) || cat.toLowerCase().includes(q)) score = 40;
        if (score > 0) scored.push({ item, score });
      }
      scored.sort((a, b) => b.score - a.score || a.item.def.title.localeCompare(b.item.def.title));
      this.filtered = scored.map(s => s.item);
    }
    this.activeIdx = 0;
    this._renderList();
  }

  _renderList() {
    this.listEl.innerHTML = '';
    if (!this.filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'search-empty';
      empty.textContent = '조건에 맞는 노드가 없어요.';
      this.listEl.appendChild(empty);
      return;
    }
    const maxRender = Math.min(this.filtered.length, 48);
    for (let i = 0; i < maxRender; i++) {
      const item = this.filtered[i];
      const d = item.def;
      const cat = CATEGORY_META[d.category] || CATEGORY_META.special;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `search-item${i === this.activeIdx ? ' active' : ''}`;
      const portHint = item.targetPortId ? `<span class="search-port-hint">→ ${item.targetPortId}</span>` : '';
      row.innerHTML = `
        <span class="cat-dot" style="background:${cat.color}"></span>
        <span class="search-item-main">
          <span class="search-item-title">${d.title}</span>
          <span class="search-item-sub">${d.titleKo || cat.label}</span>
        </span>
        ${portHint}
        <span class="search-item-cat">${cat.label}</span>
      `;
      row.addEventListener('mouseenter', () => {
        this.activeIdx = i;
        this.listEl.querySelectorAll('.search-item').forEach((el, idx) => el.classList.toggle('active', idx === i));
      });
      row.addEventListener('click', () => this._commit(item));
      this.listEl.appendChild(row);
    }
    const activeEl = this.listEl.children[this.activeIdx];
    activeEl?.scrollIntoView({ block: 'nearest' });
  }

  _commit(item) {
    if (!item) return;
    const ctx = this.context;
    this.close();
    this.onSelect?.(item, ctx);
  }
}
