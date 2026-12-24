// Local smoke test. Chrome gets its own temporary profile and a private pipe.
// No web server, network debugger or external test framework is needed.
"use strict";
const fs=require("node:fs"),path=require("node:path"),{spawn}=require("node:child_process");
const {pathToFileURL}=require("node:url");
const chrome=[process.env.CHROME,"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/chromium","/usr/bin/google-chrome"].find(p=>p && fs.existsSync(p));
if(!chrome){console.log("Chrome unavailable · skipped browser smoke test");process.exit(0);}
const dir=fs.mkdtempSync(path.resolve(".flint-chrome-"));
const child=spawn(chrome,["--headless","--no-first-run","--no-default-browser-check",
  "--disable-background-networking","--disable-component-update","--disable-sync",
  "--user-data-dir="+dir,"--remote-debugging-pipe","--window-size=1440,900","about:blank"],
  {stdio:["ignore","ignore","ignore","pipe","pipe"]});
const pending=new Map();
let seq=0,buffer="";
child.stdio[4].setEncoding("utf8");
child.stdio[4].on("data",data=>{
  buffer+=data;
  let n;
  while((n=buffer.indexOf("\0"))!==-1){
    const msg=JSON.parse(buffer.slice(0,n));buffer=buffer.slice(n+1);
    const task=pending.get(msg.id);
    if(task){
      pending.delete(msg.id);
      if(msg.error)task.reject(Error(msg.error.message));else task.resolve(msg.result);
    }
  }
});
function send(method,params={},sessionId){
  return new Promise((resolve,reject)=>{
    const id=++seq;
    pending.set(id,{resolve,reject});
    child.stdio[3].write(JSON.stringify({id,method,params,sessionId})+"\0");
  });
}
const timeout=setTimeout(()=>{console.error("Chrome test timeout");process.exitCode=1;child.kill();},20000);
child.on("exit",code=>{
  clearTimeout(timeout);
  if(code)process.exitCode=1;
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});
});
async function exercise(){
  const $=id=>document.getElementById(id);
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const change=name=>{$("example").value=name;$("example").dispatchEvent(new Event("change"));};
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  check(location.protocol==="file:" && !document.querySelector("canvas").hidden,"file launch");
  check(!$("status").classList.contains("failed"),$("status").innerText);
  check($("output").textContent.includes("Neon Relay"),"game output");
  const linked=n=>["ast","ir","wat","output"].every(id=>$(id).querySelector('.active[data-line="'+n+'"]'));
  check(linked(10),"default mapping");
  $("output").lastChild.click();check(linked(11),"output → source → WAT");
  $("ast").querySelector('[data-line="10"]').click();check(linked(10),"AST → IR");
  await delay(2450);
  const fps=$("fps").textContent;
  check(parseInt(fps)>0,"no animation frames");
  $("pauseBtn").click();check($("fps").textContent==="PAUSED","pause");$("pauseBtn").click();
  document.body.dispatchEvent(new KeyboardEvent("keydown",{keyCode:32,bubbles:true}));
  await delay(150);
  document.body.dispatchEvent(new KeyboardEvent("keyup",{keyCode:32,bubbles:true}));
  check($("output").textContent.includes("Flight started"),"key control");
  change("loot.flint");
  $("stress").click();$("optimize").click();
  check($("output").textContent.includes("Found 3 Ruby"),"example");
  check($("gc").textContent==="GC 10","stress");
  change("missing.flint");
  check($("output").childElementCount===2 && $("downloadBtn").disabled,"diagnostics");
  $("input").value='fn main(){ print("edit"); }';$("run").click();
  check($("output").textContent.includes("edit"),"edit and run");
  $("input").value="fn main(){ while true {} }";$("run").click();
  check($("output").textContent.includes("실행 한도"),"loop guard");
  return fps;
}
(async()=>{
  const {targetInfos}=await send("Target.getTargets");
  const targetId=targetInfos.find(t=>t.type==="page").targetId;
  const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true});
  const evaluate=expression=>send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true},sessionId);
  await send("Page.navigate",{url:pathToFileURL(path.resolve("playground/index.html")).href},sessionId);
  for(let i=0;i<100;i++){
    await new Promise(r=>setTimeout(r,40));
    if((await evaluate('location.protocol==="file:" && document.readyState==="complete"')).result.value)break;
  }
  const {result,exceptionDetails}=await evaluate("("+exercise.toString()+")()");
  if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text);
  await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true},sessionId);
  const layout=await evaluate('[innerWidth,document.documentElement.scrollWidth,document.querySelector("main").getBoundingClientRect().width]');
  const [viewport,width,main]=layout.result.value;
  if(viewport!==390 || width>viewport || main>viewport)throw Error("mobile overflow "+[viewport,width,main]);
  console.log("Chrome file:// · linked panes, input, diagnostics, GC, guard, 390px layout ✓ · HUD sample "+result.value);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>send("Browser.close").catch(()=>child.kill()));
