'use strict';
const Sim = (() => {
  const V = THREE.Vector3,
    dt = 1 / 120,
    G = 24,
    B = 84,
    edge = 14 * B,
    radius = 0.54,
    foot = 1.03;
  const clamp = (a, l, h) => Math.min(h, Math.max(l, a)),
    mix = (a, b, t) => a + (b - a) * t;
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  const districts = ['중앙 금융가', '웨스트 재개발 지구', '이스트 항만'];
  const district = (x, z) => (x >= B * 5 || z < -B * 11 ? 2 : x < -B * 5 || z > B * 11 ? 1 : 0);
  const width = (b) => b.x1 - b.x0,
    depth = (b) => b.z1 - b.z0;
  function city(seed) {
    const roll = random(seed),
      cells = new Map(),
      blocks = [],
      solids = [];
    const id = (i, j) => i * 1000 + j;
    for (let i = -14; i < 14; i++)
      for (let j = -14; j < 14; j++) {
        let cx = (i + 0.5) * B,
          cz = (j + 0.5) * B,
          d = district(cx, cz),
          lane = i === -1 || i === 0;
        let base = { i, j, cx, cz, d, list: [], type: roll(), id: blocks.length };
        blocks.push(base);
        cells.set(id(i, j), base);
        function box(x, z, w, l, bottom, h, kind) {
          let b = {
            x0: x - w / 2,
            x1: x + w / 2,
            z0: z - l / 2,
            z1: z + l / 2,
            y0: bottom,
            h,
            x,
            z,
            d,
            kind,
            id: solids.length,
            color: roll(),
            cell: base,
          };
          solids.push(b);
          base.list.push(b);
          return b;
        }
        if (d === 2 && i > 8 && (j + 30) % 3 !== 0 && i % 4 !== 0) {
          base.water = true;
          continue;
        }
        if (!lane && roll() < (d === 0 ? 0.064 : 0.14)) {
          base.park = true;
          continue;
        }
        let w = 30 + roll() * 23,
          l = 31 + roll() * 22;
        let h =
          Math.floor(
            (d === 0 ? 48 + roll() ** 1.4 * 151 : d === 1 ? 23 + roll() ** 1.7 * 94 : 14 + roll() ** 2 * 62) / 4
          ) * 4;
        if (d === 2) {
          w += 4;
          l += 3;
        }
        let x = cx + (B - 24 - w) * (roll() - 0.5),
          z = cz + (B - 24 - l) * (roll() - 0.5);
        if (lane) {
          w = 48 + roll() * 8;
          l = 50 + roll() * 8;
          x = cx;
          z = cz;
          h = 96 + 4 * Math.floor(roll() * 22);
          // Vary the skyline along the launch avenue.
          if (i === 0 && j === 4) {
            h = 156;
            x = 42;
            w = 52;
            l = 56;
          }
          if (i === -1 && j === 4) h = 136;
          if (i === -1 && j === 3) h = 72;
          if (i === 0 && j === 3) h = 60;
          if (i === 0 && j === 2) h = 96;
          if (i === -1 && j === 2) h = 148;
          if (i === 0 && j === 1) h = 100;
        }
        if ((i === 1 && j === 2) || (i === -2 && j === 1)) h = 224;
        let main = box(x, z, w, l, 0, h, 0);
        if (d !== 2 && base.type < 0.45) {
          let ht = 4 + Math.floor(roll() * 3) * 4;
          if (base.type < 0.12) ht += 20;
          box(x, z, w * 0.62, l * 0.63, h, h + ht, 1);
        }
        if (d === 1 && w < 40 && l < 44) {
          let side = x > cx ? -1 : 1,
            rw = (B - w) / 2 - 9;
          let q = x + side * (w / 2 + rw / 2 + 2);
          if (Math.abs(q - cx) + rw / 2 < B / 2 - 10) box(q, z, rw, l * 0.91, 0, Math.floor(h * 0.15) * 4, 2);
        }
        base.main = main;
      }
    // Roof service rooms are solid. The renderer consumes these same boxes.
    for (let cell of blocks) {
      let fixtures = [];
      for (let b of cell.list) {
        const w = width(b),
          l = depth(b);
        if ((!b.kind && cell.list[1]?.kind === 1) || w < 17) continue;
        function equipment(x, z, dx, dz, h, kind) {
          let unit = {
            x,
            z,
            x0: x - dx / 2,
            x1: x + dx / 2,
            z0: z - dz / 2,
            z1: z + dz / 2,
            y0: b.h,
            h: b.h + h,
            kind,
            d: b.d,
            cell,
            id: solids.length,
          };
          fixtures.push(unit);
          solids.push(unit);
        }
        for (let n = 0; n < 2 + Math.floor(4 * b.color); n++) {
          equipment(b.x - w * 0.33 + (n % 3) * 4.4, b.z - l * 0.27 + Math.floor(n / 3) * 5, 3.8, 4.4, 1.5, 4);
        }
        equipment(b.x + w * 0.22, b.z + l * 0.21, w * 0.19, l * 0.17, 2.5, 5);
      }
      cell.list.push(...fixtures);
    }
    // Suspended crossing between two towers. Index both halves for broad phase.
    const west = cells.get(id(-1, 6)),
      east = cells.get(id(0, 6));
    const x0 = west.main.x1,
      x1 = east.main.x0;
    const bridge = {
      x0,
      x1,
      x: (x0 + x1) / 2,
      z0: 541,
      z1: 551,
      z: 546,
      y0: 88,
      h: 94,
      d: 0,
      kind: 3,
      id: solids.length,
      color: 0.457,
      cell: west,
    };
    solids.push(bridge);
    west.list.push(bridge);
    east.list.push(bridge);
    function near(x, z, X, Z, pad, callback) {
      for (
        let i = Math.max(-14, Math.floor((Math.min(x, X) - pad) / B));
        i <= Math.min(13, Math.floor((Math.max(x, X) + pad) / B));
        i++
      )
        for (
          let j = Math.max(-14, Math.floor((Math.min(z, Z) - pad) / B));
          j <= Math.min(13, Math.floor((Math.max(z, Z) + pad) / B));
          j++
        ) {
          const c = cells.get(id(i, j));
          for (let k = 0; k < c.list.length; k++) callback(c.list[k]);
        }
    }
    function ray(a, end, margin = 0) {
      let best = 1,
        ob = null;
      near(a.x, a.z, end.x, end.z, Math.max(0, margin), (b) => {
        let f = intersect(a, end, b, margin);
        if (f < best) {
          best = f;
          ob = b;
        }
      });
      return ob && { b: ob, t: best, p: a.clone().lerp(end, best) };
    }
    return { blocks, solids, bridge, near, ray, cell: (i, j) => cells.get(id(i, j)) };
  }
  // Segment/slab test. A small negative margin admits tangent lines along an edge.
  function intersect(p, q, b, m = 0) {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 3; i++) {
      const a = i === 0 ? p.x : i === 1 ? p.z : p.y;
      const v = (i === 0 ? q.x : i === 1 ? q.z : q.y) - a;
      const u = (i === 0 ? b.x0 : i === 1 ? b.z0 : b.y0) - m;
      const w = (i === 0 ? b.x1 : i === 1 ? b.z1 : b.h) + m;
      if (Math.abs(v) < 1e-9) {
        if (a < u || a > w) return 2;
        continue;
      }
      let t = (u - a) / v,
        s = (w - a) / v;
      lo = Math.max(lo, Math.min(t, s));
      hi = Math.min(hi, Math.max(t, s));
      if (lo > hi) return 2;
    }
    return lo;
  }
  function surface(p, b) {
    const gaps = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z, p.y - b.y0, b.h - p.y];
    return Math.abs(Math.min(...gaps)) < 0.0001;
  }
  const flat = (v) => new V(v.x, 0, v.z);
  const facing = (a) => new V(Math.sin(a), 0, -Math.cos(a));
  const bearing = (v) => Math.atan2(v.x, -v.z);
  const delta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  // Rank points on the visible sides, then raycast to the first solid along each sightline.
  function aim(world, s, look, steer = 0, pitch = 0) {
    let p = s.p,
      drive = flat(s.v).normalize(),
      f = look.clone().multiplyScalar(0.7).addScaledVector(drive, 0.3).normalize();
    let side = new V(-f.z, 0, f.x),
      best = null,
      min = Infinity;
    let span = clamp(19 + flat(s.v).length() * 0.45, 22, 46),
      rise = clamp(33 + pitch * 40 - s.v.y * 0.26, 16, 69);
    let goal = p
      .clone()
      .addScaledVector(f, span)
      .addScaledVector(side, steer * 16);
    world.near(p.x, p.z, p.x, p.z, 130, (b) => {
      if (b.h < p.y - 44 || b.kind > 3) return;
      for (let i = 0; i < 3; i++) {
        let q = new V(
          clamp(goal.x + f.x * (i - 1) * 15, b.x0, b.x1),
          clamp(p.y + rise, b.y0 + 0.1, b.h),
          clamp(goal.z + f.z * (i - 1) * 15, b.z0, b.z1)
        );
        if (p.x <= b.x0) q.x = b.x0;
        else if (p.x >= b.x1) q.x = b.x1;
        if (p.z <= b.z0 && p.x > b.x0 && p.x < b.x1) q.z = b.z0;
        if (p.z >= b.z1 && p.x > b.x0 && p.x < b.x1) q.z = b.z1;
        if (!surface(q, b)) continue;
        let hit = world.ray(p, q.clone().lerp(p, -0.001));
        // A grazing ray to the top edge may not have an interior interval.
        let target = hit && hit.t < 0.99899 ? hit : { p: q, b };
        let r = target.p.clone().sub(p),
          len = r.length(),
          forward = r.dot(f),
          lateral = r.dot(side);
        if (len < 7 || len > 126 || forward < -18 || r.y < -29) continue;
        let score =
          Math.abs(forward - span) * 1.15 + Math.abs(r.y - rise) * 0.86 + Math.abs(lateral - steer * 22) * 0.6;
        if (forward < 6) score += (6 - forward) * 2;
        if (r.y < 7) score += (7 - r.y) * 3;
        if (steer * lateral < -1) score += 18;
        if (score < min) {
          min = score;
          best = target;
        }
      }
    });
    return best;
  }
  function actor(p, v) {
    return {
      p,
      v,
      cord: null,
      normal: new V(),
      wall: 0,
      ground: false,
      coyote: 0,
      roll: 0,
      land: 0,
      cd: 0,
      dash: 0,
      dive: false,
      age: 0,
      lock: 0,
      mode: 'air',
      acc: new V(),
      events: [],
      wraps: 0,
      grabs: 0,
    };
  }
  function attach(s, hit, launch = true) {
    if (!hit || !surface(hit.p, hit.b)) return false;
    let dir = s.p.clone().sub(hit.p),
      length = dir.length();
    if (length < 2) return false;
    dir.normalize();
    let speed = s.v.length(),
      lift = launch && s.ground && dir.y < -0.16;
    s.v.addScaledVector(dir, -s.v.dot(dir));
    if (launch) {
      let tangent = dir.clone().negate();
      tangent.y = 0;
      tangent.normalize();
      let impulse = s.ground || speed < 6 ? 23 : 3;
      s.v.addScaledVector(tangent, impulse);
      if (s.ground || speed < 6) s.v.y += 16;
      s.v.addScaledVector(dir, -s.v.dot(dir));
      if (speed > 12 && s.v.length() > 2) s.v.setLength(Math.max(s.v.length(), speed * 0.93));
      if (lift) {
        // Start the spool before the first step. Keep only the horizontal
        // tangential part of the running velocity during the ground launch.
        let side = new V(-dir.z, 0, dir.x).normalize();
        s.v.copy(side.multiplyScalar(s.v.dot(side)));
      }
      s.events.push('grab');
      s.grabs++;
    }
    s.lastHit = { p: hit.p.clone(), b: hit.b };
    s.cord = { pins: [s.lastHit], length, extra: 0, lift: lift ? 0.57 : 0, rate: 0 };
    s.roll = 0;
    s.wall = 0;
    s.ground = false;
    return true;
  }
  function release(s, carry = false) {
    if (carry && s.cord?.rate) {
      let radial = s.cord.pins.at(-1).p.clone().sub(s.p).normalize();
      s.v.addScaledVector(radial, s.cord.rate);
    }
    if (s.cord) s.events.push('release');
    s.cord = null;
  }
  // Find the shortest accessible route around a box. Use the unfolded
  // wall distances to place the bend height on each vertical edge.
  function corners(a, b, o) {
    let vertical = [],
      roofs = [],
      paths = [],
      best = Infinity,
      res = null;
    for (let x of [o.x0, o.x1]) for (let z of [o.z0, o.z1]) vertical.push(new V(x, 0, z));
    for (let k of [0, 1])
      for (let sign of [0, 1]) {
        let ax = k ? 'x' : 'z',
          other = k ? 'z' : 'x',
          l = o[ax + '0'],
          h = o[ax + '1'],
          d = o[other + sign];
        let u = Math.hypot(a[other] - d, a.y - o.h),
          v = Math.hypot(b[other] - d, b.y - o.h);
        let p = new V(0, o.h, 0);
        p[ax] = clamp(mix(a[ax], b[ax], u / (u + v || 1)), l, h);
        p[other] = d;
        roofs.push(p);
      }
    for (let v of vertical) {
      for (let w of [null, ...vertical]) {
        if (w && (w === v || (w.x !== v.x && w.z !== v.z))) continue;
        let u = Math.hypot(a.x - v.x, a.z - v.z),
          m = w ? w.distanceTo(v) : 0;
        let z = w || v,
          t = Math.hypot(b.x - z.x, b.z - z.z);
        const height = (f) => clamp(mix(a.y, b.y, f / (u + m + t || 1)), o.y0, o.h);
        let path = [v.clone().setY(height(u))];
        if (w) path.push(w.clone().setY(height(u + m)));
        paths.push(path);
      }
    }
    for (let v of roofs) paths.push([v]);
    paths.push([roofs[0], roofs[1]], [roofs[1], roofs[0]], [roofs[2], roofs[3]], [roofs[3], roofs[2]]);
    for (let path of paths) {
      let cost = 0,
        p = a;
      for (let q of [...path, b]) {
        if (intersect(p, q, o, -0.001) <= 1) {
          cost = Infinity;
          break;
        }
        cost += p.distanceTo(q);
        p = q;
      }
      if (cost < best) {
        best = cost;
        res = path;
      }
    }
    return res;
  }
  function bends(world, s) {
    const c = s.cord,
      q = c.pins;
    while (q.length > 1 && !world.ray(s.p, q[q.length - 2].p, -0.0003)) {
      const pin = q.pop(),
        parent = q[q.length - 1];
      c.extra = Math.max(0, c.extra - pin.p.distanceTo(parent.p));
      // Take up slack after a wrap clears without snapping the rider outward.
      c.length = c.extra + parent.p.distanceTo(s.p);
    }
    let last = q[q.length - 1].p,
      hit = world.ray(last, s.p, -0.0012);
    if (!hit) return;
    let path = corners(last, s.p, hit.b);
    if (!path || q.length > 10) {
      release(s);
      return;
    }
    for (let p of path) {
      if (p.distanceTo(last) < 0.001) continue;
      c.extra += last.distanceTo(p);
      q.push({ p, b: hit.b });
      s.wraps++;
      last = p;
    }
    if (c.length - c.extra < 1.1) release(s);
  }
  // Symmetric kick / exact great-circle drift / kick. Position and velocity
  // stay on the sphere and in its tangent space without projection damping.
  function pendulum(s, a, reel, h) {
    let c = s.cord,
      pivot = c.pins[c.pins.length - 1].p,
      len = c.length - c.extra;
    let n = s.p.clone().sub(pivot).normalize(),
      v = s.v;
    const kick = () => {
      v.addScaledVector(a, h * 0.5);
      v.addScaledVector(n, -v.dot(n));
    };
    kick();
    let rate = c.lift > 0 ? 29 : reel ? 17 : 0;
    c.lift = Math.max(0, c.lift - h);
    let l2 = Math.min(len, Math.max(4.2, len - rate * h));
    c.rate = (len - l2) / h;
    c.length = l2 + c.extra;
    let speed = v.length(),
      phi = (h * speed) / l2;
    if (speed > 1e-8) {
      const cos = Math.cos(phi),
        sin = Math.sin(phi),
        prev = n.clone();
      n.multiplyScalar(cos)
        .addScaledVector(v, sin / speed)
        .normalize();
      v.multiplyScalar(cos)
        .addScaledVector(prev, -speed * sin)
        .multiplyScalar(len / l2);
    }
    s.p.copy(pivot).addScaledVector(n, l2);
    kick();
  }
  function collisions(world, s, prev, h) {
    let p = s.p,
      v = s.v,
      was = s.ground,
      impact = v.y,
      wallHit = false;
    s.ground = false;
    function floor(height) {
      p.y = height + foot;
      if (v.y <= 0) {
        s.ground = true;
        s.coyote = 0.1;
        v.y = 0;
        if (!was && impact < -4) {
          s.land = clamp(-impact / 26, 0.3, 1);
          s.events.push('land');
          if (impact < -12 && flat(v).length() > 4) {
            s.roll = 0.54;
            v.multiplyScalar(1.08);
          }
        }
      }
    }
    function contact(b) {
      let dx0 = p.x - b.x0 + radius,
        dx1 = b.x1 - p.x + radius,
        dz0 = p.z - b.z0 + radius,
        dz1 = b.z1 - p.z + radius;
      if (Math.min(dx0, dx1, dz0, dz1) <= 0 || p.y + radius < b.y0 || p.y - foot > b.h + 0.0001) return;
      if (b.y0 > 0 && prev.y + radius <= b.y0 + 0.00001) {
        p.y = b.y0 - radius - 0.00001;
        v.y = Math.min(0, v.y);
        return;
      }
      if (prev.y - foot >= b.h - 0.001 || p.y - foot > b.h - 0.002) {
        floor(b.h);
        return;
      }
      let d = Math.min(dx0, dx1, dz0, dz1),
        n = new V(d === dx0 ? -1 : d === dx1 ? 1 : 0, 0, d === dz0 ? -1 : d === dz1 ? 1 : 0);
      if (n.x) n.z = 0;
      p.addScaledVector(n, d + 0.00001);
      let hit = v.dot(n);
      if (hit < 0) v.addScaledVector(n, -hit);
      if (!s.lock && !s.ground && p.y > foot + 0.3 && !s.dive) {
        if (!s.wall || s.normal.dot(n) < 0.99) {
          s.normal.copy(n);
          s.wall = 1.55;
          s.events.push('wall');
          if (flat(v).length() < 8) {
            let run = new V(-n.z, 0, n.x);
            v.addScaledVector(run, v.dot(run) < 0 ? -12 : 12);
          }
          v.y = clamp(v.y + 5, -3, 11);
        }
        wallHit = true;
      }
    }
    if (p.y <= foot) floor(0);
    world.near(p.x, p.z, p.x, p.z, radius, contact);
    if (!wallHit || s.ground) s.wall = 0;
    if (s.ground && s.cord) release(s);
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) > edge - 2) {
      for (let k of ['x', 'z'])
        if (Math.abs(p[k]) > edge - 2) {
          release(s);
          p[k] = Math.sign(p[k]) * (edge - 2);
          v[k] *= -0.75;
        }
    }
  }
  function step(world, s, input, h = dt) {
    const p = s.p,
      v = s.v,
      prev = p.clone(),
      before = v.clone(),
      desired = input.move || new V(),
      look = input.look || facing(0);
    s.age += h;
    for (let k of ['cd', 'dash', 'land', 'roll', 'lock', 'coyote'])
      s[k] = Math.max(0, s[k] - h * (k === 'land' ? 3.2 : 1));
    if (input.grab && !s.cord) attach(s, input.hit || aim(world, s, look, input.steer, input.pitch));
    if (!input.hold && s.cord) release(s, true);
    if (input.jump && (s.wall || s.coyote || s.cord)) {
      if (s.wall) {
        v.addScaledVector(s.normal, 18);
        v.y = Math.max(v.y + 9, 15);
        s.lock = 0.32;
      } else if (s.coyote) v.y = 15;
      else v.y += 3;
      s.events.push('jump');
      s.wall = s.coyote = s.roll = 0;
      s.ground = false;
      release(s);
    }
    if (input.dash && !s.cd) {
      let dir = desired.lengthSq() > 0.1 ? desired.clone().normalize() : look;
      let carry = flat(v).length();
      v.x = v.x * 0.35 + dir.x * (20 + carry * 0.65);
      v.z = v.z * 0.35 + dir.z * (20 + carry * 0.65);
      v.y = Math.max(5, v.y * 0.55);
      s.dash = 0.24;
      s.cd = 1.25;
      s.wall = s.roll = 0;
      s.events.push('dash');
      s.ground = false;
    }
    s.dive = !!input.dive && !s.ground && !s.dash;
    if (s.dive) {
      release(s, true);
      s.wall = 0;
    }
    let a = new V(0, -G, 0);
    if (s.wall) {
      s.wall = Math.max(0, s.wall - h);
      a.y = 6 - 2 * v.y;
      a.addScaledVector(s.normal, -35);
      if (!s.wall || desired.dot(s.normal) > 0.45) {
        s.lock = 0.3;
        v.addScaledVector(s.normal, 6);
        s.wall = 0;
      }
    } else if (s.dive) {
      a.y = -74;
    }
    if (s.dash) a.y *= 0.25;
    if (s.ground && !s.cord) {
      if (!s.roll) {
        let target = desired.clone().multiplyScalar(14);
        a.add(target.sub(flat(v)).clampLength(0, 42));
      }
    } else if (desired.lengthSq()) {
      let horiz = flat(v),
        move = desired.clone(),
        proj = horiz.dot(move);
      let thrust = proj > 0 ? clamp(1 - proj / 46, 0, 1) : 1;
      a.addScaledVector(move, 19 * thrust);
      if (proj > 0) a.addScaledVector(horiz.addScaledVector(move, -proj), -0.78);
    }
    if (s.cord) {
      bends(world, s);
      if (s.cord) pendulum(s, a, input.reel, h);
    }
    if (!s.cord) {
      v.addScaledVector(a, h);
      v.clampLength(0, 82);
      p.addScaledVector(v, h);
    }
    v.clampLength(0, 82);
    collisions(world, s, prev, h);
    if (s.cord) {
      bends(world, s);
      if (s.cord) {
        let err = lengthError(s);
        if (err > 0.009) {
          // A hard impact takes priority over the cable constraint.
          release(s);
        }
      }
    }
    s.acc.lerp(
      v
        .clone()
        .sub(before)
        .multiplyScalar(1 / h)
        .clampLength(0, 130),
      1 - Math.exp(-h * 8)
    );
    s.mode = s.roll
      ? 'roll'
      : s.wall
        ? 'wall'
        : s.dash
          ? 'dash'
          : s.dive
            ? 'dive'
            : s.cord
              ? 'swing'
              : s.ground
                ? 'run'
                : 'air';
    return s;
  }
  function lengthError(s) {
    if (!s.cord) return 0;
    let q = s.cord.pins,
      d = s.p.distanceTo(q[q.length - 1].p);
    for (let i = 1; i < q.length; i++) d += q[i - 1].p.distanceTo(q[i].p);
    return Math.abs(d - s.cord.length);
  }
  function energy(s) {
    return G * s.p.y + 0.5 * (s.v.lengthSq() + (s.cord?.rate || 0) ** 2);
  }
  return {
    V,
    dt,
    G,
    B,
    edge,
    radius,
    foot,
    clamp,
    mix,
    random,
    district,
    districts,
    width,
    depth,
    city,
    intersect,
    surface,
    flat,
    facing,
    bearing,
    delta,
    aim,
    actor,
    attach,
    release,
    step,
    lengthError,
    energy,
  };
})();
