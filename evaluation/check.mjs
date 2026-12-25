#!/usr/bin/env node
// 결과물을 실제 크롬으로 열어서 같은 잣대로 재요. 설치할 것 없음(Node 22+, Google Chrome).
//
//   node evaluation/check.mjs <결과 폴더> [--only 01,06] [--jobs 4] [--modes open,demo,verify,stills] [--verify-timeout 120]
//   예) node evaluation/check.mjs results/gpt-6.3-astra
//
// 결과 폴더 아래 _check/ 에 스크린샷과 report.json을 남겨요.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf("--" + name); return i < 0 ? fallback : args[i + 1]; };
const root = resolve(args[0] ?? "results/gpt-6.3-astra");
const only = opt("only", "")?.split(",").filter(Boolean);
const jobs = +opt("jobs", 4);
const modes = opt("modes", "open,demo,verify,stills").split(",");
const verifyTimeout = +opt("verify-timeout", 120) * 1000;
const demoShots = opt("demo-shots", "4,10,18").split(",").map(Number);
const LATE = { "01": [30, 45], "02": [30, 45], "10": [26, 34, 42, 50] }; // 볼거리가 늦게 나오는 데모는 더 찍어요. [초]
const START = { "gemini-4-neon/13": '[data-action="fire-demo"]' }; // ?demo=1이 저절로 시작하지 않는 결과물은 시작 버튼을 눌러 줘요.
const chromePath = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORTRAIT = new Set(["10", "18"]); // 세로 화면이 기준인 문제
// 모델끼리 같은 순간을 비교하려고 고정해 둔 시점이에요. [주소 뒤에 붙일 값, 열고 나서 기다릴 초]
const STILLS = {
  "05": [["sandbox=1", 3]], "06": [["t=12", 2], ["t=38", 2], ["t=62", 2], ["t=80", 2]], "07": [["t=8", 2], ["t=24", 2], ["t=44", 2], ["specimen=1", 2]],
  "08": [["t=8", 2], ["t=25", 2], ["t=50", 2], ["t=78", 2]], "09": [["phase=2", 6], ["phase=3", 6]], "10": [["force=5", 9], ["force=5fake", 9], ["force=ten", 12]],
  "15": [["stress=1", 4]], "16": [["theme=1", 2], ["theme=2", 2], ["theme=3", 2], ["theme=4", 2], ["theme=5", 2]], "17": [["scenario=1", 3], ["scenario=2", 3], ["scenario=3", 3]],
  "22": [["shot=1", 5], ["shot=2", 5], ["shot=3", 5], ["shot=4", 5], ["shot=5", 5], ["shot=6", 5]], "23": [["scene=1", 10], ["scene=2", 10], ["scene=3", 10], ["scene=4", 10], ["scene=5", 10]],
  "24": [["shot=1", 5], ["shot=2", 5], ["shot=3", 5], ["shot=4", 5]], "25": [["sandbox=1", 3]], "30": [["scene=1", 4], ["scene=4", 6], ["scene=5", 4], ["scene=8", 8]],
};
const outDir = join(root, "_check");
mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 프롬프트가 요구한 모드만 검사해요. 요구하지 않은 ?demo, ?verify는 건너뛰어요.
const promptDir = resolve(opt("prompts", join(import.meta.dirname, "../prompts")));
const promptOf = Object.fromEntries(existsSync(promptDir) ? readdirSync(promptDir, { recursive: true }).filter((f) => /\d\d-[^/]+\.md$/.test(f)).map((f) => [f.split("/").at(-1).slice(0, -3), readFileSync(join(promptDir, f), "utf8")]) : []);
const wants = (name, mode) => mode === "open" || !(name in promptOf) || promptOf[name].includes(`?${mode}=1`);

const entryOf = (dir) => ["index.html", "playground/index.html"].map((p) => join(dir, p)).find(existsSync);

