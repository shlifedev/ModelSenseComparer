// Pure synchronous Rule Engine.
// STRICTLY ZERO references to window, document, timers, animation, audio, or Math.random.
// All causality is emitted explicitly via event.deps[] so playback can run
// causal events sequentially and independent events in parallel without guessing.

import {
  bnAdd,
  bnCanonical,
  bnCmp,
  bnFrom,
  bnLog10,
  bnMul,
  bnOne,
  bnPow,
  bnTier,
  bnZero,
  formatBigNum,
  formatMult,
} from './bignum.js';
import {
  BASE_NODE_CAP,
  BOARD_COLS,
  BOARD_ROWS,
  BOARD_SIZE,
  DEMO_TRIGGER_CELL,
  EFFECTS,
  HARD_CHAIN_STEPS,
  HARD_NODE_CAP,
  MAX_ROUNDS,
  PULSES_PER_ROUND,
  cellCoords,
  cellIndex,
  createDemoBoard,
  createStarterBoard,
  getEffect,
  getRoundTarget,
  makeNode,
} from './effects.js';
import { pickOne, randInt } from './rng.js';

function cloneBoard(board) {
  return board.map((n) => (n ? { effectId: n.effectId, level: n.level, growth: n.growth || 0 } : null));
}

export function cloneState(state) {
  return {
    mode: state.mode,
    round: state.round,
    target: bnFrom(state.target),
    roundScore: bnFrom(state.roundScore),
    pulsesLeft: state.pulsesLeft,
    coins: state.coins,
    rngState: state.rngState >>> 0,
    totalChains: state.totalChains,
    bestChainSteps: state.bestChainSteps,
    bestBurst: bnFrom(state.bestBurst),
    board: cloneBoard(state.board),
    status: state.status, // 'playing' | 'workshop' | 'victory' | 'gameover'
    workshopChoices: state.workshopChoices ? state.workshopChoices.map((c) => ({ ...c })) : [],
  };
}

export function hashBoard(board) {
  return board
    .map((n) => (n ? `${n.effectId}:${n.level}:${Number((n.growth || 0).toFixed(3))}` : '_'))
    .join('|');
}

export function canonicalStateKey(state) {
  return [
    state.round,
    state.pulsesLeft,
    state.status,
    state.coins,
    state.rngState >>> 0,
    bnCanonical(state.roundScore),
    bnCanonical(state.target),
    hashBoard(state.board),
  ].join('#');
}

export function createGameState(seed = 20261224) {
  return {
    mode: 'play',
    round: 1,
    target: getRoundTarget(1),
    roundScore: bnZero(),
    pulsesLeft: PULSES_PER_ROUND,
    coins: 4,
    rngState: seed >>> 0,
    totalChains: 0,
    bestChainSteps: 0,
    bestBurst: bnZero(),
    board: createStarterBoard(),
    status: 'playing',
    workshopChoices: [],
  };
}

export function createDemoState(seed = 777001) {
  return {
    mode: 'demo',
    round: 10,
    target: getRoundTarget(10),
    roundScore: bnZero(),
    pulsesLeft: PULSES_PER_ROUND,
    coins: 99,
    rngState: seed >>> 0,
    totalChains: 0,
    bestChainSteps: 0,
    bestBurst: bnZero(),
    board: createDemoBoard(),
    status: 'playing',
    workshopChoices: [],
  };
}

export function createRandomState(seed, roundOverride = null) {
  let rng = (seed >>> 0) || 1;
  const rRound = roundOverride != null ? { value: roundOverride, state: rng } : randInt(rng, 1, MAX_ROUNDS);
  rng = rRound.state;
  const round = rRound.value;

  const board = new Array(BOARD_SIZE).fill(null);
  // Populate 6–16 cells depending on round so early & late games are well represented
  const minCells = Math.min(BOARD_SIZE, 6 + Math.floor(round * 0.6));
  const maxCells = Math.min(BOARD_SIZE, 9 + Math.floor(round * 0.8));
  const rCount = randInt(rng, minCells, maxCells);
  rng = rCount.state;

  const indices = Array.from({ length: BOARD_SIZE }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const rIdx = randInt(rng, 0, i);
    rng = rIdx.state;
    const tmp = indices[i];
    indices[i] = indices[rIdx.value];
    indices[rIdx.value] = tmp;
  }

  for (let k = 0; k < rCount.value; k++) {
    const rEff = pickOne(rng, EFFECTS);
    rng = rEff.state;
    const maxLvl = round >= 8 ? 3 : round >= 4 ? 2 : 1;
    const rLvl = randInt(rng, 1, maxLvl);
    rng = rLvl.state;
    board[indices[k]] = makeNode(rEff.value.id, rLvl.value, 0);
  }

  return {
    mode: 'random',
    round,
    target: getRoundTarget(round),
    roundScore: bnZero(),
    pulsesLeft: PULSES_PER_ROUND,
    coins: 5 + round,
    rngState: rng >>> 0,
    totalChains: 0,
    bestChainSteps: 0,
    bestBurst: bnZero(),
    board,
    status: 'playing',
    workshopChoices: [],
  };
}

export function getOccupiedCells(board) {
  const out = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i]) out.push(i);
  }
  return out;
}

function getNeighbor(idx, dr, dc, wrap = false) {
  const { r, c } = cellCoords(idx);
  let nr = r + dr;
  let nc = c + dc;
  if (wrap) {
    nr = (nr + BOARD_ROWS) % BOARD_ROWS;
    nc = (nc + BOARD_COLS) % BOARD_COLS;
  }
  return cellIndex(nr, nc);
}

function getOrthogonals(idx, board) {
  const dirs = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const out = [];
  for (const [dr, dc] of dirs) {
    const n = getNeighbor(idx, dr, dc);
    if (n >= 0 && board[n]) out.push(n);
  }
  return out;
}

