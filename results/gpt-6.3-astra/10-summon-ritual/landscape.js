'use strict'
// 그림 좌표는 화면 중앙이 x = 0, 위쪽이 y = 0인 높이 844의 공간이다.
const TAU = Math.PI * 2,
  { sin, cos, pow, abs, sqrt, min, max, floor } = Math
const clamp = (x, a = 0, b = 1) => min(b, max(a, x))
const mix = (a, b, k) => a + (b - a) * k
function smooth(x) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
function rand(seed = 8231) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
const screenCanvas = document.querySelector('#scene'),
  screenCtx = screenCanvas.getContext('2d', { alpha: false })
let C = screenCtx,
  W = 195,
  S = 1,
  D = 1,
  sky,
  lantern,
  front,
  glints = [],
  petals = [],
  boats = []
function layer(w, h, d, paint, x = 0, y = 0) {
  const a = document.createElement('canvas'),
    old = C
  a.width = Math.ceil(w * d)
  a.height = Math.ceil(h * d)
  C = a.getContext('2d')
  C.scale(d, d)
  C.translate(x, y)
  paint()
  C = old
  return a
}
function push(x = 0, y = 0, s = 1, angle = 0, sy = s) {
  C.save()
  C.translate(x, y)
  if (angle) C.rotate(angle)
  C.scale(s, sy)
}
function pop() {
  C.restore()
}
function alpha(v) {
  C.globalAlpha *= clamp(v)
}
function rect(x, y, w, h, f) {
  C.fillStyle = f
  C.fillRect(x, y, w, h)
}
function draw(p, f, l, w = 1) {
  if (f) {
    C.fillStyle = f
    C.fill(p)
  }
  if (l) {
    C.lineWidth = w
    C.strokeStyle = l
    C.stroke(p)
  }
}
function path(p, f, l, w) {
  draw(new Path2D(p), f, l, w)
}
function line(p, l, w = 1) {
  path(p, null, l, w)
}
function oval(x, y, rx, ry, f, l, w = 1, rot = 0) {
  const p = new Path2D()
  p.ellipse(x, y, rx, ry, rot, 0, TAU)
  draw(p, f, l, w)
}
function stops(g, cols) {
  cols.forEach((v, i) => (Array.isArray(v) ? g.addColorStop(...v) : g.addColorStop(i / (cols.length - 1), v)))
  return g
}
function linear(x, y, u, v, ...cols) {
  return stops(C.createLinearGradient(x, y, u, v), cols)
}
function vertical(y, h, ...cols) {
  return linear(0, y, 0, h, ...cols)
}
function glow(x, y, r, c, sy = 1) {
  push(x, y, 1, 0, sy)
  rect(-r, -r, r * 2, r * 2, stops(C.createRadialGradient(0, 0, 0, 0, 0, r), [c, c.slice(0, 7) + '00']))
  pop()
}
function sparkle(x, y, r, c = '#fff1b4') {
  push(x, y, r)
  path('M0 -1Q.04 -.07 .62 0Q.04 .07 0 1Q-.04 .07 -.62 0Q-.04 -.07 0 -1', c)
  pop()
}
function texture(w, h, seed, level) {
  // 한 번 생성한 입자를 그림 레이어에 구워 매 프레임 픽셀을 읽지 않는다.
  const r = rand(seed),
    a = C.getImageData(0, 0, w, h),
    p = a.data
  for (let i = 0; i < p.length; i += 4) {
    let n = (r() - 0.5) * level
    p[i] += n
    p[i + 1] += n
    p[i + 2] += n
  }
  C.putImageData(a, 0, 0)
}
function moon(x, y, r) {
  glow(x, y, r * 3.7, '#97e8ff82')
  glow(x, y, r * 1.7, '#ffefbca8')
  oval(x, y, r, r, vertical(y - r, y + r, '#fffff0', '#fff8cc', '#ffd897'))
  const random = rand(802)
  push()
  C.beginPath()
  C.arc(x, y, r, 0, TAU)
  C.clip()
  for (let i = 0; i < 190; i++) {
    let u = random() * 2 - 1,
      v = random() * 2 - 1
    if (u * u + v * v > 0.44)
      oval(x + u * r, y + v * r, random() * r * 0.24, 0.1 * r, '#ef9b5111', null, 1, u * 10)
  }
  pop()
  for (let n of [1.08, 1.13, 1.38]) oval(x, y, r * n, r * n, null, '#fff1bc57', 0.55)
}
function cloud(x, y, s, col, r) {
  push(x, y, s)
  for (let j = 0; j < 6; j++) {
    let u = r() * 125 - 30,
      v = r() * 16
    push(u, v, r() * 0.85 + 0.35)
    path(
      'M-110 0Q-82 0 -55 -3C-38 -5 -26 -20 -5 -12Q6 -8 16 -10C46 -13 26 -1 104 -3Q38 0 14 0Q-8 5 -110 0',
      col,
    )
    pop()
  }
  pop()
}
function ridge(y, base, n, color, r) {
  let pts = [],
    height = 0
  for (let i = -W - 12; i < W + 15; i += 2) {
    const xp = i + 145 * n,
      amp = min(1, (abs(i) / 175) ** 0.8 + 0.18)
    height = height * 0.93 + (r() - 0.5) * 5
    const top =
      y -
      amp *
        (base * (0.68 + 0.26 * sin(xp / 42) + 0.23 * sin(xp / 21) + 0.1 * sin(xp / 9) + 0.05 * cos(xp / 5)) +
          height)
    pts.push([i, top])
  }
  const p = new Path2D()
  p.moveTo(-W - 10, 501)
  for (let [x, y] of pts) p.lineTo(x, y)
  p.lineTo(W + 15, 501)
  p.closePath()
  draw(p, vertical(y - base * 1.3, 493, color, '#71b7be'))
  for (let [x, t] of pts) {
    if (r() < 0.3) {
      let h = r() * base * 0.32
      path('M' + x + ' ' + t + 'l-6 ' + h + ' 2 12 2 -8z', '#cfefe813')
    }
    if (n > 1 && r() < 0.3) pine(x, t + 3, 0.03 + r() * 0.17, color, r)
  }
}
function pine(x, y, s, c, r) {
  push(x, y, s)
  path('M-2 2L0 -65 2 1Z', c)
  for (let j = 0; j < 10; j++) {
    let h = -61 + j * 5,
      w = (j + 1) * 1.47 + r() * 4
    path(
      'M0 ' + (h - 6) + 'Q' + -w / 2 + ' ' + (h + 3) + ' ' + -w + ' ' + (h + 7) + 'l' + w + ' -2 ' + w + ' 3z',
      c,
    )
  }
  pop()
}
function tower(x, y, s, tiers, r) {
  push(x, y, s)
  let dark = '#101c36',
    gold = '#ebb05b'
  rect(-28, -30, 56, 30, dark)
  for (let k = 0; k < tiers; k++) {
    push(0, -k * 26, 1 - 0.085 * k)
    rect(-27, -25, 54, 27, '#282038')
    glow(0, -13, 56, '#ff975a67', 0.65)
    for (let j = -23; j <= 23; j += 7) {
      rect(j, -17, 5, 12, r() < 0.3 ? '#dc7740' : '#ffc265')
      rect(j + 2, -17, 1, 12, '#96442a')
    }
    rect(-31, -5, 62, 4, dark)
    rect(-33, -8, 66, 1, gold)
    for (let j = -32; j <= 32; j += 4) rect(j, -8, 1, 5, dark)
    for (let d of [-1, 1]) {
      push(0, 0, d, 0, 1)
      path('M-1 -19H34L46 -28Q25 -21 6 -41L0 -43Z', dark)
      path('M0 -42Q27 -27 41 -30L49 -35Q46 -26 34 -24L0 -22', '#152844')
      line('M0 -42Q27 -27 42 -30L49 -35M4 -28L44 -29', '#497995', 1.3)
      line('M0 -21L34 -23L44 -27', '#e68c4b', 0.85)
      rect(37, -23, 1, 7, dark)
      glow(37, -16, 10, '#ff804cb5')
      oval(37, -16, 2.2, 3.2, '#ffb055')
      pop()
    }
    pop()
  }
  const top = -(tiers - 1) * 26 - 38 * (1 - 0.085 * (tiers - 1))
  push(0, top, 0.74)
  path('M-5 2L0 -28 5 2Z', dark)
  oval(0, -6, 4, 5, dark)
  oval(0, -16, 2, 2, gold)
  pop()
  pop()
}
function shore(side, r) {
  push(0, 0, side, 0, 1)
  const bx = 136 + (side > 0 ? 38 : 0),
    far = max(W, 300)
  let h = side > 0 ? 462 : 441
  if (side > 0) {
    tower(100, 483, 0.39, 3, r)
    tower(125, 483, 0.28, 2, r)
  }
  tower(bx, h, 0.97, side > 0 ? 3 : 5, r)
  tower(bx + 71, h - 23, 0.55, 4, r)
  for (let x = bx + 117; x < far + 100; x += 50 + r() * 80)
    tower(x, h - 25 - r() * 48, 0.4 + r() * 0.7, 2 + floor(r() * 4), r)
  for (let i = 0; i < 26; i++) {
    let x = bx + r() * (far - bx + 100) - 32,
      y = h + 17 - r() * 27 - min((x - bx) * 0.39, 66)
    pine(x, y, 0.4 + r() * 0.87, '#112b41', r)
  }
  let p = new Path2D()
  p.moveTo(49, 494)
  for (let x = 55; x <= far + 8; x += 4) {
    let y =
      494 -
      min(1, (x - 53) / (bx - 52)) * (495 - h) -
      max(0, min(x - bx, 140) * 0.42) +
      sin(x / 9) * 6 -
      r() * 6
    p.lineTo(x, y)
    if (r() > 0.62) pine(x, y + 8, 0.16 + r() * 0.5, '#0e2336', r)
  }
  p.lineTo(far + 8, 498)
  p.closePath()
  draw(p, vertical(380, 498, '#0e2336', '#153651', '#255267'))
  for (let x = 80; x < W + 20; x += r() * 29 + 14) {
    let y = 490 - r() * 10
    tower(x, y, 0.3 + r() * 0.3, 1, r)
    if (r() > 0.6) pine(x - 20, 493, 0.9, '#0b233c', r)
  }
  for (let i = 0; i < 110; i++) {
    let x = r() * (far - 66) + 66
    oval(x, 490 + r() * 6, r() * 22 + 4, r() * 4 + 1, '#102942')
  }
  for (let i = 0; i < 44; i++) {
    let x = r() * (far - 75) + 75,
      y = r() * 12 + 481
    glow(x, y, 9, '#ffa23583')
    oval(x, y, 1.2, 0.9, '#ffe294')
  }
  pop()
}
function scenery() {
  const r = rand(17)
  rect(
    -W,
    0,
    W * 2,
    844,
    vertical(0, 502, '#060e27', [0.31, '#122655'], [0.58, '#305a91'], [0.81, '#65b4c6'], '#ffc996'),
  )
  glow(0, 334, 360, '#67dce032')
  for (let i = 0; i < W * 1.45; i++) {
    let x = (r() - 0.5) * 2 * W,
      y = r() * 377,
      g = r() * 1
    oval(x, y, g, g, r() < 0.7 ? '#f9e5b78e' : '#b6eaff8a')
    if (i % 17 === 0) {
      glow(x, y, 8, '#ffebac4a')
      sparkle(x, y, 2 + r() * 4)
    }
  }
  moon(0, 279, 66)
  for (let i = 0; i < W * 0.041; i++) {
    let x = (r() - 0.5) * 2 * W,
      y = 193 + r() * 150
    if (abs(x) > 62 || y > 310) cloud(x, y, r() * 0.8 + 0.15, '#9cdaff13', r)
  }
  cloud(55, 310, 0.73, '#fff4cf60', r)
  cloud(-56, 328, 0.64, '#e5f2e987', r)
  for (let j = 0; j < 5; j++) {
    let x = -110 + j * 13,
      y = 273 - j * 3 + sin(j * 1.5) * 8
    push(x, y, 1 - j * 0.08, -0.3)
    path('M-7 -4Q-2 -4 0 0Q2 -2 7 -1Q1 -1 0 2Z', '#1e3354')
    pop()
  }
  ridge(457, 113, 0, '#36628a', r)
  ridge(485, 104, 1, '#20527c', r)
  glow(0, 442, 235, '#cefaf65e', 0.19)
  ridge(493, 75, 2, '#173a5e', r)
  for (let j = 0; j < 6; j++) cloud((r() - 0.5) * 360, 435 + r() * 40, 0.65, '#b5ecea24', r)
  shore(-1, r)
  shore(1, r)
  const shoreY = 496,
    water = vertical(495, 844, '#407592', [0.23, '#1b4562'], [0.58, '#0c1d3c'], '#040d24')
  rect(-W, shoreY, W * 2, 350, water)
  // 수면에 비친 산과 누각
  const surface = C.canvas,
    px = surface.width / (W * 2)
  for (let i = 0; i < 215; i++) {
    push()
    alpha(0.64 * (1 - i / 215))
    let offset = (r() - 0.5) * (5 + i * 0.4)
    C.drawImage(surface, 0, (495 - i) * px, surface.width, max(1, px), -W + offset, 496 + i, W * 2, 1.2)
    pop()
  }
  glow(0, 505, 185, '#fcac7775', 1.05)
  for (let i = 0; i < 3400 + W * 2; i++) {
    let dist = pow(r(), 1.8),
      x = (r() - 0.5) * (W * 2 + 40),
      y = 496 + dist * 299,
      len = r() * (3 + dist * 46)
    const shine = abs(x) < (16 + dist * 101) * r() || abs(abs(x) - 139) < (12 + dist * 50) * r()
    push()
    alpha((1 - dist) * (0.14 + r() * 0.67))
    oval(
      x,
      y,
      len,
      r() * 0.8 + 0.15,
      shine ? (r() > 0.35 ? '#ffa54f' : '#ffe9ac') : r() < 0.5 ? '#71b6dc52' : '#06132c99',
    )
    pop()
  }
  glow(0, 558, 93, '#ff783b92', 1.15)
  for (let i = 0; i < 270; i++) {
    let x = (r() - 0.5) * 78,
      y = 505 + r() * 128
    oval(x, y, r() * 12 + 1, 0.26 + r() * 0.6, r() > 0.54 ? '#ffe19287' : '#ff7e3da1')
  }
  rect(-W, 565, W * 2, 280, vertical(565, 844, '#03092300', '#050e2455', '#03091ae6'))
  texture(C.canvas.width, C.canvas.height, 11, 8)
}
function flower(x, y, s, r) {
  push(x, y, s, r() * 6)
  const tones = [
    ['#9e2548', '#f2576a', '#ffaba0'],
    ['#6a1941', '#d23859', '#f8818e'],
    ['#842444', '#fa7c83', '#ffd1b2'],
    ['#440f36', '#98234b', '#d9506c'],
  ][floor(r() * 4)]
  for (let k = 0; k < 5; k++) {
    C.rotate(1.257)
    path('M0 0C-9 -4 -8 -13 -3 -14L0 -12L2 -14Q11 -11 0 0', vertical(0, -14, ...tones))
    line('M0 0Q-2 -4 -1 -9M0 0L3 -7', '#ffdbb960', 0.7)
  }
  for (let j = 0; j < 7; j++) oval(r() * 7 - 3.5, r() * 7 - 3.5, 0.75, 0.75, '#ffe399')
  pop()
}
function bough(x, y, s, rot, sy, seed) {
  let r = rand(seed)
  function grow(len, w, n) {
    let bend = r() * 28 - 14
    path(
      'M0 ' +
        -w +
        ' Q' +
        len * 0.55 +
        ' ' +
        (bend - w * 0.9) +
        ' ' +
        len +
        ' ' +
        (bend - w * 0.6) +
        'L' +
        len +
        ' ' +
        (bend + w * 0.45) +
        'Q' +
        len * 0.5 +
        ' ' +
        (bend + w * 0.68) +
        ' 0 ' +
        w +
        'Z',
      '#0b1025',
      '#140d24',
      0.6,
    )
    line(
      'M0 ' + w + 'Q' + len * 0.5 + ' ' + (bend + w * 0.7) + ' ' + len + ' ' + (bend + w * 0.46),
      '#743044',
      w * 0.16,
    )
    if (n > 0) {
      push(len - 1, bend, 1, r() * 0.94 - 0.47)
      grow(len * (0.66 + r() * 0.2), w * 0.63, n - 1)
      pop()
      push(len * 0.59, bend * 0.7, 1, (r() > 0.5 ? 1 : -1) * (0.4 + r() * 0.75))
      grow(len * 0.62, w * 0.51, n - 1)
      pop()
    }
    if (n <= 2) {
      for (let k = 0; k < 5; k++) {
        let u = r() * len,
          v = r() * 32 - 13 + bend * 0.56
        push(u, v, 0.42 + r() * 0.76, r() * 5)
        path('M0 0Q-5 -14 0 -24Q11 -12 0 0', r() < 0.5 ? '#781938' : '#361333')
        pop()
      }
      for (let k = 0; k < 5; k++) flower(r() * len, (r() - 0.5) * 25 + bend * 0.83, 0.24 + r() * 0.56, r)
    }
  }
  push(x, y, s, rot, sy)
  grow(78, 12, 5)
  pop()
}
function foreground() {
  const edge = W,
    m = clamp(W / 370, 0.66, 1.58)
  if (W > 490) {
    bough(W + 18, 50, -1.9, 0.22, 1.9, 128)
    bough(-W - 23, 45, 1.58, 0.54, 1.58, 68)
  }
  bough(edge + 48, 171, -m, 0.5, m, 1)
  bough(edge + 32, 155, -m, -0.59, m, 61)
  bough(-edge - 46, 218, m * 0.91, -0.72, m * 0.91, 219)
  bough(-edge - 44, 197, m * 0.63, 0.41, m * 0.63, 301)
  for (let d of [-1, 1]) {
    let r = rand(344 + d)
    for (let j = 0; j < 60; j++) {
      push((edge - 24 + r() * 126) * d, 862, r() * 1.2 + 0.3, -d * 0.4 + r() * 0.98 - 0.49)
      path('M0 0Q-10 -130 25 -232Q5 -146 0 0', r() < 0.55 ? '#050b20' : '#0b1832')
      pop()
    }
  }
  bough(-edge - 61, 723, 1.1 * m, -0.61, 1.1 * m, 645)
  bough(edge + 103, 723, -m * 1.16, 0.35, m * 1.16, 35)
  bough(-edge - 25, 792, m * 1.34, 0.51, m * 1.34, 17)
  bough(edge + 36, 785, -m * 1.38, -0.54, m * 1.38, 487)
  rect(-W, 0, W * 2, 135, vertical(0, 135, '#03091ed4', '#03091e00'))
  rect(-W, 600, W * 2, 244, vertical(600, 844, '#040b2000', '#03091da8'))
}
function buildScene() {
  S = innerHeight / 844
  W = (innerWidth / S) * 0.5
  D = min(2.6, devicePixelRatio * S, sqrt(4600000 / (2 * W * 844)))
  screenCanvas.width = Math.ceil(2 * W * D)
  screenCanvas.height = Math.ceil(844 * D)
  screenCtx.setTransform(D, 0, 0, D, screenCanvas.width * 0.5, 0)
  sky = layer(W * 2, 844, D, scenery, W)
  front = layer(W * 2, 844, D, foreground, W)
  lantern = layer(250, 280, 3, paintLantern, 125, 129)
  const r = rand(957)
  glints = Array.from({ length: floor(55 + W * 0.15) }, () => [
    r() * 2 * W - W,
    r() * 670,
    r() * 1.55 + 0.5,
    r() * TAU,
  ])
  petals = Array.from({ length: floor(15 + W * 0.073) }, () => [
    r() * 2 * W - W,
    r() * 900,
    r() * 0.65 + 0.32,
    r() * TAU,
  ])
  boats = [
    [-111, 302, 1.09],
    [117, 234, 0.68],
    [156, 335, 1.1],
    [-100, 372, 0.45],
    [100, 391, 0.51],
    [-171, 520, 0.6],
    [152, 535, 0.57],
    [-116, 568, 0.37],
    [72, 472, 0.18],
    [-93, 457, 0.28],
    [88, 318, 0.25],
    [-90, 240, 0.26],
  ]
  for (let i = 0; i < (W - 180) / 12; i++)
    boats.push([(r() > 0.5 ? 1 : -1) * (210 + r() * (W - 200)), r() * 455 + 105, r() ** 2 * 1.6 + 0.29])
}
function floatLamp(x, y, s, a) {
  push(x, y, s, a)
  glow(0, 0, 39, '#ff813c57')
  glow(0, -3, 21, '#ff8d2ead')
  path('M-9 -11Q0 -15 9 -11L6 9Q0 11 -6 9Z', vertical(-12, 10, '#e64923', '#ff9942', '#fff4ad'), '#ffb33f', 0.5)
  line('M-6 -12L-4 8M6 -12L4 8', '#ffa34a', 0.8)
  oval(0, 9, 6, 1.45, '#fffbc1', '#f88326', 1)
  pop()
}
function night(t, zoom = 0) {
  push(0, 360, 1 + zoom * 0.17)
  C.translate(0, -360)
  C.drawImage(sky, -W, 0, W * 2, 844)
  for (let [x, y, s] of boats) {
    let h = y + 11 * sin(t * 0.22 + x),
      u = x + sin(t * 0.29 + y) * 6
    floatLamp(u, h, s, 0.15 * sin(0.45 * t + y))
    if (h > 498) {
      glow(u, h + 21, 21, '#ff763093', 1.45)
      for (let j = 0; j < 9; j++)
        oval(u + 3 * sin(j * 3 + t * 2), h + 15 + j * 3, 6 + 4 * sin(j * 3.5 + t * 3), 0.7, '#ffd2738a')
    }
  }
  for (let [x, y, s, k] of glints) {
    push()
    alpha(0.51 + 0.4 * sin(k + t * 1.6))
    let u = x + sin(t * 0.31 + k) * 13,
      v = (y + 710 - ((t * (3 + 2 * s)) % 710)) % 710
    glow(u, v, s * 4, '#ffb24470')
    oval(u, v, s * 0.68, s * 0.68, '#ffdf8b')
    if (k < 1) sparkle(u, v, s * 4)
    pop()
  }
  for (let i = 0; i < 53; i++) {
    let y = 551 + i * 1.87,
      x = sin(i * 11.22) * 100
    push()
    alpha(0.25 + 0.24 * sin(t * 2 + i))
    oval(x + 7 * cos(t + i), y, 5 * sin(i * 53 + t) * 0.5 + 4, 0.46, '#ffe69b')
    pop()
  }
  C.drawImage(front, -W, 0, W * 2, 844)
  pop()
}
function blossomRain(t, density = 1, c = '#ff8d96') {
  for (let [x, y, s, k] of petals) {
    let v = ((y + t * (14 + 20 * s)) % 910) - 30,
      u = x + 46 * sin(v * 0.013 + k) + 10 * cos(t * 0.22 + k)
    if (abs(u) < 95 && v < 225 && density === 1) continue
    push(
      u,
      v,
      s * (0.78 + 0.28 * sin(t + k)) * density,
      2 * sin(k + t * 0.8),
      s * (0.18 + 0.8 * abs(sin(t * 1.44 + k))) * density,
    )
    alpha(0.42 + s * 0.45)
    path('M-8 0Q-1 -6 7 -2L5 0L7 .6Q1 5 -8 0', c)
    pop()
  }
}
function paintLantern() {
  const rim = vertical(-104, -80, '#ffec92', '#b85415', '#592024', '#f9a437', '#7d2014')
  const gold = linear(
    -85,
    0,
    85,
    2,
    '#aa4117',
    '#ffe393',
    '#ff9c29',
    '#ffefae',
    '#f6a339',
    '#fffb9d',
    '#cb6221',
  )
  const panel = 'M-86 -81L-58 -99Q0 -107 58 -99L86 -81L63 77L39 94Q0 100 -39 94L-63 77Z'
  path(
    panel,
    vertical(-99, 95, '#96102a', '#ec291f', '#ff651b', '#ffce46', '#fffeb3', '#ffad26'),
    '#ffb62d',
    2.5,
  )
  push()
  C.clip(new Path2D(panel))
  for (let d of [-1, 1]) {
    push(0, 0, d, 0, 1)
    path('M55 -98L90 -85L65 87L38 99Z', linear(34, 0, 86, -3, '#ffc64060', '#e53215ba', '#c71128'))
    line('M55 -98L38 99M80 -85L58 81', '#b827127a', 1.8)
    line('M53 -98L36 99M78 -85L56 81', '#ffcd568c', 1.4)
    for (let j = 0; j < 6; j++) line('M' + 9 * j + ' -99L' + 6.25 * j + ' 99', '#ffbd731f', 1)
    pop()
  }
  glow(0, 25, 88, '#ffed61f5')
  glow(0, 57, 65, '#fffadbeb')
  let r = rand(728)
  for (let i = 0; i < 5800; i++)
    rect(r() * 176 - 88, r() * 208 - 105, 0.55 + r(), 0.16 + r() * 0.7, r() < 0.53 ? '#ffe38934' : '#99200e18')
  for (let k = -89; k < 93; k += 4) line('M-89 ' + (k - 2) + 'q89 7 178 0', '#9a2d1c19', 0.65)
  // 연꽃이 새겨진 둥근 창
  glow(0, -1, 46, '#fff99498')
  oval(0, -2, 34, 37, null, '#fff49e', 1.1)
  oval(0, -2, 31.5, 34.5, null, '#ffef84', 0.55)
  for (let d of [-1, 1]) {
    push(0, -3, d, 0, 1)
    path(
      'M0 18Q-7 9 -1 -14L0 -23Q12 -5 0 18 M1 19Q12 4 11 -12Q25 6 1 19M4 19Q19 11 21 -2L27 -6Q26 14 4 19M3 21Q19 19 23 12L26 16Q20 23 3 21',
      '#ffffd4',
    )
    path('M0 -41l-4 -6 4 -7 4 7zM0 37l-4 6 4 6 4-6Z', '#ffea84')
    //  구름 무늬
    for (let y of [-49, 53]) {
      push(0, y, 0.77, 0, y < 0 ? 0.77 : -0.77)
      line(
        'M7 0H23Q34 0 34 -7Q34 -12 28 -12Q23 -12 23 -8Q23 -5 29 -6M32 -15Q44 -22 48 -12Q50 -7 46 -3H63M39 4H56Q65 4 65 12Q65 17 60 16Q57 15 60 11M49 9H26Q15 9 15 15',
        '#ffe474',
        1.25,
      )
      pop()
    }
    pop()
  }
  pop()
  path('M-89 -85L-57 -102Q0 -110 57 -102L89 -85L87 -75L54 -90Q0 -96 -54 -90L-87 -75Z', rim, gold, 1.6)
  line('M-86 -79L-54 -95Q0 -101 54 -95L86 -79', gold, 1.4)
  path(
    'M-65 72L-38 85Q0 90 38 85L65 72L64 81L39 97Q0 105 -39 97L-64 81Z',
    vertical(72, 102, '#7b2119', '#f28a23', '#9e2d19', '#4a1720'),
    gold,
    1.7,
  )
  oval(0, 99, 35, 4, '#fff898', gold, 1.5)
  glow(0, 101, 44, '#ffd33194', 0.36)
  for (let d of [-1, 1]) {
    push(0, 0, d, 0, 1)
    line('M56 -96L39 91M84 -81L62 77', gold, 1.6)
    for (let [x, y] of [
      [56, -97],
      [86, -80],
      [39, 91],
      [62, 78],
    ]) {
      push(x, y)
      path('M0 -8L6 -1L0 9L-6 0Z', '#a63212', '#ffbc49', 1.2)
      oval(0, 0, 2, 2.4, '#fff6a1')
      pop()
    }
    for (let i = 0; i < 7; i++) {
      let x = i * 7 + 4
      line('M' + x + ' ' + (-87 - (49 - x) * 0.055) + 'l-3 4 3 4 3 -4z', '#ffcf53', 0.95)
    }
    line('M38 88L41 99Q46 107 53 99L64 80M38 91Q22 122 0 105', '#ffc34c', 1.2)
    for (let i = 0; i < 5; i++) oval(7 + i * 6, 107 + 2 * sin(i * 0.9), 1.6, 1.6, '#fff589')
    pop()
  }
  texture(C.canvas.width, C.canvas.height, 775, 10)
}
function lampAt(t, y, s, flight = 0, tint = '#ffaf37') {
  push(0, y, s, 0.025 * sin(t * 1.28))
  glow(0, 15, 173, '#ff832442')
  glow(0, 28, 117, tint + '58')
  for (let d of [-1, 1]) {
    push(0, 0, d, 0, 1)
    const wave = sin(t * 2 + d)
    push(63, 69, 1, wave * 0.07 - 0.1)
    const ribbon =
      'M0 0C8 44 44 ' + (39 + wave * 16) + ' 52 69Q36 49 24 49C18 46 7 37 1 33Q13 57 -2 76Q3 62 -1 45Q-6 11 0 0'
    path(ribbon, vertical(0, 76, '#951729', '#fc4322', '#9c1125'), '#ff7a2c', 0.6)
    line('M0 0Q2 22 -5 35L-5 55', '#ffc964', 1)
    oval(-5, 33, 3.5, 4, '#d93c23', '#ffce59', 1.2)
    oval(-5, 40, 2, 2, '#fff5a8')
    path('M-5 44Q-10 56 -10 74Q-5 73 -1 79Q3 53 -5 44', '#ca2432')
    line('M-5 44L-7 72M-4 45L-2 77', '#ff8240', 0.8)
    pop()
    pop()
  }
  C.drawImage(lantern, -125, -129, 250, 280)
  glow(0, 40, 71 + 5 * sin(4 * t), '#fffba153')
  glow(0, 99, 26, '#ffdd7bb3', 0.58)
  for (let i = 0; i < 25; i++) {
    let k = (t * 0.21 + i * 0.677) % 1
    push()
    alpha(sin(k * Math.PI))
    sparkle(sin(i * 3.82 + k * 2) * 107, 123 - k * 246, 1.6 + 4 * (i % 4 === 0), '#ffef99')
    pop()
  }
  if (flight > 0)
    glow(
      0,
      0,
      144,
      tint +
        Math.floor(clamp(flight) * 200)
          .toString(16)
          .padStart(2, '0'),
    )
  pop()
}
