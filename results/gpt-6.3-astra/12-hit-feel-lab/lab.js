"use strict";
const $ = (q) => document.querySelector(q),
  $$ = (q) => Array.from(document.querySelectorAll(q));
const icons = {
  tracks: '<path d="M2 5h4m4 0h12M2 12h4m4 0h12M2 19h4m4 0h12"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/>',
  sound: '<path d="M11 4 6 9H3v6h3l5 5zM15 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M11 4 6 9H3v6h3l5 5zM16 9l6 6m0-6-6 6"/>',
  screen: '<rect x="3" y="4" width="18" height="16" rx="2"/>',
  split: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M12 5v14"/>',
  people:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-2a5 5 0 0 1 5-4h4a5 5 0 0 1 5 4v2m-1-15q6 3 0 6m3 3q4 1 4 6"/>',
  reset: '<path d="M4 10a8.2 8.2 0 1 1 1 7M4 4v6h6"/>',
  bot: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M12 7V3H9M8 12v3m8-3v3M1 12v3m22-3v3"/>',
  timeline: '<path d="M1 13h5l4-10 4 18 4-11 2 3h3"/>',
  prev: '<path d="M5 5v14M19 5 9 12l10 7z" fill="currentColor"/>',
  next: '<path d="M19 5v14M5 5l10 7-10 7z" fill="currentColor"/>',
  play: '<path d="M6 3 20 12 6 21z" fill="currentColor"/>',
  pause: '<path d="M6 4h3v16H6zm9 0h3v16h-3z" fill="currentColor"/>',
  tune: '<path d="M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-5h-1m1-3h.01"/>',
  close: '<path d="M5 5l14 14m0-14L5 19"/>',
};
const svg = (id) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
  icons[id] +
  "</svg>";
const pixel = [
  '<path fill="#787d8c" d="M2 15h20v3H2zM5 18h14v2H5z"/><path fill="#c7c9d1" d="M2 13h20v2H2zM7 9h10v2H7z"/>',
  '<path fill="#a2482c" d="M5 7h6v2h3v2h3v5h-3v3h-3v3H9v-3H6v-2H3v-6h2z"/><path fill="#ff8144" d="M10 3h4v2h3v2h3v2h2v4h-2v2h-2v2h-3v-3h-3v-2H9v-2H6V7h2V5h2zM3 18h2v-3h3v-3h3v3H9v3H6v3H3z"/><path fill="#ffda88" d="M10 3h4v2h-4zM8 5h2v2H8zm6 0h3v2h-3zm3 2h2v2h-2z"/>',
  '<path fill="#3daeb3" d="M3 16h2v-5h2V8h3V6h3V4h4V2h5v6h-2v3h-3v2h-2v3h-4v2H6v3H3z"/><path fill="#89ecdb" d="M4 16v-5h2V8h3V6h3V4h4V2h6v2h-4v2h-3v2h-3v2H9v3H7v3z"/><path fill="#dafcef" d="M2 21h2v-3h2v-3h2v-2h3v-2h2v-1h2v2h-2v2h-2v2H8v2H6v2H4v2H2z"/>',
  '<path fill="#aa6cf0" d="M1 10h7V6H6V2h4v3h3v2h2V4h4V2h3v4h-2v3h-2v2h5v3h-6v3h2v5h-4v-3h-4v-3H9v3H6v3H2v-4h2v-3h2v-2H1z"/><path fill="#e3acff" d="M5 11h5V7h2v3h5v2h-2v3h-4v-2H8v2H6v-2H5z"/><path fill="#fff3ec" d="M10 10h4v4h-4z"/>',
];
for (let el of $$("[data-ico]")) el.insertAdjacentHTML("afterbegin", svg(el.dataset.ico));
let configs = [preset(1), preset(2)],
  coeff = configs.map(scaled),
  side = 0,
  split = false,
  auto = true,
  paused = false;
let demo = new URLSearchParams(location.search).get("demo") === "1",
  part = 0;
let count = 3,
  worlds = [],
  historyFrames = [],
  cursor = -1,
  frameNo = 0,
  tick = 0,
  cat = "전체";
let pending = [],
  held = new Set(),
  wasPaused = false,
  drag = false,
  dirty = true;
