'use strict';
const query = new URLSearchParams(location.search);
const demoMode = query.get('demo') === '1';
const scenario = demoMode ? 1 : Number(query.get('scenario'));
const initialTime = [198, 185, 136, 98][scenario] ?? 198;
const initialRows = scenario === 2 ? [10, 12, 14, 13] : scenario === 3 ? [2, 4, 0, 3] : [0, 1, 2, 3];
const esc = (v) =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const read = (k, fallback) => {
  try {
    return localStorage.getItem('pulse.' + k) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem('pulse.' + k, v);
    return true;
  } catch {
    return false;
  }
};
const noteKey = demoMode ? 'demo-notes' : 'notes-' + (scenario || 0);
let notes = [];
try {
  notes = JSON.parse(read(noteKey, '[]'));
  if (!Array.isArray(notes)) notes = [];
} catch {}
let state,
  db,
  seconds = 0,
  timerStart;
let demoStep = 0,
  demoPlaying = false,
  demoTimer,
  menuTarget = null,
  modal = '',
  modalArg = '',
  lastFocus = null;
const dialog = $('dialog'),
  popup = $('popup');
const defaultRange = scenario === 1 ? 30 : scenario === 2 || scenario === 3 ? 60 : 120;
const oldest = () => state.now - N + 1;
const left = () => state.end - state.span;
const series = (m) => db.series(state.r, state.server, m);
const value = (m, t = db.last) => db.at(state.r, state.server, m, t);
const stale = () => state.feed !== 'live';
const interval = () => (scenario >= 1 && scenario <= 3 ? 5000 : 60000);
const regionName = () => (state.r === 5 ? '전체 리전' : regions[state.r][0]);
const scopeName = () => (state.server >= 0 ? serverId(state.server) : regionName());
const metricName = (m) => metrics[m][0].split(' · ')[0];
function restore() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const num = (key, base, min, max) =>
    hash.has(key) && Number.isInteger(+hash.get(key)) ? clamp(+hash.get(key), min, max) : base;
  const now = num('t', initialTime, -1200, 1000000);
  const feed = ['live', 'slow', 'off'].includes(hash.get('feed')) ? hash.get('feed') : 'live';
  const r = num('r', scenario === 2 || scenario === 3 ? 5 : 0, 0, 5);
  const server = num('s', -1, -1, 399);
  const span = num('w', defaultRange, 10, N - 1);
  const end = num('end', now, now - N + 1 + span, now);
  let rows = hash.get('m')?.split(',').map(Number);
  if (
    !rows ||
    rows.length !== 4 ||
    new Set(rows).size !== 4 ||
    !rows.every((m) => Number.isInteger(m) && metrics[m])
  )
    rows = [...initialRows];
  const range = hash.get('sel')?.split(',').map(Number);
  const pick =
    range?.length === 2 &&
    range.every(Number.isInteger) &&
    range[0] >= now - N + 1 &&
    range[1] <= end &&
    range[1] > range[0]
      ? range
      : null;
  state = {
    now,
    feed,
    r,
    server: server >= 0 && Math.floor(server / 80) === r ? server : -1,
    rows,
    span,
    end,
    follow: end === now && hash.get('hold') !== '1',
    pick,
    ref: num('ref', rows[0], 0, metrics.length - 1),
    light: (hash.get('theme') ?? read('theme', 'dark')) === 'light',
    wide: hash.get('wide') === '1',
  };
  seconds = num('sec', 0, 0, 59);
  db = new Store(feed === 'live' ? now : num('last', now - 5, -2000, now - 1));
  timerStart = performance.now() - (seconds / 60) * interval();
  return [hash.get('panel'), hash.get('item')];
}
function save() {
  const h = new URLSearchParams({
    t: state.now,
    r: state.r,
    w: state.span,
    end: state.end,
    m: state.rows.join(','),
    ref: state.ref,
    theme: state.light ? 'light' : 'dark',
  });
  if (state.server >= 0) h.set('s', state.server);
  if (state.pick) h.set('sel', state.pick.join(','));
  if (stale()) {
    h.set('feed', state.feed);
    h.set('last', db.last);
  }
  if (state.wide) h.set('wide', 1);
  if (demoMode) h.set('step', demoStep);
  if (!state.follow) h.set('hold', 1);
  if (seconds) h.set('sec', seconds);
  if (
    [
      'history',
      'report',
      'notes',
      'cohort',
      'servers',
      'allRelated',
      'metrics',
      'help',
      'alerts',
      'event',
    ].includes(modal)
  ) {
    h.set('panel', modal);
    if (modalArg !== '') h.set('item', modalArg);
  }
  const next = '#' + h.toString().replaceAll('%2C', ',');
  if (location.hash !== next) {
    try {
      history.replaceState(null, '', next);
    } catch {
      location.replace(next);
    }
  }
}
function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($('toast').hidden = true), 2700);
}
function theme() {
  document.documentElement.classList.toggle('light', state.light);
  document.body.classList.toggle('wide', state.wide);
  $('theme').innerHTML = icon(state.light ? 'moon' : 'sun', 19);
  $('theme').title = $('theme').ariaLabel = state.light ? '어두운 테마' : '밝은 테마';
  $('expand').innerHTML = icon(state.wide ? 'shrink' : 'expand');
  $('expand').title = $('expand').ariaLabel = state.wide ? '차트 축소 (F)' : '차트 확대 (F)';
  colors();
}
function refresh() {
  theme();
  detectAlarms();
  showStatus();
  renderRegions();
  renderAlarms();
  updateRelated();
  labels();
  chartFoot();
  $('scope').innerHTML =
    esc(scopeName()) + (state.server < 0 && state.r < 5 ? ' · 전체 서버' : '') + icon('down', 14);
  $('noteNum').textContent = notes.length || '';
  $('dataSummary').innerHTML =
    `${icon('server', 15)} 5개 리전 · 400대 서버 <span>·</span> 1분 간격 <span>·</span> 최근 24시간${interval() === 5000 ? ' · 12배속' : ''}`;
  draw();
  save();
}
// A source key groups co-occurring thresholds. Recovery closes the group.
// Scan cached summaries only when the available time range changes.
const alarmSources = [
  {
    kind: 'server',
    region: 0,
    title: '서울 리전 성능 저하',
    label: '서울 리전',
    checks: [
      { m: 1, title: 'DB 가용 커넥션', rule: '6% 미만', test: (v) => v < 6 },
      { m: 0, title: '매치 대기 시간', rule: '2,000ms 초과', test: (v) => v > 2000 },
      { m: 3, title: 'API 오류율', rule: '1% 초과', test: (v) => v > 1 },
    ],
  },
  {
    kind: 'gpu',
    region: 5,
    title: '클라이언트 크래시 증가',
    label: '클라이언트',
    checks: gpus.map((_, i) => ({
      m: 12 + i,
      title: '크래시율',
      rule: '세그먼트 1% 초과 2분 지속',
      test: (v) => v > 1,
      persist: 2,
    })),
  },
];
let groups = [],
  lastScan = '';
