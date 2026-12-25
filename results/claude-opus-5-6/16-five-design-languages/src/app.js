/* 앱 본체. 화면 구조와 상태만 다루고 모양은 전혀 모른다.
   테마는 Theme.add(번호, {...})로 등록하고 아래 갈고리만 받는다.
   enter 들어올 때 / leave 나갈 때 / list 목록을 다시 그렸을 때 / select 게임을 골랐을 때 /
   view 화면이 바뀌었을 때 / queue 큐를 다시 그렸을 때 / tick 0.5초마다 / arrive 전환 연출 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const byId = Object.fromEntries(GAMES.map(g => [g.id, g]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => reduced.matches;

const Theme = { all: {}, add(n, t) { this.all[n] = t; }, get now() { return this.all[S.theme]; } };
const hook = (name, ...a) => { const t = Theme.now; if (t && t[name]) t[name](...a); };

const S = {
  theme: 0, view: 'library', sel: 'crown', acct: 'full', q: '', genre: '', state: '', sort: 'genre',
  playing: null, shown: [], queue: [], hist: [], notes: [], friends: [],
};

/* ---------- 글자 만들기 ---------- */
const STATE_T = { on: '설치됨', up: '업데이트 있음', no: '설치 안 됨', q: '받는 중' };
const JOB_T = { down: '받는 중', pause: '멈춤', error: '오류', wait: '대기', done: '완료' };
const FR_T = { play: '게임 중', on: '접속 중', away: '자리 비움', off: '오프라인' };
const ago = d => d === null ? '아직 안 함' : d === 0 ? '오늘' : d === 1 ? '어제' : d < 7 ? `${d}일 전` : d < 30 ? `${Math.floor(d / 7)}주 전` : d < 365 ? `${Math.floor(d / 30)}달 전` : '1년 넘음';
const gb = v => v >= 1 ? `${v.toFixed(1)}GB` : `${Math.round(v * 1024)}MB`;
const eta = s => !isFinite(s) ? '계산 중' : s >= 3600 ? `${Math.floor(s / 3600)}시간 ${Math.floor(s % 3600 / 60)}분` : s >= 60 ? `${Math.floor(s / 60)}분 ${String(Math.floor(s % 60)).padStart(2, '0')}초` : `${Math.max(1, Math.ceil(s))}초`;
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 ? ((c - 0xAC00) % 28 ? a : b) : /[013678LMNlmn]$/.test(w) ? a : b); };
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const cho = s => [...s].map(c => { const n = c.charCodeAt(0) - 0xAC00; return n >= 0 && n < 11172 ? CHO[Math.floor(n / 588)] : c; }).join('');
const squash = s => s.toLowerCase().replace(/\s/g, '');
GAMES.forEach(g => { g.key = squash(g.name + ' ' + GENRES[g.genre] + ' ' + g.studio + ' ' + g.tag); g.cho = cho(squash(g.name)); });

/* ---------- 라이브러리 ---------- */
const listEl = $('#games');
const cards = {};
GAMES.forEach(g => {
  const li = document.createElement('li');
  li.className = 'game';
  li.dataset.id = g.id; li.dataset.genre = g.genre;
  li.style.cssText = `--no:${g.no};--sb:${g.spine[0]};--sf:${g.spine[1]};--gb:${g.size};--hr:${g.hours};--ach:${(g.ach[0] / g.ach[1]).toFixed(3)}`;
  li.innerHTML = `<span class="tab" aria-hidden="true"></span><button type="button" class="card" tabindex="-1" data-anchor="g-${g.id}">
    <span class="no" aria-hidden="true">${String(g.no).padStart(2, '0')}</span>
    <span class="lamp" aria-hidden="true"></span>
    <span class="cover"><img alt="" draggable="false" src="${Cover.uri(g.id)}"></span>
    <span class="name">${esc(g.name)}</span>
    <span class="tagline">${esc(g.tag)}</span>
    <span class="blurb">${esc(g.desc)}</span>
    <span class="meta"><span class="genre">${GENRES[g.genre]}</span><span class="hours">${g.hours ? g.hours + '시간' : '0시간'}</span><span class="state"></span></span>
  </button>`;
  cards[g.id] = li;
});
const cardOf = id => cards[id] && $('.card', cards[id]);

