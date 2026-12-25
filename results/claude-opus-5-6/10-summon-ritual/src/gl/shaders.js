const HEAD = `#version 300 es
precision highp float;
uniform vec2 u_vis; uniform vec4 u_cam; uniform sampler2D u_noise;
vec2 camx(vec2 p){ p-=u_cam.xy; float c=cos(u_cam.w),s=sin(u_cam.w); return mat2(c,s,-s,c)*p*u_cam.z; }
vec4 clip(vec2 p){ p=camx(p); return vec4(p.x*2./u_vis.x,-p.y*2./u_vis.y,0.,1.); }
`;
const FH = `#version 300 es
precision highp float;
uniform sampler2D u_noise; uniform vec2 u_vis; uniform vec4 u_cam; out vec4 o;
#define N(p) texture(u_noise,(p))
`;

// 화면 전체: v_p는 카메라를 적용하지 않은 화면 좌표
const VFULL = HEAD + `layout(location=0) in vec2 a; out vec2 v_p;
void main(){ v_p=a*u_vis*.5; gl_Position=vec4(a.x,-a.y,0.,1.); }`;

const VQUAD = HEAD + `layout(location=0) in vec2 a; uniform vec4 u_box; out vec2 v_uv; out vec2 v_w;
void main(){ v_uv=a; v_w=u_box.xy+(a-.5)*u_box.zw; gl_Position=clip(v_w); }`;

const cave = FH + `in vec2 v_p; uniform vec3 u_light; uniform vec3 u_lcol; uniform float u_t; uniform float u_dim; uniform float u_floor;
void main(){
  vec2 w=v_p+u_cam.xy;
  float n=N(w*vec2(.0016,.0011)).r, f=N(w*.006).g;
  vec3 wall=mix(vec3(.050,.052,.066),vec3(.115,.108,.118),smoothstep(.32,.7,n))+(f-.5)*.03;
  float seam=smoothstep(.012,.0,abs(fract(w.y*.0042+n*.35)-.5)-.004)*.35; wall*=1.-seam;
  float d=length((v_p-u_light.xy)*vec2(1.,.92));
  float L=u_light.z*(.95/(1.+d*d*.000026)+.10);
  vec3 c=wall*(vec3(.42,.46,.58)+u_lcol*L*2.6);
  float fl=smoothstep(u_floor-6.,u_floor+40.,v_p.y);
  vec3 ground=mix(vec3(.030,.028,.034),vec3(.085,.074,.072),N(vec2(w.x*.0021,(v_p.y-u_floor)*.011)).r)*(.35+u_lcol*L*2.4);
  c=mix(c,ground,fl);
  c+=u_lcol*u_light.z*.10*exp(-d*.014);
  c*=1.-.55*smoothstep(.35,.95,length(v_p/vec2(max(u_vis.x*.5,240.),u_vis.y*.5))*.8);
  c+=(N(v_p*.0039+u_t).a-.5)*.012;
  o=vec4(c*u_dim,1.);
}`;

