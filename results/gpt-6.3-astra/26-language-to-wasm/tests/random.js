// Seeded grammar-directed differential tests. All paths terminate, divisors
// are positive, and each iteration varies the input AND the expression tree.
"use strict";
const assert=require("node:assert/strict"),F=require("..");
const seed=Number(process.env.SEED || 0x51a7cafe)>>>0;
let state=seed;
function pick(n){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  return Math.floor(state*n/4294967296);
}
const one=a=>a[pick(a.length)];
function int(depth){
  if(!depth || pick(5)===0) return one(["x","i","total","scale",String(pick(300)-150),String(pick(0xffffffff))]);
  const a=int(depth-1);
  switch(pick(8)){
    case 0:return "(-"+a+")";
    case 1:return "("+a+" % "+(pick(32)+1)+")";
    case 2:return "("+a+" / "+(pick(8)+1)+")";
    case 3:return "hit("+a+", scale)";
    default:return "("+a+" "+one(["+","-","*"])+" "+int(depth-1)+")";
  }
}
function bool(depth){
  if(!depth) return int(2)+one([" < "," == "," != "," >= "," <= "," > "])+int(1);
  if(pick(3)===0) return "!("+bool(depth-1)+")";
  return "("+bool(depth-1)+one([" && "," || "])+bool(depth-1)+")";
}
function program(index){
  const a=int(3),b=int(3),c=int(2);
  const [decl,setup,step,finish]=one([
    ["","","total = "+a+" + hit(x,scale);",""],
    ["","let buf=[x];","push(buf,"+a+"); total=buf[i]+"+b+";","print(pop(buf));"],
    ["struct P<T>{a:T,b:T}","let p=P(x,0);","p.b="+a+"; p.a=p.b+p.a; total=p.a+"+b+";","print(p.b);"],
    ["enum Ev{Add(Int),Skip}","","let e=Skip();if "+bool(0)+" {e=Add("+a+");} total=match e {Add(d)=>d+"+b+",Skip=>total-1};",""],
    ["","let f=fn(v:Int)->Int{return v*scale+x;};","total=f("+a+")+"+c+";","print(f(total));"],
    ["fn id<T>(v:T)->T{return v;}","let s=\"\";","total=id("+a+"); s=s+id(str(total));","print(s);"],
    ["","let j=0;","j=0;while j<3{total=total+"+a+"+j; j=j+1;}",""],
    ["struct A{items:[Str]}","let o=A([]);","push(o.items,str("+a+"));total="+b+"+len(o.items);","print(o.items[0]+pop(o.items));"],
    ["enum V<T>{Some(T),Empty}","let xs:[V<Int>]=[];","push(xs,Some("+a+"));total=match xs[i]{Some(v)=>v,Empty=>0};","print(len(xs));"],
    ["fn apply<T>(f:fn(T)->T,v:T)->T{return f(v);}","let cb=fn(z:Int)->Int{return z+x;};","total=apply(cb,"+a+");",""]
  ]);
  return `${decl}
fn hit(a:Int,b:Int)->Int{return a*b + ${pick(17)};}
fn main()->Int{
  let x=${pick(1000000)}; let scale=${pick(16)-8}; let i=0; let total=${index};
  ${setup}
  while i<${1+pick(9)} {
    let unused=${int(2)};
    ${step}
    if ${bool(pick(3))} {total=total+${int(3)};} else {total=total-${c};}
    i=i+1;
  }
  ${finish}
  print(total); return total;
}`;
}
const start=performance.now();
for(let i=0;i<5000;i++){
  const src=program(i);
  try{
    let expected;
    for(const optimize of [false,true]){
      const r=F.compile(src,{optimize,debug:false});
      assert(!r.errors.length,r.message);
      const mod=new WebAssembly.Module(r.bytes);
      for(const stress of [false,true]){
        const vm=F.instantiate(mod,{stress});
        const actual=[vm.main(),...vm.output.map(x=>x.text)];
        if(stress) assert.equal(vm.stats.collections,vm.stats.allocations);
        expected ||=actual;assert.deepEqual(actual,expected);
      }
    }
  }catch(e){console.error({seed,index:i},src);throw e;}
}
console.log("5000 generated programs × 4 modes ✓ seed="+seed+" ("+((performance.now()-start)/1000).toFixed(2)+" s)");
