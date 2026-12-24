'use strict'
const fs=require('node:fs'), path=require('node:path')
const {ISA:{ops}}=require('./isa.js')
function args(s,separator=',') {
  let list=[], q='', depth=0, start=0
  for (let i=0;i<s.length;i++) {
    let c=s[i]
    if(q) { if(c==='\\')i++; else if(c===q)q='' }
    else if(c==='"'||c==="'") q=c
    else if(c==='(') depth++
    else if(c===')') depth--
    else if(c===separator && (separator===';'||!depth)) {list.push(s.slice(start,i).trim());start=i+1}
  }
  return [...list,s.slice(start).trim()]
}
function string(s) {
  if(s.startsWith('"')) return JSON.parse(s)
  return JSON.parse('"'+s.slice(1,-1).replace(/\\'/g,"'").replace(/"/g,'\\"')+'"')
}
const prec={'||':1,'&&':2,'|':3,'^':4,'&':5,'==':6,'!=':6,'>':7,'<':7,'>=':7,'<=':7,
  '<<':8,'>>':8,'+':9,'-':9,'*':10,'/':10,'%':10}
function binary(op,a,b) {
  if((op==='/'||op==='%')&&!b) throw Error('division by zero')
  switch(op) {
    case '*':return a*b
    case '/':return Math.trunc(a/b)
    case '%':return a%b
    case '+':return a+b
    case '-':return a-b
    case '<<':return a<<b
    case '>>':return a>>b
    case '<':return +(a<b)
    case '>':return +(a>b)
    case '<=':return +(a<=b)
    case '>=':return +(a>=b)
    case '==':return +(a===b)
    case '!=':return +(a!==b)
    case '&':return a&b
    case '|':return a|b
    case '^':return a^b
    case '&&':return +(!!a&&!!b)
    case '||':return +(!!a||!!b)
  }
}
function expr(s,lookup) {
  let rest=s.trim()
  function take(n){const v=rest.slice(0,n);rest=rest.slice(n).trimStart();return v}
  function parse(min) {
    let v, m=/^(?:\$[a-f\d]+|0x[a-f\d]+|%[01]+|\d+|[a-z_.@][\w.]*|'(?:\\.|[^'])+'|"(?:\\.|[^"])+")/i.exec(rest)
    if(m) {
      let t=take(m[0].length)
      if(t[0]==='$')v=parseInt(t.slice(1),16)
      else if(t[0]==='%')v=parseInt(t.slice(1),2)
      else if(/^\d/.test(t))v=Number(t)
      else if(/^['"]/.test(t))v=string(t).charCodeAt(0)
      else if(/^(high|low)$/i.test(t)&&rest[0]==='(')v=(parse(11)>>(/high/i.test(t)?8:0))&255
      else v=lookup(t)
    } else if(rest[0]==='(') {take(1);v=parse(1);if(take(1)!==')')throw Error('expected )')}
    else if(/^[+!~-]/.test(rest)) {
      let op=take(1),x=parse(11); v=op==='+'?x:op==='-'?-x:op==='~'?~x:+!x
    } else throw Error('bad expression '+s)
    for(;;) {
      const op=/^(<<|>>|<=|>=|==|!=|&&|\|\||.)/.exec(rest)?.[0]
      if(!(prec[op]>=min))return v
      take(op.length);v=binary(op,v,parse(prec[op]+1))
    }
  }
  let v=parse(1)
  if(rest||!Number.isSafeInteger(v))throw Error('bad expression '+s)
  return v
}
const templates=ops.map((s,i)=>{
  if(!s)return
  let [mn,tail='']=s.split(' '), type=s.match(/[bwhjs]/)?.[0]
  return {mn,i,type,parts:tail?tail.split(','):[]}
}).filter(Boolean).sort((a,b)=>Number(!!a.type)-Number(!!b.type))
function instruction(mn,ps) {
  const norm=x=>x.replace(/\s/g,'').toUpperCase().replace('[HLI]','[HL+]').replace('[HLD]','[HL-]')
  if(mn==='JP'&&norm(ps[0])==='[HL]')ps=['HL']
  if(mn==='LDH'&&ps.some(x=>norm(x)==='[C]'))mn='LD'
  if(/^(ADD|ADC|SBC)$/.test(mn)&&ps.length===1)ps.unshift('A')
  if(/^(SUB|AND|XOR|OR|CP)$/.test(mn)&&ps.length===2&&norm(ps[0])==='A')ps.shift()
  if(mn==='STOP'&&ps[0]==='0')ps=[]
  outer: for(const t of templates) {
    if(mn!==t.mn||ps.length!==t.parts.length)continue
    let data
    for(let j=0;j<ps.length;j++) {
      let p=t.parts[j], x=ps[j]
      if(!/[bwhjs]/.test(p)) {if(norm(x)!==p) continue outer}
      else {
        if(p==='SP+s') {
          if(!/^sp\s*[+-]/i.test(x))continue outer
          x=x.slice(2)
        } else if(p[0]==='[') {
          if(!/^\[.+\]$/.test(x))continue outer
          x=x.slice(1,-1)
        } else if(x.startsWith('[')||/^sp\s*[+-]/i.test(x))continue outer
        data=x
      }
    }
    return {...t,data}
  }
  throw Error('invalid instruction '+mn+' '+ps.join(','))
}

function assemble(source,opts={}) {
  const symbols=new Map(), macros=new Map(), lines=[], files=new Map()
  let line=0, global='',pc=0, bank=0
  const name=t=>t[0]==='.'?global+t:t
  const value=s=>expr(s,t=>{
    if(t==='@')return pc
    if(!symbols.has(name(t)))throw Error('unknown symbol '+name(t))
    return symbols.get(name(t))
  })
  const define=(t,v)=>{if(symbols.has(t))throw Error('duplicate '+t);symbols.set(t,v)}
  let rom, used
  try {
    let todo=source.split(/\r?\n/).map((text,i)=>({text:args(text,';')[0],n:i+1,depth:0})).reverse()
    let active=true, cond=[], uniq=0, raw=[]
    while(todo.length) {
      let {text,n,depth}=todo.pop(); line=n
      if(!text) continue
      if(depth>40)throw Error('recursive macro')
      const [_,word,tail='']=/^(\S+)(?:\s+(.+))?$/.exec(text)
      const k=word.toUpperCase()
      if(k==='IF'){ cond.push({active,n});active=active&&!!value(tail);continue }
      if(k==='ELSE') {
        let last=cond.at(-1);if(!last||last.other)throw Error('unexpected ELSE')
        last.other=true;active=last.active&&!active;continue
      }
      if(k==='ENDC'||k==='ENDIF'){if(!cond.length)throw Error('unexpected ENDC');active=cond.pop().active;continue}
      if(!active)continue
      if(k==='INCLUDE'){
        let data=fs.readFileSync(path.resolve(opts.dir||'.',string(tail)),'utf8')
        for(let row of data.split(/\r?\n/).reverse())todo.push({text:args(row,';')[0],n,depth:depth+1})
        continue
      }
      if(k==='MACRO'||/^MACRO$/i.test(tail)) {
        let body=[],key=(k==='MACRO'?tail:word).replace(/:$/,'').toUpperCase()
        while(todo.length&&!/^ENDM$/i.test(todo.at(-1).text))body.push(todo.pop().text)
        if(!todo.pop())throw Error('missing ENDM')
        macros.set(key,body.reverse());continue
      }
      if(macros.has(k)){
        const ps=args(tail), id=++uniq
        for(let b of macros.get(k))todo.push({n,depth:depth+1,text:b.replace(/\\(@|[1-9])/g,(_,a)=>{
          if(a==='@')return '_'+id
          if(ps[a-1]===undefined)throw Error('missing macro argument '+a)
          return ps[a-1]
        }).trim()})
        continue
      }
      let def=/^(?:DEF\s+)?([\w.]+)\s+(?:EQU\s+|=\s*)(.+)$/i.exec(text)
      if(def){define(def[1],value(def[2]));continue}
      raw.push({text,n})
    }
    if(cond.length){line=cond.at(-1).n;throw Error('missing ENDC')}
    let highest=1, ends=new Map()
    for(let item of raw) {
      line=item.n
      let text=item.text, label=/^([a-z_.][\w.]*):{1,2}\s*/i.exec(text)
      if(label){
        if(label[1][0]!=='.')global=label[1]
        define(name(label[1]),pc);text=text.slice(label[0].length)
        if(!text)continue
      }
      const [,cmd,tail='']=/^(\S+)(?:\s+(.+))?$/.exec(text)
      let mn=cmd.toUpperCase(),ps=tail?args(tail):[]
      if(mn==='SECTION'){
        let m=/^ROM([0X])(?:\s*\[(.+)\])?$/i.exec(ps[1])
        if(!m)throw Error('expected SECTION "name", ROM0 or ROMX')
        const bx=ps[2]?.match(/^BANK\s*\[(.+)\]$/i)
        bank=bx?value(bx[1]):+(m[1]!=='0')
        if(bank<0||bank>127||!!bank!==(m[1]!=='0'))throw Error('invalid bank')
        pc=m[2]?value(m[2]):(ends.get(bank)??(bank?16384:0))
        highest=Math.max(bank,highest);continue
      }
      if(mn==='ORG'){pc=value(tail);continue}
      let inst,bytes,size
      if(mn==='DB'||mn==='DW'){
        bytes=ps.flatMap(s=>/^"(?:\\.|[^"])*"$/.test(s)?[...Buffer.from(string(s))]:[s])
        size=bytes.length*(mn==='DW'?2:1)
      } else if(mn==='DS')size=value(ps[0])
      else if(mn==='INCBIN'){
        const file=path.resolve(opts.dir||'.',string(ps[0]))
        if(!files.has(file))files.set(file,fs.readFileSync(file))
        bytes=files.get(file);size=bytes.length
      } else if(mn==='RST')size=1
      else {
        inst=instruction(mn,ps)
        size=inst.i>=256||inst.i===16?2:inst.type==='w'?3:inst.type?2:1
      }
      if(size<0||pc<(bank?16384:0)||pc+size>(bank?32768:16384))throw Error('section outside bank')
      lines.push({pc,bank,line,global,mn,ps,inst,bytes,size})
      pc+=size;ends.set(bank,Math.max(ends.get(bank)||0,pc))
    }
    let code=Math.ceil(Math.log2(highest+1))-1
    rom=Buffer.alloc(32768<<code);used=Buffer.alloc(rom.length)
    for(let l of lines) {
      ;({pc,bank,line,global}=l)
      const {mn,ps,inst,bytes,size}=l
      let index=pc+(bank?bank-1:0)*16384
      function put(v){
        if(used[index])throw Error('overlapping sections')
        used[index]=1;rom[index++]=v
      }
      function range(v,lo,hi){if(v<lo||v>hi)throw Error(v+' out of range '+lo+'..'+hi);return v}
      if(mn==='INCBIN'){for(let b of bytes)put(b)}
      else if(mn==='DB'||mn==='DW'){
        for(let b of bytes){
          let v=typeof b==='number'?b:value(b)
          if(mn==='DW'){put(range(v,-32768,65535));put(v>>8)}
          else put(range(v,-128,255))
          pc+=mn==='DW'?2:1
        }
      } else if(mn==='DS'){
        let v=ps[1]?range(value(ps[1]),-128,255):0
        for(let i=0;i<size;i++)put(v)
      } else if(mn==='RST'){
        let v=range(value(ps[0]),0,56);if(v&7)throw Error('bad RST vector');put(199+v)
      } else {
        if(inst.i>=256)put(203)
        put(inst.i)
        if(inst.i===16)put(0)
        if(inst.type){
          let v=value(inst.data)
          switch(inst.type){
            case 'w': put(range(v,-32768,65535));put(v>>8);break
            case 'j': put(range(v-pc-2,-128,127));break
            case 's': put(range(v,-128,127));break
            case 'h': if(v>=0xff00)v-=0xff00;put(range(v,0,255));break
            default: put(range(v,-128,255))
          }
        }
      }
    }
    if(opts.title)rom.write(opts.title.slice(0,15),0x134,'ascii')
    rom[0x147]=opts.type??(rom[0x147]||(code?1:0));rom[0x148]=code
    if(opts.ram!==undefined)rom[0x149]=opts.ram
    let h=0
    for(let i=0x134;i<=0x14c;i++)h=(h-rom[i]-1)&255
    rom[0x14d]=h;rom[0x14e]=rom[0x14f]=0
    rom.writeUInt16BE(rom.reduce((a,b)=>a+b,0)&65535,0x14e)
    return {rom,symbols:Object.fromEntries(symbols)}
  } catch(e){throw Error((opts.file||'input')+':'+line+': '+e.message)}
}
function build(file,output,opts) {
  let result=assemble(fs.readFileSync(file,'utf8'),{...opts,file,dir:path.dirname(file)})
  fs.writeFileSync(output,result.rom)
  return result
}
module.exports={assemble,build}
if(require.main===module){
  try {build(process.argv[2],process.argv[3]||process.argv[2].replace(/(\.asm)?$/,'.gb'))}
  catch(e){console.error(e.message);process.exitCode=1}
}
