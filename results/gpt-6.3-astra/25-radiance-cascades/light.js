'use strict';
// World coordinates and every offscreen texture use the same top-left origin.
const W = 480,
  H = 270,
  depths = [0, 8, 32, 128, 560];
const VS = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 uv;
out vec4 frag;
const vec2 size=vec2(480.,270.);
const float tau=6.28318530718;
#define p gl_FragCoord.xy
bool outside(vec2 pos){ return any(lessThan(pos,vec2(0)))||any(greaterThanEqual(pos,size)); }
vec3 expose(vec3 c){return 1.-exp(-pow(max(c*12.5,vec3(0.)),vec3(1.68)));}
`;
// The static bitmap holds diffuse albedos (<= .6) or emission (one channel >= .8).
const sceneFS = `
uniform sampler2D world;
uniform vec3 lamp, tint;
void main(){
  frag=texelFetch(world,ivec2(p),0);
  if(frag.a<.5 && distance(p,lamp.xy)<lamp.z) frag=vec4(tint,1);
  else frag.a=step(.5,frag.a);
}`;
const seedFS = `
uniform sampler2D scene;
void main(){frag=vec4(texelFetch(scene,ivec2(p),0).a>.5?p:vec2(-1000.),0,1);}
`;
const jumpFS = `
uniform sampler2D seeds;
uniform float stride;
void main(){
  float best=1e8;
  vec2 nearest=vec2(-1000.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 q=texture(seeds,(p+vec2(i,j)*stride)/size).xy;
    vec2 d=q-p;
    float k=dot(d,d);
    if(k<best){best=k;nearest=q;}
  }
  frag=vec4(nearest,0,1);
}`;
const distFS = `
uniform sampler2D seeds;
void main(){
  frag=vec4(distance(p,texelFetch(seeds,ivec2(p),0).xy)/255.,0,0,1);
}`;
// Diffuse radiosity is updated only at surface cells, never across a solid.
const surfaceFS = `
uniform sampler2D scene, last;
void main(){
  ivec2 at=ivec2(p);
  vec4 m=texelFetch(scene,at,0);
  if(m.a<.5){frag=vec4(0);return;}
  if(max(max(m.r,m.g),m.b)>.7){frag=m;return;}
  vec3 incident=vec3(0);
  float n=0.;
  for(int i=0;i<4;i++){
    ivec2 q=at+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0);
    if(!outside(vec2(q))&&texelFetch(scene,q,0).a<.5){
      incident+=texelFetch(last,q,0).rgb;
      n+=1.;
    }
  }
  frag=vec4(incident*m.rgb*(1.55/max(n,1.)),1);
}`;
const traceFS = `
uniform sampler2D field,surface;
vec4 traceRay(vec2 start,vec2 dir,float lengthLimit){
  float t=0.;
  for(int i=0;i<96;i++){
    vec2 pos=start+dir*t;
    if(outside(pos))return vec4(0,0,0,1);
    float r=texelFetch(field,ivec2(pos),0).r*255.;
    if(r<.5)return vec4(texelFetch(surface,ivec2(pos),0).rgb*exp(-.015*t),1);
    // The distance is center-to-center. Reserve both cell radii when stepping.
    t+=max(.82,r-1.42);
    if(t>=lengthLimit)return vec4(0);
  }
  return vec4(0,0,0,1);
}
`;
// Find a conservative bracket on the distance field using the same sample
// budget for empty spans and dense clusters. Refine the first crossing only.
function segmentFS(level) {
  const n = [12, 22, 38, 88][level];
  return `
  uniform sampler2D field,surface;
  vec4 segment(vec2 start,vec2 dir,float lengthLimit){
    const int count=${n};
    float dx=lengthLimit/float(count);
    float hit=lengthLimit;
    for(int i=0;i<count;i++){
      float t=(float(i)+.5)*dx;
      float d=texture(field,(start+t*dir)/size).r*255.;
      hit=min(hit,d<.5?t:1e4);
    }
    // Recover the leading edge: stepping into a solid by even one texel
    // would return its dark interior instead of its diffuse surface color.
    float left=max(0.,hit-dx);
    float gap=texture(field,(start+left*dir)/size).r*255.;
    float t0=left+max(0.,gap-1.41422);
    ${
      level < 2
        ? `
    vec2 edge=start+dir*t0;
    float d=texture(field,edge/size).r*255.;
    hit=d<.5?min(hit,t0):hit;`
        : `
    for(int j=0;j<${level === 2 ? 3 : 6};j++){
      float t=t0+.8*float(j);
      float d=texture(field,(start+t*dir)/size).r*255.;
      hit=min(hit,d<.5?t:1e4);
    }`
    }
    vec2 q=start+dir*hit;
    vec3 rad=texture(surface,q/size).rgb;
    float mask=float(hit<lengthLimit);
    return vec4((outside(q)?vec3(0):rad)*exp(-.015*hit)*mask,mask);
  }`;
}
// Each texel averages four contiguous directions. C0 and C1 trace to each
// parent endpoint before blending. C2 shares the long central segment.
function cascadeFS(level) {
  const s = 2 << level,
    bins = 4 << (2 * level);
  return (
    segmentFS(level) +
    `
  uniform sampler2D upper;
  const float spacing=${s}.;
  const int bins=${bins};
  const ivec2 tiles=ivec2(${Math.ceil(W / s)},${Math.ceil(H / s)});
  const float nearR=${depths[level]}.;
  const float farR=${depths[level + 1]}.;
  vec3 gather(vec2 at, vec2 dir, int ray){
    vec2 start=at+dir*nearR;
    ${
      level === 3
        ? `
    return segment(start,dir,farR-nearR).rgb;`
        : `
    vec2 grid=at/(2.*spacing)-.5;
    ivec2 base=ivec2(floor(grid));
    vec2 f=fract(grid);
    vec3 sum=vec3(0);
    ${
      level === 2
        ? `
    vec4 prefix=segment(start,dir,farR-nearR);
    vec2 joinPoint=at+dir*farR;
    `
        : ''
    }
    const ivec2 hi=(tiles+ivec2(1))/2;
    // If the ray hits a blocker before the junction, a parent on the other
    // side must not contribute, even when the probes straddle a thin wall.
    for(int k=0;k<4;k++){
      ivec2 delta=ivec2(k&1,k>>1);
      ivec2 q=base+delta;
      if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,hi)))continue;
      vec2 w=mix(1.-f,f,vec2(delta));
      vec2 end=(vec2(q)+.5)*(2.*spacing)+dir*farR;
      ${
        level === 2
          ? `
      float clearance=1.;
      for(int j=0;j<4;j++){
        vec2 samplePoint=mix(joinPoint,end,(float(j)+.5)*.25);
        clearance=min(clearance,texture(field,samplePoint/size).r*255.);
      }
      vec4 hit=vec4(0,0,0,1.-clearance);
      `
          : `
      vec2 link=end-start;
      float len=length(link);
      vec4 hit=segment(start,link/len,len);
      `
      }
      hit.rgb+=(1.-hit.a)*texelFetch(upper,ivec2(q.x+hi.x*ray,q.y),0).rgb*exp(-.015*(farR-nearR));
      sum+=hit.rgb*w.x*w.y;
    }
    return ${level === 2 ? 'prefix.rgb+(1.-prefix.a)*' : ''}sum;`
    }
  }
  void main(){
    ivec2 loc=ivec2(p);
    int sector=loc.x/tiles.x;
    vec2 at=(vec2(loc.x%tiles.x,loc.y)+.5)*spacing;
    float r=texture(field,at/size).r*255.;
    if(nearR==0.&&r<.5){frag=vec4(0);return;}
    vec3 sum=vec3(0);
    for(int i=0;i<4;i++){
      int ray=sector*4+i;
      float angle=tau*(float(ray)+.5)/float(4*bins);
      vec2 d=vec2(cos(angle),sin(angle));
      sum+=gather(at,d,ray);
    }
    frag=vec4(sum*.25,1);
  }`
  );
}
const resolveFS = `
uniform sampler2D base,scene;
void main(){
  vec2 g=p*.5-.5;
  vec3 sum=vec3(0);
  float n=0.;
  for(int i=0;i<4;i++){
    ivec2 offset=ivec2(i&1,i>>1);
    ivec2 at=clamp(ivec2(floor(g))+offset,ivec2(0),ivec2(239,134));
    vec2 w=mix(1.-fract(g),fract(g),vec2(offset));
    float weight=w.x*w.y;
    vec4 val=vec4(0);
    for(int s=0;s<4;s++)val+=texelFetch(base,at+ivec2(240*s,0),0);
    sum+=weight*val.rgb;
    n+=weight*val.a;
  }
  frag=vec4(sum/max(n,.001),1);
}`;
const referenceFS =
  traceFS +
  `
