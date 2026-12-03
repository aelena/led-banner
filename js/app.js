// Controlador principal: estado, enlace con la UI, vistas, idioma y PWA.
import * as store from './storage.js';
import { LedEngine, EFFECTS } from './led-engine.js';
import { FONTS } from './fonts.js';
import { t, setLang, detectLang, applyI18n } from './i18n.js';
import {
  LightStick, PhotoLight, TapTempo, BUILTIN_PALETTES, PHOTO_PRESETS,
  kelvinToHex, hexToHsl, hslToHex,
} from './light-modes.js';

const VERSION = self.APP_VERSION || 'dev';
const APP_URL = 'https://aelena.com/led-banner/';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

/* ================================ Estado ================================ */
const firstLang = detectLang();
const es = firstLang === 'es';

const DEFAULTS = {
  mode: 'led',
  led: {
    text: es ? '¡HOLA! ❤️' : 'HELLO! ❤️',
    style: 'panel',
    font: 'impact',
    effect: 'none',
    palette: ['#ff2d6f', '#ffb000', '#00e5ff'],
    color: '#ff2d6f',
    bg: '#000000',
    motion: 'auto',
    direction: 'left',
    speed: 1.5,
    density: 28,
    asciiTint: 'green',
    asciiSet: 'blocks',
    blink: false,
    blinkHz: 2,
    mirror: false,
    particles: 'auto',
  },
  stick: {
    palette: ['#ff0055', '#00e5ff', '#ffe600', '#7cff00'],
    effect: 'fade',
    bpm: 120,
    icon: '❤️',
    particles: false,
    text: '',
    textColor: '#ffffff',
    font: 'impact',
    textEffect: 'none',
    textSpeed: 1.5,
  },
  photo: { color: kelvinToHex(4500), kelvin: 4500, intensity: 100 },
  ui: { strobeWarned: false, iosHintClosed: false, lang: firstLang },
};

// Banners guardados con versiones anteriores (que tenían un interruptor "neon").
function normalizeLed(cfg) {
  const c = { ...DEFAULTS.led, ...cfg };
  if (cfg.effect === undefined && cfg.neon) c.effect = 'neon';
  delete c.neon;
  if (!Array.isArray(c.palette) || !c.palette.length) c.palette = DEFAULTS.led.palette.slice();
  if (!FONTS[c.font]) c.font = 'impact';
  if (!EFFECTS[c.effect]) c.effect = 'none';
  return c;
}

const led = (over) => normalizeLed(over);
store.seedFavorites(es ? [
  led({ text: '¡OTRA! 🔥', style: 'neon', color: '#ff6a00', particles: 'fire', font: 'bungee' }),
  led({ text: '❤️', style: 'panel', motion: 'scroll', particles: 'hearts', speed: 1.25, effect: 'neon' }),
  led({ text: '¡TOCA ESTA CANCIÓN! 🎶', style: 'matrix', color: '#ffb000', particles: 'music', motion: 'scroll' }),
  led({ text: '¡AQUÍ\nESTAMOS! 📍', style: 'sharp', color: '#00e5ff', particles: 'none', font: 'anton', effect: 'shadow' }),
  led({ text: '2 CERVEZAS POR FAVOR 🍻', style: 'ascii', asciiTint: 'amber', asciiSet: 'classic', particles: 'none', motion: 'scroll' }),
] : [
  led({ text: 'PLAY IT AGAIN 🔥', style: 'neon', color: '#ff6a00', particles: 'fire', font: 'bungee' }),
  led({ text: '❤️', style: 'panel', motion: 'scroll', particles: 'hearts', speed: 1.25, effect: 'neon' }),
  led({ text: 'PLAY OUR SONG! 🎶', style: 'matrix', color: '#ffb000', particles: 'music', motion: 'scroll' }),
  led({ text: "WE'RE\nHERE! 📍", style: 'sharp', color: '#00e5ff', particles: 'none', font: 'anton', effect: 'shadow' }),
  led({ text: '2 BEERS PLEASE 🍻', style: 'ascii', asciiTint: 'amber', asciiSet: 'classic', particles: 'none', motion: 'scroll' }),
]);

