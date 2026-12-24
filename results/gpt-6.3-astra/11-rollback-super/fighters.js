'use strict';
const Sprites=(()=>{
  const cache=new Map;
  const edge='#0c0920',navy='#181631',shade='#352452',hi='#584484',
    face='#ffbc80',light='#ffe3ad',skin='#bf5963',metal='#a1b9dc',white='#fff6df';
  function sprite(actor,time,knocked=false){
    const i=actor.i,m=Fight.data[i][actor.move],t=actor.t;
    const pose=knocked?'ko':actor.pose;
    let phase=m?(t<m.start?(t<m.start-3?'wind':'load'):t<m.start+m.active?'strike':t<m.start+m.active+6?'follow':'return'):'';
    const beat=Math.floor(time/8)%6,step=actor.pose==='walk'||actor.pose==='guard'?actor.walk>>2:0;
    const id=[i,pose,phase,beat,step].join('.');
    if(cache.has(id))return cache.get(id);
    const g=Pixel.surface(166,108);g.translate(80,97);
    const {box:b,line:l,poly:p}=Pixel.pen(g);
    const main=i?'#e72568':'#008cca',mid=i?'#9f134e':'#17438e',bright=i?'#ff5481':'#00eadf',
      rim=i?'#ff9e9a':'#a1fff1',accent=i?'#ff346b':'#ffcc35';
    const lift=[0,-1,-2,-2,-1,0][beat],flow=[-1,-3,-2,1,3,1][beat],
      low=['low','lowguard','crouch'].includes(pose),air=['air','jump'].includes(pose),
      walk=pose==='walk'||pose==='guard',hurt=pose==='hurt'||pose==='ko',
      guard=pose==='guard'||pose==='lowguard',hit=phase==='strike'||phase==='follow';
    let sway=walk?[0,4,7,4,0,-3][step]:0;
    let hip=[0,(i?-31:-28)+lift+(low?12:0)],chest=[2,hip[1]-15],head=[5,hip[1]-24];
    let rear=[-16+sway,0],front=[14-sway,0],rk=[-11+sway,-14],fk=[12-sway,-17];
    if(walk){hip[1]+=Math.abs(sway)>>2;if(step===1||step===5)rear[1]=-3;if(step===3)front[1]=-3}
    if(low){rk=[-10,-6];fk=[10,-12];rear=[-17,0];front=[16,0];head[0]+=2}
    if(air){rk=[-9,-19];fk=[13,-26];rear=[-14,-9];front=[7,-12]}
    if(hurt){chest[0]=-6;head[0]=-9;head[1]+=1;rk[0]=-16;fk[0]=8}
    if(phase==='load'||phase==='wind'){
      chest[0]-=4;chest[1]+=3;head[0]-=4;head[1]+=3;hip[1]+=2;
    }
    if(hit){
      chest[0]+=5;head[0]+=4;hip[0]+=3;rear[0]-=3;
      if(pose==='kick'||pose==='air'){
        hip[1]=-31;chest=[-4,-45];head=[-4,-54];fk=[18,-31];front=[40,-34];
      }else if(pose==='low'){
        chest=[-3,-25];head=[-3,-34];fk=[15,-9];front=[34,-4];
      }else if(pose==='upper'){
        chest=[4,-49];head=[5,-58];hip[1]=-32;rear=[-9,-3];
      }else if(pose==='dash'){chest=[12,-39];head=[15,-48];rear[0]=-23;front[0]=18}
    }
    function limb(a,k,z,w1,w2,c,d,h){
      const [x,y]=a,[u,v]=k,[q,r]=z;
      l(edge,x,y,u,v,w1+2);l(edge,u,v,q,r,w2+2);
      l(c,x,y,u,v,w1);l(c,u,v,q,r,w2);
      l(d,x+2,y,u+2,v-1,Math.max(2,w1-4));l(d,u+2,v,q+1,r,Math.max(1,w2-3));
      l(h,x+3,y,u+3,v-2);l(h,u+3,v,q+2,r-1);
    }
    function leg(k,z,near){
      const [x,y]=hip,[a,d]=k,[u,v]=z;
      const knee=[a,d],foot=[u,v-5];
      if(i){
        limb([x+(near?3:-2),y],knee,foot,7,5,navy,near?hi:shade,near?'#b06c9e':'#604077');
        l(edge,a-2,d+1,a+3,d-1,3);l(main,a+1,d,a+3,d-1);
        l(mid,u-2,v-8,u+2,v-9,2);
        p(edge,u-4,v-5,u+2,v-6,u+6,v-2,u+6,v,u-4,v);
        b(main,u-4,v-2,8);b(rim,u+3,v-2,2);
        b(edge,u-4,v-1,2,2);
      }else{
        limb([x+(near?3:-3),y],knee,foot,10,8,navy,near?shade:'#282044',near?'#806498':'#433569');
        p(near?hi:shade,a-5,d-4,a+4,d-1,a+2,d+2,a+4,d+3,a-5,d+1,a-3,d);
        l(edge,a-3,d+2,a+2,d+3,2);l(main,a-1,d+2,a+3,d+2);
        l(edge,u-4,v-7,u+4,v-7,3);l(bright,u-4,v-7,u+2,v-7);
        p(edge,u-5,v-6,u+3,v-7,u+4,v-4,u+9,v-2,u+9,v+1,u-5,v+1);
        p(near?metal:hi,u-4,v-5,u+1,v-6,u+4,v-3,u+7,v-2,u-4,v-2);
        b(white,u+3,v-3,3);b(main,u-4,v-4,4,2);b(near?bright:main,u-4,v-1,12);
        b(edge,u-5,v,13);
      }
    }
    function arm(s,k,w,near){
      const [a,d]=s,[x,y]=k,[u,v]=w;
      if(i){
        limb(s,k,w,5,4,near?mid:navy,near?main:shade,near?rim:main);
        l(navy,x,y,u,v,5);l(hi,x+1,y-1,u+1,v-1,2);
        b(edge,u-3,v-3,7,7);b(skin,u-2,v-2,5,5);b(light,u,v-2,3,2);
        b(bright,u-4,v-1,2,4);
      }else{
        limb(s,k,w,8,7,near?mid:navy,near?main:mid,near?bright:main);
        l(edge,x-3,y+1,x+3,y-1,3);l(bright,x-3,y,x+2,y-1);
        b(edge,u-5,v-5,10,11);b(mid,u-4,v-4,8,9);
        b(near?bright:main,u-4,v-4,8,5);b(near?rim:bright,u-3,v-4,6);
        b(navy,u-3,v,7,3);b(main,u-4,v+2,3,3);
        b(white,u+2,v-3,2,2);b(accent,u+1,v+1,3);
      }
    }
    const [x,y]=chest,[u,v]=head,[a,d]=hip;
    function sword(w,X,Y){
      const [cx,cy]=w,dx=X-cx,dy=Y-cy,len=Math.hypot(dx,dy);
      const ax=dx/len,ay=dy/len;
      const x=cx+ax*5,y=cy+ay*5;
      l(edge,cx-ax*7,cy-ay*7,X,Y,4);l(mid,cx-ax*7,cy-ay*7,x,y,2);
      l('#ff4998',x,y,X,Y,3);l('#ffd2e5',x,y-1,X,Y-1,2);l(white,x,y-1,X,Y-1);
      l(edge,x+ay*4,y-ax*4,x-ay*4,y+ax*4,3);l('#ffc15a',x+ay*4,y-ax*4,x-ay*4,y+ax*4);
      b(white,X-2,Y-1,3);b(white,X-1,Y-2,1,3);
    }
    if(pose==='ko'){g.translate(-12,-10);g.rotate(-Math.PI/2);g.translate(0,18)}
    // Cloth streamers and hair behind the silhouette.
    if(!i){
      p(edge,u-3,v,u-13,v-2,u-22,v+1,u-35,v+flow,u-42,v-3+flow,u-38,v+3+flow,u-26,v+8+flow,u-5,v+5);
      p('#ed6c36',u-4,v+1,u-22,v+2,u-36,v+1+flow,u-40,v+flow,u-34,v+5+flow,u-27,v+7+flow,u-5,v+4);
      p(accent,u-5,v+1,u-13,v-1,u-23,v+2,u-36,v+1+flow,u-39,v+flow,u-33,v+4+flow,u-25,v+5+flow,u-16,v+2,u-7,v+4);
      p('#ffed80',u-7,v+2,u-13,v,u-26,v+4+flow,u-18,v+3+flow,u-13,v+1);
    }else{
      p(edge,u-3,v-4,u-11,v-12,u-19,v-11,u-27,v-1,u-30,v+7+flow,u-36,v+10+flow,u-29,v+11+flow,u-35,v+15+flow,u-21,v+11,u-12,v-3);
      p('#94457f',u-6,v-5,u-12,v-11,u-19,v-10,u-25,v-2,u-29,v+8+flow,u-32,v+10+flow,u-25,v+8,u-30,v+13+flow,u-22,v+10,u-13,v-4);
      p('#e8aacf',u-6,v-5,u-13,v-10,u-19,v-9,u-24,v-2,u-27,v+7+flow,u-20,v+1,u-15,v-5);
      p(white,u-6,v-6,u-13,v-11,u-19,v-10,u-23,v-4,u-17,v-8,u-13,v-8);
      l(main,u-6,v-4,u-12,v+7,2);
    }
    leg(rk,rear,false);leg(fk,front,true);
    let far=[x+16,y+1],elbow=[x+9,y+9],near=[x+3,y+5],bend=[x-7,y+11];
    if(i){far=[x+17,y+6];elbow=[x+10,y+10];near=[x-13,y+11];bend=[x-10,y+7]}
    if(hurt){far=[x+12,y+9];near=[x-11,y+9];elbow=[x+7,y+6];bend=[x-9,y+4]}
    if(guard){near=[x+8,y-6];bend=[x+2,y+6];far=[x+12,y-3];elbow=[x+11,y+7]}
    if(phase==='load'||phase==='wind'){
      near=[x-13,y+5];bend=[x-12,y+10];far=[x+8,y-4];elbow=[x+5,y+4];
      if(i){far=[x-1,y-12];elbow=[x+9,y-2]}
    }
    if(hit){
      if(pose==='upper'){far=[x+9,y-19];elbow=[x+12,y-7]}
      else if(['jab','throw'].includes(pose)){far=[x+21,y];elbow=[x+12,y+1]}
      else if(['punch','dash'].includes(pose)){near=[x+25,y+2];bend=[x+11,y+2];far=[x+3,y+6]}
      else if(i){far=[x+18,y+7];elbow=[x+11,y+3];near=[x+12,y+7];bend=[x+4,y+9]}
    }
    let blade=[far[0]+28,far[1]-19];
    if(phase==='load'||phase==='wind')blade=[far[0]-29,far[1]-12];
    else if(guard)blade=[far[0]+5,far[1]-29];
    else if(hurt)blade=[far[0]+21,far[1]+15];
    else if(hit)blade=pose==='upper'?[far[0]+23,far[1]-9]:[far[0]+32,far[1]+(pose==='chop'?12:pose==='low'?9:-2)];
    if(i)sword(far,...blade);
    arm([x+4,y],elbow,far,false);
    if(i){
      p(edge,x-9,y-6,x+5,y-6,x+11,y+3,a+5,d-4,a+9,d+6,a+5,d+6,a-6,d+3,a-21,d+12+flow,a-34,d+9+flow,a-26,d+7+flow,a-13,d-3);
      p(mid,x-7,y-5,x+4,y-5,x+9,y+3,a+4,d-4,a+7,d+5,a-6,d+2,a-20,d+11+flow,a-31,d+9+flow,a-23,d+7+flow,a-12,d-3);
      p(bright,x-5,y-4,x+6,y-3,x+9,y+3,a+3,d-5,a-4,d-5,a-9,d+3,a-26,d+10+flow,a-15,d+3);
      p(navy,x-2,y-4,x+5,y-4,x+8,y+4,a+3,d-4,a+5,d+3,a-5,d+1,a-3,d-6);
      l(rim,x-4,y-4,a+3,d-5,2);l(edge,a-8,d-5,a+5,d-5,4);l('#ffd074',a-7,d-5,a+4,d-5);
      b('#ff689e',a+2,d-6,3,3);
      l(bright,a-6,d-4,a-23,d-2+flow,2);l(main,a-23,d-2+flow,a-36,d+6+flow);
    }else{
      p(edge,x-10,y-5,x-3,y-8,x+8,y-5,x+10,y+6,a+7,d-3,a+9,d+2,a-9,d+3,a-11,d,a-8,d-4);
      p(mid,x-9,y-4,x-3,y-7,x+7,y-4,x+8,y+6,a+6,d-2,a+8,d+1,a-10,d+1,a-6,d-4);
      p(main,x-8,y-4,x-1,y-6,x+5,y-4,a+5,d-4,a-9,d,a-5,d-5);
      p(bright,x-8,y-4,x-1,y-6,x+4,y-5,a-3,d-6,a-8,d-6,x-4,y+5);
      p(navy,x+1,y-4,x+6,y-4,x+8,y+5,a+5,d-3,a+2,d-3);
      l(rim,x,y-3,a+1,d-3);b(edge,a-7,d-3,14,3);b(accent,a+3,d-3,3,2);
    }
    arm([x-5,y],bend,near,true);
    // Profile, single lit eye and cut strands.
    p(edge,u-7,v-6,u+3,v-8,u+7,v-3,u+6,v,u+8,v+2,u+6,v+3,u+5,v+7,u-1,v+6,u-6,v+2);
    p(skin,u-4,v-4,u+5,v-4,u+5,v,u+7,v+2,u+5,v+2,u+4,v+6,u,v+5,u-4,v+1);
    p(i?'#ffdcbe':face,u-2,v-2,u+5,v-3,u+5,v,u+6,v+2,u+4,v+2,u+4,v+5,u+1,v+4);
    b(edge,u+2,v,4);b(white,u+2,v+1,3);b(edge,u+4,v+1);b(skin,u+3,v+3,2);
    if(!i){
      p(edge,u-5,v+4,u-8,v+1,u-7,v,u-11,v-4,u-7,v-4,u-10,v-9,u-4,v-7,u-5,v-13,u,v-10,u+3,v-13,u+4,v-9,u+10,v-10,u+6,v-5,u+9,v-6,u+5,v-2,u+2,v-3,u,v+1,u-2,v-1);
      p('#143365',u-6,v+1,u-8,v-3,u-4,v-3,u-8,v-7,u-3,v-5,u-4,v-10,u,v-7,u+3,v-11,u+3,v-7,u+8,v-9,u+4,v-5,u+6,v-5,u,v-3,u-3,v);
      p('#137faa',u-7,v-7,u-2,v-5,u-3,v-9,u+1,v-6,u+1,v-8,u+4,v-7,u-2,v-3);
      l(bright,u+4,v-8,u+7,v-9);l(rim,u-4,v-11,u-1,v-9);
      l(accent,u-6,v+2,u+3,v+6,3);b('#ff8531',u-3,v+6,6);b('#ffe667',u-6,v+2,5);
    }else{
      p(edge,u-5,v+5,u-8,v-3,u-6,v-8,u-1,v-10,u+5,v-8,u+8,v-3,u+7,v,u+3,v-3,u-1,v+6,u-2,v+2);
      p('#be89b6',u-5,v+3,u-7,v-3,u-5,v-7,u,v-9,u+5,v-7,u+7,v-2,u+3,v-4,u-1,v+4,u-2,v);
      p('#ffe6da',u-6,v-4,u-4,v-7,u+1,v-9,u+5,v-7,u+7,v-2,u+3,v-5,u,v+1,u,v-4,u-4,v);
      l(white,u-4,v-7,u+1,v-8,2);b(bright,u-8,v-7,3,4);
      l(main,u-4,v+4,u+3,v+6,3);b(rim,u-2,v+4,4);
    }
    if(cache.size>520)cache.clear();
    cache.set(id,g.canvas);return g.canvas;
  }
  function paint(g,actor,time,ko){
    const img=sprite(actor,time,ko);
    g.save();g.translate(actor.x,Fight.floor-actor.y);g.scale(actor.face,1);
    g.drawImage(img,-80,-97);g.restore();
  }
  return {paint,sprite};
})();
