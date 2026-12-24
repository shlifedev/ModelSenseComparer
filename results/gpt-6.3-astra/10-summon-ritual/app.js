'use strict'
const el = (id) => document.getElementById(id)
const show = (id, visible) => (el(id).hidden = !visible)
const query = new URLSearchParams(location.search)
const force = query.get('force')
const storageKey = 'wolha.counts.1'
let game = { five: 0, low: 0 }
try {
  const p = JSON.parse(localStorage.getItem(storageKey))
  if (
    p &&
    Number.isInteger(p.five) &&
    Number.isInteger(p.low) &&
    p.five >= 0 &&
    p.five < 90 &&
    p.low >= 0 &&
    p.low <= 9
  )
    game = p
} catch {}
let view = 'home',
  amount = 1,
  playback = null,
  drag = null,
  held = 0,
  clock = 0,
  entered = 0,
  previous = null
let inspecting = null,
  origin = '',
  speed = 1,
  demoIndex = -1,
  framePart = null,
  lastCue = -1,
  priorPlayback = null
const demo = ['4', 'ten', 10, 11, 9]
const icons = (n) => '<svg aria-hidden="true"><use href="#star"/></svg>'.repeat(n)
function rankColor(elem, hero) {
  elem.style.setProperty('--rank', colors[hero.rank])
  elem.style.setProperty('--shine', colors[hero.rank] + '66')
}
// 짧은 발현음과 잔향. 이미 지난 구간의 효과음은 예약하지 않는다.
let audio,
  bus,
  sound = false,
  ambient = 0