function getDiagonals(idx, board) {
  const dirs = [[-1, -1], [-1, 1], [1, 1], [1, -1]];
  const out = [];
  for (const [dr, dc] of dirs) {
    const n = getNeighbor(idx, dr, dc);
    if (n >= 0 && board[n]) out.push(n);
  }
  return out;
}

function getNearestClockwise(idx, board) {
  const order = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (const [dr, dc] of order) {
    const n = getNeighbor(idx, dr, dc);
    if (n >= 0 && board[n]) return n;
  }
  // fallback wrap
  for (let step = 1; step < BOARD_SIZE; step++) {
    const cand = (idx + step) % BOARD_SIZE;
    if (board[cand]) return cand;
  }
  return -1;
}

function uniqueCells(list, exclude = -1) {
  const seen = new Set();
  const out = [];
  for (const idx of list) {
    if (idx < 0 || idx >= BOARD_SIZE || idx === exclude || seen.has(idx)) continue;
    seen.add(idx);
    out.push(idx);
  }
  return out;
}

function boardDistance(a, b) {
  const pa = cellCoords(a);
  const pb = cellCoords(b);
  return Math.abs(pa.r - pb.r) + Math.abs(pa.c - pb.c);
}

function levelFactor(level) {
  // Gentle at Mk.1 (3-digit opening), dramatic escalation at Mk.2–Mk.4 (toward 1e30!)
  return 1 + (level - 1) * 0.9 + Math.max(0, level - 2) * 0.85;
}

function nodeCap(node, bonusCap) {
  const eff = getEffect(node.effectId);
  const base = (eff ? eff.baseCap : BASE_NODE_CAP) + Math.max(0, node.level - 1) + bonusCap;
  return Math.min(HARD_NODE_CAP, base);
}

function computeChainTotal(pool, mult, exp) {
  const poweredMult = bnPow(mult, exp);
  return bnMul(pool, poweredMult);
}

// Compute outgoing targets for preview/UI inspector (pure read)
export function previewTargets(board, idx) {
  const node = board[idx];
  if (!node) return [];
  const { r, c } = cellCoords(idx);
  const occupied = getOccupiedCells(board).filter((i) => i !== idx);
  switch (node.effectId) {
    case 'ignis_spark':
      return uniqueCells([getNeighbor(idx, 0, 1), getNeighbor(idx, 1, 0)].filter((i) => i >= 0 && board[i]), idx);
    case 'ignis_furnace':
      return uniqueCells([getNeighbor(idx, 0, -1), getNeighbor(idx, 0, 1)].filter((i) => i >= 0 && board[i]), idx);
    case 'ignis_flare':
    case 'echo_timewell':
      return getOrthogonals(idx, board);
    case 'ignis_anvil':
      return uniqueCells([getNeighbor(idx, -1, 1), getNeighbor(idx, 1, -1)].filter((i) => i >= 0 && board[i]), idx);
    case 'ignis_pyre':
      return uniqueCells([cellIndex(r, 0), cellIndex(r, BOARD_COLS - 1)].filter((i) => i >= 0 && board[i]), idx);
    case 'ignis_nova':
      return occupied.slice(0, 3);
    case 'volt_coil': {
      const n = getNearestClockwise(idx, board);
      return n >= 0 ? [n] : [];
    }
    case 'volt_splitter': {
      const horiz = [getNeighbor(idx, 0, -1), getNeighbor(idx, 0, 1)].filter((i) => i >= 0 && board[i]);
      if (horiz.length >= 2) return horiz;
      return uniqueCells([...horiz, getNeighbor(idx, -1, 0), getNeighbor(idx, 1, 0)].filter((i) => i >= 0 && board[i]), idx).slice(0, 2);
    }
    case 'volt_amp': {
      const down = getNeighbor(idx, 1, 0, true);
      return down >= 0 && board[down] && down !== idx ? [down] : [];
    }
    case 'volt_capacitor':
      return uniqueCells([getNeighbor(idx, -1, -1), getNeighbor(idx, 1, 1)].filter((i) => i >= 0 && board[i]), idx);
    case 'volt_dynamo':
      return occupied.slice(0, 1);
    case 'volt_overdrive':
      return occupied.filter((i) => cellCoords(i).r === r && ['volt', 'prism'].includes(getEffect(board[i].effectId).family));
    case 'echo_bell':
      return [];
    case 'echo_mirror': {
      const sym = cellIndex(BOARD_ROWS - 1 - r, BOARD_COLS - 1 - c);
      const hmir = cellIndex(r, BOARD_COLS - 1 - c);
      return uniqueCells([sym, hmir].filter((i) => i >= 0 && board[i]), idx);
    }
    case 'echo_pendulum':
      return uniqueCells([getNeighbor(idx, -1, 0), getNeighbor(idx, 1, 0)].filter((i) => i >= 0 && board[i]), idx);
    case 'echo_twin': {
      return occupied
        .filter((i) => ['echo', 'ignis'].includes(getEffect(board[i].effectId).family))
        .sort((a, b) => boardDistance(idx, a) - boardDistance(idx, b) || a - b)
        .slice(0, 2);
    }
    case 'echo_chorus':
      return occupied.slice(0, 1);
    case 'prism_lens':
      return occupied.filter((i) => cellCoords(i).r === r);
    case 'prism_lattice':
      return uniqueCells([cellIndex(0, c), cellIndex(BOARD_ROWS - 1, c)].filter((i) => i >= 0 && board[i]), idx);
    case 'prism_reactor':
      return occupied.sort((a, b) => board[b].level - board[a].level || a - b).slice(0, 1);
    case 'prism_crown':
      return uniqueCells([cellIndex(0, 0), cellIndex(0, BOARD_COLS - 1), getNeighbor(idx, -1, -1), getNeighbor(idx, -1, 1)].filter((i) => i >= 0 && board[i]), idx).slice(0, 2);
    case 'prism_seed':
      return occupied.filter((i) => ['prism', 'volt'].includes(getEffect(board[i].effectId).family)).slice(0, 2);
    case 'prism_singularity':
      return getDiagonals(idx, board);
    default:
      return [];
  }
}

