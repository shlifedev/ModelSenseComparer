// 21번 채점. probes.py의 프로그램을 모델이 만든 실행기와 진짜 python3에 넣고 출력을 비교해요.
//   node evaluation/21-python/compare.cjs results/<모델>/21-code-time-travel
const { execFileSync } = require("child_process");
const { readFileSync } = require("fs");
const { basename, dirname, join, resolve } = require("path");
const { pathToFileURL } = require("url");

// 실행기를 부르는 방법은 모델마다 달라요. 새 모델은 여기에 하나 추가하세요.
// 결과물 폴더를 받아서, 소스를 넣으면 { output, error }를 돌려주는 함수를 만들어요.
const ADAPTERS = {
  "gpt-6.3-astra": (dir) => {
    require(dir + "/src/parser.js");
    require(dir + "/src/engine.js");
    return (code) => PyTrace.run(code, false);
  },
  "gemini-helium": async (dir) => {
    const { runAndTrace } = await import(pathToFileURL(dir + "/src/py/index.js"));
    return (code) => { const r = runAndTrace(code, { trace: false, maxSteps: 1e7 }); return { output: r.stdout, error: r.ok ? null : r.error }; };
  },
};

const dir = resolve(process.argv[2]), model = basename(dirname(dir));
if (!ADAPTERS[model]) { console.error(`${model} 실행기를 부르는 방법이 없어요. ADAPTERS에 추가하세요.`); process.exit(1); }
const programs = readFileSync(join(__dirname, "probes.py"), "utf8").split(/^# --- /m).slice(1).map((t) => {
  const i = t.indexOf("\n");
  return [t.slice(0, i), t.slice(i + 1)];
});

(async () => {
const run = await ADAPTERS[model](dir);
let same = 0;
const bad = [];
for (const [name, code] of programs) {
  const want = execFileSync("python3", ["-c", code], { encoding: "utf8" });
  let got;
  try { got = run(code); } catch (e) { got = { output: "", error: String(e) }; }
  if (!got.error && got.output === want) same++; else bad.push([name, got, want]);
}

console.log(`같음 ${same}/${programs.length}`);
for (const [name, got, want] of bad) {
  console.log("== " + name, got.error ? JSON.stringify(got.error).slice(0, 300) : "");
  const a = (got.output || "").split("\n"), b = want.split("\n"), i = b.findIndex((x, k) => x !== a[k]);
  if (i >= 0) console.log("  파이썬: " + b[i].slice(0, 300) + "\n  결과물: " + String(a[i]).slice(0, 300));
}
})();
