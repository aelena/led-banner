"""Genera los iconos PWA (corazón en matriz de LEDs). Requiere Pillow.

Uso:  python tools/make-icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "assets" / "icons"
HEART = [
    "..XXX...XXX..",
    ".XXXXX.XXXXX.",
    "XXXXXXXXXXXXX",
    "XXXXXXXXXXXXX",
    "XXXXXXXXXXXXX",
    ".XXXXXXXXXXX.",
    "..XXXXXXXXX..",
    "...XXXXXXX...",
    "....XXXXX....",
    ".....XXX.....",
    "......X......",
]
GRID = 17
LIT = (255, 45, 111)
HIGHLIGHT = (255, 160, 195)
UNLIT = (38, 38, 46)
BOARD = (8, 8, 11)


def render(size: int, rounded: bool, pad: float) -> Image.Image:
    s = size * 4  # supersampling
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    bg = Image.new("RGBA", (s, s), BOARD + (255,))
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.22) if rounded else 0, fill=255)
    img.paste(bg, (0, 0), mask)

    area = s * (1 - 2 * pad)
    cell = area / GRID
    off = s * pad
    r0, c0 = (GRID - len(HEART)) // 2 + 1, (GRID - len(HEART[0])) // 2
    lit = set()
    for r, row in enumerate(HEART):
        for c, ch in enumerate(row):
            if ch == "X":
                lit.add((r + r0, c + c0))

    glow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    dots = ImageDraw.Draw(img)
    rad = cell * 0.36
    for r in range(GRID):
        for c in range(GRID):
            cx, cy = off + (c + 0.5) * cell, off + (r + 0.5) * cell
            on = (r, c) in lit
            color = LIT if on else UNLIT
            if on and (r, c) in {(r0 + 1, c0 + 2), (r0 + 2, c0 + 1), (r0 + 2, c0 + 2), (r0 + 1, c0 + 3)}:
                color = HIGHLIGHT
            dots.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=color + (255,))
            if on:
                gr = cell * 0.75
                gd.ellipse([cx - gr, cy - gr, cx + gr, cy + gr], fill=LIT + (120,))
    glow = glow.filter(ImageFilter.GaussianBlur(cell * 0.9))
    out = Image.alpha_composite(img, Image.composite(glow, Image.new("RGBA", (s, s)), mask))
    return out.resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    render(192, True, 0.08).save(OUT / "icon-192.png")
    render(512, True, 0.08).save(OUT / "icon-512.png")
    # maskable: sin esquinas redondeadas y con zona segura (el SO recorta)
    render(512, False, 0.17).save(OUT / "maskable-512.png")
    # iOS no admite transparencia: fondo opaco
    render(180, False, 0.1).convert("RGB").save(OUT / "apple-touch-icon.png")
    render(32, True, 0.02).save(OUT / "favicon-32.png")
    print("Iconos generados en", OUT)


if __name__ == "__main__":
    main()
