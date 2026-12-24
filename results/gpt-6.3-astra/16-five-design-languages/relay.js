const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const root=document.documentElement, main=$('main'), dialog=$('dialog'), query=$('#query');
const icons={
 library:'M4 4v16M9 4v16M14 5l5 14M3 7h2M8 16h2M14 8l2-1', downloads:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 friends:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 20v-1q0-5 8-5t8 5v1M17 5q6 3 0 6m2 4q3 1 3 5',
 patch:'M5 2h10l5 5v15H5ZM14 2v6h6M9 12h7m-7 5h5', grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 list:'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11', search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5', down:'M6 9l6 6 6-6',sort:'M7 20V4L3 8m4-4 4 4m6-4v16l-4-4m4 4 4-4',
 star:'M12 2l3.1 6.5 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1Z',
 filter:'M3 6h4m5 0h9M7 4h5v4H7zM3 17h10m5 0h3m-8-2h5v4h-5z',
 screen:'M3 4h18v13H3ZM8 21h8m-4-4v4',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v6l4 2',
 up:'M5 12l7-7 7 7m-7-7v15',back:'M11 5l-7 7 7 7m-7-7h16',next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7', close:'M5 5l14 14M19 5 5 19',
 play:'M6 3l15 9-15 9z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',check:'M4 13l5 5L20 6',
 retry:'M3 12a9 9 0 1 1 3 7M3 4v8h8',alert:'M12 2L1 21h22ZM12 9v5m0 3v.5',
 chat:'M4 4h16v13h-9l-6 4v-4H3V4zM7 9h10M7 13h6', drive:'M3 12l3-8h12l3 8v7H3zM3 12h18M6 15.5h2m3 0h1',
 game:'M8 5h8q4 0 5 6l1 6q0 5-6-1H8q-6 6-6 1l1-6q1-6 5-6M6 11h4M8 9v4m7-1h.3m2-2h.3',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16 7l-3 7-6 3 3-7z',
 bolt:'M14 2L4 14h7l-1 8L20 9h-7Z',race:'M3 21V4q5-3 9 0t9 0v11q-5 3-9 0t-9 0M9 4v9m7-7v10M4 9l16 2',
 sword:'M5 19L20 4l-1 5L9 19m-5-6 7 7m-8 1 4-4M4 4l1 5 4 4m6 3 5 5m-1-8-7 7',
 crown:'M3 6l5 5 4-8 4 8 5-5-2 12H5zM6 21h12',box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10',
 puzzle:'M3 4h6a3 3 0 1 1 6 0h5v6a3 3 0 1 0 0 6v5H3v-6a3 3 0 0 0 0-6z',ball:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM5 5l14 14M19 5 5 19M2 12Q11 11 12 2m0 20q1-9 10-10'
};
const icon=(name,solid=false)=>`<svg class="icon" viewBox="0 0 24 24" fill="${solid?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
$$('[data-icon]').forEach(n=>n.outerHTML=icon(n.dataset.icon));
const pad=n=>String(n).padStart(2,'0');
const avatar=(n=0)=>{
 const col=['#ff9336','#67c3eb','#ffde66','#fb805e','#6dddb8','#fa9aa1','#82bbf3'][n%7];
 const shapes=['M3 16V5l4 3h6l4-3v11H3Z','M2 15V8h3V5h10v3h3v7H2Z','M4 16V3h3v5h6V3h3v13Z'];
 return `<svg class="avatar" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true"><rect width="20" height="20" fill="${col}"/><path d="${shapes[n%3]}" fill="#141920"/><path fill="#fff9db" d="M5 9h4v4H5zm6 0h4v4h-4z"/><path d="M7 10h2v3H7zm6 0h2v3h-2z" fill="#101924"/><path stroke="${col}" d="M9 14h2"/></svg>`
};
const sections={library:'라이브러리',downloads:'다운로드',friends:'친구',patch:'패치 노트'};
const themes=['Instrument','Daily Press','Pop Club','Cinema','Swiss Index'];
const themeKR=['산업용 계측기','신문 조판','스티커 콘솔','영화관','스위스 타이포그래피'];
const headings=['LIBRARY','Game Library','My Games!','Library','INDEX'];
const theme=()=>Number(root.dataset.theme);
let page='library', filter='all', genre=-1, active=0, empty=false, layout=null, lastCard=null;
let list=games, libraryScroll=0, running=null, chatId=0, demo, demoIndex=0, speed=24.8;
const messages=friends.map(()=>[]);
let queue=[{id:1,progress:64.2,state:'active'},{id:4,progress:38,state:'paused'},{id:7,progress:12,state:'error'}];
const job=id=>queue.find(row=>row.id===id);
const labels={active:'다운로드 중',paused:'일시 정지',error:'오류',done:'설치 완료'};
const status=game=>running===game.id?'실행 중':game.installed?'설치됨':labels[job(game.id)?.state]||'미설치';
const light=game=>running===game.id?'running':game.installed?'installed':job(game.id)?.state||'off';
const actions=(name,label,iconName,extra='',id='')=>`<button class="action ${extra}" data-act="${name}" data-id="${id}">${iconName?icon(iconName,['play','pause'].includes(iconName)):''}${label}</button>`;
const emptyBlock=(i,title,copy,action)=>`<div class="empty">${icon(i)}<h2>${title}</h2><p>${copy}</p>${action}</div>`;
$('time').textContent=new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric'}).format(new Date());
$('#genre').innerHTML=['전체 장르',...genres].map((n,i)=>`<option value="${i-1}">${n}</option>`).join('');
$('nav').innerHTML=Object.entries(sections).map(([key,label])=>`<button data-page="${key}">${icon(key)}<span>${label}</span>${key==='downloads'?'<b id="badge"></b>':''}</button>`).join('');
function profile(){
 $('#user').innerHTML=avatar(empty?1:0)+'<em></em>';
 $('#badge').textContent=empty?'0':queue.filter(t=>t.state!=='done').length;
}
function filters(){
 const source=empty?[]:games;
 const group=[['all','모든 게임','grid',source.length],['installed','설치됨','screen',source.filter(g=>g.installed).length],['fav','즐겨찾기','star',source.filter(g=>g.fav).length]];
 const chosen=source.filter(g=>filter==='all'||g[filter]);
 $('.group').innerHTML=group.map(([key,name,i,n])=>`<button data-filter="${key}" aria-pressed="${key===filter}">${icon(i)}${name}<b>${n}</b></button>`).join('');
 $('.genres').innerHTML=genres.map((name,i)=>`<button data-genre="${i}" aria-pressed="${genre===i}">${icon(['compass','bolt','race','sword','crown','box','puzzle','ball'][i])}${name}<b>${chosen.filter(g=>g.genre===i).length}</b></button>`).join('');
 $('#genre').value=genre;
 const used=Math.round(source.reduce((n,g)=>n+(g.installed?g.size:0),0));
 $('.storage').innerHTML=`<strong>${icon('drive')} LOCAL DISK <span>C:</span></strong><div class="meter"><i style="width:${used/10}%"></i></div><span>${used} GB / 1 TB</span>`;
 const term=query.value.trim().toLowerCase();
 list=chosen.filter(g=>(genre<0||g.genre===genre)&&[g.name,g.studio,genres[g.genre]].join(' ').toLowerCase().includes(term));
 list.sort({recent:(a,b)=>a.id-b.id,title:(a,b)=>a.name.localeCompare(b.name),hours:(a,b)=>b.hours-a.hours,size:(a,b)=>b.size-a.size}[$('#sort').value]);
 if(!list.some(g=>g.id===active)&&list.length)active=list[0].id;
}
function feature(){
 const g=games[active];
 $('#feature').innerHTML=list.length?`${printArt(active,false)}
 <div class="spot"><div class="eyebrow">${icon('play',true)} ${g.id===0?'이어하기':'선택한 게임'} &nbsp; / &nbsp; ${genres[g.genre]} &nbsp; · &nbsp; ${g.hours}시간</div><h2>${g.name}</h2><p>${g.desc}</p>
 <div class="buttons">${launchButton(g)}${actions('open','상세 정보','next','',g.id)}</div></div>
 <div class="frameBtns"><button aria-label="이전 게임" data-act="prev">${icon('prev')}</button><b>${pad(list.indexOf(g)+1)} / ${pad(list.length)}</b><button aria-label="다음 게임" data-act="next">${icon('next')}</button></div>`:'';
}
function launchButton(g){
 if(empty)return actions('switch','내 계정으로 돌아가기','library','primary');
 if(g.installed)return running===g.id?actions('quit','게임 종료','close','primary',g.id):actions('play','플레이','play','primary',g.id);
 return job(g.id)?actions('queue','다운로드 보기','downloads','primary',g.id):actions('install','설치하기','downloads','primary',g.id);
}
function favButton(g,full=false){
 return `<button class="fav ${full?'action':''}" data-act="fav" data-id="${g.id}" aria-pressed="${g.fav}" aria-label="${g.name} 즐겨찾기" title="즐겨찾기">${icon('star',g.fav)}${full?'즐겨찾기':''}</button>`
}
function gameCard(g,index){
 return `<article class="game" data-game="${g.id}">
 ${printArt(g.id)}
 <div class="ginfo"><div class="kicker"><span>NO. ${pad(index+1)}</span> ${genres[g.genre]}</div>
 <h2><button class="gameOpen" data-act="open" data-id="${g.id}">${g.name}</button></h2>
 <p>${g.desc}</p>
 <div class="meta"><span class="state ${light(g)}"><em></em>${status(g)}</span><span class="hours">${icon('clock')}${g.hours}시간</span></div></div>
 <span class="number">${pad(index+1)}</span>${favButton(g)}${icon('next')}</article>`
}
function setView(){
 const view=layout||(theme()===5?'list':'grid');
 $('#shelf').className=view;
 $$('.view button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.act===view));
 $('#libheading').textContent=headings[theme()-1];
}
function renderLibrary(restore){
 filters();
 $('#digits').textContent=pad(list.length);
 $('#digits').setAttribute('aria-label',list.length+'개 게임');
 feature();
 setView();
 $('#shelf').innerHTML=empty?
 emptyBlock('game','라이브러리가 비어 있어요','게스트 계정에는 아직 게임이 없어요.',actions('switch','내 라이브러리로 돌아가기','back','primary')):
 list.length?list.map(gameCard).join(''):
 emptyBlock('search',query.value.trim()?'검색 결과가 없어요':'조건에 맞는 게임이 없어요','검색어나 필터를 바꿔 보세요.',actions('reset','검색과 필터 초기화','retry','primary'));
 if(restore)focusOn(restore);
}
function focusOn(selector){$(selector)?.focus({preventScroll:true})}
function note(g,i=0,open=false){
 const titles=['북쪽 능선의 마지막 무전','열수 분출공 탐사','역방향 야간 그랑프리','보름달의 수호자','중량급 레일건 투입','별가루 운송 계약'];
 return `<details class="note" ${open?'open':''}><summary>${printArt(g.id)}<span><small>2026.12.${pad(23-i*2)} &nbsp; / &nbsp; v${g.version}</small><strong>${g.name}</strong></span>${icon('down')}</summary>
 <div class="updates"><h3>${titles[g.id]||'업데이트 내역'}</h3><ul>${g.notes.map(n=>'<li>'+n+'</li>').join('')}</ul>${page==='patch'?actions('open','게임 상세','next','',g.id):''}</div></details>`
}
function detail(){
 const g=games[active];
 return `<button class="back" data-page="${lastCard==='patch'?'patch':'library'}">${icon('back')}${lastCard==='patch'?'패치 노트':'라이브러리'}</button>
 <div class="detail">${printArt(g.id)}<div class="info"><div class="eyebrow">${genres[g.genre]} &nbsp; / &nbsp; ${g.studio}</div>
 <h1 tabindex="-1">${g.name}</h1><p>${g.desc}</p>
 <div class="buttons">${launchButton(g)}${empty?'':favButton(g,true)}</div>
 <dl>${[['상태',status(g)],['플레이 시간',g.hours+'시간'],['용량',g.size+' GB'],['버전','v'+g.version]].map(([label,v])=>`<div><dt>${label}</dt><dd>${v}</dd></div>`).join('')}</dl>
 <h2>최근 패치 노트</h2>${note(g,Math.min(g.id,10),true)}</div></div>`
}
function row(task){
 const g=games[task.id],state=task.state;
 return `<article class="task ${state}" data-task="${g.id}">${printArt(g.id)}
 <div class="taskBody"><span class="state ${state}"><em></em>${labels[state]}</span>
 <h2>${g.name}</h2><div class="meter" role="progressbar" aria-label="${g.name} 다운로드" aria-valuemin="0" aria-valuemax="100"><i></i></div>
 <div class="stats"></div>${state==='error'?'<p>서버 연결이 끊겼어요. 다시 시도해 주세요.</p>':''}</div>
 <div class="buttons">${state==='done'?actions('open','게임 상세','next','',g.id):actions('toggle',state==='active'?'일시 정지':state==='error'?'다시 시도':'계속 받기',state==='active'?'pause':state==='error'?'retry':'play','',g.id)}
 ${actions('remove',state==='done'?'목록에서 지우기':'취소','close','sub',g.id)}</div></article>`
}
function downloadPage(){
 return !queue.length||empty?emptyBlock('downloads','다운로드 대기열이 비었어요','게임 상세에서 설치할 게임을 골라 주세요.',actions('home','라이브러리','library','primary')):
 `<div class="summary"><span>${icon('downloads')} <b id="speed"></b></span><span>받는 중 ${queue.filter(t=>t.state==='active').length} &nbsp; / &nbsp; 전체 ${queue.length}</span>
 ${queue.some(t=>['paused','active'].includes(t.state))?actions('allPause',queue.some(t=>t.state==='active')?'모두 일시 정지':'모두 계속 받기',null,'sub'):''}</div>`+queue.map(row).join('');
}
function friendList(){
 return '<div class="people">'+friends.map(([name,id,info],i)=>`<article class="person">${avatar(i+1)}<div><h2>${name}</h2><span class="state ${id===-1?'off':'installed'}"><em></em>${id>=0&&id!==null?games[id].name+' 플레이 중':info}</span></div><button data-act="chat" data-id="${i}" aria-label="${name}에게 메시지">${icon('chat')}</button></article>`).join('')+'</div>';
}
function renderOther(){
 $('#other').className='page-'+page;
 const en={downloads:'Downloads',friends:'Friends',patch:'Patch Notes'};
 $('#other').innerHTML=page==='detail'?detail():`<div class="pageTitle"><h1 tabindex="-1">${en[page]}</h1><span>${sections[page]}${page==='friends'?' · 6명 접속 중':''}</span></div>`+
 (page==='downloads'?downloadPage():page==='friends'?friendList():games.slice(0,6).map((g,i)=>note(g,i,i===0)).join(''));
}
function go(target,id,back=false){
 savedOffset=null;
 if(page==='library')libraryScroll=main.scrollTop;
 if(target==='detail'){lastCard=page;active=id}
 page=target;
 root.dataset.page=page;
 $('#library').hidden=page!=='library';
 $('#other').hidden=page==='library';
 $$('nav button').forEach(n=>n.dataset.page===(page==='detail'?'library':page)?n.setAttribute('aria-current','page'):n.removeAttribute('aria-current'));
 if(page==='library')renderLibrary();else renderOther();
 refresh();
 main.scrollTop=page==='library'?libraryScroll:0;
 if(back&&page==='library'&&$('[data-game="'+active+'"]'))focusOn('[data-game="'+active+'"] .gameOpen');
 else if(firstPage)firstPage=false;
 else focusOn('section:not([hidden]) h1');
 if(back&&page==='library')document.activeElement?.scrollIntoView({block:'nearest'});
}
function refresh(){
 const live=empty?[]:queue.filter(t=>t.state==='active');
 const t=live[0];
 const amount=t?speed.toFixed(1)+' MB/s':'0 MB/s';
 if($('#speed'))$('#speed').textContent=amount;
 if(page==='downloads'&&!empty)queue.forEach(task=>{
   const box=$('[data-task="'+task.id+'"]');
   if(!box)return;
   const g=games[task.id],v=task.progress;
   box.querySelector('.meter i').style.width=v+'%';
   box.querySelector('.meter').setAttribute('aria-valuenow',Math.floor(v));
   const sec=Math.ceil(g.size*(100-v)*10*live.length/speed);
   box.querySelector('.stats').innerHTML=`<b>${Math.floor(v)}%</b> <span>${(g.size*v/100).toFixed(1)} / ${g.size} GB</span>${task.state==='active'?`<span>${(speed/live.length).toFixed(1)} MB/s · ${Math.floor(sec/60)}분 ${sec%60}초 남음</span>`:''}`;
 });
 $('#transfer').innerHTML=icon('downloads')+(t?`<span>${games[t.id].name}</span><div class="meter"><i style="width:${t.progress}%"></i></div><b>${Math.floor(t.progress)}%</b><span class="rate">${amount}</span>`:'다운로드 대기열');
}
setInterval(()=>{
 if(empty)return;
 speed=24.8+Math.sin(Date.now()/3000)*2.6;
 const live=queue.filter(t=>t.state==='active');
 let change=false;
 for(const t of live){
   const g=games[t.id];
   t.progress+=speed/(g.size*10*live.length);
   if(t.progress>=100){
     t.progress=100;t.state='done';g.installed=true;change=true;toast(g.name+' 설치 완료');
   }
 }
 if(change){
   profile();
   const a=document.activeElement;
   const target=a?.dataset.act?'[data-act="'+a.dataset.act+'"][data-id="'+a.dataset.id+'"]':null;
   if(page==='library')renderLibrary();else if(['detail','downloads'].includes(page))renderOther();
   if(target)focusOn(target);
 }
 refresh();
},1000);
let toastTimer;
function toast(text){
 clearTimeout(toastTimer);
 $('.toast').textContent=text;
 $('.toast').classList.add('visible');
 toastTimer=setTimeout(()=>$('.toast').classList.remove('visible'),2300);
}
function modal(title,html){
 dialog.innerHTML=`<div class="dialogHead"><h2 id="modalTitle">${title}</h2><button aria-label="닫기" data-act="close">${icon('close')}</button></div>`+html;
 if(!dialog.open)dialog.showModal();
}
function themesMenu(){
 modal('테마 변경',`<div class="themes">${themes.map((n,i)=>`<button data-theme-id="${i+1}" aria-pressed="${i+1===theme()}"><span class="sample t${i+1}">R</span><span>${n}<small>${themeKR[i]}</small></span>${theme()===i+1?icon('check'):'<kbd>Alt '+(i+1)+'</kbd>'}</button>`).join('')}</div>`);
 focusOn('.themes [aria-pressed="true"]');
}
let cut, wipeTimer, savedOffset=null, firstPage=true;
function changeTheme(n){
 clearTimeout(cut);clearTimeout(wipeTimer);
 const old=savedOffset?.requested??main.scrollTop, wipe=$('#wipe');
 wipe.className='';
 if(n===theme())return;
 const change=()=>{
   root.dataset.theme=n;
   setView();
   // A denser layout may end earlier. Remember the requested offset for the return trip.
   main.scrollTop=old;
   savedOffset=main.scrollTop<old?{requested:old,actual:main.scrollTop}:null;
   if(!demo){
     const url=new URL(location.href);
     url.searchParams.set('theme',n);
     try{history.replaceState(null,'',url.href)}catch{}
   }
 };
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){change();return}
 wipe.innerHTML='<div>'+Array.from({length:8},(_,i)=>'<i style="--i:'+i+'"></i>').join('')+'</div><b>0'+n+' &nbsp; '+themes[n-1]+'</b>';
 void wipe.offsetWidth;
 wipe.className='sw'+n;
 cut=setTimeout(change,315);
 wipeTimer=setTimeout(()=>{wipe.className='';wipe.innerHTML=''},850);
}
main.addEventListener('scroll',()=>{
 if(savedOffset&&main.scrollTop!==savedOffset.actual)savedOffset=null;
},{passive:true});
function reset(){
 query.value='';genre=-1;filter='all';$('#sort').value='recent';libraryScroll=0;main.scrollTop=0;
}
let backup;
function switchProfile(){
 dialog.close();
 if(!empty){
   backup={q:query.value,genre,filter,active,sort:$('#sort').value,y:page==='library'?main.scrollTop:libraryScroll};
   reset();empty=true;
 }else{
   empty=false;query.value=backup.q;genre=backup.genre;filter=backup.filter;active=backup.active;
   $('#sort').value=backup.sort;libraryScroll=backup.y;
 }
 profile();
 page='';go('library');
}
function chat(){
 const [name,,info]=friends[chatId];
 modal(name,`<p>${info}</p><div class="messages" role="log"></div><form id="compose"><input required maxlength="150" aria-label="메시지 내용" placeholder="메시지 입력"><button class="action primary">보내기</button></form><small>이 창에서만 보이는 모의 대화예요.</small>`);
 const log=$('.messages');
 function drawChat(){
   log.replaceChildren(...messages[chatId].map(text=>{const p=document.createElement('p');p.textContent=text;return p}));
   log.scrollTop=log.scrollHeight;
 }
 drawChat();
 const input=$('#compose input');input.focus();
 $('#compose').onsubmit=e=>{
   e.preventDefault();
   if(!input.value.trim())return;
   messages[chatId].push(input.value.trim());input.value='';drawChat();input.focus();
 };
}
function refreshQueue(selector){
 renderOther();profile();refresh();
 focusOn(selector&&$(selector)?selector:'.pageTitle h1');
}
function stopDemo(){
 clearInterval(demo);demo=null;$('#stop').hidden=true;
 const u=new URL(location.href);u.searchParams.delete('demo');u.searchParams.set('theme',theme());
 try{history.replaceState(null,'',u.href)}catch{}
}
function runDemo(){
 const step=demoIndex++%15;
 if(step%3===0){reset();changeTheme(1+step/3);active=0}
 go(['library','detail','downloads'][step%3],0);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b){if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close()}return}
 const d=b.dataset, id=Number(d.id),g=games[id];
 if(d.themeId){dialog.close();changeTheme(+d.themeId);return}
 if(d.page){go(d.page,0,b.classList.contains('back'));return}
 if(d.filter||d.genre){
   if(d.filter)filter=d.filter;else genre=genre===+d.genre?-1:+d.genre;
   main.scrollTop=0;
   renderLibrary(d.filter?'[data-filter="'+d.filter+'"]':'[data-genre="'+d.genre+'"]');return
 }
 switch(d.act){
 case 'home': reset();go('library');break;
 case 'top':main.scrollTop=0;focusOn('section:not([hidden]) h1');break;
 case 'themes':themesMenu();break;
 case 'profile':
   modal('프로필',`<div class="profile">${avatar(empty?1:0)}<strong>${empty?'Guest':'Player 01'}</strong>게임 ${empty?0:48}개</div>`+actions('switch',empty?'내 계정으로 돌아가기':'빈 라이브러리 보기','library','primary'));break;
 case 'switch':switchProfile();break;
 case 'reset':reset();renderLibrary();query.focus();break;
 case 'grid':case 'list':layout=d.act;setView();break;
 case 'close':dialog.close();break;
 case 'open':go('detail',id);break;
 case 'fav':
   g.fav=!g.fav;
   const sel='[data-act="fav"][data-id="'+id+'"]';
   if(page==='library'){
     const index=list.indexOf(g);renderLibrary();
     focusOn($(sel)?sel:list.length?'[data-game="'+list[Math.min(index,list.length-1)].id+'"] .fav':'.empty button');
   }else{
     b.outerHTML=favButton(g,true);focusOn('#other '+sel);
   }
   toast((g.fav?'즐겨찾기에 추가했어요':'즐겨찾기에서 뺐어요'));break;
 case 'next':case 'prev':
   active=list[(list.indexOf(games[active])+(d.act==='next'?1:-1)+list.length)%list.length].id;
   feature();focusOn('.frameBtns [data-act="'+d.act+'"]');break;
 case 'play':
   if(running!==null){
     modal('실행 중인 게임',`<p>${games[running].name}을 종료하고 ${g.name}을 실행할까요?</p>`+actions('run','전환하기','play','primary',id));break;
   }
 case 'run':
   running=id;
   if(page==='library')renderLibrary();else renderOther();
   modal(g.name,`<div class="playing">${printArt(id,false)}<p>게임을 실행했어요. <small>모의 실행</small></p></div>`+actions('quit','게임 종료','close','primary',id));break;
 case 'quit':
   running=null;dialog.close();
   if(page==='library')renderLibrary();else renderOther();
   focusOn('section:not([hidden]) [data-act="play"]');toast('게임을 종료했어요');break;
 case 'install':queue.push({id,progress:0,state:'active'});profile();
 case 'queue':go('downloads');break;
 case 'toggle':
   job(id).state=job(id).state==='active'?'paused':'active';
   refreshQueue('[data-act="toggle"][data-id="'+id+'"]');break;
 case 'allPause':
   const target=queue.some(t=>t.state==='active')?'paused':'active';
   queue.forEach(t=>{if(['paused','active'].includes(t.state))t.state=target});refreshQueue('[data-act="allPause"]');break;
 case 'remove':
   if(job(id).state==='done'){queue=queue.filter(t=>t.id!==id);refreshQueue();break}
   modal('다운로드 취소',`<p>${g.name} 다운로드를 취소하고 받은 파일을 지울까요?</p><div class="buttons">${actions('close','유지')}${actions('confirm','다운로드 취소',null,'primary',id)}</div>`);break;
 case 'confirm':dialog.close();queue=queue.filter(t=>t.id!==id);refreshQueue();break;
 case 'chat':chatId=id;chat();break;
 case 'stop':stopDemo();break;
 }
});
query.oninput=()=>{main.scrollTop=0;renderLibrary()};
$('#sort').onchange=()=>{main.scrollTop=0;renderLibrary()};
$('#genre').onchange=e=>{genre=+e.target.value;main.scrollTop=0;renderLibrary()};
document.addEventListener('keydown',e=>{
 if(e.isComposing)return;
 if(demo){stopDemo();if(e.key==='Escape')return}
 if(e.altKey&&/^Digit[1-5]$/.test(e.code)){
   e.preventDefault();if(dialog.open&&$('.themes'))dialog.close();changeTheme(+e.code.slice(-1));return;
 }
 if(dialog.open)return;
 if(e.target.matches('.game button')&&e.key.startsWith('Arrow')){
   const cards=$$('.game'), card=e.target.closest('.game');
   const columns=getComputedStyle($('#shelf')).gridTemplateColumns.split(' ').length;
   const step={ArrowRight:1,ArrowLeft:-1,ArrowUp:-columns,ArrowDown:columns}[e.key];
   const next=cards[cards.indexOf(card)+step];
   if(next){
     e.preventDefault();
     next.querySelector(e.target.matches('.fav')?'.fav':'.gameOpen').focus({preventScroll:true});
     next.scrollIntoView({block:'nearest'});
   }
 }
 if(e.key==='Escape'){
   if(page!=='library'){go(page==='detail'&&lastCard==='patch'?'patch':'library',0,true);return}
   if(query.value){query.value='';query.oninput()}return;
 }
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&document.activeElement!==query){
   e.preventDefault();if(page!=='library')go('library');query.focus();query.select();
 }
});
printPlates();profile();go('library');
if(new URLSearchParams(location.search).get('demo')==='1'){
 $('#stop').hidden=false;demo=setInterval(runDemo,4600);runDemo();
 document.addEventListener('pointerdown',()=>{if(demo)stopDemo()},{capture:true,once:true});
}
