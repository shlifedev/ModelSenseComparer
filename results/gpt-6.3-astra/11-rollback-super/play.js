'use strict';
const Play=(()=>{
  const {L,M,H,G,UP,DOWN,LEFT,RIGHT}=Fight;
  const buttons=[
    {KeyA:LEFT,KeyD:RIGHT,KeyW:UP,KeyS:DOWN,KeyJ:L,KeyK:M,KeyL:H,KeyU:G},
    {ArrowLeft:LEFT,ArrowRight:RIGHT,ArrowUp:UP,ArrowDown:DOWN,Digit1:L,Digit2:M,Digit3:H,Digit0:G,
     Numpad1:L,Numpad2:M,Numpad3:H,Numpad0:G}
  ];
  function seq(dirs,key,f){
    const keys=[0,DOWN| (f>0?LEFT:RIGHT),DOWN,DOWN|(f>0?RIGHT:LEFT),f>0?LEFT:RIGHT,0,f>0?RIGHT:LEFT];
    return [...dirs].flatMap((d,i)=>[keys[d],keys[d]|(i===dirs.length-1?key:0)]).concat(0);
  }
  // CPU operates the same buttons as a human, using the state on its own screen.
  class CPU{
    constructor(seed){this.rand=Link.random(seed);this.keys=[];this.round=0;this.age=0}
    read(s,i){
      const p=s.p[i],q=s.p[1-i],dist=Math.abs(p.x-q.x),f=p.face;
      const go=f>0?RIGHT:LEFT,back=f>0?LEFT:RIGHT,r=this.rand();
      if(s.end||this.round!==s.round){
        this.round=s.round;this.keys=[];this.age=0;this.next=i?315:123;
        if(s.end)return 0;
      }
      if(s.cinema){
        this.keys=[];
        return s.cinema.i!==i&&p.guard?back:0;
      }
      this.age++;
      if(this.keys.length)return this.keys.shift();
      const hold=(k,n)=>{this.keys=Array(n).fill(k)};
      if(p.stun&&!p.block)return 0;
      if(p.meter===100&&this.age>=this.next&&!p.move&&!p.y){
        this.keys=seq('236236',H,f);this.next=this.age+185;
      }else if(p.move||s.stop){
        if(p.hit&&['l','m','d','h'].includes(p.move)&&r<.32){
          this.keys=p.move==='m'?seq(i?'623':'236',i?M:L,f):[p.move==='h'?0:M,0];
        }
      }else if(!p.y&&(q.move||s.shots.some(b=>b.i!==i))&&r<.48){
        hold(back|(r<.18?DOWN:0),11);
      }else if(dist>(i?67:46)){
        if(i&&r<.40)this.keys=seq('236',L,f);
        else if(!i&&r<.20)this.keys=seq('236',L,f);
        else hold(go|((r>.91&&!p.y)?UP:0),7+Math.floor(this.rand()*10));
      }else if(i&&dist<38&&r<.13)hold(back|UP,14);
      else if(r<.31)hold(r<.14?0:back,9);
      else if(dist<32&&r<.41)this.keys=[G,0];
      else if(r<.53)this.keys=seq('214',H,f);
      else if(r<.63)this.keys=seq('623',M,f);
      else this.keys=[dist<32?(r<.73?DOWN|L:L):r<.84?M:H,0,0];
      return this.keys.shift()||0;
    }
  }
  // Reference recording is independent of the link. Random bursts include directed motions.
  function verify(){
    const total=10000,rand=Link.random(0x716458),entries=[null],ref=Fight.initial();
    const expected=new Map,hashes=[0],queues=[[],[]];
    const cinema=[null];
    const stamp=c=>c?c.i+'/'+c.t:null;
    let supers=0,hits=0;
    for(let n=1;n<=total;n++){
      const keys=queues.map((buf,i)=>{
        const p=ref.p[i],go=p.face>0?RIGHT:LEFT,r=rand();
        if(!buf.length){
          if(r<.22)buf.push(...seq(r<.08?'236236':r<.13?'623':r<.17?'236':'214',
             r<.08?H:r<.13?M:r<.17?L:H,p.face));
          else {
            let dir=rand()<.55?go:Math.floor(rand()*16),len=1+Math.floor(rand()*6);
            buf.push(dir|(rand()<.65?16<<Math.floor(rand()*4):0),...Array(len).fill(dir));
          }
        }
        return buf.shift();
      });
      entries.push(keys);
      for(const e of Fight.step(ref,keys)){
        expected.set(e.id,e);supers+=Number(e.type==='super');hits+=Number(e.type==='hit');
      }
      hashes.push(Fight.hash(ref));
      cinema.push(stamp(Fight.visibleCinema(ref)));
    }
    const results=[0,1].map(()=>({seen:new Set,extra:0,dup:0,count:0,bad:0,first:0}));
    const config={latency:120,jitter:30,loss:5};
    const session=new Link.Session(config,results.map(r=>e=>{
      if(r.seen.has(e.id))r.dup++;
      if(!expected.has(e.id))r.extra++;
      r.seen.add(e.id);
    }),results.map(r=>(f,s)=>{
      if(++r.count!==f||Fight.hash(s)!==hashes[f]){r.bad++;if(!r.first)r.first=f}
    }),0x512376);
    const read=f=>entries[f];
    session.prime(read);
    let desync=0,visible=0;
    while(session.peers.some(p=>p.confirmed<total)&&session.clock<total+500){
      const before=session.frame;
      session.run(read,total);
      if(session.frame!==before){
        const target=cinema[session.frame];
        if(target)visible++;
        if(session.peers.some(p=>stamp(Fight.visibleCinema(p.s))!==target))desync++;
      }
    }
    const checks=[];
    function check(name,measured,expected,pass=measured===expected){checks.push({name,pass,measured,expected})}
    results.forEach((r,i)=>{
      const peer=session.peers[i],label='Client '+(i?'B':'A')+' · ';
      let missing=0;
      for(const id of expected.keys())missing+=Number(!r.seen.has(id));
      check(label+'확정 프레임',r.count,total);
      check(label+'상태 해시 불일치',r.bad,0);
      if(r.first)check(label+'첫 불일치 프레임',r.first,0);
      check(label+'확정 사운드',r.seen.size,expected.size);
      check(label+'사운드 중복',r.dup,0);
      check(label+'사운드 누락',missing,0);
      check(label+'기준에 없는 사운드',r.extra,0);
      check(label+'최대 롤백 깊이',peer.maxDepth,'1 ~ 8 F',peer.maxDepth>0&&peer.maxDepth<=8);
    });
    check('초필살기 연출 프레임 불일치',desync,0);
    check('초필살기 연출 프레임',visible,'> 0',visible>0);
    const cancelled=session.peers.reduce((sum,p)=>sum+p.journal.cancelled,0);
    check('예측 취소 이벤트',cancelled,'> 0',cancelled>0);
    check('손실 패킷',session.dropped,'> 0',session.dropped>0);
    check('초필살기 발생',supers,'> 0',supers>0);
    check('타격 발생',hits,'> 0',hits>0);
    return {done:true,checks};
  }
  return {CPU,buttons,verify,seq};
})();
