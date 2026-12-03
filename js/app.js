// Controlador principal: estado, enlace con la UI, vistas, PWA.
import * as store from './storage.js';
import { LedEngine } from './led-engine.js';
import {
  LightStick, PhotoLight, TapTempo, STICK_PALETTES, PHOTO_PRESETS,
  kelvinToHex, hexToHsl, hslToHex,
} from './light-modes.js';

const VERSION = self.APP_VERSION || 'dev';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

/* ================================ Estado ================================ */
const DEFAULTS = {
  mode: 'led',
  led: {
    text: '¡HOLA! ❤️',
    style: 'panel',
    color: '#ff2d6f',
    bg: '#000000',
    motion: 'auto',
    direction: 'left',
    speed: 1.5,
    density: 28,
    asciiTint: 'green',
    asciiSet: 'blocks',
    neon: true,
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
  },
  photo: { color: kelvinToHex(4500), kelvin: 4500, intensity: 100 },
  ui: { strobeWarned: false, iosHintClosed: false },
};

const led = (over) => ({ ...DEFAULTS.led, ...over });
store.seedFavorites([
  led({ text: '❤️', style: 'panel', motion: 'scroll', particles: 'hearts', speed: 1.25 }),
  led({ text: '¡TOCA ESTA CANCIÓN! 🎶', style: 'matrix', color: '#ffb000', particles: 'music', motion: 'scroll' }),
  led({ text: '¡AQUÍ ESTAMOS! 📍', style: 'sharp', color: '#00e5ff', particles: 'none' }),
  led({ text: '2 CERVEZAS POR FAVOR 🍻', style: 'ascii', asciiTint: 'amber', asciiSet: 'classic', particles: 'none', motion: 'scroll' }),
]);

const state = store.loadSettings(DEFAULTS);

const STYLE_NAMES = { panel: 'Panel LED', matrix: 'Matriz', sharp: 'Nítido', ascii: 'ASCII' };
const MOTION_NAMES = { auto: 'Auto', static: 'Fijo', scroll: 'Marquesina' };

const EMOJI_CATS = [
  { tab: '🎉', name: 'Fiesta', list: ['🔥', '🎉', '🪩', '🎶', '🎤', '🎸', '💃', '🕺', '🙌', '👏'] },
  { tab: '❤️', name: 'Amor', list: ['❤️', '💖', '😍', '🥺', '😭', '🤩', '🫶', '✨', '⭐', '⚡'] },
  { tab: '🍻', name: 'Social', list: ['🍻', '🥂', '🍹', '🥃', '🍾', '🍕', '🍔', '🚕', '📍', '🆘'] },
  { tab: '⚠️', name: 'Señales', list: ['⬅️', '➡️', '⬆️', '⬇️', '⚠️', '🚫', '✅', '❓'] },
];

/* ============================ Utilidades UI ============================ */
const getPath = (p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), state);
function setPath(p, v) {
  const keys = p.split('.');
  const last = keys.pop();
  keys.reduce((o, k) => o[k], state)[last] = v;
}

let toastTimer = 0;
function toast(msg, action) {
  const t = $('#toast');
  t.replaceChildren(document.createTextNode(msg));
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill pill-accent';
    b.textContent = action.label;
    b.onclick = () => { action.run(); t.hidden = true; };
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  if (!action) toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

/* ============================= Enlace de datos ============================= */
const FORMATS = { x: (v) => `${v}x`, Hz: (v) => `${v} Hz`, K: (v) => `${v} K`, '%': (v) => `${v}%` };

function readControl(el) {
  if (el.type === 'checkbox') return el.checked;
  if (el.type === 'range' || el.type === 'number') return Number(el.value);
  return el.value;
}

const hooks = {
  'led.blink': (v) => v && warnStrobe(() => commit('led.blink', false)),
  'stick.effect': (v) => (v === 'strobe' || v === 'flash') && warnStrobe(() => commit('stick.effect', 'fade')),
  'photo.kelvin': (v) => { state.photo.color = kelvinToHex(v); },
};

function commit(path, value, source) {
  setPath(path, value);
  hooks[path]?.(value);
  store.saveSettings(state);
  syncUI(source);
  refreshPreview();
}

document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-bind]');
  if (!el || el.classList.contains('seg')) return;
  commit(el.dataset.bind, readControl(el), el);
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
  for (const el of $$('[data-bind]')) {
    if (el === source && !el.classList.contains('seg')) continue;
    const v = getPath(el.dataset.bind);
    if (el.classList.contains('seg')) {
      for (const b of el.children) {
        const on = b.dataset.value === String(v);
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      }
    } else if (el.type === 'checkbox') {
      el.checked = !!v;
    } else if (el.value !== String(v)) {
      el.value = v;
    }
  }
  for (const o of $$('[data-out]')) {
    const v = getPath(o.dataset.out);
    o.textContent = FORMATS[o.dataset.fmt]?.(v) ?? v;
  }
  for (const el of $$('[data-show]')) {
    const [path, list] = el.dataset.show.split(':');
    el.hidden = !list.split(',').includes(String(getPath(path)));
  }
  // Paleta y color libre de Luz foto
  renderPaletteEditor();
  if (source?.dataset?.hsl === undefined) syncHsl();
  if (document.activeElement !== $('#ph-hex')) $('#ph-hex').value = state.photo.color;
  $('#stage-bpm').textContent = state.stick.bpm;
  updateFavButton();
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
const textArea = $('#led-text');
textArea.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    textArea.blur();
    project();
  }
});
$('#text-clear').addEventListener('click', () => {
  commit('led.text', '');
  textArea.focus();
});

