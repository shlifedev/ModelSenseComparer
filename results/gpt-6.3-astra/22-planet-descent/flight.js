'use strict';
const $=id=>document.getElementById(id);
const radius=6000000, rad=Math.PI/180;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const smooth=(a,b,t)=>ease(clamp((t-a)/(b-a)));
const canyon=x=>415*Math.sin(x*.00056)+165*Math.sin(x*.00138)+48*Math.sin(x*.00337);
const params=new URLSearchParams(location.search);
const labels=['궤도','대기권','구름 위','산맥','해변','지표'];
// Ground-track coordinates, height above terrain, heading, pitch, solar azimuth/elevation, vertical FOV.
const stops=[
 [900000,100000,13200000,-24,-90,-96,30,48],
 [310000,-620000,302000,-14,-22,-31,-15.7,48],
 [19800,4300,5800,49,-13,4,5.2,55],
 [14300,13300,425,61,0,5,21,55],
 [23,-25,7,-46,-5,-62,1.8,53],
 [17,-4,2,-35,-30,-57,16,62]
];
let flight, floorHeight=()=>0, index=0, running=false, sequence=-1, animTime=0;
let debug=0, keys=new Set(), timerId;
const modeNames=['전체','지형 조각 크기','로그 깊이','대기만','구름만'];
function refreshUI(){
    [...$('shots').querySelectorAll('.preset')].forEach((b,i)=>b.classList.toggle('sel',index===i+1));
    [...$('modes').querySelectorAll('button')].forEach((b,i)=>b.classList.toggle('sel',debug===i));
    $('layers').classList.toggle('sel',!!debug);
    $('symbol').setAttribute('d',running?'M5 4h4v16H5zM15 4h4v16h-4z':'M6 3L20 12 6 21Z');
    $('play').title=running?'일시정지 (Space)':'자동 비행 · 90초 (Space)';
    $('play').setAttribute('aria-label',$('play').title);
    $('track').hidden=sequence<0;
}
function message(str){
    $('msg').textContent=str;
    $('msg').style.opacity=1;
    clearTimeout(timerId);
    timerId=setTimeout(()=>$('msg').style.opacity=0,1300);
}
function manual(){
    if(index || sequence>=0){
        running=false; sequence=-1; index=0;
        refreshUI();
    }
}
function preset(i){
    manual();
    flight=stops[i-1].slice();
    index=i; animTime=0;updateMeters();
    refreshUI();
}
function toggle(){
    if(sequence<0 || sequence>=90)sequence=0;
    running=!running; index=0;
    if(sequence===0)flight=route(0);
    refreshUI();
}
function modeSet(i){
    debug=i; refreshUI(); message(modeNames[i]);closePanels();
}
function closePanels(){$('guide').hidden=$('modes').hidden=true;}
for(let i=1;i<=6;i++){
    const b=document.createElement('button');
    b.className='preset'; b.textContent=labels[i-1]; b.title=labels[i-1]+' ('+i+')';
    b.onclick=()=>preset(i); $('shots').append(b);
}
modeNames.forEach((name,i)=>{
    const b=document.createElement('button');
    b.innerHTML=name+'<kbd>'+ (i===0?'0':'F'+i)+'</kbd>';
    b.onclick=()=>modeSet(i);
    $('modes').append(b);
});
$('play').onclick=toggle;
for(const [b,p] of [['layers','modes'],['help','guide']]){
    $(b).onclick=()=>{const open=$(p).hidden;closePanels();$(p).hidden=!open;};
}
window.addEventListener('pointerdown',e=>{if(!e.target.closest('.popup,.tools'))closePanels()});
window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    let k=e.code;
    if(k==='Space'||k.startsWith('Arrow')||/^F[1-4]$/.test(k))e.preventDefault();
    if(e.repeat)return;
    if(/^Digit[1-6]$/.test(k))preset(Number(k.at(-1)));
    if(/^F[1-4]$/.test(k))modeSet(Number(k[1]));
    if(k==='Digit0')modeSet(0);
    if(k==='KeyG')modeSet((debug+1)%5);
    if(k==='Space')toggle();
    if(k==='Escape')closePanels();
    if(k==='KeyH')$('hud').classList.toggle('off');
    if(k==='Slash')$('help').click();
    keys.add(k);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>keys.clear());
