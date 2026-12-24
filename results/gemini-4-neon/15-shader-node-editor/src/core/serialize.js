// Lossless JSON Save/Load and Compact Short Share String (SG1:...)
// Uses pure-JS deterministic LZ77 compression + Base64URL encoding so it works
// synchronously offline on file:// with zero external dependencies.

import { deepClone } from './graph.js';

const SHARE_PREFIX = 'SG1:';

// --- Compact Schema Minifier (lossless for graph & GLSL semantics) ---
function packScope(scope) {
  return [
    (scope.nodes || []).map(n => {
      const row = [n.id, n.type, Math.round(n.x), Math.round(n.y)];
      const hasP = n.params && Object.keys(n.params).length > 0;
      const hasI = n.inputs && Object.keys(n.inputs).length > 0;
      const hasL = !!n.label;
      if (hasP || hasI || hasL) row.push(hasP ? n.params : 0);
      if (hasI || hasL) row.push(hasI ? n.inputs : 0);
      if (hasL) row.push(n.label);
      return row;
    }),
    (scope.edges || []).map(e => [e.id, e.fromNode, e.fromPort, e.toNode, e.toPort]),
    (scope.comments || []).map(c => [c.id, Math.round(c.x), Math.round(c.y), Math.round(c.w), Math.round(c.h), c.title, c.color]),
  ];
}

function unpackScope(arr) {
  const [nodesArr, edgesArr, commentsArr] = arr;
  return {
    nodes: (nodesArr || []).map(r => {
      const n = {
        id: r[0],
        type: r[1],
        x: r[2],
        y: r[3],
        params: r[4] && typeof r[4] === 'object' ? r[4] : {},
        inputs: r[5] && typeof r[5] === 'object' ? r[5] : {},
      };
      if (r[6]) n.label = r[6];
      return n;
    }),
    edges: (edgesArr || []).map(r => ({
      id: r[0],
      fromNode: r[1],
      fromPort: r[2],
      toNode: r[3],
      toPort: r[4],
    })),
    comments: (commentsArr || []).map(r => ({
      id: r[0],
      x: r[1],
      y: r[2],
      w: r[3],
      h: r[4],
      title: r[5],
      color: r[6],
    })),
  };
}

function packDoc(doc) {
  const sgs = {};
  for (const [k, sg] of Object.entries(doc.subgraphs || {})) {
    sgs[k] = [sg.id, sg.name, sg.inputs, sg.outputs, packScope(sg)];
  }
  return [doc.version || 1, doc.name || 'Shader', doc.nextId || 1, packScope(doc), sgs];
}

function unpackDoc(packed) {
  const [version, name, nextId, mainScope, sgsRaw] = packed;
  const scope = unpackScope(mainScope);
  const subgraphs = {};
  for (const [k, arr] of Object.entries(sgsRaw || {})) {
    const sgScope = unpackScope(arr[4]);
    subgraphs[k] = {
      id: arr[0],
      name: arr[1],
      inputs: arr[2] || [],
      outputs: arr[3] || [],
      ...sgScope,
    };
  }
  return {
    version: version || 1,
    name: name || 'Shader',
    nextId: nextId || 1,
    ...scope,
    subgraphs,
  };
}

// --- Pure-JS Byte-Oriented LZ77 Compressor (fast, tiny, 100% lossless) ---
// Format: sequence of tokens. Control byte bitmask of 8 items:
//   bit=0 -> 1 literal byte
//   bit=1 -> 2 bytes backreference: high 4 bits = (length - 3) [3..18], low 12 bits = (offset - 1) [1..4096]
function lzCompress(input) {
  const len = input.length;
  const out = [];
  let i = 0;
  while (i < len) {
    const flagIdx = out.length;
    out.push(0);
    let flags = 0;
    for (let bit = 0; bit < 8 && i < len; bit++) {
      let bestLen = 0;
      let bestDist = 0;
      const maxDist = Math.min(i, 4096);
      const maxMatch = Math.min(18, len - i);
      if (maxMatch >= 3) {
        const b0 = input[i];
        const b1 = input[i + 1];
        const b2 = input[i + 2];
        for (let d = 1; d <= maxDist; d++) {
          const p = i - d;
          if (input[p] === b0 && input[p + 1] === b1 && input[p + 2] === b2) {
            let m = 3;
            while (m < maxMatch && input[p + m] === input[i + m]) m++;
            if (m > bestLen) {
              bestLen = m;
              bestDist = d;
              if (m === maxMatch) break;
            }
          }
        }
      }
      if (bestLen >= 3) {
        flags |= (1 << bit);
        const distCode = bestDist - 1;
        const lenCode = bestLen - 3;
        out.push(((lenCode & 0x0f) << 4) | ((distCode >> 8) & 0x0f));
        out.push(distCode & 0xff);
        i += bestLen;
      } else {
        out.push(input[i++]);
      }
    }
    out[flagIdx] = flags;
  }
  return new Uint8Array(out);
}

