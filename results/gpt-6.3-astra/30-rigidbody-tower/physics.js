'use strict';
// Coordinates in metres. Quaternion layout is xyzw. Matrices here are column vectors.
const V = (x = 0, y = 0, z = 0) => [x, y, z],
  add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len2 = (a) => dot(a, a),
  len = (a) => Math.sqrt(dot(a, a)),
  unit = (a) => mul(a, 1 / (len(a) || 1)),
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  mix = (a, b, t) => mad(a, sub(b, a), t);
const X = V(1),
  Y = V(0, 1),
  Z = V(0, 0, 1),
  basis = [X, Y, Z],
  PI = Math.PI,
  skin = 0.0018;
function inc(a, b, s = 1) {
  a[0] += b[0] * s;
  a[1] += b[1] * s;
  a[2] += b[2] * s;
}
function d2(a, b) {
  let x = a[0] - b[0],
    y = a[1] - b[1],
    z = a[2] - b[2];
  return x * x + y * y + z * z;
}
// Keep elementary rotations reproducible across JS engines with different libm builds.
// Reduce to [-pi/4, pi/4] before evaluating the sine and cosine series.
function trig(t, offset) {
  const k = Math.round(t / (PI * 0.5)),
    x = t - k * (PI * 0.5),
    u = x * x,
    q = (k + offset) & 3;
  let a;
  if (q & 1) {
    a =
      1 +
      u *
        (-1 / 2 +
          u *
            (1 / 24 +
              u *
                (-1 / 720 +
                  u *
                    (1 / 40320 +
                      u *
                        (-1 / 3628800 + u * (1 / 479001600 + u * (-1 / 87178291200 + u / 20922789888000)))))));
  } else {
    a =
      x *
      (1 +
        u *
          (-1 / 6 +
            u *
              (1 / 120 +
                u *
                  (-1 / 5040 +
                    u *
                      (1 / 362880 +
                        u *
                          (-1 / 39916800 +
                            u * (1 / 6227020800 + u * (-1 / 1307674368000 + u / 355687428096000))))))));
  }
  return q < 2 ? a : -a;
}
const sin = (t) => trig(t, 0),
  cos = (t) => trig(t, 1);
function signedAngle(y, x) {
  const a = Math.abs(y),
    b = Math.abs(x);
  if (!(a + b)) return 0;
  let z = a > b ? b / a : a / b,
    offset = 0;
  if (z > 0.414213562373095) {
    z = (z - 1) / (z + 1);
    offset = PI / 4;
  }
  let r = 0;
  for (let k = 41; k > 0; k -= 2) r = 1 / k - z * z * r;
  r = offset + z * r;
  if (a > b) r = PI / 2 - r;
  if (x < 0) r = PI - r;
  return y < 0 ? -r : r;
}
function axisQ(a, t) {
  let s = sin(t * 0.5);
  return [a[0] * s, a[1] * s, a[2] * s, cos(t * 0.5)];
}
function qmul([x, y, z, w], [i, j, k, s]) {
  return [
    w * i + s * x + y * k - z * j,
    w * j + s * y + z * i - x * k,
    w * k + s * z + x * j - y * i,
    w * s - x * i - y * j - z * k,
  ];
}
function turn(q, w, t) {
  const l = len(w);
  if (l < 1e-12) return q;
  const a = t * l * 0.5,
    s = sin(a) / l,
    r = qmul([w[0] * s, w[1] * s, w[2] * s, cos(a)], q);
  const k = 1 / Math.sqrt(len2(r) + r[3] * r[3]);
  r[0] *= k;
  r[1] *= k;
  r[2] *= k;
  r[3] *= k;
  return r;
}
function axes([x, y, z, w]) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
  ];
}
function rot(A, v) {
  let [x, y, z] = v,
    [a, b, c] = A;
  return [a[0] * x + b[0] * y + c[0] * z, a[1] * x + b[1] * y + c[1] * z, a[2] * x + b[2] * y + c[2] * z];
}
function inv(A, v) {
  return [dot(A[0], v), dot(A[1], v), dot(A[2], v)];
}
function tensor(A, i, v) {
  let a = A[0],
    b = A[1],
    c = A[2],
    x = i[0] * dot(a, v),
    y = i[1] * dot(b, v),
    z = i[2] * dot(c, v);
  return [a[0] * x + b[0] * y + c[0] * z, a[1] * x + b[1] * y + c[1] * z, a[2] * x + b[2] * y + c[2] * z];
}
function local(b, p) {
  return inv(b.A, sub(p, b.p));
}
function world(b, p) {
  return add(b.p, rot(b.A, p));
}
function momentum(b) {
  return tensor(b.A, b.I, b.w);
}
function iMul(b, v) {
  return b.im ? tensor(b.A, b.ii, v) : V();
}
function velocity(b, r) {
  return add(b.v, cross(b.w, r));
}
function impulse(b, p, j) {
  if (!b.im) return;
  b.sleep = false;
  b.quiet = 0;
  inc(b.v, j, b.im);
  inc(b.w, iMul(b, cross(sub(p, b.p), j)));
}
// Angular momentum stays fixed in the world frame during free motion.
// Evaluate angular velocity in an estimated midpoint frame, subdividing large rotations.
function drift(b, h) {
  inc(b.p, b.v, h);
  if (len2(b.w) < 1e-20) return;
  if (b.kind === 'sphere') {
    b.q = turn(b.q, b.w, h);
    b.A = axes(b.q);
    return;
  }
  const L = momentum(b),
    n = Math.min(32, 1 + Math.floor((len(b.w) * h) / 0.18)),
    dt = h / n;
  for (let k = 0; k < n; k++) {
    let mid = b.w;
    for (let j = 0; j < (b.precise ? 5 : 1); j++) mid = tensor(axes(turn(b.q, mid, dt * 0.5)), b.ii, L);
    b.q = turn(b.q, mid, dt);
    b.A = axes(b.q);
    b.w = tensor(b.A, b.ii, L);
  }
}

