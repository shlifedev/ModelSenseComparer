// 외부 opcode 표와 대조: 부호, 길이, 역어셈블 왕복, 사이클, 고정 플래그
//   node tools/opcode-table.mjs Opcodes.json   (gbdev.io/gb-opcodes/Opcodes.json, CC0. 이 저장소에는 넣지 않았다)
import fs from 'node:fs';
import { loadScripts, EMU_FILES } from '../src/node.mjs';
const { GB, GBASM } = loadScripts([...EMU_FILES, 'src/asm/expr.js','src/asm/encode.js','src/asm/assembler.js']);
const ref = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let n=0,bad=0; const err=(...a)=>{bad++;console.log(...a)};
for (const [set,cb] of [['unprefixed',0],['cbprefixed',1]]) for (const [k,d] of Object.entries(ref[set])) {
  const op=parseInt(k,16); if(d.mnemonic.startsWith('ILLEGAL')||d.mnemonic==='PREFIX')continue; n++;
  const imm={n8:'$12',n16:'$1234',a16:'$1234',a8:'$FF12',e8:'$12'};
  let ops=d.operands.map(o=>{let s=imm[o.name]??o.name; if(o.name==='e8'&&d.mnemonic==='JR')s='@+20'; if(o.increment&&o.name==='HL')s+='+'; if(o.decrement)s+='-'; if(!o.immediate)s='['+s+']';return s});
  if(d.mnemonic==='LD'&&ops.length===3)ops=['HL','SP+$12'];
  if(d.mnemonic==='STOP')ops=[];
  const src=`SECTION "t",ROM0[$200]\n ${d.mnemonic} ${ops.join(',')}\n`;
  const r=GBASM.assemble({files:{a:src},main:'a'});
  if(!r.ok){err(k,src,r.errors);continue}
  const size=r.sections[0].size, b=r.rom.slice(0x200,0x200+size);
  if(size!==d.bytes||(cb?(b[0]!==0xcb||b[1]!==op):b[0]!==op))err('ENC',k,src,size,[...b]);
  const dis=GB.disasm(a=>r.rom[a],0x200); if(dis.len!==d.bytes)err('DIS',k,dis,d.bytes);
  const r2=GBASM.assemble({files:{a:`SECTION "t",ROM0[$200]\n ${dis.text}\n`},main:'a'});
  if(!r2.ok||[...b].some((v,i)=>r2.rom[0x200+i]!==v))err('ROUND',k,dis.text,r2.errors);
  // 사이클
  const conds=d.cycles.length>1?[1,0]:[1];
  if(d.mnemonic==='HALT'||d.mnemonic==='STOP')continue;
  conds.forEach((taken,i)=>{
    const m=new GB.Machine(r.rom); m.cpu.pc=0x200; m.cpu.sp=0xd000; m.cpu.hl=0xc800;m.cpu.bc=0xc900;m.cpu.de=0xca00;
    const cc=d.operands[0]?.name; if(d.cycles.length>1)m.cpu.f=({Z:0x80,NZ:0,C:0x10,NC:0}[cc])^(taken?0:(cc.includes('Z')?0x80:0x10));
    const f0=m.cpu.f, c=m.cycles; m.cpu.step(); if(m.cycles-c!==d.cycles[i])err('CYC',k,d.mnemonic,taken,m.cycles-c,d.cycles);
    // 고정 플래그 확인
    const F={Z:0x80,N:0x40,H:0x20,C:0x10}; if(k!=='0xF1')for(const x in F){const v=d.flags[x],bit=m.cpu.f&F[x];if(v==='0'&&bit||v==='1'&&!bit||v==='-'&&bit!==(f0&F[x]))err('FLAG',k,d.mnemonic,x,v)}
  });
}
console.log('opcodes',n,'bad',bad);
