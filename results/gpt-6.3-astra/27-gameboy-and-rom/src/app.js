'use strict'
;(()=>{
const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const hex=ISA.hex
const decode=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))
const encode=bytes=>{
  let s=''
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(s)
}
const memStore=new Map()
function store(key,s){
  memStore.set(key,s)
  try{localStorage.setItem(key,s);return true}catch{return false}
}
function read(key){
  if(memStore.has(key))return memStore.get(key)
  try{return localStorage.getItem(key)}catch{return null}
}
let notice
function toast(s){
  clearTimeout(notice)
  $('toast').textContent=s
  $('toast').classList.add('show')
  notice=setTimeout(()=>$('toast').classList.remove('show'),1800)
}
function verify(){
  let checks=runTests(CARTS.suites,decode),list=CARTS.suites.flatMap(s=>s.tests)
  const target=$('verify')
  target.hidden=false
  target.innerHTML='<div class="row"><h2>ROM 검증 · '+checks.filter(t=>t.pass).length+' / '+checks.length+'</h2><a href="index.html">게임으로 돌아가기</a></div><table><thead><tr><th>검사</th><th>측정값</th><th>기대값</th><th>결과</th><th>기대값 근거</th></tr></thead><tbody></tbody></table>'
  const body=target.querySelector('tbody')
  checks.forEach((v,i)=>{
    const tr=body.insertRow()
    for(const s of [v.name,v.measured,v.expected,v.pass?'PASS':'FAIL',list[i].why]){
      const cell=tr.insertCell()
      cell.textContent=s
      if(s==='PASS'||s==='FAIL')cell.className=v.pass?'pass':'fail'
    }
  })
  window.__verify={done:true,checks}
}
if(query.get('verify')==='1'){
  window.__verify={done:false,checks:[]}
  verify()
}
const palette=[[217,236,155],[156,193,98],[68,112,79],[20,47,48]]
function screen(id){
  const canvas=$(id),ctx=canvas.getContext('2d',{alpha:false}),data=ctx.createImageData(canvas.width,canvas.height)
  const pixels=new Uint32Array(data.data.buffer)
  const map=palette.map(([r,g,b])=>0xff000000|b<<16|g<<8|r)
  return src=>{
    for(let i=0;i<pixels.length;i++)pixels[i]=map[src[i]]
    ctx.putImageData(data,0,0)
  }
}
const paint=screen('lcd'),showTiles=screen('tiles')
let g,rom,id,name,demo=query.get('demo')==='1',replay=0,frame=0
let playing=true,keyboard=0,touch=0,latched=0,history=[],debugging=false,skip=false
const breaks=new Set(),pointers=new Map()
const replayData=CARTS.demo
function persist(){
  if(!g||demo||!g.dirty||!g.battery)return
  if(!store(id+'.ram',encode(g.ram)))toast('Battery save kept in memory only')
  g.dirty=false
}
function insert(bytes){
  persist()
  rom=bytes
  let fingerprint=0
  for(let x of bytes)fingerprint=(Math.imul(fingerprint,31)+x)>>>0
  id='pocketlab.v1.'+fingerprint.toString(16)
  name=String.fromCharCode(...bytes.subarray(0x134,0x143)).split('\0')[0].trim()||'UNTITLED'
  document.title='Pocket Lab · '+(name==='LUNA LEAP'?'Luna Leap':name)
  $('romName').textContent=name
  $('guide').hidden=name!=='LUNA LEAP'
  $('demo').hidden=!demo
  breaks.clear()
  restart()
}
function restart(){
  persist()
  const save=demo?null:read(id+'.ram')
  g=new DMG(rom,save?decode(save):null)
  frame=replay=0;history=[];skip=false;release()
  resetAudio()
  setPlaying(true)
  // Render the bundled cartridge's first complete picture before the first paint.
  // The replay clock and rewind history include the startup frames.
  if(name==='LUNA LEAP')for(let i=0;i<9&&playing;i++)tick()
  refresh()
}
function snapshot(){return {frame,replay,state:g.save()}}
function restore(s){
  g.load(s.state);frame=s.frame;replay=s.replay;skip=false
  resetAudio()
  refresh()
}
function save(){
  const data=JSON.stringify(snapshot(),(_,v)=>v instanceof Uint8Array?{bytes:encode(v)}:v)
  toast(store(id+(demo?'.demo':'.state'),data)?'State saved':'State saved in memory only')
}
function load(){
  const data=read(id+(demo?'.demo':'.state'))
  if(!data){toast('No saved state for this ROM');return}
  try{
    restore(JSON.parse(data,(_,v)=>v?.bytes?decode(v.bytes):v))
    history=[]
    toast('State loaded')
  }catch{toast('Could not load this state')}
}
function rewind(){
  if(!history.length){toast('No rewind history');return}
  const s=history[0],seconds=(g.time-s.state.cpu.time)/4194304
  restore(s);history=[]
  toast('Rewound '+seconds.toFixed(1)+' s')
}
// Stereo samples are produced by the four emulated channels, scheduled in small blocks.
let ac,audioOn=false,left,right,cursor=0,when=0,bus
function resetAudio(){
  cursor=0
  if(!ac)return
  if(bus)bus.disconnect()
  bus=ac.createGain();bus.gain.value=.45;bus.connect(ac.destination)
  when=ac.currentTime+.055
  g.apu.rate=ac.sampleRate
  g.apu.sample=audioOn?sample:null
}
function sample(l,r){
  left[cursor]=l;right[cursor++]=r
  if(cursor<left.length)return
  const buffer=ac.createBuffer(2,cursor,ac.sampleRate)
  buffer.copyToChannel(left,0);buffer.copyToChannel(right,1)
  cursor=0
  const node=ac.createBufferSource()
  node.buffer=buffer;node.connect(bus)
  if(when<ac.currentTime||when>ac.currentTime+.18)when=ac.currentTime+.035
  node.start(when);when+=buffer.duration
}
function sound(){
  try{
    if(!ac){
      ac=new AudioContext()
      left=new Float32Array(1024);right=new Float32Array(1024)
    }
    ac.resume()
    audioOn=!audioOn;resetAudio()
    $('sound').querySelector('use').setAttribute('href',audioOn?'#i-sound':'#i-mute')
    $('sound').title=audioOn?'Mute (M)':'Enable sound (M)'
    $('sound').setAttribute('aria-label',$('sound').title)
  }catch{toast('Audio unavailable')}
}
const padButtons=[...document.querySelectorAll('[data-key]')]
const bindings={ArrowRight:1,ArrowLeft:2,ArrowUp:4,ArrowDown:8,KeyZ:16,KeyX:32,KeyA:16,KeyS:32,
  Enter:128,NumpadEnter:128,ShiftLeft:64,ShiftRight:64,Backspace:64}
