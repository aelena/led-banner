// Motor de renderizado del Cartel LED.
// Todo se dibuja en <canvas> con requestAnimationFrame (scroll fluido a 60 fps).
//
// Estilos:
//   panel  – Panel LED: rejilla de LEDs apagados de fondo, texto/emoji gigante
//            con brillo y partículas flotando (el look de la captura de ejemplo).
//   matrix – Matriz LED real: el texto se muestrea a una rejilla de bombillas.
//   sharp  – Texto nítido, tipografía ultra gruesa.
//   ascii  – Terminal retro con caracteres de bloque █ ▓ ▒ ░ y fósforo.

const SANS = 'Impact, "Arial Black", "Helvetica Neue", Arial, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const MONO = '"Courier New", Courier, ui-monospace, monospace';
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const EMOJI_RE = /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*/gu;

export const ASCII_TINTS = { green: '#33ff66', amber: '#ffb000', white: '#e8f0ff', color: null };

const PARTICLE_SETS = {
  hearts: ['💗', '💖', '💗', '💕'],
  sparkles: ['✨', '⭐', '🌟'],
  fire: ['🔥'],
  party: ['🎉', '🪩', '🥳'],
  music: ['🎶', '🎵'],
};
const CONFETTI_COLORS = ['#ff2d6f', '#ffd400', '#00e5ff', '#7cff4f', '#b14dff', '#ff8a00'];

export function extractEmojis(text) {
  return [...new Set(String(text).match(EMOJI_RE) || [])];
}

