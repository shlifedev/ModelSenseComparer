// Tiny procedural night sky with stepped cloud banks, planetary bands and ridgelines.
(function(){
const backdrop=document.querySelector('#space');
function draw(){
  const w=backdrop.width=Math.ceil(innerWidth/2.6), h=backdrop.height=Math.ceil(innerHeight/2.6);
  const {ctx,box,line,oval,sparkle}=Art.tools(backdrop);
  let seed=9275;
  function random(){seed=seed*16807%2147483647;return seed/2147483647;}
  const grad=ctx.createLinearGradient(0,0,0,h);
  ['#070a22','#11103a','#17124b','#302067','#734293','#db7b9f'].forEach((f,i)=>grad.addColorStop([0,.3,.55,.76,.93,1][i],f));
  box(grad,0,0,w,h);
  function glow(x,y,r,col){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,'transparent');
    box(g,x-r,y-r,r*2,r*2);
  }
  glow(w*.83,h*.49,h*.5,'#27217a');glow(w*.16,h*.3,h*.43,'#1b2162');
  for(let i=0;i<105;i++){
    const x=w*random(),y=h*(.78-.68*x/w)+random()*h*.15;
    glow(x,y,5+random()*36,'#432da026');
  }
  for(let i=0;i<w*h/128;i++){
    const x=random()*w,y=h*random();
    ctx.globalAlpha=.25+random()*.72;
    if(i%46===0)sparkle(['#e59bff','#7ab6ff','#ffe7b0'][i%3],Math.round(x),Math.round(y),i%92?1:2);
    else box(['#868be3','#d1c6ff','#7465cd','#95e2fc'][i%4],x,y);
  }
  ctx.globalAlpha=1;
  function meteor(x,y,r){
    for(let j=0;j<r;j++){ctx.globalAlpha=1-j/r;box('#93bcff',x+j,y-j*.52);}
    ctx.globalAlpha=1;sparkle('#e1c5ff',x,y,1);
  }
  meteor(w*.69,h*.078,28);meteor(w*.082,h*.595,18);meteor(w*.91,h*.51,22);
  function planet(x,y,r,colors,ring){
    x=Math.round(x);y=Math.round(y);r=Math.round(r);
    glow(x,y,r*2.25,colors[1]+'36');
    function belt(front){
      for(let i=0;i<360;i++){
        const t=i*Math.PI/180;
        if((i<180)!==front) continue;
        for(let k=0;k<3;k++){
          const xx=Math.cos(t)*(r*1.72+k),yy=Math.sin(t)*(r*.29+k)-xx*.31;
          box(['#9979ec','#ddacff','#8266d5'][k],x+xx,y+yy);
        }
      }
    }
    if(ring)belt(false);
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
      const d=Math.hypot(j,i);
      if(d>r+.2)continue;
      const f=Math.floor((i+.31*j+(j*j)/(r*5))*18/r),stripe=(f+200)%13;
      let k=Math.hypot(j-r*.48,i-r*.35)>r*1.02?1:3;
      if(stripe===5||stripe===6||stripe===9)k--;
      if(stripe===3||stripe===1)k++;
      if(d>=r-.7&&i+j<0)k=0;
      box(colors[k],x+j,y+i);
    }
    if(ring)belt(true);
  }
  planet(w*.057,h*.223,Math.max(10,Math.min(w*.036,h*.062)),['#d29eff','#9262e0','#6539ae','#402882','#342675'],true);
  planet(w*.953,h*.155,Math.max(5,Math.min(w*.016,h*.032)),['#93e9ff','#4db6ee','#4874db','#4045ab','#2f2a78'],false);
  // Sunset behind the mountain silhouettes.
  for(let layer=0;layer<4;layer++){
    const f=['#62419c','#8b50ab','#af63b1','#754ca0'][layer];
    for(let j=0;j<46;j++){
      const x=random()*w,r=3+Math.floor(random()*15),base=Math.round(h*(.84+layer*.047)-Math.abs(x-w*.5)*.04);
      oval(f,Math.round(x),base+4,r*2,r);
      const m=Math.round(x+random()*r);
      box(f,m,base-r+4,r,1);
      if(layer===1||layer===2)box('#db81c0',m,base-r+3,r,1);
    }
  }
  for(let k=0;k<3;k++){
    const back=['#4b337e','#2b215d','#131538'][k],lit=['#9260bd','#533883','#29205a'][k];
    const ridge=[0,.075,.15,.25,.38,.52,.63,.73,.84,.93,1].map((x,j)=>[Math.round(w*x),Math.round(h*(.945+k*.054-.06*random()-Math.pow(Math.abs(.5-x)*2,4)*(.105+random()*.13)))]);
    ridge[0][1]-=6;ridge[ridge.length-1][1]-=3;
    function split(a,b){
      const [x,y]=a,[u,v]=b;
      if(u-x>2){
        const m=[Math.floor((x+u)/2),Math.round((y+v)/2+(random()-.5)*(u-x)*.82)];
        split(a,m);split(m,b);
      }else{
        box(back,x,y,u-x,Math.max(1,h-y));
        if((v>y)===(x<w/2))box(lit,x,y,u-x,1+Math.round(random()*4));
        if(k===2&&random()>.7){
          const size=Math.round(random()*11);
          for(let j=size;j>0;j--){const n=Math.round((size-j)*.27);box('#0d1030',x-n,y-j,2*n+1);}
        }
      }
    }
    for(let j=1;j<ridge.length;j++)split(ridge[j-1],ridge[j]);
  }
}
draw();window.addEventListener('resize',draw);
})();
