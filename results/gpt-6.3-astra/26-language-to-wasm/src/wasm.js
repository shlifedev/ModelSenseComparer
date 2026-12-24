// Binary assembler and WAT printer share one instruction stream.
(function(F){
  "use strict";
  const encoder=new TextEncoder();
  function u(x){
    x >>>=0;
    const a=[];
    while(x>=128){a.push((x&127)|128); x>>>=7;}
    a.push(x); return a;
  }
  function s(x){
    x|=0;
    const a=[];
    while(x>63 || x< -64){a.push((x&127)|128); x>>=7;}
    a.push(x&127); return a;
  }
  const bytes=b=>u(b.length).concat(b);
  const str=x=>bytes(Array.from(encoder.encode(x)));
  const vec=items=>u(items.length).concat(...items);
  const section=(n,body)=>[n,...u(body.length)].concat(body);
  const ops={
    unreachable:0,block:2,loop:3,if:4,else:5,end:11,br:12,br_if:13,call:16,call_indirect:17,
    drop:26,"local.get":32,"local.set":33,"local.tee":34,"global.get":35,"global.set":36,
    "i32.load":40,"i32.store":54,"i32.const":65,"i32.eqz":69,"i32.eq":70,"i32.ne":71,
    "i32.lt_s":72,"i32.gt_s":74,"i32.gt_u":75,"i32.le_s":76,"i32.ge_s":78,
    "i32.add":106,"i32.sub":107,"i32.mul":108,"i32.div_s":109,"i32.rem_s":111,"memory.fill":252
  };
  function assemble(m,debug){
    const {imports,funcs,table,data,heap}=m;
    const types=[], lines=[];
    const line=(text,loc=0)=>{if(debug)lines.push({text,line:loc});};
    function signature(n){
      if(!types.includes(n)) types.push(n);
      return types.indexOf(n);
    }
    for(const f of [...imports,...funcs]) signature(f.arity);
    for(const f of funcs) for(const i of f.code) if(i.op==="call_indirect") signature(i.arg);
    line("(module");
    const params=n=>"(param i32) ".repeat(n)+"(result i32)";
    const sections=[];
    sections.push(section(1,vec(types.map((n,i)=>{
      line("  (type $t"+i+" (func "+params(n)+"))");
      return [96,...u(n),...Array(n).fill(127),1,127];
    }))));
    if(imports.length) sections.push(section(2,vec(imports.map(({name,arity})=>{
      line('  (import "flint" "'+name+'" (func $'+name+' (type $t'+signature(arity)+')))');
      return [...str("flint"),...str(name),0,...u(signature(arity))];
    }))));
    sections.push(section(3,vec(funcs.map(f=>u(signature(f.arity))))));
    if(table.length){
      sections.push(section(4,[1,112,0,...u(table.length)]));
      line("  (table "+table.length+" funcref)");
    }
    const pages=Math.ceil((heap+65536)/65536);
    line('  (memory (export "memory") '+pages+')');
    sections.push(section(5,[1,0,...u(pages)]));
    const globals=[["sp",8,1],["heapBase",heap,0],["stateRef",m.stateRef,0]];
    sections.push(section(6,vec(globals.map(([name,val,mut])=>{
      line('  (global (export "'+name+'") '+(mut?'(mut i32)':'i32')+' (i32.const '+val+'))');
      return [127,mut,65,...s(val),11];
    }))));
    const index=f=>f.import?f.index:imports.length+f.index;
    const exports=[[...str("memory"),2,0],[...str("sp"),3,0],[...str("heapBase"),3,1],[...str("stateRef"),3,2]];
    for(const f of funcs) if(f.export) exports.push([...str(f.export),0,...u(index(f))]);
    sections.push(section(7,vec(exports)));
    if(table.length){
      line("  (elem (i32.const 0) func "+table.map(f=>"$"+f.name).join(" ")+")");
      sections.push(section(9,[1,0,65,0,11,...vec(table.map(f=>u(index(f))))]));
    }
    const bodies=funcs.map(f=>{
      line("  (func $"+f.name+(f.export?' (export "'+f.export+'")':'')+" (type $t"+signature(f.arity)+") ;; "+f.key,f.line);
      if(f.locals) line("    (local"+" i32".repeat(f.locals)+")",f.line);
      const code=f.locals?[1,...u(f.locals),127]:[0];
      let level=2;
      for(const {op,arg,line:src} of f.code){
        if(!Object.hasOwn(ops,op)) throw Error("opcode "+op);
        code.push(ops[op]);
        let suffix="";
        if(op==="block" || op==="loop" || op==="if"){
          code.push(arg?127:64); if(arg) suffix=" (result i32)";
        } else if(op==="i32.const"){code.push(...s(arg));suffix=" "+(arg|0);}
        else if(op==="call"){code.push(...u(index(arg))); suffix=" $"+arg.name;}
        else if(op==="call_indirect"){code.push(...u(signature(arg)),0); suffix=" (type $t"+signature(arg)+")";}
        else if(op==="i32.load" || op==="i32.store"){code.push(2,...u(arg));if(arg)suffix=" offset="+arg;}
        else if(op==="memory.fill") code.push(11,0);
        else if(arg!==undefined){code.push(...u(arg));suffix=" "+arg;}
        if(op==="end" || op==="else") level--;
        if(debug) line("  ".repeat(level)+op+suffix,src);
        if(["block","loop","if","else"].includes(op)) level++;
      }
      if(level!==2) throw Error("unbalanced blocks in "+f.key);
      line("  )",f.line); code.push(11);
      return bytes(code);
    });
    sections.push(section(10,vec(bodies)));
    if(data.length) {
      if(debug) for(const d of data)
        line('  (data (i32.const '+d.offset+') "'+d.raw.map(x=>"\\"+x.toString(16).padStart(2,"0")).join("")+'")',d.line);
      sections.push(section(11,vec(data.map(d=>[0,65,...s(d.offset),11].concat(bytes(d.raw))))));
    }
    line(")");
    return {bytes:Uint8Array.from([0,97,115,109,1,0,0,0].concat(...sections)),wat:lines};
  }
  F.assemble=assemble;
})(globalThis.Flint);
