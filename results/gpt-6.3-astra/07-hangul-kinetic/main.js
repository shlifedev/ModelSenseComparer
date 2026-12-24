const $ = (s) => document.querySelector(s);
const args = new URLSearchParams(location.search);
const ink = '#101829',
  paper = '#f8eaca',
  red = '#ff5035';
const numerals = [
  'M3 0Q0 0 0 4V6Q0 10 3 10Q6 10 6 6V4Q6 0 3 0',
  'M1 2L3.5 0V10',
  'M0 2Q.5 -.2 3 0Q6 0 6 2.5Q6 4 4 6L0 10H6',
  'M0 1Q1 0 3 0Q6 0 6 2.5Q6 5 2 5Q6 4.5 6 7.5Q6 10 3 10Q1 10 0 9',
  'M5 10V0L0 7H6.5',
  'M6 0H1L.5 4.5Q6 3 6 7Q6 10 3 10Q1 10 0 9',
  'M5 0Q0 1 0 7Q0 10 3 10Q6 10 6 7Q6 4 3 4Q1 4 0 6',
  'M0 0H6L2 10',
  'M3 5C-1 4 -1 0 3 0C7 0 7 4 3 5C-1 6 -1 10 3 10C7 10 7 6 3 5',
  'M1 10Q6 9 6 3Q6 0 3 0Q0 0 0 3Q0 6 3 6Q5 6 6 4',
  'M3 2V3M3 7V8',
  'M1 11L5 -1',
].map((d) => new Path2D(d));
function digits(ctx, str, x, y, h, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(h / 10, h / 10);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.22;
  for (const ch of str) {
    const n = ch === ':' ? 10 : ch === '/' ? 11 : +ch;
    if (ch !== ' ') ctx.stroke(numerals[n]);
    ctx.translate(ch === ' ' ? 4 : 9, 0);
  }
  ctx.restore();
}
function specimen() {
  $('#book').hidden = false;
  const input = $('#entry'),
    sheet = $('#sample'),
    ctx = sheet.getContext('2d'),
    back = $('#back');
  const write = (s, x, y, h, col = ink) => {
    for (const ch of s) {
      Bam.draw(ctx, ch, x, y, h, col, 0.92);
      x += h * (ch === ' ' ? 0.4 : 1);
    }
  };
  let positions = [],
    firstFocus = true;
  function draw() {
    const w = sheet.clientWidth,
      scale = Math.min(devicePixelRatio || 1, 3),
      small = w < 720;
    const pad = w * 0.054,
      width = w - 2 * pad,
      title = w * (small ? 0.077 : 0.045),
      label = small ? 16 : 23;
    const size = Math.min(117, width / (small ? 5.4 : 9.4)),
      before = title * 2.35,
      inside = width - size * 0.55;
    let x = 0,
      y = 0;
    const content = [...input.value.normalize('NFC')];
    positions = [];
    for (const c of content.concat('')) {
      const ch = Bam.compat(c),
        adv = (ch === ' ' || ch === ',' ? 0.42 : 1) * size;
      if (x + adv > inside && ch !== '') {
        x = 0;
        y += size * 1.2;
      }
      positions.push({ ch, x: x + pad + size * 0.28, y: y + before + size * 0.32, adv });
      x += adv;
    }
    // Keep a long IME composition within the browser's canvas dimension limit.
    const caret = input.selectionDirection === 'backward' ? input.selectionStart : input.selectionEnd;
    const endY = positions[Math.min(caret, positions.length - 1)].y - before - size * 0.32;
    const maxY = size * 1.2 * 5,
      offset = Math.max(0, endY - maxY);
    for (const where of positions) where.y -= offset;
    const boxH = Math.min(maxY, y) + size * 1.65;
    const blockStart = before + boxH + title * 1.29;
    let top = blockStart;
    const groups = [
      ['자음', Bam.onset],
      ['모음', Bam.vowel],
      ['시의 음절', Bam.syllables],
      ['겹받침과 겹모음', [...'값앉많삶넓핥읊싫읽곬없닭흙의웬궤왜쐐뛴잊휩괜뼈퀸뀔쀍힣']],
    ];
    const n = small ? 7 : 14,
      cell = width / n;
    const rows = groups.map(([name, list]) => {
      const start = top;
      top += label * 1.7 + Math.ceil(list.length / n) * cell + label * 1.6;
      return { name, list, start };
    });
    const pixelRatio = Math.min(scale, Math.sqrt(15700000 / (w * (top + pad))));
    sheet.width = Math.round(w * pixelRatio);
    sheet.height = Math.ceil((top + pad) * pixelRatio);
    sheet.style.height = top + pad + 'px';
    ctx.scale(pixelRatio, pixelRatio);
    const position = (el, x, y, width, height) =>
      Object.assign(el.style, { left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px' });
    position(back, w - pad - title, title * 0.57, title, title);
    position(input, pad, before, width, boxH);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, top + pad);
    write('낱자로 내리는 밤', pad, title * 0.59, title);
    ctx.fillStyle = ink;
    ctx.fillRect(pad, before, width, boxH);
    if (!input.value) write('한글을 써 보세요', pad + size * 0.4, before + size * 0.56, size * 0.43, paper);
    const focus = document.activeElement === input;
    positions.forEach(({ ch, x, y, adv }, i) => {
      if (y < before || y + size > before + boxH) return;
      if (focus && input.selectionStart <= i && i < input.selectionEnd) {
        ctx.fillStyle = red;
        ctx.fillRect(x, y, adv, size);
      }
      Bam.draw(ctx, ch, x, y, size, paper, 0.93);
      if (focus && input.selectionStart === i && i === input.selectionEnd) {
        ctx.fillStyle = red;
        ctx.fillRect(x - 2, y, 2, size);
      }
    });
    if (focus) {
      ctx.fillStyle = red;
      ctx.fillRect(pad, before + boxH - 4, width, 4);
    }
    write('한글을 입력하세요', pad, before + boxH + label * 0.45, label * 0.77, ink);
    for (const { name, list, start } of rows) {
      write(name, pad, start, label, ink);
      digits(ctx, String(list.length), w - pad - label * 1.2, start + label * 0.17, label * 0.67, red);
      ctx.fillStyle = ink;
      ctx.fillRect(pad, start + label * 1.46, width, 1);
      list.forEach((ch, i) =>
        Bam.draw(
          ctx,
          ch,
          pad + ((i % n) + 0.16) * cell,
          start + label * 1.7 + (Math.floor(i / n) + 0.15) * cell,
          cell * 0.7,
          ink,
          0.96,
        ),
      );
    }
  }
  input.addEventListener('input', draw);
  input.addEventListener('focus', draw);
  input.addEventListener('blur', draw);
  input.addEventListener('pointerup', (e) => {
    if (firstFocus) {
      if (input.value === input.defaultValue) input.select();
      firstFocus = false;
      return;
    }
    const box = sheet.getBoundingClientRect();
    const dist = ({ x, y, adv }) =>
      Math.hypot(x + box.x - e.clientX, (y + adv * 0.5 + box.y - e.clientY) * 1.45);
    const near = positions.reduce((a, b) => (dist(a) < dist(b) ? a : b));
    const i = positions.indexOf(near);
    if (input.selectionStart === input.selectionEnd) input.setSelectionRange(i, i);
  });
  document.addEventListener('selectionchange', draw);
  addEventListener('resize', draw);
  draw();
}
if (args.get('specimen') === '1') specimen();
else {
  player();
  if (window.OfflineAudioContext) requestAnimationFrame(() => setTimeout(() => Score.prepare(), 0));
}
function player() {
  const film = $('#film'),
    canvas = $('#art'),
    toggle = $('#toggle'),
    seek = $('#seek input'),
    time = $('#time'),
    track = $('#track');
  film.hidden = false;
  let playing = false,
    muted = false,
    drag = false,
    resume = false,
    pos = Math.max(0, Math.min(60, +args.get('t') || 0));
  let frame, timer, audio, clock, origin, last, warmup;
  const renderer = Film(canvas);
  function show() {
    film.classList.remove('quiet');
    clearTimeout(timer);
    if (playing && !drag) timer = setTimeout(() => film.classList.add('quiet'), 1900);
  }
  function controls() {
    const whole = Math.floor(pos),
      g = time.getContext('2d');
    if (whole !== last) {
      const stamp = (t) => ('0' + Math.floor(t / 60)).slice(-2) + ':' + ('0' + (t % 60)).slice(-2);
      g.clearRect(0, 0, time.width, time.height);
      digits(g, stamp(whole) + ' / ' + stamp(60), 4, 15, 45, paper);
      last = whole;
    }
    if (!drag) seek.value = pos;
    const ctx = track.getContext('2d'),
      w = track.width,
      h = track.height,
      m = h / 2,
      x = 7 + ((w - 14) * pos) / 60;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = paper;
    ctx.fillRect(6, m - 1, w - 12, 2);
    for (const f of [4, 16, 32, 48, 64]) ctx.fillRect((w * f) / 80 - 1, m - 6, 2, 12);
    ctx.fillStyle = red;
    ctx.fillRect(6, m - 2, x - 6, 4);
    Print.disc(ctx, x, m, drag ? 10 : 8, red);
  }
  function paint() {
    renderer.paint(pos);
    controls();
  }
  function resize() {
    track.width = track.clientWidth * 2;
    track.height = track.clientHeight * 2;
    renderer.resize();
    paint();
    clearTimeout(warmup);
    warmup = setTimeout(() => {
      if (!playing) renderer.prepare();
    }, 400);
  }
  function update() {
    const elapsed = (audio ? audio.now() : performance.now() / 1000) - clock;
    pos = Math.min(60, origin + Math.max(0, elapsed));
    paint();
    if (pos >= 60) {
      pause();
      return;
    }
    frame = requestAnimationFrame(update);
  }
  function play() {
    if (playing) return;
    if (pos >= 60) pos = 0;
    if (!audio) {
      try {
        audio = Score();
      } catch (e) {
        console.warn(e);
      }
    }
    origin = pos;
    clock = audio ? audio.start(pos, muted) : performance.now() / 1000;
    playing = true;
    $('#mode').setAttribute('d', 'M5 3H10V21H5ZM15 3H20V21H15Z');
    toggle.setAttribute('aria-label', '정지');
    show();
    update();
  }
  function pause() {
    cancelAnimationFrame(frame);
    audio?.stop();
    playing = false;
    $('#mode').setAttribute('d', 'M6 2 22 12 6 22Z');
    toggle.setAttribute('aria-label', '재생');
    show();
  }
  function go() {
    if (playing) pause();
    else play();
  }
  function jump(t) {
    const run = playing;
    if (run) pause();
    pos = Math.max(0, Math.min(60, t));
    paint();
    if (run && pos < 60) play();
  }
  function mute() {
    muted = !muted;
    audio?.mute(muted);
    $('#waves').setAttribute(
      'd',
      muted ? 'M18 10L25 18M25 10L18 18' : 'M18 10Q22 14 18 18M21.5 6.5Q29 14 21.5 21.5',
    );
    $('#sound').setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
    show();
  }
  function full() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (film.requestFullscreen) film.requestFullscreen().catch(() => {});
  }
  if (!film.requestFullscreen) $('#full').hidden = true;
  toggle.onclick = go;
  $('#sound').onclick = mute;
  $('#full').onclick = full;
  canvas.onclick = () => {
    if (matchMedia('(pointer:coarse)').matches && film.classList.contains('quiet')) show();
    else go();
  };
  seek.onpointerdown = (e) => {
    drag = true;
    resume = playing;
    pause();
    seek.setPointerCapture(e.pointerId);
  };
  function release() {
    if (!drag) return;
    drag = false;
    controls();
    if (resume && pos < 60) play();
  }
  seek.onlostpointercapture = release;
  seek.onpointercancel = release;
  seek.oninput = () => jump(+seek.value);
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Space') {
      e.preventDefault();
      go();
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      jump(pos + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 5 : 1));
    }
    if (e.key === 'Home') {
      e.preventDefault();
      jump(0);
    }
    if (e.key === 'End') {
      e.preventDefault();
      jump(60);
    }
    if (e.code === 'KeyM') mute();
    if (e.code === 'KeyF') full();
    show();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) pause();
  });
  film.addEventListener('pointermove', show);
  film.addEventListener('focusin', show);
  addEventListener('resize', resize);
  resize();
  if (args.has('t')) {
    const nav = $('#controls');
    nav.style.transition = 'none';
    film.classList.add('quiet');
    nav.getBoundingClientRect();
    nav.style.transition = '';
  }
}