let emojiCat = 0;
function renderEmojis() {
  $('#emoji-tabs').replaceChildren(...EMOJI_CATS.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${c.tab} ${c.name}`;
    b.className = i === emojiCat ? 'active' : '';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(i === emojiCat));
    b.onclick = () => { emojiCat = i; renderEmojis(); };
    return b;
  }));
  $('#emoji-bar').replaceChildren(...EMOJI_CATS[emojiCat].list.map((em) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = em;
    b.setAttribute('aria-label', `Insertar ${em}`);
    b.onclick = () => insertText(em);
    return b;
  }));
}

function insertText(str) {
  const ta = textArea;
  if (ta.value.length + str.length > ta.maxLength) return toast('Mensaje demasiado largo');
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? ta.value.length;
  ta.setRangeText(str, start, end, 'end');
  commit('led.text', ta.value, ta);
}

/* =========================== Favoritos e historial =========================== */
function savedRow(entry, { fav }) {
  const { cfg } = entry;
  const row = document.createElement('div');
  row.className = 'saved-row';

  const main = document.createElement('button');
  main.type = 'button';
  main.className = 'saved-main';
  main.title = 'Cargar este banner';
  const sw = document.createElement('span');
  sw.className = 'saved-swatch';
  sw.style.color = cfg.color;
  sw.style.background = cfg.bg;
  sw.textContent = 'Aa';
  const txt = document.createElement('span');
  txt.className = 'saved-text';
  txt.textContent = cfg.text || '(vacío)';
  const meta = document.createElement('span');
  meta.className = 'saved-meta';
  meta.textContent = `${STYLE_NAMES[cfg.style] || cfg.style} · ${MOTION_NAMES[cfg.motion] || ''}`;
  const col = document.createElement('span');
  col.className = 'saved-col';
  col.append(txt, meta);
  main.append(sw, col);
  main.onclick = () => loadBanner(cfg);

  const star = document.createElement('button');
  star.type = 'button';
  star.className = 'icon-btn star' + (fav || store.isFavorite(cfg) ? ' on' : '');
  star.textContent = fav || store.isFavorite(cfg) ? '★' : '☆';
  star.setAttribute('aria-label', 'Favorito');
  star.onclick = () => { store.toggleFavorite(cfg); renderSaved(); updateFavButton(); };

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'icon-btn';
  del.textContent = '🗑';
  del.setAttribute('aria-label', 'Eliminar');
  del.onclick = () => {
    if (fav) store.removeFavorite(entry.id); else store.removeHistory(entry.id);
    renderSaved();
    updateFavButton();
  };

  row.append(main, star, del);
  return row;
}

function renderSaved() {
  const favs = store.getFavorites();
  const hist = store.getHistory();
  $('#fav-list').replaceChildren(...(favs.length
    ? favs.map((e) => savedRow(e, { fav: true }))
    : [emptyNote('Marca con ☆ tus banners para tenerlos a mano.')]));
  $('#history-list').replaceChildren(...(hist.length
    ? hist.map((e) => savedRow(e, { fav: false }))
    : [emptyNote('Lo que proyectes aparecerá aquí (últimos 20).')]));
  $('#clear-history').hidden = !hist.length;
}

function emptyNote(text) {
  const p = document.createElement('p');
  p.className = 'empty';
  p.textContent = text;
  return p;
}

function loadBanner(cfg) {
  state.led = { ...DEFAULTS.led, ...cfg };
  state.mode = 'led';
  store.saveSettings(state);
  syncUI();
  refreshPreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast('Banner cargado');
}

function updateFavButton() {
  const on = store.isFavorite(state.led);
  const b = $('#fav-current');
  b.textContent = on ? '★ Guardado' : '☆ Guardar actual';
  b.classList.toggle('on', on);
}

$('#fav-current').addEventListener('click', () => {
  if (!state.led.text.trim()) return toast('Escribe un mensaje primero');
  const on = store.toggleFavorite(state.led);
  toast(on ? 'Añadido a favoritos' : 'Quitado de favoritos');
  renderSaved();
  updateFavButton();
});

$('#clear-history').addEventListener('click', () => {
  store.clearHistory();
  renderSaved();
  toast('Historial borrado');
});

/* ================================ Lightstick ================================ */
function renderPalettes() {
  $('#palettes').replaceChildren(...STICK_PALETTES.map((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'palette-chip';
    b.style.setProperty('--g', `linear-gradient(90deg, ${p.colors.join(', ')})`);
    b.textContent = p.name;
    b.onclick = () => commit('stick.palette', p.colors.slice());
    return b;
  }));
}

let paletteKey = '';
function renderPaletteEditor() {
  const key = state.stick.palette.join();
  if (key === paletteKey) return;
  paletteKey = key;
  const wrap = $('#palette-edit');
  const items = state.stick.palette.map((c, i) => {
    const item = document.createElement('div');
    item.className = 'pal-item';
    const lab = document.createElement('label');
    lab.className = 'picker';
    lab.setAttribute('aria-label', `Color ${i + 1}`);
    lab.style.setProperty('--c', c);
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.value = c;
    inp.oninput = () => {
      state.stick.palette[i] = inp.value;
      lab.style.setProperty('--c', inp.value);
      paletteKey = state.stick.palette.join();
      store.saveSettings(state);
      refreshPreview();
    };
    lab.append(inp);
    item.append(lab);
    if (state.stick.palette.length > 1) {
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'pal-del';
      x.textContent = '✕';
      x.setAttribute('aria-label', `Quitar color ${i + 1}`);
      x.onclick = () => commit('stick.palette', state.stick.palette.filter((_, j) => j !== i));
      item.append(x);
    }
    return item;
  });
  if (state.stick.palette.length < 8) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'pal-add';
    add.textContent = '+';
    add.setAttribute('aria-label', 'Añadir color');
    add.onclick = () => commit('stick.palette', [...state.stick.palette, '#ffffff']);
    items.push(add);
  }
  wrap.replaceChildren(...items);
}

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
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'preset';
    b.style.setProperty('--c', color);
    const name = document.createElement('b');
    name.textContent = p.name;
    const sub = document.createElement('small');
    sub.textContent = p.sub;
    b.append(name, sub);
    b.onclick = () => {
      if (p.kelvin) state.photo.kelvin = p.kelvin;
      commit('photo.color', color);
    };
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
  else { toast('Color HEX no válido'); e.target.value = state.photo.color; }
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

/* ================================ Proyección ================================ */
const stage = $('#stage');
const stageUI = $('#stage-ui');
const stageEngines = {};
let wakeLock = null;
let uiTimer = 0;
let paused = false;

function getStageEngine(mode) {
  if (!stageEngines[mode]) {
    const el = $(`#stage-${mode}`);
    stageEngines[mode] = mode === 'led' ? new LedEngine(el) : mode === 'stick' ? new LightStick(el) : new PhotoLight(el);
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
  } catch { /* iOS Safari en iPhone: sin Fullscreen API, se usa 100dvh */ }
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
    toast('Escribe un mensaje primero');
    textArea.focus();
    return;
  }
  requestFullscreen(); // debe ir dentro del gesto del usuario, antes de cualquier await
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
  if (!projecting) return;
  if (e.key === 'Escape') closeStage();
  if (e.key === ' ' && state.mode === 'stick') { e.preventDefault(); tapBeat(); }
});