// 비석. 정규화 높이의 둥근 머리 사각형
const stele = FH + `in vec2 v_uv,v_w; uniform vec4 u_box; uniform sampler2D u_rel; uniform vec3 u_light,u_lcol; uniform float u_carve,u_crack,u_dim,u_shadow,u_seed,u_aglow; uniform vec4 u_paper; uniform vec3 u_gcol;
float sd(vec2 p){ vec2 h=u_box.zw*.5; float r=h.x*.86; vec2 q=p; if(p.y<-h.y+r){ q.y=(p.y+h.y-r)*1.163; float a=length(q)-h.x; return max(a,abs(p.x)-h.x);} return max(abs(p.x)-h.x,p.y-h.y); }
float rel(vec2 uv,float l){ vec4 r=textureLod(u_rel,uv,l); return r.g*.55+r.r*.3-r.b*.9; }
void main(){
  vec2 p=v_w-u_box.xy; vec2 s=v_w+u_seed*91.;
  float edge=(N(s*.012).g-.5)*9.+(N(s*.045).g-.5)*5.;
  float d=sd(p)+edge*smoothstep(-26.,0.,sd(p));
  float a=1.-smoothstep(-1.,.6,d);
  if(a<.004) discard;
  float h0=N(s*.0052).r*1.3+N(s*.013).g*.34;
  vec2 e=vec2(2.2,0.);
  float hx=N((s+e)*.0052).r*1.3+N((s+e)*.013).g*.34-h0, hy=N((s+e.yx)*.0052).r*1.3+N((s+e.yx)*.013).g*.34-h0;
  vec2 pu=(p-u_paper.xy)/u_paper.zw+.5; vec2 px=1.6/u_paper.zw;
  float inP=step(0.,pu.x)*step(pu.x,1.)*step(0.,pu.y)*step(pu.y,1.);
  float rx=(rel(pu+vec2(px.x,0.),1.)-rel(pu-vec2(px.x,0.),1.))*u_carve*inP, ry=(rel(pu+vec2(0.,px.y),1.)-rel(pu-vec2(0.,px.y),1.))*u_carve*inP;
  float bev=smoothstep(-15.,-1.,d);
  vec2 g=vec2(sd(p+vec2(1.,0.))-sd(p-vec2(1.,0.)),sd(p+vec2(0.,1.))-sd(p-vec2(0.,1.)))*.5;
  vec3 n=normalize(vec3(-vec2(hx,hy)*2.6-vec2(rx,ry)*1.7+g*bev*1.3,1.));
  vec3 L=vec3(u_light.xy-v_w,105.); float dist=length(L); L/=dist;
  float dif=max(dot(n,L),0.)*u_light.z*3.3/(1.+dist*dist*.0000105); float fill=max(dot(n,normalize(vec3(.75,-.62,.5))),0.);
  vec3 base=mix(vec3(.145,.152,.158),vec3(.31,.305,.29),smoothstep(.3,.75,N(s*.0034).r+ (N(s*.05).g-.5)*.35));
  base=mix(base,vec3(.17,.215,.17),smoothstep(.56,.75,N(s*.0031+.4).r)*.6);
  base*=.86+.28*N(s*.11).a;
  vec3 c=base*(vec3(.13,.145,.19)+vec3(.20,.25,.36)*fill+u_lcol*dif); if(u_carve>0.) c*=1.-.62*u_carve*inP*texture(u_rel,pu).b*(1.-u_aglow);
  c*=1.-u_shadow*inP*.6;
  // 금이 가면 안쪽에서 빛이 샌다
  if(u_crack>0.){
    vec2 q=p*.0125+(vec2(N(p*.0021).g,N(p*.0021+.5).g)-.5)*1.5; vec2 ip=floor(q),fp=fract(q); float d1=9.,d2=9.;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c0=vec2(float(i),float(j)); vec2 h=texelFetch(u_noise,ivec2(mod(ip+c0,16.)*vec2(13.,11.)),0).ag; float l=length(c0+h-fp); if(l<d1){d2=d1;d1=l;} else if(l<d2) d2=l; }
    float v=d2-d1, far=length(p-vec2(10.,30.)); float reach=smoothstep(u_crack*430.,u_crack*430.-120.,far);
    float wd=.075*(1.-far*.0018)*reach; float k=smoothstep(wd,wd*.35,v)*reach; c=mix(c,u_gcol*1.7,k); c+=u_gcol*.30*exp(-v*9.)*reach;
  }
  if(u_aglow>0.){ vec4 r=texture(u_rel,pu); float ln=max(r.b,0.)*inP; float w=N(p*.008).r; float k=smoothstep(w-.12,w+.02,u_aglow*1.15-.1); c=mix(c,vec3(.02),ln*k*.5); c+=u_gcol*(ln*1.4+ r.g*inP*.10)*k; }
  o=vec4(c*u_dim,1.)*a;
}`;

