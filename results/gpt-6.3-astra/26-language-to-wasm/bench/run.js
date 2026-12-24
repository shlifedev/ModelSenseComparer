"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),F=require("..");
console.log("Benchmarks · "+process.version+" "+process.platform+" "+process.arch+" · median ms/main, 9 samples of 3 calls");
for(const name of ["damage","trajectory","particles"]){
  const src=fs.readFileSync("bench/"+name+".flint","utf8");
  const entries=[false,true].map(optimize=>{
    const r=F.compile(src,{optimize,debug:false});
    assert(!r.errors.length,r.message);
    const vm=F.instantiate(r.bytes);
    return {main:vm.instance.exports.main,times:[],size:r.bytes.length,stats:r.ir.stats};
  });
  const expected=entries[0].main();
  for(const e of entries)for(let i=0;i<6;i++)assert.equal(e.main(),expected);
  for(let i=0;i<9;i++)for(const e of i%2?entries.slice().reverse():entries){
    const start=performance.now();
    let sum=0;
    for(let k=0;k<3;k++)sum+=e.main();
    e.times.push((performance.now()-start)/3);
    assert.equal(sum,expected*3);
  }
  const [off,on]=entries.map(e=>e.times.sort((a,b)=>a-b)[4]);
  console.log(name.padEnd(12)+" O0 "+off.toFixed(3)+"  O1 "+on.toFixed(3)+"  "+(off/on).toFixed(2)+"x  "+entries.map(e=>e.size).join("→")+" B  checksum "+expected,entries[1].stats);
}
