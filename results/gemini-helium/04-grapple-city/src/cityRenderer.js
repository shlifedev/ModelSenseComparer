// High-performance merged-chunk 2.4km city renderer, sky dome shader,
// harbor ocean shader, instanced road traffic, and time-attack gates.

import * as THREE from 'three';
import { KIND, WATER_Z, CITY_HALF } from './cityData.js';
import { createCityTextures } from './textures.js';
import { createRng } from './rng.js';

const UV_SCALE = {
  [KIND.GLASS_BLUE]: 34,
  [KIND.GLASS_SLATE]: 34,
  [KIND.GLASS_TEAL]: 34,
  [KIND.CONCRETE_WARM]: 28,
  [KIND.BRICK_OCHRE]: 28,
  [KIND.STEEL_FRAME]: 26,
  [KIND.WAREHOUSE]: 26,
  [KIND.CONTAINER_RED]: 14,
  [KIND.CONTAINER_TEAL]: 14,
  [KIND.CONTAINER_AMBER]: 14,
  [KIND.CONTAINER_NAVY]: 14,
  [KIND.CRANE_YELLOW]: 8,
  [KIND.CRANE_RED]: 8,
  [KIND.ROOF_DARK]: 22,
  [KIND.SILO]: 18,
  [KIND.BRIDGE]: 22,
};

function makeGeometryBuilder() {
  const pos = [];
  const norm = [];
  const uv = [];
  const col = [];
  const idx = [];
  let vtx = 0;

  function pushQuad(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, nx, ny, nz, uMax, vMax, r, g, b) {
    pos.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    uv.push(0, 0, uMax, 0, uMax, vMax, 0, vMax);
    col.push(r, g, b, r, g, b, r, g, b, r, g, b);
    idx.push(vtx, vtx + 1, vtx + 2, vtx, vtx + 2, vtx + 3);
    vtx += 4;
  }

  function addBox(b, cr, cg, cb, includeBottom = false) {
    const x0 = b.minX, x1 = b.maxX;
    const y0 = b.minY, y1 = b.maxY;
    const z0 = b.minZ, z1 = b.maxZ;
    const w = x1 - x0;
    const h = y1 - y0;
    const d = z1 - z0;
    const sc = UV_SCALE[b.kind] || 28;
    const vScale = Math.max(0.25, h / sc);
    const uX = Math.max(0.25, w / sc);
    const uZ = Math.max(0.25, d / sc);

    // Subtle directional AO per face for crisp silhouette readability
    // +Z (South/front)
    pushQuad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, 0, 0, 1, uX, vScale, cr * 0.98, cg * 0.98, cb * 0.98);
    // -Z (North/back)
    pushQuad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, 0, 0, -1, uX, vScale, cr * 0.86, cg * 0.88, cb * 0.94);
    // +X (East)
    pushQuad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, 1, 0, 0, uZ, vScale, cr * 1.0, cg * 0.98, cb * 0.95);
    // -X (West)
    pushQuad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, -1, 0, 0, uZ, vScale, cr * 0.82, cg * 0.85, cb * 0.92);
    if (includeBottom) {
      pushQuad(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, 0, -1, 0, uX, uZ, cr * 0.65, cg * 0.65, cb * 0.7);
    }
  }

  function addRoofTop(b, cr, cg, cb) {
    const x0 = b.minX, x1 = b.maxX, y1 = b.maxY, z0 = b.minZ, z1 = b.maxZ;
    const uX = Math.max(0.5, (x1 - x0) / 22);
    const uZ = Math.max(0.5, (z1 - z0) / 22);
    pushQuad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, 0, 1, 0, uX, uZ, cr, cg, cb);
  }

  function toGeometry() {
    if (vtx === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    return geo;
  }

  return { addBox, addRoofTop, toGeometry };
}

function tintForBox(b) {
  const t = b.tint || 0;
  const v = 0.88 + t * 0.24;
  switch (b.kind) {
    case KIND.CONTAINER_RED: return [0.76 * v, 0.24 * v, 0.20 * v];
    case KIND.CONTAINER_TEAL: return [0.16 * v, 0.56 * v, 0.58 * v];
    case KIND.CONTAINER_AMBER: return [0.85 * v, 0.55 * v, 0.16 * v];
    case KIND.CONTAINER_NAVY: return [0.18 * v, 0.28 * v, 0.48 * v];
    case KIND.CRANE_YELLOW: return [0.92, 0.68, 0.14];
    case KIND.CRANE_RED: return [0.80, 0.26, 0.20];
    case KIND.BRIDGE: return [0.72, 0.86, 0.98];
    default: return [v, v, v];
  }
}

