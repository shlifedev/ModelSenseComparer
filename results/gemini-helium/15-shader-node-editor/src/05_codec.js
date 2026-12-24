/* =====================================================================
 * 05_codec.js — Lossless JSON Save/Load & Compact Share String (sg1:...)
 *   Pure JS synchronous LZ-like dictionary compression + base64url.
 *   Zero external libraries, works on file:// in all browsers.
 * ===================================================================== */
(function (SGE) {
  'use strict';

  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const B64_INV = new Uint8Array(128);
  B64_INV.fill(255);
  for (let i = 0; i < B64.length; i++) B64_INV[B64.charCodeAt(i)] = i;

  function bytesToB64Url(bytes) {
    let out = '';
    const len = bytes.length;
    for (let i = 0; i < len; i += 3) {
      const b0 = bytes[i];
      const b1 = i + 1 < len ? bytes[i + 1] : 0;
      const b2 = i + 2 < len ? bytes[i + 2] : 0;
      out += B64[b0 >> 2];
      out += B64[((b0 & 3) << 4) | (b1 >> 4)];
      if (i + 1 < len) out += B64[((b1 & 15) << 2) | (b2 >> 6)];
      if (i + 2 < len) out += B64[b2 & 63];
    }
    return out;
  }

  function b64UrlToBytes(str) {
    const clean = str.replace(/[^A-Za-z0-9\-_]/g, '');
    const len = clean.length;
    const outLen = Math.floor((len * 3) / 4);
    const out = new Uint8Array(outLen);
    let p = 0;
    for (let i = 0; i < len; i += 4) {
      const c0 = B64_INV[clean.charCodeAt(i)];
      const c1 = i + 1 < len ? B64_INV[clean.charCodeAt(i + 1)] : 0;
      const c2 = i + 2 < len ? B64_INV[clean.charCodeAt(i + 2)] : 0;
      const c3 = i + 3 < len ? B64_INV[clean.charCodeAt(i + 3)] : 0;
      if (p < outLen) out[p++] = (c0 << 2) | (c1 >> 4);
      if (p < outLen && i + 2 < len) out[p++] = ((c1 & 15) << 4) | (c2 >> 2);
      if (p < outLen && i + 3 < len) out[p++] = ((c2 & 3) << 6) | c3;
    }
    return out.subarray(0, p);
  }

  /**
   * Fast pure-JS LZ77 byte compressor (sliding window 4096, match len 4..258).
   * Format: control byte flags 8 tokens (0=literal byte, 1=backref [len-4 (1B), distHi (4b)|lenHi, distLo (8b)])
   * Simpler & bulletproof:
   *   0xxxxxxx (1 byte): literal run of (x+1) bytes (1..128)
   *   1xxxxxxx yyyyyyyy: backref len=(x>>3)+3 (3..18) or if top 4 bits = 1111, next byte len+19; dist=((x&7)<<8)|y + 1 (1..2048)
   * Actually let's use an even cleaner 2048-window format:
   *   token < 128 : literal run of (token + 1) bytes
   *   token >= 128: let L = (token & 0x0f) + 3 (3..18);
   *                 distHi = (token >> 4) & 0x07 (0..7);
   *                 next byte = distLo (0..255);
   *                 dist = (distHi << 8) | distLo + 1 (1..2048)
   */
  function lzCompress(input) {
    const n = input.length;
    const out = [];
    const head = new Int32Array(8192);
    head.fill(-1);
    const prev = new Int32Array(n);
    prev.fill(-1);

    const hash3 = (i) => ((input[i] * 73856093) ^ (input[i + 1] * 19349663) ^ (input[i + 2] * 83492791)) & 8191;

    let litStart = 0;
    const flushLit = (end) => {
      let p = litStart;
      while (p < end) {
        const chunk = Math.min(128, end - p);
        out.push(chunk - 1);
        for (let k = 0; k < chunk; k++) out.push(input[p + k]);
        p += chunk;
      }
      litStart = end;
    };

    let i = 0;
    while (i < n) {
      let bestLen = 0;
      let bestDist = 0;
      if (i + 3 <= n) {
        const h = hash3(i);
        let cand = head[h];
        let steps = 0;
        while (cand >= 0 && i - cand <= 2048 && steps < 24) {
          let ml = 0;
          const maxL = Math.min(18, n - i);
          while (ml < maxL && input[cand + ml] === input[i + ml]) ml++;
          if (ml > bestLen && ml >= 3) {
            bestLen = ml;
            bestDist = i - cand;
            if (bestLen === 18) break;
          }
          cand = prev[cand];
          steps++;
        }
        prev[i] = head[h];
        head[h] = i;
      }
      if (bestLen >= 4 || (bestLen === 3 && bestDist <= 256)) {
        flushLit(i);
        const d = bestDist - 1;
        out.push(0x80 | ((d >> 8) << 4) | (bestLen - 3));
        out.push(d & 0xff);
        for (let k = 1; k < bestLen; k++) {
          if (i + k + 3 <= n) {
            const hk = hash3(i + k);
            prev[i + k] = head[hk];
            head[hk] = i + k;
          }
        }
        i += bestLen;
        litStart = i;
      } else {
        i++;
      }
    }
    flushLit(n);
    return new Uint8Array(out);
  }

  function lzDecompress(input) {
    const out = [];
    let i = 0;
    const n = input.length;
    while (i < n) {
      const tok = input[i++];
      if (tok < 128) {
        const count = tok + 1;
        if (i + count > n) throw new Error('압축 데이터가 손상되었어요 (literal)');
        for (let k = 0; k < count; k++) out.push(input[i++]);
      } else {
        if (i >= n) throw new Error('압축 데이터가 손상되었어요 (match)');
        const distLo = input[i++];
        const len = (tok & 0x0f) + 3;
        const distHi = (tok >> 4) & 0x07;
        const dist = ((distHi << 8) | distLo) + 1;
        if (dist > out.length) throw new Error('압축 데이터가 손상되었어요 (offset)');
        for (let k = 0; k < len; k++) {
          out.push(out[out.length - dist]);
        }
      }
    }
    return new Uint8Array(out);
  }

  const enc = new TextEncoder();
  const dec = new TextDecoder();

  /**
   * Compact a graph to a smaller JSON-safe tuple structure (strips defaults, uses node type table).
   */
  const NODE_TYPE_LIST = Object.keys(SGE.NODE_DEFS).sort();
  const NODE_TYPE_IDX = {};
  NODE_TYPE_LIST.forEach((t, idx) => { NODE_TYPE_IDX[t] = idx; });

  function compactParams(type, params) {
    const def = SGE.getNodeDef(type);
    if (!def || !params) return null;
    const out = {};
    let has = false;
    for (const k of Object.keys(params)) {
      const pDef = def.params.find((p) => p.id === k);
      const val = params[k];
      if (pDef && JSON.stringify(val) === JSON.stringify(pDef.default)) continue;
      out[k] = typeof val === 'number' ? Math.round(val * 1e6) / 1e6 : val;
      has = true;
    }
    return has ? out : null;
  }

  function compactScope(scope) {
    const nodeIdx = {};
    const nodes = (scope.nodes || []).map((n, i) => {
      nodeIdx[n.id] = i;
      const t = NODE_TYPE_IDX[n.type] !== undefined ? NODE_TYPE_IDX[n.type] : n.type;
      const cp = compactParams(n.type, n.params);
      const rec = [t, Math.round(n.x), Math.round(n.y)];
      if (cp || n.label || n.collapsed || n.showPreview === false) {
        rec.push(cp || 0);
      }
      if (n.label || n.collapsed || n.showPreview === false) {
        rec.push(n.label || '');
      }
      if (n.collapsed || n.showPreview === false) {
        rec.push((n.collapsed ? 1 : 0) | (n.showPreview === false ? 2 : 0));
      }
      return rec;
    });
    const edges = (scope.edges || [])
      .filter((e) => nodeIdx[e.fromNode] !== undefined && nodeIdx[e.toNode] !== undefined)
      .map((e) => [nodeIdx[e.fromNode], e.fromPort, nodeIdx[e.toNode], e.toPort]);
    const comments = (scope.comments || []).map((c) => [
      Math.round(c.x),
      Math.round(c.y),
      Math.round(c.w),
      Math.round(c.h),
      c.title || '',
      c.color || '#3b82f6',
    ]);
    return comments.length ? [nodes, edges, comments] : [nodes, edges];
  }

  function expandScope(packed, idPrefix) {
    const [nodesArr, edgesArr, commentsArr] = packed;
    const nodes = nodesArr.map((rec, i) => {
      const type = typeof rec[0] === 'number' ? NODE_TYPE_LIST[rec[0]] : rec[0];
      const defaults = SGE.getDefaultParams(type);
      const params = rec[3] && typeof rec[3] === 'object' ? Object.assign(defaults, rec[3]) : defaults;
      const flags = rec[5] | 0;
      const nd = {
        id: `${idPrefix}n_${i + 1}`,
        type,
        x: rec[1] || 0,
        y: rec[2] || 0,
        params,
      };
      if (rec[4]) nd.label = rec[4];
      if (flags & 1) nd.collapsed = true;
      if (flags & 2) nd.showPreview = false;
      return nd;
    });
    const edges = (edgesArr || []).map((er, i) => ({
      id: `${idPrefix}e_${i + 1}`,
      fromNode: nodes[er[0]].id,
      fromPort: er[1],
      toNode: nodes[er[2]].id,
      toPort: er[3],
    }));
    const comments = (commentsArr || []).map((cr, i) => ({
      id: `${idPrefix}c_${i + 1}`,
      x: cr[0],
      y: cr[1],
      w: cr[2],
      h: cr[3],
      title: cr[4],
      color: cr[5],
    }));
    return { nodes, edges, comments };
  }

  function encodeShareString(graph) {
    const sgKeys = Object.keys(graph.subgraphs || {});
    const sgPacked = {};
    for (const k of sgKeys) {
      const sg = graph.subgraphs[k];
      sgPacked[k] = {
        i: sg.id,
        n: sg.name,
        ip: sg.inputs,
        op: sg.outputs,
        g: compactScope(sg),
      };
    }
    const payload = {
      v: 1,
      n: graph.name || 'Shader',
      b: graph.blendMode || 'opaque',
      g: compactScope(graph),
    };
    if (sgKeys.length) payload.s = sgPacked;
    const raw = enc.encode(JSON.stringify(payload));
    const comp = lzCompress(raw);
    return 'sg1:' + bytesToB64Url(comp);
  }

  function decodeShareString(str) {
    const s = String(str || '').trim();
    if (!s.startsWith('sg1:')) {
      throw new Error('올바른 공유 문자열 형식이 아니에요 (sg1:... 로 시작해야 함)');
    }
    const bytes = b64UrlToBytes(s.slice(4));
    const raw = lzDecompress(bytes);
    const payload = JSON.parse(dec.decode(raw));
    if (!payload || !payload.g) throw new Error('공유 데이터 구조가 올바르지 않아요');
    const rootScope = expandScope(payload.g, '');
    const subgraphs = {};
    if (payload.s) {
      for (const k of Object.keys(payload.s)) {
        const sp = payload.s[k];
        const sc = expandScope(sp.g, k + '_');
        subgraphs[k] = {
          id: sp.i || k,
          name: sp.n || 'Subgraph',
          isSubgraph: true,
          inputs: sp.ip || [],
          outputs: sp.op || [],
          ...sc,
        };
      }
    }
    const graph = {
      version: 1,
      name: payload.n || '공유된 셰이더',
      blendMode: payload.b || 'opaque',
      ...rootScope,
      subgraphs,
    };
    validateAndRepairGraph(graph);
    SGE.resetIdCounterFromGraph(graph);
    return graph;
  }

  function serializeGraphJSON(graph) {
    return JSON.stringify(graph, null, 2);
  }

  function parseGraphJSON(text) {
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.nodes)) {
      throw new Error('유효한 셰이더 그래프 JSON 파일이 아니에요');
    }
    const graph = SGE.deepClone(obj);
    validateAndRepairGraph(graph);
    SGE.resetIdCounterFromGraph(graph);
    return graph;
  }

  function validateAndRepairGraph(graph) {
    graph.version = 1;
    graph.name = String(graph.name || '셰이더');
    graph.nodes = Array.isArray(graph.nodes) ? graph.nodes : [];
    graph.edges = Array.isArray(graph.edges) ? graph.edges : [];
    graph.comments = Array.isArray(graph.comments) ? graph.comments : [];
    graph.subgraphs = graph.subgraphs && typeof graph.subgraphs === 'object' ? graph.subgraphs : {};

    const cleanScope = (sc) => {
      sc.nodes = (sc.nodes || []).filter((n) => n && n.id && SGE.getNodeDef(n.type));
      const ids = new Set(sc.nodes.map((n) => n.id));
      for (const n of sc.nodes) {
        n.x = Number.isFinite(n.x) ? n.x : 0;
        n.y = Number.isFinite(n.y) ? n.y : 0;
        n.params = Object.assign(SGE.getDefaultParams(n.type), n.params || {});
      }
      sc.edges = (sc.edges || []).filter((e) => e && e.id && ids.has(e.fromNode) && ids.has(e.toNode));
      sc.comments = (sc.comments || []).filter((c) => c && c.id);
    };

    cleanScope(graph);
    for (const sg of Object.values(graph.subgraphs)) {
      sg.isSubgraph = true;
      cleanScope(sg);
    }

    if (!graph.nodes.some((n) => n.type === 'Output')) {
      graph.nodes.push({
        id: SGE.uid('out'),
        type: 'Output',
        x: 680,
        y: 180,
        showPreview: false,
        params: { blendMode: 'opaque', twoSided: false, unlit: false },
      });
    }
    return graph;
  }

  SGE.encodeShareString = encodeShareString;
  SGE.decodeShareString = decodeShareString;
  SGE.serializeGraphJSON = serializeGraphJSON;
  SGE.parseGraphJSON = parseGraphJSON;
  SGE.validateAndRepairGraph = validateAndRepairGraph;
})((window.SGE = window.SGE || {}));