// Compute one module's effect against a pure wave-start snapshot.
// Zero mutation of shared chain counters inside the wave -> true parallel semantics!
function evaluateNode(idx, node, parentCell, snap, triggersBefore, waveSeed, board) {
  const eff = getEffect(node.effectId);
  const { r, c } = cellCoords(idx);
  const lvl = node.level || 1;
  const lf = levelFactor(lvl);
  const localHeat = snap.heat[idx] || 0;
  const heatScale = 1 + localHeat * 0.25;
  const totalHeat = snap.heat.reduce((acc, v) => acc + v, 0);
  const visitedCount = snap.triggers.filter((t) => t > 0).length;
  const uniqueFams = snap.familiesFiredCount;
  const stepApprox = snap.stepCount + 1;
  const occupied = getOccupiedCells(board).filter((i) => i !== idx);

  let poolAdd = bnZero();
  let poolMul = bnOne();
  let multMul = bnOne();
  let expAdd = 0;
  const heatAdds = []; // [{ cell, amount }]
  const capBoosts = []; // [{ cell, amount }]
  let echoAdd = 0;
  let storeCharge = false;
  let growthAdd = 0;
  let targets = [];
  let rng = waveSeed >>> 0;
  const notes = [];

  const prismCount = occupied.filter((i) => getEffect(board[i].effectId).family === 'prism').length + (eff.family === 'prism' ? 1 : 0);

  switch (node.effectId) {
    case 'ignis_spark': {
      poolAdd = bnFrom((20 + localHeat * 10) * lf * heatScale);
      const parity = triggersBefore % 2;
      const cand = parity === 0
        ? [getNeighbor(idx, 0, 1), getNeighbor(idx, 1, 0)]
        : [getNeighbor(idx, 0, -1), getNeighbor(idx, -1, 0)];
      targets = uniqueCells(cand.filter((i) => i >= 0 && board[i]), idx);
      if (!targets.length) targets = getOrthogonals(idx, board).slice(0, 2);
      notes.push(`+${formatBigNum(poolAdd)}`);
      break;
    }

    case 'ignis_furnace': {
      poolAdd = bnFrom((26 + localHeat * 11) * lf * heatScale);
      const orth = getOrthogonals(idx, board);
      for (const n of orth) heatAdds.push({ cell: n, amount: 1 });
      heatAdds.push({ cell: idx, amount: 1 });
      targets = uniqueCells([getNeighbor(idx, 0, -1), getNeighbor(idx, 0, 1)].filter((i) => i >= 0 && board[i]), idx);
      if (!targets.length) targets = orth.slice(0, 1);
      notes.push(`+${formatBigNum(poolAdd)}`, `열기 +1`);
      break;
    }

    case 'ignis_flare': {
      poolAdd = bnFrom((28 + totalHeat * 5) * lf * heatScale);
      targets = getOrthogonals(idx, board);
      heatAdds.push({ cell: idx, amount: 1 });
      notes.push(`+${formatBigNum(poolAdd)}`, `4방향`);
      break;
    }

    case 'ignis_anvil': {
      poolAdd = bnFrom((38 + localHeat * 15) * lf * heatScale);
      const diag = [getNeighbor(idx, -1, 1), getNeighbor(idx, 1, -1)].filter((i) => i >= 0 && board[i]);
      targets = uniqueCells(diag, idx);
      for (const d of targets) heatAdds.push({ cell: d, amount: 1 });
      if (!targets.length) targets = getDiagonals(idx, board).slice(0, 2);
      notes.push(`+${formatBigNum(poolAdd)}`, `대각 가열`);
      break;
    }

    case 'ignis_pyre': {
      poolAdd = bnFrom((54 + totalHeat * 36) * lf * heatScale);
      targets = uniqueCells([cellIndex(r, 0), cellIndex(r, BOARD_COLS - 1)].filter((i) => i >= 0 && board[i]), idx);
      if (!targets.length) targets = getOrthogonals(idx, board).slice(0, 2);
      notes.push(`+${formatBigNum(poolAdd)}`);
      break;
    }

    case 'ignis_nova': {
      const topHeat = occupied
        .slice()
        .sort((a, b) => snap.heat[b] - snap.heat[a] || a - b)
        .slice(0, 3);
      const heatPower = Math.max(1, totalHeat);
      poolAdd = bnFrom(90 * heatPower * lf * heatScale);
      multMul = bnFrom(1 + Math.min(3.5, 0.24 * heatPower * lf));
      targets = uniqueCells(topHeat, idx);
      notes.push(`+${formatBigNum(poolAdd)}`, formatMult(multMul));
      break;
    }

    case 'volt_coil': {
      const m = 1.2 + 0.45 * (lvl - 1) + Math.min(0.8, localHeat * 0.1);
      multMul = bnFrom(m);
      const n = getNearestClockwise(idx, board);
      if (n >= 0 && n !== idx) targets = [n];
      notes.push(formatMult(multMul));
      break;
    }

    case 'volt_splitter': {
      const m = 1.18 + 0.42 * (lvl - 1) + Math.min(0.7, localHeat * 0.09);
      multMul = bnFrom(m);
      const horiz = [getNeighbor(idx, 0, -1), getNeighbor(idx, 0, 1)].filter((i) => i >= 0 && board[i]);
      targets = horiz.length >= 2
        ? uniqueCells(horiz, idx)
        : uniqueCells([...horiz, getNeighbor(idx, -1, 0), getNeighbor(idx, 1, 0)].filter((i) => i >= 0 && board[i]), idx).slice(0, 2);
      notes.push(formatMult(multMul), `분기 ${targets.length}`);
      break;
    }

    case 'volt_amp': {
      const m = (1.35 + 0.35 * uniqueFams) * (1 + 0.36 * (lvl - 1));
      multMul = bnFrom(m);
      const down = getNeighbor(idx, 1, 0, true);
      if (down >= 0 && board[down] && down !== idx) {
        targets = [down];
      } else if (occupied.length) {
        targets = [occupied[0]];
      }
      notes.push(formatMult(multMul));
      break;
    }

    case 'volt_capacitor': {
      if (triggersBefore === 0 && !snap.capStored[idx]) {
        storeCharge = true;
        multMul = bnFrom(1.24 + 0.25 * (lvl - 1));
        targets = uniqueCells([getNeighbor(idx, -1, -1), getNeighbor(idx, 1, 1)].filter((i) => i >= 0 && board[i]), idx);
        notes.push(`충전`, formatMult(multMul));
      } else {
        multMul = bnFrom(2.4 + 1.2 * (lvl - 1) + Math.min(1.5, localHeat * 0.18));
        const diags = getDiagonals(idx, board);
        if (diags.length) {
          targets = diags.slice(0, 2);
        } else {
          targets = getOrthogonals(idx, board).slice(0, 2);
        }
        notes.push(`방전 ${formatMult(multMul)}`);
      }
      break;
    }

    case 'volt_dynamo': {
      const m = (1.28 + Math.min(28, stepApprox) * 0.13) * (1 + 0.38 * (lvl - 1));
      multMul = bnFrom(m);
      const least = occupied
        .slice()
        .sort((a, b) => snap.triggers[a] - snap.triggers[b] || a - b);
      if (least.length) targets = [least[0]];
      notes.push(formatMult(multMul));
      break;
    }

    case 'volt_overdrive': {
      const m = 2.8 + 1.55 * (lvl - 1) + Math.min(2.0, localHeat * 0.22);
      multMul = bnFrom(m);
      targets = occupied.filter(
        (i) => cellCoords(i).r === r && ['volt', 'prism'].includes(getEffect(board[i].effectId).family)
      );
      if (!targets.length) targets = occupied.filter((i) => cellCoords(i).r === r).slice(0, 2);
      notes.push(formatMult(multMul), `과부하`);
      break;
    }

    case 'echo_bell': {
      poolAdd = bnFrom(14 * lf * heatScale);
      multMul = bnFrom(1.16 + 0.26 * (lvl - 1));
      if (parentCell >= 0 && parentCell !== idx && board[parentCell]) {
        targets = [parentCell];
      } else {
        targets = getOrthogonals(idx, board).slice(0, 1);
      }
      notes.push(`+${formatBigNum(poolAdd)}`, formatMult(multMul), `재울림`);
      break;
    }

    case 'echo_mirror': {
      multMul = bnFrom(1.28 + 0.34 * (lvl - 1));
      const sym = cellIndex(BOARD_ROWS - 1 - r, BOARD_COLS - 1 - c);
      const hmir = cellIndex(r, BOARD_COLS - 1 - c);
      targets = uniqueCells([sym, hmir].filter((i) => i >= 0 && board[i]), idx);
      if (!targets.length) targets = getOrthogonals(idx, board).slice(0, 2);
      notes.push(formatMult(multMul), `반사`);
      break;
    }

    case 'echo_pendulum': {
      echoAdd = 1;
      const nextEcho = snap.echoStack + 1;
      multMul = bnFrom(1 + (0.2 + 0.14 * (lvl - 1)) * nextEcho);
      targets = uniqueCells([getNeighbor(idx, -1, 0), getNeighbor(idx, 1, 0)].filter((i) => i >= 0 && board[i]), idx);
      if (!targets.length) targets = getOrthogonals(idx, board).slice(0, 2);
      notes.push(`잔향 ${nextEcho}`, formatMult(multMul));
      break;
    }

    case 'echo_twin': {
      multMul = bnFrom(1.36 + 0.36 * (lvl - 1));
      const poolTargets = occupied
        .filter((i) => ['echo', 'ignis'].includes(getEffect(board[i].effectId).family))
        .sort((a, b) => boardDistance(idx, a) - boardDistance(idx, b) || a - b);
      targets = (poolTargets.length ? poolTargets : occupied).slice(0, 2);
      notes.push(formatMult(multMul), `쌍둥이`);
      break;
    }

    case 'echo_chorus': {
      const m = Math.min(9, 1.18 + visitedCount * 0.36) * (1 + 0.28 * (lvl - 1));
      multMul = bnFrom(m);
      const unvisited = occupied.filter((i) => snap.triggers[i] === 0);
      if (unvisited.length) {
        const pick = pickOne(rng, unvisited);
        rng = pick.state;
        targets = [pick.value];
      } else if (occupied.length) {
        const least = occupied.slice().sort((a, b) => snap.triggers[a] - snap.triggers[b] || a - b);
        targets = [least[0]];
      }
      notes.push(formatMult(multMul));
      break;
    }

    case 'echo_timewell': {
      const orth = getOrthogonals(idx, board);
      for (const n of orth) capBoosts.push({ cell: n, amount: 1 });
      multMul = bnFrom(1.3 + 0.32 * (lvl - 1));
      targets = orth;
      notes.push(`상한 +1`, formatMult(multMul));
      break;
    }

    case 'prism_lens': {
      multMul = bnFrom(1.4 + 0.36 * (lvl - 1));
      expAdd = 0.018 + 0.012 * (lvl - 1);
      targets = occupied.filter((i) => cellCoords(i).r === r);
      notes.push(`^${expAdd.toFixed(3)}`, formatMult(multMul));
      break;
    }

    case 'prism_lattice': {
      const digits = Math.max(0, bnLog10(snap.mult));
      multMul = bnFrom((1.35 + digits * 0.4) * (1 + 0.24 * (lvl - 1)));
      expAdd = 0.014 + 0.01 * (lvl - 1);
      targets = uniqueCells([cellIndex(0, c), cellIndex(BOARD_ROWS - 1, c)].filter((i) => i >= 0 && board[i]), idx);
      notes.push(`^${expAdd.toFixed(3)}`, formatMult(multMul));
      break;
    }

    case 'prism_reactor': {
      poolMul = bnFrom(2.2 + 0.9 * (lvl - 1));
      const best = occupied.slice().sort((a, b) => board[b].level - board[a].level || a - b);
      if (best.length) targets = [best[0]];
      notes.push(`풀 ${formatMult(poolMul)}`);
      break;
    }

    case 'prism_crown': {
      multMul = bnFrom((1.85 + 0.52 * prismCount) * (1 + 0.34 * (lvl - 1)));
      expAdd = 0.028 + 0.018 * (lvl - 1);
      const corners = uniqueCells([cellIndex(0, 0), cellIndex(0, BOARD_COLS - 1), getNeighbor(idx, -1, -1), getNeighbor(idx, -1, 1)].filter((i) => i >= 0 && board[i]), idx);
      targets = corners.slice(0, 2);
      notes.push(`^${expAdd.toFixed(3)}`, formatMult(multMul));
      break;
    }

    case 'prism_seed': {
      const curGrowth = node.growth || 0;
      growthAdd = 0.25;
      poolAdd = bnFrom((24 + curGrowth * 38) * lf);
      multMul = bnFrom(1.22 + Math.min(2.0, curGrowth * 0.22) + 0.22 * (lvl - 1));
      const pv = occupied.filter((i) => ['prism', 'volt'].includes(getEffect(board[i].effectId).family));
      const poolTargets = pv.length ? pv : occupied;
      if (poolTargets.length) {
        const pick = pickOne(rng, poolTargets);
        rng = pick.state;
        targets = [pick.value];
      }
      notes.push(`+${formatBigNum(poolAdd)}`, formatMult(multMul), `성장`);
      break;
    }

    case 'prism_singularity': {
      if (stepApprox >= 6) {
        const m = (1.9 + Math.min(20, stepApprox) * 0.38) * (1 + 0.36 * (lvl - 1));
        multMul = bnFrom(m);
        expAdd = 0.042 + 0.025 * (lvl - 1);
        notes.push(`^${expAdd.toFixed(3)}`, formatMult(multMul), `특이점!`);
      } else {
        poolAdd = bnFrom(120 * lf);
        multMul = bnFrom(1.8 + 0.45 * (lvl - 1));
        notes.push(`+${formatBigNum(poolAdd)}`, formatMult(multMul));
      }
      targets = getDiagonals(idx, board);
      break;
    }

    default:
      break;
  }

  return {
    poolAdd,
    poolMul,
    multMul,
    expAdd,
    heatAdds,
    capBoosts,
    echoAdd,
    storeCharge,
    growthAdd,
    targets: uniqueCells(targets, idx),
    rngState: rng >>> 0,
    note: notes.join(' · '),
  };
}

