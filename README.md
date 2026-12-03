<p align="center"><img src="docs/banner.png" alt="LED Banner & Lightstick" width="100%"></p>

<p align="center">
  <a href="https://aelena.com/led-banner/"><img alt="Open the app" src="https://img.shields.io/badge/open-app-ff6a00?style=for-the-badge"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-blue?style=for-the-badge"></a>
  <img alt="PWA offline" src="https://img.shields.io/badge/PWA-offline-5a0fc8?style=for-the-badge">
  <img alt="English and Spanish" src="https://img.shields.io/badge/lang-EN%20%7C%20ES-444?style=for-the-badge">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-success?style=for-the-badge">
</p>

# LED Banner & Lightstick

**▶ App: <https://aelena.com/led-banner/>**

A 100% static Progressive Web App that turns your phone into an **LED sign**, a **concert lightstick** or a **photo light panel**. No backend, no dependencies, no build step: plain HTML, CSS and JavaScript (ES modules). Once loaded it works offline, so it opens instantly at a gig or a club with no signal. Available in English and Spanish.

## Features

| Mode | What it does |
|---|---|
| 🔤 **LED sign** | Giant text and emoji in 6 styles: *LED panel* (dot grid, glow and floating particles), *Matrix* (real round LEDs), *Pixel* (square LEDs), *Neon* (glowing tubes), *Sharp* and *ASCII* (█▓▒░ blocks or classic ASCII art). 10 fonts, 9 letter effects (neon glow, outline, 3D shadow, gradient, rainbow, wave, glitch, heartbeat, or none). **Fixed text** that fills the screen, on **one or several lines** (press Enter for a new line, or let long messages wrap automatically), or a marquee at 0–5x in either direction. Blink, mirror, particles. |
| 🪄 **Lightstick** | Color palettes changing to the beat: fade, hard cut, flash, pulse or rainbow, synced with **Tap Tempo** (also from the projection screen). Shows a giant symbol or your own text (one or two lines), which pulses with the beat. |
| 💡 **Photo light** | Color temperature presets (6500K, 4500K, 2700K, 1900K, sunset…), Kelvin slider, free HSL/HEX color and intensity. |

Also included:

- **Palette editor:** save and delete your own palettes, shared by the Lightstick and the Gradient effect.
- **Saved banners:** favorites and an automatic history (last 20) that restore text *and* settings in one tap.
- **Quick emojis** grouped by category.
- **Projection:** the screen stays awake (Wake Lock) and goes full screen. Controls only appear when you tap and hide after 3 s, so you don't exit by accident while waving the phone.
- **Photosensitivity warning** before blinking or strobe effects.
- **About screen** with a QR code to share the app.
- **Splash screen** with the version number, and a notice when a new version is available.

## Screenshots

| Neon | LED panel | Matrix | Two lines | ASCII |
|---|---|---|---|---|
| ![Neon style](docs/screenshots/stage-neon.png) | ![LED panel style](docs/screenshots/stage-panel.png) | ![Matrix style](docs/screenshots/stage-matrix.png) | ![Fixed text on two lines](docs/screenshots/stage-two-lines.png) | ![ASCII style](docs/screenshots/stage-ascii.png) |

| Splash | Sign editor | Lightstick | Photo light | About / QR |
|---|---|---|---|---|
| ![Splash screen](docs/screenshots/splash.png) | ![Sign editor](docs/screenshots/editor-sign.png) | ![Lightstick editor](docs/screenshots/editor-lightstick.png) | ![Photo light editor](docs/screenshots/editor-photo.png) | ![About screen with QR code](docs/screenshots/about-qr.png) |

The banner and screenshots are rendered by the app's own engine with `python tools/screenshots.py` (Playwright).

## Run locally

Service Workers and ES modules need HTTP (not `file://`):

```bash
python -m http.server 8080
# open http://localhost:8080
```

The Service Worker, Wake Lock and installation only work on `localhost` or HTTPS, so the easiest way to try it on a phone is the deployed site.

## Deployment (GitHub Pages)

The site is published from the `main` branch root with GitHub Pages and served at <https://aelena.com/led-banner/>. All paths are relative (`./`), so it also works from a repository subfolder on any static host. `.nojekyll` stops GitHub Pages from running Jekyll.

## Versioning and releases

- The version lives **only** in [`js/version.js`](js/version.js) (`APP_VERSION`, SemVer). The splash screen, header, footer and About screen show it, and the Service Worker uses it to name its cache.
- To release: bump `APP_VERSION`, add an entry to [`CHANGELOG.md`](CHANGELOG.md), commit and tag (`git tag v0.4.0`).
- Anyone with the app open then sees **“New version available · Update”**.
- New files must be added to the `ASSETS` list in [`sw.js`](sw.js) to be available offline.

## Translations

All UI text lives in [`js/i18n.js`](js/i18n.js) (one dictionary per language). In the HTML, elements carry `data-i18n` (text), `data-i18n-html` (markup from the dictionary) or `data-i18n-attr="placeholder:key"`. To add a language, add a dictionary and a button to the `ES | EN` switch in `index.html`.

## Project structure

```text
index.html          Markup, splash screen, PWA meta tags
manifest.json       PWA install manifest
sw.js               Service Worker (cache-first)
css/styles.css      OLED dark theme, controls, animations
css/fonts.css       @font-face for the bundled fonts
js/version.js       App version
js/app.js           Controller: state, UI binding, projection, PWA
js/i18n.js          English / Spanish strings
js/led-engine.js    Sign renderer: styles, letter effects, scrolling, particles
js/light-modes.js   Lightstick (Tap Tempo, text) and Photo light
js/fonts.js         Font catalog
js/storage.js       localStorage: settings, history, favorites, palettes
assets/icons/       PWA icons (generated by tools/make-icons.py)
assets/fonts/       Web fonts (SIL OFL 1.1, see OFL-LICENSES.txt)
assets/qr-app.svg   QR code for the About screen
docs/               Banner, screenshots and the original spec (SPECS.md, Spanish)
tools/              Icon, banner and screenshot generators
```

## Compatibility and known limits

- **iPhone (Safari):** there is no Fullscreen API on iPhone; add the app to the Home Screen to use it without browser bars. Wake Lock is available from iOS 16.4 (reliable in installed apps from iOS 18.4).
- **Brightness:** a web page cannot raise the phone's brightness; Photo light mode reminds you to do it.
- **Emojis** are drawn with the system emoji font, so they look different on iOS, Android and Windows.

## License

Code: [MIT](LICENSE). Bundled fonts: [SIL Open Font License 1.1](assets/fonts/OFL-LICENSES.txt).
