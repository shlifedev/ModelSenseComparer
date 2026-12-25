// 27번 채점. 공개 테스트 롬 40개를 모델이 만든 에뮬레이터에 넣어 봐요. 프로세스 4개로 나눠 돌려서 10초쯤 걸려요.
//   curl -L https://github.com/retrio/gb-test-roms/archive/refs/heads/master.zip -o roms.zip && unzip roms.zip
//   node evaluation/27-gameboy/run.cjs results/<모델>/27-gameboy-and-rom gb-test-roms-master
// 에뮬레이터를 부르는 방법은 모델마다 달라요. 새 모델은 아래 ADAPTERS에 결과 폴더 이름으로 추가하세요.
const { fork } = require("child_process");
const { readFileSync, readdirSync } = require("fs");
const { basename, dirname, join, resolve } = require("path");
const { pathToFileURL } = require("url");

// 롬을 넣으면 { step, seconds, serial, ram, screen }을 돌려줘요.
//   step: 명령 하나 실행, seconds: 에뮬레이터 안에서 흐른 시간, serial: 시리얼로 내보낸 글자
//   ram: 카트리지 램(일부 롬은 결과를 여기에 적어요), screen: 배경 타일 번호 18줄 x 20칸
const grid = (read) => Array.from({ length: 18 }, (_, y) => Array.from({ length: 20 }, (_, x) => read(0x9800 + y * 32 + x)));
const ADAPTERS = {
  "gpt-6.3-astra": (dir) => {
    const { DMG } = require(join(dir, "src/dmg.js"));
    return (rom) => {
      const gb = new DMG(rom), poke = gb.poke.bind(gb); let text = "";
      gb.poke = (a, v) => { if (a === 0xff02 && (v & 0x81) === 0x81) text += String.fromCharCode(gb.mem[0xff01]); poke(a, v); };
      return { step: () => gb.step(), seconds: () => gb.time / 4194304, serial: () => text, ram: () => gb.ram, screen: () => grid((a) => gb.mem[a]) };
    };
  },
  "gemini-helium": (dir) => {
    const m = require(join(dir, "emulator/gameboy.js")), GameBoy = m.GameBoy ?? m;
    return (rom) => {
      const gb = new GameBoy(); gb.loadROM(rom);
      return { step: () => gb.stepInstruction(), seconds: () => gb.totalTCycles / 4194304, serial: () => String.fromCharCode(...gb.serialLog), ram: () => gb.cart.ram, screen: () => grid((a) => gb.peek(a)) };
    };
  },
  "claude-opus-5-6": async (dir) => {
    const { loadScripts, EMU_FILES } = await import(pathToFileURL(join(dir, "src/node.mjs")).href), { GB } = loadScripts(EMU_FILES);
    return (rom) => {
      const gb = new GB.Machine(rom);
      return { step: () => gb.cpu.step(), seconds: () => gb.cycles / 4194304, serial: () => gb.timer.serialOut, ram: () => gb.cart.ram, screen: () => grid((a) => gb.peek(a)) };
    };
  },
};

const dir = resolve(process.argv[2]), roms = resolve(process.argv[3]);
const singles = (p) => readdirSync(join(roms, p)).filter((f) => f.endsWith(".gb")).sort().map((f) => join(p, f));
const GROUPS = {
  "CPU 명령": singles("cpu_instrs/individual"),
  "명령 타이밍": ["instr_timing/instr_timing.gb"],
  "메모리 타이밍": [...singles("mem_timing/individual"), ...singles("mem_timing-2/rom_singles")],
  "HALT 버그": ["halt_bug.gb"],
  "사운드": singles("dmg_sound/rom_singles"),
  "OAM 손상 버그": singles("oam_bug/rom_singles"),
  "인터럽트 시간 (컬러 기종용)": ["interrupt_time/interrupt_time.gb"],
};

function play(boot, file) {
  const gb = boot(new Uint8Array(readFileSync(join(roms, file)))), start = Date.now();
  while (Date.now() - start < 60000 && gb.seconds() < 90) {
    for (let i = 0; i < 20000; i++) gb.step();
    if (/Passed|Failed/.test(gb.serial())) return /Passed/.test(gb.serial());
    const m = gb.ram();
    if (gb.seconds() > 1 && m.length && m[1] === 0xde && m[2] === 0xb0 && m[3] === 0x61 && m[0] !== 0x80) return m[0] === 0;
  }
  const text = gb.screen().map((row) => row.map((c) => String.fromCharCode(c)).join("")).join(" ");
  return /Passed/.test(text);
}

const model = basename(dirname(dir)), adapter = ADAPTERS[model];
if (!adapter) { console.error(`${model} 에뮬레이터를 부르는 방법이 없어요. ADAPTERS에 추가하세요.`); process.exit(1); }

// 일꾼: 롬 이름을 받아서 돌리고 결과를 돌려줘요.
async function worker() {
  const boot = await adapter(dir);
  process.on("message", (file) => { let ok = false, error = null; try { ok = play(boot, file); } catch (e) { error = String(e.message ?? e); } process.send({ file, ok, error }); });
  process.send({ ready: true });
}

async function main() {
  const queue = Object.values(GROUPS).flat(), result = {};
  await Promise.all(Array.from({ length: 4 }, () => new Promise((done) => {
    const w = fork(__filename, [dir, roms, "--worker"]);
    w.on("message", (m) => { if (m.file) result[m.file] = m; const next = queue.shift(); next ? w.send(next) : w.kill(); });
    w.on("exit", done);
  })));
  let total = 0, passed = 0;
  for (const [name, files] of Object.entries(GROUPS)) {
    const failed = files.filter((f) => !result[f]?.ok); total += files.length; passed += files.length - failed.length;
    for (const f of failed) if (result[f]?.error ?? !result[f]) console.log("  오류", f, result[f]?.error ?? "일꾼이 죽었어요");
    console.log(`${name}: ${files.length - failed.length}/${files.length}`, failed.length ? "실패 " + failed.map((f) => f.split("/").pop()).join(", ") : "");
  }
  console.log(`전체 ${passed}/${total}`);
}
process.argv[4] === "--worker" ? worker() : main();