// Screen-space sun picking also works when the camera is pitched or rolled over the pole.
function sunAtPointer(x,y){
    const pose=getPose(), axis=i=>pose.camera.slice(i,i+3).reduce((sum,k,j)=>sum+k*pose.sun[j],0);
    const z=axis(6);
    if(z<=0)return false;
    const factor=.5*innerHeight/(pose.tanHalf*z);
    return Math.hypot(x-.5*innerWidth-axis(0)*factor,y-.5*innerHeight*(1-pose.shift)+axis(3)*factor)<26;
}
let drag=null;
for(const elem of [$('dial'),$('view')]){
    elem.oncontextmenu=e=>e.preventDefault();
    elem.onpointerdown=e=>{
        elem.setPointerCapture(e.pointerId);
        const pick=elem===$('view') && e.button===0 && sunAtPointer(e.clientX,e.clientY);
        drag=[e.clientX,e.clientY,elem===$('dial')||e.button===2||e.shiftKey,pick];
    };
    elem.onlostpointercapture=()=>drag=null;
    elem.onpointermove=e=>{
        if(!drag)return;
        manual();
        const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
        drag[0]=e.clientX;drag[1]=e.clientY;
        if(drag[3]){
            const {camera,tanHalf,shift}=getPose();
            const x=(2*e.clientX-innerWidth)/innerHeight*tanHalf;
            const y=(1-2*e.clientY/innerHeight-shift)*tanHalf;
            const d=[0,1,2].map(i=>camera[i]*x+camera[i+3]*y+camera[i+6]);
            flight[5]=Math.atan2(d[0],d[1])/rad;
            flight[6]=Math.atan2(d[2],Math.hypot(d[0],d[1]))/rad;
        }else if(drag[2]){
            flight[5]+=dx*.3;flight[6]=clamp(flight[6]-dy*.18,-89.9,89.9);
        }else{
            flight[3]+=dx*.135;flight[4]=clamp(flight[4]-dy*.135,-90,90);
        }
    };
}
$('view').onwheel=e=>{
    manual();flight[2]=clamp(flight[2]*Math.exp(clamp(-e.deltaY*.002,-.85,.85)),2,25000000);
};
function move(dt){
    const key=k=>Number(keys.has(k));
    const f=key('KeyW')-key('KeyS'),r=key('KeyD')-key('KeyA'),u=key('KeyE')-key('KeyQ');
    const y=key('ArrowRight')-key('ArrowLeft'),p=key('ArrowUp')-key('ArrowDown');
    if(!(f||r||u||y||p))return;
    manual();
    flight[3]+=y*dt*47;
    flight[4]=clamp(flight[4]+p*dt*47,-90,90);
    const yaw=flight[3]*rad,pitch=flight[4]*rad;
    const step=(3+flight[2]*.77)*dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?4:keys.has('KeyZ')?.16:1);
    const dx=step*(f*Math.cos(pitch)*Math.sin(yaw)+r*Math.cos(yaw));
    const dy=step*(f*Math.cos(pitch)*Math.cos(yaw)-r*Math.sin(yaw));
    const ratio=radius/(radius+flight[2]);
    let before=surfaceAt(flight[0],flight[1]);
    flight[0]+=dx*ratio/Math.max(.00001,Math.abs(Math.cos(flight[1]/radius)));
    flight[1]+=dy*ratio;
    if(Math.abs(flight[1])>radius*Math.PI/2){
        flight[1]=Math.sign(flight[1])*radius*Math.PI-flight[1]; flight[0]+=radius*Math.PI;
        flight[3]+=180;flight[5]+=180;
    }
    let after=surfaceAt(flight[0],flight[1]);
    flight[2]=clamp(flight[2]+before-after+step*(u+f*Math.sin(pitch)),2,25000000);
}
function basis(x,y){
    const a=x/radius,b=y/radius,s=Math.sin(a),c=Math.cos(a),w=Math.sin(b),v=Math.cos(b);
    return [c,0,-s,-s*w,v,-c*w,s*v,w,c*v];
}
function surfaceAt(x,y){
    const n=basis(x,y).slice(6);
    return Math.max(0,floorHeight(n.map(v=>v*radius),n));
}
const direction=(az,el)=>[Math.sin(az)*Math.cos(el),Math.cos(az)*Math.cos(el),Math.sin(el)];
function getPose(){
    const [x,y,agl,yaw,pitch,az,el,fov]=flight;
    let frame=basis(x,y);
    let origin=frame.slice(6).map(v=>v*radius);
    let height=Math.max(0,floorHeight(origin,frame.slice(6)));
    let camera=[...direction((yaw+90)*rad,0),...direction(yaw*rad,pitch*rad+Math.PI/2),...direction(yaw*rad,pitch*rad)];
    const orbit=smooth(3800000,10900000,agl)*smooth(70,89,Math.abs(pitch));
    const shift=orbit*clamp(124/innerHeight-.08,.055,.158);
    let tanHalf=Math.tan(fov*rad/2)*lerp(1,Math.max(1,innerHeight/innerWidth*.92),orbit);
    return {frame,origin,camera,sun:direction(az*rad,el*rad),eye:height+agl,clearance:agl,tanHalf,shift};
}
function updateMeters(){
    let a=flight[2],s=flight[6];
    const val=a>=1000?(a/1000).toLocaleString('en-US',{maximumFractionDigits:a>=1e5?0:2}):a.toFixed(a<10?2:1);
    $('alt').innerHTML=val+' <small>'+(a>=1000?'km':'m')+'</small>';
    $('angle').textContent=s.toFixed(1)+'°';
    $('orb').setAttribute('transform','translate('+(32-28*Math.cos(s*rad))+','+(32-28*Math.sin(s*rad))+')');
    $('fill').style.width=(sequence/90*100)+'%';
}
// Cubic Hermite interpolation with monotone tangents. Altitude is interpolated in log space.
function track(keys,t){
    let i=0;
    while(i+2<keys.length && keys[i+1][0]<t)i++;
    const a=keys[i], b=keys[i+1], dt=b[0]-a[0], f=clamp((t-a[0])/dt);
    return a.slice(1).map((_,j)=>{
        let val=k=>j===2?Math.log(keys[k][j+1]):keys[k][j+1];
        function tangent(k){
            if(k<=0||k===keys.length-1)return 0;
            let u=(val(k)-val(k-1))/(keys[k][0]-keys[k-1][0]),v=(val(k+1)-val(k))/(keys[k+1][0]-keys[k][0]);
            return u*v>0?2*u*v/(u+v):0;
        }
        let r=lerp(val(i),val(i+1),ease(f))+dt*f*(1-f)*((1-f)*tangent(i)-f*tangent(i+1));
        return j===2?Math.exp(r):r;
    });
}
const flightKeys=[
 [0,2500000,-2500000,12800000,-32,-74,-38,-75,48],
 [6,2130000,-2210000,10500000,-33,-72,-51,-61,48],
 [13,1290000,-1540000,3850000,-35,-70,-73,21,48],
 [21,341000,-438000,352000,-31,-26,-78,12,51],
 [29,72200,-82000,36400,-25,-27,-72,19,55],
 [37,33000,-23700,10400,-22,-19,-63,22,55],
 [44,25200,-9100,5050,-28,-20,-59,26,57],
 [49,21600,-3950,3620,-44,-19,-52,24,58],
 [55,17100,0,1370,-80,-14,-48,20,61],
 [62,10700,0,534,-90,-8,-52,16,64],
 [71,3240,0,191,-90,-6,-55,12,62],
 [77,550,0,103,-76,-9,-61,7,57],
 [82,53,-24,20,-51,-7,-64,4.6,53],
 [86,19,-13,4.5,-47,-5,-64,2.3,53],
 [90,12,-8,2,-47,-3,-64,1.25,53]
];
function route(t){
    let v=track(flightKeys,t);
    let x=v[0];
    let k=smooth(48,55,t)*(1-smooth(72,82,t));
    let look=clamp(x*.094,130,1180);
    v[1]=lerp(v[1],canyon(x),k);
    v[3]=lerp(v[3],-90+Math.atan2(canyon(x-look)-canyon(x),look)/rad,k);
    // During the approach the pilot follows a sea-level altitude profile.
    v[2]=Math.max(2,v[2]-(1-smooth(79,85,t))*surfaceAt(v[0],v[1]));
    return v;
}
if(params.get('demo')==='1')toggle();
else preset(clamp(Number(params.get('shot'))||1,1,6)|0);
