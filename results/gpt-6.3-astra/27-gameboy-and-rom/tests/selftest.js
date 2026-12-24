// Extra developer checks, independent of the assembled browser tests.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const {DMG}=require('../src/dmg')
const {CPU}=require('../src/cpu')
const {ISA}=require('../src/isa')
const {assemble}=require('../src/asm')
process.chdir(__dirname+'/..')
const rom=new Uint8Array(32768)
const g=new DMG(rom)
// M-cycles, rows 00..3F. Columns correspond to the low nibble.
// Use F=0, then F=F0 to exercise both paths of every conditional.
const front=['1322112112221121','1322112132221121','3322112122221121','3322333122221121']
const back=[
 [5,3,4,4,6,4,2,4,2,4,3,0,3,6,2,4],
 [5,3,4,0,6,4,2,4,2,4,3,0,3,0,2,4],
 [3,3,2,0,0,4,2,4,4,1,4,0,0,0,2,4],
 [3,3,2,1,0,4,2,4,3,2,4,1,0,0,2,4]
]
function duration(k,f){
  if(k>=256)return (k&7)===6?(k>=320&&k<384?3:4):2
  if(k===8)return 5
  if(k<64){
    if(k===0x18)return 3
    if(k>=32&&k%8===0)return (k&8?2:3)+(f?(k&8?1:-1):0)
    return Number(front[k>>4][k&15])
  }
  if(k<192)return k===118?1:(k&7)===6||(k>=112&&k<120)?2:1
  const n=back[(k>>4)-12][k&15]
  if(k<224&&f&&[0,2,4].includes(k&7))return back[(k>>4)-12][(k&15)^8]
  return n
}
let checked=0
for(let code=0;code<512;code++){
  if(code===203)continue
  let expected=duration(code,0)
  if(!expected){assert.equal(ISA.ops[code],null);continue}
  checked++
  const bytes=code>=256?[203,code-256,0,0]:[code,0,0,0]
  rom.set(bytes,0x100)
  const n=ISA.decode(i=>rom[i],0x100)
  let a=assemble('org $100\n'+n.text+'\nnext: nop')
  assert.equal(a.symbols.next,0x100+n.size,n.text)
  assert.deepEqual([...a.rom.subarray(256,256+n.size)],bytes.slice(0,n.size),n.text)
  for(let f of [0,240]){
    g.pc=256;g.f=f;g.sp=0xd100;g.hl=0xc100;g.a=0;g.mem[65535]=0
    g.stop=g.halt=g.ime=g.locked=g.delayed=g.bug=false
    let t=g.time
    g.step()
    assert(!g.locked,n.text)
    assert.equal(g.time-t,4*duration(code,f),code.toString(16)+' '+n.text+' F='+f)
  }
}
console.log('Opcode round trips and timing pairs:',checked)
const cpu=new CPU()
let arithmetic=0
for(let x=0;x<256;x++)for(let y=0;y<256;y++)for(let cin=0;cin<=1;cin++){
  for(let sub=0;sub<2;sub++){
    cpu.a=x;cpu.f=cin<<4;cpu.alu(sub?3:1,y)
    let wide=x+(sub?-1:1)*(y+cin),v=wide&255
    // Differing input/output parity at bit 4 reveals carry/borrow from bit 3.
    let expected=(v===0?128:0)|(sub?64:0)|(((x^y^v)&16)<<1)|((wide&256)>>4)
    assert.equal(cpu.a,v);assert.equal(cpu.f,expected);arithmetic++
  }
}
const bcd=i=>Math.trunc(i/10)*16+i%10
let decimals=0
for(let x=0;x<100;x++)for(let y=0;y<100;y++)for(let cin=0;cin<=1;cin++){
  for(let sub=0;sub<2;sub++){
    cpu.a=bcd(x);cpu.f=cin<<4;cpu.alu(sub?3:1,bcd(y));cpu.daa()
    let v=x+(sub?-1:1)*(y+cin),digit=(v+100)%100
    assert.equal(cpu.a,bcd(digit))
    assert.equal(cpu.f,(!digit?128:0)|(sub?64:0)|(v<0||v>99?16:0));decimals++
  }
}
console.log('ADC/SBC:',arithmetic,'BCD arithmetic:',decimals)
for(const file of fs.readdirSync('roms').filter(x=>x.endsWith('.gb'))){
  const bytes=fs.readFileSync('roms/'+file)
  assert.equal(bytes.length,32768<<bytes[328])
  assert(bytes.subarray(260,308).every(x=>!x))
  assert.equal((25+bytes.subarray(308,334).reduce((a,b)=>a+b,0))&255,0)
  const total=bytes.reduce((a,b)=>a+b,0)-bytes[334]-bytes[335]
  assert.equal(total&65535,bytes.readUInt16BE(334))
}
assert.throws(()=>assemble('nop\nld a,256'),/input:2: /)
assert.throws(()=>assemble('nop\njr missing'),/input:2: /)
assert.throws(()=>assemble('nop\njr far\nds 128\nfar: ret'),/input:2: /)
assert.throws(()=>assemble('nop\norg 0\nret'),/input:3: /)
const game=fs.readFileSync('roms/luna.gb')
let system=new DMG(game)
system.run(70224*30+520)
let state=system.save()
system.run(70224*40)
let pixels=system.ppu.pixels.slice(),time=system.time
system.load(state)
system.run(time)
assert.deepEqual(system.ppu.pixels,pixels)
const demo=require('../game/demo.json')
system=new DMG(game)
let pos=0
const active=new Set()
let peak=0
system.apu.sample=(l,r)=>{
  peak=Math.max(peak,Math.abs(l),Math.abs(r))
  system.apu.ch.forEach((c,i)=>{if(c.on)active.add(i)})
}
for(let f=0;f<800;f++){
  if(demo[pos]?.[0]===f)system.setKeys(demo[pos++][1])
  system.run(70224*(f+1))
}
assert.equal(active.size,4)
assert(peak>0&&peak<=1)
console.log('Active audio channels:',active.size,'peak:',peak)
const restart=new DMG(game,system.ram.slice())
restart.run(70224*30);restart.setKeys(64);restart.run(70224*40)
assert.equal(restart.mem[0xc001],2)
assert.equal(restart.mem[0xc000],1)
console.log('Header, error line, save state, battery continue OK')

