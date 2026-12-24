// Application entry point: reads ?scene=1..5 and ?verify=1, initializes WebGL2 spectral renderer.

import { createGLContext } from './core/gl.js';
import { SpectralRenderer } from './core/renderer.js';
import { runVerificationSuite } from './core/verify.js';
import { getSceneById } from './scenes/scenes.js';
import { createUI } from './ui/ui.js';
import { SHADERS } from './shaders_bundle.js';

function showError(err) {
  const el = document.createElement('div');
  el.className = 'error-banner';
  el.innerHTML = `<div style="max-width:520px;line-height:1.6;">
    <h2 style="margin-bottom:10px;color:#f06e6e;">WebGL2 초기화 오류</h2>
    <p style="font-size:13px;color:rgba(243,244,247,0.75);">${String(err?.message || err)}</p>
  </div>`;
  document.body.appendChild(el);
}

function main() {
  try {
    const params = new URLSearchParams(window.location.search);
    const sceneId = params.get('scene') || '1';
    const verifyMode = params.get('verify') === '1';

    const canvas = document.createElement('canvas');
    canvas.id = 'viewport';
    document.body.appendChild(canvas);

    const gl = createGLContext(canvas);
    const initialScene = getSceneById(sceneId);
    const renderer = new SpectralRenderer(gl, SHADERS, initialScene);

    // Choose balanced internal pixel density (sharp on Retina, fast everywhere)
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(320, Math.floor(window.innerWidth * dpr));
      const h = Math.max(240, Math.floor(window.innerHeight * dpr));
      canvas.width = w;
      canvas.height = h;
      renderer.resize(w, h);
    };
    resize();
    window.addEventListener('resize', resize);

    let runningVerify = false;
    let rafId = 0;

    const triggerVerify = async () => {
      if (runningVerify) return;
      runningVerify = true;
      window.__verify = { done: false, checks: [] };
      ui.showVerifyProgress('검증 준비 중...');
      try {
        const res = await runVerificationSuite(renderer, (msg) => ui.showVerifyProgress(msg));
        ui.showVerifyResults(res);
      } catch (err) {
        console.error(err);
        window.__verify = { done: true, allPass: false, error: String(err), checks: [] };
        ui.showVerifyProgress(`오류 발생: ${String(err)}`);
      } finally {
        runningVerify = false;
      }
    };

    const ui = createUI(canvas, renderer, triggerVerify);

    // Expose read-only diagnostics handle for automated testing
    window.__spectralPT = {
      renderer,
      getStats: () => renderer.getInfoStats(),
      setScene: (id) => {
        renderer.setScene(getSceneById(id));
        ui.syncUIFromRenderer();
      },
      setParam: (k, v) => {
        renderer.setParam(k, v);
        ui.syncUIFromRenderer();
      },
    };

    let statTick = 0;
    const loop = () => {
      if (!runningVerify) {
        renderer.renderFrame();
        if (statTick++ % 6 === 0) ui.updateStats();
      }
      rafId = requestAnimationFrame(loop);
    };

    if (verifyMode) {
      // Render 1 quick backdrop frame first, then execute full GPU verification suite!
      renderer.renderFrame();
      triggerVerify();
    }
    rafId = requestAnimationFrame(loop);

    window.addEventListener('beforeunload', () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    });
  } catch (err) {
    console.error(err);
    showError(err);
  }
}

main();
