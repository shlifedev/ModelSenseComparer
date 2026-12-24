import { MAT, MAT_DEFS, MAT_COLOR_CSS, SANDBOX_MATERIALS } from './materials.js';
import { SPELLS, SPELL_IDS, formatNodeTree, estimateNodeMana } from './spells.js';
import { BIOMES, getBiomeAt } from './worldgen.js';

export function renderHud(player, boss, world, rbCount, fps) {
  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const enPct = Math.max(0, Math.min(100, (player.energy / player.maxEnergy) * 100));
  const wand = player.getWand();
  const mpPct = wand ? Math.max(0, Math.min(100, (wand.mana / wand.maxMana) * 100)) : 0;

  setStyleWidth('hp-fill', hpPct);
  setStyleWidth('en-fill', enPct);
  setStyleWidth('mp-fill', mpPct);
  setText('hp-val', `${Math.ceil(player.hp)}/${player.maxHp}`);
  setText('en-val', `${Math.round(player.energy)}%`);
  setText('mp-val', wand ? `${Math.round(wand.mana)}/${wand.maxMana}` : '0');
  setText('gold-val', `금화 ${player.gold}`);
  setText('kill-val', `처치 ${player.kills}`);
  setText('rx-val', `반응 ${world.reactionsTriggered}`);
  setText('fps-readout', `${fps} FPS · 청크 ${world.activeChunksLast}/${world.chunkCount} · 강체 ${rbCount} · ${world.lastStepMs.toFixed(1)}ms`);

  const biome = getBiomeAt(player.x);
  setText('biome-banner', `${biome.name} (${biome.sub})`);

  // Status chips
  const chips = [];
  if (player.wet > 12) chips.push(`<span class="chip chip-wet">젖음 ${Math.round(player.wet)}</span>`);
  if (player.oiled > 12) chips.push(`<span class="chip chip-oil">기름 ${Math.round(player.oiled)}</span>`);
  if (player.onFire > 5) chips.push(`<span class="chip chip-fire">화상 ${Math.round(player.onFire)}</span>`);
  if (player.poisoned > 8) chips.push(`<span class="chip chip-poison">중독 ${Math.round(player.poisoned)}</span>`);
  if (player.acidic > 8) chips.push(`<span class="chip chip-acid">산성 ${Math.round(player.acidic)}</span>`);
  if (player.frozen > 18) chips.push(`<span class="chip chip-ice">빙결 ${Math.round(player.frozen)}</span>`);
  const chipEl = document.getElementById('status-chips');
  if (chipEl) chipEl.innerHTML = chips.join('');

  // Boss HP bar
  const bWrap = document.getElementById('boss-bar-wrap');
  if (bWrap) {
    if (boss && boss.alive && Math.abs(player.x - boss.x) < 360) {
      bWrap.classList.remove('hidden');
      setText('boss-name', `연금술 대군주 · ${boss.bossPhase}단계`);
      setStyleWidth('boss-fill', Math.max(0, (boss.hp / boss.maxHp) * 100));
    } else {
      bWrap.classList.add('hidden');
    }
  }

  // Wand hotbar
  const wb = document.getElementById('wand-bar');
  if (wb) {
    wb.innerHTML = player.wands.map((w, idx) => {
      const cls = idx === player.activeWand ? 'wand-pill active' : 'wand-pill';
      const slots = w.slots.map((sid) => {
        const sp = SPELLS[sid];
        if (!sp) return '';
        return `<span class="slot-mini" style="border-left:2px solid ${sp.color}">${sp.short}</span>`;
      }).join('');
      return `<div class="${cls}" data-wand="${idx}"><div class="wand-pill-title">[${idx + 1}] ${w.name}</div><div class="wand-pill-slots">${slots}</div></div>`;
    }).join('');
  }
}

