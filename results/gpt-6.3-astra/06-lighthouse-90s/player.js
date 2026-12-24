"use strict";
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const stage=$('stage'),canvas=$('film'),slider=$('seek'),report=$('report');
function showError(e){
  console.error(e);
  report.hidden=false;
  report.textContent=String(e.message||e);
  if(params.get('verify')==='1'){
    window.__verify={done:true,checks:[{name:'실행',pass:false,measured:String(e),expected:'오류 없음'}]};
  }
}
function clockLabel(value){
  const ticks=Math.floor(10*value+.00001);
  return String(Math.floor(ticks/600)).padStart(2,'0')+':'+String(Math.floor(ticks%600/10)).padStart(2,'0')+'.'+ticks%10;
}
let renderer;
function player(){
  let t=clamp(Number(params.get('t'))||0,0,90);
  let rate=1,playing=false,muted=false,drag=false,restore=false;
  let audio,source,level,master,origin=0,base=0,idleTimer,anim;
  let manual=false;
  for(let cut of cuts.slice(1,-1)){
    const tick=document.createElement('b');tick.style.left=(cut/90*100)+'%';$('cuts').append(tick);
  }
  function sync(){
    slider.value=t;slider.setAttribute('aria-valuetext',clockLabel(t));
    $('now').textContent=clockLabel(t);
    stage.style.setProperty('--progress',t/90*100+'%');
    stage.classList.toggle('playing',playing);
    $('play').setAttribute('aria-label',playing?'일시 정지':'재생');
  }
  function setFrame(next){
    t=clamp(next,0,90);renderer.draw(t);sync();
  }
  setFrame(t);
  let synthesis=compose().then(buf=>{master=buf;return buf;}).catch(showError);
  function wake(){
    if(manual)return;
    stage.classList.remove('idle');clearTimeout(idleTimer);
    if(playing&&!drag)idleTimer=setTimeout(()=>{
      if(!drag&&playing&&!$('transport').matches(':hover'))stage.classList.add('idle');
    },2300);
  }
  function silence(){
    if(source){
      const g=level.gain,now=audio.currentTime;
      g.cancelScheduledValues(now);g.setValueAtTime(g.value,now);
      g.linearRampToValueAtTime(0,now+.012);source.stop(now+.013);source=null;
    }
  }
  function current(){
    return source?clamp(base+(audio.currentTime-origin)*rate,0,90):t;
  }
  function stop(){
    const val=current();playing=false;
    silence();cancelAnimationFrame(anim);setFrame(val);wake();
  }
  function loop(){
    if(!playing||!source)return;
    let next=current();
    if(next>=90){stop();return}
    setFrame(next);
    anim=requestAnimationFrame(loop);
  }
  function run(){
    silence();
    if(!playing||!master||drag)return;
    source=audio.createBufferSource();source.buffer=master;source.playbackRate.value=rate;
    level=audio.createGain();level.gain.value=0;
    level.gain.linearRampToValueAtTime(muted?0:1,audio.currentTime+.014);
    source.connect(level);level.connect(audio.destination);
    base=t;origin=audio.currentTime;source.start(origin,base);
    cancelAnimationFrame(anim);anim=requestAnimationFrame(loop);
  }
  async function play(){
    if(t>=90)setFrame(0);
    if(!audio)audio=new AudioContext();
    playing=true;sync();wake();
    await Promise.all([audio.resume(),synthesis]);run();
  }
  function toggle(){playing?stop():play().catch(showError)}
  function seek(next){
    const resume=playing;
    silence();setFrame(next);
    if(resume&&!drag)run();
  }
  function hide(){
    manual=!manual;stage.classList.toggle('hidden',manual);
    $('transport').inert=manual;
    if(!manual)wake();
  }
  function sound(){
    muted=!muted;stage.classList.toggle('muted',muted);
    $('sound').setAttribute('aria-label',muted?'음소거 해제':'음소거');
    if(source)level.gain.setTargetAtTime(muted?0:1,audio.currentTime,.007);
  }
  async function full(){
    if(document.fullscreenElement)await document.exitFullscreen();
    else await stage.requestFullscreen();
  }
  $('play').onclick=toggle;
  canvas.onclick=()=>{if(manual)hide();else toggle()};
  $('full').onclick=()=>full().catch(console.warn);$('hide').onclick=hide;$('sound').onclick=sound;
  stage.addEventListener('pointermove',wake);
  stage.addEventListener('pointerdown',wake);
  $('transport').addEventListener('pointerleave',wake);
  const speed=$('speed');
  speed.onchange=()=>{
    const val=current();silence();rate=Number(speed.value);
    $('factor').textContent=rate+'×';setFrame(val);if(playing)run();
    speed.blur();
  };
  slider.addEventListener('pointerdown',e=>{
    drag=true;restore=playing;
    slider.setPointerCapture(e.pointerId);
    if(playing)stop();
  });
  slider.oninput=()=>seek(Number(slider.value));
  slider.onpointermove=e=>{
    let rect=slider.getBoundingClientRect(),f=clamp((e.clientX-rect.left)/rect.width);
    $('hoverTime').textContent=clockLabel(f*90);$('hoverTime').style.left=f*100+'%';
  };
  function finishDrag(){
    if(!drag)return;
    drag=false;
    if(restore&&t<90)play().catch(showError);
    restore=false;wake();
  }
  slider.onlostpointercapture=finishDrag;
  slider.onpointercancel=finishDrag;
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return;
    let key=e.key.toLowerCase();
    if(e.target===speed&&key!=='h')return;
    if(key===' '||key==='k'){e.preventDefault();if(!e.repeat)toggle()}
    else if(key==='h')hide();
    else if(key==='f')full().catch(console.warn);
    else if(key==='m')sound();
    else if(key==='arrowleft'||key==='arrowright'){
      e.preventDefault();seek(current()+(key==='arrowleft'?-1:1)*(e.shiftKey?1/60:1));
    }else if(key==='home'||key==='end'){
      e.preventDefault();seek(key==='home'?0:90);
    }else return;
    wake();
  });
}
// Verification uses the actual drawing path at full resolution, not screenshots
// of the DOM. The benchmark waits for a GPU readback after each frame.
async function verify(){
  window.__verify={done:false,checks:[]};
  const checks=window.__verify.checks;
  $('transport').hidden=true;
  report.hidden=false;
  const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
  function status(label){
    report.textContent=label;
  }
  const targets=[.375,5.25,9,14.1,19.5,26.17,30.64,37.5,42,47.3,49.51,53.95,54,57.375,62.4,66.1,72,76.5,80.5,87.1];
  const samples=[];
  let diffs=[];
  renderer.draw(0);
  for(const t of targets){
    status('정방향 렌더링  '+clockLabel(t));
    // Approach each sample with four consecutive 60 Hz playback frames.
    for(let j=3;j>=0;j--)renderer.draw(t-j/60);
    samples.push(renderer.pixels());await pause();
  }
  renderer.draw(90);
  for(let i=targets.length-1;i>=0;i--){
    const t=targets[i],later=targets[i+1]||90;
    status('역방향 비교  '+clockLabel(t));
    renderer.draw(mix(t,later,.69));renderer.draw(mix(t,later,.14));renderer.draw(t);
    const a=samples.pop(),b=renderer.pixels();
    const wordsA=new Uint32Array(a.buffer),wordsB=new Uint32Array(b.buffer);
    let count=0,max=0;
    for(let k=0;k<wordsA.length;k++){
      if(wordsA[k]===wordsB[k])continue;
      count++;
      for(let j=k*4;j<k*4+4;j++)max=Math.max(max,Math.abs(a[j]-b[j]));
    }
    diffs.unshift({name:'픽셀 비교 · '+t+' s',pass:count===0,measured:count+' px, Δ '+max,expected:'0 px, Δ 0'});
    await pause();
  }
  checks.push(...diffs);
  const perShot=12,limit=1000/60;
  for(let i=0;i<cuts.length-1;i++){
    const lo=cuts[i],hi=cuts[i+1];
    status('프레임 시간 측정  '+lo+' ~ '+hi+' s');
    for(let j=0;j<2;j++){renderer.draw(lo+j/60);renderer.pixels(1,1)}
    const start=performance.now();
    for(let j=0;j<perShot;j++){
      renderer.draw(mix(lo,hi,(j+.5)/perShot));renderer.pixels(1,1);
    }
    const avg=(performance.now()-start)/perShot;
    checks.push({name:'평균 · '+lo+' ~ '+hi+' s',pass:avg<=limit,measured:+avg.toFixed(3),expected:'≤ 16.667 ms'});
    await pause();
  }
  // Sample the envelopes used by the shader at 120 Hz. Count rising edges in
  // every sliding one-second window, including the fastest playback speed.
  const edges=[];let previous=[false,false,false];
  for(let frame=0;frame<=90*120;frame++){
    const s=timeline(frame/120);
    const active=[s.lightning>.12,s.power>.4,s.response>.12];
    active.forEach((on,i)=>{if(on&&!previous[i])edges.push(frame)});
    previous=active;
  }
  for(const speed of [1,2]){
    let peak=0;
    for(let edge of edges)peak=Math.max(peak,edges.filter(e=>e>=edge&&e<edge+120*speed).length);
    checks.push({name:'1초 최대 번쩍임 · '+speed+'×',pass:peak<=3&&peak>0,measured:peak,expected:'1 ~ 3회'});
  }
  renderer.draw(86);
  const n=checks.filter(v=>v.pass).length;
  report.innerHTML='<strong>1080p 검증　'+n+' / '+checks.length+' 통과</strong><p>시각 20곳 · 샷당 12프레임 · 조명 신호 120 Hz</p><table><thead><tr><th>검사</th><th>측정값</th><th>기준</th><th>판정</th></tr></thead><tbody>'+
    checks.map(c=>'<tr><td>'+c.name+'</td><td>'+c.measured+'</td><td>'+c.expected+'</td><td class="'+(c.pass?'pass':'fail')+'">'+(c.pass?'통과':'실패')+'</td></tr>').join('')+'</tbody></table>';
  window.__verify={done:true,checks};
}
try{
  renderer=makeRenderer(canvas);
  if(params.get('verify')==='1')verify().catch(showError);
  else player();
}catch(e){showError(e)}