const state = store.loadSettings(DEFAULTS);
state.led = normalizeLed(state.led);
setLang(state.ui.lang);

const EMOJI_CATS = [
  { tab: '🎉', key: 'emoji.party', list: ['🔥', '🎉', '🪩', '🎶', '🎤', '🎸', '💃', '🕺', '🙌', '👏'] },
  { tab: '❤️', key: 'emoji.love', list: ['❤️', '💖', '😍', '🥺', '😭', '🤩', '🫶', '✨', '⭐', '⚡'] },
  { tab: '🍻', key: 'emoji.social', list: ['🍻', '🥂', '🍹', '🥃', '🍾', '🍕', '🍔', '🚕', '📍', '🆘'] },
  { tab: '⚠️', key: 'emoji.signs', list: ['⬅️', '➡️', '⬆️', '⬇️', '⚠️', '🚫', '✅', '❓'] },
];

/* ============================ Utilidades UI ============================ */
const getPath = (p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), state);
function setPath(p, v) {
  const keys = p.split('.');
  const last = keys.pop();
  keys.reduce((o, k) => o[k], state)[last] = v;
}

const el = (tag, props = {}, ...children) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...children);
  return n;
};

const fontName = (k) => {
  const key = `font.${k}`;
  const tr = t(key);
  return tr === key ? (FONTS[k]?.name || k) : tr;
};

let toastTimer = 0;
function toast(msg, action) {
  const box = $('#toast');
  box.replaceChildren(document.createTextNode(msg));
  if (action) {
    box.append(el('button', {
      type: 'button', className: 'pill pill-accent', textContent: action.label,
      onclick: () => { action.run(); box.hidden = true; },
    }));
  }
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, action ? 6000 : 2200);
}

/* ============================= Enlace de datos ============================= */
const FORMATS = { x: (v) => `${v}x`, Hz: (v) => `${v} Hz`, K: (v) => `${v} K`, '%': (v) => `${v}%` };

function readControl(input) {
  if (input.type === 'checkbox') return input.checked;
  if (input.type === 'range' || input.type === 'number') return Number(input.value);
  return input.value;
}

const hooks = {
  'led.blink': (v) => v && warnStrobe(() => commit('led.blink', false)),
  'stick.effect': (v) => (v === 'strobe' || v === 'flash') && warnStrobe(() => commit('stick.effect', 'fade')),
  'photo.kelvin': (v) => { state.photo.color = kelvinToHex(v); },
  'ui.lang': (v) => { setLang(v); translateAll(); },
};

function commit(path, value, source) {
  setPath(path, value);
  hooks[path]?.(value);
  store.saveSettings(state);
  syncUI(source);
  refreshPreview();
}

document.addEventListener('input', (e) => {
  const input = e.target.closest('[data-bind]');
  if (!input || input.classList.contains('seg')) return;
  commit(input.dataset.bind, readControl(input), input);
});

document.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg[data-bind] > [data-value]');
  if (!btn) return;
  const seg = btn.parentElement;
  const cur = getPath(seg.dataset.bind);
  const v = typeof cur === 'number' ? Number(btn.dataset.value) : btn.dataset.value;
  commit(seg.dataset.bind, v, seg);
});

function syncUI(source) {
  for (const c of $$('[data-bind]')) {
    if (c === source && !c.classList.contains('seg')) continue;
    const v = getPath(c.dataset.bind);
    if (c.classList.contains('seg')) {
      for (const b of c.children) {
        const on = b.dataset.value === String(v);
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      }
    } else if (c.type === 'checkbox') {
      c.checked = !!v;
    } else if (c.value !== String(v)) {
      c.value = v;
    }
  }
  for (const o of $$('[data-out]')) {
    const v = getPath(o.dataset.out);
    o.textContent = FORMATS[o.dataset.fmt]?.(v) ?? v;
  }
  for (const n of $$('[data-show]')) {
    const [path, list] = n.dataset.show.split(':');
    n.hidden = !list.split(',').includes(String(getPath(path)));
  }
  const stickText = !!state.stick.text.trim();
  $('#stick-text-opts').hidden = !stickText;
  $('#stick-icon-field').classList.toggle('dimmed', stickText);
  paletteUIs.forEach((ui) => ui.sync());
  if (source?.dataset?.hsl === undefined) syncHsl();
  if (document.activeElement !== $('#ph-hex')) $('#ph-hex').value = state.photo.color;
  $('#stage-bpm').textContent = state.stick.bpm;
  updateFavButton();
}

