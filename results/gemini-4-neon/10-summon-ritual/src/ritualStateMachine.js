// Pure, deterministic playback state machine for the Nocturne Carillon Summon Ritual.
// ZERO DOM dependencies, ZERO setTimeouts: advances strictly via advance(dtMs) and explicit user inputs.
// Guarantees identical final outcome regardless of skip timing, playback speed (1x/2x), or tab backgrounding.

import { getCharacterById } from './characters.js';

export const PHASE = Object.freeze({
  IDLE: 'IDLE',
  AWAIT_PULL: 'AWAIT_PULL',
  STRIKE_SWING: 'STRIKE_SWING',
  RESONANCE_BUILD: 'RESONANCE_BUILD',
  AWAIT_CLEAVE: 'AWAIT_CLEAVE',
  FAKEOUT_TWIST: 'FAKEOUT_TWIST',
  SHATTER_BURST: 'SHATTER_BURST',
  TEN_CASCADE: 'TEN_CASCADE',
  TEN_FINAL_CONVERGENCE: 'TEN_FINAL_CONVERGENCE',
  CINEMATIC_5STAR: 'CINEMATIC_5STAR',
  RESULT: 'RESULT'
});

export const TIMINGS = Object.freeze({
  STRIKE_SWING_MS: 440,
  STRIKE_IMPACT_MS: 280,
  RESONANCE_BUILD_MS: 1180,
  FAKEOUT_TWIST_MS: 1950,
  FAKEOUT_FREEZE_START_MS: 680,
  FAKEOUT_SHATTER_MS: 960,
  SHATTER_BURST_MS: 640,
  TEN_SLOT_3_MS: 430,
  TEN_SLOT_4_MS: 1380,
  TEN_SLOT_5_PRE_MS: 520,
  TEN_SLOT_5_FAKE_PRE_MS: 1280,
  TEN_FINAL_CONVERGE_MS: 2150,
  DEMO_PULL_WAIT_MS: 920,
  DEMO_PULL_DRAG_MS: 880,
  DEMO_CLEAVE_WAIT_MS: 640,
  DEMO_CLEAVE_SWIPE_MS: 420,
  DEMO_FINAL_WAIT_MS: 650
});

const MAX_SUBSTEP_MS = 50;

export class RitualStateMachine {
  constructor() {
    this.phase = PHASE.IDLE;
    this.outcome = null;
    this.speed = 1; // 1 or 2
    this.autoGuide = false; // true in ?demo=1

    this.phaseElapsedMs = 0;
    this.ritualElapsedMs = 0;

    // Interactive tactile state
    this.pullProgress = 0;       // 0..1 downward drag tension
    this.isDraggingPull = false;
    this.quickPullActive = false;
    this.quickPullElapsedMs = 0;

    this.cleaveProgress = 0;     // 0..1 slash progress across glowing crack
    this.strikeImpactEmitted = false;
    this.fakeoutFreezeEmitted = false;
    this.fakeoutFlipEmitted = false;

    // 10-pull cascade tracking
    this.cascadeIndex = -1;      // 0..9
    this.cascadeSlotElapsedMs = 0;
    this.cascadeSubPhase = 'PLAY'; // 'PLAY' | 'FAKE_PRE' | 'WAIT_FINAL_TAP'
    this.revealedSlots = [];     // array of slot indices already docked
    this.activeCutsceneItem = null;
    this.cutsceneDurationMs = 0;
    this.cutsceneElapsedMs = 0;
    this.returnToCascadeAfterCutscene = false;

    // Demo ghost-hand coordinates (normalized 0..1 in stage space)
    this.demoHand = { active: false, x: 0.5, y: 0.72, pressing: false };

    // Outbound one-shot event queue for audio/FX hooks
    this._events = [];
  }

  _emit(type, payload = {}) {
    this._events.push({ type, ...payload });
  }

  drainEvents() {
    if (this._events.length === 0) return [];
    const out = this._events;
    this._events = [];
    return out;
  }