const cubeFaces = [
  [0, 4, 6, 2],
  [1, 3, 7, 5],
  [0, 1, 5, 4],
  [2, 6, 7, 3],
  [0, 2, 3, 1],
  [4, 5, 7, 6],
];
function polyData(verts, faces) {
  const center = mul(verts.reduce(add, V()), 1 / verts.length),
    ns = [],
    edges = [],
    dirs = [],
    unique = [];
  for (let idx of faces) {
    const a = verts[idx[0]],
      n = unit(cross(sub(verts[idx[1]], a), sub(verts[idx[2]], a)));
    if (verts.length > 3 && dot(n, sub(a, center)) < 0) {
      idx.reverse();
      inc(n, n, -2);
    }
    ns.push(n);
    if (!unique.some((v) => Math.abs(dot(v, n)) > 0.99999999)) unique.push(n);
    for (let k = 0; k < idx.length; k++) {
      let i = idx[k],
        j = idx[(k + 1) % idx.length];
      if (i > j) [i, j] = [j, i];
      if (edges.some((e) => e[0] === i && e[1] === j)) continue;
      const d = unit(sub(verts[i], verts[j]));
      edges.push([i, j, d]);
      if (!dirs.some((v) => Math.abs(dot(v, d)) > 0.99999999)) dirs.push(d);
    }
  }
  return { verts, faces, ns, edges, dirs, unique };
}
function boxData(h) {
  const vs = Array.from({ length: 8 }, (_, i) => [
    i & 1 ? h[0] : -h[0],
    i & 2 ? h[1] : -h[1],
    i & 4 ? h[2] : -h[2],
  ]);
  return polyData(
    vs,
    cubeFaces.map((f) => f.slice()),
  );
}
function extent(b) {
  const { p, A, kind, h, r, l } = b;
  for (let i = 0; i < 3; i++) {
    let m, M;
    if (kind === 'hull' || kind === 'tri') {
      M = -Infinity;
      m = Infinity;
      for (let v of b.shape.verts) {
        let t = A[0][i] * v[0] + A[1][i] * v[1] + A[2][i] * v[2];
        m = Math.min(m, t);
        M = Math.max(M, t);
      }
    } else {
      M =
        kind === 'box'
          ? Math.abs(A[0][i]) * h[0] + Math.abs(A[1][i]) * h[1] + Math.abs(A[2][i]) * h[2]
          : r + Math.abs(A[1][i]) * l;
      m = -M;
    }
    b.lo[i] = p[i] + m - skin;
    b.hi[i] = p[i] + M + skin;
  }
  b.geo = null;
}
function body(id, kind, p, params, m, o) {
  let { h, r = 0, l = 0, shape } = params;
  if (kind === 'box') shape = boxData(h);
  if (!h && shape) h = basis.map((a) => Math.max(...shape.verts.map((v) => Math.abs(dot(a, v)))));
  let I;
  if (kind === 'sphere') I = V(1, 1, 1).map(() => 0.4 * m * r * r);
  else if (kind === 'capsule') {
    const mc = (m * l) / (l + (2 * r) / 3),
      ms = m - mc,
      side = (mc * (3 * r * r + 4 * l * l)) / 12 + ms * (0.4 * r * r + l * l + 0.75 * l * r);
    I = [side, (mc * r * r) / 2 + 0.4 * ms * r * r, side];
  } else I = [0, 1, 2].map((i) => (m / 3) * (h[(i + 1) % 3] ** 2 + h[(i + 2) % 3] ** 2));
  I = o.I || I;
  let q = o.q || [0, 0, 0, 1];
  let b = {
    id,
    kind,
    p: p.slice(),
    q,
    A: axes(q),
    v: o.v || V(),
    w: o.w || V(),
    m,
    im: m ? 1 / m : 0,
    I,
    ii: I.map((x) => (x ? 1 / x : 0)),
    h,
    r,
    l,
    shape,
    rad: shape ? Math.max(...shape.verts.map(len)) : r + l,
    lo: V(),
    hi: V(),
    geo: null,
    mu: o.mu ?? 0.63,
    e: o.e ?? 0.08,
    sleep: false,
    quiet: 0,
    active: true,
    ccd: o.ccd || false,
    hit: 0,
    group: o.group || 0,
    tag: o.tag || '',
    color: o.color,
    meta: o.meta || null,
  };
  extent(b);
  return b;
}
function closestSegment(a, b, p) {
  const d = sub(b, a);
  return mad(a, d, clamp(dot(sub(p, a), d) / (len2(d) || 1), 0, 1));
}
function segments(a, b, c, d) {
  const u = sub(b, a),
    v = sub(d, c),
    r = sub(a, c),
    A = len2(u),
    B = dot(u, v),
    C = len2(v),
    D = dot(u, r),
    E = dot(v, r),
    det = A * C - B * B;
  let s = det > 1e-14 ? clamp((B * E - C * D) / det, 0, 1) : 0,
    t = C ? clamp((B * s + E) / C, 0, 1) : 0;
  if (A) s = clamp((B * t - D) / A, 0, 1);
  return [mad(a, u, s), mad(c, v, t)];
}
const ends = (b) => [mad(b.p, b.A[1], -b.l), mad(b.p, b.A[1], b.l)];
function geometry(b) {
  if (b.geo) return b.geo;
  const s = b.shape;
  return (b.geo = {
    vs: s.verts.map((v) => world(b, v)),
    ns: s.ns.map((n) => rot(b.A, n)),
    dirs: b.kind === 'box' ? b.A : s.dirs.map((d) => rot(b.A, d)),
    axes: b.kind === 'box' ? b.A : s.unique.map((n) => rot(b.A, n)),
  });
}
function inFace(p, vs, face, n) {
  let a = vs[face[face.length - 1]];
  for (let i of face) {
    const b = vs[i];
    if (dot(cross(sub(b, a), sub(p, a)), n) < -1e-10) return false;
    a = b;
  }
  return true;
}
// Closest surface point and signed distance. Triangle faces have opposite winding.
function nearest(b, p) {
  if (b.kind === 'box') {
    const v = local(b, p),
      h = b.h;
    let j = 0,
      s = -Infinity;
    const u = V();
    for (let i = 0; i < 3; i++) {
      let d = Math.abs(v[i]) - h[i];
      if (d > s) {
        s = d;
        j = i;
      }
      u[i] = clamp(v[i], -h[i], h[i]);
    }
    if (s <= 0) return [s, mul(b.A[j], v[j] < 0 ? -1 : 1)];
    const diff = sub(v, u),
      L = len(diff);
    return [L, rot(b.A, mul(diff, 1 / L))];
  }
  const { vs, ns } = geometry(b),
    { faces, edges } = b.shape;
  let face = 0,
    s = -Infinity;
  for (let i = 0; i < ns.length; i++) {
    let d = dot(ns[i], sub(p, vs[faces[i][0]]));
    if (d > s) {
      s = d;
      face = i;
    }
  }
  const n = ns[face];
  if (s <= 0 || inFace(p, vs, faces[face], n)) return [s, n];
  let best = Infinity,
    u;
  for (let [i, j] of edges) {
    let pt = closestSegment(vs[i], vs[j], p),
      d = d2(pt, p);
    if (d < best) {
      best = d;
      u = pt;
    }
  }
  // An oblique nearby face may be closer than any edge.
  for (let i = 0; i < ns.length; i++)
    if (i !== face) {
      let d = dot(ns[i], sub(p, vs[faces[i][0]]));
      if (d >= 0 && d * d < best && inFace(p, vs, faces[i], ns[i])) {
        best = d * d;
        u = mad(p, ns[i], -d);
      }
    }
  return [Math.sqrt(best), unit(sub(p, u))];
}
function radial(a, b) {
  let p = a.p,
    q = b.p;
  if (a.l && b.l) [p, q] = segments(...ends(a), ...ends(b));
  else if (a.l) p = closestSegment(...ends(a), q);
  else if (b.l) q = closestSegment(...ends(b), p);
  const D = d2(p, q),
    R = a.r + b.r;
  if (D > (R + skin) ** 2) return;
  const d = Math.sqrt(D),
    n = d ? mul(sub(q, p), 1 / d) : Y;
  return [n, [[mad(p, n, a.r + (d - R) * 0.5), R - d]]];
}
function roundPoly(a, b, flip) {
  let candidates = a.l ? ends(a) : [a.p];
  // A segment's minimum distance occurs at an end, a crossing or an edge pair.
  if (a.l) {
    const [p, q] = candidates,
      { vs, ns } = geometry(b),
      { faces, edges } = b.shape;
    let closest,
      ds = Infinity;
    for (let [i, j] of edges) {
      const [u, v] = segments(p, q, vs[i], vs[j]),
        d = d2(u, v);
      if (d < ds) {
        closest = u;
        ds = d;
      }
    }
    if (ds < (a.r + skin) ** 2) candidates.push(closest);
    for (let i = 0; i < faces.length; i++) {
      let n = ns[i],
        v = vs[faces[i][0]],
        s = dot(n, sub(p, v)),
        t = dot(n, sub(q, v));
      if (s * t < 0) {
        let pt = mix(p, q, s / (s - t));
        if (inFace(pt, vs, faces[i], n)) candidates.push(pt);
      }
    }
  }
  let points = [],
    best = -Infinity,
    N;
  for (let pt of candidates) {
    let [d, n] = nearest(b, pt),
      depth = a.r - d;
    if (depth < -skin) continue;
    let point = mad(pt, n, -(a.r + d) * 0.5);
    if (depth > best) {
      best = depth;
      N = n;
    }
    points.push([point, depth, n]);
  }
  if (N) {
    points = points.filter(
      (c, i) => dot(c[2], N) > 0.97 && !points.slice(0, i).some((o) => d2(o[0], c[0]) < 1e-6),
    );
    return [flip ? N : mul(N, -1), points];
  }
}
function supportEdge(b, d, n) {
  let max = -Infinity,
    out,
    vs = geometry(b).vs;
  for (let [i, j, v] of b.shape.edges)
    if (Math.abs(dot(rot(b.A, v), d)) > 0.99999) {
      const s = dot(vs[i], n);
      if (s > max) {
        max = s;
        out = [vs[i], vs[j]];
      }
    }
  return out;
}
function clip(points, n, p) {
  let out = [],
    a = points[points.length - 1],
    u = dot(n, sub(a, p));
  for (let b of points) {
    let v = dot(n, sub(b, p));
    if (u >= 0 !== v >= 0) out.push(mix(a, b, u / (u - v)));
    if (v >= 0) out.push(b);
    a = b;
    u = v;
  }
  return out;
}
function faceIndex(ns, n) {
  let j = 0;
  for (let i = 1; i < ns.length; i++) if (dot(ns[i], n) > dot(ns[j], n)) j = i;
  return j;
}
function polyPair(a, b) {
  const boxes = a.kind === 'box' && b.kind === 'box',
    D = sub(b.p, a.p);
  const aa = boxes ? a.A : geometry(a).axes,
    bb = boxes ? b.A : geometry(b).axes;
  let depth = Infinity,
    N,
    owner,
    da,
    db;
  function test(n, side, dA, dB) {
    let d, sign;
    if (boxes) {
      let x = dot(D, n);
      sign = x < 0 ? -1 : 1;
      d = -Math.abs(x);
      for (let i = 0; i < 3; i++) d += a.h[i] * Math.abs(dot(a.A[i], n)) + b.h[i] * Math.abs(dot(b.A[i], n));
    } else {
      let la = Infinity,
        ha = -Infinity,
        lb = Infinity,
        hb = -Infinity;
      for (let v of a.geo.vs) {
        let t = dot(v, n);
        la = Math.min(la, t);
        ha = Math.max(ha, t);
      }
      for (let v of b.geo.vs) {
        let t = dot(v, n);
        lb = Math.min(lb, t);
        hb = Math.max(hb, t);
      }
      d = Math.min(ha - lb, hb - la);
      sign = ha - lb < hb - la ? 1 : -1;
    }
    if (d < -skin) return false;
    if (d + (side === 2 ? 0.0003 : 0) < depth) {
      depth = d;
      N = sign === 1 ? n : mul(n, -1);
      owner = side;
      da = dA;
      db = dB;
    }
    return true;
  }
  for (let n of aa) if (!test(n, 0)) return;
  for (let n of bb) if (!test(n, 1)) return;
  for (let u of boxes ? aa : a.geo.dirs)
    for (let v of boxes ? bb : b.geo.dirs) {
      let c = cross(u, v),
        l = len2(c);
      if (l > 1e-12 && !test(mul(c, 1 / Math.sqrt(l)), 2, u, v)) return;
    }
  if (owner === 2) {
    const [p, q] = segments(...supportEdge(a, da, N), ...supportEdge(b, db, mul(N, -1)));
    return [N, [[mix(p, q, 0.5), depth]]];
  }
  let ref = owner ? b : a,
    other = owner ? a : b,
    n = owner ? mul(N, -1) : N,
    r = geometry(ref),
    s = geometry(other);
  // A one-sided hull need not have a face opposing each face normal.
  let f = faceIndex(r.ns, n),
    g = faceIndex(s.ns, mul(n, -1));
  if (dot(r.ns[f], n) < -dot(s.ns[g], n)) {
    [r, s] = [s, r];
    [ref, other] = [other, ref];
    [f, g] = [g, f];
    n = mul(n, -1);
  }
  let face = ref.shape.faces[f],
    ps = other.shape.faces[g].map((i) => s.vs[i]);
  let prev = r.vs[face[face.length - 1]];
  for (let i of face) {
    let v = r.vs[i];
    ps = clip(ps, cross(n, sub(v, prev)), prev);
    prev = v;
    if (!ps.length) break;
  }
  const points = [];
  for (let p of ps) {
    let d = dot(n, sub(prev, p));
    if (d >= -skin - 1e-8 && !points.some((c) => d2(c[0], p) < 1e-10)) points.push([mad(p, n, 0.5 * d), d]);
  }
  if (!points.length) {
    let p = s.vs.reduce((u, v) => (dot(u, n) < dot(v, n) ? u : v));
    points.push([mad(p, n, depth * 0.5), depth]);
  }
  if (points.length > 4) {
    // Retain deepest and well separated anchors.
    points.sort((a, b) => b[1] - a[1]);
    let take = [points.shift()];
    while (take.length < 4) {
      let k = 0,
        m = -1;
      for (let i = 0; i < points.length; i++) {
        let dist = Math.min(...take.map((p) => d2(p[0], points[i][0])));
        if (dist > m) {
          k = i;
          m = dist;
        }
      }
      take.push(points.splice(k, 1)[0]);
    }
    return [N, take];
  }
  return [N, points];
}
function collide(a, b) {
  if (a.r && b.r) return radial(a, b);
  if (a.r) return roundPoly(a, b, false);
  if (b.r) return roundPoly(b, a, true);
  return polyPair(a, b);
}

