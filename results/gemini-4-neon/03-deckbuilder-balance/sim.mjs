#!/usr/bin/env node
// Chrono Spire CLI Balance Simulator
// Usage: node sim.mjs --runs 5000 --seed 1 [--bot both|smart|random] [--json]
// Runs the EXACT same engine, data, and bots as the browser game.

import { createRegistry } from './src/data/registry.js';
import { createRng } from './src/engine/rng.js';
import { createRun } from './src/engine/run.js';
import { TOTAL_FLOORS } from './src/engine/map.js';
import { runRandomBotToCompletion } from './src/bot/randomBot.js';
import { runSmartBotToCompletion } from './src/bot/smartBot.js';

function parseArgs(argv) {
  const args = { runs: 5000, seed: 1, bot: 'both', json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--runs' && argv[i + 1]) args.runs = Math.max(1, parseInt(argv[++i], 10) || 5000);
    else if (a === '--seed' && argv[i + 1]) args.seed = parseInt(argv[++i], 10) || 1;
    else if (a === '--bot' && argv[i + 1]) args.bot = argv[++i];
    else if (a === '--json') args.json = true;
  }
  return args;
}

function simulateBot(botName, runs, baseSeed, registry) {
  const t0 = performance.now();
  let wins = 0;
  let act1Clears = 0;
  let totalFloor = 0;
  let totalDeckSize = 0;
  let totalCrescendos = 0;
  const deathByFloor = new Array(TOTAL_FLOORS + 1).fill(0);

  // Per-card stats across all runs
  const cardStats = {};
  for (let i = 0; i < registry.collectibleCards.length; i++) {
    const c = registry.collectibleCards[i];
    cardStats[c.id] = {
      id: c.id,
      name: c.name,
      rarity: c.rarity,
      type: c.type,
      offered: 0,
      picked: 0,
      runsWith: 0,
      winsWith: 0,
      runsOfferedPicked: 0,
      winsOfferedPicked: 0,
      runsOfferedSkipped: 0,
      winsOfferedSkipped: 0,
    };
  }

  for (let i = 0; i < runs; i++) {
    const runSeed = baseSeed * 1000003 + i * 7919 + 17;
    const run = createRun(runSeed, registry, { headless: true });

    if (botName === 'random') {
      const botRng = createRng(runSeed ^ 0x5f3759df);
      runRandomBotToCompletion(run, botRng, registry);
    } else {
      runSmartBotToCompletion(run, registry);
    }

    const won = run.phase === 'victory';
    if (won) wins++;
    else {
      const fl = Math.min(TOTAL_FLOORS, Math.max(1, run.stats.floorDied || run.floor || 1));
      deathByFloor[fl]++;
    }
    if (won || run.floor > 7) act1Clears++;
    totalFloor += won ? TOTAL_FLOORS : (run.floor || 1);
    totalDeckSize += run.deck.length;
    totalCrescendos += run.stats.crescendosTotal || 0;

    // Collect offered / picked counts per run
    const inDeck = new Set();
    for (let d = 0; d < run.deck.length; d++) {
      const cid = run.deck[d].cardId;
      if (cardStats[cid]) inDeck.add(cid);
    }
    for (const cid of inDeck) {
      cardStats[cid].runsWith++;
      if (won) cardStats[cid].winsWith++;
    }

    const offeredSet = new Set();
    const pickedSet = new Set();
    for (let k = 0; k < run.stats.cardsOffered.length; k++) {
      const cid = run.stats.cardsOffered[k];
      if (cardStats[cid]) {
        cardStats[cid].offered++;
        offeredSet.add(cid);
      }
    }
    for (let k = 0; k < run.stats.cardsPickedFromOffer.length; k++) {
      const cid = run.stats.cardsPickedFromOffer[k];
      if (cardStats[cid]) {
        cardStats[cid].picked++;
        pickedSet.add(cid);
      }
    }
    for (const cid of offeredSet) {
      if (pickedSet.has(cid)) {
        cardStats[cid].runsOfferedPicked++;
        if (won) cardStats[cid].winsOfferedPicked++;
      } else {
        cardStats[cid].runsOfferedSkipped++;
        if (won) cardStats[cid].winsOfferedSkipped++;
      }
    }
  }

  const elapsedMs = performance.now() - t0;
  const winRate = (wins / runs) * 100;

  // Finalize per-card metrics
  const cardsReport = Object.values(cardStats).map((s) => {
    const runsWithout = runs - s.runsWith;
    const winsWithout = wins - s.winsWith;
    const wrWith = s.runsWith > 0 ? (s.winsWith / s.runsWith) * 100 : 0;
    const wrWithout = runsWithout > 0 ? (winsWithout / runsWithout) * 100 : winRate;
    const rawDelta = s.runsWith > 0 ? wrWith - wrWithout : 0;

    const wrOffPicked = s.runsOfferedPicked > 0 ? (s.winsOfferedPicked / s.runsOfferedPicked) * 100 : 0;
    const wrOffSkipped = s.runsOfferedSkipped > 0 ? (s.winsOfferedSkipped / s.runsOfferedSkipped) * 100 : 0;
    const offeredDelta =
      s.runsOfferedPicked > 0 && s.runsOfferedSkipped > 0 ? wrOffPicked - wrOffSkipped : 0;

    const pickRate = s.offered > 0 ? (s.picked / s.offered) * 100 : 0;
    const deckPresence = (s.runsWith / runs) * 100;

    return {
      ...s,
      pickRate,
      deckPresence,
      wrWith,
      rawDelta,
      offeredDelta,
    };
  });

  cardsReport.sort((a, b) => b.rawDelta - a.rawDelta);

  return {
    botName,
    runs,
    wins,
    winRate,
    act1ClearRate: (act1Clears / runs) * 100,
    avgFloor: totalFloor / runs,
    avgDeckSize: totalDeckSize / runs,
    avgCrescendos: totalCrescendos / runs,
    deathByFloor,
    cardsReport,
    elapsedMs,
  };
}