// Execute a single pulse input synchronously from start to finish.
// Returns { nextState, events, summary } with pure explicit causal DAG deps[].
export function resolvePulse(inputState, startCell) {
  const prevState = cloneState(inputState);
  const board = prevState.board;
  if (
    prevState.status !== 'playing' ||
    prevState.pulsesLeft <= 0 ||
    startCell < 0 ||
    startCell >= BOARD_SIZE ||
    !board[startCell]
  ) {
    return {
      ok: false,
      nextState: prevState,
      events: [],
      summary: {
        steps: 0,
        waves: 0,
        maxParallelWave: 0,
        finalPool: bnZero(),
        finalMult: bnOne(),
        finalExp: 1,
        burstScore: bnZero(),
        prevRoundScore: prevState.roundScore,
        finalRoundScore: prevState.roundScore,
        prevTier: bnTier(prevState.roundScore),
        finalTier: bnTier(prevState.roundScore),
        roundCleared: false,
        tierShifts: 0,
        targetCell: startCell,
      },
    };
  }

  const events = [];
  let nextEventId = 1;
  const emitEvent = (ev) => {
    const id = nextEventId++;
    const full = { id, ...ev };
    events.push(full);
    return full;
  };

  let pool = bnFrom(8);
  let mult = bnOne();
  let exp = 1;
  let echoStack = 0;
  let rngState = prevState.rngState >>> 0;

  const heat = new Array(BOARD_SIZE).fill(0);
  const triggers = new Array(BOARD_SIZE).fill(0);
  const bonusCap = new Array(BOARD_SIZE).fill(0);
  const capStored = new Array(BOARD_SIZE).fill(false);
  const lastTriggerEventByCell = new Array(BOARD_SIZE).fill(-1);
  const familiesFired = new Set();

  let stepCount = 0;
  let maxParallelWave = 0;
  let waveCount = 0;
  let activeLeafIds = [];

  // Depth 0: user input pulse start
  const startEv = emitEvent({
    type: 'pulse_start',
    deps: [],
    parentId: null,
    parentCell: -1,
    cellIndex: startCell,
    effectId: board[startCell].effectId,
    family: getEffect(board[startCell].effectId).family,
    stepIndex: 0,
    waveDepth: 0,
    waveIndex: -1,
    note: '임펄스 주입',
    snapshot: {
      pool: bnFrom(pool),
      mult: bnFrom(mult),
      exp,
      chainTotal: computeChainTotal(pool, mult, exp),
      roundScore: bnFrom(prevState.roundScore),
      tier: bnTier(prevState.roundScore),
      stepCount: 0,
      echoStack: 0,
    },
  });

  // Frontier entries for causal BFS waves: { cell, parentId, parentCell }
  let frontier = [{ cell: startCell, parentId: startEv.id, parentCell: -1 }];

  while (frontier.length > 0 && stepCount < HARD_CHAIN_STEPS) {
    // Deduplicate same-cell arrivals inside the same wave, combining converging parents into deps[]
    const grouped = new Map();
    for (const item of frontier) {
      if (item.cell < 0 || item.cell >= BOARD_SIZE || !board[item.cell]) continue;
      if (!grouped.has(item.cell)) {
        grouped.set(item.cell, { cell: item.cell, parentIds: [item.parentId], parentCell: item.parentCell });
      } else {
        const g = grouped.get(item.cell);
        if (!g.parentIds.includes(item.parentId)) g.parentIds.push(item.parentId);
      }
    }

    // Filter cells that still have trigger budget
    const ready = [];
    const sortedKeys = Array.from(grouped.keys()).sort((a, b) => a - b);
    for (const cell of sortedKeys) {
      if (stepCount + ready.length >= HARD_CHAIN_STEPS) break;
      const node = board[cell];
      const cap = nodeCap(node, bonusCap[cell]);
      if (triggers[cell] < cap) {
        ready.push(grouped.get(cell));
      }
    }

    if (!ready.length) break;

    const currentWaveIdx = waveCount++;
    if (ready.length > maxParallelWave) maxParallelWave = ready.length;

    // Pure wave-start snapshot so siblings in the same wave genuinely have zero hidden dependency!
    const snap = {
      pool: bnFrom(pool),
      mult: bnFrom(mult),
      exp,
      echoStack,
      stepCount,
      heat: heat.slice(),
      triggers: triggers.slice(),
      capStored: capStored.slice(),
      familiesFiredCount: Math.max(1, familiesFired.size),
    };

    // Wave delta accumulators (merged commutatively after the wave finishes)
    let wavePoolAdd = bnZero();
    let wavePoolMul = bnOne();
    let waveMultMul = bnOne();
    let waveExpAdd = 0;
    let waveEchoAdd = 0;
    const waveHeatAdds = [];
    const waveCapBoosts = [];
    const waveStores = [];
    const waveGrowths = [];
    const waveTriggerIds = [];
    const nextFrontier = [];
    const consumedParentIds = new Set();

    // Advance wave RNG deterministically
    for (let i = 0; i < ready.length; i++) {
      const entry = ready[i];
      const cell = entry.cell;
      const node = board[cell];
      const eff = getEffect(node.effectId);

      // Explicit DAG deps: causal parent event(s) + prior activation of the SAME cell (no self-overlap)
      const deps = entry.parentIds.slice();
      for (const pid of entry.parentIds) consumedParentIds.add(pid);
      if (lastTriggerEventByCell[cell] >= 0 && !deps.includes(lastTriggerEventByCell[cell])) {
        deps.push(lastTriggerEventByCell[cell]);
      }

      const trigBefore = triggers[cell];
      const waveSeed = (rngState ^ Math.imul(cell + 1, 2654435761) ^ Math.imul(currentWaveIdx + 1, 1597334677)) >>> 0;
      const res = evaluateNode(cell, node, entry.parentCell, snap, trigBefore, waveSeed, board);
      rngState = res.rngState;

      // Accumulate pure commutative wave deltas
      wavePoolAdd = bnAdd(wavePoolAdd, res.poolAdd);
      wavePoolMul = bnMul(wavePoolMul, res.poolMul);
      waveMultMul = bnMul(waveMultMul, res.multMul);
      waveExpAdd += res.expAdd;
      waveEchoAdd += res.echoAdd;
      for (const h of res.heatAdds) waveHeatAdds.push(h);
      for (const cb of res.capBoosts) waveCapBoosts.push(cb);
      if (res.storeCharge) waveStores.push(cell);
      if (res.growthAdd > 0) waveGrowths.push({ cell, amount: res.growthAdd });

      stepCount += 1;
      triggers[cell] += 1;
      familiesFired.add(eff.family);

      const ev = emitEvent({
        type: 'node_trigger',
        deps,
        parentId: entry.parentIds[0],
        parentIds: entry.parentIds.slice(),
        parentCell: entry.parentCell,
        cellIndex: cell,
        effectId: node.effectId,
        family: eff.family,
        level: node.level,
        stepIndex: stepCount,
        waveDepth: currentWaveIdx + 1,
        waveIndex: currentWaveIdx,
        waveSize: ready.length,
        triggerCount: triggers[cell],
        triggerCap: nodeCap(node, bonusCap[cell]),
        targets: res.targets.slice(),
        poolAdd: res.poolAdd,
        poolMul: res.poolMul,
        multMul: res.multMul,
        expAdd: res.expAdd,
        heatAdds: res.heatAdds.slice(),
        capBoosts: res.capBoosts.slice(),
        note: res.note,
        // Tentative per-event snapshot is replaced with wave-end accurate state below
        snapshot: null,
      });

      lastTriggerEventByCell[cell] = ev.id;
      waveTriggerIds.push(ev.id);

      for (const targetCell of res.targets) {
        nextFrontier.push({ cell: targetCell, parentId: ev.id, parentCell: cell });
      }
    }

    // Apply merged wave deltas commutatively (poolAdd -> poolMul, multMul, expAdd capped sensibly)
    pool = bnMul(bnAdd(pool, wavePoolAdd), wavePoolMul);
    mult = bnMul(mult, waveMultMul);
    exp = Math.min(1.85, Number((exp + waveExpAdd).toFixed(6)));
    echoStack += waveEchoAdd;
    for (const h of waveHeatAdds) heat[h.cell] = Math.min(12, heat[h.cell] + h.amount);
    for (const cb of waveCapBoosts) bonusCap[cb.cell] = Math.min(HARD_NODE_CAP - BASE_NODE_CAP, bonusCap[cb.cell] + cb.amount);
    for (const sc of waveStores) capStored[sc] = true;
    for (const g of waveGrowths) board[g.cell].growth = Number(((board[g.cell].growth || 0) + g.amount).toFixed(4));

    const waveTotal = computeChainTotal(pool, mult, exp);
    const waveSnap = {
      pool: bnFrom(pool),
      mult: bnFrom(mult),
      exp,
      chainTotal: waveTotal,
      roundScore: bnFrom(prevState.roundScore),
      tier: bnTier(waveTotal),
      stepCount,
      echoStack,
      boardHeat: heat.reduce((a, b) => a + b, 0),
    };

    // Attach accurate post-wave snapshot to every event in this wave
    for (const eid of waveTriggerIds) {
      events[eid - 1].snapshot = waveSnap;
    }

    // Update leaf tracking so chain_hold depends on every leaf node_trigger!
    activeLeafIds = activeLeafIds.filter((id) => !consumedParentIds.has(id)).concat(waveTriggerIds);
    frontier = nextFrontier;
  }

  // Fallback leaf safety
  if (!activeLeafIds.length) activeLeafIds = [startEv.id];

  // Global barrier: Act 4 Breath-Hold ("숨을 멈추고 터뜨려요")
  const burstScore = computeChainTotal(pool, mult, exp);
  const prevRoundScore = bnFrom(prevState.roundScore);
  const finalRoundScore = bnAdd(prevRoundScore, burstScore);
  const prevTier = bnTier(prevRoundScore);
  const finalTier = bnTier(finalRoundScore);
  const tierShifts = Math.max(0, finalTier - prevTier);

  const holdEv = emitEvent({
    type: 'chain_hold',
    deps: activeLeafIds.slice(),
    parentId: activeLeafIds[activeLeafIds.length - 1],
    parentCell: -1,
    cellIndex: -1,
    effectId: null,
    family: 'gold',
    stepIndex: stepCount,
    waveDepth: waveCount + 1,
    waveIndex: waveCount,
    note: `${formatBigNum(burstScore)} 결집`,
    snapshot: {
      pool: bnFrom(pool),
      mult: bnFrom(mult),
      exp,
      chainTotal: burstScore,
      roundScore: prevRoundScore,
      tier: prevTier,
      stepCount,
      echoStack,
    },
  });

  // Act 5: Climax Detonation into round score
  const burstEv = emitEvent({
    type: 'chain_burst',
    deps: [holdEv.id],
    parentId: holdEv.id,
    parentCell: -1,
    cellIndex: -1,
    effectId: null,
    family: 'gold',
    stepIndex: stepCount,
    waveDepth: waveCount + 2,
    waveIndex: waveCount + 1,
    burstScore: bnFrom(burstScore),
    note: `+${formatBigNum(burstScore)}`,
    snapshot: {
      pool: bnFrom(pool),
      mult: bnFrom(mult),
      exp,
      chainTotal: burstScore,
      roundScore: finalRoundScore,
      tier: finalTier,
      stepCount,
      echoStack,
    },
  });

  let lastBarrierId = burstEv.id;
  if (tierShifts > 0) {
    const tierEv = emitEvent({
      type: 'tier_shift',
      deps: [burstEv.id],
      parentId: burstEv.id,
      parentCell: -1,
      cellIndex: -1,
      effectId: null,
      family: 'gold',
      stepIndex: stepCount,
      waveDepth: waveCount + 3,
      waveIndex: waveCount + 2,
      fromTier: prevTier,
      toTier: finalTier,
      note: `표시 계층 상승 T${prevTier}→T${finalTier}`,
      snapshot: {
        pool: bnFrom(pool),
        mult: bnFrom(mult),
        exp,
        chainTotal: burstScore,
        roundScore: finalRoundScore,
        tier: finalTier,
        stepCount,
        echoStack,
      },
    });
    lastBarrierId = tierEv.id;
  }

  // Update committed engine state
  const nextState = cloneState(prevState);
  nextState.roundScore = finalRoundScore;
  nextState.pulsesLeft = prevState.pulsesLeft - 1;
  nextState.rngState = rngState >>> 0;
  nextState.totalChains = prevState.totalChains + 1;
  nextState.bestChainSteps = Math.max(prevState.bestChainSteps, stepCount);
  if (bnCmp(burstScore, prevState.bestBurst) > 0) {
    nextState.bestBurst = bnFrom(burstScore);
  }
  nextState.board = board;

  const roundCleared = bnCmp(finalRoundScore, prevState.target) >= 0;

  if (roundCleared) {
    const clearBonus = 4 + nextState.pulsesLeft * 2 + Math.floor(nextState.round * 0.6);
    nextState.coins += clearBonus;
    if (nextState.mode === 'play') {
      if (nextState.round >= MAX_ROUNDS) {
        nextState.status = 'victory';
      } else {
        nextState.status = 'workshop';
        const ws = generateWorkshopChoices(nextState);
        nextState.workshopChoices = ws.choices;
        nextState.rngState = ws.rngState;
      }
    } else {
      nextState.status = 'victory';
    }
    emitEvent({
      type: 'round_clear',
      deps: [lastBarrierId],
      parentId: lastBarrierId,
      parentCell: -1,
      cellIndex: -1,
      effectId: null,
      family: 'gold',
      stepIndex: stepCount,
      waveDepth: waveCount + 4,
      waveIndex: waveCount + 3,
      bonusCoins: clearBonus,
      note: `라운드 ${prevState.round} 돌파 (+${clearBonus} 코인)`,
      snapshot: {
        pool: bnFrom(pool),
        mult: bnFrom(mult),
        exp,
        chainTotal: burstScore,
        roundScore: finalRoundScore,
        tier: finalTier,
        stepCount,
        echoStack,
      },
    });
  } else if (nextState.pulsesLeft <= 0) {
    nextState.status = 'gameover';
  }

  return {
    ok: true,
    nextState,
    events,
    summary: {
      steps: stepCount,
      waves: waveCount,
      maxParallelWave,
      finalPool: pool,
      finalMult: mult,
      finalExp: exp,
      burstScore,
      prevRoundScore,
      finalRoundScore,
      prevTier,
      finalTier,
      roundCleared,
      tierShifts,
      targetCell: startCell,
      echoStack,
      finalHeat: heat.reduce((a, b) => a + b, 0),
    },
  };
}

