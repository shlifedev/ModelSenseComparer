"use strict";
const fs=require("node:fs");
const examples={};
for(const name of ["relay","loot","damage","cycles","missing"])
  examples[name+".flint"]=fs.readFileSync("examples/"+name+".flint","utf8");
const js="// Embedded so file:// needs no fetch. Refresh with node tests/samples.js --write\n"+
  "globalThis.samples = "+JSON.stringify(examples,null,2)+";\n";
if(process.argv.includes("--write")) fs.writeFileSync("playground/examples.js",js);
else require("node:assert/strict").equal(fs.readFileSync("playground/examples.js","utf8"),js);
