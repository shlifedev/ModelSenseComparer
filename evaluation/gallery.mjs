#!/usr/bin/env node
// 프롬프트와 결과 폴더를 훑어서 저장소 맨 위에 비교 화면(index.html)을 만들어요.
// 새 모델 결과를 results/<모델>/ 에 넣고 check.mjs를 돌린 다음 다시 실행하면 비교 칸이 하나 늘어요.
// 화면은 영어가 기본이고 한국어로 바꿀 수 있어요. 그래서 글자는 [영어, 한국어] 짝으로 넣고, 영어 번역은 en.json에서 가져와요.
//   node evaluation/gallery.mjs [저장소 경로]
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? join(import.meta.dirname, ".."));
const read = (p, fallback) => (existsSync(join(root, p)) ? readFileSync(join(root, p), "utf8") : fallback);
const CATEGORY = { "01-game": "복잡한 게임", "02-cinematic": "시네마틱 연출", "03-game-direction": "게임 속 연출", "04-ui": "UI 센스", "05-product": "제품 만들기", "06-graphics": "그래픽스", "07-hard-coding": "코딩 난제" };
const PORTRAIT = new Set(["10", "18"]);
// 목록에서 보여 줄 장면이에요. 여기 없으면 데모 10초, 데모가 없으면 첫 화면을 써요.
const HERO = { "01": "demo4", "02": "demo4", "06": "t38", "07": "t24", "08": "t25", "10": "demo5", "16": "theme1", "17": "scenario1", "22": "shot5", "23": "scene3", "24": "shot2", "30": "scene1" };
const STILL = { t: (v) => [`${v}s`, `${v}초`], specimen: () => ["Type specimen", "글자 견본"], sandbox: () => ["Sandbox", "놀이터"], stress: () => ["Stress test", "부하"], theme: (v) => [`Theme ${v}`, `테마 ${v}`], scene: (v) => [`Scene ${v}`, `장면 ${v}`], scenario: (v) => [`Incident ${v}`, `사건 ${v}`], shot: (v) => [`View ${v}`, `시점 ${v}`], phase: (v) => [`Phase ${v}`, `페이즈 ${v}`], force: (v) => ({ 5: ["Guaranteed 5★", "5성 확정"], "5fake": ["Fake-out 5★", "5성 페이크"], ten: ["10-pull", "10연차"] })[v] ?? v };
// 재생 버튼을 눌러야 움직이는 결과물이에요. 셋을 같이 돌릴 때는 비교 화면이 대신 눌러 줘요. sound는 소리를 시계로 써서, 브라우저가 소리를 허용하는 첫 클릭까지 기다려야 하는 것
const AUTO = { "gpt-6.3-astra/06": { q: "", sel: "#play", sound: true }, "gpt-6.3-astra/07": { q: "", sel: "#toggle", sound: true }, "gemini-4-neon/13": { q: "?demo=1", sel: '[data-action="fire-demo"]' } };
const EN = JSON.parse(read("evaluation/en.json", "{}")), untranslated = [];
const pair = (ko, en, where) => { if (!ko) return null; if (!en) untranslated.push(where); return [en ?? ko, ko]; };
const scorePair = (s) => s && [Object.entries(EN.score).reduce((a, [ko, en]) => a.replace(ko, en), s), s];

const folders = readdirSync(join(root, "results")).filter((m) => !m.startsWith(".") && statSync(join(root, "results", m)).isDirectory()).sort();
const info = Object.fromEntries(folders.map((m) => [m, { report: JSON.parse(read(`results/${m}/_check/report.json`, "{}")), runs: JSON.parse(read(`results/${m}/runs.json`, "{}")) }]));
const firstRun = (m) => Object.values(info[m].runs.runs ?? {}).map((r) => r.startedAt).sort()[0] ?? "9";
folders.sort((a, b) => firstRun(a).localeCompare(firstRun(b)) || a.localeCompare(b)); // 먼저 돌린 모델이 왼쪽에 와요
const scores = JSON.parse(read("evaluation/scores.json", "{}"));

const models = folders.map((m) => {
  const done = Object.values(info[m].runs.runs ?? {}).filter((r) => r.status === "completed"), avg = (f) => (done.length ? done.reduce((a, r) => a + f(r), 0) / done.length : 0);
  return { id: m, label: info[m].runs.label ?? m, effort: info[m].runs.reasoningEffort ?? "–", done: done.length, planned: info[m].runs.only?.length ?? readdirSync(join(root, "prompts"), { recursive: true }).filter((f) => f.endsWith(".md")).length, minutes: +avg((r) => r.minutes).toFixed(1), tokens: Math.round(avg((r) => r.tokens.output) / 1000) };
});

