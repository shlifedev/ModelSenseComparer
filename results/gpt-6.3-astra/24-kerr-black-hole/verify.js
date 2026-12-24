"use strict";
// Reference integrator. Same reciprocal radius, angular chart, RKN stages and
// step policy as the GLSL code in geodesic.js, with JS binary64 arithmetic.
function cpuMeasurements(){
  const phase=.105;
  function ray(a,b,angle,monitor=false){
    const L=b*Math.cos(angle);
    let y=[1,0,0,0],v=[0,-L,b*Math.sin(angle),1];
    const K=v[1]**2+v[2]**2,Q=K-L*L,C=K-2*a*L+a*a;
    const max=[0,0,0];
    function force(x){
      const f=-(K+2*a*a*x[2]*x[2]),u=x[3];
      return [f*x[0],f*x[1],(f+a*a)*x[2],u*(a*a-K+u*(3*C-2*a*a*Q*u))];
    }
    const boundary=1/(1+Math.sqrt(1-a*a));
    for(let i=0;i<208;i++){
      const u=y[3], h=phase/Math.sqrt(Math.max(.25,K+2*a*a+u*(C+Math.abs(a*a*Q)*u)));
      const x=y,z=v,k1=force(x);
      const k2=force(x.map((t,j)=>t+.5*h*z[j]+h*h*.125*k1[j]));
      const k3=force(x.map((t,j)=>t+h*z[j]+h*h*.5*k2[j]));
      y=x.map((t,j)=>t+h*z[j]+h*h/6*(k1[j]+2*k2[j]));
      v=z.map((t,j)=>t+h/6*(k1[j]+4*k2[j]+k3[j]));
      if(monitor){
        const r=y[3],ell=y[1]*v[0]-y[0]*v[1];
        const carter=v[0]**2+v[1]**2+v[2]**2-a*a*y[2]**2-ell*ell;
        const energy=Math.sqrt(v[3]**2-r*r*(a*a-K+r*(2*C-a*a*Q*r)));
        max[0]=Math.max(max[0],Math.abs(energy-1));
        max[1]=Math.max(max[1],Math.abs(ell/L-1));
        max[2]=Math.max(max[2],Math.abs(carter/Q-1));
      }
      if(y[3]>=boundary)break;
      if(y[3]<=0){
        function at(j,t){
          const s=t*t*(3-2*t);
          return (1-s)*x[j]+s*y[j]+h*t*(1-t)*((1-t)*z[j]-t*v[j]);
        }
        let t=u/(u-y[3]);
        t+=at(3,t)/(u-y[3]);
        return {escaped:true,bend:Math.atan2(at(1,t),-at(0,t)),max};
      }
    }
    return {escaped:false,max};
  }
  let lo=4,hi=7;
  for(let j=0;j<26;j++){
    const m=(lo+hi)*.5;
    if(ray(0,m,0).escaped)hi=m;
    else lo=m;
  }
  const critical=(lo+hi)*.5;
  lo=2;hi=5;
  for(let j=0;j<26;j++){
    const r=(lo+hi)*.5;
    if(critical*critical/r*(-1+3/r)>0)lo=r;
    else hi=r;
  }
  const max=[0,0,0];
  for(let i=0;i<1000;i++){
    const b=2+.4*Math.floor(i/40),az=(i%40+.5)*Math.PI/20;
    const sample=ray(.9,b,az,true);
    for(let j=0;j<3;j++)max[j]=Math.max(max[j],sample.max[j]);
  }
  return [critical,ray(0,1000,0).bend,.5*(lo+hi),
          Kerr.isco(0),Kerr.isco(0,-1),Kerr.isco(.9),Kerr.isco(.9,-1),...max];
}
const diagnosticsShader=`#version 300 es
precision highp float;
precision highp int;
out vec4 frag;
${Kerr.glsl}
// Each fragment integrates one initial condition. Only the reduction is on CPU.
vec3 measure(float a,float b,float angle,bool monitor){
  float L=b*cos(angle);
  vec4 y=vec4(1,0,0,0),v=vec4(0.,-L,b*sin(angle),1.);
  Orbit o=orbit(a,1.,L,y.xyz,v.xyz);
  float boundary=1./(1.+sqrt(1.-a*a));
  vec3 peak=vec3(0);
  for(int i=0;i<208;i++){
    float h=stepSize(o,y.w,.105);
    vec4 x=y,z=v,m,vm;
    advance(o,y,v,h,m,vm);
    float u=y.w;
    if(monitor){
      float ell=y.y*v.x-y.x*v.y;
      float carter=dot(v.xyz,v.xyz)-o.aE2*y.z*y.z-ell*ell;
      float energy=sqrt(v.w*v.w-u*u*(o.aE2-o.K+u*(2.*o.C-o.a2Q*u)));
      vec3 error=abs(vec3(energy,ell/L,carter/o.Q)-1.);
      if(any(isnan(error))||any(isinf(error)))return vec3(1.e10);
      peak=max(peak,error);
    }
    if(u>=boundary)break;
    if(u<=0.){
      if(monitor)break;
      float t=crossing(x.w,z.w,u,v.w,h);
      vec4 n=interpolateRay(x,z,y,v,h,t);
      return vec3(1.,atan(n.y,-n.x),0.);
    }
  }
  return peak;
}
void main(){
  int id=int(gl_FragCoord.x);
  if(id<1000){
    float b=2.+.4*float(id/40),angle=(float(id%40)+.5)*.15707963267949;
    frag=vec4(measure(.9,b,angle,true),1.);
  }else if(id==1000){
    float lo=4.,hi=7.;
    for(int i=0;i<26;i++){
      float b=.5*(lo+hi);
      if(measure(0.,b,0.,false).x>0.)hi=b;else lo=b;
    }
    float critical=.5*(lo+hi);
    vec4 x=vec4(1,0,0,0);
    Orbit o=orbit(0.,1.,critical,x.xyz,vec3(0.,-critical,0.));
    lo=2.;hi=5.;
    for(int i=0;i<26;i++){
      float r=.5*(lo+hi);
      x.w=1./r;
      if(force(o,x).w>0.)lo=r;else hi=r;
    }
    frag=vec4(critical,measure(0.,1000.,0.,false).y,.5*(lo+hi),1.);
  }else{
    frag=vec4(isco(0.,1.),isco(0.,-1.),isco(.9,1.),isco(.9,-1.));
  }
}`;

