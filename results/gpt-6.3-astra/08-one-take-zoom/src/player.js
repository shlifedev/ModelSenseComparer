'use strict';
// Workers from a Blob keep file:// playback independent of importScripts and CORS.
// Share the same paint functions with the synchronous path used by seeking and verification.
function warmCache() {
  if (!window.Worker || !window.OffscreenCanvas) return;
  const fns = [
    clamp,
    mix,
    smooth,
    rng,
    makeCanvas,
    bake,
    rect,
    oval,
    dot,
    line,
    poly,
    path,
    box,
    grad,
    lin,
    vert,
    radial,
    glow,
    star,
    label,
    speckle,
    potPlant,
    books,
    poster,
    note,
    buildRoom,
    makeTower,
    buildCity,
    streetMap,
    noise,
    fractal,
    raster,
    globeTile,
    stormTile,
    nebula,
    ball,
    galaxyArt,
  ];
  let code = 'const TAU=Math.PI*2,{sin,cos,sqrt,abs,floor,ceil,pow,exp,log2,min,max,round,hypot}=Math;let c;\n';
  for (let fn of fns)
    code += fn.toString().startsWith('function')
      ? fn.toString() + '\n'
      : 'const ' + fn.name + '=' + fn.toString() + ';\n';
  code +=
    'const {night,navy,apricot,ivory,mint,warm,cool,globeLevels,coastBase}=' +
    JSON.stringify({ night, navy, apricot, ivory, mint, warm, cool, globeLevels, coastBase }) +
    ';\n';
  code += `const lattice=new Float32Array(65536),r=rng(3228),windows=[],cityLamps=[];
    for(let i=0;i<lattice.length;i++)lattice[i]=r()*2-1;
    function send(key,art,index,lights){
      let bitmap=art.transferToImageBitmap();postMessage({key,bitmap,index,lights},[bitmap])
    }
    send('room',bake(2800,1600,buildRoom));
    send('tower',bake(1440,2800,makeTower),0,windows);
    send('city',bake(2752,2240,buildCity),0,cityLamps);
    send('near',bake(2304,1792,()=>buildCity(true)));
    send('streets',bake(2048,2048,streetMap));
    for(let i=globeLevels.length-1;i>=0;i--)send('planet',globeTile(i),i);
    for(let i=0;i<4;i++)send('storm',stormTile(i),i);
    for(let i=0;i<10;i++)send('gas',nebula(i),i);
    for(let i=0;i<3;i++)send('ball',ball(i),i);
    postMessage({key:'done'});`;
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  const worker = new Worker(url);
  function stop() {
    worker.terminate();
    URL.revokeObjectURL(url);
  }
  worker.onerror = stop;
  worker.onmessage = ({ data: { key, bitmap, index: i, lights } }) => {
    if (key === 'done') {
      stop();
      return;
    }
    if (key === 'room' && !roomArt) roomArt = bitmap;
    else if (key === 'tower' && !towerArt) {
      towerArt = bitmap;
      windows.push(...lights);
    } else if (key === 'city' && !cityArt) {
      cityArt = bitmap;
      cityLamps.push(...lights);
    } else if (key === 'near' && !nearArt) nearArt = bitmap;
    else if (key === 'streets' && !streetArt) streetArt = bitmap;
    else if (key === 'planet' && !planetTiles[i]) planetTiles[i] = bitmap;
    else if (key === 'storm' && !stormTiles[i]) stormTiles[i] = bitmap;
    else if (key === 'gas' && !fogs[i]) fogs[i] = bitmap;
    else if (key === 'ball' && i === 1 && !luna) luna = bitmap;
    else if (key === 'ball' && i === 2 && !gasBall) gasBall = bitmap;
    else if (key === 'ball' && i === 0 && !solar) solar = bitmap;
    else bitmap.close();
  };
}
let position = mod(Number(params.get('t')) || 0),
  playing = !params.has('t'),
  scrubbing = false;
