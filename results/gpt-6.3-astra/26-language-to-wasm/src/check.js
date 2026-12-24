(function(F){
  "use strict";
  const type=(name,...args)=>({name,args});
  const I=type("Int"), B=type("Bool"), S=type("Str"), U=type("Unit"), E=type("?");
  const base=new Set(["Int","Bool","Str","Unit"]);
  const isRef=t=>!base.has(t.name) || t.name==="Str";
  function show(t){
    if(t.name==="Array") return "["+show(t.args[0])+"]";
    if(t.name==="fn") return "fn("+t.args.slice(0,-1).map(show).join(", ")+") -> "+show(t.args.at(-1));
    return t.name+(t.args.length?"<"+t.args.map(show).join(", ")+">":"");
  }
  function same(a,b){
    return a===E || b===E || (a.name===b.name && a.args.length===b.args.length && a.args.every((t,i)=>same(t,b.args[i])));
  }
  function subst(t,map){
    if(t.generic) return map.get(t.name)||t;
    return t.args.length?type(t.name,...t.args.map(x=>subst(x,map))):t;
  }
  const api={
    rect:[U,I,I,I,I,I], disk:[U,I,I,I,I], label:[U,S,I,I,I,I], key:[B,I],
    random:[I,I], collect:[U]
  };
  const builtins=new Set(["print","str","len","push","pop",...Object.keys(api)]);
  function check(ast,error){
    const defs=new Map(), symbols=new Map(), functions=new Map();
    let uid=0, lid=0;
    const duplicate=(at,id)=>error(at,id+" 이름이 겹쳐요","한쪽 이름을 바꾸세요.");
    function add(map,id,obj){
      if(map.has(id) || builtins.has(id) || base.has(id) || id==="Array") duplicate(obj.at,id);
      else map.set(id,obj);
    }
    const expect=(at,t,want)=>{
      if(want && !same(t,want)) error(at,show(want)+" 자리에 "+show(t)+" 값이 왔어요",show(want)+" 타입의 값을 넣으세요.");
    };
    for(const d of ast) if(d.k!=="fn") add(defs,d.id,d);
    function resolve(t,gen){
      const {name,args,at}=t;
      if(gen.includes(name) && !args.length) return {name,args:[],generic:true};
      const arity=base.has(name)?0:name==="Array"?1:name==="fn"?args.length:defs.get(name)?.generics.length;
      if(arity==null) {
        error(at,"모르는 타입 "+name,"타입 이름이나 제네릭 매개변수를 확인하세요."); return E;
      }
      if(arity!==args.length){
        error(at,name+" 타입 인자 개수가 달라요",arity+"개를 적으세요."); return E;
      }
      return type(name,...args.map(x=>resolve(x,gen)));
    }
    for(const d of ast){
      const gen=d.generics;
      if(new Set(gen).size!==gen.length || gen.some(x=>base.has(x)||defs.has(x)||x==="Array"))
        error(d.at,"제네릭 이름이 겹쳐요","기존 타입과 다른 이름을 쓰세요.");
      const r=t=>resolve(t,gen);
      const result=type(d.id,...gen.map(name=>({name,args:[],generic:true})));
      if(d.k==="fn"){
        if(defs.has(d.id)) duplicate(d.at,d.id);
        add(symbols,d.id,{op:"Call",at:d.at,id:d.id,params:d.params.map(p=>r(p.type)),result:r(d.result),gen});
      } else if(d.k==="struct"){
        if(new Set(d.fields.map(f=>f.id)).size!==d.fields.length) duplicate(d.at,"필드");
        const params=d.fields.map(p=>r(p.type));
        if(params.length>32) error(d.at,"필드가 너무 많아요","구조체를 32개 필드 이내로 나누세요.");
        add(symbols,d.id,{op:"New",at:d.at,id:d.id,params,result,gen});
      } else {
        if(!d.fields.length) error(d.at,"빈 enum이에요","생성자를 한 개 이상 넣으세요.");
        d.fields.forEach((v,tag)=>{
          if(v.types.length>31) error(v.at,"값이 너무 많아요","31개 이하로 묶으세요.");
          if(defs.has(v.id)) duplicate(v.at,v.id);
          add(symbols,v.id,{op:"Variant",tag,at:v.at,id:v.id,params:v.types.map(r),result,gen});
        });
      }
    }
    const stack=[];
    const current=()=>stack.at(-1);
    const scope=()=>current().scopes.at(-1);
    function bind(at,id,t){
      if(scope().has(id)) duplicate(at,id);
      const b={id,n:uid++,t}; scope().set(id,b); return b;
    }
    function lookup(id){
      for(let i=stack.length-1;i>=0;i--){
        for(const m of stack[i].scopes.slice().reverse()){
          if(!m.has(id)) continue;
          const b=m.get(id);
          for(let j=i+1;j<stack.length;j++){
            if(!stack[j].captures.includes(b)) stack[j].captures.push(b);
          }
          return b;
        }
      }
    }
    function functionBody(d,sig){
      const f={id:sig.id,gen:sig.gen,at:d.at,result:sig.result,scopes:[new Map()],captures:[]};
      stack.push(f); functions.set(f.id,f);
      f.params=d.params.map((p,i)=>bind(p.at,p.id,sig.params[i]||E));
      f.body=block(d.body,false);
      if(!same(f.result,U) && !ends(f.body)) error(d.at,"반환값이 빠진 경로가 있어요","모든 경로에서 return "+show(f.result)+" 값을 돌려주세요.");
      if(f.captures.length>31) error(d.at,"캡처 변수가 너무 많아요","구조체에 묶어서 캡처하세요.");
      delete f.scopes; stack.pop(); return f;
    }
    function ends(xs){
      return xs.some(s=>s.op==="Return" || (s.op==="If" && ends(s.yes) && ends(s.no)));
    }
    function callNamed(a,sig,hint){
      const {id,params,result,gen}=sig;
      const map=new Map();
      function infer(p,t){
        if(p.generic){
          if(!map.has(p.name)) map.set(p.name,t);
        } else if(p.name===t.name && p.args.length===t.args.length)
          p.args.forEach((x,i)=>infer(x,t.args[i]));
      }
      if(hint) infer(result,hint);
      const known=p=>p.generic?map.has(p.name):p.args.every(known);
      count(a,params.length);
      const args=a.items.map((v,i)=>{
        const p=params[i];
        const x=expr(v,p && known(p)?subst(p,map):null);
        if(p) { infer(p,x.t); expect(v.at,x.t,subst(p,map)); }
        return x;
      });
      for(const key of gen) if(!map.has(key)){
        error(a.at,id+"의 "+key+" 타입을 추론하지 못했어요","let 변수에 타입을 적거나 타입이 드러나는 인자를 넘기세요.");
        map.set(key,E);
      }
      return {op:sig.op,at:a.at,t:subst(result,map),args,id,tag:sig.tag,types:gen.map(n=>map.get(n))};
    }
    function count(a,n){
      if(a.items.length!==n) error(a.at,"인자가 "+a.items.length+"개예요",n+"개를 넘기세요.");
    }
    function builtin(a,id){
      const at=a.at, args=a.items.map(v=>expr(v));
      const t=args[0]?.t||E;
      let result=U;
      if(Object.hasOwn(api,id)){
        const [ret,...params]=api[id]; result=ret;
        count(a,params.length); args.forEach((x,i)=>expect(x.at,x.t,params[i]));
      } else {
        count(a,id==="push"?2:1);
        if(id==="print" || id==="str"){
          if(t!==E && !["Int","Str","Bool"].includes(t.name)) error(at,"출력할 수 없는 타입 "+show(t),"Int, Str, Bool 값 중 하나를 쓰세요.");
          result=id==="str"?S:U;
        } else {
          if(t!==E && t.name!=="Array" && !(id==="len" && t.name==="Str"))
            error(at,id+"에 "+show(t)+" 타입을 넣었어요",id==="len"?"배열이나 문자열을 넣으세요.":"배열을 넣으세요.");
          if(id==="push" && args[1]) expect(args[1].at,args[1].t,t.args[0]);
          if(id==="pop") result=t.args[0]||E;
          if(id==="len") result=I;
        }
      }
      return {op:"Builtin",id,at,t:result,args};
    }
    function expr(a,hint){
      const x=read(a,hint);
      expect(a.at,x.t,hint);
      return x;
    }
    function read(a,hint){
      const {k,at,id,operator}=a;
      const make=(op,t,args=[],extra={})=>({op,t,at,args,...extra});
      const bad=()=>make("Invalid",E);
      if(k==="Int" || k==="Bool" || k==="Str") return make("Const",type(k),[],{value:a.value});
      if(k==="Name"){
        const b=lookup(id);
        if(!b){error(at,"선언하지 않은 변수 "+id,"let으로 먼저 선언하거나 함수라면 ()를 붙이세요.");return bad();}
        return make("Var",b.t,[],{b});
      }
      if(k==="Array"){
        let item=hint?.name==="Array"?hint.args[0]:null;
        const args=a.items.map(v=>{ const x=expr(v,item); item ||=x.t; return x; });
        if(!item) error(at,"빈 배열의 타입이 필요해요","let items: [Int] = []; 처럼 타입을 적으세요.");
        return make("Array",type("Array",item||E),args);
      }
      if(k==="Unary"){
        const t=operator==="-"?I:B;
        return make("Unary",t,[expr(a.x,t)],{operator});
      }
      if(k==="Binary"){
        const l=expr(a.x), r=expr(a.y,l.t);
        const eq=["==","!="].includes(operator), logic=["&&","||"].includes(operator);
        if(eq && !["Str","Int","Bool","?"].includes(l.t.name))
          error(at,"이 타입은 비교할 수 없어요","Int, Bool, Str 필드를 비교하세요.");
        if(!eq && !(operator==="+" && same(l.t,S))) expect(at,l.t,logic?B:I);
        return make("Binary",eq||logic||["<",">","<=",">="].includes(operator)?B:l.t,[l,r],{operator});
      }
      if(k==="Index"){
        const x=expr(a.x), i=expr(a.index,I);
        if(x.t.name!=="Array" && x.t!==E) error(at,"배열이 아니에요","[T] 타입에만 인덱스를 쓰세요.");
        return make("Index",x.t.args[0]||E,[x,i]);
      }
      if(k==="Field"){
        const x=expr(a.x),d=defs.get(x.t.name);
        const index=d?.k==="struct"?d.fields.findIndex(p=>p.id===id):-1;
        const sig=symbols.get(x.t.name);
        if(index<0 || !sig?.params[index]) {
          if(x.t!==E) error(at,show(x.t)+"에 "+id+" 필드가 없어요","구조체 선언의 필드 이름을 확인하세요.");
          return bad();
        }
        const map=new Map(d.generics.map((n,i)=>[n,x.t.args[i]]));
        return make("Field",subst(sig.params[index],map),[x],{id,index});
      }
      if(k==="Lambda"){
        const gen=current().gen, result=resolve(a.result,gen);
        const params=a.params.map(p=>resolve(p.type,gen));
        const f=functionBody(a,{id:"lambda."+lid++,params,result,gen});
        return make("Closure",type("fn",...params,result),f.captures.map(b=>make("Var",b.t,[],{b})),{id:f.id});
      }
      if(k==="Call"){
        if(a.x.k==="Name" && !lookup(a.x.id)){
          const id=a.x.id;
          if(builtins.has(id)) return builtin(a,id);
          if(symbols.has(id)) return callNamed(a,symbols.get(id),hint);
          error(at,"모르는 함수 "+id,"함수나 생성자 이름을 확인하세요."); a.items.forEach(x=>expr(x)); return bad();
        }
        const callee=expr(a.x), ts=callee.t.args;
        if(callee.t.name!=="fn"){
          if(callee.t!==E) error(at,"호출할 수 없는 타입 "+show(callee.t),"fn 타입 변수를 호출하세요.");
          return bad();
        }
        count(a,ts.length-1);
        return make("Indirect",ts.at(-1),[callee,...a.items.map((x,i)=>expr(x,ts[i]))]);
      }
      if(k==="Match"){
        const x=expr(a.x),d=defs.get(x.t.name),seen=new Set();
        if(d?.k!=="enum"){
          if(x.t!==E) error(at,"match 대상은 enum이어야 해요","enum 생성자로 만든 값을 넣으세요.");
          return bad();
        }
        const map=new Map(d.generics.map((n,i)=>[n,x.t.args[i]]));
        let result=hint;
        const arms=[];
        for(const arm of a.arms){
          const v=symbols.get(arm.id);
          if(!v || v.op!=="Variant" || v.result.name!==d.id){
            error(arm.at,"잘못된 패턴 "+arm.id,d.id+"의 생성자를 쓰세요.");continue;
          }
          if(seen.has(arm.id)) error(arm.at,"중복 패턴 "+arm.id,"같은 패턴은 한 번만 쓰세요.");
          seen.add(arm.id);
          if(v.params.length!==arm.names.length) error(arm.at,"패턴 인자 수가 달라요",v.params.length+"개를 적으세요.");
          current().scopes.push(new Map());
          const vars=arm.names.map((n,i)=>bind(arm.at,n,subst(v.params[i]||E,map)));
          const value=expr(arm.x,result); result ||=value.t;
          current().scopes.pop();
          arms.push({at:arm.at,id:arm.id,tag:v.tag,vars,value});
        }
        const missing=d.fields.filter(v=>!seen.has(v.id)).map(v=>v.id);
        if(missing.length) error(at,"빠진 패턴 "+missing.join(", "), "각 경우에 맞는 => 표현식을 추가하세요.");
        return make("Match",result||E,[x],{arms});
      }
      throw Error(k);
    }
    function block(body,nested=true){
      if(nested) current().scopes.push(new Map());
      const out=body.map(s=>{
        const {k:op,at}=s;
        if(op==="Let"){
          const hint=s.annotation?resolve(s.annotation,current().gen):null;
          const x=expr(s.x,hint);
          return {op,at,x,b:bind(at,s.id,hint||x.t)};
        }
        if(op==="Return"){
          const x=s.x?expr(s.x,current().result):null;
          if(!x) expect(at,U,current().result);
          return {op,at,x};
        }
        if(op==="Set"){
          const x=expr(s.x);
          if(!["Field","Index","Var","Invalid"].includes(x.op)) error(at,"대입 대상이 잘못됐어요","변수, 필드, 배열 원소에 대입하세요.");
          if(x.op==="Var" && current().captures.includes(x.b)) error(at,"캡처한 변수에 대입했어요","상태를 구조체로 묶어 필드를 바꾸세요.");
          return {op,at,x,y:expr(s.y,x.t)};
        }
        if(op==="If") return {op,at,x:expr(s.x,B),yes:block(s.yes),no:block(s.no)};
        if(op==="While") return {op,at,x:expr(s.x,B),body:block(s.body)};
        return {op,at,x:expr(s.x)};
      });
      if(nested) current().scopes.pop();
      return out;
    }
    for(const d of ast) if(d.k==="fn" && symbols.get(d.id)?.op==="Call") functionBody(d,symbols.get(d.id));
    const main=functions.get("main"), frame=functions.get("frame");
    if(!main || main.gen.length || main.params.length)
      error(main?.at||{line:1,col:1,pos:0},"진입점이 필요해요","인자 없는 fn main()을 정의하세요.");
    if(frame && (frame.gen.length || frame.params.length!==1 || !same(frame.params[0].t,main?.result||E) || !same(frame.result,U)))
      error(frame.at,"frame 시그니처가 맞지 않아요","main 반환값을 인자로 받는 fn frame(state: T)를 쓰세요.");
    return {functions,uid};
  }
  Object.assign(F,{check,type,show,subst,isRef});
})(globalThis.Flint);
