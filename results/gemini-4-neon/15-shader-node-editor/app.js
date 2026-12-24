/* PRISM Shader Node Editor — Built from out/src/ (zero external runtime dependencies) */
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // out/src/core/types.js
  function fmtFloat(value) {
    let n = Number(value);
    if (!Number.isFinite(n)) n = 0;
    if (Math.abs(n) < 1e-6) return "0.0";
    if (Math.abs(n) > 1e7) n = Math.sign(n) * 1e7;
    let s = n.toFixed(4);
    s = s.replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, ".0");
    if (!s.includes(".")) s += ".0";
    if (s === "-0.0") s = "0.0";
    return s;
  }
  function fmtVec(type, val) {
    if (type === "float") return fmtFloat(Array.isArray(val) ? val[0] : val);
    const dim = TYPE_DIM[type] || 1;
    const arr = Array.isArray(val) ? val : [val ?? 0, val ?? 0, val ?? 0, 1];
    const parts = [];
    for (let i = 0; i < dim; i++) {
      const def = i === 3 ? 1 : 0;
      parts.push(fmtFloat(arr[i] ?? def));
    }
    return `${type}(${parts.join(", ")})`;
  }
  function defaultForType(type) {
    switch (type) {
      case "vec2":
        return [0, 0];
      case "vec3":
        return [0, 0, 0];
      case "vec4":
        return [0, 0, 0, 1];
      default:
        return 0;
    }
  }
  function canConnectTypes(fromType, toPort) {
    const toType = typeof toPort === "string" ? toPort : toPort.type;
    const strict = typeof toPort === "object" && !!toPort.strict;
    const allowed = typeof toPort === "object" ? toPort.allowedTypes : null;
    if (allowed && allowed.length > 0) {
      if (fromType === "gen") return { ok: true, cast: "dynamic" };
      if (allowed.includes(fromType)) return { ok: true, cast: "exact" };
      return {
        ok: false,
        reason: `${toPort.name || "\uC774 \uD3EC\uD2B8"}\uC740(\uB294) ${allowed.join(" / ")} \uD0C0\uC785\uB9CC \uC5F0\uACB0\uD560 \uC218 \uC788\uC5B4\uC694 (\uD604\uC7AC: ${fromType}).`
      };
    }
    if (fromType === toType) return { ok: true, cast: "exact" };
    if (toType === "gen") return { ok: true, cast: "dynamic" };
    if (strict) {
      if (fromType === "gen") return { ok: true, cast: "dynamic" };
      return {
        ok: false,
        reason: `${toPort.name || "\uC774 \uD3EC\uD2B8"}\uC740(\uB294) \uC5C4\uACA9\uD55C ${toType} \uC785\uB825\uC774\uB77C ${fromType}\uC744(\uB97C) \uC9C1\uC811 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC5B4\uC694.`
      };
    }
    if (fromType === "gen") return { ok: true, cast: "dynamic" };
    if (fromType === "float" && (toType === "vec2" || toType === "vec3" || toType === "vec4")) {
      return { ok: true, cast: "broadcast" };
    }
    if (fromType === "vec2" && toType === "vec3") return { ok: true, cast: "pad" };
    if (fromType === "vec3" && toType === "vec2") return { ok: true, cast: "truncate" };
    if (fromType === "vec3" && toType === "vec4") return { ok: true, cast: "pad" };
    if (fromType === "vec4" && toType === "vec3") return { ok: true, cast: "truncate" };
    if (toType === "float") {
      return {
        ok: false,
        reason: `${fromType} \u2192 float\uB294 \uCC44\uB110 \uC190\uC2E4\uC774 \uBC1C\uC0DD\uD574 \uC790\uB3D9 \uBCC0\uD658\uB418\uC9C0 \uC54A\uC544\uC694. Split \uB610\uB294 Length \uB178\uB4DC\uB97C \uAC70\uCCD0 \uC5F0\uACB0\uD558\uC138\uC694.`
      };
    }
    if (fromType === "vec2" && toType === "vec4") {
      return {
        ok: false,
        reason: `vec2 \u2192 vec4\uB294 \uCC28\uC6D0 \uCC28\uC774\uAC00 \uCEE4\uC11C \uC790\uB3D9 \uBCC0\uD658\uB418\uC9C0 \uC54A\uC544\uC694. Combine \uB610\uB294 Vec4 \uB178\uB4DC\uB97C \uC0AC\uC6A9\uD558\uC138\uC694.`
      };
    }
    if (fromType === "vec4" && toType === "vec2") {
      return {
        ok: false,
        reason: `vec4 \u2192 vec2\uB294 \uCC44\uB110 \uC190\uC2E4\uC774 \uCEE4\uC11C \uC790\uB3D9 \uBCC0\uD658\uB418\uC9C0 \uC54A\uC544\uC694. Split \uB610\uB294 Swizzle \uB178\uB4DC\uB97C \uC0AC\uC6A9\uD558\uC138\uC694.`
      };
    }
    return {
      ok: false,
      reason: `${fromType} \uD0C0\uC785\uC744 ${toType} \uD3EC\uD2B8\uC5D0 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC5B4\uC694.`
    };
  }
  function castExpr(expr, fromType, toType) {
    if (!fromType || !toType || fromType === toType || toType === "gen") return expr;
    const wrapped = /^[a-zA-Z0-9_.\[\]]+$/.test(expr) ? expr : `(${expr})`;
    if (fromType === "float") {
      if (toType === "vec2") return `vec2(${expr})`;
      if (toType === "vec3") return `vec3(${expr})`;
      if (toType === "vec4") return `vec4(${expr})`;
    }
    if (fromType === "vec2") {
      if (toType === "float") return `${wrapped}.x`;
      if (toType === "vec3") return `vec3(${expr}, 0.0)`;
      if (toType === "vec4") return `vec4(${expr}, 0.0, 1.0)`;
    }
    if (fromType === "vec3") {
      if (toType === "float") return `${wrapped}.x`;
      if (toType === "vec2") return `${wrapped}.xy`;
      if (toType === "vec4") return `vec4(${expr}, 1.0)`;
    }
    if (fromType === "vec4") {
      if (toType === "float") return `${wrapped}.x`;
      if (toType === "vec2") return `${wrapped}.xy`;
      if (toType === "vec3") return `${wrapped}.xyz`;
    }
    return expr;
  }
  function resolveGenType(types, minDim = 1) {
    let maxDim = minDim;
    for (const t of types) {
      const d = TYPE_DIM[t] || 0;
      if (d > maxDim) maxDim = d;
    }
    return DIM_TO_TYPE[Math.min(4, Math.max(1, maxDim))];
  }
  function hexToRgb(hex) {
    if (Array.isArray(hex)) return [hex[0] ?? 0, hex[1] ?? 0, hex[2] ?? 0];
    const s = String(hex || "#ffffff").replace("#", "").trim();
    const full = s.length === 3 ? s.split("").map((c) => c + c).join("") : s.padEnd(6, "0");
    const num = parseInt(full.slice(0, 6), 16);
    if (Number.isNaN(num)) return [1, 1, 1];
    return [(num >> 16 & 255) / 255, (num >> 8 & 255) / 255, (num & 255) / 255];
  }
  function rgbToHex(rgb) {
    const c = (v) => Math.max(0, Math.min(255, Math.round((v ?? 0) * 255))).toString(16).padStart(2, "0");
    return `#${c(rgb[0])}${c(rgb[1])}${c(rgb[2])}`;
  }
  var PORT_TYPES, TYPE_DIM, DIM_TO_TYPE, TYPE_COLORS, CATEGORY_META;
  var init_types = __esm({
    "out/src/core/types.js"() {
      PORT_TYPES = ["float", "vec2", "vec3", "vec4"];
      TYPE_DIM = {
        float: 1,
        vec2: 2,
        vec3: 3,
        vec4: 4,
        gen: 0
      };
      DIM_TO_TYPE = {
        1: "float",
        2: "vec2",
        3: "vec3",
        4: "vec4"
      };
      TYPE_COLORS = {
        float: "#38bdf8",
        // sky cyan
        vec2: "#34d399",
        // emerald
        vec3: "#fbbf24",
        // amber gold
        vec4: "#f472b6",
        // magenta rose
        gen: "#a78bfa"
        // violet (dynamic)
      };
      CATEGORY_META = {
        math: { id: "math", label: "\uC218\uD559", labelEn: "Math", color: "#3b82f6" },
        vector: { id: "vector", label: "\uBCA1\uD130", labelEn: "Vector", color: "#10b981" },
        noise: { id: "noise", label: "\uB178\uC774\uC988\xB7\uD328\uD134", labelEn: "Noise", color: "#8b5cf6" },
        uv: { id: "uv", label: "UV\xB7\uC9C0\uC624\uBA54\uD2B8\uB9AC", labelEn: "UV / Geo", color: "#14b8a6" },
        time: { id: "time", label: "\uC2DC\uAC04", labelEn: "Time", color: "#06b6d4" },
        color: { id: "color", label: "\uC0C9\uC0C1", labelEn: "Color", color: "#ec4899" },
        lighting: { id: "lighting", label: "\uC870\uBA85\xB7\uD45C\uBA74", labelEn: "Lighting", color: "#f59e0b" },
        special: { id: "special", label: "\uD2B9\uC218\xB7\uCD9C\uB825", labelEn: "Special", color: "#f97316" }
      };
    }
  });

  // out/src/core/nodes.js
  function reg(def) {
    defs.push(def);
    return def;
  }
  function regBinMath(type, title, titleKo, keywords, exprFn, defaults = [0, 0]) {
    return reg({
      type,
      title,
      titleKo,
      category: "math",
      keywords,
      inputs: [
        { id: "a", name: "A", type: "gen", default: defaults[0] },
        { id: "b", name: "B", type: "gen", default: defaults[1] }
      ],
      outputs: [{ id: "out", name: "Out", type: "gen" }],
      resolveTypes(inTypes) {
        const t = resolveGenType([inTypes.a, inTypes.b]);
        return { inputs: { a: t, b: t }, outputs: { out: t } };
      },
      emit(ctx) {
        const t = ctx.resolved.outputs.out;
        const a = ctx.in("a", t);
        const b = ctx.in("b", t);
        const v = ctx.emitVar(t, exprFn(a, b, t));
        return { out: v };
      }
    });
  }
  function regUnaryMath(type, title, titleKo, keywords, exprFn, defA = 0) {
    return reg({
      type,
      title,
      titleKo,
      category: "math",
      keywords,
      inputs: [{ id: "a", name: "In", type: "gen", default: defA }],
      outputs: [{ id: "out", name: "Out", type: "gen" }],
      resolveTypes(inTypes) {
        const t = resolveGenType([inTypes.a]);
        return { inputs: { a: t }, outputs: { out: t } };
      },
      emit(ctx) {
        const t = ctx.resolved.outputs.out;
        const a = ctx.in("a", t);
        const v = ctx.emitVar(t, exprFn(a, t));
        return { out: v };
      }
    });
  }
  function cleanSwizzleMask(mask) {
    const map = { r: "x", g: "y", b: "z", a: "w", x: "x", y: "y", z: "z", w: "w" };
    const chars = String(mask || "xy").toLowerCase().split("").map((c) => map[c]).filter(Boolean).slice(0, 4);
    return chars.length ? chars.join("") : "xy";
  }
  function getNodePorts(node, rootDoc) {
    const def = NODE_DEF_MAP[node.type];
    if (!def) return { inputs: [], outputs: [] };
    if (node.type === "Subgraph") {
      const sg = rootDoc?.subgraphs?.[node.params?.subgraphId];
      if (!sg) return { inputs: [], outputs: [] };
      return {
        inputs: (sg.inputs || []).map((p) => ({ id: p.id, name: p.name, type: p.type, default: p.default })),
        outputs: (sg.outputs || []).map((p) => ({ id: p.id, name: p.name, type: p.type }))
      };
    }
    if (node.type === "SubgraphInput") {
      const sg = rootDoc?.subgraphs?.[node.params?.subgraphId];
      if (!sg) return { inputs: [], outputs: [] };
      return {
        inputs: [],
        outputs: (sg.inputs || []).map((p) => ({ id: p.id, name: p.name, type: p.type }))
      };
    }
    if (node.type === "SubgraphOutput") {
      const sg = rootDoc?.subgraphs?.[node.params?.subgraphId];
      if (!sg) return { inputs: [], outputs: [] };
      return {
        inputs: (sg.outputs || []).map((p) => ({ id: p.id, name: p.name, type: p.type, default: p.default })),
        outputs: []
      };
    }
    return { inputs: def.inputs || [], outputs: def.outputs || [] };
  }
  function getDefaultParams(type) {
    const def = NODE_DEF_MAP[type];
    const out = {};
    if (!def?.params) return out;
    for (const p of def.params) {
      out[p.id] = Array.isArray(p.default) ? p.default.map((x) => typeof x === "object" && x !== null ? { ...x } : x) : p.default;
    }
    return out;
  }
  var defs, DEFAULT_GRADIENT_STOPS, BLEND_MODES, NODE_DEF_MAP, CREATABLE_NODE_DEFS;
  var init_nodes = __esm({
    "out/src/core/nodes.js"() {
      init_types();
      defs = [];
      reg({
        type: "Float",
        title: "Float",
        titleKo: "\uC2E4\uC218 (Float)",
        category: "math",
        keywords: ["number", "scalar", "constant", "value", "\uC22B\uC790", "\uC0C1\uC218", "\uC2E4\uC218"],
        inputs: [],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        params: [{ id: "value", label: "\uAC12", kind: "float", default: 0.5, min: -10, max: 10, step: 0.01 }],
        emit(ctx) {
          const v = ctx.emitVar("float", fmtFloat(ctx.param("value", 0.5)));
          return { out: v };
        }
      });
      regBinMath("Add", "Add", "\uB354\uD558\uAE30 (Add)", ["plus", "sum", "\uB354\uD558\uAE30", "\uD569"], (a, b) => `${a} + ${b}`, [0, 0]);
      regBinMath("Subtract", "Subtract", "\uBE7C\uAE30 (Subtract)", ["minus", "diff", "\uBE7C\uAE30", "\uCC28"], (a, b) => `${a} - ${b}`, [1, 0]);
      regBinMath("Multiply", "Multiply", "\uACF1\uD558\uAE30 (Multiply)", ["mul", "scale", "\uACF1\uD558\uAE30", "\uBC30\uC728"], (a, b) => `${a} * ${b}`, [1, 1]);
      regBinMath("Divide", "Divide", "\uB098\uB204\uAE30 (Divide)", ["div", "\uB098\uB204\uAE30"], (a, b, t) => `${a} / (max(abs(${b}), ${castExpr("0.0001", "float", t)}) * sign(${b} + ${castExpr("0.00001", "float", t)}))`, [1, 1]);
      regBinMath("Power", "Power", "\uAC70\uB4ED\uC81C\uACF1 (Power)", ["pow", "exp", "\uC81C\uACF1", "\uAC10\uB9C8"], (a, b, t) => `pow(max(abs(${a}), ${castExpr("0.0001", "float", t)}), ${b})`, [0.5, 2]);
      regBinMath("Mod", "Modulo", "\uB098\uBA38\uC9C0 (Mod)", ["mod", "repeat", "\uB098\uBA38\uC9C0"], (a, b, t) => `mod(${a}, max(abs(${b}), ${castExpr("0.0001", "float", t)}))`, [0.5, 1]);
      regBinMath("Min", "Min", "\uCD5C\uC19F\uAC12 (Min)", ["minimum", "\uCD5C\uC18C"], (a, b) => `min(${a}, ${b})`, [0, 1]);
      regBinMath("Max", "Max", "\uCD5C\uB313\uAC12 (Max)", ["maximum", "\uCD5C\uB300"], (a, b) => `max(${a}, ${b})`, [0, 1]);
      regUnaryMath("Sqrt", "Sqrt", "\uC81C\uACF1\uADFC (Sqrt)", ["root", "\uC81C\uACF1\uADFC"], (a, t) => `sqrt(max(${a}, ${castExpr("0.0", "float", t)}))`, 0.5);
      regUnaryMath("Abs", "Abs", "\uC808\uB313\uAC12 (Abs)", ["absolute", "\uC808\uB313\uAC12"], (a) => `abs(${a})`, 0);
      regUnaryMath("Negate", "Negate", "\uBD80\uD638 \uBC18\uC804 (Negate)", ["neg", "invert", "\uBC18\uC804"], (a) => `-(${a})`, 1);
      regUnaryMath("OneMinus", "One Minus", "1 - X (OneMinus)", ["invert", "\uBC18\uC804", "\uC5EC\uC9D1\uD569"], (a, t) => `${castExpr("1.0", "float", t)} - ${a}`, 0.5);
      regUnaryMath("Sin", "Sine", "\uC0AC\uC778 (Sin)", ["wave", "trig", "\uC0AC\uC778", "\uD30C\uB3D9"], (a) => `sin(${a})`, 0);
      regUnaryMath("Cos", "Cosine", "\uCF54\uC0AC\uC778 (Cos)", ["wave", "trig", "\uCF54\uC0AC\uC778"], (a) => `cos(${a})`, 0);
      regUnaryMath("Fract", "Fract", "\uC18C\uC218\uBD80 (Fract)", ["repeat", "fractional", "\uC18C\uC218", "\uBC18\uBCF5"], (a) => `fract(${a})`, 0.5);
      regUnaryMath("Floor", "Floor", "\uB0B4\uB9BC (Floor)", ["step", "quantize", "\uB0B4\uB9BC", "\uACC4\uB2E8"], (a) => `floor(${a})`, 0.5);
      regUnaryMath("Saturate", "Saturate", "0~1 \uD074\uB7A8\uD504 (Saturate)", ["clamp01", "\uD3EC\uD654", "\uC81C\uD55C"], (a, t) => `clamp(${a}, ${castExpr("0.0", "float", t)}, ${castExpr("1.0", "float", t)})`, 0.5);
      reg({
        type: "Clamp",
        title: "Clamp",
        titleKo: "\uBC94\uC704 \uC81C\uD55C (Clamp)",
        category: "math",
        keywords: ["limit", "range", "\uC81C\uD55C", "\uD074\uB7A8\uD504"],
        inputs: [
          { id: "x", name: "In", type: "gen", default: 0.5 },
          { id: "min", name: "Min", type: "gen", default: 0 },
          { id: "max", name: "Max", type: "gen", default: 1 }
        ],
        outputs: [{ id: "out", name: "Out", type: "gen" }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.x, inTypes.min, inTypes.max]);
          return { inputs: { x: t, min: t, max: t }, outputs: { out: t } };
        },
        emit(ctx) {
          const t = ctx.resolved.outputs.out;
          const v = ctx.emitVar(t, `clamp(${ctx.in("x", t)}, ${ctx.in("min", t)}, ${ctx.in("max", t)})`);
          return { out: v };
        }
      });
      reg({
        type: "Step",
        title: "Step",
        titleKo: "\uC2A4\uD15D (Step)",
        category: "math",
        keywords: ["threshold", "mask", "cutout", "\uC784\uACC4\uAC12", "\uB9C8\uC2A4\uD06C", "\uC2A4\uD15D"],
        inputs: [
          { id: "edge", name: "Edge", type: "gen", default: 0.5 },
          { id: "x", name: "In", type: "gen", default: 0.5 }
        ],
        outputs: [{ id: "out", name: "Out", type: "gen" }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.edge, inTypes.x]);
          return { inputs: { edge: t, x: t }, outputs: { out: t } };
        },
        emit(ctx) {
          const t = ctx.resolved.outputs.out;
          const v = ctx.emitVar(t, `step(${ctx.in("edge", t)}, ${ctx.in("x", t)})`);
          return { out: v };
        }
      });
      reg({
        type: "Smoothstep",
        title: "Smoothstep",
        titleKo: "\uBD80\uB4DC\uB7EC\uC6B4 \uC2A4\uD15D (Smoothstep)",
        category: "math",
        keywords: ["feather", "edge", "falloff", "\uACBD\uACC4", "\uC2A4\uBB34\uC2A4\uC2A4\uD15D"],
        inputs: [
          { id: "edge0", name: "Edge0", type: "gen", default: 0.2 },
          { id: "edge1", name: "Edge1", type: "gen", default: 0.8 },
          { id: "x", name: "In", type: "gen", default: 0.5 }
        ],
        outputs: [{ id: "out", name: "Out", type: "gen" }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.edge0, inTypes.edge1, inTypes.x]);
          return { inputs: { edge0: t, edge1: t, x: t }, outputs: { out: t } };
        },
        emit(ctx) {
          const t = ctx.resolved.outputs.out;
          const v = ctx.emitVar(t, `smoothstep(${ctx.in("edge0", t)}, ${ctx.in("edge1", t)}, ${ctx.in("x", t)})`);
          return { out: v };
        }
      });
      reg({
        type: "Lerp",
        title: "Lerp (Mix)",
        titleKo: "\uC120\uD615 \uBCF4\uAC04 (Lerp)",
        category: "math",
        keywords: ["mix", "blend", "interpolate", "\uBCF4\uAC04", "\uD63C\uD569", "\uB7EC\uD504"],
        inputs: [
          { id: "a", name: "A", type: "gen", default: 0 },
          { id: "b", name: "B", type: "gen", default: 1 },
          { id: "t", name: "T", type: "gen", default: 0.5 }
        ],
        outputs: [{ id: "out", name: "Out", type: "gen" }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.a, inTypes.b, inTypes.t]);
          const tType = inTypes.t === "float" ? "float" : t;
          return { inputs: { a: t, b: t, t: tType }, outputs: { out: t } };
        },
        emit(ctx) {
          const t = ctx.resolved.outputs.out;
          const tType = ctx.resolved.inputs.t;
          const v = ctx.emitVar(t, `mix(${ctx.in("a", t)}, ${ctx.in("b", t)}, ${ctx.in("t", tType)})`);
          return { out: v };
        }
      });
      reg({
        type: "Remap",
        title: "Remap",
        titleKo: "\uBC94\uC704 \uC7AC\uB9E4\uD551 (Remap)",
        category: "math",
        keywords: ["range", "map", "normalize", "\uC7AC\uB9E4\uD551", "\uBC94\uC704"],
        inputs: [
          { id: "x", name: "In", type: "gen", default: 0.5 },
          { id: "inMin", name: "InMin", type: "float", default: 0 },
          { id: "inMax", name: "InMax", type: "float", default: 1 },
          { id: "outMin", name: "OutMin", type: "float", default: 0 },
          { id: "outMax", name: "OutMax", type: "float", default: 1 }
        ],
        outputs: [{ id: "out", name: "Out", type: "gen" }],
        params: [{ id: "clampOut", label: "\uCD9C\uB825 \uD074\uB7A8\uD504", kind: "bool", default: false }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.x]);
          return {
            inputs: { x: t, inMin: "float", inMax: "float", outMin: "float", outMax: "float" },
            outputs: { out: t }
          };
        },
        emit(ctx) {
          const t = ctx.resolved.outputs.out;
          const x = ctx.in("x", t);
          const i0 = ctx.in("inMin", "float");
          const i1 = ctx.in("inMax", "float");
          const o0 = ctx.in("outMin", "float");
          const o1 = ctx.in("outMax", "float");
          const denom = `((abs((${i1}) - (${i0})) < 0.0001) ? 0.0001 : ((${i1}) - (${i0})))`;
          let frac = `(${x} - ${castExpr(i0, "float", t)}) / ${castExpr(denom, "float", t)}`;
          if (ctx.param("clampOut", false)) {
            frac = `clamp(${frac}, ${castExpr("0.0", "float", t)}, ${castExpr("1.0", "float", t)})`;
          }
          const expr = `${castExpr(o0, "float", t)} + (${frac}) * ${castExpr(`((${o1}) - (${o0}))`, "float", t)}`;
          return { out: ctx.emitVar(t, expr) };
        }
      });
      reg({
        type: "Vec2",
        title: "Vector 2",
        titleKo: "2D \uBCA1\uD130 (Vec2)",
        category: "vector",
        keywords: ["vec2", "xy", "pair", "\uBCA1\uD130"],
        inputs: [],
        outputs: [{ id: "out", name: "Out", type: "vec2" }],
        params: [
          { id: "x", label: "X", kind: "float", default: 1, min: -20, max: 20, step: 0.05 },
          { id: "y", label: "Y", kind: "float", default: 1, min: -20, max: 20, step: 0.05 }
        ],
        emit(ctx) {
          return { out: ctx.emitVar("vec2", fmtVec("vec2", [ctx.param("x", 1), ctx.param("y", 1)])) };
        }
      });
      reg({
        type: "Vec3",
        title: "Vector 3",
        titleKo: "3D \uBCA1\uD130 (Vec3)",
        category: "vector",
        keywords: ["vec3", "xyz", "dir", "\uBC29\uD5A5", "\uBCA1\uD130"],
        inputs: [],
        outputs: [{ id: "out", name: "Out", type: "vec3" }],
        params: [
          { id: "x", label: "X", kind: "float", default: 0.4, min: -10, max: 10, step: 0.05 },
          { id: "y", label: "Y", kind: "float", default: 0.8, min: -10, max: 10, step: 0.05 },
          { id: "z", label: "Z", kind: "float", default: 0.5, min: -10, max: 10, step: 0.05 }
        ],
        emit(ctx) {
          return { out: ctx.emitVar("vec3", fmtVec("vec3", [ctx.param("x", 0.4), ctx.param("y", 0.8), ctx.param("z", 0.5)])) };
        }
      });
      reg({
        type: "Vec4",
        title: "Vector 4",
        titleKo: "4D \uBCA1\uD130 (Vec4)",
        category: "vector",
        keywords: ["vec4", "xyzw", "rgba", "\uBCA1\uD130"],
        inputs: [],
        outputs: [{ id: "out", name: "Out", type: "vec4" }],
        params: [
          { id: "x", label: "X", kind: "float", default: 1, min: -10, max: 10, step: 0.05 },
          { id: "y", label: "Y", kind: "float", default: 1, min: -10, max: 10, step: 0.05 },
          { id: "z", label: "Z", kind: "float", default: 1, min: -10, max: 10, step: 0.05 },
          { id: "w", label: "W", kind: "float", default: 1, min: -10, max: 10, step: 0.05 }
        ],
        emit(ctx) {
          return {
            out: ctx.emitVar("vec4", fmtVec("vec4", [ctx.param("x", 1), ctx.param("y", 1), ctx.param("z", 1), ctx.param("w", 1)]))
          };
        }
      });
      reg({
        type: "Combine",
        title: "Combine",
        titleKo: "\uCC44\uB110 \uD569\uCE58\uAE30 (Combine)",
        category: "vector",
        keywords: ["make", "pack", "rgba", "xyzw", "\uD569\uCE58\uAE30", "\uACB0\uD569"],
        inputs: [
          { id: "r", name: "R / X", type: "float", default: 0 },
          { id: "g", name: "G / Y", type: "float", default: 0 },
          { id: "b", name: "B / Z", type: "float", default: 0 },
          { id: "a", name: "A / W", type: "float", default: 1 }
        ],
        outputs: [
          { id: "rg", name: "RG", type: "vec2" },
          { id: "rgb", name: "RGB", type: "vec3" },
          { id: "rgba", name: "RGBA", type: "vec4" }
        ],
        emit(ctx) {
          const r = ctx.in("r", "float");
          const g = ctx.in("g", "float");
          const b = ctx.in("b", "float");
          const a = ctx.in("a", "float");
          const v4 = ctx.emitVar("vec4", `vec4(${r}, ${g}, ${b}, ${a})`);
          return { rg: `${v4}.xy`, rgb: `${v4}.xyz`, rgba: v4 };
        }
      });
      reg({
        type: "Split",
        title: "Split",
        titleKo: "\uCC44\uB110 \uBD84\uB9AC (Split)",
        category: "vector",
        keywords: ["separate", "break", "channel", "rgba", "\uBD84\uB9AC", "\uCC44\uB110"],
        inputs: [
          { id: "in", name: "In", type: "vec4", allowedTypes: ["vec2", "vec3", "vec4"], default: [0, 0, 0, 1] }
        ],
        outputs: [
          { id: "r", name: "R / X", type: "float" },
          { id: "g", name: "G / Y", type: "float" },
          { id: "b", name: "B / Z", type: "float" },
          { id: "a", name: "A / W", type: "float" },
          { id: "rg", name: "RG", type: "vec2" },
          { id: "rgb", name: "RGB", type: "vec3" }
        ],
        resolveTypes(inTypes) {
          const t = inTypes.in || "vec4";
          return { inputs: { in: t }, outputs: { r: "float", g: "float", b: "float", a: "float", rg: "vec2", rgb: "vec3" } };
        },
        emit(ctx) {
          const inT = ctx.resolved.inputs.in;
          const raw = ctx.in("in", inT);
          const v4 = ctx.emitVar("vec4", castExpr(raw, inT, "vec4"));
          return {
            r: `${v4}.x`,
            g: `${v4}.y`,
            b: `${v4}.z`,
            a: `${v4}.w`,
            rg: `${v4}.xy`,
            rgb: `${v4}.xyz`
          };
        }
      });
      reg({
        type: "Swizzle",
        title: "Swizzle",
        titleKo: "\uC2A4\uC704\uC990 (Swizzle)",
        category: "vector",
        keywords: ["mask", "reorder", "xy", "zyx", "\uC2A4\uC704\uC990", "\uC7AC\uBC30\uC5F4"],
        inputs: [
          { id: "in", name: "In", type: "vec4", allowedTypes: ["vec2", "vec3", "vec4"], default: [0, 0, 0, 1] }
        ],
        outputs: [{ id: "out", name: "Out", type: "gen" }],
        params: [{ id: "mask", label: "\uB9C8\uC2A4\uD06C (xyzw/rgba)", kind: "text", default: "xy" }],
        resolveTypes(inTypes, params) {
          const mask = cleanSwizzleMask(params?.mask);
          const outT = DIM_TO_TYPE[mask.length] || "vec2";
          return { inputs: { in: inTypes.in || "vec4" }, outputs: { out: outT } };
        },
        emit(ctx) {
          const mask = cleanSwizzleMask(ctx.param("mask", "xy"));
          const inT = ctx.resolved.inputs.in;
          const outT = DIM_TO_TYPE[mask.length];
          const v4 = castExpr(ctx.in("in", inT), inT, "vec4");
          return { out: ctx.emitVar(outT, `(${v4}).${mask}`) };
        }
      });
      reg({
        type: "Dot",
        title: "Dot Product",
        titleKo: "\uB0B4\uC801 (Dot)",
        category: "vector",
        keywords: ["dot", "angle", "\uB0B4\uC801"],
        inputs: [
          { id: "a", name: "A", type: "vec3", allowedTypes: ["vec2", "vec3", "vec4"], default: [0, 1, 0] },
          { id: "b", name: "B", type: "vec3", allowedTypes: ["vec2", "vec3", "vec4"], default: [0, 1, 0] }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.a, inTypes.b], 2);
          return { inputs: { a: t, b: t }, outputs: { out: "float" } };
        },
        emit(ctx) {
          const t = ctx.resolved.inputs.a;
          return { out: ctx.emitVar("float", `dot(${ctx.in("a", t)}, ${ctx.in("b", t)})`) };
        }
      });
      reg({
        type: "Cross",
        title: "Cross Product",
        titleKo: "\uC678\uC801 (Cross)",
        category: "vector",
        keywords: ["cross", "perpendicular", "\uC678\uC801"],
        inputs: [
          { id: "a", name: "A", type: "vec3", strict: true, default: [1, 0, 0] },
          { id: "b", name: "B", type: "vec3", strict: true, default: [0, 1, 0] }
        ],
        outputs: [{ id: "out", name: "Out", type: "vec3" }],
        emit(ctx) {
          return { out: ctx.emitVar("vec3", `cross(${ctx.in("a", "vec3")}, ${ctx.in("b", "vec3")})`) };
        }
      });
      reg({
        type: "Normalize",
        title: "Normalize",
        titleKo: "\uC815\uADDC\uD654 (Normalize)",
        category: "vector",
        keywords: ["unit", "direction", "\uC815\uADDC\uD654"],
        inputs: [
          { id: "in", name: "In", type: "vec3", allowedTypes: ["vec2", "vec3", "vec4"], default: [0, 1, 0] }
        ],
        outputs: [{ id: "out", name: "Out", type: "gen" }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.in], 2);
          return { inputs: { in: t }, outputs: { out: t } };
        },
        emit(ctx) {
          const t = ctx.resolved.outputs.out;
          const x = ctx.in("in", t);
          return { out: ctx.emitVar(t, `(${x}) / max(length(${x}), 0.0001)`) };
        }
      });
      reg({
        type: "Length",
        title: "Length",
        titleKo: "\uBCA1\uD130 \uAE38\uC774 (Length)",
        category: "vector",
        keywords: ["magnitude", "size", "\uAE38\uC774", "\uD06C\uAE30"],
        inputs: [
          { id: "in", name: "In", type: "vec3", allowedTypes: ["vec2", "vec3", "vec4"], default: [1, 0, 0] }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.in], 2);
          return { inputs: { in: t }, outputs: { out: "float" } };
        },
        emit(ctx) {
          const t = ctx.resolved.inputs.in;
          return { out: ctx.emitVar("float", `length(${ctx.in("in", t)})`) };
        }
      });
      reg({
        type: "Distance",
        title: "Distance",
        titleKo: "\uAC70\uB9AC (Distance)",
        category: "vector",
        keywords: ["dist", "gap", "\uAC70\uB9AC"],
        inputs: [
          { id: "a", name: "A", type: "vec2", allowedTypes: ["vec2", "vec3", "vec4"], default: [0, 0] },
          { id: "b", name: "B", type: "vec2", allowedTypes: ["vec2", "vec3", "vec4"], default: [0.5, 0.5] }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.a, inTypes.b], 2);
          return { inputs: { a: t, b: t }, outputs: { out: "float" } };
        },
        emit(ctx) {
          const t = ctx.resolved.inputs.a;
          return { out: ctx.emitVar("float", `distance(${ctx.in("a", t)}, ${ctx.in("b", t)})`) };
        }
      });
      reg({
        type: "Reflect",
        title: "Reflect",
        titleKo: "\uBC18\uC0AC \uBCA1\uD130 (Reflect)",
        category: "vector",
        keywords: ["mirror", "bounce", "\uBC18\uC0AC"],
        inputs: [
          { id: "incident", name: "Incident", type: "vec3", strict: true, default: [0, -1, 0] },
          { id: "normal", name: "Normal", type: "vec3", strict: true, default: [0, 1, 0] }
        ],
        outputs: [{ id: "out", name: "Out", type: "vec3" }],
        emit(ctx) {
          return { out: ctx.emitVar("vec3", `reflect(${ctx.in("incident", "vec3")}, normalize(${ctx.in("normal", "vec3")}))`) };
        }
      });
      reg({
        type: "ValueNoise",
        title: "Value Noise",
        titleKo: "\uBC38\uB958 \uB178\uC774\uC988 (Value Noise)",
        category: "noise",
        keywords: ["noise", "random", "procedural", "\uB178\uC774\uC988", "\uBC38\uB958"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "scale", name: "Scale", type: "float", default: 6 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        helpers: ["valueNoise2D"],
        emit(ctx) {
          const uv = ctx.in("uv", "vec2");
          const sc = ctx.in("scale", "float");
          return { out: ctx.emitVar("float", `valueNoise2D((${uv}) * (${sc}))`) };
        }
      });
      reg({
        type: "SimplexNoise",
        title: "Simplex Noise",
        titleKo: "\uC2EC\uD50C\uB809\uC2A4 \uB178\uC774\uC988 (Simplex)",
        category: "noise",
        keywords: ["perlin", "gradient", "organic", "\uB178\uC774\uC988", "\uC2EC\uD50C\uB809\uC2A4", "\uD384\uB9B0"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "scale", name: "Scale", type: "float", default: 5 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        helpers: ["simplexNoise2D"],
        emit(ctx) {
          const uv = ctx.in("uv", "vec2");
          const sc = ctx.in("scale", "float");
          return { out: ctx.emitVar("float", `simplexNoise2D((${uv}) * (${sc}))`) };
        }
      });
      reg({
        type: "FBM",
        title: "FBM Noise",
        titleKo: "\uD504\uB799\uD0C8 \uB178\uC774\uC988 (FBM)",
        category: "noise",
        keywords: ["fractal", "turbulence", "cloud", "smoke", "\uB178\uC774\uC988", "\uD504\uB799\uD0C8", "\uAD6C\uB984"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "scale", name: "Scale", type: "float", default: 4 },
          { id: "lacunarity", name: "Lacunarity", type: "float", default: 2 },
          { id: "gain", name: "Gain", type: "float", default: 0.5 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        params: [{ id: "octaves", label: "\uC625\uD0C0\uBE0C", kind: "int", default: 4, min: 1, max: 7, step: 1 }],
        helpers: ["fbm2D"],
        emit(ctx) {
          const uv = ctx.in("uv", "vec2");
          const sc = ctx.in("scale", "float");
          const lac = ctx.in("lacunarity", "float");
          const gain = ctx.in("gain", "float");
          const oct = Math.max(1, Math.min(7, Math.round(ctx.param("octaves", 4))));
          return { out: ctx.emitVar("float", `fbm2D((${uv}) * (${sc}), ${oct}, ${lac}, ${gain})`) };
        }
      });
      reg({
        type: "Voronoi",
        title: "Voronoi",
        titleKo: "\uBCF4\uB85C\uB178\uC774 (Voronoi)",
        category: "noise",
        keywords: ["cellular", "caustic", "cracks", "water", "lava", "\uBCF4\uB85C\uB178\uC774", "\uC138\uD3EC", "\uADE0\uC5F4", "\uBB3C\uACB0"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "scale", name: "Scale", type: "float", default: 5 },
          { id: "angle", name: "AngleOffset", type: "float", default: 2 }
        ],
        outputs: [
          { id: "dist", name: "Dist (F1)", type: "float" },
          { id: "edge", name: "Edge (F2-F1)", type: "float" },
          { id: "cell", name: "Cell ID", type: "float" }
        ],
        helpers: ["voronoi2D"],
        emit(ctx) {
          const uv = ctx.in("uv", "vec2");
          const sc = ctx.in("scale", "float");
          const ang = ctx.in("angle", "float");
          const v = ctx.emitVar("vec3", `voronoi2D((${uv}) * (${sc}), ${ang})`);
          return { dist: `${v}.x`, edge: `${v}.y`, cell: `${v}.z` };
        }
      });
      reg({
        type: "Checkerboard",
        title: "Checkerboard",
        titleKo: "\uCCB4\uCEE4\uBCF4\uB4DC (Checkerboard)",
        category: "noise",
        keywords: ["grid", "tile", "pattern", "\uCCB4\uCEE4", "\uACA9\uC790"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "scale", name: "Scale", type: "float", default: 8 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        helpers: ["checkerboard"],
        emit(ctx) {
          return { out: ctx.emitVar("float", `checkerboard(${ctx.in("uv", "vec2")}, ${ctx.in("scale", "float")})`) };
        }
      });
      reg({
        type: "RadialGradient",
        title: "Radial Gradient",
        titleKo: "\uC6D0\uD615 \uADF8\uB77C\uB370\uC774\uC158 (Radial)",
        category: "noise",
        keywords: ["circle", "vignette", "sphere", "mask", "\uC6D0\uD615", "\uADF8\uB77C\uB370\uC774\uC158"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "center", name: "Center", type: "vec2", default: [0.5, 0.5] },
          { id: "radius", name: "Radius", type: "float", default: 0.45 },
          { id: "softness", name: "Softness", type: "float", default: 0.25 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        emit(ctx) {
          const d = `distance(${ctx.in("uv", "vec2")}, ${ctx.in("center", "vec2")})`;
          const r = ctx.in("radius", "float");
          const s = ctx.in("softness", "float");
          return { out: ctx.emitVar("float", `1.0 - smoothstep(max(${r} - ${s}, 0.0), ${r} + max(${s}, 0.001), ${d})`) };
        }
      });
      reg({
        type: "WavePattern",
        title: "Wave Pattern",
        titleKo: "\uD30C\uB3D9 \uD328\uD134 (Wave)",
        category: "noise",
        keywords: ["stripes", "scanline", "aurora", "ripple", "\uD30C\uB3D9", "\uC2A4\uCE94\uB77C\uC778", "\uC904\uBB34\uB2AC"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "freq", name: "Frequency", type: "float", default: 8 },
          { id: "phase", name: "Phase", type: "float", default: 0 },
          { id: "distort", name: "Distortion", type: "float", default: 0.2 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        helpers: ["wavePattern"],
        emit(ctx) {
          return {
            out: ctx.emitVar("float", `wavePattern(${ctx.in("uv", "vec2")}, ${ctx.in("freq", "float")}, ${ctx.in("phase", "float")}, ${ctx.in("distort", "float")})`)
          };
        }
      });
      reg({
        type: "UV",
        title: "UV",
        titleKo: "UV \uC88C\uD45C (UV)",
        category: "uv",
        keywords: ["texcoord", "texture", "\uC88C\uD45C", "uv"],
        inputs: [],
        outputs: [{ id: "uv", name: "UV", type: "vec2" }],
        emit(ctx) {
          return { uv: ctx.emitVar("vec2", "vUv") };
        }
      });
      reg({
        type: "TilingOffset",
        title: "Tiling & Offset",
        titleKo: "\uD0C0\uC77C\uB9C1\xB7\uC624\uD504\uC14B (Tiling)",
        category: "uv",
        keywords: ["scroll", "pan", "scale", "uv", "\uD0C0\uC77C\uB9C1", "\uC2A4\uD06C\uB864", "\uC774\uB3D9"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "tiling", name: "Tiling", type: "vec2", default: [1, 1] },
          { id: "offset", name: "Offset", type: "vec2", default: [0, 0] }
        ],
        outputs: [{ id: "out", name: "Out", type: "vec2" }],
        emit(ctx) {
          return {
            out: ctx.emitVar("vec2", `(${ctx.in("uv", "vec2")}) * (${ctx.in("tiling", "vec2")}) + (${ctx.in("offset", "vec2")})`)
          };
        }
      });
      reg({
        type: "PolarCoords",
        title: "Polar Coordinates",
        titleKo: "\uADF9\uC88C\uD45C (Polar UV)",
        category: "uv",
        keywords: ["radial", "swirl", "angle", "\uADF9\uC88C\uD45C"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "center", name: "Center", type: "vec2", default: [0.5, 0.5] },
          { id: "radialScale", name: "RadialScale", type: "float", default: 1 },
          { id: "lengthScale", name: "LengthScale", type: "float", default: 1 }
        ],
        outputs: [{ id: "out", name: "Out", type: "vec2" }],
        helpers: ["polarCoords"],
        emit(ctx) {
          return {
            out: ctx.emitVar("vec2", `polarCoords(${ctx.in("uv", "vec2")}, ${ctx.in("center", "vec2")}, ${ctx.in("radialScale", "float")}, ${ctx.in("lengthScale", "float")})`)
          };
        }
      });
      reg({
        type: "Twirl",
        title: "Twirl UV",
        titleKo: "\uC18C\uC6A9\uB3CC\uC774 UV (Twirl)",
        category: "uv",
        keywords: ["vortex", "swirl", "distort", "\uC18C\uC6A9\uB3CC\uC774", "\uC65C\uACE1"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "center", name: "Center", type: "vec2", default: [0.5, 0.5] },
          { id: "strength", name: "Strength", type: "float", default: 4 },
          { id: "offset", name: "Offset", type: "vec2", default: [0, 0] }
        ],
        outputs: [{ id: "out", name: "Out", type: "vec2" }],
        helpers: ["twirlUV"],
        emit(ctx) {
          return {
            out: ctx.emitVar("vec2", `twirlUV(${ctx.in("uv", "vec2")}, ${ctx.in("center", "vec2")}, ${ctx.in("strength", "float")}, ${ctx.in("offset", "vec2")})`)
          };
        }
      });
      reg({
        type: "RotateUV",
        title: "Rotate UV",
        titleKo: "UV \uD68C\uC804 (Rotate UV)",
        category: "uv",
        keywords: ["spin", "angle", "\uD68C\uC804"],
        inputs: [
          { id: "uv", name: "UV", type: "vec2", default: null, fallbackExpr: "vUv" },
          { id: "center", name: "Center", type: "vec2", default: [0.5, 0.5] },
          { id: "angle", name: "Angle", type: "float", default: 0.785 }
        ],
        outputs: [{ id: "out", name: "Out", type: "vec2" }],
        helpers: ["rotate2D"],
        emit(ctx) {
          return {
            out: ctx.emitVar("vec2", `rotate2D(${ctx.in("uv", "vec2")}, ${ctx.in("center", "vec2")}, ${ctx.in("angle", "float")})`)
          };
        }
      });
      reg({
        type: "WorldPosition",
        title: "World Position",
        titleKo: "\uC6D4\uB4DC \uC704\uCE58 (WorldPos)",
        category: "uv",
        keywords: ["position", "world", "xyz", "\uC704\uCE58", "\uC6D4\uB4DC"],
        inputs: [],
        outputs: [{ id: "pos", name: "Pos", type: "vec3" }],
        emit(ctx) {
          return { pos: ctx.emitVar("vec3", ctx.stage === "vertex" ? "worldPos" : "vWorldPos") };
        }
      });
      reg({
        type: "ObjectPosition",
        title: "Object Position",
        titleKo: "\uC624\uBE0C\uC81D\uD2B8 \uC704\uCE58 (LocalPos)",
        category: "uv",
        keywords: ["local", "mesh", "position", "\uC624\uBE0C\uC81D\uD2B8", "\uB85C\uCEEC"],
        inputs: [],
        outputs: [{ id: "pos", name: "Pos", type: "vec3" }],
        emit(ctx) {
          return { pos: ctx.emitVar("vec3", ctx.stage === "vertex" ? "aPosition" : "vLocalPos") };
        }
      });
      reg({
        type: "NormalVector",
        title: "Normal Vector",
        titleKo: "\uB178\uBA40 \uBCA1\uD130 (Normal)",
        category: "uv",
        keywords: ["surface", "direction", "\uB178\uBA40", "\uBC95\uC120"],
        inputs: [],
        outputs: [{ id: "normal", name: "Normal", type: "vec3" }],
        emit(ctx) {
          return { normal: ctx.emitVar("vec3", ctx.stage === "vertex" ? "worldNormal" : "normalize(vWorldNormal)") };
        }
      });
      reg({
        type: "ViewDirection",
        title: "View Direction",
        titleKo: "\uC2DC\uC120 \uBCA1\uD130 (ViewDir)",
        category: "uv",
        keywords: ["camera", "eye", "view", "\uCE74\uBA54\uB77C", "\uC2DC\uC120"],
        inputs: [],
        outputs: [{ id: "viewDir", name: "ViewDir", type: "vec3" }],
        emit(ctx) {
          return { viewDir: ctx.emitVar("vec3", ctx.stage === "vertex" ? "normalize(uCameraPos - worldPos)" : "normalize(uCameraPos - vWorldPos)") };
        }
      });
      reg({
        type: "ScreenPosition",
        title: "Screen Position",
        titleKo: "\uD654\uBA74 \uC88C\uD45C (ScreenPos)",
        category: "uv",
        keywords: ["screen", "viewport", "pixel", "\uD654\uBA74", "\uC2A4\uD06C\uB9B0"],
        fragmentOnly: true,
        inputs: [],
        outputs: [{ id: "uv", name: "ScreenUV", type: "vec2" }],
        emit(ctx) {
          return { uv: ctx.emitVar("vec2", "gl_FragCoord.xy / max(uResolution, vec2(1.0))") };
        }
      });
      reg({
        type: "Time",
        title: "Time",
        titleKo: "\uC2DC\uAC04 (Time)",
        category: "time",
        keywords: ["animate", "clock", "elapsed", "\uC2DC\uAC04", "\uC560\uB2C8\uBA54\uC774\uC158"],
        inputs: [],
        outputs: [
          { id: "time", name: "Time", type: "float" },
          { id: "sinTime", name: "SinTime", type: "float" },
          { id: "cosTime", name: "CosTime", type: "float" },
          { id: "halfTime", name: "Time*0.5", type: "float" }
        ],
        emit(ctx) {
          const t = ctx.emitVar("float", "uTime");
          return {
            time: t,
            sinTime: `sin(${t})`,
            cosTime: `cos(${t})`,
            halfTime: `(${t} * 0.5)`
          };
        }
      });
      reg({
        type: "SinTime",
        title: "Oscillator",
        titleKo: "\uC0AC\uC778 \uC9C4\uB3D9 (SinTime)",
        category: "time",
        keywords: ["oscillate", "pulse", "breath", "wave", "\uC9C4\uB3D9", "\uC0AC\uC778"],
        inputs: [
          { id: "speed", name: "Speed", type: "float", default: 1 },
          { id: "min", name: "Min", type: "float", default: 0 },
          { id: "max", name: "Max", type: "float", default: 1 },
          { id: "phase", name: "Phase", type: "float", default: 0 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        emit(ctx) {
          const s = ctx.in("speed", "float");
          const mn = ctx.in("min", "float");
          const mx = ctx.in("max", "float");
          const ph = ctx.in("phase", "float");
          return { out: ctx.emitVar("float", `mix(${mn}, ${mx}, 0.5 + 0.5 * sin(uTime * (${s}) + (${ph})))`) };
        }
      });
      reg({
        type: "Pulse",
        title: "Pulse Wave",
        titleKo: "\uD384\uC2A4 \uD30C\uD615 (Pulse)",
        category: "time",
        keywords: ["beat", "blink", "flash", "\uD384\uC2A4", "\uAE5C\uBE61\uC784"],
        inputs: [
          { id: "speed", name: "Speed", type: "float", default: 1 },
          { id: "sharpness", name: "Sharpness", type: "float", default: 4 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        emit(ctx) {
          const s = ctx.in("speed", "float");
          const sh = ctx.in("sharpness", "float");
          return { out: ctx.emitVar("float", `pow(0.5 + 0.5 * sin(uTime * (${s}) * 6.2831853), max(${sh}, 0.2))`) };
        }
      });
      reg({
        type: "Color",
        title: "Color",
        titleKo: "\uC0C9\uC0C1 (Color)",
        category: "color",
        keywords: ["rgb", "rgba", "tint", "swatch", "\uC0C9\uC0C1", "\uCEEC\uB7EC"],
        inputs: [],
        outputs: [
          { id: "rgb", name: "RGB", type: "vec3" },
          { id: "a", name: "Alpha", type: "float" },
          { id: "rgba", name: "RGBA", type: "vec4" }
        ],
        params: [
          { id: "color", label: "\uC0C9\uC0C1", kind: "color", default: "#38bdf8" },
          { id: "alpha", label: "\uC54C\uD30C", kind: "float", default: 1, min: 0, max: 1, step: 0.01 }
        ],
        emit(ctx) {
          const [r, g, b] = hexToRgb(ctx.param("color", "#38bdf8"));
          const a = ctx.param("alpha", 1);
          const v = ctx.emitVar("vec4", fmtVec("vec4", [r, g, b, a]));
          return { rgb: `${v}.rgb`, a: `${v}.a`, rgba: v };
        }
      });
      DEFAULT_GRADIENT_STOPS = [
        { pos: 0, color: "#0f172a" },
        { pos: 0.45, color: "#ea580c" },
        { pos: 0.8, color: "#facc15" },
        { pos: 1, color: "#fef9c3" }
      ];
      reg({
        type: "Gradient",
        title: "Color Gradient",
        titleKo: "\uCEEC\uB7EC \uADF8\uB77C\uB370\uC774\uC158 (Gradient)",
        category: "color",
        keywords: ["ramp", "palette", "colormap", "fire", "aurora", "\uADF8\uB77C\uB370\uC774\uC158", "\uB7A8\uD504", "\uD314\uB808\uD2B8"],
        inputs: [{ id: "t", name: "T", type: "float", default: 0.5 }],
        outputs: [{ id: "rgb", name: "RGB", type: "vec3" }],
        params: [{ id: "stops", label: "\uC0C9\uC0C1 \uC815\uC9C0\uC810", kind: "gradient", default: DEFAULT_GRADIENT_STOPS }],
        emit(ctx) {
          const rawStops = Array.isArray(ctx.param("stops")) && ctx.param("stops").length >= 2 ? ctx.param("stops") : DEFAULT_GRADIENT_STOPS;
          const stops = [...rawStops].map((s) => ({ pos: Math.max(0, Math.min(1, Number(s.pos) || 0)), color: hexToRgb(s.color) })).sort((a, b) => a.pos - b.pos);
          const tVar = ctx.in("t", "float");
          const cName = ctx.allocVar("grad");
          const lines = [];
          lines.push(`vec3 ${cName} = ${fmtVec("vec3", stops[0].color)};`);
          for (let i = 1; i < stops.length; i++) {
            const p0 = fmtFloat(stops[i - 1].pos);
            const p1 = fmtFloat(Math.max(stops[i - 1].pos + 1e-3, stops[i].pos));
            const c1 = fmtVec("vec3", stops[i].color);
            lines.push(`${cName} = mix(${cName}, ${c1}, smoothstep(${p0}, ${p1}, clamp(${tVar}, 0.0, 1.0)));`);
          }
          ctx.emitBlock(lines);
          return { rgb: cName };
        }
      });
      reg({
        type: "HSVtoRGB",
        title: "HSV to RGB",
        titleKo: "HSV \u2192 RGB",
        category: "color",
        keywords: ["hsv", "rainbow", "color", "\uC0C9\uACF5\uAC04"],
        inputs: [{ id: "hsv", name: "HSV", type: "vec3", default: [0.55, 0.85, 0.95] }],
        outputs: [{ id: "rgb", name: "RGB", type: "vec3" }],
        helpers: ["hsv2rgb"],
        emit(ctx) {
          return { rgb: ctx.emitVar("vec3", `hsv2rgb(${ctx.in("hsv", "vec3")})`) };
        }
      });
      reg({
        type: "RGBtoHSV",
        title: "RGB to HSV",
        titleKo: "RGB \u2192 HSV",
        category: "color",
        keywords: ["hsv", "color", "\uC0C9\uACF5\uAC04"],
        inputs: [{ id: "rgb", name: "RGB", type: "vec3", default: [0.2, 0.7, 0.95] }],
        outputs: [{ id: "hsv", name: "HSV", type: "vec3" }],
        helpers: ["rgb2hsv"],
        emit(ctx) {
          return { hsv: ctx.emitVar("vec3", `rgb2hsv(${ctx.in("rgb", "vec3")})`) };
        }
      });
      reg({
        type: "HueShift",
        title: "Hue Shift",
        titleKo: "\uC0C9\uC870 \uD68C\uC804 (Hue Shift)",
        category: "color",
        keywords: ["hue", "rainbow", "aurora", "\uC0C9\uC870", "\uD68C\uC804"],
        inputs: [
          { id: "color", name: "Color", type: "vec3", default: [0.2, 0.85, 0.65] },
          { id: "shift", name: "Shift", type: "float", default: 0.25 }
        ],
        outputs: [{ id: "rgb", name: "RGB", type: "vec3" }],
        helpers: ["hueShift"],
        emit(ctx) {
          return { rgb: ctx.emitVar("vec3", `hueShift(${ctx.in("color", "vec3")}, ${ctx.in("shift", "float")})`) };
        }
      });
      reg({
        type: "BrightnessContrast",
        title: "Brightness / Contrast",
        titleKo: "\uBC1D\uAE30\xB7\uB300\uBE44 (Bright/Contrast)",
        category: "color",
        keywords: ["exposure", "levels", "\uBC1D\uAE30", "\uB300\uBE44"],
        inputs: [
          { id: "color", name: "Color", type: "vec3", default: [0.5, 0.5, 0.5] },
          { id: "brightness", name: "Brightness", type: "float", default: 0 },
          { id: "contrast", name: "Contrast", type: "float", default: 1.2 }
        ],
        outputs: [{ id: "rgb", name: "RGB", type: "vec3" }],
        emit(ctx) {
          const c = ctx.in("color", "vec3");
          const b = ctx.in("brightness", "float");
          const k = ctx.in("contrast", "float");
          return { rgb: ctx.emitVar("vec3", `max(((${c}) - 0.5) * (${k}) + 0.5 + (${b}), vec3(0.0))`) };
        }
      });
      reg({
        type: "Desaturate",
        title: "Desaturate",
        titleKo: "\uCC44\uB3C4 \uC870\uC808 (Desaturate)",
        category: "color",
        keywords: ["grayscale", "luma", "saturation", "\uD751\uBC31", "\uCC44\uB3C4", "\uD718\uB3C4"],
        inputs: [
          { id: "color", name: "Color", type: "vec3", default: [0.8, 0.4, 0.2] },
          { id: "amount", name: "Amount", type: "float", default: 0.5 }
        ],
        outputs: [
          { id: "rgb", name: "RGB", type: "vec3" },
          { id: "luma", name: "Luma", type: "float" }
        ],
        emit(ctx) {
          const c = ctx.in("color", "vec3");
          const a = ctx.in("amount", "float");
          const luma = ctx.emitVar("float", `dot(${c}, vec3(0.2126, 0.7152, 0.0722))`);
          const rgb = ctx.emitVar("vec3", `mix(${c}, vec3(${luma}), clamp(${a}, 0.0, 1.0))`);
          return { rgb, luma };
        }
      });
      BLEND_MODES = [
        { value: "mix", label: "Mix", idx: 0 },
        { value: "multiply", label: "Multiply", idx: 1 },
        { value: "screen", label: "Screen", idx: 2 },
        { value: "overlay", label: "Overlay", idx: 3 },
        { value: "add", label: "Add", idx: 4 },
        { value: "softlight", label: "Soft Light", idx: 5 }
      ];
      reg({
        type: "BlendColor",
        title: "Blend Color",
        titleKo: "\uC0C9\uC0C1 \uBE14\uB80C\uB4DC (Blend)",
        category: "color",
        keywords: ["overlay", "screen", "multiply", "add", "composite", "\uBE14\uB80C\uB4DC", "\uD569\uC131"],
        inputs: [
          { id: "base", name: "Base", type: "vec3", default: [0.1, 0.2, 0.4] },
          { id: "blend", name: "Blend", type: "vec3", default: [0.9, 0.5, 0.2] },
          { id: "opacity", name: "Opacity", type: "float", default: 0.5 }
        ],
        outputs: [{ id: "rgb", name: "RGB", type: "vec3" }],
        params: [{ id: "mode", label: "\uBE14\uB80C\uB4DC \uBAA8\uB4DC", kind: "select", default: "screen", options: BLEND_MODES }],
        helpers: ["blendColor"],
        emit(ctx) {
          const m = BLEND_MODES.find((x) => x.value === ctx.param("mode", "screen")) || BLEND_MODES[0];
          return {
            rgb: ctx.emitVar("vec3", `blendColor(${ctx.in("base", "vec3")}, ${ctx.in("blend", "vec3")}, ${ctx.in("opacity", "float")}, ${m.idx})`)
          };
        }
      });
      reg({
        type: "Fresnel",
        title: "Fresnel",
        titleKo: "\uD504\uB808\uB12C (Fresnel)",
        category: "lighting",
        keywords: ["rim", "edge", "glow", "glass", "hologram", "\uD504\uB808\uB12C", "\uC678\uACFD\uAD11"],
        inputs: [
          { id: "normal", name: "Normal", type: "vec3", default: null, fallbackExpr: "normalize(vWorldNormal)" },
          { id: "viewDir", name: "ViewDir", type: "vec3", default: null, fallbackExpr: "normalize(uCameraPos - vWorldPos)" },
          { id: "power", name: "Power", type: "float", default: 3 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        helpers: ["fresnelTerm"],
        emit(ctx) {
          return {
            out: ctx.emitVar("float", `fresnelTerm(${ctx.in("normal", "vec3")}, ${ctx.in("viewDir", "vec3")}, ${ctx.in("power", "float")})`)
          };
        }
      });
      reg({
        type: "Lambert",
        title: "Lambert Diffuse",
        titleKo: "\uB7A8\uBC84\uD2B8 \uD655\uC0B0\uAD11 (Lambert)",
        category: "lighting",
        keywords: ["diffuse", "light", "ndl", "shading", "\uC870\uBA85", "\uD655\uC0B0\uAD11", "\uB7A8\uBC84\uD2B8"],
        inputs: [
          { id: "normal", name: "Normal", type: "vec3", default: null, fallbackExpr: "normalize(vWorldNormal)" },
          { id: "lightDir", name: "LightDir", type: "vec3", default: null, fallbackExpr: "uLightDir" },
          { id: "ambient", name: "Ambient", type: "float", default: 0.15 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        params: [{ id: "halfLambert", label: "Half-Lambert", kind: "bool", default: false }],
        emit(ctx) {
          const n = ctx.in("normal", "vec3");
          const l = ctx.in("lightDir", "vec3");
          const amb = ctx.in("ambient", "float");
          const raw = `dot(normalize(${n}), normalize(${l}))`;
          const diff = ctx.param("halfLambert", false) ? `pow(${raw} * 0.5 + 0.5, 2.0)` : `max(${raw}, 0.0)`;
          return { out: ctx.emitVar("float", `clamp(${diff} * (1.0 - ${amb}) + ${amb}, 0.0, 1.0)`) };
        }
      });
      reg({
        type: "BlinnPhong",
        title: "Blinn-Phong Specular",
        titleKo: "\uBE14\uB9B0-\uD401 \uD558\uC774\uB77C\uC774\uD2B8 (Specular)",
        category: "lighting",
        keywords: ["specular", "gloss", "highlight", "shiny", "\uD558\uC774\uB77C\uC774\uD2B8", "\uBC18\uC0AC\uAD11", "\uC2A4\uD398\uD058\uB7EC"],
        inputs: [
          { id: "normal", name: "Normal", type: "vec3", default: null, fallbackExpr: "normalize(vWorldNormal)" },
          { id: "viewDir", name: "ViewDir", type: "vec3", default: null, fallbackExpr: "normalize(uCameraPos - vWorldPos)" },
          { id: "lightDir", name: "LightDir", type: "vec3", default: null, fallbackExpr: "uLightDir" },
          { id: "shininess", name: "Shininess", type: "float", default: 48 }
        ],
        outputs: [{ id: "out", name: "Out", type: "float" }],
        helpers: ["blinnPhongSpec"],
        emit(ctx) {
          return {
            out: ctx.emitVar("float", `blinnPhongSpec(${ctx.in("normal", "vec3")}, ${ctx.in("viewDir", "vec3")}, ${ctx.in("lightDir", "vec3")}, ${ctx.in("shininess", "float")})`)
          };
        }
      });
      reg({
        type: "ToonRamp",
        title: "Toon Ramp",
        titleKo: "\uD230 \uC170\uC774\uB529 \uB7A8\uD504 (Toon)",
        category: "lighting",
        keywords: ["cel", "cartoon", "anime", "stepped", "\uD230", "\uC140\uC170\uC774\uB529", "\uB9CC\uD654"],
        inputs: [
          { id: "normal", name: "Normal", type: "vec3", default: null, fallbackExpr: "normalize(vWorldNormal)" },
          { id: "lightDir", name: "LightDir", type: "vec3", default: null, fallbackExpr: "uLightDir" },
          { id: "shadow", name: "ShadowCol", type: "vec3", default: [0.16, 0.14, 0.34] },
          { id: "lit", name: "LitCol", type: "vec3", default: [1, 0.72, 0.45] }
        ],
        outputs: [{ id: "rgb", name: "RGB", type: "vec3" }],
        params: [
          { id: "bands", label: "\uB2E8\uACC4 \uC218 (Bands)", kind: "int", default: 3, min: 2, max: 6, step: 1 },
          { id: "smoothness", label: "\uACBD\uACC4 \uBD80\uB4DC\uB7EC\uC6C0", kind: "float", default: 0.04, min: 5e-3, max: 0.4, step: 5e-3 }
        ],
        helpers: ["toonRamp"],
        emit(ctx) {
          const bands = fmtFloat(Math.max(2, Math.min(6, Number(ctx.param("bands", 3)))));
          const sm = fmtFloat(ctx.param("smoothness", 0.04));
          return {
            rgb: ctx.emitVar("vec3", `toonRamp(${ctx.in("normal", "vec3")}, ${ctx.in("lightDir", "vec3")}, ${bands}, ${sm}, ${ctx.in("shadow", "vec3")}, ${ctx.in("lit", "vec3")})`)
          };
        }
      });
      reg({
        type: "RimLight",
        title: "Rim Light",
        titleKo: "\uB9BC \uB77C\uC774\uD2B8 (Rim Light)",
        category: "lighting",
        keywords: ["backlight", "silhouette", "edge", "\uB9BC\uB77C\uC774\uD2B8", "\uC678\uACFD\uC120"],
        inputs: [
          { id: "normal", name: "Normal", type: "vec3", default: null, fallbackExpr: "normalize(vWorldNormal)" },
          { id: "viewDir", name: "ViewDir", type: "vec3", default: null, fallbackExpr: "normalize(uCameraPos - vWorldPos)" },
          { id: "color", name: "Color", type: "vec3", default: [0.4, 0.85, 1] },
          { id: "power", name: "Power", type: "float", default: 3 },
          { id: "intensity", name: "Intensity", type: "float", default: 1.2 }
        ],
        outputs: [{ id: "rgb", name: "RGB", type: "vec3" }],
        helpers: ["fresnelTerm"],
        emit(ctx) {
          return {
            rgb: ctx.emitVar("vec3", `(${ctx.in("color", "vec3")}) * fresnelTerm(${ctx.in("normal", "vec3")}, ${ctx.in("viewDir", "vec3")}, ${ctx.in("power", "float")}) * (${ctx.in("intensity", "float")})`)
          };
        }
      });
      reg({
        type: "NormalPerturb",
        title: "Bump Normal",
        titleKo: "\uB178\uBA40 \uBC94\uD504 (Normal Perturb)",
        category: "lighting",
        keywords: ["bump", "height", "ripple", "normal", "\uBC94\uD504", "\uC694\uCCA0", "\uB178\uBA40"],
        fragmentOnly: true,
        inputs: [
          { id: "height", name: "Height", type: "float", default: 0.5 },
          { id: "strength", name: "Strength", type: "float", default: 0.35 }
        ],
        outputs: [{ id: "normal", name: "Normal", type: "vec3" }],
        helpers: ["normalPerturb"],
        emit(ctx) {
          return {
            normal: ctx.emitVar("vec3", `perturbNormal(vWorldPos, vWorldNormal, ${ctx.in("height", "float")}, ${ctx.in("strength", "float")})`)
          };
        }
      });
      reg({
        type: "HemisphereLight",
        title: "Hemisphere Light",
        titleKo: "\uBC18\uAD6C \uD658\uACBD\uAD11 (Hemisphere)",
        category: "lighting",
        keywords: ["ambient", "sky", "ground", "ibl", "\uD658\uACBD\uAD11", "\uD558\uB298"],
        inputs: [
          { id: "normal", name: "Normal", type: "vec3", default: null, fallbackExpr: "normalize(vWorldNormal)" },
          { id: "sky", name: "SkyColor", type: "vec3", default: [0.45, 0.72, 1] },
          { id: "ground", name: "GroundColor", type: "vec3", default: [0.12, 0.1, 0.16] }
        ],
        outputs: [{ id: "rgb", name: "RGB", type: "vec3" }],
        emit(ctx) {
          return {
            rgb: ctx.emitVar("vec3", `mix(${ctx.in("ground", "vec3")}, ${ctx.in("sky", "vec3")}, normalize(${ctx.in("normal", "vec3")}).y * 0.5 + 0.5)`)
          };
        }
      });
      reg({
        type: "CustomGLSL",
        title: "Custom GLSL",
        titleKo: "\uCEE4\uC2A4\uD140 GLSL \uC2DD",
        category: "special",
        keywords: ["code", "expression", "glsl", "custom", "\uCEE4\uC2A4\uD140", "\uC218\uC2DD"],
        inputs: [
          { id: "a", name: "a (float)", type: "float", default: 0.5 },
          { id: "b", name: "b (float)", type: "float", default: 1 },
          { id: "v", name: "v (vec3)", type: "vec3", default: [1, 1, 1] },
          { id: "uv", name: "uv (vec2)", type: "vec2", default: null, fallbackExpr: "vUv" }
        ],
        outputs: [{ id: "out", name: "Out", type: "gen" }],
        params: [
          {
            id: "outputType",
            label: "\uCD9C\uB825 \uD0C0\uC785",
            kind: "select",
            default: "float",
            options: [
              { value: "float", label: "float" },
              { value: "vec2", label: "vec2" },
              { value: "vec3", label: "vec3" },
              { value: "vec4", label: "vec4" }
            ]
          },
          { id: "expression", label: "GLSL \uC2DD (a, b, v, uv, uTime \uC0AC\uC6A9 \uAC00\uB2A5)", kind: "code", default: "0.5 + 0.5 * sin(a * 6.2831 + uTime * b)" }
        ],
        resolveTypes(inTypes, params) {
          const outT = params?.outputType || "float";
          return {
            inputs: { a: "float", b: "float", v: "vec3", uv: "vec2" },
            outputs: { out: outT }
          };
        },
        emit(ctx) {
          const outT = ctx.param("outputType", "float");
          const expr = String(ctx.param("expression", "0.5")).trim() || "0.0";
          const a = ctx.in("a", "float");
          const b = ctx.in("b", "float");
          const v = ctx.in("v", "vec3");
          const uv = ctx.in("uv", "vec2");
          const outVar = ctx.allocVar("custom");
          ctx.emitBlock([
            `${outT} ${outVar};`,
            `{ float a = ${a}; float b = ${b}; vec3 v = ${v}; vec2 uv = ${uv}; ${outVar} = (${expr}); }`
          ]);
          return { out: outVar };
        }
      });
      reg({
        type: "Reroute",
        title: "Reroute",
        titleKo: "\uACBD\uB85C \uC815\uB9AC (Reroute)",
        category: "special",
        keywords: ["dot", "knot", "pass", "\uC815\uB9AC", "\uBD84\uAE30"],
        compact: true,
        inputs: [{ id: "in", name: "In", type: "gen", default: 0 }],
        outputs: [{ id: "out", name: "Out", type: "gen" }],
        resolveTypes(inTypes) {
          const t = resolveGenType([inTypes.in]);
          return { inputs: { in: t }, outputs: { out: t } };
        },
        emit(ctx) {
          const t = ctx.resolved.outputs.out;
          return { out: ctx.in("in", t) };
        }
      });
      reg({
        type: "Output",
        title: "Surface Output",
        titleKo: "\uCD5C\uC885 \uCD9C\uB825 (Output)",
        category: "special",
        singleton: true,
        noPreview: false,
        keywords: ["master", "output", "material", "pbr", "\uCD9C\uB825", "\uBA38\uD2F0\uB9AC\uC5BC"],
        inputs: [
          { id: "baseColor", name: "BaseColor", type: "vec3", default: [0.72, 0.76, 0.84] },
          { id: "emission", name: "Emission", type: "vec3", default: [0, 0, 0] },
          { id: "alpha", name: "Alpha", type: "float", default: 1 },
          { id: "roughness", name: "Roughness", type: "float", default: 0.35 },
          { id: "metallic", name: "Metallic", type: "float", default: 0 },
          { id: "normal", name: "Normal", type: "vec3", default: null, fallbackExpr: "normalize(vWorldNormal)" },
          { id: "vertexOffset", name: "VertexOffset", type: "vec3", default: [0, 0, 0] }
        ],
        outputs: [],
        params: [
          {
            id: "surfaceMode",
            label: "\uC170\uC774\uB529 \uBAA8\uB4DC",
            kind: "select",
            default: "lit",
            options: [
              { value: "lit", label: "Lit (PBR \uC870\uBA85)" },
              { value: "unlit", label: "Unlit (\uCEE4\uC2A4\uD140\xB7\uBC1C\uAD11)" }
            ]
          },
          { id: "doubleSided", label: "\uC591\uBA74 \uB80C\uB354\uB9C1", kind: "bool", default: false },
          { id: "alphaClip", label: "\uC54C\uD30C \uCEF7\uC544\uC6C3 (Clip)", kind: "float", default: 0, min: 0, max: 0.99, step: 0.01 }
        ],
        emit() {
          return {};
        }
      });
      reg({
        type: "Subgraph",
        title: "Subgraph",
        titleKo: "\uC11C\uBE0C\uADF8\uB798\uD504",
        category: "special",
        internalOnly: true,
        keywords: ["group", "subgraph", "module", "\uC11C\uBE0C\uADF8\uB798\uD504", "\uADF8\uB8F9"],
        inputs: [],
        outputs: [],
        params: [{ id: "name", label: "\uC11C\uBE0C\uADF8\uB798\uD504 \uC774\uB984", kind: "text", default: "Subgraph" }],
        emit() {
          return {};
        }
      });
      reg({
        type: "SubgraphInput",
        title: "Subgraph Input",
        titleKo: "\uC11C\uBE0C\uADF8\uB798\uD504 \uC785\uB825",
        category: "special",
        internalOnly: true,
        singleton: true,
        inputs: [],
        outputs: [],
        params: [],
        emit() {
          return {};
        }
      });
      reg({
        type: "SubgraphOutput",
        title: "Subgraph Output",
        titleKo: "\uC11C\uBE0C\uADF8\uB798\uD504 \uCD9C\uB825",
        category: "special",
        internalOnly: true,
        singleton: true,
        inputs: [],
        outputs: [],
        params: [],
        emit() {
          return {};
        }
      });
      NODE_DEF_MAP = Object.fromEntries(defs.map((d) => [d.type, d]));
      CREATABLE_NODE_DEFS = defs.filter((d) => !d.internalOnly && !d.singleton);
    }
  });

  // out/src/core/graph.js
  function deepClone(obj) {
    if (obj === null || typeof obj !== "object") return obj;
    if (Array.isArray(obj)) return obj.map(deepClone);
    const out = {};
    for (const k of Object.keys(obj)) {
      out[k] = deepClone(obj[k]);
    }
    return out;
  }
  function createEmptyDoc(name = "Untitled Shader", includeOutput = true) {
    const doc = {
      version: 1,
      name,
      nextId: 1,
      nodes: [],
      edges: [],
      comments: [],
      subgraphs: {}
    };
    if (includeOutput) {
      doc.nodes.push({
        id: "n1",
        type: "Output",
        x: 520,
        y: 120,
        params: getDefaultParams("Output"),
        inputs: {}
      });
      doc.nextId = 2;
    }
    return doc;
  }
  function allocId(doc, prefix = "n") {
    const id = `${prefix}${doc.nextId++}`;
    return id;
  }
  function getScope(doc, scopeId = null) {
    if (!scopeId) return doc;
    return doc.subgraphs?.[scopeId] || doc;
  }
  function findNode(scope, id) {
    return scope.nodes.find((n) => n.id === id) || null;
  }
  function resolveScopeTypes(doc, scopeId = null) {
    const scope = getScope(doc, scopeId);
    const nodeMap = new Map(scope.nodes.map((n) => [n.id, n]));
    const inEdges = /* @__PURE__ */ new Map();
    for (const e of scope.edges) {
      let m = inEdges.get(e.toNode);
      if (!m) {
        m = /* @__PURE__ */ new Map();
        inEdges.set(e.toNode, m);
      }
      m.set(e.toPort, e);
    }
    const indeg = new Map(scope.nodes.map((n) => [n.id, 0]));
    const adj = new Map(scope.nodes.map((n) => [n.id, []]));
    for (const e of scope.edges) {
      if (nodeMap.has(e.fromNode) && nodeMap.has(e.toNode)) {
        adj.get(e.fromNode).push(e.toNode);
        indeg.set(e.toNode, (indeg.get(e.toNode) || 0) + 1);
      }
    }
    const queue = [];
    for (const [id, d] of indeg) if (d === 0) queue.push(id);
    const order = [];
    while (queue.length) {
      const u = queue.shift();
      order.push(u);
      for (const v of adj.get(u) || []) {
        const nd = indeg.get(v) - 1;
        indeg.set(v, nd);
        if (nd === 0) queue.push(v);
      }
    }
    for (const n of scope.nodes) {
      if (!order.includes(n.id)) order.push(n.id);
    }
    const resolved = /* @__PURE__ */ new Map();
    for (const id of order) {
      const node = nodeMap.get(id);
      if (!node) continue;
      const def = NODE_DEF_MAP[node.type];
      const ports = getNodePorts(node, doc);
      const connInTypes = {};
      const incoming = inEdges.get(id);
      for (const inp of ports.inputs) {
        const edge = incoming?.get(inp.id);
        if (edge) {
          const srcRes = resolved.get(edge.fromNode);
          const srcT = srcRes?.outputs?.[edge.fromPort];
          if (srcT && srcT !== "gen") {
            connInTypes[inp.id] = srcT;
          }
        }
      }
      if (def?.resolveTypes) {
        const r = def.resolveTypes(connInTypes, node.params);
        resolved.set(id, r);
      } else {
        const inputs = {};
        const outputs = {};
        for (const p of ports.inputs) inputs[p.id] = connInTypes[p.id] || (p.type === "gen" ? "float" : p.type);
        for (const p of ports.outputs) outputs[p.id] = p.type === "gen" ? "float" : p.type;
        resolved.set(id, { inputs, outputs });
      }
    }
    return resolved;
  }
  function detectCyclePath(scope, fromNode, toNode) {
    if (fromNode === toNode) return [fromNode];
    const adj = /* @__PURE__ */ new Map();
    for (const e of scope.edges) {
      let list = adj.get(e.fromNode);
      if (!list) {
        list = [];
        adj.set(e.fromNode, list);
      }
      list.push(e.toNode);
    }
    const visited = /* @__PURE__ */ new Set([toNode]);
    const parent = /* @__PURE__ */ new Map();
    const queue = [toNode];
    while (queue.length) {
      const cur = queue.shift();
      for (const nxt of adj.get(cur) || []) {
        if (nxt === fromNode) {
          const path = [fromNode];
          let p = cur;
          while (p !== void 0) {
            path.push(p);
            p = parent.get(p);
          }
          path.reverse();
          return path;
        }
        if (!visited.has(nxt)) {
          visited.add(nxt);
          parent.set(nxt, cur);
          queue.push(nxt);
        }
      }
    }
    return null;
  }
  function validateConnection(doc, scopeId, fromNodeId, fromPortId, toNodeId, toPortId, opts = {}) {
    const scope = getScope(doc, scopeId);
    const srcNode = findNode(scope, fromNodeId);
    const dstNode = findNode(scope, toNodeId);
    if (!srcNode || !dstNode) {
      return { ok: false, reason: "\uC5F0\uACB0 \uB300\uC0C1 \uB178\uB4DC\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC5B4\uC694." };
    }
    if (fromNodeId === toNodeId) {
      return { ok: false, reason: "\uAC19\uC740 \uB178\uB4DC\uC758 \uCD9C\uB825\uACFC \uC785\uB825\uC740 \uC9C1\uC811 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC5B4\uC694 (\uC790\uAE30 \uC21C\uD658)." };
    }
    const srcPorts = getNodePorts(srcNode, doc);
    const dstPorts = getNodePorts(dstNode, doc);
    const outPort = srcPorts.outputs.find((p) => p.id === fromPortId);
    const inPort = dstPorts.inputs.find((p) => p.id === toPortId);
    if (!outPort) {
      return { ok: false, reason: "\uCD9C\uB825 \uD3EC\uD2B8\uAC00 \uC544\uB2C8\uAC70\uB098 \uC874\uC7AC\uD558\uC9C0 \uC54A\uB294 \uD3EC\uD2B8\uC608\uC694." };
    }
    if (!inPort) {
      return { ok: false, reason: "\uC785\uB825 \uD3EC\uD2B8\uAC00 \uC544\uB2C8\uAC70\uB098 \uC874\uC7AC\uD558\uC9C0 \uC54A\uB294 \uD3EC\uD2B8\uC608\uC694." };
    }
    const dup = scope.edges.find(
      (e) => e.fromNode === fromNodeId && e.fromPort === fromPortId && e.toNode === toNodeId && e.toPort === toPortId
    );
    if (dup && !opts.allowDuplicate) {
      return { ok: false, reason: "\uC774\uBBF8 \uC5F0\uACB0\uB41C \uD3EC\uD2B8\uC608\uC694." };
    }
    const checkScope = {
      edges: scope.edges.filter((e) => !(e.toNode === toNodeId && e.toPort === toPortId))
    };
    const cycle = detectCyclePath(checkScope, fromNodeId, toNodeId);
    if (cycle) {
      const names = cycle.map((id) => {
        const n = findNode(scope, id);
        return n ? NODE_DEF_MAP[n.type]?.title || n.type : id;
      });
      return {
        ok: false,
        reason: `\uC21C\uD658 \uC5F0\uACB0(\uC0AC\uC774\uD074)\uC740 \uD5C8\uC6A9\uB418\uC9C0 \uC54A\uC544\uC694: ${names.join(" \u2192 ")} \u2192 ${NODE_DEF_MAP[dstNode.type]?.title || dstNode.type}`
      };
    }
    const resolved = opts.resolved || resolveScopeTypes(doc, scopeId);
    const resolvedOut = resolved.get(fromNodeId)?.outputs?.[fromPortId] || outPort.type;
    const typeCheck = canConnectTypes(resolvedOut, inPort);
    if (!typeCheck.ok) {
      return { ok: false, reason: typeCheck.reason };
    }
    return { ok: true, cast: typeCheck.cast, fromType: resolvedOut, toType: inPort.type };
  }
  function findSplicePorts(doc, scopeId, nodeId, edge) {
    const scope = getScope(doc, scopeId);
    const node = findNode(scope, nodeId);
    if (!node || !edge) return null;
    if (edge.fromNode === nodeId || edge.toNode === nodeId) return null;
    const ports = getNodePorts(node, doc);
    if (!ports.inputs.length || !ports.outputs.length) return null;
    const tempScope = {
      nodes: scope.nodes,
      edges: scope.edges.filter((e) => e.id !== edge.id)
    };
    const tempDoc = scopeId ? { ...doc, subgraphs: { ...doc.subgraphs, [scopeId]: tempScope } } : { ...doc, edges: tempScope.edges };
    const resolved = resolveScopeTypes(tempDoc, scopeId);
    for (const inp of ports.inputs) {
      const c1 = validateConnection(tempDoc, scopeId, edge.fromNode, edge.fromPort, nodeId, inp.id, { resolved });
      if (!c1.ok) continue;
      const def = NODE_DEF_MAP[node.type];
      let nodeOutTypes = {};
      if (def?.resolveTypes) {
        const r = def.resolveTypes({ [inp.id]: c1.fromType }, node.params);
        nodeOutTypes = r.outputs;
      } else {
        for (const o of ports.outputs) nodeOutTypes[o.id] = o.type;
      }
      for (const outp of ports.outputs) {
        const dstNode = findNode(scope, edge.toNode);
        const dstIn = getNodePorts(dstNode, doc).inputs.find((p) => p.id === edge.toPort);
        if (!dstIn) continue;
        const outT = nodeOutTypes[outp.id] || outp.type;
        const tc = canConnectTypes(outT, dstIn);
        if (!tc.ok) continue;
        const cycle = detectCyclePath(tempScope, nodeId, edge.toNode);
        if (cycle) continue;
        const cycle2 = detectCyclePath(tempScope, edge.fromNode, nodeId);
        if (cycle2) continue;
        return { inPortId: inp.id, outPortId: outp.id };
      }
    }
    return null;
  }
  function filterNodesForWire(nodeDefs, dragKind, portType, portDef = null) {
    const results = [];
    for (const def of nodeDefs) {
      if (dragKind === "output") {
        const match = (def.inputs || []).find((inp) => canConnectTypes(portType, inp).ok);
        if (match) results.push({ def, targetPortId: match.id });
      } else {
        const targetPort = portDef || { type: portType };
        const match = (def.outputs || []).find((outp) => {
          const concrete = outp.type === "gen" ? "float" : outp.type;
          return canConnectTypes(concrete, targetPort).ok;
        });
        if (match) results.push({ def, targetPortId: match.id });
      }
    }
    return results;
  }
  function computeAutoLayout(doc, scopeId = null) {
    const scope = getScope(doc, scopeId);
    if (!scope.nodes.length) return /* @__PURE__ */ new Map();
    const nodeMap = new Map(scope.nodes.map((n) => [n.id, n]));
    const outs = new Map(scope.nodes.map((n) => [n.id, []]));
    const ins = new Map(scope.nodes.map((n) => [n.id, []]));
    for (const e of scope.edges) {
      if (nodeMap.has(e.fromNode) && nodeMap.has(e.toNode)) {
        outs.get(e.fromNode).push(e.toNode);
        ins.get(e.toNode).push(e.fromNode);
      }
    }
    const layer = /* @__PURE__ */ new Map();
    const memo = /* @__PURE__ */ new Map();
    function distToSink(id, visiting = /* @__PURE__ */ new Set()) {
      if (memo.has(id)) return memo.get(id);
      if (visiting.has(id)) return 0;
      visiting.add(id);
      const nexts = outs.get(id) || [];
      let best = 0;
      for (const nx of nexts) {
        best = Math.max(best, 1 + distToSink(nx, visiting));
      }
      visiting.delete(id);
      memo.set(id, best);
      return best;
    }
    let maxDist = 0;
    for (const n of scope.nodes) {
      const d = distToSink(n.id);
      maxDist = Math.max(maxDist, d);
    }
    for (const n of scope.nodes) {
      let col = maxDist - memo.get(n.id);
      if (n.type === "Output" || n.type === "SubgraphOutput") col = maxDist;
      if (n.type === "SubgraphInput") col = 0;
      layer.set(n.id, col);
    }
    const columns = /* @__PURE__ */ new Map();
    for (const n of scope.nodes) {
      const c = layer.get(n.id);
      if (!columns.has(c)) columns.set(c, []);
      columns.get(c).push(n);
    }
    const sortedCols = [...columns.keys()].sort((a, b) => a - b);
    for (const c of sortedCols) {
      columns.get(c).sort((a, b) => a.y - b.y);
    }
    const yIndex = /* @__PURE__ */ new Map();
    const refreshIndex = () => {
      for (const c of sortedCols) {
        columns.get(c).forEach((n, i) => yIndex.set(n.id, i));
      }
    };
    refreshIndex();
    for (let pass = 0; pass < 3; pass++) {
      for (const c of sortedCols) {
        const list = columns.get(c);
        list.sort((a, b) => {
          const score = (n) => {
            const parents = ins.get(n.id) || [];
            if (!parents.length) return yIndex.get(n.id) ?? 0;
            return parents.reduce((s, p) => s + (yIndex.get(p) ?? 0), 0) / parents.length;
          };
          return score(a) - score(b);
        });
        refreshIndex();
      }
      for (let i = sortedCols.length - 1; i >= 0; i--) {
        const list = columns.get(sortedCols[i]);
        list.sort((a, b) => {
          const score = (n) => {
            const kids = outs.get(n.id) || [];
            if (!kids.length) return yIndex.get(n.id) ?? 0;
            return kids.reduce((s, k) => s + (yIndex.get(k) ?? 0), 0) / kids.length;
          };
          return score(a) - score(b);
        });
        refreshIndex();
      }
    }
    const estimateHeight = (n) => {
      const ports = getNodePorts(n, doc);
      const rows = Math.max(ports.inputs.length, ports.outputs.length, 1);
      const def = NODE_DEF_MAP[n.type];
      if (def?.compact) return 44;
      return 36 + rows * 22 + 78;
    };
    const COL_GAP = 260;
    const ROW_GAP = 28;
    const positions = /* @__PURE__ */ new Map();
    for (let ci = 0; ci < sortedCols.length; ci++) {
      const list = columns.get(sortedCols[ci]);
      const heights = list.map(estimateHeight);
      const totalH = heights.reduce((a, b) => a + b, 0) + Math.max(0, list.length - 1) * ROW_GAP;
      let cy = -totalH / 2;
      for (let i = 0; i < list.length; i++) {
        positions.set(list[i].id, {
          x: Math.round(ci * COL_GAP),
          y: Math.round(cy)
        });
        cy += heights[i] + ROW_GAP;
      }
    }
    return positions;
  }
  var MAX_HISTORY, GraphStore;
  var init_graph = __esm({
    "out/src/core/graph.js"() {
      init_types();
      init_nodes();
      MAX_HISTORY = 300;
      GraphStore = class {
        constructor(initialDoc = null) {
          this.doc = initialDoc ? deepClone(initialDoc) : createEmptyDoc();
          this.scopeStack = [];
          this.selectedNodeIds = /* @__PURE__ */ new Set();
          this.selectedCommentId = null;
          this.selectedEdgeId = null;
          this.focusedPort = null;
          this.clipboard = null;
          this.undoStack = [];
          this.redoStack = [];
          this.listeners = /* @__PURE__ */ new Set();
          this._resolvedCache = null;
          this._dirtyCompile = true;
        }
        get scopeId() {
          return this.scopeStack.length ? this.scopeStack[this.scopeStack.length - 1] : null;
        }
        get scope() {
          return getScope(this.doc, this.scopeId);
        }
        onChange(fn) {
          this.listeners.add(fn);
          return () => this.listeners.delete(fn);
        }
        emit(detail = { structural: true }) {
          this._resolvedCache = null;
          if (detail.structural !== false) this._dirtyCompile = true;
          for (const fn of this.listeners) fn(detail);
        }
        getResolvedTypes() {
          if (!this._resolvedCache) {
            this._resolvedCache = resolveScopeTypes(this.doc, this.scopeId);
          }
          return this._resolvedCache;
        }
        snapshot() {
          return deepClone(this.doc);
        }
        pushHistory(prevSnapshot = null) {
          const snap = prevSnapshot || this.snapshot();
          this.undoStack.push(snap);
          if (this.undoStack.length > MAX_HISTORY) {
            this.undoStack.shift();
          }
          this.redoStack.length = 0;
        }
        canUndo() {
          return this.undoStack.length > 0;
        }
        canRedo() {
          return this.redoStack.length > 0;
        }
        undo() {
          if (!this.undoStack.length) return false;
          this.redoStack.push(this.snapshot());
          if (this.redoStack.length > MAX_HISTORY) this.redoStack.shift();
          this.doc = this.undoStack.pop();
          this.scopeStack = this.scopeStack.filter((id) => !!this.doc.subgraphs?.[id]);
          this._pruneSelection();
          this.emit({ structural: true, reason: "undo" });
          return true;
        }
        redo() {
          if (!this.redoStack.length) return false;
          this.undoStack.push(this.snapshot());
          if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
          this.doc = this.redoStack.pop();
          this.scopeStack = this.scopeStack.filter((id) => !!this.doc.subgraphs?.[id]);
          this._pruneSelection();
          this.emit({ structural: true, reason: "redo" });
          return true;
        }
        loadDoc(newDoc, clearHistory = true) {
          this.doc = deepClone(newDoc);
          this.scopeStack = [];
          this.selectedNodeIds.clear();
          this.selectedCommentId = null;
          this.selectedEdgeId = null;
          this.focusedPort = null;
          if (clearHistory) {
            this.undoStack.length = 0;
            this.redoStack.length = 0;
          }
          this.emit({ structural: true, reason: "load" });
        }
        _pruneSelection() {
          const scope = this.scope;
          const nodeIds = new Set(scope.nodes.map((n) => n.id));
          for (const id of [...this.selectedNodeIds]) {
            if (!nodeIds.has(id)) this.selectedNodeIds.delete(id);
          }
          if (this.selectedCommentId && !scope.comments.some((c) => c.id === this.selectedCommentId)) {
            this.selectedCommentId = null;
          }
          if (this.selectedEdgeId && !scope.edges.some((e) => e.id === this.selectedEdgeId)) {
            this.selectedEdgeId = null;
          }
          if (this.focusedPort && !nodeIds.has(this.focusedPort.nodeId)) {
            this.focusedPort = null;
          }
        }
        enterSubgraph(subgraphId) {
          if (!this.doc.subgraphs?.[subgraphId]) return false;
          this.scopeStack.push(subgraphId);
          this.selectedNodeIds.clear();
          this.selectedCommentId = null;
          this.selectedEdgeId = null;
          this.focusedPort = null;
          this.emit({ structural: false, reason: "scope" });
          return true;
        }
        exitSubgraph(toDepth = null) {
          if (!this.scopeStack.length) return false;
          if (toDepth === null) this.scopeStack.pop();
          else this.scopeStack = this.scopeStack.slice(0, Math.max(0, toDepth));
          this.selectedNodeIds.clear();
          this.selectedCommentId = null;
          this.selectedEdgeId = null;
          this.focusedPort = null;
          this.emit({ structural: false, reason: "scope" });
          return true;
        }
        addNode(type, x, y, extra = {}, recordHistory = true) {
          const def = NODE_DEF_MAP[type];
          if (!def) return null;
          if (def.singleton && this.scope.nodes.some((n) => n.type === type)) {
            return null;
          }
          if (recordHistory) this.pushHistory();
          const node = {
            id: allocId(this.doc, "n"),
            type,
            x: Math.round(x),
            y: Math.round(y),
            params: { ...getDefaultParams(type), ...extra.params || {} },
            inputs: deepClone(extra.inputs || {})
          };
          if (extra.label) node.label = extra.label;
          this.scope.nodes.push(node);
          this.emit({ structural: true, reason: "addNode", nodeId: node.id });
          return node;
        }
        removeNodes(ids, recordHistory = true) {
          const scope = this.scope;
          const delSet = new Set(
            [...ids].filter((id) => {
              const n = findNode(scope, id);
              if (!n) return false;
              const def = NODE_DEF_MAP[n.type];
              return !def?.singleton;
            })
          );
          if (!delSet.size) return false;
          if (recordHistory) this.pushHistory();
          scope.nodes = scope.nodes.filter((n) => !delSet.has(n.id));
          scope.edges = scope.edges.filter((e) => !delSet.has(e.fromNode) && !delSet.has(e.toNode));
          for (const id of delSet) this.selectedNodeIds.delete(id);
          if (this.focusedPort && delSet.has(this.focusedPort.nodeId)) this.focusedPort = null;
          this.emit({ structural: true, reason: "removeNodes" });
          return true;
        }
        moveNodes(deltas, recordHistory = true, prevSnapshot = null) {
          const scope = this.scope;
          let moved = false;
          const snap = recordHistory ? prevSnapshot || this.snapshot() : null;
          for (const [id, pos] of deltas) {
            const n = findNode(scope, id);
            if (n && (n.x !== Math.round(pos.x) || n.y !== Math.round(pos.y))) {
              n.x = Math.round(pos.x);
              n.y = Math.round(pos.y);
              moved = true;
            }
          }
          if (moved) {
            if (recordHistory) this.pushHistory(snap);
            this.emit({ structural: false, reason: "moveNodes" });
          }
          return moved;
        }
        connect(fromNode, fromPort, toNode, toPort, recordHistory = true) {
          const check = validateConnection(this.doc, this.scopeId, fromNode, fromPort, toNode, toPort);
          if (!check.ok) return { ok: false, reason: check.reason };
          if (recordHistory) this.pushHistory();
          const scope = this.scope;
          scope.edges = scope.edges.filter((e) => !(e.toNode === toNode && e.toPort === toPort));
          const edge = {
            id: allocId(this.doc, "e"),
            fromNode,
            fromPort,
            toNode,
            toPort
          };
          scope.edges.push(edge);
          this.emit({ structural: true, reason: "connect", edgeId: edge.id });
          return { ok: true, edge, cast: check.cast };
        }
        disconnectEdge(edgeId, recordHistory = true) {
          const scope = this.scope;
          const idx = scope.edges.findIndex((e) => e.id === edgeId);
          if (idx === -1) return false;
          if (recordHistory) this.pushHistory();
          scope.edges.splice(idx, 1);
          if (this.selectedEdgeId === edgeId) this.selectedEdgeId = null;
          this.emit({ structural: true, reason: "disconnect" });
          return true;
        }
        disconnectPort(nodeId, side, portId, recordHistory = true) {
          const scope = this.scope;
          const matching = scope.edges.filter(
            (e) => side === "in" ? e.toNode === nodeId && e.toPort === portId : e.fromNode === nodeId && e.fromPort === portId
          );
          if (!matching.length) return false;
          if (recordHistory) this.pushHistory();
          const removeIds = new Set(matching.map((e) => e.id));
          scope.edges = scope.edges.filter((e) => !removeIds.has(e.id));
          this.emit({ structural: true, reason: "disconnect" });
          return true;
        }
        insertNodeOnEdge(nodeId, edgeId, recordHistory = true) {
          const scope = this.scope;
          const edge = scope.edges.find((e) => e.id === edgeId);
          if (!edge) return false;
          const ports = findSplicePorts(this.doc, this.scopeId, nodeId, edge);
          if (!ports) return false;
          if (recordHistory) this.pushHistory();
          scope.edges = scope.edges.filter(
            (e) => e.id !== edgeId && !(e.toNode === nodeId && e.toPort === ports.inPortId)
          );
          scope.edges.push({
            id: allocId(this.doc, "e"),
            fromNode: edge.fromNode,
            fromPort: edge.fromPort,
            toNode: nodeId,
            toPort: ports.inPortId
          });
          scope.edges.push({
            id: allocId(this.doc, "e"),
            fromNode: nodeId,
            fromPort: ports.outPortId,
            toNode: edge.toNode,
            toPort: edge.toPort
          });
          this.emit({ structural: true, reason: "splice" });
          return true;
        }
        setParam(nodeId, key, value, recordHistory = true, prevSnapshot = null) {
          const node = findNode(this.scope, nodeId);
          if (!node) return false;
          if (JSON.stringify(node.params?.[key]) === JSON.stringify(value)) return false;
          if (recordHistory) this.pushHistory(prevSnapshot);
          if (!node.params) node.params = {};
          node.params[key] = deepClone(value);
          if (node.type === "Subgraph" && key === "name" && this.doc.subgraphs?.[node.params.subgraphId]) {
            this.doc.subgraphs[node.params.subgraphId].name = String(value || "Subgraph");
          }
          this.emit({ structural: true, reason: "setParam", nodeId });
          return true;
        }
        setInputDefault(nodeId, portId, value, recordHistory = true, prevSnapshot = null) {
          const node = findNode(this.scope, nodeId);
          if (!node) return false;
          if (!node.inputs) node.inputs = {};
          if (JSON.stringify(node.inputs[portId]) === JSON.stringify(value)) return false;
          if (recordHistory) this.pushHistory(prevSnapshot);
          node.inputs[portId] = deepClone(value);
          this.emit({ structural: true, reason: "setInputDefault", nodeId });
          return true;
        }
        setNodeLabel(nodeId, label, recordHistory = true) {
          const node = findNode(this.scope, nodeId);
          if (!node) return false;
          if (recordHistory) this.pushHistory();
          node.label = label;
          this.emit({ structural: false, reason: "label", nodeId });
          return true;
        }
        addComment(x, y, w = 320, h = 220, title = "\uCF54\uBA58\uD2B8 \uADF8\uB8F9", color = "#3b82f6", recordHistory = true) {
          if (recordHistory) this.pushHistory();
          const comment = {
            id: allocId(this.doc, "c"),
            x: Math.round(x),
            y: Math.round(y),
            w: Math.max(160, Math.round(w)),
            h: Math.max(100, Math.round(h)),
            title,
            color
          };
          this.scope.comments.push(comment);
          this.selectedCommentId = comment.id;
          this.emit({ structural: false, reason: "addComment" });
          return comment;
        }
        updateComment(id, patch, recordHistory = true, prevSnapshot = null) {
          const c = this.scope.comments.find((x) => x.id === id);
          if (!c) return false;
          if (recordHistory) this.pushHistory(prevSnapshot);
          Object.assign(c, patch);
          c.x = Math.round(c.x);
          c.y = Math.round(c.y);
          c.w = Math.max(140, Math.round(c.w));
          c.h = Math.max(90, Math.round(c.h));
          this.emit({ structural: false, reason: "updateComment" });
          return true;
        }
        removeComment(id, recordHistory = true) {
          const idx = this.scope.comments.findIndex((x) => x.id === id);
          if (idx === -1) return false;
          if (recordHistory) this.pushHistory();
          this.scope.comments.splice(idx, 1);
          if (this.selectedCommentId === id) this.selectedCommentId = null;
          this.emit({ structural: false, reason: "removeComment" });
          return true;
        }
        copySelection() {
          const scope = this.scope;
          const nodes = scope.nodes.filter((n) => this.selectedNodeIds.has(n.id) && !NODE_DEF_MAP[n.type]?.singleton);
          if (!nodes.length) return false;
          const ids = new Set(nodes.map((n) => n.id));
          const edges = scope.edges.filter((e) => ids.has(e.fromNode) && ids.has(e.toNode));
          this.clipboard = deepClone({ nodes, edges });
          return true;
        }
        pasteClipboard(offsetX = 48, offsetY = 48, recordHistory = true) {
          if (!this.clipboard?.nodes?.length) return [];
          if (recordHistory) this.pushHistory();
          const idMap = /* @__PURE__ */ new Map();
          const created = [];
          for (const src of this.clipboard.nodes) {
            const nid = allocId(this.doc, "n");
            idMap.set(src.id, nid);
            const clone = deepClone(src);
            clone.id = nid;
            clone.x = Math.round(clone.x + offsetX);
            clone.y = Math.round(clone.y + offsetY);
            this.scope.nodes.push(clone);
            created.push(clone);
          }
          for (const e of this.clipboard.edges) {
            const fn = idMap.get(e.fromNode);
            const tn = idMap.get(e.toNode);
            if (fn && tn) {
              this.scope.edges.push({
                id: allocId(this.doc, "e"),
                fromNode: fn,
                fromPort: e.fromPort,
                toNode: tn,
                toPort: e.toPort
              });
            }
          }
          this.selectedNodeIds = new Set(created.map((n) => n.id));
          for (const n of this.clipboard.nodes) {
            n.x += 24;
            n.y += 24;
          }
          this.emit({ structural: true, reason: "paste" });
          return created;
        }
        /**
         * Collapse currently selected nodes into a reusable Subgraph node and rewire outer boundaries.
         */
        groupIntoSubgraph(nodeIds = null, name = null, recordHistory = true) {
          const scope = this.scope;
          const ids = new Set(
            [...nodeIds || this.selectedNodeIds].filter((id) => {
              const n = findNode(scope, id);
              return n && !NODE_DEF_MAP[n.type]?.singleton;
            })
          );
          if (ids.size < 1) return null;
          if (recordHistory) this.pushHistory();
          const resolved = resolveScopeTypes(this.doc, this.scopeId);
          const sgId = allocId(this.doc, "sg");
          const sgName = name || `Subgraph ${Object.keys(this.doc.subgraphs).length + 1}`;
          const selectedNodes = scope.nodes.filter((n) => ids.has(n.id));
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          for (const n of selectedNodes) {
            minX = Math.min(minX, n.x);
            minY = Math.min(minY, n.y);
            maxX = Math.max(maxX, n.x);
            maxY = Math.max(maxY, n.y);
          }
          const centerX = Math.round((minX + maxX) / 2);
          const centerY = Math.round((minY + maxY) / 2);
          const internalEdges = [];
          const incomingEdges = [];
          const outgoingEdges = [];
          const keptOuterEdges = [];
          for (const e of scope.edges) {
            const fIn = ids.has(e.fromNode);
            const tIn = ids.has(e.toNode);
            if (fIn && tIn) internalEdges.push(e);
            else if (!fIn && tIn) incomingEdges.push(e);
            else if (fIn && !tIn) outgoingEdges.push(e);
            else keptOuterEdges.push(e);
          }
          const sgInNodeId = allocId(this.doc, "n");
          const sgOutNodeId = allocId(this.doc, "n");
          const sgInputs = [];
          const sgOutputs = [];
          const inKeyToPort = /* @__PURE__ */ new Map();
          const outerIncomingRewire = [];
          for (const e of incomingEdges) {
            const key = `${e.fromNode}:${e.fromPort}`;
            let portId = inKeyToPort.get(key);
            if (!portId) {
              const srcT = resolved.get(e.fromNode)?.outputs?.[e.fromPort] || "float";
              const dstNode = findNode(scope, e.toNode);
              const dstPortDef = getNodePorts(dstNode, this.doc).inputs.find((p) => p.id === e.toPort);
              portId = `in_${sgInputs.length + 1}`;
              sgInputs.push({
                id: portId,
                name: dstPortDef?.name || `In ${sgInputs.length + 1}`,
                type: srcT === "gen" ? "float" : srcT,
                default: defaultForType(srcT)
              });
              inKeyToPort.set(key, portId);
              outerIncomingRewire.push({ fromNode: e.fromNode, fromPort: e.fromPort, toPort: portId });
            }
            internalEdges.push({
              id: allocId(this.doc, "e"),
              fromNode: sgInNodeId,
              fromPort: portId,
              toNode: e.toNode,
              toPort: e.toPort
            });
          }
          const outKeyToPort = /* @__PURE__ */ new Map();
          const outerOutgoingRewire = [];
          for (const e of outgoingEdges) {
            const key = `${e.fromNode}:${e.fromPort}`;
            let portId = outKeyToPort.get(key);
            if (!portId) {
              const srcT = resolved.get(e.fromNode)?.outputs?.[e.fromPort] || "float";
              const srcNode = findNode(scope, e.fromNode);
              const srcPortDef = getNodePorts(srcNode, this.doc).outputs.find((p) => p.id === e.fromPort);
              portId = `out_${sgOutputs.length + 1}`;
              sgOutputs.push({
                id: portId,
                name: srcPortDef?.name || `Out ${sgOutputs.length + 1}`,
                type: srcT === "gen" ? "float" : srcT,
                default: defaultForType(srcT)
              });
              outKeyToPort.set(key, portId);
              internalEdges.push({
                id: allocId(this.doc, "e"),
                fromNode: e.fromNode,
                fromPort: e.fromPort,
                toNode: sgOutNodeId,
                toPort: portId
              });
            }
            outerOutgoingRewire.push({ fromPort: portId, toNode: e.toNode, toPort: e.toPort });
          }
          if (!sgOutputs.length) {
            const last = selectedNodes[selectedNodes.length - 1];
            const lastOut = getNodePorts(last, this.doc).outputs[0];
            const outT = lastOut && resolved.get(last.id)?.outputs?.[lastOut.id] || "float";
            sgOutputs.push({ id: "out_1", name: "Out", type: outT === "gen" ? "float" : outT, default: defaultForType(outT) });
            if (lastOut) {
              internalEdges.push({
                id: allocId(this.doc, "e"),
                fromNode: last.id,
                fromPort: lastOut.id,
                toNode: sgOutNodeId,
                toPort: "out_1"
              });
            }
          }
          const sgNodes = [
            { id: sgInNodeId, type: "SubgraphInput", x: minX - 240, y: centerY, params: { subgraphId: sgId }, inputs: {} },
            ...selectedNodes.map((n) => deepClone(n)),
            { id: sgOutNodeId, type: "SubgraphOutput", x: maxX + 260, y: centerY, params: { subgraphId: sgId }, inputs: {} }
          ];
          this.doc.subgraphs[sgId] = {
            id: sgId,
            name: sgName,
            inputs: sgInputs,
            outputs: sgOutputs,
            nodes: sgNodes,
            edges: internalEdges.map((e) => deepClone(e)),
            comments: []
          };
          const sgNode = {
            id: allocId(this.doc, "n"),
            type: "Subgraph",
            x: centerX,
            y: centerY,
            params: { subgraphId: sgId, name: sgName },
            inputs: {}
          };
          scope.nodes = scope.nodes.filter((n) => !ids.has(n.id));
          scope.nodes.push(sgNode);
          scope.edges = keptOuterEdges;
          for (const r of outerIncomingRewire) {
            scope.edges.push({ id: allocId(this.doc, "e"), fromNode: r.fromNode, fromPort: r.fromPort, toNode: sgNode.id, toPort: r.toPort });
          }
          for (const r of outerOutgoingRewire) {
            scope.edges.push({ id: allocId(this.doc, "e"), fromNode: sgNode.id, fromPort: r.fromPort, toNode: r.toNode, toPort: r.toPort });
          }
          this.selectedNodeIds = /* @__PURE__ */ new Set([sgNode.id]);
          this.emit({ structural: true, reason: "groupSubgraph", nodeId: sgNode.id });
          return sgNode;
        }
        /**
         * Expand a Subgraph instance node back into the current scope.
         */
        ungroupSubgraph(sgNodeId, recordHistory = true) {
          const scope = this.scope;
          const sgNode = findNode(scope, sgNodeId);
          if (!sgNode || sgNode.type !== "Subgraph") return false;
          const sg = this.doc.subgraphs?.[sgNode.params?.subgraphId];
          if (!sg) return false;
          if (recordHistory) this.pushHistory();
          const innerNodes = sg.nodes.filter((n) => n.type !== "SubgraphInput" && n.type !== "SubgraphOutput");
          if (!innerNodes.length) return false;
          const sgInNode = sg.nodes.find((n) => n.type === "SubgraphInput");
          const sgOutNode = sg.nodes.find((n) => n.type === "SubgraphOutput");
          let cx = 0, cy = 0;
          for (const n of innerNodes) {
            cx += n.x;
            cy += n.y;
          }
          cx /= innerNodes.length;
          cy /= innerNodes.length;
          const idMap = /* @__PURE__ */ new Map();
          const spawned = [];
          for (const n of innerNodes) {
            const nid = allocId(this.doc, "n");
            idMap.set(n.id, nid);
            const clone = deepClone(n);
            clone.id = nid;
            clone.x = Math.round(sgNode.x + (n.x - cx));
            clone.y = Math.round(sgNode.y + (n.y - cy));
            scope.nodes.push(clone);
            spawned.push(clone);
          }
          const extIn = /* @__PURE__ */ new Map();
          for (const e of scope.edges) {
            if (e.toNode === sgNodeId) extIn.set(e.toPort, e);
          }
          const extOut = scope.edges.filter((e) => e.fromNode === sgNodeId);
          scope.edges = scope.edges.filter((e) => e.fromNode !== sgNodeId && e.toNode !== sgNodeId);
          scope.nodes = scope.nodes.filter((n) => n.id !== sgNodeId);
          const innerOutMap = /* @__PURE__ */ new Map();
          for (const e of sg.edges) {
            if (sgInNode && e.fromNode === sgInNode.id) {
              const outer = extIn.get(e.fromPort);
              const tn = idMap.get(e.toNode);
              if (outer && tn) {
                scope.edges.push({ id: allocId(this.doc, "e"), fromNode: outer.fromNode, fromPort: outer.fromPort, toNode: tn, toPort: e.toPort });
              }
            } else if (sgOutNode && e.toNode === sgOutNode.id) {
              const fn = idMap.get(e.fromNode);
              if (fn) innerOutMap.set(e.toPort, { fromNode: fn, fromPort: e.fromPort });
            } else {
              const fn = idMap.get(e.fromNode);
              const tn = idMap.get(e.toNode);
              if (fn && tn) {
                scope.edges.push({ id: allocId(this.doc, "e"), fromNode: fn, fromPort: e.fromPort, toNode: tn, toPort: e.toPort });
              }
            }
          }
          for (const oe of extOut) {
            const src = innerOutMap.get(oe.fromPort);
            if (src) {
              scope.edges.push({ id: allocId(this.doc, "e"), fromNode: src.fromNode, fromPort: src.fromPort, toNode: oe.toNode, toPort: oe.toPort });
            }
          }
          this.selectedNodeIds = new Set(spawned.map((n) => n.id));
          this.emit({ structural: true, reason: "ungroupSubgraph" });
          return true;
        }
        addSubgraphPort(subgraphId, side, name, type = "float", recordHistory = true) {
          const sg = this.doc.subgraphs?.[subgraphId];
          if (!sg) return null;
          if (recordHistory) this.pushHistory();
          const list = side === "in" ? sg.inputs : sg.outputs;
          const id = `${side}_${list.length + 1}_${this.doc.nextId++}`;
          const port = { id, name: name || `${side === "in" ? "In" : "Out"} ${list.length + 1}`, type, default: defaultForType(type) };
          list.push(port);
          this.emit({ structural: true, reason: "subgraphPort" });
          return port;
        }
        autoLayout(recordHistory = true) {
          const posMap = computeAutoLayout(this.doc, this.scopeId);
          if (!posMap.size) return false;
          if (recordHistory) this.pushHistory();
          for (const n of this.scope.nodes) {
            const p = posMap.get(n.id);
            if (p) {
              n.x = p.x;
              n.y = p.y;
            }
          }
          this.emit({ structural: false, reason: "autoLayout" });
          return true;
        }
      };
    }
  });

  // out/src/core/glslHelpers.js
  function resolveHelperOrder(requestedSet) {
    const visited = /* @__PURE__ */ new Set();
    const order = [];
    function visit(name) {
      if (visited.has(name) || !GLSL_HELPERS[name]) return;
      visited.add(name);
      for (const dep of GLSL_HELPERS[name].deps) {
        visit(dep);
      }
      order.push(name);
    }
    for (const name of requestedSet) {
      visit(name);
    }
    return order;
  }
  var GLSL_HELPERS;
  var init_glslHelpers = __esm({
    "out/src/core/glslHelpers.js"() {
      GLSL_HELPERS = {
        hash21: {
          deps: [],
          code: `float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}`
        },
        hash22: {
          deps: [],
          code: `vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}`
        },
        valueNoise2D: {
          deps: ["hash21"],
          code: `float valueNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}`
        },
        simplexNoise2D: {
          deps: [],
          code: `vec3 mod289_3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289_2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute_3(vec3 x) { return mod289_3(((x * 34.0) + 1.0) * x); }

float simplexNoise2D(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289_2(i);
  vec3 p = permute_3(permute_3(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 0.5 + 0.5 * clamp(130.0 * dot(m, g), -1.0, 1.0);
}`
        },
        fbm2D: {
          deps: ["simplexNoise2D"],
          code: `float fbm2D(vec2 p, int octaves, float lacunarity, float gain) {
  float sum = 0.0;
  float amp = 0.5;
  float norm = 0.0;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    sum += amp * simplexNoise2D(p);
    norm += amp;
    p = rot * p * lacunarity + vec2(19.19, 7.31);
    amp *= gain;
  }
  return sum / max(norm, 1e-4);
}`
        },
        voronoi2D: {
          deps: ["hash22"],
          code: `// Returns vec3(F1 distance, F2 - F1 edge distance, cell ID)
vec3 voronoi2D(vec2 x, float angleOffset) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float f1 = 8.0;
  float f2 = 8.0;
  float cellId = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = 0.5 + 0.45 * sin(angleOffset + 6.2831853 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        cellId = fract(sin(dot(n + g, vec2(127.1, 311.7))) * 43758.5453);
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  float d1 = sqrt(f1);
  float d2 = sqrt(f2);
  return vec3(d1, d2 - d1, cellId);
}`
        },
        rotate2D: {
          deps: [],
          code: `vec2 rotate2D(vec2 uv, vec2 center, float angle) {
  vec2 p = uv - center;
  float s = sin(angle);
  float c = cos(angle);
  return mat2(c, -s, s, c) * p + center;
}`
        },
        twirlUV: {
          deps: [],
          code: `vec2 twirlUV(vec2 uv, vec2 center, float strength, vec2 offset) {
  vec2 delta = uv - center;
  float angle = strength * length(delta);
  float s = sin(angle);
  float c = cos(angle);
  return vec2(c * delta.x - s * delta.y, s * delta.x + c * delta.y) + center + offset;
}`
        },
        polarCoords: {
          deps: [],
          code: `vec2 polarCoords(vec2 uv, vec2 center, float radialScale, float lengthScale) {
  vec2 delta = uv - center;
  float radius = length(delta) * 2.0 * radialScale;
  float angle = atan(delta.y, delta.x) * (1.0 / 6.2831853) * lengthScale + 0.5;
  return vec2(radius, angle);
}`
        },
        checkerboard: {
          deps: [],
          code: `float checkerboard(vec2 uv, float scale) {
  vec2 c = floor(uv * max(scale, 0.001));
  return mod(c.x + c.y, 2.0);
}`
        },
        wavePattern: {
          deps: ["simplexNoise2D"],
          code: `float wavePattern(vec2 uv, float freq, float phase, float distort) {
  float n = distort > 0.0001 ? (simplexNoise2D(uv * 2.5 + vec2(phase * 0.15, -phase * 0.1)) - 0.5) * distort : 0.0;
  return 0.5 + 0.5 * sin((uv.y + n) * freq * 6.2831853 + phase);
}`
        },
        hsv2rgb: {
          deps: [],
          code: `vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}`
        },
        rgb2hsv: {
          deps: [],
          code: `vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-5;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}`
        },
        hueShift: {
          deps: ["rgb2hsv", "hsv2rgb"],
          code: `vec3 hueShift(vec3 col, float shift) {
  vec3 hsv = rgb2hsv(col);
  hsv.x = fract(hsv.x + shift);
  return hsv2rgb(hsv);
}`
        },
        blendColor: {
          deps: [],
          code: `vec3 blendColor(vec3 base, vec3 blend, float opacity, int mode) {
  vec3 res = blend;
  if (mode == 1) res = base * blend;
  else if (mode == 2) res = 1.0 - (1.0 - base) * (1.0 - blend);
  else if (mode == 3) res = mix(2.0 * base * blend, 1.0 - 2.0 * (1.0 - base) * (1.0 - blend), step(0.5, base));
  else if (mode == 4) res = base + blend;
  else if (mode == 5) res = (1.0 - 2.0 * blend) * base * base + 2.0 * blend * base;
  return mix(base, res, clamp(opacity, 0.0, 1.0));
}`
        },
        fresnelTerm: {
          deps: [],
          code: `float fresnelTerm(vec3 n, vec3 v, float power) {
  return pow(1.0 - clamp(dot(normalize(n), normalize(v)), 0.0, 1.0), max(power, 0.05));
}`
        },
        blinnPhongSpec: {
          deps: [],
          code: `float blinnPhongSpec(vec3 n, vec3 v, vec3 l, float shininess) {
  vec3 N = normalize(n);
  vec3 L = normalize(l);
  vec3 H = normalize(L + normalize(v));
  return pow(max(dot(N, H), 0.0), max(shininess, 1.0)) * step(0.0, dot(N, L));
}`
        },
        toonRamp: {
          deps: [],
          code: `vec3 toonRamp(vec3 n, vec3 l, float bands, float smoothness, vec3 shadowCol, vec3 lightCol) {
  float ndl = dot(normalize(n), normalize(l)) * 0.5 + 0.5;
  float b = max(bands, 2.0);
  float scaled = ndl * b;
  float cell = floor(scaled);
  float f = fract(scaled);
  float sm = clamp(smoothness, 0.005, 0.49);
  float stepped = (cell + smoothstep(0.5 - sm, 0.5 + sm, f)) / b;
  return mix(shadowCol, lightCol, clamp(stepped, 0.0, 1.0));
}`
        },
        normalPerturb: {
          deps: [],
          code: `// Screen-space bump mapping using fragment derivatives (dFdx/dFdy)
vec3 perturbNormal(vec3 worldPos, vec3 baseNormal, float height, float strength) {
  vec3 N = normalize(baseNormal);
  vec3 dpdx = dFdx(worldPos);
  vec3 dpdy = dFdy(worldPos);
  float dhdx = dFdx(height);
  float dhdy = dFdy(height);
  vec3 r1 = cross(dpdy, N);
  vec3 r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  if (abs(det) < 1e-6) return N;
  vec3 surfGrad = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * N - strength * surfGrad);
}`
        }
      };
    }
  });

  // out/src/core/compiler.js
  function flattenDocument(doc) {
    const flatNodes = /* @__PURE__ */ new Map();
    const flatInEdges = /* @__PURE__ */ new Map();
    function addEdge(fromNode, fromPort, toNode, toPort) {
      let m = flatInEdges.get(toNode);
      if (!m) {
        m = /* @__PURE__ */ new Map();
        flatInEdges.set(toNode, m);
      }
      m.set(toPort, { fromNode, fromPort });
    }
    function expandScope(scope, prefix, originOverride, depth, inputBindingMap) {
      if (depth > 8) return {};
      const sgInNode = scope.nodes.find((n) => n.type === "SubgraphInput");
      const sgOutNode = scope.nodes.find((n) => n.type === "SubgraphOutput");
      const localInEdges = /* @__PURE__ */ new Map();
      for (const e of scope.edges) {
        let m = localInEdges.get(e.toNode);
        if (!m) {
          m = /* @__PURE__ */ new Map();
          localInEdges.set(e.toNode, m);
        }
        m.set(e.toPort, e);
      }
      const subOutputs = /* @__PURE__ */ new Map();
      for (const n of scope.nodes) {
        if (n.type === "Subgraph" || n.type === "SubgraphInput" || n.type === "SubgraphOutput") continue;
        const fid = prefix ? `${prefix}_${n.id}` : n.id;
        flatNodes.set(fid, {
          ...n,
          id: fid,
          originId: originOverride || n.id,
          localId: n.id
        });
      }
      const subNodes = scope.nodes.filter((n) => n.type === "Subgraph");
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
      const visitedSub = /* @__PURE__ */ new Set();
      const expandSubNode = (sn) => {
        if (visitedSub.has(sn.id)) return;
        visitedSub.add(sn.id);
        const inc = localInEdges.get(sn.id);
        if (inc) {
          for (const e of inc.values()) {
            const depSub = subNodes.find((x) => x.id === e.fromNode);
            if (depSub) expandSubNode(depSub);
          }
        }
        const sg = doc.subgraphs?.[sn.params?.subgraphId];
        if (!sg) return;
        const bindings = /* @__PURE__ */ new Map();
        for (const p of sg.inputs || []) {
          const e = inc?.get(p.id);
          if (e) {
            const ref = resolveLocalRef(e.fromNode, e.fromPort);
            if (ref) bindings.set(p.id, ref);
          } else if (sn.inputs && sn.inputs[p.id] !== void 0) {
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
      for (const n of scope.nodes) {
        if (n.type === "Subgraph" || n.type === "SubgraphInput" || n.type === "SubgraphOutput") continue;
        const fid = prefix ? `${prefix}_${n.id}` : n.id;
        const inc = localInEdges.get(n.id);
        if (!inc) continue;
        for (const [toPort, e] of inc.entries()) {
          const ref = resolveLocalRef(e.fromNode, e.fromPort);
          if (ref) {
            if (ref.constValue !== void 0) {
              const fn = flatNodes.get(fid);
              fn.inputs = { ...fn.inputs || {}, [toPort]: ref.constValue };
            } else {
              addEdge(ref.fromNode, ref.fromPort, fid, toPort);
            }
          }
        }
      }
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
    expandScope(doc, "", null, 0, null);
    return { flatNodes, flatInEdges };
  }
  function resolveFlatTypes(flatNodes, flatInEdges) {
    const flatDoc = {
      nodes: [...flatNodes.values()],
      edges: [],
      subgraphs: {}
    };
    for (const [toNode, map] of flatInEdges.entries()) {
      for (const [toPort, src] of map.entries()) {
        flatDoc.edges.push({ fromNode: src.fromNode, fromPort: src.fromPort, toNode, toPort });
      }
    }
    return resolveScopeTypes(flatDoc, null);
  }
  function compileCone(flatNodes, flatInEdges, resolvedTypes, sinkRefs, stage = "fragment") {
    const reachable = /* @__PURE__ */ new Set();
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
    const visited = /* @__PURE__ */ new Set();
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
    const helpers = /* @__PURE__ */ new Set();
    const statements = [];
    const nodeOutputs = /* @__PURE__ */ new Map();
    const cseCache = /* @__PURE__ */ new Map();
    const varCounters = /* @__PURE__ */ new Map();
    let cseCount = 0;
    const allocVar = (base) => {
      const clean = String(base || "v").replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "v";
      const c = (varCounters.get(clean) || 0) + 1;
      varCounters.set(clean, c);
      return `${clean}_${c}`;
    };
    for (const id of order) {
      const node = flatNodes.get(id);
      const def = NODE_DEF_MAP[node.type];
      if (!def) continue;
      if (stage === "vertex" && def.fragmentOnly) {
        errors.push({
          nodeId: node.originId,
          stage: "vertex",
          message: `${def.title} \uB178\uB4DC\uB294 \uD504\uB798\uADF8\uBA3C\uD2B8 \uC804\uC6A9(dFdx/\uD654\uBA74\uC88C\uD45C)\uC774\uB77C VertexOffset\uC5D0 \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC5B4\uC694.`
        });
        continue;
      }
      const res = resolvedTypes.get(id) || { inputs: {}, outputs: {} };
      const inc = flatInEdges.get(id);
      const resolveInput = (portId, targetType) => {
        const portDef = (def.inputs || []).find((p) => p.id === portId);
        const edge = inc?.get(portId);
        if (edge) {
          const srcOuts = nodeOutputs.get(edge.fromNode);
          const srcExpr = srcOuts?.[edge.fromPort];
          const srcType = resolvedTypes.get(edge.fromNode)?.outputs?.[edge.fromPort] || "float";
          if (srcExpr !== void 0) {
            return castExpr(srcExpr, srcType, targetType);
          }
        }
        if (node.inputs && node.inputs[portId] !== void 0) {
          return fmtVec(targetType, node.inputs[portId]);
        }
        if (portDef?.fallbackExpr) {
          let fb = portDef.fallbackExpr;
          if (stage === "vertex") {
            fb = fb.replace(/\bvWorldNormal\b/g, "worldNormal").replace(/\bvWorldPos\b/g, "worldPos");
          }
          return castExpr(fb, portDef.type === "gen" ? targetType : portDef.type, targetType);
        }
        return fmtVec(targetType, portDef?.default ?? 0);
      };
      const inputSigParts = [];
      for (const inp of def.inputs || []) {
        const targetT = res.inputs[inp.id] || (inp.type === "gen" ? "float" : inp.type);
        inputSigParts.push(`${inp.id}=${resolveInput(inp.id, targetT)}`);
      }
      const paramSig = JSON.stringify(node.params || {});
      const sig = `${node.type}|${JSON.stringify(res.outputs)}|${inputSigParts.join(",")}|${paramSig}`;
      if (node.type !== "Reroute" && cseCache.has(sig)) {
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
          return node.params && node.params[key] !== void 0 ? node.params[key] : fallback;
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
        }
      };
      const outs = def.emit(ctx) || {};
      nodeOutputs.set(id, outs);
      const stmtIndices = [];
      for (let i = startIdx; i < statements.length; i++) stmtIndices.push(i);
      if (node.type !== "Reroute") {
        cseCache.set(sig, { outputs: outs, stmtIndices });
      }
    }
    return { reachable, helpers, statements, nodeOutputs, cseCount, errors };
  }
  function compileGraph(doc) {
    const { flatNodes, flatInEdges } = flattenDocument(doc);
    const resolvedTypes = resolveFlatTypes(flatNodes, flatInEdges);
    const outputNode = [...flatNodes.values()].find((n) => n.type === "Output") || null;
    const outInc = outputNode ? flatInEdges.get(outputNode.id) || /* @__PURE__ */ new Map() : /* @__PURE__ */ new Map();
    const surfaceMode = outputNode?.params?.surfaceMode || "lit";
    const doubleSided = !!outputNode?.params?.doubleSided;
    const alphaClip = Number(outputNode?.params?.alphaClip || 0);
    const vtxOffsetRef = outInc.get("vertexOffset") || null;
    const vtxCone = vtxOffsetRef ? compileCone(flatNodes, flatInEdges, resolvedTypes, [vtxOffsetRef], "vertex") : { reachable: /* @__PURE__ */ new Set(), helpers: /* @__PURE__ */ new Set(), statements: [], nodeOutputs: /* @__PURE__ */ new Map(), cseCount: 0, errors: [] };
    const vtxHelperOrder = resolveHelperOrder(vtxCone.helpers);
    const vtxLines = [];
    const vtxLineToNodes = {};
    const vtxNodeToLines = {};
    const pushVtx = (text, originIds = null) => {
      const parts = String(text).split("\n");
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
    pushVtx("#version 300 es");
    pushVtx("precision highp float;");
    pushVtx("precision highp int;");
    pushVtx("");
    pushVtx("layout(location = 0) in vec3 aPosition;");
    pushVtx("layout(location = 1) in vec3 aNormal;");
    pushVtx("layout(location = 2) in vec2 aUv;");
    pushVtx("");
    pushVtx("uniform mat4 uModel;");
    pushVtx("uniform mat4 uViewProj;");
    pushVtx("uniform mat3 uNormalMat;");
    pushVtx("uniform float uTime;");
    pushVtx("uniform vec3 uCameraPos;");
    pushVtx("uniform vec3 uLightDir;");
    pushVtx("uniform vec2 uResolution;");
    pushVtx("");
    pushVtx("out vec3 vWorldPos;");
    pushVtx("out vec3 vLocalPos;");
    pushVtx("out vec3 vWorldNormal;");
    pushVtx("out vec2 vUv;");
    if (vtxHelperOrder.length) {
      pushVtx("");
      for (const h of vtxHelperOrder) {
        pushVtx(GLSL_HELPERS[h].code);
        pushVtx("");
      }
    }
    pushVtx("");
    pushVtx("void main() {");
    pushVtx("  vUv = aUv;");
    pushVtx("  vLocalPos = aPosition;");
    pushVtx("  vec3 worldNormal = normalize(uNormalMat * aNormal);");
    pushVtx("  vec3 worldPos = (uModel * vec4(aPosition, 1.0)).xyz;");
    if (vtxOffsetRef && !vtxCone.errors.length) {
      for (const st of vtxCone.statements) {
        pushVtx(`  ${st.code}`, st.originIds);
      }
      const srcExpr = vtxCone.nodeOutputs.get(vtxOffsetRef.fromNode)?.[vtxOffsetRef.fromPort];
      const srcType = resolvedTypes.get(vtxOffsetRef.fromNode)?.outputs?.[vtxOffsetRef.fromPort] || "vec3";
      if (srcExpr) {
        const offsetExpr = castExpr(srcExpr, srcType, "vec3");
        pushVtx(`  vec3 vertexOffset = ${offsetExpr};`, outputNode ? [outputNode.originId] : null);
        pushVtx("  vec3 displacedLocal = aPosition + vertexOffset;", outputNode ? [outputNode.originId] : null);
        pushVtx("  vLocalPos = displacedLocal;");
        pushVtx("  worldPos = (uModel * vec4(displacedLocal, 1.0)).xyz;");
      }
    }
    pushVtx("  vWorldPos = worldPos;");
    pushVtx("  vWorldNormal = worldNormal;");
    pushVtx("  gl_Position = uViewProj * vec4(worldPos, 1.0);");
    pushVtx("}");
    const fragPorts = ["baseColor", "emission", "alpha", "roughness", "metallic", "normal"];
    const fragRefs = fragPorts.map((p) => outInc.get(p)).filter(Boolean);
    const fragCone = compileCone(flatNodes, flatInEdges, resolvedTypes, fragRefs, "fragment");
    const fragHelperOrder = resolveHelperOrder(fragCone.helpers);
    const fragLines = [];
    const fragLineToNodes = {};
    const fragNodeToLines = {};
    const pushFrag = (text, originIds = null) => {
      const parts = String(text).split("\n");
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
    pushFrag("#version 300 es");
    pushFrag("precision highp float;");
    pushFrag("precision highp int;");
    pushFrag("");
    pushFrag("in vec3 vWorldPos;");
    pushFrag("in vec3 vLocalPos;");
    pushFrag("in vec3 vWorldNormal;");
    pushFrag("in vec2 vUv;");
    pushFrag("");
    pushFrag("uniform float uTime;");
    pushFrag("uniform vec3 uCameraPos;");
    pushFrag("uniform vec3 uLightDir;");
    pushFrag("uniform vec3 uLightColor;");
    pushFrag("uniform vec3 uSkyColor;");
    pushFrag("uniform vec3 uGroundColor;");
    pushFrag("uniform vec2 uResolution;");
    pushFrag("");
    pushFrag("out vec4 fragColor;");
    if (fragHelperOrder.length) {
      pushFrag("");
      for (const h of fragHelperOrder) {
        pushFrag(GLSL_HELPERS[h].code);
        pushFrag("");
      }
    }
    pushFrag("");
    pushFrag("void main() {");
    const resolveOutInput = (portId, targetType, fallback) => {
      const edge = outInc.get(portId);
      if (edge) {
        const expr = fragCone.nodeOutputs.get(edge.fromNode)?.[edge.fromPort];
        const srcT = resolvedTypes.get(edge.fromNode)?.outputs?.[edge.fromPort] || targetType;
        if (expr !== void 0) return castExpr(expr, srcT, targetType);
      }
      if (outputNode?.inputs?.[portId] !== void 0) {
        return fmtVec(targetType, outputNode.inputs[portId]);
      }
      return fallback;
    };
    for (const st of fragCone.statements) {
      pushFrag(`  ${st.code}`, st.originIds);
    }
    const outOrigin = outputNode ? [outputNode.originId] : null;
    const baseColorExpr = resolveOutInput("baseColor", "vec3", "vec3(0.72, 0.76, 0.84)");
    const emissionExpr = resolveOutInput("emission", "vec3", "vec3(0.0)");
    const alphaExpr = resolveOutInput("alpha", "float", "1.0");
    const roughExpr = resolveOutInput("roughness", "float", "0.35");
    const metalExpr = resolveOutInput("metallic", "float", "0.0");
    const normalExpr = resolveOutInput("normal", "vec3", "normalize(vWorldNormal)");
    pushFrag("");
    pushFrag(`  vec3 baseColor = ${baseColorExpr};`, outOrigin);
    pushFrag(`  vec3 emission = ${emissionExpr};`, outOrigin);
    pushFrag(`  float alpha = clamp(${alphaExpr}, 0.0, 1.0);`, outOrigin);
    if (alphaClip > 1e-3) {
      pushFrag(`  if (alpha < ${fmtFloat(alphaClip)}) discard;`, outOrigin);
    }
    pushFrag(`  float roughness = clamp(${roughExpr}, 0.04, 1.0);`, outOrigin);
    pushFrag(`  float metallic = clamp(${metalExpr}, 0.0, 1.0);`, outOrigin);
    pushFrag(`  vec3 N = normalize(${normalExpr});`, outOrigin);
    if (doubleSided) {
      pushFrag("  if (!gl_FrontFacing) N = -N;", outOrigin);
    }
    pushFrag("  vec3 V = normalize(uCameraPos - vWorldPos);");
    if (surfaceMode === "unlit") {
      pushFrag("  vec3 finalColor = baseColor + emission;", outOrigin);
    } else {
      pushFrag("  // Physically-inspired PBR studio lighting");
      pushFrag("  vec3 L = normalize(uLightDir);");
      pushFrag("  vec3 H = normalize(L + V);");
      pushFrag("  float ndl = max(dot(N, L), 0.0);");
      pushFrag("  float ndv = max(dot(N, V), 0.001);");
      pushFrag("  float ndh = max(dot(N, H), 0.0);");
      pushFrag("  vec3 F0 = mix(vec3(0.04), baseColor, metallic);");
      pushFrag("  vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(H, V), 0.0), 5.0);");
      pushFrag("  float specPow = mix(192.0, 6.0, roughness * roughness);");
      pushFrag("  float specNorm = (specPow + 8.0) / 25.1327;");
      pushFrag("  vec3 specular = F * pow(ndh, specPow) * specNorm * ndl * uLightColor;");
      pushFrag("  vec3 kD = (1.0 - F) * (1.0 - metallic);");
      pushFrag("  vec3 diffuse = kD * baseColor * (ndl * uLightColor);");
      pushFrag("  vec3 fillDir = normalize(vec3(-L.x, 0.35, -L.z));");
      pushFrag("  float fillNdl = max(dot(N, fillDir), 0.0) * 0.28;");
      pushFrag("  vec3 R = reflect(-V, N);");
      pushFrag("  vec3 envRefl = mix(uGroundColor, uSkyColor, clamp(R.y * 0.5 + 0.5, 0.0, 1.0));");
      pushFrag("  vec3 envDiff = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);");
      pushFrag("  vec3 Fenv = F0 + (max(vec3(1.0 - roughness), F0) - F0) * pow(1.0 - ndv, 5.0);");
      pushFrag("  vec3 ambient = kD * baseColor * (envDiff * 0.55 + fillNdl) + envRefl * Fenv * mix(0.85, 0.12, roughness);");
      pushFrag("  vec3 finalColor = diffuse + specular + ambient + emission;", outOrigin);
    }
    pushFrag("  fragColor = vec4(max(finalColor, vec3(0.0)), alpha);", outOrigin);
    pushFrag("}");
    const activeOrigins = /* @__PURE__ */ new Set();
    if (outputNode) activeOrigins.add(outputNode.originId);
    for (const id of fragCone.reachable) activeOrigins.add(flatNodes.get(id).originId);
    for (const id of vtxCone.reachable) activeOrigins.add(flatNodes.get(id).originId);
    const rootTotal = doc.nodes.length;
    const activeCount = activeOrigins.size;
    const deadCount = Math.max(0, rootTotal - activeCount);
    const cseCount = fragCone.cseCount + vtxCone.cseCount;
    const errors = [...vtxCone.errors, ...fragCone.errors];
    return {
      vertexSource: vtxLines.join("\n"),
      fragmentSource: fragLines.join("\n"),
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
        surfaceMode
      },
      errors
    };
  }
  function compileNodePreview(doc, scopeId, nodeId) {
    let evalDoc = doc;
    if (scopeId && doc.subgraphs?.[scopeId]) {
      const sg = doc.subgraphs[scopeId];
      evalDoc = {
        nodes: sg.nodes.filter((n) => n.type !== "SubgraphInput" && n.type !== "SubgraphOutput"),
        edges: sg.edges.filter((e) => {
          const fn = sg.nodes.find((x) => x.id === e.fromNode);
          const tn = sg.nodes.find((x) => x.id === e.toNode);
          return fn && tn && fn.type !== "SubgraphInput" && tn.type !== "SubgraphOutput";
        }),
        subgraphs: doc.subgraphs
      };
    }
    const { flatNodes, flatInEdges } = flattenDocument(evalDoc);
    const resolvedTypes = resolveFlatTypes(flatNodes, flatInEdges);
    const targetFlat = flatNodes.get(nodeId);
    if (!targetFlat) {
      const rootNode = (scopeId ? doc.subgraphs?.[scopeId] : doc)?.nodes?.find((n) => n.id === nodeId);
      if (!rootNode || rootNode.type !== "Subgraph") return null;
      const sg = doc.subgraphs?.[rootNode.params?.subgraphId];
      if (!sg?.outputs?.length) return null;
      const probeDoc = {
        nodes: [...evalDoc.nodes, { id: "__probe", type: "Reroute", x: 0, y: 0, params: {}, inputs: {} }],
        edges: [...evalDoc.edges, { id: "__pe", fromNode: nodeId, fromPort: sg.outputs[0].id, toNode: "__probe", toPort: "in" }],
        subgraphs: doc.subgraphs
      };
      return compileNodePreview(probeDoc, null, "__probe");
    }
    if (targetFlat.type === "Output") {
      const full = compileGraph(evalDoc);
      const inc = flatInEdges.get(targetFlat.id) || /* @__PURE__ */ new Map();
      const refs = ["baseColor", "emission", "alpha", "normal"].map((p) => inc.get(p)).filter(Boolean);
      const cone2 = compileCone(flatNodes, flatInEdges, resolvedTypes, refs, "fragment");
      const helpers2 = resolveHelperOrder(cone2.helpers);
      const getExpr = (p, t, fb) => {
        const e = inc.get(p);
        if (!e) return targetFlat.inputs?.[p] !== void 0 ? fmtVec(t, targetFlat.inputs[p]) : fb;
        const ex = cone2.nodeOutputs.get(e.fromNode)?.[e.fromPort];
        const st = resolvedTypes.get(e.fromNode)?.outputs?.[e.fromPort] || t;
        return ex !== void 0 ? castExpr(ex, st, t) : fb;
      };
      const isAnimated2 = [...cone2.reachable].some((id) => {
        const t = flatNodes.get(id)?.type;
        return t === "Time" || t === "SinTime" || t === "Pulse" || t === "CustomGLSL";
      });
      const code = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform float uTime;
out vec4 fragColor;
${helpers2.map((h) => GLSL_HELPERS[h].code).join("\n")}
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
${cone2.statements.map((s) => "  " + s.code).join("\n")}
  vec3 base = ${getExpr("baseColor", "vec3", "vec3(0.72, 0.76, 0.84)")};
  vec3 emi = ${getExpr("emission", "vec3", "vec3(0.0)")};
  float a = clamp(${getExpr("alpha", "float", "1.0")}, 0.0, 1.0);
  vec3 N = normalize(${getExpr("normal", "vec3", "vWorldNormal")});
  float diff = max(dot(N, uLightDir), 0.0) * 0.8 + 0.25;
  vec3 col = ${targetFlat.params?.surfaceMode === "unlit" ? "(base + emi)" : "(base * diff + emi)"};
  col = col / (col + vec3(0.85));
  vec2 ck = floor(vUv * 8.0);
  vec3 bg = vec3(mix(0.09, 0.13, mod(ck.x + ck.y, 2.0)));
  fragColor = vec4(mix(bg, col, mask * a), 1.0);
}`;
      return { fragmentSource: code, isAnimated: isAnimated2, primaryType: "vec4" };
    }
    const ports = getNodePorts(targetFlat, evalDoc);
    const firstOut = ports.outputs[0];
    if (!firstOut) return null;
    const cone = compileCone(flatNodes, flatInEdges, resolvedTypes, [{ fromNode: targetFlat.id, fromPort: firstOut.id }], "fragment");
    const helpers = resolveHelperOrder(cone.helpers);
    const outExpr = cone.nodeOutputs.get(targetFlat.id)?.[firstOut.id];
    if (!outExpr) return null;
    const outType = resolvedTypes.get(targetFlat.id)?.outputs?.[firstOut.id] || firstOut.type || "float";
    const isAnimated = [...cone.reachable].some((id) => {
      const t = flatNodes.get(id)?.type;
      return t === "Time" || t === "SinTime" || t === "Pulse" || t === "CustomGLSL";
    });
    let displayLine = "";
    if (outType === "float") {
      displayLine = `float pv = ${outExpr}; vec3 col = vec3(clamp(pv, 0.0, 1.0)); fragColor = vec4(col, 1.0);`;
    } else if (outType === "vec2") {
      displayLine = `vec2 pv = ${outExpr}; fragColor = vec4(clamp(pv, 0.0, 1.0), 0.15, 1.0);`;
    } else if (outType === "vec3") {
      displayLine = `vec3 pv = ${outExpr}; fragColor = vec4(clamp(pv / (max(pv, vec3(0.0)) * 0.15 + 1.0), 0.0, 1.0), 1.0);`;
    } else {
      displayLine = `vec4 pv = ${outExpr}; vec2 ck = floor(vUv * 8.0); vec3 bg = vec3(mix(0.14, 0.22, mod(ck.x + ck.y, 2.0))); fragColor = vec4(mix(bg, clamp(pv.rgb, 0.0, 1.0), clamp(pv.a, 0.0, 1.0)), 1.0);`;
    }
    const fragmentSource = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform float uTime;
out vec4 fragColor;
${helpers.map((h) => GLSL_HELPERS[h].code).join("\n")}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = min(dot(p, p), 0.99);
  vec3 vWorldNormal = normalize(vec3(p, sqrt(1.0 - r2)));
  vec3 vWorldPos = vec3(p, sqrt(1.0 - r2));
  vec3 vLocalPos = vWorldPos;
  vec3 uCameraPos = vec3(0.0, 0.0, 2.5);
  vec3 uLightDir = normalize(vec3(0.6, 0.75, 0.65));
  vec2 uResolution = vec2(64.0, 64.0);
${cone.statements.map((s) => "  " + s.code).join("\n")}
  ${displayLine}
}`;
    return { fragmentSource, isAnimated, primaryType: outType };
  }
  var init_compiler = __esm({
    "out/src/core/compiler.js"() {
      init_types();
      init_nodes();
      init_glslHelpers();
      init_graph();
    }
  });

  // out/src/core/presets.js
  function createWaterPreset() {
    const g = new GraphBuilder("\uBB3C (Ocean Water)");
    g.comment(-40, -330, 880, 420, "\uD30C\uB3C4 \uBCC0\uC704 & \uB178\uBA40 \uB9AC\uD50C", "#06b6d4");
    g.comment(-40, 120, 880, 290, "\uBCF4\uB85C\uB178\uC774 \uC218\uBA74 \uCEE4\uC2A4\uD2F1\uC2A4", "#3b82f6");
    g.comment(880, -330, 620, 740, "\uC218\uC2EC \uADF8\uB77C\uB370\uC774\uC158 & \uD504\uB808\uB12C \uBC18\uC0AC", "#14b8a6");
    const uv = g.node("UV", 0, -140);
    const time = g.node("Time", 0, 20);
    const spdA = g.node("Vec2", 190, -250, { params: { x: 0.14, y: 0.09 }, label: "Wave Speed A" });
    const offA = g.node("Multiply", 390, -230);
    g.edge(spdA, "out", offA, "a");
    g.edge(time, "time", offA, "b");
    const tilA = g.node("TilingOffset", 570, -240, { inputs: { tiling: [2.2, 2.2] } });
    g.edge(uv, "uv", tilA, "uv");
    g.edge(offA, "out", tilA, "offset");
    const fbmA = g.node("FBM", 760, -240, { params: { octaves: 4 }, inputs: { scale: 3.4 } });
    g.edge(tilA, "out", fbmA, "uv");
    const spdB = g.node("Vec2", 190, -60, { params: { x: -0.11, y: 0.16 }, label: "Wave Speed B" });
    const offB = g.node("Multiply", 390, -50);
    g.edge(spdB, "out", offB, "a");
    g.edge(time, "time", offB, "b");
    const tilB = g.node("TilingOffset", 570, -60, { inputs: { tiling: [3.6, 3.6] } });
    g.edge(uv, "uv", tilB, "uv");
    g.edge(offB, "out", tilB, "offset");
    const fbmB = g.node("FBM", 760, -60, { params: { octaves: 4 }, inputs: { scale: 4.8 } });
    g.edge(tilB, "out", fbmB, "uv");
    const waveAvg = g.node("Lerp", 960, -160, { inputs: { t: 0.45 }, label: "Wave Height" });
    g.edge(fbmA, "out", waveAvg, "a");
    g.edge(fbmB, "out", waveAvg, "b");
    const bump = g.node("NormalPerturb", 1190, -60, { inputs: { strength: 0.72 } });
    g.edge(waveAvg, "out", bump, "height");
    const nrm = g.node("NormalVector", 960, -310);
    const waveCenter = g.node("Subtract", 1160, -290, { inputs: { b: 0.5 } });
    g.edge(waveAvg, "out", waveCenter, "a");
    const waveAmp = g.node("Multiply", 1340, -290, { inputs: { b: 0.11 }, label: "Wave Displace" });
    g.edge(waveCenter, "out", waveAmp, "a");
    const vtxOff = g.node("Multiply", 1520, -300);
    g.edge(nrm, "normal", vtxOff, "a");
    g.edge(waveAmp, "out", vtxOff, "b");
    const caustAngle = g.node("Multiply", 230, 210, { inputs: { b: 1.35 } });
    g.edge(time, "time", caustAngle, "a");
    const vor = g.node("Voronoi", 460, 190, { inputs: { scale: 6.5 } });
    g.edge(tilA, "out", vor, "uv");
    g.edge(caustAngle, "out", vor, "angle");
    const invEdge = g.node("OneMinus", 690, 210);
    g.edge(vor, "edge", invEdge, "a");
    const caustSharp = g.node("Power", 910, 210, { inputs: { b: 7.5 }, label: "Caustic Filaments" });
    g.edge(invEdge, "out", caustSharp, "a");
    const waterGrad = g.node("Gradient", 1190, -190, {
      label: "Water Depth Ramp",
      params: {
        stops: [
          { pos: 0, color: "#010d1f" },
          { pos: 0.35, color: "#032b52" },
          { pos: 0.68, color: "#07688a" },
          { pos: 0.9, color: "#14b8a6" },
          { pos: 1, color: "#67e8f9" }
        ]
      }
    });
    g.edge(waveAvg, "out", waterGrad, "t");
    const caustCol = g.node("Color", 980, 340, { params: { color: "#38bdf8" }, label: "Caustic Tint" });
    const caustGlow = g.node("Multiply", 1200, 240);
    g.edge(caustCol, "rgb", caustGlow, "a");
    g.edge(caustSharp, "out", caustGlow, "b");
    const baseMix = g.node("Add", 1440, -140, { label: "Base + Caustics" });
    g.edge(waterGrad, "rgb", baseMix, "a");
    const caustSoft = g.node("Multiply", 1380, 120, { inputs: { b: 0.28 } });
    g.edge(caustGlow, "out", caustSoft, "a");
    g.edge(caustSoft, "out", baseMix, "b");
    const fres = g.node("Fresnel", 1420, -10, { inputs: { power: 3.4 } });
    g.edge(bump, "normal", fres, "normal");
    const skyTint = g.node("Color", 1420, 260, { params: { color: "#7dd3fc" }, label: "Sky Glint" });
    const fresGlow = g.node("Multiply", 1650, 70);
    g.edge(skyTint, "rgb", fresGlow, "a");
    g.edge(fres, "out", fresGlow, "b");
    const emiSum = g.node("Add", 1840, 80, { label: "Water Sheen" });
    const fresScaled = g.node("Multiply", 1650, -70, { inputs: { b: 0.34 } });
    g.edge(fresGlow, "out", fresScaled, "a");
    g.edge(fresScaled, "out", emiSum, "a");
    const caustEmi = g.node("Multiply", 1650, 220, { inputs: { b: 0.42 } });
    g.edge(caustGlow, "out", caustEmi, "a");
    g.edge(caustEmi, "out", emiSum, "b");
    const out = g.node("Output", 2080, -80, {
      params: { surfaceMode: "lit", doubleSided: false, alphaClip: 0 },
      inputs: { roughness: 0.06, metallic: 0.1, alpha: 0.96 }
    });
    g.edge(baseMix, "out", out, "baseColor");
    g.edge(emiSum, "out", out, "emission");
    g.edge(bump, "normal", out, "normal");
    g.edge(vtxOff, "out", out, "vertexOffset");
    return g.build();
  }
  function createLavaPreset() {
    const g = new GraphBuilder("\uC6A9\uC554 (Molten Lava)");
    g.comment(-40, -260, 780, 440, "\uB3C4\uBA54\uC778 \uC6CC\uD504 & \uC6A9\uC554 \uADE0\uC5F4", "#f97316");
    g.comment(780, -260, 560, 440, "\uD654\uC0B0\uC554 \uC9C0\uAC01 & \uC694\uCCA0 \uB178\uBA40", "#64748b");
    g.comment(780, 210, 860, 280, "HDR \uBC1C\uAD11 \uB9C8\uADF8\uB9C8 & \uB9E5\uB3D9", "#ef4444");
    const uv = g.node("UV", 0, -180);
    const time = g.node("Time", 0, 50);
    const flowVec = g.node("Vec2", 230, 70, { params: { x: 0.05, y: -0.07 }, label: "Magma Drift" });
    const flowOff = g.node("Multiply", 460, 50);
    g.edge(flowVec, "out", flowOff, "a");
    g.edge(time, "time", flowOff, "b");
    const scrollUv = g.node("TilingOffset", 690, -170, { inputs: { tiling: [1.6, 1.6] } });
    g.edge(uv, "uv", scrollUv, "uv");
    g.edge(flowOff, "out", scrollUv, "offset");
    const warpNoise = g.node("FBM", 690, 40, { params: { octaves: 4 }, inputs: { scale: 2.5 } });
    g.edge(scrollUv, "out", warpNoise, "uv");
    const warpAmt = g.node("Multiply", 920, 40, { inputs: { b: 0.22 } });
    g.edge(warpNoise, "out", warpAmt, "a");
    const warpedUv = g.node("Add", 960, -170, { label: "Warped UV" });
    g.edge(scrollUv, "out", warpedUv, "a");
    g.edge(warpAmt, "out", warpedUv, "b");
    const vorAng = g.node("Multiply", 920, 270, { inputs: { b: 0.35 } });
    g.edge(time, "time", vorAng, "a");
    const vor = g.node("Voronoi", 1150, 240, { inputs: { scale: 4.4 }, label: "Tectonic Plates" });
    g.edge(warpedUv, "out", vor, "uv");
    g.edge(vorAng, "out", vor, "angle");
    const crackInv = g.node("OneMinus", 1380, 250);
    g.edge(vor, "edge", crackInv, "a");
    const crackMask = g.node("Smoothstep", 1600, 240, { inputs: { edge0: 0.8, edge1: 0.985 }, label: "Crack Mask" });
    g.edge(crackInv, "out", crackMask, "x");
    const rockFbm = g.node("FBM", 1200, -170, { params: { octaves: 5 }, inputs: { scale: 8.5 }, label: "Basalt Detail" });
    g.edge(warpedUv, "out", rockFbm, "uv");
    const rockMask = g.node("OneMinus", 1420, -40);
    g.edge(crackMask, "out", rockMask, "a");
    const bumpH = g.node("Multiply", 1440, -190);
    g.edge(rockFbm, "out", bumpH, "a");
    g.edge(rockMask, "out", bumpH, "b");
    const bump = g.node("NormalPerturb", 1680, -180, { inputs: { strength: 1.05 } });
    g.edge(bumpH, "out", bump, "height");
    const basaltGrad = g.node("Gradient", 1680, -340, {
      label: "Basalt Rock",
      params: {
        stops: [
          { pos: 0, color: "#050406" },
          { pos: 0.55, color: "#141115" },
          { pos: 1, color: "#2b2224" }
        ]
      }
    });
    g.edge(rockFbm, "out", basaltGrad, "t");
    const pulse = g.node("SinTime", 1380, 400, { inputs: { speed: 1.6, min: 0.78, max: 1.18 }, label: "Heat Pulse" });
    const heat = g.node("Multiply", 1820, 260);
    g.edge(crackMask, "out", heat, "a");
    g.edge(pulse, "out", heat, "b");
    const lavaGrad = g.node("Gradient", 2040, 240, {
      label: "Magma Ramp",
      params: {
        stops: [
          { pos: 0, color: "#000000" },
          { pos: 0.14, color: "#450a0a" },
          { pos: 0.42, color: "#dc2626" },
          { pos: 0.72, color: "#f97316" },
          { pos: 0.92, color: "#fde047" },
          { pos: 1, color: "#ffffff" }
        ]
      }
    });
    g.edge(heat, "out", lavaGrad, "t");
    const hdrEmi = g.node("Multiply", 2260, 240, { inputs: { b: 2.35 }, label: "HDR Boost" });
    g.edge(lavaGrad, "rgb", hdrEmi, "a");
    const rough = g.node("Lerp", 2040, 30, { inputs: { a: 0.92, b: 0.16 } });
    g.edge(crackMask, "out", rough, "t");
    const nrm = g.node("NormalVector", 1680, 40);
    const heave = g.node("Multiply", 1820, -40, { inputs: { b: 0.045 } });
    g.edge(bumpH, "out", heave, "a");
    const vtxOff = g.node("Multiply", 2040, -90);
    g.edge(nrm, "normal", vtxOff, "a");
    g.edge(heave, "out", vtxOff, "b");
    const out = g.node("Output", 2490, -40, {
      params: { surfaceMode: "lit", doubleSided: false, alphaClip: 0 },
      inputs: { metallic: 0.05 }
    });
    g.edge(basaltGrad, "rgb", out, "baseColor");
    g.edge(hdrEmi, "out", out, "emission");
    g.edge(rough, "out", out, "roughness");
    g.edge(bump, "normal", out, "normal");
    g.edge(vtxOff, "out", out, "vertexOffset");
    return g.build();
  }
  function createHologramPreset() {
    const g = new GraphBuilder("\uD640\uB85C\uADF8\uB7A8 (Sci-Fi Hologram)");
    g.comment(-40, -320, 860, 320, "\uC2A4\uCE94\uB77C\uC778 & \uC5D0\uB108\uC9C0 \uC2A4\uC715", "#06b6d4");
    g.comment(-40, 30, 860, 310, "\uAE00\uB9AC\uCE58 \uC815\uC810 \uC65C\uACE1", "#ec4899");
    g.comment(860, -320, 740, 660, "\uD504\uB808\uB12C \uBC1C\uAD11 & \uBC18\uD22C\uBA85 \uD569\uC131", "#8b5cf6");
    const wPos = g.node("WorldPosition", 0, -250);
    const splitPos = g.node("Split", 190, -250);
    g.edge(wPos, "pos", splitPos, "in");
    const time = g.node("Time", 0, -40);
    const uv = g.node("UV", 0, -150);
    const yFreq = g.node("Multiply", 430, -270, { inputs: { b: 48 } });
    g.edge(splitPos, "g", yFreq, "a");
    const scrollSpd = g.node("Multiply", 430, -130, { inputs: { b: -6.5 } });
    g.edge(time, "time", scrollSpd, "a");
    const scanPhase = g.node("Add", 660, -250);
    g.edge(yFreq, "out", scanPhase, "a");
    g.edge(scrollSpd, "out", scanPhase, "b");
    const scanSin = g.node("Sin", 880, -250);
    g.edge(scanPhase, "out", scanSin, "a");
    const scanLine = g.node("Remap", 1100, -250, { inputs: { inMin: -1, inMax: 1, outMin: 0.18, outMax: 1 }, label: "Scanlines" });
    g.edge(scanSin, "out", scanLine, "x");
    const sweepPhase = g.node("Multiply", 230, -70, { inputs: { b: -2 } });
    g.edge(time, "time", sweepPhase, "a");
    const wave = g.node("WavePattern", 660, -90, { inputs: { freq: 1.2, distort: 0.04 } });
    g.edge(uv, "uv", wave, "uv");
    g.edge(sweepPhase, "out", wave, "phase");
    const sweep = g.node("Power", 880, -90, { inputs: { b: 8 }, label: "Energy Sweep" });
    g.edge(wave, "out", sweep, "a");
    const tTick = g.node("Multiply", 230, 110, { inputs: { b: 5 } });
    g.edge(time, "time", tTick, "a");
    const tFloor = g.node("Floor", 440, 110);
    g.edge(tTick, "out", tFloor, "a");
    const glitchNoise = g.node("SimplexNoise", 660, 100, { inputs: { scale: 12 } });
    g.edge(tFloor, "out", glitchNoise, "uv");
    const glitchGate = g.node("Step", 880, 110, { inputs: { edge: 0.85 }, label: "Glitch Trigger" });
    g.edge(glitchNoise, "out", glitchGate, "x");
    const slicePhase = g.node("Multiply", 440, 260, { inputs: { b: 22 } });
    g.edge(splitPos, "g", slicePhase, "a");
    const sliceSin = g.node("Sin", 660, 260);
    g.edge(slicePhase, "out", sliceSin, "a");
    const glitchMag = g.node("Multiply", 880, 250);
    g.edge(sliceSin, "out", glitchMag, "a");
    g.edge(glitchGate, "out", glitchMag, "b");
    const glitchAxis = g.node("Vec3", 880, 390, { params: { x: 0.045, y: 0, z: 0.015 } });
    const glitchVec = g.node("Multiply", 1120, 270, { label: "Glitch Offset" });
    g.edge(glitchAxis, "out", glitchVec, "a");
    g.edge(glitchMag, "out", glitchVec, "b");
    const fres = g.node("Fresnel", 1120, -60, { inputs: { power: 2.3 } });
    const holoGrad = g.node("Gradient", 1350, -140, {
      label: "Cyber Spectrum",
      params: {
        stops: [
          { pos: 0, color: "#022c4c" },
          { pos: 0.4, color: "#0284c7" },
          { pos: 0.75, color: "#22d3ee" },
          { pos: 1, color: "#c084fc" }
        ]
      }
    });
    g.edge(fres, "out", holoGrad, "t");
    const scanFres = g.node("Multiply", 1350, 40);
    g.edge(fres, "out", scanFres, "a");
    g.edge(scanLine, "out", scanFres, "b");
    const totalEnergy = g.node("Add", 1580, 20, { label: "Holo Energy" });
    g.edge(scanFres, "out", totalEnergy, "a");
    const sweepAdd = g.node("Multiply", 1350, 200, { inputs: { b: 0.45 } });
    g.edge(sweep, "out", sweepAdd, "a");
    g.edge(sweepAdd, "out", totalEnergy, "b");
    const emiCol = g.node("Multiply", 1800, -90);
    g.edge(holoGrad, "rgb", emiCol, "a");
    const energyBoost = g.node("Multiply", 1800, 60, { inputs: { b: 1.35 } });
    g.edge(totalEnergy, "out", energyBoost, "a");
    g.edge(energyBoost, "out", emiCol, "b");
    const alphaBase = g.node("Add", 1800, 210, { inputs: { b: 0.14 } });
    g.edge(totalEnergy, "out", alphaBase, "a");
    const alphaClamped = g.node("Saturate", 2020, 210);
    g.edge(alphaBase, "out", alphaClamped, "a");
    const out = g.node("Output", 2240, -20, {
      params: { surfaceMode: "unlit", doubleSided: true, alphaClip: 0 },
      inputs: { baseColor: [0.01, 0.04, 0.08] }
    });
    g.edge(emiCol, "out", out, "emission");
    g.edge(alphaClamped, "out", out, "alpha");
    g.edge(glitchVec, "out", out, "vertexOffset");
    return g.build();
  }
  function createDissolvePreset() {
    const g = new GraphBuilder("\uB514\uC878\uBE0C (Ember Dissolve)");
    g.comment(-40, -270, 740, 320, "\uB514\uC878\uBE0C \uB178\uC774\uC988 & \uC9C4\uD589\uB3C4", "#8b5cf6");
    g.comment(730, -270, 760, 340, "\uBD88\uD0C0\uB294 \uC789\uAC78\uBD88 \uACBD\uACC4\uC120 (HDR)", "#f97316");
    g.comment(-40, 100, 1180, 260, "\uAE08\uC18D \uC11D\uC7AC \uD45C\uBA74 \uC7AC\uC9C8", "#64748b");
    const uv = g.node("UV", 0, -180);
    const fbm = g.node("FBM", 220, -200, { params: { octaves: 5 }, inputs: { scale: 3.8 }, label: "Burn Noise" });
    g.edge(uv, "uv", fbm, "uv");
    const osc = g.node("SinTime", 220, -20, { inputs: { speed: 0.68, min: 0.22, max: 0.72, phase: -1.4 }, label: "Dissolve Progress" });
    const delta = g.node("Subtract", 480, -140, { label: "Noise - Threshold" });
    g.edge(fbm, "out", delta, "a");
    g.edge(osc, "out", delta, "b");
    const alphaMask = g.node("Smoothstep", 770, -20, { inputs: { edge0: 0, edge1: 0.02 }, label: "Cutout Mask" });
    g.edge(delta, "out", alphaMask, "x");
    const bandFalloff = g.node("Smoothstep", 770, -200, { inputs: { edge0: 0, edge1: 0.11 } });
    g.edge(delta, "out", bandFalloff, "x");
    const emberWidth = g.node("OneMinus", 980, -200);
    g.edge(bandFalloff, "out", emberWidth, "a");
    const emberMask = g.node("Multiply", 1160, -160, { label: "Ember Rim" });
    g.edge(emberWidth, "out", emberMask, "a");
    g.edge(alphaMask, "out", emberMask, "b");
    const fireGrad = g.node("Gradient", 1340, -200, {
      label: "Ember Gradient",
      params: {
        stops: [
          { pos: 0, color: "#000000" },
          { pos: 0.25, color: "#7f1d1d" },
          { pos: 0.58, color: "#ea580c" },
          { pos: 0.84, color: "#facc15" },
          { pos: 1, color: "#ffffff" }
        ]
      }
    });
    g.edge(emberMask, "out", fireGrad, "t");
    const emiBoost = g.node("Multiply", 1550, -170, { inputs: { b: 3.2 }, label: "HDR Ember Glow" });
    g.edge(fireGrad, "rgb", emiBoost, "a");
    const patinaFbm = g.node("FBM", 220, 170, { params: { octaves: 4 }, inputs: { scale: 7 }, label: "Stone Patina" });
    g.edge(uv, "uv", patinaFbm, "uv");
    const stoneGrad = g.node("Gradient", 480, 160, {
      label: "Obsidian Bronze",
      params: {
        stops: [
          { pos: 0, color: "#1e2430" },
          { pos: 0.5, color: "#3b4559" },
          { pos: 1, color: "#707d94" }
        ]
      }
    });
    g.edge(patinaFbm, "out", stoneGrad, "t");
    const charBand = g.node("Smoothstep", 770, 190, { inputs: { edge0: 0.04, edge1: 0.22 } });
    g.edge(delta, "out", charBand, "x");
    const baseDark = g.node("Multiply", 1e3, 170, { label: "Charred Albedo" });
    g.edge(stoneGrad, "rgb", baseDark, "a");
    g.edge(charBand, "out", baseDark, "b");
    const bump = g.node("NormalPerturb", 770, 310, { inputs: { strength: 0.35 } });
    g.edge(patinaFbm, "out", bump, "height");
    const out = g.node("Output", 1780, -30, {
      params: { surfaceMode: "lit", doubleSided: true, alphaClip: 0.45 },
      inputs: { roughness: 0.32, metallic: 0.38 }
    });
    g.edge(baseDark, "out", out, "baseColor");
    g.edge(emiBoost, "out", out, "emission");
    g.edge(alphaMask, "out", out, "alpha");
    g.edge(bump, "normal", out, "normal");
    return g.build();
  }
  function createToonPreset() {
    const g = new GraphBuilder("\uD230 (Stylized Toon)");
    g.comment(-40, -280, 740, 290, "\uC140 \uC170\uC774\uB529 3\uB2E8 \uB7A8\uD504 & \uD45C\uBA74 \uC9C8\uAC10", "#f59e0b");
    g.comment(-40, 40, 740, 260, "\uB9CC\uD654 \uD558\uC774\uB77C\uC774\uD2B8 & \uBC31\uB77C\uC774\uD2B8 \uB9BC", "#ec4899");
    g.comment(740, -280, 620, 580, "\uC789\uD06C \uC2E4\uB8E8\uC5E3 \uC724\uACFD\uC120 \uD569\uC131", "#6366f1");
    const shadowCol = g.node("Color", 0, -230, { params: { color: "#272052" }, label: "Cool Shadow" });
    const litCol = g.node("Color", 0, -80, { params: { color: "#ff8a5b" }, label: "Warm Lit" });
    const toon = g.node("ToonRamp", 280, -180, {
      params: { bands: 3, smoothness: 0.035 },
      label: "Cel 3-Band"
    });
    g.edge(shadowCol, "rgb", toon, "shadow");
    g.edge(litCol, "rgb", toon, "lit");
    const uv = g.node("UV", 0, 80);
    const grain = g.node("SimplexNoise", 220, 80, { inputs: { scale: 14 } });
    g.edge(uv, "uv", grain, "uv");
    const grainAmt = g.node("Remap", 420, 80, { inputs: { inMin: 0, inMax: 1, outMin: 0.94, outMax: 1.06 } });
    g.edge(grain, "out", grainAmt, "x");
    const celBase = g.node("Multiply", 560, -140);
    g.edge(toon, "rgb", celBase, "a");
    g.edge(grainAmt, "out", celBase, "b");
    const spec = g.node("BlinnPhong", 220, 200, { inputs: { shininess: 68 } });
    const specPop = g.node("Step", 420, 200, { inputs: { edge: 0.34 }, label: "Spec Pop" });
    g.edge(spec, "out", specPop, "x");
    const specTint = g.node("Color", 420, 310, { params: { color: "#fffbeb" }, label: "Spec Tint" });
    const specCol = g.node("Multiply", 620, 220);
    g.edge(specTint, "rgb", specCol, "a");
    g.edge(specPop, "out", specCol, "b");
    const rimCol = g.node("Color", 560, 40, { params: { color: "#fde047" }, label: "Rim Accent" });
    const rim = g.node("RimLight", 780, 60, { inputs: { power: 3.4, intensity: 0.85 } });
    g.edge(rimCol, "rgb", rim, "color");
    const lam = g.node("Lambert", 560, -20, { inputs: { ambient: 0 } });
    const litRim = g.node("Multiply", 980, 40);
    g.edge(rim, "rgb", litRim, "a");
    g.edge(lam, "out", litRim, "b");
    const celSpec = g.node("Add", 820, -140);
    g.edge(celBase, "out", celSpec, "a");
    const specScale = g.node("Multiply", 780, 220, { inputs: { b: 0.72 } });
    g.edge(specCol, "out", specScale, "a");
    g.edge(specScale, "out", celSpec, "b");
    const celFull = g.node("Add", 1080, -110, { label: "Shaded Toon" });
    g.edge(celSpec, "out", celFull, "a");
    g.edge(litRim, "out", celFull, "b");
    const fres = g.node("Fresnel", 820, -250, { inputs: { power: 2.3 } });
    const inkEdge = g.node("Smoothstep", 1020, -250, { inputs: { edge0: 0.5, edge1: 0.56 }, label: "Ink Outline" });
    g.edge(fres, "out", inkEdge, "x");
    const inkCol = g.node("Color", 1020, 200, { params: { color: "#110d24" }, label: "Ink Color" });
    const finalToon = g.node("Lerp", 1280, -120, { label: "Outline Blend" });
    g.edge(celFull, "out", finalToon, "a");
    g.edge(inkCol, "rgb", finalToon, "b");
    g.edge(inkEdge, "out", finalToon, "t");
    const out = g.node("Output", 1500, -120, {
      params: { surfaceMode: "unlit", doubleSided: false, alphaClip: 0 }
    });
    g.edge(finalToon, "out", out, "baseColor");
    return g.build();
  }
  function createAuroraPreset() {
    const g = new GraphBuilder("\uC624\uB85C\uB77C (Aurora Borealis)");
    g.comment(-40, -320, 920, 340, "\uC218\uC9C1 \uD50C\uB77C\uC988\uB9C8 \uAD11\uC120 & \uCEE4\uD2BC \uD30C\uB3D9", "#10b981");
    g.comment(-40, 60, 920, 270, "\uC0C1\uD558 \uD398\uC774\uB4DC & \uC720\uB3D9 \uBCC0\uC704", "#06b6d4");
    g.comment(920, -320, 920, 650, "\uADF9\uAD11 \uC2A4\uD399\uD2B8\uB7FC & \uB300\uAE30 \uBC1C\uAD11", "#a855f7");
    const uv = g.node("UV", 0, -210);
    const time = g.node("Time", 0, -20);
    const splitUv = g.node("Split", 220, -250);
    g.edge(uv, "uv", splitUv, "in");
    const driftVec = g.node("Vec2", 0, 140, { params: { x: 0.08, y: -0.02 } });
    const driftOff = g.node("Multiply", 220, 120);
    g.edge(driftVec, "out", driftOff, "a");
    g.edge(time, "time", driftOff, "b");
    const foldUv = g.node("TilingOffset", 450, -240, { inputs: { tiling: [1.6, 0.28] }, label: "Curtain Fold UV" });
    g.edge(uv, "uv", foldUv, "uv");
    g.edge(driftOff, "out", foldUv, "offset");
    const foldNoise = g.node("SimplexNoise", 680, -240, { inputs: { scale: 2.6 }, label: "Curtain Fold" });
    g.edge(foldUv, "out", foldNoise, "uv");
    const rayDrift = g.node("Vec2", 220, 250, { params: { x: -0.11, y: -0.04 } });
    const rayOff = g.node("Multiply", 450, 220);
    g.edge(rayDrift, "out", rayOff, "a");
    g.edge(time, "time", rayOff, "b");
    const rayUv = g.node("TilingOffset", 450, -50, { inputs: { tiling: [9.5, 0.22] }, label: "Vertical Ray UV" });
    g.edge(uv, "uv", rayUv, "uv");
    g.edge(rayOff, "out", rayUv, "offset");
    const rays = g.node("FBM", 680, -50, { params: { octaves: 4 }, inputs: { scale: 1.9 }, label: "Vertical Rays" });
    g.edge(rayUv, "out", rays, "uv");
    const curtainRaw = g.node("Multiply", 940, -150);
    g.edge(foldNoise, "out", curtainRaw, "a");
    g.edge(rays, "out", curtainRaw, "b");
    const curtainBand = g.node("Smoothstep", 1160, -150, { inputs: { edge0: 0.14, edge1: 0.62 }, label: "Aurora Curtain" });
    g.edge(curtainRaw, "out", curtainBand, "x");
    const yPi = g.node("Multiply", 450, 100, { inputs: { b: 3.1416 } });
    g.edge(splitUv, "g", yPi, "a");
    const ySin = g.node("Sin", 680, 100);
    g.edge(yPi, "out", ySin, "a");
    const envV = g.node("Power", 940, 100, { inputs: { b: 1.35 }, label: "Vertical Fade" });
    g.edge(ySin, "out", envV, "a");
    const veilMask = g.node("Multiply", 1380, -80, { label: "Veil Intensity" });
    g.edge(curtainBand, "out", veilMask, "a");
    g.edge(envV, "out", veilMask, "b");
    const auroraGrad = g.node("Gradient", 1380, -260, {
      label: "Polar Spectrum",
      params: {
        stops: [
          { pos: 0, color: "#041226" },
          { pos: 0.22, color: "#10b981" },
          { pos: 0.48, color: "#34d399" },
          { pos: 0.7, color: "#22d3ee" },
          { pos: 0.88, color: "#a855f7" },
          { pos: 1, color: "#ec4899" }
        ]
      }
    });
    g.edge(splitUv, "g", auroraGrad, "t");
    const hueOsc = g.node("SinTime", 1380, 110, { inputs: { speed: 0.4, min: -0.04, max: 0.04 } });
    const shiftedCol = g.node("HueShift", 1600, -230);
    g.edge(auroraGrad, "rgb", shiftedCol, "color");
    g.edge(hueOsc, "out", shiftedCol, "shift");
    const emiGain = g.node("Multiply", 1600, -50, { inputs: { b: 1.95 }, label: "Aurora Glow" });
    g.edge(veilMask, "out", emiGain, "a");
    const auroraEmi = g.node("Multiply", 1820, -140);
    g.edge(shiftedCol, "rgb", auroraEmi, "a");
    g.edge(emiGain, "out", auroraEmi, "b");
    const nrm = g.node("NormalVector", 940, 250);
    const billow = g.node("Subtract", 1160, 250, { inputs: { b: 0.5 } });
    g.edge(foldNoise, "out", billow, "a");
    const billowAmt = g.node("Multiply", 1380, 250, { inputs: { b: 0.22 } });
    g.edge(billow, "out", billowAmt, "a");
    const vtxOff = g.node("Multiply", 1600, 240, { label: "Curtain Sway" });
    g.edge(nrm, "normal", vtxOff, "a");
    g.edge(billowAmt, "out", vtxOff, "b");
    const alphaOut = g.node("Smoothstep", 1600, 90, { inputs: { edge0: 0.02, edge1: 0.55 } });
    g.edge(veilMask, "out", alphaOut, "x");
    const out = g.node("Output", 2040, -60, {
      params: { surfaceMode: "unlit", doubleSided: true, alphaClip: 0 },
      inputs: { baseColor: [0.015, 0.03, 0.08] }
    });
    g.edge(auroraEmi, "out", out, "emission");
    g.edge(alphaOut, "out", out, "alpha");
    g.edge(vtxOff, "out", out, "vertexOffset");
    return g.build();
  }
  function createStressGraph500() {
    const g = new GraphBuilder("\uC2A4\uD2B8\uB808\uC2A4 \uD14C\uC2A4\uD2B8 (500 Nodes)");
    const uv = g.node("UV", -100, -140);
    const time = g.node("Time", -100, 40);
    const fbm = g.node("FBM", 160, -140, { params: { octaves: 3 }, inputs: { scale: 3.5 } });
    g.edge(uv, "uv", fbm, "uv");
    let curF = fbm;
    const chainOps = ["Sin", "Abs", "OneMinus", "Saturate", "Cos", "Fract"];
    for (let i = 0; i < 16; i++) {
      const col = 1 + i % 8;
      const row = Math.floor(i / 8);
      const x = 160 + col * 230;
      const y = -140 + row * 190;
      const op = i % 2 === 0 ? "Add" : chainOps[i % chainOps.length];
      const nid = g.node(op, x, y, op === "Add" ? { inputs: { b: 0.08 } } : {});
      g.edge(curF, "out", nid, "a");
      curF = nid;
    }
    const grad = g.node("Gradient", 2220, -120, {
      params: {
        stops: [
          { pos: 0, color: "#0f172a" },
          { pos: 0.35, color: "#0ea5e9" },
          { pos: 0.7, color: "#a855f7" },
          { pos: 1, color: "#f472b6" }
        ]
      }
    });
    g.edge(curF, "out", grad, "t");
    const fres = g.node("Fresnel", 2220, 80, { inputs: { power: 2.8 } });
    const rimCol = g.node("Color", 2220, 260, { params: { color: "#38bdf8" } });
    const rimMul = g.node("Multiply", 2460, 120);
    g.edge(rimCol, "rgb", rimMul, "a");
    g.edge(fres, "out", rimMul, "b");
    const osc = g.node("SinTime", 2220, -280, { inputs: { speed: 1.5, min: 0.1, max: 0.9 } });
    const out = g.node("Output", 2740, -60, { params: { surfaceMode: "lit" } });
    g.edge(grad, "rgb", out, "baseColor");
    g.edge(rimMul, "out", out, "emission");
    g.edge(osc, "out", out, "roughness");
    g.comment(-140, -340, 3140, 740, "\uBA54\uC778 \uC170\uC774\uB354 \uD30C\uC774\uD504\uB77C\uC778 (\uD65C\uC131 \uCD9C\uB825)", "#06b6d4");
    const targetTotal = 500;
    const clusterTypes = [
      "Float",
      "Add",
      "Multiply",
      "Sin",
      "Cos",
      "Abs",
      "OneMinus",
      "Saturate",
      "Vec2",
      "Vec3",
      "Color",
      "Clamp",
      "Lerp",
      "Smoothstep",
      "Power",
      "Step",
      "TilingOffset",
      "HueShift",
      "Desaturate",
      "BrightnessContrast"
    ];
    const colsPerRow = 20;
    const startY = 480;
    const cellW = 230;
    const cellH = 195;
    let prevInRow = null;
    let idx = 0;
    while (g.doc.nodes.length < targetTotal) {
      const col = idx % colsPerRow;
      const row = Math.floor(idx / colsPerRow);
      if (col === 0) prevInRow = null;
      const x = -120 + col * cellW;
      const y = startY + row * cellH;
      const t = col === 0 ? row % 3 === 0 ? "Float" : row % 3 === 1 ? "Color" : "Vec2" : clusterTypes[(idx * 7 + row * 3) % clusterTypes.length];
      const nid = g.node(t, x, y);
      if (prevInRow) {
        const srcN = g.doc.nodes.find((n) => n.id === prevInRow);
        const dstN = g.doc.nodes.find((n) => n.id === nid);
        const srcOut = getNodePorts(srcN, g.doc).outputs[0];
        const dstIn = getNodePorts(dstN, g.doc).inputs[0];
        if (srcOut && dstIn) {
          const chk = validateConnection(g.doc, null, prevInRow, srcOut.id, nid, dstIn.id);
          if (chk.ok) g.edge(prevInRow, srcOut.id, nid, dstIn.id);
        }
      }
      prevInRow = nid;
      if (col === 0 && row % 5 === 0) {
        const palette = ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ec4899"];
        g.comment(-155, y - 42, colsPerRow * cellW + 40, Math.min(5, Math.ceil((targetTotal - g.doc.nodes.length + 1) / colsPerRow)) * cellH + 30, `\uB178\uB4DC \uD074\uB7EC\uC2A4\uD130 #${Math.floor(row / 5) + 1}`, palette[Math.floor(row / 5) % palette.length]);
      }
      idx++;
    }
    return g.build();
  }
  function createRng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s = s + 1831565813 >>> 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function generateRandomValidGraph(seed = 1) {
    const rng = createRng(seed * 2654435761 + 17);
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const g = new GraphBuilder(`Random Graph #${seed}`);
    const sourceTypes = ["UV", "Time", "SinTime", "Pulse", "Float", "Vec2", "Vec3", "Vec4", "Color", "WorldPosition", "ObjectPosition", "NormalVector", "ViewDirection", "ScreenPosition"];
    const midPool = CREATABLE_NODE_DEFS.map((d) => d.type).filter((t) => !sourceTypes.includes(t));
    const heavyTypes = /* @__PURE__ */ new Set(["FBM", "Voronoi"]);
    const nodeCount = 6 + Math.floor(rng() * 14);
    const sourceCount = 2 + Math.floor(rng() * 3);
    const createdIds = [];
    let heavyCount = 0;
    for (let i = 0; i < sourceCount; i++) {
      const t = pick(sourceTypes);
      const params = randomizeParams(t, rng);
      const id = g.node(t, 0, i * 160, { params });
      createdIds.push(id);
    }
    for (let i = sourceCount; i < nodeCount; i++) {
      let t = pick(midPool);
      if (heavyTypes.has(t) && heavyCount >= 2) {
        t = pick(["Add", "Multiply", "Lerp", "Smoothstep", "HueShift", "Fresnel", "Combine", "Split", "Sin", "Gradient"]);
      }
      if (heavyTypes.has(t)) heavyCount++;
      const params = randomizeParams(t, rng);
      const nid = g.node(t, 260 + Math.floor((i - sourceCount) / 3) * 240, (i - sourceCount) % 3 * 180, { params });
      const newNode = g.doc.nodes.find((n) => n.id === nid);
      const ports = getNodePorts(newNode, g.doc);
      const resolved = resolveScopeTypes(g.doc, null);
      for (const inp of ports.inputs) {
        if (rng() > 0.72 && ports.inputs.length > 1) continue;
        for (let tries = 0; tries < 8; tries++) {
          const srcId = pick(createdIds);
          const srcNode = g.doc.nodes.find((n) => n.id === srcId);
          const srcOuts = getNodePorts(srcNode, g.doc).outputs;
          if (!srcOuts.length) continue;
          const srcOut = pick(srcOuts);
          const chk = validateConnection(g.doc, null, srcId, srcOut.id, nid, inp.id, { resolved });
          if (chk.ok) {
            g.edge(srcId, srcOut.id, nid, inp.id);
            break;
          }
        }
      }
      createdIds.push(nid);
    }
    const outId = g.node("Output", 1240, 80, {
      params: {
        surfaceMode: rng() > 0.4 ? "lit" : "unlit",
        doubleSided: rng() > 0.6,
        alphaClip: rng() > 0.75 ? 0.35 : 0
      }
    });
    const fragOnlyReach = computeFragmentOnlyReach(g.doc);
    const resolvedFinal = resolveScopeTypes(g.doc, null);
    const outInputs = ["baseColor", "emission", "alpha", "roughness", "metallic", "normal", "vertexOffset"];
    const shuffledOut = [...outInputs].sort(() => rng() - 0.5);
    const connectCount = 2 + Math.floor(rng() * 4);
    for (let k = 0; k < Math.min(connectCount, shuffledOut.length); k++) {
      const portId = shuffledOut[k];
      const candidates = [...createdIds].reverse();
      for (const srcId of candidates) {
        if (portId === "vertexOffset" && fragOnlyReach.has(srcId)) continue;
        const srcNode = g.doc.nodes.find((n) => n.id === srcId);
        const outs = getNodePorts(srcNode, g.doc).outputs;
        let wired = false;
        for (const o of outs) {
          const chk = validateConnection(g.doc, null, srcId, o.id, outId, portId, { resolved: resolvedFinal });
          if (chk.ok) {
            g.edge(srcId, o.id, outId, portId);
            wired = true;
            break;
          }
        }
        if (wired) break;
      }
    }
    if (seed % 5 === 0) {
      g.node("SimplexNoise", 100, 620, { inputs: { scale: 9 } });
    }
    return g.build();
  }
  function randomizeParams(type, rng) {
    const base = getDefaultParams(type);
    const def = NODE_DEF_MAP[type];
    if (!def?.params) return base;
    for (const p of def.params) {
      if (p.kind === "float") {
        const mn = p.min ?? 0;
        const mx = p.max ?? 1;
        const v = mn + rng() * Math.min(mx - mn, 4);
        base[p.id] = Math.round(v * 100) / 100;
      } else if (p.kind === "int") {
        const mn = p.min ?? 1;
        const mx = Math.min(p.max ?? 5, 4);
        base[p.id] = mn + Math.floor(rng() * (mx - mn + 1));
      } else if (p.kind === "bool") {
        base[p.id] = rng() > 0.5;
      } else if (p.kind === "select" && p.options?.length) {
        base[p.id] = p.options[Math.floor(rng() * p.options.length)].value;
      } else if (p.kind === "text" && type === "Swizzle") {
        const masks = ["x", "xy", "yx", "xyz", "zyx", "rrg", "xyzw"];
        base[p.id] = masks[Math.floor(rng() * masks.length)];
      } else if (p.kind === "color") {
        const hex = "#" + Math.floor(rng() * 16777215).toString(16).padStart(6, "0");
        base[p.id] = hex;
      }
    }
    if (type === "CustomGLSL") {
      const outT = base.outputType || "float";
      const list = SAFE_CUSTOM_EXPRS[outT] || SAFE_CUSTOM_EXPRS.float;
      base.expression = list[Math.floor(rng() * list.length)];
    }
    return base;
  }
  function computeFragmentOnlyReach(doc) {
    const fragOnly = /* @__PURE__ */ new Set();
    for (const n of doc.nodes) {
      if (NODE_DEF_MAP[n.type]?.fragmentOnly) fragOnly.add(n.id);
    }
    let changed = true;
    while (changed) {
      changed = false;
      for (const e of doc.edges) {
        if (fragOnly.has(e.fromNode) && !fragOnly.has(e.toNode)) {
          fragOnly.add(e.toNode);
          changed = true;
        }
      }
    }
    return fragOnly;
  }
  var GraphBuilder, PRESET_LIST, SHOWCASE_PRESETS, SAFE_CUSTOM_EXPRS;
  var init_presets = __esm({
    "out/src/core/presets.js"() {
      init_graph();
      init_nodes();
      init_types();
      GraphBuilder = class {
        constructor(name) {
          this.doc = createEmptyDoc(name, false);
        }
        node(type, x, y, opts = {}) {
          const n = {
            id: allocId(this.doc, "n"),
            type,
            x: Math.round(x),
            y: Math.round(y),
            params: { ...getDefaultParams(type), ...opts.params || {} },
            inputs: { ...opts.inputs || {} }
          };
          if (opts.label) n.label = opts.label;
          this.doc.nodes.push(n);
          return n.id;
        }
        edge(fromNode, fromPort, toNode, toPort) {
          this.doc.edges.push({
            id: allocId(this.doc, "e"),
            fromNode,
            fromPort,
            toNode,
            toPort
          });
        }
        comment(x, y, w, h, title, color) {
          this.doc.comments.push({
            id: allocId(this.doc, "c"),
            x: Math.round(x),
            y: Math.round(y),
            w: Math.round(w),
            h: Math.round(h),
            title,
            color
          });
        }
        build() {
          return this.doc;
        }
      };
      PRESET_LIST = [
        { id: "water", name: "\uBB3C (Water)", desc: "\uD30C\uB3C4 \uBCC0\uC704 \xB7 \uBCF4\uB85C\uB178\uC774 \uCEE4\uC2A4\uD2F1\uC2A4 \xB7 \uD504\uB808\uB12C", defaultMesh: "sphere", create: createWaterPreset },
        { id: "lava", name: "\uC6A9\uC554 (Lava)", desc: "\uB3C4\uBA54\uC778 \uC6CC\uD504 \uADE0\uC5F4 \xB7 \uD654\uC0B0\uC554 \uC694\uCCA0 \xB7 HDR \uBC1C\uAD11", defaultMesh: "knot", create: createLavaPreset },
        { id: "hologram", name: "\uD640\uB85C\uADF8\uB7A8 (Hologram)", desc: "\uC2A4\uCE94\uB77C\uC778 \xB7 \uAE00\uB9AC\uCE58 \uBCC0\uC704 \xB7 \uD504\uB808\uB12C \uBC18\uD22C\uBA85", defaultMesh: "torus", create: createHologramPreset },
        { id: "dissolve", name: "\uB514\uC878\uBE0C (Dissolve)", desc: "\uC560\uB2C8\uBA54\uC774\uC158 \uC5F0\uC18C \xB7 \uC789\uAC78\uBD88 HDR \uC5E3\uC9C0 \xB7 \uC591\uBA74", defaultMesh: "sphere", create: createDissolvePreset },
        { id: "toon", name: "\uD230 (Toon)", desc: "3\uB2E8 \uC140 \uC170\uC774\uB529 \xB7 \uC2A4\uD398\uD058\uB7EC \uD31D \xB7 \uC789\uD06C \uC724\uACFD\uC120", defaultMesh: "knot", create: createToonPreset },
        { id: "aurora", name: "\uC624\uB85C\uB77C (Aurora)", desc: "\uC720\uB3D9 \uCEE4\uD2BC \xB7 \uC218\uC9C1 \uD50C\uB77C\uC988\uB9C8 \xB7 \uADF9\uAD11 \uC2A4\uD399\uD2B8\uB7FC", defaultMesh: "plane", create: createAuroraPreset },
        { id: "empty", name: "\uBE48 \uADF8\uB798\uD504 (Empty)", desc: "\uCD9C\uB825 \uB178\uB4DC\uB9CC \uC788\uB294 \uAE68\uB057\uD55C \uC2DC\uC791\uC810", defaultMesh: "sphere", create: () => createEmptyDoc("\uC0C8 \uC170\uC774\uB354", true) }
      ];
      SHOWCASE_PRESETS = PRESET_LIST.filter((p) => p.id !== "empty");
      SAFE_CUSTOM_EXPRS = {
        float: ["0.5 + 0.5 * sin(a * 3.14 + uTime)", "clamp(a * b, 0.0, 1.0)", "fract(uv.x + uv.y + a)"],
        vec2: ["uv * max(a, 0.2) + vec2(b * 0.1)", "vec2(sin(a), cos(b)) * 0.5 + 0.5"],
        vec3: ["abs(v) * (0.5 + 0.5 * sin(uTime + a))", "vec3(uv, clamp(a, 0.0, 1.0))"],
        vec4: ["vec4(clamp(v, 0.0, 1.0), clamp(a, 0.1, 1.0))"]
      };
    }
  });

  // out/src/core/serialize.js
  function packScope(scope) {
    return [
      (scope.nodes || []).map((n) => {
        const row = [n.id, n.type, Math.round(n.x), Math.round(n.y)];
        const hasP = n.params && Object.keys(n.params).length > 0;
        const hasI = n.inputs && Object.keys(n.inputs).length > 0;
        const hasL = !!n.label;
        if (hasP || hasI || hasL) row.push(hasP ? n.params : 0);
        if (hasI || hasL) row.push(hasI ? n.inputs : 0);
        if (hasL) row.push(n.label);
        return row;
      }),
      (scope.edges || []).map((e) => [e.id, e.fromNode, e.fromPort, e.toNode, e.toPort]),
      (scope.comments || []).map((c) => [c.id, Math.round(c.x), Math.round(c.y), Math.round(c.w), Math.round(c.h), c.title, c.color])
    ];
  }
  function unpackScope(arr) {
    const [nodesArr, edgesArr, commentsArr] = arr;
    return {
      nodes: (nodesArr || []).map((r) => {
        const n = {
          id: r[0],
          type: r[1],
          x: r[2],
          y: r[3],
          params: r[4] && typeof r[4] === "object" ? r[4] : {},
          inputs: r[5] && typeof r[5] === "object" ? r[5] : {}
        };
        if (r[6]) n.label = r[6];
        return n;
      }),
      edges: (edgesArr || []).map((r) => ({
        id: r[0],
        fromNode: r[1],
        fromPort: r[2],
        toNode: r[3],
        toPort: r[4]
      })),
      comments: (commentsArr || []).map((r) => ({
        id: r[0],
        x: r[1],
        y: r[2],
        w: r[3],
        h: r[4],
        title: r[5],
        color: r[6]
      }))
    };
  }
  function packDoc(doc) {
    const sgs = {};
    for (const [k, sg] of Object.entries(doc.subgraphs || {})) {
      sgs[k] = [sg.id, sg.name, sg.inputs, sg.outputs, packScope(sg)];
    }
    return [doc.version || 1, doc.name || "Shader", doc.nextId || 1, packScope(doc), sgs];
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
        ...sgScope
      };
    }
    return {
      version: version || 1,
      name: name || "Shader",
      nextId: nextId || 1,
      ...scope,
      subgraphs
    };
  }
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
          flags |= 1 << bit;
          const distCode = bestDist - 1;
          const lenCode = bestLen - 3;
          out.push((lenCode & 15) << 4 | distCode >> 8 & 15);
          out.push(distCode & 255);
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
        if (flags & 1 << bit) {
          if (i + 1 >= len) throw new Error("\uC798\uBABB\uB41C \uC555\uCD95 \uC2A4\uD2B8\uB9BC\uC785\uB2C8\uB2E4.");
          const hi = data[i++];
          const lo = data[i++];
          const matchLen = (hi >> 4 & 15) + 3;
          const dist = ((hi & 15) << 8 | lo) + 1;
          if (dist > out.length) throw new Error("\uC190\uC0C1\uB41C \uACF5\uC720 \uBB38\uC790\uC5F4\uC785\uB2C8\uB2E4.");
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
    let bin = "";
    const chunk = 32768;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function base64UrlToBytes(str) {
    const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - str.length % 4);
    const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function encodeShareString(doc) {
    const packed = JSON.stringify(packDoc(doc));
    const utf8 = new TextEncoder().encode(packed);
    const compressed = lzCompress(utf8);
    return SHARE_PREFIX + bytesToBase64Url(compressed);
  }
  function decodeShareString(str) {
    const trimmed = String(str || "").trim();
    let payload = trimmed;
    const hashIdx = trimmed.indexOf("#g=");
    if (hashIdx !== -1) payload = trimmed.slice(hashIdx + 3);
    if (!payload.startsWith(SHARE_PREFIX)) {
      throw new Error("\uC9C0\uC6D0\uD558\uC9C0 \uC54A\uB294 \uACF5\uC720 \uBB38\uC790\uC5F4 \uD615\uC2DD\uC785\uB2C8\uB2E4 (SG1: \uB85C \uC2DC\uC791\uD574\uC57C \uD574\uC694).");
    }
    const bytes = base64UrlToBytes(payload.slice(SHARE_PREFIX.length));
    const utf8 = lzDecompress(bytes);
    const json = new TextDecoder().decode(utf8);
    const parsed = JSON.parse(json);
    return validateLoadedDoc(unpackDoc(parsed));
  }
  function serializeDocJSON(doc) {
    return JSON.stringify(doc, null, 2);
  }
  function parseDocJSON(text) {
    const obj = JSON.parse(text);
    return validateLoadedDoc(obj);
  }
  function validateLoadedDoc(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
      throw new Error("\uC62C\uBC14\uB978 \uC170\uC774\uB354 \uADF8\uB798\uD504 \uBB38\uC11C\uAC00 \uC544\uB2D9\uB2C8\uB2E4.");
    }
    const doc = deepClone(raw);
    doc.version = doc.version || 1;
    doc.name = String(doc.name || "Imported Shader");
    doc.comments = Array.isArray(doc.comments) ? doc.comments : [];
    doc.subgraphs = doc.subgraphs && typeof doc.subgraphs === "object" ? doc.subgraphs : {};
    let maxId = Number(doc.nextId) || 1;
    const scan = (id) => {
      const m = String(id || "").match(/(\d+)$/);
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
  var SHARE_PREFIX;
  var init_serialize = __esm({
    "out/src/core/serialize.js"() {
      init_graph();
      SHARE_PREFIX = "SG1:";
    }
  });

  // out/src/gl/meshes.js
  function buildWireIndices(triIndices) {
    const edges = /* @__PURE__ */ new Set();
    const lines = [];
    for (let i = 0; i < triIndices.length; i += 3) {
      const a = triIndices[i], b = triIndices[i + 1], c = triIndices[i + 2];
      const pairs = [[a, b], [b, c], [c, a]];
      for (const [u, v] of pairs) {
        const lo = u < v ? u : v;
        const hi = u < v ? v : u;
        const k = lo * 65536 + hi;
        if (!edges.has(k)) {
          edges.add(k);
          lines.push(lo, hi);
        }
      }
    }
    return new Uint32Array(lines);
  }
  function createSphereMesh(segU = 64, segV = 48, radius = 1.08) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    for (let iy = 0; iy <= segV; iy++) {
      const v = iy / segV;
      const phi = v * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      for (let ix = 0; ix <= segU; ix++) {
        const u = ix / segU;
        const theta = u * Math.PI * 2;
        const nx = -Math.cos(theta) * sinP;
        const ny = cosP;
        const nz = Math.sin(theta) * sinP;
        positions.push(nx * radius, ny * radius, nz * radius);
        normals.push(nx, ny, nz);
        uvs.push(u, 1 - v);
      }
    }
    const stride = segU + 1;
    for (let iy = 0; iy < segV; iy++) {
      for (let ix = 0; ix < segU; ix++) {
        const a = iy * stride + ix;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const idx = new Uint32Array(indices);
    return {
      name: "sphere",
      label: "\uAD6C",
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      indices: idx,
      wireIndices: buildWireIndices(idx)
    };
  }
  function createPlaneMesh(seg = 64, size = 2.25) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    for (let iy = 0; iy <= seg; iy++) {
      const v = iy / seg;
      const y = (v - 0.5) * size;
      for (let ix = 0; ix <= seg; ix++) {
        const u = ix / seg;
        const x = (u - 0.5) * size;
        positions.push(x, y, 0);
        normals.push(0, 0, 1);
        uvs.push(u, v);
      }
    }
    const stride = seg + 1;
    for (let iy = 0; iy < seg; iy++) {
      for (let ix = 0; ix < seg; ix++) {
        const a = iy * stride + ix;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    const idx = new Uint32Array(indices);
    return {
      name: "plane",
      label: "\uD3C9\uBA74",
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      indices: idx,
      wireIndices: buildWireIndices(idx)
    };
  }
  function createTorusMesh(segMajor = 84, segMinor = 42, R = 0.84, r = 0.36) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segMajor; i++) {
      const u = i / segMajor;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      for (let j = 0; j <= segMinor; j++) {
        const v = j / segMinor;
        const phi = v * Math.PI * 2;
        const cosP = Math.cos(phi);
        const sinP = Math.sin(phi);
        const x = (R + r * cosP) * cosT;
        const y = r * sinP;
        const z = (R + r * cosP) * sinT;
        const nx = cosP * cosT;
        const ny = sinP;
        const nz = cosP * sinT;
        positions.push(x, y, z);
        normals.push(nx, ny, nz);
        uvs.push(u * 2, v);
      }
    }
    const stride = segMinor + 1;
    for (let i = 0; i < segMajor; i++) {
      for (let j = 0; j < segMinor; j++) {
        const a = i * stride + j;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    const idx = new Uint32Array(indices);
    return {
      name: "torus",
      label: "\uD1A0\uB7EC\uC2A4",
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      indices: idx,
      wireIndices: buildWireIndices(idx)
    };
  }
  function createSculptedKnotMesh(segU = 192, segV = 44) {
    const p = 2;
    const q = 3;
    const scale = 0.56;
    const baseTube = 0.27;
    const curvePos = (t) => {
      const ct = Math.cos(p * t);
      const st = Math.sin(p * t);
      const r = 1.45 + 0.55 * Math.cos(q * t);
      return [
        r * ct * scale,
        0.62 * Math.sin(q * t) * scale,
        r * st * scale
      ];
    };
    const norm3 = (v) => {
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    };
    const cross3 = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
    const surfacePoint = (u, v) => {
      const t = u * Math.PI * 2;
      const phi = v * Math.PI * 2;
      const eps = 1e-4;
      const c = curvePos(t);
      const cp = curvePos(t + eps);
      const cm = curvePos(t - eps);
      const T = norm3([cp[0] - cm[0], cp[1] - cm[1], cp[2] - cm[2]]);
      const ref = norm3([c[0], c[1] + 0.15, c[2]]);
      const B = norm3(cross3(T, ref));
      const N = norm3(cross3(B, T));
      const flute = 1 + 0.17 * Math.sin(5 * phi + 3 * t) + 0.08 * Math.cos(3 * t);
      const rad = baseTube * flute;
      const cx = Math.cos(phi) * rad;
      const cy = Math.sin(phi) * rad;
      return [
        c[0] + N[0] * cx + B[0] * cy,
        c[1] + N[1] * cx + B[1] * cy,
        c[2] + N[2] * cx + B[2] * cy
      ];
    };
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const du = 1e-4;
    const dv = 1e-4;
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const t = u * Math.PI * 2;
      const center = curvePos(t);
      for (let j = 0; j <= segV; j++) {
        const v = j / segV;
        const pt = surfacePoint(u, v);
        const pu = surfacePoint(u + du, v);
        const pv = surfacePoint(u, v + dv);
        const dU = [pu[0] - pt[0], pu[1] - pt[1], pu[2] - pt[2]];
        const dV = [pv[0] - pt[0], pv[1] - pt[1], pv[2] - pt[2]];
        let n = norm3(cross3(dU, dV));
        const outDir = [pt[0] - center[0], pt[1] - center[1], pt[2] - center[2]];
        if (n[0] * outDir[0] + n[1] * outDir[1] + n[2] * outDir[2] < 0) {
          n = [-n[0], -n[1], -n[2]];
        }
        positions.push(pt[0], pt[1], pt[2]);
        normals.push(n[0], n[1], n[2]);
        uvs.push(u * 3, v);
      }
    }
    const stride = segV + 1;
    for (let i = 0; i < segU; i++) {
      for (let j = 0; j < segV; j++) {
        const a = i * stride + j;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
        const bx = positions[b * 3] - ax, by = positions[b * 3 + 1] - ay, bz = positions[b * 3 + 2] - az;
        const cx = positions[c * 3] - ax, cy = positions[c * 3 + 1] - ay, cz = positions[c * 3 + 2] - az;
        const fn = cross3([bx, by, bz], [cx, cy, cz]);
        const dotN = fn[0] * normals[a * 3] + fn[1] * normals[a * 3 + 1] + fn[2] * normals[a * 3 + 2];
        if (dotN >= 0) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }
    const idx = new Uint32Array(indices);
    return {
      name: "knot",
      label: "\uAD74\uACE1 \uBA54\uC2DC",
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      indices: idx,
      wireIndices: buildWireIndices(idx)
    };
  }
  function createAllMeshes() {
    return {
      sphere: createSphereMesh(),
      plane: createPlaneMesh(),
      torus: createTorusMesh(),
      knot: createSculptedKnotMesh()
    };
  }
  var init_meshes = __esm({
    "out/src/gl/meshes.js"() {
    }
  });

  // out/src/gl/preview3d.js
  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect,
      0,
      0,
      0,
      0,
      f,
      0,
      0,
      0,
      0,
      (far + near) * nf,
      -1,
      0,
      0,
      2 * far * near * nf,
      0
    ]);
  }
  function mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zl = Math.hypot(zx, zy, zz) || 1;
    zx /= zl;
    zy /= zl;
    zz /= zl;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    let xl = Math.hypot(xx, xy, xz) || 1;
    xx /= xl;
    xy /= xl;
    xz /= xl;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    return new Float32Array([
      xx,
      yx,
      zx,
      0,
      xy,
      yy,
      zy,
      0,
      xz,
      yz,
      zz,
      0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1
    ]);
  }
  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] = a[0 * 4 + r] * b[c * 4 + 0] + a[1 * 4 + r] * b[c * 4 + 1] + a[2 * 4 + r] * b[c * 4 + 2] + a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }
  function mat4RotateY(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([
      c,
      0,
      -s,
      0,
      0,
      1,
      0,
      0,
      s,
      0,
      c,
      0,
      0,
      0,
      0,
      1
    ]);
  }
  function mat3FromMat4(m) {
    return new Float32Array([
      m[0],
      m[1],
      m[2],
      m[4],
      m[5],
      m[6],
      m[8],
      m[9],
      m[10]
    ]);
  }
  function parseShaderLog(log, stage, lineToNodes) {
    const errors = [];
    const lines = String(log || "").split("\n").map((s) => s.trim()).filter(Boolean);
    for (const raw of lines) {
      const m = raw.match(/ERROR:\s*\d+:(\d+):\s*(.*)/i);
      if (m) {
        const lineNo = parseInt(m[1], 10);
        const nodes = lineToNodes?.[lineNo] || [];
        errors.push({
          stage,
          line: lineNo,
          nodeId: nodes[0] || null,
          nodeIds: nodes,
          message: m[2] || raw
        });
      } else if (/error/i.test(raw)) {
        errors.push({ stage, line: null, nodeId: null, nodeIds: [], message: raw });
      }
    }
    return errors;
  }
  var LIGHTING_PRESETS, FULLSCREEN_VS, BACKDROP_FS, WIREFRAME_VS, WIREFRAME_FS, BLOOM_EXTRACT_FS, BLUR_FS, COMPOSITE_FS, Preview3DRenderer;
  var init_preview3d = __esm({
    "out/src/gl/preview3d.js"() {
      init_meshes();
      LIGHTING_PRESETS = {
        studio: {
          label: "\uC2A4\uD29C\uB514\uC624",
          lightDir: [0.58, 0.78, 0.62],
          lightColor: [1.18, 1.14, 1.08],
          skyColor: [0.38, 0.52, 0.72],
          groundColor: [0.12, 0.13, 0.18],
          bgTop: [0.06, 0.08, 0.12],
          bgBottom: [0.03, 0.04, 0.06]
        },
        sunset: {
          label: "\uC77C\uBAB0",
          lightDir: [0.78, 0.36, 0.52],
          lightColor: [1.4, 0.82, 0.52],
          skyColor: [0.55, 0.34, 0.52],
          groundColor: [0.15, 0.09, 0.12],
          bgTop: [0.11, 0.06, 0.1],
          bgBottom: [0.04, 0.03, 0.05]
        },
        cyber: {
          label: "\uC0AC\uC774\uBC84",
          lightDir: [-0.55, 0.65, 0.52],
          lightColor: [0.65, 1.15, 1.45],
          skyColor: [0.42, 0.2, 0.62],
          groundColor: [0.06, 0.12, 0.18],
          bgTop: [0.04, 0.05, 0.11],
          bgBottom: [0.02, 0.03, 0.06]
        },
        night: {
          label: "\uBC24\uD558\uB298",
          lightDir: [0.35, 0.85, 0.4],
          lightColor: [0.72, 0.84, 1.15],
          skyColor: [0.12, 0.22, 0.42],
          groundColor: [0.04, 0.05, 0.09],
          bgTop: [0.02, 0.04, 0.08],
          bgBottom: [0.01, 0.015, 0.03]
        }
      };
      FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`;
      BACKDROP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uBgTop;
uniform vec3 uBgBottom;
uniform vec2 uResolution;
out vec4 fragColor;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  p.x *= uResolution.x / max(uResolution.y, 1.0);
  float vig = 1.0 - smoothstep(0.35, 1.75, length(p));
  vec3 col = mix(uBgBottom, uBgTop, clamp(vUv.y * 0.85 + 0.15 * vig, 0.0, 1.0));
  // Subtle studio radial floor glow & dot grid
  float glow = exp(-dot(p - vec2(0.0, -0.15), p - vec2(0.0, -0.15)) * 1.4) * 0.055;
  vec2 g = abs(fract(gl_FragCoord.xy / 28.0 - 0.5) - 0.5) / (1.0 / 28.0);
  float dotMask = smoothstep(1.3, 0.4, length(g));
  col += vec3(0.18, 0.24, 0.36) * (glow + dotMask * 0.035 * vig);
  fragColor = vec4(col, 1.0);
}`;
      WIREFRAME_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
uniform mat4 uModel;
uniform mat4 uViewProj;
void main() {
  vec4 wp = uModel * vec4(aPosition * 1.0025, 1.0);
  gl_Position = uViewProj * wp;
}`;
      WIREFRAME_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() {
  fragColor = vec4(0.35, 0.85, 1.0, 0.28);
}`;
      BLOOM_EXTRACT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
out vec4 fragColor;
void main() {
  vec3 c = texture(uScene, vUv).rgb;
  float br = max(c.r, max(c.g, c.b));
  // Only true HDR emission (> 1.05) triggers bloom so normal surfaces stay rich & crisp
  float soft = smoothstep(1.05, 1.95, br);
  fragColor = vec4(max(c - vec3(0.85), vec3(0.0)) * soft, 1.0);
}`;
      BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexelStep;
out vec4 fragColor;
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += texture(uTex, vUv + uTexelStep * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv - uTexelStep * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv + uTexelStep * 3.230769).rgb * 0.070270;
  sum += texture(uTex, vUv - uTexelStep * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}`;
      COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomStrength;
out vec4 fragColor;
// Perceptual highlight roll-off: preserves deep sRGB shadows & saturated colors while smoothly compressing HDR peaks
vec3 filmicRoll(vec3 x) {
  vec3 peak = max(x - vec3(0.82), vec3(0.0));
  vec3 base = min(x, vec3(0.82));
  return base + (peak / (1.0 + peak * 0.85)) * 0.34;
}
void main() {
  vec3 col = texture(uScene, vUv).rgb + texture(uBloom, vUv).rgb * uBloomStrength;
  col = clamp(filmicRoll(col), 0.0, 1.0);
  fragColor = vec4(col, 1.0);
}`;
      Preview3DRenderer = class {
        constructor(canvas) {
          this.canvas = canvas;
          this.gl = canvas.getContext("webgl2", {
            antialias: true,
            alpha: false,
            premultipliedAlpha: false,
            preserveDrawingBuffer: true
          });
          if (!this.gl) {
            this.available = false;
            return;
          }
          this.available = true;
          const gl = this.gl;
          this.hasFloatFbo = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
          this.meshName = "sphere";
          this.lightingKey = "studio";
          this.autoRotate = true;
          this.bloomEnabled = true;
          this.wireframe = false;
          this.paused = false;
          this.doubleSided = false;
          this.time = 0;
          this.modelYaw = 0;
          this.camYaw = 0.52;
          this.camPitch = 0.32;
          this.camDist = 3.35;
          this.camTarget = [0, 0, 0];
          this._targetYaw = this.camYaw;
          this._targetPitch = this.camPitch;
          this._targetDist = this.camDist;
          this.activeProgram = null;
          this.activeUniforms = {};
          this.lastGoodCompile = null;
          this._lastShaderKey = "";
          this.lastErrors = [];
          this.compileCount = 0;
          this._initResources();
          this._bindCameraEvents();
        }
        _compileStage(type, source) {
          const gl = this.gl;
          const shader = gl.createShader(type);
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
          const log = gl.getShaderInfoLog(shader) || "";
          return { shader, ok, log };
        }
        _createProgram(vsSrc, fsSrc) {
          const gl = this.gl;
          const vs = this._compileStage(gl.VERTEX_SHADER, vsSrc);
          const fs = this._compileStage(gl.FRAGMENT_SHADER, fsSrc);
          if (!vs.ok || !fs.ok) {
            gl.deleteShader(vs.shader);
            gl.deleteShader(fs.shader);
            return { ok: false, vsLog: vs.ok ? "" : vs.log, fsLog: fs.ok ? "" : fs.log, linkLog: "" };
          }
          const prog = gl.createProgram();
          gl.attachShader(prog, vs.shader);
          gl.attachShader(prog, fs.shader);
          gl.linkProgram(prog);
          gl.deleteShader(vs.shader);
          gl.deleteShader(fs.shader);
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            const linkLog = gl.getProgramInfoLog(prog) || "Program link failed";
            gl.deleteProgram(prog);
            return { ok: false, vsLog: "", fsLog: "", linkLog };
          }
          return { ok: true, program: prog };
        }
        /**
         * Test-compile a shader pair against the REAL WebGL2 driver without disturbing
         * the currently active preview shader. Used by ?verify=1.
         */
        testCompile(vertexSource, fragmentSource) {
          if (!this.available) return { ok: false, error: "WebGL2 unavailable" };
          const res = this._createProgram(vertexSource, fragmentSource);
          if (res.ok) {
            this.gl.deleteProgram(res.program);
            return { ok: true };
          }
          return { ok: false, error: res.fsLog || res.vsLog || res.linkLog || "Unknown GLSL compile error" };
        }
        _initResources() {
          const gl = this.gl;
          this.emptyVao = gl.createVertexArray();
          const rawMeshes = createAllMeshes();
          this.meshes = {};
          for (const [key, m] of Object.entries(rawMeshes)) {
            const vao = gl.createVertexArray();
            gl.bindVertexArray(vao);
            const posBuf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
            gl.bufferData(gl.ARRAY_BUFFER, m.positions, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
            const nrmBuf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
            gl.bufferData(gl.ARRAY_BUFFER, m.normals, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(1);
            gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
            const uvBuf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
            gl.bufferData(gl.ARRAY_BUFFER, m.uvs, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(2);
            gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
            const idxBuf = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW);
            gl.bindVertexArray(null);
            const wireVao = gl.createVertexArray();
            gl.bindVertexArray(wireVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
            const wireIdxBuf = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireIdxBuf);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.wireIndices, gl.STATIC_DRAW);
            gl.bindVertexArray(null);
            this.meshes[key] = {
              vao,
              wireVao,
              indexCount: m.indices.length,
              wireCount: m.wireIndices.length,
              label: m.label
            };
          }
          this.backdropProg = this._createProgram(FULLSCREEN_VS, BACKDROP_FS).program;
          this.wireProg = this._createProgram(WIREFRAME_VS, WIREFRAME_FS).program;
          this.extractProg = this._createProgram(FULLSCREEN_VS, BLOOM_EXTRACT_FS).program;
          this.blurProg = this._createProgram(FULLSCREEN_VS, BLUR_FS).program;
          this.compProg = this._createProgram(FULLSCREEN_VS, COMPOSITE_FS).program;
          this.fboWidth = 0;
          this.fboHeight = 0;
          this.fbosReady = false;
        }
        _ensureFbos(w, h) {
          if (this.fboWidth === w && this.fboHeight === h && this.fbosReady) return;
          const gl = this.gl;
          this._destroyFbos();
          this.fboWidth = w;
          this.fboHeight = h;
          const internalFormat = this.hasFloatFbo ? gl.RGBA16F : gl.RGBA8;
          const type = this.hasFloatFbo ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
          const makeTarget = (tw, th, withDepth) => {
            const fbo = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            const tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, tw, th, 0, gl.RGBA, type, null);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
            let depth = null;
            if (withDepth) {
              depth = gl.createRenderbuffer();
              gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
              gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, tw, th);
              gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
            }
            const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            return { fbo, tex, depth, w: tw, h: th, ok: status === gl.FRAMEBUFFER_COMPLETE };
          };
          const bw = Math.max(2, Math.floor(w / 2));
          const bh = Math.max(2, Math.floor(h / 2));
          this.sceneFbo = makeTarget(w, h, true);
          this.bloomFboA = makeTarget(bw, bh, false);
          this.bloomFboB = makeTarget(bw, bh, false);
          this.fbosReady = this.sceneFbo.ok && this.bloomFboA.ok && this.bloomFboB.ok;
        }
        _destroyFbos() {
          const gl = this.gl;
          for (const t of [this.sceneFbo, this.bloomFboA, this.bloomFboB]) {
            if (!t) continue;
            if (t.fbo) gl.deleteFramebuffer(t.fbo);
            if (t.tex) gl.deleteTexture(t.tex);
            if (t.depth) gl.deleteRenderbuffer(t.depth);
          }
          this.sceneFbo = this.bloomFboA = this.bloomFboB = null;
          this.fbosReady = false;
        }
        /**
         * Apply a new compiled graph result. If compilation fails, preserves the last
         * good WebGLProgram and returns structured node-mapped diagnostics.
         */
        updateShader(compileResult) {
          if (!this.available) return { ok: false, errors: [{ message: "WebGL2 unavailable" }] };
          this.compileCount++;
          if (compileResult.errors?.length) {
            this.lastErrors = compileResult.errors;
            return { ok: false, errors: compileResult.errors, keptLastGood: !!this.activeProgram };
          }
          const shaderKey = `${compileResult.vertexSource}\0${compileResult.fragmentSource}\0${!!compileResult.stats?.doubleSided}`;
          if (this.activeProgram && shaderKey === this._lastShaderKey) {
            this.lastErrors = [];
            return { ok: true, errors: [], cached: true };
          }
          const res = this._createProgram(compileResult.vertexSource, compileResult.fragmentSource);
          if (!res.ok) {
            const parsed = [
              ...parseShaderLog(res.vsLog, "vertex", compileResult.vtxLineToNodes),
              ...parseShaderLog(res.fsLog, "fragment", compileResult.fragLineToNodes)
            ];
            if (!parsed.length && res.linkLog) {
              parsed.push({ stage: "link", line: null, nodeId: null, nodeIds: [], message: res.linkLog });
            }
            this.lastErrors = parsed;
            return { ok: false, errors: parsed, rawLog: res.fsLog || res.vsLog || res.linkLog, keptLastGood: !!this.activeProgram };
          }
          const gl = this.gl;
          if (this.activeProgram) gl.deleteProgram(this.activeProgram);
          this.activeProgram = res.program;
          this._lastShaderKey = shaderKey;
          this.doubleSided = !!compileResult.stats?.doubleSided;
          this.lastGoodCompile = compileResult;
          this.lastErrors = [];
          const names = ["uModel", "uViewProj", "uNormalMat", "uTime", "uCameraPos", "uLightDir", "uLightColor", "uSkyColor", "uGroundColor", "uResolution"];
          this.activeUniforms = {};
          for (const n of names) {
            this.activeUniforms[n] = gl.getUniformLocation(this.activeProgram, n);
          }
          return { ok: true, errors: [] };
        }
        setMesh(name) {
          if (this.meshes[name]) this.meshName = name;
        }
        resetCamera() {
          this._targetYaw = 0.52;
          this._targetPitch = 0.32;
          this._targetDist = 3.35;
          this.camTarget = [0, 0, 0];
          this.modelYaw = 0;
        }
        _bindCameraEvents() {
          let dragging = false;
          let panMode = false;
          let lx = 0, ly = 0;
          this.canvas.addEventListener("pointerdown", (e) => {
            dragging = true;
            panMode = e.button === 2 || e.shiftKey;
            lx = e.clientX;
            ly = e.clientY;
            this.canvas.setPointerCapture(e.pointerId);
          });
          this.canvas.addEventListener("pointermove", (e) => {
            if (!dragging) return;
            const dx = e.clientX - lx;
            const dy = e.clientY - ly;
            lx = e.clientX;
            ly = e.clientY;
            if (panMode) {
              const s = this.camDist * 2e-3;
              this.camTarget[0] -= Math.cos(this.camYaw) * dx * s;
              this.camTarget[2] += Math.sin(this.camYaw) * dx * s;
              this.camTarget[1] += dy * s;
            } else {
              this._targetYaw -= dx * 8e-3;
              this._targetPitch = Math.max(-1.42, Math.min(1.42, this._targetPitch + dy * 8e-3));
            }
          });
          const endDrag = () => {
            dragging = false;
          };
          this.canvas.addEventListener("pointerup", endDrag);
          this.canvas.addEventListener("pointercancel", endDrag);
          this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
          this.canvas.addEventListener("dblclick", () => this.resetCamera());
          this.canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            this._targetDist = Math.max(1.75, Math.min(7.5, this._targetDist * (1 + Math.sign(e.deltaY) * 0.09)));
          }, { passive: false });
        }
        render(dt) {
          if (!this.available) return;
          const gl = this.gl;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = Math.max(2, Math.round(this.canvas.clientWidth * dpr));
          const h = Math.max(2, Math.round(this.canvas.clientHeight * dpr));
          if (this.canvas.width !== w || this.canvas.height !== h) {
            this.canvas.width = w;
            this.canvas.height = h;
          }
          if (!this.paused) {
            this.time += dt;
            if (this.autoRotate) {
              if (this.meshName === "plane") {
                this.modelYaw = Math.sin(this.time * 0.55) * 0.34;
              } else {
                this.modelYaw += dt * 0.36;
              }
            }
          }
          const damp = Math.min(1, dt * 14);
          this.camYaw += (this._targetYaw - this.camYaw) * damp;
          this.camPitch += (this._targetPitch - this.camPitch) * damp;
          this.camDist += (this._targetDist - this.camDist) * damp;
          const cp = Math.cos(this.camPitch);
          const eye = [
            this.camTarget[0] + Math.sin(this.camYaw) * cp * this.camDist,
            this.camTarget[1] + Math.sin(this.camPitch) * this.camDist,
            this.camTarget[2] + Math.cos(this.camYaw) * cp * this.camDist
          ];
          const proj = mat4Perspective(Math.PI / 4, w / h, 0.1, 40);
          const view = mat4LookAt(eye, this.camTarget, [0, 1, 0]);
          const viewProj = mat4Mul(proj, view);
          const model = mat4RotateY(this.modelYaw);
          const normalMat = mat3FromMat4(model);
          const light = LIGHTING_PRESETS[this.lightingKey] || LIGHTING_PRESETS.studio;
          const lLen = Math.hypot(...light.lightDir) || 1;
          const lDir = [light.lightDir[0] / lLen, light.lightDir[1] / lLen, light.lightDir[2] / lLen];
          this._ensureFbos(w, h);
          const usePost = this.fbosReady;
          gl.bindFramebuffer(gl.FRAMEBUFFER, usePost ? this.sceneFbo.fbo : null);
          gl.viewport(0, 0, w, h);
          gl.clearColor(light.bgBottom[0], light.bgBottom[1], light.bgBottom[2], 1);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.disable(gl.DEPTH_TEST);
          gl.disable(gl.BLEND);
          gl.disable(gl.CULL_FACE);
          gl.useProgram(this.backdropProg);
          gl.uniform3fv(gl.getUniformLocation(this.backdropProg, "uBgTop"), light.bgTop);
          gl.uniform3fv(gl.getUniformLocation(this.backdropProg, "uBgBottom"), light.bgBottom);
          gl.uniform2f(gl.getUniformLocation(this.backdropProg, "uResolution"), w, h);
          gl.bindVertexArray(this.emptyVao);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          const mesh = this.meshes[this.meshName] || this.meshes.sphere;
          if (this.activeProgram && mesh) {
            gl.enable(gl.DEPTH_TEST);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(this.activeProgram);
            const u = this.activeUniforms;
            if (u.uModel) gl.uniformMatrix4fv(u.uModel, false, model);
            if (u.uViewProj) gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
            if (u.uNormalMat) gl.uniformMatrix3fv(u.uNormalMat, false, normalMat);
            if (u.uTime) gl.uniform1f(u.uTime, this.time);
            if (u.uCameraPos) gl.uniform3fv(u.uCameraPos, eye);
            if (u.uLightDir) gl.uniform3fv(u.uLightDir, lDir);
            if (u.uLightColor) gl.uniform3fv(u.uLightColor, light.lightColor);
            if (u.uSkyColor) gl.uniform3fv(u.uSkyColor, light.skyColor);
            if (u.uGroundColor) gl.uniform3fv(u.uGroundColor, light.groundColor);
            if (u.uResolution) gl.uniform2f(u.uResolution, w, h);
            gl.bindVertexArray(mesh.vao);
            const isTranslucentTwoPass = this.doubleSided && this.meshName !== "plane" && this.lastGoodCompile?.stats?.surfaceMode === "unlit";
            if (isTranslucentTwoPass) {
              gl.enable(gl.CULL_FACE);
              gl.depthMask(false);
              gl.cullFace(gl.FRONT);
              gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0);
              gl.cullFace(gl.BACK);
              gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0);
              gl.depthMask(true);
            } else {
              if (this.doubleSided || this.meshName === "plane") {
                gl.disable(gl.CULL_FACE);
              } else {
                gl.enable(gl.CULL_FACE);
                gl.cullFace(gl.BACK);
              }
              gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0);
            }
            if (this.wireframe) {
              gl.useProgram(this.wireProg);
              gl.uniformMatrix4fv(gl.getUniformLocation(this.wireProg, "uModel"), false, model);
              gl.uniformMatrix4fv(gl.getUniformLocation(this.wireProg, "uViewProj"), false, viewProj);
              gl.bindVertexArray(mesh.wireVao);
              gl.drawElements(gl.LINES, mesh.wireCount, gl.UNSIGNED_INT, 0);
            }
            gl.bindVertexArray(null);
          }
          if (usePost) {
            gl.disable(gl.DEPTH_TEST);
            gl.disable(gl.BLEND);
            gl.disable(gl.CULL_FACE);
            gl.bindVertexArray(this.emptyVao);
            if (this.bloomEnabled) {
              gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA.fbo);
              gl.viewport(0, 0, this.bloomFboA.w, this.bloomFboA.h);
              gl.useProgram(this.extractProg);
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.tex);
              gl.uniform1i(gl.getUniformLocation(this.extractProg, "uScene"), 0);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
              gl.useProgram(this.blurProg);
              const stepLoc = gl.getUniformLocation(this.blurProg, "uTexelStep");
              const texLoc = gl.getUniformLocation(this.blurProg, "uTex");
              gl.uniform1i(texLoc, 0);
              for (let pass = 0; pass < 2; pass++) {
                const radius = pass === 0 ? 1 : 2.2;
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB.fbo);
                gl.bindTexture(gl.TEXTURE_2D, this.bloomFboA.tex);
                gl.uniform2f(stepLoc, radius / this.bloomFboA.w, 0);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA.fbo);
                gl.bindTexture(gl.TEXTURE_2D, this.bloomFboB.tex);
                gl.uniform2f(stepLoc, 0, radius / this.bloomFboA.h);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
              }
            }
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, w, h);
            gl.useProgram(this.compProg);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.tex);
            gl.uniform1i(gl.getUniformLocation(this.compProg, "uScene"), 0);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, this.bloomFboA.tex);
            gl.uniform1i(gl.getUniformLocation(this.compProg, "uBloom"), 1);
            gl.uniform1f(gl.getUniformLocation(this.compProg, "uBloomStrength"), this.bloomEnabled ? 0.72 : 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.bindVertexArray(null);
          }
        }
      };
    }
  });

  // out/src/gl/nodeThumbnails.js
  var TILE_SIZE, GRID_DIM, MAX_TILES, THUMB_VS, NodeThumbnailAtlas;
  var init_nodeThumbnails = __esm({
    "out/src/gl/nodeThumbnails.js"() {
      init_compiler();
      TILE_SIZE = 64;
      GRID_DIM = 16;
      MAX_TILES = GRID_DIM * GRID_DIM;
      THUMB_VS = `#version 300 es
precision mediump float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`;
      NodeThumbnailAtlas = class {
        constructor() {
          this.canvas = document.createElement("canvas");
          this.canvas.width = TILE_SIZE * GRID_DIM;
          this.canvas.height = TILE_SIZE * GRID_DIM;
          this.gl = this.canvas.getContext("webgl2", {
            antialias: false,
            alpha: false,
            preserveDrawingBuffer: true
          });
          this.available = !!this.gl;
          this.tileSize = TILE_SIZE;
          this.revision = 0;
          this.entries = /* @__PURE__ */ new Map();
          this.progCache = /* @__PURE__ */ new Map();
          this.freeSlots = [];
          for (let i = MAX_TILES - 1; i >= 0; i--) this.freeSlots.push(i);
          this.clock = 0;
          this.animCursor = 0;
          if (this.available) {
            const gl = this.gl;
            this.vao = gl.createVertexArray();
            this.vs = gl.createShader(gl.VERTEX_SHADER);
            gl.shaderSource(this.vs, THUMB_VS);
            gl.compileShader(this.vs);
            gl.clearColor(0.08, 0.1, 0.14, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);
          }
        }
        invalidateAll() {
          this.revision++;
        }
        _allocSlot() {
          if (this.freeSlots.length) return this.freeSlots.pop();
          let oldestKey = null;
          let oldestTick = Infinity;
          for (const [k, ent] of this.entries.entries()) {
            if (ent.lastUsed < oldestTick) {
              oldestTick = ent.lastUsed;
              oldestKey = k;
            }
          }
          if (oldestKey !== null) {
            const slot = this.entries.get(oldestKey).slot;
            this.entries.delete(oldestKey);
            return slot;
          }
          return 0;
        }
        _getProgram(fsSource) {
          let cached = this.progCache.get(fsSource);
          if (cached) return cached;
          const gl = this.gl;
          if (this.progCache.size > 160) {
            const firstKey = this.progCache.keys().next().value;
            const old = this.progCache.get(firstKey);
            if (old?.program) gl.deleteProgram(old.program);
            this.progCache.delete(firstKey);
          }
          const fs = gl.createShader(gl.FRAGMENT_SHADER);
          gl.shaderSource(fs, fsSource);
          gl.compileShader(fs);
          if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
            gl.deleteShader(fs);
            cached = { program: null, uTimeLoc: null, ok: false };
            this.progCache.set(fsSource, cached);
            return cached;
          }
          const prog = gl.createProgram();
          gl.attachShader(prog, this.vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          gl.deleteShader(fs);
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.deleteProgram(prog);
            cached = { program: null, uTimeLoc: null, ok: false };
            this.progCache.set(fsSource, cached);
            return cached;
          }
          cached = {
            program: prog,
            uTimeLoc: gl.getUniformLocation(prog, "uTime"),
            ok: true
          };
          this.progCache.set(fsSource, cached);
          return cached;
        }
        _renderSlot(slot, progInfo, time) {
          const gl = this.gl;
          const col = slot % GRID_DIM;
          const row = Math.floor(slot / GRID_DIM);
          const x = col * TILE_SIZE;
          const y = (GRID_DIM - 1 - row) * TILE_SIZE;
          gl.viewport(x, y, TILE_SIZE, TILE_SIZE);
          gl.scissor(x, y, TILE_SIZE, TILE_SIZE);
          gl.enable(gl.SCISSOR_TEST);
          gl.useProgram(progInfo.program);
          if (progInfo.uTimeLoc) gl.uniform1f(progInfo.uTimeLoc, time);
          gl.bindVertexArray(this.vao);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.disable(gl.SCISSOR_TEST);
        }
        /**
         * Update thumbnails for currently visible nodes within a strict time budget
         * so rendering 500 nodes never drops below 60fps.
         */
        updateVisible(doc, scopeId, visibleNodeIds, time, budgetMs = 2) {
          if (!this.available || !visibleNodeIds.length) return;
          const start = performance.now();
          this.clock++;
          let compiledThisFrame = 0;
          const animatedList = [];
          const maxCompile = doc.nodes.length > 120 ? 1 : 2;
          for (const nodeId of visibleNodeIds) {
            const key = `${scopeId || "root"}:${nodeId}`;
            let ent = this.entries.get(key);
            if (ent) ent.lastUsed = this.clock;
            const needsRecompile = !ent || ent.renderedRev !== this.revision;
            if (needsRecompile) {
              if (compiledThisFrame >= maxCompile || performance.now() - start > budgetMs) continue;
              const compiled = compileNodePreview(doc, scopeId, nodeId);
              if (!compiled) continue;
              compiledThisFrame++;
              const progInfo = this._getProgram(compiled.fragmentSource);
              if (!ent) {
                ent = {
                  slot: this._allocSlot(),
                  fs: compiled.fragmentSource,
                  isAnimated: compiled.isAnimated,
                  renderedRev: this.revision,
                  error: !progInfo.ok,
                  lastUsed: this.clock
                };
                this.entries.set(key, ent);
              } else {
                ent.fs = compiled.fragmentSource;
                ent.isAnimated = compiled.isAnimated;
                ent.renderedRev = this.revision;
                ent.error = !progInfo.ok;
              }
              if (progInfo.ok) {
                this._renderSlot(ent.slot, progInfo, time);
              }
            } else if (ent.isAnimated && !ent.error) {
              animatedList.push(ent);
            }
          }
          if (animatedList.length) {
            const count = Math.min(animatedList.length, 14);
            for (let i = 0; i < count; i++) {
              if (performance.now() - start > budgetMs) break;
              const ent = animatedList[(this.animCursor + i) % animatedList.length];
              const progInfo = this.progCache.get(ent.fs);
              if (progInfo?.ok) {
                this._renderSlot(ent.slot, progInfo, time);
              }
            }
            this.animCursor = (this.animCursor + count) % Math.max(1, animatedList.length);
          }
        }
        /**
         * Return atlas source rect `{ sx, sy, sw, sh, error }` for a node, or null if not yet rendered.
         */
        getTileRect(scopeId, nodeId) {
          const ent = this.entries.get(`${scopeId || "root"}:${nodeId}`);
          if (!ent) return null;
          const col = ent.slot % GRID_DIM;
          const row = Math.floor(ent.slot / GRID_DIM);
          return {
            sx: col * TILE_SIZE,
            sy: row * TILE_SIZE,
            sw: TILE_SIZE,
            sh: TILE_SIZE,
            error: ent.error
          };
        }
      };
    }
  });

  // out/src/ui/canvasView.js
  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
  function distToCubicBezier(px, py, x0, y0, cx0, cy0, cx1, cy1, x1, y1) {
    let minD2 = Infinity;
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      const bx = mt2 * mt * x0 + 3 * mt2 * t * cx0 + 3 * mt * t2 * cx1 + t2 * t * x1;
      const by = mt2 * mt * y0 + 3 * mt2 * t * cy0 + 3 * mt * t2 * cy1 + t2 * t * y1;
      const dx = px - bx;
      const dy = py - by;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD2) minD2 = d2;
    }
    return Math.sqrt(minD2);
  }
  var NODE_W, HEADER_H, PORT_ROW_H, PREVIEW_H, PREVIEW_PAD, PORT_R, MINIMAP_W, MINIMAP_H, MINIMAP_PAD, GraphCanvasView;
  var init_canvasView = __esm({
    "out/src/ui/canvasView.js"() {
      init_types();
      init_nodes();
      init_graph();
      NODE_W = 192;
      HEADER_H = 26;
      PORT_ROW_H = 21;
      PREVIEW_H = 68;
      PREVIEW_PAD = 8;
      PORT_R = 5.5;
      MINIMAP_W = 180;
      MINIMAP_H = 118;
      MINIMAP_PAD = 14;
      GraphCanvasView = class {
        constructor(canvas, store, thumbAtlas, callbacks = {}) {
          this.canvas = canvas;
          this.ctx = canvas.getContext("2d", { alpha: false });
          this.store = store;
          this.thumbAtlas = thumbAtlas;
          this.cb = callbacks;
          this.panX = 120;
          this.panY = 260;
          this.zoom = 0.88;
          this.showMinimap = true;
          this.showNodePreviews = true;
          this.codeHighlightNodeIds = /* @__PURE__ */ new Set();
          this.codeHighlightPulse = 0;
          this.errorNodeIds = /* @__PURE__ */ new Set();
          this.activeNodeIds = /* @__PURE__ */ new Set();
          this.spaceDown = false;
          this.pointerWorld = { x: 0, y: 0 };
          this.pointerScreen = { x: 0, y: 0 };
          this.hoverPort = null;
          this.hoverNodeId = null;
          this.hoverEdgeId = null;
          this.dragState = null;
          this.wireDrag = null;
          this.spliceTargetEdgeId = null;
          this.marquee = null;
          this.inlineToast = null;
          this.kbConnect = null;
          this.demoOverlay = null;
          this.layoutMap = /* @__PURE__ */ new Map();
          this.visibleNodeIds = [];
          this._minimapBounds = null;
          this._animPan = null;
          this._bindEvents();
        }
        screenToWorld(sx, sy) {
          return {
            x: (sx - this.panX) / this.zoom,
            y: (sy - this.panY) / this.zoom
          };
        }
        worldToScreen(wx, wy) {
          return {
            x: wx * this.zoom + this.panX,
            y: wy * this.zoom + this.panY
          };
        }
        showInlineToast(screenX, screenY, text, kind = "error", durationMs = 2600) {
          this.inlineToast = {
            x: screenX,
            y: screenY,
            text,
            kind,
            until: performance.now() + durationMs
          };
        }
        setCodeHighlights(nodeIds) {
          this.codeHighlightNodeIds = new Set(nodeIds || []);
          this.codeHighlightPulse = 1;
        }
        setErrorNodes(nodeIds) {
          this.errorNodeIds = new Set(nodeIds || []);
        }
        setActiveNodes(nodeIds) {
          this.activeNodeIds = new Set(nodeIds || []);
        }
        computeNodeRect(node) {
          const def = NODE_DEF_MAP[node.type];
          const ports = getNodePorts(node, this.store.doc);
          if (def?.compact) {
            return {
              x: node.x,
              y: node.y,
              w: 36,
              h: 36,
              compact: true,
              ports,
              inPositions: /* @__PURE__ */ new Map([[ports.inputs[0]?.id, { x: node.x, y: node.y + 18, port: ports.inputs[0] }]]),
              outPositions: /* @__PURE__ */ new Map([[ports.outputs[0]?.id, { x: node.x + 36, y: node.y + 18, port: ports.outputs[0] }]])
            };
          }
          const rows = Math.max(ports.inputs.length, ports.outputs.length, 1);
          const hasPreview = this.showNodePreviews && !def?.noPreview && node.type !== "SubgraphInput" && node.type !== "SubgraphOutput";
          const w = node.type === "Output" ? 204 : NODE_W;
          const h = HEADER_H + 8 + rows * PORT_ROW_H + (hasPreview ? PREVIEW_H + PREVIEW_PAD + 6 : 8);
          const inPositions = /* @__PURE__ */ new Map();
          const outPositions = /* @__PURE__ */ new Map();
          ports.inputs.forEach((p, i) => {
            inPositions.set(p.id, { x: node.x, y: node.y + HEADER_H + 14 + i * PORT_ROW_H, port: p });
          });
          ports.outputs.forEach((p, i) => {
            outPositions.set(p.id, { x: node.x + w, y: node.y + HEADER_H + 14 + i * PORT_ROW_H, port: p });
          });
          return {
            x: node.x,
            y: node.y,
            w,
            h,
            compact: false,
            hasPreview,
            previewRect: hasPreview ? { x: node.x + (w - PREVIEW_H) / 2, y: node.y + h - PREVIEW_H - PREVIEW_PAD, w: PREVIEW_H, h: PREVIEW_H } : null,
            ports,
            inPositions,
            outPositions
          };
        }
        rebuildLayouts() {
          this.layoutMap.clear();
          for (const n of this.store.scope.nodes) {
            this.layoutMap.set(n.id, this.computeNodeRect(n));
          }
        }
        fitToView(padding = 72) {
          const scope = this.store.scope;
          const w = this.canvas.clientWidth || 800;
          const h = this.canvas.clientHeight || 600;
          if (!scope.nodes.length) {
            this.panX = w * 0.5;
            this.panY = h * 0.5;
            this.zoom = 0.9;
            return;
          }
          this.rebuildLayouts();
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          for (const n of scope.nodes) {
            const r = this.layoutMap.get(n.id);
            minX = Math.min(minX, r.x);
            minY = Math.min(minY, r.y);
            maxX = Math.max(maxX, r.x + r.w);
            maxY = Math.max(maxY, r.y + r.h);
          }
          const bw = Math.max(200, maxX - minX);
          const bh = Math.max(150, maxY - minY);
          const z = Math.min(1.05, Math.max(0.14, Math.min((w - padding * 2) / bw, (h - padding * 2) / bh)));
          this.zoom = z;
          this.panX = (w - bw * z) / 2 - minX * z;
          this.panY = (h - bh * z) / 2 - minY * z;
        }
        focusNode(nodeId) {
          const node = findNode(this.store.scope, nodeId);
          if (!node) return;
          const r = this.computeNodeRect(node);
          const w = this.canvas.clientWidth || 800;
          const h = this.canvas.clientHeight || 600;
          const targetZoom = Math.max(this.zoom, 0.72);
          const tx = w * 0.5 - (r.x + r.w * 0.5) * targetZoom;
          const ty = h * 0.5 - (r.y + r.h * 0.5) * targetZoom;
          this._animPan = { tx, ty, tz: targetZoom };
        }
        // --- Hit testing ---
        _hitPort(wx, wy, extraRadius = 11) {
          const rLimit = extraRadius / Math.max(this.zoom, 0.35);
          const r2 = rLimit * rLimit;
          const nodes = this.store.scope.nodes;
          for (let i = nodes.length - 1; i >= 0; i--) {
            const n = nodes[i];
            const rect = this.layoutMap.get(n.id);
            if (!rect) continue;
            if (wx < rect.x - rLimit - 6 || wx > rect.x + rect.w + rLimit + 6 || wy < rect.y - rLimit || wy > rect.y + rect.h + rLimit) continue;
            for (const [portId, p] of rect.outPositions.entries()) {
              const dx = wx - p.x, dy = wy - p.y;
              if (dx * dx + dy * dy <= r2) return { nodeId: n.id, side: "out", portId, x: p.x, y: p.y, port: p.port };
            }
            for (const [portId, p] of rect.inPositions.entries()) {
              const dx = wx - p.x, dy = wy - p.y;
              if (dx * dx + dy * dy <= r2) return { nodeId: n.id, side: "in", portId, x: p.x, y: p.y, port: p.port };
            }
          }
          return null;
        }
        _hitNode(wx, wy) {
          const nodes = this.store.scope.nodes;
          for (let i = nodes.length - 1; i >= 0; i--) {
            const n = nodes[i];
            const r = this.layoutMap.get(n.id);
            if (r && wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) {
              return n;
            }
          }
          return null;
        }
        _hitComment(wx, wy) {
          const comments = this.store.scope.comments;
          for (let i = comments.length - 1; i >= 0; i--) {
            const c = comments[i];
            if (wx >= c.x + c.w - 18 && wx <= c.x + c.w + 6 && wy >= c.y + c.h - 18 && wy <= c.y + c.h + 6) {
              return { comment: c, part: "resize" };
            }
            if (wx >= c.x && wx <= c.x + c.w && wy >= c.y && wy <= c.y + 30) {
              return { comment: c, part: "header" };
            }
          }
          return null;
        }
        _edgeControlPoints(edge) {
          const rA = this.layoutMap.get(edge.fromNode);
          const rB = this.layoutMap.get(edge.toNode);
          const pA = rA?.outPositions.get(edge.fromPort);
          const pB = rB?.inPositions.get(edge.toPort);
          if (!pA || !pB) return null;
          const dx = Math.max(44, Math.min(180, Math.abs(pB.x - pA.x) * 0.55));
          return [pA.x, pA.y, pA.x + dx, pA.y, pB.x - dx, pB.y, pB.x, pB.y];
        }
        _hitEdge(wx, wy, threshold = 10) {
          const lim = threshold / Math.max(this.zoom, 0.35);
          let best = null;
          let bestD = lim;
          for (const e of this.store.scope.edges) {
            const pts = this._edgeControlPoints(e);
            if (!pts) continue;
            const minX = Math.min(pts[0], pts[6]) - 60;
            const maxX = Math.max(pts[0], pts[6]) + 60;
            const minY = Math.min(pts[1], pts[7]) - 40;
            const maxY = Math.max(pts[1], pts[7]) + 40;
            if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;
            const d = distToCubicBezier(wx, wy, ...pts);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          return best;
        }
        _findSpliceEdgeForNode(nodeId) {
          const r = this.layoutMap.get(nodeId);
          if (!r) return null;
          const cx = r.x + r.w * 0.5;
          const cy = r.y + r.h * 0.5;
          let bestEdge = null;
          let bestDist = 42;
          for (const e of this.store.scope.edges) {
            if (e.fromNode === nodeId || e.toNode === nodeId) continue;
            const pts = this._edgeControlPoints(e);
            if (!pts) continue;
            const minX = Math.min(pts[0], pts[6]) - r.w;
            const maxX = Math.max(pts[0], pts[6]) + r.w;
            const minY = Math.min(pts[1], pts[7]) - r.h;
            const maxY = Math.max(pts[1], pts[7]) + r.h;
            if (cx < minX || cx > maxX || cy < minY || cy > maxY) continue;
            const d = distToCubicBezier(cx, cy, ...pts);
            if (d < bestDist && findSplicePorts(this.store.doc, this.store.scopeId, nodeId, e)) {
              bestDist = d;
              bestEdge = e;
            }
          }
          return bestEdge;
        }
        _hitMinimap(sx, sy) {
          if (!this.showMinimap) return false;
          const w = this.canvas.clientWidth;
          const h = this.canvas.clientHeight;
          const mx = w - MINIMAP_W - MINIMAP_PAD;
          const my = h - MINIMAP_H - MINIMAP_PAD;
          return sx >= mx && sx <= mx + MINIMAP_W && sy >= my && sy <= my + MINIMAP_H;
        }
        _panFromMinimap(sx, sy) {
          if (!this._minimapBounds) return;
          const w = this.canvas.clientWidth;
          const h = this.canvas.clientHeight;
          const mx = w - MINIMAP_W - MINIMAP_PAD;
          const my = h - MINIMAP_H - MINIMAP_PAD;
          const { minX, minY, scale, offX, offY } = this._minimapBounds;
          const wx = minX + (sx - mx - offX) / scale;
          const wy = minY + (sy - my - offY) / scale;
          this.panX = w * 0.5 - wx * this.zoom;
          this.panY = h * 0.5 - wy * this.zoom;
        }
        // --- Keyboard-only Navigation & Connection Workflow ---
        focusNextPort(side) {
          const scope = this.store.scope;
          let selId = [...this.store.selectedNodeIds][0];
          if (!selId && scope.nodes.length) {
            selId = scope.nodes[0].id;
            this.store.selectedNodeIds = /* @__PURE__ */ new Set([selId]);
            this.cb.onSelectionChange?.();
          }
          const node = findNode(scope, selId);
          if (!node) return null;
          const ports = getNodePorts(node, this.store.doc);
          const list = side === "in" ? ports.inputs : ports.outputs;
          if (!list.length) return null;
          let idx = 0;
          if (this.store.focusedPort && this.store.focusedPort.nodeId === selId && this.store.focusedPort.side === side) {
            const cur = list.findIndex((p) => p.id === this.store.focusedPort.portId);
            idx = (cur + 1) % list.length;
          }
          this.store.focusedPort = { nodeId: selId, side, portId: list[idx].id };
          this.cb.onStatus?.(`\uD3EC\uD2B8 \uD3EC\uCEE4\uC2A4: ${NODE_DEF_MAP[node.type]?.title || node.type}.${list[idx].name} (${side === "out" ? "\uCD9C\uB825" : "\uC785\uB825"}) \u2014 [K] \uB610\uB294 [Enter]\uB85C \uD0A4\uBCF4\uB4DC \uC5F0\uACB0`);
          return this.store.focusedPort;
        }
        navigateSpatial(dx, dy) {
          const scope = this.store.scope;
          if (!scope.nodes.length) return;
          const curId = [...this.store.selectedNodeIds][0];
          if (!curId) {
            this.store.selectedNodeIds = /* @__PURE__ */ new Set([scope.nodes[0].id]);
            this.store.focusedPort = null;
            this.cb.onSelectionChange?.();
            this.focusNode(scope.nodes[0].id);
            return;
          }
          const cur = findNode(scope, curId);
          if (!cur) return;
          let best = null;
          let bestScore = Infinity;
          for (const n of scope.nodes) {
            if (n.id === cur.id) continue;
            const vx = n.x - cur.x;
            const vy = n.y - cur.y;
            const proj = vx * dx + vy * dy;
            if (proj <= 10) continue;
            const perp = Math.abs(vx * dy - vy * dx);
            const score = proj + perp * 2.2;
            if (score < bestScore) {
              bestScore = score;
              best = n;
            }
          }
          if (best) {
            this.store.selectedNodeIds = /* @__PURE__ */ new Set([best.id]);
            this.store.focusedPort = null;
            this.cb.onSelectionChange?.();
            this.focusNode(best.id);
          }
        }
        cycleSelectedNode(dir = 1) {
          const nodes = this.store.scope.nodes;
          if (!nodes.length) return;
          const curId = [...this.store.selectedNodeIds][0];
          const idx = curId ? nodes.findIndex((n) => n.id === curId) : -1;
          const next = nodes[(idx + dir + nodes.length) % nodes.length];
          this.store.selectedNodeIds = /* @__PURE__ */ new Set([next.id]);
          this.store.focusedPort = null;
          this.cb.onSelectionChange?.();
          this.focusNode(next.id);
        }
        startKeyboardConnect() {
          const scope = this.store.scope;
          let fp = this.store.focusedPort;
          if (!fp) {
            const selId = [...this.store.selectedNodeIds][0] || scope.nodes[0]?.id;
            const node = findNode(scope, selId);
            if (!node) return false;
            const ports = getNodePorts(node, this.store.doc);
            if (ports.outputs.length) fp = { nodeId: node.id, side: "out", portId: ports.outputs[0].id };
            else if (ports.inputs.length) fp = { nodeId: node.id, side: "in", portId: ports.inputs[0].id };
            else return false;
            this.store.focusedPort = fp;
          }
          const srcNode = findNode(scope, fp.nodeId);
          if (!srcNode) return false;
          const srcPorts = getNodePorts(srcNode, this.store.doc);
          const portDef = (fp.side === "out" ? srcPorts.outputs : srcPorts.inputs).find((p) => p.id === fp.portId);
          if (!portDef) return false;
          const resolved = this.store.getResolvedTypes();
          const concreteType = fp.side === "out" ? resolved.get(srcNode.id)?.outputs?.[fp.portId] || portDef.type : portDef.type;
          const candidates = [];
          for (const n of scope.nodes) {
            if (n.id === srcNode.id) continue;
            const p = getNodePorts(n, this.store.doc);
            const list = fp.side === "out" ? p.inputs : p.outputs;
            for (const targetPort of list) {
              const chk = fp.side === "out" ? validateConnection(this.store.doc, this.store.scopeId, srcNode.id, fp.portId, n.id, targetPort.id, { resolved }) : validateConnection(this.store.doc, this.store.scopeId, n.id, targetPort.id, srcNode.id, fp.portId, { resolved });
              if (chk.ok) {
                const dist = Math.hypot(n.x - srcNode.x, n.y - srcNode.y);
                candidates.push({
                  nodeId: n.id,
                  side: fp.side === "out" ? "in" : "out",
                  portId: targetPort.id,
                  portName: targetPort.name,
                  nodeTitle: NODE_DEF_MAP[n.type]?.title || n.type,
                  dist
                });
              }
            }
          }
          candidates.sort((a, b) => a.dist - b.dist);
          this.kbConnect = {
            source: { nodeId: srcNode.id, side: fp.side, portId: fp.portId, portType: concreteType, portDef },
            candidates,
            idx: 0
          };
          this.cb.onKbConnectChange?.(this.kbConnect);
          return true;
        }
        stepKeyboardConnect(delta) {
          if (!this.kbConnect || !this.kbConnect.candidates.length) return;
          const len = this.kbConnect.candidates.length;
          this.kbConnect.idx = (this.kbConnect.idx + delta + len) % len;
          const cand = this.kbConnect.candidates[this.kbConnect.idx];
          this.focusNode(cand.nodeId);
          this.cb.onKbConnectChange?.(this.kbConnect);
        }
        commitKeyboardConnect() {
          if (!this.kbConnect) return false;
          const { source, candidates, idx } = this.kbConnect;
          const cand = candidates[idx];
          if (!cand) {
            this.cancelKeyboardConnect();
            return false;
          }
          const res = source.side === "out" ? this.store.connect(source.nodeId, source.portId, cand.nodeId, cand.portId) : this.store.connect(cand.nodeId, cand.portId, source.nodeId, source.portId);
          this.kbConnect = null;
          this.cb.onKbConnectChange?.(null);
          if (res.ok) {
            this.store.selectedNodeIds = /* @__PURE__ */ new Set([cand.nodeId]);
            this.store.focusedPort = null;
            this.cb.onSelectionChange?.();
            this.cb.onStatus?.(`\uD0A4\uBCF4\uB4DC \uC5F0\uACB0 \uC644\uB8CC \u2192 ${cand.nodeTitle}.${cand.portName}`);
            return true;
          }
          return false;
        }
        cancelKeyboardConnect() {
          if (!this.kbConnect) return;
          this.kbConnect = null;
          this.cb.onKbConnectChange?.(null);
        }
        // --- Pointer & Wheel Events ---
        _bindEvents() {
          const canvas = this.canvas;
          const getLocal = (e) => {
            const rect = canvas.getBoundingClientRect();
            return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
          };
          canvas.addEventListener("pointerdown", (e) => {
            const { sx, sy } = getLocal(e);
            const { x: wx, y: wy } = this.screenToWorld(sx, sy);
            this.pointerScreen = { x: sx, y: sy };
            this.pointerWorld = { x: wx, y: wy };
            this._animPan = null;
            this.rebuildLayouts();
            if (this.kbConnect) this.cancelKeyboardConnect();
            if (e.button === 0 && this._hitMinimap(sx, sy)) {
              this.dragState = { type: "minimap" };
              this._panFromMinimap(sx, sy);
              canvas.setPointerCapture(e.pointerId);
              return;
            }
            if (e.button === 1 || e.button === 2 || e.button === 0 && this.spaceDown) {
              this.dragState = { type: "pan", startSX: sx, startSY: sy, origPanX: this.panX, origPanY: this.panY };
              canvas.setPointerCapture(e.pointerId);
              return;
            }
            if (e.button !== 0) return;
            const portHit = this._hitPort(wx, wy, 12);
            if (portHit) {
              if (e.altKey) {
                this.store.disconnectPort(portHit.nodeId, portHit.side, portHit.portId);
                return;
              }
              const resolved = this.store.getResolvedTypes();
              if (portHit.side === "in") {
                const existing = this.store.scope.edges.find((ed) => ed.toNode === portHit.nodeId && ed.toPort === portHit.portId);
                if (existing) {
                  const srcRect = this.layoutMap.get(existing.fromNode);
                  const srcPos = srcRect?.outPositions.get(existing.fromPort);
                  this.store.disconnectEdge(existing.id);
                  const srcType = resolved.get(existing.fromNode)?.outputs?.[existing.fromPort] || srcPos?.port?.type || "float";
                  this.dragState = { type: "wire" };
                  this.wireDrag = {
                    fromSide: "out",
                    nodeId: existing.fromNode,
                    portId: existing.fromPort,
                    portType: srcType,
                    portDef: srcPos?.port,
                    startX: srcPos?.x ?? portHit.x,
                    startY: srcPos?.y ?? portHit.y,
                    curX: wx,
                    curY: wy,
                    hoverCheck: null
                  };
                  canvas.setPointerCapture(e.pointerId);
                  return;
                }
              }
              const pType = portHit.side === "out" ? resolved.get(portHit.nodeId)?.outputs?.[portHit.portId] || portHit.port.type : portHit.port.type;
              this.dragState = { type: "wire" };
              this.wireDrag = {
                fromSide: portHit.side,
                nodeId: portHit.nodeId,
                portId: portHit.portId,
                portType: pType,
                portDef: portHit.port,
                startX: portHit.x,
                startY: portHit.y,
                curX: wx,
                curY: wy,
                hoverCheck: null
              };
              canvas.setPointerCapture(e.pointerId);
              return;
            }
            const hitNode = this._hitNode(wx, wy);
            if (hitNode) {
              this.store.selectedCommentId = null;
              this.store.selectedEdgeId = null;
              this.store.focusedPort = null;
              if (e.shiftKey) {
                if (this.store.selectedNodeIds.has(hitNode.id)) this.store.selectedNodeIds.delete(hitNode.id);
                else this.store.selectedNodeIds.add(hitNode.id);
              } else if (!this.store.selectedNodeIds.has(hitNode.id)) {
                this.store.selectedNodeIds = /* @__PURE__ */ new Set([hitNode.id]);
              }
              this.cb.onSelectionChange?.();
              const snapshot = this.store.snapshot();
              const origPos = /* @__PURE__ */ new Map();
              for (const id of this.store.selectedNodeIds) {
                const n = findNode(this.store.scope, id);
                if (n) origPos.set(id, { x: n.x, y: n.y });
              }
              this.dragState = {
                type: "nodes",
                startWX: wx,
                startWY: wy,
                origPos,
                snapshot,
                moved: false,
                singleId: this.store.selectedNodeIds.size === 1 ? hitNode.id : null
              };
              canvas.setPointerCapture(e.pointerId);
              return;
            }
            const hitCom = this._hitComment(wx, wy);
            if (hitCom) {
              this.store.selectedNodeIds.clear();
              this.store.selectedEdgeId = null;
              this.store.selectedCommentId = hitCom.comment.id;
              this.cb.onSelectionChange?.();
              const c = hitCom.comment;
              const snapshot = this.store.snapshot();
              if (hitCom.part === "resize") {
                this.dragState = { type: "commentResize", id: c.id, startWX: wx, startWY: wy, origW: c.w, origH: c.h, snapshot, moved: false };
              } else {
                const childOrig = /* @__PURE__ */ new Map();
                if (!e.altKey) {
                  for (const n of this.store.scope.nodes) {
                    const r = this.layoutMap.get(n.id);
                    const cx = r.x + r.w * 0.5;
                    const cy = r.y + r.h * 0.5;
                    if (cx >= c.x && cx <= c.x + c.w && cy >= c.y && cy <= c.y + c.h) {
                      childOrig.set(n.id, { x: n.x, y: n.y });
                    }
                  }
                }
                this.dragState = { type: "commentMove", id: c.id, startWX: wx, startWY: wy, origX: c.x, origY: c.y, childOrig, snapshot, moved: false };
              }
              canvas.setPointerCapture(e.pointerId);
              return;
            }
            const hitEdge = this._hitEdge(wx, wy, 10);
            if (hitEdge) {
              this.store.selectedNodeIds.clear();
              this.store.selectedCommentId = null;
              this.store.selectedEdgeId = hitEdge.id;
              this.cb.onSelectionChange?.();
              return;
            }
            if (!e.shiftKey) {
              this.store.selectedNodeIds.clear();
              this.store.selectedCommentId = null;
              this.store.selectedEdgeId = null;
              this.store.focusedPort = null;
              this.cb.onSelectionChange?.();
            }
            this.dragState = {
              type: "marquee",
              startWX: wx,
              startWY: wy,
              additive: e.shiftKey,
              baseSel: new Set(this.store.selectedNodeIds)
            };
            this.marquee = { x0: wx, y0: wy, x1: wx, y1: wy };
            canvas.setPointerCapture(e.pointerId);
          });
          canvas.addEventListener("pointermove", (e) => {
            const { sx, sy } = getLocal(e);
            const { x: wx, y: wy } = this.screenToWorld(sx, sy);
            this.pointerScreen = { x: sx, y: sy };
            this.pointerWorld = { x: wx, y: wy };
            if (!this.dragState) {
              this.hoverPort = this._hitPort(wx, wy, 11);
              this.hoverNodeId = this.hoverPort ? null : this._hitNode(wx, wy)?.id || null;
              this.hoverEdgeId = !this.hoverPort && !this.hoverNodeId ? this._hitEdge(wx, wy, 9)?.id || null : null;
              canvas.style.cursor = this.spaceDown ? "grab" : this.hoverPort ? "crosshair" : this.hoverNodeId ? "move" : "default";
              return;
            }
            const d = this.dragState;
            if (d.type === "minimap") {
              this._panFromMinimap(sx, sy);
            } else if (d.type === "pan") {
              this.panX = d.origPanX + (sx - d.startSX);
              this.panY = d.origPanY + (sy - d.startSY);
            } else if (d.type === "nodes") {
              const dx = wx - d.startWX;
              const dy = wy - d.startWY;
              if (Math.abs(dx) > 1 || Math.abs(dy) > 1) d.moved = true;
              for (const [id, orig] of d.origPos.entries()) {
                const n = findNode(this.store.scope, id);
                if (n) {
                  n.x = Math.round(orig.x + dx);
                  n.y = Math.round(orig.y + dy);
                }
              }
              if (d.singleId && d.moved) {
                this.rebuildLayouts();
                const edge = this._findSpliceEdgeForNode(d.singleId);
                this.spliceTargetEdgeId = edge ? edge.id : null;
              } else {
                this.spliceTargetEdgeId = null;
              }
            } else if (d.type === "commentMove") {
              const dx = wx - d.startWX;
              const dy = wy - d.startWY;
              if (Math.abs(dx) > 1 || Math.abs(dy) > 1) d.moved = true;
              const c = this.store.scope.comments.find((x) => x.id === d.id);
              if (c) {
                c.x = Math.round(d.origX + dx);
                c.y = Math.round(d.origY + dy);
              }
              for (const [nid, orig] of d.childOrig.entries()) {
                const n = findNode(this.store.scope, nid);
                if (n) {
                  n.x = Math.round(orig.x + dx);
                  n.y = Math.round(orig.y + dy);
                }
              }
            } else if (d.type === "commentResize") {
              const dx = wx - d.startWX;
              const dy = wy - d.startWY;
              if (Math.abs(dx) > 1 || Math.abs(dy) > 1) d.moved = true;
              const c = this.store.scope.comments.find((x) => x.id === d.id);
              if (c) {
                c.w = Math.max(160, Math.round(d.origW + dx));
                c.h = Math.max(100, Math.round(d.origH + dy));
              }
            } else if (d.type === "marquee") {
              this.marquee.x1 = wx;
              this.marquee.y1 = wy;
              const minX = Math.min(this.marquee.x0, wx);
              const maxX = Math.max(this.marquee.x0, wx);
              const minY = Math.min(this.marquee.y0, wy);
              const maxY = Math.max(this.marquee.y0, wy);
              const sel = d.additive ? new Set(d.baseSel) : /* @__PURE__ */ new Set();
              for (const n of this.store.scope.nodes) {
                const r = this.layoutMap.get(n.id);
                if (r && r.x + r.w >= minX && r.x <= maxX && r.y + r.h >= minY && r.y <= maxY) {
                  sel.add(n.id);
                }
              }
              this.store.selectedNodeIds = sel;
            } else if (d.type === "wire" && this.wireDrag) {
              this.wireDrag.curX = wx;
              this.wireDrag.curY = wy;
              const target = this._hitPort(wx, wy, 14);
              this.hoverPort = target;
              if (target) {
                if (target.side === this.wireDrag.fromSide) {
                  this.wireDrag.hoverCheck = {
                    ok: false,
                    reason: target.side === "out" ? "\uCD9C\uB825 \uD3EC\uD2B8\uB07C\uB9AC\uB294 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC5B4\uC694." : "\uC785\uB825 \uD3EC\uD2B8\uB07C\uB9AC\uB294 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC5B4\uC694."
                  };
                } else {
                  this.wireDrag.hoverCheck = this.wireDrag.fromSide === "out" ? validateConnection(this.store.doc, this.store.scopeId, this.wireDrag.nodeId, this.wireDrag.portId, target.nodeId, target.portId) : validateConnection(this.store.doc, this.store.scopeId, target.nodeId, target.portId, this.wireDrag.nodeId, this.wireDrag.portId);
                }
              } else {
                this.wireDrag.hoverCheck = null;
              }
            }
          });
          const finishDrag = (e) => {
            if (!this.dragState) return;
            const d = this.dragState;
            const { sx, sy } = getLocal(e);
            const { x: wx, y: wy } = this.screenToWorld(sx, sy);
            if (d.type === "nodes") {
              if (d.moved) {
                this.store.pushHistory(d.snapshot);
                if (this.spliceTargetEdgeId && d.singleId) {
                  this.store.insertNodeOnEdge(d.singleId, this.spliceTargetEdgeId, false);
                  this.cb.onStatus?.("\uB178\uB4DC\uB97C \uC5F0\uACB0\uC120 \uC0AC\uC774\uC5D0 \uB07C\uC6CC \uB123\uC5C8\uC5B4\uC694.");
                } else {
                  this.store.emit({ structural: false, reason: "moveNodes" });
                }
              }
              this.spliceTargetEdgeId = null;
            } else if (d.type === "commentMove" || d.type === "commentResize") {
              if (d.moved) {
                this.store.pushHistory(d.snapshot);
                this.store.emit({ structural: false, reason: d.type });
              }
            } else if (d.type === "marquee") {
              this.marquee = null;
              this.cb.onSelectionChange?.();
            } else if (d.type === "wire" && this.wireDrag) {
              const wd = this.wireDrag;
              const target = this._hitPort(wx, wy, 15);
              if (target) {
                if (target.side === wd.fromSide) {
                  const msg = target.side === "out" ? "\uCD9C\uB825 \uD3EC\uD2B8\uB07C\uB9AC\uB294 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC5B4\uC694." : "\uC785\uB825 \uD3EC\uD2B8\uB07C\uB9AC\uB294 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC5B4\uC694.";
                  this.showInlineToast(sx, sy, msg, "error");
                } else {
                  const res = wd.fromSide === "out" ? this.store.connect(wd.nodeId, wd.portId, target.nodeId, target.portId) : this.store.connect(target.nodeId, target.portId, wd.nodeId, wd.portId);
                  if (!res.ok) {
                    this.showInlineToast(sx, sy, res.reason, "error", 3200);
                  } else if (res.cast && res.cast !== "exact" && res.cast !== "dynamic") {
                    this.showInlineToast(sx, sy, `\uC790\uB3D9 \uBCC0\uD658 \uC801\uC6A9 (${wd.portType} \u2192 ${target.port.type})`, "info", 1400);
                  }
                }
              } else {
                const dist = Math.hypot(wx - wd.startX, wy - wd.startY);
                if (dist > 14) {
                  this.cb.onWireDropEmpty?.({
                    worldX: wx,
                    worldY: wy,
                    clientX: e.clientX,
                    clientY: e.clientY,
                    dragKind: wd.fromSide === "out" ? "output" : "input",
                    nodeId: wd.nodeId,
                    portId: wd.portId,
                    portType: wd.portType,
                    portDef: wd.portDef
                  });
                }
              }
              this.wireDrag = null;
            }
            this.dragState = null;
          };
          canvas.addEventListener("pointerup", finishDrag);
          canvas.addEventListener("pointercancel", finishDrag);
          canvas.addEventListener("contextmenu", (e) => e.preventDefault());
          canvas.addEventListener("dblclick", (e) => {
            const { sx, sy } = getLocal(e);
            const { x: wx, y: wy } = this.screenToWorld(sx, sy);
            this.rebuildLayouts();
            const node = this._hitNode(wx, wy);
            if (node && node.type === "Subgraph") {
              this.store.enterSubgraph(node.params?.subgraphId);
              this.fitToView();
              return;
            }
            if (!node && !this._hitComment(wx, wy)) {
              this.cb.onOpenSearch?.({ worldX: wx, worldY: wy, clientX: e.clientX, clientY: e.clientY });
            }
          });
          canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            this._animPan = null;
            const { sx, sy } = getLocal(e);
            if (e.shiftKey) {
              this.panX -= e.deltaY;
              this.panY -= e.deltaX;
              return;
            }
            const factor = Math.exp(-e.deltaY * 14e-4);
            const nextZoom = Math.max(0.12, Math.min(2.4, this.zoom * factor));
            const wx = (sx - this.panX) / this.zoom;
            const wy = (sy - this.panY) / this.zoom;
            this.zoom = nextZoom;
            this.panX = sx - wx * nextZoom;
            this.panY = sy - wy * nextZoom;
          }, { passive: false });
        }
        // --- Main Render Loop (fast < 2ms even with 500 nodes) ---
        render(time, dt) {
          const canvas = this.canvas;
          const ctx = this.ctx;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const cssW = Math.max(10, canvas.clientWidth);
          const cssH = Math.max(10, canvas.clientHeight);
          const pxW = Math.round(cssW * dpr);
          const pxH = Math.round(cssH * dpr);
          if (canvas.width !== pxW || canvas.height !== pxH) {
            canvas.width = pxW;
            canvas.height = pxH;
          }
          if (this._animPan) {
            const k = Math.min(1, dt * 11);
            this.panX += (this._animPan.tx - this.panX) * k;
            this.panY += (this._animPan.ty - this.panY) * k;
            this.zoom += (this._animPan.tz - this.zoom) * k;
            if (Math.abs(this._animPan.tx - this.panX) < 0.8 && Math.abs(this._animPan.ty - this.panY) < 0.8) {
              this.panX = this._animPan.tx;
              this.panY = this._animPan.ty;
              this.zoom = this._animPan.tz;
              this._animPan = null;
            }
          }
          if (this.codeHighlightPulse > 0) {
            this.codeHighlightPulse = Math.max(0, this.codeHighlightPulse - dt * 0.7);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = "#0d1017";
          ctx.fillRect(0, 0, cssW, cssH);
          this._drawGrid(ctx, cssW, cssH);
          const viewMinX = -this.panX / this.zoom - 60;
          const viewMinY = -this.panY / this.zoom - 60;
          const viewMaxX = (cssW - this.panX) / this.zoom + 60;
          const viewMaxY = (cssH - this.panY) / this.zoom + 60;
          this.rebuildLayouts();
          const scope = this.store.scope;
          const resolved = this.store.getResolvedTypes();
          const isLowLOD = this.zoom < 0.2;
          this.visibleNodeIds.length = 0;
          const visibleNodes = [];
          for (let i = 0; i < scope.nodes.length; i++) {
            const n = scope.nodes[i];
            const r = this.layoutMap.get(n.id);
            if (r.x + r.w < viewMinX || r.x > viewMaxX || r.y + r.h < viewMinY || r.y > viewMaxY) continue;
            visibleNodes.push(n);
            if (!isLowLOD && r.hasPreview) this.visibleNodeIds.push(n.id);
          }
          if (this.thumbAtlas && this.visibleNodeIds.length && this.showNodePreviews && !isLowLOD) {
            this.thumbAtlas.updateVisible(this.store.doc, this.store.scopeId, this.visibleNodeIds, time, 1.8);
          }
          ctx.save();
          ctx.translate(this.panX, this.panY);
          ctx.scale(this.zoom, this.zoom);
          for (const c of scope.comments) {
            if (c.x + c.w < viewMinX || c.x > viewMaxX || c.y + c.h < viewMinY || c.y > viewMaxY) continue;
            this._drawComment(ctx, c, isLowLOD);
          }
          for (const e of scope.edges) {
            const pts = this._edgeControlPoints(e);
            if (!pts) continue;
            const minX = Math.min(pts[0], pts[6]) - 120;
            const maxX = Math.max(pts[0], pts[6]) + 120;
            const minY = Math.min(pts[1], pts[7]) - 50;
            const maxY = Math.max(pts[1], pts[7]) + 50;
            if (maxX < viewMinX || minX > viewMaxX || maxY < viewMinY || minY > viewMaxY) continue;
            const srcT = resolved.get(e.fromNode)?.outputs?.[e.fromPort] || "float";
            const dstT = resolved.get(e.toNode)?.inputs?.[e.toPort] || srcT;
            const isSelected = this.store.selectedEdgeId === e.id;
            const isSplice = this.spliceTargetEdgeId === e.id;
            const isHovered = this.hoverEdgeId === e.id;
            this._drawWire(ctx, pts, TYPE_COLORS[srcT] || "#38bdf8", TYPE_COLORS[dstT] || "#38bdf8", isSelected, isSplice, isHovered, isLowLOD);
          }
          for (let i = 0; i < visibleNodes.length; i++) {
            const n = visibleNodes[i];
            const r = this.layoutMap.get(n.id);
            this._drawNode(ctx, n, r, resolved.get(n.id), isLowLOD, time);
          }
          if (this.wireDrag) {
            const wd = this.wireDrag;
            const x0 = wd.fromSide === "out" ? wd.startX : wd.curX;
            const y0 = wd.fromSide === "out" ? wd.startY : wd.curY;
            const x1 = wd.fromSide === "out" ? wd.curX : wd.startX;
            const y1 = wd.fromSide === "out" ? wd.curY : wd.startY;
            const dx = Math.max(50, Math.min(180, Math.abs(x1 - x0) * 0.55));
            const col = wd.hoverCheck ? wd.hoverCheck.ok ? "#34d399" : "#ef4444" : TYPE_COLORS[wd.portType] || "#38bdf8";
            ctx.save();
            ctx.lineWidth = 3;
            ctx.strokeStyle = col;
            ctx.setLineDash(wd.hoverCheck?.ok === false ? [6, 5] : []);
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.bezierCurveTo(x0 + dx, y0, x1 - dx, y1, x1, y1);
            ctx.stroke();
            ctx.restore();
          }
          if (this.kbConnect) {
            this._drawKeyboardConnectBeam(ctx, time);
          }
          if (this.marquee) {
            const mx = Math.min(this.marquee.x0, this.marquee.x1);
            const my = Math.min(this.marquee.y0, this.marquee.y1);
            const mw = Math.abs(this.marquee.x1 - this.marquee.x0);
            const mh = Math.abs(this.marquee.y1 - this.marquee.y0);
            ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
            ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
            ctx.lineWidth = 1.2 / this.zoom;
            ctx.fillRect(mx, my, mw, mh);
            ctx.strokeRect(mx, my, mw, mh);
          }
          if (this.demoOverlay) {
            this._drawDemoOverlay(ctx, this.demoOverlay, time);
          }
          ctx.restore();
          if (this.showMinimap) {
            this._drawMinimap(ctx, cssW, cssH);
          }
          if (this.wireDrag?.hoverCheck && !this.wireDrag.hoverCheck.ok) {
            this._drawTooltip(ctx, this.pointerScreen.x + 14, this.pointerScreen.y - 12, this.wireDrag.hoverCheck.reason, "error", cssW);
          } else if (this.wireDrag?.hoverCheck?.ok && this.wireDrag.hoverCheck.cast && this.wireDrag.hoverCheck.cast !== "exact" && this.wireDrag.hoverCheck.cast !== "dynamic") {
            this._drawTooltip(ctx, this.pointerScreen.x + 14, this.pointerScreen.y - 12, `\uC790\uC5F0\uC2A4\uB7EC\uC6B4 \uC790\uB3D9 \uBCC0\uD658: ${this.wireDrag.hoverCheck.fromType} \u2192 ${this.wireDrag.hoverCheck.toType}`, "info", cssW);
          } else if (this.inlineToast && performance.now() < this.inlineToast.until) {
            this._drawTooltip(ctx, this.inlineToast.x + 14, this.inlineToast.y - 14, this.inlineToast.text, this.inlineToast.kind, cssW);
          }
        }
        _drawGrid(ctx, w, h) {
          let step = 28 * this.zoom;
          while (step < 18) step *= 4;
          while (step > 96) step /= 2;
          const major = step * 4;
          const ox = (this.panX % step + step) % step;
          const oy = (this.panY % step + step) % step;
          const mox = (this.panX % major + major) % major;
          const moy = (this.panY % major + major) % major;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.025)";
          for (let x = ox; x < w; x += step) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
          }
          for (let y = oy; y < h; y += step) {
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
          }
          ctx.stroke();
          ctx.beginPath();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
          for (let x = mox; x < w; x += major) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
          }
          for (let y = moy; y < h; y += major) {
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
          }
          ctx.stroke();
        }
        _drawComment(ctx, c, isLowLOD) {
          const selected = this.store.selectedCommentId === c.id;
          const col = c.color || "#3b82f6";
          roundRectPath(ctx, c.x, c.y, c.w, c.h, 10);
          ctx.fillStyle = `${col}14`;
          ctx.fill();
          ctx.lineWidth = selected ? 2 : 1.2;
          ctx.strokeStyle = selected ? col : `${col}66`;
          ctx.stroke();
          ctx.save();
          roundRectPath(ctx, c.x, c.y, c.w, 28, 10);
          ctx.fillStyle = `${col}2e`;
          ctx.fill();
          ctx.restore();
          if (!isLowLOD) {
            ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
            ctx.fillStyle = "#e2e8f0";
            ctx.textBaseline = "middle";
            ctx.textAlign = "left";
            ctx.fillText(c.title || "\uCF54\uBA58\uD2B8", c.x + 12, c.y + 14, c.w - 24);
            ctx.strokeStyle = `${col}aa`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(c.x + c.w - 11, c.y + c.h - 4);
            ctx.lineTo(c.x + c.w - 4, c.y + c.h - 11);
            ctx.moveTo(c.x + c.w - 6, c.y + c.h - 4);
            ctx.lineTo(c.x + c.w - 4, c.y + c.h - 6);
            ctx.stroke();
          }
        }
        _drawWire(ctx, pts, colA, colB, isSelected, isSplice, isHovered, isLowLOD) {
          const [x0, y0, cx0, cy0, cx1, cy1, x1, y1] = pts;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.bezierCurveTo(cx0, cy0, cx1, cy1, x1, y1);
          if (isSplice) {
            ctx.strokeStyle = "rgba(52, 211, 153, 0.35)";
            ctx.lineWidth = 10;
            ctx.stroke();
            ctx.strokeStyle = "#34d399";
            ctx.lineWidth = 3.2;
            ctx.stroke();
            const mx = 0.125 * x0 + 0.375 * cx0 + 0.375 * cx1 + 0.125 * x1;
            const my = 0.125 * y0 + 0.375 * cy0 + 0.375 * cy1 + 0.125 * y1;
            roundRectPath(ctx, mx - 46, my - 12, 92, 24, 12);
            ctx.fillStyle = "#065f46";
            ctx.fill();
            ctx.strokeStyle = "#34d399";
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.font = "600 10.5px -apple-system, sans-serif";
            ctx.fillStyle = "#ecfdf5";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("\uC5EC\uAE30\uC5D0 \uB07C\uC6CC\uB123\uAE30", mx, my);
            return;
          }
          if (isLowLOD) {
            ctx.strokeStyle = isSelected ? "#ffffff" : colA;
            ctx.lineWidth = isSelected ? 3 : 2;
            ctx.stroke();
            return;
          }
          ctx.strokeStyle = "rgba(7, 10, 16, 0.72)";
          ctx.lineWidth = isSelected || isHovered ? 6 : 4.4;
          ctx.stroke();
          if (colA === colB) {
            ctx.strokeStyle = isSelected ? "#ffffff" : colA;
          } else {
            const grad = ctx.createLinearGradient(x0, y0, x1, y1);
            grad.addColorStop(0, colA);
            grad.addColorStop(1, colB);
            ctx.strokeStyle = grad;
          }
          ctx.lineWidth = isSelected ? 3.4 : isHovered ? 2.9 : 2.2;
          ctx.stroke();
        }
        _drawNode(ctx, node, rect, resTypes, isLowLOD, time) {
          const def = NODE_DEF_MAP[node.type];
          const cat = CATEGORY_META[def?.category] || CATEGORY_META.special;
          const selected = this.store.selectedNodeIds.has(node.id);
          const isCodeHi = this.codeHighlightNodeIds.has(node.id);
          const isErr = this.errorNodeIds.has(node.id);
          const isUnused = !this.store.scopeId && this.activeNodeIds.size > 0 && !this.activeNodeIds.has(node.id);
          if (rect.compact) {
            const cx = rect.x + rect.w / 2;
            const cy = rect.y + rect.h / 2;
            const t = resTypes?.outputs?.out || "gen";
            ctx.beginPath();
            ctx.arc(cx, cy, 11, 0, Math.PI * 2);
            ctx.fillStyle = "#1a202d";
            ctx.fill();
            ctx.lineWidth = selected ? 2.8 : 2;
            ctx.strokeStyle = selected ? "#38bdf8" : TYPE_COLORS[t] || "#a78bfa";
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx, cy, 4, 0, Math.PI * 2);
            ctx.fillStyle = TYPE_COLORS[t] || "#a78bfa";
            ctx.fill();
            return;
          }
          if (isLowLOD) {
            ctx.fillStyle = isUnused ? "#141923" : "#1b2230";
            ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
            ctx.fillStyle = isErr ? "#ef4444" : cat.color;
            ctx.fillRect(rect.x, rect.y, rect.w, HEADER_H);
            if (selected || isCodeHi || isErr) {
              ctx.strokeStyle = isErr ? "#ef4444" : isCodeHi ? "#fbbf24" : "#38bdf8";
              ctx.lineWidth = 4;
              ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
            }
            return;
          }
          ctx.save();
          if (isUnused && !selected) ctx.globalAlpha = 0.72;
          if (isErr || isCodeHi || selected) {
            roundRectPath(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 11);
            if (isErr) {
              ctx.strokeStyle = "#ef4444";
              ctx.lineWidth = 3;
            } else if (isCodeHi) {
              const pulse = 0.65 + 0.35 * Math.sin(time * 7);
              ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
              ctx.lineWidth = 3.2;
            } else {
              ctx.strokeStyle = "#38bdf8";
              ctx.lineWidth = 2.2;
            }
            ctx.stroke();
          }
          roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 8);
          ctx.fillStyle = node.type === "Output" ? "#1e202c" : "#171c27";
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = node.type === "Subgraph" ? "#8b5cf6" : "rgba(255,255,255,0.10)";
          ctx.stroke();
          ctx.save();
          roundRectPath(ctx, rect.x, rect.y, rect.w, HEADER_H, 8);
          ctx.clip();
          ctx.fillStyle = isErr ? "#991b1b" : node.type === "Subgraph" ? "#5b21b6" : `${cat.color}36`;
          ctx.fillRect(rect.x, rect.y, rect.w, HEADER_H);
          ctx.fillStyle = isErr ? "#ef4444" : node.type === "Subgraph" ? "#a855f7" : cat.color;
          ctx.fillRect(rect.x, rect.y, 4, HEADER_H);
          ctx.restore();
          ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
          ctx.fillStyle = "#f1f5f9";
          ctx.textBaseline = "middle";
          ctx.textAlign = "left";
          const titleText = node.label || (node.type === "Subgraph" ? node.params?.name || "Subgraph" : def?.title || node.type);
          ctx.fillText(titleText, rect.x + 11, rect.y + HEADER_H / 2 + 0.5, rect.w - 36);
          if (isErr) {
            ctx.fillStyle = "#ef4444";
            ctx.beginPath();
            ctx.arc(rect.x + rect.w - 13, rect.y + HEADER_H / 2, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.font = "700 10px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("!", rect.x + rect.w - 13, rect.y + HEADER_H / 2 + 0.5);
          } else if (node.type === "Subgraph") {
            ctx.fillStyle = "#ddd6fe";
            ctx.font = "600 9.5px monospace";
            ctx.textAlign = "right";
            ctx.fillText("SUB \u2197", rect.x + rect.w - 8, rect.y + HEADER_H / 2 + 0.5);
          } else if (isUnused) {
            ctx.fillStyle = "rgba(148, 163, 184, 0.65)";
            ctx.font = "500 9px sans-serif";
            ctx.textAlign = "right";
            ctx.fillText("\uBBF8\uC0AC\uC6A9", rect.x + rect.w - 8, rect.y + HEADER_H / 2 + 0.5);
          }
          const connInSet = /* @__PURE__ */ new Set();
          const connOutSet = /* @__PURE__ */ new Set();
          for (const e of this.store.scope.edges) {
            if (e.toNode === node.id) connInSet.add(e.toPort);
            if (e.fromNode === node.id) connOutSet.add(e.fromPort);
          }
          ctx.font = '500 10.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
          for (const [portId, p] of rect.inPositions.entries()) {
            const t = resTypes?.inputs?.[portId] || p.port.type;
            const col = TYPE_COLORS[t] || "#a78bfa";
            const isHover = this.hoverPort?.nodeId === node.id && this.hoverPort?.side === "in" && this.hoverPort?.portId === portId;
            const isKbFocus = this.store.focusedPort?.nodeId === node.id && this.store.focusedPort?.side === "in" && this.store.focusedPort?.portId === portId;
            this._drawPortDot(ctx, p.x, p.y, col, connInSet.has(portId), isHover, isKbFocus);
            ctx.fillStyle = "#cbd5e1";
            ctx.textAlign = "left";
            ctx.fillText(p.port.name, rect.x + 11, p.y + 0.5, rect.w * 0.52);
          }
          for (const [portId, p] of rect.outPositions.entries()) {
            const t = resTypes?.outputs?.[portId] || p.port.type;
            const col = TYPE_COLORS[t] || "#a78bfa";
            const isHover = this.hoverPort?.nodeId === node.id && this.hoverPort?.side === "out" && this.hoverPort?.portId === portId;
            const isKbFocus = this.store.focusedPort?.nodeId === node.id && this.store.focusedPort?.side === "out" && this.store.focusedPort?.portId === portId;
            this._drawPortDot(ctx, p.x, p.y, col, connOutSet.has(portId), isHover, isKbFocus);
            ctx.fillStyle = "#e2e8f0";
            ctx.textAlign = "right";
            ctx.fillText(p.port.name, rect.x + rect.w - 11, p.y + 0.5, rect.w * 0.52);
          }
          if (rect.previewRect) {
            const pr = rect.previewRect;
            const tile = this.thumbAtlas?.getTileRect(this.store.scopeId, node.id);
            ctx.fillStyle = "#0a0d13";
            ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
            if (tile && !tile.error && this.thumbAtlas?.canvas) {
              ctx.drawImage(this.thumbAtlas.canvas, tile.sx, tile.sy, tile.sw, tile.sh, pr.x, pr.y, pr.w, pr.h);
            } else if (tile?.error || isErr) {
              ctx.fillStyle = "#450a0a";
              ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
              ctx.fillStyle = "#fca5a5";
              ctx.font = "700 10px monospace";
              ctx.textAlign = "center";
              ctx.fillText("ERR", pr.x + pr.w / 2, pr.y + pr.h / 2);
            }
            ctx.strokeStyle = "rgba(255,255,255,0.14)";
            ctx.lineWidth = 1;
            ctx.strokeRect(pr.x, pr.y, pr.w, pr.h);
          }
          ctx.restore();
        }
        _drawPortDot(ctx, x, y, color, connected, hovered, kbFocused) {
          if (kbFocused) {
            ctx.beginPath();
            ctx.arc(x, y, PORT_R + 4.5, 0, Math.PI * 2);
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 2;
            ctx.stroke();
          }
          const r = hovered ? PORT_R + 2 : PORT_R;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = connected ? color : "#0f131c";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = color;
          ctx.stroke();
        }
        _drawKeyboardConnectBeam(ctx, time) {
          const { source, candidates, idx } = this.kbConnect;
          const srcRect = this.layoutMap.get(source.nodeId);
          const srcPos = source.side === "out" ? srcRect?.outPositions.get(source.portId) : srcRect?.inPositions.get(source.portId);
          if (!srcPos) return;
          const cand = candidates[idx];
          if (!cand) return;
          const dstRect = this.layoutMap.get(cand.nodeId);
          const dstPos = cand.side === "in" ? dstRect?.inPositions.get(cand.portId) : dstRect?.outPositions.get(cand.portId);
          if (!dstPos) return;
          const x0 = source.side === "out" ? srcPos.x : dstPos.x;
          const y0 = source.side === "out" ? srcPos.y : dstPos.y;
          const x1 = source.side === "out" ? dstPos.x : srcPos.x;
          const y1 = source.side === "out" ? dstPos.y : srcPos.y;
          const dx = Math.max(50, Math.min(180, Math.abs(x1 - x0) * 0.55));
          ctx.save();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -time * 36;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.bezierCurveTo(x0 + dx, y0, x1 - dx, y1, x1, y1);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(dstPos.x, dstPos.y, 11 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.restore();
        }
        _drawDemoOverlay(ctx, demo, time) {
          if (demo.wire) {
            const { x0, y0, x1, y1, color } = demo.wire;
            const dx = Math.max(40, Math.abs(x1 - x0) * 0.5);
            ctx.save();
            ctx.strokeStyle = color || "#38bdf8";
            ctx.lineWidth = 3;
            ctx.setLineDash([7, 5]);
            ctx.lineDashOffset = -time * 40;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.bezierCurveTo(x0 + dx, y0, x1 - dx, y1, x1, y1);
            ctx.stroke();
            ctx.restore();
          }
          if (demo.cursor) {
            const { x, y, label } = demo.cursor;
            ctx.save();
            ctx.beginPath();
            ctx.arc(x, y, 12 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
            ctx.fill();
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 2;
            ctx.stroke();
            if (label) {
              ctx.font = "600 12px -apple-system, sans-serif";
              const tw = ctx.measureText(label).width + 18;
              roundRectPath(ctx, x + 16, y - 14, tw, 26, 6);
              ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
              ctx.fill();
              ctx.strokeStyle = "#38bdf8";
              ctx.lineWidth = 1.2;
              ctx.stroke();
              ctx.fillStyle = "#e0f2fe";
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.fillText(label, x + 25, y - 1);
            }
            ctx.restore();
          }
        }
        _drawMinimap(ctx, cssW, cssH) {
          const scope = this.store.scope;
          const mx = cssW - MINIMAP_W - MINIMAP_PAD;
          const my = cssH - MINIMAP_H - MINIMAP_PAD;
          ctx.save();
          roundRectPath(ctx, mx, my, MINIMAP_W, MINIMAP_H, 8);
          ctx.fillStyle = "rgba(13, 17, 25, 0.88)";
          ctx.fill();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.clip();
          if (scope.nodes.length) {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const n of scope.nodes) {
              const r = this.layoutMap.get(n.id);
              minX = Math.min(minX, r.x);
              minY = Math.min(minY, r.y);
              maxX = Math.max(maxX, r.x + r.w);
              maxY = Math.max(maxY, r.y + r.h);
            }
            const pad = 120;
            minX -= pad;
            minY -= pad;
            maxX += pad;
            maxY += pad;
            const bw = Math.max(400, maxX - minX);
            const bh = Math.max(300, maxY - minY);
            const scale = Math.min((MINIMAP_W - 12) / bw, (MINIMAP_H - 12) / bh);
            const offX = (MINIMAP_W - bw * scale) / 2;
            const offY = (MINIMAP_H - bh * scale) / 2;
            this._minimapBounds = { minX, minY, scale, offX, offY };
            for (const c of scope.comments) {
              ctx.fillStyle = `${c.color || "#3b82f6"}26`;
              ctx.fillRect(mx + offX + (c.x - minX) * scale, my + offY + (c.y - minY) * scale, c.w * scale, c.h * scale);
            }
            if (scope.edges.length <= 160) {
              ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              for (const e of scope.edges) {
                const rA = this.layoutMap.get(e.fromNode);
                const rB = this.layoutMap.get(e.toNode);
                if (!rA || !rB) continue;
                ctx.moveTo(mx + offX + (rA.x + rA.w - minX) * scale, my + offY + (rA.y + rA.h * 0.5 - minY) * scale);
                ctx.lineTo(mx + offX + (rB.x - minX) * scale, my + offY + (rB.y + rB.h * 0.5 - minY) * scale);
              }
              ctx.stroke();
            }
            for (const n of scope.nodes) {
              const r = this.layoutMap.get(n.id);
              const def = NODE_DEF_MAP[n.type];
              const cat = CATEGORY_META[def?.category] || CATEGORY_META.special;
              ctx.fillStyle = this.errorNodeIds.has(n.id) ? "#ef4444" : this.store.selectedNodeIds.has(n.id) ? "#ffffff" : cat.color;
              ctx.fillRect(
                mx + offX + (r.x - minX) * scale,
                my + offY + (r.y - minY) * scale,
                Math.max(2.5, r.w * scale),
                Math.max(2.2, r.h * scale)
              );
            }
            const vx = (-this.panX / this.zoom - minX) * scale + mx + offX;
            const vy = (-this.panY / this.zoom - minY) * scale + my + offY;
            const vw = cssW / this.zoom * scale;
            const vh = cssH / this.zoom * scale;
            ctx.strokeStyle = "rgba(248, 250, 252, 0.78)";
            ctx.fillStyle = "rgba(56, 189, 248, 0.10)";
            ctx.lineWidth = 1.2;
            ctx.fillRect(vx, vy, vw, vh);
            ctx.strokeRect(vx, vy, vw, vh);
          }
          ctx.restore();
        }
        _drawTooltip(ctx, sx, sy, text, kind, cssW) {
          ctx.save();
          ctx.font = '500 11.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
          const padX = 10;
          const tw = ctx.measureText(text).width + padX * 2;
          const th = 26;
          const x = Math.min(Math.max(8, sx), cssW - tw - 8);
          const y = Math.max(8, sy - th);
          roundRectPath(ctx, x, y, tw, th, 6);
          ctx.fillStyle = kind === "error" ? "rgba(127, 29, 29, 0.96)" : "rgba(15, 23, 42, 0.95)";
          ctx.fill();
          ctx.strokeStyle = kind === "error" ? "#f87171" : "#38bdf8";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = kind === "error" ? "#fee2e2" : "#e0f2fe";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(text, x + padX, y + th / 2 + 0.5);
          ctx.restore();
        }
      };
    }
  });

  // out/src/ui/searchPopup.js
  var SearchPopup;
  var init_searchPopup = __esm({
    "out/src/ui/searchPopup.js"() {
      init_types();
      init_nodes();
      init_graph();
      SearchPopup = class {
        constructor(rootEl, onSelect) {
          this.rootEl = rootEl;
          this.onSelect = onSelect;
          this.isOpen = false;
          this.items = [];
          this.filtered = [];
          this.activeIdx = 0;
          this.context = null;
          this.el = document.createElement("div");
          this.el.className = "search-popup hidden";
          this.el.innerHTML = `
      <div class="search-popup-header">
        <span class="search-badge">\uB178\uB4DC \uCD94\uAC00</span>
        <input type="text" class="search-input" placeholder="\uB178\uB4DC \uC774\uB984 \uAC80\uC0C9 (\uC608: noise, \uB178\uC774\uC988, fresnel, lerp)..." autocomplete="off" />
      </div>
      <div class="search-list"></div>
      <div class="search-footer">\u2191\u2193 \uC120\uD0DD \xB7 Enter \uCD94\uAC00 \xB7 Esc \uB2EB\uAE30</div>
    `;
          this.rootEl.appendChild(this.el);
          this.badgeEl = this.el.querySelector(".search-badge");
          this.inputEl = this.el.querySelector(".search-input");
          this.listEl = this.el.querySelector(".search-list");
          this.inputEl.addEventListener("input", () => this._filter());
          this.inputEl.addEventListener("keydown", (e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              this.activeIdx = Math.min(this.filtered.length - 1, this.activeIdx + 1);
              this._renderList();
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              this.activeIdx = Math.max(0, this.activeIdx - 1);
              this._renderList();
            } else if (e.key === "Enter") {
              e.preventDefault();
              this._commit(this.filtered[this.activeIdx]);
            } else if (e.key === "Escape") {
              e.preventDefault();
              this.close();
            }
          });
          document.addEventListener("pointerdown", (e) => {
            if (this.isOpen && !this.el.contains(e.target)) this.close();
          });
        }
        open(ctx) {
          this.context = ctx || {};
          this.isOpen = true;
          if (ctx.wireFilter) {
            const { dragKind, portType, portDef } = ctx.wireFilter;
            const matches = filterNodesForWire(CREATABLE_NODE_DEFS, dragKind, portType, portDef);
            this.items = matches.map((m) => ({ def: m.def, targetPortId: m.targetPortId }));
            const dirLabel = dragKind === "output" ? `${portType} \u2192 \uD638\uD658 \uC785\uB825` : `\uD638\uD658 \uCD9C\uB825 \u2192 ${portType}`;
            this.badgeEl.textContent = `\uD0C0\uC785 \uD544\uD130 (${dirLabel} \xB7 ${this.items.length}\uC885)`;
            this.badgeEl.style.borderColor = TYPE_COLORS[portType] || "#38bdf8";
            this.badgeEl.style.color = TYPE_COLORS[portType] || "#38bdf8";
          } else {
            this.items = CREATABLE_NODE_DEFS.map((def) => ({ def, targetPortId: null }));
            this.badgeEl.textContent = `\uC804\uCCB4 \uB178\uB4DC (${this.items.length}\uC885)`;
            this.badgeEl.style.borderColor = "rgba(148,163,184,0.35)";
            this.badgeEl.style.color = "#cbd5e1";
          }
          this.inputEl.value = "";
          this.activeIdx = 0;
          this._filter();
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const popW = 320;
          const popH = 340;
          const x = Math.min(Math.max(12, ctx.clientX ?? vw * 0.4), vw - popW - 12);
          const y = Math.min(Math.max(52, ctx.clientY ?? vh * 0.3), vh - popH - 12);
          this.el.style.left = `${x}px`;
          this.el.style.top = `${y}px`;
          this.el.classList.remove("hidden");
          requestAnimationFrame(() => this.inputEl.focus());
        }
        close() {
          if (!this.isOpen) return;
          this.isOpen = false;
          this.el.classList.add("hidden");
        }
        _filter() {
          const q = this.inputEl.value.trim().toLowerCase();
          if (!q) {
            this.filtered = this.items;
          } else {
            const scored = [];
            for (const item of this.items) {
              const d = item.def;
              const tEn = d.title.toLowerCase();
              const tKo = (d.titleKo || "").toLowerCase();
              const cat = (CATEGORY_META[d.category]?.label || "") + " " + d.category;
              const kws = (d.keywords || []).join(" ").toLowerCase();
              let score = 0;
              if (tEn.startsWith(q) || d.type.toLowerCase().startsWith(q)) score = 100;
              else if (tEn.includes(q) || tKo.includes(q)) score = 70;
              else if (kws.includes(q) || cat.toLowerCase().includes(q)) score = 40;
              if (score > 0) scored.push({ item, score });
            }
            scored.sort((a, b) => b.score - a.score || a.item.def.title.localeCompare(b.item.def.title));
            this.filtered = scored.map((s) => s.item);
          }
          this.activeIdx = 0;
          this._renderList();
        }
        _renderList() {
          this.listEl.innerHTML = "";
          if (!this.filtered.length) {
            const empty = document.createElement("div");
            empty.className = "search-empty";
            empty.textContent = "\uC870\uAC74\uC5D0 \uB9DE\uB294 \uB178\uB4DC\uAC00 \uC5C6\uC5B4\uC694.";
            this.listEl.appendChild(empty);
            return;
          }
          const maxRender = Math.min(this.filtered.length, 48);
          for (let i = 0; i < maxRender; i++) {
            const item = this.filtered[i];
            const d = item.def;
            const cat = CATEGORY_META[d.category] || CATEGORY_META.special;
            const row = document.createElement("button");
            row.type = "button";
            row.className = `search-item${i === this.activeIdx ? " active" : ""}`;
            const portHint = item.targetPortId ? `<span class="search-port-hint">\u2192 ${item.targetPortId}</span>` : "";
            row.innerHTML = `
        <span class="cat-dot" style="background:${cat.color}"></span>
        <span class="search-item-main">
          <span class="search-item-title">${d.title}</span>
          <span class="search-item-sub">${d.titleKo || cat.label}</span>
        </span>
        ${portHint}
        <span class="search-item-cat">${cat.label}</span>
      `;
            row.addEventListener("mouseenter", () => {
              this.activeIdx = i;
              this.listEl.querySelectorAll(".search-item").forEach((el, idx) => el.classList.toggle("active", idx === i));
            });
            row.addEventListener("click", () => this._commit(item));
            this.listEl.appendChild(row);
          }
          const activeEl = this.listEl.children[this.activeIdx];
          activeEl?.scrollIntoView({ block: "nearest" });
        }
        _commit(item) {
          if (!item) return;
          const ctx = this.context;
          this.close();
          this.onSelect?.(item, ctx);
        }
      };
    }
  });

  // out/src/ui/inspector.js
  var COMMENT_SWATCHES, InspectorPanel;
  var init_inspector = __esm({
    "out/src/ui/inspector.js"() {
      init_types();
      init_nodes();
      init_graph();
      COMMENT_SWATCHES = ["#3b82f6", "#06b6d4", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#64748b"];
      InspectorPanel = class {
        constructor(container, store, callbacks = {}) {
          this.container = container;
          this.store = store;
          this.cb = callbacks;
          this.mode = "library";
          this.libQuery = "";
          this.errorMap = /* @__PURE__ */ new Map();
          this.container.innerHTML = `
      <div class="dock-tabs">
        <button type="button" class="dock-tab active" data-mode="library">\uB178\uB4DC \uD314\uB808\uD2B8</button>
        <button type="button" class="dock-tab" data-mode="inspector">\uC778\uC2A4\uD399\uD130</button>
      </div>
      <div class="dock-body"></div>
    `;
          this.bodyEl = this.container.querySelector(".dock-body");
          this.tabEls = [...this.container.querySelectorAll(".dock-tab")];
          for (const btn of this.tabEls) {
            btn.addEventListener("click", () => this.setMode(btn.dataset.mode));
          }
          this.render();
        }
        setMode(mode) {
          this.mode = mode;
          for (const btn of this.tabEls) btn.classList.toggle("active", btn.dataset.mode === mode);
          this.render();
        }
        setErrors(errors) {
          this.errorMap.clear();
          for (const err of errors || []) {
            if (err.nodeId) {
              if (!this.errorMap.has(err.nodeId)) this.errorMap.set(err.nodeId, []);
              this.errorMap.get(err.nodeId).push(err.message);
            }
          }
          if (this.mode === "inspector") this.render();
        }
        onSelectionChanged() {
          const hasSelection = this.store.selectedNodeIds.size > 0 || !!this.store.selectedCommentId;
          if (hasSelection) {
            this.setMode("inspector");
          } else if (this.mode === "inspector") {
            this.render();
          }
        }
        render() {
          if (this.mode === "library") {
            this._renderLibrary();
          } else {
            this._renderInspector();
          }
        }
        _renderLibrary() {
          this.bodyEl.innerHTML = "";
          const searchWrap = document.createElement("div");
          searchWrap.className = "lib-search-wrap";
          const inp = document.createElement("input");
          inp.type = "text";
          inp.className = "lib-search";
          inp.placeholder = `\uB178\uB4DC ${CREATABLE_NODE_DEFS.length}\uC885 \uAC80\uC0C9...`;
          inp.value = this.libQuery;
          inp.addEventListener("input", () => {
            this.libQuery = inp.value;
            renderGroups();
          });
          searchWrap.appendChild(inp);
          this.bodyEl.appendChild(searchWrap);
          const listEl = document.createElement("div");
          listEl.className = "lib-groups";
          this.bodyEl.appendChild(listEl);
          const renderGroups = () => {
            listEl.innerHTML = "";
            const q = this.libQuery.trim().toLowerCase();
            const catOrder = ["math", "vector", "noise", "uv", "time", "color", "lighting", "special"];
            for (const catKey of catOrder) {
              const meta = CATEGORY_META[catKey];
              const nodes = CREATABLE_NODE_DEFS.filter((d) => {
                if (d.category !== catKey) return false;
                if (!q) return true;
                return d.title.toLowerCase().includes(q) || (d.titleKo || "").toLowerCase().includes(q) || (d.keywords || []).some((k) => k.toLowerCase().includes(q));
              });
              if (!nodes.length) continue;
              const details = document.createElement("details");
              details.className = "lib-cat";
              details.open = !!q || catKey === "noise" || catKey === "color" || catKey === "lighting" || catKey === "uv";
              const summary = document.createElement("summary");
              summary.innerHTML = `<span class="cat-dot" style="background:${meta.color}"></span><span>${meta.label}</span><span class="lib-count">${nodes.length}</span>`;
              details.appendChild(summary);
              const grid = document.createElement("div");
              grid.className = "lib-grid";
              for (const d of nodes) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "lib-node-btn";
                btn.title = `${d.titleKo || d.title} \u2014 \uD074\uB9AD\uD558\uC5EC \uCE94\uBC84\uC2A4\uC5D0 \uCD94\uAC00`;
                btn.innerHTML = `<span class="lib-node-name">${d.title}</span><span class="lib-node-ko">${(d.titleKo || "").replace(/\s*\(.*?\)/, "")}</span>`;
                btn.addEventListener("click", () => this.cb.onAddNodeFromLibrary?.(d.type));
                grid.appendChild(btn);
              }
              details.appendChild(grid);
              listEl.appendChild(details);
            }
          };
          renderGroups();
        }
        _renderInspector() {
          this.bodyEl.innerHTML = "";
          const scope = this.store.scope;
          if (this.store.selectedCommentId) {
            const com = scope.comments.find((c) => c.id === this.store.selectedCommentId);
            if (com) {
              this._renderCommentInspector(com);
              return;
            }
          }
          const selIds = [...this.store.selectedNodeIds];
          if (!selIds.length) {
            this.bodyEl.innerHTML = `
        <div class="insp-empty">
          <div class="insp-empty-title">\uC120\uD0DD\uB41C \uB178\uB4DC\uAC00 \uC5C6\uC5B4\uC694</div>
          <p>\uCE94\uBC84\uC2A4\uC5D0\uC11C \uB178\uB4DC\uB97C \uD074\uB9AD\uD558\uBA74 \uD30C\uB77C\uBBF8\uD130, \uC0C9\uC0C1 \uADF8\uB77C\uB370\uC774\uC158, \uC11C\uBE0C\uADF8\uB798\uD504 \uC18D\uC131\uC744 \uD3B8\uC9D1\uD560 \uC218 \uC788\uC5B4\uC694.</p>
          <p class="insp-hint">Space: \uBE60\uB978 \uAC80\uC0C9 \xB7 C: \uCF54\uBA58\uD2B8 \xB7 \u2318G: \uC11C\uBE0C\uADF8\uB798\uD504</p>
        </div>`;
            return;
          }
          if (selIds.length > 1) {
            const wrap2 = document.createElement("div");
            wrap2.className = "insp-multi";
            wrap2.innerHTML = `
        <div class="insp-header-card">
          <div class="insp-title">${selIds.length}\uAC1C \uB178\uB4DC \uC120\uD0DD\uB428</div>
          <div class="insp-sub">\uC77C\uAD04 \uC791\uC5C5\uC744 \uC2E4\uD589\uD560 \uC218 \uC788\uC5B4\uC694</div>
        </div>
        <div class="insp-actions-col">
          <button type="button" class="btn primary" id="insp-group-sg">\uC11C\uBE0C\uADF8\uB798\uD504\uB85C \uBB36\uAE30 (\u2318G)</button>
          <button type="button" class="btn" id="insp-wrap-comment">\uCF54\uBA58\uD2B8 \uC0C1\uC790\uB85C \uAC10\uC2F8\uAE30 (C)</button>
          <button type="button" class="btn" id="insp-dup-sel">\uC120\uD0DD \uBCF5\uC81C (\u2318D)</button>
          <button type="button" class="btn danger" id="insp-del-sel">\uC120\uD0DD \uC0AD\uC81C (Del)</button>
        </div>`;
            this.bodyEl.appendChild(wrap2);
            wrap2.querySelector("#insp-group-sg").onclick = () => this.cb.onGroupSubgraph?.();
            wrap2.querySelector("#insp-wrap-comment").onclick = () => this.cb.onWrapComment?.();
            wrap2.querySelector("#insp-dup-sel").onclick = () => this.cb.onDuplicate?.();
            wrap2.querySelector("#insp-del-sel").onclick = () => this.cb.onDeleteSelection?.();
            return;
          }
          const node = findNode(scope, selIds[0]);
          if (!node) return;
          const def = NODE_DEF_MAP[node.type];
          const cat = CATEGORY_META[def?.category] || CATEGORY_META.special;
          const ports = getNodePorts(node, this.store.doc);
          const wrap = document.createElement("div");
          wrap.className = "insp-content";
          const header = document.createElement("div");
          header.className = "insp-header-card";
          header.style.borderLeftColor = cat.color;
          header.innerHTML = `
      <div class="insp-title-row">
        <span class="insp-title">${def?.title || node.type}</span>
        <span class="insp-id-pill">${node.id}</span>
      </div>
      <div class="insp-sub">${def?.titleKo || cat.label}</div>
    `;
          wrap.appendChild(header);
          const errs = this.errorMap.get(node.id);
          if (errs?.length) {
            const alert = document.createElement("div");
            alert.className = "insp-error-box";
            alert.innerHTML = `<strong>\uCEF4\uD30C\uC77C \uC624\uB958</strong><div>${errs.map((e) => this._esc(e)).join("<br>")}</div>`;
            wrap.appendChild(alert);
          }
          const labelGroup = document.createElement("div");
          labelGroup.className = "insp-field";
          labelGroup.innerHTML = `<label>\uD45C\uC2DC \uC774\uB984</label>`;
          const labelInp = document.createElement("input");
          labelInp.type = "text";
          labelInp.className = "insp-input";
          labelInp.placeholder = def?.title || node.type;
          labelInp.value = node.label || "";
          labelInp.addEventListener("change", () => this.store.setNodeLabel(node.id, labelInp.value.trim()));
          labelGroup.appendChild(labelInp);
          wrap.appendChild(labelGroup);
          if (node.type === "Subgraph") {
            this._appendSubgraphControls(wrap, node);
          }
          if (def?.params?.length) {
            const sec = document.createElement("div");
            sec.className = "insp-section";
            sec.innerHTML = `<div class="insp-sec-title">\uD30C\uB77C\uBBF8\uD130</div>`;
            for (const p of def.params) {
              sec.appendChild(this._buildParamControl(node, p));
            }
            wrap.appendChild(sec);
          }
          const connectedInputs = new Set(scope.edges.filter((e) => e.toNode === node.id).map((e) => e.toPort));
          const editableInputs = ports.inputs.filter((inp) => !connectedInputs.has(inp.id) && inp.default !== null && inp.default !== void 0);
          if (editableInputs.length) {
            const sec = document.createElement("div");
            sec.className = "insp-section";
            sec.innerHTML = `<div class="insp-sec-title">\uBBF8\uC5F0\uACB0 \uC785\uB825 \uAE30\uBCF8\uAC12</div>`;
            for (const inp of editableInputs) {
              sec.appendChild(this._buildInputDefaultControl(node, inp));
            }
            wrap.appendChild(sec);
          }
          if (!def?.singleton) {
            const act = document.createElement("div");
            act.className = "insp-footer-actions";
            act.innerHTML = `<button type="button" class="btn small" id="insp-dup-one">\uBCF5\uC81C</button><button type="button" class="btn small danger" id="insp-del-one">\uC0AD\uC81C</button>`;
            act.querySelector("#insp-dup-one").onclick = () => this.cb.onDuplicate?.();
            act.querySelector("#insp-del-one").onclick = () => this.cb.onDeleteSelection?.();
            wrap.appendChild(act);
          }
          this.bodyEl.appendChild(wrap);
        }
        _appendSubgraphControls(wrap, node) {
          const sg = this.store.doc.subgraphs?.[node.params?.subgraphId];
          if (!sg) return;
          const sec = document.createElement("div");
          sec.className = "insp-section";
          sec.innerHTML = `<div class="insp-sec-title">\uC11C\uBE0C\uADF8\uB798\uD504 (${sg.nodes.length - 2}\uAC1C \uB0B4\uBD80 \uB178\uB4DC)</div>`;
          const row = document.createElement("div");
          row.className = "insp-btn-row";
          const editBtn = document.createElement("button");
          editBtn.type = "button";
          editBtn.className = "btn primary small";
          editBtn.textContent = "\uC548\uC73C\uB85C \uB4E4\uC5B4\uAC00\uAE30 \u2197";
          editBtn.onclick = () => this.cb.onEnterSubgraph?.(sg.id);
          const ungroupBtn = document.createElement("button");
          ungroupBtn.type = "button";
          ungroupBtn.className = "btn small";
          ungroupBtn.textContent = "\uADF8\uB8F9 \uD480\uAE30";
          ungroupBtn.onclick = () => this.store.ungroupSubgraph(node.id);
          row.append(editBtn, ungroupBtn);
          sec.appendChild(row);
          const portRow = document.createElement("div");
          portRow.className = "insp-btn-row";
          portRow.style.marginTop = "8px";
          const typeSel = document.createElement("select");
          typeSel.className = "insp-select";
          for (const t of PORT_TYPES) {
            const o = document.createElement("option");
            o.value = t;
            o.textContent = t;
            typeSel.appendChild(o);
          }
          const addIn = document.createElement("button");
          addIn.type = "button";
          addIn.className = "btn small";
          addIn.textContent = "+ \uC785\uB825";
          addIn.onclick = () => {
            this.store.addSubgraphPort(sg.id, "in", null, typeSel.value);
            this.render();
          };
          const addOut = document.createElement("button");
          addOut.type = "button";
          addOut.className = "btn small";
          addOut.textContent = "+ \uCD9C\uB825";
          addOut.onclick = () => {
            this.store.addSubgraphPort(sg.id, "out", null, typeSel.value);
            this.render();
          };
          portRow.append(typeSel, addIn, addOut);
          sec.appendChild(portRow);
          wrap.appendChild(sec);
        }
        _buildParamControl(node, p) {
          const field = document.createElement("div");
          field.className = "insp-field";
          const val = node.params?.[p.id] !== void 0 ? node.params[p.id] : p.default;
          if (p.kind === "float" || p.kind === "int") {
            const head = document.createElement("div");
            head.className = "insp-field-head";
            head.innerHTML = `<label>${p.label}</label><span class="insp-val">${Number(val).toFixed(p.kind === "int" ? 0 : 2)}</span>`;
            const valSpan = head.querySelector(".insp-val");
            const row = document.createElement("div");
            row.className = "insp-slider-row";
            const range = document.createElement("input");
            range.type = "range";
            range.min = p.min ?? 0;
            range.max = p.max ?? 1;
            range.step = p.step ?? (p.kind === "int" ? 1 : 0.01);
            range.value = val;
            const num = document.createElement("input");
            num.type = "number";
            num.className = "insp-num";
            num.step = range.step;
            num.value = val;
            let dragSnap = null;
            range.addEventListener("pointerdown", () => {
              dragSnap = this.store.snapshot();
            });
            range.addEventListener("input", () => {
              const v = p.kind === "int" ? parseInt(range.value, 10) : parseFloat(range.value);
              num.value = v;
              valSpan.textContent = Number(v).toFixed(p.kind === "int" ? 0 : 2);
              this.store.setParam(node.id, p.id, v, false);
            });
            range.addEventListener("change", () => {
              if (dragSnap) {
                this.store.pushHistory(dragSnap);
                dragSnap = null;
              }
            });
            num.addEventListener("change", () => {
              const v = p.kind === "int" ? parseInt(num.value, 10) : parseFloat(num.value);
              if (Number.isFinite(v)) {
                range.value = v;
                valSpan.textContent = Number(v).toFixed(p.kind === "int" ? 0 : 2);
                this.store.setParam(node.id, p.id, v, true);
              }
            });
            row.append(range, num);
            field.append(head, row);
          } else if (p.kind === "bool") {
            const lbl = document.createElement("label");
            lbl.className = "insp-checkbox";
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.checked = !!val;
            cb.addEventListener("change", () => this.store.setParam(node.id, p.id, cb.checked, true));
            lbl.append(cb, document.createTextNode(` ${p.label}`));
            field.appendChild(lbl);
          } else if (p.kind === "select") {
            field.innerHTML = `<label>${p.label}</label>`;
            const sel = document.createElement("select");
            sel.className = "insp-select";
            for (const opt of p.options || []) {
              const o = document.createElement("option");
              o.value = opt.value;
              o.textContent = opt.label;
              if (opt.value === val) o.selected = true;
              sel.appendChild(o);
            }
            sel.addEventListener("change", () => {
              this.store.setParam(node.id, p.id, sel.value, true);
              this.render();
            });
            field.appendChild(sel);
          } else if (p.kind === "color") {
            field.innerHTML = `<label>${p.label}</label>`;
            const row = document.createElement("div");
            row.className = "insp-color-row";
            const pick = document.createElement("input");
            pick.type = "color";
            pick.className = "insp-color-pick";
            pick.value = typeof val === "string" ? val : rgbToHex(val);
            const txt = document.createElement("input");
            txt.type = "text";
            txt.className = "insp-input mono";
            txt.value = pick.value;
            let snap = null;
            pick.addEventListener("pointerdown", () => {
              snap = this.store.snapshot();
            });
            pick.addEventListener("input", () => {
              txt.value = pick.value;
              this.store.setParam(node.id, p.id, pick.value, false);
            });
            pick.addEventListener("change", () => {
              if (snap) {
                this.store.pushHistory(snap);
                snap = null;
              }
            });
            txt.addEventListener("change", () => {
              if (/^#[0-9a-fA-F]{6}$/.test(txt.value.trim())) {
                pick.value = txt.value.trim();
                this.store.setParam(node.id, p.id, pick.value, true);
              }
            });
            row.append(pick, txt);
            field.appendChild(row);
          } else if (p.kind === "gradient") {
            field.appendChild(this._buildGradientEditor(node, p.id, val));
          } else if (p.kind === "code") {
            field.innerHTML = `<label>${p.label}</label>`;
            const ta = document.createElement("textarea");
            ta.className = "insp-code";
            ta.rows = 3;
            ta.spellcheck = false;
            ta.value = String(val ?? "");
            ta.addEventListener("change", () => this.store.setParam(node.id, p.id, ta.value, true));
            const applyBtn = document.createElement("button");
            applyBtn.type = "button";
            applyBtn.className = "btn small";
            applyBtn.style.marginTop = "5px";
            applyBtn.textContent = "GLSL \uC2DD \uC801\uC6A9";
            applyBtn.onclick = () => this.store.setParam(node.id, p.id, ta.value, true);
            field.append(ta, applyBtn);
          } else {
            field.innerHTML = `<label>${p.label}</label>`;
            const inp = document.createElement("input");
            inp.type = "text";
            inp.className = "insp-input mono";
            inp.value = String(val ?? "");
            inp.addEventListener("change", () => this.store.setParam(node.id, p.id, inp.value, true));
            field.appendChild(inp);
          }
          return field;
        }
        _buildGradientEditor(node, paramKey, rawStops) {
          const stops = (Array.isArray(rawStops) ? rawStops : []).map((s) => ({ pos: Number(s.pos) || 0, color: s.color || "#ffffff" }));
          const box = document.createElement("div");
          box.className = "grad-editor";
          const sorted = [...stops].sort((a, b) => a.pos - b.pos);
          const cssGrad = sorted.map((s) => `${s.color} ${(s.pos * 100).toFixed(1)}%`).join(", ");
          const bar = document.createElement("div");
          bar.className = "grad-bar";
          bar.style.background = `linear-gradient(90deg, ${cssGrad})`;
          box.appendChild(bar);
          const list = document.createElement("div");
          list.className = "grad-stops";
          stops.forEach((st, idx) => {
            const row = document.createElement("div");
            row.className = "grad-stop-row";
            const col = document.createElement("input");
            col.type = "color";
            col.className = "insp-color-pick tiny";
            col.value = st.color;
            col.addEventListener("input", () => {
              const next = stops.map((s, i) => i === idx ? { ...s, color: col.value } : s);
              this.store.setParam(node.id, paramKey, next, false);
              const s2 = [...next].sort((a, b) => a.pos - b.pos);
              bar.style.background = `linear-gradient(90deg, ${s2.map((s) => `${s.color} ${(s.pos * 100).toFixed(1)}%`).join(", ")})`;
            });
            col.addEventListener("change", () => {
              const next = stops.map((s, i) => i === idx ? { ...s, color: col.value } : s);
              this.store.setParam(node.id, paramKey, next, true);
              this.render();
            });
            const pos = document.createElement("input");
            pos.type = "range";
            pos.min = "0";
            pos.max = "1";
            pos.step = "0.01";
            pos.value = st.pos;
            pos.addEventListener("change", () => {
              const next = stops.map((s, i) => i === idx ? { ...s, pos: parseFloat(pos.value) } : s);
              this.store.setParam(node.id, paramKey, next, true);
              this.render();
            });
            const del = document.createElement("button");
            del.type = "button";
            del.className = "btn-icon";
            del.textContent = "\xD7";
            del.disabled = stops.length <= 2;
            del.onclick = () => {
              const next = stops.filter((_, i) => i !== idx);
              this.store.setParam(node.id, paramKey, next, true);
              this.render();
            };
            row.append(col, pos, del);
            list.appendChild(row);
          });
          box.appendChild(list);
          const addBtn = document.createElement("button");
          addBtn.type = "button";
          addBtn.className = "btn small";
          addBtn.textContent = "+ \uC815\uC9C0\uC810 \uCD94\uAC00";
          addBtn.onclick = () => {
            const next = [...stops, { pos: 0.5, color: "#38bdf8" }].sort((a, b) => a.pos - b.pos);
            this.store.setParam(node.id, paramKey, next, true);
            this.render();
          };
          box.appendChild(addBtn);
          return box;
        }
        _buildInputDefaultControl(node, inp) {
          const field = document.createElement("div");
          field.className = "insp-field";
          const cur = node.inputs?.[inp.id] !== void 0 ? node.inputs[inp.id] : inp.default;
          const t = inp.type === "gen" ? Array.isArray(cur) ? `vec${cur.length}` : "float" : inp.type;
          const badgeColor = TYPE_COLORS[t] || "#a78bfa";
          field.innerHTML = `<div class="insp-field-head"><label>${inp.name}</label><span class="type-pill" style="color:${badgeColor}">${t}</span></div>`;
          if (t === "float") {
            const num = document.createElement("input");
            num.type = "number";
            num.className = "insp-num full";
            num.step = "0.05";
            num.value = Number(Array.isArray(cur) ? cur[0] : cur ?? 0);
            num.addEventListener("change", () => {
              const v = parseFloat(num.value);
              if (Number.isFinite(v)) this.store.setInputDefault(node.id, inp.id, v, true);
            });
            field.appendChild(num);
          } else {
            const dim = t === "vec2" ? 2 : t === "vec3" ? 3 : 4;
            const arr = Array.isArray(cur) ? [...cur] : defaultForType(t);
            const grid = document.createElement("div");
            grid.className = `insp-vec-grid cols-${dim}`;
            const labels = ["X", "Y", "Z", "W"];
            for (let i = 0; i < dim; i++) {
              const nInp = document.createElement("input");
              nInp.type = "number";
              nInp.className = "insp-num";
              nInp.step = "0.05";
              nInp.title = labels[i];
              nInp.value = Number(arr[i] ?? (i === 3 ? 1 : 0));
              nInp.addEventListener("change", () => {
                const v = parseFloat(nInp.value);
                if (Number.isFinite(v)) {
                  const next = [...arr];
                  next[i] = v;
                  this.store.setInputDefault(node.id, inp.id, next, true);
                }
              });
              grid.appendChild(nInp);
            }
            field.appendChild(grid);
          }
          return field;
        }
        _renderCommentInspector(com) {
          const wrap = document.createElement("div");
          wrap.className = "insp-content";
          wrap.innerHTML = `
      <div class="insp-header-card" style="border-left-color:${com.color}">
        <div class="insp-title">\uCF54\uBA58\uD2B8 \uC0C1\uC790</div>
        <div class="insp-sub">\uD5E4\uB354\uB97C \uB4DC\uB798\uADF8\uD558\uBA74 \uB0B4\uBD80 \uB178\uB4DC\uB3C4 \uD568\uAED8 \uC774\uB3D9\uD574\uC694 (Alt: \uC0C1\uC790\uB9CC \uC774\uB3D9)</div>
      </div>
    `;
          const titleField = document.createElement("div");
          titleField.className = "insp-field";
          titleField.innerHTML = `<label>\uC81C\uBAA9</label>`;
          const inp = document.createElement("input");
          inp.type = "text";
          inp.className = "insp-input";
          inp.value = com.title || "";
          inp.addEventListener("change", () => this.store.updateComment(com.id, { title: inp.value }));
          titleField.appendChild(inp);
          wrap.appendChild(titleField);
          const colField = document.createElement("div");
          colField.className = "insp-field";
          colField.innerHTML = `<label>\uAC15\uC870 \uC0C9\uC0C1</label>`;
          const swatches = document.createElement("div");
          swatches.className = "swatch-row";
          for (const c of COMMENT_SWATCHES) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `swatch-btn${com.color === c ? " active" : ""}`;
            btn.style.background = c;
            btn.onclick = () => {
              this.store.updateComment(com.id, { color: c });
              this.render();
            };
            swatches.appendChild(btn);
          }
          colField.appendChild(swatches);
          wrap.appendChild(colField);
          const delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "btn danger small";
          delBtn.textContent = "\uCF54\uBA58\uD2B8 \uC0C1\uC790 \uC0AD\uC81C";
          delBtn.onclick = () => {
            this.store.removeComment(com.id);
            this.render();
          };
          wrap.appendChild(delBtn);
          this.bodyEl.appendChild(wrap);
        }
        _esc(s) {
          return String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
        }
      };
    }
  });

  // out/src/ui/codePanel.js
  function highlightGlslLine(raw) {
    const esc = raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    if (esc.trim().startsWith("#")) {
      return `<span class="tok-pre">${esc}</span>`;
    }
    const commentIdx = esc.indexOf("//");
    const codePart = commentIdx >= 0 ? esc.slice(0, commentIdx) : esc;
    const commentPart = commentIdx >= 0 ? `<span class="tok-com">${esc.slice(commentIdx)}</span>` : "";
    const colored = codePart.replace(/\b(\d+\.\d+|\d+)\b/g, '<span class="tok-num">$1</span>').replace(GLSL_KW, '<span class="tok-kw">$1</span>').replace(GLSL_TYPES, '<span class="tok-type">$1</span>').replace(GLSL_BUILTINS, '<span class="tok-fn">$1</span>');
    return colored + commentPart;
  }
  var GLSL_KW, GLSL_TYPES, GLSL_BUILTINS, CodePanel;
  var init_codePanel = __esm({
    "out/src/ui/codePanel.js"() {
      GLSL_KW = /\b(void|in|out|uniform|layout|location|const|if|else|for|break|return|discard|precision|highp|mediump|lowp)\b/g;
      GLSL_TYPES = /\b(float|int|bool|vec2|vec3|vec4|mat2|mat3|mat4|sampler2D)\b/g;
      GLSL_BUILTINS = /\b(sin|cos|pow|sqrt|abs|floor|fract|mod|min|max|clamp|step|smoothstep|mix|dot|cross|normalize|length|distance|reflect|sign|atan|dFdx|dFdy|gl_Position|gl_FragCoord|gl_FrontFacing)\b/g;
      CodePanel = class {
        constructor(container, callbacks = {}) {
          this.container = container;
          this.cb = callbacks;
          this.stage = "fragment";
          this.compileResult = null;
          this.errorLines = /* @__PURE__ */ new Map();
          this.highlightedLines = /* @__PURE__ */ new Set();
          this.lineEls = /* @__PURE__ */ new Map();
          this.container.innerHTML = `
      <div class="code-toolbar">
        <div class="code-tabs">
          <button type="button" class="code-tab active" data-stage="fragment">Fragment (GLSL ES 3.00)</button>
          <button type="button" class="code-tab" data-stage="vertex">Vertex</button>
        </div>
        <div class="code-meta">
          <span class="code-stats"></span>
          <button type="button" class="btn tiny" id="btn-copy-glsl">\uBCF5\uC0AC</button>
        </div>
      </div>
      <div class="code-scroll">
        <div class="code-lines"></div>
      </div>
    `;
          this.statsEl = this.container.querySelector(".code-stats");
          this.scrollEl = this.container.querySelector(".code-scroll");
          this.linesEl = this.container.querySelector(".code-lines");
          this.tabEls = [...this.container.querySelectorAll(".code-tab")];
          for (const btn of this.tabEls) {
            btn.addEventListener("click", () => {
              this.stage = btn.dataset.stage;
              for (const b of this.tabEls) b.classList.toggle("active", b.dataset.stage === this.stage);
              this.renderCode();
            });
          }
          this.container.querySelector("#btn-copy-glsl").addEventListener("click", async () => {
            const src = this.getActiveSource();
            try {
              await navigator.clipboard.writeText(src);
              this.cb.onToast?.("GLSL ES 3.00 \uCF54\uB4DC\uB97C \uD074\uB9BD\uBCF4\uB4DC\uC5D0 \uBCF5\uC0AC\uD588\uC5B4\uC694.");
            } catch {
              this.cb.onToast?.("\uBCF5\uC0AC\uC5D0 \uC2E4\uD328\uD588\uC5B4\uC694. \uC9C1\uC811 \uC120\uD0DD\uD574 \uBCF5\uC0AC\uD574 \uC8FC\uC138\uC694.");
            }
          });
        }
        getActiveSource() {
          if (!this.compileResult) return "";
          return this.stage === "vertex" ? this.compileResult.vertexSource : this.compileResult.fragmentSource;
        }
        getActiveLineMap() {
          if (!this.compileResult) return {};
          return this.stage === "vertex" ? this.compileResult.vtxLineToNodes : this.compileResult.fragLineToNodes;
        }
        getActiveNodeMap() {
          if (!this.compileResult) return {};
          return this.stage === "vertex" ? this.compileResult.vtxNodeToLines : this.compileResult.fragNodeToLines;
        }
        update(compileResult, errors = []) {
          this.compileResult = compileResult;
          this.errorLines.clear();
          for (const e of errors || []) {
            if (e.line && (!e.stage || e.stage === this.stage || e.stage === "fragment")) {
              this.errorLines.set(`${e.stage || "fragment"}:${e.line}`, e.message);
            }
          }
          const st = compileResult?.stats;
          if (st) {
            this.statsEl.textContent = `\uD65C\uC131 ${st.activeNodes} \xB7 \uBBF8\uC0AC\uC6A9 \uC81C\uC678 ${st.deadEliminated} \xB7 CSE ${st.cseMerged}`;
          }
          this.renderCode();
        }
        renderCode() {
          const src = this.getActiveSource();
          const lineToNodes = this.getActiveLineMap();
          const lines = src.split("\n");
          this.linesEl.innerHTML = "";
          this.lineEls.clear();
          const frag = document.createDocumentFragment();
          for (let i = 0; i < lines.length; i++) {
            const lineNo = i + 1;
            const owners = lineToNodes[lineNo];
            const errMsg = this.errorLines.get(`${this.stage}:${lineNo}`);
            const row = document.createElement("div");
            row.className = "code-line";
            if (owners?.length) row.classList.add("mapped");
            if (this.highlightedLines.has(lineNo)) row.classList.add("hi");
            if (errMsg) {
              row.classList.add("err");
              row.title = errMsg;
            }
            row.innerHTML = `<span class="ln">${lineNo}</span><span class="lc">${highlightGlslLine(lines[i] || " ")}</span>`;
            if (owners?.length) {
              row.addEventListener("click", () => {
                this.highlightLines([lineNo], false);
                this.cb.onLineClick?.(owners, lineNo, this.stage);
              });
            }
            this.lineEls.set(lineNo, row);
            frag.appendChild(row);
          }
          this.linesEl.appendChild(frag);
        }
        /**
         * Highlight all GLSL lines generated by the given selected node IDs (Node -> Code sync).
         */
        highlightNodes(nodeIds) {
          if (!this.compileResult) return;
          const fragMap = this.compileResult.fragNodeToLines || {};
          const vtxMap = this.compileResult.vtxNodeToLines || {};
          let lines = [];
          const curMap = this.getActiveNodeMap();
          for (const id of nodeIds || []) {
            if (curMap[id]) lines.push(...curMap[id]);
          }
          if (!lines.length && nodeIds?.length) {
            const otherStage = this.stage === "fragment" ? "vertex" : "fragment";
            const otherMap = otherStage === "vertex" ? vtxMap : fragMap;
            const otherLines = [];
            for (const id of nodeIds) {
              if (otherMap[id]) otherLines.push(...otherMap[id]);
            }
            if (otherLines.length) {
              this.stage = otherStage;
              for (const b of this.tabEls) b.classList.toggle("active", b.dataset.stage === this.stage);
              this.renderCode();
              lines = otherLines;
            }
          }
          this.highlightLines(lines, true);
        }
        highlightLines(lineNos, scrollIntoView = false) {
          for (const old of this.highlightedLines) {
            this.lineEls.get(old)?.classList.remove("hi");
          }
          this.highlightedLines = new Set(lineNos || []);
          let firstEl = null;
          for (const ln of this.highlightedLines) {
            const el = this.lineEls.get(ln);
            if (el) {
              el.classList.add("hi");
              if (!firstEl) firstEl = el;
            }
          }
          if (scrollIntoView && firstEl) {
            firstEl.scrollIntoView({ block: "center", behavior: "smooth" });
          }
        }
      };
    }
  });

  // out/src/modes/demoMode.js
  var DemoController;
  var init_demoMode = __esm({
    "out/src/modes/demoMode.js"() {
      init_graph();
      DemoController = class {
        constructor(app) {
          this.app = app;
          this.active = false;
          this.paused = false;
          this.speed = 1;
          this.stepIndex = 0;
          this.timer = 0;
          this.ids = {};
          this.steps = [];
          this.bannerEl = null;
        }
        start() {
          this.active = true;
          this.paused = false;
          this.stepIndex = 0;
          this.timer = 0;
          this.ids = {};
          this.app.store.loadDoc(createEmptyDoc("\uB514\uC878\uBE0C \uC170\uC774\uB354 \uC81C\uC791 \uB370\uBAA8", false), true);
          this.app.preview3d.setMesh("sphere");
          this.app.updateMeshButtons("sphere");
          this.app.canvasView.panX = 110;
          this.app.canvasView.panY = 340;
          this.app.canvasView.zoom = 0.52;
          this._buildStoryboard();
          this._mountBanner();
          this._updateBanner("\uBE48 \uD654\uBA74\uC5D0\uC11C \uC2DC\uC791\uD569\uB2C8\uB2E4 \u2014 \uB514\uC878\uBE0C \uC170\uC774\uB354\uB97C \uB178\uB4DC \uD558\uB098\uB85C \uD558\uB098\uC529 \uC313\uC544\uBCFC\uAC8C\uC694.");
        }
        stop() {
          this.active = false;
          this.app.canvasView.demoOverlay = null;
          if (this.bannerEl) {
            this.bannerEl.remove();
            this.bannerEl = null;
          }
        }
        _buildStoryboard() {
          const S = [];
          const add = (key, type, x, y, extra, caption, dur = 0.72) => {
            S.push({
              kind: "node",
              dur,
              caption,
              target: { x: x + 90, y: y + 40, label: `+ ${extra?.label || type}` },
              run: () => {
                const n = this.app.store.addNode(type, x, y, extra || {}, true);
                this.ids[key] = n.id;
                this.app.store.selectedNodeIds = /* @__PURE__ */ new Set([n.id]);
                this.app.onSelectionChange();
              }
            });
          };
          const wire = (fromKey, fromPort, toKey, toPort, caption, dur = 0.58) => {
            S.push({
              kind: "wire",
              dur,
              caption,
              fromKey,
              fromPort,
              toKey,
              toPort,
              run: () => {
                this.app.store.connect(this.ids[fromKey], fromPort, this.ids[toKey], toPort, true);
              }
            });
          };
          const com = (x, y, w, h, title, color, caption, dur = 0.55) => {
            S.push({
              kind: "comment",
              dur,
              caption,
              target: { x: x + 80, y: y + 16, label: `\uCF54\uBA58\uD2B8: ${title}` },
              run: () => {
                this.app.store.addComment(x, y, w, h, title, color, true);
              }
            });
          };
          add("out", "Output", 1580, -30, {
            params: { surfaceMode: "lit", doubleSided: true, alphaClip: 0.45 },
            inputs: { roughness: 0.32, metallic: 0.38 }
          }, "1\uB2E8\uACC4: \uC591\uBA74 \uB80C\uB354\uB9C1\uACFC \uC54C\uD30C \uCEF7\uC544\uC6C3\uC744 \uCF20 Surface Output \uB178\uB4DC\uB97C \uBC30\uCE58\uD574\uC694.", 0.9);
          add("uv", "UV", 0, -180, {}, "2\uB2E8\uACC4: \uBA54\uC2DC \uD45C\uBA74\uC758 UV \uC88C\uD45C\uB97C \uAC00\uC838\uC635\uB2C8\uB2E4.");
          add("fbm", "FBM", 220, -200, { params: { octaves: 5 }, inputs: { scale: 3.8 }, label: "Burn Noise" }, "3\uB2E8\uACC4: \uC720\uAE30\uC801\uC778 \uC5F0\uC18C \uD328\uD134\uC744 \uB9CC\uB4E4 FBM \uD504\uB799\uD0C8 \uB178\uC774\uC988\uB97C \uB193\uC544\uC694.");
          wire("uv", "uv", "fbm", "uv", "UV\uB97C FBM \uB178\uC774\uC988\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          add("osc", "SinTime", 220, -20, { inputs: { speed: 0.68, min: 0.22, max: 0.72, phase: -1.4 }, label: "Dissolve Progress" }, "4\uB2E8\uACC4: \uC2DC\uAC04\uC5D0 \uB530\uB77C \uBD80\uB4DC\uB7FD\uAC8C \uC655\uBCF5\uD558\uB294 \uB514\uC878\uBE0C \uC784\uACC4\uAC12(SinTime)\uC744 \uCD94\uAC00\uD574\uC694.");
          add("delta", "Subtract", 460, -140, { label: "Noise - Threshold" }, "5\uB2E8\uACC4: \uB178\uC774\uC988\uC5D0\uC11C \uC784\uACC4\uAC12\uC744 \uBE7C \uACBD\uACC4 \uAC70\uB9AC\uB97C \uACC4\uC0B0\uD574\uC694.");
          wire("fbm", "out", "delta", "a", "\uB178\uC774\uC988 \uAC12\uC744 Subtract A\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          wire("osc", "out", "delta", "b", "\uC9C4\uD589\uB3C4 \uC784\uACC4\uAC12\uC744 Subtract B\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          add("alpha", "Smoothstep", 720, -10, { inputs: { edge0: 0, edge1: 0.02 }, label: "Cutout Mask" }, "6\uB2E8\uACC4: Smoothstep\uC73C\uB85C \uC120\uBA85\uD55C \uC54C\uD30C \uCEF7\uC544\uC6C3 \uB9C8\uC2A4\uD06C\uB97C \uB9CC\uB4E4\uC5B4\uC694.");
          wire("delta", "out", "alpha", "x", "\uACBD\uACC4 \uAC70\uB9AC \uAC12\uC744 Cutout Mask\uC5D0 \uC785\uB825\uD574\uC694.");
          wire("alpha", "out", "out", "alpha", "\uC54C\uD30C \uB9C8\uC2A4\uD06C\uB97C Output.Alpha\uC5D0 \uC5F0\uACB0\uD558\uBA74 3D \uAD6C\uAC00 \uB179\uC544\uB0B4\uB9AC\uAE30 \uC2DC\uC791\uD574\uC694!", 1.15);
          add("band", "Smoothstep", 720, -210, { inputs: { edge0: 0, edge1: 0.11 } }, "7\uB2E8\uACC4: \uB179\uB294 \uACBD\uACC4\uC120 \uBC14\uB85C \uC548\uCABD\uC5D0 \uC587\uC740 \uBC1C\uAD11 \uB760\uB97C \uBF51\uC544\uB0B4\uC694.");
          wire("delta", "out", "band", "x", "\uACBD\uACC4 \uAC70\uB9AC\uB97C Ember Band\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          add("inv", "OneMinus", 930, -210, {}, "8\uB2E8\uACC4: OneMinus\uB85C \uACBD\uACC4\uC120 \uCABD\uC774 1.0\uC774 \uB418\uB3C4\uB85D \uBC18\uC804\uD574\uC694.");
          wire("band", "out", "inv", "a", "Ember Band \uCD9C\uB825\uC744 \uBC18\uC804\uD574\uC694.");
          add("rim", "Multiply", 1120, -160, { label: "Ember Rim" }, "9\uB2E8\uACC4: \uC54C\uD30C \uB9C8\uC2A4\uD06C\uC640 \uACF1\uD574 \uC0B4\uC544\uB0A8\uC740 \uACBD\uACC4\uC120\uB9CC \uB0A8\uACA8\uC694.");
          wire("inv", "out", "rim", "a", "\uBC18\uC804\uB41C \uB760\uB97C Multiply A\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          wire("alpha", "out", "rim", "b", "\uC54C\uD30C \uB9C8\uC2A4\uD06C\uB97C Multiply B\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          add("fire", "Gradient", 1290, -210, {
            label: "Ember Gradient",
            params: {
              stops: [
                { pos: 0, color: "#000000" },
                { pos: 0.25, color: "#7f1d1d" },
                { pos: 0.58, color: "#ea580c" },
                { pos: 0.84, color: "#facc15" },
                { pos: 1, color: "#ffffff" }
              ]
            }
          }, "10\uB2E8\uACC4: \uAC80\uC815 \u2192 \uC9C4\uD64D \u2192 \uC8FC\uD669 \u2192 \uBC31\uC5F4 \uB178\uB791 \uBD88\uAF43 \uADF8\uB77C\uB370\uC774\uC158\uC744 \uBC30\uCE58\uD574\uC694.");
          wire("rim", "out", "fire", "t", "Ember Rim \uAC15\uB3C4\uB85C \uBD88\uAF43 \uC0C9\uC0C1\uC744 \uC0D8\uD50C\uB9C1\uD574\uC694.");
          add("boost", "Multiply", 1420, -170, { inputs: { b: 3.2 }, label: "HDR Ember Glow" }, "11\uB2E8\uACC4: HDR \uBC1C\uAD11 \uBC30\uC218(3.2)\uB97C \uACF1\uD574 \uBE14\uB8F8 \uBE5B\uBC88\uC9D0\uC744 \uC0B4\uB824\uC694.");
          wire("fire", "rgb", "boost", "a", "\uBD88\uAF43 \uC0C9\uC0C1\uC744 HDR \uC99D\uD3ED \uB178\uB4DC\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          wire("boost", "out", "out", "emission", "Output.Emission\uC5D0 \uC5F0\uACB0\uD558\uBA74 \uD0C0\uC624\uB974\uB294 \uC789\uAC78\uBD88 \uACBD\uACC4\uC120\uC774 \uC644\uC131\uB3FC\uC694!", 1.25);
          add("patina", "FBM", 220, 170, { params: { octaves: 4 }, inputs: { scale: 7 }, label: "Stone Patina" }, "12\uB2E8\uACC4: \uACE0\uCCB4 \uD45C\uBA74\uC5D0 \uC11D\uC7AC\xB7\uAE08\uC18D \uC9C8\uAC10\uC744 \uB354\uD574\uC904 \uC138\uBD80 FBM\uC744 \uCD94\uAC00\uD574\uC694.");
          wire("uv", "uv", "patina", "uv", "UV\uB97C \uC11D\uC7AC \uB178\uC774\uC988\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          add("stone", "Gradient", 460, 160, {
            label: "Obsidian Bronze",
            params: {
              stops: [
                { pos: 0, color: "#1e2430" },
                { pos: 0.5, color: "#3b4559" },
                { pos: 1, color: "#707d94" }
              ]
            }
          }, "13\uB2E8\uACC4: \uD751\uC694\uC11D\xB7\uCCAD\uB3D9 \uD1A4\uC758 \uD45C\uBA74 \uCEEC\uB7EC \uADF8\uB77C\uB370\uC774\uC158\uC744 \uB193\uC544\uC694.");
          wire("patina", "out", "stone", "t", "\uC11D\uC7AC \uD328\uD134\uC744 \uCEEC\uB7EC \uADF8\uB77C\uB370\uC774\uC158\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          add("char", "Smoothstep", 720, 190, { inputs: { edge0: 0.04, edge1: 0.22 } }, "14\uB2E8\uACC4: \uBD88\uAF43 \uC8FC\uBCC0\uC774 \uAC80\uAC8C \uADF8\uC744\uB9AC\uB294 \uADF8\uC744\uC74C \uB9C8\uC2A4\uD06C\uB97C \uB9CC\uB4E4\uC5B4\uC694.");
          wire("delta", "out", "char", "x", "\uACBD\uACC4 \uAC70\uB9AC\uB97C \uADF8\uC744\uC74C \uB9C8\uC2A4\uD06C\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          add("albedo", "Multiply", 960, 170, { label: "Charred Albedo" }, "15\uB2E8\uACC4: \uD45C\uBA74 \uC0C9\uC0C1\uACFC \uADF8\uC744\uC74C \uB9C8\uC2A4\uD06C\uB97C \uACF1\uD574 \uC0AC\uC2E4\uAC10\uC744 \uB192\uC5EC\uC694.");
          wire("stone", "rgb", "albedo", "a", "\uC11D\uC7AC \uC0C9\uC0C1\uC744 Multiply A\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          wire("char", "out", "albedo", "b", "\uADF8\uC744\uC74C \uB9C8\uC2A4\uD06C\uB97C Multiply B\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          wire("albedo", "out", "out", "baseColor", "Output.BaseColor\uC5D0 \uC5F0\uACB0\uD574 \uC7AC\uC9C8\uC744 \uC785\uD600\uC694.", 0.85);
          add("bump", "NormalPerturb", 720, 310, { inputs: { strength: 0.35 } }, "16\uB2E8\uACC4: NormalPerturb\uB85C \uD45C\uBA74\uC758 \uBBF8\uC138\uD55C \uC694\uCCA0(\uBC94\uD504)\uC744 \uC0DD\uC131\uD574\uC694.");
          wire("patina", "out", "bump", "height", "\uC11D\uC7AC \uB192\uC774\uB97C \uBC94\uD504 \uB178\uBA40\uC5D0 \uC5F0\uACB0\uD574\uC694.");
          wire("bump", "normal", "out", "normal", "Output.Normal\uC5D0 \uC5F0\uACB0\uD574 \uBE5B \uBC18\uC0AC\uC5D0 \uC785\uCCB4\uAC10\uC744 \uB354\uD574\uC694!", 0.9);
          com(-36, -265, 700, 315, "\uB514\uC878\uBE0C \uB178\uC774\uC988 & \uC9C4\uD589\uB3C4", "#8b5cf6", "17\uB2E8\uACC4: \uCF54\uBA58\uD2B8 \uC0C1\uC790\uB85C \uADF8\uB798\uD504\uB97C \uBCF4\uAE30 \uC88B\uAC8C \uC815\uB9AC\uD574\uC694.");
          com(690, -265, 860, 335, "\uBD88\uD0C0\uB294 \uC789\uAC78\uBD88 \uACBD\uACC4\uC120 (HDR)", "#f97316", "\uC789\uAC78\uBD88 \uBC1C\uAD11 \uAD6C\uAC04\uC744 \uCF54\uBA58\uD2B8\uB85C \uBB36\uC5B4\uC694.");
          com(-36, 110, 1180, 270, "\uAE08\uC18D \uC11D\uC7AC \uD45C\uBA74 \uC7AC\uC9C8", "#64748b", "\uB514\uC878\uBE0C \uC170\uC774\uB354\uAC00 \uC644\uC131\uB418\uC5C8\uC5B4\uC694! \uC9C1\uC811 \uB178\uB4DC\uB97C \uB9CC\uC838\uBCF4\uC2E4 \uC218 \uC788\uC5B4\uC694.", 1);
          this.steps = S;
        }
        _mountBanner() {
          if (this.bannerEl) this.bannerEl.remove();
          const el = document.createElement("div");
          el.className = "mode-banner demo-banner";
          el.innerHTML = `
      <div class="mode-banner-left">
        <span class="mode-pill">DEMO MODE</span>
        <span class="demo-progress">0 / ${this.steps.length}</span>
        <span class="demo-caption"></span>
      </div>
      <div class="mode-banner-actions">
        <button type="button" class="btn tiny" id="demo-pause">\uC77C\uC2DC\uC815\uC9C0</button>
        <button type="button" class="btn tiny" id="demo-speed">1x</button>
        <button type="button" class="btn tiny" id="demo-replay">\uB2E4\uC2DC \uBCF4\uAE30</button>
        <button type="button" class="btn tiny primary" id="demo-exit">\uD3B8\uC9D1\uC73C\uB85C \uC804\uD658</button>
      </div>
    `;
          document.body.appendChild(el);
          this.bannerEl = el;
          this.progressEl = el.querySelector(".demo-progress");
          this.captionEl = el.querySelector(".demo-caption");
          const pauseBtn = el.querySelector("#demo-pause");
          const speedBtn = el.querySelector("#demo-speed");
          pauseBtn.onclick = () => {
            this.paused = !this.paused;
            pauseBtn.textContent = this.paused ? "\uC7AC\uC0DD" : "\uC77C\uC2DC\uC815\uC9C0";
          };
          speedBtn.onclick = () => {
            this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1;
            speedBtn.textContent = `${this.speed}x`;
          };
          el.querySelector("#demo-replay").onclick = () => this.start();
          el.querySelector("#demo-exit").onclick = () => this.stop();
        }
        _updateBanner(caption) {
          if (!this.bannerEl) return;
          this.progressEl.textContent = `${Math.min(this.stepIndex, this.steps.length)} / ${this.steps.length}`;
          this.captionEl.textContent = caption;
        }
        update(dt) {
          if (!this.active || this.paused) return;
          if (this.stepIndex >= this.steps.length) {
            this.app.canvasView.demoOverlay = null;
            return;
          }
          const step = this.steps[this.stepIndex];
          const dur = step.dur / this.speed;
          this.timer += dt;
          const t = Math.min(1, this.timer / dur);
          if (step.kind === "wire") {
            const rA = this.app.canvasView.layoutMap.get(this.ids[step.fromKey]);
            const rB = this.app.canvasView.layoutMap.get(this.ids[step.toKey]);
            const pA = rA?.outPositions.get(step.fromPort);
            const pB = rB?.inPositions.get(step.toPort);
            if (pA && pB) {
              const ex = pA.x + (pB.x - pA.x) * t;
              const ey = pA.y + (pB.y - pA.y) * t;
              this.app.canvasView.demoOverlay = {
                wire: { x0: pA.x, y0: pA.y, x1: ex, y1: ey, color: "#38bdf8" },
                cursor: { x: ex, y: ey, label: "\uC5F0\uACB0 \uC911..." }
              };
            }
          } else if (step.target) {
            this.app.canvasView.demoOverlay = {
              cursor: { x: step.target.x, y: step.target.y, label: step.target.label }
            };
          }
          if (this.timer >= dur) {
            this.timer = 0;
            step.run();
            this.stepIndex++;
            this._updateBanner(step.caption);
            if (this.stepIndex >= this.steps.length) {
              this.app.canvasView.demoOverlay = null;
              this.app.canvasView.fitToView(64);
            }
          }
        }
      };
    }
  });

  // out/src/modes/stressMode.js
  var StressController;
  var init_stressMode = __esm({
    "out/src/modes/stressMode.js"() {
      init_presets();
      StressController = class {
        constructor(app) {
          this.app = app;
          this.active = false;
          this.samples = new Float32Array(120);
          this.sampleIdx = 0;
          this.sampleCount = 0;
          this.hudEl = null;
          this.sparkCanvas = null;
          this.sparkCtx = null;
          this.autoDrag = false;
          this.dragPhase = 0;
          this.dragOrigPos = /* @__PURE__ */ new Map();
          this.lastHudUpdate = 0;
        }
        start() {
          this.active = true;
          const doc = createStressGraph500();
          this.app.store.loadDoc(doc, true);
          this.app.canvasView.fitToView(40);
          this.app.canvasView.zoom = Math.max(this.app.canvasView.zoom, 0.48);
          this.app.canvasView.panX = 160;
          this.app.canvasView.panY = 260;
          this._mountHud();
          this.sampleIdx = 0;
          this.sampleCount = 0;
        }
        stop() {
          this.active = false;
          this.autoDrag = false;
          if (this.hudEl) {
            this.hudEl.remove();
            this.hudEl = null;
          }
        }
        _mountHud() {
          if (this.hudEl) this.hudEl.remove();
          const el = document.createElement("div");
          el.className = "stress-hud";
          el.innerHTML = `
      <div class="stress-head">
        <span class="mode-pill warn">STRESS 500</span>
        <span class="stress-counts"></span>
        <button type="button" class="btn tiny" id="stress-autodrag">\uC790\uB3D9 \uB4DC\uB798\uADF8 \uD14C\uC2A4\uD2B8</button>
      </div>
      <div class="stress-metrics">
        <div class="metric"><span class="m-lbl">FPS</span><span class="m-val" id="st-fps">--</span></div>
        <div class="metric"><span class="m-lbl">\uD3C9\uADE0</span><span class="m-val" id="st-avg">--</span></div>
        <div class="metric"><span class="m-lbl">P95</span><span class="m-val" id="st-p95">--</span></div>
        <div class="metric"><span class="m-lbl">\uCD5C\uB300</span><span class="m-val" id="st-max">--</span></div>
      </div>
      <canvas class="stress-spark" width="260" height="48"></canvas>
      <div class="stress-foot">\uB179\uC0C9 \uC810\uC120 = 16.67ms (60fps \uBAA9\uD45C) \xB7 \uC790\uC720\uB86D\uAC8C \uB178\uB4DC\uB97C \uB4DC\uB798\uADF8\uD574 \uBCF4\uC138\uC694</div>
    `;
          document.body.appendChild(el);
          this.hudEl = el;
          this.countsEl = el.querySelector(".stress-counts");
          this.fpsEl = el.querySelector("#st-fps");
          this.avgEl = el.querySelector("#st-avg");
          this.p95El = el.querySelector("#st-p95");
          this.maxEl = el.querySelector("#st-max");
          this.sparkCanvas = el.querySelector(".stress-spark");
          this.sparkCtx = this.sparkCanvas.getContext("2d");
          const btn = el.querySelector("#stress-autodrag");
          btn.onclick = () => {
            this.toggleAutoDrag();
            btn.textContent = this.autoDrag ? "\uB4DC\uB798\uADF8 \uC911\uC9C0" : "\uC790\uB3D9 \uB4DC\uB798\uADF8 \uD14C\uC2A4\uD2B8";
            btn.classList.toggle("primary", this.autoDrag);
          };
        }
        toggleAutoDrag() {
          this.autoDrag = !this.autoDrag;
          this.dragOrigPos.clear();
          if (this.autoDrag) {
            const nodes = this.app.store.scope.nodes.slice(0, 30);
            this.app.store.selectedNodeIds = new Set(nodes.map((n) => n.id));
            for (const n of nodes) this.dragOrigPos.set(n.id, { x: n.x, y: n.y });
            this.dragPhase = 0;
          }
        }
        recordFrame(frameMs, now) {
          if (!this.active) return;
          if (this.autoDrag && this.dragOrigPos.size) {
            this.dragPhase += frameMs * 4e-3;
            const ox = Math.cos(this.dragPhase) * 65;
            const oy = Math.sin(this.dragPhase) * 45;
            for (const n of this.app.store.scope.nodes) {
              const base = this.dragOrigPos.get(n.id);
              if (base) {
                n.x = Math.round(base.x + ox);
                n.y = Math.round(base.y + oy);
              }
            }
          }
          const clamped = Math.min(200, Math.max(0.1, frameMs));
          this.samples[this.sampleIdx] = clamped;
          this.sampleIdx = (this.sampleIdx + 1) % this.samples.length;
          this.sampleCount = Math.min(this.samples.length, this.sampleCount + 1);
          if (now - this.lastHudUpdate < 100) return;
          this.lastHudUpdate = now;
          const arr = [];
          for (let i = 0; i < this.sampleCount; i++) arr.push(this.samples[i]);
          const sorted = [...arr].sort((a, b) => a - b);
          const avg = arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
          const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] || avg;
          const max = sorted[sorted.length - 1] || avg;
          const fps = 1e3 / Math.max(1, avg);
          const nodeCount = this.app.store.scope.nodes.length;
          const edgeCount = this.app.store.scope.edges.length;
          this.countsEl.textContent = `${nodeCount} \uB178\uB4DC \xB7 ${edgeCount} \uC5F0\uACB0\uC120`;
          this.fpsEl.textContent = fps.toFixed(1);
          this.fpsEl.style.color = fps >= 55 ? "#34d399" : fps >= 40 ? "#fbbf24" : "#f87171";
          this.avgEl.textContent = `${avg.toFixed(2)}ms`;
          this.p95El.textContent = `${p95.toFixed(2)}ms`;
          this.maxEl.textContent = `${max.toFixed(1)}ms`;
          window.__stressStats = {
            nodes: nodeCount,
            edges: edgeCount,
            fps: Number(fps.toFixed(1)),
            avgMs: Number(avg.toFixed(2)),
            p95Ms: Number(p95.toFixed(2)),
            maxMs: Number(max.toFixed(2)),
            samples: this.sampleCount,
            autoDrag: this.autoDrag
          };
          this._drawSparkline();
        }
        _drawSparkline() {
          const ctx = this.sparkCtx;
          const w = this.sparkCanvas.width;
          const h = this.sparkCanvas.height;
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = "#090c12";
          ctx.fillRect(0, 0, w, h);
          const maxScale = 34;
          const y60 = h - 16.67 / maxScale * h;
          ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(0, y60);
          ctx.lineTo(w, y60);
          ctx.stroke();
          ctx.setLineDash([]);
          const n = this.sampleCount;
          if (!n) return;
          const barW = w / this.samples.length;
          for (let i = 0; i < n; i++) {
            const idx = (this.sampleIdx - n + i + this.samples.length) % this.samples.length;
            const ms = this.samples[idx];
            const bh = Math.min(h, ms / maxScale * h);
            ctx.fillStyle = ms <= 17.5 ? "#38bdf8" : ms <= 25 ? "#fbbf24" : "#ef4444";
            ctx.fillRect(i * barW, h - bh, Math.max(1.2, barW - 0.6), bh);
          }
        }
      };
    }
  });

  // out/src/modes/verifyMode.js
  var nextTick, VerifyRunner;
  var init_verifyMode = __esm({
    "out/src/modes/verifyMode.js"() {
      init_presets();
      init_nodes();
      init_graph();
      init_compiler();
      init_serialize();
      nextTick = () => new Promise((r) => setTimeout(r, 0));
      VerifyRunner = class {
        constructor(app) {
          this.app = app;
          this.modalEl = null;
        }
        async run() {
          window.__verify = { done: false, checks: [] };
          this._mountModal();
          const checks = [];
          const t0 = performance.now();
          const addCheck = (name, pass, measured, expected, detail = "") => {
            checks.push({ name, pass: !!pass, measured: String(measured), expected: String(expected) });
            this._renderRows(checks, detail);
          };
          this._setProgress(5, "\uB178\uB4DC \uCE74\uD0C8\uB85C\uADF8 \uAC80\uC0AC \uC911...");
          const nodeTypesCount = CREATABLE_NODE_DEFS.length;
          addCheck(
            "\uB178\uB4DC \uC885\uB958 \uC218 (40\uC885 \uC774\uC0C1)",
            nodeTypesCount >= 40,
            `${nodeTypesCount}\uC885`,
            ">= 40\uC885"
          );
          await nextTick();
          this._setProgress(12, "\uC608\uC81C \uC170\uC774\uB354 6\uAC1C WebGL2 \uCEF4\uD30C\uC77C \uAC80\uC0AC \uC911...");
          let presetPass = 0;
          const presetFails = [];
          const presetDocs = [];
          for (const preset of SHOWCASE_PRESETS) {
            const doc = preset.create();
            presetDocs.push({ name: preset.name, doc });
            const comp = compileGraph(doc);
            const glRes = comp.errors.length ? { ok: false, error: comp.errors[0].message } : this.app.preview3d.testCompile(comp.vertexSource, comp.fragmentSource);
            if (glRes.ok) presetPass++;
            else presetFails.push(`${preset.id}: ${glRes.error}`);
          }
          addCheck(
            "\uC608\uC81C 6\uAC1C WebGL2 \uCEF4\uD30C\uC77C",
            presetPass === 6,
            `${presetPass}/6`,
            "6/6",
            presetFails.join("; ")
          );
          await nextTick();
          const TOTAL_RANDOM = 200;
          let randPass = 0;
          const randFails = [];
          const sampleRandomDocs = [];
          const CHUNK = 10;
          for (let i = 1; i <= TOTAL_RANDOM; i++) {
            const doc = generateRandomValidGraph(i);
            if (i <= 20) sampleRandomDocs.push({ name: `Random #${i}`, doc });
            const comp = compileGraph(doc);
            const glRes = comp.errors.length ? { ok: false, error: comp.errors[0].message } : this.app.preview3d.testCompile(comp.vertexSource, comp.fragmentSource);
            if (glRes.ok) {
              randPass++;
            } else if (randFails.length < 5) {
              randFails.push(`#${i}: ${glRes.error}`);
            }
            if (i % CHUNK === 0) {
              this._setProgress(15 + Math.round(i / TOTAL_RANDOM * 50), `\uBB34\uC791\uC704 \uC720\uD6A8 \uADF8\uB798\uD504 WebGL2 \uCEF4\uD30C\uC77C \uC911 (${i}/${TOTAL_RANDOM})...`);
              await nextTick();
            }
          }
          addCheck(
            "\uBB34\uC791\uC704 \uC720\uD6A8 \uADF8\uB798\uD504 200\uAC1C WebGL2 \uCEF4\uD30C\uC77C",
            randPass === TOTAL_RANDOM,
            `${randPass}/${TOTAL_RANDOM}`,
            `${TOTAL_RANDOM}/${TOTAL_RANDOM}`,
            randFails.join("; ")
          );
          this._setProgress(70, "\uC800\uC7A5/\uBD88\uB7EC\uC624\uAE30 \uBC0F \uACF5\uC720 \uBB38\uC790\uC5F4 \uCF54\uB4DC \uC77C\uCE58 \uAC80\uC0AC \uC911...");
          const sgStore = new GraphStore(createDissolvePreset());
          const innerIds = sgStore.doc.nodes.filter((n) => n.type !== "Output").slice(0, 4).map((n) => n.id);
          sgStore.groupIntoSubgraph(innerIds, "VerifySubgraph", false);
          const roundTripTargets = [
            ...presetDocs,
            { name: "Dissolve+Subgraph", doc: sgStore.doc },
            ...sampleRandomDocs.slice(0, 13)
          ];
          let rtPass = 0;
          let avgShareLen = 0;
          for (const item of roundTripTargets) {
            const origComp = compileGraph(item.doc);
            const fromJson = parseDocJSON(serializeDocJSON(item.doc));
            const jsonComp = compileGraph(fromJson);
            const shareStr = encodeShareString(item.doc);
            avgShareLen += shareStr.length;
            const fromShare = decodeShareString(shareStr);
            const shareComp = compileGraph(fromShare);
            const sameJson = jsonComp.vertexSource === origComp.vertexSource && jsonComp.fragmentSource === origComp.fragmentSource;
            const sameShare = shareComp.vertexSource === origComp.vertexSource && shareComp.fragmentSource === origComp.fragmentSource;
            if (sameJson && sameShare) rtPass++;
          }
          avgShareLen = Math.round(avgShareLen / roundTripTargets.length);
          addCheck(
            "\uC800\uC7A5/\uBD88\uB7EC\uC624\uAE30 & \uACF5\uC720 \uBB38\uC790\uC5F4 \uCF54\uB4DC \uC77C\uCE58",
            rtPass === roundTripTargets.length,
            `${rtPass}/${roundTripTargets.length} (\uACF5\uC720 \uD3C9\uADE0 ${avgShareLen}\uC790)`,
            `${roundTripTargets.length}/${roundTripTargets.length}`
          );
          await nextTick();
          this._setProgress(82, "\uBB34\uC791\uC704 \uD3B8\uC9D1 200\uD68C \uC2E4\uD589 \uBC0F 200\uB2E8\uACC4 \uC2E4\uD589 \uCDE8\uC18C \uAC80\uC99D \uC911...");
          const editStore = new GraphStore(createDissolvePreset());
          const initialJson = JSON.stringify(editStore.doc);
          const initialComp = compileGraph(editStore.doc);
          const rng = createRng(20261224);
          const pick = (arr) => arr[Math.floor(rng() * arr.length)];
          const addPool = ["Float", "Add", "Multiply", "Sin", "Cos", "Color", "SimplexNoise", "Vec2", "Vec3", "Clamp", "Lerp", "Fresnel", "Reroute", "OneMinus"];
          let applied = 0;
          let attempts = 0;
          while (applied < 200 && attempts < 1200) {
            attempts++;
            const op = Math.floor(rng() * 8);
            const prevLen = editStore.undoStack.length;
            const scope = editStore.scope;
            if (op === 0 || scope.nodes.length < 6) {
              const t = pick(addPool);
              editStore.addNode(t, Math.round(rng() * 1400 - 200), Math.round(rng() * 700 - 250));
            } else if (op === 1) {
              const removable = scope.nodes.filter((n) => !NODE_DEF_MAP[n.type]?.singleton);
              if (removable.length > 4) {
                editStore.removeNodes([pick(removable).id]);
              }
            } else if (op === 2) {
              const n = pick(scope.nodes);
              editStore.moveNodes([[n.id, { x: n.x + Math.round((rng() - 0.5) * 160), y: n.y + Math.round((rng() - 0.5) * 160) }]]);
            } else if (op === 3) {
              const nA = pick(scope.nodes);
              const nB = pick(scope.nodes);
              const outs = getNodePorts(nA, editStore.doc).outputs;
              const ins = getNodePorts(nB, editStore.doc).inputs;
              if (outs.length && ins.length) {
                editStore.connect(nA.id, pick(outs).id, nB.id, pick(ins).id);
              }
            } else if (op === 4 && scope.edges.length > 2) {
              editStore.disconnectEdge(pick(scope.edges).id);
            } else if (op === 5) {
              const withFloatParam = scope.nodes.filter((n) => NODE_DEF_MAP[n.type]?.params?.some((p) => p.kind === "float"));
              if (withFloatParam.length) {
                const n = pick(withFloatParam);
                const p = NODE_DEF_MAP[n.type].params.find((x) => x.kind === "float");
                editStore.setParam(n.id, p.id, Math.round(rng() * 100) / 100);
              } else {
                editStore.addComment(Math.round(rng() * 500), Math.round(rng() * 300), 260, 180, `Edit #${applied}`, "#38bdf8");
              }
            } else if (op === 6) {
              if (scope.comments.length < 8 && rng() > 0.35) {
                editStore.addComment(Math.round(rng() * 600), Math.round(rng() * 300), 240, 160, `Group ${applied}`, "#10b981");
              } else if (scope.comments.length > 0) {
                editStore.removeComment(pick(scope.comments).id);
              }
            } else if (op === 7) {
              editStore.autoLayout();
            }
            if (editStore.undoStack.length > prevLen) applied++;
          }
          const mutated = JSON.stringify(editStore.doc) !== initialJson;
          let undone = 0;
          while (undone < applied && editStore.undo()) undone++;
          const restoredJson = JSON.stringify(editStore.doc);
          const restoredComp = compileGraph(editStore.doc);
          const exactMatch = mutated && undone === 200 && restoredJson === initialJson && restoredComp.vertexSource === initialComp.vertexSource && restoredComp.fragmentSource === initialComp.fragmentSource;
          addCheck(
            "\uBB34\uC791\uC704 \uD3B8\uC9D1 200\uD68C \uC2E4\uD589 \uCDE8\uC18C \uBCF5\uC6D0",
            exactMatch,
            `${undone}/200 \uCDE8\uC18C (${exactMatch ? "\uCD08\uAE30 \uC0C1\uD0DC \uC644\uC804 \uC77C\uCE58" : "\uBD88\uC77C\uCE58"})`,
            "200/200 \uCD08\uAE30 \uC0C1\uD0DC \uC644\uC804 \uC77C\uCE58"
          );
          await nextTick();
          this._setProgress(90, "\uC21C\uD658 \uC5F0\uACB0 \uCC28\uB2E8 \xB7 DCE/CSE \xB7 \uCEF4\uD30C\uC77C \uC624\uB958 \uBCF5\uAD6C \uAC80\uC0AC \uC911...");
          const guardStore = new GraphStore(createEmptyDoc("GuardTest", true));
          const nAdd1 = guardStore.addNode("Add", 0, 0);
          const nAdd2 = guardStore.addNode("Add", 200, 0);
          const nCol = guardStore.addNode("Color", 0, 160);
          const nGrad = guardStore.addNode("Gradient", 200, 160);
          guardStore.connect(nAdd1.id, "out", nAdd2.id, "a");
          const cycleRes = validateConnection(guardStore.doc, null, nAdd2.id, "out", nAdd1.id, "a");
          const typeRes = validateConnection(guardStore.doc, null, nCol.id, "rgb", nGrad.id, "t");
          const guardOk = !cycleRes.ok && cycleRes.reason.includes("\uC21C\uD658") && !typeRes.ok && typeRes.reason.includes("float");
          addCheck(
            "\uC21C\uD658 \uC5F0\uACB0 \uCC28\uB2E8 \uBC0F \uD0C0\uC785 \uC624\uB958 \uC548\uB0B4",
            guardOk,
            guardOk ? "\uC0AC\uC774\uD074\xB7\uD0C0\uC785 \uCC28\uB2E8 + \uC0AC\uC720 \uBC18\uD658" : "\uC77C\uBD80 \uB204\uB77D",
            "\uCC28\uB2E8 + \uC0AC\uC720 \uBA54\uC2DC\uC9C0"
          );
          const optStore = new GraphStore(createEmptyDoc("OptTest", true));
          const outId = optStore.doc.nodes[0].id;
          const u1 = optStore.addNode("UV", 0, 0);
          const s1 = optStore.addNode("SimplexNoise", 200, -60, { inputs: { scale: 5 } });
          const s2 = optStore.addNode("SimplexNoise", 200, 60, { inputs: { scale: 5 } });
          const dead1 = optStore.addNode("Voronoi", 200, 260);
          const addN = optStore.addNode("Add", 420, 0);
          optStore.connect(u1.id, "uv", s1.id, "uv");
          optStore.connect(u1.id, "uv", s2.id, "uv");
          optStore.connect(s1.id, "out", addN.id, "a");
          optStore.connect(s2.id, "out", addN.id, "b");
          optStore.connect(addN.id, "out", outId, "baseColor");
          const optComp = compileGraph(optStore.doc);
          const mainBody = optComp.fragmentSource.split("void main()")[1] || "";
          const simplexCallCount = (mainBody.match(/simplexNoise2D\(/g) || []).length;
          const hasDeadVoronoi = optComp.fragmentSource.includes("voronoi2D");
          const optOk = optComp.stats.deadEliminated >= 1 && optComp.stats.cseMerged >= 1 && simplexCallCount === 1 && !hasDeadVoronoi && !!dead1;
          addCheck(
            "\uBBF8\uC0AC\uC6A9 \uB178\uB4DC \uC81C\uAC70(DCE) & \uC911\uBCF5 \uACC4\uC0B0 \uBCD1\uD569(CSE)",
            optOk,
            `\uBBF8\uC0AC\uC6A9 \uC81C\uAC70 ${optComp.stats.deadEliminated}, CSE ${optComp.stats.cseMerged}, \uD638\uCD9C ${simplexCallCount}\uD68C`,
            "DCE>=1, CSE>=1, \uD638\uCD9C 1\uD68C"
          );
          const goodDoc = createDissolvePreset();
          const goodComp = compileGraph(goodDoc);
          this.app.preview3d.updateShader(goodComp);
          const prevProgram = this.app.preview3d.activeProgram;
          const errStore = new GraphStore(createEmptyDoc("ErrTest", true));
          const errOut = errStore.doc.nodes[0].id;
          const badNode = errStore.addNode("CustomGLSL", 120, 120, {
            params: { outputType: "vec3", expression: "undefined_symbol_xyz(1.0)" }
          });
          errStore.connect(badNode.id, "out", errOut, "baseColor");
          const badComp = compileGraph(errStore.doc);
          const errRes = this.app.preview3d.updateShader(badComp);
          const keptGood = this.app.preview3d.activeProgram === prevProgram && prevProgram !== null;
          const mappedNode = errRes.errors?.some((e) => e.nodeId === badNode.id);
          const errOk = !errRes.ok && keptGood && mappedNode;
          addCheck(
            "\uCEF4\uD30C\uC77C \uC624\uB958 \uC2DC \uB9C8\uC9C0\uB9C9 \uC815\uC0C1 \uC170\uC774\uB354 \uC720\uC9C0 & \uBB38\uC81C \uB178\uB4DC \uC9C0\uBAA9",
            errOk,
            errOk ? `\uC815\uC0C1 \uC170\uC774\uB354 \uC720\uC9C0 + \uB178\uB4DC ${badNode.id} \uC9C0\uBAA9` : "\uBCF5\uAD6C/\uB9E4\uD551 \uC2E4\uD328",
            "\uC720\uC9C0 + \uC624\uB958 \uB178\uB4DC \uC9C0\uBAA9"
          );
          this.app.loadPreset("dissolve");
          const elapsed = Math.round(performance.now() - t0);
          const allPass = checks.every((c) => c.pass);
          this._setProgress(100, allPass ? `\uBAA8\uB4E0 \uAC80\uC0AC \uD1B5\uACFC (${checks.length}/${checks.length} \xB7 ${elapsed}ms)` : `\uC77C\uBD80 \uAC80\uC0AC \uC2E4\uD328 (${elapsed}ms)`, allPass);
          window.__verify = {
            done: true,
            checks
          };
        }
        _mountModal() {
          if (this.modalEl) this.modalEl.remove();
          const el = document.createElement("div");
          el.className = "verify-overlay";
          el.innerHTML = `
      <div class="verify-card">
        <div class="verify-head">
          <div>
            <span class="mode-pill">VERIFY MODE</span>
            <h2>\uC790\uB3D9 \uAC80\uC99D \uB9AC\uD3EC\uD2B8 (<code>?verify=1</code>)</h2>
          </div>
          <button type="button" class="btn small" id="verify-close">\uB2EB\uACE0 \uC5D0\uB514\uD130 \uBCF4\uAE30</button>
        </div>
        <div class="verify-progress-wrap">
          <div class="verify-progress-bar"><div class="verify-progress-fill" style="width:0%"></div></div>
          <div class="verify-status">\uAC80\uC99D \uC900\uBE44 \uC911...</div>
        </div>
        <table class="verify-table">
          <thead>
            <tr>
              <th>\uAC80\uC0AC \uD56D\uBAA9</th>
              <th>\uACB0\uACFC</th>
              <th>\uCE21\uC815\uAC12</th>
              <th>\uAE30\uC900\uAC12</th>
            </tr>
          </thead>
          <tbody id="verify-tbody"></tbody>
        </table>
      </div>
    `;
          document.body.appendChild(el);
          this.modalEl = el;
          this.fillEl = el.querySelector(".verify-progress-fill");
          this.statusEl = el.querySelector(".verify-status");
          this.tbodyEl = el.querySelector("#verify-tbody");
          el.querySelector("#verify-close").onclick = () => el.remove();
        }
        _setProgress(pct, text, allPass = null) {
          if (!this.modalEl) return;
          this.fillEl.style.width = `${pct}%`;
          if (allPass === true) this.fillEl.style.background = "#10b981";
          if (allPass === false) this.fillEl.style.background = "#ef4444";
          this.statusEl.textContent = text;
        }
        _renderRows(checks) {
          if (!this.tbodyEl) return;
          this.tbodyEl.innerHTML = checks.map((c) => `
      <tr class="${c.pass ? "pass" : "fail"}">
        <td>${c.name}</td>
        <td><span class="badge ${c.pass ? "pass" : "fail"}">${c.pass ? "PASS" : "FAIL"}</span></td>
        <td class="mono">${c.measured}</td>
        <td class="mono">${c.expected}</td>
      </tr>
    `).join("");
        }
      };
    }
  });

  // out/src/main.js
  var require_main = __commonJS({
    "out/src/main.js"() {
      init_graph();
      init_compiler();
      init_nodes();
      init_presets();
      init_serialize();
      init_preview3d();
      init_nodeThumbnails();
      init_canvasView();
      init_searchPopup();
      init_inspector();
      init_codePanel();
      init_demoMode();
      init_stressMode();
      init_verifyMode();
      var PrismApp = class {
        constructor() {
          this.store = new GraphStore();
          this.lastCompile = null;
          this.lastErrors = [];
          this.toastTimer = null;
          this._initDOM();
          this._initModules();
          this._bindToolbar();
          this._bindSplitters();
          this._bindKeyboard();
          this._bindFileDrop();
          this._startLoop();
          this._bootFromURL();
        }
        _initDOM() {
          this.presetSel = document.getElementById("preset-select");
          this.graphCanvas = document.getElementById("graph-canvas");
          this.previewCanvas = document.getElementById("preview-canvas");
          this.leftDock = document.getElementById("left-dock");
          this.codeContainer = document.getElementById("code-panel");
          this.breadcrumbEl = document.getElementById("subgraph-breadcrumb");
          this.kbHudEl = document.getElementById("kb-connect-hud");
          this.errorBannerEl = document.getElementById("preview-error-banner");
          this.statusEl = document.getElementById("status-text");
          this.fpsMiniEl = document.getElementById("mini-fps");
          this.undoBtn = document.getElementById("btn-undo");
          this.redoBtn = document.getElementById("btn-redo");
          this.fileInput = document.getElementById("file-import-input");
          for (const p of PRESET_LIST) {
            const opt = document.createElement("option");
            opt.value = p.id;
            opt.textContent = p.name;
            this.presetSel.appendChild(opt);
          }
          const lightSel = document.getElementById("lighting-select");
          for (const [k, v] of Object.entries(LIGHTING_PRESETS)) {
            const opt = document.createElement("option");
            opt.value = k;
            opt.textContent = v.label;
            lightSel.appendChild(opt);
          }
          lightSel.addEventListener("change", () => {
            this.preview3d.lightingKey = lightSel.value;
          });
        }
        _initModules() {
          this.preview3d = new Preview3DRenderer(this.previewCanvas);
          this.thumbAtlas = new NodeThumbnailAtlas();
          this.searchPopup = new SearchPopup(document.body, (item, ctx) => {
            this._handleSearchSelect(item, ctx);
          });
          this.canvasView = new GraphCanvasView(this.graphCanvas, this.store, this.thumbAtlas, {
            onSelectionChange: () => this.onSelectionChange(),
            onOpenSearch: (ctx) => this.searchPopup.open(ctx),
            onWireDropEmpty: (wireCtx) => {
              this.searchPopup.open({
                worldX: wireCtx.worldX,
                worldY: wireCtx.worldY,
                clientX: wireCtx.clientX,
                clientY: wireCtx.clientY,
                wireFilter: wireCtx
              });
            },
            onStatus: (msg) => this.showStatus(msg),
            onKbConnectChange: (kb) => this._renderKbHud(kb)
          });
          this.inspector = new InspectorPanel(this.leftDock, this.store, {
            onAddNodeFromLibrary: (type) => this._spawnNodeAtCenter(type),
            onGroupSubgraph: () => this._groupSelection(),
            onWrapComment: () => this._wrapSelectionInComment(),
            onDuplicate: () => this._duplicateSelection(),
            onDeleteSelection: () => this._deleteSelection(),
            onEnterSubgraph: (sgId) => {
              this.store.enterSubgraph(sgId);
              this.canvasView.fitToView();
            }
          });
          this.codePanel = new CodePanel(this.codeContainer, {
            onLineClick: (nodeIds) => {
              this.canvasView.setCodeHighlights(nodeIds);
              if (nodeIds.length) {
                this.store.selectedNodeIds = new Set(nodeIds);
                this.store.selectedCommentId = null;
                this.inspector.onSelectionChanged();
                this.canvasView.focusNode(nodeIds[0]);
                const first = findNode(this.store.doc, nodeIds[0]);
                if (first) {
                  this.showStatus(`\uCF54\uB4DC \uC904 \u2192 \uB178\uB4DC \uAC15\uC870: ${first.label || NODE_DEF_MAP[first.type]?.title || first.type} (${first.id})`);
                }
              }
            },
            onToast: (msg) => this.showStatus(msg)
          });
          this.demoCtrl = new DemoController(this);
          this.stressCtrl = new StressController(this);
          this.verifyRunner = new VerifyRunner(this);
          this.store.onChange((detail) => {
            this._updateUndoButtons();
            this._renderBreadcrumbs();
            if (detail.structural) {
              this.recompile();
            }
            if (detail.reason === "undo" || detail.reason === "redo" || detail.reason === "load" || detail.reason === "scope") {
              this.inspector.render();
            }
          });
        }
        _handleSearchSelect(item, ctx) {
          const def = item.def;
          const wx = ctx.worldX ?? this.canvasView.pointerWorld.x;
          const wy = ctx.worldY ?? this.canvasView.pointerWorld.y;
          if (ctx.wireFilter) {
            const wf = ctx.wireFilter;
            const snap = this.store.snapshot();
            const spawnX = wf.dragKind === "output" ? wx : wx - 190;
            const spawnY = wy - 36;
            const newNode2 = this.store.addNode(def.type, spawnX, spawnY, {}, false);
            if (newNode2 && item.targetPortId) {
              if (wf.dragKind === "output") {
                this.store.connect(wf.nodeId, wf.portId, newNode2.id, item.targetPortId, false);
              } else {
                this.store.connect(newNode2.id, item.targetPortId, wf.nodeId, wf.portId, false);
              }
            }
            this.store.pushHistory(snap);
            if (newNode2) {
              this.store.selectedNodeIds = /* @__PURE__ */ new Set([newNode2.id]);
              this.onSelectionChange();
              this.showStatus(`${def.title} \uB178\uB4DC\uB97C \uCD94\uAC00\uD558\uACE0 \uC790\uB3D9 \uC5F0\uACB0\uD588\uC5B4\uC694.`);
            }
            return;
          }
          const newNode = this.store.addNode(def.type, wx - 90, wy - 30, {}, true);
          if (newNode) {
            this.store.selectedNodeIds = /* @__PURE__ */ new Set([newNode.id]);
            this.onSelectionChange();
            this.showStatus(`${def.title} \uB178\uB4DC\uB97C \uCD94\uAC00\uD588\uC5B4\uC694.`);
          }
        }
        _spawnNodeAtCenter(type) {
          const w = this.graphCanvas.clientWidth || 700;
          const h = this.graphCanvas.clientHeight || 500;
          const jitter = (Math.random() - 0.5) * 40;
          const world = this.canvasView.screenToWorld(w * 0.5 + jitter, h * 0.5 + jitter);
          const node = this.store.addNode(type, world.x - 95, world.y - 40, {}, true);
          if (node) {
            this.store.selectedNodeIds = /* @__PURE__ */ new Set([node.id]);
            this.onSelectionChange();
          }
        }
        onSelectionChange() {
          const ids = [...this.store.selectedNodeIds];
          this.canvasView.setCodeHighlights([]);
          this.codePanel.highlightNodes(ids);
          this.inspector.onSelectionChanged();
        }
        recompile() {
          const comp = compileGraph(this.store.doc);
          this.lastCompile = comp;
          const glRes = this.preview3d.updateShader(comp);
          this.lastErrors = glRes.errors || [];
          const errNodeIds = this.lastErrors.map((e) => e.nodeId).filter(Boolean);
          this.canvasView.setActiveNodes(comp.activeNodeIds);
          this.canvasView.setErrorNodes(errNodeIds);
          this.codePanel.update(comp, this.lastErrors);
          this.inspector.setErrors(this.lastErrors);
          this.thumbAtlas.invalidateAll();
          if (this.store.selectedNodeIds.size) {
            this.codePanel.highlightNodes([...this.store.selectedNodeIds]);
          }
          this._renderErrorBanner(glRes);
        }
        _renderErrorBanner(glRes) {
          if (glRes.ok) {
            this.errorBannerEl.classList.add("hidden");
            this.errorBannerEl.innerHTML = "";
            return;
          }
          this.errorBannerEl.classList.remove("hidden");
          const first = glRes.errors?.[0];
          const nodeChip = first?.nodeId ? `<button type="button" class="err-node-chip" data-nid="${first.nodeId}">\uBB38\uC81C \uB178\uB4DC \uC774\uB3D9 (${first.nodeId})</button>` : "";
          this.errorBannerEl.innerHTML = `
      <div class="err-row">
        <span class="err-badge">\uCEF4\uD30C\uC77C \uC624\uB958</span>
        <span class="err-kept">\uB9C8\uC9C0\uB9C9 \uC815\uC0C1 \uC170\uC774\uB354 \uC720\uC9C0 \uC911</span>
        ${nodeChip}
      </div>
      <div class="err-msg">${String(first?.message || glRes.rawLog || "GLSL \uCEF4\uD30C\uC77C\uC5D0 \uC2E4\uD328\uD588\uC5B4\uC694.").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}</div>
    `;
          const chip = this.errorBannerEl.querySelector(".err-node-chip");
          if (chip) {
            chip.onclick = () => {
              const nid = chip.dataset.nid;
              if (this.store.scopeId) this.store.exitSubgraph(0);
              this.store.selectedNodeIds = /* @__PURE__ */ new Set([nid]);
              this.onSelectionChange();
              this.canvasView.focusNode(nid);
            };
          }
        }
        loadPreset(id) {
          const p = PRESET_LIST.find((x) => x.id === id) || PRESET_LIST[0];
          if (this.demoCtrl.active) this.demoCtrl.stop();
          if (this.stressCtrl.active) this.stressCtrl.stop();
          this.store.loadDoc(p.create(), true);
          this.presetSel.value = p.id;
          if (p.defaultMesh) {
            this.preview3d.setMesh(p.defaultMesh);
            this.updateMeshButtons(p.defaultMesh);
          }
          this.canvasView.fitToView(64);
          this.showStatus(`\uC608\uC81C \uB85C\uB4DC: ${p.name} \u2014 ${p.desc}`);
        }
        updateMeshButtons(activeMesh) {
          document.querySelectorAll(".mesh-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.mesh === activeMesh);
          });
        }
        _bindToolbar() {
          this.presetSel.addEventListener("change", () => this.loadPreset(this.presetSel.value));
          document.getElementById("btn-add-node").onclick = () => {
            const rect = this.graphCanvas.getBoundingClientRect();
            const center = this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.45);
            this.searchPopup.open({
              worldX: center.x,
              worldY: center.y,
              clientX: rect.left + rect.width * 0.5 - 160,
              clientY: rect.top + 80
            });
          };
          document.getElementById("btn-layout").onclick = () => {
            this.store.autoLayout(true);
            this.canvasView.fitToView(64);
            this.showStatus("\uB178\uB4DC \uADF8\uB798\uD504\uB97C \uC790\uB3D9 \uC815\uB82C\uD588\uC5B4\uC694.");
          };
          document.getElementById("btn-subgraph").onclick = () => this._groupSelection();
          document.getElementById("btn-comment").onclick = () => this._wrapSelectionInComment();
          document.getElementById("btn-fit").onclick = () => this.canvasView.fitToView(64);
          this.undoBtn.onclick = () => {
            if (this.store.undo()) this.showStatus("\uC2E4\uD589 \uCDE8\uC18C (Undo)");
          };
          this.redoBtn.onclick = () => {
            if (this.store.redo()) this.showStatus("\uB2E4\uC2DC \uC2E4\uD589 (Redo)");
          };
          const btnPrev = document.getElementById("btn-node-previews");
          btnPrev.onclick = () => {
            this.canvasView.showNodePreviews = !this.canvasView.showNodePreviews;
            btnPrev.classList.toggle("active", this.canvasView.showNodePreviews);
          };
          const btnMap = document.getElementById("btn-minimap");
          btnMap.onclick = () => {
            this.canvasView.showMinimap = !this.canvasView.showMinimap;
            btnMap.classList.toggle("active", this.canvasView.showMinimap);
          };
          const btnLeft = document.getElementById("btn-toggle-left");
          btnLeft.onclick = () => {
            this.leftDock.classList.toggle("collapsed");
            btnLeft.classList.toggle("active", !this.leftDock.classList.contains("collapsed"));
          };
          document.getElementById("btn-save").onclick = () => {
            const json = serializeDocJSON(this.store.doc);
            const blob = new Blob([json], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            const safeName = (this.store.doc.name || "shader").replace(/[^a-zA-Z0-9가-힣_-]+/g, "_");
            a.href = url;
            a.download = `${safeName}.shadergraph.json`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1e3);
            this.showStatus("\uADF8\uB798\uD504\uB97C JSON \uD30C\uC77C\uB85C \uC800\uC7A5\uD588\uC5B4\uC694.");
          };
          document.getElementById("btn-load").onclick = () => this.fileInput.click();
          this.fileInput.addEventListener("change", async () => {
            const file = this.fileInput.files?.[0];
            if (!file) return;
            try {
              const text = await file.text();
              const doc = parseDocJSON(text);
              this.store.loadDoc(doc, true);
              this.canvasView.fitToView(64);
              this.showStatus(`\uD30C\uC77C\uC744 \uBD88\uB7EC\uC654\uC5B4\uC694: ${file.name}`);
            } catch (err) {
              this.showStatus(`\uBD88\uB7EC\uC624\uAE30 \uC2E4\uD328: ${err.message}`, true);
            }
            this.fileInput.value = "";
          });
          document.getElementById("btn-share").onclick = () => this._openShareModal();
          document.getElementById("btn-help").onclick = () => this._openHelpModal();
          document.querySelectorAll(".mesh-btn").forEach((btn) => {
            btn.onclick = () => {
              this.preview3d.setMesh(btn.dataset.mesh);
              this.updateMeshButtons(btn.dataset.mesh);
            };
          });
          const rotBtn = document.getElementById("btn-autorotate");
          rotBtn.onclick = () => {
            this.preview3d.autoRotate = !this.preview3d.autoRotate;
            rotBtn.classList.toggle("active", this.preview3d.autoRotate);
          };
          const bloomBtn = document.getElementById("btn-bloom");
          bloomBtn.onclick = () => {
            this.preview3d.bloomEnabled = !this.preview3d.bloomEnabled;
            bloomBtn.classList.toggle("active", this.preview3d.bloomEnabled);
          };
          const wireBtn = document.getElementById("btn-wireframe");
          wireBtn.onclick = () => {
            this.preview3d.wireframe = !this.preview3d.wireframe;
            wireBtn.classList.toggle("active", this.preview3d.wireframe);
          };
          const pauseBtn = document.getElementById("btn-pause-time");
          pauseBtn.onclick = () => {
            this.preview3d.paused = !this.preview3d.paused;
            pauseBtn.textContent = this.preview3d.paused ? "\u25B6" : "\u23F8";
            pauseBtn.classList.toggle("active", this.preview3d.paused);
          };
          document.getElementById("btn-reset-cam").onclick = () => this.preview3d.resetCamera();
        }
        _groupSelection() {
          if (this.store.selectedNodeIds.size < 1) {
            this.showStatus("\uC11C\uBE0C\uADF8\uB798\uD504\uB85C \uBB36\uC744 \uB178\uB4DC\uB97C \uBA3C\uC800 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694 (\uB4DC\uB798\uADF8 \uBC15\uC2A4 \uC120\uD0DD \uAC00\uB2A5).");
            return;
          }
          const sg = this.store.groupIntoSubgraph();
          if (sg) {
            this.onSelectionChange();
            this.showStatus(`\uC11C\uBE0C\uADF8\uB798\uD504(${sg.params.name})\uB97C \uB9CC\uB4E4\uC5C8\uC5B4\uC694. \uB354\uBE14\uD074\uB9AD\uD558\uBA74 \uB0B4\uBD80\uB97C \uD3B8\uC9D1\uD560 \uC218 \uC788\uC5B4\uC694.`);
          }
        }
        _wrapSelectionInComment() {
          const scope = this.store.scope;
          const sel = [...this.store.selectedNodeIds].map((id) => findNode(scope, id)).filter(Boolean);
          if (sel.length) {
            this.canvasView.rebuildLayouts();
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const n of sel) {
              const r = this.canvasView.layoutMap.get(n.id);
              minX = Math.min(minX, r.x);
              minY = Math.min(minY, r.y);
              maxX = Math.max(maxX, r.x + r.w);
              maxY = Math.max(maxY, r.y + r.h);
            }
            this.store.addComment(minX - 28, minY - 46, maxX - minX + 56, maxY - minY + 74, "\uC0C8 \uADF8\uB8F9 \uCF54\uBA58\uD2B8", "#3b82f6", true);
          } else {
            const rect = this.graphCanvas.getBoundingClientRect();
            const c = this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.5);
            this.store.addComment(c.x - 160, c.y - 110, 320, 220, "\uC0C8 \uCF54\uBA58\uD2B8", "#3b82f6", true);
          }
          this.inspector.onSelectionChanged();
        }
        _duplicateSelection() {
          if (this.store.copySelection()) {
            const created = this.store.pasteClipboard(36, 36, true);
            if (created.length) {
              this.onSelectionChange();
              this.showStatus(`${created.length}\uAC1C \uB178\uB4DC\uB97C \uBCF5\uC81C\uD588\uC5B4\uC694.`);
            }
          }
        }
        _deleteSelection() {
          if (this.store.selectedCommentId) {
            this.store.removeComment(this.store.selectedCommentId, true);
            this.onSelectionChange();
            return;
          }
          if (this.store.selectedEdgeId) {
            this.store.disconnectEdge(this.store.selectedEdgeId, true);
            return;
          }
          if (this.store.selectedNodeIds.size) {
            if (this.store.removeNodes(this.store.selectedNodeIds, true)) {
              this.onSelectionChange();
            } else {
              this.showStatus("\uCD5C\uC885 \uCD9C\uB825(Output) \uB178\uB4DC\uB294 \uC0AD\uC81C\uD560 \uC218 \uC5C6\uC5B4\uC694.");
            }
          }
        }
        _updateUndoButtons() {
          this.undoBtn.disabled = !this.store.canUndo();
          this.redoBtn.disabled = !this.store.canRedo();
          this.undoBtn.title = `\uC2E4\uD589 \uCDE8\uC18C (\u2318Z) \u2014 \uAE30\uB85D ${this.store.undoStack.length}\uB2E8\uACC4`;
          this.redoBtn.title = `\uB2E4\uC2DC \uC2E4\uD589 (\u2318\u21E7Z) \u2014 \uBCF5\uC6D0 ${this.store.redoStack.length}\uB2E8\uACC4`;
          document.getElementById("undo-count").textContent = this.store.undoStack.length;
        }
        _renderBreadcrumbs() {
          if (!this.store.scopeStack.length) {
            this.breadcrumbEl.classList.add("hidden");
            this.breadcrumbEl.innerHTML = "";
            return;
          }
          this.breadcrumbEl.classList.remove("hidden");
          let html = `<button type="button" class="crumb-btn" data-depth="0">\uBA54\uC778 \uADF8\uB798\uD504</button>`;
          this.store.scopeStack.forEach((sgId, i) => {
            const sg = this.store.doc.subgraphs?.[sgId];
            html += `<span class="crumb-sep">/</span><button type="button" class="crumb-btn${i === this.store.scopeStack.length - 1 ? " active" : ""}" data-depth="${i + 1}">${sg?.name || sgId}</button>`;
          });
          html += `<button type="button" class="btn tiny primary" id="crumb-back">\u2190 \uC0C1\uC704 \uADF8\uB798\uD504</button>`;
          this.breadcrumbEl.innerHTML = html;
          this.breadcrumbEl.querySelectorAll(".crumb-btn").forEach((btn) => {
            btn.onclick = () => {
              this.store.exitSubgraph(parseInt(btn.dataset.depth, 10));
              this.canvasView.fitToView();
            };
          });
          this.breadcrumbEl.querySelector("#crumb-back").onclick = () => {
            this.store.exitSubgraph();
            this.canvasView.fitToView();
          };
        }
        _renderKbHud(kb) {
          if (!kb) {
            this.kbHudEl.classList.add("hidden");
            return;
          }
          this.kbHudEl.classList.remove("hidden");
          const cand = kb.candidates[kb.idx];
          const targetTxt = cand ? `\uB300\uC0C1 (${kb.idx + 1}/${kb.candidates.length}): <strong>${cand.nodeTitle}.${cand.portName}</strong>` : `\uD638\uD658 \uD3EC\uD2B8\uAC00 \uC5C6\uC5B4\uC694 \u2014 [Space]\uB85C \uC0C8 \uB178\uB4DC\uB97C \uCD94\uAC00\uD574 \uBC14\uB85C \uC5F0\uACB0\uD558\uC138\uC694`;
          this.kbHudEl.innerHTML = `
      <span class="kb-pill">\uD0A4\uBCF4\uB4DC \uC5F0\uACB0 \uBAA8\uB4DC</span>
      <span>${targetTxt}</span>
      <span class="kb-keys">Tab/\u2191\u2193 \uB300\uC0C1 \uBCC0\uACBD \xB7 Enter \uC5F0\uACB0 \xB7 Space \uC0C8 \uB178\uB4DC \xB7 Esc \uCDE8\uC18C</span>
    `;
        }
        _bindKeyboard() {
          window.addEventListener("keydown", (e) => {
            const tag = document.activeElement?.tagName;
            const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
            if (this.searchPopup.isOpen) return;
            const mod = e.metaKey || e.ctrlKey;
            if (!typing && mod && e.key.toLowerCase() === "z") {
              e.preventDefault();
              if (e.shiftKey) {
                if (this.store.redo()) this.showStatus("\uB2E4\uC2DC \uC2E4\uD589 (Redo)");
              } else {
                if (this.store.undo()) this.showStatus("\uC2E4\uD589 \uCDE8\uC18C (Undo)");
              }
              return;
            }
            if (!typing && mod && e.key.toLowerCase() === "y") {
              e.preventDefault();
              if (this.store.redo()) this.showStatus("\uB2E4\uC2DC \uC2E4\uD589 (Redo)");
              return;
            }
            if (typing) return;
            if (this.canvasView.kbConnect) {
              if (e.key === "Escape") {
                e.preventDefault();
                this.canvasView.cancelKeyboardConnect();
                return;
              }
              if (e.key === "Enter") {
                e.preventDefault();
                this.canvasView.commitKeyboardConnect();
                return;
              }
              if (e.key === "Tab" || e.key === "ArrowDown" || e.key === "ArrowRight") {
                e.preventDefault();
                this.canvasView.stepKeyboardConnect(e.shiftKey ? -1 : 1);
                return;
              }
              if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                e.preventDefault();
                this.canvasView.stepKeyboardConnect(-1);
                return;
              }
              if (e.key === " ") {
                e.preventDefault();
                const src = this.canvasView.kbConnect.source;
                const srcNode = findNode(this.store.scope, src.nodeId);
                this.canvasView.cancelKeyboardConnect();
                const wx = (srcNode?.x ?? 0) + (src.side === "out" ? 250 : -250);
                const wy = srcNode?.y ?? 0;
                const sc = this.canvasView.worldToScreen(wx, wy);
                const rect = this.graphCanvas.getBoundingClientRect();
                this.searchPopup.open({
                  worldX: wx,
                  worldY: wy,
                  clientX: rect.left + sc.x,
                  clientY: rect.top + sc.y,
                  wireFilter: {
                    dragKind: src.side === "out" ? "output" : "input",
                    nodeId: src.nodeId,
                    portId: src.portId,
                    portType: src.portType,
                    portDef: src.portDef
                  }
                });
                return;
              }
            }
            if (e.key === " ") {
              if (!e.repeat) {
                this.canvasView.spaceDown = true;
                this._spacePressedAt = performance.now();
              }
              e.preventDefault();
              return;
            }
            if (e.key === "Tab") {
              e.preventDefault();
              const rect = this.graphCanvas.getBoundingClientRect();
              const selId = [...this.store.selectedNodeIds][0];
              const selNode = selId ? findNode(this.store.scope, selId) : null;
              const wx = selNode ? selNode.x + 240 : this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.45).x;
              const wy = selNode ? selNode.y : this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.45).y;
              const sc = this.canvasView.worldToScreen(wx, wy);
              this.searchPopup.open({ worldX: wx, worldY: wy, clientX: rect.left + sc.x, clientY: rect.top + sc.y });
              return;
            }
            if (mod && e.key.toLowerCase() === "a") {
              e.preventDefault();
              this.store.selectedNodeIds = new Set(this.store.scope.nodes.map((n) => n.id));
              this.onSelectionChange();
              return;
            }
            if (mod && e.key.toLowerCase() === "c") {
              e.preventDefault();
              if (this.store.copySelection()) this.showStatus("\uC120\uD0DD \uB178\uB4DC\uB97C \uBCF5\uC0AC\uD588\uC5B4\uC694.");
              return;
            }
            if (mod && e.key.toLowerCase() === "v") {
              e.preventDefault();
              const created = this.store.pasteClipboard(44, 44, true);
              if (created.length) {
                this.onSelectionChange();
                this.showStatus(`${created.length}\uAC1C \uB178\uB4DC\uB97C \uBD99\uC5EC\uB123\uC5C8\uC5B4\uC694.`);
              }
              return;
            }
            if (mod && e.key.toLowerCase() === "d") {
              e.preventDefault();
              this._duplicateSelection();
              return;
            }
            if (mod && e.key.toLowerCase() === "g") {
              e.preventDefault();
              this._groupSelection();
              return;
            }
            if (e.key === "Delete" || e.key === "Backspace") {
              e.preventDefault();
              if (this.store.focusedPort) {
                if (this.store.disconnectPort(this.store.focusedPort.nodeId, this.store.focusedPort.side, this.store.focusedPort.portId)) {
                  this.showStatus("\uD3EC\uCEE4\uC2A4\uB41C \uD3EC\uD2B8\uC758 \uC5F0\uACB0\uC744 \uB04A\uC5C8\uC5B4\uC694.");
                }
                return;
              }
              this._deleteSelection();
              return;
            }
            if (e.key === "Escape") {
              if (this.store.focusedPort) {
                this.store.focusedPort = null;
              } else if (this.store.scopeStack.length) {
                this.store.exitSubgraph();
                this.canvasView.fitToView();
              } else {
                this.store.selectedNodeIds.clear();
                this.store.selectedCommentId = null;
                this.onSelectionChange();
              }
              return;
            }
            const k = e.key.toLowerCase();
            if (k === "i") {
              e.preventDefault();
              this.canvasView.focusNextPort("in");
              return;
            }
            if (k === "o") {
              e.preventDefault();
              this.canvasView.focusNextPort("out");
              return;
            }
            if (k === "k") {
              e.preventDefault();
              this.canvasView.startKeyboardConnect();
              return;
            }
            if (e.key === "Enter") {
              if (this.store.focusedPort) {
                e.preventDefault();
                this.canvasView.startKeyboardConnect();
                return;
              }
              const singleId = this.store.selectedNodeIds.size === 1 ? [...this.store.selectedNodeIds][0] : null;
              const singleNode = singleId ? findNode(this.store.scope, singleId) : null;
              if (singleNode?.type === "Subgraph") {
                e.preventDefault();
                this.store.enterSubgraph(singleNode.params.subgraphId);
                this.canvasView.fitToView();
                return;
              }
            }
            if (e.key === "," || e.key === "[") {
              e.preventDefault();
              this.canvasView.cycleSelectedNode(-1);
              return;
            }
            if (e.key === "." || e.key === "]") {
              e.preventDefault();
              this.canvasView.cycleSelectedNode(1);
              return;
            }
            if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              const dx = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              const dy = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
              if (e.altKey || !this.store.selectedNodeIds.size) {
                this.canvasView.navigateSpatial(dx, dy);
              } else {
                const step = e.shiftKey ? 60 : 20;
                const deltas = [];
                for (const id of this.store.selectedNodeIds) {
                  const n = findNode(this.store.scope, id);
                  if (n) deltas.push([id, { x: n.x + dx * step, y: n.y + dy * step }]);
                }
                this.store.moveNodes(deltas, true);
              }
              return;
            }
            if (k === "f") {
              e.preventDefault();
              this.canvasView.fitToView(64);
              return;
            }
            if (k === "l") {
              e.preventDefault();
              this.store.autoLayout(true);
              this.canvasView.fitToView(64);
              this.showStatus("\uC790\uB3D9 \uC815\uB82C \uC644\uB8CC");
              return;
            }
            if (k === "c") {
              e.preventDefault();
              this._wrapSelectionInComment();
              return;
            }
            if (k === "m") {
              e.preventDefault();
              this.canvasView.showMinimap = !this.canvasView.showMinimap;
              document.getElementById("btn-minimap").classList.toggle("active", this.canvasView.showMinimap);
              return;
            }
            if (e.key === "?") {
              e.preventDefault();
              this._openHelpModal();
              return;
            }
          });
          window.addEventListener("keyup", (e) => {
            if (e.key === " ") {
              const quickTap = performance.now() - (this._spacePressedAt || 0) < 220 && this.canvasView.dragState?.type !== "pan";
              this.canvasView.spaceDown = false;
              const tag = document.activeElement?.tagName;
              if (quickTap && tag !== "INPUT" && tag !== "TEXTAREA" && !this.searchPopup.isOpen && !this.canvasView.kbConnect) {
                const rect = this.graphCanvas.getBoundingClientRect();
                const wx = this.canvasView.pointerWorld.x || this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.5).x;
                const wy = this.canvasView.pointerWorld.y || this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.5).y;
                const sx = this.canvasView.pointerScreen.x || rect.width * 0.5;
                const sy = this.canvasView.pointerScreen.y || rect.height * 0.45;
                this.searchPopup.open({ worldX: wx, worldY: wy, clientX: rect.left + sx, clientY: rect.top + sy });
              }
            }
          });
        }
        _bindSplitters() {
          const vSplit = document.getElementById("splitter-right");
          const rightDock = document.getElementById("right-dock");
          vSplit.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            const startX = e.clientX;
            const startW = rightDock.getBoundingClientRect().width;
            const move = (ev) => {
              const nextW = Math.max(320, Math.min(window.innerWidth * 0.62, startW - (ev.clientX - startX)));
              rightDock.style.width = `${nextW}px`;
            };
            const up = () => {
              window.removeEventListener("pointermove", move);
              window.removeEventListener("pointerup", up);
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up);
          });
          const hSplit = document.getElementById("splitter-preview");
          const previewPane = document.getElementById("preview-pane");
          hSplit.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            const startY = e.clientY;
            const startH = previewPane.getBoundingClientRect().height;
            const move = (ev) => {
              const parentH = rightDock.getBoundingClientRect().height;
              const nextH = Math.max(180, Math.min(parentH - 160, startH + (ev.clientY - startY)));
              previewPane.style.height = `${nextH}px`;
              previewPane.style.flex = "none";
            };
            const up = () => {
              window.removeEventListener("pointermove", move);
              window.removeEventListener("pointerup", up);
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up);
          });
        }
        _bindFileDrop() {
          window.addEventListener("dragover", (e) => e.preventDefault());
          window.addEventListener("drop", async (e) => {
            e.preventDefault();
            const file = e.dataTransfer?.files?.[0];
            if (!file || !file.name.endsWith(".json")) return;
            try {
              const doc = parseDocJSON(await file.text());
              this.store.loadDoc(doc, true);
              this.canvasView.fitToView(64);
              this.showStatus(`\uB4DC\uB798\uADF8\uD55C \uADF8\uB798\uD504 \uD30C\uC77C\uC744 \uBD88\uB7EC\uC654\uC5B4\uC694: ${file.name}`);
            } catch (err) {
              this.showStatus(`\uD30C\uC77C \uB85C\uB4DC \uC624\uB958: ${err.message}`, true);
            }
          });
        }
        _openShareModal() {
          const shareStr = encodeShareString(this.store.doc);
          const modal = document.createElement("div");
          modal.className = "modal-backdrop";
          modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-head">
          <h3>\uC9E7\uC740 \uBB38\uC790\uC5F4\uB85C \uADF8\uB798\uD504 \uACF5\uC720</h3>
          <button type="button" class="btn-icon" id="m-close">\xD7</button>
        </div>
        <div class="modal-body">
          <label class="m-lbl">\uD604\uC7AC \uADF8\uB798\uD504 \uACF5\uC720 \uCF54\uB4DC (${shareStr.length}\uC790 \xB7 \uBB34\uC190\uC2E4 \uC555\uCD95)</label>
          <textarea class="m-textarea mono" id="share-out" readonly rows="4">${shareStr}</textarea>
          <div class="m-row">
            <button type="button" class="btn primary small" id="share-copy">\uBB38\uC790\uC5F4 \uBCF5\uC0AC</button>
            <button type="button" class="btn small" id="share-hash">URL \uD574\uC2DC\uC5D0 \uBC18\uC601</button>
          </div>
          <hr class="m-div" />
          <label class="m-lbl">\uACF5\uC720 \uBB38\uC790\uC5F4 \uBD88\uB7EC\uC624\uAE30 (SG1:...)</label>
          <textarea class="m-textarea mono" id="share-in" rows="3" placeholder="SG1:... \uB85C \uC2DC\uC791\uD558\uB294 \uACF5\uC720 \uBB38\uC790\uC5F4\uC744 \uBD99\uC5EC\uB123\uC73C\uC138\uC694"></textarea>
          <div class="m-row">
            <button type="button" class="btn primary small" id="share-import">\uBD88\uB7EC\uC624\uAE30</button>
            <span class="m-err" id="share-err"></span>
          </div>
        </div>
      </div>
    `;
          document.body.appendChild(modal);
          const close = () => modal.remove();
          modal.querySelector("#m-close").onclick = close;
          modal.addEventListener("pointerdown", (e) => {
            if (e.target === modal) close();
          });
          modal.querySelector("#share-copy").onclick = async () => {
            try {
              await navigator.clipboard.writeText(shareStr);
              this.showStatus("\uACF5\uC720 \uBB38\uC790\uC5F4\uC744 \uD074\uB9BD\uBCF4\uB4DC\uC5D0 \uBCF5\uC0AC\uD588\uC5B4\uC694.");
            } catch {
              modal.querySelector("#share-out").select();
            }
          };
          modal.querySelector("#share-hash").onclick = () => {
            window.location.hash = `g=${shareStr}`;
            this.showStatus("\uD604\uC7AC \uD398\uC774\uC9C0 \uC8FC\uC18C(#g=...)\uC5D0 \uADF8\uB798\uD504\uB97C \uAE30\uB85D\uD588\uC5B4\uC694.");
          };
          modal.querySelector("#share-import").onclick = () => {
            const val = modal.querySelector("#share-in").value;
            try {
              const doc = decodeShareString(val);
              this.store.loadDoc(doc, true);
              this.canvasView.fitToView(64);
              this.showStatus(`\uACF5\uC720 \uBB38\uC790\uC5F4\uC5D0\uC11C \uADF8\uB798\uD504(${doc.name})\uB97C \uBD88\uB7EC\uC654\uC5B4\uC694.`);
              close();
            } catch (err) {
              modal.querySelector("#share-err").textContent = err.message;
            }
          };
        }
        _openHelpModal() {
          const modal = document.createElement("div");
          modal.className = "modal-backdrop";
          modal.innerHTML = `
      <div class="modal-card wide">
        <div class="modal-head">
          <h3>\uB2E8\uCD95\uD0A4 & \uB9C8\uC6B0\uC2A4 \uC5C6\uC774 \uD0A4\uBCF4\uB4DC\uB9CC\uC73C\uB85C \uC791\uC5C5\uD558\uAE30</h3>
          <button type="button" class="btn-icon" id="m-close">\xD7</button>
        </div>
        <div class="modal-body help-grid">
          <div>
            <h4>\uCE94\uBC84\uC2A4 & \uD3B8\uC9D1</h4>
            <ul>
              <li><kbd>Space</kbd> / <kbd>Tab</kbd> / \uB354\uBE14\uD074\uB9AD \u2014 \uBE60\uB978 \uB178\uB4DC \uAC80\uC0C9</li>
              <li><kbd>Space</kbd> + \uB4DC\uB798\uADF8 / \uC6B0\uD074\uB9AD \uB4DC\uB798\uADF8 \u2014 \uD654\uBA74 \uC774\uB3D9 (Pan)</li>
              <li>\uD720 \uC2A4\uD06C\uB864 \u2014 \uCEE4\uC11C \uC911\uC2EC \uD655\uB300/\uCD95\uC18C \xB7 <kbd>F</kbd> \u2014 \uC804\uCCB4 \uB9DE\uCD94\uAE30</li>
              <li>\uBE48 \uACF5\uAC04 \uB4DC\uB798\uADF8 \u2014 \uBC15\uC2A4 \uC120\uD0DD \xB7 <kbd>Shift</kbd> \uCD94\uAC00 \uC120\uD0DD</li>
              <li><kbd>\u2318/Ctrl</kbd>+<kbd>C</kbd>/<kbd>V</kbd>/<kbd>D</kbd> \u2014 \uBCF5\uC0AC / \uBD99\uC5EC\uB123\uAE30 / \uBCF5\uC81C</li>
              <li><kbd>\u2318/Ctrl</kbd>+<kbd>Z</kbd> / <kbd>\u21E7Z</kbd> \u2014 300\uB2E8\uACC4 \uC2E4\uD589 \uCDE8\uC18C / \uB2E4\uC2DC \uC2E4\uD589</li>
              <li><kbd>C</kbd> \u2014 \uC120\uD0DD \uB178\uB4DC\uB97C \uCF54\uBA58\uD2B8 \uC0C1\uC790\uB85C \uAC10\uC2F8\uAE30</li>
              <li><kbd>\u2318/Ctrl</kbd>+<kbd>G</kbd> \u2014 \uC11C\uBE0C\uADF8\uB798\uD504\uB85C \uBB36\uAE30 (\uB354\uBE14\uD074\uB9AD\uC73C\uB85C \uC9C4\uC785)</li>
              <li><kbd>L</kbd> \u2014 \uC790\uB3D9 \uC815\uB82C \xB7 <kbd>M</kbd> \u2014 \uBBF8\uB2C8\uB9F5 \uD1A0\uAE00</li>
            </ul>
          </div>
          <div>
            <h4>\uC2A4\uB9C8\uD2B8 \uC5F0\uACB0 & 100% \uD0A4\uBCF4\uB4DC \uC6CC\uD06C\uD50C\uB85C</h4>
            <ul>
              <li><strong>\uBE48 \uACF3\uC5D0 \uC120 \uB193\uAE30</strong> \u2014 \uD0C0\uC785 \uD638\uD658 \uB178\uB4DC\uB9CC \uAC78\uB7EC\uC9C4 \uAC80\uC0C9\uCC3D \uC624\uD508</li>
              <li><strong>\uC120 \uC704\uC5D0 \uB178\uB4DC \uB5A8\uAD6C\uAE30</strong> \u2014 \uC5F0\uACB0\uC120 \uC0AC\uC774\uC5D0 \uC790\uB3D9 \uB07C\uC6CC\uB123\uAE30</li>
              <li><kbd>Alt</kbd>+\uD3EC\uD2B8 \uD074\uB9AD \u2014 \uD574\uB2F9 \uD3EC\uD2B8 \uC5F0\uACB0 \uB04A\uAE30</li>
              <li><kbd>,</kbd> / <kbd>.</kbd> \uB610\uB294 <kbd>Alt</kbd>+<kbd>\uBC29\uD5A5\uD0A4</kbd> \u2014 \uB178\uB4DC \uD3EC\uCEE4\uC2A4 \uC774\uB3D9</li>
              <li><kbd>\uBC29\uD5A5\uD0A4</kbd> / <kbd>Shift</kbd>+<kbd>\uBC29\uD5A5\uD0A4</kbd> \u2014 \uC120\uD0DD \uB178\uB4DC \uBBF8\uC138 \uC774\uB3D9</li>
              <li><kbd>I</kbd> / <kbd>O</kbd> \u2014 \uC120\uD0DD \uB178\uB4DC\uC758 \uC785\uB825 / \uCD9C\uB825 \uD3EC\uD2B8 \uD3EC\uCEE4\uC2A4</li>
              <li><kbd>K</kbd> \uB610\uB294 <kbd>Enter</kbd> \u2014 <strong>\uD0A4\uBCF4\uB4DC \uC5F0\uACB0 \uBAA8\uB4DC</strong> \uC2DC\uC791</li>
              <li>\uC5F0\uACB0 \uBAA8\uB4DC\uC5D0\uC11C <kbd>Tab</kbd>/<kbd>\u2191\u2193</kbd> \uB300\uC0C1 \uC804\uD658 \xB7 <kbd>Enter</kbd> \uC5F0\uACB0 \xB7 <kbd>Space</kbd> \uC0C8 \uB178\uB4DC \uC0DD\uC131 \uD6C4 \uC5F0\uACB0</li>
            </ul>
          </div>
        </div>
      </div>
    `;
          document.body.appendChild(modal);
          const close = () => modal.remove();
          modal.querySelector("#m-close").onclick = close;
          modal.addEventListener("pointerdown", (e) => {
            if (e.target === modal) close();
          });
        }
        showStatus(msg, isError = false) {
          this.statusEl.textContent = msg;
          this.statusEl.classList.toggle("err", !!isError);
          clearTimeout(this.toastTimer);
          this.toastTimer = setTimeout(() => {
            this.statusEl.classList.remove("err");
          }, 4e3);
        }
        _startLoop() {
          let last = performance.now();
          let fpsAccum = 0;
          let fpsFrames = 0;
          const frame = (now) => {
            const rawMs = now - last;
            last = now;
            const dt = Math.min(0.05, Math.max(1e-3, rawMs / 1e3));
            if (this.demoCtrl.active) this.demoCtrl.update(dt);
            this.preview3d.render(dt);
            this.canvasView.render(this.preview3d.time, dt);
            if (this.stressCtrl.active) this.stressCtrl.recordFrame(rawMs, now);
            fpsAccum += rawMs;
            fpsFrames++;
            if (fpsAccum >= 350) {
              const avg = fpsAccum / fpsFrames;
              const fps = 1e3 / Math.max(1, avg);
              this.fpsMiniEl.textContent = `${Math.round(fps)} fps \xB7 ${avg.toFixed(1)}ms`;
              fpsAccum = 0;
              fpsFrames = 0;
            }
            requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        }
        _bootFromURL() {
          const params = new URLSearchParams(window.location.search);
          const hash = window.location.hash || "";
          if (params.get("verify") === "1") {
            this.loadPreset("dissolve");
            this.verifyRunner.run();
            return;
          }
          if (params.get("demo") === "1") {
            this.demoCtrl.start();
            return;
          }
          if (params.get("stress") === "1") {
            this.stressCtrl.start();
            return;
          }
          if (hash.startsWith("#g=")) {
            try {
              const doc = decodeShareString(hash.slice(3));
              this.store.loadDoc(doc, true);
              this.canvasView.fitToView(64);
              this.showStatus(`\uACF5\uC720 \uB9C1\uD06C\uC5D0\uC11C \uADF8\uB798\uD504(${doc.name})\uB97C \uBD88\uB7EC\uC654\uC5B4\uC694.`);
              return;
            } catch {
            }
          }
          this.loadPreset("water");
        }
      };
      window.addEventListener("DOMContentLoaded", () => {
        window.__prismApp = new PrismApp();
      });
    }
  });
  require_main();
})();
