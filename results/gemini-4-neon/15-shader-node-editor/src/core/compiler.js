// Graph -> Human-Readable GLSL ES 3.00 Compiler
// Features:
//  - Subgraph flattening (supports nested subgraphs)
//  - Dead Code Elimination (only nodes reachable from Output are emitted)
//  - Common Subexpression Elimination (CSE) — identical computations emit once
//  - Vertex displacement cone + Fragment PBR/Unlit shader generation
//  - Bidirectional exact line <-> node provenance mapping
//  - Per-node live 2D thumbnail preview shader generation

import { castExpr, fmtFloat, fmtVec } from './types.js';
import { NODE_DEF_MAP, getNodePorts } from './nodes.js';
import { GLSL_HELPERS, resolveHelperOrder } from './glslHelpers.js';
import { resolveScopeTypes } from './graph.js';

/**
 * Flatten root graph and expand all Subgraph instance nodes into a single DAG,
 * preserving each expanded node's `originId` (root node id) for highlighting & error reporting.
 */
function flattenDocument(doc) {
  const flatNodes = new Map();
  const flatInEdges = new Map(); // nodeId -> Map<portId, { fromNode, fromPort }>

  function addEdge(fromNode, fromPort, toNode, toPort) {
    let m = flatInEdges.get(toNode);
    if (!m) { m = new Map(); flatInEdges.set(toNode, m); }
    m.set(toPort, { fromNode, fromPort });
  }

  function expandScope(scope, prefix, originOverride, depth, inputBindingMap) {
    if (depth > 8) return {};
    const sgInNode = scope.nodes.find(n => n.type === 'SubgraphInput');
    const sgOutNode = scope.nodes.find(n => n.type === 'SubgraphOutput');

    const localInEdges = new Map();
    for (const e of scope.edges) {
      let m = localInEdges.get(e.toNode);
      if (!m) { m = new Map(); localInEdges.set(e.toNode, m); }
      m.set(e.toPort, e);
    }

    // Track output redirects for nested subgraphs: localNodeId:portId -> { flatNodeId, portId }
    const subOutputs = new Map();

    // First expand all non-subgraph nodes
    for (const n of scope.nodes) {
      if (n.type === 'Subgraph' || n.type === 'SubgraphInput' || n.type === 'SubgraphOutput') continue;
      const fid = prefix ? `${prefix}_${n.id}` : n.id;
      flatNodes.set(fid, {
        ...n,
        id: fid,
        originId: originOverride || n.id,
        localId: n.id,
      });
    }

    // Recursively expand Subgraph instance nodes in topological-safe order
    const subNodes = scope.nodes.filter(n => n.type === 'Subgraph');
    const resolveLocalRef = (nodeId, portId) => {
      if (sgInNode && nodeId === sgInNode.id) {
        return inputBindingMap?.get(portId) || null;
      }
      const subOut = subOutputs.get(`${nodeId}:${portId}`);
      if (subOut) return subOut;
      const fid = prefix ? `${prefix}_${nodeId}` : nodeId;
      if (flatNodes.has(fid)) return { fromNode: fid, fromPort: portId };
      return null;
    };

    // Order subNodes by dependency within scope
    const visitedSub = new Set();
    const expandSubNode = (sn) => {
      if (visitedSub.has(sn.id)) return;
      visitedSub.add(sn.id);
      const inc = localInEdges.get(sn.id);
      if (inc) {
        for (const e of inc.values()) {
          const depSub = subNodes.find(x => x.id === e.fromNode);
          if (depSub) expandSubNode(depSub);
        }
      }
      const sg = doc.subgraphs?.[sn.params?.subgraphId];
      if (!sg) return;
      const bindings = new Map();
      for (const p of sg.inputs || []) {
        const e = inc?.get(p.id);
        if (e) {
          const ref = resolveLocalRef(e.fromNode, e.fromPort);
          if (ref) bindings.set(p.id, ref);
        } else if (sn.inputs && sn.inputs[p.id] !== undefined) {
          bindings.set(p.id, { constValue: sn.inputs[p.id], constType: p.type });
        } else {
          bindings.set(p.id, { constValue: p.default, constType: p.type });
        }
      }
      const subPrefix = prefix ? `${prefix}_${sn.id}` : sn.id;
      const outMap = expandScope(sg, subPrefix, originOverride || sn.id, depth + 1, bindings);
      for (const [portId, ref] of Object.entries(outMap)) {
        subOutputs.set(`${sn.id}:${portId}`, ref);
      }
    };
    for (const sn of subNodes) expandSubNode(sn);

    // Wire edges for regular nodes in this scope
    for (const n of scope.nodes) {
      if (n.type === 'Subgraph' || n.type === 'SubgraphInput' || n.type === 'SubgraphOutput') continue;
      const fid = prefix ? `${prefix}_${n.id}` : n.id;
      const inc = localInEdges.get(n.id);
      if (!inc) continue;
      for (const [toPort, e] of inc.entries()) {
        const ref = resolveLocalRef(e.fromNode, e.fromPort);
        if (ref) {
          if (ref.constValue !== undefined) {
            const fn = flatNodes.get(fid);
            fn.inputs = { ...(fn.inputs || {}), [toPort]: ref.constValue };
          } else {
            addEdge(ref.fromNode, ref.fromPort, fid, toPort);
          }
        }
      }
    }

    // Collect outputs for SubgraphOutput
    const outputs = {};
    if (sgOutNode) {
      const inc = localInEdges.get(sgOutNode.id);
      for (const p of scope.outputs || []) {
        const e = inc?.get(p.id);
        if (e) {
          const ref = resolveLocalRef(e.fromNode, e.fromPort);
          if (ref) outputs[p.id] = ref;
        }
      }
    }
    return outputs;
  }

  expandScope(doc, '', null, 0, null);
  return { flatNodes, flatInEdges };
}