  setSpeed(speed) {
    this.speed = speed === 2 ? 2 : 1;
  }

  startRitual(outcome, options = {}) {
    if (!outcome || !Array.isArray(outcome.items) || outcome.items.length === 0) {
      throw new Error('Cannot start ritual without a committed SummonOutcome');
    }
    this.outcome = outcome;
    this.autoGuide = Boolean(options.autoGuide);

    this.phase = PHASE.AWAIT_PULL;
    this.phaseElapsedMs = 0;
    this.ritualElapsedMs = 0;

    this.pullProgress = 0;
    this.isDraggingPull = false;
    this.quickPullActive = false;
    this.quickPullElapsedMs = 0;
    this.cleaveProgress = 0;
    this.strikeImpactEmitted = false;
    this.fakeoutFreezeEmitted = false;
    this.fakeoutFlipEmitted = false;

    this.cascadeIndex = -1;
    this.cascadeSlotElapsedMs = 0;
    this.cascadeSubPhase = 'PLAY';
    this.revealedSlots = [];
    this.activeCutsceneItem = null;
    this.cutsceneDurationMs = 0;
    this.cutsceneElapsedMs = 0;
    this.returnToCascadeAfterCutscene = false;
    this.demoHand = { active: this.autoGuide, x: 0.5, y: 0.72, pressing: false };

    this._emit('RITUAL_START', {
      rarity: outcome.bellPreviewRarity,
      isFakeout: outcome.bellIsFakeout,
      count: outcome.count
    });

    if (options.startDirectlyInCutscene && outcome.items[0].rarity === 5) {
      this._enterCutscene(outcome.items[0], false);
    }
  }

  resetToIdle() {
    this.phase = PHASE.IDLE;
    this.outcome = null;
    this.phaseElapsedMs = 0;
    this.ritualElapsedMs = 0;
    this.pullProgress = 0;
    this.isDraggingPull = false;
    this.quickPullActive = false;
    this.cleaveProgress = 0;
    this.cascadeIndex = -1;
    this.revealedSlots = [];
    this.activeCutsceneItem = null;
    this.demoHand = { active: false, x: 0.5, y: 0.72, pressing: false };
    this._emit('RETURN_IDLE');
  }

  // --- Interactive Tactile Inputs ---

  beginPull() {
    if (this.phase !== PHASE.AWAIT_PULL) return;
    this.isDraggingPull = true;
    this.quickPullActive = false;
    this._emit('PULL_GRAB', {
      rarity: this.outcome.bellPreviewRarity,
      isFakeout: this.outcome.bellIsFakeout
    });
  }

  updatePull(progress) {
    if (this.phase !== PHASE.AWAIT_PULL) return;
    const clamped = Math.max(0, Math.min(1, progress));
    this.pullProgress = clamped;
    this._emit('PULL_TENSION', {
      progress: clamped,
      rarity: this.outcome.bellPreviewRarity
    });
  }

  releasePull() {
    if (this.phase !== PHASE.AWAIT_PULL) return;
    this.isDraggingPull = false;
    if (this.pullProgress >= 0.42) {
      this._triggerStrike();
    } else {
      // Snap smoothly back if barely tugged — unless quick tap was intended
      this.pullProgress = 0;
      this._emit('PULL_CANCEL');
    }
  }

  /**
   * Accessible one-tap alternative on the striker ring: smoothly draws and releases the pendulum.
   */
  triggerQuickPull() {
    if (this.phase !== PHASE.AWAIT_PULL || this.quickPullActive) return;
    this.quickPullActive = true;
    this.quickPullElapsedMs = 0;
    this._emit('PULL_GRAB', {
      rarity: this.outcome.bellPreviewRarity,
      isFakeout: this.outcome.bellIsFakeout
    });
  }

  /**
   * User swipes or taps across the ringing bell's glowing fracture seal.
   */
  updateCleave(progress) {
    if (this.phase !== PHASE.AWAIT_CLEAVE && this.phase !== PHASE.RESONANCE_BUILD) return;
    if (this.phase === PHASE.RESONANCE_BUILD && this.phaseElapsedMs < 550) return;
    this.cleaveProgress = Math.max(this.cleaveProgress, Math.min(1, progress));
    if (this.cleaveProgress >= 0.55) {
      this._completeCleave();
    }
  }