function lzDecompress(data) {
  const out = [];
  let i = 0;
  const len = data.length;
  while (i < len) {
    const flags = data[i++];
    for (let bit = 0; bit < 8 && i < len; bit++) {
      if (flags & (1 << bit)) {
        if (i + 1 >= len) throw new Error('잘못된 압축 스트림입니다.');
        const hi = data[i++];
        const lo = data[i++];
        const matchLen = ((hi >> 4) & 0x0f) + 3;
        const dist = (((hi & 0x0f) << 8) | lo) + 1;
        if (dist > out.length) throw new Error('손상된 공유 문자열입니다.');
        const start = out.length - dist;
        for (let k = 0; k < matchLen; k++) {
          out.push(out[start + k]);
        }
      } else {
        out.push(data[i++]);
      }
    }
  }
  return new Uint8Array(out);
}

function bytesToBase64Url(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function encodeShareString(doc) {
  const packed = JSON.stringify(packDoc(doc));
  const utf8 = new TextEncoder().encode(packed);
  const compressed = lzCompress(utf8);
  return SHARE_PREFIX + bytesToBase64Url(compressed);
}

export function decodeShareString(str) {
  const trimmed = String(str || '').trim();
  // Allow full URL hash or raw SG1:... string
  let payload = trimmed;
  const hashIdx = trimmed.indexOf('#g=');
  if (hashIdx !== -1) payload = trimmed.slice(hashIdx + 3);
  if (!payload.startsWith(SHARE_PREFIX)) {
    throw new Error('지원하지 않는 공유 문자열 형식입니다 (SG1: 로 시작해야 해요).');
  }
  const bytes = base64UrlToBytes(payload.slice(SHARE_PREFIX.length));
  const utf8 = lzDecompress(bytes);
  const json = new TextDecoder().decode(utf8);
  const parsed = JSON.parse(json);
  return validateLoadedDoc(unpackDoc(parsed));
}

export function serializeDocJSON(doc) {
  return JSON.stringify(doc, null, 2);
}

export function parseDocJSON(text) {
  const obj = JSON.parse(text);
  return validateLoadedDoc(obj);
}

export function validateLoadedDoc(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
    throw new Error('올바른 셰이더 그래프 문서가 아닙니다.');
  }
  const doc = deepClone(raw);
  doc.version = doc.version || 1;
  doc.name = String(doc.name || 'Imported Shader');
  doc.comments = Array.isArray(doc.comments) ? doc.comments : [];
  doc.subgraphs = doc.subgraphs && typeof doc.subgraphs === 'object' ? doc.subgraphs : {};

  // Ensure nextId is strictly greater than any existing numeric suffix
  let maxId = Number(doc.nextId) || 1;
  const scan = (id) => {
    const m = String(id || '').match(/(\d+)$/);
    if (m) maxId = Math.max(maxId, parseInt(m[1], 10) + 1);
  };
  for (const n of doc.nodes) scan(n.id);
  for (const e of doc.edges) scan(e.id);
  for (const c of doc.comments) scan(c.id);
  for (const sg of Object.values(doc.subgraphs)) {
    scan(sg.id);
    for (const n of sg.nodes || []) scan(n.id);
    for (const e of sg.edges || []) scan(e.id);
  }
  doc.nextId = maxId;
  return doc;
}
