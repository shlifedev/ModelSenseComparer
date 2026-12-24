(() => {
'use strict'
const D=globalThis.SEA_DATA, {rules:R,cards,relics,enemies}=D
function hash(seed){
 let x=2166136261
 for(const c of String(seed)) x=Math.imul(x^c.charCodeAt(0),16777619)
 return x>>>0 || 1
}
function rng(s,n){
 let x=s.rng
 x^=x<<13; x^=x>>>17; x^=x<<5
 s.rng=x>>>0
 return Math.floor(s.rng/4294967296*n)
}
function shuffle(s,a){
 for(let i=a.length-1;i>0;i--){const j=rng(s,i+1),x=a[i];a[i]=a[j];a[j]=x}
 return a
}
function trace(log,kind,n,detail=''){if(log) log.push({kind,n,detail})}
const card=k=>cards[k%cards.length], plus=k=>k>=cards.length
const amount=(fx,u)=>fx[1]+(u?(fx[2]||0):0)
function draw(b,n,log){
 for(let i=0;i<n && b.hand.length<10;i++){
  if(!b.pile.length){
   if(!b.bin.length) break
   b.pile=shuffle(b,b.bin);b.bin=[]
  }
  const k=b.pile.pop(); b.hand.push(k); trace(log,'drawn',k)
 }
}
function scale(base,power,weak,expose,details){
 let n=base+power
 let str=details?''+base:''
 if(details && power) str+=' + 힘 '+power+' = '+n
 if(weak){n=Math.floor(n*.75); if(details) str+=', 약화 ×0.75 = '+n}
 if(expose){n=Math.floor(n*1.5); if(details) str+=', 취약 ×1.5 = '+n}
 return details?{n,str}:n
}
function reduce(hit,block,hp){
 let stopped=Math.min(hit.n,block), loss=Math.min(hp,hit.n-stopped),str=hit.str
 if(stopped) str+=', 방어 −'+stopped+' = '+(hit.n-stopped)
 if(loss<hit.n-stopped) str+=', 남은 체력 한도 '+loss
 return {raw:hit.n,loss,stopped,str}
}
function intent(b){
 const move=enemies[b.id].moves[(b.turn-1)%enemies[b.id].moves.length]
 const base=Math.round((move[0]+b.depth)*R.attackScale)
 return {...reduce(scale(base,b.ep,b.weak,b.vuln,true),b.block,b.hp),base,armor:move[1]||0,power:move[2]||0,vuln:move[3]||0}
}
function tide(a){return a[0]===a[1] && a[0]===a[2]?1:new Set(a).size===3?2:0}
function addRule(b,on,fx,left,up){b.triggers.push({on,fx,left,up})}
// Each chain drains in FIFO order. Track trigger indices per ancestry, not globally.
function resolve(b,fx,up,log,signal){
 const queue=[]
 function emit(event,line){
  for(let i=0;i<b.triggers.length;i++){
   const t=b.triggers[i]
   if(t.on!==event||t.left===-1) continue
   if(line && line.includes(i)){
    b.cuts++;trace(log,'cut',1,event);continue
   }
   if(t.left>0 && --t.left===0) t.left=-1
   queue.push([t.fx,t.up,line?line.concat(i):[i]])
  }
 }
 if(signal)emit(signal,null)
 for(const f of fx)queue.push([f,up,null])
 for(let i=0;i<queue.length;i++){
  if(i>=256){b.cuts++;trace(log,'cut',1,'limit');break}
  const [f,u,line]=queue[i],op=f[0]
  if(op==='aura'){addRule(b,f[1],f[2],f[3],u);trace(log,op,1);continue}
  let n=amount(f,u)
  switch(op){
   case 'hit':{
    const hit=scale(n,b.power,0,b.expose,!!log)
    if(log){const v=reduce(hit,b.armor,b.enemy);trace(log,'hit',v.loss,v.str)}
    const raw=log?hit.n:hit,absorbed=Math.min(b.armor,raw)
    b.armor-=absorbed;b.enemy=Math.max(0,b.enemy-raw+absorbed)
    if(raw>absorbed)emit('strike',line)
    break
   }
   case 'guard': b.block+=n+b.shell;trace(log,op,n+b.shell,n+(b.shell?' + 장갑 '+b.shell+' = '+(n+b.shell):''));emit('block',line);break
   case 'draw':draw(b,n,log);break
   case 'clean':b.vuln=Math.max(0,b.vuln-n);trace(log,op,n);break
   case 'hurt':b.hp=Math.max(0,b.hp-n);trace(log,op,n);if(n)emit('wound',line);break
   case 'heal':{let gain=Math.min(n,b.max-b.hp);b.hp+=gain;trace(log,op,gain);break}
   case 'energy':case 'weak':case 'power':case 'gold':case 'expose':case 'shell':case 'foam':
    b[op]+=n;trace(log,op,n);emit(op,line);break
   default:throw Error(op)
  }
 }
}
function beginTurn(b,log){
 b.turn++;b.block+=b.foam;b.foam=0;b.energy=R.energy
 draw(b,R.draw,log)
 if(b.turn===1)resolve(b,[],false,log,'start')
 resolve(b,[],false,log,'turn')
}
function battle(deck,items,hp,max,id,floor,seed,log){
 const unit=enemies[id],depth=Math.floor((floor-1)/3)
 const enemy=Math.round((unit.hp+depth*4)*R.hpScale)
 const b={rng:seed,id,depth,enemy,total:enemy,hp,max,energy:0,block:0,armor:0,shell:0,foam:0,power:0,ep:0,
   turn:0,weak:0,expose:0,vuln:0,tide:[],pile:deck.slice(),hand:[],bin:[],spent:[],triggers:[],cuts:0,gold:0}
 for(const k of items){const r=relics[k];addRule(b,r.on,r.fx,r.limit,false)}
 shuffle(b,b.pile);beginTurn(b,log)
 return b
}
function copy(b){
 return {...b,pile:b.pile.slice(),hand:b.hand.slice(),bin:b.bin.slice(),spent:b.spent.slice(),tide:b.tide.slice(),triggers:b.triggers.map(t=>({...t}))}
}
function play(b,i,log){
 const k=b.hand[i],c=card(k)
 if(!c||c.cost>b.energy||!b.enemy||!b.hp)return false
 b.hand.splice(i,1);b.energy-=c.cost
 resolve(b,c.fx,plus(k),log)
 if(c.once){b.spent.push(k);resolve(b,[],false,log,'spent')}else b.bin.push(k)
 b.tide.push(c.type)
 if(b.tide.length===3){
  let idx=tide(b.tide);b.tide=[]
  trace(log,'tide',idx)
  resolve(b,D.tides[idx][1],false,log)
  if(idx===2)resolve(b,[],false,log,'chord')
 }
 return true
}
function end(b,log){
 if(!b.hp||!b.enemy)return
 const it=intent(b)
 b.hp-=it.loss;b.block=0 // Incoming damage clears old block before wound reactions.
 trace(log,'incoming',it.loss,it.str)
 b.weak=Math.max(0,b.weak-1); b.expose=Math.max(0,b.expose-1)
 b.vuln=Math.max(0,b.vuln-1)+it.vuln;b.ep+=it.power;b.armor=it.armor
 if(!b.hp)return
 if(it.loss)resolve(b,[],false,log,'wound')
 if(!b.enemy)return
 b.bin.push(...b.hand);b.hand=[]
 beginTurn(b,log)
}
function mapFor(seed){
 const s={rng:hash(seed+'-map')}
 const rows=['N','NNE','NRS','NHE','NSR','NHN','RSE','B','NEN','NSH','NER','HNN','SEN','HNS','ERR','B']
 return rows.map((row,y)=>shuffle(s,[...row]).map(type=>({type,id:type==='N'?(y?rng(s,12):0):type==='H'?12+rng(s,3):type==='B'?(y===7?15:16):type==='E'?rng(s,D.events.length):-1})))
}
function routes(r){
 const row=r.map[r.floor]||[]
 return row.map((_,i)=>i).filter(i=>row.length===1||r.map[r.floor-1].length===1||Math.abs(i-r.lane)<=1)
}
function create(seed='1'){
 const r={version:1,seed:String(seed),map:mapFor(seed),path:[],lane:0,floor:0,hp:R.hp,max:R.hp,gold:R.gold,deck:D.starter.slice(),items:D.initial.slice(),phase:'map',battle:null}
 enter(r,0);return r
}
function loot(r,s){
 const pool=relics.filter(x=>!r.items.includes(x.id))
 return pool.length?pool[rng(s,pool.length)].id:-1
}
function deal(s,n){
 const pool=cards.slice(5).map(c=>c.id),a=[]
 while(a.length<n)a.push(pool.splice(rng(s,pool.length),1)[0])
 return a
}
function enter(r,i){
 if(r.phase!=='map'||!routes(r).includes(i))return false
 const node=r.map[r.floor][i]
 r.lane=i;r.path.push(i);r.floor++;r.node=node
 const seed=hash(r.seed+'-floor-'+r.floor),s={rng:seed}
 switch(node.type){
  case 'N':case 'H':case 'B':
   r.phase='fight';r.battle=battle(r.deck,r.items,r.hp,r.max,node.id,r.floor,seed);break
  case 'R':r.phase='rest';break
  case 'E':r.phase='event';r.gift=loot(r,s);break
  case 'S':r.phase='shop';r.stock=deal(s,4);r.gift=loot(r,s);r.removed=false;break
 }
 return true
}
function settle(r,log){
 const b=r.battle;r.hp=b.hp
 if(!b.hp){r.phase='lost';return}
 if(b.enemy)return
 resolve(b,[],false,log,'win')
 r.hp=b.hp
 const s={rng:hash(r.seed+'-loot-'+r.floor)}
 r.income=16+rng(s,9)+(r.node.type==='H'?20:r.node.type==='B'?32:0)+b.gold
 r.gold+=r.income;r.gift=r.node.type==='N'?-1:loot(r,s)
 if(r.gift>=0)r.items.push(r.gift)
 r.offers=deal(s,3)
 r.phase=r.floor===r.map.length?'won':'reward'
 r.battle=null
}
function action(r,a,log){
 const {kind,i}=a
 switch(r.phase){
  case 'fight':
   if(kind==='end')end(r.battle,log)
   else if(kind!=='play'||!play(r.battle,i,log))return false
   settle(r,log);return true
  case 'map':return kind==='enter'&&enter(r,i)
  case 'reward':
   if(kind==='pick' && r.offers[i]!=null)r.deck.push(r.offers[i])
   else if(kind!=='leave')return false
   break
  case 'rest':
   if(kind==='rest')r.hp=Math.min(r.max,r.hp+R.rest)
   else if(kind==='upgrade'&&r.deck[i]!=null&&!plus(r.deck[i]))r.deck[i]+=cards.length
   else return false
   break
  case 'shop':
   if(kind==='buy'&&r.stock[i]>=0&&r.gold>=36){r.gold-=36;r.deck.push(r.stock[i]);r.stock[i]=-1;return true}
   if(kind==='item'&&r.gift>=0&&r.gold>=65){r.gold-=65;r.items.push(r.gift);r.gift=-1;return true}
   if(kind==='remove'&&!r.removed&&r.gold>=40&&r.deck.length>5&&r.deck[i]!=null){
    r.gold-=40;r.deck.splice(i,1);r.removed=true;return true
   }
   if(kind!=='leave')return false
   break
  case 'event':{
   const opts=D.events[r.node.id][4+i]
   if(kind!=='choose'||!opts||opts.some(([op,n])=>op==='gold'&&r.gold+n<0||op==='hurt'&&r.hp<=n))return false
   for(const [op,n] of opts){
    if(op==='gold')r.gold+=n
    if(op==='heal')r.hp=Math.min(r.max,r.hp+n)
    if(op==='hurt')r.hp-=n
    if(op==='max'){r.max+=n;r.hp+=n}
    if(op==='relic'&&r.gift>=0)r.items.push(r.gift)
   }
   break
  }
  default:return false
 }
 r.phase='map';return true
}
globalThis.Sea={hash,rng,shuffle,card,plus,amount,intent,tide,resolve,battle,copy,play,end,mapFor,routes,create,action}
})()