/**
 * Resolve concrete types on the flattened graph.
 */
function resolveFlatTypes(flatNodes, flatInEdges) {
  const flatDoc = {
    nodes: [...flatNodes.values()],
    edges: [],
    subgraphs: {},
  };
  for (const [toNode, map] of flatInEdges.entries()) {
    for (const [toPort, src] of map.entries()) {
      flatDoc.edges.push({ fromNode: src.fromNode, fromPort: src.fromPort, toNode, toPort });
    }
  }
  return resolveScopeTypes(flatDoc, null);
}

/**
 * Compile a set of target `(nodeId, portId)` sinks in topological order with DCE & CSE.
 */
function compileCone(flatNodes, flatInEdges, resolvedTypes, sinkRefs, stage = 'fragment') {
  // 1) Reachability backwards from sinkRefs (Dead Code Elimination)
  const reachable = new Set();
  const stack = [];
  for (const ref of sinkRefs) {
    if (ref?.fromNode && flatNodes.has(ref.fromNode)) {
      stack.push(ref.fromNode);
    }
  }
  while (stack.length) {
    const id = stack.pop();
    if (reachable.has(id)) continue;
    reachable.add(id);
    const inc = flatInEdges.get(id);
    if (inc) {
      for (const src of inc.values()) {
        if (flatNodes.has(src.fromNode)) stack.push(src.fromNode);
      }
    }
  }

  // 2) Topological order on reachable subgraph
  const visited = new Set();
  const order = [];
  const errors = [];
  function dfs(id) {
    if (visited.has(id)) return;
    visited.add(id);
    const inc = flatInEdges.get(id);
    if (inc) {
      for (const src of inc.values()) {
        if (reachable.has(src.fromNode)) dfs(src.fromNode);
      }
    }
    order.push(id);
  }
  for (const id of reachable) dfs(id);

  // 3) Emit clean GLSL statements with CSE & provenance tracking
  const helpers = new Set();
  const statements = []; // { code: string, originIds: string[] }
  const nodeOutputs = new Map(); // flatNodeId -> Record<portId, glslExpr>
  const cseCache = new Map(); // canonicalSig -> { outputs, stmtIndices }
  const varCounters = new Map();
  let cseCount = 0;

  const allocVar = (base) => {
    const clean = String(base || 'v').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'v';
    const c = (varCounters.get(clean) || 0) + 1;
    varCounters.set(clean, c);
    return `${clean}_${c}`;
  };

  for (const id of order) {
    const node = flatNodes.get(id);
    const def = NODE_DEF_MAP[node.type];
    if (!def) continue;

    if (stage === 'vertex' && def.fragmentOnly) {
      errors.push({
        nodeId: node.originId,
        stage: 'vertex',
        message: `${def.title} 노드는 프래그먼트 전용(dFdx/화면좌표)이라 VertexOffset에 사용할 수 없어요.`,
      });
      continue;
    }

    const res = resolvedTypes.get(id) || { inputs: {}, outputs: {} };
    const inc = flatInEdges.get(id);

    // Resolve input expressions first (needed both for CSE signature and codegen)
    const resolveInput = (portId, targetType) => {
      const portDef = (def.inputs || []).find(p => p.id === portId);
      const edge = inc?.get(portId);
      if (edge) {
        const srcOuts = nodeOutputs.get(edge.fromNode);
        const srcExpr = srcOuts?.[edge.fromPort];
        const srcType = resolvedTypes.get(edge.fromNode)?.outputs?.[edge.fromPort] || 'float';
        if (srcExpr !== undefined) {
          return castExpr(srcExpr, srcType, targetType);
        }
      }
      if (node.inputs && node.inputs[portId] !== undefined) {
        return fmtVec(targetType, node.inputs[portId]);
      }
      if (portDef?.fallbackExpr) {
        let fb = portDef.fallbackExpr;
        if (stage === 'vertex') {
          fb = fb.replace(/\bvWorldNormal\b/g, 'worldNormal').replace(/\bvWorldPos\b/g, 'worldPos');
        }
        return castExpr(fb, portDef.type === 'gen' ? targetType : portDef.type, targetType);
      }
      return fmtVec(targetType, portDef?.default ?? 0);
    };

    // Build canonical CSE key
    const inputSigParts = [];
    for (const inp of def.inputs || []) {
      const targetT = res.inputs[inp.id] || (inp.type === 'gen' ? 'float' : inp.type);
      inputSigParts.push(`${inp.id}=${resolveInput(inp.id, targetT)}`);
    }
    const paramSig = JSON.stringify(node.params || {});
    const sig = `${node.type}|${JSON.stringify(res.outputs)}|${inputSigParts.join(',')}|${paramSig}`;

    if (node.type !== 'Reroute' && cseCache.has(sig)) {
      const hit = cseCache.get(sig);
      nodeOutputs.set(id, hit.outputs);
      cseCount++;
      for (const idx of hit.stmtIndices) {
        if (!statements[idx].originIds.includes(node.originId)) {
          statements[idx].originIds.push(node.originId);
        }
      }
      continue;
    }

    if (def.helpers) {
      for (const h of def.helpers) helpers.add(h);
    }

    const startIdx = statements.length;
    const ctx = {
      stage,
      node,
      resolved: res,
      in: resolveInput,
      param(key, fallback) {
        return node.params && node.params[key] !== undefined ? node.params[key] : fallback;
      },
      allocVar,
      emitVar(type, expr) {
        const name = allocVar(node.type);
        statements.push({ code: `${type} ${name} = ${expr};`, originIds: [node.originId] });
        return name;
      },
      emitBlock(lines) {
        for (const ln of lines) {
          statements.push({ code: ln, originIds: [node.originId] });
        }
      },
    };

    const outs = def.emit(ctx) || {};
    nodeOutputs.set(id, outs);

    const stmtIndices = [];
    for (let i = startIdx; i < statements.length; i++) stmtIndices.push(i);
    if (node.type !== 'Reroute') {
      cseCache.set(sig, { outputs: outs, stmtIndices });
    }
  }

  return { reachable, helpers, statements, nodeOutputs, cseCount, errors };
}

