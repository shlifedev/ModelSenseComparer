// 모든 GLSL. 각 셰이더는 배율에 상관없이 "화면 한 픽셀이 덮는 실제 크기(f)"로 디테일을 고른다.
const GL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
#define TAU 6.28318530718
uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float h1(ivec3 p){ return float(pcg(uint(p.x)+pcg(uint(p.y)+pcg(uint(p.z)))))/4294967295.; }
float h1(ivec2 p){ return h1(ivec3(p,7)); }
vec3 h3(ivec3 p){ uint a=pcg(uint(p.x)+pcg(uint(p.y)+pcg(uint(p.z)))); uint b=pcg(a); uint c=pcg(b); return vec3(a,b,c)/4294967295.; }
float sat(float x){ return clamp(x,0.,1.); }
float ss(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }
float sq(float x){ return x*x; }
`;
const GL_RAY = `
uniform vec3 uRight,uUp,uBack; uniform vec2 uTan,uRes; uniform float uPix;
vec3 rayDir(){ vec2 n=gl_FragCoord.xy/uRes*2.-1.; return normalize(uRight*n.x*uTan.x+uUp*n.y*uTan.y-uBack); }
`;
const VS_FULL = GL_HEAD + `void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const VS_QUAD3 = GL_HEAD + `uniform mat4 uVP; uniform vec4 uRect; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=uVP*vec4(mix(uRect.xy,uRect.zw,c),0.,1.); }`;

// ── 모니터 표면: 프레임버퍼 -> 물리 픽셀 -> RGB 서브픽셀 -> 그 안의 우주 거대구조
const FS_LCD = GL_HEAD + GL_RAY + `
uniform vec3 uCam; uniform sampler2D uFB,uGame,uWebT; uniform vec4 uFocal; uniform vec2 uNode; uniform float uWebMean,uGain; out vec4 o;
vec3 fetchAA(sampler2D t, vec2 P, vec2 size, float f){ vec2 b=floor(P); vec2 e=P-b-.5; float g=clamp(f,.004,1.); vec2 q=b+.5+sign(e)*clamp((abs(e)-.5+g*.5)/g,0.,.5); return textureLod(t,q/size,log2(max(f,1.))).rgb; }
float webO(vec2 q, float L, float f, vec2 off, float rot){ float c=cos(rot),s=sin(rot); vec2 r=mat2(c,s,-s,c)*q; float w=textureLod(uWebT,r/L+uNode+off,log2(max(f/L*1024.,1e-3))).r/uWebMean; return pow(max(w,.03),ss(.00004,.0007,f/L)*mix(1.,.55,ss(.0010,.0045,f/L))); }
void main(){
  vec3 d=rayDir(); if(d.z>-1e-4) discard; float t=-uCam.z/d.z; vec2 q=uCam.xy+d.xy*t; float f=t*uPix/-d.z; float lf=log(max(f,1e-12))/2.302585;
  vec2 c=vec2(q.x+uFocal.z,q.y); vec2 ip=floor(c+.5), fr=c-ip; vec2 P=vec2(uFocal.x+c.x,uFocal.y-c.y)+.5;
  vec2 A=(P-vec2(${VIEW_X}.,${VIEW_Y}.))/${ART_S}.; vec3 col;
  if(A.x>0.&&A.y>0.&&A.x<${ART_W}.&&A.y<${ART_H}.) col=fetchAA(uGame,A,vec2(${ART_W}.,${ART_H}.),f/${ART_S}.); else col=fetchAA(uFB,P,vec2(${FB_W}.,${FB_H}.),f);
  col=col*.985+vec3(.0035,.004,.0065)*(1.+3.*ss(.12,.01,f)); // 꺼진 픽셀로도 백라이트가 샌다
  float sx=(fr.x+.5)*3.; float s=clamp(floor(sx),0.,2.); float lx=sx-s-.5;
  float ex=max(f*3.,.02), ey=max(f,.012); vec2 k=vec2(abs(lx),abs(fr.y)); float cr=length(max(k*vec2(.333,1.)-vec2(.133-.05,.43-.05),0.));
  float m=(1.-ss(.40-ex,.40+ex,k.x))*(1.-ss(.43-ey,.43+ey,k.y))*(1.-ss(.05,.05+ey,cr));
  float g=1.; vec2 off=vec2(0.);
  if(f<.12){ ivec3 id=ivec3(ivec2(ip),int(s)); bool home=id==ivec3(0,0,2); off=home?vec2(0.):h3(id).xy;
    vec2 w=home?q:vec2(lx/3.,fr.y);
    g=webO(w,.8,f,off,.35)*webO(w,.117,f,off*1.7,2.1)*webO(w,.0167,f,off*2.3,4.2)*webO(w,.0024,f,off*3.1,.9);
    g=g/(1.+.16*g)*1.16; g=mix(g,1.,ss(.02,.12,f)); }
  float avg=ss(.14,.5,f); m=mix(m,.667,avg);
  vec3 pr=vec3(1.,.05,.03), pg=vec3(.05,1.,.07), pb=vec3(.06,.13,1.); 
  vec3 deep=vec3(.62,.72,1.); float dp=ss(-3.0,-4.4,lf);
  vec3 sc=s<.5?pr*col.r:s<1.5?pg*col.g:mix(pb,deep,dp)*col.b; vec3 mean=(pr*col.r+pg*col.g+pb*col.b)/3.;
  vec3 e=mix(sc*g,mean,avg)*m*4.5;
  e+=mean*.05*(1.-avg)*ss(-6.,-2.5,lf); // 셀 사이로 번지는 빛
  float macro=mix(.34,1.,ss(-1.9,-.1,lf))*ss(-6.1,-2.5,lf);
  o=vec4(e*macro*uGain,1.);
}`;