async function launch() {
  const profile = mkdtempSync(join(tmpdir(), "arena-chrome-"));
  const proc = spawn(chromePath, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run",
    "--no-default-browser-check", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--use-angle=metal",
    "--enable-gpu-rasterization", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows", "about:blank"], { stdio: "ignore" });
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; !existsSync(portFile) || !readFileSync(portFile, "utf8").includes("\n"); i++) { if (i > 200) throw new Error("크롬이 안 떠요"); await sleep(50); }
  const [port, path] = readFileSync(portFile, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const waiting = new Map(), listeners = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); }
    else listeners.get(m.sessionId)?.(m.method, m.params);
  };
  // 크롬이 먼저 끊기면 답을 기다리던 요청이 영영 안 끝나요. 전부 실패로 끝내서 다음으로 넘어가요.
  ws.onclose = () => { for (const w of waiting.values()) w.no(new Error("크롬 연결이 끊겼어요")); waiting.clear(); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { if (ws.readyState !== WebSocket.OPEN) return no(new Error("크롬 연결이 끊겼어요")); waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  return { send, listeners, close: async () => { await Promise.race([send("Browser.close").catch(() => {}), sleep(3000)]); await sleep(300); proc.kill("SIGKILL"); rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } };
}

async function openPage(browser, url, portrait) {
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank", newWindow: true });
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true });
  const send = (m, p) => browser.send(m, p, sessionId);
  const log = { errors: [], external: [], failed: [] };
  browser.listeners.set(sessionId, (method, p) => {
    if (method === "Runtime.exceptionThrown") log.errors.push((p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).slice(0, 300));
    if (method === "Runtime.consoleAPICalled" && p.type === "error") log.errors.push(p.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300));
    if (method === "Log.entryAdded" && p.entry.level === "error") log.errors.push(`${p.entry.text} ${p.entry.url ?? ""}`.slice(0, 300));
    if (method === "Network.requestWillBeSent" && /^(https?|wss?):/.test(p.request.url)) log.external.push(p.request.url);
    if (method === "Network.loadingFailed" && !p.canceled) log.failed.push(p.errorText);
    if (method === "Page.javascriptDialogOpening") send("Page.handleJavaScriptDialog", { accept: true }).catch(() => {});
  });
  for (const d of ["Page", "Runtime", "Log", "Network"]) await send(d + ".enable");
  await send("Emulation.setDeviceMetricsOverride", portrait ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  if (portrait) await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await send("Page.navigate", { url });
  const evaluate = async (expression, timeout = 20000) => {
    const r = await Promise.race([send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }), sleep(timeout).then(() => ({ timeout: true }))]);
    return r.timeout ? undefined : r.result?.value;
  };
  const shot = async (file) => {
    const r = await Promise.race([send("Page.captureScreenshot", { format: "jpeg", quality: 82 }), sleep(20000)]);
    if (r) writeFileSync(file, Buffer.from(r.data, "base64"));
    return !!r;
  };
  return { log, evaluate, shot, close: () => browser.send("Target.closeTarget", { targetId }).catch(() => {}) };
}

const FPS = `new Promise((ok) => { const t = []; const f = (n) => { t.push(n); n - t[0] < 2000 ? requestAnimationFrame(f) : (() => { const d = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b); ok({ fps: +(1000 * d.length / (t.at(-1) - t[0])).toFixed(1), p95ms: +d[Math.floor(d.length * 0.95)].toFixed(1) }); })(); }; requestAnimationFrame(f); })`;

