"use strict";
const TAU=2*Math.PI, {sin,cos,pow,sqrt}=Math;
const clamp=(a,l=0,h=1)=>Math.min(h,Math.max(l,a)), mix=(a,b,f)=>a+(b-a)*f;
function smooth(l,h,x){const a=clamp((x-l)/(h-l));return a*a*(3-2*a)}
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const scale=(a,f)=>a.map(v=>v*f), lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=v=>scale(v,1/(Math.hypot(...v)||1));
const radial=(r,a,y=0)=>[cos(a)*r,y,sin(a)*r];
const up=[0,1,0], zero=[0,0,0], light=[0,36.6,0];
function generator(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
// Musical time is absolute. No action, exposure or camera uses the previous frame.
const beat=.75, cuts=[0,12,22,32,40,48,56,64,72,80,90,100,110,120].map(v=>v*beat);
const strikes=[5.25,6,12.75,19.5,20.25,27,37.5,46.5,64.5];
const replies=[76.5,78,80.25,85.5,87];
function pulse(t,on,attack,hold,release){
  return smooth(on-attack,on,t)*(1-smooth(on+hold,on+hold+release,t));
}
function timeline(t){
  const shot=clamp(cuts.findIndex(x=>x>t)-1,0,12);
  const i=t>=90?12:shot, u=(t-cuts[i])/(cuts[i+1]-cuts[i]);
  const k=mix(u,u*u*(3-2*u),.37), w=sin(t*1.72), j=sin(t*2.63+.4);
  let eye,at,mm,roll=0,room=0;
  const ship=[-145+.42*(t-75),.35+.72*sin(t*1.37),-98];
  switch(i){
    case 0:
      eye=[mix(-8,3,k),6.7+w*.38-2*k,mix(113,98,k)];
      at=[mix(-20,-14,k),mix(17.6,20.45,k)+j*.13,0];mm=35;roll=.006*sin(t);break;
    case 1:
      eye=[-38+19*k,2.46+.52*w,44-4*k];at=[-10+5*k,3.2+4*k+.35*w,5];mm=26;roll=-.065+.04*k+.016*j;break;
    case 2:
      eye=[-11+7*k,9.3+7*k,16+2*k];at=[-2-2.3*k,24+10*k,0];mm=24;roll=.065-.11*k;break;
    case 3:
      eye=radial(13-2*k,1.56-.55*k,34.85+1.8*k);
      at=[-.74+.7*k,36.85,0];mm=52;break;
    case 4:
      room=1;eye=[-1.3+.85*k,.4-.7*k,3.42-.82*k];at=[-.42+.34*k,.21-.05*k,0];mm=60;roll=.19-.12*k;break;
    case 5:
      room=2;eye=radial(1.26,1.9+k*1.1,1+6*k);at=[-.45,13,.18];mm=16;roll=-.26-1.5*k;break;
    case 6:
      room=1;eye=[2.7-k,-1.25+1.85*k,2.07+.5*k];at=[.54,.08+k*.3,0];mm=47;roll=-.21+.48*k;break;
    case 7:
      room=3;eye=radial(1.24-.32*k,1.65+k*.6,36.5+k*.21);at=light;mm=39;roll=-.055+.055*k;break;
    case 8:
      eye=radial(8+15*k,1.35-.37*k,37.4+4.4*k);at=[.28,36.58-1.75*k,0];mm=42-k*9;break;
    case 9:
      eye=[-51+44*k,79-20*k,41+19*k];at=[-12+k*6,22,1];mm=25;roll=-.16+.14*k;break;
    case 10:
      eye=[-15.2-7*k,46.84+3*k,6.85-2*k];at=add(ship,[28-40*k,6+5*k,0]);mm=35+24*k;break;
    case 11:
      eye=[-40-5*k,5.7+.54*w,-22-6*k];at=[ship[0]+.7,5.9+.23*w,ship[2]];mm=84+9*k;roll=.012*sin(t*1.34);break;
    default:
      eye=[4-9*k,15+8*k,126+22*k];at=[-36-k*3,19,0];mm=35;break;
  }
  let f=unit(sub(at,eye)),r=unit(cross(f,up)),v=cross(r,f);
  r=add(scale(r,cos(roll)),scale(v,sin(roll)));v=cross(r,f);
  const lightning=Math.max(...strikes.map((s,h)=>pulse(t,s,.045,.026,.49)*(h===3?1:.61)));
  const response=Math.max(...replies.map((s,h)=>pulse(t,s,.14,h===2?.85:.32,.38)));
  const power=smooth(53.89,54.035,t)*(1+.82*pulse(t,54.07,.13,.07,.94));
  const heat=smooth(47,54,t)*(.5+.5*smooth(51,53.92,t));
  const axis=radial(1,Math.atan2(98,145)+(t-72)*TAU/18);
  const turn=.042*smooth(31.5,32,t)-.025*smooth(32,33,t)+.145*smooth(33.75,34.9,t)
      +.32*Math.max(0,t-35.25)+.68*Math.max(0,t-42)+.031*sin(8*t)*smooth(30,36,t);
  return {t,i,room,eye,r,v,f,focal:mm/10.125,lightning,response,power,heat,ship,axis,turn};
}
