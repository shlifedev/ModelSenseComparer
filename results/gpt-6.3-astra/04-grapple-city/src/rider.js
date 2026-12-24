'use strict';
const Rider = (() => {
  const { V, clamp, mix, facing, bearing, flat, delta } = Sim,
    PI = Math.PI;
  let up = new V(0, 1, 0);
  const geo = {
    orb: new THREE.SphereGeometry(1, 24, 16),
    box: new THREE.BoxGeometry(1, 1, 1),
    tube: new THREE.CylinderGeometry(1, 1, 1, 14),
    taper: new THREE.CylinderGeometry(0.8, 1, 1, 16),
  };
  function form(rings) {
    let points = rings.map(([y, r]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(points, 24);
  }
  function create(scene, ghost = false) {
    const root = new THREE.Group(),
      body = new THREE.Group();
    root.add(body);
    scene.add(root);
    let colors = {
      ink: 0x102033,
      black: 0x071223,
      navy: 0x1f3454,
      blue: 0x45618a,
      acid: 0xd2fc16,
      gold: 0xff9a0b,
      ivory: 0xfff9e8,
      white: 0xffffff,
      cyan: 0x41f6ff,
      orange: 0xff5422,
    };
    const m = {};
    for (let [name, color] of Object.entries(colors)) {
      let lit = name === 'acid' || name === 'orange' || name === 'ivory';
      m[name] = ghost
        ? new THREE.MeshBasicMaterial({
            color: lit ? 0xc6feff : 0x27cfff,
            transparent: true,
            opacity: 0.38,
            depthWrite: false,
          })
        : new THREE.MeshStandardMaterial({
            color,
            roughness: name === 'black' ? 0.27 : 0.75,
            metalness: name === 'blue' ? 0.27 : 0,
            emissive: lit ? color : 0,
            emissiveIntensity: 0.23,
          });
    }
    function mesh(parent, g, mat, pos = [0, 0, 0], scale = [1, 1, 1], angle = [0, 0, 0]) {
      const o = new THREE.Mesh(typeof g === 'string' ? geo[g] : g, m[mat]);
      o.position.set(...pos);
      o.scale.set(...scale);
      o.rotation.set(...angle);
      parent.add(o);
      return o;
    }
    const blob = (...args) => mesh(args[0], 'orb', ...args.slice(1)),
      block = (...args) => mesh(args[0], 'box', ...args.slice(1));
    function group(parent, ...p) {
      let g = new THREE.Group();
      g.position.set(...p);
      parent.add(g);
      return g;
    }
    function bone(parent, geo, mat) {
      let obj = mesh(parent, geo, mat);
      return (p, q, w, d = w) => {
        obj.position.copy(p).lerp(q, 0.5);
        obj.quaternion.setFromUnitVectors(up, q.clone().sub(p).normalize());
        obj.scale.set(w, p.distanceTo(q), d);
        return obj;
      };
    }
    function limb(isArm, sign) {
      let arm = isArm,
        upper = bone(
          body,
          form([
            [-0.51, 0.72],
            [-0.43, 0.96],
            [-0.29, 1.04],
            [0.19, 0.96],
            [0.34, 1.03],
            [0.47, 0.82],
            [0.52, 0.59],
          ]),
          arm ? 'acid' : 'ink'
        );
      let lower = bone(
        body,
        form([
          [-0.53, 0.6],
          [-0.4, 0.82],
          [-0.26, 0.99],
          [0, 1],
          [0.29, 0.72],
          [0.51, 0.64],
        ]),
        arm ? 'navy' : 'navy'
      );
      const joint = blob(body, 'ink'),
        cap = blob(body, arm ? 'acid' : 'black');
      const stripe = bone(body, 'tube', arm ? 'ink' : 'blue'),
        band = bone(body, 'tube', arm ? 'ivory' : 'acid');
      const sleeve = bone(body, 'tube', 'black'),
        trim = bone(body, 'tube', 'acid');
      const end = group(body, 0, 0, 0);
      if (arm) {
        blob(end, 'black', [0, 0, 0], [0.081, 0.094, 0.084]);
        blob(end, 'navy', [0, 0.01, 0.034], [0.079, 0.072, 0.065]);
        blob(end, 'ink', [-sign * 0.061, -0.018, -0.04], [0.049, 0.052, 0.05]);
        block(end, 'acid', [0, 0.006, 0.094], [0.081, 0.018, 0.01]);
        for (let n = 0; n < 3; n++) blob(end, 'ink', [(n - 1) * 0.044, 0.059, -0.031], [0.028, 0.039, 0.059]);
      } else {
        blob(end, 'black', [0, -0.044, -0.062], [0.106, 0.099, 0.181]);
        blob(end, 'ivory', [0, -0.085, -0.087], [0.116, 0.065, 0.208]);
        blob(end, 'acid', [0, -0.119, -0.083], [0.111, 0.043, 0.204]);
        block(end, 'black', [0, -0.153, -0.09], [0.145, 0.018, 0.283]);
        for (let j = 0; j < 4; j++) block(end, 'blue', [0, -0.164, -0.185 + j * 0.065], [0.142, 0.008, 0.018]);
        block(end, 'acid', [0, -0.008, 0.079], [0.085, 0.115, 0.045], [-0.18, 0, 0]);
        for (let j = 0; j < 3; j++)
          block(end, 'navy', [0.091 * sign, -0.04, -0.038 - j * 0.039], [0.023, 0.072, 0.021], [0.47, 0, 0]);
      }
      return (a, b, hint, angle, twist) => {
        // Two-bone IK in the bent torso's frame.
        let v = b.clone().sub(a),
          d = Math.max(0.001, v.length()),
          u = v.normalize();
        let l = arm ? 0.333 : 0.475,
          r = arm ? 0.327 : 0.451;
        let x = clamp((d * d + l * l - r * r) / (2 * d), 0, l);
        let k = a
          .clone()
          .addScaledVector(u, x)
          .addScaledVector(
            hint.addScaledVector(u, -u.dot(hint)).normalize(),
            Math.sqrt(Math.max(0, l * l - x * x))
          );
        let p = (t) => a.clone().lerp(k, t),
          q = (t) => k.clone().lerp(b, t);
        let w = arm ? 0.107 : 0.141;
        upper(a, k, w);
        lower(k, b, w * 0.838);
        cap.position.copy(a);
        cap.scale.setScalar(w * 0.965);
        joint.position.copy(k);
        joint.scale.setScalar(w * 0.829);
        stripe(p(0.35), p(0.45), w * 1.053);
        band(p(0.49), p(0.54), w * 1.03);
        sleeve(q(0.57), q(0.91), w * 0.692);
        trim(q(0.75), q(0.84), w * 0.716);
        end.position.copy(b);
        end.rotation.set(angle, twist, sign * 0.08);
      };
    }
    const legs = [limb(false, -1), limb(false, 1)],
      arms = [limb(true, -1), limb(true, 1)];
    blob(body, 'ink', [0, 0.005, 0], [0.236, 0.177, 0.16]);
    mesh(
      body,
      form([
        [0.027, 0.175],
        [0.056, 0.22],
        [0.115, 0.23],
        [0.165, 0.211],
        [0.27, 0.222],
        [0.395, 0.273],
        [0.511, 0.28],
        [0.57, 0.202],
        [0.59, 0.12],
      ]),
      'acid',
      [0, 0, 0],
      [1, 1, 0.708]
    );
    mesh(body, 'tube', 'black', [0, 0.059, 0], [0.227, 0.066, 0.165]);
    for (let sign of [-1, 1]) {
      block(body, 'navy', [sign * 0.202, 0.036, 0.055], [0.09, 0.109, 0.122], [0.12, -sign * 0.42, 0]);
      block(
        body,
        'black',
        [sign * 0.164, 0.36, 0.119],
        [0.054, 0.433, 0.048],
        [0.19, sign * 0.29, -sign * 0.3]
      );
      block(body, 'ink', [sign * 0.17, 0.339, -0.11], [0.055, 0.46, 0.04], [-0.21, sign * 0.12, -sign * 0.33]);
      block(body, 'ivory', [sign * 0.174, 0.414, 0.145], [0.057, 0.027, 0.016], [0.16, 0, -sign * 0.3]);
    }
    // Folded hood, compact climbing pack and buckles.
    blob(body, 'gold', [0, 0.544, 0.065], [0.233, 0.127, 0.188]);
    blob(body, 'acid', [0, 0.575, 0.061], [0.249, 0.112, 0.189]);
    mesh(body, 'tube', 'black', [0, 0.622, 0], [0.139, 0.141, 0.122]);
    let pack = group(body, 0, 0.346, 0.164);
    pack.rotation.x = 0.1;
    block(pack, 'black', [0, 0, 0], [0.272, 0.339, 0.12]);
    block(pack, 'navy', [0, 0.003, 0.048], [0.222, 0.31, 0.074]);
    block(pack, 'ink', [0, -0.009, 0.081], [0.217, 0.227, 0.037]);
    for (let i = -1; i <= 1; i++)
      block(pack, 'acid', [i * 0.047, 0.01, 0.102], [0.025, 0.103, 0.01], [0, 0, -0.36]);
    block(pack, 'ivory', [0, -0.117, 0.093], [0.144, 0.018, 0.01]);
    block(pack, 'orange', [0.124, -0.078, 0.057], [0.028, 0.073, 0.052]);
    const head = group(body, 0, 0.766, -0.056);
    blob(head, 'black', [0, 0, -0.012], [0.192, 0.209, 0.215]);
    blob(head, 'ivory', [0, 0.062, 0.019], [0.204, 0.181, 0.214]);
    blob(head, 'black', [0, -0.018, -0.052], [0.209, 0.099, 0.206]);
    blob(head, 'orange', [0, -0.009, -0.082], [0.198, 0.067, 0.186]);
    blob(head, 'ivory', [0, -0.028, 0.081], [0.18, 0.136, 0.15]);
    for (let sign of [-1, 1]) {
      const e = group(head, sign * 0.183, -0.013, 0.007);
      e.rotation.z = PI * 0.5;
      mesh(e, 'tube', 'ink', [0, 0, 0], [0.074, 0.058, 0.074]);
      mesh(e, 'tube', 'acid', [0, -sign * 0.03, 0], [0.047, 0.018, 0.047]);
      block(head, 'black', [sign * 0.057, 0.091, 0.212], [0.019, 0.042, 0.015], [-0.33, 0, 0]);
    }
    block(head, 'black', [0, 0.01, 0.224], [0.146, 0.049, 0.019]);
    block(head, 'acid', [0, 0.009, 0.235], [0.104, 0.019, 0.01]);
    let cords = [];
    for (let i = 0; i < 2; i++) {
      let g = new THREE.BufferGeometry(),
        p = new THREE.BufferAttribute(new Float32Array(25 * 6), 3),
        idx = [];
      for (let k = 0; k < 48; k += 2) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      g.setAttribute('position', p);
      g.setIndex(idx);
      let silk = new THREE.Mesh(
        g,
        new THREE.MeshBasicMaterial({
          color: ghost ? 0x75ffff : i ? 0xff8023 : 0xe8ff20,
          side: THREE.DoubleSide,
        })
      );
      silk.frustumCulled = false;
      scene.add(silk);
      cords.push(silk);
    }
    let yaw = null,
      phase = 0,
      hand = new V(),
      tilt = 0,
      bank = 0,
      blend = 0,
      wall = 0,
      dive = 0,
      ground = 0;
    function pose(s, t, h, snap = false) {
      const speed = flat(s.v).length(),
        dir = speed > 1 ? bearing(s.v) : yaw || 0;
      let ease = snap ? 1 : 1 - Math.exp(-h * 12);
      if (yaw === null || snap) yaw = dir;
      yaw += delta(yaw, dir) * ease;
      root.position.copy(s.p);
      root.rotation.y = -yaw;
      const f = facing(yaw),
        right = new V(-f.z, 0, f.x);
      blend = mix(blend, s.cord ? 1 : 0, ease);
      wall = mix(wall, s.wall ? 1 : 0, ease);
      dive = mix(dive, s.dive ? 1 : 0, ease);
      ground = mix(ground, s.ground ? 1 : 0, ease);
      phase += h * clamp(speed * 1.23, 4, 19);
      let stride = clamp(speed / 5, 0, 1),
        cycle = Math.sin(phase) * stride,
        wallSide = -Math.sign(s.normal.dot(right));
      let crouch = s.land * 0.29,
        roll = s.roll ? 1 - s.roll / 0.54 : 0;
      let rollDepth = Math.sin(roll * PI);
      let theta =
        -0.26 -
        0.18 * clamp(s.acc.dot(f) / 30, -1, 1) +
        (0.036 + 0.17 * (1 - stride)) * ground +
        0.27 * blend -
        1.22 * dive -
        (s.dash ? 0.6 : 0) -
        crouch;
      let phi = clamp(s.acc.dot(right) * -0.01, -0.43, 0.43) - 0.21 * blend + 0.37 * wallSide * wall;
      tilt = mix(tilt, theta, ease);
      bank = mix(bank, phi, ease);
      body.rotation.order = 'ZXY';
      body.rotation.set(tilt - roll * PI * 2, -0.21 * blend + 0.08 * cycle * ground, bank);
      body.position.y = -crouch + 0.039 * ground * Math.cos(phase * 2) * stride - rollDepth * 0.38;
      body.position.z = rollDepth * 0.25;
      head.rotation.set(-tilt * 0.46 - 0.07, 0.22 * blend + 0.16 * Math.sin(t * 1.9), -0.4 * bank);
      root.updateMatrixWorld(true);
      const pivot = s.cord?.pins.at(-1).p;
      for (let i = 0; i < 2; i++) {
        let sign = i * 2 - 1,
          step = cycle * sign,
          gait = Math.max(ground, wall);
        let hip = new V(sign * 0.119, -0.04, 0),
          shoulder = new V(sign * 0.265, 0.478, 0.003);
        let foot = new V(sign * (0.208 + 0.108 * blend), i ? -0.808 : -0.5, i ? 0.341 : 0.184);
        foot.y += 0.051 * Math.sin(3.9 * t + i * 2.4);
        if (!i) foot.z -= 0.3 * blend;
        foot.lerp(new V(sign * 0.154, -0.848 + Math.max(0, -step) * 0.26 + crouch, step * 0.354 + 0.052), gait);
        foot.lerp(new V(sign * 0.132, -0.87, 0.095 + i * 0.15), dive);
        foot.lerp(new V(sign * 0.161, -0.16, -0.17), rollDepth);
        if (wall && wallSide === sign) foot.x += 0.14 * sign * wall;
        legs[i](hip, foot, new V(sign * 0.39, 0, -1), mix(0.71, 0.19, gait) + 0.35 * step * gait, sign * -0.22);
        let palm = new V(sign * (0.72 + 0.076 * Math.sin(t * 3)), 0.18 + sign * 0.067, 0.194);
        palm.lerp(new V(sign * 0.318, -0.09 + 0.347 * stride, -0.415 * step), gait);
        palm.lerp(new V(sign * 0.42, -0.09, 0.218), dive);
        palm.lerp(new V(sign * 0.16, 0.26, -0.31), rollDepth);
        if (i && pivot) {
          let target = body.worldToLocal(pivot.clone()).sub(shoulder).normalize();
          palm.copy(shoulder).addScaledVector(target, 0.643);
        }
        arms[i](shoulder, palm, new V(sign * 0.315, -1, 0.94), -0.21, 0);
        if (i) hand.copy(body.localToWorld(palm));
      }
      let origin = body.localToWorld(new V(-0.139, 0.565, 0.187)),
        fly = s.v.clone().normalize().negate();
      fly.lerp(f.clone().negate(), 0.37).normalize();
      for (let i = 0; i < 2; i++) {
        let ribbon = cords[i],
          pos = ribbon.geometry.attributes.position;
        ribbon.visible = root.visible;
        for (let k = 0; k <= 24; k++) {
          let u = k / 24,
            dist = (i ? 1.055 : 1.515) * u,
            flutter = t * 10 - u * 10 + i * 1.27;
          let p = origin
            .clone()
            .addScaledVector(fly, dist)
            .addScaledVector(right, -dist * (i ? 0.55 : 0.68) + 0.094 * u * Math.sin(flutter));
          p.y += dist * (0.14 + 0.086 * Math.sin(flutter * 0.75) - 0.65 * clamp(1 - speed / 10, 0, 1));
          let w = (i ? 0.031 : 0.053) * (1 - 0.58 * u);
          pos.setXYZ(k * 2, p.x, p.y - w, p.z);
          pos.setXYZ(k * 2 + 1, p.x, p.y + w, p.z);
        }
        pos.needsUpdate = true;
      }
      return hand;
    }
    return {
      pose,
      show(b) {
        root.visible = b;
        for (let r of cords) r.visible = b;
      },
    };
  }
  return { create };
})();
