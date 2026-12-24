function aim(ev){
 pointer.x=ev.clientX*V/innerWidth;pointer.y=ev.clientY*T/innerHeight;pointer.inside=true;
}
canvas.addEventListener('pointermove',ev=>{aim(ev);if(mode==='sandbox'&&!panel)paint();});
canvas.addEventListener('pointerdown',ev=>{
 aim(ev);
 if(panel)return;
 if(playing&&!bot)queuedCast=ev.button===2?2:1;
 if(ev.button===0)pointer.left=true;if(ev.button===2)pointer.right=true;
 if(mode==='sandbox')paint();
});
canvas.addEventListener('pointerleave',()=>{pointer.inside=false;release();});
canvas.addEventListener('contextmenu',ev=>ev.preventDefault());
canvas.addEventListener('wheel',ev=>{
 if(mode==='sandbox'){
   $('#size').value=clamp(brush+Math.sign(-ev.deltaY),1,30);$('#size').oninput();
 }
});
window.addEventListener('pointerup',release);
window.addEventListener('blur',()=>{for(let k in keys)keys[k]=false;release();});
window.addEventListener('keydown',ev=>{
 let k=ev.code;keys[k]=true;
 if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))ev.preventDefault();
 if(ev.repeat)return;
 if(k==='Escape'&&mode!=='verify')pause();
 if(k==='Tab'&&(!panel||panel==='edit'))editor();
 if(panel)return;
 if(k==='KeyM')toggleSound();
 if(k==='KeyE'&&playing)treasurePanel();
 if(mode==='sandbox'){
   if(k==='Space')$('#labpause').click();
   if(k==='Period')$('#step').click();
   if(/^Digit[1-9]$/.test(k))choose(+k.slice(-1));
 }
});
window.addEventListener('keyup',ev=>keys[ev.code]=false);
window.addEventListener('resize',()=>{resize();if(mode==='demo'&&!playing)scene(demoIndex);});
resize();
let last=0,lag=0,rendered=0;
function loop(time){
 lag+=Math.min(100,time-(last||time));last=time;
 if(!panel){
   while(lag>=1000/60){
     if(playing){gameTick();effectsTick();}
     else if(mode==='sandbox')labTick();
     else showcase();
     lag-=1000/60;
     if(panel)break;
   }
   drawScene();hud();rendered++;
 }else lag=0;
 requestAnimationFrame(loop);
}
if(mode==='verify'){drawBackground(0);verify();}
else{
 if(mode==='sandbox')sandbox();
 else if(mode==='demo')scene(0);
 else initGame();
 deck();requestAnimationFrame(loop);
}
