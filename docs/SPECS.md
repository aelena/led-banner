# Especificaciones Técnicas: Letrero LED & Lightstick PWA

## 1. Visión General del Proyecto
Aplicación Web Progresiva (PWA) ligera, rápida y 100% estática diseñada para desplegarse en **GitHub Pages**. Permite usar la pantalla completa del smartphone en conciertos, discotecas, eventos deportivos o sesiones de fotos como cartel LED, varita de luz (lightstick) o panel de iluminación.

* **Arquitectura:** Single Page Application (SPA) estática (Vanilla HTML5, CSS3, ES6+ JavaScript o Vite sin dependencias pesadas de backend).
* **Almacenamiento:** 100% local mediante `localStorage` / `IndexedDB`.
* **Despliegue:** GitHub Pages (rutas relativas `./` para compatibilidad con subdirectorios de repositorio).

---

## 2. Requisitos de PWA y Hardware (Móvil)
* **`manifest.json`:**
  * `display`: `"standalone"` o `"fullscreen"` (para ocultar la barra de navegación del navegador al abrir desde la pantalla de inicio).
  * `orientation`: `"any"` (permitir rotación libre entre vertical y horizontal).
  * Iconos en resoluciones estándar (192x192, 512x512) y `apple-touch-icon` para iOS.
* **Service Worker (`sw.js`):**
  * Estrategia *Cache-First* para todos los assets estáticos (HTML, CSS, JS, fuentes, iconos). Garantiza que la app abra instantáneamente en discotecas o conciertos sin cobertura móvil.
* **Screen Wake Lock API:**
  * Implementar `navigator.wakeLock.request('screen')` mientras la pantalla de proyección esté activa para evitar que el teléfono se bloquee o atenúe el brillo automáticamente.
* **Fullscreen API:**
  * Botón para forzar pantalla completa nativa (`document.documentElement.requestFullscreen()`) en navegadores compatibles (Android Chrome/Firefox), con fallback CSS (`100dvh` / `100dvw`) para iOS Safari.

---

## 3. Modos de Funcionamiento (Core Features)

### Modo A: Letrero LED / Cartel de Texto
Pantalla principal de proyección de texto gigante.
* **Entrada de texto:** Input rápido con soporte para mensajes largos.
* **Comportamiento del texto (Scroll y Ajuste):**
  * *Modo Estático (Auto-fit):* Para textos cortos (1-15 caracteres). Ajusta dinámicamente el `font-size` para ocupar el máximo alto/ancho posible de la pantalla.
  * *Modo Marquesina (Scroll):* Para mensajes largos. Desplazamiento horizontal continuo de derecha a izquierda (estilo teletipo).
  * *Control de velocidad:* Slider de velocidad de scroll (0x detenido hasta 5x muy rápido) y dirección (izquierda/derecha).
* **Estilos Visuales (Renderizado):**
  * *Estándar (Nítido):* Tipografía sans-serif ultra gruesa (ej. Impact, Inter Black).
  * *Matriz LED (Dot-Matrix):* Efecto de rejilla de bombillas LED circulares o cuadradas sobre el texto y fondo (implementable vía Canvas 2D o máscara CSS `radial-gradient` de alto rendimiento).
  * *Modo ASCII / Retro Terminal:* Tipografía monoespaciada estilo arte ASCII / bloque de caracteres (`█ ▓ ▒ ░`) con efecto fósforo verde/ámbar o blanco sobre negro.
* **Efectos de Animación:**
  * Parpadeo / Estroboscópico (velocidad ajustable, con advertencia de fotosensibilidad opcional).
  * Efecto Neón (text-shadow multicapa con brillo intenso).
  * Espejo (invertir horizontalmente para reflejar en cristales o selfies).

### Modo B: Varita de Luz (Lightstick / Concierto)
Convierte el teléfono en una barra de animación rítmica.
* **Colores sólidos y degradados animables:** Transición suave (fade) o corte seco (strobe) entre una paleta seleccionada (ej. colores de un artista o equipo).
* **Control de ritmo (BPM / Tap Tempo):** Botón "Tap" para que el usuario marque el ritmo de la música con el dedo y el parpadeo/cambio de color se sincronice con el beat.
* **Símbolo central opcional:** Posibilidad de mostrar un icono gigante en el centro mientras cambia el fondo (ej. corazón, estrella, rayo, fuego).

### Modo C: Panel de Luz para Fotos (Softbox / Ring Light)
Diseñado para iluminar rostros o escenas en lugares oscuros al hacer fotos con otro móvil.
* **Pantalla 100% limpia:** Sin texto ni iconos, ocupando cada píxel útil.
* **Presets de temperatura de color:** Luz fría (6500K), Luz neutra (4500K), Luz cálida / Golden Hour (2700K), Atardecer (naranja/rosa suave).
* **Selector de color libre (Color Picker):** Rueda cromática completa (HSL/HEX) para iluminación creativa (cyberpunk, neón azul/magenta, rojo, etc.).
* **Aviso de brillo:** Recordatorio visual sutil en la UI de configuración para subir el brillo físico del teléfono al 100%.

