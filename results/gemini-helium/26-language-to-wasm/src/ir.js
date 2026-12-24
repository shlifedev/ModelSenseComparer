'use strict';

const { typeToString } = require('./types');

// Structured three-address IR preserving source lines for cross-highlighting
// and cleanly supporting constFold, inline, dce, and licm.

function printIr(ir) {
  const lines = [];
  let lineIdx = 0;

  function emit(text, sourceLine) {
    lines.push({ text, sourceLine: sourceLine || 0, irLine: lineIdx++ });
  }

  function fmtVal(v) {
    if (!v) return '()';
    switch (v.kind) {
      case 'int': return String(v.val);
      case 'float': return Object.is(v.val, -0) ? '-0.0' : (Number.isInteger(v.val) ? `${v.val}.0` : String(v.val));
      case 'bool': return String(v.val);
      case 'str': return JSON.stringify(v.val);
      case 'unit': return '()';
      case 'var': return v.name;
      case 'global': return `@${v.name}`;
      default: return String(v.kind);
    }
  }

  function fmtInstr(ins, depth) {
    const pad = '  '.repeat(depth);
    switch (ins.op) {
      case 'assign':
        emit(`${pad}${ins.dst} = ${fmtVal(ins.src)}`, ins.line);
        break;
      case 'global_set':
        emit(`${pad}@${ins.name} = ${fmtVal(ins.src)}`, ins.line);
        break;
      case 'global_get':
        emit(`${pad}${ins.dst} = global_get @${ins.name}`, ins.line);
        break;
      case 'binop':
        emit(`${pad}${ins.dst} = ${ins.binop} ${fmtVal(ins.left)}, ${fmtVal(ins.right)}`, ins.line);
        break;
      case 'unop':
        emit(`${pad}${ins.dst} = ${ins.unop} ${fmtVal(ins.src)}`, ins.line);
        break;
      case 'cast':
        emit(`${pad}${ins.dst} = cast(${ins.from} -> ${ins.to}) ${fmtVal(ins.src)}`, ins.line);
        break;
      case 'call': {
        const dst = ins.dst ? `${ins.dst} = ` : '';
        emit(`${pad}${dst}call ${ins.callee}(${ins.args.map(fmtVal).join(', ')})`, ins.line);
        break;
      }
      case 'call_indirect': {
        const dst = ins.dst ? `${ins.dst} = ` : '';
        emit(`${pad}${dst}call_indirect ${fmtVal(ins.callee)}(${ins.args.map(fmtVal).join(', ')})`, ins.line);
        break;
      }
      case 'call_import': {
        const dst = ins.dst ? `${ins.dst} = ` : '';
        emit(`${pad}${dst}call_import ${ins.callee}(${ins.args.map(fmtVal).join(', ')})`, ins.line);
        break;
      }
      case 'builtin': {
        const dst = ins.dst ? `${ins.dst} = ` : '';
        emit(`${pad}${dst}builtin.${ins.name}(${ins.args.map(fmtVal).join(', ')})`, ins.line);
        break;
      }
      case 'struct_new':
        emit(`${pad}${ins.dst} = struct_new ${ins.typeKey}`, ins.line);
        break;
      case 'field_get':
        emit(`${pad}${ins.dst} = field_get ${fmtVal(ins.obj)}.${ins.fieldName} [@${ins.offset}]`, ins.line);
        break;
      case 'field_set':
        emit(`${pad}field_set ${fmtVal(ins.obj)}.${ins.fieldName} [@${ins.offset}] = ${fmtVal(ins.val)}`, ins.line);
        break;
      case 'enum_new':
        emit(`${pad}${ins.dst} = enum_new ${ins.typeKey}::${ins.variantName} (tag=${ins.tag})`, ins.line);
        break;
      case 'enum_tag':
        emit(`${pad}${ins.dst} = enum_tag ${fmtVal(ins.obj)}`, ins.line);
        break;
      case 'enum_field_get':
        emit(`${pad}${ins.dst} = enum_field_get ${fmtVal(ins.obj)}[@${ins.offset}]`, ins.line);
        break;
      case 'enum_field_set':
        emit(`${pad}enum_field_set ${fmtVal(ins.obj)}[@${ins.offset}] = ${fmtVal(ins.val)}`, ins.line);
        break;
      case 'cell_new':
        emit(`${pad}${ins.dst} = cell_new(${ins.isRef ? 'ref' : ins.valType}) ${fmtVal(ins.val)}`, ins.line);
        break;
      case 'cell_get':
        emit(`${pad}${ins.dst} = cell_get ${fmtVal(ins.cell)}`, ins.line);
        break;
      case 'cell_set':
        emit(`${pad}cell_set ${fmtVal(ins.cell)} = ${fmtVal(ins.val)}`, ins.line);
        break;
      case 'closure_new':
        emit(`${pad}${ins.dst} = closure_new ${ins.fnName} env=${fmtVal(ins.env)}`, ins.line);
        break;
      case 'arr_new':
        emit(`${pad}${ins.dst} = arr_new(${ins.elemType}, cap=${fmtVal(ins.cap)})`, ins.line);
        break;
      case 'arr_len':
        emit(`${pad}${ins.dst} = arr_len ${fmtVal(ins.arr)}`, ins.line);
        break;
      case 'arr_get':
        emit(`${pad}${ins.dst} = arr_get ${fmtVal(ins.arr)}[${fmtVal(ins.idx)}]`, ins.line);
        break;
      case 'arr_set':
        emit(`${pad}arr_set ${fmtVal(ins.arr)}[${fmtVal(ins.idx)}] = ${fmtVal(ins.val)}`, ins.line);
        break;
      case 'arr_push':
        emit(`${pad}arr_push ${fmtVal(ins.arr)}, ${fmtVal(ins.val)}`, ins.line);
        break;
      case 'arr_pop':
        emit(`${pad}${ins.dst} = arr_pop ${fmtVal(ins.arr)}`, ins.line);
        break;
      case 'arr_swap_remove':
        emit(`${pad}${ins.dst} = arr_swap_remove ${fmtVal(ins.arr)}, ${fmtVal(ins.idx)}`, ins.line);
        break;
      case 'arr_clear':
        emit(`${pad}arr_clear ${fmtVal(ins.arr)}`, ins.line);
        break;
      case 'arr_reserve':
        emit(`${pad}arr_reserve ${fmtVal(ins.arr)}, ${fmtVal(ins.cap)}`, ins.line);
        break;
      case 'if':
        emit(`${pad}if ${fmtVal(ins.cond)} {`, ins.line);
        for (const s of ins.thenBody) fmtInstr(s, depth + 1);
        if (ins.elseBody && ins.elseBody.length > 0) {
          emit(`${pad}} else {`, ins.line);
          for (const s of ins.elseBody) fmtInstr(s, depth + 1);
        }
        emit(`${pad}}`, ins.line);
        break;
      case 'loop':
        emit(`${pad}loop {`, ins.line);
        for (const s of ins.body) fmtInstr(s, depth + 1);
        emit(`${pad}}`, ins.line);
        break;
      case 'block':
        emit(`${pad}block ${ins.label || ''} {`, ins.line);
        for (const s of ins.body) fmtInstr(s, depth + 1);
        emit(`${pad}}`, ins.line);
        break;
      case 'br_block':
        emit(`${pad}br_block ${ins.label}`, ins.line);
        break;
      case 'break':
        emit(`${pad}break`, ins.line);
        break;
      case 'continue':
        emit(`${pad}continue`, ins.line);
        break;
      case 'return':
        emit(`${pad}return ${ins.val ? fmtVal(ins.val) : ''}`.trimEnd(), ins.line);
        break;
      case 'nop':
        break;
      default:
        emit(`${pad}${ins.op}`, ins.line);
    }
  }

  for (const g of ir.globals) {
    emit(`global @${g.name}: ${typeToString(g.type)}`, g.line);
  }
  for (const fn of ir.funcs) {
    const ps = fn.params.map((p) => `${p.name}: ${typeToString(p.type)}`).join(', ');
    const exp = fn.exported ? 'export ' : '';
    const clo = fn.isClosure ? ' [closure]' : '';
    emit(`${exp}fn ${fn.name}(${ps}) -> ${typeToString(fn.ret)}${clo} {`, fn.line);
    for (const s of fn.body) fmtInstr(s, 1);
    emit('}', fn.line);
  }

  return lines;
}

function countIrInstructions(ir) {
  let count = 0;
  function walk(list) {
    for (const ins of list) {
      if (!ins || ins.op === 'nop') continue;
      count++;
      if (ins.op === 'if') {
        walk(ins.thenBody);
        if (ins.elseBody) walk(ins.elseBody);
      } else if (ins.op === 'loop' || ins.op === 'block') {
        walk(ins.body);
      }
    }
  }
  for (const fn of ir.funcs) walk(fn.body);
  return count;
}

module.exports = { printIr, countIrInstructions };