// 종이: 젖어 달라붙고, 먹이 묻고, 아래에서 위로 말려 올라간다.
const VPAPER = HEAD + `layout(location=0) in vec2 a; uniform vec4 u_box; uniform float u_curl,u_lift,u_t,u_wave; out vec2 v_uv,v_w; out float v_s; out float v_back;
void main(){
  v_uv=a; vec2 q=(a-.5)*u_box.zw; float H=u_box.w; float R=26.+H*.03;
  float ax=H*.5+20.-u_curl*(H+150.)+q.x*.10*sin(u_curl*3.1);
  float d=q.y-ax; float z=0.; v_s=1.; v_back=0.;
  if(d>0.&&u_curl>0.){ float th=d/R; if(th<3.14159){ q.y=ax+R*sin(th); z=R*(1.-cos(th)); v_s=.62+.55*abs(cos(th*.5+.25)); v_back=smoothstep(1.2,1.9,th);} else { q.y=ax-(d-3.14159*R); z=2.*R; v_s=1.05; v_back=1.; } }
  float w=sin(q.y*.018+u_t*5.+q.x*.01)*u_wave; q.x+=w*3.; z+=u_lift*(60.+w*24.); q.y+=sin(q.x*.03+u_t*4.)*u_wave*5.; v_s*=1.+w*.07;
  v_w=u_box.xy+q*(1.+z*.0016); v_w.y-=z*.12; gl_Position=clip(v_w);
}`;
const paper = FH + `in vec2 v_uv,v_w; in float v_s,v_back; uniform vec4 u_box; uniform sampler2D u_rel,u_mask; uniform vec3 u_light,u_lcol,u_gcol,u_base,u_ink; uniform float u_cling,u_fill,u_glow,u_drip,u_dim,u_alpha,u_t,u_seed,u_noise2,u_long,u_through,u_emerge;
float inz(vec2 uv){ vec2 b=min(uv,1.-uv)*vec2(480.,784.); return smoothstep(50.,54.,min(b.x,b.y)); }
float hgt(vec2 uv){ vec4 r=textureLod(u_rel,uv,1.6); return r.g*.5+r.r*.35-r.b*.8; }
void main(){
  vec2 uv=v_uv; vec2 s=uv*u_box.zw+u_seed*57.;
  float fib=N(s*.0072).b, fine=N(s*.031).b, sand=N(s*.02).a;
  // 가장자리 찢김
  vec2 ed=min(uv,1.-uv)*u_box.zw; if(u_long>.5) ed.x=99.;
  float e=min(ed.x,ed.y)-(N(s*.03).g-.36)*7.;
  float a=smoothstep(-.4,1.1,e);
  if(a<.004) discard;
  vec4 r=texture(u_rel,uv); float em=mix(1.,smoothstep(0.,1.,u_emerge*1.6-N(uv*vec2(.31,.5)+u_seed).r*.6),inz(uv)); r=mix(vec4(.18,0.,0.,1.),r,em);
  float ln=clamp(r.b,0.,1.), fig=clamp(r.g,0.,1.);
  vec2 mv=uv;
  float col=N(vec2(uv.x*.32+u_seed,.3)).g*.75+N(vec2(uv.x*1.1,.7)).g*.35;
  float m=texture(u_mask,mv).r;
  float ff=smoothstep(0.,1.,u_fill*1.9-N(s*.004).r*.9+.05);
  float inner=smoothstep(3.,17.,min(ed.y,u_long>.5?99.:ed.x)-(N(s*.02).g-.4)*16.);
  m=max(m,ff*inner);
  float front=1.;
  if(u_drip>0.){ float y0=u_drip*(.75+(1.-col)*2.2)-.12; front=smoothstep(y0-.16,y0+.02,uv.y); m=max(m*front, smoothstep(.50,.66,col)*(1.-front)*.75*smoothstep(1.,.45,u_drip+(1.-uv.y)*.4)); }
  // 먹이 받는 정도: 인물 면은 진하고, 바탕은 성기고, 새긴 선은 하얗게 남는다
  float grain=fib*.5+fine*.35+sand*.25;
  float rec=mix(.40+.22*N(s*.012).g,r.r*1.02,fig);
  float ink=clamp(m*(rec*1.55+.05)-(grain-.55)*.62-.12,0.,1.)*(1.-ln*.97);
  ink=smoothstep(.05,.92,ink);
  float base=.93+.10*(fib-.5)+.05*(fine-.5);
  vec3 pap=u_base*base; 
  vec2 px=1.5/u_box.zw;
  vec2 g=vec2(hgt(uv+vec2(px.x,0.))-hgt(uv-vec2(px.x,0.)),hgt(uv+vec2(0.,px.y))-hgt(uv-vec2(0.,px.y)))*u_cling*mix(1.,em*(.2+.8*m),inz(uv));
  g+=(vec2(N(s*.011+.01).b,N(s*.011+.31).b)-.5)*.16;
  vec3 n=normalize(vec3(-g*1.4,1.));
  vec3 L=vec3(u_light.xy-v_w,120.); float dist=length(L); L/=dist;
  float dif=(max(dot(n,L),0.)*1.5+.28)*u_light.z/(1.+dist*dist*.0000065);
  pap*=mix(vec3(1.),vec3(.80,.79,.77),u_cling*.55);
  vec3 cc=mix(pap,u_ink,ink*.96);
  float seal=texture(u_mask,uv).g*inner; cc=mix(cc,vec3(.74,.13,.09),smoothstep(.35,.6,seal)*(.82+.18*fine)*(u_drip>0.?front:1.)); cc=mix(cc,u_base*.95,smoothstep(.35,.6,texture(u_mask,uv).b)*(u_drip>0.?front:1.));
  vec3 c=cc*(vec3(.10,.11,.14)+u_lcol*dif*1.02);
  float gl=u_glow*ln*smoothstep(.12,.5,m); float shim=.75+.45*N(vec2(uv.x*1.3+u_t*.13,uv.y*1.1-u_t*.07)).r;
  c+=u_gcol*gl*shim*1.15; c+=u_gcol*u_glow*fig*m*.05;
  c+=u_gcol*u_through*(.35+.65*fib)*(1.-ink*.75);
  vec3 bk=u_base*(.86+.1*fib)*mix(1.,.72,ink*.7)*(vec3(.12,.13,.16)+u_lcol*(.5*u_light.z)); bk+=u_gcol*u_through*.8;
  c=mix(c,bk,v_back); c*=v_s;
  o=vec4(c*u_dim,1.)*a*u_alpha;
}`;

