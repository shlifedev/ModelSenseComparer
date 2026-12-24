(() => {
const S=globalThis.Sea,D=globalThis.SEA_DATA,B=globalThis.NavigatorBot
async function verify(progress){
 let attacks=0,exact=0,same=0,loops=0,finished=0
 const rand={rng:382749}
 const pair=['foam','block'].map(on=>D.cards.find(c=>c.fx.some(f=>f[0]==='aura'&&f[1]===on)).id)
 for(let i=0;i<1000;i++){
  const r=S.create('check'+i)
  r.deck=Array.from({length:9+S.rng(rand,11)},()=>S.rng(rand,D.cards.length*(1+S.rng(rand,2))))
  r.items=S.shuffle(rand,D.relics.map(x=>x.id)).slice(0,S.rng(rand,6))
  r.floor=S.rng(rand,15)+1
  const id=S.rng(rand,D.enemies.length)
  r.node={id,type:id<12?'N':'H'}
  r.battle=S.battle(r.deck,r.items,r.hp,r.max,id,r.floor,S.hash(r.seed))
  const ai=B.bot(i,false)
  let restored,identical=true
  for(let j=0;r.phase==='fight'&&j<400;j++){
   if(j===1||!restored||S.rng(rand,5)===0)restored=JSON.parse(JSON.stringify(r))
   const a=B.decide(r,ai),b=r.battle,before=b.hp,log=[]
   const predicted=a.kind==='end'?S.intent(b).loss:null
   S.action(r,a,log);S.action(restored,a)
   if(predicted!=null){
    attacks++
    if(before-b.hp+(log.find(x=>x.kind==='heal')?.n||0)===predicted &&
       predicted===log.find(x=>x.kind==='incoming')?.n)exact++
   }
   if(JSON.stringify(r.battle)!==JSON.stringify(restored.battle))identical=false
  }
  if(r.phase!=='fight'){
   finished++
   if(identical&&JSON.stringify(r)===JSON.stringify(restored))same++
  }
  const b=S.battle(D.starter,[],50,50,id,1,S.hash(i+'loop'))
  b.hand=pair.slice(); if(S.rng(rand,2))b.hand.reverse()
  const ok=S.play(b,0)&&S.play(b,0)
  const before=b.cuts
  if(ok && before>0 && b.block<100 && b.foam<100){
   S.end(b)
   if(b.turn===2&&b.hp>0)loops++
  }
  if(progress && i%50===49){progress(i+1);await new Promise(f=>setTimeout(f,0))}
 }
 return [
  ['무작위 전투 종료',finished,1000],['적 예고와 실제 체력 감소 일치',exact,attacks],
  ['저장 복원 후 매 수와 최종 상태 일치',same,1000],['순환 효과 차단 후 다음 턴 진행',loops,1000]
 ].map(([name,measured,expected])=>({name,pass:measured===expected&&expected>0,measured,expected}))
}
globalThis.verifySea=verify
})()