const SORTS = {
  genre: (a, b) => a.no - b.no,
  last: (a, b) => (a.last ?? 9999) - (b.last ?? 9999) || a.no - b.no,
  name: (a, b) => a.name.localeCompare(b.name, 'ko'),
  hours: (a, b) => b.hours - a.hours, size: (a, b) => b.size - a.size,
};
function match(g) {
  if (S.genre && g.genre !== S.genre) return false;
  if (S.state && g.status !== S.state) return false;
  const q = squash(S.q);
  return !q || g.key.includes(q) || (/^[ㄱ-ㅎ]+$/.test(q) && g.cho.includes(q));
}
function renderList() {
  const lib = S.acct === 'full' ? GAMES : [];
  const out = lib.filter(match).sort(SORTS[S.sort]);
  S.shown = out.map(g => g.id);
  let prev = '';
  out.forEach(g => {
    const li = cards[g.id], first = S.sort === 'genre' && g.genre !== prev;
    li.classList.toggle('first', first); prev = g.genre;
    $('.tab', li).textContent = first ? GENRES[g.genre] : '';
  });
  const had = document.activeElement, keep = had && had.classList.contains('card') && listEl.contains(had);
  listEl.replaceChildren(...out.map(g => cards[g.id]));
  if (keep && listEl.contains(had)) had.focus({ preventScroll: true });
  listEl.hidden = !out.length;
  $('#emptyLib').hidden = lib.length > 0;
  $('#tools').hidden = !lib.length;
  $('#emptySearch').hidden = !lib.length || out.length > 0;
  if (lib.length && !out.length) {
    const near = S.q ? closest(S.q) : null;
    $('#emptyQ').textContent = S.q.trim() ? `‘${S.q.trim()}’ 검색 결과가 없어요` : '조건에 맞는 게임이 없어요';
    $('#emptyHint').innerHTML = near ? `혹시 <button type="button" class="link" data-near="${esc(near.name)}">${esc(near.name)}</button> 찾으셨나요? 초성만 쳐도 찾아 드려요.` : '장르나 상태 조건을 줄이면 더 많이 나와요.';
  }
  $('#count').textContent = !lib.length ? '0개' : out.length === lib.length ? `${out.length}개` : `${lib.length}개 가운데 ${out.length}개`;
  roving(); paintStates(); hook('list');
}
/* 이름에서 겹치는 글자가 가장 많은 게임 */
function closest(q) {
  const a = [...new Set(squash(q))]; let best = null, top = 0;
  for (const g of GAMES) { const s = a.filter(c => g.name.includes(c)).length / a.length; if (s > top) { top = s; best = g; } }
  return top >= .3 ? best : GAMES[(q.length * 7) % 48];
}
function roving() {
  const id = S.shown.includes(S.sel) ? S.sel : S.shown[0];
  S.shown.forEach(i => { const c = cardOf(i); c.tabIndex = i === id ? 0 : -1; });
  GAMES.forEach(g => { const c = cardOf(g.id), on = g.id === S.sel; cards[g.id].classList.toggle('sel', on); on ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current'); });
}
function paintStates() {
  GAMES.forEach(g => { const li = cards[g.id]; const s = S.playing === g.id ? 'play' : g.status; if (li.dataset.state !== s) { li.dataset.state = s; const t = s === 'play' ? '실행 중' : STATE_T[g.status]; $('.state', li).textContent = t; cardOf(g.id).setAttribute('aria-label', `${g.name}, ${GENRES[g.genre]}, ${t}`); } });
}
function select(id, { focus = false, scroll = false } = {}) {
  if (!byId[id]) return;
  const from = S.sel; S.sel = id; S.picked = true; mark(); roving(); renderDetail();
  if (focus) cardOf(id).focus({ preventScroll: true });
  if (scroll && cards[id].isConnected) { cardOf(id).scrollIntoView({ block: 'nearest' }); mark(); }
  hook('select', id, from);
}
/* 방향키: 화면에 실제로 보이는 위치를 기준으로 옆 게임을 찾는다. 테마마다 배열이 달라도 그대로 통한다. */
function neighbour(id, key) {
  const ids = S.shown, i = ids.indexOf(id);
  if (key === 'Home') return ids[0];
  if (key === 'End') return ids[ids.length - 1];
  const box = x => { const r = cardOf(x).getBoundingClientRect(); return { id: x, l: r.left, r: r.right, t: r.top, b: r.bottom, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; };
  const me = box(id), all = ids.filter(x => x !== id).map(box);
  let best = null, score = Infinity;
  const horiz = key === 'ArrowLeft' || key === 'ArrowRight', dir = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
  for (const o of all) {
    const main = horiz ? (o.x - me.x) * dir : (o.y - me.y) * dir;
    if (main <= 4) continue;
    if (horiz) { if (Math.min(o.b, me.b) - Math.max(o.t, me.t) < Math.min(o.b - o.t, me.b - me.t) * .15) continue; const s = main + Math.abs(o.y - me.y) * .3; if (s < score) { score = s; best = o.id; } }
    else { if (Math.min(o.b, me.b) - Math.max(o.t, me.t) > Math.min(o.b - o.t, me.b - me.t) * .5) continue; const s = main + Math.max(0, Math.max(o.l - me.x, me.x - o.r)) * 2.2 + Math.abs(o.x - me.x) * .12; if (s < score) { score = s; best = o.id; } }
  }
  if (!best && horiz) { const step = Theme.now.snake ? Theme.now.snake(id, dir) : ids[i + dir]; return step || id; }
  return best || id;
}
listEl.addEventListener('keydown', e => {
  const li = e.target.closest('.game'); if (!li || e.altKey || e.ctrlKey || e.metaKey) return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
    e.preventDefault(); select(neighbour(li.dataset.id, e.key), { focus: true, scroll: true });
  }
});
listEl.addEventListener('click', e => {
  const li = e.target.closest('.game'); if (!li || !e.target.closest('.card')) return;
  const byKey = e.detail === 0;
  select(li.dataset.id); go('detail', { focus: byKey ? 'always' : 'auto' });
});

/* ---------- 게임 상세 ---------- */
function facts(g) {
  return [['제작', g.studio], ['출시', g.released], ['용량', gb(g.size)], ['플레이 시간', `${g.hours}시간`], ['마지막 플레이', ago(g.last)], ['상태', S.playing === g.id ? '실행 중' : STATE_T[g.status]]];
}
let detailShown = '';
function renderDetail() {
  const empty = S.acct !== 'full';
  $('#dBody').hidden = empty; $('#emptyDetail').hidden = !empty;
  if (empty) return;
  const g = byId[S.sel], changed = detailShown !== g.id; detailShown = g.id;
  if (changed) {
    $('#dImg').src = Cover.uri(g.id); $('#dImg').alt = `${g.name} 표지`;
    $('#dGenre').textContent = GENRES[g.genre]; $('#dName').textContent = g.name; $('#dTag').textContent = g.tag;
    $('#dDesc').textContent = g.desc; $('#dQuote').textContent = g.quote;
    $('#dBody').style.cssText = `--sb:${g.spine[0]};--sf:${g.spine[1]};--len:${g.name.length}`;
    const n = NOTES.find(x => x.game === g.id);
    $('#dPatch').innerHTML = n ? `<p><b>${n.ver}</b> ${esc(n.title)}</p><button type="button" class="link" data-note="${n.game}">패치 노트 읽기</button>` : '<p>석 달 안에 나온 패치가 없어요.</p>';
    const fr = FRIENDS.filter(f => f.game === g.id);
    $('#dFriends').innerHTML = fr.length ? fr.map(f => `<p><b>${esc(f.name)}</b> ${esc(f.note)}</p>`).join('') : '<p>지금 하고 있는 친구가 없어요.</p>';
  }
  $('#dFacts').innerHTML = facts(g).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('');
  const a = g.ach[0] / g.ach[1], bar = $('#dAch');
  bar.style.setProperty('--p', a); bar.setAttribute('aria-valuenow', Math.round(a * 100)); $('#dAchT').textContent = `${g.ach[1]}개 중 ${g.ach[0]}개`;
  const play = $('#dPlay'), alt = $('#dAlt'), st = $('#dStatus'); alt.hidden = true;
  const job = S.queue.find(j => j.id === g.id);
  play.dataset.mode = S.playing === g.id ? 'stop' : g.status;
  if (S.playing === g.id) { play.textContent = '게임 끝내기'; st.textContent = '실행 중이에요.'; }
  else if (g.status === 'on') { play.textContent = '실행'; st.textContent = g.last === null ? '첫 실행을 기다리고 있어요.' : `마지막으로 ${ago(g.last)} 했어요.`; }
  else if (g.status === 'up') { play.textContent = '업데이트'; alt.hidden = false; alt.textContent = '그냥 실행'; st.textContent = '새 버전이 나왔어요.'; }
  else if (g.status === 'q' && job) { play.textContent = '다운로드 보기'; st.textContent = `${JOB_T[job.s]}, ${Math.floor(job.p)}%`; }
  else { play.textContent = '설치'; st.textContent = `${gb(g.size)}를 내려받아요.`; }
  const L = S.shown.length ? S.shown : GAMES.map(x => x.id), i = L.indexOf(g.id);
  const p = byId[L[(i - 1 + L.length) % L.length]], n = byId[L[(i + 1) % L.length]];
  $('#dPrev').dataset.id = p.id; $('#dNext').dataset.id = n.id; $('#dPrev .nm').textContent = p.name; $('#dNext .nm').textContent = n.name;
}
function launch(g) { S.playing = g.id; g.last = 0; say(`${josa(g.name, '을', '를')} 실행했어요.`); refresh(); }
$('#dPlay').addEventListener('click', () => {
  const g = byId[S.sel], m = $('#dPlay').dataset.mode;
  if (m === 'stop') { S.playing = null; toast(`${josa(g.name, '을', '를')} 끝냈어요.`); refresh(); }
  else if (m === 'on') launch(g);
  else if (m === 'q') { go('downloads', { focus: 'always' }); const r = $(`[data-job="${g.id}"]`); if (r) { r.scrollIntoView({ block: 'center' }); mark(); } }
  else enqueue(g, m === 'up' ? '업데이트' : '설치');
});
$('#dAlt').addEventListener('click', () => launch(byId[S.sel]));
[$('#dPrev'), $('#dNext')].forEach(b => b.addEventListener('click', () => { select(b.dataset.id); say(byId[S.sel].name); }));
function refresh() { paintStates(); renderDetail(); hook('select', S.sel, S.sel); }

/* ---------- 다운로드 ---------- */
const qEl = $('#queue');
const MAX = 3;
function enqueue(g, kind) {
  const size = kind === '설치' ? g.size : Math.max(.4, g.size * .12);
  g.back = g.status; g.status = 'q';
  S.queue.push({ id: g.id, kind, size, p: 0, s: S.queue.filter(j => j.s === 'down').length < MAX ? 'down' : 'wait', v: 30 + (g.no * 7) % 40 });
  toast(`${josa(g.name, '을', '를')} 다운로드 목록에 넣었어요.`, '목록 보기', () => go('downloads', { focus: 'always' }));
  renderQueue(); refresh();
}
function jobActs(j) {
  const b = (a, t, c = 'alt') => `<button type="button" class="btn ${c}" data-job-act="${a}" aria-label="${esc(byId[j.id].name)} ${t}">${t}</button>`;
  if (j.s === 'down') return b('pause', '멈춤') + b('cancel', '취소');
  if (j.s === 'pause') return b('resume', '이어받기', 'main') + b('cancel', '취소');
  if (j.s === 'wait') return b('resume', '지금 받기', 'main') + b('cancel', '취소');
  if (j.s === 'error') return b('retry', j.id === 'grip' ? 'D 드라이브로 옮기기' : '다시 시도', 'main') + b('cancel', '취소');
  return b('open', '게임 보기', 'main') + b('clear', '목록에서 빼기');
}
function renderQueue() {
  const act = document.activeElement, row = act && act.closest && act.closest('.job'), fid = row && row.dataset.job, idx = row ? [...qEl.children].indexOf(row) : -1;
  const wasAct = act && act.dataset ? act.dataset.jobAct : '';
  qEl.innerHTML = S.queue.map((j, i) => { const g = byId[j.id]; return `<li class="job" data-job="${j.id}" data-anchor="q-${j.id}" data-s="${j.s}" style="--p:${j.p / 100};--i:${i};--sb:${g.spine[0]};--sf:${g.spine[1]}">
    <span class="job-no" aria-hidden="true">${i + 1}</span>
    <span class="cover"><img alt="" draggable="false" src="${Cover.uri(j.id)}"></span>
    <div class="job-head"><h2 class="job-name"><button type="button" class="link" data-open="${j.id}">${esc(g.name)}</button></h2><p class="job-state"><span class="lamp" aria-hidden="true"></span><b>${JOB_T[j.s]}</b> <span class="job-kind">${j.kind}</span></p></div>
    <div class="job-bar"><div class="gauge" role="progressbar" aria-label="${esc(g.name)} 진행률" aria-valuemin="0" aria-valuemax="100"><span class="fill"></span></div><div class="deco deco-job" aria-hidden="true"></div></div>
    <p class="job-pct num"></p>
    <p class="job-nums num"><span class="bytes"></span><span class="speed"></span><span class="eta"></span></p>
    ${j.s === 'error' ? `<p class="job-err"><b>${esc(j.err)}</b> ${esc(j.fix)}</p>` : ''}
    <div class="job-acts">${jobActs(j)}</div></li>`; }).join('');
  qEl.hidden = !S.queue.length; $('#emptyQueue').hidden = S.queue.length > 0; $('.q-sum').hidden = $('.q-acts').hidden = !S.queue.length;
  if (row && !qEl.contains(document.activeElement)) {
    const r = $(`[data-job="${fid}"]`) || qEl.children[Math.min(idx, qEl.children.length - 1)];
    const t = r && ($(`[data-job-act="${wasAct}"]`, r) || $('[data-job-act]', r) || $('button', r)); (t || $('#hDl')).focus({ preventScroll: true });
  }
  paintQueue(); hook('queue'); paintNav();
}
function paintQueue() {
  let left = 0, sp = 0;
  S.queue.forEach(j => {
    const r = $(`[data-job="${j.id}"]`, qEl); if (!r) return;
    const bar = $('.gauge', r); r.style.setProperty('--p', j.p / 100); bar.setAttribute('aria-valuenow', Math.floor(j.p));
    $('.job-pct', r).textContent = Math.floor(j.p) + '%';
    $('.bytes', r).textContent = `${gb(j.size * j.p / 100)} / ${gb(j.size)}`;
    const rest = j.size * (1 - j.p / 100); if (j.s !== 'done') left += rest;
    if (j.s === 'down') sp += j.v;
    $('.speed', r).textContent = j.s === 'down' ? `${j.v.toFixed(1)}MB/s` : '';
    $('.eta', r).textContent = j.s === 'down' ? `${eta(rest * 1024 / j.v)} 남음` : '';
  });
  S.speed = sp;
  $('#sSpeed').textContent = `${sp.toFixed(1)}MB/s`; $('#sLeft').textContent = gb(left);
  const act = S.queue.filter(j => j.s === 'down').reduce((a, j) => a + j.size * (1 - j.p / 100), 0);
  $('#sEta').textContent = sp ? eta(act * 1024 / sp) : '멈춰 있음'; $('#sErr').textContent = S.queue.filter(j => j.s === 'error').length + '건';
  $('.downloads').style.setProperty('--speed', Math.min(1, sp / 140));
}
function startNext() { while (S.queue.filter(j => j.s === 'down').length < 2) { const w = S.queue.find(j => j.s === 'wait'); if (!w) break; w.s = 'down'; w.v = w.v || 24; } }
function jobAct(a, id) {
  const j = S.queue.find(x => x.id === id), g = byId[id]; if (!j) return;
  if (a === 'pause') { j.s = 'pause'; startNext(); }
  if (a === 'resume') { j.s = 'down'; j.v = j.v || 26; }
  if (a === 'retry') { j.s = 'down'; j.v = 34; say(`${g.name} 다운로드를 다시 시작했어요.`); }
  if (a === 'cancel') {
    const at = S.queue.indexOf(j), was = g.status; S.queue.splice(at, 1); g.status = g.back || (j.kind === '설치' ? 'no' : 'up'); startNext();
    toast(`${g.name} 다운로드를 취소했어요.`, '되돌리기', () => { S.queue.splice(at, 0, j); g.status = was; renderQueue(); refresh(); });
  }
  if (a === 'open') { select(id); go('detail', { focus: 'always' }); return; }
  if (a === 'clear') S.queue.splice(S.queue.indexOf(j), 1);
  renderQueue(); refresh();
}
qEl.addEventListener('click', e => { const b = e.target.closest('[data-job-act]'); if (b) jobAct(b.dataset.jobAct, b.closest('.job').dataset.job); });
function tick() {
  if (document.hidden) return;
  let changed = false;
  S.queue.forEach(j => {
    if (j.s !== 'down') return;
    j.v0 = j.v0 || j.v; j.v = Math.max(3, j.v + (j.v0 - j.v) * .12 + (Math.random() - .5) * j.v0 * .22);
    j.p = Math.min(100, j.p + j.v * .5 / 1024 / j.size * 100);
    if (j.p >= 100) { j.s = 'done'; byId[j.id].status = 'on'; changed = true; toast(`${josa(byId[j.id].name, '을', '를')} 다 받았어요.`, '게임 보기', () => { select(j.id); go('detail', { focus: 'always' }); }); }
  });
  if (changed) { startNext(); renderQueue(); refresh(); } else { paintQueue(); const g = byId[S.sel]; if (g.status === 'q' && S.view === 'detail') { const j = S.queue.find(x => x.id === g.id); if (j) $('#dStatus').textContent = `${JOB_T[j.s]}, ${Math.floor(j.p)}%`; } }
  S.hist.push(S.speed); if (S.hist.length > 240) S.hist.shift();
  hook('tick');
}

/* ---------- 친구, 패치 노트 ---------- */
function renderFriends() {
  const F = S.friends, by = (t, l) => l.length ? `<section class="fr-group"><h2>${t} <span class="num">${l.length}</span></h2><ul>${l.map(f => { const g = f.game && byId[f.game]; return `<li class="friend" data-s="${f.s}" data-anchor="f-${f.id}">
      <span class="face" aria-hidden="true">${f.name.replace(/^J_/, '')[0]}</span><h3 class="fr-name">${esc(f.name)}</h3><p class="fr-state"><span class="lamp" aria-hidden="true"></span>${FR_T[f.s]}</p>
      ${g ? `<p class="fr-game"><button type="button" class="link" data-open="${g.id}">${esc(g.name)}</button></p>` : ''}<p class="fr-note">${esc(f.note)}</p>
      ${f.s === 'off' ? '' : `<button type="button" class="btn alt" data-invite="${f.id}" aria-pressed="${!!f.inv}">${f.inv ? '초대 보냄' : '초대'}<span class="vh"> ${esc(f.name)}</span></button>`}</li>`; }).join('')}</ul></section>` : '';
  $('#frGroups').innerHTML = by('게임 중', F.filter(f => f.s === 'play')) + by('접속 중', F.filter(f => f.s === 'on' || f.s === 'away')) + by('오프라인', F.filter(f => f.s === 'off'));
  $('#emptyFr').hidden = F.length > 0; const on = F.filter(f => f.s !== 'off').length;
  $('#frCount').textContent = F.length ? `${F.length}명 가운데 ${on}명 접속` : '0명';
}
$('#frGroups').addEventListener('click', e => {
  const b = e.target.closest('[data-invite]'); if (!b) return;
  const f = FRIENDS.find(x => x.id === b.dataset.invite); f.inv = !f.inv; b.setAttribute('aria-pressed', f.inv); b.firstChild.textContent = f.inv ? '초대 보냄' : '초대';
  toast(f.inv ? `${f.name}님께 초대를 보냈어요.` : `${f.name}님께 보낸 초대를 거뒀어요.`);
});
function renderNotes() {
  $('#notesList').innerHTML = S.notes.map((n, i) => { const g = byId[n.game]; return `<article class="note" id="note-${n.game}" data-anchor="n-${n.game}" style="--sb:${g.spine[0]};--sf:${g.spine[1]};--i:${i}">
    <span class="cover"><img alt="" draggable="false" src="${Cover.uri(n.game)}"></span>
    <header><p class="note-meta"><button type="button" class="link" data-open="${n.game}">${esc(g.name)}</button><span class="ver">${n.ver}</span><time>${n.date}</time><span class="size">${n.size}</span></p><h2 tabindex="-1">${esc(n.title)}</h2></header>
    <p class="note-lead">${esc(n.lead)}</p><ul>${n.items.map(([k, t]) => `<li data-k="${k}"><b>${k}</b> <span>${esc(t)}</span></li>`).join('')}</ul></article>`; }).join('');
  $('#emptyPn').hidden = S.notes.length > 0; $('#pnCount').textContent = `${S.notes.length}건`;
}

/* ---------- 화면 이동. 화면마다 보던 자리를 기억한다 ---------- */
const pos = {};
function paintNav() {
  $$('.nav [data-go]').forEach(b => { const on = b.dataset.go === S.view || (b.dataset.go === 'library' && S.view === 'detail'); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  $('#nLib').textContent = S.acct === 'full' ? 48 : 0; $('#nDl').textContent = S.queue.filter(j => j.s !== 'done').length;
  $('#nFr').textContent = S.friends.filter(f => f.s !== 'off').length; $('#nPn').textContent = S.notes.length;
}
const visible = el => el && el.offsetParent !== null;
const libShown = () => visible($('#library'));
function go(view, { focus = 'auto', keep = false } = {}) {
  const was = S.view; if (view === was && focus !== 'always') return;
  const libBefore = libShown(); pos[was] = scrollY;
  S.view = view; document.body.dataset.view = view; paintNav(); renderDetail(); hook('view', view, was);
  const lib = libShown(), inplace = lib && libBefore;   /* 목록이 계속 보이는 배치라면 스크롤을 건드리지 않는다 */
  if (!inplace && !keep) { scrollTo(0, view === 'library' || view === 'friends' || view === 'notes' ? pos[view] || 0 : 0); }
  mark();
  if (view === 'detail') { if (!inplace || focus === 'always') $('#dName').focus({ preventScroll: inplace }); }
  else if (view === 'library') { if (was === 'detail' && S.shown.includes(S.sel)) { cardOf(S.sel).focus({ preventScroll: true }); if (!inplace) cardOf(S.sel).scrollIntoView({ block: 'nearest' }); mark(); } else if (focus === 'always') $('#hLib').focus({ preventScroll: true }); }
  else if (focus !== 'none') $(`#${view} h1`).focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-open],[data-note],[data-act],[data-near]'); if (!t) return;
  const d = t.dataset;
  if (d.go) go(d.go, { focus: t.closest('.nav') ? 'none' : 'always' });
  else if (d.open) { select(d.open); go('detail', { focus: 'always' }); }
  else if (d.note) { go('notes', { focus: 'none' }); const n = $('#note-' + d.note); n.scrollIntoView({ block: 'start' }); $('h2', n).focus({ preventScroll: true }); mark(); }
  else if (d.near) { q.value = S.q = d.near; $('#qClear').hidden = false; renderList(); select(S.shown[0], { focus: true }); }
  else if (d.act === 'back') go('library');
  else if (d.act === 'fill') { $('#acct').value = 'full'; setAcct('full'); $('#hLib').focus(); }
  else if (d.act === 'reset') { resetFind(); q.focus(); }
  else if (d.act === 'pauseAll') { S.queue.forEach(j => { if (j.s === 'down' || j.s === 'wait') j.s = 'pause'; }); renderQueue(); refresh(); say('모두 멈췄어요.'); }
  else if (d.act === 'resumeAll') { S.queue.forEach(j => { if (j.s === 'pause' || j.s === 'wait') { j.s = 'down'; j.v = j.v || 24; } }); renderQueue(); refresh(); say('모두 이어받아요.'); }
});

/* ---------- 찾기와 조건 ---------- */
const q = $('#q');
$('#genres').innerHTML = `<button type="button" class="chip" data-genre="" aria-pressed="true">전체 <span class="num">48</span></button>` + Object.entries(GENRES).map(([k, v]) => `<button type="button" class="chip" data-genre="${k}" aria-pressed="false">${v} <span class="num">6</span></button>`).join('');
function paintGenres() { $$('#genres .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.genre === S.genre)); }
$('#genres').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; S.genre = b.dataset.genre; paintGenres(); renderList(); });
$('#fState').addEventListener('change', e => { S.state = e.target.value; renderList(); });
$('#fSort').addEventListener('change', e => { S.sort = e.target.value; renderList(); });
q.addEventListener('input', () => { S.q = q.value; $('#qClear').hidden = !q.value; if (S.view !== 'library') go('library', { focus: 'none' }); renderList(); });
q.addEventListener('keydown', e => { if (e.isComposing) return; if ((e.key === 'ArrowDown' || e.key === 'Enter') && S.shown.length) { e.preventDefault(); if (S.view !== 'library') go('library', { focus: 'none' }); select(S.shown.includes(S.sel) ? S.sel : S.shown[0], { focus: true, scroll: true }); } });
$('#qClear').addEventListener('click', () => { q.value = S.q = ''; $('#qClear').hidden = true; renderList(); q.focus(); });
function resetFind() { q.value = S.q = S.genre = S.state = ''; $('#fState').value = ''; $('#qClear').hidden = true; paintGenres(); renderList(); }
function setAcct(a) {
  if (S.acct === a) return; S.acct = a; $('#acct').value = a;
  if (a === 'new') { S.saveQ = S.queue; S.queue = []; S.friends = []; S.notes = []; } else { S.queue = S.saveQ || S.queue; S.friends = FRIENDS; S.notes = NOTES; }
  S.playing = null; renderList(); renderQueue(); renderFriends(); renderNotes(); renderDetail(); paintNav(); hook('view', S.view, S.view); say(a === 'new' ? '게임이 없는 새 계정이에요.' : '모루지기 계정이에요.');
}
$('#acct').addEventListener('change', e => setAcct(e.target.value));

/* ---------- 알림 ---------- */
let toastTimer;
function say(t) { $('#say').textContent = ''; requestAnimationFrame(() => { $('#say').textContent = t; }); }
function toast(t, label, fn) {
  $('#toastT').textContent = t; const b = $('#toastB'); b.hidden = !label; if (label) { b.textContent = label; b.onclick = () => { $('#toast').hidden = true; fn(); }; }
  $('#toast').hidden = false; say(t); clearTimeout(toastTimer);
  const hide = () => { if ($('#toast').matches(':hover,:focus-within')) toastTimer = setTimeout(hide, 1500); else $('#toast').hidden = true; };
  toastTimer = setTimeout(hide, 6000);
}

/* ---------- 테마 바꾸기 ----------
   배치가 달라지면 같은 픽셀 위치는 전혀 다른 게임을 가리킨다. 그래서 화면 위쪽에 걸린 항목을 닻으로 잡고
   바꾼 뒤에도 그 항목을 같은 높이에 놓는다. 직접 스크롤하기 전까지는 닻을 다시 잡지 않아서 여러 번 바꿔도 밀리지 않는다. */
let anchor = null, settledY = 0;
const mark = () => { anchor = null; };
function takeAnchor() {
  if (anchor && Math.abs(scrollY - settledY) < 2) return anchor;
  if (scrollY < 2 && !S.picked) return { top: true };
  const max = document.documentElement.scrollHeight - innerHeight, sel = cardOf(S.sel), inView = r => r.bottom > 90 && r.top < innerHeight - 40;
  if (libShown() && sel && sel.isConnected && inView(sel.getBoundingClientRect())) { const r = sel.getBoundingClientRect(); return { key: sel.dataset.anchor, y: r.top + r.height / 2, y0: scrollY, th: S.theme, mid: true }; }
  if (scrollY < 2) return { top: true };
  const it = $$('[data-anchor]').filter(visible).find(e => { const r = e.getBoundingClientRect(); return r.bottom > 110 && r.height; });
  if (!it) return { f: max > 0 ? scrollY / max : 0, y0: scrollY, th: S.theme };
  const r = it.getBoundingClientRect(); return { key: it.dataset.anchor, y: r.top, y0: scrollY, th: S.theme };
}
function applyAnchor(a) {
  if (a.top) scrollTo(0, 0);
  else if (a.th === S.theme) scrollTo(0, a.y0);          /* 원래 테마로 돌아오면 원래 픽셀 그대로 */
  else {
    const el = a.key && $(`[data-anchor="${a.key}"]`);
    /* 맨 위에서 골랐다면 되도록 맨 위에 둔다. 새 배치에서 고른 게임이 화면 밖으로 나갈 때만 따라간다. */
    if (a.y0 < 2) { scrollTo(0, 0); const r = el && el.getBoundingClientRect(); if (!r || (r.bottom > 90 && r.top < innerHeight - 40)) { anchor = a; settledY = scrollY; return; } }
    if (el && visible(el)) { const r = el.getBoundingClientRect(); scrollTo(0, Math.max(0, scrollY + (a.mid ? r.top + r.height / 2 : r.top) - Math.min(Math.max(a.y, 120), innerHeight - 120))); }
    else scrollTo(0, (a.f || 0) * (document.documentElement.scrollHeight - innerHeight));
  }
  anchor = a; settledY = scrollY;
}
$('#themes').innerHTML = [1, 2, 3, 4, 5].map(n => `<button type="button" data-t="${n}" aria-pressed="false"><span class="tn">${n}</span><span class="tl"></span></button>`).join('');
$('#themes').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) setTheme(+b.dataset.t); });