function gpuMeasurements(){
  const gl=canvas.getContext("webgl2",{antialias:false});
  if(!gl||!gl.getExtension("EXT_color_buffer_float"))throw Error("WebGL2의 RGBA32F 렌더 타깃을 지원하지 않아요.");
  const use=program(gl,diagnosticsShader);
  const tex=gl.createTexture(),fb=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,1002,1);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("RGBA32F 버퍼 초기화 실패");
  gl.viewport(0,0,1002,1);
  use({});
  gl.drawArrays(gl.TRIANGLES,0,3);
  const pixels=new Float32Array(1002*4);
  gl.readPixels(0,0,1002,1,gl.RGBA,gl.FLOAT,pixels);
  if(gl.getError()!==gl.NO_ERROR)throw Error("GPU 측정값 읽기 실패");
  const max=[0,0,0];
  for(let i=0;i<1000;i++){
    for(let j=0;j<3;j++)max[j]=Math.max(max[j],pixels[4*i+j]);
  }
  return [...pixels.slice(4000,4003),...pixels.slice(4004,4008),...max];
}
function runVerification(){
  window.__verify={done:false,checks:[]};
  const view=$("#diagnostics");
  document.body.classList.add("verify");
  view.hidden=false;
  view.innerHTML='<div class="verify-body"><h2>측지선을 적분하고 있어요…</h2></div>';
  requestAnimationFrame(()=>{
    const cpu=cpuMeasurements();
    let gpu=null,warning="";
    try{gpu=gpuMeasurements();}catch(error){warning=error.message;}
    // Radii in M. ISCO reference values solve r²-6r +/- 8a sqrt(r)-3a²=0.
    const specs=[
      ["임계 충돌 변수 b · a = 0",Math.sqrt(27),.005],
      ["빛의 휘어짐 · b = 1000 M",4/1000,.005],
      ["광자 구 반지름 · a = 0",3,.0001],
      ["순행 ISCO · a = 0",6,.0001],
      ["역행 ISCO · a = 0",6,.0001],
      ["순행 ISCO · a = 0.9",2.320883041761887,.0001],
      ["역행 ISCO · a = 0.9",8.71735227960649,.0001],
      ["에너지 E",0,.001],["축 각운동량 Lz",0,.001],["카터 상수 Q",0,.001]
    ];
    const checks=[],err=(v,e)=>Math.abs(v-e)/(e||1);
    function num(x){
      if(x===0)return "0";
      if(Math.abs(x)<.001)return x.toExponential(4);
      return x.toFixed(8);
    }
    let rows="";
    specs.forEach(([name,expected,limit],i)=>{
      const measured=(gpu||cpu)[i];
      const pass=[cpu[i],measured].every(v=>Number.isFinite(v)&&err(v,expected)<=limit);
      checks.push({name,pass,measured,expected,cpu64:cpu[i],gpu32:gpu?.[i]??null});
      function cells(a){
        if(!a)return '<td colspan="2">측정 불가</td>';
        const e=err(a[i],expected);
        return '<td>'+num(a[i])+'</td><td class="'+(e>limit?'bad':'')+'">'+(e===0?'0':e<.000001?e.toExponential(2): (e*100).toFixed(5)+'%')+'</td>';
      }
      if(i===7)rows+='<tr class="sub"><th colspan="6">보존량의 최대 상대 오차　 ·　a = 0.9　 ·　광선 1,000개</th></tr>';
      rows+='<tr><th>'+name+'</th><td>'+num(expected)+'</td>'+cells(gpu)+cells(cpu)+'</tr>';
    });
    const count=checks.filter(c=>c.pass).length;
    view.innerHTML=`<div class="verify-body">
      <div class="verify-title"><h2>측지선 수치 검증</h2><strong>${count} / ${checks.length} 통과</strong></div>
      <p>길이는 M, 각도는 rad 단위예요. ${warning||"GPU는 렌더링 셰이더와 같은 적분 코드를 실행해요."}</p>
      <div class="scroll"><table>
        <thead><tr><th>검증 항목</th><th>이론값</th><th>GPU 32비트</th><th>상대 오차</th><th>CPU 64비트</th><th>상대 오차</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <p>임계 충돌 변수는 √27 M, 약한 중력장에서의 휘어짐은 1차 근사 4 M/b와 비교해요. 허용 오차는 각각 0.5%예요.</p>
      <p>반지름은 0.01%, 보존량은 0.1%를 기준으로 정했어요. 이론값이 0인 행은 측정한 최대 상대 오차 자체를 표시해요.</p>
      <a href="index.html">시뮬레이터로 돌아가기</a>
    </div>`;
    window.__verify={done:true,checks};
  });
}