function tone(hz, length, amp = 0.12, delay = 0, shape = 'sine', down = 1) {
  if (!sound || !audio || audio.state !== 'running') return
  const at = audio.currentTime + delay,
    osc = audio.createOscillator(),
    level = audio.createGain()
  osc.type = shape
  osc.frequency.setValueAtTime(hz, at)
  osc.frequency.exponentialRampToValueAtTime(hz * down, at + length)
  level.gain.setValueAtTime(0.0001, at)
  level.gain.exponentialRampToValueAtTime(amp, at + 0.028)
  level.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(level)
  level.connect(bus)
  osc.start(at)
  osc.stop(at + length + 0.01)
}
function chord(base, ns = [1, 1.5, 2], length = 1.3, amp = 0.1) {
  ns.forEach((n, i) => tone(base * n, length, amp / (1 + i * 0.3), i * 0.091))
}
function hush() {
  if (!audio) return
  const old = bus
  if (old) {
    old.gain.setTargetAtTime(0, audio.currentTime, 0.03)
    setTimeout(() => old.disconnect(), 240)
  }
  bus = audio.createGain()
  bus.gain.value = 0.62
  bus.connect(audio.destination)
}
el('sound').onclick = el('playSound').onclick = async () => {
  try {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)()
      hush()
    }
    sound = !sound
    if (sound) {
      await audio.resume()
      chord(329.63)
    } else {
      hush()
      await audio.suspend()
    }
    for (const button of [el('sound'), el('playSound')]) {
      button.querySelector('use').setAttribute('href', sound ? '#music' : '#mute')
      button.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기')
    }
  } catch {
    el('sound').disabled = el('playSound').disabled = true
  }
}
function score(part, t) {
  if (!sound) return
  let i = Math.floor(t * 2)
  if (lastCue === i) return
  lastCue = i
  if (part.kind === 'lift') {
    if (i <= 3) tone([329.63, 440, 493.88, 659.26][i], 1.27)
    if (i === 4) chord(playback.batch.rank === 3 ? 330 : 440)
    if (i === 6 && playback.batch.fake) {
      tone(64, 1.3, 0.43, 0, 'triangle', 0.35)
      chord(554)
    }
  } else if (part.kind === 'last') {
    if (i === 0) tone(196, 1.66, 0.19, 0, 'sine', 0.25)
    if (i === 3) chord(329.63, [1, 2, 2.5, 3, 4], 2)
  } else {
    const h = cast[playback.batch.ids[part.index]]
    if (h.rank < 5) {
      if (i === 0) chord(h.rank === 3 ? 329 + 42 * part.index : 493.88, h.rank === 3 ? [1, 2] : [1, 1.5, 2, 3])
      return
    }
    if (h.id === 9) tone(164.81 * [1, 2, 3, 4.5, 4, 3, 2.5, 2][i % 8], 2, 0.13)
    if (h.id === 10) {
      tone(i % 4 ? 220 * (1 + (i % 4)) : 110, 1.32, 0.14, 0, 'triangle')
      if (i === 4 || i === 9) chord(440)
    }
    if (h.id === 11) {
      if (i % 3 === 0 || i === 10) tone(97, 1.55, 0.37, 0, 'triangle', 0.36)
      if (i >= 9 && i <= 11) tone(1330, 0.58, 0.15, 0, 'triangle', 0.13)
    }
    if (i === 12) chord(220, [1, 1.5, 2, 2.5, 4], 2.95, 0.2)
  }
}
function mode(next) {
  view = next
  entered = clock
  for (let key of ['home', 'play', 'result', 'inspect', 'verification']) show(key, next === key)
  show('caption', false)
  el('home').classList.remove('drag')
}
function select(n) {
  amount = n
  el('one').setAttribute('aria-pressed', n === 1)
  el('ten').setAttribute('aria-pressed', n === 10)
}
el('one').onclick = () => {
  select(1)
  tone(440, 0.61)
}
el('ten').onclick = () => {
  select(10)
  chord(440, [1, 1.5], 0.61)
}
function caption(id, opacity = 1, voice = true) {
  const h = cast[id],
    elem = el('caption')
  if (opacity <= 0) {
    show('caption', false)
    return
  }
  if (elem.dataset.hero !== String(id)) {
    rankColor(elem, h)
    el('heroName').textContent = h.name
    el('epithet').textContent = h.title
    el('quote').textContent = '“' + h.voice + '”'
    el('rank').innerHTML = icons(h.rank)
    el('rank').setAttribute('aria-label', h.rank + '성')
    elem.dataset.hero = id
  }
  show('quote', voice)
  show('caption', true)
  elem.style.opacity = opacity
  elem.style.translate = '0 ' + (1 - opacity) * 0.5 + 'em'
}
function inspect(id, from) {
  if (el('sheet').open) el('sheet').close()
  inspecting = id
  origin = from
  demoIndex = -1
  mode('inspect')
  caption(id)
}
function addTile(parent, id, i) {
  const hero = cast[id],
    b = document.createElement('button')
  rankColor(b, hero)
  b.style.setProperty('--delay', 0.05 * i + 's')
  b.innerHTML = '<div class="stars">' + icons(hero.rank) + '</div><span>' + hero.name + '</span>'
  b.prepend(thumbnail(id))
  if (i === 9 && parent.id === 'results') {
    const art = banner(id)
    art.className = 'banner-art'
    const label = document.createElement('small')
    label.className = 'banner-title'
    label.textContent = hero.title
    b.insertBefore(art, b.children[1])
    b.insertBefore(label, b.lastChild)
  }
  b.setAttribute('aria-label', hero.rank + '성 ' + hero.name)
  b.onclick = () => inspect(id, parent.id)
  parent.append(b)
}
function openSheet(gallery) {
  if (drag) return
  el('sheetTitle').textContent = gallery ? '영령록' : '소환 안내'
  show('guide', !gallery)
  show('roster', gallery)
  if (gallery && !el('roster').children.length)
    cast
      .slice()
      .reverse()
      .forEach((hero, i) => addTile(el('roster'), hero.id, i))
  el('pity').textContent =
    '5성까지 최대 ' + (90 - game.five) + '회　·　4성 이상까지 최대 ' + (10 - game.low) + '회'
  el('sheet').showModal()
  el('sheet').scrollTop = 0
}
el('gallery').onclick = () => openSheet(true)
el('infoBtn').onclick = () => openSheet(false)
el('close').onclick = () => el('sheet').close()
el('sheet').onclick = (e) => {
  if (e.target !== el('sheet')) return
  const box = e.target.getBoundingClientRect()
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    e.target.close()
}
function newDraw() {
  const batch = summon(game, amount)
  game = batch.after
  try {
    localStorage.setItem(storageKey, JSON.stringify(game))
  } catch {}
  return batch
}
function begin(batch, p = 0, preview = false, returnToDetail = preview) {
  drag = null
  held = p
  playback = new Playback(batch, preview)
  playback.speed = speed
  framePart = null
  el('count').textContent = ''
  mode('play')
  playback.preview = returnToDetail
}
function toHome() {
  drag = null
  playback = null
  mode('home')
  el('lift').blur()
}
function complete() {
  if (playback.preview) {
    mode('inspect')
    caption(inspecting)
    return
  }
  priorPlayback = playback
  mode('result')
  const ids = playback.result().ids,
    ten = ids.length > 1
  show('many', ten)
  el('again').textContent = ids.length + '회 다시 소환'
  if (ten) {
    el('results').replaceChildren()
    ids.forEach((id, i) => addTile(el('results'), id, i))
  } else caption(ids[0])
}
el('back').onclick = () => {
  if (origin === 'roster') {
    toHome()
    openSheet(true)
  } else {
    playback = priorPlayback
    mode('result')
    show('many', true)
  }
}
el('replay').onclick = () => begin(summon(game, 1, inspecting), 0, true)
el('return').onclick = () => {
  demoIndex = -1
  toHome()
}
el('again').onclick = () => {
  demoIndex = -1
  select(playback.batch.ids.length)
  begin(newDraw())
}
el('skip').onclick = () => {
  if (view !== 'play') return
  playback.skip()
  hush()
  complete()
}
el('speed').onclick = () => {
  speed = speed === 4 ? 1 : speed * 2
  playback.speed = speed
  el('speed').textContent = '×' + speed
}
const lift = el('lift')
function letGo() {
  if (!drag) return
  const { batch, p } = drag
  begin(batch, p)
}
lift.onpointerdown = (e) => {
  if (view !== 'home' || drag || e.button !== 0) return
  e.preventDefault()
  lift.setPointerCapture(e.pointerId)
  drag = { batch: newDraw(), id: e.pointerId, start: e.clientY, p: 0 }
  el('home').classList.add('drag')
  tone(329.63, 0.72)
}
lift.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  drag.p = clamp((drag.start - e.clientY) / (155 * S))
  if (drag.p >= 1) letGo()
}
lift.onlostpointercapture =
  lift.onpointercancel =
  lift.onpointerup =
    (e) => {
      if (drag && drag.id === e.pointerId) letGo()
    }