/* ================== Opciones generadas (fuentes, efectos) ================== */
function renderOptions() {
  for (const seg of $$('[data-options="fonts"]')) {
    seg.replaceChildren(...Object.entries(FONTS).map(([k, f]) => el('button', {
      type: 'button', className: 'font-opt', textContent: fontName(k),
      style: `font-family: ${f.family}, sans-serif; font-weight: ${f.weight}`,
    }, )));
    [...seg.children].forEach((b, i) => { b.dataset.value = Object.keys(FONTS)[i]; });
  }
  for (const seg of $$('[data-options="effects"]')) {
    seg.replaceChildren(...Object.keys(EFFECTS).map((k) => {
      const b = el('button', { type: 'button', className: `fx-opt fx-${k}`, textContent: t(`effect.${k}`) });
      b.dataset.value = k;
      return b;
    }));
  }
}

/* =============================== Vista previa =============================== */
const preview = {
  led: new LedEngine($('#pv-led')),
  stick: new LightStick($('#pv-stick')),
  photo: new PhotoLight($('#pv-photo')),
};
let projecting = false;

function refreshPreview() {
  for (const [mode, eng] of Object.entries(preview)) {
    if (mode === state.mode && !projecting) {
      eng.setConfig(state[mode]);
      eng.start();
    } else {
      eng.stop();
    }
  }
}

/* ============================ Cartel: texto y emojis ============================ */
// Enter = nueva línea (el cartel admite varias); Ctrl/Cmd+Enter = proyectar.
const textArea = $('#led-text');
textArea.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    textArea.blur();
    project();
  }
});
$('#text-clear').addEventListener('click', () => {
  commit('led.text', '');
  textArea.focus();
});
$('#stick-text-clear').addEventListener('click', () => commit('stick.text', ''));

let emojiCat = 0;
function renderEmojis() {
  $('#emoji-tabs').replaceChildren(...EMOJI_CATS.map((c, i) => {
    const b = el('button', {
      type: 'button', textContent: `${c.tab} ${t(c.key)}`, className: i === emojiCat ? 'active' : '',
      onclick: () => { emojiCat = i; renderEmojis(); },
    });
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(i === emojiCat));
    return b;
  }));
  $('#emoji-bar').replaceChildren(...EMOJI_CATS[emojiCat].list.map((em) => {
    const b = el('button', { type: 'button', textContent: em, onclick: () => insertText(em) });
    b.setAttribute('aria-label', t('emoji.insert', { e: em }));
    return b;
  }));
}

function insertText(str) {
  const ta = textArea;
  if (ta.value.length + str.length > ta.maxLength) return toast(t('toast.tooLong'));
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? ta.value.length;
  ta.setRangeText(str, start, end, 'end');
  commit('led.text', ta.value, ta);
}

/* =========================== Favoritos e historial =========================== */
function savedRow(entry, { fav }) {
  const cfg = normalizeLed(entry.cfg);
  const sw = el('span', { className: 'saved-swatch', textContent: 'Aa' });
  sw.style.color = cfg.color;
  sw.style.background = cfg.bg;
  sw.style.fontFamily = `${FONTS[cfg.font].family}, sans-serif`;
  const meta = [t(`style.${cfg.style}`), fontName(cfg.font)];
  if (cfg.effect !== 'none') meta.push(t(`effect.${cfg.effect}`));
  const main = el('button', { type: 'button', className: 'saved-main', title: t('saved.load'), onclick: () => loadBanner(cfg) },
    sw,
    el('span', { className: 'saved-col' },
      el('span', { className: 'saved-text', textContent: cfg.text || t('saved.emptyText') }),
      el('span', { className: 'saved-meta', textContent: meta.join(' · ') })));

  const isFav = fav || store.isFavorite(cfg);
  const star = el('button', {
    type: 'button', className: `icon-btn star${isFav ? ' on' : ''}`, textContent: isFav ? '★' : '☆',
    onclick: () => { store.toggleFavorite(entry.cfg); renderSaved(); updateFavButton(); },
  });
  star.setAttribute('aria-label', t('saved.fav'));
  const del = el('button', {
    type: 'button', className: 'icon-btn', textContent: '🗑',
    onclick: () => {
      if (fav) store.removeFavorite(entry.id); else store.removeHistory(entry.id);
      renderSaved();
      updateFavButton();
    },
  });
  del.setAttribute('aria-label', t('saved.delete'));
  return el('div', { className: 'saved-row' }, main, star, del);
}

