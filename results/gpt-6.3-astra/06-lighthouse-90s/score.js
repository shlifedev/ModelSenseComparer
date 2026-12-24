"use strict";
// Render a single stereo master with Web Audio. A seek can then start halfway
// through a bow stroke, a wave, or a delay tail without rebuilding its history.
async function compose(){
  const rate=32000,duration=90;
  const ctx=new OfflineAudioContext(2,rate*duration,rate), rnd=generator(92735);
  const gain=(to,level=1)=>{
    const g=ctx.createGain();g.gain.value=level;g.connect(to);return g;
  };
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-13;limiter.ratio.value=3.7;limiter.knee.value=12;
  limiter.attack.value=.005;limiter.release.value=.23;limiter.connect(ctx.destination);
  const bus=gain(limiter,.84);
  const stereo=(to,x)=>{const p=ctx.createStereoPanner();p.pan.value=x;p.connect(to);return p};
  function filter(to,type,f,q=.707){
    const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(to);return b;
  }
  function curve(g,points){
    g.setValueAtTime(points[0][1],points[0][0]);
    for(let [t,a] of points.slice(1))g.linearRampToValueAtTime(a,t);
  }
  const musicLevel=gain(bus,.75),roomLevel=gain(bus),seaLevel=gain(bus),wet=gain(bus,.17);
  for(let [x,d] of [[-.7,.279],[.85,.442],[-.25,.563]]){
    const tap=ctx.createDelay(1);tap.delayTime.value=d;
    const low=filter(stereo(wet,x),'lowpass',2380);
    tap.connect(low);low.connect(gain(tap,.39));musicLevel.connect(tap);roomLevel.connect(tap);
  }
  // Accumulate voices into Web Audio buffers. Only the three stereo stems and
  // the spatial effects need to stay in the audio graph for the entire score.
  function stem(node){
    const buf=ctx.createBuffer(2,rate*duration,rate);
    const src=ctx.createBufferSource();src.connect(node);
    const result={l:buf.getChannelData(0),r:buf.getChannelData(1),gl:Math.SQRT1_2,gr:Math.SQRT1_2};
    result.play=()=>{src.buffer=buf;src.start(0)};
    return result;
  }
  const air=stem(seaLevel),music=stem(musicLevel),roomTone=stem(roomLevel);
  const pan=(s,x)=>({l:s.l,r:s.r,gl:cos((x+1)*Math.PI/4),gr:sin((x+1)*Math.PI/4)});
  curve(seaLevel.gain,[[0,.4],[2,.95],[9,1.11],[17,.87],[25,.73],[29.9,.47],[30.04,.087],[47,.14],[53.25,.03],[54,.42],[61,.89],[73,.71],[82,.62],[89,.37],[90,0]]);
  const lut=32768,mask=lut-1,sine=new Float32Array(lut),bowed=new Float32Array(lut),triangle=new Float32Array(lut);
  for(let i=0;i<lut;i++){
    const phase=i*TAU/lut;
    sine[i]=sin(phase);triangle[i]=2/Math.PI*Math.asin(sine[i]);
    for(let h=1;h<=6;h++)bowed[i]+=.61*sin(phase*h)/h;
  }
  // Wavetable oscillator with a linear attack, exponential body and short release.
  function tone(to,t,len,freq,level,attack,shape='sine',endFreq=freq,sustain=.1,vibrato=0){
    const table=shape==='sine'?sine:shape==='triangle'?triangle:bowed;
    const a=Math.floor(t*rate),n=Math.min(to.l.length-a,Math.floor(len*rate));
    const rise=Math.max(1,Math.floor(attack*rate)),fall=Math.max(rise+1,Math.floor(.78*len*rate));
    const step=pow(sustain,1/(fall-rise)),tail=level*sustain/Math.max(1,len*rate-fall);
    const slide=pow(endFreq/freq,1/(.81*len*rate)),lfo=vibrato*lut/rate;
    const left=to.l,right=to.r,x=to.gl,y=to.gr;
    let amp=0,phase=0,inc=freq*lut/rate;
    for(let i=0;i<n;i++){
      if(i<rise)amp=level*i/rise;
      else if(i<fall)amp*=step;else amp=Math.max(0,amp-tail);
      const value=table[(phase|0)&mask]*amp;
      left[a+i]+=value*x;right[a+i]+=value*y;
      phase+=inc*(1+.0025*sine[((i*lfo)|0)&mask]);
      if(i<len*rate*.81)inc*=slide;
    }
  }
  // Chamberlin state-variable noise filter. Each gust has a separate noise seed.
  function hiss(to,t,len,level,type,freq,q=1,attack=.004,tail=.5,end=freq){
    const start=Math.floor(t*rate),n=Math.min(to.l.length-start,Math.floor(len*rate));
    const rise=Math.max(1,Math.floor(attack*rate)),decay=pow(.0002,1/Math.max(1,(len-attack)*rate*tail));
    const hi=type==='highpass',lo=type==='lowpass';
    const g=2*sin(Math.PI*freq/rate),slope=(2*sin(Math.PI*end/rate)-g)/Math.max(1,n);
    let low=0,band=0,amp=0,seed=Math.floor(rnd()*0xffffffff);
    const damping=Math.min(1.33,1/q),gl=to.gl,gr=to.gr;
    for(let i=0;i<n;i++){
      seed=(Math.imul(seed,1664525)+1013904223)|0;
      let f=g+i*slope;
      low+=f*band;
      let high=seed/2147483648-low-damping*band;
      band+=f*high;
      amp=i<rise?level*i/rise:amp*decay;
      let v=amp*(lo?low:hi?high:band*damping);
      to.l[start+i]+=gl*v;to.r[start+i]+=gr*v;
    }
  }
  for(let side of [-1,1]){
    const p=pan(air,.73*side);
    for(let t=-2;t<90;t+=2){
      const at=Math.max(0,t);
      hiss(p,at,5.7,.07,'highpass',2230,.9,1.5,1.65);
      hiss(p,at,6.5,1.28,'lowpass',117+rnd()*86,.75,1.7,1.91,102);
      hiss(p,at,7.2,.17,'bandpass',327+rnd()*263,2.8,1.8,1.6,615);
    }
    for(let t=0;t<89;t+=2.6+rnd()*2.1){
      hiss(p,t,6,.53+rnd()*.37,'bandpass',182,.72,1.1+rnd()*.88,1.,532);
      hiss(p,t+1.16,3.4,.104,'highpass',1237,.77,.54,1);
    }
  }
  for(let t of strikes){
    const p=pan(air,.56*rnd()-.28);
    hiss(p,t+.24,2.47,.75,'lowpass',1034,.52,.015,.87);
    hiss(p,t+.34,5,4.15,'lowpass',101,.72,.24,1);
    tone(p,t+.3,3.45,63,.17,.08,'sine',29);
  }
  // Low open fifths give way to a D-minor pulse and a suspended major ninth.
  const Hz=n=>440*pow(2,(n-69)/12);
  function bow(n,start,len,amp,attack,side){
    const p=pan(music,side);
    for(let k of [-1,1]){
      tone(p,start,len,Hz(n)*(1+k*.0021),amp*.58,attack,'sawtooth',Hz(n)*(1+k*.0031),.38,4.6+rnd()*.71);
    }
    tone(p,start,len,Hz(n),amp*.48,attack,'sine',Hz(n),.51);
  }
  const chords=[
    [0,12,[26,38,45,52]],[12,10,[22,34,41,52]],[22,10,[24,36,43,50,51]],
    [32,8,[21,33,40,49,55]],[40,8,[26,38,45,53]],[48,8,[22,34,46,53,57]],
    [56,8,[24,36,43,52,55]],[64,7,[21,33,45,49,52,58]],
    [72,8,[26,38,45,53,57,64,69]],[80,10,[22,34,41,50,53,57,62]],
    [90,10,[29,36,41,48,57,60,67]],[100,10,[24,36,43,50,52,60]],
    [110,10,[26,38,45,53,57,64]]
  ];
  for(let [bar,dur,notes] of chords){
    let at=bar*beat,len=dur*beat,level=bar===72?.134:bar<40?.066:bar>=100?.071:.097;
    tone(music,at,len+1,Hz(notes[0]),level*1.31,bar===72?.05:.48,'sine',Hz(notes[0]),.63);
    notes.forEach((n,j)=>bow(n,at+j*.025,len+1.06,level/(1+j*.36),bar===72?.13:1.56+j*.17,((j*5)%7-3)*.2));
  }
  function chime(at,n,amp,decay=4){
    const p=pan(music,rnd()*.74-.37);
    for(let [k,a] of [[1,1],[2.005,.29],[3.02,.124],[4.16,.052],[6.61,.029]]){
      tone(p,at,decay/sqrt(k),Hz(n)*k,amp*a,.017,'sine',Hz(n)*k,.012);
    }
  }
  for(let [b,n] of [[2,57],[6,64],[10,65],[18,60],[23,62],[26,64],[32,61],[38,57],[48,53],[50,57],[52,60],[54,65],[56,64],[58,67],[60,72],[62,76],[65,73],[67,76],[69,79],[72,81],[76,76],[80,77],[84,74],[88,69],[90,72],[94,67],[98,64],[110,62],[114,69],[116,76]]){
    chime(b*beat,n,b<40?.048:b===72?.125:.077);
  }
  function impact(t,level){
    tone(roomTone,t,.98,88,level,.006,'sine',34,.027);
    hiss(roomTone,t,.75,level*2.1,'lowpass',341,.8,.002,.94);
  }
  for(let b of [0,12,22,32,40,48,56,64,72,80,90,100,110])impact(b*beat,b===72?.57:.21);
  for(let b=40;b<71;b++){
    const v=.059+(b-40)*.004;
    impact(b*beat,v);
    if(b>=56)impact((b+.5)*beat,v*.47);
    const n=([38,45,50,45,53,50,45,41][b%8])+(b>=64?-5:b>=56?-2:0);
    tone(music,b*beat,.59,Hz(n),v*.58,.056,'triangle',Hz(n),.056);
  }
  // Rusted escapement, then a faster train of ratchet clicks.
  function click(t,k){
    let side=pan(roomTone,.53*sin(t*1.38));
    hiss(side,t,.168,k*.57,'bandpass',3300,1.5,.002,.94);
    for(const f of [193,475,1187,2430])tone(side,t,.45, f*(.97+.06*rnd()),k*3.36/sqrt(f),.002,'sine',f,.008);
  }
  for(let t of [31.5,33.75,35.25,41.97,47.99,53.96])click(t,.8);
  for(let t=35.625;t<53.28;t+=t<42?.375:.1875)click(t,t<42?.18:.33);
  for(let t of [36,37.5,39,40.5]){
    hiss(roomTone,t,1.24,.6,'bandpass',221,2,.04,.91);tone(roomTone,t,1,120,.067,.013,'triangle',99);
  }
  hiss(roomTone,47.9,6.84,.27,'bandpass',272,2,5.96,1.,4021);
  tone(roomTone,48,6.32,60,.113,5.61,'triangle',240,.24);
  tone(roomTone,50,4.13,443,.035,3.77,'sine',883,.22);
  hiss(roomTone,54,4.8,.76,'highpass',1340,.67,.022,1);
  tone(roomTone,54,4.1,56,.35,.012,'sine',36);
  for(let t of [55.5,60,64.5,69,72,79.5,85.5]){
    hiss(air,t-.8,2.32,.25,'bandpass',620,1.8,.79,.97,1378);
  }
  // The trawler echoes the motif from the opening, in a lower register.
  for(let [i,t] of replies.entries()){
    let len=i===2?2.3:1.34;
    const note=[50,57,62,57,62][i],p=pan(roomTone,-.31);
    for(const [h,a] of [[1,.123],[2,.058],[3,.024],[4,.007]]){
      tone(p,t,len,Hz(note)*h*.992,a,.104,'sine',Hz(note)*h,.32);
    }
    chime(t,note+12,.079,3.9);
  }
  air.play();music.play();roomTone.play();
  const master=await ctx.startRendering();
  // Guard the final fade and headroom even on devices with a different compressor.
  let peak=0;
  for(let ch=0;ch<2;ch++){
    let samples=master.getChannelData(ch);
    for(let i=0;i<samples.length;i++)peak=Math.max(peak,Math.abs(samples[i]));
  }
  for(let ch=0;ch<2;ch++){
    let samples=master.getChannelData(ch);
    for(let i=0;i<samples.length;i++)samples[i]*=.89/Math.max(.01,peak)*smooth(0,.26,i/rate)*(1-smooth(87.7,90,i/rate));
  }
  return master;
}
