// Use the production player, queue, speed changes and HUD. Only wall time and AV are virtual.
(function(){
'use strict';
if(new URLSearchParams(location.search).get('verify')!=='1')return;
document.body.classList.add('testing');
const box=document.getElementById('verification');
box.hidden=false;
box.innerHTML='<h2>스타 체인 · 재생 검증</h2><p id="status">1,000판을 준비하고 있어요.</p><table><thead><tr><th>검사 항목</th><th>결과</th><th>측정값</th><th>기댓값</th></tr></thead><tbody></tbody></table><p id="details"></p>';
const status=document.querySelector('#status'), tbody=box.querySelector('tbody');
const E=StarEngine, {Session,plan}=StarPlayer, N=1000;
const checks=[];
window.__verify={done:false,checks};
function check(name,measured,expected){
  checks.push({name,pass:measured===expected,measured,expected});
}
function display(){
  tbody.innerHTML=checks.map(c=>'<tr><td>'+c.name+'</td><td><b class="'+(c.pass?'':'fail')+'">'+(c.pass?'통과':'실패')+'</b></td><td>'+c.measured+'</td><td>'+c.expected+'</td></tr>').join('');
}
function equalList(a,b){return a.length===b.length && a.every((v,i)=>v===b[i]);}
function same(a,b){
  return ['round','moves','score','turn','phase','best','seed'].every(k=>a[k]===b[k])&&
    ['effects','offers','board'].every(k=>equalList(a[k],b[k]));
}
const ids=['round','score','goal','gain','combo','hearts'];
const dom=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
function numeric(el,n){
  const str=el.textContent.replace(/^\+/,'');
  if(n<10000000n)return str===n.toLocaleString('en-US');
  const [base,power]=str.split('e'),digits=String(n);
  if(Number(power)!==digits.length-1||!/^\d(\.\d{1,4})?$/.test(base))return false;
  const precision=base.replace('.','').padEnd(5,'0');
  return precision===digits.slice(0,5);
}
function readHUD(p,ref) {
  StarUI.paintResult(p.view);
  const s=ref.result,g=E.goals[s.round-1];
  return numeric(dom.score,s.score)&&numeric(dom.goal,g)&&numeric(dom.gain,ref.points)&&
    dom.score.title.replaceAll(',','')===String(s.score)&&dom.goal.title.replaceAll(',','')===String(g)&&
    Number(dom.round.textContent)===s.round&&dom.hearts.querySelectorAll('img:not(.used)').length===s.moves&&
    dom.combo.firstElementChild.textContent===ref.steps+' 연쇄'&&dom.combo.lastElementChild.textContent===ref.waves+' / '+ref.waves+' 파동';
}
let inputs=0,domPass=0,renders=0,rewinds=0,graphs=0,parallel=0,queued=0,drained=0,changed=0,events=0,won=0,deepest=0;
const modes=[1,2,4,Infinity,'change','queue'], success=modes.map(()=>0);
const seeds=E.rng(0x5fac2026);
function reference(initial,rng){
  const moves=[];
  let s=initial;
  do {
    const groups=E.groups(s.board);
    const i=rng.int(5)?groups[rng.int(3)][0]:rng.int(49);
    const run=E.resolve(s,i);
    s=run.result;
    const beats=plan(run.events),depth=[];
    for(const b of beats)for(const e of b.items)depth[e.id]=b.i;
    const valid=run.events.every(e=>e.after.every(id=>depth[id]<depth[e.id])&&
      depth[e.id]===1+Math.max(-1,...e.after.map(id=>depth[id])));
    if(valid)graphs++;
    if(beats.some(b=>b.items.length>1))parallel++;
    events+=run.events.length; inputs++;deepest=Math.max(deepest,beats.length);
    const move={i,result:s,points:run.points,steps:beats.length,count:run.events.length,waves:run.waves};
    if(s.phase==='reward'){
      move.reward=s.offers[rng.int(3)];
      s=E.pick(s,move.reward);
    }
    moves.push(move);
  }while(s.phase==='play');
  if(s.phase==='win')won++;
  return {moves,final:s};
}
function simulate(mode,initial,ref,rng){
  let index=0,ok=true;
  const session=new Session(initial,{
    end(p){
      const move=ref.moves[index],v=p.view;
      const correct=move.i===p.run.index&&same(session.state,move.result)&&
        v.count===move.count&&v.step===move.steps&&v.gain===move.points&&v.waves===move.waves&&
        v.score===move.result.score&&v.moves===move.result.moves&&v.round===move.result.round&&
        equalList(v.board,move.result.board);
      if(!correct)ok=false;
      renders++;if(readHUD(p,move))domPass++;else ok=false;
    }
  });
  for(const move of ref.moves){
    if(!session.player)session.input(move.i);
    else if(mode==='queue'&&session.player.run.index===move.i)drained++;
    const p=session.player;
    if(!p||!same(session.state,move.result)||p.cursor!==0)return false;
    const dt=29+rng.int(94);
    if(mode==='change'){
      session.advance(p.duration*.21,1);
      session.advance(p.duration*.12,2);
      session.advance(p.duration*.075,4);
      if(p.cursor>0&&!p.done)changed++;
      session.advance(p.duration,rng.int(2)?1:Infinity);
    }else if(mode==='queue'){
      session.advance(p.duration*.17,2);
      if(index+1<ref.moves.length){
        const next=ref.moves[index+1].i;
        const test=(next+1)%49;
        session.input(test);session.input(test); // queue, cancel, replace
        if(session.queued!==null)ok=false;
        session.input(test);session.input(next);
        queued++;
        if(session.queued!==next||session.player!==p||!same(session.state,move.result))ok=false;
      }
      while(!p.done)session.advance(dt,4);
    }else{
      while(!p.done)session.advance(dt,mode);
    }
    if(move.reward!==undefined)session.choose(move.reward);
    index++;
  }
  const finished=ok&&!session.player&&session.queued===null&&same(session.state,ref.final);
  if(mode==='change'&&finished){
    // Reuse the last log, seek in both directions, and finish without a second commitment.
    index--;
    session.play(true);
    const p=session.player;
    p.seek(Math.ceil(p.beats.length*.8));
    p.seek(2);
    session.advance(p.duration,2);
    if(ok&&same(session.state,ref.final)&&!session.player)rewinds++;
  }
  return finished;
}
let count=0;
const start=performance.now();
function batch(){
  try {
    const until=performance.now()+48;
    do {
      const seed=seeds.int(4294967296),s=E.initial(seed),rng=E.rng(seed^0x914bcabe);
      const ref=reference(s,rng);
      modes.forEach((m,k)=>{if(simulate(m,s,ref,rng))success[k]++;});
      count++;
    }while(count<N&&performance.now()<until);
    status.textContent=count+' / '+N+'판 · '+inputs.toLocaleString()+'수 · 화면 숫자 '+renders.toLocaleString()+'회 검사';
    if(count<N){setTimeout(batch,0);return;}
    ['1배속','2배속','4배속','즉시 완료','도중 배속 변경','다음 수 예약'].forEach((n,i)=>check(n+' · 최종 상태 (판)',success[i],N));
    check('화면 숫자와 엔진 일치 (회)',domPass,inputs*modes.length+N);
    check('되감기 후 재생 (판)',rewinds,N);
    check('배속 전환 실행 (수)',changed,inputs);
    check('예약 실행 (수)',drained,inputs-N);
    check('예약 등록 (수)',queued,inputs-N);
    check('인과 순서와 동시 재생 (수)',graphs,inputs);
    const demo=E.resolve(E.initial(123,true),24),demoBeats=plan(demo.events);
    checks.push({name:'데모 연쇄 (단계)',pass:demoBeats.length>60,measured:demoBeats.length,expected:'> 60'});
    display();
    document.querySelector('#details').textContent='고정 시드 무작위 플레이 · 10라운드 클리어 '+won+'판 · 사건 '+events.toLocaleString()+'개 · 동시 발동이 있는 수 '+parallel.toLocaleString()+'회 · 최장 '+deepest+'단계 · '+((performance.now()-start)/1000).toFixed(2)+'초';
  }catch(error){
    checks.push({name:'검사 실행',pass:false,measured:String(error),expected:'오류 없음'});display();console.error(error);
  }
  window.__verify={done:true,checks};
}
setTimeout(batch,0);
})();