function pad(str, len) {
  const s = String(str);
  return s.length >= len ? s : s + ' '.repeat(len - s.length);
}

function padLeft(str, len) {
  const s = String(str);
  return s.length >= len ? s : ' '.repeat(len - s.length) + s;
}

function printReport(smart, random, args) {
  console.log('========================================================================');
  console.log(` CHRONO SPIRE BALANCE SIMULATOR  |  runs=${args.runs}  seed=${args.seed}`);
  console.log('========================================================================');

  if (random) {
    const ok = random.winRate <= 2.0;
    console.log(
      `\n[무작위 봇 (Random Bot)] (${(random.elapsedMs / 1000).toFixed(2)}s)`
    );
    console.log(
      `  승률: ${random.winRate.toFixed(2)}% (${random.wins}/${random.runs})  [목표 <= 2.0%: ${ok ? 'PASS' : 'FAIL'}]`
    );
    console.log(
      `  1막 통과율: ${random.act1ClearRate.toFixed(2)}%  |  평균 도달층: ${random.avgFloor.toFixed(2)}층  |  평균 덱 크기: ${random.avgDeckSize.toFixed(1)}`
    );
    printDeathDist(random);
  }

  if (smart) {
    const wrOk = smart.winRate >= 35.0 && smart.winRate <= 55.0;
    const outliersRaw = smart.cardsReport.filter((c) => c.runsWith >= 20 && c.rawDelta > 15.0);
    const outliersOff = smart.cardsReport.filter(
      (c) => c.runsOfferedPicked >= 20 && c.offeredDelta > 15.0
    );

    console.log(
      `\n[수 읽기 봇 (Smart Bot)] (${(smart.elapsedMs / 1000).toFixed(2)}s)`
    );
    console.log(
      `  승률: ${smart.winRate.toFixed(2)}% (${smart.wins}/${smart.runs})  [목표 35~55%: ${wrOk ? 'PASS' : 'FAIL'}]`
    );
    console.log(
      `  1막 통과율: ${smart.act1ClearRate.toFixed(2)}%  |  평균 도달층: ${smart.avgFloor.toFixed(2)}층  |  평균 덱 크기: ${smart.avgDeckSize.toFixed(1)}  |  판당 평균 절정: ${smart.avgCrescendos.toFixed(1)}회`
    );
    console.log(
      `  +15%p 초과 카드: 보유기준 ${outliersRaw.length}장 / 제시대비 ${outliersOff.length}장  [${outliersRaw.length === 0 && outliersOff.length === 0 ? 'PASS' : 'FAIL'}]`
    );
    printDeathDist(smart);

    console.log('\n[카드별 채택률 및 승률 기여도 (수 읽기 봇, 보유기준 내림차순)]');
    console.log(
      '  카드 ID               등급      채택률   보유율   보유승률   승률기여(보유)  승률기여(제시)  표본'
    );
    console.log(
      '  -----------------------------------------------------------------------------------------------'
    );
    for (const c of smart.cardsReport) {
      const flag = c.rawDelta > 15.0 || c.offeredDelta > 15.0 ? '  <!>' : '';
      const rawSign = c.rawDelta >= 0 ? '+' : '';
      const offSign = c.offeredDelta >= 0 ? '+' : '';
      console.log(
        `  ${pad(c.id, 20)}  ${pad(c.rarity, 8)} ${padLeft(c.pickRate.toFixed(1) + '%', 7)}  ${padLeft(c.deckPresence.toFixed(1) + '%', 6)}   ${padLeft(c.wrWith.toFixed(1) + '%', 6)}    ${padLeft(rawSign + c.rawDelta.toFixed(2) + '%p', 12)}   ${padLeft(offSign + c.offeredDelta.toFixed(2) + '%p', 12)}  ${padLeft(c.runsWith, 4)}${flag}`
      );
    }
  }
  console.log('\n========================================================================');
}

function printDeathDist(rep) {
  console.log('  층별 사망 분포:');
  for (let f = 1; f <= TOTAL_FLOORS; f++) {
    const cnt = rep.deathByFloor[f];
    const pct = (cnt / rep.runs) * 100;
    const bar = '#'.repeat(Math.round(pct * 1.2));
    const tag = f === 7 ? ' (1막 보스)' : f === 14 ? ' (최종 보스)' : '';
    console.log(
      `    ${padLeft(f, 2)}층: ${padLeft(cnt, 4)} (${padLeft(pct.toFixed(1) + '%', 5)}) ${bar}${tag}`
    );
  }
  const winPct = (rep.wins / rep.runs) * 100;
  console.log(
    `    클리어: ${padLeft(rep.wins, 4)} (${padLeft(winPct.toFixed(1) + '%', 5)}) ${'*'.repeat(Math.round(winPct * 0.6))}`
  );
}

const args = parseArgs(process.argv.slice(2));
const registry = createRegistry();

const randomRes = args.bot === 'both' || args.bot === 'random' ? simulateBot('random', args.runs, args.seed, registry) : null;
const smartRes = args.bot === 'both' || args.bot === 'smart' ? simulateBot('smart', args.runs, args.seed, registry) : null;

if (args.json) {
  console.log(JSON.stringify({ args, random: randomRes, smart: smartRes }, null, 2));
} else {
  printReport(smartRes, randomRes, args);
}
