// Evaluator Demo Choreographer (?demo=1)
// Drives REAL store, UI, and gamepad controller actions with an animated brass pointer
// and live gamepad focus across 7 chapters:
// 1. Pick up & Placement Preview  2. Rotate (R)  3. Overlap Swap
// 4. 2-Second Comparison (2H vs 1H+Shield, Ring1/Ring2, Natural Search)
// 5. Multi-Grab Bundle  6. Auto-Sort with FLIP Trails
// 7. Gamepad Spatial Navigation & Hold-to-Dismantle + Undo

import { findFirstFit } from '../engine/grid.js';
import { WORLD } from '../data/world.js';

export class DemoChoreographer {
  constructor(app) {
    this.app = app;
    this.store = app.store;
    this.running = false;
    this.paused = false;
    this.runToken = 0;
    this.currentStep = 0;
    this.totalSteps = 7;

    this.bannerEl = app.root.querySelector('#demo-banner');
    this.cursorEl = app.root.querySelector('#demo-cursor');
    this.keycapEl = app.root.querySelector('#demo-keycap');
  }

  async _wait(ms, token) {
    const start = performance.now();
    let elapsed = 0;
    while (elapsed < ms) {
      if (!this.running || token !== this.runToken) throw new Error('DEMO_ABORT');
      await new Promise(r => setTimeout(r, 40));
      if (!this.paused) {
        elapsed = performance.now() - start;
      } else {
        // Freeze progress while paused
        return new Promise((resolve, reject) => {
          const check = () => {
            if (!this.running || token !== this.runToken) return reject(new Error('DEMO_ABORT'));
            if (!this.paused) return this._wait(ms - elapsed, token).then(resolve, reject);
            setTimeout(check, 80);
          };
          setTimeout(check, 80);
        });
      }
    }
  }

  _showBanner(stepNum, caption, done = false) {
    this.currentStep = stepNum;
    this.bannerEl.classList.remove('hidden');
    this.bannerEl.innerHTML = `
      <span class="demo-step-pill">${done ? '시연 완료' : `시연 ${stepNum}/${this.totalSteps}`}</span>
      <span class="demo-caption">${caption}</span>
      <div class="demo-ctrls">
        ${done
          ? `<button type="button" class="demo-btn" id="demo-restart">다시 보기</button>`
          : `<button type="button" class="demo-btn" id="demo-pause">${this.paused ? '재개' : '일시정지'}</button>`
        }
        <button type="button" class="demo-btn" id="demo-stop">직접 조작</button>
      </div>
    `;
    this.bannerEl.querySelector('#demo-pause')?.addEventListener('click', () => {
      this.paused = !this.paused;
      this._showBanner(stepNum, caption, false);
    });
    this.bannerEl.querySelector('#demo-restart')?.addEventListener('click', () => this.start());
    this.bannerEl.querySelector('#demo-stop')?.addEventListener('click', () => this.stop());
  }

  _setCursorVisible(vis) {
    this.cursorEl.classList.toggle('hidden', !vis);
  }

  _showKeycap(text) {
    if (!text) {
      this.keycapEl.classList.add('hidden');
      this.keycapEl.textContent = '';
    } else {
      this.keycapEl.textContent = text;
      this.keycapEl.classList.remove('hidden');
    }
  }

  async _moveCursorTo(x, y, token, waitMs = 460) {
    this._setCursorVisible(true);
    this.cursorEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    this.app.pointerPos = { x, y };
    if (this.store.carry.length > 0) {
      this.app._updateCarryGhostPosition(false);
      this.app._updateHoverTargetFromPointer(x, y, false);
    }
    await this._wait(waitMs, token);
  }