function detectAlarms() {
  const key = oldest() + ',' + db.last;
  if (lastScan === key) return;
  lastScan = key;
  groups = [];
  for (const source of alarmSources) {
    const rules = source.checks.map((rule) => ({
      ...rule,
      series: db.series(source.region, -1, rule.m),
      streak: 0,
    }));
    let group = null;
    for (let t = oldest(); t <= db.last; t++) {
      let active = false;
      for (const rule of rules) {
        rule.streak = rule.test(rule.series[ring(t)]) ? rule.streak + 1 : 0;
        if (rule.streak < (rule.persist || 1)) continue;
        active = true;
        if (!group) {
          group = { ...source, start: t, end: Infinity, rules: [] };
          groups.push(group);
        }
        if (!group.rules.some((a) => a.m === rule.m))
          group.rules.push({ t, m: rule.m, title: rule.title, rule: rule.rule });
      }
      if (group && !active) {
        group.end = t;
        group = null;
      }
    }
  }
  groups.sort((a, b) => b.start - a.start);
}
function activeGroup() {
  return groups.find((g) => g.end === Infinity);
}
function showStatus() {
  const group = activeGroup(),
    lost = stale(),
    bad = lost || group;
  const severity = lost ? (state.feed === 'slow' ? '지연' : '중단') : group ? '긴급' : '정상';
  const title = lost
    ? '모니터링 데이터 ' + (state.feed === 'slow' ? '지연' : '수신 중단')
    : group
      ? group.title
      : '전체 리전 정상';
  const hint = lost
    ? '마지막 수신 ' + clock(db.last)
    : group
      ? `${clock(group.start)} 발생 · ${db.last - group.start}분 경과`
      : '서버 400대 · 활성 알람 없음';
  $('headline').innerHTML =
    `<span class="pill ${lost ? 'slow' : !bad ? 'good' : ''}">${icon(lost ? 'offline' : bad ? 'warning' : 'ok', 16)}${severity}</span><h1>${title}</h1><span class="since">${icon(group || lost ? 'clock' : 'server', 15)}${hint}</span>`;
  $('feed').className = lost ? 'slow' : '';
  $('feed').innerHTML =
    `${lost ? icon('offline', 15) : '<b class="dot"></b>'}${lost ? '수신 ' + severity : '수신 정상'} ${icon('down', 13)}`;
  $('feed').title = '데이터 수신 상태 · 시뮬레이션 설정';
  $('warning').hidden = !lost;
  $('warning').innerHTML =
    `${icon('warning')} ${state.now - db.last}분 동안 새 데이터가 없어요. 차트와 알람은 ${clock(db.last)} 기준이며 현재 서버 상태는 알 수 없어요.<button class="button subtle" data-act="reconnect">수신 재개</button>`;
  $('clock').textContent = clock(state.now) + ':' + pad(seconds);
  document.title = title + ' · PulseOps';
}
function renderRegions() {
  $('regions').innerHTML = regions
    .map(([name, code], r) => {
      let bad = 0;
      const cells = Array.from({ length: 80 }, (_, i) => {
        const id = r * 80 + i,
          level = db.status(id);
        if (level) bad++;
        return `<b data-machine="${id}" class="${stale() ? 'unknown' : level === 2 ? 'bad' : level ? 'warn' : ''}"></b>`;
      }).join('');
      const text = stale() ? '미수신' : bad ? '이상 ' + bad + '대' : '정상';
      return `<button data-region="${r}" aria-pressed="${r === state.r}" class="region ${state.r === r ? 'chosen' : ''} ${stale() ? 'unknown' : bad ? 'danger' : ''}" aria-label="${name} 서버 80대, ${text}"><span class="flex"><strong>${name}</strong><span class="code">${code}</span><span class="state">${icon(stale() ? 'offline' : bad ? 'warning' : 'ok', 14)}${text}</span></span><span class="rack" aria-hidden="true">${cells}</span></button>`;
    })
    .join('');
}
function renderAlarms() {
  const g = activeGroup(),
    time = db.last;
  let body = '';
  if (g) {
    const rules = g.rules.filter((a) => a.t <= time);
    body =
      `<div class="group"><div class="group-title">${icon('warning', 15)}${g.label}<span>${rules.length}건${rules.length > 1 ? ' 묶음' : ''}</span></div>` +
      rules
        .map((a) => {
          const v = db.at(g.kind === 'gpu' ? 5 : 0, -1, a.m);
          return `<button class="alarm" data-alarm="${a.m}" title="${a.rule} · 발생 구간 보기"><i></i><time>${clock(a.t)}</time>${a.title}<b>${fmt(a.m, v)}${metrics[a.m][1]}</b></button>`;
        })
        .join('') +
      (g.kind === 'gpu'
        ? '<button class="button subtle" data-act="cohort">GPU · 버전 비교 ' + icon('right', 13) + '</button>'
        : '') +
      '</div>';
  } else
    body = `<div class="empty">${icon(stale() ? 'offline' : 'ok', 22)}<strong>${stale() ? '현재 상태 미확인' : '활성 알람 없음'}</strong>${stale() ? '수신을 재개해 주세요.' : '현재 감지된 이상 신호가 없어요.'}</div>`;
  $('alarms').innerHTML =
    `<div class="side-head"><h2>${icon('bell')} ${stale() ? '마지막 알람' : '알람 그룹'}</h2><span class="count ${g ? '' : 'zero'}">${g ? 1 : 0}</span><button data-act="alerts">전체 보기 ${icon('right', 13)}</button></div>${body}`;
}
function spark(vals, a, b, id, width = 76) {
  if (b <= a) return '';
  const path = [];
  let hi = -Infinity,
    lo = Infinity;
  for (let t = a; t <= b; t++) {
    const v = vals[ring(t)];
    hi = Math.max(hi, v);
    lo = Math.min(lo, v);
  }
  for (let t = a; t <= b; t++)
    path.push(
      (((t - a) * width) / (b - a)).toFixed(1) +
        ',' +
        (24 - (19 * (vals[ring(t)] - lo)) / (hi - lo || 1)).toFixed(1),
    );
  const color = 'var(--' + metrics[id][2] + ')';
  return `<svg viewBox="0 0 ${width} 29" preserveAspectRatio="none" aria-hidden="true"><polyline points="${path.join(' ')}" fill="none" stroke="${color}" stroke-width="1.65" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function related() {
  const [a, b] = state.pick || [Math.max(left(), state.end - 30), state.end],
    hi = Math.min(b, db.last);
  const ref = series(state.ref);
  const pool = Array.from(
    { length: state.ref >= 10 && state.ref !== 11 ? metrics.length : METRICS },
    (_, i) => i,
  );
  const list = pool
    .filter((m) => m !== state.ref)
    .map((m) => ({ m, ...correlate(ref, series(m), a, hi, oldest()) }))
    .sort((a, b) => b.score - a.score);
  return { a, b: hi, list: hi - a < 1 ? [] : list };
}
function rankRows(data, n) {
  return (
    data.list
      .slice(0, n)
      .map(({ m, lag, r }, i) => {
        const time = lag === 0 ? '동시' : Math.abs(lag) + '분 ' + (lag < 0 ? '선행' : '후행');
        const label = m < 12 ? metricName(m) : metricName(m) + ' · ' + (m < 17 ? '신규' : '이전');
        return `<button class="rank" data-rank="${m}" title="${esc(metrics[m][0])} · ${time} · 상관계수 ${r.toFixed(3)} · 차트에서 보기"><small>${String(i + 1).padStart(2, '0')}</small><span>${label}<small>${time}</small></span>${spark(series(m), Math.max(oldest(), data.a - 8), data.b, m)}<b>${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(2)}</b></button>`;
      })
      .join('') || '<p class="empty">수신된 구간을 2분 이상 선택해 주세요.</p>'
  );
}
function updateRelated() {
  const data = related();
  $('related').innerHTML =
    `<div class="side-head"><h2>${icon('correlation')}연관 지표</h2><button data-act="info" class="explain" aria-label="연관 지표 계산 방법">${icon('info', 15)}</button><button data-act="allRelated">전체 보기 ${icon('right', 13)}</button></div>
  <div class="reference"><button data-act="reference"><b class="key" style="--tone:var(--${metrics[state.ref][2]})"></b>${metricName(state.ref)} 기준 ${icon('down', 13)}</button><small>${state.pick || !state.follow ? clock(data.a) + ' – ' + clock(state.pick?.[1] ?? state.end) : '최근 ' + Math.min(state.span, 30) + '분'}</small></div>
  <div class="ranks">${rankRows(data, 5)}</div>`;
}
function selectRegion(r, server = -1) {
  state.r = r;
  state.server = server;
  if (state.rows.some((m) => m >= 12) && r !== 5) {
    state.rows = [0, 1, 2, 3];
    state.ref = 0;
  }
  refresh();
}
function putMetric(m, row = 0, ref = true) {
  const existing = state.rows.indexOf(m);
  if (existing !== row) {
    if (existing >= 0) state.rows[existing] = state.rows[row];
    state.rows[row] = m;
  }
  if (m >= 12) {
    state.r = 5;
    state.server = -1;
  }
  if (ref || !state.rows.includes(state.ref)) state.ref = m;
  refresh();
}
function openSignal(g, m) {
  state.r = g.kind === 'server' ? 0 : 5;
  state.server = -1;
  state.rows = g.kind === 'server' ? [0, 1, 2, 3] : [10, 12, 14, 13];
  state.ref = m ?? state.rows[0];
  setWindow(Math.min(state.now, g.start + 28), 60);
  state.pick = [Math.max(oldest(), g.start - 5), Math.min(db.last, g.start + 25)];
  if (state.pick[0] >= state.pick[1]) state.pick = null;
  refresh();
}
function goEvent(e) {
  if (e.kind === 'box' || e.kind === 'bell') {
    const kind = e.kind === 'box' ? 'gpu' : 'server';
    const g = groups.find((group) => group.kind === kind);
    openSignal(g ?? { kind, start: e.t }, kind === 'gpu' ? 10 : 0);
  } else {
    state.r = 5;
    state.server = -1;
    state.rows = [2, 4, 0, 3];
    state.ref = 2;
    setWindow(Math.min(state.now, e.t + 39), 60);
    state.pick = [e.t - 4, Math.min(db.last, e.t + 31)];
    refresh();
  }
}
function changeFeed(mode) {
  if (mode === state.feed) return;
  state.feed = mode;
  const t = state.now - (mode === 'live' ? 0 : mode === 'slow' ? 4 : 9);
  db.advance(t);
  setWindow(state.now, state.span);
  refresh();
}
function updateTime() {
  if (demoMode) return;
  const now = performance.now(),
    ticks = Math.floor((now - timerStart) / interval());
  if (ticks > 0 && !drag) {
    timerStart += ticks * interval();
    state.now += ticks;
    if (state.feed !== 'off') db.advance(state.now - (state.feed === 'slow' ? 4 : 0));
    state.end = state.follow ? state.now : Math.max(oldest() + state.span, state.end);
    if (state.pick && state.pick[0] < left()) state.pick = null;
    seconds = 0;
    const key = focusKey();
    refresh();
    restoreFocus(key);
  }
  seconds = clamp(Math.floor(((now - timerStart) / interval()) * 60), 0, 59);
  $('clock').textContent = clock(state.now) + ':' + pad(seconds);
}
function focusKey() {
  const node = document.activeElement;
  if (!node || node === document.body) return;
  for (const attr of ['data-act', 'data-region', 'data-alarm', 'data-rank', 'data-row', 'data-event'])
    if (node.hasAttribute(attr)) return '[' + attr + '="' + node.getAttribute(attr) + '"]';
}
function restoreFocus(key) {
  if (key && document.activeElement === document.body)
    document.querySelector(key)?.focus({ preventScroll: true });
}
function init() {
  const storedStep = new URLSearchParams(location.hash.slice(1)).get('step');
  const [panel, item] = restore();
  $('ranges').innerHTML = [
    [30, '30분'],
    [60, '1시간'],
    [120, '2시간'],
    [360, '6시간'],
    [1439, '24시간'],
  ]
    .map(([v, str]) => `<button data-span="${v}">${str}</button>`)
    .join('');
  refresh();
  document.fonts.ready.then(() => {
    overviewKey = '';
    queueDraw();
  });
  new ResizeObserver(queueDraw).observe(graph);
  setInterval(updateTime, 200);
  if (demoMode) {
    if (storedStep === null) startDemo();
    else {
      demoStep = clamp(Math.floor(+storedStep) || 0, 0, demoScenes.length - 1);
      demoPlaying = false;
      demoNote();
      demoControls();
      refresh();
    }
  }
  if (panel) openPanel(panel, item);
  // Following a second fragment in the same tab does not reload file URLs.
  window.addEventListener('hashchange', () => location.reload());
}
function closeMenu(refocus = true) {
  if (popup.hidden) return;
  popup.hidden = true;
  if (refocus && menuTarget?.isConnected) menuTarget.focus({ preventScroll: true });
  menuTarget = null;
}
function openMenu(target, html) {
  if (menuTarget === target && !popup.hidden) {
    closeMenu();
    return;
  }
  menuTarget = target;
  popup.innerHTML = html;
  popup.hidden = false;
  popup.style.left = popup.style.top = '0px';
  const box = target.getBoundingClientRect();
  popup.style.left = clamp(box.left, 10, innerWidth - popup.offsetWidth - 10) + 'px';
  popup.style.top =
    clamp(
      box.bottom + popup.offsetHeight + 8 > innerHeight ? box.top - popup.offsetHeight - 5 : box.bottom + 5,
      8,
      innerHeight - popup.offsetHeight - 8,
    ) + 'px';
  (popup.querySelector('.current') || popup.querySelector('button'))?.focus({ preventScroll: true });
}
function metricMenu(target, row) {
  const ref = row === 'ref';
  const choices = ref ? state.rows : Array.from({ length: 12 }, (_, m) => m);
  const cur = ref ? state.ref : state.rows[row];
  openMenu(
    target,
    '<h3>' +
      (ref ? '연관 분석 기준' : '표시할 지표') +
      '</h3>' +
      choices
        .map(
          (m) =>
            `<button data-metric="${m}" data-slot="${row}" class="${m === cur ? 'current' : ''}"><b class="key" style="--tone:var(--${metrics[m][2]})"></b>${metrics[m][0]}${m === cur ? icon('check', 15) : ''}</button>`,
        )
        .join('') +
      (!ref ? '<hr><button data-act="cohort">' + icon('grid', 15) + ' GPU · 버전 비교</button>' : ''),
  );
}
function feedMenu(target) {
  openMenu(
    target,
    `<h3>데이터 수신 시뮬레이션</h3><p>마지막 수신 · ${clock(db.last)} KST</p>` +
      [
        ['live', '수신 정상', '1분 간격'],
        ['slow', '수신 지연', '4분 지연'],
        ['off', '수신 중단', '연결 끊김'],
      ]
        .map(
          ([mode, label, desc]) =>
            `<button data-feed="${mode}" class="${mode === state.feed ? 'current' : ''}">${icon(mode === 'live' ? 'radio' : mode === 'slow' ? 'clock' : 'offline', 16)}${label}<small>${desc}</small></button>`,
        )
        .join(''),
  );
}
function closePanel(focus = true) {
  if (!dialog.open) return;
  modal = '';
  modalArg = '';
  dialog.close();
  dialog.innerHTML = '';
  if (focus && lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  save();
}
function shellPanel(name, ico, body, cls = '') {
  dialog.className = cls;
  dialog.innerHTML = `<div class="modal-title"><h2 id="dialogTitle">${icon(ico, 20)}${name}</h2><button data-act="dismiss" class="icon" aria-label="닫기">${icon('close')}</button></div>${body}`;
}
function field(label, placeholder) {
  return `<div class="query">${icon('search')}<input type="search" id="query" aria-label="${label}" placeholder="${placeholder}" autocomplete="off"><kbd>Esc</kbd></div><div class="results" id="results"></div>`;
}
function eventList() {
  return events.filter((e) => e.t <= db.last && e.end >= oldest());
}
function eventRow(e) {
  return `<button class="change" data-event="${e.t}"><time>${clock(e.t)}</time><i class="${e.kind}">${icon(e.kind)}</i><span>${e.title}<small>${e.detail}</small></span>${icon('right', 15)}</button>`;
}
function reportText() {
  const data = related();
  const a = state.pick?.[0] ?? left(),
    requestedEnd = state.pick?.[1] ?? state.end,
    b = Math.min(db.last, requestedEnd);
  const alarms = groups.filter(
    (g) => g.start <= b && g.end > a && (state.r === 5 || g.region === state.r || g.kind === 'gpu'),
  );
  const lines = [
    '# 운영 대응 보고서 초안',
    '',
    '- 작성 시각 ' + dateAt(state.now) + ' ' + clock(state.now) + ' KST',
    '- 대상 ' + scopeName() + ' / ' + (state.server >= 0 ? '1' : state.r === 5 ? '400' : '80') + '대',
    '- 관측 구간 ' +
      dateAt(a) +
      ' ' +
      clock(a) +
      ' ~ ' +
      dateAt(requestedEnd) +
      ' ' +
      clock(requestedEnd) +
      ' KST',
    '- 수신 상태 ' + (stale() ? '지연 또는 중단, 마지막 수신 ' + clock(db.last) : '정상'),
    '',
    '## 알람 타임라인',
    '',
  ];
  if (!alarms.length) lines.push('- 구간 내 알람 없음');
  for (const group of alarms) {
    lines.push('### ' + group.title, '');
    for (const rule of group.rules)
      if (rule.t <= b) lines.push('- ' + clock(rule.t) + ' ' + rule.title + ' (' + rule.rule + ')');
    lines.push('');
  }
  lines.push('## 배포 및 이벤트', '');
  const changes = eventList().filter((e) => e.kind !== 'bell' && e.t <= b && e.end >= a);
  for (const e of changes) lines.push('- ' + clock(e.t) + ' ' + e.title + ' · ' + e.detail);
  if (!changes.length) lines.push('- 구간 내 변경 없음');
  lines.push('', '## 지표 요약', '', '| 지표 | 최솟값 | 최댓값 | 마지막 |', '| --- | ---: | ---: | ---: |');
  if (a <= b)
    for (const m of state.rows) {
      let min = Infinity,
        max = -Infinity;
      for (let t = a; t <= b; t++) {
        const v = value(m, t);
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
      lines.push(
        '| ' +
          metrics[m][0] +
          ' (' +
          metrics[m][1] +
          ') | ' +
          fmt(m, min) +
          ' | ' +
          fmt(m, max) +
          ' | ' +
          fmt(m, value(m, b)) +
          ' |',
      );
    }
  if (b < a) lines.push('', '선택 구간에 수신된 데이터가 없어요.');
  lines.push(
    '',
    '## 연관 지표 · ' + metrics[state.ref][0] + ' 기준',
    '',
    data.list.length ? clock(data.a) + ' ~ ' + clock(data.b) + ' KST' : '분석 가능한 구간이 없어요.',
    '',
  );
  for (const { m, r, lag } of data.list.slice(0, 5))
    lines.push(
      '- ' +
        metrics[m][0] +
        ' · r = ' +
        r.toFixed(2) +
        ' · ' +
        (lag === 0 ? '동시' : Math.abs(lag) + '분 ' + (lag > 0 ? '후행' : '선행')),
    );
  lines.push('', '## 대응 기록', '');
  if (!notes.length) lines.push('- 기록 없음');
  for (const n of notes) lines.push('- ' + n.at + ' [' + n.scope + '] ' + n.text.replaceAll('\n', '\n  '));
  lines.push(
    '',
    '## 원인 및 영향',
    '',
    '- 확인한 원인과 영향 범위를 작성해 주세요.',
    '',
    '## 후속 조치',
    '',
    '- [ ] 담당자와 처리 기한을 지정해 주세요.',
    '',
  );
  return lines.join('\n');
}
function downloadReport() {
  const text = $('report').value;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'PulseOps-' + dateAt(state.now) + '-' + clock(state.now).replace(':', '') + '.md';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  $('reportStatus').textContent = '마크다운 파일을 내보냈어요.';
}
function keepNote() {
  const input = $('note');
  const text = input.value.trim();
  if (!text) {
    input.focus();
    return;
  }
  notes.push({
    text,
    scope: scopeName() + (state.pick ? ' · ' + state.pick.map(clock).join('–') : ''),
    at: dateAt(state.now) + ' ' + clock(state.now) + ':' + pad(seconds) + ' KST',
  });
  const saved = write(noteKey, JSON.stringify(notes));
  $('noteNum').textContent = notes.length;
  if (saved && modal === 'add') {
    closePanel();
    toast('대응 노트에 메모를 저장했어요.');
  } else {
    openPanel('notes');
    if (!saved)
      $('storageHint').textContent = '저장소를 사용할 수 없어 이 탭에만 보관해요. 보고서로 내보내 주세요.';
  }
}
const commands = [
  ['add', '대응 메모 추가', 'N', 'note'],
  ['notes', '대응 노트', '', 'book'],
  ['report', '보고서 초안 · 마크다운 내보내기', 'R', 'file'],
  ['servers', '서버 탐색', 'S', 'server'],
  ['metrics', '전체 지표', 'M', 'bars'],
  ['cohort', '클라이언트 · GPU 버전 비교', '', 'grid'],
  ['alerts', '알람 그룹 전체 보기', 'A', 'bell'],
  ['history', '배포 및 변경 이력', 'H', 'history'],
  ['allRelated', '연관 지표 전체 보기', '', 'correlation'],
  ['share', '현재 화면 링크 복사', '', 'link'],
  ['live', '실시간으로 이동', 'L', 'radio'],
  ['expand', '차트 확대 또는 축소', 'F', 'expand'],
  ['theme', '밝은 테마 / 어두운 테마', 'T', 'sun'],
  ['feed', '데이터 수신 상태 · 지연 / 중단 시뮬레이션', '', 'offline'],
  ['help', '키보드 단축키', '?', 'help'],
];
// Only replay view parameters. Never navigate to the path from a pasted link.
function localViewLink(input) {
  const raw = input.trim();
  if (!raw.includes('#t=')) return null;
  try {
    const from = new URL(raw, location.href),
      params = new URLSearchParams(from.hash.slice(1));
    if (!params.has('r') || !params.has('m') || !params.has('w')) return null;
    const local = new URL(location.href);
    local.search = '';
    if (from.searchParams.get('demo') === '1') local.search = '?demo=1';
    else if (['1', '2', '3'].includes(from.searchParams.get('scenario')))
      local.search = '?scenario=' + from.searchParams.get('scenario');
    local.hash = from.hash;
    return local.href;
  } catch {
    return null;
  }
}
function searchResults() {
  const q = $('query').value.trim().toLowerCase().replaceAll(' ', '');
  const match = (...words) => words.join('').toLowerCase().replaceAll(' ', '').includes(q);
  const list = [];
  if (modal === 'palette') {
    if (localViewLink($('query').value))
      list.push(
        '<button data-act="import">' +
          icon('link', 16) +
          '공유한 화면 열기<small>이 기기의 파일 사용</small></button>',
      );
    for (const [act, name, key, ico] of commands)
      if (match(name, act))
        list.push(
          `<button data-act="${act}">${icon(ico, 16)}${name}${key ? '<kbd>' + key + '</kbd>' : ''}</button>`,
        );
    for (const e of eventList()) if (match(e.title)) list.push(eventRow(e));
    metrics.forEach(([name, , color], m) => {
      if (match(name))
        list.push(
          `<button data-select="${m}"><b class="key" style="--tone:var(--${color})"></b>${name}<small>지표</small></button>`,
        );
    });
  }
  for (const r of [5, 0, 1, 2, 3, 4]) {
    const name = regions[r]?.[0] ?? '전체 리전',
      code = regions[r]?.[1] ?? 'ALL';
    if (match(name, code))
      list.push(
        `<button data-scope="${r}">${icon('layers', 16)}${name}<small>${r === 5 ? 400 : 80}대</small></button>`,
      );
  }
  const servers = Array.from({ length: 400 }, (_, i) => ({ s: i, status: db.status(i) }));
  servers.sort((a, b) => b.status - a.status || a.s - b.s);
  for (const { s, status } of servers) {
    const id = serverId(s),
      name = regions[Math.floor(s / 80)][0];
    const desc = stale() ? '미수신' : status ? '이상' : '정상';
    if (match(name, id, desc) || match(id.replace('-', '')))
      list.push(
        `<button data-server="${s}">${icon('server', 16)}<span class="mono">${id}</span>${name}<small class="${stale() ? 'gold' : status ? 'rose' : 'mint'}">${desc}</small></button>`,
      );
  }
  $('results').innerHTML = list.join('') || '<p class="empty">검색 결과가 없어요.</p>';
  moveResult(0, true);
}
let resultIndex = -1;
function moveResult(direction, reset = false) {
  const buttons = $('results').querySelectorAll('button');
  if (!buttons.length) return;
  buttons[resultIndex]?.classList.remove('highlight');
  resultIndex = reset ? 0 : (resultIndex + direction + buttons.length) % buttons.length;
  buttons[resultIndex].classList.add('highlight');
  buttons[resultIndex].scrollIntoView({ block: 'nearest' });
}
function cohort() {
  const t = Math.min(state.pick?.[1] ?? state.end, db.last);
  if (oldest() > 162) return '<p class="empty">최근 24시간에 비교할 배포가 없어요.</p>';
  const ref = clamp(t, 132, 162);
  const compare = t < 132 ? null : ref;
  return `<p class="intro">전체 리전 · ${clock(compare ?? t)} KST · 클라이언트 크래시율</p>
  <div class="gpu"><div><span>GPU</span><span>v1.42.0</span><span>v1.42.1</span><span>차이</span></div>${gpus
    .map((gpu, i) => {
      const before = +value(17 + i, compare ?? t).toFixed(2),
        after = +value(12 + i, compare ?? t).toFixed(2);
      return `<button data-gpu="${i}"><span>${gpu}</span><span>${before.toFixed(2)}%</span><span class="${after > 1 ? 'rose' : ''}">${compare == null ? '–' : after.toFixed(2) + '%'}</span><span>${compare == null ? '–' : (after - before > 0 ? '+' : '') + (after - before).toFixed(2) + '%p'}</span></button>`;
    })
    .join(
      '',
    )}</div><p class="intro">${t < 132 ? '아직 배포 전이에요.' : 'v1.42.1 배포군 10% · ' + (t >= 163 ? '배포 종료 직전 기준이에요.' : 'GPU를 선택하면 두 그룹의 배포 전후 추이를 비교해요.')}</p>`;
}
function openPanel(name, arg = '') {
  const valid = [
    'add',
    'notes',
    'report',
    'history',
    'alerts',
    'cohort',
    'metrics',
    'allRelated',
    'event',
    'servers',
    'palette',
    'help',
    'info',
    'shareText',
  ];
  if (!valid.includes(name)) return;
  if (name === 'event' && !eventList().some((e) => e.t === +arg)) return;
  if (!dialog.open) lastFocus = document.activeElement;
  modal = name;
  modalArg = arg ?? '';
  if (name === 'palette' || name === 'servers') {
    const title = name === 'palette' ? '검색 및 명령' : '서버 탐색';
    shellPanel(
      title,
      'search',
      field(
        title,
        name === 'palette' ? '지표, 서버, 명령 검색 또는 공유 링크 붙여넣기' : '리전 또는 서버 검색 · KR-013',
      ) +
        '<div class="modal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> 이동</span><span><kbd>Enter</kbd> 선택</span></div>',
      'palette',
    );
    $('query').oninput = searchResults;
  } else if (name === 'add' || name === 'notes') {
    const log = notes
      .slice()
      .reverse()
      .map((n) => `<article><small>${esc(n.at)} · ${esc(n.scope)}</small><p>${esc(n.text)}</p></article>`)
      .join('');
    shellPanel(
      name === 'add' ? '메모 추가' : '대응 노트',
      'book',
      `<div class="pad"><p class="context">${clock(state.now)} KST · ${scopeName()} ${state.pick ? ' · ' + state.pick.map(clock).join(' – ') : ''}</p>
      <textarea id="note" aria-label="메모 내용" maxlength="3000" placeholder="확인한 내용이나 조치를 기록하세요."></textarea><div class="modal-foot flush"><small id="storageHint">이 브라우저에 저장해요.</small><button data-act="keep" class="button primary">메모 저장 <span>⌘ ↵</span></button></div></div>
      ${name === 'notes' ? '<div class="log">' + (log || '<p class="empty">아직 대응 기록이 없어요.</p>') + '</div><div class="modal-foot"><button class="button" data-act="report">' + icon('file') + '보고서 초안</button></div>' : ''}`,
    );
  } else if (name === 'report') {
    shellPanel(
      '대응 보고서 초안',
      'file',
      `<div class="pad"><p class="context">Markdown · ${state.pick ? '선택 구간' : '현재 시간 범위'} · 메모 ${notes.length}건</p><textarea id="report" aria-label="마크다운 보고서 내용" spellcheck="false"></textarea><div class="modal-foot flush"><small id="reportStatus">수정한 내용은 다운로드 파일에 반영돼요.</small><button class="button primary" data-act="download">${icon('download')} .md 다운로드</button></div></div>`,
      'large',
    );
    $('report').value = reportText();
  } else if (name === 'history') {
    shellPanel(
      '배포 및 변경 이력',
      'history',
      `<p class="intro">최근 24시간 · KST</p><div class="list">${eventList().reverse().map(eventRow).join('') || '<p class="empty">변경 이력이 없어요.</p>'}</div><div class="modal-foot"><button data-act="cohort" class="button">${icon('grid')}GPU · 버전 비교</button></div>`,
    );
  } else if (name === 'event') {
    const e = events.find((e) => e.t === +arg);
    shellPanel(
      e.title,
      e.kind,
      `<div class="pad"><p class="context">${dateAt(e.t)} · ${clock(e.t)} KST ${e.end <= db.last ? ' ~ ' + clock(e.end) + ' 종료' : ''}</p><h3>${e.detail}</h3></div><div class="modal-foot">${e.kind === 'box' ? '<button data-act="cohort" class="button">GPU · 버전 비교</button>' : ''}<button data-jump="${e.t}" class="button primary">해당 구간 분석 ${icon('right')}</button></div>`,
    );
  } else if (name === 'alerts') {
    const seen = groups.filter((g) => g.start <= db.last && g.end >= oldest());
    shellPanel(
      '알람 그룹',
      'bell',
      '<p class="intro">최근 24시간 · 같은 서비스와 리전에서 연이어 발생한 알람</p><div class="list">' +
        (seen
          .map(
            (g) =>
              `<button class="change" data-group="${g.kind}"><time>${clock(g.start)}</time><span>${g.title}<small>${g.rules
                .filter((a) => a.t <= db.last)
                .map((a) => a.title)
                .join(
                  ' · ',
                )}</small></span><b class="${g.end <= db.last ? 'muted' : 'rose'}">${g.end <= db.last ? '종료' : stale() ? '미확인' : '진행 중'}</b>${icon('right', 14)}</button>`,
          )
          .join('') || '<p class="empty">알람이 없어요.</p>') +
        '</div>',
    );
  } else if (name === 'cohort') {
    shellPanel('GPU · 버전별 비교', 'grid', cohort(), 'large');
  } else if (name === 'metrics') {
    const t = Math.min(db.last, state.end),
      a = Math.min(t - 1, left());
    shellPanel(
      '전체 지표',
      'bars',
      `<p class="intro">${scopeName()} · ${clock(a)} – ${clock(t)} KST · 지표를 선택해 첫 줄에 표시해요.</p><div class="metric-list">${metrics
        .slice(0, 12)
        .map(
          ([name, u, c, , ag], m) =>
            `<button data-select="${m}"><b class="key" style="--tone:var(--${c})"></b><span>${name}<small>${ag}</small></span>${spark(series(m), a, t, m, 110)}<b class="mono">${fmt(m, value(m, t))} ${u}</b></button>`,
        )
        .join(
          '',
        )}</div><div class="modal-foot"><button data-act="cohort" class="button">GPU · 버전 비교 ${icon('right')}</button></div>`,
      'large',
    );
  } else if (name === 'allRelated') {
    const data = related();
    shellPanel(
      '연관 지표',
      'correlation',
      `<p class="intro">${metrics[state.ref][0]} 기준 · ${clock(data.a)} – ${clock(data.b)} KST</p><div class="list">${rankRows(data, 22)}</div><div class="modal-foot"><button data-act="info" class="button">계산 방법</button></div>`,
    );
  } else if (name === 'info') {
    shellPanel(
      '연관 지표 읽는 법',
      'correlation',
      '<div class="pad prose"><h3>같이 움직인 지표를 먼저 보여줘요.</h3><p>선택한 구간과 직전 8분을 포함해 피어슨 상관계수를 계산해요. 최대 10분씩 앞뒤로 옮겨 가장 비슷한 흐름을 찾고, 시간 차이가 작으면 순위에 가산점을 줘요.</p><p>+1에 가까우면 같은 방향, −1에 가까우면 반대 방향으로 움직여요. 선행과 후행은 기준 지표보다 먼저 또는 나중에 움직였다는 뜻이에요. 상관관계만으로 원인을 확정할 수는 없어요.</p><p>차트의 선을 클릭하거나 기준 지표 메뉴에서 비교 대상을 바꾸세요. 선택한 구간이 없으면 오른쪽 끝에서 최대 30분을 비교해요.</p></div>',
    );
  } else if (name === 'help') {
    const shortcuts = [
      ['검색 및 명령', '⌘ K', 'Ctrl K', '/'],
      ['다음 · 이전 항목', 'J', 'K'],
      ['차트로 이동', 'G'],
      ['시각 이동 · 구간 선택', '← →', 'Shift + ← →'],
      ['시간축 이동', 'Alt + ← →'],
      ['확대 · 축소 · 초기화', '+', '−', '0'],
      ['선택 해제 · 닫기', 'Esc'],
      ['실시간 · 차트 확대', 'L', 'F'],
      ['리전 선택', '1 ~ 5'],
      ['지표 · 서버 탐색', 'M', 'S'],
      ['알람 · 변경 이력', 'A', 'H'],
      ['메모 · 보고서', 'N', 'R'],
      ['메모 저장', '⌘ Enter', 'Ctrl Enter'],
      ['테마 · 단축키', 'T', '?'],
    ];
    shellPanel(
      '키보드 단축키',
      'help',
      '<div class="shortcuts">' +
        shortcuts
          .map(
            ([text, ...keys]) =>
              '<div>' + text + '<span>' + keys.map((k) => '<kbd>' + k + '</kbd>').join(' ') + '</span></div>',
          )
          .join('') +
        '</div>',
    );
  } else if (name === 'shareText') {
    shellPanel(
      '현재 화면 링크',
      'link',
      '<div class="pad"><p class="context">링크를 복사해 같은 파일을 연 동료에게 전달하세요.</p><textarea id="shareUrl" readonly aria-label="현재 화면 주소"></textarea></div>',
    );
    $('shareUrl').value = location.href;
  }
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if ($('query')) searchResults();
  ($('query') || $('note') || dialog.querySelector('.modal-title button'))?.focus({ preventScroll: true });
  if ($('shareUrl')) $('shareUrl').select();
  save();
}
async function share() {
  save();
  try {
    await navigator.clipboard.writeText(location.href);
    toast('현재 화면 링크를 복사했어요. 메모는 포함하지 않아요.');
  } catch {
    openPanel('shareText');
  }
}
function run(act, target) {
  const key = focusKey();
  if (!popup.hidden) closeMenu();
  if (act === 'import' && $('query')) {
    const url = localViewLink($('query').value);
    closePanel();
    if (url && url !== location.href) location.assign(url);
    return;
  }
  if (modal === 'palette' || modal === 'servers') closePanel();
  if (act === 'dismiss') {
    closePanel();
    return;
  }
  if (act === 'keep') {
    keepNote();
    return;
  }
  if (act === 'download') {
    downloadReport();
    return;
  }
  if (act === 'home') {
    state.rows = [...initialRows];
    state.ref = initialRows[0];
    state.wide = false;
    setWindow(state.now, defaultRange);
    selectRegion(scenario === 2 || scenario === 3 ? 5 : 0);
    return;
  }
  if (act === 'theme') {
    state.light = !state.light;
    write('theme', state.light ? 'light' : 'dark');
    theme();
    queueDraw();
    save();
  } else if (act === 'feed') feedMenu($('feed'));
  else if (act === 'reconnect') changeFeed('live');
  else if (act === 'share') share();
  else if (act === 'reference') metricMenu(target, 'ref');
  else if (act === 'zoomIn' || act === 'zoomOut') zoom(act === 'zoomIn' ? 0.65 : 1.5);
  else if (act === 'expand') {
    state.wide = !state.wide;
    theme();
    save();
    queueDraw();
  } else if (act === 'live' || act === 'reset') {
    setWindow(state.now, act === 'reset' ? defaultRange : state.span);
    finishGraph();
  } else if (act === 'clear') {
    state.pick = null;
    state.follow = state.end === state.now;
    cursor = null;
    brushUI();
    renderCursor();
    finishGraph();
    queueDraw();
  } else if (act === 'fit' && state.pick) {
    setWindow(state.pick[1], state.pick[1] - state.pick[0], true);
    finishGraph();
  } else if (act === 'demoPlay') {
    demoPlaying = !demoPlaying;
    demoControls();
    scheduleDemo();
  } else if (act === 'demoNext' || act === 'demoPrev') {
    stepDemo(demoStep + (act === 'demoNext' ? 1 : -1));
  } else if (act === 'demoReset') startDemo();
  else if (act === 'demoExit') {
    location.assign(location.pathname + '?scenario=1');
  } else openPanel(act);
  restoreFocus(key);
}
function pauseForInput(e) {
  if (demoPlaying && !e.target.closest('#demo')) {
    demoPlaying = false;
    clearTimeout(demoTimer);
    demoControls();
  }
}
document.addEventListener('pointerdown', pauseForInput);
document.addEventListener('keydown', pauseForInput);
document.addEventListener('click', (e) => {
  const target = e.target.closest('button,a');
  if (target === $('logo')) {
    e.preventDefault();
    run('home');
    return;
  }
  if (!target) return;
  const d = target.dataset;
  if (d.act) {
    run(d.act, target);
    return;
  }
  if (!popup.hidden) closeMenu();
  const key = focusKey();
  if (d.row != null) {
    metricMenu(target, +d.row);
    return;
  }
  if (d.event != null) {
    openPanel('event', d.event);
    return;
  }
  if (d.feed) changeFeed(d.feed);
  if (d.metric != null) {
    if (d.slot === 'ref') {
      state.ref = +d.metric;
      updateRelated();
      save();
      document.querySelector('[data-act=reference]').focus({ preventScroll: true });
    } else putMetric(+d.metric, +d.slot, +d.slot === 0 || state.ref === state.rows[+d.slot]);
  }
  if (d.region != null) selectRegion(+d.region);
  if (d.span) {
    setWindow(state.now, +d.span);
    finishGraph();
  }
  if (d.rank != null) {
    closePanel();
    const m = +d.rank;
    if (!state.rows.includes(m)) putMetric(m, state.ref === state.rows[3] ? 2 : 3, false);
    const el = $('labels').children[state.rows.indexOf(m)];
    el?.animate([{ background: 'var(--teal)' }, { background: 'transparent' }], { duration: 1100 });
    el?.firstElementChild.focus({ preventScroll: true });
  }
  if (d.alarm != null && activeGroup()) openSignal(activeGroup(), +d.alarm);
  if (d.group) {
    closePanel();
    const group = groups.find((g) => g.kind === d.group);
    if (group) openSignal(group);
  }
  if (d.jump) {
    closePanel();
    goEvent(events.find((ev) => ev.t === +d.jump));
  }
  if (d.scope != null) {
    closePanel();
    selectRegion(+d.scope);
  }
  if (d.server != null) {
    closePanel();
    selectRegion(Math.floor(+d.server / 80), +d.server);
  }
  if (d.select != null) {
    closePanel();
    putMetric(+d.select);
  }
  if (d.gpu != null) {
    closePanel();
    const i = +d.gpu;
    state.r = 5;
    state.server = -1;
    state.rows = [10, 12 + i, 17 + i, 2];
    state.ref = 12 + i;
    setWindow(Math.min(state.now, 162), 60);
    refresh();
  }
  restoreFocus(key);
});
$('regions').onpointermove = (e) => {
  const cell = e.target.closest('[data-machine]'),
    tip = $('tip');
  if (!cell) {
    tip.hidden = true;
    return;
  }
  const s = +cell.dataset.machine;
  tip.innerHTML = `<strong>${serverId(s)}</strong> · ${stale() ? '미수신' : db.status(s) ? '이상' : '정상'}<br>DB 가용 ${fmt(1, db.at(0, s, 1))}% · 매치 ${fmt(0, db.at(0, s, 0))}ms`;
  tip.hidden = false;
  tip.style.left = clamp(e.clientX + 14, 8, innerWidth - tip.offsetWidth - 10) + 'px';
  tip.style.top = e.clientY + 16 + 'px';
};
$('regions').onpointerleave = () => ($('tip').hidden = true);
document.addEventListener('pointerdown', (e) => {
  if (!popup.hidden && !popup.contains(e.target) && !menuTarget?.contains(e.target)) closeMenu(false);
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closePanel();
  }
});
dialog.oncancel = (e) => {
  e.preventDefault();
  closePanel();
};
window.addEventListener('resize', () => closeMenu(false));
window.addEventListener('scroll', () => closeMenu(false));
function navigate(container, delta) {
  const choices = [
    ...container.querySelectorAll('button:not(:disabled), [tabindex="0"], textarea, input'),
  ].filter((el) => el.getClientRects().length && el !== dialog);
  const current = choices.indexOf(document.activeElement);
  const idx =
    current < 0
      ? delta === 1
        ? 0
        : choices.length - 1
      : (current + delta + choices.length) % choices.length;
  choices[idx]?.focus();
  choices[idx]?.scrollIntoView({ block: 'nearest' });
}
document.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  const k = e.key.toLowerCase(),
    ctrl = e.metaKey || e.ctrlKey;
  if (!$('popup').hidden) {
    if (k === 'escape') {
      e.preventDefault();
      closeMenu();
      return;
    }
    if (['tab', 'arrowdown', 'arrowup', 'j', 'k'].includes(k)) {
      e.preventDefault();
      navigate(popup, k === 'j' || k === 'arrowdown' || (k === 'tab' && !e.shiftKey) ? 1 : -1);
      return;
    }
  }
  if (ctrl && k === 'enter' && $('note')) {
    e.preventDefault();
    keepNote();
    return;
  }
  if ($('query') && e.target === $('query')) {
    if (k === 'arrowdown' || k === 'arrowup' || (ctrl && ['j', 'k'].includes(k))) {
      e.preventDefault();
      moveResult(k === 'arrowdown' || k === 'j' ? 1 : -1);
    } else if (k === 'enter') {
      e.preventDefault();
      $('results').querySelector('.highlight')?.click();
    } else if (k === 'escape') {
      e.preventDefault();
      closePanel();
    }
    return;
  }
  if (e.target.matches('textarea,input')) return;
  if (dialog.open) {
    if (k === 'j' || k === 'k') {
      e.preventDefault();
      navigate(dialog, k === 'j' ? 1 : -1);
    }
    return;
  }
  if ((ctrl && k === 'k') || k === '/') {
    e.preventDefault();
    run('palette');
    return;
  }
  if (ctrl) return;
  if (e.altKey && !k.startsWith('arrow')) return;
  if (k === 'j' || k === 'k') {
    e.preventDefault();
    navigate($('popup').hidden ? document.querySelector('main') : popup, k === 'j' ? 1 : -1);
    return;
  }
  if (k === 'escape') {
    if (state.pick || cursor != null) run('clear');
    else if (state.wide) run('expand');
    return;
  }
  if (graphKeys(e)) return;
  if (k === 'g') {
    e.preventDefault();
    graph.focus();
    cursor = state.end;
    renderCursor();
    return;
  }
  if (/^[1-5]$/.test(k)) {
    e.preventDefault();
    selectRegion(+k - 1);
    return;
  }
  const action = {
    n: 'add',
    r: 'report',
    a: 'alerts',
    m: 'metrics',
    s: 'servers',
    h: 'history',
    l: 'live',
    f: 'expand',
    t: 'theme',
    '?': 'help',
    '+': 'zoomIn',
    '=': 'zoomIn',
    '-': 'zoomOut',
    0: 'reset',
  }[k];
  if (action) {
    e.preventDefault();
    run(action);
  }
});
const demoScenes = [
  [182, '첫 알람', '서울 리전 · 이상 서버 24대'],
  [188, '알람 묶음', '같은 리전에서 발생한 알람의 시각을 비교해요.'],
  [198, '구간 선택', '03:00 – 03:18 구간에서 매치 대기 시간과 함께 움직인 지표를 찾아요.'],
  [199, '원인 확인', 'DB 가용 커넥션을 기준으로 선행·후행 시간을 비교해요.'],
  [200, '대응 기록', '확인한 수치와 시각을 메모에 남겼어요.'],
  [201, '보고서 초안', '지표와 메모를 확인하고 Markdown으로 내보내세요.'],
];
function demoControls() {
  $('demo').hidden = false;
  const [, title, hint] = demoScenes[demoStep];
  $('demo').innerHTML =
    `<b>DEMO 0${demoStep + 1} / 06</b><strong>${title}</strong><span>${hint}</span><div class="spacer"></div><button class="icon" data-act="demoPrev" aria-label="이전 단계" ${!demoStep ? 'disabled' : ''} style="transform:rotate(180deg)">${icon('right')}</button><button class="icon" data-act="demoPlay" aria-label="${demoPlaying ? '일시 정지' : '재생'}">${icon(demoPlaying ? 'pause' : 'play')}</button><button class="icon" data-act="demoNext" aria-label="다음 단계">${icon('right')}</button><button class="icon" data-act="demoReset" aria-label="처음부터 보기">${icon('reset')}</button><button class="icon" data-act="demoExit" aria-label="데모 종료">${icon('close')}</button>`;
}
function scheduleDemo() {
  clearTimeout(demoTimer);
  if (demoPlaying) demoTimer = setTimeout(() => stepDemo(demoStep + 1), demoStep === 3 ? 6000 : 4400);
}
function demoNote() {
  notes = notes.filter((n) => !n.demo);
  if (demoStep >= 4)
    notes.push({
      demo: true,
      at: dateAt(200) + ' 03:20:00 KST',
      scope: '서울 · 03:00–03:18',
      text:
        '03:02 DB 가용 ' +
        fmt(1, db.at(0, -1, 1, 182)) +
        '%, 03:04 매치 P95 ' +
        fmt(0, db.at(0, -1, 0, 184)) +
        'ms. 서울 서버 24대 확인. 동시 접속자 추이 추적 중.',
    });
}
function stepDemo(index) {
  demoStep = (index + demoScenes.length) % demoScenes.length;
  closePanel(false);
  closeMenu(false);
  cursor = null;
  state.now = demoScenes[demoStep][0];
  state.feed = 'live';
  seconds = 0;
  db.advance(state.now);
  state.r = 0;
  state.server = -1;
  state.rows = [0, 1, 2, 3];
  state.ref = demoStep >= 3 ? 1 : 0;
  setWindow(state.now, demoStep >= 2 ? 30 : 60);
  state.wide = false;
  if (demoStep >= 2) state.pick = [180, 198];
  demoNote();
  if (demoStep === 5) demoPlaying = false;
  demoControls();
  refresh();
  if (demoStep === 4) openPanel('notes');
  if (demoStep === 5) openPanel('report');
  scheduleDemo();
}
function startDemo() {
  demoPlaying = true;
  stepDemo(0);
}
init();
