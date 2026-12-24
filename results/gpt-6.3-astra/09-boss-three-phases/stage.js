'use strict';
function dust(t, phase, front) {
  for (let i = front ? 129 : 0; i < (front ? drifts.length : 129); i++) {
    let [a, b, s, d] = drifts[i],
      x = ((a * 2020 + t * (18 + 26 * s)) % 2020) - 202,
      y = ((b * 1240 + 1240 - ((t * (23 + s * 42) * (phase === 2 ? 8 : 1)) % 1240)) % 1240) - 164;
    let k = (front ? 1.18 : 0.77) * (0.65 + 1.6 * s) * (0.7 + 0.3 * sin(6 * t + a * 73)),
      col = phase === 2 ? '#c1ffffbd' : '#ffce73e6';
    if (i % 9 === 2) {
      star(x, y, 5 * k, col);
      glow(x, y, 12 * k, phase === 2 ? '#39aeff55' : '#ffb44a55');
    } else if (front && i % 3 === 0) {
      group(x, y, sin(d * 40 + t) * 2 + 0.68, k, k * (0.6 + 0.34 * sin(t * 5 + b * 69)));
      ink('M-6 -1 Q0 -4 7 1 Q0 3 -6 -1', phase === 2 ? '#91f2ffbb' : '#ec6d32c4');
      end();
    } else diamond(x, y, k, col);
  }
}
function shards(t, phase, near) {
  for (let i = near ? 0 : 9; i < (near ? 9 : 53); i++) {
    let [a, d, s, f] = drifts[i],
      x = a * 2020 - 182,
      y,
      k;
    if (near) x = x < 800 ? x * 0.42 : x * 0.42 + 919;
    if (phase === 2) {
      k = 0.18 + s * 0.62;
      y = 1270 - ((d * 1650 + t * (135 + s * 152) * (near ? 2.14 : 1)) % 1650);
    } else {
      k = 0.14 + s * 0.42;
      y = d * 1200 - 160 + sin(t * 1.66 + i) * 24;
      if (hypot(x - OX, y - OY) < 420) continue;
    }
    group(x, y, t * (f - 0.5) * 2 + a * 45, k * (near ? 1.66 : 1));
    fade(near ? 0.93 : 0.38 + s * 0.34);
    if (i % 6 === 0 && phase === 2) {
      c.drawImage(slabs[(i % 10) + 1], -106, -182);
    } else {
      ink('M-38 -12 L1 -66 L49 -34 L42 17 L5 80 L-25 51Z', phase === 2 ? '#122239' : '#190f24');
      ink('M1 -66 L49 -34 L13 1 L-38 -12Z', phase === 2 ? '#4d7e95' : '#9e4130');
      ink('M13 1 L49 -34 L42 17 L5 80Z', phase === 2 ? '#233e5b' : '#491c2a');
      ink('M-38 -12 L1 -66 L49 -34', null, phase === 2 ? '#98e7ff' : '#ff9e52', 3);
    }
    end();
    end();
  }
}
function orbitRing(k, t) {
  if (k <= 0) return;
  let explosion = g.finish ? ease((g.age - 2.87) / 1.57) : 0;
  if (g.mode === 'won') explosion = 1;
  for (let i = 0; i < 36; i++) {
    const progress = out(k * 1.71 - (i % 9) / 13),
      delta = (1 - progress) * 628 + explosion * (382 + 184 * sin(i * 34));
    group(OX, OY, (-i * TAU) / 36 + delta * 0.00037);
    group(0, 337 + delta + 1.6 * sin(i + t * 1.3), delta * 0.002, 0.92, 1);
    c.drawImage(orbit[i], -43, -4);
    end();
    end();
  }
  fade(k * (1 - explosion));
  for (let r of [334, 339, 374, 403])
    disc(OX, OY, r, null, r === 339 ? '#ffe485' : '#ff9249a8', r === 339 ? 4 : 1.6);
  for (let i = 0; i < 60; i++) {
    group(OX, OY, (i * TAU) / 60 + t * 0.046);
    line(0, 383, 0, i % 5 ? 389 : 398, gold, 1.5);
    if (i % 5 === 0) diamond(0, 404, 5, gold);
    end();
  }
  end();
}
function sky(t) {
  let s = g.shift,
    fall = s?.to === 2 ? ease((s.t - 0.22) / 0.43) : +(g.phase >= 2),
    sun = s?.to === 3 ? ease((s.t - 0.18) / 0.5) : +(g.phase === 3);
  const par = g.camera.x - 800;
  if (fall < 1) {
    layer(scenery[0], 1, par * 0.67);
    layer(scenery[1], 1, par * 0.42, -fall * 230);
    layer(scenery[2], 1, par * 0.12, -fall * 310);
  }
  if (fall > 0 && sun < 1) {
    layer(scenery[4], fall, par * 0.51);
    fade(fall);
    shards(t, 2, false);
    if (!s || s.to === 3) shards(t, 2, true);
    for (let i = 0; i < 3; i++) {
      let y = 1150 - ((t * 193 + i * 619) % 1857);
      fade(0.4);
      group(-180, y, -0.055);
      c.drawImage(scenery[6], 0, -11);
      end();
      end();
    }
    for (let i = 0; i < 39; i++) {
      let [u, v, q] = drifts[i];
      let x = u * 1964 - 182,
        y = 1140 - ((v * 1400 + t * (543 + 570 * q)) % 1400);
      line(x, y, x - 4, y + 62 + 115 * q, '#9aeaff40', 0.5 + 1.4 * q);
    }
    end();
  }
  if (sun > 0) {
    layer(scenery[5], sun);
    fade(sun);
    shards(t, 3, false);
    orbitRing(s ? ease((s.t - 0.34) / 0.54) : 1, t);
    end();
  }
  if (!fall && (!s || s.t < 0.22)) layer(scenery[3]);
  else if (s?.to === 2 && s.t < 0.85) {
    let q = clamp((s.t - 0.22) / 0.62);
    for (let i = 0; i < 12; i++) {
      let [a, d] = drifts[i],
        v = 1.6 * q * q * 662;
      group(i * 172 - 96 + (a - 0.46) * q * 170, 793 + (d - 0.43) * v * 3 + q * 119, sin(i * 37) * q * 1.9);
      fade(1 - ease((q - 0.42) * 2));
      c.drawImage(slabs[i], -106, -182);
      end();
      end();
    }
  }
  if (g.phase === 1) {
    let alpha = s ? 1 - ease((s.t - 0.2) * 8) : 1;
    fade(alpha);
    for (let [x, r] of [
      [b.x, 179],
      [p.x, 89],
    ]) {
      oval(x, 671, r, 17, '#100d1c42');
      oval(x, 671, r * 0.62, 10, '#080c1c6b');
      for (let j = 0; j < 5; j++) oval(x + j * 8, 677 + j * 8, r * (0.54 - 0.065 * j), 3, '#14182b2c');
    }
    end();
  }
  dust(t, g.phase, false);
}
function hazardPath(z) {
  let path = new Path2D();
  if (z.type === 'box') path.rect(z.x, z.y, z.w, z.h);
  else if (z.type === 'circle') path.arc(z.x, z.y, z.r, 0, TAU);
  else {
    let a = PI / 2 - z.a;
    path.arc(OX, OY, 362, a - z.w, a + z.w);
    path.arc(OX, OY, z.r, a + z.w, a - z.w, true);
    path.closePath();
  }
  return path;
}
function hazard(a, front) {
  const warm = a.parryable,
    bright = warm ? '#ffe381' : '#ff4747',
    dark = warm ? '#8a4507' : '#951329',
    ready = a.remain <= 0.245,
    t = clamp(1 - a.remain / a.wind);
  if (!a.fired) {
    for (let z of a.z) {
      let d = hazardPath(z);
      if (!front) {
        path(d, dark + (ready ? '7a' : '55'), '#220c2099', 6);
        path(d, bright + (ready ? '3f' : '18'), bright, 3);
        c.save();
        c.clip(d);
        c.globalAlpha *= 0.23;
        for (let x = -550 + ((g.sim * 27) % 34); x < 2100; x += 34) line(x, 0, x - 350, 920, bright, 1.7);
        end();
      } else {
        c.save();
        c.setLineDash([19, 9]);
        c.lineDashOffset = -75 * g.sim;
        path(d, null, ready ? '#fffaca' : bright, ready ? 4 : 2);
        end();
        if (z.type === 'box') {
          const vertical = z.w < z.h;
          let x = z.x + z.w / 2,
            y = z.y + z.h / 2;
          if (vertical) {
            line(x, z.y, x, z.y + z.h, bright + 'bc', 2);
            for (let s of [-1, 1])
              line(x + s * z.w * 0.5 * t, z.y, x + s * z.w * 0.5 * t, z.y + z.h, bright + '9a', 1.5);
          } else line(z.x, y, z.x + z.w, y, bright + 'ab', 2);
        }
        if (z.type === 'circle') disc(z.x, z.y, z.r * t, null, bright + 'bd', 2);
      }
    }
    return;
  }
  if (front) return;
  const q = clamp(-a.remain / 0.4);
  fade(1 - q * q);
  for (let z of a.z) {
    path(hazardPath(z), bright + '4d', bright, 2);
    if (z.type === 'circle') {
      disc(z.x, z.y, z.r * (0.45 + 0.55 * out(q)), null, pale, 8 * (1 - q));
      glow(z.x, z.y, z.r, '#fff3b8');
      star(z.x, z.y, z.r * (1 + q), pale);
    } else {
      let vertical = z.w < z.h,
        sec = z.type === 'sector';
      let x = sec ? OX + sin(z.a) * 221 : z.x + z.w / 2,
        y = sec ? OY + cos(z.a) * 221 : z.y + z.h / 2;
      group(x, y, sec ? PI / 2 - z.a : vertical ? PI / 2 : 0, 1, 1 - q * 0.95);
      let h = sec ? 115 : vertical ? z.w / 2 : z.h / 2,
        w = sec ? 145 : vertical ? z.h / 2 : z.w / 2;
      rect(-w, -h, w * 2, h * 2, vert(-h, h, bright + '00', bright, pale, '#fffffc', bright, bright + '00'));
      for (let i = 0; i < 9; i++) {
        let v = sin(i * 24) * h;
        line(-w, v, w, v + (i - 4) * 5, pale, 1 + (i % 3));
      }
      end();
    }
  }
  end();
}
function paintBoss(t, half = 0) {
  if (g.mode === 'ending' && g.age > 1.65 && !half) {
    // The two sides of the cut continue moving independently in the same camera.
    for (let side of [1, -1]) {
      const d = ease((g.age - 1.65) / 2.15);
      group(OX, OY, -0.682);
      c.translate(side * d * 132, side * d * 151);
      c.rotate(side * d * 0.29);
      let clip = new Path2D();
      clip.rect(-1200, 0, 2400, side * 1100);
      c.clip(clip);
      c.rotate(0.682);
      c.translate(-OX, -OY);
      paintBoss(t, side);
      end();
    }
    return;
  }
  const s = g.shift,
    final = g.mode === 'ending',
    a = b.attack;
  if (g.mode === 'won' || (final && g.age > 3.96)) return;
  let form = s?.to === 3 ? ease((s.t - 0.52) / 0.23) : +(g.phase === 3),
    flight = s?.to === 2 ? ease((s.t - 0.24) / 0.29) : +(g.phase === 2);
  if (s?.to === 3) flight = 1 - form;
  let wake = s ? sin(s.t * PI) : 0,
    dy = sin(t * 2.08) * mix(5.1, 11, flight + form),
    flinch = b.recoil > 0 ? sin(b.recoil * 15) * 6 : 0;
  let wind = a ? clamp(1 - a.remain / a.wind) : 0;
  let lift = a ? (a.fired ? 0.76 - ease(-a.remain / 0.28) : ease(wind * 1.46)) : wake;
  const tilt = (b.stagger > 0 ? -0.21 * min(1, b.stagger * 4) : lift * 0.12) + sin(t * 1.4) * 0.02;
  let swing = -0.38 + 0.042 * sin(t * 1.9) + lift * 1.43;
  let cast = a && ['pillars', 'shafts', 'cross', 'sun', 'nova'].includes(a.kind);
  let poke = a && ['thrust', 'beam', 'trident'].includes(a.kind);
  if (poke) swing = -0.38 + 0.41 * lift;
  if (cast) swing = -0.38 + lift * 1.99;
  if (a?.fired)
    swing = poke ? -0.13 : cast ? 1.61 - out(-a.remain / 0.32) * 0.7 : 1.03 - out(-a.remain / 0.22) * 1.87;
  let thrust = poke ? (a.fired ? sin(PI * clamp(-a.remain / 0.38)) * 82 : -wind * 35) : 0;
  if (b.stagger > 0) swing = -0.51;
  let scale = 1 - 0.28 * form - 0.08 * flight;
  if (b.dash) {
    let v = sin(b.dash.t * PI),
      dir = Math.sign(b.dash.x - b.dash.u);
    dy -= v * 41;
    fade(v);
    for (let j = 0; j < 15; j++) {
      const [k, h, l] = drifts[j],
        len = dir * v * (136 + k * 271);
      group(b.x, b.y - 198 + h * 275);
      poly([0, -4 - l * 5, len, 0, 0, 4 + l * 5], grad(0, 0, len, 0, j % 2 ? '#ffe391' : '#f74723', '#ff881100'));
      end();
    }
    end();
  }
  if (final) {
    let explode = ease((g.age - 2.76) / 1.2);
    scale *= 1 + explode * 0.46;
    fade(1 - explode);
  }
  group(b.x + b.face * (thrust - flinch), b.y + dy, 0, -b.face * scale, scale);
  lord(t, {
    swing,
    tilt,
    lift,
    fly: flight,
    spread:
      (b.dash ? 0.32 * sin(b.dash.t * PI) : 0) -
      wake * 0.43 -
      (cast ? 0.45 * lift : 0) +
      (b.stagger > 0 ? 0.18 : 0) +
      sin(t * 0.9) * 0.056,
    fall: flight,
    halo: 1 + 0.07 * lift,
    phase: form > 0.49 ? 3 : flight ? 2 : 1,
  });
  if (a && !a.fired) {
    let k = 1 + sin(wind ** 2 * 22) * 0.13;
    glow(-13, -119, (33 + wind * 66) * k, a.parryable ? '#ffba34c9' : '#ff2134ed');
    star(-13, -113, 14 + wind ** 4 * 55, pale);
    group(-86 - lift * 29, -19 - lift * 71, swing);
    glow(-235, 0, 113, a.parryable ? '#ff9f276b' : '#fa132abc');
    end();
  }
  if (b.hit > 0) {
    fade(b.hit / 0.132);
    glow(-14, -45, 175, '#ffe9adab');
    end();
  }
  if (b.stagger > 0) {
    glow(0, -64, 99, '#32e4ff50');
    star(0, -60, 21, cyan);
  }
  end();
  if (final) end();
}
function cutArc(radius, dir, t, tint) {
  if (t <= 0 || t >= 1) return;
  group(0, 0, 0, 1, dir);
  let a = -1.52 + out(t) * 3.11;
  const sweep = min(2.68, t * 6),
    pts = [];
  for (let i = 0; i <= 24; i++) {
    let u = i / 24,
      th = a - sweep * (1 - u);
    pts.push(cos(th) * radius, sin(th) * radius);
  }
  for (let i = 24; i >= 0; i--) {
    let u = i / 24,
      th = a - sweep * (1 - u),
      r = radius * (1 - 0.37 * sin(PI * u));
    pts.push(cos(th) * r, sin(th) * r);
  }
  fade(1 - t ** 3);
  poly(pts, radial(0, 0, radius, '#34e4ff00', [0.55, '#5feeff0a'], tint + 'd9'));
  arc(0, 0, radius, a - sweep, a, '#f5ffff', 4.5);
  arc(0, 0, radius + 8, a - sweep * 0.81, a, tint, 1.6);
  star(cos(a) * radius, sin(a) * radius, 22, pale);
  end();
  end();
}
function paintPlayer(t, ghost = null) {
  const sh = g.shift,
    final = g.mode === 'ending' || g.mode === 'won',
    r = g.mode === 'won' ? 5.65 : g.age;
  let fly = g.phase === 2 ? 1 : 0,
    form = g.phase === 3 ? 1 : 0;
  if (sh) {
    if (sh.to === 2) fly = ease((sh.t - 0.2) / 0.45);
    else {
      form = ease((sh.t - 0.31) / 0.53);
      fly = 1 - form;
    }
  }
  let { x, y, a, face } = ghost || p,
    move = sh ? 'idle' : final ? 'end' : p.move,
    q = p.dur ? clamp(p.elapsed / p.dur) : 0;
  let dir = p.combo === 2 ? -1 : 1,
    slash = move === 'attack',
    guard = move === 'guard',
    dash = move === 'dodge',
    ult = move === 'ult',
    counter = move === 'counter';
  let scale = 1 - form * 0.23,
    tilt = 0.06 + sin(t * 3) * 0.024 + p.run * 0.16,
    arm = 0.19 + sin(t * 2.6) * 0.06;
  if (slash) {
    arm = dir * (-1.45 + out((q - 0.11) / 0.7) * 2.86);
    tilt += sin(q * PI) * 0.19;
  }
  if (dash) {
    tilt = 0.74;
    arm = 1.46;
  }
  if (move === 'hurt') {
    tilt = -0.47 * (1 - q);
    arm = 0.78;
  }
  if (guard || counter) {
    arm = -1.56 + q * 0.28;
    tilt = -0.13;
  }
  if (ult) {
    arm = -2.24 + ease((q - 0.29) / 0.27) * 3.4;
    tilt += 0.21;
  }
  if (final) {
    arm = -1.86 + ease((r - 1.45) / 0.32) * 2.84;
    tilt = 0.2;
  }
  if (final && r > 3.88) arm = mix(arm, 0.27, ease((r - 3.88) / 1.49));
  if (g.mode === 'dead') tilt -= ease(g.age * 2) * 1.45;
  group(x, y + fly * sin(t * 3) * 5, -a * form, face * scale, scale);
  if (!ghost) {
    glow(0, -17, 115, '#89efff28');
    if (p.inv > 0 && !ult && !final) {
      glow(0, 0, 81, '#83faff7c');
      arc(0, 0, 76, -2.18, 1.56, '#86ffff8c', 2);
    }
    if (form && !final) {
      glow(0, 0, 113, '#53dfff59');
      poly([-7, -64, 0, -94, 7, -64, 0, -70], cyan);
      if (slash && q > 0.19 && q < 0.7) {
        fade(1 - abs(q - 0.39) * 2);
        poly(
          [-8, -294, 1, -415, 10, -300, 50, -54, -23, -54],
          vert(-411, -30, '#ffffd4', '#72efff', '#99ffff00')
        );
        line(0, -36, 0, -395, pale, 4);
        end();
      }
    }
  }
  if (dash) fade(0.74);
  fighter(t, { tilt, arm, run: p.run, guard: +guard, fly, stride: sin(p.walk) * p.run });
  if (dash) end();
  if (!ghost) {
    if (slash) {
      group(0, 0, form ? -1.2 : fly ? atan2(b.y - p.y, abs(b.x - p.x)) : 0);
      cutArc(p.combo === 3 ? 237 : 187, dir, (q - 0.095) / 0.88, p.combo === 3 ? '#ffdc84' : cyan);
      end();
    }
    if (guard || counter) {
      let w = counter ? 116 : 86;
      if (form) c.rotate(-1.57);
      if (counter || p.elapsed < 0.245) {
        arc(0, 0, w, -1.48, 1.48, pale, 4);
        arc(0, 0, w + 6, -1.2, 1.2, cyan, 2);
        for (let i = -2; i < 3; i++) diamond(w * cos(i * 0.45), w * sin(i * 0.45), 6, pale);
        glow(w, 0, 35, '#ffffcc');
      }
    }
    if (ult) {
      glow(0, 0, 163, '#86ffffab');
      cutArc(310, 1, (q - 0.2) / 0.68, cyan);
    }
    if (p.flash > 0 && !final) {
      fade(p.flash / 0.29);
      glow(0, 0, 121, '#ff4023');
      end();
    }
  }
  end();
}
function vfx() {
  add();
  for (let e of effects) {
    let k = e.life / e.max,
      d = 1 - k;
    if (e.type === 'spark') {
      line(e.x, e.y, e.x - e.vx * 0.051 * k, e.y - e.vy * 0.051 * k, e.col, e.w * k);
      continue;
    }
    group(e.x, e.y, e.a);
    fade(k);
    let r = e.r;
    if (e.type === 'ring' || e.type === 'draw') {
      disc(0, 0, r * (e.type === 'draw' ? k : out(d)), null, e.col, 2 + k * 5);
    } else if (e.type === 'parry') {
      disc(0, 0, r * out(d), null, e.col, 5 * k);
      disc(0, 0, r * out(d) * 0.74, null, cyan, 3);
      glow(0, 0, r * 0.66, '#ffbc4764');
      star(0, 0, r * min(1, d * 10), pale, 0.045);
      for (let j = 0; j < 26; j++) {
        group(0, 0, (j * TAU) / 26);
        let l = out(d) * r * (0.72 + sin(j * 44) * 0.32);
        poly([l * 0.36, 0, l * 0.62, -3, l, 0, l * 0.61, 5], j % 3 ? gold : cyan);
        end();
      }
    } else if (e.type === 'slash') {
      let w = 12 * k;
      poly([-r, 0, 0, -w, r, 0, 0, w], pale);
      line(-r, 0, r, 0, e.col, 3);
    } else {
      star(0, 0, r * k, pale, 0.08);
      glow(0, 0, r, '#ffba687b');
    }
    end();
    end();
  }
  end();
}
function finalLight() {
  if (g.mode !== 'ending' && g.mode !== 'won') return;
  const t = g.mode === 'ending' ? g.age : 6;
  if (t > 2.73) {
    let u = clamp((t - 2.73) / 3.1);
    for (let i = 0; i < 49; i++) {
      let [a, b, k, h] = drifts[i];
      let d = (123 + 839 * b) * out(u),
        x = OX + cos(a * TAU) * d,
        y = OY + sin(a * TAU) * d * 0.57 + u * u * (270 + 125 * h);
      group(x, y, a * TAU + u * (4 + 12 * h), 0.27 + k * 0.74);
      fade((1 - ease((u - 0.49) * 2)) * 0.9);
      ink('M-38 4 Q-4 -23 41 -6 L22 -1 L28 0 L12 3 L22 4 Q3 14 -38 4Z', '#1a1022', gold, 1.5);
      ink('M-51 7 Q-13 1 34 -6', null, sand, 1.4);
      end();
      end();
    }
  }
  if (t < 1.63) {
    let k = ease(t / 1.59);
    glow(p.x, p.y, 258 * k, '#46faffbe');
    star(p.x, p.y, 166 * k, pale, 0.05);
    disc(p.x, p.y, 188 * (1 - k), null, pale, 3);
  } else {
    group(OX, OY, -0.682);
    let q = ease((t - 2.82) / 1.32),
      w = 12 + q * 244;
    fade((1 - ease((t - 3.2) / 1.78)) * (0.29 + 0.71 * settings.flash));
    rect(-1400, -w, 2800, w * 2, vert(-w, w, '#ffce4400', '#ffdda8', '#fff', '#fcffdf', '#ffae3100'));
    star(0, 0, 145 + q * 667, pale, 0.07);
    end();
    end();
    let k = ease((t - 2.65) / 2.2);
    fade(k);
    glow(OX, OY, 752, '#ffe4b2fc');
    disc(OX, OY, 112 * k, '#fff6cf');
    end();
  }
}
function paintScene() {
  const cam = g.camera,
    s = settings.shake * g.shake,
    t = g.sim;
  rect(0, 0, W, H, '#0f1222');
  group(800 + s * sin(g.real * 173), 450 + s * cos(g.real * 144), cam.roll, cam.z);
  c.translate(-cam.x, -cam.y);
  sky(t);
  if (b.attack) hazard(b.attack, false);
  paintBoss(t);
  for (let ghost of ghosts) {
    fade((0.42 * ghost.life) / 0.216);
    paintPlayer(t, ghost);
    end();
  }
  paintPlayer(t);
  if (b.attack) hazard(b.attack, true);
  if (g.mode === 'ending' && g.age < 2.8) rect(-250, -390, 2200, 1700, '#110c201f');
  if (effects.some((e) => e.type === 'parry') && !g.finish) {
    fade(min(1, g.stop * 7 + max(g.slow, 0)));
    rect(-250, -390, 2200, 1700, '#130b25a3');
    end();
  }
  fade(0.34 + 0.66 * settings.flash);
  vfx();
  end();
  finalLight();
  dust(t, g.phase, true);

  if (debug) drawBounds();
  end();
  rect(0, 0, W, H, radial(800, 439, 985, '#10132100', [0.55, '#0b112100'], '#0307139d'));
  if (g.flash > 0) {
    fade(g.flash * settings.flash);
    rect(0, 0, W, H, g.color);
    end();
  }
}
