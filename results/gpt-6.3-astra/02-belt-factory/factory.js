'use strict';
function path(w, points, last = 0) {
  const cells = [];
  for (let k = 1; k < points.length; k++) {
    let [x, y] = points[k - 1],
      [a, b] = points[k];
    let d = a > x ? 0 : a < x ? 2 : b > y ? 1 : 3;
    while (x !== a || y !== b) {
      cells.push(w.add(emptySpec('belt', x, y, d)));
      x += DX[d];
      y += DY[d];
    }
  }
  cells.push(w.add(emptySpec('belt', ...points.at(-1), last)));
  return cells;
}
function starter() {
  const w = new World(),
    add = (...args) => w.add(emptySpec(...args));
  add('gen', -3, -5);
  add('pole', -6, -1);
  add('pole', 1, -4);
  add('pole', 0, 0);
  add('pole', 6, 0);
  add('pole', -4, 3);
  add('miner', -8, -3, 0, 1);
  add('miner', -8, 1, 0, 2);
  path(w, [
    [-6, -3],
    [-4, -3],
    [-4, -2],
  ]);
  path(w, [
    [-6, 1],
    [-5, 1],
    [-5, 2],
    [-4, 2],
  ]);
  add('arm', -3, -2);
  add('arm', -3, 2);
  add('furnace', -2, -2, 0, 3);
  add('furnace', -2, 1, 0, 4);
  path(w, [
    [0, -2],
    [2, -2],
    [2, -1],
  ]);
  add('arm', 3, -1);
  add('assembler', 4, -2, 0, 5);
  path(
    w,
    [
      [6, -2],
      [8, -2],
    ],
    1,
  );
  add('box', 8, -1);
  path(w, [
    [0, 1],
    [3, 1],
    [3, 3],
    [5, 3],
  ]);
  add('box', 6, 3);
  w.rebuild();
  for (let i = 0; i < 840; i++) w.step();
  return w;
}
function demo() {
  const w = starter(),
    add = (...args) => w.add(emptySpec(...args));
  const loops = [];
  // Each block has independent mines, smelters and buffers, surrounded by a long freight loop.
  for (let j = -4; j <= 4; j++)
    for (let i = -6; i <= 6; i++) {
      if (!i && !j) continue;
      const x = i * 34 - 16,
        y = j * 14 - 6;
      loops.push(
        ...path(
          w,
          [
            [x, y],
            [x + 31, y],
            [x + 31, y + 11],
            [x, y + 11],
            [x, y + 1],
          ],
          3,
        ),
      );
      add('gen', x + 14, y + 5);
      add('pole', x + 6, y + 5);
      add('pole', x + 24, y + 6);
      for (let q = 0; q < 2; q++) {
        let v = y + 2 + 6 * q,
          m = (i + j + q) & 1;
        add('miner', x + 3, v, 0, m + 1);
        path(w, [
          [x + 5, v],
          [x + 8, v],
        ]);
        add('arm', x + 9, v);
        add('furnace', x + 10, v, 0, m + 3);
        path(w, [
          [x + 12, v],
          [x + 15, v],
        ]);
        add('tunnel', x + 16, v);
        add('tunnel', x + 19, v);
        path(w, [
          [x + 20, v],
          [x + 21, v],
        ]);
        if (!m) {
          add('arm', x + 22, v);
          add('assembler', x + 23, v, 0, 5);
          path(w, [
            [x + 25, v],
            [x + 26, v],
            [x + 26, v + 1],
            [x + 28, v + 1],
          ]);
          add('box', x + 29, v + 1);
        } else {
          add('split', x + 22, v);
          path(w, [
            [x + 23, v],
            [x + 27, v],
          ]);
          add('arm', x + 28, v);
          path(w, [
            [x + 22, v + 1],
            [x + 27, v + 1],
          ]);
          add('arm', x + 28, v + 1);
          add('box', x + 29, v);
          add('box', x + 29, v + 1);
        }
      }
    }
  w.rebuild();
  for (let b of loops)
    for (let l = 0; l < 2; l++) {
      const lane = b.slots[l];
      const idx = (l + (b.d > 1 ? 1 : 0)) % 2;
      if (idx >= lane.length) continue;
      let i = 1 + Math.floor(hash(b.x + l, b.y) * 6);
      lane[idx].i = i;
      w.made[i]++;
    }
  for (let i = 0; i < 540; i++) w.step();
  return w;
}
function fixture(type) {
  const w = new World(),
    add = (...args) => w.add(emptySpec(...args));
  let feeds = [],
    binsOut = [];
  let feed = (x, y, d = 0) => {
    let a = add('belt', x, y, d);
    feeds.push(a);
  };
  feed(-4, 0);
  path(w, [
    [-3, 0],
    [-1, 0],
  ]);
  if (type === 'curve') {
    path(
      w,
      [
        [0, 0],
        [0, 4],
      ],
      1,
    );
    binsOut.push(add('box', 0, 5));
  } else {
    if (type === 'merge') {
      feed(0, -4, 1);
      path(
        w,
        [
          [0, -3],
          [0, -1],
        ],
        1,
      );
    }
    if (type === 'split') {
      add('split', 0, 0);
      path(
        w,
        [
          [0, 1],
          [0, 4],
        ],
        1,
      );
      binsOut.push(add('box', 0, 5));
    } else if (type === 'tunnel') {
      add('tunnel', 0, 0);
      add('tunnel', 6, 0);
    } else add('belt', 0, 0);
    let n = type === 'tunnel' ? 7 : 1;
    path(w, [
      [n, 0],
      [n + 3, 0],
    ]);
    binsOut.push(add('box', n + 4, 0));
  }
  w.rebuild();
  function fill() {
    for (let k = 0; k < feeds.length; k++)
      for (let lane of feeds[k].slots)
        if (!lane[0].i) {
          lane[0].i = k + 1;
          w.made[k + 1]++;
        }
  }
  return { w, fill, counts: () => binsOut.map((b) => b.inv[1] + b.inv[2]) };
}
function throughput(type) {
  const { w, fill, counts } = fixture(type),
    warm = 600,
    seconds = 192;
  function run(ticks) {
    for (let k = 0; k < ticks; k++) {
      fill();
      w.step();
    }
  }
  run(warm);
  let start = counts();
  run(seconds * TICKS);
  let delta = counts().map((v, i) => v - start[i]);
  let value = delta.reduce((a, b) => a + b, 0) / seconds;
  const ideal = (TICKS / PULSE / 2) * 2;
  const balanced = type !== 'split' || Math.abs(delta[0] - delta[1]) <= 2;
  return {
    name:
      { straight: '직선', curve: '곡선', merge: '측면 합류', split: '분배기', tunnel: '지하 벨트' }[type] +
      ' 처리량',
    pass:
      Math.abs(value - ideal) <= ideal * 0.01 &&
      balanced &&
      (type !== 'merge' || (w.stock()[2] > 0 && w.list.at(-1).inv[2] > 0)),
    measured: value.toFixed(3) + ' 개/초' + (type === 'split' ? ' (' + delta.join(' / ') + ')' : ''),
    expected: ideal.toFixed(3) + ' 개/초 ±1%',
  };
}
function testWorld() {
  const w = starter();
  const add = (...args) => w.add(emptySpec(...args));
  add('miner', -8, 6, 0, 1);
  path(w, [
    [-6, 6],
    [-4, 6],
  ]);
  add('miner', -5, 9, 3, 2);
  path(
    w,
    [
      [-5, 8],
      [-5, 7],
    ],
    3,
  );
  add('split', -3, 6);
  add('tunnel', -2, 6);
  add('tunnel', 4, 6);
  add('box', 5, 6);
  path(w, [
    [-3, 7],
    [-3, 8],
    [1, 8],
  ]);
  add('box', 2, 8);
  add('gen', -1, 10);
  add('pole', -7, 8);
  w.rebuild();
  return w;
}
// Use the same operations as the inspector to exercise every recipe, research,
// inventory recovery on recipe changes, and final assembly within the audit.
function advanceAudit(w) {
  const add = (...args) => w.add(emptySpec(...args));
  const configure = (r) => {
    w.remove(w.at(4, -2));
    add('assembler', 4, -2, 0, r);
  };
  if (w.made[5] >= 30 && !w.at(10, -1)) {
    configure(6);
    add('lab', 10, -1);
    add('pole', 9, 2);
    add('gen', 10, 2);
    add('arm', 9, -1);
    w.rebuild();
  }
  if (w.made[6] >= 360 && w.research >= 60 && !w.at(10, 5)) {
    configure(5);
    add('assembler', 10, 5, 0, 7);
    add('pole', 12, 4);
    add('belt', 12, 5);
    add('box', 13, 5);
    w.rebuild();
  }
  if (w.research === 100 && !w.at(14, 5)) {
    add('rocket', 14, 5);
    w.rebuild();
  }
  if (w.at(4, -2).r === 6) w.transfer(w.at(4, -2));
  if (w.at(10, 5) && w.made[7] < 160) w.transfer(w.at(10, 5));
  if (w.at(10, -1)) w.transfer(w.at(10, -1));
  if (w.at(14, 5)) w.transfer(w.at(14, 5));
}
function conservation() {
  const w = testWorld(),
    begin = w.tick;
  for (let k = 1; k <= 100000; k++) {
    if (k % 300 === 0) advanceAudit(w);
    w.step();
    const stock = w.stock();
    for (let i = 1; i < stock.length; i++)
      if (w.made[i] !== stock[i] + w.used[i]) {
        return { name: '아이템 보존', pass: false, measured: k + '틱 · ' + ITEMS[i], expected: '매 틱 오차 0' };
      }
  }
  return {
    name: '아이템 보존',
    pass: w.made.slice(1).every((n) => n > 0) && w.parts === 60,
    measured: (w.tick - begin).toLocaleString() + '틱 · 오차 0 · 부품 ' + w.parts + '개',
    expected: '매 틱 8종 오차 0 · 부품 60개',
  };
}
function replay() {
  const w = testWorld();
  for (let i = 1; i <= 24777; i++) {
    if (i % 300 === 0) advanceAudit(w);
    w.step();
  }
  const w2 = World.load(w.save());
  for (let i = 0; i < 10000; i++) {
    w.step();
    w2.step();
  }
  const pass = w.save() === w2.save();
  return {
    name: '저장 · 복원',
    pass,
    measured: '10,000틱 뒤 ' + (pass ? '일치' : '불일치'),
    expected: '전체 상태 일치',
  };
}
