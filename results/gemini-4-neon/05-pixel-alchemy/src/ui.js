// HUD, Interactive Wand Workbench (drag/click reorder + live cast preview),
// Sandbox Brush Toolbar, Demo Stage Banner, and Verify Table Renderer.

import { MATERIALS, MAT } from './materials.js';
import { SPELLS, SPELL_TYPE, describeWandSequence, getSpellIconDataURL } from './spells.js';
import { getZoneAt } from './dungeon.js';

export class UIManager {
  constructor(callbacks) {
    this.cb = callbacks;
    this.wandEditorOpen = false;
    this.selectedSlot = null; // { source: 'wand'|'inv', wandIdx, slotIdx }
    this.el = {};
    this._cacheElements();
    this._bindGlobalButtons();
  }

  _cacheElements() {
    const ids = [
      'hudTop', 'hudBottom', 'hpBar', 'hpText', 'levBar', 'manaBar', 'manaText', 'oxyWrap', 'oxyBar',
      'zoneBadge', 'goldText', 'killText', 'stainRow', 'perfText',
      'wandHotbar', 'bossBarWrap', 'bossName', 'bossBar', 'bossHpText',
      'wandModal', 'wandTabs', 'wandSlots', 'wandPreview', 'spellInventory', 'wandMeta',
      'sandboxPanel', 'matGrid', 'brushSize', 'brushSizeVal', 'sandboxTools', 'sandboxPresets',
      'demoBanner', 'demoStageTitle', 'demoStageDesc', 'demoProgress', 'botBadge', 'botStatusText',
      'verifyOverlay', 'verifySummary', 'verifyTableBody',
      'endOverlay', 'endTitle', 'endSub',
      'toastBanner',
    ];
    for (const id of ids) {
      this.el[id] = document.getElementById(id);
    }
  }

  _bindGlobalButtons() {
    const on = (id, fn) => {
      const node = document.getElementById(id);
      if (node) node.addEventListener('click', fn);
    };
    on('btnOpenWand', () => this.toggleWandEditor());
    on('btnCloseWand', () => this.toggleWandEditor(false));
    on('btnMute', () => {
      const muted = this.cb.onToggleMute();
      const b = document.getElementById('btnMute');
      if (b) b.textContent = muted ? '🔇 음소거' : '🔊 소리';
    });
    on('btnSwapPresetA', () => this.cb.onApplyWandPreset(0));
    on('btnSwapPresetB', () => this.cb.onApplyWandPreset(1));
    on('btnSwapPresetC', () => this.cb.onApplyWandPreset(2));
    on('btnRestart', () => this.cb.onRestart());
    on('btnDemoNext', () => this.cb.onDemoNext());
    on('btnDemoPause', () => this.cb.onDemoPause());
    on('btnDemoTakeControl', () => this.cb.onDemoTakeControl());
  }