// ── 행성 표면 공용 함수: 도시 블록부터 대륙까지 같은 좌표(도시 중심 방위등거리, m)로 계산
const GL_LAND = `
#define RP 6.4e6
uniform vec3 uC; uniform float uCp,uFlat,uLam,uW; uniform sampler2D uN,uWebT; uniform float uWebMean; uniform vec3 uSun;
vec4 N(vec2 p,float L,float f){ float l=log2(max(f*512./L,1e-3)); return mix(textureLod(uN,p/L,l),vec4(.5,.5,.32,.5),L>5e6?0.:ss(.6,2.1,l)); }
float W(vec2 p,float L,float f){ return textureLod(uWebT,p/L,log2(max(f*1024./L,1e-3))).r/uWebMean; }
float shellT(vec3 d,float a){
  if(uFlat>.5) return (a-uC.y)/d.y;
  vec3 C=uC+vec3(0.,RP,0.); float b=dot(C,d); if(b>0.) return -1.; float lq=length(C-b*d), disc=(RP+a-lq)*(RP+a+lq); if(disc<0.) return -1.;
  return (uCp-2.*RP*a-a*a)/(-b+sqrt(disc)); }
vec2 loc(vec3 p){ if(uFlat>.5) return p.xz; float r=length(p.xz); return p.xz*(r<1.?1.:atan(r,p.y+RP)*RP/r); }
float riverZ(float x){ return 400.+160.*sin(x/1100.)+90.*sin(x/470.)+2600.*(1.-cos(x/9000.)); }
float landH(vec2 p,float f){
  float h=(N(p+vec2(5.1e6,9.0e6),2.6e7,f).r-.47)*1.1+(N(p,3.1e6,f).g-.5)*.42+(N(p,3.3e5,f).r-.5)*.13+(N(p,3.1e4,f).g-.5)*.03;
  float r=length(p); float k=exp(-sq(r/1.5e5)); float loch=dot(p,vec2(-.55,-.83))/7e4+.17+(N(p,9e4,f).r-.5)*.5+(N(p,1.4e4,f).g-.5)*.08; return mix(h,loch,k); }
float urban(vec2 p,float f){ float r=length(p); float m=exp(-pow(r/1.5e4,1.25))*1.25+(N(p,7e4,f).r-.5)*1.1*exp(-r/4.5e4);
  float t=ss(.52,.9,N(p,1.25e6,f).b)*ss(.42,.62,N(p,5.5e6,f).r)+.5*ss(.6,.95,N(p+3e4,2.6e5,f).b)*ss(.5,.7,N(p,2.1e6,f).g); return clamp(max(m,t),0.,1.); }
float spark(vec2 p,float f){ float l=log2(max(f,.01)), i=floor(l), a=l-i; float s0=textureLod(uN,p/(exp2(i)*430.),0.).a, s1=textureLod(uN,p/(exp2(i+1.)*430.),0.).a; float s=mix(s0,s1,a); return s*s*s*5.5; }
float hill(vec2 p,float f){ float r=length(p); return ss(.60,.66,N(p+vec2(2300.,-1500.),1.25e4,f).g+.06*(N(p,2100.,f).r-.5))*ss(900.,1700.,r); }
float hfog(float t,float y0,float y1){ const float H=700.; float dy=y0-y1; float e=abs(dy)<1.?exp(-y0/H):H*(exp(-max(y1,-50.)/H)-exp(-y0/H))/dy; return 1.-exp(-t*e/8500.); }
const vec3 HAZE=vec3(.030,.026,.036);
`;
const GL_SKY = `
vec3 lowSky(vec3 d){ float y=max(d.y,.012); vec2 p=uC.xz+d.xz*max(1300.-uC.y,60.)/y; float f=1300./y*uPix/y; vec2 q=p+vec2(uW*6.,0.)*0.; float n=N(q,14000.,f).g*.55+N(q+900.,3700.,f).r*.45; float m=N(q,30000.,f).r;
  vec3 c=mix(vec3(.010,.014,.026),vec3(.085,.066,.070),n*n*1.5)*(.55+.9*m); return mix(c,HAZE,exp(-d.y*7.)); }
`;
const FS_PLANET = GL_HEAD + GL_RAY + GL_LAND + GL_SKY + `
out vec4 o;
float g2(float d2,float s,float f){ float q=s*s+f*f*.3; return exp(-d2/(2.*q))*s*s/q; }
vec3 street(vec2 p,float f){
  vec2 a=p-vec2(50.,30.); vec2 ip=round(a/100.); vec2 dl=a-ip*100.; bool ax=mod(ip.x,5.)==0., az=mod(ip.y,4.)==0.; float wx=ax?13.:5.5, wz=az?13.:5.5;
  float rz=riverZ(p.x), hw=215., wd=(hw-abs(p.y-rz)); float river=ss(-f-1.,f+1.,wd); bool bridge=ax&&abs(dl.x)<wx+2.;
  ivec2 cell=ivec2(floor((p-vec2(50.,30.))/100.)); float ph=h1(cell); vec3 nn=N(p,240.,f).rga;
  float hl=hill(p,f); vec4 dn=N(p,5600.,f), dm=N(p+700.,1700.,f); float dist=mix(.30,1.75,ss(.30,.72,dn.r*.6+dm.g*.4)); if(!ax&&h1(ivec3(int(ip.x),int(floor(p.y/300.)),21))<.30) dl.x=49.; if(!az&&h1(ivec3(int(ip.y),int(floor(p.x/300.)),22))<.30) dl.y=49.;
  float edge=max(f,.4); float rd=max(1.-ss(wx-edge,wx+edge,abs(dl.x)),1.-ss(wz-edge,wz+edge,abs(dl.y)));
  vec3 c=vec3(.016,.017,.021)*(.6+nn.x); 
  float bank=(1.-ss(290.,325.,abs(p.y-rz)))*(1.-river); if(ph<.12||bank>.01) c=mix(c,vec3(.007,.013,.010)*(.5+1.6*nn.z)+vec3(.05,.045,.03)*(1.-ss(1.5,2.5+f,abs(abs(p.y-rz)-262.-12.*sin(p.x/70.))))*bank+vec3(1.,.72,.42)*1.6*g2(sq(length(vec2(p.x-round(p.x/24.)*24.,abs(p.y-rz)-262.-12.*sin(p.x/70.)))),1.3,f)*bank,ph<.12?.9:.9*bank);
  float puddle=ss(.48,.62,nn.x); c=mix(c,vec3(.020,.022,.030)*(.7+.6*puddle),rd);
  // 차선
  if(f<.6){ float mk=(1.-ss(.08,.12+f,abs(abs(dl.x)-.25)))*float(ax)+(1.-ss(.08,.12+f,abs(abs(dl.y)-.25)))*float(az); c+=vec3(.10,.08,.03)*mk*rd*(1.-ss(.2,.6,f)); }
  // 가로등: 길 양옆 33m 간격
  vec2 sp=p-round(p/33.33)*33.33; float cx=abs(abs(dl.x)-wx), cz=abs(abs(dl.y)-wz);
  float bx=ax||h1(ivec2(int(ip.x),3))>.25?1.:.4, bz=az||h1(ivec2(int(ip.y),5))>.25?1.:.4;
  float pool=(g2(sq(sp.y)+sq(cx),6.5,f)*bx+g2(sq(sp.x)+sq(cz),6.5,f)*bz), core=(g2(sq(sp.y)+sq(cx),.55,f)*bx+g2(sq(sp.x)+sq(cz),.55,f)*bz);
  vec3 lamp=mix(vec3(1.,.50,.18),vec3(1.,.83,.62),ss(.45,.62,dm.r)); 
  vec3 L=lamp*(pool*.26+core*8.)*dist*(ax||az?1.35:.8);
  // 자동차: 90초에 정수 칸만큼 움직여 이음매가 맞는다
  for(int k=0;k<2;k++){ float along=k==0?p.y:p.x, off=k==0?dl.x:dl.y, wd2=k==0?wx:wz; bool big=k==0?ax:az; float id=k==0?ip.x:ip.y; float side=sign(off); float lanes=big?2.:1.; float lw=wd2/(lanes*1.15);
    float ln=clamp(floor(abs(off)/lw),0.,lanes-1.); float cyc=big?56.:30.; float s=(along*side+uW/90.*cyc*22.)/22.; float ci=floor(s); float r=h1(ivec3(int(mod(ci,cyc)),int(id)*7+int(ln)+k*900,int(side)+3)); if(r<(big?.62:.22)){
      float x=(s-ci-.5+(r-.3)*.6)*22.; float y=abs(off)-(ln+.55)*lw; bool front=side>0.; float hd=sq(max(abs(y)-.6,0.)); vec3 cc=front?vec3(1.,.93,.78):vec3(1.,.07,.03);
      L+=cc*(g2(sq(x)*.6+hd,.5,f)*(front?9.:5.)+g2(sq(x-3.)*.12+sq(y),1.6,f)*(front?.35:.12)); } }
  c+=L*(.35+.65*rd);
  c+=vec3(1.,.62,.34)*.016*(1.-rd)*(1.+nn.z)*dist;
  c=mix(c,vec3(.0050,.0085,.0095)*(.4+1.5*nn.z+.8*N(p,900.,f).g)+vec3(1.,.6,.3)*.9*g2(sq(length(fract(p/170.+.2*nn.xy)-.5)*170.),1.2,f),hl);
  if(river>0.&&!bridge){ float ds=(p.y-(rz-hw)), db=((rz+hw)-p.y); float wv=(N(p+vec2(uW/90.*120.*4.,0.),120.,f).r-.5); vec2 rp=p+vec2(wv*14.,0.); float sc=pow(textureLod(uN,vec2(rp.x/520.,.37+rp.y*.00006),max(log2(f*512./520.),1.)).a,3.)*3.; vec3 hue=.6+.4*cos(vec3(0.,.9,1.7)+h1(ivec2(floor(rp.x/21.),9))*2.6);
    vec3 w=vec3(.007,.011,.018)*(1.+wv*1.2)+hue*vec3(1.,.70,.46)*sc*(.30*exp(-ds/70.)+.05*exp(-db/50.))*(.75+wv*1.1); c=mix(c,w,river); }
  if(bridge&&river>0.){ c+=vec3(1.,.6,.3)*g2(sq(abs(dl.x)-wx-1.),.7,f)*.6*river; }
  return c; }
void main(){
  vec3 d=rayDir(); vec3 C=uC+vec3(0.,RP,0.); 
  if(uFlat>.5&&d.y>-1e-4){ o=vec4(lowSky(d),1.); return; }
  float t=shellT(d,0.); float b=dot(C,d); vec3 q=C-b*d; float lq=length(q);
  if(t<0.){ if(b>0.&&uFlat<.5&&uC.y>1e5){ o=vec4(0.); return; }
    float a=max(lq-RP,0.), e=exp(-a/4.2e4)+.35*exp(-a/1.3e5); float mu=dot(q/lq,uSun); float sf=ss(-.22,.30,mu); vec3 c=mix(vec3(1.,.36,.12),vec3(.30,.58,1.),ss(-.10,.16,mu))*sf*2.2+vec3(.035,.075,.085)*.5; o=vec4(c*e,sat(e*.5)); return; }
  vec3 p=uC+d*t; vec3 n=uFlat>.5?vec3(0.,1.,0.):normalize(p+vec3(0.,RP,0.)); float mu=max(-dot(d,n),.03); float f=t*uPix/sqrt(mu); vec2 g=loc(p);
  float h=landH(g,f), e=max(f/9e4,.0015), land=ss(-e,e,h); float ur=urban(g,f)*land;
  float ndl=dot(n,uSun); float day=ss(-.06,.22,ndl);
  // 낮의 색: 지형
  vec4 n0=N(g,2.2e6,f), n1=N(g,2.6e5,f), n2=N(g,2.4e4,f), n3=N(g,2600.,f); float rough=n1.g*.5+n2.r*.3+n3.r*.2; float dry=ss(.35,.65,N(g,9e6,f).g);
  vec3 alb=mix(vec3(.05,.10,.035),vec3(.30,.22,.12),dry); alb=mix(alb,vec3(.16,.14,.12),ss(.52,.7,rough+h*.25)); alb*=.55+.95*rough; alb=mix(alb,vec3(.75,.8,.85),ss(.60,.72,rough*.7+h*.35));
  vec3 sea=mix(vec3(.010,.035,.075),vec3(.03,.12,.15),ss(-.06,0.,h))*(.75+.5*n1.r); alb=mix(sea,alb,land);
  float gl=0.; if(land<1.){ vec3 hv=normalize(uSun-d); gl=pow(max(dot(n,hv),0.),60.)*day*(1.-land); }
  vec3 c=alb*(max(ndl,0.)*2.4*vec3(1.,.95,.86)+vec3(.05,.07,.11)*day)+vec3(1.,.8,.5)*gl*1.2;
  c+=alb*vec3(.085,.14,.26)*(.55+.9*n2.g); // 달빛
  // 밤의 색: 빛 그물
  float far=ss(14.,60.,f);
  float rd=W(g,2.1e4,f), rd2=W(g,2.6e5,f), rd3=W(g,1.3e6,f); vec3 warm=mix(vec3(1.,.52,.2),vec3(1.,.80,.52),n2.g);
  vec3 lit=warm*spark(g,f)*(ur*ur*(.26+.12*rd)*(.65+.35*rd2)+land*.010*rd2*rd2*ss(.45,.68,n0.r)*ss(.35,.65,n1.g)+land*.0035*rd3*rd3*ss(.4,.6,n0.g))*(1.-day);
  if(far<1.){ vec3 s=street(g,f)*mix(.35,1.,ur)*mix(1.,.06,1.-land); c=mix(s,c+lit*1.5,far); } else c+=lit*1.5;
  // 대기
  float gr=pow(sat(1.-mu),3.2); float sf=ss(-.25,.25,ndl); vec3 at=mix(vec3(1.,.40,.16),vec3(.30,.56,1.),ss(-.12,.15,ndl))*sf; float hi=1.-uFlat*1.; 
  c=mix(c,at*.85+vec3(.012,.026,.034),gr*.75*ss(4.6,5.8,uLam)); c+=at*.05*day;
  float fg=hfog(t,uC.y,0.); c=mix(c,HAZE*mix(.35,1.,ur),fg*(1.-ss(5.5,7.,uLam)));
  float cov=uFlat>.5?1.:sat((RP-lq)/max(-b*uPix,1.)+.5);
  o=vec4(c*cov,cov);
}`;