export function buildCityScene(city) {
  const textures = createCityTextures();
  const group = new THREE.Group();

  // Shared materials (few draw calls for massive 2.4km city!)
  const matMap = {
    glassBlue: new THREE.MeshStandardMaterial({ map: textures.glassBlue, vertexColors: true, roughness: 0.22, metalness: 0.62 }),
    glassSlate: new THREE.MeshStandardMaterial({ map: textures.glassSlate, vertexColors: true, roughness: 0.26, metalness: 0.56 }),
    glassTeal: new THREE.MeshStandardMaterial({ map: textures.glassTeal, vertexColors: true, roughness: 0.24, metalness: 0.58 }),
    concreteWarm: new THREE.MeshStandardMaterial({ map: textures.concreteWarm, vertexColors: true, roughness: 0.88, metalness: 0.05 }),
    brickOchre: new THREE.MeshStandardMaterial({ map: textures.brickOchre, vertexColors: true, roughness: 0.92, metalness: 0.04 }),
    steelFrame: new THREE.MeshStandardMaterial({ map: textures.steelFrame, vertexColors: true, roughness: 0.68, metalness: 0.45 }),
    warehouse: new THREE.MeshStandardMaterial({ map: textures.warehouse, vertexColors: true, roughness: 0.78, metalness: 0.25 }),
    container: new THREE.MeshStandardMaterial({ map: textures.container, vertexColors: true, roughness: 0.64, metalness: 0.32 }),
    crane: new THREE.MeshStandardMaterial({ map: textures.crane, vertexColors: true, roughness: 0.58, metalness: 0.5 }),
    silo: new THREE.MeshStandardMaterial({ map: textures.silo, vertexColors: true, roughness: 0.46, metalness: 0.48 }),
    roof: new THREE.MeshStandardMaterial({ map: textures.roof, vertexColors: true, roughness: 0.9, metalness: 0.08 }),
    bridge: new THREE.MeshStandardMaterial({ map: textures.glassBlue, vertexColors: true, roughness: 0.25, metalness: 0.65, emissive: new THREE.Color('#203b54'), emissiveIntensity: 0.45 }),
  };

  function matKeyForKind(kind) {
    switch (kind) {
      case KIND.GLASS_BLUE: return 'glassBlue';
      case KIND.GLASS_SLATE: return 'glassSlate';
      case KIND.GLASS_TEAL: return 'glassTeal';
      case KIND.CONCRETE_WARM: return 'concreteWarm';
      case KIND.BRICK_OCHRE: return 'brickOchre';
      case KIND.STEEL_FRAME: return 'steelFrame';
      case KIND.WAREHOUSE: return 'warehouse';
      case KIND.CONTAINER_RED:
      case KIND.CONTAINER_TEAL:
      case KIND.CONTAINER_AMBER:
      case KIND.CONTAINER_NAVY: return 'container';
      case KIND.CRANE_YELLOW:
      case KIND.CRANE_RED: return 'crane';
      case KIND.SILO: return 'silo';
      case KIND.BRIDGE: return 'bridge';
      default: return 'roof';
    }
  }

  // Merge geometries in 600m spatial chunks for crisp frustum culling & ~60 draw calls total
  const CHUNK = 600;
  const chunkBuilders = new Map();
  const roofBuilders = new Map();

  function getBuilder(map, key) {
    let b = map.get(key);
    if (!b) {
      b = makeGeometryBuilder();
      map.set(key, b);
    }
    return b;
  }

  for (let i = 0; i < city.aabbs.length; i++) {
    const b = city.aabbs[i];
    const cx = Math.floor(((b.minX + b.maxX) * 0.5) / CHUNK);
    const cz = Math.floor(((b.minZ + b.maxZ) * 0.5) / CHUNK);
    const mKey = matKeyForKind(b.kind);
    const key = `${cx}_${cz}_${mKey}`;
    const [cr, cg, cb] = tintForBox(b);
    getBuilder(chunkBuilders, key).addBox(b, cr, cg, cb, b.minY > 0.5);

    const roofKey = `${cx}_${cz}`;
    const rCol = b.isCrane ? [cr, cg, cb] : [0.76 + (b.tint || 0) * 0.14, 0.78 + (b.tint || 0) * 0.12, 0.82 + (b.tint || 0) * 0.1];
    getBuilder(roofBuilders, roofKey).addRoofTop(b, rCol[0], rCol[1], rCol[2]);
  }

  for (const [key, builder] of chunkBuilders.entries()) {
    const geo = builder.toGeometry();
    if (!geo) continue;
    const parts = key.split('_');
    const mKey = parts[2];
    const mesh = new THREE.Mesh(geo, matMap[mKey]);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  for (const builder of roofBuilders.values()) {
    const geo = builder.toGeometry();
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, matMap.roof);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // City ground road grid covering entire land area north of harbor seawall
  const landDepth = WATER_Z - (-CITY_HALF - 400);
  const landWidth = CITY_HALF * 2 + 800;
  const roadTex = textures.road;
  roadTex.repeat.set(landWidth / city.blockPitch, landDepth / city.blockPitch);
  const groundMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.94,
    metalness: 0.05,
  });
  const groundGeo = new THREE.PlaneGeometry(landWidth, landDepth);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.set(0, 0, (-CITY_HALF - 400 + WATER_Z) * 0.5);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Concrete harbor quay apron wall along WATER_Z
  const quayGeo = new THREE.BoxGeometry(landWidth, 12, 26);
  const quayMat = new THREE.MeshStandardMaterial({ color: '#6b7076', roughness: 0.9 });
  const quayMesh = new THREE.Mesh(quayGeo, quayMat);
  quayMesh.position.set(0, -6.02, WATER_Z + 12);
  group.add(quayMesh);

  // Shimmering Harbor Ocean Water Shader south of WATER_Z!
  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.45, 0.36, 0.82).normalize() },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz * 0.035;
        float w1 = sin(p.x * 1.4 + uTime * 1.2) * cos(p.y * 1.9 - uTime * 0.9);
        float w2 = sin(p.x * 3.1 - p.y * 2.3 + uTime * 1.9) * 0.5;
        vec3 n = normalize(vec3((w1 + w2) * 0.08, 1.0, (w1 - w2) * 0.08));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
        vec3 deep = vec3(0.05, 0.19, 0.30);
        vec3 skyRef = vec3(0.68, 0.78, 0.89);
        vec3 col = mix(deep, skyRef, fres * 0.72 + 0.12);
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(n, H), 0.0), 96.0);
        col += vec3(1.0, 0.88, 0.65) * spec * 1.4;
        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-pow(dist * 0.00058, 2.0));
        col = mix(col, vec3(0.84, 0.82, 0.80), clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const waterGeo = new THREE.PlaneGeometry(5200, 2600);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, -1.8, WATER_Z + 1300);
  group.add(waterMesh);

  // Rooftop spires, helipads & blinking aviation beacons
  const spireGeo = new THREE.CylinderGeometry(0.18, 0.9, 1, 6);
  const spireMat = new THREE.MeshStandardMaterial({ color: '#cfd8e3', metalness: 0.75, roughness: 0.35 });
  const spires = city.visuals.filter((v) => v.type === 'spire');
  if (spires.length > 0) {
    const inst = new THREE.InstancedMesh(spireGeo, spireMat, spires.length);
    const dummy = new THREE.Object3D();
    spires.forEach((s, i) => {
      dummy.position.set(s.x, s.y + s.h * 0.5, s.z);
      dummy.scale.set(1, s.h, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  const pads = city.visuals.filter((v) => v.type === 'helipad');
  if (pads.length > 0) {
    const padGeo = new THREE.PlaneGeometry(2, 2);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshBasicMaterial({ map: textures.helipad, transparent: true, depthWrite: false });
    const inst = new THREE.InstancedMesh(padGeo, padMat, pads.length);
    const dummy = new THREE.Object3D();
    pads.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.set(p.r, 1, p.r);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // Crane & spire red warning beacons
  const beaconPoints = [];
  for (const s of spires) beaconPoints.push({ x: s.x, y: s.y + s.h + 0.5, z: s.z });
  for (const c of city.cranes) beaconPoints.push({ x: c.x, y: c.y, z: c.z });
  const beaconGeo = new THREE.SphereGeometry(0.95, 6, 6);
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff4232' });
  if (beaconPoints.length > 0) {
    const inst = new THREE.InstancedMesh(beaconGeo, beaconMat, beaconPoints.length);
    const dummy = new THREE.Object3D();
    beaconPoints.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // Sky Dome (bright, crisp late-afternoon sunlit skyline!)
  const skyUniforms = {
    uSunDir: { value: new THREE.Vector3(-0.45, 0.36, 0.82).normalize() },
    uTime: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 zenith = vec3(0.18, 0.42, 0.74);
        vec3 mid = vec3(0.49, 0.69, 0.88);
        vec3 horizon = vec3(0.93, 0.83, 0.72);
        vec3 sky = mix(horizon, mid, smoothstep(0.0, 0.28, h));
        sky = mix(sky, zenith, smoothstep(0.22, 0.88, h));
        // Soft sun glow & disc
        float sDot = max(dot(d, uSunDir), 0.0);
        sky += vec3(1.0, 0.78, 0.50) * pow(sDot, 8.0) * 0.34;
        sky += vec3(1.0, 0.94, 0.82) * smoothstep(0.9965, 0.999, sDot) * 1.4;
        // High wispy procedural clouds
        if (d.y > 0.04) {
          vec2 cuv = d.xz / (d.y + 0.18) * 1.6 + vec2(uTime * 0.008, uTime * 0.003);
          float cl = noise(cuv) * 0.6 + noise(cuv * 2.2) * 0.4;
          float mask = smoothstep(0.56, 0.82, cl) * smoothstep(0.04, 0.22, d.y);
          sky = mix(sky, vec3(1.0, 0.95, 0.90), mask * 0.48);
        }
        if (d.y < 0.0) {
          sky = mix(horizon * 0.88, vec3(0.52, 0.58, 0.65), smoothstep(0.0, -0.25, d.y));
        }
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(3600, 28, 16), skyMat);
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // Subtle distant district landmark towers / harbor breakwater hills outside 1.6km
  const islandMat = new THREE.MeshStandardMaterial({ color: '#6b7e8c', roughness: 0.95 });
  const islandGeo = new THREE.ConeGeometry(1, 1, 7);
  const islands = [
    { x: -950, z: 1850, r: 420, h: 120 },
    { x: 450, z: 2050, r: 580, h: 165 },
    { x: 1450, z: 1680, r: 390, h: 110 },
  ];
  islands.forEach((is) => {
    const m = new THREE.Mesh(islandGeo, islandMat);
    m.position.set(is.x, is.h * 0.25 - 12, is.z);
    m.scale.set(is.r, is.h, is.r * 0.65);
    group.add(m);
  });

  // Animated Road Traffic (InstancedMesh cars cruising avenues!)
  const traffic = createTrafficSystem(city, group);

  // Course Checkpoint Gate visual pool
  const gatesGroup = new THREE.Group();
  group.add(gatesGroup);
  const gateRingGeo = new THREE.TorusGeometry(1, 0.085, 10, 32);
  const gateBeaconGeo = new THREE.CylinderGeometry(0.9, 1.4, 240, 12, 1, true);
  let activeGateMeshes = [];
  let activeBeacon = null;

  function setCourseGates(course, currentIndex) {
    while (gatesGroup.children.length > 0) gatesGroup.remove(gatesGroup.children[0]);
    activeGateMeshes = [];
    activeBeacon = null;
    if (!course) return;
    course.gates.forEach((g, idx) => {
      const isNext = idx === currentIndex;
      const done = idx < currentIndex;
      const mat = new THREE.MeshBasicMaterial({
        color: done ? '#4ade80' : isNext ? '#38e8ff' : '#fbbf24',
        transparent: true,
        opacity: done ? 0.28 : isNext ? 0.92 : 0.42,
      });
      const mesh = new THREE.Mesh(gateRingGeo, mat);
      mesh.position.set(g.x, g.y, g.z);
      mesh.scale.setScalar(g.r);
      // Orient ring perpendicular to path direction
      const prev = idx === 0 ? course.start : course.gates[idx - 1];
      const dx = g.x - prev.x;
      const dz = g.z - prev.z;
      mesh.rotation.y = Math.atan2(dx, dz);
      gatesGroup.add(mesh);
      activeGateMeshes.push({ mesh, g, mat });
    });

    const beaconMat = new THREE.MeshBasicMaterial({
      color: '#38e8ff',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    activeBeacon = new THREE.Mesh(gateBeaconGeo, beaconMat);
    gatesGroup.add(activeBeacon);
    updateCourseGates(course, currentIndex, 0);
  }

  function updateCourseGates(course, currentIndex, t) {
    if (!course) return;
    activeGateMeshes.forEach(({ mesh, g, mat }, idx) => {
      const isNext = idx === currentIndex;
      const done = idx < currentIndex;
      mat.color.set(done ? '#4ade80' : isNext ? '#38f2ff' : '#fbbf24');
      mat.opacity = done ? 0.2 : isNext ? 0.88 + Math.sin(t * 5) * 0.1 : 0.35;
      const pulse = isNext ? 1 + Math.sin(t * 4) * 0.045 : 1;
      mesh.scale.setScalar(g.r * pulse);
      mesh.rotation.z = t * (isNext ? 1.1 : 0.25);
    });
    if (activeBeacon && currentIndex < course.gates.length) {
      const ng = course.gates[currentIndex];
      activeBeacon.visible = true;
      activeBeacon.position.set(ng.x, ng.y + 80, ng.z);
    } else if (activeBeacon) {
      activeBeacon.visible = false;
    }
  }

  return {
    group,
    textures,
    skyDome,
    setCourseGates,
    updateCourseGates,
    update(dt, t, camPos) {
      waterUniforms.uTime.value = t;
      skyUniforms.uTime.value = t;
      skyDome.position.copy(camPos);
      traffic.update(dt);
    },
  };
}

function createTrafficSystem(city, parent) {
  const rng = createRng(city.seed + 777);
  const count = 165;
  const cars = [];
  const roads = city.roads;

  const palette = ['#f1f5f9', '#d64545', '#3b82f6', '#f59e0b', '#1e293b', '#10b981', '#cbd5e1', '#94a3b8'];

  const bodyGeo = new THREE.BoxGeometry(2.3, 1.45, 4.9);
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.42 });
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);

  const headGeo = new THREE.BoxGeometry(1.9, 0.32, 0.25);
  const headMat = new THREE.MeshBasicMaterial({ color: '#fff5cc' });
  const headLights = new THREE.InstancedMesh(headGeo, headMat, count);

  const tailGeo = new THREE.BoxGeometry(1.9, 0.32, 0.25);
  const tailMat = new THREE.MeshBasicMaterial({ color: '#ff3b3b' });
  const tailLights = new THREE.InstancedMesh(tailGeo, tailMat, count);

  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const lane = roads[Math.floor(rng() * roads.length)];
    const pos = lane.min + rng() * (lane.max - lane.min);
    const speed = 14 + rng() * 14;
    cars.push({ lane, pos, speed });
    c.set(palette[Math.floor(rng() * palette.length)]);
    bodies.setColorAt(i, c);
  }
  bodies.instanceColor.needsUpdate = true;
  parent.add(bodies);
  parent.add(headLights);
  parent.add(tailLights);

  function sync() {
    for (let i = 0; i < count; i++) {
      const car = cars[i];
      const l = car.lane;
      if (l.axis === 'z') {
        const s = l.dir > 0 ? 1 : -1;
        dummy.position.set(l.coord, 0.78, car.pos);
        dummy.rotation.set(0, l.dir > 0 ? 0 : Math.PI, 0);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        dummy.position.set(l.coord, 0.72, car.pos + s * 2.48);
        dummy.updateMatrix();
        headLights.setMatrixAt(i, dummy.matrix);
        dummy.position.set(l.coord, 0.72, car.pos - s * 2.48);
        dummy.updateMatrix();
        tailLights.setMatrixAt(i, dummy.matrix);
      } else {
        const s = l.dir > 0 ? 1 : -1;
        dummy.position.set(car.pos, 0.78, l.coord);
        dummy.rotation.set(0, l.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        dummy.position.set(car.pos + s * 2.48, 0.72, l.coord);
        dummy.updateMatrix();
        headLights.setMatrixAt(i, dummy.matrix);
        dummy.position.set(car.pos - s * 2.48, 0.72, l.coord);
        dummy.updateMatrix();
        tailLights.setMatrixAt(i, dummy.matrix);
      }
    }
    bodies.instanceMatrix.needsUpdate = true;
    headLights.instanceMatrix.needsUpdate = true;
    tailLights.instanceMatrix.needsUpdate = true;
  }
  sync();

  return {
    update(dt) {
      for (let i = 0; i < count; i++) {
        const car = cars[i];
        car.pos += car.lane.dir * car.speed * dt;
        if (car.pos > car.lane.max) car.pos = car.lane.min;
        if (car.pos < car.lane.min) car.pos = car.lane.max;
      }
      sync();
    },
  };
}
