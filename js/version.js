// Única fuente de verdad de la versión. La usan la splash screen, la UI y el
// Service Worker (vía importScripts) para nombrar la caché.
// Al publicar: sube APP_VERSION (SemVer) y añade la entrada en CHANGELOG.md.
self.APP_VERSION = '0.3.1';
self.APP_BUILD = '2026-12-05';
