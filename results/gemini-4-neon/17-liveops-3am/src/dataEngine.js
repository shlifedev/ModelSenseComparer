// High-performance 6.912M+ point seeded telemetry engine (Float32Array)
// Stores 400 servers x 12 metrics x up to 2048 ticks (~39 MB),
// precomputes regional & global rollups (mean/p95/min/max/validCount),
// GPU x Client Version cohort telemetry, and supports real-time streaming + stale/gap states.
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;
  const { mulberry32, NOISE_LUT, LUT_MASK } = LiveOps.PRNG;

  const CAP = CFG.TIMELINE.CAPACITY; // 2048
  const NUM_METRICS = CFG.METRICS.length; // 12
  const NUM_REGIONS = CFG.REGIONS.length; // 5
  const NUM_SERVERS = CFG.TOTAL_SERVERS; // 400
  const SRV_PER_REG = CFG.SERVERS_PER_REGION; // 80
  const NUM_GPUS = CFG.GPU_COHORTS.length; // 8

  class DataEngine {
    constructor() {
      const tStart = performance.now();

      // Raw server-level telemetry: raw[m] = Float32Array(NUM_SERVERS * CAP)
      // Layout: metric -> serverIndex * CAP + tick (contiguous per server for ultra-fast time slicing)
      this.raw = new Array(NUM_METRICS);
      for (let m = 0; m < NUM_METRICS; m++) {
        this.raw[m] = new Float32Array(NUM_SERVERS * CAP);
        this.raw[m].fill(NaN);
      }

      // Region rollups: regMean/regP95/regMin/regMax/regSum/regValid[m * NUM_REGIONS + r] = Float32Array(CAP)
      const regSlots = NUM_METRICS * NUM_REGIONS;
      this.regMean = new Array(regSlots);
      this.regP95 = new Array(regSlots);
      this.regMin = new Array(regSlots);
      this.regMax = new Array(regSlots);
      this.regSum = new Array(regSlots);
      this.regValid = new Array(regSlots); // fraction of valid servers (0..1)
      for (let i = 0; i < regSlots; i++) {
        this.regMean[i] = new Float32Array(CAP).fill(NaN);
        this.regP95[i] = new Float32Array(CAP).fill(NaN);
        this.regMin[i] = new Float32Array(CAP).fill(NaN);
        this.regMax[i] = new Float32Array(CAP).fill(NaN);
        this.regSum[i] = new Float32Array(CAP).fill(NaN);
        this.regValid[i] = new Float32Array(CAP);
      }

      // Global rollups: globMean/globP95/globMin/globMax/globSum/globValid[m] = Float32Array(CAP)
      this.globMean = new Array(NUM_METRICS);
      this.globP95 = new Array(NUM_METRICS);
      this.globMin = new Array(NUM_METRICS);
      this.globMax = new Array(NUM_METRICS);
      this.globSum = new Array(NUM_METRICS);
      this.globValid = new Array(NUM_METRICS);
      for (let m = 0; m < NUM_METRICS; m++) {
        this.globMean[m] = new Float32Array(CAP).fill(NaN);
        this.globP95[m] = new Float32Array(CAP).fill(NaN);
        this.globMin[m] = new Float32Array(CAP).fill(NaN);
        this.globMax[m] = new Float32Array(CAP).fill(NaN);
        this.globSum[m] = new Float32Array(CAP).fill(NaN);
        this.globValid[m] = new Float32Array(CAP);
      }

      // GPU Cohort telemetry:
      // cohortCrash[verIdx * NUM_GPUS + gpuIdx] = Float32Array(CAP)
      // cohortShare[verIdx] = Float32Array(CAP) (overall v1.42.0 vs v1.42.1 adoption share)
      // cohortSkew = Float32Array(CAP) (max cohort crash / median cohort crash)
      this.cohortCrash = new Array(2 * NUM_GPUS);
      for (let i = 0; i < 2 * NUM_GPUS; i++) {
        this.cohortCrash[i] = new Float32Array(CAP).fill(NaN);
      }
      this.cohortVersionShare = [new Float32Array(CAP), new Float32Array(CAP)];
      this.cohortSkew = new Float32Array(CAP);

      // Per-server deterministic static profile (bias & noise phase)
      this.srvScale = new Float32Array(NUM_SERVERS * NUM_METRICS);
      this.srvPhase = new Int32Array(NUM_SERVERS * NUM_METRICS);
      this._initServerProfiles();

      // Pre-generate gap lookup mask: gapMask[serverIdx * CAP + tick] is fast to check via compact list
      this.generatedUpTo = -1;
      this._scratchSort = new Float32Array(SRV_PER_REG);
      this._scratchGlob = new Float32Array(NUM_SERVERS);

      // Pre-generate ticks 0 .. INITIAL_PREGEN - 1 (1,921 ticks -> >9.2M floats total, 6.912M per 24h window)
      this.generateRange(0, CFG.TIMELINE.INITIAL_PREGEN - 1);

      this.initTimeMs = performance.now() - tStart;
      this.totalWindowPoints = NUM_SERVERS * NUM_METRICS * CFG.TIMELINE.WINDOW_MINUTES; // 6,912,000
    }

    _initServerProfiles() {
      const rng = mulberry32(0x17030001);
      for (let s = 0; s < NUM_SERVERS; s++) {
        const srv = CFG.SERVERS[s];
        const roleMult =
          srv.role === 'game' ? 1.0 : srv.role === 'match' ? 0.92 : srv.role === 'dbpx' ? 1.08 : 0.85;
        for (let m = 0; m < NUM_METRICS; m++) {
          const idx = s * NUM_METRICS + m;
          // Tight realistic server-to-server variance (+/- 6%)
          this.srvScale[idx] = (0.94 + rng() * 0.12) * (m === 2 ? (srv.role === 'game' ? 1.48 : 0.28) : roleMult);
          this.srvPhase[idx] = Math.floor(rng() * 65536);
        }
      }
    }

    _isServerInGap(srv, tick) {
      for (let g = 0; g < CFG.TELEMETRY_GAPS.length; g++) {
        const gap = CFG.TELEMETRY_GAPS[g];
        if (tick >= gap.startTick && tick <= gap.endTick && srv.regionIndex === gap.regionIndex) {
          if (!gap.roles || gap.roles.indexOf(srv.role) !== -1) {
            return true;
          }
        }
      }
      return false;
    }

    // Compute exact deterministic telemetry for tick range [fromTick, toTick]
    generateRange(fromTick, toTick) {
      const start = Math.max(0, fromTick);
      const end = Math.min(CAP - 1, toTick);
      if (end < start) return;

      // Step 1: Generate GPU x Patch Cohort telemetry for each tick
      for (let t = start; t <= end; t++) {
        // Patch v1.42.1 deploys at tick 1770 (00:30)
        let v1421Share = 0;
        if (t >= 1770) {
          const dt = t - 1770;
          // Logistic-ish rolling adoption: 0% at 00:30 -> ~45% at 00:50 -> ~80% at 01:30 -> ~93% at 03:00
          v1421Share = 0.94 * (1 - Math.exp(-dt / 32));
        }
        this.cohortVersionShare[0][t] = 1 - v1421Share;
        this.cohortVersionShare[1][t] = v1421Share;

        let maxRate = 0;
        const activeRates = [];
        for (let g = 0; g < NUM_GPUS; g++) {
          const base = 0.175 + (g % 3) * 0.012;
          const n0 = NOISE_LUT[(t * 17 + g * 913) & LUT_MASK] * 0.018;
          const n1 = NOISE_LUT[(t * 23 + g * 1429 + 500) & LUT_MASK] * 0.022;

          // v1.42.0 (always healthy for all GPUs including RX 7800 XT)
          const r0 = Math.max(0.05, base + n0);
          this.cohortCrash[g][t] = r0;
          if (1 - v1421Share > 0.02) activeRates.push(r0);

          // v1.42.1 (only active from t >= 1770; hotfixed at t = 1855 -> recovers cleanly over 12m)
          if (t >= 1770) {
            let r1 = Math.max(0.05, base + n1);
            if (g === 7) {
              // AMD RX 7800 XT (4.6% share) crashes at ~9.2% on v1.42.1 until hotfix v1.42.1-hf1 at 01:55 (tick 1855)
              const rampUp = Math.min(1, (t - 1770 + 1) / 6);
              const coolDown = t >= 1855 ? Math.max(0, 1 - (t - 1855) / 10) : 1;
              const factor = rampUp * coolDown;
              r1 = base + factor * (9.05 + NOISE_LUT[(t * 31 + 77) & LUT_MASK] * 0.45);
            }
            this.cohortCrash[NUM_GPUS + g][t] = r1;
            if (v1421Share > 0.02) {
              activeRates.push(r1);
              if (r1 > maxRate) maxRate = r1;
            }
          } else {
            this.cohortCrash[NUM_GPUS + g][t] = NaN;
          }
          if (r0 > maxRate) maxRate = r0;
        }
        activeRates.sort((a, b) => a - b);
        const median = activeRates.length ? activeRates[activeRates.length >> 1] : 0.18;
        this.cohortSkew[t] = median > 0.01 ? maxRate / median : 1.0;
      }

      // Step 2: Generate per-region base curves and fill all 400 servers x 12 metrics
      // Reusable region-tick base array (5 regions x 12 metrics)
      const regBase = new Float32Array(NUM_REGIONS * NUM_METRICS);

      for (let t = start; t <= end; t++) {
        // Compute global client crash weighted average from cohort table
        const s0 = this.cohortVersionShare[0][t];
        const s1 = this.cohortVersionShare[1][t];
        let weightedCrash = 0;
        for (let g = 0; g < NUM_GPUS; g++) {
          const share = CFG.GPU_COHORTS[g].share;
          const r0 = this.cohortCrash[g][t];
          const r1 = t >= 1770 ? this.cohortCrash[NUM_GPUS + g][t] : r0;
          weightedCrash += share * (s0 * r0 + s1 * r1);
        }

        // Incident 3: Winter Raid Event (t = 1500..1650 -> 20:00..22:30)
        let eventSurge = 0;
        if (t >= 1500 && t <= 1690) {
          if (t < 1524) {
            // Smooth fast ramp +0% -> +74% over 24 min
            const p = (t - 1500) / 24;
            eventSurge = 0.74 * (p * p * (3 - 2 * p));
          } else if (t <= 1640) {
            // High plateau with organic ripple
            eventSurge = 0.74 + 0.04 * Math.sin((t - 1524) * 0.09);
          } else {
            // Gentle taper off after event ends
            const p = (t - 1640) / 50;
            eventSurge = 0.74 * (1 - p * p * (3 - 2 * p));
          }
        }

        // Small daily reset bump around t = 840 (09:00)
        let dailyBump = 0;
        if (t >= 838 && t <= 890) {
          const x = (t - 852) / 14;
          dailyBump = 0.14 * Math.exp(-x * x);
        }

        // Compute each region's baseline at tick t
        const hourOfDay = ((19 + t / 60) % 24 + 24) % 24;
        for (let r = 0; r < NUM_REGIONS; r++) {
          const reg = CFG.REGIONS[r];
          const localHour = (hourOfDay + reg.tzOffsetHrs + 24) % 24;
          // Diurnal traffic wave: peak around 21:00 local, trough around 05:00 local
          const diurnal = 0.76 + 0.30 * Math.cos(((localHour - 21) / 24) * Math.PI * 2);
          const organic = 1.0 + 0.025 * Math.sin(t * 0.041 + r * 1.7) + 0.015 * Math.cos(t * 0.13 + r * 0.9);
          const loadFactor = reg.baseWeight * diurnal * organic * (1 + eventSurge + dailyBump);

          // Incident 1 (KR-SEOUL, r === 0) starting at t = 1904 (02:44)
          let inc1Db = 0;
          let inc1Queue = 0;
          let inc1Match = 0;
          let inc1SuccDrop = 0;
          let inc1Err = 0;
          let inc1CcuDrop = 0;

          if (r === 0 && t >= 1904) {
            const dt = t - 1904; // 0 at 02:44, 10 at 02:54, 16 at 03:00
            // 1) DB connection pool saturates FIRST (02:44 -> 100% by 02:46)
            inc1Db = Math.min(1, (dt + 0.6) / 2.4);
            // 2) DB query queue spikes 1 min later (02:45+)
            if (dt >= 1) {
              inc1Queue = Math.min(1, (dt - 0.5) / 3.2);
            }
            // 3) Matchmaking p99 explodes 2 min later (02:46+)
            if (dt >= 2) {
              inc1Match = Math.min(1, (dt - 1.5) / 4.2);
            }
            // 4) Match success drops & 5xx API timeouts rise 3 min later (02:47+)
            if (dt >= 3) {
              inc1SuccDrop = Math.min(1, (dt - 2.5) / 4.5);
              inc1Err = Math.min(1, (dt - 2.5) / 5.0);
            }
            // 5) CCU starts bleeding 6 min after DB pool onset / 4 min after match spike (02:50+)
            if (dt >= 6) {
              inc1CcuDrop = Math.min(0.32, (dt - 5.5) * 0.032);
            }
          }

          const baseOff = r * NUM_METRICS;
          // 0: match_p99 (ms)
          regBase[baseOff + 0] = 36 + 8 * loadFactor + inc1Match * 1820;
          // 1: db_conn_pct (%)
          regBase[baseOff + 1] = Math.min(100, 32 + 17 * loadFactor + inc1Db * 58);
          // 2: ccu (per server base)
          regBase[baseOff + 2] = 310 * loadFactor * (1 - inc1CcuDrop);
          // 3: db_queue (req)
          regBase[baseOff + 3] = 3 + 4 * loadFactor + inc1Queue * 410;
          // 4: match_success (%)
          regBase[baseOff + 4] = Math.max(55, 99.6 - 0.08 * loadFactor - inc1SuccDrop * 27.5);
          // 5: client_crash (%)
          regBase[baseOff + 5] = weightedCrash;
          // 6: err_5xx (%)
          regBase[baseOff + 6] = 0.035 + 0.01 * loadFactor + inc1Err * 1.95;
          // 7: tick_p99 (ms)
          regBase[baseOff + 7] = 12.2 + 2.4 * loadFactor + inc1Match * 2.1;
          // 8: cpu_pct (%)
          regBase[baseOff + 8] = 22 + 21 * loadFactor + inc1Match * 7.5;
          // 9: mem_pct (%)
          regBase[baseOff + 9] = 48 + 8.5 * loadFactor + inc1Db * 4.5;
          // 10: net_mbps (Mbps)
          regBase[baseOff + 10] = 205 * loadFactor * (1 - inc1CcuDrop * 0.7);
          // 11: pkt_loss (%)
          regBase[baseOff + 11] = 0.07 + 0.015 * loadFactor;
        }

        // Fill all 400 servers for this tick and compute region & global rollups in the same pass!
        for (let m = 0; m < NUM_METRICS; m++) {
          const mCfg = CFG.METRICS[m];
          const rawBuf = this.raw[m];
          const minV = mCfg.minVal;
          const maxV = mCfg.maxVal;
          const noiseAmp = mCfg.minSigma * 0.42;

          let gSum = 0;
          let gMin = Infinity;
          let gMax = -Infinity;
          let gCount = 0;

          for (let r = 0; r < NUM_REGIONS; r++) {
            const rBaseVal = regBase[r * NUM_METRICS + m];
            const rStartSrv = r * SRV_PER_REG;
            const slot = m * NUM_REGIONS + r;

            let rSum = 0;
            let rMin = Infinity;
            let rMax = -Infinity;
            let rCount = 0;

            for (let ls = 0; ls < SRV_PER_REG; ls++) {
              const sIdx = rStartSrv + ls;
              const srv = CFG.SERVERS[sIdx];
              const offset = sIdx * CAP + t;

              if (this._isServerInGap(srv, t)) {
                rawBuf[offset] = NaN;
                continue;
              }

              const pIdx = sIdx * NUM_METRICS + m;
              const scale = this.srvScale[pIdx];
              const n = NOISE_LUT[(t * 13 + this.srvPhase[pIdx]) & LUT_MASK];

              let v = rBaseVal;

              // Role-specific spatial signature for Incident 1 (KR-SEOUL) so Fleet Map shows tier cascade!
              if (r === 0 && t >= 1904) {
                const dt = t - 1904;
                if (m === 1) {
                  // DB connection pool: dbpx hits 100% wall first, then match, mild pressure on game
                  if (srv.role === 'dbpx') {
                    v = Math.min(100, 44 + Math.min(1, (dt + 0.9) / 1.8) * 58 + n * 0.8);
                  } else if (srv.role === 'match') {
                    v = Math.min(100, 42 + Math.min(1, Math.max(0, dt - 0.5) / 2.5) * 56 + n * 1.4);
                  } else if (srv.role === 'game') {
                    // Some game shards cross warn (82%) while others stay under -> clear spatial ripple
                    const shardBias = (sIdx % 4 === 0 ? 10 : -4);
                    v = Math.min(89, 40 + Math.min(1, Math.max(0, dt - 1.5) / 5.5) * 38 + shardBias + n * 2.0);
                  } else {
                    v = 40 + Math.min(1, dt / 6) * 24 + n * 2.0;
                  }
                } else if (m === 3) {
                  // DB queue: acute on dbpx and match, low on game/gw
                  if (srv.role === 'dbpx') {
                    v = rBaseVal * (1.28 + n * 0.08);
                  } else if (srv.role === 'match') {
                    v = rBaseVal * (0.95 + n * 0.1);
                  } else {
                    v = 6 + Math.min(48, Math.max(0, dt - 2) * 3.2) + n * 2;
                  }
                } else if (m === 0) {
                  // Match p99: critical on match servers (1800ms+), warn on gw (~240ms), low on game/dbpx
                  if (srv.role === 'match') {
                    v = rBaseVal * (1.22 + n * 0.08);
                  } else if (srv.role === 'gw') {
                    v = 42 + Math.min(1, Math.max(0, dt - 1.8) / 4.5) * 215 + n * 12;
                  } else if (srv.role === 'dbpx') {
                    v = 42 + Math.min(1, Math.max(0, dt - 1.5) / 4.5) * 140 + n * 8;
                  } else {
                    v = 40 + Math.min(1, Math.max(0, dt - 2.5) / 6.0) * 65 + n * 5;
                  }
                } else if (m === 4) {
                  // match_success: keep consistent formula (drops smoothly from dt >= 3 via rBaseVal!)
                  if (srv.role === 'match' || srv.role === 'gw') {
                    v = rBaseVal + n * 0.15;
                  } else {
                    v = 99.5 - Math.max(0, 99.5 - rBaseVal) * 0.12 + n * 0.12;
                  }
                } else if (m === 6) {
                  // err_5xx: concentrated on match & gw
                  if (srv.role === 'match' || srv.role === 'gw') {
                    v = rBaseVal * (1.15 + n * 0.08);
                  } else {
                    v = 0.04 + Math.max(0, rBaseVal - 0.05) * 0.15 + n * 0.01;
                  }
                } else if (m === 2 || m === 10) {
                  v = rBaseVal * scale + n * noiseAmp;
                } else if (m === 5 || m === 11) {
                  v = rBaseVal * (0.92 + (scale - 0.92) * 0.5) + n * noiseAmp * 0.35;
                } else {
                  v = rBaseVal * (0.94 + (scale - 0.94) * 0.45) + n * noiseAmp;
                }
              } else {
                // Normal operational variation
                if (m === 2 || m === 10) {
                  v = rBaseVal * scale + n * noiseAmp;
                } else if (m === 4) {
                  // match_success close to 99.5%
                  v = rBaseVal + n * 0.12;
                } else if (m === 5 || m === 6 || m === 11) {
                  // low-percentage rate metrics
                  v = rBaseVal * (0.92 + (scale - 0.92) * 0.5) + n * noiseAmp * 0.35;
                } else {
                  v = rBaseVal * (0.94 + (scale - 0.94) * 0.45) + n * noiseAmp;
                }
              }

              if (v < minV) v = minV;
              else if (v > maxV) v = maxV;

              rawBuf[offset] = v;
              this._scratchSort[rCount] = v;
              this._scratchGlob[gCount] = v;
              rSum += v;
              gSum += v;
              if (v < rMin) rMin = v;
              if (v > rMax) rMax = v;
              if (v < gMin) gMin = v;
              if (v > gMax) gMax = v;
              rCount++;
              gCount++;
            }

            this.regValid[slot][t] = rCount / SRV_PER_REG;
            if (rCount > 0) {
              this.regMean[slot][t] = rSum / rCount;
              this.regSum[slot][t] = rSum;
              this.regMin[slot][t] = rMin;
              this.regMax[slot][t] = rMax;
              if (mCfg.agg === 'p95') {
                const sub = this._scratchSort.subarray(0, rCount);
                sub.sort();
                this.regP95[slot][t] = sub[Math.min(rCount - 1, Math.floor(rCount * 0.95))];
              } else {
                this.regP95[slot][t] = rMax;
              }
            } else {
              this.regMean[slot][t] = NaN;
              this.regSum[slot][t] = NaN;
              this.regMin[slot][t] = NaN;
              this.regMax[slot][t] = NaN;
              this.regP95[slot][t] = NaN;
            }
          }

          this.globValid[m][t] = gCount / NUM_SERVERS;
          if (gCount > 0) {
            this.globMean[m][t] = gSum / gCount;
            this.globSum[m][t] = gSum;
            this.globMin[m][t] = gMin;
            this.globMax[m][t] = gMax;
            if (mCfg.agg === 'p95') {
              const gSub = this._scratchGlob.subarray(0, gCount);
              gSub.sort();
              this.globP95[m][t] = gSub[Math.min(gCount - 1, Math.floor(gCount * 0.95))];
            } else {
              this.globP95[m][t] = gMax;
            }
          } else {
            this.globMean[m][t] = NaN;
            this.globSum[m][t] = NaN;
            this.globMin[m][t] = NaN;
            this.globMax[m][t] = NaN;
            this.globP95[m][t] = NaN;
          }
        }
      }

      if (end > this.generatedUpTo) {
        this.generatedUpTo = end;
      }
    }

    ensureTick(tick) {
      if (tick > this.generatedUpTo && tick < CAP) {
        this.generateRange(this.generatedUpTo + 1, tick);
      }
    }

    // Retrieve primary series (Float32Array) + envelope (min/max) for scope:
    // region = 'ALL' or regionId; serverIndex = -1 or 0..399
    getSeries(metricId, regionId, serverIndex) {
      const mCfg = CFG.METRIC_BY_ID[metricId];
      if (!mCfg) return null;
      const m = mCfg.index;

      if (serverIndex >= 0 && serverIndex < NUM_SERVERS) {
        const off = serverIndex * CAP;
        const slice = this.raw[m].subarray(off, off + CAP);
        return {
          values: slice,
          min: null,
          max: null,
          valid: null,
          isServer: true,
        };
      }

      if (regionId && regionId !== 'ALL') {
        const rIdx = CFG.REGIONS.findIndex((r) => r.id === regionId);
        if (rIdx >= 0) {
          const slot = m * NUM_REGIONS + rIdx;
          const primary =
            mCfg.agg === 'sum' ? this.regSum[slot] : mCfg.agg === 'p95' ? this.regP95[slot] : this.regMean[slot];
          return {
            values: primary,
            mean: this.regMean[slot],
            min: mCfg.agg === 'sum' ? null : this.regMin[slot],
            max: mCfg.agg === 'sum' ? null : this.regMax[slot],
            valid: this.regValid[slot],
            isServer: false,
          };
        }
      }

      // Global across all 400 servers
      const primary =
        mCfg.agg === 'sum' ? this.globSum[m] : mCfg.agg === 'p95' ? this.globP95[m] : this.globMean[m];
      return {
        values: primary,
        mean: this.globMean[m],
        min: mCfg.agg === 'sum' ? null : this.globMin[m],
        max: mCfg.agg === 'sum' ? null : this.globMax[m],
        valid: this.globValid[m],
        isServer: false,
      };
    }

    // Read single value for server s, metric index m, tick t
    getServerValue(serverIndex, metricIndex, tick) {
      if (tick < 0 || tick >= CAP) return NaN;
      return this.raw[metricIndex][serverIndex * CAP + tick];
    }

    // Evaluate health level of a server at tick t:
    // 0 = OK, 1 = WARN, 2 = CRIT, -1 = STALE/MISSING
    getServerStatus(serverIndex, tick, feedMode) {
      if (feedMode === 'disconnected') return -1;
      const t = Math.max(0, Math.min(this.generatedUpTo, tick));
      const matchP99 = this.raw[0][serverIndex * CAP + t];
      if (Number.isNaN(matchP99)) return -1;

      const dbConn = this.raw[1][serverIndex * CAP + t];
      const dbQueue = this.raw[3][serverIndex * CAP + t];
      const matchSucc = this.raw[4][serverIndex * CAP + t];
      const err5xx = this.raw[6][serverIndex * CAP + t];
      const cpu = this.raw[8][serverIndex * CAP + t];

      // Critical check
      if (
        dbConn >= 94 ||
        matchP99 >= 450 ||
        dbQueue >= 200 ||
        matchSucc <= 90 ||
        err5xx >= 2.0 ||
        cpu >= 92
      ) {
        return 2;
      }
      // Warning check
      if (
        dbConn >= 82 ||
        matchP99 >= 160 ||
        dbQueue >= 75 ||
        matchSucc <= 96.5 ||
        err5xx >= 0.7 ||
        cpu >= 82
      ) {
        return 1;
      }
      return 0;
    }

    // Get GPU cohort matrix snapshot at tick t (or mean over [t0..t1])
    getCohortMatrix(t0, t1) {
      const start = Math.max(0, Math.floor(t0));
      const end = Math.min(this.generatedUpTo, Math.floor(t1));
      const rows = [];
      const share0 = this.cohortVersionShare[0][end];
      const share1 = this.cohortVersionShare[1][end];

      for (let g = 0; g < NUM_GPUS; g++) {
        let sum0 = 0, cnt0 = 0, sum1 = 0, cnt1 = 0;
        const arr0 = this.cohortCrash[g];
        const arr1 = this.cohortCrash[NUM_GPUS + g];
        for (let t = start; t <= end; t++) {
          const v0 = arr0[t];
          if (!Number.isNaN(v0)) { sum0 += v0; cnt0++; }
          const v1 = arr1[t];
          if (!Number.isNaN(v1)) { sum1 += v1; cnt1++; }
        }
        rows.push({
          gpuIndex: g,
          gpu: CFG.GPU_COHORTS[g],
          v1420: cnt0 > 0 ? sum0 / cnt0 : NaN,
          v1421: cnt1 > 0 ? sum1 / cnt1 : NaN,
          share0,
          share1,
        });
      }
      return {
        rows,
        share0,
        share1,
        skew: this.cohortSkew[end],
        hasV1421: share1 > 0.005,
      };
    }

    // Get specific cohort time series Float32Array
    getCohortSeries(versionIdx, gpuIdx) {
      return this.cohortCrash[versionIdx * NUM_GPUS + gpuIdx];
    }
  }

  LiveOps.DataEngine = DataEngine;
})(window);