function pickedCover() {
  const ok = el => { if (!visible(el)) return null; const r = el.getBoundingClientRect(); return r.width > 8 && r.bottom > 0 && r.top < innerHeight ? el : null; };
  if (S.acct !== 'full') return null;
  return ok($('.d-cover .cover')) || (cards[S.sel].isConnected ? ok($('.cover', cards[S.sel])) : null);
}
function swap(n, view) {
  const a = takeAnchor(), old = Theme.now; if (old && old.leave) old.leave();
  document.documentElement.classList.add('swapping'); S.theme = n; document.documentElement.dataset.theme = n;
  $$('style[data-theme-css]').forEach(s => { s.media = s.dataset.themeCss === String(n) ? 'all' : 'not all'; });
  $$('#themes [data-t]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.t === String(n)); });
  Object.keys(pos).forEach(k => delete pos[k]);
  if (view && view !== S.view) { S.view = view; document.body.dataset.view = view; paintNav(); renderDetail(); }
  hook('enter'); hook('list'); hook('queue'); hook('select', S.sel, S.sel); hook('view', S.view, S.view); hook('tick');
  if (view) { scrollTo(0, 0); mark(); } else applyAnchor(a);
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('swapping')));
  try { localStorage.setItem('moru-theme', n); } catch (e) { /* 저장이 막혀 있어도 그냥 쓴다 */ }
  try { const u = new URL(location.href); if (u.searchParams.has('theme')) { u.searchParams.set('theme', n); history.replaceState(null, '', u); } } catch (e) { /* file://에서는 주소를 못 바꾼다 */ }
}
let running = null, turn = 0;
async function setTheme(n, { view } = {}) {
  if (n === S.theme && !view) return;
  const t = Theme.all[n], my = ++turn;
  await Promise.race([Promise.all((t.fonts || []).map(f => document.fonts.load(f, '가A1'))), new Promise(r => setTimeout(r, 500))]).catch(() => {});
  if (my !== turn) return;
  if (running) { try { running.skipTransition(); } catch (e) { /* 이미 끝났다 */ } }
  if (!document.startViewTransition || calm() || document.hidden) { swap(n, view); say(`${t.name} 디자인`); return; }
  const fx = $('#fx'), from = pickedCover(); if (from) from.style.viewTransitionName = 'picked';
  fx.replaceChildren(); let to = null;
  const vt = running = document.startViewTransition(() => {
    if (from) from.style.viewTransitionName = '';
    swap(n, view); to = pickedCover(); if (from && to) to.style.viewTransitionName = 'picked';
    if (t.fx) t.fx(fx);
  });
  vt.ready.then(() => t.arrive && t.arrive(fx)).catch(() => {});
  vt.finished.catch(() => {}).then(() => { if (to) to.style.viewTransitionName = ''; if (running === vt) { fx.replaceChildren(); running = null; } });
  say(`${t.name} 디자인`);
}
/* 전환 연출에서 쓰는 짧은 도우미 */
const VT = {
  a(pseudo, frames, o) { return document.documentElement.animate(frames, { pseudoElement: `::view-transition-${pseudo}`, fill: 'both', ...o }); },
  picked(ms, easing) { ['group', 'old', 'new'].forEach(k => { try { document.documentElement.getAnimations({ subtree: true }).filter(x => x.effect.pseudoElement === `::view-transition-${k}(picked)`).forEach(x => x.effect.updateTiming({ duration: ms, easing })); } catch (e) { /* 표지가 없는 배치 */ } }); },
};

