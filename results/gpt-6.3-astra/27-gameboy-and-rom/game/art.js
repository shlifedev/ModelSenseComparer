// Original 2-bit artwork. The build packs the drawings into planar DMG tiles.
const fs=require('node:fs'),dir=__dirname+'/'
const glyphs={
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',
 E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101311110f',H:'1111111f111111',
 I:'0e04040404040e',J:'0702020212120c',K:'11121418141211',L:'1010101010101f',
 M:'111b1515111111',N:'11191513111111',O:'0e11111111110e',P:'1e11111e101010',
 Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',
 U:'1111111111110e',V:'111111110a0a04',W:'1111111515150a',X:'11110a040a1111',
 Y:'11110a04040404',Z:'1f01020408101f','!':'04040404040004','-':'0000001f000000',
 '0':'0e11131519110e','1':'040c040404040e','2':'0e11010204081f','3':'1e01010e01011e',
 '4':'02060a121f0202','5':'1f10101e01011e','6':'0e10101e11110e','7':'1f010204080808',
 '8':'0e11110e11110e','9':'0e11110f01010e','/':'01010204081010','>':'00080402040800',
 '.':'00000000000c0c',' ':'00000000000000'
}
let W=160, H=144,im,seed=78
const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
function clear(c){im=new Uint8Array(W*H).fill(c)}
function dot(x,y,c){if(x>=0&&x<W&&y>=0&&y<H)im[x+y*W]=c}
function rect(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(x+i,y+j,c)}
function disk(x,y,rx,ry,c){
  for(let j=-ry;j<=ry;j++)for(let i=-rx;i<=rx;i++)if((i*i/(rx*rx)+j*j/(ry*ry))<=1.035)dot(x+i,y+j,c)
}
function round(x,y,w,h,r,c){
  for(let j=0;j<h;j++) {
    const d=Math.max(r-j,r-h+j+1,0),a=Math.round(r-Math.sqrt(r*r-d*d))
    rect(x+a,y+j,w-a*2,1,c)
  }
}
function draw(x,y,rows,scale=1){
  rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(v!=='.')rect(x+i*scale,y+j*scale,scale,scale,+v)}))
}
function type(str,x,y,c,scale=1,spacing=1){
  for(const ch of str){
    let rows=glyphs[ch].match(/../g)
    rows.forEach((v,j)=>{for(let i=0;i<5;i++)if(parseInt(v,16)&(16>>i))rect(x+i*scale,y+j*scale,scale,scale,c)})
    x+=5*scale+spacing
  }
}
function centered(s,y,c,scale=1,spacing=1){type(s,(160-s.length*(5*scale+spacing)+spacing)>>1,y,c,scale,spacing)}
function shine(x,y,s,c=0){
  rect(x-s,y,s*2+1,1,c);rect(x,y-s,1,s*2+1,c)
  if(s>=3)rect(x-1,y-1,3,3,c)
  if(s>=4)dot(x,y,1)
}
function sky(){
  clear(1)
  for(let y=0;y<92;y++)for(let x=0;x<160;x++) {
    let h=y+((x^y)&1)*8+((x&2)&&(y&2)?5:0)
    dot(x,y,h<29?3:h<68?2:1)
  }
  for(let i=0;i<95;i++){let x=rand(160),y=rand(96);dot(x,y,rand(3)?0:1)}
  for(let [x,y,r] of [[8,37,2],[23,9,2],[149,54,3],[132,7,1],[14,73,3],[63,76,1],[143,22,2],[96,5,1],[6,9,1],[119,66,1]])shine(x,y,r)
}
function hills(){
  for(let x=0;x<160;x++){
    let t=Math.round(7*Math.cos(x/12)+4*Math.sin(x/4)+2*Math.sin(x*.53))
    let y=99+t+rand(3)
    rect(x,y,1,55,0);rect(x,y+3+rand(3),1,55,2)
    y=109+Math.round(7*Math.sin((x-28)/19)+4*Math.sin(x/6))+rand(3)
    rect(x,y,1,55,3)
    rect(x,y+1,1,rand(5)+1,1)
    if(rand(3)===1)rect(x,y+8,1,rand(3),2)
  }
  for(let x of [5,16,124,136,142,154]){
    let h=rand(10)+3
    rect(x,110-h,3,h,3);rect(x-1,112-h,5,7,3);rect(x+1,108-h,1,h+5,3)
    rect(x,111-h,1,3,1)
  }
}
function planet(x,y,r){
  for(let i=-r-9;i<=r+9;i++){
    let t=Math.round(-i*.36)
    rect(x+i,y+t-3,1,6,3);rect(x+i,y+t-2,1,4,0)
  }
  disk(x,y,r+1,r+1,3);disk(x,y,r,r,0);disk(x+2,y+2,r-2,r-2,2)
  disk(x,y-2,r-2,r-3,1)
  rect(x-r+3,y-3,5,2,0);rect(x+1,y-6,3,2,0)
  for(let i=-r-8;i<=r+8;i++){
    let t=Math.round(-i*.36+4-(i*i/80))
    rect(x+i,y+t-1,1,4,3);rect(x+i,y+t,1,2,0)
  }
}
const logo={
 L:['11000','11000','11000','11000','11000','11111','11111'],
 U:['11011','11011','11011','11011','11011','11111','01110'],
 N:['11001','11001','11101','11111','10111','10011','10011'],
 A:['01110','11111','11011','11011','11111','11011','11011'],
 E:['11111','11111','11000','11110','11000','11111','11111'],
 P:['11110','11111','11011','11111','11110','11000','11000']
}
function lettering(text,y,dx){
  const cells=[]
  for(let k=0;k<text.length;k++){
    let rows=logo[text[k]]
    rows.forEach((row,j)=>[...row].forEach((v,i)=>{
      if(v==='1')cells.push([23+k*30+i*5+dx,y+j*3,j])
    }))
  }
  for(let [x,t] of cells)rect(x-2,t-2,9,11,3)
  for(let [x,t] of cells)rect(x-1,t+2,7,5,2)
  for(let [x,t] of cells)rect(x-1,t-1,7,5,3)
  for(let [x,t,j] of cells){
    rect(x,t,5,3,j>=5?1:0)
    if(j===4)for(let a=0;a<5;a++)if(!((x+a)&1))dot(x+a,t+2,1)
  }
}
const astronaut=[
'.........3333........3333......',
'........300003......300003.....',
'........3001003....3001003.....',
'........30111003...30111003....',
'.........30111003..30111003....',
'.........30111003..30111003....',
'..........30111003300111003....',
'..........3011100000011003.....',
'...........300000000000003.....',
'..........30000000000000003....',
'.........3000003333333333003...',
'........300003322222222223303..',
'.......30000322233333333332303.',
'.......30003223333333333333233.',
'......330003233333303333033333.',
'.....3223003233333003333033333.',
'.....3023003233333333333333333.',
'.....3023003233333333333333333.',
'.....3223011323333113333333133.',
'......33011113323333111133333..',
'.......331111113333333333333...',
'.....3322331111111111111133....',
'...33221122333333333333333.....',
'..3111111332222222222222333....',
'.311133333002222222222230003...',
'33333..330003333333333300003...',
'.....33230000300000003300013...',
'....30023000130011000313333....',
'....3000231130012210033........',
'....310013330001111113333......',
'.....311112331111113300003.....',
'......33333223333333000003.....',
'...........3333....3100013.....',
'....................31113......',
'.....................333.......'
]
function pack(x,y){
  let data=[]
  for(let j=0;j<8;j++){
    let a=0,b=0
    for(let i=0;i<8;i++){
      let c=im[x+i+(y+j)*W]
      a=a*2+(c&1);b=b*2+(c>>1)
    }
    data.push(a,b)
  }
  return data
}
function full(name){
  let tiles=[],map=[]
  for(let j=0;j<18;j++){
    for(let i=0;i<20;i++){map.push(tiles.length/16&255);tiles.push(...pack(i*8,j*8))}
    map.push(...Array(12).fill(0))
  }
  fs.writeFileSync(dir+name+'.bin',Buffer.from([...tiles,...map]))
}
sky()
planet(28,79,10);hills()
lettering('LUNA',12,-1);lettering('LEAP',41,0)
shine(22,13,4);shine(134,39,3);shine(124,85,3);shine(57,93,3,3)
for(let [x,y,w] of [[56,82,15],[44,87,22],[50,90,19],[48,98,12],[40,102,27],[57,105,20]]){
  rect(x,y,w,1,0);dot(x-2,y,0)
}
disk(82,111,20,2,3);disk(82,111,13,1,2)
draw(67,71,astronaut)
draw(106,73,['...33...','..3003..','33000033','30000003','.300003.','.300003.','.303303.','.33..33.'])
rect(0,116,160,28,3)
rect(0,116,160,1,2)
for(let x=0;x<160;x+=4)rect(x,116,2,1,1)
centered('PRESS START',126,0,1,2)
draw(30,126,['0....','00...','000..','0000.','000..','00...','0....'])
draw(125,126,['....0','...00','..000','.0000','..000','...00','....0'])
full('title')
sky();hills()
centered('ORBIT COMPLETE',17,0)
centered('HOME!',40,3,2,2);centered('HOME!',38,0,2,2)
planet(36,63,12);draw(65,72,astronaut)
shine(106,75,3);shine(122,88,2)
rect(0,116,160,28,3);centered('START TO RETURN',126,0)
full('end')

