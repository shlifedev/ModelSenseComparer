'use strict';
const params = new URLSearchParams(location.search),
  isDemo = params.get('demo') === '1';
let w,
  tool = '',
  dir = 0,
  recipe = 0,
  overlay = false,
  powerView = false,
  selected = null,
  pointer = null,
  drag = null,
  clipboard = [],
  undo = [],
  redo = [],
  launchAt = null;
let paused = false,
  speed = 1,
  sound = false,
  ac,
  modalOpen = false,
  toastTimer,
  keys = new Set(),
  oldLevel = -1;
const icons = {
  bolt: '<path fill="currentColor" d="M14 2 4 14h7l-1 8 10-13h-7z"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  play: '<path d="m6 4 13 8-13 8z" fill="currentColor"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3q-1 .3-1 2m0 3h.01"/>',
  menu: '<path d="M3 5h18M3 12h18M3 19h18"/>',
  target: '<circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="5"/><path d="m11 13 9-9m-3-1v4h4"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  focus: '<path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>',
  pulse: '<path d="M2 12h5l3-9 4 18 3-9h5"/>',
  undo: '<path d="M3 10h12a6 6 0 0 1 0 12h-4M9 4l-6 6 6 6" transform="translate(0 -1)"/>',
  redo: '<path d="M21 10H9a6 6 0 0 0 0 12h4m2-18 6 6-6 6" transform="translate(0 -1)"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M15 6V3H3v12h3"/>',
  paste: '<path d="M8 5H5v16h14V5h-3M9 11h6m-6 5h4"/><rect x="8" y="3" width="8" height="4" rx="1"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  erase: '<path d="m3 15 5 5h6l8-8-8-8L3 15Zm4-4 8 8M11 20h11"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  pointer: '<path d="m4 3 16 10-7 1-3 7Z"/>',
};
const icon = (name, n = 20) =>
  '<svg width="' +
  n +
  '" height="' +
  n +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  icons[name] +
  '</svg>';
const cacheImg = new Map();
function img(t) {
  if (!cacheImg.has(t))
    cacheImg.set(t, '<img alt="" src="' + (typeof t === 'number' ? item(t) : iconFor(t)).toDataURL() + '">');
  return cacheImg.get(t);
}
const amount = (n) => (n >= 10000 ? (n / 1000).toFixed(1) + 'k' : n.toLocaleString('en-US'));
const mat = (i, n = '') => '<span class="mat">' + img(+i) + ' ' + (n === '' ? ITEMS[i] : n) + '</span>';
const act = (id, label, cls = '', disabled = false) =>
  '<button class="action ' +
  cls +
  '" data-act="' +
  id +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  label +
  '</button>';
const bar = (p) => '<div class="bar"><div style="width:' + Math.min(100, p * 100) + '%"></div></div>';
const lineUI = (a, b, cls = '') =>
  '<div class="line ' + cls + '"><span>' + a + '</span><span>' + b + '</span></div>';
