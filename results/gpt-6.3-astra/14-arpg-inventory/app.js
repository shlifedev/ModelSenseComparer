'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const grid=$('#grid'),equip=$('#equipment'),shade=$('#shade'),dialog=$('#dialog'),tip=$('#tip');
const num=n=>Math.round(n).toLocaleString('en-US');
const mobile=()=>matchMedia('(max-width: 900px) and (orientation: portrait), (max-width: 580px)').matches;
const emptyFilter=()=>({kind:'',rank:'',socket:false});
let box=0,stash=1,dust=1284,mode='mouse',sound=true,font=1,filter=emptyFilter(),query='',multi=false,showHero=false,zoom=false;
let selected=new Set(),bin=[],hold=null,press=null,point=null,hoverId=null,modal=null,focus={x:0,y:0},padIndex=0,holdTimer,toastTimer,hoverTimer,demo=false;
const isOpen=()=>!shade.hidden;
const equipped=id=>slotKeys.find(k=>gear[k]===id);
const fromBox=id=>boxes.findIndex(list=>list.some(p=>p.id===id));
const current=()=>boxes[box];
const slotAt=()=>focus.slot?{id:gear[focus.slot]}:atCell(current(),focus.x,focus.y);
const cellStyle=p=>`--x:${p.x};--y:${p.y};--w:${p.w||1};--h:${p.h||1}`;
function setGear(next){for(const key of slotKeys)gear[key]=next[key]}
function chart(){
 const r=randomStream(197);
 $('.chart').innerHTML=`<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
 <g stroke="#6cb1c3" opacity=".09" fill="none">${repeat(17,i=>`<path transform="translate(${i*11} ${i*-7})" d="M-400 416Q80 505 -48 266C-181 105 349 260 285 -73T544 -210 M1000 1100Q932 821 1235 804C1532 798 1215 474 1648 468T1890 167"/>`)}
 <circle cx="1231" cy="371" r="398"/><circle cx="1231" cy="371" r="414"/><path d="M0 866L1600 49M90 0L1320 1000M0 739L1600 967M1231 0V1000M0 371H1600"/></g>
 ${repeat(180,()=>`<circle cx="${r()*1600}" cy="${r()*1000}" r="${r()*1+.2}" fill="#a1e6ed" opacity="${r()*.34}"/>`)}</svg>`;
}
chart();
let audio;
function chime(kind='tap'){
 if(!sound||demo&&!audio)return;
 try{
   audio??=new AudioContext();
   if(audio.state==='suspended')audio.resume();
   const notes=({take:[440,659],put:[660,440],sort:[330,494,659,880],equip:[392,587,784],bad:[150,123],gem:[660,988,1318],tap:[523]})[kind];
   notes.forEach((freq,i)=>{
     const t=audio.currentTime+.057*i,osc=audio.createOscillator(),gain=audio.createGain();
     osc.type='sine';osc.frequency.setValueAtTime(freq*.94,t);osc.frequency.exponentialRampToValueAtTime(freq,t+.035);
     gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.052,t+.01);gain.gain.exponentialRampToValueAtTime(.0001,t+.39);
     osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.4);
   });
 }catch{}
}
function say(msg,error=false){
 const el=$('#toast');el.textContent=msg;el.hidden=false;el.classList.toggle('error',error);
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2200);
 if(error)chime('bad');
}
function setMode(m){
 if(mode===m)return;
 holdStop();
 mode=m;hideTip();renderHints();renderFocus();
 if(mode==='pad'&&!hold&&!isOpen())focusTip();
 if(isOpen())padMark();
}
function renderHints(){
 document.body.classList.toggle('pad',mode==='pad');
 const pad=$('[data-cmd="pad"]');
 pad.innerHTML=icon('pad');pad.classList.toggle('active',mode==='pad');
 pad.setAttribute('aria-pressed',mode==='pad');
 $('[data-cmd="sound"]').innerHTML=icon(sound?'sound':'mute');
 $('[data-cmd="settings"]').innerHTML=icon('settings');
 $('[data-cmd="help"]').innerHTML=icon('help')+'조작법';
 const hints=mode==='pad'?[['✛','이동'],['A ↵',hold?'놓기':'집기'],['B Esc','취소'],['X 길게','분해'],['Y',hold?'회전':'상세'],['LB RB','보관함'],['메뉴 M','더보기']]:
 mode==='touch'?[['','탭하여 상세 보기'],['','끌어서 이동'],['','길게 눌러 다중 선택']]:
 hold?[['왼쪽','놓기'],['R','회전'],['Q E','보관함'],['Esc','취소']]:
 [['왼쪽','상세 보기'],['오른쪽','장착 / 해제'],['Shift','다중 선택'],['R','회전'],['P','게임패드']];
 $('#hints').innerHTML=hints.map(([k,s])=>`<span class="hint">${['왼쪽','오른쪽'].includes(k)?icon('mouse').replace('</svg>',`<path fill="currentColor" d="${k==='왼쪽'?'M5 10Q5 3 12 3V10':'M19 10Q19 3 12 3V10'}Z"/></svg>`):k?`<kbd>${k}</kbd>`:''}${s}</span>`).join('');
}
function contents(it,r=false,equipped=false){
 return `<div class="art ${r?'turn':''}">${drawItem(it,equipped)}</div><span class="pips" aria-hidden="true">${'<i></i>'.repeat(Math.max(1,it.rank))}</span><span class="sockets">${it.sockets.map(id=>`<i style="${id?'background:#'+pigments[data[id].tint][1]:''}"></i>`).join('')}</span>`;
}
function tile(p,cls=''){
 const it=data[p.id];
 return `<div class="tile ${cls}" role="gridcell" data-id="${it.id}" data-r="${it.rank}" aria-label="${ranks[it.rank]} ${it.name}" style="${cellStyle(rect(p))}">${contents(it,p.r)}</div>`;
}
function renderGear(){
 equip.innerHTML=slotKeys.map(k=>{
   const it=data[gear[k]];
   return `<div class="slot ${!it?'empty':''}" data-slot="${k}" ${it?`data-id="${it.id}" data-r="${it.rank}"`:''} role="button" aria-label="${slots[k]} ${it?it.name:'비어 있음'}">${it?contents(it,false,true):k==='off'&&two(data[gear.main])?'양손 점유':slots[k]}</div>`;
 }).join('');
 const s=total(gear);
 $('#stats').innerHTML=[['atk','초당 피해',s.dps],['def','방어력',s.def],['hp','생명력',s.hp]].map(([i,label,v])=>`<div class="stat">${icon(i)}<div><span>${label}</span><strong>${num(v)}</strong></div></div>`).join('')+icon('right');
}
function renderTabs(){
 const hero=showHero&&mobile();
 document.body.classList.toggle('heroView',hero);
 for(const [key,on] of Object.entries({hero,bag:!hero&&!box,vault:!hero&&box})){
   const el=$('.tabs [data-cmd="'+key+'"]');
   el.classList.toggle('active',!!on);el.innerHTML=icon(key)+({bag:'가방',vault:'창고',hero:'장비'})[key];
 }
 const vault=$('#vaultTabs');vault.hidden=!box||hero;
 vault.innerHTML=repeat(4,i=>`<button class="${box===i+1?'active':''}" data-cmd="tab" data-value="${i+1}">창고 ${i+1}</button>`);
 const taken=current().reduce((s,p)=>s+data[p.id].w*data[p.id].h,0);
 $('#capacity').innerHTML=icon('grid')+'<b>'+taken+'</b> / '+(W*H);
 const filt=$('[data-cmd="filter"]');filt.className='btn'+(filter.kind||filter.rank!==''||filter.socket?' active':'');filt.innerHTML=icon('filter')+'<span>필터</span>';
 const sort=$('[data-cmd="sort"]');sort.className='btn primary';sort.innerHTML=icon('sort')+'자동 정렬';sort.disabled=!!hold;
 $('[data-cmd="zoom"]').innerHTML=icon('zoom');
 grid.classList.toggle('zoom',zoom);
}
const button=(cmd,label,glyph='',cls='',value='')=>`<button data-cmd="${cmd}" data-value="${value}" class="${cls}">${glyph?icon(glyph):''}${label}</button>`;
function actions(){
 const n=selected.size;
 $('#actions').innerHTML=hold?
   button('cancel','취소','close')+'<span id="heldSize">'+heldSize()+'</span>'+button('rotate','회전','rotate')+button('discard','버리기','trash'):
   button('multi',multi||n?`선택 해제 (${n})`:'다중 선택','multi',multi||n?'active':'')+
   (n?button('pick','집기','bag'):'')+button('break','분해','hammer')+button('discard','버리기','trash')+
   button('undo','','undo');
 const undo=$('[data-cmd="undo"]');
 if(undo){undo.title='버리기 취소 (Ctrl+Z)';undo.ariaLabel=undo.title;undo.disabled=!bin.length}
}
function heldSize(){
 const [w,h]=size(hold.entries[0]);
 return hold.ids.length>1?hold.ids.length+'개':w+' × '+h;
}
function applyFilter(){
 let n=0;
 all('#grid .tile').forEach(el=>{
   const ok=matches(data[el.dataset.id],query,filter);n+=+ok;
   el.classList.toggle('dim',!ok);
 });
 const label=$('#capacity');
 if(query||filter.kind||filter.rank!==''||filter.socket)label.innerHTML=icon('search')+`<b>${n}개</b> 일치`;
}
function render(){
 $('#crest').innerHTML=crest;$('#gold').innerHTML=currency+'24,680';
 $('#dust').innerHTML=drawItem({type:'gem',tint:2,rank:2})+num(dust);
 renderTabs();renderGear();
 grid.innerHTML=current().map(p=>tile(p,selected.has(p.id)?'selected':'')).join('');
 if(hold)all('[data-id]').forEach(el=>el.classList.toggle('during',hold.ids.includes(+el.dataset.id)));
 applyFilter();actions();renderHints();renderFocus();
 grid.style.setProperty('--cell',grid.clientWidth/W+'px');
 if(hold)preview(point);
}
function switchBox(to,hero=false){
 hideTip();selected.clear();multi=false;
 box=(to+5)%5;if(box)stash=box;
 showHero=hero;
 if(mobile()){
   if(hero&&!focus.slot)focus={slot:'helm'};
   if(!hero&&focus.slot)focus={x:0,y:0};
 }
 render();
 if(!hold)focusTip();
 chime();
}
function sortBox(){
 if(hold)return;
 const before=new Map(all('#grid .tile').map(el=>[el.dataset.id,el.getBoundingClientRect()]));
 const layout=compact(current());
 const end=list=>Math.max(0,...list.map(p=>{const {x,y,w,h}=rect(p);return (y+h-1)*W+x+w}));
 if(!layout||end(layout)>end(current())){say('현재 배치를 유지했어요');return}
 boxes[box]=layout;hideTip();render();chime('sort');
 all('#grid .tile').forEach((el,i)=>{
   const a=before.get(el.dataset.id),b=el.getBoundingClientRect();
   el.animate([{transform:`translate(${a.x-b.x}px,${a.y-b.y}px) scale(${a.width/b.width},${a.height/b.height})`,transformOrigin:'top left',zIndex:4},{transform:'none',transformOrigin:'top left',zIndex:4}],{duration:620,easing:'cubic-bezier(.2,.75,.2,1)',delay:i*14,fill:'backwards'});
 });
 say('자동 정렬 완료');
}
function quick(id,target,pair){
 const k=equipped(id),b=k?box:fromBox(id);
 if(b<0)return;
 if(k){
   const list=storeItems(boxes[b],[id]);
   if(!list){say('보관할 공간이 부족해요',true);return}
   boxes[b]=list;delete gear[k];
 }else{
   if(data[id].type==='gem'){details(id);return}
   const plan=loadoutFor(id,target,pair);
   if(!plan)return;
   const list=storeItems(boxes[b].filter(p=>p.id!==id&&p.id!==pair),plan.removed,boxes[b].find(p=>p.id===id));
   if(!list){say('교체 장비를 보관할 공간이 부족해요',true);return}
   boxes[b]=list;setGear(plan.next);
 }
 closeDialog();hideTip();selected.clear();multi=false;render();chime('equip');
 say(data[id].name+(pair?' + '+data[pair].name:'')+(k?' 장착 해제':' 장착'));
}
function transfer(id,dest){
 const src=fromBox(id);
 if(src<0||src===dest)return;
 const result=storeItems(boxes[dest],[id]);
 if(!result){say('대상 보관함이 가득 찼어요',true);return}
 boxes[src]=boxes[src].filter(p=>p.id!==id);boxes[dest]=result;
 closeDialog();selected.clear();render();say((dest?'창고 '+dest:'가방')+'에 보관했어요');chime('put');
}
function toggle(id){
 if(fromBox(id)!==box)return;
 if(selected.has(id))selected.delete(id);else selected.add(id);
 grid.querySelector('[data-id="'+id+'"]')?.classList.toggle('selected',selected.has(id));
 actions();chime();
}
function removeItems(ids,salvage=false){
 if(!ids.length)return;
 const list=ids.map(id=>({id,b:fromBox(id),k:equipped(id)})).filter(p=>p.b>=0||p.k);
 if(!list.length)return;
 for(const p of list){
   if(p.k){p.b=box;delete gear[p.k]}
   else{
     p.pos=boxes[p.b].find(x=>x.id===p.id);
     boxes[p.b]=boxes[p.b].filter(x=>x.id!==p.id);
   }
 }
 if(!salvage)bin.push(list);
 const gained=list.reduce((s,p)=>s+3+data[p.id].rank*3,0);
 if(salvage)dust+=gained;
 clearHold();selected.clear();multi=false;hideTip();closeDialog();render();
 say(salvage?`월석 +${gained} · ${list.length}개 분해`:`${list.length}개 버림 · ↶ 버튼으로 되돌리기`);
 chime(salvage?'gem':'put');
}
function undo(){
 if(hold||!bin.length)return;
 const list=bin.at(-1),copy=boxes.map(b=>b.slice()),restored={...gear};
 for(const {id,b,pos,k} of list){
   if(k&&!restored[k]&&!equipPlan(id,k,restored).removed.length){restored[k]=id;continue}
   if(pos&&fits(copy[b],pos))copy[b].push(pos);
   else{
     const result=storeItems(copy[b],[id]);
     if(!result){say('원래 보관함에 자리가 부족해요',true);return}
     copy[b]=result;
   }
 }
 bin.pop();copy.forEach((b,i)=>boxes[i]=b);setGear(restored);
 switchBox(list[0].b);say(list.length+'개 복구 완료');chime('gem');
}
function socketGem(gem,host,index){
 const b=fromBox(gem),s=data[host].sockets;
 if(b<0||data[gem].type!=='gem'||s[index]!==null){say('빈 소켓이 필요해요',true);return}
 boxes[b]=boxes[b].filter(p=>p.id!==gem);s[index]=gem;
 clearHold();selected.clear();closeDialog();render();chime('gem');say(data[gem].name+' 장착');
}
function extract(host,index){
 const s=data[host].sockets,list=storeItems(current(),[s[index]]);
 if(!list){say('보관 공간이 부족해요',true);return}
 boxes[box]=list;s[index]=null;render();details(host,modal.target);chime('gem');
}
// 들고 있는 동안 원본을 유지하고, 놓을 때 검증된 후보 배치만 반영한다.
function take(id,anchor){
 const key=equipped(id),b=key?box:fromBox(id);
 if(b<0)return;
 const group=selected.has(id)&&!key?[id,...[...selected].filter(i=>i!==id)]:[id];
 const entries=key?[{id,x:0,y:0,r:false}]:group.map(i=>boxes[b].find(p=>p.id===i));
 const first=entries[0];
 hold={ids:group,entries:entries.map(p=>({...p,x:p.x-first.x,y:p.y-first.y})),b,key,
   original:first,ax:anchor&&!key?anchor.x-first.x:0,ay:anchor&&!key?anchor.y-first.y:0};
 selected.clear();multi=false;hideTip();closeDialog();render();chime('take');
}
function clearHold(){hold=null;$('#ghost').innerHTML='';point=null}
function cancel(){
 if(isOpen()){closeDialog();return}
 clearHold();selected.clear();multi=false;hideTip();render();
}
function rotate(){
 if(!hold)return;
 const a=hold;
 a.entries=a.entries.map(p=>{
   const [,h]=size(p);
   return {...p,r:!p.r,x:1-p.y-h,y:p.x};
 });
 [a.ax,a.ay]=[-a.ay,a.ax];$('#heldSize').textContent=heldSize();chime();preview(point);
}
function identify(x,y){
 const el=document.elementFromPoint(x,y),slot=el?.closest('[data-slot]')?.dataset.slot;
 if(slot)return {slot};
 if(el?.closest('[data-cmd="discard"]'))return {trash:true};
 if(!el?.closest('#grid'))return null;
 const b=grid.getBoundingClientRect();
 return {x:Math.min(W-1,Math.floor((x-b.x)/b.width*W)),y:Math.min(H-1,Math.floor((y-b.y)/b.height*H))};
}
function destination(pt){
 const {ids,b,key,entries,original,ax,ay}=hold,id=ids[0];
 if(!pt)return {};
 if(pt.trash)return {run:()=>removeItems(ids)};
 const host=pt.slot?gear[pt.slot]:atCell(current(),pt.x,pt.y)?.id;
 if(ids.length===1&&data[id].type==='gem'&&host&&data[host].sockets.includes(null)){
   return {socket:true,run:()=>socketGem(id,host,data[host].sockets.indexOf(null))};
 }
 if(pt.slot){
   if(ids.length>1)return {};
   if(key){
     if(key===pt.slot)return {run:()=>cancel()};
     if(!key.startsWith('ring')||!pt.slot.startsWith('ring'))return {};
     return {swap:true,run:()=>{[gear[pt.slot],gear[key]]=[id,gear[pt.slot]]}};
   }
   const plan=equipPlan(id,pt.slot);
   if(!plan)return {};
   const list=storeItems(boxes[b].filter(p=>p.id!==id),plan.removed,original);
   if(!list)return {};
   return {swap:!!plan.removed.length,run:()=>{setGear(plan.next);boxes[b]=list}};
 }
 const moved=entries.map(p=>({...p,x:p.x+pt.x-ax,y:p.y+pt.y-ay}));
 if(!moved.every(p=>within(rect(p))))return {moved};
 const others=current().filter(p=>!ids.includes(p.id));
 const over=others.filter(p=>moved.some(m=>hit(rect(m),rect(p))));
 const dest=[...others.filter(p=>!over.includes(p)),...moved];
 let src=box===b?dest:boxes[b].filter(p=>!ids.includes(p.id));
 let next;
 if(key&&over.length){
   if(over.length!==1)return {moved};
   const plan=equipPlan(over[0].id,key);
   if(!plan)return {moved};
   next=plan.next;
   src=storeItems(src,plan.removed.filter(i=>i!==id));
   if(!src)return {moved};
 }else{
   for(const p of over)if(!put(src,p.id,p.r,original))return {moved};
 }
 return {moved,swap:over.length>0,run:()=>{
   boxes[box]=dest;boxes[b]=src;
   if(next)setGear(next);else if(key)delete gear[key];
 }};
}
function preview(pt){
 point=pt;
 all('.target').forEach(el=>el.remove());
 all('.can,.bad,.exchange,.dropHere').forEach(el=>el.classList.remove('can','bad','exchange','dropHere'));
 if(!hold)return;
 const ghost=$('#ghost'),id=hold.ids[0],a=hold.entries[0];
 const result=destination(pt),cls=!result.run?'bad':result.swap?'exchange':'can';
 if(pt?.slot)$('[data-slot="'+pt.slot+'"]').classList.add(cls);
 else if(pt?.trash)$('[data-cmd="discard"]').classList.add('dropHere');
 else if(pt){
   for(const p of result.moved||[{id,x:pt.x,y:pt.y}]){
     const q=rect(p),x=Math.max(0,q.x),y=Math.max(0,q.y),w=Math.min(W,q.x+q.w)-x,h=Math.min(H,q.y+q.h)-y;
     if(w<=0||h<=0)continue;
     const picture=!demo&&result.run?`<span class="art ${p.r?'turn':''}">${drawItem(data[p.id])}</span>`:'';
     grid.insertAdjacentHTML('beforeend',`<div class="target ${cls}" style="${cellStyle({x,y,w,h})}">${picture}${icon(result.socket?'gem':result.swap?'swap':result.run?'check':'close')}</div>`);
   }
 }
 const [w,h]=size(a),unit=Math.max(28,grid.clientWidth/W);
 ghost.hidden=mode==='pad'||!!pt&&!demo||!press&&!pt||mode==='touch'&&!press;
 ghost.style.width=ghost.style.height=unit+'px';
 ghost.innerHTML=tile({...a,x:0,y:0})+(hold.ids.length>1?'<b>'+hold.ids.length+'</b>':'');
 const node=ghost.firstElementChild;
 node.style.width=w*unit+'px';node.style.height=h*unit+'px';
}
function moveGhost(x,y){
 const ghost=$('#ghost');ghost.style.left=x+12+'px';ghost.style.top=y+12+'px';
 const pt=identify(x,y);
 if(JSON.stringify(pt)!==JSON.stringify(point))preview(pt);
}
function drop(pt){
 if(!hold)return;
 const res=destination(pt);
 if(!res.run){say('여기에는 놓을 수 없어요',true);return false}
 res.run();
 if(!hold)return true;
 clearHold();hideTip();render();chime(res.swap?'equip':'put');
 if(res.swap)say('아이템 교환');
 return true;
}
function renderFocus(){
 $('.focusFrame')?.remove();$('.slot.focused')?.classList.remove('focused');
 if(mode!=='pad')return;
 if(focus.slot)$('[data-slot="'+focus.slot+'"]').classList.add('focused');
 else{
   const p=!hold&&slotAt();
   grid.insertAdjacentHTML('beforeend',`<div class="focusFrame" style="${cellStyle(p?rect(p):focus)}"></div>`);
 }
 if(hold)preview(focus);
}
const signed=(v,unit='')=>(v>0?'+':'')+num(v)+unit;
const describe=stats=>Object.entries(stats).map(([k,n])=>statNames[k]+' '+signed(n,isPercent(k)?'%':'')).join(' · ');
const capped=(s,k)=>Math.min(75,s[k]);
function summary(id,target,pair){
 const plan=loadoutFor(id,target,pair),a=total(gear),b=total(plan.next);
 const d=(b.dps/a.dps-1)*100;
 const risk=[],perks=[];
 for(const k of ['fire','ice','shock']){
   if(a[k]>=75&&b[k]<75)risk.push(statNames[k]+'이 상한 아래로 내려가요 ('+b[k]+'%)');
   if(a[k]<75&&b[k]>=75)perks.push(statNames[k]+' 상한 도달');
 }
 for(const name in sets)for(const [n] of sets[name]){
   if(a.counts[name]>=n&&!(b.counts[name]>=n))risk.push(name+' '+n+'세트 해제');
   if(!(a.counts[name]>=n)&&b.counts[name]>=n)perks.push(name+' '+n+'세트 발동');
 }
 const delta=['def','hp','fire','ice','shock'].map(k=>[k,isPercent(k)?capped(b,k)-capped(a,k):b[k]-a[k]]).filter(x=>x[1]);
 const headline=d===0?'초당 피해 유지':`초당 피해 ${d>0?'+':''}${Number(d.toFixed(1))}%`;
 const note=(str,cls)=>`<div class="${cls}">${str}</div>`;
 const loss=plan.removed.map(i=>data[i].name);
 return `<div class="forecast">
 <b class="${d>0?'plus':d<0?'minus':''}">${headline}</b>
 ${risk.map(s=>note(s,'minus')).join('')}${perks.map(s=>note(s,'plus')).join('')}
 <div class="deltas">${delta.map(([k,n])=>`<span class="${n>0?'plus':'minus'}">${statNames[k]} ${signed(n,isPercent(k)?'%':'')}</span>`).join('')}</div>
 <div class="replacing">${loss.length?'해제 · '+loss.join(' + '):slots[plan.slot]+'에 장착'}</div></div>`;
}
const thumb=it=>`<span data-r="${it.rank}" class="thumb">${contents(it,false,true)}</span>`;
function pairsFor(id){
 const it=data[id];
 if(!two(data[gear.main])||two(it)||!['main','off'].includes(it.slot))return [];
 return current().map(p=>data[p.id]).filter(other=>other.slot===(it.slot==='main'?'off':'main')&&!two(other));
}
function card(id,target,full=false,pair){
 const it=data[id],k=equipped(id),gem=it.type==='gem',ring=!k&&it.type==='ring';
 const attrs=Object.entries(it.stats).map(([s,n])=>`<span>${statNames[s]} <b>${signed(n,isPercent(s)?'%':'')}</b></span>`).join('');
 const sockets=it.sockets.map((g,i)=>{
   const name=g?data[g].name+' · '+describe(data[g].stats):'빈 소켓';
   return `<div class="socket">${icon('gem')}<span>${name}</span>${full?button(g?'extract':'inlay',g?'빼기':'장착','','mini',i):''}</div>`;
 }).join('');
 const count=total(gear).counts[it.set]||0;
 return `<div class="itemTitle" data-r="${it.rank}">${thumb(it)}<div><h2>${it.name}</h2><span>${ranks[it.rank]} · ${itemType(it)} · ${it.w}×${it.h}${k?' · 장착 중':''}</span></div></div>
 ${ring?`<div class="row rings">${['ring1','ring2'].map(key=>button('ring',slots[key]+(full?'':' ['+(key==='ring1'?1:2)+']'),'','btn '+(target===key?'active':''),key)).join('')}</div>`:''}
 ${!k&&!gem?summary(id,target,pair):gem?'<p class="gemInfo">빈 소켓이 있는 장비에 끌어 놓거나 장비를 골라 끼우세요.</p>':''}
 ${full&&!k&&pairsFor(id).length?button('pairPicker',pair?data[pair].name+' 함께 장착 · 변경':(it.slot==='main'?'방패':'한손 무기')+'와 함께 비교','swap','pair') :''}
 <div class="attrs">${attrs}</div>${sockets}
 ${it.set?`<div class="set"><b>${it.set} 세트 · 현재 ${count}개</b>${sets[it.set].map(([n,bonus])=>`<div class="${count>=n?'plus':''}">${n}개 · ${describe(bonus)}</div>`).join('')}</div>`:''}
 ${full?`<div class="actionRow">
 ${button(gem?'findHost':'equip',gem?'소켓에 끼우기':k?'장착 해제':pair?'함께 장착':'장착',gem?'gem':'hero','btn primary')}
 ${button('pick','집기','bag','btn')}
 ${k?'':button('transfer',box?'가방으로':'창고 '+stash+'로','swap','btn',box?0:stash)}
 </div><div class="actionRow minor">
 ${k?'':button('choose','다중 선택','multi')}
 ${button('break','분해','hammer')}${button('discard','버리기','trash')}
 </div>`:''}`;
}
let compareTarget;
function ringTarget(id){return data[id].type==='ring'?(!gear.ring1||gear.ring2?'ring1':'ring2'):undefined}
function hideTip(){clearTimeout(hoverTimer);tip.hidden=true;hoverId=null}
function showTip(id,target=ringTarget(id)){
 if(!id||hold||isOpen()||mode==='touch'||multi||selected.size)return;
 const el=$('[data-id="'+id+'"]');
 if(!el)return;
 hoverId=id;compareTarget=target;tip.innerHTML=card(id,target);tip.hidden=false;
 const b=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 const x=b.left>w+28?b.left-w-15:Math.min(innerWidth-w-10,b.right+15);
 const y=Math.min(innerHeight-h-12,Math.max(12,b.top+b.height/2-h*.36));
 tip.style.left=Math.max(8,x)+'px';tip.style.top=Math.max(8,y)+'px';
}
function focusTip(){
 if(mode!=='pad'||hold||isOpen())return;
 hideTip();const id=slotAt()?.id;
 if(id&&!mobile())hoverTimer=setTimeout(()=>showTip(id),300);
}
function openDialog(info,body){
 hideTip();modal=info;padIndex=0;
 dialog.innerHTML=button('close','','close','dismiss')+body;
 dialog.querySelector('.dismiss').ariaLabel='닫기';shade.hidden=false;dialog.scrollTop=0;
 padMark();
}
function closeDialog(){shade.hidden=true;modal=null;holdStop();dialog.innerHTML=''}
function details(id,target=ringTarget(id),pair){
 if(!id)return;
 openDialog({type:'details',id,target,pair},card(id,target,true,pair));
 if(mode==='pad'){
   const index=padButtons().findIndex(el=>el.dataset.cmd==='equip');
   if(index>=0){padIndex=index;padMark()}
 }
}
function infoSheet(title,content,type='info'){
 openDialog({type},`<h2>${title}</h2>${content}`);
}
function showStats(){
 const s=total(gear);
 infoSheet('세리아 · 능력치',`<div class="table">${Object.entries({dps:'초당 피해',...statNames}).map(([k,label])=>`<div><span>${label}</span><b>${['ice','fire','shock'].includes(k)?capped(s,k)+'% / 75%'+(s[k]>75?' (+'+(s[k]-75)+'%)':''):num(s[k])+(isPercent(k)?'%':'')}</b></div>`).join('')}</div>
 <h3>세트 효과</h3>${Object.keys(sets).map(name=>`<div class="set"><b>${name} · ${s.counts[name]||0}개</b>${sets[name].map(([n,bonus])=>`<div class="${s.counts[name]>=n?'plus':''}">${n}개 · ${describe(bonus)}</div>`).join('')}</div>`).join('')}`);
}
function settings(){
 infoSheet('설정',`<h3>글자 크기</h3><div class="row">${['작게','보통','크게'].map((s,i)=>button('font',s,'','btn '+(font===i?'active':''),i)).join('')}</div><h3>입력과 소리</h3>
 <div class="row">${button('pad','패드 모드 '+(mode==='pad'?'끄기':'켜기'),'pad','btn')}${button('sound',sound?'소리 켜짐':'소리 꺼짐',sound?'sound':'mute','btn')}</div>
 <p>키보드로 패드를 흉내 내려면 P를 누르세요. 실제 패드는 버튼을 누르면 전환돼요.</p>
 ${button('help','전체 조작법','help','btn')}`,'settings');
}
function help(){
 infoSheet('조작법',`<div class="manual">
 <h3>키보드와 마우스</h3>
 <p>클릭하면 상세 비교, 우클릭하면 장착하거나 해제해요. 드래그 중 R로 회전하고 Esc로 취소해요. 반지는 1, 2로 비교 대상을 골라요.</p>
 <p>Shift를 누른 채 클릭하거나 다중 선택을 켜고 여러 개를 고른 뒤 하나를 끌어 보세요. Q, E로 가방과 창고를 넘기고 Ctrl+Z로 버린 아이템을 복구해요.</p>
 <h3>게임패드 · P로 키보드 모드 전환</h3>
 <p>방향키나 왼쪽 스틱으로 이동해요. 괄호 안은 키보드 키예요.</p>
 <div class="table">${[['A (Enter / Space)','집기 · 놓기 · 확인'],['B (Esc)','취소'],['Y (Y)','상세 비교 · 회전'],['X (X 길게)','1초 눌러 분해'],['LB / RB (Q / E)','가방 · 창고 전환'],['LT (C)','다중 선택'],['RT (F)','자동 정렬'],['메뉴 (M)','패드 메뉴'],['보기 (H)','조작법']].map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>
 <h3>터치</h3>
 <p>탭하면 상세 비교가 열려요. 바로 끌어서 옮기거나 길게 눌러 다중 선택하세요. 집기를 누른 뒤 회전하거나 다른 탭을 열고 원하는 칸을 탭해도 돼요.</p>
 <h3>보관과 강화</h3>
 <p>민트색은 이동, 주황색은 교환, 빨간색은 배치 불가예요. 보석을 빈 소켓이 있는 장비로 끌면 장착돼요. 장비 상세에서 보석을 뺄 수 있어요.</p>
 <p>등급은 빈 마름모(일반), 마름모 1개(고급), 2개(희귀), 3개(영웅), 4개(전설)로 표시해요. 검색 예시로 ‘화염 저항 20 이상 반지’를 입력해 보세요.</p></div>`);
}
function showFilters(){
 const options=(key,values)=>values.map(([val,s])=>button('option',s,'','btn '+(filter[key]===val?'active':''),key+'|'+val)).join('');
 infoSheet('아이템 필터',`<h3>종류</h3><div class="row">${options('kind',['','무기','방어구','장신구','보석'].map(s=>[s,s||'전체']))}</div>
 <h3>등급</h3><div class="row">${options('rank',[['','전체'],...ranks.map((s,i)=>[''+i,s])])}</div>
 <h3>소켓</h3><div class="row">${button('socketFilter','빈 소켓 있음','gem','btn '+(filter.socket?'active':''))}</div>
 <p>검색 예시 · 화염 저항 20 이상 반지</p>
 <div class="actionRow">${button('resetFilter','초기화','','btn')}${button('close','완료','check','btn primary')}</div>`,'filters');
}
function gemPicker(host,index){
 const items=current().filter(p=>data[p.id].type==='gem');
 infoSheet('끼울 보석 선택',items.length?items.map(({id})=>button('attach',thumb(data[id])+data[id].name+' · '+describe(data[id].stats),'','choice',[id,host,index].join(','))).join(''):'<p>이 보관함에 보석이 없어요.</p>');
}
function hostPicker(gem){
 const list=[...Object.values(gear),...current().map(p=>p.id)].filter(id=>id&&data[id].sockets.includes(null));
 infoSheet('소켓이 있는 장비',list.length?list.map(id=>button('attach',thumb(data[id])+data[id].name+(equipped(id)?' · 장착 중':''),'','choice',[gem,id,data[id].sockets.indexOf(null)].join(','))).join(''):'<p>빈 소켓이 있는 장비가 없어요.</p>');
}
function breakCheck(ids){
 openDialog({type:'salvage',ids},`<h2>아이템 ${ids.length}개 분해</h2><p>장착한 보석도 함께 사라져요. 분해한 아이템은 복구할 수 없어요.</p><div class="actionRow">${button('close','취소','','btn')}${button('salvage','분해 확정','hammer','btn danger')}</div>`);
}
function command(cmd,val=''){
 const id=modal?.id,ids=id?[id]:hold?hold.ids:[...selected];
 switch(cmd){
 case 'shortcut':closeDialog();command(val);return;
 case 'pad':closeDialog();setMode(mode==='pad'?'mouse':'pad');say(mode==='pad'?'패드 모드 · 방향키로 이동, Enter로 집기':'패드 모드 종료');break;
 case 'sound':sound=!sound;renderHints();if(modal?.type==='settings')settings();break;
 case 'help':help();break;
 case 'settings':settings();break;
 case 'font':font=+val;document.documentElement.style.setProperty('--scale',[.9,1,1.19][font]);settings();break;
 case 'bag':switchBox(0);return;
 case 'hero':switchBox(box,true);return;
 case 'vault':switchBox(stash);return;
 case 'tab':switchBox(+val);return;
 case 'stats':showStats();break;
 case 'zoom':zoom=!zoom;render();break;
 case 'sort':sortBox();return;
 case 'filter':showFilters();break;
 case 'option':{const [k,s]=val.split('|');filter[k]=s;renderTabs();applyFilter();showFilters();break}
 case 'socketFilter':filter.socket=!filter.socket;renderTabs();applyFilter();showFilters();break;
 case 'resetFilter':filter=emptyFilter();query=$('#search').value='';renderTabs();applyFilter();showFilters();break;
 case 'multi':multi=!multi&&!selected.size;selected.clear();render();break;
 case 'choose':closeDialog();multi=true;toggle(id);return;
 case 'pick':take(ids[0]);return;
 case 'cancel':cancel();break;
 case 'rotate':rotate();return;
 case 'equip':quick(id,modal.target,modal.pair);return;
 case 'pairPicker':
   infoSheet('함께 장착할 장비',button('pair','이 아이템만 장착','','choice',id)+pairsFor(id).map(it=>button('pair',thumb(it)+it.name+' · '+describe(it.stats),'','choice',id+','+it.id)).join(''));
   break;
 case 'pair':{const [primary,other]=val.split(',').map(Number);details(primary,undefined,other);break}
 case 'transfer':transfer(id,+val);return;
 case 'ring':details(id,val);break;
 case 'inlay':gemPicker(id,+val);break;
 case 'findHost':hostPicker(id);break;
 case 'attach':socketGem(...val.split(',').map(Number));return;
 case 'extract':extract(id,+val);return;
 case 'salvage':removeItems(modal.ids,true);return;
 case 'discard':case 'break':
   if(!ids.length){multi=true;actions();say('먼저 아이템을 선택해 주세요');return}
   if(cmd==='discard')removeItems(ids);else breakCheck(ids);
   return;
 case 'undo':undo();return;
 case 'close':closeDialog();focusTip();break;
 }
 chime();
}
$('#search').addEventListener('input',e=>{
 query=e.target.value.trim();renderTabs();applyFilter();
});
$('#search').addEventListener('focus',e=>e.target.placeholder=mobile()?'화염 저항 20 이상 반지':'예) 화염 저항 20 이상 반지');
$('#search').addEventListener('blur',e=>e.target.placeholder='아이템 검색');
let longTouch,tabTimer,tabHover,handledPointer=false;
document.addEventListener('pointerdown',e=>{
 handledPointer=false;
 if(demo){handledPointer=true;stopDemo();return}
 const touch=e.pointerType==='touch';
 if(!e.target.closest('[data-cmd="pad"]'))setMode(touch?'touch':'mouse');
 if(isOpen())return;
 const pt=identify(e.clientX,e.clientY);
 if(!pt||pt.trash||e.button!==0)return;
 // 터치가 끝난 뒤 새로 열린 창에 합성 click이 전달되는 것을 막는다.
 handledPointer=true;
 if(hold){press={drag:true,touch};preview(pt);return}
 const el=e.target.closest('[data-id]');if(!el)return;
 const id=+el.dataset.id;
 press={id,pt,x:e.clientX,y:e.clientY,touch,drag:false,shift:e.shiftKey};
 if(touch&&!pt.slot){
   longTouch=setTimeout(()=>{
     if(!press||press.drag)return;
     multi=true;toggle(id);press=null;
   },440);
 }
});
document.addEventListener('pointermove',e=>{
 if(demo)return;
 if(e.pointerType==='mouse')setMode('mouse');
 if(isOpen())return;
 if(e.pointerType==='touch'&&zoom&&mobile()&&!showHero&&press)return;
 if(press&&!press.drag&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>(press.touch?8:4)){
   clearTimeout(longTouch);press.drag=true;take(press.id,press.pt);
 }
 if(hold){
   moveGhost(e.clientX,e.clientY);
   const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('.tabs button,#vaultTabs button');
   if(t!==tabHover){
     clearTimeout(tabTimer);tabHover=t;
     if(t&&press)tabTimer=setTimeout(()=>{if(press&&hold)command(t.dataset.cmd,t.dataset.value)},390);
   }
   return;
 }
 if(mode!=='mouse'||press)return;
 const id=+e.target.closest('[data-id]')?.dataset.id;
 if(!id){hideTip();return}
 if(hoverId===id)return;
 hideTip();hoverId=id;hoverTimer=setTimeout(()=>showTip(id),210);
});
document.addEventListener('pointerup',e=>{
 clearTimeout(longTouch);clearTimeout(tabTimer);tabHover=null;
 if(!press||e.button!==0)return;
 const {id,drag,shift,touch}=press;press=null;
 if(drag){
   const pt=identify(e.clientX,e.clientY);
   if(pt)drop(pt);else if(touch)preview(null);else cancel();
 }else if((shift||multi||selected.size)&&!equipped(id)){hideTip();toggle(id)}
 else details(id,hoverId===id?compareTarget:ringTarget(id));
});
document.addEventListener('pointercancel',()=>{
 clearTimeout(longTouch);clearTimeout(tabTimer);press=null;
 if(hold)preview(null);
});
document.addEventListener('contextmenu',e=>{
 if(e.target.closest('#app'))e.preventDefault();
 if(demo||isOpen()||mode==='touch')return;
 if(hold){cancel();return}
 const id=+e.target.closest('[data-id]')?.dataset.id;
 if(id)quick(id,hoverId===id?compareTarget:ringTarget(id));
});
document.addEventListener('click',e=>{
 if(demo||handledPointer&&e.detail){handledPointer=false;return}
 if(e.target===shade){closeDialog();return}
 const b=e.target.closest('button[data-cmd]');
 if(b&&!b.disabled)command(b.dataset.cmd,b.dataset.value);
});
document.addEventListener('pointerleave',hideTip);
window.addEventListener('resize',()=>{
 hideTip();renderTabs();grid.style.setProperty('--cell',grid.clientWidth/W+'px');
});
function padButtons(){
 return all('#dialog button:not([disabled])').filter(el=>!el.classList.contains('dismiss'));
}
function padMark(){
 $('.padFocus')?.classList.remove('padFocus');
 if(mode!=='pad'||!isOpen())return;
 const b=padButtons()[padIndex];b?.classList.add('padFocus');b?.scrollIntoView({block:'nearest'});
}
function padMenu(){
 const opts=[['stats','능력치','def'],['filter','필터','filter'],['settings','설정','settings'],['help','조작법','help']];
 if(!hold)opts.unshift(['sort','자동 정렬','sort']);
 if(!hold&&bin.length)opts.push(['undo','버리기 취소','undo']);
 if(selected.size||hold)opts.push(['discard','버리기','trash']);
 infoSheet('패드 메뉴',`<div class="actionRow">${opts.map(([cmd,label,glyph])=>button('shortcut',label,glyph,'btn',cmd)).join('')}</div>
 <p>방향키로 이동하고 A(Enter)로 선택해요. B(Esc)를 누르면 닫혀요.</p>`,'padMenu');
}
function menuStep(dx,dy){
 const list=padButtons();
 if(!list.length){dialog.scrollBy(0,(dy||dx)*80);return}
 const centers=list.map(el=>{const b=el.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}});
 const origin=centers[padIndex];
 let closest=Infinity;
 centers.forEach(({x,y},i)=>{
   const forward=dx*(x-origin.x)+dy*(y-origin.y);
   const across=Math.abs(dy*(x-origin.x)+dx*(y-origin.y));
   const score=forward+across*1.6;
   if(forward>2&&score<closest){closest=score;padIndex=i}
 });
 padMark();
}
function step(dx,dy){
 holdStop();hideTip();
 if(isOpen())return menuStep(dx,dy);
 if(focus.slot){
   const i=slotKeys.indexOf(focus.slot),row=i%6,col=Math.floor(i/6);
   if(dx===1&&col===1&&!mobile()){
     const y=$('[data-slot="'+focus.slot+'"]').getBoundingClientRect(),g=grid.getBoundingClientRect();
     focus={x:0,y:Math.max(0,Math.min(H-1,Math.floor((y.top+y.height/2-g.top)*H/g.height)))};
   }else focus={slot:slotKeys[Math.max(0,Math.min(1,col+dx))*6+Math.max(0,Math.min(5,row+dy))]};
 }else{
   const p=!hold&&slotAt(),a=p?rect(p):{...focus,w:1,h:1};
   let x=dx>0?a.x+a.w:dx<0?a.x-1:focus.x;
   let y=dy>0?a.y+a.h:dy<0?a.y-1:focus.y;
   if(x<0&&!mobile()){
     const g=grid.getBoundingClientRect(),v=g.top+(focus.y+.5)*g.height/H;
     const distance=k=>{const b=$('[data-slot="'+k+'"]').getBoundingClientRect();return Math.abs(b.top+b.height/2-v)};
     focus={slot:slotKeys.slice(6).sort((a,b)=>distance(a)-distance(b))[0]};
   }else if(x>=0&&x<W&&y>=0&&y<H)focus={x,y};
 }
 renderFocus();focusTip();$('.focusFrame')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function holdStart(){
 const id=slotAt()?.id;
 if(!id||holdTimer||hold||isOpen())return;
 const ids=selected.has(id)?[...selected]:[id];hideTip();
 const el=$('#toast');clearTimeout(toastTimer);el.hidden=false;el.className='progress';
 el.textContent=ids.length+'개 분해 중 · 놓으면 취소';
 holdTimer=setTimeout(()=>{holdStop();removeItems(ids,true)},1050);
}
function holdStop(){
 if(!holdTimer)return;
 clearTimeout(holdTimer);holdTimer=null;$('#toast').className='';$('#toast').hidden=true;
}
function padAction(k){
 setMode('pad');
 if(k!=='x')holdStop();
 if(k==='b'){cancel();return}
 if(k==='menu'){if(isOpen())closeDialog();else padMenu();return}
 if(k==='h'){if(isOpen())closeDialog();else help();return}
 if(k==='left')return step(-1,0);
 if(k==='right')return step(1,0);
 if(k==='up')return step(0,-1);
 if(k==='down')return step(0,1);
 if(isOpen()){
   if(k==='a'){const b=padButtons()[padIndex];if(b)command(b.dataset.cmd,b.dataset.value);else closeDialog()}
   if((k==='lb'||k==='rb')&&modal?.type==='details'&&data[modal.id].type==='ring')details(modal.id,k==='lb'?'ring1':'ring2');
   return;
 }
 const id=slotAt()?.id;
 if(k==='lb'||k==='rb'){
   const d=k==='lb'?-1:1;
   if(mobile()&&(box===0&&d<0||box===4&&d>0)&&!showHero)switchBox(box,true);
   else switchBox(showHero&&mobile()?(d>0?0:4):box+d);
 }else if(k==='a'){
   if(hold)drop(focus);else if(id)take(id,focus);
 }else if(k==='x')holdStart();
 else if(k==='y'){if(hold)rotate();else if(id)details(id)}
 else if(k==='lt'&&id&&!hold&&!focus.slot){hideTip();toggle(id)}
 else if(k==='rt')sortBox();
}
const keyMap={arrowleft:'left',arrowright:'right',arrowup:'up',arrowdown:'down',a:'left',d:'right',w:'up',s:'down',enter:'a',' ':'a',escape:'b',b:'b',x:'x',y:'y',q:'lb',e:'rb',c:'lt',f:'rt',h:'h',m:'menu'};
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(demo){stopDemo();return}
 if(e.target===$('#search')){if(k==='escape')e.target.blur();return}
 if(e.metaKey||e.ctrlKey){if(k==='z'&&!isOpen()){e.preventDefault();undo()}return}
 if(k==='p'&&!e.repeat){e.preventDefault();command('pad');return}
 if(k==='r'&&hold&&!e.repeat&&!isOpen()){e.preventDefault();rotate();return}
 if((k==='1'||k==='2')&&!hold){
   const id=modal?.id||hoverId;
   if(id&&data[id].type==='ring'&&!equipped(id)){
     if(isOpen())details(id,'ring'+k);else showTip(id,'ring'+k);
   }
   return;
 }
 if(mode==='pad'||k.startsWith('arrow')){
   if(keyMap[k]){
     e.preventDefault();
     if(!e.repeat||['left','right','up','down'].includes(keyMap[k]))padAction(keyMap[k]);
   }
   return;
 }
 if(k==='escape'){press=null;cancel()}
 if(isOpen())return;
 if(k==='q'||k==='e')switchBox(box+(k==='q'?-1:1));
 if(k==='delete'&&selected.size)removeItems([...selected]);
 if(k==='/'&&!hold){e.preventDefault();$('#search').focus()}
});
window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='x')holdStop()});
window.addEventListener('blur',()=>{holdStop();clearTimeout(longTouch);press=null;hideTip()});
const padKeys=['a','b','x','y','lb','rb','lt','rt','h','menu',null,null,'up','down','left','right'];
let heldKeys=new Set(),repeating=0;
function pollPad(t){
 const p=navigator.getGamepads?.().find(g=>g&&g.connected);
 if(p&&!demo){
   const keys=new Set(padKeys.filter((k,i)=>k&&p.buttons[i]?.pressed));
   if(Math.abs(p.axes[0])>.55)keys.add(p.axes[0]>0?'right':'left');
   if(Math.abs(p.axes[1])>.55)keys.add(p.axes[1]>0?'down':'up');
   for(const k of keys){
     const fresh=!heldKeys.has(k);
     if(fresh||t>=repeating&&['up','down','left','right'].includes(k)){
       padAction(k);repeating=t+(fresh?320:130);
     }
   }
   if(heldKeys.has('x')&&!keys.has('x'))holdStop();
   heldKeys=keys;
 }else if(heldKeys.size){heldKeys.clear();holdStop()}
 requestAnimationFrame(pollPad);
}
requestAnimationFrame(pollPad);
// 데모도 사용자 조작과 같은 이동, 정렬, 포커스 함수를 호출한다.
let demoClock;
const originalBag=boxes[0].map(p=>({...p}));
function stopDemo(){
 clearTimeout(demoClock);demo=false;document.body.classList.remove('demoplay');
 $('#cursor').hidden=$('#showcase').hidden=$('#toast').hidden=true;
 boxes[0]=originalBag.map(p=>({...p}));clearHold();hideTip();closeDialog();
 focus={x:0,y:0};mode=matchMedia('(pointer:coarse)').matches?'touch':'mouse';render();
}
function runDemo(){
 const cursor=$('#cursor'),banner=$('#showcase');
 demo=true;document.body.classList.add('demoplay');mode='mouse';render();
 banner.hidden=cursor.hidden=false;
 cursor.innerHTML='<svg viewBox="0 0 30 36"><path fill="#081621" stroke="#dffff6" stroke-width="2" d="M2 2L27 20 16 21 22 31 16 34 10 23 2 31Z"/></svg>';
 const label=(i,name)=>banner.innerHTML='<b>DEMO · 0'+i+' / 06</b>'+name+'<small>누르면 종료</small>';
 const go=(x,y)=>{
   const b=grid.getBoundingClientRect();
   const u=b.left+(x+.5)*b.width/W,v=b.top+(y+.5)*b.height/H;
   cursor.style.transform=`translate(${u}px,${v}px)`;
   if(hold)moveGhost(u,v);
 };
 const knife=atCell(current(),6,3).id,blade=atCell(current(),0,0).id;
 const steps=[
  [10,()=>{label(1,'아이템 집기');go(6,3)}],
  [830,()=>{take(knife,{x:6,y:3});go(6,3);preview({x:6,y:3})}],
  [680,()=>go(8,6)],
  [920,()=>{label(2,'R · 회전');rotate()}],
  [1360,()=>{label(3,'겹쳐서 교환');go(3,3)}],
  [970,()=>drop({x:3,y:3})],
  [1130,()=>{label(4,'양손 무기 비교');go(0,1)}],
  [730,()=>{if(mobile())details(blade);else showTip(blade)}],
  [3400,()=>{
    closeDialog();hideTip();label(5,'자동 정렬');
    const b=$('[data-cmd=sort]').getBoundingClientRect();
    cursor.style.transform=`translate(${b.x+b.width*.52}px,${b.y+b.height*.6}px)`;
  }],
  [730,sortBox],
  [1650,()=>{label(6,'게임패드 이동');cursor.hidden=true;focus={x:0,y:0};setMode('pad');hideTip()}],
  ...['right','right','down','right','down','left'].map(k=>[510,()=>{padAction(k);hideTip()}]),
  [1050,()=>{stopDemo();runDemo()}]
 ];
 const next=()=>{
   if(!demo||!steps.length)return;
   const [wait,act]=steps.shift();
   demoClock=setTimeout(()=>{act();next()},wait);
 };
 next();
}
render();
if(matchMedia('(pointer:coarse)').matches)setMode('touch');
if(new URLSearchParams(location.search).get('demo')==='1')runDemo();