// 인물 스프라이트: 흔들림, 먹에서 채색으로, 실루엣, 번쩍임
const VSPR = HEAD + `layout(location=0) in vec2 a; uniform vec4 u_box; uniform vec4 u_rot; uniform vec4 u_root; uniform vec4 u_sway; uniform float u_t; out vec2 v_uv; out vec2 v_l;
void main(){ v_uv=a; vec2 l=a; 
  vec2 px=a*u_root.zw; float dd=length(px-u_root.xy)/420.; float k=smoothstep(.04,1.15,dd);
  vec2 off=vec2(sin(u_t*u_sway.z*2.4+px.y*.011-px.x*.004),cos(u_t*u_sway.z*2.1+px.x*.012))*u_sway.xy*k;
  px+=off; vec2 q=(px/u_root.zw-u_rot.zw)*u_box.zw; float c=cos(u_rot.x),s=sin(u_rot.x); q.x+=q.y*u_rot.y; q=mat2(c,s,-s,c)*q; v_l=q; gl_Position=clip(u_box.xy+q); }`;
const spr = FH + `in vec2 v_uv,v_l; uniform sampler2D u_tex; uniform float u_alpha,u_color,u_sil,u_flash,u_cut,u_paperize; uniform vec3 u_silc,u_flashc,u_tint;
void main(){
  vec4 t=texture(u_tex,v_uv); if(t.a<.004) discard;
  vec3 c=t.rgb/t.a; float a=t.a;
  float n=N(v_uv*vec2(1.7,2.1)).r*.75+N(v_uv*6.).g*.25;
  float g=dot(c,vec3(.3,.59,.11));
  vec3 ink=mix(vec3(.085,.075,.10),vec3(.93,.89,.80),smoothstep(.05,.85,g)*.86+(N(v_uv*7.).b-.5)*.16);
  float k=smoothstep(n-.10,n+.05,u_color*1.35-.18);
  float rim=k*(1.-k)*4.;
  c=mix(ink,c*u_tint,k); c=mix(c,vec3(.12,.09,.14),rim*.35*step(u_color,.999));
  c=mix(c,u_silc,u_sil); c=mix(c,u_flashc,u_flash);
  if(u_cut<1.){ float w=N(v_uv*vec2(2.,2.6)+.2).r; a*=smoothstep(w-.02,w+.05,u_cut*1.3-.15); }
  o=vec4(c,1.)*a*u_alpha;
}`;

