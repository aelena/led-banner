<p align="center"><img src="docs/banner.png" alt="Letrero LED & Lightstick" width="100%"></p>

<p align="center">
  <a href="https://aelena.github.io/led-banner/"><img alt="Abrir la app" src="https://img.shields.io/badge/abrir-app-ff2d6f?style=for-the-badge"></a>
  <a href="LICENSE"><img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-blue?style=for-the-badge"></a>
  <img alt="PWA offline" src="https://img.shields.io/badge/PWA-offline-5a0fc8?style=for-the-badge">
  <img alt="Sin dependencias" src="https://img.shields.io/badge/dependencias-0-success?style=for-the-badge">
</p>

# Letrero LED & Lightstick

**▶ App: <https://aelena.github.io/led-banner/>**

PWA 100 % estática que convierte el móvil en **cartel LED**, **varita de luz para conciertos** o **panel de luz para fotos**. Sin backend, sin dependencias, sin build: HTML + CSS + JavaScript (módulos ES). Funciona sin conexión una vez cargada.

## Funciones

| Modo | Qué hace |
|---|---|
| 🔤 **Cartel LED** | Texto/emoji gigante. Estilos *Panel LED* (rejilla de LEDs, brillo y partículas flotando), *Matriz* (bombillas reales, densidad ajustable), *Nítido* y *ASCII* (bloques █▓▒░ o arte ASCII clásico, fósforo verde/ámbar). Auto-ajuste o marquesina 0–5x en ambas direcciones, neón, parpadeo, espejo, partículas. |
| 🪄 **Lightstick** | Paletas editables, transición suave / corte seco / flash / pulso / arcoíris sincronizada con **Tap Tempo** (también desde la proyección), símbolo central que late con el beat. |
| 💡 **Luz foto** | Presets de temperatura (6500K, 4500K, 2700K, 1900K, atardecer…), control en Kelvin, color libre HSL/HEX e intensidad. |

Además: emojis rápidos por categorías, historial automático (últimos 20), favoritos que guardan texto **y** configuración, Wake Lock (la pantalla no se apaga), pantalla completa, controles que solo aparecen al tocar (y se ocultan a los 3 s) para no salir por accidente, aviso de fotosensibilidad, splash screen con versión y aviso de actualización.

## Capturas

| Panel LED | Matriz | ASCII |
|---|---|---|
| ![Panel LED](docs/screenshots/proyeccion-panel-led.png) | ![Matriz LED](docs/screenshots/proyeccion-matriz.png) | ![ASCII](docs/screenshots/proyeccion-ascii.png) |

| Splash | Cartel LED | Lightstick | Luz foto |
|---|---|---|---|
| ![Splash](docs/screenshots/splash.png) | ![Editor cartel](docs/screenshots/editor-cartel.png) | ![Editor lightstick](docs/screenshots/editor-lightstick.png) | ![Editor luz foto](docs/screenshots/editor-luz-foto.png) |

Las capturas y el banner se regeneran con `python tools/screenshots.py` (Playwright).

## Probar en local

Los Service Workers y los módulos ES necesitan HTTP (no `file://`):

```bash
python -m http.server 8080
# abre http://localhost:8080
```

El Service Worker, Wake Lock y la instalación solo funcionan en `localhost` o HTTPS; para probar en el móvil lo más cómodo es el despliegue en GitHub Pages.

## Despliegue en GitHub Pages

1. Sube el repositorio a GitHub.
2. **Settings → Pages → Build and deployment → Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. La app queda en `https://<usuario>.github.io/<repo>/`. Todas las rutas son relativas (`./`), así que funciona en el subdirectorio del repo.

El archivo `.nojekyll` evita que GitHub Pages procese el sitio con Jekyll.

## Versionado

- La versión vive **solo** en [`js/version.js`](js/version.js) (`APP_VERSION`, SemVer). La usan la splash screen, la cabecera, el pie y el Service Worker para nombrar su caché.
- Para publicar una versión: sube `APP_VERSION`, añade la entrada en [`CHANGELOG.md`](CHANGELOG.md) y etiqueta el commit (`git tag v0.2.0`).
- Al cambiar la versión, quien tenga la app abierta verá **“Nueva versión disponible · Actualizar”**.
- Si añades archivos nuevos, inclúyelos en la lista `ASSETS` de [`sw.js`](sw.js) para que estén disponibles sin conexión.

## Estructura

```text
index.html          Estructura, splash screen y meta tags PWA
manifest.json       Instalación PWA
sw.js               Service Worker (cache-first)
css/styles.css      Tema oscuro OLED, controles y animaciones
js/version.js       Versión de la app
js/app.js           Controlador: estado, UI, proyección, PWA
js/led-engine.js    Render del cartel (Panel, Matriz, Nítido, ASCII, scroll, partículas)
js/light-modes.js   Lightstick (Tap Tempo) y Luz foto
js/storage.js       localStorage: ajustes, historial y favoritos
assets/icons/       Iconos PWA (generados con tools/make-icons.py)
docs/SPECS.md       Especificación funcional
```

## Compatibilidad y limitaciones conocidas

- **iPhone (Safari):** no existe la Fullscreen API en iPhone; instala la app en la pantalla de inicio para verla sin barras. Wake Lock está disponible desde iOS 16.4 (en apps instaladas funciona de forma fiable a partir de iOS 18.4).
- **Brillo:** una web no puede subir el brillo del teléfono; la app recuerda hacerlo en el modo Luz foto.
- **Emojis:** se dibujan con la fuente de emojis del sistema, así que su aspecto varía entre iOS, Android y Windows.

## Licencia

[MIT](LICENSE)