$('#project-btn').addEventListener('click', project);

/* =============================== PWA =============================== */
function setOfflineState(text) { $('#offline-state').textContent = text; }

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  let userAskedReload = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (userAskedReload) location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offer = (worker) => toast('Nueva versión disponible', {
      label: 'Actualizar',
      run: () => { userAskedReload = true; worker.postMessage({ type: 'SKIP_WAITING' }); },
    });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => {
        if (nw.state === 'installed') {
          if (navigator.serviceWorker.controller) offer(nw);
          else setOfflineState('✓ Lista para usar sin conexión');
        }
      });
    });
    return navigator.serviceWorker.ready;
  }).then(() => setOfflineState('✓ Lista para usar sin conexión'))
    .catch(() => setOfflineState('Modo sin conexión no disponible'));
} else {
  setOfflineState('Modo sin conexión no disponible');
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

/* =============================== Arranque =============================== */
$('#app-version').textContent = `v${VERSION}`;
$('#foot-version').textContent = `Letrero LED v${VERSION} (${self.APP_BUILD || ''})`;
renderEmojis();
renderPalettes();
renderPhotoPresets();
renderSaved();
syncUI();
refreshPreview();

// Splash: visible al menos ~1,2 s (o hasta que se toque), luego se desvanece.
const splash = $('#splash');
function hideSplash() {
  if (!splash || splash.classList.contains('out')) return;
  splash.classList.add('out');
  splash.addEventListener('transitionend', () => splash.remove(), { once: true });
  setTimeout(() => splash.remove(), 800);
}
splash?.addEventListener('pointerdown', hideSplash);
setTimeout(hideSplash, 1200);