/**
 * Compile the full Shader Graph document into readable GLSL ES 3.00 Vertex & Fragment shaders
 * with exact line <-> node maps, DCE/CSE statistics, and diagnostics.
 */
export function compileGraph(doc) {
  const { flatNodes, flatInEdges } = flattenDocument(doc);
  const resolvedTypes = resolveFlatTypes(flatNodes, flatInEdges);

  const outputNode = [...flatNodes.values()].find(n => n.type === 'Output') || null;
  const outInc = outputNode ? (flatInEdges.get(outputNode.id) || new Map()) : new Map();

  const surfaceMode = outputNode?.params?.surfaceMode || 'lit';
  const doubleSided = !!outputNode?.params?.doubleSided;
  const alphaClip = Number(outputNode?.params?.alphaClip || 0);

  // --- 1. Compile Vertex Displacement Cone ---
  const vtxOffsetRef = outInc.get('vertexOffset') || null;
  const vtxCone = vtxOffsetRef
    ? compileCone(flatNodes, flatInEdges, resolvedTypes, [vtxOffsetRef], 'vertex')
    : { reachable: new Set(), helpers: new Set(), statements: [], nodeOutputs: new Map(), cseCount: 0, errors: [] };

  const vtxHelperOrder = resolveHelperOrder(vtxCone.helpers);
  const vtxLines = [];
  const vtxLineToNodes = {};
  const vtxNodeToLines = {};

  const pushVtx = (text, originIds = null) => {
    const parts = String(text).split('\n');
    for (const ln of parts) {
      vtxLines.push(ln);
      const lineNo = vtxLines.length;
      if (originIds && originIds.length) {
        vtxLineToNodes[lineNo] = [...originIds];
        for (const oid of originIds) {
          if (!vtxNodeToLines[oid]) vtxNodeToLines[oid] = [];
          vtxNodeToLines[oid].push(lineNo);
        }
      }
    }
  };

  pushVtx('#version 300 es');
  pushVtx('precision highp float;');
  pushVtx('precision highp int;');
  pushVtx('');
  pushVtx('layout(location = 0) in vec3 aPosition;');
  pushVtx('layout(location = 1) in vec3 aNormal;');
  pushVtx('layout(location = 2) in vec2 aUv;');
  pushVtx('');
  pushVtx('uniform mat4 uModel;');
  pushVtx('uniform mat4 uViewProj;');
  pushVtx('uniform mat3 uNormalMat;');
  pushVtx('uniform float uTime;');
  pushVtx('uniform vec3 uCameraPos;');
  pushVtx('uniform vec3 uLightDir;');
  pushVtx('uniform vec2 uResolution;');
  pushVtx('');
  pushVtx('out vec3 vWorldPos;');
  pushVtx('out vec3 vLocalPos;');
  pushVtx('out vec3 vWorldNormal;');
  pushVtx('out vec2 vUv;');

  if (vtxHelperOrder.length) {
    pushVtx('');
    for (const h of vtxHelperOrder) {
      pushVtx(GLSL_HELPERS[h].code);
      pushVtx('');
    }
  }

  pushVtx('');
  pushVtx('void main() {');
  pushVtx('  vUv = aUv;');
  pushVtx('  vLocalPos = aPosition;');
  pushVtx('  vec3 worldNormal = normalize(uNormalMat * aNormal);');
  pushVtx('  vec3 worldPos = (uModel * vec4(aPosition, 1.0)).xyz;');

  if (vtxOffsetRef && !vtxCone.errors.length) {
    for (const st of vtxCone.statements) {
      pushVtx(`  ${st.code}`, st.originIds);
    }
    const srcExpr = vtxCone.nodeOutputs.get(vtxOffsetRef.fromNode)?.[vtxOffsetRef.fromPort];
    const srcType = resolvedTypes.get(vtxOffsetRef.fromNode)?.outputs?.[vtxOffsetRef.fromPort] || 'vec3';
    if (srcExpr) {
      const offsetExpr = castExpr(srcExpr, srcType, 'vec3');
      pushVtx(`  vec3 vertexOffset = ${offsetExpr};`, outputNode ? [outputNode.originId] : null);
      pushVtx('  vec3 displacedLocal = aPosition + vertexOffset;', outputNode ? [outputNode.originId] : null);
      pushVtx('  vLocalPos = displacedLocal;');
      pushVtx('  worldPos = (uModel * vec4(displacedLocal, 1.0)).xyz;');
    }
  }
  pushVtx('  vWorldPos = worldPos;');
  pushVtx('  vWorldNormal = worldNormal;');
  pushVtx('  gl_Position = uViewProj * vec4(worldPos, 1.0);');
  pushVtx('}');

  // --- 2. Compile Fragment Surface Cone ---
  const fragPorts = ['baseColor', 'emission', 'alpha', 'roughness', 'metallic', 'normal'];
  const fragRefs = fragPorts.map(p => outInc.get(p)).filter(Boolean);
  const fragCone = compileCone(flatNodes, flatInEdges, resolvedTypes, fragRefs, 'fragment');
  const fragHelperOrder = resolveHelperOrder(fragCone.helpers);

  const fragLines = [];
  const fragLineToNodes = {};
  const fragNodeToLines = {};

  const pushFrag = (text, originIds = null) => {
    const parts = String(text).split('\n');
    for (const ln of parts) {
      fragLines.push(ln);
      const lineNo = fragLines.length;
      if (originIds && originIds.length) {
        fragLineToNodes[lineNo] = [...originIds];
        for (const oid of originIds) {
          if (!fragNodeToLines[oid]) fragNodeToLines[oid] = [];
          fragNodeToLines[oid].push(lineNo);
        }
      }
    }
  };

  pushFrag('#version 300 es');
  pushFrag('precision highp float;');
  pushFrag('precision highp int;');
  pushFrag('');
  pushFrag('in vec3 vWorldPos;');
  pushFrag('in vec3 vLocalPos;');
  pushFrag('in vec3 vWorldNormal;');
  pushFrag('in vec2 vUv;');
  pushFrag('');
  pushFrag('uniform float uTime;');
  pushFrag('uniform vec3 uCameraPos;');
  pushFrag('uniform vec3 uLightDir;');
  pushFrag('uniform vec3 uLightColor;');
  pushFrag('uniform vec3 uSkyColor;');
  pushFrag('uniform vec3 uGroundColor;');
  pushFrag('uniform vec2 uResolution;');
  pushFrag('');
  pushFrag('out vec4 fragColor;');

  if (fragHelperOrder.length) {
    pushFrag('');
    for (const h of fragHelperOrder) {
      pushFrag(GLSL_HELPERS[h].code);
      pushFrag('');
    }
  }

  pushFrag('');
  pushFrag('void main() {');

  const resolveOutInput = (portId, targetType, fallback) => {
    const edge = outInc.get(portId);
    if (edge) {
      const expr = fragCone.nodeOutputs.get(edge.fromNode)?.[edge.fromPort];
      const srcT = resolvedTypes.get(edge.fromNode)?.outputs?.[edge.fromPort] || targetType;
      if (expr !== undefined) return castExpr(expr, srcT, targetType);
    }
    if (outputNode?.inputs?.[portId] !== undefined) {
      return fmtVec(targetType, outputNode.inputs[portId]);
    }
    return fallback;
  };

  for (const st of fragCone.statements) {
    pushFrag(`  ${st.code}`, st.originIds);
  }

  const outOrigin = outputNode ? [outputNode.originId] : null;
  const baseColorExpr = resolveOutInput('baseColor', 'vec3', 'vec3(0.72, 0.76, 0.84)');
  const emissionExpr = resolveOutInput('emission', 'vec3', 'vec3(0.0)');
  const alphaExpr = resolveOutInput('alpha', 'float', '1.0');
  const roughExpr = resolveOutInput('roughness', 'float', '0.35');
  const metalExpr = resolveOutInput('metallic', 'float', '0.0');
  const normalExpr = resolveOutInput('normal', 'vec3', 'normalize(vWorldNormal)');

  pushFrag('');
  pushFrag(`  vec3 baseColor = ${baseColorExpr};`, outOrigin);
  pushFrag(`  vec3 emission = ${emissionExpr};`, outOrigin);
  pushFrag(`  float alpha = clamp(${alphaExpr}, 0.0, 1.0);`, outOrigin);
  if (alphaClip > 0.001) {
    pushFrag(`  if (alpha < ${fmtFloat(alphaClip)}) discard;`, outOrigin);
  }
  pushFrag(`  float roughness = clamp(${roughExpr}, 0.04, 1.0);`, outOrigin);
  pushFrag(`  float metallic = clamp(${metalExpr}, 0.0, 1.0);`, outOrigin);
  pushFrag(`  vec3 N = normalize(${normalExpr});`, outOrigin);
  if (doubleSided) {
    pushFrag('  if (!gl_FrontFacing) N = -N;', outOrigin);
  }
  pushFrag('  vec3 V = normalize(uCameraPos - vWorldPos);');

  if (surfaceMode === 'unlit') {
    pushFrag('  vec3 finalColor = baseColor + emission;', outOrigin);
  } else {
    pushFrag('  // Physically-inspired PBR studio lighting');
    pushFrag('  vec3 L = normalize(uLightDir);');
    pushFrag('  vec3 H = normalize(L + V);');
    pushFrag('  float ndl = max(dot(N, L), 0.0);');
    pushFrag('  float ndv = max(dot(N, V), 0.001);');
    pushFrag('  float ndh = max(dot(N, H), 0.0);');
    pushFrag('  vec3 F0 = mix(vec3(0.04), baseColor, metallic);');
    pushFrag('  vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(H, V), 0.0), 5.0);');
    pushFrag('  float specPow = mix(192.0, 6.0, roughness * roughness);');
    pushFrag('  float specNorm = (specPow + 8.0) / 25.1327;');
    pushFrag('  vec3 specular = F * pow(ndh, specPow) * specNorm * ndl * uLightColor;');
    pushFrag('  vec3 kD = (1.0 - F) * (1.0 - metallic);');
    pushFrag('  vec3 diffuse = kD * baseColor * (ndl * uLightColor);');
    pushFrag('  vec3 fillDir = normalize(vec3(-L.x, 0.35, -L.z));');
    pushFrag('  float fillNdl = max(dot(N, fillDir), 0.0) * 0.28;');
    pushFrag('  vec3 R = reflect(-V, N);');
    pushFrag('  vec3 envRefl = mix(uGroundColor, uSkyColor, clamp(R.y * 0.5 + 0.5, 0.0, 1.0));');
    pushFrag('  vec3 envDiff = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);');
    pushFrag('  vec3 Fenv = F0 + (max(vec3(1.0 - roughness), F0) - F0) * pow(1.0 - ndv, 5.0);');
    pushFrag('  vec3 ambient = kD * baseColor * (envDiff * 0.55 + fillNdl) + envRefl * Fenv * mix(0.85, 0.12, roughness);');
    pushFrag('  vec3 finalColor = diffuse + specular + ambient + emission;', outOrigin);
  }

  pushFrag('  fragColor = vec4(max(finalColor, vec3(0.0)), alpha);', outOrigin);
  pushFrag('}');

  // Collect stats
  const activeOrigins = new Set();
  if (outputNode) activeOrigins.add(outputNode.originId);
  for (const id of fragCone.reachable) activeOrigins.add(flatNodes.get(id).originId);
  for (const id of vtxCone.reachable) activeOrigins.add(flatNodes.get(id).originId);

  const rootTotal = doc.nodes.length;
  const activeCount = activeOrigins.size;
  const deadCount = Math.max(0, rootTotal - activeCount);
  const cseCount = fragCone.cseCount + vtxCone.cseCount;
  const errors = [...vtxCone.errors, ...fragCone.errors];

  return {
    vertexSource: vtxLines.join('\n'),
    fragmentSource: fragLines.join('\n'),
    vtxLineToNodes,
    vtxNodeToLines,
    fragLineToNodes,
    fragNodeToLines,
    activeNodeIds: activeOrigins,
    stats: {
      totalNodes: rootTotal,
      activeNodes: activeCount,
      deadEliminated: deadCount,
      cseMerged: cseCount,
      hasVertexOffset: !!(vtxOffsetRef && !vtxCone.errors.length),
      doubleSided,
      surfaceMode,
    },
    errors,
  };
}

