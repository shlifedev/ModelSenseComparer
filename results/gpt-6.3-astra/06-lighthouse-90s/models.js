"use strict";
// Meshes use metres. The vertex stream holds position, normal, pigment and material.
function buildModels(upload){
  const rnd=generator(5179),range=(a,b)=>mix(a,b,rnd()), models={};
  let data=[],origin=zero,heading=0;
  const iron=0x293136, bronze=0xb77c3b, rust=0x813e29, slate=0x36444b, chalk=0xd4d2bf;
  function place(p=zero,a=0){origin=p;heading=a}
  function point([x,y,z]){
    return [origin[0]+cos(heading)*x-sin(heading)*z,origin[1]+y,origin[2]+sin(heading)*x+cos(heading)*z];
  }
  function save(name){
    models[name]=upload(new Float32Array(data));data=[];place();
  }
  function tri(a,b,c,col,m=0,n0,n1,n2){
    const p=point(a),q=point(b),r=point(c);
    const n=n0||unit(cross(sub(q,p),sub(r,p)));
    const rgb=[(col>>16)/255,((col>>8)&255)/255,(col&255)/255,m];
    data.push(...p,...n,...rgb,...q,...(n1||n),...rgb,...r,...(n2||n),...rgb);
  }
  function quad(a,b,c,d,col,m=0){tri(a,b,c,col,m);tri(a,c,d,col,m)}
  function box(center,size,col,m=0,a=0){
    const p=[];
    for(let i=0;i<8;i++){
      let x=size[0]*((i&1)-.5), y=size[1]*(((i>>1)&1)-.5), z=size[2]*((i>>2)-.5);
      p.push(add(center,[x*cos(a)-z*sin(a),y,z*cos(a)+x*sin(a)]));
    }
    for(let [i,j,k,l] of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])quad(p[i],p[j],p[k],p[l],col,m);
  }
  function rod(a,b,r,col,m=0,n=7,r2=r){
    const dir=unit(sub(b,a)),u=unit(cross(dir,Math.abs(dir[1])<.9?up:[1,0,0])),v=cross(dir,u);
    const off=t=>add(scale(u,cos(t)),scale(v,sin(t)));
    let q=u;
    for(let i=1;i<=n;i++){
      const s=off(TAU*i/n),a0=add(a,scale(q,r)),a1=add(a,scale(s,r)),b0=add(b,scale(q,r2)),b1=add(b,scale(s,r2));
      quad(a0,b0,b1,a1,col,m);
      if(r>.034){tri(a,a0,a1,col,m);tri(b,b0,b1,col,m)}
      q=s;
    }
  }
  function lathe(profile,col,m=0,n=48,flat=false){
    for(let h=1;h<profile.length;h++){
      const [y,r]=profile[h-1],[Y,R]=profile[h];
      const norm=a=>unit(radial(Y-y,a+heading,r-R));
      for(let j=0;j<n;j++){
        const a=j*TAU/n,b=(j+1)*TAU/n;
        const p=radial(r,a,y),q=radial(R,a,Y),s=radial(R,b,Y),t=radial(r,b,y);
        if(flat)quad(p,q,s,t,col,m);
        else {tri(p,q,s,col,m,norm(a),norm(a),norm(b));tri(p,s,t,col,m,norm(a),norm(b),norm(b))}
      }
    }
  }
  function rim(y,r,h,c,m=0,n=48){
    lathe([[y-h/2,r-.12],[y-h/2,r],[y+h/2,r],[y+h/2,r-.12]],c,m,n);
  }
  function fence(y,r,n,thick){
    for(let j=0;j<n;j++){
      let a=TAU*j/n;
      rod(radial(r,a,y),radial(r,a,y+1.08),thick,iron,0,6);
      for(let h of [.38,.71,1.05])rod(radial(r,a,y+h),radial(r,a+TAU/n,y+h),thick*(h>1?1:.55),iron,0,5);
    }
  }
  function windowFrame(y,r,a,w,h){
    place(zero,a);
    box([r,y,0],[.37,h+.3,w+.34],slate);
    box([r+.205,y,0],[.06,h,w],0x121c21,7);
    box([r+.22,y-h*.5-.09,0],[.42,.18,w+.54],0x988f81);
    box([r+.15,y+h*.5+.09,0],[.28,.16,w+.4],0xaaa396);
    box([r+.25,y,0],[.04,h,.058],iron);
    box([r+.25,y+.1,0],[.04,.063,w],iron);
    place();
  }
  // Mortared shaft, parapets and the cast-iron brackets under the gallery.
  lathe([[7,5.6],[9.6,5.6],[10,5.08],[10.6,5.08],[11.2,4.68],[29.5,2.99],[31.4,2.97]],chalk,1,80);
  for(const [y,r,h] of [[10.4,5.21,.22],[11,4.98,.17],[17,4.24,.14],[23.7,3.61,.13],[29.6,3.1,.23],[31.1,3.23,.28]])rim(y,r,h,0xaca89e,1);
  for(let j=0;j<5;j++)for(let y of [14,19.8,25.8,29]){
    if(j===1&&y===14)continue;
    windowFrame(y,4.65-(y-11)*.092,TAU*(j+.25)/5,y===29?.51:.76,y===29?.77:1.56);
  }
  windowFrame(11.15,4.89,1.57,1.65,3.45);
  for(let j=0;j<8;j++) box([0,9.52-j*.16,5.35+j*.37],[2.45,.32,.47],slate);
  for(let j=0;j<24;j++){
    let a=j*TAU/24;
    rod(radial(2.85,a,30),radial(4.15,a,32.08),.095,iron);
    rod(radial(3.05,a,31.39),radial(3.96,a,32.1),.073,iron);
    rod(radial(3.08,a,31.38),radial(3.08,a,32.02),.09,iron);
  }
  lathe([[31.46,3.04],[31.95,3.45],[32,4.19],[32.22,4.29],[32.39,4.29],[32.39,2.94],[34.53,2.94]],iron,0,48);
  rim(32.25,4.34,.09,rust);rim(32.52,3.01,.13,slate);rim(34.4,3.06,.21,iron);
  for(let j=0;j<24;j++){
    let a=j*TAU/24;place(zero,a);
    box([2.953,33.45,0],[.056,1.62,.65],0x414747);
    for(let h of [32.8,34.08])box([3.005,h,0],[.068,.072,.069],bronze,3);
  }
  place();fence(32.39,4.17,32,.044);
  // The lantern is open between the mullions. The optical assembly is modelled separately.
  for(let j=0;j<12;j++){
    let a=TAU*(j+.5)/12,b=a+TAU/12;
    rod(radial(2.84,a,34.42),radial(2.84,a,38.94),.088,iron,0,8);
    rod(radial(2.837,a,34.48),radial(2.837,b,38.89),.021,slate,0,5);
    for(const y of [34.53,38.77])rod(radial(2.84,a,y-.11),radial(2.84,a,y+.11),.155,bronze,3,8);
  }
  for(let y of [34.61,38.68,38.94])rim(y,2.95,.115,slate);
  lathe([[38.87,0],[38.87,3.28],[39.15,3.28],[39.27,2.97],[39.73,2.66],[40.4,1.93],[40.87,1.13],[41.1,.44],[41.21,.31]],0x744133,0,24,true);
  rim(39.13,3.33,.09,iron);
  for(let j=0;j<24;j++){
    let a=j*TAU/24;
    let path=[[39.14,3.29],[39.75,2.67],[40.42,1.95],[40.91,1.14],[41.2,.32]];
    for(let h=1;h<path.length;h++)rod(radial(path[h-1][1],a,path[h-1][0]),radial(path[h][1],a,path[h][0]),.035,iron,0,5);
  }
  lathe([[41,.42],[41.43,.42],[41.54,.55],[41.83,.23],[42.08,.11],[44.1,.05]],iron);
  rod([-.94,43.05,0],[.93,43.05,0],.052,bronze);
  tri([-1.4,43.05,0],[-.66,43.35,0],[-.66,42.75,0],bronze);
  quad([.62,43.09,0],[1.21,43.37,0],[1.21,42.78,0],[.62,43.01,0],bronze);
  // Lightning conductor and a maintenance ladder.
  for(let h=0;h<47;h++){
    const y=11.26+.445*h,r=4.94-.085*(y-11);
    rod([r,y,-.37],[r,y,.37],.035,iron,0,5);
  }
  for(let z of [-.37,.37])rod([4.96,11.1,z],[3.18,32.2,z],.057,iron);
  rod([-2.62,34.36,.12],[-2.64,43.08,.12],.048,slate);
  save('tower');

  lathe([[34.38,0],[34.4,2],[34.62,1.94],[34.81,1.43],[35,1.33],[35.13,1.17]],bronze,3);
  for(let j=-14;j<=14;j++){
    let y=36.6+j*.107,r=1.51-.34*pow(j/14,2);
    lathe([[y-.054,r-.067],[y-.038,r+.026],[y+.049,r],[y+.053,r-.065]],0x96cee1,4,64);
  }
  for(let h of [-1.57,-1.44,-.42,.42,1.44,1.57])rim(36.6+h,Math.abs(h)>1?1.34:1.57,.064,bronze,3);
  for(let j=0;j<8;j++){
    let a=j*TAU/8;
    rod(radial(1.33,a,34.99),radial(1.58,a,36.1),.038,bronze,3);
    rod(radial(1.58,a,36.1),radial(1.58,a,37.1),.038,bronze,3);
    rod(radial(1.58,a,37.1),radial(1.33,a,38.21),.038,bronze,3);
  }
  lathe([[38.17,1.11],[38.32,1.21],[38.37,.97],[38.94,.66]],iron);
  save('lens');
  // Filament close-up and porcelain sockets.
  for(let sign of [-1,1]){
    const y=36.6;
    lathe([[y+sign*.29,.086],[y+sign*.315,.126],[y+sign*.356,.126],[y+sign*.38,.22],[y+sign*.58,.25]],0xddcaa7,3);
    for(let j=0;j<6;j++)rim(y+sign*(.41+j*.031),.27,.017,bronze,3);
    rod([0,y+sign*.29,0],[0,y+sign*.183,0],.026,bronze,3,16);
    rod([0,y+sign*.183,0],[.062,y+sign*.173,0],.008,bronze,5);
    for(let a of [0,Math.PI]){
      rod(radial(.21,a,y+sign*.39),radial(.16,a,y+sign*.15),.009,bronze,3);
      rod(radial(.16,a,y+sign*.15),radial(.069,a,y+sign*.14),.005,bronze,3);
    }
  }
  for(let j=0;j<320;j++){
    const p=i=>radial(.062,TAU*i/32,36.427+.346*i/320);
    rod(p(j),p(j+1),.0082,0xae683d,5,6);
  }
  for(let i=0;i<32;i++){
    let a=TAU*i/32;
    rod(radial(1.67,a,35.6),radial(1.67,a,37.6),.018,iron,3);
  }
  for(let j=0;j<25;j++)rim(35.7+.071*j,1.684,.04,0x699bae,4);
  save('filament');

  function crag(center,r,h,n,col){
    const tilt=range(-.32,.18),offs=range(0,TAU);
    let prev;
    for(const [t,s] of [[-.34,1.14],[.51,.94],[.86,.74],[1,.42],[1.035,0]]){
      let layer=[];
      for(let j=0;j<n;j++){
        const a=TAU*j/n+offs;
        const p=radial(r*s*range(.77,1.22),a+range(-.1,.1),h*(t+s*range(-.12,.12)));
        p[0]+=tilt*h*t;p[2]*=.82;p[1]+=.12*p[0];
        layer.push(add(center,p));
      }
      if(prev)for(let j=0;j<n;j++){
        let b=(j+1)%n;
        quad(prev[j],layer[j],layer[b],prev[b],col,2);
      }
      prev=layer;
    }
  }
  crag([0,-2,0],21,10.6,32,0x303942);
  for(let j=0;j<210;j++){
    let a=range(0,TAU),s=range(.18,1.09),r=23*s*(1+.13*sin(5*a)+.12*sin(a*3));let p=radial(r,a,-2.2);p[2]*=.72;
    let h=(1.2-s)*8.1+range(1.6,5.9);
    if(s<.65)h=Math.min(10.64,h);
    crag(p,range(1.5,5.7),h,Math.floor(range(5,9)),[0x323940,0x46505a,0x3c433f,0x575554][j%4]);
  }
  for(let j=0;j<58;j++){
    const p=radial(range(22,38),range(0,TAU),-1.3);
    crag(p,range(.7,3.6),range(1.4,4.3),6,0x414850);
  }
  // Keeper's house, broken fence and overhead lines.
  place([-8.6,8.1,2.09],-.19);
  box([0,.55,0],[7.45,2.24,5.77],slate,2);
  box([0,2.3,0],[7,3.25,5.22],0xbfb9a5,1);
  for(let s of [-1,1]){
    quad([-3.97,3.81,2.97*s],[3.97,3.81,2.97*s],[3.97,5.81,0],[-3.97,5.81,0],0x683c32,0);
    tri([s*3.5,3.85,2.6],[s*3.5,3.85,-2.6],[s*3.5,5.81,0],chalk,1);
    rod([-3.97,3.8,2.97*s],[3.97,3.8,2.97*s],.095,iron);
    for(let x of [-2.3,0,2.3]){
      box([x,2.5,s*2.63],[1.12,1.56,.12],iron);
      box([x,2.5,s*2.7],[.91,1.37,.04],iron,7);
      box([x,2.5,s*2.73],[.07,1.37,.04],slate);
    }
  }
  box([-2.24,5.14,.65],[.78,3,.9],slate,1);box([-2.24,6.66,.65],[.96,.22,1.06],iron);
  place();
  let pole=[[-17,14.7,5.3],[-6,14.25,10.25],[5.5,14.8,9.8],[14,14.3,3.5]];
  for(const p of pole){
    rod(p,add(p,[.39,-10,0]),.12,iron);
    rod(add(p,[0,-.3,-1.05]),add(p,[0,-.3,1.05]),.086,iron);
    for(let j of [-1,1])rod(add(p,[0,-.4,.86*j]),add(p,[0,.1,.86*j]),.074,slate);
  }
  for(let h=1;h<pole.length;h++)for(let side of [-1,1]){
    const p=t=>add(lerp(pole[h-1],pole[h],t),[0,-(1-t)*t*(5.38+side*.81),.86*side]);
    for(let j=0;j<18;j++)rod(p(j/18),p((j+1)/18),.023,iron,0,4);
  }
  for(let j=0;j<25;j++){
    const p=i=>radial(9.6,.1+i*.126,9.1+.32*cos(i*.3));
    rod(p(j),add(p(j),[0,1.14,0]),.056,iron);
    if(j%9!==2)rod(add(p(j),[0,1,0]),add(p(j+1),[0,1,0]),.044,iron);
  }
  save('island');
  function gear(name,r,n,col){
    const p=(s,a,z)=>[r*s*cos(a),r*s*sin(a),z];
    function annulus(lo,hi,z1,z2,c){
      for(let j=0;j<96;j++){
        const a=j*TAU/96,b=(j+1)*TAU/96;
        quad(p(lo,a,z1),p(lo,b,z1),p(lo,b,z2),p(lo,a,z2),c,3);
        quad(p(hi,a,z1),p(hi,b,z1),p(hi,b,z2),p(hi,a,z2),c,3);
        quad(p(lo,a,z2),p(lo,b,z2),p(hi,b,z2),p(hi,a,z2),c,3);
        quad(p(lo,a,z1),p(lo,b,z1),p(hi,b,z1),p(hi,a,z1),c,3);
      }
    }
    annulus(.732,1-.032/r,-.088,.088,col);annulus(.715,.755,.088,.121,bronze);
    annulus(.87,.922,.087,.103,col);annulus(.16,.33,-.112,.133,col);
    for(let j=0;j<n;j++){
      let a=j*TAU/n,b=TAU/n;
      const path=z=>[p(1-.038/r,a-.29*b,z),p(1+.023/r,a-.174*b,z),p(1+.023/r,a+.174*b,z),p(1-.038/r,a+.29*b,z)];
      let l=path(-.073),h=path(.073);
      quad(...l,col,3);quad(...h,col,3);
      for(let i=0;i<3;i++)quad(l[i],h[i],h[i+1],l[i+1],col,3);
    }
    for(let j=0;j<8;j++){
      let a=j*TAU/8;
      for(let z of [-.054,.054])quad(p(.27,a-.36,z),p(.75,a-.083,z),p(.75,a+.083,z),p(.27,a+.36,z),col,3);
      for(let f of [-1,1])quad(p(.27,a-f*.36,-.054),p(.75,a-f*.083,-.054),p(.75,a-f*.083,.054),p(.27,a-f*.36,.054),col,3);
      rod(p(.806,a,.082),p(.806,a,.117),.036,iron,3,6);
      rod(p(.81,a+.39,.082),p(.81,a+.39,.096),.015,bronze,3,6);
    }
    for(let j=0;j<80;j++){
      let a=TAU*j/80,b=a+.004;
      quad(p(.846,a,.089),p(.87,a,.089),p(.87,b,.089),p(.846,b,.089),0x27190e);
    }
    annulus(.34,.36,.051,.069,0x513526);
    rod([0,0,-.77],[0,0,.157],.196*r,iron,3,32);
    rod([0,0,.156],[0,0,.22],.145*r,bronze,3,6);
    rod([0,0,.22],[0,0,.24],.084*r,iron,3,16);
    save(name);
  }
  gear('mainGear',.84,40,0xb88447);gear('pinion',.42,20,0xd1aa6c);
  box([0,0,-.79],[15,11,.25],0x3a444b,0);
  for(let j=0;j<21;j++){
    let x=(j-10)*.31;
    rod([x,-4,-.55],[x,4,-.55],range(.035,.12),j%4?iron:bronze,3,12);
    for(let y of [-.98,1.17])rod([x,y,-.55],[x,y+.15,-.55],.148,slate,3,8);
  }
  for(let y of [-1.17,1.21]){
    box([.3,y,-.03],[8,.27,.42],iron,3);
    for(let j=-9;j<10;j++)rod([j*.31,y,.18],[j*.31,y,.243],.071,bronze,3,6);
  }
  for(let j=0;j<12;j++){
    let x=-1.8+j*.34;
    rod([x,1,-.23],[x,2,-.23],.015,bronze,3,6);
  }
  save('works');

  lathe([[-1,3.66],[20.2,3.66]],0xb8af96,1,72);
  for(let j=0;j<99;j++){
    const a=j*TAU/25,y=.192*j;
    const p=(t,r,h)=>radial(r,a+t*TAU/25,y+h);
    quad(p(0,1.44,0),p(1,1.44,0),p(1,3.67,0),p(0,3.67,0),0x544a3e,0);
    quad(p(0,1.44,0),p(1,1.44,0),p(1,1.44,-.19),p(0,1.44,-.19),slate);
    rod(p(0,1.49,.03),p(1,1.49,.03),.049,bronze,3);
    rod(p(0,1.51,0),p(0,1.51,1.02),.035,iron,3,6);
    rod(p(0,1.51,1.02),p(1,1.51,1.212),.072,bronze,3);
    rod(p(0,1.48,-.18),p(.56,3.61,-.7),.092,iron);
    if(j%8===1){
      place(zero,a+.75);
      box([3.55,y+1.77,0],[.14,2.41,1.13],iron);
      box([3.47,y+1.77,0],[.05,2.24,1],0xbce0ed,8);
      box([3.42,y+1.77,0],[.08,2.24,.06],slate);
      for(let h of [1.4,2.15])box([3.42,y+h,0],[.07,.07,1],slate);
      place();
    }
  }
  lathe([[19.07,3.65],[19.07,1.38],[19.33,1.38]],iron);
  lathe([[19.7,0],[19.7,1.88]],0xa8cfea,8);
  for(let a=0;a<Math.PI;a+=Math.PI/4)rod(radial(1.44,a,19.22),radial(-1.44,a,19.22),.044,slate);
  rim(19.15,1.37,.16,bronze,3);
  for(let j=0;j<4;j++)rod(radial(.33,j*TAU/4,-1),radial(.33,j*TAU/4,19.45),j?.017:.039,iron,3);
  save('stairs');

  // A trawler with a raised bow, deckhouse, wheelhouse, aerials and rigging.
  const hull=[[-13,2.9,2.8],[-10,3.5,2.65],[-1,3.65,2.74],[6,3.32,3.33],[11,2.3,4.45],[15,.08,5.56]];
  for(let j=1;j<hull.length;j++){
    const [x,z,y]=hull[j-1],[X,Z,Y]=hull[j];
    for(let s of [-1,1]){
      quad([x,y,s*z],[X,Y,s*Z],[X*.86,-2,s*Z*.6],[x*.86,-2,s*z*.6],0x27363b);
      rod([x,y,s*z],[X,Y,s*Z],.144,0x8f4a31);
      rod([x,y+.78,s*z],[X,Y+.78,s*Z],.045,iron);
      for(let t of [0,.25,.5,.75]){
        const p=lerp([x,y,s*z],[X,Y,s*Z],t);rod(p,add(p,[0,.78,0]),.045,iron);
      }
    }
    quad([x,y,z],[X,Y,Z],[X,Y,-Z],[x,y,-z],slate);
  }
  box([-2,4,0],[10,3.6,5.05],0x9c9c89);
  box([-.74,6.78,0],[5.62,2.5,4.43],0xb9c4b6);
  box([-.74,8.09,0],[6.12,.32,5.1],iron);
  box([-5.46,6.68,0],[1.68,2.74,2.5],rust);
  box([-5.46,8.16,0],[1.79,.56,2.58],iron);
  for(let side of [-1,1]){
    for(let j=0;j<5;j++)box([-2.88+j*1.04,7.02,side*2.24],[.88,1.05,.068],0x61341c,9);
    for(let j=0;j<6;j++)box([-5.8+j*1.52,4.43,side*2.55],[.72,.68,.1],0x452e26,9);
  }
  rod([.3,8.17,0],[.3,15.4,0],.17,iron,0,8,.085);
  rod([-.2,8.17,0],[-3.5,13,0],.093,iron);
  rod([-2.55,12.25,0],[3.04,12.25,0],.091,iron);
  rod([7,3,0],[7.5,9.54,0],.13,iron);
  for(let p of [[7.5,9.54,0],[-11,2.6,2],[-10,3,-2],[-3.5,13,0],[12,5,0],[3,8,2]]){
    rod([.3,14,0],p,.035,iron,0,4);
  }
  rod([.3,10.77,1.9],[.3,10.77,2.66],.43,bronze,3,16);
  rod([.3,10.77,2.66],[.3,10.77,2.78],.35,chalk,10,16);
  rod([.3,15.35,0],[.3,15.63,0],.142,rust,9,8);
  save('ship');
  return models;
}
