// Browser bootstrap for SOLVANE: THE THREEFOLD SPIRE (100% file:// compatible, 0 network calls)

const { VIEW_W, VIEW_H, parseQueryConfig } = require('./constants');
const { Game } = require('./game');

function initBrowser() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });

  const config = parseQueryConfig(window.location.search);
  const game = new Game(config);
  game.input.attachDOM(window, canvas);

  // Unlock procedural WebAudio cleanly on first user interaction
  const unlockAudio = () => {
    game.audio.unlock();
  };
  window.addEventListener('keydown', unlockAudio, { once: false });
  window.addEventListener('pointerdown', unlockAudio, { once: false });

  // Resize crisp DPR-scaled 16:9 canvas cleanly to fit window
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = VIEW_W / VIEW_H;
    let cssW = window.innerWidth;
    let cssH = window.innerHeight;
    if (cssW / cssH > aspect) {
      cssW = Math.floor(cssH * aspect);
    } else {
      cssH = Math.floor(cssW / aspect);
    }
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.round(VIEW_W * dpr);
    canvas.height = Math.round(VIEW_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  window.addEventListener('resize', resize);

  // Expose live game instance for diagnostic inspection (no external requests)
  window.__SOLVANE_GAME__ = game;

  let lastTime = performance.now();
  function loop(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    game.stepFrame(dt);
    game.render(ctx);
    window.requestAnimationFrame(loop);
  }
  window.requestAnimationFrame(loop);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBrowser);
  } else {
    initBrowser();
  }
}

module.exports = { initBrowser };
