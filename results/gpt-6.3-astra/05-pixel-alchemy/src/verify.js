function countMat(x,y,w,h,m){
 let total=0;
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)total+=type(at(i,j))===m;
 return total;
}
function verifyWater(){
 clearWorld(1234);rect(903,451,130,92,WALL);rect(905,453,126,88,AIR);
 rect(906,454,54,72,WATER);
 const begin=countMat(905,453,126,88,WATER);
 let min=begin,max=begin;
 for(let i=1;i<=10000;i++){
   core.tick();
   const n=countMat(905,453,126,88,WATER);min=Math.min(min,n);max=Math.max(max,n);
 }
 const end=countMat(905,453,126,88,WATER);
 return {name:'밀폐 용기 · 물 보존',pass:min===max&&end===begin&&begin===3888,measured:end,expected:begin,info:'10,000 ticks · 최소 '+min+' / 최대 '+max};
}
function verifySand(){
 clearWorld(321);
 rect(680,600,689,3,WALL);
 for(let t=0;t<1800;t++){
   if(t<1200)for(let dx=-6;dx<=6;dx++){
     const p=at(1024+dx,324);
     if(!type(p))core.change(p,SAND);
   }
   core.tick();
 }
 let l=countMat(680,324,344,276,SAND),r=countMat(1025,324,344,276,SAND),center=countMat(1024,324,1,276,SAND);
 const diff=100*Math.abs(l-r)/(l+r+center);
 return {name:'중앙 낙하 · 모래 대칭',pass:l+r>15000&&diff<=2,measured:+diff.toFixed(3),expected:'≤ 2%',info:'좌 '+l+' / 중앙 '+center+' / 우 '+r};
}
function verifySpeed(){
 clearWorld(516);
 // One stream of falling grains every other row. Every 32x32 chunk changes.
 for(let y=2;y<H-2;y+=2)rect(2,y,W-4,1,SAND);
 let times=[],min=2048;
 for(let i=0;i<24;i++){
   let start=performance.now(),active=core.tick(),elapsed=performance.now()-start;
   min=Math.min(min,active);if(i>=4)times.push(elapsed);
 }
 times.sort((a,b)=>a-b);
 const ms=times.reduce((a,b)=>a+b,0)/times.length;
 return {name:'전체 활성 · 틱 시간',pass:min===2048&&ms<=1000/60,measured:+ms.toFixed(2),expected:'≤ 16.67 ms',info:min+' / 2048 chunks · 20회 평균, 중앙값 '+times[10].toFixed(2)+' ms'};
}