  triggerCleave() {
    if (this.phase === PHASE.AWAIT_CLEAVE) {
      this.cleaveProgress = 1;
      this._completeCleave();
    } else if (this.phase === PHASE.RESONANCE_BUILD && this.phaseElapsedMs >= 550) {
      this.cleaveProgress = 1;
      this._completeCleave();
    } else if (this.phase === PHASE.TEN_FINAL_CONVERGENCE && this.phaseElapsedMs >= 900) {
      this._triggerTenthFinaleLaunch();
    } else if (this.phase === PHASE.TEN_CASCADE) {
      // Allow brisk tap-to-advance on 4★ pause slot during 10-pull
      const item = this.outcome.items[this.cascadeIndex];
      if (item && item.rarity === 4 && this.cascadeSlotElapsedMs >= 420) {
        this._finishCurrentCascadeSlot();
      }
    }
  }

  /**
   * Skips from ANY point in the ritual directly to the final settled RESULT state.
   * Outcome, pity counters, and new-character flags remain 100% invariant.
   */
  skip() {
    if (!this.outcome || this.phase === PHASE.IDLE || this.phase === PHASE.RESULT) return;
    this.phase = PHASE.RESULT;
    this.phaseElapsedMs = 0;
    this.activeCutsceneItem = null;
    this.returnToCascadeAfterCutscene = false;
    this.isDraggingPull = false;
    this.quickPullActive = false;
    this.demoHand.active = false;
    this.revealedSlots = this.outcome.items.map((_, idx) => idx);
    this._emit('SKIP_TO_RESULT', { highestRarity: this.outcome.highestRarity });
  }

  // --- Internal Transitions ---

  _triggerStrike() {
    this.phase = PHASE.STRIKE_SWING;
    this.phaseElapsedMs = 0;
    this.quickPullActive = false;
    this.strikeImpactEmitted = false;
    this.demoHand.pressing = false;
    this._emit('STRIKE_RELEASE', {
      rarity: this.outcome.bellPreviewRarity,
      pullProgress: this.pullProgress
    });
  }

  _completeCleave() {
    this._emit('BELL_CLEAVE', {
      rarity: this.outcome.bellPreviewRarity,
      isFakeout: this.outcome.bellIsFakeout
    });
    if (this.outcome.count === 1 && this.outcome.bellIsFakeout) {
      this.phase = PHASE.FAKEOUT_TWIST;
      this.phaseElapsedMs = 0;
      this.fakeoutFreezeEmitted = false;
      this.fakeoutFlipEmitted = false;
    } else {
      this.phase = PHASE.SHATTER_BURST;
      this.phaseElapsedMs = 0;
      this._emit('SHATTER_BURST', { rarity: this.outcome.bellPreviewRarity });
    }
  }

  _enterCutscene(item, returnToCascade) {
    const ch = getCharacterById(item.characterId);
    this.phase = PHASE.CINEMATIC_5STAR;
    this.phaseElapsedMs = 0;
    this.activeCutsceneItem = item;
    this.cutsceneDurationMs = ch.cutsceneDurationMs || 8600;
    this.cutsceneElapsedMs = 0;
    this.returnToCascadeAfterCutscene = Boolean(returnToCascade);
    this.demoHand.active = false;
    this._emit('CINEMATIC_START', { characterId: item.characterId, durationMs: this.cutsceneDurationMs });
  }

  _startTenCascade() {
    this.phase = PHASE.TEN_CASCADE;
    this.phaseElapsedMs = 0;
    this.cascadeIndex = -1;
    this.revealedSlots = [];
    this._advanceToNextCascadeSlot();
  }

