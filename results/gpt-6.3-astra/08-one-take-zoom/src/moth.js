'use strict';
const mx = 265 + 0.208 * 1000 * 2 ** (GAL - MOTH),
  my = -149 - 0.065 * 1000 * 2 ** (GAL - MOTH);
let mothArt;
function mothWing() {
  const deep = '#0a1533',
    honey = '#ffc476',
    pearl = '#fff6ce',
    teal = '#47edd3',
    r = rng(2454);
  const upper = 'M10 0 Q97 -221 216 -269 Q349 -324 482 -320 C455 -252 503 -151 425 -61 Q380 3 278 19 Q188 57 34 36Z';
  const lower =
    'M12 36 Q129 -53 314 25 C416 117 304 225 189 190 C154 254 143 372 269 436 Q63 386 97 210 C-9 190 15 101 12 36Z';
  function edge(d, col) {
    path(d, col, deep, 20);
    path(d, null, honey, 7);
    path(d, null, deep, 2);
  }
  function veins(d) {
    path(d, null, '#11233c', 8);
    path(d, null, '#fcce88', 1.8);
  }
  edge(lower, lin(133, 22, 256, 299, '#193069', '#285e91', '#33baa9', '#23639b', '#0f244b'));
  path('M118 188 Q120 349 219 406 Q110 350 118 188', '#ffb46e');
  path('M16 41 Q238 -6 333 56 Q323 179 198 174 Q128 138 92 194 Q31 172 16 41', '#152349');
  for (let j = 0; j < 9; j++) {
    let a = j * 0.297 - 0.37;
    let x = 182 + 137 * cos(a),
      y = 83 + 71 * sin(a);
    oval(x, y, 11, 32, j % 2 ? '#47ddcc' : '#f29766', a + 1.08);
    dot(x, y, 6, pearl);
  }
  veins('M23 40 Q143 70 331 33 M30 48 Q129 86 169 202 M26 60 Q66 118 97 199');
  dot(163, 94, 65, deep);
  dot(163, 94, 53, honey);
  dot(163, 94, 49, '#d65352');
  dot(163, 94, 36, deep);
  dot(158, 92, 23, '#ffdf93');
  dot(165, 86, 20, deep);
  star(175, 85, 11, pearl);
  edge(upper, lin(70, -20, 322, -317, '#243663', '#217d9a', '#61e8c8', '#3587a3', '#132454'));
  c.save();
  c.clip(new Path2D(upper));
  path('M-8 0 Q207 -259 296 -213 Q423 -137 475 -276 L497 -336 L152 -316Z', '#131d42');
  path('M0 -6 C153 -109 207 131 423 -96 L423 90 L-5 137Z', '#121939');
  for (let i = 0; i < 26; i++) {
    let x = 133 + i * 13.4,
      y = -222 - 71 * sin((i - 1) * 0.074);
    oval(x, y, 4 + 3 * sin(i * 0.14), 21, i % 3 ? '#65d5d1' : '#ffbd73', 0.8);
    dot(x - 5, y + 7, 2.83, pearl);
  }
  for (let i = 0; i < 22; i++) {
    let x = 48 + i * 17.37,
      y = 26 - (x - 143) ** 2 * 0.00123;
    oval(x, y, 6, 11, i % 2 ? '#e88b60' : '#e4c67e', 1);
    dot(x, y, 3, '#fffae3');
  }
  for (let i = 0; i < 34; i++) {
    let x = 423 + 23 * cos(i * 0.102),
      y = -297 + i * 7.35;
    oval(x, y, 26, 3 + 1.61 * sin(i * 0.71), i % 3 ? '#15264a' : '#3aded2', -0.65);
  }
  for (let i = 0; i < 2200; i++) {
    let x = r() * 476,
      y = -r() * 313;
    oval(x, y, 1.4, 0.54, r() > 0.5 ? '#f7ffe788' : '#03214263', -0.7);
  }
  veins(
    'M18 16 Q168 -197 476 -311 M22 12 Q169 -130 402 -46 M30 9 Q222 -48 384 -8 M37 -8 Q112 -183 246 -274 M44 1 Q341 -162 469 -218',
  );
  path('M21 8 Q95 -111 151 -98 Q71 -60 21 8', teal);
  path('M19 15 Q111 -49 159 -15 Q81 -16 19 15', '#f68e5d');
  c.restore();
  c.save();
  c.translate(265, -149);
  for (let j = 0; j < 32; j++) {
    c.rotate(TAU / 32);
    path('M-13 -92 Q-13 -119 0 -140 Q14 -118 13 -93Z', j % 2 ? '#e17659' : '#fdc27c', deep, 3);
    oval(0, -118, 3.1, 8.4, j % 2 ? '#682f52' : '#edfff2');
  }
  for (let [rr, color] of [
    [112, deep],
    [107, teal],
    [103, '#14608a'],
    [98, deep],
    [94, honey],
    [91, '#a9464a'],
    [87, pearl],
    [84, deep],
  ])
    dot(0, 0, rr, color);
  for (let i = 0; i < 80; i++) {
    c.rotate(TAU / 80);
    dot(0, 101, i % 2 ? 1.6 : 2.28, pearl);
  }
  c.save();
  c.beginPath();
  c.arc(0, 0, 83.4, 0, TAU);
  c.clip();
  c.globalCompositeOperation = 'lighter';
  if (!whirl) whirl = galaxyArt();
  c.drawImage(whirl, -85.4, -85.4, 170.8, 170.8);
  c.restore();
  c.restore();
  for (let [x, y] of [
    [96, -79],
    [384, -229],
    [301, 79],
    [137, 203],
    [57, 77],
    [190, -249],
  ]) {
    star(x, y, 17, honey);
    star(x, y, 10, pearl);
  }
}
function drawMoth() {
  if (!mothArt)
    mothArt = bake(2640, 2208, () => {
      c.translate(1320, 1010);
      c.scale(2.5, 2.5);
      for (let side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        mothWing();
        path('M12 -54 Q10 -151 144 -215 Q40 -132 12 -54', '#18334d', '#ffe89b', 3);
        for (let i = 0; i < 18; i++) {
          let a = i / 17;
          oval(24 + 81 * a, -125 - 73 * a, 5, 23 - 15 * a, '#ffd580', 0.18 + a * 0.41);
        }
        c.restore();
      }
      oval(0, 36, 39, 151, '#0c1a36');
      for (let j = 0; j < 9; j++) {
        let w = 17 + 14 * sin(j * 0.39);
        oval(0, 151 - j * 18, w, 19, '#ffc978');
        oval(0, 146 - j * 18, w, 18, j % 2 ? '#20698b' : '#163861');
      }
      oval(0, -9, 49, 67, '#181931');
      oval(0, -18, 43, 61, '#ffac5b');
      oval(0, -34, 36, 35, '#fff3bb');
      oval(0, -26, 26, 32, '#db7142');
      dot(0, -70, 32, '#152540');
      dot(0, -70, 25, '#4b96a5');
      dot(0, -75, 18, '#151839');
      star(0, -75, 13, '#fffde3');
      star(0, 3, 23, '#fffce3');
    });
  local(MOTH, 1000, mx, my);
  c.drawImage(mothArt, -528, -404, 1056, 883.2);
}
