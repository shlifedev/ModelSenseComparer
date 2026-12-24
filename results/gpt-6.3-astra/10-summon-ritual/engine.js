'use strict'
// 추첨기. five와 low는 각각 직전 5성 이후 횟수와 연속 3성 횟수.
const cast = [
  ['소담', '등꽃의 시동', '길을 밝힐게요. 한 걸음씩, 같이요.', '#ff9672', '#8e2644'],
  ['유하', '삿갓 쓴 나그네', '머물 곳은 바람이 정해 주지.', '#94efd0', '#1b7575'],
  ['미루', '산새의 벗', '쉿, 저 나무 위에서 노래가 들려요.', '#fcdf8b', '#a85c23'],
  ['단우', '산군의 송곳니', '내 등 뒤로 와. 여긴 내가 맡지.', '#f6af77', '#9e4335'],
  ['가람', '비파를 타는 악사', '물결에 노래 한 자락 얹어 볼까요?', '#bda2ff', '#5a418d'],
  ['설아', '여우불의 주인', '그 소원, 내가 먼저 들어 버렸네.', '#ff91b4', '#9c2e62'],
  ['이현', '푸른 숲의 명궁', '시위를 떠난 화살은 길을 잃지 않아.', '#89fcb6', '#116354'],
  ['백운', '구름 위의 도사', '세월도 한 잔 차를 식힐 뿐이네.', '#99dbee', '#27558c'],
  ['초련', '별을 읽는 술사', '네 별자리를 오래전부터 알았어.', '#e1a0fc', '#753baa'],
  ['해율', '창해의 용녀', '저 달이 잠긴 바다 끝에서, 그대를 들었어.', '#8cffff', '#157eab'],
  ['연비', '태양의 불사조', '다 타버린 잿속에서도 나는 다시 피어나.', '#ffb850', '#b72132'],
  ['무진', '뇌명의 검귀', '번개가 닿기 전, 이미 끝났다.', '#c4adff', '#5730b8'],
].map(([name, title, voice, light, dark], id) =>
  Object.freeze({ id, name, title, voice, light, dark, rank: id < 5 ? 3 : id < 9 ? 4 : 5 }),
)
const colors = ['', '', '', '#a3eafa', '#e0acff', '#ffda76']
const chance5 = (n) => (n >= 90 ? 1 : 0.006 + Math.max(0, n - 73) * 0.06)
function drawOne(pity, random) {
  const x = random(),
    p = chance5(pity.five + 1)
  const rank = x < p ? 5 : pity.low >= 9 || x < p + 0.051 ? 4 : 3
  pity.five = rank === 5 ? 0 : pity.five + 1
  pity.low = rank === 3 ? pity.low + 1 : 0
  return rank === 5
    ? 9 + Math.floor(random() * 3)
    : rank === 4
      ? 5 + Math.floor(random() * 4)
      : Math.floor(random() * 5)
}
const presets = {
  '3': [1],
  '4': [5],
  '5': [9],
  '5fake': [10],
  ten: [2, 0, 7, 4, 1, 3, 6, 0, 2, 9],
}
function summon(before, n, mode = '', random = Math.random) {
  const pity = { ...before }
  let ids
  if (Number.isInteger(mode)) ids = [mode] // 영령록, 전용 연출
  else if (presets[mode]) ids = presets[mode].slice()
  else ids = Array.from({ length: n }, () => drawOne(pity, random))
  const rank = Math.max(...ids.map((i) => cast[i].rank))
  const fake = rank === 5 && (mode === '5fake' || (!mode && random() < 0.25))
  return Object.freeze({ ids: Object.freeze(ids), rank, fake, after: Object.freeze(pity) })
}
// 타임라인은 가상 시간으로만 진행한다. 각 구간은 이전 구간과 무관하게 그릴 수 있다.
const liftSeconds = { 3: 2.39, 4: 2.94, 5: 3.63 }
const soloSeconds = { 3: 2.3, 4: 3.3 }
const multiSeconds = { 3: 0.74, 4: 1.98 }
const specialSeconds = { 9: 9.45, 10: 9.2, 11: 9.65 }
function scriptFor(batch, preview = false) {
  const parts = []
  let start = 0
  function add(kind, len, index = 0) {
    parts.push({ kind, start, len, index })
    start += len
  }
  if (!preview) add('lift', batch.fake ? 4.25 : liftSeconds[batch.rank])
  const seconds = batch.ids.length === 1 ? soloSeconds : multiSeconds
  batch.ids.forEach((id, i) => {
    const rank = cast[id].rank
    if (i === 9 && rank === 5) add('last', 2.65, i)
    add('spirit', specialSeconds[id] ?? seconds[rank], i)
  })
  add('result', 0, batch.ids.length - 1)
  return parts
}
class Playback {
  constructor(batch, preview = false) {
    this.batch = batch
    this.parts = scriptFor(batch, preview)
    this.time = 0
    this.step = 0
    this.speed = 1
    this.paused = false
  }
  get part() {
    return this.parts[this.step]
  }
  get local() {
    return this.time - this.part.start
  }
  get done() {
    return this.part.kind === 'result'
  }
  get duration() {
    return this.parts[this.parts.length - 1].start
  }
  advance(dt) {
    if (!this.paused && !this.done) {
      this.time = Math.min(this.duration, this.time + Math.max(0, dt) * this.speed)
      while (!this.done && this.time >= this.parts[this.step + 1].start) this.step++
    }
  }
  skip() {
    this.time = this.duration
    this.step = this.parts.length - 1
  }
  result() {
    return this.done ? this.batch : null
  }
}
// 5성 직후를 재생점으로 잡은 흡수 마르코프 연쇄.
// 살아 있는 확률 질량을 (직전 5성 이후 회차, 연속 3성 수)별로 전파한다.
function theoretical() {
  let state = [1, ...Array(9).fill(0)],
    rolls = 0,
    fours = 0
  for (let i = 1; i <= 90; i++) {
    let next = Array(10).fill(0),
      p = chance5(i)
    for (let j = 0; j < 10; j++) {
      const mass = state[j],
        f = j === 9 ? 1 - p : Math.min(1 - p, 0.051)
      rolls += mass
      fours += mass * f
      next[0] += mass * f
      if (j < 9) next[j + 1] += mass * (1 - p - f)
    }
    state = next
  }
  return { five: 1 / rolls, four: fours / rolls }
}
function verify() {
  const total = 1000000,
    counts = [0, 0, 0, 0, 0, 0],
    pity = { five: 0, low: 0 },
    target = theoretical()
  const rng = rand(729381),
    checks = []
  for (let i = 0; i < total; i++) counts[cast[drawOne(pity, rng)].rank]++
  const pct = (x) => (100 * x).toFixed(4) + '%'
  for (let rank of [5, 4]) {
    const observed = counts[rank] / total,
      expected = rank === 5 ? target.five : target.four
    const limit = 4 * Math.sqrt((expected * (1 - expected)) / total)
    checks.push({
      name: rank + '성 비율',
      pass: Math.abs(observed - expected) < limit,
      measured: pct(observed),
      expected: pct(expected),
    })
  }
  let same = 0,
    stops = 0
  for (let i = 0; i < 500; i++) {
    const start = { five: i % 90, low: i % 10 },
      n = i % 2 ? 1 : 10,
      seed = i * 332134 + 12
    const a = new Playback(summon(start, n, '', rand(seed))),
      b = new Playback(summon(start, n, '', rand(seed)))
    while (!a.done) a.advance(1 / 60)
    let cut = rng() * b.duration
    while (b.time < cut) {
      b.speed = [1, 2, 4][Math.floor(rng() * 3)]
      b.advance(Math.min(1 / 60, (cut - b.time) / b.speed))
      if (cut - b.time < 1e-9) break
    }
    let prior = b.time
    b.paused = true
    b.advance(180)
    if (prior === b.time) stops++
    b.paused = false
    b.skip()
    b.advance(1 / 60)
    if (a.done && b.done && JSON.stringify(a.result()) === JSON.stringify(b.result()) && a.step === b.step)
      same++
  }
  checks.push(
    { name: '임의 건너뛰기', pass: same === 500, measured: same, expected: 500 },
    { name: '일시 정지', pass: stops === 500, measured: stops, expected: 500 },
  )
  const bounds = [
    drawOne({ five: 72, low: 0 }, () => 0.007) < 9,
    drawOne({ five: 73, low: 0 }, () => 0.065) >= 9,
    drawOne({ five: 89, low: 0 }, () => 0.999999) >= 9,
    drawOne({ five: 8, low: 9 }, () => 0.9) >= 5,
    drawOne({ five: 8, low: 9 }, () => 0.005) >= 9,
    drawOne({ five: 88, low: 0 }, () => 0.995) >= 5,
  ]
  checks.push({
    name: '확률 경계',
    pass: bounds.every(Boolean),
    measured: bounds.filter(Boolean).length,
    expected: bounds.length,
  })
  return { done: true, checks, counts }
}
