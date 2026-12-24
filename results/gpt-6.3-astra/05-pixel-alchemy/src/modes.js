let brush=7,material=WATER,lastPoint=null,painted=new Set(),demoIndex=0,demoTick=0;
function labScene(blank=false){
 clearWorld(991);playing=false;sparks=[];numbers=[];shots=[];lights=[];
 cameraX=1024-Math.floor(V/2);cameraY=512-Math.floor(T/2);camera();
 const y=512+Math.round(T*.24);
 rect(2,y,W-4,12,ROCK);rect(2,y+12,W-4,H-y-12,WALL);
 if(blank)return;
 for(let x of [862,958,1050,1146])rect(x,y-44,6,45,ROCK);
 rect(868,y-20,90,20,WATER);rect(964,y-14,86,14,LAVA);rect(1056,y-12,90,12,OIL);
 rect(1162,y-68,6,68,WOOD);rect(1218,y-68,6,68,WOOD);rect(1154,y-74,78,7,WOOD);
 rect(1172,y-90,42,16,POWDER);
}
function choose(m){
 material=m;
 $('#selected').textContent=materials[m][0];$('#selected').style.color=m?'#'+materials[m][1]:'#fff';
 for(let el of $('#palette').children)el.classList.toggle('selected',+el.dataset.m===m);
}
function sandbox(){
 $('#lab').hidden=false;labScene();
 for(let m of [SAND,WATER,OIL,LAVA,ACID,STEAM,SMOKE,FIRE,WOOD,ICE,POWDER,METAL,VENOM,MOSS,ROCK,CRYSTAL,WALL,AIR]){
   let el=document.createElement('button');el.dataset.m=m;
   el.innerHTML='<i style="background:#'+materials[m][1]+'"></i>'+materials[m][0];
   el.onclick=()=>choose(m);$('#palette').append(el);
 }
 choose(WATER);$('#size').oninput=()=>{brush=+$('#size').value;$('#radius').textContent=brush;};
 $('#labpause').onclick=()=>{frozen=!frozen;$('#labpause').textContent=frozen?'재생':'정지';};
 $('#step').onclick=()=>{if(!frozen)$('#labpause').click();worldStep();frame++;effectsTick();};
 $('#clean').onclick=()=>labScene(true);$('#reset').onclick=()=>labScene();
}
function paint(){
 if(!pointer.inside||(!pointer.left&&!pointer.right))return;
 let x=cx+pointer.x,y=cy+pointer.y,m=pointer.right?0:material;
 let [sx,sy]=lastPoint||[x,y],n=Math.max(1,Math.ceil(Math.hypot(x-sx,y-sy)/brush));
 for(let i=1;i<=n;i++)disc(sx+(x-sx)*i/n,sy+(y-sy)*i/n,brush,p=>{
   if(type(p)!==m)core.change(p,m);
   if(solid(m))painted.add(p);
 });
 lastPoint=[x,y];
}
function release(){
 pointer.left=pointer.right=false;lastPoint=null;
 for(let p of painted)seeds.push(p);
 painted.clear();
}
function labTick(){
 cameraX=clamp(cameraX+((keys.KeyD?1:0)-(keys.KeyA?1:0))*3,2,W-V-3);
 cameraY=clamp(cameraY+((keys.KeyS?1:0)-(keys.KeyW?1:0))*3,2,H-T-3);
 camera();paint();
 if(frozen)return;
 frame++;worldStep();effectsTick();
}
const scenes=[
 ['뜨거운 비','물과 용암이 맞닿으면 돌이 굳고, 식은 증기가 빗방울로 돌아와요.'],
 ['불의 도화선','기름을 타고 번진 불꽃이 화약을 터뜨려요.'],
 ['무너지는 다리','산이 교각을 녹이면 돌다리가 기울어져 용암에 빠져요.'],
 ['얼음 아래','불타는 나무가 얼음을 녹이고, 쏟아진 물이 용암을 식혀요.'],
 ['오염된 샘','독이 물을 물들이고, 불꽃이 독 웅덩이를 태워요.']
];
function scene(k){
 demoIndex=k;demoTick=0;frame=0;shake=0;
 if(k===5){$('#demo').hidden=true;initGame(true);deck();return;}
 $('#demo').hidden=false;$('#demoN').textContent='0'+(k+1)+'  /  05';$('#demoTitle').textContent=scenes[k][0];$('#demoDesc').textContent=scenes[k][1];
 labScene(true);
 const y=512+Math.round(T*.24);
 for(let x of [870,1168])rect(x,y-68,8,69,ROCK);
 if(k===0){rect(878,y-32,290,32,LAVA);}
 if(k===1){
   rect(878,y-10,290,10,OIL);
   for(let x=938;x<1165;x+=44){
     rect(x,y-45,4,46,WOOD);rect(x+25,y-45,4,46,WOOD);
     rect(x,y-25,28,4,WOOD);rect(x+4,y-42,21,17,POWDER);
   }
 }
 if(k===2){
   rect(878,y-12,290,12,LAVA);
   for(let x of [947,1098])rect(x,y-70,5,70,METAL);
   rect(918,y-82,222,13,ROCK);rect(934,y-97,72,15,WOOD);
 }
 if(k===3){
   rect(878,y-29,290,29,LAVA);
   rect(878,y-63,290,2,ICE);
   rect(878,y-83,290,20,WATER);rect(870,y-90,8,28,ROCK);rect(1168,y-90,8,28,ROCK);
   for(let x of [901,962,1023,1084,1145])rect(x-13,y-61,26,10,WOOD);
 }
 if(k===4){rect(878,y-44,290,44,WATER);}
}
function showcase(){
 let t=demoTick++,k=demoIndex,y=512+Math.round(T*.24);frame++;
 $('#progress').style.width=(t/378*100)+'%';
 if(k===0&&t<165&&t%3===0)for(let x of [943,1024,1105])fill(x+Math.sin(t*.044)*23,y-115,6,WATER);
 if(k===1&&t>12&&t<86)fill(888+t*.75,y-12,5,FIRE);
 if(k===2&&t>16&&t<166){
   fill(944,y-53,6,ACID);
   fill(954,y-54,5,ACID);
   if(t>92){fill(1096,y-54,7,ACID);fill(1105,y-56,6,ACID);}
 }
 if(k===3&&t<150&&t%5===0)for(let x of [901,962,1023,1084,1145])fill(x,y-48,7,FIRE);
 if(k===4){
   if(t<92&&t%10===0)for(let x=903;x<1160;x+=34)fill(x,y-111,6,VENOM);
   if(t>146&&t<293){
     const x=887+(t-146)*1.85;
     let surface=y-112;
     while(surface<y&&type(at(x,surface))!==VENOM)surface++;
     if(surface<y)fill(x,surface-3,7,FIRE);
   }
 }
 worldStep();effectsTick();camera();
 if(demoTick>=378)scene(k+1);
}
async function verify(){
 window.__verify={done:false,checks:[]};
 let checks=window.__verify.checks;
 openPanel('verify','<h1>물질 시뮬레이션 검사</h1><p>2,048 × 1,024 셀　·　32 × 32 청크　·　렌더링 제외</p>'+
 '<table><thead><tr><th>검사</th><th>측정값</th><th>기준</th><th>결과</th></tr></thead><tbody></tbody></table><h3 id="phase"></h3><div class="row"><button data-go="verify">다시 검사</button><button data-go="">던전</button></div>',true);
 for(let [i,f] of [verifyWater,verifySand,verifySpeed].entries()){
   $('#phase').textContent=(i+1)+' / 3　검사 중';
   await new Promise(r=>setTimeout(r,50));
   const {name,pass,measured,expected,info}=f();
   checks.push({name,pass,measured,expected});
   const row=document.createElement('tr');
   row.innerHTML='<td>'+name+'<small>'+info+'</small></td><td>'+measured+[' 셀','%',' ms'][i]+'</td><td>'+expected+'</td><td class="'+(pass?'pass':'fail')+'">'+(pass?'통과':'미달')+'</td>';
   $('tbody').append(row);
 }
 $('#phase').textContent='검사 완료　'+checks.filter(c=>c.pass).length+' / 3 통과';
 window.__verify.done=true;
}