function renderSaved() {
  const favs = store.getFavorites();
  const hist = store.getHistory();
  const empty = (k) => el('p', { className: 'empty', textContent: t(k) });
  $('#fav-list').replaceChildren(...(favs.length ? favs.map((e) => savedRow(e, { fav: true })) : [empty('fav.empty')]));
  $('#history-list').replaceChildren(...(hist.length ? hist.map((e) => savedRow(e, { fav: false })) : [empty('hist.empty')]));
  $('#clear-history').hidden = !hist.length;
}

function loadBanner(cfg) {
  state.led = normalizeLed(cfg);
  state.mode = 'led';
  store.saveSettings(state);
  syncUI();
  refreshPreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast(t('toast.loaded'));
}

function updateFavButton() {
  const on = store.isFavorite(state.led);
  const b = $('#fav-current');
  b.textContent = t(on ? 'fav.saved' : 'fav.save');
  b.classList.toggle('on', on);
}

$('#fav-current').addEventListener('click', () => {
  if (!state.led.text.trim()) return toast(t('toast.needText'));
  const on = store.toggleFavorite(state.led);
  toast(t(on ? 'toast.favOn' : 'toast.favOff'));
  renderSaved();
  updateFavButton();
});

$('#clear-history').addEventListener('click', () => {
  store.clearHistory();
  renderSaved();
  toast(t('toast.histCleared'));
});

/* ============================ Editor de paletas ============================ */
// Un componente por cada [data-palette]: paletas predefinidas y propias,
// edición de colores y "Guardar paleta". Las paletas propias son comunes a
// Lightstick y al efecto Degradado.
function mountPaletteUI(root) {
  const path = root.dataset.palette;
  const chips = el('div', { className: 'palettes' });
  const edit = el('div', { className: 'palette-edit' });
  const name = el('input', { type: 'text', className: 'small-input', maxLength: 24 });
  const save = el('button', { type: 'button', className: 'pill' });
  root.replaceChildren(chips, edit, el('div', { className: 'palette-save' }, name, save));

  let editKey = '';
  const colors = () => getPath(path);

  function renderChips() {
    const cur = colors().join();
    const custom = store.getPalettes();
    chips.replaceChildren(
      ...BUILTIN_PALETTES.map((p) => chip(t(p.name), p.colors, cur, null)),
      ...custom.map((p) => chip(p.name, p.colors, cur, p.id)),
    );
  }

  function chip(label, cols, cur, customId) {
    const b = el('button', {
      type: 'button', className: `palette-chip${cols.join() === cur ? ' active' : ''}`, textContent: label,
      onclick: () => commit(path, cols.slice()),
    });
    b.style.setProperty('--g', `linear-gradient(90deg, ${cols.join(', ')})`);
    if (!customId) return b;
    const x = el('button', {
      type: 'button', className: 'chip-del', textContent: '✕',
      onclick: () => {
        const undo = store.deletePalette(customId);
        renderAllPaletteChips();
        toast(t('palette.deleted'), { label: t('undo'), run: () => { undo(); renderAllPaletteChips(); } });
      },
    });
    x.setAttribute('aria-label', `${t('palette.delete')}: ${label}`);
    return el('span', { className: 'chip-wrap' }, b, x);
  }

  function renderEdit() {
    const key = colors().join();
    if (key === editKey) return;
    editKey = key;
    const list = colors();
    const items = list.map((c, i) => {
      const inp = el('input', { type: 'color', value: c });
      const lab = el('label', { className: 'picker' }, inp);
      lab.style.setProperty('--c', c);
      lab.setAttribute('aria-label', `${t('palette.color')} ${i + 1}`);
      inp.oninput = () => {
        colors()[i] = inp.value;
        lab.style.setProperty('--c', inp.value);
        editKey = colors().join();
        store.saveSettings(state);
        refreshPreview();
        renderChips();
      };
      const item = el('div', { className: 'pal-item' }, lab);
      if (list.length > 1) {
        const x = el('button', {
          type: 'button', className: 'pal-del', textContent: '✕',
          onclick: () => commit(path, colors().filter((_, j) => j !== i)),
        });
        x.setAttribute('aria-label', `${t('palette.remove')} ${i + 1}`);
        item.append(x);
      }
      return item;
    });
    if (list.length < 8) {
      const add = el('button', {
        type: 'button', className: 'pal-add', textContent: '+',
        onclick: () => commit(path, [...colors(), '#ffffff']),
      });
      add.setAttribute('aria-label', t('palette.addColor'));
      items.push(add);
    }
    edit.replaceChildren(...items);
  }

  save.onclick = () => {
    const label = name.value.trim() || `${t('palette.mine')} ${store.getPalettes().length + 1}`;
    store.savePalette(label, colors());
    name.value = '';
    renderAllPaletteChips();
    toast(t('palette.saved'));
  };

  return {
    sync() { renderEdit(); renderChips(); },
    translate() {
      name.placeholder = t('palette.name');
      save.textContent = t('palette.save');
      editKey = '';
      this.sync();
    },
    renderChips,
  };
}

