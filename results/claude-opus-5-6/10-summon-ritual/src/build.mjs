// 사용법: src 폴더에서 `npm install` 뒤 `node build.mjs`. 결과는 ../index.html 한 파일이다.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(process.env.SUMMON_MODULES ?? here, 'x.js'));
const esbuild = require('esbuild'), subsetFont = require('subset-font');

const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === 'node_modules' ? [] : e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]));
const read = (f) => fs.readFileSync(path.join(here, f), 'utf8');
// 화면에 나오는 글자만 남긴다: 주석을 뺀 원본에 나타난 글자 전부
const used = new Set(files(here).filter((f) => /\.(js|html)$/.test(f)).map((f) => fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '')).join('') + '0123456789%.,');

async function fonts(pkg, family) {
  const dir = path.dirname(require.resolve(pkg + '/package.json')), css = fs.readFileSync(path.join(dir, '400.css'), 'utf8'), out = [], left = new Set([...used].filter((c) => c > ' '));
  for (const block of css.match(/@font-face\s*{[^}]+}/g)) {
    const url = block.match(/url\((\.\/[^)]+\.woff2)\)/)[1], range = block.match(/unicode-range:\s*([^;]+);/)?.[1];
    if (!range) continue;
    const R = range.split(',').map((r) => r.trim().slice(2).split('-').map((x) => parseInt(x, 16))), mine = [...left].filter((c) => R.some(([a, b = a]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b));
    if (!mine.length) continue;
    mine.forEach((c) => left.delete(c));
    const buf = await subsetFont(fs.readFileSync(path.join(dir, url)), mine.join(''), { targetFormat: 'woff2' });
    out.push(`@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${buf.toString('base64')}) format("woff2");unicode-range:${mine.map((c) => 'U+' + c.codePointAt(0).toString(16)).join(',')}}`);
  }
  return out.join('\n');
}

const js = await esbuild.build({ entryPoints: [path.join(here, 'main.js')], bundle: true, minify: true, write: false, format: 'iife', target: ['es2022', 'safari16'], charset: 'utf8', legalComments: 'none' });
const css = await esbuild.transform(read('style.css'), { loader: 'css', minify: true, charset: 'utf8' });
const lic = '/* 글꼴: Song Myung (c) 2018 The Song Myung Project Authors, Gowun Batang (c) 2021 The Gowun Batang Project Authors. SIL Open Font License 1.1, 전문은 src/OFL.txt */\n';
const F = (await fonts('@fontsource/song-myung', 'Song Myung')) + '\n' + (await fonts('@fontsource/gowun-batang', 'Gowun Batang')) + '\n';
const html = read('template.html').replace('/*FONTS*/', () => lic + '\n').replace('/*CSS*/', () => '').replace('</style>', () => css.code + '</style>');
const full = html.replace(lic, () => lic + F).replace('/*JS*/', () => js.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
fs.writeFileSync(path.join(here, '..', 'index.html'), full);
console.log('index.html', (full.length / 1024).toFixed(0) + 'KB', '글자', used.size);
