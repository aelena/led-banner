# Changelog

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versioned with [SemVer](https://semver.org/).
The version lives in `js/version.js` (shown on the splash screen, header, footer and About screen, and used to name the Service Worker cache).

## [0.3.1] - 2026-12-05

### Added
- Visit statistics with GoatCounter: no cookies and no personal data, so no consent banner. Only page views are counted; nothing typed in the app is sent.

## [0.3.0] - 2026-12-03

### Added
- **Multi-line text**: press Enter in the message box to start a new line. Each line is centered and the block is sized to fill the screen; in marquee mode the lines scroll together.
- **Automatic wrapping in Fixed mode**: a long message without line breaks is split into 2 or 3 balanced lines when that makes the letters bigger.
- **Two-line text in Lightstick mode** (the text box now accepts Enter).

### Changed
- *Fixed* is now the first option under Motion. *Auto* keeps text fixed (wrapping it if needed) as long as the letters stay big, and only switches to a marquee for very long messages.
- Enter no longer starts the projection from the message box; use Ctrl/Cmd+Enter or the Project button.
- The "We're here" example favorite now uses two lines.

## [0.2.0] - 2026-12-03

### Added
- **Bilingual app (English / Spanish)**: detected from the browser language, switchable from the header (ES | EN) and remembered.
- **Fonts**: 10 typefaces to choose from (Block, Anton, Bebas, Bungee, Orbitron, Rounded, Pacifico, Monoton, Pixel, System). The web fonts are bundled (SIL OFL 1.1) so they work offline.
- **New styles**: *Pixel* (square LEDs, retro scoreboard) and *Neon* (glowing tubes on a dark wall, with the occasional flicker). Style buttons now show a small preview.
- **Letter effects**: None, Neon glow, Outline, 3D shadow, Gradient, Rainbow, Wave, Glitch and Heartbeat. They work with every style.
- **Palette editor**: save your own palettes with a name, delete them (with undo). Palettes are shared between the Lightstick and the Gradient effect.
- **Text in Lightstick mode**, with its own color, font, effect and scrolling, pulsing with the beat.
- **About screen** with a QR code for https://aelena.com/led-banner/, Share and Copy link buttons, and license links.

### Changed
- The app is now called **LED Banner** (same name in both languages).
- Order in the sign editor: text → style → font → effect → emojis.
- The glow around letters is no longer on by default; it is now the optional *Neon glow* effect.
- README in English, new banner ("PLAY IT AGAIN 🔥") and screenshots.

## [0.1.0] - 2026-12-03

### Added
- **LED sign** with four styles: *LED panel* (dot grid background, giant glowing text/emoji with particles), *Matrix* (real dot-matrix sampling, adjustable density), *Sharp* and *ASCII* (█▓▒░ blocks or classic ASCII art, green/amber/white phosphor and scanlines).
- Auto / Fixed (fit to screen) / Marquee motion, 0–5x speed and direction.
- Effects: neon, blink with adjustable rate, mirror; particles (hearts, sparkles, fire, party, music, confetti or the message's own emojis).
- Quick emoji picker by category.
- Automatic history (last 20) and favorites that restore text and settings in one tap.
- **Lightstick**: built-in and editable palettes, fade / hard cut / flash / pulse / rainbow transitions, Tap Tempo (also while projecting) and a center symbol that beats with the music.
- **Photo light**: color temperature presets (6500K, 4500K, 2700K, 1900K, sunset…), Kelvin control, free HSL/HEX color and intensity.
- Full-screen projection with Wake Lock, Fullscreen API (with `100dvh` fallback), controls that appear on tap and hide after 3 s; Android's back button closes the projection.
- Installable PWA with cache-first Service Worker (works in airplane mode), new-version notice, splash screen with version.
- MIT License, banner and screenshots in `docs/` (regenerated with `tools/screenshots.py`).