/* ---------- 단축키 ---------- */
document.addEventListener('keydown', e => {
  if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-5]$/.test(e.code)) { e.preventDefault(); setTheme(+e.code[5]); return; }
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  if (e.key === '/' && !typing) { e.preventDefault(); q.focus(); q.select(); }
  if (e.key === 'Escape') {
    if (Demo.on) Demo.stop();
    else if (e.target === q && q.value) { $('#qClear').click(); }
    else if (!$('#toast').hidden) $('#toast').hidden = true;
    else if (S.view !== 'library') go('library', { focus: 'always' });
  }
});

/* ---------- 시연 ---------- */
const Demo = {
  on: false, held: false, i: 0, order: [], pool: ['octo', 'light', 'bonsai', 'dust', 'moon'], ms: 4200,
  start(first) { this.order = [0, 1, 2, 3, 4].map(k => (first - 1 + k) % 5 + 1); this.on = true; this.i = -1; $('#demo').hidden = false; this.next(); },
  stop() { this.on = false; clearTimeout(this.t); clearTimeout(this.t2); $('#demo').hidden = true; },
  hold(h) { this.held = h; $('#demoP').textContent = h ? '계속' : '멈춤'; clearTimeout(this.t); clearTimeout(this.t2); const b = $('#demo i'); b.getAnimations().forEach(a => h ? a.pause() : a.cancel()); if (!h) this.next(); },
  async next() {
    this.i = (this.i + 1) % 15; const n = this.order[Math.floor(this.i / 3)], step = this.i % 3, v = ['library', 'detail', 'downloads'][step];
    $('#demoT').textContent = `시연 ${this.i + 1}/15 · ${n} ${Theme.all[n].name} · ${['라이브러리', '게임 상세', '다운로드'][step]}`;
    if (step === 0) {
      if (S.theme !== n) await setTheme(n, { view: 'library' }); else go('library', { focus: 'none' });
      if (!this.on || this.held) return;
      const id = this.pool[n - 1]; this.t2 = setTimeout(() => { select(id); cardOf(id).scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); mark(); }, 1700);
    } else go(v, { focus: 'none' });
    $('#demo i').getAnimations().forEach(a => a.cancel()); $('#demo i').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: this.ms, fill: 'both' });
    this.t = setTimeout(() => this.next(), this.ms);
  },
};
$('#demoP').addEventListener('click', () => Demo.hold(!Demo.held));
$('#demoX').addEventListener('click', () => Demo.stop());
/* 시연 중에 앱을 직접 만지면 멈춘다 */
['pointerdown', 'wheel', 'keydown'].forEach(k => addEventListener(k, e => { if (Demo.on && !Demo.held && !(e.target.closest && e.target.closest('#demo')) && e.key !== 'Escape' && e.key !== 'Tab') Demo.hold(true); }, { passive: true }));

