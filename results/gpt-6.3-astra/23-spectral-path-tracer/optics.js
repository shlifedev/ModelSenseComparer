'use strict';
const PI = Math.PI, rad = PI / 180;
const add = (a,b) => a.map((v,i)=>v+b[i]), sub = (a,b)=>a.map((v,i)=>v-b[i]);
const mul = (v,s)=>v.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unit=v=>mul(v,1/Math.hypot(...v));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// Air / N-SF11, Sellmeier coefficients in µm².
function sf11(nm) {
  const x=nm*nm*1e-6;
  return Math.sqrt(1+x*(1.73759695/(x-.013188707)+.313747346/(x-.0623068142)+1.89878101/(x-155.23629)));
}
function transmit(d,n,eta){
  const c=-dot(d,n), k=1-eta*eta*(1-c*c);
  if(k<0) return null;
  const t=Math.sqrt(k), rs=(eta*c-t)/(eta*c+t), rp=(c-eta*t)/(c+eta*t);
  return {d:add(mul(d,eta),mul(n,eta*c-t)),power:1-(rs*rs+rp*rp)*.5};
}
const incidence=54.8, apex=[-.68,3.12], inNormal=[-Math.sqrt(.75),.5], outNormal=[Math.sqrt(.75),.5];
function beamPath(nm,angle=incidence) {
  const a=(angle-30)*rad, d=[Math.cos(a),Math.sin(a)], n=sf11(nm);
  const p=add(apex,[-1.03/Math.sqrt(3),-1.03]);
  const mid=transmit(d,inNormal,1/n);
  const q=add(p,mul(mid.d,dot(sub(apex,p),outNormal)/dot(mid.d,outNormal)));
  const exit=transmit(mid.d,mul(outNormal,-1),n);
  return {p,q,d,mid,exit};
}
// Collimated slit and single scattering in a thin layer of mist at z=0.
// Each segment carries flux, its projected width changes across the interface.
function planck(nm,k) {
  return (560/nm)**5 * Math.expm1(14387769/(560*k)) / Math.expm1(14387769/(nm*k));
}
function beamField(angle,temperature) {
  const w=1792,h=896, scale=w/12, data=new Float32Array(w*h*4);
  function segment(p,d,t0,t1,power,width,lambda) {
    const sx=p[0]+6,sy=p[1]+1.5, sigma=width;
    const start=Math.max(0,Math.floor((sx+d[0]*t0)*scale));
    const end=Math.min(w,Math.ceil((sx+d[0]*t1)*scale));
    const range=Math.ceil(sigma*7*scale/d[0]);
    const amp=planck(380+lambda,temperature)*power*.033/width/106.85;
    const X=cie[lambda*3]*amp,Y=cie[lambda*3+1]*amp,Z=cie[lambda*3+2]*amp;
    for(let x=start;x<end;x++){
      const s=((x+.5)/scale-sx)/d[0], y0=(sy+d[1]*s)*scale-.5;
      const lower=Math.max(0,Math.floor(y0)-range),upper=Math.min(h-1,Math.ceil(y0)+range);
      for(let y=lower;y<=upper;y++){
        const t=(y-y0)*d[0]/(sigma*scale);
        const weight=Math.exp(-.5*t*t)+.043*Math.exp(-.045*t*t)+.007*Math.exp(-.011*t*t);
        const k=(x+y*w)*4;
        data[k]+=X*weight;data[k+1]+=Y*weight;data[k+2]+=Z*weight;
      }
    }
  }
  for(let nm=380;nm<=720;nm++){
    const {p,q,d,mid,exit}=beamPath(nm,angle),i=nm-380;
    const width=.029, w1=width*dot(mid.d,inNormal)/dot(d,inNormal);
    segment(p,d,-12,0,1,width,i);
    segment(p,mid.d,0,(q[0]-p[0])/mid.d[0],mid.power*1.45,w1,i);
    if(exit){
      const w2=w1*dot(exit.d,outNormal)/dot(mid.d,outNormal);
      segment(q,exit.d,0,12,mid.power*exit.power*4.6,Math.hypot(w2,.012),i);
    }
  }
  return {data,w,h};
}
