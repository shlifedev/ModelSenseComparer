// Procedural Three.js 3D world renderer:
// - Code-generated high-res procedural facade & asphalt textures (zero external images!)
// - World-space triplanar/box-projected UV shader on InstancedMesh (crisp unstretched windows across 2.4km city!)
// - Atmospheric sunlit golden-coastal sky dome, horizon haze, player-tracking sun shadows
// - Live street traffic (~320 vehicles), animated harbor water, drifting clouds
// - Multi-segment corner-wrapping grapple rope, target lock indicator, speed/dash VFX, and Time Attack checkpoints + Ghost

import * as THREE from 'three';
import { CITY_CFG, STATES } from './config.js';
import { PRNG } from './prng.js';
import { ProceduralCharacter } from './character.js';

/** Generate crisp architectural facade CanvasTexture completely in code. */
function createFacadeTexture(style) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = new PRNG(style.length * 9973 + 42);

  if (style === 'glass') {
    // Sleek luminous Financial District glass curtain wall (reads brightly even in skyscraper canyon shade!)
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#88b8d6');
    grad.addColorStop(0.5, '#6a9ab8');
    grad.addColorStop(1, '#5884a0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const cols = 8;
    const rows = 8;
    const cw = size / cols;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = rng.next();
        if (lit > 0.72) {
          ctx.fillStyle = lit > 0.9 ? 'rgba(255, 232, 180, 0.92)' : 'rgba(205, 238, 255, 0.78)';
        } else if (lit > 0.35) {
          ctx.fillStyle = 'rgba(138, 186, 218, 0.72)';
        } else {
          ctx.fillStyle = 'rgba(54, 86, 112, 0.78)';
        }
        ctx.fillRect(c * cw + 5, r * rh + 9, cw - 10, rh - 18);

        // Crisp sunlit sky reflection sheen
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(c * cw + 5, r * rh + 9, cw - 10, (rh - 18) * 0.38);
      }
      // Horizontal floor spandrel beam
      ctx.fillStyle = '#3c556a';
      ctx.fillRect(0, r * rh, size, 8);
      ctx.fillStyle = 'rgba(230, 245, 255, 0.28)';
      ctx.fillRect(0, r * rh + 8, size, 2);
    }
    // Vertical steel mullions
    ctx.fillStyle = '#445e74';
    for (let c = 0; c < cols; c++) {
      ctx.fillRect(c * cw, 0, 4, size);
    }
  } else if (style === 'concrete') {
    // Redevelopment District exposed concrete + recessed windows + construction accents
    ctx.fillStyle = '#aba49c';
    ctx.fillRect(0, 0, size, size);
    // Subtle concrete weathering noise
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(rng.range(0, size), rng.range(0, size), rng.range(4, 24), rng.range(2, 10));
    }
    const cols = 6;
    const rows = 6;
    const cw = size / cols;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = '#7e7871';
      ctx.fillRect(0, r * rh, size, 10);
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = rng.chance(0.22) ? '#d6a46c' : '#2a333c';
        ctx.fillRect(c * cw + 12, r * rh + 18, cw - 24, rh - 30);
        // Window frame
        ctx.strokeStyle = '#5c5852';
        ctx.lineWidth = 3;
        ctx.strokeRect(c * cw + 12, r * rh + 18, cw - 24, rh - 30);
      }
    }
  } else if (style === 'midtown') {
    // Warm Midtown sandstone/terracotta panels + terraced balconies
    ctx.fillStyle = '#c8b8a4';
    ctx.fillRect(0, 0, size, size);
    const cols = 8;
    const rows = 8;
    const cw = size / cols;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = '#9e8e7b';
      ctx.fillRect(0, r * rh, size, 7);
      for (let c = 0; c < cols; c++) {
        const lit = rng.next();
        ctx.fillStyle = lit > 0.78 ? '#ffd69a' : (lit > 0.35 ? '#485d70' : '#283542');
        ctx.fillRect(c * cw + 8, r * rh + 12, cw - 16, rh - 22);
        // Balcony ledge highlight
        ctx.fillStyle = '#dfd2c2';
        ctx.fillRect(c * cw + 4, r * rh + rh - 10, cw - 8, 5);
      }
    }
  } else if (style === 'warehouse') {
    // Harbor industrial corrugated cladding + skylights
    ctx.fillStyle = '#8b959e';
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(x, 0, 4, size);
    }
    ctx.fillStyle = '#53606c';
    ctx.fillRect(0, 0, size, 18);
    ctx.fillRect(0, size * 0.5, size, 14);
    // Clerestory industrial windows
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = '#334857';
      ctx.fillRect(c * 64 + 8, 42, 48, 36);
      ctx.fillStyle = 'rgba(235, 215, 170, 0.35)';
      ctx.fillRect(c * 64 + 10, 44, 44, 14);
    }
  } else if (style === 'container') {
    // Corrugated steel shipping container ribs
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x, 0, 6, size);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 6, 0, 4, size);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, size, size);
  } else if (style === 'crane') {
    // High-visibility truss steel lattice pattern
    ctx.fillStyle = '#d8d8d8';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 18;
    const step = 128;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        ctx.strokeRect(x, y, step, step);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + step, y + step);
        ctx.moveTo(x + step, y);
        ctx.lineTo(x, y + step);
        ctx.stroke();
      }
    }
  } else {
    // Rooftop / mechanical cap
    ctx.fillStyle = '#6c7680';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 4;
    for (let i = 0; i < size; i += 64) {
      ctx.strokeRect(i, 0, 64, size);
      ctx.strokeRect(0, i, size, 64);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Patch MeshStandardMaterial so instanced boxes compute crisp world-space box-projected UVs!
 * Windows & floors maintain exact real-world proportions regardless of building height or width!
 */
function createWorldUVBuildingMaterial(style, tileScaleMeters = 26.0, roughness = 0.45, metalness = 0.25) {
  const map = createFacadeTexture(style);
  const mat = new THREE.MeshStandardMaterial({
    map,
    roughness,
    metalness,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTileScale = { value: 1.0 / tileScaleMeters };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPosUV;
        varying vec3 vWorldNormUV;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 wpUV = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpUV = instanceMatrix * wpUV;
        #endif
        wpUV = modelMatrix * wpUV;
        vWorldPosUV = wpUV.xyz;
        vec3 wnUV = objectNormal;
        #ifdef USE_INSTANCING
          wnUV = mat3(instanceMatrix) * wnUV;
        #endif
        vWorldNormUV = normalize(mat3(modelMatrix) * wnUV);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTileScale;
        varying vec3 vWorldPosUV;
        varying vec3 vWorldNormUV;`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 an = abs(vWorldNormUV);
          vec2 boxUV;
          float isRoof = step(0.7, an.y);
          if (an.x > an.z && an.x > an.y) {
            boxUV = vec2(vWorldPosUV.z, vWorldPosUV.y) * uTileScale;
          } else if (an.z >= an.x && an.z > an.y) {
            boxUV = vec2(vWorldPosUV.x, vWorldPosUV.y) * uTileScale;
          } else {
            boxUV = vec2(vWorldPosUV.x, vWorldPosUV.z) * (uTileScale * 0.5);
          }
          vec4 sampledDiffuseColor = texture2D(map, boxUV);
          // Give rooftops a clean architectural gravel/concrete tone instead of glass windows
          if (isRoof > 0.5) {
            sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb * 0.65, vec3(0.46, 0.49, 0.52), 0.72);
          }
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
  };

  return mat;
}

/** Generate crisp asphalt city ground texture with crosswalk/grid detail. */
function createGroundTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2d333c';
  ctx.fillRect(0, 0, size, size);

  const rng = new PRNG(777);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rng.range(0, size), rng.range(0, size), 3, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WorldRenderer {
  constructor(container, city) {
    this.container = container;
    this.city = city;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8ec5e8);
    this.scene.fog = new THREE.FogExp2(0xc9dfee, 0.00058);

    this._buildSkyAndLighting();
    this._buildGroundAndHarbor();
    this._buildCityBuildings();
    this._buildTraffic();
    this._buildClouds();
    this._buildPlayerAndFX();
    this._buildGhost();
    this._buildCourseMarkers();

    this._dummy = new THREE.Object3D();
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._q = new THREE.Quaternion();
    this._time = 0;
  }

  resize(width, height) {
    this.renderer.setSize(width, height);
  }

  _buildSkyAndLighting() {
    // Vibrant late-afternoon sunlit coastal sky dome (shader gradient + glowing sun disc)
    const skyGeo = new THREE.SphereGeometry(2200, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.58, 0.42, -0.70).normalize() },
        uZenith: { value: new THREE.Color(0x1f62ad) },
        uHorizon: { value: new THREE.Color(0xdbeaf5) },
        uWarmGlow: { value: new THREE.Color(0xffbe7a) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uWarmGlow;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.52));
          float sunDot = max(dot(d, uSunDir), 0.0);
          col += uWarmGlow * pow(sunDot, 7.0) * 0.45;
          col += vec3(1.0, 0.96, 0.86) * smoothstep(0.9965, 0.9992, sunDot) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // Hemisphere + Crisp Golden Sun Directional Light + Procedural Sky PMREM Environment Reflections!
    const hemi = new THREE.HemisphereLight(0xdff2ff, 0x6b7c8e, 1.25);
    this.scene.add(hemi);

    // Build fast procedural environment cubemap from our sky dome so metallic glass skyscrapers gleam!
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.add(this.skyDome.clone());
      const envRT = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = envRT.texture;
      pmrem.dispose();
    } catch { /* fallback cleanly if PMREM unavailable */ }

    this.sunLight = new THREE.DirectionalLight(0xfff3dc, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 420;
    const d = 110;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this._sunDir = new THREE.Vector3(0.58, 0.42, -0.70).normalize();
  }

  _buildGroundAndHarbor() {
    const citySpan = CITY_CFG.HALF_SIZE * 2;
    const landDepth = CITY_CFG.HARBOR_WATER_Z + CITY_CFG.HALF_SIZE;

    // Main urban ground plane (asphalt)
    const groundMat = new THREE.MeshStandardMaterial({
      map: createGroundTexture(),
      roughness: 0.88,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(citySpan + 160, landDepth), groundMat);
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.set(0, 0, (-CITY_CFG.HALF_SIZE + CITY_CFG.HARBOR_WATER_Z) * 0.5);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Crisp road lane markings (dashed center lines along all roads!)
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xe8d58b, transparent: true, opacity: 0.55 });
    const lineGeo = new THREE.PlaneGeometry(1, 1);
    const totalRoadStrips = this.city.roadsX.length + this.city.roadsZ.length;
    const roadMesh = new THREE.InstancedMesh(lineGeo, lineMat, totalRoadStrips);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const r of this.city.roadsX) {
      dummy.position.set(0, 0.04, r.center);
      dummy.rotation.set(-Math.PI * 0.5, 0, 0);
      dummy.scale.set(citySpan, 0.42, 1);
      dummy.updateMatrix();
      roadMesh.setMatrixAt(idx++, dummy.matrix);
    }
    for (const r of this.city.roadsZ) {
      dummy.position.set(r.center, 0.04, (-CITY_CFG.HALF_SIZE + CITY_CFG.HARBOR_WATER_Z) * 0.5);
      dummy.rotation.set(-Math.PI * 0.5, 0, 0);
      dummy.scale.set(0.42, landDepth, 1);
      dummy.updateMatrix();
      roadMesh.setMatrixAt(idx++, dummy.matrix);
    }
    roadMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(roadMesh);

    // Sidewalk / plaza slabs
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0x6f7b72, roughness: 0.85 });
    if (this.city.plazas.length > 0) {
      const plazaGeo = new THREE.BoxGeometry(1, 0.25, 1);
      const plazaMesh = new THREE.InstancedMesh(plazaGeo, plazaMat, this.city.plazas.length);
      plazaMesh.receiveShadow = true;
      for (let i = 0; i < this.city.plazas.length; i++) {
        const p = this.city.plazas[i];
        dummy.position.set((p.minX + p.maxX) * 0.5, 0.08, (p.minZ + p.maxZ) * 0.5);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(p.maxX - p.minX, 1, p.maxZ - p.minZ);
        dummy.updateMatrix();
        plazaMesh.setMatrixAt(i, dummy.matrix);
      }
      plazaMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(plazaMesh);
    }

    // Harbor Concrete Piers extending into the bay
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x7c8288, roughness: 0.8 });
    for (const pier of this.city.piers) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(pier.maxX - pier.minX, 2.2, pier.maxZ - pier.minZ),
        pierMat
      );
      mesh.position.set((pier.minX + pier.maxX) * 0.5, -1.05, (pier.minZ + pier.maxZ) * 0.5);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    // Shimmering Harbor Bay Water Plane (south of seawall z = 1020)
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x16608a,
      emissive: 0x08283e,
      roughness: 0.18,
      metalness: 0.55,
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(4200, 1400), waterMat);
    this.waterMesh.rotation.x = -Math.PI * 0.5;
    this.waterMesh.position.set(0, -0.35, CITY_CFG.HARBOR_WATER_Z + 700);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);
  }

  _buildCityBuildings() {
    // Group buildings by architectural material style -> only ~7 draw calls for 2,000+ buildings!
    const styleDefs = {
      glass: { tile: 26, rough: 0.22, metal: 0.36 },
      concrete: { tile: 24, rough: 0.78, metal: 0.08 },
      midtown: { tile: 22, rough: 0.65, metal: 0.10 },
      warehouse: { tile: 20, rough: 0.62, metal: 0.24 },
      container: { tile: 14, rough: 0.52, metal: 0.28 },
      crane: { tile: 12, rough: 0.45, metal: 0.42 },
      cap: { tile: 16, rough: 0.72, metal: 0.20 },
    };

    const groups = {};
    for (const k of Object.keys(styleDefs)) groups[k] = [];
    for (const b of this.city.buildings) {
      const key = groups[b.style] ? b.style : 'concrete';
      groups[key].push(b);
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (const [style, list] of Object.entries(groups)) {
      if (list.length === 0) continue;
      const cfg = styleDefs[style];
      const mat = createWorldUVBuildingMaterial(style, cfg.tile, cfg.rough, cfg.metal);
      const inst = new THREE.InstancedMesh(boxGeo, mat, list.length);
      inst.castShadow = true;
      inst.receiveShadow = true;

      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        dummy.position.set(b.cx, b.cy, b.cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        color.setHex(b.tint);
        inst.setColorAt(i, color);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this.scene.add(inst);
    }
  }

  _buildTraffic() {
    const rng = new PRNG(this.city.seed ^ 0x51a9c3);
    const lanes = this.city.trafficLanes;
    const carPalette = [0xf2f4f7, 0x2b3646, 0xc8372d, 0x2c6ca8, 0xe8b923, 0x7a8793, 0x2d7d67, 0xd86b2c];
    this.cars = [];

    const carsPerLane = Math.max(2, Math.floor(340 / Math.max(1, lanes.length)));
    for (let li = 0; li < lanes.length; li++) {
      const lane = lanes[li];
      const span = lane.max - lane.min;
      for (let k = 0; k < carsPerLane; k++) {
        const pos = lane.min + ((k + rng.range(0.1, 0.85)) / carsPerLane) * span;
        this.cars.push({
          lane,
          pos,
          speed: lane.speed * rng.range(0.85, 1.18),
          color: rng.pick(carPalette),
          length: rng.range(4.1, 5.4),
        });
      }
    }

    const bodyGeo = new THREE.BoxGeometry(2.0, 1.35, 4.4);
    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.45 });
    this.carMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, this.cars.length);
    this.carMesh.castShadow = false;
    this.carMesh.receiveShadow = true;

    const lampGeo = new THREE.BoxGeometry(1.75, 0.38, 4.52);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe8a6 });
    this.carLampMesh = new THREE.InstancedMesh(lampGeo, lampMat, this.cars.length);

    const col = new THREE.Color();
    for (let i = 0; i < this.cars.length; i++) {
      col.setHex(this.cars[i].color);
      this.carMesh.setColorAt(i, col);
    }
    if (this.carMesh.instanceColor) this.carMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.carMesh);
    this.scene.add(this.carLampMesh);
  }

  _buildClouds() {
    const rng = new PRNG(this.city.seed ^ 0x9931);
    const count = 48;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.clouds = [];
    this.cloudMesh = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const c = {
        x: rng.range(-1600, 1600),
        y: rng.range(310, 460),
        z: rng.range(-1600, 1600),
        sx: rng.range(85, 220),
        sy: rng.range(12, 24),
        sz: rng.range(45, 115),
        spd: rng.range(3.5, 8.5),
      };
      this.clouds.push(c);
      dummy.position.set(c.x, c.y, c.z);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, dummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.cloudMesh);
  }

  _buildPlayerAndFX() {
    // Articulated Procedural Character
    this.character = new ProceduralCharacter({ isGhost: false });
    this.scene.add(this.character.group);
    const scarf = this.character.getScarfMesh();
    if (scarf) this.scene.add(scarf);

    // Multi-segment 3D Grapple Rope (supports up to MAX_WRAPS + 1 sharp corner segments!)
    this.ropeSegPool = [];
    const ropeGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.0, 6, 1, true);
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      emissive: 0x38d9ff,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    for (let i = 0; i < 10; i++) {
      const seg = new THREE.Mesh(ropeGeo, ropeMat);
      seg.visible = false;
      seg.frustumCulled = false;
      this.scene.add(seg);
      this.ropeSegPool.push(seg);
    }

    // Glowing Anchor Clasp & Corner Wrap Spark Beads
    const beadGeo = new THREE.OctahedronGeometry(0.24, 0);
    const beadMat = new THREE.MeshBasicMaterial({ color: 0x52f2ff });
    this.anchorBeads = [];
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(beadGeo, beadMat);
      b.visible = false;
      this.scene.add(b);
      this.anchorBeads.push(b);
    }

    // Subtle World-Space Grapple Lock Reticle hugging the real building target spot
    this.targetMarker = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.42, 0.58, 4);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x5cf2ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    const innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.14, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false })
    );
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.targetMarker.add(ringMesh, innerDot);
    this.targetMarker.renderOrder = 10;
    this.targetMarker.visible = false;
    this.scene.add(this.targetMarker);

    // Air-Dash kinetic burst ring
    const dashGeo = new THREE.TorusGeometry(0.95, 0.055, 8, 24);
    this.dashRingMat = new THREE.MeshBasicMaterial({
      color: 0x7ef6ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.dashRing = new THREE.Mesh(dashGeo, this.dashRingMat);
    this.dashRing.visible = false;
    this.scene.add(this.dashRing);
    this.dashFxTimer = 0;
  }

  _buildGhost() {
    this.ghostChar = new ProceduralCharacter({ isGhost: true });
    this.ghostChar.group.visible = false;
    this.scene.add(this.ghostChar.group);

    // Translucent Ghost Rope
    const gRopeGeo = new THREE.CylinderGeometry(0.028, 0.028, 1.0, 5, 1, true);
    const gRopeMat = new THREE.MeshBasicMaterial({
      color: 0x45f0ff,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.ghostRope = new THREE.Mesh(gRopeGeo, gRopeMat);
    this.ghostRope.visible = false;
    this.ghostRope.frustumCulled = false;
    this.scene.add(this.ghostRope);
  }

  _buildCourseMarkers() {
    // Active & Next Time Attack Holographic Ring Checkpoints
    this.checkpointGroup = new THREE.Group();
    this.scene.add(this.checkpointGroup);

    const activeRingGeo = new THREE.TorusGeometry(7.2, 0.42, 10, 32);
    this.activeRingMat = new THREE.MeshBasicMaterial({
      color: 0x3affc8,
      transparent: true,
      opacity: 0.9,
    });
    this.activeRing = new THREE.Mesh(activeRingGeo, this.activeRingMat);
    this.activeRing.visible = false;
    this.checkpointGroup.add(this.activeRing);

    // Inner glowing guide disc for easy depth reading at 180 km/h
    this.activeRingInner = new THREE.Mesh(
      new THREE.CircleGeometry(6.8, 28),
      new THREE.MeshBasicMaterial({
        color: 0x22e8b0,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.activeRing.add(this.activeRingInner);

    // Next-up secondary preview ring (soft amber-cyan outline)
    this.nextRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.5, 0.24, 8, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffc857,
        transparent: true,
        opacity: 0.42,
      })
    );
    this.nextRing.visible = false;
    this.checkpointGroup.add(this.nextRing);

    // Tall translucent beacon pillar on active checkpoint so player spots it between skyscrapers!
    this.beaconBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 1.6, 260, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x3affc8,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.beaconBeam.visible = false;
    this.checkpointGroup.add(this.beaconBeam);
  }

  triggerDashEffect(player) {
    this.dashFxTimer = 0.34;
    this.dashRing.visible = true;
    this.dashRing.position.set(player.x, player.y, player.z);
    this._dir.set(player.dashDirX, player.dashDirY, player.dashDirZ).normalize();
    this.dashRing.lookAt(player.x + this._dir.x, player.y + this._dir.y, player.z + this._dir.z);
    this.dashRing.scale.setScalar(0.6);
    this.dashRingMat.opacity = 0.9;
  }

  update(dt, player, chaseCam, courseState = null, ghostSample = null) {
    const safeDt = Math.min(Math.max(dt, 1e-4), 0.05);
    this._time += safeDt;

    // 1. Update procedural articulated player character & get exact hand world position
    this.character.update(safeDt, player);
    const handPos = this.character.getRopeAttachWorldPos(this._v1);

    // 2. Keep sky dome & shadow frustum centered around player (snapped to texel grid for crisp shimmer-free shadows!)
    this.skyDome.position.set(player.x, 0, player.z);
    const snap = 2.0;
    const sx = Math.round(player.x / snap) * snap;
    const sz = Math.round(player.z / snap) * snap;
    this.sunLight.target.position.set(sx, 0, sz);
    this.sunLight.position.set(
      sx + this._sunDir.x * 240,
      this._sunDir.y * 240,
      sz + this._sunDir.z * 240
    );

    // 3. Render exact multi-segment 3D grapple rope (from anchor -> every wrap corner -> player's exact hand!)
    this._updateRopeVisual(player, handPos);

    // 4. Subtle world-space grapple target indicator hugging the building surface
    if (!player.ropeActive && player.currentTarget) {
      const t = player.currentTarget;
      this.targetMarker.visible = true;
      this.targetMarker.position.set(t.x, t.y, t.z);
      this.targetMarker.quaternion.copy(chaseCam.camera.quaternion);
      const dist = Math.hypot(t.x - chaseCam.camera.position.x, t.y - chaseCam.camera.position.y, t.z - chaseCam.camera.position.z);
      const scale = Math.max(0.8, Math.min(3.4, dist * 0.028));
      this.targetMarker.scale.setScalar(scale);
      this.targetMarker.children[0].rotation.z = this._time * 1.4;
    } else {
      this.targetMarker.visible = false;
    }

    // 5. Update Air-Dash kinetic burst ring VFX
    if (this.dashFxTimer > 0) {
      this.dashFxTimer -= safeDt;
      const prog = 1 - Math.max(0, this.dashFxTimer / 0.34);
      this.dashRing.scale.setScalar(0.6 + prog * 3.8);
      this.dashRingMat.opacity = (1 - prog) * 0.85;
      if (this.dashFxTimer <= 0) this.dashRing.visible = false;
    }

    // 6. Update Ghost character + Ghost rope (Time Attack PB Ghost!)
    if (ghostSample) {
      this.ghostChar.group.visible = true;
      this.ghostChar.update(safeDt, ghostSample);
      if (ghostSample.ropeActive && ghostSample.pivot) {
        const gHand = this.ghostChar.getRopeAttachWorldPos(this._v2);
        this._placeCylinderSegment(this.ghostRope, gHand.x, gHand.y, gHand.z, ghostSample.pivot.x, ghostSample.pivot.y, ghostSample.pivot.z);
        this.ghostRope.visible = true;
      } else {
        this.ghostRope.visible = false;
      }
    } else {
      this.ghostChar.group.visible = false;
      this.ghostRope.visible = false;
    }

    // 7. Update Time Attack holographic checkpoint rings
    this._updateCourseMarkers(courseState);

    // 8. Animate street traffic cars & drifting sky clouds
    this._updateTraffic(safeDt);
    this._updateClouds(safeDt);
  }

  _placeCylinderSegment(mesh, ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) {
      mesh.visible = false;
      return;
    }
    mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
    this._dir.set(dx / len, dy / len, dz / len);
    this._q.setFromUnitVectors(this._up, this._dir);
    mesh.quaternion.copy(this._q);
    mesh.scale.set(1, len, 1);
    mesh.visible = true;
  }

  _updateRopeVisual(player, handPos) {
    for (let i = 0; i < this.ropeSegPool.length; i++) {
      this.ropeSegPool[i].visible = false;
      this.anchorBeads[i].visible = false;
    }
    if (!player.ropeActive || player.ropeAnchors.length === 0) return;

    const anchors = player.ropeAnchors;
    // Render wrapped segments between consecutive anchors/corners
    for (let i = 0; i < anchors.length - 1 && i < this.ropeSegPool.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      this._placeCylinderSegment(this.ropeSegPool[i], a.x, a.y, a.z, b.x, b.y, b.z);
    }

    // Render active segment from final pivot directly into the character's gripped hand!
    const lastIdx = Math.min(anchors.length - 1, this.ropeSegPool.length - 1);
    const pivot = anchors[anchors.length - 1];
    this._placeCylinderSegment(
      this.ropeSegPool[lastIdx],
      pivot.x, pivot.y, pivot.z,
      handPos.x, handPos.y, handPos.z
    );

    // Render anchor + corner wrap glow markers
    for (let i = 0; i < anchors.length && i < this.anchorBeads.length; i++) {
      const a = anchors[i];
      const bead = this.anchorBeads[i];
      bead.position.set(a.x, a.y, a.z);
      bead.rotation.y = this._time * 3.0;
      bead.scale.setScalar(i === 0 ? 1.25 : 0.85);
      bead.visible = true;
    }
  }

  _updateCourseMarkers(courseState) {
    if (!courseState || !courseState.active || courseState.finished) {
      this.activeRing.visible = false;
      this.nextRing.visible = false;
      this.beaconBeam.visible = false;
      return;
    }
    const cps = courseState.checkpoints;
    const idx = courseState.currentIndex;
    const cur = cps[idx];
    if (!cur) return;

    this.activeRing.visible = true;
    this.activeRing.position.set(cur.x, cur.y, cur.z);
    this.activeRing.rotation.set(0, cur.yaw || 0, this._time * 0.9);
    const pulse = 1 + Math.sin(this._time * 5.0) * 0.045;
    this.activeRing.scale.setScalar(pulse);

    this.beaconBeam.visible = true;
    this.beaconBeam.position.set(cur.x, cur.y + 85, cur.z);

    const nxt = cps[idx + 1];
    if (nxt) {
      this.nextRing.visible = true;
      this.nextRing.position.set(nxt.x, nxt.y, nxt.z);
      this.nextRing.rotation.set(0, nxt.yaw || 0, -this._time * 0.5);
    } else {
      this.nextRing.visible = false;
    }
  }

  _updateTraffic(dt) {
    const dummy = this._dummy;
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const lane = car.lane;
      car.pos += lane.dir * car.speed * dt;
      if (car.pos > lane.max) car.pos = lane.min + (car.pos - lane.max);
      else if (car.pos < lane.min) car.pos = lane.max - (lane.min - car.pos);

      if (lane.axis === 'x') {
        dummy.position.set(car.pos, 0.72, lane.coord);
        dummy.rotation.set(0, lane.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0);
      } else {
        dummy.position.set(lane.coord, 0.72, car.pos);
        dummy.rotation.set(0, lane.dir > 0 ? 0 : Math.PI, 0);
      }
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.carMesh.setMatrixAt(i, dummy.matrix);
      this.carLampMesh.setMatrixAt(i, dummy.matrix);
    }
    this.carMesh.instanceMatrix.needsUpdate = true;
    this.carLampMesh.instanceMatrix.needsUpdate = true;
  }

  _updateClouds(dt) {
    const dummy = this._dummy;
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.x += c.spd * dt;
      if (c.x > 1600) c.x = -1600;
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, dummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;
  }

  render(camera) {
    this.renderer.render(this.scene, camera);
  }
}
