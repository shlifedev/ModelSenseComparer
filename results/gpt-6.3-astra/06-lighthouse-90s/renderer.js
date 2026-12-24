"use strict";
function makeRenderer(canvas){
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,preserveDrawingBuffer:true});
  if(!gl)throw Error('WebGL 2를 켜고 새로고침해 주세요.');
  const W=canvas.width,H=canvas.height;
  function program(v,f){
    const p=gl.createProgram();
    for(const [src,type] of [[v,gl.VERTEX_SHADER],[f,gl.FRAGMENT_SHADER]]){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    let loc={};
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const key=gl.getActiveUniform(p,i).name;loc[key]=gl.getUniformLocation(p,key);
    }
    gl.useProgram(p);
    for(let [j,key] of ['noises','scene','depthMap','bloom'].entries())if(loc[key])gl.uniform1i(loc[key],j);
    return {p,loc};
  }
  const sky=program(fullscreen,skyFS),solid=program(meshVS,meshFS),water=program(seaVS,seaFS);
  const spray=program(sprayVS,sprayFS),bloom=program(fullscreen,bloomFS),post=program(fullscreen,postFS);
  function vao(data,layout,indices){
    const v=gl.createVertexArray();gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    const stride=layout.reduce((a,b)=>a+b);let off=0;
    for(let [i,count] of layout.entries()){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,count,gl.FLOAT,false,stride*4,off*4);off+=count;
    }
    if(indices){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)}
    gl.bindVertexArray(null);
    return {v,count:indices?indices.length:data.length/stride};
  }
  const models=buildModels(data=>vao(data,[3,3,4]));
  function makeSea(){
    const slices=540,rings=241,pts=new Float32Array(slices*rings*2),idx=new Uint32Array(slices*(rings-1)*6);
    let k=0;
    for(let j=0;j<rings;j++){
      let r=5.35*(Math.exp(j*.0204)-1.);
      for(let h=0;h<slices;h++){
        let a=TAU*h/slices,i=j*slices+h;
        pts[i*2]=cos(a)*r;pts[i*2+1]=sin(a)*r;
        if(j>0){
          let b=j*slices+(h+1)%slices;
          idx[k++]=i;idx[k++]=b;idx[k++]=i-slices;idx[k++]=b;idx[k++]=b-slices;idx[k++]=i-slices;
        }
      }
    }
    return vao(pts,[2],idx);
  }
  const ocean=makeSea(),rnd=generator(1763);
  const drops=vao(Float32Array.from({length:11000*4},()=>rnd()),[4]);
  function texture(slot,width,height,depth=false,bytes=null){
    gl.activeTexture(gl.TEXTURE0+slot);
    const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    const wrap=bytes?gl.REPEAT:gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,bytes?gl.LINEAR_MIPMAP_LINEAR:depth?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,depth?gl.NEAREST:gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,width,height,0,depth?gl.DEPTH_COMPONENT:gl.RGBA,depth?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,bytes);
    if(bytes)gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  }
  // Tileable value noise, six octaves, built once from the same seed on every load.
  function noiseTile(){
    const N=512,bytes=new Uint8Array(N*N*4);
    let sum=new Float32Array(N*N);
    for(let h=0;h<6;h++){
      const n=8<<h,mask=n-1,step=n/N,grid=Float32Array.from({length:n*n},()=>rnd());
      for(let y=0;y<N;y++){
        let j=Math.floor(y*step),v=smooth(0,1,y*step-j),a=n*j,b=n*((j+1)&mask);
        for(let x=0;x<N;x++){
          let i=Math.floor(x*step),u=smooth(0,1,x*step-i),l=(i+1)&mask;
          let f=mix(mix(grid[a+i],grid[a+l],u),mix(grid[b+i],grid[b+l],u),v);
          const p=y*N+x;
          sum[p]+=(f-.5)*.596*pow(.555,h);
          if(h===0||h===2||h===4)bytes[4*p+(h===0?2:h===2?1:3)]=f*255;
        }
      }
    }
    for(let i=0;i<sum.length;i++)bytes[i*4]=clamp(.5+sum[i])*255;
    return bytes;
  }
  texture(0,512,512,false,noiseTile());
  function buffer(slot,width,height,depth){
    const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture(slot,width,height),0);
    if(depth)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,texture(2,width,height,true),0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer');
    return fbo;
  }
  const frame=buffer(1,W,H,true),glow=buffer(3,W/4,H/4,false);
  function use({p,loc},state){
    gl.useProgram(p);
    for(const k in loc){
      if(!(k in state))continue;
      const value=state[k];
      if(typeof value==='number')gl.uniform1f(loc[k],value);
      else gl.uniform3fv(loc[k],value);
    }
  }
  const ident=[1,0,0,0,1,0,0,0,1];
  const spinZ=a=>[cos(a),sin(a),0,-sin(a),cos(a),0,0,0,1];
  const spinY=a=>[cos(a),0,sin(a),0,1,0,-sin(a),0,cos(a)];
  function model(key,pos=zero,mat=ident){
    gl.uniform3fv(solid.loc.shift,pos);gl.uniformMatrix3fv(solid.loc.rotation,false,mat);
    gl.bindVertexArray(models[key].v);gl.drawArrays(gl.TRIANGLES,0,models[key].count);
  }
  function full(prog,state){use(prog,state);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)}
  function draw(t){
    const s=timeline(t);
    let mat=spinY(-.945),rock=.062*sin(t*1.52)+.025*sin(2.47*t);
    const ax=mat.slice(0,3),az=mat.slice(6);
    const x=add(scale(ax,cos(rock)),scale(up,sin(rock))),y=add(scale(ax,-sin(rock)),scale(up,cos(rock)));
    const signalPos=add(s.ship,add(add(scale(x,.3),scale(y,10.77)),scale(az,2.78)));
    const state={...s,time:t,shot:s.i,rightV:s.r,upV:s.v,forwardV:s.f,bolt:s.lightning,reply:s.response,signalPos};
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame);gl.viewport(0,0,W,H);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);full(sky,state);
    gl.enable(gl.DEPTH_TEST);
    use(solid,state);
    if(s.room===0){
      if(s.i!==11){
        model('tower');model('lens',zero,spinY(Math.max(0,t-47)*TAU/18));
        model('island');
      }
      model('ship',s.ship,[...x,...y,...az]);
      use(water,state);gl.bindVertexArray(ocean.v);
      gl.drawElements(gl.TRIANGLES,ocean.count,gl.UNSIGNED_INT,0);
      if(s.i!==11){
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
        use(spray,state);gl.bindVertexArray(drops.v);gl.drawArrays(gl.POINTS,0,drops.count);
        gl.depthMask(true);gl.disable(gl.BLEND);
      }
    }else if(s.room===1){
      model('works');
      model('mainGear',[-.61,.075,0],spinZ(s.turn));
      model('pinion',[.65,.075,0],spinZ(-2*s.turn+Math.PI/20));
      model('pinion',[.65,.915,0],spinZ(2*s.turn));
      model('pinion',[-.61,-1.185,0],spinZ(-2*s.turn+Math.PI/20));
    }else if(s.room===2)model('stairs');
    else model('filament');
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,glow);gl.viewport(0,0,W/4,H/4);
    full(bloom,state);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
    full(post,state);
  }
  function pixels(width=W,height=H){
    const p=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,p);
    const e=gl.getError();if(e)throw Error('WebGL '+e);
    return p;
  }
  return {draw,pixels};
}
