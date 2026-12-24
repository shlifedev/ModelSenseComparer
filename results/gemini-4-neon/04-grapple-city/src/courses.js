// 3 District Time Attack Courses (Skyline Run, Crane Gauntlet, Harbor Dive)
// + Personal Best Ghost Recorder, Safe file:// Storage, and Real-Time Ghost Playback.

import { STATES } from './config.js';

const _memoryStorage = new Map();

function safeGetStorage(key) {
  try {
    const v = window.localStorage.getItem(key);
    if (v != null) return v;
  } catch { /* file:// strict privacy fallback */ }
  return _memoryStorage.get(key) ?? null;
}

function safeSetStorage(key, val) {
  _memoryStorage.set(key, val);
  try {
    window.localStorage.setItem(key, val);
  } catch { /* ignore storage quota or file:// restrictions */ }
}

/**
 * Guarantee a waypoint sits strictly in clear open air (outside EVERY building AABB by >= 8m!).
 */
function ensureClearAirPoint(city, x, y, z, minClearY = 18) {
  const baseY = Math.max(minClearY, y);

  // Spiral-search nearby open avenue air first (keeps checkpoints down inside dramatic canyons!)
  const rings = [0, 12, 22, 34, 48];
  const angles = [0, 0.785, 1.57, 2.356, 3.141, -2.356, -1.57, -0.785];
  for (let r = 0; r < rings.length; r++) {
    const rad = rings[r];
    const count = rad === 0 ? 1 : angles.length;
    for (let a = 0; a < count; a++) {
      const cx = x + Math.cos(angles[a]) * rad;
      const cz = z + Math.sin(angles[a]) * rad;
      if (city.getBuildingPenetration(cx, baseY, cz, -8.0).depth === 0) {
        return { x: cx, y: baseY, z: cz };
      }
    }
  }

  // Fallback: lift cleanly above the tallest building right at (x, z)
  const topY = city.getSupportHeightAt(x, z);
  const safeY = Math.max(baseY, topY + 14);
  return { x, y: safeY, z };
}

/**
 * Find a dramatic, completely unobstructed top-surface rooftop launch point near (x, z).
 */
function findStartPoint(city, x, z, desiredMinY = 26) {
  const cands = city.queryXZ(x - 120, x + 120, z - 120, z + 120);
  let best = null;
  let bestDist = Infinity;
  for (const b of cands) {
    if (b.w < 12 || b.d < 12 || b.maxY < desiredMinY) continue;
    // Must be the true top roof with zero structure above center!
    if (city.getSupportHeightAt(b.cx, b.cz) > b.maxY + 0.2) continue;
    if (city.getBuildingPenetration(b.cx, b.maxY + 2.5, b.cz, -3.5).depth > 0) continue;
    const d = Math.hypot(b.cx - x, b.cz - z);
    if (d < bestDist) {
      bestDist = d;
      best = b;
    }
  }
  if (best) {
    return { x: best.cx, y: best.maxY + 1.1, z: best.cz };
  }
  return ensureClearAirPoint(city, x, desiredMinY + 6, z, desiredMinY);
}

