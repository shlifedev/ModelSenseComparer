// 정해진 결과(plan)를 박자(beat) 목록으로 바꾸고 재생한다. 화면, 소리, 시계를 모른다.
// 상태는 (박자 번호 i, 박자 안의 시간 t, 손 조작 진행도 p) 셋뿐이고, 결과는 plan에서만 읽는다.

export const CUT_DUR = { seori: 11.2, yeoul: 13.0, bari: 11.8 };

const auto = (type, dur, slot, extra) => ({ type, dur, slot, gate: false, ...extra });
const gate = (type, slot, extra) => ({ type, dur: Infinity, slot, gate: true, ...extra });

export function buildBeats(plan) {
  const b = [];
  const ten = plan.count > 1;
  if (!ten) {
    const r = plan.results[0];
    b.push(auto('lay', 1.35, 0));
    b.push(gate('rub', 0));
    b.push(auto('seal', r.rarity === 5 && !r.fake ? 1.75 : 1.35, 0));
    if (r.fake) b.push(auto('break', 4.6, 0));
    b.push(gate('peel', 0));
    b.push(r.rarity === 5
      ? auto('cut', CUT_DUR[r.id], 0, { shows: true })
      : auto('page', r.rarity === 4 ? 2.6 : 1.5, 0, { shows: true }));
    b.push(gate('result', 0));
    return b;
  }
  b.push(auto('lay', 1.45, 0));
  plan.results.forEach((r, k) => {
    const last = k === plan.count - 1;
    if (last && r.rarity === 5) {
      b.push(auto('hush', 3.4, k));
      b.push(gate('palm', k));
      b.push(auto('carve', 2.6, k));
      b.push(auto('cut', CUT_DUR[r.id], k, { shows: true }));
      b.push(gate('hold', k));
      return;
    }
    if (k > 0) b.push(auto('move', 0.3, k));
    b.push(gate('dab', k));
    if (r.rarity === 3) b.push(auto('pop3', 0.34, k, { shows: true }));
    else if (r.rarity === 4) b.push(auto('pop4', 1.9, k, { shows: true }));
    else {
      b.push(auto('seal', 1.35, k));
      if (r.fake) b.push(auto('break', 4.6, k));
      b.push(auto('cut', CUT_DUR[r.id], k, { shows: true }));
      b.push(gate('hold', k));
    }
  });
  b.push(gate('result', plan.count - 1));
  return b;
}

export class Director {
  constructor(plan, hooks = {}) {
    this.plan = plan;
    this.beats = buildBeats(plan);
    this.hooks = hooks;
    this.i = 0; this.t = 0; this.p = 0;
    this.clock = 0;
    this.speed = 1;
    this.skipped = false;
    this.seen = [];
    this.#enter();
  }
  get beat() { return this.beats[this.i]; }
  get done() { return this.beat.type === 'result'; }

  #enter() {
    const b = this.beat;
    if (b.shows) this.seen.push(b.slot);
    this.hooks.onBeat?.(b, this);
  }
  #next(carry = 0) {
    if (this.i >= this.beats.length - 1) return;
    this.i++; this.t = 0; this.p = 0;
    this.#enter();
    this.t = this.beat.gate ? 0 : carry;
  }

  // 연출 시간을 흘린다. dt가 아무리 커도 손 조작이 필요한 박자에서는 멈춘다.
  tick(dt) {
    if (!(dt > 0)) return;
    this.t += dt * this.speed;
    this.clock += dt * this.speed;
    while (!this.beat.gate && this.t >= this.beat.dur) this.#next(this.t - this.beat.dur);
  }

  // 손 조작 진행도를 올린다. 자동 박자에서는 아무 일도 하지 않는다.
  feed(p) {
    if (!this.beat.gate || this.done || !(p > this.p)) return;
    this.p = Math.min(1, p);
    if (this.p >= 1) this.#next();
  }

  skip() {
    if (this.done) return;
    this.skipped = true;
    this.i = this.beats.length - 1;
    this.t = 0; this.p = 0;
    for (const r of this.plan.results) if (!this.seen.includes(r.slot)) this.seen.push(r.slot);
    this.#enter();
  }

  // 결과 화면이 읽는 유일한 값
  view() {
    return {
      ready: this.done,
      cards: this.seen.map((s) => this.plan.results[s]).map((r) => ({ slot: r.slot, id: r.id, rarity: r.rarity, isNew: r.isNew })),
      pity: { ...this.plan.pityAfter },
      owned: [...this.plan.ownedAfter],
    };
  }
}
