'use strict';

// Internal semantic type representation for Lumen.
// Every concrete type maps cleanly to a WASM value type and GC reference flag.

const T_INT = Object.freeze({ tag: 'int' });
const T_FLOAT = Object.freeze({ tag: 'float' });
const T_BOOL = Object.freeze({ tag: 'bool' });
const T_STR = Object.freeze({ tag: 'str' });
const T_UNIT = Object.freeze({ tag: 'unit' });
const T_ERROR = Object.freeze({ tag: 'error' });
const T_NEVER = Object.freeze({ tag: 'never' });

function tArray(elem) {
  return { tag: 'array', elem };
}

function tStruct(name, typeArgs = []) {
  return { tag: 'struct', name, typeArgs };
}

function tEnum(name, typeArgs = []) {
  return { tag: 'enum', name, typeArgs };
}

function tFn(params, ret) {
  return { tag: 'fn', params, ret };
}

function tParam(name) {
  return { tag: 'tparam', name };
}

function tVar(id) {
  return { tag: 'tvar', id };
}

function typeKey(t) {
  if (!t) return '?';
  switch (t.tag) {
    case 'int':
    case 'float':
    case 'bool':
    case 'str':
    case 'unit':
    case 'error':
    case 'never':
      return t.tag;
    case 'array':
      return `[${typeKey(t.elem)}]`;
    case 'struct':
    case 'enum':
      return t.typeArgs.length > 0
        ? `${t.name}<${t.typeArgs.map(typeKey).join(',')}>`
        : t.name;
    case 'fn':
      return `fn(${t.params.map(typeKey).join(',')})->${typeKey(t.ret)}`;
    case 'tparam':
      return `'${t.name}`;
    case 'tvar':
      return `?${t.id}`;
    default:
      return String(t.tag);
  }
}

function typeToString(t) {
  if (!t) return '?';
  switch (t.tag) {
    case 'int':
    case 'float':
    case 'bool':
    case 'str':
      return t.tag;
    case 'unit':
      return '()';
    case 'error':
      return '<error>';
    case 'never':
      return '!';
    case 'array':
      return `[${typeToString(t.elem)}]`;
    case 'struct':
    case 'enum':
      return t.typeArgs.length > 0
        ? `${t.name}<${t.typeArgs.map(typeToString).join(', ')}>`
        : t.name;
    case 'fn':
      return `fn(${t.params.map(typeToString).join(', ')}) -> ${typeToString(t.ret)}`;
    case 'tparam':
      return t.name;
    case 'tvar':
      return `_`;
    default:
      return '?';
  }
}

function mangleType(t) {
  return typeKey(t)
    .replace(/</g, '__lt__')
    .replace(/>/g, '__gt__')
    .replace(/\[/g, '__arr__')
    .replace(/\]/g, '')
    .replace(/,/g, '__c__')
    .replace(/->/g, '__to__')
    .replace(/\(/g, '__lp__')
    .replace(/\)/g, '__rp__')
    .replace(/[^a-zA-Z0-9_]/g, '_');
}

function isRefType(t) {
  if (!t) return false;
  return t.tag === 'str' || t.tag === 'array' || t.tag === 'struct' || t.tag === 'enum' || t.tag === 'fn';
}

function wasmTypeOf(t) {
  if (!t || t.tag === 'unit' || t.tag === 'never') return null;
  if (t.tag === 'float') return 'f64';
  return 'i32';
}

function byteSizeOf(t) {
  if (!t || t.tag === 'unit' || t.tag === 'never') return 0;
  if (t.tag === 'float') return 8;
  return 4;
}

function typesEqual(a, b) {
  if (!a || !b) return false;
  if (a.tag !== b.tag) return false;
  switch (a.tag) {
    case 'int':
    case 'float':
    case 'bool':
    case 'str':
    case 'unit':
    case 'error':
    case 'never':
      return true;
    case 'array':
      return typesEqual(a.elem, b.elem);
    case 'struct':
    case 'enum':
      if (a.name !== b.name || a.typeArgs.length !== b.typeArgs.length) return false;
      for (let i = 0; i < a.typeArgs.length; i++) {
        if (!typesEqual(a.typeArgs[i], b.typeArgs[i])) return false;
      }
      return true;
    case 'fn':
      if (a.params.length !== b.params.length) return false;
      for (let i = 0; i < a.params.length; i++) {
        if (!typesEqual(a.params[i], b.params[i])) return false;
      }
      return typesEqual(a.ret, b.ret);
    case 'tparam':
      return a.name === b.name;
    case 'tvar':
      return a.id === b.id;
    default:
      return false;
  }
}

function substType(t, mapping) {
  if (!t || !mapping || mapping.size === 0) return t;
  switch (t.tag) {
    case 'tparam':
      return mapping.has(t.name) ? mapping.get(t.name) : t;
    case 'array':
      return tArray(substType(t.elem, mapping));
    case 'struct':
      return t.typeArgs.length ? tStruct(t.name, t.typeArgs.map((a) => substType(a, mapping))) : t;
    case 'enum':
      return t.typeArgs.length ? tEnum(t.name, t.typeArgs.map((a) => substType(a, mapping))) : t;
    case 'fn':
      return tFn(t.params.map((p) => substType(p, mapping)), substType(t.ret, mapping));
    default:
      return t;
  }
}

function containsTParam(t) {
  if (!t) return false;
  if (t.tag === 'tparam' || t.tag === 'tvar') return true;
  if (t.tag === 'array') return containsTParam(t.elem);
  if (t.tag === 'struct' || t.tag === 'enum') return t.typeArgs.some(containsTParam);
  if (t.tag === 'fn') return t.params.some(containsTParam) || containsTParam(t.ret);
  return false;
}

module.exports = {
  T_INT,
  T_FLOAT,
  T_BOOL,
  T_STR,
  T_UNIT,
  T_ERROR,
  T_NEVER,
  tArray,
  tStruct,
  tEnum,
  tFn,
  tParam,
  tVar,
  typeKey,
  typeToString,
  mangleType,
  isRefType,
  wasmTypeOf,
  byteSizeOf,
  typesEqual,
  substType,
  containsTParam,
};
