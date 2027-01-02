"""
The pictures an iPhone shows while it opens Pivot Mail from the Home Screen (web/public/launch/): the ground of the theme and the empty
sheet, exactly where the app draws them (web/index.html, 66 px under the strip with the clock). Flat colours, 2 to 5 KB each.
  python3 audit/tools/launch.py        (a new iPhone: add its size in points, its scale and the height of the strip)
"""
import os
from PIL import Image, ImageDraw
OUT = os.path.join(os.path.dirname(__file__), '../../web/public/launch')
PHONES = [(320, 568, 2, 20), (375, 667, 2, 20), (414, 736, 3, 20), (375, 812, 3, 47), (414, 896, 2, 48), (414, 896, 3, 44), (390, 844, 3, 47), (428, 926, 3, 47), (393, 852, 3, 59), (430, 932, 3, 59), (402, 874, 3, 62), (440, 956, 3, 62), (420, 912, 3, 68)]
GROUNDS = {'pearl-light': '#e4e9f0', 'pearl-dark': '#222a37', 'night-light': '#0b0c24', 'night-dark': '#0b0c24', 'graphite-light': '#0d0e10', 'graphite-dark': '#0d0e10', 'emerald-light': '#04201c', 'emerald-dark': '#04201c'}
os.makedirs(OUT, exist_ok=True)
for w, h, k, top in PHONES:
    for name, ground in GROUNDS.items():
        i = Image.new('RGB', (w * k, h * k), ground)
        r = 20 * k
        corner = Image.new('L', (r * 4, r * 4), 0)
        ImageDraw.Draw(corner).ellipse((0, 0, r * 8, r * 8), fill=255)
        corner = corner.resize((r, r), Image.LANCZOS)
        sheet = '#19191c' if name.endswith('dark') else '#ffffff'
        y = (top + 66) * k
        d = ImageDraw.Draw(i)
        d.rectangle((r, y, w * k - r - 1, h * k), fill=sheet)
        d.rectangle((0, y + r, w * k, h * k), fill=sheet)
        i.paste(Image.new('RGB', (r, r), sheet), (0, y), corner)
        i.paste(Image.new('RGB', (r, r), sheet), (w * k - r, y), corner.transpose(Image.FLIP_LEFT_RIGHT))
        i.quantize(32).save(f'{OUT}/{w}x{h}-{k}-{name}.png', optimize=True)
