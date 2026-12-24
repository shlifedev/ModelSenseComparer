// out/src/engine/workerSource.js
// Builds the self-contained isolated Web Worker script that executes learner JS
// with zero network/DOM access, deterministic PRNG option, loop-guard ticks,
// real-time game frame stepping, and headless behavioral simulation for grading.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  function getWorkerCode() {
    // We serialize the worker bootstrap cleanly as a string so it can be loaded
    // into a Blob Worker or data: URI Worker under file:// with zero network requests.
    return `
(function() {
  'use strict';

  // Lock down network and escape APIs inside the worker sandbox
  const BLOCKED_APIS = [
    'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource',
    'importScripts', 'BroadcastChannel', 'indexedDB', 'caches'
  ];
  for (let i = 0; i < BLOCKED_APIS.length; i++) {
    try {
      Object.defineProperty(self, BLOCKED_APIS[i], {
        value: function() {
          const err = new Error('이 연습 공간에서는 외부 네트워크나 저장소에 접근할 수 없어요.');
          err.name = 'SecurityError';
          throw err;
        },
        writable: false,
        configurable: false
      });
    } catch (_) {}
  }

  const WIDTH = 480;
  const HEIGHT = 360;

  // Calibrate exact line offset for new Function() in this browser engine
  const FUNC_LINE_OFFSET = (function() {
    try {
      new Function('throw new Error("__CALIB__");')();
    } catch (e) {
      const stack = String((e && e.stack) || '');
      const m = stack.match(/<anonymous>:(\\d+):/) ||
                stack.match(/Function:(\\d+):/) ||
                stack.match(/eval:(\\d+):/) ||
                stack.match(/:(\\d+):\\d+/);
      if (m) {
        const n = Number(m[1]);
        if (n >= 1 && n <= 12) return n - 1;
      }
    }
    return 2;
  })();

  function extractLine(err, fallbackLine) {
    if (err && typeof err.loopLine === 'number') return err.loopLine;
    if (err && typeof err.lineNumber === 'number' && err.lineNumber > 0) {
      return Math.max(1, err.lineNumber - FUNC_LINE_OFFSET);
    }
    const stack = String((err && err.stack) || '');
    const patterns = [
      /<anonymous>:(\\d+):\\d+/,
      /Function:(\\d+):\\d+/,
      /learner\\.js:(\\d+):\\d+/
    ];
    for (let i = 0; i < patterns.length; i++) {
      const m = stack.match(patterns[i]);
      if (m) {
        const raw = Number(m[1]);
        if (raw > 0) return Math.max(1, raw - FUNC_LINE_OFFSET);
      }
    }
    return fallbackLine || null;
  }

  // Locate approximate line for V8 SyntaxError (which omits stack line)
  function pinpointSyntaxErrorLine(rawCode) {
    const lines = rawCode.split('\\n');
    // Try progressive prefix parsing on balanced points
    let lastGood = 0;
    for (let i = 1; i <= lines.length; i++) {
      const slice = lines.slice(0, i).join('\\n');
      try {
        new Function(slice);
        lastGood = i;
      } catch (e) {
        const msg = String(e && e.message || '');
        // Incomplete block at line i is expected until closing brace
        if (/Unexpected end of input|unterminated/i.test(msg)) {
          continue;
        }
        return i;
      }
    }
    return Math.min(lines.length, lastGood + 1);
  }

  // Deterministic PRNG (Mulberry32) used during grading simulation
  function makeRng(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Shared game runtime instance state
  let currentGame = null;

  function createGameInstance(instrumentedCode, rawCode, options) {
    const opts = options || {};
    const maxTicksPerStep = opts.maxTicksPerStep || 120000;
    const maxMsPerStep = opts.maxMsPerStep || 400;
    const rng = typeof opts.seed === 'number' ? makeRng(opts.seed) : Math.random;

    let stepStart = Date.now();
    let tickCount = 0;

    function resetBudget() {
      stepStart = Date.now();
      tickCount = 0;
    }

    function __tick(line) {
      tickCount++;
      if (tickCount > maxTicksPerStep || (tickCount % 512 === 0 && Date.now() - stepStart > maxMsPerStep)) {
        const err = new Error('INFINITE_LOOP at line ' + line);
        err.name = 'InfiniteLoopError';
        err.loopLine = line;
        throw err;
      }
    }

    const keys = {
      left: false,
      right: false,
      up: false,
      down: false,
      space: false,
      restart: false
    };

    let commands = [];
    let sounds = [];
    let logs = [];
    let frameNumber = 0;

    const api = {
      WIDTH: WIDTH,
      HEIGHT: HEIGHT,
      keys: keys,
      clear: function(color) {
        commands.push({ type: 'clear', color: color || null });
      },
      drawPlayer: function(x, y, size, optsOrColor) {
        commands.push({
          type: 'player',
          x: Number(x),
          y: Number(y),
          size: size === undefined ? 22 : Number(size),
          extra: optsOrColor === undefined ? null : optsOrColor
        });
      },
      drawStar: function(x, y, size, color) {
        commands.push({
          type: 'star',
          x: Number(x),
          y: Number(y),
          size: size === undefined ? 14 : Number(size),
          color: color || null
        });
      },
      drawMeteor: function(x, y, size, color) {
        commands.push({
          type: 'meteor',
          x: Number(x),
          y: Number(y),
          size: size === undefined ? 16 : Number(size),
          color: color || null
        });
      },
      drawHeart: function(x, y, size) {
        commands.push({
          type: 'heart',
          x: Number(x),
          y: Number(y),
          size: size === undefined ? 12 : Number(size)
        });
      },
      drawText: function(text, x, y, size, color, align) {
        commands.push({
          type: 'text',
          text: String(text),
          x: Number(x),
          y: Number(y),
          size: size === undefined ? 18 : Number(size),
          color: color || '#FFFFFF',
          align: align || 'left'
        });
      },
      drawCircle: function(x, y, radius, color) {
        commands.push({
          type: 'circle',
          x: Number(x),
          y: Number(y),
          radius: Number(radius),
          color: color || '#FFFFFF'
        });
      },
      drawRect: function(x, y, w, h, color) {
        commands.push({
          type: 'rect',
          x: Number(x),
          y: Number(y),
          w: Number(w),
          h: Number(h),
          color: color || '#FFFFFF'
        });
      },
      random: function(min, max) {
        if (max === undefined) {
          max = min === undefined ? 1 : min;
          min = 0;
        }
        return min + rng() * (max - min);
      },
      distance: function(x1, y1, x2, y2) {
        const dx = x1 - x2;
        const dy = y1 - y2;
        return Math.sqrt(dx * dx + dy * dy);
      },
      playSound: function(name) {
        sounds.push(String(name || 'star'));
      },
      log: function() {
        const parts = [];
        for (let i = 0; i < arguments.length; i++) {
          const v = arguments[i];
          if (typeof v === 'object' && v !== null) {
            try { parts.push(JSON.stringify(v)); } catch (_) { parts.push(String(v)); }
          } else {
            parts.push(String(v));
          }
        }
        if (logs.length < 40) logs.push(parts.join(' '));
      }
    };

    const consoleProxy = {
      log: api.log,
      warn: api.log,
      error: api.log
    };

    // Compile user code; note zero newlines are added before instrumentedCode so line numbers match 1:1
    const wrapped = instrumentedCode + '\\n;return { update: (typeof update === "function" ? update : null), draw: (typeof draw === "function" ? draw : null) };';

    let factory;
    try {
      factory = new Function(
        '__tick', 'WIDTH', 'HEIGHT', 'keys',
        'clear', 'drawPlayer', 'drawStar', 'drawMeteor', 'drawHeart',
        'drawText', 'drawCircle', 'drawRect',
        'random', 'distance', 'playSound', 'log', 'console',
        wrapped
      );
    } catch (e) {
      const line = extractLine(e) || pinpointSyntaxErrorLine(rawCode);
      throw {
        name: e.name || 'SyntaxError',
        message: e.message || String(e),
        line: line
      };
    }

    resetBudget();
    let hooks;
    try {
      hooks = factory(
        __tick, api.WIDTH, api.HEIGHT, api.keys,
        api.clear, api.drawPlayer, api.drawStar, api.drawMeteor, api.drawHeart,
        api.drawText, api.drawCircle, api.drawRect,
        api.random, api.distance, api.playSound, api.log, consoleProxy
      );
    } catch (e) {
      throw {
        name: e.name || 'Error',
        message: e.message || String(e),
        line: extractLine(e)
      };
    }

    function step(inputKeys, runUpdate) {
      if (inputKeys) {
        keys.left = !!inputKeys.left;
        keys.right = !!inputKeys.right;
        keys.up = !!inputKeys.up;
        keys.down = !!inputKeys.down;
        keys.space = !!inputKeys.space;
        keys.restart = !!inputKeys.restart;
      }
      commands = [];
      sounds = [];
      logs = [];
      resetBudget();
      try {
        if (runUpdate !== false && hooks && hooks.update) {
          hooks.update();
        }
        if (hooks && hooks.draw) {
          hooks.draw();
        }
      } catch (e) {
        throw {
          name: e.name || 'Error',
          message: e.message || String(e),
          line: extractLine(e)
        };
      }
      frameNumber++;
      return {
        frame: frameNumber,
        commands: commands,
        sounds: sounds,
        logs: logs
      };
    }

    // Initial render without advancing update (or return startup logs/sounds)
    const initLogs = logs.slice();
    const initSounds = sounds.slice();
    logs = [];
    sounds = [];

    return {
      step: step,
      initLogs: initLogs,
      initSounds: initSounds,
      hasUpdate: !!(hooks && hooks.update),
      hasDraw: !!(hooks && hooks.draw)
    };
  }

  // Helper to extract summary features from a rendered frame for behavioral grading
  function analyzeFrame(frame) {
    const players = [];
    const stars = [];
    const meteors = [];
    const hearts = [];
    const texts = [];
    const circles = [];
    const rects = [];
    let cleared = false;

    const cmds = frame.commands || [];
    for (let i = 0; i < cmds.length; i++) {
      const c = cmds[i];
      if (c.type === 'clear') cleared = true;
      else if (c.type === 'player') players.push(c);
      else if (c.type === 'star') stars.push(c);
      else if (c.type === 'meteor') meteors.push(c);
      else if (c.type === 'heart') hearts.push(c);
      else if (c.type === 'text') texts.push(c);
      else if (c.type === 'circle') circles.push(c);
      else if (c.type === 'rect') rects.push(c);
    }

    return {
      cleared: cleared,
      players: players,
      stars: stars,
      meteors: meteors,
      hearts: hearts,
      texts: texts,
      circles: circles,
      rects: rects,
      sounds: frame.sounds || [],
      logs: frame.logs || []
    };
  }

  // Scripted behavioral simulation runner inside the worker (so multi-hundred-frame
  // grading takes ~5ms with zero postMessage overhead!)
  function runSimulation(msg) {
    const t0 = Date.now();
    try {
      const game = createGameInstance(msg.instrumentedCode, msg.rawCode, {
        seed: typeof msg.seed === 'number' ? msg.seed : 1337,
        maxTicksPerStep: msg.maxTicksPerStep || 120000,
        maxMsPerStep: msg.maxMsPerStep || 400
      });

      const results = [];
      const phases = msg.phases || [];

      for (let p = 0; p < phases.length; p++) {
        const phase = phases[p];
        const frames = phase.frames || 1;
        const phaseSummary = {
          name: phase.name || ('phase_' + p),
          first: null,
          last: null,
          minPlayerX: Infinity, maxPlayerX: -Infinity,
          minPlayerY: Infinity, maxPlayerY: -Infinity,
          minStarX: Infinity, maxStarX: -Infinity,
          minStarY: Infinity, maxStarY: -Infinity,
          allSounds: [],
          caughtCount: 0,
          caughtPositions: [],
          heartCounts: [],
          maxMeteors: 0,
          meteorMinY: Infinity,
          meteorMaxY: -Infinity,
          meteorRespawns: 0,
          meteorSpeeds: [],
          starMovedFrames: 0,
          star2MovedFrames: 0,
          starOutOfBounds: false,
          framesRun: 0,
          samples: []
        };

        let prevStars = null;
        let prevMeteors = null;

        for (let f = 0; f < frames; f++) {
          let input = Object.assign({ left: false, right: false, up: false, down: false, space: false, restart: false }, phase.keys || {});

          // Smart AI steering modes so behavioral grading works regardless of learner variable names!
          if (phase.steer && prevStars !== null) {
            const lastA = phaseSummary.last;
            const pl = lastA && lastA.players[0];
            if (pl) {
              if (phase.steer === 'toStar' || phase.steer === 'toStar0' || phase.steer === 'toStar1') {
                const targetIdx = phase.steer === 'toStar1' ? 1 : 0;
                const st = lastA.stars[targetIdx] || lastA.stars[0];
                if (st) {
                  if (pl.x < st.x - 4) input.right = true;
                  else if (pl.x > st.x + 4) input.left = true;
                  if (pl.y < st.y - 4) input.down = true;
                  else if (pl.y > st.y + 4) input.up = true;
                }
              } else if (phase.steer === 'toNearestStar') {
                let best = null;
                let bestD = Infinity;
                for (let si = 0; si < lastA.stars.length; si++) {
                  const st = lastA.stars[si];
                  const d = Math.hypot(pl.x - st.x, pl.y - st.y);
                  if (d < bestD) { bestD = d; best = st; }
                }
                if (best) {
                  if (pl.x < best.x - 3) input.right = true;
                  else if (pl.x > best.x + 3) input.left = true;
                  if (pl.y < best.y - 3) input.down = true;
                  else if (pl.y > best.y + 3) input.up = true;
                }
              } else if (phase.steer === 'toMeteor') {
                // Pick the closest meteor that is currently on screen
                let best = null;
                let bestD = Infinity;
                for (let mi = 0; mi < lastA.meteors.length; mi++) {
                  const mt = lastA.meteors[mi];
                  if (mt.y >= -20 && mt.y <= HEIGHT - 10) {
                    const d = Math.hypot(pl.x - mt.x, pl.y - mt.y);
                    if (d < bestD) { bestD = d; best = mt; }
                  }
                }
                if (best) {
                  if (pl.x < best.x - 3) input.right = true;
                  else if (pl.x > best.x + 3) input.left = true;
                  if (pl.y < best.y - 3) input.down = true;
                  else if (pl.y > best.y + 3) input.up = true;
                }
              } else if (phase.steer === 'awayFromMeteors') {
                // Stay near bottom-center while dodging nearby meteors
                let danger = null;
                for (let mi = 0; mi < lastA.meteors.length; mi++) {
                  const mt = lastA.meteors[mi];
                  if (Math.hypot(pl.x - mt.x, pl.y - mt.y) < 75) {
                    danger = mt;
                    break;
                  }
                }
                if (danger) {
                  if (pl.x < danger.x) input.left = true; else input.right = true;
                  if (pl.y < danger.y) input.up = true; else input.down = true;
                }
              }
            }
          }

          if (phase.tapRestartOnFrame === f) {
            input.restart = true;
          }

          const frame = game.step(input, phase.runUpdate !== false);
          const a = analyzeFrame(frame);
          phaseSummary.framesRun++;

          if (f === 0) phaseSummary.first = a;
          phaseSummary.last = a;

          if (phase.sampleEvery && (f % phase.sampleEvery === 0)) {
            phaseSummary.samples.push(a);
          }

          for (let s = 0; s < a.sounds.length; s++) {
            phaseSummary.allSounds.push(a.sounds[s]);
          }

          if (a.players.length > 0) {
            const p0 = a.players[0];
            if (isFinite(p0.x)) {
              if (p0.x < phaseSummary.minPlayerX) phaseSummary.minPlayerX = p0.x;
              if (p0.x > phaseSummary.maxPlayerX) phaseSummary.maxPlayerX = p0.x;
            }
            if (isFinite(p0.y)) {
              if (p0.y < phaseSummary.minPlayerY) phaseSummary.minPlayerY = p0.y;
              if (p0.y > phaseSummary.maxPlayerY) phaseSummary.maxPlayerY = p0.y;
            }
          }

          if (a.stars.length > 0) {
            for (let si = 0; si < a.stars.length; si++) {
              const st = a.stars[si];
              if (st.x < phaseSummary.minStarX) phaseSummary.minStarX = st.x;
              if (st.x > phaseSummary.maxStarX) phaseSummary.maxStarX = st.x;
              if (st.y < phaseSummary.minStarY) phaseSummary.minStarY = st.y;
              if (st.y > phaseSummary.maxStarY) phaseSummary.maxStarY = st.y;
              if (st.x < -30 || st.x > WIDTH + 30 || st.y < -30 || st.y > HEIGHT + 30) {
                phaseSummary.starOutOfBounds = true;
              }
            }

            if (prevStars && prevStars.length > 0) {
              const d0 = Math.hypot(a.stars[0].x - prevStars[0].x, a.stars[0].y - prevStars[0].y);
              if (d0 > 0.1 && d0 < 15) phaseSummary.starMovedFrames++;
              if (d0 > 35) {
                phaseSummary.caughtCount++;
                phaseSummary.caughtPositions.push({ x: Math.round(a.stars[0].x), y: Math.round(a.stars[0].y), starIndex: 0 });
              }
              if (a.stars.length > 1 && prevStars.length > 1) {
                const d1 = Math.hypot(a.stars[1].x - prevStars[1].x, a.stars[1].y - prevStars[1].y);
                if (d1 > 0.1 && d1 < 15) phaseSummary.star2MovedFrames++;
                if (d1 > 35) {
                  phaseSummary.caughtCount++;
                  phaseSummary.caughtPositions.push({ x: Math.round(a.stars[1].x), y: Math.round(a.stars[1].y), starIndex: 1 });
                }
              }
            }
          }

          phaseSummary.heartCounts.push(a.hearts.length);

          if (a.meteors.length > phaseSummary.maxMeteors) {
            phaseSummary.maxMeteors = a.meteors.length;
          }
          for (let mi = 0; mi < a.meteors.length; mi++) {
            const mt = a.meteors[mi];
            if (mt.y < phaseSummary.meteorMinY) phaseSummary.meteorMinY = mt.y;
            if (mt.y > phaseSummary.meteorMaxY) phaseSummary.meteorMaxY = mt.y;
          }
          if (prevMeteors && prevMeteors.length === a.meteors.length && a.meteors.length > 0) {
            for (let mi = 0; mi < a.meteors.length; mi++) {
              const dy = a.meteors[mi].y - prevMeteors[mi].y;
              if (dy > 0.05 && dy < 25) {
                phaseSummary.meteorSpeeds.push(dy);
              } else if (dy < -100) {
                phaseSummary.meteorRespawns++;
              }
            }
          }

          prevStars = a.stars;
          prevMeteors = a.meteors;

          // Optional early stop condition for speed
          if (phase.stopOnCatches && phaseSummary.caughtCount >= phase.stopOnCatches) {
            break;
          }
          if (phase.stopOnHeartsBelow !== undefined && a.hearts.length <= phase.stopOnHeartsBelow) {
            break;
          }
        }

        // Compute average meteor speed cleanly
        if (phaseSummary.meteorSpeeds.length > 0) {
          let sum = 0;
          for (let i = 0; i < phaseSummary.meteorSpeeds.length; i++) sum += phaseSummary.meteorSpeeds[i];
          phaseSummary.avgMeteorSpeed = sum / phaseSummary.meteorSpeeds.length;
        } else {
          phaseSummary.avgMeteorSpeed = 0;
        }
        // Don't ship huge arrays back over postMessage
        phaseSummary.meteorSpeeds = undefined;
        if (phaseSummary.heartCounts.length > 20) {
          // Keep compact summary of distinct transitions
          const compact = [phaseSummary.heartCounts[0]];
          for (let i = 1; i < phaseSummary.heartCounts.length; i++) {
            if (phaseSummary.heartCounts[i] !== compact[compact.length - 1]) {
              compact.push(phaseSummary.heartCounts[i]);
            }
          }
          phaseSummary.heartTransitions = compact;
          phaseSummary.heartFirst = phaseSummary.heartCounts[0];
          phaseSummary.heartLast = phaseSummary.heartCounts[phaseSummary.heartCounts.length - 1];
          phaseSummary.heartCounts = undefined;
        } else {
          phaseSummary.heartTransitions = phaseSummary.heartCounts;
          phaseSummary.heartFirst = phaseSummary.heartCounts[0];
          phaseSummary.heartLast = phaseSummary.heartCounts[phaseSummary.heartCounts.length - 1];
        }

        results.push(phaseSummary);
      }

      self.postMessage({
        type: 'simResult',
        id: msg.id,
        ok: true,
        elapsedMs: Date.now() - t0,
        hasUpdate: game.hasUpdate,
        hasDraw: game.hasDraw,
        phases: results
      });
    } catch (err) {
      self.postMessage({
        type: 'simResult',
        id: msg.id,
        ok: false,
        elapsedMs: Date.now() - t0,
        error: {
          name: err.name || 'Error',
          message: err.message || String(err),
          line: err.line || null
        }
      });
    }
  }

  self.onmessage = function(ev) {
    const msg = ev.data;
    if (!msg) return;

    if (msg.type === 'init') {
      try {
        currentGame = createGameInstance(msg.instrumentedCode, msg.rawCode, msg.options || {});
        // Produce initial frame right away so screen isn't blank
        const firstFrame = currentGame.step(msg.keys || {}, true);
        self.postMessage({
          type: 'ready',
          id: msg.id,
          frame: firstFrame,
          initLogs: currentGame.initLogs,
          initSounds: currentGame.initSounds,
          hasUpdate: currentGame.hasUpdate,
          hasDraw: currentGame.hasDraw
        });
      } catch (err) {
        currentGame = null;
        self.postMessage({
          type: 'error',
          id: msg.id,
          error: {
            name: err.name || 'Error',
            message: err.message || String(err),
            line: err.line || null
          }
        });
      }
      return;
    }

    if (msg.type === 'step') {
      if (!currentGame) return;
      try {
        const frame = currentGame.step(msg.keys || {}, true);
        self.postMessage({
          type: 'frame',
          id: msg.id,
          frame: frame
        });
      } catch (err) {
        currentGame = null;
        self.postMessage({
          type: 'error',
          id: msg.id,
          error: {
            name: err.name || 'Error',
            message: err.message || String(err),
            line: err.line || null
          }
        });
      }
      return;
    }

    if (msg.type === 'simulate') {
      runSimulation(msg);
      return;
    }
  };
})();
`;
  }

  School.workerSource = {
    getWorkerCode
  };
})(typeof self !== 'undefined' ? self : window);
