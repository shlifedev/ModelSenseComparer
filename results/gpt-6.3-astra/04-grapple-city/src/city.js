'use strict';
const Skyline = (() => {
  const { V, B, random, width, depth, edge, clamp } = Sim;
  const common = `
    uniform vec3 sun;
    varying vec3 wp;
    float sat(float f){return clamp(f,0.,1.);}
    float hash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 g=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(g),hash(g+vec2(1,0)),u.x),mix(hash(g+vec2(0,1)),hash(g+1.),u.x),u.y);
    }
    vec3 haze=vec3(1.,.888,.735);
    vec3 fogCity(vec3 col,float d){
      float a=1.-exp(-max(0.,d-8.)*.00255);
      vec3 f=mix(vec3(.49,.771,.975),haze,smoothstep(.18,1.,a));
      return mix(col,f,a);
    }
  `;
  const skyV = `varying vec3 wp;
    void main(){wp=position;vec4 proj=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=proj.xyww;}`;
  const skyF =
    common +
    `
    float cloud(vec2 uv){
      float f=noise(uv)*.56+noise(uv*2.4)*.27+noise(uv*5.8)*.13+noise(uv*15.)*.04;
      return smoothstep(.5,.57,f);
    }
    void main(){
      vec3 v=normalize(wp);float h=v.y, c=length(v-normalize(vec3(.356,.244,-.96)));
      vec3 col=mix(haze,vec3(.11,.65,.965),smoothstep(-.03,.28,h));
      col=mix(col,vec3(.06,.345,.745),smoothstep(.28,.94,h));
      if(h>.012){
        vec2 uv=vec2(.91,2.8)*v.xz/(h+.018);
        float a=cloud(uv+8.);
        float edge=cloud(uv+8.+vec2(.015,.085));
        col=mix(col,mix(vec3(1.,.951,.818),vec3(1.,.985,.91),edge),a*.79*smoothstep(.02,.19,h));
        col+=smoothstep(.58,.69,noise(uv*vec2(.4,5.)))*.06*smoothstep(.07,.24,h);
      }
      col+=vec3(.46,.26,.08)*exp(-c*3.3)+vec3(.49,.32,.16)*exp(-c*10.);
      col=mix(col,vec3(1.,1.,.92),1.-smoothstep(.055,.058,c));
      float ang=atan(v.z,v.x);
      float ridge=noise(vec2(ang*9.,3.))*.065+noise(vec2(ang*30.,5.))*.02;
      col=mix(col,vec3(.86,.809,.773),1.-smoothstep(ridge-.005,ridge,h));
      col=mix(col,mix(vec3(.69,.79,.86),vec3(.54,.753,.806),smoothstep(.01,.077,-h)),1.-smoothstep(ridge*.53-.008,ridge*.53,h));
      gl_FragColor=vec4(col,1.);
    }`;
  const vertex = `
    attribute vec4 data;
    attribute vec3 paint;
    varying vec2 st;
    varying vec3 wp,nor,tint;
    varying vec4 props;
    void main(){
      wp=position;nor=normal;st=uv;props=data;tint=paint;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`;
  const fragment =
    common +
    `
    varying vec2 st; varying vec3 nor,tint; varying vec4 props;
    uniform mat4 lightMatrix;
    uniform sampler2D shadows;
    uniform float clock;
    uniform vec3 rider;
    float shadow(){
      vec4 t=lightMatrix*vec4(wp+nor*.26,1.);
      vec3 q=t.xyz*.5+.5;
      if(max(abs(q.x-.5),abs(q.y-.5))>.499)return 1.;
      float z=texture2D(shadows,q.xy).x;
      return smoothstep(-.00028,-.00009,z-q.z);
    }
    float line(float u,float s,float a){
      return 1.-smoothstep(s-a*.5,s+a*.5,abs(u));
    }
    float band(float u,float r,float s,float a){return line((fract(u/r+.5)-.5)*r,s,a);}
    vec3 street(float d){
      vec2 p=abs(mod(wp.xz+42.,84.)-42.);
      float u=min(p.x,p.y),v=max(p.x,p.y);
      float a=clamp(d*.0012,.018,.45);
      vec3 col=vec3(.265,.317,.381);
      if(u>9.3){
        col=vec3(.69,.71,.704);
        col-=.046*max(band(wp.x,2.,.02,a),band(wp.z,2.,.02,a));
        col+=.16*line(u-9.5,.21,a);
        if(u>12.)col*=.86;
      }else if(v>9.4){
        col+=vec3(.66,.415,.04)*line(u-.14,.08,a);
        col+=vec3(.56)*line(u-8.85,.10,a);
        col+=vec3(.47)*line(u-4.52,.082,a)*smoothstep(.2,.32,fract(v/6.));
        col+=vec3(.53)*(line(v-11.8,1.25,a)*band(u,1.38,.39,a)+line(v-14.6,.18,a));
        col-=.03*band(u-2.25,4.5,1.1,a);
      }
      return col+.019*(hash(floor(wp.xz*3.))-.5);
    }
    vec3 tower(float d,float lit){
      float id=props.y, w=props.z, h=props.w;
      vec2 pitch=vec2(w/floor(w/(1.85+fract(id*7.)*1.37)),h/max(1.,floor(h/(3.68+fract(id*12.)*.8))));
      vec2 grid=st/pitch, cell=floor(grid),uv=fract(grid);
      float a=clamp(d*.00105,.017,.5);
      float edge=min(st.x,w-st.x),r=hash(cell+id*71.),row=hash(vec2(cell.y,id));
      vec3 refl=reflect(normalize(wp-cameraPosition),nor);
      float high=sat(.53+refl.y*1.3);
      float level=sat(wp.y/180.);
      vec3 glass=mix(vec3(.081,.21,.34),vec3(.335,.734,.902),high);
      float hue=fract(id*16.);
      glass+=vec3(.12,.014,-.05)*fract(id*9.);
      if(hue<.28)glass*=vec3(.63,1.11,.95);
      if(hue>.56)glass*=vec3(.86,.79,1.11);
      if(hue>.79)glass=mix(glass,vec3(.018,.103,.21),.32);
      glass+=vec3(.39,.17,.065)*smoothstep(.38,.83,high)*smoothstep(.14,.91,id);
      float glow=pow(max(0.,dot(refl,sun)),9.);
      glass+=vec3(.54,.32,.14)*glow;
      float horizon=hash(vec2(floor((refl.x+refl.z)*14.+wp.x*.011+wp.z*.011),id));
      glass*=.62+.38*smoothstep(.09,.123,refl.y+.26*horizon);
      glass*=.86+.13*row+.11*r;
      if(r>.90)glass=mix(glass,vec3(1.,.9,.68),.43);
      float inset=min(uv.x,1.-uv.x)*pitch.x;
      float f=fract(id*5.);
      vec3 frame=mix(vec3(.85,.856,.816),vec3(.275,.388,.49),step(.64,f));
      if(id>.73)frame=vec3(1.,.61,.38);
      float rib=line(inset,.063,a);
      float slab=line((uv.y-.12)*pitch.y,.47,a);
      float top=line(h-st.y,.56,a);
      float border=line(edge,.4,a);
      if(f<.24){
        rib=max(rib,band(st.x,pitch.x*3.,.49,a));
        slab=line((uv.y-.12)*pitch.y,.27,a);
      }else if(f<.5){
        slab=line((uv.y-.16)*pitch.y,.77,a);
        rib=max(rib,line(inset,.15,a));
      }else if(f<.81){
        rib+=band(st.x,pitch.x*5.,.12,a);
        slab*=.38;
        frame=mix(frame,glass,.44);
      }else{
        slab+=band(st.y,pitch.y*5.,.79,a);
        rib+=line(inset,.26,a);
      }
      if(id<.004 || id>.69&&id<.83){
        rib=max(rib,band(st.x,pitch.x*4.,.91,a));
        slab=max(slab,band(st.y,pitch.y*6.,.79,a));
        frame=vec3(.98,.97,.88);
      }
      if(id>.22 && id<.37){
        rib=max(rib,line(edge,1.5,a));slab*=.31;
        frame=vec3(.94,.97,.99);
      }
      if(id>.80)slab=max(slab,band(st.y,pitch.y*2.,.81,a));
      vec3 base=frame*mix(vec3(.56,.682,.856),vec3(1.21,1.085,.89),lit);
      glass*=vec3(.78,.9,1.04)+lit*vec3(.34,.188,.062);
      glass+=vec3(.02,.048,.059)*level;
      glass*=1.-line(uv.y-.88,.13,a*.25)*.17;
      vec3 col=mix(glass,base,sat(max(max(rib,slab),max(border,top))));
      col-=.095*line(uv.y-.3,.03,a*.3);
      col+=.095*line(uv.y-.028,.022,a*.3);
      if(st.y<5.&&wp.y<6.)col*=.54;
      return col;
    }
    void main(){
      float d=distance(cameraPosition,wp);
      float sunlit=shadow(),direct=dot(nor,sun);
      float lit=sunlit*smoothstep(-.02,.13,direct)*(.64+.36*max(0.,direct));
      vec3 col=tint;
      if(props.x==1.){
        col=tower(d,lit);
      }else{
        if(props.x==2.){col=street(d);}
        if(props.x==3.){
          float a=clamp(d*.0012,.025,.5);
          col-=.058*max(band(st.x,4.,.027,a),band(st.y,4.,.027,a));
          float r=min(min(st.x,props.z-st.x),min(st.y,props.w-st.y));
          col-=line(r-.63,.34,a)*.095;
          col+=line(r-.22,.18,a)*.15;
        }
        if(props.x==4.){
          col+=vec3(.29)*smoothstep(.76,.87,noise(wp.xz*vec2(.15,1.8)+clock*.44));
        }
        col*=mix(vec3(.46,.583,.715),vec3(1.26,1.121,.93),lit);
        col*=.91+.09*nor.y;
      }
      col*=.84+.16*smoothstep(0.,25.,wp.y);
      float gap=rider.y-wp.y;
      if(nor.y>.9&&gap>=0.&&gap<10.){
        vec2 diff=(wp-rider).xz+sun.xz*.21*gap;
        col*=1.-.52*(1.-smoothstep(0.,1.,length(diff)/(1.+.14*gap)))*(1.-gap*.1);
      }
      gl_FragColor=vec4(fogCity(col,d),1.);
    }`;
  // Pack static meshes by city tile, in world coordinates.
  class Tile {
    constructor() {
      this.p = [];
      this.n = [];
      this.u = [];
      this.c = [];
      this.a = [];
      this.i = [];
    }
    face(o, u, v, n, col, kind = 0, id = 0) {
      let k = this.p.length / 3,
        w = Math.hypot(...u),
        l = Math.hypot(...v);
      for (let [x, y] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        this.p.push(o[0] + x * u[0] + y * v[0], o[1] + x * u[1] + y * v[1], o[2] + x * u[2] + y * v[2]);
        this.n.push(...n);
        this.c.push(...col);
        this.u.push(x * w, y * l);
        this.a.push(kind, id, w, l);
      }
      this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    plane(x, y, z, w, l, c, t = 0) {
      this.face([x - w / 2, y, z + l / 2], [w, 0, 0], [0, 0, -l], [0, 1, 0], c, t);
    }
    box(x, y, z, w, h, l, c, t = 0, id = 0) {
      let X = x - w / 2,
        Z = z - l / 2;
      this.face([X, y, Z + l], [w, 0, 0], [0, h, 0], [0, 0, 1], c, t, id);
      this.face([X + w, y, Z], [-w, 0, 0], [0, h, 0], [0, 0, -1], c, t, id);
      this.face([X, y, Z], [0, 0, l], [0, h, 0], [-1, 0, 0], c, t, id);
      this.face([X + w, y, Z + l], [0, 0, -l], [0, h, 0], [1, 0, 0], c, t, id);
      this.plane(x, y + h, z, w, l, c, t === 1 ? 3 : 0);
    }
    build(mat) {
      let g = new THREE.BufferGeometry();
      for (let [name, data, k] of [
        ['position', this.p, 3],
        ['normal', this.n, 3],
        ['uv', this.u, 2],
        ['paint', this.c, 3],
        ['data', this.a, 4],
      ]) {
        g.setAttribute(name, new THREE.Float32BufferAttribute(data, k));
      }
      g.setIndex(this.i);
      g.computeBoundingSphere();
      return new THREE.Mesh(g, mat);
    }
  }
  function signTexture(index) {
    let canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 768;
    let c = canvas.getContext('2d'),
      yellow = '#e1ff32',
      navy = '#102b45',
      white = '#f6f3df';
    let palette = [
      ['#fe5339', white],
      ['#104c97', white],
      [yellow, navy],
      [navy, '#54eeeb'],
      ['#f3efe2', '#1462c6'],
    ];
    let [bg, fg] = palette[index % 5];
    c.fillStyle = bg;
    c.fillRect(0, 0, 256, 768);
    c.fillStyle = fg;
    c.save();
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(20, 110 - j * 34);
      c.lineTo(128, 64 - j * 28);
      c.lineTo(236, 110 - j * 34);
      c.lineTo(236, 132 - j * 34);
      c.lineTo(128, 86 - j * 28);
      c.lineTo(20, 132 - j * 34);
      c.fill();
    }
    c.translate(58, 158);
    c.rotate(Math.PI * 0.5);
    c.font = 'italic 1000 186px Arial, sans-serif';
    c.scale(537 / c.measureText(['RUSH', 'NOVA', 'VECTOR', 'PULSE', 'AERO'][index % 5]).width, 1.16);
    c.fillText(['RUSH', 'NOVA', 'VECTOR', 'PULSE', 'AERO'][index % 5], 0, 0);
    c.restore();
    for (let i = 0; i < 23; i++) c.fillRect(24 + i * 9, 722, 3 + (i % 4), 25);
    let tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  const gray = [0.63, 0.67, 0.69],
    white = [0.89, 0.875, 0.81],
    ink = [0.22, 0.31, 0.39],
    red = [0.94, 0.26, 0.13],
    gold = [1, 0.69, 0.09];
  function populate(renderer, scene, world) {
    const sun = new V(0.74, 0.65, -0.32).normalize(),
      uniforms = {
        sun: { value: sun },
        rider: { value: new V() },
        clock: { value: 0 },
        shadows: { value: null },
        lightMatrix: { value: new THREE.Matrix4() },
      };
    let sky = new THREE.Mesh(
      new THREE.SphereGeometry(3, 40, 24),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: skyV,
        fragmentShader: skyF,
        depthWrite: false,
        side: THREE.BackSide,
      })
    );
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    scene.add(sky);
    const mat = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms });
    let rng = random(491),
      tiles = new Map(),
      ads = [],
      plants = [],
      cranes = [];
    const landmark = new THREE.Group();
    scene.add(landmark);
    for (let cell of world.blocks) {
      const { cx, cz, i, j, d, list } = cell,
        key = Math.floor(i / 3) * 50 + Math.floor(j / 3);
      if (!tiles.has(key)) tiles.set(key, new Tile());
      let g = tiles.get(key);
      g.plane(cx, 0, cz, B, B, gray, 2);
      if (cell.water) {
        g.plane(cx, 0.05, cz, B - 19, B - 19, [0.12, 0.68, 0.78], 4);
        for (let side of [-1, 1]) {
          g.box(cx + side * 32.1, 0.06, cz, 0.78, 0.46, 64.5, white);
          g.box(cx, 0.06, cz + side * 32.1, 64.6, 0.46, 0.78, gray);
        }
        if (cell.type > 0.2) {
          const X = cx + (cell.type - 0.5) * 16;
          g.box(X, 0.07, cz, 10, 1.75, 31, ink);
          g.box(X, 1.82, cz, 9.7, 0.55, 30, white);
          g.box(X, 2.36, cz - 9, 8, 3.1, 6, white);
          g.box(X, 4.2, cz - 9, 8.24, 0.95, 6.25, ink);
          for (let n = 0; n < 6; n++)
            g.box(
              X + ((n % 3) - 1) * 2.76,
              2.37,
              cz + Math.floor(n / 3) * 8,
              2.56,
              2.45,
              7.68,
              [red, gray, gold, white, ink][(i + n) % 5]
            );
        }
      }
      if (!cell.water) {
        for (let sign of [-1, 1]) {
          let X = cx + 31.55 * sign,
            Z = cz + sign * 16;
          g.box(X, 0, Z, 0.17, 6.25, 0.17, ink);
          g.box(X + 1.05 * sign, 6.1, Z, 2.25, 0.15, 0.17, gray);
          g.box(X + 2.35 * sign, 6, Z, 0.94, 0.26, 0.45, white);
        }
      }
      if (cell.park) {
        g.plane(cx, 0.07, cz, 59, 59, [0.31, 0.62, 0.39]);
        for (let k = 0; k < 14; k++)
          plants.push([cx + rng() * 51 - 26, cz + rng() * 51 - 26, 1.5 + rng() * 1.7]);
      }
      if (!cell.water && d !== 2)
        for (let k = 0; k < 4; k++) {
          plants.push([cx - 31, cz - 25 + 16 * k, 1.25 + rng() * 0.75]);
          plants.push([cx - 24 + 16 * k, cz + 31, 1.1 + rng() * 0.74]);
        }
      for (let b of list) {
        let { x, z, h, y0, color } = b,
          w = width(b),
          l = depth(b);
        if (b.kind >= 4) {
          g.box(x, y0, z, w, h - y0, l, white);
          if (b.kind === 4) {
            g.plane(x, h + 0.02, z, 2.8, 2.95, ink);
            g.plane(x, h + 0.04, z, 1.9, 1.98, gray);
          }
          continue;
        }
        if (b.kind === 3) {
          if (cell !== b.cell) continue;
          g.box(x, y0, z, w, h - y0, l, gray, 1, color);
          g.face([b.x0, y0, b.z0], [w, 0, 0], [0, 0, l], [0, -1, 0], gray);
          continue;
        }
        g.box(x, y0, z, w, h - y0, l, gray, 1, color);
        if (!b.kind) {
          let ledge = 1 + Math.floor(color * 3);
          g.box(x, h - ledge, z, w + 0.44, ledge - 0.12, l + 0.44, color > 0.74 ? white : ink);
          g.box(x, h - 0.46, z, w + 0.57, 0.3, l + 0.57, white);
          if (color < 0.27 || color > 0.73) {
            let m = color > 0.73 ? white : gray;
            for (let sx of [-1, 1]) {
              for (let sz of [-1, 1])
                g.box(x + sx * (w / 2 - 0.44), 0, z + sz * (l / 2 - 0.44), 1.31, h + 0.24, 1.31, m);
            }
          }
        }
        if (b.kind === 0 && list[1]?.kind === 1) continue;
        if (w < 17) continue;
        if (color < 0.29 || h > 170) {
          let X = x + w * 0.22,
            Z = z + l * 0.21;
          g.box(X, h + 2.5, Z, 0.59, 10, 0.59, gray);
          g.box(X, h + 12.5, Z, 0.34, 7, 0.34, white);
          g.box(X, h + 19.5, Z, 0.45, 1.3, 0.45, red);
          for (let n = 0; n < 3; n++) g.box(X, h + 6 + 3 * n, Z, 0.64, 0.9, 0.64, red);
        }
        if ((d === 1 && color > 0.62) || (d === 2 && color > 0.58)) cranes.push(b);
      }
      let b = cell.main;
      if (
        b &&
        !(i === -2 && j >= 2) &&
        !(i === 0 && j === 4) &&
        (b.color < 0.21 || (i === -1 && j === 2) || (i === 1 && j === 3)) &&
        b.h >= 48
      ) {
        let dir = i < 0 ? 1 : -1;
        ads.push([
          b.x + dir * (width(b) / 2 + 0.11),
          b.h * 0.67,
          b.z,
          (dir * Math.PI) / 2,
          Math.floor(rng() * 5),
        ]);
        if (i !== 0)
          ads.push([
            b.x - (i === -1 && j === 2 ? 12 : 0),
            b.h * 0.76,
            b.z1 + 0.13,
            0,
            i === -1 && j === 2 ? 0 : Math.floor(rng() * 5),
          ]);
      }
    }
    let ocean = new Tile();
    for (let side of [-1, 1]) {
      ocean.plane((edge + 970) * side, -0.14, 0, 1940, 6400, [0.15, 0.68, 0.78], 4);
      ocean.plane(0, -0.14, (edge + 970) * side, edge * 2, 1940, [0.15, 0.68, 0.78], 4);
    }
    let trees = new Tile();
    for (let [x, z, r] of plants) {
      trees.box(x, 0, z, 0.44, 2.8, 0.44, ink);
      let shade = rng() * 0.14;
      trees.box(x, 1.95, z, r * 1.52, r * 1.28, r * 1.54, [0.15 + shade, 0.51 + rng() * 0.2, 0.35]);
      trees.box(x - r * 0.18, 1.95 + r, z + 0.1, r * 1.2, r * 0.76, r * 1.04, [0.26 + shade, 0.71, 0.34]);
    }
    let props = new Tile();
    for (let b of cranes) {
      const x = b.x,
        z = b.z,
        h = b.h,
        c = gold;
      props.box(x, h, z, 1.35, 24, 1.35, c);
      props.box(x + 9, h + 21, z, 34, 1.45, 1.44, c);
      props.box(x - 6, h + 19, z, 3, 2.3, 3, ink);
      props.box(x + 3, h + 19, z, 2, 2, 2.4, white);
      props.box(x + 22, h + 7, z, 0.15, 14, 0.15, ink);
      props.box(x + 22, h + 6, z, 0.75, 1, 0.7, red);
    }
    for (let t of [...tiles.values(), trees, props, ocean]) landmark.add(t.build(mat));
    // One orthographic depth pass for sun shadows, regenerated only after travelling far.
    let size = Math.min(renderer.capabilities.maxTextureSize, 4096);
    let depthTarget = new THREE.WebGLRenderTarget(size, size, {
      depthTexture: new THREE.DepthTexture(size, size),
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    let light = new THREE.OrthographicCamera(-680, 680, 680, -680, 5, 3100);
    const override = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
    let anchor = new V(1e5, 0, 0);
    function bake(p) {
      if (Math.hypot(p.x - anchor.x, p.z - anchor.z) < 368) return;
      anchor.set(p.x, 68, p.z);
      light.position.copy(anchor).addScaledVector(sun, 1500);
      light.lookAt(anchor);
      light.updateMatrixWorld();
      uniforms.lightMatrix.value.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
      landmark.traverse((o) => {
        if (o.isMesh) o.material = override;
      });
      renderer.setRenderTarget(depthTarget);
      renderer.render(landmark, light);
      renderer.setRenderTarget(null);
      landmark.traverse((o) => {
        if (o.isMesh) o.material = mat;
      });
      uniforms.shadows.value = depthTarget.depthTexture;
    }
    const posters = Array.from({ length: 5 }, (_, i) => new THREE.MeshBasicMaterial({ map: signTexture(i) }));
    let plane = new THREE.PlaneGeometry(13, 39),
      signs = [];
    for (let [x, y, z, rot, id] of ads) {
      let m = new THREE.Mesh(plane, posters[id]);
      m.position.set(x, y, z);
      m.rotation.y = rot;
      scene.add(m);
      signs.push(m);
    }
    let cars = traffic(scene, rng);
    return (t, p) => {
      bake(p);
      uniforms.rider.value.copy(p);
      uniforms.clock.value = t;
      cars(t, p);
      for (let sign of signs) sign.visible = p.distanceToSquared(sign.position) < 390 ** 2;
    };
  }
  function traffic(scene, rng) {
    let paths = [],
      shape = new THREE.BoxGeometry(1, 1, 1),
      bodies = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial(), 2400);
    const wheel = new THREE.CylinderGeometry(0.344, 0.344, 2.06, 10);
    wheel.rotateZ(Math.PI / 2);
    let wheels = new THREE.InstancedMesh(wheel, new THREE.MeshLambertMaterial({ color: 0x141c2a }), 4800);
    let panel = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial(), 2400);
    let brakes = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ color: 0xff4b26 }), 4800);
    let shade = new THREE.InstancedMesh(
      shape,
      new THREE.MeshBasicMaterial({ color: 0x08162b, transparent: true, opacity: 0.45 }),
      2400
    );
    let roofs = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial({ color: 0x204157 }), 2400);
    let lights = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ color: 0xffeee1 }), 4800);
    let fleet = [bodies, roofs, lights, brakes, shade, panel, wheels];
    for (let o of fleet) {
      o.frustumCulled = false;
      scene.add(o);
    }
    let paint = [0xffb81d, 0xec4832, 0xe1eceb, 0x4985b3, 0x243b52, 0xe7eaec];
    for (let i = -13; i <= 13; i++)
      for (let k = 0; k < 2; k++)
        for (let j = 0; j < 70; j++) {
          let dir = (j % 2) * 2 - 1;
          paths.push({
            axis: k,
            road: i * B + dir * (j % 4 < 2 ? 2.2 : 6.55),
            u: Math.floor(j / 4) * 130 + rng() * 83,
            v: dir * (j % 4 < 2 ? 18 : 13),
            c: new THREE.Color(paint[Math.floor(rng() * paint.length)]),
          });
        }
    const dummy = new THREE.Object3D();
    return (t, p) => {
      let n = 0;
      for (let a of paths) {
        let u = ((((a.u + t * a.v) % (edge * 2)) + edge * 2) % (edge * 2)) - edge,
          x = a.axis ? a.road : u,
          z = a.axis ? u : -a.road;
        if ((x - p.x) ** 2 + (z - p.z) ** 2 > 325 ** 2) continue;
        dummy.rotation.y = (a.axis ? 0 : Math.PI * 0.5) + (a.v < 0 ? Math.PI : 0);
        dummy.position.set(x, 0.674, z);
        dummy.scale.set(1.96, 0.76, 4.55);
        dummy.updateMatrix();
        bodies.setMatrixAt(n, dummy.matrix);
        bodies.setColorAt(n, a.c);
        dummy.position.y = 0.026;
        dummy.scale.set(2.14, 0.02, 4.83);
        dummy.updateMatrix();
        shade.setMatrixAt(n, dummy.matrix);
        dummy.translateZ(-0.13);
        dummy.position.y = 1.28;
        dummy.scale.set(1.71, 0.51, 2.62);
        dummy.updateMatrix();
        roofs.setMatrixAt(n, dummy.matrix);
        dummy.position.y = 1.56;
        dummy.scale.set(1.78, 0.12, 2.68);
        dummy.updateMatrix();
        panel.setMatrixAt(n, dummy.matrix);
        panel.setColorAt(n, a.c);
        for (let j = 0; j < 2; j++) {
          let side = j * 2 - 1,
            index = n * 2 + j;
          dummy.position.set(x, 0.34, z);
          dummy.translateZ(side * 1.48);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          wheels.setMatrixAt(index, dummy.matrix);
          dummy.position.set(x, 0.798, z);
          dummy.translateX(side * 0.7);
          dummy.translateZ(2.28);
          dummy.scale.set(0.42, 0.19, 0.08);
          dummy.updateMatrix();
          lights.setMatrixAt(index, dummy.matrix);
          dummy.translateZ(-4.56);
          dummy.updateMatrix();
          brakes.setMatrixAt(index, dummy.matrix);
        }
        n++;
      }
      for (let m of fleet) {
        m.count = m === wheels || m === brakes || m === lights ? n * 2 : n;
        m.instanceMatrix.needsUpdate = true;
      }
      for (let m of [bodies, panel]) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    };
  }
  return { populate };
})();
