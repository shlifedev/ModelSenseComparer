// Pure synchronous Rules Engine for AETHER CIRCUIT.
// STRICT PURITY: Zero timers, zero animations, zero DOM/window/Date/Math.random references.
// Given (state, input), synchronously computes the complete chain outcome and causal DAG event list.

import {
  bn,
  bnZero,
  bnOne,
  bnAdd,
  bnMul,
  bnScale,
  bnPow,
  bnLog10,
  bnGte,
  bnMax,
  bnClone,
  bnCanonicalKey,
} from './bignum.js';
import { randInt, randPick, randShuffle } from './rng.js';
import {
  GRID_SIZE,
  CELL_COUNT,
  MAX_ROUNDS,
  TURNS_PER_ROUND,
  MAX_MODULES,
  MAX_NODE_LEVEL,
  DIRS,
  DIAG_DIRS,
  ROUND_TARGETS,
  NODE_DEFS,
  MODULE_DEFS,
  ALL_NODE_IDS,
  ALL_MODULE_IDS,
  cellToRC,
  rcToCell,
  stepInDir,
  manhattan,
} from './catalog.js';

const MAX_PULSE_EVENTS = 78; // Main chain cap; leaves dedicated headroom for finale modules + climax
const MAX_EXP_CAP = 9.5;     // Keeps late-game peak squarely in the iconic 1e30..1e60 cosmic range

export function cloneNode(node) {
  if (!node) return null;
  return {
    type: node.type,
    level: node.level,
    dir: node.dir,
    permBonus: node.permBonus || 0,
    overclock: node.overclock || 0,
  };
}

export function cloneState(state) {
  return {
    seed: state.seed,
    rngState: state.rngState,
    mode: state.mode,
    phase: state.phase,
    round: state.round,
    turnsLeft: state.turnsLeft,
    roundScore: bnClone(state.roundScore),
    targetScore: bnClone(state.targetScore),
    bestChain: state.bestChain,
    peakScore: bnClone(state.peakScore),
    shards: state.shards,
    board: state.board.map(cloneNode),
    modules: state.modules.slice(),
    forge: state.forge
      ? {
          blueprintPicked: state.forge.blueprintPicked,
          blueprints: state.forge.blueprints.map((b) => ({ ...b })),
          shopOffers: state.forge.shopOffers.map((o) => ({ ...o })),
          rerollCost: state.forge.rerollCost,
        }
      : null,
    turnCount: state.turnCount,
    demoTriggerCell: state.demoTriggerCell !== undefined ? state.demoTriggerCell : null,
  };
}

export function stateCanonicalHash(state) {
  const parts = [
    `p:${state.phase}`,
    `r:${state.round}`,
    `t:${state.turnsLeft}`,
    `tc:${state.turnCount}`,
    `rs:${bnCanonicalKey(state.roundScore)}`,
    `ts:${bnCanonicalKey(state.targetScore)}`,
    `ps:${bnCanonicalKey(state.peakScore)}`,
    `bc:${state.bestChain}`,
    `sh:${state.shards}`,
    `rng:${state.rngState}`,
    `m:${state.modules.join(',')}`,
    'b:' +
      state.board
        .map((n, i) =>
          n ? `${i}:${n.type}:${n.level}:${n.dir}:${n.permBonus}:${n.overclock}` : ''
        )
        .filter(Boolean)
        .join('|'),
  ];
  return parts.join(';');
}

export function makeNode(type, level = 1, dir = 1, permBonus = 0, overclock = 0) {
  return { type, level, dir: ((dir % 4) + 4) % 4, permBonus, overclock };
}

export function createInitialState(seed = 20261224) {
  const board = new Array(CELL_COUNT).fill(null);
  // Crafted starter circuit on the 5x5 lattice:
  // Round 1 target = 350. Good ignitions score crisp 3-digit numbers (~360-780) with a real parallel split!
  // Layout:
  //   .  .  .  .  .
  //   .  SC PS FL .
  //   .  AC MV .  .
  //   .  .  .  .  .
  board[rcToCell(1, 1)] = makeNode('spark_core', 1, 1);      // East & South -> Prism + Accumulator
  board[rcToCell(1, 2)] = makeNode('prism_splitter', 1, 1);  // Splits North & South -> Mineral Vein
  board[rcToCell(2, 1)] = makeNode('accumulator', 1, 1);     // East -> Mineral Vein
  board[rcToCell(2, 2)] = makeNode('mineral_vein', 1, 1);    // East -> Flux Lens
  board[rcToCell(2, 3)] = makeNode('flux_lens', 1, 0);       // North (clean 3-digit Round 1!)

  return {
    seed,
    rngState: (seed >>> 0) || 1,
    mode: 'run',
    phase: 'play',
    round: 1,
    turnsLeft: TURNS_PER_ROUND,
    roundScore: bnZero(),
    targetScore: bnClone(ROUND_TARGETS[0]),
    bestChain: 0,
    peakScore: bnZero(),
    shards: 30,
    board,
    modules: ['overdrive_cap'],
    forge: null,
    turnCount: 0,
    demoTriggerCell: null,
  };
}