---

## 4. Herramientas de Productividad y UX

### Selector Rápido de Emojis
Barra de acceso directo integrada justo encima o debajo del campo de texto (sin tener que abrir el teclado de emojis del sistema) con pestañas o categorías rápidas:
* **Fiesta / Concierto:** 🔥, 🎉, 🪩, 🎶, 🎤, 🎸, 💃, 🕺, 🙌, 👏
* **Reacciones / Amor:** ❤️, 💖, 😍, 🥺, 😭, 🤩, 🫶, ✨, ⭐, ⚡
* **Bebidas / Social:** 🍻, 🥂, 🍹, 🥃, 🍾, 🍕, 🍔, 🚕, 📍, 🆘
* **Flechas / Señales:** ⬅️, ➡️, ⬆️, ⬇️, ⚠️, 🚫, ✅, ❓

### Histórico y Favoritos (Banners Guardados)
* **Guardado automático:** Cada mensaje proyectado se guarda en el historial reciente (últimos 20) en `localStorage`.
* **Presets / Favoritos:** Posibilidad de marcar con estrella un banner para fijarlo arriba (ej. *"¡Toca esta canción!"*, *"¡Aquí estamos!"*, *"2 cervezas por favor"*).
* **Reutilización en 1 toque:** Al pulsar un banner guardado, se carga tanto el texto como su configuración exacta (colores, velocidad, modo LED/ASCII).
* **Gestión:** Botón para borrar elementos individuales o limpiar el historial.

---

## 5. Diseño de Interfaz (UI/UX)
* **Tema Oscuro Nativo (OLED Black `#000000`):** Vital para no deslumbrar al usuario mientras configura el mensaje en entornos oscuros y ahorrar batería.
* **Controles Táctiles Grandes:** Botones con área mínima de `48x48px` para facilitar su uso en movimiento o con poca visibilidad.
* **Flujo de Pantallas:**
  1. **Vista de Configuración (Editor):** Selector superior de modo (`Cartel LED` | `Lightstick` | `Luz Foto`), vista previa en vivo en la parte superior, controles de texto/color/velocidad en el centro y barra de historial/favoritos abajo. Botón flotante gigante **"PROYECTAR"**.
  2. **Vista de Proyección (Full Screen):** Ocupa el 100% de la pantalla. Todos los controles desaparecen.
  3. **Gesto de salida seguro:** Para evitar salir por accidente al agitar el móvil en un concierto, mostrar un botón semitransparente de "Cerrar (X)" solo al tocar la pantalla (se oculta automáticamente tras 3 segundos de inactividad) o requerir doble toque / mantener pulsado 1 segundo.

---

## 6. Estructura de Archivos Recomendada (GitHub Pages Ready)
```text
/
├── index.html          # Estructura principal y meta tags PWA
├── manifest.json       # Configuración de instalación PWA
├── sw.js               # Service Worker para soporte offline
├── css/
│   └── styles.css      # Estilos, variables de tema oscuro y animaciones CSS
├── js/
│   ├── app.js          # Controlador principal y gestión de vistas
│   ├── led-engine.js   # Lógica de renderizado (Texto, Matriz LED, ASCII y Scroll)
│   ├── light-modes.js  # Lógica de Lightstick (Tap Tempo) y Panel de Luz
│   └── storage.js      # Gestión de localStorage (Historial y Favoritos)
└── assets/
    └── icons/          # Iconos PWA (192x192, 512x512, favicon)
```

---

## 7. Criterios de Aceptación (MVP)
- [ ] Funciona correctamente al abrirse desde `https://<usuario>.github.io/<repo>/`.
- [ ] Se puede instalar en iOS (Safari -> Compartir -> Añadir a pantalla de inicio) y Android (Chrome -> Instalar aplicación).
- [ ] Funciona en modo avión una vez cargada la primera vez.
- [ ] El texto largo hace scroll fluido a 60fps sin saltos.
- [ ] El móvil no apaga la pantalla mientras está en modo proyección.
- [ ] Los mensajes y configuraciones persisten tras cerrar completamente la app.

---

## 8. Ampliaciones (v0.1.0)
* **Estilo "Panel LED"** — referencia visual: rejilla de LEDs apagados sobre negro, emoji/texto gigante con halo y partículas flotando (p. ej. corazones subiendo). Partículas seleccionables: corazones, brillos, fuego, fiesta, música, confeti o *Auto* (usa los emojis del propio mensaje).
* **Splash screen con versionado:** logo, nombre, versión (`js/version.js`) y licencia al arrancar; la versión también aparece en la cabecera y el pie. Aviso "Nueva versión disponible · Actualizar" cuando el Service Worker detecta una versión nueva.
* **Licencia MIT.**
