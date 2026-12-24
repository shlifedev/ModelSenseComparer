(function(F){
  "use strict";
  const truth=x=>x.op==="Const";
  const isNumber=x=>["Int","Bool"].includes(x.t.name);
  // Only total, side-effect free operations may be dropped, duplicated or speculated.
  function pure(x,allowed=()=>true){
    if(!isNumber(x)) return false;
    if(x.op==="Var") return allowed(x.b);
    if(truth(x)) return true;
    return (x.op==="Unary" || (x.op==="Binary" && !["/","%"].includes(x.operator)))
      && x.args.every(a=>pure(a,allowed));
  }
  function evaluate(op,a,b){
    switch(op){
      case "+":return (a+b)|0;
      case "-":return (a-b)|0;
      case "*":return Math.imul(a,b);
      case "/":return b===0 || (a===-2147483648 && b===-1)?undefined:(a/b)|0;
      case "%":return b===0?undefined:(a%b)|0;
      case "<":return a<b;
      case ">":return a>b;
      case "<=":return a<=b;
      case ">=":return a>=b;
      case "==":return a===b;
      case "!=":return a!==b;
      case "&&":return a&&b;
      case "||":return a||b;
    }
  }
  function walk(body,visit,read=()=>{}){
    function tree(x){
      if(!x) return;
      read(x); x.args.forEach(tree); x.arms?.forEach(a=>tree(a.value));
    }
    for(const s of body){
      visit(s); tree(s.x); tree(s.y);
      for(const block of [s.yes,s.no,s.body]) if(block) walk(block,visit,read);
    }
  }
  function optimize(ir,enabled){
    const stats=ir.stats={fold:0,inline:0,dead:0,hoist:0};
    if(!enabled) return;
    const leaves=new Map();
    for(const f of ir.functions.values()){
      const x=f.body[0]?.x;
      if(!f.gen.length && f.body.length===1 && f.body[0].op==="Return" && x && pure(x)
        && f.params.every(p=>isNumber(p))) leaves.set(f.id,f);
    }
    function rewrite(x){
      x.args=x.args.map(rewrite);
      x.arms?.forEach(a=>a.value=rewrite(a.value));
      if(x.op==="Call" && leaves.has(x.id) && x.args.every(a=>a.op==="Var" || truth(a))){
        const f=leaves.get(x.id), map=new Map(f.params.map((b,i)=>[b.n,x.args[i]]));
        const copy=node=>node.op==="Var"?{...map.get(node.b.n)}:{...node,at:x.at,args:node.args.map(copy)};
        stats.inline++; return rewrite(copy(f.body[0].x));
      }
      if((x.op==="Unary" || x.op==="Binary") && x.args.every(a=>truth(a)&&isNumber(a))){
        const [a,b]=x.args.map(v=>v.value);
        const value=x.op==="Unary"?(x.operator==="!"?!a:(-a)|0):evaluate(x.operator,a,b);
        if(value!==undefined) { stats.fold++; return {op:"Const",value,at:x.at,t:x.t,args:[]}; }
      }
      return x;
    }
    // Bindings have unique IDs. A loop-local pattern binding also varies per iteration.
    function licm(s){
      const changed=new Set(), before=[];
      function record(x){ x.arms?.forEach(a=>a.vars.forEach(b=>changed.add(b.n))); }
      walk([s],a=>{
        if(a.b) changed.add(a.b.n);
        if(a.op==="Set" && a.x.op==="Var") changed.add(a.x.b.n);
      },record);
      function lift(x){
        if((x.op==="Binary" || x.op==="Unary") && pure(x,b=>!changed.has(b.n))){
          const b={id:"invariant",n:ir.uid++,t:x.t};
          before.push({op:"Let",at:x.at,b,x,hoisted:true});
          stats.hoist++; return {op:"Var",at:x.at,t:x.t,b,args:[]};
        }
        x.args=x.args.map(lift);
        x.arms?.forEach(a=>a.value=lift(a.value));
        return x;
      }
      walk([s],a=>{
        if(a.x) a.x=lift(a.x);
        if(a.y) a.y=lift(a.y);
      });
      return before;
    }
    function simplify(body){
      const out=[];
      for(const s of body){
        if(s.x) s.x=rewrite(s.x);
        if(s.y) s.y=rewrite(s.y);
        if(s.op==="If" && truth(s.x)){
          out.push(...simplify(s.x.value?s.yes:s.no)); stats.dead++; continue;
        }
        if(s.op==="While" && truth(s.x) && !s.x.value) { stats.dead++;continue; }
        if(s.yes){ s.yes=simplify(s.yes); s.no=simplify(s.no); }
        if(s.body){ s.body=simplify(s.body); out.push(...licm(s)); }
        if(s.op==="Eval" && pure(s.x)) { stats.dead++;continue; }
        out.push(s);
        if(s.op==="Return") { stats.dead+=body.length-body.indexOf(s)-1; break; }
      }
      return out;
    }
    for(const f of ir.functions.values()){
      f.body=simplify(f.body);
      const used=new Set();
      walk(f.body,()=>{},x=>{ if(x.b) used.add(x.b.n); });
      function dce(body){
        return body.filter(s=>{
          if(s.b && !used.has(s.b.n) && pure(s.x)) { stats.dead++;return false; }
          for(const key of ["yes","no","body"]) if(s[key]) s[key]=dce(s[key]);
          return true;
        });
      }
      f.body=dce(f.body);
    }
    const reachable=new Set();
    function mark(id){
      if(reachable.has(id)) return;
      reachable.add(id);
      walk(ir.functions.get(id).body,()=>{},x=>{
        if(x.op==="Call" || x.op==="Closure") mark(x.id);
      });
    }
    mark("main");
    if(ir.functions.has("frame")) mark("frame");
    for(const id of ir.functions.keys()) if(!reachable.has(id)){ir.functions.delete(id); stats.dead++;}
  }
  F.optimize=optimize;
})(globalThis.Flint);
