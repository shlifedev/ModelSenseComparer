'use strict';
const furnaceSource=common+`
out vec4 color;
uniform int test;
void main(){
  float z=gl_FragCoord.y/256.;
  vec3 wi=basis(vec3(0,1,0),z,TAU*gl_FragCoord.x/512.);
  vec3 n=vec3(0,1,0);
  nm=550.;
  float c=cos(angle);
  vec3 d=vec3(sqrt(1.-c*c),-c,0);
  float e=exponent(rough);
  float refl=folded(reflect(d,n),n,wi,e);
  float trans=folded(refract(d,n,1./ior(4)),-n,-wi,e);
  float f=fresnel(c,1./ior(4));
  float soap=film(c,1.335,1.,485.);
  float oil=film(c,1.51,1.27,485.);
  float gold=tint(5)+(1.-tint(5))*pow(1.-c,5.);
  float silver=tint(16)+(1.-tint(16))*pow(1.-c,5.);
  float brass=tint(8)+(1.-tint(8))*pow(1.-c,5.);
  float fd=fresnel(c,1./ior(7));
  float diamond=folded(refract(d,n,1./ior(7)),-n,-wi,e);
  if(test==0)color=TAU*vec4(z/PI,refl,f*refl+(1.-f)*trans,gold*refl);
  if(test==1)color=TAU*vec4(soap*refl+(1.-soap)*folded(d,-n,-wi,e),oil*refl,silver*refl,brass*refl);
  if(test==2)color=TAU*vec4(fd*refl+(1.-fd)*diamond,0.,0.,0.);
}`;
function furnace(r,report) {
  const gl=r.gl,p=r.program(furnaceSource),w=512,h=256;
  r.resize(w,h);
  // Use a single FP32 color attachment for cubature, no tone mapping.
  const t=r.target(w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb);
  const buf=new Float32Array(w*h*4);
  for(const [rough,angle] of [[.33,24],[.67,57],[.97,81]]){
    const c=Math.cos(angle*rad),a=(550-454)/(615-454);
    const gold=.29+.655*a*a*(3-2*a);
    const schlick=f0=>f0+(1-f0)*(1-c)**5;
    const t=(550-455)/(630-455);
    const expected=[1,1,1,schlick(gold),1,filmReference(c,1.51,1.27,485),
      schlick(.93),schlick(.43+.525*t*t*(3-2*t)),1];
    const names=['확산','백색 금속','유리','금','비누막','기름막','은','황동','다이아몬드'];
    for(let test=0;test<3;test++){
      r.use(p,{rough,angle:angle*rad,test,dispersion:1});
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,buf);
      const sum=[0,0,0,0];
      for(let i=0;i<buf.length;i++)sum[i%4]+=buf[i];
      for(let j=0;j<Math.min(4,names.length-test*4);j++){
        const k=4*test+j;
        report('화이트 퍼니스 · '+names[k]+' / '+rough+' · '+angle+'°',sum[j]/w/h,expected[k],.01);
      }
    }
  }
  gl.deleteProgram(p.p);gl.deleteFramebuffer(t.fb);gl.deleteTexture(t.tex);
}
function filmReference(c,n,s,t){
  const a=Math.acos(c),b=Math.asin(Math.sin(a)/n),d=Math.asin(Math.sin(a)/s);
  const phi=4*PI*n*t*Math.cos(b)/550;
  function R(r,q) {
    const mag2=(r+q*Math.cos(phi))**2+(q*Math.sin(phi))**2;
    return mag2/((1+r*q*Math.cos(phi))**2+(r*q*Math.sin(phi))**2);
  }
  return .5*(R(Math.sin(b-a)/Math.sin(b+a),Math.sin(d-b)/Math.sin(d+b))
    +R(Math.tan(a-b)/Math.tan(a+b),Math.tan(b-d)/Math.tan(b+d)));
}
function prismTest(report) {
  for(const nm of [450,550,650]){
    const path=beamPath(nm);
    const expected=incidence-60+Math.asin(sf11(nm)*Math.sin(PI/3-Math.asin(Math.sin(incidence*rad)/sf11(nm))))/rad;
    const measured=Math.acos(dot(path.d,path.exit.d))/rad;
    report('프리즘 편향각 · '+nm+' nm',measured,expected,.05,'°');
  }
}
async function cornellTest(r,report,update) {
  const w=72,h=48,spp=512,results=[];
  const names=['MIS','광원 샘플링','재질 샘플링'];
  const opt=preset(1);
  r.resize(w,h);
  for(let method=0;method<3;method++){
    r.load(1);
    for(let i=0;i<spp;i++){
      r.step(opt,method);
      if(i%128===127){
        update('코넬 박스 · '+names[method]+' '+(i+1)+' / '+spp+' spp');
        await new Promise(resolve=>setTimeout(resolve,1));
      }
    }
    const data=r.read();
    let y=0;
    for(let i=1;i<data.length;i+=4)y+=data[i];
    results.push(y/w/h);
    r.present(opt);
    const figure=document.createElement('figure'),img=document.createElement('img'),caption=document.createElement('figcaption');
    img.src=r.gl.canvas.toDataURL();
    caption.textContent=names[method]+' · '+results[method].toFixed(5);
    figure.append(img,caption);document.querySelector('#comparisons').append(figure);
  }
  for(const [a,b] of [[1,0],[2,0],[1,2]])report('코넬 평균 Y · '+names[a]+' / '+names[b],results[a],results[b],.01);
}

