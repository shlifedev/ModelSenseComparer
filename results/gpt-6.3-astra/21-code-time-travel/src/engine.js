/* Python values, operations, scope and persistent time-travel data. */
(() => {
'use strict'
const MAX_ITEMS=300000,MAX_STEPS=220000
const isNum=v=>['boolean','bigint','number'].includes(typeof v)
const integer=v=>typeof v==='bigint'||typeof v==='boolean'
const seq=v=>v?.t==='list'||v?.t==='tuple'
const type=v=>v===null?'NoneType':({boolean:'bool',bigint:'int',number:'float',string:'str'})[typeof v]||v?.cls?.name||v?.t
const isObj=v=>['list','tuple','dict','set','instance','generator','dict_keys','dict_values','dict_items'].includes(v?.t)
const exceptionParents={Exception:'BaseException',ArithmeticError:'Exception',ZeroDivisionError:'ArithmeticError',OverflowError:'ArithmeticError',LookupError:'Exception',IndexError:'LookupError',KeyError:'LookupError',RuntimeError:'Exception',RecursionError:'RuntimeError',ValueError:'Exception',TypeError:'Exception',NameError:'Exception',UnboundLocalError:'NameError',AttributeError:'Exception',AssertionError:'Exception',StopIteration:'Exception',ImportError:'Exception',NotImplementedError:'RuntimeError',BaseException:null}
function err(kind,message='',extra){return Object.assign(new Error(message),{t:'error',kind,...extra})}
function fail(kind,message){throw err(kind,message)}
function wrong(m){fail('TypeError',m)}
function limit(m='계산량이 너무 많아요. 반복 횟수나 데이터 크기를 줄여 주세요.'){throw err('LimitError',m,{stop:true})}
function check(n){if(n>MAX_ITEMS)limit()}
function int(v){if(!integer(v))wrong("'"+type(v)+"' object cannot be interpreted as an integer");return Number(v)}
function floatStr(x){
  if(!Number.isFinite(x))return isNaN(x)?'nan':x>0?'inf':'-inf'
  if(Object.is(x,-0))return '-0.0'
  let n=Math.abs(x),s=n>=1e16||n&&n<1e-4?x.toExponential():x.toString()
  if(s.includes('e'))return s.replace(/e([+-])(\d)$/,'e$10$2')
  return s.includes('.')?s:s+'.0'
}
function quoted(s){
  const q=s.includes("'")&&!s.includes('"')?'"':"'"
  return q+s.replace(/[\x00-\x1f\x7f-\x9f\\'"]/g,c=>c===q||c==='\\'?'\\'+c:
    ({'\n':'\\n','\r':'\\r','\t':'\\t'})[c]||(c==="'"||c==='"'?c:'\\x'+c.charCodeAt(0).toString(16).padStart(2,'0')))+q
}
function show(v,repr=false,seen=new Set(),custom=null){
  if(v==null)return 'None'
  if(typeof v==='string')return repr?quoted(v):v
  if(typeof v==='boolean')return v?'True':'False'
  if(typeof v==='bigint')return String(v)
  if(typeof v==='number')return floatStr(v)
  let t=v.t
  if(t==='instance'&&custom)return custom(v)
  if(v.view){
    if(seen.has(v))return '...'
    seen.add(v)
    const result=t+'('+show({t:'list',a:v.a},true,seen,custom)+')'
    seen.delete(v);return result
  }
  if(seq(v)||t==='dict'||t==='set'){
    const [l,r]=t==='list'?'[]':t==='tuple'?'()':'{}'
    if(seen.has(v))return l+'...'+r
    seen.add(v)
    let a=[],size=0
    const sub=x=>show(x,true,seen,custom)
    for(let x of v.a){
      let s=t==='dict'?sub(x[0])+': '+sub(x[1]):sub(x)
      size+=s.length;if(size>2000000)limit()
      a.push(s)
    }
    seen.delete(v)
    if(!a.length&&t==='set')return 'set()'
    return l+a.join(', ')+(a.length===1&&t==='tuple'?',':'')+r
  }
  if(t==='error')return repr?v.kind+'('+(v.message?quoted(v.message):'')+')':v.message
  if(t==='type'||t==='exception'||t==='class')return "<class '"+(t==='class'?'__main__.':'')+v.name+"'>"
  if(t==='range')return 'range('+v.start+', '+v.stop+(v.step===1n?'':', '+v.step)+')'
  if(t==='instance')return '<'+v.cls.name+' object>'
  return '<'+t+(v.name?' '+v.name:'')+'>'
}
function truth(x){
  if(x?.a)return x.a.length!==0
  if(x?.t==='range')return x.len>0n
  return !!x
}
function eq(a,b){
  if(a===b)return true
  if(isNum(a)&&isNum(b))return a==b
  if(a?.t!==b?.t||!a?.a)return false
  if(seq(a))return a.a.length===b.a.length&&a.a.every((x,i)=>eq(x,b.a[i]))
  if(a.t==='set')return a.a.length===b.a.length&&a.a.every(x=>find(b,x)>=0)
  return a.a.length===b.a.length&&a.a.every(([k,v])=>{const i=find(b,k);return i>=0&&eq(v,b.a[i][1])})
}
function normalizedKey(k){
  if(typeof k==='boolean'||typeof k==='number'&&Number.isInteger(k))return BigInt(k)
  return k
}
function find(v,k){
  if(['dict','list','set'].includes(k?.t))wrong("unhashable type: '"+k.t+"'")
  if(v.a.length>24&&!k?.t){
    if(v.indexed!==v.a||v.size>v.a.length){
      v.indexed=v.a;v.size=0;v.lookup=new Map()
    }
    while(v.size<v.a.length){
      const x=v.a[v.size]
      v.lookup.set(normalizedKey(v.t==='dict'?x[0]:x),v.size++)
    }
    return v.lookup.get(normalizedKey(k))??-1
  }
  return v.t==='dict'?v.a.findIndex(([x])=>eq(x,k)):v.a.findIndex(x=>eq(x,k))
}
function put(v,k,x){
  const i=find(v,k)
  if(i<0){check(v.a.length+1);v.a.push(v.t==='dict'?[k,x]:k)}
  else if(v.t==='dict')v.a[i]=[v.a[i][0],x]
}
function order(a,b){
  if(eq(a,b))return 0
  if(isNum(a)&&isNum(b)||typeof a==='string'&&typeof b==='string')return a<b?-1:1
  if(seq(a)&&a.t===b?.t){
    for(let i=0;i<Math.min(a.a.length,b.a.length);i++){const c=order(a.a[i],b.a[i]);if(c)return c}
    return a.a.length-b.a.length
  }
  wrong("비교할 수 없는 자료형이에요. "+type(a)+", "+type(b))
}
function index(k,n){
  let i=int(k);if(i<0)i+=n
  if(i<0||i>=n)fail('IndexError','list index out of range')
  return i
}
function slice(s,n){
  const step=s.c==null?1:int(s.c),pos=step>0
  if(!step)fail('ValueError','slice step cannot be zero')
  const bound=(x,d)=>{if(x==null)return d;let i=int(x);return Math.min(pos?n:n-1,Math.max(pos?0:-1,i<0?i+n:i))}
  const start=bound(s.a,pos?0:n-1),end=bound(s.b,pos?n:-1),ids=[]
  for(let i=start;pos?i<end:i>end;i+=step)ids.push(i)
  return {start,step,ids}
}
function arithmetic(op,a,b){
  let big=integer(a)&&integer(b)
  if(big){a=BigInt(a);b=BigInt(b)}else{a=Number(a);b=Number(b)}
  if(['/','//','%'].includes(op)&&!b)fail('ZeroDivisionError',op==='/'?'division by zero':big?'integer division or modulo by zero':'float '+(op==='%'?'modulo':'floor division')+' by zero')
  switch(op){
    case '+':return a+b
    case '-':return a-b
    case '*':return a*b
    case '/':return Number(a)/Number(b)
    case '**':
      if(big&&b>=0n){if(b>200000n||a.toString(2).length*Number(b)>1000000)limit();return a**b}
      if(!a&&b<0)fail('ZeroDivisionError','0.0 cannot be raised to a negative power')
      return Number(a)**Number(b)
    case '//':case '%':{
      let rem=a%b,div=big?a/b:(a-rem)/b
      if(rem!=0&&(b<0)!==(rem<0)){rem+=b;div-=big?1n:1}
      if(big)return op==='%'?rem:div
      return op==='%'?rem||Math.sign(b)*0:div?Math.round(div):Math.sign(a/b)*0
    }
  }
  if(!big)wrong('비트 연산에는 정수를 넣어 주세요.')
  if(['<<','>>'].includes(op)){
    if(b<0n)fail('ValueError','negative shift count')
    if(b>1000000n)limit()
  }
  switch(op){case '&':return a&b;case '|':return a|b;case '^':return a^b;case '<<':return a<<b;case '>>':return a>>b}
  wrong('지원하지 않는 연산이에요.')
}
// Use the exact IEEE-754 value for decimal tie-to-even rounding.
function fixed(v,n){
  if(n>100||n<0||!Number.isFinite(Number(v)))return floatStr(Number(v))
  let x=Math.abs(Number(v)),scale=1n
  while(!Number.isInteger(x)){x*=2;scale*=2n}
  let top=BigInt(x)*10n**BigInt(n),a=top/scale,r=top%scale
  if(r*2n>scale||r*2n===scale&&a%2n)a++
  let s=String(a).padStart(n+1,'0')
  return (v<0||Object.is(v,-0)?'-':'')+(n?s.slice(0,-n)+'.'+s.slice(-n):s)
}
function format(v,spec){
  if(!spec)return show(v)
  let m=spec.match(/^(?:(.)?([<>=^]))?([+ -])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([a-zA-Z%])?$/)
  if(!m)fail('ValueError','지원하지 않는 출력 형식이에요.')
  let [,fill,align,sign,hash,zero,width,sep,precision,code]=m
  width=Number(width)||0;check(width)
  let s=show(v),p=+(precision??6)
  if(p>100)limit()
  if(isNum(v)){
    if(code==='f'||code==='F'||code==='%')s=fixed(Number(v)*(code==='%'?100:1),p)+(code==='%'?'%':'')
    if(code==='e'||code==='E')s=Number(v).toExponential(p).replace(/e([+-])(\d)$/,'e$10$2').replace('e',code)
    if(['b','x','o','X','d'].includes(code)){
      s=BigInt(v).toString(({b:2,o:8,x:16,X:16,d:10})[code])
      if(code==='X')s=s.toUpperCase()
      if(hash)s='0'+code+s
    }
    if(sep)s=s.replace(/\d+/,a=>a.replace(/\B(?=(\d{3})+(?!\d))/g,sep))
    if(sign&&sign!=='-'&&v>=0)s=sign+s
  }else if(precision!=null)s=[...s].slice(0,p).join('')
  if(zero&&!fill){fill='0';align??='='}
  align??=isNum(v)?'>':'<'
  const pad=(fill||' ').repeat(Math.max(0,width-[...s].length))
  if(align==='='&&/^[+\- ]/.test(s))return s[0]+pad+s.slice(1)
  if(align==='^')return pad.slice(0,pad.length>>1)+s+pad.slice(pad.length>>1)
  return align==='<'?s+pad:pad+s
}
class Scope{
  constructor(name,parent,id,kind='function'){
    Object.assign(this,{name,parent,id,kind,vars:new Map(),links:new Map(),locals:new Set(),snapshot:null})
  }
  set(name,value){
    const dest=this.links.get(name)||this
    const old=dest.vars.get(name)
    if(old&&Object.is(old.value,value))return
    dest.vars.set(name,{name,value,at:-1,prev:old?.at??-1})
    dest.snapshot=null
  }
  owner(name){
    if(this.links.has(name))return this.links.get(name)
    if(this.vars.has(name)||this.locals.has(name))return this
    return this.parent?.owner(name)
  }
  get(name){
    const dest=this.owner(name)
    if(dest&&!dest.vars.has(name))fail('UnboundLocalError',"local variable '"+name+"' referenced before assignment")
    return dest?.vars.get(name)?.value
  }
}
function stateAt(o,step){
  let a=o?.versions
  if(!a)return null
  let lo=0,hi=a.length
  while(lo<hi){let m=(lo+hi)>>>1;if(a[m].at<=step)lo=m+1;else hi=m}
  return a[lo-1]
}
function lastChange(binding,step,visited=new Set()){
  function visit(o){
    if(!o?.versions||visited.has(o)||visited.size>150)return -1
    visited.add(o)
    let s=stateAt(o,step)
    if(!s)return -1
    let at=s.at
    for(let [,v] of s.items)if(v?.versions)at=Math.max(at,visit(v))
    return at
  }
  return Math.max(binding.at,visit(binding.value))
}
function declarations(body){
  const locals=new Set(),globals=new Set(),nonlocals=new Set(),references=new Set()
  function names(node){
    if(!node||typeof node!=='object'||node.k==='def'||node.k==='class'||node.k==='lambda')return
    if(node.k==='name')references.add(node.name)
    else for(const value of Object.values(node))names(value)
  }
  let generator=false
  function lhs(x){if(x?.k==='name')locals.add(x.name);else if(x?.items)x.items.forEach(lhs);else if(x?.k==='star')lhs(x.x)}
  function walk(stmts){
    for(let s of stmts){
      if(s.k==='global'||s.k==='nonlocal')s.names.forEach(n=>(s.k==='global'?globals:nonlocals).add(n))
      if(s.k==='def'||s.k==='class'){locals.add(s.name);continue}
      if(s.k==='import')s.names.forEach(([,n])=>locals.add(n))
      if(s.x?.k==='yield')generator=true
      if(s.targets)s.targets.forEach(lhs)
      if(s.lhs)lhs(s.lhs)
      if(s.body)walk(s.body)
      if(s.alt)walk(s.alt)
      if(s.last)walk(s.last)
      if(s.handlers)s.handlers.forEach(h=>walk(h.body))
    }
  }
  walk(body);names(body);return {locals,globals,nonlocals,references,generator}
}
const types='list str tuple dict set int float bool range object'.split(' ')
const builtins=new Set('print len enumerate sum abs pow divmod min max sorted reversed zip map filter any all iter next round bin oct hex format ord chr repr isinstance issubclass type super getattr setattr hasattr id slice ascii callable input'.split(' '))
const STOP=Symbol('end')
class Engine{
  constructor(trace=true){
    this.trace=trace;this.steps=[];this.output='';this.frameId=0;this.line=1;this.serial=0
    this.globals=this.scope('전역 공간',null,'global');this.stack=[this.globals]
    this.dirty=new Set();this.calls=0;this.budget=5000000;this.versions=0
    this.built=new Map([['__name__','__main__']])
    for(let n of types)this.built.set(n,{t:'type',name:n})
    for(let n of builtins)this.built.set(n,{t:'builtin',name:n})
    for(let n of Object.keys(exceptionParents))this.built.set(n,{t:'exception',name:n})
  }
  scope(name,parent,kind){return new Scope(name,parent,++this.frameId,kind)}
  object(t,fields){return {t,id:++this.serial,...fields}}
  list(a=[]){check(a.length);return this.object('list',{a})}
  tuple(a=[]){return this.object('tuple',{a})}
  set(a=[]){const o=this.object('set',{a:[]});for(let v of a)put(o,v);return o}
  dict(a=[]){const o=this.object('dict',{a:[]});for(let [k,v] of a)put(o,k,v);return o}
  touch(o,key){
    if(o?.views)for(let view of o.views)if(view.versions)this.dirty.add(view)
    if(!this.trace||!o.versions)return
    this.dirty.add(o)
    if(key!==undefined)(o.changes??=new Set()).add(key)
  }
  save(o,at){
    if(!isObj(o))return
    if(o.versions&&!this.dirty.has(o))return
    this.dirty.delete(o)
    if(o.view)(o.view.views??=new Set()).add(o)
    const prev=o.versions?.at(-1)
    o.versions??=[]
    // Bound the visual window independently of the actual Python collection.
    let items=[],length=0
    if(o.t==='instance'){items=[...o.attrs];length=items.length}
    else if(o.t==='generator'){items=[['상태',o.status]];length=1}
    else {
      const data=o.a
      length=data.length
      for(let i=0;i<Math.min(length,64);i++){
        let j=length>64&&i>=60?length-64+i:i
        let k=o.t==='dict'?data[j][0]:j,x=o.t==='dict'?data[j][1]:data[j]
        let old=prev?.items[i]
        items.push(old&&old[0]===k&&old[1]===x?old:[k,x])
      }
    }
    if((this.versions+=items.length)>16000000)limit()
    const changed=prev?items.filter(([k,v],i)=>o.changes?.has(k)||prev.items[i]?.[0]!==k||!Object.is(prev.items[i]?.[1],v)).map(([k])=>k):[]
    o.changes=null
    o.versions.push({at,items,length,changed,prev:prev?.at??-1})
    for(const [,x] of items)this.save(x,at)
  }
  record(line,kind='line',more){
    if(++this.calls>MAX_STEPS)limit('실행이 22만 단계를 넘었어요. 반복문의 종료 조건을 확인해 주세요.')
    if(!this.trace)return
    const at=this.steps.length
    for(let o of this.dirty)this.save(o,at)
    let frames=this.stack.map(env=>{
      if(env.snapshot&&!env.captures?.length)return env.snapshot
      const vars=[...env.vars.values()]
      if(env.captures)for(const [name,owner] of env.captures){
        const binding=owner.vars.get(name)
        if(!binding)continue
        if(binding.at<0){binding.at=at;this.save(binding.value,at)}
        vars.push({...binding,captured:true})
      }
      for(let b of vars)if(b.at<0){b.at=at;this.save(b.value,at)}
      return env.snapshot={id:env.id,name:env.name,kind:env.kind,vars}
    })
    this.steps.push({line,kind,frames,end:this.output.length,more})
  }
  run(src){
    try{
      if(src.length>150000)limit('코드가 너무 길어요.')
      const body=new PyParser(src).parse()
      this.record(0,'start')
      const it=this.block(body,this.globals),r=it.next()
      if(!r.done||r.value)fail('SyntaxError','return, yield, break, continue의 위치를 확인해 주세요.')
    }catch(e){
      this.error=explain(e,this.line)
      if(!this.steps.length)this.record(0,'start')
      if(this.trace)this.steps.push({line:this.error.line,kind:'error',end:this.output.length,frames:this.steps.at(-1).frames})
    }
    return this
  }
  lookup(env,n){
    let v=env.get(n)
    if(v!==undefined)return v
    if(this.built.has(n))return this.built.get(n)
    fail('NameError',"name '"+n+"' is not defined")
  }
  *iterate(v){
    if(v?.cls&&this.member(v.cls,'__iter__')){
      yield* this.iterate(this.call(this.attr(v,'__iter__'),[]))
    }else if(v?.t==='range'){
      for(let i=v.start;v.step>0?i<v.stop:i>v.stop;i+=v.step){if(--this.budget<0)limit();yield i}
    }else if(v?.t==='generator'||v?.t==='iterator'){
      while(true){let x=this.next(v);if(x===STOP)break;yield x}
    }else if(v?.a||typeof v==='string'){
      for(let x of v?.a||v){if(--this.budget<0)limit();yield v.t==='dict'?x[0]:x}
    }else wrong("'"+type(v)+"' object is not iterable")
  }
  array(v){const a=[];for(let x of this.iterate(v)){check(a.length+1);a.push(x)}return a}
  next(v){
    if(!v?.it)wrong("'"+type(v)+"' object is not an iterator")
    if(--this.budget<0)limit()
    if(v.status==='종료')return STOP
    let r
    if(v.env)this.stack.push(v.env)
    let line=this.line
    try{r=v.it.next()}finally{if(v.env)this.stack.pop();this.line=line}
    v.status=r.done?'종료':'일시 정지';this.touch(v)
    return r.done?STOP:r.value
  }
  iterator(it,env,name,t='iterator'){return this.object(t,{it,env,name,status:'대기'})}
  contains(v,x){
    if(typeof v==='string'){if(typeof x!=='string')wrong('문자열을 넣어 주세요.');return v.includes(x)}
    if(v?.t==='set'||v?.t==='dict')return find(v,x)>=0
    if(v?.t==='range'&&integer(x))return (BigInt(x)-v.start)%v.step===0n&&(v.step>0?x>=v.start&&x<v.stop:x<=v.start&&x>v.stop)
    for(let y of this.iterate(v))if(eq(y,x))return true
    return false
  }
  compare(op,a,b){
    const method=({'==':'__eq__','!=':'__ne__','<':'__lt__','>':'__gt__','<=':'__le__','>=':'__ge__'})[op]
    if(method&&a?.cls&&this.member(a.cls,method))return truth(this.call(this.attr(a,method),[b]))
    if(op==='!='&&a?.cls&&this.member(a.cls,'__eq__'))return !this.compare('==',a,b)
    if(op==='is'||op==='is not')return (a===b)===(op==='is')
    if(op==='in'||op==='not in')return this.contains(b,a)===(op==='in')
    if(op==='=='||op==='!=')return eq(a,b)===(op==='==')
    if(a?.t==='set'&&b?.t==='set'){
      if(op.startsWith('>'))[a,b]=[b,a]
      return (op.length===2||a.a.length<b.a.length)&&a.a.every(x=>find(b,x)>=0)
    }
    let c=order(a,b)
    return op==='<'?c<0:op==='>'?c>0:op==='<='?c<=0:c>=0
  }
  bin(op,a,b){
    if(a?.cls){
      const method=({'+':'__add__','-':'__sub__','*':'__mul__','/':'__truediv__','//':'__floordiv__','%':'__mod__','**':'__pow__'})[op]
      if(method&&this.member(a.cls,method))return this.call(this.attr(a,method),[b])
    }
    if(isNum(a)&&isNum(b)){
      let x=arithmetic(op,a,b)
      if(typeof a==='boolean'&&typeof b==='boolean'&&['&','^','|'].includes(op))return !!x
      return x
    }
    if(op==='+'){
      if(typeof a==='string'&&typeof b==='string'){if(a.length+b.length>2000000)limit();return a+b}
      if(seq(a)&&a.t===b?.t){check(a.a.length+b.a.length);return this[a.t](a.a.concat(b.a))}
    }
    if(op==='*'){
      if(integer(a))[a,b]=[b,a]
      if(typeof a==='string'||seq(a)){
        const n=Math.max(0,int(b));check(n);check((a.a||a).length*n)
        if(typeof a==='string')return a.repeat(n)
        return this[a.t](Array.from({length:n},()=>a.a).flat())
      }
    }
    if(a?.t==='set'&&b?.t==='set'&&['|','-','&','^'].includes(op)){
      const left=a.a.filter(x=>op==='|'||((find(b,x)>=0)===(op==='&')))
      return this.set(op==='|'||op==='^'?left.concat(b.a.filter(x=>find(a,x)<0)):left)
    }
    if(op==='|'&&a?.t==='dict'&&b?.t==='dict')return this.dict(a.a.concat(b.a))
    if(op==='%'&&typeof a==='string'){
      let values=b?.t==='tuple'?[...b.a]:[b]
      return a.replace(/%([.\d]*)([sdrf%])/g,(_,fmt,c)=>c==='%'?'%':c==='r'?show(values.shift(),true):format(values.shift(),fmt+c))
    }
    wrong("unsupported operand type(s) for "+op+": '"+type(a)+"' and '"+type(b)+"'")
  }
  get(obj,k){
    if(obj?.cls&&this.member(obj.cls,'__getitem__'))return this.call(this.attr(obj,'__getitem__'),[k])
    if(obj?.t==='dict'){
      let i=find(obj,k)
      if(i<0)fail('KeyError',show(k,true))
      return obj.a[i][1]
    }
    if(obj?.t==='range'&&k?.t!=='slice')return obj.start+BigInt(index(k,Number(obj.len)))*obj.step
    if(seq(obj)||typeof obj==='string'||obj?.t==='range'){
      const a=obj.a||this.array(obj)
      if(k?.t==='slice'){
        let values=slice(k,a.length).ids.map(i=>a[i])
        return typeof obj==='string'?values.join(''):obj.t==='tuple'?this.tuple(values):this.list(values)
      }
      return a[index(k,a.length)]
    }
    wrong("'"+type(obj)+"' object is not subscriptable")
  }
  assign(lhs,v,env,remove=false){
    const e=x=>this.eval(x,env)
    if(lhs.k==='name'){
      if(remove){
        const dst=env.links.get(lhs.name)||env
        if(!dst.vars.delete(lhs.name))fail('NameError',"name '"+lhs.name+"' is not defined")
        dst.snapshot=null
      }else env.set(lhs.name,v)
    }else if(lhs.k==='tuple'||lhs.k==='list'){
      if(remove){lhs.items.forEach(x=>this.assign(x,null,env,true));return}
      let a=this.array(v),n=lhs.items.length,star=lhs.items.findIndex(x=>x.k==='star')
      if(star>=0&&a.length>=n-1)a.splice(star,a.length-n+1,this.list(a.slice(star,star+a.length-n+1)))
      if(a.length!==n)fail('ValueError',a.length<n?'not enough values to unpack':'too many values to unpack')
      lhs.items.forEach((t,i)=>this.assign(t.k==='star'?t.x:t,a[i],env))
    }else if(lhs.k==='index'){
      let o=e(lhs.x),k=e(lhs.key)
      if(o?.t==='dict'){
        if(remove){let i=find(o,k);if(i<0)fail('KeyError',show(k,true));o.a.splice(i,1);o.indexed=null}
        else put(o,k,v)
      }else if(o?.t==='list'){
        if(k?.t==='slice'){
          const {start,ids,step}=slice(k,o.a.length)
          if(remove){for(let i of ids.sort((a,b)=>b-a))o.a.splice(i,1)}
          else {
            const a=this.array(v)
            if(step===1)o.a=o.a.slice(0,start).concat(a,o.a.slice(start+ids.length))
            else if(a.length!==ids.length)fail('ValueError','슬라이스와 값의 길이가 달라요.')
            else ids.forEach((j,i)=>o.a[j]=a[i])
          }
        }else{
          k=index(k,o.a.length)
          if(remove)o.a.splice(k,1);else o.a[k]=v
        }
      }else wrong("'"+type(o)+"' object does not support item assignment")
      this.touch(o,k)
    }else if(lhs.k==='attr'){
      const o=e(lhs.x)
      if(!o?.attrs)fail('AttributeError',lhs.name)
      if(remove)o.attrs.delete(lhs.name);else o.attrs.set(lhs.name,v)
      this.touch(o,lhs.name)
    }else fail('SyntaxError','대입할 이름이나 위치가 필요해요.')
  }
  eval(node,env){
    if(!node)return null
    if(--this.budget<0)limit()
    const {k,x,name,op}=node,e=n=>this.eval(n,env)
    switch(k){
      case 'lit':return node.v
      case 'name':return this.lookup(env,name)
      case 'bin':{
        let a=e(x)
        if(op==='and')return truth(a)?e(node.right):a
        if(op==='or')return truth(a)?a:e(node.right)
        return this.bin(op,a,e(node.right))
      }
      case 'cmp':{
        let a=e(x)
        for(let {op,right} of node.chain){let b=e(right);if(!this.compare(op,a,b))return false;a=b}
        return true
      }
      case 'un':{
        let a=e(x)
        if(op==='not')return !truth(a)
        if(!isNum(a))wrong('부호를 붙일 숫자가 필요해요.')
        if(typeof a==='boolean')a=BigInt(a)
        if(op==='~'){if(!integer(a))wrong('정수가 필요해요.');return ~a}
        return op==='-'?-a:a
      }
      case 'walrus':{let a=e(x);this.assign(node.lhs,a,env);return a}
      case 'ifexp':return truth(e(node.cond))?e(x):e(node.alt)
      case 'index':return this.get(e(x),e(node.key))
      case 'slice':return {t:'slice',a:e(node.a),b:e(node.b),c:e(node.c)}
      case 'attr':return this.attr(e(x),name)
      case 'lambda':return this.func({...node,name:'<lambda>',body:[{k:'return',x,line:this.line}]},env)
      case 'list':case 'tuple':case 'set':case 'dict':{
        let a=[]
        for(let n of node.items){
          if(n.k==='star'){let o=e(n.x);a=a.concat(n.op==='**'?o.a:this.array(o))}
          else a.push(e(n))
        }
        return this[k](a)
      }
      case 'pair':return [e(node.key),e(x)]
      case 'comp':{
        let local=this.scope('컴프리헨션',env)
        let it=this.comprehend(node,local,0,e(node.clauses[0].seq))
        if(node.kind==='generator')return this.iterator(it,null,'<genexpr>','generator')
        let a=[];for(let v of it){check(a.length+1);a.push(v)}
        return this[node.kind](a)
      }
      case 'fmt':return node.parts.map(p=>{
        if(typeof p==='string')return p
        let v=e(p.x)
        return format(p.convert?this.str(v,p.convert==='r'):v,p.format)
      }).join('')
      case 'call':{
        let fn=e(x),args=[],kw=new Map()
        for(let {name,arg} of node.args){
          if(arg.k==='star'){
            let v=e(arg.x)
            if(arg.op==='**'){for(let [k,x] of v.a)kw.set(k,x)}else args=args.concat(this.array(v))
          }else if(name)kw.set(name,e(arg));else args.push(e(arg))
        }
        return this.call(fn,args,kw)
      }
    }
    fail('SyntaxError','이 위치에서는 '+k+' 식을 쓸 수 없어요.')
  }
  *comprehend(n,env,depth,outer){
    const c=n.clauses[depth]
    for(let v of this.iterate(depth===0?outer:this.eval(c.seq,env))){
      this.assign(c.lhs,v,env)
      if(c.filters.every(f=>truth(this.eval(f,env)))){
        if(depth+1===n.clauses.length)yield this.eval(n.item,env)
        else yield* this.comprehend(n,env,depth+1)
      }
    }
  }
  func(s,env){
    const args=s.args.map(a=>({...a,def:a.d?this.eval(a.d,env):undefined}))
    return this.object('function',{name:s.name,body:s.body,env:env.kind==='class'?env.parent:env,args,decl:declarations(s.body),line:s.line||this.line})
  }
  member(cls,n){
    if(!cls)return undefined
    if(cls.attrs?.has(n))return cls.attrs.get(n)
    for(let base of cls.bases||[]){let v=this.member(base,n);if(v!==undefined)return v}
  }
  attr(o,n){
    if(o?.t==='super'||o?.t==='instance'||o?.t==='class'){
      let v=o.t==='instance'&&o.attrs.has(n)?o.attrs.get(n):this.member(o.t==='class'?o:o.cls,n)
      if(v!==undefined){
        if(v?.t==='function'&&o.t!=='class')return {t:'bound',self:o.t==='super'?o.self:o,fn:v}
        return v
      }
    }
    if(n==='__name__'&&o?.name)return o.name
    if(n==='__class__')return o.cls||this.built.get(type(o))
    if(o?.deque&&n==='popleft')return {t:'native',run:()=>this.method(o,'pop',[0n],new Map())}
    if(o?.deque&&n==='appendleft')return {t:'native',run:([v])=>this.method(o,'insert',[0n,v],new Map())}
    if(o?.t==='module')return this.moduleAttr(o.name,n)
    if(o?.t==='error'&&n==='args')return this.tuple(o.message?[o.message]:[])
    if(o?.t==='type'&&o.name==='dict'&&n==='fromkeys')return {t:'method',o,n}
    const methods={
      list:'append clear extend insert pop remove reverse copy sort count index',tuple:'count index',
      str:'upper lower capitalize casefold swapcase title strip lstrip rstrip split rsplit splitlines join replace find rfind index rindex count startswith endswith removeprefix removesuffix center ljust rjust zfill format isalpha isdigit isalnum isnumeric isdecimal isspace isupper islower istitle partition rpartition',
      dict:'get keys values items update setdefault copy clear pop popitem fromkeys',
      set:'add clear copy update discard remove pop union intersection difference symmetric_difference intersection_update difference_update symmetric_difference_update issubset issuperset isdisjoint'
    }
    if(Object.hasOwn(methods,type(o))&&methods[type(o)].split(' ').includes(n))return {t:'method',o,n}
    fail('AttributeError',"'"+type(o)+"' object has no attribute '"+n+"'")
  }
  str(v,repr=false){
    if(v?.t==='instance'){
      const m=(!repr&&this.member(v.cls,'__str__'))||this.member(v.cls,'__repr__')
      if(m)return this.call(m,[v])
    }
    return show(v,repr,new Set(),obj=>this.str(obj,true))
  }
  call(fn,args,kw=new Map()){
    if(--this.budget<0)limit()
    const name=fn?.name,t=fn?.t
    if(t==='bound')return this.call(fn.fn,[fn.self,...args],kw)
    if(t==='method')return this.method(fn.o,fn.n,args,kw)
    if(t==='builtin'||t==='type')return this.builtin(name,args,kw)
    if(t==='native')return fn.run(args,kw)
    if(t==='exception')return err(name,args.length?show(args[0]):'')
    if(t==='class'){
      if(this.subclass(fn,this.built.get('BaseException')))return err(name,args.length?show(args[0]):'',{cls:fn})
      const instance=this.object('instance',{cls:fn,attrs:new Map()})
      let init=this.member(fn,'__init__')
      if(init)this.call(init,[instance,...args],kw)
      return instance
    }
    if(t!=='function')wrong("'"+type(fn)+"' object is not callable")
    if(this.stack.length>240)fail('RecursionError','maximum recursion depth exceeded')
    let env=this.scope(name+'()',fn.env)
    env.locals=fn.decl.locals;env.fn=fn
    for(let n of fn.decl.globals)env.links.set(n,this.globals)
    for(let n of fn.decl.nonlocals){
      const target=env.parent.owner(n)
      if(!target||target===this.globals)fail('SyntaxError',n+'을 바깥 함수에서 찾지 못했어요.')
      env.links.set(n,target)
    }
    let i=0,rest=new Map(kw)
    for(let a of fn.args){
      if(!a.name)continue
      let v
      if(a.mode==='*'){v=this.tuple(args.slice(i));i=args.length}
      else if(a.mode==='**'){v=this.dict(rest);rest.clear()}
      else if(!a.kw&&i<args.length)v=args[i++]
      else if(rest.has(a.name)){v=rest.get(a.name);rest.delete(a.name)}
      else if(a.def!==undefined)v=a.def
      else wrong(name+"()에 '"+a.name+"' 인자가 빠졌어요.")
      env.set(a.name,v)
    }
    if(i<args.length||rest.size)wrong(name+'()의 인자 개수와 이름을 확인해 주세요.')
    if(this.trace&&env.parent!==this.globals){
      for(const name of fn.decl.references){
        const owner=env.owner(name)
        if(owner&&owner!==env&&owner!==this.globals)(env.captures??=[]).push([name,owner])
      }
    }
    if(fn.decl.generator)return this.iterator(this.execute(fn,env),env,name,'generator')
    let line=this.line
    this.stack.push(env)
    try{return this.execute(fn,env).next().value}
    finally{this.stack.pop();this.line=line}
  }
  *execute(fn,env){
    this.record(fn.line,'call',fn.name)
    const r=yield* this.block(fn.body,env)
    return r?.value??null
  }
  subclass(a,b){
    if(b?.t==='tuple')return b.a.some(x=>this.subclass(a,x))
    if(a===b||b?.name==='object')return true
    if(a?.t==='class')return a.bases.some(x=>this.subclass(x,b))
    if(a?.name==='bool'&&b?.name==='int')return true
    if(a?.t==='exception'&&b?.t==='exception'){
      for(let n=a.name;n;n=exceptionParents[n])if(n===b.name)return true
    }
    return false
  }
  *block(body,env){
    const e=n=>this.eval(n,env),set=(t,v)=>this.assign(t,v,env)
    for(let s of body){
      const {line,k}=s
      this.line=line
      let event=k,more
      try{
        switch(k){
          case 'if':{
            const ok=truth(e(s.cond));this.record(line,'if',ok)
            const r=yield* this.block(ok?s.body:s.alt,env);if(r)return r
            continue
          }
          case 'for':case 'while':{
            let it=k==='for'?this.iterate(e(s.cond)):null
            while(true){
              this.line=line
              let item=it?it.next():null,done=it?item.done:!truth(e(s.cond))
              if(done){
                this.record(line,'loopEnd')
                const r=yield* this.block(s.alt,env);if(r)return r
                break
              }
              if(it)set(s.lhs,item.value)
              this.record(line,k)
              let r=yield* this.block(s.body,env)
              if(r?.k==='break')break
              if(r?.k==='return')return r
            }
            continue
          }
          case 'try':{
            let r,ok=false
            try{
              try{r=yield* this.block(s.body,env);ok=true}
              catch(ex){
                if(!ex.kind||ex.stop)throw ex
                const handler=s.handlers.find(h=>!h.type||this.subclass(ex.cls||this.built.get(ex.kind),e(h.type)))
                if(!handler)throw ex
                if(handler.name)env.set(handler.name,ex)
                let old=this.exception;this.exception=ex
                this.record(ex.line||line,'caught',ex.kind)
                try{r=yield* this.block(handler.body,env)}
                finally{this.exception=old;if(handler.name){env.vars.delete(handler.name);env.snapshot=null}}
              }
              if(ok&&!r)r=yield* this.block(s.alt,env)
            }finally{
              const last=yield* this.block(s.last,env);if(last)return last
            }
            if(r)return r
            continue
          }
          case 'def':env.set(s.name,this.func(s,env));more=s.name;break
          case 'class':{
            const bases=s.bases.map(e),local=this.scope(s.name,env,'class')
            this.stack.push(local)
            try{yield* this.block(s.body,local)}finally{this.stack.pop()}
            const attrs=new Map([...local.vars].map(([n,b])=>[n,b.value]))
            const cls=this.object('class',{name:s.name,attrs,bases})
            for(let v of attrs.values())if(v?.t==='function')v.owner=cls
            env.set(s.name,cls);more=s.name;break
          }
          case 'expr':{
            let val,oldEnd=this.output.length
            if(s.x.k==='yield'){
              val=e(s.x.x)
              if(s.x.many){for(let v of this.iterate(val)){this.record(line,'yield',v);yield v}}
              else {this.record(line,'yield',val);yield val}
              val=null
              if(!s.targets.length)continue
            }else val=e(s.x)
            for(let t of s.targets)set(t,val)
            if(s.targets.length)event=s.targets[0].k==='tuple'?'unpack':'assign'
            else if(oldEnd!==this.output.length&&s.x.k==='call'&&s.x.x.name==='print')event='print'
            break
          }
          case 'aug':{
            let a=e(s.lhs),b=e(s.x)
            if(a?.t==='list'&&s.op==='+')this.method(a,'extend',[b],new Map())
            else {
              let v=this.bin(s.op,a,b)
              if(['set','dict','list'].includes(a?.t)&&a.t===v?.t){a.a=v.a;this.touch(a)}
              else set(s.lhs,v)
            }
            break
          }
          case 'return':case 'break':case 'continue':{
            const value=e(s.x);this.record(line,k,value);return {k,value}
          }
          case 'raise':{
            let ex=s.x?e(s.x):this.exception
            if(ex?.t==='exception'||ex?.t==='class')ex=this.call(ex,[])
            if(ex?.t!=='error')wrong('발생시킬 예외가 필요해요.')
            throw ex
          }
          case 'assert':if(!truth(e(s.x)))fail('AssertionError',s.msg?show(e(s.msg)):'');break
          case 'del':this.assign(s.x,null,env,true);break
          case 'import':
            for(let [name,as] of s.names){
              let mod=s.mod||name
              if(!['math','collections','copy','functools'].includes(mod))fail('ImportError',mod+' 모듈은 이 실행기에서 지원하지 않아요.')
              env.set(as,s.mod?this.moduleAttr(mod,name):{t:'module',name})
            }
            break
          case 'nonlocal':case 'global':continue
        }
        this.record(line,event,more)
      }catch(ex){ex.line??=line;throw ex}
    }
  }
  sort(a,kw){
    const key=kw.get('key'),dir=truth(kw.get('reverse'))?-1:1
    return a.map(v=>[key?this.call(key,[v]):v,v]).sort((a,b)=>dir*order(a[0],b[0])).map(x=>x[1])
  }
  *stream(n,args,kw){
    let [a,b]=args
    if(n==='enumerate'){
      let i=kw.get('start')??b??0n
      for(let v of this.iterate(a))yield this.tuple([i++,v])
    }else if(n==='filter'){
      for(let v of this.iterate(b))if(truth(a?this.call(a,[v]):v))yield v
    }else{
      let it=(n==='map'?args.slice(1):args).map(x=>this.iterate(x))
      while(it.length){
        let row=[]
        for(let i of it){let r=i.next();if(r.done)return;row.push(r.value)}
        yield n==='map'?this.call(a,row):this.tuple(row)
      }
    }
  }
  builtin(n,args,kw){
    let [a,b,c]=args
    switch(n){
      case 'print':{
        let out=args.map(x=>this.str(x)).join(kw.get('sep')??' ')+(kw.get('end')??'\n')
        if(this.output.length+out.length>3000000)limit('출력이 너무 길어요.')
        this.output+=out;return null
      }
      case 'range':{
        let [start,stop,step]=args.length===1?[0n,a,1n]:[a,b,c??1n]
        if(![start,stop,step].every(integer))wrong('range에는 정수가 필요해요.')
        start=BigInt(start);stop=BigInt(stop);step=BigInt(step)
        if(!step)fail('ValueError','range() arg 3 must not be zero')
        let len=(step>0n?stop>start:stop<start)?(stop-start-(step>0n?1n:-1n))/step+1n:0n
        return {t:'range',start,stop,step,len}
      }
      case 'slice':return {t:'slice',a:args.length===1?null:a,b:args.length===1?a:b,c}
      case 'len':
        if(typeof a==='string')return BigInt([...a].length)
        if(a?.t==='range')return a.len
        if(a?.a)return BigInt(a.a.length)
        if(a?.cls&&this.member(a.cls,'__len__'))return this.call(this.attr(a,'__len__'),[])
        wrong("object of type '"+type(a)+"' has no len()")
        break
      case 'str':return args.length?this.str(a):''
      case 'repr':case 'ascii':return this.str(a,true)
      case 'format':return format(a,b)
      case 'bool':return truth(a)
      case 'int':{
        if(!args.length)return 0n
        if(isNum(a)&&b===undefined)return BigInt(typeof a==='number'?Math.trunc(a):a)
        if(typeof a!=='string')wrong('int()에 숫자나 문자열을 넣어 주세요.')
        let s=a.trim().toLowerCase().replaceAll('_',''),sign=1n
        if(/^[+-]/.test(s)){if(s[0]==='-')sign=-1n;s=s.slice(1)}
        let base=int(kw.get('base')??b??10n)
        if(base===0)base=s.startsWith('0x')?16:s.startsWith('0o')?8:s.startsWith('0b')?2:10
        if(base<2||base>36)fail('ValueError','int() base must be >= 2 and <= 36, or 0')
        if(s.startsWith(({16:'0x',8:'0o',2:'0b'})[base]||' '))s=s.slice(2)
        const bad=()=>fail('ValueError','invalid literal for int() with base '+base+': '+show(a,true))
        if(!s)bad()
        let v=0n
        for(let x of s){let d=parseInt(x,36);if(!(d<base))bad();v=v*BigInt(base)+BigInt(d)}
        return sign*v
      }
      case 'float':{
        if(!args.length)return 0
        let v=Number(a)
        if(typeof a==='string'&&/^[-+]?inf(inity)?$/i.test(a))return a.startsWith('-')?-Infinity:Infinity
        if(typeof a==='string'&&/^nan$/i.test(a))return NaN
        if(a===null||Number.isNaN(v)||typeof a==='string'&&!a.trim())fail('ValueError','could not convert string to float: '+show(a,true))
        return v
      }
      case 'list':case 'tuple':case 'set':return this[n](args.length?this.array(a):[])
      case 'dict':{
        let d=this.dict()
        if(args.length)this.method(d,'update',[a],new Map())
        for(let [k,v] of kw)put(d,k,v)
        return d
      }
      case 'sorted':return this.list(this.sort(this.array(a),kw))
      case 'reversed':return this.iterator(this.array(a).reverse()[Symbol.iterator]())
      case 'iter':return a?.it?a:this.iterator(this.iterate(a))
      case 'next':{
        let v=this.next(a)
        if(v!==STOP)return v
        if(args.length>1)return b
        fail('StopIteration','')
        break
      }
      case 'zip':case 'map':case 'enumerate':case 'filter':return this.iterator(this.stream(n,args,kw))
      case 'sum':{
        let total=b??kw.get('start')??0n,low=0
        for(let x of this.iterate(a)){
          let next=this.bin('+',total,x)
          if(typeof next==='number'){
            let l=Number(total),r=Number(x)
            low+=Math.abs(l)>=Math.abs(r)?(l-next)+r:(r-next)+l
          }
          total=next
        }
        return low?total+low:total
      }
      case 'all':case 'any':
        for(let x of this.iterate(a))if(truth(x)===(n==='any'))return n==='any'
        return n==='all'
      case 'min':case 'max':{
        let best,key,bestKey,fn=kw.get('key')
        for(let v of args.length===1?this.iterate(a):args){
          key=fn?this.call(fn,[v]):v
          if(best===undefined||order(key,bestKey)*(n==='min'?-1:1)>0){best=v;bestKey=key}
        }
        if(best!==undefined)return best
        if(kw.has('default'))return kw.get('default')
        fail('ValueError',n+'() arg is an empty sequence')
        break
      }
      case 'abs':return typeof a==='number'?Math.abs(a):a<0n?-a:BigInt(a)
      case 'divmod':return this.tuple([this.bin('//',a,b),this.bin('%',a,b)])
      case 'pow':{const p=this.bin('**',a,b);return c==null?p:this.bin('%',p,c)}
      case 'round':{
        if(integer(a)&&(b==null||b>=0n))return BigInt(a)
        const p=int(b??kw.get('ndigits')??0n)
        let v=p>=0?Number(fixed(a,p)):Number(fixed(Number(a)/10**-p,0))*10**-p
        return b==null&&!kw.has('ndigits')||integer(a)?BigInt(v):v
      }
      case 'bin':case 'oct':case 'hex':return (a<0?'-':'')+({bin:'0b',oct:'0o',hex:'0x'})[n]+BigInt(a<0?-a:a).toString(({bin:2,oct:8,hex:16})[n])
      case 'chr':return String.fromCodePoint(int(a))
      case 'ord':if([...a].length!==1)wrong('ord()에는 한 글자만 넣어 주세요.');return BigInt(a.codePointAt(0))
      case 'isinstance':case 'issubclass':return this.subclass(n==='isinstance'?this.builtin('type',[a],kw):a,b)
      case 'type':return a?.cls||this.built.get(a?.kind||type(a))||{t:'type',name:type(a)}
      case 'super':{
        let env=this.stack.at(-1)
        return {t:'super',cls:(a||env.fn?.owner)?.bases[0],self:b||env.vars.values().next().value?.value}
      }
      case 'getattr':case 'hasattr':
        try{let v=this.attr(a,b);return n==='hasattr'?true:v}
        catch(ex){if(n==='hasattr')return false;if(args.length>2)return c;throw ex}
      case 'setattr':if(!a.attrs)wrong('속성을 설정할 객체가 필요해요.');a.attrs.set(b,c);this.touch(a,b);return null
      case 'callable':return ['class','function','bound','builtin','method','type','exception'].includes(a?.t)
      case 'id':return BigInt(a?.id??0)
      case 'object':return this.object('instance',{cls:this.built.get('object'),attrs:new Map()})
      default:fail('NotImplementedError',n+'()은 이 실행기에서 지원하지 않아요.')
    }
  }
  method(o,n,args,kw){
    let [x,y,z]=args
    if(typeof o==='string')return this.stringMethod(o,n,args,kw)
    let a=o.a
    if(n==='fromkeys')return this.dict(this.array(x).map(k=>[k,y??null]))
    if(n==='copy')return this[o.t](a.slice())
    if(n==='clear'){if(a.length){a.length=0;o.indexed=null;this.touch(o)}return null}
    if(seq(o)){
      let out=null
      switch(n){
        case 'count':return BigInt(a.filter(v=>eq(v,x)).length)
        case 'index':{
          for(let i of slice({a:y,b:z},a.length).ids)if(eq(x,a[i]))return BigInt(i)
          fail('ValueError',show(x,true)+' is not in list');break
        }
        case 'append':check(a.length+1);a.push(x);break
        case 'insert':{let i=int(x);a.splice(i<0?Math.max(a.length+i,0):i,0,y);break}
        case 'extend':o.a=a.concat(this.array(x));check(o.a.length);break
        case 'pop':if(!a.length)fail('IndexError','pop from empty list');out=a.splice(index(x??-1n,a.length),1)[0];break
        case 'remove':{
          let i=a.findIndex(v=>eq(v,x));if(i<0)fail('ValueError','list.remove(x): x not in list')
          a.splice(i,1);break
        }
        case 'reverse':a.reverse();break
        case 'sort':o.a=this.sort(a,kw);break
      }
      this.touch(o);return out
    }
    if(o.t==='dict'){
      switch(n){
        case 'items':case 'values':case 'keys':{
          const view=this.object('dict_'+n,{view:o})
          Object.defineProperty(view,'a',{get:()=>o.a.map(([k,v])=>n==='items'?this.tuple([k,v]):n==='keys'?k:v)})
          return view
        }
        case 'popitem':if(!a.length)fail('KeyError','popitem(): dictionary is empty');o.indexed=null;this.touch(o);return this.tuple(a.pop())
        case 'update':
          if(args.length){
            let pairs=x?.t==='dict'?x.a:this.array(x).map(v=>this.array(v))
            for(let [k,v] of pairs)put(o,k,v)
          }
          for(let [k,v] of kw)put(o,k,v)
          this.touch(o);return null
        default:{
          let i=find(o,x)
          if(i>=0){
            let v=a[i][1]
            if(n==='pop'){a.splice(i,1);o.indexed=null;this.touch(o)}
            return v
          }
          if(n==='setdefault'){put(o,x,y??null);this.touch(o)}
          if(n==='pop'&&args.length<2)fail('KeyError',show(x,true))
          return y??null
        }
      }
    }
    if(o.t==='set'){
      if(n==='pop'){if(!a.length)fail('KeyError','pop from an empty set');o.indexed=null;this.touch(o);return a.shift()}
      if(n==='add'){if(find(o,x)<0){put(o,x);this.touch(o)}return null}
      if(n==='discard'||n==='remove'){
        let i=find(o,x)
        if(i<0){if(n==='remove')fail('KeyError',show(x,true))}
        else {a.splice(i,1);o.indexed=null;this.touch(o)}
        return null
      }
      let out=o
      for(let arg of args){
        const b=this.set(this.array(arg))
        if(n==='issubset'||n==='issuperset')return this.compare(n==='issubset'?'<=':'>=',o,b)
        if(n==='isdisjoint')return !a.some(v=>find(b,v)>=0)
        out=this.bin(({union:'|',intersection:'&',difference:'-',symmetric_difference:'^',update:'|'})[n.replace(/_update$/,'')],out,b)
      }
      if(n.endsWith('update')){o.a=out.a;this.touch(o);return null}
      return out
    }
  }
  stringMethod(s,n,args,kw){
    let [x,y,z]=args
    function cap(a){return a.slice(0,1).toUpperCase()+a.slice(1).toLowerCase()}
    switch(n){
      case 'lower':case 'casefold':return s.toLowerCase()
      case 'upper':return s.toUpperCase()
      case 'capitalize':return cap(s)
      case 'title':return s.replace(/\p{L}+/gu,cap)
      case 'swapcase':return [...s].map(c=>c===c.toUpperCase()?c.toLowerCase():c.toUpperCase()).join('')
      case 'strip':case 'lstrip':case 'rstrip':{
        let a=0,b=s.length,match=c=>x==null?/\s/.test(c):x.includes(c)
        if(n!=='rstrip')while(a<b&&match(s[a]))a++
        if(n!=='lstrip')while(b>a&&match(s[b-1]))b--
        return s.slice(a,b)
      }
      case 'splitlines':{let a=s.split(/\r\n|[\r\n]/);if(a.at(-1)==='')a.pop();return this.list(a)}
      case 'split':case 'rsplit':{
        x=kw.get('sep')??x
        let max=int(kw.get('maxsplit')??y??-1n)
        if(x==='')fail('ValueError','empty separator')
        const rev=n==='rsplit'
        let src=x==null?(rev?s.trimEnd():s.trimStart()):s
        if(x==null&&!src)return this.list()
        let pieces=x==null?src.trim().split(/\s+/):src.split(x)
        if(max>=0&&pieces.length>max+1){
          let keep=rev?pieces.slice(-max||pieces.length):pieces.slice(0,max)
          let rem=src
          for(const p of rev?keep.slice().reverse():keep){
            if(rev)rem=x==null?rem.slice(0,rem.length-p.length).trimEnd():rem.slice(0,-p.length-x.length)
            else rem=x==null?rem.slice(p.length).trimStart():rem.slice(p.length+x.length)
          }
          pieces=rev?[rem,...keep]:[...keep,rem]
        }
        return this.list(pieces)
      }
      case 'join':{
        const a=this.array(x)
        if(a.some(v=>typeof v!=='string'))wrong('join()에는 문자열만 모아서 넣어 주세요.')
        if(s.length*Math.max(a.length-1,0)>2000000)limit()
        return a.join(s)
      }
      case 'replace':{
        if((s.length+1)*y.length>3000000&&s.includes(x))limit()
        let m=z==null?-1:int(z)
        if(!x)return [...s,''].map((c,i)=>(m<0||i<m?y:'')+c).join('')
        return s.replaceAll(x,()=>m===0?x:(m--,y))
      }
      case 'startswith':case 'endswith':case 'index':case 'rindex':case 'find':case 'rfind':case 'count':{
        let a=[...s],{ids,start}=slice({a:y,b:z},a.length),sub=ids.map(i=>a[i]).join('')
        if(n==='startswith'||n==='endswith')return (x?.t==='tuple'?x.a:[x]).some(t=>n==='startswith'?sub.startsWith(t):sub.endsWith(t))
        if(n==='count')return BigInt(x?sub.split(x).length-1:ids.length+1)
        let i=n.startsWith('r')?sub.lastIndexOf(x):sub.indexOf(x)
        if(i<0&&n.endsWith('index'))fail('ValueError','substring not found')
        return i<0?-1n:BigInt(start+[...sub.slice(0,i)].length)
      }
      case 'removeprefix':return s.startsWith(x)?s.slice(x.length):s
      case 'removesuffix':return x&&s.endsWith(x)?s.slice(0,-x.length):s
      case 'isalpha':return /^\p{L}+$/u.test(s)
      case 'isalnum':return /^[\p{L}\p{N}]+$/u.test(s)
      case 'isdigit':case 'isnumeric':case 'isdecimal':return /^\p{N}+$/u.test(s)
      case 'isspace':return /^\s+$/.test(s)
      case 'isupper':return s===s.toUpperCase()&&s!==s.toLowerCase()
      case 'islower':return s===s.toLowerCase()&&s!==s.toUpperCase()
      case 'istitle':return s===s.replace(/\p{L}+/gu,cap)&&/\p{L}/u.test(s)
      case 'center':case 'ljust':case 'rjust':case 'zfill':{
        let len=int(x);check(len)
        if(n==='zfill')return /^[+-]/.test(s)?s[0]+s.slice(1).padStart(len-1,'0'):s.padStart(len,'0')
        const pad=(y??' ').repeat(Math.max(0,len-s.length))
        if(n==='center'){let left=(pad.length>>1)+(pad.length&len&1);return pad.slice(0,left)+s+pad.slice(left)}
        return n==='rjust'?pad+s:s+pad
      }
      case 'partition':case 'rpartition':{
        let i=n==='partition'?s.indexOf(x):s.lastIndexOf(x)
        return this.tuple(i<0?n==='partition'?[s,'','']:['','',s]:[s.slice(0,i),x,s.slice(i+x.length)])
      }
      case 'format':{
        let i=0
        return s.replace(/{{|}}|{([^}:!]*)(![rs])?(?::([^}]*))?}/g,(m,k,c,f)=>{
          if(m==='{{'||m==='}}')return m[0]
          let v=k===''?args[i++]:kw.has(k)?kw.get(k):args[Number(k)]
          if(v===undefined)fail('KeyError',k)
          return format(c?show(v,c==='!r'):v,f)
        })
      }
    }
  }
  moduleAttr(mod,n){
    if(mod==='math'){
      if(n==='pi'||n==='e')return n==='pi'?Math.PI:Math.E
      if(['sqrt','sin','cos','tan','floor','ceil','log','log2','log10','exp','trunc','fabs','pow','factorial','gcd'].includes(n))return {t:'native',run:([a,b])=>{
        if(n==='factorial'){if(a>10000)limit();let v=1n;for(let i=2n;i<=a;i++)v*=i;return v}
        if(n==='gcd'){while(b)[a,b]=[b,a%b];return a<0?-a:a}
        let v=n==='log'&&b!=null?Math.log(Number(a))/Math.log(Number(b)):Math[n==='fabs'?'abs':n](Number(a),Number(b))
        if(isNaN(v))fail('ValueError','math domain error')
        return ['floor','ceil','trunc'].includes(n)?BigInt(v):v
      }}
    }
    if(mod==='collections'&&n==='deque')return {t:'native',run:args=>Object.assign(this.list(args.length?this.array(args[0]):[]),{deque:true})}
    if(mod==='collections'&&n==='Counter')return {t:'native',run:([a])=>{
      const d=this.dict();for(let x of this.iterate(a))put(d,x,(d.a[find(d,x)]?.[1]??0n)+1n);return d
    }}
    if(mod==='copy'&&['copy','deepcopy'].includes(n))return {t:'native',run:([a])=>{
      const seen=new Map(),copy=x=>{
        if(!x?.a)return x
        if(seen.has(x))return seen.get(x)
        let v=this.object(x.t,{a:x.a.slice()});seen.set(x,v)
        if(n==='deepcopy')v.a=x.t==='dict'?x.a.map(([k,v])=>[k,copy(v)]):x.a.map(copy)
        return v
      };return copy(a)
    }}
    if(mod==='functools'&&n==='reduce')return {t:'native',run:([fn,a,initial])=>this.array(a).reduce((v,x)=>this.call(fn,[v,x]),...(initial===undefined?[]:[initial]))}
    fail('ImportError',mod+'.'+n+'은 지원하지 않아요.')
  }
}
function explain(ex,line){
  let kind=ex.kind|| (ex instanceof RangeError?'RecursionError':'TypeError')
  const messages={
    NameError:'아직 만든 적 없는 이름이에요. 철자와 대입한 순서를 확인해 보세요.',
    UnboundLocalError:'함수 안에서 값을 넣기 전에 지역 변수를 읽었어요. 바깥 변수라면 global이나 nonlocal을 확인해 보세요.',
    TypeError:'값의 자료형이나 인자 개수가 맞지 않아요. 문자열과 숫자를 섞었다면 str()이나 int()로 맞춰 보세요.',
    ValueError:'값의 형태를 확인해 보세요. 예를 들어 int()에는 정수로 읽을 수 있는 문자열이 필요해요.',
    IndexError:'해당 위치에 값이 없어요. 길이가 n인 리스트의 마지막 인덱스는 n - 1이에요.',
    KeyError:'딕셔너리나 집합에 해당 항목이 없어요. in으로 먼저 확인해 보세요.',
    ZeroDivisionError:'0으로 나눴어요. 나누는 값이 0인지 먼저 확인해 보세요.',
    AttributeError:'이 객체에는 해당 속성이나 메서드가 없어요. 자료형과 이름을 확인해 보세요.',
    AssertionError:'assert에 쓴 조건이 거짓이에요. 바로 앞 단계의 값을 확인해 보세요.',
    RecursionError:'함수를 너무 깊이 호출했어요. 재귀를 멈출 조건을 확인해 보세요.',
    StopIteration:'더 꺼낼 값이 없어요. next()의 두 번째 인자에 기본값을 넣어 보세요.'
  }
  return {kind,line:Math.max(1,ex.line||line),message:messages[kind]||ex.message||'이 줄의 문법을 확인해 보세요.',detail:ex.kind?ex.message:''}
}
globalThis.PyTrace={run:(src,trace=true)=>new Engine(trace).run(src),show,type,stateAt,lastChange,isObj}
})()
