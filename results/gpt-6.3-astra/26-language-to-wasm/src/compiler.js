(function(F){
  "use strict";
  function diagnostics(source,errors){
    const lines=source.split("\n");
    return errors.map(({at,message,hint})=>{
      const row=lines[at.line-1]||"";
      const pad=row.slice(0,at.col-1).replace(/[^\t]/g," ");
      return at.line+":"+at.col+"  "+message+"\n  "+row+"\n  "+pad+"^\n  제안  "+hint;
    }).join("\n\n");
  }
  function compile(source,opts={}){
    const options={optimize:true,debug:true,...opts}, errors=[];
    const error=(at,message,hint)=>{
      if(!errors.some(e=>e.at.pos===at.pos && e.message===message)) errors.push({at,message,hint});
    };
    const r={source,errors};
    try{
      Object.assign(r,F.parse(source,error));
      if(!errors.length || r.ast.some(d=>d.k==="fn" && d.id==="main")) r.ir=F.check(r.ast,error);
      if(!errors.length){
        F.optimize(r.ir,options.optimize);
        Object.assign(r,F.emit(r.ir,options,error));
      }
    } catch(e) {
      if(!(e instanceof RangeError)) throw e;
      if(!errors.length) error({line:1,col:1,pos:0},"코드 중첩이 너무 깊어요","표현식과 타입을 작게 나누세요.");
    }
    errors.sort((a,b)=>a.at.pos-b.at.pos);
    if(errors.length) r.message=diagnostics(source,errors);
    return r;
  }
  function run(r,options={}){
    if(r.errors.length) throw Error(r.message);
    const vm=F.instantiate(r.bytes,options);
    vm.result=vm.main();return vm;
  }
  Object.assign(F,{compile,run,diagnostics});
})(globalThis.Flint);
