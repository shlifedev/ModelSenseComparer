const zones=['이끼빛 성소','서리 폐광','잿불 심연'];
const zone=x=>x<720?0:x<1370?1:2;
let scenery=[],chests=[],falls=[],floorY=new Int16Array(W),ceilY=new Int16Array(W),spawnList=[];
function object(kind,x,y,arg=0){scenery.push({kind,x,y,arg});}
function chest(x,y){chests.push({x,y,open:false,vy:0});}
function pool(x,w,y,m){
 for(let i=x;i<x+w;i++)if(floorY[i]>y)rect(i,y,1,floorY[i]-y,m);
}
function makeDungeon(seed){
 clearWorld(seed);scenery=[];chests=[];falls=[];spawnList=[];
 let random=rng(seed);
 const levels=[[0,258],[95,299],[146,300],[244,365],[367,292],[469,313],[544,373],[622,338],
 [720,390],[811,430],[918,375],[1010,447],[1105,416],[1202,480],[1285,430],[1370,505],
 [1460,560],[1538,522],[1620,603],[1718,562],[1802,604],[2048,604]];
 for(let i=8;i<levels.length-2;i++)levels[i][1]+=Math.round(random()*23)-12;
 for(let x=2;x<W-2;x++){
   let k=levels.findLastIndex(t=>x>=t[0]),y=levels[k][1];
   const flat=x>=176&&x<=225||x>=385&&x<=419;
   const offset=flat?0:Math.round(Math.sin(x/17)*1.6+Math.sin(x/6)*1.4+rand(x>>2)*1.4);
   floorY[x]=y+=offset;
   let top=Math.round(129+Math.sin(x*.048)*5+Math.sin(x*.13)*3+rand(x>>1)*2);
   if(x<166)top+=Math.round((166-x)*.58+9*Math.sin(x*.09));
   if(x>355)top+=Math.round(Math.min(82,(x-355)*.58)+12*Math.sin(x*.067));
   if(x>508){
     const next=levels[k+1],prev=levels[k-1];
     const clearance=Math.min(y,next[1]+Math.max(0,next[0]-x-32),prev[1]+Math.max(0,x-levels[k][0]-32));
     top=clearance-172+Math.round(12*Math.sin(x*.033)+5*Math.sin(x*.105)+rand(x>>1)*2);
   }
   ceilY[x]=top;
   rect(x,1,1,top-18,WALL);rect(x,top-17,1,18,ROCK);
   let crust=Math.floor(28+rand(x>>2,seed)*8);
   rect(x,y,1,crust,ROCK);rect(x,y+crust,1,H-y-crust,WALL);
   if(zone(x)===1&&k%2===0)rect(x,y,1,7,ICE);
 }
 // Fractured, stepped edges on the faces of the first ravine.
 for(let [x,side,top,end] of [[94,1,260,305],[243,1,303,363],[367,-1,294,363]]){
   for(let y=top;y<end;y++){
     let depth=1+Math.round(3+4*Math.sin((y-top)*.21)+rand(y>>2,x)*4);
     rect(side===1?x:x-depth,y,depth+1,1,ROCK);
   }
 }
 for(let i=244;i<367;i++)for(let y=344;y<floorY[i];y++)if(!type(at(i,y)))map[at(i,y)]=WATER;
 pool(544,78,351,OIL);
 pool(811,107,411,VENOM);pool(1010,95,429,ACID);pool(1202,83,457,WATER);
 pool(1460,78,546,LAVA);pool(1620,98,582,LAVA);
 let lastCrystal=476;
 for(let x=95;x<2040;x+=1){
   const z=zone(x),y=floorY[x],top=ceilY[x];
   if(x%3===0&&random()>.41&&type(at(x,y-1))===0&&z===0)rect(x,y-1,1,1,MOSS);
   if(x>480&&random()<.044){
     let color=z===1?2:random()>.5?1:0;
     if(x-lastCrystal>42&&!liquid(type(at(x,y-1)))){
       object('crystals',x,y,color);lastCrystal=x;
     }
   }
   if(random()<.06)object('vine',x,top,Math.floor(10+random()*46));
 }
 // Clusters of minerals, supported walkways and collapsible timber braces.
 function bridge(x,y,w){
   rect(x,y,w,6,WOOD);
   for(let i=x+6;i<x+w-2;i+=32)rect(i,y+6,5,Math.max(1,floorY[i]-y+2),WOOD);
   for(let i=0;i<w;i+=14)object('rivet',x+i,y);
 }
 bridge(664,298,79);bridge(937,338,56);bridge(1265,382,73);
 bridge(1568,464,91);bridge(1732,528,70);
 rect(1120,395,34,14,POWDER);rect(1272,360,18,22,SAND);
 for(let x of [488,631,835,963,1137,1298,1430,1580,1754,1870,1980]){
   object('lamp',x,ceilY[x],Math.floor(25+random()*46));
 }
 object('lamp',124,ceilY[124],63);object('lamp',430,ceilY[430],49);
 object('crystals',68,floorY[68],1);object('crystals',144,floorY[144],0);
 object('crystals',386,floorY[386],1);object('crystals',476,floorY[476],0);
 object('sign',234,floorY[234]);
 object('vine',161,ceilY[161],38);object('vine',372,ceilY[372],51);
 for(let x of [106,115,161,184,222,240,379,418,427,459])object('cap',x,floorY[x],x%3);
 for(let x of [629,1359])object('gate',x,floorY[x]);
 chest(404,292);chest(704,298);chest(967,338);chest(1314,382);chest(1601,464);chest(1783,528);
 falls.push({x:328,y:296,end:344,w:13},{x:1237,y:401,end:457,w:11});
 for(let [x,t] of [[448,0],[561,1],[653,2],[753,0],[855,3],[991,4],[1094,1],[1157,2],[1245,3],[1341,4],[1410,5],[1514,3],[1581,4],[1673,1],[1767,5],[1950,6]]){
   if(x>510&&t!==6)x+=Math.floor(random()*16)-8;
   spawnList.push([x,floorY[x]-(t===1||t===3||t===6?62:2),t]);
 }
 // Buried pockets have a soft roof, so a digging wand opens a second route to treasure.
 for(let [lo,hi,base,m] of [[122,211,361,SAND],[737,784,454,ICE],[935,995,449,POWDER],[1387,1444,578,SAND],[1814,1902,678,CRYSTAL]]){
   const center=Math.floor((lo+hi)/2),width=(hi-lo)/2,py=base+Math.floor(random()*10);
   for(let x=lo;x<=hi;x++){
     const bottom=py+Math.floor(Math.sin(x*.3)*1.2);
     let a=Math.sqrt(Math.max(0,1-((x-center)/width)**2)),ceiling=bottom-Math.round((31+random()*4)*a);
     rect(x,floorY[x]+9,1,bottom-floorY[x]+9,ROCK);
     rect(x,ceiling,1,bottom-ceiling,AIR);
     if(x<lo+14&&x>lo+3)rect(x,bottom-8,1,8,m);
     if((x+seed)%9===0)rect(x,ceiling-5,2,4,CRYSTAL);
   }
   chest(center,py);object('crystals',center+12,py,1);
 }
 for(let i=0;i<65;i++)core.tick();
 for(let f of falls)rect(f.x,f.y-4,f.w,f.end-f.y+4,WATER);
}
// The aqueduct recirculates water from its intake. It stops if the pool is drained.
function circulate(){
 for(let item of chests){
   let support=()=>hard(type(at(item.x,item.y)))||hard(type(at(item.x-6,item.y)))||hard(type(at(item.x+6,item.y)));
   if(!support()&&item.y<H-3){
     item.vy=Math.min(item.vy+.13,3);
     for(let i=0;i<Math.floor(item.vy)&&!support();i++)item.y++;
   }else item.vy=0;
 }
 for(let {x,y,end,w} of falls){
   for(let i=0;i<w;i++){
     const dst=at(x+i,y-4),src=at(x+i,end+5);
     if(type(src)===WATER&&!type(dst)){
       core.change(src,AIR);core.change(dst,WATER);
     }
   }
 }
}