export function generateWorkshopChoices(state) {
  let rng = state.rngState >>> 0;
  const maxTier = state.round <= 1 ? 2 : 3;
  const eligible = EFFECTS.filter((e) => e.tier <= maxTier);
  const choices = [];
  const usedIds = new Set();

  // Slot 1: reliable Engine builder (Ignis or Volt)
  const slot1Pool = eligible.filter((e) => e.family === 'ignis' || e.family === 'volt');
  const p1 = pickOne(rng, slot1Pool);
  rng = p1.state;
  choices.push({ effectId: p1.value.id, cost: Math.max(0, p1.value.cost - 3) });
  usedIds.add(p1.value.id);

  // Slot 2: Chain / Exponent scaler (Echo or Prism)
  const slot2Pool = eligible.filter(
    (e) => !usedIds.has(e.id) && (e.family === 'echo' || (state.round >= 2 && e.family === 'prism'))
  );
  const p2 = pickOne(rng, slot2Pool.length ? slot2Pool : eligible.filter((e) => !usedIds.has(e.id)));
  rng = p2.state;
  choices.push({ effectId: p2.value.id, cost: Math.max(0, p2.value.cost - 3) });
  usedIds.add(p2.value.id);

  // Slot 3: High-synergy wildcard (prefer Prism/Tier 3 late)
  const slot3Pool = eligible.filter(
    (e) => !usedIds.has(e.id) && (state.round >= 4 ? e.tier >= 2 : true)
  );
  const p3 = pickOne(rng, slot3Pool.length ? slot3Pool : eligible.filter((e) => !usedIds.has(e.id)));
  rng = p3.state;
  choices.push({ effectId: p3.value.id, cost: Math.max(0, p3.value.cost - 3) });

  return { choices, rngState: rng >>> 0 };
}

