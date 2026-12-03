"""Genera docs/banner.png y las capturas de docs/screenshots/ con Playwright.

Uso:
    pip install playwright
    python tools/screenshots.py            # usa Chromium de Playwright
    BROWSER_CHANNEL=msedge python tools/screenshots.py   # o el Edge/Chrome instalado
"""
import functools
import http.server
import os
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "docs" / "screenshots"
PORT = 8799
BASE = f"http://localhost:{PORT}/"
PHONE = {"width": 390, "height": 844}
LAND = {"width": 844, "height": 390}


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    SHOTS.mkdir(parents=True, exist_ok=True)
    httpd = serve()
    errors = []
    with sync_playwright() as p:
        channel = os.environ.get("BROWSER_CHANNEL")
        browser = p.chromium.launch(**({"channel": channel} if channel else {}))

        # Banner 1280x640
        page = browser.new_page(viewport={"width": 1280, "height": 640})
        page.goto(BASE + "tools/banner.html")
        time.sleep(2.5)
        page.locator("#banner").screenshot(path=str(ROOT / "docs" / "banner.png"))
        page.close()

        ctx = browser.new_context(viewport=PHONE, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))
        shot = lambda name: pg.screenshot(path=str(SHOTS / f"{name}.png"))

        pg.goto(BASE, wait_until="commit")
        time.sleep(0.7)
        shot("splash")
        time.sleep(1.5)
        shot("editor-cartel")

        def project(fav_index, name, wait=2.2):
            pg.set_viewport_size(PHONE)
            pg.click(".seg-modes [data-value='led']")
            pg.locator("#fav-list .saved-main").nth(fav_index).click()
            pg.set_viewport_size(LAND)
            pg.click("#project-btn")
            time.sleep(wait)
            pg.evaluate("document.getElementById('stage-ui').classList.remove('visible','with-tip')")
            time.sleep(0.4)
            shot(name)
            pg.keyboard.press("Escape")
            time.sleep(0.3)

        project(0, "proyeccion-panel-led", wait=3.0)
        project(1, "proyeccion-matriz")
        project(3, "proyeccion-ascii")

        pg.set_viewport_size(PHONE)
        pg.click(".seg-modes [data-value='stick']")
        pg.evaluate("window.scrollTo(0,0)")
        time.sleep(0.6)
        shot("editor-lightstick")
        pg.click(".seg-modes [data-value='photo']")
        pg.evaluate("window.scrollTo(0,0)")
        time.sleep(0.4)
        shot("editor-luz-foto")
        browser.close()
    httpd.shutdown()
    print("Capturas en", SHOTS, "| errores:", errors or "ninguno")


if __name__ == "__main__":
    main()