const shortcuts={Space:()=>setPlaying(!playing),KeyR:rewind,KeyD:toggleDebug,KeyM:sound,F2:save,F4:load,F10:step}
function gamepad(){
  let k=0
  try{
    for(const p of navigator.getGamepads?.()||[]){
      if(!p)continue
      const down=i=>p.buttons[i]?.pressed
      if(down(15)||p.axes[0]>.5)k|=1
      if(down(14)||p.axes[0]<-.5)k|=2
      if(down(12)||p.axes[1]<-.5)k|=4
      if(down(13)||p.axes[1]>.5)k|=8
      if(down(0))k|=16
      if(down(1)||down(2))k|=32
      if(down(8))k|=64
      if(down(9))k|=128
    }
  }catch{}
  return k
}
const keysDown=new Set()
// A pointer click must not turn the next Start press into another toolbar click.
document.addEventListener('click',e=>{
  if(e.detail&&e.target.closest('button'))e.target.closest('button').blur()
},true)
function onKey(e){
  if(e.type==='keydown'&&(e.target.tagName==='INPUT'||e.altKey||e.ctrlKey||e.metaKey||$('help').open))return
  if(e.code==='Escape'&&debugging){toggleDebug();return}
  let key=bindings[e.code],fn=shortcuts[e.code]
  if(!key&&!fn)return
  if(e.type==='keydown'&&e.target.matches('button:focus-visible')&&(e.code==='Enter'||e.code==='Space'))return
  e.preventDefault()
  if(e.type==='keydown'){
    if(fn&&!e.repeat)fn()
    if(key){
      if(!ac&&playing&&!demo)sound()
      keysDown.add(e.code)
      if(playing&&!e.repeat)latched|=key
    }
  }else keysDown.delete(e.code)
  keyboard=0
  for(const code of keysDown)keyboard|=bindings[code]
}
window.addEventListener('keydown',onKey)
window.addEventListener('keyup',onKey)
function release(){keyboard=touch=latched=0;pointers.clear();keysDown.clear()}
window.addEventListener('blur',release)
window.addEventListener('pagehide',persist)
function touchMask(){touch=0;for(let k of pointers.values())touch|=k}
function point(e){
  let x=e.clientX,y=e.clientY
  const rect=$('pad').getBoundingClientRect(),dx=x-rect.left-rect.width/2,dy=y-rect.top-rect.height/2
  if(Math.hypot(dx,dy)<rect.width*.6){
    let k=0
    if(Math.abs(dx)>Math.abs(dy)*.54)k|=dx>0?1:2
    if(Math.abs(dy)>Math.abs(dx)*.54)k|=dy>0?8:4
    return k
  }
  return Number(document.elementFromPoint(x,y)?.closest('[data-key]')?.dataset.key||0)
}
const shell=document.querySelector('.shell')
shell.addEventListener('contextmenu',e=>e.preventDefault())
shell.addEventListener('pointerdown',e=>{
  const key=e.target.closest('button[data-key]')
  if(!key&&!e.target.closest('#pad'))return
  e.preventDefault()
  if(!ac&&playing&&!demo)sound()
  shell.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,key?Number(key.dataset.key):point(e));touchMask()
  if(playing)latched|=touch
})
shell.addEventListener('pointermove',e=>{
  if(pointers.has(e.pointerId)){pointers.set(e.pointerId,point(e));touchMask()}
})
for(const ev of ['pointerup','pointercancel','lostpointercapture'])shell.addEventListener(ev,e=>{
  pointers.delete(e.pointerId);touchMask()
})
let lastKey=-1
function showKeys(){
  if(lastKey===g.keys)return
  lastKey=g.keys
  for(let el of padButtons)el.classList.toggle('down',!!(lastKey&Number(el.dataset.key)))
}
function input(){
  if(demo){
    while(replayData[replay]?.[0]===frame)g.setKeys(replayData[replay++][1])
  }else g.setKeys(keyboard|touch|latched|gamepad())
  latched=0
}
function setPlaying(val){
  if(val&&!playing&&breaks.has(g.pc))skip=true
  playing=val
  const label=val?'Pause':'Play'
  $('play').querySelector('use').setAttribute('href',val?'#i-pause':'#i-play')
  $('play').querySelector('span').textContent=label
  $('play').title=label+' (Space)'
  $('play').classList.toggle('active',!val)
  $('toggleRun').textContent=val?'Pause':'Run'
  document.body.classList.toggle('paused',!val)
  if(!val){resetAudio();persist()}
}
function tick(ignore=false){
  if(frame%6===0&&history.at(-1)?.frame!==frame)history.push(snapshot())
  input()
  if(skip){g.step();skip=false}
  if(!g.run((frame+1)*70224,!ignore&&breaks.size?breaks:null)){
    setPlaying(false)
    toast('Breakpoint $'+hex(g.pc,4))
    return
  }
  frame++
  while(history.length&&frame-history[0].frame>600)history.shift()
  if(frame%30===0)persist()
}
function step(){
  setPlaying(false);input()
  const limit=g.time+70224
  while(g.halt&&!g.pending()&&g.time<limit)g.step()
  g.step()
  while(g.time>=(frame+1)*70224)frame++
  refresh()
}
function toggleDebug(){
  debugging=!debugging
  document.body.classList.toggle('inspect',debugging)
  $('inspector').hidden=!debugging
  $('debug').classList.toggle('active',debugging)
  refresh()
}
function breakpoint(addr){
  if(breaks.has(addr))breaks.delete(addr);else breaks.add(addr)
  showDebug()
}
function showDebug(){
  const regs=['AF','BC','DE','HL','SP','PC'].map((n,i)=>n+' '+hex([g.pair(3,true),g.pair(0),g.pair(1),g.hl,g.sp,g.pc][i],4))
  $('registers').textContent=regs.slice(0,3).join('   ')+'\n'+regs.slice(3).join('   ')+'\n'+
    'IME '+(+g.ime)+'   IE '+hex(g.mem[65535])+'   IF '+hex(g.mem[0xff0f]&31)+'\n'+
    'LY '+String(g.mem[0xff44]).padStart(3)+'   MODE '+g.ppu.mode+'   ROM '+hex(g.bank)+'\n'+
    (g.halt?'HALT':g.locked?'LOCK':g.stop?'STOP':playing?'RUN ':'HOLD')+'    '+g.time.toLocaleString('en-US')+' T'
  let pc=g.pc
  const code=$('code')
  for(let i=0;i<8;i++){
    let b=code.children[i]
    if(!b)b=code.appendChild(document.createElement('button'))
    const {text,size}=ISA.decode(a=>g.peek(a,true),pc)
    b.className=(i?'':'current ')+(breaks.has(pc)?'break':'')
    b.dataset.pc=pc
    b.textContent=(breaks.has(pc)?'● ':'  ')+hex(pc,4)+'   '+text
    pc=(pc+size)&65535
  }
  const tags=$('breakList')
  if(tags.dataset.list!==[...breaks].join(',')){
    tags.dataset.list=[...breaks].join(',');tags.replaceChildren()
    for(let addr of breaks){
      let b=tags.appendChild(document.createElement('button'))
      b.textContent='$'+hex(addr,4)+' ×'
      b.onclick=()=>breakpoint(addr)
    }
  }
  const pixels=new Uint8Array(192*128)
  for(let i=0;i<384;i++)for(let y=0;y<8;y++){
    let p=0x8000+i*16+2*y,offset=(Math.floor(i/24)*8+y)*192+(i%24)*8
    for(let j=0;j<8;j++)pixels[offset+7-j]=(g.mem[p]>>j&1)|(g.mem[p+1]>>j&1)<<1
  }
  showTiles(pixels)
}
$('tiles').onpointermove=e=>{
  const r=e.target.getBoundingClientRect()
  let t=Math.floor((e.clientX-r.left)*24/r.width)+Math.floor((e.clientY-r.top)*16/r.height)*24
  $('tileAddr').textContent='#'+t+' · $'+hex(0x8000+t*16,4)
}
$('code').onclick=e=>{if(e.target.dataset.pc)breakpoint(Number(e.target.dataset.pc))}
$('breakForm').onsubmit=e=>{
  e.preventDefault()
  const addr=parseInt($('addr').value,16)
  if(!breaks.has(addr))breakpoint(addr)
  $('addr').value='';$('addr').blur()
}
function refresh(){
  paint(g.ppu.pixels);showKeys()
  if(debugging)showDebug()
  if(demo)$('demo').querySelector('span').textContent=replay===replayData.length&&frame>=replayData.at(-1)[0]+5?'COMPLETE':(frame*70224/4194304).toFixed(1)+' s'
}
$('play').onclick=$('toggleRun').onclick=()=>{setPlaying(!playing);refresh()}
$('sound').onclick=sound
$('reset').onclick=()=>{restart();toast('ROM restarted')}
$('step').onclick=step
$('frame').onclick=()=>{setPlaying(false);tick(true);refresh()}
$('debug').onclick=$('closeDebug').onclick=toggleDebug
$('save').onclick=save
$('load').onclick=load
$('rewind').onclick=rewind
let wasPlaying
$('controls').onclick=()=>{wasPlaying=playing;release();setPlaying(false);$('help').showModal()}
$('close').onclick=()=>$('help').close()
$('help').onclose=()=>setPlaying(wasPlaying)
$('help').onclick=e=>{if(e.target===$('help'))$('help').close()}
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  if(file.size<32768||file.size>2097152||file.size%16384){toast('Invalid DMG ROM size');return}
  const bytes=new Uint8Array(await file.arrayBuffer())
  if(![0,1,2,3,8,9].includes(bytes[327])){toast('Only ROM-only and MBC1 are supported');return}
  if(demo){g.dirty=false;demo=false}
  insert(bytes);toast('Loaded '+name)
}
insert(decode(CARTS.game))
let last=performance.now(),credit=0
const frameTime=70224/4194.304
function update(t){
  if(playing&&!document.hidden){
    credit+=Math.min(90,t-last)
    let painted=false
    while(credit>=frameTime&&playing){
      tick();credit-=frameTime;painted=true
    }
    if(painted)refresh()
  }else credit=0
  last=t
  requestAnimationFrame(update)
}
requestAnimationFrame(update)
})()
