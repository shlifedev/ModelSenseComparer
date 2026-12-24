#!/usr/bin/env node
// CLI balance simulator running the exact same engine & data modules as the browser build.
// Usage: node sim.mjs --runs 5000 --seed 1 [--bot both|smart|random] [--json]

import { performance } from 'node:perf_hooks';
import { CARD_DEFS, CARD_MAP } from './src/data/cards.js';
import { ENEMY_MAP } from './src/data/enemies.js';
import { RELIC_MAP } from './src/data/relics.js';
import { TOTAL_FLOORS } from './src/map.js';
import { playFullRun } from './src/bot.js';

function parseArgs(argv) {
  const args = { runs: 5000, seed: 1, bot: 'both', json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--runs' && argv[i + 1]) args.runs = Math.max(1, parseInt(argv[++i], 10));
    else if (a === '--seed' && argv[i + 1]) args.seed = parseInt(argv[++i], 10) || 1;
    else if (a === '--bot' && argv[i + 1]) args.bot = argv[++i];
    else if (a === '--json') args.json = true;
  }
  return args;
}

function simulateBot(botType, runs, baseSeed) {
  const t0 = performance.now();
  let wins = 0;
  let totalFloor = 0;
  let totalTurns = 0;
  let totalCombats = 0;
  let totalChords = 0;
  let totalShatters = 0;
  let totalLoopBreaks = 0;

  const floorDeaths = new Array(TOTAL_FLOORS + 1).fill(0);
  const killedBy = {};

  // Per-card tracking
  const cardStats = {};
  for (const c of CARD_DEFS) {
    cardStats[c.id] = {
      id: c.id,
      name: c.name,
      rarity: c.rarity,
      offered: 0,
      picked: 0,
      pickedRuns: 0,
      pickedWins: 0,
      skippedRuns: 0,
      skippedWins: 0,
      heldRuns: 0,
      heldWins: 0,
      notHeldRuns: 0,
      notHeldWins: 0,
    };
  }

  // Per-relic tracking
  const relicStats = {};
  for (const r of Object.values(RELIC_MAP)) {
    relicStats[r.id] = { id: r.id, name: r.name, rarity: r.rarity, held: 0, wins: 0 };
  }

  for (let i = 0; i < runs; i++) {
    const seed = (baseSeed * 10007 + i) >>> 0;
    const state = playFullRun({ seed, botType });
    const won = state.screen === 'victory';
    if (won) wins++;
    else {
      const f = Math.min(TOTAL_FLOORS, Math.max(1, state.floor || 1));
      floorDeaths[f]++;
      const killer = state.metrics.killedBy || 'unknown';
      killedBy[killer] = (killedBy[killer] || 0) + 1;
    }

    totalFloor += state.floor;
    totalTurns += state.metrics.totalTurns;
    totalCombats += state.metrics.combatsWon;
    totalChords += state.metrics.chords;
    totalShatters += state.metrics.shatters;
    totalLoopBreaks += state.metrics.loopBreaks;

    const heldSet = new Set(state.deck.map((c) => c.defId));
    for (const c of CARD_DEFS) {
      const st = cardStats[c.id];
      const off = state.metrics.offeredCards[c.id] || 0;
      const pck = state.metrics.pickedCards[c.id] || 0;
      st.offered += off;
      st.picked += pck;
      if (off > 0) {
        if (pck > 0) {
          st.pickedRuns++;
          if (won) st.pickedWins++;
        } else {
          st.skippedRuns++;
          if (won) st.skippedWins++;
        }
      }
      if (heldSet.has(c.id)) {
        st.heldRuns++;
        if (won) st.heldWins++;
      } else {
        st.notHeldRuns++;
        if (won) st.notHeldWins++;
      }
    }

    for (const r of state.relics) {
      if (relicStats[r.id]) {
        relicStats[r.id].held++;
        if (won) relicStats[r.id].wins++;
      }
    }
  }

  const elapsedMs = performance.now() - t0;
  const winRate = (wins / runs) * 100;

  const cards = Object.values(cardStats)
    .filter((c) => c.rarity !== 'starter')
    .map((c) => {
      const pickRate = c.offered > 0 ? (c.picked / c.offered) * 100 : 0;
      const heldWr = c.heldRuns > 0 ? (c.heldWins / c.heldRuns) * 100 : 0;
      const notHeldWr = c.notHeldRuns > 0 ? (c.notHeldWins / c.notHeldRuns) * 100 : 0;
      const rawDelta = c.heldRuns >= 10 && c.notHeldRuns >= 10 ? heldWr - notHeldWr : 0;
      const pickedWr = c.pickedRuns > 0 ? (c.pickedWins / c.pickedRuns) * 100 : 0;
      const skippedWr = c.skippedRuns > 0 ? (c.skippedWins / c.skippedRuns) * 100 : 0;
      const condDelta = c.pickedRuns >= 10 && c.skippedRuns >= 10 ? pickedWr - skippedWr : 0;
      return {
        ...c,
        pickRate,
        heldWr,
        notHeldWr,
        rawDelta,
        pickedWr,
        skippedWr,
        condDelta,
      };
    })
    .sort((a, b) => b.condDelta - a.condDelta);

  return {
    botType,
    runs,
    seed: baseSeed,
    wins,
    losses: runs - wins,
    winRate,
    avgFloor: totalFloor / runs,
    avgCombatsWon: totalCombats / runs,
    avgTurnsPerRun: totalTurns / runs,
    avgChords: totalChords / runs,
    avgShatters: totalShatters / runs,
    loopBreaks: totalLoopBreaks,
    elapsedMs,
    floorDeaths,
    killedBy,
    cards,
    relics: Object.values(relicStats)
      .filter((r) => r.held >= 15)
      .map((r) => ({ ...r, wr: (r.wins / r.held) * 100 }))
      .sort((a, b) => b.wr - a.wr),
  };
}