  async _moveCursorToEl(el, token, waitMs = 480) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    await this._moveCursorTo(r.left + r.width / 2, r.top + r.height / 2, token, waitMs);
  }

  async _pulseClick(token) {
    this.cursorEl.classList.add('clicking');
    await this._wait(140, token);
    this.cursorEl.classList.remove('clicking');
    await this._wait(120, token);
  }

  _cellCenter(containerId, x, y) {
    const gridEl = containerId === 'backpack' ? this.app.el.gridBackpack : this.app.el.gridStash;
    const cell = gridEl.querySelector(`.grid-cell[data-x="${x}"][data-y="${y}"]`);
    if (!cell) return null;
    const r = cell.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  async start() {
    this.stop(true);
    this.running = true;
    this.paused = false;
    const token = ++this.runToken;

    // Reset clean KBM state & ensure mobile shows bag first
    this.store.cancelCarry();
    this.store.setGamepadEmulator(false);
    this.store.setInputMode('kbm');
    this.store.setSearchQuery('');
    this.app.el.searchInput.value = '';
    this.store.setMobileTab('bag');

    try {
      await this._wait(450, token);

      // =====================================================================
      // CHAPTER 1: Pick up & Live Placement Preview
      // =====================================================================
      this._showBanner(1, '집기 & 놓일 자리 미리보기 — 아이템을 들어 빈칸에 미리 대봅니다');
      const sword = this.store.backpack.find(i => i.templateKey === 'sword1h') || this.store.backpack[0];
      if (sword) {
        const swordEl = this.app.root.querySelector(`[data-item-id="${sword.id}"]`);
        await this._moveCursorToEl(swordEl, token, 520);
        await this._pulseClick(token);
        this.store.pickupItem(sword.id, false);
        this.app.audio.playPickup(sword);

        // Hover over an open area to show verdigris placement preview
        const fit1 = findFirstFit(this.store.backpack, WORLD.backpackCols, WORLD.backpackRows, sword, false);
        if (fit1) {
          const pt = this._cellCenter('backpack', fit1.x, Math.min(WORLD.backpackRows - 1, fit1.y + 1));
          if (pt) await this._moveCursorTo(pt.x, pt.y, token, 620);
        }

        // =====================================================================
        // CHAPTER 2: Rotate (R)
        // =====================================================================
        this._showBanner(2, 'R 키로 90° 회전 — 1×3 무기를 3×1 가로로 돌려 배치합니다');
        this._showKeycap('R 회전');
        await this._wait(350, token);
        this.store.rotateActiveItem();
        this.app.audio.playRotate();
        this.app._updateCarryGhostPosition(false);
        this.app.renderPreviews();
        await this._wait(680, token);
        this._showKeycap('');

        const rotFit = findFirstFit(this.store.backpack, WORLD.backpackCols, WORLD.backpackRows, sword, false);
        if (rotFit) {
          const dropPt = this._cellCenter('backpack', rotFit.x + 1, rotFit.y);
          if (dropPt) await this._moveCursorTo(dropPt.x, dropPt.y, token, 540);
          await this._pulseClick(token);
          this.store.dropOnGrid('backpack', rotFit.x, rotFit.y);
          this.app.audio.playDrop(sword);
        } else {
          this.store.cancelCarry();
        }
        await this._wait(520, token);
      }

      // =====================================================================
      // CHAPTER 3: Overlap Swap
      // =====================================================================
      this._showBanner(3, '겹쳐 교환 — 다른 아이템 위에 놓으면 즉시 자리를 맞바꿉니다');
      const gemA = this.store.backpack.find(i => i.kind === 'gem');
      const ringB = this.store.backpack.find(i => i.templateKey === 'ring' && i.id !== gemA?.id);
      if (gemA && ringB) {
        const gemEl = this.app.root.querySelector(`[data-item-id="${gemA.id}"]`);
        await this._moveCursorToEl(gemEl, token, 460);
        await this._pulseClick(token);
        this.store.pickupItem(gemA.id, false);
        this.app.audio.playPickup(gemA);

        const targetX = ringB.x;
        const targetY = ringB.y;
        const targetPt = this._cellCenter('backpack', targetX, targetY);
        if (targetPt) await this._moveCursorTo(targetPt.x, targetPt.y, token, 620);
        this._showKeycap('클릭 교환');
        await this._wait(420, token);
        await this._pulseClick(token);
        this._showKeycap('');
        this.store.dropOnGrid('backpack', targetX, targetY);
        this.app.audio.playSwap();
        await this._wait(540, token);

        // Put the swapped ring cleanly into an open cell
        if (this.store.carry.length > 0) {
          const held = this.store.carry[0].item;
          const fitR = findFirstFit(this.store.backpack, WORLD.backpackCols, WORLD.backpackRows, held, false);
          if (fitR) {
            const pt = this._cellCenter('backpack', fitR.x, fitR.y);
            if (pt) await this._moveCursorTo(pt.x, pt.y, token, 480);
            await this._pulseClick(token);
            this.store.dropOnGrid('backpack', fitR.x, fitR.y);
            this.app.audio.playDrop(held);
          } else {
            this.store.cancelCarry();
          }
        }
        await this._wait(420, token);
      }

      // =====================================================================
      // CHAPTER 4: 2-Second Conclusion Comparison (2H vs 1H+Shield & Ring1/Ring2 & Search)
      // =====================================================================
      this._showBanner(4, '2초 결론 비교 — 양손 대검 vs 한손+방패(세트 깨짐) & 반지 좌/우 비교');
      const twoHander = this.store.backpack.find(i => i.handed === '2h');
      if (twoHander) {
        const el2h = this.app.root.querySelector(`[data-item-id="${twoHander.id}"]`);
        await this._moveCursorToEl(el2h, token, 520);
        this.store.selectItem(twoHander.id);
        this.store.setHoverItem(twoHander.id);
        await this._wait(1400, token);
      }
      const tradeoffRing = this.store.backpack.find(i => i.templateKey === 'ring');
      if (tradeoffRing) {
        const elRing = this.app.root.querySelector(`[data-item-id="${tradeoffRing.id}"]`);
        await this._moveCursorToEl(elRing, token, 460);
        this.store.selectItem(tradeoffRing.id);
        this.store.setHoverItem(tradeoffRing.id);
        await this._wait(900, token);
        this._showKeycap('C 반지 비교 전환');
        this.store.toggleRingCompareSlot();
        this.app.audio.playTick(1.1);
        await this._wait(1000, token);
        this._showKeycap('');
      }
      // Natural language search showcase
      this._showBanner(4, '자연어 검색 — "화염 저항 20 이상 반지"로 가방·창고 전체 필터링');
      await this._moveCursorToEl(this.app.el.searchInput, token, 460);
      const q = '화염 저항 20 이상 반지';
      this.app.el.searchInput.value = q;
      this.store.setSearchQuery(q);
      await this._wait(1350, token);
      this.app.el.searchInput.value = '';
      this.store.setSearchQuery('');
      await this._wait(350, token);

      // =====================================================================
      // CHAPTER 5: Multi-Grab Bundle
      // =====================================================================
      this._showBanner(5, '다중 집기 — Shift+클릭으로 여러 개를 한꺼번에 집어 옮깁니다');
      const multiTargets = this.store.backpack.filter(i => i.w === 1 && i.h === 1).slice(0, 2);
      if (multiTargets.length >= 2) {
        this._showKeycap('Shift+클릭');
        for (const mt of multiTargets) {
          const mtEl = this.app.root.querySelector(`[data-item-id="${mt.id}"]`);
          await this._moveCursorToEl(mtEl, token, 420);
          await this._pulseClick(token);
          this.store.pickupItem(mt.id, true);
          this.app.audio.playPickup(mt);
          await this._wait(260, token);
        }
        this._showKeycap('');
        // Drop bundle at bottom-right area
        const dstPt = this._cellCenter('backpack', 8, 4);
        if (dstPt) await this._moveCursorTo(dstPt.x, dstPt.y, token, 580);
        await this._pulseClick(token);
        const dropRes = this.store.dropOnGrid('backpack', 8, 4);
        if (!dropRes.ok) this.store.cancelCarry();
        else this.app.audio.playDrop();
        await this._wait(480, token);
      }

      // =====================================================================
      // CHAPTER 6: Auto-Sort with FLIP Trajectory Animation
      // =====================================================================
      this._showBanner(6, '자동 정렬 — 빈칸을 최소화하고 궤적으로 이동 경로를 보여줍니다');
      const sortBtn = this.app.root.querySelector('#btn-sort-bag');
      await this._moveCursorToEl(sortBtn, token, 520);
      await this._pulseClick(token);
      this.app.runAutoSortWithAnimation('backpack');
      await this._wait(1350, token);

      // =====================================================================
      // CHAPTER 7: Gamepad Spatial Focus + Carry + Hold-to-Dismantle + Undo
      // =====================================================================
      this._showBanner(7, '게임패드 전환 — 하단 안내가 즉시 바뀌고 눈에 보이는 배치대로 이동합니다');
      this._setCursorVisible(false);
      this.store.setGamepadEmulator(true);
      this.store.focusTarget = { container: 'backpack', x: 0, y: 0 };
      this.app.gamepad.syncSelectionToFocus();
      await this._wait(680, token);

      // Navigate left into Equipment Paperdoll (proving geometric cross-panel focus!)
      const padSteps = ['LEFT', 'UP', 'RIGHT', 'RIGHT', 'DOWN', 'DOWN'];
      for (const dir of padSteps) {
        this.app.gamepad.pressButton(dir);
        await this._wait(380, token);
      }

      // Switch stash tab with RB
      this.app.gamepad.pressButton('RB');
      await this._wait(420, token);
      this.app.gamepad.pressButton('LB');
      await this._wait(360, token);

      // Hold-to-Dismantle showcase on a backpack gem/item + immediate Undo!
      this._showBanner(7, '게임패드 길게 눌러 분해(X) → 복구(SELECT) 시연');
      const dismantleCand = this.store.backpack[this.store.backpack.length - 1];
      if (dismantleCand) {
        this.store.focusTarget = { container: 'backpack', x: dismantleCand.x, y: dismantleCand.y };
        this.app.gamepad.syncSelectionToFocus();
        await this._wait(380, token);
        this.app.gamepad.startDismantleHold('demo', dismantleCand.id);
        await this._wait(920, token);
        await this._wait(580, token);
        this.app.gamepad.pressButton('SELECT');
        await this._wait(620, token);
      }

      // Finish cleanly
      this._showBanner(7, '모든 기능 시연이 끝났습니다. 지금 바로 직접 조작해 보세요!', true);
      this.running = false;
    } catch (err) {
      if (err?.message !== 'DEMO_ABORT') {
        console.error('Demo error:', err);
      }
      this._setCursorVisible(false);
      this._showKeycap('');
    }
  }

  stop(silent = false) {
    this.running = false;
    this.paused = false;
    this.runToken++;
    this.app.gamepad.cancelDismantleHold();
    this._setCursorVisible(false);
    this._showKeycap('');
    if (!silent) {
      this.bannerEl.classList.add('hidden');
    }
  }
}
