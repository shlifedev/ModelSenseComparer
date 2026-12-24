(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});
  const { EQUIP_SLOTS, RARITIES, RES_CAP, STAT_META, formatStatValue, formatNumber, getItemSize } = KILN.const;
  const { STASH_TABS, ITEM_SETS } = KILN.data;
  const { renderItemSVG, renderPaperDollSVG } = KILN.icons;

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function createRenderer(store) {
    const { state } = store;
    const root = document.getElementById('app');
    let ghostEl = null;
    let holdRingEl = null;
    let inputApi = null;
    let demoController = null;
    let activeTrailTimeout = null;

    function bindApis(input, demo) {
      inputApi = input;
      demoController = demo;
    }

    function ensureOverlayEls() {
      if (!ghostEl) {
        ghostEl = document.createElement('div');
        ghostEl.id = 'dragGhost';
        ghostEl.className = 'drag-ghost';
        ghostEl.setAttribute('aria-hidden', 'true');
        document.body.appendChild(ghostEl);
      }
      if (!holdRingEl) {
        holdRingEl = document.createElement('div');
        holdRingEl.id = 'holdRing';
        holdRingEl.className = 'hold-ring';
        holdRingEl.setAttribute('aria-hidden', 'true');
        holdRingEl.innerHTML = `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" class="hr-bg"/><circle cx="32" cy="32" r="26" class="hr-fg"/></svg><span class="hr-lbl">분해</span>`;
        document.body.appendChild(holdRingEl);
      }
    }

    // ------------------------------------------------------------------
    // Item HTML tile (rarity shape glyph + border pattern + sockets + icon)
    // ------------------------------------------------------------------
    function renderItemTileInner(item, opts = {}) {
      const r = RARITIES[item.rarity] || RARITIES.common;
      const isMatch = !state.parsedSearch.active || KILN.search.matchesItem(item, state.parsedSearch, state);
      const isSelected = state.selectedId === item.id;
      const isMulti = state.multiSelectIds.includes(item.id);
      const is2h = item.slotType === 'weapon2h';
      const setDef = item.setId ? ITEM_SETS[item.setId] : null;
      const socketsHtml =
        item.maxSockets > 0
          ? `<div class="item-sockets" aria-label="소켓 ${item.sockets.length}/${item.maxSockets}">${Array.from({ length: item.maxSockets })
              .map((_, i) => {
                const g = item.sockets[i];
                if (g) return `<span class="sock filled" style="background:${g.color};border-color:${g.accent}" title="${escapeHtml(g.name)}"></span>`;
                return `<span class="sock empty"></span>`;
              })
              .join('')}</div>`
          : '';

      const classes = [
        'item-tile',
        `rar-${item.rarity}`,
        isSelected ? 'is-selected' : '',
        isMulti ? 'is-multi' : '',
        state.parsedSearch.active && !isMatch ? 'is-dimmed' : '',
        state.parsedSearch.active && isMatch ? 'is-search-match' : '',
        item.rotated ? 'is-rotated' : '',
        opts.extraClass || '',
      ]
        .filter(Boolean)
        .join(' ');

      const iconWrap = item.rotated
        ? `<div class="item-svg-wrap rotated">${renderItemSVG(item)}</div>`
        : `<div class="item-svg-wrap">${renderItemSVG(item)}</div>`;

      return `
        <div class="${classes}" data-item-id="${item.id}" data-rarity="${item.rarity}" title="${escapeHtml(item.name)} (${r.krTitle})">
          <div class="rar-pattern"></div>
          ${iconWrap}
          <span class="rar-badge" style="color:${r.color};border-color:${r.border}" aria-label="${r.krTitle}">
            <span class="rar-glyph">${r.glyph}</span>
          </span>
          ${is2h ? `<span class="tag-2h">양손</span>` : ''}
          ${setDef ? `<span class="tag-set" title="${escapeHtml(setDef.name)}">${setDef.seal}</span>` : ''}
          ${item.rotated ? `<span class="tag-rot" title="회전됨">↻</span>` : ''}
          ${isMulti ? `<span class="tag-multi">✓</span>` : ''}
          ${socketsHtml}
        </div>`;
    }

    // ------------------------------------------------------------------
    // Grid Renderer (Bag 10x6 & Stash 10x7)
    // ------------------------------------------------------------------
    function renderGrid(zone, tabIdx, container) {
      const ghost = state.carried && state.carried.ghost && state.carried.ghost.zone === zone && (zone !== 'stash' || state.carried.ghost.tabIdx === tabIdx)
        ? state.carried.ghost
        : null;
      const anchorItem = state.carried ? state.items[state.carried.anchorId] : null;

      // Build quick occupancy set so empty-cell focus shows cleanly without double-boxing multi-cell items
      const occSet = new Set();
      for (const p of container.placements) {
        const it = state.items[p.itemId];
        if (!it) continue;
        const { w, h } = getItemSize(it);
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) occSet.add(`${p.x + dx},${p.y + dy}`);
      }

      // Background clickable/focusable cells
      const cells = [];
      for (let y = 0; y < container.rows; y++) {
        for (let x = 0; x < container.cols; x++) {
          const fKey = zone === 'bag' ? `bag:${x}:${y}` : `stash:${tabIdx}:${x}:${y}`;
          const isFocused = state.focusKey === fKey && (Boolean(state.carried) || !occSet.has(`${x},${y}`));
          let gCls = '';
          if (ghost && anchorItem) {
            const sz = state.carried.ids.length > 1 ? { w: 1, h: 1 } : getItemSize(anchorItem);
            if (x >= ghost.x && x < ghost.x + sz.w && y >= ghost.y && y < ghost.y + sz.h) {
              gCls = `ghost-${ghost.status}`;
            }
          }
          cells.push(`<div class="grid-cell ${isFocused ? 'is-focused' : ''} ${gCls}" data-x="${x}" data-y="${y}" data-focus-key="${fKey}"></div>`);
        }
      }

      // Items layer positioned via exact percentage grid coords (scales effortlessly across 1280px, 4K, 390px!)
      const itemsHtml = container.placements
        .map((p) => {
          const it = state.items[p.itemId];
          if (!it) return '';
          const { w, h } = getItemSize(it);
          const isCarried = state.carried && state.carried.ids.includes(it.id);
          const leftPct = (p.x / container.cols) * 100;
          const topPct = (p.y / container.rows) * 100;
          const wPct = (w / container.cols) * 100;
          const hPct = (h / container.rows) * 100;
          const focusedCell = state.focusKey && state.focusKey.startsWith(zone === 'bag' ? 'bag:' : `stash:${tabIdx}:`);
          let itemFocused = false;
          if (focusedCell) {
            const parts = state.focusKey.split(':');
            const fx = Number(zone === 'bag' ? parts[1] : parts[2]);
            const fy = Number(zone === 'bag' ? parts[2] : parts[3]);
            itemFocused = fx >= p.x && fx < p.x + w && fy >= p.y && fy < p.y + h;
          }
          return `
            <div class="grid-item-slot ${isCarried ? 'is-carried' : ''} ${itemFocused ? 'is-item-focused' : ''}"
                 data-placed-id="${it.id}"
                 style="left:${leftPct}%;top:${topPct}%;width:${wPct}%;height:${hPct}%;">
              ${renderItemTileInner(it)}
            </div>`;
        })
        .join('');

      return `
        <div class="inv-grid"
             data-zone="${zone}"
             data-tab-idx="${tabIdx}"
             data-cols="${container.cols}"
             data-rows="${container.rows}"
             style="--cols:${container.cols};--rows:${container.rows};aspect-ratio:${container.cols}/${container.rows};">
          <div class="grid-cells">${cells.join('')}</div>
          <div class="grid-items">${itemsHtml}</div>
          <svg class="sort-trails" id="trails-${zone}-${tabIdx}" aria-hidden="true"></svg>
        </div>`;
    }

    // ------------------------------------------------------------------
    // Equipment Paper-Doll (12 slots + active set summary)
    // ------------------------------------------------------------------
    function renderEquipPanel() {
      const loadout = KILN.stats.computeLoadoutStats(state.items, state.equipped);
      const mhItem = state.equipped.mainhand ? state.items[state.equipped.mainhand] : null;
      const twoHandActive = mhItem && mhItem.slotType === 'weapon2h';

      const slotsHtml = EQUIP_SLOTS.map((slot) => {
        const id = state.equipped[slot.id];
        const it = id ? state.items[id] : null;
        const fKey = `eq:${slot.id}`;
        const isFocused = state.focusKey === fKey;
        const isGhost = state.carried && state.carried.ghost && state.carried.ghost.zone === 'equip' && state.carried.ghost.slot === slot.id;
        const ghostCls = isGhost ? `ghost-${state.carried.ghost.status}` : '';
        const isBlockedOh = slot.id === 'offhand' && twoHandActive && !it;
        const isCarried = it && state.carried && state.carried.ids.includes(it.id);

        return `
          <div class="equip-slot area-${slot.area} ${isFocused ? 'is-focused' : ''} ${ghostCls} ${isBlockedOh ? 'is-blocked-2h' : ''}"
               data-slot="${slot.id}"
               data-focus-key="${fKey}">
            <span class="eq-label">${slot.short}</span>
            ${
              it
                ? `<div class="eq-item-wrap ${isCarried ? 'is-carried' : ''}">${renderItemTileInner(it)}</div>`
                : isBlockedOh
                  ? `<div class="eq-blocked-note">양손 점유</div>`
                  : `<div class="eq-empty-hint">${slot.short}</div>`
            }
          </div>`;
      }).join('');

      const setsHtml = Object.entries(loadout.setCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([setId, cnt]) => {
          const def = ITEM_SETS[setId];
          if (!def) return '';
          const pips = def.bonuses
            .map((b) => `<span class="set-pip ${cnt >= b.count ? 'active' : ''}" title="${escapeHtml(b.label)}">${b.count}효과</span>`)
            .join('');
          return `
            <div class="set-chip">
              <span class="set-seal">${def.seal}</span>
              <span class="set-name">${def.name} <b>${cnt}/${def.pieces.length}</b></span>
              <span class="set-pips">${pips}</span>
            </div>`;
        })
        .join('');

      return `
        <section class="panel panel-equip ${state.mobileTab === 'equip' ? 'mob-active' : ''}" aria-label="장착 장비">
          <div class="panel-head">
            <h2>착용 장비 <small class="count-pill">12칸</small></h2>
            <div class="head-stats">
              <span class="mini-kpi" title="초당 피해">피해 <b>${formatNumber(loadout.dps)}</b></span>
              <span class="mini-kpi" title="실효 생존력">생존 <b>${formatNumber(loadout.ehp)}</b></span>
            </div>
          </div>
          <div class="paperdoll-wrap">
            ${renderPaperDollSVG()}
            <div class="equip-grid">${slotsHtml}</div>
          </div>
          <div class="res-strip" aria-label="현재 저항">
            ${[
              ['fireRes', '화염', '#b83c2c'],
              ['coldRes', '냉기', '#2a528c'],
              ['lightRes', '번개', '#9c6710'],
              ['ashRes', '잿독', '#733862'],
            ]
              .map(([k, lbl, col]) => {
                const r = loadout.res[k];
                const pct = Math.min(100, Math.max(0, (r.uncapped / 100) * 100));
                return `
                  <div class="res-mini ${r.belowCap ? 'below' : 'capped'}" title="${lbl} 저항 ${r.uncapped}% (상한 ${RES_CAP}%)">
                    <div class="res-lbl"><span>${lbl}</span><b style="color:${col}">${r.capped}%${r.overcap > 0 ? `<small>+${r.overcap}</small>` : ''}</b></div>
                    <div class="res-bar"><span class="res-fill" style="width:${pct}%;background:${col}"></span><i class="res-cap-tick"></i></div>
                  </div>`;
              })
              .join('')}
          </div>
          <div class="sets-summary">${setsHtml || '<span class="muted-note">활성화된 세트 효과가 없습니다.</span>'}</div>
        </section>`;
    }

    // ------------------------------------------------------------------
    // Bag + 4 Stash Tabs Center Panel
    // ------------------------------------------------------------------
    function renderStoragePanel() {
      const bagMetrics = KILN.pack.computeGridMetrics(state.bag.cols, state.bag.rows, state.bag.placements, state.items);
      const tab = STASH_TABS[state.activeStashTab];
      const stashContainer = state.stash[state.activeStashTab];
      const stashMetrics = KILN.pack.computeGridMetrics(stashContainer.cols, stashContainer.rows, stashContainer.placements, state.items);

      const tabsHtml = STASH_TABS.map((t, idx) => {
        const cont = state.stash[idx];
        const matchCount = state.parsedSearch.active
          ? cont.placements.filter((p) => KILN.search.matchesItem(state.items[p.itemId], state.parsedSearch, state)).length
          : 0;
        const isActive = idx === state.activeStashTab;
        const isFocused = state.focusKey === `tab:${idx}`;
        return `
          <button type="button"
                  class="stash-tab ${isActive ? 'active' : ''} ${isFocused ? 'is-focused' : ''}"
                  data-stash-tab="${idx}"
                  data-focus-key="tab:${idx}"
                  style="--tab-accent:${t.accent}">
            <span class="tab-seal">${t.seal}</span>
            <span class="tab-txt"><b>${t.name}</b><small>${cont.placements.length}점</small></span>
            ${state.parsedSearch.active ? `<span class="match-dot ${matchCount > 0 ? 'hit' : ''}">${matchCount}</span>` : ''}
          </button>`;
      }).join('');

      const bagMatchCount = state.parsedSearch.active
        ? state.bag.placements.filter((p) => KILN.search.matchesItem(state.items[p.itemId], state.parsedSearch, state)).length
        : 0;

      const totalItemsCount = Object.keys(state.items).length;

      return `
        <section class="panel panel-storage ${state.mobileTab === 'bag' || state.mobileTab === 'stash' ? 'mob-active' : ''}" aria-label="가방과 창고">
          <div class="storage-block block-bag ${state.mobileTab === 'bag' ? 'mob-show' : ''}">
            <div class="panel-head">
              <h2>휴대 가방 <small class="count-pill">${state.bag.placements.length}점 · 빈칸 ${bagMetrics.empty} (최대연속 ${bagMetrics.largestPocket})</small>
                ${state.parsedSearch.active ? `<small class="search-hit-pill">일치 ${bagMatchCount}</small>` : ''}
              </h2>
              <div class="head-actions">
                <button type="button" class="btn-chip ${state.multiMode ? 'active' : ''}" data-action="toggle-multi" data-focus-key="act:multi">
                  다중${state.multiSelectIds.length ? ` (${state.multiSelectIds.length})` : ''}
                </button>
                <button type="button" class="btn-chip" data-action="rotate-selected" data-focus-key="act:rotate">회전 ↻</button>
                <button type="button" class="btn-chip primary" data-action="sort-bag" data-focus-key="act:sort">자동 정렬</button>
              </div>
            </div>
            ${renderGrid('bag', 0, state.bag)}
          </div>

          <div class="storage-block block-stash ${state.mobileTab === 'stash' ? 'mob-show' : ''}">
            <div class="stash-tabs-bar" role="tablist" aria-label="창고 탭">
              ${tabsHtml}
              <button type="button" class="btn-chip subtle" data-action="sort-stash" title="현재 창고 자동 정렬" data-focus-key="act:sort-stash">정렬</button>
            </div>
            <div class="stash-meta-row">
              <span>${tab.name} — ${tab.desc} · 빈칸 ${stashMetrics.empty} (최대연속 ${stashMetrics.largestPocket})</span>
              <span class="total-archive-pill">전체 보관 ${totalItemsCount}점</span>
            </div>
            ${renderGrid('stash', state.activeStashTab, stashContainer)}
          </div>
        </section>`;
    }

    // ------------------------------------------------------------------
    // Verdict-First Comparison & Item Detail Panel
    // ------------------------------------------------------------------
    function renderComparePanel() {
      const selId = state.selectedId || state.hoveredId || (state.bag.placements[0] && state.bag.placements[0].itemId);
      const item = selId ? state.items[selId] : null;

      if (!item) {
        return `
          <section class="panel panel-compare ${state.mobileTab === 'compare' ? 'mob-active' : ''}" aria-label="비교와 상세">
            <div class="panel-head"><h2>감정·비교</h2></div>
            <div class="empty-compare">가방이나 장비 칸의 물건을 선택하면 2초 안에 결론을 알려드려요.</div>
          </section>`;
      }

      const r = RARITIES[item.rarity] || RARITIES.common;
      const cmp = KILN.stats.compareCandidate(state, item, state.preferredRingSlot);
      const loc = store.findItemLocation(item.id);
      const isEquipped = loc && loc.zone === 'equip';

      // Verdict Banner!
      let verdictHtml = '';
      if (item.isGem) {
        verdictHtml = `
          <div class="verdict-card verdict-info">
            <div class="verdict-badge">◆ 유약옥 (보석)</div>
            <p class="verdict-headline">빈 소켓이 있는 장비 위에 올려 박으면 능력이 즉시 더해져요.</p>
            <div class="gem-effect-grid">
              <div><span>무기</span><b>${formatStatList(item.gemEffects.weapon)}</b></div>
              <div><span>방어구</span><b>${formatStatList(item.gemEffects.armor)}</b></div>
              <div><span>장신구</span><b>${formatStatList(item.gemEffects.jewelry)}</b></div>
            </div>
          </div>`;
      } else if (cmp.alreadyEquipped) {
        verdictHtml = `
          <div class="verdict-card verdict-equipped">
            <div class="verdict-badge">✓ 현재 착용 중</div>
            <p class="verdict-headline">이 물건은 지금 착용하고 있습니다. 가방의 다른 장비와 비교해 보세요.</p>
          </div>`;
      } else {
        const a = cmp.active;
        const polMeta = {
          upgrade: { icon: '▲', text: '추천 · 상승', cls: 'verdict-up' },
          downgrade: { icon: '▼', text: '주의 · 하락', cls: 'verdict-down' },
          tradeoff: { icon: '◆', text: '장단점 교차', cls: 'verdict-mix' },
          neutral: { icon: '≈', text: '비슷함', cls: 'verdict-neutral' },
        }[a.polarity];

        const ringSwitcher = cmp.isRing
          ? `
            <div class="ring-compare-bar" role="group" aria-label="반지 비교 대상 선택">
              ${['ring1', 'ring2']
                .map((slotId, idx) => {
                  const s = cmp[slotId];
                  const isRec = cmp.recommendedSlot === slotId;
                  const isCur = cmp.chosenSlot === slotId;
                  const prevIt = state.equipped[slotId] ? state.items[state.equipped[slotId]] : null;
                  return `
                    <button type="button" class="ring-opt ${isCur ? 'active' : ''}" data-pick-ring="${slotId}">
                      <div class="ro-top">
                        <b>${idx === 0 ? '왼손 (I)' : '오른손 (II)'}</b>
                        ${isRec ? '<span class="rec-seal">추천</span>' : ''}
                      </div>
                      <span class="ro-name">${prevIt ? escapeHtml(prevIt.baseName) : '빈 칸'}</span>
                      <span class="ro-delta ${s.dpsPct >= 0 ? 'pos' : 'neg'}">피해 ${s.dpsPct >= 0 ? '+' : ''}${s.dpsPct}% · 생존 ${s.ehpPct >= 0 ? '+' : ''}${s.ehpPct}%</span>
                    </button>`;
                })
                .join('')}
            </div>`
          : '';

        const capAlerts = a.capDrops
          .map((e) => `<span class="alert-chip danger">⚠ ${e.label} 상한 붕괴 (${e.before}%→${e.after}%)</span>`)
          .join('') +
          a.capGains
            .map((e) => `<span class="alert-chip ok">✓ ${e.label} 상한 도달 (${e.before}%→${e.after}%)</span>`)
            .join('');

        const setAlerts = a.setChanges
          .map((s) => {
            if (s.lost.length) {
              return `<span class="alert-chip danger">❖ ${s.name} ${s.beforeCount}→${s.afterCount} (${s.lost.map((b) => b.count + '효과').join(',')} 깨짐)</span>`;
            }
            if (s.gained.length) {
              return `<span class="alert-chip ok">❖ ${s.name} ${s.beforeCount}→${s.afterCount} (${s.gained.map((b) => b.count + '효과').join(',')} 활성!)</span>`;
            }
            return `<span class="alert-chip info">❖ ${s.name} ${s.beforeCount}→${s.afterCount}</span>`;
          })
          .join('');

        const removedTags = a.removedSlots
          .map((rs) => `<span class="removed-pill">벗겨짐: ${escapeHtml(rs.item.name)}</span>`)
          .join('');

        const ohHint = cmp.bestOffhandHint
          ? `<div class="note-line ok">보조무기 칸이 열려 가방의 <b>[${escapeHtml(cmp.bestOffhandHint.name)}]</b>와 함께 낄 수 있어요.</div>`
          : '';

        // Resistance mini comparison bars with 75% cap tick
        const resCompareRows = a.resEvents
          .map((e) => {
            const bPct = Math.min(100, Math.max(0, e.before));
            const aPct = Math.min(100, Math.max(0, e.after));
            const tone = e.type === 'dropped_below_cap' ? 'danger' : e.type === 'reached_cap' ? 'ok' : e.diff >= 0 ? 'pos' : 'neg';
            return `
              <div class="rc-row ${tone}">
                <span class="rc-lbl">${e.label}</span>
                <div class="rc-track">
                  <span class="rc-before" style="width:${bPct}%"></span>
                  <span class="rc-after" style="width:${aPct}%"></span>
                  <i class="rc-cap-line" title="상한 ${RES_CAP}%"></i>
                </div>
                <span class="rc-num">${e.before}% → <b>${e.after}%</b></span>
              </div>`;
          })
          .join('');

        verdictHtml = `
          <div class="verdict-card ${polMeta.cls}">
            <div class="verdict-top">
              <span class="verdict-badge">${polMeta.icon} ${polMeta.text}</span>
              ${a.note2hMode === '2h_replaces_both' ? '<span class="mode-tag">양손 vs 한손+보조</span>' : ''}
              ${a.note2hMode === '1h_frees_offhand' ? '<span class="mode-tag">한손 전환</span>' : ''}
              ${a.note2hMode === 'oh_removes_2h' ? '<span class="mode-tag">양손 해제됨</span>' : ''}
            </div>
            <p class="verdict-headline">${escapeHtml(a.headline)}</p>
            <div class="kpi-delta-row">
              <div class="kd-cell ${a.dpsPct > 0 ? 'pos' : a.dpsPct < 0 ? 'neg' : ''}">
                <small>초당 피해</small>
                <b>${a.dpsPct > 0 ? '+' : ''}${a.dpsPct}%</b>
              </div>
              <div class="kd-cell ${a.ehpPct > 0 ? 'pos' : a.ehpPct < 0 ? 'neg' : ''}">
                <small>생존력</small>
                <b>${a.ehpPct > 0 ? '+' : ''}${a.ehpPct}%</b>
              </div>
              <div class="kd-cell">
                <small>화염 저항</small>
                <b>${a.after.res.fireRes.uncapped}%</b>
              </div>
            </div>
            ${ringSwitcher}
            ${capAlerts || setAlerts ? `<div class="alert-chips">${capAlerts}${setAlerts}</div>` : ''}
            ${removedTags ? `<div class="removed-row">${removedTags}</div>` : ''}
            ${resCompareRows ? `<div class="res-cmp-box">${resCompareRows}</div>` : ''}
            ${a.notes.map((n) => `<div class="note-line">${escapeHtml(n)}</div>`).join('')}
            ${ohHint}
          </div>`;
      }

      // Sockets section (interactive inlay & unsocket!)
      let socketHtml = '';
      if (!item.isGem && item.maxSockets > 0) {
        const bagGems = state.bag.placements
          .map((p) => state.items[p.itemId])
          .filter((it) => it && it.isGem);
        const slotRows = Array.from({ length: item.maxSockets })
          .map((_, idx) => {
            const g = item.sockets[idx];
            if (g) {
              const eff = g.gemEffects[KILN.stats.getSocketKind(item)];
              return `
                <div class="sock-row filled">
                  <span class="sock-gem-dot" style="background:${g.color}"></span>
                  <div class="sock-info"><b>${escapeHtml(g.name)}</b><small>${formatStatList(eff)}</small></div>
                  <button type="button" class="btn-tiny" data-unsocket="${idx}" data-target-item="${item.id}">빼기</button>
                </div>`;
            }
            const quickGem = bagGems[0];
            return `
              <div class="sock-row empty">
                <span class="sock-gem-dot empty"></span>
                <div class="sock-info"><small>빈 소켓 (${KILN.stats.getSocketKind(item) === 'weapon' ? '무기 효과' : KILN.stats.getSocketKind(item) === 'jewelry' ? '장신구 효과' : '방어구 효과'})</small></div>
                ${
                  quickGem
                    ? `<button type="button" class="btn-tiny accent" data-inlay-gem="${quickGem.id}" data-target-item="${item.id}" title="${escapeHtml(quickGem.name)} 박기">${escapeHtml(quickGem.baseName)} 박기</button>`
                    : `<span class="muted-xs">보석 없음</span>`
                }
              </div>`;
          })
          .join('');
        socketHtml = `<div class="detail-section"><h3>소켓 (${item.sockets.length}/${item.maxSockets})</h3><div class="sock-list">${slotRows}</div></div>`;
      }

      // Raw item stats (own affixes)
      const statEntries = Object.entries(item.stats || {})
        .filter(([k]) => k !== 'dmgMin' && k !== 'dmgMax')
        .map(([k, v]) => `<li><span>${STAT_META[k]?.label || k}</span><b>${formatStatValue(k, v)}</b></li>`)
        .join('');

      const dmgLine = item.stats?.dmgMax
        ? `<div class="base-metric">공격력 <b>${item.stats.dmgMin}–${item.stats.dmgMax}</b> · 초당 ${item.aps}회</div>`
        : '';

      const setInfoHtml =
        item.setId && ITEM_SETS[item.setId]
          ? (() => {
              const sDef = ITEM_SETS[item.setId];
              const curCnt = KILN.stats.computeLoadoutStats(state.items, state.equipped).setCounts[item.setId] || 0;
              return `
                <div class="detail-section set-detail">
                  <h3>❖ ${sDef.name} 세트 (${curCnt}/${sDef.pieces.length})</h3>
                  <ul class="set-bonuses-list">
                    ${sDef.bonuses.map((b) => `<li class="${curCnt >= b.count ? 'active' : ''}"><b>${b.count}점</b> ${escapeHtml(b.label)}</li>`).join('')}
                  </ul>
                </div>`;
            })()
          : '';

      // Compact stat diff table
      const diffHtml =
        !item.isGem && !cmp.alreadyEquipped && cmp.active && cmp.active.statDiffs.length
          ? `<div class="detail-section">
              <h3>능력치 변화 <small>(보석·세트 포함)</small></h3>
              <ul class="diff-list">
                ${cmp.active.statDiffs
                  .slice(0, 10)
                  .map(
                    (d) => `<li class="${d.capDropped ? 'cap-drop' : d.diff > 0 ? 'pos' : 'neg'}">
                      <span>${d.label}${d.capDropped ? ' ⚠' : ''}</span>
                      <b>${d.diff > 0 ? '+' : ''}${d.diff}${d.unit} <small>(${d.before}→${d.after})</small></b>
                    </li>`
                  )
                  .join('')}
              </ul>
            </div>`
          : '';

      // Action bar (first-class for touch, mouse & keyboard!)
      const actionsHtml = `
        <div class="detail-actions">
          ${
            !item.isGem
              ? isEquipped
                ? `<button type="button" class="btn-act" data-action="unequip-sel" data-focus-key="act:equip">벗기</button>`
                : `<button type="button" class="btn-act primary" data-action="equip-sel" data-focus-key="act:equip">${cmp.isRing ? `${cmp.chosenSlot === 'ring1' ? '왼손' : '오른손'} 장착` : '장착'}</button>`
              : ''
          }
          ${!isEquipped ? `<button type="button" class="btn-act" data-action="transfer-sel" data-focus-key="act:xfer">${loc && loc.zone === 'bag' ? '창고로' : '가방으로'}</button>` : ''}
          ${item.w !== item.h ? `<button type="button" class="btn-act" data-action="rotate-selected">회전 ↻</button>` : ''}
          <button type="button" class="btn-act danger" data-hold-salvage="${item.id}" data-focus-key="act:salvage" title="길게 눌러 분해">길게 분해</button>
          <button type="button" class="btn-act subtle" data-action="discard-sel">버리기</button>
        </div>`;

      return `
        <section class="panel panel-compare ${state.mobileTab === 'compare' ? 'mob-active' : ''}" aria-label="비교와 상세">
          <div class="compare-scroll">
            ${verdictHtml}
            <div class="item-header-card rar-${item.rarity}">
              <div class="ihc-icon">${renderItemSVG(item)}</div>
              <div class="ihc-meta">
                <div class="ihc-tags">
                  <span class="rar-pill" style="color:${r.color};border-color:${r.border};background:${r.bg}">${r.glyph} ${r.krTitle}</span>
                  <span class="size-pill">${getItemSize(item).w}×${getItemSize(item).h}</span>
                  <span class="lvl-pill">Lv.${item.level}</span>
                </div>
                <h2 class="ihc-name">${escapeHtml(item.name)}</h2>
                <div class="ihc-sub">${escapeHtml(item.baseName)}${item.slotType === 'weapon2h' ? ' · 양손' : item.slotType === 'weapon1h' ? ' · 한손' : ''}</div>
              </div>
            </div>
            ${actionsHtml}
            ${diffHtml}
            <div class="detail-section">
              <h3>고유 옵션</h3>
              ${dmgLine}
              <ul class="stat-list">${statEntries || '<li class="muted-note">추가 옵션 없음</li>'}</ul>
            </div>
            ${socketHtml}
            ${setInfoHtml}
            <p class="flavor-line">“${escapeHtml(item.flavor)}”</p>
          </div>
        </section>`;
    }

    function formatStatList(obj) {
      return Object.entries(obj || {})
        .map(([k, v]) => `${STAT_META[k]?.short || k} ${formatStatValue(k, v)}`)
        .join(' · ');
    }

    // ------------------------------------------------------------------
    // Top Header (World Title + Natural-Language Search + Accessibility Controls)
    // ------------------------------------------------------------------
    function renderHeader() {
      const chipsHtml = state.parsedSearch.active
        ? `<div class="search-chips">
            ${state.parsedSearch.chips
              .map((c) => `<button type="button" class="s-chip" data-remove-token="${escapeHtml(c.token)}" title="조건 제거">${escapeHtml(c.label)} ×</button>`)
              .join('')}
            <button type="button" class="s-chip clear" data-action="clear-search">초기화</button>
          </div>`
        : `<div class="search-presets">
            <button type="button" class="preset-pill" data-preset="화염 저항 20 이상 반지">화염 저항 20 이상 반지</button>
            <button type="button" class="preset-pill" data-preset="소켓 2개 이상 무기">소켓 2↑ 무기</button>
            <button type="button" class="preset-pill" data-preset="세트 청자">세트 청자</button>
          </div>`;

      const fontLabels = ['가', '가+', '가++'];

      return `
        <header class="top-bar">
          <div class="brand-block">
            <span class="brand-seal" aria-hidden="true">窯</span>
            <div class="brand-txt">
              <h1>백자요</h1>
              <small>유물 공방</small>
            </div>
          </div>

          <div class="search-block">
            <div class="search-input-wrap">
              <span class="search-icon" aria-hidden="true">⌕</span>
              <input id="searchInput" type="search" value="${escapeHtml(state.searchQuery)}"
                     placeholder="말하듯 검색: 화염 저항 20 이상 반지"
                     aria-label="자연어 아이템 검색" />
              ${state.searchQuery ? `<button type="button" class="search-x" data-action="clear-search" aria-label="검색 지우기">×</button>` : ''}
            </div>
            ${chipsHtml}
          </div>

          <div class="tool-controls">
            <button type="button" class="ctrl-btn ${state.gamepadEmu ? 'active' : ''}" data-action="toggle-emu" title="키보드로 게임패드 흉내 (G / F9)">
              ${state.gamepadEmu ? '패드 모의 ON' : '패드 모의'}
            </button>
            <button type="button" class="ctrl-btn" data-action="cycle-font" title="글자 크기 3단계 전환">
              ${fontLabels[state.fontScale]}
            </button>
            <button type="button" class="ctrl-btn ${state.discarded.length ? 'has-badge' : ''}" data-action="toggle-trash" title="버린 아이템 되돌리기 (Ctrl+Z)">
              회수${state.discarded.length ? ` <b>${state.discarded.length}</b>` : ''}
            </button>
            <button type="button" class="ctrl-btn" data-action="add-loot" title="새 절차 생성 표본 입고">+표본</button>
            <button type="button" class="ctrl-btn" data-action="toggle-sound" title="효과음 켜기/끄기">
              ${KILN.audio.isMuted() ? '음소거' : '소리'}
            </button>
            <button type="button" class="ctrl-btn ${state.demoActive ? 'active-demo' : ''}" data-action="toggle-demo" title="시연 모드 (?demo=1)">
              ${state.demoActive ? '시연 중지' : '시연'}
            </button>
          </div>
        </header>`;
    }

    // ------------------------------------------------------------------
    // Dynamic Input-Modality Prompt Bar
    // ------------------------------------------------------------------
    function renderPromptBar() {
      const m = state.modality;
      let content = '';
      if (m === 'gamepad') {
        content = `
          <span class="mod-tag mod-pad">게임패드${state.gamepadEmu ? ' (키보드 모의)' : ''}</span>
          <span class="glyph-item"><i class="g-btn">D</i>이동${state.gamepadEmu ? '<small>화살표</small>' : ''}</span>
          <span class="glyph-item"><i class="g-btn a">A</i>집기/놓기${state.gamepadEmu ? '<small>Enter</small>' : ''}</span>
          <span class="glyph-item"><i class="g-btn b">B</i>취소${state.gamepadEmu ? '<small>Esc</small>' : ''}</span>
          <span class="glyph-item"><i class="g-btn x">X</i>길게 분해${state.gamepadEmu ? '<small>X 길게</small>' : ''}</span>
          <span class="glyph-item"><i class="g-btn y">Y</i>회전${state.gamepadEmu ? '<small>R/Y</small>' : ''}</span>
          <span class="glyph-item"><i class="g-btn sh">LB/RB</i>창고 탭${state.gamepadEmu ? '<small>Q/E</small>' : ''}</span>
          <span class="glyph-item"><i class="g-btn sh">LT</i>자동 정렬${state.gamepadEmu ? '<small>C</small>' : ''}</span>`;
      } else if (m === 'touch') {
        content = `
          <span class="mod-tag mod-touch">터치</span>
          <span class="glyph-item"><i class="t-pill">탭</i>비교·상세</span>
          <span class="glyph-item"><i class="t-pill">드래그</i>이동·교환</span>
          <span class="glyph-item"><i class="t-pill">다중</i>여러 개 집기</span>
          <span class="glyph-item"><i class="t-pill">회전</i>모양 전환</span>
          <span class="glyph-item"><i class="t-pill">길게 분해</i>파괴·회수</span>`;
      } else {
        content = `
          <span class="mod-tag mod-kbm">키보드+마우스</span>
          <span class="glyph-item"><kbd>드래그</kbd>이동·교환</span>
          <span class="glyph-item"><kbd>R</kbd>회전</span>
          <span class="glyph-item"><kbd>Shift+클릭</kbd>다중 집기</span>
          <span class="glyph-item"><kbd>우클릭</kbd>빠른 장착/해제</span>
          <span class="glyph-item"><kbd>Ctrl+Z</kbd>되돌리기</span>
          <span class="glyph-item"><kbd>/</kbd>자연어 검색</span>
          <span class="glyph-item"><kbd>G</kbd>패드 모의</span>`;
      }

      return `<footer class="prompt-bar" role="status" aria-live="polite">${content}</footer>`;
    }

    function renderMobileNav() {
      const tabs = [
        { id: 'equip', label: '장비' },
        { id: 'bag', label: '가방' },
        { id: 'stash', label: '창고' },
        { id: 'compare', label: '비교' },
      ];
      return `
        <nav class="mobile-nav" aria-label="모바일 화면 전환">
          ${tabs.map((t) => `<button type="button" class="mob-tab ${state.mobileTab === t.id ? 'active' : ''}" data-mobile-tab="${t.id}">${t.label}</button>`).join('')}
        </nav>`;
    }

    function renderTrashDrawer() {
      if (!state.showTrashDrawer) return '';
      const rows = state.discarded.length
        ? state.discarded
            .map((entry, idx) => {
              const r = RARITIES[entry.item.rarity];
              return `
                <div class="trash-row">
                  <div class="tr-icon">${renderItemSVG(entry.item)}</div>
                  <div class="tr-txt">
                    <b>${r.glyph} ${escapeHtml(entry.item.name)}</b>
                    <small>${entry.reason} · ${entry.item.w}×${entry.item.h}</small>
                  </div>
                  <button type="button" class="btn-tiny accent" data-restore-idx="${idx}">되돌리기</button>
                </div>`;
            })
            .join('')
        : `<p class="muted-note">최근에 버리거나 분해한 물건이 없어요.</p>`;
      return `
        <aside class="trash-drawer" aria-label="회수함">
          <div class="td-head">
            <h3>회수함 (되돌리기)</h3>
            <button type="button" class="btn-tiny" data-action="toggle-trash">닫기</button>
          </div>
          <div class="td-list">${rows}</div>
        </aside>`;
    }

    function renderToasts() {
      if (!state.toasts.length) return '';
      return `
        <div class="toast-stack" role="status" aria-live="polite">
          ${state.toasts
            .map(
              (t) => `
              <div class="toast-item toast-${t.kind}">
                <span>${escapeHtml(t.text)}</span>
                ${t.undoAction ? `<button type="button" class="toast-undo" data-restore-idx="0">되돌리기</button>` : ''}
              </div>`
            )
            .join('')}
        </div>`;
    }

    function renderDemoBanner() {
      if (!state.demoActive) return '';
      return `
        <div class="demo-banner" role="status" aria-live="polite">
          <span class="demo-badge">${escapeHtml(state.demoStep || '시연')}</span>
          <span class="demo-msg">${escapeHtml(state.demoCaption)}</span>
          <button type="button" class="btn-tiny" data-action="toggle-demo">종료</button>
        </div>`;
    }

    // ------------------------------------------------------------------
    // Full Render preserving Search Input focus & caret!
    // ------------------------------------------------------------------
    function render(reason = 'change') {
      ensureOverlayEls();

      // Apply root data attributes for font scale, modality, contrast
      document.documentElement.dataset.fontScale = String(state.fontScale);
      document.documentElement.dataset.modality = state.modality;
      document.documentElement.dataset.contrast = state.contrastBoost ? 'high' : 'normal';

      // Preserve search input focus + cursor position across keystrokes
      const prevInput = document.getElementById('searchInput');
      const hadSearchFocus = prevInput && document.activeElement === prevInput;
      const selStart = hadSearchFocus ? prevInput.selectionStart : null;

      root.innerHTML = `
        <div class="app-shell">
          ${renderHeader()}
          ${renderDemoBanner()}
          <main class="workbench">
            ${renderEquipPanel()}
            ${renderStoragePanel()}
            ${renderComparePanel()}
          </main>
          ${renderMobileNav()}
          ${renderPromptBar()}
          ${renderTrashDrawer()}
          ${renderToasts()}
        </div>`;

      if (hadSearchFocus) {
        const nextInput = document.getElementById('searchInput');
        if (nextInput) {
          nextInput.focus();
          try {
            nextInput.setSelectionRange(selStart, selStart);
          } catch {}
        }
      }

      wireEvents();
    }

    function wireEvents() {
      const searchInput = document.getElementById('searchInput');
      if (searchInput) {
        searchInput.addEventListener('input', (ev) => {
          store.setSearch(ev.target.value);
        });
      }

      root.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.setSearch(btn.dataset.preset);
        });
      });

      root.querySelectorAll('[data-remove-token]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tok = btn.dataset.removeToken;
          const next = state.searchQuery.replace(tok, '').replace(/\s+/g, ' ').trim();
          store.setSearch(next);
        });
      });

      root.querySelectorAll('[data-stash-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.activeStashTab = Number(btn.dataset.stashTab);
          if (state.mobileTab !== 'stash' && window.innerWidth <= 760) state.mobileTab = 'stash';
          KILN.audio.tick();
          store.emit('tab');
        });
      });

      root.querySelectorAll('[data-mobile-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.mobileTab = btn.dataset.mobileTab;
          KILN.audio.tick();
          store.emit('ui');
        });
      });

      root.querySelectorAll('[data-pick-ring]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.preferredRingSlot = btn.dataset.pickRing;
          KILN.audio.tick();
          store.emit('compare');
        });
      });

      root.querySelectorAll('[data-unsocket]').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.unsocketGem(btn.dataset.targetItem, Number(btn.dataset.unsocket));
        });
      });

      root.querySelectorAll('[data-inlay-gem]').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.socketGemInto(btn.dataset.inlayGem, btn.dataset.targetItem);
        });
      });

      root.querySelectorAll('[data-restore-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.undoDiscard(Number(btn.dataset.restoreIdx));
        });
      });

      root.querySelectorAll('[data-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = btn.dataset.action;
          if (act === 'clear-search') store.setSearch('');
          else if (act === 'toggle-emu') inputApi && inputApi.toggleGamepadEmu();
          else if (act === 'cycle-font') {
            state.fontScale = (state.fontScale + 1) % 3;
            const names = ['보통', '크게', '아주 크게'];
            store.pushToast(`글자 크기: ${names[state.fontScale]}`, 'info');
            store.emit('ui');
          } else if (act === 'toggle-trash') {
            state.showTrashDrawer = !state.showTrashDrawer;
            store.emit('ui');
          } else if (act === 'add-loot') {
            store.addFreshLoot();
          } else if (act === 'toggle-sound') {
            const m = KILN.audio.toggle();
            store.pushToast(m ? '효과음 꺼짐' : '효과음 켜짐', 'info');
            store.emit('ui');
          } else if (act === 'toggle-demo') {
            if (demoController) {
              if (state.demoActive) demoController.stop();
              else demoController.start();
            }
          } else if (act === 'toggle-multi') {
            state.multiMode = !state.multiMode;
            if (!state.multiMode && state.multiSelectIds.length) state.multiSelectIds = [];
            store.emit('ui');
          } else if (act === 'rotate-selected') {
            const t = state.carried ? state.carried.anchorId : state.selectedId;
            if (t) store.rotateItem(t);
          } else if (act === 'sort-bag') {
            runAnimatedSort('bag', 0);
          } else if (act === 'sort-stash') {
            runAnimatedSort('stash', state.activeStashTab);
          } else if (act === 'equip-sel') {
            if (state.selectedId) {
              const it = state.items[state.selectedId];
              const slot = it && it.slotType === 'ring' ? state.preferredRingSlot : null;
              store.equipItem(state.selectedId, slot);
            }
          } else if (act === 'unequip-sel') {
            const loc = state.selectedId ? store.findItemLocation(state.selectedId) : null;
            if (loc && loc.zone === 'equip') store.unequipItem(loc.slot);
          } else if (act === 'transfer-sel') {
            if (state.selectedId) store.quickTransfer(state.selectedId);
          } else if (act === 'discard-sel') {
            if (state.selectedId) store.discardItem(state.selectedId, '버림');
          }
        });
      });
    }

    // ------------------------------------------------------------------
    // Visual Tracking FLIP Animation + Fading SVG Trails for Auto-Sort!
    // ------------------------------------------------------------------
    function runAnimatedSort(zone, tabIdx) {
      const gridSel = `.inv-grid[data-zone="${zone}"][data-tab-idx="${tabIdx}"]`;
      const oldGrid = document.querySelector(gridSel);
      const oldRects = new Map();
      let gridRectBefore = null;
      if (oldGrid) {
        gridRectBefore = oldGrid.getBoundingClientRect();
        oldGrid.querySelectorAll('[data-placed-id]').forEach((el) => {
          oldRects.set(el.dataset.placedId, el.getBoundingClientRect());
        });
      }

      const res = store.sortContainer(zone, tabIdx);
      if (!res) return;

      const newGrid = document.querySelector(gridSel);
      if (!newGrid || !gridRectBefore) return;
      const gRect = newGrid.getBoundingClientRect();
      const trailSvg = newGrid.querySelector('.sort-trails');
      const trails = [];

      let idx = 0;
      newGrid.querySelectorAll('[data-placed-id]').forEach((el) => {
        const id = el.dataset.placedId;
        const oldR = oldRects.get(id);
        if (!oldR) return;
        const newR = el.getBoundingClientRect();
        const dx = oldR.left - newR.left;
        const dy = oldR.top - newR.top;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;

        el.style.transition = 'none';
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.04)`;
        el.style.zIndex = '25';
        const delay = Math.min(260, idx++ * 18);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            el.style.transition = `transform 460ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`;
            el.style.transform = 'translate3d(0, 0, 0) scale(1)';
            setTimeout(() => {
              el.style.zIndex = '';
              el.style.transition = '';
            }, 520 + delay);
          });
        });

        // Subtle trajectory arc from old center -> new center
        const x1 = oldR.left + oldR.width / 2 - gRect.left;
        const y1 = oldR.top + oldR.height / 2 - gRect.top;
        const x2 = newR.left + newR.width / 2 - gRect.left;
        const y2 = newR.top + newR.height / 2 - gRect.top;
        trails.push(`<path d="M${x1.toFixed(1)},${y1.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)},${(Math.min(y1, y2) - 18).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" /><circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="3.2"/>`);
      });

      if (trailSvg && trails.length) {
        trailSvg.setAttribute('viewBox', `0 0 ${gRect.width} ${gRect.height}`);
        trailSvg.innerHTML = trails.join('');
        trailSvg.classList.add('show');
        clearTimeout(activeTrailTimeout);
        activeTrailTimeout = setTimeout(() => {
          trailSvg.classList.remove('show');
        }, 950);
      }
    }

    // ------------------------------------------------------------------
    // Floating Drag Ghost + Live Cell Highlights
    // ------------------------------------------------------------------
    function renderGhost(ghost, clientX, clientY) {
      ensureOverlayEls();
      if (!state.carried) {
        ghostEl.classList.remove('visible');
        document.querySelectorAll('.grid-cell.ghost-valid, .grid-cell.ghost-swap, .grid-cell.ghost-invalid, .grid-cell.ghost-socket, .equip-slot.ghost-valid, .equip-slot.ghost-swap, .equip-slot.ghost-invalid').forEach((el) => {
          el.classList.remove('ghost-valid', 'ghost-swap', 'ghost-invalid', 'ghost-socket');
        });
        return;
      }

      const anchor = state.items[state.carried.anchorId];
      if (!anchor) return;
      const sz = getItemSize(anchor);
      const count = state.carried.ids.length;
      const cellPx = Math.max(30, Math.min(54, document.querySelector('.grid-cell')?.getBoundingClientRect().width || 40));

      ghostEl.innerHTML = `
        <div class="ghost-card rar-${anchor.rarity}">
          ${renderItemSVG(anchor)}
          ${count > 1 ? `<span class="ghost-count">${count}개</span>` : ''}
        </div>`;
      ghostEl.style.width = `${sz.w * cellPx}px`;
      ghostEl.style.height = `${sz.h * cellPx}px`;
      if (typeof clientX === 'number' && typeof clientY === 'number') {
        ghostEl.style.transform = `translate3d(${clientX - (sz.w * cellPx) * 0.42}px, ${clientY - (sz.h * cellPx) * 0.35}px, 0) rotate(${anchor.rotated ? -2 : 2}deg)`;
        ghostEl.classList.add('visible');
      }

      // Highlight cells cleanly without full re-render
      document.querySelectorAll('.grid-cell.ghost-valid, .grid-cell.ghost-swap, .grid-cell.ghost-invalid, .grid-cell.ghost-socket, .equip-slot.ghost-valid, .equip-slot.ghost-swap, .equip-slot.ghost-invalid').forEach((el) => {
        el.classList.remove('ghost-valid', 'ghost-swap', 'ghost-invalid', 'ghost-socket');
      });

      if (!ghost) return;
      if (ghost.zone === 'equip') {
        const el = document.querySelector(`.equip-slot[data-slot="${ghost.slot}"]`);
        if (el) el.classList.add(`ghost-${ghost.status}`);
      } else {
        const gridEl = document.querySelector(`.inv-grid[data-zone="${ghost.zone}"][data-tab-idx="${ghost.tabIdx || 0}"]`);
        if (gridEl) {
          const gsz = count > 1 ? { w: 1, h: 1 } : sz;
          for (let dy = 0; dy < gsz.h; dy++) {
            for (let dx = 0; dx < gsz.w; dx++) {
              const cell = gridEl.querySelector(`.grid-cell[data-x="${ghost.x + dx}"][data-y="${ghost.y + dy}"]`);
              if (cell) cell.classList.add(`ghost-${ghost.status}`);
            }
          }
        }
      }
    }

    function updateHoldOverlay(targetId, progress) {
      ensureOverlayEls();
      if (!targetId || progress <= 0) {
        holdRingEl.classList.remove('visible');
        return;
      }
      const el = document.querySelector(`[data-item-id="${targetId}"]`);
      if (!el) {
        holdRingEl.classList.remove('visible');
        return;
      }
      const rect = el.getBoundingClientRect();
      holdRingEl.style.left = `${rect.left + rect.width / 2}px`;
      holdRingEl.style.top = `${rect.top + rect.height / 2}px`;
      const circ = 2 * Math.PI * 26;
      const fg = holdRingEl.querySelector('.hr-fg');
      if (fg) fg.style.strokeDashoffset = String(circ * (1 - progress));
      holdRingEl.classList.add('visible');
    }

    return {
      bindApis,
      render,
      runAnimatedSort,
      renderGhost,
      updateHoldOverlay,
      stopDemo: () => demoController && demoController.stop(),
    };
  }

  KILN.render = { createRenderer };
})(window);
