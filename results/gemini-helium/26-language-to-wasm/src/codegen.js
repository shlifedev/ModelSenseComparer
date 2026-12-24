'use strict';

const { VALTYPE, OP, ModuleBuilder, encodeUtf8 } = require('./wasm-encoder');
const { byteSizeOf, isRefType, wasmTypeOf } = require('./types');
const { DESC } = require('./lower');

const PAGE_SIZE = 65536;
const HDR_SIZE = 16;
const MAGIC_LIVE = 0x4c554d31 | 0; // "LUM1"
const MAGIC_FREE = 0xdeadfeed | 0;
const FLAG_MARK = 1;
const FLAG_FREE = 2;
const FLAG_GRAY = 4;

function align8(n) {
  return (n + 7) & ~7;
}

function writeU32LE(arr, val) {
  arr.push(val & 0xff, (val >>> 8) & 0xff, (val >>> 16) & 0xff, (val >>> 24) & 0xff);
}

function vtOf(name) {
  return name === 'f64' ? VALTYPE.f64 : VALTYPE.i32;
}

function emitWasm(ir, options = {}) {
  const mod = new ModuleBuilder({ skipWat: !!options.skipWat });

  // ---------- 1. Static Data Layout ----------
  let dataCursor = 16; // reserve [0..16) as null guard
  const staticStrings = new Map(); // string -> ptr (pointing to [len:i32][utf8...])

  function addStaticString(str) {
    if (staticStrings.has(str)) return staticStrings.get(str);
    dataCursor = align8(dataCursor);
    const utf8 = encodeUtf8(str);
    const payloadLen = 4 + utf8.length;
    const totalSize = align8(HDR_SIZE + Math.max(8, payloadLen));
    const bytes = [];
    // Fake permanent header so ptr < heapStart and header looks sane if inspected
    writeU32LE(bytes, totalSize);
    writeU32LE(bytes, DESC.SCALAR_LEAF);
    writeU32LE(bytes, FLAG_MARK);
    writeU32LE(bytes, 0x53545230); // "STR0"
    writeU32LE(bytes, utf8.length);
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8[i]);
    while (bytes.length < totalSize) bytes.push(0);
    const ptr = dataCursor + HDR_SIZE;
    mod.addData(dataCursor, bytes);
    staticStrings.set(str, ptr);
    dataCursor += totalSize;
    return ptr;
  }

  for (const s of ir.stringLiterals) {
    addStaticString(s);
  }
  // Pre-scan IR instructions for any string constants created by optimizer passes
  function prescanStrings(list) {
    for (const ins of list) {
      if (!ins) continue;
      for (const k of ['src', 'left', 'right', 'val', 'cond']) {
        if (ins[k] && ins[k].kind === 'str') addStaticString(ins[k].val);
      }
      if (ins.args) for (const a of ins.args) if (a && a.kind === 'str') addStaticString(a.val);
      if (ins.thenBody) prescanStrings(ins.thenBody);
      if (ins.elseBody) prescanStrings(ins.elseBody);
      if (ins.body) prescanStrings(ins.body);
    }
  }
  for (const fn of ir.funcs) prescanStrings(fn.body);
  prescanStrings(ir.initFn.body);

  const trapOobPtr = addStaticString('runtime error: array index out of bounds');
  const trapPopPtr = addStaticString('runtime error: pop() on empty array');
  const trapSlicePtr = addStaticString('runtime error: string slice out of bounds');
  const trapDivZeroPtr = addStaticString('runtime error: division by zero');
  const trapAssertPtr = addStaticString('assertion failed');
  const trueStrPtr = addStaticString('true');
  const falseStrPtr = addStaticString('false');

  // Descriptor records + offset pointer table
  dataCursor = align8(dataCursor);
  const descOffsets = [];
  for (const d of ir.descriptors) {
    dataCursor = align8(dataCursor);
    const off = dataCursor;
    const bytes = [];
    writeU32LE(bytes, d.kind);
    writeU32LE(bytes, d.ptrOffsets.length);
    for (const po of d.ptrOffsets) writeU32LE(bytes, po);
    mod.addData(off, bytes);
    descOffsets.push(off);
    dataCursor += bytes.length;
  }
  dataCursor = align8(dataCursor);
  const descTableBase = dataCursor;
  {
    const bytes = [];
    for (const off of descOffsets) writeU32LE(bytes, off);
    mod.addData(descTableBase, bytes);
    dataCursor += bytes.length;
  }

  // Global roots region (for global ref vars)
  dataCursor = align8(dataCursor);
  const globalRootsBase = dataCursor;
  const globalRefSlots = new Map();
  let numGlobalRefSlots = 0;
  for (const g of ir.globals) {
    if (g.isRef) {
      globalRefSlots.set(g.name, globalRootsBase + numGlobalRefSlots * 4);
      numGlobalRefSlots++;
    }
  }
  dataCursor += Math.max(8, align8(numGlobalRefSlots * 4));

  // Mark worklist stack (64 KiB = 16,384 entries; overflows gracefully to GRAY rescan)
  dataCursor = align8(dataCursor);
  const MARK_STACK_BYTES = 65536;
  const markStackBase = dataCursor;
  const markStackEnd = markStackBase + MARK_STACK_BYTES;
  dataCursor += MARK_STACK_BYTES;

  // Shadow stack (64 KiB = 16,384 simultaneously live rooted refs)
  dataCursor = align8(dataCursor);
  const SHADOW_STACK_BYTES = 65536;
  const shadowBase = dataCursor;
  dataCursor += SHADOW_STACK_BYTES;

  // Heap arena start
  dataCursor = align8(dataCursor);
  const heapStart = dataCursor;

  // Ensure initial memory has at least 256 KiB free heap arena
  const initialPages = Math.max(4, Math.ceil((heapStart + 262144) / PAGE_SIZE));
  mod.initialPages = initialPages;
  const initialLimit = initialPages * PAGE_SIZE;

  // ---------- 2. Imports ----------
  const impPrintStr = mod.addImport('env', 'print_str', [VALTYPE.i32, VALTYPE.i32], []);
  const impTrap = mod.addImport('env', 'trap', [VALTYPE.i32, VALTYPE.i32], []);
  const impSin = mod.addImport('env', 'math_sin', [VALTYPE.f64], [VALTYPE.f64]);
  const impCos = mod.addImport('env', 'math_cos', [VALTYPE.f64], [VALTYPE.f64]);
  const impAtan2 = mod.addImport('env', 'math_atan2', [VALTYPE.f64, VALTYPE.f64], [VALTYPE.f64]);
  const impPow = mod.addImport('env', 'math_pow', [VALTYPE.f64, VALTYPE.f64], [VALTYPE.f64]);
  const impFloatToStr = mod.addImport('env', 'float_to_str_len', [VALTYPE.f64, VALTYPE.i32, VALTYPE.i32], [VALTYPE.i32]);

  const userImportIdxs = new Map();
  for (const im of ir.imports) {
    const ps = im.params.map((p) => vtOf(wasmTypeOf(p.type)));
    const rs = wasmTypeOf(im.ret) ? [vtOf(wasmTypeOf(im.ret))] : [];
    const idx = mod.addImport('env', im.name, ps, rs);
    userImportIdxs.set(im.name, { idx, params: im.params, ret: im.ret });
  }

  // ---------- 3. Globals ----------
  const gShadowSp = mod.addGlobal('sp_shadow', VALTYPE.i32, true, shadowBase);
  const gHeapBump = mod.addGlobal('heap_bump', VALTYPE.i32, true, heapStart);
  const gHeapLimit = mod.addGlobal('heap_limit', VALTYPE.i32, true, initialLimit);
  const gFreeHead = mod.addGlobal('free_head', VALTYPE.i32, true, 0);
  const gFreeTail = mod.addGlobal('free_tail', VALTYPE.i32, true, 0);
  const gGcThreshold = mod.addGlobal('gc_threshold', VALTYPE.i32, true, 262144);
  const gGcStress = mod.addGlobal('gc_stress', VALTYPE.i32, true, options.gcStress ? 1 : 0);
  const gLiveObjects = mod.addGlobal('live_objects', VALTYPE.i32, true, 0);
  const gLiveBytes = mod.addGlobal('live_bytes', VALTYPE.i32, true, 0);
  const gAllocCount = mod.addGlobal('alloc_count', VALTYPE.i32, true, 0);
  const gFreeCount = mod.addGlobal('free_count', VALTYPE.i32, true, 0);
  const gCollectionCount = mod.addGlobal('collection_count', VALTYPE.i32, true, 0);
  const gMarkSp = mod.addGlobal('mark_sp', VALTYPE.i32, true, markStackBase);
  const gMarkOverflow = mod.addGlobal('mark_overflow', VALTYPE.i32, true, 0);
  const gInitialized = mod.addGlobal('initialized', VALTYPE.i32, true, 0);

  // User globals (scalar globals in WASM globals; ref globals in globalRoots memory + mirrored?)
  const userGlobalIdxs = new Map();
  for (const g of ir.globals) {
    if (g.wasmType && !g.isRef) {
      userGlobalIdxs.set(g.name, mod.addGlobal(`ug_${g.name}`, vtOf(g.wasmType), true, 0));
    }
  }

  // Export memory
  mod.addExport('memory', 2, 0);

  // ---------- 4. GC & Runtime Functions ----------
  const rt = {};
  function addRt(name, params, results) {
    const f = mod.addFunc(name, params, results, 0);
    f.builder.isRuntime = true;
    return f;
  }

  // $rt_trap(strPtr)
  rt.trap = addRt('$rt_trap', [VALTYPE.i32], []);
  {
    const fb = rt.trap.builder;
    fb.local_get(0);
    fb.i32_const(4);
    fb.op('i32.add', OP.i32_add);
    fb.local_get(0);
    fb.i32_load(0);
    fb.call(impTrap);
    fb.unreachable();
  }

  // $gc_mark_ptr(ptr)
  rt.markPtr = addRt('$gc_mark_ptr', [VALTYPE.i32], []);
  {
    const fb = rt.markPtr.builder;
    const hdr = fb.addLocal(VALTYPE.i32, 'hdr');
    // if (ptr < heapStart) return;
    fb.local_get(0);
    fb.i32_const(heapStart);
    fb.op('i32.lt_u', OP.i32_lt_u);
    fb.if_();
    fb.return_();
    fb.end();
    // hdr = ptr - 16
    fb.local_get(0);
    fb.i32_const(HDR_SIZE);
    fb.op('i32.sub', OP.i32_sub);
    fb.local_tee(hdr);
    // flags = load(hdr + 8); if (flags & 7) return;
    fb.i32_load(8);
    fb.i32_const(FLAG_MARK | FLAG_FREE | FLAG_GRAY);
    fb.op('i32.and', OP.i32_and);
    fb.if_();
    fb.return_();
    fb.end();
    // store(hdr + 8, FLAG_GRAY)
    fb.local_get(hdr);
    fb.i32_const(FLAG_GRAY);
    fb.i32_store(8);
    // push onto mark stack if room, else mark overflow
    fb.global_get(gMarkSp);
    fb.i32_const(markStackEnd);
    fb.op('i32.lt_u', OP.i32_lt_u);
    fb.if_();
    fb.global_get(gMarkSp);
    fb.local_get(0);
    fb.i32_store(0);
    fb.global_get(gMarkSp);
    fb.i32_const(4);
    fb.op('i32.add', OP.i32_add);
    fb.global_set(gMarkSp);
    fb.else_();
    fb.i32_const(1);
    fb.global_set(gMarkOverflow);
    fb.end();
  }

  // $gc_scan_obj(ptr)
  rt.scanObj = addRt('$gc_scan_obj', [VALTYPE.i32], []);
  {
    const fb = rt.scanObj.builder;
    const hdr = fb.addLocal(VALTYPE.i32, 'hdr');
    const descAddr = fb.addLocal(VALTYPE.i32, 'descAddr');
    const kind = fb.addLocal(VALTYPE.i32, 'kind');
    const count = fb.addLocal(VALTYPE.i32, 'count');
    const i = fb.addLocal(VALTYPE.i32, 'i');
    const off = fb.addLocal(VALTYPE.i32, 'off');

    fb.local_get(0);
    fb.i32_const(HDR_SIZE);
    fb.op('i32.sub', OP.i32_sub);
    fb.local_set(hdr);

    // descAddr = load(descTableBase + descId * 4)
    fb.i32_const(descTableBase);
    fb.local_get(hdr);
    fb.i32_load(4);
    fb.i32_const(2);
    fb.op('i32.shl', OP.i32_shl);
    fb.op('i32.add', OP.i32_add);
    fb.i32_load(0);
    fb.local_tee(descAddr);
    fb.i32_load(0);
    fb.local_tee(kind);

    // kind == 0 -> scalar leaf
    fb.op('i32.eqz', OP.i32_eqz);
    fb.if_();
    fb.return_();
    fb.end();

    // kind == 3 -> ref array buffer: trace all (blockSize - 16) / 4 slots
    fb.local_get(kind);
    fb.i32_const(3);
    fb.op('i32.eq', OP.i32_eq);
    fb.if_();
    fb.local_get(hdr);
    fb.i32_load(0);
    fb.i32_const(HDR_SIZE);
    fb.op('i32.sub', OP.i32_sub);
    fb.i32_const(2);
    fb.op('i32.shr_u', OP.i32_shr_u);
    fb.local_set(count);
    fb.i32_const(0);
    fb.local_set(i);
    fb.block();
    fb.loop();
    fb.local_get(i);
    fb.local_get(count);
    fb.op('i32.ge_u', OP.i32_ge_u);
    fb.br_if(1);
    fb.local_get(0);
    fb.local_get(i);
    fb.i32_const(2);
    fb.op('i32.shl', OP.i32_shl);
    fb.op('i32.add', OP.i32_add);
    fb.i32_load(0);
    fb.call(rt.markPtr.idx);
    fb.local_get(i);
    fb.i32_const(1);
    fb.op('i32.add', OP.i32_add);
    fb.local_set(i);
    fb.br(0);
    fb.end();
    fb.end();
    fb.return_();
    fb.end();

    // kind == 4 -> explicit pointer offsets
    fb.local_get(descAddr);
    fb.i32_load(4);
    fb.local_set(count);
    fb.i32_const(0);
    fb.local_set(i);
    fb.block();
    fb.loop();
    fb.local_get(i);
    fb.local_get(count);
    fb.op('i32.ge_u', OP.i32_ge_u);
    fb.br_if(1);
    fb.local_get(descAddr);
    fb.local_get(i);
    fb.i32_const(2);
    fb.op('i32.shl', OP.i32_shl);
    fb.op('i32.add', OP.i32_add);
    fb.i32_load(8);
    fb.local_set(off);
    fb.local_get(0);
    fb.local_get(off);
    fb.op('i32.add', OP.i32_add);
    fb.i32_load(0);
    fb.call(rt.markPtr.idx);
    fb.local_get(i);
    fb.i32_const(1);
    fb.op('i32.add', OP.i32_add);
    fb.local_set(i);
    fb.br(0);
    fb.end();
    fb.end();
  }

  // $gc_drain_stack()
  rt.drainStack = addRt('$gc_drain_stack', [], []);
  {
    const fb = rt.drainStack.builder;
    const ptr = fb.addLocal(VALTYPE.i32, 'ptr');
    fb.block();
    fb.loop();
    fb.global_get(gMarkSp);
    fb.i32_const(markStackBase);
    fb.op('i32.le_u', OP.i32_le_u);
    fb.br_if(1);
    fb.global_get(gMarkSp);
    fb.i32_const(4);
    fb.op('i32.sub', OP.i32_sub);
    fb.global_set(gMarkSp);
    fb.global_get(gMarkSp);
    fb.i32_load(0);
    fb.local_tee(ptr);
    fb.i32_const(HDR_SIZE);
    fb.op('i32.sub', OP.i32_sub);
    fb.i32_const(FLAG_MARK);
    fb.i32_store(8);
    fb.local_get(ptr);
    fb.call(rt.scanObj.idx);
    fb.br(0);
    fb.end();
    fb.end();
  }

  // $gc_sweep()
  rt.sweep = addRt('$gc_sweep', [], []);
  {
    const fb = rt.sweep.builder;
    const curr = fb.addLocal(VALTYPE.i32, 'curr');
    const sz = fb.addLocal(VALTYPE.i32, 'sz');
    const fl = fb.addLocal(VALTYPE.i32, 'fl');
    const runStart = fb.addLocal(VALTYPE.i32, 'runStart');
    const runSize = fb.addLocal(VALTYPE.i32, 'runSize');

    fb.i32_const(0); fb.global_set(gFreeHead);
    fb.i32_const(0); fb.global_set(gFreeTail);
    fb.i32_const(0); fb.global_set(gLiveObjects);
    fb.i32_const(0); fb.global_set(gLiveBytes);
    fb.i32_const(0); fb.local_set(runStart);
    fb.i32_const(0); fb.local_set(runSize);
    fb.i32_const(heapStart); fb.local_set(curr);

    fb.block();
    fb.loop();
    fb.local_get(curr);
    fb.global_get(gHeapBump);
    fb.op('i32.ge_u', OP.i32_ge_u);
    fb.br_if(1);

    fb.local_get(curr); fb.i32_load(0); fb.local_set(sz);
    fb.local_get(curr); fb.i32_load(8); fb.local_set(fl);

    // live & marked: (fl & FREE) == 0 && (fl & MARK) != 0
    fb.local_get(fl); fb.i32_const(FLAG_FREE); fb.op('i32.and', OP.i32_and); fb.op('i32.eqz', OP.i32_eqz);
    fb.local_get(fl); fb.i32_const(FLAG_MARK); fb.op('i32.and', OP.i32_and);
    fb.op('i32.and', OP.i32_and);
    fb.if_();
      // clear mark bit
      fb.local_get(curr); fb.i32_const(0); fb.i32_store(8);
      fb.global_get(gLiveObjects); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.global_set(gLiveObjects);
      fb.global_get(gLiveBytes); fb.local_get(sz); fb.op('i32.add', OP.i32_add); fb.global_set(gLiveBytes);
      // flush pending free run
      fb.local_get(runSize);
      fb.if_();
        fb.local_get(runStart); fb.local_get(runSize); fb.i32_store(0);
        fb.local_get(runStart); fb.i32_const(0); fb.i32_store(4);
        fb.local_get(runStart); fb.i32_const(FLAG_FREE); fb.i32_store(8);
        fb.local_get(runStart); fb.i32_const(MAGIC_FREE); fb.i32_store(12);
        fb.local_get(runStart); fb.i32_const(0); fb.i32_store(16);
        fb.global_get(gFreeHead);
        fb.op('i32.eqz', OP.i32_eqz);
        fb.if_();
          fb.local_get(runStart); fb.global_set(gFreeHead);
        fb.else_();
          fb.global_get(gFreeTail); fb.local_get(runStart); fb.i32_store(16);
        fb.end();
        fb.local_get(runStart); fb.global_set(gFreeTail);
        fb.i32_const(0); fb.local_set(runSize);
      fb.end();
    fb.else_();
      // dead or already free
      fb.local_get(fl); fb.i32_const(FLAG_FREE); fb.op('i32.and', OP.i32_and); fb.op('i32.eqz', OP.i32_eqz);
      fb.if_();
        fb.global_get(gFreeCount); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.global_set(gFreeCount);
        // Poison dead object payload in stress mode!
        fb.global_get(gGcStress);
        fb.if_();
          fb.local_get(curr); fb.i32_const(HDR_SIZE); fb.op('i32.add', OP.i32_add);
          fb.i32_const(0xdd);
          fb.local_get(sz); fb.i32_const(HDR_SIZE); fb.op('i32.sub', OP.i32_sub);
          fb.memory_fill();
        fb.end();
      fb.end();
      fb.local_get(runSize);
      fb.op('i32.eqz', OP.i32_eqz);
      fb.if_();
        fb.local_get(curr); fb.local_set(runStart);
      fb.end();
      fb.local_get(runSize); fb.local_get(sz); fb.op('i32.add', OP.i32_add); fb.local_set(runSize);
    fb.end();

    fb.local_get(curr); fb.local_get(sz); fb.op('i32.add', OP.i32_add); fb.local_set(curr);
    fb.br(0);
    fb.end();
    fb.end();

    // If free run reaches heap_bump, shrink heap_bump directly!
    fb.local_get(runSize);
    fb.if_();
      fb.local_get(runStart);
      fb.global_set(gHeapBump);
    fb.end();
  }

  // $gc_collect()
  rt.collect = addRt('$gc_collect', [], []);
  {
    const fb = rt.collect.builder;
    const p = fb.addLocal(VALTYPE.i32, 'p');
    const curr = fb.addLocal(VALTYPE.i32, 'curr');
    const sz = fb.addLocal(VALTYPE.i32, 'sz');
    const endGlob = globalRootsBase + numGlobalRefSlots * 4;

    fb.global_get(gCollectionCount); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.global_set(gCollectionCount);
    fb.i32_const(markStackBase); fb.global_set(gMarkSp);
    fb.i32_const(0); fb.global_set(gMarkOverflow);

    // 1. Mark global ref roots
    if (numGlobalRefSlots > 0) {
      fb.i32_const(globalRootsBase); fb.local_set(p);
      fb.block();
      fb.loop();
      fb.local_get(p); fb.i32_const(endGlob); fb.op('i32.ge_u', OP.i32_ge_u); fb.br_if(1);
      fb.local_get(p); fb.i32_load(0); fb.call(rt.markPtr.idx);
      fb.local_get(p); fb.i32_const(4); fb.op('i32.add', OP.i32_add); fb.local_set(p);
      fb.br(0);
      fb.end();
      fb.end();
    }

    // 2. Mark shadow stack roots
    fb.i32_const(shadowBase); fb.local_set(p);
    fb.block();
    fb.loop();
    fb.local_get(p); fb.global_get(gShadowSp); fb.op('i32.ge_u', OP.i32_ge_u); fb.br_if(1);
    fb.local_get(p); fb.i32_load(0); fb.call(rt.markPtr.idx);
    fb.local_get(p); fb.i32_const(4); fb.op('i32.add', OP.i32_add); fb.local_set(p);
    fb.br(0);
    fb.end();
    fb.end();

    // 3. Drain mark stack + handle overflow rescans
    fb.call(rt.drainStack.idx);
    fb.block();
    fb.loop();
    fb.global_get(gMarkOverflow);
    fb.op('i32.eqz', OP.i32_eqz);
    fb.br_if(1);
    fb.i32_const(0); fb.global_set(gMarkOverflow);
    fb.i32_const(heapStart); fb.local_set(curr);
    fb.block();
    fb.loop();
    fb.local_get(curr); fb.global_get(gHeapBump); fb.op('i32.ge_u', OP.i32_ge_u); fb.br_if(1);
    fb.local_get(curr); fb.i32_load(0); fb.local_set(sz);
    fb.local_get(curr); fb.i32_load(8); fb.i32_const(FLAG_GRAY); fb.op('i32.eq', OP.i32_eq);
    fb.if_();
      fb.local_get(curr); fb.i32_const(FLAG_MARK); fb.i32_store(8);
      fb.local_get(curr); fb.i32_const(HDR_SIZE); fb.op('i32.add', OP.i32_add);
      fb.call(rt.scanObj.idx);
      fb.call(rt.drainStack.idx);
    fb.end();
    fb.local_get(curr); fb.local_get(sz); fb.op('i32.add', OP.i32_add); fb.local_set(curr);
    fb.br(0);
    fb.end();
    fb.end();
    fb.br(0);
    fb.end();
    fb.end();

    // 4. Sweep & coalesce
    fb.call(rt.sweep.idx);

    // 5. Adapt threshold
    fb.global_get(gLiveBytes);
    fb.i32_const(1);
    fb.op('i32.shl', OP.i32_shl);
    fb.local_tee(p);
    fb.i32_const(262144);
    fb.op('i32.gt_u', OP.i32_gt_u);
    fb.if_();
      fb.local_get(p); fb.global_set(gGcThreshold);
    fb.else_();
      fb.i32_const(262144); fb.global_set(gGcThreshold);
    fb.end();
  }

  // $gc_find_free(need) -> hdr or 0
  rt.findFree = addRt('$gc_find_free', [VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.findFree.builder;
    const prev = fb.addLocal(VALTYPE.i32, 'prev');
    const curr = fb.addLocal(VALTYPE.i32, 'curr');
    const sz = fb.addLocal(VALTYPE.i32, 'sz');
    const next = fb.addLocal(VALTYPE.i32, 'next');
    const split = fb.addLocal(VALTYPE.i32, 'split');

    fb.i32_const(0); fb.local_set(prev);
    fb.global_get(gFreeHead); fb.local_set(curr);
    fb.block();
    fb.loop();
    fb.local_get(curr); fb.op('i32.eqz', OP.i32_eqz); fb.br_if(1);
    fb.local_get(curr); fb.i32_load(0); fb.local_set(sz);
    fb.local_get(curr); fb.i32_load(16); fb.local_set(next);
    fb.local_get(sz); fb.local_get(0); fb.op('i32.ge_u', OP.i32_ge_u);
    fb.if_();
      // Can split if leftover >= 24 bytes
      fb.local_get(sz); fb.local_get(0); fb.op('i32.sub', OP.i32_sub);
      fb.i32_const(24);
      fb.op('i32.ge_u', OP.i32_ge_u);
      fb.if_();
        fb.local_get(curr); fb.local_get(0); fb.op('i32.add', OP.i32_add); fb.local_set(split);
        fb.local_get(split); fb.local_get(sz); fb.local_get(0); fb.op('i32.sub', OP.i32_sub); fb.i32_store(0);
        fb.local_get(split); fb.i32_const(0); fb.i32_store(4);
        fb.local_get(split); fb.i32_const(FLAG_FREE); fb.i32_store(8);
        fb.local_get(split); fb.i32_const(MAGIC_FREE); fb.i32_store(12);
        fb.local_get(split); fb.local_get(next); fb.i32_store(16);
        fb.local_get(prev); fb.op('i32.eqz', OP.i32_eqz);
        fb.if_();
          fb.local_get(split); fb.global_set(gFreeHead);
        fb.else_();
          fb.local_get(prev); fb.local_get(split); fb.i32_store(16);
        fb.end();
        fb.local_get(curr); fb.global_get(gFreeTail); fb.op('i32.eq', OP.i32_eq);
        fb.if_();
          fb.local_get(split); fb.global_set(gFreeTail);
        fb.end();
        fb.local_get(curr); fb.local_get(0); fb.i32_store(0);
      fb.else_();
        // Whole block unlink
        fb.local_get(prev); fb.op('i32.eqz', OP.i32_eqz);
        fb.if_();
          fb.local_get(next); fb.global_set(gFreeHead);
        fb.else_();
          fb.local_get(prev); fb.local_get(next); fb.i32_store(16);
        fb.end();
        fb.local_get(curr); fb.global_get(gFreeTail); fb.op('i32.eq', OP.i32_eq);
        fb.if_();
          fb.local_get(prev); fb.global_set(gFreeTail);
        fb.end();
      fb.end();
      fb.local_get(curr);
      fb.return_();
    fb.end();
    fb.local_get(curr); fb.local_set(prev);
    fb.local_get(next); fb.local_set(curr);
    fb.br(0);
    fb.end();
    fb.end();
    fb.i32_const(0);
  }

  // $gc_alloc(payloadSize, descId) -> ptr
  rt.alloc = addRt('$gc_alloc', [VALTYPE.i32, VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.alloc.builder;
    const need = fb.addLocal(VALTYPE.i32, 'need');
    const blk = fb.addLocal(VALTYPE.i32, 'blk');
    const didGc = fb.addLocal(VALTYPE.i32, 'didGc');
    const growPages = fb.addLocal(VALTYPE.i32, 'growPages');
    const curPages = fb.addLocal(VALTYPE.i32, 'curPages');

    // payloadSize = max(8, payloadSize)
    fb.local_get(0);
    fb.i32_const(8);
    fb.op('i32.lt_u', OP.i32_lt_u);
    fb.if_();
      fb.i32_const(8); fb.local_set(0);
    fb.end();
    // need = (16 + payloadSize + 7) & ~7
    fb.local_get(0); fb.i32_const(HDR_SIZE + 7); fb.op('i32.add', OP.i32_add);
    fb.i32_const(~7); fb.op('i32.and', OP.i32_and);
    fb.local_set(need);

    fb.i32_const(0); fb.local_set(didGc);

    // Stress mode: collect on EVERY allocation!
    fb.global_get(gGcStress);
    fb.if_();
      fb.call(rt.collect.idx);
      fb.i32_const(1); fb.local_set(didGc);
    fb.else_();
      // Threshold check
      fb.global_get(gHeapBump); fb.i32_const(heapStart); fb.op('i32.sub', OP.i32_sub);
      fb.local_get(need); fb.op('i32.add', OP.i32_add);
      fb.global_get(gGcThreshold);
      fb.op('i32.gt_u', OP.i32_gt_u);
      fb.if_();
        fb.call(rt.collect.idx);
        fb.i32_const(1); fb.local_set(didGc);
      fb.end();
    fb.end();

    // Try free list first
    fb.local_get(need); fb.call(rt.findFree.idx); fb.local_tee(blk);
    fb.op('i32.eqz', OP.i32_eqz);
    fb.if_();
      // Try bump
      fb.global_get(gHeapBump); fb.local_get(need); fb.op('i32.add', OP.i32_add);
      fb.global_get(gHeapLimit);
      fb.op('i32.le_u', OP.i32_le_u);
      fb.if_();
        fb.global_get(gHeapBump); fb.local_tee(blk);
        fb.local_get(need); fb.i32_store(0);
        fb.global_get(gHeapBump); fb.local_get(need); fb.op('i32.add', OP.i32_add); fb.global_set(gHeapBump);
      fb.else_();
        // Collect once if we haven't yet
        fb.local_get(didGc); fb.op('i32.eqz', OP.i32_eqz);
        fb.if_();
          fb.call(rt.collect.idx);
        fb.end();
        fb.local_get(need); fb.call(rt.findFree.idx); fb.local_tee(blk);
        fb.op('i32.eqz', OP.i32_eqz);
        fb.if_();
          fb.global_get(gHeapBump); fb.local_get(need); fb.op('i32.add', OP.i32_add);
          fb.global_get(gHeapLimit);
          fb.op('i32.le_u', OP.i32_le_u);
          fb.if_();
            fb.global_get(gHeapBump); fb.local_tee(blk);
            fb.local_get(need); fb.i32_store(0);
            fb.global_get(gHeapBump); fb.local_get(need); fb.op('i32.add', OP.i32_add); fb.global_set(gHeapBump);
          fb.else_();
            // Grow linear memory
            fb.memory_size(); fb.local_set(curPages);
            fb.global_get(gHeapBump); fb.local_get(need); fb.op('i32.add', OP.i32_add);
            fb.global_get(gHeapLimit); fb.op('i32.sub', OP.i32_sub);
            fb.i32_const(PAGE_SIZE - 1); fb.op('i32.add', OP.i32_add);
            fb.i32_const(PAGE_SIZE); fb.op('i32.div_s', OP.i32_div_s);
            fb.local_set(growPages);
            fb.local_get(growPages); fb.local_get(curPages); fb.op('i32.lt_u', OP.i32_lt_u);
            fb.if_();
              fb.local_get(curPages); fb.local_set(growPages);
            fb.end();
            fb.local_get(growPages); fb.memory_grow();
            fb.i32_const(-1); fb.op('i32.eq', OP.i32_eq);
            fb.if_();
              fb.i32_const(trapOobPtr); fb.call(rt.trap.idx);
            fb.end();
            fb.memory_size(); fb.i32_const(PAGE_SIZE); fb.op('i32.mul', OP.i32_mul); fb.global_set(gHeapLimit);
            fb.global_get(gHeapBump); fb.local_tee(blk);
            fb.local_get(need); fb.i32_store(0);
            fb.global_get(gHeapBump); fb.local_get(need); fb.op('i32.add', OP.i32_add); fb.global_set(gHeapBump);
          fb.end();
        fb.end();
      fb.end();
    fb.end();

    // Write object header (preserve block size set by findFree when taking an unsplit block!)
    fb.local_get(blk); fb.i32_load(0); fb.local_set(curPages); // reuse local for actual block size
    fb.local_get(blk); fb.local_get(1); fb.i32_store(4);
    fb.local_get(blk); fb.i32_const(0); fb.i32_store(8);
    fb.local_get(blk); fb.i32_const(MAGIC_LIVE); fb.i32_store(12);

    // Zero payload for exact GC tracing safety
    fb.local_get(blk); fb.i32_const(HDR_SIZE); fb.op('i32.add', OP.i32_add);
    fb.i32_const(0);
    fb.local_get(curPages); fb.i32_const(HDR_SIZE); fb.op('i32.sub', OP.i32_sub);
    fb.memory_fill();

    // Stats
    fb.global_get(gAllocCount); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.global_set(gAllocCount);
    fb.global_get(gLiveObjects); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.global_set(gLiveObjects);
    fb.global_get(gLiveBytes); fb.local_get(curPages); fb.op('i32.add', OP.i32_add); fb.global_set(gLiveBytes);

    fb.local_get(blk); fb.i32_const(HDR_SIZE); fb.op('i32.add', OP.i32_add);
  }

  // $arr_new(cap, elemSize, isRef) -> arrPtr
  // Roots header on shadow stack across the second gc_alloc!
  rt.arrNew = addRt('$arr_new', [VALTYPE.i32, VALTYPE.i32, VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.arrNew.builder;
    const hdr = fb.addLocal(VALTYPE.i32, 'hdr');
    const buf = fb.addLocal(VALTYPE.i32, 'buf');
    const prevSp = fb.addLocal(VALTYPE.i32, 'prevSp');

    fb.local_get(0); fb.i32_const(4); fb.op('i32.lt_s', OP.i32_lt_s);
    fb.if_(); fb.i32_const(4); fb.local_set(0); fb.end();

    fb.global_get(gShadowSp); fb.local_set(prevSp);
    fb.i32_const(12); fb.i32_const(DESC.ARR_HEADER); fb.call(rt.alloc.idx); fb.local_set(hdr);
    // Root hdr before allocating buf!
    fb.local_get(prevSp); fb.local_get(hdr); fb.i32_store(0);
    fb.local_get(prevSp); fb.i32_const(4); fb.op('i32.add', OP.i32_add); fb.global_set(gShadowSp);

    fb.local_get(0); fb.local_get(1); fb.op('i32.mul', OP.i32_mul);
    fb.local_get(2); fb.if_(VALTYPE.i32); fb.i32_const(DESC.ARR_BUF_REF); fb.else_(); fb.i32_const(DESC.SCALAR_LEAF); fb.end();
    fb.call(rt.alloc.idx); fb.local_set(buf);

    // Pop shadow root
    fb.local_get(prevSp); fb.global_set(gShadowSp);

    fb.local_get(hdr); fb.i32_const(0); fb.i32_store(0);
    fb.local_get(hdr); fb.local_get(0); fb.i32_store(4);
    fb.local_get(hdr); fb.local_get(buf); fb.i32_store(8);
    fb.local_get(hdr);
  }

  // $arr_grow(arr, minCap, elemSize, isRef)
  rt.arrGrow = addRt('$arr_grow', [VALTYPE.i32, VALTYPE.i32, VALTYPE.i32, VALTYPE.i32], []);
  {
    const fb = rt.arrGrow.builder;
    const oldCap = fb.addLocal(VALTYPE.i32, 'oldCap');
    const newCap = fb.addLocal(VALTYPE.i32, 'newCap');
    const oldBuf = fb.addLocal(VALTYPE.i32, 'oldBuf');
    const newBuf = fb.addLocal(VALTYPE.i32, 'newBuf');
    const len = fb.addLocal(VALTYPE.i32, 'len');

    fb.local_get(0); fb.i32_load(4); fb.local_set(oldCap);
    fb.local_get(1); fb.local_get(oldCap); fb.op('i32.le_s', OP.i32_le_s);
    fb.if_(); fb.return_(); fb.end();

    fb.local_get(oldCap); fb.i32_const(1); fb.op('i32.shl', OP.i32_shl); fb.local_set(newCap);
    fb.local_get(newCap); fb.local_get(1); fb.op('i32.lt_s', OP.i32_lt_s);
    fb.if_(); fb.local_get(1); fb.local_set(newCap); fb.end();

    fb.local_get(newCap); fb.local_get(2); fb.op('i32.mul', OP.i32_mul);
    fb.local_get(3); fb.if_(VALTYPE.i32); fb.i32_const(DESC.ARR_BUF_REF); fb.else_(); fb.i32_const(DESC.SCALAR_LEAF); fb.end();
    fb.call(rt.alloc.idx); fb.local_set(newBuf);

    // Re-load oldBuf & len after possible GC (arr is rooted in caller)
    fb.local_get(0); fb.i32_load(0); fb.local_set(len);
    fb.local_get(0); fb.i32_load(8); fb.local_set(oldBuf);

    fb.local_get(len);
    fb.if_();
      fb.local_get(newBuf);
      fb.local_get(oldBuf);
      fb.local_get(len); fb.local_get(2); fb.op('i32.mul', OP.i32_mul);
      fb.memory_copy();
    fb.end();

    fb.local_get(0); fb.local_get(newCap); fb.i32_store(4);
    fb.local_get(0); fb.local_get(newBuf); fb.i32_store(8);
  }

  // $str_concat(a, b) -> strPtr
  rt.strConcat = addRt('$str_concat', [VALTYPE.i32, VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.strConcat.builder;
    const la = fb.addLocal(VALTYPE.i32, 'la');
    const lb = fb.addLocal(VALTYPE.i32, 'lb');
    const res = fb.addLocal(VALTYPE.i32, 'res');

    fb.local_get(0); fb.i32_load(0); fb.local_set(la);
    fb.local_get(1); fb.i32_load(0); fb.local_set(lb);
    fb.i32_const(4); fb.local_get(la); fb.op('i32.add', OP.i32_add); fb.local_get(lb); fb.op('i32.add', OP.i32_add);
    fb.i32_const(DESC.SCALAR_LEAF);
    fb.call(rt.alloc.idx); fb.local_set(res);

    fb.local_get(res); fb.local_get(la); fb.local_get(lb); fb.op('i32.add', OP.i32_add); fb.i32_store(0);
    fb.local_get(la);
    fb.if_();
      fb.local_get(res); fb.i32_const(4); fb.op('i32.add', OP.i32_add);
      fb.local_get(0); fb.i32_const(4); fb.op('i32.add', OP.i32_add);
      fb.local_get(la);
      fb.memory_copy();
    fb.end();
    fb.local_get(lb);
    fb.if_();
      fb.local_get(res); fb.i32_const(4); fb.op('i32.add', OP.i32_add); fb.local_get(la); fb.op('i32.add', OP.i32_add);
      fb.local_get(1); fb.i32_const(4); fb.op('i32.add', OP.i32_add);
      fb.local_get(lb);
      fb.memory_copy();
    fb.end();
    fb.local_get(res);
  }

  // $str_eq(a, b) -> i32
  rt.strEq = addRt('$str_eq', [VALTYPE.i32, VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.strEq.builder;
    const la = fb.addLocal(VALTYPE.i32, 'la');
    const i = fb.addLocal(VALTYPE.i32, 'i');
    fb.local_get(0); fb.local_get(1); fb.op('i32.eq', OP.i32_eq);
    fb.if_(); fb.i32_const(1); fb.return_(); fb.end();
    fb.local_get(0); fb.i32_load(0); fb.local_tee(la);
    fb.local_get(1); fb.i32_load(0); fb.op('i32.ne', OP.i32_ne);
    fb.if_(); fb.i32_const(0); fb.return_(); fb.end();
    fb.i32_const(0); fb.local_set(i);
    fb.block();
    fb.loop();
    fb.local_get(i); fb.local_get(la); fb.op('i32.ge_u', OP.i32_ge_u); fb.br_if(1);
    fb.local_get(0); fb.local_get(i); fb.op('i32.add', OP.i32_add); fb.i32_load8_u(4);
    fb.local_get(1); fb.local_get(i); fb.op('i32.add', OP.i32_add); fb.i32_load8_u(4);
    fb.op('i32.ne', OP.i32_ne);
    fb.if_(); fb.i32_const(0); fb.return_(); fb.end();
    fb.local_get(i); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.local_set(i);
    fb.br(0);
    fb.end();
    fb.end();
    fb.i32_const(1);
  }

  // $str_cmp(a, b) -> -1 | 0 | 1
  rt.strCmp = addRt('$str_cmp', [VALTYPE.i32, VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.strCmp.builder;
    const la = fb.addLocal(VALTYPE.i32, 'la');
    const lb = fb.addLocal(VALTYPE.i32, 'lb');
    const minL = fb.addLocal(VALTYPE.i32, 'minL');
    const i = fb.addLocal(VALTYPE.i32, 'i');
    const ba = fb.addLocal(VALTYPE.i32, 'ba');
    const bb = fb.addLocal(VALTYPE.i32, 'bb');

    fb.local_get(0); fb.i32_load(0); fb.local_set(la);
    fb.local_get(1); fb.i32_load(0); fb.local_set(lb);
    fb.local_get(la); fb.local_get(lb); fb.op('i32.lt_u', OP.i32_lt_u);
    fb.if_(VALTYPE.i32); fb.local_get(la); fb.else_(); fb.local_get(lb); fb.end();
    fb.local_set(minL);
    fb.i32_const(0); fb.local_set(i);
    fb.block();
    fb.loop();
    fb.local_get(i); fb.local_get(minL); fb.op('i32.ge_u', OP.i32_ge_u); fb.br_if(1);
    fb.local_get(0); fb.local_get(i); fb.op('i32.add', OP.i32_add); fb.i32_load8_u(4); fb.local_set(ba);
    fb.local_get(1); fb.local_get(i); fb.op('i32.add', OP.i32_add); fb.i32_load8_u(4); fb.local_set(bb);
    fb.local_get(ba); fb.local_get(bb); fb.op('i32.lt_u', OP.i32_lt_u);
    fb.if_(); fb.i32_const(-1); fb.return_(); fb.end();
    fb.local_get(ba); fb.local_get(bb); fb.op('i32.gt_u', OP.i32_gt_u);
    fb.if_(); fb.i32_const(1); fb.return_(); fb.end();
    fb.local_get(i); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.local_set(i);
    fb.br(0);
    fb.end();
    fb.end();
    fb.local_get(la); fb.local_get(lb); fb.op('i32.lt_u', OP.i32_lt_u);
    fb.if_(); fb.i32_const(-1); fb.return_(); fb.end();
    fb.local_get(la); fb.local_get(lb); fb.op('i32.gt_u', OP.i32_gt_u);
    fb.if_(); fb.i32_const(1); fb.return_(); fb.end();
    fb.i32_const(0);
  }

  // $str_slice(s, start, end) -> strPtr
  rt.strSlice = addRt('$str_slice', [VALTYPE.i32, VALTYPE.i32, VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.strSlice.builder;
    const len = fb.addLocal(VALTYPE.i32, 'len');
    const subLen = fb.addLocal(VALTYPE.i32, 'subLen');
    const res = fb.addLocal(VALTYPE.i32, 'res');

    fb.local_get(0); fb.i32_load(0); fb.local_set(len);
    fb.local_get(1); fb.i32_const(0); fb.op('i32.lt_s', OP.i32_lt_s);
    fb.local_get(2); fb.local_get(len); fb.op('i32.gt_s', OP.i32_gt_s);
    fb.op('i32.or', OP.i32_or);
    fb.local_get(1); fb.local_get(2); fb.op('i32.gt_s', OP.i32_gt_s);
    fb.op('i32.or', OP.i32_or);
    fb.if_(); fb.i32_const(trapSlicePtr); fb.call(rt.trap.idx); fb.end();

    fb.local_get(2); fb.local_get(1); fb.op('i32.sub', OP.i32_sub); fb.local_set(subLen);
    fb.local_get(subLen); fb.i32_const(4); fb.op('i32.add', OP.i32_add);
    fb.i32_const(DESC.SCALAR_LEAF);
    fb.call(rt.alloc.idx); fb.local_set(res);
    fb.local_get(res); fb.local_get(subLen); fb.i32_store(0);
    fb.local_get(subLen);
    fb.if_();
      fb.local_get(res); fb.i32_const(4); fb.op('i32.add', OP.i32_add);
      fb.local_get(0); fb.i32_const(4); fb.op('i32.add', OP.i32_add); fb.local_get(1); fb.op('i32.add', OP.i32_add);
      fb.local_get(subLen);
      fb.memory_copy();
    fb.end();
    fb.local_get(res);
  }

  // $str_starts_with(s, prefix) -> i32
  rt.strStartsWith = addRt('$str_starts_with', [VALTYPE.i32, VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.strStartsWith.builder;
    const lp = fb.addLocal(VALTYPE.i32, 'lp');
    const i = fb.addLocal(VALTYPE.i32, 'i');
    fb.local_get(1); fb.i32_load(0); fb.local_tee(lp);
    fb.local_get(0); fb.i32_load(0); fb.op('i32.gt_u', OP.i32_gt_u);
    fb.if_(); fb.i32_const(0); fb.return_(); fb.end();
    fb.i32_const(0); fb.local_set(i);
    fb.block();
    fb.loop();
    fb.local_get(i); fb.local_get(lp); fb.op('i32.ge_u', OP.i32_ge_u); fb.br_if(1);
    fb.local_get(0); fb.local_get(i); fb.op('i32.add', OP.i32_add); fb.i32_load8_u(4);
    fb.local_get(1); fb.local_get(i); fb.op('i32.add', OP.i32_add); fb.i32_load8_u(4);
    fb.op('i32.ne', OP.i32_ne);
    fb.if_(); fb.i32_const(0); fb.return_(); fb.end();
    fb.local_get(i); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.local_set(i);
    fb.br(0);
    fb.end();
    fb.end();
    fb.i32_const(1);
  }

  // $str_contains(s, sub) -> i32
  rt.strContains = addRt('$str_contains', [VALTYPE.i32, VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.strContains.builder;
    const ls = fb.addLocal(VALTYPE.i32, 'ls');
    const lp = fb.addLocal(VALTYPE.i32, 'lp');
    const limit = fb.addLocal(VALTYPE.i32, 'limit');
    const i = fb.addLocal(VALTYPE.i32, 'i');
    const j = fb.addLocal(VALTYPE.i32, 'j');
    const ok = fb.addLocal(VALTYPE.i32, 'ok');

    fb.local_get(0); fb.i32_load(0); fb.local_set(ls);
    fb.local_get(1); fb.i32_load(0); fb.local_tee(lp);
    fb.op('i32.eqz', OP.i32_eqz);
    fb.if_(); fb.i32_const(1); fb.return_(); fb.end();
    fb.local_get(lp); fb.local_get(ls); fb.op('i32.gt_u', OP.i32_gt_u);
    fb.if_(); fb.i32_const(0); fb.return_(); fb.end();
    fb.local_get(ls); fb.local_get(lp); fb.op('i32.sub', OP.i32_sub); fb.local_set(limit);
    fb.i32_const(0); fb.local_set(i);
    fb.block();
    fb.loop();
    fb.local_get(i); fb.local_get(limit); fb.op('i32.gt_u', OP.i32_gt_u); fb.br_if(1);
    fb.i32_const(1); fb.local_set(ok);
    fb.i32_const(0); fb.local_set(j);
    fb.block();
    fb.loop();
    fb.local_get(j); fb.local_get(lp); fb.op('i32.ge_u', OP.i32_ge_u); fb.br_if(1);
    fb.local_get(0); fb.local_get(i); fb.op('i32.add', OP.i32_add); fb.local_get(j); fb.op('i32.add', OP.i32_add); fb.i32_load8_u(4);
    fb.local_get(1); fb.local_get(j); fb.op('i32.add', OP.i32_add); fb.i32_load8_u(4);
    fb.op('i32.ne', OP.i32_ne);
    fb.if_(); fb.i32_const(0); fb.local_set(ok); fb.br(2); fb.end();
    fb.local_get(j); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.local_set(j);
    fb.br(0);
    fb.end();
    fb.end();
    fb.local_get(ok);
    fb.if_(); fb.i32_const(1); fb.return_(); fb.end();
    fb.local_get(i); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.local_set(i);
    fb.br(0);
    fb.end();
    fb.end();
    fb.i32_const(0);
  }

  // $str_from_byte(code) -> strPtr
  rt.strFromByte = addRt('$str_from_byte', [VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.strFromByte.builder;
    const res = fb.addLocal(VALTYPE.i32, 'res');
    fb.i32_const(5); fb.i32_const(DESC.SCALAR_LEAF); fb.call(rt.alloc.idx); fb.local_set(res);
    fb.local_get(res); fb.i32_const(1); fb.i32_store(0);
    fb.local_get(res); fb.local_get(0); fb.i32_store8(4);
    fb.local_get(res);
  }

  // $int_to_str(n) -> strPtr (handles INT_MIN -2147483648 cleanly via unsigned math!)
  rt.intToStr = addRt('$int_to_str', [VALTYPE.i32], [VALTYPE.i32]);
  {
    const fb = rt.intToStr.builder;
    const neg = fb.addLocal(VALTYPE.i32, 'neg');
    const u = fb.addLocal(VALTYPE.i32, 'u');
    const len = fb.addLocal(VALTYPE.i32, 'len');
    const tmp = fb.addLocal(VALTYPE.i32, 'tmp');
    const res = fb.addLocal(VALTYPE.i32, 'res');
    const pos = fb.addLocal(VALTYPE.i32, 'pos');

    fb.local_get(0); fb.i32_const(0); fb.op('i32.lt_s', OP.i32_lt_s); fb.local_set(neg);
    fb.local_get(neg);
    fb.if_(VALTYPE.i32);
      fb.i32_const(0); fb.local_get(0); fb.op('i32.sub', OP.i32_sub);
    fb.else_();
      fb.local_get(0);
    fb.end();
    fb.local_tee(u);
    fb.local_set(tmp);

    // count digits
    fb.local_get(neg); fb.local_set(len);
    fb.local_get(u); fb.op('i32.eqz', OP.i32_eqz);
    fb.if_();
      fb.i32_const(1); fb.local_set(len);
    fb.else_();
      fb.block();
      fb.loop();
      fb.local_get(tmp); fb.op('i32.eqz', OP.i32_eqz); fb.br_if(1);
      fb.local_get(len); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.local_set(len);
      fb.local_get(tmp); fb.i32_const(10); fb.op('i32.div_u', 0x6e); fb.local_set(tmp);
      fb.br(0);
      fb.end();
      fb.end();
    fb.end();

    fb.i32_const(4); fb.local_get(len); fb.op('i32.add', OP.i32_add);
    fb.i32_const(DESC.SCALAR_LEAF);
    fb.call(rt.alloc.idx); fb.local_set(res);
    fb.local_get(res); fb.local_get(len); fb.i32_store(0);

    fb.local_get(u); fb.op('i32.eqz', OP.i32_eqz);
    fb.if_();
      fb.local_get(res); fb.i32_const(48); fb.i32_store8(4); // '0'
      fb.local_get(res); fb.return_();
    fb.end();

    fb.local_get(len); fb.i32_const(1); fb.op('i32.sub', OP.i32_sub); fb.local_set(pos);
    fb.block();
    fb.loop();
    fb.local_get(u); fb.op('i32.eqz', OP.i32_eqz); fb.br_if(1);
    fb.local_get(res); fb.local_get(pos); fb.op('i32.add', OP.i32_add);
    fb.local_get(u); fb.i32_const(10); fb.op('i32.rem_u', 0x70);
    fb.i32_const(48); fb.op('i32.add', OP.i32_add);
    fb.i32_store8(4);
    fb.local_get(u); fb.i32_const(10); fb.op('i32.div_u', 0x6e); fb.local_set(u);
    fb.local_get(pos); fb.i32_const(1); fb.op('i32.sub', OP.i32_sub); fb.local_set(pos);
    fb.br(0);
    fb.end();
    fb.end();
    fb.local_get(neg);
    fb.if_();
      fb.local_get(res); fb.i32_const(45); fb.i32_store8(4); // '-'
    fb.end();
    fb.local_get(res);
  }

  // $float_to_str(x) -> strPtr (formats cleanly via host import into newly allocated str buffer)
  rt.floatToStr = addRt('$float_to_str', [VALTYPE.f64], [VALTYPE.i32]);
  {
    const fb = rt.floatToStr.builder;
    const res = fb.addLocal(VALTYPE.i32, 'res');
    const len = fb.addLocal(VALTYPE.i32, 'len');
    // Allocate max 48 bytes
    fb.i32_const(52); fb.i32_const(DESC.SCALAR_LEAF); fb.call(rt.alloc.idx); fb.local_set(res);
    fb.local_get(0);
    fb.local_get(res); fb.i32_const(4); fb.op('i32.add', OP.i32_add);
    fb.i32_const(48);
    fb.call(impFloatToStr);
    fb.local_set(len);
    fb.local_get(res); fb.local_get(len); fb.i32_store(0);
    fb.local_get(res);
  }

  // $print_str(s)
  rt.printStr = addRt('$print_str', [VALTYPE.i32], []);
  {
    const fb = rt.printStr.builder;
    fb.local_get(0); fb.i32_const(4); fb.op('i32.add', OP.i32_add);
    fb.local_get(0); fb.i32_load(0);
    fb.call(impPrintStr);
  }

  // Pre-allocated static "true" and "false" strings were added above heapStart.

  // ---------- 5. Pre-register all user & closure functions ----------
  const funcIdxs = new Map();
  const tableSlots = new Map();
  const allIrFuncs = [...ir.funcs, ir.initFn];

  for (const fn of allIrFuncs) {
    const ps = fn.params.map((p) => vtOf(wasmTypeOf(p.type)));
    const rs = wasmTypeOf(fn.ret) ? [vtOf(wasmTypeOf(fn.ret))] : [];
    const added = mod.addFunc(fn.name, ps, rs, fn.line);
    funcIdxs.set(fn.name, added);
    if (fn.inTable) {
      tableSlots.set(fn.name, mod.addTableFunc(added.idx));
    }
    if (fn.exported) {
      mod.addExport(fn.name, 0, added.idx);
    }
  }

  // Export GC telemetry & control helpers
  mod.addExport('__gc_collect', 0, rt.collect.idx);
  const expLive = addRt('$__gc_live_objects', [], [VALTYPE.i32]);
  expLive.builder.global_get(gLiveObjects);
  mod.addExport('__gc_live_objects', 0, expLive.idx);

  const expAlloc = addRt('$__gc_alloc_count', [], [VALTYPE.i32]);
  expAlloc.builder.global_get(gAllocCount);
  mod.addExport('__gc_alloc_count', 0, expAlloc.idx);

  const expFree = addRt('$__gc_free_count', [], [VALTYPE.i32]);
  expFree.builder.global_get(gFreeCount);
  mod.addExport('__gc_free_count', 0, expFree.idx);

  const expCols = addRt('$__gc_collection_count', [], [VALTYPE.i32]);
  expCols.builder.global_get(gCollectionCount);
  mod.addExport('__gc_collection_count', 0, expCols.idx);

  const expUsed = addRt('$__gc_heap_used', [], [VALTYPE.i32]);
  expUsed.builder.global_get(gLiveBytes);
  mod.addExport('__gc_heap_used', 0, expUsed.idx);

  const expSize = addRt('$__gc_heap_size', [], [VALTYPE.i32]);
  expSize.builder.global_get(gHeapLimit);
  expSize.builder.i32_const(heapStart);
  expSize.builder.op('i32.sub', OP.i32_sub);
  mod.addExport('__gc_heap_size', 0, expSize.idx);

  const expSetStress = addRt('$__gc_set_stress', [VALTYPE.i32], []);
  expSetStress.builder.local_get(0);
  expSetStress.builder.global_set(gGcStress);
  mod.addExport('__gc_set_stress', 0, expSetStress.idx);

  // ---------- 6. Emit User & Init Functions ----------
  const irLineMap = new Map(); // fnName -> array of { irLine, sourceLine } (optional metadata)

  function emitFunc(fn) {
    const { builder: fb } = funcIdxs.get(fn.name);
    fb.setLoc(fn.line, -1);

    // Map locals: params first, then non-param locals
    const localSlot = new Map(); // name -> wasm local idx
    const refOffset = new Map(); // name -> shadow stack byte offset from prevSp

    for (let i = 0; i < fn.params.length; i++) {
      localSlot.set(fn.params[i].name, i);
    }

    let numRefLocals = 0;
    for (const loc of fn.locals) {
      if (loc.isRef) {
        refOffset.set(loc.name, numRefLocals * 4);
        numRefLocals++;
      }
      if (!localSlot.has(loc.name)) {
        localSlot.set(loc.name, fb.addLocal(vtOf(loc.wasmType), loc.name.replace(/^\$/, '')));
      }
    }

    // Also add scratch locals for array / struct ops (scrStore dedicated to emitStoreLocal!)
    const scrI1 = fb.addLocal(VALTYPE.i32, '_s1');
    const scrI2 = fb.addLocal(VALTYPE.i32, '_s2');
    const scrI3 = fb.addLocal(VALTYPE.i32, '_s3');
    const scrStore = fb.addLocal(VALTYPE.i32, '_sst');
    const scrF1 = fb.addLocal(VALTYPE.f64, '_sf1');
    const hasRefs = numRefLocals > 0;
    const prevSpLoc = hasRefs ? fb.addLocal(VALTYPE.i32, '_prevSp') : -1;

    // Auto-run __init on entry to any exported user function (guarded by $initialized)
    if (fn.exported && fn.name !== '__init') {
      fb.global_get(gInitialized);
      fb.op('i32.eqz', OP.i32_eqz);
      fb.if_();
      fb.i32_const(1);
      fb.global_set(gInitialized);
      fb.call(funcIdxs.get('__init').idx);
      fb.end();
    }
    if (fn.name === '__init') {
      fb.i32_const(1);
      fb.global_set(gInitialized);
    }

    // Shadow stack prologue
    if (hasRefs) {
      fb.global_get(gShadowSp);
      fb.local_tee(prevSpLoc);
      // Zero-initialize all ref slots in this frame!
      fb.i32_const(0);
      fb.i32_const(numRefLocals * 4);
      fb.memory_fill();
      fb.local_get(prevSpLoc);
      fb.i32_const(numRefLocals * 4);
      fb.op('i32.add', OP.i32_add);
      fb.global_set(gShadowSp);
      // Mirror ref params into shadow stack immediately!
      for (const p of fn.params) {
        if (refOffset.has(p.name)) {
          fb.local_get(prevSpLoc);
          fb.local_get(localSlot.get(p.name));
          fb.i32_store(refOffset.get(p.name));
        }
      }
    }

    function emitShadowEpilogue() {
      if (hasRefs) {
        fb.local_get(prevSpLoc);
        fb.global_set(gShadowSp);
      }
    }

    function emitLoadVal(v) {
      if (!v || v.kind === 'unit') {
        return;
      }
      if (v.kind === 'int') {
        fb.i32_const(v.val | 0);
        return;
      }
      if (v.kind === 'bool') {
        fb.i32_const(v.val ? 1 : 0);
        return;
      }
      if (v.kind === 'float') {
        fb.f64_const(v.val);
        return;
      }
      if (v.kind === 'str') {
        const ptr = addStaticString(v.val);
        fb.i32_const(ptr);
        return;
      }
      if (v.kind === 'var') {
        if (refOffset.has(v.name)) {
          fb.local_get(prevSpLoc);
          fb.i32_load(refOffset.get(v.name));
        } else {
          fb.local_get(localSlot.get(v.name));
        }
      }
    }

    function emitStoreLocal(name) {
      // Assumes value is on top of WASM operand stack; uses dedicated scrStore so scrI1..3 stay intact!
      if (refOffset.has(name)) {
        fb.local_tee(localSlot.get(name));
        fb.local_set(scrStore);
        fb.local_get(prevSpLoc);
        fb.local_get(scrStore);
        fb.i32_store(refOffset.get(name));
      } else {
        fb.local_set(localSlot.get(name));
      }
    }

    // Control-flow label stack for `br_block`
    const labelStack = []; // innermost at end

    function labelDepth(target) {
      for (let i = labelStack.length - 1; i >= 0; i--) {
        if (labelStack[i] === target) return labelStack.length - 1 - i;
      }
      return 0;
    }

    const globalMap = new Map(ir.globals.map((g) => [g.name, g]));

    let irLineCursor = 0;
    function emitList(list) {
      for (const ins of list) {
        if (!ins || ins.op === 'nop') continue;
        const myIrLine = irLineCursor++;
        fb.setLoc(ins.line || fn.line, myIrLine);

        switch (ins.op) {
          case 'assign':
            if (ins.dst && ins.src && ins.src.kind !== 'unit') {
              emitLoadVal(ins.src);
              emitStoreLocal(ins.dst);
            }
            break;

          case 'global_get': {
            const g = globalMap.get(ins.name);
            if (!g || !ins.dst) break;
            if (g.isRef) {
              fb.i32_const(globalRefSlots.get(g.name));
              fb.i32_load(0);
            } else {
              fb.global_get(userGlobalIdxs.get(g.name));
            }
            emitStoreLocal(ins.dst);
            break;
          }

          case 'global_set': {
            const g = globalMap.get(ins.name);
            if (!g || !ins.src || ins.src.kind === 'unit') break;
            if (g.isRef) {
              fb.i32_const(globalRefSlots.get(g.name));
              emitLoadVal(ins.src);
              fb.i32_store(0);
            } else {
              emitLoadVal(ins.src);
              fb.global_set(userGlobalIdxs.get(g.name));
            }
            break;
          }

          case 'unop':
            if (!ins.dst) break;
            emitLoadVal(ins.src);
            if (ins.unop === '!') fb.op('i32.eqz', OP.i32_eqz);
            else if (ins.unop === 'float_neg') fb.op('f64.neg', OP.f64_neg);
            emitStoreLocal(ins.dst);
            break;

          case 'binop': {
            if (!ins.dst) break;
            // Guard integer div/rem by zero with friendly message
            if (ins.binop === 'int_div' || ins.binop === 'int_rem') {
              emitLoadVal(ins.right);
              fb.local_tee(scrI1);
              fb.op('i32.eqz', OP.i32_eqz);
              fb.if_();
              fb.i32_const(trapDivZeroPtr);
              fb.call(rt.trap.idx);
              fb.end();
              emitLoadVal(ins.left);
              fb.local_get(scrI1);
              fb.op(ins.binop === 'int_div' ? 'i32.div_s' : 'i32.rem_s', ins.binop === 'int_div' ? OP.i32_div_s : OP.i32_rem_s);
              emitStoreLocal(ins.dst);
              break;
            }
            emitLoadVal(ins.left);
            emitLoadVal(ins.right);
            const opMap = {
              int_add: ['i32.add', OP.i32_add],
              int_sub: ['i32.sub', OP.i32_sub],
              int_mul: ['i32.mul', OP.i32_mul],
              int_and: ['i32.and', OP.i32_and],
              int_or: ['i32.or', OP.i32_or],
              int_xor: ['i32.xor', OP.i32_xor],
              int_shl: ['i32.shl', OP.i32_shl],
              int_shr: ['i32.shr_s', OP.i32_shr_s],
              int_eq: ['i32.eq', OP.i32_eq],
              int_ne: ['i32.ne', OP.i32_ne],
              int_lt: ['i32.lt_s', OP.i32_lt_s],
              int_le: ['i32.le_s', OP.i32_le_s],
              int_gt: ['i32.gt_s', OP.i32_gt_s],
              int_ge: ['i32.ge_s', OP.i32_ge_s],
              float_add: ['f64.add', OP.f64_add],
              float_sub: ['f64.sub', OP.f64_sub],
              float_mul: ['f64.mul', OP.f64_mul],
              float_div: ['f64.div', OP.f64_div],
              float_eq: ['f64.eq', OP.f64_eq],
              float_ne: ['f64.ne', OP.f64_ne],
              float_lt: ['f64.lt', OP.f64_lt],
              float_le: ['f64.le', OP.f64_le],
              float_gt: ['f64.gt', OP.f64_gt],
              float_ge: ['f64.ge', OP.f64_ge],
            };
            const pair = opMap[ins.binop];
            if (pair) fb.op(pair[0], pair[1]);
            emitStoreLocal(ins.dst);
            break;
          }

          case 'cast':
            if (!ins.dst) break;
            emitLoadVal(ins.src);
            if (ins.from === 'int' && ins.to === 'float') fb.op('f64.convert_i32_s', OP.f64_convert_i32_s);
            else if (ins.from === 'float' && ins.to === 'int') fb.i32_trunc_sat_f64_s();
            emitStoreLocal(ins.dst);
            break;

          case 'call': {
            for (const a of ins.args) emitLoadVal(a);
            fb.call(funcIdxs.get(ins.callee).idx);
            if (ins.dst) emitStoreLocal(ins.dst);
            break;
          }

          case 'call_indirect': {
            // Load env_ptr as arg 0, then user args, then table_idx
            emitLoadVal(ins.callee);
            fb.local_tee(scrI1);
            fb.i32_load(4); // env_ptr
            for (const a of ins.args) emitLoadVal(a);
            fb.local_get(scrI1);
            fb.i32_load(0); // table_idx
            const pTypes = [VALTYPE.i32, ...ins.paramTypes.map((t) => vtOf(wasmTypeOf(t)))];
            const rTypes = wasmTypeOf(ins.retType) ? [vtOf(wasmTypeOf(ins.retType))] : [];
            const typeIdx = mod.internType(pTypes, rTypes);
            fb.call_indirect(typeIdx);
            if (ins.dst) emitStoreLocal(ins.dst);
            break;
          }

          case 'call_import': {
            const im = userImportIdxs.get(ins.callee);
            for (const a of ins.args) emitLoadVal(a);
            fb.call(im.idx);
            if (ins.dst) emitStoreLocal(ins.dst);
            break;
          }

          case 'builtin':
            emitBuiltin(fb, ins, emitLoadVal, emitStoreLocal);
            break;

          case 'struct_new':
            fb.i32_const(ins.size);
            fb.i32_const(ins.descId);
            fb.call(rt.alloc.idx);
            emitStoreLocal(ins.dst);
            break;

          case 'field_get':
            if (!ins.dst) break;
            emitLoadVal(ins.obj);
            if (wasmTypeOf(ins.valType) === 'f64') fb.f64_load(ins.offset);
            else fb.i32_load(ins.offset);
            emitStoreLocal(ins.dst);
            break;

          case 'field_set':
            if (!ins.val || ins.val.kind === 'unit') break;
            emitLoadVal(ins.obj);
            emitLoadVal(ins.val);
            if (wasmTypeOf(ins.valType) === 'f64') fb.f64_store(ins.offset);
            else fb.i32_store(ins.offset);
            break;

          case 'enum_new':
            fb.i32_const(ins.size);
            fb.i32_const(ins.descId);
            fb.call(rt.alloc.idx);
            fb.local_tee(scrI1);
            fb.i32_const(ins.tag);
            fb.i32_store(0);
            fb.local_get(scrI1);
            emitStoreLocal(ins.dst);
            break;

          case 'enum_tag':
            if (!ins.dst) break;
            emitLoadVal(ins.obj);
            fb.i32_load(0);
            emitStoreLocal(ins.dst);
            break;

          case 'enum_field_get':
            if (!ins.dst) break;
            emitLoadVal(ins.obj);
            if (wasmTypeOf(ins.valType) === 'f64') fb.f64_load(ins.offset);
            else fb.i32_load(ins.offset);
            emitStoreLocal(ins.dst);
            break;

          case 'enum_field_set':
            if (!ins.val || ins.val.kind === 'unit') break;
            emitLoadVal(ins.obj);
            emitLoadVal(ins.val);
            if (wasmTypeOf(ins.valType) === 'f64') fb.f64_store(ins.offset);
            else fb.i32_store(ins.offset);
            break;

          case 'cell_new': {
            const sz = Math.max(8, byteSizeOf(ins.valType));
            fb.i32_const(sz);
            fb.i32_const(ins.descId);
            fb.call(rt.alloc.idx);
            fb.local_tee(scrI1);
            emitStoreLocal(ins.dst);
            if (ins.val && ins.val.kind !== 'unit') {
              fb.local_get(scrI1);
              emitLoadVal(ins.val);
              if (wasmTypeOf(ins.valType) === 'f64') fb.f64_store(0);
              else fb.i32_store(0);
            }
            break;
          }

          case 'cell_get':
            if (!ins.dst) break;
            emitLoadVal(ins.cell);
            if (wasmTypeOf(ins.valType) === 'f64') fb.f64_load(0);
            else fb.i32_load(0);
            emitStoreLocal(ins.dst);
            break;

          case 'cell_set':
            if (!ins.val || ins.val.kind === 'unit') break;
            emitLoadVal(ins.cell);
            emitLoadVal(ins.val);
            if (wasmTypeOf(ins.valType) === 'f64') fb.f64_store(0);
            else fb.i32_store(0);
            break;

          case 'closure_new':
            fb.i32_const(8);
            fb.i32_const(DESC.CLOSURE);
            fb.call(rt.alloc.idx);
            fb.local_tee(scrI1);
            fb.i32_const(tableSlots.get(ins.fnName));
            fb.i32_store(0);
            fb.local_get(scrI1);
            emitLoadVal(ins.env);
            fb.i32_store(4);
            fb.local_get(scrI1);
            emitStoreLocal(ins.dst);
            break;

          case 'arr_new': {
            const elemSz = Math.max(4, byteSizeOf(ins.elemType));
            const elemRef = isRefType(ins.elemType) ? 1 : 0;
            emitLoadVal(ins.cap);
            fb.i32_const(elemSz);
            fb.i32_const(elemRef);
            fb.call(rt.arrNew.idx);
            emitStoreLocal(ins.dst);
            break;
          }

          case 'arr_len':
            if (!ins.dst) break;
            emitLoadVal(ins.arr);
            fb.i32_load(0);
            emitStoreLocal(ins.dst);
            break;

          case 'arr_get': {
            const elemSz = byteSizeOf(ins.elemType);
            emitLoadVal(ins.arr); fb.local_set(scrI1);
            emitLoadVal(ins.idx); fb.local_set(scrI2);
            // bounds check: idx < 0 || idx >= len
            fb.local_get(scrI2); fb.local_get(scrI1); fb.i32_load(0);
            fb.op('i32.ge_u', OP.i32_ge_u);
            fb.if_(); fb.i32_const(trapOobPtr); fb.call(rt.trap.idx); fb.end();
            if (ins.dst && elemSz > 0) {
              fb.local_get(scrI1); fb.i32_load(8);
              fb.local_get(scrI2); fb.i32_const(elemSz === 8 ? 3 : 2); fb.op('i32.shl', OP.i32_shl);
              fb.op('i32.add', OP.i32_add);
              if (elemSz === 8) fb.f64_load(0); else fb.i32_load(0);
              emitStoreLocal(ins.dst);
            }
            break;
          }

          case 'arr_set': {
            const elemSz = byteSizeOf(ins.elemType);
            emitLoadVal(ins.arr); fb.local_set(scrI1);
            emitLoadVal(ins.idx); fb.local_set(scrI2);
            fb.local_get(scrI2); fb.local_get(scrI1); fb.i32_load(0);
            fb.op('i32.ge_u', OP.i32_ge_u);
            fb.if_(); fb.i32_const(trapOobPtr); fb.call(rt.trap.idx); fb.end();
            if (elemSz > 0) {
              fb.local_get(scrI1); fb.i32_load(8);
              fb.local_get(scrI2); fb.i32_const(elemSz === 8 ? 3 : 2); fb.op('i32.shl', OP.i32_shl);
              fb.op('i32.add', OP.i32_add);
              emitLoadVal(ins.val);
              if (elemSz === 8) fb.f64_store(0); else fb.i32_store(0);
            }
            break;
          }

          case 'arr_push': {
            const elemSz = Math.max(4, byteSizeOf(ins.elemType));
            const elemRef = isRefType(ins.elemType) ? 1 : 0;
            emitLoadVal(ins.arr); fb.local_set(scrI1);
            // Grow if len >= cap (arr and val are rooted in caller shadow stack!)
            fb.local_get(scrI1); fb.i32_load(0); fb.local_tee(scrI2);
            fb.local_get(scrI1); fb.i32_load(4);
            fb.op('i32.ge_s', OP.i32_ge_s);
            fb.if_();
              fb.local_get(scrI1);
              fb.local_get(scrI2); fb.i32_const(1); fb.op('i32.add', OP.i32_add);
              fb.i32_const(elemSz);
              fb.i32_const(elemRef);
              fb.call(rt.arrGrow.idx);
            fb.end();
            // Reload arr and len after possible GC
            emitLoadVal(ins.arr); fb.local_set(scrI1);
            fb.local_get(scrI1); fb.i32_load(0); fb.local_set(scrI2);
            if (byteSizeOf(ins.elemType) > 0) {
              fb.local_get(scrI1); fb.i32_load(8);
              fb.local_get(scrI2); fb.i32_const(elemSz === 8 ? 3 : 2); fb.op('i32.shl', OP.i32_shl);
              fb.op('i32.add', OP.i32_add);
              emitLoadVal(ins.val);
              if (elemSz === 8) fb.f64_store(0); else fb.i32_store(0);
            }
            fb.local_get(scrI1); fb.local_get(scrI2); fb.i32_const(1); fb.op('i32.add', OP.i32_add); fb.i32_store(0);
            break;
          }

          case 'arr_pop': {
            const elemSz = byteSizeOf(ins.elemType);
            const elemRef = isRefType(ins.elemType);
            emitLoadVal(ins.arr); fb.local_set(scrI1);
            fb.local_get(scrI1); fb.i32_load(0); fb.local_tee(scrI2);
            fb.op('i32.eqz', OP.i32_eqz);
            fb.if_(); fb.i32_const(trapPopPtr); fb.call(rt.trap.idx); fb.end();
            fb.local_get(scrI2); fb.i32_const(1); fb.op('i32.sub', OP.i32_sub); fb.local_set(scrI2);
            fb.local_get(scrI1); fb.local_get(scrI2); fb.i32_store(0);
            if (elemSz > 0) {
              fb.local_get(scrI1); fb.i32_load(8);
              fb.local_get(scrI2); fb.i32_const(elemSz === 8 ? 3 : 2); fb.op('i32.shl', OP.i32_shl);
              fb.op('i32.add', OP.i32_add);
              fb.local_set(scrI3);
              if (ins.dst) {
                fb.local_get(scrI3);
                if (elemSz === 8) fb.f64_load(0); else fb.i32_load(0);
                emitStoreLocal(ins.dst);
              }
              if (elemRef) {
                // Zero popped slot so GC doesn't retain dead object!
                fb.local_get(scrI3); fb.i32_const(0); fb.i32_store(0);
              }
            }
            break;
          }

          case 'arr_swap_remove': {
            const elemSz = byteSizeOf(ins.elemType);
            const elemRef = isRefType(ins.elemType);
            emitLoadVal(ins.arr); fb.local_set(scrI1);
            emitLoadVal(ins.idx); fb.local_set(scrI2);
            fb.local_get(scrI2); fb.local_get(scrI1); fb.i32_load(0);
            fb.op('i32.ge_u', OP.i32_ge_u);
            fb.if_(); fb.i32_const(trapOobPtr); fb.call(rt.trap.idx); fb.end();
            const lastIdx = scrI3;
            if (elemSz > 0) {
              // Read element at idx
              fb.local_get(scrI1); fb.i32_load(8);
              fb.local_get(scrI2); fb.i32_const(elemSz === 8 ? 3 : 2); fb.op('i32.shl', OP.i32_shl);
              fb.op('i32.add', OP.i32_add);
              if (ins.dst) {
                if (elemSz === 8) fb.f64_load(0); else fb.i32_load(0);
                emitStoreLocal(ins.dst);
              } else {
                fb.drop();
              }
            }
            fb.local_get(scrI1); fb.i32_load(0); fb.i32_const(1); fb.op('i32.sub', OP.i32_sub); fb.local_set(lastIdx);
            fb.local_get(scrI1); fb.local_get(lastIdx); fb.i32_store(0);
            if (elemSz > 0) {
              fb.local_get(scrI2); fb.local_get(lastIdx); fb.op('i32.ne', OP.i32_ne);
              fb.if_();
                // arr[idx] = arr[last]
                fb.local_get(scrI1); fb.i32_load(8);
                fb.local_get(scrI2); fb.i32_const(elemSz === 8 ? 3 : 2); fb.op('i32.shl', OP.i32_shl);
                fb.op('i32.add', OP.i32_add);
                fb.local_get(scrI1); fb.i32_load(8);
                fb.local_get(lastIdx); fb.i32_const(elemSz === 8 ? 3 : 2); fb.op('i32.shl', OP.i32_shl);
                fb.op('i32.add', OP.i32_add);
                if (elemSz === 8) { fb.f64_load(0); fb.f64_store(0); }
                else { fb.i32_load(0); fb.i32_store(0); }
              fb.end();
              if (elemRef) {
                fb.local_get(scrI1); fb.i32_load(8);
                fb.local_get(lastIdx); fb.i32_const(2); fb.op('i32.shl', OP.i32_shl);
                fb.op('i32.add', OP.i32_add);
                fb.i32_const(0); fb.i32_store(0);
              }
            }
            break;
          }

          case 'arr_clear': {
            const elemRef = isRefType(ins.elemType);
            emitLoadVal(ins.arr); fb.local_set(scrI1);
            if (elemRef) {
              fb.local_get(scrI1); fb.i32_load(0); fb.local_tee(scrI2);
              fb.if_();
                fb.local_get(scrI1); fb.i32_load(8);
                fb.i32_const(0);
                fb.local_get(scrI2); fb.i32_const(2); fb.op('i32.shl', OP.i32_shl);
                fb.memory_fill();
              fb.end();
            }
            fb.local_get(scrI1); fb.i32_const(0); fb.i32_store(0);
            break;
          }

          case 'arr_reserve': {
            const elemSz = Math.max(4, byteSizeOf(ins.elemType));
            const elemRef = isRefType(ins.elemType) ? 1 : 0;
            emitLoadVal(ins.arr);
            emitLoadVal(ins.cap);
            fb.i32_const(elemSz);
            fb.i32_const(elemRef);
            fb.call(rt.arrGrow.idx);
            break;
          }

          case 'if':
            emitLoadVal(ins.cond);
            fb.if_();
            labelStack.push('__if');
            emitList(ins.thenBody);
            if (ins.elseBody && ins.elseBody.length > 0) {
              fb.else_();
              emitList(ins.elseBody);
            }
            labelStack.pop();
            fb.end();
            break;

          case 'block':
            fb.block();
            labelStack.push(ins.label || '__blk');
            emitList(ins.body);
            labelStack.pop();
            fb.end();
            break;

          case 'loop':
            fb.loop();
            labelStack.push(ins.label || '__loop');
            emitList(ins.body);
            fb.br(0);
            labelStack.pop();
            fb.end();
            break;

          case 'br_block':
            fb.br(labelDepth(ins.label));
            break;

          case 'return':
            if (ins.val && ins.val.kind !== 'unit' && wasmTypeOf(fn.ret) !== null) {
              emitLoadVal(ins.val);
              if (wasmTypeOf(fn.ret) === 'f64') {
                fb.local_set(scrF1);
                emitShadowEpilogue();
                fb.local_get(scrF1);
              } else {
                fb.local_set(scrI1);
                emitShadowEpilogue();
                fb.local_get(scrI1);
              }
            } else {
              emitShadowEpilogue();
            }
            fb.return_();
            break;
        }
      }
    }

    emitList(fn.body);
    emitShadowEpilogue();
    // If function has non-void return type and could reach end after exhaustive match/br, keep validator happy
    if (wasmTypeOf(fn.ret) !== null) {
      if (wasmTypeOf(fn.ret) === 'f64') fb.f64_const(0);
      else fb.i32_const(0);
    }
  }

  function emitBuiltin(fb, ins, emitLoadVal, emitStoreLocal) {
    const n = ins.name;
    const args = ins.args;
    switch (n) {
      case 'print_str':
        emitLoadVal(args[0]); fb.call(rt.printStr.idx);
        return;
      case 'print_int':
        emitLoadVal(args[0]); fb.call(rt.intToStr.idx); fb.call(rt.printStr.idx);
        return;
      case 'print_float':
        emitLoadVal(args[0]); fb.call(rt.floatToStr.idx); fb.call(rt.printStr.idx);
        return;
      case 'print_bool':
        emitLoadVal(args[0]);
        fb.if_(VALTYPE.i32); fb.i32_const(trueStrPtr); fb.else_(); fb.i32_const(falseStrPtr); fb.end();
        fb.call(rt.printStr.idx);
        return;
      case 'int_to_str':
        emitLoadVal(args[0]); fb.call(rt.intToStr.idx); emitStoreLocal(ins.dst);
        return;
      case 'float_to_str':
        emitLoadVal(args[0]); fb.call(rt.floatToStr.idx); emitStoreLocal(ins.dst);
        return;
      case 'bool_to_str':
        emitLoadVal(args[0]);
        fb.if_(VALTYPE.i32); fb.i32_const(trueStrPtr); fb.else_(); fb.i32_const(falseStrPtr); fb.end();
        emitStoreLocal(ins.dst);
        return;
      case 'str_len':
        emitLoadVal(args[0]); fb.i32_load(0); emitStoreLocal(ins.dst);
        return;
      case 'str_byte_at': {
        const s = fb.addLocal(VALTYPE.i32, '_sb');
        const idx = fb.addLocal(VALTYPE.i32, '_si');
        emitLoadVal(args[0]); fb.local_set(s);
        emitLoadVal(args[1]); fb.local_set(idx);
        fb.local_get(idx); fb.local_get(s); fb.i32_load(0); fb.op('i32.ge_u', OP.i32_ge_u);
        fb.if_(); fb.i32_const(trapOobPtr); fb.call(rt.trap.idx); fb.end();
        fb.local_get(s); fb.local_get(idx); fb.op('i32.add', OP.i32_add); fb.i32_load8_u(4);
        emitStoreLocal(ins.dst);
        return;
      }
      case 'str_slice':
        emitLoadVal(args[0]); emitLoadVal(args[1]); emitLoadVal(args[2]);
        fb.call(rt.strSlice.idx); emitStoreLocal(ins.dst);
        return;
      case 'str_contains':
        emitLoadVal(args[0]); emitLoadVal(args[1]);
        fb.call(rt.strContains.idx); emitStoreLocal(ins.dst);
        return;
      case 'str_starts_with':
        emitLoadVal(args[0]); emitLoadVal(args[1]);
        fb.call(rt.strStartsWith.idx); emitStoreLocal(ins.dst);
        return;
      case 'str_from_byte':
        emitLoadVal(args[0]); fb.call(rt.strFromByte.idx); emitStoreLocal(ins.dst);
        return;
      case 'str_concat':
        emitLoadVal(args[0]); emitLoadVal(args[1]);
        fb.call(rt.strConcat.idx); emitStoreLocal(ins.dst);
        return;
      case 'str_eq':
        emitLoadVal(args[0]); emitLoadVal(args[1]);
        fb.call(rt.strEq.idx); emitStoreLocal(ins.dst);
        return;
      case 'str_cmp':
        emitLoadVal(args[0]); emitLoadVal(args[1]);
        fb.call(rt.strCmp.idx); emitStoreLocal(ins.dst);
        return;
      case 'assert':
        emitLoadVal(args[0]);
        fb.op('i32.eqz', OP.i32_eqz);
        fb.if_();
          emitLoadVal(args[1]); fb.call(rt.trap.idx);
        fb.end();
        return;
      case 'panic':
        emitLoadVal(args[0]); fb.call(rt.trap.idx);
        return;
      case 'sqrt':
        emitLoadVal(args[0]); fb.op('f64.sqrt', OP.f64_sqrt); emitStoreLocal(ins.dst);
        return;
      case 'abs_f':
        emitLoadVal(args[0]); fb.op('f64.abs', OP.f64_abs); emitStoreLocal(ins.dst);
        return;
      case 'abs': {
        const tmp = fb.addLocal(VALTYPE.i32, '_abs');
        emitLoadVal(args[0]); fb.local_tee(tmp);
        fb.i32_const(0); fb.op('i32.lt_s', OP.i32_lt_s);
        fb.if_(VALTYPE.i32); fb.i32_const(0); fb.local_get(tmp); fb.op('i32.sub', OP.i32_sub);
        fb.else_(); fb.local_get(tmp); fb.end();
        emitStoreLocal(ins.dst);
        return;
      }
      case 'floor':
        emitLoadVal(args[0]); fb.op('f64.floor', OP.f64_floor); emitStoreLocal(ins.dst);
        return;
      case 'ceil':
        emitLoadVal(args[0]); fb.op('f64.ceil', OP.f64_ceil); emitStoreLocal(ins.dst);
        return;
      case 'trunc':
        emitLoadVal(args[0]); fb.op('f64.trunc', OP.f64_trunc); emitStoreLocal(ins.dst);
        return;
      case 'min_f':
        emitLoadVal(args[0]); emitLoadVal(args[1]); fb.op('f64.min', OP.f64_min); emitStoreLocal(ins.dst);
        return;
      case 'max_f':
        emitLoadVal(args[0]); emitLoadVal(args[1]); fb.op('f64.max', OP.f64_max); emitStoreLocal(ins.dst);
        return;
      case 'min': {
        const a = fb.addLocal(VALTYPE.i32, '_mna');
        const b = fb.addLocal(VALTYPE.i32, '_mnb');
        emitLoadVal(args[0]); fb.local_tee(a);
        emitLoadVal(args[1]); fb.local_tee(b);
        fb.op('i32.lt_s', OP.i32_lt_s);
        fb.if_(VALTYPE.i32); fb.local_get(a); fb.else_(); fb.local_get(b); fb.end();
        emitStoreLocal(ins.dst);
        return;
      }
      case 'max': {
        const a = fb.addLocal(VALTYPE.i32, '_mxa');
        const b = fb.addLocal(VALTYPE.i32, '_mxb');
        emitLoadVal(args[0]); fb.local_tee(a);
        emitLoadVal(args[1]); fb.local_tee(b);
        fb.op('i32.gt_s', OP.i32_gt_s);
        fb.if_(VALTYPE.i32); fb.local_get(a); fb.else_(); fb.local_get(b); fb.end();
        emitStoreLocal(ins.dst);
        return;
      }
      case 'sin':
        emitLoadVal(args[0]); fb.call(impSin); emitStoreLocal(ins.dst);
        return;
      case 'cos':
        emitLoadVal(args[0]); fb.call(impCos); emitStoreLocal(ins.dst);
        return;
      case 'atan2':
        emitLoadVal(args[0]); emitLoadVal(args[1]); fb.call(impAtan2); emitStoreLocal(ins.dst);
        return;
      case 'pow':
        emitLoadVal(args[0]); emitLoadVal(args[1]); fb.call(impPow); emitStoreLocal(ins.dst);
        return;
      case 'to_float':
        emitLoadVal(args[0]); fb.op('f64.convert_i32_s', OP.f64_convert_i32_s); emitStoreLocal(ins.dst);
        return;
      case 'to_int':
        emitLoadVal(args[0]); fb.i32_trunc_sat_f64_s(); emitStoreLocal(ins.dst);
        return;
      case 'gc_collect':
        fb.call(rt.collect.idx);
        return;
      case 'gc_live_objects':
        fb.global_get(gLiveObjects); emitStoreLocal(ins.dst);
        return;
      case 'gc_alloc_count':
        fb.global_get(gAllocCount); emitStoreLocal(ins.dst);
        return;
      case 'gc_free_count':
        fb.global_get(gFreeCount); emitStoreLocal(ins.dst);
        return;
      case 'gc_collection_count':
        fb.global_get(gCollectionCount); emitStoreLocal(ins.dst);
        return;
      case 'gc_heap_used':
        fb.global_get(gLiveBytes); emitStoreLocal(ins.dst);
        return;
      case 'gc_heap_size':
        fb.global_get(gHeapLimit); fb.i32_const(heapStart); fb.op('i32.sub', OP.i32_sub); emitStoreLocal(ins.dst);
        return;
    }
  }

  for (const fn of allIrFuncs) {
    emitFunc(fn);
  }

  const wasm = mod.emit();
  const watLines = mod.buildWat();
  return { wasm, watLines };
}

module.exports = { emitWasm };
