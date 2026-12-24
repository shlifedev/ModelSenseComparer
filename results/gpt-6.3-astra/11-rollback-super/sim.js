'use strict';
// Pure 60 Hz combat. Coordinates are in the 320 x 200 stage's logical pixels.
const Fight = (() => {
  const L=16, M=32, H=64, G=128, LEFT=1, RIGHT=2, UP=4, DOWN=8;
  const names=['KAI','YUNA'], supers=['VOLT BREAKER','LUNAR EDGE'];
  // Startup is the number of inactive ticks before the first active tick.
  function move(label,pose,start,active,recover,reach,top,bottom,dmg,stun,block,stop,extra={}) {
    return {label,pose,start,active,recover,reach,top,bottom,dmg,stun,block,stop,
      push:5,level:'mid',cancel:'',window:0,step:0,inv:0,scale:80,...extra};
  }
  const light={cancel:'mh123u',window:7}, medium={cancel:'h123u',window:8},
        heavy={cancel:'123u',window:8}, special={cancel:'u',window:9};
  const common={
    g:move('잡기','throw',5,3,23,25,39,3,142,29,0,6,{level:'throw',push:36,lift:5}),
    a:move('점프 킥','air',5,12,10,36,31,-2,86,18,13,5,{level:'high',push:9}),
  };
  const data=[{
    ...common,
    l:move('잽','jab',3,3,8,32,45,23,43,13,8,3,light),
    m:move('바디 블로','punch',6,4,11,39,39,14,72,16,10,5,{...medium,step:1}),
    h:move('해머 킥','kick',10,5,16,48,47,13,111,21,15,7,{...heavy,push:11,level:'high',step:1}),
    d:move('로우 킥','low',5,5,11,38,16,0,55,14,10,4,{...light,level:'low'}),
    1:move('볼트 러시','dash',7,6,17,40,39,12,112,20,13,6,{...special,step:4,push:17}),
    2:move('라이징 너클','upper',5,10,23,32,66,6,140,23,16,8,{...special,inv:6,lift:6,push:10,step:1}),
    3:move('슬라이드','low',10,9,19,44,19,0,120,24,13,6,{...special,step:3,push:15,level:'low'}),
    u:move(supers[0],'upper',62,1,29,320,99,0,99,21,16,4,{push:7,scale:94})
  },{
    ...common,
    l:move('칼등 치기','jab',5,3,9,41,43,21,47,14,8,3,light),
    m:move('가로 베기','slash',8,4,14,58,45,16,78,18,12,5,medium),
    h:move('내려 베기','chop',14,5,19,66,61,6,124,23,15,8,{...heavy,level:'high',push:13}),
    d:move('발목 베기','low',7,5,15,53,16,0,58,14,10,4,{...light,level:'low'}),
    1:move('월광파','wave',13,1,24,0,34,8,108,19,13,5,{...special,projectile:true,push:10}),
    2:move('승월참','upper',7,9,24,51,70,10,136,24,15,7,{...special,lift:5,inv:7,push:13}),
    3:move('잔월 베기','slash',12,6,21,63,35,0,130,25,15,7,{...special,level:'low',step:2,push:14}),
    u:move(supers[1],'chop',62,1,29,320,99,0,99,21,16,4,{push:7,scale:94})
  }];
  const hits=[62,89,119], duration=149, intro=9;
  function fighter(i) {
    return {i,x:i?217:103,y:0,vy:0,face:i?-1:1,hp:1000,trail:1000,meter:100,
      move:'',t:0,pose:'idle',hit:false,stun:0,block:false,low:false,chain:0,scale:100,
      prev:0,history:'',queue:'',buffer:0,guard:0,walk:0,push:0};
  }
  const initial=()=>({frame:0,round:1,time:99*60,end:0,winner:-1,stop:0,cinema:null,grab:null,
    p:[fighter(0),fighter(1)],shots:[],score:[0,0]});
  const copy=s=>({...s,p:s.p.map(p=>({...p})),shots:s.shots.map(b=>({...b})),
    cinema:s.cinema&&{...s.cinema},grab:s.grab&&{...s.grab},score:s.score.slice()});
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function direction(k,f){
    return 5+f*(Number(!!(k&RIGHT))-Number(!!(k&LEFT)))+3*(Number(!!(k&UP))-Number(!!(k&DOWN)));
  }
  // Ignore neutral, repeated directions, and a few stray diagonals. A fast 26 also counts as 236.
  function motion(history,pattern,limit) {
    const h=history.slice(-limit).replace(/5/g,'').replace(/(.)\1+/g,'$1');
    let at=h.length-1;
    for(let i=pattern.length-1;i>=0;i--){
      let miss=0;
      while(at>=0 && h[at]!==pattern[i]){if(++miss>2)return false;at--}
      if(at--<0)return false;
    }
    return true;
  }
  function command(history,key,meter,low){
    const has=(a,n=17)=>motion(history,a,n);
    if(key&G || (key&(L|M))===(L|M))return 'g';
    if(meter>=100 && (key&H) && has('2626',32))return 'u';
    if((key&M) && (has('623')||has('626')))return '2';
    if((key&H) && (has('214')||has('24')))return '3';
    if((key&L) && (has('236')||has('26')))return '1';
    return low?'d':(key&H)?'h':(key&M)?'m':'l';
  }
  function controls(p,k){
    const d=direction(k,p.face),press=k&~p.prev;
    p.history=(p.history+d).slice(-36);
    if(press&240){
      p.queue=command(p.history,(press&240)|((k&(L|M))===(L|M)?L|M:0),p.meter,d<=3);
      p.buffer=6;
    }
    p.prev=k;
    return {d,jump:!!(press&UP)};
  }
  function event(list,s,i,type,move,x,y,part=0){
    // A position correction is the same contact, not a second impact.
    const id=[s.frame,i,type,move,part,list.length].join('/');
    list.push({id,f:s.frame,i,type,move,x,y});
  }
  function reset(p){p.move='';p.t=0;p.hit=false}
  function start(p,key,s,events){
    reset(p);p.move=key;p.pose=data[p.i][key].pose;p.guard=0;p.buffer=0;
    if('123u'.includes(key))p.history='';
    if(key==='u'){
      p.meter=0;
      s.cinema={i:p.i,t:0};
      s.shots.length=0;
      event(events,s,p.i,'super',key,p.x,110);
    }
  }
  function tickPlayer(s,p,input,events){
    const {d,jump}=input;
    p.guard=0;
    if(p.y>0 || p.vy>0){
      p.y+=p.vy;p.vy--;
      if(p.y<=0){p.y=0;p.vy=0;if(p.move==='a')reset(p)}
    }
    if(p.push){p.x+=p.push;p.push-=Math.sign(p.push)}
    if(p.stun){
      p.pose=p.block?(p.low?'lowguard':'guard'):'hurt';
      if(p.block && [1,4,7].includes(d))p.low=d===1;
      p.guard=p.block?(p.low?2:1):0;
      p.stun--;
      if(!p.stun){p.block=false;p.chain=0;p.scale=100}
      p.buffer=Math.max(0,p.buffer-1);
      return;
    }
    if(p.move){
      const m=data[p.i][p.move];
      if(++p.t>=m.start+m.active+m.recover)reset(p);
    }
    if(!p.move)p.face=p.x<s.p[1-p.i].x?1:-1;
    if(p.buffer){
      const m=data[p.i][p.move],key=p.y?'a':p.queue;
      if((!m|| (p.hit && m.cancel.includes(key) && p.t<m.start+m.active+m.window)) &&
          (key!=='u'||p.meter>=100)){
        start(p,key,s,events);
      }
      p.buffer=Math.max(0,p.buffer-1);
    }
    if(p.move){
      const m=data[p.i][p.move];
      if(p.t<m.start+m.active)p.x+=m.step*p.face;
      if(p.t===m.start && m.projectile){
        s.shots.push({i:p.i,x:p.x+p.face*20,dir:p.face,key:p.move,born:s.frame});
        event(events,s,p.i,'cast',p.move,p.x,136);
      }
      return;
    }
    if(jump&&!p.y){p.vy=10;p.y=1;event(events,s,p.i,'jump','',p.x,159)}
    if(p.y){p.pose='jump';p.x+=((d-1)%3-1)*p.face*2;return}
    if(d===4||d===1){p.guard=d===1?2:1;p.pose=d===1?'lowguard':'guard'}
    else p.pose=d<4?'crouch':d===6?'walk':'idle';
    if(d===6||d===4){
      p.x+=(d===4?-1:p.i?2:3)*p.face;
      p.walk=(p.walk+1)%24;
    }
  }
  function space(s){
    const [a,b]=s.p;
    for(const p of s.p)p.x=clamp(p.x,17,303);
    if(Math.abs(a.y-b.y)<42&&Math.abs(b.x-a.x)<23){
      const [l,r]=a.x<b.x?[a,b]:[b,a];
      l.x=clamp(Math.floor((l.x+r.x-23)/2),17,280);r.x=l.x+23;
    }
  }
  const floor=160;
  function body(p){
    const h=['low','lowguard','crouch'].includes(p.pose)?33:p.y?45:54;
    return [p.x-10,floor-p.y-h,20,h];
  }
  function attack(p,showContact=false){
    const m=data[p.i][p.move];
    if(p.move==='u')return hits.includes(p.t)?[0,61,320,99]:null;
    if(!m||(p.hit&&!showContact)||m.projectile||p.t<m.start||p.t>=m.start+m.active)return null;
    return [p.x-(p.face<0?m.reach:0),floor-p.y-m.top,m.reach,m.top-m.bottom];
  }
  const orb=b=>[b.x-7,125,14,28];
  const touches=(a,b)=>a&&a[0]+a[2]>=b[0]&&a[0]<=b[0]+b[2]&&a[1]+a[3]>=b[1]&&a[1]<=b[1]+b[3];
  function resolve(s,p,q,key,events,part=0){
    const m=data[p.i][key],grab=m.level==='throw';
    const block=!!q.guard&&!grab&&(m.level==='mid'||(m.level==='high'?q.guard===1:q.guard===2));
    reset(q);q.block=block;q.low=q.guard===2;
    q.pose=block?(q.low?'lowguard':'guard'):'hurt';
    q.stun=block?m.block:m.stun;
    let damage=block?Math.floor(m.dmg/12):Math.floor(m.dmg*q.scale/100);
    q.hp=Math.max(0,q.hp-damage);
    if(!block){
      q.chain++;q.scale=Math.max(35,Math.floor(q.scale*m.scale/100));
      if(m.lift){q.vy=m.lift;q.y++}
    }
    const dir=q.x>=p.x?1:-1;
    q.push=dir*(block?2:Math.round(Math.sqrt(2*m.push))-1);
    if(key!=='u')p.meter=Math.min(100,p.meter+(block?9:18));
    q.meter=Math.min(100,q.meter+(block?5:11));
    s.stop=Math.max(s.stop,block?Math.ceil(m.stop/2):m.stop);
    event(events,s,p.i,block?'guard':grab?'throw':'hit',key,q.x-dir*7,floor-q.y-(m.level==='low'?12:30),part);
  }
  function finish(s,events){
    if(s.time>0&&s.p.every(p=>p.hp>0))return;
    s.end=145;
    const diff=s.p[0].hp-s.p[1].hp;
    s.winner=diff===0?-1:diff>0?0:1;
    if(s.winner>=0)s.score[s.winner]++;
    event(events,s,0,'ko','',160,92);
  }
  function visibleCinema(s){
    return s.cinema&&s.cinema.t>=intro?s.cinema:null;
  }
  function step(s,inputs){
    const events=[];
    s.frame++;
    if(s.end){
      for(const p of s.p){
        p.trail=Math.max(p.hp,p.trail-6);
        if(s.end<137){p.y=Math.max(0,p.y-5);reset(p);p.pose=p.hp?'idle':'hurt'}
      }
      if(!--s.end){
        s.end=0;s.round++;s.time=99*60;s.stop=0;s.p=[fighter(0),fighter(1)];s.shots=[];
        s.winner=-1;
      }
      return events;
    }
    const keys=s.p.map((p,i)=>controls(p,inputs[i]));
    for(const p of s.p)p.trail=Math.max(p.hp,p.trail-3);
    if(s.cinema){
      const c=s.cinema,p=s.p[c.i],q=s.p[1-c.i];
      p.t=++c.t;
      if(c.t<duration-6)for(const a of s.p)a.buffer=0;
      if(c.t===intro)event(events,s,c.i,'flash','u',p.x,115);
      if(hits.includes(c.t)){
        q.guard=q.stun&&!q.block?0:(!q.move&&[1,4].includes(keys[q.i].d)?(keys[q.i].d===1?2:1):0);
        resolve(s,p,q,'u',events,c.t);
        q.x+=q.push;space(s);
      }
      if(s.stop)s.stop--;
      if(c.t>=duration-1){
        s.cinema=null;reset(p);p.pose='idle';q.stun=0;reset(q);q.chain=0;q.scale=100;q.block=false;q.push=0;q.pose='idle';
        finish(s,events);
      }
      return events;
    }
    if(s.stop){s.stop--;return events}
    if(s.grab){
      const box=s.grab,p=s.p[box.i],q=s.p[1-box.i],t=++box.t;
      // Over-the-shoulder throw. Shift both fighters at a wall, preserving spacing.
      const shift=p.face*(22-3*t);
      p.x=clamp(box.origin,Math.max(17,17-shift),Math.min(303,303-shift));
      q.x=p.x+shift;q.y=Math.floor(t*(16-t)*.75);q.vy=0;
      for(const a of s.p)a.buffer=0;
      if(t===16){
        p.face*=-1;q.face=-p.face;
        resolve(s,p,q,'g',events);s.grab=null;finish(s,events);
      }
      return events;
    }
    s.time--;
    for(const p of s.p){
      tickPlayer(s,p,keys[p.i],events);
      if(s.cinema)return events;
    }
    space(s);
    for(const b of s.shots)b.x+=4*b.dir;
    const contacts=[];
    function test(i,key,rect){
      const p=s.p[i],q=s.p[1-i],m=data[q.i][q.move];
      if(!touches(rect,body(q)) || (m&&q.t<m.inv) || (key==='g'&&(q.y||q.stun)))return false;
      contacts.push([p,q,key]);return true;
    }
    s.shots=s.shots.filter(b=>b.x>-8&&b.x<328&&!test(b.i,b.key,orb(b)));
    for(const p of s.p)if(test(p.i,p.move,attack(p)))p.hit=true;
    if(contacts.length===1&&contacts[0][2]==='g'){
      const [p,q]=contacts[0];
      reset(q);q.pose='hurt';q.push=0;
      s.grab={i:p.i,t:0,origin:p.x};
    }else for(const h of contacts)resolve(s,...h,events);
    if(!s.grab)finish(s,events);
    return events;
  }
  // Hash the entire serializable snapshot (including input buffers, shot order and cinematic state).
  function hash(s){
    let h=2166136261;
    const v=JSON.stringify(s);
    for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
    return h>>>0;
  }
  return {L,M,H,G,LEFT,RIGHT,UP,DOWN,names,supers,data,hits,duration,intro,visibleCinema,initial,copy,direction,step,body,attack,orb,hash,floor,clamp,command};
})();
