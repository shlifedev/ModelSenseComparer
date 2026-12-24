'use strict';
const $=q=>document.querySelector(q);
const icons={
  check:'<path d="m9 12 2 2 5-5"/><path d="M12 2 3.5 5.5V11c0 5.5 4.6 9.1 8.5 11 3.9-1.9 8.5-5.5 8.5-11V5.5Z"/>',
  pause:'<path d="M8.5 5v14m7-14v14" stroke-width="3"/>',
  play:'<path d="m6 4 13 8-13 8z" fill="currentColor"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4"/>',
  reset:'<path d="M3.5 4.5V10H9m-5.5 0a8.6 8.6 0 1 1 .6 5.9"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  collapse:'<path d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5"/>',
  move:'<path d="M12 2v20m-4-4 4 4 4-4M8 6l4-4 4 4M2 12h20m-4-4 4 4-4 4M6 8l-4 4 4 4"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  sphere:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(-40 12 12)"/>',
  camera:'<path d="M9 4h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3Z"/><circle cx="12" cy="13" r="3.9"/>',
  sun:'<circle cx="12" cy="12" r="4.3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.2 2.2m11.2 11.2 2.2 2.2M4.2 19.8l2.2-2.2M17.6 6.4l2.2-2.2"/>',
  filter:'<path d="m9 5 2 6 6 2-6 2-2 6-2-6-6-2 6-2Zm9-3 1 3 3 1-3 1-1 3-1-3-3-1 3-1Zm1 14v5m-2.5-2.5h5"/>',
  left:'<path d="M21 12H3m8 8-8-8 8-8"/>'
};
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>'}
document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const params=new URLSearchParams(location.search);
const scenes=[null,
  ['코넬 박스','유리 · 금 · 은',['glassRough','유리 거칠기',0,1,.005,'']],
  ['프리즘','N-SF11',['angle','입사각',53.5,64,.1,'°']],
  ['비눗방울','비누막 · 기름막',['thickness','막 두께',80,1250,5,' nm']],
  ['다이아몬드','브릴리언트 컷',['dispersion','분산 배율',0,4,.05,'×']],
  ['트레포일','삼각형 110,592개',['polish','금속 반사율',.08,1,.01,'×']]
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// The plot is the illuminant SPD. Hue identifies the wavelength axis only.
function plot(temp) {
  const canvas=$('#spd'),ctx=canvas.getContext('2d'),{width:w,height:h}=canvas;
  ctx.clearRect(0,0,w,h);
  const spd=Array.from({length:90},(_,i)=>planck(380+340*i/89,temp));
  const peak=Math.max(...spd);
  const gradient=ctx.createLinearGradient(0,0,w,0);
  const colors=['#7139dd','#5650fe','#287dff','#0fbae1','#22cba8','#73ca45','#c5d233','#ffd342','#ff9236','#fd5f3c','#ee4154'];
  colors.forEach((s,i)=>gradient.addColorStop(i/(colors.length-1),s));
  ctx.fillStyle=gradient;
  spd.forEach((s,i)=>{const y=h*s/peak;ctx.fillRect(i*w/90,h-y,w/90*.73,y)});
}
function studio(){
  const canvas=$('#view'),viewport=$('#viewport'),r=new Renderer(canvas),gl=r.gl;
  let settings,paused=false,dirty=true,redraw=true,motionEnd=0,small=false,fence=null;
  let fieldVersion=0,worker=null,lastField=incidence+'-5900',pending;
  let dragging=false,previousTime=0,slow=false;
  function invalidate(moving=false){
    if(moving){
      motionEnd=performance.now()+170;
      viewport.classList.add('learned');
    }
    dirty=true;
  }
  function updateBeam(){
    const id=++fieldVersion,angle=settings.angle,temp=settings.temperature,key=angle+'-'+temp;
    clearTimeout(pending);
    if(key===lastField)return;
    if(!worker){
      const source='const rad=Math.PI/180,cie='+JSON.stringify(Array.from(cie))+',incidence='+incidence+',apex='+JSON.stringify(apex)+',inNormal='+JSON.stringify(inNormal)+',outNormal='+JSON.stringify(outNormal)+';\n'
       +[add,sub,mul,dot,transmit,sf11,beamPath,planck,beamField].map(fn=>'const '+fn.name+'='+fn.toString()+';').join('\n')
       +'onmessage=({data:{id,angle,temp,key}})=>{const f=beamField(angle,temp);postMessage({...f,id,key},[f.data.buffer])};';
      const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
      worker=new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage=({data:{id,key,data,w,h}})=>{
        if(id!==fieldVersion||settings.scene!==2)return;
        gl.deleteTexture(r.beams);r.beams=r.texture(w,h,data,r.linear);
        lastField=key;invalidate();
      };
      worker.onerror=e=>showError(new Error(e.message));
    }
    pending=setTimeout(()=>worker.postMessage({id,angle,temp,key}),55);
  }
  function param(section,spec){
    const [key,name,min,max,step,suffix]=spec;
    const label=document.createElement('label');
    label.className='param';
    label.innerHTML='<span>'+name+'</span><output for="'+key+'"></output><input id="'+key+'" type="range" aria-label="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'">';
    const input=label.querySelector('input'),output=label.querySelector('output');
    function print(){
      const v=Number(input.value);
      input.style.setProperty('--pct',(100*(v-min)/(max-min))+'%');
      output.value=v.toFixed(String(step).split('.')[1]?.length||0)+suffix;
    }
    if(key==='focus')label.title='조리개 반경을 키우면 초점 거리 차이가 보여요.';
    input.value=settings[key];print();
    input.oninput=()=>{
      settings[key]=Number(input.value);
      print();
      if(key==='temperature')plot(settings.temperature);
      if(settings.scene===2&&(key==='angle'||key==='temperature'))updateBeam();
      invalidate(true);
    };
    section.append(label);
  }
  function controls(){
    const id=settings.scene,[name,material,special]=scenes[id];
    $('#name').textContent=name;$('#material').textContent=material;
    $('#index').textContent='SCENE 0'+id+' / 05';
    for(const id of ['surface','lighting','camera'])$('#'+id).replaceChildren();
    param($('#surface'),['rough',id===1?'금속 거칠기':'표면 거칠기',0,1,.001,'']);
    param($('#surface'),special);
    param($('#lighting'),['power','광원 세기',.02,4,.01,'×']);
    param($('#lighting'),['temperature','색온도',2500,10000,50,' K']);
    param($('#camera'),['focus','초점 거리',.5,18,.01,' m']);
    param($('#camera'),['aperture','조리개 반경',0,.3,.001,' m']);
    plot(settings.temperature);
    $('#clean').checked=settings.clean;
  }
  function select(id){
    settings=preset(id);r.load(id);
    if(id===2)updateBeam();
    controls();
    $('#scenes').querySelectorAll('button').forEach((btn,k)=>{
      btn.classList.toggle('current',id===k+1);
      btn.setAttribute('aria-pressed',String(id===k+1));
    });
    if(params.get('scene')!==String(id)){
      params.set('scene',id);
      try{history.replaceState(null,'','?'+params.toString())}catch{}
    }
    $('#open-verify').href='?verify=1&scene='+id;
    motionEnd=0;slow=false;invalidate();
  }
  for(let id=1;id<=5;id++){
    const button=document.createElement('button');button.className='thumb';
    button.innerHTML='<img alt="" src="thumbs/'+id+'.jpg"><span><small>0'+id+'</small>'+scenes[id][0]+'</span>';
    button.onclick=()=>select(id);
    button.title=scenes[id][0]+' ('+id+')';
    $('#scenes').append(button);
  }
  $('#reset').onclick=()=>select(settings.scene);
  $('#recenter').onclick=()=>{
    const {pitch,yaw,distance}=defaults[settings.scene];
    Object.assign(settings,{pitch,yaw,distance});invalidate();
  };
  $('#pause').onclick=()=>{
    paused=!paused;
    document.body.classList.toggle('paused',paused);
    $('#pause i').innerHTML=icon(paused?'play':'pause');
    $('#pause').title=paused?'계속 렌더링 (Space)':'일시 정지 (Space)';
    $('#pause').setAttribute('aria-label',$('#pause').title);
  };
  $('#save').onclick=()=>{
    const a=document.createElement('a');
    a.download='Spectra-0'+settings.scene+'-'+r.frame+'spp.png';
    a.href=canvas.toDataURL('image/png');a.click();
  };
  $('#expand').onclick=()=>{
    const full=document.body.classList.toggle('expanded');
    $('#expand i').innerHTML=icon(full?'collapse':'expand');
    $('#expand').title=full?'원래 크기 (Esc)':'화면 확대 (F)';
    $('#expand').setAttribute('aria-label',$('#expand').title);invalidate();
  };
  $('#clean').onchange=e=>{settings.clean=e.target.checked;redraw=true};
  const pointers=new Map();
  function span(){return Math.hypot(...sub(...pointers.values()))}
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    dragging=true;
  };
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const [x,y]=pointers.get(e.pointerId);
    const before=pointers.size===2?span():0;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(before)settings.distance=clamp(settings.distance*before/Math.max(1,span()),2.7,15);
    else{
      const cornell=settings.scene===1,limit=cornell?.3:Math.PI/2-.04;
      settings.yaw-=(e.clientX-x)*.005;
      if(cornell)settings.yaw=clamp(settings.yaw,-.445,.445);
      settings.pitch=clamp(settings.pitch+(e.clientY-y)*.004,-.17,limit);
    }
    invalidate(true);
  };
  canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);dragging=pointers.size>0};
  canvas.onwheel=e=>{
    e.preventDefault();
    const scaled=e.deltaY*(e.deltaMode?16:1);
    settings.distance=clamp(settings.distance*Math.exp(clamp(scaled*.001,-.22,.22)),2.7,15);
    invalidate(true);
  };
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
    const key=e.key.toLowerCase();
    if(key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();$('#pause').click()}
    if(key==='r')$('#recenter').click();
    if(key==='f'||(key==='escape'&&document.body.classList.contains('expanded')))$('#expand').click();
    if(/^[1-5]$/.test(key))select(+key);
  });
  new ResizeObserver(()=>invalidate()).observe(viewport);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();showError(Error('그래픽 컨텍스트를 복구하는 중이에요.'))});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  function render(now){
    requestAnimationFrame(render);
    if(document.hidden||gl.isContextLost())return;
    if(fence){
      if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return;
      gl.deleteSync(fence);fence=null;
      if(now-previousTime>220&&r.frame>1)slow=true;
    }
    const moving=dragging||now<motionEnd;
    if(moving!==small){small=moving;dirty=true;viewport.classList.toggle('interacting',small)}
    if((paused||moving)&&!dirty&&!redraw)return;
    const w=viewport.clientWidth,h=viewport.clientHeight;
    const pixels=small?(slow?52000:142000):(slow?480000:1540000);
    const scale=Math.min(devicePixelRatio,Math.sqrt(pixels/(w*h)));
    const W=Math.max(2,Math.round(w*scale)),H=Math.max(2,Math.round(h*scale));
    if(dirty){
      r.resize(W,H);r.frame=0;dirty=false;
    }
    if(!paused||!r.frame){
      const count=small?(slow?2:5):1;
      for(let i=0;i<count;i++)r.step(settings);
    }
    r.present(small?{...settings,clean:true}:settings);
    $('#spp').textContent=r.frame.toLocaleString()+' spp';
    $('#resolution').textContent=r.w+' × '+r.h;
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();previousTime=now;redraw=false;
  }
  const choice=Number(params.get('scene'));
  select([1,2,3,4,5].includes(choice)?choice:2);
  requestAnimationFrame(render);
}
function showError(err){$('#error').hidden=false;$('#error').textContent=err.message;console.error(err)}
if(params.get('verify')==='1'){
  $('.back').href='?scene='+(Number(params.get('scene'))||2);
  verify();
}else{
  try{studio()}catch(err){showError(err)}
}
