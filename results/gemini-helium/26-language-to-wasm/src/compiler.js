'use strict';

const { parse } = require('./parser');
const { printAst } = require('./ast');
const { checkProgram } = require('./checker');
const { lowerProgram } = require('./lower');
const { optimizeIr } = require('./optimizer');
const { printIr, countIrInstructions } = require('./ir');
const { emitWasm } = require('./codegen');
const { formatAllDiagnostics } = require('./diagnostics');

function compile(source, options = {}) {
  const file = options.file || '<input>';
  const optEnabled = options.opt !== false;
  const optPasses = {
    constFold: optEnabled && (options.constFold !== false),
    inline: optEnabled && (options.inline !== false),
    dce: optEnabled && (options.dce !== false),
    licm: optEnabled && (options.licm !== false),
  };
  const diagnostics = [];

  const { program } = parse(source, file, diagnostics);
  const astLines = options.skipAst ? [] : printAst(program);

  const hasParseErrors = diagnostics.some((d) => d.severity === 'error');
  let checked = null;
  if (!hasParseErrors || options.checkAfterParseError !== false) {
    // Still run type checking after parse errors to surface as many errors as possible!
    checked = checkProgram(program, file, diagnostics);
  }

  const errors = diagnostics.filter((d) => d.severity === 'error');
  const warnings = diagnostics.filter((d) => d.severity === 'warning');

  if (errors.length > 0) {
    return {
      ok: false,
      diagnostics,
      errors,
      warnings,
      formattedDiagnostics: formatAllDiagnostics(diagnostics, source),
      ast: program,
      astLines,
      irLines: [],
      watLines: [],
      wasm: null,
      stats: null,
      lineMap: null,
    };
  }

  const ir = lowerProgram(checked);
  const irBeforeCount = countIrInstructions(ir);
  const irBeforeLines = options.includeBeforeIr ? printIr(ir) : [];

  const optStats = optimizeIr(ir, optPasses);
  const irAfterCount = countIrInstructions(ir);
  const irLines = options.skipIr ? [] : printIr(ir);

  const { wasm, watLines } = emitWasm(ir, {
    gcStress: !!options.gcStress,
    skipWat: !!options.skipWat,
  });

  // Build bidirectional line map (Source line <-> AST / IR / WAT line indices)
  let lineMap = null;
  if (!options.skipLineMap) {
    const astBySource = {};
    astLines.forEach((l, idx) => {
      const s = l.sourceLine || 0;
      if (!astBySource[s]) astBySource[s] = [];
      astBySource[s].push(idx);
    });
    const irBySource = {};
    irLines.forEach((l, idx) => {
      const s = l.sourceLine || 0;
      if (!irBySource[s]) irBySource[s] = [];
      irBySource[s].push(idx);
    });
    const watBySource = {};
    watLines.forEach((l, idx) => {
      const s = l.sourceLine || 0;
      if (!watBySource[s]) watBySource[s] = [];
      watBySource[s].push(idx);
    });
    lineMap = { astBySource, irBySource, watBySource };
  }

  return {
    ok: true,
    diagnostics,
    errors: [],
    warnings,
    formattedDiagnostics: formatAllDiagnostics(diagnostics, source),
    ast: program,
    astLines,
    ir,
    irBeforeLines,
    irLines,
    watLines,
    wasm,
    lineMap,
    stats: {
      wasmBytes: wasm.length,
      irBefore: irBeforeCount,
      irAfter: irAfterCount,
      funcs: ir.funcs.length,
      globals: ir.globals.length,
      opt: optStats,
      optPasses,
    },
  };
}

function createHostImports(getMemory, opts = {}) {
  const onPrint = opts.onPrint || ((s) => {
    if (typeof process !== 'undefined' && process.stdout) process.stdout.write(s + '\n');
  });
  const onTrap = opts.onTrap || null;
  const decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8') : null;
  const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder('utf-8') : null;

  function readStr(ptr, len) {
    const mem = new Uint8Array(getMemory().buffer, ptr, len);
    if (decoder) return decoder.decode(mem);
    let s = '';
    for (let i = 0; i < mem.length; i++) s += String.fromCharCode(mem[i]);
    return s;
  }

  const baseEnv = {
    print_str(ptr, len) {
      onPrint(readStr(ptr, len));
    },
    trap(ptr, len) {
      const msg = readStr(ptr, len);
      if (onTrap) onTrap(msg);
      throw new Error(msg);
    },
    math_sin: Math.sin,
    math_cos: Math.cos,
    math_atan2: Math.atan2,
    math_pow: Math.pow,
    float_to_str_len(val, bufPtr, maxLen) {
      let s;
      if (Object.is(val, -0)) s = '-0';
      else if (Number.isNaN(val)) s = 'NaN';
      else if (!Number.isFinite(val)) s = val > 0 ? 'Infinity' : '-Infinity';
      else s = String(val);
      const bytes = encoder ? encoder.encode(s) : Array.from(s, (c) => c.charCodeAt(0));
      const n = Math.min(bytes.length, maxLen);
      const mem = new Uint8Array(getMemory().buffer, bufPtr, n);
      for (let i = 0; i < n; i++) mem[i] = bytes[i];
      return n;
    },
  };

  function readLumenStr(ptr) {
    if (!ptr) return '';
    const dv = new DataView(getMemory().buffer);
    const len = dv.getUint32(ptr, true);
    return readStr(ptr + 4, len);
  }

  if (opts.extraEnv) {
    const extra = typeof opts.extraEnv === 'function' ? opts.extraEnv(readLumenStr, readStr) : opts.extraEnv;
    Object.assign(baseEnv, extra);
  }

  return { env: baseEnv };
}

function runWasmSync(wasmBytes, opts = {}) {
  const output = [];
  let memory = null;
  const imports = createHostImports(() => memory, {
    onPrint: (s) => output.push(s),
    extraEnv: opts.extraEnv,
  });
  const mod = new WebAssembly.Module(wasmBytes);
  const inst = new WebAssembly.Instance(mod, imports);
  memory = inst.exports.memory;
  if (opts.gcStress && inst.exports.__gc_set_stress) {
    inst.exports.__gc_set_stress(1);
  }
  const fnName = opts.entry || 'main';
  let result = undefined;
  let trap = null;
  if (typeof inst.exports[fnName] === 'function') {
    try {
      result = inst.exports[fnName](...(opts.args || []));
    } catch (e) {
      trap = e.message || String(e);
    }
  } else if (typeof inst.exports.__init === 'function') {
    inst.exports.__init();
  }
  const gc = {
    liveObjects: inst.exports.__gc_live_objects ? inst.exports.__gc_live_objects() : 0,
    allocCount: inst.exports.__gc_alloc_count ? inst.exports.__gc_alloc_count() : 0,
    freeCount: inst.exports.__gc_free_count ? inst.exports.__gc_free_count() : 0,
    collections: inst.exports.__gc_collection_count ? inst.exports.__gc_collection_count() : 0,
    heapUsed: inst.exports.__gc_heap_used ? inst.exports.__gc_heap_used() : 0,
    heapSize: inst.exports.__gc_heap_size ? inst.exports.__gc_heap_size() : 0,
  };
  return { output, stdout: output.join('\n'), result, trap, gc, instance: inst };
}

module.exports = { compile, createHostImports, runWasmSync };