const problems = Object.keys(CATEGORY).flatMap((cat) => readdirSync(join(root, "prompts", cat)).filter((f) => f.endsWith(".md")).sort().map((f) => {
  const text = read(`prompts/${cat}/${f}`), name = f.slice(0, -3), id = name.slice(0, 2), moments = new Map();
  const add = (key, label, q) => { if (!moments.has(key)) moments.set(key, { key, label, q }); };
  for (const m of folders) { // 모델마다 찍힌 장면이 달라도 한 줄로 합쳐요
    const r = info[m].report[name]; if (!r?.entry) continue;
    add("open", ["First screen", "첫 화면"], "");
    (r.demo ? r.demo.shots ?? [4, 10, 18] : []).forEach((t, i) => add(`demo${i + 1}`, [`Demo ${t}s`, `데모 ${t}초`], "?demo=1"));
  }
  for (const m of folders) for (const q of Object.keys(info[m].report[name]?.stills ?? {})) { const [k, v] = q.split("="); add(q.replace("=", ""), (STILL[k] ?? ((x) => `${k} ${x}`))(v), "?" + q); }
  const runs = Object.fromEntries(folders.map((m) => {
    const dir = `results/${m}/${name}`, r = info[m].report[name] ?? {}, run = info[m].runs.runs?.[id], has = existsSync(join(root, dir));
    const errors = ["open", "demo", "verify"].reduce((a, k) => a + (r[k]?.errors?.length ?? 0), 0), fps = r.demo?.fps ?? r.open?.fps;
    return [m, {
      ran: !!run || has, dir: has ? dir : null, entry: has && r.entry ? `${dir}/${r.entry}` : null, status: ["failed", "interrupted"].includes(run?.status) ? run.status : run || has ? "done" : "none",
      shots: [...moments.keys()].filter((k) => has && existsSync(join(root, `results/${m}/_check/${id}-${k}.jpg`))),
      verify: r.verify ? (r.verify.done ? `${r.verify.passed} / ${r.verify.total}` : ["unfinished", "안 끝남"]) : null, verifyBad: !!r.verify && (!r.verify.done || r.verify.passed < r.verify.total),
      fps: fps ? Math.round(fps) : null, errors, minutes: run?.minutes ? Math.round(run.minutes) : null, tokens: run?.tokens ? Math.round(run.tokens.output / 1000) : null,
      auto: AUTO[`${m}/${id}`] ?? null, score: scorePair(scores[id]?.[m]) || null, note: pair(run?.note, EN.notes[m]?.[id], `notes ${m} ${id}`), warn: !!run?.warn,
      docs: ["NOTES.md", "REPORT.md", "BALANCE.md"].filter((d) => existsSync(join(root, dir, d))),
    }];
  }));
  const shown = [...moments.values()].filter((x) => folders.some((m) => runs[m].shots.includes(x.key)));
  return { id, cat, name, title: pair(text.match(/^# (.+)/)[1], EN.problems[id]?.[0], `title ${id}`), lead: pair(text.split(/\n\n+/).slice(1).find((p) => !/^[#>"\-`|]/.test(p)), EN.problems[id]?.[1], `lead ${id}`) ?? "", prompt: `prompts/${cat}/${f}`, portrait: PORTRAIT.has(id), scoreOf: pair(scores[id]?.what, EN.scoreOf[id], `scoreOf ${id}`),
    verifyUrl: text.includes("?verify=1"), moments: shown, hero: [HERO[id], "demo2", "open"].find((k) => shown.some((x) => x.key === k)) ?? null, runs };
}));

const page = readFileSync(join(import.meta.dirname, "gallery.html"), "utf8");
const data = JSON.stringify({ category: Object.fromEntries(Object.entries(CATEGORY).map(([c, ko]) => [c, pair(ko, EN.category[c], `category ${c}`)])), models, problems }).replace(/</g, "\\u003c");
writeFileSync(join(root, "index.html"), page.replace("/*DATA*/null", () => data));
console.log(`index.html: 프롬프트 ${problems.length}개, 모델 ${folders.join(", ")}`);
if (untranslated.length) console.warn(`en.json에 번역이 없어서 한국어로 나와요: ${untranslated.join(", ")}`);