function pct(v) {
  return `${v.toFixed(1)}%`;
}

function printReport(res) {
  console.log(`\n============================================================`);
  console.log(`봇: ${res.botType === 'smart' ? '스마트 봇 (수 읽기)' : '무작위 봇'} | 판수: ${res.runs} | 시드: ${res.seed} | 소요: ${(res.elapsedMs / 1000).toFixed(2)}s`);
  console.log(`------------------------------------------------------------`);
  console.log(`승리: ${res.wins} / ${res.runs} (${pct(res.winRate)}) | 평균 도달 층: ${res.avgFloor.toFixed(2)}/${TOTAL_FLOORS}`);
  console.log(`평균 승리 전투: ${res.avgCombatsWon.toFixed(2)} | 평균 턴 수: ${res.avgTurnsPerRun.toFixed(1)} | 평균 화음: ${res.avgChords.toFixed(1)} | 평균 파열: ${res.avgShatters.toFixed(1)} | 루프 차단: ${res.loopBreaks}`);

  console.log(`\n[층별 사망 분포]`);
  const maxDeath = Math.max(1, ...res.floorDeaths);
  for (let f = 1; f <= TOTAL_FLOORS; f++) {
    const d = res.floorDeaths[f];
    const bar = '█'.repeat(Math.round((d / maxDeath) * 26));
    const share = (d / res.runs) * 100;
    console.log(`  ${String(f).padStart(2)}층: ${String(d).padStart(4)} (${pct(share).padStart(5)}) ${bar}`);
  }

  console.log(`\n[주요 사망 원인 Top 8]`);
  const topKillers = Object.entries(res.killedBy).sort((a, b) => b[1] - a[1]).slice(0, 8);
  for (const [id, count] of topKillers) {
    const label = ENEMY_MAP[id]?.name || id;
    console.log(`  ${label.padEnd(14)} ${String(count).padStart(4)}회 (${pct((count / res.runs) * 100)})`);
  }

  if (res.botType === 'smart') {
    console.log(`\n[카드별 채택률 및 승률 기여도 (전체 ${res.cards.length}장, 기여도 내림차순)]`);
    console.log(`  ${'카드명'.padEnd(14)} ${'등급'.padEnd(8)} ${'제안'.padStart(5)} ${'채택률'.padStart(7)} ${'보유승률'.padStart(8)} ${'기여(조건부)'.padStart(11)} ${'기여(단순)'.padStart(10)}`);
    const over15 = [];
    for (const c of res.cards) {
      const flag = c.condDelta > 15 ? ' !>15%p' : '';
      if (c.condDelta > 15) over15.push(c);
      console.log(
        `  ${c.name.padEnd(12)} ${c.rarity.padEnd(8)} ${String(c.offered).padStart(5)} ${pct(c.pickRate).padStart(7)} ${pct(c.heldWr).padStart(8)} ${(c.condDelta >= 0 ? '+' : '') + c.condDelta.toFixed(1) + '%p'}${flag ? flag : ''}`.padEnd(64) +
        `  ${(c.rawDelta >= 0 ? '+' : '') + c.rawDelta.toFixed(1) + '%p'}`
      );
    }
    if (over15.length) {
      console.log(`\n⚠ 조건부 승률 기여도 +15%p 초과 카드 (${over15.length}장): ${over15.map((c) => `${c.name}(+${c.condDelta.toFixed(1)}%p)`).join(', ')}`);
    } else {
      console.log(`\n✓ 모든 비-시작 카드의 조건부 승률 기여도가 +15%p 이하입니다.`);
    }

    const rawOver15 = res.cards.filter((c) => c.rawDelta > 15);
    if (rawOver15.length) {
      console.log(`ℹ 단순(생존편향 포함) +15%p 초과: ${rawOver15.map((c) => `${c.name}(+${c.rawDelta.toFixed(1)}%p)`).join(', ')}`);
    }
  }
}

const args = parseArgs(process.argv.slice(2));
const results = {};

if (args.bot === 'both' || args.bot === 'random') {
  results.random = simulateBot('random', args.runs, args.seed);
}
if (args.bot === 'both' || args.bot === 'smart') {
  results.smart = simulateBot('smart', args.runs, args.seed);
}

if (args.json) {
  console.log(JSON.stringify(results, null, 2));
} else {
  if (results.random) printReport(results.random);
  if (results.smart) printReport(results.smart);
  console.log(`\n[목표 판정]`);
  if (results.smart) {
    const ok = results.smart.winRate >= 35 && results.smart.winRate <= 55;
    console.log(`  스마트 봇 승률 35~55%: ${pct(results.smart.winRate)} -> ${ok ? '통과' : '조정 필요'}`);
  }
  if (results.random) {
    const ok = results.random.winRate <= 2;
    console.log(`  무작위 봇 승률 ≤2%: ${pct(results.random.winRate)} -> ${ok ? '통과' : '조정 필요'}`);
  }
}
