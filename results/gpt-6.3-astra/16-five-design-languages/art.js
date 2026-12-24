// 400 × 500 print plates. Draw once, then reuse the unlettered art for banners.
function engrave(id) {
  let seed = (id + 1) * 216613;
  const rand = (n=1) => (seed = seed * 16807 % 2147483647) / 2147483647 * n;
  const rep = (n,f) => Array.from({length:n},(_,i)=>f(i)).join('');
  const p=(d,c,s='none',w=1)=>`<path d="${d}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
  const l=(d,c,w=1)=>p(d,'none',c,w);
  const r=(x,y,w,h,c,b=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${b}" fill="${c}"/>`;
  const e=(x,y,w,h,c)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`;
  const c=(x,y,s,col)=>e(x,y,s,s,col);
  const g=(tr,obj,opacity=1)=>`<g transform="${tr}" opacity="${opacity}">${obj}</g>`;
  const at=(x,y,z,obj,a=0)=>g(`translate(${x} ${y}) rotate(${a}) scale(${z})`,obj);
  const flip=obj=>g('translate(400) scale(-1 1)',obj);
  const W='#fff7dd',K='#0a121c',Y='#ffce26',R='#e83222';
  let defs='',art='',type='',count=0;
  function grad(colors, radial=false){
    const key='ink'+id+'-'+count++,tag=radial?'radialGradient':'linearGradient';
    defs+=`<${tag} id="${key}" ${radial?'':'x2="0" y2="1"'}>${rep(colors.length,i=>`<stop offset="${i/(colors.length-1)}" stop-color="${colors[i]}"/>`)}</${tag}>`;
    return 'url(#'+key+')';
  }
  const bg=(...cols)=> r(0,0,400,500,cols.length===1?cols[0]:grad(cols));
  const word=(str,x,y,size,color=W,font='Archivo',weight=900,spacing=0,stroke='none',width=0)=>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="${font}" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}" fill="${color}" stroke="${stroke}" stroke-width="${width}" paint-order="stroke">${str}</text>`;
  const title=(str,y,size,color=W,font='Archivo',spacing=0,weight=900)=>word(str,200,y,size,color,font,weight,spacing);
  const star=(a,col)=>p(`M0 -${a} Q1 0 ${a*.75} 0 Q1 1 0 ${a} Q-1 1 -${a*.75} 0 Q-1 -1 0 -${a}`,col);
  const dust=(n,col=W,lim=500)=>rep(n,()=>c(rand(400),rand(lim),rand(1.8)+.3,col));
  const rays=(x,y,n,col)=>rep(n,i=>at(x,y,1,p('M0 0L-17 -680H17Z',col),360*i/n));
  const pine=(x,y,h,col)=>at(x,y,h/100,r(-1.7,-70,3.4,70,col)+rep(6,i=>p(`M0 ${-100+i*12}l${6+i*2} ${19+i}l${-6-i*2} -3l${-6-i*2} 3Z`,col)));
  const forest=(y,slope,n,h,col)=>rep(n,()=>{let x=rand(410);return pine(x,y+x*slope,rand(h*.75)+h*.25,col)});
  const ridge=(y,h,col)=>p('M-5 520V'+y+rep(43,i=>'L'+i*10+' '+(y-h*(.5+.25*Math.cos(i*.49+id)+.16*Math.sin(i*.85)+rand(.34))))+'V520Z',col);
  const birds=(x,y,n,col)=>rep(n,()=>at(x+rand(95),y+rand(48),.35+rand(.65),p('M-12 -6Q-4 -6 0 -1Q4 -6 12 -5Q5 -4 0 3Q-7 -4 -12 -6',col),rand(32)-16));
  const cloud=(x,y,z,col)=>at(x,y,z,rep(16,()=>{let a=rand(200)-100;return e(a,-rand(31)*(1-Math.abs(a)*.01),rand(40)+10,rand(18)+3,col)}));
  const city=(y,h,col,win)=>rep(27,i=>{
    let x=i*16-5,t=rand(h)+10;
    return r(x,y-t,23,t,col)+r(x+5,y-t-7,12,8,col)+r(x+12,y-t-18,1,20,col)+rep(Math.floor(t/12),j=>rand()>.5?r(x+3,y-t+j*11,rand(14)+1,3,win):'');
  });
  const planet=(x,y,z,col)=>at(x,y,z,c(0,0,93,col)+l('M-87 -33C-254 12 -35 47 109 19Q203 -3 86 -32',W,10),-25);
  const lines=(n,col)=>rep(n,()=>r(rand(530)-170,rand(500),rand(140)+10,rand(4),col));
  switch(id){
  case 0: { // Fire lookout
    art=bg('#cc3924','#ff9141','#ffbb55','#ff6740','#c82719')+
      c(210,233,141,grad(['#fffbbb','#ffde6a00'],true))+c(210,233,90,grad(['#fffddb','#ffe888']))+
      rep(37,()=>e(rand(470)-40,119+rand(130),rand(95),rand(3),'#ffefac55'))+
      ridge(301,85,'#f78137')+ridge(331,66,'#d74d26')+
      p('M0 247L84 312L128 324L154 347L290 387L400 330V500H0','#9e3026')+
      forest(329,-.15,74,42,'#9e3026')+p('M0 329L400 268V500H0','#9e3026')+
      p('M0 298L283 409L400 362V500H0','#511e25')+forest(305,.39,95,61,'#511e25')+
      p('M0 490L130 434L158 384L198 364L232 357L251 364L305 339L400 321V500H0','#211721')+
      forest(447,-.3,74,58,'#211721')+birds(72,167,7,'#45231f');
    const ink='#301922';
    art+=at(243,235,1,
      l('M-37 139L-24 16M37 139L24 16M-30 125L29 65L-24 21M33 125L-28 65L24 21M-30 65H30M-30 70H30',ink,5)+
      r(-43,12,86,6,ink)+r(-30,-19,60,31,ink)+
      rep(5,i=>r(-26+i*11,-14,8,14,i<3?'#ffbd49':'#cc5429'))+
      p('M-42 -18L-12 -34H17L41 -18Z',ink)+r(19,-76,2,60,ink)+r(-20,-44,4,19,ink)+
      l('M-44 10V1H43V13M-39 2V12M36 2V12M18 -60H29M0 17L36 42L-28 80L32 121',ink,2))+
      l('M0 221Q136 326 216 239M0 236Q130 331 216 240',ink,1.5)+
      pine(24,439,236,'#201623')+pine(369,392,218,'#201623')+pine(314,375,89,'#201623')+
      forest(498,.03,38,114,'#100f1c')+p('M0 411L400 492V500H0','#100f1c');
    type=title('SOLSTICE',96,78,W,'Barlow',4)+title('N O R T H    R I D G E',122,10,W,'Mono',1);
    break;
  }
  case 1:{
    art=bg('#c4fff5','#099798','#01546b','#04253b','#020819')+
      rep(40,()=>at(rand(320),0,1,p('M0 0L-160 350L34 0Z','#d3fff512'),rand(40)-10))+
      rep(55,()=>e(rand(400),rand(22),rand(50),rand(3),'#ebfff577'))+dust(180,'#a4ffff82')+
      c(180,140,138,grad(['#42ffef88','#08e4db00'],true))+
      rep(38,()=>at(rand(180),65+rand(105),rand(.6)+.2,p('M-16 -6L-8 -2Q4 -8 16 0Q3 6 -8 2L-16 6Z','#035366'),rand(30)-20))+
      l('M364 0Q191 35 217 106Q220 122 206 144',K,1)+
      at(201,150,.82,c(0,-9,8,K)+r(-9,-3,15,30,K,5)+r(6,-2,7,22,K,4)+l('M0 24L-3 36L-19 45L-31 48M0 24L8 39L3 52L-6 62M0 3L-15 16L-29 11',K,5)+r(-8,-10,6,4,W),27)+
      p('M-10 353Q41 217 221 227Q236 231 219 240Q190 248 195 251Q361 242 360 98Q401 202 327 284L414 229Q408 318 283 338Q141 351 83 525H0Z','#021426')+
      p('M-12 368Q76 228 230 233Q111 236 71 321Q92 302 143 293Q61 331 38 440Z','#06334a')+
      p('M-5 380Q91 320 187 326Q238 327 303 287Q217 374 48 362Z','#01091b')+
      e(118,272,14,9,'#287789')+c(119,273,6,'#e6fcaf')+c(120,273,3,K)+
      rep(14,i=>l('M'+(37+i*6)+' 336q10 -22 37 -38','#236279',1.4))+
      r(0,330,400,170,grad(['#01091b00','#01091b']));
    type=title('ABYSSAL',433,55,'#b4fff2','Space',6,500)+title('B E L O W    Z E R O',466,13,'#74dbdf','Mono',3);break;
  }
  case 2:{
    const body=p('M-7 343L61 270L135 218L275 212L318 237L389 280L377 364L-5 390Z','#b91419','#170f17',5)+
      p('M0 344L66 267L138 218L273 213L299 226L170 229L153 274L379 281L355 310L68 309Z','#ff3a23')+
      p('M70 269L139 221L157 221L133 271Z M149 268L172 228L272 225L327 263Z','#202330')+
      p('M185 231L272 229L291 242L160 259Z M94 260L137 226L108 256Z','#657787')+
      rep(4,i=>p(`M${177-i*5} ${239+i*8}l${117+i*13} -4l4 4l-${122+i*13} 4`,'#16141e'))+
      p('M79 329L97 342L383 332L384 364L339 378L88 381L-20 393V376Z','#17171e')+
      r(103,296,273,36,'#15101a',4)+rep(2,i=>r(112+i*166,301,91,17,'#ff291b',4)+r(112+i*166,301,87,5,'#ff9561')+r(121+i*166,312,73,3,'#820e24'))+
      r(209,318,61,22,W,2)+word('R-86',240,335,17,K,'Mono')+
      r(95,270,298,8,K)+r(120,274,9,18,K)+r(355,274,9,18,K)+
      rep(2,i=>c(133+i*22,357,10,'#737077')+c(133+i*22,357,7,K))+
      r(290,368,64,24,K,6)+r(91,370,47,24,K,5)+
      rep(2,i=>at(5+i*60,353,1,e(0,0,18,42,K)+e(-3,0,11,28,'#a6a0a1')+e(-5,0,6,22,K),6));
    art=bg('#fff6d9','#ffd894')+g('rotate(-11 200 250)',r(-60,156,530,238,'#5ab6d9')+cloud(274,202,1,W)+cloud(50,251,1,W)+
      p('M-50 298L68 218L117 261L326 173L480 240V398H-50','#326597')+
      p('M228 215L326 173L389 203L326 188L314 198L316 190Z',W)+
      r(-40,319,520,245,'#30303e')+p('M-32 400L473 474L460 561Z M12 404L212 573H306Z',W)+
      e(178,380,224,23,'#0d0d1c')+body+rep(23,()=>r(rand(500)-50,390+rand(121),rand(150),2,'#cac4b681')));
    type=g('translate(7 45) rotate(-9 200 100) skewX(-14)',word('REDLINE',212,110,110,K,'Anton',400,-2)+r(35,121,356,11,R)+word('M O U N T A I N   G P',230,152,15,K,'Archivo',900,3));break;
  }
  case 3:{
    art=bg('#0c2425','#38705b','#dfff9c','#286753','#062626')+
      c(200,309,149,grad(['#fffdb2','#b4fc8200'],true))+
      rep(36,()=>at(rand(400),0,rand(1)+.4,r(-6,0,12,560,'#17383632'),rand(18)-9));
    const edge=p('M0 0H150Q23 95 57 213Q72 343 136 372L0 423','#082f2d')+l('M30 283Q14 138 212 99M41 294Q80 213 78 71M27 85Q104 153 119 230','#082f2d',7)+rep(46,()=>e(rand(125),rand(177),rand(60),rand(35),'#0a362c'))+rep(24,()=>r(rand(124),83,rand(3),rand(171),'#153f2c'));
    art+=edge+flip(edge)+rep(40,()=>e(rand(400),rand(124),rand(71),rand(41),'#071e21'))+
      p('M0 318Q210 436 400 313V500H0','#0d4237')+p('M0 358Q205 424 400 361V500H0','#062526')+
      rep(72,()=>at(rand(400),380+rand(121),rand(1.2),p('M0 0Q-23 -49 0 -65Q18 -28 0 0',rand()>.45?'#235c42':'#167052'),rand(140)-70))+
      p('M165 388L174 353L166 327L193 291L189 270L202 278L215 278L224 285L212 291L209 311L221 323L254 325L263 319L258 345L267 386L262 386L250 349L244 386H239L242 341L204 346L198 387H192L192 343L179 357L171 388Z',W)+
      l('M212 284Q182 268 191 211M190 251Q162 238 166 205M178 242L151 235L145 222M207 277Q237 250 214 216M220 255L245 236L244 218M235 242L258 242L264 225M190 237L201 219',W,4)+
      dust(79,'#faff9d')+rep(24,()=>at(rand(400),176+rand(289),1,star(rand(11)+2,'#f9fb82')));
    type=title('Mosslight',104,72,'#faf6bd','Fraunces',-4,500)+title('THE GLADE REMEMBERS',137,11,W,'Archivo',3,600);break;
  }
  case 4:{
    art=bg('#ffd229','#ffa009')+
      g('rotate(-40 200 250)',lines(55,'#ffe598'))+
      p('M-10 481L123 337L157 232L319 113L399 161V500H0',K)+
      at(0,0,1,p('M400 41L308 153L221 159L83 276L146 310L117 367L178 423L251 394L317 327L410 315Z','#404448',K,8)+
      p('M400 41L342 183L242 246L84 276L221 159L308 153Z',W,K,5)+
      p('M96 268L222 156L319 150L236 177Z M292 213L400 41L325 193Z','#9c9c8f')+
      p('M86 273L289 237L218 331L127 342Z',K)+p('M110 279L233 267L194 298L135 299Z','#ff291d')+
      p('M119 284L206 276L174 288Z',W)+p('M111 352L201 313L222 355L179 412L128 395Z',W,K,5)+p('M116 340L146 344L153 407L112 382Z','#ef4022')+
      p('M333 183L427 140V297L290 352L237 304Z',W,K,6)+c(306,263,45,K)+c(306,263,34,'#878780')+c(306,263,26,K)+c(306,263,12,'#ed5121')+
      rep(4,i=>r(164,344+i*10,29,5,K))+
      p('M400 321L310 366L277 426L221 449L201 500H400',W,K,6)+p('M410 377L317 410L277 468L396 445Z','#ea401a')+
      l('M289 50L255 166M334 7L300 160M368 26L383 196',K,5)+p('M299 199L16 151L182 235Z',K)+p('M298 203L56 166L183 225Z','#8a877c'));
    type=word('NULL',101,82,79,K,'Ops')+word('SECTOR',144,139,57,K,'Ops')+word('EXO  /  07',81,465,14,W,'Mono');break;
  }
  case 5:{
    art=bg('#182753','#575b97','#ffa7aa','#ffc792')+dust(115,W,317)+
      c(225,233,173,grad(['#fff6cf','#ffcdba00'],true))+
      p('M270 116A126 126 0 1 0 344 275A115 115 0 0 1 270 116','#fff5ce')+
      rep(18,()=>at(rand(400),rand(340),1,star(rand(13),W)))+
      rep(11,i=>cloud(rand(400),289+i*16,rand()+.5,i<4?'#f69eba':i<7?'#96598a':'#37386b'))+
      p('M0 441L94 423L163 405L197 372L260 373L280 384L400 409V500H0','#161b40')+
      at(232,302,1,p('M-85 -23Q-44 -41 -36 -42Q-13 -65 -22 -108Q18 -98 29 -56L86 -53Q77 -25 11 -26L21 -14L9 3Q17 13 29 15L19 42L55 72Q30 85 5 77L0 93H-8V73L-33 85L-24 65Q-51 72 -108 45Q-53 53 -22 14Q-72 38 -138 -19Q-89 15 -21 -25Z','#141835')+l('M-32 -41Q-8 -39 32 -54','#bf708a',4)+l('M30 79L75 -30',K,4)+star(0,W)+at(75,-30,1,star(17,W)));
    type=title('Lunar Veil',463,56,'#fff2d5','Fraunces',0,400);break;
  }
  case 6:{
    const board=r(-55,-172,110,344,'#0c161e',54)+r(-54,-180,108,337,W,52)+r(-47,-173,94,323,'#08baa9',46)+
      rep(16,i=>r(-45+22*(i%4),-44+22*Math.floor(i/4),22,22,(i+Math.floor(i/4))%2?K:W))+
      rep(2,i=>at(0,-115+207*i,1,r(-64,-6,128,12,K)+r(-20,-24,40,48,K,10)+c(0,0,12,W)+rep(2,j=>r(-79+132*j,-25,29,51,Y,8)+r(-76+132*j,-22,9,45,'#ff8643',4))));
    art=bg('#ff654b')+rays(207,271,23,'#ff8160')+at(197,281,.99,board,43)+rep(15,()=>at(rand(400),rand(500),1,star(rand(25),W)));
    type=g('rotate(-12 200 110)',word('Kickflip!',198,147,78,K,'Marker',400,-6,K,15)+word('Kickflip!',198,138,78,Y,'Marker',400,-6,K,5));break;
  }
  case 7:{
    art=bg('#536165','#b9c8bd','#e5ddc8','#7c8b86')+c(204,202,124,'#bf3526')+lines(28,'#dee2d255')+
      ridge(359,100,'#808b85')+rep(21,i=>{
        let x=40+i*16,y=65+rand(88)+Math.abs(10-i)*15;
        return at(x,y,.85+rand(.4),r(-14,0,28,254,'#20292c')+p('M-19 0L-7 -15L0 -64L12 -12L19 0Z','#20292c')+r(-3,15,5,13,'#ee8e55')+r(-2,39,3,8,'#ee8e55'));
      })+birds(288,85,7,K)+birds(0,133,11,K)+ridge(415,68,'#131b1d')+r(0,274,400,226,grad(['#10141600','#101416','#101416']));
    type=title('C I T A D E L',435,53,W,'Fraunces',-3,400)+title('OF THE FALLEN',465,13,'#ec7960','Space',4);break;
  }
  case 8:{
    art=bg('#024183','#0a1b48','#080f28')+dust(222)+planet(350,178,.72,grad(['#fc9864','#b13126']))+
      l('M13 520Q-45 207 110 268T340 419Q430 345 369 274',W,12)+
      at(186,294,1,r(-89,67,178,196,'#d96d31',20)+r(-126,87,230,175,W,47)+r(-55,126,128,104,'#2e4770',9)+r(-41,141,93,15,'#ff8240')+
      c(0,0,116,'#b3c8db')+c(-6,-7,109,W)+r(-99,-65,199,145,K,64)+r(-88,-58,177,128,grad(['#fe4b18','#ffd564','#7a3226','#311e27']),55)+
      p('M-85 20L-56 12L-24 21L29 4L58 8L87 0Q69 120 -65 58Z','#1e2034')+c(43,-6,17,W)+p('M-75 -26Q-55 -71 6 -48Z',W)+r(-125,-29,24,69,'#d7662c',8)+r(105,-29,24,69,'#d7662c',8),-19);
    type=title('DEEP SPACE',83,59,W,'Ox',-2)+title('9 1',132,44,'#ffad59','Ox');break;
  }
  case 9:{
    const fish=(a,b)=>p('M4 -89Q-72 -61 -28 16Q30 74 17 99Q-46 103 -22 154Q-3 124 15 125Q51 140 64 135Q53 109 26 98Q41 51 14 11Q68 -62 4 -89',a)+p('M-22 -72Q-1 -88 20 -77Q27 -29 -18 -39Z M-45 -17Q-3 -44 20 -16L12 9L-30 3Z M-8 28Q35 36 30 62Z',b)+p('M-29 -17Q-86 -19 -69 28L-22 1M21 -12Q66 -33 69 5L14 4',a)+c(-24,-58,4,K)+c(23,-59,4,K);
    art=bg('#bfe7de','#63b9ae')+rep(34,()=>l('M'+rand(400)+' '+rand(500)+'a51 49 0 1 0 1 1','#ffffff82',2))+
      at(96,260,1.18,fish(W,'#f63e22'),16)+at(294,216,1.1,fish('#202c36','#ff8422'),205)+rep(15,()=>e(rand(400),rand(500),3,7,'#ffdfde'));
    type=r(163,125,73,249,'#fffae6')+rep(7,i=>word('KOIPOND'[i],200,157+i*33,28,K,'Fraunces',700));break;
  }
  case 10:{
    art=bg('#d54820','#fdaf39')+c(200,266,154,'#ffdd6b')+ridge(440,126,'#ab3521')+
      at(0,12,1,p('M-8 517L0 387L147 323L128 228Q-34 162 142 167L162 73Q174 49 206 66Q254 53 259 78L275 166Q420 199 247 227L239 268L219 279L211 316L379 374L458 511','#201922')+
      p('M132 164L266 150L276 176L129 187Z M92 340L166 305L215 322L250 306L295 331L137 411Z','#cd2a18')+
      p('M219 223L249 217L223 232L220 255L203 269L237 270L209 289L213 302L180 302L167 253Z','#db6926')+l('M128 215L245 211L318 197','#fb9045',6))+dust(133,'#ffbf524d');
    type=title('DUST RUN',458,80,'#ffd778','Ops',-4);break;
  }
  case 11:{
    const pix=['..111111....','.12222221...','1222222221..','1111111111..','14444441441.','14451141441.','.1451144441.','..14444111..','111333111.11','233113311122','233113331122','111331331111','..16666661..','..13311331..','..11111111..','.1111..1111.'];
    art=bg('#4946ab')+rays(200,261,26,'#322878')+rep(40,()=>at(rand(400),rand(500),1,star(rand(18),Y)))+
      at(50,104,24,pix.map((row,y)=>[...row].map((v,x)=>v==='.'?'':r(x,y,1.02,1.02,['',K,R,'#457cef','#ff9960',W,Y][v])).join('')).join(''));
    type=word('BYTE',200,76,60,W,'Pixel',400,0,K,12)+word('BRAWL',200,465,62,Y,'Pixel',400,0,K,12);break;
  }
  case 12: // Canopy
    art=bg('#ffd33c')+rep(140,()=>at(rand(400),rand(500),rand()+.3,p('M0 0Q-4 -120 208 -125Q99 29 0 0',rand()>.5?'#196953':'#004940')+l('M0 0L175 -111','#85b34d',3),rand(360)))+
      at(213,295,1,e(-36,48,76,144,K)+c(-41,-36,69,K)+p('M-4 -54Q159 -76 151 65Q123 14 -12 2Z','#fea02a')+p('M125 -6Q158 4 151 65L112 32Z',K)+c(-53,-43,24,'#93dfc7')+c(-52,-44,12,K)+c(-46,-48,4,W));
    type=title('CANOPY',97,75,Y,'Bricolage',-5);break;
  case 13:
    art=bg('#04293a')+city(500,466,'#095166','#28cfae')+city(518,367,'#0b1727','#cf245b')+rep(80,()=>at(rand(400),rand(500),1,r(0,0,1,rand(163),'#a5ffff72'),19))+
      p('M304 464L282 314Q247 284 280 258Q333 251 313 315L335 465',K)+p('M145 277Q237 85 396 221Z','#ff185a');
    type=word('NEON',112,84,72,'#6df9ea','Anton',400)+word('RAIN',101,161,75,'#fd2260','Anton',400);break;
  case 14:
    art=bg('#f5ba9b','#f6dbb7')+r(0,299,400,201,'#cd5b42')+
      e(202,350,173,46,'#9b312b')+l('M281 210Q399 190 355 269L286 311',W,19)+p('M72 203H311Q301 354 194 356Q88 352 72 203',W)+e(191,204,119,38,W)+e(190,207,103,29,'#522216')+p('M190 221Q72 192 190 194Q281 179 190 221','#f6d195')+l('M193 163Q129 137 193 102T173 30M230 153Q179 113 231 70',W,8);
    type=title('Café Rue',447,64,W,'Fraunces',-2,600);break;
  case 15:
    art=bg('#20221e')+rays(200,210,38,'#827546')+c(200,222,140,K)+p('M200 64L302 151L280 320L218 364L210 212L286 167L200 192L114 167L190 212L182 364L120 320L98 151Z',grad(['#fff3b1','#c79c4e','#714322']))+p('M200 64V192L114 167L98 151Z','#fff3ba')+dust(85,'#ffe7a8');
    type=title('AEGIS',456,69,'#f6da8e','Fraunces',8);break;
  case 16:
    art=bg('#78cbd2','#fef0ca')+cloud(329,135,2,W)+p('M-30 436L161 153L201 203L236 102L443 362V540H0','#46969d')+p('M35 334L161 153L201 203L236 102L372 272L258 206L225 303L160 227Z',W)+ridge(507,115,W)+l('M-30 124L432 310',K,5)+
      at(147,196,1,l('M0 -4V63',K,11)+r(-57,51,114,111,'#da241d',18)+r(-52,63,104,53,K,9)+r(-3,65,6,49,'#da241d'));
    type=title('ALPINE',89,72,'#0a3a4b','Archivo',1)+title('EXPRESS',130,32,K,'Space',5);break;
  case 17:
    art=bg('#991f28',K)+rep(9,i=>l('M-4 7L'+(40*i)+' 120L'+(54*i)+' 515','#f67e51',2))+p('M86 151L145 200Q214 159 268 208L327 152L297 308L227 377H183L107 309Z',W)+p('M103 211L196 284L149 319Z M308 208L260 313L220 288Z',R)+p('M118 239L186 286L144 278Z M291 240L228 285L275 276Z M190 345H223L206 362Z',K);
    type=title('Foxfire',102,82,W,'Marker',-4);break;
  case 18:
    art=bg('#0d0e12')+rep(8,i=>g('rotate('+(i*16)+' 200 250)',l('M200 42L375 355H25Z',['#f44245','#ff994a',Y,'#60eb96','#5fcbee','#5373ec','#db64a0',W][i],9)))+c(200,250,70,W)+c(200,250,27,K);
    type=title('PHASE / 08',470,42,W,'Mono',2);break;
  case 19:
    art=bg('#bcdaf1','#fdfcdd')+cloud(50,220,1,W)+cloud(273,265,1.4,W)+r(0,356,400,148,'#5486ba')+rep(45,()=>r(rand(400),360+rand(145),rand(50),3,'#c5ebfa'))+p('M91 353H324L280 389H135Z M204 147H209V369H204',K)+p('M198 149V346H63Z',R)+p('M216 184V347H317Z',W)+birds(229,135,7,K);
    type=title('Fairwind',98,69,'#0b3952','Fraunces',-3,500);break;
  case 20:
    art=bg('#a3dc64')+rep(14,i=>r(i*32,0,14,500,'#7ec854'))+c(200,309,163,'#093926')+c(202,290,148,W)+p('M161 253L200 213L251 254L228 315H174Z M93 199L159 171L168 146L120 160Z M289 213L349 234L316 177L277 160Z M105 308L144 371L117 407L63 352Z M300 307L347 310L304 392L269 381Z M195 404L255 417L208 451L162 421Z',K)+l('M110 178L192 246L303 193M108 338L193 288L207 427M225 288L304 340',K,6);
    type=title('STRIKER',105,89,K,'Anton',3);break;
  case 21:
    art=bg('#283549','#0a0d17')+rep(14,i=>at(200,284,1,l('M0 -160Q80 -51 0 0Q-80 -61 0 -160','#c6a272',3),i*26))+c(200,284,107,'#060d15')+p('M81 283Q194 161 319 283Q201 415 81 283','#f2d099')+c(200,284,59,'#03ab95')+e(200,284,17,54,K)+c(222,263,10,W)+dust(60,W);
    type=title('The Oracle',104,53,'#f5d491','Fraunces',1,400);break;
  case 22:
    art=bg('#ffb1b4')+rays(202,243,20,'#ffdaac')+c(203,260,138,'#482440')+c(203,252,129,'#f69648')+p('M84 233L90 93L208 167L307 96L319 263','#f69648','#482440',9)+rep(2,i=>c(141+i*120,239,21,K)+c(147+i*120,232,7,W))+p('M183 270H217L200 286Z',K)+l('M200 284Q229 327 238 287M200 284Q173 327 161 287M109 277L21 261M307 277L384 261M113 290L20 308M300 290L382 308',K,6);
    type=word('Meow!',204,451,92,W,'Bricolage',900,-4,'#482440',13);break;
  case 23:
    art=bg('#ede4c6')+rep(65,()=>l('M0 '+rand(490)+'q200 -85 410 9','#b19773',.8))+c(196,275,143,'#a73722')+p('M44 388V203L110 232V192L164 224V166L231 211V121H264V171H319V341H380V396Z','#181d24')+rep(4,i=>r(71+58*i,274,25,47,Y))+rep(12,i=>e(247+i*17,112-i*9,rand(45),rand(28),'#181d24'));
    type=word('FOUNDRY',181,94,77,K,'Barlow',700,3)+title('E M P I R E',451,29,K,'Archivo',4);break;
  case 24:
    art=bg('#024954','#1f9995')+rep(41,()=>c(rand(400),rand(500),rand(4),'#aeffde'))+
      rep(9,i=>l('M'+(133+i*17)+' 204q-54 63 1 108t-15 '+(87+rand(110)),'#ffa6be',3+rand(4)))+
      p('M62 213Q92 -44 268 61Q332 95 341 221Q262 182 210 233Q137 174 62 213',grad(['#ffd6d7','#ff6597','#ae3560']))+rep(10,()=>c(143+rand(125),94+rand(85),rand(8),'#ffe4ee'));
    type=title('Medusa',448,73,W,'Fraunces',-4,300);break;
  case 25:
    art=bg('#c81b18')+r(55,0,287,500,'#151515')+p('M68 401L169 253L206 274L251 191L289 207L266 134L328 78V404Z','#d9d5bd')+
      at(98,269,1,p('M-150 291L-21 39L81 -17L166 224Z','#1c2028')+c(12,-41,52,K)+r(-50,-60,186,19,K)+r(-32,-134,92,81,K,6)+p('M21 -41H70L84 -17L65 -13L58 13L39 -2Z','#f6dab2'));
    type=word('NO ALIBI',200,446,83,W,'Anton',400,0,K,8);break;
  case 26:
    art=bg('#5bbfed','#f4efce')+c(69,182,49,Y)+cloud(324,156,1,W)+ridge(382,127,'#659451')+r(0,316,400,184,'#bacc40')+p('M115 340V227L199 161L290 227V340Z','#bc392a')+p('M89 230L200 142L318 231L296 238L202 169L111 244Z',K)+r(172,256,56,84,K)+l('M0 379L407 414M0 408L400 451',W,14)+rep(6,i=>r(i*83,344+i*8,15,107,W))+rep(55,()=>c(rand(400),437+rand(67),rand(9),Y));
    type=title('Hayfield',98,71,'#154a35','Bricolage',-4);break;
  case 27:
    art=bg('#102257')+rep(18,i=>g('rotate('+i*20+' 200 218)',r(187,24,26,70,i%2?Y:'#4477d0')))+c(200,218,149,'#ffac36')+c(200,218,129,K)+rep(12,i=>at(200,218,1,r(-3,-124,6,22,W),30*i))+l('M128 161L200 218L286 150',W,10)+c(200,218,13,R);
    type=title('OVERTIME',449,53,W,'Ox',-1);break;
  case 28:
    art=bg('#ffd9c2')+c(199,245,156,'#fd553d')+rep(8,i=>p('M-10 '+(310+i*19)+'q300 -108 420 0V500H0',i%2?'#1d4854':'#0f2132'))+p('M176 301L192 222L216 225L233 296L302 294L263 276L237 124L170 124L141 282L96 300Z',K)+p('M104 117L310 98L279 146L132 151Z M88 155H313V166H88',K)+birds(33,156,9,K);
    type=title('RONIN',440,82,W,'Fraunces',9,300);break;
  case 29:
    art=bg('#f7e136')+rep(5,i=>at(57+74*i,125+rand(256),1,r(-33,-71,66,142,K,32)+r(-26,-64,52,128,['#fe3773','#1582b3','#faf9da','#ee663f','#10947c'][i],29)+c(0,24,16,K)+r(-3,-54,6,26,K),i*25))+lines(19,'#170b1626');
    type=title('R HY TH M',86,62,K,'Archivo',-4)+title('CLUB',466,72,K,'Archivo',14);break;
  case 30:
    art=bg('#176879','#f2ae5e')+dust(112,W,236)+c(71,87,33,W)+ridge(390,136,'#6b3833')+forest(471,0,66,217,'#042d33')+r(0,445,400,55,'#042d33')+p('M40 423L200 282L329 318L386 442Z','#e7631e')+p('M40 423L200 282L251 431Z',Y)+p('M102 427L192 319L202 429Z','#692831');
    type=title('Out Here',193,73,W,'Marker',-5);break;
  case 31:
    art=bg('#1e3891','#92e4ff')+rep(64,()=>at(rand(400),rand(500),1,p('M0 0L14 -133L34 -7','#ffffff26'),-30))+p('M0 319L159 40L179 93L199 52L241 154L387 237L328 250L375 276L267 290L164 497H0',W)+p('M221 166L260 194L216 189Z M352 218L387 237L358 254Z M218 262L337 274L273 315Z',K)+p('M159 40L173 163L65 293Z M0 319L187 245L67 460Z','#75c8de');
    type=word('FROSTBITE',200,448,66,W,'Barlow',700,1,'#152b63',8);break;
  case 32:
    art=bg('#eee3c8')+c(200,243,110,R)+rep(7,i=>at(200,243,1,`<ellipse rx="212" ry="71" fill="none" stroke="${K}" stroke-width="2"/>`+c(212,0,11,K),i*24));
    type=title('ORBIT',264,65,W,'Archivo',-2);break;
  case 33:
    art=bg('#2c3441','#898076')+city(368,234,'#242c32','#ffbe78')+p('M140 318L98 500H0Z M256 318L397 500H285Z',K)+r(76,118,248,263,'#1d2030',38)+r(91,141,218,131,'#ffc665',21)+r(192,142,15,144,K)+r(74,304,250,27,'#e34229')+rep(2,i=>c(121+157*i,326,57,grad(['#ffffda','#ffffa100'],true))+c(121+157*i,326,16,W));
    type=title('LAST TRAIN',84,43,W,'Space',3,500);break;
  case 34:
    art=bg('#ffaf0d')+rep(40,i=>at((i%5)*90,Math.floor(i/5)*81+(i%2)*40,1,p('M-45 0L-24 -38H23L46 0L24 38H-23Z','#ffcf3d')))+
      at(201,301,1.3,e(-22,-53,32,65,W)+e(20,-48,32,61,W)+e(0,0,102,58,K)+e(-25,0,26,54,Y)+e(32,0,19,51,Y)+c(70,-7,9,W)+p('M-90 -12L-135 0L-90 13Z',K),-24);
    type=title('Honeycomb',101,53,'#542c15','Bricolage',-4);break;
  case 35:
    art=bg('#703b2c','#ff8342','#ffe691')+c(200,245,91,W)+g('rotate(18 200 390)',city(480,284,'#92452e','#ffcc64'))+g('rotate(-16 200 390)',city(490,193,'#3a2027','#f73c28'))+ridge(503,72,K)+dust(117,Y)+p('M194 500L180 381L200 344L222 380L244 500',K)+c(200,344,12,K);
    type=title('AFTERFALL',102,72,W,'Anton',1);break;
  case 36:
    art=bg('#180f1a','#913726')+rays(200,300,40,'#ff5e2029')+p('M187 120H213V379L200 421L187 379Z',W)+r(191,45,18,97,Y)+c(200,44,17,Y)+p('M88 105L177 127H223L312 105L242 145L200 158L158 145Z','#e79a43')+ridge(418,67,K)+rep(80,()=>at(rand(400),rand(400),1,e(0,0,2,rand(9),Y),30));
    type=title('CINDER',462,53,W,'Fraunces',6,500);break;
  case 37:
    art=bg('#08b6bb')+rep(61,()=>c(rand(400),rand(500),rand(29),'#ffffff50'))+at(207,291,1,r(-73,-125,146,284,'#ee283b',30)+r(-68,-121,136,15,W,8)+r(-68,140,136,17,W,8)+r(-51,-92,15,199,'#ffffff50',6)+c(0,6,60,W)+star(54,'#ed3634'),24);
    type=word('Soda Pop',200,105,76,Y,'Marker',400,-5,K,8);break;
  case 38:
    art=bg('#ffe7b5')+rep(17,()=>at(193,367,1,p('M0 0Q-80 -160 0 -220Q108 -98 0 0',rand()>.5?'#196f48':'#53a75c')+l('M0 0V-186','#b8cf54',3),rand(133)-66))+p('M107 323H294L267 464H128Z','#d7592d')+r(90,319,220,31,'#ac341f');
    type=title('Greenhouse',92,56,'#1c513a','Fraunces',-3,600);break;
  case 39:
    art=bg('#141c26')+g('rotate(22 200 250)',rep(100,i=>r(-115+65*(i%10),-108+65*Math.floor(i/10),65,65,(i+Math.floor(i/10))%2?'#293749':'#15202e')))+p('M107 397L161 357L171 267L138 246L154 221L101 139L156 177L198 110L248 178L303 138L249 223L265 250L231 268L237 353L297 395Z',grad([W,'#eab254']))+r(95,385,210,21,Y,9);
    type=title('GAMBIT',86,55,W,'Fraunces',4);break;
  case 40:
    art=bg('#389e98','#07323d')+c(241,224,133,'#d8ffc5')+p('M108 427V230A90 90 0 0 1 288 230V410L244 381L209 414L173 386Z',W,'#112636',10)+e(174,230,16,28,K)+e(245,230,16,28,K)+e(208,274,12,22,K)+rep(30,()=>at(rand(400),rand(500),1,star(rand(11),Y)));
    type=title('Ghost Town',89,62,W,'Bricolage',-5);break;
  case 41:
    art=bg('#152e57')+g('rotate(30 200 250)',r(-100,144,600,240,'#167da2')+l('M-100 144H500M-100 380H500M200 144V380M50 0V600M356 0V600',W,6))+c(188,286,140,K)+c(195,270,134,'#ff612b')+l('M65 264Q199 198 327 277M162 140Q231 244 202 405M75 195Q164 227 116 382M303 194Q211 239 281 373',K,9);
    type=title('HARD COURT',94,63,W,'Barlow',0);break;
  case 42:
    art=bg('#09181d')+rep(31,i=>word(String(Math.floor(rand(1e12))).repeat(3),200,17*i,15,'#1e625d','Mono'))+at(204,231,1.3,p('M-115 -90H85L117 -56V115H-115Z','#71f5c0')+r(-69,-91,135,94,K)+r(-49,-83,26,67,W)+r(-82,37,164,78,K)+rep(3,i=>r(-69,48+i*21,134,4,W)))+lines(39,'#eb396b');
    type=word('MEMORY',200,79,48,W,'Pixel')+word('LEAK',200,462,56,'#e0447b','Pixel');break;
  case 43:
    art=bg('#031535','#2a5696','#7cf7ec')+rep(85,i=>at(i*5,164+Math.sin(i/14)*64,1,r(0,-235,7,262,grad(['#02bf8d00','#6dffb940','#6fffb989'])),23))+dust(149,W,364)+at(195,174,1,star(57,W))+ridge(399,92,W)+ridge(408,85,'#19345b')+forest(495,0,115,120,K)+r(0,479,400,21,K);
    type=title('NORTHSTAR',429,42,W,'Space',3,500);break;
  case 44:
    art=bg('#213141')+dust(111)+c(202,308,132,'#639eca')+p('M119 207L199 181L188 233L243 242L247 279L186 283L175 332L218 373L157 431L124 400L134 338L78 291Z M289 215L330 263L321 354L261 327L251 272Z','#86c364')+cloud(272,344,.54,W)+cloud(101,261,.5,W)+at(193,164,.4,r(-49,-101,98,120,W)+p('M-72 -96L0 -177L74 -96Z',R)+r(-16,-44,32,63,K));
    type=title('Small Worlds',77,48,W,'Bricolage',-3);break;
  case 45:
    art=bg('#027aa8','#c7eced')+rep(9,()=>cloud(rand(400),rand(292)+152,rand()*1.3,W))+at(201,249,1,p('M-33 102L-85 500H-78L-28 102M34 102L103 500H111L39 102',W)+p('M0 -162Q19 -154 18 -44L195 44L190 69L18 27L11 117L61 151L58 165L0 149L-59 166L-61 152L-11 117L-18 27L-190 69L-195 44L-18 -44Q-19 -154 0 -162','#162838')+p('M0 -140L7 17L0 124L-8 17Z',R),36);
    type=title('HORIZON',85,66,W,'Ox',-2);break;
  case 46:
    art=bg('#140d13')+rep(27,i=>at(200,254,(26-i)*.059,p('M-105 -77L0 -192L117 -61L85 63L-34 187L-128 91Z','none',i%2?'#ff5f16':'#e61846',5),i*9))+c(200,256,66,grad(['#fff4a6','#ff391d00'],true))+dust(87,'#ffcc89');
    type=title('THE RIFT',278,48,W,'Archivo',1);break;
  case 47:
    art=bg('#1a2940','#e29576')+dust(104,W,195)+c(277,172,56,W)+ridge(339,110,'#535671')+forest(373,0,63,124,'#142838')+r(0,353,400,147,'#112334')+r(93,315,214,96,'#542d28')+p('M64 339L176 214L339 338Z',K)+r(223,236,33,53,K)+r(154,352,44,59,'#ffe299')+r(231,351,37,40,'#ff962e')+p('M153 411L75 500H304L198 411Z','#ffad5d')+pine(54,475,316,K)+pine(367,468,268,K);
    type=title('Homebound',98,58,W,'Fraunces',-3,500);break;
  }
  return '<defs>'+defs+'</defs><g id="scene'+id+'">'+art+'</g><g id="letters'+id+'">'+type+'</g>';
}
function printPlates(){
  document.querySelector('#plates').innerHTML=Array.from({length:48},(_,i)=>engrave(i)).join('');
  // A seamless stipple for the poster stock and the newspaper.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=150;
  const ctx=canvas.getContext('2d'), data=ctx.createImageData(150,150);
  for(let i=0;i<data.data.length;i+=4){
    data.data[i]=data.data[i+1]=data.data[i+2]=Math.random()*255;
    data.data[i+3]=255;
  }
  ctx.putImageData(data,0,0);
  document.documentElement.style.setProperty('--grain','url('+canvas.toDataURL()+')');
}
function printArt(id,lettering=true){
  return `<span class="art" aria-hidden="true"><svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice"><use href="#scene${id}"/>${lettering?'<use class="letters" href="#letters'+id+'"/>':''}</svg></span>`;
}
