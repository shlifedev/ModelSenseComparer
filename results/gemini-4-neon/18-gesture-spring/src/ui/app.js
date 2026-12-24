// Main Application Controller:
// - Single unified requestAnimationFrame loop driving every spring, scroller, and HUD
// - Photo Grid & Diary List tabs with shared entries state + Undo stack
// - Reduced-motion detection (prefers-reduced-motion + manual toggle + ?reducedMotion=1)
// - Complete Desktop Keyboard & Mouse/Trackpad parity
// - Judging mode boot (?inspect=1, ?demo=1, ?verify=1)

import { createInitialEntries } from '../data/travelData.js';
import { LandscapeRenderer } from '../art/landscapeRenderer.js';
import { SoundEngine } from '../audio/soundEngine.js';
import { GestureArbitrator } from '../gestures/gestureArbitrator.js';
import { PhotoGridView } from './gridView.js';
import { DiaryListView } from './diaryListView.js';
import { DiaryBottomSheet } from './bottomSheet.js';
import { DetailView } from './detailView.js';
import { InspectHud } from '../modes/inspectHud.js';
import { DemoPlayer } from '../modes/demoPlayer.js';
import { VerifyRunner } from '../modes/verifyRunner.js';

export class TravelJournalApp {
  constructor() {
    this.params = new URLSearchParams(window.location.search);
    this.entries = createInitialEntries();
    this.undoStack = [];
    this.activeTab = 'grid'; // 'grid' | 'list'

    this.appEl = document.getElementById('app');
    this.renderer = new LandscapeRenderer();
    this.sound = new SoundEngine();
    this.arbitrator = new GestureArbitrator();

    // Reduced motion management (system media query + optional user override)
    this._mediaReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this._reducedOverride = this.params.get('reducedMotion') === '1' ? true : null;
    this._syncReducedClass();
    this._mediaReduced?.addEventListener?.('change', () => this._syncReducedClass());

    // Frame timing telemetry (shared with ?inspect=1 and ?verify=1)
    this.lastFrameTime = performance.now();
    this.lastFrameDtMs = 16.67;
    this.frameSubscribers = new Set();

    this._initViews();
    this._bindHeaderAndToast();
    this._bindKeyboard();
    this._initJudgingModes();
    this._startLoop();
  }

  isReducedMotion() {
    if (this._reducedOverride !== null) return this._reducedOverride;
    return Boolean(this._mediaReduced?.matches);
  }

  toggleReducedMotion() {
    this._reducedOverride = !this.isReducedMotion();
    this._syncReducedClass();
    this.sound.tick(680, 0.04);
  }

  _syncReducedClass() {
    const reduced = this.isReducedMotion();
    document.documentElement.classList.toggle('reduced-motion', reduced);
    const btn = document.getElementById('btn-reduced-motion');
    if (btn) {
      btn.setAttribute('aria-pressed', String(reduced));
      btn.classList.toggle('is-on', reduced);
      btn.title = reduced ? '움직임 줄이기 켜짐 (클릭해 끄기)' : '움직임 줄이기 끄짐 (클릭해 켜기)';
    }
  }

  _initViews() {
    this.gridRoot = document.getElementById('view-grid');
    this.listRoot = document.getElementById('view-list');
    this.detailOverlay = document.getElementById('detail-overlay');
    this.sheetEl = document.getElementById('diary-sheet');

    this.gridView = new PhotoGridView({
      rootEl: this.gridRoot,
      appEl: this.appEl,
      renderer: this.renderer,
      sound: this.sound,
      arbitrator: this.arbitrator,
      getEntries: () => this.entries,
      onReorder: (fromIdx, toIdx) => this._reorderEntries(fromIdx, toIdx),
      onSelectPhoto: (id) => this.detailView.open(id, 'grid'),
      onRefresh: () => {},
      isReducedMotion: () => this.isReducedMotion(),
      onChapterChange: (region, date) => this._updateHeaderSubtitle(region, date),
    });

    this.listView = new DiaryListView({
      rootEl: this.listRoot,
      appEl: this.appEl,
      renderer: this.renderer,
      sound: this.sound,
      arbitrator: this.arbitrator,
      getEntries: () => this.entries,
      onDeleteEntry: (id) => this._deleteEntry(id),
      onUndoDelete: () => this.undoLastDelete(),
      onSelectPhoto: (id, src) => this.detailView.open(id, src || 'list'),
      onRefresh: () => {},
      isReducedMotion: () => this.isReducedMotion(),
    });

    this.bottomSheet = new DiaryBottomSheet({
      sheetEl: this.sheetEl,
      appEl: this.appEl,
      sound: this.sound,
      arbitrator: this.arbitrator,
      isReducedMotion: () => this.isReducedMotion(),
      onNavigatePhoto: (dir) => this.detailView.stepPhoto(dir),
    });

    this.detailView = new DetailView({
      overlayEl: this.detailOverlay,
      appEl: this.appEl,
      renderer: this.renderer,
      sound: this.sound,
      arbitrator: this.arbitrator,
      bottomSheet: this.bottomSheet,
      getEntries: () => this.entries,
      getOriginRect: (id, source) =>
        source === 'list'
          ? this.listView.getRowThumbViewportRect(id)
          : this.gridView.getCellViewportRect(id),
      onSetHiddenGridId: (id) => this.gridView.setHiddenEntryId(id),
      isReducedMotion: () => this.isReducedMotion(),
      onCloseComplete: () => {},
    });

    this.gridView.mount();
    this.listView.mount();

    window.addEventListener('resize', () => {
      this.gridView.layout(false);
      this.listView.layout();
      this.detailView.resize();
      this.inspectHud?.resize();
    });
  }

