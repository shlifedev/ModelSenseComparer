// Only this function runs inside the disposable worker. Send plain data back,
// never callbacks or a script to be evaluated in the host page.
function schoolWorker(program) {
  const send = postMessage.bind(self);
  for (const key of ['fetch','XMLHttpRequest','WebSocket','EventSource','Worker','SharedWorker',
    'indexedDB','caches','BroadcastChannel','importScripts','postMessage','close']) {
    try { Object.defineProperty(self,key,{value:undefined}); } catch {}
  }
  self.onmessage = ({data:{n,lineCount}}) => {
    let part='';
    try {
      let steps=[];
      function record(d,j) {
        if (steps.length>=64) throw Error('limit');
        if (!Number.isInteger(d) || Math.abs(d)>100) throw Error('distance');
        if (j && (d<1 || d>2)) throw Error('jump');
        steps.push([d,j]);
      }
      function load(gap) {
        steps=[];
        return program(d=>record(d,false), d=>record(d,true),gap);
      }
      const result={paths:{},keys:{},scores:[],hits:[],wins:{}};
      let api;
      function call(key,...args) {
        part=key;
        if(!api || typeof api[key]!=='function') throw Error('missing');
        const v=api[key](...args);
        return (typeof v==='boolean' || Number.isFinite(v)) ? v : null;
      }
      for(const gap of n<4?[3]:[3,1,2]) {
        part=''; api=load(gap);
        if (n>=5) {
          if(steps.length) throw Error('outside');
          call('guide',gap);
        }
        result.paths[gap]=steps;
      }
      if(n>=7) {
        for(const key of ['left','right',...(n>=8?['up']:[])]) {
          result.keys[key]=[];
          for(let x=0;x<=5;x++) {
            steps=[]; call('control',key,x);
            result.keys[key].push(steps);
          }
        }
      }
      if(n>=10) for(let i=0;i<=9;i++) result.scores.push(call('score',i));
      if(n>=11) for(let i=1;i<=3;i++) result.hits[i]=call('hurt',i);
      if(n>=12) for(let goal=2;goal<=4;goal++) {
        result.wins[goal]=[];
        for(let i=0;i<=goal;i++) result.wins[goal].push(call('clearStage',i,goal));
      }
      send({result});
    } catch(e) {
      const frames=String(e?.stack||'').matchAll(/blob:[^\s()]*?:(\d+):\d+/g);
      const frame=Array.from(frames).find(m=>+m[1]>2 && +m[1]<=lineCount+2);
      send({error:String(e?.message||e).slice(0,200), type:e?.name||'Error', part,
        line:frame?+frame[1]-2:0});
    }
  };
}
function evaluateCode(code,n) {
  return new Promise(resolve=>{
    // File URLs can conceal a worker's syntax error in some browsers.
    if(typeof acorn!=='undefined') {
      try {
        acorn.parse(code,{ecmaVersion:'latest',allowReturnOutsideFunction:true});
      } catch(e) {
        resolve({type:'SyntaxError',error:e.message,line:e.loc?.line||1});
        return;
      }
    }
    // Start the code on line 3 so worker stack frames map back to the editor.
    const script='function learner(move,jump'+(n===4?',gap':'')+') {\n"use strict";\n'+code+
      '\n;return {\n'+['guide','control','score','hurt','clearStage']
        .map(k=>k+': typeof '+k+' === "function" ? '+k+' : null').join(',\n')+
        '\n};\n}\n;('+schoolWorker.toString()+')(learner);';
    const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
    let w, timer;
    function finish(data) {
      clearTimeout(timer); w?.terminate(); URL.revokeObjectURL(url); resolve(data);
    }
    try {
      w=new Worker(url);
      w.onmessage=e=>finish(e.data);
      w.onerror=e=>{
        e.preventDefault();
        finish(e.message ? {error:e.message,type:'SyntaxError',line:Math.max(1,e.lineno-2)} : {error:'worker'});
      };
      timer=setTimeout(()=>finish({error:'timeout'}),1050);
      w.postMessage({n,lineCount:code.split('\n').length});
    } catch { finish({error:'worker'}); }
  });
}
// Rules shared by the visible player and behavior tests.
function board(n,gap=3) {
  const coins=n===1?[3]:n<6?[gap,gap+2]:Array.from({length:gap},(_,i)=>i+1).concat(gap+2);
  return {n,gap,coins,short:n===1,rock:n<3?null:gap+1,x:0,lives:3,
    total:coins.length,taken:0,points:n>=10?0:undefined};
}
function advance(s,[d,jump]) {
  const x=s.x+d;
  const hit=s.rock!==null && (jump?x===s.rock:Math.min(s.x,x)<=s.rock && Math.max(s.x,x)>=s.rock);
  if(hit) return 'hit';
  if(x<0||x>5) return 'outside';
  s.x=x;
  if(s.coins.includes(x)) {
    s.coins.splice(s.coins.indexOf(x),1);
    s.taken++;
    return 'coin';
  }
  return 'walk';
}
function grade(n,r) {
  const fail=(text,where,gap)=>({pass:false,text,where,gap});
  for(const gap of n<4?[3]:n===4?[2,1,3]:n===5?[1,3,2]:[3,2,1]) {
    const s=board(n,gap);
    const prefix=n>=6?'바위 앞까지 '+gap+'칸인 길에서 ':n>=4?'첫 동전까지 '+gap+'칸인 길에서 ':'';
    for(const action of r.paths[gap]) {
      const outcome=advance(s,action);
      if(outcome==='hit') return fail(prefix+'바위에 부딪혔어요. 바위 바로 앞에서 두 칸 뛰어 보세요.','guide',gap);
      if(outcome==='outside') return fail(prefix+'길을 벗어났어요. 0칸부터 5칸 사이에 멈춰 보세요.','guide',gap);
    }
    if(n===1 && s.x!==3) {
      const d=3-s.x;
      return fail(s.x+'칸 움직였어요. '+(d>0?d+'칸 더 가면 동전이 있어요.':(-d)+'칸 지나쳤어요. 거리를 줄여 보세요.'),'',gap);
    }
    if(s.coins.length) return fail(prefix+s.coins[0]+'칸째 동전을 놓쳤어요. 동전 위에서 한 번 멈춰야 해요.','guide',gap);
    if(s.x!==gap+(n===1?0:2)) return fail('모두 먹었어요. 마지막 동전 자리에서 멈춰 주세요.','guide',gap);
  }
  if(n>=7) {
    for(const [key,d,name] of [['right',1,'오른쪽'],['left',-1,'왼쪽'],['up',2,'위쪽']]) {
      if(n<8 && key==='up') continue;
      for(const x of [2,0,5,1,3,4]) {
        const valid=x+d>=0 && x+d<=5;
        if(!valid && n<9) continue;
        const seq=r.keys[key][x];
        // Compare displacement and whether obstacles can be cleared, not source.
        const test={x,coins:[],rock:key==='up'&&valid?x+1:null};
        const failed=seq.some(a=>['hit','outside'].includes(advance(test,a)));
        if(failed || test.x!==(valid?x+d:x) || (valid && key!=='up' && seq.some(a=>a[1]))) {
          return fail(x+'칸에서 '+name+' 키를 눌렀어요. '+(!valid?'길 밖으로 가는 입력은 무시해요.':key==='up'?'두 칸 앞까지 뛰어야 해요.':(x+d)+'칸까지 걸어야 해요.'),'control');
        }
      }
    }
  }
  if(n>=10) for(let i=0;i<=9;i++) if(r.scores[i]!==i*10) return fail('동전 '+i+'개를 먹으면 '+(i*10)+'점이어야 해요. '+(r.scores[i]===null?'점수를 숫자로 돌려주세요.':'지금은 '+r.scores[i]+'점이에요.'),'score');
  if(n>=11) for(const i of [3,2,1]) if(r.hits[i]!==i-1) return fail('하트 '+i+'개일 때 부딪히면 '+(i-1)+'개가 남아야 해요.','hurt');
  if(n>=12) for(let g=2;g<=4;g++) for(let i=0;i<=g;i++) if(r.wins[g][i] !== (i===g)) return fail('동전 '+g+'개 중 '+i+'개를 모았어요. '+(i===g?'모두 모았으니 true를 돌려주세요.':'아직 남았으니 false를 돌려주세요.'),'clearStage');
  return {pass:true};
}
function explainError(data,code) {
  let {line,error,type,part}=data;
  const lines=code.split('\n');
  let msg='';
  const findLine=re=>lines.findIndex(v=>re.test(v))+1;
  if(type==='SyntaxError') {
    let token='';
    try { acorn.parse(code,{ecmaVersion:'latest',allowReturnOutsideFunction:true,locations:true}); }
    catch(e) { line=e.loc?.line; token=code[e.pos]||''; }
    if(!line) line=1;
    if((token===';'||token==='') && (code.match(/\(/g)||[]).length>(code.match(/\)/g)||[]).length)
      msg='여는 괄호 ( 뒤에 닫는 괄호 )가 빠졌어요.';
    else if(/string|literal/i.test(error)) msg='글자 양끝에 같은 따옴표를 붙여 주세요.';
    else if(!token) msg='코드가 끝났는데 문장이 덜 닫혔어요. 괄호나 중괄호를 짝지어 보세요.';
    else msg='여기서 문장을 읽을 수 없어요. '+(token.trim()?'‘'+token+'’ 앞의 ':'')+'괄호, 따옴표와 바로 윗줄을 확인해 보세요.';
  } else if(error==='timeout') {
    line=findLine(/\b(while|do|for)\b/);
    msg='1초가 지나 실행을 멈췄어요. 반복할 때마다 끝나는 조건에 가까워지는지 확인하세요.';
  } else if(error==='worker') msg='이 브라우저에서 실행기를 열지 못했어요. 최신 브라우저에서 파일을 열어 주세요.';
  else if(error==='distance') msg='이동 거리에 정수가 필요해요. 따옴표 없이 숫자를 넣어 보세요.';
  else if(error==='jump') msg='한 번에 한 칸이나 두 칸만 뛰어요. jump 안의 숫자를 확인해 보세요.';
  else if(error==='limit') msg='이동 명령이 64번을 넘었어요. 반복이 어디서 끝나는지 확인해 보세요.';
  else if(error==='missing') msg=(part||'필요한 함수')+'를 찾지 못했어요. 함수 이름과 대소문자를 확인해 보세요.';
  else if(error==='outside') msg='함수를 부르기 전부터 움직였어요. 이동 명령을 guide의 중괄호 안에 넣어 보세요.';
  else if(type==='ReferenceError') {
    const word=error.match(/(?:variable: )?([\w$]+) is not defined|variable: ([\w$]+)/);
    const name=word?.[1]||word?.[2]||'코드 속 이름';
    msg='‘'+name+'’을 찾지 못했어요. '+(name==='gap'?'guide의 괄호 안에서 gap을 받았나요?':'철자와 대소문자, 따옴표를 확인해 보세요.');
    if(name!=='코드 속 이름'&&!line) line=lines.findIndex(v=>v.includes(name))+1;
  } else if(/not a function/.test(error)) msg='함수처럼 부를 수 없는 이름이에요. 괄호 앞 이름과 선언을 확인해 보세요.';
  else if(/constant/i.test(error)) msg='const로 정한 값은 바꿀 수 없어요. 바뀌는 값이면 let으로 선언해요.';
  else if(/stack|recursion/i.test(error)) msg='함수가 계속 자신을 불러요. 언제 멈출지 조건을 정해 주세요.';
  else msg='이 줄을 실행하다 멈췄어요. 이름과 숫자, 함수에 건넨 값을 확인해 보세요.';
  line=Math.max(1,Math.min(line || (part && findLine(new RegExp('\\b'+part+'\\b'))) || findLine(/^\s*[^/\s]/) || 1,lines.length));
  return {line,msg};
}
