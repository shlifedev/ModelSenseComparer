#!/usr/bin/env node
// GitHub Pages에 올릴 _site 폴더를 만들어요. 로컬 서버(serve.mjs)가 그때그때 해 주던 일을 미리 해 둬요.
//   node evaluation/site.mjs [만들 폴더=_site]
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, ".."), out = join(root, process.argv[2] ?? "_site");
rmSync(out, { recursive: true, force: true });
for (const x of ["index.html", "results", "assets"]) cpSync(join(root, x), join(out, x), { recursive: true, filter: (f) => !basename(f).startsWith(".") });

// 비교 화면의 칸 안에서 열렸을 때만 멈춤과 소리를 조절해요. 새 탭으로 열면 아무 일도 하지 않아요
const tag = `<script>if(window.frameElement?.dataset.m){${readFileSync(join(import.meta.dirname, "frame.js"), "utf8")}}else document.currentScript.remove()</script>`;
let n = 0;
for (const f of readdirSync(join(out, "results"), { recursive: true }).filter((f) => f.endsWith(".html"))) {
  const file = join(out, "results", f), html = readFileSync(file, "utf8"), at = html.match(/<head[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (!at) continue;
  writeFileSync(file, html.slice(0, at.index + at[0].length) + tag + html.slice(at.index + at[0].length)); n++;
}
if (!existsSync(join(out, "index.html")) || !n) throw new Error("배포본이 비었어요");
console.log(`_site: 결과물 화면 ${n}개`);
