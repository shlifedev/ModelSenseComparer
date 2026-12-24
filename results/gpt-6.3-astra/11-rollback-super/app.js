'use strict';
(()=>{
  const $=selector=>document.querySelector(selector);
  const params=new URLSearchParams(location.search);
  const verifying=params.get('verify')==='1';
  const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
  const pictures={
    R:'M0 0H16L20 4V14L16 18L21 29H13L9 19H7V29H0ZM7 6V13H13V6Z',
    O:'M4 0H16L20 4V25L16 29H4L0 25V4ZM7 6V23H13V6Z',
    L:'M0 0H7V23H18V29H0Z',
    B:'M0 0H16L20 4V12L17 14L20 17V25L16 29H0ZM7 6V12H13V6ZM7 17V23H13V17Z',
    A:'M4 0H17L21 29H14L13 23H8L7 29H0ZM10 6L8 17H13L11 6Z',
    C:'M4 0H16L20 4V11H13V6H7V23H13V18H20V25L16 29H4L0 25V4Z',
    K:'M0 0H7V11H9L14 0H22L15 14L22 29H14L9 18H7V29H0Z',
    U:'M0 0H7V23H13V0H20V25L16 29H4L0 25Z',
    S:'M4 0H16L20 4V9H13V6H7V11L17 13L20 16V25L16 29H4L0 25V20H7V23H13V18L3 16L0 13V4Z',
    H:'M0 0H7V11H13V0H20V29H13V17H7V29H0Z'
  };
  function logo(){
    let x=48;
    const paths=[...'ROLLBACK RUSH'].map((v,j)=>{
      if(v===' '){x+=7;return ''}
      const path='<path transform="translate('+x+' 5)" fill="'+(j>8?'#ffe44b':'#f5f6ff')+'" d="'+pictures[v]+'"/>';
      x+=v==='L'?20:23;return path;
    }).join('');
    $('#brand').innerHTML='<g transform="translate(10 0) skewX(-13)" fill-rule="evenodd"><path fill="#ffe44b" d="M0 3H42L31 15H43L20 37H6L24 20H11L20 11H0ZM-1 15H12L7 20H-1ZM-1 24H13L7 29H-1Z"/>'+paths+'</g>';
  }
  logo();
  const guide=$('#guide'),held=new Set,taps=new Set;
  let paused=false,ready=true,debug=false,mode=params.get('demo')==='1'?'demo':'solo',match,cpus,now=0;
  let audio=null,enabled=false,noise=null;
  function toggleAudio(){
    if(!audio){
      audio=new AudioContext();noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.4),audio.sampleRate);
      const data=noise.getChannelData(0),r=Link.random(771);
      for(let i=0;i<data.length;i++)data[i]=r()*2-1;
    }
    audio.resume();enabled=!enabled;
    const button=$('#audio');
    button.setAttribute('aria-pressed',String(enabled));button.innerHTML=icon(enabled?'sound':'mute');
    button.title=enabled?'소리 끄기':'소리 켜기';button.setAttribute('aria-label',button.title);
    if(enabled)sound({type:'jump',i:0});
  }
  function sound(e){
    if(!enabled||!audio)return;
    const t=audio.currentTime;
    function note(f,end,d,vol,type='sine',wait=0){
      const start=t+wait,amp=audio.createGain(),src=type==='noise'?audio.createBufferSource():audio.createOscillator();
      if(type==='noise'){
        src.buffer=noise;
        const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=f;src.connect(filter);filter.connect(amp);
      }else{
        src.type=type;src.frequency.setValueAtTime(f,start);src.frequency.exponentialRampToValueAtTime(end,start+d);src.connect(amp);
      }
      amp.gain.setValueAtTime(.0001,start);amp.gain.exponentialRampToValueAtTime(vol,start+.004);
      amp.gain.exponentialRampToValueAtTime(.0001,start+d);amp.connect(audio.destination);
      src.start(start);src.stop(start+d+.01);
    }
    switch(e.type){
      case 'jump':note(180,570,.12,.055,'triangle');break;
      case 'guard':note(3400,100,.13,.22,'noise');note(850,510,.18,.09,'triangle');break;
      case 'super':note(120,50,.52,.28);note(230,550,.38,.08,'sawtooth');break;
      case 'flash':for(let j=0;j<5;j++)note(380+j*160,90,.6,.095,'triangle',.07*j);break;
      case 'cast':note(1400,72,.26,.08,'sawtooth');note(5400,50,.24,.17,'noise');break;
      case 'ko':note(140,26,1.1,.32);note(280,69,.9,.16,'triangle');break;
      default:{
        const heavy=e.move!=='l'&&e.move!=='d';
        note(heavy?146:207,32,heavy?.32:.18,.32);
        note(e.i?7900:3800,50,heavy?.25:.17,.33,'noise');
        if(e.i)note(1100,265,.19,.12,'triangle');
      }
    }
  }
  $('#audio').onclick=toggleAudio;
  $('#how').onclick=()=>{clearInput();guide.showModal()};
  $('#closeGuide').onclick=()=>guide.close();
  guide.onclick=e=>{
    const r=guide.getBoundingClientRect();
    if(e.target===guide&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))guide.close();
  };
  if(verifying){
    $('#playground').hidden=true;$('#debug').hidden=true;$('#verification').hidden=false;
    window.__verify={done:false,checks:[]};
    setTimeout(()=>{
      let results;
      try{results=Play.verify()}catch(error){
        results={done:true,checks:[{name:'검증 실행',pass:false,measured:String(error),expected:'완료'}]};
      }
      const pass=results.checks.every(c=>c.pass);
      $('#outcome').textContent=pass?'PASS · 전체 검사 통과':'FAIL · 불일치 발생';
      $('#outcome').className=pass?'pass':'fail';
      $('tbody').innerHTML=results.checks.map(c=>'<tr><td>'+c.name+'</td><td>'+c.measured+'</td><td>'+c.expected+'</td><td class="'+(c.pass?'pass':'fail')+'">'+(c.pass?'PASS':'FAIL')+'</td></tr>').join('');
      window.__verify=results;
    },15);
    return;
  }
  const config={},modes=[...document.querySelectorAll('[data-mode]')];
  const panels=['A','B'].map((name,i)=>{
    const article=document.createElement('article'),details=document.createElement('article');
    article.className='client';
    article.innerHTML='<div class="bar"><span class="dot"></span><strong>CLIENT '+name+'</strong><em>'+(1+i)+'P</em><div class="readout"><span class="flabel">FRAME</span><b>000000</b><i></i>RB <b>0F</b>'+icon('signal')+'</div></div><div class="screen"><canvas width="640" height="400" aria-label="클라이언트 '+name+'"></canvas></div>';
    details.className='details';
    details.innerHTML='<div class="row"><h3>CLIENT '+name+' · 디버그</h3><div class="numbers"></div></div><div class="metrics"></div><div class="row"><b>롤백 깊이</b><small>최근 160틱 · 0 ~ 8 F</small></div><canvas width="640" height="54"></canvas><div class="row"><b>이펙트 · 사운드</b><small>최신 이벤트 순</small></div><div class="log"></div>';
    $('#clients').append(article);$('#debugger').append(details);
    const [frame,rb]=article.querySelectorAll('b');
    return {frame,rb,ctx:article.querySelector('canvas').getContext('2d'),
      graph:details.querySelector('canvas').getContext('2d'),stats:details.querySelector('.numbers'),
      moves:details.querySelector('.metrics'),log:details.querySelector('.log'),latest:null};
  });
  const poses={idle:'대기',walk:'이동',hurt:'피격',jump:'점프',guard:'상단 가드',lowguard:'하단 가드',crouch:'앉기'};
  function diagnostics(ui,peer){
    const {graph:g,stats,moves,log}=ui;
    stats.textContent='확정 '+peer.confirmed+' F  /  롤백 '+peer.rollbacks+'회  /  최대 '+peer.maxDepth+' F';
    moves.innerHTML=peer.s.p.map(a=>{
      const m=Fight.data[a.i][a.move];
      const action=m?m.label+' '+a.t+'F':poses[a.pose]||a.pose;
      const frames=m?[m.start,m.active,m.recover].join(' / '):'– / – / –';
      const cancel=a.move==='u'?'타격 '+Fight.hits.join(' · ')+' F':
        m&&m.window?'캔슬 '+(a.hit&&a.t<m.start+m.active+m.window?'가능':'대기')+' · 유효 '+m.window+' F':'캔슬 없음';
      return '<div><b>'+Fight.names[a.i]+' · '+action+'</b><br>발생 / 지속 / 회복　'+frames+
        '<br>히트스톱 '+peer.s.stop+' F · 경직 '+a.stun+' F<br>보정 '+a.scale+'% · 가드 경직 '+(m?m.block:'–')+' F<br>'+cancel+'</div>';
    }).join('');
    g.fillStyle='#10111a';g.fillRect(0,0,640,54);
    g.fillStyle='#303243';for(let i=0;i<5;i++)g.fillRect(0,3+i*12,640,1);
    for(let i=0;i<160;i++){
      const n=peer.graph[(i+peer.cursor)%160];
      g.fillStyle=n>=7?'#ffe44b':peer.index?'#ff5785':'#34dee6';g.fillRect(4*i,51-n*6,3,n*6+1);
    }
    const rows=peer.journal.log;
    if(ui.latest!==rows[0]){
      ui.latest=rows[0];
      log.innerHTML=rows.map(({e,status})=>{
        const state={predict:'예측 · 소리 대기',confirm:'확정 · 소리 등록',cancel:'취소 · 소리 폐기'}[status];
        return '<div>F'+String(e.f).padStart(5,'0')+'　'+Fight.names[e.i]+'　FX '+e.type.toUpperCase()+' ['+e.move+']<span class="'+status+'">'+state+'</span></div>';
      }).join('')||'아직 이벤트가 없어요.';
    }
  }
  function sliders(){
    for(const input of document.querySelectorAll('input[type=range]')){
      config[input.id]=Number(input.value);
      input.style.setProperty('--val',(input.value/input.max*100)+'%');
      const unit=input.id==='loss'?'%':'ms';
      input.parentNode.querySelector('output').innerHTML=input.value+'<span>'+unit+'</span>';
      input.setAttribute('aria-valuetext',input.value+unit);
    }
    if(match&&ready){match=new Link.Session(config,[sound]);match.prime()}
    $('#delay').textContent=Link.delayFor(config)+' F';
  }
  for(const input of document.querySelectorAll('input'))input.oninput=sliders;
  function clearInput(){taps.clear();held.clear()}
  function hints(){
    $('#hint').innerHTML=mode==='demo'?
      '<span>CPU 자동 대전</span> <kbd>Space</kbd> 일시정지 &nbsp; <kbd>R</kbd> 다시 시작':
      (mode==='duo'?'<strong class="one">1P</strong> ':'')+
      '<kbd>A</kbd><kbd>D</kbd><span>이동</span><kbd>W</kbd><span>점프</span><kbd>S</kbd><span>앉기</span><kbd>J</kbd><kbd>K</kbd><kbd>L</kbd><span>약 · 중 · 강</span><kbd>U</kbd><span>잡기</span>'+
      (mode==='duo'?'<strong class="two">2P</strong> 방향키 · 1 2 3 · 0':ready?'<span class="ready">키를 누르면 대전 시작</span>':'');
  }
  function pause(value){
    paused=value;clearInput();
    $('#step').hidden=!(paused&&debug);
    $('#clients').classList.toggle('paused',paused);
    $('#pauseBtn').innerHTML=icon(paused?'play':'pause')+'<span>'+(paused?'계속하기':'일시정지')+'</span>';
  }
  function reset(next=mode){
    mode=next;pause(false);ready=mode!=='demo';hints();
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    match=new Link.Session(config,[sound]);match.prime();
    cpus=[new Play.CPU(771),new Play.CPU(1102)];
    now=0;render();
  }
  function toggleDebug(){
    debug=!debug;
    $('#step').hidden=!(paused&&debug);
    $('#debugger').hidden=!debug;$('#debug').setAttribute('aria-checked',String(debug));
    render();
  }
  function singleStep(){
    if(!debug||!paused)return;
    ready=false;hints();now++;match.run(read);render();
  }
  $('#step').onclick=singleStep;
  $('#pauseBtn').onclick=()=>pause(!paused);
  $('#restart').onclick=()=>reset();
  $('#debug').onclick=toggleDebug;
  for(const button of modes)button.onclick=()=>reset(button.dataset.mode);
  addEventListener('keydown',e=>{
    if(guide.open||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.target.type==='range'&&e.code.startsWith('Arrow'))return;
    const code=e.code;
    if(code==='Period'&&debug&&paused){e.preventDefault();singleStep();return}
    if(code==='Space'||code==='KeyR'||code==='F2'){
      e.preventDefault();if(e.repeat)return;
      if(code==='Space')pause(!paused);else if(code==='KeyR')reset();else toggleDebug();
      return;
    }
    if(!Play.buttons[0][code]&&(!Play.buttons[1][code]||mode!=='duo'))return;
    e.preventDefault();
    if((paused&&!debug)||e.repeat||mode==='demo')return;
    if(ready){ready=false;hints()}
    held.add(code);taps.add(code);
  });
  addEventListener('keyup',e=>held.delete(e.code));
  addEventListener('blur',clearInput);
  document.addEventListener('visibilitychange',()=>{last=performance.now();clearInput()});
  for(const input of document.querySelectorAll('input'))input.addEventListener('pointerup',()=>input.blur());
  function read(){
    const keys=match.peers.map((peer,i)=>{
      if(mode==='demo'||(mode==='solo'&&i===1))return cpus[i].read(peer.s,i);
      let bits=0;
      for(const [code,mask] of Object.entries(Play.buttons[i]))if(taps.has(code)||held.has(code))bits|=mask;
      return bits;
    });
    taps.clear();return keys;
  }
  function render(){
    match.peers.forEach((peer,i)=>{
      const ui=panels[i];
      View.draw(ui.ctx,peer,ready?now:peer.s.frame,debug);
      ui.frame.textContent=String(peer.s.frame).padStart(6,'0');
      ui.rb.textContent=peer.depth+'F';
      if(debug)diagnostics(ui,peer);
    });
    $('#delay').textContent=match.delay+' F';
  }
  let last=performance.now(),acc=0;
  function loop(t){
    acc+=Math.min(125,Math.max(0,t-last));last=t;
    let dirty=false;
    while(acc>=Link.tick){
      acc-=Link.tick;
      if(paused||guide.open||document.hidden)continue;
      now++;dirty=true;
      if(!ready)match.run(read);
    }
    if(dirty)render();
    requestAnimationFrame(loop);
  }
  sliders();reset();requestAnimationFrame(loop);
})();
