from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "screenshots"
OUT = SRC / "annotated"
OUT.mkdir(exist_ok=True)

FONT = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 22)


def mark(name, points):
    im = Image.open(SRC / name).convert("RGBA")
    overlay = Image.new("RGBA", im.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for idx, (x, y) in enumerate(points, start=1):
        r = 16
        draw.ellipse((x - r, y - r, x + r, y + r), fill=(53, 126, 195, 230))
        label = str(idx)
        bbox = draw.textbbox((0, 0), label, font=FONT)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.text((x - tw / 2, y - th / 2 - 1), label, fill="white", font=FONT)
    Image.alpha_composite(im, overlay).convert("RGB").save(OUT / name)


mark("02-overview.png", [(430, 250), (430, 430), (980, 280), (1180, 95)])
mark("03-orders.png", [(360, 210), (620, 210), (1180, 280), (1320, 280)])
mark("04-order-drawer.png", [(1040, 250), (1040, 430), (1040, 560)])
mark("07-inventory-lots.png", [(1180, 300), (1280, 270)])
mark("09-issues.png", [(360, 210), (1280, 290)])
mark("10-reports.png", [(430, 280), (1100, 360)])
print("annotated screenshots written")
