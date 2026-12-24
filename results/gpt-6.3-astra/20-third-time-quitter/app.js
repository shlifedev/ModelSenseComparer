'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const code = $('code'),
    panel = $('panel'),
    inside = $('inside'),
    full = $('full');
  const { commands, run, options, tokenize } = CampCode;
  const paths = {
    book: 'M12 6Q8 3 2 5V20Q8 18 12 21Q16 18 22 20V5Q16 3 12 6V21',
    folder: 'M3 7V5a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z M3 10h18',
    mute: 'M11 4 5.5 9H2v6h3.5L11 20Z M16 10l5 5m-5 0 5-5',
    volume: 'M11 4 5.5 9H2v6h3.5L11 20Z M15 8a6 6 0 0 1 0 8 M18 5a10 10 0 0 1 0 14',
    flag: 'M5 21V4Q8 2 12 4T21 4V14Q17 16 12 14T5 14',
    bulb: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9Z M10 21h4',
    code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
    play: 'M6 4.5Q6 2.8 7.5 3.6L20 11Q21.5 12 20 13L7.5 20.4Q6 21.2 6 19.5Z',
    pause: 'M6 5q0-1 1-1h1q1 0 1 1v14q0 1-1 1H7q-1 0-1-1ZM15 5q0-1 1-1h1q1 0 1 1v14q0 1-1 1h-1q-1 0-1-1Z',
    reset: 'M3.5 10a8.5 8.5 0 1 1 1.1 7M3.5 4v6h6',
    camera: 'M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    shrink: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
    check: 'm4 13 5 5L20 6',
    close: 'm5 5 14 14M5 19 19 5',
    arrow: 'M4 12h16m-7-7 7 7-7 7',
    back: 'M20 12H4m7 7-7-7 7-7',
    trash: 'M3 6h18m-13 0V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  };
  function icon(name) {
    const fill = name === 'play' || name === 'pause' ? 'currentColor' : 'none';
    return (
      '<svg viewBox="0 0 24 24" fill="' +
      fill +
      '" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      paths[name] +
      '"/></svg>'
    );
  }
  document.querySelectorAll('[data-icon]').forEach((n) => (n.outerHTML = icon(n.dataset.icon)));
  document.querySelectorAll('[data-art]').forEach((c) => CampArt.icon(c, c.dataset.art));
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('modifier').textContent = '⌘';

  const art = CampArt.create($('camp'));
  const start = '// 밤하늘 꾸미기\nmoon("초승달")\nstars(30)\n\n// 모닥불 크기 (0~5)\nfire(1)';
  const lessons = [
    {
      label: '모닥불',
      art: 'flame',
      target: 'fire',
      title: '모닥불 키우기',
      instruction: '<code>fire(1)</code>에서 숫자 <code>1</code>을 <code>3</code>으로 바꾸고 실행해 보세요.',
      greet: '밤이 되니 쌀쌀해. 모닥불을 조금 더 키워 줄래?',
      pass: (s) => s.fire >= 3,
      explain:
        'fire는 모닥불을 그리는 함수예요. 괄호 안의 숫자가 불의 크기를 정해요. 0은 꺼진 상태고 5가 가장 커요.',
      hint: '아래쪽에서 fire로 시작하는 줄을 찾아요. 괄호는 남겨 두고 1만 지운 뒤 3을 써 보세요.',
      learned: '<code>fire</code>는 모닥불을 그리는 함수예요. 괄호 안의 숫자가 불의 크기를 정해요.',
      success: '이제 앞발까지 따뜻해. 불을 키워 줘서 고마워!',
      retry: (s) =>
        s.fire === 0
          ? '불이 꺼졌어. fire에 3을 넣어서 다시 피워 줄래?'
          : '지금 불의 크기는 ' + s.fire + '이야. 3까지 키워 볼까?',
    },
    {
      label: '달 모양',
      art: 'moon',
      target: 'moon',
      title: '보름달 띄우기',
      instruction: '<code>moon</code>의 따옴표 안을 <code>보름달</code>로 바꿔 보세요.',
      greet: '오늘은 둥근 달 아래서 호수를 보고 싶어.',
      pass: (s) => s.moon === '보름달',
      explain: '코드에서 글자를 따옴표로 감싸면 문자열이 돼요. moon은 문자열을 읽고 달 모양을 바꿔요.',
      hint: 'moon으로 시작하는 줄에서 초승달 세 글자만 보름달로 바꿔요. 양쪽 따옴표는 그대로 둬요.',
      learned: '<code>"보름달"</code>처럼 따옴표로 감싼 글자를 문자열이라고 해요.',
      success: '달이 동그래졌어! 호수까지 환해 보인다.',
      retry: (s) =>
        s.moon === '없음'
          ? '달이 숨었어! moon("보름달")로 하늘을 밝혀 보자.'
          : '지금은 ' + s.moon + '이야. 따옴표 안에 보름달을 써 볼까?',
    },
    {
      label: '별빛',
      art: 'star',
      target: 'stars',
      title: '별을 두 배로',
      instruction: '<code>stars(30)</code>에 곱셈 기호 <code>*</code>를 써서 별을 60개로 늘려요.',
      greet: '처음엔 별이 서른 개였어. 두 배면 얼마나 밝을까?',
      pass: (s) => s.stars === 60,
      explain:
        '괄호 안에는 계산식도 들어가요. JavaScript에서 곱셈 기호는 *예요. 30 * 2를 먼저 계산한 뒤 stars에 60을 넘겨요.',
      hint: 'stars의 괄호 안에 30 * 2를 써 보세요. 키보드에선 Shift와 8을 같이 누르면 *가 나와요.',
      learned:
        '<code>stars(30 * 2)</code>도 <code>stars(60)</code>도 별 60개를 그려요. 괄호 안의 곱셈을 먼저 계산하거든요.',
      success: '별이 예순 개야! 저기 제일 밝은 별 보여?',
      retry: (s) => '지금은 별이 ' + s.stars + '개야. 30에 2를 곱하면 몇 개가 될까?',
    },
    {
      label: '반딧불',
      art: 'bug',
      target: 'glow',
      title: '반딧불 부르기',
      instruction: '맨 아래에 한 줄을 더 만들고 <code>glow(10)</code>을 적어 보세요.',
      greet: '풀숲에도 별처럼 반짝이는 친구들이 있대!',
      pass: (s) => s.glow > 0,
      explain:
        '함수 이름을 쓰고 괄호에 값을 넣으면 함수가 실행돼요. 이걸 함수 호출이라고 해요. glow는 반딧불을 그리는 함수예요.',
      hint: '마지막 줄 끝에서 Enter를 누르고 glow(10)을 적어요. 코드 앞에 //를 붙이면 설명으로 읽고 실행하지 않아요.',
      learned: '<code>glow(10)</code>처럼 함수 이름과 괄호를 써서 실행하는 걸 함수 호출이라고 해요.',
      success: '반딧불이 날아왔어! 풀숲에 작은 별이 뜬 것 같아.',
      retry: () => '아직 안 보여. 새 줄에 glow(10)을 적어 볼까?',
    },
    {
      label: '자유 캠핑',
      art: 'camp',
      target: 'tent',
      title: '나만의 캠핑장',
      instruction: '<code>tent("분홍")</code>을 추가하거나 코드 사전에서 하늘 색이나 날씨를 골라 보세요.',
      greet: '이제 우리만의 캠핑장을 꾸며 보자. 어떤 밤이 좋을까?',
      pass: (s) => s.tent !== '주황' || s.sky !== '보라' || s.snow > 0,
      explain:
        'tent는 텐트 색, sky는 하늘 색, snow는 눈송이 수를 바꿔요. 셋 중 하나만 바꿔도 돼요. 코드 사전에서 마음에 드는 조합을 찾아보세요.',
      hint: '예를 들어 마지막 줄에 tent("분홍")을 적고 실행하면 분홍 텐트가 생겨요. 같은 함수를 여러 번 쓰면 마지막 값이 남아요.',
      learned: '마음에 드는 밤을 저장해 보세요. 내 작품에서 다시 열면 이어서 꾸밀 수 있어요.',
      success: '우리 캠핑장 완성! 오늘 밤은 여기서 자고 갈래.',
      retry: () => '텐트나 하늘 색을 바꾸거나 눈을 내려 보자. 코드 사전에 예시가 있어.',
    },
  ];
  const sandbox = {
    title: '내 작품 꾸미기',
    instruction: '코드를 더 바꿔 보세요. 저장하면 새 작품으로 남아요.',
    greet: '다시 만나서 반가워! 오늘은 뭘 바꿔 볼까?',
    pass: () => true,
    success: '장면이 바뀌었어. 이번 밤도 사진으로 남겨 둘까?',
  };
  const storageKey = 'codecamp.night.v1';
  const empty = () => ({ index: 0, lessons: [], works: [], work: null });
  let state = empty();
  function validDraft(d) {
    return (
      d &&
      typeof d.code === 'string' &&
      d.code.length <= 2400 &&
      typeof d.initial === 'string' &&
      typeof d.ran === 'string' &&
      run(d.initial).scene &&
      run(d.ran).scene
    );
  }
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (data && Array.isArray(data.lessons) && Array.isArray(data.works)) {
      state.index = Number.isInteger(data.index) && lessons[data.index] ? data.index : 0;
      state.lessons = data.lessons.slice(0, 5).map((d) => (validDraft(d) ? d : null));
      state.works = data.works.filter(
        (d) => typeof d.title === 'string' && typeof d.code === 'string' && run(d.code).scene,
      );
      state.work = validDraft(data.work) ? data.work : null;
    }
  } catch {
    $('local-warning').hidden = false;
  }
  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      $('local-warning').hidden = true;
      return true;
    } catch {
      $('local-warning').hidden = false;
      return false;
    }
  }
  const createDraft = (initial) => ({ initial, code: initial, ran: initial, done: false, attempted: false });
  function starter(i) {
    let result = start;
    for (let n = 0; n < i; n++) result = put(result, lessons[n].target);
    return result;
  }
  function lineOf(text, target) {
    return text
      .split('\n')
      .map((l) => l.trim().split(/[^a-zA-Z]/)[0])
      .lastIndexOf(target);
  }
  function put(text, target, example = commands[target].sample) {
    const rows = text.split('\n'),
      found = lineOf(text, target);
    if (found >= 0) {
      rows[found] = example;
      return rows.join('\n');
    }
    return text.trimEnd() + (text.trim() ? '\n' : '') + example;
  }
  let draft,
    lesson,
    problem = null,
    revert = null,
    toastTimer;
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => ($('toast').hidden = true), 2600);
  }
  function showScene(scene) {
    art.update(scene);
    $('camp').setAttribute(
      'aria-label',
      '숲속 캠핑장. ' +
        scene.sky +
        ' 하늘, 달은 ' +
        scene.moon +
        ', 별 ' +
        scene.stars +
        '개, ' +
        scene.tent +
        ' 텐트, 모닥불 크기 ' +
        scene.fire +
        ', 반딧불 ' +
        scene.glow +
        '마리, 눈송이 ' +
        scene.snow +
        '개.',
    );
    setSoundLevel(scene.fire);
  }
  function drawTrail() {
    $('trail').replaceChildren();
    lessons.forEach((l, i) => {
      const b = document.createElement('button');
      const done = !!state.lessons[i]?.done;
      b.className = 'stage' + (done ? ' done' : '');
      if (!state.work && i === state.index) b.setAttribute('aria-current', 'step');
      b.setAttribute('aria-label', '미션 ' + (i + 1) + ' ' + l.label + (done ? ', 완료' : ''));
      b.innerHTML =
        '<canvas aria-hidden="true"></canvas><span class="info"><small>미션 0' +
        (i + 1) +
        '</small><strong>' +
        l.label +
        '</strong></span><span class="status">' +
        (done ? icon('check') : '') +
        '</span>';
      CampArt.icon(b.firstChild, l.art);
      b.onclick = () => go(i);
      $('trail').append(b);
    });
    $('trail').hidden = !!state.work;
    $('return-wrap').hidden = !state.work;
  }
  function loadLesson() {
    const i = state.index;
    lesson = state.work ? sandbox : lessons[i];
    draft = state.work || (state.lessons[i] ??= createDraft(starter(i)));
    $('goal').textContent = lesson.title;
    $('hint').hidden = !!state.work;
    code.value = draft.code;
    revert = null;
    const result = run(draft.ran);
    showScene(result.scene);
    clearIssue();
    const already = draft.attempted && draft.code === draft.ran;
    $('speech').textContent = already
      ? lesson.pass(result.scene)
        ? lesson.success
        : lesson.retry(result.scene)
      : lesson.greet;
    setAction(already && lesson.pass(result.scene));
    drawTrail();
    paint();
    code.scrollTop = 0;
    code.scrollLeft = 0;
    showLine(activeLine());
    if (draft.code !== draft.ran) $('speech').textContent = '쓰던 코드를 남겨 뒀어. 실행하면 그림에 반영돼.';
    persist();
  }
  function go(i, carry = false) {
    state.index = i;
    if (carry && !state.lessons[i]) {
      // Carry the scene forward. Only reset the next goal if it was solved in advance.
      const { scene, calls } = run(draft.ran);
      const ready = lessons[i].pass(scene);
      let text = draft.ran;
      if (i === 1 && (ready || calls.moon === undefined)) text = put(text, 'moon', 'moon("초승달")');
      if (i === 2 && scene.stars !== 30) text = put(text, 'stars', 'stars(30)');
      if (i === 3 && ready) text = put(text, 'glow', 'glow(0)');
      if (i === 4 && ready) {
        for (const [name, reset] of [
          ['tent', 'tent("주황")'],
          ['sky', 'sky("보라")'],
          ['snow', 'snow(0)'],
        ]) {
          if (calls[name] !== undefined) text = put(text, name, reset);
        }
      }
      if (run(text).scene) state.lessons[i] = createDraft(text);
    }
    state.work = null;
    loadLesson();
    window.scrollTo(0, 0);
  }
  function setAction(passed) {
    const completed = passed && !state.work;
    const counter = $('counter');
    counter.classList.toggle('completed', completed);
    counter.firstElementChild.outerHTML = icon(completed ? 'check' : 'flag');
    $('step').textContent = state.work
      ? '자유 편집'
      : '미션 0' + (state.index + 1) + (completed ? ' 완료' : '');
    $('of').hidden = !!state.work || completed;
    $('instruction').innerHTML = completed ? lesson.learned : lesson.instruction;
    $('run').className = passed ? 'secondary' : 'primary';
    $('next').hidden = !passed;
    const last = state.work || state.index === lessons.length - 1;
    $('next').innerHTML = last ? icon('camera') + '작품 저장' : '다음 미션' + icon('arrow');
  }
  function activeLine() {
    const i = lineOf(code.value, lesson.target);
    return i >= 0 ? i : code.value.split('\n').length - 1;
  }
  function paint() {
    const rows = code.value.split('\n'),
      mark = problem?.line ?? activeLine();
    const nums = document.createElement('div'),
      painted = document.createDocumentFragment();
    rows.forEach((line, i) => {
      const src = document.createElement('span'),
        num = document.createElement('span');
      src.className = 'source';
      num.textContent = i + 1;
      if ((i === mark && !state.work) || (problem && i === problem.line)) {
        const cls = problem ? 'bad' : 'mark';
        src.classList.add(cls);
        num.className = cls;
      }
      for (const token of tokenize(line)) {
        const chunk = document.createElement('span');
        chunk.className = token.kind;
        chunk.textContent = token.s;
        src.append(chunk);
      }
      nums.append(num);
      painted.append(src);
    });
    $('numbers').replaceChildren(nums);
    $('paint').replaceChildren(painted);
    $('reset').innerHTML = icon('reset') + (revert !== null ? '되돌리기' : '처음 코드');
    syncScroll();
  }
  function syncScroll() {
    $('paint').scrollTop = code.scrollTop;
    $('paint').scrollLeft = code.scrollLeft;
    $('numbers').firstChild.scrollTop = code.scrollTop;
  }
  function showLine(index) {
    const h = parseFloat(getComputedStyle(code).lineHeight);
    const pad = parseFloat(getComputedStyle(code).paddingTop);
    const top = index * h;
    if (top < code.scrollTop) code.scrollTop = top;
    if (top + h + 2 * pad > code.scrollTop + code.clientHeight)
      code.scrollTop = top + h + 2 * pad - code.clientHeight;
    syncScroll();
  }
  function clearIssue() {
    problem = null;
    $('issue').hidden = true;
    code.removeAttribute('aria-invalid');
  }
  function changed() {
    draft.code = code.value;
    clearIssue();
    setAction(false);
    $('speech').textContent = lesson.greet;
    paint();
    persist();
  }
  function edit(text, focusLine) {
    revert = code.value;
    code.value = text;
    changed();
    if (focusLine !== undefined) {
      const before = text.split('\n').slice(0, focusLine).join('\n').length + (focusLine ? 1 : 0);
      const end = before + text.split('\n')[focusLine].length;
      $('run').focus({ preventScroll: true });
      code.setSelectionRange(end, end);
      showLine(focusLine);
    } else showLine(activeLine());
  }
  code.addEventListener('scroll', syncScroll);
  code.addEventListener('input', () => {
    revert = null;
    changed();
  });
  code.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing) {
      e.preventDefault();
      execute();
    }
  });
  $('reset').onclick = () => {
    if (revert !== null) {
      const prior = revert;
      revert = null;
      code.value = prior;
      changed();
      showLine(activeLine());
    } else if (code.value !== draft.initial) edit(draft.initial);
    else toast('이미 처음 코드예요.');
  };
  function execute() {
    $('toast').hidden = true;
    draft.code = code.value;
    const { scene, error } = run(code.value);
    if (error) {
      problem = error;
      const label = document.createElement('strong');
      label.textContent = error.line + 1 + '번째 줄';
      $('issue').replaceChildren(label, document.createTextNode(error.message));
      const recover = document.createElement('button');
      recover.textContent = '마지막에 실행한 코드로 돌아가기';
      recover.onclick = () => {
        edit(draft.ran);
        execute();
      };
      $('issue').append(recover);
      $('issue').hidden = false;
      code.setAttribute('aria-invalid', 'true');
      $('speech').textContent = '그림은 그대로 뒀어. 표시한 줄부터 같이 보자.';
      setAction(false);
      paint();
      showLine(error.line);
      if ($('issue').getBoundingClientRect().bottom > innerHeight)
        $('issue').scrollIntoView({ block: 'nearest' });
    } else {
      clearIssue();
      draft.ran = code.value;
      draft.attempted = true;
      const passed = lesson.pass(scene);
      if (passed) draft.done = true;
      showScene(scene);
      $('speech').textContent = passed ? lesson.success : lesson.retry(scene);
      paint();
      drawTrail();
      setAction(passed);
      if ($('camp').getBoundingClientRect().top < 0) window.scrollTo(0, 0);
      if (passed) {
        chime();
        art.celebrate();
      }
    }
    persist();
  }
  $('run').onclick = execute;
  $('next').onclick = () => {
    if (state.work || state.index === lessons.length - 1) saveDialog();
    else go(state.index + 1, true);
  };
  function leaveWork(action, button) {
    if (
      !state.work ||
      state.work.code === state.work.initial ||
      state.works.some((w) => w.code === state.work.code)
    ) {
      action();
      return;
    }
    openPanel(
      '편집을 끝낼까요?',
      '<p>지금 편집한 내용은 사라져요. 남기려면 먼저 실행한 뒤 카메라를 눌러 저장해 주세요.</p><div class="buttons"><button class="secondary" id="cancel">취소</button><button class="primary" id="proceed"></button></div>',
    );
    $('cancel').onclick = () => panel.close();
    $('proceed').textContent = button;
    $('proceed').onclick = () => {
      panel.close();
      action();
    };
  }
  $('return').onclick = () => leaveWork(() => go(state.index), '미션으로 돌아가기');
  function openPanel(title, html) {
    $('panel-title').textContent = title;
    inside.innerHTML = html;
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
  }
  panel.querySelector('[data-action=close]').onclick = () => panel.close();
  for (const d of [panel, full])
    d.onclick = (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    };
  function insert(name, sample) {
    const text = put(code.value, name, sample);
    if (text.length > 2400 || text.split('\n').length > 90) {
      panel.close();
      toast('코드를 조금 줄여 주세요. 최대 90줄, 2,400자예요.');
      return;
    }
    panel.close();
    edit(text, lineOf(text, name));
    toast('예시를 넣었어요. 이제 실행해 보세요.');
  }
  $('hint').onclick = () => {
    openPanel(
      '미션 힌트',
      '<p>' +
        lesson.hint +
        '</p><code class="sample">' +
        commands[lesson.target].sample +
        '</code><p>' +
        lesson.explain +
        '</p><div class="buttons"><button class="secondary" id="try">직접 쓸게요</button><button class="primary" id="apply">예시 넣기</button></div>',
    );
    $('apply').onclick = () => insert(lesson.target);
    $('try').onclick = () => {
      panel.close();
      const i = activeLine(),
        rows = code.value.split('\n');
      let end = rows.slice(0, i + 1).join('\n').length,
        begin = end;
      const match = rows[i].match(/^\s*\w+\s*\((["']?)([^()]+?)\1\)/);
      if (match && lineOf(code.value, lesson.target) === i) {
        begin = end - rows[i].length + rows[i].indexOf('(') + 1 + match[1].length;
        end = begin + match[2].length;
      }
      code.focus();
      code.setSelectionRange(begin, end);
      showLine(i);
    };
  };
  $('guide').onclick = () => {
    openPanel(
      '코드 사전',
      '<p class="intro">한 줄에 함수 하나씩 적고 실행해 보세요. 같은 함수가 있으면 예시로 그 줄을 바꿔요.</p>',
    );
    for (const [name, def] of Object.entries(commands)) {
      const row = document.createElement('div');
      row.className = 'command';
      const note = def.values ? '' : ' · ' + (def.help || options(def));
      row.innerHTML =
        '<div class="row"><code>' +
        def.sample +
        '</code><button class="outline" aria-label="' +
        def.title +
        ' 예시 넣기">예시 넣기</button></div><p>' +
        def.title +
        note +
        '</p>';
      const sample = row.querySelector('code');
      row.querySelector('button').onclick = () => insert(name, sample.textContent);
      if (def.values) {
        const list = document.createElement('div');
        list.className = 'choices';
        for (const value of def.values) {
          const choice = document.createElement('button'),
            example = name + '("' + value + '")';
          choice.textContent = value;
          choice.setAttribute('aria-pressed', String(example === def.sample));
          choice.onclick = () => {
            for (const b of list.children) b.setAttribute('aria-pressed', String(b === choice));
            sample.textContent = example;
          };
          list.append(choice);
        }
        row.append(list);
      }
      inside.append(row);
    }
    inside.insertAdjacentHTML(
      'beforeend',
      '<div class="command"><h3>숫자에 이름 붙이기</h3><p>const로 정한 값은 아래 줄에서 이름으로 꺼내 써요.</p><code class="sample">const count = 20\nstars(count * 3)\nglow(count)</code><p>별 60개와 반딧불 20마리가 그려져요. count 한 곳만 바꾸면 둘 다 달라져요.</p></div><div class="command"><h3>여기서 쓰는 JavaScript</h3><p>이 캠핑장 전용 함수 7개와 숫자, 문자열, 사칙연산(+ - * /), const를 지원해요. // 뒤에는 실행하지 않을 메모를 써요.</p></div>',
    );
  };
  function saveDialog() {
    const savedCode = draft.ran;
    const notice =
      code.value === savedCode
        ? ''
        : '<p class="intro">아직 실행하지 않은 수정 내역은 빠져요. 지금 보이는 그림과 마지막으로 실행한 코드를 저장해요.</p>';
    openPanel(
      '장면 저장하기',
      notice +
        '<img class="preview pixel" alt="저장할 장면"><label for="name">작품 이름</label><input id="name" maxlength="32" autocomplete="off"><div class="buttons"><button class="secondary" id="download">' +
        icon('download') +
        'PNG 저장</button><button class="primary" id="keep">내 작품에 저장</button></div><p class="muted" id="save-info">내 작품에는 그림과 코드가 함께 남아요. 지금 쓰는 브라우저에서만 열 수 있어요.</p>',
    );
    const image = art.png();
    inside.querySelector('img').src = image;
    const defaultTitle = '숲속의 밤 ' + (state.works.length + 1);
    $('name').value = defaultTitle;
    const title = () => $('name').value.trim() || defaultTitle;
    $('download').onclick = () => {
      const a = document.createElement('a');
      a.href = image;
      a.download = title().replace(/[\\/:*?"<>|]/g, '_') + '.png';
      document.body.append(a);
      a.click();
      a.remove();
      $('save-info').textContent = 'PNG로 내려받았어요. 코드를 남기려면 내 작품에도 저장하세요.';
    };
    $('keep').onclick = () => {
      const item = { title: title(), code: savedCode, date: new Date().toLocaleDateString('ko-KR') };
      state.works.unshift(item);
      if (!persist()) {
        state.works.shift();
        $('save-info').textContent =
          '브라우저에 저장하지 못했어요. PNG를 내려받고 아래 코드를 복사해 두세요.';
        if (!inside.querySelector('.sample')) {
          const copy = document.createElement('pre');
          copy.className = 'sample';
          copy.textContent = savedCode;
          inside.append(copy);
        }
        return;
      }
      panel.close();
      if (full.open) full.close();
      toast('내 작품에 그림과 코드를 저장했어요.');
    };
    $('name').onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) $('keep').click();
    };
  }
  function library() {
    openPanel('내 작품', '');
    if (!state.works.length) {
      inside.innerHTML =
        '<div class="empty"><canvas></canvas><h3>첫 밤을 남겨 볼까요?</h3><p>캠핑장 위 카메라를 누르면 그림과 코드를 함께 저장해요.</p></div><div class="buttons"><button class="primary">지금 장면 저장하기</button></div>';
      CampArt.icon(inside.querySelector('canvas'), 'camp');
      inside.querySelector('button').onclick = saveDialog;
      return;
    }
    inside.innerHTML =
      '<p class="intro muted">눌러서 코드를 다시 열어 보세요. 미션에서 쓰던 코드는 그대로 남아요.</p>';
    for (const item of state.works) {
      const row = document.createElement('div');
      row.className = 'saved';
      row.innerHTML =
        '<button class="open"><canvas></canvas><span class="name"><strong></strong><span class="muted"></span></span></button><button class="plain square del" aria-label="작품 삭제">' +
        icon('trash') +
        '</button>';
      row.querySelector('strong').textContent = item.title;
      row.querySelector('.muted').textContent = item.date;
      CampArt.create(row.querySelector('canvas'), false).update(run(item.code).scene);
      row.querySelector('.open').onclick = () => {
        function open() {
          state.work = createDraft(item.code);
          panel.close();
          loadLesson();
          window.scrollTo(0, 0);
        }
        leaveWork(open, '작품 열기');
      };
      row.querySelector('.del').onclick = () => {
        openPanel(
          '작품을 지울까요?',
          '<p id="delete-text"></p><div class="buttons"><button class="secondary" id="cancel">취소</button><button class="primary" id="proceed">지우기</button></div>',
        );
        $('delete-text').textContent = '「' + item.title + '」의 그림과 코드를 지우면 다시 꺼낼 수 없어요.';
        $('cancel').onclick = library;
        $('proceed').onclick = () => {
          const index = state.works.indexOf(item);
          state.works.splice(index, 1);
          if (!persist()) state.works.splice(index, 0, item);
          library();
        };
      };
      inside.append(row);
    }
  }
  $('library').onclick = library;
  function updateMotion() {
    document.querySelectorAll('[data-action=pause]').forEach((b) => {
      b.title = art.moving ? '움직임 멈추기' : '움직이기';
      b.setAttribute('aria-label', b.title);
      b.innerHTML = icon(art.moving ? 'pause' : 'play');
    });
  }
  document.querySelectorAll('[data-action=pause]').forEach(
    (b) =>
      (b.onclick = () => {
        art.toggle();
        updateMotion();
      }),
  );
  document.querySelectorAll('[data-action=save]').forEach((b) => (b.onclick = saveDialog));
  $('expand').onclick = () => {
    full.prepend($('camp'));
    full.showModal();
  };
  $('shrink').onclick = () => full.close();
  full.addEventListener('close', () => $('picture').prepend($('camp')));

  // Synthesize the fire and a short completion sound locally, only after opting in.
  let audio,
    noiseGain,
    sound = false;
  function setSoundLevel(size) {
    if (noiseGain) noiseGain.gain.setTargetAtTime(size ? 0.1 + size * 0.018 : 0, audio.currentTime, 0.08);
  }
  function buildAmbience() {
    audio = new AudioContext();
    const rate = audio.sampleRate,
      len = rate * 8;
    const buffer = audio.createBuffer(1, len, rate),
      channel = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < len; i++) {
      low = low * 0.975 + 0.025 * (Math.random() * 2 - 1);
      channel[i] = low * 2;
    }
    for (let i = 0; i < 90; i++) {
      const start = Math.floor(Math.random() * (len - 3000)),
        strength = Math.random() ** 2 * 0.35;
      for (let j = 0; j < 2800; j++)
        channel[start + j] += (Math.random() * 2 - 1) * strength * Math.exp(-j / 220);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    noiseGain = audio.createGain();
    noiseGain.gain.value = 0;
    source.connect(noiseGain).connect(audio.destination);
    source.start();
    setSoundLevel(run(draft.ran).scene.fire);
  }
  function chime() {
    if (!sound) return;
    [523, 659, 784].forEach((hz, i) => {
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        t = audio.currentTime + 0.085 * i;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }
  $('sound').onclick = async () => {
    try {
      if (!audio) buildAmbience();
      if (sound) await audio.suspend();
      else await audio.resume();
      sound = !sound;
      $('sound').setAttribute('aria-pressed', String(sound));
      $('sound').title = sound ? '캠핑 소리 끄기' : '캠핑 소리 켜기';
      $('sound').setAttribute('aria-label', $('sound').title);
      $('sound').innerHTML = icon(sound ? 'volume' : 'mute');
    } catch {
      toast('이 브라우저에서는 소리를 켜지 못했어요.');
    }
  };
  loadLesson();
  updateMotion();
})();