const FS_CLOUD = GL_HEAD + GL_RAY + GL_LAND + `
uniform sampler3D uN3; uniform vec4 uHole; out vec4 o; const float B0=1300.,B1=3700.;
float cap(vec2 p){ vec2 b=uHole.zw; float h=clamp(dot(p,b)/dot(b,b),0.,1.); vec4 n=textureLod(uN,p/2.1e4,3.); return length(p-b*h)*(.75+.5*n.r)+(n.g-.5)*2600.; }
float weather(vec2 p,float f){ vec2 s=(textureLod(uN,p/1.5e7,4.2).rg-.5)*1.7e6; vec2 q=p+s; float w=(N(q,1.0e7,f).g-.5)*1.15+(N(q*vec2(1.,1.8),2.6e6,f).r-.5)*.75+(N(p+s*.25,4.1e5,f).g-.5)*.95+(N(p,6.4e4,f).r-.5)*.80+(N(p,1.1e4,f).g-.5)*.2*(1.-ss(7.,40.,f)); return w; }
float dens(vec2 p,float h,float al,float f){
  float w=weather(p,f); float n=0.; float l=log2(max(f*64./5600.,1e-3)); float dk=1.-.88*ss(7.,55.,f); n+=(textureLod(uN3,vec3(p.x,al,p.y)/5600.,l).r-.5)*1.05*dk; n+=(textureLod(uN3,vec3(p.x,al,p.y)/1500.+.37,l+1.9).r-.5)*.5*dk; n+=(textureLod(uN3,vec3(p.x,al,p.y)/410.+.11,l+3.77).r-.5)*.22;
  float k=1.-ss(700.,3300.,cap(p)); return clamp((w*.75+n+.09-h*.42-k*1.7)*mix(3.2,2.1,ss(10.,60.,f)),0.,1.)*ss(0.,.13,h)*ss(1.,.72,h); }
vec3 litC(vec2 p,float h,float dd,float f,float day,float ndl){ float ur=urban(p,max(f,3e3)); vec3 moon=vec3(.115,.150,.225)*(.22+.78*h)*dd; vec3 city=vec3(.36,.20,.095)*ur*exp(-h*2.6); vec3 su=mix(vec3(1.,.42,.18),vec3(1.,.96,.9),ss(-.02,.25,ndl))*1.25*day*(.45+.55*h)*dd; return moon+city+su; }
void main(){
  vec3 d=rayDir(); if(uFlat>.5&&d.y>-1e-3){ o=vec4(0.); return; }
  float t1=shellT(d,B0); if(t1<=0.){ o=vec4(0.); return; } float t0=uC.y>B1?max(shellT(d,B1),0.):0.;
  float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 pm=uC+d*mix(t0,t1,.5); vec3 n=uFlat>.5?vec3(0.,1.,0.):normalize(pm+vec3(0.,RP,0.)); float ndl=dot(n,uSun), day=ss(-.08,.2,ndl); float mu=max(-dot(d,n),.05); 
  float far=ss(4.9,5.5,uLam); vec3 acc=vec3(0.); float tr=1.;
  float hA=uC.y>B1?1.:(uC.y-B0)/(B1-B0); vec2 drift=220.*vec2(cos(uW*TAU/90.),sin(uW*TAU/90.));
  if(far<1.){ const int NS=20; float dt=(t1-t0)/float(NS);
    for(int i=0;i<NS;i++){ float s=(float(i)+ign)/float(NS); float t=mix(t0,t1,s); vec3 p=uC+d*t; float h=hA*(1.-s); vec2 g=loc(p)+drift; float f=t*uPix/sqrt(mu); float al=mix(B0,B1,h); float q=dens(g,h,al,f); if(q>.003){ float q2=dens(g+vec2(260.,-330.),min(h+.16,.99),al+380.,f*1.5); float a=1.-exp(-q*dt/210.); acc+=tr*a*litC(g,h,exp(-q2*2.6)*1.05+.10,f,day,ndl); tr*=1.-a; if(tr<.015) break; } } }
  vec4 near=vec4(acc,1.-tr), fr=vec4(0.);
  if(far>0.){ vec2 g=loc(pm); float f=t1*uPix/sqrt(mu); float w=weather(g,f), q=ss(-.12,.34,w-.02); float w2=weather(g+vec2(9e3+f*3.,-1.2e4-f*3.),f*1.5); float sh=clamp(.72+(w-w2)*2.8+w*.35,.25,1.3); q*=ss(700.,3300.,cap(g)); fr=vec4(litC(g,.8,sh,f,day,ndl)*q,q)*vec4(vec3(1.),1.)*.92; }
  o=mix(near,fr,far);
  float fe=uFlat>.5?1.:1.; o*=fe;
}`;

