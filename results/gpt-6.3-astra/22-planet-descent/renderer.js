'use strict';
const canvas=$('view');
const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});
function fatal(err){
    $('boot').textContent=String(err);
    console.error(err);
}
function program(vs,fs){
    const p=gl.createProgram();
    for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
        const shader=gl.createShader(kind);
        gl.shaderSource(shader,src);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(p,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
    const loc={};
    const slots=['noiseMap','relief','stones','optical','volume','depths','ground','veil','closeHeights'];
    gl.useProgram(p);
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
        const name=gl.getActiveUniform(p,i).name;
        const u=loc[name]=gl.getUniformLocation(p,name);
        if(slots.includes(name))gl.uniform1i(u,slots.indexOf(name));
    }
    return (values)=>{
        gl.useProgram(p);
        for(const name in values){
            const u=loc[name],value=values[name];
            if(u==null)continue;
            if(name==='mode'||name==='kind')gl.uniform1i(u,value);
            else if(typeof value==='number')gl.uniform1f(u,value);
            else if(value.length===9)gl.uniformMatrix3fv(u,false,value);
            else if(value.length===3)gl.uniform3fv(u,value);
            else gl.uniform2fv(u,value);
        }
    };
}
const textures=[];
function texture(slot,w,h,data=null,repeat=false,format=gl.RGBA8){
    gl.activeTexture(gl.TEXTURE0+slot);
    const id=textures[slot]??=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,id);
    const depth=format===gl.DEPTH_COMPONENT24;
    gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,depth?gl.DEPTH_COMPONENT:gl.RGBA,
        depth?gl.UNSIGNED_INT:format===gl.RGBA8?gl.UNSIGNED_BYTE:gl.HALF_FLOAT,data);
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,wrap,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D,filter,depth?gl.NEAREST:gl.LINEAR);
    return id;
}
function target(slot,depth=false){
    let f=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,textures[slot],0);
    if(depth)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,textures[5],0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer error');
    return f;
}
let seed=425321;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed>>>24;}
function cloudNoise(){
    const w=64, n=w*w*w, field=new Uint8Array(n*4),data=Uint8Array.from({length:n},random);
    for(let i=0;i<n;i++){
        const x=i%w, y=(i>>6)%w, z=i>>12;
        let sum=0;
        for(let l=0;l<4;l++){
            const f=1<<(3-l),mask=63>>(3-l),a=x/f,b=y/f,c=z/f;
            const ix=a|0,iy=b|0,iz=c|0;
            const u=ease(a-ix),v=ease(b-iy),t=ease(c-iz);
            const at=(xx,yy,zz)=>data[(xx&mask)+64*(yy&mask)+4096*(zz&mask)+l*36 & (n-1)];
            const plane=zz=>lerp(lerp(at(ix,iy,zz),at(ix+1,iy,zz),u),lerp(at(ix,iy+1,zz),at(ix+1,iy+1,zz),u),v);
            const noise=lerp(plane(iz),plane(iz+1),t);
            sum+=noise*(.56/2**l);
            field[i*4+l]=noise;
        }
        field[i*4]=Math.min(255,Math.max(0,(sum-134)*1.44+128));
    }
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_3D,gl.createTexture());
    gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,w,w,w,0,gl.RGBA,gl.UNSIGNED_BYTE,field);
    gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_3D);
}
function drawQuad(){gl.drawArrays(gl.TRIANGLES,0,3)}
function makeMaps(){
    const noise=Uint8Array.from({length:256*256*4},random);
    const maps=[noise];
    texture(0,256,256,noise,true);
    const draw=program(quad,bake), airTable=program(quad,bakeAir);
    for(let i=1;i<=3;i++){
        let w=i===3?512:2048,h=i===3?256:2048;
        texture(i,w,h,null,i!==3);
        const f=target(i);
        gl.viewport(0,0,w,h);
        if(i===3)airTable({});
        else draw({kind:i-1});
        drawQuad();
        if(i<3){
            const a=new Uint8Array(w*h*4);
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
            maps.push(a);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        }
        gl.deleteFramebuffer(f);
    }
    cloudNoise();
    floorHeight=sampler(maps);
}
// Mirror the shader's bilinear height samples on the CPU for camera clearance.
// The only GPU readbacks are the two procedural tiles, once at startup.
function sampler(maps){
    function sample(i,x,y,ch=0){
        let a=maps[i],d=i===0?256:2048;
        x=x*d-.5;y=y*d-.5;
        let l=Math.floor(x),b=Math.floor(y),u=x-l,v=y-b;
        const get=(x,y)=>a[4*((x&(d-1))+d*(y&(d-1)))+ch];
        return lerp(lerp(get(l,b),get(l+1,b),u),lerp(get(l,b+1),get(l+1,b+1),u),v)/255;
    }
    const val=(x,y)=>sample(0,(Math.floor(x)+.5+ease(x-Math.floor(x)))/256,(Math.floor(y)+.5+ease(y-Math.floor(y)))/256);
    return function(p,n){
        const [x,y,z]=p;
        let w=n[2]*n[2]>.98?[0,0,1]:n.map(t=>t**6);
        const sum=w[0]+w[1]+w[2];
        const tile=(d,c)=> (w[2]*sample(1,x/d+.457,y/d+.457,c)+w[0]*sample(1,y/d+.27,z/d+.27,c)+w[1]*sample(1,z/d+.32,x/d+.32,c))/sum;
        const m=c=>tile(15600000,c),b=c=>tile(3450000,c),t=c=>tile(582000,c),r=c=>tile(79000,c);
        let level=m(1)+.34*(b(2)-.5)+.145*(t(1)-.5)+.045*(r(2)-.5)-.565;
        let loc=smooth(.7,.94,n[2]),dist=Math.hypot(x,y);
        let near=loc*(1-smooth(48000,265000,dist));
        let plate=x*.00000085+.09*Math.sin(y*.000006)+.23*(b(1)-.5)+.115*(t(1)-.5);
        level=lerp(level,plate,loc*(1-smooth(320000,1990000,dist)));
        let chain=smooth(.68,1.04,t(0)*.69+b(0)*.63);
        let h=lerp(-750,230+640*t(3)+4100*chain*r(0)+620*t(0),smooth(-.006,.054,level));
        if(!near)return h;
        const d=x+42*Math.sin(y*.009)+12*Math.sin(y*.031)+2*Math.sin(y*.083)+6*(val(x*.079,y*.079)-.5)+2*(val(x*.28,y*.28)-.5)+smooth(40,780,dist)*(420*(r(1)-.5)+112*(val(x*.004,y*.004)-.5));
        const hill=c=>sample(1,x/25400+.25,y/25400+.25,c), crag=c=>sample(1,x/4600+.4,y/4600+.4,c);
        let range=smooth(2000,24500,d+Math.abs(y)*.46);
        let peaks=range*(180+(3220*r(0)+810*hill(0)+116*crag(0))*(.68+.4*t(1)));
        let rim=118+396*hill(0)+89*crag(0)+peaks;
        let wall=Math.abs(y-canyon(x))+crag(1)*102+hill(1)*160-140;
        let valley=lerp(1,smooth(125,475+.011*x,wall),1-smooth(14700,27700,x));
        rim*=lerp(.44,1,smooth(14700,27700,x));
        let terrace=Math.sin(rim*.074+x*.006)*3+Math.sin(rim*.021)*12;
        let beach=clamp(d*.096,-180,6)+Math.min(1,Math.abs(d)*.034)*(val(x*.045,y*.045)-.4)*1.8;
        terrace+=(1-smooth(14700,27700,x))*(24*Math.sin(valley*10+x*.002)+11*Math.sin(valley*36))*Math.sin(Math.PI*valley);
        let region=beach+smooth(40,540,d)*(Math.max(0,d)*.021+crag(0)*13+(rim+terrace)*valley);
        region+=(1-smooth(550,1650,x))*smooth(95,540,Math.abs(y))*(62+205*crag(0))*smooth(-340,240,d)*valley;
        const bay=(1-smooth(42,150,Math.abs(d)))*(1-smooth(80,390,Math.abs(y)));
        const a=c=>sample(2,x/54+.22,y/54+.22,c),small=c=>sample(2,x/8.3+.73,y/8.3+.73,c);
        let rocks=a(0)*smooth(.64,.74,a(1))*smooth(.35,.68,val(x/9+36,y/9+36))*3.25+small(0)*smooth(.29,.4,small(1))*smooth(.33,.7,val(x/2.2,y/2.2))*.46;
        region+=bay*(rocks+.18*(val(x*.48,y*.48)-.5)+.036*(val(x*2.6,y*2.6)-.5));
        return lerp(h,region,near);
    };
}
// A metre-spaced local patch anchors remote terrain at the double-precision camera.
// The landing cove lies near X=Y=0 and keeps its native sub-metre rock relief.
const closeField=new Float32Array(17*17);
let lastPatch=[NaN,NaN];
function uploadPatch(pose){
    const {origin,frame,clearance}=pose;
    const range=origin[2]<0?radius:Math.hypot(origin[0],origin[1]);
    pose.patchWeight=(1-smooth(15,90,clearance))*smooth(135,290,range);
    pose.fineOrigin=[origin[0]%69,origin[1]%69];
    const fresh=!textures[8];
    if(!fresh && (!pose.patchWeight || (lastPatch[0]===flight[0] && lastPatch[1]===flight[1])))return;
    if(pose.patchWeight){
        for(let y=-8;y<=8;y++)for(let x=-8;x<=8;x++){
            const inv=1/Math.sqrt(radius*radius+x*x+y*y);
            const n=origin.map((p,i)=>(p+x*frame[i]+y*frame[i+3])*inv);
            closeField[(y+8)*17+x+8]=floorHeight(n.map(a=>a*radius),n);
        }
        lastPatch=flight.slice(0,2);
    }
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D,textures[8]??=gl.createTexture());
    if(fresh){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,17,17,0,gl.RED,gl.FLOAT,closeField);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    }else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,17,17,gl.RED,gl.FLOAT,closeField);
}
function mesh(N){
    const verts=[],center=[],ring=[];
    for(let y=-N;y<=N;y++)for(let x=-N;x<=N;x++){
        let i=verts.length/2;
        verts.push(x,y);
        if(x===N||y===N)continue;
        const list=Math.max(Math.abs(x+.5),Math.abs(y+.5))<N/2?center:ring;
        const j=i+2*N+1;
        list.push(i,i+1,j,j,i+1,j+1);
    }
    let vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ring.concat(center)),gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return {vao,N,ring:ring.length,all:ring.length+center.length};
}
function init(){
    if(!gl)throw Error('WebGL2를 지원하는 브라우저에서 열어 주세요.');
    const format=gl.getExtension('EXT_color_buffer_float')?gl.RGBA16F:gl.RGBA8;
    const landPass=program(groundVertex,groundFrag);
    const cloudPass=program(quad,clouds);
    const finalPass=program(quad,composite);
    makeMaps();
    const grid=mesh(104);
    let scene,sky,w,h,cw,ch;
    function resize(){
        let scale=Math.min(devicePixelRatio,Math.sqrt(2073600/(innerWidth*innerHeight)));
        w=canvas.width=Math.round(innerWidth*scale);h=canvas.height=Math.round(innerHeight*scale);

        if(scene){gl.deleteFramebuffer(scene);gl.deleteFramebuffer(sky);}
        texture(5,w,h,null,false,gl.DEPTH_COMPONENT24);
        texture(6,w,h,null,false,format);
        texture(7,w,h,null,false,format);
        scene=target(6,true);sky=target(7);
    }
    resize();window.addEventListener('resize',resize);
    function render(){
        const pose=getPose();
        uploadPatch(pose);
        const data={...pose,size:[w,h],mode:debug,clock:animTime};
        gl.bindFramebuffer(gl.FRAMEBUFFER,scene);
        gl.viewport(0,0,w,h);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
        gl.bindVertexArray(grid.vao);
        landPass(data);
        // Parent and child snap to the same even vertex at the outside of each ring.
        const first=Math.max(-6,Math.ceil(Math.log2(pose.clearance*lerp(1.1,.19,smooth(12000,320000,pose.clearance))/grid.N)));
        const last=Math.min(18,Math.ceil(Math.log2(Math.sqrt(2*radius*(pose.eye+8000))*1.32/grid.N)));
        for(let level=first;level<=last;level++){
            const stepM=2**level;
            const x=flight[0]*Math.cos(flight[1]/radius)/stepM,y=flight[1]/stepM;
            const ix=Math.floor(x),iy=Math.floor(y);
            landPass({stepM,radius:grid.N*stepM,offset:[x-ix,y-iy],parity:[ix&1,iy&1],
                parentOffset:[.5*x-Math.floor(.5*x),.5*y-Math.floor(.5*y)]});
            gl.drawElements(gl.TRIANGLES,level===first?grid.all:grid.ring,gl.UNSIGNED_SHORT,0);
        }
        gl.bindVertexArray(null);
        gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
        if(debug===0||debug===4){
            gl.bindFramebuffer(gl.FRAMEBUFFER,sky);
            const fraction=lerp(.5,1,smooth(150000,1400000,pose.eye));
            cw=Math.ceil(w*fraction);ch=Math.ceil(h*fraction);
            gl.viewport(0,0,cw,ch); cloudPass(data);drawQuad();
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.viewport(0,0,w,h);
        finalPass({...data,cloudSize:[cw||w,ch||h]});drawQuad();
    }
    let last=0,frameCount=0,ms=16.67;
    const history=Array(30).fill(16.67);
    function loop(now){
        let elapsed=last?now-last:0;
        last=now;
        let dt=Math.min(elapsed*.001,.12);
        if(running){
            sequence=Math.min(90,sequence+elapsed*.001);
            flight=route(sequence);animTime=sequence;
            if(sequence>=90){running=false;refreshUI();}
        }else if(!index && sequence<0)animTime+=dt;
        move(dt);
        render();
        if(elapsed>0&&elapsed<500)ms=lerp(ms,elapsed,.12);
        if(frameCount%6===0){
            history.shift();history.push(ms);
            $('ms').textContent=ms.toFixed(1);
            $('graph').setAttribute('d',history.map((v,i)=>(i?'L':'M')+i*2+' '+clamp(18-v*.44,1,19)).join(' '));
        }
        if(frameCount===0||running||!index)updateMeters();
        if(frameCount===0)$('boot').hidden=true;
        frameCount++;
        requestAnimationFrame(loop);
    }
    document.addEventListener('visibilitychange',()=>{last=0});
    requestAnimationFrame(loop);
}
try{init()}catch(err){fatal(err)}
