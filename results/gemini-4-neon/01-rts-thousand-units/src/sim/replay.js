// Commands-only Replay recorder, JSON serializer, and fast Snapshot-backed timeline seeker.
// Exported replay files contain ONLY seed, mapId, totalTicks, and commands — zero snapshots!

import { Simulation } from './sim.js';

export const SNAPSHOT_INTERVAL = 400; // Every 20s of game time (in-memory only!)

export class ReplayRecorder {
  constructor(seed, mapId = 'skirmish', mode = 'skirmish') {
    this.seed = seed | 0;
    this.mapId = mapId;
    this.mode = mode;
    this.totalTicks = 0;
    this.commands = []; // { t, p, type, ... }
  }

  record(tick, cmd) {
    // Store minimal command payload (deep-copy unit/building id arrays so later mutations can't corrupt log)
    const entry = { t: tick | 0, p: cmd.p | 0, type: cmd.type | 0 };
    if (cmd.u) entry.u = cmd.u.slice();
    if (cmd.b) entry.b = cmd.b.slice();
    if (cmd.x !== undefined) entry.x = cmd.x | 0;
    if (cmd.y !== undefined) entry.y = cmd.y | 0;
    if (cmd.tx !== undefined) entry.tx = cmd.tx | 0;
    if (cmd.ty !== undefined) entry.ty = cmd.ty | 0;
    if (cmd.target !== undefined) entry.target = cmd.target | 0;
    if (cmd.bType !== undefined) entry.bType = cmd.bType | 0;
    if (cmd.uType !== undefined) entry.uType = cmd.uType | 0;
    if (cmd.bId !== undefined) entry.bId = cmd.bId | 0;
    if (cmd.slot !== undefined) entry.slot = cmd.slot | 0;
    if (cmd.shift) entry.shift = 1;
    this.commands.push(entry);
  }

  setTotalTicks(t) {
    if (t > this.totalTicks) this.totalTicks = t | 0;
  }

  toData() {
    return {
      version: 1,
      seed: this.seed,
      mapId: this.mapId,
      mode: this.mode,
      totalTicks: this.totalTicks,
      commands: this.commands,
    };
  }

  toJSON() {
    return JSON.stringify(this.toData());
  }

  static fromJSON(jsonStr) {
    const data = JSON.parse(jsonStr);
    if (!data || typeof data.seed !== 'number' || !Array.isArray(data.commands)) {
      throw new Error('Invalid replay JSON format');
    }
    const rec = new ReplayRecorder(data.seed, data.mapId || 'skirmish', data.mode || 'skirmish');
    rec.totalTicks = (data.totalTicks | 0) || 0;
    rec.commands = data.commands;
    return rec;
  }
}

export class ReplayPlayer {
  constructor(replayData, simOptions = {}) {
    this.data = replayData;
    this.simOptions = simOptions;
    this.commands = replayData.commands || [];
    this.totalTicks = replayData.totalTicks | 0;
    if (this.commands.length > 0) {
      const lastCmdTick = this.commands[this.commands.length - 1].t | 0;
      if (lastCmdTick > this.totalTicks) this.totalTicks = lastCmdTick;
    }

    // Index commands by tick bucket for O(1) lookup per tick
    this.cmdsByTick = new Map();
    for (let i = 0; i < this.commands.length; i++) {
      const c = this.commands[i];
      const t = c.t | 0;
      let list = this.cmdsByTick.get(t);
      if (!list) {
        list = [];
        this.cmdsByTick.set(t, list);
      }
      list.push(c);
    }

    // Runtime-only deterministic keyframe snapshot cache (not serialized in replay file!)
    this.snapshots = new Map();
    this.sim = this._createFreshSim();
    this.snapshots.set(0, this.sim.saveSnapshot());
  }

  _createFreshSim() {
    const sim = new Simulation(this.data.seed, this.data.mapId || 'skirmish', this.simOptions);
    if (this.data.mode === 'stress') {
      sim.setupStressBattle();
    } else if (this.data.mode === 'bridge_test') {
      sim.setupBridgeTest(500);
    } else {
      sim.setupSkirmish();
    }
    return sim;
  }

  // Step replay forward by 1 tick (applying any commands stamped for this tick BEFORE stepping,
  // matching live match execution order identically!)
  stepOne() {
    const curTick = this.sim.tick;
    const cmds = this.cmdsByTick.get(curTick);
    if (cmds) {
      for (let i = 0; i < cmds.length; i++) {
        this.sim.applyCommand(cmds[i]);
      }
    }
    this.sim.step();
    if ((this.sim.tick % SNAPSHOT_INTERVAL) === 0 && !this.snapshots.has(this.sim.tick)) {
      this.snapshots.set(this.sim.tick, this.sim.saveSnapshot());
    }
  }

  // Seek to ANY targetTick (forwards or backwards) in << 1 second!
  // Uses nearest in-memory snapshot <= targetTick and deterministically steps forward.
  seekTo(targetTick) {
    targetTick = targetTick | 0;
    if (targetTick < 0) targetTick = 0;
    if (targetTick > this.totalTicks) targetTick = this.totalTicks;

    // Disable transient FX event collection during fast-forward for max speed!
    const prevCollect = this.sim.collectEvents;
    this.sim.collectEvents = 0;

    // Find highest cached snapshot <= targetTick
    let bestSnapTick = 0;
    if (this.sim.tick <= targetTick) {
      // Can either continue from current tick or jump to a closer snapshot
      bestSnapTick = this.sim.tick;
    }
    for (const st of this.snapshots.keys()) {
      if (st <= targetTick && st > bestSnapTick) {
        bestSnapTick = st;
      }
    }

    // If seeking backward OR a cached snapshot is closer than current tick, restore snapshot
    if (this.sim.tick > targetTick || bestSnapTick > this.sim.tick) {
      const snap = this.snapshots.get(bestSnapTick);
      if (snap) {
        this.sim.loadSnapshot(snap);
      } else {
        this.sim = this._createFreshSim();
        this.snapshots.set(0, this.sim.saveSnapshot());
      }
    }

    while (this.sim.tick < targetTick) {
      this.stepOne();
    }

    this.sim.collectEvents = prevCollect;
    this.sim.events.length = 0;
    return this.sim;
  }
}
