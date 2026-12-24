"use strict";
const fs=require("node:fs"), assert=require("node:assert/strict"), F=require("..");
const read=name=>fs.readFileSync(name,"utf8");
const cases=kind=>read("tests/"+kind+".suite").trimEnd().split(/^=== /m).slice(1).map(block=>{
  const [name,...rows]=block.trimEnd().split("\n");
  const [source,want]=rows.join("\n").split("\n>>> ");
  assert(want,name);return {name,source,want};
});
const pass=cases("pass"), fail=cases("fail");
assert(pass.length>=80 && fail.length>=20);
for(const optimize of [false,true]){
  for(const {name,source,want} of pass){
    const r=F.compile(source,{optimize});
    assert(!r.errors.length,name+"\n"+r.message);
    assert(WebAssembly.validate(r.bytes),name);
    for(const stress of [false,true]){
      const vm=F.run(r,{stress});
      assert.equal(vm.output.map(x=>x.text).join("\n"),want,name);
      assert.equal(vm.instance.exports.sp.value,8,name);
      if(stress)assert(vm.stats.collections>=vm.stats.allocations,name);
      vm.collect();assert.equal(vm.stats.live,0,name);
    }
  }
  for(const {name,source,want} of fail){
    const r=F.compile(source,{optimize});
    assert(!r.bytes && r.message?.includes(want),name+"\n"+r.message);
    assert.match(r.message,/\d+:\d+ .+\n.+\n.*\^\n +제안/);
  }
}
console.log(pass.length+" expected outputs × O0/O1 × normal/stress, "+fail.length+" rejections × O0/O1 ✓");
