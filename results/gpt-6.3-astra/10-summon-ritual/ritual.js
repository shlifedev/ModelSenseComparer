'use strict'
function shade(col, opacity) {
  if (opacity <= 0) return
  push()
  alpha(opacity)
  rect(-W, 0, W * 2, 845, col)
  pop()
}
function haze(y = 484) {
  rect(-W, y, W * 2, 845 - y, vertical(y, 820, '#04091b00', [0.4, '#04091bb8'], [0.78, '#04091bf5'], '#050d22'))
}
function burst(t, x, y, color, n = 46, r = 247) {
  if (t <= 0 || t >= 1) return
  push(x, y)
  alpha(1 - t * t)
  for (let i = 0; i < n; i++) {
    let a = i * 2.4,
      b = (1 - (1 - t) ** 3) * r * (0.53 + 0.47 * sin(1 + i * 454))
    push(cos(a) * b, sin(a) * b + 76 * t * t, 1, a)
    oval(0, 0, 1 + t * (i % 6) * 1.3, 0.85, color)
    if (i % 4 === 0) sparkle(0, 0, 7, color)
    pop()
  }
  pop()
}
function motes(t, col, kind = 0) {
  for (let [x, y, s, k] of glints) {
    let h = 830 - ((y + t * (19 + 15 * s)) % 858),
      u = x + sin(t + k + h * 0.014) * 37
    push(u, h, s * 0.69, t + k)
    alpha(0.48 + sin(t * 2 + k) * 0.42)
    if (kind) path('M-1 0Q-8 -9 0 -15Q6 -4 -1 0', col)
    else {
      sparkle(0, 0, k < 1 ? 9 : 4, col)
      if (k < 2) glow(0, 0, 14, col + '76')
    }
    pop()
  }
}
function rayFan(t, x, y, color, k) {
  if (k <= 0) return
  push(x, y, 1, t * 0.053)
  alpha(k)
  const grad = vertical(0, -720, color + 'b0', color + '00')
  for (let i = 0; i < 29; i++) {
    C.rotate(2.4)
    push()
    alpha(0.28 + 0.24 * sin(i * 7 + t * 2))
    path('M0 0L-39 -724L25 -731Z', grad)
    pop()
  }
  pop()
}
function hint(rank, t, y) {
  if (rank === 3) return
  for (let i = 0; i < rank - 3; i++) {
    const x = (i === 0 ? -1 : 1) * (94 + 8 * sin(t * 2))
    sparkle(x, y + 16 - 32 * t, 6 + i * 1.3, rank === 4 ? '#eed3ff' : '#fffac2')
  }
}
function homePaint(t, p = 0, rank = 3) {
  night(t, p * 0.6)
  let y = 433 + sin(t * 1.63) * 5.2 - p * 145
  if (p > 0) {
    push(0, 548)
    alpha(p)
    for (let i = -2; i <= 2; i++) {
      push(i * 15, 0, 1, i * 0.054)
      path('M-2 0Q-12 -95 0 -223Q11 -89 2 0Z', vertical(-190, 0, '#fffbdca8', '#ffc56a00'))
      sparkle(0, -(t * 140 + i * 14) % 164, 6, brass)
      pop()
    }
    pop()
    glow(0, 279, 104 + p * 74, '#fff2a280')
    hint(rank, p, y)
    for (let i = 0; i < 3; i++) oval(0, 563, 94 + p * 38 + i * 14, 9 + i * 7, null, '#ffda7577')
  }
  lampAt(t, y, 0.92 - 0.4 * p, p * 0.33)
  blossomRain(t)
}
function constellation(k, rank, y, col) {
  if (k <= 0) return
  push(0, y)
  alpha(smooth(k * 4))
  let scale = 0.6 + smooth(k * 3) * 0.4
  for (let j = 0; j < rank; j++) {
    let f = j - (rank - 1) * 0.5
    push(f * 35, 3.8 * f * f, scale * min(1, max(0, k * 6 - j * 0.42)))
    glow(0, 0, 25, col + 'bc')
    path('M0 -16L4 -4L12 0L4 4L0 16L-4 4L-12 0L-4 -4Z', ivory, col, 1.3)
    pop()
  }
  pop()
}
function launch(batch, t, len, held, clock) {
  const feint = batch.fake,
    change = 3.08,
    rank = feint && t < change ? 4 : batch.rank,
    col = colors[rank]
  let up = mix(held, 1, smooth(t / 1.57)),
    fade = smooth((t - 1.5) / 0.61)
  const y = 433 - up * 153 + sin(clock * 1.63) * 5.2 * (1 - up),
    s = 0.92 - 0.42 * up
  night(clock, up * 0.72)
  shade('#05071d', fade * 0.83)
  blossomRain(clock)
  if (batch.ids.length === 10)
    for (let j = 0; j < 9; j++) {
      const k = smooth((t - 0.065 * j) / 1.55)
      if (k <= 0 || k >= 1) continue
      let x = ((j % 2) * 2 - 1) * (90 + j * 11) * sin(k * 3.14)
      floatLamp(x, mix(680, 273, k), 1.27 * sin(k * 3.14), x * 0.002)
    }
  rayFan(t, 0, 280, col, smooth((t - 1.01) * 1.64))
  if (t < 1) hint(rank, t, y)
  if (t > 0.81) {
    push()
    alpha(smooth((t - 0.81) * 2.2))
    for (let i = 0; i < rank; i++) {
      let a = t * 3 + (i * TAU) / rank
      push(0, y, 1, a)
      path('M0 24Q-33 115 -6 195Q-51 105 0 24Z', vertical(30, 193, col, col + '00'))
      sparkle(-21, 114, 10, col)
      pop()
    }
    glow(0, y, 168, col + 'a9')
    pop()
  }
  if (fade < 1) {
    push()
    alpha(1 - fade)
    lampAt(clock, y, s * (1 - 0.6 * fade), smooth((t - 1) / 0.8), col)
    pop()
  }
  burst((t - 1.56) / 1.6, 0, y, col)
  if (fade > 0) {
    glow(0, y, 126 + 15 * sin(t * 3), col + 'c6')
    constellation(feint && t > change ? t - change : t - 1.69, rank, 301, col)
    motes(clock, col)
  }
  if (feint && t > 2.5) {
    if (t < change) {
      shade('#0c0425', smooth((t - 2.5) * 2) * 0.63)
      push(0, 300, 1)
      alpha(smooth((t - 2.5) * 2))
      for (let j = 0; j < 4; j++) {
        C.rotate(j + 2)
        line('M0 0L33 20L57 9L78 23L146 12L156 29L250 21', '#fff3c4', 1.4)
      }
      pop()
    } else {
      shade('#fff7cb', 1 - (t - change) * 3.2)
      burst((t - change) / 1.24, 0, 300, brass, 85, 420)
    }
  }
  let z = smooth((t - len + 0.31) / 0.31)
  shade(col, z)
}
function lastLight(t) {
  night(t, 0.88)
  shade('#040516', 0.86 + 0.13 * smooth(t))
  const k = smooth((t - 1.18) * 0.87)
  for (let j = 0; j < 9; j++) {
    let u = clamp(t * 1.62 - j * 0.16)
    if (u === 1) continue
    push()
    alpha(1 - u)
    floatLamp(35 * (j - 4), 403 - 3 * (j - 4) ** 2, 1.22 * (1 - u * 0.4), 0.04)
    pop()
  }
  if (t < 1.43) {
    push()
    alpha(1 - smooth(t - 0.5))
    C.fillStyle = ivory
    C.textAlign = 'center'
    C.font = '24px Gowun'
    C.fillText('마지막  한  등', 0, 263)
    pop()
  }
  glow(0, 395, 48 + 250 * k, '#ffac3aaf')
  rayFan(-t * 3, 0, 395, brass, k)
  lampAt(t, 395, 0.02 + 0.15 * clamp(1 - t) + 0.86 * k, k * k, '#ffda80')
  burst((t - 1.37) / 1.25, 0, 395, ivory, 82, 440)
  shade('#fff3cb', smooth((t - 2.15) * 2))
}
function blink(t) {
  return t % 4.63 > 4.46
}
function ordinary(hero, t, len, rest, clock) {
  const v = hero.rank === 3,
    enter = rest ? 1 : smooth(t / min(0.56, len * 0.34))
  night(clock, 0.97)
  shade('#040c22', 0.72)
  glow(0, 247, 347, hero.dark)
  push(0, 303, 0.81 + 0.19 * enter, clock * 0.026)
  for (let j of [117, 137, 142, 216]) oval(0, 0, j, j, null, hero.light + '77', 0.96)
  for (let j = 0; j < 32; j++) {
    C.rotate(TAU / 32)
    sparkle(0, 142, j % 4 === 0 ? 16 : 5, hero.light)
  }
  pop()
  rayFan(clock, 0, 314, hero.light, 0.63)
  glow(0, 260, 191, hero.light + 'bc')
  const u = hero.id % 2 === 0 ? -1 : 1
  figure(
    hero.id,
    (1 - enter) * u * 122,
    276 + 32 * (1 - enter) + 3 * sin(clock * 1.54),
    1.08 + (1 - enter) * 0.24,
    0.024 * u,
    rest && blink(clock),
  )
  motes(clock, hero.light)
  if (!rest) {
    burst(t / (v ? 0.84 : 1.2), 0, 354, hero.light)
    shade(hero.light, (1 - enter) * 0.83)
  }
  haze()
}
// 해율. 수중 광선과 두 영물, 수면을 뚫고 솟는 용녀
function koi(x, y, s, a, d, c, t) {
  push(x, y, s, a, d * s)
  for (let j = 0; j < 3; j++) {
    push(-58, 0, 1, (j - 1) * 0.37 + 0.21 * sin(t * 6))
    path('M3 0Q-46 -29 -83 -4Q-36 -8 -23 8Z', linear(-80, 0, 0, 0, c + '00', c), ivory, 0.65)
    pop()
  }
  path('M-71 0Q13 -48 51 -4Q59 1 45 9Q8 38 -71 0', vertical(-23, 18, ivory, c, ivory), ivory, 1.4)
  for (let j = 0; j < 8; j++) {
    push(-38 + 8 * j, 0, 0.43 + 0.06 * j)
    for (let i = -1; i < 2; i++) line('M0 ' + (i * 9 - 5) + 'q-12 5 0 10', ivory, 1.14)
    pop()
  }
  oval(31, -7, 4.8, 4.8, ink, ivory, 1)
  oval(32, -8, 1.4, 1.4, ivory)
  line('M49 3Q62 19 78 -6M48 4Q68 39 87 -2', ivory, 1.1)
  for (let j of [-1, 1]) {
    push(9, j * 12, 1, j * 0.32, j)
    path('M0 0Q-24 29 -69 24Q-29 20 -22 -4Z', c, ivory, 1)
    line('M-6 1Q-21 14 -47 20', ivory)
    pop()
  }
  pop()
}
function waves(t, y, amount) {
  for (let j = 0; j < 4; j++) {
    let p = new Path2D()
    p.moveTo(-W - 10, 853)
    for (let x = -W - 10; x < W + 12; x += 7) {
      let v = sin(x * 0.034 + t * 2 + j * 3) * 18 + sin(x * 0.067 - t * 2 + j * 5) * 7
      p.lineTo(x, y + v * amount + 34 * j + cos(x * 0.014) * 34)
    }
    p.lineTo(W + 10, 854)
    p.closePath()
    draw(p, vertical(y - 28 + j * 34, y + 128 + j * 34, '#70fafa', '#116e99', '#102049'), ivory, 1.8)
  }
}
function ocean(t, time) {
  const k = smooth((t - 2.14) / 2.12),
    f = smooth((t - 5.1) / 1.47)
  rect(-W, 0, W * 2, 844, vertical(0, 813, '#6bddff', '#035488', '#001138', '#03112f'))
  for (let j = 0; j < 22; j++) {
    push(sin(j * 78) * W, 0, 1, 0.13 * sin(time + j * 7) + 0.14)
    alpha(0.18 + 0.1 * cos(time + j))
    path('M0 -100L-114 745H47Z', vertical(0, 690, '#d4fff8', '#a3f4ff00'))
    pop()
  }
  glow(0, 347, 309, '#1ff4ec91')
  for (let i = 0; i < 63; i++) {
    let s = 2 + 5.7 * (0.5 + sin(i * 3.4) * 0.5),
      x = W * sin(i * 745) + sin(time + i) * 17,
      y = 862 - ((i * 73.55 + time * (18 + s * 4)) % 876)
    oval(x, y, s, s, null, '#a9fff975', 1.1)
    oval(x - s * 0.5, y - s * 0.5, s * 0.29, s * 0.2, '#f0fffccc')
  }
  for (let j = 0; j < 7; j++) {
    let r = 24 + ((time * 0.44 + j / 7) % 1) * 333
    oval(0, 431 - 242 * k, r, r * 0.23, null, '#a5fff765', 1.3)
  }
  for (let i of [-1, 1]) {
    let a = t * 1.93 + i * 1.57,
      r = 161 - k * 131
    push()
    alpha(1 - k)
    koi(sin(a) * r, 370 + cos(a) * r, 0.92 + 0.26 * sin(a), -a, i, i < 0 ? '#ffb25e' : '#5ff3ff', time)
    pop()
  }
  if (k > 0) {
    moon(0, 235, 143)
    rayFan(time, 0, 272, '#b7f9ff', 0.86)
    push()
    alpha(k)
    const y = mix(712, 273, k) + sin(time * 1.42) * 5
    figure(9, mix(-32, 0, f), y, 1.05 + (1 - f) * 0.78, 0, t < 4.18 || blink(time + 1.85))
    if (f > 0.6) {
      let pulse = sin(time * 2.2)
      glow(0, y + 136, 61 + pulse * 14, '#b0ffffa0')
      for (let j = 0; j < 4; j++)
        sparkle(32 * sin(j * 1.57 + time), y + 136 + 32 * cos(j * 1.57 + time), 4 + pulse * 2, ivory)
    }
    pop()
  }
  waves(time, mix(693, 377, k) - sin(Math.PI * f) * 110 + f * 170, 1 + f * 0.65)
  if (f > 0) {
    for (let d of [-1, 1]) {
      push()
      alpha(f)
      const a = time * 0.53 + d * 1.6
      koi(
        131 * d + sin(a) * 32,
        459 + cos(a) * 35,
        0.78,
        -1.57 - d * 0.78 + sin(a) * 0.24,
        d,
        d > 0 ? '#4afaff' : '#ffb652',
        time,
      )
      pop()
    }
  }
  burst((t - 5.64) / 1.7, 0, 427, ivory, 80, 412)
  motes(time, '#c1ffff')
  shade('#c6fffd', 1 - abs(t - 5.83) * 3.5)
  haze(507)
}
// 연비. 추락한 깃 하나가 불새로 변하고, 날개가 해를 가른다.
function pinion(x, y, d, fold, t, color) {
  push(x, y, d, 0, 1)
  for (let j = 0; j < 11; j++) {
    let a = 0.42 + j * 0.129 + 0.53 * fold + 0.045 * sin(t * 3 + j * 0.21),
      s = (2.95 - j * 0.152) * (1 - fold * 0.4)
    plume(8 + j * 2, j * 6, s, a, color, j % 3 === 0 ? '#ffea90' : '#ff9d31')
  }
  for (let j = 0; j < 8; j++)
    plume(9, j * 7, 1.67 - j * 0.086, 0.71 + j * 0.154 + fold * 0.32, '#ee451d', brass)
  pop()
}
function phoenix(t, time) {
  const k = smooth((t - 1.74) / 1.45),
    f = smooth((t - 4.03) / 1.5)
  rect(-W, 0, W * 2, 845, vertical(0, 818, '#330a27', '#af1b36', '#ec4616', '#4e0626'))
  glow(0, 384, 406, '#ff8c24')
  if (k > 0) {
    push(0, 370 - 112 * k, 0.12 + k * 0.88)
    oval(0, 0, 176, 176, vertical(-178, 170, '#fffde1', '#ffcb46', '#ff6921'))
    for (let j = 0; j < 4; j++) oval(0, 0, 184 + j * 5, 184 + j * 5, null, brass, 1 + (j % 2))
    pop()
  }
  rayFan(time, 0, 309, brass, k)
  motes(time * 2, brass, 1)
  if (t < 2.36) {
    push()
    alpha(1 - k)
    plume(64 * sin(t * 3), 63 + clamp(t / 1.94) * 374, 1.16, 1.17 + cos(t * 4), '#e42f1a', '#fff8a8')
    pop()
  }
  burst((t - 1.72) / 1.89, 0, 402, brass, 88, 456)
  if (k > 0) {
    push(0, 493 - 143 * k, 0.34 + 0.57 * k + 0.39 * f, (1 - f) * 0.19 * sin(t * 2))
    for (let d of [-1, 1]) pinion(21 * d, -39, d, 0.28 + sin(t * 4) * 0.26 - 0.25 * f, time, '#c31230')
    if (f < 1) {
      push()
      alpha(1 - f)
      for (let j = -3; j <= 3; j++) plume(0, -20, 1.5 + 0.8 * cos(j), Math.PI + j * 0.35, '#e72022', brass)
      path(
        'M-56 -56Q-11 -45 -21 -127L-51 -178L-1 -147L37 -143L60 -123L20 -122Q9 -119 49 -50L4 45Z',
        vertical(-164, 26, ivory, brass, '#e92919'),
        ivory,
        2,
      )
      path('M-6 -139L12 -135L3 -130Z', ink)
      pop()
    }
    pop()
  }
  if (f > 0) {
    push()
    alpha(smooth(f * 3))
    figure(
      10,
      148 * (1 - f),
      268 + 108 * (1 - f) + sin(time * 2.2) * 3,
      1.08 + 0.38 * (1 - f),
      -0.23 * (1 - f) - 0.065,
      t < 5.26 || blink(time + 1.25),
    )
    pop()
    for (let i = 0; i < 11; i++) {
      let u = (time * 0.24 + i * 0.3) % 1,
        x = sin(i * 21.7 + time * 0.4) * (W + 60)
      push(x, 907 - 1010 * u, 1)
      alpha(0.83 * sin(u * 3.14))
      plume(0, 0, 0.25 + 0.15 * sin(time + i), time * 1.37 + i, '#ff4d13', brass)
      pop()
    }
  }
  for (let i = 0; i < 14; i++) {
    const p = (time * 0.33 + i * 0.074) % 1
    let x = sin(i * 718) * (W + 50),
      y = 854 - p * 313
    push(x, y, 1, sin(i + time) * 0.5)
    alpha(sin(p * 3.14) * 0.64)
    path(
      'M0 127Q-54 85 -8 18L-21 -58Q41 34 14 70L47 44L13 137',
      vertical(-53, 117, '#ffcc3c', '#ff3a11', '#ae071600'),
    )
    pop()
  }
  blossomRain(time * 2.6, 1.8, '#ffcb5f')
  shade('#ffdb86', 1 - abs(t - 4.68) * 2.35)
  haze(499)
}
// 무진. 빗속의 실루엣, 칼집처럼 좁은 시야에 비치는 눈, 사선 발도
function bolt(x, y, z, h, seed) {
  const r = rand(seed)
  let p = new Path2D()
  p.moveTo(x, y)
  for (let j = 1; j < 19; j++) {
    let a = j / 18,
      u = mix(x, z, a) + (r() - 0.5) * 70,
      v = mix(y, h, a)
    p.lineTo(u, v)
    if (j % 5 === 2) {
      p.lineTo(u + 60, v - 2)
      p.lineTo(u + 86, v + 39)
      p.moveTo(u, v)
    }
  }
  draw(p, null, '#916dff4a', 16)
  draw(p, null, '#cfbbff66', 6)
  draw(p, null, ivory, 2)
}
function storm(t, time) {
  const f = smooth((t - 5.03) / 0.92),
    u = smooth((t - 2.29) / 0.41) * (1 - smooth((t - 4.88) / 0.38))
  rect(-W, 0, W * 2, 844, vertical(0, 830, '#0c0a23', '#43378d', '#8975ea', '#251746', '#0a0e23'))
  push((1 - f) * 54 * sin(t * 1.65), 418, 1.55 - 0.55 * f, -0.14 * (1 - f))
  for (let j = -3; j <= 3; j++) {
    let b = j * 318
    rect(b - 10, -290, 20, 632, '#111332')
    rect(b - 17, -220, 34, 19, '#1e1c41')
    rect(b - 185, -261, 370, 14, ink)
    rect(b - 166, -205, 332, 8, ink)
  }
  pop()
  glow(0, 225, 252, '#ae8bff')
  const lightning = 1 - abs(((time * 1.03) % 1) - 0.27) * 6
  if (lightning > 0 || f > 0) {
    push()
    alpha(max(f * 0.68, lightning))
    bolt(-120, -30, 89, 468, floor(time * 11))
    bolt(108, -49, 189, 365, floor(time * 6 + 91))
    pop()
  }
  if (f < 1) {
    push(61 - 83 * smooth(t / 2.36), 326, 0.86, -0.082)
    C.filter = 'brightness(.13)'
    figure(11, 0, 0, 1)
    pop()
    shade('#050316', 0.49)
  }
  if (u > 0) {
    shade('#050316', u)
    push(0, 327, 1, -0.17)
    C.beginPath()
    C.rect(-W - 80, -83 * u, W * 2 + 160, 166 * u)
    C.clip()
    rect(-W - 80, -90, W * 2 + 160, 190, '#b299ff')
    figure(11, 132 - 87 * (t - 2.22), -22, 3.6, 0.04)
    pop()
  }
  if (f > 0) {
    push()
    alpha(f)
    let shake = 14 * (1 - f) * sin(t * 103)
    const pose = smooth((t - 5.8) / 2.45)
    figure(
      11,
      -29 + (1 - f) * 203,
      272 + shake,
      1.13 + (1 - f) * 0.45 + (1 - pose) * 0.32,
      0.12 * f + 0.28 * (1 - f) - 0.28 * (1 - pose),
      blink(time + 1.34),
    )
    pop()
  }
  for (let j = 0; j < 147; j++) {
    const x = W * sin(73 * j),
      y = ((time * (501 + (j % 12) * 29) + j * 71) % 990) - 100
    push(x, y, 1, 0.29)
    alpha(0.15 + (0.29 * (j % 4)) / 4)
    rect(0, 0, 0.9, 15 + (j % 37), '#dddafa')
    pop()
  }
  for (let j = 0; j < 3; j++) {
    let p = clamp((t - 4.42 - j * 0.36) * 1.58)
    if (p > 0 && p < 1) {
      push(0, 317 + 38 * j, 1, [-0.52, 0.73, -0.32][j])
      glow(0, 0, 772, '#bea6ff', sin(p * Math.PI) * 0.16)
      rect(-900, -5, 1800 * p * 2, 11 * sin(p * Math.PI), ivory)
      pop()
    }
  }
  if (f > 0) {
    motes(time * 1.76, '#d6baff')
    if (t > 7.9) {
      const k = clamp((time - 7.9) % 3.6),
        x = -36 + k * 216,
        y = 466 - k * 67
      glow(x, y, 37, '#c894ffb0')
      sparkle(x, y, 42 * sin(k * 3.14))
    }
  }
  burst((t - 5.4) / 1.66, 0, 347, '#caa5ff', 109, 523)
  shade('#ede8ff', 1 - abs(t - 5.37) * 3)
  haze()
}
function spiritScene(id, elapsed, len, rest, time) {
  const hero = cast[id],
    t = rest ? len : elapsed
  if (hero.rank < 5) ordinary(hero, t, len, rest, time)
  else {
    if (id === 9) ocean(t, time)
    else if (id === 10) phoenix(t, time)
    else storm(t, time)
    shade(hero.light, 1 - t * 2)
  }
  if (!rest && len - t < 0.12) shade('#090e23', 0.3 * (1 - (len - t) / 0.12))
}
