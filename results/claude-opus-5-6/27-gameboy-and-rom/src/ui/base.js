// 공용 도구와 묶음 데이터(dist/data.js) 풀기
(function (root) {
  'use strict';
  const GB = root.GB, UI = (root.UI = {});
  UI.$ = (id) => document.getElementById(id);
  UI.el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k in e) e[k] = v; else e.setAttribute(k, v); }
    e.append(...kids); return e;
  };
  UI.hex = (v, n = 2) => (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  UI.toB64 = (a) => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
  UI.fromB64 = b64;
  const D = GB.DATA;
  UI.data = { syms: D.syms, sources: D.sources, mains: D.mains, demo: D.demo, roms: {} };
  for (const [name, r] of Object.entries(D.roms)) {
    const rom = new Uint8Array(r.size);
    for (const [i, s] of Object.entries(r.pages)) rom.set(b64(s), i * 256);
    UI.data.roms[name] = rom;
  }
  UI.names = { game: '물때', cpu: '테스트: CPU', interrupts: '테스트: 인터럽트', timer: '테스트: 타이머', ppu: '테스트: 화면 타이밍', screen: '테스트: 화면 그리기', mbc1: '테스트: MBC1', apu: '테스트: 소리', hello: '맛보기: 물결 글자' };

  UI.palettes = {
    moss: ['#d8dfae', '#97ab6c', '#4d6a49', '#17261f'],
    paper: ['#f1efe6', '#aeada5', '#5d5e60', '#17181b'],
    amber: ['#ffdf9a', '#c8904a', '#6b4030', '#1c1218'],
  };
  UI.lut = (name) => new Uint32Array(UI.palettes[name].map((c) => {
    const v = parseInt(c.slice(1), 16);
    return 0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16);
  }));
  UI.paint = (canvas, shades, lut) => { // 160×144 밝기 → 캔버스
    const ctx = canvas.getContext('2d'), img = canvas._img || (canvas._img = ctx.createImageData(canvas.width, canvas.height));
    const px = new Uint32Array(img.data.buffer);
    for (let i = 0; i < px.length; i++) px[i] = lut[shades[i]];
    ctx.putImageData(img, 0, 0);
  };
  UI.store = { // 사생활 보호 모드처럼 저장이 막힌 곳에서도 게임은 돌아야 한다
    get(k) { try { return localStorage.getItem('dmg.' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('dmg.' + k, v); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem('dmg.' + k); } catch { /* 저장소 없음 */ } },
  };
  let toastTimer;
  UI.toast = (msg) => { const t = UI.$('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 1900); };
  UI.download = (name, bytes) => { const a = UI.el('a', { href: URL.createObjectURL(new Blob([bytes])), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
})(globalThis);