// ── 건물: 도시 전체가 같은 셰이더. 창문은 칸마다 켜지고 꺼지는 시간표가 있다.
const VS_CITY = GL_HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 iB; layout(location=3) in vec4 iH;
uniform mat4 uVP; uniform vec3 uCamL; out vec3 vP; out vec3 vL; flat out vec3 vN; flat out vec4 vB; flat out vec4 vH;
void main(){ vec3 s=vec3(iB.z,iH.x,iB.w), m=vec3(uCamL.x<iB.x?-1.:1.,1.,uCamL.z<iB.y?-1.:1.), a=aP*m; /* 카메라 쪽 두 벽과 지붕만 그린다 */ vL=(a+vec3(.5,0.,.5))*s; vP=vec3(iB.x,iH.w,iB.y)+a*s; vN=aN*m; vB=vec4(s,0.); vH=iH; gl_Position=uVP*vec4(vP,1.); }`;
const FS_CITY = GL_HEAD + GL_RAY + `
in vec3 vP; in vec3 vL; flat in vec3 vN; flat in vec4 vB; flat in vec4 vH; uniform vec3 uCamL; uniform float uW,uFade,uHoleOpen,uAltC; uniform sampler2D uN; out vec4 o;
const vec3 HAZE=vec3(.030,.026,.036);
float hfog(float t,float y0,float y1){ const float H=700.; float dy=y0-y1; float e=abs(dy)<1.?exp(-y0/H):H*(exp(-y1/H)-exp(-y0/H))/dy; return 1.-exp(-t*e/8500.); }
float boxf(float x,float a,float f){ return clamp((min(x+f*.5,a)-max(x-f*.5,-a))/f,0.,1.); }
vec3 winCol(float r){ return r<.55?vec3(1.,.66,.34):r<.80?vec3(1.,.82,.58):r<.93?vec3(.72,.86,1.):vec3(.48,.60,1.); }
void main(){
  float ty=vH.z; int seed=int(vH.y*65535.); bool home=ty>8.5; vec3 V=vP-uCamL; float dist=length(V); vec3 c;
  float gy=max(vP.y-(${GROUND_Y}),0.); 
  if(vN.y>.5){ float f=dist*uPix; vec4 n=textureLod(uN,vP.xz/60.,log2(max(f*512./60.,1e-3))); c=vec3(.020,.022,.027)*(.6+n.r); vec2 e=min(vL.xz,vB.xz-vL.xz); float rim=1.-ss(.3,.5+f,min(e.x,e.y)); c+=vec3(.02,.02,.022)*rim; float pd=ss(.6,.75,n.g); c+=vec3(.010,.012,.02)*pd; if(ty>4.5&&ty<5.5) c=vec3(.03,.03,.035); }
  else if(ty>4.5&&ty<5.5){ c=vec3(.030,.031,.036)+vec3(1.,.6,.3)*.012; } // 옥상 설비
  else if(ty>5.5&&ty<6.5){ c=vec3(3.6,.12,.06)*(.25+.75*ss(.3,.9,sin((uW*30./90.+vH.y)*TAU)*.5+.5)); } // 항공 장애등(90초에 30번)
  else {
    bool sx=abs(vN.x)>.5; float u=sx?vL.z:vL.x, v=vL.y, wid=sx?vB.z:vB.x; float fd=dist*uPix; vec3 vd=V/dist; float ca=max(abs(dot(vd,vN)),.12); float fu=fd/ca, fv=fd*max(1.,abs(vd.y)/ca*.6+.6);
    vec2 cs=ty<.5||home?vec2(4.4,2.7):ty<1.5?vec2(3.0,3.4):ty<2.5?vec2(1.7,3.6):vec2(5.2,3.1); if(!home) cs.x=wid/max(1.,floor(wid/cs.x)); 
    vec2 id=floor(vec2(u,v)/cs); vec2 q=vec2(u,v)-(id+.5)*cs; vec2 hs=ty<.5||home?vec2(1.3,.70):ty<1.5?vec2(1.05,1.1):ty<2.5?vec2(.80,1.45):vec2(1.9,.85); vec2 ctr=home?vec2(0.,.20):ty<.5?vec2(0.,.30):vec2(0.);
    hs=min(hs,cs*.47); q-=ctr; int fc=sx?(vN.x>0.?1:2):(vN.z>0.?3:4); vec3 r=h3(ivec3(int(id.x)+fc*64,int(id.y),seed)); vec3 r2=h3(ivec3(int(id.x)+fc*64,int(id.y)+500,seed));
    float duty=ty<.5||home?.44:ty<1.5?.36:ty<2.5?.30:.22; if(ty>1.5&&ty<2.5) duty*=.4+1.5*h1(ivec3(int(id.y),seed,9));
    float per=2.+floor(r.y*7.); float ph=fract(uW/90.*per+r.x); float e=.0030*per; float on=ss(0.,e,ph)*(1.-ss(duty,duty+e,ph)); // 각 창문의 점등 시간표
    float mixf=ss(.45,1.6,fd/min(cs.x,cs.y)); float cov=boxf(q.x,hs.x,max(fu,.012))*boxf(q.y,hs.y,max(fv,.012)); float mean=4.*hs.x*hs.y/(cs.x*cs.y); cov=mix(cov,mean,mixf);
    vec3 wc=winCol(r.z)*(.35+1.1*r2.x*r2.x); 
    vec3 lit=wc*on; vec3 lm=vec3(1.,.70,.42)*duty*.90; 
    bool near=fd<.05&&(home||ty<.5); 
    if(near&&fc==3){ // 이웃집 창 안쪽: 가짜 방(interior mapping)
      vec2 z=q; vec3 rd=vd; vec3 ro=vec3(z,0.); vec3 bx=vec3(2.0,1.25,3.0); vec3 tt=(sign(rd)*bx.xyy*vec3(1.,1.,0.)-ro*vec3(1.,1.,0.))/rd; float tz=3./max(-rd.z,1e-3); float tm=min(min(tt.x>0.?tt.x:1e3,tt.y>0.?tt.y:1e3),tz); vec3 hp=ro+rd*tm; float w=.55+.45*exp(-length(hp-vec3(0.,.9,-1.6))*.7)*2.2; vec3 wall=mix(vec3(.9,.8,.65),h3(ivec3(seed,id))*.6+.35,.5); if(tm==tz){ float sh=step(.0,sin(hp.x*3.+r.x*9.))*step(hp.y,-.1+.5*r2.y); wall*=1.-.7*sh; if(abs(hp.x-(r2.z-.5)*2.)<.4&&abs(hp.y-.35)<.28) wall=mix(wall,h3(ivec3(id,seed+4)),.8); }
      lit=wc*w*wall*on*1.25; 
      float cu=ss(hs.x*(1.-.75*r2.y),hs.x*(1.-.75*r2.y)-.03,abs(q.x)); vec3 cc=wc*mix(.24,.5,.5+.5*sin(q.x*38.+sin(q.y*2.)))*on*(h3(ivec3(id,seed)).zyx*.4+.6); lit=mix(cc,lit,cu); if(r2.z>.72&&r2.y<.5){ float px=(r2.x-.5)*1.3+.18*sin(uW*TAU*3./90.+r.x*9.); float bd=length((q-vec2(px,-.05))*vec2(1.,.95))-.13; bd=min(bd,max(abs(q.x-px)-.24,q.y+.22)); lit*=mix(.12,1.,ss(-.01,.02,bd)); } }
    vec3 glass=vec3(.010,.013,.020)+vec3(.022,.028,.042)*ss(-.6,.9,q.y)+HAZE*.12; glass+=winCol(r2.y)*.010*(1.-on);
    if(fd<.25&&(home||ty<.5)){ float fr=min(min(hs.x-abs(q.x),hs.y-abs(q.y)),abs(abs(q.x)-hs.x*.0)-.0); float k=(1.-ss(.045,.055+fu,fr))*(1.-ss(.1,.25,fd)); lit=mix(lit,vec3(.05,.05,.055),k); glass=mix(glass,vec3(.05,.05,.055),k); }
    float wn=textureLod(uN,vec2(u+vN.x*9.,v)/26.,log2(max(fd*512./26.,1e-3))).r, wn2=textureLod(uN,vec2(u,v*.12)/5.,log2(max(fd*512./5.,1e-3))).g;
    vec3 wall=(ty<.5||home?vec3(.036,.037,.043):ty<1.5?vec3(.045,.033,.029):ty<2.5?vec3(.014,.018,.026):vec3(.034,.032,.034))*(.45+.75*wn)*(.6+.8*wn2);
    if(fd<.2){ float jn=min(abs(fract(v/cs.y)-.0),1.-fract(v/cs.y))*cs.y; float jx=min(fract(u/cs.x),1.-fract(u/cs.x))*cs.x; wall*=1.-.45*(1.-ss(.012,.02+fd,min(jn,jx)))*(1.-ss(.08,.2,fd)); float sill=boxf(q.x,hs.x+.08,fd)*boxf(q.y+hs.y+.05,.05,fd); wall+=vec3(.045,.046,.052)*sill; float spill=exp(-length(max(abs(q)-hs,0.))*4.); wall+=wc*on*.045*spill; }
    vec3 st=vec3(1.,.58,.26)*(.055*exp(-gy/7.)+.012*exp(-gy/40.)); wall+=wall*st*28.*.5; wall+=vec3(.10,.09,.10)*.02;
    if(!sx&&fd<.14&&(home||ty<.5)&&r2.x>.42&&!(home&&id.x==5.&&id.y==8.)){ vec2 z=q-vec2(r2.y<.5?-.62:.62,-1.10); float k=boxf(z.x,.38,fd)*boxf(z.y,.25,fd)*(1.-ss(.07,.14,fd)); float w=length(z-vec2(-.10,0.)); vec3 ac=vec3(.105,.108,.112)*(.8+.5*ss(-.25,.25,z.y)); ac*=mix(1.,.30,(1.-ss(.19,.20+fd,w))*(.55+.45*sin(w*150.)*(1.-ss(.006,.02,fd)))); wall=mix(wall*(1.-.5*boxf(z.x+.03,.40,.1)*boxf(z.y+.10,.30,.1)*(1.-ss(.07,.14,fd))),ac,k); }
    bool shop=gy<cs.y&&!home; if(shop){ vec3 sg=.55+.45*cos(vec3(0.,2.1,4.2)+h1(ivec3(seed,int(u/9.),fc))*TAU); float k=ss(.45,.6,h1(ivec3(seed+3,int(u/9.),fc))); lit=mix(lit,sg*1.3,k); on=max(on,k); lm=mix(lm,sg*.5,.3); }
    vec3 near3=mix(wall,mix(glass,lit,on),cov); vec3 farc=mix(wall,lm+glass,mean); 
    float gr=textureLod(uN,vec2(u,v)/90.+vH.y*7.,log2(max(fd*512./90.,1e-3))).a; float bh=h1(ivec3(seed,1,77)); farc=mix(wall,(lm*mix(vec3(1.,.82,.66),ty>.5&&ty<2.5?vec3(.62,.82,1.15):vec3(1.05,.98,.9),h1(ivec3(seed,2,77)))*(.35+1.5*bh*bh)+glass),mean); c=mix(near3,farc*(.10+2.2*gr*gr),mixf);
    if(ty>1.5&&ty<2.5){ float top=boxf(v-vB.y+1.2,.5,max(fv,.05)); vec3 sg=.5+.5*cos(vec3(0.,1.9,3.8)+vH.y*TAU*3.); c+=sg*top*2.2*step(.5,vH.y); }
    if(home&&fc==3&&id.x==5.&&id.y==8.){ if(all(lessThan(abs(q),hs))){ if(uHoleOpen>.5) discard; c=mix(c,vec3(1.35,.95,.72),cov*1.4); } }
  }
  float t=dist; float fg=hfog(t,uCamL.y-(${GROUND_Y}),gy); c=mix(clamp(c,0.,12.),HAZE,fg); o=vec4(c*uFade,uFade);
}`;

// ── 방: 조명은 시작할 때 정점에 구워 둔 값(모니터/스탠드/꼬마전구/주변광)을 쓴다
const VS_ROOM = GL_HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec3 aU; layout(location=4) in vec4 aL;
uniform mat4 uVP; uniform float uW; out vec3 vP,vN,vC; out vec3 vU; out vec4 vL;
void main(){ vec3 p=aP; if(aU.z>9.5&&aU.z<10.5){ float k=ss(1.0,-1.1,p.y); p.z+=k*.05*sin(p.x*3.+uW*TAU*9./90.); p.x+=k*.02*sin(uW*TAU*14./90.+p.y*2.); } vP=p; vN=aN; vC=aC; vU=aU; vL=aL; gl_Position=uVP*vec4(p,1.); }`;
const FS_ROOM = GL_HEAD + `
in vec3 vP,vN,vC,vU; in vec4 vL; uniform vec3 uCamL; uniform float uW,uPix,uAdapt; uniform sampler2D uN,uAtlas; out vec4 o;
vec4 T(vec2 p,float L,float f){ return textureLod(uN,p/L,log2(max(f*512./L,1e-3))); }
void main(){
  vec3 n=normalize(vN), V=uCamL-vP; float dist=length(V), f=dist*uPix; V/=dist; if(!gl_FrontFacing) n=-n; int m=int(vU.z+.5); vec3 a=vC; float gloss=.12, sh=18.; vec3 em=vec3(0.);
  vec2 pl=abs(n.y)>.7?vP.xz:abs(n.x)>.7?vP.zy:vP.xy;
  if(m==1){ vec2 q=pl; float g=T(vec2(q.x*.16,q.y),.42,f).r, k=T(vec2(q.x*.05,q.y),.09,f).g; a*=.62+.55*g+.3*k; gloss=.32; sh=42.; }
  else if(m==2){ float wp=smoothstep(.40,.44,abs(fract(pl.x/.11)-.5)*2.)*.5+smoothstep(.93,.97,abs(fract(pl.x/.11)-.5)*2.)*.5; a*=(.74+.44*T(pl,1.7,f).r+.34*(T(pl,.16,f).r-.5)+.20*(T(pl,.05,f).a-.5))*mix(1.,.90+.16*wp,1.-ss(.012,.05,f)); gloss=.03; }
  else if(m==3){ float pk=floor(pl.x/.14); float l=pl.y+h1(ivec2(int(pk),2))*3.; float jn=min(abs(fract(pl.x/.14)-.5)*-1.+.5,abs(fract(l/.9)-.5)*-6.4+3.2)*.14; a*=(.6+.5*h1(ivec2(int(pk),int(floor(l/.9)))))*(.65+.7*T(vec2(pl.x,pl.y*.12),.3,f).r)*mix(.45,1.,ss(.0,.004+f,jn)); gloss=.22; sh=30.; }
  else if(m==4||m==6){ vec3 t=texture(uAtlas,vU.xy).rgb; if(m==6) em=t*1.15*vC; else a=t*vC; gloss=.10; }
  else if(m==5){ em=a; a=vec3(0.); }
  else if(m==7){ a*=.72+.45*T(pl,.05,f).a+.3*(T(pl,.5,f).r-.5); gloss=.02; }
  else if(m==8){ gloss=.75; sh=70.; }
  else if(m==10){ a*=.7+.35*T(vec2(pl.x,pl.y*.3),.3,f).r; gloss=.02; em=a*vec3(1.,.62,.35)*.035; }
  vec3 mon=vec3(.62,.66,1.05), lam=vec3(1.75,1.02,.50), fai=vec3(1.,.55,.30);
  float fl=1.+.018*sin(uW*TAU*11./10.)+.012*sin(uW*TAU*2.3);
  vec4 B=clamp(vL,0.,6.); a=clamp(a,0.,4.); vec3 L=mon*B.r*1.7*fl+lam*B.g+fai*B.b+vec3(.060,.062,.085)*B.a;
  vec3 c=a*L; 
  { vec3 l=normalize(vec3(0.01,-.04,.04)-vP); float s=pow(max(dot(n,normalize(l+V)),0.),sh); c+=mon*s*gloss*B.r*1.1; l=normalize(vec3(-.60,.07,.10)-vP); s=pow(max(dot(n,normalize(l+V)),0.),sh); c+=lam*s*gloss*B.g*.8; float fr=pow(sat(1.-dot(n,V)),4.); c+=(mon*B.r*.4+fai*B.b*.35+vec3(.03,.035,.05)*B.a)*fr*(gloss+.05); }
  o=vec4(clamp(c+em,0.,12.)*uAdapt,1.);
}`;
// 창유리의 빗방울
const VS_GLASS = GL_HEAD + `layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vP; void main(){ vP=aP; gl_Position=uVP*vec4(aP,1.); }`;
const FS_GLASS = GL_HEAD + `
in vec3 vP; uniform vec3 uCamL; uniform float uW,uPix; out vec4 o;
void main(){ vec3 V=vP-uCamL; float dist=length(V); float f=dist*uPix; vec3 c=vec3(0.); float a=.10; vec2 p=vP.xy;
  for(int k=0;k<3;k++){ float L=k==0?.047:k==1?.021:.009; vec2 q=p; float col=floor(q.x/L); if(k==0){ float sp=6.+floor(h1(ivec2(int(col),1))*9.); q.y+=uW/90.*sp*L*2.*8.; } vec2 g=vec2(q.x/L,q.y/(L*(k==0?2.:1.))); ivec2 id=ivec2(floor(g)); if(k==0) id.y=int(mod(float(id.y),8.)); vec3 r=h3(ivec3(id,k)); vec2 e=(fract(g)-.5)*vec2(1.,k==0?2.:1.)-(r.xy-.5)*.5; float rad=(.10+.22*r.z*r.z)*step(k==0?.80:.66,r.y); float dd=length(e*vec2(1.,k==0?.75:1.)); float ff=f/L; float m=1.-ss(rad-ff,rad+ff,dd); if(k==0){ float tr=(1.-ss(.05,.09+ff,abs(e.x)))*ss(0.,.1,e.y)*step(.80,r.y); a+=tr*.06; c+=vec3(.05,.055,.07)*tr; }
    vec2 nn=e/max(rad,.02); vec3 cc=mix(vec3(.9,.62,.40),vec3(.04,.05,.09),ss(-.7,.5,nn.y))*.55+vec3(.9,.95,1.)*.7*(1.-ss(.1,.3,length(nn-vec2(-.35,.4)))); c=mix(c,cc,m*.75); a=mix(a,.8,m*.75); }
  o=vec4(c*a+vec3(.004,.005,.008),a*.85); }`;