export function renderMinimap(world, player, boss, enemies) {
  const cv = document.getElementById('minimap-canvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const mw = cv.width, mh = cv.height;
  ctx.fillStyle = '#0c0913';
  ctx.fillRect(0, 0, mw, mh);

  // Sample world sparsely (every ~11 px)
  const stepX = world.w / mw;
  const stepY = world.h / mh;
  const img = ctx.createImageData(mw, mh);
  const d = img.data;
  for (let py = 0; py < mh; py++) {
    const wy = (py * stepY) | 0;
    const row = wy * world.w;
    for (let px = 0; px < mw; px++) {
      const wx = (px * stepX) | 0;
      const m = world.mat[row + wx];
      const o = (py * mw + px) * 4;
      if (m === 0) {
        d[o] = 16; d[o + 1] = 14; d[o + 2] = 24; d[o + 3] = 255;
      } else if (m === MAT.LAVA) {
        d[o] = 255; d[o + 1] = 104; d[o + 2] = 24; d[o + 3] = 255;
      } else if (m === MAT.WATER) {
        d[o] = 52; d[o + 1] = 138; d[o + 2] = 216; d[o + 3] = 255;
      } else if (m === MAT.ACID) {
        d[o] = 102; d[o + 1] = 242; d[o + 2] = 72; d[o + 3] = 255;
      } else if (m === MAT.ICE) {
        d[o] = 164; d[o + 1] = 222; d[o + 2] = 252; d[o + 3] = 255;
      } else if (m === MAT.MOSS) {
        d[o] = 72; d[o + 1] = 164; d[o + 2] = 70; d[o + 3] = 255;
      } else {
        d[o] = 74; d[o + 1] = 70; d[o + 2] = 84; d[o + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Biome divider hairlines
  ctx.strokeStyle = 'rgba(240,194,89,0.28)';
  ctx.lineWidth = 1;
  for (let i = 1; i < BIOMES.length; i++) {
    const bx = (BIOMES[i].x0 / world.w) * mw;
    ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx, mh); ctx.stroke();
  }

  // Boss dot
  if (boss && boss.alive) {
    ctx.fillStyle = '#ff3824';
    ctx.fillRect((boss.x / world.w) * mw - 2, (boss.y / world.h) * mh - 2, 4, 4);
  }
  // Player dot
  ctx.fillStyle = '#ffffff';
  ctx.fillRect((player.x / world.w) * mw - 2, (player.y / world.h) * mh - 2, 3, 3);
}

export function buildWandEditorUI(player, onClose, onChanged) {
  const modal = document.getElementById('wand-editor');
  if (!modal) return;
  let editWandIdx = player.activeWand;
  let selectedSlotIdx = -1;

  function draw() {
    const w = player.wands[editWandIdx];
    const compiled = w.getCompiled();
    const preview = compiled.length
      ? compiled.map((n) => `${formatNodeTree(n)} (마나 ${estimateNodeMana(n)})`).join('  |  ')
      : '(비어 있음 — 주문을 넣어 주세요)';

    const tabs = player.wands.map((wd, i) =>
      `<button class="wand-tab ${i === editWandIdx ? 'active' : ''}" data-tab="${i}">${wd.name} (${wd.slots.length}/${wd.maxSlots})</button>`
    ).join('');

    const slotCards = w.slots.map((sid, i) => {
      const sp = SPELLS[sid];
      const cls = `spell-card type-${sp.type} ${i === selectedSlotIdx ? 'selected' : ''}`;
      const typeLbl = sp.type === 'projectile' ? '투사체' : sp.type === 'modifier' ? '수정자' : '트리거';
      return `<div class="${cls}" data-slot="${i}" title="${sp.desc}" style="border-top:3px solid ${sp.color}">
        <span class="s-type">${i + 1}. ${typeLbl}</span>
        <strong>${sp.name}</strong>
      </div>`;
    }).join('');

    const invCards = player.inventorySpells.map((sid, i) => {
      const sp = SPELLS[sid];
      const typeLbl = sp.type === 'projectile' ? '투사체' : sp.type === 'modifier' ? '수정자' : '트리거';
      return `<div class="spell-card type-${sp.type}" data-inv="${i}" title="${sp.desc}" style="border-top:3px solid ${sp.color}">
        <span class="s-type">${typeLbl}</span>
        <strong>${sp.name}</strong>
      </div>`;
    }).join('');

    modal.innerHTML = `
      <div class="editor-card">
        <div class="editor-head">
          <h2>마법봉 주문 조립</h2>
          <button class="btn-ui" id="close-editor">닫기 (Tab/Esc)</button>
        </div>
        <div class="wand-tabs">${tabs}</div>
        <div class="inv-label">슬롯 순서 (클릭해 두 슬롯 위치 바꾸기 · 우클릭으로 인벤토리에 빼기)</div>
        <div class="editor-slots">${slotCards || '<span style="color:#777">슬롯이 비어 있습니다. 아래 주문을 클릭해 추가하세요.</span>'}</div>
        <div class="combo-preview">발동 결과: ${preview}</div>
        <div class="inv-label">보유 주문 (${player.inventorySpells.length}개 · 전체 ${SPELL_IDS.length}종) — 클릭하여 현재 마법봉에 장착</div>
        <div class="inv-grid">${invCards}</div>
      </div>
    `;

    modal.querySelector('#close-editor').onclick = () => { modal.classList.add('hidden'); onClose(); };
    modal.querySelectorAll('[data-tab]').forEach((el) => {
      el.onclick = () => { editWandIdx = +el.dataset.tab; selectedSlotIdx = -1; draw(); };
    });
    modal.querySelectorAll('[data-slot]').forEach((el) => {
      const idx = +el.dataset.slot;
      el.onclick = () => {
        if (selectedSlotIdx === -1) {
          selectedSlotIdx = idx;
        } else if (selectedSlotIdx === idx) {
          selectedSlotIdx = -1;
        } else {
          const tmp = w.slots[selectedSlotIdx];
          w.slots[selectedSlotIdx] = w.slots[idx];
          w.slots[idx] = tmp;
          selectedSlotIdx = -1;
          onChanged();
        }
        draw();
      };
      el.oncontextmenu = (ev) => {
        ev.preventDefault();
        const [removed] = w.slots.splice(idx, 1);
        player.inventorySpells.push(removed);
        selectedSlotIdx = -1;
        onChanged();
        draw();
      };
    });
    modal.querySelectorAll('[data-inv]').forEach((el) => {
      const idx = +el.dataset.inv;
      el.onclick = () => {
        if (w.slots.length >= w.maxSlots) return;
        const [spId] = player.inventorySpells.splice(idx, 1);
        w.slots.push(spId);
        onChanged();
        draw();
      };
    });
  }

  modal.classList.remove('hidden');
  draw();
}

export function buildSandboxBar(state, callbacks) {
  const bar = document.getElementById('sandbox-bar');
  if (!bar) return;
  bar.classList.remove('hidden');

  const matBtns = [
    `<button class="mat-btn ${state.tool === 'mat' && state.mat === MAT.EMPTY ? 'active' : ''}" data-mat="0"><span class="swatch" style="background:#000"></span>지우개</button>`,
    ...SANDBOX_MATERIALS.map((id) => {
      const d = MAT_DEFS[id];
      const act = state.tool === 'mat' && state.mat === id ? 'active' : '';
      return `<button class="mat-btn ${act}" data-mat="${id}"><span class="swatch" style="background:${MAT_COLOR_CSS[id]}"></span>${d.name}</button>`;
    }),
  ].join('');

  bar.innerHTML = `
    <div class="sb-row">${matBtns}</div>
    <div class="sb-row">
      <label style="font-size:11px;color:#cfc5b4">붓 크기 <input id="sb-size" type="range" min="1" max="24" value="${state.brushSize}" style="vertical-align:middle;width:90px"> <span id="sb-size-val">${state.brushSize}</span></label>
      <button class="mini-btn" id="sb-rb-wood">나무 강체</button>
      <button class="mini-btn" id="sb-rb-stone">돌 덩어리</button>
      <button class="mini-btn" id="sb-dummy">오일 적 소환</button>
      <button class="mini-btn" id="sb-wand">${state.tool === 'wand' ? '붓 모드로' : '마법봉 쏘기'}</button>
      <button class="mini-btn" id="sb-pause">${state.paused ? '재생' : '일시정지'}</button>
      <button class="mini-btn" id="sb-step">1틱</button>
      <button class="mini-btn" id="sb-reset">초기화</button>
      <button class="mini-btn" id="sb-clear">비우기</button>
      <a class="mini-btn" href="./index.html" style="text-decoration:none">게임</a>
    </div>
  `;

  bar.querySelectorAll('[data-mat]').forEach((b) => {
    b.onclick = () => { state.tool = 'mat'; state.mat = +b.dataset.mat; buildSandboxBar(state, callbacks); };
  });
  bar.querySelector('#sb-size').oninput = (e) => {
    state.brushSize = +e.target.value;
    bar.querySelector('#sb-size-val').textContent = state.brushSize;
  };
  bar.querySelector('#sb-rb-wood').onclick = () => callbacks.spawnRB(MAT.WOOD);
  bar.querySelector('#sb-rb-stone').onclick = () => callbacks.spawnRB(MAT.STONE);
  bar.querySelector('#sb-dummy').onclick = () => callbacks.spawnDummy();
  bar.querySelector('#sb-wand').onclick = () => { state.tool = state.tool === 'wand' ? 'mat' : 'wand'; buildSandboxBar(state, callbacks); };
  bar.querySelector('#sb-pause').onclick = () => { state.paused = !state.paused; buildSandboxBar(state, callbacks); };
  bar.querySelector('#sb-step').onclick = () => callbacks.stepOnce();
  bar.querySelector('#sb-reset').onclick = () => callbacks.reset();
  bar.querySelector('#sb-clear').onclick = () => callbacks.clearAll();
}

function setText(id, txt) {
  const el = document.getElementById(id);
  if (el) el.textContent = txt;
}
function setStyleWidth(id, pct) {
  const el = document.getElementById(id);
  if (el) el.style.width = `${pct}%`;
}
