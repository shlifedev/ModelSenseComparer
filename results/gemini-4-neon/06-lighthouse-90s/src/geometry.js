// Procedural 3D mesh builders for the headland, lighthouse, lantern room, Fresnel lens,
// clockwork brass gears, master switch lever, distant ship, ocean grid, and deterministic particle seeds.
// Vertex layout for standard 3D meshes: [px, py, pz, nx, ny, nz, u, v, matId, extra] (10 floats per vertex)
const Geometry = (() => {
  // Material IDs decoded in world fragment shader:
  // 0: Basalt wet cliff rock
  // 1: Weathered lighthouse masonry / painted stone bands
  // 2: Dark corroded cast iron (door, railings, mullions, machinery base)
  // 3: Aged brushed brass (gears, Fresnel crown, knife-switch blades)
  // 4: Verdigris weathered copper dome
  // 5: Dark slate / cottage roof & stone causeway
  // 6: Fresnel crystal prism glass
  // 7: Incandescent filament / carbon-arc core
  // 8: Ship weathered navy-steel hull & deck
  // 9: Ship white/rust superstructure & funnel
  // 10..13: Spiral-stair windows 0..3 (emissive keeper lantern climbing sequence)
  // 14: Ship bridge windows (warm amber glow upon response)
  // 15: Ship Aldis signal lamp reflector (intense answering flash!)
  // 16: Ship navigation lights (extra: 0=red port, 1=green stbd, 2=white mast)
  // 17: Switch insulated dark mahogany handle / porcelain insulators

  class MeshBuilder {
    constructor() {
      this.verts = [];
      this.indices = [];
    }

    addVertex(px, py, pz, nx, ny, nz, u, v, matId, extra = 0) {
      const idx = this.verts.length / 10;
      this.verts.push(px, py, pz, nx, ny, nz, u, v, matId, extra);
      return idx;
    }

    addTri(a, b, c) {
      this.indices.push(a, b, c);
    }

    addQuad(a, b, c, d) {
      this.indices.push(a, b, c, a, c, d);
    }

    // Add axis-aligned or oriented box centered at (cx, cy, cz) with half-extents (hx, hy, hz) and optional Y rotation
    addBox(cx, cy, cz, hx, hy, hz, matId, extra = 0, rotY = 0) {
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const xf = (x, y, z) => [
        cx + x * cosR + z * sinR,
        cy + y,
        cz - x * sinR + z * cosR,
      ];
      const nf = (x, y, z) => [
        x * cosR + z * sinR,
        y,
        -x * sinR + z * cosR,
      ];

      const faces = [
        // +Z
        { n: [0, 0, 1], c: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
        // -Z
        { n: [0, 0, -1], c: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
        // +X
        { n: [1, 0, 0], c: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
        // -X
        { n: [-1, 0, 0], c: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
        // +Y
        { n: [0, 1, 0], c: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
        // -Y
        { n: [0, -1, 0], c: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
      ];
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];

      for (const f of faces) {
        const nn = nf(f.n[0], f.n[1], f.n[2]);
        const ids = [];
        for (let i = 0; i < 4; i++) {
          const p = xf(f.c[i][0], f.c[i][1], f.c[i][2]);
          ids.push(this.addVertex(p[0], p[1], p[2], nn[0], nn[1], nn[2], uvs[i][0], uvs[i][1], matId, extra));
        }
        this.addQuad(ids[0], ids[1], ids[2], ids[3]);
      }
    }

    // Add tapered cylinder along Y axis (optional caps and inside-out flip for interior walls)
    addCylinder(cx, y0, y1, r0, r1, segs, rings, matId, extra = 0, capTop = true, capBot = true, invert = false, cz = 0) {
      const startIdx = this.verts.length / 10;
      const dy = y1 - y0;
      const dr = r0 - r1;
      const nLen = Math.hypot(dy, dr) || 1;
      const nRadial = (dy / nLen) * (invert ? -1 : 1);
      const nUp = (dr / nLen) * (invert ? -1 : 1);

      for (let j = 0; j <= rings; j++) {
        const v = j / rings;
        const y = Math3D.lerp(y0, y1, v);
        const r = Math3D.lerp(r0, r1, v);
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const a = u * Math.PI * 2;
          const sa = Math.sin(a), ca = Math.cos(a);
          this.addVertex(
            cx + sa * r, y, cz + ca * r,
            sa * nRadial, nUp, ca * nRadial,
            u, v, matId, extra
          );
        }
      }
      const stride = segs + 1;
      for (let j = 0; j < rings; j++) {
        for (let i = 0; i < segs; i++) {
          const a = startIdx + j * stride + i;
          const b = a + 1;
          const c = a + stride + 1;
          const d = a + stride;
          if (!invert) this.addQuad(a, b, c, d);
          else this.addQuad(a, d, c, b);
        }
      }

      if (capTop && r1 > 1e-4) {
        const ny = invert ? -1 : 1;
        const center = this.addVertex(cx, y1, cz, 0, ny, 0, 0.5, 0.5, matId, extra);
        const rimStart = this.verts.length / 10;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const sa = Math.sin(a), ca = Math.cos(a);
          this.addVertex(cx + sa * r1, y1, cz + ca * r1, 0, ny, 0, 0.5 + sa * 0.5, 0.5 + ca * 0.5, matId, extra);
        }
        for (let i = 0; i < segs; i++) {
          if (!invert) this.addTri(center, rimStart + i, rimStart + i + 1);
          else this.addTri(center, rimStart + i + 1, rimStart + i);
        }
      }

      if (capBot && r0 > 1e-4) {
        const ny = invert ? 1 : -1;
        const center = this.addVertex(cx, y0, cz, 0, ny, 0, 0.5, 0.5, matId, extra);
        const rimStart = this.verts.length / 10;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const sa = Math.sin(a), ca = Math.cos(a);
          this.addVertex(cx + sa * r0, y0, cz + ca * r0, 0, ny, 0, 0.5 + sa * 0.5, 0.5 + ca * 0.5, matId, extra);
        }
        for (let i = 0; i < segs; i++) {
          if (!invert) this.addTri(center, rimStart + i + 1, rimStart + i);
          else this.addTri(center, rimStart + i, rimStart + i + 1);
        }
      }
    }

    // Add cylinder strut connecting arbitrary 3D points p0 -> p1
    addStrut(p0, p1, radius, segs, matId, extra = 0) {
      const dir = Math3D.sub3(p1, p0);
      const len = Math3D.len3(dir);
      if (len < 1e-5) return;
      const fwd = Math3D.scale3(dir, 1 / len);
      const ref = Math.abs(fwd[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const right = Math3D.norm3(Math3D.cross3(ref, fwd));
      const up = Math3D.cross3(fwd, right);

      const start = this.verts.length / 10;
      for (let end = 0; end <= 1; end++) {
        const base = end === 0 ? p0 : p1;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const a = u * Math.PI * 2;
          const ca = Math.cos(a), sa = Math.sin(a);
          const nx = right[0] * ca + up[0] * sa;
          const ny = right[1] * ca + up[1] * sa;
          const nz = right[2] * ca + up[2] * sa;
          this.addVertex(
            base[0] + nx * radius,
            base[1] + ny * radius,
            base[2] + nz * radius,
            nx, ny, nz, u, end, matId, extra
          );
        }
      }
      const stride = segs + 1;
      for (let i = 0; i < segs; i++) {
        const a = start + i;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        this.addQuad(a, b, c, d);
      }
    }

    // Add torus ring centered at (cx, cy, cz) in XZ plane (or oriented in XY plane if axis === 'Z')
    addTorus(cx, cy, cz, majorR, minorR, majorSegs, minorSegs, matId, extra = 0, axis = 'Y') {
      const start = this.verts.length / 10;
      for (let j = 0; j <= majorSegs; j++) {
        const u = j / majorSegs;
        const phi = u * Math.PI * 2;
        const cp = Math.cos(phi), sp = Math.sin(phi);
        for (let i = 0; i <= minorSegs; i++) {
          const v = i / minorSegs;
          const theta = v * Math.PI * 2;
          const ct = Math.cos(theta), st = Math.sin(theta);
          const r = majorR + minorR * ct;
          let px, py, pz, nx, ny, nz;
          if (axis === 'Y') {
            px = cx + sp * r;
            py = cy + minorR * st;
            pz = cz + cp * r;
            nx = sp * ct;
            ny = st;
            nz = cp * ct;
          } else {
            // Oriented facing +Z / -Z (for Fresnel bullseye lenses)
            px = cx + cp * r;
            py = cy + sp * r;
            pz = cz + minorR * st;
            nx = cp * ct;
            ny = sp * ct;
            nz = st;
          }
          this.addVertex(px, py, pz, nx, ny, nz, u, v, matId, extra);
        }
      }
      const stride = minorSegs + 1;
      for (let j = 0; j < majorSegs; j++) {
        for (let i = 0; i < minorSegs; i++) {
          const a = start + j * stride + i;
          const b = a + 1;
          const c = a + stride + 1;
          const d = a + stride;
          this.addQuad(a, d, c, b);
        }
      }
    }

    addSphere(cx, cy, cz, rx, ry, rz, segs, rings, matId, extra = 0) {
      const start = this.verts.length / 10;
      for (let j = 0; j <= rings; j++) {
        const v = j / rings;
        const phi = v * Math.PI;
        const sp = Math.sin(phi), cp = Math.cos(phi);
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const th = u * Math.PI * 2;
          const st = Math.sin(th), ct = Math.cos(th);
          const nx = sp * st, ny = cp, nz = sp * ct;
          this.addVertex(
            cx + nx * rx, cy + ny * ry, cz + nz * rz,
            nx, ny, nz, u, v, matId, extra
          );
        }
      }
      const stride = segs + 1;
      for (let j = 0; j < rings; j++) {
        for (let i = 0; i < segs; i++) {
          const a = start + j * stride + i;
          const b = a + 1;
          const c = a + stride + 1;
          const d = a + stride;
          this.addQuad(a, b, c, d);
        }
      }
    }

    // Organic sculpted craggy volcanic basalt rock spire / outcrop (replaces blocky cube boulders!)
    addRockSpire(cx, baseY, cz, radX, height, radZ, seed) {
      const segs = 14;
      const rings = 7;
      const pts = [];
      for (let j = 0; j <= rings; j++) {
        const v = j / rings;
        const row = [];
        // Irregular tapered jagged crag profile
        const taper = Math.pow(1.0 - v, 0.58) * (1.0 + 0.18 * Math.sin(v * 5.0 + seed));
        const y = baseY + v * height;
        const leanX = Math.sin(seed * 2.1) * v * radX * 0.25;
        const leanZ = Math.cos(seed * 1.7) * v * radZ * 0.25;
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const jag = 0.72
            + 0.24 * Math.sin(a * 3.0 + seed * 3.7 + v * 2.1)
            + 0.16 * Math.cos(a * 5.0 - seed * 2.3 + v * 4.5)
            + 0.10 * Math.sin(a * 7.0 + seed * 5.1);
          const rx = Math.max(0.18, radX * taper * jag);
          const rz = Math.max(0.18, radZ * taper * jag);
          row.push([cx + leanX + Math.cos(a) * rx, y, cz + leanZ + Math.sin(a) * rz]);
        }
        pts.push(row);
      }
      // Build flat-faceted craggy rock quads so angular volcanic basalt faces catch rain & lightning crisply!
      for (let j = 0; j < rings; j++) {
        for (let i = 0; i < segs; i++) {
          const ni = (i + 1) % segs;
          const p0 = pts[j][i];
          const p1 = pts[j][ni];
          const p2 = pts[j + 1][ni];
          const p3 = pts[j + 1][i];
          const e1 = Math3D.sub3(p1, p0);
          const e2 = Math3D.sub3(p3, p0);
          const n = Math3D.norm3(Math3D.cross3(e2, e1));
          const i0 = this.addVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], i / segs, j / rings, 0, 0.2);
          const i1 = this.addVertex(p1[0], p1[1], p1[2], n[0], n[1], n[2], (i + 1) / segs, j / rings, 0, 0.2);
          const i2 = this.addVertex(p2[0], p2[1], p2[2], n[0], n[1], n[2], (i + 1) / segs, (j + 1) / rings, 0, 0.2);
          const i3 = this.addVertex(p3[0], p3[1], p3[2], n[0], n[1], n[2], i / segs, (j + 1) / rings, 0, 0.2);
          this.addQuad(i0, i3, i2, i1);
        }
      }
      // Jagged cap peak
      const peak = [cx + Math.sin(seed * 2.1) * radX * 0.26, baseY + height + 0.45, cz + Math.cos(seed * 1.7) * radZ * 0.26];
      const topRow = pts[rings];
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        const p0 = topRow[i], p1 = topRow[ni];
        const n = Math3D.norm3(Math3D.cross3(Math3D.sub3(peak, p0), Math3D.sub3(p1, p0)));
        const a = this.addVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], 0, 0, 0, 0.2);
        const b = this.addVertex(p1[0], p1[1], p1[2], n[0], n[1], n[2], 1, 0, 0, 0.2);
        const c = this.addVertex(peak[0], peak[1], peak[2], n[0], n[1], n[2], 0.5, 1, 0, 0.2);
        this.addTri(a, c, b);
      }
    }

    // Proper clean pitched gable roof prism (replaces stepped stacked boxes on keeper cottage!)
    addGableRoof(cx, baseY, cz, halfLenX, halfSpanZ, ridgeH, rotY, roofMat, wallMat) {
      const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
      const xf = (x, y, z) => [cx + x * cosR + z * sinR, baseY + y, cz - x * sinR + z * cosR];
      const nf = (x, y, z) => Math3D.norm3([x * cosR + z * sinR, y, -x * sinR + z * cosR]);

      // Two sloped roof planes (+Z slope and -Z slope)
      const nPlus = nf(0, halfSpanZ, ridgeH);
      const p0 = xf(-halfLenX, 0, halfSpanZ), p1 = xf(halfLenX, 0, halfSpanZ);
      const p2 = xf(halfLenX, ridgeH, 0), p3 = xf(-halfLenX, ridgeH, 0);
      const a0 = this.addVertex(...p0, ...nPlus, 0, 0, roofMat, 0);
      const a1 = this.addVertex(...p1, ...nPlus, 1, 0, roofMat, 0);
      const a2 = this.addVertex(...p2, ...nPlus, 1, 1, roofMat, 0);
      const a3 = this.addVertex(...p3, ...nPlus, 0, 1, roofMat, 0);
      this.addQuad(a0, a1, a2, a3);

      const nMinus = nf(0, halfSpanZ, -ridgeH);
      const q0 = xf(halfLenX, 0, -halfSpanZ), q1 = xf(-halfLenX, 0, -halfSpanZ);
      const q2 = xf(-halfLenX, ridgeH, 0), q3 = xf(halfLenX, ridgeH, 0);
      const b0 = this.addVertex(...q0, ...nMinus, 0, 0, roofMat, 0);
      const b1 = this.addVertex(...q1, ...nMinus, 1, 0, roofMat, 0);
      const b2 = this.addVertex(...q2, ...nMinus, 1, 1, roofMat, 0);
      const b3 = this.addVertex(...q3, ...nMinus, 0, 1, roofMat, 0);
      this.addQuad(b0, b1, b2, b3);

      // Two triangular stone gable end walls (+X and -X)
      const nPosX = nf(1, 0, 0);
      const g1 = this.addVertex(...xf(halfLenX - 0.18, 0, halfSpanZ - 0.18), ...nPosX, 0, 0, wallMat, 0.5);
      const g2 = this.addVertex(...xf(halfLenX - 0.18, 0, -(halfSpanZ - 0.18)), ...nPosX, 1, 0, wallMat, 0.5);
      const g3 = this.addVertex(...xf(halfLenX - 0.18, ridgeH - 0.05, 0), ...nPosX, 0.5, 1, wallMat, 0.5);
      this.addTri(g1, g2, g3);

      const nNegX = nf(-1, 0, 0);
      const h1 = this.addVertex(...xf(-(halfLenX - 0.18), 0, -(halfSpanZ - 0.18)), ...nNegX, 0, 0, wallMat, 0.5);
      const h2 = this.addVertex(...xf(-(halfLenX - 0.18), 0, halfSpanZ - 0.18), ...nNegX, 1, 0, wallMat, 0.5);
      const h3 = this.addVertex(...xf(-(halfLenX - 0.18), ridgeH - 0.05, 0), ...nNegX, 0.5, 1, wallMat, 0.5);
      this.addTri(h1, h2, h3);
    }

    build() {
      return {
        vertices: new Float32Array(this.verts),
        indices: new Uint32Array(this.indices),
        indexCount: this.indices.length,
      };
    }
  }

  // 1. High-density radial polar ocean mesh (2 floats per vertex: [xOffset, zOffset])
  function createOceanMesh() {
    const segsA = 168;
    const segsR = 136;
    const verts = [];
    const indices = [];
    for (let j = 0; j <= segsR; j++) {
      const v = j / segsR;
      // Exponential distribution: ~0.4m resolution near camera, stretching smoothly to 980m horizon
      const r = j === 0 ? 0.0 : 0.65 * (Math.pow(1500.0, v) - 1.0);
      for (let i = 0; i <= segsA; i++) {
        const a = (i / segsA) * Math.PI * 2;
        verts.push(Math.cos(a) * r, Math.sin(a) * r);
      }
    }
    const stride = segsA + 1;
    for (let j = 0; j < segsR; j++) {
      for (let i = 0; i < segsA; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        indices.push(a, d, c, a, c, b);
      }
    }
    return {
      vertices: new Float32Array(verts),
      indices: new Uint32Array(indices),
      indexCount: indices.length,
    };
  }

  // 2. Basalt headland, outlying sea stacks & coastal stone steps
  function createHeadlandMesh() {
    const mb = new MeshBuilder();
    const nx = 112;
    const nz = 112;
    const minX = -52, maxX = 48;
    const minZ = -34, maxZ = 72;

    const heights = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) {
      const z = Math3D.lerp(minZ, maxZ, j / nz);
      for (let i = 0; i <= nx; i++) {
        const x = Math3D.lerp(minX, maxX, i / nx);
        heights[j * (nx + 1) + i] = OceanModel.sampleHeadlandHeight(x, z);
      }
    }

    const dx = (maxX - minX) / nx;
    const dz = (maxZ - minZ) / nz;
    const start = mb.verts.length / 10;

    for (let j = 0; j <= nz; j++) {
      const z = minZ + j * dz;
      for (let i = 0; i <= nx; i++) {
        const x = minX + i * dx;
        const h = heights[j * (nx + 1) + i];
        const hL = heights[j * (nx + 1) + Math.max(0, i - 1)];
        const hR = heights[j * (nx + 1) + Math.min(nx, i + 1)];
        const hD = heights[Math.max(0, j - 1) * (nx + 1) + i];
        const hU = heights[Math.min(nz, j + 1) * (nx + 1) + i];
        const n = Math3D.norm3([-(hR - hL) / (2 * dx), 1.0, -(hU - hD) / (2 * dz)]);
        mb.addVertex(x, h, z, n[0], n[1], n[2], x * 0.08, z * 0.08, 0, 0);
      }
    }

    const stride = nx + 1;
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const a = start + j * stride + i;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        // Skip quads completely submerged below -6.5m to keep triangle fill crisp
        const maxH = Math.max(
          heights[j * stride + i],
          heights[j * stride + i + 1],
          heights[(j + 1) * stride + i],
          heights[(j + 1) * stride + i + 1]
        );
        if (maxH > -6.5) {
          mb.addQuad(a, d, c, b);
        }
      }
    }

    // Add organic jagged coastal volcanic basalt crags & outer reef sea stacks (zero boxy cubes!)
    const crags = [
      [-15.5, -2.5,  8.8, 5.2, 10.5, 4.4, 1.3],
      [ 11.8, -2.5,  8.2, 4.6,  9.2, 4.0, 2.7],
      [-31.2, -3.5, 26.2, 5.4, 10.8, 4.6, 4.1],
      [-26.8, -3.5, 23.0, 3.8,  7.4, 3.6, 5.5],
      [ 27.2, -3.5, 38.0, 4.8,  9.6, 4.2, 6.9],
      [-16.2, -3.5, 49.0, 4.2,  7.8, 3.8, 8.2],
      [ 12.2, -3.5, 56.0, 3.6,  6.2, 3.2, 9.4],
    ];
    for (const [bx, by, bz, rx, h, rz, seed] of crags) {
      mb.addRockSpire(bx, by, bz, rx, h, rz, seed);
    }

    // Stone causeway steps climbing SE cliff slope toward lighthouse entrance
    for (let s = 0; s < 14; s++) {
      const f = s / 13;
      const sx = Math3D.lerp(9.8, 3.8, f);
      const sz = Math3D.lerp(14.5, 5.2, f);
      const sy = Math3D.lerp(5.2, 10.1, f);
      mb.addBox(sx, sy, sz, 1.35, 0.35, 0.55, 5, 0.2, 0.56);
    }

    return mb.build();
  }

  // 3. Static Lighthouse architecture (plinth, tower, recessed stair windows, gallery, railings, watchroom, switch panel, mullions, cupola, keeper cottage)
  function createLighthouseStaticMesh() {
    const mb = new MeshBuilder();

    // Stone plinth foundation (y = 9.2..12.0)
    mb.addCylinder(0, 9.2, 12.0, 4.75, 4.25, 40, 4, 5, 0.0, true, false);

    // Main tapered masonry tower (y = 12.0..33.0, radius 3.98 -> 2.68)
    mb.addCylinder(0, 12.0, 33.0, 3.98, 2.68, 48, 28, 1, 0.0, true, false);

    // Heavy iron recessed doorway at SE face (azimuth = 0.55 rad)
    const doorAz = 0.55;
    const dSin = Math.sin(doorAz), dCos = Math.cos(doorAz);
    const doorR = 3.86;
    // Stone doorframe surround
    mb.addBox(dSin * doorR, 13.45, dCos * doorR, 0.92, 1.55, 0.42, 5, 0.1, doorAz);
    // Recessed rusted iron door leaf
    mb.addBox(dSin * (doorR + 0.18), 13.38, dCos * (doorR + 0.18), 0.66, 1.32, 0.28, 2, 0.2, doorAz);
    // Iron crossbar hinge straps
    mb.addBox(dSin * (doorR + 0.34), 13.9, dCos * (doorR + 0.34), 0.62, 0.08, 0.05, 2, 0.4, doorAz);
    mb.addBox(dSin * (doorR + 0.34), 12.8, dCos * (doorR + 0.34), 0.62, 0.08, 0.05, 2, 0.4, doorAz);

    // 4 Recessed spiral-stair windows facing SE (cleanly spaced well above iron door y=12..14.9!)
    const stairWins = [
      { y: 17.2, az: 0.42, mat: 10 },
      { y: 21.1, az: 0.58, mat: 11 },
      { y: 25.0, az: 0.46, mat: 12 },
      { y: 28.9, az: 0.60, mat: 13 },
    ];
    for (const w of stairWins) {
      const frac = (w.y - 12.0) / 21.0;
      const rAtY = Math3D.lerp(3.98, 2.68, frac);
      const sw = Math.sin(w.az), cw = Math.cos(w.az);
      // Dark stone recess frame
      mb.addBox(sw * (rAtY + 0.02), w.y, cw * (rAtY + 0.02), 0.44, 0.86, 0.24, 5, 0.1, w.az);
      // Emissive recessed window pane (glows sequentially as keeper climbs!)
      mb.addBox(sw * (rAtY + 0.14), w.y, cw * (rAtY + 0.14), 0.28, 0.68, 0.14, w.mat, 0.0, w.az);
      // Thin dark iron window cross-mullions for crisp architectural detail
      mb.addBox(sw * (rAtY + 0.28), w.y, cw * (rAtY + 0.28), 0.28, 0.032, 0.03, 2, 0.0, w.az);
      mb.addBox(sw * (rAtY + 0.28), w.y, cw * (rAtY + 0.28), 0.032, 0.68, 0.03, 2, 0.0, w.az);
      // Stone window sill
      mb.addBox(sw * (rAtY + 0.12), w.y - 0.84, cw * (rAtY + 0.12), 0.54, 0.11, 0.30, 5, 0.2, w.az);
    }

    // Corbeled stone gallery cornice & deck (y = 32.5..34.0)
    mb.addCylinder(0, 32.5, 33.4, 2.70, 3.55, 40, 3, 5, 0.0, true, true);
    mb.addCylinder(0, 33.4, 34.05, 3.58, 3.60, 40, 2, 5, 0.0, true, false);
    // 16 sculpted stone corbel brackets under gallery overhang
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 3.05;
      mb.addBox(Math.sin(a) * r, 32.6, Math.cos(a) * r, 0.18, 0.52, 0.46, 5, 0.15, a);
    }

    // Iron gallery railing (24 stanchions + 2 horizontal rings)
    const railR = 3.42;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      mb.addStrut(
        [Math.sin(a) * railR, 34.02, Math.cos(a) * railR],
        [Math.sin(a) * railR, 35.22, Math.cos(a) * railR],
        0.042, 6, 2, 0.0
      );
    }
    mb.addTorus(0, 35.22, 0, railR, 0.055, 48, 8, 2, 0.0, 'Y');
    mb.addTorus(0, 34.62, 0, railR, 0.036, 48, 6, 2, 0.0, 'Y');

    // Watchroom lower drum (y = 34.0..35.85, outer wall + inner wall for Shots 05 & 06 interior!)
    mb.addCylinder(0, 34.0, 35.85, 2.38, 2.38, 36, 3, 2, 0.1, true, false, false);
    mb.addCylinder(0, 34.0, 35.85, 2.24, 2.24, 36, 3, 2, 0.3, false, false, true);
    // Watchroom interior floor & upper walkway ring
    mb.addCylinder(0, 33.95, 34.08, 2.26, 2.26, 32, 1, 2, 0.2, true, false);
    // Central cast-iron Fresnel pedestal column (y = 34.08..36.20)
    mb.addCylinder(0, 34.08, 34.48, 0.92, 0.72, 24, 2, 2, 0.25, true, false);
    mb.addCylinder(0, 34.48, 35.75, 0.56, 0.48, 24, 2, 2, 0.25, true, false);
    mb.addCylinder(0, 35.75, 36.22, 0.98, 1.08, 28, 2, 3, 0.1, true, true); // Brass turntable bearing collar
    // Brass support columns placed clear of Shot 05 camera sightline to switch & gears!
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78;
      mb.addStrut(
        [Math.sin(a) * 0.58, 34.45, Math.cos(a) * 0.58],
        [Math.sin(a) * 0.76, 35.80, Math.cos(a) * 0.76],
        0.036, 8, 2, 0.2
      );
    }

    // Master Brass Knife-Switch Control Panel (Shot 05 HERO DETAIL!)
    // Mounted at (0.85, 34.98, 0.52), oriented to face Shot 05 camera at (-0.5, 35.3, 1.7)
    const swX = 0.85, swY = 34.98, swZ = 0.52;
    const swRot = -0.68; // Facing inward toward (-X, +Z)
    // Heavy iron mounting stanchion from floor
    mb.addStrut([swX, 34.05, swZ], [swX, 34.62, swZ], 0.06, 8, 2, 0.2);
    // Dark slate electrical backing board
    mb.addBox(swX, swY, swZ, 0.28, 0.34, 0.045, 5, 0.35, swRot);
    // Brass border trim frame
    mb.addBox(swX, swY + 0.34, swZ, 0.30, 0.022, 0.055, 3, 0.1, swRot);
    mb.addBox(swX, swY - 0.34, swZ, 0.30, 0.022, 0.055, 3, 0.1, swRot);
    // Local transform helper for switch components on the front (+Z local) face of slate panel
    const cS = Math.cos(swRot), sS = Math.sin(swRot);
    const swPt = (lx, ly, lz) => [
      swX + lx * cS + lz * sS,
      swY + ly,
      swZ - lx * sS + lz * cS,
    ];
    // Upper brass contact jaws (where the switch blades slam in at t=42.0s!)
    for (const side of [-0.095, 0.095]) {
      const jp = swPt(side, 0.14, 0.075);
      mb.addBox(jp[0], jp[1], jp[2], 0.026, 0.055, 0.045, 3, 0.0, swRot);
      // Lower pivot terminal blocks
      const pp = swPt(side, -0.14, 0.070);
      mb.addBox(pp[0], pp[1], pp[2], 0.028, 0.045, 0.042, 3, 0.0, swRot);
      // Copper feeder busbars going up toward Fresnel core
      const b0 = swPt(side, 0.19, 0.055);
      const b1 = swPt(side, 0.52, 0.045);
      mb.addStrut(b0, b1, 0.016, 6, 3, 0.35);
    }
    // Round brass ammeter/voltage gauge mounted at top of panel
    const gp = swPt(0.0, 0.25, 0.052);
    mb.addSphere(gp[0], gp[1], gp[2], 0.062, 0.062, 0.025, 16, 10, 3, 0.05);

    // Lantern Room Helical Cast-Iron Mullions (12 criss-crossing helical bars, y = 35.85..39.25, r = 2.27)
    const mSegs = 12;
    const mR = 2.27;
    const yG0 = 35.82, yG1 = 39.25;
    for (let i = 0; i < mSegs; i++) {
      const a0 = (i / mSegs) * Math.PI * 2;
      const twist = Math.PI * 2 / 6.0;
      const steps = 6;
      for (let dir of [-1, 1]) {
        for (let k = 0; k < steps; k++) {
          const f0 = k / steps;
          const f1 = (k + 1) / steps;
          const ang0 = a0 + dir * twist * f0;
          const ang1 = a0 + dir * twist * f1;
          mb.addStrut(
            [Math.sin(ang0) * mR, Math3D.lerp(yG0, yG1, f0), Math.cos(ang0) * mR],
            [Math.sin(ang1) * mR, Math3D.lerp(yG0, yG1, f1), Math.cos(ang1) * mR],
            0.040, 6, 2, 0.0
          );
        }
      }
    }
    // Lower and upper iron lantern rings
    mb.addTorus(0, yG0, 0, mR, 0.085, 36, 8, 2, 0.0, 'Y');
    mb.addTorus(0, yG1, 0, mR, 0.11, 36, 8, 2, 0.0, 'Y');

    // Copper Cupola Dome Roof (y = 39.25..41.75)
    const domeRings = 12;
    const domeSegs = 32;
    for (let j = 0; j < domeRings; j++) {
      const f0 = j / domeRings;
      const f1 = (j + 1) / domeRings;
      const r0 = Math.cos(f0 * Math.PI * 0.5) * 2.48;
      const r1 = Math.cos(f1 * Math.PI * 0.5) * 2.48;
      const yy0 = 39.25 + Math.sin(f0 * Math.PI * 0.5) * 2.35;
      const yy1 = 39.25 + Math.sin(f1 * Math.PI * 0.5) * 2.35;
      mb.addCylinder(0, yy0, yy1, r0, Math.max(0.08, r1), domeSegs, 1, 4, 0.0, j === domeRings - 1, false);
    }
    // Cupola interior ceiling cap so looking up inside Shot 06 sees dark iron canopy
    mb.addCylinder(0, 39.22, 39.35, 2.32, 0.4, 24, 1, 2, 0.2, true, false, true);
    // Vent ball & lightning rod finial
    mb.addSphere(0, 41.95, 0, 0.36, 0.36, 0.36, 16, 12, 4, 0.2);
    mb.addCylinder(0, 42.2, 44.5, 0.06, 0.015, 8, 1, 2, 0.0, true, false);

    // Keeper's Stone Cottage huddled on leeward side of headland (-7.6, 8.6, -5.4) with real pitched gable roof!
    const cx = -7.6, cy = 8.6, cz = -5.4, cRot = 0.32;
    mb.addBox(cx, cy + 1.7, cz, 3.5, 1.9, 2.4, 1, 0.5, cRot); // Weathered stone walls
    mb.addGableRoof(cx, cy + 3.55, cz, 3.85, 2.85, 2.15, cRot, 5, 1);
    // Stone chimney
    mb.addBox(cx - 2.3, cy + 5.1, cz - 0.45, 0.48, 1.35, 0.48, 5, 0.1, cRot);

    return mb.build();
  }

  // 4. Master Knife-Switch Lever (local pivot at origin, rotates around local X!)
  function createSwitchLeverMesh() {
    const mb = new MeshBuilder();
    // Dual copper/brass throw blades extending along +Y from pivot
    for (const side of [-0.095, 0.095]) {
      mb.addBox(side, 0.14, 0.0, 0.016, 0.16, 0.022, 3, 0.0);
    }
    // Crossbar yoke connecting the two blades
    mb.addBox(0.0, 0.28, 0.0, 0.13, 0.020, 0.022, 3, 0.0);
    // Insulated turned wooden grip handle projecting outward along +Z
    mb.addStrut([0, 0.28, 0.0], [0, 0.28, 0.16], 0.026, 10, 17, 0.0);
    mb.addSphere(0, 0.28, 0.165, 0.032, 0.032, 0.032, 10, 8, 17, 0.0);
    return mb.build();
  }

  // 5. Procedural Toothed Brass Spur Gear (in XZ plane, centered at origin)
  function createGearMesh(teeth, outerR, innerR, thickness) {
    const mb = new MeshBuilder();
    const rootR = outerR * 0.88;
    // Main rim ring
    mb.addCylinder(0, -thickness * 0.5, thickness * 0.5, rootR, rootR, teeth * 2, 1, 3, 0.1, true, true);
    // Central boss hub
    mb.addCylinder(0, -thickness * 0.85, thickness * 0.85, innerR, innerR, 18, 1, 3, 0.0, true, true);
    // Individual gear teeth
    const toothWidth = (Math.PI * outerR / teeth) * 0.44;
    const toothDepth = (outerR - rootR) * 0.72;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const midR = rootR + toothDepth * 0.45;
      mb.addBox(
        Math.sin(a) * midR,
        0,
        Math.cos(a) * midR,
        toothWidth,
        thickness * 0.48,
        toothDepth,
        3,
        0.0,
        a
      );
    }
    // Radial decorative spokes on top & bottom
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      mb.addStrut(
        [Math.sin(a) * innerR * 0.8, 0, Math.cos(a) * innerR * 0.8],
        [Math.sin(a) * rootR * 0.92, 0, Math.cos(a) * rootR * 0.92],
        thickness * 0.36, 6, 3, 0.15
      );
    }
    return mb.build();
  }

  // 6. Revolving Fresnel Catadioptric Lens Assembly (centered at origin, beams along +Z and -Z!)
  function createFresnelLensMesh() {
    const mb = new MeshBuilder();
    const R = 1.06;

    // Bottom and top ornate brass crown rings
    mb.addTorus(0, -1.12, 0, R * 1.02, 0.068, 36, 10, 3, 0.0, 'Y');
    mb.addTorus(0,  1.12, 0, R * 0.98, 0.068, 36, 10, 3, 0.0, 'Y');
    mb.addTorus(0, -0.58, 0, R * 1.04, 0.042, 36, 8,  3, 0.0, 'Y');
    mb.addTorus(0,  0.58, 0, R * 1.04, 0.042, 36, 8,  3, 0.0, 'Y');

    // 4 primary vertical brass lens frames (positioned off-axis at 45° so +Z and -Z bullseyes are wide open!)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      mb.addStrut(
        [Math.sin(a) * R * 1.02, -1.18, Math.cos(a) * R * 1.02],
        [Math.sin(a) * R * 0.98,  1.18, Math.cos(a) * R * 0.98],
        0.045, 8, 3, 0.0
      );
    }

    // Sleek faceted catadioptric horizontal crystal prism rings (lets central filament shine crisply through!)
    const ringHeights = [-0.94, -0.78, -0.64, -0.42, -0.26, 0.26, 0.42, 0.64, 0.78, 0.94];
    for (let idx = 0; idx < ringHeights.length; idx++) {
      const ry = ringHeights[idx];
      const radScale = 1.0 - 0.12 * Math.pow(Math.abs(ry), 1.6);
      mb.addTorus(0, ry, 0, R * radScale, 0.030, 36, 8, 6, idx / ringHeights.length, 'Y');
    }

    // Two iconic opposing multi-ring circular BULLSEYE LENSES along +Z and -Z!
    for (const dir of [1, -1]) {
      const zPos = dir * (R * 1.02);
      // Outer brass bezel collar
      mb.addTorus(0, 0, zPos, 0.54, 0.034, 28, 8, 3, 0.0, 'Z');
      // Concentric glass Fresnel dioptric rings
      mb.addTorus(0, 0, zPos + dir * 0.03, 0.41, 0.028, 28, 8, 6, 0.75, 'Z');
      mb.addTorus(0, 0, zPos + dir * 0.05, 0.27, 0.028, 24, 8, 6, 0.85, 'Z');
      // Central convex bullseye crystal lens dome
      mb.addSphere(0, 0, zPos + dir * 0.07, 0.16, 0.16, 0.07, 18, 12, 6, 1.0);
    }

    // Classic 2-panel bivalve Fresnel lens: side brass accent frames instead of opaque spheres
    for (const dir of [1, -1]) {
      mb.addTorus(dir * R * 0.99, 0, 0, 0.30, 0.024, 24, 6, 3, 0.0, 'Y');
    }

    return mb.build();
  }

  // 7. Central Carbon-Arc / Filament Incandescent Core (centered at (0, 37.5, 0))
  function createFilamentMesh() {
    const mb = new MeshBuilder();
    // Glowing central bulb / arc plasma sphere
    mb.addSphere(0, 0, 0, 0.24, 0.32, 0.24, 20, 14, 7, 1.0);
    // Helical glowing filament coils around the core
    mb.addTorus(0, -0.10, 0, 0.18, 0.025, 24, 6, 7, 0.9, 'Y');
    mb.addTorus(0,  0.00, 0, 0.20, 0.028, 24, 6, 7, 1.0, 'Y');
    mb.addTorus(0,  0.10, 0, 0.18, 0.025, 24, 6, 7, 0.9, 'Y');
    // Dark carbon electrodes above and below
    mb.addCylinder(0, -0.82, -0.26, 0.075, 0.045, 12, 1, 2, 0.0, true, true);
    mb.addCylinder(0,  0.26,  0.76, 0.045, 0.070, 12, 1, 2, 0.0, true, true);
    // Brass electrode holder base
    mb.addCylinder(0, -1.25, -0.82, 0.22, 0.14, 16, 1, 3, 0.0, true, true);
    return mb.build();
  }

  // 8. Lantern Room Storm Glass Enclosure (translucent pass with animated shader rain rivulets)
  function createLanternGlassMesh() {
    const mb = new MeshBuilder();
    // Both outer and inner faces so glass is visible both from outside (Shots 1,2,4,7,10) and inside (Shots 5,6)!
    mb.addCylinder(0, 35.85, 39.22, 2.23, 2.23, 36, 6, 6, 0.0, false, false, false);
    mb.addCylinder(0, 35.85, 39.22, 2.21, 2.21, 36, 6, 6, 1.0, false, false, true);
    return mb.build();
  }

  // 9. Distant Storm-Tossed Coastal Ship (42m steel freighter/trawler, local +Z = bow, Y = 0 waterline)
  function createShipMesh() {
    const mb = new MeshBuilder();

    // Sculpted steel hull cross-sections along Z from stern (-21m) to sharp bow (+22m)
    const sections = [
      { z: -20.5, wBot: 2.2, wTop: 3.1, yBot: -2.8, yTop: 3.8 },
      { z: -15.0, wBot: 3.2, wTop: 3.9, yBot: -3.2, yTop: 3.5 },
      { z:  -6.0, wBot: 3.5, wTop: 4.1, yBot: -3.3, yTop: 3.2 },
      { z:   5.0, wBot: 3.4, wTop: 4.0, yBot: -3.2, yTop: 3.4 },
      { z:  13.5, wBot: 2.3, wTop: 3.3, yBot: -2.9, yTop: 4.4 },
      { z:  19.0, wBot: 0.9, wTop: 1.9, yBot: -2.5, yTop: 5.2 },
      { z:  22.5, wBot: 0.15, wTop: 0.25, yBot: -1.8, yTop: 5.8 },
    ];

    // Build hull side panels + deck + bottom smoothly
    for (let s = 0; s < sections.length - 1; s++) {
      const a = sections[s];
      const b = sections[s + 1];
      // Port (-X) and Starboard (+X) hull sides
      for (const side of [-1, 1]) {
        const p0 = [side * a.wBot, a.yBot, a.z];
        const p1 = [side * b.wBot, b.yBot, b.z];
        const p2 = [side * b.wTop, b.yTop, b.z];
        const p3 = [side * a.wTop, a.yTop, a.z];
        const e1 = Math3D.sub3(p1, p0);
        const e2 = Math3D.sub3(p3, p0);
        const rawN = Math3D.cross3(e1, e2);
        const n = Math3D.norm3(side > 0 ? Math3D.scale3(rawN, -1) : rawN);
        const i0 = mb.addVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], 0, 0, 8, 0.0);
        const i1 = mb.addVertex(p1[0], p1[1], p1[2], n[0], n[1], n[2], 1, 0, 8, 0.0);
        const i2 = mb.addVertex(p2[0], p2[1], p2[2], n[0], n[1], n[2], 1, 1, 8, 0.0);
        const i3 = mb.addVertex(p3[0], p3[1], p3[2], n[0], n[1], n[2], 0, 1, 8, 0.0);
        if (side > 0) mb.addQuad(i0, i3, i2, i1);
        else mb.addQuad(i0, i1, i2, i3);
      }
      // Main deck surface
      const d0 = mb.addVertex(-a.wTop, a.yTop, a.z, 0, 1, 0, 0, 0, 8, 0.3);
      const d1 = mb.addVertex( a.wTop, a.yTop, a.z, 0, 1, 0, 1, 0, 8, 0.3);
      const d2 = mb.addVertex( b.wTop, b.yTop, b.z, 0, 1, 0, 1, 1, 8, 0.3);
      const d3 = mb.addVertex(-b.wTop, b.yTop, b.z, 0, 1, 0, 0, 1, 8, 0.3);
      mb.addQuad(d0, d1, d2, d3);
    }
    // Transom stern cap
    const st = sections[0];
    mb.addBox(0, (st.yBot + st.yTop) * 0.5, st.z, st.wTop * 0.92, (st.yTop - st.yBot) * 0.5, 0.35, 8, 0.0);

    // Raised forecastle bulwarks & forward cargo hatch
    mb.addBox(0, 4.1, 4.5, 2.2, 0.85, 4.2, 8, 0.4);
    mb.addBox(-3.6, 4.0, 2.0, 0.22, 0.65, 8.5, 8, 0.2);
    mb.addBox( 3.6, 4.0, 2.0, 0.22, 0.65, 8.5, 8, 0.2);

    // Aft-Midship Superstructure & Wheelhouse Bridge (z = -12..-1)
    mb.addBox(0, 5.2, -7.2, 3.2, 1.9, 5.6, 9, 0.0);    // Lower cabin house
    mb.addBox(0, 7.6, -5.8, 2.9, 1.3, 3.6, 9, 0.1);    // Upper bridge house
    mb.addBox(0, 8.85, -5.6, 3.6, 0.22, 4.0, 9, 0.2);  // Bridge roof overhang + bridge wings!

    // Bridge & Cabin Windows with crisp dark steel window mullions on BOTH port (-X) and starboard (+X, facing lighthouse!)
    mb.addBox(0, 7.75, -2.15, 2.35, 0.42, 0.12, 14, 0.9);    // Forward bridge window band
    for (let mx = -1.6; mx <= 1.61; mx += 0.8) {
      mb.addBox(mx, 7.75, -2.06, 0.06, 0.46, 0.06, 2, 0.0);  // Vertical steel bridge mullions
    }
    mb.addBox(-2.92, 7.75, -5.6, 0.12, 0.40, 2.3, 14, 0.85); // Port bridge windows
    mb.addBox( 2.92, 7.75, -5.6, 0.12, 0.40, 2.3, 14, 0.85); // Starboard bridge windows (facing lighthouse!)
    for (let mz = -7.2; mz <= -4.0; mz += 0.8) {
      mb.addBox(-2.98, 7.75, mz, 0.06, 0.44, 0.06, 2, 0.0);
      mb.addBox( 2.98, 7.75, mz, 0.06, 0.44, 0.06, 2, 0.0);
    }
    // Individual illuminated portholes along BOTH lower cabin sides
    for (let pz = -9.2; pz <= -3.6; pz += 1.4) {
      mb.addSphere(-3.22, 5.4, pz, 0.10, 0.24, 0.24, 10, 8, 14, 0.65);
      mb.addSphere( 3.22, 5.4, pz, 0.10, 0.24, 0.24, 10, 8, 14, 0.65);
    }

    // Tall Smokestack Funnel (angled slightly aft)
    mb.addCylinder(0, 8.5, 13.4, 1.05, 0.88, 16, 2, 9, 0.5, true, false, false, -9.8);
    mb.addCylinder(0, 12.6, 13.5, 0.93, 0.90, 16, 1, 2, 0.0, true, false, false, -9.8); // Dark soot funnel cap

    // Foremast & Mainmast with Cross-Yardarms & Rigging Stays (iconic ship silhouette!)
    // Foremast at z = 11.0
    mb.addCylinder(0, 3.8, 17.8, 0.24, 0.11, 10, 1, 2, 0.1, true, false, false, 11.0);
    mb.addBox(0, 13.6, 11.0, 3.4, 0.10, 0.10, 2, 0.1); // Upper yardarm
    mb.addBox(0, 10.4, 11.0, 2.4, 0.10, 0.10, 2, 0.1); // Lower boom
    // Main/Radar mast atop bridge at z = -5.2
    mb.addCylinder(0, 8.9, 18.6, 0.22, 0.09, 10, 1, 2, 0.1, true, false, false, -5.2);
    mb.addBox(0, 15.2, -5.2, 2.8, 0.09, 0.09, 2, 0.1);
    // Rigging stays
    mb.addStrut([0, 17.5, 11.0], [0, 5.6, 21.8], 0.045, 5, 2, 0.0);
    mb.addStrut([0, 17.2, 11.0], [0, 18.2, -5.2], 0.045, 5, 2, 0.0);
    mb.addStrut([0, 18.2, -5.2], [0, 4.0, -19.5], 0.045, 5, 2, 0.0);

    // Navigation Lights (matId = 16; extra: 0=red port, 1=green stbd, 2=white masthead)
    mb.addSphere(-3.5, 9.2, -4.4, 0.24, 0.24, 0.24, 10, 8, 16, 0.0); // Port Red
    mb.addSphere( 3.5, 9.2, -4.4, 0.24, 0.24, 0.24, 10, 8, 16, 1.0); // Starboard Green
    mb.addSphere( 0.0, 18.0, 11.0, 0.26, 0.26, 0.26, 10, 8, 16, 2.0); // Fore Masthead White
    mb.addSphere( 0.0, 18.8, -5.2, 0.26, 0.26, 0.26, 10, 8, 16, 2.0); // Main Masthead White

    // HERO ALDIS SIGNAL LAMP mounted prominently on outer STARBOARD (+X) forward bridge wing rail facing lighthouse! (matId = 15)
    mb.addCylinder(3.55, 8.92, 9.48, 0.10, 0.10, 8, 1, 2, 0.0, true, false, false, -2.40);
    mb.addSphere(3.55, 9.55, -2.40, 0.48, 0.48, 0.48, 14, 10, 15, 1.0);

    return mb.build();
  }

  // 10. Deterministic 3D Rain Streak Instance Data (4200 raindrops in camera-wrapping tiling volume)
  function createRainInstances(count = 4200) {
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      data[i * 4 + 0] = Math3D.hash11(i * 1.17 + 0.31); // seedX [0,1]
      data[i * 4 + 1] = Math3D.hash11(i * 2.39 + 1.73); // seedY [0,1]
      data[i * 4 + 2] = Math3D.hash11(i * 3.71 + 4.19); // seedZ [0,1]
      data[i * 4 + 3] = 0.75 + 0.55 * Math3D.hash11(i * 5.13 + 9.47); // speed & length scale
    }
    return { data, count };
  }

  // 11. Deterministic Surf Spray & Breaking Mist Puffs (anchored around headland cliffs & reef rocks)
  function createSprayInstances(count = 520) {
    // Layout per instance: [baseX, baseY, baseZ, radius, phase, freq, dirX, dirZ] (8 floats)
    const data = new Float32Array(count * 8);
    const rocks = OceanModel.ROCK_FEATURES;
    for (let i = 0; i < count; i++) {
      const h0 = Math3D.hash11(i * 1.31 + 2.1);
      const h1 = Math3D.hash11(i * 2.73 + 5.7);
      const h2 = Math3D.hash11(i * 4.19 + 8.3);
      const h3 = Math3D.hash11(i * 6.41 + 1.9);
      const h4 = Math3D.hash11(i * 8.13 + 3.5);

      // Weight 65% around main headland & cliff spurs, 35% around outer reef stacks
      const rockIdx = h0 < 0.45 ? 0 : Math.min(rocks.length - 1, 1 + Math.floor(((h0 - 0.45) / 0.55) * (rocks.length - 1)));
      const [rx, rz, rad] = rocks[rockIdx];
      const ang = h1 * Math.PI * 2;
      const ringR = rad * (0.78 + 0.36 * h2);
      const bx = rx + Math.cos(ang) * ringR;
      const bz = rz + Math.sin(ang) * ringR;
      const by = Math.max(-0.5, OceanModel.sampleHeadlandHeight(bx, bz) * 0.35);

      data[i * 8 + 0] = bx;
      data[i * 8 + 1] = by;
      data[i * 8 + 2] = bz;
      data[i * 8 + 3] = 2.6 + 5.2 * h3; // billboard size
      data[i * 8 + 4] = h4;             // cycle phase [0,1]
      data[i * 8 + 5] = 0.24 + 0.22 * Math3D.hash11(i * 9.7); // cycle frequency Hz
      data[i * 8 + 6] = Math.cos(ang);
      data[i * 8 + 7] = Math.sin(ang);
    }
    return { data, count };
  }

  // 12. Deterministic Electric Sparks & Interior Dust Motes (Shots 05 & 06)
  function createSparkInstances(count = 420) {
    // [seedX, seedY, seedZ, typeAndPhase]
    // First 240: explosive ballistic sparks erupting from master switch at (0.82, 35.10, 0.56) at t=42.0s
    // Next 180: drifting atmospheric dust & warm glowing motes inside watchroom & Fresnel lantern room
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      data[i * 4 + 0] = Math3D.hash11(i * 1.91 + 0.7);
      data[i * 4 + 1] = Math3D.hash11(i * 3.17 + 2.3);
      data[i * 4 + 2] = Math3D.hash11(i * 5.43 + 6.1);
      data[i * 4 + 3] = i < 240 ? (Math3D.hash11(i * 7.89 + 4.2)) : -(0.1 + 0.9 * Math3D.hash11(i * 7.89 + 4.2));
    }
    return { data, count };
  }

  return {
    createOceanMesh,
    createHeadlandMesh,
    createLighthouseStaticMesh,
    createSwitchLeverMesh,
    createGearMesh,
    createFresnelLensMesh,
    createFilamentMesh,
    createLanternGlassMesh,
    createShipMesh,
    createRainInstances,
    createSprayInstances,
    createSparkInstances,
  };
})();