// 비석 종이가 그대로 화면을 덮은 한지 장면
const page = FH + `in vec2 v_p; uniform vec3 u_base,u_washc,u_edge; uniform float u_wash,u_t,u_seed,u_fold; uniform vec2 u_c;
void main(){
  vec2 w=v_p+u_cam.xy; float fib=N(w*.0021).b,fine=N(w*.0083).b,big=N(w*.0009+u_seed).r;
  vec3 c=u_base*(.93+.10*(fib-.5)+.07*(fine-.5)+.08*(big-.5));
  vec2 q=(v_p-u_c)/vec2(205.,300.); float ang=atan(q.y,q.x); float r=length(q);
  float br=N(vec2(ang*.10+u_seed,.4)).g, dry=N(vec2(ang*.09+u_seed,r*1.15)).g;
  float sweep=fract((ang+3.14159)/6.28318+.18);
  float on=smoothstep(u_wash*1.08,u_wash*1.08-.12,sweep);
  float wdt=.27*(1.-.55*sweep)*sqrt(clamp(sweep*14.,0.,1.)); float ring=smoothstep(.02,-.02,abs(r-.88-(br-.5)*.16)-wdt*(.8+br*.4));
  float k=ring*on*smoothstep(.30,.40,dry+.42*(1.-sweep)-.12*sweep);
  float blot=smoothstep(.95,.1,r+(br-.5)*.6)*.22*u_wash;
  c=mix(c,u_washc,clamp(k*.86+blot,0.,1.));
  float ed=length(v_p/vec2(max(u_vis.x*.5,230.),u_vis.y*.5)); c=mix(c,u_edge,smoothstep(.62,1.35,ed+(big-.5)*.25)*.75);
  c*=1.+(N(w*.004).a-.5)*.03; o=vec4(c,1.);
}`;

// 먹 번짐 전환. u_p 0..1로 화면을 덮는다.
const wipe = FH + `in vec2 v_p; uniform vec3 u_col; uniform float u_p,u_mode; uniform vec2 u_c;
void main(){ float n=N(v_p*.0017+.3).r*.65+N(v_p*.008).g*.35; float R=length(max(abs(v_p),1.)*0.+u_vis)*.5;
  float d=u_mode<.5?length(v_p-u_c)/R:(u_mode<1.5?.5-v_p.y/u_vis.y:.5+v_p.y/u_vis.y);
  float a=smoothstep(d*.8+n*.55,d*.8+n*.55-.09,u_p*1.45-.05); if(u_p<=0.) a=0.; if(u_p>=1.) a=1.; o=vec4(u_col,1.)*a; }`;

const flat_ = FH + `in vec2 v_p; uniform vec4 u_col; uniform float u_vig; void main(){ float k=u_vig>0.?smoothstep(.2,1.,length(v_p/(u_vis*.5))*.8)*u_vig+(1.-u_vig):1.; o=vec4(u_col.rgb,1.)*u_col.a*k; }`;

const flame = FH + `in vec2 v_uv,v_w; uniform float u_t,u_lean,u_size; uniform vec3 u_col;
void main(){ vec2 p=(v_uv-vec2(.5,.80))*vec2(2.,3.); float y=-p.y; float up=clamp(y/1.7,0.,1.);
  float x=p.x-u_lean*up*up*1.5-(N(vec2(u_t*.35,y*.12-u_t*.5)).g-.5)*.34*up;
  float hgt=1.5*u_size; float w=.27*u_size*sqrt(max(0.,1.-y/hgt))*smoothstep(-.18,.16,y)*(1.+.35*(1.-up));
  float d=abs(x)-w; float body=smoothstep(.05,-.09,d)*step(-.18,y)*step(y,hgt);
  float core=smoothstep(.02,-.14,d+.05)*smoothstep(.0,.35,y);
  vec3 c=mix(u_col,vec3(1.,.93,.74),core)*body*1.25; c=mix(c,vec3(.10,.16,.42)*body,smoothstep(.24,-.05,y)*.7);
  float halo=exp(-length(vec2(x,y-.45))*2.1)*.42; o=vec4(c+u_col*halo,body*.8); }`;