function hexToRgb(hex) {
  const n = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgbCss = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

/* ------------------------------------------------------------------ */
/* Partículas (corazones flotando, confeti...)                          */
/* ------------------------------------------------------------------ */
export class Particles {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.list = [];
    this.glyphs = [];
    this.kind = 'none';
    this.sprites = new Map();
    this.acc = 0;
  }

  setKind(kind, text = '') {
    const key = kind === 'auto' ? `auto:${text}` : kind;
    if (key === this.key) return;
    if (this.key !== undefined) this.list.length = 0;
    this.key = key;
    this.kind = kind;
    if (kind === 'auto') this.glyphs = extractEmojis(text).slice(0, 6);
    else if (kind === 'confetti') this.glyphs = ['#confetti'];
    else this.glyphs = PARTICLE_SETS[kind] || [];
  }

  sprite(glyph) {
    let s = this.sprites.get(glyph);
    if (!s) {
      s = document.createElement('canvas');
      s.width = s.height = 128;
      const c = s.getContext('2d');
      c.font = `100px ${EMOJI_FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(glyph, 64, 70);
      this.sprites.set(glyph, s);
    }
    return s;
  }

  spawn(W, H) {
    const glyph = this.glyphs[(Math.random() * this.glyphs.length) | 0];
    const confetti = glyph === '#confetti';
    const size = H * (confetti ? 0.018 + Math.random() * 0.02 : 0.05 + Math.random() * 0.075);
    const speed = H * (confetti ? 0.22 + Math.random() * 0.25 : 0.14 + Math.random() * 0.2);
    this.list.push({
      glyph, confetti, size,
      x: Math.random() * W,
      y: confetti ? -size : H + size,
      vy: confetti ? speed : -speed,
      life: (H + size * 3) / speed,
      age: 0,
      sway: H * (0.03 + Math.random() * 0.06),
      wf: 1 + Math.random() * 2,
      ph: Math.random() * 6.28,
      alpha: confetti ? 1 : 0.55 + Math.random() * 0.45,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 8,
      color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
    });
  }

  step(dt) {
    const { ctx, canvas } = this;
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    if (!this.glyphs.length || W < 2) return;
    const confetti = this.glyphs[0] === '#confetti';
    const rate = (confetti ? 16 : 3.2) * Math.max(0.7, W / H);
    this.acc = Math.min(this.acc + dt * rate, 3);
    while (this.acc >= 1 && this.list.length < 90) { this.acc -= 1; this.spawn(W, H); }

    const keep = [];
    for (const p of this.list) {
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) continue;
      keep.push(p);
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const x = p.x + Math.sin(p.age * p.wf + p.ph) * p.sway;
      ctx.globalAlpha = p.alpha * Math.min(1, t * 8) * Math.min(1, (1 - t) * 3);
      if (p.confetti) {
        ctx.save();
        ctx.translate(x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
      } else {
        ctx.drawImage(this.sprite(p.glyph), x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
    this.list = keep;
  }
}

/* ------------------------------------------------------------------ */
/* Motor principal                                                       */
/* ------------------------------------------------------------------ */
export class LedEngine {
  constructor(container) {
    this.el = container;
    container.classList.add('led-surface');
    this.bg = document.createElement('div');
    this.bg.className = 'led-bg';
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'led-main';
    this.fx = document.createElement('canvas');
    this.fx.className = 'led-fx';
    this.scan = document.createElement('div');
    this.scan.className = 'led-scan';
    container.append(this.bg, this.canvas, this.fx, this.scan);

    this.ctx = this.canvas.getContext('2d');
    this.low = document.createElement('canvas');
    this.lowCtx = this.low.getContext('2d', { willReadFrequently: true });
    this.out = document.createElement('canvas');
    this.outCtx = this.out.getContext('2d');
    this.glow = document.createElement('canvas');
    this.glowCtx = this.glow.getContext('2d');
    this.particles = new Particles(this.fx);

    this.cfg = null;
    this.W = 0; this.H = 0; this.cssH = 0;
    this.x = 0; this.time = 0;
    this.running = false; this.paused = false;
    this.raf = 0; this.last = 0;
    this._tick = this._tick.bind(this);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
  }

  setConfig(cfg) {
    const prev = this.cfg;
    this.cfg = { ...cfg };
    const reset = !prev || prev.text !== cfg.text || prev.motion !== cfg.motion ||
      prev.direction !== cfg.direction || prev.style !== cfg.style;
    this.particles.setKind(cfg.particles, cfg.text);
    this.el.dataset.style = cfg.style;
    this.el.style.setProperty('--led-bg', cfg.bg);
    this.el.classList.toggle('mirror', !!cfg.mirror);
    this.layout(reset);
    if (!this.running) this.render(0);
  }

  resize() {
    const r = this.el.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, Math.round(r.width * dpr));
    const H = Math.max(1, Math.round(r.height * dpr));
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H; this.cssH = r.height;
    for (const c of [this.canvas, this.fx]) { c.width = W; c.height = H; }
    this.el.style.setProperty('--dot', `${Math.max(3, r.height / 34)}px`);
    this.layout(true);
    if (!this.running) this.render(0);
  }

  layout(resetPos) {
    const { cfg, ctx, W, H } = this;
    if (!cfg || W < 2) return;
    const text = cfg.text.trim() || ' ';
    ctx.font = `900 100px ${SANS}`;
    const m = ctx.measureText(text);
    const asc = m.actualBoundingBoxAscent ?? 72;
    const desc = m.actualBoundingBoxDescent ?? 8;
    const h100 = Math.max(1, asc + desc);
    const w100 = Math.max(1, m.width);
    const sizeH = (0.84 * H) / h100 * 100;
    const sizeW = (0.94 * W) / w100 * 100;

    let mode = cfg.motion;
    if (mode === 'auto') mode = sizeW >= sizeH * 0.6 ? 'static' : 'scroll';
    const size = mode === 'static' ? Math.min(sizeH, sizeW) : sizeH;

    this.mode = mode;
    this.text = text;
    this.font = `900 ${size}px ${SANS}`;
    this.textW = (w100 * size) / 100;
    this.baseY = H / 2 + ((asc - desc) / 2) * size / 100;
    this.gap = Math.max(W * 0.35, size * 0.6);
    this.period = this.textW + this.gap;

    // Rejilla de muestreo para Matriz y ASCII
    if (cfg.style === 'matrix') {
      this.rows = Math.max(8, cfg.density | 0);
      this.cellW = this.cellH = Math.max(2, Math.floor(H / this.rows));
      this.cols = Math.ceil(W / this.cellW) + 1;
      this.oy = Math.floor((H - this.rows * this.cellH) / 2);
      this._buildMask();
    } else if (cfg.style === 'ascii') {
      this.rows = Math.max(10, Math.round(cfg.density * 0.6));
      this.cellH = H / this.rows;
      ctx.font = `${this.cellH}px ${MONO}`;
      this.cellW = ctx.measureText('█').width || this.cellH * 0.6;
      // glifos algo más pequeños que la celda: se ve la rejilla de caracteres
      this.asciiFont = `bold ${this.cellH * (cfg.asciiSet === 'classic' ? 1 : 0.86)}px ${MONO}`;
      this.cols = Math.ceil(W / this.cellW) + 1;
      this.oy = 0;
    }
    if (cfg.style === 'matrix' || cfg.style === 'ascii') {
      for (const c of [this.low, this.out, this.glow]) { c.width = this.cols; c.height = this.rows; }
      this.outImg = this.outCtx.createImageData(this.cols, this.rows);
      this.glowImg = this.glowCtx.createImageData(this.cols, this.rows);
    }

    // Brillo neón: drop-shadow por CSS (lo compone la GPU, no cuesta por frame)
    const glowColor = cfg.style === 'ascii' ? (ASCII_TINTS[cfg.asciiTint] || cfg.color) : cfg.color;
    const g = this.cssH || 100;
    const [g1, g2] = cfg.style === 'ascii' ? [0.004, 0.018] : [0.012, 0.05];
    this.canvas.style.filter = cfg.neon && cfg.style !== 'matrix'
      ? `drop-shadow(0 0 ${(g * g1).toFixed(1)}px ${glowColor}) drop-shadow(0 0 ${(g * g2).toFixed(1)}px ${glowColor})`
      : 'none';

    if (resetPos || mode === 'static') {
      if (mode === 'static') this.x = (W - this.textW) / 2;
      else if (cfg.speed <= 0) this.x = W * 0.03;
      else this.x = cfg.direction === 'right' ? -this.textW : W;
    }
  }

  _buildMask() {
    const c = this.cellW;
    const bg = hexToRgb(this.cfg.bg);
    this.board = rgbCss(mix(bg, [255, 255, 255], 0.035));
    this.unlit = mix(bg, [255, 255, 255], 0.15);
    const m = document.createElement('canvas');
    m.width = m.height = c;
    const mc = m.getContext('2d');
    mc.fillStyle = this.board;
    mc.fillRect(0, 0, c, c);
    mc.globalCompositeOperation = 'destination-out';
    const g = mc.createRadialGradient(c / 2, c / 2, 0, c / 2, c / 2, c * 0.47);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.72, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mc.fillStyle = g;
    mc.beginPath();
    mc.arc(c / 2, c / 2, c * 0.47, 0, Math.PI * 2);
    mc.fill();
    this.mask = this.ctx.createPattern(m, 'repeat');
  }

  // Dibuja el texto (y sus copias para el teletipo continuo) en un contexto.
  _drawText(ctx, x, color) {
    ctx.font = this.font;
    ctx.fillStyle = color;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    if (this.mode === 'static' || this.cfg.speed <= 0) {
      ctx.fillText(this.text, x, this.baseY);
      return;
    }
    const p = this.period;
    for (let cx = (((x % p) + p) % p) - p; cx < this.W; cx += p) {
      ctx.fillText(this.text, cx, this.baseY);
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  setPaused(p) { this.paused = p; }

  destroy() {
    this.stop();
    this.ro.disconnect();
    this.el.replaceChildren();
  }

  _tick(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.paused) {
      this.time += dt;
      if (this.mode === 'scroll' && this.cfg.speed > 0) {
        const dir = this.cfg.direction === 'right' ? 1 : -1;
        this.x += dir * this.cfg.speed * this.H * 0.5 * dt;
        if (Math.abs(this.x) > this.period * 4) this.x %= this.period;
      }
    }
    this.render(this.paused ? 0 : dt);
    this.raf = requestAnimationFrame(this._tick);
  }

  render(dt) {
    const { cfg, ctx, W, H } = this;
    if (!cfg || W < 2) return;
    const on = !cfg.blink || Math.floor(this.time * cfg.blinkHz * 2) % 2 === 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (cfg.style === 'matrix') this._renderMatrix(on);
    else if (cfg.style === 'ascii') this._renderAscii(on);
    else {
      ctx.clearRect(0, 0, W, H);
      if (on) this._drawText(ctx, this.x, cfg.color);
    }
    this.particles.step(dt);
  }

  _sample(on, color) {
    const { lowCtx, cols, rows, cellW, cellH } = this;
    lowCtx.setTransform(1, 0, 0, 1, 0, 0);
    lowCtx.clearRect(0, 0, cols, rows);
    if (on) {
      const xs = Math.round(this.x / cellW) * cellW; // el texto avanza bombilla a bombilla
      lowCtx.setTransform(1 / cellW, 0, 0, 1 / cellH, 0, -this.oy / cellH);
      this._drawText(lowCtx, xs, color);
    }
    return lowCtx.getImageData(0, 0, cols, rows).data;
  }

  _renderMatrix(on) {
    const { ctx, cols, rows, cellW: c, oy, W, H, cfg } = this;
    const d = this._sample(on, cfg.color);
    const o = this.outImg.data, g = this.glowImg.data;
    const [ur, ug, ub] = this.unlit;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 96) {
        o[i] = g[i] = d[i]; o[i + 1] = g[i + 1] = d[i + 1]; o[i + 2] = g[i + 2] = d[i + 2];
        o[i + 3] = g[i + 3] = 255;
      } else {
        o[i] = ur; o[i + 1] = ug; o[i + 2] = ub; o[i + 3] = 255;
        g[i + 3] = 0;
      }
    }
    this.outCtx.putImageData(this.outImg, 0, 0);
    ctx.fillStyle = this.board;
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.out, 0, oy, cols * c, rows * c);
    ctx.save();
    ctx.translate(0, oy);
    ctx.fillStyle = this.mask;
    ctx.fillRect(0, -oy, W, H);
    ctx.restore();
    if (cfg.neon) {
      this.glowCtx.putImageData(this.glowImg, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.3;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.glow, -c / 2, oy - c / 2, cols * c + c, rows * c + c);
      ctx.restore();
    }
  }

  _renderAscii(on) {
    const { ctx, cols, rows, cellW, cellH, W, H, cfg } = this;
    const tint = ASCII_TINTS[cfg.asciiTint];
    const d = this._sample(on, tint ? '#ffffff' : cfg.color);
    ctx.clearRect(0, 0, W, H);
    ctx.font = this.asciiFont;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    if (tint) ctx.fillStyle = tint;
    const ramp = cfg.asciiSet === 'classic' ? ' .:-=+*#%@' : ' ░▒▓█';
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const i = (r * cols + col) * 4;
        const a = d[i + 3];
        const k = Math.min(ramp.length - 1, Math.floor((a / 256) * ramp.length));
        if (k === 0) continue;
        const ch = ramp[k];
        if (!tint) ctx.fillStyle = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`;
        ctx.fillText(ch, (col + 0.5) * cellW, (r + 0.5) * cellH);
      }
    }
  }
}
