// Run with node test.mjs. No browser or test framework required.
import './data.js'
import './engine.js'
import './bot.js'
import './verify.js'
const D=globalThis.SEA_DATA,S=globalThis.Sea,B=globalThis.NavigatorBot
function check(ok,msg){if(!ok)throw Error(msg)}
function equal(a,b,msg){check(JSON.stringify(a)===JSON.stringify(b),msg)}
for(const [list,len] of [[D.cards,60],[D.relics,25],[D.enemies,17]]){
 check(list.length===len&&new Set(list.map(x=>x.name)).size===len,'catalog')
}
let cases=0
for(const c of D.cards)for(const upgraded of [false,true])for(const item of D.relics){
 const b=S.battle(D.starter,[item.id],68,68,16,16,72)
 const k=c.id+(upgraded?D.cards.length:0)
 b.hand=[k];b.energy=3;b.armor=5;b.tide=[0,1];b.expose=2;b.power=3
 const clone=S.copy(b),log=[]
 check(S.play(b,0,log)&&S.play(clone,0),'play '+c.name)
 equal(b,clone,'trace parity '+c.name)
 check((c.once?b.spent:b.bin).includes(k),'destination '+c.name)
 check(Object.values(b).every(v=>typeof v!=='number'||Number.isFinite(v)),'invalid number')
 check(log.some(e=>e.kind==='tide'),'missing tide')
 cases++
}
console.log('강화 여부 × 카드 × 유물',cases,'조합 일치')
for(const [tide,result] of [[[0,1,2],2],[[0,0,0],1],[[0,0,1],0]])check(S.tide(tide)===result,'chord')
const b=S.battle(D.starter,[],68,68,0,1,32)
b.weak=1;b.vuln=1;b.block=7;b.ep=3
// round(9 × 1.5) = 14; floor((14 + 3) × .75) = 12; 12 × 1.5 - 7 = 11.
check(S.intent(b).loss===11,'damage order')
S.end(b)
check(b.hp===57,'damage applied')
const visited=new Set()
for(let i=1;i<=50;i++){
 const r=S.create(i),ai=B.bot(i,i%2===0)
 let restored=S.create(i),steps=0
 for(;!['won','lost'].includes(r.phase);steps++){
  check(steps<1000,'run cap')
  visited.add(r.phase)
  const a=B.decide(r,ai)
  check(S.action(r,a),'bad action')
  restored=JSON.parse(JSON.stringify(restored))
  check(S.action(restored,a,[]),'restore action')
  equal(r,restored,'restore '+i+' '+steps)
 }
 visited.add(r.phase)
}
check(visited.size===8,'run coverage '+[...visited])
console.log('시드 1~50 전 항해 매 수 저장 복원 일치',...visited)
const result=await globalThis.verifySea()
console.table(result)
check(result.every(x=>x.pass),'random battle verification')