const rabbit=[
'...33....33.....',
'...303..303.....',
'...303..303.....',
'...30033003.....',
'..3000000003....',
'.300333333333...',
'.3032223333333..',
'.3033330333033..',
'.3033333333333..',
'.310333333333...',
'..3111111113....',
'.32222222223....',
'332300000303....',
'..3300111333....',
'..310033003.....',
'..3333.3333.....'
]
let tiles=[]
function add(rows){
  clear(0)
  // Object palette maps pixel 1 to white and pixel 2 to mid green.
  draw(0,0,rows.map(row=>row.replace(/[012]/g,c=>c==='0'?'1':'2')))
  tiles.push(...pack(0,0))
}
for(let f=0;f<3;f++){
  const rows=rabbit.slice()
  if(f===1)rows.splice(13,3,'.330011111333...','.300333330003...','.3333....3333...')
  if(f===2)rows.splice(12,4,'3333000003003...','..3310111333....','.30003330003....','.3333..33333....')
  for(let j of [0,8])for(let i of [0,8])add(rows.slice(j,j+8).map(r=>r.slice(i,i+8)))
}
add(['...33...','..3003..','33000033','30011003','.300003.','.300003.','.303303.','.33..33.'])
add(['..3333..','.322223.','33333333','30333303','33333333','33222233','.333333.','33....33'])
add(['...1....','...0....','..101...','1000001.','..101...','...0....','...1....','........'])
add(['..3333..','.310013.','31000013','31011013','31000013','.310013.','..3333..','........'])
function tile(x,y){
  let data=pack(x,y)
  for(let i=16*16;i<tiles.length;i+=16)if(data.every((v,k)=>tiles[i+k]===v))return i/16
  tiles.push(...data);return tiles.length/16-1
}
const stages=[
  {land:[[0,160,136],[96,160,104],[48,72,104],[0,40,80],[48,96,48],[112,160,40]],
   stars:[[126,124],[20,68],[73,36]],gate:[144,40],enemy:[44,100,132]},
  {land:[[0,48,136],[72,112,128],[128,160,104],[72,104,80],[16,56,72],[0,32,40],[80,128,40]],
   stars:[[87,116],[142,92],[13,28]],gate:[111,40],enemy:[79,98,76]},
  {land:[[0,40,136],[56,80,112],[104,160,128],[120,152,88],[64,96,72],[8,48,80],[0,24,40],[56,88,40],[120,160,40]],
   stars:[[137,116],[22,68],[74,28]],gate:[144,40],enemy:[108,152,124]}
]
clear(0)
draw(0,0,['.33..33.','30033003','30000003','30000003','.300003.','..3003..','...33...','........'])
const heart=tile(0,0)
clear(0);let empty=tile(0,0)
draw(0,0,['...33...','..3003..','33000033','30000003','.300003.','.303303.','.33..33.','........'])
const star=tile(0,0)
rect(0,0,8,8,0)
draw(0,0,['...11...','..1001..','11000011','10000001','.100001.','.101101.','.11..11.','........'])
const blank=tile(0,0)
const asm=['DEF HEART EQU '+heart,'DEF SPACE EQU '+empty,'DEF STAR EQU '+star,'DEF SLOT EQU '+blank]
for(let [idx,stage] of stages.entries()){
  clear(0)
  type('ZONE 0'+(idx+1),3,1,3)
  rect(0,10,160,1,3);rect(0,11,160,1,1)
  for(let x=0;x<160;x+=8){
    let h=16+Math.floor(2*Math.sin(x/19+idx)+3)*8
    for(let y=144-h;y<144;y+=8){
      rect(x,y,8,8,1)
      if(y===144-h){
        rect(x,y,2,2,0);rect(x+6,y,2,2,0);rect(x+2,y,1,1,0);rect(x+5,y,1,1,0)
        rect(x+1,y+3,2,1,0)
      }else if(rand(4)===0){rect(x+2,y+2,1,3,0);rect(x+5,y+2,1,3,0)}
    }
  }
  for(let i=0;i<30;i++){
    let x=rand(20)*8+3,y=rand(9)*8+19
    if(i%3)dot(x,y,1);else shine(x,y,2,1)
  }
  for(let [l,r,y] of stage.land){
    for(let x=l;x<r;x+=8){
      draw(x,y,['33333333','00000000','11101110','22222222','32333233','33333333','33333333','33333333'])
      if(x===l){rect(x,y,1,8,3);dot(x,y+7,0)}
      if(x===r-8){rect(x+7,y,1,8,3);dot(x+7,y+7,0)}
    }
  }
  let [gx,gy]=stage.gate
  rect(gx,gy-19,2,19,3);rect(gx-2,gy-2,6,2,3)
  draw(gx-9,gy-19,['333333333','330000003','.33011003','..3011003','.33000003','330000003','333333333'])
  let map=[]
  for(let j=0;j<18;j++){
    for(let i=0;i<20;i++)map.push(tile(i*8,j*8))
    map.push(...Array(12).fill(empty))
  }
  fs.writeFileSync(dir+'zone'+idx+'.map',Buffer.from(map))
  asm.push('Zone'+idx+':','  db '+[...stage.stars.flat(),...stage.gate,...stage.enemy,stage.land.length,...stage.land.flat()].join(', '))
}
fs.writeFileSync(dir+'zones.inc',asm.join('\n')+'\n')
for(const [file,label,hint] of [['clear','ZONE CLEAR','NICE JUMP!'],['over','GAME OVER','START  RETRY'],['pause','PAUSED','START  RESUME']]){
  clear(3)
  rect(0,0,160,1,1);rect(0,2,160,1,2);rect(0,53,160,1,2)
  centered(label,14,0,1,3);centered(hint,34,1)
  for(let x=0;x<20;x++)shine(x*8+3,67+(x%2)*8,2,2)
  let map=[]
  for(let j=0;j<11;j++){
    for(let i=0;i<20;i++)map.push(tile(i*8,j*8))
    map.push(...Array(12).fill(empty))
  }
  fs.writeFileSync(dir+file+'.map',Buffer.from(map))
}
if(tiles.length>4096)throw Error('tile overflow '+tiles.length/16)
fs.writeFileSync(dir+'world.bin',Buffer.from(tiles))
