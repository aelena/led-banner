// Motor de renderizado del Cartel LED.
// Todo se dibuja en <canvas> con requestAnimationFrame (scroll fluido a 60 fps).
//
// Estilos (cfg.style):
//   panel  – Panel LED: rejilla de LEDs apagados de fondo, texto/emoji gigante.
//   matrix – Matriz LED real: el texto se muestrea a bombillas redondas.
//   pixel  – Igual que matrix pero con píxeles cuadrados (marcador retro).
//   neon   – Rótulo de tubos de neón sobre pared oscura, con parpadeo ocasional.
//   sharp  – Texto nítido sobre fondo liso.
//   ascii  – Terminal retro: bloques █ ▓ ▒ ░ o arte ASCII clásico.
//
// Efectos de letra (cfg.effect): none, neon (halo), outline, shadow, gradient,
// rainbow, wave, glitch, pulse. Funcionan con todos los estilos.
import { fontSpec } from './fonts.js';

const MONO = '"Courier New", Courier, ui-monospace, monospace';
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const EMOJI_RE = /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*/gu;
const IS_EMOJI = /\p{Extended_Pictographic}/u;

export const ASCII_TINTS = { green: '#33ff66', amber: '#ffb000', white: '#e8f0ff', color: null };

export const EFFECTS = {
  none: 'Ninguno',
  neon: 'Halo neón',
  outline: 'Contorno',
  shadow: 'Sombra 3D',
  gradient: 'Degradado',
  rainbow: 'Arcoíris',
  wave: 'Ola',
  glitch: 'Glitch',
  pulse: 'Latido',
};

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

