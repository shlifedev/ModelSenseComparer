#!/usr/bin/env node
'use strict';

// Runs 4 game-oriented benchmarks comparing opt: false vs opt: true (median of 5 warmed-up runs).

const { compile } = require('../src/compiler');

const BENCHMARKS = [
  {
    name: 'Particle Physics Step',
    args: [800, 1200, 98, 97, 17],
    code: `
const DEBUG: bool = false
fn clamp_v(x: int, lo: int, hi: int) -> int {
  if x < lo { lo } else if x > hi { hi } else { x }
}
fn step_vel(v: int, accel: int, damp: int) -> int {
  ((v + accel) * damp) / 100
}
fn unused_debug_calc(x: int) -> int { x * 31 + 17 }

export fn bench(n: int, iters: int, gravity: int, drag: int, scale: int) -> int {
  let mut checksum = 0
  for step in 0..iters {
    let mut i = 0
    while i < n {
      let inv_force = ((gravity * scale) + 73) ^ (scale * 13)
      let inv_lo = -scale * 50
      let inv_hi = scale * 50
      let v0 = step_vel(i * 3 - 200, inv_force, drag)
      let v1 = clamp_v(v0, inv_lo, inv_hi)
      let v2 = step_vel(v1, inv_force - (step & 7), drag)
      checksum = (checksum + v2) & 0x7fffffff
      if DEBUG { checksum += unused_debug_calc(v2) }
      i += 1
    }
  }
  checksum
}
fn main() { print(bench(800, 1200, 98, 97, 17)) }
`,
  },
  {
    name: 'Raymarch Distance Loop',
    args: [1200, 1200, 30, 20, 40],
    code: `
const ENABLE_TRACE: bool = false
fn abs_i(x: int) -> int { if x < 0 { -x } else { x } }
fn min_i(a: int, b: int) -> int { if a < b { a } else { b } }
fn sd_box(px: int, py: int, bx: int, by: int) -> int {
  let dx = abs_i(px) - bx
  let dy = abs_i(py) - by
  if dx > dy { dx } else { dy }
}
fn scene_sdf(x: int, y: int, cx: int, cy: int, rad: int) -> int {
  let d1 = sd_box(x - cx, y - cy, rad, rad)
  let d2 = sd_box(x + cx, y - cy, rad / 2, rad)
  min_i(d1, d2)
}

export fn bench(w: int, h: int, cx: int, cy: int, rad: int) -> int {
  let mut total = 0
  for y in 0..h {
    for x in 0..w {
      let bias = rad * 3 + cx * 2 - cy
      let d = scene_sdf(x - 600, y - 600, cx, cy, rad)
      total = (total + d + bias) & 0x7fffffff
      if ENABLE_TRACE { total += x * y }
    }
  }
  total
}
fn main() { print(bench(1200, 1200, 30, 20, 40)) }
`,
  },
  {
    name: '2D Tile Grid Relaxation',
    args: [240, 7, 50],
    code: `
const W: int = 64
const H: int = 64
const LOG_STEPS: bool = false
fn idx2(r: int, c: int, stride: int) -> int { r * stride + c }
fn cell_cost(v: int, base: int, penalty: int) -> int {
  let t = v + base
  if t > penalty { t - penalty } else { t }
}

export fn bench(passes: int, base_cost: int, penalty: int) -> int {
  let grid: [int] = []
  let total_cells = W * H
  for i in 0..total_cells { grid.push((i * 17) % 100) }
  let mut acc = 0
  for pass in 0..passes {
    for r in 0..H {
      let row_off = r * W
      for c in 0..W {
        let id = idx2(r, c, W)
        let inv = base_cost * 3 + penalty
        let v = cell_cost(grid[id], inv + (row_off & 7), penalty)
        grid[id] = v & 255
        acc = (acc + v) & 0x7fffffff
        if LOG_STEPS { acc += 1 }
      }
    }
  }
  acc
}
fn main() { print(bench(240, 7, 50)) }
`,
  },
  {
    name: 'Combat AI Scoring Loop',
    args: [1600, 800, 60, 175],
    code: `
const VERBOSE: bool = false
fn armor_mitigate(dmg: int, armor: int) -> int {
  let red = (armor * 3) / 4
  let out = dmg - red
  if out < 1 { 1 } else { out }
}
fn crit_bonus(dmg: int, mult: int) -> int {
  (dmg * mult) / 100
}
fn combo_score(base: int, hit: int, mult: int, armor: int) -> int {
  let c = crit_bonus(base, mult)
  armor_mitigate(c + hit * 2, armor)
}

export fn bench(rounds: int, units: int, base: int, mult: int) -> int {
  let mut total = 0
  for round in 0..rounds {
    for unit in 0..units {
      let inv_armor = (base & 15) + (mult & 7) + 12
      let inv_bonus = (base * mult) + 13
      let s = combo_score(base + (unit & 15), round & 7, mult, inv_armor) + inv_bonus
      total = (total + s) & 0x7fffffff
      if VERBOSE { total += round }
    }
  }
  total
}
fn main() { print(bench(1600, 800, 60, 175)) }
`,
  },
];

function measureMedian(wasmBytes, args, runs = 5) {
  const mod = new WebAssembly.Module(wasmBytes);
  const inst = new WebAssembly.Instance(mod, {
    env: {
      print_str() {},
      trap() { throw new Error('trap'); },
      math_sin: Math.sin,
      math_cos: Math.cos,
      math_atan2: Math.atan2,
      math_pow: Math.pow,
      float_to_str_len: () => 0,
    },
  });
  // Warm up JIT tier-up once before timing
  inst.exports.bench(...args);
  const times = [];
  let answer = 0;
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    answer = inst.exports.bench(...args);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return { ms: times[Math.floor(times.length / 2)], answer };
}

console.log('=== Lumen Optimization Benchmarks (median of 5 warmed runs) ===');
console.log('Benchmark'.padEnd(26) + 'opt=off'.padStart(10) + 'opt=on'.padStart(10) + 'speedup'.padStart(10) + '  IR'.padStart(13) + '  WASM B');
for (const b of BENCHMARKS) {
  const rOff = compile(b.code, { opt: false });
  const rOn = compile(b.code, { opt: true });
  if (!rOff.ok || !rOn.ok) {
    console.error(`Bench ${b.name} failed to compile:`, rOff.formattedDiagnostics || rOn.formattedDiagnostics);
    process.exit(1);
  }
  const mOff = measureMedian(rOff.wasm, b.args);
  const mOn = measureMedian(rOn.wasm, b.args);
  if (mOff.answer !== mOn.answer) {
    console.error(`Bench ${b.name} mismatch: ${mOff.answer} vs ${mOn.answer}`);
    process.exit(1);
  }
  const speedup = mOff.ms / Math.max(0.001, mOn.ms);
  console.log(
    b.name.padEnd(26) +
    `${mOff.ms.toFixed(2)}ms`.padStart(10) +
    `${mOn.ms.toFixed(2)}ms`.padStart(10) +
    `${speedup.toFixed(2)}x`.padStart(10) +
    `  ${rOff.stats.irBefore}->${rOn.stats.irAfter}`.padStart(13) +
    `  ${rOff.wasm.length}->${rOn.wasm.length}` +
    `  (fold:${rOn.stats.opt.constFold} inl:${rOn.stats.opt.inlined} dce:${rOn.stats.opt.dce} licm:${rOn.stats.opt.licm})`,
  );
}
