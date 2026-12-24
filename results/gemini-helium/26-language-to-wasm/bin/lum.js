#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { compile, runWasmSync } = require('../src/compiler');

function usage() {
  console.log(`Lumen compiler CLI (direct to WebAssembly binary)

Usage:
  node bin/lum.js <command> <file.lum> [options]

Commands:
  run <file.lum>       Compile and run in Node WebAssembly
  compile <file.lum>   Compile to a .wasm file (default: <name>.wasm)
  check <file.lum>     Parse & typecheck only
  ast <file.lum>       Print AST
  ir <file.lum>        Print IR
  wat <file.lum>       Print WASM text (WAT)

Options:
  -o <path>            Output path for compile
  --opt                Enable all optimizations (default)
  --no-opt             Disable all optimizations
  --opt-passes=a,b     Enable specific passes: constFold,inline,dce,licm
  --gc-stress          Trigger mark-and-sweep GC on every allocation
  --stats              Print compilation & GC statistics to stderr
  --json               Output diagnostics as JSON
`);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
    usage();
    process.exit(0);
  }
  const cmd = args[0];
  let file = null;
  let outPath = null;
  let opt = true;
  let constFold = true;
  let inline = true;
  let dce = true;
  let licm = true;
  let gcStress = false;
  let stats = false;
  let json = false;

  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (a === '-o' && i + 1 < args.length) {
      outPath = args[++i];
    } else if (a === '--opt') {
      opt = true;
    } else if (a === '--no-opt') {
      opt = false;
    } else if (a.startsWith('--opt-passes=')) {
      const list = new Set(a.slice('--opt-passes='.length).split(',').map((s) => s.trim()).filter(Boolean));
      opt = list.size > 0;
      constFold = list.has('constFold');
      inline = list.has('inline');
      dce = list.has('dce');
      licm = list.has('licm');
    } else if (a === '--gc-stress') {
      gcStress = true;
    } else if (a === '--stats') {
      stats = true;
    } else if (a === '--json') {
      json = true;
    } else if (!a.startsWith('-') && !file) {
      file = a;
    } else {
      console.error(`Unknown option: ${a}`);
      process.exit(1);
    }
  }
  return { cmd, file, outPath, opt, constFold, inline, dce, licm, gcStress, stats, json };
}

function main() {
  const opts = parseArgs(process.argv);
  if (!opts.file) {
    console.error('Missing input .lum file');
    process.exit(1);
  }
  const source = fs.readFileSync(opts.file, 'utf8');
  const res = compile(source, {
    file: opts.file,
    opt: opts.opt,
    constFold: opts.constFold,
    inline: opts.inline,
    dce: opts.dce,
    licm: opts.licm,
    gcStress: opts.gcStress,
  });

  if (opts.cmd === 'check') {
    if (opts.json) {
      console.log(JSON.stringify({ ok: res.ok, diagnostics: res.diagnostics }, null, 2));
    } else if (res.formattedDiagnostics) {
      console.error(res.formattedDiagnostics);
    } else {
      console.log('OK');
    }
    process.exit(res.ok ? 0 : 1);
  }

  if (opts.cmd === 'ast') {
    console.log(res.astLines.map((l) => l.text).join('\n'));
    if (!res.ok) console.error(res.formattedDiagnostics);
    process.exit(res.ok ? 0 : 1);
  }

  if (!res.ok) {
    if (opts.json) console.log(JSON.stringify({ ok: false, diagnostics: res.diagnostics }, null, 2));
    else console.error(res.formattedDiagnostics);
    process.exit(1);
  }

  if (res.warnings.length > 0 && !opts.json) {
    console.error(res.formattedDiagnostics);
  }

  if (opts.cmd === 'ir') {
    console.log(res.irLines.map((l) => l.text).join('\n'));
    return;
  }

  if (opts.cmd === 'wat') {
    console.log(res.watLines.map((l) => l.text).join('\n'));
    return;
  }

  if (opts.cmd === 'compile') {
    const dest = opts.outPath || opts.file.replace(/\.lum$/, '') + '.wasm';
    fs.writeFileSync(dest, res.wasm);
    if (opts.stats) {
      console.error(`Compiled ${dest}: ${res.wasm.length} bytes, IR ${res.stats.irBefore} -> ${res.stats.irAfter}, opt=${JSON.stringify(res.stats.opt)}`);
    }
    return;
  }

  if (opts.cmd === 'run') {
    const run = runWasmSync(res.wasm, { gcStress: opts.gcStress });
    if (run.stdout) console.log(run.stdout);
    if (run.trap) {
      console.error(`Runtime trap: ${run.trap}`);
      process.exit(2);
    }
    if (opts.stats) {
      console.error(
        `WASM: ${res.wasm.length} B | IR: ${res.stats.irBefore} -> ${res.stats.irAfter} | ` +
        `GC: allocs=${run.gc.allocCount}, freed=${run.gc.freeCount}, live=${run.gc.liveObjects}, collections=${run.gc.collections}, heapUsed=${run.gc.heapUsed} B`,
      );
    }
    return;
  }

  console.error(`Unknown command: ${opts.cmd}`);
  usage();
  process.exit(1);
}

main();
