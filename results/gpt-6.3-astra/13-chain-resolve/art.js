// All sprites are drawn on integer pixel grids, then nearest-neighbor scaled.
(function(){
'use strict';
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
function tools(c){
  const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
  const box=(f,x,y,w=1,h=1)=>{ctx.fillStyle=f;ctx.fillRect(Math.round(x),Math.round(y),w,h);};
  const line=(f,x,y,u,v,size=1)=>{
    let n=Math.max(Math.abs(u-x),Math.abs(v-y),1);
    for(let i=0;i<=n;i++) box(f,x+(u-x)*i/n,y+(v-y)*i/n,size,size);
  };
  function oval(f,x,y,w,h=w){
    for(let i=-h;i<=h;i++){const l=Math.round(w*Math.sqrt(1-(i/(h+.15))**2));box(f,x-l,y+i,l*2+1);}
  }
  function poly(f,...ps){
    let x0=1e5,x1=-1e5,y0=1e5,y1=-1e5;
    for(let i=0;i<ps.length;i+=2){
      x0=Math.min(x0,ps[i]);x1=Math.max(x1,ps[i]);y0=Math.min(y0,ps[i+1]);y1=Math.max(y1,ps[i+1]);
    }
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      let inShape=false;
      for(let i=0,j=ps.length-2;i<ps.length;j=i,i+=2){
        const a=ps[i+1],b=ps[j+1];
        if((a>y)!==(b>y) && x<(ps[j]-ps[i])*(y-a)/(b-a)+ps[i]) inShape=!inShape;
      }
      if(inShape) box(f,x,y);
    }
    for(let i=0,j=ps.length-2;i<ps.length;j=i,i+=2)line(f,ps[i],ps[i+1],ps[j],ps[j+1]);
  }
  function sparkle(f,x,y,r=2){
    box(f,x-r,y,r*2+1);box(f,x,y-r,1,2*r+1);
    if(r>=3)box(f,x-1,y-1,3,3);
    box('#fff',x,y);
  }
  return {ctx,box,line,oval,poly,sparkle};
}
const white='#fff',dark='#130f34';
const spriteCache={};
function sprite(id){
  if(spriteCache[id])return spriteCache[id];
  const c=canvas(26,26), {ctx,box:b,line:l,oval:o,poly:p,sparkle:s}=tools(c);
  function star(x,y,r,colors){
    const pts=[0,-10,3,-4,10,-3,5,2,6,9,0,6,-6,9,-5,2,-10,-3,-3,-4];
    p(colors[0],...pts.map((z,i)=>Math.round(z*r/10)+(i%2?y:x)));
    p(colors[1],...pts.map((z,i)=>Math.round(z*(r-1)/10)+(i%2?y-1:x)));
    if(r>3)p(colors[2],...pts.map((z,i)=>Math.round(z*(r-2)/10)+(i%2?y-1:x)));
    b(white,x-1,y-2,2,1);
  }
  const gold=['#ff862c','#fffca9','#ffdc40'];
  switch(id){
    case 0:
      p('#e87521',12,1,14,1,17,8,24,9,24,11,19,16,20,23,18,24,13,21,7,24,5,23,6,16,1,11,1,9,9,8);
      p('#ffbe25',12,1,14,1,17,8,24,9,24,10,18,15,19,22,13,19,6,22,7,15,1,10,9,8);
      p('#fffca8',12,1,14,1,17,8,24,9,22,10,16,10,13,6,10,11,3,11,1,9,9,8);
      p('#ffe840',13,4,16,9,22,10,17,14,18,20,13,17,7,20,9,14,4,10,10,9);
      p('#ffcf21',13,11,17,14,18,20,13,17,7,20,9,14,4,10,11,12);
      l('#fffda8',7,15,6,21);l('#fff084',14,18,18,20);
      b(white,11,6,2,3);b(white,12,4,2,3);b(white,5,10,4);b('#ffffaf',10,11,2,2);break;
    case 1:
      p('#246be9',6,3,19,3,25,10,13,24,12,24,0,10);
      p('#57dfff',6,3,19,3,25,10,13,22,12,22,0,10);
      p('#079feb',1,10,24,10,13,22,12,22);
      p('#19cffa',6,4,19,4,16,10,9,10);
      p('#00bafa',8,10,17,10,13,22,12,22);
      p('#83faff',6,4,1,10,8,10);p('#17b9fd',19,4,24,10,17,10);
      p('#8bffff',12,4,8,10,17,10);p('#52f4ff',8,10,17,10,13,20,12,20);
      l('#e2fdff',6,3,19,3);l(white,6,4,1,10);l('#bcffff',1,10,23,10);l('#47d5ff',2,11,11,21);
      l('#0694e5',22,12,14,21);l(white,8,9,11,5,2);b(white,6,5,3);break;
    case 2:
      p('#db244f',5,3,9,3,12,6,13,6,16,3,20,3,24,7,24,13,14,23,11,23,1,13,1,7);
      p('#ff4a72',5,3,9,3,12,6,13,6,16,3,20,3,24,7,24,12,14,22,11,22,1,12,1,7);
      p('#ff779b',5,3,9,3,12,6,13,6,16,3,20,3,23,6,23,11,14,19,11,19,2,11,2,6);
      p('#ff3b6d',5,12,13,14,20,11,23,8,23,12,13,21,12,21);
      l('#ffabbc',2,7,6,3);b('#ffced4',5,3,5);b('#ffcbda',16,3,5);l('#ffb3d4',21,4,23,6);
      b('#fff1ed',4,7,3,3);b(white,6,5,3,3);b('#ffdee4',4,10,2);b('#ffe8fc',16,6,3);
      l('#ffa5b9',3,12,11,20);l('#ff7695',14,20,20,14);break;
    case 3:
      o('#7432d3',12,13,11,11);o('#bf74ff',12,12,11,11);o('#eed4ff',12,11,10,10);
      o('#be89ff',13,12,10,10);o('#ae5df6',14,11,9,9);
      ctx.globalCompositeOperation='destination-out';o('#fff',19,7,9,9);ctx.globalCompositeOperation='source-over';
      l('#ffe9ff',3,9,6,5,2);l('#f2deff',6,5,9,3);b(white,3,10,2,3);
      b('#f5ccff',13,16,6);b('#f6d4ff',19,15,3);b('#df9eff',14,17,6);
      s('#faebff',19,7,3);s('#ffc6ff',23,12,1);break;
    case 4:{
      // Four separate clover leaves bevel inward.
      const leaf=(x,y,dx,dy)=>{
        const px=(i)=>x+dx*i,py=(i)=>y+dy*i;
        const patch=(col,pts)=>p(col,...pts.map((n,i)=>i%2?py(n):px(n)));
        patch('#008b63',[0,0,0,6,2,9,4,10,8,10,10,8,10,4,9,2,6,0]);
        patch('#1bc978',[0,0,1,6,3,8,5,9,8,9,10,7,10,4,8,2,5,0]);
        patch('#51ef80',[1,1,2,6,4,8,8,8,9,7,9,4,8,2,5,1]);
        patch('#95ff9c',[2,2,3,6,5,8,8,8,9,7,9,4,7,5]);
        l('#93ffa5',px(0),py(0),px(6),py(6));
        b('#e3ffe8',px(6),py(6),2,2);
      };
      leaf(12,13,-1,1);leaf(13,13,1,1);
      leaf(12,12,-1,-1);leaf(13,12,1,-1);
      l('#007e50',12,13,6,19);l('#007e50',13,13,19,19);
      l('#00ac68',12,12,7,7);l('#00ac68',13,12,18,7);
      b('#95ffd6',11,11,4,4);b('#d9ffd5',12,12,2,2);break;}
    case 'bomb':
      l('#f48947',14,9,16,4,2);l('#ffc654',16,4,20,4,2);
      s('#ff6449',21,4,4);s('#ffe05d',21,4,2);
      o('#282347',10,16,9);o('#596297',10,15,9,8);o('#292758',10,17,8,7);
      b('#414884',11,6,6,4);b('#9cafef',12,6,5);
      l('#cfe9ff',4,13,7,10,2);b(white,4,13,2,2);b('#949fe2',8,11,2);
      b('#ff6642',8,16,2,3);b('#ff6642',14,16,2,3);b('#ffb122',8,16,2);b('#ffb122',14,16,2);break;
    case 'dust':star(10,14,9,gold);s('#fff4a2',19,5,4);s('#ffbd29',21,18,3);s('#ffed59',4,5,1);b('#fff3b0',15,22,2,2);break;
    case 'twins':star(9,10,8,['#0376d5','#a9ffff','#32dcff']);star(18,17,7,['#2361cd','#d2efff','#76a6ff']);s('#fff',21,4);s('#6dceff',4,20);break;
    case 'wave':
      for(let j=0;j<3;j++){
        const offset=2+j*4;
        for(let x=0;x<=20;x++){
          const y=Math.round(8+Math.sin(x/3)*3.5);
          if(j===1)b('#9947fa',x+2,y+offset+2,2,2);
          b(['#9957ff','#d199ff','#824cff'][j],x+2,y+offset,2,2);
          if(j===1)b('#f0c5ff',x+2,y+offset);
        }
      }s('#f4ddff',18,4,2);break;
    case 'rocket': case 'comet':case 'rain':
      for(let i=0;i<3;i++)l(['#ff7544','#ffdb62','#84dfff'][i],2+3*i,20,16+3*i,6,2);
      if(id==='rocket'){
        p('#ff416c',5,11,11,9,16,14,14,20,12,16);
        l('#8ba5ed',9,13,17,5,5);l('#edfbff',9,12,17,4,4);l('#f95969',18,4,20,2,4);b('#3060c4',15,8,3,3);
      }else star(17,8,7,id==='comet'?['#327de1','#abfbff','#49c8ff']:gold);break;
    case 'fire': case 'bolt':
      p('#ff7432',14,1,4,14,10,14,8,24,22,10,15,10,17,1);
      p('#ffe04e',14,2,6,13,13,13,10,20,20,11,13,11);l(white,14,3,9,10);
      if(id==='fire'){s('#ff634c',5,20,3);s('#ffb834',20,6);}break;
    case 'clock':case 'watch':
      o(id==='clock'?'#67ffdb':'#ffbe3b',13,13,10);o('#242955',13,13,8);b(white,12,6,2,8);b(white,13,12,5,2);b('#ad87ff',11,11,4,4);s(white,5,6);break;
    case 'magnet':
      o('#f33a66',13,15,9);o('#181335',13,15,4);b('#181335',4,6,19,10);
      for(const x of [4,17]){b('#ff5885',x,4,5,13);b('#d5efff',x,4,5,4);}
      break;
    case 'prism':case 'aura':
      for(let j=0;j<5;j++){
        const f=['#ff8d8d','#ffda63','#50ffc2','#53baff','#af72fe'][j],w=11-2*j;
        p(f,12,1+j*3,12-w,21,12+w,21);
      }s('#fff',19,6);break;
    default:{
      const col={hole:'#c780ff',nova:'#ffb94a',atom:'#7cdbff',orbit:'#ff9dd6',satellite:'#a9a1ff',fusion:'#80ffb1'}[id]||'#96c4ff';
      o(col,13,13,7);o(id==='hole'?dark:'#594490',14,14,6);
      for(let i=0;i<100;i++){
        let a=i/16,x=Math.cos(a)*12,y=Math.sin(a)*4;
        b(col,12+x,12+y-x*.43); if(id==='atom'||id==='fusion')b(white,12+y-x*.4,12+x);
      }
      if(id==='nova')star(13,13,10,gold);s(white,5,10,2);s(col,19,3,1);break;}
  }
  return spriteCache[id]=c;
}
function pilot(){
  const c=canvas(74,52),{box:b,line:l,oval:o,poly:p,sparkle:s}=tools(c);
  // Helmet, antenna and ears
  l('#8793d3',46,11,52,4,2);o('#ed4a80',53,4,3);o('#ff83ab',52,3,2);b(white,51,2,2);
  o('#222449',37,23,21,20);o('#839adc',37,23,20,19);
  o('#c9e2ff',37,22,20,18);o('#fcfcff',37,20,19,16);
  o('#274585',37,23,17,15);o('#3157a8',37,22,16,14);o('#182660',37,24,16,13);
  for(const x of [14,55]){b('#515891',x,19,6,10);b('#92acde',x+1,19,4,9);b('#61f5ff',x+2,21,2,5);}
  for(const x of [25,40]){
    p('#e59967',x,25,x+1,14,x+3,14,x+9,21);
    p('#fff8e2',x,24,x+1,13,x+3,13,x+9,20);
    p('#ff94a0',x+2,20,x+2,16,x+6,20);
  }
  o('#ffcb97',37,26,13,9);o('#fff4da',37,25,13,9);
  b('#ffb87f',33,17,8,3);b('#ffb87f',35,19,4,2);
  for(const x of [30,42]){b('#361f3e',x,23,3,5);b(white,x,23);b('#ff8498',x+(x===30?-3:2),28,4,2);}
  b('#643453',36,27,2);b('#643453',34,28,2);b('#643453',38,28,2);
  b('#b6e7ff',26,10,3,2);b('#b6e7ff',29,9,4);
  // Flying saucer
  o('#0f1233',37,39,24,8);o('#5458aa',37,40,22,6);o('#323276',37,41,17,5);
  o('#617cca',37,37,25,6);o('#a5dcff',37,36,25,5);o('#494083',37,35,22,4);
  b('#5b75bd',14,37,47,2);b('#d5f6ff',19,38,36,2);
  for(const x of [26,44]){o('#e7a776',x,35,4,3);o('#fff2d7',x,34,4,3);b('#e8c091',x-1,35,1,2);b('#e8c091',x+2,35,1,2);}
  for(const x of [21,31,41,51]){b('#1b3573',x,41,4,3);b('#44efff',x,41,4,2);}
  b('#7c5ada',30,46,14,2);b('#57bcff',33,48,8,2);b('#bdffff',35,48,4);
  s('#ffdc74',7,22,3);s('#fff',18,9,1);s('#ffcf76',65,15,3);s('#78b9ff',68,34,2);s('#b98fff',7,41,1);
  return c;
}
const letters={
 S:'0111111/1111111/1100000/1111110/0111111/0000011/0000011/1111111/1111110',
 T:'11111111/11111111/00011000/00011000/00011000/00011000/00011000/00011000/00011000',
 A:'0011100/0111110/1110111/1100011/1100011/1111111/1111111/1100011/1100011',
 R:'1111110/1111111/1100011/1100011/1111110/1111100/1101110/1100111/1100011',
 C:'0111111/1111111/1100000/1100000/1100000/1100000/1100000/1111111/0111111',
 H:'1100011/1100011/1100011/1111111/1111111/1100011/1100011/1100011/1100011',
 I:'1111/1111/0110/0110/0110/0110/0110/1111/1111',
 N:'1100011/1110011/1111011/1111011/1101111/1101111/1100111/1100111/1100011'
};
function logo(){
  const c=canvas(230,38),{ctx,box:b,line:l,sparkle:s}=tools(c);
  for(let i=0;i<3;i++){
    const f=['#8a6cf8','#56caff','#8afcff'][i];
    pSpeed(f,1+i*5,28-i*6,36,15-i*4);
  }
  function pSpeed(f,x,y,u,v){for(let i=x;i<=u;i++){let t=(i-x)/(u-x);b(f,i,y+t*(v-y),1,1+Math.floor(t*6));}}
  ctx.drawImage(sprite(0),18,1,34,34);
  s(white,14,11,2);s('#ffde4d',5,20,1);s('#fff8ba',49,5,2);
  for(const [dy,color] of [[5,'#130e32'],[4,'#463290'],[2,'#7654cc'],[0,null]]){
    let x=55;
    for(const ch of 'STAR CHAIN'){
      if(ch===' '){x+=6;continue;}
      const lettersRows=letters[ch].split('/');
      lettersRows.forEach((row,y)=>{
        for(let i=0;i<row.length;i++) if(row[i]==='1'){
          const fill=color||(x<131?['#ffffff','#ffffff','#ffffff','#ffffff','#ffffff','#e0eaff','#dbe3ff','#c6d5ff','#b6c6ff'][y]:
            ['#ffface','#fffda5','#ffef7b','#ffea62','#ffdb42','#ffd43c','#ffc12c','#ffb429','#ff9a23'][y]);
          b(fill,x+i*2+Math.floor((9-y)*.42),7+y*2+dy,2,2);
        }
      });x+=2*lettersRows[0].length+3;
    }
  }
  return c;
}
const urls=new Map();
function url(id){
  if(!urls.has(id)) urls.set(id,(id==='pilot'?pilot():id==='logo'?logo():sprite(id)).toDataURL());
  return urls.get(id);
}
window.Art={url,tools,canvas};
})();
