/* src의 조각을 index.html 하나로 합친다. 실행: node build.mjs (의존성 없음) */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const D = path.dirname(fileURLToPath(import.meta.url)), rd = f => fs.readFileSync(path.join(D, f), 'utf8');
const FONTS = [['Moru Plex', 500, 'plex-500'], ['Moru Plex', 700, 'plex-700'], ['Moru Dot', 400, 'neodgm'], ['Moru Seg', 400, 'dseg7'], ['Moru Myeongjo', 400, 'myeongjo-400'], ['Moru Myeongjo', 800, 'myeongjo-800'],
  ['Moru Headline', 900, 'notoserif-900'], ['Moru Sign', 400, 'dohyeon'], ['Moru Pen', 400, 'pen'], ['Moru Shop', 400, 'gowun'], ['Moru Poster', 400, 'blackhan'], ['Moru Mono', 400, 'coding-400'], ['Moru Mono', 700, 'coding-700'],
  ['Moru Line', 500, 'pretendard-500'], ['Moru Line', 800, 'pretendard-800']];
const fonts = FONTS.map(([f, w, n]) => `@font-face{font-family:"${f}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(D, 'fonts', n + '.woff2')).toString('base64')}) format("woff2")}`).join('\n');
const T = [[1, 'panel'], [2, 'news'], [3, 'rental'], [4, 'poster'], [5, 'metro']];
const js = s => s.replace(/<\/script/g, '<\\/script');
let h = rd('template.html');
const put = (k, v) => { h = h.split(k).join(v); };
put('/*@fonts*/', fonts); put('/*@base*/', rd('base.css'));
put('<!--@themes-->', T.map(([n, f]) => `<style data-theme-css="${n}" media="${n === 1 ? 'all' : 'not all'}">${rd(`themes/${n}-${f}.css`)}</style>`).join('\n'));
put('<!--@scripts-->', ['data.js', 'letters.js', 'covers.js', 'app.js', ...T.map(([n, f]) => `themes/${n}-${f}.js`)].map(f => `<script>${js(rd(f))}</script>`).join('\n') + '\n<script>boot()</script>');
fs.writeFileSync(path.join(D, '..', 'index.html'), h); console.log('index.html', (h.length / 1e6).toFixed(2) + 'MB');