export function swapCells(state, a, b) {
  if (a === b || a < 0 || b < 0 || a >= BOARD_SIZE || b >= BOARD_SIZE) return state;
  const next = cloneState(state);
  const tmp = next.board[a];
  next.board[a] = next.board[b];
  next.board[b] = tmp;
  return next;
}

export function placeWorkshopModule(state, choiceIndex, targetCell, advance = true) {
  if (state.status !== 'workshop') return { ok: false, state };
  const choice = state.workshopChoices[choiceIndex];
  if (!choice || targetCell < 0 || targetCell >= BOARD_SIZE) return { ok: false, state };
  const next = cloneState(state);
  const existing = next.board[targetCell];
  const baseLvl = next.round >= 7 ? 3 : next.round >= 4 ? 2 : 1;
  if (existing && existing.effectId === choice.effectId) {
    // Fuse upgrade!
    next.board[targetCell] = {
      effectId: existing.effectId,
      level: Math.min(4, existing.level + 1),
      growth: (existing.growth || 0) + 0.5,
    };
  } else {
    next.board[targetCell] = makeNode(choice.effectId, baseLvl, 0);
  }
  if (advance) {
    next.round = Math.min(MAX_ROUNDS, next.round + 1);
    next.target = getRoundTarget(next.round);
    next.roundScore = bnZero();
    next.pulsesLeft = PULSES_PER_ROUND;
    next.status = 'playing';
    next.workshopChoices = [];
  } else {
    next.workshopChoices = next.workshopChoices.filter((_, i) => i !== choiceIndex);
  }
  return { ok: true, state: next };
}

export function upgradeNodeWithCoins(state, targetCell, cost = 5) {
  if (state.status !== 'workshop' || state.coins < cost) return { ok: false, state };
  const node = state.board[targetCell];
  if (!node || node.level >= 4) return { ok: false, state };
  const next = cloneState(state);
  next.coins -= cost;
  next.board[targetCell].level += 1;
  return { ok: true, state: next };
}

export function skipWorkshopAndNextRound(state) {
  if (state.status !== 'workshop') return state;
  const next = cloneState(state);
  // Bonus: upgrade a random existing node by +1 level (up to 4) for skipping new slot!
  const occ = getOccupiedCells(next.board);
  if (occ.length) {
    const r = pickOne(next.rngState, occ);
    next.rngState = r.state;
    const node = next.board[r.value];
    node.level = Math.min(4, node.level + 1);
  }
  next.round = Math.min(MAX_ROUNDS, next.round + 1);
  next.target = getRoundTarget(next.round);
  next.roundScore = bnZero();
  next.pulsesLeft = PULSES_PER_ROUND;
  next.status = 'playing';
  next.workshopChoices = [];
  return next;
}

export { DEMO_TRIGGER_CELL };
