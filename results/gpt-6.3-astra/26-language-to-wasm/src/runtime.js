// Non-moving heap. All addresses visible to a Flint program are byte offsets in
// its WebAssembly.Memory. The host supplies allocation, collection and I/O.
(function(F){
  "use strict";
  const STRING=1, RECORD=2, ARRAY=3, VALUES=4, REFS=5, MARK=128;
  const enc=new TextEncoder(), dec=new TextDecoder("utf-8",{ignoreBOM:true});
  function instantiate(bytes,options={}){
    let mem, words, base, top, sp, limit, free=0, state=0, active=false;
    let fuel=options.fuel??2000000;
    const stats={allocations:0,collections:0,freed:0,live:0,peak:0};
    const output=[];
    const refresh=()=>{words=new Int32Array(mem.buffer);};
    // Header at h (word index): size including header, kind | mark, metadata,
    // length. An unallocated block uses metadata as a next-free link.
    function collect(){
      stats.collections++;
      const work=[];
      function mark(p){
        const h=(p>>>2)-4;
        if(h<base || h>=top || (words[h+1]&MARK)) return;
        words[h+1]|=MARK;work.push(h);
      }
      for(let i=2;i<(sp.value>>>2);i++) mark(words[i]);
      if(active && ex.stateRef.value) mark(state);
      while(work.length){
        const h=work.pop(), meta=words[h+2], p=h+4;
        switch(words[h+1]&~MARK){
          case RECORD:
            for(let i=0,m=meta>>>0;m;m>>>=1,i++) if(m&1) mark(words[p+i]);
            break;
          case ARRAY:mark(words[p]);break;
          case REFS:for(let j=0;j<words[h+3];j++) mark(words[p+j]);break;
        }
      }
      free=0;
      let last=0;
      for(let h=base;h<top;){
        const n=words[h];
        if(words[h+1]&MARK) words[h+1]&=~MARK;
        else {
          if(words[h+1]) { stats.freed++;stats.live-=n*4; }
          words[h+1]=0;
          if(last && last+words[last]===h) words[last]+=n;
          else {words[h+2]=free;free=h;last=h;}
        }
        h+=n;
      }
      if(last && last+words[last]===top){ top=last;free=words[last+2]; }
      limit=Math.max(16384, (top-base)*2);
      return 0;
    }
    function alloc(kind,payload,meta=0,len=0){
      const n=(Math.max(payload,1)+5)&~1;
      if(options.stress || top-base+n>limit) collect();
      let h=free, prev=0, size=n;
      while(h && words[h]<n){prev=h;h=words[h+2];}
      if(h){
        const left=words[h]-n;
        let next=words[h+2];
        if(left>=6){
          words[h+n]=left;words[h+n+1]=0;words[h+n+2]=next;next=h+n;
        } else size+=left;
        if(prev) words[prev+2]=next;else free=next;
      } else {
        h=top;
        if(top+n>words.length){
          mem.grow(Math.ceil((top+n-words.length)/16384));refresh();
        }
        top+=n;
      }
      words[h]=size;words[h+1]=kind;words[h+2]=meta;words[h+3]=len;
      words.fill(0,h+4,h+size);
      stats.allocations++;stats.live+=size*4;stats.peak=Math.max(stats.peak,stats.live);
      return (h+4)*4;
    }
    const read=p=>dec.decode(new Uint8Array(mem.buffer,p,words[(p>>>2)-1]));
    function write(s){
      const b=enc.encode(s),p=alloc(STRING,Math.ceil(b.length/4),0,b.length);
      new Uint8Array(mem.buffer,p,b.length).set(b); return p;
    }
    const format=(v,k)=>k===2?read(v):k===1?String(!!v):String(v);
    function push(ptr,v){
      const a=ptr>>>2,len=words[a-1];
      let buf=words[a]>>>2;
      if(!buf || words[buf-2]===len){
        const cap=Math.max(4,len*2);
        const next=alloc(words[a-2]?REFS:VALUES,cap,cap)>>>2;
        if(buf) words.copyWithin(next,buf,buf+len);
        words[a]=next*4;buf=next;
      }
      words[buf+len]=v;
      words[buf-1]=words[a-1]=len+1;
      return 0;
    }
    function slot(ptr,i,line){
      const a=ptr>>>2, len=words[a-1];
      if(i<0 || i>=len) throw Error(line+"행 배열 범위 초과 (길이 "+len+", 인덱스 "+i+")");
      return (words[a]>>>2)+i;
    }
    const noop=()=>0, io=options.io||{};
    const host={
      tick(line){ if(--fuel<0) throw Error(line+"행 실행 한도 초과. 반복 조건을 확인하세요."); return 0; },
      record:(n,mask)=>alloc(RECORD,n,mask),
      array:ref=>alloc(ARRAY,1,ref),
      get:(p,i,l)=>words[slot(p,i,l)],
      set(p,i,v,l){words[slot(p,i,l)]=v;return 0;},
      pop(p,l){
        const a=p>>>2, i=words[a-1]-1, pos=slot(p,i,l);
        words[(words[a]>>>2)-1]=words[a-1]=i;
        const v=words[pos];words[pos]=0;return v;
      },
      push, len:p=>words[(p>>>2)-1],
      chars:p=>Array.from(read(p)).length,
      concat:(a,b)=>write(read(a)+read(b)), equal:(a,b)=>+(read(a)===read(b)),
      str:(v,k)=>k===2?v:write(format(v,k)),
      print(v,k,line){
        const text=format(v,k);
        if(output.length<(options.outputLimit??Infinity)) output.push({text,line});
        options.print?.(text,line);return 0;
      },
      collect,
      random:n=>Math.trunc((io.random||Math.random)()*Math.max(n,0)),
      key:n=>+(io.key||noop)(n),
      rect:io.rect||noop,disk:io.disk||noop,
      label:(p,...rest)=>(io.label||noop)(read(p),...rest)
    };
    const module=bytes instanceof WebAssembly.Module?bytes:new WebAssembly.Module(bytes);
    const instance=new WebAssembly.Instance(module,{flint:host});
    const ex=instance.exports;
    mem=ex.memory;sp=ex.sp;refresh();
    base=top=ex.heapBase.value>>>2;limit=16384;
    function main(){
      fuel=options.fuel??2000000;
      active=false;
      state=ex.main();
      active=!!ex.frame;
      return state;
    }
    function frame(){fuel=options.fuel??2000000;return ex.frame(state);}
    return {main,frame:ex.frame?frame:null,instance,stats,output,collect,read};
  }
  F.instantiate=instantiate;
})(globalThis.Flint);
