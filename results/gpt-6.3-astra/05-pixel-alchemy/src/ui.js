function icon(k,c='#ffda8e'){
 const cv=surface(20,20);g=cv.getContext('2d');
 const white='#fff8cc',ink='#150d24',gold='#ffa730';
 if(k==='heart'){
   sprite(1,2,['..#####....#####..','.#llrrr#..#rrrrr#.','#lwwlrrr##rrrrrrr#','#lwlrrrrrrrrrrrrr#','#llrrrrrrrrrrrrrr#','#rrrrrrrrrrrrrrrd#','#rrrrrrrrrrrrrrdd#','#rrrrrrrrrrrrrddd#','.#rrrrrrrrrrrddd#.','..#rrrrrrrrrddd#..','...#rrrrrrrddd#...','....#rrrrrddd#....','.....#rrrddd#.....','......#rddd#......','.......#dd#.......','........##........'],{'#':ink,l:'#ffa094',r:'#ff3d50',w:'#fff0c4',d:'#bf173f'});
 }else if(k==='mana'||k==='drop'){
   if(k==='mana')c='#279ffc';
   for(let j=0;j<17;j++){
     let h=j<11?Math.round(j*.63):Math.round(6*Math.sqrt(1-((j-10)/7)**2));
     box(9-h,1+j,2*h+2,1,ink);
     if(h>0&&j<16)box(10-h,1+j,h*2,1,c);
   }
   box(6,10,2,4,'#baffff');box(7,8,2,3,white);box(8,14,3,1,'#89e7ff');
 }else if(k==='coin'){
   circle(10,10,9,ink);circle(10,10,8,'#b25914');circle(10,9,7,'#ffce33');circle(10,9,5,'#ea8614');
   circle(10,10,4,'#ffbb24');box(9,6,2,7,'#fffb9e');box(5,4,5,2,'#fff1a4');dot(5,6,white);
 }else if(k==='pause'){box(5,4,3,12,c);box(12,4,3,12,c);}
 else if(k==='off'||k==='on'){
   box(2,7,4,6,c);for(let i=0;i<5;i++)box(5+i,7-i,1,6+i*2,c);
   if(k==='off'){line(13,8,17,12,c);line(13,12,17,8,c);}
   else{box(12,7,2,6,c);box(16,5,1,10,c);dot(15,4,c);dot(15,15,c);}
 }else if(k==='left'||k==='right'){
   box(5,2,10,16,'#b9aaba');box(4,4,12,12,'#b9aaba');box(5,4,10,11,'#21192c');box(6,3,8,14,'#21192c');
   box(5,9,10,1,'#b9aaba');box(9,2,2,7,'#b9aaba');box(k==='left'?5:11,4,4,5,white);
 }else if(k==='book'){
   box(2,5,16,12,'#bb633d');box(3,4,14,12,'#ffd582');box(4,3,12,11,'#6943a9');box(6,5,8,7,'#49358d');
   shine(10,8,'#ffe07a',3);box(12,14,2,5,'#f9554a');
 }else if(k==='wand'){
   for(let i=0;i<11;i++){box(2+i,16-i,3,2,'#a24521');dot(2+i,16-i,white);dot(3+i,16-i,gold);}
   circle(13,6,5,'#d3711c');circle(14,5,4,'#ffea71');circle(14,5,3,'#2a81df');circle(14,5,2,'#52f7fe');
   shine(14,5,white);shine(7,4,'#ffee6e',1);shine(16,12,white,1);
 }else if(k==='fire'){
   sprite(1,0,['..................','...........r......','..........rr......','.........ror..r...','........roor.rr...','.....r..roor.ro...','....rr.roooroor...','...rorroooyooorr..','..rooooyoyyoooor..','..rooooyywyyooyor.','.roooyyywwyyooyor.','.rooyyywwwyyoyyr..','.rooyywwwwwyyyyor.','.rooyywwwwwyyyoo..','..rooyywwwyyyoo...','..rrooyyyyyooo....','...rrooooooor.....','....rroooorr......','......rrrr........'],{r:'#db272b',o:c,y:'#ffcc24',w:'#ffffb8'});
 }else if(k==='star'){
   for(let j=-7;j<=7;j++){let h=Math.round(7*(1-Math.abs(j)/7)**3);box(10-h,9+j,2*h+1,1,c);}
   shine(10,9,white,4);box(9,8,3,3,white);shine(4,15,c,1);shine(16,3,c,1);
 }else if(k==='split'||k==='bounce'||k==='speed'){
   function arrow(x,y,dx,dy){
     line(x,y,dx,dy,c);line(x+1,y,dx+1,dy,c);line(x,y-1,dx,dy-1,white);
     if(dx===x){line(dx-3,dy+3,dx,dy,c);line(dx,dy,dx+3,dy+3,c);}
     else{let s=Math.sign(dx-x);box(dx-s*4,dy-1,4*s,2,c);box(dx,dy-1,2,6,c);}
     dot(dx,dy,white);
   }
   if(k==='split'){arrow(9,16,9,3);arrow(9,14,2,7);arrow(9,14,16,7);}
   if(k==='bounce'){arrow(9,14,16,4);line(2,7,9,14,c);line(3,7,10,14,c);box(2,16,16,2,white);}
   if(k==='speed'){arrow(4,12,13,3);arrow(7,16,16,7);}
 }else if(k==='trigger'){
   ring(10,10,7,'#ce6c22');ring(10,10,6,c);
   for(let s of [-1,1]){line(9,3,9+4*s,10,c);line(9,17,9+4*s,10,c);}
   shine(9,10,white,3);box(8,9,3,3,white);
 }else if(k==='target'){
   ring(10,10,6,c);ring(10,10,5,'#c345dd');circle(10,10,2,white);
   for(let s of [-1,1]){box(9,10+s*8,2,-s*5,c);box(10+s*8,9,-s*5,2,c);}
 }else if(k==='ice'){
   for(let i=0;i<8;i++){let a=i*Math.PI/4;line(10,10,10+8*Math.cos(a),10+8*Math.sin(a),c);}
   ring(10,10,4,c);shine(10,10,white,3);
 }else if(k==='bomb'){
   circle(9,11,7,c);circle(9,11,5,'#542643');box(6,7,3,2,white);box(11,3,4,4,c);shine(15,3,'#ffef83',2);
 }else if(k==='drill'){
   for(let i=2;i<15;i++)line(i,16-i,i+3,19-i,i%3===0?white:c);
 }else if(k==='skull'){
   circle(10,8,7,c);box(6,11,9,6,c);box(5,7,4,4,ink);box(12,7,4,4,ink);box(8,14,1,3,ink);box(12,14,1,3,ink);
 }else if(k==='leaf'){
   for(let i=0;i<13;i++)box(4+i,4+Math.abs(12-i)*.5,1,Math.round(10-i*.3),c);
   line(2,17,15,5,white);
 }else if(k==='trail'){
   for(let i=0;i<4;i++)circle(3+4*i,15-4*i,i,c);shine(15,3,white,2);
 }
 g=ctx;return cv;
}
function putIcon(node,k,c){node.replaceChildren(icon(k,c));}
document.querySelectorAll('[data-icon]').forEach(el=>putIcon(el,el.dataset.icon));
function slot(id,tag='div'){
 let d=document.createElement(tag);d.className='slot';
 if(id===null){d.classList.add('empty');d.title='빈칸';}
 else if(id===-1){d.classList.add('staff');putIcon(d,'wand');}
 else{let [name,k,c]=spells[id];d.append(icon(k,c));d.style.setProperty('--tint',c+'50');d.title=name+' · '+spells[id][7];}
 return d;
}
function deck(){
 $('#deck').replaceChildren(slot(-1),...wand.map(id=>slot(id)));
}
function hud(){
 $('#hud').hidden=!playing;
 if(playing){
   let e=hero;
   $('#zone').textContent=zones[region];$('#numeral').textContent=['I','II','III'][region];
   $('#hp').style.width=Math.max(0,e.hp/e.max*100)+'%';$('#mp').style.width=e.mana+'%';
   $('#hpNum').textContent=Math.max(0,e.hp)+' / '+e.max;$('#mpNum').textContent=Math.floor(e.mana)+' / 100';
   $('#gold').textContent=gold;
   $('#conditions').textContent=[e.wet?'젖음':'',e.oil?'기름':'',e.burn?'연소':'',e.toxic?'중독':''].filter(Boolean).join('　');
   $('#use').hidden=!near||bot;
   if(near){$('#use').style.left=(near.x-cx)/V*100+'%';$('#use').style.top=(near.y-cy-36)/T*100+'%';}
   let boss=enemies[enemies.length-1];
   $('#boss').hidden=!boss.active||boss.hp<=0;
   if(boss.active)$('#boss>div>div').style.width=clamp(100*boss.hp/boss.max,0,100)+'%';
   $('#guide').hidden=bot;$('#edit').hidden=bot;
 }
 $('#toast').hidden=frame>=until||!!panel;
 $('#toast').textContent=notice;
}
function openPanel(k,html,wide=false){
 panel=k;pointer.left=pointer.right=false;
 $('#modal').hidden=false;$('#content').className='panel'+(wide?' wide':'');$('#content').innerHTML=html;
}
function resume(){panel='';$('#modal').hidden=true;deck();canvas.focus();}
function go(q){location.href=location.pathname+(q?'?'+q+'=1':'');}
document.addEventListener('click',ev=>{
 let a=ev.target.closest('[data-go]');if(a)go(a.dataset.go);
});
function pause(){
 if(panel==='over'||mode==='verify')return;
 if(panel){resume();return;}
 if(!playing){
   if(mode==='sandbox')$('#labpause').click();
   else{
     openPanel('pause','<h1>시연 일시 정지</h1><div class="row"><button id="continue">계속하기</button><button data-go="">직접 플레이</button></div>');
     $('#continue').onclick=resume;
   }
   return;
 }
 openPanel('pause','<h1>일시 정지</h1><p>'+zones[region]+'　·　처치 '+kills+'　·　누적 금화 '+essence+'</p>'+
 '<div id="info"><b>오른쪽으로 전진해 심연의 파수꾼을 쓰러뜨리세요.</b><br>A D 이동　 W / Space 부양 · 수영　 S 잠수<br>왼쪽 클릭 주문　 오른쪽 클릭 굴착　 E 보물 상자<br>Tab 마법봉 편집　 M 소리　 Esc 일시 정지<br>물에 젖으면 불이 꺼지고, 기름이 묻으면 더 오래 타요.<br>탐험을 마치면 누적 금화 15개마다 최대 체력이 4 늘어요. (최대 +40)</div>'+
 '<div class="row"><button id="continue" class="primary">계속하기</button><button data-go="">새 탐험</button><button data-go="sandbox">실험실</button><button data-go="demo">시연</button><button data-go="verify">검사</button></div>');
 $('#continue').onclick=resume;
}
function endScreen(win){
 tone(win?360:180,win?1320:35,.7,.055);
 openPanel('over','<h1>'+(win?'심연의 파수꾼 격파':'탐험 종료')+'</h1><p>'+zones[region]+'　·　처치 '+kills+'　·　획득 금화 '+gold+'</p>'+
 '<h3>누적 금화 '+essence+'　·　다음 탐험 최대 체력 '+(100+Math.min(10,Math.floor(essence/15))*4)+'</h3>'+
 '<div class="row"><button class="primary" data-go="">다시 탐험</button><button data-go="sandbox">실험실</button></div>');
}
let selected=0,backup;
function editor(){
 if(bot||!playing||panel==='over')return;
 if(panel==='edit'){resume();return;}
 backup=wand.slice();selected=0;
 openPanel('edit','<h2>마법봉 조립</h2><button class="close" id="exit">×</button>'+
 '<p>바꿀 칸을 고른 다음 주문을 눌러요. 왼쪽부터 읽고, ‘명중 시’ 뒤에 놓은 주문은 충돌 지점에서 발동해요.</p>'+
 '<div id="rack"></div><h3 id="cost"></h3><div class="row"><button id="prev">← 이동</button><button id="remove">빼기</button><button id="next">이동 →</button></div>'+
 '<div id="library"></div><div id="spellTip"></div>'+
 '<div class="row"><button id="undo">되돌리기</button><button id="done" class="primary">적용하고 계속　Tab</button></div>',true);
 const tip=id=>$('#spellTip').textContent=id===null?'빈칸':spells[id][0]+' · 마나 '+spells[id][3]+'　'+spells[id][7];
 function refresh(){
   $('#rack').replaceChildren(...wand.map((id,i)=>{
     let el=slot(id,'button');
     el.classList.toggle('selected',selected===i);el.onclick=()=>{selected=i;refresh();};
     el.onmouseenter=()=>tip(id);el.onmouseleave=()=>tip(wand[selected]);
     el.oncontextmenu=ev=>{ev.preventDefault();selected=i;wand[i]=null;refresh();};return el;
   }));
   $('#cost').textContent='한 번에 마나 '+manaCost()+' / 100　·　'+wand.filter(id=>id!==null).map(id=>spells[id][0]).join(' → ');
   $('#prev').disabled=selected===0;$('#next').disabled=selected===5;tip(wand[selected]);deck();
 }
 spells.forEach(([name,k,c],id)=>{
   let b=document.createElement('button');b.append(icon(k,c),name);b.onmouseenter=()=>tip(id);
   b.onmouseleave=()=>tip(wand[selected]);b.onclick=()=>{wand[selected]=id;selected=Math.min(5,selected+1);refresh();tip(id);tone(500,760,.11);};
   $('#library').append(b);
 });
 for(let d of [-1,1])$(d===-1?'#prev':'#next').onclick=()=>{
   [wand[selected],wand[selected+d]]=[wand[selected+d],wand[selected]];selected+=d;refresh();
 };
 $('#undo').onclick=()=>{wand=backup.slice();refresh();};$('#remove').onclick=()=>{wand[selected]=null;refresh();};
 $('#exit').onclick=$('#done').onclick=resume;refresh();
}
function treasurePanel(){
 if(!near||panel||bot)return;
 const o=near;
 openPanel('chest','<h2>성소의 보물</h2><p>이번 탐험에서 받을 축복을 하나 골라요.</p><div class="row"><button id="power">주문 피해 +25%</button><button id="health">최대 체력 +20</button><button id="heal">체력 전부 회복</button></div>');
 for(let id of ['power','health','heal'])$('#'+id).onclick=()=>{
   if(id==='power')power+=.25;if(id==='health'){hero.max+=20;hero.hp+=20;}if(id==='heal')hero.hp=hero.max;
   gold+=5;o.open=true;near=null;tone(520,1480,.4,.04);resume();
 };
}
function toggleSound(){
 if(!audio)audio=new AudioContext();
 audio.resume();sound=!sound;putIcon($('#sound'),sound?'on':'off');
 $('#sound').ariaLabel=sound?'소리 끄기':'소리 켜기';tone(550,880,.16);
}
putIcon($('#sound'),'off');
$('#sound').onclick=toggleSound;$('#pause').onclick=pause;
$('#deck').onclick=$('#edit').onclick=editor;
