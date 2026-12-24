'use strict';
const T = THREE,
  tv = (v) => new T.Vector3(...v);
function texture(size, draw, height = size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = height;
  draw(c.getContext('2d'), size, height);
  let t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function deckPrint(c, s) {
  c.translate(s / 2, s / 2);
  c.scale(s / 2, s / 2);
  function ring(r, width, color, a = 0, b = 2 * PI) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    c.arc(0, 0, r, a, b);
    c.stroke();
  }
  c.fillStyle = '#dce7f7';
  c.fillRect(-1, -1, 2, 2);
  ring(0.991, 0.019, '#c6d8eb');
  ring(0.96, 0.005, '#90aaca');
  ring(0.808, 0.003, '#abbfd6');
  ring(0.52, 0.003, '#b4c8de');
  c.setLineDash([0.014, 0.017]);
  ring(0.672, 0.003, '#a9bfd6');
  c.setLineDash([]);
  for (let i = 0; i < 120; i++) {
    c.rotate(PI / 60);
    c.fillStyle = i % 5 ? '#95adcc' : '#557495';
    c.fillRect(-0.002, -0.922, 0.004, i % 5 ? 0.02 : 0.044);
    if (i % 30 === 0) {
      ring(0.947, 0.023, '#2a66f7', -0.135, 0.135);
      c.fillStyle = '#245ce2';
      c.beginPath();
      c.moveTo(0, -0.757);
      c.lineTo(0.028, -0.82);
      c.lineTo(-0.028, -0.82);
      c.fill();
      c.fillStyle = '#738ca9';
      c.save();
      c.scale(0.001, 0.001);
      c.font = 'bold 46px Arial';
      c.textAlign = 'center';
      c.fillText('0' + (i / 30 + 1), 0, -700);
      c.restore();
    }
  }
}
function labelPrint(i, dark) {
  return texture(
    512,
    (c, w, h) => {
      c.fillStyle = dark ? '#f6fbff' : '#263654';
      c.font = '900 76px Arial';
      c.textAlign = 'left';
      c.fillText(String(i).padStart(2, '0'), 31, 92);
      for (let j = 0; j < 3; j++) {
        let x = 396 + j * 23;
        c.beginPath();
        c.moveTo(x, 86);
        c.lineTo(x + 16, 42);
        c.lineTo(x + 30, 42);
        c.lineTo(x + 14, 86);
        c.fill();
      }
    },
    136,
  );
}
function bevelBox(size, r) {
  const g = new T.BoxGeometry(...size, 3, 3, 3),
    p = g.attributes.position,
    n = g.attributes.normal;
  let h = mul(size, 0.5);
  r = Math.min(r, ...h.map((x) => 0.42 * x));
  for (let i = 0; i < p.count; i++) {
    let a = [p.getX(i), p.getY(i), p.getZ(i)],
      m = V(),
      d = V();
    for (let j = 0; j < 3; j++) {
      let s = Math.sign(a[j]);
      m[j] = (h[j] - r) * s;
      d[j] = Math.abs(a[j]) > 0.7 * h[j] ? s : 0;
    }
    d = unit(d);
    p.setXYZ(i, ...mad(m, d, r));
    n.setXYZ(i, ...d);
  }
  return g;
}
function terrainGeometry(bs) {
  const positions = [];
  for (let b of bs) for (let v of b.shape.verts) positions.push(...v);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}
