// GLSL ES 3.00. Distances in the world are metres. Optical integrals use km.
const common = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
precision highp sampler2D;
uniform sampler2D noiseMap, relief, stones, optical, closeHeights;
uniform float patchWeight;
uniform vec2 fineOrigin;
uniform sampler3D volume;
uniform mat3 frame, camera;
uniform vec3 sun, origin;
uniform vec2 size;
uniform float eye, clearance, tanHalf, clock, shift;
uniform int mode;
const float R=6000000., PI=3.14159265359, farZ=26.;
float sat(float x){return clamp(x,0.,1.);}
float sq(float a){return a*a;}
float max2(vec2 p){return max(abs(p.x),abs(p.y));}
vec3 ray(vec2 uv){
    return normalize(camera*vec3((uv*2.-1.-vec2(0.,shift))*vec2(size.x/size.y,1.)*tanHalf,1.));
}
float val(vec2 p){
    vec2 i=floor(p), f=fract(p);
    return textureLod(noiseMap,(i+.5+f*f*(3.-2.*f))/256.,0.).x;
}
vec2 rand2(vec2 p){return textureLod(noiseMap,(p+.5)/256.,0.).xy;}
const mat2 rot=mat2(.8,.6,-.6,.8);
float fractal(vec2 p){
    return .51*val(p)+.27*val(rot*p*2.1)+.14*val(p*4.37)+.08*val(rot*p*9.05);
}
float phase(float c,float g){return .07957747*(1.-g*g)/pow(max(.001,1.+g*g-2.*g*c),1.5);}
`;
const quad=common+`
out vec2 uv;
void main(){
    uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(uv*2.-1.,0,1);
}`;
const bake=common+`
in vec2 uv;
out vec4 color;
uniform int kind;
float periodic(vec2 p,float f){
    vec2 i=floor(p), b=smoothstep(vec2(0),vec2(1),fract(p));
    return mix(mix(rand2(mod(i,f)).x,rand2(mod(i+vec2(1,0),f)).x,b.x),
               mix(rand2(mod(i+vec2(0,1),f)).x,rand2(mod(i+1.,f)).x,b.x),b.y);
}
float macro(vec2 p,float freq){
    float f=freq,w=.52,r=0.;
    for(int i=0;i<8;i++){
        r+=w*periodic(p*f,f);
        f*=2.; w*=.49;
    }
    return r;
}
void main(){
    if(kind==0){
        vec2 p=uv;
        float a=macro(p+0.124,5.), b=macro(p+.472,6.);
        vec2 q=p+.105*vec2(a,b);
        float h=0., w=.56, f=7., prev=1.;
        for(int i=0;i<8;i++){
            float ridge=1.-abs(periodic(q*f,f)*2.-1.);
            float signal=ridge*ridge*prev;
            h+=signal*w;
            prev=clamp(signal*2.1,.24,1.);
            w*=.535; f*=2.;
        }
        color=vec4(h,a,b,macro(p,14.));
    }else{
        // A periodic field of fractured ellipsoids, plus a sparse mask per stone.
        vec2 p=uv*14., id=floor(p);
        float h=0., k=0., shade=0., occ=0.;
        vec2 warp=vec2(macro(uv,38.),macro(uv+.5,34.))-.5;
        p+=warp*.24;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
            vec2 cell=id+vec2(i,j), hash=rand2(mod(cell,14.));
            vec2 r=rand2(mod(cell,14.)+53.);
            vec2 v=p-(cell+.18+.64*hash);
            float radius=.075+.395*sq(r.y);
            v.x+=v.y*(r.x-.5)*1.1;
            v.y*=1.+hash.y*.9;
            float d=length(v)/radius;
            float ht=pow(sat(1.-d*d),.61)*radius*(1.2+.65*hash.x+warp.x*.5);
            if(ht>h){h=ht; k=r.x; shade=hash.y;}
            occ=max(occ,sat(1.25-d)*.8);
        }
        color=vec4(h,k,shade,occ);
    }
}`;
const terrain=`
float canyon(float x){
    return 415.*sin(x*.00056)+165.*sin(x*.00138)+48.*sin(x*.00337);
}
float mip(float sizeM,float range){return clamp(log2(range*(2048.*.013)/sizeM),0.,10.);}
vec4 tri(vec3 p,vec3 axis,float scale,float range){
    float level=mip(scale,range);
    vec3 w=sq(axis.z)>0.98 ? vec3(0,0,1) : pow(abs(axis),vec3(6));
    w/=w.x+w.y+w.z;
    vec4 s=textureLod(relief,p.xy/scale+.457,level)*w.z;
    if(w.z<1.) s+=textureLod(relief,p.yz/scale+.27,level)*w.x+textureLod(relief,p.zx/scale+.32,level)*w.y;
    return s;
}
vec4 rocks(vec2 p){
    vec4 a=textureLod(stones,p/54.+.22,0.);
    vec4 b=textureLod(stones,p/8.3+.73,0.);
    float big=smoothstep(.64,.74,a.y)*smoothstep(.35,.68,val(p/9.+36.));
    float small=smoothstep(.29,.4,b.y)*smoothstep(.33,.7,val(p/2.2));
    return vec4(a.x*big*3.25+b.x*small*.46,max(a.x*big,b.x*small),a.z*big+b.z*small,
                max(a.w*big,b.w*small));
}
float coast(vec2 p){
    return p.x+42.*sin(p.y*.009)+12.*sin(p.y*.031)+2.*sin(p.y*.083)
             +6.*(val(p*.079)-.5)+2.*(val(p*.28)-.5);
}
// x = solid altitude, y = near shore influence, z = canyon, w = signed shelf
vec4 land(vec3 p,vec3 axis,float scale){
    vec4 m=tri(p,axis,15600000.,scale);
    vec4 b=tri(p,axis,3450000.,scale);
    vec4 t=tri(p,axis,582000.,scale);
    vec4 r=tri(p,axis,79000.,scale);
    float level=m.y+.34*(b.z-.5)+.145*(t.y-.5)+.045*(r.z-.5)-.565;
    float loc=smoothstep(.7,.94,axis.z);
    float localDist=length(p.xy);
    float near=loc*(1.-smoothstep(48000.,265000.,localDist));
    float plate=p.x*.00000085+.09*sin(p.y*.000006)+.23*(b.y-.5)+.115*(t.y-.5);
    level=mix(level,plate,loc*(1.-smoothstep(320000.,1990000.,localDist)));
    float shelf=smoothstep(-.006,.054,level);
    float chain=smoothstep(.68,1.04,t.x*.69+b.x*.63);
    float h=mix(-750.,230.+640.*t.w+4100.*chain*r.x+620.*t.x,shelf);
    float bay=0.,cut=0.;
    if(near>0.){
        vec2 q=p.xy;
        float d=coast(q)+smoothstep(40.,780.,localDist)*(420.*(r.y-.5)+112.*(val(q*.004)-.5));
        float inland=smoothstep(40.,540.,d);
        vec4 hill=textureLod(relief,q/25400.+.25,mip(25400.,scale));
        vec4 crag=textureLod(relief,q/4600.+.4,mip(4600.,scale));
        float range=smoothstep(2000.,24500.,d+abs(q.y)*.46);
        float peaks=range*(180.+(3220.*r.x+810.*hill.x+116.*crag.x)*(.68+.4*t.y));
        float rim=(118.+396.*hill.x+89.*crag.x+peaks);
        float wall=abs(q.y-canyon(q.x))+crag.y*102.+hill.y*160.-140.;
        cut=1.-smoothstep(14700.,27700.,q.x);
        float valley=mix(1.,smoothstep(125.,475.+.011*q.x,wall),cut);
        rim*=mix(1.,.44,cut);
        float terrace=sin(rim*.074+q.x*.006)*3.+sin(rim*.021)*12.;
        terrace+=cut*(24.*sin(valley*10.+q.x*.002)+11.*sin(valley*36.))*sin(PI*valley);
        float beach=clamp(d*.096,-180.,6.)+min(1.,abs(d)*.034)*(val(q*.045)-.4)*1.8;
        float region=beach+inland*(max(0.,d)*.021+crag.x*13.+(rim+terrace)*valley);
        region+=(1.-smoothstep(550.,1650.,q.x))*smoothstep(95.,540.,abs(q.y))*(62.+205.*crag.x)*smoothstep(-340.,240.,d)*valley;
        bay=(1.-smoothstep(42.,150.,abs(d)))*(1.-smoothstep(80.,390.,abs(q.y)));
        if(bay>0. && scale<46.){
            float amp=1.-smoothstep(11.,46.,scale);
            region+=bay*amp*(rocks(q).x+.18*(val(q*.48)-.5)+.036*(val(q*2.6)-.5));
        }
        h=mix(h,region,near);
        level=mix(level,d/200000.,near);
        cut*=near*inland*valley*(1.-smoothstep(3800.,8100.,abs(q.y)));
    }
    return vec4(h,bay,cut,level);
}

