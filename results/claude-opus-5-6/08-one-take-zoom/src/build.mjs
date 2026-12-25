// 실행: node src/build.mjs  →  src의 조각을 순서대로 이어 붙여 ../index.html 하나로 만든다. 의존성 없음.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = dirname(fileURLToPath(import.meta.url));
const js = readdirSync(dir).filter(f => /^\d\d_.*\.js$/.test(f)).sort().map(f => `// ===== ${f} =====\n` + readFileSync(join(dir, f), 'utf8')).join('\n');
if (js.includes('</script')) throw new Error('script 종료 태그가 섞였어요');
const html = readFileSync(join(dir, 'shell.html'), 'utf8').replace('/*STYLE*/', () => readFileSync(join(dir, 'style.css'), 'utf8')).replace('/*SCRIPT*/', () => js);
writeFileSync(join(dir, '..', 'index.html'), html); console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