// A worker tests every triangle, without reading any acceleration data.
// Compare nearest distances rather than facet IDs at shared edges.
function exhaustive(){
  onmessage=({data:{tris,rays,fast}})=>{
    let matched=0,hits=0,maxError=0;
    for(let k=0;k<fast.length;k++){
      const index=k*8,ox=rays[index],oy=rays[index+1],oz=rays[index+2],dx=rays[index+4],dy=rays[index+5],dz=rays[index+6];
      let best=1e4;
      for(let i=0;i<tris.length;i+=12) {
        const ex=tris[i+4],ey=tris[i+5],ez=tris[i+6],fx=tris[i+8],fy=tris[i+9],fz=tris[i+10];
        const qx=dy*fz-dz*fy,qy=dz*fx-dx*fz,qz=dx*fy-dy*fx;
        const det=ex*qx+ey*qy+ez*qz;
        if(Math.abs(det)<1e-10)continue;
        const sx=ox-tris[i],sy=oy-tris[i+1],sz=oz-tris[i+2];
        const u=(sx*qx+sy*qy+sz*qz)/det;
        if(u<0||u>1)continue;
        const rx=sy*ez-sz*ey,ry=sz*ex-sx*ez,rz=sx*ey-sy*ex;
        const v=(dx*rx+dy*ry+dz*rz)/det;
        if(v<0||u+v>1)continue;
        const t=(fx*rx+fy*ry+fz*rz)/det;
        if(t>.00015&&t<best)best=t;
      }
      if(best<1e4)hits++;
      const diff=Math.abs(best-fast[k]);
      if(diff<1e-4)matched++;
      maxError=Math.max(maxError,diff);
      if(k%200===199)postMessage({progress:200});
    }
    postMessage({matched,hits,maxError});
  };
}
async function bvhTest(r,report,update) {
  const gl=r.gl,w=100,h=100,N=w*h;
  const rays=new Float32Array(8*N);
  let state=56789;
  function uniform(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  for(let i=0;i<N;i++){
    const phi=2*PI*uniform(),z=2*uniform()-1,radius=Math.sqrt(1-z*z);
    const p=add([0,1.8,0],mul([radius*Math.cos(phi),radius*Math.sin(phi),z],4.8));
    const d=unit(sub([4.2*uniform()-2.1,4.2*uniform()-.3,2.4*uniform()-1.2],p));
    rays.set(p,8*i);rays.set(d,8*i+4);
  }
  const program=r.program(common+geometry+`
  uniform sampler2D rays;
  out vec4 color;
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy);p.x*=2;
    vec3 o=texelFetch(rays,p,0).xyz,d=texelFetch(rays,p+ivec2(1,0),0).xyz;
    Hit h=Hit(1.e4,vec3(0),-1);
    mesh(h,o,d);
    color=vec4(h.t,h.n);
  }`);
  r.resize(w,h);r.load(5);
  const target=r.target(w,h);
  r.use(program,{scene:5,...r.meshes[5],rays:r.texture(w*2,h,rays)});
  gl.drawArrays(gl.TRIANGLES,0,3);
  const data=new Float32Array(N*4),fast=new Float32Array(N);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,data);
  for(let i=0;i<N;i++)fast[i]=data[i*4];
  gl.deleteProgram(program.p);
  const tris=buildBVH(knot()).primitives;
  const url=URL.createObjectURL(new Blob(['('+exhaustive.toString()+')()'],{type:'text/javascript'}));
  let count=0;
  const tasks=Array.from({length:4},(_,j)=>new Promise((resolve,reject)=>{
    const worker=new Worker(url),first=N*j/4,end=N*(j+1)/4;
    worker.onmessage=({data})=>{
      if(data.progress){
        count+=data.progress;update('전수 검사 · '+count.toLocaleString()+' / 10,000 rays');return;
      }
      worker.terminate();resolve(data);
    };
    worker.onerror=e=>{worker.terminate();reject(Error(e.message))};
    worker.postMessage({tris,rays:rays.slice(8*first,8*end),fast:fast.slice(first,end)});
  }));
  const results=await Promise.all(tasks);
  URL.revokeObjectURL(url);
  const sum=key=>results.reduce((n,s)=>n+s[key],0);
  report('BVH · 최근접 일치 광선 수',sum('matched'),N,0,'개');
  report('BVH · 최대 거리 오차',Math.max(...results.map(x=>x.maxError)),0,1e-4,'거리');
  document.querySelector('#hitCount').textContent='110,592개 삼각형 · '+sum('hits').toLocaleString()+'회 적중 · '+(N-sum('hits')).toLocaleString()+'회 빗나감';
}
async function verify(){
  const checks=[];
  window.__verify={done:false,checks};
  document.body.classList.add('verifying');
  const update=s=>document.querySelector('#status').textContent=s;
  function report(name,measured,expected,limit,unit='%') {
    const error=unit==='%'?Math.abs(measured/expected-1):Math.abs(measured-expected);
    const pass=Number.isFinite(error)&&error<=limit;
    checks.push({name,pass,measured,expected});
    const row=document.createElement('tr');
    row.className=pass?'pass':'fail';
    const format=n=>unit==='개'?n.toLocaleString():unit==='거리'?n.toExponential(3):n.toFixed(6)+(unit==='°'?'°':'');
    for(const val of [name,format(expected),format(measured),unit==='%'?(100*error).toFixed(4)+'%':format(error),pass?'PASS':'FAIL']){
      const td=document.createElement('td');td.textContent=val;row.append(td);
    }
    document.querySelector('tbody').append(row);
  }
  try{
    const r=new Renderer(document.createElement('canvas'));
    update('화이트 퍼니스 계산 중');
    furnace(r,report);
    prismTest(report);
    await cornellTest(r,report,update);
    update('BVH 구성 중');
    await bvhTest(r,report,update);
    update(checks.filter(c=>c.pass).length+' / '+checks.length+' 통과');
  } catch(error){
    console.error(error);update(error.message);
    checks.push({name:'실행 오류 · '+error.message,pass:false,measured:0,expected:1});
  } finally {window.__verify.done=true}
}