/* ---------- 시작 ---------- */
function boot() {
  S.queue = QUEUE.map(j => ({ ...j })); S.friends = FRIENDS; S.notes = NOTES;
  for (let i = 0, v = 80; i < 240; i++) { v += (88 - v) * .1 + (Math.random() - .5) * 18; S.hist.push(Math.max(4, i > 150 && i < 168 ? v * .3 : v)); }
  $$('#themes [data-t]').forEach(b => { $('.tl', b).textContent = Theme.all[b.dataset.t].name; });
  const P = new URLSearchParams(location.search); let n = +P.get('theme');
  if (!(n >= 1 && n <= 5)) { try { n = +localStorage.getItem('moru-theme'); } catch (e) { n = 0; } }
  if (!(n >= 1 && n <= 5)) n = 1;
  if (byId[P.get('game')]) S.sel = P.get('game');
  renderFriends(); renderNotes(); S.theme = n; renderQueue(); renderList(); renderDetail(); S.theme = 0; swap(n); paintNav();
  if (P.get('library') === 'empty') setAcct('new');
  if (P.get('q')) { q.value = S.q = P.get('q'); $('#qClear').hidden = false; renderList(); }
  if (['detail', 'downloads', 'friends', 'notes'].includes(P.get('view'))) go(P.get('view'), { focus: 'none' });
  setInterval(tick, 500);
  let rz; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => hook('list')); });
  document.fonts.ready.then(() => { hook('list'); });
  /* 나머지 테마의 폰트는 한가할 때 미리 풀어 둔다 */
  (window.requestIdleCallback || setTimeout)(() => Object.values(Theme.all).forEach(t => (t.fonts || []).forEach(f => document.fonts.load(f, '가A1'))));
  if (P.get('demo') === '1') Demo.start(n);
}
