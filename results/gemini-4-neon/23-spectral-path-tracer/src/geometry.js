// Procedural Geometry Generators:
// - Gallery Cornell Box & beveled pedestals
// - Exact 60-degree Equilateral Optical Prism (for exact Snell-Sellmeier verification)
// - Oil Slick Basin & smooth river pebbles
// - Exact 57-facet Marcel Tolkowsky Round Brilliant Cut Diamond (watertight, strictly coplanar facets)
// - 131,072+ Triangle Procedural Sculpted Fluted Trefoil Knot + Interlocking Crystal Helix

(function (global) {
  'use strict';

  function v3Sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function v3Add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function v3Scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function v3Dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function v3Cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
  }
  function v3Norm(a) {
    const l = Math.hypot(a[0], a[1], a[2]);
    return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
  }

  function makeTransform(pos, rotX, rotY, rotZ, scale) {
    const cx = Math.cos(rotX || 0), sx = Math.sin(rotX || 0);
    const cy = Math.cos(rotY || 0), sy = Math.sin(rotY || 0);
    const cz = Math.cos(rotZ || 0), sz = Math.sin(rotZ || 0);
    const s = scale === undefined ? 1 : scale;
    const px = pos ? pos[0] : 0, py = pos ? pos[1] : 0, pz = pos ? pos[2] : 0;

    function applyDir(v) {
      // Rz * Rx * Ry
      let x = v[0], y = v[1], z = v[2];
      // Ry
      let x1 = x * cy + z * sy;
      let y1 = y;
      let z1 = -x * sy + z * cy;
      // Rx
      let x2 = x1;
      let y2 = y1 * cx - z1 * sx;
      let z2 = y1 * sx + z1 * cx;
      // Rz
      let x3 = x2 * cz - y2 * sz;
      let y3 = x2 * sz + y2 * cz;
      let z3 = z2;
      return [x3, y3, z3];
    }

    function applyPt(v) {
      const d = applyDir([v[0] * s, v[1] * s, v[2] * s]);
      return [d[0] + px, d[1] + py, d[2] + pz];
    }

    return { applyPt, applyDir };
  }

  class MeshBuilder {
    constructor(initialCapacity = 4096) {
      this.cap = initialCapacity;
      this.triCount = 0;
      this.v0 = new Float32Array(this.cap * 3);
      this.v1 = new Float32Array(this.cap * 3);
      this.v2 = new Float32Array(this.cap * 3);
      this.n0 = new Float32Array(this.cap * 3);
      this.n1 = new Float32Array(this.cap * 3);
      this.n2 = new Float32Array(this.cap * 3);
      this.matIds = new Int32Array(this.cap);
      this.flags = new Uint8Array(this.cap);
    }

    _grow(needed) {
      if (needed <= this.cap) return;
      let next = this.cap;
      while (next < needed) next *= 2;
      const growF = (old) => {
        const arr = new Float32Array(next * 3);
        arr.set(old);
        return arr;
      };
      this.v0 = growF(this.v0);
      this.v1 = growF(this.v1);
      this.v2 = growF(this.v2);
      this.n0 = growF(this.n0);
      this.n1 = growF(this.n1);
      this.n2 = growF(this.n2);
      const m = new Int32Array(next); m.set(this.matIds); this.matIds = m;
      const f = new Uint8Array(next); f.set(this.flags); this.flags = f;
      this.cap = next;
    }

    addTriangle(a, b, c, matId, na, nb, nc, isFlat) {
      const e1 = v3Sub(b, a);
      const e2 = v3Sub(c, a);
      const cr = v3Cross(e1, e2);
      const len = Math.hypot(cr[0], cr[1], cr[2]);
      if (len < 1e-11) return; // skip degenerate

      this._grow(this.triCount + 1);
      const i = this.triCount++;
      const k = i * 3;
      this.v0[k] = a[0]; this.v0[k + 1] = a[1]; this.v0[k + 2] = a[2];
      this.v1[k] = b[0]; this.v1[k + 1] = b[1]; this.v1[k + 2] = b[2];
      this.v2[k] = c[0]; this.v2[k + 1] = c[1]; this.v2[k + 2] = c[2];

      const gn = [cr[0] / len, cr[1] / len, cr[2] / len];
      const fn0 = na || gn;
      const fn1 = nb || gn;
      const fn2 = nc || gn;
      this.n0[k] = fn0[0]; this.n0[k + 1] = fn0[1]; this.n0[k + 2] = fn0[2];
      this.n1[k] = fn1[0]; this.n1[k + 1] = fn1[1]; this.n1[k + 2] = fn1[2];
      this.n2[k] = fn2[0]; this.n2[k + 1] = fn2[1]; this.n2[k + 2] = fn2[2];

      this.matIds[i] = matId;
      this.flags[i] = (isFlat || !na) ? 1 : 0;
    }

    // CCW quad facing outward (a, b, c, d)
    addQuad(a, b, c, d, matId, na, nb, nc, nd, isFlat) {
      this.addTriangle(a, b, c, matId, na, nb, nc, isFlat);
      this.addTriangle(a, c, d, matId, na, nc, nd, isFlat);
    }

    // Axis-aligned or rotated box centered at `center` with full dimensions `(sx, sy, sz)`
    addBox(center, size, matId, rotX = 0, rotY = 0, rotZ = 0) {
      const hx = size[0] * 0.5, hy = size[1] * 0.5, hz = size[2] * 0.5;
      const xf = makeTransform(center, rotX, rotY, rotZ, 1);
      const pts = [
        [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
        [-hx, -hy,  hz], [hx, -hy,  hz], [hx, hy,  hz], [-hx, hy,  hz],
      ].map((p) => xf.applyPt(p));

      // Outward CCW faces
      this.addQuad(pts[4], pts[5], pts[6], pts[7], matId, null, null, null, null, true); // +Z
      this.addQuad(pts[1], pts[0], pts[3], pts[2], matId, null, null, null, null, true); // -Z
      this.addQuad(pts[5], pts[1], pts[2], pts[6], matId, null, null, null, null, true); // +X
      this.addQuad(pts[0], pts[4], pts[7], pts[3], matId, null, null, null, null, true); // -X
      this.addQuad(pts[7], pts[6], pts[2], pts[3], matId, null, null, null, null, true); // +Y
      this.addQuad(pts[0], pts[1], pts[5], pts[4], matId, null, null, null, null, true); // -Y
    }

    // Cylinder / frustum along Y axis centered at `center`
    addCylinder(center, rBot, rTop, height, segs, matId, rotX = 0, rotY = 0, rotZ = 0, caps = true) {
      const xf = makeTransform(center, rotX, rotY, rotZ, 1);
      const hy = height * 0.5;
      const slope = (rBot - rTop) / Math.max(height, 1e-6);

      const bot = [], top = [], nSide = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        bot.push(xf.applyPt([rBot * ca, -hy, rBot * sa]));
        top.push(xf.applyPt([rTop * ca,  hy, rTop * sa]));
        nSide.push(v3Norm(xf.applyDir([ca, slope, sa])));
      }

      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        this.addQuad(bot[i], bot[j], top[j], top[i], matId, nSide[i], nSide[j], nSide[j], nSide[i], false);
      }

      if (caps) {
        const cTop = xf.applyPt([0, hy, 0]);
        const cBot = xf.applyPt([0, -hy, 0]);
        for (let i = 0; i < segs; i++) {
          const j = (i + 1) % segs;
          if (rTop > 1e-6) this.addTriangle(cTop, top[j], top[i], matId, null, null, null, true);
          if (rBot > 1e-6) this.addTriangle(cBot, bot[i], bot[j], matId, null, null, null, true);
        }
      }
    }

    // Hollow ring / beveled cylindrical rim
    addRing(center, rInner, rOuter, height, segs, matId) {
      const hy = height * 0.5;
      const cx = center[0], cy = center[1], cz = center[2];
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);

        const ob0 = [cx + rOuter * c0, cy - hy, cz + rOuter * s0];
        const ob1 = [cx + rOuter * c1, cy - hy, cz + rOuter * s1];
        const ot0 = [cx + rOuter * c0, cy + hy, cz + rOuter * s0];
        const ot1 = [cx + rOuter * c1, cy + hy, cz + rOuter * s1];

        const ib0 = [cx + rInner * c0, cy - hy, cz + rInner * s0];
        const ib1 = [cx + rInner * c1, cy - hy, cz + rInner * s1];
        const it0 = [cx + rInner * c0, cy + hy, cz + rInner * s0];
        const it1 = [cx + rInner * c1, cy + hy, cz + rInner * s1];

        const no0 = [c0, 0, s0], no1 = [c1, 0, s1];
        const ni0 = [-c0, 0, -s0], ni1 = [-c1, 0, -s1];

        this.addQuad(ob0, ob1, ot1, ot0, matId, no0, no1, no1, no0, false); // outer
        this.addQuad(ib1, ib0, it0, it1, matId, ni1, ni0, ni0, ni1, false); // inner
        this.addQuad(ot0, ot1, it1, it0, matId, null, null, null, null, true); // top
        this.addQuad(ib0, ib1, ob1, ob0, matId, null, null, null, null, true); // bottom
      }
    }

    // Smooth Torus
    addTorus(center, R, r, segU, segV, matId, rotX = 0, rotY = 0, rotZ = 0) {
      const xf = makeTransform(center, rotX, rotY, rotZ, 1);
      const pts = [], norms = [];
      for (let i = 0; i < segU; i++) {
        const u = (i / segU) * Math.PI * 2;
        const cu = Math.cos(u), su = Math.sin(u);
        const rowP = [], rowN = [];
        for (let j = 0; j < segV; j++) {
          const v = (j / segV) * Math.PI * 2;
          const cv = Math.cos(v), sv = Math.sin(v);
          const rad = R + r * cv;
          rowP.push(xf.applyPt([rad * cu, r * sv, rad * su]));
          rowN.push(v3Norm(xf.applyDir([cv * cu, sv, cv * su])));
        }
        pts.push(rowP);
        norms.push(rowN);
      }
      for (let i = 0; i < segU; i++) {
        const i1 = (i + 1) % segU;
        for (let j = 0; j < segV; j++) {
          const j1 = (j + 1) % segV;
          this.addQuad(
            pts[i][j], pts[i][j1], pts[i1][j1], pts[i1][j],
            matId,
            norms[i][j], norms[i][j1], norms[i1][j1], norms[i1][j],
            false
          );
        }
      }
    }

    // Exact 60-degree Equilateral Triangular Prism along Y axis.
    // Base vertices in XZ plane:
    //   Apex A at (0, -R_circum) (pointing toward -Z / back, so apex angle = 60 deg exactly)
    //   Wait: orient apex toward +Z (or -Z) cleanly:
    //   Let apex point toward +Z (away from viewer or toward viewer):
    //   Actually, let's place the equilateral triangle in XZ with:
    //     V_apex = (0, 0, -R)  (back apex, pointing -Z)
    //     V_left = (-s/2, 0, R/2)
    //     V_right = (+s/2, 0, R/2)
    //   Let's check face normals!
    //     Left face connects V_left -> V_apex: edge = (+s/2, 0, -3R/2) where R = s / sqrt(3), so 3R/2 = s*sqrt(3)/2.
    //     Outward normal of Left face: (-sqrt(3)/2, 0, -1/2) -> angle 30 deg from -X!
    //     Outward normal of Right face: (+sqrt(3)/2, 0, -1/2) -> angle 30 deg from +X!
    //     Dot(nLeft, nRight) = -3/4 + 1/4 = -1/2 -> angle between normals = 120 deg -> apex angle = 60.000000 deg EXACTLY!
    //   Wait: if a collimated beam comes from LEFT-FRONT going toward +X / -Z (direction (cos(a), 0, -sin(a))):
    //     When beam travels in direction d_in = (cos(25deg), 0, -sin(25deg)) (i.e. 25 deg toward -Z from +X),
    //     dot(-d_in, nLeft) = cos(25)*cos(30) - sin(25)*sin(30) = cos(55 deg)!
    //     So incidence angle theta_1 = 55.000000 degrees!
    //     And for SF11 (n ~ 1.79), minimum deviation is at theta_1 ~ 63.5 deg; at theta_1 = 55 deg:
    //       theta1' = asin(sin(55)/1.7913) = 27.21 deg
    //       theta2' = 60 - 27.21 = 32.79 deg
    //       n * sin(32.79) = 1.7913 * 0.5416 = 0.970 -> theta2 = 75.97 deg!
    //       Deviation = 55 + 75.97 - 60 = 70.97 deg (for 550nm), 76.24 deg (for 450nm), 68.42 deg (for 650nm)!
    //     WAIT A SECOND! At theta_1 = 62 deg (right near minimum deviation, zero TIR risk for 380nm too!):
    //       Let's check 380nm SF11: n(380) ~ 1.856.
    //       theta1' = asin(sin(62)/1.856) = 28.41 deg; theta2' = 31.59 deg; n*sin(31.59) = 0.972 < 1.0 (NO TIR even at 380nm!)
    //       And the exiting ray bends DOWNWARD toward +Z/+X right toward the screen on the right!
    //   Let's return the exact geometric parameters alongside adding the prism so Scene 2 & Verify use the exact same geometry!
    addEquilateralPrism(center, sideLen, height, matId, rotY = 0) {
      const R = sideLen / Math.sqrt(3);
      const hy = height * 0.5;
      const xf = makeTransform(center, 0, rotY, 0, 1);

      // Local triangle vertices in XZ (CCW when viewed from +Y -> actually check cross products for outward normals!)
      // Top cap normal must be +Y, Bottom cap normal must be -Y.
      const pA = [0, 0, -R];               // Back apex
      const pL = [-sideLen * 0.5, 0, R * 0.5]; // Front-left
      const pR = [ sideLen * 0.5, 0, R * 0.5]; // Front-right

      const bA = xf.applyPt([pA[0], -hy, pA[2]]);
      const bL = xf.applyPt([pL[0], -hy, pL[2]]);
      const bR = xf.applyPt([pR[0], -hy, pR[2]]);
      const tA = xf.applyPt([pA[0],  hy, pA[2]]);
      const tL = xf.applyPt([pL[0],  hy, pL[2]]);
      const tR = xf.applyPt([pR[0],  hy, pR[2]]);

      // Check outward winding for each face:
      // Left face (pL -> pA): e1 = bA - bL = (+s/2, 0, -3R/2), e2 = tL - bL = (0, h, 0)
      // e1 x e2 = (3R/2*h, 0, +s/2*h) -> points INWARD (+X, +Z)! So flip to (bA, bL, tL, tA) for OUTWARD (-X, -Z)!
      this.addQuad(bA, bL, tL, tA, matId, null, null, null, null, true); // Left optical face (-sqrt3/2, 0, -1/2)
      this.addQuad(bR, bA, tA, tR, matId, null, null, null, null, true); // Right optical face (+sqrt3/2, 0, -1/2)
      this.addQuad(bL, bR, tR, tL, matId, null, null, null, null, true); // Front base face (0, 0, +1)

      // Top (+Y): (tA - tL) x (tR - tL) = (+s/2, 0, -3R/2) x (+s, 0, 0) = (0, -3R/2*s, 0) -> flip to (tL, tR, tA) for +Y!
      this.addTriangle(tL, tR, tA, matId, null, null, null, true);
      // Bottom (-Y): (bA, bR, bL)
      this.addTriangle(bA, bR, bL, matId, null, null, null, true);

      return {
        center,
        sideLen,
        height,
        nLeft: v3Norm(xf.applyDir([-Math.sqrt(3) * 0.5, 0, -0.5])),
        nRight: v3Norm(xf.applyDir([Math.sqrt(3) * 0.5, 0, -0.5])),
        leftFaceCenter: xf.applyPt([-sideLen * 0.25, 0, -R * 0.25]),
      };
    }

    // Exact 57-Facet Marcel Tolkowsky Round Brilliant Cut Diamond (watertight, strictly planar facets)
    // Crown angle = 34.5 deg, Pavilion angle = 40.75 deg, Table = 56%, Girdle = 2.5%
    addBrilliantDiamond(center, radius, matId, rotX = 0, rotY = 0, rotZ = 0) {
      const xf = makeTransform(center, rotX, rotY, rotZ, radius);

      const alphaC = (34.5 * Math.PI) / 180;
      const alphaP = (40.75 * Math.PI) / 180;
      const tanC = Math.tan(alphaC);
      const tanP = Math.tan(alphaP);
      const cosPi8 = Math.cos(Math.PI / 8);

      const R = 1.0;
      const rTable = 0.56;
      const rStar = 0.785;  // Star facet mid-crown corner
      const rPav = 0.24;    // Lower-girdle half-length tip

      const yGL = 0.0;
      const yGU = 0.028;
      const yTable = yGU + (R - rTable) * tanC;
      const yStar = yGU + (R - rStar * cosPi8) * tanC; // EXACTly on adjacent Bezel planes!
      const yCulet = yGL - R * tanP;
      const yPav = yCulet + rPav * cosPi8 * tanP;      // EXACTly on adjacent Pavilion Main planes!

      const T = [];  // 8 Table vertices (phi_k)
      const S = [];  // 8 Star vertices (phi_{k+1/2})
      const GU = []; // 16 Girdle upper vertices
      const GL = []; // 16 Girdle lower vertices
      const P = [];  // 8 Pavilion lower-girdle tips (phi_{k+1/2})

      for (let k = 0; k < 8; k++) {
        const a0 = (k * Math.PI) / 4;
        const a1 = ((k + 0.5) * Math.PI) / 4;

        T.push(xf.applyPt([rTable * Math.cos(a0), yTable, rTable * Math.sin(a0)]));
        S.push(xf.applyPt([rStar * Math.cos(a1), yStar, rStar * Math.sin(a1)]));
        P.push(xf.applyPt([rPav * Math.cos(a1), yPav, rPav * Math.sin(a1)]));

        GU.push(xf.applyPt([R * Math.cos(a0), yGU, R * Math.sin(a0)]));
        GU.push(xf.applyPt([R * Math.cos(a1), yGU, R * Math.sin(a1)]));
        GL.push(xf.applyPt([R * Math.cos(a0), yGL, R * Math.sin(a0)]));
        GL.push(xf.applyPt([R * Math.cos(a1), yGL, R * Math.sin(a1)]));
      }
      const C_table = xf.applyPt([0, yTable, 0]);
      const Culet = xf.applyPt([0, yCulet, 0]);

      // Helper: ensure outward-facing normal relative to diamond interior center
      const interior = xf.applyPt([0, 0.0, 0]);
      const addOutwardTri = (a, b, c) => {
        const n = v3Cross(v3Sub(b, a), v3Sub(c, a));
        const mid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
        if (v3Dot(n, v3Sub(mid, interior)) < 0) {
          this.addTriangle(a, c, b, matId, null, null, null, true);
        } else {
          this.addTriangle(a, b, c, matId, null, null, null, true);
        }
      };

      // 1. Table (1 octagonal facet = 8 triangles)
      for (let k = 0; k < 8; k++) {
        addOutwardTri(C_table, T[(k + 1) % 8], T[k]);
      }

      // 2. Crown: 8 Star facets + 8 Bezel (kite) facets + 16 Upper Girdle facets
      for (let k = 0; k < 8; k++) {
        const kn = (k + 1) % 8;
        const kp = (k + 7) % 8;
        const g0 = k * 2;
        const gHalf = k * 2 + 1;
        const gNext = (kn * 2) % 16;

        // Star facet k: triangle (T[k], T[kn], S[k])
        addOutwardTri(T[k], T[kn], S[k]);

        // Bezel kite k: coplanar quad (T[k], S[k], GU[g0], S[kp])
        addOutwardTri(T[k], S[k], GU[g0]);
        addOutwardTri(T[k], GU[g0], S[kp]);

        // 2 Upper Girdle triangles flanking S[k]
        addOutwardTri(S[k], GU[gHalf], GU[g0]);
        addOutwardTri(S[k], GU[gNext], GU[gHalf]);
      }

      // 3. Girdle: 16 vertical quads
      for (let i = 0; i < 16; i++) {
        const j = (i + 1) % 16;
        addOutwardTri(GL[i], GL[j], GU[j]);
        addOutwardTri(GL[i], GU[j], GU[i]);
      }

      // 4. Pavilion: 8 Pavilion Main (kite) facets + 16 Lower Girdle facets
      for (let k = 0; k < 8; k++) {
        const kn = (k + 1) % 8;
        const kp = (k + 7) % 8;
        const g0 = k * 2;
        const gHalf = k * 2 + 1;
        const gNext = (kn * 2) % 16;

        // Pavilion Main kite k: coplanar quad (Culet, P[kp], GL[g0], P[k])
        addOutwardTri(Culet, P[kp], GL[g0]);
        addOutwardTri(Culet, GL[g0], P[k]);

        // 2 Lower Girdle triangles flanking P[k]
        addOutwardTri(P[k], GL[g0], GL[gHalf]);
        addOutwardTri(P[k], GL[gHalf], GL[gNext]);
      }

      return { culetHeight: -yCulet * radius, totalHeight: (yTable - yCulet) * radius };
    }

    // Smooth River Pebble (deformed ellipsoid for Scene 3 water basin)
    addPebble(center, rx, ry, rz, segU, segV, matId, seed = 1) {
      const pts = [], norms = [];
      const evalP = (u, v) => {
        const cu = Math.cos(u), su = Math.sin(u);
        const cv = Math.cos(v), sv = Math.sin(v);
        const x0 = sv * cu, y0 = cv, z0 = sv * su;
        const wobble = 1.0
          + 0.08 * Math.sin(2.0 * u + seed * 1.7) * sv
          + 0.05 * Math.cos(3.0 * v - u + seed * 2.3);
        return [
          center[0] + rx * x0 * wobble,
          center[1] + ry * y0 * wobble,
          center[2] + rz * z0 * wobble,
        ];
      };
      for (let i = 0; i <= segV; i++) {
        const v = (i / segV) * Math.PI;
        const rowP = [], rowN = [];
        for (let j = 0; j < segU; j++) {
          const u = (j / segU) * Math.PI * 2;
          const p = evalP(u, v);
          const eps = 1e-3;
          const pu = v3Sub(evalP(u + eps, v), evalP(u - eps, v));
          const pv = v3Sub(evalP(u, Math.min(Math.PI - 1e-4, v + eps)), evalP(u, Math.max(1e-4, v - eps)));
          let n = v3Cross(pv, pu);
          if (Math.hypot(n[0], n[1], n[2]) < 1e-8) {
            n = [0, i === 0 ? 1 : -1, 0];
          } else {
            n = v3Norm(n);
            // Ensure outward from center
            if (v3Dot(n, v3Sub(p, center)) < 0) n = v3Scale(n, -1);
          }
          rowP.push(p);
          rowN.push(n);
        }
        pts.push(rowP);
        norms.push(rowN);
      }
      for (let i = 0; i < segV; i++) {
        for (let j = 0; j < segU; j++) {
          const j1 = (j + 1) % segU;
          if (i > 0) {
            this.addTriangle(
              pts[i][j], pts[i + 1][j], pts[i][j1],
              matId, norms[i][j], norms[i + 1][j], norms[i][j1], false
            );
          }
          if (i < segV - 1) {
            this.addTriangle(
              pts[i][j1], pts[i + 1][j], pts[i + 1][j1],
              matId, norms[i][j1], norms[i + 1][j], norms[i + 1][j1], false
            );
          }
        }
      }
    }

    // Scene 5 Hero Procedural Sculpture (> 131,000 triangles!):
    // High-resolution Fluted Trefoil Knot Sculpture (98,304 tris in Brushed Gold)
    // + Interlocking Sculpted Crystal Ribbon Knot (32,768 tris in SF11 Dispersive Glass)
    // Uses Bishop parallel-transport frame with exact holonomy closure + smooth parametric normals!
    addFlutedTrefoilSculpture(center, scale, matGold, matGlass) {
      const xf = makeTransform(center, 0.14, 0.35, 0.0, scale);

      const addKnotTube = (segU, segV, baseR, fluteAmp, fluteFreq, fluteTwist, phaseShift, matId, knotScale, zScale) => {
        const evalCenter = (u) => {
          const t = u + phaseShift;
          // Classic (2,3) Trefoil knot standing upright in XY with sculptural Z relief
          const x = (Math.sin(t) + 2.0 * Math.sin(2.0 * t)) * 0.38 * knotScale;
          const y = (Math.cos(t) - 2.0 * Math.cos(2.0 * t)) * 0.38 * knotScale;
          const z = (-Math.sin(3.0 * t)) * 0.44 * zScale;
          return [x, y, z];
        };

        const evalTangent = (u) => {
          const eps = 1e-4;
          return v3Norm(v3Sub(evalCenter(u + eps), evalCenter(u - eps)));
        };

        // Build closed Bishop (parallel-transport) frame along u in [0, 2pi]
        const C = new Array(segU + 1);
        const T = new Array(segU + 1);
        const N1 = new Array(segU + 1);
        const N2 = new Array(segU + 1);

        for (let i = 0; i <= segU; i++) {
          const u = (i / segU) * Math.PI * 2;
          C[i] = evalCenter(u);
          T[i] = evalTangent(u);
        }

        // Initial normal perpendicular to T[0]
        let up = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        N1[0] = v3Norm(v3Cross(T[0], up));
        N2[0] = v3Norm(v3Cross(T[0], N1[0]));

        for (let i = 1; i <= segU; i++) {
          // Parallel transport N1[i-1] to plane perpendicular to T[i]
          const axis = v3Cross(T[i - 1], T[i]);
          const sinA = Math.hypot(axis[0], axis[1], axis[2]);
          if (sinA < 1e-8) {
            N1[i] = N1[i - 1];
          } else {
            const k = v3Scale(axis, 1 / sinA);
            const cosA = Math.max(-1, Math.min(1, v3Dot(T[i - 1], T[i])));
            const v = N1[i - 1];
            const kxv = v3Cross(k, v);
            const kdv = v3Dot(k, v);
            N1[i] = v3Norm([
              v[0] * cosA + kxv[0] * sinA + k[0] * kdv * (1 - cosA),
              v[1] * cosA + kxv[1] * sinA + k[1] * kdv * (1 - cosA),
              v[2] * cosA + kxv[2] * sinA + k[2] * kdv * (1 - cosA),
            ]);
          }
          N2[i] = v3Norm(v3Cross(T[i], N1[i]));
        }

        // Close holonomy angle seamlessly at u = 2pi
        const holonomy = Math.atan2(v3Dot(N1[segU], N2[0]), v3Dot(N1[segU], N1[0]));
        for (let i = 0; i < segU; i++) {
          const twist = -holonomy * (i / segU);
          const ct = Math.cos(twist), st = Math.sin(twist);
          const n1 = N1[i], n2 = N2[i];
          N1[i] = v3Norm(v3Add(v3Scale(n1, ct), v3Scale(n2, st)));
          N2[i] = v3Norm(v3Cross(T[i], N1[i]));
        }

        // Compute grid of vertices
        const gridP = new Array(segU);
        for (let i = 0; i < segU; i++) {
          const u = (i / segU) * Math.PI * 2;
          const ci = C[i], n1 = N1[i], n2 = N2[i];
          const swell = 1.0 + 0.14 * Math.cos(3.0 * u);
          const row = new Array(segV);
          for (let j = 0; j < segV; j++) {
            const v = (j / segV) * Math.PI * 2;
            // Multi-harmonic sculptural fluting (sharp museum-grade ridges & valleys!)
            const rMod = 1.0
              + fluteAmp * Math.cos(fluteFreq * v + fluteTwist * u)
              + fluteAmp * 0.28 * Math.cos(2.0 * fluteFreq * v + 2.0 * fluteTwist * u)
              + fluteAmp * 0.12 * Math.sin(3.0 * fluteFreq * v - fluteTwist * u);
            const rad = baseR * swell * rMod;
            const cv = Math.cos(v), sv = Math.sin(v);
            const lx = ci[0] + rad * (cv * n1[0] + sv * n2[0]);
            const ly = ci[1] + rad * (cv * n1[1] + sv * n2[1]);
            const lz = ci[2] + rad * (cv * n1[2] + sv * n2[2]);
            row[j] = xf.applyPt([lx, ly, lz]);
          }
          gridP[i] = row;
        }

        // Compute smooth vertex normals via central differences on the periodic grid
        const gridN = new Array(segU);
        for (let i = 0; i < segU; i++) {
          const ip = (i + 1) % segU;
          const im = (i + segU - 1) % segU;
          const rowN = new Array(segV);
          for (let j = 0; j < segV; j++) {
            const jp = (j + 1) % segV;
            const jm = (j + segV - 1) % segV;
            const du = v3Sub(gridP[ip][j], gridP[im][j]);
            const dv = v3Sub(gridP[i][jp], gridP[i][jm]);
            let n = v3Cross(dv, du);
            // Verify outward relative to transformed knot centerline
            const cWorld = xf.applyPt(C[i]);
            if (v3Dot(n, v3Sub(gridP[i][j], cWorld)) < 0) {
              n = v3Scale(n, -1);
            }
            rowN[j] = v3Norm(n);
          }
          gridN[i] = rowN;
        }

        // Emit triangles with guaranteed outward winding matching gridN
        this._grow(this.triCount + segU * segV * 2);
        for (let i = 0; i < segU; i++) {
          const i1 = (i + 1) % segU;
          for (let j = 0; j < segV; j++) {
            const j1 = (j + 1) % segV;
            const p00 = gridP[i][j], p10 = gridP[i1][j];
            const p11 = gridP[i1][j1], p01 = gridP[i][j1];
            const n00 = gridN[i][j], n10 = gridN[i1][j];
            const n11 = gridN[i1][j1], n01 = gridN[i][j1];

            // Check winding once via geometric normal vs n00
            const gn = v3Cross(v3Sub(p01, p00), v3Sub(p10, p00));
            if (v3Dot(gn, n00) >= 0) {
              this.addTriangle(p00, p01, p11, matId, n00, n01, n11, false);
              this.addTriangle(p00, p11, p10, matId, n00, n11, n10, false);
            } else {
              this.addTriangle(p00, p11, p01, matId, n00, n11, n01, false);
              this.addTriangle(p00, p10, p11, matId, n00, n10, n11, false);
            }
          }
        }
      };

      // 1. Hero Sculpted Fluted Gold Trefoil: 384 * 128 * 2 = 98,304 triangles!
      addKnotTube(384, 128, 0.23, 0.16, 12, 6, 0.0, matGold, 1.0, 1.0);

      // 2. Interlocking Crystal Glass Companion Ribbon (phase-shifted pi/3, slimmer, 8 flutes):
      //    256 * 64 * 2 = 32,768 triangles!
      //    Total sculpture = 131,072 triangles!
      addKnotTube(256, 64, 0.095, 0.12, 8, -3, Math.PI / 3, matGlass, 1.06, 1.15);
    }

    finish() {
      return {
        triCount: this.triCount,
        v0: this.v0.subarray(0, this.triCount * 3),
        v1: this.v1.subarray(0, this.triCount * 3),
        v2: this.v2.subarray(0, this.triCount * 3),
        n0: this.n0.subarray(0, this.triCount * 3),
        n1: this.n1.subarray(0, this.triCount * 3),
        n2: this.n2.subarray(0, this.triCount * 3),
        matIds: this.matIds.subarray(0, this.triCount),
        flags: this.flags.subarray(0, this.triCount),
      };
    }
  }

  global.Geometry = {
    MeshBuilder,
    v3Sub,
    v3Add,
    v3Scale,
    v3Dot,
    v3Cross,
    v3Norm,
  };
})(window);
