(function (App) {
  'use strict';

  const DEMO_SEED = 4242;

  const STAGES = [
    {
      id: 'flat',
      title: '1/6 · 밋밋함 (타격감 0%)',
      desc: '21개 요소 전부 OFF — 판정은 맞지만 저항감·리듬·시각 피드백이 전혀 없는 기준선',
      mode: 'single',
      presetA: 'flat',
      enemyCount: 6,
      autoRespawn: false,
      duration: 280,
      type: 'scripted',
    },
    {
      id: 'heavy',
      title: '2/6 · 묵직함 (Heavy)',
      desc: '같은 입력·같은 적 — 긴 히트스톱(6f)·깊은 저음 바디·강한 넉백과 바닥 파임의 무게감',
      mode: 'single',
      presetA: 'heavy',
      enemyCount: 6,
      autoRespawn: false,
      duration: 330,
      type: 'scripted',
    },
    {
      id: 'snappy',
      title: '3/6 · 경쾌함 (Snappy)',
      desc: '같은 입력·같은 적 — 짧은 히트스톱(2f)·맑은 피치 상승·빠른 전진과 잔상의 연타 리듬',
      mode: 'single',
      presetA: 'snappy',
      enemyCount: 6,
      autoRespawn: false,
      duration: 295,
      type: 'scripted',
    },
    {
      id: 'overcooked',
      title: '4/6 · 과함 (Overcooked)',
      desc: '같은 입력·같은 적 — 렉 같은 멈춤(12f), 멀미 셰이크(25px), 화면을 가리는 과잉 이펙트',
      mode: 'single',
      presetA: 'overcooked',
      enemyCount: 6,
      autoRespawn: false,
      duration: 350,
      type: 'scripted',
    },
    {
      id: 'swarm80',
      title: '5/6 · 80마리 난전 & 시인성 우선순위',
      desc: '80마리 동시 교전 — P0 실루엣·전조는 보존하고 P2~P4 숫자·파편·바닥자국을 자동 병합·감쇄',
      mode: 'single',
      presetA: 'heavy',
      enemyCount: 80,
      autoRespawn: true,
      duration: 420,
      type: 'swarm',
    },
    {
      id: 'split_flat_heavy',
      title: '6/6 · 반반 비교 (A: 밋밋함 vs B: 묵직함)',
      desc: '완전히 동일한 입력과 적 배치에 A/B 설정을 동시 적용 — 0%와 100%의 즉각적 차이',
      mode: 'split',
      presetA: 'flat',
      presetB: 'heavy',
      enemyCount: 6,
      autoRespawn: false,
      duration: 290,
      type: 'scripted',
    },
    {
      id: 'split_snappy_heavy',
      title: '보너스 · 반반 비교 (A: 경쾌함 vs B: 묵직함)',
      desc: '오직 수치 차이만으로 갈리는 경쾌한 연타 템포 vs 묵직한 한 방 리듬',
      mode: 'split',
      presetA: 'snappy',
      presetB: 'heavy',
      enemyCount: 6,
      autoRespawn: false,
      duration: 290,
      type: 'scripted',
    },
  ];

  /**
   * Pure deterministic scripted combo input for identical A/B and 4-preset showcases.
   * Uses the exact same button pulses on exact frames across all presets!
   */
  function getScriptedInput(t) {
    const inp = {
      moveX: 0,
      moveY: 0,
      attackPressed: false,
      heavyPressed: false,
      dashPressed: false,
      finisherPressed: false,
    };

    // Walk into melee pack
    if (t >= 2 && t <= 18) inp.moveX = 1;

    // 3-Hit Combo rhythm (works across flat/snappy/heavy/overcooked with natural divergence)
    if (t === 19) inp.attackPressed = true;
    if (t === 33) inp.attackPressed = true;
    if (t === 50) inp.attackPressed = true;
    if (t === 74) inp.attackPressed = true;

    // Dash through the Shield enemy to flank their back, then turn left into them!
    if (t >= 104 && t <= 114) inp.moveX = 1;
    if (t === 110) inp.dashPressed = true;
    if (t >= 124 && t <= 132) inp.moveX = -1;

    // Heavy cleave backstab / guard-break right into the cluster!
    if (t === 131) inp.heavyPressed = true;
    if (t >= 164 && t <= 169) inp.moveX = -1;
    if (t === 168) inp.heavyPressed = true;

    // Step slightly toward pack and unleash 360° Finisher
    if (t >= 190 && t <= 198) inp.moveX = -1;
    if (t === 200) inp.finisherPressed = true;

    // Extra combo tail if stage has longer hitstop
    if (t === 248) inp.attackPressed = true;

    return inp;
  }

  /**
   * Dynamic combat bot for 80-enemy swarm stage: weaves, dashes, cleaves dense clusters.
   */
  function getSwarmBotInput(t, world) {
    const inp = {
      moveX: 0,
      moveY: 0,
      attackPressed: false,
      heavyPressed: false,
      dashPressed: false,
      finisherPressed: false,
    };

    const p = world.player;
    // Find densest nearby enemy direction
    let sumX = 0;
    let sumY = 0;
    let nearCount = 0;
    let nearestDist = Infinity;
    let nearestDx = 1;
    let nearestDy = 0;

    for (let i = 0; i < world.enemies.length; i++) {
      const e = world.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < nearestDist) {
        nearestDist = d;
        nearestDx = dx;
        nearestDy = dy;
      }
      if (d < 260) {
        sumX += dx;
        sumY += dy;
        nearCount++;
      }
    }

    const tx = nearCount > 0 ? sumX : nearestDx;
    const ty = nearCount > 0 ? sumY : nearestDy;
    const len = Math.hypot(tx, ty) || 1;
    if (nearestDist > 75 || t % 45 < 16) {
      inp.moveX = tx / len;
      inp.moveY = ty / len;
    }

    // Periodic weaves & big finishers into 80-enemy piles
    const mod = t % 96;
    if (mod === 8 || mod === 20 || mod === 34) inp.attackPressed = true;
    if (mod === 52) inp.dashPressed = true;
    if (mod === 64) inp.heavyPressed = true;
    if (mod === 82) inp.finisherPressed = true;

    return inp;
  }

  class DemoController {
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.active = false;
      this.stageIndex = 0;
      this.stageFrame = 0;
    }

    start(startIndex) {
      this.active = true;
      this.enterStage(startIndex || 0);
    }

    stop() {
      if (!this.active) return;
      this.active = false;
      if (this.callbacks.onStop) this.callbacks.onStop();
    }

    enterStage(idx) {
      this.stageIndex = ((idx % STAGES.length) + STAGES.length) % STAGES.length;
      this.stageFrame = 0;
      const stage = STAGES[this.stageIndex];
      if (this.callbacks.onStageChange) {
        this.callbacks.onStageChange(stage, this.stageIndex, STAGES.length);
      }
    }

    nextStage() {
      this.enterStage(this.stageIndex + 1);
    }

    prevStage() {
      this.enterStage(this.stageIndex - 1);
    }

    getCurrentStage() {
      return STAGES[this.stageIndex];
    }

    getProgress() {
      const stage = STAGES[this.stageIndex];
      return Math.min(1, this.stageFrame / Math.max(1, stage.duration));
    }

    stepAndGetInput(primaryWorld) {
      if (!this.active) return null;
      const stage = STAGES[this.stageIndex];
      const inp =
        stage.type === 'swarm'
          ? getSwarmBotInput(this.stageFrame, primaryWorld)
          : getScriptedInput(this.stageFrame);

      this.stageFrame++;
      if (this.stageFrame >= stage.duration) {
        this.enterStage(this.stageIndex + 1);
      }
      return inp;
    }
  }

  App.Demo = {
    DEMO_SEED,
    STAGES,
    DemoController,
  };
})(window.HitFeelLab = window.HitFeelLab || {});