  _advanceToNextCascadeSlot() {
    this.cascadeIndex += 1;
    if (this.cascadeIndex >= this.outcome.items.length) {
      this._enterResult();
      return;
    }
    this.cascadeSlotElapsedMs = 0;
    const item = this.outcome.items[this.cascadeIndex];

    // Special 10th-slot 5★ Finale!
    if (this.cascadeIndex === 9 && item.rarity === 5) {
      this.phase = PHASE.TEN_FINAL_CONVERGENCE;
      this.phaseElapsedMs = 0;
      this.cascadeSubPhase = 'WAIT_FINAL_TAP';
      this._emit('TEN_FINAL_CONVERGENCE_START', { characterId: item.characterId });
      return;
    }

    if (item.rarity === 5 && item.isFakeout) {
      this.cascadeSubPhase = 'FAKE_PRE';
      this._emit('TEN_SLOT_CHIME', {
        slotIndex: this.cascadeIndex,
        rarity: 4, // disguised first!
        isFakeoutPre: true,
        characterId: item.characterId
      });
    } else {
      this.cascadeSubPhase = 'PLAY';
      this._emit('TEN_SLOT_CHIME', {
        slotIndex: this.cascadeIndex,
        rarity: item.rarity,
        isFakeoutPre: false,
        characterId: item.characterId
      });
    }
  }

  _triggerTenthFinaleLaunch() {
    const item = this.outcome.items[9];
    this._emit('TEN_FINAL_SHATTER', { characterId: item.characterId });
    this._enterCutscene(item, true);
  }

  _finishCurrentCascadeSlot() {
    if (!this.revealedSlots.includes(this.cascadeIndex)) {
      this.revealedSlots.push(this.cascadeIndex);
    }
    this._advanceToNextCascadeSlot();
  }

  _enterResult() {
    this.phase = PHASE.RESULT;
    this.phaseElapsedMs = 0;
    this.activeCutsceneItem = null;
    this.returnToCascadeAfterCutscene = false;
    this.demoHand.active = false;
    this.revealedSlots = this.outcome.items.map((_, idx) => idx);
    this._emit('RESULT_READY', {
      count: this.outcome.count,
      highestRarity: this.outcome.highestRarity
    });
  }

  // --- Deterministic Tick ---

  /**
   * Advances the state machine cleanly in bounded substeps so even massive dt spikes
   * (e.g. background tab jumps) never skip transitions or corrupt state.
   */
  advance(rawDtMs) {
    if (!this.outcome || this.phase === PHASE.IDLE || this.phase === PHASE.RESULT) {
      return;
    }
    const clampedTotal = Math.max(0, Number(rawDtMs) || 0) * this.speed;
    let remaining = clampedTotal;

    // Cap runaway loops defensively (max 60s simulated in one call)
    const maxBudget = 60000;
    if (remaining > maxBudget) remaining = maxBudget;

    while (remaining > 0 && this.phase !== PHASE.RESULT && this.phase !== PHASE.IDLE) {
      const step = Math.min(remaining, MAX_SUBSTEP_MS);
      this._step(step);
      remaining -= step;
    }
  }

