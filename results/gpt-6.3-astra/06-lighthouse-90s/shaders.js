"use strict";
const common=`#version 300 es
precision highp float;
precision highp sampler2D;
uniform float time, focal, bolt, reply, power, heat, shot, room;
uniform vec3 eye, rightV, upV, forwardV, axis, signalPos;
uniform sampler2D noises;
const vec3 lamp=vec3(0.,36.6,0.);
const vec3 gold=vec3(1.,.51,.163);
const vec3 moon=normalize(vec3(-.356,.205,-.9085));
const float aspect=1.77777778;
const float nearZ=.047,farZ=1300.;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float fb(vec2 p){return texture(noises,p*.125).r;}
float val(vec2 p){return texture(noises,p*.125).b;}
vec4 packedColor(vec3 c){return vec4(sqrt(max(c,vec3(0.))*.145),1.);}
vec4 clip(vec3 pos){
  vec3 d=pos-eye;
  float z=dot(d,forwardV);
  return vec4(vec2(dot(d,rightV)/aspect,dot(d,upV))*focal,z*(farZ+nearZ)/(farZ-nearZ)-2.*farZ*nearZ/(farZ-nearZ),z);
}
vec3 ray(vec2 uv){
  vec2 a=(uv*2.-1.)*vec2(aspect,1.);
  return normalize(forwardV*focal+rightV*a.x+upV*a.y);
}
vec3 air(vec3 rd){
  float glow=pow(max(0.,dot(rd,moon)),6.);
  return vec3(.095,.167,.221)*(.47+.76*glow)+bolt*vec3(.32,.48,.67);
}
vec3 fog(vec3 col,vec3 p){
  vec3 d=p-eye,rd=normalize(d);float l=length(d);
  float v=fb(vec2(p.x*.036+p.z*.008+time*.092,p.y*.14+p.z*.024+time*.015));
  float k=.0022+exp(-.093*max(0.,p.y))*(.0006+.0046*smoothstep(.25,.82,v));
  return mix(col,air(rd),1.-exp(-l*k));
}
float beamLight(vec3 p){
  vec3 q=p-lamp;
  float x=abs(dot(q,axis)),d=length(q.xz-axis.xz*dot(q,axis));
  float r=d/(1.4+.148*x),h=(q.y+.174*x)/(1.9+.136*x);
  return exp(-2.*r*r-1.4*h*h)*exp(-x*.006);
}
`;
const fullscreen=common+`
out vec2 uv;
void main(){
  vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=a;gl_Position=vec4(2.*a-1.,1.,1.);
}`;
const skyFS=common+`
in vec2 uv;
out vec4 pixel;
float ridge(float az,float seed){
  vec2 p=vec2(az*4.5,seed);
  return max(0.,.122*(fb(p)+.5*fb(p*2.8)+.15*fb(p*9.)-.58));
}
float lightning(vec2 p){
  float y=p.y;
  float x=p.x+.56+.13*y;
  vec2 a=vec2(y*8.,floor(time*1.33333+.12));
  float path=.15*(fb(a)-.5)+.037*(fb(a*7.)-.5)+.006*(val(a*50.)-.5);
  float d=abs(x-path);
  float b=abs(x-.22*(.33-y)-path*.43-.06*(fb(a*3.)-.5));
  d=min(d,b+max(0.,y-.29)+max(0.,.13-y)+.0007);
  return (.0009/(d+.00028)+.35*exp(-38.*d))*smoothstep(.03,.15,y)*(1.-smoothstep(.35,.7,y));
}
void main(){
  vec3 d=ray(uv);
  if(room>0.){pixel=packedColor(vec3(.009,.015,.018));return;}
  float mu=max(0.,dot(moon,d));
  float rad=length(d-moon);
  float y=max(.0,d.y);
  vec2 p=d.xz/(.115+y)*1.27;
  p+=vec2(time*.032,time*.009);
  vec2 warp=vec2(fb(p*.74),fb(p*.81+13.7))-.5;
  vec2 q=p+warp*.66;
  float a=fb(q*.89);
  float b=fb(q*2.1+vec2(.023*time,4.));
  float fine=fb(q*6.7+.044*time);
  float cloud=a*.67+.23*b+.1*fine;
  cloud+=.09-.26*exp(-rad*rad*29.)+.04*sin(q.y*3.+a*4.);
  float high=fb(q+vec2(.08,.23)*(.34+y));
  float edge=sat((a-high)*2.6+.34);
  float lit=pow(mu,9.);
  vec3 night=vec3(.018,.048,.086)+vec3(.205,.35,.47)*lit;
  night+=vec3(.41,.64,.71)*(.03/(rad+.009)+.46*exp(-12.*rad));
  float maria=fb(d.xy*99.);
  night+=vec3(1.17,1.36,1.46)*(1.-smoothstep(.024,.025,rad))*(.29+.82*maria);
  vec3 base=mix(vec3(.065,.11,.144),vec3(.003,.009,.019),smoothstep(.39,.7,cloud));
  base*=.42+edge*.84;
  base+=vec3(.1,.195,.277)*lit*(.18+edge)*(1.-smoothstep(.37,.76,cloud));
  float cover=smoothstep(.25,.59,cloud);
  vec3 c=mix(night,base,cover);
  c*=.75+.42*fine;
  float veil=fb(d.xy*vec2(6.,31.)+d.z*5.+vec2(.066,-.013)*time+warp*.64);
  c=mix(c,vec3(.024,.049,.086)*(.69+.53*lit),smoothstep(.45,.76,veil)*.79);
  float flash=exp(-3.*length(d-vec3(-.38,.32,-.87)));
  c+=vec3(.46,.65,.97)*bolt*(.45+2.5*flash)*(1.33-cover*.94);
  if(bolt>.12&&d.z<-.05)c+=vec3(.53,.76,1.)*lightning(d.xy/-d.z)*pow(bolt,3.)*2.;
  float az=atan(d.x,-d.z);
  c=mix(c,air(d)*(.82+.58*fb(q*.23)),exp(-y*11.));
  for(int i=0;i<3;i++){
    float h=ridge(az,float(i)*19.86+2.1)*(.99-float(i)*.24)-.006*float(i);
    h*=smoothstep(.06,.49,abs(sin(az*2.1+float(i)*.43-.4)));
    vec3 hill=air(d)*(.72-.15*float(i)+.15*fb(q*2.));
    c=mix(c,hill,(1.-smoothstep(h-.002,h+.002,d.y))*.86);
  }
  c=mix(c,air(d)*.69,exp(-abs(d.y)*109.));
  pixel=packedColor(c);
}`;
const meshVS=common+`
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec4 pigment;
uniform mat3 rotation;
uniform vec3 shift;
out vec3 pos,normal,local;
out vec4 color;
void main(){
  local=p;pos=rotation*p+shift;
  normal=rotation*n;
  color=pigment;
  gl_Position=clip(pos);
}`;
const meshFS=common+`
in vec3 pos,normal,local;
in vec4 color;
out vec4 pixel;
void main(){
  vec3 view=normalize(eye-pos),n=normalize(normal);
  if(dot(view,n)<0.)n=-n;
  float m=floor(color.w+.5);
  vec3 base=color.rgb;
  float dist=length(pos-eye);
  vec2 xz=vec2(pos.x+pos.z*.518,pos.y+pos.z*.078);
  if(m==2.)xz=abs(n.y)>.66?pos.xz:abs(n.z)>.52?pos.xy:pos.zy;
  if(room==1.)xz=(local.xy+local.z*vec2(.53,.64))*5.;
  vec4 tex=texture(noises,xz*.114);
  float detail=fb(xz*6.);
  float grime=fb(xz*vec2(3.9,.49));
  float grit=.47+tex.r*.67+detail*.36+(tex.a-.5)*.19;
  float spec=.19;
  if(m==1.){
    if(room==0.&&length(pos.xz)<5.08&&pos.y>20.2&&pos.y<25.55)base=vec3(.71,.205,.121);
    vec2 bricks=vec2(atan(pos.z,pos.x)*27.22,pos.y*3.51);
    bricks.x+=floor(bricks.y)*.5;
    vec2 v=abs(fract(bricks)-.5);
    float mortar=smoothstep(.431,.49,max(v.x,v.y))*(1.-smoothstep(.1,.59,fwidth(bricks.y)));
    grit*=mix(.29,1.,smoothstep(.16,.54,grime*.63+tex.r*.37))*(1.-mortar*.22);
    grit*=.8+.2*hash(floor(bricks));
    if(pos.y>29.5&&room==0.)grit*=1.-.53*smoothstep(29.5,32.,pos.y);
    spec=.08;
  }
  if(m==2.){
    float seam=abs(fract(xz.y*1.3+tex.r*2.3+detail*.22)-.5);
    grit*=.41+.9*tex.r+.2*step(.04,seam);
    float crust=smoothstep(.49,.61,grime*.35+detail*.24+tex.r*.41)*max(0.,n.y);
    base+=vec3(.15,.137,.091)*crust;
    base*=.52+.48*smoothstep(1.,4.,pos.y);spec=.18;
  }
  if(m==3.||m==0.){
    float worn=smoothstep(.63,.81,tex.r*.48+detail*.32+grime*.2);
    base=mix(base,vec3(.36,.18,.102),worn);
    spec=m==3.?.92:.42;
  }
  if(m==4.)spec=1.4;
  vec3 noisy=vec3(tex.g,tex.a,detail)-.5;
  n=normalize(n+noisy*(m==2.?.44:m==4.?.014:.088));
  vec3 sun=normalize(vec3(-.76,.46,-.28));
  float sunlit=max(0.,dot(n,sun)),fill=max(0.,dot(n,normalize(vec3(-.58,.12,.84))));
  float rim=pow(1.-sat(dot(n,view)),3.);
  vec3 refl=reflect(-view,n);
  vec3 icy=vec3(.43,.72,1.);
  vec3 illum=icy*(.063+.57*sunlit+.17*fill+.038*n.y+bolt*(.8+sunlit*.96));
  vec3 glint=icy*(.08*rim+.15*pow(max(0.,refl.y),5.)+.97*pow(max(0.,dot(refl,sun)),30.));
  if(room==1.||room==3.){
    vec3 key=normalize(vec3(-.84,.72,-.16));
    float soft=pow(max(0.,dot(refl,normalize(vec3(-.5,.82,.34)))),9.);
    float cool=.18+.9*max(0.,dot(n,key));
    vec3 warm=gold*(.32+smoothstep(30.,46.,time)*.94);
    illum=icy*cool+warm*(.15+.81*max(0.,dot(n,normalize(vec3(.8,.2,.6)))));
    glint=icy*(1.5*soft+rim*.48)+warm*pow(max(0.,refl.x),6.);
    illum*=.28+.72*smoothstep(-.49,.09,pos.z);
    if(room==1.){
      float occ=smoothstep(-.47,.12,pos.z)*.72+.14;
      float keyhole=.18+.92*exp(-sq((pos.x-pos.y*.63+.09+.23*sin(time))/.52));
      illum*=occ*keyhole*.55;
      glint*=occ*keyhole*.29;
      if(abs(pos.x-local.x)>.01||abs(pos.y-local.y)>.01){
        float machining=.79+.21*sin(458.*length(local.xy));
        glint+=vec3(1.,.66,.25)*max(0.,n.z)*.27*machining*pow(abs(sin(atan(local.x,local.y)*2.+1.)),16.);
      }
    }
    if(room==3.)illum+=heat*gold*1.7;
  }
  if(room==2.){
    vec3 key=normalize(vec3(-pos.x,5.,-pos.z));
    illum=icy*(.095+.57*max(0.,dot(n,key))+.27*bolt);
    glint=icy*(.22*rim+.55*pow(max(0.,dot(key,refl)),8.));
  }
  vec3 delta=lamp-pos;
  float dl=length(delta);
  float on=power+.38*heat;
  if(room==0.){
    illum+=gold*on*(7.*max(0.,dot(n,normalize(delta)))+.35)*min(1.,11./(dl*dl));
    illum+=gold*power*beamLight(pos)*2.1;
    glint+=gold*on*max(0.,refl.y)*min(1.,8./(dl*dl));
  }
  vec3 c=base*base*grit*illum+glint*spec*grit;
  if(m==4.){
    float edge=abs(n.y);
    float vert=pow(abs(sin(atan(pos.x,pos.z)*8.+time*.022)),12.);
    c=icy*(.011+.105*edge+.14*rim)+glint*.63+vec3(.081,.135,.17)*vert;
    if(room==0.)c+=on*gold*(.69+2.1*edge+1.8*vert+2.3*exp(-sq(pos.y-36.6)*3.));
    if(room==3.)c=c*.21+gold*heat*(.31+vert*.22);
  }
  if(m==5.)c+=heat*vec3(6.,.45+heat*2.,.04+heat*.34);
  if(m==7.)c=icy*(.015+.23*bolt+.041*max(0.,refl.y))+on*gold*.23;
  if(m==8.)c=vec3(.69,1.42,1.94)*(1.+bolt*2.);
  if(m==9.)c=gold*(.17+reply*.11);
  if(m==10.)c=gold*(.05+reply*6.);
  if(room==0.)c=fog(c,pos);
  if(room==2.)c=mix(c,icy*(.26+.15*bolt),smoothstep(1.,22.,dist)*.69);
  pixel=packedColor(c);
}`;
const seaVS=common+`
layout(location=0) in vec2 polar;
out vec3 pos,normal;
out float crest;
void swell(inout vec3 p, inout vec2 slope,inout float fold,vec2 base,vec2 dir,float k,float a,float speed,float phase){
  float t=k*dot(dir,base)-speed*time+phase;
  float s=sin(t),c=cos(t);
  p.y+=a*s;
  p.xz+=.81*dir*a*c;
  slope+=dir*(k*a*c);
  fold+=s*(k*a);
}
void main(){
  vec2 q=eye.xz+polar;
  pos=vec3(q.x,0.,q.y);
  vec2 slope=vec2(0.);
  float fold=0.;
  swell(pos,slope,fold,q,vec2(.572,.82),.318,.96,1.81,2.3);
  swell(pos,slope,fold,q,vec2(-.334,.942),.52,.53,2.26,-.92);
  swell(pos,slope,fold,q,vec2(.966,.259),.83,.25,2.86,4.);
  swell(pos,slope,fold,q,vec2(.029,1.),1.34,.118,3.63,.33);
  swell(pos,slope,fold,q,vec2(.88,.47),2.09,.061,4.53,1.22);
  swell(pos,slope,fold,q,vec2(-.44,.893),3.34,.033,5.72,2.3);
  normal=vec3(-slope.x,1.-fold*.86,-slope.y);
  crest=fold;
  gl_Position=clip(pos);
}`;
const seaFS=common+`
in vec3 pos,normal;
in float crest;
out vec4 pixel;
void main(){
  vec3 v=eye-pos;
  float dist=length(v);v/=dist;
  vec2 p=pos.xz;
  vec2 uv=p*.054-time*vec2(.031,.073);
  vec4 s=texture(noises,uv);
  vec4 b=texture(noises,p.yx*vec2(.127,.093)+vec2(-.085,.033)*time+.05*s.rg);
  vec4 k=texture(noises,p*.39-.16*time+.12*b.rb);
  vec2 wind=(s.gb-.5)*.29+(b.bg-.5)*.24+(k.gb-.5)*.14;
  vec3 n=normalize(normal+vec3(wind.x,0.,wind.y));
  vec3 r=reflect(-v,n);
  float fres=pow(1.-max(0.,dot(n,v)),4.);
  float shin=max(0.,dot(r,moon)),lit=pow(shin,28.);
  float sky=smoothstep(-.12,.32,r.y);
  float shore=length(p*vec2(.95,1.17));
  float shadow=smoothstep(12.,28.,shore)*(.88+.12*s.r);
  float scatter=smoothstep(.15,.65,crest);
  vec3 c=vec3(.002,.019,.028)*(.62+n.y*.32+bolt);
  c+=vec3(.004,.084,.101)*scatter*scatter;
  vec3 reflected=air(r)*(.27+.49*s.r+.17*sky+bolt*.61);
  reflected+=vec3(.5,.8,1.)*(.43*lit+1.48*pow(shin,302.));
  c+=reflected*(.068+.78*fres)*sky*(.26+.74*shadow);
  float beach=1.-smoothstep(19.,29.,shore+3.*s.g+2.*sin(p.x+time));
  float turbulence=s.r*.47+b.r*.32+k.r*.21;
  float f=crest+.27*(pos.y*.39)+beach*.76+1.42*(turbulence-.51);
  float foam=smoothstep(.46,.79,f+.26*(s.a-.5));
  foam*=.14+.86*smoothstep(.25,.66,b.r*.41+k.r*.35+s.g*.24);
  foam+=.29*smoothstep(.64,.78,turbulence+.072*k.a)*smoothstep(-.18,.48,f);
  float lace=abs(b.r-.47+(k.r-.5)*.7+(s.b-.51)*.44);
  foam+=.23*(1.-smoothstep(.007,.054,lace))*smoothstep(.04,.61,f);
  c=mix(c,vec3(.29,.49,.61)*(.54+.38*n.y+bolt),sat(foam));
  float beam=beamLight(pos);
  vec3 toward=normalize(lamp-pos);
  float spec=pow(max(0.,dot(toward,r)),20.);
  float streak=pow(max(0.,dot(normalize(v.xz),normalize(p))),120.);
  float shaft=pow(max(0.,dot(normalize(v.xz),normalize(p-signalPos.xz))),140.);
  c+=power*gold*(beam*(.64+2.76*spec+1.48*foam)+streak*(.07+spec*1.6)*exp(-shore*.019))*(.28+sky*.72);
  c+=gold*shaft*reply*exp(-length(p-signalPos.xz)*.023)*(.045+1.45*pow(max(dot(normalize(signalPos-pos),r),0.),50.))*(.3+.7*b.b);
  pixel=packedColor(mix(fog(c,pos),air(-v)*.69,smoothstep(360.,630.,dist)));
}`;
const sprayVS=common+`
layout(location=0) in vec4 seed;
out float op;
void main(){
  float g=seed.x;
  float a=g*6.28318;
  float age=fract(time*.64+seed.w);
  float cycle=floor(time*.64+seed.w);
  float kick=pow(max(0.,cos(time*2.09+g*17.)),2.);
  vec2 dir=vec2(cos(a),sin(a));
  vec2 center=vec2(22.,16.5)*dir;
  float h=2.45+4.55*(.5+.5*sin(floor(g*18.)*13.+cycle*3.6));
  vec3 p=vec3(center.x,.27,center.y);
  p.xz+=vec2(seed.y-.5,seed.z-.5)*(1.7+age*6.)+age*(dir*1.7+vec2(4.,0.));
  p.y+=4.*age*(1.-age)*h*seed.y;
  op=(1.-age)*(.17+kick*.48);
  gl_Position=clip(p);
  gl_PointSize=clamp((.47+seed.z*seed.z*3.7)*focal*33./max(.2,gl_Position.w),1.,48.);
}`;
const sprayFS=common+`
in float op;
out vec4 pixel;
void main(){
  float d=length(gl_PointCoord-.5);
  pixel=vec4(.253,.336,.39,op*(1.-smoothstep(.03,.5,d)));
}`;
const bloomFS=common+`
uniform sampler2D scene;
in vec2 uv;
out vec4 pixel;
void main(){
  vec3 c=vec3(0.);
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
    vec3 z=texture(scene,uv+vec2(i,j)/vec2(620.,349.)).rgb;
    c+=max(vec3(0.),z-.206)*exp(-float(i*i+j*j)*.24);
  }
  pixel=vec4(c*.32,1.);
}`;
const postFS=common+`
uniform sampler2D scene,depthMap,bloom;
in vec2 uv;
out vec4 pixel;
float scatter(vec3 d,float dist,vec3 line){
  vec3 o=eye-lamp;
  float cosA=dot(line,d);
  float b=dot(line,o);
  float a=max(.0001,1.-cosA*cosA);
  float z=(b*cosA-dot(o,d))/a;
  float s=b+z*cosA;
  float r=1.06+.119*max(0.,s);
  float dz=min(230.,r*inversesqrt(a));
  float t=clamp(z,0.,dist);
  vec3 p=o+t*d;
  float foot=dot(line,p);
  float sep=length(p-line*foot);
  if(foot<-.7||sep>r*2.4)return 0.;
  float volume=smoothstep(-dz,dz,z)*smoothstep(-dz,dz,dist-z);
  float ang=sat(.5-.5*cosA);
  float trace=exp(-sq(sep/r)*2.5)*volume;
  float f=fb(vec2(p.x*.046+p.z*.013+time*.102,p.y*.138+p.z*.042));
  float gr=fb(vec2(p.z*.137+p.y*.06,p.x*.11+time*.16));
  float stratum=.55+.61*f+.31*gr;
  float fall=exp(-.0085*max(0.,foot)-.0026*t);
  return fall*stratum*(trace+.073*exp(-sq(sep/r)*.43)*volume)*(.35+pow(ang,4.)*1.63);
}
float rain(vec2 uv,float size,float speed,float lean,float density){
  vec2 a=vec2(uv.x*aspect+uv.y*lean,uv.y)*size;

  a.y+=time*speed+hash(vec2(floor(a.x),7.02))*31.;
  float k=hash(floor(a));
  vec2 f=fract(a);
  float w=min(.26,.00068*size);
  float dx=abs(f.x-.14-k*.72);
  float thin=1.-smoothstep(.0,w,dx);
  return thin*smoothstep(.0,.16,f.y)*(1.-smoothstep(.16,.84,f.y))*smoothstep(1.-density,1.,k);
}
float dust(vec2 a,float q){
  a*=q;
  a+=vec2(.35,-.21)*time;
  vec2 cell=floor(a);
  float h=hash(cell);
  vec2 drift=.31*(vec2(hash(cell+3.21),hash(cell-2.11))-.5)+.235*sin(vec2(time*.56+h*18.,time*1.17+h*10.));
  vec2 d=fract(a)-.5-drift;
  return (1.-smoothstep(.0,q*.0027,length(d)))*pow(h,9.);
}
vec3 glow(vec3 src,vec3 color,float amount,float scaleF,float dist,vec3 rd){
  vec3 a=src-eye;
  if(dot(a,forwardV)<=0.||amount<=0.)return vec3(0.);
  float l=length(a);
  vec3 v=a/l;
  vec2 q=vec2(dot(rd-v,rightV),dot(rd-v,upV))*focal/scaleF;
  float g=length(q);
  float occ=smoothstep(l*.63-2.,l*.97-1.,dist);
  float streak=exp(-abs(q.y)*89.-abs(q.x)*2.8);
  float flare=.015/(.013+g*g)+.69*exp(-19.*g)+streak*.58;
  return amount*color*flare*mix(.55,1.,occ);
}
vec3 grade(vec3 c){
  c=max(vec3(0.),c);
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(.462));
  return c;
}
void main(){
  vec3 d=ray(uv);
  float z=texture(depthMap,uv).r;
  float dist=nearZ*farZ/((farZ-(farZ-nearZ)*z)*dot(d,forwardV));
  vec3 q=texture(scene,uv).rgb;
  if(room==3.||room==1.){
    float focus=room==3.?length(eye-lamp):length(eye-vec3(shot<5.?-.28:.51,.14,.09));
    float blur=clamp(abs(dist-focus)-.12,0.,1.)*.009;
    for(int i=0;i<12;i++){
      float a=float(i)*2.4;
      q+=texture(scene,uv+vec2(cos(a),sin(a)*aspect)*blur*sqrt((float(i)+1.)/12.)).rgb;
    }
    q/=13.;
  }
  vec3 c=q*q/.145;
  vec3 b=texture(bloom,uv).rgb*.26;
  for(int i=0;i<8;i++){
    float a=float(i)*2.4;
    b+=texture(bloom,uv+vec2(cos(a),sin(a)*aspect)*(.002+float(i)*.00192)).rgb*.092;
  }
  c+=b*.25;
  float vol=0.;
  if(room==0.){
    if(power>0.){
      vec3 line=normalize(axis-vec3(0.,.174,0.));
      vol=scatter(d,dist,line)+.79*scatter(d,dist,line*vec3(-1.,1.,-1.));
      c+=power*vec3(1.,.63,.239)*vol;
      vec3 toEye=normalize(eye-lamp);
      float direct=pow(abs(dot(toEye,axis)),89.);
      float l=length(eye-lamp);
      float fac=clamp(6.7*focal/l,.14,1.44);
      c+=glow(lamp,vec3(1.,.6,.21),power*(.39+direct*1.13),fac,dist,d);
      c+=gold*power*(.069+.38*direct)*exp(-l*.073);
    }
    if(heat>0.&&power<.2)c+=glow(lamp,gold,heat*.64,.72,dist,d);
    if(reply>0.&&shot>=10.)c+=glow(signalPos,vec3(1.,.61,.24),reply*1.42,shot==11.?.56:.24,dist,d);
    vec2 a=uv+vec2(.007*sin(time*.32),0.);
    float rainAmt=rain(a,42.,41.,.341,.28)*.57+rain(a,92.,63.,.312,.33)*.31+rain(a,17.,25.,.375,.19)*.52;
    c+=rainAmt*(vec3(.153,.239,.29)*(.68+bolt)+gold*vol*.81);
    if(shot==3.||shot==8.){
      vec2 p=vec2(uv.x*aspect,uv.y)*vec2(31.,8.);
      float id=hash(vec2(floor(p.x),2.13));
      p.y+=time*(.08+id*.47)+id*26.;
      float h=hash(floor(p));
      vec2 dv=fract(p)-.5;dv.x+=.1*sin(p.y*3.+id*6.)+h*.44-.22;
      float drops=(1.-smoothstep(.0,.063,length(dv*vec2(1.,2.3))))*step(.46,h);
      c+=drops*vec3(.19,.29,.36);
    }
  }else{
    float mote=dust(uv*vec2(aspect,1.),27.)+.65*dust(uv*vec2(aspect,1.),12.);
    c+=mote*(room==2.?vec3(.53,.75,.91):gold)*.73;
    if(room==3.)c+=glow(lamp,vec3(1.,.31,.047),heat*1.12,1.17,dist,d);
    if(room==2.)c+=glow(vec3(0.,19.3,0.),vec3(.22,.45,.68),.63,.87,dist,d);
  }
  vec2 f=uv*2.-1.;
  c*=1.-.35*dot(f,f)+.061*sq(dot(f,f));
  c=grade(c*(room==1.?.92:1.08));
  float grain=hash(gl_FragCoord.xy+floor(time*24.)*vec2(3.3,1.07));
  c+=(grain-.5)*.034;
  c*=1.-smoothstep(88.35,90.,time);
  pixel=vec4(c,1.);
}`;
