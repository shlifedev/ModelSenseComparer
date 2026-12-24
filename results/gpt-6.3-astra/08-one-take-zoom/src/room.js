'use strict';
let roomArt;
const night = '#100e28',
  navy = '#262345',
  apricot = '#ffb764',
  ivory = '#fff0bf',
  mint = '#74f5e6';
function potPlant(x, y, s, seed) {
  let r = rng(seed);
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  for (let i = 0; i < 22; i++) {
    let dx = (r() - 0.5) * 236,
      dy = -85 - r() * 153;
    let color = ['#1e3953', '#24626a', '#518d79', '#3eada1', '#274967'][i % 5];
    line(0, -41, dx, dy, color, 5);
    c.save();
    c.translate(dx, dy);
    c.rotate(dx * 0.012);
    path('M0 28 Q-51 -12 0 -62 Q44 -2 0 28', color);
    line(0, 27, 0, -41, '#79d6a586', 2);
    c.restore();
  }
  poly([-64, -82, 64, -82, 46, 0, -46, 0], lin(-60, 0, 60, 0, '#ac5055', '#ff955d', '#a24349', '#492945'));
  box(-71, -87, 142, 24, 4, '#ef825e');
  rect(-48, -43, 96, 7, '#ffb67b');
  c.restore();
}
function books(x, y, n, s = 1) {
  const r = rng(9 * n);
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  for (let i = 0; i < n; i++) {
    let h = 108 + r() * 95,
      w = 17 + 26 * r(),
      color = ['#a64e61', '#f19c66', '#31537d', '#293655', '#7465a3', '#50888b'][floor(r() * 6)];
    c.save();
    if (i === n - 1) c.rotate(0.25);
    box(0, -h, w - 2, h, 3, color);
    rect(2, -h + 10, w - 6, 4, '#ffdda277');
    rect(2, -h + 19, w - 6, 2, '#fff5cc77');
    rect(3, -15, w - 8, 6, '#17153366');
    rect(5, -h + 31, 3, h / 3, '#fcdda77a');
    c.restore();
    c.translate(w, 0);
  }
  c.restore();
}
function poster(x, y, w, h, angle, type) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(w / 280, h / 368);
  rect(-3, 6, 290, 371, '#09092466');
  rect(0, 0, 280, 368, '#efc28c');
  rect(10, 10, 260, 348, vert(0, 350, type ? '#242458' : '#79324e', type ? '#6161ab' : '#ea6653', '#ffcf77'));
  if (type) {
    dot(140, 123, 75, '#ffe6ae');
    oval(140, 123, 133, 14, '#9586b8', -0.35);
    for (let i = 0; i < 10; i++)
      poly([10, 250, 50 + i * 23, 170 + sin(i * 4) * 39, 270, 288, 270, 350, 10, 350], '#26325a');
    label('ORBIT', 140, 324, 53, ivory, 'center', 'sans-serif');
  } else {
    dot(140, 162, 94, '#ffbe63');
    for (let side of [-1, 1]) {
      c.save();
      c.translate(140, 159);
      c.scale(side, 1);
      path('M0 0 Q44 -85 113 -92 Q94 -4 55 6 Q93 43 69 105 Q27 91 0 0', '#30204a');
      oval(61, -32, 19, 24, '#f06159', 0.8);
      dot(62, -33, 12, '#ffcd81');
      oval(46, 43, 10, 27, '#f06159', -0.6);
      c.restore();
    }
    label('M O T H', 140, 330, 45, night, 'center', 'sans-serif');
  }
  rect(99, -8, 84, 27, '#ffdeab99');
  c.restore();
}
function note(x, y, a, col, str) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  rect(4, 6, 72, 63, '#16142866');
  rect(0, 0, 72, 63, col);
  rect(0, 0, 72, 8, '#ad553e33');
  label(str, 36, 32, 14, '#603647', 'center');
  rect(14, 42, 41, 2, '#713b5388');
  rect(14, 49, 26, 2, '#713b5388');
  c.restore();
}
function buildRoom() {
  const r = rng(108);
  c.translate(1160, 690);
  rect(-1160, -690, 2800, 1600, lin(-1000, -600, 1050, 440, '#171537', '#393061', '#584170', '#512740', '#231731'));
  for (let i = -1160; i < 1640; i += 152) rect(i, -690, 4, 1270, '#23244744');
  glow(907, 123, 980, '#ff6942', 0.83);
  glow(-365, 171, 870, '#3e79ef', 0.73);
  // Wall prints, shelves and trailing vines
  poster(185, -466, 319, 413, -0.04, 0);
  poster(-784, -579, 339, 491, 0.048, 1);
  poster(1075, -439, 287, 366, 0.05, 1);
  for (let [x, y, w, n] of [
    [-424, -293, 564, 9],
    [598, -269, 443, 7],
    [-1160, 50, 355, 5],
    [1226, 221, 448, 6],
  ]) {
    rect(x, y + 14, w, 65, '#0d113344');
    rect(x, y, w, 24, '#20172f');
    rect(x, y, w, 6, '#885061');
    books(x + 46, y, n);
    potPlant(x + w - 88, y, 1, n);
    for (let j = 0; j < 9; j++) {
      let a = x + w - j * 8,
        b = y + j * 22;
      line(a + 8, b - 23, a, b, '#37685d', 4);
      oval(a + (j % 2 ? 9 : -9), b, 12, 24, j % 2 ? '#458678' : '#335962', j % 2 ? 0.6 : -0.8);
    }
  }
  for (let i = 0; i < 35; i++) {
    let x = -1160 + 83 * i,
      y = -632 + 95 * cos(i * 0.32);
    line(x, y, x + 83, -632 + 95 * cos((i + 1) * 0.32), night, 5);
    glow(x, y, 61, '#ffb65a', 0.75);
    dot(x, y, 9, '#ffdb78');
    dot(x - 2, y - 2, 5, ivory);
  }
  // Bed and remote corners
  box(-1310, 366, 790, 480, 68, '#191933');
  box(-1255, 349, 448, 194, 81, '#826686');
  box(-1210, 434, 732, 444, 58, vert(434, 410, '#575181', '#343259', '#161630'));
  for (let i = -1190; i < -644; i += 103) rect(i, 465, 29, 393, '#15183666');
  rect(-724, 387, 1990, 560, '#120e22');
  rect(-691, 675, 1905, 168, '#44253e');
  for (let i = 0; i < 4; i++) {
    rect(877, 704 + i * 61, 317, 54, '#271531');
    rect(978, 723 + i * 61, 83, 7, '#9c5251');
  }
  // Desktop, lit from the monitor and reading lamp
  poly(
    [-645, 373, 1128, 373, 1328, 680, -832, 680],
    lin(-530, 641, 896, 380, '#392745', '#6d4354', '#ae6053', '#ffad5c'),
  );
  rect(-832, 680, 2160, 41, vert(680, 41, '#de8a61', '#67334d', '#41233b'));
  for (let i = 0; i < 155; i++) {
    let y = r() * 301 + 375;
    rect(r() * 1690 - 604, y, 8 + r() * 200, 1 + r() * 2, '#4b183427');
  }
  for (let [x, y] of [
    [-574, 786],
    [651, 768],
    [741, 792],
    [-384, 777],
  ]) {
    path('M' + x + ' 675 q52 130 -38 301', null, night, 9);
  }
  // Tower with lit fan cages
  box(914, 18, 258, 457, 22, lin(920, 0, 1170, 0, '#31182b', '#171427', '#0b0c20'), night, 8);
  box(948, 43, 190, 399, 17, '#111027', '#493450', 5);
  for (let y of [147, 337]) {
    let x = 1043;
    glow(x, y, 123, '#eb517d', 0.61);
    for (let [rad, color] of [
      [85, '#ff696a'],
      [80, '#ffc581'],
      [77, '#2b1836'],
    ])
      dot(x, y, rad, color);
    for (let i = 0; i < 9; i++)
      oval(x + 36 * cos(i * 0.698), y + 36 * sin(i * 0.698), 42, 16, '#884160', 0.698 * i + 0.45);
    dot(x, y, 22, night);
    star(x, y, 12, apricot);
  }
  dot(1157, 50, 5, mint);
  // Vertical code monitor
  rect(-300, 316, 54, 107, night);
  box(-395, 410, 245, 21, 8, night);
  box(-468, -154, 383, 534, 15, '#12132b', '#4b527c', 5);
  rect(-453, -136, 353, 486, vert(-128, 477, '#131733', '#242044'));
  for (let i = 0; i < 3; i++) dot(-435 + 14 * i, -120, 4, ['#ff645e', '#ffe37d', mint][i]);
  rect(-442, -94, 71, 422, '#0d112b');
  for (let i = 0; i < 26; i++) {
    let y = -89 + 16 * i;
    rect(-436, y, r() * 38 + 15, 4, '#635d8a');
    let x = -354 + (sin(i * 0.68) + 1) * 26;
    for (let j = 0; j < 5; j++) {
      let w = 9 + floor(r() * 37);
      rect(x, y, w, 5, ['#a491f7', '#56b6b6', '#f49394', '#ffc96b', '#516289'][floor(r() * 5)]);
      x += w + 6;
      if (x > -154) break;
    }
  }
  rect(-347, 322, 7, 11, mint);
  glow(-181, 184, 253, '#2474d4', 0.27);
  note(-152, 310, 0.11, '#f4948f', 'TODO');
  note(-302, -179, -0.08, '#f4d982', '02:17');
  // A heavy articulated lamp
  oval(791, 429, 118, 23, night);
  oval(791, 419, 112, 20, '#743b39');
  for (let [x, y, u, v] of [
    [787, 416, 882, 114],
    [882, 114, 709, -30],
  ]) {
    line(x, y, u, v, night, 32);
    line(x - 6, y, u - 6, v, '#d27142', 9);
    dot(u, v, 27, night);
    dot(u, v, 14, '#ea9051');
    dot(u, v, 7, '#71373b');
  }
  poly([540, 56, 722, 121, 911, 590, 257, 461], lin(621, 83, 496, 502, '#ffe776a3', '#ffd47330', '#ffba6100'));
  glow(622, 97, 293, '#ffce52', 0.8);
  c.save();
  c.translate(643, 50);
  c.rotate(0.44);
  box(-45, -79, 90, 96, 28, '#b84031');
  path('M-119 35 Q-103 -69 0 -58 Q103 -69 119 35Z', lin(-104, 0, 101, 0, '#ffb34a', '#ff6d29', '#a8382f'), night, 5);
  oval(0, 35, 119, 35, '#ffc466');
  oval(0, 37, 99, 24, '#fff2ac');
  dot(0, 46, 28, '#fff9db');
  c.restore();
  // Crooked piles of manuals
  for (let i = 0; i < 5; i++) {
    let x = 570 + r() * 54,
      y = 465 - i * 34;
    box(x, y, 198, 35, 5, ['#222440', '#b04643', '#3e405f', '#793844', '#2d5f6e'][i]);
    rect(x + 17, y + 5, 180, 23, '#e8ae79');
    rect(x + 26, y + 18, 141, 3, '#9a6253');
  }
  potPlant(685, 322, 0.83, 621);
  potPlant(-517, 473, 1.32, 41);
  // Cable loops
  for (let d of [
    'M214 438 C-85 315 -50 503 93 523',
    'M238 405 C652 372 592 479 472 545',
    'M-377 409 Q-677 541 -392 565 T-322 666 Q-413 741 -272 893',
    'M865 560 C1086 593 803 676 927 762 Q993 807 1004 981',
  ])
    path(d, null, night, 7);
  oval(237, 428, 174, 28, '#2a1e35aa');
  box(119, 412, 246, 29, 7, night);
  rect(127, 414, 227, 8, '#605072');
  rect(206, 303, 73, 116, night);
  rect(211, 327, 48, 81, '#372845');
  glow(225, 187, 508, '#797cff', 0.35);
  box(-23, -25, 526, 335, 19, '#101025', '#7e6d93', 5);
  box(-15, -16, 510, 317, 12, vert(-10, 306, '#231e38', '#151328', '#322846'));
  rect(-5, -5, 490, 280, '#080a20');
  label('L U M A', 238, 294, 10, '#c9b4cd', 'center');
  dot(464, 290, 3, mint);
  note(16, 282, -0.12, '#ffcb73', 'BUG #7');
  note(403, 274, 0.1, '#91ded4', 'SAVE!');
  // Desk mat, keyboard and mouse
  poly([-108, 455, 581, 455, 704, 643, -215, 643], lin(13, 460, 450, 635, '#191832', '#383250', '#211934'), night, 5);
  for (let i = 0; i < 70; i++) dot(r() * 641 - 81, 469 + r() * 157, 1 + r() * 1.6, '#967f9d');
  poly([-60, 487, 362, 487, 388, 593, -91, 593], '#141326', night, 8);
  for (let row = 0; row < 5; row++) {
    for (let j = 0; j < 15; j++) {
      if (row === 4 && j > 3 && j < 10) continue;
      let x = -55 - 6 * row + j * (27 + 0.68 * row),
        y = 493 + row * 19,
        w = row === 4 && j === 3 ? 176 : 25;
      box(x, y + 2, w, 17, 3, '#594763');
      box(x, y, w, 15, 3, j === 0 || j === 14 ? '#fd7e5d' : row === 0 || row === 4 ? '#6abdc9' : '#ffdab4');
      rect(x + 6, y + 4, 6 + r() * 5, 2, '#694e72');
    }
  }
  oval(480, 552, 42, 53, night);
  oval(475, 545, 39, 49, '#fed5ad');
  line(474, 499, 475, 535, night, 3);
  box(468, 514, 13, 19, 6, '#fa6756');
  // Pencil cup, marker pens, sketch sheets, sticky notes
  for (let i = 0; i < 9; i++) line(-102, 465, -180 + r() * 131, 320 - r() * 60, [apricot, mint, '#ee6255'][i % 3], 9);
  box(-146, 374, 85, 105, 11, lin(-146, 0, -61, 0, '#243356', '#57889b', '#313057'));
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(-460 + 29 * i, 520);
    c.rotate(i * 0.18 - 0.22);
    rect(0, 3, 206, 135, '#31163866');
    rect(0, 0, 202, 130, i === 2 ? '#ffcd98' : '#d18a79');
    for (let j = 0; j < 9; j++) rect(13, 14 + j * 12, 69 * r() + 67, 3, '#86537184');
    c.restore();
  }
  line(-390, 587, -246, 626, night, 14);
  line(-389, 585, -246, 624, '#fc6f4c', 8);
  for (let i = 0; i < 3; i++)
    note(824 + r() * 175, 477 + r() * 105, r() * 0.5, '#efad72', ['x = 0', '...', 'LOOP'][i]);
  // Steaming enamel mug
  oval(738, 590, 88, 21, '#46233e99');
  oval(799, 530, 40, 41, '#ffcc7b');
  oval(799, 530, 26, 28, '#653044');
  box(658, 473, 126, 114, 25, lin(658, 0, 788, 0, '#ffaa62', '#fa553b', '#a7333d', '#521d35'));
  oval(721, 477, 63, 16, '#ffdfa1');
  oval(721, 479, 55, 11, '#482637');
  star(714, 534, 28, ivory, 1);
  // Headphones left on the table
  path('M-648 573 C-709 450 -441 430 -466 562', null, night, 30);
  for (let x of [-646, -472]) {
    oval(x, 571, 47, 65, night, -0.27);
    oval(x - 5, 568, 39, 53, '#594467', -0.27);
    oval(x - 6, 567, 26, 38, '#26203b', -0.27);
    star(x - 6, 566, 15, '#dc8056');
  }
  rect(-1160, -690, 2800, 1600, radial(261, 115, 1577, '#0c0e2c00', '#0c0e2c00', '#100c2a2b', '#0c1027c9'));
  speckle(2800, 1600, 9);
}
function room() {
  if (!roomArt) roomArt = bake(2800, 1600, buildRoom);
  local(0, 32, EX, EY);
  c.drawImage(roomArt, -1160, -690);
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    for (let k = 0; k < 26; k++) {
      let a = k / 25;
      c.lineTo(691 + i * 24 + 11 * sin(a * 5 + t * 2 + i), 461 - a * 96);
    }
    c.strokeStyle = vert(365, 96, '#ffedbb00', '#fff1c066');
    c.lineWidth = 4;
    c.stroke();
  }
  let r = rng(711);
  for (let i = 0; i < 58; i++) {
    let x = 384 + r() * 420,
      y = (r() * 500 + t * 14) % 500;
    dot(x + sin(t + i) * 18, y, r() * 2.4 + 0.4, '#fff8beb3');
  }
}
