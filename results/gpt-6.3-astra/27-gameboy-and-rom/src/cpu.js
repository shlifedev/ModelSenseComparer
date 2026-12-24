// SM83. Every bus operation or internal wait advances one machine cycle.
(function(root){
const Z=128,N=64,H=32,C=16
class CPU {
  constructor() {
    this.r=new Uint8Array([0,19,0,216,1,77,0,1]) // B C D E H L (HL) A
    this.f=0xb0;this.sp=0xfffe;this.pc=0x100
    this.ime=this.delayed=this.halt=this.bug=this.locked=this.stop=false
    this.time=0
  }
  get a(){return this.r[7]}
  set a(v){this.r[7]=v}
  get hl(){return this.r[4]<<8|this.r[5]}
  set hl(v){this.r[4]=v>>8;this.r[5]=v}
  pair(p,af=false){return p===3?(af?this.a<<8|this.f:this.sp):this.r[p*2]<<8|this.r[p*2+1]}
  setPair(p,v,af=false) {
    if(p!==3){this.r[p*2]=v>>8;this.r[p*2+1]=v}
    else if(af){this.a=v>>8;this.f=v&240}
    else this.sp=v&65535
  }
  read(addr){this.cycle();return this.peek(addr&65535)}
  write(addr,v){this.cycle();this.poke(addr&65535,v&255)}
  getReg(i){return i===6?this.read(this.hl):this.r[i]}
  setReg(i,v){if(i===6)this.write(this.hl,v);else this.r[i]=v}
  next(){let v=this.read(this.pc);this.pc=(this.pc+1)&65535;return v}
  word(){return this.next()|this.next()<<8}
  push(v){
    this.sp=(this.sp-1)&65535;this.write(this.sp,v>>8)
    this.sp=(this.sp-1)&65535;this.write(this.sp,v)
  }
  pop(){let v=this.read(this.sp)|this.read(this.sp+1)<<8;this.sp=(this.sp+2)&65535;return v}
  condition(k){return !!(this.f&(k&2?C:Z))===!!(k&1)}
  alu(k,v) {
    let a=this.a,c=this.f>>4&1,d
    switch(k) {
      case 0:case 1:
        if(k===0)c=0
        d=a+v+c;this.a=d
        this.f=(!this.a?Z:0)|((a&15)+(v&15)+c>15?H:0)|(d>255?C:0);return
      case 2:case 3:case 7:
        if(k!==3)c=0
        d=a-v-c
        if(k!==7)this.a=d
        this.f=N|(!(d&255)?Z:0)|((a&15)<(v&15)+c?H:0)|(d<0?C:0);return
      case 4:this.a=a&v;break
      case 5:this.a=a^v;break
      case 6:this.a=a|v;break
    }
    this.f=(!this.a?Z:0)|(k===4?H:0)
  }
  daa(){
    let v=this.a,f=this.f,off=0
    if(f&N){
      if(f&H)off|=6
      if(f&C)off|=96
      this.a=v-off
    }else{
      if((f&H)||(v&15)>9)off|=6
      if((f&C)||v>153){off|=96;f|=C}
      this.a=v+off
    }
    this.f=(f&(N|C))|(!this.a?Z:0)
  }
  rotate(k,v,zero=true) {
    let c=(k&1?v&1:v>>7),d
    switch(k) {
      case 0:d=v<<1|c;break
      case 1:d=v>>1|c<<7;break
      case 2:d=v<<1|(this.f>>4&1);break
      case 3:d=v>>1|(this.f&C)<<3;break
      case 4:d=v<<1;break
      case 5:d=v>>1|(v&128);break
      case 6:d=v<<4|v>>4;c=0;break
      case 7:d=v>>1;break
    }
    d&=255;this.f=c<<4|(!d&&zero?Z:0);return d
  }
  cb(op){
    let k=op>>3&7,z=op&7,v=this.getReg(z)
    switch(op>>6){
      case 0:this.setReg(z,this.rotate(k,v));break
      case 1:this.f=(this.f&C)|H|(!(v&(1<<k))?Z:0);break
      case 2:this.setReg(z,v&~(1<<k));break
      case 3:this.setReg(z,v|(1<<k));break
    }
  }
  service(){
    // A pending interrupt after EI; HALT pushes the address of HALT.
    if(this.bug)this.pc=(this.pc-1)&65535
    this.ime=this.delayed=this.bug=false
    this.cycle();this.cycle()
    this.sp=(this.sp-1)&65535;this.write(this.sp,this.pc>>8)
    let mask=this.pending(),bit=mask&-mask
    this.sp=(this.sp-1)&65535;this.write(this.sp,this.pc)
    this.mem[0xff0f]&=~bit
    this.pc=bit?64+8*(31-Math.clz32(bit)):0
    this.cycle()
  }
  step(){
    if(this.locked){this.cycle();return}
    if(this.stop){this.time+=4;return}
    const irq=this.pending()
    if(this.halt&&!irq){this.cycle();return}
    this.halt=false
    if(this.ime&&irq){this.service();return}
    let op=this.read(this.pc)
    if(!this.bug)this.pc=(this.pc+1)&65535
    this.bug=false
    const enable=this.delayed;this.delayed=false
    this.execute(op)
    if(enable&&op!==0xf3){this.ime=true;this.delayed=false}
  }
  execute(op){
    let x=op>>6,y=op>>3&7,z=op&7,p=y>>1,q=y&1,t,d,v
    if(x===1) {
      if(op===118){
        if(!this.ime&&this.pending())this.bug=true
        else this.halt=true
      } else this.setReg(y,this.getReg(z))
      return
    }
    if(x===2){this.alu(y,this.getReg(z));return}
    if(!x) {
      switch(z){
        case 0:
          if(y===1){d=this.word();this.write(d,this.sp);this.write(d+1,this.sp>>8)}
          else if(y===2){this.pc=(this.pc+1)&65535;this.resetDiv();this.stop=true}
          else if(y>=3){
            d=this.next()<<24>>24
            if(y===3||this.condition(y-4)){this.cycle();this.pc=(this.pc+d)&65535}
          }
          break
        case 1:
          if(!q)this.setPair(p,this.word())
          else {
            v=this.pair(p);d=this.hl+v;this.cycle()
            this.f=(this.f&Z)|((this.hl&4095)+(v&4095)>4095?H:0)|(d>65535?C:0)
            this.hl=d
          }
          break
        case 2:
          d=p>1?this.hl:this.pair(p)
          if(q)this.a=this.read(d);else this.write(d,this.a)
          if(p>1)this.hl+=p===2?1:-1
          break
        case 3:this.cycle();this.setPair(p,this.pair(p)+(q?-1:1));break
        case 4:case 5:
          v=this.getReg(y);d=(v+(z===4?1:-1))&255
          this.f=(this.f&C)|(z===5?N:0)|(!d?Z:0)|((v&15)===(z===5?0:15)?H:0)
          this.setReg(y,d);break
        case 6:this.setReg(y,this.next());break
        case 7:
          if(y<4)this.a=this.rotate(y,this.a,false)
          if(y===4)this.daa()
          if(y===5){this.a^=255;this.f|=H|N}
          if(y===6)this.f=(this.f&Z)|C
          if(y===7)this.f=(this.f&(Z|C))^C
          break
      }
      return
    }
    switch(z){
      case 0:
        if(y<4){this.cycle();if(this.condition(y)){this.pc=this.pop();this.cycle()}}
        else if(y===4)this.write(0xff00+this.next(),this.a)
        else if(y===6)this.a=this.read(0xff00+this.next())
        else {
          v=this.next();t=this.sp;this.cycle()
          this.f=((t&15)+(v&15)>15?H:0)|((t&255)+v>255?C:0)
          d=t+(v<<24>>24)
          if(y===5){this.cycle();this.sp=d&65535}
          else this.hl=d
        }
        return
      case 1:
        if(!q)this.setPair(p,this.pop(),true)
        else if(p<2){this.pc=this.pop();this.cycle();if(p)this.ime=true}
        else if(p===2)this.pc=this.hl
        else {this.cycle();this.sp=this.hl}
        return
      case 2:
        if(y<4){d=this.word();if(this.condition(y)){this.cycle();this.pc=d}}
        else {
          d=q?this.word():0xff00+this.r[1]
          if(y&2)this.a=this.read(d);else this.write(d,this.a)
        }
        return
      case 3:
        if(y===0){d=this.word();this.cycle();this.pc=d;return}
        if(y===1){this.cb(this.next());return}
        if(y===6){this.delayed=this.ime=false;return}
        if(y===7){this.delayed=true;return}
        break
      case 4:
        if(y<4){d=this.word();if(this.condition(y)){this.cycle();this.push(this.pc);this.pc=d}return}
        break
      case 5:
        if(!q){this.cycle();this.push(this.pair(p,true));return}
        if(!p){d=this.word();this.cycle();this.push(this.pc);this.pc=d;return}
        break
      case 6:this.alu(y,this.next());return
      case 7:this.cycle();this.push(this.pc);this.pc=y*8;return
    }
    this.locked=true
  }
}
root.CPU=CPU
})(typeof module==='object'?module.exports:globalThis)
