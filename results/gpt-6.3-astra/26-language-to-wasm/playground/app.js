(function(){
  "use strict";
  const $=id=>document.getElementById(id), input=$("input"), example=$("example");
  const canvas=document.querySelector("canvas"), ctx=canvas.getContext("2d",{alpha:false});
  const edits=new Map(), keys=new Set();
  let result,vm,paused=false,selected=0,timer,last=0,fpsStart=0,frames=0,pressed=false;
  const panels=["ast","ir","wat","output"];
  const color=n=>"#"+(n&0xffffff).toString(16).padStart(6,"0");
  const io={
    key:n=>keys.has(n) || n===32 && pressed,
    rect(x,y,w,h,c){ctx.fillStyle=color(c);ctx.fillRect(x,y,w,h);},
    disk(x,y,r,c){ctx.fillStyle=color(c);ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,Math.PI*2);ctx.fill();},
    label(text,x,y,px,c){
      ctx.font="bold "+Math.max(1,px)+"px Menlo, monospace";ctx.fillStyle=color(c);
      ctx.textBaseline="top";ctx.fillText(text,x,y);
    }
  };
  function element(tag,text,cls){
    const e=document.createElement(tag);
    if(cls)e.className=cls;if(text!==undefined)e.textContent=text;
    return e;
  }
  function paint(errors=[]){
    const src=input.value,lines=src.split("\n"),tokens=Flint.lex(src,()=>{});
    const map=new Map();
    tokens.forEach((t,i)=>{
      let cls="";
      if(t.kind==="keyword")cls="kw";
      if(t.kind==="string")cls="lit";
      if(t.kind==="number")cls="num";
      if(t.kind==="id") cls=/^[A-Z]/.test(t.text)?"type":tokens[i+1]?.text==="("?"func":"";
      const row=t.at.line;
      if(!map.has(row))map.set(row,[]);
      map.get(row).push([t,cls]);
    });
    const mirror=document.createDocumentFragment(),gutter=document.createDocumentFragment();
    const bad=new Set(errors.map(e=>e.at.line));
    lines.forEach((s,i)=>{
      const row=element("div"), n=i+1;
      let pos=0;
      for(const [t,cls] of map.get(n)||[]){
        const start=t.at.col-1;
        row.append(s.slice(pos,start),element("span",t.text,cls));pos=start+t.text.length;
      }
      row.append(element("span",s.slice(pos),"comment"));
      if(bad.has(n))row.classList.add("err");
      mirror.append(row);
      const g=element("div",String(n));g.dataset.line=n;gutter.append(g);
    });
    $("mirror").replaceChildren(mirror);$("gutter").replaceChildren(gutter);sync();
  }
  function sync(){
    $("mirror").style.transform="translate("+(-input.scrollLeft)+"px,"+(-input.scrollTop)+"px)";
    $("gutter").style.transform="translateY("+(-input.scrollTop)+"px)";
  }
  function rowOf(text,line,cls){
    const row=element("div",undefined,cls);
    if(line)row.dataset.line=line;
    row.append(element("span",line||""),document.createTextNode(text));
    return row;
  }
  function fill(id,rows){
    const pane=$(id);
    pane.replaceChildren(...rows.map(r=>rowOf(r.text,r.line,/^\s*(?:fn |Function |Struct |Enum |\(func |\(export |\(module|hoist )/.test(r.text)?"def":"")));
    pane.scrollTop=0;pane.scrollLeft=0;
  }
  function output(text,line,err=false){
    const pane=$("output");
    if(pane.childElementCount>=250)pane.firstChild.remove();
    const row=rowOf(text,line,err?"error":"");
    if(line===selected)row.classList.add("active");
    pane.append(row);pane.scrollTop=pane.scrollHeight;
  }
  function select(n,origin,col=1,scroll=true){
    selected=n;$("cursor").textContent="Ln "+n+"   Col "+col;
    document.querySelectorAll(".active").forEach(r=>r.classList.remove("active"));
    for(const id of ["mirror","gutter"]) $(id).children[n-1]?.classList.add("active");
    if(origin!=="source"){
      const pos=input.value.split("\n").slice(0,n-1).reduce((sum,s)=>sum+s.length+1,0)+col-1;
      input.setSelectionRange(pos,pos);
    }
    if(origin!=="source" && scroll){
      const top=12+(n-1)*22;
      input.scrollTop=top-input.clientHeight*.38;
      input.scrollLeft=0;sync();
    }
    for(const id of panels){
      const pane=$(id),rows=pane.querySelectorAll('[data-line="'+n+'"]');
      rows.forEach(r=>r.classList.add("active"));
      if(scroll && rows.length && id!==origin){
        const top=rows[0].getBoundingClientRect().top-pane.getBoundingClientRect().top;
        if(top<0 || top>pane.clientHeight-28) pane.scrollTop+=top-pane.clientHeight*.3;
        pane.scrollLeft=0;
      }
    }
  }
  function cursor(scroll=true){
    const lines=input.value.slice(0,input.selectionStart).split("\n");
    select(lines.length,"source",lines.at(-1).length+1,scroll);
  }
  for(const id of [...panels,"gutter"]) $(id).addEventListener("click",e=>{
    const row=e.target.closest("[data-line]");
    if(row)select(+row.dataset.line,id);
  });
  input.addEventListener("scroll",sync);
  input.addEventListener("click",()=>cursor());
  input.addEventListener("keyup",e=>{if(!e.ctrlKey && !e.metaKey)cursor();});
  input.addEventListener("keydown",e=>{
    if(e.key==="Tab"){
      e.preventDefault();input.setRangeText("  ",input.selectionStart,input.selectionEnd,"end");
      input.dispatchEvent(new Event("input"));
    }
  });
  input.addEventListener("input",()=>{
    clearTimeout(timer);edits.set(example.value,input.value);
    paint();cursor(false);
    $("status").textContent="편집 중";$("downloadBtn").disabled=true;
    timer=setTimeout(()=>build(false),550);
  });
  function status(text,err=false){
    $("status").textContent=text;$("status").classList.toggle("failed",err);
  }
  function meter(){
    $("heap").textContent="Heap "+(vm?vm.stats.live.toLocaleString():"0")+" B";
    $("gc").textContent="GC "+(vm?vm.stats.collections:"0");
  }
  function fail(error){
    status("실행 오류",true);
    output(error.message,Number(/^(\d+)행/.exec(error.message)?.[1])||0,true);
    vm=null;$("pauseBtn").disabled=true;
    $("fps").textContent="";meter();
  }
  function pause(stop){
    paused=stop;last=0;frames=0;fpsStart=0;
    $("pauseBtn").querySelector("use").setAttribute("href",paused?"#play":"#pause");
    $("pauseBtn").title=paused?"다시 재생":"일시 정지";
    $("pauseBtn").setAttribute("aria-label",$("pauseBtn").title);
    $("fps").textContent=paused?"PAUSED":"";
  }
  function build(initial=false){
    clearTimeout(timer);vm=null;result=null;pause(false);
    keys.clear();pressed=false;
    $("output").replaceChildren();$("size").textContent="";$("passes").textContent="";
    $("pauseBtn").disabled=$("downloadBtn").disabled=true;
    canvas.hidden=true;$("empty").hidden=false;$("instruction").hidden=true;
    $("gameInfo").textContent=example.value;
    for(const id of panels)fill(id,[]);
    meter();
    try{
      const start=performance.now();
      result=Flint.compile(input.value,{optimize:$("optimize").checked,guard:true});
      const module=result.bytes?new WebAssembly.Module(result.bytes):null;
      const ms=performance.now()-start;
      paint(result.errors);
      fill("ast",Flint.tree(result.ast||[]));
      if(result.errors.length){
        status("컴파일 오류 "+result.errors.length+"개",true);
        for(const e of result.errors)output(Flint.diagnostics(input.value,[e]),e.at.line,true);
        $("output").scrollTop=0;
        select(result.errors[0].at.line,initial?"output":"source");return;
      }
      $("size").textContent=result.bytes.length.toLocaleString()+" B  ·  "+ms.toFixed(1)+" ms";
      const stats=result.ir.stats;
      $("passes").textContent=$("optimize").checked?
        "상수 접기 "+stats.fold+"    인라인 "+stats.inline+"    제거 "+stats.dead+"    루프 이동 "+stats.hoist:"최적화 꺼짐";
      fill("ir",Flint.listing(result.ir));fill("wat",result.wat);
      $("downloadBtn").disabled=false;
      let printed=0;
      const print=(s,n)=>{if(++printed<=250)output(s,n);else if(printed===251)output("출력 250줄 제한",0);};
      vm=Flint.instantiate(module,{io,print,stress:$("stress").checked,outputLimit:0,fuel:150000});
      status("컴파일 완료");
      const value=vm.main();
      if(!printed && !vm.frame){
        const t=result.ir.functions.get("main");
        output(t.result.name==="Int"?"return "+value:"실행 완료",t.at.line);
      }
      if(vm.frame){
        $("pauseBtn").disabled=false;
        canvas.hidden=false;$("empty").hidden=true;
        const game=example.value==="relay.flint";
        $("gameInfo").textContent=game?"Neon Relay":example.value;
        $("instruction").hidden=!game;
        vm.frame();
      }
      meter();
      if(initial){
        const n=example.value==="relay.flint"?10:result.ir.functions.get("main").at.line;
        select(n,"initial");
        input.scrollTop=0;sync();
      }else cursor();
    } catch(e){fail(e);}
  }
  function update(time){
    if(vm?.frame && !paused){
      if(!fpsStart)fpsStart=time;
      const step=1000/60;
      if(!last || time-last>=step-.6){
        last=!last || time-last>2*step?time:last+step;
        try{vm.frame();frames++;}catch(e){fail(e);}
      }
      if(time-fpsStart>=750){
        $("fps").textContent=Math.round(frames*1000/(time-fpsStart))+" FPS";
        frames=0;fpsStart=time;meter();
      }
    }
    requestAnimationFrame(update);
  }
  $("run").onclick=()=>{build();$("run").blur();};
  $("restore").onclick=()=>{edits.delete(example.value);load();};
  $("clear").onclick=()=>$("output").replaceChildren();
  $("pauseBtn").onclick=()=>{pause(!paused);$("pauseBtn").blur();};
  $("downloadBtn").onclick=()=>{
    const link=element("a");
    link.href=URL.createObjectURL(new Blob([result.bytes],{type:"application/wasm"}));
    link.download=example.value.replace(/flint$/,"wasm");link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  for(const id of ["optimize","stress"])$(id).onchange=()=>{$(id).blur();build();};
  function load(){
    input.value=edits.get(example.value)??samples[example.value];
    input.scrollTop=0;input.scrollLeft=0;build(true);example.blur();
  }
  for(const name of Object.keys(samples))example.add(new Option(name,name));
  example.onchange=load;
  function enlarge(panel){
    const expanded=panel.classList.toggle("full"),btn=panel.querySelector("button");
    btn.title=expanded?"축소 (Esc)":"확대";
    btn.setAttribute("aria-label",btn.title);
    btn.querySelector("use").setAttribute("href",expanded?"#close":"#expand");
  }
  document.querySelectorAll(".stages h2").forEach(h=>{
    const btn=element("button",undefined,"square");
    btn.innerHTML='<svg class="icon"><use href="#expand"/></svg>';
    btn.title="확대";btn.setAttribute("aria-label",btn.title);
    btn.onclick=()=>enlarge(h.parentNode);h.append(btn);
  });
  window.addEventListener("keydown",e=>{
    if(e.key==="Escape"){
      const full=document.querySelector(".full");
      if(full)enlarge(full);else input.blur();
    }
    if((e.ctrlKey || e.metaKey) && e.key==="Enter"){e.preventDefault();input.blur();build();return;}
    if(e.target.matches("textarea,select,input,button"))return;
    if([32,37,38,39,40].includes(e.keyCode))e.preventDefault();
    keys.add(e.keyCode);
  });
  window.addEventListener("keyup",e=>keys.delete(e.keyCode));
  window.addEventListener("blur",()=>{keys.clear();pressed=false;});
  canvas.addEventListener("pointerdown",e=>{pressed=true;canvas.setPointerCapture(e.pointerId);canvas.focus();});
  canvas.addEventListener("lostpointercapture",()=>pressed=false);
  load();requestAnimationFrame(update);
})();
