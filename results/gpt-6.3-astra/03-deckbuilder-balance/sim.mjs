import './data.js'
import './engine.js'
import './bot.js'
const S=globalThis.Sea, B=globalThis.NavigatorBot, D=globalThis.SEA_DATA
function opt(k,v){let i=process.argv.indexOf('--'+k);return i<0?v:Number(process.argv[i+1])}
const runs=opt('runs',5000),seed=opt('seed',1)
if(!Number.isSafeInteger(runs)||runs<1||!Number.isSafeInteger(seed))throw Error('정수 --runs N (양수) --seed N')
if(process.argv.includes('--baseline')||process.argv.includes('--midpoint'))D.cards.splice(0,D.cards.length,...D.previous)
if(process.argv.includes('--midpoint'))D.rules.hpScale=1.65
if(process.argv.includes('--baseline'))Object.assign(D.rules,{hp:68,attackScale:1,hpScale:1,rest:19})
const pct=x=>(x*100).toFixed(2)
function run(smart){
 const deaths=Array(17).fill(0),cohort=Array.from({length:17},()=>[0,0])
 const stats=D.cards.map(()=>({offered:0,pick:0,win:0,floors:[]}))
 let wins=0
 for(let j=0;j<runs;j++){
  const r=S.create(seed+j),ai=B.bot(seed+j,smart),chosen=[]
  for(let step=0;r.phase!=='lost'&&r.phase!=='won';step++){
   if(step>3000)throw Error('turn limit '+r.seed)
   const a=B.decide(r,ai)
   if(r.phase==='reward'){
    for(const k of r.offers)stats[k].offered++
    const row=stats[r.offers[a.i]]
    row.pick++;row.floors.push(r.floor);chosen.push([row,r.floor])
   }
   if(!S.action(r,a))throw Error(JSON.stringify(a))
  }
  let w=+(r.phase==='won')
  wins+=w
  if(!w)deaths[r.floor]++
  for(const [row,f] of chosen){row.win+=w;cohort[f][0]++;cohort[f][1]+=w}
 }
 const summary={bot:smart?'탐색':'무작위',runs,seed,wins,rate:pct(wins/runs),deaths:deaths.slice(1)}
 const cards=stats.map((row,i)=>{
   const {pick,win,offered,floors}=row
   const delta=pick?(win-floors.reduce((s,f)=>s+cohort[f][1]/cohort[f][0],0))/pick:null
   return {id:i,name:D.cards[i].name,offered,pick,adoption:offered?pct(pick/offered):'-',winRate:pick?pct(win/pick):'-',contribution:pick?pct(delta):'-'}
 })
 summary.max=cards.slice(5).sort((a,b)=>Number(b.contribution)-Number(a.contribution))[0]
 if(process.argv.includes('--json'))return {summary,cards}
 console.log(summary.bot+' 봇 | seed '+seed+' | '+wins+'/'+runs+' 승 ('+summary.rate+'%)')
 console.log('층별 사망 수',summary.deaths.map((n,i)=>(i+1)+'층 '+n).join(' · '))
 console.log('카드\t제시\t채택\t채택률%\t채택 후 승률%\t기여도%p (층 보정)')
 for(const c of cards)console.log([c.name,c.offered,c.pick,c.adoption,c.winRate,c.contribution].join('\t'))
 console.log('시작 카드 5종은 기본 지급으로 채택 비교 대상에서 제외')
}
const rows=[run(true),run(false)]
if(process.argv.includes('--json'))console.log(JSON.stringify(rows))