const canvases = $$(".view canvas"),
  tip = $("#tip"),
  strip = $("#strip"),
  graph = $("#graph");
let hideTimer;
function toast(str) {
  let el = $("#toast");
  el.textContent = str;
  el.hidden = false;
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => (el.hidden = true), 1900);
}
function tint(input) {
  input.style.setProperty("--v", (100 * (+input.value - input.min)) / (input.max - input.min) + "%");
}
function refreshTags() {
  document.querySelector("main").classList.toggle("compare", split);
  $("#split").classList.toggle("selected", split);
  $("#single").classList.toggle("selected", !split);
  $("#bot").classList.toggle("on", auto);
  $("#bot").setAttribute("aria-pressed", auto);
  $("#count").value = count;
  configs.forEach((c, i) => {
    let tag = $$(".tag")[i],
      suffix = names[c.index] + (c.edited ? " *" : "");
    tag.innerHTML = split ? "AB"[i] + " · " + suffix : "<i></i>" + suffix;
    tag.classList.toggle("selected", side === i);
    tag.tabIndex = split ? 0 : -1;
    let b = $$("#ab button")[i];
    b.textContent = "AB"[i] + " · " + suffix;
    b.classList.toggle("selected", side === i);
  });
  let cur = configs[side];
  $$("#presets button").forEach((b, i) => {
    b.classList.toggle("selected", cur.index === i);
    b.classList.toggle("edited", cur.edited && cur.index === i);
    b.setAttribute("aria-pressed", cur.index === i);
  });
  $("#amount").value = cur.master;
  tint($("#amount"));
  $("#master output").textContent = cur.master + "%";
  $("#demoLabel").hidden = !demo;
  if (demo)
    $("#demoLabel").textContent =
      "DEMO  0" + (part + 1) + " / 06  ·  " + (names[part] || ["80마리 난전", "A/B 비교"][part - 4]);
  dirty = true;
}
function exitDemo() {
  if (demo) {
    demo = false;
    refreshTags();
  }
}
function edit() {
  exitDemo();
  branch();
  configs[side].edited = true;
  coeff[side] = scaled(configs[side]);
  refreshTags();
}
function showTip(el, p) {
  tip.innerHTML =
    "<strong>" + p.name + "</strong><p><b>의도</b>" + p.why + "</p><p><b>과하면</b>" + p.risk + "</p>";
  tip.hidden = false;
  let b = el.getBoundingClientRect();
  tip.style.left =
    Math.max(
      6,
      b.left > tip.offsetWidth + 28
        ? b.left - tip.offsetWidth - 16
        : Math.min(innerWidth - tip.offsetWidth - 6, b.left),
    ) + "px";
  tip.style.top =
    clamp(b.left > tip.offsetWidth + 28 ? b.top - 22 : b.bottom + 4, 6, innerHeight - tip.offsetHeight - 6) +
    "px";
}
function syncSwitches() {
  const cur = configs[side];
  for (let row of $$(".setting")) {
    let off = !cur.master || !!cur.off[row.dataset.param];
    row.querySelector(".switch").setAttribute("aria-checked", !off);
    row.classList.toggle("off", off);
  }
  $("#zeroTip").hidden = cur.master !== 0;
}
function build() {
  let box = $("#parameters"),
    cur = configs[side];
  tip.hidden = true;
  box.replaceChildren();
  for (let p of params) {
    if (cat !== "전체" && p.cat !== cat) continue;
    let row = document.createElement("div");
    row.className = "setting";
    row.dataset.param = p.id;
    row.innerHTML =
      '<button class="switch" role="switch" aria-label="' +
      p.name +
      ' 적용"></button><button class="name" aria-label="' +
      p.name +
      ' 설명">' +
      p.name +
      svg("info") +
      '</button><input aria-label="' +
      p.name +
      '" type="range" min="' +
      p.min +
      '" max="' +
      p.max +
      '" value="' +
      cur.values[p.id] +
      '"><output class="value"></output>';
    let [sw, name, input, val] = row.children;
    let sync = () => {
      val.innerHTML = input.value + "<small>" + p.unit + "</small>";
      tint(input);
    };
    function fromZero() {
      if (cur.master) return;
      cur.master = 100;
      cur.off = Object.fromEntries(params.map((q) => [q.id, true]));
    }
    sw.onclick = () => {
      fromZero();
      cur.off[p.id] = !cur.off[p.id];
      syncSwitches();
      edit();
    };
    input.oninput = () => {
      fromZero();
      cur.values[p.id] = +input.value;
      cur.off[p.id] = false;
      sync();
      syncSwitches();
      edit();
    };
    name.onpointerenter = () => showTip(name, p);
    name.onpointerleave = () => (tip.hidden = true);
    name.onfocus = () => showTip(name, p);
    name.onblur = () => (tip.hidden = true);
    name.onclick = () => showTip(name, p);
    name.setAttribute("aria-description", p.why + " " + p.risk);
    sync();
    box.append(row);
  }
  syncSwitches();
  refreshTags();
}
for (let [i, str] of names.entries()) {
  let b = document.createElement("button");
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + pixel[i] + "</svg>" + str;
  b.onclick = () => {
    unlock();
    exitDemo();
    branch();
    configs[side] = preset(i);
    coeff[side] = scaled(configs[side]);
    if (auto && !paused) reset();
    build();
  };
  $("#presets").append(b);
}
for (let str of ["전체", "동작", "화면", "효과", "사운드"]) {
  let b = document.createElement("button");
  b.innerHTML = str + (str === "전체" ? "<small>" + params.length + "</small>" : "");
  b.classList.toggle("selected", str === cat);
  b.onclick = () => {
    cat = str;
    for (let el of $$("#filter button")) el.classList.toggle("selected", el === b);
    build();
    $("#parameters").scrollTop = 0;
  };
  $("#filter").append(b);
}
$("#parameters").onscroll = () => (tip.hidden = true);
window.addEventListener("scroll", () => (tip.hidden = true));
$("#amount").oninput = (e) => {
  configs[side].master = +e.target.value;
  syncSwitches();
  edit();
};
$("#defaults").onclick = () => $$("#presets button")[configs[side].index].click();
function selectSide(i) {
  if (split) {
    side = i;
    build();
  }
}
$$(".tag").forEach((el, i) => (el.onclick = () => selectSide(i)));
$$("#ab button").forEach((el, i) => (el.onclick = () => selectSide(i)));
function exportJSON() {
  const map = (c, i) => {
    let k = coeff[i];
    return {
      preset: names[c.index],
      masterPercent: c.master,
      parameters: Object.fromEntries(
        params.map((p) => [
          p.id,
          {
            name: p.name,
            enabled: !!c.master && !c.off[p.id],
            value: c.values[p.id],
            unit: p.unit,
            effective: k[p.id],
          },
        ]),
      ),
    };
  };
  return JSON.stringify(
    {
      schema: "hit-feel-lab/1",
      fps: 60,
      viewportPx: [480, 248],
      units: {
        f: "frames",
        px: "logical pixels",
        "%": "percent",
        "°": "degrees",
        st: "semitones",
        겹: "layers",
        개: "count",
      },
      moveUnits: { prep: "f", active: "f", recover: "f", reach: "px", power: "multiplier", dmg: "hp" },
      moves,
      A: map(configs[0], 0),
      B: split ? map(configs[1], 1) : undefined,
    },
    null,
    2,
  );
}
$("#copy").onclick = async () => {
  let txt = exportJSON();
  try {
    await navigator.clipboard.writeText(txt);
  } catch {
    let t = $("#export textarea");
    t.value = txt;
    $("#export").showModal();
    t.focus();
    t.select();
    try {
      if (!document.execCommand("copy")) return;
    } catch {
      return;
    }
    $("#export").close();
  }
  toast((split ? "A/B 설정을" : "설정을") + " JSON으로 복사했어요");
};
function audioButton() {
  $("#audio").innerHTML = svg(Sound.on ? "sound" : "mute");
  $("#audio").title = Sound.on ? "소리 끄기" : "소리 켜기";
  $("#audio").setAttribute("aria-label", $("#audio").title);
}
let soundChoice = false;
function toggleAudio(on) {
  soundChoice = true;
  try {
    Sound.set(on);
    audioButton();
  } catch {
    toast("이 환경에서는 오디오를 시작할 수 없어요");
  }
}
function unlock() {
  if (!soundChoice) toggleAudio(true);
}
$("#audio").onclick = () => toggleAudio(!Sound.on);
audioButton();
$("#help").onclick = () => {
  wasPaused = paused;
  pause(true);
  $("#manual").showModal();
};
$("#manual").onclose = () => pause(wasPaused);
for (let el of $$(".close")) el.onclick = () => el.closest("dialog").close();
$("#tour").onclick = () => {
  unlock();
  wasPaused = false;
  $("#manual").close();
  demo = true;
  setPart(0);
};
function pause(v) {
  paused = v;
  $("#play").innerHTML = svg(v ? "play" : "pause");
  $("#play").setAttribute("aria-label", v ? "재생" : "일시정지");
  $("#still").hidden = !v;
  dirty = true;
}
function resetWorld() {
  worlds = Array.from({ length: split ? 2 : 1 }, () => create(count));
  tick = 0;
}
function reset() {
  startFrame = 0;
  held.clear();
  pending = [];
  historyFrames = [];
  cursor = -1;
  frameNo = 0;
  resetWorld();
  record();
  refreshTags();
  dirty = true;
}
function setPart(i) {
  part = i;
  split = i === 5;
  count = i === 4 ? 80 : 3;
  side = 0;
  configs = [preset(i < 4 ? i : 1), preset(2)];
  coeff = configs.map(scaled);
  auto = true;
  reset();
  build();
}
function mode(b) {
  exitDemo();
  side = 0;
  split = b;
  reset();
  build();
}
$("#single").onclick = () => mode(false);
$("#split").onclick = () => mode(true);
$("#count").onchange = (e) => {
  exitDemo();
  count = +e.target.value;
  reset();
};
$("#reset").onclick = () => {
  exitDemo();
  reset();
};
$("#bot").onclick = () => {
  exitDemo();
  auto = !auto;
  if (auto) unlock();
  reset();
  pause(false);
};
$("#play").onclick = () => pause(!paused);
// 변경되는 객체만 복제한다. 타격 이펙트와 잔상은 생성 시점의 값만 보관한다.
function record() {
  historyFrames.push({ frameNo, tick, worlds: worlds.map(cloneWorld) });
  if (historyFrames.length > 240) historyFrames.shift();
  cursor = historyFrames.length - 1;
}
function restore(i) {
  cursor = clamp(i, 0, historyFrames.length - 1);
  let r = historyFrames[cursor];
  frameNo = r.frameNo;
  tick = r.tick;
  worlds = r.worlds.map(cloneWorld);
  dirty = true;
}
function branch() {
  historyFrames.length = cursor + 1;
}
// 기록 안에서는 양쪽 스냅샷을 함께 읽고, 끝에 도달하면 하나의 입력으로 양쪽을 갱신한다.
function advance(audible = true) {
  if (cursor < historyFrames.length - 1) {
    restore(cursor + 1);
  } else {
    if (auto && tick >= cycle) {
      if (demo) setPart((part + 1) % 6);
      else resetWorld();
    }
    let dir = Number(held.has("right")) - Number(held.has("left"));
    let keys = auto ? score.filter((a) => a[0] === tick).map((a) => a[1]) : pending;
    for (let i = 0; i < worlds.length; i++) update(worlds[i], coeff[i], keys, dir);
    pending = [];
    frameNo++;
    tick++;
    record();
  }
  if (audible) Sound.play(worlds[side].sounds);
  dirty = true;
}
function step(d) {
  pause(true);
  if (d < 0) restore(cursor - 1);
  else advance();
}
$("#prev").onclick = () => step(-1);
$("#next").onclick = () => step(1);
const inputMap = {
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyA: "left",
  KeyD: "right",
  KeyZ: "z",
  KeyX: "x",
  KeyC: "c",
  KeyV: "v",
};
function input(key) {
  unlock();
  exitDemo();
  if (auto) {
    auto = false;
    if (!paused) reset();
    else refreshTags();
  }
  branch();
  held.add(key);
  if (!["left", "right"].includes(key)) pending.push(key);
  if (paused) advance();
}
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey || $("dialog[open]")) return;
  if (e.code === "Escape") tip.hidden = true;
  if (e.target.matches("input,select") && e.code.startsWith("Arrow")) return;
  let key = inputMap[e.code];
  if (key) {
    e.preventDefault();
    if (!e.repeat) input(key);
    return;
  }
  if (["Comma", "Period", "Space", "KeyR"].includes(e.code)) {
    e.preventDefault();
    if (e.code === "Space") {
      if (!e.repeat) pause(!paused);
    }
    if (e.code === "KeyR" && !e.repeat) $("#reset").click();
    if (e.code === "Comma" || e.code === "Period") step(e.code === "Comma" ? -1 : 1);
  }
});
window.addEventListener("keyup", (e) => held.delete(inputMap[e.code]));
window.addEventListener("blur", () => held.clear());
const pads = $$("[data-key]");
for (let b of pads) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    input(b.dataset.key);
  };
  b.onlostpointercapture = () => held.delete(b.dataset.key);
  b.onclick = (e) => {
    if (!e.detail) {
      input(b.dataset.key);
      held.delete(b.dataset.key);
    }
  };
}
// 프레임을 드래그하는 동안에는 원점을 고정해야 커서 위치가 바뀌지 않는다.
const spans = 120;
let startFrame = 0,
  detailed = false;
