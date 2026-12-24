'use strict';
// All of the stage and sprite art is rasterized locally. Bresenham lines and
// scanline polygons keep the sprite silhouette crisp between animation keys.
const Pixel=(()=>{
  function surface(w,h){
    const el=document.createElement('canvas');el.width=w;el.height=h;
    const g=el.getContext('2d');g.imageSmoothingEnabled=false;return g;
  }
  function pen(g){
    function box(c,x,y,w=1,h=1){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
    function line(c,x,y,X,Y,width=1){
      x=Math.round(x);y=Math.round(y);X=Math.round(X);Y=Math.round(Y);
      const dx=Math.abs(X-x),dy=-Math.abs(Y-y),sx=x<X?1:-1,sy=y<Y?1:-1,o=width>>1;
      let er=dx+dy;
      for(;;){
        box(c,x-o,y-o,width,width);
        if(x===X&&y===Y)break;
        const e=2*er;
        if(e>=dy){er+=dy;x+=sx}
        if(e<=dx){er+=dx;y+=sy}
      }
    }
    function poly(c,...v){
      const pts=[];let top=Infinity,bot=-Infinity;
      for(let j=0;j<v.length;j+=2){
        const y=Math.round(v[j+1]);top=Math.min(top,y);bot=Math.max(bot,y);pts.push([Math.round(v[j]),y]);
      }
      for(let y=top;y<bot;y++){
        const xs=[];
        for(let j=0;j<pts.length;j++){
          const [x0,y0]=pts[j],[x1,y1]=pts[(j+1)%pts.length];
          if((y0<=y&&y1>y)||(y0>y&&y1<=y))xs.push(Math.round(x0+(y-y0)*(x1-x0)/(y1-y0)));
        }
        xs.sort((a,b)=>a-b);
        for(let i=0;i<xs.length;i+=2)box(c,xs[i],y,Math.max(1,xs[i+1]-xs[i]),1);
      }
    }
    function glow(x,y,r,c,op=1){
      const a=g.createRadialGradient(x,y,0,x,y,r);
      a.addColorStop(0,c);a.addColorStop(1,c+'00');
      g.save();g.globalAlpha*=op;box(a,x-r,y-r,2*r,2*r);g.restore();
    }
    function grad(x,y,w,h,...cols){
      const a=g.createLinearGradient(0,y,0,y+h);
      cols.forEach((c,i)=>a.addColorStop(i/(cols.length-1),c));box(a,x,y,w,h);
    }
    return {box,line,poly,glow,grad};
  }
  return {surface,pen};
})();
const Stage=(()=>{
  const g=Pixel.surface(320,200),{box:b,line:l,poly:p,glow,grad}=Pixel.pen(g);
  const rnd=Link.random(7874),ri=n=>Math.floor(rnd()*n),pick=a=>a[ri(a.length)];
  const ink='#100e2b',dp='#241741',lav='#614182',blue='#45ecff',pink='#ff489b';
  grad(0,0,320,122,'#12133a','#362773','#8745bc','#e95aab','#ff866d','#ffc579');
  glow(160,95,94,'#ff9047',.8);
  for(let i=0;i<95;i++)b(pick(['#fff4dccc','#ffb9cc99','#fbcaff66']),ri(320),ri(72));
  function cloud(x,y,w,h,c,d){
    for(let i=0;i<19;i++){
      const left=ri(w),length=ri(w/3)+2,
        z=Math.round((1-Math.abs(left*2/w-1))*ri(h));
      b(c,x+left,y-z,length,1+z);
      if(ri(2))b(d,x+left,y-z,length-1);
    }
    b(c,x-8,y,w+8);
    b(d,x+ri(w),y+2,ri(w)+1);
  }
  cloud(28,55,67,13,'#8b429c','#ef72ae');cloud(199,50,91,14,'#7a429e','#ca64b5');
  cloud(83,66,36,6,'#ee68a0','#ffac9b');cloud(174,65,64,5,'#ec6994','#ffab8c');
  cloud(27,36,80,10,'#5e3790','#9156af');cloud(253,34,80,11,'#5d3a94','#8a4ca9');
  for(let i=0;i<28;i++)b('#ffc0b488',ri(310),50+ri(45),ri(21)+1);
  const sun=['#fff8b5','#fff5a4','#fff09c','#ffe488','#ffdb83','#ffc478'];
  glow(160,88,59,'#ffad4d',.68);
  for(let i=-33;i<=33;i++){
    const w=Math.round(Math.sqrt(33*33-i*i));
    if(i>=-4&&[0,1,7,8,14,15,21,22,23,28,29,30].includes(i))continue;
    b(sun[Math.floor((i+33)/12)],160-w,87+i,w*2+1);
  }
  b('#ffb181',116,83,30);b('#ffb986',177,76,24);b('#ffe598',128,70,14);
  // Distant coast and a broadcast tower.
  for(let i=0;i<3;i++){
    const c=['#d05b88','#914888','#533371'][i],d=['#ff9684','#f784a6','#ab5db3'][i];
    for(let x=-1;x<320;){
      const w=3+ri(8+i*3),y=95+i*13+ri(13)-Math.floor(Math.abs(x-160)/7);
      b(c,x,y,w,147-y);b(c,x+1,y-2,ri(w-1)+1,3);
      if(ri(3)===0)b(c,x+2,y-4-ri(8),1,14);
      for(let u=x+1;u<x+w-1;u+=2)for(let j=y+2;j<143;j+=3)
        if(ri(3)===0)b(ri(5)?d:'#ffb38b',u,j,ri(2)+1);
      x+=w+1;
    }
  }
  function tower(x,y){
    const c='#5b2a68',d='#ff6991';
    b(c,x,y,1,45);b(d,x,y-1);b(c,x-1,y+10,3,25);
    for(let i=0;i<4;i++)b('#ffc489',x-1,y+3*i+7,2);
    b(c,x-4,y+17,9,3);b(d,x-3,y+17,6);
    b(c,x-6,y+25,13,5);b('#ffcf87',x-5,y+26,11);b(d,x-3,y+29,8);
    for(const k of [-1,1]){
      l(c,x+2*k,y+30,x+10*k,y+58,2);
      l(c,x+2*k,y+35,x-5*k,y+44);l(c,x-5*k,y+44,x+7*k,y+51);
    }
  }
  tower(104,43);
  function building(x,y,w,base,face,lit){
    b(base,x,y,w,146-y);b(face,x+(x>160?0:w-5),y,5,146-y);
    b(base,x+3,y-4,w-8,5);b(base,x+w-6,y-10,1,11);
    b(pink,x+w-6,y-11);b(lit,x+2,y+1,w-4);
    for(let j=y+5;j<145;j+=5){
      b('#100c304f',x+1,j-1,w-2,4);
      for(let u=x+2;u<x+w-2;u+=4)
        b(pick([lit,face,face,face,'#f091b6','#56417b']),u,j,2,ri(2)+1);
      if(ri(5)===0)b(lit,x,j,w-1);
    }
  }
  building(59,81,24,'#41316e','#724789','#f66ca8');
  building(46,59,19,'#30275c','#634095','#fd68bf');
  building(33,88,20,dp,'#4f3476','#6d95f7');
  building(229,77,21,'#412f69','#653c80','#9784f9');
  building(255,60,26,'#27224f','#623475','#ff5199');
  building(267,84,22,dp,'#403475','#53c3fa');
  building(211,100,25,'#402662','#644081','#ff76cb');
  building(81,109,18,'#36265c','#543481','#ffc172');
  function wires(x,y,X,Y,sag){
    let last=y;
    for(let i=x+1;i<=X;i++){
      const t=(i-x)/(X-x),j=Math.round(y+(Y-y)*t+t*(1-t)*sag*4);
      l(ink,i-1,last,i,j);last=j;
    }
  }
  for(const x of [72,247]){
    b(ink,x,65,2,69);b(ink,x-6,68,15,2);b(ink,x-4,75,10);
    for(let k=-4;k<=6;k+=5)b(ink,x+k,65,1,4);
    b(lav,x,76,1,57);b(dp,x-3,77,4,8);
  }
  wires(-2,33,72,68,9);wires(-2,36,72,68,12);wires(4,58,72,75,9);
  wires(247,68,320,28,7);wires(247,68,320,34,10);wires(247,75,321,61,9);
  // Rooftop signs, with hand-pixeled light tubes.
  function sign(x,y,c,lines){
    const w=lines[0].length*2+6;
    b(ink,x-2,y-2,w+4,lines.length*2+10);
    b(c,x,y,w,lines.length*2+6);b(ink,x+1,y+1,w-2,lines.length*2+4);
    lines.forEach((row,j)=>[...row].forEach((k,i)=>{if(k==='1'){
      b(c,x+3+i*2,y+3+j*2,2,2);b('#ffefe8',x+3+i*2,y+3+j*2,1,2);
    }}));
    glow(x+9,y+17,28,c,.24);
  }
  b(ink,0,19,21,124);b('#241a42',0,27,16,116);
  b(ink,296,12,24,137);b('#291847',300,17,20,135);
  for(let i=0;i<8;i++){
    b(ink,0,33+i*13,22,4);b(lav,0,33+i*13,19);
    b(ink,295,28+i*15,26,6);b('#653160',299,28+i*15,21);
    b('#684299',1,39+i*13,6,3);b('#fa6994',302,36+i*15,14);
  }
  sign(15,52,blue,['0001000','0111110','0001000','1111111','0010100','0101010','1001001','0000000','0111110','0100010','0111110','0100010','0111110','0100010','1000110']);
  sign(285,49,pink,['0001000','1111111','1010101','1111111','0001000','1111111','0010100','0100010','0000000','0111110','0100010','0111110','0100010','0111110','0010100','0111110']);
  for(let i=0;i<4;i++){b(ink,3,101+i*5,26,4);b('#5a4080',3,101+i*5,26)}
  // Horizon guardrail. Leave space behind silhouettes.
  grad(0,118,320,35,'#71287900','#492969','#34225a');
  for(let i=0;i<85;i++)b(pick(['#ffaf81','#dc629f','#7e5ca9']),ri(320),123+ri(14),1+ri(3));
  b(ink,0,143,320,6);b('#b060af',0,143,320);b('#150f2d',0,128,320,2);b('#f180bd',0,127,320);
  b('#24133a',0,136,320);
  for(let x=0;x<320;x+=19){b(ink,x,127,2,19);b('#da72a1',x,128,1,6);b(ink,x-1,141,4,4)}
  for(const x of [-4,273]){
    b('#100e26',x,119,51,30);b('#322551',x+1,120,48,27);
    b('#654677',x,119,51);b(ink,x+2,123,21,21);
    for(let j=0;j<6;j++)b('#3f305e',x+3,125+j*3,19);
    b(dp,x+25,122,22,23);b(ink,x+27,125,17,16);
    b('#584179',x+28,129,14);b(pink,x+31,136,3);
    b(ink,x+4,114,36,5);b(lav,x+4,114,37);
  }
  // Polished metal tiles, receding perspective and streaked reflections.
  grad(0,149,320,51,'#261b49','#49316b','#201843','#13112d');
  for(let x=-80;x<=400;x+=26){
    const end=x+(x-160)*.86;
    l('#74508b',x+1,149,end+1,199);l('#181135',x,149,end,199);
  }
  for(const y of [149,153,160,171,190]){
    b('#120e29',0,y,320,y>160?2:1);b('#73508e',0,y+(y>160?2:1),320);
  }
  for(let i=0;i<740;i++){
    const x=ri(320),y=150+ri(47),w=1+ri(9);
    b(pick(['#a073b326','#12102e55','#ff9db922']),x,y,w);
  }
  for(const [x,c] of [[24,blue],[292,pink],[159,'#ff8894'],[76,'#ab74ff'],[235,'#ff5ea1']]){
    glow(x,152,34,c,.24);
    for(let i=0;i<54;i++){
      const y=ri(32),u=x+ri(30)-17+(x-160)*y*.004;
      b(c+(y>15?'42':ri(2)?'99':'44'),u,y+150,ri(13)+1);
    }
  }
  for(let i=0;i<9;i++){b('#0e0d27',i*40+4,147,33,2);b('#cd6299',i*40+6,147,25)}
  grad(0,170,320,30,'#0c082000','#0e0b24ce','#090924');
  grad(0,0,320,51,'#100d2ae6','#1b123570','#190c3300');
  // Parallax. The deck follows the fighters while the distant skyline drifts slowly.
  const deck=Pixel.surface(960,51);
  for(let tile=-1;tile<=1;tile++){
    deck.save();
    deck.translate(tile===-1?320:tile===1?960:320,0);
    if(tile)deck.scale(-1,1);
    deck.drawImage(g.canvas,0,149,320,51,0,0,320,51);
    deck.restore();
  }
  function draw(ctx,t,offset=0){
    const dx=Math.round(offset*.15);
    ctx.drawImage(g.canvas,-dx,0);
    if(dx>0)ctx.drawImage(g.canvas,304,0,dx,149,320-dx,0,dx,149);
    if(dx<0)ctx.drawImage(g.canvas,0,0,-dx,149,0,0,-dx,149);
    ctx.drawImage(deck.canvas,320+offset,0,320,51,0,149,320,51);
    const {box,glow}=Pixel.pen(ctx);
    for(let i=0;i<18;i++){
      const x=Math.floor((t*(1+i%3)*.12+i*49)%320),y=140-((t*.12+i*23)%57|0);
      box(i%2?'#ffddaa':'#ff89ba',x,y,i%4?1:2);
    }
    if(t%80<42){glow(104-dx,42,4,'#ff507a');box('#ffe1b8',104-dx,42)}
    for(let j=0;j<4;j++)box('#ffede8',((t*.28|0)+j*4)%355-15,52+j%2,2);
  }
  return {draw};
})();