const paletteUIs = $$('.palette-ui').map(mountPaletteUI);
const renderAllPaletteChips = () => paletteUIs.forEach((ui) => ui.renderChips());

/* ================================ Lightstick ================================ */
const tempo = new TapTempo();
function tapBeat() {
  const bpm = tempo.tap();
  preview.stick.syncBeat();
  stageEngines.stick?.syncBeat();
  if (bpm) commit('stick.bpm', bpm);
}
$('#tap-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); tapBeat(); });
$('#tap-btn').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapBeat(); } });
$$('[data-bpm]').forEach((b) => b.addEventListener('click', () => {
  const v = b.dataset.bpm === 'half' ? state.stick.bpm / 2 : state.stick.bpm * 2;
  commit('stick.bpm', Math.min(240, Math.max(40, Math.round(v))));
}));

/* ================================ Luz foto ================================ */
function renderPhotoPresets() {
  $('#photo-presets').replaceChildren(...PHOTO_PRESETS.map((p) => {
    const color = p.color || kelvinToHex(p.kelvin);
    const b = el('button', {
      type: 'button', className: 'preset',
      onclick: () => {
        if (p.kelvin) state.photo.kelvin = p.kelvin;
        commit('photo.color', color);
      },
    }, el('b', { textContent: t(p.name) }), el('small', { textContent: t(p.sub) }));
    b.style.setProperty('--c', color);
    return b;
  }));
}

