'use strict';

const fs = require('fs');
const path = require('path');
const { MNEMONICS, splitTopLevelCommas, encodeInstruction } = require('./opcodes');
const { evalExpression } = require('./expr');

class AssemblerError extends Error {
  constructor(file, line, message) {
    super(`${file}:${line}: error: ${message}`);
    this.file = file;
    this.line = line;
    this.shortMessage = message;
  }
}

const REGION_LIMITS = {
  ROM0: { start: 0x0000, end: 0x4000, hasRom: true, maxBanks: 1 },
  ROMX: { start: 0x4000, end: 0x8000, hasRom: true, maxBanks: 128 },
  VRAM: { start: 0x8000, end: 0xA000, hasRom: false, maxBanks: 1 },
  SRAM: { start: 0xA000, end: 0xC000, hasRom: false, maxBanks: 4 },
  WRAM0: { start: 0xC000, end: 0xE000, hasRom: false, maxBanks: 1 },
  OAM: { start: 0xFE00, end: 0xFEA0, hasRom: false, maxBanks: 1 },
  HRAM: { start: 0xFF80, end: 0xFFFF, hasRom: false, maxBanks: 1 },
};

function stripComment(line) {
  let inStr = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inStr) {
      if (ch === '\\' && inStr === '"' && i + 1 < line.length) {
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
    } else if (ch === ';') {
      return line.slice(0, i);
    }
  }
  return line;
}

function parseStringLiteral(raw, err) {
  const s = raw.trim();
  if (s.length < 2 || s[0] !== '"' || s[s.length - 1] !== '"') {
    err(`Expected string literal, got ${raw}`);
  }
  let out = '';
  for (let i = 1; i < s.length - 1; i++) {
    if (s[i] === '\\' && i + 1 < s.length - 1) {
      const esc = s[++i];
      const map = { n: '\n', r: '\r', t: '\t', '0': '\0', '\\': '\\', '"': '"' };
      out += map[esc] !== undefined ? map[esc] : esc;
    } else {
      out += s[i];
    }
  }
  return out;
}

// Parse RGBDS 2bpp pixel literal like `01233210 into [loByte, hiByte]
function parse2bppLiteral(raw, err) {
  const digits = raw.slice(1).trim();
  if (digits.length !== 8 || !/^[0-3]{8}$/.test(digits)) {
    err(`Invalid 2bpp graphics literal "${raw}" (expected 8 digits of 0..3)`);
  }
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < 8; i++) {
    const px = digits.charCodeAt(i) - 48;
    const bit = 7 - i;
    if (px & 1) lo |= (1 << bit);
    if (px & 2) hi |= (1 << bit);
  }
  return [lo, hi];
}

function parseSectionHeader(rest, err) {
  const parts = splitTopLevelCommas(rest);
  if (parts.length < 2) err(`Invalid SECTION syntax: ${rest}`);
  const name = parseStringLiteral(parts[0], err);
  const typeMatch = parts[1].trim().match(/^(ROM0|ROMX|VRAM|SRAM|WRAM0|OAM|HRAM)(?:\s*\[\s*(.+?)\s*\])?$/i);
  if (!typeMatch) err(`Invalid SECTION type: ${parts[1]}`);
  const region = typeMatch[1].toUpperCase();
  const addrExpr = typeMatch[2] || null;
  let bankExpr = null;
  for (let i = 2; i < parts.length; i++) {
    const bm = parts[i].trim().match(/^BANK\s*\[\s*(.+?)\s*\]$/i);
    if (bm) bankExpr = bm[1];
    else err(`Unknown SECTION option: ${parts[i]}`);
  }
  return { name, region, addrExpr, bankExpr };
}