const heading = (s) => '<h2>' + s + '<button data-act="close" class="close">' + icon('close') + '</button></h2>';
const setHTML = (el, s) => {
  if (el._value !== s) {
    el.innerHTML = s;
    el._value = s;
  }
};
function toast(text) {
  clearTimeout(toastTimer);
  $('toast').hidden = false;
  $('toast').textContent = text;
  toastTimer = setTimeout(() => ($('toast').hidden = true), 2300);
}
function beep(p = 420, d = 0.06) {
  if (!sound) return;
  try {
    ac ??= new AudioContext();
    const osc = ac.createOscillator(),
      gain = ac.createGain();
    osc.frequency.value = p;
    osc.type = 'triangle';
    gain.gain.setValueAtTime(0.09, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + d);
  } catch {
    sound = false;
  }
}
const shortcuts = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'L', 'F'];
const tools = Object.keys(TOOLS);
function buildUI() {
  document
    .querySelectorAll('[data-icon]')
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon, el.id === 'home' ? 17 : 21)));
  let html = '';
  for (let [i, t] of tools.entries()) {
    if (i === 8 || i === 5) html += '<div class="divider"></div>';
    html +=
      '<button id="' +
      t +
      '" class="tool" data-tool="' +
      t +
      '"><small>' +
      shortcuts[i] +
      '</small>' +
      img(t) +
      TOOLS[t][0] +
      (t === 'rocket' ? '<i>' + icon('lock', 13) + '</i>' : '') +
      '</button>';
  }
  $('dock').innerHTML =
    html +
    '<div class="divider"></div><button class="tool" id="erase" data-tool="erase"><small>X</small>' +
    icon('erase', 28) +
    '철거</button>';
  document
    .querySelectorAll('[data-tool]')
    .forEach((el) => (el.onclick = () => choose(tool === el.id ? '' : el.id)));
  for (let [id, fn] of Object.entries({
    speed: () => {
      speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
      $('speed').textContent = speed + '×';
    },
    pause: togglePause,
    sound: () => {
      sound = !sound;
      $('sound').innerHTML = icon(sound ? 'sound' : 'mute');
      $('sound').dataset.tip = sound ? '효과음 끄기' : '효과음 켜기';
      beep();
    },
    menu: menu,
    help: help,
    resources: stocks,
    power: () => {
      powerView = !powerView;
      $('power').classList.toggle('active', powerView);
      toast(powerView ? '청록색 원 안에 전력이 공급돼요' : '전력망 숨김');
    },
    home: home,
    zoom: () => viewZoom(1 / camera.z),
    plus: () => viewZoom(1.18),
    minus: () => viewZoom(1 / 1.18),
    overlay: () => {
      overlay = !overlay;
      if (overlay) {
        selected = null;
        inspect();
      }
      $('overlay').classList.toggle('active', overlay);
      $('legend').hidden = !overlay;
      minimap();
    },
    undo: () => historyEdit(false),
    redo: () => historyEdit(true),
    copy: () => choose(tool === 'copy' ? '' : 'copy'),
    paste: () => choose('paste'),
    objective: goals,
    task: goals,
  }))
    $(id).onclick = fn;
  for (let k of ['lack', 'jam', 'power']) {
    const el = document.createElement('button');
    el.innerHTML = '<span class="dot"></span>' + states[k][0] + '<b id="count-' + k + '"></b>';
    el.style.color = states[k][1];
    el.dataset.tip = '클릭하면 다음 위치로 이동해요';
    let cursor = 0;
    el.onclick = () => {
      const list = issues[k];
      if (!list.length) return toast('해당하는 설비가 없어요');
      const b = list[cursor++ % list.length];
      camera.x = cx(b);
      camera.y = cy(b);
      project();
      minimap();
    };
    $('legend').append(el);
  }
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest('[data-tip],[data-tool]');
    if (!el) return;
    const t = el.dataset.tool,
      a = TOOLS[t];
    showTip(
      el,
      a
        ? '<strong>' +
            a[0] +
            '</strong>　' +
            (a[2] ? a[2] + ' kW' : t === 'gen' ? '+300 kW' : '') +
            '<br>' +
            a[3] +
            (t === 'rocket' && w.research < 100 ? '<br>발사대 연구가 필요해요.' : '')
        : el.dataset.tip || '드래그한 영역의 설비를 철거해요. 재료는 공용 창고로 옮겨요.',
    );
  });
  document.addEventListener('pointerout', (e) => {
    if (e.target.closest('[data-tip],[data-tool]')) $('tooltip').hidden = true;
  });
  $('shade').onclick = (e) => {
    if (e.target === $('shade')) closeModal();
  };
  $('modal').onclick = (e) => {
    const a = e.target.closest('[data-act]');
    if (a) modalAction(a.dataset.act);
  };
  $('inspector').onclick = (e) => {
    const a = e.target.closest('[data-act]');
    if (a) inspectAction(a.dataset.act);
  };
  togglePause(false);
  choose('');
}
function showTip(el, msg) {
  const tip = $('tooltip'),
    r = el.getBoundingClientRect();
  tip.hidden = false;
  tip.innerHTML = msg;
  tip.style.left =
    Math.max(8, Math.min(W - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
  tip.style.top = (r.top > H / 2 ? r.top - tip.offsetHeight - 10 : r.bottom + 10) + 'px';
}
function togglePause(value) {
  paused = typeof value === 'boolean' ? value : !paused;
  $('pause').innerHTML = icon(paused ? 'play' : 'pause', 17);
  $('pause').dataset.tip = (paused ? '재개' : '일시 정지') + ' · Space';
  $('pauseBadge').hidden = !paused;
}
function home() {
  Object.assign(
    camera,
    w.list.length > 1000 && w.at(32, -1)?.t === 'gen' ? { x: 34, y: 0, z: 0.62 } : { x: 0.35, y: -0.22, z: 1 },
  );
  project();
  minimap();
}
function nextAction() {
  const any = (t, r) => w.machines.find((b) => b.t === t && (!r || b.r === r));
  switch (oldLevel) {
    case 0:
      return [any('assembler', 5), 'assembler', '기어 조립기'];
    case 1:
      return [any('assembler', 6) || any('assembler'), 'assembler', '조립기'];
    case 2:
      return [any('lab'), 'lab', '연구소'];
    case 3:
      return [any('assembler', 7), 'assembler', '엔진 조립기'];
    default:
      return [any('rocket'), 'rocket', '발사대'];
  }
}
function targets() {
  return [
    [
      '기어 생산',
      w.made[5],
      30,
      '조립기에서 기어 생산을 확인하세요.',
      '가동 중인 조립기를 클릭해 철판 투입과 기어 출력을 확인하세요.',
    ],
    [
      '전자 회로 생산',
      w.made[6],
      60,
      '조립기에서 전자 회로를 선택하고 철판과 구리판을 넣으세요.',
      '기어 조립기를 전자 회로로 바꾼 뒤 아래쪽 구리판 상자에서 집게 팔로 연결하세요. 별도 조립기를 놓고 분배기로 철판을 나눠도 돼요.',
    ],
    [
      '엔진 연구',
      w.research,
      60,
      '연구소를 설치하고 전자 회로를 공급하세요.',
      '전력 범위 안에 연구소를 놓으세요. 전자 회로를 벨트나 집게 팔로 넣거나 창고에서 보충하면 연구가 시작돼요.',
    ],
    [
      '발사대 연구',
      w.research - 60,
      40,
      '조립기에서 기어와 회로로 엔진을 만들어 연구소에 공급하세요.',
      '엔진 조립기에 기어 2개와 전자 회로 1개를 공급하세요. 엔진 40개를 연구하면 발사대가 열려요.',
    ],
    [
      '로켓 조립',
      w.parts,
      60,
      '발사대를 짓고 엔진과 전자 회로를 공급하세요.',
      '부품 하나에 엔진과 전자 회로가 각각 2개씩 필요해요. 전력이 부족하면 발전기를 추가하세요.',
    ],
    [
      w.launched ? '궤도 진입 성공' : '로켓 발사',
      +w.launched,
      1,
      w.launched ? '목표를 모두 달성했어요. 공장을 계속 확장하세요.' : '발사대를 클릭한 뒤 로켓을 발사하세요.',
      '로켓 부품 60개를 조립하면 발사대에서 발사를 시작해요.',
    ],
  ];
}
function objective() {
  let tasks = targets(),
    k = tasks.findIndex((a) => a[1] < a[2]);
  if (k < 0) k = 5;
  if (k !== oldLevel) {
    if (oldLevel >= 0 && oldLevel < k) {
      toast('목표 달성 · ' + tasks[oldLevel][0]);
      beep(820, 0.24);
    }
    oldLevel = k;
  }
  let [title, n, max, txt] = tasks[k];
  if (k === 1) {
    const b = w.machines.find((b) => b.t === 'assembler' && b.r === 6);
    if (!b) txt = '조립기를 클릭해 전자 회로를 고르세요.';
    else if (b.inv[4] < 2) txt = '조립기에서 창고 보충을 눌러 구리판을 가져오세요.';
    else if (!b.inv[3]) txt = '철판 벨트를 회로 조립기에 연결하세요.';
    else txt = '회로를 담은 상자 옆에 연구소를 지으세요.';
  }
  if (k === 2 && w.machines.some((b) => b.t === 'lab')) txt = '연구소에 회로를 연결하거나 창고 보충을 누르세요.';
  $('level').textContent = String(k + 1).padStart(2, '0') + ' / 06';
  setHTML(
    $('task'),
    '<div class="title">' +
      title +
      '<small><b>' +
      n +
      '</b> / ' +
      max +
      '</small></div>' +
      bar(n / max) +
      '<p>' +
      txt +
      '</p>',
  );
  $('rocket').classList.toggle('locked', w.research < 100);
  $('rocket').querySelector('i').hidden = w.research >= 100;
}
function hud() {
  const stock = w.stock();
  setHTML($('resources'), [3, 4, 5, 6].map((i) => '<span>' + img(i) + amount(stock[i]) + '</span>').join(''));
  setHTML($('watts'), '<strong>' + amount(w.need) + '</strong><span> / ' + amount(w.supply) + ' kW</span>');
  $('usage').style.width = Math.min(100, (w.need / (w.supply || 1)) * 100) + '%';
  $('usage').style.background = $('power').style.color = w.ratio < 1 ? '#ff8971' : '#59e7b9';
  objective();
  inspect();
  minimap();
}
function guide() {
  const txt =
    tool === 'copy'
      ? '영역 드래그　·　복사'
      : tool === 'paste'
        ? '클릭　·　붙여넣기'
        : tool === 'erase'
          ? '드래그　·　철거'
          : tool === 'belt'
            ? '드래그　·　벨트 설치'
            : '클릭　·　설치';
  const key = (k, t) => '<span><kbd>' + k + '</kbd>' + t + '</span>';
  $('guide').innerHTML = tool
    ? '<strong>' +
      (tool === 'copy'
        ? '영역 복사'
        : tool === 'paste'
          ? '블루프린트'
          : tool === 'erase'
            ? '철거'
            : TOOLS[tool][0] + ' ' + ['→', '↓', '←', '↑'][dir]) +
      '</strong>' +
      txt +
      (tool === 'copy' || tool === 'erase' ? '' : key('R', '회전')) +
      key('Esc', '취소')
    : key('드래그', '지도 이동') +
      key('휠', '확대·축소') +
      key('Q', '스포이드') +
      key('R', '회전') +
      key('우클릭', '철거');
  $('undo').disabled = !undo.length;
  $('redo').disabled = !redo.length;
  $('paste').disabled = !clipboard.length;
  for (let el of document.querySelectorAll('[data-tool],#copy,#paste'))
    el.classList.toggle('active', el.id === tool);
  canvas.style.cursor = tool ? 'crosshair' : 'grab';
}
function choose(t, r = 0) {
  if (t === 'rocket' && w.research < 100) {
    goals();
    return;
  }
  if (t === 'paste' && !clipboard.length) {
    toast('먼저 복사할 영역을 드래그하세요');
    return;
  }
  drag = null;
  tool = t;
  recipe = r;
  selected = null;
  inspect();
  guide();
  $('tooltip').hidden = true;
}
function openModal(html) {
  drag = null;
  keys.clear();
  $('tooltip').hidden = true;
  modalOpen = true;
  $('shade').hidden = false;
  $('modal').innerHTML = html;
}
function closeModal() {
  modalOpen = false;
  $('shade').hidden = true;
}
function goals() {
  const [b, t, label] = nextAction();
  openModal(
    heading('로켓 발사 계획') +
      targets()
        .map(([t, n, m], k) =>
          lineUI(
            k + 1 + '.　' + t,
            n >= m ? '완료' : Math.max(0, n) + ' / ' + m,
            n >= m ? 'done' : oldLevel === k ? 'current' : '',
          ),
        )
        .join('') +
      '<h3>다음 작업</h3><p>' +
      targets()[oldLevel][4] +
      '</p>' +
      act('goto', label + (b ? ' 보기' : ' 설치'), 'wide primary') +
      act('help', '조작법과 생산 흐름', 'wide'),
  );
}
function stocks() {
  const all = w.stock();
  openModal(
    heading('공장 재고') +
      '<p>벨트와 기계, 상자를 모두 합한 수량이에요. 오른쪽은 공용 창고와 상자에서 바로 꺼낼 수 있는 수량이에요.</p>' +
      ITEMS.slice(1)
        .map((s, j) => {
          let i = j + 1,
            stored = w.machines.reduce((n, b) => n + (b.t === 'box' ? b.inv[i] : 0), w.reserve[i]);
          return lineUI(mat(i), amount(all[i]) + '　 /　' + amount(stored));
        })
        .join('') +
      '<p>설비를 클릭하고 창고 보충을 누르면 필요한 재료를 가져와요. 철거한 설비의 물품은 공용 창고에 보관해요.</p>',
  );
}
function menu() {
  openModal(
    heading('공장 메뉴') +
      act('save', '현재 공장 저장', 'wide primary') +
      act('load', '저장한 공장 불러오기', 'wide') +
      act('help', '조작법과 생산 흐름', 'wide') +
      act('goals', '로켓 발사 계획', 'wide') +
      act('new', '새 공장 시작', 'wide') +
      '<p>저장 위치는 이 브라우저예요. 메뉴를 연 동안 시뮬레이션은 멈춰요.</p>',
  );
}
function help() {
  openModal(
    heading('조작법') +
      [
        ['지도 이동', '드래그 / WASD / 휠 클릭 드래그'],
        ['확대 · 축소', '휠 / + / −'],
        ['설비 선택 · 취소', '클릭 / Esc'],
        ['설치 · 벨트 연결', '숫자 키 / 드래그'],
        ['회전 · 스포이드', 'R / Q 또는 휠 클릭'],
        ['철거', 'X / 우클릭 드래그'],
        ['영역 복사 · 붙여넣기', 'Ctrl C / Ctrl V'],
        ['실행 취소 · 다시 실행', 'Ctrl Z / Ctrl Y'],
        ['병목 보기 · 일시 정지', 'B / Space'],
      ]
        .map((r) => lineUI(...r))
        .join('') +
      '<h3>생산 흐름</h3><p>광맥 위 채굴기 → 제련로 → 조립기 → 연구소 → 발사대</p><p>노란 출구 바로 앞에 벨트를 놓으세요. 벨트 끝을 기계로 향하게 하거나 사이에 집게 팔을 놓으면 재료가 들어가요. 설비 설치 비용은 없어요.</p><p>발전기와 전봇대는 12칸 안에서 연결되고 주변 6칸에 전력을 공급해요. 상단 전력 표시를 누르면 범위가 보여요.</p>' +
      act('goals', '발사 계획 보기', 'wide'),
  );
}
function modalAction(a) {
  if (a === 'goals') return goals();
  if (a === 'help') return help();
  if (a === 'new')
    return openModal(
      heading('새 공장 시작') +
        '<p>저장하지 않은 진행 상황이 사라져요. 새 공장을 시작할까요?</p><div class="row">' +
        act('close', '취소') +
        act('reset', '시작', 'primary') +
        '</div>',
    );
  closeModal();
  if (a === 'goto') {
    const [b, t] = nextAction();
    if (!b) {
      choose(t, oldLevel === 3 ? 7 : oldLevel === 1 ? 6 : 0);
      return;
    }
    choose('');
    selected = b;
    camera.x = cx(b);
    camera.y = cy(b);
    project();
    inspect();
    minimap();
  }
  if (a === 'save') {
    try {
      localStorage.setItem('bf-1', w.save());
      toast('공장을 저장했어요');
    } catch {
      toast('저장 공간이 부족하거나 저장이 차단됐어요');
    }
  }
  if (a === 'load' || a === 'reset') {
    try {
      if (a === 'load') {
        const raw = localStorage.getItem('bf-1');
        if (!raw) return toast('저장된 공장이 없어요');
        w = World.load(raw);
      } else w = starter();
      oldLevel = -1;
      undo = [];
      redo = [];
      launchAt = null;
      terrain = '';
      choose('');
      home();
      hud();
      toast(a === 'load' ? '저장한 공장을 불러왔어요' : '새 공장을 시작했어요');
    } catch {
      toast('저장 데이터를 읽지 못했어요');
    }
  }
}
function inspect() {
  const box = $('inspector'),
    b = selected;
  box.hidden = !b;
  $('overview').hidden = !!b;
  if (!b) return;
  const t = b.t,
    r = request(b, w);
  let st = tracks(t) ? (jammed(b) ? 'jam' : b.t === 'tunnel' && !b.pair ? 'lack' : 'run') : status(b, w);
  let [msg, col] = states[st];
  if (t === 'tunnel' && !b.pair) msg = '반대쪽 입구 필요';
  if (t === 'box') msg = '보관 중';
  let html =
    heading(img(t) + TOOLS[t][0]) +
    lineUI(
      '<span style="color:' + col + '">● ' + msg + '</span>',
      TOOLS[t][2] ? TOOLS[t][2] + ' kW' : t === 'gen' ? '+300 kW' : '',
    ) +
    '<p>' +
    TOOLS[t][3] +
    '</p>';
  if (t === 'arm' && st === 'jam')
    html +=
      '<p>' +
      (b.target ? '앞쪽 설비의 레시피와 남은 공간을 확인하세요.' : '화살표 앞에 받는 설비를 놓으세요.') +
      '</p>';
  if (st === 'off') html += '<p>발전기와 연결된 전봇대를 6칸 안에 놓으세요.</p>';
  if (st === 'power') html += '<p>전력 공급률 ' + Math.floor(w.ratio * 100) + '% · 발전기를 추가하세요.</p>';
  if (t === 'assembler') {
    html += '<h3>레시피 선택</h3>';
    for (let i of [5, 6, 7]) {
      const locked = i === 7 && w.research < 60;
      html += act(
        'rec' + i,
        mat(i) +
          (locked
            ? '엔진 연구 필요'
            : Object.entries(REC[i].cost)
                .map(([j, v]) => mat(j, v))
                .join('')),
        'wide ' + (b.r === i ? 'active' : ''),
        locked,
      );
    }
  }
  if (t === 'rocket') {
    html +=
      lineUI('로켓 부품', w.parts + ' / 60') +
      bar(w.parts / 60) +
      act('launch', w.launched ? '발사 완료' : '로켓 발사', 'wide primary', w.parts < 60 || w.launched || !b.on);
  }
  if (t === 'lab')
    html +=
      lineUI(
        w.research < 60 ? '엔진 연구' : '발사대 연구',
        w.research < 60 ? w.research + ' / 60' : w.research - 60 + ' / 40',
      ) + bar(w.research < 60 ? w.research / 60 : (w.research - 60) / 40);
  if (['miner', 'furnace', 'assembler', 'lab', 'rocket'].includes(t) && r && st !== 'done') {
    const time = t === 'miner' ? 24 : t === 'lab' ? 60 : REC[r].time;
    const cost = t === 'lab' ? { [r]: 1 } : REC[r]?.cost || {};
    html += '<h3>' + (t === 'lab' ? '연구 재료' : ITEMS[r] + ' 생산') + '</h3>';
    for (let i in cost)
      html += lineUI(
        mat(i),
        '<span style="color:' +
          (b.inv[i] < cost[i] ? '#ffbe42' : '#62deae') +
          '">' +
          b.inv[i] +
          ' / ' +
          cost[i] +
          '</span>',
      );
    if (t !== 'lab') html += bar(b.p / time);
  }
  let items = [...b.inv];
  if (b.hand) items[b.hand]++;
  for (let l of b.slots) for (let s of l) if (s.i) items[s.i]++;
  let inv = items
    .map((n, i) => (n && i ? mat(i, n) : ''))
    .filter(Boolean)
    .join('');
  if (inv || t === 'box') html += '<h3>보유 아이템</h3><div class="row">' + (inv || '비어 있음') + '</div>';
  html += '<div class="row">';
  if (['furnace', 'assembler', 'lab', 'rocket'].includes(t) && st !== 'done') html += act('fill', '창고 보충');
  if (['miner', 'assembler', 'furnace', 'box'].includes(t)) html += act('collect', '출력 회수');
  html +=
    '</div><div class="row">' +
    act('rotate', '회전 R') +
    act('pick', '복제 Q') +
    act('remove', '철거', 'red') +
    '</div>';
  setHTML(box, html);
}
function inspectAction(a) {
  const b = selected;
  if (!b) return;
  if (a === 'close') {
    selected = null;
    inspect();
    return;
  }
  if (a === 'pick') return eyedrop(b);
  if (a === 'rotate') rotateAt(b);
  if (a === 'remove') change([b], []);
  if (a.startsWith('rec')) {
    const r = +a.slice(3);
    if (r === b.r) return;
    const s = { ...spec(b), r };
    change([b], [s]);
    selected = w.at(s.x, s.y);
  }
  if (a === 'fill' || a === 'collect') {
    const n = w.transfer(b, a === 'collect');
    toast(
      n
        ? (a === 'fill' ? '재료 보충 ' : '공용 창고로 이동 ') + n + '개'
        : a === 'fill'
          ? '창고에 재료가 없거나 투입구가 가득 찼어요'
          : '회수할 출력이 없어요',
    );
  }
  if (a === 'launch' && w.parts === 60 && !w.launched && b.on) {
    camera.x = cx(b);
    camera.y = cy(b);
    project();
    w.launched = true;
    launchAt = { ...spec(b), start: performance.now() };
    selected = null;
    beep(165, 0.9);
    setTimeout(() => {
      if (!launchAt) return;
      launchAt = null;
      openModal(
        heading('궤도 진입 성공') +
          '<p>로켓 부품 60개를 조립하고 발사를 마쳤어요.</p>' +
          lineUI('공장 가동 시간', Math.floor(w.tick / 1800) + '분') +
          lineUI('전체 생산량', amount(w.made.reduce((a, b) => a + b, 0)) + '개') +
          act('close', '계속 플레이', 'wide primary'),
      );
    }, 3500);
  }
  hud();
}
function allowed(s) {
  if (s.t === 'miner' && !mineral(s)) return false;
  if ((s.t === 'rocket' && w.research < 100) || (s.t === 'assembler' && s.r === 7 && w.research < 60))
    return false;
  for (let x = 0; x < size(s); x++)
    for (let y = 0; y < size(s); y++) {
      let a = w.at(s.x + x, s.y + y);
      if (a && !(a.t === 'belt' && tracks(s.t))) return false;
    }
  return Math.abs(s.x) < 30000 && Math.abs(s.y) < 30000;
}
function rebuild() {
  w.rebuild();
  terrain = '';
  selected = null;
  guide();
  hud();
}
function change(old, list, record = true) {
  if (!old.length && !list.length) return;
  if (record) {
    undo.push({ from: old.map(spec), to: list.map(spec) });
    if (undo.length > 100) undo.shift();
    redo = [];
  }
  const keep = new Map(old.map((b) => [key(b.x, b.y), b]));
  const same = new Set();
  for (let s of list) {
    let b = keep.get(key(s.x, s.y));
    if (!b || b.t !== s.t || (s.t === 'assembler' && s.r !== b.r)) continue;
    b.d = s.d;
    same.add(s);
    keep.delete(key(s.x, s.y));
  }
  for (let b of keep.values()) w.remove(b);
  for (let s of list) if (!same.has(s)) w.add(s);
  rebuild();
  beep(list.length ? 480 : 230);
}
function historyEdit(forward) {
  let a = (forward ? redo : undo).pop();
  if (!a) return;
  (forward ? undo : redo).push(a);
  const from = forward ? a.from : a.to,
    to = forward ? a.to : a.from;
  change(from.map((s) => w.at(s.x, s.y)).filter(Boolean), to, false);
  toast(forward ? '다시 실행' : '실행 취소');
}
function place(list) {
  if (!list.every(allowed)) {
    toast(
      list.some((b) => b.t === 'miner' && !mineral(b)) ? '채굴기는 광맥 위에 놓으세요' : '빈 공간에 설치하세요',
    );
    beep(180);
    return;
  }
  let old = [];
  for (let s of list) {
    const b = w.at(s.x, s.y);
    if (b) old.push(b);
    if (s.t === 'miner') s.r = mineral(s);
  }
  change(old, list);
  if (list.length === 1 && ['assembler', 'lab', 'rocket'].includes(list[0].t)) {
    const s = list[0];
    choose('');
    selected = w.at(s.x, s.y);
    inspect();
  }
}
function eyedrop(b) {
  if (!b) return;
  dir = b.d;
  choose(b.t, b.r);
  beep(570);
}
function rotateAt(b) {
  if (!b) return;
  const keep = selected === b;
  change([b], [{ ...spec(b), d: (b.d + 1) % 4 }]);
  if (keep) {
    selected = b;
    inspect();
  }
}
function rotate() {
  if (tool === 'paste') {
    const h = Math.max(...clipboard.map((s) => s.y + size(s)));
    clipboard = clipboard.map((s) => ({ ...s, x: h - s.y - size(s), y: s.x, d: (s.d + 1) % 4 }));
  } else if (!tool) rotateAt(selected || (pointer && w.at(pointer.x, pointer.y)));
  else dir = (dir + 1) % 4;
  guide();
}
function area(a, b) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 };
}
function copyArea(r) {
  const a = w.list.filter((b) => b.x < r.x + r.w && b.x + size(b) > r.x && b.y < r.y + r.h && b.y + size(b) > r.y);
  if (!a.length) {
    toast('복사할 설비가 없어요');
    return;
  }
  const x = Math.min(...a.map((b) => b.x)),
    y = Math.min(...a.map((b) => b.y));
  clipboard = a.map((b) => ({ ...spec(b), x: b.x - x, y: b.y - y }));
  choose('paste');
  toast(a.length + '개 복사 · R 회전 후 클릭해서 설치하세요');
}
function direction(a, b) {
  return a.x < b.x ? 0 : a.x > b.x ? 2 : a.y < b.y ? 1 : 3;
}
function preview() {
  const { x, y } = pointer;
  if (tool === 'paste') return clipboard.map((s) => ({ ...s, x: x + s.x, y: y + s.y }));
  if (drag?.mode === 'belt') {
    const a = drag.cells;
    return a.map((p, i) =>
      emptySpec(
        'belt',
        p.x,
        p.y,
        a.length === 1 ? dir : i === a.length - 1 ? direction(a[i - 1], p) : direction(p, a[i + 1]),
      ),
    );
  }
  const s = emptySpec(tool, x, y, dir, recipe);
  if (tool === 'miner') s.r = mineral(s);
  return [s];
}
function cursor(e) {
  const p = atScreen(e.clientX, e.clientY);
  pointer = { x: Math.floor(p.x), y: Math.floor(p.y), px: e.clientX, py: e.clientY };
}
function stretch(e) {
  cursor(e);
  if (!drag) return;
  const dx = e.clientX - drag.start.px,
    dy = e.clientY - drag.start.py;
  if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
  if (drag.mode === 'pan' && drag.moved) {
    camera.x = drag.x - dx / unit;
    camera.y = drag.y - dy / unit;
    project();
    return;
  }
  if (drag.mode === 'belt' || drag.mode === 'erase') {
    let { x, y } = drag.last;
    while (x !== pointer.x || y !== pointer.y) {
      if (Math.abs(pointer.x - x) >= Math.abs(pointer.y - y)) x += Math.sign(pointer.x - x);
      else y += Math.sign(pointer.y - y);
      if (drag.mode === 'erase') {
        let b = w.at(x, y);
        if (b) drag.set.add(b);
      } else {
        let k = drag.cells.findIndex((p) => p.x === x && p.y === y);
        if (k >= 0) drag.cells.length = k + 1;
        else drag.cells.push({ x, y });
      }
    }
    drag.last = pointer;
  }
}
function bind() {
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    cursor(e);
    canvas.setPointerCapture(e.pointerId);
    const b = w.at(pointer.x, pointer.y);
    let mode =
      e.button === 1 || e.altKey
        ? 'pan'
        : e.button === 2 || tool === 'erase'
          ? 'erase'
          : tool === 'copy'
            ? 'copy'
            : tool === 'belt'
              ? 'belt'
              : tool
                ? 'place'
                : 'pan';
    drag = {
      start: pointer,
      last: pointer,
      button: e.button,
      mode,
      x: camera.x,
      y: camera.y,
      cells: [pointer],
      set: new Set(b ? [b] : []),
      moved: false,
    };
    if (mode === 'pan') canvas.style.cursor = 'grabbing';
  };
  canvas.onpointermove = stretch;
  canvas.onpointerleave = () => {
    if (!drag) pointer = null;
  };
  canvas.onpointercancel = () => {
    drag = null;
    guide();
  };
  canvas.onpointerup = (e) => {
    if (!drag) return;
    stretch(e);
    const { mode, moved, button, start, set } = drag,
      b = w.at(pointer.x, pointer.y);
    let list = mode === 'belt' || mode === 'place' ? preview() : [];
    drag = null;
    if (mode === 'pan' && !moved) {
      if (button === 1) eyedrop(b);
      else {
        selected = b || null;
        inspect();
        if (!b && ore(pointer.x, pointer.y)) toast(ITEMS[ore(pointer.x, pointer.y)] + ' 광맥 · 채굴기 [3]');
      }
    }
    if (mode === 'erase') {
      if (!set.size && button === 2) choose('');
      else change([...set], []);
    }
    if (mode === 'copy') copyArea(area(start, pointer));
    if (list.length) place(list);
    guide();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    if (!drag) viewZoom(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
    cursor(e);
  };
  mini.onpointerdown = (e) => {
    let r = mini.getBoundingClientRect();
    camera.x = mapX + (((e.clientX - r.left) / r.width - 0.5) * mini.width) / mapUnit;
    camera.y = mapY + (((e.clientY - r.top) / r.height - 0.5) * mini.height) / mapUnit;
    project();
    minimap();
  };
  window.onresize = resize;
  window.onblur = () => {
    keys.clear();
    drag = null;
    pointer = null;
  };
  window.onkeyup = (e) => keys.delete(e.code);
  window.onkeydown = (e) => {
    if (modalOpen) {
      if (e.code === 'Escape') closeModal();
      return;
    }
    if (e.repeat) return;
    const mod = e.ctrlKey || e.metaKey,
      k = e.code,
      a = shortcuts.findIndex((s) => 'Digit' + s === k || 'Key' + s === k);
    if (mod) {
      if (!['KeyC', 'KeyV', 'KeyZ', 'KeyY', 'KeyS'].includes(k)) return;
      e.preventDefault();
      if (k === 'KeyC') choose('copy');
      if (k === 'KeyV') choose('paste');
      if (k === 'KeyZ' || k === 'KeyY') historyEdit(k === 'KeyY' || e.shiftKey);
      if (k === 'KeyS') modalAction('save');
      return;
    }
    keys.add(k);
    if (k === 'Space') {
      e.preventDefault();
      togglePause();
    }
    if (k === 'Escape') {
      choose('');
      $('tooltip').hidden = true;
    }
    if (k === 'Home') home();
    if (k === 'KeyB') $('overlay').click();
    if (k === 'KeyH') help();
    if (k === 'KeyX') choose('erase');
    if (k === 'KeyQ') eyedrop(selected || (pointer && w.at(pointer.x, pointer.y)));
    if (k === 'KeyR') rotate();
    if (k === 'Equal' || k === 'Minus') viewZoom(k === 'Equal' ? 1.18 : 1 / 1.18);
    if (a >= 0) choose(tools[a]);
  };
}
function move(dt) {
  const x = +keys.has('KeyD') - keys.has('KeyA'),
    y = +keys.has('KeyS') - keys.has('KeyW');
  if ((x || y) && !drag) {
    camera.x += (dt * x * 0.58) / unit;
    camera.y += (dt * y * 0.58) / unit;
    project();
    if (pointer) cursor({ clientX: pointer.px, clientY: pointer.py });
  }
}
function loop() {
  let last = performance.now(),
    lastHud = 0,
    lastFps = last,
    acc = 0;
  function frame(now) {
    const dt = Math.min(250, now - last);
    last = now;
    if (!modalOpen) {
      move(dt);
      if (!paused) {
        acc += ((dt * TICKS) / 1000) * speed;
        while (acc >= 1) {
          w.step();
          acc--;
        }
      }
    }
    draw(w.phase + Math.min(0.999, (w.clock + acc * Math.min(w.need, w.supply)) / (w.need || 1)));
    if (now - lastHud > 240) {
      hud();
      lastHud = now;
    }
    if (now - lastFps >= 1000) {
      if (isDemo)
        $('stats').textContent =
          'DEMO  ·  ' +
          Math.round((frameCount * 1000) / (now - lastFps)) +
          ' FPS\n아이템 ' +
          w.nodes.filter((s) => s.i).length.toLocaleString() +
          '개\n동력 설비 ' +
          w.consumers.length.toLocaleString() +
          '대';
      frameCount = 0;
      lastFps = now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
async function verify() {
  window.__verify = { done: false, checks: [] };
  document.body.style.overflow = 'auto';
  document.body.innerHTML =
    '<section id="verify" class="panel"><h2>벨트포지 시뮬레이션 검증</h2><table><thead><tr><th>검사</th><th>측정값</th><th>기대값</th><th>결과</th></tr></thead><tbody id="rows"></tbody></table><h3 id="summary">검사 중…</h3></section>';
  const checks = window.__verify.checks;
  for (let fn of [
    ...['straight', 'curve', 'merge', 'split', 'tunnel'].map((t) => () => throughput(t)),
    conservation,
    replay,
  ]) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    let a;
    try {
      a = fn();
    } catch (e) {
      a = { name: '오류', pass: false, measured: e.message, expected: '정상 실행' };
    }
    checks.push(a);
    $('rows').insertAdjacentHTML(
      'beforeend',
      '<tr><td>' +
        a.name +
        '</td><td>' +
        a.measured +
        '</td><td>' +
        a.expected +
        '</td><td style="color:' +
        (a.pass ? '#57e4b0' : '#ff735c') +
        '">' +
        (a.pass ? 'PASS' : 'FAIL') +
        '</td></tr>',
    );
  }
  $('summary').textContent = checks.filter((a) => a.pass).length + ' / ' + checks.length + ' 통과';
  window.__verify = { done: true, checks };
}
if (params.get('verify') === '1') verify();
else {
  w = isDemo ? demo() : starter();
  resize();
  buildUI();
  home();
  bind();
  hud();
  loop();
}