lift.onclick = (e) => {
  if (e.detail === 0 && view === 'home' && !drag) begin(newDraw())
}
document.addEventListener('keydown', (e) => {
  if (e.repeat || el('sheet').open) return
  if (e.key === 'Escape' && view === 'play') el('skip').click()
  if (e.key === 'Enter' && view === 'home' && !drag && document.activeElement === document.body)
    begin(newDraw())
})
function playDemo(i) {
  demoIndex = i
  if (i === demo.length) {
    demoIndex = -1
    return
  }
  begin(summon(game, 1, demo[i]), 0, i >= 2, false)
}
function renderPart() {
  const part = playback.part,
    t = playback.local,
    len = part.len,
    batch = playback.batch
  if (part !== framePart) {
    framePart = part
    lastCue = -1
    show('caption', false)
    el('count').textContent =
      part.kind === 'spirit' && batch.ids.length > 1 ? String(part.index + 1).padStart(2, '0') + ' / 10' : ''
  }
  score(part, t)
  if (part.kind === 'lift') launch(batch, t, len, held, clock)
  else if (part.kind === 'last') lastLight(t)
  else {
    const id = batch.ids[part.index],
      hero = cast[id]
    spiritScene(id, t, len, false, t)
    const start = hero.rank === 5 ? 6.18 : min(0.42, len * 0.2)
    caption(id, smooth((t - start) / min(0.49, len * 0.21)), hero.rank > 3 || batch.ids.length === 1)
  }
}
function render(dt) {
  clock += dt
  if (view === 'play') {
    playback.advance(dt)
    if (playback.done) complete()
    else {
      renderPart()
      return
    }
  }
  if (view === 'home') {
    if (sound && clock > ambient) {
      ambient = clock + 3.4
      tone(164.81, 3.42, 0.065)
      tone(329.63, 3, 0.035, 1.2)
    }
    homePaint(clock, drag?.p || 0, drag?.batch.fake ? 4 : drag?.batch.rank)
  } else if (view === 'result') {
    const batch = playback.result()
    if (batch.ids.length === 1) {
      const len = playback.parts[playback.step - 1].len
      spiritScene(batch.ids[0], len, len, true, len + clock - entered)
    } else {
      night(clock)
      shade('#030716', 0.76)
      blossomRain(clock)
    }
    if (demoIndex >= 0 && clock - entered > 2.35 / speed) playDemo(demoIndex + 1)
  } else if (view === 'inspect') spiritScene(inspecting, 10, 10, true, 10 + clock - entered)
}
function animate(now) {
  const dt = previous === null ? 0 : min(0.1, (now - previous) / 1000)
  previous = now
  if (!document.hidden) render(max(0, dt))
  requestAnimationFrame(animate)
}
function visibility() {
  previous = null
  if (document.hidden) {
    letGo()
    if (audio) audio.suspend()
  } else if (sound) audio.resume()
  if (playback) playback.paused = document.hidden
}
function report() {
  mode('verification')
  window.__verify = { done: false, checks: [] }
  const page = el('verification')
  page.innerHTML = '<h2>소환 검증 중</h2>'
  setTimeout(() => {
    const { done, checks, counts } = verify()
    page.innerHTML =
      '<h2>소환 검증</h2><p>1,000,000회 추첨 · 5성 ' +
      counts[5].toLocaleString() +
      '회 · 4성 ' +
      counts[4].toLocaleString() +
      '회</p><table><thead><tr><th>검사</th><th>실측</th><th>기대</th><th>판정</th></tr></thead><tbody>' +
      checks
        .map(
          (c) =>
            '<tr><td>' +
            c.name +
            '</td><td>' +
            c.measured +
            '</td><td>' +
            c.expected +
            '</td><td class="' +
            (c.pass ? '' : 'fail') +
            '">' +
            (c.pass ? '통과' : '실패') +
            '</td></tr>',
        )
        .join('') +
      '</tbody></table><p>등급별 기대 비율은 마르코프 연쇄로 계산했어요. 허용 오차는 각 이론 비율을 기준으로 잡은 이항 표준 오차의 4배예요.</p><p>건너뛰기는 같은 시드로 두 번 추첨한 뒤 한쪽만 배속 재생하고 임의 시점에 멈춰서 비교해요. 영령 순서와 등급, 페이크 여부, 누적 횟수와 종료 상태를 검사해요.</p>'
    window.__verify = { done, checks }
  }, 0)
}
if (query.get('verify') === '1') report()
else {
  buildScene()
  window.addEventListener('resize', () => {
    buildScene()
    previous = null
  })
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pageshow', visibility)
  if (query.get('demo') === '1') playDemo(0)
  else if (['3', '4', '5', '5fake', 'ten'].includes(force)) begin(summon(game, 1, force))
  requestAnimationFrame(animate)
}
