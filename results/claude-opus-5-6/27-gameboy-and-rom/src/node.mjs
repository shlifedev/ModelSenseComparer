// Node에서 같은 소스를 쓰기 위한 진입점. 브라우저는 <script>로 읽는다.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const EMU_FILES = ['cart', 'timer', 'ppu', 'apu', 'cpu', 'machine', 'disasm'].map((n) => `src/emu/${n}.js`);

export function loadScripts(files, patch = (name, src) => src) {
  const sandbox = { console, TextEncoder, TextDecoder };
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  for (const f of files) {
    vm.runInContext(patch(f, fs.readFileSync(path.join(ROOT, f), 'utf8')), ctx, { filename: f });
  }
  return sandbox;
}
