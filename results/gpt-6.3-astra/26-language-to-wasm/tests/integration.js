"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict"),F=require("..");
const source=name=>fs.readFileSync("examples/"+name+".flint","utf8");
function compile(src,optimize){
  const r=F.compile(src,{optimize});
  assert(!r.errors.length,r.message);assert(WebAssembly.validate(r.bytes));return r;
}
const mixed=F.compile("fn main(){\n let a = ;\n let b:Bool = 0;\n missing=1;\n}");
assert.deepEqual(mixed.errors.map(e=>e.at.line),[2,3,4]);
assert.equal(F.compile("fn main(){let x=;let y=;}").errors.length,2);
assert.match(F.compile(source("missing")).message,/빠진 패턴 Hit/);
const bytes=compile("fn main()->Int{return 42;}",true).bytes;
assert.equal(new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports.main(),42);
for(const optimize of [false,true]){
  const example=compile(source("damage"),optimize);
  for(const value of Object.values(example.ir.stats))assert.equal(value>0,optimize);
  const loot=compile(source("loot"),optimize);
  for(const view of [F.listing(loot.ir),F.tree(loot.ast),loot.wat]) assert(view.some(v=>v.line===20));
  assert(loot.wat.some(v=>v.text.includes("call_indirect")));
  const cycle=compile(source("cycles"),optimize);
  const relay=compile(source("relay"),optimize);
  const game=compile(`struct Hero{score:Int, names:[Str]}
    fn main()->Hero {return Hero(0,[]);}
    fn frame(h:Hero){h.score=h.score+1;push(h.names,"hero"+str(h.score));collect();print(h.names[0]);}`,optimize);
  const big=compile(`fn main(){
    let a:[Int]=[];let i=0;
    while i<40000 {push(a,i);i=i+1;}
    collect();print(a[39999]+a[20000]);
  }`,optimize);
  const heap=compile(`struct Node{n:Int,links:[Node]}
    fn main(){
      let i=0;
      let keep:[Node]=[];
      while i<5000{
        let x=Node(i,[]);push(x.links,x);
        if i%50==0 {push(keep,x);}
        i=i+1;
      }
      print(keep[99].links[0].n);
    }`,optimize);
  const tailMask=compile("struct Wide{"+Array.from({length:31},(_,i)=>"x"+i+":Int").join(",")+
    ',tail:Str} fn main(){let w=Wide('+"0,".repeat(31)+'"tail"+str(1));collect();print(w.tail);}',optimize);
  for(const stress of [false,true]){
    const run=(r,opts={})=>F.run(r,{stress,...opts});
    const c=run(cycle);
    assert.equal(c.stats.live,0);assert.equal(c.stats.freed,2500);
    const bigVm=run(big);
    assert(bigVm.instance.exports.memory.buffer.byteLength>262144);
    assert.equal(bigVm.output[0].text,"59999");
    assert.equal(run(tailMask).output[0].text,"tail1");
    const h=run(heap);
    assert(h.stats.collections>0);assert.equal(h.output[0].text,"4950");
    h.collect();assert.equal(h.stats.live,0);
    assert.equal(run(example).output.at(-1).text,"444");
    assert.equal(run(loot).output.at(-1).text,"Found 3 Ruby");
    const g=run(game);
    for(let i=0;i<80;i++){g.collect();g.frame();}
    assert(g.output.length===80 && g.output.every(x=>x.text==="hero1"));
    let count=0,down=false;
    const vm=run(relay,{io:{random:()=>0.5,key:()=>down,rect:()=>{count++;}}});
    for(let i=0;i<600;i++)vm.frame();
    assert(count>60000);
    down=true;vm.frame();down=false;
    for(let i=0;i<120;i++)vm.frame();
    assert(vm.output.some(x=>x.text.startsWith("Run ended")));
    assert.equal(vm.instance.exports.sp.value,8);
    for(const [src,err] of [
      ["print([1][-1]);",/배열 범위/],
      ["let a:[Int]=[];pop(a);",/배열 범위/],
      ["let a=[1];a[1]=0;",/배열 범위/],
      ["let x=4/0;",WebAssembly.RuntimeError],
      ["print(-2147483648 / -1);",WebAssembly.RuntimeError]
    ])assert.throws(()=>run(compile("fn main(){"+src+"}",optimize)),err);
  }
}
console.log("Diagnostics, all passes, traps, heap growth, cycles, roots & game frames ✓");
