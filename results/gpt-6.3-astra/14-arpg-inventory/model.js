const W=12,H=8;
const kinds={
 great:['대검',2,4,'main','참수검 파도칼 대검'],sword:['한손검',1,3,'main','장검 세이버 도신'],
 axe:['전투 도끼',2,3,'main','쌍날도끼 파쇄도끼 전투도끼'],knife:['단검',1,2,'main','비수 갈고리칼 엄니'],
 wand:['지팡이',1,4,'main','지팡이 산호봉 홀'],bow:['장궁',2,3,'main','사냥활 장궁 각궁'],
 mace:['철퇴',2,3,'main','전쟁망치 분쇄추 철퇴'],spear:['창',1,4,'main','작살 삼지창 장창'],
 helm:['투구',2,2,'helm','면갑 투구 머리장식'],shoulder:['어깨',2,2,'shoulder','어깨갑 견장 어깨보호대'],
 armor:['갑옷',2,3,'armor','판금갑 흉갑 갑주'],gloves:['장갑',2,2,'gloves','손아귀 건틀릿 장갑'],
 legs:['다리',2,3,'legs','경갑 각반 다리갑옷'],boots:['장화',2,2,'boots','군화 장화 발걸음'],
 belt:['허리띠',2,1,'belt','요대 허리띠 띠'],shield:['방패',2,2,'off','원형방패 방벽 수호패'],
 neck:['목걸이',1,1,'neck','목걸이 펜던트 징표'],ring:['반지',1,1,'ring','가락지 인장 반지'],gem:['보석',1,1,'gem','']
};
const slots={helm:'머리',shoulder:'어깨',armor:'몸통',gloves:'손',boots:'발',main:'주 무기',neck:'목걸이',ring1:'왼쪽 반지',ring2:'오른쪽 반지',belt:'허리',legs:'다리',off:'보조 장비'};
const slotKeys=Object.keys(slots);
const ranks=['일반','고급','희귀','영웅','전설'];
const statNames={atk:'무기 피해',power:'공격력',crit:'치명타 확률',def:'방어력',hp:'생명력',fire:'화염 저항',ice:'냉기 저항',shock:'번개 저항'};
const isPercent=s=>!['atk','def','hp','dps'].includes(s);
const sets={
 '월식':[[2,{power:12,ice:18}],[4,{crit:12,def:235}]],
 '해일':[[2,{hp:380,fire:16}],[3,{power:15}]],
 '등대지기':[[2,{def:270}],[4,{power:17,shock:22}]]
};
const two=it=>['great','bow','spear','wand','mace'].includes(it?.type);
const category=it=>it.slot==='main'?'무기':it.slot==='gem'?'보석':['ring','neck'].includes(it.slot)?'장신구':'방어구';
const itemType=it=>it.type==='sword'?'한손검':[it.slot==='main'?(two(it)?'양손':'한손'):'',kinds[it.type][0]].filter(Boolean).join(' ');
const data={},boxes=Array.from({length:5},()=>[]),gear={};
let nextId=0;
const rng=randomStream(44021),pick=list=>list[Math.floor(rng()*list.length)],int=(a,b)=>a+Math.floor(rng()*(b-a+1));
function forge(type,rank=int(0,4),tint=pick([0,1,2,3,4,5,6,7]),custom={}){
 const [,w,h,slot,words]=kinds[type];
 const sockets=rank>=2&&['main','armor','helm','off','legs','boots'].includes(slot)?Array(rank===4?2:1).fill(null):[];
 const set=type!=='gem'&&rng()<.20?pick(Object.keys(sets)):'';
 const stats={};
 if(slot==='main')stats.atk=(two({type})?426:335)+int(4,90)+rank*34;
 else if(['ring','neck'].includes(slot)) stats.power=int(3,7)+rank;
 else stats.def=int(58,112)+rank*24;
 for(let j=0;j<1+Math.floor(rank/2);j++){
   const key=pick(Object.keys(statNames).filter(s=>!(s in stats)&&s!=='atk'));
   stats[key]=key==='hp'?int(100,270):key==='def'?int(50,130):['crit','power'].includes(key)?int(3,10):int(13,32);
 }
 const adj=pick('달그늘의 침몰한 산호초의 울부짖는 별무리의 인어의 포말의 유리바다의 새벽녘의 무풍대의 고래뼈 얼어붙은 해무의 고요한 검푸른 폭풍눈의'.split(' '));
 const name=(set?set+'의':adj)+' '+pick(words.split(' '));
 const it={id:++nextId,type,slot,w,h,rank,tint,name,set,stats,sockets,...custom};
 if(type==='gem'){
   const [label,stat]=[['진주','def'],['황수정','shock'],['아쿠아마린','ice'],['루비','fire'],['자수정','power'],['사파이어','crit'],['에메랄드','hp'],['호박','atk']][tint];
   it.name=['거친','정제한','빛나는','눈부신','완전한'][rank]+' '+label;
   it.stats={[stat]:[30,6,6,6,2,1,60,12][tint]*(rank+1)};
 }
 data[it.id]=it;
 return it.id;
}
const firstGear=[
 ['helm',3,0,'은빛 조가비',{def:162,ice:24},'월식'],['shoulder',2,5,'북풍의 견갑',{def:173,hp:170}],
 ['armor',4,2,'해일의 심장',{def:340,hp:410},'해일'],['gloves',2,7,'갑판장의 손아귀',{def:129,crit:8}],
 ['boots',3,0,'물거품 걸음',{def:152,shock:22}],['sword',4,2,'푸른 달의 맹세',{atk:521,power:12,crit:6}],
 ['neck',3,4,'별잡이의 눈물',{power:7,ice:16}],['ring',3,2,'월식의 징표',{fire:27,crit:8},'월식'],
 ['ring',2,3,'해류의 인장',{power:9,shock:16}],['belt',2,7,'길잡이의 띠',{def:98,hp:275}],
 ['legs',2,5,'바닷바람 각반',{def:154,shock:18}],['shield',3,1,'해일의 방벽',{def:291,fire:19},'해일']
];
slotKeys.forEach((key,i)=>{
 const [t,rank,tint,name,stats,set='']=firstGear[i];
 gear[key]=forge(t,rank,tint,{name,stats,set});
});
data[gear.armor].sockets[0]=forge('gem',2,6);
data[gear.main].sockets[0]=forge('gem',2,5);
function seedBag(x,y,type,rank,tint,name,stats,set=''){
 const id=forge(type,rank,tint,{...name&&{name},...stats&&{stats},set});
 boxes[0].push({id,x,y,r:false});
}
seedBag(0,0,'great',4,3,'붉은 밀물',{atk:578,crit:10,power:10});
seedBag(2,0,'armor',3,4,'심연의 갑주',{def:410,hp:280,fire:22});
seedBag(4,0,'ring',4,2,'해룡의 눈',{fire:28,crit:12,power:7});
seedBag(5,0,'gem',2,3);
seedBag(6,0,'axe',2,0,'서리 가르개',{atk:563,ice:18,crit:6});
seedBag(8,0,'helm',3,1,'등대지기의 왕관',{def:225,fire:15,hp:120},'등대지기');
seedBag(10,0,'wand',3,4,'안개를 부르는 자',{atk:699,shock:20,power:18});
seedBag(11,0,'gem',2,5);
seedBag(11,1,'gem',1,6);
seedBag(4,1,'shield',2,5,'잔물결 방패',{def:353,fire:24});
seedBag(8,2,'boots',1,7,'해적의 장화',{def:103,hp:240});
seedBag(2,3,'belt',2,7,'등대지기의 띠',{def:160,fire:19},'등대지기');
seedBag(4,3,'bow',4,1,'노을 추적자',{atk:746,crit:20,power:6});
seedBag(6,3,'knife',1,6,'비늘 비수',{atk:426,crit:12});
seedBag(7,3,'neck',3,3,'태양 산호',{power:13,fire:24,shock:13});
seedBag(0,4,'gloves',1,7,'선원의 장갑',{def:140,fire:17});
seedBag(2,4,'sword',2,5,'서리의 파편',{atk:558,crit:9});
seedBag(3,4,'gem',2,2);
seedBag(3,5,'gem',3,4);
seedBag(7,4,'shoulder',3,2,'월식의 깃',{def:181,fire:14,hp:232},'월식');
seedBag(9,4,'ring',2,3,'잿불 가락지',{fire:32,def:122});
seedBag(10,4,'ring',1,6,'파도의 인장',{power:10,hp:200});
seedBag(6,5,'gem',1,1);
seedBag(0,6,'neck',2,5,'하늘 조각',{power:7,crit:10});
seedBag(1,6,'gem',1,3);
data[boxes[0][0].id].sockets[0]=forge('gem',2,4);
function size(p){const {w,h}=data[p.id];return p.r?[h,w]:[w,h]}
function rect(p){const [w,h]=size(p);return {...p,w,h}}
const hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const within=a=>a.x>=0&&a.y>=0&&a.x+a.w<=W&&a.y+a.h<=H;
function fits(list,p){const a=rect(p);return within(a)&&!list.some(other=>hit(a,rect(other)))}
function atCell(list,x,y){return list.find(p=>hit(rect(p),{x,y,w:1,h:1}))}
function put(list,id,r=false,near){
 const cells=Array.from({length:W*H},(_,i)=>({x:i%W,y:Math.floor(i/W)}));
 if(near){
   const dist=p=>Math.abs(p.x-near.x)+Math.abs(p.y-near.y);
   cells.sort((a,b)=>dist(a)-dist(b));
 }
 for(const {x,y} of cells)for(const turn of [r,!r]){
   const p={id,x,y,r:turn};
   if(fits(list,p)){list.push(p);return true}
 }
 return false;
}
// 여러 탐색 순서와 회전을 시도해 마지막 점유 칸과 빈틈을 줄인다.
function compact(entries){
 const base=entries.map(p=>rect({...p,r:false})),sh=randomStream(261);
 let best,score=Infinity;
 const area=p=>p.w*p.h;
 for(let pass=0;pass<36;pass++){
   const order=base.map(p=>({...p,key:[area(p)*10+p.h,p.h*10+p.w,p.w*10+p.h,area(p)+sh()*5,sh()*10][Math.min(4,pass%6)]})).sort((a,b)=>b.key-a.key||data[b.id].rank-data[a.id].rank);
   const placed=[],filled=new Uint8Array(W*H);
   let cost=0,last=0;
   for(const part of order){
     let choice,least=Infinity;
     for(const r of [false,true]){
       if(r&&part.w===part.h)continue;
       const [w,h]=r?[part.h,part.w]:[part.w,part.h];
       for(let y=0;y<=H-h;y++){
         for(let x=0;x<=W-w;x++){
           const priority=(y+(pass%3===2?h-1:0))*W+x+(r?(pass%2?2:12):0);
           if(priority>=least)break;
           let empty=true;
           for(let v=y;v<y+h&&empty;v++)for(let u=x;u<x+w;u++)if(filled[v*W+u]){empty=false;break}
           if(empty){least=priority;choice={x,y,r,id:part.id,w,h}}
         }
       }
     }
     if(!choice)break;
     const {x,y,w,h,id,r}=choice;
     placed.push({id,x,y,r});
     cost+=r?1:0;
     for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
       const n=j*W+i;filled[n]=1;last=Math.max(last,n);cost+=n*.001;
     }
   }
   cost+=last*100;
   if(placed.length===base.length&&cost<score){best=placed;score=cost}
 }
 return best;
}
for(let b=1;b<5;b++){
 const types=Object.keys(kinds);
 for(let i=0;i<31;i++){
   const t=i<11?types[(b*6+i)%18]:pick(['ring','gem','gem','neck','belt','sword','knife','ring']);
   const id=forge(t);
   if(!put(boxes[b],id))put(boxes[b],forge('gem'));
 }
}
function addStats(dest,src){for(const key in src)dest[key]=(dest[key]||0)+src[key]}
function total(loadout){
 const s={atk:170,power:0,crit:5,def:350,hp:2480,fire:18,ice:12,shock:12},counts={};
 for(const id of Object.values(loadout)){
   if(!id)continue;
   const it=data[id];addStats(s,it.stats);
   it.sockets.forEach(g=>{if(g)addStats(s,data[g].stats)});
   if(it.set)counts[it.set]=(counts[it.set]||0)+1;
 }
 for(const name in counts)for(const [n,bonus] of sets[name])if(counts[name]>=n)addStats(s,bonus);
 s.dps=Math.round(s.atk*(1+s.power/100)*(1+Math.min(100,s.crit)/100)*1.65);
 return {...s,counts};
}
// 비교, 미리보기, 실제 적용에 동일한 장착 후보를 사용한다.
function equipPlan(id,target,current=gear){
 const it=data[id],slot=it.slot==='ring'?(target||'ring1'):it.slot;
 if(it.slot==='gem'||target&&target!==slot||it.slot==='ring'&&!['ring1','ring2'].includes(slot))return;
 const next={...current},removed=[];
 function clear(k){if(next[k])removed.push(next[k]);delete next[k]}
 clear(slot);
 if(two(it))clear('off');
 if(slot==='off'&&two(data[next.main]))clear('main');
 next[slot]=id;
 return {next,removed,slot};
}
function loadoutFor(id,target,pair){
 const first=equipPlan(id,target);
 if(!pair||!first)return first;
 const second=equipPlan(pair,undefined,first.next);
 if(!second||second.removed.includes(id))return;
 return {...first,next:second.next,removed:first.removed.concat(second.removed)};
}
function storeItems(list,ids,near){
 const result=list.slice();
 if(ids.every(id=>put(result,id,false,near)))return result;
 return compact([...list,...ids.map(id=>({id}))]);
}
function matches(it,query,filter){
 if(filter.kind&&category(it)!==filter.kind||filter.rank!==''&&it.rank!==Number(filter.rank)||filter.socket&&!it.sockets.includes(null))return false;
 const effective={...it.stats};
 it.sockets.forEach(id=>{if(id)addStats(effective,data[id].stats)});
 let q=query.toLowerCase().replace(/[\s,%]/g,'').replace(/불저항|화저/g,'화염저항').replace(/빙저|냉저/g,'냉기저항').replace(/번저/g,'번개저항').replace(/치확/g,'치명타확률').replace(/체력/g,'생명력');
 if(!q)return true;
 const test=(v,op,n)=>op==='이하'||op==='<='?v<=n:op==='미만'||op==='<'?v<n:op==='초과'||op==='>'?v>n:op==='='?v===n:v>=n;
 let ok=true;
 for(const [key,label] of [...Object.entries(statNames),['sockets','소켓'],['rank','등급']]){
   const term=label.replaceAll(' ','');
   const pattern=new RegExp(term+'(?:이|가)?(>=|<=|>|<|=)?(\\d+)(이상|이하|초과|미만)?(?:인|인것)?');
   q=q.replace(pattern,(_,a,n,b)=>{
     const v=key==='sockets'?it.sockets.length:key==='rank'?it.rank+1:effective[key];
     if(v===undefined||!test(v,b||a,+n))ok=false;
     return '';
   });
 }
 const terms=[it.name,itemType(it),ranks[it.rank],category(it),it.set,it.set?'세트':'',it.sockets.length?'소켓':'',it.sockets.includes(null)?'빈소켓':'',...Object.keys(effective).map(k=>statNames[k])].filter(Boolean).map(s=>s.replaceAll(' ',''));
 if(!ok)return false;
 if(!q||terms.some(term=>term.includes(q)))return true;
 for(const term of terms.sort((a,b)=>b.length-a.length))q=q.replace(term,'');
 return !q||terms.some(term=>term.includes(q));
}
