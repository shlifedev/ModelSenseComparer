"use strict";
function program(gl, fragment) {
  const p=gl.createProgram();
  for(const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(p,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
    const info=gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join("\n");
    throw Error(info+gl.getProgramInfoLog(p));
  }
  const locations={};
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const {name,type}=gl.getActiveUniform(p,i);
    locations[name]=[gl.getUniformLocation(p,name),type];
  }
  return function set(uniforms){
    gl.useProgram(p);
    for(const name in uniforms){
      if(!locations[name])continue;
      const [loc,type]=locations[name], val=uniforms[name];
      if(type===gl.FLOAT) gl.uniform1f(loc,val);
      else if(type===gl.FLOAT_VEC2) gl.uniform2fv(loc,val);
      else gl.uniform1i(loc,val);
    }
  };
}
function createRenderer(canvas) {
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,powerPreference:"high-performance"});
  if(!gl)throw Error("WebGL2를 사용할 수 없어요. 브라우저에서 하드웨어 가속을 켜 주세요.");
  const hdr=!!gl.getExtension("EXT_color_buffer_float")||!!gl.getExtension("EXT_color_buffer_half_float");
  const tracePass=program(gl,trace), blendPass=program(gl,combine), post=program(gl,display);
  function bind(unit,tex){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,tex);
  }
  const noise=gl.createTexture();
  bind(0,noise);
  let seed=24983;
  const data=Uint8Array.from({length:512*512},()=>{
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>24;
  });
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,512,512,0,gl.RED,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  let w=0,h=0,targets=[],samples=0,read=1;
  function allocate(width,height){
    w=width;h=height;
    for(const {texture,fbo} of targets){
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(texture);
    }
    targets=Array.from({length:3},(_,i)=>{
      const fbo=gl.createFramebuffer(), texture=gl.createTexture();
      bind(0,texture);
      const levels=i ? 1+Math.floor(Math.log2(Math.max(w,h))) : 1;
      gl.texStorage2D(gl.TEXTURE_2D,levels,hdr?gl.RGBA16F:gl.RGBA8,w,h);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Framebuffer error");
      return {texture,fbo};
    });
    samples=0;
  }
  function halton(n,b){
    let value=0, f=1;
    while(n>0){
      f/=b;value+=f*(n%b);n=Math.floor(n/b);
    }
    return value;
  }
  function draw(params, moving, scale=1) {
    const width=Math.round(canvas.width*scale),height=Math.round(canvas.height*scale);
    if(w!==width || h!==height)allocate(width,height);
    if(moving)samples=0;
    gl.viewport(0,0,w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,targets[0].fbo);
    bind(0,noise);
    tracePass({...params,grain:0,size:[w,h],phase:moving ? .189 : .105,
      jitter:samples?[halton(samples,2)-.5,halton(samples,3)-.5]:[0,0]});
    gl.drawArrays(gl.TRIANGLES,0,3);
    const write=3-read;
    bind(0,targets[0].texture);
    bind(1,targets[read].texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER,targets[write].fbo);
    blendPass({fresh:0,previous:1,weight:1/(samples+1)});
    gl.drawArrays(gl.TRIANGLES,0,3);
    read=write;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);
    bind(0,targets[read].texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    post({scene:0,texel:[1/w,1/h]});
    gl.drawArrays(gl.TRIANGLES,0,3);
    samples++;
  }
  return {draw,gl,hdr,reset(){samples=0;},get samples(){return samples;}};
}
