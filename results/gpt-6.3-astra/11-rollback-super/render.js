'use strict';
const View=(()=>{
  const colors=['#26f6f0','#ff417e'],deep=['#087dc6','#c71063'],ink='#0b0b20',gold='#ffe53b';
  const {clamp}=Fight;
  function polygon(g,c,...v){
    g.beginPath();g.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)g.lineTo(v[i],v[i+1]);
    g.closePath();if(c){g.fillStyle=c;g.fill()}
  }
  function label(g,txt,x,y,size,color='#fff',align='left',slant=true,border=3){
    g.save();g.translate(x,y);
    if(slant)g.transform(1,0,-.18,1,0,0);
    g.font='1000 '+size+'px "Arial Black", "Arial", sans-serif';
    g.textAlign=align;g.lineWidth=border;g.lineJoin='round';
    if(border){g.strokeStyle=ink;g.strokeText(txt,0,0)}
    g.fillStyle=color;g.fillText(txt,0,0);g.restore();
  }
  // Cel portrait in a 100-unit square. The super crops this at the eyes.
  function portrait(g,i){
    const p=(c,...v)=>polygon(g,c,...v);
    const c=colors[i],d=deep[i],skin=i?'#ffe1c7':'#ffbe83',shade=i?'#e27c94':'#cd5653';
    const dark='#120e26',hair=i?'#fff1eb':'#172243',tone=i?'#ce93bc':'#1a4979',shine=i?'#fff':'#31cadd';
    p(d,0,30,38,7,86,15,100,67,100,100,0,100);
    p(dark,-10,89,36,56,61,50,79,80,118,110,0,105);
    p(shade,27,79,42,47,68,56,57,91);
    p(dark,23,31,69,14,86,38,83,52,94,64,87,67,85,75,79,88,69,88,38,72);
    p(shade,29,30,69,17,84,39,81,53,90,63,85,66,84,74,78,86,69,85,41,67);
    p(skin,46,32,73,22,82,40,79,56,89,63,81,64,83,69,75,72,81,73,76,84,62,76,48,60);
    p('#fff0c9',81,55,89,63,85,63);p(dark,71,71,84,69,83,71,75,72);
    p(shade,50,40,82,34,76,52,62,53,56,59);
    p(dark,49,39,77,46,82,37,78,51,74,58,61,54,57,51,72,52);
    p('#fffce3',58,48,77,49,75,55,64,54);
    p(d,69,48,77,48,74,55,70,54);
    p(c,70,51,75,51,73,54,71,54);
    p(dark,71,48,75,48,74,52,72,52);
    p('#fff',69,49,72,49,70,51);
    p(dark,55,35,75,44,77,46,59,41);
    p(shade,58,56,68,59,61,60);
    p(dark,42,54,33,44,26,46,26,56,37,65,45,62);
    p(shade,42,54,34,47,28,48,29,55,37,62,42,60,33,51);
    if(!i){
      p(dark,34,66,17,55,2,38,16,39,-3,21,21,24,11,0,37,9,39,-7,55,3,70,-9,67,5,92,-1,84,13,106,8,85,32,96,27,78,44,76,31,60,45,63,31,45,59,39,44,30,43);
      p(hair,25,49,10,41,24,42,7,26,27,30,16,7,43,17,41,0,56,9,66,-1,62,13,84,5,75,22,99,12,79,33,78,25,64,39,68,25,47,50,44,36,20,33);
      p(tone,15,28,33,31,20,12,46,22,44,5,53,19,73,11,57,26,71,20,48,39,50,29,34,37,39,32);
      p(shine,19,9,36,23,25,18,33,28);p(shine,44,4,57,13,51,12,52,17);
      p(shine,74,20,98,12,82,20,76,27);
      p(d,3,31,27,46,8,39,25,53,15,50);
    }else{
      p(dark,37,68,20,56,-9,66,3,37,16,20,5,6,33,8,60,-10,90,7,99,35,91,29,87,50,74,28,48,78,48,57,29,87);
      p(tone,30,62,14,49,0,55,25,15,58,-3,86,8,94,27,85,21,86,40,75,22,50,69,58,39,31,74,38,48);
      p(hair,16,45,31,14,57,-4,86,6,92,23,79,16,85,35,72,18,56,51,63,25,37,57,49,23);
      p(shine,29,27,42,12,81,4,67,10,73,10,55,15,57,12,39,29,42,21);
      p(dark,8,19,21,4,37,12,25,36);
      p(c,8,15,22,8,32,13,24,30);
      p('#ffb2b0',17,13,29,14,24,23);
    }
    p(dark,-8,67,16,63,55,80,88,89,103,111,-7,110);
    p(i?d:'#f17d1a',-4,68,16,68,54,83,84,90,93,107,0,110);
    p(i?c:gold,-7,68,26,76,68,95,38,89,51,101,19,87,0,86);
    p(c,0,81,23,88,45,108,0,106);
    p('#fff5cb',31,69,62,81,81,87,59,83);
  }
  function hud(g,s){
    const b=Pixel.pen(g).box;
    for(const a of s.p){
      const i=a.i,c=colors[i],d=deep[i];
      g.save();if(i){g.translate(640,0);g.scale(-1,1)}
      const p=(c,...v)=>polygon(g,c,...v);
      p(ink,12,12,88,12,74,67,12,67);
      p(c,15,15,84,15,71,64,15,64);
      g.save();p(null,17,17,81,17,69,62,17,62);g.clip();g.translate(17,12);g.scale(.61,.61);
      portrait(g,i);g.restore();
      p(ink,78,32,290,32,282,55,72,55);
      p('#442343',78,35,286,35,280,52,74,52);
      g.save();p(null,78,35,286,35,280,52,74,52);g.clip();
      b('#ffb97b',74,35,212*a.trail/1000,17);
      const w=212*a.hp/1000;
      b(c,74,35,w,17);b(d,74,47,w,5);
      b('#ffffff88',74,35,w,3);
      for(let k=1;k<10;k++)p('#15113677',75+21*k,35,77+21*k,35,73+21*k,52,71+21*k,52);
      g.restore();
      for(let j=0;j<3;j++){
        const x=255-j*13;p(ink,x,57,x+13,57,x+9,65,x-4,65);
        p((s.score[i]%4)>j?gold:'#777397',x+1,59,x+10,59,x+8,63,x-1,63);
      }
      p(ink,14,365,211,365,201,386,14,386);
      p('#554466',17,368,206,368,199,383,17,383);
      const w2=188*a.meter/100;
      g.save();p(null,17,368,206,368,199,383,17,383);g.clip();
      b(d,17,368,w2,15);b(c,17,368,w2,10);b('#ffffffaa',17,368,w2,2);
      for(let j=0;j<5;j++)p(ink,51+32*j,367,54+32*j,367,48+32*j,384,45+32*j,384);
      g.restore();
      p(ink,13,354,79,354,69,384,13,384);
      g.restore();
      label(g,Fight.names[i],i?549:91,29,20,'#fff',i?'right':'left');
      label(g,'SUPER',i?622:17,375,14,c,i?'right':'left');
      if(a.meter===100){
        const x=i?462:178;
        polygon(g,ink,x-16,367,x+24,367,x+17,384,x-23,384);
        label(g,'MAX',x,380,12,c,'center',true,0);
      }
      if(a.chain>1){
        label(g,a.chain,i?32:608,123,43,gold,i?'left':'right',true,6);
        label(g,'HITS',i?34:606,142,17,'white',i?'left':'right');
      }
    }
    polygon(g,ink,279,10,361,10,346,58,320,67,294,58);
    polygon(g,'#28203f',284,13,356,13,343,55,320,62,297,55);
    polygon(g,gold,294,12,346,12,345,15,295,15);
    const digits=String(Math.ceil(s.time/60)).padStart(2,'0');
    label(g,digits,320,50,39,'#fff','center',false,2);
  }
  const world=Pixel.surface(320,200);
  const {box:b,line:l,glow}=Pixel.pen(world);
  function fx(item,s){
    const {e,fade,ok}=item,age=s.frame-e.f;
    if(age>=19||age<0||['super','ko','flash'].includes(e.type))return;
    const guard=e.type==='guard',dust=e.type==='jump',x=item.x,y=item.y,dir=e.i?-1:1;
    const c=dust?'#ead9ff':guard?'#91ebff':colors[e.i],peak=guard?'#70dcff':'#ffe658';
    const rand=Link.random(e.f*673+e.i+1);
    world.save();world.globalAlpha=Math.max(0,1-age/19)*(fade!==null?clamp(1-(s.frame-fade)/6,0,1)*.53:ok?1:.6);
    if(!dust){
      glow(x,y,30,c,.5);
      if(age<7)glow(x,y,20-age*2,'#ffffff');
    }
    for(let j=0;j<(dust?10:24);j++){
      const a=rand()*Math.PI*2,r=2+rand()*8+Math.sqrt(age)*rand()*12,xx=Math.cos(a),yy=Math.sin(a);
      const u=dust?x+r*xx*.6:x+xx*r,v=dust?y-Math.abs(yy)*r*.24:y+yy*r+.04*age*age;
      if(dust)b(c,u,v,3);
      else l(j%3?c:peak,u,v,u+xx*(14-age*.7),v+yy*(14-age*.7),j%4?1:2);
    }
    if(age<6&&!dust){
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3-.3,r=(6-age)*(j%2?4:6);
        l('#fffedb',x,y,x+Math.cos(a)*r*dir,y+Math.sin(a)*r,2);
      }
    }
    world.restore();
  }
  function trail(p,s){
    const m=Fight.data[p.i][p.move];
    if(!m||p.t<m.start-2||p.t>=m.start+m.active+4||p.move==='u'||m.projectile)return;
    const x=p.x,y=160-p.y-(m.level==='low'?10:29);
    const r=m.reach*1.07,dir=p.face,c=colors[p.i],t=p.t-m.start;
    if(p.move==='g')return;
    const start=m.pose==='upper'?.98:m.level==='low'?-.32:-.85;
    const pos=clamp((t+2)/(m.active+3),0,1);
    const a0=start*(1-pos*1.34),a1=a0-start*.69;
    world.save();world.globalAlpha=clamp(1-Math.max(0,t-2)/8,0,1);
    glow(x+dir*r*.7,y,22,c,.47);
    for(let k=0;k<43;k++){
      const a=a0+(a1-a0)*k/42,u=x+dir*Math.cos(a)*r,v=y+r*.64*Math.sin(a);
      const width=1+Math.sin(k*Math.PI/43)*6;
      l(c,x+dir*Math.cos(a)*(r-width),y+(r-width)*.64*Math.sin(a),u,v);
      b('#fffada',u,v);
    }
    world.restore();
  }
  function boxes(g,s){
    function rect(a,c){
      if(!a)return;
      g.fillStyle=c+'36';g.strokeStyle=c;g.lineWidth=1.5;
      const v=a.map(x=>x*2);g.fillRect(...v);g.strokeRect(...v);
    }
    for(const p of s.p){rect(Fight.body(p),'#84ff55');rect(Fight.attack(p,true),'#ff3946')}
    for(const q of s.shots)rect(Fight.orb(q),'#ff3946');
  }
  function cutin(g,c){
    const i=c.i,t=c.t-Fight.intro;
    if(t<0||t>49)return;
    const p=(c,...v)=>polygon(g,c,...v);
    const v=clamp(Math.min(t/7,(49-t)/8),0,1);
    const r=Link.random(12),d=deep[i],color=colors[i];
    g.save();if(i){g.translate(640,0);g.scale(-1,1)}
    g.translate(320,200);g.transform(1,-.094,0,Math.max(.005,v),0,0);g.translate(-320,-200);
    g.fillStyle=ink;g.fillRect(0,86,640,228);
    g.fillStyle=d;g.fillRect(0,95,640,210);
    p(color,0,95,640,91,640,97,0,105);p(color,0,296,640,301,640,307,0,300);
    g.beginPath();g.rect(0,99,640,201);g.clip();
    for(let j=0;j<100;j++){
      const x=(r()*930+t*(2+r()*9))%930-190,y=r()*220+90;
      p(j%2?color:ink,x,y,x+40+r()*124,y-2,x,y+r()*6);
    }
    g.save();g.translate(-110+t*1.3-(1-v)*170,-53-t*.5);g.scale(5.1,5.1);portrait(g,i);g.restore();
    p(ink,400,300,454,99,640,99,640,300);
    for(let j=0;j<25;j++){
      const x=(r()*1000+t*12)%1000-300,y=r()*190+103;
      p('#ffffffcc',x,y,x+120,y-1,x+70,y+2);
    }
    g.restore();
    g.save();g.globalAlpha=v;
    const x=(i?211:429)+(i?-1:1)*(1-v)*100;
    label(g,'SUPER  /  '+Fight.names[i],x,i?226:195,17,color,'center',true,6);
    label(g,Fight.supers[i],x,i?270:239,40,'white','center',true,9);
    g.restore();
  }
  function ultimate(c,a,q){
    const t=c.t,i=c.i,col=colors[i],d=deep[i],dir=Math.sign(q.x-a.x);
    const n=t<76?0:t<104?1:2,dt=t-Fight.hits[n];
    const intensity=clamp(Math.min((t-9)/9,(148-t)/20),0,1);
    world.save();world.globalAlpha=intensity;
    b('#050316c9',-120,0,560,200);
    glow(a.x,123,78,col,.5);
    const r=Link.random(174);
    for(let j=0;j<38;j++){
      const x=a.x+((t*(2+j%5)+j*37)%460-230)*dir,y=(j*31)%200;
      l(j%3?d:col,x,y,x+dir*(i?13:20),y+(i?-7:0),1);
    }
    if(t>=49&&dt<20){
      const progress=clamp((dt+11)/11,0,1),cx=a.x+(q.x-a.x)*progress,cy=125-q.y;
      const size=n===2?1.38:1;
      glow(cx,cy,48*size,'#ffffff',.45);
      world.globalAlpha*=clamp(1-dt/16,0,1);
      if(!i){
        // Forks branch off the line of each punch, ending in a vertical discharge.
        for(let j=0;j<8;j++){
          const vertical=n===2&&j>2;
          let x=vertical?cx:a.x-65*dir,y=vertical?-20:105+r()*50;
          for(let k=0;k<11;k++){
            const u=x+(cx-x)/(11-k)+(r()-.5)*14,v=y+(cy-y)/(11-k)+(r()-.5)*17;
            l(d,x,y,u,v,5);l(col,x,y,u,v,3);l('#e2ffff',x,y,u,v);
            x=u;y=v;
          }
        }
      }else{
        for(let j=0;j<(n===2?2:1);j++){
          const sign=(j+n)%2?1:-1;
          for(let k=-102;k<102;k++){
            const x=cx+k*dir,y=cy+sign*(k*.62+Math.sin(k*.02)*4);
            const w=2+Math.floor(6*(1-Math.abs(k)/102));
            b(d,x,y-w,w*.6,w*2);b(col,x,y-w,w*.6,w);b('#ffedfa',x,y-3,1,3);
          }
        }
      }
      if(dt>=0){
        const radius=Math.floor((8+dt*3)*size);
        for(let j=0;j<220;j++){
          const ang=j*Math.PI/110;
          b(j%4?'#fbffff':col,q.x+Math.cos(ang)*radius,cy+Math.sin(ang)*radius,2,2);
        }
      }
    }
    world.restore();
  }
  function draw(g,peer,time,debug){
    const s=peer.s,c=Fight.visibleCinema(s),t=c?.t??-1,active=!!c;
    const ended=s.end>0&&s.end<=136;
    const effects=peer.journal.fx;
    const center=(s.p[0].x+s.p[1].x)/2,dist=Math.abs(s.p[0].x-s.p[1].x);
    const offset=Math.round((center-160)*.74);
    let shake=0,zoom=1+.16*clamp((114-dist)/90,0,1),pan=160;
    for(const it of effects)if(it.fade===null&&it.e.type==='hit')shake=Math.max(shake,4-(s.frame-it.e.f));
    if(active){
      const a=s.p[c.i],q=s.p[1-c.i];
      const ease=clamp(Math.min((t-9)/16,(148-t)/22),0,1);
      zoom+=ease*Math.min(.46+.12*Math.sin(t*.06)+Math.max(0,shake)*.035,Math.max(.03,279/(dist+47)-zoom));
      const focus=center-offset+(q.x-a.x)*Math.cos(t*.065)*.22;
      pan=clamp(160+(focus-160)*ease,160/zoom,320-160/zoom);
    }
    Stage.draw(world,time,offset);
    world.save();world.translate(-offset,0);
    if(active)ultimate(c,s.p[c.i],s.p[1-c.i]);
    for(const a of s.p){
      world.fillStyle='#09071bb5';world.beginPath();world.ellipse(a.x,161,27-a.y*.17,4,0,0,Math.PI*2);world.fill();
      if(!a.y){
        world.save();world.globalAlpha=.17;world.translate(0,240);world.scale(1,-.5);
        Sprites.paint(world,a,time,false);world.restore();
      }
    }
    for(const a of s.p){
      let actor=a;
      if(active&&a.i===c.i&&t>=49&&t<136){
        const n=t<76?0:t<104?1:2,move=(a.i?['m','3','h']:['1','h','2'])[n];
        const data=Fight.data[a.i][move];
        actor={...a,move,pose:data.pose,t:data.start+t-Fight.hits[n]};
      }
      if(!active)trail(a,s);
      world.save();
      if(s.grab&&a.i!==s.grab.i){
        world.translate(a.x,134-a.y);
        world.rotate(a.face*s.grab.t*Math.PI/8);
        world.translate(-a.x,-134+a.y);
      }
      Sprites.paint(world,actor,time,ended&&s.winner===1-a.i);
      world.restore();
    }
    for(const o of s.shots){
      glow(o.x,139,24,colors[o.i]);
      for(let i=0;i<26;i++){
        const x=o.x+o.dir*(Math.round(Math.sin(i/25*Math.PI)*10)-6);
        b('#ff66ae',x-3,126+i,6);b('#fffdee',x,126+i,2);
      }
    }
    for(const item of effects)fx(item,s);
    world.restore();
    g.imageSmoothingEnabled=false;
    g.save();
    const dx=shake*Math.cos(s.frame*3.4),dy=shake*Math.sin(s.frame*2.4);
    if(shake>0)zoom+=.025;
    g.translate(320+dx,245+dy);g.scale(zoom,zoom);g.translate(-pan*2,-245);
    g.drawImage(world.canvas,0,0,640,400);
    if(debug){g.translate(-offset*2,0);boxes(g,s)}
    g.restore();
    if(active){
      if(Fight.hits.includes(t)){
        g.fillStyle='#ffffff4a';g.fillRect(0,0,640,400);
      }
      cutin(g,c);
    }
    hud(g,s);
    if(ended){
      label(g,s.time?'K.O.':'TIME UP',320,187,64,gold,'center',true,9);
      label(g,s.winner<0?'DRAW':Fight.names[s.winner]+' WINS',320,221,23,'#fff','center',true,6);
    }
  }
  return {draw};
})();
