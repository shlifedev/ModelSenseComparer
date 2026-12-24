// Lightweight Canvas VFX overlay: particles, acoustic shockwaves, slash arcs, ambient dust motes.

export class VfxCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.rings = [];
    this.slashes = [];
    this.motes = [];
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.raf = null;
    this.lastTime = 0;

    this.resize();
    this._seedMotes();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.start();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _seedMotes() {
    this.motes = [];
    for (let i = 0; i < 34; i++) {
      this.motes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 0.9 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 10,
        vy: -4 - Math.random() * 9,
        a: 0.14 + Math.random() * 0.28,
      });
    }
  }

  burst(x, y, color = '#f5d487', count = 16, speed = 220) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.32,
        r: 2 + Math.random() * 3.5,
        color,
      });
    }
  }

  ring(x, y, color = '#52d1a0', maxR = 110, dur = 0.45, width = 3) {
    this.rings.push({ x, y, color, maxR, dur, life: 0, width });
  }

  slash(x, y, color = '#f5d487') {
    this.slashes.push({ x, y, color, life: 0, dur: 0.26, angle: -0.65 + (Math.random() - 0.5) * 0.35 });
  }

  start() {
    if (this.raf) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this._render(dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  _render(dt) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Ambient golden motes
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < -10) {
        m.y = this.height + 10;
        m.x = Math.random() * this.width;
      }
      if (m.x < -10) m.x = this.width + 10;
      if (m.x > this.width + 10) m.x = -10;
      ctx.globalAlpha = m.a;
      ctx.fillStyle = '#e8c77b';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.dur) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.life / r.dur;
      const ease = 1 - Math.pow(1 - t, 3);
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, 12 + r.maxR * ease, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Slash arcs
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life += dt;
      if (s.life >= s.dur) {
        this.slashes.splice(i, 1);
        continue;
      }
      const t = s.life / s.dur;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 10 * (1 - t);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 56, -Math.PI * 0.48 + t * 0.35, Math.PI * 0.18 + t * 0.4);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const t = p.life / p.maxLife;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this._onResize);
  }
}
