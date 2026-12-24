function mountGame(root) {
  const $ = s=>root.querySelector(s);
  const canvas=$('canvas'), paint=makeArt(canvas), banner=$('.banner'), pad=$('.pad'), live=$('.scene-readout');
  const sound=$('.volume'), screen=$('.screen');
  const maps=[3,1,2], reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s, version=0, n=1, api=null, level=0, base=0, busy=false, over=false, audio=null, muted=true;
  const pending=[];
  let guiding=false;
  function tone(hz,duration=.1) {
    if(muted||!audio) return;
    const osc=audio.createOscillator(), gain=audio.createGain();
    osc.type='square'; osc.frequency.setValueAtTime(hz,audio.currentTime);
    gain.gain.setValueAtTime(.04,audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);
    osc.connect(gain); gain.connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime+duration);
  }
  sound.onclick=()=>{
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context) return;
    audio ||= new Context(); audio.resume(); muted=!muted;
    sound.setAttribute('aria-pressed',String(!muted));
    sound.title=muted?'소리 켜기':'소리 끄기'; sound.setAttribute('aria-label',sound.title);
    tone(659);
  };
  function notice(str='') {
    banner.hidden=!str; banner.textContent=str;
  }
  function describe(action='') {
    const text=(n===12?'숲 '+(level+1)+' / 3. ':'')+'여우 '+s.x+'칸. '+
      (s.coins.length?'남은 동전 '+s.coins.join(', ')+'칸. ':'동전을 모두 모았어요. ')+
      (s.rock===null?'':'바위 '+s.rock+'칸. ')+'하트 '+s.lives+'개.'+
      (n>=10?' '+s.points+'점.':'');
    canvas.setAttribute('aria-label',text);
    live.textContent=action+' '+text;
    const status=$('.map-info');
    status.textContent=(n===12?'숲 '+(level+1)+'/3 · ':'')+'동전 '+s.taken+'/'+s.total;
    paint(s);
  }
  function start(map=0,lives=3) {
    pending.length=0; guiding=false; busy=false; over=false; level=map; version++;
    notice(); s=board(n, n===4?2:n===5?1:maps[map]);
    s.lives=lives;
    if(n>=10) s.points=api?.scores[base]??0;
    describe();
  }
  function restart() {
    base=0; start();
    if(api&&n<7) animate(api.paths[s.gap],true);
  }
  $('.restart').onclick=restart;
  const wait=ms=>new Promise(res=>setTimeout(res,reduced?0:ms));
  async function tween(a,b,j,token) {
    const start=performance.now(),duration=reduced?0:(!j?Math.abs(b-a)*140+80:445);
    if(duration===0) return;
    s.moving=true;
    while(token===version) {
      const f=Math.min(1,(performance.now()-start)/duration);
      s.x=a+(b-a)*f; s.lift=j?Math.sin(f*Math.PI)*34:Math.sin(f*Math.PI*2)*1.4;
      paint(s,performance.now());
      if(f===1) break;
      await new Promise(requestAnimationFrame);
    }
    if(token===version) { s.moving=false; s.lift=0; }
  }
  async function animate(seq,showcase=false) {
    if(busy||over||!api) return;
    busy=true; guiding=showcase;
    const token=version;
    for (const action of seq) {
      if(token!==version) return;
      const a=s.x, [d,j]=action;
      const next={...s,coins:[...s.coins]}, event=advance(next,action);
      s.left=d<0;
      if(j) tone(540);
      await tween(a,event==='hit'?s.rock:event==='outside'?a+Math.sign(d)*.3:next.x,j,token);
      if(token!==version) return;
      s.x=next.x;
      if(event==='outside') { describe('길 끝이에요.'); break; }
      if(event==='hit') {
        s.lives=n>=11?Math.max(0,Math.min(3,Math.trunc(api.hits[s.lives]??s.lives))):Math.max(0,s.lives-1);
        pending.length=0;
        tone(132,.2); describe('바위에 부딪혔어요.');
        if(!s.lives) { notice('하트가 없어요! 다시 시작해요.'); over=true; }
        break;
      }
      s.taken=next.taken; s.coins=next.coins;
      if(n>=10) s.points=api.scores[base+s.taken]??0;
      if(event==='coin') { tone(987); s.spark=true; }
      describe();
      if(showcase || event==='coin') {
        await wait(showcase?180:65);
        if(token!==version) return;
        s.spark=false; paint(s);
      }
      if(!showcase && n===12 && api.wins[s.total][s.taken]) {
        tone(1318,.23);
        if(level===2) {
          over=true; notice('세 숲 완주!  '+s.points+'점'); describe('세 숲을 완주했어요!');
        } else {
          notice('다음 숲으로!'); await wait(750);
          if(token!==version) return;
          base+=s.taken; start(level+1,s.lives);
        }
        break;
      }
    }
    if(token!==version) return;
    if(showcase && n>=7) {
      notice('길 안내 끝! 직접 해 보세요.');
      await wait(1000);
      if(token!==version) return;
      start(level,s.lives);
    } else {
      busy=false; guiding=false;
      if(n>=8 && n<12 && !s.coins.length) notice('동전을 모두 모았어요!');
      if(pending.length) press(pending.shift());
    }
  }
  const commands={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up'};
  function press(key) {
    if(!api?.keys[key] || over || guiding) return;
    if(busy) {
      if(pending.length<3) pending.push(key);
      return;
    }
    const steps=api.keys[key][s.x];
    if(!steps.length) {
      describe('이 키로는 더 움직이지 않아요.'); tone(170);
      if(pending.length) press(pending.shift());
    }
    else animate(steps);
  }
  root.addEventListener('keydown',e=>{
    if(!pad.hidden && commands[e.key]) {
      e.preventDefault();
      if(!busy || !e.repeat) press(commands[e.key]);
    }
  });
  pad.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>press(b.dataset.key));
  $('.guide').onclick=()=>{
    if(!api||over) return;
    start(level,s.lives); notice('길 안내 · 연습');
    animate(api.paths[s.gap],true);
  };
  $('.enlarge').onclick=()=>{
    const open=!root.classList.contains('large');
    root.classList.toggle('large',open);
    document.body.classList.toggle('playing',open);
    const b=$('.enlarge');
    b.title=open?'화면 줄이기 (Esc)':'화면 확대'; b.setAttribute('aria-label',b.title);
    b.setAttribute('aria-pressed',String(open));
    if(open) screen.focus({preventScroll:true}); else b.focus();
    document.querySelectorAll('[data-behind]').forEach(el=>el.inert=open);
  };
  root.addEventListener('keydown',e=>{
    if(!root.classList.contains('large')) return;
    if(e.key==='Escape') $('.enlarge').click();
    if(e.key==='Tab') {
      const all=[...root.querySelectorAll('button:not(:disabled),[tabindex="0"]')].filter(el=>el.offsetWidth);
      if(e.shiftKey && document.activeElement===all[0]) {e.preventDefault();all.at(-1).focus();}
      else if(!e.shiftKey && document.activeElement===all.at(-1)) {e.preventDefault();all[0].focus();}
    }
  });
  if(!reduced) setInterval(()=>{
    if(!document.hidden && !busy && s) paint(s,performance.now());
  },340);
  function setup(num,result,gap) {
    api=result; n=num; base=0;
    const interactive=n>=7 && !!api;
    pad.hidden=!interactive;
    $('[data-key="up"]').disabled=n===7;
    screen.tabIndex=interactive?0:-1;
    screen.setAttribute('aria-label',interactive?'방향키로 여우 조작. 위쪽은 점프, 좌우는 걷기':'게임 미리보기');
    start();
    if(gap) { s=board(n,gap); describe(); }
    if(n<7&&api) animate(api.paths[s.gap],true);
  }
  return {setup,focus:()=>screen.focus({preventScroll:true})};
}