const VS_RAIN = GL_HEAD + `
uniform mat4 uVP; uniform vec3 uCamL,uUpV; uniform float uL,uVel,uW,uA,uZ; out float vA; out vec2 vQ;
void main(){ int i=gl_InstanceID; vec3 r=h3(ivec3(i,3,1)); vec3 vel=normalize(vec3(.05,-1.,.03)); vec3 p=r*uL+vec3(0.,-uVel*uW,0.); p=mod(p-uCamL,uL)-.5*uL; 
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vec3 side=normalize(cross(vel,normalize(p))); float d=length(p); float len=uL*.040*(.6+.8*fract(r.x*17.)); float wd=max(uL*.00042,d*.0011*(1./uUpV.x)); vec3 q=p-vel*(c.y-.5)*len+side*(c.x-.5)*wd; vec3 w=q+uCamL; vA=uA*ss(uL*.5,uL*.32,d)*ss(uL*.015,uL*.06,d)*(.4+.6*fract(r.y*31.)); if(w.z<uZ) vA=0.; vQ=c*2.-1.; gl_Position=uVP*vec4(w,1.); if(vA<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
const FS_RAIN = GL_HEAD + `in float vA; in vec2 vQ; out vec4 o; void main(){ float a=vA*(1.-vQ.x*vQ.x)*(1.-vQ.y*vQ.y); o=vec4(vec3(.62,.70,.86)*a,a*.25); }`;

// ── 우주 배경: 성운(로그 거리 적분) + 은하 원반(얇은 판의 해석적 적분)
const FS_SPACE = GL_HEAD + GL_RAY + `
uniform vec3 uS,uG,uGU,uGV,uGN; uniform float uD,uLam,uTintB; uniform sampler2D uN; uniform sampler3D uN3; out vec4 o;
vec4 N(vec2 p,float L,float f){ float l=log2(max(f*512./L,1e-3)); return mix(textureLod(uN,p/L,l),vec4(.5,.5,.32,.5),L>1.?0.:ss(.8,2.4,l)); }
float n3(vec3 p){ return textureLod(uN3,p,0.).r; }
float gst(vec2 P,float f){ float l=log2(max(f,1e-9)), i=floor(l), a=l-i, s=0.; for(int k=0;k<2;k++){ float c=exp2(i+float(k))*7.; vec2 q=P/c; ivec2 id=ivec2(floor(q)); vec3 r=h3(ivec3(id,int(i)+k+64)); vec2 e=(fract(q)-.2-.6*r.xy)*c/f; s+=exp(-dot(e,e)*.9)*pow(r.z,7.)*(k==0?1.-a:a); } return s; }
vec4 spiral(vec2 P,float f){ float r=length(P)+1e-5, th=atan(P.y,P.x); float lr=log(r/${(GAL_HOME / GAL_R).toFixed(3)});
  vec4 a=N(P,1.7,f), b=N(P+.3,.43,f), c=N(P,.095,f), d=N(P,.019,f), e=N(P,.0037,f), g=N(P,.0007,f); float wp=(a.r-.5)*2.6+(b.g-.5)*1.3+(c.r-.5)*.6;
  float ph=2.*(th-.5)-2.*lr/.31+wp*ss(.05,.3,r); float arm=pow(.5+.5*cos(ph),2.4), arm2=pow(.5+.5*cos(ph*1.+2.6+(a.g-.5)*2.),4.)*.45; float A=max(arm,arm2);
  float dt=pow(.5+.5*cos(ph+1.05),5.)*ss(.35,.75,b.r*.5+c.g*.5)+.55*ss(.55,.8,c.r*.55+d.g*.45)*A; dt*=ss(.03,.12,r);
  float disc=exp(-r*3.3)*ss(1.12,.72,r+(a.g-.5)*.35); float tex=.32+1.5*b.r*c.r*1.6+.6*(d.r-.5)+.5*(e.g-.5)+.4*(g.r-.5);
  vec3 col=vec3(1.,.74,.46)*disc*.55*(.55+.6*tex)+vec3(.55,.72,1.)*disc*A*3.6*max(tex,0.)*max(tex,0.)*ss(.02,.25,r); 
  float hii=ss(.62,.86,N(P,.9,f).b*.55+c.g*.55)*A; col+=vec3(1.,.28,.42)*hii*disc*2.6*(.3+d.r); col+=mix(vec3(1.,.82,.62),vec3(.72,.86,1.),h1(ivec2(P/f/9.)))*gst(P,f)*disc*(.35+2.2*A)*9.; 
  col*=mix(vec3(1.),vec3(.34,.20,.13),sat(dt*1.15)); return vec4(col,sat(dt)); }
