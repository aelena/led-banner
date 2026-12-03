// Catálogo de tipografías del cartel. Las web fonts están en assets/fonts
// (SIL OFL 1.1) y se cachean para uso sin conexión.
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';

export const FONTS = {
  impact: { name: 'Bloque', family: 'Impact, "Arial Black", "Helvetica Neue", Arial', weight: 900 },
  anton: { name: 'Anton', family: '"Anton"', weight: 400 },
  bebas: { name: 'Bebas', family: '"Bebas Neue"', weight: 400 },
  bungee: { name: 'Bungee', family: '"Bungee"', weight: 400 },
  orbitron: { name: 'Orbitron', family: '"Orbitron"', weight: 900 },
  fredoka: { name: 'Redonda', family: '"Fredoka"', weight: 700 },
  pacifico: { name: 'Pacifico', family: '"Pacifico"', weight: 400 },
  monoton: { name: 'Monoton', family: '"Monoton"', weight: 400 },
  pixel: { name: 'Píxel', family: '"Press Start 2P"', weight: 400 },
  system: { name: 'Sistema', family: 'system-ui, -apple-system, "Segoe UI", Roboto', weight: 800 },
};

export function fontSpec(key, px) {
  const f = FONTS[key] || FONTS.impact;
  return `${f.weight} ${px}px ${f.family}, ${EMOJI}, sans-serif`;
}