// 점, 꽃잎, 붓 자국 등
const VDOT = HEAD + `layout(location=0) in vec2 a; layout(location=1) in vec4 i0; layout(location=2) in vec2 i1; layout(location=3) in vec4 i2; out vec2 v_q; out vec4 v_c; flat out float v_k,v_sd;
void main(){ v_q=a; v_c=i2; v_k=floor(i1.y); v_sd=fract(i1.y); float c=cos(i1.x),s=sin(i1.x); gl_Position=clip(i0.xy+mat2(c,s,-s,c)*(a*i0.zw*.5)); }`;
const dots = FH + `in vec2 v_q; in vec4 v_c; flat in float v_k,v_sd;
void main(){ vec2 q=v_q; float r=length(q),a=0.; vec3 c=v_c.rgb;
  if(v_k<.5){ a=1.-smoothstep(0.,1.,r); a*=a; }
  else if(v_k<1.5) a=smoothstep(1.,.90,r);
  else if(v_k<2.5){ float w=.86*sqrt(max(0.,1.-q.y*q.y))*(1.-.35*q.y); a=smoothstep(0.,.07,w-abs(q.x)); c*=.80+.22*smoothstep(-.05,.05,q.x)+.1*q.y; c*=1.-.35*smoothstep(.06,.0,abs(q.x)); c*=1.-.6*smoothstep(.12,.02,w-abs(q.x)); }
  else if(v_k<3.5){ float e=N(vec2(q.y*.22+v_sd*3.,q.x*.05+v_sd)).g; float dry=N(vec2(q.x*.12+v_sd,q.y*.9+v_sd*7.)).g; float tp=sqrt(max(0.,1.-pow(abs(q.x),3.))); a=smoothstep(.0,.16,tp*.92-abs(q.y)-(e-.4)*.5)*smoothstep(.95,.35,dry*.8+max(q.x,0.)*.62); }
  else if(v_k<4.5){ a=smoothstep(.045,.0,abs(r-.93)); a+=.25*smoothstep(.20,.0,abs(r-.86)); }
  else if(v_k<5.5){ float n=N(q*.09+v_sd).g; a=step(max(abs(q.x),abs(q.y))+(n-.4)*.6,.86); c*=.82+.3*N(q*.05+v_sd).b; }
  else if(v_k<6.5){ float d=r; a=exp(-d*d*5.)+smoothstep(.34,.0,d); c=mix(c,vec3(1.),smoothstep(.3,.0,d)*.7); }
  else if(v_k<7.5){ a=smoothstep(.12,.0,abs(r-.84))*.75+smoothstep(.5,.0,length(q-vec2(-.34,-.38)))*.7+.08*step(r,.84); }
  else { float n=N(q*.07+v_sd).g; float b=max(abs(q.x),abs(q.y)); a=step(b+(n-.45)*.22,.92); float in_=step(b,.70)*(step(.58,b)); float s=step(abs(q.x),.09)*step(abs(q.y),.42)+step(abs(q.y+.12),.09)*step(abs(q.x),.36)+step(abs(q.y-.32),.08)*step(abs(q.x),.26); a*=1.-clamp(in_+s,0.,1.)*.92; a*=.75+.25*step(.35,N(q*.2+v_sd).a); }
  a*=v_c.a; if(a<.003) discard; o=vec4(c*a,a); }`;