void main(){
  vec3 d=rayDir(); vec3 c=vec3(.0010,.0012,.0024); float tr=1.; float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(uLam<13.8){ float ls=log2(max(uD,1.8e10)*.10)/.40, i0=floor(ls), fr0=ls-i0; const vec3 ax=vec3(.36,.48,.80); vec3 acc=vec3(0.); float fd=(n3(d*3.1+.2)-.5)*.16+(n3(d*9.7+.6)-.5)*.10; float nf=1.-ss(12.9,13.8,uLam);
    for(int i=0;i<20;i++){ float t=exp2((i0+float(i)+ign)*.40); float ew=min(float(i)+1.-fr0,min(1.,20.-float(i)-1.+fr0)); vec3 p=uS+d*t; float r=length(p); float wn=ss(1.3e10,6e10,r)*ss(7e12,1.2e12,r); if(wn<=0.) continue; vec3 u=p/r*.55+ax*log(r)*.27; float a=n3(u), b=n3(u*2.1+.31); float q=a*.66+b*.36+fd; float de=ss(.50,.80,q)*wn; float kk=n3(u*.6+.5); vec3 h=mix(vec3(.04,.34,.62),vec3(.90,.10,.34),ss(.38,.60,kk)); h=mix(h,vec3(1.,.55,.22),ss(.62,.78,b)*.45); float dk=ss(.54,.74,n3(u*1.9+.13))*wn; acc+=tr*h*de*de*.065*ew; tr*=exp((-de*.10-dk*.42)*ew); }
    c+=acc*nf; }
  { vec3 g=vec3(dot(uG,uGU),dot(uG,uGV),dot(uG,uGN)), e=vec3(dot(d,uGU),dot(d,uGV),dot(d,uGN)); const float H=.020; float z=abs(g.z), tow=step(e.z*g.z,0.); float dz=max(abs(e.z),.045); float x=exp(-z/H); float I=mix(x,2.-x,tow)/dz; float te=(z*tow+H*.75*x)/dz; te=min(te,length(g)+2.2); vec2 P=g.xy+e.xy*te; float f=te*uPix/pow(dz,mix(.5,.9,ss(13.4,12.2,uLam)));
    float inside=ss(13.6,12.4,uLam); 
    vec4 s=spiral(P,max(f,1e-7)); float k=I/(1.+I*.10)*.125*mix(1.,.24,inside); c+=s.rgb*k*tr*step(length(P),1.6);
    float b=dot(g,e); vec3 q=g-e*min(b,0.); q.z*=1.55; float l=length(q); c+=vec3(1.,.70,.40)*(exp(-l*15.)*.55+exp(-l*46.)*2.2+.010*exp(-l*4.))*tr*mix(1.,.5,s.a); }
  o=vec4(c*mix(vec3(1.),vec3(.40,.55,1.),uTintB),1.);
}`;
const VS_STAR = GL_HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; uniform vec3 uCamL; uniform float uScale,uD,uGain,uK,uFlatL; uniform vec3 uTint; out vec3 vC; out float vR;
void main(){ vec3 e=aP-uCamL; float d=length(e), r=length(aP); float fl=aC.w*(uFlatL>0.?sq(uFlatL/d):sq(r*uK/d)); fl*=ss(.02,.10,d/uD); float pk=min(fl,14.); float sz=clamp(1.7+sqrt(pk)*1.5,1.7,9.)*uScale; if(fl<.004){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; return; } float ps=max(sz,1.7); vC=aC.rgb*uTint*pk*uGain*min(1.,sq(1.9*max(uScale,.3)/ps)*3.2)*min(1.,sq(ps)/2.9); vR=ps; gl_Position=uVP*vec4(aP,1.); gl_PointSize=ps*1.6; }`;
const FS_STAR = GL_HEAD + `in vec3 vC; in float vR; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); float a=exp(-r*(3.2+vR*.75))*(1.-r); if(vR>4.5) a+=.05*exp(-r*2.5)*(1.-r); o=vec4(vC*max(a,0.)*1.5,0.); }`;