// Showcase state for ?demo=1:
// 100% valid Round 10 board featuring ALL 18 distinct Node types + 6 Modules (24 effects total!),
// engineered so clicking the glowing origin node (cell 12) triggers a 75+ step DAG cascade
// with 21+ distinct effects firing and score surging past 1.00e30 in one single input.
export function createDemoState(seed = 9001) {
  const board = new Array(CELL_COUNT).fill(null);

  // Row 0
  board[rcToCell(0, 0)] = makeNode('wormhole_gate', 2, 1);
  board[rcToCell(0, 1)] = makeNode('aether_spire', 2, 1);
  board[rcToCell(0, 2)] = makeNode('catalyst_forge', 2, 2);
  board[rcToCell(0, 3)] = makeNode('flux_lens', 2, 2);
  board[rcToCell(0, 4)] = makeNode('singularity_core', 2, 3);

  // Row 1
  board[rcToCell(1, 0)] = makeNode('siphon_drain', 2, 1);
  board[rcToCell(1, 1)] = makeNode('tesla_coil', 3, 1);
  board[rcToCell(1, 2)] = makeNode('supernova_seed', 2, 2);
  board[rcToCell(1, 3)] = makeNode('echo_relay', 3, 2);
  board[rcToCell(1, 4)] = makeNode('aether_spire', 2, 2);

  // Row 2
  board[rcToCell(2, 0)] = makeNode('mineral_vein', 2, 0, 140);
  board[rcToCell(2, 1)] = makeNode('resonance_bell', 3, 0);
  board[rcToCell(2, 2)] = makeNode('spark_core', 3, 1);        // Trigger Origin (cell 12)
  board[rcToCell(2, 3)] = makeNode('prism_splitter', 3, 1);
  board[rcToCell(2, 4)] = makeNode('phase_mirror', 2, 2);

  // Row 3
  board[rcToCell(3, 0)] = makeNode('wormhole_gate', 2, 0);
  board[rcToCell(3, 1)] = makeNode('pendulum_gear', 2, 0);
  board[rcToCell(3, 2)] = makeNode('collider_nexus', 3, 3);
  board[rcToCell(3, 3)] = makeNode('harmonic_chord', 2, 3);
  board[rcToCell(3, 4)] = makeNode('singularity_core', 2, 3);

  // Row 4
  board[rcToCell(4, 0)] = makeNode('accumulator', 2, 0);
  board[rcToCell(4, 1)] = makeNode('flux_lens', 2, 0);
  board[rcToCell(4, 2)] = makeNode('echo_relay', 3, 0);
  board[rcToCell(4, 3)] = makeNode('catalyst_forge', 2, 3);
  board[rcToCell(4, 4)] = makeNode('tesla_coil', 3, 0);

  return {
    seed,
    rngState: (seed >>> 0) || 9001,
    mode: 'demo',
    phase: 'play',
    round: MAX_ROUNDS,
    turnsLeft: TURNS_PER_ROUND,
    roundScore: bnZero(),
    targetScore: bnClone(ROUND_TARGETS[MAX_ROUNDS - 1]), // 1.00e30
    bestChain: 0,
    peakScore: bnZero(),
    shards: 120,
    board,
    modules: [
      'overdrive_cap',
      'sympathetic_tuner',
      'chain_momentum',
      'entropy_amp',
      'gravity_well',
      'spectrum_crown',
    ],
    forge: null,
    turnCount: 0,
    demoTriggerCell: rcToCell(2, 2),
  };
}

// Deterministic random state generator for ?verify=1 (1,000 random games across all 10 rounds)
export function createRandomState(seed) {
  let rng = (seed * 2654435761 + 1013904223) >>> 0;
  if (rng === 0) rng = 1;

  const rRound = randInt(rng, 1, MAX_ROUNDS);
  rng = rRound.state;
  const round = rRound.value;

  const board = new Array(CELL_COUNT).fill(null);
  // Populate 7..22 nodes scaled loosely with round so we test short, medium, and giant chains
  const minNodes = Math.min(20, 6 + round);
  const maxNodes = Math.min(25, 11 + Math.floor(round * 1.4));
  const rCount = randInt(rng, minNodes, maxNodes);
  rng = rCount.state;
  const nodeCount = rCount.value;

  const indices = Array.from({ length: CELL_COUNT }, (_, i) => i);
  const shuf = randShuffle(rng, indices);
  rng = shuf.state;

  // Filter node pool slightly by round tier while keeping rich variety
  const maxTier = round <= 2 ? 2 : 3;
  const eligibleNodes = ALL_NODE_IDS.filter((id) => NODE_DEFS[id].tier <= maxTier);

  for (let i = 0; i < nodeCount; i++) {
    const cell = shuf.value[i];
    const rType = randPick(rng, eligibleNodes);
    rng = rType.state;
    const maxLvl = Math.min(MAX_NODE_LEVEL, 1 + Math.floor(round / 2));
    const rLvl = randInt(rng, 1, maxLvl);
    rng = rLvl.state;
    const rDir = randInt(rng, 0, 3);
    rng = rDir.state;
    board[cell] = makeNode(rType.value, rLvl.value, rDir.value, 0, 0);
  }

  // Equip 1..6 random distinct modules
  const modShuf = randShuffle(rng, ALL_MODULE_IDS);
  rng = modShuf.state;
  const rModCount = randInt(rng, 1, Math.min(MAX_MODULES, 1 + Math.ceil(round * 0.6)));
  rng = rModCount.state;
  const modules = modShuf.value.slice(0, rModCount.value);

  return {
    seed,
    rngState: rng,
    mode: 'run',
    phase: 'play',
    round,
    turnsLeft: TURNS_PER_ROUND,
    roundScore: bnZero(),
    targetScore: bnClone(ROUND_TARGETS[round - 1]),
    bestChain: 0,
    peakScore: bnZero(),
    shards: 20 + round * 10,
    board,
    modules,
    forge: null,
    turnCount: 0,
    demoTriggerCell: null,
  };
}

export function getValidIgnitionCells(state) {
  if (!state || state.phase !== 'play' || state.turnsLeft <= 0) return [];
  const cells = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.board[i]) cells.push(i);
  }
  return cells;
}

// Compute current projected score from (base, mult, exp, finalMult)
export function computeTurnYield(base, mult, exp, finalMult) {
  const safeMult = bnMax(mult, bnOne());
  const powered = bnPow(safeMult, exp);
  return bnMul(bnMul(base, powered), finalMult);
}