function assembleFile(entryPath, options = {}) {
  const absEntry = path.resolve(entryPath);
  const symbols = new Map();      // name -> { value, bank, kind: 'label'|'equ'|'set', file, line }
  const setVars = new Map();      // mutable '=' variables snapshotted per emitted item
  const strEqus = new Map();      // name -> string
  const macros = new Map();       // name -> { body: [{text, file, line}], file, line }
  const sections = [];            // [{ name, region, bank, start, cursor, bytes: [] | length, items: [], file, line }]
  const regionCursors = new Map();// `${region}:${bank}` -> next address
  const usedRanges = new Map();   // `${region}:${bank}` -> [{start, end, name}]
  const ifStack = [];             // [{ parentActive, active, taken, file, line }]
  const pass2Items = [];          // [{ kind, section, offset, pc, bank, file, line, ... }]

  let currentSection = null;
  let currentGlobalLabel = '';
  let uniqueMacroCounter = 0;
  let rsOffset = 0;
  let macroDepth = 0;
  const maxMacroDepth = 64;
  let includeDepth = 0;

  function fail(file, line, msg) {
    throw new AssemblerError(file, line, msg);
  }

  function isActive() {
    return ifStack.length === 0 || ifStack[ifStack.length - 1].active;
  }

  function qualifyLabel(name) {
    if (name.startsWith('.')) {
      return currentGlobalLabel + name;
    }
    return name;
  }

  function snapshotSetVars() {
    return setVars.size > 0 ? new Map(setVars) : null;
  }

  function makeExprEnv(file, line, allowUndefined = false, setSnap = null) {
    return {
      allowUndefined,
      error: (msg) => fail(file, line, msg),
      isDefined: (name) => {
        const q = qualifyLabel(name);
        return symbols.has(q) || symbols.has(name) || strEqus.has(name) || macros.has(name.toUpperCase());
      },
      resolveBank: (name) => {
        const q = qualifyLabel(name);
        const sym = symbols.get(q) || symbols.get(name);
        if (!sym) fail(file, line, `Undefined symbol in BANK(): ${name}`);
        return sym.bank || 0;
      },
      resolveSymbol: (name) => {
        if (name === '@') {
          if (!currentSection) fail(file, line, 'Cannot use @ outside a SECTION');
          return currentSection.pc;
        }
        if (setSnap && setSnap.has(name)) return setSnap.get(name);
        const q = qualifyLabel(name);
        const sym = symbols.get(q);
        if (sym) return sym.value;
        const g = symbols.get(name);
        if (g) return g.value;
        return undefined;
      },
    };
  }

  function applyStringEqus(text) {
    if (strEqus.size === 0) return text;
    let out = text;
    // Only replace standalone identifier tokens outside strings
    let res = '';
    let i = 0;
    let inStr = null;
    while (i < out.length) {
      const ch = out[i];
      if (inStr) {
        res += ch;
        if (ch === '\\' && inStr === '"' && i + 1 < out.length) res += out[++i];
        else if (ch === inStr) inStr = null;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inStr = ch;
        res += ch;
        i++;
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        let j = i + 1;
        while (j < out.length && /[A-Za-z0-9_]/.test(out[j])) j++;
        const id = out.slice(i, j);
        res += strEqus.has(id) ? strEqus.get(id) : id;
        i = j;
        continue;
      }
      res += ch;
      i++;
    }
    return res;
  }

  function expandMacroArgs(text, args, uniqueId, file, line) {
    let out = '';
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '\\' && i + 1 < text.length) {
        const nxt = text[i + 1];
        if (nxt === '@') {
          out += `_u${uniqueId}`;
          i++;
          continue;
        }
        if (nxt === '#') {
          out += args.join(', ');
          i++;
          continue;
        }
        if (nxt === '_') {
          if (text.slice(i, i + 6).toUpperCase() === '\\_NARG') {
            out += String(args.length);
            i += 5;
            continue;
          }
        }
        if (nxt >= '1' && nxt <= '9') {
          const idx = nxt.charCodeAt(0) - 49;
          out += idx < args.length ? args[idx] : '';
          i++;
          continue;
        }
      }
      out += text[i];
    }
    return out;
  }

  function readSourceLines(filePath, callerFile, callerLine) {
    if (!fs.existsSync(filePath)) {
      fail(callerFile || filePath, callerLine || 1, `File not found: ${filePath}`);
    }
    const content = fs.readFileSync(filePath, 'utf8');
    const rawLines = content.split(/\r?\n/);
    return rawLines.map((text, idx) => ({ text, file: filePath, line: idx + 1 }));
  }

  function allocateSection(spec, file, line) {
    const limit = REGION_LIMITS[spec.region];
    let bank = 0;
    if (spec.region === 'ROMX') bank = 1;
    if (spec.bankExpr !== null) {
      bank = evalExpression(spec.bankExpr, makeExprEnv(file, line));
    }
    if (spec.region === 'ROM0' && bank !== 0) fail(file, line, 'ROM0 bank must be 0');
    if (spec.region === 'ROMX' && (bank < 1 || bank >= limit.maxBanks)) {
      fail(file, line, `ROMX bank out of range: ${bank}`);
    }
    if (spec.region === 'SRAM' && (bank < 0 || bank >= limit.maxBanks)) {
      fail(file, line, `SRAM bank out of range: ${bank}`);
    }
    const key = `${spec.region}:${bank}`;
    let start;
    if (spec.addrExpr !== null) {
      start = evalExpression(spec.addrExpr, makeExprEnv(file, line));
    } else {
      start = regionCursors.has(key) ? regionCursors.get(key) : limit.start;
    }
    if (start < limit.start || start >= limit.end) {
      fail(file, line, `SECTION "${spec.name}" start $${start.toString(16)} outside ${spec.region} ($${limit.start.toString(16)}-$${(limit.end - 1).toString(16)})`);
    }
    const sec = {
      name: spec.name,
      region: spec.region,
      bank,
      start,
      pc: start,
      size: 0,
      hasRom: limit.hasRom,
      file,
      line,
      key,
    };
    sections.push(sec);
    currentSection = sec;
  }

  function finishCurrentSection() {
    if (!currentSection) return;
    const sec = currentSection;
    const limit = REGION_LIMITS[sec.region];
    const end = sec.start + sec.size;
    if (end > limit.end) {
      fail(sec.file, sec.line, `SECTION "${sec.name}" overflows ${sec.region} ($${end.toString(16)} > $${limit.end.toString(16)})`);
    }
    if (sec.size > 0) {
      const list = usedRanges.get(sec.key) || [];
      for (const r of list) {
        if (sec.start < r.end && end > r.start) {
          fail(sec.file, sec.line, `SECTION "${sec.name}" ($${sec.start.toString(16)}-$${(end - 1).toString(16)}) overlaps "${r.name}" ($${r.start.toString(16)}-$${(r.end - 1).toString(16)})`);
        }
      }
      list.push({ start: sec.start, end, name: sec.name });
      usedRanges.set(sec.key, list);
      const cur = regionCursors.get(sec.key) || limit.start;
      if (end > cur) regionCursors.set(sec.key, end);
    }
  }

  function requireSection(file, line) {
    if (!currentSection) fail(file, line, 'Code or data emitted before any SECTION directive');
  }

  function emitReserve(count, fillExpr, file, line) {
    requireSection(file, line);
    if (count < 0) fail(file, line, `Negative DS count: ${count}`);
    pass2Items.push({
      kind: 'ds',
      section: currentSection,
      offset: currentSection.size,
      pc: currentSection.pc,
      count,
      fillExpr,
      setSnap: snapshotSetVars(),
      file,
      line,
    });
    currentSection.size += count;
    currentSection.pc += count;
  }

  function measureDataItem(kind, rawArgs, file, line) {
    const parts = splitTopLevelCommas(rawArgs);
    if (parts.length === 0) fail(file, line, `${kind} requires at least one operand`);
    const expandedParts = [];
    let totalBytes = 0;
    for (const p of parts) {
      const t = p.trim();
      if (!t) fail(file, line, `Empty operand in ${kind}`);
      if (kind === 'DB' && t[0] === '"' && t[t.length - 1] === '"') {
        const s = parseStringLiteral(t, (m) => fail(file, line, m));
        expandedParts.push({ type: 'str', value: s });
        totalBytes += s.length;
      } else if (kind === 'DB' && t[0] === '`') {
        const bytes = parse2bppLiteral(t, (m) => fail(file, line, m));
        expandedParts.push({ type: 'bytes', value: bytes });
        totalBytes += 2;
      } else {
        expandedParts.push({ type: 'expr', value: t });
        totalBytes += kind === 'DB' ? 1 : kind === 'DW' ? 2 : 4;
      }
    }
    return { expandedParts, totalBytes };
  }

  // Recursive line block processor (handles MACRO/ENDM, REPT/ENDR, IF/ELIF/ELSE/ENDC)
  function processLines(lines, macroCtx = null) {
    let idx = 0;
    while (idx < lines.length) {
      const entry = lines[idx++];
      const file = entry.file;
      const line = entry.line;

      let raw = entry.text;
      if (macroCtx) {
        raw = expandMacroArgs(raw, macroCtx.args, macroCtx.uid, file, line);
      }
      const noComment = stripComment(raw).trim();
      if (!noComment) continue;

      // Handle conditionals FIRST (even when inactive)
      const firstWordMatch = noComment.match(/^([A-Za-z_][A-Za-z0-9_]*)(?:\s+(.*))?$/);
      const firstUpper = firstWordMatch ? firstWordMatch[1].toUpperCase() : '';
      const firstRest = firstWordMatch && firstWordMatch[2] ? firstWordMatch[2].trim() : '';

      if (firstUpper === 'IF') {
        const parentActive = isActive();
        let active = false;
        let taken = false;
        if (parentActive) {
          const cond = evalExpression(applyStringEqus(firstRest), makeExprEnv(file, line));
          active = cond !== 0;
          taken = active;
        }
        ifStack.push({ parentActive, active, taken, file, line });
        continue;
      }
      if (firstUpper === 'ELIF') {
        if (ifStack.length === 0) fail(file, line, 'ELIF without matching IF');
        const top = ifStack[ifStack.length - 1];
        if (top.parentActive && !top.taken) {
          const cond = evalExpression(applyStringEqus(firstRest), makeExprEnv(file, line));
          top.active = cond !== 0;
          top.taken = top.active;
        } else {
          top.active = false;
        }
        continue;
      }
      if (firstUpper === 'ELSE') {
        if (ifStack.length === 0) fail(file, line, 'ELSE without matching IF');
        const top = ifStack[ifStack.length - 1];
        if (top.parentActive && !top.taken) {
          top.active = true;
          top.taken = true;
        } else {
          top.active = false;
        }
        continue;
      }
      if (firstUpper === 'ENDC') {
        if (ifStack.length === 0) fail(file, line, 'ENDC without matching IF');
        ifStack.pop();
        continue;
      }

      if (!isActive()) continue;

      // SHIFT inside macro
      if (firstUpper === 'SHIFT') {
        if (!macroCtx) fail(file, line, 'SHIFT used outside of a macro');
        macroCtx.args.shift();
        continue;
      }

      // Check MACRO definition (both "MACRO Name" and "Name: MACRO")
      let macroDefName = null;
      if (firstUpper === 'MACRO' && firstRest) {
        macroDefName = firstRest.split(/\s+/)[0].toUpperCase();
      } else {
        const lm = noComment.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*MACRO$/i);
        if (lm) macroDefName = lm[1].toUpperCase();
      }
      if (macroDefName) {
        const body = [];
        let foundEnd = false;
        while (idx < lines.length) {
          const bEntry = lines[idx++];
          const bText = stripComment(bEntry.text).trim();
          if (/^ENDM$/i.test(bText)) {
            foundEnd = true;
            break;
          }
          body.push(bEntry);
        }
        if (!foundEnd) fail(file, line, `Unterminated MACRO "${macroDefName}" (missing ENDM)`);
        macros.set(macroDefName, { body, file, line });
        continue;
      }

      // Check REPT ... ENDR
      if (firstUpper === 'REPT') {
        const count = evalExpression(applyStringEqus(firstRest), makeExprEnv(file, line));
        if (count < 0 || count > 100000) fail(file, line, `Invalid REPT count: ${count}`);
        const body = [];
        let depth = 1;
        while (idx < lines.length) {
          const bEntry = lines[idx++];
          const bText = stripComment(bEntry.text).trim();
          if (/^REPT\b/i.test(bText)) depth++;
          else if (/^ENDR$/i.test(bText)) {
            depth--;
            if (depth === 0) break;
          }
          body.push(bEntry);
        }
        if (depth !== 0) fail(file, line, 'Unterminated REPT block (missing ENDR)');
        for (let r = 0; r < count; r++) {
          processLines(body, macroCtx);
        }
        continue;
      }

      // Apply string EQUS substitutions
      let stmt = applyStringEqus(noComment);

      // Extract leading label(s): "Foo::", "Foo:", ".bar:"
      while (true) {
        const lblMatch = stmt.match(/^(\.?[A-Za-z_][A-Za-z0-9_.]*)(::?)\s*(.*)$/);
        if (!lblMatch) break;
        const lblRaw = lblMatch[1];
        const rest = lblMatch[3];
        // Make sure it isn't "NAME: EQU" or "NAME: MACRO"
        if (/^(EQU|EQUS|=|RB|RW)\b/i.test(rest)) break;

        requireSection(file, line);
        const fullName = qualifyLabel(lblRaw);
        if (!lblRaw.startsWith('.')) currentGlobalLabel = lblRaw;
        if (symbols.has(fullName)) {
          const prev = symbols.get(fullName);
          fail(file, line, `Duplicate label "${fullName}" (previously defined at ${prev.file}:${prev.line})`);
        }
        symbols.set(fullName, {
          value: currentSection.pc,
          bank: currentSection.bank,
          kind: 'label',
          region: currentSection.region,
          file,
          line,
        });
        stmt = rest.trim();
        if (!stmt) break;
      }
      if (!stmt) continue;

      // Constants: DEF NAME EQU/EQUS/=/RB/RW expr, or NAME EQU/EQUS/=/RB/RW expr
      const defMatch = stmt.match(/^(?:DEF\s+)?([A-Za-z_][A-Za-z0-9_]*)\s+(?:(EQUS|EQU|RB|RW)\s+|(=)\s*)(.+)$/i)
        || stmt.match(/^(?:DEF\s+)?([A-Za-z_][A-Za-z0-9_]*)(=)(.+)$/i);
      if (defMatch) {
        const name = defMatch[1];
        const kw = (defMatch[2] || defMatch[3]).toUpperCase();
        const rhs = (defMatch[4] !== undefined ? defMatch[4] : defMatch[3]).trim();
        if (kw === 'EQUS') {
          strEqus.set(name, parseStringLiteral(rhs, (m) => fail(file, line, m)));
        } else if (kw === 'EQU') {
          if (symbols.has(name)) fail(file, line, `Duplicate symbol "${name}"`);
          const val = evalExpression(rhs, makeExprEnv(file, line));
          symbols.set(name, { value: val, bank: 0, kind: 'equ', file, line });
        } else if (kw === '=') {
          const val = evalExpression(rhs, makeExprEnv(file, line));
          symbols.set(name, { value: val, bank: 0, kind: 'set', file, line });
          setVars.set(name, val);
        } else if (kw === 'RB' || kw === 'RW') {
          const size = evalExpression(rhs, makeExprEnv(file, line)) * (kw === 'RW' ? 2 : 1);
          symbols.set(name, { value: rsOffset, bank: 0, kind: 'equ', file, line });
          rsOffset += size;
        }
        continue;
      }

      // Split directive/mnemonic + rest
      const headMatch = stmt.match(/^([A-Za-z_][A-Za-z0-9_]*)(?:\s+(.*))?$/);
      if (!headMatch) fail(file, line, `Syntax error: ${stmt}`);
      const head = headMatch[1];
      const headUp = head.toUpperCase();
      const rest = headMatch[2] ? headMatch[2].trim() : '';

      if (headUp === 'RSRESET') {
        rsOffset = 0;
        continue;
      }
      if (headUp === 'RSSET') {
        rsOffset = evalExpression(rest, makeExprEnv(file, line));
        continue;
      }
      if (headUp === 'INCLUDE') {
        const incName = parseStringLiteral(rest, (m) => fail(file, line, m));
        const incPath = path.resolve(path.dirname(file), incName);
        if (++includeDepth > 32) fail(file, line, 'INCLUDE nesting too deep');
        const incLines = readSourceLines(incPath, file, line);
        processLines(incLines, null);
        includeDepth--;
        continue;
      }
      if (headUp === 'INCBIN') {
        requireSection(file, line);
        const binName = parseStringLiteral(rest, (m) => fail(file, line, m));
        const binPath = path.resolve(path.dirname(file), binName);
        if (!fs.existsSync(binPath)) fail(file, line, `Binary file not found: ${binPath}`);
        const buf = fs.readFileSync(binPath);
        pass2Items.push({
          kind: 'raw',
          section: currentSection,
          offset: currentSection.size,
          bytes: Array.from(buf),
          file,
          line,
        });
        currentSection.size += buf.length;
        currentSection.pc += buf.length;
        continue;
      }
      if (headUp === 'SECTION') {
        finishCurrentSection();
        const spec = parseSectionHeader(rest, (m) => fail(file, line, m));
        allocateSection(spec, file, line);
        continue;
      }
      if (headUp === 'ALIGN') {
        requireSection(file, line);
        const p = splitTopLevelCommas(rest);
        const pow = evalExpression(p[0], makeExprEnv(file, line));
        if (pow < 0 || pow > 16) fail(file, line, `Invalid ALIGN power: ${pow}`);
        const align = 1 << pow;
        const pad = (align - (currentSection.pc % align)) % align;
        if (pad > 0) emitReserve(pad, p[1] || null, file, line);
        continue;
      }
      if (headUp === 'DS') {
        requireSection(file, line);
        const p = splitTopLevelCommas(rest);
        const count = evalExpression(p[0], makeExprEnv(file, line));
        emitReserve(count, p[1] || null, file, line);
        continue;
      }
      if (headUp === 'DB' || headUp === 'DW' || headUp === 'DL') {
        requireSection(file, line);
        const { expandedParts, totalBytes } = measureDataItem(headUp, rest, file, line);
        pass2Items.push({
          kind: headUp,
          section: currentSection,
          offset: currentSection.size,
          pc: currentSection.pc,
          parts: expandedParts,
          setSnap: snapshotSetVars(),
          file,
          line,
        });
        currentSection.size += totalBytes;
        currentSection.pc += totalBytes;
        continue;
      }
      if (headUp === 'FAIL') {
        fail(file, line, rest || 'FAIL directive triggered');
      }

      // Macro invocation
      if (macros.has(headUp)) {
        const m = macros.get(headUp);
        if (++macroDepth > maxMacroDepth) fail(file, line, `Macro expansion depth exceeded for ${head}`);
        const args = rest ? splitTopLevelCommas(rest) : [];
        const uid = ++uniqueMacroCounter;
        processLines(m.body, { args, uid });
        macroDepth--;
        continue;
      }

      // CPU Instruction
      if (MNEMONICS.has(headUp)) {
        requireSection(file, line);
        const placeholder = encodeInstruction(headUp, rest, {
          pass: 1,
          pc: currentSection.pc,
          evalExpr: () => 0,
          error: (msg) => fail(file, line, msg),
        });
        pass2Items.push({
          kind: 'inst',
          section: currentSection,
          offset: currentSection.size,
          pc: currentSection.pc,
          globalLabel: currentGlobalLabel,
          mnemonic: headUp,
          args: rest,
          expectedSize: placeholder.length,
          setSnap: snapshotSetVars(),
          file,
          line,
        });
        currentSection.size += placeholder.length;
        currentSection.pc += placeholder.length;
        continue;
      }

      fail(file, line, `Unknown directive, macro, or instruction: "${head}"`);
    }
  }

  // Pass 1
  const entryLines = readSourceLines(absEntry, absEntry, 1);
  processLines(entryLines, null);
  finishCurrentSection();

  if (ifStack.length > 0) {
    const unclosed = ifStack[ifStack.length - 1];
    fail(unclosed.file, unclosed.line, 'Unterminated IF block (missing ENDC)');
  }

  // Determine ROM size
  let maxBank = 0;
  for (const sec of sections) {
    if (sec.hasRom && sec.size > 0 && sec.bank > maxBank) maxBank = sec.bank;
  }
  const minBanks = options.romBanks || Math.max(2, maxBank + 1);
  let totalBanks = 2;
  while (totalBanks < minBanks) totalBanks *= 2;
  const romSizeCode = Math.round(Math.log2(totalBanks / 2)); // 0=32KB(2 banks), 1=64KB(4 banks), 2=128KB...
  const rom = Buffer.alloc(totalBanks * 0x4000, options.padByte !== undefined ? options.padByte : 0x00);

  // Pass 2: emit all ROM bytes
  for (const item of pass2Items) {
    if (!item.section.hasRom) continue;
    currentSection = item.section;
    currentSection.pc = item.pc;
    const baseFileOffset = item.section.bank * 0x4000 + (item.section.start - (item.section.bank === 0 ? 0x0000 : 0x4000)) + item.offset;
    const prevGlobal = currentGlobalLabel;
    if (item.globalLabel !== undefined) currentGlobalLabel = item.globalLabel;

    const env = makeExprEnv(item.file, item.line, false, item.setSnap || null);
    if (item.kind === 'raw') {
      for (let i = 0; i < item.bytes.length; i++) rom[baseFileOffset + i] = item.bytes[i] & 0xFF;
    } else if (item.kind === 'ds') {
      const fill = item.fillExpr ? (evalExpression(item.fillExpr, env) & 0xFF) : 0x00;
      for (let i = 0; i < item.count; i++) rom[baseFileOffset + i] = fill;
    } else if (item.kind === 'DB' || item.kind === 'DW' || item.kind === 'DL') {
      let off = 0;
      for (const p of item.parts) {
        if (p.type === 'str') {
          for (let i = 0; i < p.value.length; i++) {
            rom[baseFileOffset + off++] = p.value.charCodeAt(i) & 0xFF;
          }
        } else if (p.type === 'bytes') {
          for (const b of p.value) rom[baseFileOffset + off++] = b & 0xFF;
        } else {
          const val = evalExpression(p.value, env);
          if (item.kind === 'DB') {
            if (val < -128 || val > 255) fail(item.file, item.line, `DB value out of 8-bit range: ${val}`);
            rom[baseFileOffset + off++] = val & 0xFF;
          } else if (item.kind === 'DW') {
            if (val < -32768 || val > 65535) fail(item.file, item.line, `DW value out of 16-bit range: ${val}`);
            rom[baseFileOffset + off++] = val & 0xFF;
            rom[baseFileOffset + off++] = (val >> 8) & 0xFF;
          } else {
            rom[baseFileOffset + off++] = val & 0xFF;
            rom[baseFileOffset + off++] = (val >> 8) & 0xFF;
            rom[baseFileOffset + off++] = (val >> 16) & 0xFF;
            rom[baseFileOffset + off++] = (val >> 24) & 0xFF;
          }
        }
      }
    } else if (item.kind === 'inst') {
      const bytes = encodeInstruction(item.mnemonic, item.args, {
        pass: 2,
        pc: item.pc,
        evalExpr: (exprStr) => evalExpression(exprStr, env),
        error: (msg) => fail(item.file, item.line, msg),
      });
      if (bytes.length !== item.expectedSize) {
        fail(item.file, item.line, `Internal error: instruction size mismatch for ${item.mnemonic}`);
      }
      for (let i = 0; i < bytes.length; i++) rom[baseFileOffset + i] = bytes[i] & 0xFF;
    }

    currentGlobalLabel = prevGlobal;
  }

  // Fill DMG Cartridge Header (WITHOUT Nintendo logo data: $0104-$0133 stays 0x00!)
  if (options.fixHeader !== false) {
    for (let i = 0x0104; i <= 0x0133; i++) rom[i] = 0x00;
    const title = (options.title || 'HOMEBREW').toUpperCase().slice(0, 15);
    for (let i = 0x0134; i <= 0x0143; i++) rom[i] = 0x00;
    for (let i = 0; i < title.length; i++) rom[0x0134 + i] = title.charCodeAt(i);
    rom[0x0143] = 0x00; // DMG only (not CGB)
    rom[0x0146] = 0x00; // No SGB
    rom[0x0147] = options.cartType !== undefined ? options.cartType : 0x00;
    rom[0x0148] = romSizeCode;
    rom[0x0149] = options.ramSize !== undefined ? options.ramSize : 0x00;
    rom[0x014A] = 0x01; // Non-Japanese
    rom[0x014B] = 0x00;
    rom[0x014C] = 0x00;

    // Header checksum ($014D)
    let hdrChk = 0;
    for (let i = 0x0134; i <= 0x014C; i++) {
      hdrChk = (hdrChk - rom[i] - 1) & 0xFF;
    }
    rom[0x014D] = hdrChk;

    // Global checksum ($014E-$014F, big-endian)
    rom[0x014E] = 0;
    rom[0x014F] = 0;
    let globChk = 0;
    for (let i = 0; i < rom.length; i++) {
      if (i === 0x014E || i === 0x014F) continue;
      globChk = (globChk + rom[i]) & 0xFFFF;
    }
    rom[0x014E] = (globChk >> 8) & 0xFF;
    rom[0x014F] = globChk & 0xFF;
  }

  // Generate .sym output (labels only)
  const symLines = [];
  for (const [name, info] of symbols.entries()) {
    if (info.kind !== 'label') continue;
    const bankHex = (info.bank || 0).toString(16).toUpperCase().padStart(2, '0');
    const addrHex = (info.value & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
    symLines.push(`${bankHex}:${addrHex} ${name}`);
  }
  symLines.sort();

  return {
    rom,
    sym: symLines.join('\n') + '\n',
    symbols,
    sections,
    headerChecksum: rom[0x014D],
    globalChecksum: (rom[0x014E] << 8) | rom[0x014F],
    totalBanks,
  };
}

module.exports = { assembleFile, AssemblerError };