async function check(browser, name, mode, wait) {
  const dir = join(root, name), entry = entryOf(dir), id = name.slice(0, 2), m = {};
  const base = pathToFileURL(entry).href;
  const page = await openPage(browser, mode === "open" ? base : `${base}?${wait ? mode : mode + "=1"}`, PORTRAIT.has(id));
  try {
    if (wait) { await sleep(wait * 1000); await page.shot(join(outDir, `${id}-${mode.replace("=", "")}.jpg`)); }
    else if (mode === "verify") {
      const start = Date.now();
      while (Date.now() - start < verifyTimeout && !(await page.evaluate("!!window.__verify?.done"))) await sleep(500);
      const v = await page.evaluate("window.__verify ? JSON.parse(JSON.stringify(window.__verify)) : null");
      m.seconds = Math.round((Date.now() - start) / 1000); m.done = !!v?.done; m.checks = v?.checks ?? null;
      m.passed = m.checks?.filter((c) => c.pass).length ?? 0; m.total = m.checks?.length ?? 0;
      await page.shot(join(outDir, `${id}-verify.jpg`));
    } else if (mode === "demo") {
      const button = START[`${basename(root)}/${id}`];
      if (button) { await sleep(1500); m.clicked = await page.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(button)}); b?.click(); return b ? b.textContent.trim().slice(0, 60) : null; })()`); }
      let at = 0;
      for (const [i, t] of [...demoShots, ...(LATE[id] ?? [])].entries()) { await sleep((t - at) * 1000); at = t; await page.shot(join(outDir, `${id}-demo${i + 1}.jpg`)); }
      m.shots = [...demoShots, ...(LATE[id] ?? [])]; Object.assign(m, await page.evaluate(FPS));
    } else { await sleep(2500); await page.shot(join(outDir, `${id}-open.jpg`)); Object.assign(m, await page.evaluate(FPS)); m.title = await page.evaluate("document.title"); }
  } catch (e) { m.crash = String(e.message ?? e); }
  m.errors = [...new Set(page.log.errors.map((e) => e.replaceAll(pathToFileURL(root).href + "/", "")))].slice(0, 8); // 내 컴퓨터 경로는 남기지 않아요
  m.external = [...new Set(page.log.external)].slice(0, 8);
  await page.close();
  return m;
}

const names = readdirSync(root).filter((n) => /^\d\d-/.test(n) && (!only.length || only.includes(n.slice(0, 2)))).sort();
const reportFile = join(outDir, "report.json");
const report = existsSync(reportFile) ? JSON.parse(readFileSync(reportFile, "utf8")) : {};
const queue = [];
for (const name of names) {
  const entry = entryOf(join(root, name));
  report[name] = { ...report[name], entry: entry ? entry.slice(join(root, name).length + 1) : null };
  if (!entry) console.log(`${name} | 웹 진입점 없음`);
  else {
    for (const mode of modes.filter((m) => m !== "stills" && wants(name, m))) queue.push([name, mode]);
    if (modes.includes("stills")) { report[name].stills = {}; for (const [q, wait] of STILLS[name.slice(0, 2)] ?? []) { report[name].stills[q] = null; queue.push([name, q, wait]); } } // 자리를 먼저 잡아서 순서를 고정해요
  }
}
// 가장 오래 걸리는 데모와 검증을 먼저 넣어요.
const cost = ([name, mode, wait]) => wait ?? { verify: 60, demo: 7 + Math.max(...demoShots, ...(LATE[name.slice(0, 2)] ?? [])), open: 5 }[mode];
queue.sort((a, b) => cost(b) - cost(a));
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
  const browser = await launch();
  for (let job; (job = queue.shift()); ) {
    const [name, mode, wait] = job, m = ((wait ? report[name].stills : report[name])[mode] = await check(browser, name, mode, wait).catch((e) => ({ crash: String(e.message ?? e), errors: [], external: [] })));
    const line = [name, mode === "verify" ? `verify ${m.done ? `${m.passed}/${m.total}` : "미완료"} ${m.seconds ?? "?"}초` : wait ? `스틸 ${mode}` : `${mode} ${m.fps ?? "?"}fps`];
    if (m.errors.length) line.push(`에러 ${m.errors.length}: ${m.errors[0].slice(0, 120)}`); if (m.external.length) line.push(`외부요청 ${m.external.length}: ${m.external[0]}`); if (m.crash) line.push("확인 실패: " + m.crash);
    for (const c of m.checks ?? []) if (!c.pass) line.push(`실패 항목: ${c.name} (측정 ${JSON.stringify(c.measured)}, 기대 ${JSON.stringify(c.expected)})`);
    console.log(line.join(" | "));
  }
  await browser.close();
}));
writeFileSync(reportFile, JSON.stringify(report, null, 2));