/**
 * Compile a lightweight 2D live preview fragment shader for any single node in the active scope.
 * Returns `{ fragmentSource, isAnimated, primaryType }` or null if node has no previewable output.
 */
export function compileNodePreview(doc, scopeId, nodeId) {
  // Build a mini document for the target scope (for root, use doc directly; for subgraph, wrap scope)
  let evalDoc = doc;
  if (scopeId && doc.subgraphs?.[scopeId]) {
    const sg = doc.subgraphs[scopeId];
    evalDoc = {
      nodes: sg.nodes.filter(n => n.type !== 'SubgraphInput' && n.type !== 'SubgraphOutput'),
      edges: sg.edges.filter(e => {
        const fn = sg.nodes.find(x => x.id === e.fromNode);
        const tn = sg.nodes.find(x => x.id === e.toNode);
        return fn && tn && fn.type !== 'SubgraphInput' && tn.type !== 'SubgraphOutput';
      }),
      subgraphs: doc.subgraphs,
    };
  }

  const { flatNodes, flatInEdges } = flattenDocument(evalDoc);
  const resolvedTypes = resolveFlatTypes(flatNodes, flatInEdges);

  // Special case: Output node preview shows the final surface on a 2D preview sphere!
  const targetFlat = flatNodes.get(nodeId);
  if (!targetFlat) {
    // Could be a Subgraph instance node in scope — find its primary output
    const rootNode = (scopeId ? doc.subgraphs?.[scopeId] : doc)?.nodes?.find(n => n.id === nodeId);
    if (!rootNode || rootNode.type !== 'Subgraph') return null;
    const sg = doc.subgraphs?.[rootNode.params?.subgraphId];
    if (!sg?.outputs?.length) return null;
    // Preview via a synthetic probe attached to the subgraph
    const probeDoc = {
      nodes: [...evalDoc.nodes, { id: '__probe', type: 'Reroute', x: 0, y: 0, params: {}, inputs: {} }],
      edges: [...evalDoc.edges, { id: '__pe', fromNode: nodeId, fromPort: sg.outputs[0].id, toNode: '__probe', toPort: 'in' }],
      subgraphs: doc.subgraphs,
    };
    return compileNodePreview(probeDoc, null, '__probe');
  }

  if (targetFlat.type === 'Output') {
    const full = compileGraph(evalDoc);
    // Adapt full fragment shader cleanly onto a lit sphere raycast/normal mapping in 2D tile!
    const inc = flatInEdges.get(targetFlat.id) || new Map();
    const refs = ['baseColor', 'emission', 'alpha', 'normal'].map(p => inc.get(p)).filter(Boolean);
    const cone = compileCone(flatNodes, flatInEdges, resolvedTypes, refs, 'fragment');
    const helpers = resolveHelperOrder(cone.helpers);
    const getExpr = (p, t, fb) => {
      const e = inc.get(p);
      if (!e) return targetFlat.inputs?.[p] !== undefined ? fmtVec(t, targetFlat.inputs[p]) : fb;
      const ex = cone.nodeOutputs.get(e.fromNode)?.[e.fromPort];
      const st = resolvedTypes.get(e.fromNode)?.outputs?.[e.fromPort] || t;
      return ex !== undefined ? castExpr(ex, st, t) : fb;
    };
    const isAnimated = [...cone.reachable].some(id => {
      const t = flatNodes.get(id)?.type;
      return t === 'Time' || t === 'SinTime' || t === 'Pulse' || t === 'CustomGLSL';
    });
    const code = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform float uTime;
out vec4 fragColor;
${helpers.map(h => GLSL_HELPERS[h].code).join('\n')}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = dot(p, p);
  float mask = smoothstep(0.96, 0.90, r2);
  vec3 vWorldNormal = r2 < 1.0 ? normalize(vec3(p, sqrt(max(1.0 - r2, 0.0)))) : normalize(vec3(p, 0.05));
  vec3 vWorldPos = vWorldNormal;
  vec3 vLocalPos = vWorldNormal;
  vec3 uCameraPos = vec3(0.0, 0.0, 2.8);
  vec3 uLightDir = normalize(vec3(0.6, 0.75, 0.65));
  vec2 uResolution = vec2(64.0, 64.0);
${cone.statements.map(s => '  ' + s.code).join('\n')}
  vec3 base = ${getExpr('baseColor', 'vec3', 'vec3(0.72, 0.76, 0.84)')};
  vec3 emi = ${getExpr('emission', 'vec3', 'vec3(0.0)')};
  float a = clamp(${getExpr('alpha', 'float', '1.0')}, 0.0, 1.0);
  vec3 N = normalize(${getExpr('normal', 'vec3', 'vWorldNormal')});
  float diff = max(dot(N, uLightDir), 0.0) * 0.8 + 0.25;
  vec3 col = ${targetFlat.params?.surfaceMode === 'unlit' ? '(base + emi)' : '(base * diff + emi)'};
  col = col / (col + vec3(0.85));
  vec2 ck = floor(vUv * 8.0);
  vec3 bg = vec3(mix(0.09, 0.13, mod(ck.x + ck.y, 2.0)));
  fragColor = vec4(mix(bg, col, mask * a), 1.0);
}`;
    return { fragmentSource: code, isAnimated, primaryType: 'vec4' };
  }

  const ports = getNodePorts(targetFlat, evalDoc);
  const firstOut = ports.outputs[0];
  if (!firstOut) return null;

  const cone = compileCone(flatNodes, flatInEdges, resolvedTypes, [{ fromNode: targetFlat.id, fromPort: firstOut.id }], 'fragment');
  const helpers = resolveHelperOrder(cone.helpers);
  const outExpr = cone.nodeOutputs.get(targetFlat.id)?.[firstOut.id];
  if (!outExpr) return null;
  const outType = resolvedTypes.get(targetFlat.id)?.outputs?.[firstOut.id] || firstOut.type || 'float';

  const isAnimated = [...cone.reachable].some(id => {
    const t = flatNodes.get(id)?.type;
    return t === 'Time' || t === 'SinTime' || t === 'Pulse' || t === 'CustomGLSL';
  });

  let displayLine = '';
  if (outType === 'float') {
    displayLine = `float pv = ${outExpr}; vec3 col = vec3(clamp(pv, 0.0, 1.0)); fragColor = vec4(col, 1.0);`;
  } else if (outType === 'vec2') {
    displayLine = `vec2 pv = ${outExpr}; fragColor = vec4(clamp(pv, 0.0, 1.0), 0.15, 1.0);`;
  } else if (outType === 'vec3') {
    displayLine = `vec3 pv = ${outExpr}; fragColor = vec4(clamp(pv / (max(pv, vec3(0.0)) * 0.15 + 1.0), 0.0, 1.0), 1.0);`;
  } else {
    displayLine = `vec4 pv = ${outExpr}; vec2 ck = floor(vUv * 8.0); vec3 bg = vec3(mix(0.14, 0.22, mod(ck.x + ck.y, 2.0))); fragColor = vec4(mix(bg, clamp(pv.rgb, 0.0, 1.0), clamp(pv.a, 0.0, 1.0)), 1.0);`;
  }

  const fragmentSource = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform float uTime;
out vec4 fragColor;
${helpers.map(h => GLSL_HELPERS[h].code).join('\n')}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = min(dot(p, p), 0.99);
  vec3 vWorldNormal = normalize(vec3(p, sqrt(1.0 - r2)));
  vec3 vWorldPos = vec3(p, sqrt(1.0 - r2));
  vec3 vLocalPos = vWorldPos;
  vec3 uCameraPos = vec3(0.0, 0.0, 2.5);
  vec3 uLightDir = normalize(vec3(0.6, 0.75, 0.65));
  vec2 uResolution = vec2(64.0, 64.0);
${cone.statements.map(s => '  ' + s.code).join('\n')}
  ${displayLine}
}`;
  return { fragmentSource, isAnimated, primaryType: outType };
}
