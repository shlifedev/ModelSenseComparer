(function(){
'use strict';
const E=StarEngine, {Session}=StarPlayer, $=s=>document.querySelector(s);
const params=new URLSearchParams(location.search), isDemo=params.get('demo')==='1', verify=params.get('verify')==='1';
const paths={
  pause:'M8 5v14M16 5v14',
  play:'M6 4l13 8-13 8z',
  sound:'M2 9h4l5-5v16l-5-5H2z M15 8q4 4 0 8 M18 5q7 7 0 14',
  mute:'M2 9h4l5-5v16l-5-5H2z M16 9l6 6m0-6-6 6',
  reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
  back:'M9 6l-6 6 6 6z M20 6l-7 6 7 6z',
  skip:'M3 6l8 6-8 6z M13 6l8 6-8 6z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9c0-4 7-4 6 0 0 2-3 2-3 4 M12 17h.01',
  book:'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1z M12 6v14',
  target:'M21 12a9 9 0 1 1-9-9 M16 12a4 4 0 1 1-4-4 M12 12l8-8 M17 7V4l3-2 1 2 2 1-3 2z',
  list:'M3 4h13M3 10h9M3 16h5M19 11v9M15 16l4 4 4-4',
  expand:'M3 9V4h6M15 4h6v5M21 15v5h-6M9 20H3v-5',
  bolt:'M12 1h9l-7 9h6L6 24l4-10H4z',
  flag:'M3 2h3v20H3zM7 3h8v2h7v11h-7v-2H7z',
  close:'M6 6l12 12M6 18 18 6'
};
function icon(type){
  const solid=['bolt','flag','skip','back'].includes(type);
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[type]+'" stroke="'+(solid?'none':'currentColor')+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.45" fill="'+(solid?'currentColor':'none')+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
$('#logo').src=Art.url('logo');$('#pilot').src=Art.url('pilot');
const grid=$('#grid'),modal=$('#modal'),fx=$('#fx');
const cells=[],hearts=[],cardNodes=new Map();
const colors=['#ffde54','#4eeaff','#ff7ba2','#cc91ff','#59f894'];
function exact(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');}
function fmt(n,digits=5){
  const s=String(n);
  if(s.length<=7)return exact(n);
  const dec=s.slice(1,digits).replace(/0+$/,'');
  return s[0]+(dec?'.'+dec:'')+'e'+(s.length-1);
}
function stats(view,gain=true){
  const target=E.goals[view.round-1], amount=fmt(view.score);
  $('#round').textContent=String(view.round).padStart(2,'0');
  $('#goal').textContent=fmt(target);
  $('#goal').title=exact(target);
  const score=$('#score');
  score.firstElementChild.textContent=amount;
  score.style.setProperty('--amount',Math.min(1,6.7/amount.length)+'em');
  score.title=exact(view.score);
  $('#gain').textContent=gain&&view.gain?'+'+fmt(view.gain):'';
  $('#progress').style.width=Math.min(100,Number(view.score*10000n/target)/100)+'%';
  const lives=$('#hearts');
  lives.setAttribute('aria-label',view.moves+'회');
  for(let i=0;i<3;i++)hearts[i].classList.toggle('used',i>=view.moves);
}
$('#score').innerHTML='<span>0</span>';
for(let i=0;i<3;i++){
  const img=new Image(); img.src=Art.url(2); img.alt='';hearts.push(img);$('#hearts').append(img);
}
const tiles=Array.from({length:5},(_,i)=>Art.url(i));
function drawBoard(board){
  for(let i=0;i<49;i++){
    const cell=cells[i],v=board[i];
    if(cell.value===String(v))continue;
    cell.dataset.t=cell.value=v;
    const img=cell.firstChild;
    img.hidden=v<0;
    if(v>=0) img.src=tiles[v];
    cell.setAttribute('aria-label',(1+Math.floor(i/7))+'행 '+(i%7+1)+'열 '+(E.shapes[v]||'빈칸'));
  }
}
function cardHTML(id,selectable=false){
  const c=E.cards[id], tag=selectable?'button':'article';
  return '<'+tag+' class="card" data-id="'+id+'" style="--ink:'+c.color+'"><img alt="" src="'+Art.url(c.icon)+'"><div><h3>'+c.name+'</h3><p>'+c.desc+'</p></div></'+tag+'>';
}
function equipment(state,live=false){
  $('#cardTitle').textContent=live?'효과별 점수':'장착 효과';
  $('#slots').textContent=state.effects.length+' / 13';
  const list=$('#cards');
  list.classList.toggle('ledger',live);
  list.innerHTML=state.effects.map(id=>cardHTML(id)).join('');
  if(live)for(const node of list.children){
    const desc=node.querySelector('p');
    node.title=desc.textContent;
    desc.textContent='·';
  }
  cardNodes.clear();for(const el of list.children)cardNodes.set(Number(el.dataset.id),el);
  list.classList.toggle('stacked',state.effects.length>4);
  list.scrollTop=live?0:list.scrollHeight;
}
function contributions(v){
  for(const [id,node] of cardNodes){
    const val=v.benefit[id];
    const target=node.querySelector('p');
    const label=(v.extra[id]?'파동 +1 ':'')+(val?'+'+fmt(val,4):v.extra[id]?'':'·');
    if(target.textContent!==label){
      target.textContent=label;
      node.title=E.cards[id].desc+'  /  +'+exact(val);
    }
  }
}
function chainStats(v){
  $('#combo').innerHTML='<b>'+v.step+' 연쇄</b><span>'+v.wave+' / '+v.waves+' 파동</span>';
}
function paintResult(view){
  stats(view);chainStats(view);
}
const ui={paintResult};
window.StarUI=ui;
if(verify)return;

let game, speed=1, sound=true, ac, master, lastFrame=0, stamp=0, lastLog=[], hovered=null;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

function unlockSound(){
  if(!sound||!window.AudioContext)return;
  if(!ac){
    try{ac=new AudioContext();}catch{return;}
    master=ac.createGain();master.gain.value=.36;master.connect(ac.destination);
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
}
function voice(hz,amp,len,offset=0){
  if(!sound||!ac||ac.state!=='running')return;
  const t=ac.currentTime+offset, osc=ac.createOscillator(),g=ac.createGain();
  osc.frequency.value=hz;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.009);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);
  osc.connect(g);g.connect(master);osc.start(t);osc.stop(t+len+.02);
}
// Pentatonic Shepard tones. Octave weights fade at both ends of the fixed band.
function note(step,ending,rate){
  if(ending){
    [196,293.66,392,493.88,587.33,783.99].forEach((f,i)=>voice(f,.115,.68,i*.024));
    return;
  }
  const pitch=[0,2,4,7,9][step%5]/12;
  for(let oct=-2;oct<=1;oct++){
    const p=pitch+oct;
    const amp=Math.exp(-2.4*p*p);
    voice(392*2**p,.24*amp/Math.sqrt(rate),.29/Math.sqrt(rate));
  }
}
document.addEventListener('pointerdown',unlockSound,{passive:true});
document.addEventListener('keydown',unlockSound);
$('#sound').onclick=()=>{
  sound=!sound;
  if(sound)unlockSound();
  if(master)master.gain.value=sound?.36:0;
  const btn=$('#sound');btn.innerHTML=icon(sound?'sound':'mute');
  btn.title=sound?'소리 끄기':'소리 켜기';btn.setAttribute('aria-label',btn.title);
  if(sound)note(2,false,1);
};
function notice(message='',timeout=0){
  const el=$('#notice');el.textContent=message;el.hidden=!message;
  const current=++stamp;
  if(timeout)setTimeout(()=>{if(stamp===current)showQueue();},timeout);
}
function showQueue(){
  for(let i=0;i<49;i++)cells[i].classList.toggle('marked',game.queued===i);
  if(paused){notice();return;}
  if(game.player&&['lost','win'].includes(game.state.phase)){
    notice(game.replaying?'다시 보는 중':isDemo?'데모 재생 중':'마지막 수');return;
  }
  notice(game.queued!==null?'다음 수 예약 · 다시 눌러 취소':game.replaying?'다시 보는 중':game.player?'다음 수를 누르면 예약돼요':'');
}
function clearHover(){
  hovered=null;
  for(const c of cells)c.classList.remove('linked');
  $('#hint').innerHTML='같은 모양이 붙어 있는<br>블록을 눌러 보세요!';
}
function hover(i){
  if(game.player||game.state.phase!=='play'||modal.open||hovered===i)return;
  clearHover();hovered=i;
  const group=E.group(game.state.board,i);
  group.forEach(k=>cells[k].classList.add('linked'));
  $('#hint').innerHTML='<strong>'+E.shapes[game.state.board[i]]+' '+group.length+'개 연결</strong><br>'+(group.length>=4?'보너스 파동 +1':group.length===3?'혜성 폭탄 발동!':'4개부터 추가 파동!');
}
function select(i){
  if(game.player){
    if(!game.input(i))notice('이번 판의 마지막 수예요',1000);
    else showQueue();
  } else if(!game.input(i)) showResult();
}
for(let i=0;i<49;i++){
  const c=document.createElement('button');c.className='cell';c.innerHTML='<img alt="" draggable="false">';
  c.onpointerenter=e=>{if(e.pointerType!=='touch')hover(i);};
  c.onfocus=()=>{if(c.matches(':focus-visible'))hover(i);};
  c.onclick=()=>select(i);
  c.onkeydown=e=>{
    const next={ArrowDown:7,ArrowUp:-7,ArrowLeft:-1,ArrowRight:1}[e.key];
    if(next){e.preventDefault();cells[(49+i+next)%49].focus();}
  };
  grid.append(c);cells.push(c);
}
grid.onpointerleave=clearHover;
grid.addEventListener('focusout',clearHover);
function setSpeed(v){
  speed=v;
  document.querySelectorAll('#speeds button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.speed)===speed)));
  if(game?.player&&speed===Infinity){if(paused)pause(false);tick(performance.now());}
}
$('#speeds').onclick=e=>{if(e.target.dataset.speed)setSpeed(Number(e.target.dataset.speed));};
function replay(){
  if(!game.last||game.player)return;
  modal.close();
  if(speed===Infinity)setSpeed(1);
  game.play(true);
}
$('#replay').onclick=()=>game.player?pause(!paused):replay();

function rowData(e){
  if(e.card!==undefined){
    const c=E.cards[e.card];return [c.name,c.icon,c.color];
  }
  if(e.kind==='burst') return [E.shapes[e.type]+' '+e.cells.length+'개',e.type,colors[e.type]];
  if(e.kind==='final')return ['피날레','nova','#ffde54'];
  return [e.kind==='fall'?'블록 낙하':'시작','rocket','#bad0ff'];
}
function logLine(e,detail=false){
  const [name,pic,color]=rowData(e);
  const amount=e.extra?'파동 +1':e.delta?'+'+fmt(e.delta,detail?5:3):'';
  return '<div class="event" title="'+(e.delta?'+'+exact(e.delta):name)+'"><img alt="" src="'+Art.url(pic)+'"><span style="color:'+color+'">'+name+(e.factor?' ×'+e.factor:'')+'</span><b>'+amount+'</b></div>';
}
function clearLog(){
  $('#recent').replaceChildren();lastLog=[];$('#combo').textContent='';
}
function updateLog(p,items){
  for(const e of items)if(e.delta||e.extra){
    lastLog.push(e);
    if(lastLog.length>8) lastLog.shift();
  }
  chainStats(p.view);
  $('#recent').innerHTML=lastLog.slice().reverse().map(e=>logLine(e)).join('');
}
function animate(element,frames,ms,easing='ease-out'){
  if(reduce)return;
  const motion=element.animate(frames,{duration:Math.max(65,ms),easing});
  return motion;
}
function scatter(x,y,color,count,scale){
  if(reduce)return;
  const frag=document.createDocumentFragment();
  for(let k=0;k<count;k++){
    const bit=document.createElement('i');
    const a=Math.PI*2*(k+.2*Math.random())/count,d=scale*(.52+Math.random()*.67);
    bit.className='bit';bit.style.cssText='left:'+x+'%;top:'+y+'%;background:'+(k%3?color:'white');
    frag.append(bit);
    const motion=animate(bit,[{transform:'scale(1.6)',opacity:1},{transform:'translate('+Math.cos(a)*d+'px,'+Math.sin(a)*d+'px) scale(.5)',opacity:0}],300+Math.random()*160);
    motion.onfinish=()=>bit.remove();
  }
  fx.append(frag);
}
function flash(e,beat,p,rate){
  const [name,,color]=rowData(e);
  if(e.selection)for(const i of e.selection){
    animate(cells[i],[{boxShadow:'inset 0 0 12px white'},{boxShadow:'inset 0 0 28px '+colors[p.view.board[i]],transform:'scale(.91)'},{boxShadow:'inset 0 0 20px white',transform:'scale(1.02)'}],beat.ms/rate);
  }
  if(e.cells)for(const i of e.cells){
    const c=cells[i], x=(i%7+.5)*13.45+3,y=(Math.floor(i/7)+.5)*13.45+3;
    animate(c,[{background:color,transform:'scale(1.03)'},{background:'#262d54',transform:'scale(.92)'},{transform:'scale(1)'}],Math.min(210,beat.ms/rate*1.5));
    scatter(x,y,color,rate>1?4:8,grid.offsetWidth/10);
  }
  if(e.kind==='fall'&&!reduce){
    for(let i=0;i<49;i++){
      const dist=i-e.from[i];if(!dist)continue;
      animate(cells[i].firstChild,[{transform:'translateY(-'+Math.min(350,dist/7*132)+'%)',opacity:.4},{transform:'translateY(4%)'},{transform:'none',opacity:1}],Math.min(290,beat.ms/rate*1.6),'cubic-bezier(.3,.09,.4,1)');
    }
  }
  if(e.card!==undefined){
    const c=cardNodes.get(e.card);
    if(c){c.classList.add('lit');const n=c.dataset.pulse=String(beat.i);
      setTimeout(()=>{if(c.dataset.pulse===n)c.classList.remove('lit');},230);}
  }
  if(!e.delta)return;
  const end=e.kind==='final';
  for(const node of fx.querySelectorAll('.float')){
    if(node.dataset.beat!==String(beat.i))node.remove();
  }
  const popup=document.createElement('div');
  popup.className='float'+(end?' finish':'');popup.dataset.beat=beat.i;
  popup.style.setProperty('--ink',color);
  if(end){
    fx.replaceChildren();$('#machine').classList.remove('hold');
    popup.innerHTML='<em>'+p.view.step+' CHAIN</em><strong>+'+fmt(p.view.gain)+'</strong>';
    scatter(50,50,'#ffdd50',50,grid.offsetWidth*.59);
    animate($('#machine'),[{transform:'scale(1.025)'},{transform:'scale(.99)'},{transform:'none'}],340);
  }else{
    const co=e.cells?.[0];
    const x=co===undefined?50:Math.max(25,Math.min(75,((co%7)+.5)*100/7));
    const y=co===undefined?50:Math.max(15,Math.min(85,(Math.floor(co/7)+.5)*100/7));
    const multi=beat.items.filter(item=>item.delta);
    const rank=multi.indexOf(e);
    popup.style.left=(multi.length>1?50:x)+'%';
    popup.style.top=(multi.length>1?(rank+1)*100/(multi.length+1):y)+'%';
    popup.innerHTML='<span>'+name+(e.factor?' ×'+e.factor:'')+'</span><strong>+'+fmt(e.delta,4)+'</strong>';
    if(e.factor)scatter(50,50,color,6,grid.offsetWidth*.3);
  }
  fx.append(popup);
  if(end||beat.ms/rate>125)
    animate(popup,[{scale:'.9',opacity:.92},{scale:'1.04',offset:.5},{scale:'1',opacity:1}],end?300:110);
  if(!end)setTimeout(()=>popup.remove(),Math.max(110,beat.ms/rate+35));
}
let frame=0,paused=false;
function watchControl(){
  const el=$('#replay');
  el.disabled=false;
  el.innerHTML=game.player?(paused?icon('play')+'계속 보기':icon('pause')+'일시 정지'):icon('back')+'다시 보기';
  $('#seek').hidden=!paused;
}
function seek(step){
  const p=game.player;if(!p||!paused)return;
  p.seek(step);
  for(const a of grid.getAnimations({subtree:true}))a.cancel();
  fx.replaceChildren();$('#machine').classList.remove('hold');
  const v=p.view;
  drawBoard(v.board);stats(v);contributions(v);
  lastLog=[];updateLog(p,p.beats.slice(0,p.cursor).flatMap(b=>b.items));
  $('#position').textContent=v.step+' / '+p.beats.length;
  $('#slider').value=v.step;
  $('#prev').disabled=v.step===1;$('#next').disabled=v.step===p.beats.length;
  $('#elapsed').style.width=p.pos/p.duration*100+'%';
}
$('#prev').onclick=()=>seek(game.player.cursor-1);
$('#next').onclick=()=>seek(game.player.cursor+1);
$('#slider').oninput=e=>seek(Number(e.target.value));
function pause(value){
  paused=value;watchControl();
  if(value){
    $('#slider').max=game.player.beats.length;
    seek(game.player.cursor);
    notice();
  }else{
    showQueue();
    lastFrame=performance.now();schedule();
  }
}

function schedule(){
  if(!frame&&game.player&&!paused&&!modal.open)frame=requestAnimationFrame(tick);
}
function tick(now){
  if(frame)cancelAnimationFrame(frame);frame=0;
  if(!game.player||paused||modal.open)return;
  const dt=Math.min(100,Math.max(0,now-lastFrame));lastFrame=now;
  game.advance(dt,speed);
  $('#elapsed').style.width=game.player?game.player.pos/game.player.duration*100+'%':'0';
  schedule();
}
const hooks={
  start(p,replaying){
    clearHover();clearLog();fx.replaceChildren();
    $('#live').hidden=true;$('#stream').hidden=false;
    $('#fullLog').hidden=false;
    $('#machine').classList.add('playing');
    paused=false;watchControl();
    showQueue();
    stats(p.view);drawBoard(p.view.board);equipment(p.run.before,true);
    lastFrame=performance.now();schedule();
  },
  beat(p,b){
    const skip=speed===Infinity;
    if(!skip){
      if(b.items.some(e=>e.cells||e.board))drawBoard(p.view.board);
      stats(p.view);updateLog(p,b.items);contributions(p.view);
      for(const e of b.items)flash(e,b,p,speed);
      if(p.pos-b.at<Math.max(35,b.ms))note(b.i,b.i===p.beats.length-1,speed);
    }
  },
  hold(p){
    fx.replaceChildren();
    $('#machine').classList.add('hold');
    if(sound)voice(147,.12,.55);
  },
  end(p,replaying){
    $('#machine').classList.remove('playing','hold');fx.replaceChildren();
    for(const node of cardNodes.values())node.classList.remove('lit');
    paused=false;watchControl();equipment(game.state);
    drawBoard(p.view.board);paintResult(p.view);lastLog=[];
    updateLog(p,p.run.events.filter(e=>e.extra||e.delta).slice(-8));
    notice();
    // Replaying a previous round from a new one restores the current HUD and loadout.
    if(replaying&&game.state.round!==p.view.round){
      stats(game.state);drawBoard(game.state.board);
    }
    if(game.state.phase!=='play')showResult();
  },
  reward(){
    clearHover();equipment(game.state);stats(game.state);notice();
  }
};
function start(seed,demo){
  if(frame)cancelAnimationFrame(frame);frame=0;
  modal.close();fx.replaceChildren();grid.getAnimations({subtree:true}).forEach(a=>a.cancel());
  game=new Session(E.initial(seed,demo),hooks);
  $('#machine').classList.remove('hold','playing');
  paused=false;watchControl();$('#replay').disabled=true;$('#elapsed').style.width='0';
  $('#live').hidden=false;$('#stream').hidden=true;$('#fullLog').hidden=true;
  clearHover();clearLog();showQueue();stats(game.state);equipment(game.state);drawBoard(game.state.board);
  if(demo)game.input(24);
}
function fresh(){start(Math.floor(Math.random()*4294967296),false);}
function popup(title,content,locked=false){
  modal.className=locked?'locked':'';
  $('#modalInner').innerHTML='<div class="line modalHead"><h2>'+title+'</h2>'+(locked?'':'<button class="close" aria-label="닫기">'+icon('close')+'</button>')+'</div>'+content;
  if(!locked)modal.querySelector('.close').onclick=()=>modal.close();
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
modal.addEventListener('cancel',e=>{if(modal.classList.contains('locked'))e.preventDefault();});
modal.addEventListener('click',e=>{if(e.target===modal&&!modal.classList.contains('locked'))modal.close();});
modal.addEventListener('close',()=>{lastFrame=performance.now();schedule();});
function showResult(){
  const state=game.state,won=state.phase==='win',reward=state.phase==='reward';
  const title=reward?'라운드 '+state.round+' 클리어!':won?'전 라운드 클리어!':'횟수를 모두 썼어요';
  const queue=game.queued!==null;
  popup(title,
    '<div class="result"><img src="'+Art.url(won?'nova':reward?0:'pilot')+'" alt=""><div><b title="'+exact(state.score)+'">'+fmt(state.score)+' 점</b><p>목표 '+fmt(E.goals[state.round-1])+' · '+StarPlayer.plan(game.last.events).length+'단계 연쇄</p></div></div>'+
    (reward?'<div class="pickTitle">다음 라운드에 쓸 효과를 하나 골라 주세요.</div><div class="offer">'+state.offers.map(i=>cardHTML(i,true)).join('')+'</div>':
      '<button id="new" class="primary">새 게임</button>')+
    (queue?'<button id="unqueue">선택 후 예약한 수 실행 · 예약 취소</button>':'')+
    '<div class="actions"><button id="inspect" class="secondary">'+icon('list')+'연쇄 기록</button><button id="again" class="secondary">'+icon('back')+'다시 보기</button></div>',true);
  if(queue)$('#unqueue').onclick=()=>{game.queued=null;showQueue();showResult();};
  if(!reward)$('#new').onclick=fresh;
  $('#again').onclick=replay;
  $('#inspect').onclick=()=>showLog(true);
  for(const el of modal.querySelectorAll('.card'))el.onclick=()=>{
    modal.close();game.choose(Number(el.dataset.id));
  };
}
function showLog(back=false){
  const p=game.player,beats=p?p.beats.slice(0,p.cursor):StarPlayer.plan(game.last.events);
  let total=0n;
  const rows=beats.map(b=>{
    for(const e of b.items)total+=e.delta||0n;
    return '<div class="step"><div class="line"><small>'+(b.i+1)+'단계'+(b.items.length>1?' · 동시 발동':'')+'</small><small title="'+exact(total)+'">누적 +'+fmt(total)+'</small></div>'+b.items.map(e=>logLine(e,true)).join('')+'</div>';
  }).join('');
  popup('연쇄 기록 · '+beats.length+'단계','<div class="logBody">'+rows+'</div><p class="exact">획득 점수 '+exact(total)+'</p>'+(back?'<button class="primary" id="backToResult">결과로 돌아가기</button>':''),back);
  if(back)$('#backToResult').onclick=showResult;
}
$('#fullLog').onclick=()=>showLog();
$('#book').onclick=()=>{
  popup('효과 도감 · '+E.cards.length+'종','<p>밝은 테두리가 현재 장착한 효과예요.</p><div class="library">'+E.cards.map(c=>cardHTML(c.id)).join('')+'</div>');
  for(const node of modal.querySelectorAll('.card'))node.classList.toggle('lit',game.state.effects.includes(+node.dataset.id));
};
$('#help').onclick=()=>{
  popup('게임 방법','<div class="lesson"><img src="'+Art.url('pilot')+'" alt=""><h3>10라운드 동안 별을 터뜨려요!</h3><p>한 라운드에 세 번 눌러 목표 점수를 넘기세요. 클리어할 때마다 효과를 하나 더 장착해요.</p>'+
    '<h3>01　큰 묶음부터</h3><p>한 칸을 누르면 위아래, 양옆으로 붙은 같은 모양이 함께 터져요. 하나당 10점이고 한 칸만 눌러도 횟수가 줄어요. 3개부터 폭탄이, 4개부터 추가 파동이 발동해요.</p>'+
    '<h3>02　파동으로 연쇄 쌓기</h3><p>기본 파동 수는 라운드 번호와 같아요. 첫 파동은 직접 고르고, 다음 파동부터는 블록이 떨어진 뒤 가장 큰 묶음이 터져요. 동점이면 위쪽, 그다음 왼쪽부터 터져요.</p>'+
    '<h3>03　효과 조합하기</h3><p>파동마다 폭발 점수와 별가루를 더한 뒤, 장착 순서대로 이번 수의 누적 점수를 곱해요. 마지막 피날레는 한 번 더 2배! 1e30은 1 뒤에 0이 30개인 수예요.</p>'+
    '<h3>04　다음 수와 다시 보기</h3><p>연출 중 칸을 누르면 그 자리에 다음 수를 예약해요. 같은 칸을 다시 누르면 취소해요. 클리어하면 효과를 고른 직후 실행돼요. 일시 정지를 누르면 한 단계씩 되감을 수 있어요. 연쇄 기록을 펼치면 단계별 점수가 나와요.</p></div>');
};
$('#reset').onclick=()=>{
  popup('새 게임을 시작할까요?','<p>이번 판의 점수와 장착 효과가 초기화돼요.</p><div class="actions"><button class="secondary" id="cancel">취소</button><button class="primary" id="confirm">처음부터</button></div>');
  $('#cancel').onclick=()=>modal.close();$('#confirm').onclick=fresh;
};
start(123,isDemo);
})();