  _updateHeaderSubtitle(region, date) {
    const sub = document.getElementById('header-chapter');
    if (sub) sub.textContent = `${region} · ${date.slice(0, 7)}`;
  }

  switchTab(tab) {
    if (tab !== 'grid' && tab !== 'list') return;
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    this.gridRoot.classList.toggle('is-active', tab === 'grid');
    this.listRoot.classList.toggle('is-active', tab === 'list');

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (tab === 'grid') {
      this.gridView.layout(false);
    } else {
      this.listView.syncEntries(null);
      this.listView.layout();
    }
    this.sound.tick(780, 0.035);
  }

  _reorderEntries(fromIdx, toIdx) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= this.entries.length || toIdx >= this.entries.length) {
      return;
    }
    const [moved] = this.entries.splice(fromIdx, 1);
    this.entries.splice(toIdx, 0, moved);
    this.listView.syncEntries(null);
  }

  _deleteEntry(entryId) {
    const idx = this.entries.findIndex((e) => e.id === entryId);
    if (idx < 0) return;
    const [removed] = this.entries.splice(idx, 1);
    this.undoStack.push({ entry: removed, index: idx });
    this.gridView.syncEntries(false);
    this._showUndoToast(removed.title);
  }

  undoLastDelete() {
    if (!this.undoStack.length) return false;
    const { entry, index } = this.undoStack.pop();
    const insertAt = Math.min(index, this.entries.length);
    this.entries.splice(insertAt, 0, entry);
    this.gridView.syncEntries(false);
    this.listView.syncEntries(entry.id);
    this.sound.pop(540);
    if (!this.undoStack.length) {
      this._hideUndoToast();
    } else {
      this._showUndoToast(this.undoStack[this.undoStack.length - 1].entry.title);
    }
    return true;
  }

  _showUndoToast(title) {
    const toast = document.getElementById('undo-toast');
    const text = toast?.querySelector('.undo-text');
    if (!toast) return;
    if (text) text.textContent = `「${title}」 지움`;
    toast.classList.add('is-visible');
    clearTimeout(this._undoTimer);
    this._undoTimer = setTimeout(() => {
      this._hideUndoToast();
    }, 6500);
  }

  _hideUndoToast() {
    const toast = document.getElementById('undo-toast');
    if (toast) toast.classList.remove('is-visible');
    clearTimeout(this._undoTimer);
  }

  _bindHeaderAndToast() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });

    document.getElementById('undo-btn')?.addEventListener('click', () => {
      this.undoLastDelete();
    });

    const soundBtn = document.getElementById('btn-sound');
    soundBtn?.addEventListener('click', () => {
      const next = !this.sound.enabled;
      this.sound.setEnabled(next);
      if (next) this.sound.unlock();
      soundBtn.classList.toggle('is-muted', !next);
      soundBtn.setAttribute('aria-pressed', String(next));
      soundBtn.textContent = next ? '소리 켜짐' : '음소거';
    });

    document.getElementById('btn-reduced-motion')?.addEventListener('click', () => {
      this.toggleReducedMotion();
    });

    const helpModal = document.getElementById('help-modal');
    document.getElementById('btn-help')?.addEventListener('click', () => {
      helpModal?.classList.toggle('is-visible');
    });
    document.getElementById('help-close')?.addEventListener('click', () => {
      helpModal?.classList.remove('is-visible');
    });
    helpModal?.addEventListener('click', (e) => {
      if (e.target === helpModal) helpModal.classList.remove('is-visible');
    });
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const helpModal = document.getElementById('help-modal');
      if (helpModal?.classList.contains('is-visible') && e.key === 'Escape') {
        helpModal.classList.remove('is-visible');
        return;
      }

      // Global Undo: Cmd/Ctrl + Z
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (this.undoStack.length) {
          e.preventDefault();
          this.undoLastDelete();
        }
        return;
      }

      // Detail View keyboard parity
      if (this.detailView.isOpenOrTransitioning) {
        if (e.key === 'Escape') {
          e.preventDefault();
          if (this.bottomSheet.detentIndex > 0) {
            this.bottomSheet.snapToDetent(0);
          } else if (this.detailView.zoomScale.value > 1.05) {
            this.detailView.resetZoom();
          } else {
            this.detailView.dismiss(0, 120);
          }
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          if (e.shiftKey && this.detailView.zoomScale.value > 1.05) {
            this.detailView.panByKeyboard(-90, 0);
          } else {
            this.detailView.stepPhoto(1);
          }
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          if (e.shiftKey && this.detailView.zoomScale.value > 1.05) {
            this.detailView.panByKeyboard(90, 0);
          } else {
            this.detailView.stepPhoto(-1);
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (e.shiftKey && this.detailView.zoomScale.value > 1.05) {
            this.detailView.panByKeyboard(0, 90);
          } else if (this.bottomSheet.detentIndex < 2) {
            this.bottomSheet.snapToDetent(this.bottomSheet.detentIndex + 1);
          } else {
            this.bottomSheet.scrollInnerBy(-90);
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (e.shiftKey && this.detailView.zoomScale.value > 1.05) {
            this.detailView.panByKeyboard(0, -90);
          } else if (this.bottomSheet.detentIndex === 2 && this.bottomSheet.innerScrollY > 0) {
            this.bottomSheet.scrollInnerBy(90);
          } else if (this.bottomSheet.detentIndex > 0) {
            this.bottomSheet.snapToDetent(this.bottomSheet.detentIndex - 1);
          } else {
            this.detailView.dismiss(0, 260);
          }
        } else if (e.key === 'PageDown' || e.key === 'j') {
          e.preventDefault();
          this.bottomSheet.scrollInnerBy(140);
        } else if (e.key === 'PageUp' || e.key === 'k') {
          e.preventDefault();
          this.bottomSheet.scrollInnerBy(-140);
        } else if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          this.detailView.adjustZoomByKeyboard(1.4);
        } else if (e.key === '-') {
          e.preventDefault();
          this.detailView.adjustZoomByKeyboard(1 / 1.4);
        } else if (e.key === '0') {
          e.preventDefault();
          this.detailView.resetZoom();
        } else if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          this.bottomSheet.cycleDetent(1);
        }
        return;
      }

      // Main Grid / List keyboard parity
      if (e.key === '1') {
        this.switchTab('grid');
      } else if (e.key === '2') {
        this.switchTab('list');
      } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        if (this.activeTab === 'grid') this.gridView.scroller.triggerRefresh();
        else this.listView.scroller.triggerRefresh();
      } else if (e.key === '?') {
        helpModal?.classList.toggle('is-visible');
      } else if (this.activeTab === 'grid') {
        if (e.altKey) {
          if (e.key === 'ArrowRight') { e.preventDefault(); this.gridView.moveFocusedByKeyboard(1); }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); this.gridView.moveFocusedByKeyboard(-1); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); this.gridView.moveFocusedByKeyboard(3); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); this.gridView.moveFocusedByKeyboard(-3); }
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.gridView.setFocusedIndex(this.gridView.focusedIndex + 1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.gridView.setFocusedIndex(this.gridView.focusedIndex - 1);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          this.gridView.setFocusedIndex(this.gridView.focusedIndex + 3);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          this.gridView.setFocusedIndex(this.gridView.focusedIndex - 3);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const entry = this.entries[this.gridView.focusedIndex];
          if (entry) this.detailView.open(entry.id, 'grid');
        }
      } else if (this.activeTab === 'list') {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          this.listView.setFocusedIndex(this.listView.focusedIndex + 1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          this.listView.setFocusedIndex(this.listView.focusedIndex - 1);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const entry = this.entries[this.listView.focusedIndex];
          if (entry) this.detailView.open(entry.id, 'list');
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          const entry = this.entries[this.listView.focusedIndex];
          if (entry) this.listView.deleteEntryById(entry.id, -700);
        }
      }
    });
  }

  _initJudgingModes() {
    const inspect = this.params.get('inspect') === '1';
    const demo = this.params.get('demo') === '1';
    const verify = this.params.get('verify') === '1';

    if (inspect) {
      this.inspectHud = new InspectHud(this);
      this.inspectHud.mount();
    }

    if (verify) {
      window.__verify = { done: false, checks: [] };
      this.verifyRunner = new VerifyRunner(this);
      setTimeout(() => this.verifyRunner.runAll(), 220);
    } else if (demo) {
      this.demoPlayer = new DemoPlayer(this);
      setTimeout(() => this.demoPlayer.start(), 320);
    }
  }

  getAllActiveSprings() {
    return [
      ...this.detailView.getActiveSprings(),
      ...this.bottomSheet.getActiveSprings(),
      ...(this.activeTab === 'grid' ? this.gridView.getActiveSprings() : this.listView.getActiveSprings()),
    ];
  }

  subscribeFrame(fn) {
    this.frameSubscribers.add(fn);
    return () => this.frameSubscribers.delete(fn);
  }

  _startLoop() {
    const tick = (now) => {
      const dtMs = Math.max(0.5, now - this.lastFrameTime);
      this.lastFrameTime = now;
      this.lastFrameDtMs = dtMs;
      const dtSec = Math.min(dtMs / 1000, 0.05);

      this.gridView.step(dtSec);
      this.listView.step(dtSec);
      this.detailView.step(dtSec);
      this.bottomSheet.step(dtSec);

      if (this.inspectHud) {
        this.inspectHud.update(dtMs);
      }

      if (this.frameSubscribers.size > 0) {
        for (const fn of this.frameSubscribers) {
          fn(dtMs, now);
        }
      }

      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__app = new TravelJournalApp();
});
