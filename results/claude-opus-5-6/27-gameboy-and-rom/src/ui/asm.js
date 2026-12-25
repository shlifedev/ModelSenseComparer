// 브라우저 안 어셈블러: 소스를 고치고 빌드해서 바로 돌린다
(function (root) {
  'use strict';
  const UI = root.UI, { $, el } = UI, ASM = root.GBASM;
  UI.AsmPanel = class {
    constructor(app) {
      this.app = app; this.edits = {};
      for (const k of Object.keys(UI.data.sources)) { const e = UI.store.get('src.' + k); if (e !== null) this.edits[k] = e; }
      $('asmMain').append(...Object.entries(UI.data.mains).map(([k, f]) => el('option', { value: k, textContent: UI.names[k] || f })));
      $('asmMain').value = 'hello';
      $('asmMain').onchange = () => this.pickMain();
      $('asmFile').onchange = () => this.open($('asmFile').value);
      $('asmRun').onclick = () => this.build(true); $('asmSave').onclick = () => { const r = this.build(false); if (r) UI.download($('asmMain').value + '.gb', r.rom); };
      $('asmRevert').onclick = () => { delete this.edits[this.file]; UI.store.del('src.' + this.file); this.open(this.file); $('asmOut').replaceChildren('원래 소스로 되돌렸어요'); };
      const t = $('src');
      t.oninput = () => { this.edits[this.file] = t.value; UI.store.set('src.' + this.file, t.value); this.gutter(); this.mark(); };
      t.onscroll = () => { $('gutter').scrollTop = t.scrollTop; };
      t.onkeydown = (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.build(true); }
        else if (e.key === 'Tab' && !e.shiftKey && !this.escaped) { e.preventDefault(); document.execCommand('insertText', false, '  '); }
        this.escaped = e.key === 'Escape'; // Esc 다음의 Tab은 편집기를 빠져나간다
      };
      this.errors = []; this.pickMain();
    }
    text(f) { return this.edits[f] ?? UI.data.sources[f]; }
    pickMain() {
      const main = UI.data.mains[$('asmMain').value], dir = main.split('/')[0];
      const files = Object.keys(UI.data.sources).filter((f) => f === main || (dir === 'game' ? f.startsWith('game/') : dir === 'tests' ? f === 'tests/lib.inc' || (f === 'tests/oracle.inc' && main.includes('cpu')) || f === 'game/hardware.inc' : f === 'game/hardware.inc'));
      files.sort((a, b) => (b === main) - (a === main) || a.localeCompare(b));
      this.files = files; this.errors = []; this.open(main);
    }
    mark() { $('asmFile').replaceChildren(...this.files.map((f) => el('option', { value: f, textContent: f + (f in this.edits ? ' (고침)' : '') }))); $('asmFile').value = this.file; $('asmRevert').disabled = !(this.file in this.edits); }
    open(f, line) {
      if (!this.files.includes(f)) this.files.push(f);
      this.file = f; const t = $('src'); t.value = this.text(f); this.gutter(true); this.mark();
      if (line) {
        const L = t.value.split('\n'), at = L.slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0);
        t.focus(); t.setSelectionRange(at, at + (L[line - 1] || '').length);
        t.scrollTop = Math.max(0, (line - 8) * parseFloat(getComputedStyle(t).lineHeight));
      } else t.scrollTop = 0;
      $('gutter').scrollTop = t.scrollTop;
    }
    gutter(force) {
      const n = $('src').value.split('\n').length, bad = new Set(this.errors.filter((e) => e.file === this.file).map((e) => e.line));
      const key = n + ':' + [...bad]; if (!force && key === this.gkey) return; this.gkey = key;
      $('gutter').innerHTML = Array.from({ length: n }, (_, i) => (bad.has(i + 1) ? `<b> ${i + 1} </b>` : i + 1)).join('\n') + '\n\n\n';
    }
    build(run) {
      const target = $('asmMain').value, main = UI.data.mains[target], t0 = performance.now();
      const r = ASM.assemble({ files: (n) => this.text(n), main, defines: {} }), ms = (performance.now() - t0).toFixed(0);
      const out = r.warnings.map((w) => el('div', { className: 'warn', textContent: `${w.file}:${w.line}: 경고: ${w.message}` }));
      this.errors = r.ok ? [] : r.errors;
      if (r.prints) out.push(el('div', { textContent: r.prints.trimEnd() }));
      for (const e of this.errors) out.push(el('button', { textContent: ASM.formatError(e), onclick: () => this.open(e.file, e.line) }));
      if (r.ok) out.push(el('div', { className: 'ok', textContent: `${main}: ${r.rom.length / 1024}KB, ${r.stats.lines.toLocaleString()}줄, ${ms}ms. 헤더 체크섬 $${UI.hex(r.rom[0x14d])}, 전체 체크섬 $${UI.hex(r.rom[0x14e] << 8 | r.rom[0x14f], 4)}` }));
      else out.unshift(el('div', { className: 'dim', textContent: `에러 ${r.errors.length}개. 줄을 누르면 그 자리로 가요` }));
      $('asmOut').replaceChildren(...out); this.gutter(true);
      if (!r.ok) return null;
      if (run) this.app.runBuilt(target, r);
      return r;
    }
  };
})(globalThis);
