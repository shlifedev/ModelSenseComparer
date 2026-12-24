const params=new URLSearchParams(location.search);
let mode=params.get('verify')==='1'?'verify':params.get('sandbox')==='1'?'sandbox':params.get('demo')==='1'?'demo':'play';
let queuedCast=0;
const keys={},pointer={x:0,y:0,left:false,right:false,inside:false};
let playing=false,frozen=false,panel='',hero,enemies=[],shots=[],sparks=[],loot=[],numbers=[],gold=0,kills=0;
let cameraX=0,cameraY=0,shake=0,region=0,seed=1,bot=false,elapsed=0,level=0,essence=0;
let audio=null,sound=false,flash=0,notice='',until=0,near=null,levelMsg=0;
try{essence=+localStorage.getItem('lumenEssence')||0;}catch{}
function tone(hz,end,dur,vol=.025,kind='triangle'){
 if(!sound||!audio)return;
 let o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime;
 o.type=kind;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);
 v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(v);v.connect(audio.destination);o.start();o.stop(t+dur);
}
function alertText(s,n=138){notice=s;until=frame+n;}
const spells=[
// Name, rune artwork, color, mana, damage, projectile speed, emitted material, explanation
 ['별빛 화살','star','#51eaff',4,17,4.1,AIR,'빠른 빛의 화살을 쏴요.'],
 ['화염구','fire','#ff7230',9,23,3.1,FIRE,'명중한 자리에 불이 번져요.'],
 ['얼음 창','ice','#83dfff',7,19,4.3,ICE,'물을 얼리고 적을 둔화해요.'],
 ['물방울','drop','#459aff',4,6,3,WATER,'물을 쏟아 불을 꺼요.'],
 ['기름 폭탄','drop','#df7cff',6,7,2.8,OIL,'기름을 흩뿌려 불길을 키워요.'],
 ['산성탄','drop','#adff3c',8,10,3.4,ACID,'산이 돌과 금속을 녹여요.'],
 ['폭렬탄','bomb','#ffb034',16,40,2.6,FIRE,'넓은 범위의 지형을 날려요.'],
 ['굴착 광선','drill','#ffde82',7,15,4.8,AIR,'돌과 나무를 파괴해요.'],
 ['독 안개','skull','#d467fa',7,9,3,VENOM,'물을 오염시키는 독을 남겨요.'],
 ['화약통','bomb','#c99777',6,4,2.7,POWDER,'불꽃에 폭발하는 화약을 뿌려요.'],
 ['용암탄','fire','#ff4147',14,18,2.5,LAVA,'뜨거운 용암을 흘려보내요.'],
 ['새싹','leaf','#6bee7a',4,6,3.4,MOSS,'물과 나무를 따라 이끼가 자라요.'],
 ['분열','split','#ffd765',7,0,0,0,'다음 주문을 부채꼴로 3발 쏴요.'],
 ['도탄','bounce','#68ffbd',3,0,0,0,'다음 투사체가 두 번 튕겨요.'],
 ['유도','target','#f996ff',5,0,0,0,'다음 투사체가 가까운 적을 쫓아요.'],
 ['물결','trail','#5adfff',5,0,0,WATER,'다음 투사체의 궤적에 물을 남겨요.'],
 ['유막','trail','#b974ff',5,0,0,OIL,'다음 투사체의 궤적에 기름을 남겨요.'],
 ['불길','trail','#ff7a35',5,0,0,FIRE,'다음 투사체 뒤에 불길이 솟아요.'],
 ['명중 시','trigger','#ffe675',4,0,0,0,'앞 투사체가 맞으면 이후 주문을 발동해요.'],
 ['가속','speed','#83ffea',3,0,0,0,'다음 투사체의 속도와 피해가 늘어요.']
];
let wand=[12,1,18,14,0,null],power=1;
function manaCost(){return wand.reduce((a,n)=>a+(n===null?0:spells[n][3]),0);}
function burst(x,y,color,count,force=1.4){
 for(let i=0;i<count&&sparks.length<1000;i++){
   let a=Math.random()*6.28,v=force*Math.random(),life=9+Math.random()*20;
   sparks.push({x,y,vx:v*Math.cos(a),vy:v*Math.sin(a)-.35,life,color});
 }
}
function actor(x,y,t){
 let boss=t===6,max=[36,28,50,33,75,54,780][t]||100;
 return {x,y,t,vx:0,vy:0,w:boss?13:t===0?7:4,h:boss?28:t===0?10:t===1?9:17,hp:max,max,
   wet:0,oil:0,burn:0,toxic:0,chill:0,hurt:0,cd:0,ground:false,swim:false,face:1,age:0,active:false};
}
function initGame(auto=false){
 seed=auto?4119:Math.floor(Math.random()*1e8);bot=auto;
 frame=0;elapsed=gold=kills=shake=flash=levelMsg=region=0;until=0;near=null;power=1;
 level=auto?0:Math.min(10,Math.floor(essence/15));
 makeDungeon(seed);
 hero=actor(205,299,-1);hero.max=hero.hp=100+level*4;hero.fuel=100;hero.mana=100;
 enemies=spawnList.map(s=>actor(...s));shots=[];loot=[];sparks=[];numbers=[];
 wand=auto?[12,14,0,18,0,null]:[12,1,18,14,0,null];playing=true;frozen=false;panel='';
 cameraX=hero.x-Math.floor(V*.36);cameraY=300-Math.round(T*.61);camera();
 if(auto)alertText('자동 탐험  ·  심연의 파수꾼을 찾아서',160);
}
function camera(){
 cx=clamp(Math.round(cameraX+(Math.random()-.5)*shake),1,W-V-2);
 cy=clamp(Math.round(cameraY+(Math.random()-.5)*shake),1,H-T-2);
}
function blocked(e,x,y){
 let left=Math.floor(x-e.w+1),right=Math.floor(x+e.w-1),bottom=Math.floor(y),top=Math.floor(y-e.h+1);
 if(left<2||right>=W-2||top<2||bottom>=H-2)return true;
 for(let j=bottom;j>=top;j-=2){
   for(let i=left;i<=right;i+=2)if(hard(type(at(i,j))))return true;
 }
 return hard(type(at(x,top)));
}
function move(e,flying=false){
 if(!flying)e.vy=Math.min(3.4,e.vy+(e.swim?.048:.13));
 if(e.swim){e.vx*=.88;e.vy*=.86;}
 const steps=Math.ceil(Math.max(1,Math.abs(e.vx),Math.abs(e.vy)));
 let was=e.ground;e.ground=false;
 for(let i=0;i<steps;i++){
   let x=e.x+e.vx/steps,y=e.y+e.vy/steps;
   if(!blocked(e,x,e.y))e.x=x;
   else {
     let step=1;
     while(step<=5&&blocked(e,x,e.y-step))step++;
     if(step<=5&&(was||e.swim||flying||e.vy>=0)){e.y-=step;e.x=x;y-=step;}
     else e.vx=0;
   }
   if(!blocked(e,e.x,y))e.y=y;
   else{if(e.vy>0)e.ground=true;e.vy=0;}
 }
 if(!flying&&was&&!e.ground&&e.vy>=0){
   for(let i=1;i<=3;i++)if(blocked(e,e.x,e.y+i)){e.y+=i-1;e.ground=true;e.vy=0;break;}
 }
 if(blocked(e,e.x,e.y))for(let k=1;k<=10;k++)if(!blocked(e,e.x,e.y-k)){e.y-=k;break;}
}
function hit(e,n,environment=false){
 if(e.hp<=0||(!environment&&e===hero&&e.hurt>0))return;
 n=Math.round(n);e.hp-=n;e.hurt=e===hero?19:5;
 if(e===hero){flash=8;tone(160,41,.19,.07,'sawtooth');}
 numbers.push({x:e.x,y:e.y-e.h-1,n,life:34,player:e===hero});
 burst(e.x,e.y-e.h/2,e===hero?'#ff5360':'#ffcd6d',6);
 if(e.hp<=0&&e!==hero){
   kills++;let value=e.t===6?50:3+e.t;
   loot.push({x:e.x,y:e.y-6,value});burst(e.x,e.y-6,'#ffce58',25,2);
 }
}
function status(e){
 for(let k of ['wet','oil','burn','toxic','chill','hurt','cd'])if(e[k]>0)e[k]--;
 let flags=0,fluid=0;
 for(let j=0;j<e.h;j+=2)for(let i=1-e.w;i<e.w;i+=2){
   let m=type(at(e.x+i,e.y-j));
   flags|=1<<m;if(liquid(m))fluid++;
 }
 e.swim=fluid>e.w*e.h*.13;
 if(flags&(1<<OIL))e.oil=420;
 if(flags&(1<<WATER)){e.wet=260;e.burn=0;e.oil=Math.max(0,e.oil-5);}
 if(flags&(1<<VENOM))e.toxic=220;
 if(flags&((1<<LAVA)|(1<<FIRE)|(1<<EMBER))&&!e.wet)e.burn=e.oil?330:128;
 if(e.age%15===0){
   if(flags&(1<<LAVA))hit(e,12,true);
   if(flags&(1<<ACID))hit(e,6,true);
   if(e.burn)hit(e,e.oil?7:3,true);
   if(e.toxic)hit(e,2,true);
 }
 if(e.burn&&frame%4===0)fill(e.x+(Math.random()-.5)*e.w,e.y-e.h*.66,1.2,FIRE);
 if(e.burn)light(e.x,e.y-8,24,[118,39,6]);
}
function explosion(x,y,r,strength,fire=true,owner=0){
 let powder=0;
 disc(x,y,r,(p,i,j)=>{
   let m=type(p);
   if(m===WALL||m===METAL||m===WATER||m===LAVA)return;
   if(m===POWDER)powder++;
   if(m===OIL&&fire){core.change(p,FIRE);return;}
   if(!m&&!fire)return;
   core.change(p,fire&&Math.random()<.19?FIRE:0);
 });
 if(powder>4)explosion(x,y,Math.min(26,r+5),strength+5,true,owner);
 if(strength)for(let e of [hero,...enemies])if(e){
   const d=Math.hypot(x-e.x,y-e.y+e.h/2);
   if(d<r*1.65){hit(e,strength*(owner===1&&e===hero?.28:1));e.vy=-1.1;e.vx+=Math.sign(e.x-x)*1.1;}
 }
 burst(x,y,fire?'#ffad35':'#c5e5ff',Math.floor(r*2),2);
 if(x>cx&&x<cx+V&&y>cy&&y<cy+T){shake=Math.max(shake,Math.min(6,r*.22));tone(98,22,.24,.06,'triangle');}
}
function worldStep(){
 core.tick();
 let n=core.getBlasts();
 for(let i=0;i<Math.min(40,n);i++)explosion(blasts[i]%W,blasts[i]>>11,11,14);
 rigidTick();
}
// Interpret a stream. Modifiers are consumed by the next projectile. A trigger captures the remaining stream.
function cast(list,x,y,angle,enemy=false,depth=0){
 let split=1,bounce=0,home=false,trail=0,speed=1;
 for(let i=0;i<list.length&&shots.length<260;i++){
   const id=list[i],s=spells[id];
   if(id===12){split=Math.min(9,split*3);continue;}
   if(id===13){bounce+=2;continue;}
   if(id===14){home=true;continue;}
   if(id>=15&&id<=17){trail=s[6];continue;}
   if(id===19){speed*=1.45;continue;}
   if(id===18)continue;
   const next=list[i+1]===18?list.slice(i+2):null;
   for(let j=0;j<split;j++){
     let a=angle+(j-(split-1)*.5)*.19,v=s[5]*speed*(enemy?.54:1);
     shots.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,v,id,bounce,home,trail,next,enemy,depth,age:0,
       dmg:enemy?9:Math.round(s[4]*power*(split>1?.72:1)*Math.sqrt(speed))});
   }
   if(next)return;
   split=1;bounce=0;home=false;trail=0;speed=1;
 }
}
function impact(o,e){
 let {x,y,id}=o,m=spells[id][6];
 if(e){
   hit(e,o.dmg);
   if(id===2)e.chill=155;
   if(id===1&&!e.wet)e.burn=120;
 }
 if(id===6||id===7)explosion(x,y,id===6?14:8,id===6?18:0,id===6,1);
 else if(m===ICE)disc(x,y,9,p=>{if(type(p)===WATER){core.change(p,ICE);seeds.push(p);}else if(type(p)===FIRE)core.change(p,STEAM);});
 else if(m)fill(x,y,id===1?4:6,m);
 burst(x,y,spells[id][2],11);
 if(o.next?.length){
   let a=Math.atan2(o.vy,o.vx);
   cast(o.next,x-Math.cos(a)*2,y-Math.sin(a)*2,a,o.enemy,o.depth+1);
 }
}
function projectiles(){
 for(let i=shots.length-1;i>=0;i--){
   let o=shots[i],gone=false; o.age++;
   if(o.home){
     let target=null,dist=155;
     for(let e of enemies){
       let d=Math.hypot(o.x-e.x,o.y-e.y+e.h*.5);
       if(d<dist&&e.hp>0){dist=d;target=e;}
     }
     if(target){
       o.vx+=(target.x-o.x)/Math.max(1,dist)*.97;
       o.vy+=(target.y-target.h*.5-o.y)/Math.max(1,dist)*.97;
       const k=o.v/Math.max(.01,Math.hypot(o.vx,o.vy));o.vx*=k;o.vy*=k;
     }
   }
   if(o.id===6||o.id===9||o.id===10)o.vy+=.033;
   let steps=Math.ceil(Math.hypot(o.vx,o.vy));
   for(let j=0;j<steps&&!gone;j++){
     let nx=o.x+o.vx/steps,ny=o.y+o.vy/steps,m=type(at(nx,ny)),e;
     if(nx<2||nx>W-3||ny<2||ny>H-3){gone=true;break;}
     for(let t of o.enemy?[hero]:enemies)if(t.hp>0&&Math.abs(nx-t.x)<t.w+2&&ny>=t.y-t.h-2&&ny<t.y+3){e=t;break;}
     if(!e&&hard(m)&&o.bounce){
       if(hard(type(at(nx,o.y))))o.vx*=-1;else o.vy*=-1;
       o.bounce--;burst(o.x,o.y,'#fff2d4',4);break;
     }
     o.x=nx;o.y=ny;
     if(e||hard(m)||(liquid(m)&&o.id===2)){
       impact(o,e);gone=true;
     }
   }
   if(o.trail&&!gone)fill(o.x,o.y,1.6,o.trail);
   if(gone||o.age>165)shots.splice(i,1);
   else if(Math.random()<.6)burst(o.x,o.y,spells[o.id][2],1,.28);
 }
}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function enemyStep(e){
 if(e.hp<=0)return;
 e.age++;status(e);
 if(e.hp<=0||Math.abs(hero.x-e.x)>V*.9)return;
 let dx=hero.x-e.x,dy=hero.y-e.y,d=Math.hypot(dx,dy),t=e.t,air=t===1||t===3||t===6;
 if(d<(t===6?212:153)||e.hp<e.max)e.active=true;
 e.face=dx<0?-1:1;
 const slow=e.chill?.42:1;
 if(e.active){
   if(air){
     const range=t===1?0:t===3?88:106;
     e.vx+=(e.face*(Math.abs(dx)>range?.7:-.48)*slow-e.vx)*.08;
     e.vy=clamp((dy-(t===1?3:48)+Math.sin(e.age*.052)*18)*.049,-.85,.85);
   }else if(t===0||t===5){
     if(e.ground&&e.age%53===0){e.vy=-2.45;e.vx=e.face*(t===5?1.53:1.12)*slow;}
     if(e.ground)e.vx*=.91;
   }else{
     let a=t===2?.52:.8;
     e.vx=e.face*(t===2&&d<83?0:a*slow);
     if(e.ground&&blocked(e,e.x+e.face*3,e.y-3))e.vy=-2.32;
   }
   if((t===2||t===3||t===6)&&!e.cd&&d<238){
     const a=Math.atan2(dy-6+e.h/2,dx);
     cast(t===6?[12,1]:[t===2?4:8],e.x,e.y-e.h*.65,a,true);
     e.cd=t===6?66:116;
   }
   if(t===5&&d<18){explosion(e.x,e.y,16,23);e.hp=0;return;}
   if(Math.abs(dx)<e.w+hero.w&&Math.abs(dy)<14){hit(hero,t===6?16:8);hero.vx=e.face*1.8;}
 }else if(air)e.vy=Math.cos(e.age*.037)*.16;
 move(e,air);
}
function control(){
 let e=hero;e.age++;status(e);
 let h=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),up=keys.KeyW||keys.Space||keys.ArrowUp;
 let mx=pointer.inside?pointer.x+cx:e.x+50*e.face,my=pointer.inside?pointer.y+cy:e.y-28,fire=pointer.left||queuedCast===1,drill=pointer.right||queuedCast===2;
 queuedCast=0;
 near=chests.find(c=>!c.open&&distance(e,c)<27);
 if(bot){
   let foe=enemies.filter(t=>t.hp>0&&distance(t,e)<210).sort((a,b)=>distance(a,e)-distance(b,e))[0];
   h=foe&&foe.t===6&&distance(e,foe)<95?0:e.x<1935?1:0;
   const route=[[235,297],[326,255],[444,291],[511,310],[627,264],[753,289],[789,378],[887,324],[978,332],
     [1090,361],[1159,410],[1249,346],[1325,375],[1428,489],[1538,435],[1664,445],[1810,486],[2000,569]];
   let y=route.find(q=>q[0]>e.x)?.[1]||558;
   if(e.y>y+1 && (e.vy>=-.4||e.ground))up=true;
   if(foe){mx=foe.x;my=foe.y-foe.h*.5;fire=true;}
   if(h&&blocked(e,e.x+7,e.y-2)){
     up=true;
     if(e.vx===0){drill=true;mx=e.x+35;my=e.y-7;}
   }
   if(near){near.open=true;e.hp=Math.min(e.max,e.hp+25);power+=.1;}
 }
 let friction=type(at(e.x,e.y+1))===ICE?.07:.32;
 e.vx+=(h*1.48-e.vx)*friction;
 if(up&&(e.fuel>0||e.swim)){
   e.vy=Math.max(-1.95,e.vy-(e.swim?.32:.32));if(!e.swim)e.fuel=Math.max(0,e.fuel-.68);
   if(frame%3===0)burst(e.x,e.y+1,'#72ffff',2,.58);
 }else{
   if(e.ground||e.swim)e.fuel=Math.min(100,e.fuel+2.3);
   else if(e.vy>0)e.fuel=Math.min(100,e.fuel+.23);
   if(keys.KeyS||keys.ArrowDown)e.vy+=.2;
 }
 move(e);
 if(pointer.inside||bot)e.face=mx<e.x?-1:1;else if(h)e.face=h;
 e.aim=Math.atan2(my-e.y+8,mx-e.x);
 const cost=drill?4:manaCost(),list=drill?[7]:wand.filter(v=>v!==null);
 e.mana=Math.min(100,e.mana+.54);
 if((fire||drill)&&!e.cd){
   if(!list.some(id=>id<12)){alertText('Tab 키로 투사체를 끼워 주세요.');e.cd=26;}
   else if(e.mana>=cost){
     let a=e.aim;e.mana-=cost;e.cd=drill?11:19;
     cast(list,e.x+Math.cos(a)*5,e.y-8+Math.sin(a)*5,a);
     tone(drill?290:860,drill?58:180,.21,.044,'triangle');
   }
 }
 for(let i=loot.length-1;i>=0;i--){
   let o=loot[i],d=distance(e,o);
   if(d<72){o.x+=(e.x-o.x)*.14;o.y+=(e.y-8-o.y)*.14;}
   if(d<12){
     gold+=o.value;loot.splice(i,1);tone(860,1550,.16,.035,'sine');
     e.hp=Math.min(e.max,e.hp+5);
   }
 }
 if(zone(e.x)!==region){region=zone(e.x);levelMsg=130;tone(380,720,.55);}
}
function finish(win){
 if(panel==='over')return;
 if(bot){initGame(true);return;}
 if(win)gold+=50;
 essence+=gold;
 try{localStorage.setItem('lumenEssence',String(essence));}catch{}
 endScreen(win);
}
function gameTick(){
 frame++;elapsed++;
 control();for(let e of enemies)enemyStep(e);
 projectiles();worldStep();circulate();
 if(enemies[enemies.length-1].hp<=0)finish(true);else if(hero.hp<=0)finish(false);
 cameraX+=(hero.x-Math.floor(V*.36)-cameraX)*.092;
 cameraY+=(hero.y-(hero.ground?0:6)-T*.61-cameraY)*.068;
 shake*=.83;if(shake<.2)shake=0;
 camera();if(flash)flash--;if(levelMsg)levelMsg--;
}
function effectsTick(){
 for(let i=sparks.length-1;i>=0;i--){
   let p=sparks[i];p.x+=p.vx;p.y+=p.vy;p.vy+=.047;
   if(--p.life<=0)sparks.splice(i,1);
 }
 for(let i=numbers.length-1;i>=0;i--){let n=numbers[i];n.y-=.38;if(--n.life<=0)numbers.splice(i,1);}
}
