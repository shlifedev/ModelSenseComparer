// 타일, 배경 지도, OAM, 래스터 기록, 소리 보기
(function (root) {
  'use strict';
  const UI = root.UI, { $, el, hex } = UI;
  const RAW = [0, 1, 2, 3], shadeOf = (pal) => [pal & 3, pal >> 2 & 3, pal >> 4 & 3, pal >> 6 & 3];
  function tile(vram, n, px, w, ox, oy, map, lut, alpha) {
    for (let y = 0; y < 8; y++) {
      const lo = vram[n * 16 + y * 2], hi = vram[n * 16 + y * 2 + 1];
      for (let x = 0; x < 8; x++) { const c = (lo >> (7 - x) & 1) | (hi >> (7 - x) & 1) << 1; px[(oy + y) * w + ox + x] = alpha && !c ? 0 : lut[map[c]]; }
    }
  }
  const image = (cv) => { const ctx = cv.getContext('2d'), img = cv._img || (cv._img = ctx.createImageData(cv.width, cv.height)); return { ctx, img, px: new Uint32Array(img.data.buffer) }; };
  const COL = ['#ecb750', '#7db3c0', '#c99ad0', '#a0a9ae'], NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  UI.Viewers = class {
    constructor(app) {
      this.app = app; this.hist = [];
      $('tilePal').onchange = $('mapSel').onchange = () => this.tiles();
      $('tiles').onpointermove = (e) => { const r = $('tiles').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 16), y = Math.floor((e.clientY - r.top) / r.height * 24), n = y * 16 + x; $('tileInfo').textContent = `#${n < 256 ? n : n - 256}  $${hex(0x8000 + n * 16, 4)}`; };
      $('map').onpointermove = (e) => { const r = $('map').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 32), y = Math.floor((e.clientY - r.top) / r.height * 32), a = 0x1800 + $('mapSel').value * 0x400 + y * 32 + x; $('mapInfo').textContent = `(${x}, ${y}) $${hex(0x8000 + a, 4)} = 타일 ${app.s.m.ppu.vram[a]}`; };
      this.oam = Array.from({ length: 40 }, () => { const c = el('canvas', { width: 8, height: 16 }), t = el('span'); $('oam').append(el('div', {}, c, t)); return { c, t }; });
      const names = ['사각파 1', '사각파 2', '파형', '노이즈'];
      this.chans = names.map((n, i) => {
        const vol = el('i'), info = el('p'), b = el('button', { textContent: '끄기', ariaPressed: 'false' });
        b.onclick = () => { const s = app.s; s.muted[i] = !s.muted[i]; s.m.apu.dirty = 1; b.setAttribute('aria-pressed', s.muted[i]); };
        const box = el('div', { className: 'chan' }, el('header', {}, el('strong', { textContent: n }), b), info, el('div', { className: 'level' }, vol));
        box.style.setProperty('--c', COL[i]); $('chans').append(box); return { vol, info };
      });
    }
    // 프레임마다 소리 기록(소리 탭이 안 보여도 쌓아 둔다)
    note() {
      const a = this.app.s.m.apu, f = (c, k) => (c.on && c.vol !== 0 ? k / (2048 - c.freq) : 0);
      const [p, q, w, n] = a.ch;
      this.hist.push([f(p, 131072), f(q, 131072), w.on && (a.regs[0x0c] & 0x60) ? 65536 / (2048 - w.freq) : 0, n.on ? n.vol : 0]);
      if (this.hist.length > 320) this.hist.shift();
    }
    tiles() {
      const p = this.app.s.m.ppu, lut = this.app.lut, sel = $('tilePal').value;
      { const { ctx, img, px } = image($('tiles')), map = sel === 'raw' ? RAW : shadeOf(p[sel]); for (let n = 0; n < 384; n++) tile(p.vram, n, px, 128, (n & 15) * 8, (n >> 4) * 8, map, lut); ctx.putImageData(img, 0, 0); }
      { const { ctx, img, px } = image($('map')), base = 0x1800 + $('mapSel').value * 0x400, map = shadeOf(p.bgp || 0xe4);
        for (let i = 0; i < 1024; i++) { let n = p.vram[base + i]; if (!(p.lcdc & 16) && n < 128) n += 256; tile(p.vram, n, px, 256, (i & 31) * 8, (i >> 5) * 8, map, lut); }
        ctx.putImageData(img, 0, 0);
        if ((p.lcdc >> 3 & 1) === +$('mapSel').value) { ctx.fillStyle = '#ecb750'; const g = p.log; for (let y = 0; y < 144; y++) { const yy = y + g[y + 144] & 255; ctx.fillRect(g[y], yy, 2, 1); ctx.fillRect((g[y] + 159) & 255, yy, 2, 1); } } }
      const tall = p.lcdc & 4;
      this.oam.forEach(({ c, t }, i) => {
        const [y, x, n, at] = p.oam.subarray(i * 4, i * 4 + 4), { ctx, img, px } = image(c), map = shadeOf(at & 16 ? p.obp1 : p.obp0);
        px.fill(0); tile(p.vram, tall ? n & 0xfe : n, px, 8, 0, 0, map, lut, true); if (tall) tile(p.vram, n | 1, px, 8, 0, 8, map, lut, true);
        ctx.putImageData(img, 0, 0);
        c.style.transform = `scale(${at & 32 ? -1 : 1}, ${at & 64 ? -1 : 1})`;
        t.textContent = `${x - 8},${y - 16}\n#${n}`; t.style.whiteSpace = 'pre'; c.parentElement.classList.toggle('off', y === 0 || y >= 160 || x === 0 || x >= 168);
      });
    }
    raster() {
      const cv = $('raster'), ctx = cv.getContext('2d'), p = this.app.s.m.ppu, g = p.log, P = UI.palettes[this.app.paletteName], Y = 20, S = 3;
      ctx.clearRect(0, 0, 640, 452); ctx.font = '12px system-ui'; ctx.fillStyle = '#a0a9ae';
      ctx.fillText('줄마다의 SCX', 8, 14); ctx.fillText('BGP: 색 0 1 2 3', 400, 14); ctx.fillText('LCDC', 560, 14);
      ctx.strokeStyle = '#2a3035'; for (let x = 0; x <= 256; x += 64) { ctx.beginPath(); ctx.moveTo(8 + x * 1.4, Y); ctx.lineTo(8 + x * 1.4, Y + 432); ctx.stroke(); if (x < 256) ctx.fillText(x - 64, 11 + x * 1.4, Y + 428); }
      for (let y = 0; y < 144; y++) {
        ctx.fillStyle = '#7db3c0'; ctx.fillRect(7 + ((g[y] + 64) & 255) * 1.4, Y + y * S, 4, S);
        shadeOf(g[y + 288]).forEach((s, i) => { ctx.fillStyle = P[s]; ctx.fillRect(400 + i * 34, Y + y * S, 32, S); });
        ctx.fillStyle = '#a0a9ae'; for (let b = 0; b < 8; b++) if (g[y + 432] >> (7 - b) & 1) ctx.fillRect(560 + b * 8, Y + y * S, 6, S);
      }
      ctx.fillStyle = '#a0a9ae'; for (let y = 0; y < 144; y += 16) { ctx.fillText(y, 370, Y + y * S + 9); }
    }
    sound() {
      const a = this.app.s.m.apu, last = this.hist[this.hist.length - 1] || [0, 0, 0, 0];
      this.chans.forEach(({ vol, info }, i) => {
        const c = a.ch[i], f = last[i];
        vol.style.width = `${!c.on ? 0 : i === 2 ? [0, 100, 50, 25][a.regs[0x0c] >> 5 & 3] : c.vol / 15 * 100}%`;
        if (i === 3) { info.textContent = c.on ? `음량 ${c.vol}  NR43 $${hex(a.regs[0x12])}` : '쉼'; return; }
        const k = f ? Math.round(12 * Math.log2(f / 440)) + 69 : 0;
        info.textContent = f ? `${NOTE[k % 12]}${Math.floor(k / 12) - 1}  ${f.toFixed(1)}Hz` : '쉼';
      });
      const cv = $('roll'), ctx = cv.getContext('2d'); ctx.clearRect(0, 0, 640, 240);
      for (let o = 1; o < 9; o++) { const y = 220 - (o * 12 - 12) * 2.4; ctx.fillStyle = '#23292d'; ctx.fillRect(0, y, 640, 1); ctx.fillStyle = '#68737a'; ctx.font = '10px system-ui'; ctx.fillText('C' + o, 2, y - 2); }
      this.hist.forEach((h, x) => { for (let i = 0; i < 3; i++) if (h[i] > 20) { ctx.fillStyle = COL[i]; ctx.fillRect(x * 2, 220 - (12 * Math.log2(h[i] / 32.703)) * 2.4 - 2, 2, 4); } if (h[3]) { ctx.fillStyle = COL[3]; ctx.fillRect(x * 2, 238 - h[3], 2, h[3]); } });
    }
  };
})(globalThis);
