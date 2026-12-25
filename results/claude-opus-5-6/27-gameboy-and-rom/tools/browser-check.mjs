// file://로 연 index.html을 헤드리스 Chrome에서 확인한다(설치하는 것 없음, DevTools 프로토콜을 직접 쓴다).
//   node tools/browser-check.mjs [스크린샷을 둘 폴더]      CHROME=/경로/chrome 으로 브라우저를 바꾼다
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../src/node.mjs';

const CANDIDATES = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch() {
  const bin = CANDIDATES.find((c) => c && fs.existsSync(c)); if (!bin) throw new Error('Chrome을 찾지 못했어요. CHROME 환경 변수로 알려 주세요');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dmg-check-'));
  const proc = spawn(bin, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--mute-audio', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise((ok, no) => { let b = ''; proc.stderr.on('data', (d) => { b += d; const m = /ws:\/\/\S+/.exec(b); if (m) ok(m[0]); }); proc.on('exit', () => no(new Error('브라우저가 바로 꺼졌어요: ' + b))); });
  const sock = new WebSocket(ws); await new Promise((r) => { sock.onopen = r; });
  let id = 0; const wait = new Map(), subs = new Set();
  sock.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const [ok, no] = wait.get(m.id); wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } else for (const f of subs) f(m); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++id, [ok, no]); sock.send(JSON.stringify({ id, method, params, sessionId })); });
  const page = async ({ width = 1440, height = 960, mobile = false, dpr = 1 } = {}) => {
    const { browserContextId } = await send('Target.createBrowserContext'); // 페이지마다 저장소를 따로
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true, browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId), errors = [], requests = [];
    subs.add((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value || a.description).join(' '));
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text);
      if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
    });
    await Promise.all([s('Runtime.enable'), s('Log.enable'), s('Network.enable'), s('Page.enable')]);
    await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
    if (mobile) await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    const ev = async (x) => { const r = await s('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    return {
      s, ev, errors, requests,
      open: async (q = '') => { await s('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'index.html')).href + q }); await sleep(700); },
      shot: async (f, full = false) => { const r = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); },
      key: async (code, ms = 80) => { const key = { Enter: 'Enter', Space: ' ', Backspace: 'Backspace' }[code] || (code.startsWith('Key') ? code[3].toLowerCase() : code), vk = { Enter: 13, Space: 32, Backspace: 8, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[code] || code.charCodeAt(3); await s('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key, windowsVirtualKeyCode: vk }); await sleep(ms); await s('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk }); },
      click: async (sel) => { const r = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); for (const type of ['mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', clickCount: 1 }); await sleep(60); },
      close: () => send('Target.closeTarget', { targetId }),
    };
  };
  const close = async () => { try { await send('Browser.close'); } catch { proc.kill(); } await new Promise((r) => (proc.exitCode !== null ? r() : proc.on('exit', r))); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); };
  return { page, close, sleep };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, 'tools/browser-check.mjs')) {
  const out = process.argv[2]; if (out) fs.mkdirSync(out, { recursive: true });
  const b = await launch(), res = [];
  const ok = (name, pass, got) => { res.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${got}`); };
  const shot = (p, n, full) => (out ? p.shot(path.join(out, n + '.png'), full) : null);
  const peek = (n) => `app.s.m.peek(app.symCache.${n}.addr)`, until = async (p, x, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.ev(x)) return true; await sleep(100); } return false; };
  const clean = (p, n) => { ok(`${n}: 에러 없음`, !p.errors.length, p.errors.join(' | ') || '0건'); const ext = p.requests.filter((u) => !/^(file|data|blob):/.test(u)); ok(`${n}: 외부 요청 없음`, !ext.length, `${p.requests.length}건 모두 file:/data:` + (ext.length ? ' 외부: ' + ext : '')); };
  try {
    await Promise.all([
      (async () => { // ---- 플레이와 도구
        const p = await b.page(); await p.open(); await sleep(1500);
        await p.click('#begin'); await p.key('Enter'); await sleep(1500);
        ok('소리 출력', await p.ev(`app.sound.ctx.state === 'running' && app.sound.fill > 0`), await p.ev(`app.sound.kind + ', 버퍼 ' + app.sound.fill`));
        const f0 = await p.ev('app.s.m.frame'); await sleep(2000); const fps = (await p.ev('app.s.m.frame') - f0) / 2; ok('실시간 속도', fps > 55 && fps < 65, fps.toFixed(1) + 'fps');
        await p.key('KeyX'); await until(p, `${peek('hWipe')} === 144 && ${peek('wPearlGoal')} === 5`); await sleep(1500); await until(p, `app.s.m.ppu.wy === 128 && app.s.m.ppu.lcdc & 32 && ${peek('hWipe')} === 144`);
        const x0 = await p.ev(`app.s.m.peek(app.symCache.hPx.addr + 1)`); await p.key('ArrowRight', 400); const x1 = await p.ev(`app.s.m.peek(app.symCache.hPx.addr + 1)`); ok('키보드로 걷는다', x1 > x0 + 8, `x ${x0} → ${x1}`);
        await shot(p, 'play');
        await p.key('KeyZ', 120); await sleep(300); ok('B로 물때가 바뀐다', await p.ev(peek('hTide')) === 1, 'hTide=1');
        // 되감기
        const a = await p.ev('app.s.m.frame'); await p.key('Backspace', 1000); const c = await p.ev('app.s.m.frame'); ok('되감기', c < a - 40, `프레임 ${a} → ${c}`);
        await sleep(300); ok('되감은 자리에서 이어진다', await p.ev('app.s.m.frame') > c, '진행 중');
        ok('10초 분량', await p.ev('UI.REWIND') === 597, '597프레임');
        // 상태 저장
        await p.click('#slots .slot:nth-child(1) button:nth-child(1)'); const sv = await p.ev('app.s.m.frame'); await sleep(800); await p.click('#slots .slot:nth-child(1) button:nth-child(2)'); const ld = await p.ev('app.s.m.frame');
        ok('상태 저장과 불러오기', Math.abs(ld - sv) < 20, `저장 무렵 ${sv}, 불러온 뒤 ${ld}`);
        // 디버거
        await p.click('[data-tab=debug]'); await p.click('#pause'); const pc0 = await p.ev('app.s.m.cycles'); await p.click('#dbgStep'); ok('한 단계 실행', await p.ev('app.s.m.cycles') > pc0, `${await p.ev('app.s.m.cycles') - pc0} 사이클`);
        await p.ev(`(()=>{const i=document.querySelector('#bpAddr');i.value='UpdateTide';document.querySelector('#bpForm').requestSubmit()})()`); await p.click('#dbgRun');
        const hit = await until(p, 'app.s.paused', 3000); ok('중단점', hit && await p.ev('app.s.m.cpu.pc === app.symCache.UpdateTide.addr'), await p.ev(`document.querySelector('#dbgWhy').textContent + ' / ' + document.querySelector('#srcLine').textContent`));
        await shot(p, 'debugger');
        await p.ev(`app.s.m.breakpoints.clear(); document.querySelector('#bpAddr').value='wTimeSec'; document.querySelector('#wpAdd').click()`); await p.click('#dbgRun');
        ok('쓰기 감시', await until(p, 'app.s.paused', 3000), await p.ev(`document.querySelector('#dbgWhy').textContent`)); await p.ev('app.s.m.watch.clear()'); await p.click('#dbgRun');
        for (const t of ['tiles', 'raster', 'sound']) { await p.click(`[data-tab=${t}]`); await sleep(400); await shot(p, t); }
        // 어셈블러: 에러 줄 → 고침 → 실행
        await p.click('[data-tab=asm]'); await p.ev(`(()=>{const s=document.querySelector('#src');s.value=s.value.replace('HELLO, DMG!','HI').replace('  di\\n','  dii\\n');s.dispatchEvent(new Event('input'))})()`); await p.click('#asmRun');
        const err = await p.ev(`document.querySelector('#asmOut button')?.textContent`); ok('어셈블러 에러에 줄 번호', /hello\.asm:9/.test(err || ''), err); await shot(p, 'asm-error');
        await p.ev(`(()=>{const s=document.querySelector('#src');s.value=s.value.replace('  dii\\n','  di\\n');s.dispatchEvent(new Event('input'))})()`); await p.click('#asmRun'); await sleep(500);
        ok('고친 소스를 빌드해 실행', await p.ev(`document.querySelector('#rom').value === 'asm' && app.s.m.ppu.front.some(v=>v)`), await p.ev(`document.querySelector('#asmOut').textContent`)); await shot(p, 'asm');
        await p.click('#asmRevert');
        // 배터리: 게임이 하듯 카트리지 RAM에 쓰고, 새로 고침 뒤에도 남는지
        await p.ev(`document.querySelector('#rom').value='game';document.querySelector('#rom').dispatchEvent(new Event('change'))`); await sleep(300);
        await p.ev(`app.s.m.write(0, 0x0a); app.s.m.write(0xa1f0, 0x5c); app.s.m.write(0, 0)`); await sleep(1500); await p.open(); await sleep(500);
        ok('배터리 저장이 새로 고침 뒤에 남는다', await p.ev('app.s.m.cart.ram[0x1f0]') === 0x5c, '$A1F0 = $' + (await p.ev('app.s.m.cart.ram[0x1f0]')).toString(16));
        clean(p, '플레이'); await p.close();
      })(),
      (async () => { // ---- 검증 화면
        const p = await b.page({ width: 1280 }); await p.open('?verify=1'); await until(p, 'window.__verify && __verify.done', 90000);
        const v = await p.ev('({done:__verify.done, n:__verify.checks.length, s:__verify.seconds, bad:__verify.checks.filter(c=>!c.pass), keys:Object.keys(__verify.checks[0])})');
        ok('?verify=1', v.done && !v.bad.length && v.n > 100, `${v.n}개 중 실패 ${v.bad.length}개, ${v.s?.toFixed(1)}초, 항목 ${v.keys}`); for (const x of v.bad) console.log('   ', JSON.stringify(x));
        await shot(p, 'verify'); clean(p, '검증'); await p.close();
      })(),
      (async () => { // ---- 데모
        const p = await b.page(); await p.open('?demo=1'); await sleep(9000); await shot(p, 'demo'); await p.click('#demoSpeed [data-s="8"]');
        const end = await until(p, `app.s.at >= UI.data.demo.ending + 200`, 60000); const f = await p.ev(`[app.s.at, app.s.m.peek(app.symCache.wCleared.addr), app.s.m.peek(app.symCache.wHearts.addr)]`);
        ok('?demo=1이 엔딩까지 간다', end && f[1] === 1, `${f[0]}프레임, wCleared=${f[1]}`); await shot(p, 'demo-end');
        ok('데모는 저장을 건드리지 않는다', await p.ev(`Object.keys(localStorage).filter(k=>k.startsWith('dmg.bat')).length`) === 0, '배터리 저장 0개'); clean(p, '데모'); await p.close();
      })(),
      (async () => { // ---- 휴대폰
        const p = await b.page({ width: 390, height: 844, mobile: true, dpr: 3 }); await p.open(); await sleep(1200);
        ok('휴대폰 가로 넘침 없음', await p.ev('document.documentElement.scrollWidth') <= 390, await p.ev('document.documentElement.scrollWidth') + 'px');
        const at = (sel) => p.ev(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,b:r.bottom}})()`);
        const A = await at('[data-b=A]'), R = await at('[data-k=R]'); ok('터치 단추가 첫 화면에 다 보인다', A.b <= 844 && A.x + 32 <= 390 && (await at('[data-b=START]')).b <= 844, `아래 끝 ${A.b.toFixed(0)}px`);
        await p.s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: R.x, y: R.y, id: 1 }, { x: A.x, y: A.y, id: 2 }] }); await sleep(120); const m = await p.ev('app.input.mask'); await shot(p, 'phone');
        await p.s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(60); ok('두 손가락 동시 입력', m === 17 && await p.ev('app.input.mask') === 0, `오른쪽+A = ${m}, 뗀 뒤 ${await p.ev('app.input.mask')}`);
        // 게임패드(가짜 패드 상태를 넣어 매핑만 본다)
        await p.ev(`navigator.getGamepads = () => [{ connected: true, axes: [-1, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0 || i === 9 })) }]`); await sleep(100); ok('게임패드 매핑', await p.ev('app.input.pad') === (2 | 16 | 128), `왼쪽+A+START = ${await p.ev('app.input.pad')}`);
        await shot(p, 'phone-full', true); clean(p, '휴대폰'); await p.close();
      })(),
    ]);
  } finally { await b.close(); }
  console.log(`${res.filter(Boolean).length}/${res.length} 통과`); process.exit(res.every(Boolean) ? 0 : 1);
}
