// Flint front end. Locations refer to the original UTF-16 editor offsets.
(function (F) {
  "use strict";
  const keywords = new Set("fn struct enum if else let while return match true false".split(" "));
  const prec = {"||":1, "&&":2, "==":3, "!=":3, "<":4, ">":4, "<=":4, ">=":4,
                "+":5, "-":5, "*":6, "/":6, "%":6};

  function lex(src, error) {
    const out = [];
    let pos = 0, line = 1, col = 1;
    function advance() {
      if (src[pos++] === "\n") { line++; col = 1; } else col++;
    }
    while (pos < src.length) {
      const at = {line, col, pos}, c = src[pos];
      if (/\s/.test(c)) { advance(); continue; }
      if (src.startsWith("//",pos)) {
        while (pos < src.length && src[pos] !== "\n") advance();
        continue;
      }
      let kind = "symbol", value;
      if (/[A-Za-z_]/.test(c)) {
        do advance(); while (pos < src.length && /[A-Za-z0-9_]/.test(src[pos]));
        kind = keywords.has(src.slice(at.pos,pos)) ? "keyword" : "id";
      } else if (/[0-9]/.test(c)) {
        const hex = /^0[xX][\da-fA-F]/.test(src.slice(pos,pos+3));
        if (hex) { advance(); advance(); }
        const digits = hex ? /[\da-fA-F]/ : /[0-9]/;
        do advance(); while (pos < src.length && digits.test(src[pos]));
        kind = "number";
        const n = Number(src.slice(at.pos,pos));
        if (n > 0xffffffff) error(at,"정수 범위를 넘었어요","32비트 안에 들어오는 수를 쓰세요.");
        value = n|0;
      } else if (c === '"') {
        advance();
        while (pos < src.length && src[pos] !== "\n" && src[pos] !== '"') {
          if (src[pos] === "\\" && pos+1 < src.length && src[pos+1] !== "\n") advance();
          advance();
        }
        if (src[pos] === '"') advance();
        try { value = JSON.parse(src.slice(at.pos,pos)); }
        catch { error(at,"잘못된 문자열이에요",'큰따옴표와 이스케이프(\\n, \\")를 확인하세요.'); value=""; }
        kind = "string";
      } else {
        if (["->","=>","==","!=","<=",">=","&&","||"].includes(src.slice(pos,pos+2))) advance();
        else if (!"(){}[]<>,;:.+-*/%!=".includes(c)) {
          error(at,"알 수 없는 문자 "+c,"문자를 지우거나 문자열 안에 넣으세요.");
          advance(); continue;
        }
        advance();
      }
      out.push({kind,text:src.slice(at.pos,pos),at,value});
    }
    out.push({kind:"end",text:"<eof>",at:{line,col,pos}});
    return out;
  }

  function parse(src,error) {
    const tokens = lex(src,error), failed = {};
    let i=0;
    const peek = () => tokens[i], is = s => peek().text === s;
    function take(s) { if (is(s)) { i++; return true; } return false; }
    function fail(msg,hint) { error(peek().at,msg,hint); throw failed; }
    function want(s) {
      // A type annotation can end immediately before an assignment.
      if (s===">" && is(">=")) {
        const at=peek().at;
        tokens.splice(i,1,{kind:"symbol",text:">",at},
          {kind:"symbol",text:"=",at:{line:at.line,col:at.col+1,pos:at.pos+1}});
      }
      if (!take(s)) fail("'"+s+"'이 필요해요","'"+peek().text+"' 앞에 '"+s+"'을 넣으세요."); }
    function name() {
      if (peek().kind !== "id") fail("이름이 필요해요","영문자나 _로 시작하는 이름을 쓰세요.");
      return tokens[i++].text;
    }
    function list(end,read) {
      const items=[];
      if (!is(end)) do { items.push(read()); } while (take(",") && !is(end));
      want(end); return items;
    }
    function type() {
      const at = peek().at;
      if (take("[")) { const item=type(); want("]"); return {name:"Array",args:[item],at}; }
      if (take("fn")) {
        want("("); const args=list(")",type); want("->"); args.push(type());
        return {name:"fn",args,at};
      }
      const id=name();
      return {name:id,args:take("<") ? list(">",type) : [],at};
    }
    const param = () => {
      const at=peek().at,id=name(); want(":"); return {at,id,type:type()};
    };
    function body() {
      want("("); const params=list(")",param);
      const result=take("->") ? type() : {name:"Unit",args:[],at:peek().at};
      return {params,result,body:block()};
    }
    function atom() {
      const {kind,at,value,text}=peek();
      if (take("-") || take("!")) return {k:"Unary",at,operator:text,x:expr(7)};
      if (take("(")) { const x=expr(); want(")"); return x; }
      if (take("[")) return {k:"Array",at,items:list("]",expr)};
      if (take("fn")) return {k:"Lambda",at,...body()};
      if (take("match")) {
        const x=expr(); want("{");
        const arms=list("}",()=>{
          const at=peek().at,id=name();
          const names=take("(") ? list(")",name) : [];
          want("=>"); return {at,id,names,x:expr()};
        });
        return {k:"Match",at,x,arms};
      }
      if (kind==="number" || kind==="string") {
        i++; return {k:kind==="number"?"Int":"Str",at,value};
      }
      if (take("true") || take("false")) return {k:"Bool",at,value:text==="true"};
      if (kind==="id") return {k:"Name",at,id:name()};
      fail("표현식이 필요해요","값이나 변수, 함수 호출을 넣으세요.");
    }
    function expr(min=1) {
      let x=atom();
      while (true) {
        const at=peek().at;
        if (take("(")) x={k:"Call",at:x.at,x,items:list(")",expr)};
        else if (take(".")) x={k:"Field",at,id:name(),x};
        else if (take("[")) { const index=expr(); want("]"); x={k:"Index",at,x,index}; }
        else if (Object.hasOwn(prec,peek().text) && prec[peek().text]>=min) {
          const op=tokens[i++].text;
          x={k:"Binary",at,operator:op,x,y:expr(prec[op]+1)};
        } else break;
      }
      return x;
    }
    function statement() {
      const at=peek().at;
      if (take("let")) {
        const id=name(), annotation=take(":") ? type() : null;
        want("="); const x=expr(); want(";"); return {k:"Let",at,id,annotation,x};
      }
      if (take("return")) {
        const x=is(";")?null:expr(); want(";"); return {k:"Return",at,x};
      }
      if (take("if")) {
        const x=expr(), yes=block(), no=take("else")?(is("if")?[statement()]:block()):[];
        return {k:"If",at,x,yes,no};
      }
      if (take("while")) { const x=expr(); return {k:"While",at,x,body:block()}; }
      const x=expr(), y=take("=")?expr():null;
      want(";"); return {k:y?"Set":"Eval",at,x,y};
    }
    function recover(start,inner) {
      if (i===start && peek().kind!=="end") i++;
      while (peek().kind!=="end") {
        if (is("fn") || is("struct") || is("enum")) break;
        if (inner && (is("}") || is("let") || is("return") || is("if") || is("while"))) break;
        if (inner && take(";")) break;
        if (peek().kind!=="end") i++;
      }
    }
    function block() {
      want("{"); const body=[];
      while (!is("}") && peek().kind!=="end") {
        const start=i;
        try { body.push(statement()); }
        catch(e) { if(e!==failed) throw e; recover(start,true); }
      }
      want("}"); return body;
    }
    function decl() {
      const at=peek().at, k=peek().text;
      if (!take("fn") && !take("struct") && !take("enum"))
        fail("선언이 필요해요","fn, struct, enum 중 하나로 시작하세요.");
      const id=name(), generics=take("<")?list(">",name):[];
      if(k==="fn") return {k,id,at,generics,...body()};
      want("{");
      const fields=list("}", k==="struct"?param:()=>{
        const at=peek().at,id=name(); return {id,at,types:take("(")?list(")",type):[]};
      });
      return {k,id,at,generics,fields};
    }
    const ast=[];
    while(peek().kind!=="end") {
      const start=i;
      try { ast.push(decl()); } catch(e) { if(e!==failed) throw e; recover(start,false); }
    }
    return {ast,tokens};
  }
  F.lex=lex; F.parse=parse;
})(globalThis.Flint = {});