function dedupeDeps(list) {
  if (!list || list.length <= 1) return list ? list.slice() : [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const id = list[i];
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

// Create Forge offers deterministically using state.rngState
export function buildForgeOffers(state) {
  let rng = state.rngState;
  const nextRound = Math.min(MAX_ROUNDS, state.round + 1);
  const maxTier = nextRound <= 2 ? 1 : nextRound <= 4 ? 2 : 3;

  const nodePool = ALL_NODE_IDS.filter((id) => NODE_DEFS[id].tier <= maxTier);
  const unownedModules = ALL_MODULE_IDS.filter(
    (id) => !state.modules.includes(id) && MODULE_DEFS[id].tier <= maxTier
  );

  // 3 Free Blueprint choices (2 nodes + 1 module if space & available, else 3 nodes)
  const bpNodesShuf = randShuffle(rng, nodePool);
  rng = bpNodesShuf.state;
  const blueprints = [
    { kind: 'node', id: bpNodesShuf.value[0] },
    { kind: 'node', id: bpNodesShuf.value[1] || bpNodesShuf.value[0] },
  ];
  if (state.modules.length < MAX_MODULES && unownedModules.length > 0) {
    const bpMod = randPick(rng, unownedModules);
    rng = bpMod.state;
    blueprints.push({ kind: 'module', id: bpMod.value });
  } else {
    blueprints.push({ kind: 'node', id: bpNodesShuf.value[2] || bpNodesShuf.value[0] });
  }

  // 4 Shop Offers (3 nodes + 1 module if eligible)
  const shopOffers = [];
  const shufShop = randShuffle(rng, nodePool);
  rng = shufShop.state;
  for (let i = 0; i < 3; i++) {
    const id = shufShop.value[i % shufShop.value.length];
    shopOffers.push({
      uid: `offer_${state.round}_${i}_${rng & 0xffff}`,
      kind: 'node',
      id,
      cost: NODE_DEFS[id].cost,
      bought: false,
    });
  }
  if (state.modules.length < MAX_MODULES && unownedModules.length > 0) {
    const mPick = randPick(rng, unownedModules);
    rng = mPick.state;
    shopOffers.push({
      uid: `offer_${state.round}_m_${rng & 0xffff}`,
      kind: 'module',
      id: mPick.value,
      cost: MODULE_DEFS[mPick.value].cost,
      bought: false,
    });
  } else {
    const id = shufShop.value[3 % shufShop.value.length];
    shopOffers.push({
      uid: `offer_${state.round}_3_${rng & 0xffff}`,
      kind: 'node',
      id,
      cost: NODE_DEFS[id].cost,
      bought: false,
    });
  }

  return {
    rngState: rng,
    forge: {
      blueprintPicked: false,
      blueprints,
      shopOffers,
      rerollCost: 10,
    },
  };
}

/**
 * Core synchronous chain resolution.
 * Accepts (state, startCell) and returns { valid, prevState, nextState, events, summary }.
 * Every emitted event has explicit causal `deps` derived strictly from pulse causation,
 * cell state hazards, convergence joins, and non-commutative channel hazards.
 */
export function resolveIgnition(state, startCell) {
  if (!state || state.phase !== 'play' || state.turnsLeft <= 0) {
    return { valid: false, reason: 'not_playable', prevState: state, nextState: state, events: [], summary: null };
  }
  if (startCell < 0 || startCell >= CELL_COUNT || !state.board[startCell]) {
    return { valid: false, reason: 'empty_cell', prevState: state, nextState: state, events: [], summary: null };
  }

  const prevState = cloneState(state);
  const next = cloneState(state);
  next.turnsLeft -= 1;
  next.turnCount += 1;

  // Live accumulation channels during this ignition
  let base = bn(20 + next.round * 5);
  let mult = bnOne();
  let exp = 1.0;
  let finalMult = bnOne();

  // Per-chain runtime trackers (ephemeral to this ignition)
  const cellHeat = new Array(CELL_COUNT).fill(0);
  const cellLastEvent = new Array(CELL_COUNT).fill(null);
  const cellCharges = new Array(CELL_COUNT).fill(0);
  const cellChargeEventIds = Array.from({ length: CELL_COUNT }, () => []);
  const bellPingedFrom = Array.from({ length: CELL_COUNT }, () => new Set());
  const echoUsed = new Array(CELL_COUNT).fill(0);
  const entropyTriggered = new Set();
  const moduleLastEvent = {};
  const distinctEffects = new Set();
  const milestoneTriggered = new Set();
  let quantumReverbUsed = false;
  let lastMultFactor = 1.0;
  let totalActivations = 0;

  // Non-commutative channel hazard tracker for genuine DAG independence
  const channels = {
    base: { lastOp: 'none', barrier: [], batch: [] },
    mult: { lastOp: 'none', barrier: [], batch: [] },
    exp: { lastOp: 'none', barrier: [], batch: [] },
  };

  function getChannelDeps(chName, op) {
    const ch = channels[chName];
    if (ch.lastOp === 'none') return [];
    if (ch.lastOp === op) return ch.barrier;
    return ch.batch;
  }

  function recordChannelOp(chName, op, eventId) {
    const ch = channels[chName];
    if (ch.lastOp === 'none') {
      ch.lastOp = op;
      ch.barrier = [];
      ch.batch = [eventId];
    } else if (ch.lastOp === op) {
      ch.batch.push(eventId);
    } else {
      ch.barrier = ch.batch.slice();
      ch.lastOp = op;
      ch.batch = [eventId];
    }
  }

  const events = [];
  const hasChildren = new Set();
  let seqCounter = 0;

  function emitEvent(spec) {
    const id = `e${seqCounter}`;
    const deps = dedupeDeps(spec.deps || []);
    for (let i = 0; i < deps.length; i++) {
      hasChildren.add(deps[i]);
    }

    // Apply deltas to engine channels
    const d = spec.delta || {};
    if (d.baseAdd && d.baseAdd.m !== 0) {
      base = bnAdd(base, d.baseAdd);
      recordChannelOp('base', 'add', id);
    }
    if (d.multMul && d.multMul !== 1) {
      mult = bnScale(mult, d.multMul);
      recordChannelOp('mult', 'mul', id);
      lastMultFactor = d.multMul;
    }
    if (d.expAdd && d.expAdd !== 0) {
      exp = Math.min(MAX_EXP_CAP, Number((exp + d.expAdd).toFixed(6)));
      recordChannelOp('exp', 'add', id);
    }
    if (d.expMul && d.expMul !== 1) {
      exp = Math.min(MAX_EXP_CAP, Number((exp * d.expMul).toFixed(6)));
      recordChannelOp('exp', 'mul', id);
    }
    if (d.finalMultMul && d.finalMultMul !== 1) {
      finalMult = bnScale(finalMult, d.finalMultMul);
    }

    const projected = computeTurnYield(base, mult, exp, finalMult);
    const ev = {
      id,
      seq: seqCounter++,
      deps,
      kind: spec.kind,
      effectId: spec.effectId,
      effectName: spec.effectName,
      category: spec.category,
      cell: spec.cell !== undefined ? spec.cell : null,
      fromCell: spec.fromCell !== undefined ? spec.fromCell : null,
      beamStyle: spec.beamStyle || 'conduit',
      moduleSlot: spec.moduleSlot !== undefined ? spec.moduleSlot : null,
      delta: {
        baseAdd: d.baseAdd ? bnClone(d.baseAdd) : null,
        multMul: d.multMul || null,
        expAdd: d.expAdd || null,
        expMul: d.expMul || null,
        finalMultMul: d.finalMultMul || null,
        label: d.label || '',
      },
      cellHeatAfter: spec.cell !== undefined && spec.cell !== null ? cellHeat[spec.cell] : 0,
      cellChargeAfter: spec.cellChargeAfter !== undefined ? spec.cellChargeAfter : 0,
      cellChargeMax: spec.cellChargeMax !== undefined ? spec.cellChargeMax : 0,
      snapshot: {
        base: bnClone(base),
        mult: bnClone(mult),
        exp,
        finalMult: bnClone(finalMult),
        projectedTurnScore: projected,
        roundScore: bnClone(next.roundScore),
      },
    };
    events.push(ev);
    return ev;
  }

  function hasModule(modId) {
    return next.modules.indexOf(modId) !== -1;
  }

  function modSlot(modId) {
    return next.modules.indexOf(modId);
  }

  function emitModuleProc(modId, causeDeps, delta, extraCell = null, fromCell = null, isFinale = false) {
    if (!isFinale && events.length >= MAX_PULSE_EVENTS) return null;
    const def = MODULE_DEFS[modId];
    distinctEffects.add(modId);
    const allDeps = causeDeps.slice();
    if (moduleLastEvent[modId]) allDeps.push(moduleLastEvent[modId]);
    if (delta.baseAdd) allDeps.push(...getChannelDeps('base', 'add'));
    if (delta.multMul) allDeps.push(...getChannelDeps('mult', 'mul'));
    if (delta.expAdd) allDeps.push(...getChannelDeps('exp', 'add'));
    if (delta.expMul) allDeps.push(...getChannelDeps('exp', 'mul'));

    const ev = emitEvent({
      kind: 'MODULE_PROC',
      effectId: modId,
      effectName: def.name,
      category: 'module',
      cell: extraCell,
      fromCell,
      beamStyle: 'module',
      moduleSlot: modSlot(modId),
      deps: allDeps,
      delta,
    });
    moduleLastEvent[modId] = ev.id;
    return ev;
  }

  function effectiveMaxHeat(node) {
    const def = NODE_DEFS[node.type];
    if (node.type === 'supernova_seed') return Math.min(def.maxHeat, 2 + node.level);
    if (node.type === 'collider_nexus') return Math.min(def.maxHeat, 1 + node.level);
    return Math.min(def.maxHeat, 1 + node.level); // Lv1 -> 2, Lv2 -> 3, Lv3 -> 4, Lv4 -> 5, Lv5 -> 6
  }

  // Event 0: Player Ignition
  const startNode = next.board[startCell];
  const e0 = emitEvent({
    kind: 'IGNITE',
    effectId: startNode.type,
    effectName: `점화 · ${NODE_DEFS[startNode.type].name}`,
    category: 'chain',
    cell: startCell,
    fromCell: null,
    deps: [],
    delta: { label: 'IGNITE' },
  });

  // BFS Pulse Queue: each pulse carries causal sourceEventId
  const pulseQueue = [
    {
      targetCell: startCell,
      fromCell: null,
      inDir: startNode.dir,
      sourceEventId: e0.id,
      viaRefraction: false,
      viaMult: false,
      beamStyle: 'conduit',
    },
  ];

  let qHead = 0;
  while (qHead < pulseQueue.length && events.length < MAX_PULSE_EVENTS) {
    const pulse = pulseQueue[qHead++];
    const cell = pulse.targetCell;
    if (cell < 0 || cell >= CELL_COUNT) continue;
    const node = next.board[cell];
    if (!node) continue;

    const def = NODE_DEFS[node.type];
    if (cellHeat[cell] >= effectiveMaxHeat(node)) continue;

    cellHeat[cell] += 1;
    totalActivations += 1;
    distinctEffects.add(node.type);

    const heat = cellHeat[cell];
    const lvl = node.level;
    const ocBoost = Math.pow(1.22, node.overclock || 0);
    const baseDeps = [pulse.sourceEventId];
    if (cellLastEvent[cell]) baseDeps.push(cellLastEvent[cell]);

    const outgoing = [];
    let evKind = 'NODE_FIRE';
    let delta = {};
    let chargeAfter = 0;
    let chargeMax = 0;
    let didFork = false;
    let didBigEruption = false;

    const addOutgoing = (target, outDir, opts = {}) => {
      if (target >= 0 && target < CELL_COUNT && next.board[target] && cellHeat[target] < effectiveMaxHeat(next.board[target])) {
        outgoing.push({
          targetCell: target,
          fromCell: cell,
          inDir: outDir,
          viaRefraction: Boolean(opts.viaRefraction),
          viaMult: Boolean(opts.viaMult),
          beamStyle: opts.beamStyle || 'conduit',
        });
      }
    };

    const fwdDir = node.dir;
    const rightDir = (fwdDir + 1) % 4;
    const backDir = (fwdDir + 2) % 4;
    const leftDir = (fwdDir + 3) % 4;

    // Evaluate each of the 18 Node Archetypes
    switch (node.type) {
      case 'spark_core': {
        const gain = Math.round((24 + lvl * 18) * (1 + (heat - 1) * 0.3) * ocBoost);
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} BASE` };
        addOutgoing(stepInDir(cell, fwdDir, false), fwdDir);
        addOutgoing(stepInDir(cell, rightDir, false), rightDir);
        didFork = outgoing.length >= 2;
        break;
      }

      case 'accumulator': {
        const gain = Math.round((16 + totalActivations * (8 + lvl * 8)) * ocBoost);
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} BASE` };
        addOutgoing(stepInDir(cell, fwdDir, false), fwdDir);
        if (totalActivations >= 10) {
          addOutgoing(stepInDir(cell, rightDir, false), rightDir);
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'resonance_bell': {
        const gain = Math.round((18 + lvl * 16) * ocBoost);
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} · 공명파` };
        for (let d = 0; d < 4; d++) {
          const nb = stepInDir(cell, d, false);
          if (nb >= 0 && next.board[nb] && !bellPingedFrom[cell].has(nb)) {
            bellPingedFrom[cell].add(nb);
            addOutgoing(nb, d, { beamStyle: 'wave' });
          }
        }
        if (outgoing.length === 0) {
          addOutgoing(stepInDir(cell, (heat - 1) % 4, false), (heat - 1) % 4, { beamStyle: 'wave' });
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'mineral_vein': {
        const gain = Math.round((20 + lvl * 18 + (node.permBonus || 0)) * ocBoost);
        node.permBonus = (node.permBonus || 0) + 12 * lvl;
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} BASE (성장)` };
        const nextDir = (fwdDir + (heat - 1)) % 4;
        addOutgoing(stepInDir(cell, nextDir, false), nextDir);
        break;
      }

      case 'siphon_drain': {
        let sumAdjHeat = 0;
        let hottestCell = -1;
        let hottestVal = -1;
        let hottestDir = fwdDir;
        for (let d = 0; d < 4; d++) {
          const nb = stepInDir(cell, d, false);
          if (nb >= 0 && next.board[nb]) {
            if (cellLastEvent[nb]) baseDeps.push(cellLastEvent[nb]);
            sumAdjHeat += cellHeat[nb];
            if (cellHeat[nb] > hottestVal && cellHeat[nb] < effectiveMaxHeat(next.board[nb])) {
              hottestVal = cellHeat[nb];
              hottestCell = nb;
              hottestDir = d;
            }
          }
        }
        const gain = Math.round((30 + sumAdjHeat * (40 + lvl * 28)) * ocBoost);
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} 흡수` };
        if (hottestCell >= 0) {
          addOutgoing(hottestCell, hottestDir);
        }
        break;
      }

      case 'prism_splitter': {
        const factor = Number(((1.12 + lvl * 0.08) * Math.pow(1.06, node.overclock || 0)).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = { multMul: factor, label: `×${factor.toFixed(2)} 분광` };
        const inD = pulse.inDir !== undefined ? pulse.inDir : fwdDir;
        const pLeft = (inD + 3) % 4;
        const pRight = (inD + 1) % 4;
        addOutgoing(stepInDir(cell, pLeft, false), pLeft, { viaRefraction: true, beamStyle: 'prism' });
        addOutgoing(stepInDir(cell, pRight, false), pRight, { viaRefraction: true, beamStyle: 'prism' });
        if (lvl >= 3) {
          addOutgoing(stepInDir(cell, inD, false), inD, { viaRefraction: true, beamStyle: 'prism' });
        }
        if (outgoing.length === 0) {
          addOutgoing(stepInDir(cell, fwdDir, false), fwdDir, { viaRefraction: true, beamStyle: 'prism' });
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'echo_relay': {
        const factor = Number((1.14 + lvl * 0.08).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = { multMul: factor, label: `×${factor.toFixed(2)} 메아리` };
        const target = stepInDir(cell, fwdDir, false);
        addOutgoing(target, fwdDir, { beamStyle: 'echo' });
        const maxEchoes = 1 + Math.floor(lvl / 2);
        if (echoUsed[cell] < maxEchoes && target >= 0 && next.board[target]) {
          echoUsed[cell] += 1;
          addOutgoing(target, fwdDir, { beamStyle: 'echo' });
          if (lvl >= 3) {
            addOutgoing(stepInDir(cell, rightDir, false), rightDir, { beamStyle: 'echo' });
          }
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'wormhole_gate': {
        let bestTarget = -1;
        let bestDist = -1;
        for (let i = 0; i < CELL_COUNT; i++) {
          if (i === cell || !next.board[i]) continue;
          if (cellHeat[i] >= effectiveMaxHeat(next.board[i])) continue;
          const dist = manhattan(cell, i);
          const isOtherWormhole = next.board[i].type === 'wormhole_gate' ? 10 : 0;
          const score = dist + isOtherWormhole;
          if (score > bestDist) {
            bestDist = score;
            bestTarget = i;
          }
        }
        const jumpDist = bestTarget >= 0 ? manhattan(cell, bestTarget) : 1;
        const factor = Number((Math.pow(1.18 + lvl * 0.05, Math.min(4, jumpDist))).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = { multMul: factor, label: `×${factor.toFixed(2)} 도약(${jumpDist}칸)` };
        if (bestTarget >= 0) {
          addOutgoing(bestTarget, fwdDir, { viaRefraction: true, beamStyle: 'wormhole' });
        }
        break;
      }

      case 'phase_mirror': {
        const outDir = (pulse.inDir + 1) % 4;
        const factor = pulse.viaMult
          ? Number(Math.max(1.25, Math.min(4.5, Math.pow(lastMultFactor, 0.55) * (1.15 + lvl * 0.1))).toFixed(3))
          : Number((1.22 + lvl * 0.1).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = {
          multMul: factor,
          label: pulse.viaMult ? `×${factor.toFixed(2)} 위상복제!` : `×${factor.toFixed(2)} 반사`,
        };
        const t1 = stepInDir(cell, outDir, false);
        const t2 = stepInDir(cell, (outDir + 1) % 4, false);
        addOutgoing(t1 >= 0 && next.board[t1] ? t1 : t2, t1 >= 0 && next.board[t1] ? outDir : (outDir + 1) % 4, {
          viaMult: true,
          beamStyle: 'prism',
        });
        break;
      }

      case 'tesla_coil': {
        const candidates = [];
        for (let i = 0; i < CELL_COUNT; i++) {
          if (i === cell || !next.board[i]) continue;
          const dist = manhattan(cell, i);
          if (dist <= 2 && cellHeat[i] < effectiveMaxHeat(next.board[i])) {
            candidates.push({ i, heat: cellHeat[i] });
          }
        }
        const shufCand = randShuffle(next.rngState, candidates);
        next.rngState = shufCand.state;
        const sorted = shufCand.value.sort((a, b) => a.heat - b.heat);
        const arcTargets = sorted.slice(0, Math.min(3, sorted.length));
        const arcCount = Math.max(1, arcTargets.length);
        const gain = Math.round((25 + lvl * 18) * arcCount * ocBoost);
        const factor = Number(Math.pow(1.14 + lvl * 0.03, arcCount).toFixed(3));
        baseDeps.push(...getChannelDeps('base', 'add'), ...getChannelDeps('mult', 'mul'));
        delta = {
          baseAdd: bn(gain),
          multMul: factor,
          label: `+${gain} · ×${factor.toFixed(2)} 번개(${arcCount})`,
        };
        for (let k = 0; k < arcTargets.length; k++) {
          addOutgoing(arcTargets[k].i, fwdDir, { beamStyle: 'lightning' });
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'flux_lens': {
        let factor = (1.2 + lvl * 0.22) * Math.pow(1.08, node.overclock || 0);
        if (pulse.viaRefraction) factor *= 1.25;
        factor = Number(factor.toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = {
          multMul: factor,
          label: pulse.viaRefraction ? `×${factor.toFixed(2)} 굴절 증폭!` : `×${factor.toFixed(2)} MULT`,
        };
        const t = stepInDir(cell, fwdDir, false);
        addOutgoing(t >= 0 && next.board[t] ? t : stepInDir(cell, rightDir, false), t >= 0 && next.board[t] ? fwdDir : rightDir, {
          viaMult: true,
        });
        break;
      }

      case 'catalyst_forge': {
        const factor = Number(((1.22 + lvl * 0.18) * Math.pow(1.08, node.overclock || 0)).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        let buffed = 0;
        for (let d = 0; d < 4; d++) {
          const nb = stepInDir(cell, d, false);
          if (nb >= 0 && next.board[nb]) {
            next.board[nb].overclock = Math.min(5, (next.board[nb].overclock || 0) + 1);
            buffed += 1;
          }
        }
        delta = { multMul: factor, label: `×${factor.toFixed(2)} · 촉매(${buffed})` };
        addOutgoing(stepInDir(cell, fwdDir, false), fwdDir, { viaMult: true });
        break;
      }

      case 'pendulum_gear': {
        if (heat % 2 === 1) {
          const factor = Number((1.35 + lvl * 0.25).toFixed(3));
          baseDeps.push(...getChannelDeps('mult', 'mul'));
          delta = { multMul: factor, label: `×${factor.toFixed(2)} 시계회전` };
          addOutgoing(stepInDir(cell, rightDir, false), rightDir, { viaMult: true });
        } else {
          baseDeps.push(...getChannelDeps('base', 'add'), ...channels.mult.batch);
          const multLog = Math.max(0, bnLog10(mult));
          const gain = bnMul(bn(25 + lvl * 20), bnPow(bn(10), Math.min(5, multLog * 0.45)));
          delta = { baseAdd: gain, label: `+BASE 반시계 이중방출` };
          addOutgoing(stepInDir(cell, leftDir, false), leftDir);
          addOutgoing(stepInDir(cell, fwdDir, false), fwdDir);
          didFork = outgoing.length >= 2;
        }
        break;
      }

      case 'harmonic_chord': {
        const diversity = Math.max(1, distinctEffects.size);
        const factor = Number(Math.pow(1.09 + lvl * 0.02, Math.min(18, diversity)).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = { multMul: factor, label: `×${factor.toFixed(2)} 화음(${diversity}종)` };
        addOutgoing(stepInDir(cell, fwdDir, false), fwdDir, { viaMult: true });
        break;
      }

      case 'collider_nexus': {
        cellCharges[cell] += 1;
        chargeMax = 2;
        chargeAfter = cellCharges[cell];
        if (cellCharges[cell] < 2) {
          const factor = Number((1.25 + lvl * 0.12).toFixed(3));
          baseDeps.push(...getChannelDeps('mult', 'mul'));
          delta = { multMul: factor, label: `×${factor.toFixed(2)} · 넥서스 1/2` };
          addOutgoing(stepInDir(cell, fwdDir, false), fwdDir, { viaMult: true });
        } else {
          evKind = 'FUSION';
          baseDeps.push(...cellChargeEventIds[cell], ...getChannelDeps('mult', 'mul'));
          cellCharges[cell] = 0;
          cellChargeEventIds[cell] = [];
          chargeAfter = 2;
          didBigEruption = true;
          const factor = Number(((2.2 + lvl * 0.75) * Math.pow(1.1, node.overclock || 0)).toFixed(3));
          delta = { multMul: factor, label: `핵융합! ×${factor.toFixed(1)} MULT` };
          const { r, c } = cellToRC(cell);
          for (let k = 0; k < DIAG_DIRS.length; k++) {
            const target = rcToCell(r + DIAG_DIRS[k].dr, c + DIAG_DIRS[k].dc);
            addOutgoing(target, k % 4, { viaMult: true, beamStyle: 'fusion' });
          }
          didFork = outgoing.length >= 2;
        }
        break;
      }

      case 'aether_spire': {
        const expInc = Number(((0.1 + lvl * 0.04) * (1 + (node.overclock || 0) * 0.08)).toFixed(3));
        baseDeps.push(...getChannelDeps('exp', 'add'));
        delta = { expAdd: expInc, label: `+${expInc.toFixed(2)} EXP` };
        const t = stepInDir(cell, fwdDir, false);
        addOutgoing(t >= 0 && next.board[t] ? t : stepInDir(cell, fwdDir, true), fwdDir, { beamStyle: 'exp' });
        break;
      }

      case 'singularity_core': {
        const expFactor = Number((1.06 + lvl * 0.03).toFixed(3));
        baseDeps.push(...getChannelDeps('exp', 'mul'));
        delta = { expMul: expFactor, label: `×${expFactor.toFixed(2)} EXP 특이점!` };
        const { r, c } = cellToRC(cell);
        const nbs = [];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const t = rcToCell(r + dr, c + dc);
            if (t >= 0 && next.board[t] && cellHeat[t] < effectiveMaxHeat(next.board[t])) {
              nbs.push({ t, heat: cellHeat[t] });
            }
          }
        }
        nbs.sort((a, b) => b.heat - a.heat || a.t - b.t);
        for (let k = 0; k < Math.min(2, nbs.length); k++) {
          addOutgoing(nbs[k].t, fwdDir, { beamStyle: 'exp' });
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'supernova_seed': {
        cellCharges[cell] += 1;
        chargeMax = 3;
        chargeAfter = cellCharges[cell];
        if (cellCharges[cell] < 3) {
          const gain = Math.round((40 + lvl * 25) * ocBoost);
          baseDeps.push(...getChannelDeps('base', 'add'));
          delta = { baseAdd: bn(gain), label: `+${gain} · 초신성 ${chargeAfter}/3` };
          addOutgoing(stepInDir(cell, (fwdDir + chargeAfter - 1) % 4, false), (fwdDir + chargeAfter - 1) % 4);
        } else {
          evKind = 'SUPERNOVA';
          baseDeps.push(...cellChargeEventIds[cell], ...getChannelDeps('mult', 'mul'), ...getChannelDeps('exp', 'add'));
          cellCharges[cell] = 0;
          cellChargeEventIds[cell] = [];
          chargeAfter = 3;
          didBigEruption = true;
          const multFac = Number((4.5 + lvl * 2.2).toFixed(2));
          const expInc = Number((0.22 + lvl * 0.07).toFixed(3));
          delta = {
            multMul: multFac,
            expAdd: expInc,
            label: `초신성 폭발! ×${multFac} · +${expInc.toFixed(2)} EXP`,
          };
          for (let d = 0; d < 4; d++) {
            addOutgoing(stepInDir(cell, d, false), d, { viaMult: true, beamStyle: 'supernova' });
          }
          didFork = outgoing.length >= 2;
        }
        break;
      }

      default:
        break;
    }

    const ev = emitEvent({
      kind: evKind,
      effectId: node.type,
      effectName: def.name,
      category: def.category,
      cell,
      fromCell: pulse.fromCell,
      beamStyle: pulse.beamStyle,
      deps: baseDeps,
      delta,
      cellChargeAfter: chargeAfter,
      cellChargeMax: chargeMax,
    });

    cellLastEvent[cell] = ev.id;
    if ((node.type === 'collider_nexus' || node.type === 'supernova_seed') && !didBigEruption) {
      cellChargeEventIds[cell].push(ev.id);
    }

    // Enqueue outgoing pulses caused by `ev.id`
    for (let i = 0; i < outgoing.length; i++) {
      pulseQueue.push({
        ...outgoing[i],
        sourceEventId: ev.id,
      });
    }

    // === GLOBAL REACTIVE OVERCLOCK MODULES (causally linked via `deps: [ev.id]`) ===

    // 19. Overdrive Capacitor: every 5th activation
    if (hasModule('overdrive_cap') && totalActivations % 5 === 0) {
      emitModuleProc('overdrive_cap', [ev.id], { multMul: 1.32, label: '×1.32 과부하!' }, cell);
    }

    // 20. Sympathetic Tuner: whenever a node forks >= 2 parallel pulses
    if (hasModule('sympathetic_tuner') && didFork) {
      emitModuleProc('sympathetic_tuner', [ev.id], { expAdd: 0.05, label: '+0.05 EXP 공명' }, cell);
    }

    // 21. Chain Momentum: milestones at 15, 30, 45, 60 activations
    if (hasModule('chain_momentum')) {
      const milestones = [15, 30, 45, 60];
      for (let m = 0; m < milestones.length; m++) {
        const ms = milestones[m];
        if (totalActivations >= ms && !milestoneTriggered.has(ms)) {
          milestoneTriggered.add(ms);
          emitModuleProc(
            'chain_momentum',
            [ev.id],
            { multMul: 2.0, expAdd: 0.12, label: `${ms}연쇄 돌파! ×2.0 · +0.12 EXP` },
            cell
          );
        }
      }
    }

    // 22. Quantum Reverb: first Prism or Echo spawns phantom pulse at opposite corner
    if (
      hasModule('quantum_reverb') &&
      !quantumReverbUsed &&
      (node.type === 'prism_splitter' || node.type === 'echo_relay')
    ) {
      quantumReverbUsed = true;
      const corners = [0, 4, 20, 24];
      let targetCorner = -1;
      let maxD = -1;
      for (let k = 0; k < corners.length; k++) {
        const cc = corners[k];
        if (cc !== cell && next.board[cc] && cellHeat[cc] < effectiveMaxHeat(next.board[cc])) {
          const d = manhattan(cell, cc);
          if (d > maxD) {
            maxD = d;
            targetCorner = cc;
          }
        }
      }
      if (targetCorner >= 0) {
        const qrEv = emitModuleProc(
          'quantum_reverb',
          [ev.id],
          { multMul: 1.35, label: '양자 잔향 점화!' },
          targetCorner,
          cell
        );
        if (qrEv) {
          pulseQueue.push({
            targetCell: targetCorner,
            fromCell: cell,
            inDir: next.board[targetCorner].dir,
            sourceEventId: qrEv.id,
            viaRefraction: true,
            viaMult: false,
            beamStyle: 'wormhole',
          });
        }
      }
    }

    // 23. Entropy Amplifier: first time each node reaches Heat === 3
    if (hasModule('entropy_amp') && heat >= 3 && !entropyTriggered.has(cell)) {
      entropyTriggered.add(cell);
      emitModuleProc(
        'entropy_amp',
        [ev.id],
        { multMul: 1.65, expAdd: 0.05, label: '과열 폭발! ×1.65 · +0.05 EXP' },
        cell
      );
    }

    // 25. Gravity Well: whenever Collider Nexus or Supernova erupts
    if (hasModule('gravity_well') && didBigEruption) {
      const gwEv = emitModuleProc(
        'gravity_well',
        [ev.id],
        { expMul: 1.09, label: '중력 우물! ×1.09 EXP' },
        cell
      );
      if (gwEv) {
        for (let d = 0; d < 4; d++) {
          const nb = stepInDir(cell, d, false);
          if (nb >= 0 && next.board[nb] && cellHeat[nb] < effectiveMaxHeat(next.board[nb])) {
            pulseQueue.push({
              targetCell: nb,
              fromCell: cell,
              inDir: d,
              sourceEventId: gwEv.id,
              viaRefraction: false,
              viaMult: true,
              beamStyle: 'exp',
            });
            break;
          }
        }
      }
    }
  }

  // === FINALE PRE-CONVERGENCE MODULES ===
  const collectLeaves = () => {
    const leaves = [];
    for (let i = 0; i < events.length; i++) {
      if (!hasChildren.has(events[i].id)) leaves.push(events[i].id);
    }
    return leaves;
  };

  // 26. Zero-Point Reactor: converts Base orders of magnitude -> Mult, plus R6+ Exp boost
  if (hasModule('zero_point_reactor')) {
    const leaves = collectLeaves();
    const oom = Math.max(1, Math.floor(bnLog10(base)));
    const multFac = Number((1 + 0.45 * oom).toFixed(2));
    const expBoost = next.round >= 6 ? 0.35 : 0.12;
    emitModuleProc(
      'zero_point_reactor',
      leaves,
      {
        multMul: multFac,
        expAdd: expBoost,
        label: `영점 변환! ×${multFac} · +${expBoost.toFixed(2)} EXP`,
      },
      null,
      null,
      true
    );
  }

  // 24. Spectrum Crown: multiplies final yield by 1.38^distinctEffects
  if (hasModule('spectrum_crown')) {
    const leaves = collectLeaves();
    const count = Math.max(1, distinctEffects.size);
    const crownMult = Number(Math.pow(1.38, Math.min(20, count)).toFixed(2));
    emitModuleProc(
      'spectrum_crown',
      leaves,
      {
        finalMultMul: crownMult,
        label: `스펙트럼 왕관 (${count}종) ×${crownMult >= 1000 ? crownMult.toExponential(1) : crownMult}`,
      },
      null,
      null,
      true
    );
  }

  // === CLIMAX SEQUENCE: BREATH HOLD -> DETONATE -> OUTCOME ===
  const preBreathLeaves = collectLeaves();
  const breathEv = emitEvent({
    kind: 'BREATH',
    effectId: 'reactor_converge',
    effectName: '에테르 수렴 (숨 고르기)',
    category: 'climax',
    cell: null,
    deps: preBreathLeaves,
    delta: { label: '수렴 중...' },
  });

  // Final Detonation: commit TurnYield into RoundScore!
  const turnYield = computeTurnYield(base, mult, exp, finalMult);
  next.roundScore = bnAdd(next.roundScore, turnYield);
  next.peakScore = bnMax(next.peakScore, turnYield);
  next.peakScore = bnMax(next.peakScore, next.roundScore);

  const detonateEv = emitEvent({
    kind: 'DETONATE',
    effectId: 'reactor_detonate',
    effectName: '코어 기폭!',
    category: 'climax',
    cell: null,
    deps: [breathEv.id],
    delta: { label: 'DETONATE!' },
  });
  // Update detonate snapshot roundScore explicitly (already updated above, confirm)
  detonateEv.snapshot.roundScore = bnClone(next.roundScore);
  detonateEv.turnYield = bnClone(turnYield);

  // Check round clear or game over
  const cleared = bnGte(next.roundScore, next.targetScore);
  if (cleared) {
    const bonusShards = 24 + next.round * 7 + next.turnsLeft * 10;
    next.shards += bonusShards;
    if (next.round >= MAX_ROUNDS) {
      next.phase = 'victory';
    } else {
      next.phase = 'forge';
      const built = buildForgeOffers(next);
      next.rngState = built.rngState;
      next.forge = built.forge;
    }
    emitEvent({
      kind: 'ROUND_CLEAR',
      effectId: 'round_clear',
      effectName: next.round >= MAX_ROUNDS ? '특이점 돌파 · 최종 승리!' : `라운드 ${next.round} 돌파!`,
      category: 'climax',
      cell: null,
      deps: [detonateEv.id],
      delta: { label: `+${bonusShards} 샤드` },
    });
  } else if (next.turnsLeft <= 0) {
    next.phase = 'gameover';
    emitEvent({
      kind: 'RUN_OVER',
      effectId: 'run_over',
      effectName: '점화 횟수 소진',
      category: 'climax',
      cell: null,
      deps: [detonateEv.id],
      delta: { label: 'RUN OVER' },
    });
  }

  if (events.length > next.bestChain) {
    next.bestChain = events.length;
  }

  return {
    valid: true,
    prevState,
    nextState: next,
    events,
    summary: {
      startCell,
      totalEvents: events.length,
      activations: totalActivations,
      distinctEffects: Array.from(distinctEffects),
      distinctEffectCount: distinctEffects.size,
      base: bnClone(base),
      mult: bnClone(mult),
      exp,
      finalMult: bnClone(finalMult),
      turnYield: bnClone(turnYield),
      roundScore: bnClone(next.roundScore),
      cleared,
    },
  };
}

// === BOARD MANAGEMENT & FORGE PURE ACTIONS ===

export function swapCells(state, cellA, cellB) {
  if (!state || (state.phase !== 'play' && state.phase !== 'forge')) return state;
  if (cellA === cellB || cellA < 0 || cellB < 0 || cellA >= CELL_COUNT || cellB >= CELL_COUNT) return state;
  const next = cloneState(state);
  const tmp = next.board[cellA];
  next.board[cellA] = next.board[cellB];
  next.board[cellB] = tmp;
  return next;
}

export function rotateCell(state, cell) {
  if (!state || (state.phase !== 'play' && state.phase !== 'forge')) return state;
  if (cell < 0 || cell >= CELL_COUNT || !state.board[cell]) return state;
  const node = state.board[cell];
  if (!NODE_DEFS[node.type].rotatable) return state;
  const next = cloneState(state);
  next.board[cell].dir = (next.board[cell].dir + 1) % 4;
  return next;
}

export function getUpgradeCost(node) {
  if (!node || node.level >= MAX_NODE_LEVEL) return Infinity;
  const baseCost = NODE_DEFS[node.type].cost;
  return Math.round(baseCost * (0.75 + node.level * 0.55));
}

export function upgradeCell(state, cell) {
  if (!state || state.phase !== 'forge') return state;
  const node = state.board[cell];
  if (!node || node.level >= MAX_NODE_LEVEL) return state;
  const cost = getUpgradeCost(node);
  if (state.shards < cost) return state;
  const next = cloneState(state);
  next.shards -= cost;
  next.board[cell].level += 1;
  return next;
}

export function pickBlueprint(state, bpIndex, targetCell = -1) {
  if (!state || state.phase !== 'forge' || !state.forge || state.forge.blueprintPicked) return state;
  const bp = state.forge.blueprints[bpIndex];
  if (!bp) return state;
  const next = cloneState(state);
  if (bp.kind === 'module') {
    if (next.modules.length >= MAX_MODULES || next.modules.includes(bp.id)) return state;
    next.modules.push(bp.id);
    next.forge.blueprintPicked = true;
    return next;
  }
  const dest = targetCell >= 0 && targetCell < CELL_COUNT ? targetCell : next.board.findIndex((c) => !c);
  if (dest < 0) return state;
  next.board[dest] = makeNode(bp.id, 1, 1);
  next.forge.blueprintPicked = true;
  return next;
}

export function buyShopOffer(state, offerIndex, targetCell = -1) {
  if (!state || state.phase !== 'forge' || !state.forge) return state;
  const offer = state.forge.shopOffers[offerIndex];
  if (!offer || offer.bought || state.shards < offer.cost) return state;
  const next = cloneState(state);
  if (offer.kind === 'module') {
    if (next.modules.length >= MAX_MODULES || next.modules.includes(offer.id)) return state;
    next.shards -= offer.cost;
    next.modules.push(offer.id);
    next.forge.shopOffers[offerIndex].bought = true;
    return next;
  }
  const dest = targetCell >= 0 && targetCell < CELL_COUNT ? targetCell : next.board.findIndex((c) => !c);
  if (dest < 0) return state;
  next.shards -= offer.cost;
  next.board[dest] = makeNode(offer.id, 1, 1);
  next.forge.shopOffers[offerIndex].bought = true;
  return next;
}

export function rerollForge(state) {
  if (!state || state.phase !== 'forge' || !state.forge) return state;
  if (state.shards < state.forge.rerollCost) return state;
  const next = cloneState(state);
  next.shards -= next.forge.rerollCost;
  const prevPicked = next.forge.blueprintPicked;
  const prevBps = next.forge.blueprints;
  const prevCost = next.forge.rerollCost;
  const built = buildForgeOffers(next);
  next.rngState = built.rngState;
  next.forge = built.forge;
  next.forge.blueprintPicked = prevPicked;
  next.forge.blueprints = prevBps;
  next.forge.rerollCost = prevCost + 6;
  return next;
}

export function startNextRound(state) {
  if (!state || state.phase !== 'forge') return state;
  const next = cloneState(state);
  next.round = Math.min(MAX_ROUNDS, next.round + 1);
  next.phase = 'play';
  next.turnsLeft = TURNS_PER_ROUND;
  next.roundScore = bnZero();
  next.targetScore = bnClone(ROUND_TARGETS[next.round - 1]);
  next.forge = null;
  return next;
}