const hslInputs = ['#ph-h', '#ph-s', '#ph-l'].map((s) => $(s));
hslInputs.forEach((inp) => {
  inp.dataset.hsl = '';
  inp.addEventListener('input', () => {
    const [h, s, l] = hslInputs.map((i) => Number(i.value));
    $('.hsl').style.setProperty('--h', h);
    $('.hsl').style.setProperty('--s', `${s}%`);
    commit('photo.color', hslToHex(h, s, l), inp);
  });
});
function syncHsl() {
  const [h, s, l] = hexToHsl(state.photo.color);
  hslInputs[0].value = h;
  hslInputs[1].value = s;
  hslInputs[2].value = l;
  $('.hsl').style.setProperty('--h', h);
  $('.hsl').style.setProperty('--s', `${s}%`);
}
$('#ph-hex').addEventListener('change', (e) => {
  let v = e.target.value.trim();
  if (!v.startsWith('#')) v = `#${v}`;
  if (/^#[0-9a-f]{6}$/i.test(v)) commit('photo.color', v.toLowerCase());
  else { toast(t('toast.badHex')); e.target.value = state.photo.color; }
});

/* ======================== Aviso de fotosensibilidad ======================== */
function warnStrobe(onCancel) {
  if (state.ui.strobeWarned) return;
  const modal = $('#modal');
  modal.hidden = false;
  $('#modal-ok').onclick = () => {
    state.ui.strobeWarned = true;
    store.saveSettings(state);
    modal.hidden = true;
  };
  $('#modal-cancel').onclick = () => {
    modal.hidden = true;
    onCancel();
  };
}

/* ============================ Acerca de / compartir ============================ */
const about = $('#about');
function openAbout() {
  $('#about-version').textContent = t('about.version', { v: VERSION, d: self.APP_BUILD || '' });
  about.hidden = false;
  $('#about-close').focus();
}
const closeAbout = () => { about.hidden = true; };
$('#about-btn').addEventListener('click', openAbout);
$('#foot-about').addEventListener('click', openAbout);
$('#about-close').addEventListener('click', closeAbout);
about.addEventListener('click', (e) => { if (e.target === about) closeAbout(); });

async function copyLink() {
  try {
    await navigator.clipboard.writeText(APP_URL);
    toast(t('about.copied'));
  } catch {
    toast(APP_URL);
  }
}
$('#about-copy').addEventListener('click', copyLink);
$('#about-share').addEventListener('click', async () => {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'LED Banner', text: t('about.shareText'), url: APP_URL });
    } catch { /* cancelado por el usuario */ }
  } else {
    copyLink();
  }
});

/* ================================ Proyección ================================ */
const stage = $('#stage');
const stageUI = $('#stage-ui');
const stageEngines = {};
let wakeLock = null;
let uiTimer = 0;
let paused = false;

function getStageEngine(mode) {
  if (!stageEngines[mode]) {
    const host = $(`#stage-${mode}`);
    stageEngines[mode] = mode === 'led' ? new LedEngine(host) : mode === 'stick' ? new LightStick(host) : new PhotoLight(host);
  }
  return stageEngines[mode];
}

function requestFullscreen() {
  const de = document.documentElement;
  const fn = de.requestFullscreen || de.webkitRequestFullscreen;
  if (!fn || document.fullscreenElement || document.webkitFullscreenElement) return;
  try {
    const p = fn.call(de, { navigationUI: 'hide' });
    if (p?.catch) p.catch(() => {});
  } catch { /* iPhone: sin Fullscreen API, se usa 100dvh */ }
}

function exitFullscreen() {
  const fn = document.exitFullscreen || document.webkitExitFullscreen;
  if (fn && (document.fullscreenElement || document.webkitFullscreenElement)) {
    try { fn.call(document)?.catch?.(() => {}); } catch { /* nada */ }
  }
}

async function acquireWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { /* sin permiso o no soportado */ }
}

function releaseWakeLock() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && projecting) acquireWakeLock();
});

function project() {
  const mode = state.mode;
  if (mode === 'led' && !state.led.text.trim()) {
    toast(t('toast.needText'));
    textArea.focus();
    return;
  }
  requestFullscreen(); // dentro del gesto del usuario, antes de cualquier await
  $('#toast').hidden = true;
  projecting = true;
  paused = false;
  stage.classList.remove('paused');
  refreshPreview();
  document.body.classList.add('projecting');
  stage.hidden = false;
  for (const m of ['led', 'stick', 'photo']) $(`#stage-${m}`).hidden = m !== mode;
  $('#stage-tap').hidden = mode !== 'stick';
  $('#stage-pause').hidden = mode === 'photo';

  const eng = getStageEngine(mode);
  eng.setPaused(false);
  eng.setConfig(state[mode]);
  eng.start();

  if (mode === 'led') {
    store.addHistory(state.led);
    renderSaved();
  }
  history.pushState({ stage: true }, '');
  acquireWakeLock();
  showStageUI(true);
}