// M-cycle placement, not just total duration. Trace a read/modify/write,
// the two bus writes of LD [a16],SP, a call, and interrupt entry.
class Trace extends DMG {
  events=[]
  peek(a,debug){
    if(!debug)this.events.push(['R',this.time,a])
    return super.peek(a,debug)
  }
  poke(a,v){this.events.push(['W',this.time,a,v]);super.poke(a,v)}
}
function trace(op,prepare,expected){
  const m=new Trace(new Uint8Array(32768))
  m.rom.set(op,256)
  prepare(m)
  m.step()
  assert.deepEqual(m.events,expected)
}
trace([0x34],m=>m.hl=0xc010,[['R',4,256],['R',8,0xc010],['W',12,0xc010,1]])
trace([8,0,192],()=>{},[['R',4,256],['R',8,257],['R',12,258],['W',16,0xc000,254],['W',20,0xc001,255]])
trace([205,80,0],()=>{},[['R',4,256],['R',8,257],['R',12,258],['W',20,0xfffd,1],['W',24,0xfffc,3]])
trace([],m=>{m.mem[65535]=1;m.ime=true},[['W',12,0xfffd,1],['W',16,0xfffc,0]])
const dma=new DMG(rom)
dma.mem.set(Array.from({length:160},(_,i)=>i+1),0xc000)
dma.poke(0xff46,192)
dma.cycle()
assert.equal(dma.mem[0xfe00],0)
dma.cycle()
assert.equal(dma.mem[0xfe00],1)
for(let i=0;i<158;i++)dma.cycle()
assert.equal(dma.mem[0xfe9f],0)
dma.cycle()
assert.equal(dma.mem[0xfe9f],160)
assert.equal(dma.time,644)
console.log('4 bus traces and 644 T DMA OK')