function floorMaterial() {
  const m = new T.MeshStandardMaterial({ color: 0xbccde2, roughness: 1 });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 worldPos;\n' +
      s.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nworldPos=(modelMatrix*vec4(position,1.)).xyz;',
      );
    s.fragmentShader =
      'varying vec3 worldPos;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec2 p=worldPos.xz;
   vec2 delta=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.0001));
   float grid=1.-smoothstep(.2,.95,min(delta.x,delta.y));
   float fade=1.-smoothstep(5.,25.,length(p));
   float marks=1.-smoothstep(.45,1.45,max(delta.x,delta.y));
   diffuseColor.rgb*=1.-(.095*grid+.12*marks)*fade;
   diffuseColor.rgb+=vec3(.04,.035,.018)*(1.-smoothstep(1.,11.,length(p)));
  `,
      );
  };
  return m;
}
// Camera target, yaw, elevation, vertical span at target, shadow coverage.
const views = [
  [[0, 4.95, 0], 0.57, 0.26, 17.85, 15],
  [[0, 2.98, 0], 0.65, 0.31, 12.85, 13],
  [[0.4, -0.38, 0.3], 0.37, 0.88, 22.8, 21],
  [[0, 1.16, 0], 0.42, 0.36, 13.7, 16],
  [[-0.62, 2.75, 0], 0.52, 0.42, 12.4, 15],
  [[-2.4, 2.7, 0], -0.64, 0.35, 10.3, 14],
  [[0, 0, 0], 0.51, 0.29, 7.8, 8],
  [[0, 1.6, 0], 0.44, 0.91, 32.5, 28],
];
class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.camera = new T.PerspectiveCamera(29, 1, 0.12, 350);
    this.ray = new T.Raycaster();
    this.tmp = new T.Object3D();
    this.debug = { points: false, normals: false, sleep: false };
  }
  clean() {
    if (!this.scene) return;
    const pool = new Set();
    this.scene.traverse((obj) => {
      if (obj.geometry) pool.add(obj.geometry);
      if (obj.material) {
        pool.add(obj.material);
        if (obj.material.map) pool.add(obj.material.map);
      }
      if (obj.isInstancedMesh) pool.add(obj);
      if (obj.shadow) obj.shadow.dispose();
    });
    pool.forEach((a) => a.dispose());
  }
  init(w, index) {
    this.clean();
    this.w = w;
    this.index = index;
    this.objects = new Map();
    this.batch = [];
    this.mats = new Map();
    this.geos = new Map();
    this.targets = [];
    this.ropes = [];
    this.handrails = [];
    this.marks = [];
    this.shots = [];
    this.contactLines = null;
    this.sleepTick = -1;
    const s = (this.scene = new T.Scene()),
      span = views[index][4];
    s.background = new T.Color(0xe6effc);
    s.fog = new T.Fog(0xe6effc, span * 2.45, span * 4.3);
    s.add(new T.HemisphereLight(0xf5faff, 0xc4cdf3, 1.91));
    const sun = new T.DirectionalLight(0xfff5e6, 2.09);
    sun.position.set(-0.75 * span, span * 1.5, span * 0.62);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.00024;
    sun.shadow.normalBias = 0.015;
    let c = sun.shadow.camera;
    c.left = c.bottom = -span * 0.69;
    c.right = c.top = span * 0.69;
    c.near = 0.1;
    c.far = span * 4;
    c.updateProjectionMatrix();
    s.add(sun);
    const rim = new T.DirectionalLight(0xe7f4ff, 0.9);
    rim.position.set(3, 4, -6);
    s.add(rim);
    let y = w.fixed.find((b) => b.tag === 'floor')?.hi[1] ?? (index === 5 ? -0.2 : index === 6 ? -3.9 : -0.33);
    this.ground = y -= skin;
    const floor = this.mesh(new T.PlaneGeometry(500, 500), floorMaterial(), [0, y, 0], s, false);
    floor.rotation.x = -PI / 2;
    this.blob = texture(128, (c, s) => {
      let g = c.createRadialGradient(64, 64, 5, 64, 64, 64);
      g.addColorStop(0, '#24436cba');
      g.addColorStop(0.52, '#29436d6f');
      g.addColorStop(1, '#24446500');
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });
    const deck = w.fixed.find((b) => b.tag === 'deck');
    if (deck) {
      const r = deck.rad;
      this.cylinder(r, 0.235, [0, -0.143, 0], navy);
      this.cylinder(r + 0.016, 0.115, [0, -0.075, 0], 0xb2c7dd);
      this.cylinder(r + 0.022, 0.036, [0, -0.018, 0], white);
      let disk = this.mesh(
        new T.CircleGeometry(r, 120),
        new T.MeshStandardMaterial({ map: texture(2048, deckPrint) }),
        [0, 0.002, 0],
        s,
        false,
      );
      disk.rotation.x = -PI / 2;
      this.shadow(null, [0, y + 0.003, 0], r * 2.68, 0.63);
      this.shadow(w.stack[0], [0, 0.007, 0], index ? 5.9 : 5, 0.64);
      for (let i = 0; i < 12; i++) {
        let angle = (PI * i) / 6;
        let seg = this.mesh(
          new T.CylinderGeometry(r + 0.019, r + 0.019, 0.07, 12, 1, true, angle - 0.073, 0.146),
          this.mat(blue),
          [0, -0.081, 0],
          s,
          false,
        );
        seg.receiveShadow = true;
      }
    }
    if (index === 7) this.setupBatch();
    if (index === 6) this.gyroGuides();
    for (let b of w.bodies) this.attach(b);
    if (index === 5) this.bulletSetup();
    if (index === 3) this.bridgeSetup();
    this.drawDebugSetup();
    this.fit();
    this.sync();
  }
  mat(color) {
    if (!this.mats.has(color))
      this.mats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.57, metalness: 0.055 }));
    return this.mats.get(color);
  }
  geo(key, f) {
    if (!this.geos.has(key)) this.geos.set(key, f());
    return this.geos.get(key);
  }
  mesh(g, m, p = V(), parent = this.scene, cast = true) {
    let mesh = new T.Mesh(g, m);
    mesh.position.set(...p);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  box(size, p, color, parent, r = 0.03, cast = true) {
    return this.mesh(
      this.geo('b' + size + ',' + r, () => bevelBox(size, r)),
      this.mat(color),
      p,
      parent,
      cast,
    );
  }
  cylinder(r, h, p, col, parent) {
    return this.mesh(
      this.geo('c' + r + ',' + h, () => new T.CylinderGeometry(r, r, h, r < 0.15 ? 12 : 100)),
      this.mat(col),
      p,
      parent,
    );
  }
  shadow(b, p, d, opacity) {
    const m = new T.MeshBasicMaterial({ map: this.blob, transparent: true, opacity, depthWrite: false });
    let disk = this.mesh(
      this.geo('plane', () => new T.PlaneGeometry(1, 1)),
      m,
      p,
      this.scene,
      false,
    );
    disk.rotation.x = -PI / 2;
    disk.scale.set(d, d, 1);
    disk.receiveShadow = false;
    if (b) this.marks.push({ disk, b, y: p[1], opacity });
  }
  attach(b) {
    if (['floor', 'deck', 'bowl', 'grain', 'base'].includes(b.tag)) return;
    const root = new T.Group();
    this.scene.add(root);
    let col = b.color || gold,
      main;
    if (b.tag === 'gyro') {
      for (let piece of b.meta) main = this.box(piece.size, V(0, piece.y), gold, root, 0.08);
      for (let i of [-1, 1]) {
        this.box([0.43, 0.498, 0.559], [i * 1.752, 0.76, 0], blue, root, 0.055);
        this.box([0.075, 0.49, 0.55], [i * 1.44, 0.76, 0], navy, root, 0.018);
      }
      this.box([0.51, 0.29, 0.566], [0, -1.925, 0], navy, root, 0.04);
      for (let z of [-1, 1]) {
        let cap = this.cylinder(0.155, 0.025, [0, 0.76, 0.272 * z], ice, root);
        cap.rotation.x = PI / 2;
        this.box([0.162, 0.034, 0.025], [0, 0.76, 0.29 * z], navy, root, 0.01);
      }
    } else if (b.kind === 'box') {
      const size = mul(b.h, 2);
      main = this.box(size, V(), col, root, b.tag === 'module' ? 0.038 : b.tag === 'tile' ? 0.013 : 0.026);
      if (b.tag === 'module') {
        const m = new T.MeshBasicMaterial({
          map: labelPrint(b.meta, col === blue),
          transparent: true,
          depthWrite: false,
        });
        for (let sign of [-1, 1]) {
          let label = this.mesh(
            this.geo('label', () => new T.PlaneGeometry(2.02, 0.53)),
            m,
            [0, 0, 1.026 * sign],
            root,
            false,
          );
          if (sign < 0) label.rotation.y = PI;
          for (let j of [-1, 1]) {
            let pad = this.box(
              [0.016, 0.16, 0.28],
              [sign * 1.024, 0, j * 0.68],
              col === blue ? 0x163ea6 : col === coral ? 0xca4422 : 0xe79013,
              root,
              0.012,
              false,
            );
            pad.receiveShadow = false;
            this.box(
              [0.018, 0.095, 0.205],
              [sign * 1.026, 0.004, j * 0.68],
              col === blue ? 0x2559ce : col === coral ? 0xf85530 : 0xffb632,
              root,
              0.013,
              false,
            );
          }
        }
      } else if (b.tag === 'wood') {
        for (let i of [-1, 1]) this.box([0.008, 0.14, 0.35], [i * 1.295, 0, 0], 0xdc8b34, root, 0.01, false);
      } else if (b.tag === 'tile') {
        const dot = this.cylinder(0.041, 0.112, V(0, 0.27), white, root);
        dot.rotation.z = PI / 2;
      } else if (b.tag === 'cargo') {
        for (let j of [-1, 1]) this.box([0.162, 1.435, 1.435], [0.45 * j, 0, 0], navy, root);
        this.box([0.59, 0.24, 0.01], V(0, 0, 0.711), white, root);
        for (let j = -1; j < 2; j++)
          this.box([0.06, 0.158, 0.014], V(j * 0.115, 0, 0.715), blue, root).rotation.z = -0.36;
      } else if (b.tag === 'plank') {
        for (let j of [-1, 1]) {
          this.box([0.6, 0.215, 0.17], [0, 0, j * 1.03], navy, root);
          this.cylinder(0.061, 0.022, [0, 0.11, j * 1.03], ice, root);
        }
      } else if (b.tag === 'stair')
        this.box([0.071, 0.03, 3.5], [b.h[0] - 0.045, b.h[1] - 0.01, 0], blue, root, 0.01);
      else if (b.tag === 'pier') {
        for (let z of [-1, 1]) {
          this.box([0.52, 7.2, 0.49], [0, -2.36, z], ice, root);
          this.box([0.55, 0.23, 0.52], [0, 1.19, z], blue, root);
        }
      } else if (b.tag === 'wall') {
        main.material = new T.MeshStandardMaterial({
          color: 0x4085ff,
          transparent: true,
          opacity: 0.52,
          roughness: 0.35,
          side: T.DoubleSide,
        });
        for (let i of [-1, 1]) {
          this.box([0.08, 0.09, 5.59], [0, 2.75 * i, 0], blue, root);
          this.box([0.08, 5.59, 0.09], [0, 0, 2.75 * i], blue, root);
        }
      }
    } else if (b.kind === 'capsule') {
      main = this.mesh(
        this.geo('cap' + b.r + ',' + b.l, () => new T.CapsuleGeometry(b.r, b.l * 2, 8, 16)),
        this.mat(col),
        V(),
        root,
      );
    } else if (b.kind === 'sphere') {
      main = this.mesh(
        this.geo('sphere' + b.r, () => new T.SphereGeometry(b.r, 24, 15)),
        this.mat(col),
        V(),
        root,
      );
      if (b.tag === 'head') {
        this.box([0.146, 0.17, 0.406], [0.176, 0.014, 0], navy, root, 0.061);
        this.box([0.133, 0.035, 0.22], [0.189, 0.032, 0], 0x5df4ff, root, 0.016);
        for (let i of [-1, 1])
          this.mesh(
            this.geo('ear', () => new T.SphereGeometry(0.087, 14, 10)),
            this.mat(blue),
            [0, 0, i * 0.221],
            root,
          );
      }
    }
    if (!main) return;
    this.objects.set(b, { root, main, orig: main.material });
    root.userData.body = b;
    if (b.im) this.targets.push(root);
    if (b.tag === 'bullet') this.shots.push({ b, root });
  }
  setupBatch() {
    const triangles = this.w.fixed.filter((b) => b.tag === 'bowl');
    this.mesh(
      terrainGeometry(triangles),
      new T.MeshStandardMaterial({
        color: 0xc0dcff,
        transparent: true,
        opacity: 0.39,
        side: T.DoubleSide,
        depthWrite: false,
      }),
      V(),
      this.scene,
      false,
    );
    this.cylinder(8.68, 0.26, V(0, -0.13), 0xe1edff);
    const rim = this.mesh(new T.TorusGeometry(10.7, 0.095, 8, 24), this.mat(blue), V(0, 3.65));
    rim.rotation.x = PI / 2;
    this.shadow(null, V(0, -0.323), 23, 0.65);
    for (let [kind, geo, scale] of [
      ['sphere', new T.SphereGeometry(1, 10, 7), (b) => b.r],
      ['capsule', new T.CapsuleGeometry(0.75, 1.22, 3, 9), (b) => b.r / 0.75],
      ['box', new T.BoxGeometry(2, 2, 2), (b) => b.h[0]],
      ['hull', new T.OctahedronGeometry(1), (b) => b.h[0]],
    ]) {
      let bs = this.w.moving.filter((b) => b.kind === kind),
        mesh = new T.InstancedMesh(geo, this.mat(0xffffff), bs.length);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.userData.list = bs;
      this.scene.add(mesh);
      this.targets.push(mesh);
      this.batch.push({ mesh, bs, scale });
    }
  }
  gyroGuides() {
    for (let i = 0; i < 3; i++) {
      let ring = this.mesh(
        new T.RingGeometry(2.64, 2.651, 128),
        new T.MeshBasicMaterial({ color: 0x5b8ed8, side: T.DoubleSide, transparent: true, opacity: 0.58 }),
        V(),
        this.scene,
        false,
      );
      if (i === 1) ring.rotation.y = PI / 2;
      if (i === 2) ring.rotation.x = PI / 2;
    }
    this.scene.add(new T.ArrowHelper(tv(this.w.L), tv(mul(this.w.L, -3.35)), 6.7, blue, 0.23, 0.13));
  }
  bulletSetup() {
    this.holes = [];
    for (let i = 0; i < 100; i++) {
      const p = [-0.026, -0.5 + 1 + Math.floor(i / 10) * 0.5, ((i % 10) - 4.5) * 0.5];
      let m = this.cylinder(0.092, 0.014, p, ice);
      m.rotation.z = PI / 2;
      this.holes.push(m);
    }
    this.trails = this.lineBuffer(200, 0xff761b, false);
  }
  bridgeSetup() {
    for (let i of [-1, 1])
      for (let j of this.w.joints) {
        let m = this.cylinder(0.04, 1, V(), navy);
        this.ropes.push({ m, i, j });
        if (j !== this.w.joints[0]) {
          let prev = this.w.joints[this.w.joints.indexOf(j) - 1];
          this.handrails.push({ m: this.cylinder(0.045, 1, V(), navy), i, j, prev });
        }
      }
  }
  lineBuffer(n, color, overlay) {
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
    let obj = new T.LineSegments(
      g,
      new T.LineBasicMaterial({ color, depthTest: !overlay, transparent: true, opacity: 0.94 }),
    );
    obj.frustumCulled = false;
    obj.renderOrder = 6;
    this.scene.add(obj);
    return obj;
  }
  drawDebugSetup() {
    this.contactLines = this.lineBuffer(50000, 0xe62d70, true);
    this.grabLine = this.lineBuffer(2, blue, true);
    let geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(75000), 3));
    let points = new T.Points(
      geo,
      new T.PointsMaterial({
        color: 0xff5a00,
        size: 6 * this.renderer.getPixelRatio(),
        sizeAttenuation: false,
        depthTest: false,
        transparent: true,
      }),
    );
    points.frustumCulled = false;
    points.renderOrder = 7;
    this.scene.add(points);
    this.dots = points;
  }
  debugDraw() {
    const w = this.w,
      L = this.contactLines,
      D = this.dots;
    D.visible = this.debug.points;
    L.visible = this.debug.normals;
    if (!D.visible && !L.visible) return;
    let i = 0;
    const push = (p, n) => {
      if (i >= 25000) return;
      D.geometry.attributes.position.setXYZ(i, ...p);
      L.geometry.attributes.position.setXYZ(i * 2, ...p);
      L.geometry.attributes.position.setXYZ(i * 2 + 1, ...mad(p, n, this.index === 7 ? 0.21 : 0.39));
      i++;
    };
    for (let c of w.contacts) push(c.p, c.f.n);
    // Sleeping manifolds are omitted by the solver. Reconstruct their display on demand.
    if (this.sleepTick !== w.tick || this.sleepCount !== w.moving.length) {
      this.sleepTick = w.tick;
      this.sleepCount = w.moving.length;
      this.restPoints = [];
      const sorted = w.moving.filter((b) => b.active && b.sleep).sort((a, b) => a.lo[0] - b.lo[0]);
      const collect = (a, b) => {
        if (!overlap(a, b)) return;
        let patch = collide(a, b);
        if (patch) for (let [p] of patch[1]) this.restPoints.push([p, patch[0]]);
      };
      for (let k = 0; k < sorted.length; k++) {
        let a = sorted[k];
        for (let b of w.fixed) collect(b, a);
        for (let j = k + 1; j < sorted.length && sorted[j].lo[0] <= a.hi[0]; j++) collect(a, sorted[j]);
      }
    }
    for (let [p, n] of this.restPoints || []) push(p, n);
    for (let o of [D, L]) {
      o.geometry.setDrawRange(0, i * (o === L ? 2 : 1));
      o.geometry.attributes.position.needsUpdate = true;
    }
  }
  sync() {
    for (let [b, { root, main, orig }] of this.objects) {
      root.visible = b.active;
      if (!b.active) continue;
      root.position.set(...b.p);
      root.quaternion.set(...b.q);
      main.material = this.debug.sleep && b.sleep ? this.mat(0x16c9b1) : orig;
    }
    for (let { mesh, bs, scale } of this.batch) {
      let t = this.tmp,
        col = new T.Color();
      for (let i = 0; i < bs.length; i++) {
        let b = bs[i];
        t.position.set(...b.p);
        t.quaternion.set(...b.q);
        t.scale.setScalar(scale(b));
        t.updateMatrix();
        mesh.setMatrixAt(i, t.matrix);
        mesh.setColorAt(i, col.set(this.debug.sleep && b.sleep ? 0x16c9b1 : b.color));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.boundingSphere = null;
    }
    for (let { b, disk, y, opacity } of this.marks) {
      disk.position.set(b.p[0], y, b.p[2]);
      disk.visible = b.active && Math.hypot(b.p[0], b.p[2]) < 2.4;
      disk.material.opacity = opacity / clamp(2 * b.p[1], 1, 8);
    }
    for (let { m, i, j } of this.ropes) {
      let end = world(j.a, j.pa),
        start = world(j.b, j.pb);
      end[2] = start[2] = i * 1.03;
      let p = tv(add(end, V(0, 0.77))),
        q = tv(start),
        d = p.clone().sub(q);
      m.position.lerpVectors(p, q, 0.5);
      m.quaternion.setFromUnitVectors(tv(Y), d.clone().normalize());
      m.scale.y = d.length();
    }
    for (let { m, i, j, prev } of this.handrails) {
      let p = tv(world(prev.a, prev.pa)),
        q = tv(world(j.a, j.pa));
      p.z = q.z = i * 1.03;
      p.y += 0.77;
      q.y += 0.77;
      let d = p.clone().sub(q);
      m.position.lerpVectors(p, q, 0.5);
      m.quaternion.setFromUnitVectors(tv(Y), d.clone().normalize());
      m.scale.y = d.length();
    }
    if (this.index === 5) {
      let n = 0,
        arr = this.trails.geometry.attributes.position;
      for (let i = 0; i < 100; i++) this.holes[i].visible = !!this.shots[this.shots.length - 100 + i].b.wallHit;
      for (let { b } of this.shots)
        if (b.active && n < 198) {
          arr.setXYZ(n++, ...b.p);
          arr.setXYZ(n++, ...mad(b.p, b.v, -0.008));
        }
      this.trails.geometry.setDrawRange(0, n);
      arr.needsUpdate = true;
    }
    let drag = this.w.drag;
    this.grabLine.visible = !!drag;
    if (drag) {
      let g = this.grabLine.geometry;
      g.attributes.position.setXYZ(0, ...world(drag.b, drag.at));
      g.attributes.position.setXYZ(1, ...drag.to);
      g.attributes.position.needsUpdate = true;
    }
    this.debugDraw();
  }
  fit() {
    let [target, yaw, pitch] = views[this.index];
    this.target = tv(target);
    this.yaw = yaw;
    this.pitch = pitch;
    this.zoom = 1;
    this.resize();
  }
  resize() {
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.setSize(innerWidth, innerHeight, false);
    const camera = this.camera;
    camera.aspect = innerWidth / innerHeight;
    let mobile = innerWidth <= 700 && innerHeight > innerWidth;
    this.mobile = mobile;
    let shift = [0, 0, 0.047, 0.079, 0.065, 0.05, 0.04, 0.078][this.index];
    const wideScene = [2, 3, 4, 7].includes(this.index);
    let dx = mobile ? (wideScene ? 0.055 : 0) : -shift;
    let dy = mobile ? 0.021 : innerHeight < 600 ? 0.119 : 0.092;
    camera.setViewOffset(innerWidth, innerHeight, innerWidth * dx, innerHeight * dy, innerWidth, innerHeight);
    camera.updateProjectionMatrix();
    this.orbit();
  }
  orbit() {
    let aspect = innerWidth / innerHeight,
      span = views[this.index][3],
      scale = this.mobile
        ? Math.max(1.18, [0.49, 0.62, 1.08, 1.44, 1.22, 1, 1, 1.08][this.index] / aspect)
        : Math.max(1, [1.06, 1.1, 1.36, 1.56, 1.4, 1.25, 1.23, 1.36][this.index] / aspect);
    let r = (span * scale * this.zoom) / (2 * Math.tan((this.camera.fov * PI) / 360)),
      d = r * Math.cos(this.pitch);
    this.camera.position
      .set(d * Math.sin(this.yaw), r * Math.sin(this.pitch), d * Math.cos(this.yaw))
      .add(this.target);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
    this.scene.fog.near = r * 1.03;
    this.scene.fog.far = r * 1.88;
  }
  cast(e) {
    this.ray.setFromCamera(
      new T.Vector2((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight),
      this.camera,
    );
    return this.ray.ray;
  }
  pick(e) {
    this.cast(e);
    for (let h of this.ray.intersectObjects(this.targets, true)) {
      let obj = h.object,
        b = obj.userData.list?.[h.instanceId];
      while (!b && obj) {
        b = obj.userData.body;
        obj = obj.parent;
      }
      if (b?.active) return { b, p: h.point };
    }
  }
  render() {
    this.sync();
    this.renderer.render(this.scene, this.camera);
  }
}
