'use strict'
// 인물마다 머리, 옷깃, 장신구와 무기를 별도 패스로 그린다.
const ink = '#171327',
  edge = '#40213a',
  ivory = '#fff4d3',
  brass = '#ffce70'
const hairColors = [
  ['#f68571', '#96324d', '#391c36'],
  ['#658baa', '#26395b', '#0b1933'],
  ['#ffdf87', '#bd5a2c', '#502839'],
  ['#605173', '#292241', '#120e23'],
  ['#9c74cd', '#533574', '#1c1436'],
  ['#fff6db', '#ffcacc', '#ad4269'],
  ['#63ab90', '#164357', '#151d38'],
  ['#fff6d6', '#cde3ed', '#556592'],
  ['#b99afa', '#6b42a3', '#271956'],
  ['#fffef0', '#b4f5ff', '#427fb4'],
  ['#ff993b', '#e42b32', '#590e39'],
  ['#baa3f8', '#524380', '#151026'],
]
const portraitCache = new Map()
let closedEyes = false
function gem(x, y, s, c) {
  push(x, y, s)
  path('M0 -11L7 0 0 11 -7 0Z', c, '#ffdd8e', 1.35)
  path('M0 -9L1 0 -5 0Z', '#fff9daca')
  path('M0 8L1 0 5 0Z', '#39114366')
  pop()
}
function plume(x, y, s, a, color, light) {
  push(x, y, s, a)
  path(
    'M0 6Q-11 -20 -15 -44L-8 -41Q-18 -55 -10 -89L-5 -82Q-7 -105 0 -132Q7 -112 12 -82L6 -74L13 -77Q18 -50 8 -39L13 -39Q11 -15 0 6Z',
    vertical(-130, 0, light, color, ink),
    color,
    1,
  )
  line('M0 -3L0 -115M0 -52L-10 -74M0 -38L10 -60M0 -68L8 -90', light, 1.6)
  pop()
}
function ribbon(d, l, h, col, trim) {
  push(0, h, d, 0, 1)
  push(0, 0, l)
  path('M0 0C92 66 143 -58 254 4C141 -33 126 101 0 36Z', vertical(-22, 66, col, ink), trim, 1)
  line('M16 31C129 81 146 -44 245 1', trim, 2)
  pop()
  pop()
}
function longHair(id, a, b, c) {
  const r = rand(id * 831)
  let n = 7
  for (let d of [-1, 1]) {
    push(0, 0, d, 0, 1)
    for (let j = 0; j < n; j++) {
      const x = 78 + r() * 100,
        u = x + (r() - 0.4) * 138,
        y = 158 + r() * 204
      const p =
        'M0 -68C97 -91 63 48 ' +
        x +
        ' ' +
        115 +
        'Q' +
        u +
        ' ' +
        (y - 36) +
        ' ' +
        (x + 20) +
        ' ' +
        y +
        'C' +
        (u + 12) +
        ' ' +
        (y - 65) +
        ' ' +
        x * 0.6 +
        ' 89 21 54Z'
      path(p, linear(0, 0, x, y, c, b, c), j % 2 ? a : c, 1.4)
      line('M38 -56Q58 19 ' + x + ' ' + 128, a, 0.66)
    }
    pop()
  }
}
function hairBack(id, a, b, c) {
  if ([4, 5, 7, 8, 9].includes(id)) longHair(id, a, b, c)
  if (id === 10) {
    for (let d of [-1, 1]) {
      push(0, 0, d, 0, 1)
      for (let i = 0; i < 6; i++) {
        push(0, 0, 1, 0.16 * i)
        path(
          'M-10 -51C92 -93 111 52 185 11Q210 -4 219 -74Q234 42 157 69Q225 60 246 -23Q221 117 90 92L22 46Z',
          linear(31, -50, 167, 65, a, b, c),
          a,
          1.6,
        )
        line('M36 -47C95 -41 87 37 157 33Q191 34 210 7', a, 1.6)
        pop()
      }
      pop()
    }
  }
  if (id === 6 || id === 11) {
    push(-22, -52, 1, -0.36)
    path(
      'M0 6Q-39 -101 -102 -63C-139 -44 -155 27 -216 -5C-161 47 -132 12 -96 -1Q-117 30 -156 52Q-96 49 -80 21L-88 48Q-39 34 -44 -4Z',
      vertical(-65, 47, a, b, c),
      ink,
      2,
    )
    line('M-13 -6Q-62 -89 -120 -21Q-164 16 -195 7', a, 2)
    pop()
  }
  if (id === 0 || id === 8 || id === 4)
    for (let d of [-1, 1]) {
      if (id === 4 && d === 1) continue
      let x = d * 54
      oval(x, -50, 34, 33, vertical(-85, -16, a, b, c), ink, 2)
      oval(x, -50, 27, 27, null, brass, 2)
      for (let j = 0; j < 5; j++) oval(x + 17 * cos(j), -49 + 16 * sin(j), 5, 7, b, brass, 1, j)
    }
  path(
    'M-52 76Q-82 9 -59 -49C-37 -100 58 -95 65 -27Q73 24 56 47L64 66L43 59L40 92L2 67L-30 84L-31 61Z',
    vertical(-80, 68, b, c),
    ink,
    2,
  )
  if (id === 3 || id === 11) {
    for (let j = 0; j < 12; j++) {
      push(0, -8, 1, (j - 6) * 0.29)
      path('M-19 -49Q-28 -72 -11 -97Q-8 -71 15 -52Z', b, ink, 1)
      pop()
    }
  }
}
function eye(x, y, d, hero, male) {
  const id = hero.id
  push(x, y, d * (d === 1 ? 0.86 : 1), -0.046, male ? 0.77 : 1)
  if (closedEyes) {
    path('M-18 1Q-1 9 14 1L22 -2L18 2L22 1Q5 15 -18 1', ink)
    line('M-13 -13Q5 -21 17 -14', edge, 1.65)
    pop()
    return
  }
  path('M-16 2Q-3 -12 15 -5Q14 9 -1 9Q-11 8 -16 2', vertical(-8, 9, '#c18e98', '#fff4e3', '#fffefa'))
  push()
  C.clip(new Path2D('M-16 2Q-3 -12 15 -5Q14 9 -1 9Q-11 8 -16 2'))
  oval(d * 2, 0, 8.4, 10.5, vertical(-7, 10, ink, hero.dark, hero.light), ink, 1)
  oval(d * 2, -2, 3.2, 6.2, ink)
  oval(d * 2, 6, 3.8, 1.4, hero.light)
  oval(d * 2 - 3, -3, 2.75, 2.4, 'white')
  oval(d * 2 + 4, 3, 1.3, 1.2, ivory)
  pop()
  path(
    male
      ? 'M-17 2L-2 -7L23 -11L14 -4Q-3 -5 -17 2'
      : 'M-17 3Q-4 -12 13 -9L21 -12L18 -8L23 -9Q21 -5 13 -3Q-4 -8 -17 3',
    ink,
  )
  line('M6 9Q13 7 16 1', '#8b4352', 1.2)
  path(
    male ? 'M-18 -10L8 -21L21 -20Q8 -18 -12 -8Z' : 'M-16 -14Q5 -23 18 -15Q7 -19 -14 -12Z',
    id === 9 ? '#507994' : edge,
  )
  if (!male) line('M-10 -7Q1 -14 11 -12', '#ac5661', 1)
  pop()
}
function visage(hero, male) {
  const id = hero.id,
    skin = id === 3 || id === 6 ? '#e5a071' : '#ffdfbe',
    shade = id === 3 || id === 6 ? '#a44b43' : '#e89383'

  push(1, -1, 1, id === 6 || id === 10 ? 0.1 : id === 9 ? -0.1 : -0.04)
  for (let d of [-1, 1]) {
    push(48 * d, 20, d, 0, 1)
    path('M0 1Q9 -22 16 -11Q20 0 4 14L-3 10', shade, edge, 1.5)
    line('M4 4Q11 -12 12 -6', skin, 2.8)
    pop()
  }
  let face = 'M-50 -34Q-60 3 -44 30Q-37 43 6 61Q11 63 16 59Q45 40 50 23Q55 0 50 -36Q-1 -93 -50 -34Z'
  path(face, linear(-48, -28, 49, 26, shade, skin, '#fff0d8', skin), edge, 1.8)
  push()
  C.clip(new Path2D(face))
  path('M-55 -15Q-46 41 11 61L-52 54Z', shade)
  path('M-53 21L-25 -16L-32 1L4 -24L-6 -2L28 -33L47 2L52 11L50 -60H-53Z', '#c95f6370')
  for (let d of [-1, 1]) glow(5 + 33 * d, 24, 19, '#f5606581', 0.45)
  pop()
  eye(-19, 9, -1, hero, male)
  eye(34, 8, 1, hero, male)
  path('M11 15L10 24L14 26L8 24Z', '#bc6c65')
  line('M9 26L12 27', '#974144', 1.1)
  path('M0 38Q6 36 10 37Q14 36 19 37Q11 43 0 38', male ? '#bc7060' : '#e47476')
  line(id === 11 || id === 6 ? 'M0 39Q9 37 19 37' : 'M-1 37Q9 40 20 36', '#8b3740', 1.6)
  if (!male) line('M7 40L13 40', ivory, 1.35)
  if (id === 6 || id === 3) {
    line('M-42 17L-28 29M-45 24L-35 32', '#9f2937', 3)
  }
  if (id === 5 || id === 10) path('M-40 18L-23 24L-36 23L-28 29Z M40 20L50 15L43 22Z', '#d32649')
  if (id === 11) {
    path('M-47 18L-10 28L12 22L32 28L53 18L32 54L10 68L-32 48Z', vertical(15, 60, '#322952', '#0d142a'), ink, 2)
    line('M-45 20L-15 33L12 25L30 34L49 21M-29 41L-9 52L10 46L30 51L42 35', brass, 1.6)
    path('M-14 36L-5 40L-2 56ZM34 37L25 40L22 54Z', ivory)
  }
  if (id === 7) {
    path(
      'M-46 20Q-22 43 6 30L12 37Q31 28 48 24C49 84 45 99 -6 141L-2 119L-20 138Q-9 110 -30 83Z',
      vertical(30, 135, ivory, '#c2dcff', '#6293af'),
      cobalt,
      1.5,
    )
    line('M-38 13Q-27 28 -12 18M26 19Q39 24 44 14', '#ae615a', 1.2)
    line('M-38 -4L-5 1M21 -1L47 -6', ivory, 6)
  }
  pop()
}
const cobalt = '#2e4273'
function hairFront(hero, a, b, c, male) {
  const id = hero.id
  const shade = vertical(-79, 56, a, b, c)
  path(
    'M-53 31C-94 -61 -36 -86 9 -77C52 -83 84 -46 57 25L47 -12Q37 -22 30 -45Q24 -14 -6 -2Q12 -23 9 -39Q-3 -15 -32 -4L-23 -24Q-49 -4 -53 31Z',
    shade,
    c,
    1.8,
  )
  path(
    'M-59 -6Q-54 -61 3 -62Q-36 -58 -59 -6M-46 -16Q-28 -55 12 -53Q-20 -42 -46 -16M27 -61Q64 -57 57 -21Q54 -47 27 -61',
    a,
  )
  path('M-53 -39L-49 -46L-45 -44L-39 -51L-25 -51L-40 -40L-42 -42ZM37 -51L45 -48L49 -40L42 -42Z', '#fffeeb8a')
  line('M-63 8Q-65 -52 -12 -68M43 -56Q61 -44 62 -12M5 -56Q7 -24 -37 -3', a, 1.3)
  if (!male) {
    path(
      'M-50 -28Q-52 59 -31 95L-52 72Q-66 109 -42 146Q-88 119 -65 48L-73 65Q-56 24 -62 -6ZM52 -23Q50 22 67 55Q80 78 58 101Q68 59 45 30Z',
      vertical(-25, 132, b, c, b),
      c,
      1.45,
    )
    line('M-56 -13Q-51 73 -72 63M-54 35Q-71 115 -49 134M52 4Q72 55 65 67', a, 1.25)
  }
  if (id === 9 || id === 5 || id === 10 || id === 8) gem(10, -14, 0.57, id === 9 ? '#20cbf7' : '#fc3668')
  for (let d of [-1, 1]) {
    push(58 * d, 26, 1, d * 0.06)
    line('M0 0V30', brass, 1.2)
    oval(0, 5, 4, 4, brass)
    gem(0, 27, 0.86, hero.light)
    if (!male) line('M0 37V53M3 35V47M-3 36V50', brass, 1.2)
    pop()
  }
  if (id === 7) {
    path('M5 31Q-22 31 -39 54Q-9 45 10 38Q32 45 44 50Q38 36 13 31', ivory, cobalt, 1)
    path('M-5 -66Q-34 -94 -2 -115Q43 -114 30 -68Z', shade, brass, 2)
    line('M-27 -77H58', brass, 5)
    gem(-30, -77, 0.9, hero.light)
  }
}
function robes(hero, male) {
  const { id, light, dark } = hero,
    base = male ? '#13203e' : id === 9 ? '#5781b3' : dark
  for (let d of [-1, 1]) {
    push(0, 0, d, 0, 1)
    path(
      'M15 76Q100 71 120 152L174 210L145 246Q181 297 246 341L122 390L13 306Z',
      linear(27, 118, 171, 315, light, dark, ink, base),
      ink,
      2,
    )
    line('M59 94Q102 113 112 162L162 213L133 242Q156 297 229 343', brass, 3)
    path('M73 147Q102 191 154 205L113 199Q92 207 114 247L129 280L50 238Z', '#0a103951')
    for (let i = 0; i < 5; i++) {
      push(101 + i * 10, 164 + i * 10, 0.6, 0.67)
      gem(0, 0, 0.8, light)
      pop()
    }
    pop()
  }
  path(
    'M-25 79L-70 96L-60 155L-43 224L-99 311L-163 422H150L52 218L76 106L30 79L8 141Z',
    vertical(84, 375, light, base, ink),
    ink,
    2,
  )
  for (let d of [-1, 1]) {
    push(0, 0, d, 0, 1)
    path('M0 227L31 226L99 389L39 360Z', dark, brass, 2)
    path(
      'M24 235Q86 299 194 313L147 338L201 356Q68 327 24 235Z',
      vertical(228, 359, light, dark, ink),
      brass,
      1.5,
    )
    pop()
  }
  path('M-20 57Q-41 72 -48 88L38 182L54 149Z', vertical(57, 171, ivory, light, dark), ink, 1.8)
  path(
    'M24 61Q46 73 51 91Q16 152 -46 203L-58 160Q-1 117 24 61Z',
    linear(0, 91, 32, 149, ivory, light, base),
    ink,
    1.8,
  )
  line('M-29 69L11 124M32 70Q15 117 -56 175M39 77Q19 127 -52 183', brass, 2.3)
  path('M-57 191Q-8 204 56 183L52 229Q3 245 -52 231Z', vertical(185, 232, base, dark, ink), brass, 2.7)
  line('M-53 209Q1 227 54 202M-53 215Q-1 235 54 208', brass, 1.6)
  if (male) {
    path('M-60 52Q5 87 60 51L47 102L-3 131L-52 105Z', vertical(58, 131, dark, ink), brass, 1.55)
    line('M-59 60Q-3 108 49 78M-52 79Q-7 116 48 91', light, 1.8)
    gem(0, 117, 1.21, light)
  } else {
    line('M-21 68Q6 103 25 71M-20 72Q3 114 27 73', brass, 1.5)
    gem(6, 94, 0.95, light)
  }
  if (id === 0 || id === 4 || id === 9 || id === 10)
    for (let d of [-1, 1]) {
      push(0, 0, d, 0, 1)
      for (let j = 0; j < 5; j++) {
        push(79 + j * 3, 126 + j * 14, 0.5 + j * 0.07, j * 0.52)
        line(
          'M0 0Q-18 -16 0 -28Q18 -16 0 0Q-18 16 0 28Q18 16 0 0M0 0Q-14 -12 -22 0Q-14 12 0 0Q14 12 22 0Q14 -12 0 0',
          brass,
          1.2,
        )
        pop()
      }
      pop()
    }
  gem(0, 215, 2.2, light)
  gem(0, 249, 0.8, brass)
  for (let j = 0; j < 4; j++) line('M0 256l' + (j * 5 - 7) + ' 44', brass, 2)
}
let cloth
function hand(x, y, flip = 1) {
  push(x, y, x < 0 ? -1 : 1, 0, 1)
  path(
    'M-19 33L13 21Q91 37 104 96L59 205L1 192Q27 100 -19 33Z',
    linear(-11, 64, 75, 123, cloth.light, cloth.dark, ink),
    ink,
    2,
  )
  path('M-12 34Q26 93 43 98L86 89L48 117L25 156Q19 96 -12 34', ink)
  line('M-14 41Q30 110 27 150M7 41Q21 71 48 86L87 81', brass, 2)
  gem(52, 99, 1.26, cloth.light)
  pop()
  push(x, y, flip, 0, 1)
  path(
    'M-21 38Q-23 20 -18 9L-18 -8L-10 -14L10 -13Q18 -7 18 3L11 22L3 30L1 43Z',
    vertical(-8, 32, '#ffe2b9', '#e58d74'),
    edge,
    1.7,
  )
  for (let j = 0; j < 4; j++) {
    push(0, -12 + j * 7, 1 - j * 0.05)
    path('M-13 6Q-19 1 -11 -2L9 -2Q16 -1 11 5L0 7Z', '#ffe4c3', '#ad5960', 1)
    pop()
  }
  path('M-20 21Q-22 -5 -15 -5L-1 4Q4 7 -2 12L-11 9L-11 16', '#fed1ac', '#a35454', 1.35)
  path('M-24 28L6 34L2 51L-29 45Z', ink, brass, 2)
  pop()
}
function armor(hero) {
  for (let d of [-1, 1]) {
    push(0, 0, d, 0, 1)
    for (let i = 2; i >= 0; i--) {
      push(0, i * 21, 1 + i * 0.047)
      path(
        'M40 85L78 65L113 92L129 90L119 128L86 126L53 106Z',
        vertical(65, 128, hero.dark, ink, '#404569'),
        brass,
        2,
      )
      line('M63 97L88 117L118 120M75 102L111 108L122 99', hero.light, 1.8)
      for (let k = 0; k < 3; k++) oval(83 + 11 * k, 86 + k * 5, 2.3, 2.3, brass)
      pop()
    }
    pop()
  }
}
function fan(x, y, s, angle, c, b) {
  push(x, y, s, angle)
  for (let j = -6; j <= 6; j++) {
    push(0, 0, 1, j * 0.2)
    path('M-4 -29L-11 -107Q0 -111 11 -107L4 -29Z', vertical(-107, -26, brass, c, b), brass, 0.75)
    line('M0 4L0 -43', brass, 2.2)
    line('M-10 -97H10M-10 -92H10', ivory, 1.4)
    gem(0, -69, 0.7, c)
    pop()
  }
  pop()
}
function spiritArt(hero) {
  const { id, light, dark } = hero,
    [a, b, c] = hairColors[id],
    male = [1, 3, 6, 7, 11].includes(id),
    r = rand(57)
  C.lineJoin = 'round'
  C.lineCap = 'round'
  cloth = hero
  if (id === 5) {
    for (let d of [-1, 1])
      for (let i = 0; i < 3; i++) {
        push(0, 210, d, i * 0.61 * d - 0.34 * d, 1)
        path(
          'M0 0Q200 -34 138 -159Q102 -259 190 -320C146 -218 261 -232 219 -112Q179 19 0 37',
          vertical(-310, 26, light, ivory, '#ffbfc2', dark),
          dark,
          2,
        )
        line('M59 3Q248 -122 168 -237', ivory, 3)
        pop()
      }
  }
  if (id === 9 || id === 4 || id === 0 || id === 6) {
    ribbon(-1, 1, 58, dark, light)
    ribbon(1, 0.96, 110, light, brass)
  }
  if (id === 10)
    for (let d of [-1, 1])
      for (let j = 0; j < 8; j++) plume(72 * d, 118, 1.84 - j * 0.075, d * (0.3 + j * 0.22), dark, light)
  if (id === 11)
    for (let j = 0; j < 2; j++) {
      push(-47 + j * 52, 103, 1, -0.83 + j * 1.67)
      rect(-6, -235, 12, 250, ink)
      for (let k = 0; k < 9; k++) gem(0, -226 + 12 * k, 0.6, brass)
      rect(-25, -121, 50, 8, brass)
      pop()
    }
  if (id === 1 || id === 8) oval(0, -29, id === 8 ? 164 : 151, 47, id === 8 ? '#2f224d' : '#44203a', brass, 2)
  hairBack(id, a, b, c)
  path(
    'M-21 33L-23 76L-35 88L10 135L38 88L25 74L24 30Z',
    vertical(41, 98, '#95334f', '#e29481', id === 6 || id === 3 ? '#eaac76' : '#ffdfbe'),
    edge,
    1.5,
  )
  robes(hero, male)
  if (id === 11 || id === 3 || id === 6) armor(hero)
  if (id === 3)
    for (let d of [-1, 1])
      for (let i = 0; i < 10; i++) plume(36 * d, 91, 1 + r() * 0.38, d * (0.55 + i * 0.15), dark, ivory)
  visage(hero, male)
  hairFront(hero, a, b, c, male)
  switch (id) {
    case 0:
      for (let d of [-1, 1]) {
        push(d * 39, -67, d, 0.34 * d, 1)
        path('M-11 0Q-37 -92 -6 -115Q21 -136 16 -48L9 4Z', ivory, edge, 2)
        path('M-3 -6Q-22 -90 -4 -101Q8 -107 5 -12', light)
        pop()
        flower(56 * d, -42, 1.55, r)
      }
      push(86, 117, 0.59, 0.24)
      C.drawImage(lantern, -125, -129, 250, 280)
      pop()
      hand(54, 175)
      break
    case 1:
      path(
        'M-150 -31L-40 -93L-14 -112L22 -111L48 -88L150 -31Q17 -72 -150 -31Z',
        vertical(-112, -31, '#ffdb92', '#b87735', '#603231'),
        brass,
        2,
      )
      for (let j = -11; j <= 11; j++)
        line('M' + j * 1.84 + ' -106L' + j * 12 + ' ' + (-57 + abs(j) ** 1.23), '#ffce6f94', 1.3)
      line('M-44 -86Q0 -94 44 -86', '#a5212c', 8)
      line('M-113 -33Q-112 109 -2 82Q105 50 110 -35', brass, 1.7)
      push(-93, 67, 1, -0.095)
      rect(-5, -180, 10, 420, '#77422f')
      line('M-3 -178V238', brass, 1.5)
      oval(0, -140, 26, 26, '#9a3435', brass, 2)
      oval(0, -92, 35, 31, '#a04732', brass, 2)
      line('M-16 -120H16', brass, 9)
      pop()
      hand(-101, 120)
      break
    case 2:
      for (let i = 0; i < 6; i++) plume(-46, -27, 0.7 + i * 0.07, -1 + i * 0.19, dark, i % 2 ? light : ivory)
      path('M-77 -23Q-25 -117 62 -36L25 -39L9 -22L-6 -41Z', '#754129', brass, 2)
      gem(10, -38, 1.4, '#48b69e')
      push(91, 106, 1, -0.16)
      path(
        'M-69 -10Q-23 -82 1 -31Q61 -21 88 -83Q90 21 26 13L42 82L-7 26Q-36 17 -35 -14Z',
        vertical(-54, 44, '#77f9e9', '#157e96', ink),
        ink,
        2,
      )
      path('M-38 -24L-71 -16L-35 -11', brass)
      oval(-22, -26, 5, 5, ink, ivory, 1.5)
      for (let j = 0; j < 5; j++) plume(5, 10, 0.62, j * 0.23 + 0.53, '#1f5771', '#73e5cf')
      pop()
      hand(89, 138)
      break
    case 3:
      for (let d of [-1, 1]) {
        push(49 * d, -45, d, 0, 1)
        path('M-26 -16Q13 -42 53 -54L36 22Z', b, ink, 2)
        path('M-8 -13L41 -42L30 6Z', dark, light, 2)
        pop()
      }
      line('M-55 -31Q-22 -51 59 -28', '#a62430', 15)
      for (let j = 0; j < 5; j++) gem(j * 20 - 37, -37 + abs(j - 2) * 2, 0.84, brass)
      for (let d of [-1, 1])
        for (let j = 0; j < 3; j++) {
          push(d * (80 + j * 14), 208, 1, d * (0.18 + j * 0.19))
          path('M-8 0L2 -99L9 -8Z', vertical(-99, 0, ivory, '#819abd'), ink, 1.5)
          pop()
        }
      break
    case 4:
      for (let i = 0; i < 4; i++) flower(-57 + i * 12, -26 - i * 12, 1.22, r)
      push(48, 131, 1, 0.42)
      path(
        'M-10 -157H10L13 8Q115 127 0 155Q-117 127 -13 8Z',
        linear(-66, 40, 66, 40, '#b04136', '#fbc373', '#90452b'),
        brass,
        3,
      )
      for (let i = -2; i <= 2; i++) {
        rect(i * 3, -146, 1, 258, ivory)
        oval(i % 2 ? 15 : -15, i * 12 - 138, 6, 4, brass)
      }
      rect(-21, 109, 42, 7, ink)
      pop()
      hand(87, 54, -1)
      hand(-24, 216)
      break
    case 5:
      for (let d of [-1, 1]) {
        push(41 * d, -41, d, 0.23 * d, 1)
        path('M-30 -19Q-8 -61 39 -98Q51 -29 18 14Z', vertical(-97, 2, dark, ivory, b), ivory, 2)
        path('M-8 -22Q10 -59 32 -77L14 -10Z', dark, light, 2)
        pop()
        flower(57 * d, -32, 1.1, r)
        flower(64 * d, -15, 0.96, r)
      }
      fan(-61, 191, 1.14, -0.34, dark, ink)
      hand(-61, 191)
      break
    case 6:
      for (let j = 0; j < 3; j++) plume(-51, -29, 0.74, -0.92 + j * 0.27, dark, light)
      path('M-48 -24L6 -39L53 -26L6 -29Z', brass)
      gem(6, -31, 1.2, light)
      push(93, 143, 1, 0.065)
      path(
        'M-23 -235Q-27 -189 34 -109Q70 -39 14 0Q70 41 34 109Q-27 185 -23 235Q-59 197 -7 121Q40 62 0 9V-15Q39 -70 -7 -129Q-60 -205 -23 -235Z',
        vertical(-235, 235, light, dark, ink, dark, light),
        brass,
        2,
      )
      line('M-22 -226V225', ivory, 1.4)
      gem(16, 0, 2, light)
      pop()
      hand(91, 147, -1)
      break
    case 7:
      for (let j = 0; j < 16; j++)
        oval(
          109 * cos(j * 0.21),
          91 + 94 * sin(j * 0.21),
          12,
          12,
          vertical(81 + 94 * sin(j * 0.21), 101 + 94 * sin(j * 0.21), brass, '#77302a', ink),
          brass,
          1,
        )
      push(-113, 60, 1, -0.12)
      rect(-6, -141, 12, 510, '#753421')
      rect(-5, -144, 2, 460, brass)
      oval(0, -135, 39, 40, null, brass, 7)
      for (let i = -1; i <= 1; i++) oval(i * 21, -114 + abs(i) * 9, 12, 28, null, ivory, 3)
      gem(0, -142, 1.77, light)
      pop()
      hand(-108, 117)
      break
    case 8:
      path(
        'M-161 -31Q-91 -62 -67 -73Q-29 -208 117 -154Q54 -155 69 -77L165 -29Q-21 -68 -161 -31Z',
        vertical(-160, -31, dark, '#372256', '#160f32'),
        brass,
        1.8,
      )
      line('M-74 -67Q1 -93 82 -70', light, 8)
      gem(-40, -66, 1.7, '#9a49ed')
      for (let i = 0; i < 6; i++) {
        let x = 97 + i * 11
        line('M' + x + ' -35v' + (i * 13 + 35), brass, 1)
        sparkle(x, i * 13, 10, brass)
      }
      push(0, 178)
      glow(0, 0, 114, '#af64ff')
      oval(0, 0, 54, 54, vertical(-53, 53, light, dark, '#281c4a'), ivory, 1.5)
      for (let j = 0; j < 20; j++) sparkle(r() * 70 - 35, r() * 70 - 35, r() * 13, ivory)
      pop()
      hand(-53, 191)
      hand(54, 191, -1)
      break
    case 9:
      for (let d of [-1, 1]) {
        push(42 * d, -40, d, 0, 1)
        path(
          'M-12 -8Q54 -62 22 -143Q57 -111 48 -72Q73 -89 89 -125Q83 -80 46 -57Q42 -43 28 -33Q58 -40 89 -64Q80 -32 19 -15L0 8Z',
          vertical(-143, 8, ivory, light, '#3c88b8'),
          ivory,
          1.8,
        )
        line('M0 -4Q55 -68 34 -119M27 -25L71 -48', ivory, 2)
        pop()
        for (let j = 0; j < 4; j++) plume(d * 61, 3, 0.54 - j * 0.058, d * (0.75 + j * 0.27), '#2296be', ivory)
        for (let j = 0; j < 6; j++) oval(d * (52 - j * 7), -38 + j * 2, 3.2, 3.2, ivory, brass, 0.9)
      }
      gem(10, -34, 1.52, '#00c2f3')
      for (let d of [-1, 1]) {
        push(0, 142, d, 0, 1)
        path('M19 -7Q24 -28 70 -49Q48 -15 85 3Q58 10 27 50Z', vertical(-50, 50, ivory, light, dark), brass, 1.6)
        pop()
      }
      hand(-22, 163)
      hand(22, 163, -1)
      glow(0, 129, 76, '#62ffff')
      oval(0, 129, 24, 24, vertical(105, 153, '#fffcdf', '#6ffbff', '#1599db'), ivory, 1.7)
      sparkle(-8, 119, 12)
      break
    case 10:
      for (let d of [-1, 1]) {
        for (let i = 0; i < 4; i++) plume(41 * d, -40, 1 - i * 0.1, d * (0.26 + i * 0.27), '#be1336', brass)
        push(0, -44, d, 0, 1)
        path(
          'M2 16L-6 -9L5 -55L22 -19L62 -42L37 -8L73 -21L56 1Z',
          vertical(-47, 15, '#fff6ad', '#fb962b', '#8a1222'),
          brass,
          1.3,
        )
        for (let j = 0; j < 3; j++) {
          let x = 55 + j * 11
          line('M' + x + ' -45v' + (54 + j * 18), brass, 1)
          gem(x, 8 + j * 18, 0.66, brass)
        }
        pop()
      }
      gem(6, -55, 2, '#e81633')
      fan(54, 171, 1.05, 0.48, '#fa4b24', '#a30e2f')
      hand(54, 171, -1)
      break
    case 11:
      for (let d of [-1, 1]) {
        push(0, -32, d, 0, 1)
        path(
          'M33 10Q69 -31 65 -125Q104 -50 58 19L79 -11L53 33Z',
          vertical(-121, 34, ivory, brass, '#912b4d', ink),
          brass,
          1.6,
        )
        line('M51 2Q78 -40 72 -87', light, 2)
        pop()
      }
      path('M-58 -16L-12 -44L4 -80L24 -44L57 -23L10 -11Z', vertical(-80, -11, dark, ink), brass, 2)
      gem(6, -36, 1.66, light)
      push(-64, 196, 1, 1.15)
      path(
        'M-10 0L-14 -289L0 -324L7 -282L9 0Z',
        linear(-14, 0, 9, 0, '#eee3ff', '#7161e3', '#e3eeff'),
        ivory,
        1.1,
      )
      rect(-8, 0, 16, 142, ink)
      rect(-35, -13, 70, 10, brass)
      gem(0, -12, 1.67, light)
      pop()
      hand(-82, 201)
  }
}
function portrait(id, closed) {
  const key = id + (closed ? 12 : 0)
  if (portraitCache.has(key)) return portraitCache.get(key)
  closedEyes = closed
  const img = layer(580, 636, 2, () => spiritArt(cast[id]), 290, 210)
  if (portraitCache.size >= 5) portraitCache.delete(portraitCache.keys().next().value)
  portraitCache.set(key, img)
  return img
}
function figure(id, x, y, s, angle = 0, closed = false) {
  push(x, y, s, angle)
  C.drawImage(portrait(id, closed), -290, -210, 580, 636)
  pop()
}
function banner(id) {
  const h = cast[id]
  return layer(384, 112, 2, () => {
    rect(0, 0, 384, 112, linear(0, 0, 384, 95, h.dark, ink))
    glow(95, 56, 109, h.light)
    figure(id, 88, 54, 0.81, 0.09)
    rect(110, 0, 274, 112, linear(110, 0, 340, 0, '#08102500', '#081025e6', '#081025ee'))
  })
}
function thumbnail(id) {
  const h = cast[id]
  return layer(
    120,
    158,
    2,
    () => {
      rect(0, 0, 120, 158, vertical(0, 145, h.dark, h.light, ink))
      glow(60, 68, 66, '#ffecb8')
      figure(id, 60, 69, 0.524)
      rect(0, 86, 120, 72, vertical(86, 150, '#060d2000', '#070e21ee', '#03081a'))
    },
    0,
    0,
  )
}
