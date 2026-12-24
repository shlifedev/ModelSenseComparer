(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});

  function createDemoController(store, renderer, input) {
    const { state } = store;
    let running = false;
    let runToken = 0;
    let cursorEl = null;

    function ensureCursor() {
      if (!cursorEl) {
        cursorEl = document.createElement('div');
        cursorEl.id = 'demoCursor';
        cursorEl.className = 'demo-cursor';
        cursorEl.setAttribute('aria-hidden', 'true');
        cursorEl.innerHTML = `<svg viewBox="0 0 28 28"><path d="M4,3 L24,13 L15,15 L12,24 Z" fill="#a32f22" stroke="#f8f4ec" stroke-width="2" stroke-linejoin="round"/></svg>`;
        document.body.appendChild(cursorEl);
      }
    }

    function sleep(ms, tok) {
      return new Promise((resolve) => setTimeout(() => resolve(tok === runToken && running), ms));
    }

    async function moveCursorTo(elOrRect, dur, tok) {
      if (!elOrRect || tok !== runToken || !running) return false;
      ensureCursor();
      const rect = elOrRect.getBoundingClientRect ? elOrRect.getBoundingClientRect() : elOrRect;
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      cursorEl.style.transition = `transform ${dur}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      cursorEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      cursorEl.classList.add('visible');
      return sleep(dur + 80, tok);
    }

    function step(label, caption) {
      state.demoStep = label;
      state.demoCaption = caption;
      store.emit('demo');
    }

    function cellEl(zone, tabIdx, x, y) {
      return document.querySelector(`.inv-grid[data-zone="${zone}"][data-tab-idx="${tabIdx}"] .grid-cell[data-x="${x}"][data-y="${y}"]`);
    }

    async function runLoop(tok) {
      while (running && tok === runToken) {
        // 1. Compare 2H Halberd vs 1H + Set Shield
        const halberd = Object.values(state.items).find((it) => it.icon === 'halberd');
        if (halberd) {
          input.setModality('kbm');
          step('1/7 · 비교', '양손 미늘창 비교 — 초당 피해 상승 vs 화염 저항 상한 붕괴·세트 깨짐');
          const el = document.querySelector(`[data-item-id="${halberd.id}"]`);
          if (el) await moveCursorTo(el, 620, tok);
          if (!running || tok !== runToken) break;
          state.selectedId = halberd.id;
          store.emit('demo');
          if (!(await sleep(1700, tok))) break;
        }

        // 2. Compare Ring 1 vs Ring 2
        const fireRing = Object.values(state.items).find((it) => it.slotType === 'ring' && (it.stats.fireRes || 0) >= 24 && state.bag.placements.some((p) => p.itemId === it.id));
        if (fireRing) {
          step('2/7 · 반지 비교', '반지 두 칸 중 어느 쪽을 바꿀지 자동 추천 + 화염 저항 확인');
          const el = document.querySelector(`[data-item-id="${fireRing.id}"]`);
          if (el) await moveCursorTo(el, 580, tok);
          if (!running || tok !== runToken) break;
          state.selectedId = fireRing.id;
          state.preferredRingSlot = null;
          store.emit('demo');
          if (!(await sleep(1500, tok))) break;
        }

        // 3. Pick up + Ghost preview + Rotate (R) + Drop
        const lantern = Object.values(state.items).find((it) => it.icon === 'lantern' && state.bag.placements.some((p) => p.itemId === it.id));
        const targetItem = lantern || state.items[state.bag.placements[0]?.itemId];
        if (targetItem) {
          step('3/7 · 집기·회전·미리보기', '물건을 들고 이동하면 놓일 자리가 미리 보이고 R로 회전해요');
          const startEl = document.querySelector(`[data-item-id="${targetItem.id}"]`);
          if (startEl) await moveCursorTo(startEl, 520, tok);
          if (!running || tok !== runToken) break;
          store.startCarry(targetItem.id);
          const spot = cellEl('bag', 0, 4, 2);
          if (spot) {
            const sr = spot.getBoundingClientRect();
            input.updateGhostFromPoint(sr.left + 10, sr.top + 10);
            await moveCursorTo(spot, 650, tok);
          }
          if (!running || tok !== runToken) break;
          store.rotateItem(targetItem.id);
          const spot2 = cellEl('bag', 0, 4, 2);
          if (spot2) {
            const sr = spot2.getBoundingClientRect();
            input.updateGhostFromPoint(sr.left + 10, sr.top + 10);
          }
          if (!(await sleep(950, tok))) break;
          store.dropCarriedOnGrid('bag', 0, 4, 2);
          renderer.renderGhost(null, 0, 0);
          if (!(await sleep(800, tok))) break;
        }

        // 4. Natural-language Search
        step('4/7 · 자연어 검색', '"화염 저항 20 이상 반지" — 가방과 창고 4탭을 말하듯 필터링');
        const si = document.getElementById('searchInput');
        if (si) await moveCursorTo(si, 540, tok);
        if (!running || tok !== runToken) break;
        store.setSearch('화염 저항 20 이상 반지');
        if (!(await sleep(1650, tok))) break;
        store.setSearch('');

        // 5. Swap on overlap
        const bagP = state.bag.placements;
        if (bagP.length >= 2) {
          const pA = bagP[bagP.length - 1];
          const pB = bagP[1];
          step('5/7 · 겹쳐 교환', '다른 아이템 위에 바로 내려놓으면 자연스럽게 교환돼요');
          const elA = document.querySelector(`[data-item-id="${pA.itemId}"]`);
          const elB = document.querySelector(`[data-item-id="${pB.itemId}"]`);
          if (elA) await moveCursorTo(elA, 480, tok);
          if (!running || tok !== runToken) break;
          store.startCarry(pA.itemId);
          if (elB) {
            const br = elB.getBoundingClientRect();
            input.updateGhostFromPoint(br.left + 12, br.top + 12);
            await moveCursorTo(elB, 680, tok);
          }
          if (!running || tok !== runToken) break;
          store.dropCarriedOnGrid('bag', 0, pB.x, pB.y);
          renderer.renderGhost(null, 0, 0);
          if (!(await sleep(900, tok))) break;
        }

        // 6. Auto-Sort with FLIP visual tracking trails!
        step('6/7 · 자동 정렬 추적', '빈칸을 최소화하는 패킹 정렬 — 이동 경로가 눈으로 따라가져요');
        const sortBtn = document.querySelector('[data-action="sort-bag"]');
        if (sortBtn) await moveCursorTo(sortBtn, 540, tok);
        if (!running || tok !== runToken) break;
        renderer.runAnimatedSort('bag', 0);
        if (!(await sleep(1700, tok))) break;

        // 7. Gamepad Spatial Navigation + Dynamic Glyph Switch + Hold Salvage Ring Preview!
        step('7/7 · 게임패드 공간 이동', '패드 입력 즉시 버튼 안내가 바뀌고 D-Pad가 보이는 배치대로 이동해요');
        if (cursorEl) cursorEl.classList.remove('visible');
        state.gamepadEmu = true;
        input.setModality('gamepad');
        input.focusKeyDirect('eq:mainhand');
        if (!(await sleep(600, tok))) break;
        input.moveFocus(1, 0); // mainhand -> chest
        if (!(await sleep(500, tok))) break;
        input.moveFocus(1, 0); // chest -> offhand
        if (!(await sleep(500, tok))) break;
        input.moveFocus(1, 0); // offhand -> bag!
        if (!(await sleep(500, tok))) break;
        input.moveFocus(0, 1);
        if (!(await sleep(550, tok))) break;
        const focusVictim = input.itemAtCellKey(state.focusKey);
        if (focusVictim) {
          for (let p = 0.2; p <= 0.85; p += 0.16) {
            renderer.updateHoldOverlay(focusVictim, p);
            if (!(await sleep(120, tok))) break;
          }
          renderer.updateHoldOverlay(null, 0);
        }
        state.gamepadEmu = false;
        input.setModality('kbm');
        if (!(await sleep(1000, tok))) break;
      }
    }

    function start() {
      if (running) return;
      running = true;
      runToken++;
      state.demoActive = true;
      state.demoStep = '시연 시작';
      state.demoCaption = '집기 · 회전 · 교환 · 비교 · 검색 · 정렬 · 게임패드 이동을 차례로 보여드려요.';
      store.emit('demo');
      runLoop(runToken);
    }

    function stop() {
      if (!running && !state.demoActive) return;
      running = false;
      runToken++;
      state.demoActive = false;
      state.demoStep = '';
      state.demoCaption = '';
      state.gamepadEmu = false;
      renderer.renderGhost(null, 0, 0);
      renderer.updateHoldOverlay(null, 0);
      if (cursorEl) cursorEl.classList.remove('visible');
      store.emit('demo');
    }

    return { start, stop, isRunning: () => running };
  }

  KILN.demo = { createDemoController };
})(window);
