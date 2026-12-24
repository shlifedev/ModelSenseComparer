// Pure simulation. Coordinates and effect IDs are stable across an entire run.
(function (root) {
  'use strict';
  const SIZE = 7;
  const goals = ['850','6500','120000','8000000','2000000000','2000000000000',
    '10000000000000000','200000000000000000000','10000000000000000000000000','1'+'0'.repeat(30)].map(BigInt);
  const shapes = ['별','다이아','하트','달','클로버'];
  const cards = [];
  function card(name, icon, color, desc, extra) {
    cards.push({id:cards.length, name, icon, color, desc, ...extra});
  }
  card('혜성 폭탄','bomb','#ff9976','3개 이상 연결하면 주변 블록 2개가 더 터져요.', {blast:q=>q.n>=3?2:0});
  card('별가루','dust','#ffda60','터진 블록 하나당 5점을 추가해요.', {add:q=>q.count*5});
  card('쌍둥이별','twins','#6eecff','2개 이상 연결하면 연쇄 점수가 2배가 돼요.', {mult:q=>q.n>=2?2:1});
  card('에너지 파동','wave','#c59aff','첫 묶음이 4개 이상이면 파동이 1번 늘어나요.', {wave:q=>q.w===1&&q.n>=4});
  card('연쇄 반응','atom','#7cdbff','두 번째 파동부터 점수 ×2',{mult:q=>q.w>1?2:1});
  card('궤도 공명','orbit','#ff9dd6','짝수 번째 파동마다 점수 ×4',{mult:q=>q.w%2===0?4:1});
  card('성운 엔진','rocket','#ffaf73','한 파동에 5개 이상 터지면 점수 ×2',{mult:q=>q.count>=5?2:1});
  card('폭발 전이','fire','#ff9161','추가 폭발이 일어나면 점수 ×2',{mult:q=>q.count>q.n?2:1});
  card('초신성','nova','#ffda60','4개 이상 연결하면 점수 ×4',{mult:q=>q.n>=4?4:1});
  card('혜성 꼬리','comet','#61eeff','매 파동에 주변 1개 추가 폭발, 점수 ×2',{blast:()=>1,mult:()=>2});
  card('프리즘','prism','#9cbdff','한 파동에 2종 이상 터지면 점수 ×2',{mult:q=>q.colors.size>=2?2:1});
  card('반사 위성','satellite','#a9a1ff','첫 블록과 모양이 다른 묶음이면 점수 ×3',{mult:q=>q.type!==q.start?3:1});
  card('시동 장치','bolt','#ffdf76','첫 파동 점수 ×8, 이후 ×2',{mult:q=>q.w===1?8:2});
  card('시간 왜곡','clock','#95ffe2','첫 묶음이 3개 이상이면 파동 +1, 매 파동 점수 ×2',{wave:q=>q.w===1&&q.n>=3,mult:()=>2});
  card('오로라','aura','#b298ff','홀수 번째 파동마다 점수 ×4',{mult:q=>q.w%2?4:1});
  card('우주 자석','magnet','#ff889f','3개 이하로 연결하면 주변 3개 추가 폭발, 매 파동 점수 ×2',{blast:q=>q.n<=3?3:0,mult:()=>2});
  card('유성우','rain','#86dfff','모서리나 가장자리에 닿은 묶음이면 점수 ×4',{mult:q=>q.edge?4:1});
  card('블랙홀','hole','#dca3ff','누적 폭발 10개부터 점수 ×3',{mult:q=>q.total>=10?3:1});
  card('별빛 시계','watch','#ffe193','세 번째 파동마다 점수 ×9',{mult:q=>q.w%3===0?9:1});
  card('핵융합','fusion','#80ffb1','파동마다 4~5개 폭발 시 점수 ×2, 6개 이상 ×3',{mult:q=>Math.min(3,Math.max(1,Math.floor(q.count/2)))});
  shapes.forEach((s,k)=>card(s+' 코어',k,['#ffda60','#6ce6ff','#ff89ad','#d29aff','#88f8ae'][k],
    s+'로 시작하면 매 파동 점수 ×3, 그 외 ×2',{mult:q=>q.start===k?3:2}));

  // One 32-bit PRNG stream, saved with the board. No entropy during replay.
  function rng(seed) {
    let x=seed>>>0;
    return {int(n) {x=(Math.imul(1664525,x)+1013904223)>>>0; return Math.floor(x*n/4294967296);},
      get state(){return x;}};
  }
  const neighbors=Array.from({length:49},(_,i)=>[i>=7?i-7:-1,i%7?i-1:-1,i%7!==6?i+1:-1,i<42?i+7:-1].filter(k=>k>=0));
  function group(board,i,seen=new Uint8Array(49)){
    const list=[i]; seen[i]=1;
    for(let j=0;j<list.length;j++) for(const p of neighbors[list[j]]) {
      if(!seen[p] && board[p]===board[i]) {seen[p]=1; list.push(p);}
    }
    return list;
  }
  function groups(board){
    const seen=new Uint8Array(49), all=[];
    for(let i=0;i<49;i++) if(!seen[i]) all.push(group(board,i,seen));
    return all.sort((a,b)=>b.length-a.length);
  }
  function initial(seed=371, demo=false) {
    const rand=rng(seed);
    const board=Array.from({length:49},()=>rand.int(5));
    // A guaranteed opening with a connected group and space to build around it.
    const kind=rand.int(5);
    for(const i of [16,17,23,24]) board[i]=kind;
    return {seed:rand.state,board,round:demo?10:1,score:0n,moves:3,turn:0,phase:'play',offers:[],
      effects:demo?[0,1,2,3,9,13,12,10,7,5,4,14,6]:[0,1,2,3],best:0};
  }
  function pick(state,id){
    if(state.phase!=='reward' || !state.offers.includes(id)) throw Error('Invalid reward');
    return {...state,round:state.round+1,score:0n,moves:3,phase:'play',offers:[],effects:[...state.effects,id]};
  }
  function resolve(state,index){
    if(state.phase!=='play'||!Number.isInteger(index)||index<0||index>=49) throw Error('Invalid move');
    const rand=rng(state.seed), equipped=state.effects.map(id=>cards[id]), events=[];
    let board=state.board, points=0n, waves=state.round, total=0;
    const start=board[index], selection=group(board,index);
    // 'after' is the complete set of direct prerequisites. Only joins synchronize branches.
    function emit(kind,after,data={}) {
      const id=events.length;
      events.push({id,kind,after,...data});
      return id;
    }
    let tail=[emit('select',[],{index,selection,moves:state.moves-1,waves})];
    for (let w=1; w<=waves; w++){
      const core=w===1?selection:groups(board)[0], n=core.length;
      const q={type:board[core[0]],n,w,start,edge:core.some(p=>p<7||p>=42||p%7===0||p%7===6)};
      const hit=new Set(core);
      const main=emit('burst',tail,{cells:core,type:q.type,w,delta:BigInt(n*10)});
      points+=BigInt(n*10);
      const breaks=[main], limits=[];
      for(const c of equipped){
        if(c.wave?.(q)) {
          waves++;
          limits.push(emit('extend',[main],{card:c.id,w,extra:1}));
        }
        const count=c.blast?.(q);
        if(!count) continue;
        const cells=[];
        // Disjoint targets, assigned by equipment order from the same pre-blast board.
        for (const i of core) {
          for (const j of neighbors[i]) if(!hit.has(j)){
            cells.push(j); hit.add(j); if(cells.length===count) break;
          }
          if(cells.length===count) break;
        }
        if(cells.length){
          const delta=BigInt(cells.length*10);
          breaks.push(emit('blast',[main],{cells,card:c.id,w,delta})); points+=delta;
        }
      }
      const dest=Array(49), from=Array(49);
      for(let col=0;col<7;col++) {
        let y=6;
        for(let p=col+42;p>=0;p-=7) if(!hit.has(p)) {
          dest[7*y+col]=board[p]; from[7*y+col]=p; y--;
        }
        for(let row=y;row>=0;row--){
          dest[7*row+col]=rand.int(5); from[7*row+col]=7*(row-y-1)+col;
        }
      }
      const fall=emit('fall',breaks,{board:dest,from,w});
      total+=hit.size;
      Object.assign(q,{count:hit.size,colors:new Set(Array.from(hit,i=>board[i])),total});
      const awards=[];
      for(const c of equipped) if(c.add){
        const delta=BigInt(c.add(q)); points+=delta;
        awards.push(emit('bonus',breaks,{card:c.id,w,delta}));
      }
      let scoreDeps=awards.length?awards:breaks;
      for(const c of equipped) {
        const factor=c.mult?.(q);
        if(factor>1) {
          const delta=points*BigInt(factor-1);
          scoreDeps=[emit('multiply',scoreDeps,{card:c.id,w,factor,delta})];
          points+=delta;
        }
      }
      tail=[fall,...scoreDeps,...limits]; board=dest;
    }
    emit('final',tail,{factor:2,delta:points,w:waves});
    points*=2n;
    const score=state.score+points, moves=state.moves-1;
    const phase=score>=goals[state.round-1]?(state.round===10?'win':'reward'):moves===0?'lost':'play';
    const offers=[];
    if(phase==='reward'){
      const pool=cards.map(c=>c.id).filter(i=>!state.effects.includes(i));
      while(offers.length<3) offers.push(pool.splice(rand.int(pool.length),1)[0]);
    }
    const result={...state,board,seed:rand.state,score,phase,moves,offers,turn:state.turn+1,best:Math.max(state.best,events.length)};
    return {before:state,events,result,index,points,waves,total};
  }
  root.StarEngine={SIZE,goals,shapes,cards,initial,group,groups,pick,resolve,rng};
})(globalThis);
