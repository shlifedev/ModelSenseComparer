'use strict';
const W=2048,H=1024,N=W*H, map=new Uint32Array(core.memory.buffer,core.grid(),N);
const [AIR,SAND,WATER,OIL,LAVA,ACID,STEAM,SMOKE,FIRE,WOOD,ICE,POWDER,METAL,VENOM,MOSS,ROCK,WALL,EMBER,CRYSTAL]=Array.from({length:19},(_,i)=>i);
const materials=[
// name, main color, motion (static, powder, fluid, gas, reactive), density, lifetime, viscosity mask, decay product
 ['지우개','101125',0,0],['모래','edb76b',1,9],['물','209ee6',2,5],
 ['기름','754884',2,3],['용암','ff541c',2,8,0,3],['산','b4ef32',2,6],
 ['증기','b2e8f3',3,2,165,0,WATER],['연기','72678b',3,1,104],['불','ff9226',3,1,31,0,SMOKE],
 ['나무','a45636',0,99],['얼음','7de5ff',0,99],['화약','998993',1,8],
 ['금속','a2aece',0,99],['독','c846de',2,4],['이끼','72d455',4,99],
 ['돌','4b4b6b',0,99],['기반암','302a46',0,99],['불씨','ff5117',4,99,80,0,FIRE],['수정','cd72ff',0,99]
];
materials.forEach((m,i)=>core.define(i,...m.slice(2)));
// A + B -> C + D, probability in 256ths, optional blast event.
const rules=[
 [WATER,LAVA,STEAM,ROCK,256],[LAVA,WATER,ROCK,STEAM,256],
 [FIRE,WATER,STEAM,WATER,256],[WATER,EMBER,STEAM,SMOKE,256],
 [WATER,ACID,WATER,WATER,9],[WATER,VENOM,VENOM,VENOM,7],
 [WATER,MOSS,MOSS,MOSS,2],[MOSS,WOOD,MOSS,MOSS,1],
 [ACID,METAL,STEAM,AIR,20],[ACID,ROCK,SMOKE,AIR,12],[ACID,WOOD,ACID,SMOKE,28],
 [ACID,ICE,WATER,WATER,40],[ACID,MOSS,ACID,SMOKE,62],[ACID,CRYSTAL,VENOM,STEAM,50],
 [LAVA,SAND,LAVA,CRYSTAL,10],[LAVA,METAL,LAVA,LAVA,3],[LAVA,ACID,ROCK,SMOKE,120],
 ...[FIRE,LAVA,EMBER].flatMap(h=>[
   [h,WOOD,h,EMBER,13],[h,OIL,h,FIRE,138],[h,MOSS,h,FIRE,38],
   [h,POWDER,h,FIRE,256,1],[h,VENOM,h,FIRE,21],[h,ICE,h,WATER,105]
 ]),
 [EMBER,AIR,EMBER,FIRE,28],[FIRE,SMOKE,FIRE,FIRE,2]
];
rules.forEach(r=>core.rule(...r));
const clamp=(v,min,max)=>v<min?min:v>max?max:v;
const at=(x,y)=>(y|0)*W+(x|0), type=p=>map[p]&255;
const solid=m=>m===ROCK||m===WOOD||m===ICE||m===WALL||m===METAL||m===CRYSTAL;
const hard=m=>solid(m)||m===SAND||m===POWDER||m===MOSS||m===EMBER;
const liquid=m=>m===WATER||m===LAVA||m===VENOM||m===ACID||m===OIL;
function hash(x,y=0){
 let h=Math.imul(x,1597334677)^Math.imul(y,3812015801);
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);return (h^(h>>>16))>>>0;
}
const rand=(x,y)=>hash(x,y)/4294967296;
function rng(seed){return ()=>rand(++seed,421);}
function rect(x,y,w,h,m){
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)map[at(i,j)]=m?m|(hash(i,j)&0xff00):0;
}
function disc(x,y,r,op){
 let rr=r*r;
 for(let j=Math.max(1,Math.floor(y-r));j<=Math.min(H-2,y+r);j++)
 for(let i=Math.max(1,Math.floor(x-r));i<=Math.min(W-2,x+r);i++)
 if((i-x)**2+(j-y)**2<=rr)op(at(i,j),i,j);
}
function fill(x,y,r,m,replace=false){
 disc(x,y,r,p=>{if(replace||!type(p)||materials[type(p)][2]===3)core.change(p,m);});
}
function clearWorld(seed){
 core.init(seed);
 rect(0,0,W,2,WALL);rect(0,H-2,W,2,WALL);rect(0,0,2,H,WALL);rect(W-2,0,2,H,WALL);
 bodies.length=0;seeds.length=0;occupied.fill(0);
}
const cuts=new Uint32Array(core.memory.buffer,core.broken(),32768);
const blasts=new Uint32Array(core.memory.buffer,core.blasts(),4096);
const bodies=[],seeds=[],neighbors=[-1,1,-W,W], occupied=new Uint8Array(N),seen=new Uint32Array(N),queue=new Int32Array(N);
let generation=0;
// A cut invalidates support for its four neighbours. Search only up to the first foundation.
function detach(){
 let n=core.getCuts();
 for(let i=0;i<n;i++){seeds.push(cuts[i]);for(const d of neighbors)seeds.push(cuts[i]+d);}
 if(!seeds.length)return;
 let tag=++generation, supported=(tag|0x80000000)>>>0;
 for(const p of seeds){
   if(!solid(type(p))||type(p)===WALL||occupied[p]||seen[p]===tag||seen[p]===supported)continue;
   let count=1,anchored=false;queue[0]=p;seen[p]=tag;
   for(let i=0;i<count&&!anchored;i++){
     let a=queue[i];
     for(let d of neighbors){
       let q=a+d;
       if(occupied[q])continue;
       if(type(q)===WALL||seen[q]===supported){anchored=true;break;}
       if(seen[q]!==tag&&solid(type(q))){seen[q]=tag;queue[count++]=q;}
     }
   }
   if(anchored){
     // Adjacent roots in this pass also have a path to bedrock.
     for(let i=0;i<count;i++)seen[queue[i]]=supported;
     continue;
   }
   const pixels=[];
   for(let i=0;i<count;i++){
     const q=queue[i];pixels.push([q%W,q>>11,map[q]]);map[q]=0;core.touch(q);
   }
   const piece=body(pixels);
   raster(piece,piece.x,piece.y,piece.angle,true);bodies.push(piece);
 }
 seeds.length=0;
}
function body(pixels,prev){
 let x=0,y=0;
 for(const pt of pixels){x+=pt[0];y+=pt[1];}
 x/=pixels.length;y/=pixels.length;
 let lut=new Map(),radius=0;
 const ox=Math.round(x),oy=Math.round(y);
 for(const pt of pixels){
   pt[0]-=ox;pt[1]-=oy;lut.set(pt[0]+pt[1]*8192,pt);
   radius=Math.max(radius,Math.hypot(pt[0],pt[1]));
 }
 let c=prev?Math.cos(prev.angle):1,s=prev?Math.sin(prev.angle):0;
 return {pixels,lut,radius:Math.ceil(radius)+1,x:prev?prev.x+c*ox-s*oy:ox,y:prev?prev.y+s*ox+c*oy:oy,
 vx:prev?.vx||0,vy:prev?.vy||0,angle:prev?.angle||0,spin:prev?.spin||0,stamps:[],rest:0};
}
function splitBody(b){
 const left=b.lut;
 while(left.size){
   const root=left.keys().next().value, group=[left.get(root)];left.delete(root);
   for(let i=0;i<group.length;i++){
     const p=group[i][0]+group[i][1]*8192;
     for(const d of [-1,1,-8192,8192])if(left.has(p+d)){group.push(left.get(p+d));left.delete(p+d);}
   }
   const piece=body(group,b);
   raster(piece,piece.x,piece.y,piece.angle,true);bodies.push(piece);
 }
}
function raster(b,x,y,a,draw){
 const c=Math.cos(a),s=Math.sin(a),r=b.radius,ix=Math.round(x),iy=Math.round(y);
 let hit=0,contact=0;
 function sample(i,j,pt){
   let p=at(ix+i,iy+j);
   if((hard(type(p))&&type(p)!==EMBER)||ix+i<=1||ix+i>=W-2||iy+j<=1||iy+j>=H-2){
     hit++;contact+=i;return;
   }
   if(draw){
     // Displace liquid upwards; keep it in the same column if possible.
     if(liquid(type(p))||type(p)===STEAM||type(p)===EMBER){
       let q=p-W;
       while(q>=W&&type(q))q-=W;
       if(q>=W){map[q]=map[p];core.touch(q);}
     }
     b.stamps.push([p,pt]);occupied[p]=1;map[p]=pt[2];core.touch(p);
   }
 }
 if(Math.abs(a)<0.0001){
   for(let t of b.pixels)sample(t[0],t[1],t);
 }else if(r*r>12*b.pixels.length){
   const used=new Set();
   for(let t of b.pixels){
     let i=Math.round(t[0]*c-t[1]*s),j=Math.round(t[0]*s+t[1]*c),index=i+8192*j;
     if(!used.has(index)){sample(i,j,t);used.add(index);}
   }
 }else{
   for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
     let t=b.lut.get(Math.round(i*c+j*s)+8192*Math.round(j*c-i*s));
     if(t)sample(i,j,t);
   }
 }
 return hit?contact/hit:null;
}
function rigidTick(){
 // Leave settled bodies stamped so they continue reacting in the cellular automaton.
 for(let i=bodies.length-1;i>=0;i--){
   const b=bodies[i];let dirty=false;
   for(const [p,t] of b.stamps)if(type(p)!==(t[2]&255)){
     b.lut.delete(t[0]+t[1]*8192);dirty=true;
   }
   if(!dirty&&b.rest>10){
     let supported=false;
     for(let [p] of b.stamps)if(hard(type(p+W))&&!b.footprint.has(p+W)){supported=true;break;}
     if(supported)continue;
     b.rest=0;
   }
   for(const [p,t] of b.stamps){
     occupied[p]=0;
     if(type(p)===(t[2]&255)){map[p]=0;core.touch(p);}
   }
   b.stamps.length=0;
   if(dirty){bodies.splice(i,1);splitBody(b);continue;}
   b.vy=Math.min(b.vy+.12,3.5);
   let steps=Math.ceil(Math.max(Math.abs(b.vy),Math.abs(b.vx),Math.abs(b.spin*b.radius),1)),ground=false;
   for(let j=0;j<steps;j++){
     const nx=b.x+b.vx/steps,ny=b.y+b.vy/steps,na=b.angle+b.spin/steps;
     if(b.vx && raster(b,nx,b.y,b.angle,false)===null)b.x=nx;else b.vx*=-.2;
     let contact=raster(b,b.x,ny,b.angle,false);
     if(contact===null)b.y=ny;
     else{
       ground=true;
       const arm=contact/b.radius;
       b.spin=clamp((b.spin-arm*b.vy/b.radius)*.78,-.09,.09);
       b.vx=b.vx*.72+b.spin*b.radius*.32;b.vy=Math.abs(b.vy)>.85?-b.vy*.19:0;
     }
     if(b.spin){
       if(raster(b,b.x,b.y,na,false)===null)b.angle=na;
       else if(ground&&raster(b,b.x,b.y-1,na,false)===null){b.y--;b.angle=na;b.spin*=.8;}
       else b.spin*=-.18;
     }
   }
   raster(b,b.x,b.y,b.angle,true);
   b.rest=ground&&Math.abs(b.vx)+Math.abs(b.spin)*b.radius<.14?b.rest+1:0;
   if(b.rest===11)b.footprint=new Set(b.stamps.map(t=>t[0]));
 }
 detach();
}
