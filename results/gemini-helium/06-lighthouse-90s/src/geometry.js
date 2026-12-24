/* Procedural 3D mesh builders (zero external assets, 100% deterministic).
 * Builds vertex arrays: position (3), normal (3), uv (2), matId (1) => 9 floats/vertex.
 */
(function (root) {
  'use strict';

  const T = root.LH.Timeline;

  // Material IDs decoded in solid PBR shader:
  // 0: wet basalt cliff rock
  // 1: lighthouse weathered stone masonry / banded tower
  // 2: dark wrought iron / painted slate steel (railing, astragals, watch room)
  // 3: weathered copper cupola dome (verdigris patina)
  // 4: brass / bronze (Fresnel frame, gear teeth, pillars)
  // 5: crystal Fresnel glass prism
  // 6: lighthouse outer lantern glass (translucent)
  // 7: keeper's cottage roof slate
  // 8: emissive tower slit window glass (encoded window index in uv.x!)
  // 9: glowing lamp filament / bulb core
  // 10: ship weathered dark hull steel
  // 11: ship superstructure / bridge white-grey painted steel
  // 12: ship warm porthole / deck light
  // 13: ship hero answering signal lamp
  // 14: cottage warm window glass
  // 15: ship red/green navigation lights (uv.x < 0.5 red, >= 0.5 green)
  // 16: lighthouse concrete base / walkway deck

  function MeshBuilder() {
    this.verts = [];
    this.indices = [];
  }

  MeshBuilder.prototype.pushVert = function (px, py, pz, nx, ny, nz, u, v, mat) {
    const l = Math.hypot(nx, ny, nz) || 1.0;
    this.verts.push(px, py, pz, nx / l, ny / l, nz / l, u, v, mat);
    return (this.verts.length / 9) - 1;
  };

  MeshBuilder.prototype.addTri = function (a, b, c) {
    this.indices.push(a, b, c);
  };

  MeshBuilder.prototype.addQuad = function (a, b, c, d) {
    this.indices.push(a, b, c, a, c, d);
  };

  MeshBuilder.prototype.addLathe = function (profile, segs, mat, uvScaleY, phaseOffset, arcLen) {
    // profile: array of [r, y, optionalU]
    const nRows = profile.length;
    const base = this.verts.length / 9;
    const phi0 = phaseOffset || 0;
    const span = arcLen || Math.PI * 2.0;
    const uvY = uvScaleY || 1.0;

    for (let i = 0; i < nRows; i++) {
      const r = profile[i][0];
      const y = profile[i][1];
      const v = (i / (nRows - 1)) * uvY;
      // Tangent along profile for smooth outward normals
      const pPrev = profile[Math.max(0, i - 1)];
      const pNext = profile[Math.min(nRows - 1, i + 1)];
      const dr = pNext[0] - pPrev[0];
      const dy = pNext[1] - pPrev[1];
      let nr = dy;
      let ny = -dr;
      if (Math.abs(nr) < 1e-6 && Math.abs(ny) < 1e-6) { nr = 1; ny = 0; }
      const nl = Math.hypot(nr, ny) || 1;
      nr /= nl; ny /= nl;

      for (let s = 0; s <= segs; s++) {
        const fu = s / segs;
        const a = phi0 + fu * span;
        const sa = Math.sin(a), ca = Math.cos(a);
        this.pushVert(sa * r, y, ca * r, sa * nr, ny, ca * nr, fu, v, mat);
      }
    }
    const stride = segs + 1;
    for (let i = 0; i < nRows - 1; i++) {
      for (let s = 0; s < segs; s++) {
        const a = base + i * stride + s;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        this.addQuad(a, b, c, d);
      }
    }
  };

  MeshBuilder.prototype.addBox = function (cx, cy, cz, sx, sy, sz, mat, yaw, pitch, roll, uvOverride) {
    const m = T.makeModelMat(cx, cy, cz, yaw || 0, pitch || 0, roll || 0, sx, sy, sz);
    const faces = [
      // +Z
      { n: [0,0,1], p: [[-0.5,-0.5,0.5],[0.5,-0.5,0.5],[0.5,0.5,0.5],[-0.5,0.5,0.5]] },
      // -Z
      { n: [0,0,-1], p: [[0.5,-0.5,-0.5],[-0.5,-0.5,-0.5],[-0.5,0.5,-0.5],[0.5,0.5,-0.5]] },
      // +X
      { n: [1,0,0], p: [[0.5,-0.5,0.5],[0.5,-0.5,-0.5],[0.5,0.5,-0.5],[0.5,0.5,0.5]] },
      // -X
      { n: [-1,0,0], p: [[-0.5,-0.5,-0.5],[-0.5,-0.5,0.5],[-0.5,0.5,0.5],[-0.5,0.5,-0.5]] },
      // +Y
      { n: [0,1,0], p: [[-0.5,0.5,0.5],[0.5,0.5,0.5],[0.5,0.5,-0.5],[-0.5,0.5,-0.5]] },
      // -Y
      { n: [0,-1,0], p: [[-0.5,-0.5,-0.5],[0.5,-0.5,-0.5],[0.5,-0.5,0.5],[-0.5,-0.5,0.5]] }
    ];
    const uvs = [[0,0],[1,0],[1,1],[0,1]];
    for (let f = 0; f < 6; f++) {
      const face = faces[f];
      const nx = m[0]*face.n[0]/sx + m[4]*face.n[1]/sy + m[8]*face.n[2]/sz;
      const ny = m[1]*face.n[0]/sx + m[5]*face.n[1]/sy + m[9]*face.n[2]/sz;
      const nz = m[2]*face.n[0]/sx + m[6]*face.n[1]/sy + m[10]*face.n[2]/sz;
      const base = this.verts.length / 9;
      for (let i = 0; i < 4; i++) {
        const p = face.p[i];
        const px = m[0]*p[0] + m[4]*p[1] + m[8]*p[2] + m[12];
        const py = m[1]*p[0] + m[5]*p[1] + m[9]*p[2] + m[13];
        const pz = m[2]*p[0] + m[6]*p[1] + m[10]*p[2] + m[14];
        const u = uvOverride ? uvOverride[0] : uvs[i][0];
        const v = uvOverride ? uvOverride[1] : uvs[i][1];
        this.pushVert(px, py, pz, nx, ny, nz, u, v, mat);
      }
      this.addQuad(base, base + 1, base + 2, base + 3);
    }
  };

  MeshBuilder.prototype.addCylinderSegment = function (p0, p1, r0, r1, segs, mat) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz) || 1e-6;
    const ax = [dx / len, dy / len, dz / len];
    const ref = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    // right = cross(ax, ref)
    let rx = ax[1]*ref[2] - ax[2]*ref[1];
    let ry = ax[2]*ref[0] - ax[0]*ref[2];
    let rz = ax[0]*ref[1] - ax[1]*ref[0];
    const rl = Math.hypot(rx, ry, rz) || 1e-6;
    rx /= rl; ry /= rl; rz /= rl;
    // up = cross(right, ax)
    const ux = ry*ax[2] - rz*ax[1];
    const uy = rz*ax[0] - rx*ax[2];
    const uz = rx*ax[1] - ry*ax[0];

    const base = this.verts.length / 9;
    for (let ring = 0; ring <= 1; ring++) {
      const p = ring === 0 ? p0 : p1;
      const r = ring === 0 ? r0 : r1;
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2.0;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = rx * ca + ux * sa;
        const ny = ry * ca + uy * sa;
        const nz = rz * ca + uz * sa;
        this.pushVert(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, s / segs, ring, mat);
      }
    }
    const stride = segs + 1;
    for (let s = 0; s < segs; s++) {
      this.addQuad(base + s, base + s + 1, base + stride + s + 1, base + stride + s);
    }
  };

  MeshBuilder.prototype.addSphere = function (cx, cy, cz, rx, ry, rz, uSegs, vSegs, mat) {
    const base = this.verts.length / 9;
    for (let v = 0; v <= vSegs; v++) {
      const fv = v / vSegs;
      const phi = fv * Math.PI;
      const sp = Math.sin(phi), cp = Math.cos(phi);
      for (let u = 0; u <= uSegs; u++) {
        const fu = u / uSegs;
        const th = fu * Math.PI * 2.0;
        const st = Math.sin(th), ct = Math.cos(th);
        const nx = sp * st, ny = cp, nz = sp * ct;
        this.pushVert(cx + nx * rx, cy + ny * ry, cz + nz * rz, nx / rx, ny / ry, nz / rz, fu, fv, mat);
      }
    }
    const stride = uSegs + 1;
    for (let v = 0; v < vSegs; v++) {
      for (let u = 0; u < uSegs; u++) {
        const a = base + v * stride + u;
        this.addQuad(a, a + 1, a + stride + 1, a + stride);
      }
    }
  };

  MeshBuilder.prototype.build = function () {
    return {
      vertices: new Float32Array(this.verts),
      indices: new Uint32Array(this.indices)
    };
  };

  // --- Deterministic 2D value noise for basalt rock island ---
  function noise2(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = T.hash21(ix, iz);
    const b = T.hash21(ix + 1, iz);
    const c = T.hash21(ix, iz + 1);
    const d = T.hash21(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }
  function fbm2(x, z) {
    return noise2(x, z) * 0.5 + noise2(x * 2.07 + 3.1, z * 2.07 + 7.4) * 0.28 +
           noise2(x * 4.31 + 9.2, z * 4.31 + 1.9) * 0.14 + noise2(x * 8.13, z * 8.13) * 0.08;
  }

  // Build jagged basalt sea-stack island + flat crown for lighthouse & keeper's cottage
  function buildCliffIsland() {
    const mb = new MeshBuilder();
    const rings = 30;
    const segs = 72;

    function heightAt(r, a) {
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      // Asymmetric rocky ridge extending toward (-7, -3.5) for the keeper's cottage
      const cottageDist = Math.hypot(x - T.WORLD.cottagePos[0], z - T.WORLD.cottagePos[2]);
      const mainPlateau = 1.0 - T.smoothstep(4.8, 12.2, r);
      const ridgePlateau = 1.0 - T.smoothstep(3.8, 9.2, cottageDist);
      const rockRidge = fbm2(x * 0.13 + 11.3, z * 0.13 - 4.7);
      const strata = fbm2(x * 0.34 - 2.1, z * 0.34 + 6.3);
      const jagged = Math.pow(rockRidge, 1.35) * 4.2 + (strata - 0.5) * 1.4;
      const coastalEdge = 1.0 + 0.34 * (fbm2(Math.sin(a) * 1.8 + 5.0, Math.cos(a) * 1.8 + 2.0) - 0.45);
      const falloff = 1.0 - T.smoothstep(6.2 * coastalEdge, 22.0 * coastalEdge, r);
      let y = -5.5 + falloff * 11.8 + (1.0 - Math.max(mainPlateau, ridgePlateau * 0.9)) * jagged * falloff;
      // Blend crisp level crown directly under tower and cottage
      y = T.lerp(y, 5.95, mainPlateau * 0.96);
      y = T.lerp(y, 5.45, ridgePlateau * 0.85 * (1.0 - mainPlateau));
      // Terraced basalt ledge steps
      const step = Math.floor((y + 6.0) * 1.15) / 1.15 - 6.0;
      y = T.lerp(y, step, 0.24 * (1.0 - mainPlateau));
      return y;
    }

    const posGrid = [];
    for (let ir = 0; ir <= rings; ir++) {
      const fr = ir / rings;
      const r = 0.2 + Math.pow(fr, 1.35) * 28.0;
      const row = [];
      for (let is = 0; is <= segs; is++) {
        const a = (is / segs) * Math.PI * 2.0;
        const x = Math.sin(a) * r, z = Math.cos(a) * r;
        row.push([x, heightAt(r, a), z]);
      }
      posGrid.push(row);
    }

    // Compute smooth finite-difference normals on the island surface
    const stride = segs + 1;
    for (let ir = 0; ir <= rings; ir++) {
      for (let is = 0; is <= segs; is++) {
        const p = posGrid[ir][is];
        const pL = posGrid[ir][(is - 1 + segs) % segs];
        const pR = posGrid[ir][(is + 1) % segs];
        const pI = posGrid[Math.max(0, ir - 1)][is];
        const pO = posGrid[Math.min(rings, ir + 1)][is];
        const tx = pR[0] - pL[0], ty = pR[1] - pL[1], tz = pR[2] - pL[2];
        const rx = pO[0] - pI[0], ry = pO[1] - pI[1], rz = pO[2] - pI[2];
        // cross(radial, tangent) points upward (+Y)
        const nx = ry * tz - rz * ty;
        const ny = rz * tx - rx * tz;
        const nz = rx * ty - ry * tx;
        mb.pushVert(p[0], p[1], p[2], nx, Math.abs(ny) + 0.05, nz, p[0] * 0.1, p[2] * 0.1, 0);
      }
    }
    for (let ir = 0; ir < rings; ir++) {
      for (let is = 0; is < segs; is++) {
        const a = ir * stride + is;
        mb.addQuad(a, a + stride, a + stride + 1, a + 1);
      }
    }

    // Deformed jagged basalt sea-stacks around the surge line (no boxy cubes!)
    function addRockSpire(cx, cy, cz, rx, ry, rz, seed) {
      const base = mb.verts.length / 9;
      const uSegs = 14, vSegs = 8;
      for (let v = 0; v <= vSegs; v++) {
        const fv = v / vSegs;
        const h = (fv - 0.2) * ry;
        const taper = Math.pow(1.0 - fv * 0.86, 0.72);
        for (let u = 0; u <= uSegs; u++) {
          const a = (u / uSegs) * Math.PI * 2.0;
          const ca = Math.cos(a), sa = Math.sin(a);
          const jag = 0.62 + 0.68 * fbm2(ca * 2.1 + seed, sa * 2.1 + fv * 2.6 + seed * 0.7);
          const px = cx + ca * rx * taper * jag;
          const pz = cz + sa * rz * taper * jag;
          const py = cy + h + (fv > 0.75 ? -0.35 * fbm2(ca * 3.0 + seed, sa * 3.0) : 0);
          mb.pushVert(px, py, pz, ca * 0.85, 0.42 + fv * 0.5, sa * 0.85, px * 0.15, py * 0.15, 0);
        }
      }
      const st = uSegs + 1;
      for (let v = 0; v < vSegs; v++) {
        for (let u = 0; u < uSegs; u++) {
          const a = base + v * st + u;
          mb.addQuad(a, a + 1, a + st + 1, a + st);
        }
      }
    }
    const stacks = [
      [15.8, -0.8, 8.6, 4.2, 6.2, 3.6, 1.3],
      [-16.4, -1.0, 10.2, 4.8, 5.4, 3.8, 4.7],
      [10.2, -1.2, -16.8, 4.4, 5.8, 3.4, 8.2],
      [20.4, -1.4, -1.8, 3.4, 4.2, 2.8, 12.6],
      [-20.8, -1.2, -7.8, 3.8, 4.5, 3.1, 17.4]
    ];
    for (let i = 0; i < stacks.length; i++) {
      const s = stacks[i];
      addRockSpire(s[0], s[1], s[2], s[3], s[4], s[5], s[6]);
    }

    return mb.build();
  }

  // Build hero lighthouse tower, gallery deck, railings, watch room, cupola, keeper's cottage
  function buildLighthouse() {
    const mb = new MeshBuilder();
    const W = T.WORLD;

    // 1. Wide stone plinth / apron base
    mb.addLathe([
      [5.55, 5.1], [5.40, 5.9], [5.10, 6.25], [4.55, 6.35], [4.45, 7.6]
    ], 48, 16, 1.5);

    // 2. Main tapered stone masonry tower with subtle authentic concave curve (entasis)
    const towerProf = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const y = T.lerp(7.55, W.towerTopY - 0.9, f);
      // Slight graceful curve tapering from 4.45m to 2.95m
      const r = T.lerp(4.45, W.towerTopR, Math.pow(f, 0.82)) + 0.06 * Math.sin(f * Math.PI * 2.0) * (1.0 - f);
      towerProf.push([r, y]);
    }
    mb.addLathe(towerProf, 56, 1, 1.0);

    // 3. Corbeled stone cornice brackets & gallery deck
    mb.addLathe([
      [2.95, 27.3], [3.08, 27.55], [3.35, 27.85], [3.78, 28.15],
      [4.05, 28.25], [4.08, 28.60], [3.85, 28.68], [2.80, 28.68]
    ], 56, 16, 1.0);

    // Corbel teeth beneath gallery
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2.0;
      mb.addBox(Math.sin(a) * 3.42, 27.78, Math.cos(a) * 3.42, 0.28, 0.72, 0.78, 16, a);
    }

    // 4. Cast-iron gallery railing (posts + top/mid rails + diagonal braces)
    const railR = 3.92;
    const postCount = 24;
    for (let i = 0; i < postCount; i++) {
      const a = (i / postCount) * Math.PI * 2.0;
      const aNext = ((i + 1) / postCount) * Math.PI * 2.0;
      const px = Math.sin(a) * railR, pz = Math.cos(a) * railR;
      const nx = Math.sin(aNext) * railR, nz = Math.cos(aNext) * railR;
      mb.addCylinderSegment([px, 28.6, pz], [px, 29.88, pz], 0.048, 0.042, 6, 2);
      mb.addCylinderSegment([px, 29.86, pz], [nx, 29.86, nz], 0.055, 0.055, 6, 2);
      mb.addCylinderSegment([px, 29.26, pz], [nx, 29.26, nz], 0.036, 0.036, 6, 2);
      mb.addCylinderSegment([px, 28.80, pz], [nx, 28.80, nz], 0.032, 0.032, 6, 2);
    }

    // 5. Watch room (dark painted cast-iron cylinder below glass lantern)
    mb.addLathe([
      [2.82, 28.65], [2.72, 28.72], [2.66, 29.45], [2.66, 30.22],
      [2.82, 30.28], [2.82, 30.52], [2.50, 30.58]
    ], 48, 2, 1.0);

    // Subtle watch-room vertical panel ribs
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2.0;
      mb.addBox(Math.sin(a) * 2.68, 29.45, Math.cos(a) * 2.68, 0.14, 1.55, 0.12, 2, a);
    }

    // 6. Lantern cage diamond/helical astragals (iconic cross-hatched iron frame around glass!)
    const cageR = W.lanternGlassR + 0.04;
    const nRibs = 12;
    const y0 = 30.52, y1 = 33.92;
    for (let i = 0; i < nRibs; i++) {
      const a0 = (i / nRibs) * Math.PI * 2.0;
      const aCW = a0 + 0.56;
      const aCCW = a0 - 0.56;
      const pBot = [Math.sin(a0) * cageR, y0, Math.cos(a0) * cageR];
      const pTopCW = [Math.sin(aCW) * cageR, y1, Math.cos(aCW) * cageR];
      const pTopCCW = [Math.sin(aCCW) * cageR, y1, Math.cos(aCCW) * cageR];
      mb.addCylinderSegment(pBot, pTopCW, 0.046, 0.044, 6, 2);
      mb.addCylinderSegment(pBot, pTopCCW, 0.046, 0.044, 6, 2);
    }
    // Horizontal ring astragals
    for (let h = 0; h < 3; h++) {
      const hy = T.lerp(y0 + 0.68, y1 - 0.55, h / 2);
      for (let i = 0; i < 24; i++) {
        const a0 = (i / 24) * Math.PI * 2.0;
        const a1 = ((i + 1) / 24) * Math.PI * 2.0;
        mb.addCylinderSegment(
          [Math.sin(a0) * cageR, hy, Math.cos(a0) * cageR],
          [Math.sin(a1) * cageR, hy, Math.cos(a1) * cageR],
          0.036, 0.036, 6, 2
        );
      }
    }

    // 7. Upper lantern cornice + weathered green-copper cupola dome + ventilator ball + lightning rod
    mb.addLathe([
      [2.52, 33.92], [2.78, 34.04], [2.82, 34.34], [2.56, 34.48]
    ], 48, 2, 1.0);
    mb.addLathe([
      [2.56, 34.48], [2.46, 35.02], [2.15, 35.58], [1.62, 36.12],
      [0.92, 36.55], [0.40, 36.75], [0.28, 37.05]
    ], 48, 3, 1.0);
    // Ventilator ball & finial lightning rod
    mb.addSphere(0, 37.45, 0, 0.52, 0.50, 0.52, 20, 14, 3);
    mb.addCylinderSegment([0, 37.85, 0], [0, 39.35, 0], 0.08, 0.022, 8, 3);

    // 8. Four vertically stacked slit windows on the seaward climbing side (Shot 5 hero!)
    const wa = W.windowAzimuth;
    const wxDir = Math.sin(wa), wzDir = Math.cos(wa);
    for (let i = 0; i < W.windowHeights.length; i++) {
      const wy = W.windowHeights[i];
      const f = (wy - 7.55) / (W.towerTopY - 0.9 - 7.55);
      const r = T.lerp(4.45, W.towerTopR, Math.pow(f, 0.82));
      const wx = wxDir * (r + 0.05), wz = wzDir * (r + 0.05);
      // Stone recessed surround frame (top lintel, bottom sill, left/right jambs)
      mb.addBox(wx, wy + 0.92, wz, 1.24, 0.24, 0.42, 16, wa);
      mb.addBox(wx, wy - 0.92, wz, 1.32, 0.24, 0.52, 16, wa);
      const tx = Math.cos(wa), tz = -Math.sin(wa);
      mb.addBox(wx + tx * 0.54, wy, wz + tz * 0.54, 0.22, 1.72, 0.36, 16, wa);
      mb.addBox(wx - tx * 0.54, wy, wz - tz * 0.54, 0.22, 1.72, 0.36, 16, wa);
      // Emissive glass pane (uv.x encodes window index 0..3!)
      const glassR = r + 0.09;
      mb.addBox(wxDir * glassR, wy, wzDir * glassR, 0.88, 1.62, 0.08, 8, wa, 0, 0, [i / 3.0, 0.5]);
      // Cross mullion bars
      mb.addBox(wxDir * (glassR + 0.06), wy, wzDir * (glassR + 0.06), 0.92, 0.09, 0.08, 2, wa);
      mb.addBox(wxDir * (glassR + 0.06), wy, wzDir * (glassR + 0.06), 0.09, 1.66, 0.08, 2, wa);
    }

    // 9. Keeper's cottage stone house nestled on the leeward ridge
    const cp = W.cottagePos;
    const cy = 6.9;
    mb.addBox(cp[0], cy, cp[2], 7.4, 3.2, 4.8, 1, 0.32);
    // Pitched slate roof (two angled slabs)
    mb.addBox(cp[0] + 0.42, cy + 2.38, cp[2] + 1.15, 7.9, 0.30, 3.3, 7, 0.32, 0.56, 0);
    mb.addBox(cp[0] - 0.42, cy + 2.38, cp[2] - 1.15, 7.9, 0.30, 3.3, 7, 0.32, -0.56, 0);
    // Brick chimney
    mb.addBox(cp[0] - 2.6, cy + 3.45, cp[2] - 0.2, 0.95, 2.5, 0.95, 16, 0.32);
    // Tiny cottage windows (material 14)
    mb.addBox(cp[0] + 1.9, cy + 0.2, cp[2] + 2.0, 0.9, 1.1, 0.14, 14, 0.32);
    mb.addBox(cp[0] - 0.6, cy + 0.2, cp[2] + 2.76, 0.9, 1.1, 0.14, 14, 0.32);

    // 10. Interior cast-iron pedestal column inside the lantern room (visible in Shot 6!)
    mb.addLathe([
      [1.10, 30.2], [0.85, 30.5], [0.58, 30.82], [0.52, 31.35],
      [0.98, 31.42], [1.02, 31.62], [0.42, 31.68]
    ], 32, 2, 1.0);

    // 11. Subtle rain-streaked steel entrance doorway at tower base
    mb.addBox(Math.sin(0.55) * 4.55, 7.5, Math.cos(0.55) * 4.55, 1.65, 2.5, 0.85, 16, 0.55);
    mb.addBox(Math.sin(0.55) * 4.92, 7.45, Math.cos(0.55) * 4.92, 1.05, 2.1, 0.12, 2, 0.55);

    return mb.build();
  }

  // Build rotating First-Order Fresnel Lens Drum + Brass Gear Ring + Central Filament Assembly
  // Origin is at (0, 0, 0), positioned at (0, lanternCenterY, 0) and rotated around Y by lamp.angle!
  function buildFresnelAssembly() {
    const mb = new MeshBuilder();
    const R = 1.18;

    // 1. Central incandescent arc lamp ceramic/brass socket + sculpted helical tungsten filament coil!
    mb.addLathe([
      [0.32, -0.86], [0.22, -0.60], [0.16, -0.36], [0.19, -0.26], [0.12, -0.24], [0.02, -0.24]
    ], 28, 4, 1.0);
    // Twin vertical brass electrode posts & upper yoke bar
    mb.addCylinderSegment([-0.135, -0.26, 0.0], [-0.135, 0.23, 0.0], 0.014, 0.012, 8, 4);
    mb.addCylinderSegment([ 0.135, -0.26, 0.0], [ 0.135, 0.23, 0.0], 0.014, 0.012, 8, 4);
    mb.addCylinderSegment([-0.14, 0.23, 0.0], [0.14, 0.23, 0.0], 0.012, 0.012, 8, 4);
    // Smooth high-segment glowing helical tungsten coil (7 stacked glowing loops)
    const coilSegs = 240;
    let prevPt = null;
    for (let i = 0; i <= coilSegs; i++) {
      const f = i / coilSegs;
      const th = f * Math.PI * 2.0 * 7.0;
      const r = 0.088 + 0.022 * Math.sin(f * Math.PI);
      const y = -0.17 + f * 0.34;
      const pt = [Math.cos(th) * r, y, Math.sin(th) * r];
      if (prevPt) {
        mb.addCylinderSegment(prevPt, pt, 0.0135, 0.0135, 6, 9);
      }
      prevPt = pt;
    }
    mb.addSphere(0, 0.0, 0, 0.048, 0.072, 0.048, 16, 12, 9);

    // 2. Heavy brass top & bottom retaining rings
    for (const ry of [-0.92, -0.70, 0.72, 0.94]) {
      for (let i = 0; i < 36; i++) {
        const a0 = (i / 36) * Math.PI * 2;
        const a1 = ((i + 1) / 36) * Math.PI * 2;
        mb.addCylinderSegment(
          [Math.sin(a0) * R, ry, Math.cos(a0) * R],
          [Math.sin(a1) * R, ry, Math.cos(a1) * R],
          0.048, 0.048, 8, 4
        );
      }
    }

    // 3. Brass clockwork gear teeth directly underneath the rotating drum!
    const gearY = -1.04;
    const nTeeth = 36;
    for (let i = 0; i < nTeeth; i++) {
      const a = (i / nTeeth) * Math.PI * 2.0;
      mb.addBox(Math.sin(a) * 1.12, gearY, Math.cos(a) * 1.12, 0.09, 0.16, 0.19, 4, a);
    }

    // 4. Brass vertical structural struts
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2.0 + Math.PI / 8.0;
      mb.addCylinderSegment(
        [Math.sin(a) * (R + 0.02), -0.96, Math.cos(a) * (R + 0.02)],
        [Math.sin(a) * (R + 0.02),  0.96, Math.cos(a) * (R + 0.02)],
        0.040, 0.040, 8, 4
      );
    }

    // 5. Two opposing iconic Bullseye Dioptric Lens Arrays (front +Z and back -Z!)
    const ringRadii = [0.22, 0.42, 0.62, 0.80];
    for (const side of [-1, 1]) {
      const cz = side * R;
      // Central thick bullseye lens convex button
      mb.addSphere(0, 0, cz, 0.19, 0.19, 0.11, 18, 10, 5);
      // Concentric stepped crystal prism torus rings
      for (let ri = 0; ri < ringRadii.length; ri++) {
        const rr = ringRadii[ri];
        const segs = 28;
        const tube = 0.056;
        for (let s = 0; s < segs; s++) {
          const a0 = (s / segs) * Math.PI * 2;
          const a1 = ((s + 1) / segs) * Math.PI * 2;
          mb.addCylinderSegment(
            [Math.cos(a0) * rr, Math.sin(a0) * rr, cz + side * (0.045 - ri * 0.014)],
            [Math.cos(a1) * rr, Math.sin(a1) * rr, cz + side * (0.045 - ri * 0.014)],
            tube, tube, 6, 5
          );
        }
        // Fine brass wire retainer rings between prisms
        if (ri === 1 || ri === 3) {
          for (let s = 0; s < segs; s += 2) {
            const a0 = (s / segs) * Math.PI * 2;
            const a1 = ((s + 1) / segs) * Math.PI * 2;
            mb.addCylinderSegment(
              [Math.cos(a0) * (rr + 0.07), Math.sin(a0) * (rr + 0.07), cz + side * 0.02],
              [Math.cos(a1) * (rr + 0.07), Math.sin(a1) * (rr + 0.07), cz + side * 0.02],
              0.016, 0.016, 5, 4
            );
          }
        }
      }
    }

    // 6. Catadioptric upper and lower curved crystal prism bands wrapping the drum
    for (const bandY of [-0.62, -0.46, 0.46, 0.62]) {
      const br = Math.sqrt(Math.max(0.2, R * R - bandY * bandY * 0.38));
      const segs = 36;
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2;
        const a1 = ((s + 1) / segs) * Math.PI * 2;
        mb.addCylinderSegment(
          [Math.sin(a0) * br, bandY, Math.cos(a0) * br],
          [Math.sin(a1) * br, bandY, Math.cos(a1) * br],
          0.052, 0.052, 5, 5
        );
      }
    }

    return mb.build();
  }

  // Build detailed ocean-going coastal trawler / steamer (curved flared hull, seated funnel, cranes, bridge rails, roof signal lamp!)
  function buildShip() {
    const mb = new MeshBuilder();

    // 1. Multi-section tapered steel hull with authentic curved bow flare & rounded stern!
    const stations = [
      // [z, halfWidthBot, halfWidthTop, deckY]
      [-15.5, 2.2, 3.1, 3.8],
      [-13.0, 3.2, 4.1, 3.9],
      [-8.0,  3.9, 4.5, 3.9],
      [ 2.0,  4.0, 4.6, 4.0],
      [ 7.5,  3.6, 4.4, 4.8],
      [11.5,  2.3, 3.4, 5.4],
      [14.8,  0.8, 1.8, 5.9],
      [16.6,  0.08, 0.25, 6.2]
    ];
    const keelY = -1.6;
    const base = mb.verts.length / 9;
    const rings = stations.length;
    const profPts = 6; // keel -> port bilge -> port rail -> deck center -> stbd rail -> stbd bilge
    for (let i = 0; i < rings; i++) {
      const [z, wb, wt, dy] = stations[i];
      const pts = [
        [0, keelY, -1],
        [-wb, 0.4, -0.8],
        [-wt, dy, -0.9],
        [0, dy + 0.12, 0],
        [wt, dy, 0.9],
        [wb, 0.4, 0.8]
      ];
      for (let p = 0; p < profPts; p++) {
        const px = pts[p][0], py = pts[p][1];
        const nx = p === 0 ? 0 : (p === 3 ? 0 : pts[p][2]);
        const ny = p === 0 ? -1 : (p === 3 ? 1 : 0.28);
        mb.pushVert(px, py, z, nx, ny, i === rings - 1 ? 0.6 : 0, i / (rings - 1), p / (profPts - 1), 10);
      }
    }
    for (let i = 0; i < rings - 1; i++) {
      for (let p = 0; p < profPts; p++) {
        const pn = (p + 1) % profPts;
        const a = base + i * profPts + p;
        const b = base + i * profPts + pn;
        const c = base + (i + 1) * profPts + pn;
        const d = base + (i + 1) * profPts + p;
        mb.addQuad(a, b, c, d);
      }
    }

    // Hull bulwark rail strips & stern deckhouse hatch
    mb.addBox(4.35, 4.45, -2.5, 0.32, 1.0, 17.5, 10);
    mb.addBox(-4.35, 4.45, -2.5, 0.32, 1.0, 17.5, 10);
    mb.addBox(0, 4.65, 5.2, 4.2, 1.25, 5.4, 2); // forward cargo hatch cover

    // 2. Main superstructure & tiered wheelhouse bridge
    mb.addBox(0, 6.2, -4.0, 6.8, 4.4, 10.6, 11);
    mb.addBox(0, 8.55, -4.0, 7.2, 0.32, 11.0, 2); // overhanging boat deck lip
    mb.addBox(0, 9.75, -1.6, 5.9, 2.55, 5.2, 11);
    mb.addBox(0, 11.15, -1.4, 6.4, 0.28, 5.8, 2); // dark bridge roof visor
    // Bridge wing decks
    mb.addBox(0, 9.45, 0.4, 8.2, 1.9, 1.7, 11);
    // Exterior deck safety handrails on bridge roof
    mb.addCylinderSegment([-3.1, 11.75, 1.2], [3.1, 11.75, 1.2], 0.045, 0.045, 6, 2);
    mb.addCylinderSegment([-3.1, 11.2, 1.2], [-3.1, 11.8, 1.2], 0.045, 0.045, 6, 2);
    mb.addCylinderSegment([ 3.1, 11.2, 1.2], [ 3.1, 11.8, 1.2], 0.045, 0.045, 6, 2);

    // 3. Seated tilted steel smokestack funnel anchored solidly into superstructure deck!
    mb.addBox(0, 10.9, -6.2, 2.35, 5.8, 3.25, 10, 0, -0.10, 0);
    mb.addBox(0, 13.65, -6.48, 2.50, 0.72, 3.40, 2, 0, -0.10, 0);
    mb.addBox(0, 12.1, -6.32, 2.48, 0.55, 3.38, 11, 0, -0.10, 0); // subtle funnel stripe

    // 4. Cargo masts, radar bar & angled derrick crane boom + stays
    mb.addCylinderSegment([0, 4.2, 8.4], [0, 17.6, 8.4], 0.26, 0.13, 8, 2);
    mb.addCylinderSegment([-3.2, 13.2, 8.4], [3.2, 13.2, 8.4], 0.11, 0.11, 6, 2);
    mb.addCylinderSegment([0, 7.6, 8.2], [0, 13.0, 2.6], 0.12, 0.09, 6, 2); // crane boom
    mb.addCylinderSegment([0, 17.4, 8.4], [0, 13.0, 2.6], 0.035, 0.035, 4, 2); // rigging cable
    mb.addCylinderSegment([0, 11.2, -1.6], [0, 16.6, -1.6], 0.21, 0.10, 8, 2);
    mb.addCylinderSegment([-2.4, 15.1, -1.6], [2.4, 15.1, -1.6], 0.10, 0.10, 6, 2);
    mb.addCylinderSegment([0, 16.4, -1.6], [0, 17.4, 8.4], 0.03, 0.03, 4, 2); // radio aerial wire
    // Lifeboat tucked under starboard davit
    mb.addSphere(3.75, 7.5, -5.2, 0.72, 0.62, 2.2, 10, 8, 11);

    // 5. Warm recessed bridge windows & cabin portholes (material 12)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        mb.addBox(side * 3.45, 6.75, -6.5 + i * 2.15, 0.10, 0.52, 0.58, 12);
      }
      mb.addBox(side * 3.00, 10.05, -0.8, 0.10, 0.62, 2.4, 12);
    }
    mb.addBox(0, 10.1, 1.04, 4.4, 0.64, 0.12, 12);

    // 6. Red (port -X) & green (starboard +X) navigation lights (material 15)
    mb.addBox(-4.15, 10.1, 0.4, 0.36, 0.36, 0.36, 15, 0, 0, 0, [0.1, 0.5]); // port red
    mb.addBox( 4.15, 10.1, 0.4, 0.36, 0.36, 0.36, 15, 0, 0, 0, [0.9, 0.5]); // starboard green

    // 7. Hero Bridge-Roof Mounted Signal Aldis Lamp (dark steel housing + glowing lens!)
    mb.addCylinderSegment([0.6, 11.15, -0.4], [0.6, 11.75, -0.4], 0.12, 0.10, 8, 2);
    mb.addBox(0.6, 11.75, -0.4, 0.62, 0.58, 0.68, 2);
    mb.addSphere(0.6, 11.75, -0.4, 0.42, 0.42, 0.42, 12, 10, 13);

    return mb.build();
  }

  // Build radial polar ocean mesh (centered at origin in local space; vertex shader shifts/scales around camera!)
  // High vertex density near camera for sharp Shot 2 / Shot 4 swells, seamless out to 2400 m horizon!
  function buildOceanGrid() {
    const rSegs = 128;
    const aSegs = 144;
    const verts = [];
    const indices = [];

    for (let ir = 0; ir <= rSegs; ir++) {
      const fr = ir / rSegs;
      // Exponential radial curve: super dense 0.5..3m spacing near camera, reaches 2600m smoothly!
      const radius = 0.0 + Math.pow(fr, 3.15) * 2600.0;
      for (let ia = 0; ia <= aSegs; ia++) {
        const a = (ia / aSegs) * Math.PI * 2.0;
        verts.push(Math.sin(a) * radius, 0.0, Math.cos(a) * radius, fr, a);
      }
    }
    const stride = aSegs + 1;
    for (let ir = 0; ir < rSegs; ir++) {
      for (let ia = 0; ia < aSegs; ia++) {
        const a = ir * stride + ia;
        indices.push(a, a + stride, a + stride + 1, a, a + stride + 1, a + 1);
      }
    }
    return {
      vertices: new Float32Array(verts),
      indices: new Uint32Array(indices)
    };
  }

  // Build instanced data for deterministic 3D rain streaks
  function buildRainData(count) {
    // 4 floats per streak: seedX, seedY, seedZ, speed/size seed
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      data[i * 4 + 0] = T.hash11(i * 1.13 + 0.7);
      data[i * 4 + 1] = T.hash11(i * 2.41 + 11.3);
      data[i * 4 + 2] = T.hash11(i * 3.79 + 29.1);
      data[i * 4 + 3] = T.hash11(i * 5.03 + 47.9);
    }
    return data;
  }

  // Build instanced data for cliff surf spray plumes + sea mist + Shot 6 lantern dust motes
  function buildParticleData(cliffCount, mistCount, moteCount) {
    // 4 floats/particle: [seedA, seedB, seedC, type] (type: 0=cliff spray, 1=sea mist, 2=lantern mote, 3=ship funnel steam)
    const shipSteam = 36;
    const total = cliffCount + mistCount + moteCount + shipSteam;
    const data = new Float32Array(total * 4);
    let idx = 0;
    const push = (type, n) => {
      for (let i = 0; i < n; i++) {
        data[idx * 4 + 0] = T.hash11(idx * 1.71 + 3.3);
        data[idx * 4 + 1] = T.hash11(idx * 2.93 + 17.7);
        data[idx * 4 + 2] = T.hash11(idx * 4.19 + 41.1);
        data[idx * 4 + 3] = type;
        idx++;
      }
    };
    push(0.0, cliffCount);
    push(1.0, mistCount);
    push(2.0, moteCount);
    push(3.0, shipSteam);
    return { data, count: total };
  }

  // Translucent outer lantern glass cylinder (separate pass after interior Fresnel lens!)
  function buildLanternGlass() {
    const mb = new MeshBuilder();
    mb.addLathe([
      [T.WORLD.lanternGlassR, 30.52],
      [T.WORLD.lanternGlassR, 33.92]
    ], 48, 6, 1.0);
    return mb.build();
  }

  root.LH = root.LH || {};
  root.LH.Geometry = {
    buildCliffIsland,
    buildLighthouse,
    buildFresnelAssembly,
    buildLanternGlass,
    buildShip,
    buildOceanGrid,
    buildRainData,
    buildParticleData
  };
})(window);
