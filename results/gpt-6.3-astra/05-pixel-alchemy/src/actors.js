function sprite(x,y,rows,palette,flip=false){
 let w=rows[0].length;
 for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
   let c=palette[rows[j][i]];if(c)dot(x+(flip?w-1-i:i),y+j,c);
 }
}
const mage=[
 '..............#######....',
 '............##lppppv#....',
 '...........#llppv###.....',
 '..........#wlpvv#........',
 '.........#wlppvv#........',
 '........#llpppvvv#.......',
 '........#lpapppvv#.......',
 '.......#lpgwgppvvv#......',
 '.......#eggaggggae#......',
 '.....##lppvvvveegg##.....',
 '...##wlppppppppppplp##...',
 '..#wllllllpppppppplllw##.',
 '.#ppvvvvvv########vvvvvp#',
 '..######zzzzzzzzzzz#####.',
 '......#ppvzzzwwzzwz#.....',
 '......#lpvzzzyyzzyz#.....',
 '......#ppvzzzzzzzzz#.....',
 '.......#rrooooooor#......',
 '......#roorryyyor#.......',
 '......#lvppeggvpv##......',
 '.....#llvppgygvvvpe#.....',
 '.....#lpvvvggvvv###......',
 '....#llpvvvpppvv#........',
 '....#eegaaeeeeaa#........',
 '....#######zz####........'
];
const mageInk={'#':'#120e26',l:'#ae80fc',p:'#7142d6',v:'#41218b',z:'#161127',g:'#ffb52b',a:'#ffdd56',w:'#fffbbd',e:'#bb6325',r:'#b21e45',o:'#ff5230',y:'#ffdf53'};
function wizard(e){
 let x=Math.round(e.x),y=Math.round(e.y),a=e.aim||0,s=e.face,hop=!e.ground?1:Math.abs(e.vx)>.26?Math.round(Math.sin(frame*.38)):0;
 box(x-6,y,13,1,'#100e1c99');box(x-4,y-2,4,3,'#181128');box(x+1,y-2+hop,4,3,'#1a1021');
 dot(x-2,y-1,'#98404a');dot(x+4,y-1+hop,'#934036');
 for(let i=0;i<14;i++){
   let h=y-9+Math.sin(frame*.14+i*.42)*1.2-i*.22;
   box(x-s*(i+3),h,1,i>10?2:3,'#ab2040');dot(x-s*(i+3),h,'#ff6736');
 }
 if(e.hurt%4>=2)g.globalAlpha=.52;
 sprite(x-13,y-26+hop,mage,mageInk,s<0);g.globalAlpha=1;
 let tx=x+Math.cos(a)*16,ty=y-8+Math.sin(a)*16;
 line(x+s*4,y-7,tx,ty+1,'#281433');line(x+s*4,y-8,tx,ty,'#fcaa41');box(x+s*5,y-9,2,2,'#fff0ac');
 circle(tx,ty,3,'#372069');circle(tx,ty,2,'#00bfed');box(tx-1,ty-1,3,3,'#76ffff');shine(tx,ty,'#d2ffff',1);
 light(tx,ty,27,[16,73,105]);light(x,y-13,46,[43,25,62]);
 if(e.fuel<98){
   box(x-9,y+5,19,3,'#17122b');box(x-8,y+6,Math.round(e.fuel*.17),1,'#ffd564');
 }
}
const slime=[
 '......#####.....','....##lllla##...','...#lwlllaaaa#..','..#lwlaaaaaag#..',
 '.#lwlgaaaaaagg#.','.#laag##aa##gg#.','#laaag#wga#wggg#','#laggg##gg##gbb#',
 '#aggggggggggbbb#','#ggbbbbgggbbbbd#','.##dddddddddd##.','...##########...'
];
const inks=[
 {'#':'#101b28',l:'#beff68',w:'#fcffbc',a:'#7ee73d',g:'#34af55',b:'#107062',d:'#154655'},
 {'#':'#21132b',l:'#ffdaa4',w:'#fffdd4',a:'#ff6743',g:'#ef3740',b:'#991844',d:'#532247'}
];
function monster(e){
 let x=Math.round(e.x),y=Math.round(e.y),t=e.t,a=Math.sin(frame*.14+e.x*.03);
 if(e.hurt%4>=2)g.globalAlpha=.55;
 if(t===0||t===5){
   sprite(x-8,y-11+(e.ground?Math.round(a*.65):0),slime,inks[t===5?1:0],e.face<0);
   if(t===5){
     for(let k of [-1,1]){
       line(x+k*4,y-10,x+k*7,y-14,'#fff796');line(x+k*4,y-9,x+k*6,y-13,'#ff9142');
     }
     if(e.active)shine(x,y-13+a,'#ffca4a',1);
   }
   light(x,y-6,16,t===5?[72,15,6]:[12,38,4]);
 }else if(t===1||t===3){
   let c=t===3?'#ce4fd8':'#8856e5';
   for(let i of [-1,1]){
     for(let j=0;j<10;j++){
       let h=Math.round(y-6-Math.sin(j*.25)*3+a*j*.67);
       box(x+i*(4+j),h,1,6-(j%4),'#1d1433');box(x+i*(4+j),h+1,1,3-(j%3),c);
     }
     line(x+3*i,y-6,x+4*i,y-11,'#161034');
   }
   circle(x,y-4,5,'#1f1234');box(x-3,y-6,7,2,'#653885');
   box(x-3,y-5,2,2,'#fff25f');box(x+2,y-5,2,2,'#fff25f');dot(x,y-1,'#f84693');
   if(t===3){
     ring(x,y-12,4,'#c94cea');dot(x,y-12,'#ffff73');
     for(let j=-1;j<=1;j++)line(x+j*3,y,x+j*4+a*2,y+4,'#cc57e7');
   }
   light(x,y-4,16,[50,4,47]);
 }else if(t===6){
   for(let i of [-1,1]){
     for(let k=0;k<3;k++){
       let q=x+i*(15+k*5),v=y-16+a*4-k*3;
       box(q-2,v,5,12-k*2,'#421b49');box(q-1,v+1,3,6,'#fa6445');
       line(q,v,q+3*i,v-9,'#ffb33c');
     }
   }
   circle(x,y-16,15,'#170e29');circle(x,y-16,12,'#692047');ring(x,y-16,11,'#fe6149');
   circle(x,y-16,8,'#271031');circle(x,y-16,5,'#ff802c');box(x-1,y-21,3,10,'#fff4a0');
   for(let i=0;i<5;i++)box(x-9+i*4,y-32-(i%2)*4,3,7,'#f5983d');
   light(x,y-16,62,[141,25,3]);
 }else{
   let col=t===2?'#e98242':'#85bdee';
   for(let i of [-1,1]){
     box(x+4*i-1,y-12,4,10,'#231934');box(x+4*i,y-11,2,6,col);box(x+3*i-2,y-3,4,4,'#211932');
   }
   box(x-5,y-17,11,13,'#101327');box(x-4,y-16,9,6,col);box(x-4,y-13,9,2,'#15132c');
   box(x-2+e.face*2,y-13,3,1,'#ffdf54');box(x-3,y-9,7,4,col);
   if(t===2)circle(x+e.face*7,y-7,3,'#b87137');
 }
 g.globalAlpha=1;
 if(e.hp<e.max&&t!==6){box(x-7,y-e.h-6,15,3,'#120e21');box(x-6,y-e.h-5,Math.ceil(e.hp/e.max*13),1,'#ff5162');}
}
function drawScene(){
 let dungeon=playing,z=dungeon?region:0;
 drawBackground(z);motes();g.save();g.translate(-cx,-cy);
 if(dungeon)for(let f of falls)waterfall(f);
 terrain();
 if(dungeon){
   vegetation();
   for(let o of scenery)drawProp(o);
   for(let o of chests)if(o.x>=cx-20&&o.x<cx+V+20)treasure(o);
   for(let e of enemies)if(e.hp>0&&e.x>=cx-32&&e.x<cx+V+32)monster(e);
   for(let o of loot){circle(o.x,o.y,3,'#f69b27');circle(o.x,o.y,2,'#ffed75');light(o.x,o.y,19,[94,57,3]);}
   wizard(hero);
 }
 for(let o of shots){
   let c=spells[o.id][2],n=rgb(c);
   line(o.x-o.vx*2,o.y-o.vy*2,o.x,o.y,c);circle(o.x,o.y,o.id===6?4:2,c);shine(o.x,o.y,'#fffee9',1);
   light(o.x,o.y,30,[(n>>16)*.56,(n>>8&255)*.56,(n&255)*.56]);
 }
 for(let o of sparks)if(o.life>7||o.life%2<1)dot(o.x,o.y,o.color);
 for(let o of numbers){
   g.font='bold 8px monospace';g.fillStyle='#100b1d';g.fillText(o.n,o.x-3,o.y+1);
   g.fillStyle=o.player?'#ff666e':'#fff193';g.fillText(o.n,o.x-3,o.y);
 }
 g.restore();illuminate();
 if(flash>0)box(0,0,V,T,'rgba(242,21,45,'+flash*.015+')');
 if(mode==='sandbox'&&pointer.inside)ring(Math.round(pointer.x),Math.round(pointer.y),brush,'#fff5b9');
 if(playing&&!bot&&pointer.inside&&!panel){
   let x=Math.round(pointer.x),y=Math.round(pointer.y);
   for(let s of [-1,1]){box(x+s*4-1,y,3,1,'#fff6c5');box(x,y+s*4-1,1,3,'#fff6c5');}
   dot(x,y,'#fff9cb');
 }
}
