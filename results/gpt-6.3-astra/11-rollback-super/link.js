'use strict';
const Link=(()=>{
  const tick=1000/60, limit=8;
  function random(seed){
    let x=seed>>>0;
    return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296};
  }
  const delayFor=c=>Math.max(0,Math.ceil((c.latency+c.jitter)/tick)+(c.loss?c.loss>=10?4:2:0)-limit);
  // Side effects live outside snapshots. Only the final timeline after replay is reconciled.
  class Journal {
    constructor(sink){
      this.sink=sink;this.pending=new Map;this.fx=[];this.log=[];this.cancelled=0;this.confirmed=0;
    }
    record(e,status){
      this.log.unshift({e,status});
      if(this.log.length>64)this.log.pop();
    }
    reconcile(timeline,oldConfirmed,head,confirmed){
      const valid=new Map;
      for(let f=oldConfirmed+1;f<=head;f++)
        for(const e of timeline.get(f).events)valid.set(e.id,e);
      for(const [id,item] of this.pending)if(!valid.has(id)){
        item.fade=head;this.pending.delete(id);
        this.record(item.e,'cancel');this.cancelled++;
      }
      for(const [id,e] of valid){
        let item=this.pending.get(id);
        if(!item){
          item=this.fx.find(v=>v.fade!==null&&v.e.id===id);
          if(item)item.fade=null;
          else {item={e,x:e.x,y:e.y,fade:null,ok:false};this.fx.push(item)}
          this.pending.set(id,item);
          if(e.f>confirmed)this.record(e,'predict');
        }
        item.e=e;
        if(e.f<=confirmed){
          this.pending.delete(id);item.ok=true;this.record(e,'confirm');
          this.confirmed++;this.sink?.(e);
        }
      }
      for(const item of this.fx){
        item.x+=(item.e.x-item.x)*.5;
        item.y+=(item.e.y-item.y)*.5;
      }
      this.fx=this.fx.filter(item=>item.fade!==null?head-item.fade<6:head-item.e.f<24);
    }
  }
  class Peer {
    constructor(index,sink,onFrame){
      this.index=index;this.s=Fight.initial();this.onFrame=onFrame;
      this.journal=new Journal(sink);
      this.frames=new Map;this.remote=new Map([[0,0]]);
      this.known=0;this.confirmed=0;this.depth=0;this.maxDepth=0;this.rollbacks=0;
      this.graph=new Uint8Array(160);this.cursor=0;
    }
    receive(packet){
      for(let j=0;j<packet.keys.length;j++){
        const f=packet.from+j;
        if(f>this.known)this.remote.set(f,packet.keys[j]);
      }
      while(this.remote.has(this.known+1))this.known++;
    }
    simulate(f,local){
      const remote=this.remote.get(f)??this.remote.get(this.known);
      const before=Fight.copy(this.s);
      const events=Fight.step(this.s,this.index?[remote,local]:[local,remote]);
      this.frames.set(f,{before,local,remote,events});
    }
    advance(next,local){
      const old=this.s.frame;
      this.depth=0;
      for(let f=this.confirmed+1;f<=Math.min(old,this.known);f++){
        const row=this.frames.get(f);
        if(row.remote===this.remote.get(f))continue;
        this.depth=old-f+1;
        if(this.depth>limit)throw Error('rollback overflow');
        this.s=row.before;this.rollbacks++;this.maxDepth=Math.max(this.maxDepth,this.depth);
        for(let t=f;t<=old;t++)this.simulate(t,this.frames.get(t).local);
        break;
      }
      if(next>old)this.simulate(next,local);
      this.graph[this.cursor++%this.graph.length]=this.depth;
      const commit=Math.min(next,this.known);
      this.journal.reconcile(this.frames,this.confirmed,next,commit);
      for(let t=this.confirmed+1;t<=commit;t++){
        this.onFrame?.(t,t===next?this.s:this.frames.get(t+1).before);
        this.frames.delete(t);this.remote.delete(t-1);
      }
      this.confirmed=commit;
    }
  }
  // Both directions use independent datagrams with an overlapping input window.
  // The shared runner provides a clock, never a shared combat state.
  class Session{
    constructor(config,sinks=[],checks=[],seed=0x47baf1){
      this.config=config;this.wire={...config};this.rand=random(seed);this.queue=[];this.clock=0;this.sent=0;
      this.peers=[0,1].map(i=>new Peer(i,sinks[i],checks[i]));
      this.raw=new Map([[0,[0,0]]]);this.delay=0;this.dropped=0;this.waits=0;this.frame=0;
    }
    prime(source=()=>[0,0]){
      this.delay=delayFor(this.config);
      this.clock=-this.delay;
      while(this.sent<this.delay){
        this.raw.set(++this.sent,source(this.sent));
        this.send();this.clock++;
      }
    }
    send(){
      for(let i=0;i<2;i++){
        if(this.rand()*100<this.wire.loss){this.dropped++;continue}
        const ms=Math.max(0,this.wire.latency+(2*this.rand()-1)*this.wire.jitter);
        const from=Math.max(1,Math.min(this.sent-31,this.frame-8)),keys=[];
        for(let f=from;f<=this.sent;f++)keys.push(this.raw.get(f)[i]);
        this.queue.push({to:1-i,due:this.clock+Math.ceil(ms/tick),from,keys});
      }
    }
    run(getInput,cap=Infinity){
      this.clock++;
      const want=delayFor(this.config);
      const head=this.frame+1;
      // Insert held samples on a delay increase. Drain only redundant held samples when decreasing.
      if(this.sent<cap){
        const tail=this.raw.get(this.sent);
        while(this.sent<Math.min(head+want-1,cap))this.raw.set(++this.sent,tail);
        const sample=getInput(this.sent+1);
        if(this.sent<head+want || sample[0]!==tail[0]||sample[1]!==tail[1]){
          this.raw.set(++this.sent,sample);
        }
      }
      this.delay=Math.max(0,this.sent-head);
      // A rising latency slider fills the local buffer first. Ramp the wire over
      // a few ticks so an abrupt change cannot leave a hole in the packet stream.
      for(const k of ['latency','jitter'])this.wire[k]=Math.min(this.config[k],this.wire[k]+6);
      this.wire.loss=this.config.loss;
      this.send();
      this.queue=this.queue.filter(packet=>{
        if(packet.due>this.clock)return true;
        this.peers[packet.to].receive(packet);return false;
      });
      const slow=Math.min(...this.peers.map(p=>p.known));
      const next=Math.min(cap,head,slow+limit);
      if(next<head&&head<=cap)this.waits++;
      this.peers.forEach((p,i)=>p.advance(next,this.raw.get(next)[i]));
      this.frame=next;
      this.raw.delete(next-48);
    }
  }
  return {Session,random,limit,delayFor,tick};
})();
