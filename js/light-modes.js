// Modo B (Varita de luz / Lightstick) y Modo C (Panel de luz para fotos).
import { Particles, LedEngine } from './led-engine.js';

/* ---------------------------- utilidades de color ---------------------------- */
export function hexToRgb(hex) {
  const n = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const scale = (a, k) => a.map((v) => v * k);
const ease = (t) => t * t * (3 - 2 * t);

/** Temperatura de color (K) → hex. Aproximación de Tanner Helland. */
export function kelvinToHex(k) {
  const t = k / 100;
  let r, g, b;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  return rgbToHex([r, g, b]);
}

export function hexToHsl(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

export function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

/* --------------------------------- datos --------------------------------- */
// name/sub son claves de traducción (js/i18n.js)
export const BUILTIN_PALETTES = [
  { id: 'party', name: 'pal.party', colors: ['#ff0055', '#00e5ff', '#ffe600', '#7cff00'] },
  { id: 'cyber', name: 'pal.cyber', colors: ['#ff00c8', '#00f0ff', '#7a00ff'] },
  { id: 'fire', name: 'pal.fire', colors: ['#ff1e00', '#ff7b00', '#ffd000'] },
  { id: 'ice', name: 'pal.ice', colors: ['#00b3ff', '#ffffff', '#5b5bff'] },
  { id: 'pink', name: 'pal.pink', colors: ['#ff2d6f', '#ff8fc7', '#ffffff'] },
  { id: 'spain', name: 'pal.spain', colors: ['#c60b1e', '#ffc400'] },
  { id: 'rainbow', name: 'pal.rainbow', colors: ['#ff0000', '#ff8800', '#ffee00', '#00dd44', '#0088ff', '#9900ff'] },
];

export const PHOTO_PRESETS = [
  { name: 'ph.cold', sub: '6500K', kelvin: 6500 },
  { name: 'ph.neutral', sub: '4500K', kelvin: 4500 },
  { name: 'ph.warm', sub: '2700K', kelvin: 2700 },
  { name: 'ph.candle', sub: '1900K', kelvin: 1900 },
  { name: 'ph.sunset', sub: 'ph.sunsetSub', color: '#ff9a7a' },
  { name: 'ph.blue', sub: 'ph.creative', color: '#00a2ff' },
  { name: 'ph.magenta', sub: 'ph.cyber', color: '#ff1fd2' },
  { name: 'ph.red', sub: 'ph.dramatic', color: '#ff1a1a' },
];

/* ------------------------------ Tap Tempo ------------------------------ */
export class TapTempo {
  constructor() { this.taps = []; }
  /** Registra un toque; devuelve el BPM estimado o null si aún no hay suficientes. */
  tap(now = performance.now()) {
    if (this.taps.length && now - this.taps[this.taps.length - 1] > 2000) this.taps = [];
    this.taps.push(now);
    if (this.taps.length > 6) this.taps.shift();
    if (this.taps.length < 2) return null;
    const span = this.taps[this.taps.length - 1] - this.taps[0];
    const avg = span / (this.taps.length - 1);
    return Math.min(240, Math.max(40, Math.round(60000 / avg)));
  }
}

/* ------------------------------ Lightstick ------------------------------ */
export class LightStick {
  constructor(container) {
    this.el = container;
    container.classList.add('stick-surface');
    this.bg = document.createElement('div');
    this.bg.className = 'stick-bg';
    this.icon = document.createElement('div');
    this.icon.className = 'stick-icon';
    this.textEl = document.createElement('div');
    this.textEl.className = 'stick-text';
    this.fx = document.createElement('canvas');
    this.fx.className = 'led-fx';
    container.append(this.bg, this.icon, this.textEl, this.fx);
    this.particles = new Particles(this.fx);
    // Texto opcional encima de los colores: mismo motor que el Cartel LED
    this.textEng = new LedEngine(this.textEl, { transparent: true, scale: 0.75 });
    this.hasText = false;
    this.cfg = null;
    this.running = false;
    this.paused = false;
    this.clock = 0;   // ms de reloj musical (se congela en pausa)
    this.beat0 = 0;   // instante (en reloj musical) del último beat de referencia
    this._tick = this._tick.bind(this);
    this.ro = new ResizeObserver(() => {
      const r = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.fx.width = Math.max(1, Math.round(r.width * dpr));
      this.fx.height = Math.max(1, Math.round(r.height * dpr));
    });
    this.ro.observe(container);
  }

  setConfig(cfg) {
    this.cfg = { ...cfg, palette: cfg.palette.length ? cfg.palette.slice() : ['#ffffff'] };
    const text = (cfg.text || '').trim();
    this.hasText = !!text;
    this.icon.textContent = text ? '' : cfg.icon || '';
    this.textEl.hidden = !text;
    if (text) {
      this.textEng.setConfig({
        text, style: 'sharp', color: cfg.textColor, bg: '#000000', font: cfg.font,
        effect: cfg.textEffect, palette: this.cfg.palette, motion: 'auto', direction: 'left',
        speed: cfg.textSpeed, density: 28, blink: false, blinkHz: 2, mirror: false, particles: 'none',
      });
      if (this.running) this.textEng.start();
    } else {
      this.textEng.stop();
    }
    this.particles.setKind(cfg.particles ? 'auto' : 'none', text || cfg.icon || '');
    if (!this.running) this.render(0);
  }

  /** Alinea el beat con el instante actual (al marcar Tap Tempo). */
  syncBeat() { this.beat0 = this.clock; }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this._tick);
    if (this.hasText) this.textEng.start();
  }

  stop() { this.running = false; cancelAnimationFrame(this.raf); this.textEng.stop(); }
  setPaused(p) { this.paused = p; this.textEng.setPaused(p); }
  destroy() { this.stop(); this.textEng.destroy(); this.ro.disconnect(); this.el.replaceChildren(); }

  _tick(now) {
    if (!this.running) return;
    const dt = Math.min(50, now - this.last);
    this.last = now;
    if (!this.paused) this.clock += dt;
    this.render(this.paused ? 0 : dt / 1000);
    this.raf = requestAnimationFrame(this._tick);
  }

  render(dt) {
    const { cfg } = this;
    if (!cfg) return;
    const pal = cfg.palette.map(hexToRgb);
    const n = pal.length;
    const beat = (this.clock - this.beat0) / (60000 / cfg.bpm);
    const b = Math.floor(beat);
    const f = beat - b;
    const i = ((b % n) + n) % n;
    let col;
    switch (cfg.effect) {
      case 'strobe': col = pal[i]; break;
      case 'flash': col = scale(pal[i], Math.max(0.04, 1 - f * 1.6)); break;
      case 'pulse': col = scale(pal[i], 0.3 + 0.7 * (0.5 + 0.5 * Math.cos(f * Math.PI * 2))); break;
      case 'rainbow': col = hexToRgb(hslToHex((beat * 90) % 360, 100, 50)); break;
      default: col = mix(pal[i], pal[(i + 1) % n], ease(f));
    }
    this.bg.style.backgroundColor = rgbToHex(col);
    const s = `scale(${(1 + 0.18 * Math.pow(1 - f, 3)).toFixed(3)})`;
    if (this.hasText) this.textEl.style.transform = `scale(${(1 + 0.08 * Math.pow(1 - f, 3)).toFixed(3)})`;
    else if (cfg.icon) this.icon.style.transform = s;
    this.particles.step(dt);
  }
}

/* ------------------------------ Luz para fotos ------------------------------ */
export class PhotoLight {
  constructor(container) {
    this.el = container;
    container.classList.add('photo-surface');
    this.dim = document.createElement('div');
    this.dim.className = 'photo-dim';
    container.append(this.dim);
  }
  setConfig(cfg) {
    this.el.style.backgroundColor = cfg.color;
    this.dim.style.opacity = String(1 - cfg.intensity / 100);
  }
  start() {}
  stop() {}
  setPaused() {}
  destroy() { this.el.replaceChildren(); }
}
