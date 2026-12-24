"use strict";
for(const part of ["parser","check","opt","wasm","codegen","runtime","compiler","views"])
  require("./src/"+part+".js");
module.exports=globalThis.Flint;
