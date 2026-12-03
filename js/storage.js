// Persistencia 100% local (localStorage): ajustes, historial y favoritos.

const KEY_SETTINGS = 'letrero.settings.v1';
const KEY_HISTORY = 'letrero.history.v1';
const KEY_FAVS = 'letrero.favorites.v1';
const KEY_SEEDED = 'letrero.seeded.v1';
const KEY_PALETTES = 'letrero.palettes.v1';
export const HISTORY_MAX = 20;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // modo privado o cuota llena: la app sigue funcionando sin guardar
  }
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Mezcla lo guardado sobre los valores por defecto, ignorando claves
// desconocidas o de tipo distinto (protege ante datos de versiones antiguas).
function merge(base, over) {
  if (!over || typeof over !== 'object') return base;
  for (const k of Object.keys(over)) {
    if (!(k in base)) continue;
    const b = base[k], o = over[k];
    if (b && typeof b === 'object' && !Array.isArray(b)) merge(b, o);
    else if (Array.isArray(b)) { if (Array.isArray(o) && o.length) base[k] = o; }
    else if (typeof o === typeof b) base[k] = o;
  }
  return base;
}

export function loadSettings(defaults) {
  return merge(structuredClone(defaults), read(KEY_SETTINGS, null));
}

let saveTimer = 0;
export function saveSettings(state) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => write(KEY_SETTINGS, state), 200);
}
export function saveSettingsNow(state) {
  clearTimeout(saveTimer);
  write(KEY_SETTINGS, state);
}

// Firma de un banner: mismo texto + mismo aspecto = mismo elemento.
const signature = (c) => [c.text, c.style, c.color, c.bg, c.particles, c.motion, c.font, c.effect].join('\u0001');

export const getHistory = () => read(KEY_HISTORY, []);
export const getFavorites = () => read(KEY_FAVS, []);

export function addHistory(cfg) {
  const sig = signature(cfg);
  const list = getHistory().filter((e) => signature(e.cfg) !== sig);
  list.unshift({ id: uid(), ts: Date.now(), cfg: { ...cfg } });
  write(KEY_HISTORY, list.slice(0, HISTORY_MAX));
}

export function removeHistory(id) {
  write(KEY_HISTORY, getHistory().filter((e) => e.id !== id));
}

export function clearHistory() {
  write(KEY_HISTORY, []);
}

export function isFavorite(cfg) {
  const sig = signature(cfg);
  return getFavorites().some((e) => signature(e.cfg) === sig);
}

/** Añade o quita de favoritos. Devuelve true si queda marcado. */
export function toggleFavorite(cfg) {
  const sig = signature(cfg);
  const list = getFavorites();
  const idx = list.findIndex((e) => signature(e.cfg) === sig);
  if (idx >= 0) {
    list.splice(idx, 1);
    write(KEY_FAVS, list);
    return false;
  }
  list.unshift({ id: uid(), ts: Date.now(), cfg: { ...cfg } });
  write(KEY_FAVS, list);
  return true;
}

export function removeFavorite(id) {
  write(KEY_FAVS, getFavorites().filter((e) => e.id !== id));
}

/** Favoritos de ejemplo la primera vez que se abre la app. */
export function seedFavorites(cfgs) {
  if (read(KEY_SEEDED, false)) return;
  if (!getFavorites().length) {
    write(KEY_FAVS, cfgs.map((cfg) => ({ id: uid(), ts: Date.now(), cfg })));
  }
  write(KEY_SEEDED, true);
}

/* ------------------------- Paletas personalizadas ------------------------- */
export const getPalettes = () => read(KEY_PALETTES, []);

export function savePalette(name, colors) {
  const list = getPalettes();
  const p = { id: uid(), name, colors: colors.slice() };
  list.push(p);
  write(KEY_PALETTES, list);
  return p;
}

/** Elimina una paleta y devuelve una función para deshacerlo. */
export function deletePalette(id) {
  const list = getPalettes();
  const idx = list.findIndex((p) => p.id === id);
  if (idx < 0) return () => {};
  const [removed] = list.splice(idx, 1);
  write(KEY_PALETTES, list);
  return () => {
    const now = getPalettes();
    now.splice(Math.min(idx, now.length), 0, removed);
    write(KEY_PALETTES, now);
  };
}