function graphemes(text) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);
  }
  return Array.from(text);
}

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
    const rate = (confetti ? 16 : 2.4) * Math.max(0.7, W / H);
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
  /**
   * @param {HTMLElement} container
   * @param {{transparent?: boolean, scale?: number}} opts
   *   transparent: sin fondo ni partículas propias (texto sobre el Lightstick).
   *   scale: fracción de la altura que puede ocupar el texto.
   */
  constructor(container, opts = {}) {
    this.opts = opts;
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
    if (opts.transparent) container.append(this.canvas);
    else container.append(this.bg, this.canvas, this.fx, this.scan);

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
    this.jitter = 0; this.flickerUntil = 0; this.opacity = '1';
    this._tick = this._tick.bind(this);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
  }

  setConfig(cfg) {
    const prev = this.cfg;
    this.cfg = { effect: 'none', font: 'impact', palette: ['#ff2d6f', '#00e5ff'], particles: 'none', ...cfg };
    const c = this.cfg;
    const reset = !prev || prev.text !== c.text || prev.motion !== c.motion ||
      prev.direction !== c.direction || prev.style !== c.style || prev.font !== c.font;
    this.particles.setKind(this.opts.transparent ? 'none' : c.particles, c.text);
    this.el.dataset.style = c.style;
    this.el.style.setProperty('--led-bg', c.bg);
    this.el.classList.toggle('mirror', !!c.mirror);
    this.layout(reset);
    this._ensureFont();
    if (!this.running) this.render(0);
  }

  // Las web fonts se cargan bajo demanda: cuando están listas se recalcula todo.
  _ensureFont() {
    if (!document.fonts?.check) return;
    const spec = fontSpec(this.cfg.font, 40);
    const text = this.cfg.text || 'A';
    if (document.fonts.check(spec, text)) return;
    const font = this.cfg.font;
    document.fonts.load(spec, text).then(() => {
      if (this.cfg?.font !== font) return;
      this.layout(false);
      if (!this.running) this.render(0);
    }).catch(() => {});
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
    // Líneas: los saltos de línea del usuario se respetan; si no hay, el modo
    // fijo prueba a repartir el texto en 1, 2 o 3 líneas equilibradas y se
    // queda con la opción que da las letras más grandes.
    const raw = String(cfg.text).replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
    const explicit = raw.length > 1;
    const single = raw.join(' ') || ' ';
    ctx.font = fontSpec(cfg.font, 100);
    // Algunos efectos necesitan margen vertical (ola, sombra, trazos gruesos)
    const room = ({ wave: 0.72, shadow: 0.78, outline: 0.8 }[cfg.effect] ?? (cfg.style === 'neon' ? 0.74 : 0.84)) * (this.opts.scale || 1);
    const LINE_GAP = 0.18; // espacio entre líneas, relativo a la altura de letra

    const measure = (lines) => {
      let w = 1, minW = Infinity, asc = 1, desc = 0;
      for (const l of lines) {
        const m = ctx.measureText(l);
        w = Math.max(w, m.width);
        minW = Math.min(minW, m.width);
        asc = Math.max(asc, m.actualBoundingBoxAscent ?? 72);
        desc = Math.max(desc, m.actualBoundingBoxDescent ?? 8);
      }
      const lh = (asc + desc) * (1 + LINE_GAP);
      const total = (asc + desc) + lh * (lines.length - 1);
      const sizeH = (room * H) / total * 100;
      const sizeW = (0.92 * W) / w * 100;
      const size = Math.min(sizeH, sizeW);
      // Puntuación: tamaño, con un pequeño premio a líneas de ancho parecido
      return { lines, w, asc, desc, lh, sizeH, size, score: size * (0.85 + 0.15 * minW / w) };
    };

    const staticFit = () => {
      if (explicit) return measure(raw);
      // Más líneas solo si ganan claramente (>5 %) a la mejor opción con menos.
      const one = measure([single]);
      const words = single.split(/\s+/);
      if (words.length < 2 || words.length > 40) return one;
      const join = (a, b) => words.slice(a, b).join(' ');
      const pick = (list) => list.reduce((a, b) => (b.score > a.score ? b : a));
      const two = [], three = [];
      for (let i = 1; i < words.length; i++) {
        two.push(measure([join(0, i), join(i)]));
        for (let j = i + 1; j < words.length; j++) three.push(measure([join(0, i), join(i, j), join(j)]));
      }
      let best = one;
      for (const group of [two, three]) {
        if (!group.length) continue;
        const c = pick(group);
        if (c.size > best.size * 1.05) best = c;
      }
      return best;
    };

    let mode = cfg.motion;
    let fit = mode === 'scroll' ? null : staticFit();
    // Auto: fijo mientras las letras sigan siendo grandes; si no, marquesina.
    if (mode === 'auto') mode = fit.size * (fit.asc + fit.desc) / 100 >= H * 0.16 ? 'static' : 'scroll';
    if (mode === 'scroll') fit = measure(explicit ? raw : [single]);
    const size = mode === 'static' ? fit.size : fit.sizeH;
    const k = size / 100;

    this.mode = mode;
    this.size = size;
    this.font = fontSpec(cfg.font, size);
    this.textW = fit.w * k;
    this.gap = Math.max(W * 0.35, size * 0.6);
    this.period = this.textW + this.gap;

    // Cada línea centrada en el bloque; el bloque, centrado en vertical.
    const total = ((fit.asc + fit.desc) + fit.lh * (fit.lines.length - 1)) * k;
    const top = (H - total) / 2;
    const stroked = cfg.style === 'neon' || cfg.effect === 'outline';
    this.perGlyph = cfg.effect === 'rainbow' || cfg.effect === 'wave' || (stroked && IS_EMOJI.test(single));
    ctx.font = this.font;
    let gi = 0;
    this.lines = fit.lines.map((text, n) => {
      const w = ctx.measureText(text).width;
      const line = { text, w, dx: (this.textW - w) / 2, y: top + fit.asc * k + n * fit.lh * k, glyphs: [] };
      // Posición de cada grafema: efectos por letra, y emojis en modos de
      // trazo (un emoji no se puede "trazar", se pinta relleno).
      if (this.perGlyph) {
        let prefix = '';
        for (const s of graphemes(text)) {
          const x = ctx.measureText(prefix).width;
          prefix += s;
          line.glyphs.push({ s, i: gi++, x, w: ctx.measureText(prefix).width - x, emoji: IS_EMOJI.test(s) });
        }
      }
      return line;
    });

    // Rejilla de muestreo para Matriz, Píxel y ASCII
    this.sampled = cfg.style === 'matrix' || cfg.style === 'pixel' || cfg.style === 'ascii';
    if (cfg.style === 'matrix' || cfg.style === 'pixel') {
      this.rows = Math.max(8, cfg.density | 0);
      this.cellW = this.cellH = Math.max(2, Math.floor(H / this.rows));
      this.cols = Math.ceil(W / this.cellW) + 1;
      this.oy = Math.floor((H - this.rows * this.cellH) / 2);
      this._buildMask(cfg.style === 'pixel' ? 'square' : 'round');
    } else if (cfg.style === 'ascii') {
      this.rows = Math.max(10, Math.round(cfg.density * 0.6));
      this.cellH = H / this.rows;
      ctx.font = `${this.cellH}px ${MONO}`;
      this.cellW = ctx.measureText('█').width || this.cellH * 0.6;
      this.asciiFont = `bold ${this.cellH * (cfg.asciiSet === 'classic' ? 1 : 0.86)}px ${MONO}`;
      this.cols = Math.ceil(W / this.cellW) + 1;
      this.oy = 0;
    }
    if (this.sampled) {
      for (const c of [this.low, this.out, this.glow]) { c.width = this.cols; c.height = this.rows; }
      this.outImg = this.outCtx.createImageData(this.cols, this.rows);
      this.glowImg = this.glowCtx.createImageData(this.cols, this.rows);
    }

    // Halo: drop-shadow por CSS (lo compone la GPU). Solo con el efecto
    // "Halo neón" o en el estilo Neón (un rótulo de tubos siempre brilla).
    const multi = cfg.effect === 'gradient' || cfg.effect === 'rainbow';
    const glowColor = cfg.style === 'ascii' ? (ASCII_TINTS[cfg.asciiTint] || cfg.color)
      : multi ? 'rgba(255,255,255,.55)' : cfg.color;
    const g = this.cssH || 100;
    const halo = (cfg.effect === 'neon' || cfg.style === 'neon') && cfg.style !== 'matrix' && cfg.style !== 'pixel';
    const [g1, g2] = cfg.style === 'ascii' ? [0.004, 0.018] : cfg.style === 'neon' ? [0.01, 0.045] : [0.012, 0.05];
    this.canvas.style.filter = halo
      ? `drop-shadow(0 0 ${(g * g1).toFixed(1)}px ${glowColor}) drop-shadow(0 0 ${(g * g2).toFixed(1)}px ${glowColor})`
      : 'none';
    this.tubeCore = rgbCss(mix(hexToRgb(cfg.color), [255, 255, 255], 0.7));
    this.shadowColor = rgbCss(mix(hexToRgb(multi ? cfg.palette[0] || cfg.color : cfg.color), [0, 0, 0], 0.65));

    if (resetPos || mode === 'static') {
      if (mode === 'static') this.x = (W - this.textW) / 2;
      else if (cfg.speed <= 0) this.x = W * 0.03;
      else this.x = cfg.direction === 'right' ? -this.textW : W;
    }
  }

  _buildMask(shape) {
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
    if (shape === 'square') {
      const gap = Math.max(1, Math.round(c * 0.12));
      mc.fillStyle = '#000';
      mc.beginPath();
      if (mc.roundRect) mc.roundRect(gap / 2, gap / 2, c - gap, c - gap, c * 0.12);
      else mc.rect(gap / 2, gap / 2, c - gap, c - gap);
      mc.fill();
    } else {
      const g = mc.createRadialGradient(c / 2, c / 2, 0, c / 2, c / 2, c * 0.47);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.72, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      mc.fillStyle = g;
      mc.beginPath();
      mc.arc(c / 2, c / 2, c * 0.47, 0, Math.PI * 2);
      mc.fill();
    }
    this.mask = this.ctx.createPattern(m, 'repeat');
  }

  /* ------------------------- pintado de texto ------------------------- */

  // Dibuja el texto (y sus copias para el teletipo continuo) con el efecto activo.
  _drawText(ctx) {
    ctx.font = this.font;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // En estilos muestreados el texto avanza bombilla a bombilla
    const x = this.sampled ? Math.round(this.x / this.cellW) * this.cellW : this.x;
    if (this.cfg.effect === 'pulse') {
      ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * Math.PI * 2 * 1.1));
    }
    if (this.mode === 'static' || this.cfg.speed <= 0) {
      this._drawCopy(ctx, x);
    } else {
      const p = this.period;
      for (let cx = (((x % p) + p) % p) - p; cx < this.W; cx += p) {
        if (cx + this.textW > -this.size) this._drawCopy(ctx, cx);
      }
    }
    ctx.globalAlpha = 1;
  }

  _drawCopy(ctx, cx) {
    const { cfg, size } = this;
    const eff = cfg.effect;
    const main = eff === 'gradient' ? this._gradient(ctx, cx) : cfg.color;
    for (const line of this.lines) {
      const x = cx + line.dx, y = line.y;
      if (eff === 'shadow') {
        const steps = 7, d = size * 0.011;
        for (let i = steps; i >= 1; i--) this._paint(ctx, line, x + i * d, y + i * d, this.shadowColor, true);
      }
      if (eff === 'glitch') {
        const a = ctx.globalAlpha;
        ctx.globalAlpha = a * 0.8;
        this._paint(ctx, line, x - this.jitter, y, '#ff0050', true);
        this._paint(ctx, line, x + this.jitter, y + this.jitter * 0.25, '#00e5ff', true);
        ctx.globalAlpha = a;
      }
      this._paint(ctx, line, x, y, main, false);
    }
  }

  _gradient(ctx, cx) {
    const pal = this.cfg.palette?.length ? this.cfg.palette : [this.cfg.color];
    const L = Math.max(this.textW, this.W * 0.5);
    const s = (this.time * 0.35 * L) % L;
    const g = ctx.createLinearGradient(cx - s, 0, cx - s + 2 * L, 0);
    const stops = [...pal, ...pal, pal[0]];
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  }

  // Pinta una línea en (x, y); letra a letra si hace falta.
  // `ghost`: capa auxiliar (sombra, glitch) que no lleva color propio por letra.
  _paint(ctx, line, x, y, paint, ghost) {
    if (!this.perGlyph) { this._glyph(ctx, line.text, x, y, paint, false, ghost); return; }
    const { cfg, size, W, time } = this;
    for (const g of line.glyphs) {
      const gx = x + g.x;
      if (gx > W || gx + g.w < 0) continue;
      let gy = y, p = paint;
      if (cfg.effect === 'wave') gy += Math.sin(time * 4 - g.i * 0.55) * size * 0.1;
      if (cfg.effect === 'rainbow' && !ghost) p = `hsl(${(g.i * 28 + time * 140) % 360} 100% 60%)`;
      this._glyph(ctx, g.s, gx, gy, p, g.emoji, ghost);
    }
  }

  _glyph(ctx, s, x, y, paint, emoji, ghost) {
    const mode = emoji ? 'fill' : this.cfg.style === 'neon' ? 'tube' : this.cfg.effect === 'outline' ? 'outline' : 'fill';
    if (mode === 'fill') {
      ctx.fillStyle = paint;
      ctx.fillText(s, x, y);
    } else if (mode === 'outline') {
      ctx.strokeStyle = paint;
      ctx.lineWidth = this.size * 0.035;
      ctx.strokeText(s, x, y);
    } else {
      // Tubo de neón: trazo de color + núcleo casi blanco
      ctx.strokeStyle = paint;
      ctx.lineWidth = this.size * 0.075;
      ctx.strokeText(s, x, y);
      if (!ghost) {
        ctx.strokeStyle = this.cfg.effect === 'rainbow' || this.cfg.effect === 'gradient' ? 'rgba(255,255,255,.65)' : this.tubeCore;
        ctx.lineWidth = this.size * 0.022;
        ctx.strokeText(s, x, y);
      }
    }
  }

  /* ---------------------------- ciclo de vida ---------------------------- */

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
      if (this.cfg.effect === 'glitch') {
        this.jitter = this.size * (0.012 + (Math.random() < 0.1 ? Math.random() * 0.06 : 0));
      }
      if (this.cfg.style === 'neon') this._flicker(dt);
    }
    this.render(this.paused ? 0 : dt);
    this.raf = requestAnimationFrame(this._tick);
  }

  // Rótulo de neón: de vez en cuando un tubo "falla" un instante.
  _flicker(dt) {
    if (this.time > this.flickerUntil && Math.random() < dt * 0.22) this.flickerUntil = this.time + 0.18;
    this._setOpacity(this.time < this.flickerUntil && Math.random() < 0.5 ? '0.35' : '1');
  }

  _setOpacity(o) {
    if (o !== this.opacity) { this.opacity = o; this.canvas.style.opacity = o; }
  }

  render(dt) {
    const { cfg, ctx, W, H } = this;
    if (!cfg || W < 2) return;
    const on = !cfg.blink || Math.floor(this.time * cfg.blinkHz * 2) % 2 === 0;
    if (cfg.style !== 'neon') this._setOpacity('1');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (cfg.style === 'matrix' || cfg.style === 'pixel') this._renderMatrix(on);
    else if (cfg.style === 'ascii') this._renderAscii(on);
    else {
      ctx.clearRect(0, 0, W, H);
      if (on) this._drawText(ctx);
    }
    if (!this.opts.transparent) this.particles.step(dt);
  }

  _sample(on) {
    const { lowCtx, cols, rows, cellW, cellH } = this;
    lowCtx.setTransform(1, 0, 0, 1, 0, 0);
    lowCtx.clearRect(0, 0, cols, rows);
    if (on) {
      lowCtx.setTransform(1 / cellW, 0, 0, 1 / cellH, 0, -this.oy / cellH);
      this._drawText(lowCtx);
    }
    return lowCtx.getImageData(0, 0, cols, rows).data;
  }

  _renderMatrix(on) {
    const { ctx, cols, rows, cellW: c, oy, W, H, cfg } = this;
    const d = this._sample(on);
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
    if (cfg.effect === 'neon') {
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
    const d = this._sample(on);
    ctx.clearRect(0, 0, W, H);
    ctx.font = this.asciiFont;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    if (tint) ctx.fillStyle = tint;
    const ramp = cfg.asciiSet === 'classic' ? ' .:-=+*#%@' : ' ░▒▓█';
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const i = (r * cols + col) * 4;
        const k = Math.min(ramp.length - 1, Math.floor((d[i + 3] / 256) * ramp.length));
        if (k === 0) continue;
        if (!tint) ctx.fillStyle = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`;
        ctx.fillText(ramp[k], (col + 0.5) * cellW, (r + 0.5) * cellH);
      }
    }
  }
}
