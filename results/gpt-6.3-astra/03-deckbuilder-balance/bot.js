(() => {
const S=globalThis.Sea,D=globalThis.SEA_DATA
function legal(b,unique){
 const opts=[]
 for(let i=0;i<b.hand.length;i++)
  if(S.card(b.hand[i]).cost<=b.energy&&(!unique||b.hand.indexOf(b.hand[i])===i))opts.push(i)
 return opts
}
function score(b,root){
 if(!b.hp)return -1e6
 if(!b.enemy)return 1e5+b.hp*10+b.gold
 const inc=S.intent(b)
 const turns=Math.min(2.8,b.enemy/15)
 const setup=b.power*2.7+b.shell*2+Math.min(2,b.weak)*1.8+Math.min(2,b.expose)*2
 const t=b.tide
 return (b.hp-root.hp-inc.loss)*1.65-b.enemy-b.armor*.4+setup*turns*.55
  +b.foam*.85+(b.triggers.length-root.triggers.length)*2.3*turns
  +(t.length===2&&t[0]!==t[1]?3.3:t.length*.8)+b.hand.length*.08
}
function search(b){
 let best=-Infinity,path=[]
 function visit(v,p){
  const opts=legal(v,true)
  if(!opts.length||p.length>=4||!v.hp||!v.enemy){
   const val=score(v,b)
   if(val>best){best=val;path=p}
   return
  }
  for(const i of opts){
   const u=S.copy(v);S.play(u,i);visit(u,p.concat(i))
  }
 }
 visit(b,[]);return path
}
function bot(seed,smart=true){
 return {smart,choices:{rng:S.hash('decision-'+seed)},moves:{rng:S.hash('plays-'+seed)},plan:[]}
}
function decide(r,ai){
 const b=r.battle
 switch(r.phase){
  case 'fight':{
   if(ai.smart){
    if(!ai.plan.length)ai.plan=search(b)
    if(ai.plan.length)return {kind:'play',i:ai.plan.shift()}
   }else{
    const arr=legal(b,false)
    if(arr.length)return {kind:'play',i:arr[S.rng(ai.moves,arr.length)]}
   }
   return {kind:'end'}
  }
  case 'reward':ai.plan=[];return {kind:'pick',i:S.rng(ai.choices,3)}
  case 'map':{
   const values={R:r.hp<=r.max-14?9:3,S:r.gold>=65?7:1,E:5,H:r.hp>r.max*.8?4:0,N:2,B:1}
   const route=S.routes(r).map(i=>({i,s:values[r.map[r.floor][i].type]+S.rng(ai.choices,5)}))
   return {kind:'enter',i:route.sort((a,b)=>b.s-a.s)[0].i}
  }
  case 'rest':{
   const i=r.deck.findLastIndex(k=>!S.plus(k))
   return r.hp<=r.max-12||i<0?{kind:'rest'}:{kind:'upgrade',i}
  }
  case 'event':{
   const effects=D.events[r.node.id][4]
   const ok=effects.every(([op,n])=>op==='hurt'?r.hp>20:op==='gold'?r.gold>=-n:op==='heal'?r.max-r.hp>7:true)
   return {kind:'choose',i:ok?0:1}
  }
  case 'shop':
   if(r.gift>=0&&r.gold>=65)return {kind:'item'}
   if(!r.removed&&r.gold>=40&&r.deck.length>5)return {kind:'remove',i:r.deck.findIndex(k=>!S.plus(k))<0?0:r.deck.findIndex(k=>!S.plus(k))}
   return {kind:'leave'}
 }
}
globalThis.NavigatorBot={bot,decide,legal,search}
})()
