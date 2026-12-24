'use strict';
const gold = '#efb654',
  pale = '#fff0b6',
  ebony = '#100f1c',
  steel = '#293047',
  cyan = '#7fffff',
  red = '#fa3f2c';
let wingArt, crownArt, lanceArt, bodyArt, legArt, knightArt, swordArt;
function aureole() {
  group(230, 230);
  glow(0, 0, 207, '#ff9437af');
  for (let r of [82, 100, 105, 125, 132, 140, 153]) {
    disc(0, 0, r, null, '#6a351c', r === 132 ? 7 : 2);
    disc(0, 0, r, null, r === 132 ? gold : pale, r === 132 ? 4 : 1.4);
  }
  for (let i = 0; i < 72; i++) {
    group(0, 0, (i * TAU) / 72);
    let l = i % 6 ? (i % 3 ? 12 : 31) : 78;
    if (l > 20) {
      poly([0, -131 - l, -7, -137, 0, -112, 7, -137], '#632c1b', gold, 1.6);
      poly([0, -132 - l, 0, -124, 5, -137], '#fff19b');
      if (l > 40) {
        diamond(0, -139, 5, pale);
        star(0, -211, 8, pale);
      }
    } else line(0, -143, 0, -151, pale, 2);
    line(0, -99, 0, i % 3 ? -94 : -87, gold, 1.8);
    if (i % 3 === 0) {
      diamond(0, -112, 4, '#642716', pale);
      line(-5, -113, -9, -118, pale, 1.5);
    }
    end();
  }
  end();
}
function wing() {
  group(12, 250);
  // Three overlapping fans of steel feathers, each with a split vane and gold spine.
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 10; i++) {
      let t = i / 9,
        len = (345 - row * 81) * (1 - 0.32 * t) + sin(i * 83 + row) * 12;
      group(27 + t * 22, 9 + t * 62, -0.52 + t * 1.21 - row * 0.057, len / 300, 1 - row * 0.12);
      ink(
        'M-23 7 Q32 -50 116 -22 Q214 -15 300 -84 Q266 -21 207 1 L230 -5 Q176 25 135 27 L149 32 Q39 57 -23 7Z',
        grad(34, -49, 63, 40, '#536077', '#202238', '#0c0c18', '#060a12'),
        '#0b0d1b',
        3
      );
      ink(
        'M-14 0 Q30 -36 103 -21 Q234 0 300 -84 Q244 -9 151 -8 Q37 -21 -14 0Z',
        row === 2 ? '#6a4b3e' : '#323347'
      );
      ink('M-9 0 Q37 -37 108 -23 Q224 -7 300 -84', null, row === 2 ? '#d5964a' : '#e6a864', 2.4);
      ink(
        'M20 5 Q64 -9 99 -6 Q226 4 287 -66 Q218 -3 150 3 L170 7 Q108 1 87 4Z',
        row === 2 ? '#f1b959' : '#6d4b3e'
      );
      ink('M146 18 L204 6 L179 17 L187 16 L127 38 L143 27 L120 31Z', '#080c17');
      if (row > 0) ink('M28 3 L97 -6 L136 -1 L95 7Z', '#2c1520', gold, 1.2);
      if (row === 2) {
        diamond(92, 0, 4, '#ffa13a');
        diamond(106, 0, 2, pale);
      }
      end();
    }
  end();
}
function spear() {
  group(389, 60);
  rect(-250, -6, 427, 13, vert(-6, 7, '#ffcd73', '#61352b', '#150f1e', '#8f5033'));
  for (let i = -118; i < 168; i += 17) {
    line(i, -6, i + 4, 5, '#bd7848', 2);
  }
  ink('M153 0 L181 -12 L220 0 L181 12Z', '#161121', gold, 3);
  diamond(185, 0, 5, red);
  ink(
    'M-385 0 L-188 -34 L-131 -21 L-84 -50 L-108 -15 L-68 0 L-108 15 L-84 50 L-131 21 L-188 34Z',
    ebony,
    gold,
    3
  );
  ink('M-385 0 L-186 -33 L-136 -17 L-192 -21Z M-385 0 L-186 33 L-136 17 L-192 21Z', pale);
  ink('M-378 0 L-194 -13 L-122 0 L-194 13Z', '#b42a1c', '#f8983a', 2);
  ink('M-374 0 L-192 -4 L-147 0 L-192 4Z', '#fff29b');
  ink('M-240 -33 L-159 -28 L-98 0 L-159 28 L-240 33 L-163 17 L-139 0 L-163 -17Z', '#593229', gold, 2);
  ink('M-211 0 L-146 -18 L-75 0 L-146 18Z', '#1d1420', gold, 2);
  ink('M-182 0 L-146 -9 L-106 0 L-146 9Z', '#ff4628');
  glow(-147, 0, 36, '#ff511b');
  star(-147, 0, 14, pale);
  for (let i = 0; i < 3; i++) {
    diamond(-74 + i * 11, 0, 6, '#231728', gold);
  }
  end();
}
function bossChest() {
  group(150, 242);
  const brass = grad(-69, -90, 76, -18, '#ffda7a', '#83502d', '#292034', '#a26432', '#ffdb86');
  const armor = grad(-60, 0, 64, 0, '#3d4456', '#10111e', '#262338', '#090a16');
  ink('M-74 -78 L-43 -95 L48 -92 L76 -70 L38 4 L55 29 L0 43 L-52 26 L-35 -2Z', armor, '#0a0d18', 4);
  for (let s of [-1, 1]) {
    group(0, 0, 0, s, 1);
    for (let i = 0; i < 4; i++) {
      group(0, 5 - i * 16);
      ink('M0 -4 L48 -37 L44 -6 L0 21Z', armor, '#8d5831', 2);
      ink('M0 21 L44 -6 L53 -21 L44 2Z', '#b67b3a');
      end();
    }
    ink('M0 -71 Q39 -98 96 -67 L68 -50 L78 -53 L29 -37 L0 -12Z', armor, gold, 2);
    ink('M5 -53 L75 -72 L36 -59 L8 -31 L29 -56Z', brass);
    ink('M43 -72 Q78 -119 111 -110 L136 -145 L119 -79 L84 -47Z', ebony, gold, 2);
    ink('M43 -74 L82 -94 L121 -98 L97 -79 L136 -85 L97 -58 L74 -57Z', brass, '#69391e', 1.8);
    ink('M51 -71 L98 -88 L79 -67 L112 -74 L89 -56Z', armor, gold, 1.4);
    ink('M29 -85 L62 -127 L59 -96 L100 -122 L73 -79 L51 -66Z', armor, gold, 2);
    ink('M23 -80 Q38 -113 44 -144 L50 -112 L43 -77Z', brass);
    end();
  }
  ink('M-23 -74 L0 -87 L23 -74 L0 -11Z', ebony, gold, 3);
  ink('M-10 -62 L0 -83 L10 -62 L0 -29Z', '#fa4a19');
  glow(0, -58, 36, '#ff6525ba');
  star(0, -61, 13, '#fff6b6');
  // Visor and split crown
  group(-7, -112, -0.09);
  ink('M-31 -22 L-13 -45 L22 -37 L34 -10 L15 28 L-5 46 L-25 27Z', '#100e1b', gold, 2.5);
  for (let s of [-1, 1]) {
    group(0, 0, 0, s, 1);
    ink('M4 -14 Q48 -27 70 -98 L61 -41 L41 -15 L60 -29 L25 11 L16 35 L20 3Z', brass, gold, 1.5);
    ink('M2 -10 Q32 -22 60 -68 L41 -29 L8 -2Z', '#171421');
    ink('M-1 -16 L32 -89 L26 -33 L9 -3 L4 21Z', armor, gold, 2.5);
    ink('M-1 -13 L28 -72 L11 -21Z', gold);
    ink('M19 7 L37 -4 L22 29 L3 44Z', brass);
    end();
  }
  ink('M-11 -21 L0 -118 L12 -21 L1 6Z', brass, pale, 1.8);
  ink('M-6 -25 L0 -64 L6 -25 L0 -9Z', ebony);
  ink('M-32 -3 L-6 3 L20 -2 L-6 10Z', '#ff3a16');
  glow(-10, 4, 23, '#ff3c1fa8');
  line(-44, 0, 9, 6, '#ff812e', 1.7);
  ink('M-31 0 L-7 4 L9 2 L-7 7Z', '#fff9a6');
  end();
  end();
}
function bossLeg() {
  group(54, 18);
  ink('M-31 -13 L24 -8 L20 51 L12 94 L20 121 L-42 119 L-19 100 L-21 66Z', '#0e1020', '#86502e', 2);
  ink('M-27 48 L-6 60 L27 34 L13 81 L-9 106Z', '#303042', gold, 1.6);
  ink('M-21 58 L-7 68 L-11 98Z M-44 119 L-16 104 L11 109 L-15 111Z', gold);
  ink('M-39 19 L-6 30 L27 10 L7 47 L-17 60Z', ebony, gold, 2);
  diamond(-11, 39, 6, '#fe8a36');
  end();
}
// Streamers are strips with independently phased edges.
function ribbon(x, y, length, dy, width, t, col, trim, amp = 1) {
  const ps = [],
    back = [];
  for (let i = 0; i <= 26; i++) {
    let k = i / 26,
      u = x + length * k,
      v = y + dy * k + sin(k * 6.5 - t * 4) * 23 * k * amp + sin(k * 14 - t * 5) * 9 * k * amp;
    let w = width * (1 - k ** 2) * (0.8 + 0.16 * sin(k * 9 - t * 3));
    ps.push(u, v - w);
    back.unshift(u, v + w);
  }
  poly([...ps, ...back], col);
  if (trim) poly(ps, null, trim, 1.8);
}
function lord(t, o) {
  let { swing, tilt, lift, fly, spread, fall, halo, phase } = o;
  group(0, 0, tilt);
  group(4, -98, t * 0.075, halo);
  c.drawImage(crownArt, -230, -230, 460, 460);
  end();
  for (let s of [1, -1]) {
    group(13 * s, -67, s * (-0.17 + sin(t * 1.9) * 0.064 + spread), s * (s < 0 ? 0.79 : 1.02), 0.94);
    c.drawImage(wingArt, -12, -250, 423, 505);
    end();
    if (phase === 3) {
      group(s * 14, -29, s * (0.95 + sin(t * 2) * 0.09), s * 0.83, 0.69);
      c.drawImage(wingArt, -12, -250, 423, 505);
      end();
    }
  }
  ribbon(14, -30, 206, 139 - fly * 300, 52, t * 0.83, '#431520', '#d26239');
  ribbon(-25, -32, -131, 159 - fly * 265, 33, t + 0.4, '#381726', '#ad6338');
  ribbon(29, -72, 303, 152 - fly * 358, 18, t + 0.3, '#93232a', '#fc9d46', 1.44);
  ribbon(11, -61, 243, 200 - fly * 301, 10, t + 0.71, '#6b1324', '#d36239', 1.52);
  for (let s of [1, -1]) {
    group(s * 27, 6, -s * (0.29 + fly * 0.22 + fall * 0.32) + 0.07 * sin(t * 2 + s), -s, 1);
    c.drawImage(legArt, -54, -18, 108, 155);
    end();
  }
  for (let s of [-1, 1]) {
    group(0, 2, -s * 0.06 * sin(t * 2), s, 1);
    ink(
      'M0 -8 L41 -16 L86 92 L74 89 L90 119 L31 100 L27 117 L5 74Z',
      grad(0, 0, 90, 40, '#0d0d19', '#272037', '#080b14'),
      '#b8783b',
      1.7
    );
    ink('M14 19 L38 1 L73 92 L37 77 L46 89Z', null, '#865435', 2);
    ink('M44 2 L104 105 L57 78Z', '#161323', '#d69040', 1.6);
    end();
  }
  ink('M-23 -5 H23 L14 95 L0 138 L-17 86Z', '#5e1723', gold, 2);
  ink('M-14 22 L0 41 L14 22 L0 113Z', '#201224', gold, 1.8);
  diamond(0, 54, 5, gold);
  c.drawImage(bodyArt, -150, -242, 300, 300);
  // Arms follow the lance grip throughout the anticipation and follow-through.
  let handX = -86 - lift * 29,
    handY = -19 - lift * 71;
  for (let s of [1, -1]) {
    let x = s > 0 ? 94 : handX,
      y = s > 0 ? 6 + sin(t * 2) * 6 : handY;
    line(s * 72, -73, s * 106, -32, ebony, 34);
    line(s * 106, -32, x, y, ebony, 29);
    group(s * 102, -37, atan2(-(x - s * 102), y + 37));
    ink('M-21 -22 L0 -11 L22 -24 L13 23 L1 38 L-13 28Z', '#252536', gold, 1.8);
    ink('M-18 -14 L3 1 L19 -14 L10 3 L1 13Z', '#b36a2f');
    end();
  }
  group(handX, handY, swing);
  c.drawImage(lanceArt, -389, -60, 624, 120);
  ink('M-15 -8 L-6 -13 L21 -8 L15 12 L-6 15Z', '#1c1c2b', gold, 2);
  for (let i = -9; i < 13; i += 6) line(i, -6, i + 2, 10, '#997345', 2);
  end();
  end();
}
function knightBody() {
  group(79, 94);
  ink('M-25 -32 Q-3 -56 25 -27 L15 5 L23 23 L-23 18 L-16 1Z', '#131c31', '#080e22', 3);
  ink('M-8 -30 L25 -24 L13 -2 L-3 7 L-14 2 L6 -1 L10 -7 L-13 -10Z', '#54728c');
  ink('M-16 -25 L25 -30 L18 -18 L-7 -13Z', '#e8f9ff');
  ink('M-18 2 L20 7 L18 14 L-25 8Z', '#7a452c', '#ecc064', 1.6);
  ink('M-16 8 L-42 46 L-10 35 L-6 41 L7 15Z M6 13 L22 14 L35 40 L11 31Z', '#141e36', '#afa276', 1.3);
  ink('M-21 -25 L6 -40 L23 -31 L21 -21 L5 -15 L-25 -17 L-39 -24Z', '#961126', '#ff572f', 1.7);
  ink('M-20 -31 L13 -38 L25 -26 L-8 -25 L-34 -18Z', '#f33d29');
  group(3, -42, 0.07);
  ink('M-19 -10 L-8 -22 L9 -21 L22 -10 L18 4 L14 18 L-6 11 L-19 3Z', '#12182c', '#081122', 3);
  ink(
    'M-23 -4 Q-23 -22 -5 -25 L-17 -35 L14 -24 L30 -10 L0 -1 L-8 15 L-24 4Z',
    grad(-13, -24, 1, 9, '#fcffff', '#cfe6ee', '#4c6886', '#162739'),
    '#1c2b3d',
    1.8
  );
  ink('M-21 -9 L-36 -30 L4 -13 L29 -10 L-4 -5 L-13 4 L-18 -3 L-37 -15Z', '#aacde2', '#273a54', 1.2);
  ink('M-35 -29 L3 -14 L-16 -16Z M-18 -22 L2 -19 L30 -10 L5 -14Z M6 -3 L31 -12 L12 -3 L12 11Z', '#fffdf1');
  ink('M-10 -13 L-34 -46 L-2 -23 L5 -16Z', '#e0f8ff', '#294461', 1.3);
  ink('M6 0 L23 -4 L18 1 L6 5Z', cyan);
  glow(16, 0, 12, '#3bcaffb8');
  end();
  ink('M-33 -15 Q-22 -35 1 -18 L-6 -4 L-21 1Z', '#819bb0', '#0f1828', 2);
  ink('M-32 -15 Q-23 -34 1 -18 L-19 -19Z', '#effaff');
  ink('M-24 -8 L-12 -4 L-23 1Z', gold);
  end();
}
function blade() {
  group(32, 27);
  ink('M0 -5 L91 -6 L139 -14 L109 -1 L0 7Z', '#e8ffff', '#50eaff', 1.8);
  ink('M0 -5 L91 -6 L139 -14 L104 -3 L0 0Z', '#498da7');
  ink('M0 -1 L123 -9 L45 0Z', '#a9ffff');
  rect(-27, -3, 31, 7, ebony);
  ink('M-3 -5 L-6 -20 L8 -6 L21 0 L9 5 L-6 21 L-3 6 L-10 0Z', '#4c3834', pale, 2);
  diamond(1, 0, 5, cyan);
  end();
}
function fighter(t, o) {
  const { stride, tilt, arm, fly, run, guard } = o;
  group(0, 0, tilt);
  for (let s of [-1, 1]) {
    group(s * 8, 12, -s * (0.42 + stride * 0.62 + fly * 0.09));
    ink('M-11 -2 H10 L9 24 L4 43 L16 49 L15 53 L-9 52 L-8 23Z', '#10192c', '#091026', 2);
    ink('M-11 17 L1 23 L10 15 L4 39 L-8 42Z', '#3c546f', '#c3d9e7', 1.4);
    ink('M-4 23 L9 16 L3 32Z', '#a1c1d2');
    line(-6, 44, 7, 44, gold, 2);
    end();
  }
  group(-9, -18, fly * 0.65 + run * 0.32);
  ribbon(0, 1, -133 - run * 35, 78 - fly * 172 - run * 45, 31, t, '#72152a', '#ff7953');
  ribbon(-5, 7, -111 - run * 31, 85 - fly * 176 - run * 63, 26, t + 0.24, '#ba1926', '#f85734');
  ribbon(-9, 1, -148 - run * 34, 71 - fly * 168 - run * 53, 7, t + 0.47, '#f54327');
  end();
  ribbon(-14, -26, -178 - run * 42, -16 - fly * 132, 9, t + 0.37, '#e62921', '#ffb467', 1.3);
  ribbon(-18, -26, -122 - run * 50, -41 - fly * 112, 5, t + 0.06, '#ad1322', '#ff6644', 1.1);
  group(9, -60, -0.34 + run * 0.2);
  ribbon(-7, 0, -91, -31 - fly * 59, 8, t + 0.23, '#e0241e', '#ff9670', 0.62);
  end();
  c.drawImage(knightArt, -79, -94, 158, 165);
  let x = 36 + 13 * run - guard * 9,
    y = 7 - guard * 9 + sin(arm) * 11;
  line(-16, -8, -2, 10, '#101629', 17);
  line(-2, 10, x, y, '#11192d', 16);
  poly([-7, 2, 13, 5, x, y - 7, x - 3, y + 8, 3, 17, -12, 14], '#43607b', '#b5d1e1', 2);
  line(2, 7, x, y - 5, pale, 2);
  group(x, y, arm);
  glow(59, 0, 53, '#29ddff45');
  c.drawImage(swordArt, -32, -27, 181, 54);
  diamond(-11, 0, 9, '#252938', pale, 1.4);
  end();
  end();
}
function prepareKnights() {
  wingArt = bake(423, 505, wing, 1.6);
  crownArt = bake(460, 460, aureole, 1.5);
  lanceArt = bake(624, 120, spear, 1.65);
  bodyArt = bake(300, 300, bossChest, 2);
  legArt = bake(108, 155, bossLeg, 1.8);
  knightArt = bake(158, 165, knightBody, 2.25);
  swordArt = bake(181, 54, blade, 2);
}
