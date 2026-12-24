'use strict';
const $=s=>document.querySelector(s);
const symbols={
 print:'<path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6zM17 11.5h.3"/>',
 folder:'<path d="M2 6a2 2 0 0 1 2-2h6l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20"/>',
 down:'<path d="m6 9 6 6 6-6"/>',left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
 up:'<path d="m5 11 7-7 7 7M12 4v16"/>',
 list:'<path d="M8 6h12M8 12h12M8 18h12M3 6h.5M3 12h.5M3 18h.5"/>',
 reset:'<path d="M3 4v6h6M3.5 10a8.5 8.5 0 1 1 .9 6"/>',
 off:'<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m-6 0 6-6"/>',
 on:'<path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 5q7 7 0 14"/>',
 expand:'<path d="M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5"/>',
 shrink:'<path d="M9 4v5H3m12-5v5h6m0 6h-6v5M9 20v-5H3"/>',
 game:'<path d="M7 5h10c3.4 0 4.4 4.6 5.3 11 .5 4-2.7 4.5-4.5 2.2L15.5 15h-7l-2.3 3.2C4.4 20.5 1.2 20 1.7 16 2.6 9.6 3.6 5 7 5Z"/><path d="M5.5 10.5h4m-2 2v-4m8 3h.1m2-2h.1"/>',
 keyboard:'<rect x="1" y="5" width="22" height="14" rx="2"/><path d="M5 9h.01M9 9h.01M13 9h.01M17 9h.01M5 12h.01M9 12h.01M13 12h.01M17 12h.01M8 15.5h8" stroke-width="1.5"/>',
 play:'<path d="M5 3.5a1 1 0 0 1 1.5-.8l14 8.5a1 1 0 0 1 0 1.6l-14 8.5a1 1 0 0 1-1.5-.8z" fill="currentColor"/>',
 close:'<path d="M6 6l12 12m0-12L6 18"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5"/>',
 save:'<path d="M4 3h13l4 4v14H3V3zm3 0v7h9V3M7 21v-7h10v7"/>'
};
const icon=k=>'<i aria-hidden="true" data-icon="'+k+'"><svg viewBox="0 0 24 24">'+symbols[k]+'</svg></i>';
for(const el of document.querySelectorAll('i[data-icon]')) el.outerHTML=icon(el.dataset.icon);
const pixels={
 fox:[
  '.##............##.',
  '.#o##........##o#.',
  '.#woo########oow#.',
  '.#wwroooooooorww#.',
  '.#roooooooooooor#.',
  '.#oooooyyyyooooo#.',
  '#roooooooooooooor#',
  '#oooo#oooooo#oooo#',
  '#wwoo#oooooo#ooww#',
  '.#wwwoowwwwoowww#.',
  '..#wwww####wwww#..',
  '...##www##www##...',
  '.....########.....'
 ],
 flag:['..##..........','.#yy######....','.#yy#rrrrr###.','..##rwwrrrrrr#','..##rwrrrrrrr#','..##rrrrrrrrr#','..##rrrrrrddd#','..##rdd###ddd#','..#####...###.','..##..........','..##..........','..##..........','..##..........','.####.........'],
 bulb:['....####....','..##yyyy##..','.#yyyyyyyy#.','.#ywwyyyyy#.','#yywyyyyyyy#','#yyyyyyyyyy#','#yyyyyyyyyy#','.#yyyoyyyy#.','..#yyoyyy#..','...#yoyy#...','...######...','...#wwww#...','...######...','....####....'],
 book:['..#####.#####..','. #bbbb###bbbb#.'.replace(' ',''),'##bwwwbbbwwwb##','#w#wwww#wwww#w#','#w#wwww#wwww#w#','#w#wwww#wwww#w#','#w#wwww#wwww#w#','#b#wwww#wwww#b#','#b#bbbw#wbbb#b#','#bb####g####bb#','###bbb###bbb###','...###...###...'],
 sprout:['.......####.','##....#ggg#.', '#gg##.#gg#..','#gggg##g#...', '.##gg#g#....','...###. #....'.replace(' ',''),'.....#......','.....#......']
};
const paintPixel=el=>{
  const p=pixels[el.dataset.pixel], colors={'#':'#222632',o:'#ff8e27',y:'#ffdc47',r:'#ff5540',w:'#fff9e7',d:'#c6352a',g:'#62c174',b:'#67adfb'};
  el.width=Math.max(...p.map(r=>r.length));el.height=p.length;
  const c=el.getContext('2d');
  p.forEach((row,y)=>[...row].forEach((key,x)=>{if(colors[key]){c.fillStyle=colors[key];c.fillRect(x,y,1,1);}}));
};
document.querySelectorAll('[data-pixel]').forEach(paintPixel);
const mode=new URLSearchParams(location.search);
const demo=mode.get('demo')==='1',verify=mode.get('verify')==='1';
const game=mountGame($('#game'));
const storageKey='codesup-progress-v1';
const fresh=()=>({format:'codesup-1',current:1,lessons:{}});
const editor=$('#code'), dialog=$('#dialog'), content=$('#content');
let profile=fresh(), n=1, generation=0, editError=0, saved=true;
function validate(data) {
  if(data?.format!=='codesup-1'||!Number.isInteger(data.current)||data.current<1||data.current>12||!data.lessons) throw Error();
  const clean=fresh();clean.current=data.current;
  for(const [key,row] of Object.entries(data.lessons)) {
    if(!/^([1-9]|1[0-2])$/.test(key)||!row) throw Error();
    for(const s of [row.code,row.start,row.passed??'']) if(typeof s!=='string'||s.length>16000) throw Error();
    clean.lessons[key]={code:row.code,start:row.start,passed:row.passed??null,hint:Math.min(Math.max(0,row.hint|0),4)};
  }
  return clean;
}
if(!demo&&!verify) {
  try {
    const raw=localStorage.getItem(storageKey);
    if(raw) profile=validate(JSON.parse(raw));
  } catch {saved=false;}
}
function persist() {
  if(!demo&&!verify) {
    try {localStorage.setItem(storageKey,JSON.stringify(profile));saved=true;} catch {saved=false;}
  }
  const text=demo||verify?'임시 세션':saved?'이 기기에 저장됨':'저장 실패 · 내 파일에서 내보내기';
  $('#storage-warning').hidden=saved;
  if($('#saved').title!==text) {
    $('#saved').title=text; $('#saved').classList.toggle('unsaved',!saved);
    $('#saved').innerHTML=icon(saved?'check':'save')+'<span>'+text+'</span>';
  }
}
function escapeText(s){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');}
function rich(s){return escapeText(s).replace(/`([^`]+)`|\*([^*]+)\*/g,(_,a,b)=>a?'<code>'+a+'</code>':'<mark>'+b+'</mark>');}
function modal(title,html) {
  $('#dialog-title').textContent=title;
  content.innerHTML=html;
  content.scrollTop=0;
  if(!dialog.open) dialog.showModal();
  $('#close').focus();
}
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
};
function confirmChoice(title,message,label,fn) {
  modal(title,'<p class="prose">'+message+'</p><div class="modal-end"><button class="outline" id="cancel">취소</button><button id="confirm" class="primary">'+label+'</button></div>');
  $('#cancel').onclick=()=>dialog.close();
  $('#confirm').onclick=()=>{dialog.close();fn();};
}
function highlight() {
  const code=editor.value;
  const re=/\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b(?:function|return|if|else|for|let|const|while|true|false|var|break|continue)\b|\b\d+\b|[a-zA-Z_$][\w$]*(?=\s*\()/g;
  let loc=0,out='';
  for (const m of code.matchAll(re)) {
    const v=m[0];
    const color=v.startsWith('//')?'comment':/["']/.test(v[0])?'str':/^\d/.test(v)?'num':/^(function|return|if|else|for|let|const|while|true|false|var|break|continue)$/.test(v)?'kw':'fun';
    out+=escapeText(code.slice(loc,m.index))+'<span class="'+color+'">'+escapeText(v)+'</span>';loc=m.index+v.length;
  }
  $('#highlight').innerHTML=out+escapeText(code.slice(loc))+'\n';
  const lines=code.split('\n');
  // Mirror soft-wrapped lines in the mobile gutter. A continuation gets no new number.
  $('#nums').innerHTML=lines.map((line,i)=>'<span data-line="'+(i+1)+'" class="'+(editError===i+1?'error-line':'')+'">'+
    (editor.wrap==='soft'?escapeText(line||' '):' ')+'</span>').join('');
  $('.source').classList.toggle('long',lines.length>5);
  editor.onscroll();
}
editor.onscroll=()=>{
  $('#nums').scrollTop=$('#highlight').scrollTop=editor.scrollTop;
  $('#highlight').scrollLeft=editor.scrollLeft;
};
const narrow=matchMedia('(max-width: 840px)');
function adaptEditor(){
  editor.wrap=narrow.matches?'soft':'off';
  if(narrow.matches) $('.editor').before($('#game'));
  else $('.workspace').append($('#game'));
  highlight();
}
adaptEditor();
narrow.addEventListener('change',adaptEditor);
new ResizeObserver(()=>{
  $('#highlight').style.width=editor.clientWidth+'px';
  $('#nums').style.width=editor.clientWidth+$('.code-area').offsetLeft+'px';
}).observe(editor);
function feedback(kind,title,text,action='',click=null) {
  $('#feedback').className='feedback '+kind;
  $('#result').textContent=title;$('#message').textContent=text;
  const btn=$('#action');
  btn.hidden=!action;btn.textContent=action;btn.onclick=click;
  if(action==='다음 레슨')btn.insertAdjacentHTML('beforeend',icon('right'));
}
function ready() {
  feedback('','준비 완료!',stages[n-1].ready);
}
function updateValue(code) {
  editor.value=code;editor.scrollTop=editor.scrollLeft=0;editError=0;highlight();
}
function pad(i){return String(i).padStart(2,'0');}
function go(number,focus=true) {
  n=profile.current=number; generation++;
  const l=stages[n-1];
  const existing=profile.lessons[n];
  if(!existing || (existing.passed===null && existing.code===existing.start && profile.lessons[n-1]?.passed)){
    const start=starting(n,profile.lessons[n-1]?.passed);
    profile.lessons[n]={start,code:start,passed:null,hint:existing?.hint||0};
  }
  $('#title').textContent=l.title;$('#badge').textContent='레슨 '+pad(n);
  $('#number').textContent=n+' / 12';
  $('#task').innerHTML=rich(l.task);$('#intro').innerHTML=rich(l.intro);
  $('#topic').textContent=l.concept;
  $('#reading').innerHTML=l.note.split('\n').map(t=>'<p>'+rich(t)+'</p>').join('');
  $('#note').open=false;
  $('#prev').disabled=n===1;$('#next').disabled=n===12;
  $('#run').disabled=false;
  updateValue(profile.lessons[n].code);
  game.setup(n);ready();
  if(profile.lessons[n].passed===editor.value) feedback('good','이미 통과한 레슨이에요.','저장한 코드를 다시 실행해 보세요.',n===12?'게임 저장':'다음 레슨',n===12?saveGame:()=>go(n+1));
  persist();
  if(focus){$('#title').focus({preventScroll:true});window.scrollTo(0,0);}
}
$('#prev').onclick=()=>go(n-1);$('#next').onclick=()=>go(n+1);
$('#list').onclick=()=>{
  const count=Object.values(profile.lessons).filter(r=>r.passed!==null).length;
  modal('레슨 목록 · '+count+'개 통과',stages.map((s,i)=>'<button class="lesson-item" aria-current="'+(n===i+1)+'"><span>'+pad(i+1)+'</span>'+s.title+(profile.lessons[i+1]?.passed?icon('check')+'<span class="sr">통과</span>':'')+'</button>').join(''));
  document.querySelectorAll('.lesson-item').forEach((el,i)=>el.onclick=()=>{dialog.close();go(i+1);});
  $('.lesson-item[aria-current=true]').focus();
};
$('#reset').onclick=()=>confirmChoice('처음 코드로 돌아갈까요?','이번 레슨에서 고친 내용만 처음 상태로 되돌려요. 이전 레슨의 코드와 통과 기록은 그대로 남아요.','초기화',()=>{
  updateValue(profile.lessons[n].start);editor.oninput();game.setup(n);ready();editor.focus();
});
editor.oninput=()=>{
  generation++; editError=0; $('#run').disabled=false;
  profile.lessons[n].code=editor.value;
  highlight();persist();
  if($('#result').textContent!=='코드를 고쳤어요.') feedback('','코드를 고쳤어요.','실행하기를 눌러 바뀐 움직임을 확인해 보세요.');
};
editor.onkeydown=e=>{
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing) {e.preventDefault();run();}
};
if(/Mac|iPhone|iPad/.test(navigator.platform)) $('#mod').textContent='⌘';
for(const ch of ['(',')','{','}',';','=','"','<','+','-','/']) {
  const b=document.createElement('button');b.textContent=ch;
  b.onmousedown=e=>e.preventDefault();
  b.onclick=()=>{
    editor.focus({preventScroll:true});
    if(editor.value.length>=16000)return;
    editor.setRangeText(ch,editor.selectionStart,editor.selectionEnd,'end');editor.oninput();
  };
  $('.symbols').append(b);
}
function focusLine(line) {
  const lines=editor.value.split('\n');
  const start=lines.slice(0,line-1).reduce((a,b)=>a+b.length+1,0);
  editor.focus();editor.setSelectionRange(start,start+lines[line-1].length);
  editor.scrollTop=Math.max(0,(line-2)*parseFloat(getComputedStyle(editor).lineHeight));editor.onscroll();
}
async function run() {
  if($('#run').disabled)return;
  const task=++generation, code=editor.value;
  $('#run').disabled=true;
  feedback('','실행 중…','여우가 갈 길을 확인하고 있어요.');
  editError=0;highlight();
  const data=await evaluateCode(code,n);
  if(task!==generation)return;
  $('#run').disabled=false;
  if(!data.result) {
    const {line,msg}=explainError(data,code);
    game.setup(n);editError=line;highlight();
    feedback('bad',line+'번째 줄을 살펴보세요.',msg,'줄 보기',()=>focusLine(line));
  } else {
    const r=grade(n,data.result);
    game.setup(n,data.result,r.gap);
    if(r.pass) {
      profile.lessons[n].passed=code;persist();
      const message=n===12?'방향키로 세 숲을 완주하고 HTML 파일을 가져가세요.':n>=7?'게임 화면에서 방향키와 아래 버튼으로 직접 시험해 보세요.':[
        '첫 동전을 먹었어요. 이번에는 두 개를 노려 볼까요?',
        '동전 두 개를 먹었어요. 길에 바위가 생기면 어떻게 할까요?',
        '바위를 뛰어넘었어요. 바위가 다른 곳에 있어도 괜찮을까요?',
        '세 길을 모두 통과했어요. 친구에게도 길을 알려 줘요.',
        '어느 길에서나 안내가 돼요. 동전이 더 많아지면 어떨까요?',
        '한 칸씩 걸어 동전을 다 모았어요. 이제 직접 조작해 봐요.'
      ][n-1];
      feedback('good',n===12?'게임 완성!':'미션 성공!',message,n===12?'게임 저장':'다음 레슨',n===12?saveGame:()=>go(n+1));
      if(n>=7 && !demo) game.focus();
    } else {
      feedback('bad','한 번 더 해 볼까요?',r.text,'힌트 보기',()=>showHint());
    }
  }
  if(!demo && innerWidth<=840) {
    editor.blur();
    $('#game').scrollIntoView({block:'start'});
  }
}
$('#run').onclick=run;
function showHint(step=profile.lessons[n].hint||1){
  const row=profile.lessons[n];row.hint=Math.max(row.hint,step);persist();
  const l=stages[n-1];
  modal('힌트 '+step+' / 4','<h3>'+['생각해 보기','방향 잡기','코드 한 조각','전체 해설'][step-1]+'</h3>'+
    (step<4?'<p class="hint-text">'+rich(l.hints[step-1])+'</p>':'<pre tabindex="0">'+escapeText(example(n))+'</pre><p class="prose">'+rich(l.why)+'</p>')+
    '<div class="modal-end">'+(step>1?'<button class="outline" id="less">이전 힌트</button>':'')+'<button class="primary" id="more">'+(step===4?'코드로 돌아가기':step===3?'해설 보기':'다음 힌트')+'</button></div>');
  if(step>1)$('#less').onclick=()=>showHint(step-1);
  $('#more').onclick=()=>{if(step<4)showHint(step+1);else{dialog.close();editor.focus();}};
  if(step>1){$('#dialog-title').tabIndex=-1;$('#dialog-title').focus();}
}
$('#hint').onclick=()=>showHint();
function download(name,body,type) {
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function gameHTML(code) {
  const view=$('#game').cloneNode(true);
  view.classList.remove('large');
  view.querySelector('#feedback').remove();
  view.querySelector('h2').textContent='여우의 동전 숲';
  view.querySelector('.screen canvas').removeAttribute('aria-label');
  view.querySelector('.scene-readout').textContent='';
  for(const [selector,name] of [['.enlarge','화면 확대'],['.volume','소리 켜기']]) {
    const b=view.querySelector(selector);
    b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',name);b.title=name;
  }
  return `<!doctype html>
<html lang="ko">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'">
<title>여우의 동전 숲</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#fbf7e8;font:16px system-ui,sans-serif;color:#202433;word-break:keep-all}
.game{background:white;max-width:920px;margin:4vh auto 12px;border:2px solid;border-radius:14px;overflow:hidden;box-shadow:3px 4px}
.row,.pad,button{display:flex;align-items:center;gap:8px;justify-content:space-between}
button{font:inherit;background:white;color:inherit;border:2px solid;border-radius:8px;min-height:40px;font-weight:bold;justify-content:center;min-width:40px;cursor:pointer}
.game-top,.pad{padding:10px 12px;flex-wrap:wrap}i{width:20px;height:20px;display:block}svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
[hidden],[aria-pressed=true] i:first-child,[aria-pressed=false] i+i{display:none!important}
canvas{width:100%;height:auto;display:block;image-rendering:pixelated}.screen{position:relative;border-block:2px solid}
h2{margin:0;font-size:18px}.sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
.pad{justify-content:center}.map-info{margin-right:auto}.banner{position:absolute;top:30%;left:50%;transform:translateX(-50%);background:#fffde4;border:2px solid;padding:10px;border-radius:10px;font-weight:bold;text-align:center}
[data-key]{background:#aeefbc}[data-key=up]{background:#ffdd54}
p{padding:5px 15px;text-align:center}.large{max-width:min(100%,calc((100dvh - 145px)*1.68));margin:0 auto}
:focus-visible{outline:3px solid #2347d1;outline-offset:-3px}
</style>
<body>
${view.outerHTML}
<p data-behind>방향키 ← → 로 걸어요. ↑ 로 두 칸 뛰어요. 바위를 피해 세 숲의 동전을 모두 모아 보세요.</p>
<p role="alert" id="problem"></p>
<!-- 내 게임 코드 시작. 아래 textarea 안의 JavaScript를 고치고 파일을 다시 열어 보세요. -->
<textarea hidden id="source">
${code.replace(/&(?=[a-z0-9#])/gi,'&amp;').replace(/<\/textarea/gi,'&lt;/textarea')}
</textarea>
<!-- 내 게임 코드 끝 -->
<script>
${[schoolWorker,evaluateCode,board,advance,makeArt,mountGame].map(f=>f.toString()).join('\n')}
const root=document.querySelector('#game');
const game=mountGame(root);
game.setup(12);
evaluateCode(document.querySelector('#source').value,12).then(data=>{
  if(data.result) {
    game.setup(12,data.result);
    game.focus();
  } else {
    document.querySelector('#problem').textContent=(data.line?data.line+'번째 줄을 확인해 주세요. ':'')+'내 게임 코드를 다시 살펴보세요. '+data.error;
  }
});
<\/script></body></html>`;
}
function saveGame(){
  const code=profile.lessons[12]?.passed;
  if(!code)return;
  download('여우의-동전-숲.html',gameHTML(code),'text/html');
}
$('#files').onclick=()=>{
  const item=(id,sym,title,sub)=>'<button class="file-row" id="'+id+'">'+icon(sym)+'<span>'+title+'<small>'+sub+'</small></span></button>';
  modal('내 파일',item('export','download','진도와 코드 내보내기','모든 레슨을 JSON 파일 하나에 저장해요.')+
    item('import','upload','다른 기기의 작업 가져오기','코드숲에서 내보낸 JSON 파일을 열어요.')+
    item('export-game','game',profile.lessons[12]?.passed?'완성한 게임 저장':'마지막 레슨으로 이동',profile.lessons[12]?.passed?'마지막으로 통과한 코드로 HTML 파일을 만들어요.':'레슨 12를 통과하면 게임을 파일로 가져가요.')+
    '<p class="prose">진도는 이 브라우저에만 저장돼요. 공용 컴퓨터를 떠나기 전에 파일로 내보내세요.</p>');
  $('#export').onclick=()=>download('코드숲-내작업.json',JSON.stringify(profile,null,2),'application/json');
  $('#import').onclick=()=>$('#upload').click();
  $('#export-game').onclick=()=>{if(profile.lessons[12]?.passed) saveGame();else{dialog.close();go(12);}};
};
$('#upload').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
    if(file.size>3000000)throw Error();
    const data=validate(JSON.parse(await file.text()));
    confirmChoice('작업을 가져올까요?','저장된 '+Object.keys(data.lessons).length+'개 레슨을 불러와요. 지금 기기의 코드와 진도를 모두 덮어써요.','가져오기',()=>{
      profile=data;go(profile.current);
    });
  }catch{modal('파일을 읽지 못했어요.','<p>코드숲에서 내보낸 JSON 파일을 선택해 주세요. 지금 작업은 그대로예요.</p>');}
};
const sheet=`<article class="sheet">
<h1>코드숲 수업안 · 첫걸음부터 점프까지</h1>
<p>45분 | 프로그래밍이 처음인 중학생 이상 | 레슨 01~03</p>
<h3>오늘 확인할 두 가지</h3>
<p>괄호 안 숫자가 달라지면 어디에 멈출지 예측해요. 걷기와 점프를 순서대로 배치해 바위 너머 동전까지 모으고, 왜 그 순서로 썼는지 설명해요.</p>
<h3>수업 전 준비</h3>
<p>두 명당 기기 한 대에 코드숲 폴더 전체를 복사하고 index.html을 열어요. 인터넷과 계정은 필요 없어요. 칠판에 0~5칸을 그려 0에 여우, 3과 5에 동전을 표시해요. 기기가 부족하면 지우개를 여우로 써요.</p>
<table><thead><tr><th>시간</th><th>학생 활동과 교사의 질문</th></tr></thead><tbody>
<tr><td>0~5분</td><td>출발 칸을 0으로 짚어요. “세 칸을 걸으면 어디에 멈출까요?” 먼저 손가락으로 짚고 옆 사람과 비교해요.</td></tr>
<tr><td>5~13분</td><td>레슨 01에서 그대로 실행한 뒤 숫자만 바꿔요. “move와 1 중 어느 쪽이 거리를 정했나요?” 괄호 안에 건넨 값을 인자라고 불러요.</td></tr>
<tr><td>13~23분</td><td>레슨 02에서 한 명은 코드를 쓰고 한 명은 도착 칸을 기록해요. move(5) 한 번과 move(3), move(2) 두 번을 비교해요. “같은 곳에 도착해도 동전 수가 왜 다를까요?”</td></tr>
<tr><td>23~35분</td><td>역할을 바꾸고 4칸째에 바위를 그려요. 레슨 03에서 이전 코드를 실행해요. “어느 명령만 바꾸면 될까요?” 막힌 조는 첫 힌트만 읽고 다시 예측해요.</td></tr>
<tr><td>35~41분</td><td>각 조가 걷기와 점프 순서를 바꾼 뒤 결과를 설명해요. 동전이 사라진 칸과 착지한 칸을 연결해 이야기하도록 도와요.</td></tr>
<tr><td>41~45분</td><td>아래 문제를 혼자 풀어요. 공용 기기라면 ‘내 파일’에서 진도와 코드를 내보내고 파일이 있는지 확인해요.</td></tr>
</tbody></table>
<h3>마무리 문제와 관찰 기준</h3>
<p>“동전이 2칸과 4칸, 바위가 3칸에 있다면 어떻게 갈까요?” 두 명령과 이유를 적어요. 예시는 move(2); jump(2);예요. 첫 동전에서 멈추고, 바위를 밟지 않고 착지한다는 두 설명이 있으면 성공이에요.</p>
<h3>막힐 때와 먼저 끝났을 때</h3>
<p>시작 칸을 1로 센다면 움직일 때만 손가락으로 하나씩 세어 봐요. 먼저 끝난 조는 레슨 04에서 첫 동전 위치가 달라져도 같은 코드로 가는 방법을 찾아요.</p>
</article>`;
$('#print-copy').innerHTML=sheet.replaceAll('h3>','h2>');
$('#teach').onclick=()=>{
  modal('교사용 수업안','<button class="primary" id="print">'+icon('print')+'한 장 인쇄하기</button><div style="margin-top:20px">'+sheet.replaceAll('h3>','h4>').replaceAll('h1>','h3>')+'</div>');
  $('#print').onclick=()=>{dialog.close();window.print();};
};
async function verifyAll(){
  $('#lesson').hidden=true;$('#verify').hidden=false;
  const checks=[];
  window.__verify={done:false,checks};
  function record(name,measured,expected,pass=measured===expected) {
    checks.push({name,pass,measured,expected});
    const tr=document.createElement('tr');
    for(const str of [name,expected,measured,pass?'성공':'실패']) {
      const td=document.createElement('td');td.textContent=str;tr.append(td);
    }
    tr.lastChild.className=pass?'pass':'fail';
    $('#verify tbody').append(tr);
    $('#verify-status').textContent=checks.length+' / 37 검사 중';
  }
  for(let i=1;i<=12;i++) {
    for(const [kind,title] of [['answer','모범 답안'],['other','다른 풀이'],['wrong','흔한 오답']]) {
      let measured='실행 오류';
      try {
        const out=await evaluateCode(example(i,kind),i);
        if(out.result)measured=grade(i,out.result).pass?'통과':'미통과';
      }catch{}
      record('레슨 '+pad(i)+' · '+title,measured,kind==='wrong'?'미통과':'통과');
    }
  }
  const then=performance.now();
  const loopResult=await evaluateCode('while (true) {}',1);
  const elapsed=Math.ceil(performance.now()-then);
  record('무한 루프 종료',elapsed+'ms','2000ms 이내',loopResult.error==='timeout'&&elapsed<=2000);
  $('#verify-status').textContent=checks.length+'개 중 '+checks.filter(c=>c.pass).length+'개 성공';
  window.__verify={done:true,checks};
}
let paused=false;
function demoStatus(str){$('#demo-step').textContent=str;}
async function demoWait(ms) {
  for(let i=0;i<ms;i+=paused?0:100)await new Promise(resolve=>setTimeout(resolve,100));
}
async function playDemo(){
  document.body.classList.add('demo');
  $('.site-head').hidden=true;
  $('#demo-bar').hidden=false;
  $('#pause-demo').onclick=()=>{paused=!paused;$('#pause-demo').textContent=paused?'계속 보기':'일시 정지';};
  demoStatus('1 / 5 · 한 칸만 걸어 볼게요.');
  await demoWait(1500);
  await run();demoStatus('2 / 5 · 동전까지 두 칸이 모자라요.');
  if(narrow.matches) $('#game').scrollIntoView({block:'start'});
  await demoWait(2400);
  showHint(1);demoStatus('3 / 5 · 힌트에서 단서를 찾아요.');
  await demoWait(2700);
  dialog.close();updateValue(example(1));editor.oninput();demoStatus('4 / 5 · 세 칸으로 고쳐서 다시 실행해요.');
  await demoWait(800);
  await run();
  await demoWait(3000);
  go(12);updateValue(example(12));editor.oninput();await run();
  demoStatus('5 / 5 · 세 숲을 지나는 완성 게임이에요.');
  if(narrow.matches) $('#game').scrollIntoView({block:'start'});
  await demoWait(1000);
  for(const gap of [3,1,2]) {
    for(let i=0;i<gap;i++){
      $('[data-key=right]').click();
      await demoWait(590);
    }
    $('[data-key=up]').click();
    await demoWait(1750);
  }
  demoStatus('시연 끝 · 다시 시작을 눌러 직접 조작해 보세요.');
  $('#pause-demo').textContent='다시 보기';$('#pause-demo').onclick=()=>location.reload();
}
if(verify){$('.utilities').hidden=true;verifyAll();}
else{
  go(profile.current,false);
  if(demo)playDemo();
}
