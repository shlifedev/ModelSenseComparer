'use strict';
// Sensor sampling uses a positive floor even at the limits of human vision.
// Store the exact quantized discrete probability used by the GPU.
function sensor(){
  const data=new Float32Array(4096*4);
  let cdf=0;
  const w=Array.from({length:341},(_,i)=>.08+cie[3*i]+cie[3*i+1]+cie[3*i+2]);
  const total=w.reduce((a,b)=>a+b);
  let offset=0;
  w.forEach((v,i)=>{
    cdf+=v;
    const count=Math.round(cdf/total*4096)-offset;
    for(let j=0;j<count;j++){
      for(let a=0;a<3;a++)data[offset*4+a]=cie[i*3+a]*4096/(106.85*count);
      data[offset*4+3]=380+i;offset++;
    }
  });
  return data;
}
class Renderer {
  constructor(canvas) {
    const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
    if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('WebGL2와 부동소수점 렌더 타깃이 필요해요. 브라우저에서 그래픽 가속을 켜 주세요.');
    this.paths=this.program(common+geometry+transport);
    this.screen=this.program(display);
    this.sensor=this.texture(4096,1,sensor());
    this.blank=this.texture(1,1);
    this.meshes={};
    this.linear=!!gl.getExtension('OES_texture_float_linear');
    this.targets=[];
  }
  program(source) {
    const gl=this.gl,p=gl.createProgram();
    for(const [type,text] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,source]]){
      const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const locations={};
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const {name,type}=gl.getActiveUniform(p,i);
      locations[name]=[gl.getUniformLocation(p,name),type];
    }
    return {p,locations};
  }
  use(program,values) {
    const gl=this.gl;
    gl.useProgram(program.p);
    let slot=0;
    for(const [key,[location,type]] of Object.entries(program.locations)){
      const value=values[key];
      if(value===undefined)continue;
      if(type===gl.SAMPLER_2D){
        gl.activeTexture(gl.TEXTURE0+slot);
        gl.bindTexture(gl.TEXTURE_2D,value);
        gl.uniform1i(location,slot++);
      }else if(type===gl.INT)gl.uniform1i(location,value);
      else if(type===gl.FLOAT_VEC3)gl.uniform3fv(location,value);
      else if(type===gl.FLOAT_VEC2)gl.uniform2fv(location,value);
      else gl.uniform1f(location,value);
    }
  }
  texture(w,h,data=null,linear=false,half=false) {
    const gl=this.gl,tex=gl.createTexture(),target=gl.TEXTURE_2D;
    gl.bindTexture(target,tex);
    gl.texImage2D(target,0,half?gl.RGBA16F:gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,data);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,linear?gl.LINEAR:gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,linear?gl.LINEAR:gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return tex;
  }
  target(w,h,guide,half=false) {
    const gl=this.gl,fb=gl.createFramebuffer(),tex=this.texture(w,h,null,false,half);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    if(guide){
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,guide,0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer incomplete');
    return {fb,tex};
  }
  resize(w,h) {
    const gl=this.gl;
    if(this.w===w&&this.h===h)return;
    this.w=gl.canvas.width=w;this.h=gl.canvas.height=h;
    this.targets.forEach(t=>{gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.fb)});
    if(this.guide)gl.deleteTexture(this.guide);
    this.guide=this.texture(w,h,null,false,true);
    this.targets=[this.target(w,h,this.guide),this.target(w,h,this.guide),this.target(w,h,null,true),this.target(w,h,null,true)];
    this.frame=0;
    gl.viewport(0,0,w,h);
  }
  load(id) {
    if(id===2&&!this.beams) {
      const {data,w,h}=beamField(incidence,5900);
      this.beams=this.texture(w,h,data,this.linear);
    }
    if(id>=4&&!this.meshes[id]) {
      const upload=array=>{
        const rows=Math.ceil(array.length/4096);
        const padded=new Float32Array(rows*4096);padded.set(array);
        return this.texture(1024,rows,padded);
      };
      const {tree,primitives,normals,nodes}=buildBVH(id===4?cutStone():knot());
      this.meshes[id]={boxes:upload(tree),tris:upload(primitives),normals:normals?upload(normals):this.blank,nodeCount:nodes};
    }
    this.frame=0;
  }
  step(settings,method=0){
    const gl=this.gl,{scene,yaw,pitch,distance,aim,fov}=settings;
    const forward=[-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
    const right=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(right,forward);
    const eye=sub(aim,mul(forward,distance));
    const frame=this.frame++;
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[this.frame%2].fb);
    this.use(this.paths,{...settings,frame,method,forward,right,up,eye,
      size:[this.w,this.h],lens:Math.tan(fov*rad*.5)*Math.max(1,1.43*this.h/this.w),
      spectral:this.sensor,previous:this.targets[frame%2].tex,field:this.beams||this.blank,
      boxes:this.blank,tris:this.blank,normals:this.blank,nodeCount:0,...this.meshes[scene]});
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  present(settings) {
    const gl=this.gl,n=this.frame;
    let raw=this.targets[n%2].tex;
    const draw=(target,stride,amount)=>{
      gl.bindFramebuffer(gl.FRAMEBUFFER,target?target.fb:null);
      this.use(this.screen,{raw,guide:this.guide,stride,amount,detail:Math.min(1,n/100),scene:settings.scene,exposure:settings.exposure});
      gl.drawArrays(gl.TRIANGLES,0,3);
      if(target)raw=target.tex;
    };
    if(settings.clean){
      draw(this.targets[2],1,Math.min(1,Math.pow(190/n,.52)));
      if(n<2200)draw(this.targets[3],2,Math.min(1,Math.pow((settings.scene===1?122:43)/n,.62)));
      if(n<320)draw(this.targets[2],4,Math.min(1,Math.pow((settings.scene===1?41:7)/n,.6)));
    }
    draw(null,0,0);
  }
  read(){
    const gl=this.gl,buf=new Float32Array(4*this.w*this.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[this.frame%2].fb);
    gl.readPixels(0,0,this.w,this.h,gl.RGBA,gl.FLOAT,buf);
    return buf;
  }
}
const defaults=[
  null,
  {aim:[0,1.79,0],yaw:0,pitch:.042,distance:7.9,fov:36.4,rough:0,exposure:.98},
  {aim:[-.02,1.58,0],yaw:.245,pitch:.13,distance:8.45,fov:28.6,rough:0,exposure:.95},
  {aim:[0,1.28,0],yaw:0,pitch:.105,distance:6.25,fov:29,rough:.01,exposure:1.16},
  {aim:[0,1.36,0],yaw:-.08,pitch:.37,distance:6.1,fov:32,rough:0,exposure:.62},
  {aim:[0,1.76,0],yaw:.15,pitch:.145,distance:7.9,fov:30.5,rough:.355,exposure:.61}
];
function preset(scene){
  return {...defaults[scene],scene,focus:defaults[scene].distance,aperture:0,temperature:5900,glassRough:0,angle:incidence,dispersion:1,polish:1,thickness:485,power:1,clean:true};
}
