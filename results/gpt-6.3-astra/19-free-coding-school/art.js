// The same drawing routine is embedded in the learner's single-file game.
function makeArt(canvas) {
  const ctx = canvas.getContext('2d');
  const W = 256, H = 152, floor = 117;
  canvas.width = W; canvas.height = H;
  const back = document.createElement('canvas');
  back.width = W; back.height = H;
  let c = back.getContext('2d');
  let seed = 17543;
  function rnd(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  }
  const ink = '#302336';
  function box(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.floor(x), Math.floor(y), w, h);
  }
  function oval(x, y, w, h, color, step = 1) {
    for (let j = -h; j < h; j += step) {
      let width = Math.round(Math.sqrt(1 - ((j + step / 2) / h) ** 2) * w / step) * step;
      box(x - width, y + j, width * 2, step, color);
    }
  }
  function stamp(x,y,art,colors,flip=false) {
    art.forEach((row,j) => {
      for (let i=0;i<row.length;i++) {
        const color = colors[row[i]];
        if (color) box(x+(flip ? row.length-i-1 : i),y+j,1,1,color);
      }
    });
  }
  const sky = c.createLinearGradient(0,0,0,95);
  sky.addColorStop(0,'#64c6ff'); sky.addColorStop(.6,'#a6e9ff'); sky.addColorStop(1,'#fffbcb');
  box(0,0,W,H,sky);
  function cloud(x,y,k) {
    const parts = [[-20,-3,9,5],[-11,-7,9,7],[0,-10,10,10],[9,-6,10,7],[20,-4,7,5]];
    for (const offset of [4,2,0]) {
      const color = offset === 4 ? '#abebff' : offset === 2 ? '#ddfaff' : '#fffef1';
      for (const [dx,dy,w,h] of parts) oval(x+dx*k,y+dy*k+offset,w*k,h*k,color,2);
      box(x-31*k,y-2+offset,61*k,3,color);
    }
    box(x+33*k,y-1,7,2,'#fffef1'); box(x-37*k,y+4,18*k,1,'#ddfaff');
  }
  cloud(12,50,2); cloud(100,31,0.72); cloud(204,54,1.6); cloud(147,58,.56);
  for (const [x,y] of [[61,17],[142,28],[149,25],[175,13],[79,50],[120,42]]) {
    box(x,y,5,1,'#d4f6ff'); box(x+2,y-1,6,1,'#d4f6ff');
  }
  // Several silhouettes, drawn once even on slower machines.
  function ridge(y, phase, color, bright, tall) {
    for (let x=0;x<W;x+=2) {
      const f = a => Math.sin(a/15 + phase) * 9 + Math.cos(a/8 + phase) * 3;
      const top = Math.floor((y+f(x)*tall)/2)*2;
      box(x,top,2,H-top,color);
      if (f(x)>f(x+1)) box(x,top,2,rnd(6)+2,bright);
    }
  }
  ridge(72,1.6,'#83cfe1','#b9eae9',1.25);
  ridge(80,4,'#5ab9cb','#81d8d6',.85);
  function pine(x,y,h,color) {
    box(x-1,y-h,2,h,color);
    for (let b=1;b<6;b++) {
      let size = Math.floor(h*(.06+b*.026));
      const base = y - h + Math.floor((b+1)*h/6);
      for(let j=0;j<size;j++) box(x-j,base-(size-j)*2,2*j+1,2,color);
    }
  }
  for(let x=0;x<W;x+=3) pine(x,106,11+rnd(15)+Math.round(Math.cos(x/11)*5),'#4baeba');
  for(let x=-2;x<W;x+=5) pine(x,110,11+rnd(13)+Math.round(Math.sin(x/10)*6),'#359c9e');
  function leaves(x,y,r,p) {
    oval(x,y,r,r,p[0],2);
    oval(x,y-2,r-1,r-2,p[1],2);
    oval(x-1,y-r*.33,r-3,Math.floor(r*.6),p[2],2);
    for(let i=0;i<r*.7;i++) {
      let dx = rnd(2*r-5)-r+2, top = Math.floor(Math.sqrt(r*r-dx*dx));
      let dy = -top+rnd(Math.max(1,top));
      box(x+dx,y+dy,2+rnd(3),2,p[2+rnd(2)]);
    }
  }
  const far=['#247d76','#319671','#5bbf72','#7ed575'];
  const green=['#125a51','#188056','#3ca952','#75c948'];
  const lime=['#136342','#24964c','#62c43e','#a0e549'];
  for(let x=0;x<=W;x+=8) leaves(x,113,7+rnd(6),far);
  box(0,77,256,40,'#82d2c12b');
  // The trunks and canopy frame the clearing without obscuring the landing cells.
  function tree(x,y,dir,size) {
    for(let i=0;i<118-y;i+=2) {
      let a=x+dir*Math.floor(Math.sin(i/18)*3), w=size+Math.max(0,i-(106-y));
      box(a-w,y+i,2*w,2,'#285455'); box(a-w+2,y+i,2*w-4,2,'#634250');
      box(a-w+4,y+i,w-2,2,'#925345');
      box(a-w+5,y+i,w-5,2,'#b4714c');
      if (i%22<12) box(a+2,y+i,2,2,'#88504b');
      if (i%18<12) box(a-w+4,y+i,2,2,'#f09c55');
    }
    for(let i=0;i<22;i+=2) {
      box(x+dir*i-3,y+28-i,8,12,'#533b44'); box(x+dir*i-2,y+28-i,6,8,'#945843');
    }
    for(let i=0;i<8;i++) leaves(x+dir*(i*6-14),y+6-rnd(15)-Math.floor(i*.6),10+rnd(6),green);
    for(let i=0;i<6;i++) leaves(x+dir*(i*7-12),y-12-rnd(11),14+rnd(5),lime);
  }
  tree(4,43,1,9); tree(253,53,-1,12);
  for(let i=0;i<4;i++) {
    const x=[12,22,231,242][i], y=[71,65,76,84][i];
    box(x,y-19,1,18,'#167658');
    for(let j=0;j<3;j++) box(x+((j%2)?-2:0),y-10+j*4,3,3,'#44ad43');
  }
  for(let x=0;x<=W;x+=7) leaves(x,117,5+rnd(5),lime);
  for(const x of [0,8,18,26,235,241,253]) leaves(x,109,9+rnd(7),green);
  for(let i=0;i<65;i++) {
    const x=rnd(256);
    box(x,112+rnd(4),2,5,'#28883c'); box(x+1,111+rnd(5),1,4,'#a8e441');
  }
  function flower(x,y,color) {
    box(x,y,1,117-y,'#167737'); box(x+1,y+3,2,1,'#198741');
    box(x-1,y-2,2,5,color); box(x-2,y-1,5,2,color); box(x,y,1,1,'#ff941a');
  }
  for(const [x,y] of [[4,110],[8,107],[22,112],[78,113],[81,111],[173,111],[217,113],[248,109],[252,112]]) flower(x,y,'#fffad7');
  for(const x of [27,84,176,235]) flower(x,112,'#ff91a3');
  function shroom(x,y) {
    stamp(x,y,['..rrrr..','.rrwrrr.','rrwrrrwr','rrrrrrrr','ddwwwwdd','..wppw..','..wwww..'],{r:'#fe5041',d:'#af3040',w:'#fff7cf',p:'#f5bb7e'});
  }
  shroom(11,110); shroom(236,110);
  box(0,floor,W,40,'#74402e');
  for(let j=0;j<4;j++) for(let x=-10;x<W;x+=12) {
    const y=floor+9+j*8, px=x+(j%2)*6;
    box(px,y,11,7,['#995034','#b86139','#a45639','#a94f30'][rnd(4)]);
    box(px+1,y,8,1,'#ce7342'); box(px+1,y+7,10,1,'#80422b');
    box(px+rnd(6)+2,y+rnd(4)+1,3,2,'#8a472f');
    box(px+rnd(4)+1,y+rnd(5)+1,2,1,'#df804a');
  }
  for(let x=0;x<W;x+=3) {
    const depth=6+rnd(6);
    box(x,floor,3,depth+3,'#6b3825'); box(x,floor,3,depth,'#316e2e');
    box(x,floor,3,depth-2,'#56b62e'); box(x,floor,3,3+rnd(4),'#89dc29');
    box(x,floor,3,1+rnd(2),'#d1fa4b');
  }
  // Collectibles and the player use dedicated pixel sprites.
  const coin = [
    '....kkkkk....','..kklllllkk..','.klwwwwlllok.','.klwgoooolok.',
    'klwgooyyyolok','klwgooylyolok','klwgooylyolok','klygooylyolok',
    'klygooylyolok','klygooyyyolok','.kyygooooyok.','.koyyyyyyyok.',
    '..kkoooookk..','....kkkkk....'
  ];
  const gold={k:'#6a341a',l:'#fff575',w:'#fffde3',g:'#ce6411',o:'#f28e0b',y:'#ffce15'};
  const treasure = [
    '......kkkkk......','....kklllllkk....','..kkllwwwwwllkk..',
    '..klwwlllllllok..','.klwwgggggggglok.','.klwggoyyyyyglok.',
    'klwwgoyywwyyyglok','klwlgoyywwyyyglok','klllgoyywwyyyglok',
    'klllgoyyllyyyglok','klylgoyyllyyyglok','klylgoyyyyyyyglok',
    '.kyyggoyyyyyggok.','.koyygggggggylok.','..koyyyyyyyylok..',
    '..kkoyyyyyyyokk..','....kkoooookk....','......kkkkk......'
  ];
  const fox=[
    '..............kk..........kk.....',
    '..............kokk......kkok.....',
    '..............koyok....koook.....',
    '..............kowyokkkkoowok.....',
    '..............kowroooooorwok.....',
    '..............krooyyyyyooork.....',
    '.............kooyyoooooooookk....',
    '...kk.......kooyooooooooooook....',
    '..kwwkk.....kooooooooookkoook....',
    '.kwwwwwkk...kooooooooookkoookkkk.',
    '.kwwwwwwok..krooooowwooooowwwkkk.',
    'kwwwwoyooykkkroooowwwwwwwwwwwwk..',
    'kwwoyoooookkkrroowwwwwwwwwwwwk...',
    'kowooooorrokkkrrowwwwwwwwwwkk....',
    'koooooorkttttkbbbbbbbbkkkkk......',
    '.kroookttttkkbttttttttbk.........',
    '.krookkbbkkkoobbbbbbbbk..........',
    '..krrokrkooyoooooowwwwk..........',
    '...krrrkoooooooooowwwwk..........',
    '....kkkkoooooroooowwwrk..........',
    '.......kroooorkooorrrok..........',
    '.......krroookkkorrrrkk..........'
  ];
  const feet=['.......kroook...koook............','.......kkkkkk...kkkkk............'];
  const palette={k:'#30202a',o:'#ff8714',y:'#ffba32',r:'#e7520a',w:'#fffbe9',b:'#a1162b',t:'#ff3533'};
  const heart=['..kkk..kkk..','.krrrkkrrrk.','krwrrrrrrrrk','krwrrrrrrrrk','krrrrrrrrrrk','.krrrrrrrrk.','..krrrrrrk..','...krrrrk...','....kddk....','.....kk.....'];
  const digits = ['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111','001001010100100'];
  function label(str,x,y) {
    for (let d=0;d<2;d++) {
      for(let j=0;j<str.length;j++) {
        const map=digits[str[j]==='/'?10:+str[j]];
        for(let i=0;i<15;i++) if(map && map[i]==='1') box(x+j*9+i%3*2+d-1,y+Math.floor(i/3)*2+d-1,4-d*2,4-d*2,d?'#fffde6':ink);
      }
    }
  }
  function shine(x,y) {
    box(x-2,y,5,1,'#fffbb9'); box(x,y-2,1,5,'#fffbb9'); box(x,y,1,1,'#ffffff');
  }
  c=ctx;
  return (state,t=0) => {
    const pos = n => state.short ? 53+Math.min(n,3)*50+Math.max(0,n-3)*17 : 33+38*n;
    c.drawImage(back,0,0);
    const tick=Math.floor(t/340)%2;
    for(let i=0;i<3;i++) {
      const live=i<state.lives;
      stamp(10+i*15,10,heart,{k:ink,r:live?'#ff4448':'#7694a9',d:live?'#c81e32':'#7694a9',w:live?'#fff9ce':'#7694a9'});
    }
    stamp(203,8,coin,gold); label(state.points===undefined ? state.taken+'/'+state.total : String(state.points).padStart(3,'0'),221,10);
    if (state.rock !== null) {
      stamp(pos(state.rock)-8,floor-13,['......kkkkk.....','....kkpppppk....','...kpppggggpk...','..kppgggggggk...','..kgggggggggdk..','.kpgggggggggdk..','.kggggggggddgdk.','kgggggdggddgggk.','kggggggddggggdk.','kgggddgggggggddk','kgggggggggggdddk','kddddddddddddddk','.kkkkkkkkkkkkkk.'],{k:ink,p:'#dde0e1',g:'#8f909e',d:'#55546b'});
    }
    if(state.short) {
      for(let i=1;i<3;i++) {
        const x=pos(i);
        oval(x,floor-1,8,2,'#528731');
        box(x-5,floor-2,10,2,'#e4fc91');
        stamp(x-4,floor-19,['kkkkk....','kwwwkk...','kkwwwkk..','.kkwwwkk.','..kkwwwkk','..kkwwwkk','.kkwwwkk.','kkwwwkk..','kwwwkk...','kkkkk....'],{k:'#21635b',w:'#fffbd6'});
      }
    }
    for (const point of state.coins) {
      const x=pos(point), y=floor-28+tick;
      oval(x,floor,7,1,'#588c22');
      stamp(x-8,y,treasure,gold);
      shine(x+12,y+1+tick*3); shine(x-12,y+12-tick*2);shine(x-6,y-4+tick);
    }
    const x=Math.round(pos(state.x)), y=floor-24-Math.round(state.lift||0);
    oval(x,floor,15,2,'#47732d');
    const step=state.moving && Math.floor(t/95)%2;
    stamp(x-16,y,fox,palette,state.left);
    stamp(x-16,y+22,step?['.....krrrok......krook...........','....kkkkkk........kkkkk..........']:feet,palette,state.left);
    if(state.spark) for(let i=0;i<5;i++) shine(x-12+i*6,y-7+(i%2)*4-tick*3);
  };
}