export function buildCourses(city) {
  const defs = [
    {
      id: 'skyline',
      name: '코스 1 · 금융가 스카이라인',
      subtitle: '고층 빌딩 협곡 고속 스윙 코스',
      startHint: [25, 25, 62],
      rawPoints: [
        [20, 68, -110],
        [55, 78, -245],
        [165, 88, -320],
        [295, 72, -230],
        [330, 84, -80],
        [265, 68, 95],
        [155, 80, 225],
        [15, 70, 285],
        [-135, 86, 210],
        [-165, 64, 55],
      ],
    },
    {
      id: 'crane',
      name: '코스 2 · 재개발 크레인 질주',
      subtitle: '크레인 꺾기·벽 달리기 테크니컬 코스',
      startHint: [520, -220, 48],
      rawPoints: [
        [625, 62, -260],
        [745, 74, -180],
        [835, 56, -45],
        [770, 78, 110],
        [660, 52, 230],
        [565, 68, 355],
        [705, 60, 435],
        [865, 72, 340],
        [950, 58, 170],
        [910, 68, -20],
      ],
    },
    {
      id: 'harbor',
      name: '코스 3 · 항만 고속 급강하',
      subtitle: '다운타운 급강하 → 항만 갠트리 슬링샷',
      startHint: [20, 420, 88],
      rawPoints: [
        [25, 58, 555],
        [95, 36, 690],
        [215, 42, 825],
        [360, 48, 945],
        [465, 46, 1065],
        [285, 38, 1080],
        [65, 44, 1065],
        [-145, 40, 1055],
        [-365, 46, 1065],
        [-460, 42, 920],
      ],
    },
  ];

  return defs.map((def) => {
    const start = findStartPoint(city, def.startHint[0], def.startHint[1], def.startHint[2]);
    const checkpoints = def.rawPoints.map((pt) => ensureClearAirPoint(city, pt[0], pt[1], pt[2], 18));

    // Orient each ring facing along incoming travel direction
    for (let i = 0; i < checkpoints.length; i++) {
      const prev = i === 0 ? start : checkpoints[i - 1];
      const cur = checkpoints[i];
      cur.yaw = Math.atan2(cur.x - prev.x, cur.z - prev.z);
    }

    const first = checkpoints[0];
    const startYaw = Math.atan2(-(first.x - start.x), -(first.z - start.z));
    return {
      id: def.id,
      name: def.name,
      subtitle: def.subtitle,
      start,
      startYaw,
      checkpoints,
    };
  });
}

export class TimeAttackManager {
  constructor(city) {
    this.city = city;
    this.courses = buildCourses(city);
    this.active = false;
    this.course = null;
    this.currentIndex = 0;
    this.elapsed = 0;
    this.finished = false;
    this.finishTime = 0;
    this.isNewRecord = false;
    this.splitDelta = null; // seconds vs PB ghost at last checkpoint

    this.recording = [];
    this.recordAccum = 0;
    this.splits = [];

    this.pbData = null; // { bestTime, splits, frames }
    this.ghostPlayerProxy = {
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      ax: 0, ay: 0, az: 0,
      facingYaw: 0,
      state: STATES.AIR,
      speed: 0,
      landingImpact: 0,
      wallSide: 1,
      rollTimer: 0,
      ropeActive: false,
      ropeHandSide: 1,
      pivot: null,
      getActivePivot() { return this.pivot; },
    };
  }

  _storageKey(courseId) {
    return `grapple_city_pb_v1_${this.city.seed}_${courseId}`;
  }

