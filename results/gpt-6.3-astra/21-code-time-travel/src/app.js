(() => {
'use strict'
const $=id=>document.getElementById(id)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const paths={
  book:'M12 6C9 3 5 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2v15',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2.3c-1.2.8-2 1.1-2 2.7M12 17h.01',
  down:'m6 9 6 6 6-6',link:'M9 15l6-6M10 7l2.5-2.5a5 5 0 0 1 7 7L17 14M14 17l-2.5 2.5a5 5 0 0 1-7-7L7 10',
  play:'M6 4.8Q6 3 7.6 4l12 7q1.6 1 0 2l-12 7Q6 21 6 19.2Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
  reset:'M3 4v6h6M3.5 10a9 9 0 1 1 2 8',copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2M15 5q0-2-2-2H5Q3 3 3 5v8q0 2 2 2',
  terminal:'m4 6 6 6-6 6M12 18h8',layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  stack:'M4 4h16v6H4zM4 14h16v6H4zM7 7h.01M7 17h.01',
  heap:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  expand:'M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4',
  shrink:'M4 8h4V4M16 4v4h4M4 16h4v4M20 16h-4v4',
  first:'M5 5v14M19 5l-9 7 9 7z',last:'M19 5v14M5 5l9 7-9 7z',
  prev:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  lamp:'M9 17h6c0-4 4-4 4-9a7 7 0 1 0-14 0c0 5 4 5 4 9M10 21h4',
  check:'m5 12 5 5L20 7',close:'M6 6l12 12M6 18 18 6',bars:'M5 20V10M12 20V4M19 20v-7',
  cells:'M3 5h18v14H3zM9 5v14M15 5v14',grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  tree:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  table:'M4 4h16v16H4zM4 10h16M4 15h16M10 4v16',
  alert:'M12 3 2 21h20zM12 10v4M12 17h.01'
}
function icon(n){
  const fill=n==='play'||n==='pause'
  return '<svg class="icon" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(n==='bars'?3:fill?1:1.85)+'" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'
}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const {run,show,type,stateAt,lastChange,isObj}=PyTrace
const params=new URLSearchParams(location.search)
function verify(){
  window.__verify={done:false,checks:[]}
  $('workspace').className='verify'
  document.querySelector('.top-inner').innerHTML=document.querySelector('.logo').outerHTML+'<span class="rule"></span>실행기 검증<div class="spacer"></div><button class="btn" id="back">교실로 돌아가기</button>'
  $('back').onclick=()=>location.href=location.href.split('?')[0]
  $('workspace').innerHTML='<h1>실행 결과 검증 중…</h1>'
  setTimeout(()=>{
    const start=performance.now()
    const checks=TEST_CASES.map(({name,code,expected})=>{
      let r=run(code),measured=r.error?r.error.kind+' '+r.error.message:r.output
      return {name,pass:!r.error&&measured===expected,measured,expected}
    })
    const time=performance.now()-start,count=checks.filter(c=>c.pass).length
    $('workspace').innerHTML='<h1>'+count+' / '+checks.length+' 통과</h1><p>Python 3 기준 출력과 줄바꿈까지 비교했어요. 실행 시간 '+time.toFixed(1)+'ms</p><div class="verify-table"><table><thead><tr><th width="10%">결과</th><th width="38%">프로그램</th><th>실행 출력</th><th>기대 출력</th></tr></thead><tbody>'+checks.map((c,i)=>'<tr class="'+(c.pass?'':'failed')+'"><td>'+(c.pass?'통과':'실패')+'</td><td><details><summary>'+esc(c.name)+'</summary><pre>'+esc(TEST_CASES[i].code)+'</pre></details></td><td><pre>'+esc(c.measured)+'</pre></td><td><pre>'+esc(c.expected)+'</pre></td></tr>').join('')+'</tbody></table></div>'
    window.__verify={done:true,checks}
  },0)
}
if(params.get('verify')==='1'){verify();return}
const src=$('source'),timeline=$('timeline'),modal=$('modal')
let lesson=2,original='',recording,at=0,timer=null,quiz=-1,answered=false,zoom=1
let modes=new Map(),demo=params.get('demo')==='1',dirty=false,toastTimer,raf,previousGutter
function toast(message){
  clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,2800)
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);return true}catch{
    const t=document.createElement('textarea')
    t.value=text;t.style.position='fixed';t.style.opacity=0
    ;(modal.open?modal:document.body).append(t);t.select()
    let ok=false;try{ok=document.execCommand('copy')}catch{}
    t.remove();return ok
  }
}
const clip=(s,n=30)=>s.length>n?s.slice(0,n-1)+'…':s
function localCode(){
  const payload=location.hash.slice(1)
  if(!payload.startsWith('code='))return
  try{return decodeURIComponent(payload.slice(5))}catch{toast('링크의 코드를 읽지 못했어요.')}
}
function dialog(title,body,actions=''){
  $('modalContent').innerHTML='<div class="modal-head"><h3 id="dialogTitle">'+esc(title)+'</h3><button class="ico" aria-label="닫기" id="close">'+icon('close')+'</button></div>'+body+(actions?'<div class="actions">'+actions+'</div>':'')
  modal.setAttribute('aria-labelledby','dialogTitle')
  $('close').onclick=()=>modal.close()
  if(!modal.open)modal.showModal()
}
modal.addEventListener('click',ev=>{if(ev.target===modal)modal.close()})
function help(){
  pause()
  dialog('PyTrace 사용법','<p>예제를 고르거나 편집기에 Python 코드를 붙여 넣고 <strong>코드 실행</strong>을 눌러요. 주황색 줄은 방금 실행한 줄이에요.</p><p>변수 이름을 누르면 마지막 변경 단계로 이동해요. 같은 화살표 끝을 따라가면 공유하는 객체를 찾을 수 있어요. 객체 오른쪽 버튼으로 그림을 바꿔 보세요.</p><p>재생 중에는 타임라인의 물음표에서 예측 퀴즈가 나와요. 직접 끌면 원하는 단계로 바로 이동해요.</p>'+[['코드 실행','⌘ / Ctrl + Enter'],['재생 또는 일시 정지','Space'],['이전 또는 다음 단계','←  →'],['첫 단계 또는 끝 단계','Home / End']].map(([s,k])=>'<div class="shortcut">'+s+'<kbd>'+k+'</kbd></div>').join('')+'<p>학습용 Python 문법을 지원해요. 파일, 네트워크, 대화형 입력은 사용할 수 없어요.</p>')
}
function share(){
  pause()
  const url=location.href.split(/[?#]/)[0]+'#code='+encodeURIComponent(src.value)
  dialog('코드 공유','<p>링크에 코드 전체가 담겨요. 비밀번호나 개인 정보가 들어 있지 않은지 확인해 주세요.</p><input readonly id="url" aria-label="공유 링크">'+(location.protocol==='file:'?'<p>로컬 파일 링크는 같은 경로에서 열려요. 다른 기기에서는 PyTrace를 열고 아래 링크를 붙여 넣어 주세요.</p><button class="btn" id="import">링크로 코드 열기</button>':''),'<button class="btn primary" id="copyUrl">'+icon('link')+'링크 복사</button>')
  $('url').value=url;$('url').onclick=()=>$('url').select()
  $('copyUrl').onclick=async()=>{if(await copy(url)){modal.close();toast('공유 링크를 복사했어요.')}else $('url').select()}
  if($('import'))$('import').onclick=()=>{
    dialog('링크로 코드 열기','<p>PyTrace에서 복사한 링크를 붙여 넣어 주세요.</p><input id="importText" aria-label="공유 링크 입력" placeholder="#code=…">','<button class="btn primary" id="loadLink">열기</button>')
    $('loadLink').onclick=()=>{
      const s=$('importText').value.split('#code=')[1]
      try{
        if(s===undefined)throw Error()
        const code=decodeURIComponent(s)
        modal.close();replace( -1,code)
      }catch{$('importText').value='';$('importText').placeholder='올바른 PyTrace 링크를 넣어 주세요.'}
    }
  }
}
function menu(open){
  $('lessons').setAttribute('aria-expanded',String(open));$('lessonList').hidden=!open
  if(!open)return
  $('lessonList').innerHTML='<h3>예제 모음<span>12개</span></h3>'+LESSONS.map((s,i)=>'<button data-example="'+i+'" class="'+(i===lesson?'chosen':'')+'"><em>'+String(i+1).padStart(2,'0')+'</em><span>'+s.title+'<small>'+s.topic+'</small></span>'+(i===lesson?icon('check'):'')+'</button>').join('')+'<button data-example="-1" class="new">'+icon('plus')+'새 코드 작성</button>'
}
function replace(i,code){
  pause()
  if(src.value===original){load(i,code);return}
  dialog('편집 중인 코드를 바꿀까요?','<p>지금 쓴 코드를 보관하려면 먼저 복사해 주세요.</p>','<button class="btn" id="cancel">취소</button><button class="btn primary" id="proceed">바꾸기</button>')
  $('cancel').onclick=()=>modal.close()
  $('proceed').onclick=()=>{modal.close();load(i,code)}
}
function load(i,code,initial=0){
  $('toast').hidden=true
  lesson=i;original=code??LESSONS[i]?.code??''
  $('lessonName').textContent=LESSONS[i]?.title??(original?'공유 코드':'내 코드')
  src.value=original;src.scrollLeft=src.scrollTop=0;paint()
  $('viewport').scrollLeft=$('viewport').scrollTop=0
  execute(initial)
  if(!original)src.focus()
}
function paint(){
  const code=src.value,lines=code.split('\n')
  const re=/(#[^\n]*|("""|''')[\s\S]*?\2|[rf]?(?:"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(?:def|class|return|if|else|elif|for|in|while|try|except|finally|raise|and|or|not|as|from|import|with|yield|assert|continue|pass|break|is|lambda|del|global|nonlocal|True|False|None)\b|\b\w+(?=\s*\()|\b\d[\d._]*|[+\-*/%=<>!]+)/g
  let html='',pos=0
  for(let m of code.matchAll(re)){
    let x=m[0],tag=x.startsWith('#')?'comment':/['"]/.test(x)?'str':/^\d/.test(x)?'num':/^\W/.test(x)?'op':/^\s*\(/.test(code.slice(m.index+x.length))&&!/^(if|while|return|for|in|not)$/.test(x)?'fn':'key'
    html+=esc(code.slice(pos,m.index))+'<span class="'+tag+'">'+esc(x)+'</span>';pos=m.index+x.length
  }
  $('paint').innerHTML=html+esc(code.slice(pos))+'\n'
  $('gutter').innerHTML=lines.map((_,i)=>'<div>'+(i+1)+'</div>').join('')
  previousGutter=null
  syncEditor(false)
}
function syncEditor(center){
  const line=dirty?0:recording?.steps[at]?.line||0
  let g=$('gutter').children[line-1]
  if(previousGutter!==g){
    previousGutter?.classList.remove('now');g?.classList.add('now');previousGutter=g
  }
  $('lineGlow').hidden=!g
  if(g){
    const y=g.offsetTop,h=g.offsetHeight
    if(center&&(y<src.scrollTop||y+h>src.scrollTop+src.clientHeight))src.scrollTop=y-src.clientHeight*.4
    $('lineGlow').style.transform='translateY('+(y-src.scrollTop)+'px)'
  }
  $('gutter').style.transform='translateY('+(-src.scrollTop)+'px)'
  $('paint').scrollTop=src.scrollTop;$('paint').scrollLeft=src.scrollLeft
}
src.addEventListener('scroll',()=>syncEditor(false))
src.addEventListener('input',()=>{
  pause();dirty=true;$('edited').hidden=false;$('play').disabled=false;$('next').disabled=false;$('end').disabled=false
  paint();$('editor').classList.remove('failed')
  $('hint').innerHTML=icon('lamp')+'코드 실행을 누르면 새 코드로 다시 시작해요.'
})
src.addEventListener('keydown',ev=>{
  if(ev.key!=='Tab'&&ev.key!=='Enter'||ev.metaKey||ev.ctrlKey||ev.altKey)return
  ev.preventDefault()
  let a=src.selectionStart,b=src.selectionEnd,pre=src.value.slice(0,a).split('\n').at(-1)
  let text=ev.key==='Tab'?'    ':'\n'+pre.match(/^\s*/)[0]+(pre.trimEnd().endsWith(':')?'    ':'')
  if(ev.key==='Tab'&&(a!==b||ev.shiftKey)){
    a-=pre.length
    text=src.value.slice(a,b).replace(/^/gm,'    ')
    if(ev.shiftKey)text=src.value.slice(a,b).replace(/^( {1,4}|\t)/gm,'')
    src.setRangeText(text,a,b,'select')
  }else if(!document.execCommand('insertText',false,text))src.setRangeText(text,a,b,'end')
  src.dispatchEvent(new Event('input'))
})
const state=o=>stateAt(o,at)
const num=v=>typeof v==='bigint'||typeof v==='number'
const objId=o=>'#'+o.id
const port=(o,side='')=>'<i class="port '+side+'" data-to="'+o.id+'"></i>'
function value(v){
  if(isObj(v))return '<span class="ref">'+objId(v)+'</span>'+port(v)
  if(v?.t==='function')return '<span class="value fn" title="함수">ƒ</span>'
  const s=v?.t==='class'?'class':show(v,true)
  return '<span class="value" title="'+esc(clip(s,200))+'">'+esc(clip(s,32))+'</span>'
}
function frameHTML(f,idx,current){
  let global=f.kind==='global'
  return '<div class="frame '+(current&&!global?'current':'')+'"><div class="frame-head">'+(global?icon('globe')+'전역 공간':'<i>ƒ</i><code>'+esc(f.name)+'</code>')+(current&&!global?'<span class="dot" title="실행 중"></span>':'')+'</div><div class="vars">'+(f.vars.map((b,i)=>{
    const changed=lastChange(b,at),tip=b.name+' · 마지막 변경 '+changed+'단계로 이동'
    return '<button class="var '+(changed===at&&!isObj(b.value)?'hot':'')+'" data-var="'+idx+','+i+'" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><span class="name">'+esc(b.name)+(b.captured?'<small class="capture">클로저</small>':'')+'</span>'+value(b.value)+'</button>'
  }).join('')||'<div class="empty-text">아직 변수가 없어요.</div>')+'</div></div>'
}
const modeText={bars:'막대그래프',cells:'인덱스 보기',grid:'격자 보기',table:'속성 보기',tree:'노드 연결 보기'}
function objHead(o,title,size,m,options=[]){
  const controls=options.length>1?'<div class="view">'+options.map(mode=>'<button title="'+modeText[mode]+'" aria-label="'+modeText[mode]+'" aria-pressed="'+(m===mode)+'" data-mode="'+o.id+','+mode+'" class="'+(m===mode?'on':'')+'">'+icon(mode)+'</button>').join('')+'</div>':''
  return '<div class="obj-head"><strong>'+esc(title)+'</strong><span class="object-id">'+objId(o)+'</span>'+(size!=null?'<small>'+size+'개</small>':'')+'<div class="spacer"></div>'+controls+'</div>'
}
function shape(o){
  const s=state(o)
  if(!s)return 'table'
  if(o.t==='list'||o.t==='tuple'){
    if(s.length>0&&s.items.every(([,v])=>num(v)&&Number.isFinite(Number(v))&&String(v).length<=6))return 'bars'
    if(s.length&&s.items.every(([,v])=>v?.t==='list'&&state(v)?.items.every(([,x])=>!isObj(x))))return 'grid'
    return s.items.some(([,v])=>isObj(v))?'table':'cells'
  }
  if(o.t==='instance'&&s.items.some(([k,v])=>v?.t==='instance'&&v.cls===o.cls||['left','right','next','prev'].includes(k)))return 'tree'
  if(o.t==='set')return 'cells'
  return 'table'
}
function viewOf(o){
  let auto=shape(o),options=auto==='bars'||auto==='grid'?[auto,'cells']:auto==='tree'?['tree','table']:auto==='cells'?['cells','table']:['table']
  return {mode:options.includes(modes.get(o.id))?modes.get(o.id):auto,options}
}
function highlight(s,k){return s.at===at&&s.changed.includes(k)?'hot':''}
function chart(s){
  const limit=$('viewport').clientWidth<530?8:12
  const items=s.length>limit?[...s.items.slice(0,limit-4),...s.items.slice(-4)]:s.items
  const values=items.map(([,v])=>Number(v))
  const max=Math.max(...values,0),min=Math.min(...values,0),range=max-min||1,negative=min<0
  const base=negative?-min/range*68+15:0
  return '<div class="chart"><div class="bars">'+items.map(([k,v])=>{
    const h=Math.abs(Number(v))/range*(negative?68:88),pos=v<0?base-h:base
    return '<div class="bar-slot"><div class="bar '+highlight(s,k)+'" style="height:'+h+'%;bottom:'+pos+'%;'+(v<0?'border-radius:0 0 5px 5px;':'')+'"><span style="'+(v<0?'bottom:auto;top:100%':'')+'">'+esc(show(v))+'</span></div><i>'+k+'</i></div>'
  }).join('')+(negative?'<div style="position:absolute;bottom:'+base+'%;width:100%;border-bottom:1px solid #969cad"></div>':'')+'</div></div>'+overflow(s,limit)
}
function overflow(s,n){return s.length>n?'<div class="more">'+(s.length-n)+'개 생략</div>':''}
function cells(s,set){
  return '<div class="cells">'+s.items.map(([k,v])=>'<div class="cell '+highlight(s,k)+'">'+(isObj(v)?'<span data-to="'+v.id+'" class="cell-ref">'+objId(v)+'</span>':esc(clip(show(v,true))))+(set?'':'<i>'+esc(k)+'</i>')+'</div>').join('')+'</div>'+overflow(s,64)
}
function grid(s){
  let cols=Math.max(...s.items.map(([,v])=>state(v).items.length))
  return '<div class="grid" style="grid-template-columns:auto repeat('+Math.max(cols,1)+',minmax(31px,1fr))">'+s.items.map(([k,row])=>{
    let r=state(row)
    return '<span class="rowid" title="'+k+'번 행">'+objId(row)+'</span>'+r.items.map(([i,v])=>'<div class="cell '+(highlight(r,i)||highlight(s,k))+'">'+esc(clip(show(v,true),14))+'</div>').join('')+'<div></div>'.repeat(Math.max(0,cols-r.items.length))
  }).join('')+'</div>'+overflow(s,64)
}
function fields(o,s){
  return '<div class="vars">'+s.items.map(([k,v])=>'<div class="field '+highlight(s,k)+'"><span>'+esc(clip(o.t==='dict'?show(k,true):String(k)))+'</span>'+value(v)+'</div>').join('')+'</div>'+overflow(s,64)
}
function children(o){
  return state(o)?.items.filter(([,v])=>v?.t==='instance'&&v.cls===o.cls&&state(v))||[]
}
function graph(root,group){
  const tree=group.some(o=>state(o).items.some(([k])=>k==='left'||k==='right')||children(o).length>1)
  const positions=new Map(),edges=[],seen=new Set(),levels=[]
  function walk(o,d){
    if(seen.has(o)||d>8)return
    seen.add(o)
    ;(levels[d]??=[]).push(o)
    for(let [key,v] of children(o))if(group.includes(v)){
      edges.push([o,v,key]);walk(v,d+1)
    }
  }
  walk(root,0);for(let o of group)if(!seen.has(o))walk(o,0)
  let width=300,height=tree?levels.length*80+12:Math.ceil(group.length/4)*86+10
  levels.forEach((items,d)=>items.forEach((o,i)=>{
    let j=[...seen].indexOf(o)
    if(tree)positions.set(o,[(i+.5)*width/items.length,d*80+35])
    else positions.set(o,[37+(j%4)*75,37+Math.floor(j/4)*86])
  }))
  const marker='tip'+root.id
  let out='<svg class="tree" viewBox="0 0 '+width+' '+height+'"><defs><marker id="'+marker+'" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path fill="#8779e1" d="M0 0L6 3L0 6Z"/></marker></defs>'
  for(let [a,b,k] of edges){
    let [x,y]=positions.get(a),[x2,y2]=positions.get(b)
    let d=Math.hypot(x2-x,y2-y)||1,c=(x2-x)/d,s=(y2-y)/d
    let path=a===b?'M'+(x-13)+' '+(y-13)+'c-22 -25 48 -25 26 0':'M'+(x+c*19)+' '+(y+s*19)+' L'+(x2-c*22)+' '+(y2-s*22)
    out+='<path d="'+path+'" stroke="#8779e1" fill="none" stroke-width="1.6" marker-end="url(#'+marker+')"><title>'+esc(k)+'</title></path>'
  }
  for(let [o,[x,y]] of positions){
    const s=state(o),v=s.items.find(([k])=>['value','val','data','key'].includes(k))||s.items.find(([,v])=>v!==null&&!isObj(v))
    const hot=s.at===at
    out+='<g data-node="'+o.id+'"><circle cx="'+x+'" cy="'+y+'" r="19" fill="'+(hot?'#fff0d9':'#efecff')+'" stroke="'+(hot?'#ff9943':'#a396ef')+'"/><text text-anchor="middle" x="'+x+'" y="'+(y+4)+'">'+esc(clip(v?show(v[1]):objId(o),5))+'</text><text class="small" text-anchor="middle" x="'+x+'" y="'+(y+33)+'">'+objId(o)+'</text></g>'
  }
  return out+'</svg>'
}
function objectHTML(o,group){
  const s=state(o),{mode,options}=viewOf(o)
  let content='',title=type(o),size=['list','dict','tuple','set'].includes(o.t)?s.length:null
  if(!s.length)content='<div class="empty-text">비어 있어요.</div>'
  else if(mode==='bars')content=chart(s)
  else if(mode==='grid')content=grid(s)
  else if(mode==='cells')content=cells(s,o.t==='set')
  else if(mode==='tree')content=graph(o,group||[o])
  else content=fields(o,s)
  return '<div class="object" data-object="'+o.id+'">'+objHead(o,title,size,mode,options)+content+'</div>'
}
let positions=new Map(),lastStack='',lastHeap=''
function layoutObjects(){
  // Reuse each object's vertical slot while it remains visible.
  const nodes=Array.from($('heap').querySelectorAll('.object'))
  let y=$('heap').querySelector('.coltitle').offsetHeight+14
  let next=new Map()
  for(let node of nodes){
    let id=node.dataset.object,h=node.offsetHeight
    let top=positions.get(id)
    if(top==null||top<y||top-y>240)top=y
    if(top>y)node.style.marginTop=(top-y+16)+'px'
    next.set(id,top);y=top+h+16
  }
  positions=next
}
function memory(step){
  const frames=step.frames,objects=new Map(),direct=new Set()
  function collect(o){
    if(!isObj(o)||objects.has(o.id)||objects.size>=90||!state(o))return
    objects.set(o.id,o)
    if(viewOf(o).mode!=='grid')for(let [,v] of state(o).items)collect(v)
  }
  for(let f of frames)for(let b of f.vars){if(isObj(b.value))direct.add(b.value);collect(b.value)}
  let all=[...objects.values()].sort((a,b)=>Number(direct.has(b))-Number(direct.has(a))||a.id-b.id),members=new Map(),groups=new Map()
  const linked=new Set()
  for(const o of all)if(o.t==='instance')for(const [,v] of children(o))linked.add(v)
  // Start at the root even when children were allocated first.
  const rootOrder=all.slice().sort((a,b)=>Number(linked.has(a))-Number(linked.has(b)))
  for(let o of rootOrder){
    if(viewOf(o).mode!=='tree')continue
    if(members.has(o))continue
    let group=[]
    function add(item){
      if(members.has(item)||!objects.has(item.id)||modes.get(item.id)==='table'||group.length===24)return
      group.push(item);members.set(item,o)
      for(let [,v] of children(item))add(v)
    }
    add(o);groups.set(o,group)
  }
  let stack=frames.map((f,i)=>[f,i]).reverse()
  if(stack.length>26)stack=stack.slice(0,25).concat([[frames[0],0]])
  const frameContent='<div class="coltitle">'+icon('stack')+'호출 스택</div>'+stack.map(([f,i])=>frameHTML(f,i,i===frames.length-1)).join('')
  const heapContent='<div class="coltitle">'+icon('heap')+'힙 메모리</div>'+(all.length?all.filter(o=>!members.has(o)||members.get(o)===o).map(o=>objectHTML(o,groups.get(o))).join(''):'<div class="empty-heap">리스트나 객체를 만들면<br>여기에 표시돼요.</div>')
  if(lastStack!==frameContent){$('stack').innerHTML=frameContent;lastStack=frameContent}
  if(lastHeap!==heapContent){
    $('heap').classList.toggle('compact',all.length>=3)
    $('heap').innerHTML=heapContent;lastHeap=heapContent
    layoutObjects()
  }
  wires()
}
function wires(){
  const canvas=$('diagram'),svg=$('wires'),ports=canvas.querySelectorAll('[data-to]')
  if(!ports.length){svg.innerHTML='';return}
  const box=canvas.getBoundingClientRect(),scale=box.width/canvas.offsetWidth||1
  const nodes=new Map()
  canvas.querySelectorAll('[data-object]').forEach(el=>nodes.set(el.dataset.object,el))
  let out='',counts={}
  for(let p of ports){
    if(!nodes.has(p.dataset.to)){
      const group=canvas.querySelector('[data-node="'+p.dataset.to+'"]')?.closest('.object')
      if(group)nodes.set(p.dataset.to,group)
    }
    let target=nodes.get(p.dataset.to)
    if(!target)continue
    const r=p.getBoundingClientRect(),t=target.getBoundingClientRect(),local=p.closest('.object')
    let x=(r.left+r.width/2-box.left)/scale,y=(r.top+r.height/2-box.top)/scale
    const index=counts[target.dataset.object]=(counts[target.dataset.object]||0)+1
    let x2=((local?t.right:t.left)-box.left)/scale+(local?2:-2)
    let y2=(t.top-box.top)/scale+Math.min(t.height/scale-14,local?24+index*10:Math.max(23,Math.min(t.height/scale-25, (index===1?.33:.72)*t.height/scale+(index>2?(index-2)*11:0))))
    let color='#8070e7',d,sign=local?-1:1
    if(local){
      if(p.classList.contains('cell-ref'))x=(local.getBoundingClientRect().right-box.left)/scale+1
      let reach=x2+Math.min(28,14+index*3)
      d='M'+x+' '+y+' C'+(reach+8)+' '+y+' '+(reach+8)+' '+y2+' '+(x2+5)+' '+y2
    }else{
      const bend=Math.max(12,(x2-x)*.58)
      d='M'+x+' '+y+' C'+(x+bend)+' '+y+' '+(x2-bend)+' '+y2+' '+(x2-5)+' '+y2
    }
    out+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="1.9" stroke-linecap="round"/><path d="M'+x2+' '+y2+'l'+(-8*sign)+' -4.5v9Z" fill="'+color+'"/>'
  }
  svg.innerHTML=out
}
function setZoom(v){
  zoom=Math.max(.55,Math.min(1.75,Math.round(v*100)/100))
  $('diagram').style.zoom=zoom;$('zoom').textContent=Math.round(zoom*100)+'%'
  $('smaller').disabled=zoom<=.55;$('bigger').disabled=zoom>=1.75
  positions.clear();wires()
}
function inline(s){return '<em>'+esc(clip(String(s),48))+'</em>'}
function describe(step){
  const {kind,more,frames}=step
  const vars=frames.at(-1).vars
  let b=vars.find(x=>x.at===at),v=b?.value
  if(kind==='error')return recording.error.message
  if(kind==='start')return '재생하거나 다음 단계를 눌러 첫 줄부터 실행해 보세요.'
  if(kind==='def'||kind==='class')return inline(more)+(kind==='def'?' 함수를 정의했어요.':' 클래스를 정의했어요.')
  if(kind==='call')return inline(more+'()')+' 호출로 스택에 새 프레임이 생겼어요.'
  if(kind==='return'||kind==='yield')return inline(isObj(more)?objId(more):show(more,true))+(kind==='yield'?' 값을 건네고 제너레이터를 잠시 멈춰요.':' 값을 호출한 곳에 돌려줘요.')
  if(kind==='caught')return inline(more)+' 예외를 만나 except 블록으로 이동해요.'
  if(kind==='if')return more?'조건이 참이라서 안쪽 코드를 실행해요.':'조건이 거짓이라서 이 블록을 건너뛰어요.'
  if(kind==='loopEnd')return '반복을 마쳤어요. 다음 줄로 이동해요.'
  if(kind==='for')return b?inline(b.name+' = '+(isObj(v)?objId(v):show(v,true)))+' 값으로 다음 반복을 시작해요.':'다음 값을 꺼내 반복을 시작해요.'
  if(kind==='while')return '조건이 참이라서 반복을 이어 가요.'
  if(kind==='print')return 'print()에 전달한 값을 출력했어요.'
  if(kind==='break')return '현재 반복문을 빠져나가요.'
  if(kind==='continue')return '남은 코드를 건너뛰고 다음 반복을 시작해요.'
  for(let x of vars){
    const s=state(x.value)
    if(s?.at===at&&s.prev>=0){
      const a=s.changed
      if(kind==='unpack'&&a.length===2)return inline(x.name+'['+a[0]+']')+'와 '+inline(x.name+'['+a[1]+']')+'의 값을 서로 바꿨어요.'
      if(a.length===1)return inline(x.name+(x.value.t==='instance'?'.'+a[0]:'['+a[0]+']'))+' 값이 바뀌었어요.'
      return inline(x.name)+'의 내용이 바뀌었어요.'
    }
  }
  if(kind==='unpack')return '오른쪽 값을 먼저 계산한 뒤 순서대로 대입했어요.'
  if(b)return inline(b.name)+(isObj(v)?' 이름이 '+inline(objId(v))+' 객체를 가리켜요.':'에 '+inline(show(v,true))+' 값을 넣었어요.')
  if(kind==='del')return '선택한 항목을 삭제했어요.'
  return '이 줄의 실행을 마쳤어요.'
}
function render(){
  const step=recording.steps[at],max=recording.steps.length-1
  syncEditor(true)
  $('editor').classList.toggle('failed',step.kind==='error')
  memory(step)
  const out=(step.end>30000?'…\n':'')+recording.output.slice(Math.max(0,step.end-30000),step.end)
  const failed=step.kind==='error',error=recording.error
  $('workspace').classList.toggle('has-error',failed)
  $('output').textContent=out||(failed?'':'아직 출력이 없어요.')
  $('output').classList.toggle('empty',!out)
  $('errors').innerHTML=failed?'<strong>'+esc(error.kind)+' · '+error.line+'행</strong>'+esc(error.message)+(error.detail&&error.detail!==error.message?'<div class="detail">'+esc(error.detail)+'</div>':''):''
  $('console').scrollTop=failed?$('output').offsetHeight:$('console').scrollHeight
  $('hint').classList.toggle('error',failed)
  $('hint').innerHTML=icon(failed?'alert':'lamp')+(step.line?'<b>'+step.line+'행</b>':'')+'<span>'+describe(step)+'</span>'
  $('start').disabled=$('prev').disabled=at===0
  $('next').disabled=$('end').disabled=at===max
  $('play').disabled=!max&&!dirty
  $('step').value=at;$('step').style.width=(String(at).length+.3)+'ch'
  timeline.value=at
  $('rail').style.setProperty('--pos',(max?at/max*100:0)+'%')
}
function seek(v,fast=false){
  at=Math.max(0,Math.min(recording.steps.length-1,Math.round(v)||0))
  if(raf)cancelAnimationFrame(raf)
  if(fast)raf=requestAnimationFrame(()=>{raf=null;render()})
  else {raf=null;render()}
}
function pause(cancel=true){
  if(cancel)demo=false
  clearTimeout(timer);timer=null
  $('play').innerHTML=icon('play')
  $('play').setAttribute('aria-label','재생');$('play').title='재생 (Space)'
}
function execute(initial=0){
  pause(false);positions.clear();modes.clear()
  dirty=false;$('edited').hidden=true
  $('lessonName').textContent=src.value===original?(LESSONS[lesson]?.title??(original?'공유 코드':'내 코드')):'내 코드'
  recording=run(src.value)
  const max=recording.steps.length-1
  $('total').textContent=max;timeline.max=max
  const l=LESSONS[lesson]
  quiz=l&&src.value===l.code?recording.steps.findIndex(s=>s.line===l.quiz&&s.kind==='print')-1:-1
  answered=false
  $('quizMark').hidden=quiz<0
  if(quiz>=0)$('quizMark').style.left='calc('+(quiz/max*100)+'% + '+(8-16*quiz/max)+'px)'
  seek(recording.error?max:initial)
}
function ask(resume=false){
  const l=LESSONS[lesson]
  if(!l||quiz<0)return
  pause(false)
  dialog('다음에 뭐가 출력될까요?','<p>'+esc(l.title)+' · '+l.quiz+'행에서 print()를 실행하기 직전이에요.</p>'+l.options.map((text,i)=>'<button class="answer" data-choice="'+i+'"><span>'+String.fromCharCode(65+i)+'</span>'+esc(text)+'</button>').join('')+'<p id="feedback" hidden></p>','<button class="btn" id="skip">건너뛰기</button>')
  const done=()=>{
    answered=true;modal.close();seek(quiz+1)
    clearTimeout(timer);timer=null
    if(resume){
      if(at<recording.steps.length-1)play()
      else finishPlayback()
    }
  }
  $('skip').onclick=done
  modal.querySelectorAll('.answer').forEach(btn=>btn.onclick=()=>{
    const right=+btn.dataset.choice===l.answer
    modal.querySelectorAll('.answer').forEach((el,i)=>{el.disabled=true;if(i===l.answer)el.classList.add('correct')})
    if(!right)btn.classList.add('wrong')
    answered=true
    $('feedback').hidden=false
    $('feedback').textContent=(right?'정답이에요! ':'정답은 '+String.fromCharCode(65+l.answer)+'예요. ')+l.why
    $('skip').textContent='계속하기';$('skip').classList.add('primary');$('skip').focus()
  })
}
function finishPlayback(){
  pause(false)
  if(demo&&lesson<2)timer=setTimeout(()=>{load(lesson+1);play()},1150)
  else demo=false
}
function play(){
  if(dirty){execute();if(recording.error)return}
  if(at===recording.steps.length-1){seek(0);answered=false}
  if(recording.steps.length<2)return
  $('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','일시 정지');$('play').title='일시 정지 (Space)'
  function tick(){
    if(at===quiz&&!answered){
      ask(true)
      if(demo)timer=setTimeout(()=>{if(modal.open&&$('skip'))$('skip').click()},1650)
      return
    }
    if(at<recording.steps.length-1)seek(at+1)
    if(at===recording.steps.length-1){
      finishPlayback()
      return
    }
    timer=setTimeout(tick,(demo?245:650)/Number($('speed').value))
  }
  timer=setTimeout(tick,120)
}
function navigate(n,check=false,fast=false){
  pause()
  if(dirty){execute();if(recording.error)return;if(check)n=1}
  if(check&&at===quiz&&!answered){ask(false);return}
  seek(n,fast)
}
$('run').onclick=()=>{
  pause();execute()
  if(!recording.error&&recording.steps.length>1)play()
  else if(recording.steps.length===1)toast('실행할 코드를 입력해 주세요.')
}
$('play').onclick=()=>timer?pause():play()
$('start').onclick=()=>{answered=false;navigate(0)}
$('end').onclick=()=>navigate(Infinity)
$('prev').onclick=()=>navigate(at-1)
$('next').onclick=()=>navigate(at+1,true)
$('step').onchange=()=>navigate(Number($('step').value))
$('step').onkeydown=e=>{if(e.key==='Enter')$('step').blur()}
$('step').onfocus=()=>{$('step').select();pause()}
timeline.oninput=()=>navigate(+timeline.value,false,true)
timeline.onpointerdown=()=>pause()
$('quizMark').onclick=()=>{if(dirty)execute();if(quiz>=0){navigate(quiz);ask()}}
$('lessons').onclick=()=>{pause();menu($('lessonList').hidden)}
$('lessonList').onclick=e=>{
  const b=e.target.closest('[data-example]');if(!b)return
  menu(false);replace(+b.dataset.example)
}
$('reset').onclick=()=>{
  if(src.value!==original)replace(lesson,original)
  else {pause();load(lesson,original);toast('처음 단계로 돌아왔어요.')}
}
$('copyCode').onclick=async()=>toast(await copy(src.value)?'코드를 복사했어요.':'코드를 선택하고 복사해 주세요.')
$('copyOut').onclick=async()=>toast(await copy(recording.output.slice(0,recording.steps[at].end))?'출력을 복사했어요.':'복사 권한을 확인해 주세요.')
$('share').onclick=share;$('help').onclick=help
$('smaller').onclick=()=>setZoom(zoom-.1);$('bigger').onclick=()=>setZoom(zoom+.1);$('zoom').onclick=()=>setZoom(1)
$('expand').onclick=()=>{
  const large=$('memory').classList.toggle('enlarged')
  $('expand').innerHTML=icon(large?'shrink':'expand')
  $('expand').title=large?'원래 크기로':'크게 보기'
  $('expand').setAttribute('aria-label',$('expand').title)
  wires()
}
$('stack').onclick=e=>{
  let el=e.target.closest('[data-var]');if(!el)return
  let [i,j]=el.dataset.var.split(','),b=recording.steps[at].frames[i].vars[j],change=lastChange(b,at)
  if(dirty){toast('수정한 코드를 먼저 실행해 주세요.');return}
  navigate(change);toast(b.name+' · '+change+'단계에서 마지막으로 바뀌었어요.')
}
$('heap').onclick=e=>{
  let el=e.target.closest('[data-mode]');if(!el)return
  const [id,m]=el.dataset.mode.split(',')
  modes.set(+id,m);positions.clear();memory(recording.steps[at])
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.lesson-menu'))menu(false)})
document.addEventListener('keydown',e=>{
  if(modal.open)return
  if(e.key==='Escape'){
    menu(false);if($('memory').classList.contains('enlarged'))$('expand').click()
    return
  }
  if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();$('run').click();return}
  if(e.altKey||e.metaKey||e.ctrlKey||e.target.matches('textarea,input:not([type=range]),select'))return
  const cmd=({' ':'play',ArrowLeft:'prev',ArrowRight:'next',Home:'start',End:'end'})[e.key]
  if(cmd){e.preventDefault();$(cmd).click()}
})
window.addEventListener('resize',()=>{syncEditor(true);wires()})
new ResizeObserver(()=>wires()).observe($('diagram'))
window.addEventListener('hashchange',()=>{let code=localCode();if(code!=null)replace(-1,code)})
const shared=localCode()
if(demo){load(0);play()}
else if(shared!=null)load(-1,shared)
else load(2,null,14)
})()