// Bilinear reconstruction in a small tangent patch. This avoids adding
// centimetre offsets to planet-sized floats in the height function.
float nearSurface(float h,vec2 xy){
    float w=patchWeight*(1.-smoothstep(4.,8.,max2(xy)));
    if(w<=0.)return h;
    vec2 pt=xy+8.;
    ivec2 c=ivec2(floor(pt));
    vec2 f=fract(pt);
    float a=mix(texelFetch(closeHeights,c,0).r,texelFetch(closeHeights,c+ivec2(1,0),0).r,f.x);
    float b=mix(texelFetch(closeHeights,c+ivec2(0,1),0).r,texelFetch(closeHeights,c+ivec2(1),0).r,f.x);
    return mix(h,mix(a,b,f.y),w);
}
`;
const groundVertex=common+terrain+`
float heightShadow(vec3 pos,vec3 light,vec3 axis,float altitude,float mu,float dist){
    if(dist>145000. || mu>.87 || mu<0.)return 1.;
    float shade=1., t=max(10.,dist*.002);
    for(int i=0;i<9;i++){
        vec3 p=pos+light*t;
        float y=land(p,axis,t).x;
        shade=min(shade,smoothstep(-.08,.23,(altitude-y+4.)/t+mu));
        t*=2.28;
    }
    return mix(.18+.82*shade,1.,smoothstep(90000.,145000.,dist));
}

