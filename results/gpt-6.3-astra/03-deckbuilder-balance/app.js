(() => {
'use strict'
const S=Sea,D=SEA_DATA,B=NavigatorBot,{icon:I,plate}=Illustration
const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const demo=params.get('demo')==='1',verify=params.get('verify')==='1'
const saveKey='deep-route-v1'+(params.has('seed')?'-'+params.get('seed'):'')
let r,ai,dialog='',hovered=-1,selected=-1,drag=null,pace=1,pause=false,timer,audioCtx,sound=true,saved=true,enemyId=-1
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const tip=(name,body)=>`data-tip="${esc(name+'\n'+body)}"`
const act=(kind,i='')=>`data-act="${kind}" data-i="${i}"`
const glyph=['blade','shield','star'],types=['공격','방어','기술']
const trigger={turn:'턴 시작',start:'전투 시작',wound:'체력 손실',chord:'공명',spent:'카드 소멸',block:'방어 획득',foam:'여분 획득',win:'전투 승리'}
const labels={hit:'피해',guard:'방어',draw:'뽑기',expose:'적 취약',weak:'적 약화',power:'힘',shell:'장갑',hurt:'자해',heal:'회복',gold:'금화',energy:'에너지',clean:'취약 해제',foam:'여분',max:'최대 체력',relic:'유물'}
const notes={weak:'적 공격을 25% 낮춰요.',expose:'적이 받는 공격 피해가 50% 늘어요.',shell:'방어 획득마다 장갑만큼 추가해요.',power:'공격 한 번마다 힘만큼 추가해요.',foam:'다음 턴 시작 시 방어로 바뀌어요.',hurt:'방어를 무시해요.',draw:'손패는 최대 10장이에요.',clean:'내 취약을 표시한 턴만큼 줄여요.'}
const nodes={N:['전투','blade'],H:['엘리트','eye'],B:['보스','tooth'],R:['휴식','lamp'],S:['상점','coin'],E:['이벤트','map']}
const endings=['won','lost']
const chordHelp='카드를 낼 때마다 왼쪽부터 채워요. 턴이 넘어가도 남아요.\n모두 다른 색 · 공명 → 피해 9 + 방어 7\n모두 같은 색 · 쇄도 → 피해 15\n두 가지 색 · 잔물결 → 방어 2\n힘·장갑과 적 취약도 적용돼요.'
function fxText(f,up=false,html=false,calc=null){
 const [op]=f
 if(op==='aura')return trigger[f[1]]+' 시 '+fxText(f[2],up,html)+(f[3]?' ('+f[3]+'회)':'')
 let n=calc?.n??S.amount(f,up)
 const num=html?'<b>'+n+'</b>':n
 return labels[op]+' '+num+({weak:'턴',expose:'턴',draw:'장',relic:'개'}[op]||'')
}
function itemInfo(i){
 const v=D.relics[i]
 return trigger[v.on]+' 시 '+fxText(v.fx)+(v.limit?' · 전투당 '+v.limit+'회':'')
}
function cardView(k,mode='',index=0,b=null){
 const c=S.card(k),up=S.plus(k),log=[],legal=b&&c.cost<=b.energy
 if(b){
  const u=S.copy(b)
  u.energy=Math.max(c.cost,u.energy)
  S.play(u,index,log)
 }
 const name=c.name+(up?' +':'')
 const desc=c.fx.map(f=>fxText(f,up)).join(' · ')+(c.once?' · 소멸':'')
 const explain=[types[c.type]+' · 에너지 '+c.cost,desc]
 let fxIndex=0
 const actual=log.filter(e=>['hit','guard'].includes(e.kind))
 const lines=c.fx.map(f=>{
  const stat=b&&['hit','guard'].includes(f[0])?actual[fxIndex++]:null
  if(notes[f[0]])explain.push(notes[f[0]])
  if(f[0]==='aura')explain.push('이 전투 동안 지속돼요.'+(notes[f[2][0]]||''))
  return fxText(f,up,true,stat)
 })
 if(c.once){lines.push('소멸');explain.push('소멸한 카드는 이 전투에서 다시 뽑지 않아요.')}
 if(b){
  if(!legal)explain.push('에너지가 부족해요. 아래는 사용 시 계산이에요.')
  for(const e of log){
   if(e.kind==='tide')explain.push('조류 · '+D.tides[e.n][0])
   if(e.kind==='hit'||e.kind==='guard')explain.push(labels[e.kind]+' 계산  '+(String(e.detail)===String(e.n)?'기본 '+e.n+' (보정 없음)':e.detail+' → '+e.n))
   if(e.kind==='cut')explain.push('순환 효과 차단')
  }
 }
 return `<button class="card t${c.type} ${b&&!legal?'unavailable':''} ${mode?'selectable':''}" ${b?'data-id="'+k+'" data-hand="'+index+'"':mode?act(mode,index):''} ${tip(name,explain.join('\n'))}>
  <span class="cost">${c.cost}</span>${plate(c)}
  <span class="tag">${I(glyph[c.type])}${types[c.type]}</span>
  <h3>${name}</h3>
  <span class="copy ${lines.length>2||c.fx.some(f=>f[0]==='aura')?'small':''}">${lines.map(l=>'<span>'+l+'</span>').join('')}</span></button>`
}
function button(kind,text,i='',cls='altBtn',disabled=false,hint=''){
 return `<button class="${cls}" ${act(kind,i)} ${disabled?'disabled':''} ${hint?tip(text.replace(/<[^>]*>/g,''),hint):''}>${text}</button>`
}
function head(){
 $('bar').innerHTML=`<div class="row"><div class="title">${I('compass')}심해 항로</div><i class="divider"></i>
 <span class="stat" ${tip('선장 체력','현재 '+r.hp+' / 최대 '+r.max+'\n체력이 0이 되면 항해가 끝나요.')}>${I('heart')}${r.hp} / ${r.max}</span>
 <span class="stat money" ${tip('금화','보유 금화 '+r.gold+' · 상점과 이벤트에서 써요.')}>${I('coin')}${r.gold}</span></div>
 <div class="zone" ${tip('항해 진행도',r.floor+' / '+r.map.length+'층 · 8층과 16층에서 보스가 등장해요.')}><small>제 ${r.floor} 층</small><b>${D.regions[+(r.floor>8)]}</b></div>
 <div class="tools">${button('atlas',I('map')+' 항로','','plain',false,'전체 지도와 다음 갈림길 보기')}
 ${button('deck',I('deck')+' 덱 '+r.deck.length,'','plain',false,'보유한 카드 '+r.deck.length+'장 · 유물 '+r.items.length+'개')}
 <i class="divider"></i>
 <button class="plain" aria-label="소리" ${act('sound')} ${tip('효과음',sound?'소리 끄기':'소리 켜기')} style="opacity:${sound?1:.42}">${I('sound')}</button>
 <button class="plain" aria-label="설정" ${act('settings')} ${tip('설정','새 항해 · 규칙 · 시드')}>${I('gear')}</button></div>`
}
function relicRow(){
 return `<div class="relics">${r.items.map(k=>`<button class="badge" ${act('relics')} ${tip(D.relics[k].name,itemInfo(k))}>${I(D.relics[k].art)}</button>`).join('')}</div>`
}
function info(b,enemy){
 const hp=enemy?b.enemy:b.hp,max=enemy?b.total:b.max,arm=enemy?b.armor:b.block
 const statuses=enemy?[['힘',b.ep,'공격 피해에 더해요.'],['약화',b.weak,notes.weak,1],['취약',b.expose,notes.expose,1]]:
 [['힘',b.power,notes.power],['장갑',b.shell,notes.shell],['여분',b.foam,notes.foam],['취약',b.vuln,'받는 공격 피해가 50% 늘어요.',1]]
 const name=enemy?D.enemies[b.id].name:'붉은 망토'
 const powers=b.triggers.slice(r.items.length).filter(t=>t.left!==-1)
 return `<div class="actorInfo ${enemy?'enemy':'player'}">
 <div ${tip(name+' · 체력','현재 '+hp+' / 최대 '+max+'\n방어가 먼저 피해를 흡수해요.')}>
 <div class="caption">${name}<strong>${hp} / ${max}</strong></div>
 <div class="meter"><i style="width:${hp/max*100}%"></i></div></div>
 ${arm?`<span class="block" ${tip('방어 '+arm,enemy?'적의 다음 행동 전까지 유지돼요.':'이번 턴 피해를 최대 '+arm+' 흡수해요.')}><b>${arm}</b></span>`:''}
 <div class="statline">${statuses.filter(a=>a[1]).map(([s,n,desc,bad])=>`<span class="chip ${bad?'red':''}" ${tip(s+' '+n+(bad?'턴':''),desc)}>${s} ${n}</span>`).join('')}
 ${!enemy&&powers.length?`<span class="chip" ${tip('지속 효과 '+powers.length+'개',powers.map(t=>trigger[t.on]+' 시 '+fxText(t.fx,t.up)+(t.left?' · '+t.left+'회 남음':'')).join('\n'))}>지속 ${powers.length}</span>`:''}</div></div>`
}
function chord(b,next){
 const list=b.tide.slice()
 if(next!=null)list.push(next)
 const preview=list.length===3?D.tides[S.tide(list)]:null
 return `<h3>조류 공명</h3><div class="rail">${[0,1,2].map(i=>{
  const t=list[i]
  return t==null?'<span class="slot"></span>':`<span class="slot t${t} ${i===b.tide.length?'preview':'filled'}">${I(glyph[t])}</span>`
 }).join('')}</div><p>${preview?preview[0]+' · '+preview[1].map(f=>fxText(f)).join(' + '):'서로 다른 세 색을 모으면 피해 9 · 방어 7'}</p>`
}
function calcSummary(log){
 const parts=[]
 for(const e of log){
  if(e.kind==='incoming'||e.kind==='hit'||e.kind==='guard'){
   const title=e.kind==='incoming'?'받은 피해':e.kind==='hit'?'준 피해':'얻은 방어'
   parts.push(title+'  '+e.detail+' → '+e.n)
  }else if(e.kind==='hurt')parts.push('자해 '+e.n+' (방어 무시)')
  else if(e.kind==='tide')parts.push('조류 · '+D.tides[e.n][0])
  else if(e.kind==='cut')parts.push('연쇄 반복 차단')
 }
 return parts.join('\n')
}
function hud(){
 const b=r.battle
 if(!b||r.phase!=='fight'){$('hud').innerHTML='';$('creature').innerHTML='';enemyId=-1;return}
 if(enemyId!==b.id){
  const e=D.enemies[b.id];enemyId=e.id
  $('creature').innerHTML='<g transform="scale('+(e.id>=15?1.09:1)+')">'+Art.monster(e.skin)+'</g>'
  $('creature').style.filter='hue-rotate('+e.hue+'deg)'
 }
 const it=S.intent(b),extra=[it.armor?'적 방어 +'+it.armor:'',it.power?'적 힘 +'+it.power:'',it.vuln?'취약 '+it.vuln+'턴':''].filter(Boolean).join(' · ')
 const n=b.hand.length,step=Math.min(184,(innerWidth<innerHeight?711:790)/Math.max(n-1,1))
 const pattern=D.enemies[b.id].moves[(b.turn-1)%D.enemies[b.id].moves.length]
 const intentHelp='(기본 '+pattern[0]+' + 층 보정 '+b.depth+') × '+D.rules.attackScale+' → 반올림 '+it.base+'\n'+it.str+'\n실제 체력 감소 '+it.loss+(extra?'\n공격 후 '+extra:'')
 $('hud').innerHTML=`${relicRow()}
 <div class="actor player" id="player"></div><div class="actor enemy" id="enemy"></div>
 <div class="intent" ${tip('적의 다음 행동',intentHelp)}>${I('blade')} ${it.stopped?'실피해':'공격'} <b>${it.loss}</b>${it.stopped?'<span>흡수 '+it.stopped+'</span>':''}${extra?'<span>'+extra+'</span>':''}</div>
 ${info(b,false)}${info(b,true)}
 <div class="chord" id="chord" ${tip('조류 공명',chordHelp)}>${chord(b)}</div>
 <div class="orb" ${tip('에너지','현재 '+b.energy+' · 턴 시작 시 '+D.rules.energy+'로 초기화돼요. 카드 왼쪽 위 숫자만큼 소모해요.')}><strong>${b.energy}<small> / ${D.rules.energy}</small></strong><span>에너지</span></div>
 <div class="finish"><p ${tip('현재 턴','이 전투의 '+b.turn+'번째 내 턴이에요.'+(r.lastAction?'\n직전 행동 · '+r.lastAction:''))}>제 ${b.turn} 턴</p>
 ${button('end','턴 종료 '+I('arrow'),'','mainBtn',false,'적이 행동하고 남은 손패를 버려요. 다음 턴에 5장을 뽑아요. [Space]')}</div>
 ${[['pile','뽑을 카드',b.pile,'순서를 섞어 보여줘요.'],['bin','버린 카드',b.bin,'뽑을 카드가 떨어지면 섞어서 다시 뽑아요.']].map(([kind,txt,arr,help],i)=>`<button class="stack ${i?'discard':''}" ${act(kind)} ${tip(txt+' '+arr.length+'장',help)}><i>${I(i?'anchor':'compass')}<b>${arr.length}</b></i>${txt}</button>`).join('')}
 <div class="hand">${b.hand.map((k,i)=>{
  const d=i-(n-1)/2,a=d*Math.min(4.1,17/n)
  return `<div class="holder" style="--offset:${d*step}rem;--dy:${a*a*.47}rem;--angle:${a}deg;">${cardView(k,'',i,b)}</div>`
 }).join('')}</div>`
}
function collection(arr,mode='',cols=5){
 if(!arr.length)return '<p>여기에 카드가 없어요.</p>'
 return `<div class="collection" style="--cols:${Math.min(cols,arr.length)}">${arr.map((k,i)=>k===-1?'<div class="card unavailable" style="justify-content:center">구매 완료</div>':cardView(k,mode==='upgrade'&&S.plus(k)?'':mode,i)).join('')}</div>`
}
function panel(title,body,canClose=false){
 $('veil').innerHTML=`<article class="panel">${canClose?button('close',I('close'),'','plain x',false,'닫기 · Esc'):''}<h1>${title}</h1>${body}</article>`
}
function actions(...list){return '<div class="modalActions">'+list.join('')+'</div>'}
function atlas(){
 const pos=(f,i)=>[f*71+37,r.map[f].length===1?144:i*90+54]
 let lines='',circles=''
 r.map.forEach((row,f)=>{
  const possible=S.routes(r)
  circles+=`<text x="${pos(f,0)[0]}" y="282" text-anchor="middle">${f+1}층</text>`
  row.forEach(({type,id},i)=>{
   const [x,y]=pos(f,i)
   if(f)r.map[f-1].forEach((_,j)=>{
    if(row.length>1&&r.map[f-1].length>1&&Math.abs(j-i)>1)return
    const used=r.path[f]===i&&r.path[f-1]===j
    lines+=`<path d="M${pos(f-1,j).join(' ')}L${x} ${y}" stroke="${used?'#f3ca83':'#516673'}" stroke-width="${used?4:1.3}" fill="none"/>`
   })
   const current=r.path[f]===i,enabled=r.phase==='map'&&f===r.floor&&possible.includes(i)
   const color=current?'#976233':enabled?'#277576':type==='B'?'#712d31':'#0c1b2c'
   const text=nodes[type][0]
   circles+=`<g ${tip((f+1)+'층 · '+text,['N','H','B'].includes(type)?D.enemies[id].name:nodeDesc({type,id}))} ${enabled?act('enter',i)+' style="cursor:pointer"':''}><circle fill="${color}" cx="${x}" cy="${y}" r="25" stroke="${current||enabled?'#fddfa2':'#8c835f'}" stroke-width="${current||enabled?3:1}"/><text x="${x}" y="${y+5}" text-anchor="middle">${text}</text></g>`
  })
 })
 return `<svg class="routes" viewBox="0 0 1140 295">${lines}${circles}</svg>`
}
function nodeDesc({type,id}){
 if(type==='E')return D.events[id][0]
 if(type==='S')return '카드와 유물 거래'
 if(type==='R')return '회복 또는 강화'
 return D.enemies[id].name
}
function modal(){
 const b=r.battle,close=button('close','돌아가기')
 if(dialog){
  switch(dialog){
   case 'atlas':return panel('항로',atlas()+'<p>금색은 지나온 길, 청록색은 지금 이동할 수 있는 곳이에요.</p>'+close,true)
   case 'deck':return panel('내 덱 · '+r.deck.length+'장',actions(button('relics','유물 '+r.items.length+'개'),b?button('spent','소멸 '+b.spent.length+'장'):'')+collection(r.deck),true)
   case 'pile':case 'bin':case 'spent':return panel(({pile:'뽑을 카드 · 순서 숨김',bin:'버린 카드',spent:'소멸한 카드'})[dialog]+' · '+b[dialog].length+'장',collection(b[dialog].slice().sort((a,c)=>a-c)),true)
   case 'relics':return panel('유물 · '+r.items.length+'개','<div class="ledger">'+r.items.map(k=>'<div><strong>'+I(D.relics[k].art)+' '+D.relics[k].name+'</strong><p>'+itemInfo(k)+'</p></div>').join('')+'</div>'+close,true)
   case 'upgrade':return panel('강화할 카드 선택','<p>강화한 뒤의 수치예요. 이미 강화한 카드는 그대로 남아요.</p>'+upgradeList(),true)
   case 'remove':return panel('제거할 카드 선택','<p>카드를 선택하면 금화 40개를 내고 덱에서 영구 제거해요.</p>'+collection(r.deck,'remove'),true)
   case 'settings':return panel('항해 설정',`<p>현재 시드 <b>${esc(r.seed)}</b> · ${demo?'시연 중':saved?'자동 저장 중':'저장소 사용 불가'}</p>
   ${actions(button('rules','전투 규칙'),button('sound',sound?'효과음 켜짐':'효과음 꺼짐'))}
   ${demo?'':`<p class="hint">새 항해를 시작하면 현재 저장을 덮어써요.</p>
   ${actions('<input maxlength="32" aria-label="시드" id="seed" placeholder="시드 입력" value="'+esc(r.seed)+'">',button('random','무작위'),button('new','새 항해','','mainBtn'))}`}${close}`,true)
   case 'rules':return panel('전투 규칙',`<div class="ledger">
   <div><strong>카드 사용</strong><p>카드를 위로 끌어 놓으세요. 공격은 적 위에, 방어와 기술은 전투 영역에 놓으면 돼요.<br>카드를 클릭한 뒤 대상을 누르거나 카드 한 번 더 클릭 · 단축키 1~0 · 취소 Esc</p></div>
   <div><strong>턴과 피해</strong><p>매 턴 에너지 3, 기본 뽑기 5장. 남은 손패를 버리고 방어를 초기화해요.<br>힘을 더한 뒤 약화 ×0.75, 취약 ×1.5 순으로 적용하고 매번 내림해요.<br>상태 턴은 적 공격 후 줄어요. 예고 수치는 방어와 남은 체력을 적용한 실제 손실이에요.</p></div>
   <div><strong>조류 공명</strong><p>${chordHelp.replaceAll('\n','<br>')}</p></div>
   <div><strong>연쇄</strong><p>카드 기본 효과 → 반응 → 소멸 → 조류 순이에요. 같은 반응은 한 인과 경로에서 한 번만 발동해요.</p></div>
   </div>${close}`,true)
  }
 }
 switch(r.phase){
  case 'fight':$('veil').innerHTML='';return
  case 'map':return panel((r.floor+1)+'층 · 다음 항로 선택',atlas()+'<div class="routehead">'+S.routes(r).map(i=>{
   const node=r.map[r.floor][i],[txt,icon]=nodes[node.type]
   return button('enter',I(icon)+txt+'<span>'+nodeDesc(node)+'</span>',i,'choice')
  }).join('')+'</div>')
  case 'rest':return panel('등대 쉼터','<p>잔잔한 빛 아래서 잠시 숨을 고르세요.</p>'+actions(button('rest',I('lamp')+' 휴식<span>체력 +'+Math.min(D.rules.rest,r.max-r.hp)+' / 최대 '+D.rules.rest+'</span>','','choice'),button('upgradeList',I('star')+' 장비 정비<span>카드 한 장 강화</span>','','choice',r.deck.every(S.plus))))
  case 'event':{
   const ev=D.events[r.node.id]
   return panel(ev[0],'<p>'+ev[1]+'</p>'+actions(...[0,1].map(i=>{
    const fx=ev[4+i]
    const desc=fx.map(f=>fxText(f)+(f[0]==='relic'?' · '+D.relics[r.gift]?.name:'')).join(' / ')
    return button('choose',ev[2+i]+'<span>'+desc+'</span>',i,'choice',fx.some(([op,n])=>op==='gold'&&r.gold+n<0||op==='hurt'&&r.hp<=n))
   })))
  }
  case 'shop':return panel('수상 상점','<p>카드 한 장당 <b>금화 36</b> · 원하는 카드를 누르면 구매해요.</p>'+collection(r.stock,'buy')+
   actions(r.gift>=0?button('item',D.relics[r.gift].name+' · 금화 65<span>'+itemInfo(r.gift)+'</span>','','choice',r.gold<65):'',
    button('removeList',r.removed?'제거 완료':'카드 제거 · 금화 40','','altBtn',r.removed||r.gold<40||r.deck.length<=5),button('leave','출항','','mainBtn')))
  case 'reward':return panel('전투 승리','<p>금화 <b>+'+r.income+'</b> '+(r.gift>=0?' · 유물 <b '+tip(D.relics[r.gift].name,itemInfo(r.gift))+'>'+D.relics[r.gift].name+'</b> 획득':'')+'</p><p>덱에 추가할 카드 한 장을 고르세요.</p>'+collection(r.offers,'pick')+button('leave','건너뛰기'))
  case 'lost':case 'won':return panel(r.phase==='won'?'항해 성공':'항해 종료',`<p>${r.phase==='won'?'해구를 건너 새벽을 맞았어요.':D.enemies[r.node.id].name+'에게 배를 잃었어요.'}</p>
   <p>시드 ${esc(r.seed)} · ${r.floor}층 · 카드 ${r.deck.length}장 · 유물 ${r.items.length}개</p>${actions(button('restart','같은 시드로 재도전','','mainBtn'),demo?'':button('fresh','새 항해'))}`)
 }
}
function upgradeList(){
 return '<div class="collection" style="--cols:5">'+r.deck.map((k,i)=>S.plus(k)?'<div style="opacity:.46">'+cardView(k)+'</div>':cardView(k+D.cards.length,'upgrade',i)).join('')+'</div>'
}

function save(){
 if(!demo&&!verify)try{localStorage.setItem(saveKey,JSON.stringify(r))}catch{saved=false}
}
function load(){
 if(!demo&&!verify)try{
  const data=JSON.parse(localStorage.getItem(saveKey))
  if(data?.version===1)return data
 }catch{}
 return S.create(params.get('seed')||'40')
}
function beep(freq=440,duration=.16,type='sine',slide=1,volume=.05){
 if(!sound||!audioCtx||audioCtx.state!=='running')return
 const t=audioCtx.currentTime,o=audioCtx.createOscillator(),gain=audioCtx.createGain()
 o.type=type;o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*slide,t+duration)
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.008)
 gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
 o.connect(gain);gain.connect(audioCtx.destination);o.start();o.stop(t+duration)
}
function showTip(el,x,y){
 const t=$('tip')
 if(!el||drag){t.innerHTML='';return}
 const [head,...body]=el.dataset.tip.split('\n')
 t.innerHTML='<strong>'+esc(head)+'</strong>'+esc(body.join('\n'))
 const bound=el.getBoundingClientRect()
 if(el.matches('.card')){x=bound.right;y=bound.top}
 let left=x+16,top=y+15
 if(left+t.offsetWidth>innerWidth-10)left=(el.matches('.card')?bound.left:x)-t.offsetWidth-12
 if(top+t.offsetHeight>innerHeight-14)top=Math.max(8,innerHeight-t.offsetHeight-14)
 t.style.left=Math.max(7,left)+'px';t.style.top=top+'px'
}
let noticeTimer
function toast(text){
 clearTimeout(noticeTimer);$('notice').textContent=text
 noticeTimer=setTimeout(()=>$('notice').textContent='',1550)
}
function effect(html,ms=1100){
 const layer=document.createElement('div')
 layer.innerHTML=html;$('effects').appendChild(layer)
 setTimeout(()=>{if(layer.querySelector('.hitValue:hover'))showTip(null);layer.remove()},ms)
}
function impact(enemy,n,index=0,detail=''){
 const x=enemy?76:23,y=innerWidth<innerHeight?26:36
 const node=enemy?$('creature'):$('land')
 if(n&&node)node.animate([{translate:'0',filter:'brightness(2.5)'},{translate:(enemy?12:-8)+'px 0'},{translate:'-4px 1px'},{translate:'0'}],{duration:260})
 if(n){
  beep(enemy?198:145,.29,'triangle',.16,.19)
  effect(`<i class="weapon" style="left:calc(${x}% - 130rem);top:${y}%"></i>`+Array.from({length:16},(_,i)=>`<i class="sparks" style="left:${x}%;top:${y}%;--x:${Math.cos(i*2.4)*(80+i*7)}rem;--y:${Math.sin(i*2.4)*(55+i*6)}rem"></i>`).join(''),620)
 }
 effect(`<div class="floater hitValue" ${tip(enemy?'준 피해':'받은 피해',detail+' → '+n)} style="left:${x-5+index*5}%;top:${y-index*4}%;color:${n?'#ffba8b':'#95ebff'}">${n?'−'+n:'방어'}</div>`)
}
function feedback(log){
 let j=0,guard=0
 for(const e of log){
  if(e.kind==='hit')impact(true,e.n,j++,e.detail)
  if(e.kind==='incoming'||e.kind==='hurt')impact(false,e.n,0,e.detail||'방어 무시 '+e.n)
  if(e.kind==='guard')guard+=e.n
  if(e.kind==='tide'){
   effect(`<div class="floater" style="left:50%;top:40%;color:#ffdf97">${D.tides[e.n][0]}</div>`)
   beep(660,.53,'sine',1.5);beep(880,.56)
  }
  if(e.kind==='cut')toast('순환 효과를 감지해 반복을 멈췄어요.')
 }
 if(guard){
  effect(`<div class="floater" style="left:27%;top:42%;color:#97ebff;font-size:32rem">방어 +${guard}</div>`)
  beep(370,.27,'sine',1.5)
 }
}
function deal(from=0){
 const holders=document.querySelectorAll('.hand .holder')
 Array.from(holders).slice(from).forEach((el,j)=>{
  const pos=el.getBoundingClientRect()
  el.animate([{translate:(innerWidth*.11-pos.left)+'px '+(innerHeight*.86-pos.top)+'px',rotate:'-46deg',scale:'.16',opacity:.1},{offset:.74,translate:'0 -14px',rotate:'3deg',scale:'1.02',opacity:1},{translate:'0 0',rotate:'0deg',scale:'1',opacity:1}],{duration:demo?Math.min(400,640/pace):420,delay:j*(demo?36/pace:70),easing:'cubic-bezier(.19,.64,.23,1)',fill:'backwards'})
  if(!demo)setTimeout(()=>beep(290+j*42,.08,'triangle',1.45,.028),70*j)
 })
}
function fly(el,spent=false){
 const box=el.getBoundingClientRect(),clone=el.cloneNode(true)
 clone.removeAttribute('data-hand')
 Object.assign(clone.style,{position:'absolute',left:box.left+'px',top:box.top+'px'})
 $('effects').appendChild(clone)
 clone.animate([{scale:'1',opacity:1},{translate:'0 -85rem',scale:'.88',opacity:.9,offset:.36},{translate:(spent?0:innerWidth*.88-box.left)+'px '+(spent?-180:innerHeight*.86-box.top)+'px',scale:'.17',rotate:'19deg',opacity:0}],{duration:spent?340:430,easing:'ease-in'}).finished.then(()=>clone.remove())
}
function render(){
 hovered=-1;selected=-1;showTip(null);head();hud();modal();demoControls()
}
function doAction(a){
 $('notice').textContent=''
 const log=[],before=r.phase,b=r.battle
 const used=a.kind==='play'&&b?S.card(b.hand[a.i]):null
 const holders=Array.from(document.querySelectorAll('.holder'))
 const old=holders.map(el=>el.getBoundingClientRect())
 if(a.kind==='play'&&b&&b.energy<S.card(b.hand[a.i]).cost){toast('에너지가 부족해요.');return}
 if(!S.action(r,a,log)){toast(a.kind==='buy'?'금화가 부족해요.':'지금은 사용할 수 없어요.');return}
 r.lastAction=before==='fight'?(used?.name||'턴 종료')+'\n'+calcSummary(log):''
 if(a.kind==='play'){
  const card=holders[a.i]?.firstElementChild
  if(card)fly(card,used.once)
  old.splice(a.i,1)
  beep(250,.13,'triangle',.42,.05)
 }else if(a.kind==='end'){
  if(!demo||pace<=2)holders.forEach(el=>fly(el.firstElementChild))
 }else beep(523,.16,'triangle',1.18)
 dialog='';save();render()
 if(r.phase==='fight'){
  if(before!=='fight'||a.kind==='end')deal()
  else{
   const list=Array.from(document.querySelectorAll('.hand .holder'))
   old.forEach((pos,i)=>{
    const el=list[i];if(!el)return
    const now=el.getBoundingClientRect()
    el.animate([{translate:(pos.left-now.left)+'px '+(pos.top-now.top)+'px'},{translate:'0 0'}],{duration:205,easing:'ease-out'})
   })
   if(list.length>old.length)deal(old.length)
  }
 }
 feedback(log)
 if(before==='fight'&&r.phase==='reward')beep(784,.51,'sine',1.5)
}
function cancelDrag(){
 if(drag)drag.el.parentElement?.classList.remove('dragging')
 $('ghost')?.remove();$('aim')?.remove()
 for(const el of document.querySelectorAll('.actor'))el.classList.remove('aim')
 drag=null
}
function select(i){
 hovered=-1;selected=i
 for(const el of document.querySelectorAll('.hovered'))el.classList.remove('hovered')
 document.querySelectorAll('.holder').forEach((el,j)=>el.classList.toggle('chosen',i===j))
 if($('chord'))$('chord').innerHTML=chord(r.battle,i<0?null:S.card(r.battle.hand[i]).type)
}
function usableTarget(type,x,y){
 const e=$('enemy').getBoundingClientRect(),p=$('player').getBoundingClientRect()
 if(y>innerHeight*.61||y< $('bar').offsetHeight)return false
 const near=(box)=>x>=box.left-14&&x<=box.right+14&&y>box.top-45&&y<box.bottom+55
 return near(e)||type!==0&&near(p)||type!==0&&y>innerHeight*.21
}
function aim(x,y){
 const {el,i}=drag,c=S.card(r.battle.hand[i])
 if(!drag.moved){
  drag.moved=true
  showTip(null)
  const ghost=el.cloneNode(true);ghost.id='ghost';ghost.removeAttribute('data-hand');$('effects').appendChild(ghost)
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.id='aim';$('effects').appendChild(svg)
  el.parentElement.classList.add('dragging')
  $('chord').innerHTML=chord(r.battle,c.type)
 }
 const ok=usableTarget(c.type,x,y),color=ok?'#f8d486':'#c3d2d9'
 $('enemy').classList.toggle('aim',ok&&x>innerWidth/2)
 $('player').classList.toggle('aim',ok&&x<=innerWidth/2)
 const box=el.getBoundingClientRect(),ox=box.left+box.width/2,oy=box.top+box.height*.25
 $('ghost').style.left=(ox*.52+x*.48)+'px'
 $('ghost').style.top=(oy*.52+y*.48)+'px'
 $('aim').innerHTML=`<path d="M${ox} ${oy}Q${ox} ${y} ${x} ${y}" stroke="${color}" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 10" fill="none"/><circle cx="${x}" cy="${y}" r="19" fill="#11223366" stroke="${color}" stroke-width="2"/><path d="M${x-27} ${y}h54 M${x} ${y-27}v54" stroke="${color}" stroke-width="1.5"/>`
}
document.addEventListener('pointerdown',e=>{
 if(verify)return
 if(sound&&!audioCtx&&window.AudioContext)audioCtx=new AudioContext()
 if(audioCtx?.state==='suspended')audioCtx.resume()
 const el=e.target.closest('[data-hand]')
 if(!el||demo||dialog||e.button!==0)return
 const i=+el.dataset.hand
 if(r.battle.energy<S.card(r.battle.hand[i]).cost){toast('에너지가 부족해요.');return}
 el.setPointerCapture(e.pointerId)
 drag={el,i,x:e.clientX,y:e.clientY,moved:false}
})
document.addEventListener('pointermove',e=>{
 if(drag){
  if(drag.moved||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7)aim(e.clientX,e.clientY)
  return
 }
 const el=e.target.closest('[data-hand]')
 const next=el?+el.dataset.hand:-1
 if(!demo&&!dialog&&selected<0&&r?.phase==='fight'&&hovered!==next){
  hovered=next
  for(const h of document.querySelectorAll('.holder'))h.classList.toggle('hovered',h===el?.parentElement)
  $('chord').innerHTML=chord(r.battle,el?S.card(r.battle.hand[+el.dataset.hand]).type:null)
 }
 showTip(e.target.closest('[data-tip]'),e.clientX,e.clientY)
})
document.addEventListener('pointerup',e=>{
 if(!drag)return
 const {moved,i}=drag
 const ok=moved&&usableTarget(S.card(r.battle.hand[i]).type,e.clientX,e.clientY)
 cancelDrag()
 if(ok||(!moved&&selected===i))doAction({kind:'play',i})
 else if(!moved){select(i);showTip(null);toast(S.card(r.battle.hand[i]).type===0?'적을 선택하세요.':'선장이나 적을 선택하세요.')}
 else select(-1)
})
document.addEventListener('pointercancel',()=>{cancelDrag();select(-1)})
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)showTip(null)})
document.addEventListener('scroll',()=>showTip(null),true)
window.addEventListener('resize',()=>{
 if(!verify&&r?.phase==='fight'&&!dialog){cancelDrag();selected=-1;hovered=-1;showTip(null);hud()}
})
function restart(seed){
 clearTimeout(timer);r=S.create(seed);ai=B.bot(r.seed);pause=false;dialog='';render();deal();save();schedule()
}
function freshSeed(){return String(Math.floor(Math.random()*1000000000))}
document.addEventListener('click',e=>{
 if(verify)return
 const el=e.target.closest('[data-act]')
 if(!el){
  if(!demo&&selected>=0&&!dialog&&!e.target.closest('[data-hand]')){
   if(e.target.closest('.enemy')||e.target.closest('.hitValue')&&e.clientX>innerWidth/2||e.target.closest('.player')&&S.card(r.battle.hand[selected]).type!==0)doAction({kind:'play',i:selected})
   else select(-1)
  }
  return
 }
 const kind=el.dataset.act,i=Number(el.dataset.i)
 showTip(null)
 if(kind==='speed'){pace=i;schedule();demoControls();return}
 if(kind==='pause'){pause=!pause;demoControls();schedule();return}
 if(kind==='restart')return restart(r.seed)
 if(kind==='sound'){sound=!sound;head();if(dialog)modal();beep();return}
 if(kind==='close'||['deck','relics','atlas','settings','rules','pile','bin','spent','upgradeList','removeList'].includes(kind)){
  dialog=kind==='close'?'':kind.replace('List','')
  select(-1);modal();return
 }
 if(demo)return
 if(kind==='random'){$('seed').value=freshSeed();return}
 if(kind==='fresh')return restart(freshSeed())
 if(kind==='new')return restart($('seed').value.trim()||freshSeed())
 doAction({kind,i})
})
document.addEventListener('keydown',e=>{
 if(verify||e.target.tagName==='INPUT'||e.repeat)return
 if(e.key==='Escape'){dialog='';cancelDrag();select(-1);modal();showTip(null);return}
 if(demo||dialog||r.phase!=='fight'||drag)return
 if(e.code==='Space'){e.preventDefault();doAction({kind:'end'})}
 if(/^[0-9]$/.test(e.key)){
  const i=(+e.key+9)%10
  if(i<r.battle.hand.length)doAction({kind:'play',i})
 }
})
function demoControls(){
 if(demo)$('demo').innerHTML='자동 항해 '+button('pause',pause?'재생':'일시정지','','speed')+[1,2,4,8,16].map(n=>button('speed',n+'×',n,'speed '+(n===pace?'on':''))).join('')
}
function schedule(){
 clearTimeout(timer)
 if(!demo||pause||endings.includes(r.phase))return
 timer=setTimeout(()=>{
  if(!dialog)doAction(B.decide(r,ai))
  schedule()
 },(r.phase==='fight'?920:1580)/pace)
}
async function verifyMode(){
 window.__verify={done:false,checks:[]}
 panel('전투 엔진 검증','<p id="progress">무작위 전투 준비 중</p>')
 try{
  const checks=await verifySea(n=>$('progress').textContent='무작위 전투 '+n+' / 1,000')
  panel('전투 엔진 검증',`<table><thead><tr><th>검사 항목</th><th>측정</th><th>기대</th><th>결과</th></tr></thead>
  <tbody>${checks.map(t=>`<tr><td>${t.name}</td><td>${t.measured}</td><td>${t.expected}</td><td class="${t.pass?'pass':'fail'}">${t.pass?'통과':'실패'}</td></tr>`).join('')}</tbody></table><p>무작위 전투 1,000판 · 모든 수와 전투 종료 시점 비교</p>`)
  window.__verify={done:true,checks}
 }catch(error){
  panel('검증 실패','<p>'+esc(error)+'</p>')
  window.__verify={done:true,checks:[{name:String(error),pass:false,measured:0,expected:1}]}
 }
}
$('land').innerHTML=Art.scene()
r=load();ai=B.bot(r.seed)
if(verify){head();verifyMode()}
else{save();render();deal();schedule()}
})()

