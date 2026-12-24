// Procedural Canvas2D Travel Landscape Painter (60 distinct scenes, zero external images).
// Uses deterministic seeded PRNG + 1D/2D smooth fBM noise, atmospheric scattering gradients,
// celestial bodies (sun, moon, stars, milky way, aurora), 10 distinct scene archetypes,
// reflections, weather particles, and an LRU bitmap/dataURL cache for instant 60FPS rendering.

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise1D(seed) {
  const rng = mulberry32(seed * 7919 + 17);
  const table = new Float32Array(256);
  for (let i = 0; i < 256; i++) table[i] = rng();
  const sample = (x) => {
    const xi = Math.floor(x);
    const xf = x - xi;
    const u = xf * xf * (3 - 2 * xf);
    const a = table[((xi % 256) + 256) % 256];
    const b = table[(((xi + 1) % 256) + 256) % 256];
    return a + (b - a) * u;
  };
  return (x, octaves = 4) => {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += sample(x * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.07;
    }
    return val / norm;
  };
}

// Rich atmospheric palettes tailored to time-of-day, region, and weather
const PALETTES = {
  'dawn-coral':        { sky: ['#1a2346', '#5e4068', '#d9786c', '#f9c79b'], sun: '#fff1d0', sunPos: [0.68, 0.48], far: '#474363', mid: '#2f3047', near: '#192130', water: '#2a3c58', accent: '#f7a278' },
  'spring-canola':     { sky: ['#3b87d6', '#7cb9ea', '#cfe8f8', '#f2f7ec'], sun: '#fffce8', sunPos: [0.24, 0.22], far: '#6d94a8', mid: '#5f8b55', near: '#3d6d35', water: '#4d92b5', accent: '#f3d13b' },
  'noon-turquoise':    { sky: ['#2776c7', '#67b0e8', '#b8e2f6', '#e7f7fb'], sun: '#ffffff', sunPos: [0.76, 0.18], far: '#5b90a6', mid: '#3a7a82', near: '#d9cbb2', water: '#1cb5b8', accent: '#7ce7df' },
  'forest-mist':       { sky: ['#8ea3a6', '#b7c7c5', '#d5e0dc', '#c6d5ce'], sun: '#f4f8f5', sunPos: [0.55, 0.24], far: '#6e877e', mid: '#3c5c4e', near: '#1e352b', water: '#58706b', accent: '#9bb5a6' },
  'sunset-amber':      { sky: ['#28234a', '#7c3c5c', '#df6d43', '#ffbe6b'], sun: '#ffe8a8', sunPos: [0.46, 0.54], far: '#59334b', mid: '#382235', near: '#1d1420', water: '#542d42', accent: '#ff964f' },
  'night-indigo':      { sky: ['#050814', '#0c1632', '#172952', '#263f6d'], sun: '#dce8ff', sunPos: [0.8, 0.22], far: '#14213e', mid: '#0e182e', near: '#080e1d', water: '#0c1830', accent: '#a8c6ff' },
  'bamboo-dawn':       { sky: ['#55786c', '#88aa92', '#c8dec1', '#edf4dd'], sun: '#fff8d4', sunPos: [0.62, 0.28], far: '#567859', mid: '#325a3c', near: '#193821', water: '#3e5e4d', accent: '#b7d98c' },
  'rain-slate':        { sky: ['#384351', '#546170', '#778592', '#95a1aa'], sun: null, sunPos: [0.5, 0.3], far: '#47525e', mid: '#333b45', near: '#212730', water: '#3e4a57', accent: '#f3b768' },
  'dusk-violet':       { sky: ['#222146', '#563c6e', '#a9637e', '#e7a495'], sun: '#ffd9c0', sunPos: [0.3, 0.48], far: '#4b3b5d', mid: '#322943', near: '#1f1b2e', water: '#3f3559', accent: '#ffcb74' },
  'vermilion-morning': { sky: ['#4982bd', '#88bce2', '#d7eaf4', '#f7f3df'], sun: '#fff6d6', sunPos: [0.7, 0.24], far: '#496e57', mid: '#2f533e', near: '#1d3627', water: '#3a6a58', accent: '#e04226' },
  'gold-jade':         { sky: ['#2e7bc4', '#72b1e3', '#c8e4f6', '#eef7fa'], sun: '#fffbe6', sunPos: [0.28, 0.2], far: '#4b7862', mid: '#2e5c45', near: '#1f4130', water: '#2a6357', accent: '#f2c649' },
  'night-lantern':     { sky: ['#0c0f1e', '#171d33', '#272c46', '#3d364d'], sun: '#ffe9be', sunPos: [0.78, 0.2], far: '#202133', mid: '#181826', near: '#11101a', water: '#1b1d30', accent: '#ff9544' },
  'alpine-morning':    { sky: ['#266ec2', '#64a8e3', '#b8dcf7', '#ebf5fc'], sun: '#fffdf2', sunPos: [0.78, 0.2], far: '#8ea8bd', mid: '#647f94', near: '#4f8545', water: '#3e849e', accent: '#eef4fa' },
  'emerald-alpine':    { sky: ['#3876b5', '#7cb3df', '#cbe3f2', '#ebf5f8'], sun: '#fffbe8', sunPos: [0.72, 0.22], far: '#8ba1b2', mid: '#546b7a', near: '#284a3d', water: '#19978e', accent: '#80e5d7' },
  'cloud-drama':       { sky: ['#3c506b', '#6d829c', '#adbccf', '#dae2eb'], sun: '#f7f8fa', sunPos: [0.35, 0.26], far: '#728091', mid: '#4e5968', near: '#3a4a3f', water: '#586d80', accent: '#e6edf4' },
  'meadow-summer':     { sky: ['#2c7ad1', '#70b3ea', '#c1e3fa', '#edf8fc'], sun: '#fffce6', sunPos: [0.22, 0.22], far: '#7c9eb8', mid: '#639754', near: '#417837', water: '#4b8eb0', accent: '#d7a5f5' },
  'enrosadira-rose':   { sky: ['#29315e', '#6f4e7c', '#cf7b87', '#f7bfa8'], sun: '#ffd7b8', sunPos: [0.18, 0.45], far: '#cf7c84', mid: '#564761', near: '#2a3832', water: '#4d4460', accent: '#ff9da6' },
  'night-milkyway':    { sky: ['#050814', '#0b1530', '#16284d', '#233b64'], sun: null, sunPos: [0.5, 0.2], far: '#1b2c4c', mid: '#121f38', near: '#091121', water: '#0e1b33', accent: '#cfe0ff' },
  'lisbon-terracotta': { sky: ['#2f81cf', '#72b6ea', '#c7e3f5', '#f7ebd5'], sun: '#fff8d6', sunPos: [0.76, 0.22], far: '#9d9cb0', mid: '#c66847', near: '#a34832', water: '#3d79a8', accent: '#f7c93b' },
  'morning-ivory':     { sky: ['#7f9bb2', '#abc0cf', '#d8e2e6', '#f4efe6'], sun: '#fffdf5', sunPos: [0.65, 0.28], far: '#91a5b2', mid: '#b8b0a1', near: '#7d7870', water: '#7c9bb0', accent: '#f6ede0' },
  'lisbon-sunset':     { sky: ['#252852', '#7a3e63', '#dc6a48', '#ffba63'], sun: '#ffeca8', sunPos: [0.52, 0.52], far: '#5c3952', mid: '#3a273b', near: '#211826', water: '#7a454f', accent: '#e04836' },
  'algarve-ochre':     { sky: ['#1f78cc', '#5faee8', '#b5e3f8', '#eaf7fc'], sun: '#fffde8', sunPos: [0.5, 0.16], far: '#c78a4a', mid: '#b37134', near: '#7c4b23', water: '#1ba8b8', accent: '#f2c179' },
  'sintra-teal':       { sky: ['#5e7580', '#8aa0a8', '#bac9cc', '#d7e2e0'], sun: null, sunPos: [0.4, 0.25], far: '#536c68', mid: '#2f5249', near: '#1b3830', water: '#436362', accent: '#e3b242' },
  'lisbon-night':      { sky: ['#0c1026', '#182042', '#2b335c', '#453e63'], sun: '#f0e7cf', sunPos: [0.22, 0.22], far: '#282a45', mid: '#1f1e33', near: '#151422', water: '#1c2445', accent: '#ffae52' },
  'alpenglow-dawn':    { sky: ['#162044', '#404c7a', '#9c6e8c', '#efb4a2'], sun: '#ffdfd0', sunPos: [0.82, 0.42], far: '#e88b88', mid: '#56617d', near: '#253147', water: '#344766', accent: '#ff968a' },
  'valley-morning':    { sky: ['#3178bf', '#75b2e3', '#c8e4f5', '#edf6fa'], sun: '#fffbe6', sunPos: [0.78, 0.22], far: '#6b7e8c', mid: '#485a64', near: '#355c3c', water: '#5c9cb5', accent: '#eef7fc' },
  'brienz-rain':       { sky: ['#4f6170', '#778996', '#a8b6be', '#ccd6da'], sun: null, sunPos: [0.5, 0.25], far: '#5c6f78', mid: '#465e57', near: '#6c5a37', water: '#3aa3a6', accent: '#d99e44' },
  'autumn-viaduct':    { sky: ['#3278c0', '#77b2e0', '#cbe2f2', '#f4efe2'], sun: '#fff9e0', sunPos: [0.26, 0.22], far: '#738594', mid: '#b87a2e', near: '#6e4722', water: '#4d7c8a', accent: '#d62d26' },
  'glacier-noon':      { sky: ['#144fa8', '#3c84d6', '#94c6f2', '#e4f3fc'], sun: '#ffffff', sunPos: [0.7, 0.16], far: '#b7d4e8', mid: '#d8eaf6', near: '#eef6fc', water: '#4794cc', accent: '#83d1f5' },
  'snow-village':      { sky: ['#111a33', '#1e2c4f', '#32446c', '#4b5c80'], sun: null, sunPos: [0.5, 0.2], far: '#394866', mid: '#2a354d', near: '#1f283b', water: '#243452', accent: '#ffbe66' },
  'sahara-dawn':       { sky: ['#252754', '#714772', '#d97b62', '#fbd098'], sun: '#fff2cc', sunPos: [0.74, 0.44], far: '#c97851', mid: '#dd8e52', near: '#a85a35', water: '#945344', accent: '#ffe1a6' },
  'atlas-ochre':       { sky: ['#3e7cb8', '#83b2d9', '#d2dfea', '#efe4d0'], sun: '#fff7de', sunPos: [0.3, 0.24], far: '#a67b63', mid: '#9e6243', near: '#7a442b', water: '#4d7863', accent: '#d9a471' },
  'chefchaouen-blue':  { sky: ['#2b78cc', '#6fb3eb', '#bedff8', '#e6f3fc'], sun: '#fffce8', sunPos: [0.75, 0.2], far: '#5c9cd9', mid: '#3a7cc4', near: '#245ca3', water: '#2c6cb0', accent: '#e07a47' },
  'sahara-sunset':     { sky: ['#2c1c3e', '#82344f', '#df6639', '#ffb85c'], sun: '#ffe399', sunPos: [0.36, 0.52], far: '#a34532', mid: '#c45e31', near: '#662b22', water: '#78342d', accent: '#ff9f4d' },
  'atlantic-breeze':   { sky: ['#2b7ac7', '#71b3e6', '#c5e2f5', '#f2efe6'], sun: '#fffbe6', sunPos: [0.68, 0.22], far: '#a69880', mid: '#c9aa7c', near: '#8f724e', water: '#207ea8', accent: '#ffffff' },
  'sahara-night':      { sky: ['#050712', '#0b122b', '#162348', '#253359'], sun: '#e3ecff', sunPos: [0.24, 0.22], far: '#2b283f', mid: '#1f1d30', near: '#141220', water: '#141c33', accent: '#c9dbff' },
  'iceland-aurora':    { sky: ['#040914', '#081829', '#0f2d3f', '#193d4d'], sun: null, sunPos: [0.5, 0.2], far: '#1c3442', mid: '#142633', near: '#0c1822', water: '#0e2433', accent: '#44f2a1' },
  'iceland-rainbow':   { sky: ['#385d82', '#6e97bc', '#b6cfe0', '#e3edf2'], sun: '#fffbe6', sunPos: [0.22, 0.26], far: '#5a6b78', mid: '#3b4a54', near: '#28333b', water: '#3a667a', accent: '#9ae6ff' },
  'black-sand-storm':  { sky: ['#27323f', '#445261', '#6f7e8a', '#9ea9b0'], sun: null, sunPos: [0.5, 0.25], far: '#3e4750', mid: '#252b31', near: '#16191d', water: '#3b4954', accent: '#dde6ec' },
  'jokulsarlon-dawn':  { sky: ['#233054', '#6b5e85', '#c88c9d', '#f5cbba'], sun: '#ffe9d6', sunPos: [0.68, 0.48], far: '#6d7f9c', mid: '#7dbde0', near: '#2b394d', water: '#3f5d7a', accent: '#9fe2ff' },
  'bluelagoon-steam':  { sky: ['#5a7385', '#8aa3b0', '#c0d2d9', '#e3edf0'], sun: null, sunPos: [0.5, 0.3], far: '#4d5861', mid: '#32383e', near: '#1e2226', water: '#78d2e3', accent: '#d8f6fc' },
  'reykjavik-snow':    { sky: ['#1f2d4d', '#3e4e73', '#7a7591', '#c79fa6'], sun: null, sunPos: [0.5, 0.4], far: '#47556e', mid: '#354157', near: '#263042', water: '#334563', accent: '#e36352' },
  'milford-rain':      { sky: ['#2b3b4a', '#4b5f70', '#798d99', '#a5b5bc'], sun: null, sunPos: [0.5, 0.2], far: '#384b54', mid: '#25383e', near: '#16262a', water: '#233a47', accent: '#d9ecf2' },
  'tekapo-night':      { sky: ['#050817', '#0d1838', '#1a2d5c', '#2b4275'], sun: null, sunPos: [0.5, 0.2], far: '#1c2a4d', mid: '#14203b', near: '#1c1530', water: '#112244', accent: '#b77af7' },
  'hooker-morning':    { sky: ['#2572c7', '#66ace3', '#bde0f7', '#ebf6fc'], sun: '#fffdf0', sunPos: [0.76, 0.2], far: '#a8c2d6', mid: '#7d929e', near: '#8a7a47', water: '#588aa3', accent: '#f2f8fc' },
  'wanaka-dusk':       { sky: ['#2b3563', '#785a8a', '#d48592', '#f7c5a8'], sun: '#ffe3c4', sunPos: [0.28, 0.48], far: '#5c587a', mid: '#424261', near: '#293242', water: '#665b80', accent: '#f5b39c' },
  'queenstown-noon':   { sky: ['#1c71c9', '#5daae6', '#b7dff8', '#e6f5fc'], sun: '#ffffff', sunPos: [0.72, 0.18], far: '#6b879e', mid: '#47657a', near: '#356642', water: '#1a6da8', accent: '#8ad8ff' },
  'royspeak-dawn':     { sky: ['#212c57', '#665382', '#cf817c', '#fad09e'], sun: '#ffefc4', sunPos: [0.72, 0.44], far: '#726a87', mid: '#5a5c6b', near: '#4a573a', water: '#dbe2eb', accent: '#ffe1ad' },
  'seorak-autumn':     { sky: ['#2c73bd', '#72aee0', '#c9e2f2', '#f2f0e4'], sun: '#fff9de', sunPos: [0.74, 0.22], far: '#7e8e9c', mid: '#b85035', near: '#7d3020', water: '#4f7a96', accent: '#eb8f2f' },
  'eastsea-sunrise':   { sky: ['#1b2347', '#663c5e', '#d6684b', '#fcbd72'], sun: '#ffefb8', sunPos: [0.58, 0.52], far: '#4e3552', mid: '#2d263d', near: '#24222c', water: '#403452', accent: '#ff974d' },
  'daegwallyeong-snow':{ sky: ['#286ec2', '#6eaee6', '#c5e2f7', '#edf6fc'], sun: '#ffffff', sunPos: [0.24, 0.18], far: '#bdd3e6', mid: '#d8e7f2', near: '#eef5fa', water: '#8bb8db', accent: '#e0e8f0' },
  'namhae-afternoon':  { sky: ['#2d7dc7', '#73b6e8', '#c4e3f6', '#eef6f7'], sun: '#fffbe6', sunPos: [0.28, 0.22], far: '#6290ad', mid: '#6f9654', near: '#4c7538', water: '#2475a8', accent: '#d8cf9c' },
  'gyeongju-night':    { sky: ['#090d1e', '#131b36', '#212c4f', '#313d63'], sun: '#fff2cc', sunPos: [0.24, 0.22], far: '#1c243d', mid: '#141a2e', near: '#0d1221', water: '#10182d', accent: '#ffba59' },
  'suncheon-gold':     { sky: ['#312a4f', '#82465e', '#dc7644', '#ffbf66'], sun: '#ffe8a3', sunPos: [0.6, 0.48], far: '#6b444f', mid: '#9e6b36', near: '#5e3f1f', water: '#a66a42', accent: '#ffd278' },
  'fitzroy-fire':      { sky: ['#172145', '#4c3e6b', '#b8545c', '#f5a578'], sun: '#ffdfb8', sunPos: [0.84, 0.44], far: '#e65a4c', mid: '#5e4c5e', near: '#5e2c26', water: '#394361', accent: '#ff7052' },
  'perito-blue':       { sky: ['#236fc2', '#6ab0e6', '#c2e1f5', '#ebf6fc'], sun: '#ffffff', sunPos: [0.28, 0.18], far: '#92bad6', mid: '#78c3e6', near: '#355066', water: '#40859e', accent: '#a8ebff' },
  'torres-wind':       { sky: ['#2a588a', '#6492bd', '#b3cde0', '#e3edf2'], sun: '#f7f9fc', sunPos: [0.32, 0.26], far: '#6b7e91', mid: '#4c5b69', near: '#635c42', water: '#2b8a91', accent: '#dfe9f0' },
  'tres-laguna':       { sky: ['#405b78', '#7591ab', '#b5c6d4', '#dfe7ed'], sun: null, sunPos: [0.5, 0.24], far: '#627382', mid: '#3f4b54', near: '#2a3238', water: '#30a6a8', accent: '#c9e8ed' },
  'ushuaia-fog':       { sky: ['#526675', '#7d919e', '#b1c0c9', '#d6dfe3'], sun: null, sunPos: [0.5, 0.3], far: '#5c6e7a', mid: '#3f4f59', near: '#29353d', water: '#455c6b', accent: '#d9382e' },
  'patagonia-finale':  { sky: ['#060b1c', '#101d40', '#1d3263', '#2e497d'], sun: '#e3ecff', sunPos: [0.76, 0.22], far: '#1c2c4d', mid: '#13203b', near: '#0b1426', water: '#112242', accent: '#bad4ff' },
};

