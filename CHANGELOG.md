# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y versionado [SemVer](https://semver.org/lang/es/).
La versión vive en `js/version.js` (la muestran la splash screen y el pie, y nombra la caché del Service Worker).

## [0.1.0] - 2026-12-03

### Añadido
- **Cartel LED** con cuatro estilos: *Panel LED* (rejilla de LEDs de fondo, texto/emoji gigante con brillo y partículas), *Matriz* (muestreo real a bombillas, densidad ajustable), *Nítido* y *ASCII* (bloques █▓▒░ o arte ASCII clásico @#*+:., fósforo verde/ámbar/blanco y scanlines).
- Movimiento Auto / Fijo (auto-ajuste al tamaño de pantalla) / Marquesina, velocidad 0–5x y dirección.
- Efectos: neón, parpadeo con frecuencia ajustable, espejo; partículas (corazones, brillos, fuego, fiesta, música, confeti o los emojis del propio texto).
- Selector rápido de emojis por categorías.
- Historial automático (últimos 20) y favoritos con carga en un toque de texto + configuración.
- **Lightstick**: paletas predefinidas y editables, transiciones suave / corte seco / flash / pulso / arcoíris, Tap Tempo (también desde la proyección) y símbolo central que late con el beat.
- **Luz foto**: presets de temperatura (6500K, 4500K, 2700K, 1900K, atardecer…), control de Kelvin, color libre HSL/HEX e intensidad.
- Proyección a pantalla completa con Wake Lock, Fullscreen API (con fallback `100dvh`), controles que aparecen al tocar y se ocultan a los 3 s, botón atrás de Android cierra la proyección.
- PWA instalable con Service Worker cache-first (funciona en modo avión), aviso de nueva versión, splash screen con versión.
- Licencia MIT, banner y capturas en `docs/` (regenerables con `tools/screenshots.py`).
