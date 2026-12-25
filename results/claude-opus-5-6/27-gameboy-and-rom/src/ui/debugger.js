// 디버거: 레지스터, 디스어셈블리, 중단점, 메모리
(function (root) {
  'use strict';
  const GB = root.GB, UI = root.UI, { $, el, hex } = UI;

  UI.Debugger = class {
    constructor(app) {
      this.app = app; this.anchor = null; this.prev = {};
      const toggle = () => app.setPaused(!app.s.paused);
      $('dbgRun').onclick = toggle;
      $('dbgStep').onclick = () => this.move((s) => s.step(), '한 단계');
      $('dbgOver').onclick = () => this.move((s) => s.stepOver(), '건너 실행');
      $('dbgFrame').onclick = () => { app.setPaused(true); app.s.frame(app.input.mask); this.anchor = null; app.draw(); this.update(true); };
      addEventListener('keydown', (e) => { const b = { F7: 'dbgStep', F8: 'dbgOver', F9: 'dbgFrame' }[e.key]; if (b && !$('tab-debug').hidden) { e.preventDefault(); $(b).click(); } });
      $('gotoPc').onclick = () => { this.anchor = null; $('goto').value = ''; this.update(true); };
      $('goto').onchange = () => { const a = this.resolve($('goto').value); if (a !== null) { this.anchor = a; this.update(true); } };
      $('dis').addEventListener('wheel', (e) => { e.preventDefault(); this.scroll(Math.sign(e.deltaY) * 3); }, { passive: false });
      $('dis').addEventListener('keydown', (e) => { const n = { ArrowUp: -1, ArrowDown: 1, PageUp: -20, PageDown: 20 }[e.key]; if (n && e.target === $('dis')) { e.preventDefault(); e.stopPropagation(); this.scroll(n); } });
      $('bpForm').onsubmit = (e) => { e.preventDefault(); const a = this.resolve($('bpAddr').value); if (a !== null) { app.s.m.breakpoints.add(this.withBank($('bpAddr').value, a)); $('bpAddr').value = ''; this.update(true); } };
      $('wpAdd').onclick = () => { const a = this.resolve($('bpAddr').value); if (a !== null) { app.s.m.watch.add(a); $('bpAddr').value = ''; this.update(true); } };
      $('memAddr').onchange = () => this.memory();
      for (const b of document.querySelectorAll('[data-mem]')) b.onclick = () => { $('memAddr').value = b.dataset.mem; this.memory(); };
    }
    move(fn, why) { const { app } = this; if (!app.s.paused) app.setPaused(true); fn(app.s); this.anchor = null; $('dbgWhy').textContent = why; app.draw(); this.update(true); }
    rebuild() { // ROM이 바뀌면 심볼 표를 다시 만든다
      this.byAddr = new Map();
      for (const [n, { bank, addr }] of Object.entries(this.app.s.syms)) if (addr < 0x8000 || addr >= 0xa000) { const k = addr >= 0x4000 && addr < 0x8000 ? bank << 16 | addr : addr; if (!this.byAddr.has(k)) this.byAddr.set(k, n); }
      $('symlist').replaceChildren(...Object.keys(this.app.s.syms).filter((n) => !n.includes('.')).slice(0, 800).map((n) => el('option', { value: n })));
      this.srcMap = null; this.anchor = null;
    }
    bankKey(a) { return a >= 0x4000 && a < 0x8000 ? this.app.s.m.cart.romBank << 16 | a : a; }
    nameOf(a) { return this.byAddr.get(this.bankKey(a)); }
    resolve(t) {
      t = t.trim(); const s = this.app.s.syms[t]; if (s) return s.addr;
      const m = /^(?:\$|0x)?([0-9a-f]{1,4})$/i.exec(t); if (m) return parseInt(m[1], 16);
      UI.toast(`"${t}"라는 라벨이나 주소를 찾지 못했어요`); return null;
    }
    withBank(t, a) { const s = this.app.s.syms[t.trim()]; return s && a >= 0x4000 && a < 0x8000 ? s.bank << 16 | a : a; }
    // a에서 명령 경계가 맞도록 n개 앞의 주소를 찾는다
    before(a, n) {
      const m = this.app.s.m, read = (x) => m.peek(x & 0xffff);
      for (let k = Math.min(a, n * 3); k > 0; k--) {
        let p = a - k; const list = []; while (p < a) { list.push(p); p += GB.disasm(read, p).len; }
        if (p === a && list.length >= n) return list[list.length - n];
      }
      return Math.max(0, a - n);
    }
    scroll(n) {
      const m = this.app.s.m, read = (x) => m.peek(x & 0xffff); let a = this.top;
      if (n < 0) a = this.before(a, -n); else for (; n > 0; n--) a = Math.min(0xffff, a + GB.disasm(read, a).len);
      this.anchor = a; this.fixTop = true; this.update(true);
    }
    update(force) {
      const { s } = this.app, m = s.m, c = m.cpu; if (!m) return;
      $('dbgRun').textContent = s.paused ? '계속' : '멈춤';
      $('dis').classList.toggle('running', !s.paused);
      this.registers(m, c);
      if (!s.paused && !force) return;
      this.memory();
      // ---- 디스어셈블리
      const read = (x) => m.peek(x & 0xffff), rows = [], H = Math.floor($('dis').clientHeight / 18) || 24;
      let a = this.anchor === null ? this.before(c.pc, 7) : this.anchor; this.top = a;
      while (rows.length < H && a <= 0xffff) {
        const name = this.nameOf(a);
        if (name) rows.push(el('div', { className: 'lab', textContent: name + ':' }));
        const d = GB.disasm(read, a, (x) => this.nameOf(x)), at = a;
        const key = m.breakpoints.has(a) ? a : this.bankKey(a), on = m.breakpoints.has(key);
        const b = el('button', { textContent: '●', title: on ? '중단점 지우기' : '중단점 걸기', ariaLabel: `$${hex(a, 4)} 중단점`, onclick: () => { on ? m.breakpoints.delete(key) : m.breakpoints.add(this.bankKey(at)); this.update(true); } });
        rows.push(el('div', { className: 'row' + (on ? ' bp' : '') + (a === c.pc ? ' pc' : '') }, b,
          el('span', { textContent: (a >= 0x4000 && a < 0x8000 ? hex(m.cart.romBank) + ':' : '') + hex(a, 4) }),
          el('span', { textContent: Array.from({ length: d.len }, (_, i) => hex(read(a + i))).join(' ') }),
          el('span', { textContent: d.text })));
        a += d.len;
      }
      $('dis').replaceChildren(...rows.slice(0, H));
      $('srcLine').textContent = this.source(c.pc);
      // ---- 중단점 목록과 스택
      const item = (set, k, label) => el('li', {}, el('span', { textContent: label }), el('button', { textContent: '지우기', onclick: () => { set.delete(k); this.update(true); } }));
      const bpName = (k) => { const n = this.byAddr.get(k) || this.byAddr.get(k & 0xffff); return `${k > 0xffff ? hex(k >> 16) + ':' : ''}${hex(k & 0xffff, 4)}${n ? ' ' + n : ''}`; };
      const list = [...[...m.breakpoints].map((k) => item(m.breakpoints, k, bpName(k))), ...[...m.watch].map((k) => item(m.watch, k, `쓰기 ${bpName(k)}`))];
      $('bps').replaceChildren(...(list.length ? list : [el('li', { className: 'dim', textContent: '왼쪽 줄 앞을 누르거나 라벨을 적어 거세요' })]));
      $('stack').replaceChildren(...Array.from({ length: 6 }, (_, i) => { const p = (c.sp + i * 2) & 0xffff, v = m.peek(p) | m.peek((p + 1) & 0xffff) << 8, n = this.near(v); return el('div', { textContent: `${hex(p, 4)}  ${hex(v, 4)}${n ? '  ' + n : ''}` }); }));
    }
    near(v) { // 복귀 주소로 보이는 값이면 어느 루틴인지
      if (v < 0x150 || v >= 0x8000) return '';
      for (let a = v; a > v - 400 && a > 0; a--) { const n = this.nameOf(a); if (n && !n.includes('.')) return `${n}+${v - a}`; }
      return '';
    }
    source(pc) { // 조립할 때 남긴 주소 → 소스 줄
      const { s } = this.app;
      if (!this.srcMap) {
        let lines = s.lines;
        if (!lines && s.main) { const r = GBASM.assemble({ files: (n) => UI.data.sources[n], main: s.main, defines: {} }); lines = r.ok ? r.lines : []; }
        this.srcMap = new Map((lines || []).map((l) => [l.addr >= 0x4000 && l.addr < 0x8000 ? l.bank << 16 | l.addr : l.addr, l]));
      }
      const l = this.srcMap.get(this.bankKey(pc)); if (!l) return '';
      const text = (UI.data.sources[l.file] || '').split('\n')[l.line - 1] || '';
      return `${l.file}:${l.line}  ${text.trim()}`;
    }
    registers(m, c) {
      const v = { AF: c.a << 8 | c.f, BC: c.b << 8 | c.c, DE: c.d << 8 | c.e, HL: c.h << 8 | c.l, SP: c.sp, PC: c.pc };
      const out = Object.entries(v).map(([k, x]) => { const ch = this.app.s.paused && this.prev[k] !== undefined && this.prev[k] !== x; return `<div><em>${k}</em><span class="${ch ? 'ch' : ''}">${hex(x, 4)}</span></div>`; });
      this.prev = v;
      const bits = (names, x) => names.map((n, i) => (n ? `<i class="${x >> i & 1 ? 'on' : ''}">${n}</i>` : '')).join('');
      out.push(`<div class="wide"><em>플래그</em><span>${bits(['', '', '', '', 'C', 'H', 'N', 'Z'], c.f).split('</i>').filter(Boolean).reverse().map((x) => x + '</i>').join('')}</span></div>`);
      const irq = ['VBL', 'STAT', 'TIM', 'SER', 'JOY'];
      out.push(`<div class="wide"><em>IE</em><span>${bits(irq, m.ie)}</span></div>`, `<div class="wide"><em>IF</em><span>${bits(irq, m.iflag)}</span></div>`);
      const st = c.locked ? '멈춤(없는 명령)' : c.halted ? 'HALT' : '실행';
      out.push(`<div><em>IME</em><span>${c.ime ? 1 : 0}</span></div><div><em>CPU</em><span>${st}</span></div>`);
      out.push(`<div><em>LY</em><span>${m.ppu.ly}</span></div><div><em>모드</em><span>${m.ppu.statMode}</span></div>`);
      out.push(`<div><em>LCDC</em><span>${hex(m.ppu.lcdc)}</span></div><div><em>뱅크</em><span>${hex(m.cart.romBank)}</span></div>`);
      out.push(`<div class="wide"><em>사이클</em><span>${(m.cycles / 4).toLocaleString('en')} M</span></div>`);
      $('regs').innerHTML = out.join('');
    }
    memory() {
      const a0 = this.app.s.syms[$('memAddr').value.trim()]?.addr ?? parseInt($('memAddr').value.replace(/^\$|^0x/i, ''), 16);
      if (Number.isNaN(a0)) { $('mem').textContent = '주소나 라벨을 적어 주세요'; return; }
      const m = this.app.s.m, start = a0 & 0xfff0, L = [];
      for (let r = 0; r < 8 && start + r * 16 < 0x10000; r++) {
        let h = '', t = '';
        for (let i = 0; i < 16; i++) { const a = start + r * 16 + i, v = m.peek(a); h += (a === a0 ? `<b>${hex(v)}</b>` : hex(v)) + (i === 7 ? '  ' : ' '); const c = v >= 32 && v < 127 ? String.fromCharCode(v) : '.'; t += c === '<' ? '&lt;' : c === '&' ? '&amp;' : c; }
        L.push(`${hex(start + r * 16, 4)}  ${h} ${t}`);
      }
      $('mem').innerHTML = L.join('\n');
    }
  };
})(globalThis);