  getBestTime(courseId) {
    const raw = safeGetStorage(this._storageKey(courseId));
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed.bestTime === 'number' ? parsed.bestTime : null;
    } catch {
      return null;
    }
  }

  _loadPB(courseId) {
    const raw = safeGetStorage(this._storageKey(courseId));
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.bestTime === 'number' && Array.isArray(parsed.frames)) {
        return parsed;
      }
    } catch { /* ignore */ }
    return null;
  }

  _savePB(courseId, data) {
    try {
      safeSetStorage(this._storageKey(courseId), JSON.stringify(data));
    } catch { /* ignore */ }
  }

  startFreeRoam() {
    this.active = false;
    this.course = null;
    this.finished = false;
    this.pbData = null;
    this.recording = [];
  }

  startCourse(courseId, player, chaseCam) {
    const course = this.courses.find((c) => c.id === courseId) || this.courses[0];
    this.course = course;
    this.active = true;
    this.currentIndex = 0;
    this.elapsed = 0;
    this.finished = false;
    this.finishTime = 0;
    this.isNewRecord = false;
    this.splitDelta = null;
    this.recording = [];
    this.recordAccum = 0;
    this.splits = [];
    this.pbData = this._loadPB(course.id);

    player.reset(course.start.x, course.start.y, course.start.z, course.startYaw);
    chaseCam.reset(course.startYaw, -0.10);
    return course;
  }

  restartCourse(player, chaseCam) {
    if (!this.course) return null;
    return this.startCourse(this.course.id, player, chaseCam);
  }

  update(dt, player, audio) {
    if (!this.active || !this.course || this.finished) return null;

    this.elapsed += dt;

    // Record compact ghost frames at 20 Hz
    this.recordAccum += dt;
    if (this.recording.length === 0 || this.recordAccum >= 0.05) {
      this.recordAccum = 0;
      const pivot = player.getActivePivot();
      this.recording.push([
        +this.elapsed.toFixed(3),
        +player.x.toFixed(2), +player.y.toFixed(2), +player.z.toFixed(2),
        +player.vx.toFixed(1), +player.vy.toFixed(1), +player.vz.toFixed(1),
        +player.facingYaw.toFixed(2),
        player.state,
        player.ropeActive && pivot ? 1 : 0,
        player.ropeHandSide,
        pivot ? +pivot.x.toFixed(1) : 0,
        pivot ? +pivot.y.toFixed(1) : 0,
        pivot ? +pivot.z.toFixed(1) : 0,
      ]);
    }

    // Check active checkpoint capture (generous 10.5m radius for exhilarating high-speed pass-through!)
    const cp = this.course.checkpoints[this.currentIndex];
    if (cp) {
      const dist = Math.hypot(player.x - cp.x, player.y - cp.y, player.z - cp.z);
      if (dist <= 10.5) {
        this.splits.push(this.elapsed);
        if (this.pbData && this.pbData.splits && typeof this.pbData.splits[this.currentIndex] === 'number') {
          this.splitDelta = this.elapsed - this.pbData.splits[this.currentIndex];
        }
        if (audio) audio.handleEvent({ type: 'checkpoint', index: this.currentIndex });
        this.currentIndex++;

        if (this.currentIndex >= this.course.checkpoints.length) {
          this.finished = true;
          this.finishTime = this.elapsed;
          const prevBest = this.pbData ? this.pbData.bestTime : Infinity;
          if (this.finishTime < prevBest) {
            this.isNewRecord = true;
            const newPB = {
              bestTime: +this.finishTime.toFixed(3),
              splits: this.splits.map((s) => +s.toFixed(3)),
              frames: this.recording,
            };
            this.pbData = newPB;
            this._savePB(this.course.id, newPB);
          }
          if (audio) audio.handleEvent({ type: 'courseFinish' });
        }
      }
    }

    return this.sampleGhost(this.elapsed);
  }

  sampleGhost(t) {
    if (!this.pbData || !this.pbData.frames || this.pbData.frames.length < 2) return null;
    const frames = this.pbData.frames;
    if (t > frames[frames.length - 1][0] + 0.5) return null;

    // Binary search for bracketing frames
    let lo = 0;
    let hi = frames.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (frames[mid][0] <= t) lo = mid;
      else hi = mid;
    }
    const a = frames[lo];
    const b = frames[hi];
    const span = Math.max(1e-4, b[0] - a[0]);
    const u = Math.max(0, Math.min(1, (t - a[0]) / span));

    const g = this.ghostPlayerProxy;
    g.x = a[1] + (b[1] - a[1]) * u;
    g.y = a[2] + (b[2] - a[2]) * u;
    g.z = a[3] + (b[3] - a[3]) * u;
    g.vx = a[4] + (b[4] - a[4]) * u;
    g.vy = a[5] + (b[5] - a[5]) * u;
    g.vz = a[6] + (b[6] - a[6]) * u;
    g.speed = Math.hypot(g.vx, g.vy, g.vz);

    let dYaw = b[7] - a[7];
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    g.facingYaw = a[7] + dYaw * u;

    g.state = a[8];
    g.ropeActive = a[9] === 1;
    g.ropeHandSide = a[10] || 1;
    g.pivot = g.ropeActive ? { x: a[11], y: a[12], z: a[13] } : null;
    return g;
  }

  getState() {
    return {
      active: this.active,
      course: this.course,
      checkpoints: this.course ? this.course.checkpoints : [],
      currentIndex: this.currentIndex,
      elapsed: this.elapsed,
      finished: this.finished,
      finishTime: this.finishTime,
      isNewRecord: this.isNewRecord,
      bestTime: this.pbData ? this.pbData.bestTime : null,
      splitDelta: this.splitDelta,
      hasGhost: !!(this.pbData && this.pbData.frames && this.pbData.frames.length >= 2),
    };
  }
}
