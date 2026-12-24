(function(root) {
class PPU {
  constructor(mem) {
    this.m=mem
    this.pixels=new Uint8Array(160*144)
    this.frame=0;this.enabled=true;this.statLine=false
    this.reset()
  }
  reset(){
    this.dot=this.line=this.m[0xff44]=this.wline=0
    this.wtrigger=this.window=this.statLine=false
    this.sprites=[];this.x=0;this.stall=0
    this.mode=this.enabled?2:0;this.stat()
    if(!this.enabled)this.pixels.fill(0)
    else this.newLine()
  }
  stat(force=false){
    const m=this.m,s=m[0xff41]&120,eq=m[0xff44]===m[0xff45]
    m[0xff41]=128|s|(eq?4:0)|this.mode
    let flags=force?120:s
    let high=!!(this.enabled&&((eq&&(flags&64))||(this.mode<3&&(flags&(8<<this.mode)))))
    if(high&&!this.statLine)m[0xff0f]|=2
    this.statLine=high
  }
  newLine(){
    this.mode=2;this.sprites=[];this.window=false
    if(this.line===this.m[0xff4a])this.wtrigger=true
    this.stat()
  }
  scan(i){
    const m=this.m,o=0xfe00+i*4,h=m[0xff40]&4?16:8
    let row=this.line+16-m[o]
    if(row<0||row>=h||this.sprites.length>=10)return
    this.sprites.push({i,x:m[o+1]-8,row,h})
  }
  begin(){
    const m=this.m
    this.mode=3;this.x=0;this.fine=m[0xff43]&7;this.stall=12+this.fine
    this.sprites.sort((a,b)=>a.x-b.x||a.i-b.i)
    this.nextObj=0;this.lastTile=-999
    this.stat()
  }
  fetchObj(o) {
    const off=0xfe00+o.i*4,m=this.m
    o.attr=m[off+3]
    let tile=m[off+2]&(o.h===16?254:255),y=o.attr&64?o.h-1-o.row:o.row
    let addr=0x8000+tile*16+2*y
    o.lo=m[addr];o.hi=m[addr+1]
  }
  transfer(){
    if(this.stall){this.stall--;return}
    const m=this.m,lcdc=m[0xff40],x=this.x,wx=m[0xff4b]-7
    if(!this.window&&this.wtrigger&&(lcdc&33)===33&&x===Math.max(0,wx)){
      this.window=true;this.wx=wx;this.stall=5;this.lastTile=-999;return
    }
    while(this.nextObj<this.sprites.length&&this.sprites[this.nextObj].x<=x){
      const o=this.sprites[this.nextObj++]
      if(!(lcdc&2))continue
      this.fetchObj(o)
      const left=this.window?o.x-this.wx:o.x+this.fine,k=left>>3
      this.stall=5+(k===this.lastTile?0:Math.max(0,5-(left&7)))
      if(o.x===-8)this.stall=10
      this.lastTile=k
      return
    }
    let raw=0,color=0
    if(lcdc&1){
      let u=this.window?x-this.wx:(x+this.fine+(m[0xff43]&248))&255
      if(x===0||!(u&7)||this.window&&x===this.wx) {
        let v=this.window?this.wline:(this.line+m[0xff42])&255
        const map=lcdc&(this.window?64:8)?0x9c00:0x9800
        let t=m[map+(v>>3)*32+(u>>3)]
        let addr=(lcdc&16?0x8000+t*16:0x9000+(t<<24>>24)*16)+(v&7)*2
        this.lo=m[addr];this.hi=m[addr+1]
      }
      let bit=7-(u&7)
      raw=(this.lo>>bit&1)|(this.hi>>bit&1)<<1
      color=m[0xff47]>>(2*raw)&3
    }
    if(lcdc&2){
      for(let j=0;j<this.nextObj;j++){
        let o=this.sprites[j],i=x-o.x
        if(i>=8)continue
        let k=o.attr&32?i:7-i
        let obj=(o.lo>>k&1)|(o.hi>>k&1)<<1
        if(!obj)continue
        if(!(o.attr&128)||!raw)color=m[0xff48+(o.attr>>4&1)]>>(obj*2)&3
        break
      }
    }
    this.pixels[this.line*160+x]=color
    if(++this.x===160){this.mode=0;this.stat()}
  }
  tick(){
    if(!this.enabled)return
    const m=this.m
    if(this.mode===2&&(this.dot&1))this.scan(this.dot>>1)
    else if(this.mode===3)this.transfer()
    ++this.dot
    if(this.dot===80&&this.mode===2)this.begin()
    if(this.line===153&&this.dot===4){m[0xff44]=0;this.stat()}
    if(this.dot!==456)return
    if(this.line<144&&this.window)this.wline++
    this.dot=0
    if(++this.line===154){this.line=0;this.wtrigger=false;this.wline=0}
    m[0xff44]=this.line
    if(this.line<144)this.newLine()
    else{
      if(this.line===144){this.frame++;this.mode=1;m[0xff0f]|=1}
      this.stat()
    }
  }
}
root.PPU=PPU
})(typeof module==='object'?module.exports:globalThis)