  showToast(msg, durationMs = 2400) {
    const t = this.el.toastBanner;
    if (!t) return;
    t.textContent = msg;
    t.classList.add('visible');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('visible'), durationMs);
  }

  configureMode(mode) {
    const show = (el, on, displayVal = 'block') => { if (el) el.style.display = on ? displayVal : 'none'; };
    show(this.el.hudTop, mode !== 'verify', 'flex');
    show(this.el.hudBottom, mode === 'dungeon', 'flex');
    show(this.el.sandboxPanel, mode === 'sandbox', 'block');
    show(this.el.demoBanner, mode === 'demo', 'block');
    show(this.el.verifyOverlay, mode === 'verify', 'flex');
    show(this.el.botBadge, false, 'flex');
    show(this.el.endOverlay, false, 'flex');
    if (this.el.wandModal) this.el.wandModal.style.display = 'none';
    this.wandEditorOpen = false;

    // Hide gold/kills counters in sandbox where there is no player
    if (this.el.goldText) this.el.goldText.style.display = mode === 'sandbox' ? 'none' : '';
    if (this.el.killText) this.el.killText.style.display = mode === 'sandbox' ? 'none' : '';

    // Highlight active mode nav link
    document.querySelectorAll('.mode-link').forEach((a) => {
      a.classList.toggle('active', a.dataset.mode === mode);
    });

    if (mode === 'sandbox') {
      this._buildSandboxUI();
    }
  }

  // ===== DUNGEON / DEMO HUD UPDATE =====
  updateHUD(state) {
    const { player, enemies, world, rigidBodies, fps, mode } = state;

    if (this.el.perfText) {
      this.el.perfText.textContent =
        `${fps} FPS · CA ${world.lastStepMs.toFixed(1)}ms · 활성청크 ${world.activeChunks}/${world.numChunks} · 강체 ${rigidBodies.bodies.length}`;
    }

    if (mode === 'sandbox') {
      if (this.el.zoneBadge) this.el.zoneBadge.textContent = '🧪 샌드박스 놀이터 (좌클릭 칠하기 · 우클릭 지우개 · 휠 붓크기)';
      return;
    }

    if (!player) return;

    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    if (this.el.hpBar) this.el.hpBar.style.width = `${hpPct}%`;
    if (this.el.hpText) this.el.hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    const levPct = Math.max(0, Math.min(100, (player.levitateFuel / player.maxLevitateFuel) * 100));
    if (this.el.levBar) this.el.levBar.style.width = `${levPct}%`;

    const w = player.wand;
    if (w) {
      const mPct = Math.max(0, Math.min(100, (w.mana / w.maxMana) * 100));
      if (this.el.manaBar) this.el.manaBar.style.width = `${mPct}%`;
      if (this.el.manaText) this.el.manaText.textContent = `${Math.floor(w.mana)} / ${w.maxMana}`;
    }

    if (this.el.oxyWrap && this.el.oxyBar) {
      this.el.oxyWrap.style.display = player.oxygen < 99 ? '' : 'none';
      this.el.oxyBar.style.width = `${Math.max(0, player.oxygen)}%`;
    }

    if (this.el.zoneBadge) {
      const zone = getZoneAt(player.x, player.y);
      this.el.zoneBadge.textContent = zone.nameKo;
    }
    if (this.el.goldText) this.el.goldText.textContent = `🪙 ${player.gold}`;
    if (this.el.killText) this.el.killText.textContent = `💀 ${player.kills}`;

    // Active material stain pills
    if (this.el.stainRow) {
      const st = player.stains;
      const pills = [];
      if (st.wet > 10) pills.push(`<span class="stain wet">💧 젖음 ${Math.round(st.wet)}% (방화)</span>`);
      if (st.oiled > 10) pills.push(`<span class="stain oiled">🛢️ 기름 ${Math.round(st.oiled)}% (인화↑)</span>`);
      if (st.burning > 5) pills.push(`<span class="stain burning">🔥 화상 ${Math.round(st.burning)}%</span>`);
      if (st.poisoned > 10) pills.push(`<span class="stain poisoned">☠️ 중독 ${Math.round(st.poisoned)}%</span>`);
      if (st.acidic > 10) pills.push(`<span class="stain acidic">🧪 산성 부식</span>`);
      if (st.slimed > 10) pills.push(`<span class="stain slimed">🟣 점액 둔화</span>`);
      const html = pills.join('');
      if (this._lastStainHtml !== html) {
        this._lastStainHtml = html;
        this.el.stainRow.innerHTML = html;
      }
    }

    // Boss HP Bar when Boss is near
    if (this.el.bossBarWrap && enemies) {
      const boss = enemies.find((e) => e.isBoss && e.alive);
      if (boss && Math.hypot(boss.x - player.x, boss.y - player.y) < 330) {
        this.el.bossBarWrap.style.display = '';
        this.el.bossName.textContent = boss.def.nameKo;
        const bp = Math.max(0, (boss.hp / boss.maxHp) * 100);
        this.el.bossBar.style.width = `${bp}%`;
        this.el.bossHpText.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
      } else {
        this.el.bossBarWrap.style.display = 'none';
      }
    }

    // Wand Hotbar (rebuild only when wand selection or slot layout changes)
    this._syncWandHotbar(player);

    // Game Over / Victory overlays
    if (mode === 'dungeon' && this.el.endOverlay) {
      if (!player.alive) {
        this.el.endOverlay.style.display = 'flex';
        this.el.endTitle.textContent = '연금술사의 최후';
        this.el.endSub.textContent = `처치 ${player.kills} · 황금 ${player.gold} · 다시 도전해서 새로운 주문 조합을 시험해 보세요.`;
      } else if (player.bossDefeated && !this._victoryShown) {
        this._victoryShown = true;
        this.el.endOverlay.style.display = 'flex';
        this.el.endTitle.textContent = '🏆 현자의 돌 획득 — 던전 정복!';
        this.el.endSub.textContent = `연금술 거신을 쓰러뜨렸습니다! (처치 ${player.kills} · 황금 ${player.gold})`;
      }
    }
  }

  _syncWandHotbar(player) {
    const sig = `${player.activeWand}:${player.wands.map((w) => w.slots.join(',')).join('|')}`;
    if (this._lastHotbarSig === sig || !this.el.wandHotbar) return;
    this._lastHotbarSig = sig;

    const wrap = this.el.wandHotbar;
    wrap.innerHTML = '';
    player.wands.forEach((w, idx) => {
      const card = document.createElement('button');
      card.className = `wand-card ${idx === player.activeWand ? 'active' : ''}`;
      card.onclick = () => this.cb.onSelectWand(idx);
      const icons = w.slots
        .filter(Boolean)
        .slice(0, 6)
        .map((id) => `<img src="${getSpellIconDataURL(id)}" title="${SPELLS[id]?.nameKo || id}" />`)
        .join('');
      card.innerHTML = `<div class="wand-key">${idx + 1}</div><div class="wand-info"><div class="wand-title">${w.name}</div><div class="wand-mini-slots">${icons}</div></div>`;
      wrap.appendChild(card);
    });
  }

  // ===== WAND WORKBENCH MODAL (Click-to-Swap / Reorder + Live Cast Preview) =====
  toggleWandEditor(force = null) {
    const next = force !== null ? force : !this.wandEditorOpen;
    this.wandEditorOpen = next;
    this.selectedSlot = null;
    if (this.el.wandModal) {
      this.el.wandModal.style.display = next ? 'flex' : 'none';
    }
    if (next) this.renderWandEditor();
    if (this.cb.onWandEditorToggled) this.cb.onWandEditorToggled(next);
  }

  renderWandEditor() {
    const player = this.cb.getPlayer();
    if (!player || !this.el.wandSlots) return;
    const wandIdx = player.activeWand;
    const wand = player.wands[wandIdx];

    // Wand tabs
    this.el.wandTabs.innerHTML = '';
    player.wands.forEach((w, i) => {
      const btn = document.createElement('button');
      btn.className = `tab-btn ${i === wandIdx ? 'active' : ''}`;
      btn.textContent = `${i + 1}. ${w.name}`;
      btn.onclick = () => {
        this.cb.onSelectWand(i);
        this.selectedSlot = null;
        this.renderWandEditor();
      };
      this.el.wandTabs.appendChild(btn);
    });

    if (this.el.wandMeta) {
      this.el.wandMeta.textContent = `최대 마나 ${wand.maxMana} · 재생 ${wand.manaRegen}/s · 재충전 ${wand.rechargeTime}f · 슬롯 ${wand.capacity}개 (슬롯 2개를 순서대로 클릭하면 자리 교체!)`;
    }

    // Ordered Wand Slots with left/right shift buttons
    this.el.wandSlots.innerHTML = '';
    for (let i = 0; i < wand.capacity; i++) {
      const spId = wand.slots[i];
      const sp = spId ? SPELLS[spId] : null;
      const isSel = this.selectedSlot && this.selectedSlot.source === 'wand' && this.selectedSlot.slotIdx === i;
      const slot = document.createElement('div');
      slot.className = `spell-slot ${sp ? sp.type : 'empty'} ${isSel ? 'selected' : ''}`;
      slot.innerHTML = sp
        ? `<div class="slot-num">${i + 1}</div>
           <img src="${getSpellIconDataURL(spId)}" />
           <div class="slot-name">${sp.nameKo}</div>
           <div class="slot-mana">${sp.mana}MP</div>
           <div class="slot-arrows">
             <span class="arr" data-dir="-1" title="앞으로 이동">◀</span>
             <span class="arr" data-dir="1" title="뒤로 이동">▶</span>
           </div>`
        : `<div class="slot-num">${i + 1}</div><div class="slot-empty">빈 슬롯</div>`;

      slot.onclick = (ev) => {
        const arr = ev.target.closest('.arr');
        if (arr) {
          ev.stopPropagation();
          const dir = Number(arr.dataset.dir);
          const target = i + dir;
          if (target >= 0 && target < wand.capacity) {
            const tmp = wand.slots[i];
            wand.slots[i] = wand.slots[target];
            wand.slots[target] = tmp;
            wand.deckIndex = 0;
            this.selectedSlot = null;
            this._lastHotbarSig = '';
            this.renderWandEditor();
          }
          return;
        }
        this._handleSlotClick({ source: 'wand', wandIdx, slotIdx: i });
      };
      this.el.wandSlots.appendChild(slot);
    }

    // Live Cast Order Evaluation Preview!
    if (this.el.wandPreview) {
      const lines = describeWandSequence(wand.slots);
      this.el.wandPreview.innerHTML = lines.map((l) => `<div class="preview-line">${l}</div>`).join('');
    }

    // Spell Inventory
    this.el.spellInventory.innerHTML = '';
    const invLen = Math.max(16, player.spellInventory.length + 2);
    for (let i = 0; i < invLen; i++) {
      const spId = player.spellInventory[i] || null;
      const sp = spId ? SPELLS[spId] : null;
      const isSel = this.selectedSlot && this.selectedSlot.source === 'inv' && this.selectedSlot.slotIdx === i;
      const card = document.createElement('div');
      card.className = `spell-slot inv ${sp ? sp.type : 'empty'} ${isSel ? 'selected' : ''}`;
      card.title = sp ? `${sp.nameKo} (${sp.nameEn}) — ${sp.descKo} [마나 ${sp.mana}]` : '빈 보관함 칸';
      card.innerHTML = sp
        ? `<img src="${getSpellIconDataURL(spId)}" /><div class="slot-name">${sp.nameKo}</div><div class="slot-tag">${this._typeLabel(sp.type)}</div>`
        : `<div class="slot-empty">+</div>`;
      card.onclick = () => this._handleSlotClick({ source: 'inv', slotIdx: i });
      this.el.spellInventory.appendChild(card);
    }
  }

  _typeLabel(t) {
    if (t === SPELL_TYPE.PROJECTILE) return '투사체';
    if (t === SPELL_TYPE.TRIGGER) return '트리거';
    if (t === SPELL_TYPE.MULTICAST) return '다중';
    return '수정자';
  }

  _handleSlotClick(target) {
    const player = this.cb.getPlayer();
    if (!this.selectedSlot) {
      this.selectedSlot = target;
      this.renderWandEditor();
      return;
    }
    const a = this.selectedSlot;
    const b = target;
    if (a.source === b.source && a.slotIdx === b.slotIdx) {
      this.selectedSlot = null;
      this.renderWandEditor();
      return;
    }

    const getVal = (ref) => ref.source === 'wand' ? player.wands[ref.wandIdx].slots[ref.slotIdx] : (player.spellInventory[ref.slotIdx] || null);
    const setVal = (ref, val) => {
      if (ref.source === 'wand') {
        player.wands[ref.wandIdx].slots[ref.slotIdx] = val;
        player.wands[ref.wandIdx].deckIndex = 0;
      } else {
        while (player.spellInventory.length <= ref.slotIdx) player.spellInventory.push(null);
        player.spellInventory[ref.slotIdx] = val;
      }
    };

    const va = getVal(a);
    const vb = getVal(b);
    setVal(a, vb);
    setVal(b, va);
    this.selectedSlot = null;
    this._lastHotbarSig = '';
    this.cb.onClickSound();
    this.renderWandEditor();
  }

  // ===== SANDBOX TOOLBAR =====
  _buildSandboxUI() {
    if (this._sandboxBuilt) return;
    this._sandboxBuilt = true;
    const sb = this.cb.getSandboxState();

    // Tool selector
    const tools = [
      { id: 'brush', label: '🖌️ 붓 칠하기' },
      { id: 'rigid', label: '🧱 강체 투하' },
      { id: 'wand', label: '🪄 마법봉 발사' },
      { id: 'explode', label: '💥 폭발' },
      { id: 'enemy', label: '👾 적 소환' },
    ];
    this.el.sandboxTools.innerHTML = '';
    tools.forEach((t) => {
      const btn = document.createElement('button');
      btn.className = `sb-btn ${sb.tool === t.id ? 'active' : ''}`;
      btn.textContent = t.label;
      btn.dataset.tool = t.id;
      btn.onclick = () => {
        sb.tool = t.id;
        this.el.sandboxTools.querySelectorAll('.sb-btn').forEach((b) => b.classList.toggle('active', b.dataset.tool === t.id));
      };
      this.el.sandboxTools.appendChild(btn);
    });

    // Material Swatches (all sandbox-paintable materials, 18+)
    this.el.matGrid.innerHTML = '';
    for (const m of MATERIALS) {
      if (!m.sandbox) continue;
      const btn = document.createElement('button');
      btn.className = `mat-btn ${sb.material === m.id ? 'active' : ''}`;
      btn.dataset.mat = String(m.id);
      const [r, g, b] = m.baseColor;
      btn.innerHTML = `<span class="swatch" style="background:rgb(${r},${g},${b})"></span><span>${m.nameKo}</span>`;
      btn.onclick = () => {
        sb.material = m.id;
        sb.tool = 'brush';
        this.el.matGrid.querySelectorAll('.mat-btn').forEach((x) => x.classList.toggle('active', Number(x.dataset.mat) === m.id));
        this.el.sandboxTools.querySelectorAll('.sb-btn').forEach((x) => x.classList.toggle('active', x.dataset.tool === 'brush'));
      };
      this.el.matGrid.appendChild(btn);
    }

    // Brush size slider
    if (this.el.brushSize) {
      this.el.brushSize.value = String(sb.brushRadius);
      this.el.brushSizeVal.textContent = `${sb.brushRadius}px`;
      this.el.brushSize.oninput = () => {
        sb.brushRadius = Number(this.el.brushSize.value);
        this.el.brushSizeVal.textContent = `${sb.brushRadius}px`;
      };
    }

    // Preset scenarios & controls
    const presets = [
      { id: 'eco', label: '🌋 용암·물·이끼 순환' },
      { id: 'bridge', label: '🔥 강체 다리 붕괴' },
      { id: 'domino', label: '💣 화약 도미노' },
      { id: 'oiltrap', label: '🛢️ 기름 함정 전투' },
      { id: 'clear', label: '🧹 비우기' },
    ];
    this.el.sandboxPresets.innerHTML = '';
    presets.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = 'sb-btn';
      btn.textContent = p.label;
      btn.onclick = () => this.cb.onSandboxPreset(p.id);
      this.el.sandboxPresets.appendChild(btn);
    });
  }

  syncSandboxBrushUI(radius) {
    if (this.el.brushSize) this.el.brushSize.value = String(radius);
    if (this.el.brushSizeVal) this.el.brushSizeVal.textContent = `${radius}px`;
  }

  // ===== DEMO BANNER & BOT OVERLAY =====
  updateDemoBanner(stageIdx, totalStages, title, desc, progress01, isBotPhase, botGoal) {
    if (this.el.demoBanner) {
      this.el.demoBanner.style.display = isBotPhase ? 'none' : 'block';
      if (!isBotPhase) {
        this.el.demoStageTitle.textContent = `[연쇄 반응 ${stageIdx + 1}/${totalStages}] ${title}`;
        this.el.demoStageDesc.textContent = desc;
        this.el.demoProgress.style.width = `${Math.round(progress01 * 100)}%`;
      }
    }
    if (this.el.hudBottom) {
      this.el.hudBottom.style.display = isBotPhase ? 'flex' : 'none';
    }
    if (this.el.botBadge) {
      this.el.botBadge.style.display = isBotPhase ? 'flex' : 'none';
      if (isBotPhase && this.el.botStatusText) {
        this.el.botStatusText.textContent = botGoal;
      }
    }
  }

  clearToast() {
    if (this.el.toastBanner) this.el.toastBanner.classList.remove('visible');
    clearTimeout(this._toastTimer);
  }

  // ===== VERIFY TABLE OVERLAY =====
  updateVerifyTable(summary, checks, done) {
    if (!this.el.verifyOverlay) return;
    this.el.verifyOverlay.style.display = 'flex';
    const passed = checks.filter((c) => c.pass).length;
    this.el.verifySummary.textContent = done
      ? `검증 완료: ${passed} / ${checks.length} 통과 (window.__verify.done = true)`
      : summary;
    this.el.verifyTableBody.innerHTML = checks.map((c) => `
      <tr class="${c.pass ? 'pass' : 'fail'}">
        <td class="v-name">${c.name}</td>
        <td class="v-badge">${c.pass ? 'PASS' : 'FAIL'}</td>
        <td class="v-val">${c.measured}</td>
        <td class="v-exp">${c.expected}</td>
      </tr>
    `).join('');
  }
}
