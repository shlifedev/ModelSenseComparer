'use strict';
const $ = (id) => document.getElementById(id),
  screenCanvas = $('screen'),
  ctx = screenCanvas.getContext('2d', { alpha: false });
const params = new URLSearchParams(location.search),
  testing = params.get('verify') === '1';
const mod = (x) => ((x % 90) + 90) % 90;
const track = [
  [0, 0],
  [4, 2.15],
  [8.2, 3.98],
  [11, 4.83],
  [15, 5.57],
  [19, 6.43],
  [22, 7.45],
  [26, 9.06],
  [31, 11.88],
  [35, 15.12],
  [40, 20.59],
  [44, 24.29],
  [48, 27.61],
  [51, 29.47],
  [55, 33.81],
  [59, 37.37],
  [62, 40.14],
  [65, 44.82],
  [69, 51.28],
  [73, 56.91],
  [76, 59.57],
  [77.9, 60.89],
  [79.3, 61.39],
  [80.5, 61.96],
  [82.9, 63.71],
  [85, 64.79],
  [90, 68],
];
function scaleAt(sec) {
  let i = 0;
  while (i < track.length - 2 && sec > track[i + 1][0]) i++;
  const [a, b] = track[i],
    [d, e] = track[i + 1],
    k = (sec - a) / (d - a);
  const slope = (j) => {
    const [x, y] = track[j - 1] || [-5, -3.21],
      [u, v] = track[j + 1] || [94, 70.15];
    return (v - y) / (u - x);
  };
  return mix(b, e, k * k * (3 - 2 * k)) + (d - a) * k * (1 - k) * ((1 - k) * slope(i) - k * slope(i + 1));
}
function render(context, seconds) {
  c = context;
  t = mod(seconds);
  z = scaleAt(t);
  const width = c.canvas.width;
  H = c.canvas.height;
  W = max(width, H * 1.14);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  rect(0, 0, width, H, spaceInk);
  // Smooth reframing on the same ray. Keep the displacement periodic at the seam.
  const p = (a, w) => exp(-((min(abs(z - a), 68 - abs(z - a)) / w) ** 2));
  anchorX =
    width / 2 +
    W *
      (-0.063 * p(0.93, 1.61) -
        0.047 * p(4.18, 1.82) +
        0.079 * p(28.25, 1.67) +
        0.126 * p(37.61, 1.75) +
        0.084 * p(60.31, 1.23) +
        0.148 * p(63.72, 1.16));
  anchorY =
    H / 2 +
    W *
      (-0.107 * p(0.48, 1.36) -
        0.067 * p(3.31, 1.04) -
        0.093 * p(5.29, 0.951) +
        0.023 * p(9, 1.5) -
        0.067 * p(28.56, 1.86) -
        0.022 * p(60.55, 1.3) -
        0.092 * p(63.74, 1.21));
  if (z > 59.5) {
    z -= 68;
    game();
    z += 68;
  }
  if (z > 58.5 || z < 2.9) {
    if (z < 2.9) {
      game();
      z += 68;
      drawMoth();
      z -= 68;
    } else drawMoth();
  }
  if (z >= 25.5 && z < 66.25) space();
  if (z > 8.5 && z < 38.5) planet();
  if (z > 5.44 && z < 24) city();
  if (z > 2.9 && z < 15.84) room();
  if (z >= 2.9 && z < 15.84) game();
  if (z > 5.44 && z < 15.84) rainWindow();
  if (z > 5.97 && z < 13.28) rain();
  if (z >= 10 && z < 29.9) storms();
  c.setTransform(1, 0, 0, 1, 0, 0);
  // Lens falloff stays fixed on the image plane.
  rect(
    0,
    0,
    width,
    H,
    radial(width * 0.5, H * 0.5, hypot(width, H) * 0.52, '#09042600', '#09042600', '#09042607', '#07062150'),
  );
}
function median(values) {
  let sorted = values.slice().sort((x, y) => x - y);
  return (sorted[floor((sorted.length - 1) / 2)] + sorted[floor(sorted.length / 2)]) / 2;
}
function diff(a, b) {
  let total = 0;
  for (let i = 0; i < a.length; i += 4)
    total += abs(a[i] - b[i]) + abs(a[i + 1] - b[i + 1]) + abs(a[i + 2] - b[i + 2]);
  return (4 * total) / (3 * a.length);
}
function plot(series, suspects = []) {
  let p = $('plot').getContext('2d');
  p.fillStyle = '#121932';
  p.fillRect(0, 0, 1800, 360);
  p.font = '22px monospace';
  const high = max(20, ceil(max(...series) / 10) * 10);
  for (let i = 0; i <= 4; i++) {
    p.fillStyle = '#9aa9cf';
    p.fillText(((high * i) / 4).toFixed(1), 10, 304 - 66 * i);
    p.fillStyle = '#27314c';
    p.fillRect(81, 298 - 66 * i, 1670, 2);
  }
  for (let i = 0; i <= 90; i += 10) {
    p.fillStyle = '#a5b9dc';
    p.fillText(i + 's', 75 + i * 18.5, 340);
  }
  p.beginPath();
  series.forEach((d, i) => p.lineTo(81 + i * 1.85, 298 - (264 * d) / high));
  p.lineWidth = 3;
  p.strokeStyle = '#83efd2';
  p.stroke();
  for (let i of suspects) {
    p.fillStyle = '#ff7c75';
    p.fillRect(80 + i * 1.85, 23, 4, 275);
  }
}
async function verify() {
  window.__verify = { done: false, checks: [] };
  document.querySelector('main').hidden = true;
  $('report').hidden = false;
  const sample = makeCanvas(192, 108),
    sc = sample.getContext('2d', { alpha: false, willReadFrequently: true });
  $('preview').appendChild(sample);
  let last,
    first,
    series = [],
    prevZoom = -1,
    minStep = Infinity,
    repeat;
  let lastYield = performance.now();
  for (let i = 0; i <= 900; i++) {
    render(sc, i / 10);
    const current = sc.getImageData(0, 0, 192, 108).data;
    if (i) series.push(diff(last, current));
    else first = current;
    if (i === 900) repeat = diff(first, current);
    last = current;
    let zoom = scaleAt(i / 10);
    minStep = min(minStep, zoom - prevZoom);
    prevZoom = zoom;
    if (performance.now() - lastYield > 120 || !i) {
      $('status').textContent = '인접 프레임 비교 중  ' + i + ' / 900  ·  ' + (i / 10).toFixed(1) + '초';
      plot(series);
      await new Promise((r) => setTimeout(r, 0));
      lastYield = performance.now();
    }
  }
  // An isolated outlier must clear both a relative and an absolute margin.
  let suspects = [];
  for (let i = 0; i < series.length; i++) {
    let neighbors = [];
    for (let j = -10; j <= 10; j++) if (abs(j) > 1) neighbors.push(series[(900 + i + j) % 900]);
    let nearby = median(neighbors);
    let margin = series[i] - nearby * 2.5;
    if (margin > 4 || series[i] > 54) suspects.push(i);
  }
  let seam = series[899],
    baseline = median([...series.slice(889, 899), ...series.slice(0, 10)]),
    limit = baseline * 1.75 + 1;
  const num = (x) => Number(x.toFixed(3));
  const checks = [
    { name: '0.1초 간격 비교 횟수', pass: series.length === 900, measured: series.length, expected: 900 },
    { name: '컷 의심 지점 수', pass: !suspects.length, measured: suspects.length, expected: 0 },
    {
      name: '루프 직전과 첫 화면의 평균 차이',
      pass: seam <= limit,
      measured: num(seam),
      expected: '≤ ' + num(limit),
    },
    { name: '0초와 90초의 평균 차이', pass: repeat === 0, measured: repeat, expected: 0 },
    { name: '최소 줌 증가량', pass: minStep > 0, measured: num(minStep), expected: '> 0 stop' },
    { name: '누적 배율', pass: scaleAt(90) > log2(1e20), measured: 2 ** scaleAt(90), expected: '> 10²⁰' },
  ];
  plot(series, suspects);
  $('status').textContent =
    'RGB 평균 절대 차이  ·  192 × 108  ·  중앙값 ' +
    num(median(series)) +
    '  ·  최대 ' +
    num(max(...series)) +
    '  ·  이음매 주변 중앙값 ' +
    num(baseline) +
    (suspects.length ? '  ·  재검토 ' + suspects.map((i) => (i / 10).toFixed(1) + '초').join(', ') : '');
  for (let check of checks) {
    const row = document.createElement('div');
    row.innerHTML =
      '<b class="' +
      (check.pass ? 'pass' : 'fail') +
      '">' +
      (check.pass ? '통과' : '확인') +
      '</b><span>' +
      check.name +
      '</span><small>' +
      check.measured +
      '  /  ' +
      check.expected +
      '</small>';
    $('checks').appendChild(row);
  }
  window.__frameDiffs = series;
  window.__verify = { done: true, checks };
}
if (testing) verify();
