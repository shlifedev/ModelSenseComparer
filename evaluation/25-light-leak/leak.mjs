// 25번 채점. 사방이 막힌 방을 그리고 바깥에 센 광원 네 개를 붙인 뒤, 방 안에 새어 든 빛을 재요. 10초쯤 걸려요.
//   node evaluation/25-light-leak/leak.mjs results/<모델>/25-radiance-cascades
// 벽을 지우고도 한 번 재서(대조) 그때는 방 안이 밝은지 같이 확인해요.
// 벽 각도(0, 17, 45도)와 두께(화면 폭의 1.04%, 0.63%, 0.21%)를 바꿔 가며 재요. 폭 1920에서 20, 12, 4픽셀이에요.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// 조명 엔진을 부르는 방법은 모델마다 달라요. 새 모델은 여기에 하나 추가하세요. 페이지 안에서 실행돼요.
// { W, H, run(walls, lights) }를 돌려줘요. 좌표와 크기는 화면 폭을 1로 둔 값이고, run은 픽셀 밝기 배열(왼쪽 위부터)을 돌려줘요.
const ADAPTERS = {
  "gpt-6.3-astra": () => {
    const world = bitmap();
    return { W, H, run: async (walls, lights) => {
      const R = Math.round;
      g = world; g.clearRect(0, 0, W, H);
      for (const w of walls) strokeLine(R(w.x0 * W), R(w.y0 * W), R(w.x1 * W), R(w.y1 * W), R((w.t * W - 1) / 2), "#928795");
      for (const l of lights) disc(R(l.x * W), R(l.y * W), R(l.r * W), "#ffffff");
      gpu.setWorld(world.canvas);
      for (let i = 0; i < 12; i++) gpu.frame();
      const px = await gpu.pixels(gpu.light, 0, 0, W, H);
      return Array.from({ length: W * H }, (_, i) => brightness(decode(px, i)));
    } };
  },
  "gemini-helium": () => {
    const E = window.__engine, gl = E.gl, W = E.RC_W, H = E.RC_H, flip = (s) => E.constructor.flipShapesY(s);
    return { W, H, run: async (walls, lights) => {
      E.resetBounceHistory();
      E.settleLighting(
        flip(walls.map((w) => ({ type: "seg", x0: w.x0 * W, y0: w.y0 * W, x1: w.x1 * W, y1: w.y1 * W, r: w.t * W / 2, color: [0.8, 0.8, 0.8] }))),
        flip(lights.map((l) => ({ type: "disk", x: l.x * W, y: l.y * W, r: l.r * W, color: [6, 6, 6] }))), 14);
      const px = new Float32Array(W * H * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, E.getCurrentIrrRT().fbo); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return Array.from({ length: W * H }, (_, i) => { const j = 4 * (W * (H - 1 - Math.floor(i / W)) + (i % W)); return Math.max(px[j], px[j + 1], px[j + 2]); });
    } };
  },
};

const body = async (setup) => {
  const { W, H, run } = await setup(), out = [], half = 70 / 480, o = half + 14 / 480, cx = 0.5, cy = H / W / 2, gap = 5 / 480;
  for (const deg of [0, 17, 45]) for (const t of [5 / 480, 3 / 480, 1 / 480]) {
    const a = (deg * Math.PI) / 180, P = (x, y) => ({ x: cx + x * Math.cos(a) - y * Math.sin(a), y: cy + x * Math.sin(a) + y * Math.cos(a) });
    const c = [P(-half, -half), P(half, -half), P(half, half), P(-half, half)];
    const walls = c.map((p, i) => ({ x0: p.x, y0: p.y, x1: c[(i + 1) % 4].x, y1: c[(i + 1) % 4].y, t }));
    const lights = [[-o, 0], [o, 0], [0, -o], [0, o]].map(([x, y]) => ({ ...P(x, y), r: 7 / 480 }));
    const measure = (px) => {
      let peak = 0, sum = 0, n = 0, outside = 0;
      for (let i = 0; i < px.length; i++) {
        const dx = ((i % W) + 0.5) / W - cx, dy = (Math.floor(i / W) + 0.5) / W - cy, u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)), v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
        if (u < half - gap && v < half - gap) { peak = Math.max(peak, px[i]); sum += px[i]; n++; } else if (u > half + gap || v > half + gap) outside = Math.max(outside, px[i]);
      }
      return { peak, mean: sum / n, outside };
    };
    const { peak, mean, outside } = measure(await run(walls, lights)), open = t === 5 / 480 ? measure(await run([], lights)).mean : null;
    out.push({ "각도": deg, "두께(폭 1920 기준)": Math.round(t * 1920), "방 안 평균": +mean.toFixed(5), "방 안 최대": +peak.toFixed(5), "바깥 최대": +outside.toFixed(3), "새는 비율(최대)": (100 * peak / outside).toFixed(3) + "%", "대조: 벽 없을 때 평균": open === null ? "" : +open.toFixed(4) });
  }
  return out;
};

const dir = resolve(process.argv[2]), adapter = ADAPTERS[basename(dirname(dir))];
if (!adapter) { console.error(`${basename(dirname(dir))} 조명 엔진을 부르는 방법이 없어요. ADAPTERS에 추가하세요.`); process.exit(1); }
const profile = mkdtempSync(join(tmpdir(), "leak25-")), portFile = join(profile, "DevToolsActivePort"), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--mute-audio", "--use-angle=metal", "about:blank"], { stdio: "ignore" });
for (let i = 0; i < 200 && !(existsSync(portFile) && readFileSync(portFile, "utf8").includes("\n")); i++) await sleep(50);
const [port, path] = readFileSync(portFile, "utf8").trim().split("\n"), ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let id = 0; const waiting = new Map();
ws.onmessage = ({ data }) => { const m = JSON.parse(data), w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); };
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetId } = await send("Target.createTarget", { url: "about:blank", newWindow: true }), { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId); await send("Runtime.enable", {}, sessionId);
await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
await send("Page.navigate", { url: pathToFileURL(join(dir, "index.html")) + "?sandbox=1" }, sessionId); await sleep(2500);
const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(${body})(${adapter})`, awaitPromise: true, returnByValue: true }, sessionId);
if (exceptionDetails) console.log(exceptionDetails.exception?.description ?? exceptionDetails.text); else console.table(result.value);
await Promise.race([send("Browser.close").catch(() => {}), sleep(2000)]); await sleep(300); proc.kill("SIGKILL");
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); process.exit(0);
