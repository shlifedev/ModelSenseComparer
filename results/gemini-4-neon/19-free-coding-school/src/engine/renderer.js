// out/src/engine/renderer.js
// Pure-code HiDPI Canvas 2D game renderer with procedural twilight sky,
// glowing star-craft, spinning stars, fiery meteors, hearts, and sparkle bursts.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  const WIDTH = 480;
  const HEIGHT = 360;

  // Deterministic background starfield (no randomness needed at load time)
  const BG_STARS = (function () {
    const arr = [];
    let s = 4219;
    function next() {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    }
    for (let i = 0; i < 46; i++) {
      arr.push({
        x: Math.round(next() * WIDTH),
        y: Math.round(next() * (HEIGHT * 0.78)),
        r: 0.7 + next() * 1.4,
        phase: next() * Math.PI * 2,
        speed: 0.02 + next() * 0.03
      });
    }
    return arr;
  })();

  function createRenderer(canvas) {
    const ctx = canvas.getContext('2d');
    const reducedMotion = typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let tick = 0;
    let lastPlayerPos = null;
    let playerTilt = 0;
    let particles = [];

    function setupDPR() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(WIDTH * dpr);
      const targetH = Math.round(HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnBurst(x, y, color, count) {
      if (reducedMotion) return;
      const n = count || 12;
      for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
        const spd = 1.2 + Math.random() * 2.6;
        particles.push({
          x: x,
          y: y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          life: 18 + Math.floor(Math.random() * 14),
          maxLife: 30,
          r: 2 + Math.random() * 2.2,
          color: color
        });
      }
      if (particles.length > 90) {
        particles = particles.slice(particles.length - 90);
      }
    }

    function paintSky(customColor) {
      if (customColor) {
        ctx.fillStyle = customColor;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
        grad.addColorStop(0, '#0B1228');
        grad.addColorStop(0.62, '#172548');
        grad.addColorStop(1, '#263861');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }

      // Subtle background stars
      for (let i = 0; i < BG_STARS.length; i++) {
        const st = BG_STARS[i];
        const alpha = reducedMotion
          ? 0.45
          : 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(tick * st.speed + st.phase));
        ctx.fillStyle = 'rgba(248, 250, 252, ' + alpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft crescent moon in top-right distance
      ctx.save();
      ctx.fillStyle = 'rgba(255, 241, 198, 0.16)';
      ctx.beginPath();
      ctx.arc(426, 54, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = customColor || '#101B36';
      ctx.beginPath();
      ctx.arc(433, 49, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Distant soft mountain ridge along the bottom edge
      ctx.fillStyle = 'rgba(11, 18, 38, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT);
      ctx.lineTo(0, HEIGHT - 34);
      ctx.quadraticCurveTo(65, HEIGHT - 58, 130, HEIGHT - 32);
      ctx.quadraticCurveTo(215, HEIGHT - 70, 300, HEIGHT - 36);
      ctx.quadraticCurveTo(390, HEIGHT - 64, WIDTH, HEIGHT - 28);
      ctx.lineTo(WIDTH, HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    function paintPlayer(cmd) {
      const x = cmd.x;
      const y = cmd.y;
      const s = Math.max(8, cmd.size || 22);
      const isBlink = cmd.extra === true || cmd.extra === 'blink';

      // Smoothly tilt based on recent horizontal velocity
      if (lastPlayerPos) {
        const dx = x - lastPlayerPos.x;
        const targetTilt = Math.max(-0.28, Math.min(0.28, dx * 0.045));
        playerTilt += (targetTilt - playerTilt) * 0.25;
      }
      lastPlayerPos = { x: x, y: y };

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(playerTilt);
      if (isBlink && Math.floor(tick / 4) % 2 === 0) {
        ctx.globalAlpha = 0.42;
      }

      // Warm lantern aura behind craft
      const glow = ctx.createRadialGradient(0, 0, s * 0.15, 0, 0, s * 1.45);
      glow.addColorStop(0, 'rgba(126, 232, 212, 0.34)');
      glow.addColorStop(1, 'rgba(126, 232, 212, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, s * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Animated thruster flame underneath
      const flameLen = s * (0.45 + 0.18 * Math.sin(tick * 0.55));
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, s * 0.55);
      ctx.lineTo(0, s * 0.65 + flameLen);
      ctx.lineTo(s * 0.24, s * 0.55);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFF3B0';
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, s * 0.55);
      ctx.lineTo(0, s * 0.58 + flameLen * 0.62);
      ctx.lineTo(s * 0.12, s * 0.55);
      ctx.closePath();
      ctx.fill();

      // Side wings
      ctx.fillStyle = '#2A9D8F';
      ctx.beginPath();
      ctx.moveTo(-s * 0.88, s * 0.42);
      ctx.lineTo(-s * 0.34, -s * 0.15);
      ctx.lineTo(-s * 0.32, s * 0.52);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(s * 0.88, s * 0.42);
      ctx.lineTo(s * 0.34, -s * 0.15);
      ctx.lineTo(s * 0.32, s * 0.52);
      ctx.closePath();
      ctx.fill();

      // Main hull (sleek star-glider)
      ctx.fillStyle = (typeof cmd.extra === 'string' && cmd.extra !== 'blink') ? cmd.extra : '#F4F1EA';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.92);
      ctx.quadraticCurveTo(s * 0.56, -s * 0.18, s * 0.42, s * 0.62);
      ctx.lineTo(-s * 0.42, s * 0.62);
      ctx.quadraticCurveTo(-s * 0.56, -s * 0.18, 0, -s * 0.92);
      ctx.closePath();
      ctx.fill();

      // Cockpit window
      ctx.fillStyle = '#56CFE1';
      ctx.beginPath();
      ctx.arc(0, -s * 0.12, s * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E0FBFC';
      ctx.beginPath();
      ctx.arc(-s * 0.07, -s * 0.19, s * 0.09, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    function paintStar(cmd) {
      const x = cmd.x;
      const y = cmd.y;
      const r = Math.max(6, cmd.size || 14);
      const fill = cmd.color || '#FFD166';
      const pulse = reducedMotion ? 1 : 1 + 0.08 * Math.sin(tick * 0.12 + x * 0.03);
      const rot = reducedMotion ? 0 : tick * 0.025;

      ctx.save();
      ctx.translate(x, y);

      // Soft halo
      const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.85);
      glow.addColorStop(0, 'rgba(255, 209, 102, 0.42)');
      glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
      ctx.fill();

      // 5-pointed star
      ctx.rotate(rot);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.46;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Bright center highlight
      ctx.fillStyle = '#FFFDF0';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    function paintMeteor(cmd) {
      const x = cmd.x;
      const y = cmd.y;
      const r = Math.max(7, cmd.size || 16);
      const coreColor = cmd.color || '#E76F51';

      ctx.save();
      ctx.translate(x, y);

      // Fiery upward tail so meteors read unmistakably as falling hazards
      const tailGrad = ctx.createLinearGradient(0, -r * 2.5, 0, r * 0.4);
      tailGrad.addColorStop(0, 'rgba(255, 107, 107, 0)');
      tailGrad.addColorStop(0.55, 'rgba(247, 127, 0, 0.48)');
      tailGrad.addColorStop(1, 'rgba(255, 209, 102, 0.72)');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.1);
      ctx.lineTo(0, -r * 2.55);
      ctx.lineTo(r * 0.72, -r * 0.1);
      ctx.closePath();
      ctx.fill();

      // Jagged rocky meteor body
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      const pts = [
        [0, -r * 1.0],
        [r * 0.78, -r * 0.58],
        [r * 1.0, r * 0.12],
        [r * 0.56, r * 0.88],
        [-r * 0.22, r * 0.96],
        [-r * 0.9, r * 0.45],
        [-r * 0.84, -r * 0.44]
      ];
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();

      // Crisp crimson rim and crater dots
      ctx.strokeStyle = '#FFB703';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = 'rgba(72, 20, 26, 0.48)';
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.1, r * 0.22, 0, Math.PI * 2);
      ctx.arc(r * 0.28, r * 0.25, r * 0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    function paintHeart(cmd) {
      const x = cmd.x;
      const y = cmd.y;
      const s = Math.max(6, cmd.size || 12);

      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#EF476F';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.72);
      ctx.bezierCurveTo(-s * 1.2, -s * 0.1, -s * 0.92, -s * 0.98, 0, -s * 0.34);
      ctx.bezierCurveTo(s * 0.92, -s * 0.98, s * 1.2, -s * 0.1, 0, s * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.beginPath();
      ctx.arc(-s * 0.32, -s * 0.28, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function paintText(cmd) {
      ctx.save();
      const size = Math.max(10, Math.min(48, cmd.size || 18));
      ctx.font = '700 ' + size + 'px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", -apple-system, sans-serif';
      ctx.textAlign = cmd.align || 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(11, 18, 38, 0.78)';
      ctx.fillText(cmd.text, cmd.x + 1.5, cmd.y + 1.5);
      ctx.fillStyle = cmd.color || '#F8FAFC';
      ctx.fillText(cmd.text, cmd.x, cmd.y);
      ctx.restore();
    }

    function updateAndPaintParticles() {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life--;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function renderFrame(frame) {
      setupDPR();
      tick++;

      const cmds = (frame && frame.commands) || [];
      let hadClear = false;
      let playerDraw = null;

      for (let i = 0; i < cmds.length; i++) {
        const c = cmds[i];
        if (c.type === 'clear') {
          paintSky(c.color);
          hadClear = true;
        } else if (c.type === 'player') {
          playerDraw = c;
          paintPlayer(c);
        } else if (c.type === 'star') {
          paintStar(c);
        } else if (c.type === 'meteor') {
          paintMeteor(c);
        } else if (c.type === 'heart') {
          paintHeart(c);
        } else if (c.type === 'text') {
          paintText(c);
        } else if (c.type === 'circle') {
          ctx.fillStyle = c.color || '#FFFFFF';
          ctx.beginPath();
          ctx.arc(c.x, c.y, Math.max(0, c.radius), 0, Math.PI * 2);
          ctx.fill();
        } else if (c.type === 'rect') {
          ctx.fillStyle = c.color || '#FFFFFF';
          ctx.fillRect(c.x, c.y, c.w, c.h);
        }
      }

      if (!hadClear && cmds.length === 0) {
        paintSky(null);
      }

      // Spawn celebratory sparkle burst when sound events occur
      const sounds = (frame && frame.sounds) || [];
      for (let s = 0; s < sounds.length; s++) {
        const name = sounds[s];
        const bx = playerDraw ? playerDraw.x : WIDTH / 2;
        const by = playerDraw ? playerDraw.y : HEIGHT / 2;
        if (name === 'star') spawnBurst(bx, by, '#FFD166', 14);
        else if (name === 'hit') spawnBurst(bx, by, '#EF476F', 16);
        else if (name === 'levelup') spawnBurst(bx, by, '#72EFDD', 18);
      }

      updateAndPaintParticles();
    }

    function renderPlaceholder(message) {
      setupDPR();
      paintSky(null);
      ctx.save();
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.font = '600 16px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(message || '실행 버튼을 누르면 여기에 게임이 나타나요', WIDTH / 2, HEIGHT / 2);
      ctx.restore();
    }

    function resetEffects() {
      particles = [];
      lastPlayerPos = null;
      playerTilt = 0;
    }

    return {
      WIDTH,
      HEIGHT,
      renderFrame,
      renderPlaceholder,
      resetEffects
    };
  }

  School.renderer = {
    WIDTH,
    HEIGHT,
    createRenderer
  };
})(typeof self !== 'undefined' ? self : window);
