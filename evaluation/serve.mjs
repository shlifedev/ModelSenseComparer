#!/usr/bin/env node
// 결과물을 브라우저로 볼 때 쓰는 로컬 서버예요. 이 컴퓨터에서만 열려요.
//   node evaluation/serve.mjs [포트=4630]
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";

const root = resolve(import.meta.dirname, ".."), port = +(process.argv[2] ?? 4630);
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".wasm": "application/wasm", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".mp4": "video/mp4", ".gb": "application/octet-stream", ".bin": "application/octet-stream" };
// 비교 화면이 결과물을 칸 안에 띄울 때만 멈춤과 소리를 조절하는 코드를 끼워 넣어요. 새 탭으로 열면 원본 그대로예요.
const framed = (req, path) => req.headers["sec-fetch-dest"] === "iframe" && /^\/results\/.+\.html$/.test(path) && /^https?:\/\/[^/]+\/(index\.html)?$/.test(req.headers.referer ?? "");
const inject = (html) => { const tag = `<script>${readFileSync(join(import.meta.dirname, "frame.js"), "utf8")}</script>`, at = html.match(/<head[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i); return at ? html.slice(0, at.index + at[0].length) + tag + html.slice(at.index + at[0].length) : tag + html; };
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

createServer((req, res) => {
  let path; try { path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)); } catch { res.writeHead(400).end(); return; }
  let file = join(root, path);
  if ((file !== root && !file.startsWith(root + sep)) || /(^|\/)\.git(\/|$)/.test(path) || !existsSync(file)) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("없는 파일이에요"); return; }
  if (statSync(file).isDirectory()) {
    if (!path.endsWith("/")) { res.writeHead(302, { location: encodeURI(path) + "/" }).end(); return; }
    if (existsSync(join(file, "index.html")) && path === "/") file = join(file, "index.html");
    else {
      const rows = readdirSync(file, { withFileTypes: true }).filter((e) => !e.name.startsWith(".")).map((e) => e.name + (e.isDirectory() ? "/" : "")).sort();
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><title>${esc(path)}</title><body style="font:15px/1.8 system-ui;margin:32px"><h1 style="font-size:20px">${esc(path)}</h1><a href="../">../</a><br>${rows.map((r) => `<a href="${encodeURIComponent(r).replace(/%2F$/, "/")}">${esc(r)}</a>`).join("<br>")}`);
      return;
    }
  }
  if (framed(req, path)) { res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(inject(readFileSync(file, "utf8"))); return; }
  const type = TYPE[extname(file).toLowerCase()] ?? "text/plain"; // md, py, hpp 같은 소스는 글자로 보여 줘요
  res.writeHead(200, { "content-type": /^(text|application\/json)/.test(type) ? type + "; charset=utf-8" : type, "content-length": statSync(file).size, "cache-control": "no-cache" });
  createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}/`));