layout(location=0) in vec2 grid;
out vec3 local;
out vec4 info;
out float span;
out vec2 lattice;
out vec4 smoothN;
uniform float stepM, radius;
uniform vec2 offset, parity, parentOffset;
void main(){
    vec2 xy=(grid-offset)*stepM;
    float vertical=clearance*mix(1.1,.19,smoothstep(12000.,320000.,clearance));
    float farEdge=max(max2(xy),vertical);
    float weight=smoothstep(.69,.97,farEdge/radius);
    // Use the exact parent arithmetic at the boundary, including its rounded offset.
    vec2 parent=(floor((grid+parity)*.5)-parentOffset)*(2.*stepM);
    xy=weight>=1.?parent:mix(xy,parent,weight);
    // Inverse stereographic projection in the camera's tangent frame.
    float z=dot(xy,xy)/ (2.*R);
    vec3 rel=vec3(xy,-z)/(1.+z/(2.*R));
    vec3 n=frame[2]+frame*(rel/R);
    vec3 world=origin+frame*rel;
    info=land(world,n,max(max2(xy),vertical));
    info.x=nearSurface(info.x,xy);
    float height=max(0.,info.x);
    local=rel*(1.+height/R)+vec3(0.,0.,height-eye);
    span=stepM*(1.+weight);
    lattice=grid;
    vec3 v=local*camera;
    smoothN=vec4(n*frame,1.);
    float range=length(local);
    vec2 border=(v.z+span*5.)*tanHalf*vec2(size.x/size.y,1.)+span*5.;
    if(range<145000. && info.x>0. && all(lessThan(abs(v.xy),border))){
        vec3 light=frame*sun;
        float s=.65*span;
        float scaled=max(max2(xy),vertical);
        float ex=land(world+frame[0]*s,n,scaled).x;
        float ey=land(world+frame[1]*s,n,scaled).x;
        ex=nearSurface(ex,xy+vec2(s,0.));
        ey=nearSurface(ey,xy+vec2(0.,s));
        smoothN.xyz=normalize(vec3(height-ex,height-ey,s));
        if(info.y<.3) smoothN.w=heightShadow(world,light,n,height,dot(n,light),range);
    }
    float w=v.z;
    float depth=log2(1.+max(.001,w))/farZ;
    gl_Position=vec4(v.xy/tanHalf*vec2(size.y/size.x,1.)+vec2(0.,w*shift),(2.*depth-1.)*w,w);
}`;
const air=`
const float planet=6000., top=110.;
const vec3 betaR=vec3(.005802,.013558,.0331);
const vec3 betaO=vec3(.00065,.001881,.000085);
const vec3 betaM=vec3(.0041);
const vec3 SOL=vec3(17.,16.45,15.8);
vec3 density(float h){return vec3(exp(-h/8.),exp(-h/1.28),max(0.,1.-abs(h-25.)/15.));}
vec3 loss(vec3 d){return betaR*d.x+betaM*d.y+betaO*d.z;}
float horizon(float h){return -sqrt(h*(2.*planet+h))/(planet+h);}
vec3 sunlight(float h,float mu){
    h=clamp(h,0.,top);
    float start=horizon(h);
    float f=sqrt(sat((mu-start)/(1.-start)));
    vec3 T=textureLod(optical,vec2(f,sqrt(h/top)),0.).rgb;
    return T*T*smoothstep(-.005,.004,mu-start);
}
// Stable roots for spherical shells around the observer, even close to sea level.
vec2 shell(float m,float h){
    float b=m*(planet+eye*.001);
    float c=(eye*.001-h)*(2.*planet+eye*.001+h);
    float d=b*b-c;
    if(d<0.)return vec2(1e7,-1e7);
    float q=-b-(b>=0.?1.:-1.)*sqrt(d);
    float u=c/(abs(q)<1e-9?1e-9:q);
    return vec2(min(u,q),max(u,q));
}
float altitude(float mu,float d){
    float e=eye*.001;
    float x=d*(2.*mu*(planet+e)+d);
    return e+x/(sqrt(max(0.,sq(planet+e)+x))+planet+e);
}
vec3 scatter(vec3 dir,float limit,out vec3 tr){
    tr=vec3(1);
    vec2 seg=shell(dir.z,top);
    float a=max(seg.x,0.), b=min(seg.y,limit);
    if(a>=b)return vec3(0);
    float c=dot(sun,dir);
    vec3 pr=betaR*(.0596831*(1.+c*c));
    vec3 pm=betaM*(.89*phase(c,.786)+.075*phase(c,.933));
    vec3 sum=vec3(0);
    int N=limit<18.?5:(limit<100.?9:18);
    float last=a;
    float bias=1.-smoothstep(1.,80.,eye*.001);
    for(int j=1;j<=18;j++){
        if(j>N)break;
        float f=float(j)/float(N);
        float pos=mix(a,b,mix(f,f*f,bias)), ds=pos-last, t=last+.5*ds;
        last=pos;
        float h=max(0.,altitude(dir.z,t));
        float mu=(sun.z*(planet+eye*.001)+c*t)/(planet+h);
        vec3 d=density(h);
        vec3 light=sunlight(h,mu);
        vec3 att=exp(-loss(d)*ds*.5);
        vec3 multi=vec3(.012,.024,.05)*smoothstep(-.155,.25,mu)*exp(-h/26.);
        vec3 source=light*(pr*d.x+pm*d.y)+multi*(betaR*d.x+betaM*d.y)*.42;
        sum+=tr*att*source*ds;
        tr*=att*att;
    }
    return sum*SOL;
}
`;
const bakeAir=common+air+`
in vec2 uv;
out vec4 color;
void main(){
    float h=top*uv.y*uv.y;
    float mu=mix(horizon(h),1.,uv.x*uv.x);
    float r=planet+h;
    float len=sqrt(sq(r*mu)+sq(planet+top)-sq(r))-r*mu;
    vec3 d=vec3(0);
    for(int i=0;i<128;i++){
        float s=(float(i)+.5)*len/128.;
        d+=density(max(0.,sqrt(r*r+s*(2.*r*mu+s))-planet));
    }
    color=vec4(exp(-loss(d)*(.5*len/128.)),1.);
}`;
const weather=`
const float base=2.35, cap=6.4;
vec2 twist(vec2 p,vec2 center,float radius){
    vec2 q=(p-center)/radius;
    float r=length(q);
    float a=5.72*exp(-r*r*1.32);
    float c=cos(a),s=sin(a);
    return center+radius*mat2(c,s,-s,c)*q;
}
float skyMap(vec3 p){
    vec2 q=p.xy+vec2(.22,-.3)*(p.z-6000.);
    vec2 wind=q+(textureLod(relief,q/4700.,1.).yz-.5)*426.+(textureLod(relief,q/1440.,1.).yz-.5)*121.;
    vec2 s=twist(twist(wind,vec2(-2010.,1530.),1670.),vec2(2150.,-3160.),1190.);
    vec4 m=textureLod(relief,s/8950.+.166,0.);
    vec2 warped=s+430.*(m.yz-.5);
    vec4 detail=textureLod(relief,warped/2800.,0.);
    vec4 wisps=textureLod(relief,(warped+detail.zy*98.)/830.,0.);
    float w=.46*m.y+.28*m.z+.26*detail.y+.18*wisps.z+.11*(wisps.x-.44)-.057;
    w+=.095*(textureLod(relief,q/720.+.37,0.).z-.5);
    float vortex=length(q-vec2(-2010.,1530.));
    w+=.225*exp(-vortex*.00102)-.46*exp(-vortex*.014);
    float region=1.-smoothstep(80.,360.,length(q));
    vec4 localMap=textureLod(relief,q/270.+.372,0.);
    float localWeather=.53+.47*(localMap.y-.5)+.21*(localMap.z-.5);
    localWeather+=.348*exp(-length(q-vec2(25.,-8.))*.166);
    localWeather-=.16*exp(-length(q)*.052);
    return mix(w,localWeather,region);
}
float cloudBody(vec3 p,float h,float cover,float lod){
    float y=sat((h-base)/(cap-base));
    float shape=smoothstep(.0,.18,y)*(1.-smoothstep(.26,1.,y));
    vec3 q=p+vec3(y*.52,clock*.008,clock*.001);
    vec4 f=textureLod(volume,q*.029,min(1.6,lod));
    f.r=.72*f.r+.28*textureLod(volume,q*.072,lod).r;
    float distant=smoothstep(.55,2.,lod);
    float d=cover*1.22+(.5-f.r)*.71*(1.-distant)-.746;
    d-=.31*(1.-shape);
    if(d>-.12 && lod<2.){
        vec3 n=textureLod(volume,q*.24,lod).rgb;
        d+=(.196*(.48-n.r)+.091*(.5-n.g))*(1.-smoothstep(.55,2.,lod));
    }
    return sat(d*mix(3.9,2.98,distant))*smoothstep(.0,.095,y)*(1.-smoothstep(.66,1.,y));
}
float cloudShadow(vec3 pos,vec3 light,float h,float cosine){
    float len=(3.63-h)/max(.12,cosine);
    vec3 q=pos+light*len;
    float coverage=skyMap(q);
    float d=cloudBody(q,3.63,coverage,2.2*smoothstep(72000.,420000.,eye));
    return mix(1.,.34+.66*exp(-d*3.2),smoothstep(.0,.13,cosine)*(1.-smoothstep(3.,5.2,h)));
}
`;
const groundFrag=common+air+weather+terrain+`
in vec3 local;
in vec4 info;
in float span;
in vec2 lattice;
in vec4 smoothN;
out vec4 color;
vec3 tileNormal(vec2 p,float scale,float lod){
    vec2 u=p/scale;
    vec2 e=vec2(exp2(lod)/2048.,0.);
    vec3 a=textureLod(relief,u,lod).xyz;
    vec3 b=textureLod(relief,u+e.xy,lod).xyz;
    vec3 c=textureLod(relief,u+e.yx,lod).xyz;
    vec3 coeff=vec3(1.,.5,.35);
    return vec3(dot(b-a,coeff),dot(c-a,coeff),a.x);
}
float wave(vec2 p,float footprint){
    p.y*=.62;
    p.y+=clock*.38;
    float a=val(p*.38);
    float b=val(p*1.92+vec2(clock*.84,0.));
    return .09*a+.045*b+.026*val(p*6.+a*2.+b)*(.99-smoothstep(.05,.72,footprint))+.034*val(rot*p*.63+clock*.16);
}
vec3 ocean(vec3 world,vec3 v,vec3 n,vec3 l,float dist,float h,vec3 light,float mu){
    vec3 halfdir=normalize(v+l);
    float near=1.-smoothstep(500.,4600.,dist);
    vec2 p=world.xy;
    float fp=dist*tanHalf*2./size.y;
    vec3 N=n;
    float foam=0.;
    float swell=0.;
    if(near>0.){
        vec2 e=vec2(max(.039,fp),0);
        float a=wave(p,fp);
        vec2 slope=(vec2(wave(p+e,fp),wave(p+e.yx,fp))-a)/e.x;
        N=normalize(n-vec3(slope*near,0.));
        swell=sin(3.5*h-clock*1.38+1.8*val(p*.7));
        float mist=fractal(rot*p*1.43+vec2(clock*.37,clock*.15));
        float swash=.28*mist+.145*swell;
        foam=(1.-smoothstep(.18,.76,-h+swash))*(.24+.68*val(p*6.+clock*.27));
        foam+=.84*(1.-smoothstep(.02,.11,abs(h+.63-.24*swell-.46*mist)))*mist;
    }
    float nv=max(.001,dot(v,N));
    float F=.022+.978*pow(1.-nv,5.);
    float rough=mix(.143,.085,near);
    float D=sq(rough)/sq(1.-(1.-rough*rough)*sq(max(0.,dot(N,halfdir))));
    float vis=sat(mu*12.)*(.02+.98*pow(1.-max(0.,dot(v,halfdir)),5.));
    vec3 reflected=vec3(.105,.19,.35)*(.14+.84*sat(mu*2.));
    vec3 deep=vec3(.002,.014,.048);
    vec3 lagoon=vec3(.009,.247,.241);
    float shallows=exp(min(h,0.)*.028);
    vec3 sea=mix(deep,lagoon,shallows*(.45+.55*val(world.xy*.00008)));
    float sunFacing=max(0.,dot(reflect(-v,N),l));
    vec3 glow=light*(.12*pow(sunFacing,9.)+.021)*smoothstep(-.11,.12,mu);
    vec3 baseColor=mix(sea*(.26+1.24*light*sat(mu)),reflected+glow,F);
    baseColor+=light*vis*D*mix(2.68,.41,near)/max(.13,nv);
    baseColor+=glow*.23;
    return mix(baseColor,vec3(.24,.285,.29)+light*.78,sat(foam));
}
void main(){
    float dist=length(local);
    gl_FragDepth=log2(1.+max(.001,dot(local,camera[2])))/farZ;
    vec3 v=-local/dist;
    vec3 world=origin+frame*(local+vec3(0,0,eye));
    vec3 n=normalize(world);
    vec3 nv=n*frame;
    vec3 light=frame*sun;
    float mu=dot(n,light);
    float h=info.x;
    if(dist>120000.){
        vec4 continent=land(n*R,n,dist*.107);
        h=mix(h,continent.x,smoothstep(120000.,560000.,dist));
    }
    vec3 N=normalize(cross(dFdx(local),dFdy(local)));
    if(dot(N,nv)<0.)N=-N;
    if(h>0.)N=normalize(mix(N,smoothN.xyz,.74*(1.-smoothstep(80000.,142000.,dist))*(1.-.66*info.y)));
    float fp=max(.0001,2.*dist*tanHalf/size.y);
    float pixels=max(length(dFdx(world.xy)),length(dFdy(world.xy)));
    if(mode==1){
        vec2 cell=lattice;
        vec2 grid=abs(fract(cell-.5)-.5)/max(fwidth(cell),vec2(.0001));
        float lines=smoothstep(.0,1.,min(grid.x,grid.y));
        vec3 ramp=.56+.43*cos(.71*log2(span)+vec3(0,2,4));
        color=vec4(ramp*(.24+.76*lines)*(.48+.52*abs(dot(N,normalize(vec3(.6,.4,.5))))),1);
        return;
    }
    vec3 T=sunlight(max(h,0.)*.001,mu);
    float shadow=cloudShadow(world*.001,light,h*.001,mu);
    vec3 beam=T*shadow;
    vec3 result;
    if(h<0.){
        result=ocean(world,v,nv,sun,dist,h,beam,mu);
    }else{
        vec2 p=world.xy;
        vec4 mask=textureLod(relief,p/365000.+.32,max(0.,log2(fp*.0056)));
        vec4 climate=tri(n*R,n,8200000.,dist*.155);
        vec4 ridge=textureLod(relief,p/18400.+.457,max(0.,log2(fp*.11)));
        vec4 grit=textureLod(relief,p/1850.,max(0.,log2(fp*1.1)));
        float detail=.7*ridge.x+.46*grit.y-.5;
        float slope=1.-sat(dot(nv,N));
        float humid=sat(1.03-.68*abs(n.y+.06)+climate.z-.48);
        vec3 scrub=mix(vec3(.175,.143,.072),vec3(.045,.098,.039),smoothstep(.13,.81,humid+.76*(mask.w-.5)));
        vec3 soil=mix(scrub,vec3(.058,.078,.025),sat(.38+detail));
        float desert=smoothstep(.56,.74,climate.y+.27*(1.-humid)+.14*(mask.y-.5));
        soil=mix(soil,vec3(.37,.208,.081),desert);
        vec3 basalt=mix(vec3(.087,.08,.077),vec3(.37,.305,.233),grit.z);
        float snow=smoothstep(2200.,3130.,h+abs(n.y)*910.+800.*detail-970.*slope-1150.*smoothstep(24000.,350000.,dist));
        snow=max(snow,smoothstep(.855,.97,abs(n.y)+.067*detail));
        float rock=sat(slope*2.3+max(0.,h-1350.)*.00039+detail*.25);
        vec3 albedo=mix(soil,basalt,rock);
        vec3 red=mix(vec3(.235,.065,.031),vec3(.66,.312,.123),grit.w);
        float layer=h*.104+grit.z*1.34+p.x*.004;
        red*=.95+.102*sin(layer)+.077*sin(layer*3.3)+.081*sin(layer*8.);
        albedo=mix(albedo,red,info.z);
        albedo=mix(albedo,vec3(.84,.9,.98),snow);
        albedo*=max(.42,.94+detail*.44+mask.x*.16);
        if(dist<154000.){
            // Blend fixed world frequencies. Scaling UV by view distance would slide the detail.
            vec3 dn=tileNormal(p,2540.,clamp(log2(fp*2048./2540.),0.,10.));
            if(dist<1020.){
                vec2 detailUV=fineOrigin+(frame*(local+vec3(0,0,eye))).xy;
                vec3 fine=tileNormal(detailUV,69.,clamp(log2(fp*2048./69.),0.,10.));
                dn=mix(fine,dn,smoothstep(90.,1020.,dist));
            }
            N=normalize(N-vec3(dn.xy,0.)*(1.8+1.5*rock)*(1.-smoothstep(65000.,154000.,dist)));
        }
        float wet=0.;
        float contact=1.;
        float occ=1.;
        if(info.y>.001 && dist<14500.){
            vec4 peb=rocks(p);
            float contactWeight=(1.-smoothstep(15.,60.,dist))*info.y;
            if(contactWeight>0.){
                float s=.021;
                for(int i=0;i<6;i++){
                    vec2 probe=p+sun.xy*s;
                    vec2 point=textureLod(stones,probe/8.3+.73,0.).xy;
                    float block=point.x*smoothstep(.29,.4,point.y)*.27-peb.x;
                    if(i>=3)block=rocks(probe).x-peb.x;
                    contact=min(contact,smoothstep(-.1,.09,(sun.z+.054)*1.2-(block-.01)/s));
                    s*=1.99;
                }
                contact=mix(1.,contact,contactWeight);
            }
            vec4 chips=textureLod(stones,p/.72+.19,max(0.,log2(pixels*2844.)));
            float f=fractal(p*.98);
            float grain=val(p*490.)-.5;
            float wavePhase=p.x*26.+7.*f+2.*val(p*2.)+p.y*3.;
            float grooves=sin(wavePhase);
            float ripple=pow(.5+.5*grooves,3.)*smoothstep(.22,.72,f)*(1.-smoothstep(.02,.13,fp));
            float micro=1.-smoothstep(.001,.008,fp);
            float sandy=.87+.32*(f-.46)+.63*grain*micro+.19*(val(p*90.)-.5)*(1.-smoothstep(.005,.036,fp));
            float big=smoothstep(.003,.035,peb.y)*(1.-smoothstep(.012,.096,fp));
            float small=smoothstep(.034,.135,chips.x)*smoothstep(.18,.48,chips.y)*(1.-smoothstep(.003,.025,fp));
            float solid=max(big,small);
            float beach=info.y*(1.-smoothstep(8000.,14500.,dist));
            wet=(1.-smoothstep(.02,.66,h))*beach*(1.-solid);
            vec3 sand=mix(vec3(.64,.442,.277),vec3(.25,.128,.063),wet);
            vec3 stone=mix(vec3(.137,.119,.109),vec3(.46,.357,.252),sat(peb.z+chips.z*.36));
            albedo=mix(albedo,mix(sand*(1.-.15*ripple),stone,solid)*sandy,beach);
            occ*=1.-beach*(.3*peb.w*(1.-big)*(1.-smoothstep(.022,.1,fp))+.23*chips.w*(1.-small)*(1.-smoothstep(.005,.023,fp)));
            vec2 delta=vec2(.001,0.);
            vec2 chipNorm=(vec2(textureLod(stones,(p+delta)/.72+.19,0.).x,textureLod(stones,(p+delta.yx)/.72+.19,0.).x)-textureLod(stones,p/.72+.19,0.).x);
            vec2 bump=vec2(grain,val(p*483.)-.5)*.36*micro+vec2(.088*smoothstep(.21,.7,f)*cos(wavePhase),.02)*(1.-solid);
            N=normalize(N+vec3(bump-chipNorm*15.*small,0.)*beach*(1.-smoothstep(.021,.12,fp)));
        }
        float ao=occ*sat(.96-.42*slope+.16*detail);
        float cloud=shadow;
        float visibility=smoothN.w*contact;
        float direct=sat(dot(N,sun));
        vec3 ambient=mix(vec3(.128,.115,.155),vec3(.28,.37,.51),smoothstep(-.07,.67,mu))*ao;
        ambient+=vec3(.129,.076,.039)*sat(1.-mu*5.)*ao;
        result=albedo*(ambient*(.77+.23*cloud)+1.75*beam*visibility*direct)*occ;
        result+=wet*(vec3(.043,.072,.113)+beam*pow(sat(dot(reflect(-v,N),sun)),56.)*2.5);
    }
    result*=smoothstep(-.16,.02,mu)*.998+.002;
    color=vec4(result,1.);
}`;
const screen=`
in vec2 uv;
uniform highp sampler2D depths;
out vec4 color;
float distanceKM(vec2 st,vec3 d){
    float z=texture(depths,st).x;
    return (exp2(z*farZ)-1.)*.001/max(.01,dot(camera[2],d));
}
float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    q+=dot(q,q.yzx+19.19);
    return fract((q.x+q.y)*q.z);
}
`;
const clouds=common+air+weather+screen+`
void main(){
    vec3 d=ray(uv);
    float limit=distanceKM(uv,d);
    vec2 high=shell(d.z,cap),low=shell(d.z,base);
    float a=max(high.x,0.),b=min(high.y,limit);
    // A half-resolution ray does not hit the same terrain as its nearest depth texel.
    // When viewing the entire shell, terminate at the bottom of the cloud deck.
    if(eye>40000.)b=mix(b,high.y,smoothstep(40000.,110000.,eye));
    if(eye<base*1000.)a=low.y;
    else if(low.x>0.) b=min(b,low.x);
    if(b<=a || b<0. || a>20000.){color=vec4(0);return;}
    vec3 sunWorld=frame*sun;
    vec3 start=origin*.001+frame[2]*eye*.001;
    vec3 dir=frame*d;
    float mu=dot(sun,d);
    float ph=.78*phase(mu,.65)+.18*phase(mu,-.31)+.04*phase(mu,.92);
    float distWeight=smoothstep(72.,420.,a);
    float lod=distWeight*2.2;
    int steps=int(mix(38.,8.,distWeight));
    float stride=(b-a)/float(steps);
    float noise=mix(hash(gl_FragCoord.xy),.5,mix(.52,1.,distWeight));
    float rem=1.;
    float middle=a;
    vec3 sum=vec3(0);
    float cover=0.;
    for(int i=0;i<38;i++){
        if(i>=steps || rem<.014)break;
        float f=(float(i)+.21+.58*noise)/float(steps);
        float t=a+f*(b-a);
        float dt=stride;
        float curve=.68*smoothstep(13.,52.,b-a)*(1.-distWeight);
        f=f*(1.-curve+curve*f);
        t=a+f*(b-a);
        dt=stride*(1.-curve+2.*curve*(float(i)+.5)/float(steps));
        vec3 p=start+dir*t;
        float h=altitude(d.z,t);
        if(i%3==0 || (stride>.76 && distWeight<1.))cover=skyMap(p);
        float den=cloudBody(p,h,cover,lod);
        if(den<.003)continue;
        float y=sat((h-base)/(cap-base));
        float smu=dot(p,sunWorld)/(planet+h);
        float obsc=0.;
        if(distWeight<1.){
            obsc=.26*cloudBody(p+sunWorld*.18,h+.18*smu,cover,.6)
                 +.62*cloudBody(p+sunWorld*.55,h+.55*smu,cover,1.2)
                 +1.25*cloudBody(p+sunWorld*1.32,h+1.32*smu,cover,1.6)
                 +2.*cloudBody(p+sunWorld*2.82,h+2.82*smu,cover,1.9);
        }
        obsc=mix(obsc,(1.-y)*den*1.9,distWeight);
        vec3 solar=sunlight(h,smu);
        float powder=.75+.35*(1.-exp(-den*4.));
        float light=(1.94*exp(-obsc*4.25)+.22*exp(-obsc*.64))*powder;
        vec3 white=solar*(light*(.37+5.9*ph)+.056)*(1.+.88*distWeight);
        vec3 sky=mix(vec3(.042,.061,.10),vec3(.19,.34,.59),y);
        sky*=smoothstep(-.105,.26,smu)*(.7+.3*exp(-obsc));
        float alpha=1.-exp(-den*min(2.5,dt)*mix(3.1,1.72,distWeight));
        float weight=rem*alpha;
        sum+=weight*(sky+white);
        middle+=weight*(t-a);
        rem*=1.-alpha;
    }
    if(rem>=1.){color=vec4(0);return;}
    if(mode!=4){
        vec3 tr;
        vec3 fog=scatter(d,middle,tr);
        sum=sum*tr+fog*(1.-rem);
    }
    color=vec4(sum,1.-rem);
}`;
const composite=common+air+screen+`
uniform sampler2D ground, veil;
uniform vec2 cloudSize;
vec4 coverAt(vec2 st){return texture(veil,clamp(st*cloudSize,vec2(.5),cloudSize-.5)/size);}
vec3 stars(vec3 rayDir){
    vec2 p=vec2(atan(rayDir.y,rayDir.x),asin(rayDir.z));
    vec3 c=vec3(.00055,.001,.0027);
    float galaxy=exp(-abs(rayDir.x+rayDir.y*.65-.14)*6.);
    c+=vec3(.008,.009,.016)*sq(fractal(p*6.))*galaxy;
    for(int j=0;j<2;j++){
        vec2 x=p*(j==0?218.:91.);
        vec2 i=floor(x);
        vec2 r=rand2(i);
        float star=pow(r.x,32.)*(.39+galaxy);
        float rad=length(fract(x)-.18-rand2(i+47.)*.64);
        float s=j==0?.112:.058;
        c+=mix(vec3(.55,.74,1),vec3(1,.88,.64),r.y)*star*exp(-sq(rad/s)*1.7);
    }
    return c;
}
vec3 film(vec3 x){
    vec3 a=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
    return pow(clamp(a,0.,1.),vec3(.454545));
}
void main(){
    vec3 d=ray(uv);
    float z=texture(depths,uv).r;
    float dist=distanceKM(uv,d);
    vec3 surf=texture(ground,uv).rgb;
    if(mode==1){color=vec4(surf,1);return;}
    if(mode==2){color=vec4(vec3(1.-z),1);return;}
    vec2 stepUV=1./size;
    float kernel=(1.-smoothstep(11000.,81000.,eye))*1.42;
    vec4 cloud=coverAt(uv);
    if(kernel>0.){
        vec2 off=stepUV*kernel;
        cloud=.26*cloud+.185*(coverAt(uv+off)+coverAt(uv-off)
            +coverAt(uv+vec2(off.x,-off.y))+coverAt(uv+vec2(-off.x,off.y)));
    }
    if(mode==4){color=vec4(film(cloud.rgb*.68),1);return;}
    bool sky=z>=1.;
    if(mode==3){
        vec2 planetHit=shell(d.z,0.);
        sky=planetHit.x<0. || planetHit.y<0.;
        dist=sky?1e6:planetHit.x;
        surf=vec3(0);cloud=vec4(0);
    }
    vec3 tr;
    vec3 haze=scatter(d,dist,tr);
    if(sky){
        float angle=length(d-sun);
        float width=1.9*tanHalf/size.y;
        float disk=1.-smoothstep(.009-width,.009+width,angle);
        float glow=.018/(.00028+angle*angle)+.23*exp(-angle*4.3);
        vec3 space=stars(frame*d)*exp(-65.*haze.b);
        surf=space+vec3(1,.89,.68)*(disk*125.+glow*.085);
    }
    vec3 light=haze+tr*surf;
    light=light*(1.-cloud.a)+cloud.rgb;
    float dusk=1.-smoothstep(.02,.32,sun.z);
    float exposure=mix(.72,1.07,dusk)*(1.-.41*smoothstep(90000.,1400000.,eye));
    vec3 c=film(light*exposure);
    c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.115);
    c*=1.035-.19*dot(uv-.5,uv-.5);
    c+=(hash(gl_FragCoord.xy)-.5)*.009;
    color=vec4(c,1);
}`;
