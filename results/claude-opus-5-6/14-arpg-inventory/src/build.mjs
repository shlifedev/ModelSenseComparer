// 실행: node src/build.mjs → index.html 한 장. 의존성은 없다.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), rd = (f) => fs.readFileSync(path.join(src, f), 'utf8');
const js = fs.readdirSync(path.join(src, 'js')).filter((f) => f.endsWith('.js')).sort().map((f) => rd('js/' + f)).join('\n');
const face = (fam, w, f, range) => `@font-face{font-family:"${fam}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(src, 'fonts', f)).toString('base64')}) format("woff2");unicode-range:${range}}`;
const KO = 'U+1100-11FF,U+3000-318F,U+AC00-D7AF,U+2190-26FF', LA = 'U+0000-0FFF,U+2000-218F';
const fonts = [face('Solgi Sans', 400, 'sans-400-ko.woff2', KO), face('Solgi Sans', 400, 'sans-400-la.woff2', LA), face('Solgi Sans', '600 700', 'sans-600-ko.woff2', KO), face('Solgi Sans', '600 700', 'sans-600-la.woff2', LA), face('Solgi Head', 700, 'head-700-ko.woff2', KO), face('Solgi Head', 700, 'head-700-la.woff2', LA)].join('\n');
const html = rd('template.html').replace('/*__CSS__*/', () => rd('css/style.css').replace('/*__FONTS__*/', () => fonts)).replace('/*__JS__*/', () => `(() => {\n${js}\nif (new URLSearchParams(location.search).has('test')) window.__solgi = { get S() { return S; }, V, ITEMS, Act, Nav, Pad, Demo, Pointer, Hist, J, itemAt, atRect, checkState, els, emu, eqOf, idsIn, gridEl, layout, Sfx };\n})();`);
fs.writeFileSync(path.join(src, '..', 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(0) + 'KB');
