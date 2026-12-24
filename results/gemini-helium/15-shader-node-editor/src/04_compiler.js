/* =====================================================================
 * 04_compiler.js — Graph -> GLSL ES 3.00 compiler
 *   • Dead-node elimination (backward reachability from Output)
 *   • Semantic CSE deduplication (shared expressions emitted once)
 *   • Recursive Subgraph inlining
 *   • Bidirectional line <-> node source maps
 *   • Per-node live preview GLSL generation
 *   • Compile error log -> offending node attribution
 * ===================================================================== */
(function (SGE) {
  'use strict';

  const { convertExpr, fmtDefault, getNodeDef, getNodePorts, collectHelperCode } = SGE;

  function buildIncomingMap(scope) {
    const map = new Map();
    for (const e of scope.edges || []) {
      map.set(e.toNode + ':' + e.toPort, e);
    }
    return map;
  }

  function stableParamsKey(params) {
    if (!params) return '';
    const keys = Object.keys(params).sort();
    return keys
      .map((k) => {
        const v = params[k];
        if (typeof v === 'number') return k + ':' + SGE.fmtFloat(v);
        return k + ':' + JSON.stringify(v);
      })
      .join('|');
  }

  function sanitizeIdent(s) {
    return String(s || 'n')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^(\d)/, 'n_$1');
  }

  function defaultInputExpr(portDef, ctx) {
    if (portDef.defaultSource === 'uv') return 'vUv';
    if (portDef.defaultSource === 'normal') {
      return ctx.mode === 'thumb' ? 'normalize(vec3(vUv * 2.0 - 1.0, 1.0))' : 'normalize(vWorldNormal)';
    }
    if (portDef.defaultSource === 'view') {
      return ctx.mode === 'thumb' ? 'vec3(0.0, 0.0, 1.0)' : 'normalize(uCamPos - vWorldPos)';
    }
    if (portDef.defaultSource === 'lightDir') {
      return ctx.mode === 'thumb' ? 'normalize(vec3(0.6, 0.7, 0.5))' : 'normalize(uLightDir)';
    }
    return fmtDefault(portDef.type, portDef.default);
  }

  /**
   * Core expression builder emitting ordered GLSL statements with CSE and source attribution.
   */
  function createEmitter(rootGraph, stage, mode) {
    const helpers = new Set();
    const statements = []; // { code, nodeIds: string[], cseMerged?: boolean }
    const cseMap = new Map(); // canonicalKey -> { outputs: {portId: {expr, type}}, stmtIndices: number[], ownerNodes: Set<string>, isTime: boolean }
    const usedNodeIds = new Set();
    const dedupedPairs = []; // { mergedFrom: id, keptAs: id }
    const nameCounts = {};

    const nextVar = (prefix) => {
      const p = sanitizeIdent(prefix);
      const idx = nameCounts[p] || 0;
      nameCounts[p] = idx + 1;
      return `${p}_${idx}`;
    };

    const ctx = { stage, mode };

    /**
     * Evaluate a node output inside `scope`.
     * `sgInputs`: optional map { portId: { expr, type, key } } when inside an inlined subgraph.
     * `ownerStack`: array of enclosing subgraph instance nodeIds (so inner statements map back cleanly).
     */
    function evalNode(scope, incoming, nodeId, sgInputs, ownerStack, visiting) {
      const node = scope.nodes.find((n) => n.id === nodeId);
      if (!node) return null;

      const visitKey = ownerStack.join('/') + '::' + nodeId;
      if (visiting.has(visitKey)) return null; // safety against corrupt cycles
      visiting.add(visitKey);

      const def = getNodeDef(node.type);
      if (!def) {
        visiting.delete(visitKey);
        return null;
      }

      const attrIds = ownerStack.length ? [...ownerStack, nodeId] : [nodeId];
      for (const id of attrIds) usedNodeIds.add(id);

      // Subgraph Input node simply returns the bound outer input expression
      if (node.type === 'SubgraphInput') {
        const pid = (node.params && node.params.portId) || '';
        const bound = sgInputs && sgInputs[pid];
        const pt = (node.params && node.params.portType) || 'float';
        visiting.delete(visitKey);
        if (bound) {
          return {
            outputs: { out: { expr: bound.expr, type: bound.type, key: bound.key } },
            isTime: !!bound.isTime,
          };
        }
        const fallback = fmtDefault(pt, pt === 'float' ? 0 : [0, 0, 0, 1]);
        return {
          outputs: { out: { expr: fallback, type: pt, key: 'sgi:' + fallback } },
          isTime: false,
        };
      }

      // Subgraph instance node: inline inner subgraph
      if (node.type === 'Subgraph') {
        const sgId = node.params && node.params.subgraphId;
        const sg = rootGraph.subgraphs && rootGraph.subgraphs[sgId];
        if (!sg) {
          visiting.delete(visitKey);
          return null;
        }
        // Guard against recursive subgraph inclusion
        if (ownerStack.length > 6) {
          visiting.delete(visitKey);
          return null;
        }
        const ports = getNodePorts(node, rootGraph);
        const boundInputs = {};
        const keyParts = [];
        let anyTime = false;
        for (const inp of ports.inputs) {
          const edge = incoming.get(node.id + ':' + inp.id);
          if (edge) {
            const srcRes = evalNode(scope, incoming, edge.fromNode, sgInputs, ownerStack, visiting);
            const srcOut = srcRes && srcRes.outputs[edge.fromPort];
            if (srcOut) {
              const expr = convertExpr(srcOut.expr, srcOut.type, inp.type);
              boundInputs[inp.id] = { expr, type: inp.type, key: `c(${srcOut.key}->${inp.type})` };
              keyParts.push(inp.id + '=' + boundInputs[inp.id].key);
              if (srcRes.isTime) anyTime = true;
              continue;
            }
          }
          const d = defaultInputExpr(inp, ctx);
          boundInputs[inp.id] = { expr: d, type: inp.type, key: 'd:' + d };
          keyParts.push(inp.id + '=' + d);
        }

        const sgIncoming = buildIncomingMap(sg);
        const outs = {};
        for (const outDef of sg.outputs || []) {
          const outNode = (sg.nodes || []).find((n) => n.type === 'SubgraphOutput' && n.params && n.params.portId === outDef.id);
          if (outNode) {
            const edge = sgIncoming.get(outNode.id + ':in');
            if (edge) {
              const innerRes = evalNode(sg, sgIncoming, edge.fromNode, boundInputs, [...ownerStack, node.id], visiting);
              const innerOut = innerRes && innerRes.outputs[edge.fromPort];
              if (innerOut) {
                outs[outDef.id] = {
                  expr: convertExpr(innerOut.expr, innerOut.type, outDef.type),
                  type: outDef.type,
                  key: `sg(${sg.id}:${outDef.id}:${innerOut.key})`,
                };
                if (innerRes.isTime) anyTime = true;
                usedNodeIds.add(outNode.id);
                continue;
              }
            }
          }
          const fb = fmtDefault(outDef.type, outDef.type === 'float' ? 0 : [0, 0, 0, 1]);
          outs[outDef.id] = { expr: fb, type: outDef.type, key: 'fb:' + fb };
        }
        visiting.delete(visitKey);
        return { outputs: outs, isTime: anyTime };
      }

      // Standard node: evaluate inputs first
      const ports = getNodePorts(node, rootGraph);
      const rawInTypes = {};
      const resolvedRaw = {};
      const inKeys = [];
      let isTime = !!def.timeDependent;

      for (const inp of ports.inputs) {
        const edge = incoming.get(node.id + ':' + inp.id);
        if (edge) {
          const srcRes = evalNode(scope, incoming, edge.fromNode, sgInputs, ownerStack, visiting);
          const srcOut = srcRes && srcRes.outputs[edge.fromPort];
          if (srcOut) {
            resolvedRaw[inp.id] = srcOut;
            rawInTypes[inp.id] = srcOut.type;
            if (srcRes.isTime) isTime = true;
            continue;
          }
        }
        const dExpr = defaultInputExpr(inp, ctx);
        resolvedRaw[inp.id] = { expr: dExpr, type: inp.type, key: `def:${inp.type}:${dExpr}` };
        rawInTypes[inp.id] = inp.type;
      }

      // Dynamic output type resolution (e.g. Add(vec3, float) -> vec3)
      const dynTypes = def.resolveTypes ? def.resolveTypes(rawInTypes, node.params || {}) : null;
      const ins = {};
      for (const inp of ports.inputs) {
        const targetType = (dynTypes && dynTypes[inp.id]) || inp.type;
        const src = resolvedRaw[inp.id];
        ins[inp.id] = convertExpr(src.expr, src.type, targetType);
        inKeys.push(`${inp.id}:${targetType}:${src.key}`);
      }

      // Canonical CSE key
      const canonicalKey = `${stage}|${mode}|${node.type}|${stableParamsKey(node.params)}|${inKeys.join(',')}`;

      // Do not CSE CustomGLSL with empty/broken expressions? Actually safe to CSE identical pure exprs too!
      const hit = cseMap.get(canonicalKey);
      if (hit) {
        // Only count as CSE deduplication when a *different* node shares an existing computation!
        const isDifferentNode = !hit.ownerNodes.has(nodeId);
        const primaryOwner = [...hit.ownerNodes][0];
        if (isDifferentNode && primaryOwner && primaryOwner !== nodeId) {
          dedupedPairs.push({ merged: nodeId, into: primaryOwner });
          for (const id of attrIds) hit.ownerNodes.add(id);
          for (const si of hit.stmtIndices) {
            const st = statements[si];
            for (const id of attrIds) {
              if (!st.nodeIds.includes(id)) st.nodeIds.push(id);
            }
            st.cseMerged = true;
          }
        }
        visiting.delete(visitKey);
        return { outputs: hit.outputs, isTime: hit.isTime };
      }

      for (const h of def.helpers) {
        if (ctx.stage === 'vert' && h === 'normalFromHeight') continue;
        helpers.add(h);
      }

      const varName = nextVar(def.shortTitle || node.type);
      const emitted = def.emit({
        id: node.id,
        varName,
        ins,
        params: node.params || {},
        ctx,
      });

      const stmtIndices = [];
      if (emitted._pre) {
        stmtIndices.push(statements.length);
        statements.push({ code: emitted._pre, nodeIds: [...attrIds], label: node.id });
      }

      const outputs = {};
      const shouldInlineTrivial =
        ports.outputs.length === 1 &&
        (node.type === 'Float' || node.type === 'UV' || node.type === 'WorldNormal' || node.type === 'ViewDirection' || node.type === 'WorldPosition' || node.type === 'LocalPosition' || node.type === 'LightDirection');

      // Even trivial source nodes get a variable if referenced? No — emitting readable vars for non-trivial nodes
      // while still tracking UV/Float directly keeps GLSL super clean AND lets users click `uv_0` or `float_0` lines!
      for (const outDef of ports.outputs) {
        const outType = (dynTypes && dynTypes[outDef.id]) || outDef.type;
        const rawExpr = emitted[outDef.id];
        if (rawExpr === undefined) continue;
        const vName = ports.outputs.length === 1 ? varName : `${varName}_${sanitizeIdent(outDef.id)}`;
        const code = `${outType} ${vName} = ${rawExpr};`;
        const idx = statements.length;
        statements.push({ code, nodeIds: [...attrIds], label: node.id, cseMerged: false, trivial: shouldInlineTrivial });
        stmtIndices.push(idx);
        outputs[outDef.id] = { expr: vName, type: outType, key: `${canonicalKey}#${outDef.id}` };
      }

      const entry = {
        outputs,
        stmtIndices,
        ownerNodes: new Set(attrIds),
        isTime,
      };
      cseMap.set(canonicalKey, entry);
      visiting.delete(visitKey);
      return { outputs, isTime };
    }

    return {
      evalNode,
      helpers,
      statements,
      usedNodeIds,
      dedupedPairs,
      ctx,
    };
  }

  /**
   * Build GLSL source string while tracking exact 1-based line -> nodeIds map and nodeId -> line[] map.
   */
  function assembleWithSourceMap(parts) {
    const lines = [];
    const lineToNodes = {};
    const nodeToLines = {};

    const addLine = (text, nodeIds) => {
      const lineNo = lines.length + 1;
      lines.push(text);
      if (nodeIds && nodeIds.length) {
        lineToNodes[lineNo] = nodeIds.slice();
        for (const nid of nodeIds) {
          if (!nodeToLines[nid]) nodeToLines[nid] = [];
          nodeToLines[nid].push(lineNo);
        }
      }
    };

    for (const part of parts) {
      const subLines = String(part.text).split('\n');
      for (const sl of subLines) {
        addLine(sl, part.nodeIds || null);
      }
    }

    return {
      code: lines.join('\n'),
      lineCount: lines.length,
      lineToNodes,
      nodeToLines,
    };
  }

  /**
   * Format statements nicely with concise CSE annotation comments.
   */
  function filterUsedHelpers(helperSet, statements, extraText) {
    const corpus = statements.map((s) => s.code).join('\n') + '\n' + (extraText || '');
    const fnMap = {
      hash21: 'sge_hash21',
      hash22: 'sge_hash22',
      valueNoise: 'sge_valueNoise',
      gradNoise: 'sge_gradNoise',
      simplexNoise: 'sge_simplexNoise',
      fbm: 'sge_fbm',
      voronoi: 'sge_voronoi',
      worley: 'sge_worleyEdge',
      hsv: 'sge_hsv2rgb|sge_rgb2hsv',
      rotate2d: 'sge_rotateUV',
      normalFromHeight: 'sge_normalFromHeight',
      blend: 'sge_blend',
      aces: 'sge_aces',
    };
    const out = new Set();
    helperSet.forEach((h) => {
      const pat = fnMap[h];
      if (!pat || new RegExp(pat).test(corpus)) out.add(h);
    });
    return out;
  }

  function formatStatements(statements) {
    return statements.map((st) => {
      const comment = st.cseMerged && st.nodeIds.length > 1 ? ` // 중복 계산 병합 (${st.nodeIds.length}개 노드)` : '';
      return {
        text: '  ' + st.code + comment,
        nodeIds: st.nodeIds,
      };
    });
  }

  /**
   * Compile the entire root graph into readable GLSL ES 3.00 Vertex + Fragment shaders.
   */
  function compileGraph(rootGraph) {
    const outputNode = (rootGraph.nodes || []).find((n) => n.type === 'Output');
    if (!outputNode) {
      return {
        ok: false,
        error: 'Output 노드가 없어요',
        vert: '',
        frag: '',
        vertMap: { lineToNodes: {}, nodeToLines: {} },
        fragMap: { lineToNodes: {}, nodeToLines: {} },
        usedNodeIds: new Set(),
        unusedNodeIds: new Set(),
        dedupedCount: 0,
        blendMode: 'opaque',
        twoSided: false,
        unlit: false,
      };
    }

    const incoming = buildIncomingMap(rootGraph);
    const outParams = outputNode.params || {};
    const blendMode = outParams.blendMode || 'opaque';
    const twoSided = !!outParams.twoSided;
    const unlit = !!outParams.unlit;

    const evalOutputInput = (emitter, portId, defaultExpr, targetType) => {
      const edge = incoming.get(outputNode.id + ':' + portId);
      if (!edge) return defaultExpr;
      const res = emitter.evalNode(rootGraph, incoming, edge.fromNode, null, [], new Set());
      const out = res && res.outputs[edge.fromPort];
      if (!out) return defaultExpr;
      return convertExpr(out.expr, out.type, targetType);
    };

    // ----- VERTEX SHADER -----
    const vertEm = createEmitter(rootGraph, 'vert', 'main');
    const vertOffsetExpr = evalOutputInput(vertEm, 'vertexOffset', 'vec3(0.0)', 'vec3');
    const vertHelpers = collectHelperCode(filterUsedHelpers(vertEm.helpers, vertEm.statements, vertOffsetExpr));

    const vertParts = [
      { text: '#version 300 es\nprecision highp float;\n' },
      {
        text: `layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uLightDir;
uniform vec2 uResolution;

out vec2 vUv;
out vec3 vLocalPos;
out vec3 vWorldPos;
out vec3 vWorldNormal;
`,
      },
    ];
    if (vertHelpers) vertParts.push({ text: '// --- 공용 헬퍼 함수 ---\n' + vertHelpers + '\n' });
    vertParts.push({
      text: `void main() {
  vec2 vUvTmp = aUv;
  vec3 vLocalPosTmp = aPos;
  vec3 vWorldPosTmp = (uModel * vec4(aPos, 1.0)).xyz;
  vec3 vWorldNormalTmp = normalize(uNormalMat * aNormal);
  vUv = vUvTmp;
  vLocalPos = vLocalPosTmp;
  vWorldPos = vWorldPosTmp;
  vWorldNormal = vWorldNormalTmp;
`,
    });
    for (const ps of formatStatements(vertEm.statements)) vertParts.push(ps);
    const offsetEdge = incoming.get(outputNode.id + ':vertexOffset');
    vertParts.push({
      text: `  vec3 finalOffset = ${vertOffsetExpr};`,
      nodeIds: offsetEdge ? [outputNode.id, offsetEdge.fromNode] : [outputNode.id],
    });
    vertParts.push({
      text: `  vec3 displaced = aPos + finalOffset;
  vec4 wp = uModel * vec4(displaced, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = displaced;
  gl_Position = uViewProj * wp;
}`,
    });

    const vertAsm = assembleWithSourceMap(vertParts);

    // ----- FRAGMENT SHADER -----
    const fragEm = createEmitter(rootGraph, 'frag', 'main');
    const albedoExpr = evalOutputInput(fragEm, 'albedo', 'vec3(0.65, 0.68, 0.75)', 'vec3');
    const emissionExpr = evalOutputInput(fragEm, 'emission', 'vec3(0.0)', 'vec3');
    const alphaExpr = evalOutputInput(fragEm, 'alpha', '1.0', 'float');
    const alphaClipExpr = evalOutputInput(fragEm, 'alphaClip', '0.0', 'float');
    const metallicExpr = evalOutputInput(fragEm, 'metallic', '0.05', 'float');
    const roughnessExpr = evalOutputInput(fragEm, 'roughness', '0.38', 'float');
    const normalExpr = evalOutputInput(fragEm, 'normal', 'normalize(vWorldNormal)', 'vec3');

    if (!unlit) fragEm.helpers.add('aces');
    const fragHelpers = collectHelperCode(filterUsedHelpers(fragEm.helpers, fragEm.statements, unlit ? '' : 'sge_aces'));

    const fragParts = [
      { text: '#version 300 es\nprecision highp float;\n' },
      {
        text: `// 셰이더: ${rootGraph.name || 'Untitled'} | 모드: ${blendMode}${unlit ? ' (Unlit)' : ''}
in vec2 vUv;
in vec3 vLocalPos;
in vec3 vWorldPos;
in vec3 vWorldNormal;

uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uLightDir;
uniform vec2 uResolution;
uniform float uExposure;

out vec4 fragColor;
`,
      },
    ];
    if (fragHelpers) fragParts.push({ text: '// --- 공용 헬퍼 함수 ---\n' + fragHelpers + '\n' });
    fragParts.push({ text: 'void main() {' });
    if (fragEm.statements.length) {
      fragParts.push({ text: '  // --- 노드 그래프 계산 ---' });
      for (const ps of formatStatements(fragEm.statements)) fragParts.push(ps);
    }

    const attrFor = (portId) => {
      const e = incoming.get(outputNode.id + ':' + portId);
      return e ? [outputNode.id, e.fromNode] : [outputNode.id];
    };

    fragParts.push({ text: '\n  // --- 출력 포트 ---' });
    fragParts.push({ text: `  vec3 outAlbedo = max(${albedoExpr}, vec3(0.0));`, nodeIds: attrFor('albedo') });
    fragParts.push({ text: `  vec3 outEmission = max(${emissionExpr}, vec3(0.0));`, nodeIds: attrFor('emission') });
    fragParts.push({ text: `  float outAlpha = clamp(${alphaExpr}, 0.0, 1.0);`, nodeIds: attrFor('alpha') });
    fragParts.push({ text: `  float outAlphaClip = ${alphaClipExpr};`, nodeIds: attrFor('alphaClip') });
    fragParts.push({ text: `  float outMetallic = clamp(${metallicExpr}, 0.0, 1.0);`, nodeIds: attrFor('metallic') });
    fragParts.push({ text: `  float outRoughness = clamp(${roughnessExpr}, 0.04, 1.0);`, nodeIds: attrFor('roughness') });
    fragParts.push({ text: `  vec3 outNormal = normalize(${normalExpr} + vec3(0.0, 1e-6, 0.0));`, nodeIds: attrFor('normal') });

    if (blendMode === 'cutout' || incoming.has(outputNode.id + ':alphaClip')) {
      fragParts.push({ text: '  if (outAlphaClip > 0.0 && outAlpha < outAlphaClip) discard;', nodeIds: attrFor('alphaClip') });
    }

    if (unlit) {
      fragParts.push({
        text: `
  vec3 color = clamp(outAlbedo + outEmission, vec3(0.0), vec3(1.0));
  fragColor = vec4(color, outAlpha);
}`,
      });
    } else {
      fragParts.push({
        text: `
  // --- 스튜디오 PBR-Lite 라이팅 ---
  vec3 N = gl_FrontFacing ? outNormal : -outNormal;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uLightDir);
  vec3 H = normalize(L + V);
  vec3 L2 = normalize(vec3(-0.7, 0.25, -0.6));

  float NdotL = max(dot(N, L), 0.0);
  float NdotL2 = max(dot(N, L2), 0.0);
  float NdotV = max(dot(N, V), 0.0);
  float NdotH = max(dot(N, H), 0.0);

  vec3 F0 = mix(vec3(0.04), outAlbedo, outMetallic);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);
  vec3 kD = (vec3(1.0) - F) * (1.0 - outMetallic);

  float specPow = mix(128.0, 6.0, outRoughness * outRoughness);
  float specNorm = (specPow + 8.0) / 25.1327;
  vec3 specKey = F * pow(NdotH, specPow) * specNorm * 0.28 * NdotL * vec3(1.0, 0.96, 0.9);

  // 헤미스피어 & 스튜디오 환경 반사
  vec3 R = reflect(-V, N);
  float skyT = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 envGround = vec3(0.05, 0.06, 0.09);
  vec3 envSky = vec3(0.28, 0.36, 0.52);
  vec3 envHorizon = vec3(0.45, 0.48, 0.58);
  vec3 envColor = mix(mix(envGround, envHorizon, smoothstep(0.0, 0.55, skyT)), envSky, smoothstep(0.45, 1.0, skyT));
  float studioStrip = pow(max(dot(R, normalize(vec3(0.35, 0.78, 0.5))), 0.0), mix(36.0, 3.0, outRoughness));
  envColor += vec3(0.55, 0.62, 0.75) * studioStrip * (1.0 - outRoughness * 0.75);

  vec3 hemi = mix(vec3(0.07, 0.08, 0.12), vec3(0.32, 0.38, 0.48), N.y * 0.5 + 0.5);
  vec3 diffuse = kD * outAlbedo * (NdotL * vec3(1.05, 1.0, 0.92) + NdotL2 * vec3(0.22, 0.3, 0.48) + hemi * 0.65);
  vec3 envSpec = F * envColor * mix(1.0, 0.25, outRoughness);

  vec3 color = diffuse + specKey + envSpec + outEmission;
  color = sge_aces(color * uExposure);
  color = pow(color, vec3(1.0 / 2.2));
  fragColor = vec4(color, outAlpha);
}`,
      });
    }

    const fragAsm = assembleWithSourceMap(fragParts);

    // Track used vs unused nodes in root graph
    const usedNodeIds = new Set([outputNode.id]);
    vertEm.usedNodeIds.forEach((id) => usedNodeIds.add(id));
    fragEm.usedNodeIds.forEach((id) => usedNodeIds.add(id));

    const unusedNodeIds = new Set();
    for (const n of rootGraph.nodes || []) {
      if (!usedNodeIds.has(n.id)) unusedNodeIds.add(n.id);
    }

    const dedupedCount = vertEm.dedupedPairs.length + fragEm.dedupedPairs.length;

    return {
      ok: true,
      vert: vertAsm.code,
      frag: fragAsm.code,
      vertMap: vertAsm,
      fragMap: fragAsm,
      usedNodeIds,
      unusedNodeIds,
      dedupedCount,
      dedupedPairs: [...vertEm.dedupedPairs, ...fragEm.dedupedPairs],
      blendMode,
      twoSided,
      unlit,
      hasTime: vertEm.statements.some((s) => /uTime/.test(s.code)) || fragEm.statements.some((s) => /uTime/.test(s.code)),
    };
  }

  /**
   * Compile a lightweight standalone GLSL ES 3.00 fragment shader for a single node's mini-preview thumbnail.
   * Returns { key, frag, isTime } or null if not previewable.
   */
  function compileNodePreview(scope, rootGraph, nodeId, sgInputs) {
    const node = scope.nodes.find((n) => n.id === nodeId);
    if (!node) return null;
    const def = getNodeDef(node.type);
    if (!def || def.previewable === false || node.type === 'Output' || node.type === 'SubgraphOutput') return null;

    const incoming = buildIncomingMap(scope);
    const em = createEmitter(rootGraph, 'frag', 'thumb');
    const res = em.evalNode(scope, incoming, nodeId, sgInputs || null, [], new Set());
    if (!res) return null;

    const ports = getNodePorts(node, rootGraph);
    const firstPort = ports.outputs[0];
    if (!firstPort) return null;
    const out = res.outputs[firstPort.id];
    if (!out) return null;

    let displayExpr = '';
    if (out.type === 'float') displayExpr = `vec3(clamp(${out.expr}, 0.0, 1.0))`;
    else if (out.type === 'vec2') displayExpr = `vec3(clamp(${out.expr}, 0.0, 1.0), 0.25)`;
    else if (out.type === 'vec3') displayExpr = `clamp(${out.expr}, 0.0, 1.0)`;
    else displayExpr = `clamp((${out.expr}).xyz, 0.0, 1.0)`;

    const helpers = collectHelperCode(em.helpers);
    const bodyStmts = em.statements.map((s) => '  ' + s.code).join('\n');
    const frag = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform float uTime;
out vec4 fragColor;
${helpers}
void main() {
${bodyStmts}
  vec3 c = ${displayExpr};
  c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
  fragColor = vec4(c, 1.0);
}`;

    return {
      key: frag,
      frag,
      isTime: !!(res.isTime || /uTime/.test(bodyStmts) || /uTime/.test(displayExpr)),
    };
  }

  /**
   * Parse WebGL shader infoLog and attribute offending lines back to nodeIds via sourceMap.
   */
  function parseCompileErrors(infoLog, sourceMap, stageLabel) {
    const errors = [];
    const text = String(infoLog || '');
    const re = /ERROR:\s*\d+:(\d+):\s*(.+)/gi;
    let m;
    while ((m = re.exec(text)) !== null) {
      const line = parseInt(m[1], 10);
      const message = m[2].trim();
      const nodeIds = (sourceMap && sourceMap.lineToNodes && sourceMap.lineToNodes[line]) || [];
      errors.push({
        stage: stageLabel,
        line,
        message,
        nodeIds: nodeIds.slice(),
      });
    }
    if (!errors.length && text.trim()) {
      errors.push({
        stage: stageLabel,
        line: 0,
        message: text.trim().slice(0, 240),
        nodeIds: [],
      });
    }
    return errors;
  }

  SGE.compileGraph = compileGraph;
  SGE.compileNodePreview = compileNodePreview;
  SGE.parseCompileErrors = parseCompileErrors;
  SGE.buildIncomingMap = buildIncomingMap;
})((window.SGE = window.SGE || {}));
