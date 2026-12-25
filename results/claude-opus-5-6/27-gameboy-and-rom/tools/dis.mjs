// 역어셈블: node tools/dis.mjs ROM 시작주소(16진) [줄 수]
import fs from 'node:fs'; import {loadScripts,EMU_FILES} from '../src/node.mjs';
const {GB}=loadScripts(EMU_FILES); const rom=new Uint8Array(fs.readFileSync(process.argv[2])); let a=parseInt(process.argv[3],16); for(let i=0;i<(+process.argv[4]||20);i++){const d=GB.disasm(x=>rom[x],a);console.log(a.toString(16),d.text);a+=d.len}
