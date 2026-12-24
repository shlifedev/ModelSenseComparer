'use strict';
const vertexSource=`#version 300 es
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const common=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
const float PI=3.14159265359, TAU=6.28318530718, EPS=.00015;
uniform int scene,frame,method;
uniform float rough, power, aperture, focus, thickness, angle, temperature, glassRough, dispersion, polish;
uniform vec3 eye,forward,right,up;
uniform vec2 size;
uniform float lens;
uniform sampler2D spectral,previous,boxes,tris,normals,field;
uniform int nodeCount;
float nm;
vec3 xyz;
uint seed;
uint hash(uint x) {
  x ^= x>>16; x *= 0x7feb352du; x ^= x>>15; x *= 0x846ca68bu;
  return x^(x>>16);
}
float rand(){
  seed=seed*747796405u+2891336453u;
  uint x=((seed>>((seed>>28u)+4u))^seed)*277803737u;
  return float((x>>22u)^x)*2.3283064365e-10;
}
vec3 basis(vec3 axis,float c,float phi) {
  vec3 u=normalize(cross(abs(axis.y)<.98?vec3(0,1,0):vec3(1,0,0),axis));
  vec2 dir=normalize(vec2(cos(phi),sin(phi)));
  return axis*c+sqrt(max(0.,1.-c*c))*(dir.x*u+dir.y*cross(axis,u));
}
float sq(float x){return x*x;}
float band(float x,float s){return exp(-.5*sq((nm-x)/s));}
float ior(int mat) {
  float k=nm*nm*1.e-6;
  if(mat==7)return 2.423+(sqrt(1.+.3306*k/(k-.030625)+4.3356*k/(k-.011236))-2.423)*dispersion;
  
  return sqrt(1.+k*(1.73759695/(k-.013188707)+.313747346/(k-.0623068142)+1.89878101/(k-155.23629)));
}
float fresnel(float c,float eta) {
  float ct2=1.-eta*eta*(1.-c*c);
  if(ct2<=0.)return 1.;
  float t=sqrt(ct2);
  return .5*(sq((eta*c-t)/(eta*c+t))+sq((c-eta*t)/(c+eta*t)));
}
// Unpolarized Airy reflectance. The signs of r01,r12 include phase inversion.
float airy(float a,float b,float phase) {
  return (a*a+b*b+2.*a*b*phase)/(1.+sq(a*b)+2.*a*b*phase);
}
float film(float c,float n,float substrate,float depth) {
  float m=sqrt(1.-(1.-c*c)/(n*n)),t=sqrt(max(0.,1.-(1.-c*c)/(substrate*substrate)));
  float phase=cos(2.*TAU*n*m*depth/nm);
  return .5*(airy((c-n*m)/(c+n*m),(n*m-substrate*t)/(n*m+substrate*t),phase)
    +airy((n*c-m)/(n*c+m),(substrate*m-n*t)/(substrate*m+n*t),phase));
}
// A density in solid angle, already including cosine. Fold every sample
// below the tangent plane; the mirror preimage adds its own PDF.
float exponent(float r){return min(30000.,max(0.,2./max(.000001,r*r*r*r)-2.));}
float folded(vec3 axis,vec3 n,vec3 wi,float e){
  if(dot(wi,n)<0.)return 0.;
  float a=clamp(dot(axis,wi),0.,1.), b=clamp(dot(axis,reflect(wi,n)),0.,1.);
  return (e+1.)/TAU*(pow(a,max(e,.0001))+pow(b,max(e,.0001)));
}
vec3 scatter(vec3 axis, vec3 n,float r) {
  if(r<.035)return axis;
  vec3 d=basis(axis,pow(rand(),1./(1.+exponent(r))),TAU*rand());
  return dot(d,n)<0.?reflect(d,n):d;
}
float tint(int m){
  if(m==1)return .70;
  if(m==17)return .18+.075*band(470.,75.);
  if(m==2)return .018+.75*smoothstep(552.,623.,nm);
  if(m==3)return .018+.48*band(511.,38.);
  if(m==5)return .29+.655*smoothstep(454.,615.,nm);
  if(m==8)return .43+.525*smoothstep(455.,630.,nm);
  if(m==9)return .15+.47*smoothstep(510.,660.,nm);
  if(m==11)return .032+.033*band(465.,54.);
  if(m==14)return .26+.33*band(505.,55.);
  if(m==15)return .014+.036*band(475.,53.);
  if(m==16)return .93;
  return 1.;
}
float weight(float a,float b){return a*a/(a*a+b*b+1.e-20);}
`;
const geometry=`
struct Hit { float t; vec3 n; int m; };
void take(inout Hit h,float t,vec3 n,int m){
  if(t>EPS&&t<h.t)h=Hit(t,n,m);
}
void sphere(inout Hit h,vec3 o,vec3 d,vec3 center,float r,int m){
  vec3 v=o-center;
  float b=dot(d,v),k=b*b-dot(v,v)+r*r;
  if(k<0.)return;
  float t=-b-sqrt(k);
  if(t<=EPS)t=-b+sqrt(k);
  take(h,t,(v+t*d)/r,m);
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void crate(inout Hit h,vec3 o,vec3 d,vec3 center,vec3 halfs,float a,int m) {
  o-=center;o.xz=rot(a)*o.xz;d.xz=rot(a)*d.xz;
  vec3 v=-o/d,k=halfs/abs(d),a1=v-k,a2=v+k;
  float t=max(a1.x,max(a1.y,a1.z)), t2=min(a2.x,min(a2.y,a2.z));
  if(t2<t||t<=EPS||t>=h.t)return;
  vec3 n=-sign(d)*step(vec3(t),a1);
  n.xz=rot(-a)*n.xz;
  take(h,t,n,m);
}
void cylinder(inout Hit h,vec3 o,vec3 d,float y,float r,float height,int mat){
  float t=(y-o.y)/d.y;
  vec2 p=o.xz+t*d.xz;
  if(dot(p,p)<=r*r)take(h,t,vec3(0,1,0),mat);
  float a=dot(d.xz,d.xz),b=dot(d.xz,o.xz),s=b*b-a*(dot(o.xz,o.xz)-r*r);
  if(s<=0.)return;
  t=(-b-sqrt(s))/a;
  vec3 v=o+t*d;
  if(v.y<y&&v.y>y-height)take(h,t,normalize(vec3(v.x,0,v.z)),mat);
}
void clipPlane(vec3 o,vec3 d,vec3 n,float offset,inout Hit nearH,inout Hit farH){
  float a=dot(n,d),t=(offset-dot(n,o))/a;
  if(a<0. && t>nearH.t)nearH=Hit(t,n,6);
  if(a>0. && t<farH.t)farH=Hit(t,n,6);
}
void prism(inout Hit h,vec3 o,vec3 d){
  o-=vec3(-.68,1.12,0.);
  Hit a=Hit(-1.e5,vec3(0),6),b=Hit(1.e5,vec3(0),6);
  for(int j=0;j<3;j++){
    vec3 n=j==0?vec3(-.8660254,.5,0):j==1?vec3(.8660254,.5,0):vec3(0,-1,0);
    clipPlane(o,d,n,1.,a,b);
    clipPlane(o,d,-n,1.957,a,b);
    for(int k=-1;k<=1;k+=2){
      vec3 z=vec3(0.,0.,float(k));
      clipPlane(o,d,(n+z)*.70710678,1.72*.70710678,a,b);
    }
  }
  clipPlane(o,d,vec3(0,0,1),.76,a,b);clipPlane(o,d,vec3(0,0,-1),.76,a,b);
  if(a.t>b.t)return;
  if(a.t<=EPS)a=b;
  take(h,a.t,a.n,a.m);
}
vec4 recordAt(sampler2D tex,int i){return texelFetch(tex,ivec2(i&1023,i>>10),0);}
void mesh(inout Hit h,vec3 o,vec3 d) {
  vec3 inv=1./d;
  int idx=0,hitID=-1;
  vec2 bary;
  while(idx<nodeCount){
    vec4 l=recordAt(boxes,2*idx),u=recordAt(boxes,2*idx+1);
    vec3 a=(l.xyz-o)*inv,b=(u.xyz-o)*inv,lo=min(a,b),hi=max(a,b);
    if(max(max(lo.x,lo.y),max(lo.z,EPS))>min(min(hi.x,hi.y),min(hi.z,h.t))){
      idx=int(l.w); continue;
    }
    idx++;
    int leaf=int(u.w),end=(leaf>>3)+(leaf&7);
    for(int j=leaf>>3;j<end;j++){
      int off=j*3;
      vec4 p=recordAt(tris,off);
      vec3 e=recordAt(tris,off+1).xyz,f=recordAt(tris,off+2).xyz;
      vec3 q=cross(d,f),s=o-p.xyz;
      float det=dot(e,q);
      if(abs(det)<1.e-10) continue;
      float x=dot(s,q)/det;
      if(x<0.||x>1.)continue;
      vec3 r=cross(s,e);
      float y=dot(d,r)/det;
      if(y<0.||x+y>1.)continue;
      float t=dot(f,r)/det;
      if(t>EPS&&t<h.t){
        h=Hit(t,normalize(cross(e,f)),int(p.w));
        hitID=off;bary=vec2(x,y);
      }
    }
  }
  if(hitID>=0 && scene==5){
    vec3 a=recordAt(normals,hitID).xyz,b=recordAt(normals,hitID+1).xyz,c=recordAt(normals,hitID+2).xyz;
    vec3 ns=normalize(a+(b-a)*bary.x+(c-a)*bary.y);
    if(dot(d,ns)*dot(d,h.n)>0. && dot(reflect(d,ns),h.n)*dot(d,h.n)<0.)h.n=ns;
  }
}
vec3 lampCenter(){return scene==1?vec3(.24,3.84,-.22):vec3(-2.4,5.9,2.1);}
vec2 lampSize(){return scene==1?vec2(1.8,1.16):vec2(3.5,2.1);}
Hit intersect(vec3 o,vec3 d) {
  Hit h=Hit(1.e4,vec3(0),-1);
  vec3 Y=vec3(0,1,0);
  if(scene==1||scene>=4){
    float t=(lampCenter().y-o.y)/d.y;
    if(all(lessThan(abs(o.xz+t*d.xz-lampCenter().xz),lampSize()*.5)))take(h,t,-Y,0);
  }
  if(scene==1){
    if(d.y<0.)take(h,-o.y/d.y,Y,1);
    else take(h,(3.85-o.y)/d.y,-Y,1);
    if(d.z<0.)take(h,(-2.24-o.z)/d.z,vec3(0,0,1),1);
    if(d.x<0.)take(h,(-2.9-o.x)/d.x,vec3(1,0,0),2);
    else take(h,(2.9-o.x)/d.x,vec3(-1,0,0),3);
    if(o.z+h.t*d.z>3.25)h=Hit(1.e4,vec3(0),-1);
    crate(h,o,d,vec3(-1.31,1.28,-1.15),vec3(.61,1.28,.62),-.36,17);
    crate(h,o,d,vec3(1.21,.415,-.39),vec3(.882,.415,.865),.31,1);
    sphere(h,o,d,vec3(-.79,.955,.94),.955,4);
    sphere(h,o,d,vec3(.88,.34,1.23),.34,16);
    sphere(h,o,d,vec3(1.21,1.622,-.39),.792,5);
  } else if(scene==2){
    take(h,(.105-o.y)/d.y,Y,11);
    prism(h,o,d);
  } else if(scene==3){
    take(h,-o.y/d.y,Y,12);
    sphere(h,o,d,vec3(-.4,1.38,.05),1.095,10);
    sphere(h,o,d,vec3(1.22,.61,.6),.527,10);
    sphere(h,o,d,vec3(1.13,2.12,-.43),.33,10);
    sphere(h,o,d,vec3(-1.8,.51,.6),.292,10);
    sphere(h,o,d,vec3(-1.84,2.35,-.92),.155,10);
    sphere(h,o,d,vec3(1.9,1.62,-.2),.117,10);
  } else {
    bool gem=scene==4;
    
    float rad=gem?1.75:1.64;
    cylinder(h,o,d,0.,rad,.18,gem?15:11);
    cylinder(h,o,d,-.18,rad+.006,.035,5);
    cylinder(h,o,d,-.215,rad,.265,11);
    mesh(h,o,d);
  }
  return h;
}`;
const transport=`
float env(vec3 d) {
  if(scene==1)return 0.;
  float cool=.095+1.38*band(456.,49.),warm=.28+1.08*smoothstep(465.,620.,nm);
  float y=d.y, az=atan(d.x,d.z);
  float a=1.-smoothstep(.08,.13,abs(y-.48)), b=exp(-sq((az+1.12)/.74));
  float strip=exp(-sq((az-.98)/.18))*smoothstep(-.2,.23,y)*(1.-smoothstep(.82,.91,y));
  float rim=exp(-sq((abs(az)-2.1)/.09))*smoothstep(-.23,.24,y);
  if(scene==2){
    return .003+.008*cool+cool*(.032*exp(-sq((y+.02)*7.))+rim*3.2+.29*exp(-sq((abs(az)-1.15)*3.)))
           +2.7*strip+4.*a*b+4.*smoothstep(.88,.97,y)+.078*exp(-sq((d.x-.2)*5.))*(.28+cool)*smoothstep(.18,.65,y);
  }
  if(scene==3) {
    float panel=smoothstep(.08,.61,y)*(1.-smoothstep(.82,.96,y))*(.27+2.8*b);
    float key=(1.-smoothstep(.59,.67,abs(az+.88)))*smoothstep(.33,.43,y)*(1.-smoothstep(.82,.88,y));
    return .003+.007*cool+panel+key*6.+strip*6.+rim*3.7
            +cool*.064*exp(-sq((y-.28)*5.))*smoothstep(2.,3.,abs(az))
            +.55*exp(-sq((y-.44)*6.))+3.*exp(-sq((y-.67)*30.))*b;
  }
  if(scene==4) {
    float v=sin(az*9.+y*5.)+cos(17.*az-y*12.)*.58;
    float cards=smoothstep(.59,.605,v)*smoothstep(-.08,.01,y)*(1.-smoothstep(.78,.83,y));
    return .008+cool*.041+cool*1.9*rim+strip*4.5+warm*b*a*5.
      +cards*(1.1+.78*cool)+smoothstep(.945,.957,y)*3.+warm*4.*smoothstep(1.22,1.28,v);
  }
  return .012+.064*cool+.12*smoothstep(-.15,.6,y)+a*b*1.9+strip*2.7+rim*3.6*warm+
      (.12+.56*band(502.,51.))*smoothstep(1.5,3.,abs(az))*exp(-sq((y-.16)*2.9));
}
float eddy(vec3 p) {
  for(int i=1;i<=4;i++)p+=sin(p.yzx*float(i)+p.zxy*.63+float(i)*.8)*(.57/float(i));
  return sin(p.x*2.5+.7*p.z)+.55*sin(4.*p.z+p.y)+.33*cos(7.*p.y+.6*p.z)+.13*sin(14.*p.x+p.z);
}
float lampFlux(){return scene==1?14.7:5.;}
float lampPDF(vec3 d,float t){return t*t/(max(.000001,d.y)*lampSize().x*lampSize().y);}
float bsdfPDF(bool matte,vec3 axis,vec3 n,vec3 wi,float r) {
  return matte?max(0.,dot(n,wi))/PI:folded(axis,n,wi,exponent(r));
}
float directLight(vec3 p,vec3 n,vec3 axis,bool matte,float r) {
  vec3 to=lampCenter()+vec3(rand()-.5,0.,rand()-.5)*lampSize().xyy-p;
  float t=length(to);vec3 wi=to/t;
  if(wi.y<=0.||dot(n,wi)<=0.)return 0.;
  float pdf=bsdfPDF(matte,axis,n,wi,r);
  if(pdf<=0.)return 0.;
  if(intersect(p,wi).m!=0)return 0.;
  float q=lampPDF(wi,t);
  return lampFlux()*pdf/q*(method==1?1.:weight(q,pdf));
}
// mode 0 = MIS, 1 = light only, 2 = BSDF only, for connectible vertices.
vec3 trace(vec3 o,vec3 d,out vec4 guide) {
  float beta=1., L=0., lastPDF=-1.;
  vec3 mist=vec3(0.);
  bool inside=false;
  guide=vec4(0.);
  for(int bounce=0;bounce<20;bounce++){
    Hit h=intersect(o,d);
    int m=h.m;
    if(scene==2){
      // Integrate the sheet over a finite slit depth. An angular perturbation
      // broadens the beam in proportion to distance from each rough face.
      float slit=.04*(rand()+rand()+rand()-1.5);
      float t=(slit-o.z)/d.z;
      if(t>0. && t<h.t){
        vec2 xy=(o+t*d).xy;
        if(rough>=.035){
          float spread=rough*rough*max(0.,xy.x+1.275);
          xy.y+=spread*(rand()+rand()+rand()-1.5);
        }
        vec2 uv=(xy+vec2(6.,1.5))/vec2(12.,6.);
        if(all(greaterThan(uv,vec2(0)))&&all(lessThan(uv,vec2(1)))){
          vec3 glow=texture(field,uv).xyz;
          mist+=beta*glow*(inside?1.35:1.13);
        }
      }
    }
    if(bounce==0)guide=vec4(h.n,float(m+2)*64.+min(62.,h.t));
    if(m<0){
      float sky=env(d);
      if(scene==3 && d.y<.23)sky=mix(.004+.036*band(454.,56.)+.014*band(655.,38.),sky,smoothstep(0.,.22,d.y));
      if(scene>=4&&bounce==0) {
        float v=exp(-4.*sq(d.y+(scene==4?.48:.23))-8.*sq(d.x+.03));
        sky=scene==4?.004+.094*v*(.17+band(466.,44.)):.009+.16*v*(.13+band(503.,47.));
      }
      L+=beta*sky;break;
    }
    if(m==0) {
      if(d.y<=0.)break;
      float w=lastPDF<0.||method==2?1.:(method==1?0.:weight(lastPDF,lampPDF(d,h.t)));
      L+=beta*lampFlux()*w;
      break;
    }
    lastPDF=-1.;
    vec3 p=o+d*h.t,n=normalize(dot(d,h.n)<0.?h.n:-h.n);
    vec3 axis=reflect(d,n);
    float c=clamp(-dot(d,n),.00001,1.);
    if(m==4||m==6||m==7){
      float eta=inside?ior(m):1./ior(m);
      float f=fresnel(c,eta);
      bool reflection=rand()<f;
      if(!reflection){axis=refract(d,n,eta);inside=!inside;}
      d=scatter(axis,reflection?n:-n,m==4?glassRough:rough);
      if(m==6&&inside)beta*=.968;

      if(m==7)beta*=.987;
    } else if(m==10) {
      float hFilm=thickness*(1.-.48*h.n.y+.13*eddy(2.12*p+.87*h.n));
      float F=film(c,1.335,1.,hFilm);
      float q=.21+.58*F;
      if(rand()<q){
        d=scatter(axis,n,rough);
        beta*=F/q;
      }else beta*=(1.-F)/(1.-q);
    } else if(m==12) {
      L+=beta*(.004+.036*band(454.,56.)+.014*band(655.,38.));
      float waves=eddy(.79*p);
      vec3 ripple=normalize(vec3(.018*sin(p.z*12.+waves),1.,.025*sin(p.x*6.+waves)));
      float f=film(c,1.51,1.27,thickness*(.9+.23*waves));
      beta*=f*exp(-.24*length(p.xz));
      d=scatter(reflect(d,ripple),n,max(.09,rough));
    } else {
      bool matte=m<=3||m==14||m==17;
      float r=(m==11||m==15)?(scene==2?.27:.47):rough;

      float rho=tint(m);
      if(m==8||m==9)rho*=polish;
      if(!matte)rho+=(1.-rho)*pow(1.-c,5.);
      beta*=rho;
      bool nee=(matte||r>=.035)&&(scene==1||scene>=4);
      vec3 start=p+n*EPS*1.6;
      if(nee && method!=2)L+=beta*directLight(start,n,axis,matte,r);
      d=matte?basis(n,sqrt(rand()),TAU*rand()):scatter(axis,n,r);
      if(nee)lastPDF=bsdfPDF(matte,axis,n,d,r);
    }
    o=p+sign(dot(n,d))*n*(EPS*1.4);
    if(bounce>=4){
      float survive=clamp(beta,.16,.95);
      if(rand()>=survive)break;
      beta/=survive;
    }
  }
  return power*(xyz*L+mist);
}
layout(location=0) out vec4 color;
layout(location=1) out vec4 gbuffer;
void main(){
  ivec2 pix=ivec2(gl_FragCoord.xy);
  uint k=uint(pix.x+pix.y*8192);
  seed=hash(k+uint(frame)*1711276031u+1387u);
  // A shifted low discrepancy sequence in the inverse sensor CDF.
  float shift=fract(52.982*fract(dot(vec2(pix),vec2(.06711056,.00583715))));
  float w=fract(shift+float(frame)*.618033989+rand()*.025);
  vec4 record=texelFetch(spectral,ivec2(int(w*4096.),0),0);
  nm=record.w;
  float planck=pow(560./nm,5.)*(exp(14387769./(560.*temperature))-1.)/(exp(14387769./(nm*temperature))-1.);
  xyz=record.xyz*planck;
  vec2 uv=(2.*(gl_FragCoord.xy+vec2(rand(),rand())-.5)-size)/size.y;
  vec3 d=forward+lens*(uv.x*right+uv.y*up);
  float phi=TAU*rand();
  vec3 origin=eye+(right*cos(phi)+up*sin(phi))*sqrt(rand())*aperture;
  d=normalize(eye+focus*d-origin);
  vec3 value=trace(origin,d,gbuffer);
  if(any(isnan(value))||any(isinf(value)))value=vec3(0.);
  vec3 old=texelFetch(previous,pix,0).xyz;
  color=vec4(frame==0?value:old+(value-old)/float(frame+1),1.);
}`;
const display=`#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 color;
uniform sampler2D raw,guide;
uniform int stride,scene;
uniform float detail;
uniform float amount,exposure;
vec3 denoise(ivec2 at,vec3 value) {
  vec4 c=texelFetch(guide,at,0);
  vec3 sum=vec3(0.);
  float total=0.;
  ivec2 limit=textureSize(raw,0)-1;
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++) {
    ivec2 pos=clamp(at+ivec2(i,j)*stride,ivec2(0),limit);
    vec4 h=texelFetch(guide,pos,0);
    vec3 v=texelFetch(raw,pos,0).rgb;
    vec3 dn=c.xyz-h.xyz;
    float dist=abs(c.w-h.w);
    float diff=abs(value.g-v.g)/(.09+value.g+v.g);
    float chroma=length(value-v)/(.23+length(value)+length(v));
    float edge=dot(dn,dn)*mix(13.,42.,sqrt(detail))+min(100.,dist*2.);
    float edges=scene==2?5.:scene==4?4.:scene==1?.8:1.;
    float contrast=(stride==1?.48:mix(1.6,3.4,detail))+edges*detail;
    float k=exp(-.37*float(i*i+j*j)-edge-(diff*diff+.55*chroma*chroma)*contrast/amount);
    sum+=k*v;total+=k;
  }
  vec3 blur=sum/total;
  vec3 filtered=mix(value,blur,amount);
  float yp=max(1.e-5,filtered.y);
  vec3 chroma=blur*yp/max(1.e-5,blur.y);
  return mix(filtered,chroma,min(1.,amount*3.));
}
vec3 mapColor(vec3 x) {
  // Equal-energy white adaptation, XYZ to linear sRGB, filmic response.
  x*=vec3(.95047,1.,1.08883);
  vec3 s=mat3(3.24045,-.96927,.05564,-1.53714,1.87601,-.20403,-.49853,.04156,1.05723)*x;
  s=max(vec3(0.),s*exposure);
  s=s*(2.51*s+.03)/(s*(2.43*s+.59)+.14);
  return pow(clamp(s,0.,1.),vec3(.454545));
}
void main() {
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec3 value=texelFetch(raw,p,0).rgb;
  if(stride>0){
    color=vec4(denoise(p,value),1.);
    return;
  }
  if(scene==2||scene==4){
    // Small lens halo from nearby highlights only, after accumulation.
    vec3 stray=vec3(0.);
    ivec2 edge=textureSize(raw,0)-1;
    for(int i=0;i<16;i++){
      float a=2.399963*float(i)+6.28*fract(52.982*fract(dot(vec2(p),vec2(.06711056,.00583715)))),t=(float(i)+.5)/16.;
      ivec2 dp=ivec2(vec2(cos(a),sin(a))*float(edge.y)*(.003+.037*t*t));
      vec3 v=texelFetch(raw,clamp(p+dp,ivec2(0),edge),0).xyz;
      stray+=v/(1.+.5*v.y);
    }
    value=mix(value,stray/16.,.085);
  }
  color=vec4(mapColor(value),1.);
}`;
