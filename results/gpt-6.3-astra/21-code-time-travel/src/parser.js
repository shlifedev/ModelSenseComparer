/* A small Python lexer and recursive descent parser. No host eval. */
(() => {
'use strict'
function syntax(message,line,kind='SyntaxError'){
  throw Object.assign(new Error(message),{kind,line})
}
function tokenize(src){
  src=src.replace(/\r\n?/g,'\n')+'\n'
  let i=0,line=1,start=true,stack=[0],out=[],brackets=[],active=false
  function add(k,v,n=line){out.push({k,v,line:n})}
  const name=/[\p{L}_][\p{L}\p{N}\p{M}_]*/uy
  const num=/(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?[\d_]+)?)/y
  while(i<src.length){
    if(start){
      start=false
      let col=0
      while(src[i]===' '||src[i]==='\t') col+=src[i++]===' '?1:8-col%8
      if(src[i]==='#'||src[i]==='\n') {i=src.indexOf('\n',i)+1;line++;start=true;continue}
      if(col>stack.at(-1)){stack.push(col);add('indent','INDENT')}
      else {
        while(col<stack.at(-1)){stack.pop();add('dedent','DEDENT')}
        if(col!==stack.at(-1))syntax('들여쓰기 깊이가 앞의 블록과 맞지 않아요.',line,'IndentationError')
      }
    }
    const c=src[i]
    if(c===' '||c==='\t'||c==='\f'){i++;continue}
    if(c==='#'){i=src.indexOf('\n',i);continue}
    if(c==='\\'&&src[i+1]==='\n'){i+=2;line++;continue}
    if(c==='\n'){
      if(!brackets.length){if(active)add('nl','NL');start=true;active=false}
      i++;line++;continue
    }
    active=true
    const prefix=src.slice(i,i+3).match(/^([ruf]{0,2})(['"])/i)
    if(prefix){
      const n=line,raw=/r/i.test(prefix[1]),f=/f/i.test(prefix[1])
      i+=prefix[1].length
      let q=src[i],v=''
      if(src.startsWith(q.repeat(3),i))q=q.repeat(3)
      i+=q.length
      while(i<src.length&&!src.startsWith(q,i)){
        let x=src[i++]
        if(x==='\n'){if(q.length===1)break;line++}
        if(x==='\\'){
          let y=src[i++]
          if(y==='\n')line++
          if(raw){v+=x+y;continue}
          if(y==='\n')continue
          if(/[xuU]/.test(y)){
            let w={x:2,u:4,U:8}[y],h=src.slice(i,i+w)
            if(h.length!==w||!/^[\da-f]+$/i.test(h))syntax('문자 코드가 잘못됐어요.',line)
            v+=String.fromCodePoint(parseInt(h,16));i+=w;continue
          }
          if(/[0-7]/.test(y)){
            let a=src.slice(i-1).match(/^[0-7]{1,3}/)[0]
            v+=String.fromCodePoint(parseInt(a,8));i+=a.length-1;continue
          }
          v+=({n:'\n',t:'\t',r:'\r',a:'\x07',v:'\v',b:'\b',f:'\f',"'":"'",'"':'"','\\':'\\'})[y]??x+y
        }else v+=x
      }
      if(!src.startsWith(q,i))syntax('문자열 끝에 따옴표를 닫아 주세요.',n)
      i+=q.length;add(f?'fmt':'str',v,n);continue
    }
    name.lastIndex=num.lastIndex=i
    let m=name.exec(src)
    if(m){add('id',m[0]);i=name.lastIndex;continue}
    m=num.exec(src)
    if(m){add('num',m[0]);i=num.lastIndex;continue}
    const op=['**=','//=','<<=','>>=','==','!=','<=','>=','//','**','<<','>>','+=','-=','*=','/=','%=','&=','^=','|=',':=','->','...'].find(x=>src.startsWith(x,i))||c
    if('([{'.includes(c))brackets.push({c,line})
    if(')]}'.includes(c)&&brackets.pop()?.c!=='([{'[')]}'.indexOf(c)])syntax('여는 괄호와 닫는 괄호가 맞지 않아요.',line)
    add('op',op);i+=op.length
  }
  if(brackets.length)syntax('닫는 괄호가 빠졌어요.',brackets.at(-1).line)
  while(stack.length>1){add('dedent','DEDENT');stack.pop()}
  add('eof','EOF');return out
}
const prec={'or':1,'and':2,'|':4,'^':5,'&':6,'<<':7,'>>':7,'+':8,'-':8,'*':9,'/':9,'//':9,'%':9,'**':11}
const cmp=['==','!=','<','>','<=','>=','in','is','not in','is not']
const reserved=new Set('def for if else elif while class in try except finally raise assert continue break return pass global nonlocal and or not is import from lambda yield del as'.split(' '))
class Parser {
  constructor(src){this.a=tokenize(src);this.i=0}
  get tok(){return this.a[this.i]||this.a.at(-1)}
  get v(){let t=this.tok;return ['str','fmt','num'].includes(t.k)?null:t.v}
  get line(){return this.tok.line}
  pop(){return this.a[this.i++]}
  eat(x){if(this.v===x){this.i++;return true}return false}
  need(x){if(!this.eat(x))syntax('여기에 '+(x==='NL'?'줄바꿈이':"‘"+x+"’ 기호가")+' 필요해요.',this.line)}
  id(){if(this.tok.k!=='id'||reserved.has(this.v))syntax('여기에 변수나 함수 이름을 써 주세요.',this.line);return this.pop().v}
  parse(){
    const body=[]
    while(this.v!=='EOF'){
      if(this.v==='INDENT'||this.v==='DEDENT')syntax('여기는 들여쓰기가 필요 없어요.',this.line,'IndentationError')
      body.push(...this.statement())
    }
    return body
  }
  suite(){
    this.need(':')
    if(!this.eat('NL'))return this.simple()
    if(!this.eat('INDENT'))syntax('콜론 다음 줄은 한 단계 들여 써 주세요.',this.line,'IndentationError')
    const body=[]
    while(this.v!=='DEDENT'&&this.v!=='EOF')body.push(...this.statement())
    this.need('DEDENT');return body
  }
  statement(){
    let line=this.line,k=this.v
    if(k==='if'||k==='elif'){
      this.pop()
      const cond=this.expr(),body=this.suite(),alt=this.v==='elif'?this.statement():this.eat('else')?this.suite():[]
      return [{k:'if',cond,body,alt,line}]
    }
    if(k==='def'){
      this.pop();const name=this.id();this.need('(')
      const args=this.params(')');this.need(')')
      if(this.eat('->'))this.expr()
      const body=this.suite()
      return [{k,name,args,body,line}]
    }
    if(k==='class'){
      this.pop();let name=this.id(),bases=[]
      if(this.eat('(')){bases=this.series(')',()=>this.expr());this.need(')')}
      return [{k,name,bases,body:this.suite(),line}]
    }
    if(k==='for'||k==='while'){
      this.pop();let lhs
      if(k==='for'){lhs=this.tuple(4);this.need('in')}
      const cond=this.tuple(),body=this.suite(),alt=this.eat('else')?this.suite():[]
      return [{k,lhs,cond,body,alt,line}]
    }
    if(this.eat('try')){
      const body=this.suite(),handlers=[]
      while(this.eat('except')){
        const type=this.v===':'?null:this.expr(),name=this.eat('as')?this.id():null
        handlers.push({type,name,body:this.suite()})
      }
      const alt=this.eat('else')?this.suite():[],last=this.eat('finally')?this.suite():[]
      if(!handlers.length&&!last.length)syntax('try 다음에 except나 finally가 필요해요.',line)
      return [{k,body,handlers,alt,last,line}]
    }
    return this.simple()
  }
  simple(){
    const body=[this.small()]
    while(this.eat(';')&&this.v!=='NL')body.push(this.small())
    this.need('NL');return body
  }
  get end(){return ['NL',';',')',']','}',':','=', 'EOF'].includes(this.v)}
  small(){
    let k=this.v,line=this.line
    if(['pass','continue','break'].includes(k)){this.pop();return {k,line}}
    if(k==='return'||k==='raise'||k==='del'){
      this.pop();return {k,line,x:this.end?null:this.tuple()}
    }
    if(this.eat('assert')){let x=this.expr(),msg=this.eat(',')?this.expr():null;return {k,line,x,msg}}
    if(k==='nonlocal'||k==='global'){this.pop();return {k,line,names:this.series('NL',()=>this.id())}}
    if(k==='import'||k==='from'){
      this.pop();let mod=k==='from'?this.id():null
      if(mod)this.need('import')
      const names=this.series('NL',()=>{const n=this.id();return [n,this.eat('as')?this.id():n]})
      return {k:'import',mod,names,line}
    }
    let x=this.tuple(),targets=[]
    if(this.eat(':')){this.expr();if(this.end&&this.v!=='=')return {k:'pass',line}}
    if(['+=','-=','*=','/=','//=','%=','**=','<<=','>>=','|=','&=','^='].includes(this.v)){
      const op=this.pop().v.slice(0,-1);return {k:'aug',lhs:x,op,x:this.tuple(),line}
    }
    while(this.eat('=')){targets.push(x);x=this.tuple()}
    return {k:'expr',line,x,targets}
  }
  series(end,fn){
    const a=[]
    if(this.v!==end)do{a.push(fn())}while(this.eat(',')&&this.v!==end)
    return a
  }
  params(end){
    let kw=false
    return this.series(end,()=>{
      if(this.eat('/'))return {mode:'/'}
      const mode=this.eat('**')?'**':this.eat('*')?'*':''
      if(mode)kw=true
      if(mode==='*'&&this.v===',')return {mode}
      let name=this.id()
      if(end===')'&&this.eat(':'))this.expr()
      const d=this.eat('=')?this.expr():null
      return {name,mode,kw,d}
    })
  }
  tuple(min=0){
    const x=this.expr(min)
    if(!this.eat(','))return x
    let items=[x]
    while(!this.end&&this.v!=='in'){items.push(this.expr(min));if(!this.eat(','))break}
    return {k:'tuple',items}
  }
  expr(min=0){
    let x
    if(this.eat('lambda')){const args=this.params(':');this.need(':');return {k:'lambda',args,x:this.expr()}}
    if(this.eat('yield')){const many=this.eat('from');return {k:'yield',many,x:this.end?null:this.tuple()}}
    if(this.eat('not'))x={k:'un',op:'not',x:this.expr(3)}
    else if(['+','-','~','*','**'].includes(this.v)){
      let op=this.pop().v;x={k:op.startsWith('*')?'star':'un',op,x:this.expr(op.startsWith('*')?4:10)}
    }else x=this.primary()
    for(;;){
      let op=this.v
      if(op==='not'&&this.a[this.i+1].v==='in')op='not in'
      if(op==='is'&&this.a[this.i+1].v==='not')op='is not'
      const comparison=cmp.includes(op),p=comparison?3:Object.hasOwn(prec,op)?prec[op]:-1
      if(p<min)break
      this.i+=op.includes(' ')?2:1
      let right=this.expr(p+(op==='**'?0:1))
      if(comparison){
        if(x.k!=='cmp'||x.group)x={k:'cmp',x,chain:[]}
        x.chain.push({op,right})
      }else x={k:'bin',op,x,right}
    }
    if(min===0&&this.eat('if')){const cond=this.expr(1);this.need('else');x={k:'ifexp',cond,x,alt:this.expr()}}
    if(min===0&&this.eat(':='))x={k:'walrus',lhs:x,x:this.expr()}
    return x
  }
  primary(){
    let x,token=this.tok
    if(token.k==='num'){
      let s=this.pop().v.replaceAll('_',''),n
      try{n=/^0[xbo]/i.test(s)||!/[.e]/i.test(s)?BigInt(s):Number(s)}catch{syntax('숫자 표기를 확인해 주세요.',token.line)}
      x={k:'lit',v:n}
    }else if(['str','fmt'].includes(token.k)){
      do{
        let t=this.pop(),r=t.k==='str'?{k:'lit',v:t.v}:{k:'fmt',parts:formatParts(t.v,t.line)}
        x=x?{k:'bin',op:'+',x,right:r}:r
      }while(['str','fmt'].includes(this.tok.k))
    }else if(['(','[','{'].includes(this.v)){
      const open=this.pop().v,end={'(':')','[':']','{':'}'}[open]
      let kind={'(':'tuple','[':'list','{':'dict'}[open],items=[]
      if(this.v!==end){
        let key=this.expr(),first=key
        if(open==='{'){
          if(this.eat(':'))first={k:'pair',key,x:this.expr()}
          else if(key.op!=='**')kind='set'
        }
        if(this.v==='for')x=this.comprehension(first,kind==='tuple'?'generator':kind)
        else if(open==='('&&this.v!==',')x={...first,group:true}
        else {
          items.push(first)
          while(this.eat(',')&&this.v!==end){
            let a=this.expr()
            if(kind==='dict'&&a.op!=='**'){this.need(':');a={k:'pair',key:a,x:this.expr()}}
            items.push(a)
          }
        }
      }
      x??={k:kind,items};this.need(end)
    }else if(['True','False','None'].includes(this.v))x={k:'lit',v:({True:true,False:false,None:null})[this.pop().v]}
    else if(token.k==='id')x={k:'name',name:this.id()}
    else syntax('값이나 식이 필요해요. 괄호와 연산자를 확인해 주세요.',this.line)
    for(;;){
      if(this.eat('.'))x={k:'attr',x,name:this.id()}
      else if(this.eat('[')){
        let a=this.v===':'?null:this.expr(),b,c
        if(this.eat(':')){
          if(![':',']'].includes(this.v))b=this.expr()
          if(this.eat(':')&&this.v!==']')c=this.expr()
          a={k:'slice',a,b,c}
        }
        this.need(']');x={k:'index',x,key:a}
      }else if(this.eat('(')){
        const args=this.series(')',()=>{
          let name=null
          if(this.tok.k==='id'&&this.a[this.i+1].v==='='){name=this.id();this.pop()}
          let arg=this.expr()
          if(this.v==='for')arg=this.comprehension(arg,'generator')
          return {name,arg}
        })
        this.need(')');x={k:'call',x,args}
      }else break
    }
    return x
  }
  comprehension(item,kind){
    const clauses=[]
    while(this.eat('for')){
      const lhs=this.tuple(4);this.need('in')
      const seq=this.expr(1),filters=[]
      while(this.eat('if'))filters.push(this.expr(1))
      clauses.push({lhs,seq,filters})
    }
    return {k:'comp',kind,item,clauses}
  }
}
function formatParts(s,line){
  const parts=[];let str=''
  for(let i=0;i<s.length;){
    if(['{{','}}'].includes(s.slice(i,i+2))){str+=s[i];i+=2;continue}
    if(s[i]!== '{'){str+=s[i++];continue}
    parts.push(str);str=''
    let begin=++i,depth=0,q=''
    for(;i<s.length;i++){
      const c=s[i]
      if(q){if(c===q)q='';continue}
      if(c==="'"||c==='"')q=c
      else if('([{'.includes(c))depth++
      else if(')]}'.includes(c)){if(!depth&&c==='}')break;depth--}
    }
    if(i===s.length)syntax('f-string의 중괄호를 닫아 주세요.',line)
    const raw=s.slice(begin,i++),p=new Parser(raw)
    const x=p.expr(),debug=p.eat('=')
    if(debug)parts.push(raw.slice(0,raw.indexOf('=')+1))
    const convert=p.eat('!')?p.id():debug?'r':null
    const format=p.eat(':')?raw.slice(raw.lastIndexOf(':')+1):''
    parts.push({x,convert,format})
  }
  parts.push(str);return parts
}
globalThis.PyParser=Parser
})()