// 천체 하나: 광선-구 교차. 고리와 태양 코로나도 여기서 그린다
const VS_BODY = GL_HEAD + `uniform vec3 uCamL,uP,uRight,uUp; uniform mat4 uVP; uniform float uR,uExt,uMin; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float d=length(uP-uCamL); float s=max(uR,d*uMin)*uExt; gl_Position=uVP*vec4(uP+(uRight*c.x+uUp*c.y)*s*1.15,1.); }`;
const FS_BODY = GL_HEAD + GL_RAY + `
uniform vec3 uCamL,uP,uSunP,uColA,uColB,uRingN; uniform float uR,uType,uMin,uSeed,uGain,uW; uniform sampler2D uN; out vec4 o;
void main(){ vec3 d=rayDir(), C=uCamL-uP; float b=dot(C,d), R=uR; vec3 q=C-b*d; float lq=length(q), D=length(C), px=D*uPix; float boost=1.; if(R<px*1.1){ boost=max(sq(R/(px*1.1)),.12); R=px*1.1; }
  float cv=sat((R-lq)/px+.5); vec3 n=normalize(C+d*(-b-sqrt(max(R*R-lq*lq,0.)))); vec3 s=normalize(uSunP-uP); vec3 c=vec3(0.); float al=cv;
  if(uType<.5){ // 태양
    float m=sqrt(max(1.-sq(min(lq/R,1.)),0.)); float g=textureLod(uN,vec2(atan(n.x,n.z)/TAU*2.,n.y*.6)+uW/90.,clamp(log2(px/R*260.),0.,8.)).r*.6+textureLod(uN,vec2(atan(n.x,n.z)/TAU*9.,n.y*2.6),clamp(log2(px/R*1200.),0.,8.)).g*.5; c=mix(vec3(1.,.40,.10),vec3(1.,.86,.58),m*.7+g*.4)*(1.6+2.4*m)*(.65+.7*g)*cv; float x=max(lq/R,1.); float fade=ss(1.,.35,lq/(uR*12.>D*uMin*12.?R*13.:D*uMin*12.)); float ang=atan(dot(q,uUp),dot(q,uRight)); float ry=.75+.5*textureLod(uN,vec2(ang/TAU*3.,.2),3.).g; c+=(1.-cv)*vec3(1.,.60,.28)*(.95*pow(x,-2.6)*ry+.30*pow(x,-1.35))*fade; al=cv; o=vec4(c*uGain,al*uGain); return; }
  float lat=n.y, lon=atan(n.x,n.z)/TAU; float lod=clamp(log2(px/R*400.),0.,8.); vec4 t=textureLod(uN,vec2(lon*2.+uSeed,lat*.9),lod), t2=textureLod(uN,vec2(lon*5.+uSeed,lat*2.4),lod+1.4); float k;
  if(uType>1.5&&uType<2.5){ float w=lat*6.5+(t.r-.5)*1.1+(t2.g-.5)*.35; k=.5+.5*sin(w*3.+sin(w*1.7+uSeed)*1.6); k=mix(k,t2.r,.22); } else { k=ss(.3,.7,t.r*.6+t2.g*.4); float cr=ss(.62,.9,t2.b); k=mix(k,.95,cr*.35); }
  float l=dot(n,s); float dif=ss(-.04,.10,l)*max(l,.02)*1.0+max(l,0.)*.9; c=mix(uColA,uColB,k)*(dif*1.5+.016+.02*ss(-.4,0.,l)); c+=uColB*pow(sat(1.+dot(n,d)),3.)*ss(-.2,.3,l)*.35; c*=cv;
  if(uType>2.5||uSeed>8.){ float dn=dot(d,uRingN); float tr=-dot(C,uRingN)/dn; if(tr>0.){ vec3 p=C+d*tr; float r=length(p)/uR; float a=ss(1.35,1.42,r)*ss(2.35,2.25,r); float g=textureLod(uN,vec2(r*1.9,.31),clamp(log2(px/R*900.),0.,8.)).g*.7+textureLod(uN,vec2(r*7.,.71),clamp(log2(px/R*3000.),0.,8.)).a*.5; a*=ss(.25,.75,g)*(1.-.85*(1.-ss(.015,.03,abs(r-1.98)))); float th=-b-sqrt(max(uR*uR-lq*lq,0.)); bool hid=lq<uR&&th<tr; vec3 ps=p-s*dot(p,s); float shd=dot(p,s)<0.&&length(ps)<uR?.06:1.; if(!hid){ a*=.88; c=c*(1.-a)+vec3(.92,.80,.62)*(.5+.7*g)*.9*shd*a; al=al*(1.-a)+a; } } }
  o=vec4(c*uGain*boost,al*uGain*sat(boost*2.)); }`;
