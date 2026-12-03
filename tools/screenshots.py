"""Renders docs/banner.png and the docs/screenshots/*.png images with Playwright.

Usage:
    pip install playwright
    python tools/screenshots.py                          # Playwright's Chromium
    BROWSER_CHANNEL=msedge python tools/screenshots.py   # or an installed Edge/Chrome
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


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    SHOTS.mkdir(parents=True, exist_ok=True)
    for old in SHOTS.glob("*.png"):
        old.unlink()
    httpd = serve()
    errors = []
    with sync_playwright() as p:
        channel = os.environ.get("BROWSER_CHANNEL")
        browser = p.chromium.launch(**({"channel": channel} if channel else {}))

        # Banner 1280x640
        page = browser.new_page(viewport={"width": 1280, "height": 640})
        page.goto(BASE + "tools/banner.html")
        time.sleep(3)
        page.locator("#banner").screenshot(path=str(ROOT / "docs" / "banner.png"))
        page.close()

        ctx = browser.new_context(viewport=PHONE, device_scale_factor=2, is_mobile=True, has_touch=True, locale="en-US")
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))
        shot = lambda name: pg.screenshot(path=str(SHOTS / f"{name}.png"))
        hide_ui = "document.getElementById('stage-ui').classList.remove('visible','with-tip')"

        pg.goto(BASE, wait_until="commit")
        time.sleep(0.7)
        shot("splash")
        time.sleep(1.5)

        def project(fav_index, name, wait=2.2):
            pg.set_viewport_size(PHONE)
            pg.click(".seg-modes [data-value='led']")
            pg.locator("#fav-list .saved-main").nth(fav_index).click()
            pg.set_viewport_size(LAND)
            pg.click("#project-btn")
            time.sleep(wait)
            pg.evaluate(hide_ui)
            time.sleep(0.4)
            shot(name)
            pg.keyboard.press("Escape")
            time.sleep(0.3)

        # Favorites seeded for English: 0 PLAY IT AGAIN (neon), 1 heart (panel),
        # 2 PLAY OUR SONG (matrix), 3 WE'RE / HERE (sharp, two lines), 4 2 BEERS (ascii)
        project(0, "stage-neon", wait=2.5)
        project(1, "stage-panel", wait=3.0)
        project(2, "stage-matrix")
        project(3, "stage-two-lines")
        project(4, "stage-ascii")

        pg.set_viewport_size(PHONE)
        pg.click(".seg-modes [data-value='led']")
        pg.locator("#fav-list .saved-main").nth(0).click()
        pg.evaluate("window.scrollTo(0,0)")
        time.sleep(0.8)
        shot("editor-sign")

        pg.click(".seg-modes [data-value='stick']")
        pg.fill("#stick-text", "ENCORE! 🔥")
        pg.locator(".seg[data-bind='stick.font'] [data-value='bungee']").click()
        pg.locator(".palette-ui[data-palette='stick.palette'] .palette-chip").nth(2).click()
        pg.evaluate("window.scrollTo(0,0)")
        time.sleep(0.8)
        shot("editor-lightstick")

        pg.click(".seg-modes [data-value='photo']")
        pg.evaluate("window.scrollTo(0,0)")
        time.sleep(0.4)
        shot("editor-photo")

        pg.click("#about-btn")
        time.sleep(0.5)
        shot("about-qr")
        browser.close()
    httpd.shutdown()
    print("Screenshots in", SHOTS, "| errors:", errors or "none")


if __name__ == "__main__":
    main()