function closeStage(fromPopState = false) {
  if (!projecting) return;
  projecting = false;
  for (const eng of Object.values(stageEngines)) eng.stop();
  stage.hidden = true;
  document.body.classList.remove('projecting');
  exitFullscreen();
  releaseWakeLock();
  if (!fromPopState && history.state?.stage) history.back();
  refreshPreview();
}

function showStageUI(tip = false) {
  stageUI.classList.add('visible');
  stageUI.classList.toggle('with-tip', tip);
  clearTimeout(uiTimer);
  uiTimer = setTimeout(() => stageUI.classList.remove('visible', 'with-tip'), 3000);
}

// Primer toque: solo muestra los controles (evita salir por accidente al agitar el móvil).
// uiArmed = los controles ya eran visibles cuando empezó este toque.
let uiArmed = false;
stage.addEventListener('pointerdown', () => {
  uiArmed = stageUI.classList.contains('visible');
  showStageUI();
}, true);
$('#stage-back').addEventListener('click', () => {
  if (uiArmed) closeStage();
});
$('#stage-pause').addEventListener('click', () => {
  if (!uiArmed) return;
  paused = !paused;
  stage.classList.toggle('paused', paused);
  Object.values(stageEngines).forEach((eng) => eng.setPaused(paused));
});
$('#stage-tap').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (uiArmed) tapBeat();
});
window.addEventListener('popstate', () => closeStage(true));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !about.hidden) { closeAbout(); return; }
  if (!projecting) return;
  if (e.key === 'Escape') closeStage();
  if (e.key === ' ' && state.mode === 'stick') { e.preventDefault(); tapBeat(); }
});

$('#project-btn').addEventListener('click', project);

/* =============================== PWA =============================== */
let offlineKey = 'offline.preparing';
function setOfflineState(key) {
  offlineKey = key;
  $('#offline-state').textContent = t(key);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  let userAskedReload = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (userAskedReload) location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offer = (worker) => toast(t('toast.update'), {
      label: t('toast.updateBtn'),
      run: () => { userAskedReload = true; worker.postMessage({ type: 'SKIP_WAITING' }); },
    });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => {
        if (nw.state === 'installed') {
          if (navigator.serviceWorker.controller) offer(nw);
          else setOfflineState('offline.ready');
        }
      });
    });
    return navigator.serviceWorker.ready;
  }).then(() => setOfflineState('offline.ready'))
    .catch(() => setOfflineState('offline.na'));
} else {
  offlineKey = 'offline.na';
}

let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  $('#install-btn').hidden = false;
});
$('#install-btn').addEventListener('click', async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice.catch(() => {});
  installEvent = null;
  $('#install-btn').hidden = true;
});
window.addEventListener('appinstalled', () => { $('#install-btn').hidden = true; });

const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
if (isIOS && !standalone && !state.ui.iosHintClosed) $('#ios-hint').hidden = false;
$('#ios-hint .hint-close').addEventListener('click', () => {
  $('#ios-hint').hidden = true;
  state.ui.iosHintClosed = true;
  store.saveSettings(state);
});

window.addEventListener('pagehide', () => store.saveSettingsNow(state));

/* =============================== Idioma =============================== */
function translateAll() {
  applyI18n();
  renderOptions();
  renderEmojis();
  renderPhotoPresets();
  renderSaved();
  paletteUIs.forEach((ui) => ui.translate());
  $('#offline-state').textContent = t(offlineKey);
  syncUI();
}

/* =============================== Arranque =============================== */
$('#app-version').textContent = `v${VERSION}`;
$('#foot-version').textContent = `LED Banner v${VERSION} (${self.APP_BUILD || ''})`;
translateAll();
refreshPreview();

// Splash: visible ~1,2 s (o hasta que se toque), luego se desvanece.
const splash = $('#splash');
function hideSplash() {
  if (!splash || splash.classList.contains('out')) return;
  splash.classList.add('out');
  splash.addEventListener('transitionend', () => splash.remove(), { once: true });
  setTimeout(() => splash.remove(), 800);
}
splash?.addEventListener('pointerdown', hideSplash);
setTimeout(hideSplash, 1200);