// 서리: 눈 내린 밤 솔숲이 옆으로 흐른다. u_inv는 흑백 반전 한 컷.
const snow = FH + `in vec2 v_p; uniform float u_scroll,u_t,u_sun,u_inv,u_ridge,u_fast,u_trees; uniform vec3 u_sunc; uniform vec2 u_sunp;
float trunk(vec2 p,float sp,float dep,float wd,float sd){ float x=p.x+u_scroll*dep; float c=floor(x/sp); vec4 h=N(vec2(c*.137+sd,sd*.7)); float cx=(c+.5+(h.r-.5)*.55)*sp; float bend=(N(vec2(c*.31,p.y*.0009+sd)).r-.5)*sp*.34; float w=wd*(.62+h.g*.9)*(1.+p.y*.00045); float ed=(N(vec2(x*.004,p.y*.007)).g-.5)*wd*.55; return smoothstep(1.+u_fast*22.*dep,-1.-u_fast*22.*dep,abs(x-cx-bend)-w-ed); }
void main(){
  vec2 p=v_p; float ang=.20; float rid=p.y-(u_ridge+p.x*-ang+ (N(vec2((p.x+u_scroll)*.0012,.2)).r-.5)*90.);
  vec3 c=mix(vec3(.030,.034,.052),vec3(.115,.125,.165),smoothstep(-420.,330.,p.y+(N(p*.0012+u_t*.004).r-.5)*220.));
  vec2 sp=p-u_sunp; float sr=length(sp); float se=(N(vec2(atan(sp.y,sp.x)*.7,.3)).g-.5)*14.; float dry=N(vec2(p.x*.0011,p.y*.010)).g;
  float sun=smoothstep(3.,-3.,sr-188.*u_sun+se)*step(.001,u_sun); c=mix(c,u_sunc*(.80+.32*dry),sun*smoothstep(.16,.36,dry+.12)); c+=u_sunc*.22*exp(-max(sr-188.,0.)*.011)*u_sun;
  if(u_trees>0.){ float a=trunk(p,150.,.35,9.,.11)*u_trees; c=mix(c,vec3(.055,.060,.085),a*.9); a=trunk(p,230.,.7,17.,.37)*u_trees; c=mix(c,vec3(.022,.024,.036),a); }
  float sn=smoothstep(-2.,3.,rid); vec3 sc=mix(vec3(.80,.83,.90),vec3(.36,.41,.55),smoothstep(0.,340.,rid)); sc*=.90+.16*N(vec2((p.x+u_scroll)*.0016,p.y*.006)).g; sc=mix(sc,u_sunc,.10*u_sun); c=mix(c,sc,sn*step(-900.,u_ridge)*step(u_ridge,800.));
  float g=dot(c,vec3(.33)); if(u_inv>0.) c=mix(c,vec3(.95,.93,.89),u_inv);
  o=vec4(c,1.);
}`;

// 앞을 지나가는 큰 나무 (캐릭터 위에 덮는다)
const fore = FH + `in vec2 v_p; uniform float u_scroll,u_fast,u_a;
void main(){ vec2 p=v_p; float x=p.x+u_scroll*1.7; float sp=620.; float c=floor(x/sp); vec4 h=N(vec2(c*.171,.53)); float cx=(c+.5+(h.r-.5)*.7)*sp; float w=30.+h.g*42.; float ed=(N(vec2(x*.005,p.y*.006)).g-.5)*22.; float a=smoothstep(2.+u_fast*44.,-2.-u_fast*44.,abs(x-cx)-w-ed)*u_a; o=vec4(vec3(.012,.012,.020),1.)*a; }`;

// 할퀸 자국: 세 줄로 화면이 찢어진다
const slash = FH + `in vec2 v_p; uniform float u_p,u_open; uniform vec3 u_in,u_line;
void main(){ float c=cos(.92),s=sin(.92); vec2 q=mat2(c,-s,s,c)*v_p; float L=length(u_vis)*.62; float A=0.,B=0.;
  for(int i=0;i<3;i++){ float fi=float(i); float t=clamp(u_p*1.7-fi*.28,0.,1.); float x=q.x/L; float head=-1.+2.15*t; float y=q.y-(fi-1.)*104.-x*x*46.; float w=(12.+u_open*340.)*sqrt(max(0.,1.-x*x))*smoothstep(head,head-.55,x)+(N(vec2(q.x*.004,fi*.3)).g-.5)*11.*step(x,head); A=max(A,smoothstep(-1.5,1.5,w-abs(y))); B=max(B,smoothstep(-1.5,1.5,w+7.-abs(y))); }
  o=vec4(mix(u_line,u_in,A)*B,B); }`;