const colors = { 동작: "#ff945d", 화면: "#59c5b8", 효과: "#ebc063", 사운드: "#b298ff" };
const simple = $("#labels").innerHTML;
$("#detail").onclick = () => {
  detailed = !detailed;
  $(".timeline").classList.toggle("expanded", detailed);
  $("#detail").setAttribute("aria-pressed", detailed);
  $("#labels").innerHTML = detailed
    ? '<output id="frame"></output><span style="--lane:#ff945d">공격 동작</span>' +
      params.map((p) => '<span style="--lane:' + colors[p.cat] + '">' + p.name + "</span>").join("")
    : simple;
  dirty = true;
};
function lane(s, j) {
  if (!j) return s.stage;
  if (detailed) return s.events.includes(params[j - 1].id) ? " " : "";
  if (j === 1)
    return s.events.includes("stop")
      ? "히트스톱"
      : s.events.includes("recoil")
        ? "경직"
        : s.events.includes("push")
          ? "넉백"
          : s.events.includes("flash")
            ? "플래시"
            : "";
  if (j === 2)
    return s.events.includes("shake")
      ? "셰이크"
      : s.events.includes("slow")
        ? "슬로모션"
        : s.events.includes("zoom")
          ? "줌"
          : s.events.includes("smear")
            ? "스미어"
            : s.events.includes("ghost")
              ? "잔상"
              : "";
  return s.events.includes("layers") ? "타격" : s.events.includes("wind") ? "스윙" : "";
}
function timeline() {
  const c = strip.getContext("2d"),
    w = graph.clientWidth,
    h = graph.clientHeight,
    dpr = window.devicePixelRatio || 1;
  if (strip.width !== Math.round(w * dpr) || strip.height !== Math.round(h * dpr)) {
    strip.width = w * dpr;
    strip.height = h * dpr;
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  if (!drag)
    startFrame = clamp(
      frameNo - 98,
      historyFrames[0].frameNo,
      Math.max(historyFrames[0].frameNo, historyFrames.at(-1).frameNo - 105),
    );
  const dx = w / spans,
    start = startFrame - historyFrames[0].frameNo;
  c.font = '11px "SFMono-Regular",Consolas,monospace';
  const lines = detailed ? params.length + 1 : 4,
    pitch = detailed ? 23 : 25;
  for (let j = 0; j < lines; j++) {
    c.fillStyle = "#131418";
    c.fillRect(0, 26 + j * pitch, w, pitch - 4);
  }
  for (let i = 0; i < spans; i++) {
    let x = Math.floor(dx * i),
      n = startFrame + i;
    if (n % 5 === 0) {
      c.fillStyle = n % 10 === 0 ? "#34353c" : "#23242a";
      c.fillRect(x, 23, 1, h - 23);
      if (n % (w < 520 ? 20 : 10) === 0 && x < w - 18) {
        c.fillStyle = "#9295a1";
        c.fillText(n, x, 15);
      }
    }
  }
  for (let j = 0; j < lines; j++) {
    const row = (i) => historyFrames[i + start]?.worlds[side];
    for (let i = 0; i < spans && row(i);) {
      let s = row(i),
        txt = lane(s, j),
        n = i + 1;
      if (!txt) {
        i++;
        continue;
      }
      while (n < spans && row(n) && lane(row(n), j) === txt) n++;
      let x = Math.floor(i * dx),
        y = 27 + j * pitch,
        a = Math.max(2, Math.floor(n * dx) - x - 1);
      let col = detailed && j ? colors[params[j - 1].cat] : ["#ff945d", "#ebc063", "#59c5b8", "#b298ff"][j];
      c.fillStyle = col;
      c.globalAlpha =
        detailed && j
          ? 0.85
          : j === 0
            ? s.phase === "준비"
              ? 0.52
              : s.phase === "회복"
                ? 0.26
                : 0.94
            : j === 1 && txt !== "히트스톱"
              ? 0.48
              : j === 2
                ? 0.64
                : 0.95;
      c.beginPath();
      c.roundRect(x, y, a, pitch - 6, Math.min(a / 2, 3));
      c.fill();
      c.globalAlpha = 1;
      c.font = '600 10px -apple-system,"Apple SD Gothic Neo",sans-serif';
      c.fillStyle = j === 0 && s.phase === "회복" ? "#fbbf98" : "#15161b";
      if (txt !== " " && a > c.measureText(txt).width + 5)
        c.fillText(txt, x + (a - c.measureText(txt).width) / 2, y + 13);
      i = n;
    }
  }
  let x = Math.floor((frameNo - startFrame + 0.5) * dx);
  c.fillStyle = "#ff7440";
  c.fillRect(x, 19, 2, h - 19);
  c.beginPath();
  c.moveTo(x - 4, 18);
  c.lineTo(x + 6, 18);
  c.lineTo(x + 1, 24);
  c.fill();
  $("#frame").textContent = "F " + String(frameNo).padStart(4, "0");
  let s = worlds[side],
    out = $("#inspect");
  let info = (split ? "AB"[side] + " · " : "") + (s.stage || "대기");
  out.innerHTML = paused
    ? "<b>" + info + "</b>" + (s.events.map((id) => byId[id].name).join(" · ") || "활성 효과 없음")
    : "";
  $("#prev").disabled = cursor === 0;
}
function seek(e) {
  let b = strip.getBoundingClientRect();
  restore(
    startFrame +
      Math.floor(clamp((e.clientX - b.left) / b.width, 0, 0.9999) * spans) -
      historyFrames[0].frameNo,
  );
}
graph.onpointerdown = (e) => {
  drag = true;
  pause(true);
  graph.setPointerCapture(e.pointerId);
  seek(e);
};
graph.onpointermove = (e) => {
  if (drag) seek(e);
};
graph.onlostpointercapture = () => (drag = false);
function render() {
  for (let i = 0; i < worlds.length; i++) {
    Art.draw(canvases[i], worlds[i], split);
    let el = canvases[i].nextElementSibling,
      hits = worlds[i].hits;
    if (el.dataset.hits !== String(hits)) {
      el.dataset.hits = hits;
      el.hidden = !hits;
      el.innerHTML = hits + "<small>" + (hits === 1 ? "HIT" : "HITS") + "</small>";
    }
  }
  let p = worlds[side].p;
  for (let b of pads)
    b.classList.toggle("press", held.has(b.dataset.key) || (auto && p.act[0] === b.dataset.key));
  timeline();
  dirty = false;
}
let prevTime = 0,
  budget = 0,
  lastFps = performance.now(),
  draws = 0;
function loop(time) {
  const dt = Math.min(100, prevTime ? time - prevTime : 0);
  prevTime = time;
  if (!paused) {
    budget += dt * 0.06 * Number($("#speed").value);
    while (budget >= 1) {
      advance();
      budget--;
    }
  }
  if (dirty) render();
  draws++;
  if (time - lastFps >= 1000) {
    $("#fps span").textContent = Math.round((draws * 1000) / (time - lastFps)) + " FPS";
    lastFps = time;
    draws = 0;
  }
  requestAnimationFrame(loop);
}
window.addEventListener("resize", () => (dirty = true));
if (demo) setPart(0);
else {
  build();
  reset();
}
pause(false);
render();
requestAnimationFrame(loop);
