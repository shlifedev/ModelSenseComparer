(function(root){
const node=typeof module==='object'
const {CPU}=node?require('./cpu'):root
const {PPU}=node?require('./ppu'):root
const {APU}=node?require('./apu'):root
const bits=[512,8,32,128], ramSize=[0,2048,8192,32768,131072,65536]
const validIO=new Set([0,1,2,4,5,6,7,15,64,65,66,67,68,69,70,71,72,73,74,75])
function scalars(src){
  let obj={}
  for(const k in src)if(['number','boolean','string'].includes(typeof src[k]))obj[k]=src[k]
  return obj
}
class DMG extends CPU {
  constructor(rom,save) {
    super()
    this.rom=rom;this.mem=new Uint8Array(65536)
    if(rom[0x14d]===0)this.f=0x80
    this.mbc=rom[327]>=1&&rom[327]<=3
    this.battery=rom[327]===3||rom[327]===9
    this.ram=new Uint8Array(ramSize[rom[329]]||0).fill(255)
    if(save)this.ram.set(save.subarray(0,this.ram.length))
    this.dirty=false;this.ramOn=!this.mbc;this.low=1;this.high=0;this.bankMode=0
    this.div=0xabcc;this.reload=0;this.reloaded=false
    this.dma=-1;this.dmaDelay=0;this.dmaAddr=0;this.serial=0;this.keys=0
    let m=this.mem
    m[0xff00]=0xcf;m[0xff0f]=1
    m.set([0x80,0xbf,0xf3,0xff,0xbf,0xff,0x3f,0,0xff,0xbf,0x7f,0xff,0x9f,0xff,0xbf,
      0xff,0xff,0,0,0xbf,0x77,0xf3],0xff10)
    m.set([0x91,0x80,0,0,0,0,0xff,0xfc,0xff,0xff,0,0],0xff40)
    this.ppu=new PPU(m);this.apu=new APU(m)
    // Post-boot STAT = $85: VBlank with the early LY reset on line 153.
    this.ppu.mode=1;this.ppu.line=153;this.ppu.dot=4;this.ppu.stat()
  }
  pending(){return this.mem[65535]&this.mem[0xff0f]&31}
  get bank(){return ((this.high<<5)|this.low)%(this.rom.length>>14)}
  ramOffset(a){return ((this.bankMode?this.high<<13:0)+(a&8191))%this.ram.length}
  joy(){
    let sel=this.mem[0xff00]&48,k=0
    if(!(sel&16))k|=this.keys&15
    if(!(sel&32))k|=this.keys>>4
    return 192|sel|(~k&15)
  }
  setKeys(k){
    let old=this.joy()
    if(k&~this.keys)this.stop=false
    this.keys=k
    if(old&~this.joy()&15)this.mem[0xff0f]|=16
  }
  peek(a,debug=false) {
    if(!debug&&this.dma>=0&&a<0xff80)return 255
    if(a<0x4000)return this.rom[(a+(this.bankMode?this.high<<19:0))%this.rom.length]
    if(a<0x8000)return this.rom[(this.bank<<14)+(a&16383)]
    const m=this.mem
    if(a<0xa000)return !debug&&this.ppu.mode===3?255:m[a]
    if(a<0xc000)return this.ramOn&&this.ram.length?this.ram[this.ramOffset(a)]:255
    if(a<0xe000||a>=0xff80)return m[a]
    if(a<0xfe00)return m[a-8192]
    if(a<0xfea0)return !debug&&this.ppu.mode>=2?255:m[a]
    if(a<0xff00)return 255
    if(a>=0xff10&&a<=0xff3f)return this.apu.read(a)
    switch(a){
      case 0xff00:return this.joy()
      case 0xff02:return m[a]|126
      case 0xff04:return this.div>>8
      case 0xff07:return m[a]|248
      case 0xff0f:return m[a]|224
      default:return validIO.has(a&255)?m[a]:255
    }
  }
  poke(a,v){
    if(this.dma>=0&&a<0xff80&&a!==0xff46)return
    const m=this.mem
    if(a<0x8000){
      if(!this.mbc)return
      switch(a>>13){
        case 0:this.ramOn=(v&15)===10;break
        case 1:this.low=(v&31)||1;break
        case 2:this.high=v&3;break
        case 3:this.bankMode=v&1;break
      }
      return
    }
    if(a<0xa000){if(this.ppu.mode!==3)m[a]=v;return}
    if(a<0xc000){
      if(this.ramOn&&this.ram.length){this.ram[this.ramOffset(a)]=v;this.dirty=true}
      return
    }
    if(a<0xe000||a>=0xff80){m[a]=v;return}
    if(a<0xfe00){m[a-8192]=v;return}
    if(a<0xfea0){if(this.ppu.mode<2)m[a]=v;return}
    if(a<0xff00)return
    if(a>=0xff10&&a<=0xff3f){this.apu.write(a,v);return}
    const p=this.ppu
    switch(a){
      case 0xff00:{
        let old=this.joy();m[a]=v&48
        if(old&~this.joy()&15)m[0xff0f]|=16
        return
      }
      case 0xff02:this.serial=(v&129)===129?4096:0;break
      case 0xff04:this.resetDiv();return
      case 0xff05:if(this.reloaded)return;this.reload=0;break
      case 0xff06:if(this.reloaded)m[0xff05]=v;break
      case 0xff07:{
        let prev=this.timerGate();m[a]=v&7
        if(prev&&!this.timerGate())this.increment()
        return
      }
      case 0xff40:
        m[a]=v
        if(p.enabled!==!!(v&128)){p.enabled=!!(v&128);p.reset()}
        return
      case 0xff41:p.stat(true);m[a]=v&120;p.stat();return
      case 0xff44:return
      case 0xff45:m[a]=v;p.stat();return
      case 0xff46:this.dmaDelay=2;break
    }
    if(validIO.has(a&255))m[a]=v
  }
  increment(){
    if(!this.reload&&!this.reloaded&&++this.mem[0xff05]===256)this.reload=4
  }
  timerGate(){let tac=this.mem[0xff07];return (tac&4)&&(this.div&bits[tac&3])}
  resetDiv(){
    if(this.timerGate())this.increment()
    if(this.div&4096)this.apu.frame()
    this.div=0
  }
  cycle(){
    this.time+=4
    const m=this.mem,tac=m[0xff07],mask=tac&4?bits[tac&3]:0
    // DIV starts aligned to M-cycles. All four timer periods are divisible by four.
    this.reloaded=false
    if(this.reload){
      this.reload-=4
      if(!this.reload){m[0xff05]=m[0xff06];m[0xff0f]|=4;this.reloaded=true}
    }
    let old=this.div
    this.div=(old+4)&65535
    if(old&~this.div&mask)this.increment()
    if(old&~this.div&4096)this.apu.frame()
    if(this.serial>0&&(this.serial-=4)===0){m[0xff01]=255;m[0xff02]&=127;m[0xff0f]|=8}
    if(this.dmaDelay&&!--this.dmaDelay){
      this.dma=0;this.dmaAddr=m[0xff46]<<8
      if(this.dmaAddr>=0xe000)this.dmaAddr-=8192
    }
    if(this.dma>=0){
      m[0xfe00+this.dma]=this.peek(this.dmaAddr+this.dma,true)
      if(++this.dma===160)this.dma=-1
    }
    const p=this.ppu
    if(p.enabled){p.tick();p.tick();p.tick();p.tick()}
    this.apu.tick()
  }
  run(until,breakpoints){
    while(this.time<until){
      if(breakpoints?.has(this.pc)&&!this.halt)return false
      this.step()
    }
    return true
  }
  save(){
    const p=this.ppu,a=this.apu
    return {cpu:scalars(this),mem:this.mem.slice(32768),r:this.r.slice(),ram:this.ram.slice(),
      ppu:scalars(p),sprites:p.sprites.map(o=>({...o})),pixels:p.pixels.slice(),
      apu:scalars(a),ch:a.ch.map(c=>({...c}))}
  }
  load(s){
    Object.assign(this,s.cpu);this.mem.set(s.mem,32768);this.r.set(s.r);this.ram.set(s.ram)
    Object.assign(this.ppu,s.ppu);this.ppu.sprites=s.sprites.map(o=>({...o}));this.ppu.pixels.set(s.pixels)
    Object.assign(this.apu,s.apu);this.apu.ch=s.ch.map(c=>({...c}))
    this.dirty=true
  }
}
root.DMG=DMG
})(typeof module==='object'?module.exports:globalThis)