  _step(dtMs) {
    this.phaseElapsedMs += dtMs;
    this.ritualElapsedMs += dtMs;

    switch (this.phase) {
      case PHASE.AWAIT_PULL: {
        if (this.quickPullActive) {
          this.quickPullElapsedMs += dtMs;
          const t = Math.min(1, this.quickPullElapsedMs / 560);
          // Smooth cubic ease-out tension draw
          this.pullProgress = 1 - Math.pow(1 - t, 3);
          this._emit('PULL_TENSION', {
            progress: this.pullProgress,
            rarity: this.outcome.bellPreviewRarity
          });
          if (t >= 1) {
            this._triggerStrike();
          }
        } else if (this.autoGuide) {
          // Demo mode: show first 1s subtle tell cleanly, then gracefully drag striker down and release
          this.demoHand.active = true;
          if (this.phaseElapsedMs < TIMINGS.DEMO_PULL_WAIT_MS) {
            this.demoHand.x = 0.5;
            this.demoHand.y = 0.72;
            this.demoHand.pressing = false;
          } else {
            const dragT = Math.min(1, (this.phaseElapsedMs - TIMINGS.DEMO_PULL_WAIT_MS) / TIMINGS.DEMO_PULL_DRAG_MS);
            const eased = dragT < 0.5 ? 2 * dragT * dragT : 1 - Math.pow(-2 * dragT + 2, 2) / 2;
            if (!this.demoHand.pressing) {
              this.demoHand.pressing = true;
              this._emit('PULL_GRAB', {
                rarity: this.outcome.bellPreviewRarity,
                isFakeout: this.outcome.bellIsFakeout
              });
            }
            this.pullProgress = eased;
            this.demoHand.x = 0.5;
            this.demoHand.y = 0.72 + eased * 0.16;
            this._emit('PULL_TENSION', {
              progress: eased,
              rarity: this.outcome.bellPreviewRarity
            });
            if (dragT >= 1) {
              this._triggerStrike();
            }
          }
        }
        break;
      }

      case PHASE.STRIKE_SWING: {
        if (!this.strikeImpactEmitted && this.phaseElapsedMs >= TIMINGS.STRIKE_IMPACT_MS) {
          this.strikeImpactEmitted = true;
          this._emit('BELL_IMPACT', {
            rarity: this.outcome.bellPreviewRarity,
            isFakeout: this.outcome.bellIsFakeout,
            count: this.outcome.count
          });
        }
        if (this.phaseElapsedMs >= TIMINGS.STRIKE_SWING_MS) {
          this.phase = PHASE.RESONANCE_BUILD;
          this.phaseElapsedMs = 0;
          this.cleaveProgress = 0;
          this._emit('RESONANCE_BLOOM', {
            rarity: this.outcome.bellPreviewRarity,
            isFakeout: this.outcome.bellIsFakeout
          });
        }
        break;
      }

      case PHASE.RESONANCE_BUILD: {
        if (this.phaseElapsedMs >= TIMINGS.RESONANCE_BUILD_MS) {
          this.phase = PHASE.AWAIT_CLEAVE;
          this.phaseElapsedMs = 0;
          this._emit('CLEAVE_READY', { rarity: this.outcome.bellPreviewRarity });
        }
        break;
      }

      case PHASE.AWAIT_CLEAVE: {
        if (this.autoGuide) {
          this.demoHand.active = true;
          if (this.phaseElapsedMs < TIMINGS.DEMO_CLEAVE_WAIT_MS) {
            this.demoHand.x = 0.24;
            this.demoHand.y = 0.48;
            this.demoHand.pressing = false;
          } else {
            const swipeT = Math.min(1, (this.phaseElapsedMs - TIMINGS.DEMO_CLEAVE_WAIT_MS) / TIMINGS.DEMO_CLEAVE_SWIPE_MS);
            this.demoHand.pressing = true;
            this.demoHand.x = 0.24 + swipeT * 0.52;
            this.demoHand.y = 0.48 - swipeT * 0.12;
            this.cleaveProgress = swipeT;
            if (swipeT >= 1) {
              this.demoHand.active = false;
              this._completeCleave();
            }
          }
        }
        break;
      }

      case PHASE.FAKEOUT_TWIST: {
        if (!this.fakeoutFreezeEmitted && this.phaseElapsedMs >= TIMINGS.FAKEOUT_FREEZE_START_MS) {
          this.fakeoutFreezeEmitted = true;
          this._emit('FAKEOUT_SILENCE_FREEZE');
        }
        if (!this.fakeoutFlipEmitted && this.phaseElapsedMs >= TIMINGS.FAKEOUT_SHATTER_MS) {
          this.fakeoutFlipEmitted = true;
          this._emit('FAKEOUT_GOLD_REVERSAL', { characterId: this.outcome.items[0].characterId });
        }
        if (this.phaseElapsedMs >= TIMINGS.FAKEOUT_TWIST_MS) {
          this._enterCutscene(this.outcome.items[0], false);
        }
        break;
      }

      case PHASE.SHATTER_BURST: {
        if (this.phaseElapsedMs >= TIMINGS.SHATTER_BURST_MS) {
          if (this.outcome.count === 1) {
            const item = this.outcome.items[0];
            if (item.rarity === 5) {
              this._enterCutscene(item, false);
            } else {
              this._enterResult();
            }
          } else {
            this._startTenCascade();
          }
        }
        break;
      }

      case PHASE.TEN_CASCADE: {
        this.cascadeSlotElapsedMs += dtMs;
        const item = this.outcome.items[this.cascadeIndex];
        if (!item) {
          this._enterResult();
          break;
        }
        if (item.rarity === 3) {
          if (this.cascadeSlotElapsedMs >= TIMINGS.TEN_SLOT_3_MS) {
            this._finishCurrentCascadeSlot();
          }
        } else if (item.rarity === 4) {
          if (this.cascadeSlotElapsedMs >= TIMINGS.TEN_SLOT_4_MS) {
            this._finishCurrentCascadeSlot();
          }
        } else if (item.rarity === 5) {
          if (this.cascadeSubPhase === 'FAKE_PRE') {
            if (this.cascadeSlotElapsedMs >= TIMINGS.TEN_SLOT_5_FAKE_PRE_MS) {
              this._emit('FAKEOUT_GOLD_REVERSAL', { characterId: item.characterId });
              this._enterCutscene(item, true);
            }
          } else {
            if (this.cascadeSlotElapsedMs >= TIMINGS.TEN_SLOT_5_PRE_MS) {
              this._enterCutscene(item, true);
            }
          }
        }
        break;
      }

      case PHASE.TEN_FINAL_CONVERGENCE: {
        // 9 chimes converge starlight into the 10th keystone bell.
        // Auto-launches after convergence climax (or earlier if user taps the glowing 10th seal!).
        const autoTriggerAt = this.autoGuide
          ? TIMINGS.TEN_FINAL_CONVERGE_MS + TIMINGS.DEMO_FINAL_WAIT_MS
          : TIMINGS.TEN_FINAL_CONVERGE_MS + 1400; // gentle grace window for tactile tap, then auto-erupts smoothly
        if (this.autoGuide && this.phaseElapsedMs >= TIMINGS.TEN_FINAL_CONVERGE_MS * 0.72) {
          this.demoHand.active = true;
          this.demoHand.x = 0.5;
          this.demoHand.y = 0.42;
          this.demoHand.pressing = this.phaseElapsedMs >= TIMINGS.TEN_FINAL_CONVERGE_MS + 250;
        }
        if (this.phaseElapsedMs >= autoTriggerAt) {
          this.demoHand.active = false;
          this._triggerTenthFinaleLaunch();
        }
        break;
      }

      case PHASE.CINEMATIC_5STAR: {
        this.cutsceneElapsedMs += dtMs;
        if (this.cutsceneElapsedMs >= this.cutsceneDurationMs) {
          const wasCascade = this.returnToCascadeAfterCutscene;
          this.activeCutsceneItem = null;
          this.returnToCascadeAfterCutscene = false;
          if (wasCascade) {
            this.phase = PHASE.TEN_CASCADE;
            this.phaseElapsedMs = 0;
            this._finishCurrentCascadeSlot();
          } else {
            this._enterResult();
          }
        }
        break;
      }

      default:
        break;
    }
  }

  /**
   * Canonical snapshot of final result invariants for determinism verification.
   */
  getCanonicalOutcomeSnapshot() {
    if (!this.outcome) return null;
    return {
      phase: this.phase,
      count: this.outcome.count,
      items: this.outcome.items.map((it) => ({
        characterId: it.characterId,
        rarity: it.rarity,
        isFakeout: it.isFakeout,
        isNew: it.isNew,
        slotIndex: it.slotIndex
      })),
      stateAfter: { ...this.outcome.stateAfter },
      ownedAfter: [...this.outcome.ownedAfter],
      revealedCount: this.revealedSlots.length
    };
  }
}
