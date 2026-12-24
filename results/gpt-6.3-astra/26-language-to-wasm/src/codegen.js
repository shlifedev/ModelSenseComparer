(function(F){
  "use strict";
  const stackLimit=131072;
  const bin={"+":"add","-":"sub","*":"mul","/":"div_s","%":"rem_s","<":"lt_s",">":"gt_s","<=":"le_s",">=":"ge_s","==":"eq","!=":"ne"};
  const kind=t=>({Int:0,Bool:1,Str:2})[t.name];
  const encoder=new TextEncoder();
  function emit(ir,options,error){
    const m={funcs:[],imports:[],table:[],data:[],heap:stackLimit,stateRef:+F.isRef(ir.functions.get("main").result)};
    const strings=new Map(), instances=new Map();
    function literal(value,line){
      if(strings.has(value)) return strings.get(value);
      const b=Array.from(encoder.encode(value)), n=b.length, offset=m.heap;
      m.data.push({offset,raw:[n&255,(n>>>8)&255,(n>>>16)&255,n>>>24].concat(b),line});
      m.heap+=Math.ceil((n+8)/8)*8;
      strings.set(value,offset+4); return offset+4;
    }
    function request(id,types){
      const def=ir.functions.get(id);
      const key=id+(types.length?"<"+types.map(F.show).join(", ")+">":"");
      if(instances.has(key)) return instances.get(key);
      if(key.length>2048 || instances.size>=1024){
        error(def.at,"함수 특수화 한도를 넘었어요","재귀 호출에서 제네릭 타입이 계속 커지는지 확인하세요.");
        throw new RangeError("specialization");
      }
      const index=m.funcs.length, closure=id.startsWith("lambda.");
      const f={key,index,def,line:def.at.line,name:"f"+index,arity:def.params.length+Number(closure),
               map:new Map(def.gen.map((g,i)=>[g,types[i]])),code:[]};
      if(closure){ f.slot=m.table.length;m.table.push(f); }
      if(id==="main" || id==="frame") f.export=id;
      instances.set(key,f);m.funcs.push(f);return f;
    }
    request("main",[]);
    if(ir.functions.has("frame")) request("frame",[]);
    if(!options.optimize) for(const f of ir.functions.values())
      if(!f.gen.length && !f.id.includes(".")) request(f.id,[]);
    for(const f of m.funcs) lower(f);
    return F.assemble(m,options.debug);

    function lower(f){
      const {def,map,code}=f;
      const concrete=t=>F.subst(t,map);
      const ref=t=>F.isRef(concrete(t));
      const locals=new Map(), roots=new Map();
      let next=f.arity, depth=0, line=f.line;
      const fp=next++;
      const ins=(op,arg)=>code.push({op,arg,line});
      const num=n=>ins("i32.const",n|0), get=i=>ins("local.get",i), put=i=>ins("local.set",i);
      const load=(n=0)=>ins("i32.load",4*n), store=(n=0)=>ins("i32.store",4*n);
      function host(name,arity){
        let item=m.imports.find(a=>a.name===name);
        if(!item){item={name,arity,index:m.imports.length,import:true};m.imports.push(item);}
        if(item.arity!==arity) throw Error(name+" arity");
        ins("call",item);
      }
      function guard(){
        if(options.guard){num(line);host("tick",1);ins("drop");}
      }
      function root(i){
        if(!roots.has(i)) roots.set(i,roots.size);
        get(fp);get(i);store(roots.get(i));
      }
      function local(b){
        if(!locals.has(b.n)) locals.set(b.n,next++);
        return locals.get(b.n);
      }
      function save(b){const i=local(b);put(i);if(ref(b.t)) root(i);}
      // Keep a reference alive across allocations in later operands.
      const temps=[];
      function protect(){
        const i=next++; put(i);root(i);temps.push(roots.get(i));get(i);return i;
      }
      function writeObject(x){
        const closure=x.op==="Closure", tagged=x.op!=="New";
        const start=tagged?1:0;
        let mask=0;
        x.args.forEach((a,i)=>{if(ref(a.t))mask|=1<<(i+start);});
        num(x.args.length+start);num(mask);host("record",2);
        const obj=protect();
        if(tagged){
          num(closure?request(x.id,def.gen.map(g=>map.get(g))).slot:x.tag);store();
        } else ins("drop");
        x.args.forEach((a,i)=>{get(obj);value(a);store(i+start);});
        get(obj);
      }
      function builtin(x){
        const id=x.id, args=x.args;
        args.forEach(value);line=x.at.line;
        if(id==="print"){
          num(kind(args[0].t));num(line);host("print",3);
        } else if(id==="str"){num(kind(args[0].t));host("str",2);}
        else if(id==="len" && args[0].t.name==="Str") host("chars",1);
        else if(id==="pop"){num(line);host(id,2);}
        else host(id,args.length);
      }
      function match(x){
        value(x.args[0]);const obj=next++;put(obj);
        for(const arm of x.arms){
          line=arm.at.line;
          get(obj);load();num(arm.tag);ins("i32.eq");ins("if",true);
          arm.vars.forEach((b,i)=>{get(obj);load(i+1);save(b);});
          value(arm.value);
          for(const b of arm.vars) if(ref(b.t)){get(fp);num(0);store(roots.get(local(b)));}
          ins("else");
        }
        ins("unreachable");
        x.arms.forEach(()=>ins("end"));
      }
      function value(x){
        line=x.at.line;
        const [a,b]=x.args, op=x.operator;
        switch(x.op){
          case "Var":get(local(x.b));return;
          case "Const":num(x.t.name==="Str"?literal(x.value,line):x.value);return;
          case "Unary":
            if(op==="-")num(0);
            value(a);line=x.at.line;ins(op==="-"?"i32.sub":"i32.eqz");break;
          case "Binary":
            value(a);line=x.at.line;
            if(op==="&&" || op==="||"){
              ins("if",true);
              if(op==="&&") value(b);else num(1);
              ins("else");
              if(op==="||") value(b);else num(0);
              ins("end");
            } else {
              value(b);line=x.at.line;
              if(a.t.name==="Str"){
                host(op==="+"?"concat":"equal",2);
                if(op==="!=") ins("i32.eqz");
              } else ins("i32."+bin[op]);
            }
            break;
          case "New":case "Variant":case "Closure":writeObject(x);return;
          case "Array":{
            num(+ref(x.t.args[0]));host("array",1);
            const arr=protect();ins("drop");
            for(const item of x.args){get(arr);value(item);host("push",2);ins("drop");}
            get(arr);return;
          }
          case "Index":value(a);value(b);line=x.at.line;num(line);host("get",3);break;
          case "Field":value(a);line=x.at.line;load(x.index);break;
          case "Match":match(x);break;
          case "Builtin":builtin(x);break;
          case "Call":
            x.args.forEach(value);line=x.at.line;ins("call",request(x.id,x.types.map(concrete)));break;
          case "Indirect":{
            value(a);const env=next++;ins("local.tee",env);
            x.args.slice(1).forEach(value);line=x.at.line;
            get(env);load();ins("call_indirect",x.args.length);break;
          }
          default:throw Error(x.op);
        }
        line=x.at.line;
        if(ref(x.t)) protect();
      }
      function release(start){
        for(let i=start;i<temps.length;i++){get(fp);num(0);store(temps[i]);}
        temps.length=start;
      }
      function block(xs){
        for(const s of xs){
          const {op,x,y}=s;
          line=s.at.line;
          const start=temps.length;
          if(op==="Let"){value(x);save(s.b);}
          if(op==="Return"){
            if(x) value(x);else num(0);
            ins("br",depth);
          }
          if(op==="Eval"){value(x);ins("drop");}
          if(op==="Set"){
            if(x.op==="Var"){value(y);save(x.b);}
            else if(x.op==="Field"){value(x.args[0]);value(y);store(x.index);}
            else {x.args.forEach(value);value(y);num(s.at.line);host("set",4);ins("drop");}
          }
          if(op==="If"){
            value(x); release(start); ins("if"); depth++;block(s.yes);
            if(s.no.length){ins("else");block(s.no);}
            depth--;ins("end");
          }
          if(op==="While"){
            ins("block");ins("loop");depth+=2;
            value(x);release(start);ins("i32.eqz");ins("br_if",1);guard();
            block(s.body);ins("br",0);depth-=2;ins("end");ins("end");
          }
          release(start);
        }
        for(const s of xs) if(s.b && ref(s.b.t)){
          get(fp);num(0);store(roots.get(local(s.b)));
        }
      }
      ins("block",true);guard();
      def.params.forEach((b,i)=>{
        const index=i+(f.slot===undefined?0:1);
        locals.set(b.n,index); if(ref(b.t)) root(index);
      });
      def.captures.forEach((b,i)=>{get(0);load(i+1);save(b);});
      block(def.body); line=f.line;num(0);ins("end");
      if(roots.size){
        get(fp);ins("global.set",0);
        const body=code.splice(0);
        ins("global.get",0);ins("local.tee",fp);num(roots.size*4);ins("i32.add");ins("global.set",0);
        ins("global.get",0);num(stackLimit);ins("i32.gt_u");ins("if");ins("unreachable");ins("end");
        get(fp);num(0);num(roots.size*4);ins("memory.fill");
        for(const i of body)code.push(i);
      }
      f.locals=next-f.arity;
    }
  }
  F.emit=emit;
})(globalThis.Flint);
