/* =====================================================================
 * 06_history.js — 200-step Undo/Redo History Manager with coalescing
 * ===================================================================== */
(function (SGE) {
  'use strict';

  const MAX_STEPS = 200;

  class HistoryManager {
    constructor(maxSteps = MAX_STEPS) {
      this.maxSteps = maxSteps;
      this.undoStack = [];
      this.redoStack = [];
      this._pending = null; // { snap, label }
    }

    reset(initialGraph) {
      this.undoStack = [];
      this.redoStack = [];
      this._pending = null;
      this._lastLabel = '';
      if (initialGraph) {
        this._base = SGE.deepClone(initialGraph);
      }
    }

    /**
     * Snapshot before performing an atomic edit.
     */
    pushBefore(currentGraph, label) {
      this._pending = null;
      const snap = SGE.deepClone(currentGraph);
      this.undoStack.push({ snap, label: label || '편집' });
      if (this.undoStack.length > this.maxSteps) {
        this.undoStack.shift();
      }
      this.redoStack = [];
    }

    /**
     * Begin a continuous gesture (e.g. node drag or slider scrub).
     * Records snapshot once; call endGesture(changed) on pointer up.
     */
    beginGesture(currentGraph, label) {
      if (!this._pending) {
        this._pending = {
          snap: SGE.deepClone(currentGraph),
          hash: SGE.canonicalGraphSnapshot(currentGraph),
          label: label || '이동',
        };
      }
    }

    endGesture(currentGraph) {
      if (!this._pending) return false;
      const afterHash = SGE.canonicalGraphSnapshot(currentGraph);
      if (afterHash !== this._pending.hash) {
        this.undoStack.push({ snap: this._pending.snap, label: this._pending.label });
        if (this.undoStack.length > this.maxSteps) {
          this.undoStack.shift();
        }
        this.redoStack = [];
        this._pending = null;
        return true;
      }
      this._pending = null;
      return false;
    }

    undo(currentGraph) {
      this._pending = null;
      if (!this.undoStack.length) return null;
      const entry = this.undoStack.pop();
      this.redoStack.push({ snap: SGE.deepClone(currentGraph), label: entry.label });
      if (this.redoStack.length > this.maxSteps) this.redoStack.shift();
      return SGE.deepClone(entry.snap);
    }

    redo(currentGraph) {
      this._pending = null;
      if (!this.redoStack.length) return null;
      const entry = this.redoStack.pop();
      this.undoStack.push({ snap: SGE.deepClone(currentGraph), label: entry.label });
      if (this.undoStack.length > this.maxSteps) this.undoStack.shift();
      return SGE.deepClone(entry.snap);
    }

    canUndo() {
      return this.undoStack.length > 0;
    }

    canRedo() {
      return this.redoStack.length > 0;
    }

    get counts() {
      return {
        undo: this.undoStack.length,
        redo: this.redoStack.length,
        max: this.maxSteps,
        lastUndoLabel: this.undoStack.length ? this.undoStack[this.undoStack.length - 1].label : '',
      };
    }
  }

  SGE.HistoryManager = HistoryManager;
  SGE.HISTORY_MAX_STEPS = MAX_STEPS;
})((window.SGE = window.SGE || {}));
