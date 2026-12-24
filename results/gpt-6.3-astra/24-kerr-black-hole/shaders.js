"use strict";
const vertex = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;

const trace = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 frag;
uniform vec2 size, jitter, aim;
uniform float yaw;
uniform float spin, radius, latitude, azimuth, tilt, fov, phase, rIn, clockTime;
uniform int observer;
uniform bool cinema, diskOn;
uniform sampler2D grain;

${Kerr.glsl}

mat2 rotate(float a){
  float s=sin(a),c=cos(a);
  return mat2(c,s,-s,c);
}
float noiseAt(vec2 p) { return textureLod(grain,p/512.,0.).r; }
float hash(vec2 x){
  vec3 p=fract(x.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
// Stellar positions are fixed on the celestial sphere. The local Jacobian
// stretches a point spread function along the magnified direction.
vec3 stars(vec2 p, vec2 dx, vec2 dy, float freq, float density, float scale){
  p*=freq;
  vec2 id=floor(p);
  float k=hash(id);
  if(k>density) return vec3(0);
  vec2 offset=fract(p)-.13-.74*vec2(hash(id+31.7),hash(id-157.4));
  vec2 b=offset*(scale/freq);
  dx*=scale;dy*=scale;
  float mag=clamp(inversesqrt(max(.009,abs(dx.x*dy.y-dx.y*dy.x))),.24,5.);
  float power=hash(id+83.);
  float lum=(.024+pow(power,9.)*2.4+.11*power);
  float sigma=.274+.17*power;
  float xx=dot(vec2(dx.x,dy.x),vec2(dx.x,dy.x));
  float yy=dot(vec2(dx.y,dy.y),vec2(dx.y,dy.y));
  float xy=dx.x*dx.y+dy.x*dy.y;
  float add=.205*sigma*sigma;

  float m=add+.65*sigma*sigma*xx;
  float n=add+.65*sigma*sigma*yy;
  float l=.65*sigma*sigma*xy;
  float d2=(n*b.x*b.x+m*b.y*b.y-2.*l*b.x*b.y)/max(.00001,m*n-l*l);
  float core=exp(-.5*d2);
  float glow=.052*exp(-.115*d2);
  vec2 cell=abs(fract(p)-.5);
  glow*=1.-smoothstep(.4,.5,max(cell.x,cell.y));
  vec3 color=mix(vec3(.47,.68,1.),vec3(1.,.71,.46),smoothstep(.49,.95,hash(id-19.)));
  color=mix(color,vec3(1.),.27);
  return lum*color*mag*(core+power*power*glow);
}
vec3 universe(vec3 d, float E, vec2 plane) {
  // Two charts avoid singularities at the poles.
  vec3 s=d;
  s.yz=rotate(.71)*s.yz;
  s.xz=rotate(-.24)*s.xz;
  float band=s.z+.21;
  if(abs(s.z)>.76) s.yz=s.zy;
  vec2 p=vec2(atan(s.y,s.x),asin(clamp(s.z,-1.,1.)));
  vec2 dx=dFdx(p),dy=dFdy(p);
  float scale=pow(1.+dot(plane,plane),.75)/(2.*fov/size.y);
  float spread=scale*max(length(dx),length(dy));
  vec2 cloud=vec2(dot(d,vec3(1.,.24,.1)),dot(d,vec3(.23,.65,1.)));
  float n=.50*noiseAt(cloud*6.)+.26*noiseAt(cloud*17.)+.13*noiseAt(cloud*44.)+.07*noiseAt(cloud*115.)+.04*noiseAt(cloud*300.);
  float dust=exp(-abs(band+.16*(n-.5))*8.);
  vec3 sky=vec3(.00014,.00028,.00059)*(.46+1.5*n);
  sky+=vec3(.003,.006,.011)*dust*pow(n*1.95,3.);
  vec3 col=stars(p,dx,dy,54.,.25,scale)+.40*stars(p+4.2,dx,dy,113.,.36,scale);
  col+=.13*stars(p-1.5,dx,dy,245.,.2+.48*dust,scale);
  col*=(1.-smoothstep(3.,18.,spread));
  return (sky+col*(.88+1.1*dust)*clamp(1./(3.*fov),.14,1.))*clamp(1./(E*E*E),.1,5.);
}

// Camera frame in order (outward, south, east). E,L label the future
// photon. The ray actually integrated has reversed momentum.
Orbit launch(vec3 d, out vec4 y, out vec4 v) {
  float a=spin,r=radius,s=cos(latitude),c=sin(latitude);
  float R2=r*r+a*a, S=r*r+a*a*c*c;
  vec3 n=vec3(s,0,c);
  float E,Le,w;
  if(observer==2){
    // Unit-lapse Doran tetrad. No inverse Delta at the future horizon.
    float B=sqrt(2.*r/S);
    Le=a*s*B*d.x-sqrt(R2)*d.z;
    E=1.+B*d.x;
    w=-sqrt(S*R2)/(r*r)*(d.x+B*(1.+a*s*d.z/sqrt(R2)));
  }else{
    float D=R2-2.*r,A=R2*R2-D*a*a*s*s;
    float lapse=sqrt(S*D/A), drag=2.*a*r/A;
    float arm=sqrt(A/S);
    float beta=observer==1 ? clamp((1./(r*sqrt(r)+a)-drag)*arm*s/lapse,-.99,.99) : 0.;
    float gamma=inversesqrt(1.-beta*beta);
    Le=arm*gamma*(beta-d.z);
    E=lapse*gamma*(1.-beta*d.z)+drag*s*Le;
    w=-sqrt(S*D)/(r*r)*d.x;
  }
  y=vec4(n,1./r);
  v=vec4(sqrt(S)*d.y*vec3(c,0,-s)-vec3(0.,Le,0.),w);
  return orbit(a,E,s*Le,n,v.xyz);
}
// Regular ingoing longitude. Use the conjugate form for escaping rays.
float drift(Orbit o,float u,float w){
  float P=o.E+spin*(spin*o.E-o.L)*u*u;
  float D=1.+u*(spin*spin*u-2.);
  float t=(w<=0. && P-w>1.e-6) ? o.C*u*u/(P-w) : (P+w)/max(1.e-6,D);
  return spin*(o.E-t);
}
float blOffset(float r, float gap) {
  return .5*spin/gap*log(max(1.e-6,(r-1.-gap)/(r-1.+gap)));
}
// Approximate visible blackbody palette with a compressed spectral range.
vec3 thermal(float t) {
  vec3 c=mix(vec3(1.,.065,.009),vec3(1.,.218,.036),smoothstep(.0,.58,t));
  c=mix(c,vec3(1.,.604,.251),smoothstep(.52,.94,t));
  c=mix(c,vec3(1.,.94,.86),smoothstep(.90,1.13,t));
  return mix(c,vec3(.17,.48,1.),smoothstep(1.1,1.50,t));
}
float turbulence(float angle, float l, float omega, float age, float footprint){
  float p=angle-age*omega;
  // Advected, radially compressed turbulence, periodic in longitude.
  vec2 q=vec2(cos(p+2.4*l),sin(p+2.4*l));
  float warp=noiseAt(q*2.7+l*6.3)-.5;
  float eddy=noiseAt(q*12.+l*44.);
  float flow=l*98.+warp*3.8+.89*eddy+.25*noiseAt(q*41.+l*103.);
  float f=noiseAt(vec2(flow*.24,0.)+q*2.8);
  float b=noiseAt(vec2(flow*.8,93.)+q*5.);
  float c=noiseAt(vec2(flow*2.5,25.)+q*11.);
  float d=noiseAt(vec2(flow*6.1,27.)+q*31.);
  float e=noiseAt(vec2(flow*16.,263.)+q*28.);
  float swirls=1.28*(f-.5)+1.15*(b-.5)+.92*(c-.5)/(1.+footprint*115.);
  swirls+=.74*(d-.5)/(1.+footprint*350.)+.36*(e-.5)/(1.+footprint*1100.);
  swirls+=.52*(eddy-.5)+.43*(noiseAt(q*73.+l*211.)-.5)/(1.+footprint*150.);
  return swirls;
}
vec4 emission(Orbit o, float r, float angle){
  float U=1./r;
  float root=sqrt(U);
  float gK=sqrt(max(.000001,1.-3.*U+2.*spin*U*root));
  float invG=(o.E+(spin*o.E-o.L)*U*root)/gK;
  float g=1./max(.03,invG);
  float gFace=gK/(1.+spin*U*root);
  float gLook=cinema ? gFace : g;
  float edge=max(0.,1.-sqrt(rIn*U));
  float heat=pow(max(.0,edge*U*U*U),.25);
  float omega=1./(r*sqrt(r)+spin);
  float l=log(r);
  // Cross-fade Keplerian eddies before differential rotation winds them
  // into subpixel rings. Limit the highest frequencies while in motion.
  float footprint=phase>.15 ? 2.*fov*(radius+r)/(r*size.y) : 0.;
  float age=mod(clockTime+22.,44.)-22.;
  float other=age-22.*sign(age);
  float w=smoothstep(0.,22.,abs(age));
  float swirls=turbulence(angle,l,omega,age,footprint);
  if(w>.0){
    swirls=mix(swirls,turbulence(angle,l,omega,other,footprint),w)
            *inversesqrt(1.-1.7*w*(1.-w));
  }
  float filaments=exp2(swirls*2.32);
  float T=heat*(5.65+1.10*smoothstep(4.,6.,rIn))*pow(gLook,1.35)*exp2(.23*swirls);
  float flux=pow(heat*5.5,3.4)*pow(gLook,3.55)*filaments;
  float taper=(1.-smoothstep(12.,29.,r))*smoothstep(.0,.028,edge);
  float cosRay=clamp(sqrt(max(o.Q,0.))*U*gLook,.015,1.);
  float alpha=(1.-exp(-.55/(.18+cosRay)))*taper;
  vec3 light=thermal(T)*flux*1.38/(1.+.09*flux);
  return vec4(light*alpha,alpha);
}

void main(){
  vec2 screen=(uv-.5+jitter/size)*2.;
  screen.y-=aim.x;
  screen.x*=size.x/size.y;
  screen=rotate(-tilt)*screen;
  vec3 ray=normalize(vec3(-1.,-screen.y*fov,screen.x*fov));
  ray.xy=rotate(aim.y)*ray.xy;
  ray.xz=rotate(-yaw)*ray.xz;
  vec4 y,v;
  Orbit o=launch(ray,y,v);
  float gap=sqrt(1.-spin*spin), rh=1.+gap, boundary=1./rh;
  float longitude=azimuth;
  if(observer!=2) longitude+=blOffset(radius,gap);
  float transmission=1., escape=0., winding=0.;
  vec3 light=vec3(0.);
  float rate=sqrt(max(.0,o.K+o.aE2));
  for(int i=0;i<208;i++){
    if(y.w>=boundary && v.w>=0.) break;
    float h=stepSize(o,y.w,phase);
    vec4 x=y,z=v,mid,vm;
    advance(o,y,v,h,mid,vm);
    float tEnd=1.;
    if(y.w<=0.){
      tEnd=crossing(x.w,z.w,y.w,v.w,h);
      y=interpolateRay(x,z,y,v,h,tEnd);
      escape=1.;
    }
    float j0=drift(o,x.w,z.w), j1=drift(o,mid.w,vm.w), j2=drift(o,y.w,v.w);
    if(diskOn && (x.z>0.)!=(y.z>0.)){
      float t=crossing(x.z,z.z,y.z,v.z,h*tEnd);
      vec4 hit=interpolateRay(x,z,y,v,h*tEnd,t);
      if(hit.w>1./30. && hit.w<1./rIn){
        float r=1./hit.w;
        float f=t*tEnd;
        float da=h*f*(j0+f*(2.*j1-1.5*j0-.5*j2+f*(.6666667*(j0+j2-2.*j1))));
        float phi=atan(hit.y,hit.x)+longitude+da-blOffset(r,gap);
        vec4 src=emission(o,r,phi);
        light+=transmission*src.rgb;
        transmission*=1.-src.a;
      }
    }
    winding+=h*rate*tEnd;
    longitude+=h*tEnd*(j0+4.*j1+j2)/6.;
    if(escape>0. || transmission<.025 || y.w>1.1) break;
  }
  vec3 dir=normalize(y.xyz);
  dir.xy=rotate(longitude)*dir.xy;
  vec3 bg=universe(dir,max(.1,o.E),screen*fov);
  light+=escape*transmission*transmission*bg;
  if(diskOn){
    // Optically thin hot plasma: emission builds up on near-trapped rays.
    float ring=pow(smoothstep(4.1,10.,winding),2.5);
    light+=pow(transmission,.51)*ring*vec3(3.6,2.32,1.55);
  }
  frag=vec4(clamp(light,0.,40.),1.);
}
`;

const combine=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D fresh, previous;
uniform float weight;
void main() {
  vec3 x=textureLod(fresh,uv,0.).rgb;
  vec3 y=textureLod(previous,uv,0.).rgb;
  frag=vec4(mix(y,x,weight),1.);
}`;
const display=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D scene;
uniform vec2 texel;
vec3 glow(float level) {
  vec2 s=texel*(.68*exp2(level));
  vec3 b=textureLod(scene,uv,level).rgb*4.;
  b+=textureLod(scene,uv+vec2(s.x,s.y),level).rgb;
  b+=textureLod(scene,uv-vec2(s.x,s.y),level).rgb;
  b+=textureLod(scene,uv+vec2(-s.x,s.y),level).rgb;
  b+=textureLod(scene,uv+vec2(s.x,-s.y),level).rgb;
  return b*.125;
}
void main(){
  vec3 c=textureLod(scene,uv,0.).rgb;
  vec3 bloom=glow(2.)*.13+glow(4.)*.09+glow(5.5)*.057+glow(7.)*.022;
  vec2 xy=uv*2.-1.;
  float vignette=1.-.23*dot(xy,xy);
  c=(c+bloom)*vignette;
  c=pow(1.-exp(-1.28*pow(c,vec3(.98))),vec3(.48));
  float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  frag=vec4(c+(dither-.5)/255.,1.);
}`;
