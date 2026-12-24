(function(F){
  "use strict";
  function tree(ast){
    const lines=[];
    function node(a,level=0){
      const add=(text,at=a.at)=>lines.push({text:"  ".repeat(level)+text,line:at.line});
      const nest=x=>node(x,level+1);
      const title={
        fn:"Function",struct:"Struct",enum:"Enum",Name:"Name",Binary:"Binary",Unary:"Unary",
        Set:"Assign",Eval:"Expr"
      }[a.k]||a.k;
      let detail=a.id||a.operator||(a.value!==undefined?JSON.stringify(a.value):"");
      if(a.generics?.length) detail+="<"+a.generics.join(", ")+">";
      if(a.annotation) detail+=": "+F.show(a.annotation);
      if(a.params) detail+="("+a.params.map(p=>p.id+": "+F.show(p.type)).join(", ")+") -> "+F.show(a.result);
      add(title+(detail?"  "+detail:""));
      a.fields?.forEach(f=>add("  "+f.id+(f.type?": "+F.show(f.type):"("+f.types.map(F.show).join(", ")+")"),f.at));
      for(const key of ["x","index","y"]) if(a[key]) nest(a[key]);
      a.items?.forEach(nest);
      a.body?.forEach(nest);a.yes?.forEach(nest);
      if(a.no?.length){add("Else",a.no[0].at);a.no.forEach(nest);}
      a.arms?.forEach(v=>{add("  Case "+v.id+"("+v.names.join(", ")+")",v.at);node(v.x,level+2);});
    }
    ast.forEach(a=>node(a));return lines;
  }
  function listing(ir){
    const lines=[];
    const name=b=>"%"+b.id+"."+b.n;
    const typed=b=>name(b)+": "+F.show(b.t);
    const add=(a,n,text)=>lines.push({text:"  ".repeat(n)+text,line:a.at.line});
    function expr(x){
      if(!x) return "";
      if(x.op==="Var") return name(x.b);
      if(x.op==="Const") return JSON.stringify(x.value);
      const args=x.args.map(expr);
      if(x.op==="Field") return args[0]+"."+x.id;
      if(x.op==="Index") return args[0]+"["+args[1]+"]";
      if(x.op==="Match") return "match "+args[0];
      return (x.operator || x.op.toLowerCase()+(x.id?" @"+x.id:""))+"("+args.join(", ")+")";
    }
    function cases(x,n){
      if(!x)return;
      x.args.forEach(a=>cases(a,n));
      x.arms?.forEach(a=>{
        add(a,n,"case "+a.id+"("+a.vars.map(name).join(", ")+") → "+expr(a.value));cases(a.value,n+1);
      });
    }
    function block(body,n){
      for(const s of body){
        let head=s.op.toLowerCase()+" ";
        if(s.b) head=(s.hoisted?"hoist ":"")+typed(s.b)+" = ";
        if(s.op==="Eval") head="";
        add(s,n,head+expr(s.x)+(s.y?" ← "+expr(s.y):""));
        cases(s.x,n+1);cases(s.y,n+1);
        if(s.body)block(s.body,n+1);
        if(s.yes)block(s.yes,n+1);
        if(s.no?.length){add(s,n,"else");block(s.no,n+1);}
      }
    }
    for(const f of ir.functions.values()){
      add(f,0,"fn @"+f.id+"("+f.params.map(typed).join(", ")+") → "+F.show(f.result));
      if(f.captures.length) add(f,1,"capture "+f.captures.map(name).join(", "));
      block(f.body,1);
    }
    return lines;
  }
  Object.assign(F,{tree,listing});
})(globalThis.Flint);