uniform sampler2D prev;
uniform float batch,total;
void main(){
  if(texelFetch(field,ivec2(p),0).r*255.<.5){frag=vec4(0);return;}
  vec3 sum=vec3(0);
  for(int i=0;i<64;i++){
    float phi=tau*(batch*64.+float(i)+.5)/total;
    sum+=traceRay(p,vec2(cos(phi),sin(phi)),560.).rgb;
  }
  vec3 older=batch==0.?vec3(0):texelFetch(prev,ivec2(p),0).rgb;
  frag=vec4(older+sum/total,1);
}`;
const toneFS = `
uniform sampler2D scene,raw;
void main(){
  vec4 m=texelFetch(scene,ivec2(p),0);
  bool source=max(m.r,max(m.g,m.b))>.7;
  vec3 c=texelFetch(raw,ivec2(p),0).rgb;
  frag=vec4(m.a<.5?expose(c):source?expose(m.rgb):vec3(0),1);
}`;
const debugFS = `
uniform sampler2D rc;
uniform float stepSize, count;
void main(){
  vec2 dims=ceil(size/stepSize);
  ivec2 at=ivec2(p/stepSize);
  vec3 col=vec3(0);
  for(int k=0;k<256;k++){
    if(k>=int(count))break;
    col+=texelFetch(rc,at+ivec2(k*int(dims.x),0),0).rgb;
  }
  frag=vec4(expose(col/count),1);
}`;
const compareFS = `
uniform sampler2D light,ref;
uniform float view;
void main(){
  vec2 q=vec2(uv.x,1.-uv.y);
  if(view<.5){
    if(abs(q.y-.5)>.25){frag=vec4(.056,.048,.09,1);return;}
    vec2 st=vec2(fract(q.x*2.),2.*q.y-.5);
    frag=vec4(q.x<.5?texture(light,st).rgb:texture(ref,st).rgb,1);
    if(abs(q.x-.5)<.001)frag=vec4(.38,.32,.48,1);
  }else if(view<1.5){
    frag=vec4(abs(texture(light,q).rgb-texture(ref,q).rgb)*4.,1);
  }else frag=texture(light,q);
}`;
const probeFS = `
uniform sampler2D light;
uniform vec2 sensors[8];
void main(){
  frag=texelFetch(light,ivec2(sensors[int(p.x)]),0);
}`;
// Lighting is quantized once. Both the game probes and their visible facets use
// the same RGB8 texels; floor albedo, penumbra and bloom are cosmetic layers.
const displayFS = `
uniform sampler2D light,art,sprites,scene;
uniform float sandbox, sealCount;
uniform vec2 sensors[8];
vec3 sampleAt(vec2 pos){return texture(light,pos/size).rgb;}
void main(){
  vec2 pos=floor(vec2(uv.x,1.-uv.y)*size)+.5;
  vec2 st=pos/size;
  vec3 base=texture(art,st).rgb;
  vec4 mat=texture(scene,st);
  vec4 top=texture(sprites,st);
  vec3 l=sampleAt(pos);
  vec3 spill=vec3(0);
  for(int i=0;i<8;i++){
    float theta=(float(i)+.5)*.78539816;
    vec2 dir=vec2(cos(theta),sin(theta));
    spill+=sampleAt(pos+dir*3.)*.0625+sampleAt(pos+dir*9.)*.0375+sampleAt(pos+dir*18.)*.025;
  }
  vec2 v=(st-.5)*vec2(1.15,1.);
  float vig=1.-.61*dot(v,v);
  vec3 color;
  bool lamp=max(max(mat.r,mat.g),mat.b)>.7 && mat.a>.5;
  if(sandbox>.5){
    color=vec3(.033,.029,.06)+l*.93;
    if(mat.a>.5&&!lamp)color=mat.rgb*(.52+spill*1.6)+.042;
    if(lamp)color=mat.rgb*1.4+.35;
  }else{
    vec3 aura=mat.a>.5&&!lamp?spill*.85:mix(l,spill,.13);
    vec3 ambient=vec3(.29,.277,.445);
    color=base*ambient+base*vec3(2.04,1.91,2.08)*aura+pow(aura,vec3(2.2))*.12;
    color+=pow(spill,vec3(3.))*vec3(.18,.16,.16);
    color+=vec3(.014,.009,.031);
    color*=vig;
  }
  color=mix(color,top.rgb,top.a);
  if(sandbox<.5){
    for(int i=0;i<8;i++){
      vec2 d=abs(pos-(floor(sensors[i])+.5));
      // The inset stone and the small jewel under each shadow show incident RGB.
      if(d.x+1.5*d.y<=(float(i)<sealCount?4.:2.))color=texelFetch(light,ivec2(sensors[i]),0).rgb;
    }
  }
  frag=vec4(color,1);
}`;
function buildLight(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
  });
  if (!gl || !gl.getExtension('EXT_color_buffer_float'))
    throw Error('WebGL2와 부동소수점 렌더 타깃이 필요해요.');
  gl.disable(gl.DITHER);
  function shader(kind, code) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const vertex = shader(gl.VERTEX_SHADER, VS);
  function program(code) {
    const pr = gl.createProgram();
    gl.attachShader(pr, vertex);
    gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, FS + code));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
    const loc = {};
    for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(pr, i).name.replace('[0]', '');
      loc[name] = gl.getUniformLocation(pr, name);
    }
    return (dest, args) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dest ? dest.fbo : null);
      gl.viewport(0, 0, dest ? dest.w : canvas.width, dest ? dest.h : canvas.height);
      gl.useProgram(pr);
      let slot = 0;
      for (const name in args) {
        const u = loc[name],
          a = args[name];
        if (!u) continue;
        if (a.tex) {
          gl.activeTexture(gl.TEXTURE0 + slot);
          gl.bindTexture(gl.TEXTURE_2D, a.tex);
          gl.uniform1i(u, slot++);
        } else if (typeof a === 'number') gl.uniform1f(u, a);
        else if (a.length === 3) gl.uniform3fv(u, a);
        else gl.uniform2fv(u, a);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  function target(format = gl.RGBA8, w = W, h = H) {
    const tex = gl.createTexture(),
      fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, param, gl.NEAREST);
    for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('렌더 타깃 생성 실패');
    return { tex, fbo, w, h };
  }
  const fp = () => target(gl.RGBA16F);
  const world = target(),
    art = target(),
    sprites = target(),
    scene = target(),
    surface = fp(),
    raw = fp(),
    light = target();
  const jf = [target(gl.RG16F), target(gl.RG16F)],
    field = target(gl.R8);
  const rc = depths
    .slice(0, -1)
    .map((_, i) => target(gl.RGBA16F, Math.ceil(W / (2 << i)) * (4 << (2 * i)), Math.ceil(H / (2 << i))));
  const ref = target(),
    accum = [fp(), fp()],
    probe = target(gl.RGBA8, 8, 1),
    debug = target();
  const geometry = program(sceneFS),
    seed = program(seedFS),
    jump = program(jumpFS),
    dist = program(distFS);
  const shade = program(surfaceFS),
    cascades = rc.map((_, i) => program(cascadeFS(i))),
    resolve = program(resolveFS),
    tone = program(toneFS);
  const brute = program(referenceFS),
    present = program(displayFS),
    read = program(probeFS),
    compare = program(compareFS),
    isolate = program(debugFS);
  function upload(t, c) {
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }
  function clear(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function frame(lamp = [0, 0, 0], tint = [0, 0, 0]) {
    geometry(scene, { world, lamp, tint });
    seed(jf[0], { scene });
    let j = 0;
    for (let stride = 256; stride >= 1; stride /= 2) {
      jump(jf[1 - j], { seeds: jf[j], stride });
      j = 1 - j;
    }
    dist(field, { seeds: jf[j] });
    shade(surface, { scene, last: raw });
    for (let i = rc.length - 1; i >= 0; i--)
      cascades[i](rc[i], { field, surface, upper: rc[i + 1] || world });
    resolve(raw, { scene, base: rc[0] });
    tone(light, { raw, scene });
  }
  const emptySensors = new Float32Array(16).fill(-50);
  function draw(overlay, sandbox, sensors = emptySensors, sealCount = 0) {
    if (overlay) upload(sprites, overlay);
    present(null, { light, art, scene, sprites, sandbox: +sandbox, sensors, sealCount });
  }
  // Three reusable PBOs. No wait and no forced pipeline drain during gameplay.
  const slots = Array.from({ length: 3 }, () => ({ buffer: gl.createBuffer(), data: new Uint8Array(32) }));
  let serial = 0,
    received = 0;
  function sample(sensors, callback) {
    const slot = slots.find((s) => !s.sync);
    if (!slot) return;
    read(probe, { light, sensors });
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, 32, gl.STREAM_READ);
    gl.readPixels(0, 0, 8, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    slot.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    slot.serial = ++serial;
    slot.fn = callback;
    gl.flush();
  }
  function poll() {
    for (const slot of slots) {
      if (!slot.sync) continue;
      const state = gl.clientWaitSync(slot.sync, 0, 0);
      if (state === gl.TIMEOUT_EXPIRED) continue;
      gl.deleteSync(slot.sync);
      slot.sync = null;
      if (state === gl.WAIT_FAILED || slot.serial <= received) continue;
      received = slot.serial;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buffer);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, slot.data);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      slot.fn(slot.data);
      slot.fn = null;
    }
  }
  // Validation uses a separate, asynchronous path for whole images.
  function pixels(t, x = 0, y = 0, w = t.w, h = t.h) {
    const buf = gl.createBuffer(),
      data = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, data.length, gl.STREAM_READ);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return new Promise((ok, fail) => {
      function check() {
        const status = gl.clientWaitSync(sync, 0, 0);
        if (status === gl.TIMEOUT_EXPIRED) {
          setTimeout(check, 1);
          return;
        }
        gl.deleteSync(sync);
        if (status === gl.WAIT_FAILED) {
          fail(Error('GPU 읽기 실패'));
          return;
        }
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, data);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.deleteBuffer(buf);
        ok(data);
      }
      setTimeout(check, 0);
    });
  }
  const fence = () => pixels(light, 0, 0, 1, 1);
  async function reference(update, valid) {
    // Bootstrap two diffuse bounces independently of the cascade result.
    clear(accum[1]);
    for (const total of [128, 128, 1024]) {
      shade(surface, { scene, last: accum[1] });
      for (let batch = 0; batch < total / 64; batch++) {
        brute(accum[batch % 2], { field, surface, prev: accum[1 - (batch % 2)], batch, total });
        if (batch % 2 === 1) {
          tone(ref, { scene, raw: accum[1] });
          await fence();
          if (!valid()) return;
          if (total === 1024) update((batch + 1) * 64);
        }
      }
    }
    const [a, b] = await Promise.all([pixels(light), pixels(ref)]);
    let sum = 0,
      sq = 0;
    for (let i = 0; i < a.length; i++)
      if (i % 4 !== 3) {
        const d = (a[i] - b[i]) / 255;
        sum += Math.abs(d);
        sq += d * d;
      }
    return { mae: sum / (W * H * 3), rmse: Math.sqrt(sq / (W * H * 3)) };
  }
  function show(view, step) {
    if (view === 2) isolate(debug, { rc: rc[step], stepSize: 2 << step, count: 4 << (2 * step) });
    compare(null, { light: view === 2 ? debug : light, ref, view });
  }
  return {
    gl,
    frame,
    draw,
    poll,
    sample,
    show,
    reference,
    fence,
    light,
    pixels,
    setWorld: (c, reset = true) => {
      upload(world, c);
      if (reset) {
        clear(raw);
        clear(ref);
      }
    },
    setArt: (c) => upload(art, c),
  };
}