function player() {
  const main = document.querySelector('main'),
    seek = $('seek');
  let target = position,
    dragging = false,
    speed = playing ? 1 : 0,
    last = 0,
    lastWheel = 0,
    timer,
    request = 0,
    dirty = true;
  function awake() {
    main.classList.add('awake');
    clearTimeout(timer);
    timer = setTimeout(() => main.classList.remove('awake'), 2250);
  }
  function resize() {
    let ratio = min(devicePixelRatio || 1, 2200 / innerWidth, 1600 / innerHeight);
    screenCanvas.width = max(2, round(innerWidth * ratio));
    screenCanvas.height = max(2, round(innerHeight * ratio));
    dirty = true;
    schedule();
  }
  function schedule() {
    if (!request) request = requestAnimationFrame(frame);
  }
  function playIcon() {
    $('playIcon').setAttribute('d', playing ? 'M8 5v14M16 5v14' : 'M7 5l11 7-11 7Z');
    $('play').setAttribute('aria-label', playing ? '일시 정지' : '재생');
  }
  function toggle() {
    playing = !playing;
    scrubbing = false;
    target = position;
    speed = playing ? 1 : 0;
    last = performance.now();
    score.sync();
    playIcon();
    schedule();
    awake();
  }
  function jog(delta) {
    if (!scrubbing) target = position;
    if (!playing) {
      playing = true;
      last = performance.now();
    }
    scrubbing = true;
    lastWheel = performance.now();
    target += delta;
    speed = 0;
    score.sync();
    schedule();
    playIcon();
    awake();
  }
  function frame(now) {
    request = 0;
    // The first rAF timestamp can predate the synchronous artwork generation.
    const dt = last ? max(0, (now - last) / 1000) : 0;
    last = last ? now : performance.now();
    if (document.hidden) return;
    if (scrubbing) {
      let diff = target - position;
      position += diff * (1 - exp(-dt * 17));
      if (now - lastWheel > 260 && abs(diff) < 0.005 && !dragging) {
        position = mod(target);
        target = position;
        scrubbing = false;
        speed = 0;
      }
    } else if (playing) {
      speed = 1 - (1 - speed) * exp(-dt * 6.3);
      position = mod(position + speed * dt);
    }
    if ((playing && dt > 0) || scrubbing || dirty) {
      render(ctx, position);
      dirty = false;
      let x = mod(position),
        sec = floor(x) % 60;
      if (!dragging) seek.value = x;
      $('time').textContent = floor(x / 60) + ':' + String(sec).padStart(2, '0');
      score.sync();
    }
    if (playing || scrubbing) schedule();
  }
  $('play').onclick = toggle;
  $('sound').onclick = () => {
    score.toggle();
    awake();
  };
  main.addEventListener('pointermove', awake);
  main.addEventListener('focusin', awake);
  main.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      let amount = abs(e.deltaY) > abs(e.deltaX) ? e.deltaY : e.deltaX;
      jog(clamp(amount * (e.deltaMode === 1 ? 0.39 : e.deltaMode === 2 ? 4 : 0.013), -5, 5));
    },
    { passive: false },
  );
  let touch = null;
  screenCanvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') touch = e.clientY;
    awake();
  });
  screenCanvas.addEventListener('pointermove', (e) => {
    if (touch === null) return;
    let change = touch - e.clientY;
    if (abs(change) > 1) {
      touch = e.clientY;
      jog(change * 0.065);
    }
  });
  window.addEventListener('pointerup', () => {
    touch = null;
  });
  window.addEventListener('pointercancel', () => {
    touch = null;
  });
  seek.oninput = () => {
    position = target = Number(seek.value);
    speed = 0;
    scrubbing = dragging = dirty = true;
    score.sync();
    schedule();
    awake();
  };
  seek.onchange = () => {
    scrubbing = dragging = false;
    position = target = Number(seek.value);
    last = performance.now();
    dirty = true;
    schedule();
    score.sync(true);
  };
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Space') {
      e.preventDefault();
      toggle();
    } else if (e.code === 'KeyM') {
      score.toggle();
      awake();
    } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault();
      jog(e.code === 'ArrowRight' ? 2 : -2);
    }
  });
  document.addEventListener('visibilitychange', () => {
    last = 0;
    score.sync();
    if (!document.hidden) schedule();
  });
  window.addEventListener('resize', resize);
  resize();
  playIcon();
  if (playing) awake();
  // Synchronous first draw also makes ?t= deterministic before the next animation frame.
  render(ctx, position);
  dirty = !playing;
  if (playing) {
    setTimeout(warmCache, 80);
    setTimeout(score.prepare, 310);
  } else {
    let ready = false;
    function begin() {
      if (ready) return;
      ready = true;
      setTimeout(warmCache, 80);
    }
    main.addEventListener('wheel', begin, { once: true });
    main.addEventListener('pointerdown', begin, { once: true });
    window.addEventListener('keydown', begin, { once: true });
  }
}
if (!testing) player();
