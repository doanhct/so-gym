"""Sinh icon PNG (180/192/512 + maskable) và SVG cho Sổ Gym. Chạy: python3 tools/make_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent / "icons"
ROOT.mkdir(exist_ok=True)

BG_TOP = (24, 26, 31)
BG_BOTTOM = (9, 9, 11)
LIME = (244, 244, 246)
LIME_DARK = (161, 161, 170)

# Hình quả tạ trên lưới 512 (x, y, w, h, bán kính bo góc)
SHAPES = [
    ("bar", 140, 243, 232, 26, 8),
    ("plate", 124, 168, 40, 176, 12),
    ("plate", 348, 168, 40, 176, 12),
    ("plate2", 82, 200, 34, 112, 10),
    ("plate2", 396, 200, 34, 112, 10),
    ("cap", 56, 238, 26, 36, 6),
    ("cap", 430, 238, 26, 36, 6),
]
COLORS = {"bar": LIME_DARK, "plate": LIME, "plate2": LIME, "cap": LIME_DARK}


def render(size: int, scale: float, path: Path) -> None:
    ss = 4  # supersampling để viền mịn
    S = size * ss
    img = Image.new("RGB", (S, S), BG_BOTTOM)
    d = ImageDraw.Draw(img)
    for y in range(S):  # nền gradient dọc
        t = y / (S - 1)
        c = tuple(round(BG_TOP[i] + (BG_BOTTOM[i] - BG_TOP[i]) * t) for i in range(3))
        d.line([(0, y), (S, y)], fill=c)
    k = S / 512
    for kind, x, y, w, h, r in SHAPES:
        cx, cy = 256, 256
        x0 = cx + (x - cx) * scale
        y0 = cy + (y - cy) * scale
        x1 = cx + (x + w - cx) * scale
        y1 = cy + (y + h - cy) * scale
        d.rounded_rectangle([x0 * k, y0 * k, x1 * k, y1 * k], radius=r * scale * k, fill=COLORS[kind])
    img = img.resize((size, size), Image.LANCZOS)
    img.save(path, optimize=True)
    print("wrote", path)


def svg(scale: float) -> str:
    hexc = lambda c: "#%02x%02x%02x" % c
    rects = []
    for kind, x, y, w, h, r in SHAPES:
        rects.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{hexc(COLORS[kind])}"/>'
        )
    t = 256 * (1 - scale)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="{hexc(BG_TOP)}"/><stop offset="1" stop-color="{hexc(BG_BOTTOM)}"/>
  </linearGradient></defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <g transform="translate({t:.1f} {t:.1f}) scale({scale})">
    {''.join(rects)}
  </g>
</svg>
"""


if __name__ == "__main__":
    render(180, 0.86, ROOT / "icon-180.png")  # apple-touch-icon (iOS tự bo góc)
    render(192, 0.86, ROOT / "icon-192.png")
    render(512, 0.86, ROOT / "icon-512.png")
    render(512, 0.74, ROOT / "icon-maskable-512.png")  # nằm trong vùng an toàn 80%
    (ROOT / "icon.svg").write_text(svg(0.86), encoding="utf-8")
    print("wrote", ROOT / "icon.svg")
