const $=s=>document.querySelector(s),canvas=$('#world'),ctx=canvas.getContext('2d',{alpha:false});
let g=ctx,V=480,T=270,cx=0,cy=0,frame=0,artZone=-1;
function surface(w,h){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;
}
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);}
function dot(x,y,c){box(x,y,1,1,c);}
function line(x,y,u,v,c){
 let n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v)))||1;
 g.fillStyle=c;
 for(let i=0;i<=n;i++)g.fillRect(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),1,1);
}
function poly(points,c){
 g.fillStyle=c;g.beginPath();for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);g.closePath();g.fill();
}
function circle(x,y,r,c){
 for(let j=-r;j<=r;j++){let i=Math.floor(Math.sqrt(r*r-j*j));box(x-i,y+j,i*2+1,1,c);}
}
function ring(x,y,r,c){
 let count=Math.ceil(r*7);
 for(let i=0;i<count;i++){let a=i/count*Math.PI*2;dot(x+r*Math.cos(a),y+r*Math.sin(a),c);}
}
function shine(x,y,c,s=2){box(x-s,y,s*2+1,1,c);box(x,y-s,1,s*2+1,c);dot(x,y,'#fffbe6');}
function gradient(x,y,w,h,stops){
 let f=g.createLinearGradient(0,y,0,y+h);
 stops.forEach(([i,c])=>f.addColorStop(i,c));box(x,y,w,h,f);
}
function halo(x,y,r,c){
 const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,c);f.addColorStop(1,'transparent');box(x-r,y-r,r*2,r*2,f);
}
const back=surface(1,1),ruins=surface(1,1),skyColors=[
 ['#11132e','#254768','#469ca2','#142143','#89ffe7','#223655','#192541','#12162f'],
 ['#201636','#334577','#65b5da','#282753','#c9fdff','#364a82','#202d54','#171737'],
 ['#22102b','#702c52','#db6350','#411c42','#ffd77a','#751f39','#481635','#231331']
];
function backdrop(z){
 artZone=z;
 let col=skyColors[z],rnd=rng(308);
 back.width=V+80;back.height=T+64;g=back.getContext('2d');
 let w=back.width,h=back.height,mid=Math.floor(w*.536),horizon=Math.floor(h*.608);
 gradient(0,0,w,h,[[0,col[0]],[.28,col[1]],[.57,col[2]],[.84,col[3]],[1,col[0]]]);
 halo(mid,115,160,col[4]+'70');
 for(let layer=0;layer<3;layer++){
   const c=col[5+layer];
   for(let x=-25;x<w;){
     let wide=Math.round(14+rnd()*38)+layer*15,y=Math.round(horizon+(rnd()-.5)*74+layer*28);
     if(layer===2&&Math.abs(x-mid)<92)y+=44;
     box(x,y,wide,h-y,c);
     for(let j=0;j<wide;j+=3)box(x+j,y-Math.round(rnd()*12),3,15,c);
     for(let i=0;i<wide*.65;i++){
       let a=x+rnd()*wide,b=y-rnd()*19;
       box(a,b,1,25,c);line(a-2,b+6,a,b+1,c);line(a,b+6,a+3,b+2,c);
     }
     if(layer===0){
       let py=y-Math.floor(26+rnd()*54);
       box(x+5,py,9,y-py,c);box(x+3,py,13,4,c);box(x+4,py-3,11,2,c);
       box(x+7,py+4,1,y-py,col[2]+'49');
       line(x+9,py,x+9,py-19,c);line(x+9,py-19,x+13,py-18,c);
     }
     x+=wide;
   }
   if(layer!==2)gradient(0,0,w,h,[[0,'transparent'],[.51,col[2]+'49'],[.66,col[4]+'48'],[.9,'transparent']]);
 }
 // High broken aqueduct, distant columns with fluted shafts.
 function tower(x,y,width,c){
   box(x,y,width,h-y,c);
   for(let i=0;i<4;i++)box(x-5+i,y+i*3,width+10-i*2,2,c);
   box(x+2,y+13,2,h-y,col[2]+'47');box(x+6,y+13,1,h-y,col[2]+'38');
   box(x+width-4,y+13,3,h-y,col[0]+'55');
   for(let i=y+18;i<h;i+=17){
     box(x,i,width,1,col[0]+'88');box(x,i+1,width,1,col[2]+'30');
     let a=hash(x,i);
     if(a%3===1){
       let v=x+a%width;
       line(v,i,v-2,i+4,col[0]+'7f');line(v-2,i+4,v+1,i+6,col[0]+'66');line(v+1,i+6,v-3,i+9,col[0]+'66');
     }
     if(a%4===2)box(x+width-3,i-5,3,3,col[2]+'37');
   }
   if(width>=20){
     for(let i of [y+10,y+43]){
       box(x-2,i,width+4,5,c);box(x-2,i,width+4,1,col[2]+'64');box(x-2,i+4,width+4,1,col[0]+'92');
       box(x,i+1,3,3,col[2]+'45');
     }
     const mx=x+Math.round(width/2);
     for(let sign of [-1,1]){
       line(mx,y+18,mx+sign*4,y+24,col[2]+'80');line(mx+sign*4,y+24,mx,y+30,col[2]+'87');
     }
     line(mx,y+22,mx,y+38,col[2]+'99');
   }
   for(let i=0;i<width;i+=3)box(x+i,y-~~(rnd()*6),3,8,c);
 }
 function arch(x,y,width,r,c){
   for(let i=0;i<width;i++){
     const b=Math.round(r*(1-Math.sqrt(Math.max(0,1-(i/width*2-1)**2))));
     box(x+i,y,1,b+9,c);box(x+i,y+b+8,1,1,col[2]+'50');
   }
 }
 for(let x=0;x<w;x+=72){
   tower(x,horizon-9,11,col[5]);arch(x+11,horizon-8,61,41,col[5]);
   box(x,horizon-9,72,2,col[2]+'99');
   for(let i=0;i<12;i++)box(x+~~(rnd()*72),horizon-12,3,4,col[5]);
 }
 gradient(0,0,w,h,[[0,'transparent'],[.56,'transparent'],[.73,col[3]+'8f'],[1,col[0]]]);
 for(let i of [-1,1]){
   let x=mid+i*109-10;
   tower(x,horizon-(i<0?113:86),21,col[5]);
   tower(mid+i*150-14,horizon-169,29,col[6]);
   tower(mid+i*199-21,0,42,col[7]);
   let start=x+(i<0?21:0);
   for(let j=0;j<45;j++){
     let v=start+i*7+(rnd()-.5)*33,base=horizon-(i<0?113:86);
     box(v,base-rnd()*6,1,6,col[5]);
     if(j%7===0)vine(v,base,7+~~(rnd()*26),j,true);
   }
   for(let j=0;j<32;j++){
     let v=i<0?j:-j;
     box(start+v,horizon-(i<0?113:86),1,Math.floor((32-j)**2*.04+1+rnd()*6),col[5]);
   }
 }
 // The central relic is etched in the distance.
 let sy=horizon-72,sc=col[4];
 halo(mid,sy,56,sc+'34');
 for(let r of [35,32,24])ring(mid,sy,r,sc+(r===32?'55':'92'));
 for(let i=0;i<24;i++){
   const a=i*Math.PI/12,s=Math.sin(a),co=Math.cos(a);
   line(mid+s*29,sy+co*29,mid+s*(i%3?31:38),sy+co*(i%3?31:38),sc+'a8');
   if(i%3===0)circle(mid+s*35,sy+co*35,1,sc);
 }
 for(let s of [-1,1]){
   for(let t of [-1,1]){
     line(mid,sy+s*26,mid+t*15,sy,sc+'bd');line(mid+t*15,sy,mid,sy+s*11,sc+'c4');
     line(mid,sy+s*17,mid+t*6,sy,sc);
   }
 }
 poly([mid,sy-11,mid+3,sy,mid,sy+11,mid-3,sy],sc);
 shine(mid,sy,'#fff7bc',2);
 for(let i=0;i<14;i++){
   let x=mid+Math.floor(rnd()*137)-33,slant=83+Math.floor(rnd()*30),th=2+Math.floor(rnd()**3*29);
   poly([x,0,x+th,0,x+th-slant,h*.76,x-slant-4,h*.76],col[4]+'0d');
 }
 for(let i=0;i<170;i++)dot(rnd()*w,rnd()*h,col[4]+(rnd()<.2?'bf':'70'));
 gradient(0,0,w,h,[[0,col[0]+'af'],[.33,'transparent'],[.61,'transparent'],[.92,col[0]+'ce'],[1,col[0]]]);
 ruins.width=w+280;ruins.height=h;g=ruins.getContext('2d');
 for(let i=0;i<9;i++){
   let x=32+i*99;if(Math.abs(x-mid-140)<94)continue;
   let y=horizon-90+Math.round(rnd()*56);
   tower(x,y,26,col[7]);
   box(x-5,y+6,36,1,col[5]);
   for(let a=0;a<7;a++)vine(x+~~(rnd()*30),y,10+~~(rnd()*40),i*7+a,true);
 }
 g=ctx;
}
function drawBackground(z){
 if(z!==artZone)backdrop(z);
 let dx=cx-205+Math.floor(V*.36),dy=cy-300+Math.round(T*.61);
 g.drawImage(back,-40-Math.round(32*Math.sin(dx/530)),-32-clamp(Math.round(dy*.1),-30,31));
 g.globalAlpha=.62;g.drawImage(ruins,-180-Math.round(130*Math.sin(dx/350)),-32-clamp(Math.round(dy*.17),-30,32));g.globalAlpha=1;
}
const rgb=s=>parseInt(s.substring(1),16), rgba=n=>(0xff000000|((n&255)<<16)|(n&65280)|(n>>16))>>>0;
function tint(c,b){
 let n=rgb(c);
 return rgba((clamp((n>>16)+b,0,255)<<16)|(clamp(((n>>8)&255)+b,0,255)<<8)|clamp((n&255)+b,0,255));
}
const colors=materials.map(m=>Array.from({length:32},(_,i)=>tint('#'+m[1],i-16)));
const geology=[
 ['#100d21','#141128','#191633','#201c3b','#27254b','#343459','#425070','#477779'],
 ['#0c1128','#161a34','#171f43','#232d58','#324170','#466095','#5884ae','#82bbce'],
 ['#150c20','#1b0e23','#241329','#331a33','#42223e','#622f47','#963f46','#c76658']
].map(a=>a.map(c=>Array.from({length:13},(_,i)=>tint(c,i-6))));
const stoneTex=new Int8Array(65536);
for(let j=0;j<256;j++)for(let i=0;i<256;i++){
 let closest=999,next=999,v=0,ry=0;
 for(let a=(i>>4)-1;a<=(i>>4)+1;a++)for(let b=(j>>4)-1;b<=(j>>4)+1;b++){
   let h=hash(a&15,b&15),x=i-a*16-2-(h%13),y=j-b*16-2-((h>>6)%13),d=x*x+y*y;
   if(d<closest){next=closest;closest=d;v=(h>>12)&3;ry=y;}else if(d<next)next=d;
 }
 stoneTex[j*256+i]=next-closest<17?-5:v+(ry<-3?2:0)+(ry<-4&&next-closest<53?4:0);
}
let terrainCanvas=surface(1,1),terrainCtx,im,pixels,lightCanvas=surface(1,1),lightCtx,glow,lights=[];
function resize(){
 let ratio=innerWidth/innerHeight;
 V=Math.round(clamp(270*ratio,320,570));T=Math.round(V/ratio);
 if(T>550){T=550;V=Math.round(T*ratio);}
 canvas.width=V;canvas.height=T;ctx.imageSmoothingEnabled=false;artZone=-1;
 terrainCanvas.width=V;terrainCanvas.height=T;terrainCtx=terrainCanvas.getContext('2d');im=terrainCtx.createImageData(V,T);pixels=new Uint32Array(im.data.buffer);
 lightCanvas.width=Math.ceil(V/2);lightCanvas.height=Math.ceil(T/2);lightCtx=lightCanvas.getContext('2d');glow=lightCtx.createImageData(lightCanvas.width,lightCanvas.height);
}
const lamps=new Uint8Array(1600);
function terrain(){
 pixels.fill(0);lamps.fill(0);
 for(let j=0;j<T;j++){
   let y=j+cy,p=at(cx,y);
   for(let i=0;i<V;i++,p++){
     let m=map[p]&255;if(!m)continue;
     let x=cx+i,grain=(map[p]>>8)&255,n=(grain&15)-8,c;
     if(m===ROCK||m===WALL){
       let z=zone(x),t=stoneTex[(y&255)*256+(x&255)],dist=0;
       if(m===ROCK){
         const a=type(p-W),b=type(p-1),d=type(p+1);
         if(!solid(a)||!solid(b)||!solid(d)||!solid(type(p+W)))dist=6;
         else if(!solid(type(p-W*3))||!solid(type(p-2))||!solid(type(p+2))||!solid(type(p+2*W)))dist=5;
         else if(!solid(type(p-W*7))||!solid(type(p-5))||!solid(type(p+5))||!solid(type(p+W*4)))dist=4;
         else if(!solid(type(p-W*13))||!solid(type(p-11))||!solid(type(p+11))||!solid(type(p+9*W)))dist=3;
         else if(!solid(type(p-W*19))||!solid(type(p-16))||!solid(type(p+16))||!solid(type(p+16*W)))dist=2;
         else dist=1;
       }
       c=geology[z][clamp(dist+(t>6?1:0)-(t<0?2:0),0,7)][clamp(4+t+(grain&3),0,12)];
     }else if(m===WATER){
       let top=type(p-W)!==m,surf=type(p-W*3)!==m;
       let wave=Math.sin(x*.17+frame*.04)+Math.cos((x+y)*.32-frame*.05);
       c=top?(wave<0?0xfffffc92:0xffffd044):surf?0xffefad19:
       type(p-W*9)!==m?0xf0dd8413:type(p-W*16)!==m?0xf8bd5916:0xfc92391f;
       if(!top&&wave>1.46&&y%4===0)c=0xffefa932;
       if(playing&&((x>=328&&x<341&&y>=344&&y<362)||(x>=1237&&x<1248&&y>=457&&y<478))){
         let depth=y-(x<1000?344:457);
         if(depth<3)c=depth===0?0xfffff884:0xffffd02a;
         else if(depth<9)c=0xffdd8413;
         else if(depth<16)c=0xffbd5916;
       }
       if(playing&&((x>=328&&x<341&&y<344)||(x>=1237&&x<1248&&y<457))){
         const streak=(hash(x,3)%37+y-(frame%37)+37)%37;
         c=streak<7?0xfffaffab:x%3===0?0xffe0a42b:0xffefcf44;
       }
     }else if(m===FIRE||m===LAVA||m===EMBER){
       const a=(map[p]>>16)&255;
       c=m===FIRE?(a>15?0xff85ffff:a>9?0xff27baff:0xe61953ff):m===LAVA?(type(p-W)!==m||grain>212?0xff48eaff:grain<92?0xff143cef:0xff106bff):0xff1539ed;
     }else if(m===WOOD){
       c=colors[m][clamp(13+n+(y%4===1?-13:0)+(grain%23===0?9:0),0,31)];
     }else if(m===MOSS)c=grain%3?0xff4cbb64:0xff61f2aa;
     else if(m===ICE)c=grain>247||(x+y)%18===0?0xffffffee:0xffefb653;
     else if(m===STEAM||m===SMOKE)c=(colors[m][16+n]&0xffffff)|(m===STEAM?0x98000000:0xaf000000);
     else c=colors[m][(grain&15)+(type(p-W)!==m?16:5)];
     pixels[j*V+i]=c;
     if(m===FIRE||m===LAVA||m===EMBER||m===ACID||m===VENOM){
       let index=(j>>4)*40+(i>>4);
       if(!lamps[index]&&(m!==LAVA||type(p-W)!==LAVA)){
         lamps[index]=1;
         if(m===ACID||m===VENOM)light(x,y,17,m===ACID?[42,62,3]:[56,7,56]);
         else light(x,y,m===LAVA?38:24,[106,40,5]);
       }
     }
   }
 }
 terrainCtx.putImageData(im,0,0);g.drawImage(terrainCanvas,cx,cy);
}
function light(x,y,r,c){
 if(x+r<cx||x-r>cx+V||y+r<cy||y-r>cy+T)return;
 lights.push([Math.round(x-cx),Math.round(y-cy),r,c]);
}
function illuminate(){
 let d=glow.data,w=lightCanvas.width,h=lightCanvas.height;d.fill(0);
 // Evaluate visibility on a half-resolution grid. Stop at the first opaque surface.
 for(let [lx,ly,r,col] of lights){
   let x0=Math.max(0,(lx-r)>>1),x1=Math.min(w-1,(lx+r)>>1),y0=Math.max(0,(ly-r)>>1),y1=Math.min(h-1,(ly+r)>>1);
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     let u=x*2-lx,v=y*2-ly,ds=u*u+v*v;
     if(ds>=r*r)continue;
     let n=Math.max(Math.abs(u),Math.abs(v)),a=1-Math.sqrt(ds)/r,k=a*a;
     for(let t=1;t<n-1;t++){
       let m=type(at(cx+lx+.5+u*t/n,cy+ly+.5+v*t/n));
       if(solid(m)&&m!==ICE&&m!==CRYSTAL){k=0;break;}
     }
     if(!k)continue;
     let p=(y*w+x)*4;d[p]+=col[0]*k;d[p+1]+=col[1]*k;d[p+2]+=col[2]*k;d[p+3]=255;
   }
 }
 lightCtx.putImageData(glow,0,0);g.globalCompositeOperation='lighter';g.imageSmoothingEnabled=true;g.drawImage(lightCanvas,0,0,w*2,h*2);
 g.imageSmoothingEnabled=false;g.globalCompositeOperation='source-over';lights.length=0;
}
function vine(x,y,len,id,far=false){
 let z=zone(x),a=far?'#162941':['#122c36','#272e59','#3a172d'][z],
 b=far?'#19324e':['#206557','#3961a3','#863645'][z],c=far?'#193555':['#41aa79','#79bfe6','#f87847'][z];
 for(let j=0;j<len;j++){
   let h=hash(id,j),dx=Math.round(Math.sin(j*.21+id)*1.4);
   dot(x+dx,y+j,a);
   if(h%4===1){
     let s=h&16?1:-1;
     line(x+dx,y+j,x+dx+s*2,y+j+2,b);
     box(x+dx+(s<0?-2:1),y+j,2,2,b);dot(x+dx+s*2,y+j,(h&32)?c:b);
   }
 }
 if(!far&&id%3===1){
   let x1=x+Math.round(Math.sin(len*.21+id)*1.4);
   circle(x1,y+len,2,'#186d81');box(x1-1,y+len-1,2,3,'#5ceccc');dot(x1,y+len,'#efffd7');
   light(x1,y+len,14,[6,64,56]);
 }
}
function vegetation(){
 for(let x=cx;x<cx+V;x++){
   let y=floorY[x],z=zone(x),h=hash(x,19);
   if(y>cy-12&&y<cy+T+16&&solid(type(at(x,y)))&&!liquid(type(at(x,y-1)))){
     if(!z){
       if(h%31===0){
         for(let z=0;z<6;z++){
           let sign=z%2?1:-1,l=3+(h+z*7)%7;
           line(x,y-2,x+sign*(6-z),y-l-3,'#16584f');
           line(x+sign,y-4,x+sign*(6-z),y-l-4,'#47ae66');
         }
       }
       let n=2+(hash(x>>2,6)%4)+(h%3),l=1+(h>>4&3);
       box(x,y,1,n+3,'#172839');box(x,y,1,n,'#1a514d');box(x,y-1,1,n-1,'#248765');
       box(x,y-l,1,l+1,h%3?'#4ab567':'#75d558');dot(x,y-l,h%3?'#95ed67':'#ebff90');
       if(h%5===1){
         let s=h&8?1:-1;
         line(x,y,x+3*s,y-6,'#358b53');line(x,y-1,x-s*2,y-5,'#83d860');
         dot(x+3*s,y-6,'#c6ff81');
       }
       if(h%13===0)vine(x,y+2,6+h%17,x);
       if(h%17===0){line(x,y,x+1,y-5,'#aef86d');box(x,y-6,2,2,'#fff0b1');}
     }else if(z===1&&type(at(x,y))===ICE)box(x,y,1,1+h%3,'#ceffff');
     else if(h%4===0)box(x,y-2,1,2,'#962e43');
   }
   y=ceilY[x];
   if(y>=cy-32&&y<cy+T&&solid(type(at(x,y)))){
     let a=hash(x>>2,5)%8;
     box(x,y-a,1,a+1,z===0?'#14363c':'#222036');
     if(z===0){
       box(x,y-a+2,1,a+h%4,'#14544c');box(x,y,1,1+(h%4),'#22755d');
       if(h%8===0)vine(x,y,3+h%17,x);
     }
     if(z===1&&h%3===0)box(x,y,1,1+h%16,'#68a3d5');
   }
 }
}
function crystal(x,y,id){
 const p=[['#451876','#9932ce','#ec67ff','#ffbbff'],['#173778','#226fd6','#26ddf5','#a2ffff'],['#4746b9','#80a1d0','#afe3ff','#f0fbff']][id];
 for(let [a,l,w,s] of [[-6,11,5,-4],[4,16,5,6],[0,22,7,-1],[7,8,4,4],[-3,8,4,-2]]){
   let start=x+a;
   for(let j=0;j<l;j++){
     let dx=start+Math.round(s*j/l),width=Math.min(w,2*(l-j)-1);
     box(dx-(width>>1),y-j,width,1,p[0]);
     box(dx-(width>>1),y-j,Math.ceil(width/2),1,p[2]);
     if(width>3)dot(dx+1,y-j,p[1]);
     if(j>l-5)dot(dx-(width>>1),y-j,p[3]);
   }
 }
 if(Math.sin(frame*.04+x)>.62)shine(x-2,y-21,p[3],2);
 light(x,y-9,31,id?[4,62,114]:[85,10,95]);
}
function drawProp({kind,x,y,arg:a}){
 if(x<cx-42||x>cx+V+42||y<cy-115||y>cy+T+64)return;
 if(!solid(type(at(x,y)))&&kind!=='rivet')return;
 if(kind==='vine')vine(x,y,a,x);
 if(kind==='rivet'){if(type(at(x,y))===WOOD){box(x,y,3,6,'#543548');dot(x+1,y+1,'#eea647');}}
 if(kind==='crystals')crystal(x,y-1,a);
 if(kind==='lamp'){
   for(let j=0;j<a;j+=4){box(x-1,y+j,3,3,'#17162b');dot(x,y+j+1,'#85706a');dot(x,y+j+3,'#23172b');}
   y+=a;
   box(x-4,y-3,9,11,'#211128');box(x-3,y-2,7,9,'#ad4621');
   box(x-2,y-2,5,8,'#ff941d');box(x-1,y-1,3,6,'#fffa81');
   box(x-5,y-4,11,2,'#211429');box(x-3,y-6,7,2,'#251830');
   box(x-4,y-3,9,1,'#ce7330');box(x-3,y+7,7,1,'#f69d37');box(x-2,y+8,5,2,'#2d1323');
   dot(x,y+10,'#ffb33a');line(x-2,y+1,x+2,y+1,'#fff181');
   light(x,y+2,49+Math.sin(frame*.16)*2,[172,79,10]);
   for(let i=0;i<5;i++)dot(x+Math.sin(frame*.03+i*9)*(i+3),y+14-(i*71+frame*.17)%23,'#ffbc4c');
 }
 if(kind==='sign'){
   box(x-2,y-14,5,14,'#27182a');box(x-1,y-13,2,13,'#97532d');
   for(let j=-4;j<=4;j++)box(x-8,y-11+j,19-Math.abs(j),1,'#211329');
   for(let j=-3;j<=3;j++)box(x-7,y-11+j,17-Math.abs(j),1,j===-3?'#eda451':j===3?'#6b3028':'#ae5a2c');
   line(x-4,y-11,x+5,y-11,'#ffed9a');line(x+3,y-13,x+5,y-11,'#ffed9a');line(x+3,y-9,x+5,y-11,'#ffed9a');
 }
 if(kind==='cap'){
   let h=4+a*2;
   box(x-1,y-h,2,h,'#f9c6a6');box(x-3,y-h,7,2,'#951c54');box(x-2,y-h-2,5,3,'#fa385c');
   box(x-1,y-h-2,2,1,'#ffae81');dot(x+1,y-h,'#fff2bd');light(x,y-h,10,[50,7,15]);
 }
 if(kind==='gate'){
   for(let i=-1;i<=1;i+=2){box(x+i*21,y-56,6,56,'#292842');box(x+i*21,y-53,2,50,'#b09979');}
   box(x-25,y-60,55,6,'#4b4962');crystal(x,y-54,1);
 }
}
function treasure(o){
 let {x,y,open}=o;
 box(x-10,y-11,21,12,'#210f27');box(x-9,y-9,19,8,'#a34724');box(x-9,y-7,19,2,'#69253a');
 const lid=open?-16:-13;
 box(x-9,y+lid,19,5,'#31132b');box(x-7,y+lid-1,15,2,'#ffcc51');
 box(x-8,y+lid+1,17,3,'#ed8430');
 for(let j of [-8,6]){box(x+j,y+lid,3,4,'#ffe56b');box(x+j,y-9,3,8,'#f3a12c');box(x+j,y-9,1,7,'#fff48c');}
 box(x-9,y-9,19,2,open?'#200f27':'#ffc547');box(x-9,y-2,19,1,'#de7726');
 box(x-2,y-9,5,5,'#6b2730');box(x-1,y-9,3,4,'#fff081');dot(x,y-7,'#872649');
 if(!open){light(x,y-12,24,[88,37,1]);shine(x+5,y-15+Math.sin(frame*.06)*2,'#fffca1',1+(frame%80<24));}
}
function waterfall(f){
 const {x,y,end,w}=f;
 if(x<cx-40||x>cx+V)return;

 // Water flows out of a carved spillway in the near face of the aqueduct.
 box(x-9,y-7,w+18,end-y+12,'#162a42');
 box(x-6,y-6,w+12,end-y+10,'#1b3b54');
 for(let i=0;i<8;i++){
   box(x-9,y+4+i*7,w+18,1,'#101e36');
   box(x-10,y+5+i*7,4,1,'#23526b');
 }
 box(x-13,y-4,w+26,7,'#10182d');box(x-12,y-6,w+24,6,'#27576b');
 box(x-13,y-6,w+26,1,'#449098');box(x-11,y-4,w+22,1,'#162e46');
 for(let i of [-7,w+6]){
   box(x+i-2,y-14,5,9,'#173048');box(x+i-3,y-16,7,3,'#2c5564');box(x+i-2,y-17,5,1,'#579186');
   box(x+i-1,y-13,1,5,'#407687');dot(x+i,y-15,'#a7fcef');
   vine(x+i-3,y-5,15+Math.abs(i),x+i,true);
 }
 circle(x+Math.floor(w/2),y-6,8,'#163145');
 circle(x+Math.floor(w/2),y-6,6,'#0a1f36');
 box(x,y-6,w,3,'#138bbb');
 box(x,y-5,w,1,'#8afff8');
 if(type(at(x+5,end+1))!==WATER||type(at(x+5,end-6))!==WATER)return;
 for(let i=0;i<22;i++){
   let tx=x+w/2+Math.sin(i*18.1+frame*.055)*(w*.7+1);
   circle(tx,end+1-Math.abs(Math.sin(i*3.7+frame*.09))*4,i%3,i%2?'#69efff':'#c0fff9');
 }
 light(x+w/2,end-5,30,[2,60,70]);
}
function motes(){
 for(let i=0;i<125;i++){
   let x=(hash(i)%V+Math.sin(frame*.009+i)*6+V-(cx*.42)%V)%V;
   let y=T-((hash(i,9)%T+i%3*frame*.045+cy*.41)%T);
   if(solid(type(at(x+cx,y+cy))))continue;
   let a=Math.sin(i+frame*.026);
   if(a<-.35)continue;
   if(a>.8&&i%4===1){halo(x,y,6,'#ffdb704d');shine(x,y,'#ffe47f',1);}
   else dot(x,y,i%3?'#82fff4':'#ffea84');
 }
}