function drawSky(ctx, w, h, pal, rng, entry) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  pal.sky.forEach((col, i) => {
    skyGrad.addColorStop(i / (pal.sky.length - 1), col);
  });
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Night stars & Milky Way
  if (entry.weatherFx === 'stars' || entry.weatherFx === 'aurora' || entry.timeOfDay === '밤') {
    const starCount = entry.weatherFx === 'stars' ? 160 : 75;
    for (let i = 0; i < starCount; i++) {
      const sx = rng() * w;
      const sy = rng() * h * 0.62;
      const r = rng() < 0.12 ? 1.5 + rng() * 1.1 : 0.45 + rng() * 0.85;
      const alpha = 0.35 + rng() * 0.65;
      ctx.fillStyle = `rgba(240, 246, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (entry.weatherFx === 'stars') {
      // Diagonal soft Milky Way band
      ctx.save();
      ctx.translate(w * 0.52, h * 0.28);
      ctx.rotate(-0.48 + (rng() - 0.5) * 0.4);
      const mw = ctx.createRadialGradient(0, 0, w * 0.03, 0, 0, w * 0.65);
      mw.addColorStop(0, 'rgba(195, 218, 255, 0.22)');
      mw.addColorStop(0.45, 'rgba(130, 165, 230, 0.10)');
      mw.addColorStop(1, 'rgba(20, 35, 80, 0)');
      ctx.fillStyle = mw;
      ctx.scale(1.6, 0.36);
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Aurora ribbons
  if (entry.weatherFx === 'aurora') {
    ctx.save();
    for (let band = 0; band < 3; band++) {
      const baseY = h * (0.14 + band * 0.1);
      const grad = ctx.createLinearGradient(0, baseY - h * 0.12, 0, baseY + h * 0.18);
      grad.addColorStop(0, 'rgba(148, 86, 255, 0)');
      grad.addColorStop(0.32, band === 1 ? 'rgba(128, 255, 200, 0.42)' : 'rgba(68, 242, 161, 0.36)');
      grad.addColorStop(0.7, 'rgba(42, 205, 168, 0.18)');
      grad.addColorStop(1, 'rgba(16, 80, 96, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, baseY + h * 0.15);
      for (let x = 0; x <= w; x += w / 28) {
        const wave = Math.sin(x * 0.012 + band * 1.9 + entry.seed) * h * 0.055 +
                     Math.cos(x * 0.025 - band) * h * 0.025;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(w, baseY + h * 0.22);
      ctx.lineTo(0, baseY + h * 0.22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Sun or moon glow
  if (pal.sun) {
    const sx = w * pal.sunPos[0];
    const sy = h * pal.sunPos[1];
    const isNight = entry.timeOfDay === '밤';
    const glowR = w * (isNight ? 0.14 : 0.34);
    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, glowR);
    glow.addColorStop(0, pal.sun);
    glow.addColorStop(0.22, isNight ? 'rgba(215,230,255,0.35)' : 'rgba(255,238,195,0.45)');
    glow.addColorStop(1, 'rgba(255,220,170,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(4, w * (isNight ? 0.024 : 0.042)), 0, Math.PI * 2);
    ctx.fill();
  }

  // Atmospheric sculpted soft clouds (unified silhouette without overlapping rings)
  const cloudCount = entry.weather === '구름' || entry.weather === '바람' ? 6 : entry.weather === '맑음' ? 3 : 4;
  if (entry.timeOfDay !== '밤' || entry.weather === '눈') {
    for (let i = 0; i < cloudCount; i++) {
      const cx = (rng() * 1.15 - 0.08) * w;
      const cy = h * (0.1 + rng() * 0.31);
      const cw = w * (0.22 + rng() * 0.28);
      const ch = cw * (0.14 + rng() * 0.1);
      const isWarm = entry.timeOfDay === '새벽' || entry.timeOfDay === '황혼';
      const cg = ctx.createLinearGradient(cx, cy - ch, cx, cy + ch * 0.6);
      if (entry.weather === '비' || entry.weather === '바람') {
        cg.addColorStop(0, 'rgba(218, 228, 238, 0.36)');
        cg.addColorStop(1, 'rgba(130, 146, 165, 0.14)');
      } else if (isWarm) {
        cg.addColorStop(0, 'rgba(255, 232, 206, 0.5)');
        cg.addColorStop(1, 'rgba(235, 162, 140, 0.16)');
      } else {
        cg.addColorStop(0, 'rgba(255, 255, 255, 0.56)');
        cg.addColorStop(1, 'rgba(225, 238, 250, 0.16)');
      }
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.52, cy + ch * 0.35);
      ctx.bezierCurveTo(cx - cw * 0.54, cy - ch * 0.2, cx - cw * 0.28, cy - ch * 0.45, cx - cw * 0.16, cy - ch * 0.38);
      ctx.bezierCurveTo(cx - cw * 0.08, cy - ch * 0.92, cx + cw * 0.18, cy - ch * 0.9, cx + cw * 0.24, cy - ch * 0.34);
      ctx.bezierCurveTo(cx + cw * 0.42, cy - ch * 0.4, cx + cw * 0.56, cy - ch * 0.06, cx + cw * 0.52, cy + ch * 0.35);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawRidge(ctx, w, h, noise, baseY, amp, freq, phase, color, jagged = false, snowCap = false) {
  ctx.beginPath();
  ctx.moveTo(0, h);
  const pts = [];
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * w;
    let n = noise(t * freq + phase, 4);
    if (jagged) n = Math.pow(Math.abs(n * 2 - 1), 0.72);
    const y = baseY - n * amp;
    pts.push([x, y]);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  if (snowCap) {
    ctx.save();
    ctx.clip();
    const snowY = baseY - amp * 0.56;
    const g = ctx.createLinearGradient(0, baseY - amp, 0, snowY + amp * 0.35);
    g.addColorStop(0, 'rgba(246, 250, 255, 0.92)');
    g.addColorStop(0.65, 'rgba(225, 238, 250, 0.45)');
    g.addColorStop(1, 'rgba(225, 238, 250, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, baseY - amp - 10, w, amp * 0.85);
    ctx.restore();
  }
  return pts;
}

function drawWater(ctx, w, h, horizonY, pal, rng, shimmer = true) {
  const grad = ctx.createLinearGradient(0, horizonY, 0, h);
  grad.addColorStop(0, pal.sky[pal.sky.length - 1]);
  grad.addColorStop(0.28, pal.water);
  grad.addColorStop(1, pal.near);
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Horizontal wave sparkles
  const sunX = w * (pal.sunPos ? pal.sunPos[0] : 0.5);
  for (let i = 0; i < 36; i++) {
    const t = i / 36;
    const y = horizonY + 4 + Math.pow(t, 1.35) * (h - horizonY - 8);
    const spread = w * (0.08 + t * 0.45);
    const lx = shimmer ? sunX + (rng() - 0.5) * spread : rng() * w;
    const lw = (10 + t * 48) * (0.5 + rng() * 0.7);
    ctx.fillStyle = shimmer
      ? `rgba(255, 245, 220, ${(0.32 - t * 0.18).toFixed(2)})`
      : `rgba(255, 255, 255, ${(0.18 - t * 0.1).toFixed(2)})`;
    ctx.fillRect(lx - lw * 0.5, y, lw, 1.2 + t * 1.4);
  }
}

function drawPineTree(ctx, x, y, scale, color) {
  ctx.fillStyle = color;
  for (let tier = 0; tier < 3; tier++) {
    const ty = y - tier * scale * 0.42;
    const tw = scale * (0.55 - tier * 0.11);
    const th = scale * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.lineTo(x - tw, ty);
    ctx.lineTo(x + tw, ty);
    ctx.closePath();
    ctx.fill();
  }
}

function drawArchetype(ctx, w, h, entry, pal, rng, noise) {
  const a = entry.archetype;

  if (a === 'alpine-peaks') {
    const hasSnow = entry.region === '스위스' || entry.region === '아이슬란드' || entry.region === '파타고니아' || entry.region === '뉴질랜드' || entry.id === 51;
    drawRidge(ctx, w, h, noise, h * 0.66, h * 0.34, 2.2, entry.seed * 0.3, pal.far, true, hasSnow);
    drawRidge(ctx, w, h, noise, h * 0.75, h * 0.28, 3.1, entry.seed * 0.7 + 4, pal.mid, true, hasSnow && entry.id !== 49);
    // Dramatic hero peak silhouette for Matterhorn / Kirkjufell / Fitz Roy
    if (entry.id === 25 || entry.id === 37 || entry.id === 55) {
      ctx.beginPath();
      const px = w * 0.52;
      const py = h * 0.23;
      ctx.moveTo(px - w * 0.34, h * 0.78);
      ctx.lineTo(px - w * 0.11, h * 0.44);
      ctx.lineTo(px, py);
      ctx.lineTo(px + w * 0.08, h * 0.42);
      ctx.lineTo(px + w * 0.32, h * 0.78);
      ctx.closePath();
      ctx.fillStyle = pal.mid;
      ctx.fill();
      // Lit facet
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + w * 0.08, h * 0.42);
      ctx.lineTo(px + w * 0.2, h * 0.68);
      ctx.lineTo(px - w * 0.02, h * 0.58);
      ctx.closePath();
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 0.72;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawRidge(ctx, w, h, noise, h * 0.88, h * 0.14, 1.8, entry.seed + 9, pal.near, false, false);
    // Windmills for Daegwallyeong (#51)
    if (entry.id === 51) {
      [0.28, 0.58, 0.78].forEach((tx, idx) => {
        const bx = w * tx;
        const by = h * (0.72 - idx * 0.03);
        const th = h * 0.18;
        ctx.strokeStyle = '#6c859e';
        ctx.lineWidth = Math.max(2, w * 0.007);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by - th);
        ctx.stroke();
        for (let b = 0; b < 3; b++) {
          const ang = idx * 0.7 + (b * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(bx, by - th);
          ctx.lineTo(bx + Math.cos(ang) * th * 0.42, by - th + Math.sin(ang) * th * 0.42);
          ctx.stroke();
        }
      });
    } else {
      // Foreground alpine trees
      for (let i = 0; i < 16; i++) {
        const tx = rng() * w;
        const ty = h * (0.83 + rng() * 0.15);
        drawPineTree(ctx, tx, ty, h * (0.04 + rng() * 0.05), pal.near);
      }
    }
  } else if (a === 'lake-reflection') {
    const horizon = h * 0.56;
    drawRidge(ctx, w, h, noise, horizon + 6, h * 0.28, 2.5, entry.seed * 0.4, pal.far, true, entry.region === '스위스' || entry.region === '돌로미티');
    drawRidge(ctx, w, h, noise, horizon + 8, h * 0.18, 3.4, entry.seed + 2.3, pal.mid, false, false);

    // Hero silhouette above horizon (Pavilion / Lonely Tree / Boats)
    if (entry.id === 11 || entry.id === 53) {
      // Golden Pavilion or Gyeongju Pavilion
      const px = w * 0.52;
      const pw = w * 0.34;
      const py = horizon;
      ctx.fillStyle = entry.id === 11 ? '#e8b93a' : '#2e2624';
      ctx.fillRect(px - pw * 0.36, py - h * 0.12, pw * 0.72, h * 0.12);
      // Curved traditional roofs
      [0.06, 0.125].forEach((off, idx) => {
        const rw = pw * (0.56 - idx * 0.12);
        const ry = py - h * off;
        ctx.fillStyle = entry.id === 11 ? '#c79222' : '#1b1d2b';
        ctx.beginPath();
        ctx.moveTo(px - rw, ry);
        ctx.quadraticCurveTo(px, ry - h * 0.045, px + rw, ry);
        ctx.lineTo(px + rw * 0.82, ry + h * 0.018);
        ctx.lineTo(px - rw * 0.82, ry + h * 0.018);
        ctx.closePath();
        ctx.fill();
      });
      if (entry.id === 53) {
        // Warm illuminated windows
        ctx.fillStyle = pal.accent;
        for (let k = -2; k <= 2; k++) {
          ctx.fillRect(px + k * pw * 0.12 - 3, py - h * 0.055, 6, h * 0.032);
        }
      }
    } else if (entry.id === 46) {
      // Lonely Wanaka tree
      const tx = w * 0.42;
      ctx.strokeStyle = '#252630';
      ctx.lineWidth = Math.max(2.5, w * 0.012);
      ctx.beginPath();
      ctx.moveTo(tx, horizon + h * 0.08);
      ctx.quadraticCurveTo(tx + 4, horizon - h * 0.03, tx + 8, horizon - h * 0.08);
      ctx.stroke();
      ctx.fillStyle = '#334d39';
      ctx.beginPath();
      ctx.arc(tx + 6, horizon - h * 0.1, w * 0.065, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mirror reflection in water
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizon, w, h - horizon);
    ctx.clip();
    drawWater(ctx, w, h, horizon, pal, rng, true);
    // Inverted soft mountain reflection
    ctx.globalAlpha = 0.42;
    ctx.translate(0, horizon * 2);
    ctx.scale(1, -0.78);
    drawRidge(ctx, w, h, noise, horizon + 6, h * 0.25, 2.5, entry.seed * 0.4, pal.mid, true, false);
    if (entry.id === 11 || entry.id === 53) {
      ctx.fillStyle = pal.accent;
      ctx.fillRect(w * 0.4, horizon - h * 0.1, w * 0.24, h * 0.09);
    }
    ctx.restore();

    // Ripple lines breaking the reflection
    for (let i = 0; i < 24; i++) {
      const y = horizon + 6 + rng() * (h - horizon - 10);
      ctx.fillStyle = `rgba(255,255,255,${(0.06 + rng() * 0.12).toFixed(2)})`;
      ctx.fillRect(rng() * w * 0.7, y, w * (0.12 + rng() * 0.28), 1.3);
    }

    // Foreground shore / pier
    ctx.fillStyle = pal.near;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.86);
    ctx.quadraticCurveTo(w * 0.22, h * 0.82, w * 0.36, h);
    ctx.closePath();
    ctx.fill();
  } else if (a === 'coastal-cliffs' || a === 'coastal-peak') {
    const horizon = h * 0.57;
    drawWater(ctx, w, h, horizon, pal, rng, true);

    // Distant volcanic peak / lighthouse island
    if (a === 'coastal-peak') {
      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.moveTo(w * 0.18, horizon + 2);
      ctx.lineTo(w * 0.34, horizon - h * 0.18);
      ctx.lineTo(w * 0.48, horizon - h * 0.15);
      ctx.lineTo(w * 0.58, horizon - h * 0.2);
      ctx.lineTo(w * 0.76, horizon + 2);
      ctx.closePath();
      ctx.fill();
      if (entry.id === 59 || entry.id === 20) {
        // Lighthouse / Belem tower
        const lx = w * 0.56;
        const ly = horizon - h * 0.02;
        ctx.fillStyle = entry.id === 59 ? '#f2f4f7' : '#e8dec8';
        ctx.fillRect(lx - w * 0.028, ly - h * 0.15, w * 0.056, h * 0.15);
        if (entry.id === 59) {
          ctx.fillStyle = pal.accent;
          ctx.fillRect(lx - w * 0.028, ly - h * 0.11, w * 0.056, h * 0.036);
          ctx.fillRect(lx - w * 0.028, ly - h * 0.045, w * 0.056, h * 0.032);
        }
      }
    }

    // Left / Right dramatic coastal cliffs or sea arch
    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, horizon - h * 0.16);
    ctx.lineTo(w * 0.24, horizon - h * 0.12);
    ctx.lineTo(w * 0.36, horizon + h * 0.08);
    ctx.lineTo(w * 0.28, h);
    ctx.closePath();
    ctx.fill();

    // Basalt columns for Reynisfjara (#39)
    if (entry.id === 39) {
      for (let c = 0; c < 12; c++) {
        const cx = c * (w * 0.028);
        const ch = h * (0.28 + Math.sin(c * 0.7) * 0.08);
        ctx.fillStyle = c % 2 === 0 ? '#1b2026' : '#2a323b';
        ctx.fillRect(cx, h - ch, w * 0.025, ch);
      }
    }

    // Sweeping sandy shore curve & white sea foam
    ctx.fillStyle = pal.near;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.8);
    ctx.quadraticCurveTo(w * 0.45, h * 0.74, w, h * 0.88);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = Math.max(2, w * 0.008);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.79);
    ctx.quadraticCurveTo(w * 0.45, h * 0.73, w, h * 0.87);
    ctx.stroke();
  } else if (a === 'desert-dunes') {
    // Sweeping layered S-curve dunes with sharp lit vs shadow faces
    const layers = [
      { y: 0.56, amp: 0.11, col: pal.far, shadow: pal.mid },
      { y: 0.69, amp: 0.13, col: pal.mid, shadow: pal.near },
      { y: 0.84, amp: 0.12, col: pal.accent, shadow: pal.near },
    ];
    layers.forEach((layer, idx) => {
      const crestY = [];
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const x = t * w;
        const y = h * layer.y - Math.sin(t * Math.PI * (1.3 + idx * 0.4) + entry.seed + idx) * h * layer.amp;
        crestY.push([x, y]);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = layer.col;
      ctx.fill();

      // Sharp shadow side along ridge crest
      ctx.beginPath();
      const splitIdx = Math.floor(crestY.length * (0.38 + idx * 0.12));
      ctx.moveTo(crestY[splitIdx][0], crestY[splitIdx][1]);
      for (let i = splitIdx; i < crestY.length; i++) {
        ctx.lineTo(crestY[i][0], crestY[i][1]);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(crestY[splitIdx][0] - w * 0.16, h);
      ctx.closePath();
      ctx.fillStyle = layer.shadow;
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    // Caravan silhouettes on ridge (#34)
    if (entry.id === 34) {
      ctx.fillStyle = '#241216';
      for (let c = 0; c < 4; c++) {
        const cx = w * (0.44 + c * 0.08);
        const cy = h * (0.64 + c * 0.012);
        ctx.beginPath();
        ctx.ellipse(cx, cy, w * 0.016, h * 0.011, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - w * 0.01, cy, 2, h * 0.025);
        ctx.fillRect(cx + w * 0.006, cy, 2, h * 0.025);
      }
    }
  } else if (a === 'bamboo-forest' || a === 'misty-forest' || a === 'torii-path') {
    // Atmospheric receding tree / bamboo / torii corridor
    const layers = [
      { count: 18, col: pal.far, minW: 0.01, maxW: 0.022, alpha: 0.55 },
      { count: 14, col: pal.mid, minW: 0.018, maxW: 0.036, alpha: 0.8 },
      { count: 9, col: pal.near, minW: 0.028, maxW: 0.055, alpha: 1.0 },
    ];
    // Ground path
    const groundGrad = ctx.createLinearGradient(0, h * 0.68, 0, h);
    groundGrad.addColorStop(0, pal.mid);
    groundGrad.addColorStop(1, pal.near);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);

    // Winding path
    ctx.fillStyle = 'rgba(235, 228, 210, 0.24)';
    ctx.beginPath();
    ctx.moveTo(w * 0.45, h * 0.68);
    ctx.lineTo(w * 0.55, h * 0.68);
    ctx.lineTo(w * 0.72, h);
    ctx.lineTo(w * 0.28, h);
    ctx.closePath();
    ctx.fill();

    layers.forEach((L, li) => {
      ctx.save();
      ctx.globalAlpha = L.alpha;
      for (let i = 0; i < L.count; i++) {
        let tx = rng() * w;
        if (li === 2 && tx > w * 0.33 && tx < w * 0.67) tx = tx < w * 0.5 ? tx - w * 0.28 : tx + w * 0.28;
        const tw = w * (L.minW + rng() * (L.maxW - L.minW));
        ctx.fillStyle = L.col;
        ctx.fillRect(tx, 0, tw, h * (0.72 + li * 0.14));
        if (a === 'bamboo-forest') {
          ctx.fillStyle = 'rgba(220, 245, 195, 0.22)';
          for (let ny = h * 0.12; ny < h; ny += h * 0.14) {
            ctx.fillRect(tx - 1, ny + (i % 3) * 8, tw + 2, 2);
          }
        }
      }
      ctx.restore();
    });

    // Vermilion Torii perspective tunnel (#10)
    if (a === 'torii-path') {
      for (let g = 6; g >= 0; g--) {
        const s = 0.22 + (1 - g / 6) * 0.75;
        const cx = w * 0.5;
        const topY = h * (0.58 - s * 0.36);
        const botY = h * (0.72 + s * 0.28);
        const span = w * 0.44 * s;
        const pw = Math.max(3, w * 0.036 * s);
        ctx.fillStyle = g > 3 ? '#b53421' : pal.accent;
        // Pillars
        ctx.fillRect(cx - span * 0.5, topY, pw, botY - topY);
        ctx.fillRect(cx + span * 0.5 - pw, topY, pw, botY - topY);
        // Top lintels
        ctx.fillRect(cx - span * 0.66, topY - pw * 0.7, span * 1.32, pw * 0.95);
        ctx.fillRect(cx - span * 0.56, topY + pw * 1.1, span * 1.12, pw * 0.65);
      }
    }
  } else if (a === 'waterfall-fjord') {
    const horizon = h * 0.72;
    drawWater(ctx, w, h, horizon, pal, rng, false);
    // Left and right towering fjord cliffs
    ctx.fillStyle = pal.far;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.42, h * 0.12);
    ctx.lineTo(w * 0.34, horizon + 6);
    ctx.lineTo(0, horizon + 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.56, h * 0.18);
    ctx.lineTo(w * 0.64, horizon + 6);
    ctx.lineTo(w, horizon + 6);
    ctx.closePath();
    ctx.fill();

    // Cascading main waterfall stream
    const wx = w * 0.48;
    const ww = w * (entry.id === 38 ? 0.14 : 0.065);
    const wfGrad = ctx.createLinearGradient(0, h * 0.16, 0, horizon + 8);
    wfGrad.addColorStop(0, 'rgba(245, 252, 255, 0.92)');
    wfGrad.addColorStop(0.75, 'rgba(220, 240, 250, 0.78)');
    wfGrad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
    ctx.fillStyle = wfGrad;
    ctx.fillRect(wx - ww * 0.5, h * 0.16, ww, horizon - h * 0.14);

    // Secondary rain-fed streams for Milford Sound (#43)
    if (entry.id === 43) {
      [0.2, 0.75, 0.84].forEach((rx) => {
        ctx.fillStyle = 'rgba(230, 244, 250, 0.55)';
        ctx.fillRect(w * rx, h * 0.22, Math.max(2, w * 0.012), horizon - h * 0.2);
      });
    }

    // Mist plume at base
    const mist = ctx.createRadialGradient(wx, horizon + 2, 4, wx, horizon + 2, w * 0.32);
    mist.addColorStop(0, 'rgba(245, 252, 255, 0.8)');
    mist.addColorStop(0.55, 'rgba(220, 238, 246, 0.32)');
    mist.addColorStop(1, 'rgba(220, 238, 246, 0)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.arc(wx, horizon + 2, w * 0.32, 0, Math.PI * 2);
    ctx.fill();
  } else if (a === 'glacier-ice') {
    const horizon = h * 0.58;
    drawRidge(ctx, w, h, noise, horizon + 4, h * 0.24, 2.8, entry.seed, pal.far, true, true);
    drawWater(ctx, w, h, horizon, pal, rng, true);

    // Floating jagged turquoise icebergs / Perito Moreno ice wall
    const bergCount = entry.id === 56 ? 6 : 5;
    for (let i = 0; i < bergCount; i++) {
      const bx = w * (0.08 + i * 0.18) + (rng() - 0.5) * w * 0.06;
      const by = horizon + h * (0.06 + (i % 3) * 0.09);
      const bw = w * (0.14 + rng() * 0.14);
      const bh = h * (entry.id === 56 ? 0.22 : 0.11 + rng() * 0.08);
      // Lit face
      ctx.fillStyle = '#eef8ff';
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.5, by);
      ctx.lineTo(bx - bw * 0.22, by - bh);
      ctx.lineTo(bx + bw * 0.14, by - bh * 0.78);
      ctx.lineTo(bx + bw * 0.5, by);
      ctx.closePath();
      ctx.fill();
      // Deep glacial cyan shadow facet
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.22, by - bh);
      ctx.lineTo(bx + bw * 0.14, by - bh * 0.78);
      ctx.lineTo(bx + bw * 0.5, by);
      ctx.lineTo(bx - bw * 0.04, by);
      ctx.closePath();
      ctx.fill();
    }
  } else if (a === 'flower-field' || a === 'reed-field') {
    const horizon = h * 0.54;
    drawRidge(ctx, w, h, noise, horizon + 4, h * 0.16, 2.2, entry.seed * 0.6, pal.far, false, false);
    drawRidge(ctx, w, h, noise, horizon + 12, h * 0.1, 2.8, entry.seed + 3, pal.mid, false, false);

    // Rolling field base
    const fg = ctx.createLinearGradient(0, horizon, 0, h);
    fg.addColorStop(0, pal.mid);
    fg.addColorStop(1, pal.near);
    ctx.fillStyle = fg;
    ctx.fillRect(0, horizon, w, h - horizon);

    // S-curve river channel for Suncheon Bay (#54)
    if (a === 'reed-field') {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = w * 0.09;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.55, horizon + 4);
      ctx.bezierCurveTo(w * 0.2, horizon + h * 0.14, w * 0.88, horizon + h * 0.24, w * 0.36, h);
      ctx.stroke();
    }

    // Perspective flowers / reeds
    const dotCount = 150;
    for (let i = 0; i < dotCount; i++) {
      const t = rng();
      const y = horizon + 8 + Math.pow(t, 1.55) * (h - horizon - 12);
      const x = rng() * w;
      const sz = 1.6 + t * 5.2;
      ctx.fillStyle = rng() < 0.72 ? pal.accent : '#ffffff';
      ctx.globalAlpha = 0.55 + t * 0.45;
      if (a === 'reed-field') {
        ctx.fillRect(x, y - sz * 2.2, 1.4, sz * 2.6);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, sz * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  } else if (a === 'bridge-sunset') {
    const horizon = h * 0.58;
    drawRidge(ctx, w, h, noise, horizon + 4, h * 0.18, 2.4, entry.seed, pal.far, false, false);
    drawWater(ctx, w, h, horizon, pal, rng, true);

    if (entry.id === 21) {
      // Lisbon 25 de Abril suspension bridge
      const deckY = horizon - h * 0.08;
      ctx.strokeStyle = pal.accent;
      ctx.fillStyle = pal.accent;
      ctx.lineWidth = Math.max(2.5, w * 0.01);
      // Towers
      [0.28, 0.72].forEach((tx) => {
        ctx.fillRect(w * tx - w * 0.016, h * 0.24, w * 0.032, horizon - h * 0.22);
      });
      // Deck
      ctx.fillRect(0, deckY, w, h * 0.018);
      // Catenary cable
      ctx.beginPath();
      ctx.moveTo(0, deckY);
      ctx.quadraticCurveTo(w * 0.14, h * 0.34, w * 0.28, h * 0.25);
      ctx.quadraticCurveTo(w * 0.5, deckY - h * 0.01, w * 0.72, h * 0.25);
      ctx.quadraticCurveTo(w * 0.86, h * 0.34, w, deckY);
      ctx.stroke();
    } else {
      // Landwasser Viaduct stone arches + red train (#28)
      const deckY = h * 0.52;
      ctx.fillStyle = '#9aa0a6';
      ctx.fillRect(0, deckY, w, h * 0.04);
      for (let i = 0; i < 6; i++) {
        const px = i * (w / 5.5) + w * 0.04;
        ctx.fillRect(px, deckY, w * 0.048, h - deckY);
      }
      // Red Glacier Express train crossing
      ctx.fillStyle = pal.accent;
      ctx.fillRect(w * 0.18, deckY - h * 0.045, w * 0.52, h * 0.045);
      ctx.fillStyle = '#fff5d9';
      for (let k = 0; k < 8; k++) {
        ctx.fillRect(w * (0.2 + k * 0.06), deckY - h * 0.034, w * 0.038, h * 0.018);
      }
    }
  } else if (a === 'lantern-street' || a === 'hillside-town') {
    drawRidge(ctx, w, h, noise, h * 0.56, h * 0.22, 2.2, entry.seed, pal.far, true, entry.id === 17 || entry.id === 42);
    if (a === 'hillside-town') {
      // Terraced houses / rooftops / terraced rice fields
      for (let row = 0; row < 4; row++) {
        const ry = h * (0.52 + row * 0.11);
        const count = 6 + row * 2;
        for (let i = 0; i < count; i++) {
          const hx = (i / count) * w + (rng() - 0.5) * 12;
          const hw = (w / count) * (0.72 + rng() * 0.35);
          const hh = h * (0.08 + rng() * 0.05);
          ctx.fillStyle = row % 2 === 0 ? pal.mid : pal.near;
          ctx.fillRect(hx, ry, hw, hh);
          // Roof
          ctx.fillStyle = entry.id === 19 || entry.id === 42 ? pal.accent : pal.far;
          ctx.beginPath();
          ctx.moveTo(hx - 2, ry);
          ctx.lineTo(hx + hw * 0.5, ry - hh * 0.38);
          ctx.lineTo(hx + hw + 2, ry);
          ctx.closePath();
          ctx.fill();
          // Glowing window
          if (entry.timeOfDay === '밤' || entry.timeOfDay === '황혼' || rng() < 0.45) {
            ctx.fillStyle = pal.accent;
            ctx.fillRect(hx + hw * 0.3, ry + hh * 0.28, hw * 0.22, hh * 0.28);
          }
        }
      }
      // Yellow tram in Lisbon (#19)
      if (entry.id === 19) {
        const tx = w * 0.42;
        const ty = h * 0.72;
        ctx.fillStyle = pal.accent;
        ctx.fillRect(tx, ty, w * 0.22, h * 0.16);
        ctx.fillStyle = '#fff8e2';
        ctx.fillRect(tx + w * 0.025, ty + h * 0.025, w * 0.17, h * 0.055);
      }
    } else {
      // Perspective atmospheric lantern street (Kyoto, Lisbon night, Zermatt snow)
      ctx.fillStyle = pal.near;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
      // Side buildings framing alley
      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.12);
      ctx.lineTo(w * 0.36, h * 0.36);
      ctx.lineTo(w * 0.36, h * 0.72);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, h * 0.12);
      ctx.lineTo(w * 0.64, h * 0.36);
      ctx.lineTo(w * 0.64, h * 0.72);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Warm glowing lanterns & ground reflections
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const lxL = w * (0.35 - t * 0.24);
        const lxR = w * (0.65 + t * 0.24);
        const ly = h * (0.44 + t * 0.18);
        const r = Math.max(3, w * (0.012 + t * 0.016));
        [lxL, lxR].forEach((lx) => {
          const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, r * 4.2);
          glow.addColorStop(0, pal.accent);
          glow.addColorStop(1, 'rgba(255, 160, 70, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(lx, ly, r * 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff1cc';
          ctx.beginPath();
          ctx.ellipse(lx, ly, r * 0.75, r * 1.15, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      // Wet cobblestone vertical reflection sheen
      const sheen = ctx.createLinearGradient(w * 0.5, h * 0.68, w * 0.5, h);
      sheen.addColorStop(0, 'rgba(255, 185, 100, 0.32)');
      sheen.addColorStop(1, 'rgba(255, 160, 80, 0.04)');
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.moveTo(w * 0.36, h * 0.7);
      ctx.lineTo(w * 0.64, h * 0.7);
      ctx.lineTo(w * 0.85, h);
      ctx.lineTo(w * 0.15, h);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawWeatherOverlay(ctx, w, h, entry, rng) {
  const fx = entry.weatherFx;
  if (fx === 'mist') {
    for (let i = 0; i < 3; i++) {
      const y = h * (0.48 + i * 0.14);
      const mg = ctx.createLinearGradient(0, y - h * 0.12, 0, y + h * 0.12);
      mg.addColorStop(0, 'rgba(235, 243, 245, 0)');
      mg.addColorStop(0.5, 'rgba(235, 243, 245, 0.24)');
      mg.addColorStop(1, 'rgba(235, 243, 245, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, y - h * 0.12, w, h * 0.24);
    }
  } else if (fx === 'rain') {
    ctx.strokeStyle = 'rgba(215, 232, 245, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 95; i++) {
      const rx = rng() * w;
      const ry = rng() * h;
      const len = 10 + rng() * 14;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 2.5, ry + len);
    }
    ctx.stroke();
  } else if (fx === 'snow') {
    for (let i = 0; i < 110; i++) {
      const sx = rng() * w;
      const sy = rng() * h;
      const sr = 0.8 + rng() * 2.2;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.35 + rng() * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fx === 'sunbeam') {
    ctx.save();
    const g = ctx.createLinearGradient(w * 0.7, 0, w * 0.25, h * 0.9);
    g.addColorStop(0, 'rgba(255, 248, 210, 0.22)');
    g.addColorStop(1, 'rgba(255, 248, 210, 0)');
    ctx.fillStyle = g;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(w * (0.45 + i * 0.18), 0);
      ctx.lineTo(w * (0.54 + i * 0.18), 0);
      ctx.lineTo(w * (0.18 + i * 0.22), h);
      ctx.lineTo(w * (0.04 + i * 0.22), h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (fx === 'rainbow') {
    ctx.save();
    const colors = ['rgba(255,80,80,0.28)', 'rgba(255,180,60,0.28)', 'rgba(255,245,90,0.26)', 'rgba(90,230,130,0.26)', 'rgba(80,175,255,0.26)', 'rgba(165,110,255,0.24)'];
    colors.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(2, w * 0.012);
      ctx.beginPath();
      ctx.arc(w * 0.56, h * 0.78, w * (0.36 - i * 0.013), Math.PI * 1.05, Math.PI * 1.92);
      ctx.stroke();
    });
    ctx.restore();
  } else if (fx === 'haze') {
    const hg = ctx.createLinearGradient(0, h * 0.35, 0, h * 0.75);
    hg.addColorStop(0, 'rgba(255, 200, 150, 0)');
    hg.addColorStop(0.5, 'rgba(255, 195, 145, 0.16)');
    hg.addColorStop(1, 'rgba(255, 195, 145, 0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, h * 0.35, w, h * 0.4);
  }

  // Subtle filmic vignette for tactile photographic richness
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.32, w * 0.5, h * 0.5, w * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

export class LandscapeRenderer {
  constructor() {
    this.thumbCache = new Map(); // id -> HTMLCanvasElement (240x240)
    this.detailCache = new Map(); // id -> HTMLCanvasElement (720x900)
    this.maxDetailCached = 14;
  }

  renderToCanvas(canvas, entry, width, height) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    const pal = PALETTES[entry.palette] || PALETTES['alpine-morning'];
    const rng = mulberry32(entry.seed * 1009 + 31);
    const noise = makeNoise1D(entry.seed);

    drawSky(ctx, width, height, pal, rng, entry);
    drawArchetype(ctx, width, height, entry, pal, rng, noise);
    drawWeatherOverlay(ctx, width, height, entry, rng);
    return canvas;
  }

  getThumbnailCanvas(entry, size = 220) {
    const cached = this.thumbCache.get(entry.id);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    this.renderToCanvas(canvas, entry, size, size);
    this.thumbCache.set(entry.id, canvas);
    return canvas;
  }

  getDetailCanvas(entry, width = 680, height = 840) {
    const cached = this.detailCache.get(entry.id);
    if (cached) {
      // Refresh LRU position
      this.detailCache.delete(entry.id);
      this.detailCache.set(entry.id, cached);
      return cached;
    }
    const canvas = document.createElement('canvas');
    this.renderToCanvas(canvas, entry, width, height);
    this.detailCache.set(entry.id, canvas);
    if (this.detailCache.size > this.maxDetailCached) {
      const oldestKey = this.detailCache.keys().next().value;
      this.detailCache.delete(oldestKey);
    }
    return canvas;
  }

  // Paint directly into a target DOM canvas element from cache (near-zero cost!)
  paintTarget(targetCanvas, entry, highRes = false) {
    const src = highRes ? this.getDetailCanvas(entry) : this.getThumbnailCanvas(entry);
    if (targetCanvas.width !== src.width || targetCanvas.height !== src.height) {
      targetCanvas.width = src.width;
      targetCanvas.height = src.height;
    }
    const ctx = targetCanvas.getContext('2d', { alpha: false });
    ctx.drawImage(src, 0, 0);
  }
}
