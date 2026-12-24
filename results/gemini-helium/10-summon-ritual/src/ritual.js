/* ritual.js — Interactive Moon-Kiln ritual state machine, rendering, tells & gestures */
(function (MK) {
  'use strict';

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function easeInOutCubic(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function easeOutBack(x) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }
  function hash(n) {
    const x = Math.sin(n * 91.7 + 193.3) * 43758.5453;
    return x - Math.floor(x);
  }

  class RitualEngine {
    constructor(callbacks) {
      this.cb = callbacks || {};
      this.phase = 'IDLE'; // IDLE | BELLOWS | IGNITE | CRACK | SHATTER | FAKEOUT_PAUSE | REVEAL | CINEMATIC | TEN_SHELF | TEN_FINALE_PRE | RESULT
      this.phaseTime = 0;
      this.worldTime = 0;
      this.speed = 1; // 1 or 2
      this.session = null;
      this.livePity = { pity5: 0, pity4: 0 };
      this.slotIndex = 0;
      this.revealedCount = 0;
      this.activeResult = null;
      this.soloReplayCharId = null;

      // Interactive gesture states
      this.pointerDown = false;
      this.pointerStart = { x: 0, y: 0 };
      this.pointerCurr = { x: 0, y: 0 };
      this.pullProgress = 0;
      this.pullVelocity = 0;
      this.tellTriggered = false;
      this.crackProgress = 0;
      this.crackSlash = null;
      this.pendingAutoAdvance = false;
      this.tenSlotState = 'READY'; // READY | CRACKING | FLASH
      this.tenSlotTimer = 0;
      this.tenSwipeAcc = 0;
      this.lastTenBurstSlot = -1;

      // Visual juice
      this.hitstop = 0;
      this.shake = 0;
      this.flash = 0;
      this.flashColor = '#fff';
      this.parallax = { x: 0, y: 0, tx: 0, ty: 0 };
      this.particles = [];
      this.shards = [];
      this.ripples = [];
      this.embers = [];
      this.initEmbers();

      // Ghost pointer for ?demo=1
      this.ghost = { active: false, x: 0.5, y: 0.72, pressing: false, alpha: 0 };
      // Silent mode for headless verify consistency tests
      this.silent = Boolean(callbacks && callbacks.silent);
      this.pendingForce = null;
      this.lastHitInfo = null;
    }

    initEmbers() {
      this.embers = [];
      for (let i = 0; i < 42; i++) {
        this.embers.push({
          x: hash(i * 3.1),
          y: hash(i * 7.7),
          vy: 0.025 + hash(i * 5.3) * 0.055,
          vx: (hash(i * 2.9) - 0.5) * 0.022,
          size: 1.5 + hash(i * 4.1) * 3.2,
          phase: hash(i * 11.7) * Math.PI * 2,
          kind: i % 9 === 0 ? 'special' : 'normal',
        });
      }
    }

    setSpeed(mult) {
      this.speed = mult === 2 ? 2 : 1;
      this.emitState();
    }

    getStateSnapshot() {
      return {
        phase: this.phase,
        phaseTime: this.phaseTime,
        speed: this.speed,
        session: this.session,
        livePity: { pity5: this.livePity.pity5, pity4: this.livePity.pity4 },
        slotIndex: this.slotIndex,
        revealedCount: this.revealedCount,
        activeResult: this.activeResult,
        soloReplayCharId: this.soloReplayCharId,
        pullProgress: this.pullProgress,
        crackProgress: this.crackProgress,
        tenSlotState: this.tenSlotState,
        pendingForce: this.pendingForce,
      };
    }

    emitState() {
      if (this.cb.onStateChange) this.cb.onStateChange(this.getStateSnapshot());
    }

    clearTransientFX() {
      this.pointerDown = false;
      this.hitstop = 0;
      this.shake = 0;
      this.flash = 0;
      this.shards = [];
      this.ripples = [];
      this.crackSlash = null;
      this.ghost.active = false;
      if (!this.silent) MK.Audio.stopAll();
    }

    /**
     * Prepare a summon batch immediately (pre-roll!).
     * Playback ONLY consumes `this.session`. Pity mutates strictly here.
     */
    startSummon(count, options) {
      const opts = options || {};
      this.clearTransientFX();
      this.soloReplayCharId = null;

      // Determine session synchronously & immutably!
      const session = MK.RNG.createSummonSession(count, this.livePity, opts);
      if (!opts.preservePity && !opts.forceMode) {
        this.livePity.pity5 = session.pity5After;
        this.livePity.pity4 = session.pity4After;
      }

      this.session = session;
      this.slotIndex = 0;
      this.revealedCount = 0;
      this.activeResult = session.results[0];
      this.pullProgress = 0;
      this.pullVelocity = 0;
      this.tellTriggered = false;
      this.crackProgress = 0;
      this.tenSlotState = 'READY';
      this.tenSlotTimer = 0;
      this.tenSwipeAcc = 0;
      this.lastTenBurstSlot = -1;
      this.enterPhase('BELLOWS');
      return session;
    }

    /** Directly jump into a standalone 5★ character cinematic replay (no pity change). */
    playSoloCinematic(charId) {
      const ch = MK.ROSTER_BY_ID[charId];
      if (!ch || ch.rarity !== 5) return;
      this.clearTransientFX();
      this.session = null;
      this.soloReplayCharId = charId;
      this.activeResult = {
        slot: 0,
        characterId: charId,
        rarity: 5,
        isFakeout: false,
      };
      this.enterPhase('CINEMATIC');
    }

    returnToIdle() {
      this.clearTransientFX();
      this.session = null;
      this.soloReplayCharId = null;
      this.activeResult = null;
      this.slotIndex = 0;
      this.revealedCount = 0;
      this.pullProgress = 0;
      this.crackProgress = 0;
      this.enterPhase('IDLE');
    }

    /**
     * Skip directly to the exact predetermined RESULT (or return to IDLE from solo replay).
     * Never mutates session results or pity counters.
     */
    skip() {
      if (this.phase === 'IDLE' || this.phase === 'RESULT') return;
      this.clearTransientFX();
      if (this.soloReplayCharId && !this.session) {
        this.enterPhase('IDLE');
        this.soloReplayCharId = null;
        this.activeResult = null;
        this.emitState();
        return;
      }
      if (!this.session) {
        this.enterPhase('IDLE');
        return;
      }
      // If inside a mid-10-pull 5★ cinematic (slots 0..8), skip finishes only that cinematic
      // and jumps straight to RESULT if user pressed 전체 건너뛰기, keeping results 100% intact.
      this.revealedCount = this.session.results.length;
      this.slotIndex = this.session.results.length - 1;
      this.activeResult = this.session.results[this.slotIndex];
      this.tenSlotState = 'READY';
      this.enterPhase('RESULT');
    }

    /** Cancel active pointer input cleanly on tab blur / visibilitychange. */
    onBlur() {
      this.pointerDown = false;
      if (!this.silent) MK.Audio.stopBellows();
    }

    enterPhase(next) {
      this.phase = next;
      this.phaseTime = 0;
      if (!this.silent) {
        if (next === 'IGNITE' && this.session) {
          MK.Audio.playIgnite(this.session.omenTier);
        } else if (next === 'FAKEOUT_PAUSE') {
          MK.Audio.playCrack(4);
        } else if (next === 'TEN_FINALE_PRE') {
          MK.Audio.playTenFinalePre();
        } else if (next === 'CINEMATIC' && this.activeResult) {
          MK.Audio.playCharacterCinematic(this.activeResult.characterId);
        }
      }
      this.emitState();
    }

    spawnShards(cx, cy, count, colorA, colorB, speedScale) {
      const sp = speedScale || 1;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const v = (120 + Math.random() * 290) * sp;
        this.shards.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 70 * sp,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 12,
          size: 10 + Math.random() * 20,
          life: 0,
          maxLife: 0.6 + Math.random() * 0.65,
          variant: i % 3,
          color: i % 2 === 0 ? colorA : colorB,
        });
      }
    }

    spawnRipple(x, y, color) {
      this.ripples.push({ x, y, life: 0, maxLife: 0.72, color: color || '#ffd875' });
      if (this.ripples.length > 10) this.ripples.shift();
    }

    /** Normalized pointer events (x,y in 0..1 across canvas viewport). */
    onPointerDown(nx, ny, vw, vh) {
      if (!this.silent) MK.Audio.unlock();
      this.pointerDown = true;
      this.pointerStart = { x: nx, y: ny };
      this.pointerCurr = { x: nx, y: ny };
      this.parallax.tx = (nx - 0.5) * 2;
      this.parallax.ty = (ny - 0.5) * 2;

      if (this.phase === 'BELLOWS') {
        if (!this.tellTriggered && this.session) {
          this.tellTriggered = true;
          if (!this.silent) MK.Audio.playOmenTell(this.session.omenTier);
        }
        this.spawnRipple(nx * vw, ny * vh, this.getOmenColor(0.65));
      } else if (this.phase === 'CRACK') {
        this.spawnRipple(nx * vw, ny * vh, this.getOmenColor(0.8));
        this.crackProgress = Math.max(this.crackProgress, 0.22);
      } else if (this.phase === 'TEN_SHELF') {
        if (this.tenSlotState === 'READY') {
          this.triggerCurrentTenSlot(vw, vh);
        }
      } else if (this.phase === 'TEN_FINALE_PRE' && this.phaseTime > 0.65) {
        this.triggerTenFinale(vw, vh);
      } else if (this.phase === 'REVEAL' && this.phaseTime > 0.35) {
        this.enterPhase('RESULT');
      } else if (this.phase === 'RESULT') {
        const ch = this.activeResult ? MK.ROSTER_BY_ID[this.activeResult.characterId] : null;
        this.spawnRipple(nx * vw, ny * vh, ch ? ch.palette.accent : '#ffd875');
        if (!this.silent && ch) MK.Audio.playUiTap(ch.rarity === 5 ? 880 : ch.rarity === 4 ? 660 : 520);
      }
    }

    onPointerMove(nx, ny, vw, vh) {
      this.parallax.tx = (nx - 0.5) * 2;
      this.parallax.ty = (ny - 0.5) * 2;
      if (!this.pointerDown) return;

      const dx = nx - this.pointerCurr.x;
      const dy = ny - this.pointerCurr.y;
      const dist = Math.hypot(dx, dy);
      this.pointerCurr = { x: nx, y: ny };

      if (this.phase === 'BELLOWS') {
        const dragDown = Math.max(0, (ny - this.pointerStart.y) * 2.9);
        const anyMotion = Math.hypot(nx - this.pointerStart.x, ny - this.pointerStart.y) * 2.2;
        this.pullProgress = clamp01(Math.max(this.pullProgress, dragDown, anyMotion * 0.85));
        if (!this.silent) MK.Audio.updateBellows(this.pullProgress, true);
        if (this.pullProgress >= 0.96) {
          this.completeBellows();
        }
      } else if (this.phase === 'CRACK') {
        this.crackProgress = clamp01(this.crackProgress + dist * 2.8);
        if (this.crackProgress >= 0.62) {
          this.triggerOneCrack(vw, vh);
        }
      } else if (this.phase === 'TEN_SHELF' && this.tenSlotState === 'READY') {
        this.tenSwipeAcc += dist;
        if (this.tenSwipeAcc > 0.14) {
          this.tenSwipeAcc = 0;
          this.triggerCurrentTenSlot(vw, vh);
        }
      } else if (this.phase === 'TEN_FINALE_PRE' && this.phaseTime > 0.65 && dist > 0.025) {
        this.triggerTenFinale(vw, vh);
      }
    }

    onPointerUp(nx, ny, vw, vh) {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      if (!this.silent) MK.Audio.stopBellows();

      if (this.phase === 'BELLOWS') {
        if (this.pullProgress >= 0.42 || this.phaseTime > 0.45) {
          this.completeBellows();
        }
      } else if (this.phase === 'CRACK') {
        // Forgiving single-tap crack!
        this.triggerOneCrack(vw, vh);
      }
    }

    /** Keyboard accessibility trigger (Space / Enter / ArrowDown). */
    onKeyConfirm(vw, vh) {
      if (!this.silent) MK.Audio.unlock();
      if (this.phase === 'BELLOWS') {
        if (!this.tellTriggered && this.session) {
          this.tellTriggered = true;
          if (!this.silent) MK.Audio.playOmenTell(this.session.omenTier);
        }
        this.pullProgress = 1;
        this.completeBellows();
      } else if (this.phase === 'CRACK') {
        this.triggerOneCrack(vw, vh);
      } else if (this.phase === 'TEN_SHELF' && this.tenSlotState === 'READY') {
        this.triggerCurrentTenSlot(vw, vh);
      } else if (this.phase === 'TEN_FINALE_PRE' && this.phaseTime > 0.45) {
        this.triggerTenFinale(vw, vh);
      } else if (this.phase === 'REVEAL' && this.phaseTime > 0.25) {
        this.enterPhase('RESULT');
      }
    }

    completeBellows() {
      if (this.phase !== 'BELLOWS') return;
      this.pointerDown = false;
      this.pullProgress = 1;
      if (!this.tellTriggered && this.session) {
        this.tellTriggered = true;
        if (!this.silent) MK.Audio.playOmenTell(this.session.omenTier);
      }
      if (!this.silent) MK.Audio.stopBellows();
      this.shake = 0.35;
      this.flash = 0.22;
      this.flashColor = this.getOmenColor(1);
      this.enterPhase('IGNITE');
    }

    triggerOneCrack(vw, vh) {
      if (this.phase !== 'CRACK' || !this.session) return;
      const res = this.session.results[0];
      this.activeResult = res;
      this.crackProgress = 1;
      this.crackSlash = { angle: -0.35 + (hash(res.crackSeed) - 0.5) * 0.4, life: 0 };

      const visualRarity = res.isFakeout ? 4 : res.rarity;
      const w = vw || 390;
      const h = vh || 844;
      if (!this.silent && !res.isFakeout) MK.Audio.playCrack(res.rarity);
      if (!this.silent && res.isFakeout) MK.Audio.playCrack(4);

      if (visualRarity === 3) {
        this.hitstop = 0.04;
        this.shake = 0.25;
        this.flash = 0.25;
        this.flashColor = '#ffd8a8';
        this.spawnShards(w * 0.5, h * 0.48, 16, '#d4945a', '#6b4228', 0.9);
      } else if (visualRarity === 4) {
        this.hitstop = 0.14;
        this.shake = 0.45;
        this.flash = 0.42;
        this.flashColor = '#99f6e4';
        this.spawnShards(w * 0.5, h * 0.48, 24, '#42d6b4', '#e0fff6', 1.15);
      } else {
        this.hitstop = 0.20;
        this.shake = 0.72;
        this.flash = 0.65;
        this.flashColor = '#ffdf7e';
        this.spawnShards(w * 0.5, h * 0.48, 34, '#ffcf5c', '#fff6d6', 1.45);
      }
      this.revealedCount = 1;
      this.enterPhase('SHATTER');
    }

    triggerCurrentTenSlot(vw, vh) {
      if (!this.session || this.phase !== 'TEN_SHELF') return;
      const res = this.session.results[this.slotIndex];
      if (!res) return;
      this.activeResult = res;
      this.tenSlotState = 'CRACKING';
      this.tenSlotTimer = 0;
      const w = vw || 390;
      const h = vh || 844;
      const visualRarity = res.isFakeout ? 4 : res.rarity;

      if (!this.silent) {
        MK.Audio.playCrack(visualRarity, { fast: res.rarity === 3 });
      }
      if (visualRarity === 3) {
        this.hitstop = 0.025;
        this.shake = 0.14;
        this.flash = 0.18;
        this.flashColor = '#fde2c4';
        this.spawnShards(w * 0.5, h * 0.49, 10, '#d4945a', '#6b4228', 0.75);
      } else if (visualRarity === 4) {
        this.hitstop = 0.16; // Deliberate 4★ hitch!
        this.shake = 0.40;
        this.flash = 0.42;
        this.flashColor = '#99f6e4';
        this.spawnShards(w * 0.5, h * 0.49, 22, '#42d6b4', '#e0fff6', 1.15);
      } else {
        this.hitstop = 0.22;
        this.shake = 0.68;
        this.flash = 0.62;
        this.flashColor = '#ffdf7e';
        this.spawnShards(w * 0.5, h * 0.49, 30, '#ffcf5c', '#fff6d6', 1.4);
      }
      this.revealedCount = Math.max(this.revealedCount, this.slotIndex + 1);
      this.emitState();
    }

    triggerTenFinale(vw, vh) {
      if (!this.session || this.phase !== 'TEN_FINALE_PRE') return;
      const res = this.session.results[9];
      this.activeResult = res;
      this.revealedCount = 10;
      const w = vw || 390;
      const h = vh || 844;
      if (res.isFakeout) {
        this.enterPhase('FAKEOUT_PAUSE');
        this.spawnShards(w * 0.5, h * 0.48, 26, '#42d6b4', '#e0fff6', 1.25);
        return;
      }
      if (!this.silent) MK.Audio.playCrack(5);
      this.hitstop = 0.22;
      this.shake = 0.8;
      this.flash = 0.75;
      this.flashColor = '#ffe494';
      this.spawnShards(w * 0.5, h * 0.48, 40, '#ffd166', '#fff8dc', 1.6);
      this.enterPhase('CINEMATIC');
    }

    getOmenColor(alpha) {
      const tier = this.session ? this.session.omenTier : 3;
      if (tier === 5) return `rgba(255,216,117,${alpha})`;
      if (tier === 4) return `rgba(92,240,208,${alpha})`;
      return `rgba(235,148,68,${alpha})`;
    }

    /** Advance simulation by dt seconds (clamped <= 0.05s for background-tab safety). */
    step(rawDt, vw, vh) {
      const clamped = Math.max(0, Math.min(0.05, rawDt));
      this.worldTime += clamped;

      // Smooth parallax decay
      this.parallax.x += (this.parallax.tx - this.parallax.x) * Math.min(1, clamped * 6);
      this.parallax.y += (this.parallax.ty - this.parallax.y) * Math.min(1, clamped * 6);

      // Update FX even during tiny hitstop decay
      this.shake = Math.max(0, this.shake - clamped * 2.4);
      this.flash = Math.max(0, this.flash - clamped * 1.9);

      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - clamped);
        return;
      }

      const dt = clamped * (this.phase === 'IDLE' || this.phase === 'RESULT' ? 1 : this.speed);
      this.phaseTime += dt;

      // Update ambient embers (5★ omen subtle gravity-pause float straight up during first 1s!)
      const gravityFloat =
        this.phase === 'BELLOWS' &&
        this.session &&
        this.session.omenTier === 5 &&
        this.phaseTime < 1.35;

      for (const e of this.embers) {
        if (this.phase === 'FAKEOUT_PAUSE' && this.phaseTime > 0.68 && this.phaseTime < 0.88) {
          continue; // dead freeze!
        }
        e.y -= e.vy * dt * (gravityFloat && e.kind === 'special' ? 1.8 : 1);
        e.x += (gravityFloat && e.kind === 'special' ? 0 : e.vx + Math.sin(this.worldTime + e.phase) * 0.008) * dt;
        if (e.y < -0.05) {
          e.y = 1.05;
          e.x = (e.x + 0.37) % 1;
        }
        if (e.x < -0.05) e.x = 1.05;
        if (e.x > 1.05) e.x = -0.05;
      }

      // Update shards
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const p = this.shards[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.rot += p.vr * dt;
        if (p.life >= p.maxLife) this.shards.splice(i, 1);
      }

      // Update ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.life += clamped;
        if (r.life >= r.maxLife) this.ripples.splice(i, 1);
      }

      if (this.crackSlash) this.crackSlash.life += dt;

      // Phase transitions
      if (this.phase === 'IGNITE' && this.phaseTime >= 0.65) {
        if (this.session && this.session.isTen) {
          this.enterPhase('TEN_SHELF');
        } else {
          this.enterPhase('CRACK');
        }
      } else if (this.phase === 'SHATTER' && this.session) {
        const res = this.session.results[0];
        const dur = res.isFakeout ? 0.36 : res.rarity === 5 ? 0.60 : res.rarity === 4 ? 0.46 : 0.32;
        if (this.phaseTime >= dur) {
          if (res.isFakeout) this.enterPhase('FAKEOUT_PAUSE');
          else if (res.rarity === 5) this.enterPhase('CINEMATIC');
          else this.enterPhase('REVEAL');
        }
      } else if (this.phase === 'FAKEOUT_PAUSE') {
        const prev = this.phaseTime - dt;
        if (prev < 0.88 && this.phaseTime >= 0.88) {
          // BOOM — CELADON CRACKS OPEN INTO 5★ GOLD!
          if (!this.silent) MK.Audio.playFakeoutFlip();
          this.shake = 0.92;
          this.flash = 0.86;
          this.flashColor = '#ffe484';
          this.spawnShards((vw || 390) * 0.5, (vh || 844) * 0.48, 38, '#ffd166', '#42d6b4', 1.6);
        }
        if (this.phaseTime >= 1.65) {
          this.enterPhase('CINEMATIC');
        }
      } else if (this.phase === 'REVEAL') {
        const hold = this.activeResult && this.activeResult.rarity === 4 ? 2.2 : 1.45;
        if (this.phaseTime >= hold) {
          this.enterPhase('RESULT');
        }
      } else if (this.phase === 'CINEMATIC' && this.activeResult) {
        const ch = MK.ROSTER_BY_ID[this.activeResult.characterId];
        const dur = (ch && ch.cinematicDuration) || 9.1;
        if (this.phaseTime >= dur) {
          if (this.soloReplayCharId && !this.session) {
            this.soloReplayCharId = null;
            this.enterPhase('IDLE');
            if (this.cb.onSoloComplete) this.cb.onSoloComplete(ch.id);
          } else if (this.session && this.session.isTen && this.slotIndex < 9) {
            this.slotIndex += 1;
            this.tenSlotState = 'READY';
            this.activeResult = this.session.results[this.slotIndex];
            if (this.slotIndex === 9 && this.activeResult.rarity === 5) {
              this.enterPhase('TEN_FINALE_PRE');
            } else {
              this.enterPhase('TEN_SHELF');
            }
          } else {
            this.enterPhase('RESULT');
          }
        }
      } else if (this.phase === 'TEN_SHELF' && this.tenSlotState === 'CRACKING' && this.session) {
        this.tenSlotTimer += dt;
        const res = this.session.results[this.slotIndex];
        const dur = res.rarity === 3 ? 0.42 : res.rarity === 4 ? 1.15 : 0.48;
        if (this.tenSlotTimer >= dur) {
          if (res.rarity === 5) {
            if (res.isFakeout) this.enterPhase('FAKEOUT_PAUSE');
            else this.enterPhase('CINEMATIC');
          } else if (this.slotIndex >= 9) {
            this.enterPhase('RESULT');
          } else {
            this.slotIndex += 1;
            this.tenSlotState = 'READY';
            this.tenSlotTimer = 0;
            this.activeResult = this.session.results[this.slotIndex];
            if (this.slotIndex === 9 && this.activeResult.rarity === 5) {
              this.enterPhase('TEN_FINALE_PRE');
            } else {
              this.emitState();
            }
          }
        }
      }
    }

    // ==================== RENDERING ====================
    render(ctx, w, h) {
      const s = Math.min(w / 390, h / 844);
      const safeScale = Math.max(0.75, Math.min(1.45, s));

      ctx.save();
      if (this.shake > 0.01) {
        const mag = this.shake * 11 * safeScale;
        ctx.translate(
          Math.sin(this.worldTime * 75) * mag,
          Math.cos(this.worldTime * 68) * mag * 0.75
        );
      }

      if (this.phase === 'CINEMATIC' && this.activeResult) {
        MK.Cinematics.render(ctx, w, h, safeScale, this.activeResult.characterId, this.phaseTime);
      } else {
        this.renderCourtyardBg(ctx, w, h, safeScale);

        if (this.phase === 'IDLE' || this.phase === 'BELLOWS' || this.phase === 'IGNITE') {
          this.renderKilnStage(ctx, w, h, safeScale);
        } else if (this.phase === 'CRACK' || this.phase === 'SHATTER') {
          this.renderVesselCrackStage(ctx, w, h, safeScale);
        } else if (this.phase === 'FAKEOUT_PAUSE') {
          this.renderFakeoutStage(ctx, w, h, safeScale);
        } else if (this.phase === 'REVEAL') {
          this.renderRevealStage(ctx, w, h, safeScale);
        } else if (this.phase === 'TEN_SHELF') {
          this.renderTenShelfStage(ctx, w, h, safeScale);
        } else if (this.phase === 'TEN_FINALE_PRE') {
          this.renderTenFinalePreStage(ctx, w, h, safeScale);
        } else if (this.phase === 'RESULT') {
          this.renderResultAmbient(ctx, w, h, safeScale);
        }
      }

      // Draw ceramic shards
      this.renderShards(ctx);
      // Draw touch ripples
      this.renderRipples(ctx, safeScale);
      // Ghost cursor for demo mode
      if (this.ghost.active && this.ghost.alpha > 0.02) {
        this.renderGhostCursor(ctx, w, h, safeScale);
      }

      // Screen flash overlay
      if (this.flash > 0.01) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.92, this.flash);
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      ctx.restore();
    }

    renderCourtyardBg(ctx, w, h, s) {
      const dimFinale = this.phase === 'TEN_FINALE_PRE' ? easeOutCubic(clamp01(this.phaseTime / 0.85)) : 0;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, dimFinale > 0.5 ? '#04060d' : '#090e1c');
      g.addColorStop(0.54, dimFinale > 0.5 ? '#080a16' : '#14192a');
      g.addColorStop(1, '#1f1614');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Hanji paper texture overlay (subtle organic depth)
      const spr = MK.Sprites.ensure();
      ctx.save();
      ctx.globalAlpha = 0.16;
      const pat = ctx.createPattern(spr.grain, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();

      // Moon (descends directly behind vessel #10 during TEN_FINALE_PRE!)
      const omen = this.session ? this.session.omenTier : 3;
      const moonX = w * 0.5 + this.parallax.x * -10 * s;
      const baseMoonY = h * 0.21 + this.parallax.y * -6 * s;
      const moonY = lerp(baseMoonY, h * 0.45, dimFinale);
      const moonR = (52 + dimFinale * 44) * s;

      // Subtle 1-second 5★ omen moon halo ring!
      const is5Tell =
        this.phase === 'BELLOWS' &&
        this.session &&
        this.session.omenTier === 5 &&
        this.phaseTime > 0.15 &&
        this.phaseTime < 1.35;
      if (is5Tell) {
        const pulse = Math.sin(clamp01((this.phaseTime - 0.15) / 1.1) * Math.PI);
        ctx.save();
        ctx.strokeStyle = `rgba(255,218,128,${0.34 * pulse})`;
        ctx.lineWidth = 2.4 * s;
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonR + (16 + pulse * 18) * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Micro star glint on moon rim for hidden 10th-slot 5★!
      if (
        this.phase === 'BELLOWS' &&
        this.session &&
        this.session.microMoonGlint &&
        this.phaseTime > 0.45 &&
        this.phaseTime < 0.92
      ) {
        const mp = Math.sin(clamp01((this.phaseTime - 0.45) / 0.47) * Math.PI);
        const gx = moonX + moonR * 0.72;
        const gy = moonY - moonR * 0.68;
        ctx.save();
        ctx.strokeStyle = `rgba(255,245,200,${0.7 * mp})`;
        ctx.lineWidth = 1.5 * s;
        const gl = 10 * s * mp;
        ctx.beginPath();
        ctx.moveTo(gx - gl, gy);
        ctx.lineTo(gx + gl, gy);
        ctx.moveTo(gx, gy - gl);
        ctx.lineTo(gx, gy + gl);
        ctx.stroke();
        ctx.restore();
      }

      // Moon glow
      MK.Sprites.drawGlow(
        ctx,
        dimFinale > 0.2 ? 'gold' : omen === 5 && this.phase !== 'IDLE' ? 'gold' : omen === 4 && this.phase !== 'IDLE' ? 'jade' : 'amber',
        moonX,
        moonY,
        moonR * (dimFinale > 0.2 ? 3.2 : 2.3),
        dimFinale > 0.2 ? 0.46 : 0.22
      );
      const mg = ctx.createRadialGradient(moonX - moonR * 0.2, moonY - moonR * 0.2, moonR * 0.1, moonX, moonY, moonR);
      mg.addColorStop(0, '#fff9eb');
      mg.addColorStop(0.75, '#e8dcc4');
      mg.addColorStop(1, '#c4b08e');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
      ctx.fill();

      // Courtyard distant dark mountain ridge & eaves silhouette
      if (dimFinale < 0.95) {
        ctx.save();
        ctx.globalAlpha = 1 - dimFinale * 0.78;
        ctx.fillStyle = '#0d121f';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.52);
        ctx.quadraticCurveTo(w * 0.24, h * 0.42, w * 0.5, h * 0.47);
        ctx.quadraticCurveTo(w * 0.78, h * 0.52, w, h * 0.41);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Ambient embers
      for (const e of this.embers) {
        const ex = e.x * w;
        const ey = e.y * h;
        const alpha = (0.25 + 0.45 * Math.sin(this.worldTime * 2 + e.phase) * 0.5) * (1 - dimFinale * 0.4);
        let color = '#f59e42';
        if (this.session && this.phase !== 'IDLE') {
          if (this.session.omenTier === 4 && e.kind === 'special' && (this.phase === 'BELLOWS' || this.phase === 'IGNITE')) {
            color = '#6cf0d0'; // subtle 1s celadon spark!
          } else if (this.session.omenTier === 5 && e.kind === 'special' && (this.phase === 'BELLOWS' || this.phase === 'IGNITE')) {
            color = '#ffd875'; // subtle 1s gold spark floating straight up!
          }
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0.08, alpha);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(ex, ey, e.size * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    renderKilnStage(ctx, w, h, s) {
      const cx = w * 0.5 + this.parallax.x * 6 * s;
      const cy = h * 0.54 + this.parallax.y * 5 * s;
      const isBellows = this.phase === 'BELLOWS';
      const isIgnite = this.phase === 'IGNITE';
      const igniteP = isIgnite ? easeOutCubic(clamp01(this.phaseTime / 0.65)) : 0;
      const heat = isBellows ? 0.25 + this.pullProgress * 0.75 : isIgnite ? 1 : 0.16 + Math.sin(this.worldTime * 2.2) * 0.04;
      const omen = this.session ? this.session.omenTier : 3;

      // Ground warm bounce glow
      MK.Sprites.drawGlow(ctx, omen === 4 && this.phase !== 'IDLE' ? 'jade' : omen === 5 && this.phase !== 'IDLE' ? 'gold' : 'amber', cx, cy + 125 * s, 210 * s, 0.24 + heat * 0.28);

      // Curved solid Hanok tiled kiln roof canopy
      ctx.save();
      ctx.translate(cx, cy - 110 * s);
      // Dark roof shadow underside
      ctx.fillStyle = '#0c101a';
      ctx.beginPath();
      ctx.moveTo(-176 * s, 18 * s);
      ctx.quadraticCurveTo(-84 * s, -48 * s, 0, -56 * s);
      ctx.quadraticCurveTo(84 * s, -48 * s, 176 * s, 18 * s);
      ctx.quadraticCurveTo(0, -10 * s, -176 * s, 18 * s);
      ctx.closePath();
      ctx.fill();
      // Main curved clay-tile roof shell
      const roofG = ctx.createLinearGradient(0, -58 * s, 0, 18 * s);
      roofG.addColorStop(0, '#2c3547');
      roofG.addColorStop(0.55, '#19202e');
      roofG.addColorStop(1, '#0d111a');
      ctx.fillStyle = roofG;
      ctx.beginPath();
      ctx.moveTo(-184 * s, 12 * s);
      ctx.quadraticCurveTo(-92 * s, -42 * s, 0, -64 * s);
      ctx.quadraticCurveTo(92 * s, -42 * s, 184 * s, 12 * s);
      ctx.quadraticCurveTo(92 * s, -8 * s, 0, -16 * s);
      ctx.quadraticCurveTo(-92 * s, -8 * s, -184 * s, 12 * s);
      ctx.closePath();
      ctx.fill();
      // Subtle moonlit ridge line & tile ribs
      ctx.strokeStyle = 'rgba(235,222,190,0.28)';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(-184 * s, 12 * s);
      ctx.quadraticCurveTo(-92 * s, -42 * s, 0, -64 * s);
      ctx.quadraticCurveTo(92 * s, -42 * s, 184 * s, 12 * s);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,244,218,0.08)';
      ctx.lineWidth = 1.4 * s;
      for (let ti = -5; ti <= 5; ti++) {
        ctx.beginPath();
        ctx.moveTo(ti * 14 * s, -52 * s + Math.abs(ti) * 4 * s);
        ctx.lineTo(ti * 32 * s, 4 * s - Math.abs(ti) * 1.4 * s);
        ctx.stroke();
      }
      // Roof finials
      ctx.fillStyle = '#8a6f44';
      ctx.beginPath();
      ctx.arc(0, -65 * s, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();

      // Swaying paper talisman tags under eaves
      for (const tx of [-132, 132]) {
        const sway = Math.sin(this.worldTime * 1.9 + tx) * (0.08 + heat * 0.09);
        ctx.save();
        ctx.translate(tx * s, 4 * s);
        ctx.rotate(sway);
        ctx.fillStyle = '#d9ccb4';
        ctx.fillRect(-5 * s, 0, 10 * s, 32 * s);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(-2 * s, 6 * s, 4 * s, 18 * s);
        ctx.restore();
      }
      ctx.restore();

      // Rounded clay brick kiln dome (달가마)
      const kg = ctx.createRadialGradient(cx - 28 * s, cy - 28 * s, 16 * s, cx, cy + 18 * s, 165 * s);
      kg.addColorStop(0, '#473630');
      kg.addColorStop(0.65, '#2b211f');
      kg.addColorStop(1, '#140f0f');
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.moveTo(cx - 134 * s, cy + 112 * s);
      ctx.bezierCurveTo(cx - 132 * s, cy - 60 * s, cx - 80 * s, cy - 114 * s, cx, cy - 114 * s);
      ctx.bezierCurveTo(cx + 80 * s, cy - 114 * s, cx + 132 * s, cy - 60 * s, cx + 134 * s, cy + 112 * s);
      ctx.closePath();
      ctx.fill();

      // Masonry arch seams
      ctx.strokeStyle = 'rgba(255,220,180,0.08)';
      ctx.lineWidth = 1.6 * s;
      for (let ry = -62; ry <= 86; ry += 32) {
        ctx.beginPath();
        ctx.moveTo(cx - 110 * s, cy + ry * s);
        ctx.quadraticCurveTo(cx, cy + (ry - 8) * s, cx + 110 * s, cy + ry * s);
        ctx.stroke();
      }

      // Stone hearth base plinth
      ctx.fillStyle = '#1d191b';
      ctx.beginPath();
      ctx.roundRect(cx - 154 * s, cy + 104 * s, 308 * s, 30 * s, 8 * s);
      ctx.fill();

      // Kiln peephole arch (화구) + glowing fire chamber!
      const doorW = 92 * s;
      const doorH = 112 * s;
      const fireColorInner = omen === 5 && isIgnite ? '#fff9db' : '#ffedb0';
      const fireGlowName =
        isIgnite || (isBellows && this.tellTriggered)
          ? omen === 5
            ? 'gold'
            : omen === 4
            ? 'jade'
            : 'amber'
          : 'amber';

      // Inner fire void
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - doorW * 0.5, cy + 104 * s);
      ctx.lineTo(cx - doorW * 0.5, cy + 104 * s - doorH * 0.55);
      ctx.arc(cx, cy + 104 * s - doorH * 0.55, doorW * 0.5, Math.PI, Math.PI * 2);
      ctx.lineTo(cx + doorW * 0.5, cy + 104 * s);
      ctx.closePath();
      ctx.clip();

      const fg = ctx.createRadialGradient(cx, cy + 72 * s, 4, cx, cy + 52 * s, doorW * (0.8 + igniteP * 0.5));
      fg.addColorStop(0, fireColorInner);
      fg.addColorStop(0.55, omen === 4 && (isIgnite || (isBellows && this.pullProgress > 0.35)) ? '#34d399' : '#ee7d2b');
      fg.addColorStop(1, '#3b1008');
      ctx.fillStyle = fg;
      ctx.fillRect(cx - doorW * 0.6, cy - 20 * s, doorW * 1.2, doorH * 1.4);

      // Subtle rising flames
      for (let i = 0; i < 6; i++) {
        const fx = cx + ((i - 2.5) * 14 + Math.sin(this.worldTime * 8 + i) * 6) * s;
        const fh = (34 + heat * 48 + Math.sin(this.worldTime * 11 + i * 2) * 12) * s;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,196,0.55)' : 'rgba(255,148,52,0.5)';
        ctx.beginPath();
        ctx.ellipse(fx, cy + 102 * s - fh * 0.35, 11 * s, fh * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Sliding bronze lattice kiln gate (opens during IGNITE!)
      const gateShift = igniteP * 54 * s;
      // Subtle 1s tell: faint jade shimmer only for observant players (much brighter during IGNITE!)
      const rimJade =
        omen === 4 &&
        ((isBellows && this.phaseTime > 0.15 && this.phaseTime < 1.2) || isIgnite);
      ctx.strokeStyle = rimJade
        ? isIgnite
          ? 'rgba(110,245,212,0.82)'
          : 'rgba(110,245,212,0.34)'
        : '#a8844c';
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.moveTo(cx - doorW * 0.5, cy + 104 * s);
      ctx.lineTo(cx - doorW * 0.5, cy + 104 * s - doorH * 0.55);
      ctx.arc(cx, cy + 104 * s - doorH * 0.55, doorW * 0.5, Math.PI, Math.PI * 2);
      ctx.lineTo(cx + doorW * 0.5, cy + 104 * s);
      ctx.stroke();

      if (igniteP < 0.98) {
        ctx.fillStyle = 'rgba(26,20,20,0.68)';
        ctx.fillRect(cx - doorW * 0.45 - gateShift, cy + 28 * s, doorW * 0.44, 74 * s);
        ctx.fillRect(cx + 2 * s + gateShift, cy + 28 * s, doorW * 0.44, 74 * s);
      }

      // Emitting heat glow
      MK.Sprites.drawGlow(ctx, fireGlowName, cx, cy + 56 * s, (96 + heat * 105 + igniteP * 140) * s, 0.32 + heat * 0.38 + igniteP * 0.45);

      // Tactile hanging bronze BELLOWS lever (shown during BELLOWS phase!)
      if (isBellows) {
        const leverBaseX = cx;
        const leverBaseY = cy + 146 * s;
        const pullPx = this.pullProgress * 92 * s;
        const pulse = 0.65 + 0.35 * Math.sin(this.worldTime * 4.5);

        // Guide rail & downward gesture chevron
        ctx.save();
        ctx.strokeStyle = `rgba(255,222,158,${0.25 + 0.2 * pulse})`;
        ctx.lineWidth = 2 * s;
        ctx.setLineDash([4 * s, 6 * s]);
        ctx.beginPath();
        ctx.moveTo(leverBaseX, leverBaseY);
        ctx.lineTo(leverBaseX, leverBaseY + 102 * s);
        ctx.stroke();
        ctx.setLineDash([]);

        // Braided pull cord
        ctx.strokeStyle = '#c49b5c';
        ctx.lineWidth = 4 * s;
        ctx.beginPath();
        ctx.moveTo(leverBaseX, cy + 108 * s);
        ctx.lineTo(leverBaseX, leverBaseY + pullPx);
        ctx.stroke();

        // Luminous bronze pull ring handle
        const hy = leverBaseY + pullPx;
        MK.Sprites.drawGlow(ctx, omen === 5 && this.tellTriggered ? 'gold' : omen === 4 && this.tellTriggered ? 'jade' : 'amber', leverBaseX, hy, 42 * s, 0.4 + this.pullProgress * 0.45);
        ctx.fillStyle = '#2b2019';
        ctx.strokeStyle = '#e5be6d';
        ctx.lineWidth = 4 * s;
        ctx.beginPath();
        ctx.arc(leverBaseX, hy, 22 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Down arrow glyph inside ring
        ctx.strokeStyle = '#fff0c8';
        ctx.lineWidth = 2.4 * s;
        ctx.beginPath();
        ctx.moveTo(leverBaseX - 6 * s, hy - 2 * s);
        ctx.lineTo(leverBaseX, hy + 5 * s);
        ctx.lineTo(leverBaseX + 6 * s, hy - 2 * s);
        ctx.stroke();

        // Prompt label below handle
        if (this.pullProgress < 0.85) {
          ctx.fillStyle = `rgba(255,244,218,${0.86 * pulse})`;
          ctx.font = `600 ${Math.round(13.5 * s)}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('풀무 고리를 아래로 당기세요', leverBaseX, leverBaseY + 132 * s);
        }
        ctx.restore();
      }
    }

    drawVessel(ctx, x, y, r, visualRarity, crackP, seed, t) {
      ctx.save();
      ctx.translate(x, y);

      // Rotating potter's wheel plinth
      ctx.fillStyle = '#1b1615';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.96, r * 1.18, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = visualRarity === 5 ? '#e5be6d' : visualRarity === 4 ? '#42d6b4' : '#8c6239';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Glaze halo aura (mid-stage unmistakable rarity tell!)
      const glowName = visualRarity === 5 ? 'gold' : visualRarity === 4 ? 'jade' : 'amber';
      MK.Sprites.drawGlow(ctx, glowName, 0, 0, r * (1.85 + crackP * 0.9), visualRarity === 5 ? 0.62 : visualRarity === 4 ? 0.48 : 0.26);

      // Vessel silhouette (authentic Korean Dalhangari moon-jar!)
      const vg = ctx.createRadialGradient(-r * 0.3, -r * 0.34, r * 0.08, 0, 0, r * 1.2);
      if (visualRarity === 5) {
        vg.addColorStop(0, '#fff9e6');
        vg.addColorStop(0.45, '#f2c155');
        vg.addColorStop(0.85, '#8c4b14');
        vg.addColorStop(1, '#261408');
      } else if (visualRarity === 4) {
        vg.addColorStop(0, '#dcfff4');
        vg.addColorStop(0.48, '#2eb89c');
        vg.addColorStop(0.88, '#134e4a');
        vg.addColorStop(1, '#082022');
      } else {
        vg.addColorStop(0, '#f5e4d2');
        vg.addColorStop(0.55, '#b5784d');
        vg.addColorStop(1, '#3d2417');
      }
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, -r * 0.86);
      ctx.lineTo(r * 0.36, -r * 0.86);
      ctx.bezierCurveTo(r * 0.98, -r * 0.66, r * 1.06, r * 0.26, r * 0.56, r * 0.86);
      ctx.lineTo(-r * 0.56, r * 0.86);
      ctx.bezierCurveTo(-r * 1.06, r * 0.26, -r * 0.98, -r * 0.66, -r * 0.36, -r * 0.86);
      ctx.closePath();
      ctx.fill();

      // Jar rim collar
      ctx.strokeStyle = visualRarity === 5 ? '#fff2bd' : visualRarity === 4 ? '#a7f3d0' : '#f2d9bf';
      ctx.lineWidth = Math.max(2, r * 0.05);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.85, r * 0.36, r * 0.09, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Mid-stage animated aura arcs (4★ celadon lightning / 5★ gold kintsugi rings!)
      if (visualRarity >= 4) {
        ctx.save();
        ctx.strokeStyle = visualRarity === 5 ? 'rgba(255,224,130,0.8)' : 'rgba(130,255,226,0.72)';
        ctx.lineWidth = Math.max(1.5, r * 0.032);
        const arcCount = visualRarity === 5 ? 3 : 2;
        for (let i = 0; i < arcCount; i++) {
          ctx.beginPath();
          const a = t * (visualRarity === 5 ? 2.4 : 1.7) + i * 2.1;
          ctx.ellipse(0, 0, r * (1.18 + i * 0.14), r * (0.36 + i * 0.06), i * 0.45 - 0.3, a, a + 2.2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Bingnyeol (빙렬) glaze fracture lines glowing brighter as crackP rises!
      const lineCount = visualRarity === 5 ? 7 : visualRarity === 4 ? 5 : 3;
      const lineColor = visualRarity === 5 ? '#fff3be' : visualRarity === 4 ? '#b8ffec' : '#ffd8a8';
      ctx.strokeStyle = lineColor;
      ctx.lineCap = 'round';
      for (let i = 0; i < lineCount; i++) {
        ctx.lineWidth = (1.5 + crackP * 2.8) * (r / 70);
        ctx.globalAlpha = 0.25 + crackP * 0.72 + (visualRarity === 5 ? 0.28 : 0.08);
        ctx.beginPath();
        let px = (hash(seed + i * 11) - 0.5) * r * 0.6;
        let py = -r * 0.62 + hash(seed + i * 7) * r * 0.5;
        ctx.moveTo(px, py);
        for (let k = 1; k <= 4; k++) {
          px += (hash(seed + i * 19 + k * 3) - 0.5) * r * 0.42;
          py += r * 0.24 * (0.7 + hash(seed + i * 13 + k) * 0.5);
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    renderVesselCrackStage(ctx, w, h, s) {
      if (!this.session) return;
      const res = this.session.results[0];
      const visualRarity = res.isFakeout ? 4 : res.rarity;
      const cx = w * 0.5 + this.parallax.x * 8 * s;
      const cy = h * 0.49 + this.parallax.y * 6 * s;

      if (this.phase === 'CRACK') {
        const pulse = Math.sin(this.worldTime * 4) * 0.5 + 0.5;
        const r = 82 * s * (1 + pulse * 0.015);
        this.drawVessel(ctx, cx, cy, r, visualRarity, this.crackProgress, res.crackSeed, this.worldTime);

        // Luminous diagonal crack-line prompt
        ctx.save();
        ctx.strokeStyle = visualRarity === 5 ? `rgba(255,232,148,${0.55 + pulse * 0.35})` : visualRarity === 4 ? `rgba(140,255,226,${0.55 + pulse * 0.35})` : `rgba(255,212,160,${0.48 + pulse * 0.3})`;
        ctx.lineWidth = 2.6 * s;
        ctx.setLineDash([7 * s, 6 * s]);
        ctx.beginPath();
        ctx.moveTo(cx - 102 * s, cy + 44 * s);
        ctx.lineTo(cx + 102 * s, cy - 48 * s);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(255,248,232,0.92)';
        ctx.font = `600 ${Math.round(14 * s)}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('유약의 금을 긋거나 두드리세요', cx, cy + 132 * s);
        ctx.restore();
      } else {
        // SHATTER expanding slash & ring
        const p = clamp01(this.phaseTime / 0.42);
        const col = visualRarity === 5 ? '#ffe082' : visualRarity === 4 ? '#6ef5d8' : '#ffd2a0';
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = 1 - p;
        ctx.lineWidth = (18 * (1 - p) + 2) * s;
        ctx.beginPath();
        ctx.arc(cx, cy, (40 + easeOutCubic(p) * 240) * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    /** 4★ -> 5★ FAKEOUT twist animation! */
    renderFakeoutStage(ctx, w, h, s) {
      if (!this.activeResult) return;
      const ch = MK.ROSTER_BY_ID[this.activeResult.characterId];
      const cx = w * 0.5;
      const cy = h * 0.47;
      const t = this.phaseTime;

      if (t < 0.88) {
        // Convincing 4★ jade aura + 4 silver-jade stars + silhouette!
        const freeze = t > 0.68 ? 1 : 0;
        MK.Sprites.drawGlow(ctx, 'jade', cx, cy, 170 * s, freeze ? 0.25 : 0.58);
        MK.Characters.drawCharacter(ctx, ch.id, cx, cy, {
          scale: 1.05 * s,
          t: freeze ? 0.68 : t,
          silhouette: true,
          silhouetteColor: '#0c3b36',
          alpha: 0.9,
        });
        ctx.save();
        ctx.fillStyle = '#99f6e4';
        ctx.font = `700 ${Math.round(22 * s)}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('★ ★ ★ ★', cx, cy + 162 * s);
        ctx.restore();
      } else {
        // GOLDEN KINTSUGI SLASH RIPPING STRAIGHT THROUGH!
        const p = clamp01((t - 0.88) / 0.72);
        MK.Sprites.drawGlow(ctx, 'gold', cx, cy, (150 + p * 230) * s, 0.88);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.42);
        const len = Math.max(w, h) * 1.45;
        ctx.fillStyle = 'rgba(255,204,76,0.42)';
        ctx.fillRect(-len * 0.5, (-40 * (1 - p * 0.6)) * s, len, (80 * (1 - p * 0.6)) * s);
        ctx.fillStyle = '#fff8dc';
        ctx.fillRect(-len * 0.5, (-18 * (1 - p * 0.72)) * s, len, (36 * (1 - p * 0.72)) * s);
        // Branching molten gold lightning fissures radiating off the main slash
        ctx.strokeStyle = `rgba(255,222,120,${1 - p * 0.5})`;
        ctx.lineWidth = 2.8 * s;
        for (let b = -3; b <= 3; b++) {
          if (b === 0) continue;
          ctx.beginPath();
          const bx = b * 44 * s;
          ctx.moveTo(bx, 0);
          ctx.lineTo(bx + (b % 2 === 0 ? 18 : -16) * s, (b > 0 ? 1 : -1) * (42 + p * 52) * s);
          ctx.lineTo(bx + (b % 2 === 0 ? 4 : -26) * s, (b > 0 ? 1 : -1) * (76 + p * 82) * s);
          ctx.stroke();
        }
        ctx.restore();

        // Emerging 5★ gold silhouette
        MK.Characters.drawCharacter(ctx, ch.id, cx, cy, {
          scale: lerp(1.05, 1.24, easeOutCubic(p)) * s,
          t,
          silhouette: true,
          silhouetteColor: '#5c3b07',
          alpha: 0.9,
        });
        ctx.save();
        ctx.fillStyle = '#ffd875';
        ctx.font = `700 ${Math.round(24 * s)}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('★ ★ ★ ★ ★', cx, cy + 162 * s);
        ctx.restore();
      }
    }

    renderRevealStage(ctx, w, h, s) {
      if (!this.activeResult) return;
      const ch = MK.ROSTER_BY_ID[this.activeResult.characterId];
      const cx = w * 0.5 + this.parallax.x * 12 * s;
      const cy = h * 0.44 + this.parallax.y * 8 * s;
      const p = easeOutCubic(clamp01(this.phaseTime / 0.52));

      MK.Sprites.drawGlow(ctx, ch.palette.glow, cx, cy - 10 * s, (150 + p * 70) * s, ch.rarity === 4 ? 0.58 : 0.36);

      // Decorative porcelain halo circle
      ctx.save();
      ctx.strokeStyle = ch.rarity === 4 ? 'rgba(92,240,208,0.55)' : 'rgba(232,178,118,0.38)';
      ctx.lineWidth = (ch.rarity === 4 ? 3 : 2) * s;
      ctx.beginPath();
      ctx.arc(cx, cy - 12 * s, (112 + p * 18) * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      MK.Characters.drawCharacter(ctx, ch.id, cx, cy, {
        scale: lerp(0.86, 1.18, p) * s,
        t: this.worldTime,
        alpha: p,
      });

      ctx.save();
      ctx.globalAlpha = p;
      ctx.textAlign = 'center';
      ctx.fillStyle = ch.rarity === 4 ? '#6cf0d0' : '#f5cba0';
      ctx.font = `700 ${Math.round(17 * s)}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
      ctx.fillText(ch.rarity === 4 ? '★ ★ ★ ★' : '★ ★ ★', w * 0.5, h * 0.72);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(36 * s)}px "AppleMyungjo","Nanum Myeongjo","Batang","Georgia",serif`;
      ctx.fillText(ch.name, w * 0.5, h * 0.775);
      ctx.fillStyle = 'rgba(235,240,248,0.82)';
      ctx.font = `500 ${Math.round(13.5 * s)}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`;
      ctx.fillText(ch.title, w * 0.5, h * 0.815);
      ctx.restore();

      MK.Sprites.drawSeal(ctx, ch.seal, w * 0.78, h * 0.62, 42 * s, ch.rarity === 4 ? '#1e7868' : '#7a4b2c', p * 0.9, -0.05);
    }

    /** Curved 10-pull kiln shelf with snappy 3★ pace & crisp 4★ hitch! */
    renderTenShelfStage(ctx, w, h, s) {
      if (!this.session) return;
      const cx = w * 0.5;
      const cy = h * 0.555;

      // Top arc tray showing all 10 slot beads positioned cleanly BELOW the moon!
      const arcR = Math.min(w * 0.42, 168 * s);
      for (let i = 0; i < 10; i++) {
        const res = this.session.results[i];
        const frac = i / 9;
        const bx = cx + lerp(-arcR, arcR, frac);
        const by = h * 0.315 + Math.sin(frac * Math.PI) * -14 * s;
        const done = i < this.revealedCount && !(i === this.slotIndex && this.tenSlotState === 'CRACKING');
        const active = i === this.slotIndex;
        let fill = 'rgba(255,255,255,0.18)';
        if (done) fill = res.rarity === 5 ? '#ffd166' : res.rarity === 4 ? '#42d6b4' : '#c99464';
        else if (active) fill = res.isFakeout ? '#99f6e4' : res.rarity === 5 ? '#ffe89e' : res.rarity === 4 ? '#7ff2d6' : '#f5d4ad';

        ctx.save();
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(bx, by, (active ? 8.5 : done ? 6.5 : 5) * s, 0, Math.PI * 2);
        ctx.fill();
        if (active) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2 * s;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Slot counter label (crisp dark pill below moon)
      ctx.save();
      ctx.fillStyle = 'rgba(8,12,24,0.68)';
      ctx.beginPath();
      ctx.roundRect(cx - 52 * s, h * 0.338, 104 * s, 24 * s, 12 * s);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,201,108,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,246,226,0.95)';
      ctx.font = `600 ${Math.round(12.5 * s)}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`기물 ${this.slotIndex + 1} / 10`, cx, h * 0.338 + 12 * s);
      ctx.restore();

      const curr = this.session.results[this.slotIndex];
      if (!curr) return;
      const ch = MK.ROSTER_BY_ID[curr.characterId];
      const visualRarity = curr.isFakeout ? 4 : curr.rarity;

      if (this.tenSlotState === 'READY') {
        const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 5);
        this.drawVessel(ctx, cx, cy, 72 * s * (1 + pulse * 0.02), visualRarity, 0.22, curr.crackSeed, this.worldTime);
        ctx.save();
        ctx.fillStyle = 'rgba(255,248,232,0.88)';
        ctx.font = `600 ${Math.round(13.5 * s)}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('탭하거나 밀어서 차례로 여세요', cx, cy + 124 * s);
        ctx.restore();
      } else {
        // CRACKING reveal flash (3★ zips past fast; 4★ punches in with dramatic hitch!)
        const dur = curr.rarity === 3 ? 0.42 : curr.rarity === 4 ? 1.15 : 0.48;
        const p = easeOutCubic(clamp01(this.tenSlotTimer / Math.min(0.32, dur)));
        const scaleMult = curr.rarity === 4 ? lerp(0.95, 1.16, easeOutBack(clamp01(this.tenSlotTimer / 0.36))) : lerp(0.82, 0.96, p);

        MK.Sprites.drawGlow(ctx, ch.palette.glow, cx, cy - 10 * s, (curr.rarity === 4 ? 185 : 115) * s, curr.rarity === 4 ? 0.62 : 0.32);
        MK.Characters.drawCharacter(ctx, ch.id, cx, cy - 12 * s, {
          scale: scaleMult * s,
          t: this.worldTime,
          alpha: p,
        });

        ctx.save();
        ctx.textAlign = 'center';
        ctx.globalAlpha = p;
        ctx.fillStyle = curr.rarity === 4 ? '#6cf0d0' : curr.rarity === 5 ? '#ffd875' : '#f2c89b';
        ctx.font = `700 ${Math.round((curr.rarity === 4 ? 18 : 14) * s)}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
        ctx.fillText('★'.repeat(curr.rarity).split('').join(' '), cx, cy + 126 * s);
        ctx.fillStyle = '#fff';
        ctx.font = `700 ${Math.round((curr.rarity === 4 ? 30 : 22) * s)}px "AppleMyungjo","Nanum Myeongjo","Batang",serif`;
        ctx.fillText(ch.name, cx, cy + 158 * s);
        ctx.restore();
      }
    }

    /** Special dedicated finale before opening a 5★ in slot #10! */
    renderTenFinalePreStage(ctx, w, h, s) {
      if (!this.session) return;
      const cx = w * 0.5;
      const cy = h * 0.45;
      const intro = easeOutCubic(clamp01(this.phaseTime / 0.95));
      const res = this.session.results[9];
      const visualRarity = res.isFakeout ? 4 : 5;

      // The 9 already-revealed porcelain orbs bow and circle slowly around vessel #10!
      const orbitR = lerp(180, 128, intro) * s;
      for (let i = 0; i < 9; i++) {
        const prev = this.session.results[i];
        const a = this.worldTime * 0.65 + (i / 9) * Math.PI * 2;
        const ox = cx + Math.cos(a) * orbitR;
        const oy = cy + Math.sin(a) * orbitR * 0.42;
        const col = prev.rarity === 4 ? '#42d6b4' : '#d4945a';
        MK.Sprites.drawGlow(ctx, prev.rarity === 4 ? 'jade' : 'amber', ox, oy, 22 * s, 0.48 * intro);
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = intro;
        ctx.beginPath();
        ctx.arc(ox, oy, 6.5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Levitating 10th vessel with intense eclipse corona!
      const floatY = Math.sin(this.worldTime * 2.4) * 7 * s;
      ctx.save();
      ctx.strokeStyle = visualRarity === 5 ? `rgba(255,216,117,${0.55 * intro})` : `rgba(110,245,212,${0.5 * intro})`;
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, (98 + Math.sin(this.worldTime * 3) * 6) * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      this.drawVessel(ctx, cx, cy + floatY, 82 * s, visualRarity, 0.55 + Math.sin(this.worldTime * 4) * 0.12, res.crackSeed, this.worldTime);

      if (this.phaseTime > 0.55) {
        const pulse = 0.65 + 0.35 * Math.sin(this.worldTime * 4.5);
        ctx.save();
        ctx.fillStyle = `rgba(255,244,200,${pulse})`;
        ctx.font = `700 ${Math.round(14.5 * s)}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('마지막 기물을 두드리세요', cx, cy + 148 * s);
        ctx.restore();
      }
    }

    renderResultAmbient(ctx, w, h, s) {
      if (!this.activeResult) return;
      const ch = MK.ROSTER_BY_ID[this.activeResult.characterId];
      const maxR = this.session ? this.session.maxRarity : ch.rarity;
      const glow = maxR === 5 ? ch.palette.glow : maxR === 4 ? 'jade' : 'amber';
      MK.Sprites.drawGlow(ctx, glow, w * 0.5 + this.parallax.x * 24 * s, h * 0.34 + this.parallax.y * 16 * s, 260 * s, maxR === 5 ? 0.36 : 0.24);
    }

    renderShards(ctx) {
      const spr = MK.Sprites.ensure();
      for (const p of this.shards) {
        const a = 1 - p.life / p.maxLife;
        if (a <= 0) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = a;
        // Tint shard by drawing simple polygon
        ctx.fillStyle = p.color;
        const sz = p.size * 0.5;
        ctx.beginPath();
        if (p.variant === 0) {
          ctx.moveTo(-sz, -sz * 0.5);
          ctx.lineTo(sz * 0.8, -sz);
          ctx.lineTo(sz, sz * 0.4);
          ctx.lineTo(-sz * 0.3, sz);
        } else {
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz, sz * 0.5);
          ctx.lineTo(-sz * 0.7, sz * 0.8);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      void spr;
    }

    renderRipples(ctx, s) {
      for (const r of this.ripples) {
        const p = r.life / r.maxLife;
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.65;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = (3.2 * (1 - p) + 0.8) * s;
        ctx.beginPath();
        ctx.arc(r.x, r.y, (8 + easeOutCubic(p) * 68) * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    renderGhostCursor(ctx, w, h, s) {
      const gx = this.ghost.x * w;
      const gy = this.ghost.y * h;
      ctx.save();
      ctx.globalAlpha = this.ghost.alpha;
      ctx.strokeStyle = '#fff5d6';
      ctx.fillStyle = this.ghost.pressing ? 'rgba(255,224,130,0.45)' : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.arc(gx, gy, (this.ghost.pressing ? 16 : 22) * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  MK.RitualEngine = RitualEngine;
})(window.MK = window.MK || {});
