"use strict";
const $=s=>document.querySelector(s);
const args=new URLSearchParams(location.search);
const shot=Number(args.get("shot"));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const ease=x=>(x=clamp(x,0,1),x*x*(3-2*x));
const TAU=Math.PI*2;
const canvas=$("#sky");
const startup={spin:.74,radius:46,latitude:.089,azimuth:0,tilt:.095,fov:.282,pitch:0,yaw:0,
               observer:0,cinema:false,diskOn:true,clockTime:0};
const fixedShot=shot>=1 && shot<=4;
if(shot===1||shot===2)Object.assign(startup,{spin:shot===1?0:.998,tilt:0});
if(shot===3)Object.assign(startup,{latitude:Math.PI/2,tilt:0,fov:.77,radius:51});
if(shot===4)Object.assign(startup,{spin:.998,tilt:0,fov:.51,diskOn:false});

const state={...startup};
const spin=$("#spin"), tour=$("#tour"), disk=$("#disk"), dock=$(".dock");
let renderer, dirty=true, lastInput=performance.now(), lastFrame=0, settled=false;
let tourStart=null,tourOrigin=null,autoAllowed=!fixedShot,fallFinished=false;
let note="mode",noteUntil=0,fallLook=0,scale=1,center=0,wide=1;
let lastDraw=0,changing=false,statsTime=0,frameSum=0,frameCount=0;
const keys=new Set(),pointers=new Map();
const horizon=()=>1+Math.sqrt(1-state.spin*state.spin);
// Stop between the two horizons even near the extremal spin limit.
const fallEnd=()=>horizon()-Math.min(.25,horizon()-1);
function resetLayout(){
  const ratio=Math.min(devicePixelRatio,Math.sqrt(3400000/(innerWidth*innerHeight)));
  canvas.width=Math.round(innerWidth*ratio);
  canvas.height=Math.round(innerHeight*ratio);
  const cover=document.body.classList.contains("clean")?0:dock.offsetHeight+parseFloat(getComputedStyle(dock).bottom);
  center=clamp((cover-(cover?65:0))/innerHeight,0,.49);
  wide=Math.max(1,1.03*innerHeight/innerWidth,.84/(1-center));
  dirty=true;
}
function message(which,seconds=5){
  note=which;
  noteUntil=performance.now()+seconds*1000;
}
function explanation(time){
  const s=state;
  if(time<noteUntil&&note==="shadow"){
    if(s.spin<.01)return "회전이 없으면 어느 각도에서 봐도 그림자가 원형이에요.";
    if(Math.abs(s.latitude)>1.14)return "회전축에서 내려다보면 양쪽 빛이 비슷하게 휘어 그림자가 둥글어져요.";
    return "회전이 시공간을 끌고 돌아요. 순행하는 빛이 더 가까이 지나서 옆에서 보면 한쪽이 납작해져요.";
  }
  if(!s.diskOn)return "중력이 별빛을 휘게 해요. 같은 별의 상이 여러 곳에 맺히고 고리 근처에서 길게 늘어나요.";
  if(s.cinema)return "시네마 모드는 원반의 도플러 효과를 꺼서 좌우 밝기와 색을 맞춰요. 중력 적색편이는 유지해요.";
  return "도플러 효과로 다가오는 쪽은 밝고 푸르게, 멀어지는 쪽은 어둡고 붉게 보여요.";
}
function attribute(element,name,value){
  if(element.getAttribute(name)!==String(value))element.setAttribute(name,value);
}
function updateUI(time){
  const s=state;
  const put=(selector,value)=>{const e=$(selector);if(e.textContent!==value)e.textContent=value;};
  put("#range",s.radius.toFixed(2)+" M");
  put("#incline",(90-s.latitude*360/TAU).toFixed(1)+"°");
  put("#inner",Kerr.isco(s.spin).toFixed(3)+" M");
  put("#explain",explanation(time));
  put("#spinValue",s.spin.toFixed(3));
  if(+spin.value!==s.spin)spin.value=s.spin;
  spin.style.setProperty("--pct",s.spin/.998*100+"%");
  for(const b of document.querySelectorAll("[data-cam]"))attribute(b,"aria-pressed",+b.dataset.cam===s.observer);
  for(const b of document.querySelectorAll("[data-mode]"))attribute(b,"aria-pressed",!!+b.dataset.mode===s.cinema);
  attribute(disk,"aria-checked",s.diskOn);
  const playing=tourStart!==null;
  if(playing!==tour.classList.contains("playing")){
    tour.classList.toggle("playing",playing);
    $("#tour use").setAttribute("href",playing?"#stop":"#play");
    put("#tour span",playing?"투어 중지":"카메라 투어");
  }
  put("#tour time",playing?Math.ceil(Math.max(0,60-(time-tourStart)/1000))+"s":"60s");
  let status="";
  if(s.observer===2){
    const place=s.radius<=horizon()?"사건의 지평선 안쪽":"자유 낙하 중";
    status=place+"　·　지평선 "+horizon().toFixed(3)+" M";
  }else if(s.observer===1&&time<noteUntil&&note==="orbit"){
    status="광행차로 별빛이 운동 방향으로 모여요.";
  }
  put("#motion",status);
  $("#status").classList.toggle("on",!!status);
  $("#restart").hidden=!fallFinished;
}
function interact(){
  if(tourStart!==null)tourStart=null;
  lastInput=performance.now();
  dirty=true;
}
function reset(){
  interact();
  Object.assign(state,startup);
  fallFinished=false;noteUntil=0;
  autoAllowed=!fixedShot;
}
function selectObserver(id){
  interact();
  if(state.observer===2) Object.assign(state,{radius:startup.radius,fov:startup.fov,azimuth:0,latitude:startup.latitude,tilt:startup.tilt});
  else if(state.observer===1&&id===0)state.fov=startup.fov;
  fallFinished=false;
  Object.assign(state,{observer:id,pitch:0,yaw:0});
  if(id===1){
    state.radius=clamp(state.radius,10,48);
    state.latitude=clamp(state.latitude,-1.28,1.28);
    state.fov=Math.max(.38,14/state.radius);
    message("orbit");
  }
  if(id===2){
    state.radius=16;
    state.fov=.68;
    state.latitude=clamp(state.latitude,-1.2,1.2);
    state.tilt=0;fallLook=0;
    state.azimuth+=offset(state.radius);
  }
}
function offset(r){
  const gap=horizon()-1;
  return .5*state.spin/gap*Math.log((r-1-gap)/(r-1+gap));
}
function startTour(){
  if(tourStart!==null){interact();return;}
  if(state.observer!==0)selectObserver(0);
  tourStart=performance.now();tourOrigin={...state};noteUntil=0;
}
function animateTour(time){
  const t=clamp((time-tourStart)/60000,0,1);
  const u=t*TAU,k=Math.sin(Math.PI*t)**2,a=tourOrigin;
  // One continuous 60 s flight. Position and velocity match at the seam.
  const path=t-Math.sin(u)/TAU;
  state.azimuth=a.azimuth+TAU*path;
  state.latitude=a.latitude*(1-k)+k*(.67+.79*Math.sin(u-.96));
  state.radius=a.radius*(1-k)+k*(42+16*Math.cos(2*u-.4));
  state.fov=a.fov*(1-k)+k*(.56-.23*Math.sin(2*u+.4));
  state.tilt=a.tilt*(1-k)+.24*Math.sin(2*u)*k;
  state.yaw=a.yaw*(1-k);
  state.pitch=a.pitch*(1-k);
  state.clockTime=a.clockTime+440*path;
  if(t>=1){tourStart=null;lastInput=time;autoAllowed=false;}
}
function fall(dt){
  const s=state;
  // Doran observers have E=1, L=Q=0. Slow the proper-time playback
  // close to the horizon so its crossing is visible for several seconds.
  const r=s.radius,a=s.spin, R=Math.sqrt(r*r+a*a);
  const sigma=r*r+a*a*Math.sin(s.latitude)**2;
  const speed=.096+4.2*ease((r-horizon())/9);
  const dr=-dt*speed*Math.sqrt(2*r)*R/sigma;
  s.azimuth+=dr*a/(R*(R+Math.sqrt(2*r)));
  s.radius=Math.max(fallEnd(), r+dr);
  const approach=ease((14-r)/(14-horizon()));
  s.fov=.68+1.0*approach;
  fallLook=2.30*approach;
  s.clockTime+=dt*speed;
  if(s.radius<=fallEnd())fallFinished=true;
}
function circular(dt){
  const s=state;
  const t=dt*46;
  s.azimuth+=t/(Math.pow(s.radius,1.5)+s.spin);
  s.clockTime+=t;
}
function move(dx,dy,look=false){
  interact();
  if(look||state.observer===2){
    state.yaw+=dx*.005;
    state.pitch=clamp(state.pitch+dy*.005,-1.56,1.56);
  }else{
    state.azimuth-=dx*.006;
    state.latitude=clamp(state.latitude+dy*.004,-Math.PI/2,Math.PI/2);
    if(Math.abs(state.latitude)<1.e-4)state.latitude=.0001;
    if(Math.abs(dy)>0)message("shadow");
  }
}
function zoom(delta){
  interact();
  const s=state;
  if(s.observer===2){
    s.pitch=clamp(s.pitch+delta,-1.56,1.56);
  }else{
    s.radius=clamp(s.radius*Math.exp(delta),s.observer===1?7:2.3,120);
    if(s.observer===1)s.fov=clamp(14/s.radius,.38,1.65);
  }
}
function keyboard(dt){
  const axis=(pos,neg)=>+keys.has(pos)-keys.has(neg);
  const dx=axis("d","a"),dy=axis("e","q"),dz=axis("s","w");
  if(dx||dy)move(dx*dt*200,dy*dt*200);
  if(dz)zoom(dz*dt);
  const yaw=axis("arrowright","arrowleft"),pitch=axis("arrowup","arrowdown");
  if(yaw||pitch)move(yaw*dt*150,pitch*dt*150,true);
}
function toggleDisk(){
  interact();state.diskOn=!state.diskOn;noteUntil=0;
}
let awake;
function wake(){
  document.body.classList.add("awake");
  clearTimeout(awake);awake=setTimeout(()=>document.body.classList.remove("awake"),1600);
}
function hideUI(){
  const clean=document.body.classList.toggle("clean");
  $("#visibility use").setAttribute("href",clean?"#eye":"#hide");
  $("#visibility").setAttribute("aria-label",clean?"조작 패널 표시":"조작 패널 숨기기");
  $("#visibility").title=(clean?"조작 패널 표시":"조작 패널 숨기기")+" (H)";
  wake();resetLayout();
}
function fullscreen(){
  if(document.fullscreenElement)document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(()=>{});
}
function bindUI(){
  addEventListener("resize",resetLayout);
  addEventListener("pointermove",()=>{if(document.body.classList.contains("clean"))wake()});
  document.addEventListener("fullscreenchange",()=>$("#full use").setAttribute("href",document.fullscreenElement?"#minimize":"#expand"));
  if(!document.fullscreenEnabled)$("#full").hidden=true;
  $("#full").onclick=fullscreen;
  $("#visibility").onclick=hideUI;
  tour.onclick=startTour;
  $("#reset").onclick=reset;
  $("#restart").onclick=()=>selectObserver(2);
  spin.oninput=()=>{
    interact();state.spin=+spin.value;message("shadow");
    if(state.observer===2&&fallFinished)state.radius=fallEnd();
  };
  disk.onclick=toggleDisk;
  for(const b of document.querySelectorAll("[data-cam]"))b.onclick=()=>selectObserver(+b.dataset.cam);
  for(const b of document.querySelectorAll("[data-mode]"))b.onclick=()=>{
    interact();state.cinema=!!+b.dataset.mode;noteUntil=0;
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    interact();
  };
  canvas.onpointermove=e=>{
    const p=pointers.get(e.pointerId);
    if(!p)return;
    if(pointers.size===1){
      move(e.clientX-p.clientX,e.clientY-p.clientY,e.shiftKey||e.buttons===2);
    }else{
      const q=[...pointers.values()].find(v=>v.pointerId!==e.pointerId);
      const len=u=>Math.max(1,Math.hypot(u.clientX-q.clientX,u.clientY-q.clientY));
      zoom(Math.log(len(p)/len(e)));
    }
    pointers.set(e.pointerId,e);
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.ondblclick=reset;
  canvas.addEventListener("wheel",e=>{
    e.preventDefault();
    zoom(clamp(e.deltaY*(e.deltaMode ? .03 : .001),-.22,.22));
  },{passive:false});
  addEventListener("keydown",e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.target===spin&&e.key.startsWith("Arrow"))return;
    const k=e.key.toLowerCase();
    if(k===" "&&e.target.closest("button"))return;
    if(["w","s","a","d","q","e","arrowup","arrowdown","arrowleft","arrowright"].includes(k))keys.add(k);
    if(e.repeat)return;
    if(["1","2","3"].includes(k))selectObserver(+k-1);
    if(k==="h")hideUI();
    if(k==="f"&&document.fullscreenEnabled)fullscreen();
    if(k==="r")reset();
    if(k==="x")toggleDisk();
    if(k===" "){e.preventDefault();startTour();}
    if(k==="escape"){
      if(document.body.classList.contains("clean"))hideUI();
      if(tourStart!==null)interact();
    }
  });
  addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  addEventListener("blur",()=>{pointers.clear();keys.clear()});
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();});
  canvas.addEventListener("webglcontextrestored",()=>location.reload());
}
function tick(time){
  const dt=Math.max(0,Math.min(.075,(time-lastFrame)/1000));
  lastFrame=time;
  if(document.hidden){requestAnimationFrame(tick);return;}
  keyboard(dt);
  if(autoAllowed&&state.observer===0&&tourStart===null&&!pointers.size&&time-lastInput>20000)startTour();
  const flight=tourStart!==null;
  if(flight)animateTour(time);
  if(state.observer===1)circular(dt);
  const falling=state.observer===2&&!fallFinished;
  if(falling)fall(dt);
  const moving=flight||state.observer===1||falling||dirty||time-lastInput<115;
  if(moving||time-statsTime>180){
    updateUI(time);statsTime=time;
  }
  if(moving||!settled||renderer.samples<16){
    if(moving&&changing){
      frameSum+=time-lastDraw;frameCount++;
      if(frameCount>=28){
        const ms=frameSum/frameCount;
        if(ms>33.6)scale=Math.max(.45,scale-.12);
        else if(ms<20)scale=Math.min(1,scale+.06);
        frameSum=frameCount=0;
      }
    }else frameSum=frameCount=0;
    if(!moving&&!settled)renderer.reset();
    renderer.draw({...state,rIn:Kerr.isco(state.spin),fov:state.fov*wide,
      aim:[center,state.pitch],yaw:state.yaw+(state.observer===2?fallLook:0)},moving,moving?scale:1);
    changing=moving;lastDraw=time;
    settled=!moving;dirty=false;
  }
  requestAnimationFrame(tick);
}
try{
  if(args.get("verify")==="1")runVerification();
  else{
    renderer=createRenderer(canvas);
    bindUI();
    resetLayout();
    if(args.get("demo")==="1")startTour();
    requestAnimationFrame(tick);
  }
}catch(err){
  $("#error").hidden=false;
  $("#error").textContent=err.message;
  console.error(err);
}
