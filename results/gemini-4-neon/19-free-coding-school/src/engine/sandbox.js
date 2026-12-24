// out/src/engine/sandbox.js
// Manages isolated Worker execution for live game play and headless behavioral
// grading, with hard watchdog timeouts so infinite loops NEVER freeze the page.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  let cachedWorkerBlobUrl = null;

  function createIsolatedWorker() {
    const code = School.workerSource.getWorkerCode();
    // Strategy 1: Blob URL Worker (works in Chrome/Firefox/Safari on file:// & http://)
    try {
      if (!cachedWorkerBlobUrl) {
        const blob = new Blob([code], { type: 'text/javascript' });
        cachedWorkerBlobUrl = URL.createObjectURL(blob);
      }
      return new Worker(cachedWorkerBlobUrl);
    } catch (_) {}

    // Strategy 2: data: URI Worker fallback
    try {
      return new Worker('data:text/javascript;charset=utf-8,' + encodeURIComponent(code));
    } catch (_) {}

    return null;
  }

  /**
   * Live interactive game runner backed by a dedicated Web Worker + watchdog.
   */
  function createLiveRunner(callbacks) {
    const cb = callbacks || {};
    let worker = null;
    let running = false;
    let rafId = null;
    let pendingStep = false;
    let watchdogTimer = null;
    let currentCode = '';
    let runSeq = 0;

    function clearWatchdog() {
      if (watchdogTimer !== null) {
        clearTimeout(watchdogTimer);
        watchdogTimer = null;
      }
    }

    function stop() {
      running = false;
      pendingStep = false;
      clearWatchdog();
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (worker) {
        try { worker.terminate(); } catch (_) {}
        worker = null;
      }
    }

    function armWatchdog(seq, timeoutMs) {
      clearWatchdog();
      watchdogTimer = setTimeout(() => {
        if (seq !== runSeq) return;
        stop();
        const translated = School.errorTranslator.translateError({
          name: 'InfiniteLoopError',
          message: 'INFINITE_LOOP watchdog timeout (' + timeoutMs + 'ms)',
          line: null
        }, currentCode);
        if (cb.onError) cb.onError(translated);
      }, timeoutMs);
    }

    function start(rawCode, getKeysFn) {
      stop();
      runSeq++;
      const seq = runSeq;
      currentCode = rawCode;

      const instrumented = School.loopGuard.instrumentLoops(rawCode);
      worker = createIsolatedWorker();
      if (!worker) {
        if (cb.onError) {
          cb.onError({
            title: '실행 환경을 열지 못했어요',
            message: '이 브라우저에서 격리 실행기(Web Worker)를 시작할 수 없어요.',
            tip: 'Chrome, Safari, Firefox 최신 버전에서 열어 주세요.',
            line: null,
            raw: 'Worker unavailable'
          });
        }
        return;
      }

      running = true;
      pendingStep = true;
      armWatchdog(seq, 1200);

      worker.onmessage = function (ev) {
        if (seq !== runSeq) return;
        const msg = ev.data;
        if (!msg) return;

        if (msg.type === 'ready' || msg.type === 'frame') {
          clearWatchdog();
          pendingStep = false;
          if (msg.type === 'ready' && cb.onReady) {
            cb.onReady(msg);
          }
          if (cb.onFrame && msg.frame) {
            cb.onFrame(msg.frame);
          }
          return;
        }

        if (msg.type === 'error') {
          stop();
          const translated = School.errorTranslator.translateError(msg.error || {}, currentCode);
          if (cb.onError) cb.onError(translated);
          return;
        }
      };

      worker.onerror = function (ev) {
        if (seq !== runSeq) return;
        stop();
        const translated = School.errorTranslator.translateError({
          name: 'Error',
          message: ev.message || 'Worker error',
          line: null
        }, currentCode);
        if (cb.onError) cb.onError(translated);
      };

      worker.postMessage({
        type: 'init',
        id: seq,
        instrumentedCode: instrumented,
        rawCode: rawCode,
        keys: getKeysFn ? getKeysFn() : {},
        options: {
          maxTicksPerStep: 120000,
          maxMsPerStep: 400
        }
      });

      function tickLoop() {
        if (!running || seq !== runSeq) return;
        if (!pendingStep && worker) {
          pendingStep = true;
          armWatchdog(seq, 1000);
          worker.postMessage({
            type: 'step',
            id: seq,
            keys: getKeysFn ? getKeysFn() : {}
          });
        }
        rafId = requestAnimationFrame(tickLoop);
      }
      rafId = requestAnimationFrame(tickLoop);
    }

    return {
      start,
      stop,
      isRunning: () => running
    };
  }

  /**
   * Headless isolated simulation for behavioral grading & ?verify=1 checks.
   * Always resolves within timeoutMs (default 1500ms), killing runaway Workers cleanly.
   */
  function runSimulation(rawCode, phases, options) {
    const opts = options || {};
    const timeoutMs = opts.timeoutMs || 1500;
    const t0 = performance.now();

    return new Promise((resolve) => {
      const worker = createIsolatedWorker();
      if (!worker) {
        resolve({
          ok: false,
          elapsedMs: Math.round(performance.now() - t0),
          error: { name: 'Error', message: 'Worker unavailable', line: null },
          translated: {
            title: '채점 실행기를 열지 못했어요',
            message: '이 브라우저에서 Web Worker를 시작할 수 없어요.',
            tip: '',
            line: null,
            raw: 'Worker unavailable'
          }
        });
        return;
      }

      let finished = false;
      const timer = setTimeout(() => {
        if (finished) return;
        finished = true;
        try { worker.terminate(); } catch (_) {}
        const err = {
          name: 'InfiniteLoopError',
          message: 'INFINITE_LOOP watchdog timeout (' + timeoutMs + 'ms)',
          line: null
        };
        resolve({
          ok: false,
          timedOut: true,
          elapsedMs: Math.round(performance.now() - t0),
          error: err,
          translated: School.errorTranslator.translateError(err, rawCode)
        });
      }, timeoutMs);

      function done(result) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        try { worker.terminate(); } catch (_) {}
        resolve(result);
      }

      worker.onmessage = function (ev) {
        const msg = ev.data;
        if (!msg || msg.type !== 'simResult') return;
        const elapsed = Math.round(performance.now() - t0);
        if (msg.ok) {
          done({
            ok: true,
            elapsedMs: elapsed,
            hasUpdate: msg.hasUpdate,
            hasDraw: msg.hasDraw,
            phases: msg.phases
          });
        } else {
          done({
            ok: false,
            elapsedMs: elapsed,
            error: msg.error,
            translated: School.errorTranslator.translateError(msg.error || {}, rawCode)
          });
        }
      };

      worker.onerror = function (ev) {
        const err = { name: 'Error', message: ev.message || 'Worker error', line: null };
        done({
          ok: false,
          elapsedMs: Math.round(performance.now() - t0),
          error: err,
          translated: School.errorTranslator.translateError(err, rawCode)
        });
      };

      const instrumented = School.loopGuard.instrumentLoops(rawCode);
      worker.postMessage({
        type: 'simulate',
        id: 1,
        instrumentedCode: instrumented,
        rawCode: rawCode,
        phases: phases,
        seed: typeof opts.seed === 'number' ? opts.seed : 1337,
        maxTicksPerStep: opts.maxTicksPerStep || 120000,
        maxMsPerStep: opts.maxMsPerStep || 350
      });
    });
  }

  School.sandbox = {
    createLiveRunner,
    runSimulation
  };
})(typeof self !== 'undefined' ? self : window);