// Each row stores its Jacobian and M^-1 J^T. Positive impulse separates the bodies.
function row(a, b, n, ra, rb, angular = false) {
  const ja = angular ? n : cross(ra, n),
    jb = angular ? n : cross(rb, n),
    ia = iMul(a, ja),
    ib = iMul(b, jb),
    ma = angular ? 0 : a.im,
    mb = angular ? 0 : b.im;
  return {
    a,
    b,
    n,
    ja,
    jb,
    ia,
    ib,
    ma,
    mb,
    k: 1 / (ma + mb + dot(ja, ia) + dot(jb, ib) || 1),
    sum: 0,
    goal: 0,
    angular,
    lo: -Infinity,
    hi: Infinity,
  };
}
function speed(c) {
  let { a, b, n } = c;
  return dot(c.jb, b.w) - dot(c.ja, a.w) + (c.angular ? 0 : dot(n, b.v) - dot(n, a.v));
}
function applyRow(c, s) {
  if (!s) return;
  if (c.a.im) {
    inc(c.a.v, c.n, -s * c.ma);
    inc(c.a.w, c.ia, -s);
  }
  if (c.b.im) {
    inc(c.b.v, c.n, s * c.mb);
    inc(c.b.w, c.ib, s);
  }
}
function solve(c) {
  const next = clamp(c.sum + (c.goal - speed(c)) * c.k, c.lo, c.hi);
  applyRow(c, next - c.sum);
  c.sum = next;
}
function friction(m) {
  let { u, v } = m;
  let x = u.sum - speed(u) * u.k,
    y = v.sum - speed(v) * v.k,
    max = m.f.sum * m.mu,
    d = x * x + y * y;
  if (d > max * max) {
    let s = max / Math.sqrt(d);
    x *= s;
    y *= s;
  }
  applyRow(u, x - u.sum);
  applyRow(v, y - v.sum);
  u.sum = x;
  v.sum = y;
}
function orthogonal(n) {
  return unit(cross(n, Math.abs(n[0]) < 0.75 ? X : Y));
}
function contacts(w, a, b, key, patch, h) {
  const [n, points] = patch,
    t = orthogonal(n),
    s = cross(n, t),
    mu = Math.sqrt(a.mu * b.mu);
  const old = w.cache.get(key),
    next = [];
  const e = Math.max(a.e, b.e);
  for (let [p, d] of points) {
    const ra = sub(p, a.p),
      rb = sub(p, b.p),
      f = row(a, b, n, ra, rb),
      u = row(a, b, t, ra, rb),
      v = row(a, b, s, ra, rb);
    const vn = speed(f);
    f.lo = 0;
    f.goal = d < 0 ? d / h : Math.min(2, (Math.max(0, d - w.slop) * 0.16) / h);
    if (vn < -0.72) f.goal = Math.max(f.goal, -e * vn);
    const la = inv(a.A, ra),
      lb = inv(b.A, rb);
    let match,
      dist = 0.035 ** 2;
    if (old)
      for (let c of old) {
        let d = d2(c.la, la) + d2(c.lb, lb);
        if (!c.used && d < dist && dot(c.f.n, n) > 0.95) {
          match = c;
          dist = d;
        }
      }
    if (match) {
      match.used = true;
      f.sum = match.f.sum * 0.96;
      const prev = add(mul(match.u.n, match.u.sum), mul(match.v.n, match.v.sum));
      u.sum = 0.96 * dot(prev, t);
      v.sum = 0.96 * dot(prev, s);
    } else if (vn < -1 && w.impact) w.impact(-vn / (a.im + b.im), p, a, b);
    let c = { f, u, v, mu, p, la, lb, used: false };
    next.push(c);
    w.contacts.push(c);
  }
  w.next.set(key, next);
}
function jointRows(j, dt, rows) {
  let { a, b } = j,
    ra = rot(a.A, j.pa),
    rb = rot(b.A, j.pb),
    diff = sub(add(b.p, rb), add(a.p, ra)),
    k = 0.28 / dt;
  const start = rows.length;
  if (j.type === 'distance') {
    let c = row(a, b, unit(diff), ra, rb);
    c.goal = (j.length - len(diff)) * k;
    rows.push(c);
  } else {
    for (let n of basis) {
      let c = row(a, b, n, ra, rb);
      c.goal = -dot(diff, n) * k;
      rows.push(c);
    }
    if (j.type === 'hinge') {
      const n = rot(a.A, j.ax),
        m = rot(b.A, j.bx),
        u = rot(a.A, j.u),
        v = rot(b.A, j.v),
        err = cross(n, m);
      for (let axis of [u, cross(n, u)]) {
        let c = row(a, b, axis, ra, rb, true);
        c.goal = -k * dot(err, axis);
        rows.push(c);
      }
      let angle = signedAngle(dot(n, cross(u, v)), dot(u, v));
      j.angle = angle;
      // Bound next step's angle before it crosses a stop. At an existing
      // violation correct only part of the error, avoiding a large rebound.
      if (j.torque) {
        const motor = row(a, b, n, ra, rb, true);
        motor.hi = dt * j.torque;
        motor.lo = -motor.hi;
        motor.goal = j.motor;
        rows.push(motor);
      }
      const low = row(a, b, n, ra, rb, true),
        high = row(a, b, n, ra, rb, true);
      low.lo = 0;
      low.goal = (j.min - angle) * (angle < j.min ? k : 1 / dt);
      high.hi = 0;
      high.goal = (j.max - angle) * (angle > j.max ? k : 1 / dt);
      rows.push(low, high);
    }
  }
  for (let i = start; i < rows.length; i++) {
    let r = rows[i];
    r.sum = clamp((j.saved[i - start]?.sum || 0) * 0.88, r.lo, r.hi);
  }
  j.saved = rows.slice(start);
}
// Conservative advancement against the true surface (including corners).
// The centre can travel at most the signed gap before the next distance query.
function sweep(w, b, h) {
  let rest = h;
  for (let hit = 0; hit < 5 && rest > 1e-9; hit++) {
    let time = rest,
      normal,
      wall;
    for (let a of w.fixed) {
      if (!a.active || !a.shape) continue;
      let outside = false;
      for (let i = 0; i < 3; i++) {
        let x = b.p[i],
          y = x + b.v[i] * time;
        if (Math.max(x, y) + b.r < a.lo[i] || Math.min(x, y) - b.r > a.hi[i]) {
          outside = true;
          break;
        }
      }
      if (outside) continue;
      let t = 0;
      for (let it = 0; it < 24 && t <= time; it++) {
        let [d, n] = nearest(a, mad(b.p, b.v, t)),
          closing = -dot(b.v, n);
        if (closing <= 1e-9) break;
        if (d <= b.r + 1e-7) {
          time = t;
          normal = n;
          wall = a;
          break;
        }
        t += (d - b.r) / closing;
      }
    }
    inc(b.p, b.v, time);
    rest -= time;
    if (!normal) break;
    let vn = dot(b.v, normal);
    inc(b.v, normal, -vn * (1 + Math.max(wall.e, b.e)));
    inc(b.p, normal, 1e-6);
    b.hit++;
    if (wall.tag === 'wall') b.wallHit = true;
    if (w.impact) w.impact(-vn * b.m, b.p, wall, b);
  }
  b.q = turn(b.q, b.w, h);
  b.A = axes(b.q);
}
function overlap(a, b) {
  return (
    a.hi[1] >= b.lo[1] &&
    b.hi[1] >= a.lo[1] &&
    a.hi[0] >= b.lo[0] &&
    b.hi[0] >= a.lo[0] &&
    a.hi[2] >= b.lo[2] &&
    b.hi[2] >= a.lo[2]
  );
}
const pairId = (a, b) => (a.id < b.id ? a.id * 1048576 + b.id : b.id * 1048576 + a.id);
class World {
  constructor(dt = 1 / 120, it = 16) {
    this.dt = dt;
    this.it = it;
    this.gravity = V(0, -9.81);
    this.bodies = [];
    this.moving = [];
    this.fixed = [];
    this.joints = [];
    this.skip = new Set();
    this.cache = new Map();
    this.time = 0;
    this.tick = 0;
    this.contacts = [];
    this.slop = 0.00045;
    this.restV = 0.045;
    this.restW = 0.08;
    this.restTime = 0.48;
    this.sleep = true;
    this.impact = null;
    this.drag = null;
    this.cell = 0;
    this.damping = 0;
    this.roll = 0;
  }
  make(kind, p, data, m, o) {
    let b = body(this.bodies.length, kind, p, data, m, o);
    this.bodies.push(b);
    (m ? this.moving : this.fixed).push(b);
    return b;
  }
  sphere(p, r, m = 1, o = {}) {
    return this.make('sphere', p, { r }, m, o);
  }
  capsule(p, r, l, m = 1, o = {}) {
    return this.make('capsule', p, { r, l }, m, o);
  }
  box(p, size, m = 1, o = {}) {
    return this.make('box', p, { h: mul(size, 0.5) }, m, o);
  }
  hull(p, verts, faces, m = 1, o = {}) {
    return this.make(
      'hull',
      p,
      {
        shape: polyData(
          verts,
          faces.map((f) => f.slice()),
        ),
      },
      m,
      o,
    );
  }
  terrain(verts, faces, o = {}) {
    return faces.map((f) =>
      this.make(
        'tri',
        V(),
        {
          shape: polyData(
            f.map((i) => verts[i]),
            [
              [0, 1, 2],
              [2, 1, 0],
            ],
          ),
        },
        0,
        o,
      ),
    );
  }
  joint(type, a, b, p, opt = {}) {
    let axis = unit(opt.axis || Z),
      u = orthogonal(axis),
      q = opt.end || p;
    let j = {
      a,
      b,
      type,
      pa: local(a, p),
      pb: local(b, q),
      length: opt.length ?? len(sub(p, q)),
      ax: inv(a.A, axis),
      bx: inv(b.A, axis),
      u: inv(a.A, u),
      v: inv(b.A, u),
      min: opt.min ?? -PI,
      max: opt.max ?? PI,
      motor: opt.motor || 0,
      torque: opt.torque || 0,
      saved: [],
      angle: 0,
    };
    this.joints.push(j);
    this.skip.add(pairId(a, b));
    a.jointed = b.jointed = true;
    return j;
  }
  wakeAll() {
    for (let b of this.moving) {
      b.sleep = false;
      b.quiet = 0;
    }
  }
  pair(a, b) {
    if (!overlap(a, b) || (a.sleep && (!b.im || b.sleep))) return;
    if (a.group && a.group === b.group) return;
    const key = pairId(a, b);
    if (this.skip.has(key) || d2(a.p, b.p) > (a.rad + b.rad + skin) ** 2) return;
    if (a.id > b.id) [a, b] = [b, a];
    const patch = collide(a, b);
    if (!patch) return;
    if (a.sleep || b.sleep) {
      const other = a.sleep ? b : a;
      if (len2(other.v) > 0.18 || len2(other.w) > 0.7) {
        let sleeper = a.sleep ? a : b;
        sleeper.sleep = false;
        sleeper.quiet = 0;
        if (this.wakeIsland) this.wakeAll();
      } else {
        // A resting island may support a slowly settling neighbour.
        const sleeper = a.sleep ? a : b;
        if (!sleeper.proxy) sleeper.proxy = { ...sleeper, im: 0, ii: V(), v: V(), w: V() };
        sleeper.proxy.p = sleeper.p;
        sleeper.proxy.A = sleeper.A;
        if (a.sleep) a = a.proxy;
        else b = b.proxy;
      }
    }
    contacts(this, a, b, key, patch, this.dt);
  }
  broad() {
    const items = this.moving;
    let awake = 0;
    for (let b of items)
      if (b.active && !b.sleep) {
        awake++;
        extent(b);
        for (let s of this.fixed) if (s.active) this.pair(b, s);
      }
    if (!awake) return;
    if (!this.cell) {
      const sorted = items.filter((b) => b.active).sort((a, b) => a.lo[0] - b.lo[0] || a.id - b.id);
      for (let i = 0; i < sorted.length; i++)
        for (let j = i + 1; j < sorted.length && sorted[j].lo[0] <= sorted[i].hi[0]; j++)
          this.pair(sorted[i], sorted[j]);
    } else {
      // Insert each AABB in all covered cells. Its first common cell owns the pair.
      let grid = new Map(),
        k = 1 / this.cell;
      for (let a of items)
        if (a.active) {
          let x0 = (a.x0 = Math.floor(a.lo[0] * k)),
            y0 = (a.y0 = Math.floor(a.lo[1] * k)),
            z0 = (a.z0 = Math.floor(a.lo[2] * k));
          let x1 = Math.floor(a.hi[0] * k),
            y1 = Math.floor(a.hi[1] * k),
            z1 = Math.floor(a.hi[2] * k);
          for (let x = x0; x <= x1; x++)
            for (let y = y0; y <= y1; y++)
              for (let z = z0; z <= z1; z++) {
                let key = (x * 2048 + y) * 2048 + z,
                  list = grid.get(key);
                if (!list) {
                  grid.set(key, [a]);
                  continue;
                }
                for (let b of list)
                  if (
                    !(a.sleep && b.sleep) &&
                    x === Math.max(x0, b.x0) &&
                    y === Math.max(y0, b.y0) &&
                    z === Math.max(z0, b.z0)
                  )
                    this.pair(a, b);
                list.push(a);
              }
        }
    }
  }
  step() {
    const dt = this.dt;
    if (this.before) this.before(this);
    if (this.drag) {
      const { b, at, to } = this.drag,
        r = rot(b.A, at),
        v = velocity(b, r);
      let force = sub(mul(sub(to, add(b.p, r)), 135), mul(v, 15));
      impulse(b, add(b.p, r), mul(force, b.m * dt * Math.min(1, 180 / (len(force) || 1))));
    }
    this.contacts = [];
    this.next = new Map();
    for (let b of this.moving) if (b.active && !b.sleep) inc(b.v, this.gravity, dt);
    this.broad();
    const rows = [],
      cs = this.contacts;
    for (let j of this.joints) jointRows(j, dt, rows);
    for (let c of rows) applyRow(c, c.sum);
    for (let c of cs) {
      applyRow(c.f, c.f.sum);
      applyRow(c.u, c.u.sum);
      applyRow(c.v, c.v.sum);
    }
    for (let i = 0; i < this.it; i++) {
      for (let c of rows) solve(c);
      for (let c of cs) {
        solve(c.f);
        friction(c);
      }
    }
    this.cache = this.next;
    if (this.roll)
      for (let c of cs) {
        let { a, b, sum } = c.f;
        for (let s of [a, b])
          if (s.im && s.r) {
            let f = Math.min(1, (this.roll * sum * s.im) / (s.r * len(s.w) + 1e-12));
            inc(s.w, s.w, -f);
          }
      }
    for (let b of this.moving)
      if (b.active && !b.sleep) {
        if (this.damping) {
          inc(b.v, b.v, -dt * this.damping);
          inc(b.w, b.w, -dt * this.damping);
        }
        if (b.ccd && b.kind === 'sphere') sweep(this, b, dt);
        else drift(b, dt);
        if (this.sleep && !b.jointed && len2(b.v) < this.restV ** 2 && len2(b.w) < this.restW ** 2) {
          if ((b.quiet += dt) > this.restTime) {
            b.sleep = true;
            b.v = V();
            b.w = V();
            extent(b);
          }
        } else b.quiet = 0;
      }
    this.tick++;
    this.time = this.tick * dt;
    if (this.after) this.after(this);
  }
}