// 여울: 깊은 물
const deep = FH + `in vec2 v_p; uniform float u_depth,u_t,u_bell; uniform vec4 u_ring;
void main(){ vec2 p=v_p; float k=clamp(u_depth,0.,1.);
  float rr=length((p-u_ring.xy)*vec2(1.,1.25)); float wv=sin((rr-u_ring.z)*.055)*exp(-abs(rr-u_ring.z)*.012)*u_ring.w; p+=normalize(p-u_ring.xy+.01)*wv*20.;
  float y=p.y/u_vis.y+.5; float d=k+y*.30;
  vec3 c=mix(vec3(.30,.66,.66),vec3(.045,.27,.37),smoothstep(0.,.42,d)); c=mix(c,vec3(.018,.085,.175),smoothstep(.34,.80,d)); c=mix(c,vec3(.010,.028,.075),smoothstep(.75,1.25,d));
  float sh=0.; for(int i=0;i<3;i++){ float fi=float(i); float a=(p.x*(.0011+fi*.0004)+p.y*.00042*(fi-.8)); sh+=smoothstep(.50,.78,N(vec2(a+u_t*.006*(fi+1.),.13+fi*.31+u_t*.004)).r); }
  c+=vec3(.42,.72,.64)*sh*.26*exp(-d*3.1)*(1.-y*.45);
  float ca=N(p*.0030+vec2(u_t*.02,u_depth*3.)).g*N(p*.0041-vec2(u_t*.017,-u_depth*3.4)).g; c+=vec3(.5,.9,.8)*smoothstep(.28,.42,ca)*.13*exp(-d*3.4);
  c+=vec3(.30,.52,.55)*u_bell*exp(-length((p-vec2(0.,150.))*vec2(1.,.8))*.0062)*.62;
  c+=vec3(.55,.85,.80)*abs(wv)*.40; c+=(N(v_p*.004+u_t).a-.5)*.014; o=vec4(c,1.); }`;

// 수면
const surf = FH + `in vec2 v_p; uniform float u_y,u_t; void main(){ float y=v_p.y-u_y-(N(vec2(v_p.x*.0016+u_t*.03,u_t*.02)).r-.5)*50.; float a=smoothstep(3.,-3.,y); float ln=smoothstep(9.,0.,abs(y)); vec3 sky=mix(vec3(.80,.90,.86),vec3(.52,.74,.74),smoothstep(-500.,0.,y)); o=vec4(mix(sky,vec3(1.),ln),1.)*max(a,ln*.9); }`;

// 바리: 흰 종이 위 방사형 접힘과 오방색 살
const bloom = FH + `in vec2 v_p; uniform float u_rot,u_ray,u_fold,u_n,u_t; uniform vec2 u_c;
vec3 pal(float i){ i=mod(i,5.); return i<.5?vec3(.78,.24,.17):i<1.5?vec3(.92,.74,.33):i<2.5?vec3(.20,.40,.68):i<3.5?vec3(.96,.93,.86):vec3(.25,.57,.46); }
void main(){ vec2 p=v_p-u_c; float r=length(p),a=(atan(p.y,p.x)+u_rot)/6.28318*u_n; float s=floor(a),f=fract(a);
  vec3 pap=vec3(.965,.945,.90)*(.96+.08*(N(v_p*.0024).b-.5)+.05*(N(v_p*.009).b-.5));
  float cr=(f-.5)*2.; pap*=1.-u_fold*.13*cr*sign(mod(s,2.)-.5); pap*=1.-u_fold*.20*smoothstep(.05,.0,min(f,1.-f)*(r*.02+.2));
  float R=length(u_vis)*.56*u_ray; float edge=(N(vec2(s*.3,r*.004)).g-.5)*.12; float on=step(r,R)*smoothstep(.10+edge,.12+edge,f)*smoothstep(.90-edge,.88-edge,f)*smoothstep(70.,96.,r);
  vec3 c=mix(pap,pal(s)*(.92+.14*(N(v_p*.006).b)),on); c*=1.-.28*smoothstep(.6,1.3,length(v_p/(vec2(max(u_vis.x,430.),u_vis.y)*.5))); o=vec4(c,1.); }`;

export const PROGRAMS = {
  cave: [VFULL, cave], stele: [VQUAD, stele], paper: [VPAPER, paper], spr: [VSPR, spr], page: [VFULL, page], wipe: [VFULL, wipe], flat: [VFULL, flat_],
  flame: [VQUAD, flame], dots: [VDOT, dots], snow: [VFULL, snow], fore: [VFULL, fore], slash: [VFULL, slash], deep: [VFULL, deep], surf: [VFULL, surf], bloom: [VFULL, bloom],
};
