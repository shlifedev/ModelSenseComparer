// 결과물의 한 장면을 열어 두고 초마다 몇 프레임이 나오는지 재요. 다른 프로그램이 GPU를 쓰지 않을 때 돌리세요.
//   node evaluation/fps.mjs <결과 폴더> <번호> <주소 뒤에 붙일 값> [초=20]
//   예) node evaluation/fps.mjs results/gpt-6.3-astra 16 theme=1
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [root, id, query = "", seconds = 20] = process.argv.slice(2), dir = join(resolve(root), readdirSync(resolve(root)).find((n) => n.startsWith(id + "-")));
const entry = ["index.html", "playground/index.html"].map((p) => join(dir, p)).find(existsSync), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), "arena-fps-")), portFile = join(profile, "DevToolsActivePort");
const proc = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--mute-audio", "--use-angle=metal", "--enable-gpu-rasterization", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "about:blank"], { stdio: "ignore" });
for (let i = 0; i < 200 && !(existsSync(portFile) && readFileSync(portFile, "utf8").includes("\n")); i++) await sleep(50);
const [port, path] = readFileSync(portFile, "utf8").trim().split("\n"), ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let n = 0; const waiting = new Map();
ws.onmessage = ({ data }) => { const m = JSON.parse(data), w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); };
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
const { targetId } = await send("Target.createTarget", { url: "about:blank", newWindow: true }), { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId); await send("Runtime.enable", {}, sessionId);
await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
// 페이지가 열리자마자 프레임을 세기 시작해요.
await send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__fps = []; addEventListener('load', () => { const f = (t) => { __fps.push(t); requestAnimationFrame(f); }; requestAnimationFrame(f); });" }, sessionId);
await send("Page.navigate", { url: pathToFileURL(entry) + (query ? "?" + query : "") }, sessionId); await sleep((+seconds + 1.5) * 1000);
const { result } = await send("Runtime.evaluate", { expression: "JSON.stringify(window.__fps)", returnByValue: true }, sessionId), t = JSON.parse(result.value);
const per = Array.from({ length: +seconds }, (_, s) => t.filter((v) => v >= t[0] + s * 1000 && v < t[0] + (s + 1) * 1000).length), gaps = t.slice(1).map((v, i) => v - t[i]);
console.log(`${root.split("/").filter(Boolean).at(-1)} ${id} ${query} | 초당 프레임 ${per.join(" ")} | 평균 ${(per.reduce((a, b) => a + b, 0) / per.length).toFixed(1)} | 가장 긴 프레임 ${Math.max(...gaps).toFixed(0)}ms`);
await Promise.race([send("Browser.close").catch(() => {}), sleep(2000)]); await sleep(300); proc.kill("SIGKILL");
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); process.exit(0);
