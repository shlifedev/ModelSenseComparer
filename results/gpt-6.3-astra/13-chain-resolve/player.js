// The timeline uses only dependency edges. All nodes at one depth share a beat.
(function(root){
  'use strict';
  const E=root.StarEngine;
  function plan(events){
    const depth=[], beats=[];
    for(const e of events){
      let d=0;
      for(const id of e.after) {
        if(depth[id]===undefined) throw Error('Missing prerequisite '+id);
        d=Math.max(d,depth[id]+1);
      }
      depth[e.id]=d;
      (beats[d]??=[]).push(e);
    }
    let time=0;
    return beats.map((items,i)=>{
      const last=i===beats.length-1;
      const hold=last?700:0;
      const ms=last?620:Math.round(34 + 371/(1 + i*0.142)**1.25);
      const beat={items,i,hold,begin:time,at:time+hold,ms};
      time+=ms+hold;
      return beat;
    });
  }
  function project(view,beat){
    view.step++;
    for(const e of beat.items){
      view.count++;
      if(e.moves!==undefined){view.moves=e.moves;view.waves=e.waves;}
      if(e.w) view.wave=e.w;
      if(e.extra) view.waves+=e.extra;
      if(e.delta) {view.score+=e.delta; view.gain+=e.delta;}
      if(e.card!==undefined){
        if(e.delta) view.benefit[e.card]+=e.delta;
        if(e.extra) view.extra[e.card]=true;
      }
      if(e.cells) for(const i of e.cells) view.board[i]=-1;
      if(e.board) view.board=e.board.slice();
    }
  }
  // Virtual elapsed time: the UI and the headless runner advance this same clock.
  class Player {
    constructor(run,onBeat,onHold){
      this.run=run; this.onBeat=onBeat; this.onHold=onHold;
      this.beats=plan(run.events);
      const end=this.beats[this.beats.length-1];
      this.duration=end.at+end.ms;
      this.reset();
    }
    reset(){
      const b=this.run.before;
      this.view={score:b.score,moves:b.moves,round:b.round,board:b.board.slice(),step:0,
        count:0,wave:0,waves:b.round,gain:0n,benefit:Array(E.cards.length).fill(0n),extra:[]};
      this.pos=0;this.cursor=0;this.held=false;this.done=false;
    }
    seek(step){
      this.reset();
      const limit=Math.max(1,Math.min(step,this.beats.length));
      while(this.cursor<limit)project(this.view,this.beats[this.cursor++]);
      this.pos=this.beats[this.cursor-1].at;
      this.held=this.cursor===this.beats.length;
    }
    advance(dt,speed){
      this.pos=speed===Infinity?this.duration:Math.min(this.duration,this.pos+dt*speed);
      while (this.cursor<this.beats.length){
        const b=this.beats[this.cursor];
        if(b.at>this.pos) {
          if(!this.held&&b.hold&&this.pos>=b.begin) {this.held=true;this.onHold?.(this);}
          break;
        }
        project(this.view,b);
        this.cursor++;
        this.onBeat?.(this,b);
      }
      this.done=this.pos>=this.duration;
      return this.done;
    }
  }
  class Session {
    constructor(initial, hooks={}){
      this.state=initial; this.hooks=hooks; this.queued=null; this.last=null; this.player=null;
    }
    input(index){
      if(this.player) {
        if(this.state.phase==='lost'||this.state.phase==='win') return false;
        this.queued=this.queued===index?null:index;
        return true;
      }
      if(this.state.phase!=='play') return false;
      this.last=E.resolve(this.state,index);
      this.state=this.last.result; // Committed before the first beat.
      this.play(false);
      return true;
    }
    play(replay){
      if(this.player||!this.last) return;
      this.replaying=replay;
      this.player=new Player(this.last,this.hooks.beat,this.hooks.hold);
      this.hooks.start?.(this.player,replay);
    }
    advance(dt,speed){
      const p=this.player;
      if(!p || !p.advance(dt,speed)) return;
      this.player=null;
      this.hooks.end?.(p,this.replaying);
      this.replaying=false;
      this.drain();
    }
    choose(id){
      if(this.player) return;
      this.state=E.pick(this.state,id);
      this.hooks.reward?.();
      this.drain();
    }
    drain(){
      if(this.queued===null||this.state.phase!=='play') return;
      const i=this.queued; this.queued=null; this.input(i);
    }
  }
  root.StarPlayer={plan,Player,Session};
})(globalThis);
