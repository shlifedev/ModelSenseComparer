(function(root){
const masks=[128,63,0,255,191,255,63,0,255,191,127,255,159,255,191,255,255,0,0,191,0,0,112]
const duty=[1,129,135,126]
const base=[0xff10,0xff15,0xff1a,0xff1f]
class APU {
  constructor(m) {
    this.m=m;this.power=true;this.seq=0;this.phase=0;this.rate=48000
    this.ch=base.map(()=>({on:false,len:0,left:0,step:0,vol:0,env:0}))
    this.ch[0].on=true;this.ch[0].vol=15;this.ch[0].env=3
    this.ch[0].len=1
    this.lfsr=32767;this.sweeping=false;this.sample=null
  }
  read(a){
    if(a===0xff26)return (this.power?240:112)|this.ch.reduce((v,c,i)=>v|(+c.on<<i),0)
    if(a>=0xff30)return this.m[a]
    return this.m[a]|(masks[a-0xff10]??255)
  }
  freq(i){let a=base[i];return this.m[a+3]|(this.m[a+4]&7)<<8}
  period(i){
    if(i!==3)return (2048-this.freq(i))*(i===2?2:4)
    let v=this.m[0xff22]
    return ((v&7)*16||8)<<(v>>4)
  }
  dac(i){return !!(i===2?this.m[0xff1a]&128:this.m[base[i]+2]&248)}
  write(a,v){
    let m=this.m
    if(a>=0xff30){m[a]=v;return}
    if(a===0xff26){
      if(!(v&128)){
        m.fill(0,0xff10,0xff26);this.seq=0
        for(let c of this.ch)c.on=false
      }
      this.power=!!(v&128);return
    }
    if(a>=0xff27)return
    let i=Math.floor((a-0xff10)/5),off=a-base[i],c=this.ch[i]
    if(!this.power&&off!==1)return
    if(!this.power&&i!==2)v&=63
    if(a===0xff10&&(m[a]&8)&&!(v&8)&&this.negated)c.on=false
    let prev=m[a];m[a]=v
    if(i>3)return
    let max=i===2?256:64
    if(off===1)c.len=max-(v&(max-1))
    if(!this.dac(i))c.on=false
    if(off!==4)return
    if((this.seq&1)&&!(prev&64)&&(v&64)&&c.len&&!--c.len)c.on=false
    if(!(v&128))return
    if(!c.len)c.len=max-((this.seq&1)&&(v&64)?1:0)
    c.on=this.dac(i);c.left=this.period(i)
    if(i===2)c.step=0
    else {let e=m[base[i]+2];c.vol=e>>4;c.env=e&7}
    if(i===3)this.lfsr=32767
    if(!i){
      let s=m[0xff10];this.shadow=this.freq(0);this.negated=false
      this.sweepTime=(s>>4&7)||8;this.sweeping=!!(s&119)
      if(s&7)this.sweep(false)
    }
  }
  sweep(apply){
    let m=this.m,s=m[0xff10],v=this.shadow,d=v>>(s&7)
    if(s&8)this.negated=true
    v+=s&8?-d:d
    if(v>2047)this.ch[0].on=false
    else if(apply&&(s&7)){
      this.shadow=v;m[0xff13]=v&255;m[0xff14]=(m[0xff14]&248)|(v>>8)
      this.sweep(false)
    }
  }
  frame(){
    if(!this.power)return
    for(let i=0;i<4;i++){
      const c=this.ch[i],a=base[i]
      if(!(this.seq&1)&&(this.m[a+4]&64)&&c.len&&!--c.len)c.on=false
      if(this.seq===7&&i!==2&&c.env&&!--c.env){
        let e=this.m[a+2];c.env=e&7
        c.vol=Math.max(0,Math.min(15,c.vol+(e&8?1:-1)))
      }
    }
    if((this.seq&3)===2&&this.sweeping&&!--this.sweepTime){
      let t=this.m[0xff10]>>4&7;this.sweepTime=t||8
      if(t)this.sweep(true)
    }
    this.seq=(this.seq+1)&7
  }
  tick(){
    for(let i=0;i<4;i++) {
      let c=this.ch[i]
      if(!c.on)continue
      c.left-=4
      while(c.left<=0){
        c.left+=this.period(i)
        c.step=(c.step+1)&31
        if(i===3){
          let b=(this.lfsr^(this.lfsr>>1))&1
          this.lfsr=(this.lfsr>>1)|(b<<14)
          if(this.m[0xff22]&8)this.lfsr=(this.lfsr&~64)|(b<<6)
        }
      }
    }
    this.phase+=4*this.rate
    if(this.phase<4194304)return
    this.phase-=4194304
    if(!this.sample)return
    let l=0,r=0,m=this.m,p=m[0xff25],master=m[0xff24]
    for(let i=0;i<4;i++){
      let c=this.ch[i],v
      if(!c.on)continue
      if(i===2){
        const byte=m[0xff30+(c.step>>1)],level=m[0xff1c]>>5&3
        v=level?(((c.step&1?byte&15:byte>>4)-7.5)/2**(level-1)):0
      }else {
        const hi=i===3?!(this.lfsr&1):duty[m[base[i]+1]>>6]>>(c.step&7)&1
        v=(hi?1:-1)*c.vol*.5
      }
      if(p&(1<<i))r+=v
      if(p&(16<<i))l+=v
    }
    this.sample(l*((master>>4&7)+1)/256,r*((master&7)+1)/256)
  }
}
root.APU=APU
})(typeof module==='object'?module.exports:globalThis)