const VS_LINE = GL_HEAD + `layout(location=0) in vec4 aP; uniform mat4 uVP; uniform vec3 uCamL; uniform float uD; out float vA; void main(){ vA=aP.w*ss(.05,.4,length(aP.xyz-uCamL)/uD); gl_Position=uVP*vec4(aP.xyz,1.); }`;
const FS_LINE = GL_HEAD + `in float vA; uniform float uGain; out vec4 o; void main(){ o=vec4(vec3(.42,.58,.95)*vA*uGain,0.); }`;
// 다른 은하들
const VS_GALS = GL_HEAD + `
layout(location=0) in vec4 iP; layout(location=1) in vec4 iS; layout(location=2) in vec4 iC; uniform mat4 uVP; uniform vec3 uCamL,uRight,uUp; uniform float uPix,uD,uGain; out vec2 vQ; out vec4 vC; flat out vec4 vS;
void main(){ vec3 e=iP.xyz-uCamL; float d=length(e), r=length(iP.xyz); float px=d*uPix; float s=iP.w; float mn=px*1.35; float I=1.; if(s<mn){ I=max(sq(s/mn),min(sq(r*.75/d),1.)*iC.w); s=mn; } I*=ss(.02,.12,d/uD); vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=c*1.15; vS=vec4(iS.xyz,iP.w/mn); vC=vec4(iC.rgb*I*uGain,1.); gl_Position=uVP*vec4(iP.xyz+(uRight*c.x+uUp*c.y)*s*1.15,1.); if(I<.006) gl_Position=vec4(2.,2.,2.,1.); }`;
const FS_GALS = GL_HEAD + `
in vec2 vQ; in vec4 vC; flat in vec4 vS; uniform sampler2D uN; uniform vec3 uTint; out vec4 o;
void main(){ float ca=cos(vS.x), sa=sin(vS.x); vec2 q=mat2(ca,sa,-sa,ca)*vQ; float sm=ss(1.5,5.,vS.w); q.y/=mix(1.,vS.y,sm); float r=length(q); vec3 c; float e=1.-ss(.75,1.1,length(vQ)); 
  if(sm<=0.){ c=vC.rgb*exp(-r*r*3.)*1.3*e; } else { float th=atan(q.y,q.x); float sp=vS.z; float lod=clamp(5.5-log2(max(vS.w,1.))*.8,0.,6.); vec4 n=textureLod(uN,q*.45+vS.x,lod); float ph=2.*th-6.5*log(r+.02)+(n.r-.5)*3.; float arm=pow(.5+.5*cos(ph),2.); float g=exp(-r*r*70.)*2.2+exp(-r*7.)*1.2; vec3 di=mix(vec3(1.,.82,.62)*exp(-r*4.5)*1.1,vec3(.62,.78,1.)*exp(-r*3.3)*(.18+1.7*arm*(.3+1.2*n.g)),sp); float du=1.-.65*sp*pow(.5+.5*cos(ph+1.),5.)*ss(.05,.2,r); c=(vec3(1.,.80,.55)*g+di*du)*e; vec3 pt=vec3(1.)*exp(-dot(vQ,vQ)*3.)*1.3; c=mix(pt,c,sm)*vC.rgb; }
  o=vec4(c*uTint,0.); }`;

// ── 후처리
const FS_DOWN = GL_HEAD + `uniform sampler2D uT; uniform vec2 uTx; uniform float uFirst; out vec4 o; vec3 S(vec2 p){ vec3 c=min(texture(uT,p).rgb,vec3(24.)); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=l/(l+1.); } return c; }
void main(){ vec2 p=gl_FragCoord.xy*uTx; vec2 h=uTx*.5; o=vec4((S(p+vec2(-h.x,-h.y))+S(p+vec2(h.x,-h.y))+S(p+vec2(-h.x,h.y))+S(p+h))*.17+(S(p+vec2(-h.x*2.2,0.))+S(p+vec2(h.x*2.2,0.))+S(p+vec2(0.,h.y*2.2))+S(p-vec2(0.,h.y*2.2)))*.08,1.); }`;
const FS_UP = GL_HEAD + `uniform sampler2D uT; uniform vec2 uTx; uniform vec2 uSr; uniform float uA; out vec4 o; void main(){ vec2 p=gl_FragCoord.xy*uTx; vec3 c=texture(uT,p).rgb*.25; for(int i=0;i<4;i++){ vec2 s=vec2(i&1,i>>1)*2.-1.; c+=texture(uT,p+s*uSr).rgb*.125+texture(uT,p+(i<2?vec2(s.x,0.):vec2(0.,s.x))*uSr*1.6).rgb*.0625; } o=vec4(c*uA,1.); }`;
const FS_FINAL = GL_HEAD + `uniform sampler2D uT,uB; uniform vec2 uTx; uniform float uBloom,uExp; out vec4 o;
void main(){ vec2 p=gl_FragCoord.xy*uTx; vec3 c=texture(uT,p).rgb+texture(uB,p).rgb*uBloom; vec2 q=p-.5; c*=uExp*(1.-dot(q,q)*.62); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); o=vec4(c+(ign-.5)/255.,1.); }`;
