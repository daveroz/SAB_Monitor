"""SAB Monitor's icon: a weather radar, its beam solid from the middle to the rim, in chestnut on the black of the page, the
city's avenues from the app's map behind.

    python3 scripts/icon.py [<file.png>]    writes the app's icons, or one 512 px picture of it (needs numpy, Pillow, shapely)

The Android ones go to assets/android-icons (scripts/android-setup.sh copies them into the project), the web app's to public/.
Placed on the adaptive icon's 108 dp grid, of which launchers show about the middle 72."""
import os
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

DARK, LINE = '#0B0D0D', '#1F2525'
LIGHT = [(0, '#F0D3CD'), (0.45, '#B5766F'), (1, '#5F8C8A')]  # across the mark, from the upper right to the lower left
MID, RIM = 54, 28           # its middle and its radius: a round mark stands where its box does
BEAM = (-78, -22)           # the beam's two sides, in degrees from three o'clock
GAP = 3.2                   # between the beam and the rings


def disc(r):
    return Point(MID, MID).buffer(r, quad_segs=64)


def beam(r):
    turns = np.radians(np.linspace(*BEAM, 60))
    return Polygon([(MID, MID), *zip(MID + r * np.cos(turns), MID + r * np.sin(turns))])


def mark():
    """Two rings and the beam, one solid piece from the point in the middle, which rounds off its tip, to the rim."""
    rings = unary_union([disc(RIM).difference(disc(RIM - 5.6)), disc(17.2).difference(disc(17.2 - 5.6))])
    lit = beam(RIM).buffer(-1.2).buffer(1.2, quad_segs=24)
    return unary_union([rings.difference(beam(RIM * 2).buffer(GAP, join_style=2)), lit, disc(5.4)])


MARK = mark()
PARTS = list(MARK.geoms)


def ground(n, view):
    """The dark of the page, and on it the city's avenues, crossing, thicker toward the bottom."""
    a, b = view
    y, x = np.mgrid[0:n, 0:n]
    x, y = a + (x + 0.5) / n * (b - a), a + (y + 0.5) / n * (b - a)
    u, v = (x - 18) / 72, (y - 18) / 72
    on = np.zeros((n, n))
    for at, step, most in ((x * 0.97 + y * 0.36 + 5 * np.sin(y / 72 * 3.2 + 0.4), 12.5, 2.1),
                           (y * 0.95 - x * 0.33 + 4 * np.sin(x / 72 * 3 + 1.2), 15.5, 1.7)):
        gy, gx = np.gradient(at)
        g = np.hypot(gx, gy)
        wide = np.clip(u * 0.3 + v * 0.75 + 0.05, 0, 1) * most + 0.2
        on = np.maximum(on, np.clip(wide / 2 / g - np.abs(at / step - np.round(at / step)) * step / g + 0.5, 0, 1))
    rgb = lambda c: (np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) / 255) ** 2.2
    img = (rgb(DARK) + (rgb(LINE) - rgb(DARK)) * on[..., None]) ** (1 / 2.2)
    return Image.fromarray((img * 255 + 0.5).astype(np.uint8)).convert('RGBA')


def draw(px, mark=True, back=True, view=(0, 108), shape=None):
    n, (a, b) = px * 4, view
    k = n / (b - a)
    img = ground(n, view) if back else Image.new('RGBA', (n, n), (0, 0, 0, 0))
    if mark:
        on = Image.new('L', (n, n), 0)
        d = ImageDraw.Draw(on)
        for p in PARTS:
            d.polygon([((x - a) * k, (y - a) * k) for x, y in p.exterior.coords], fill=255)
            for h in p.interiors:
                d.polygon([((x - a) * k, (y - a) * k) for x, y in h.coords], fill=0)
        l, t, r, e = MARK.bounds
        y, x = np.mgrid[0:n, 0:n]
        x, y = a + (x + 0.5) / k, a + (y + 0.5) / k
        s = np.clip((r - x) / (r - l) * 0.38 + (y - t) / (e - t) * 0.62, 0, 1)
        lit = np.dstack([np.interp(s, [q for q, _ in LIGHT], [int(c[i:i + 2], 16) for _, c in LIGHT]) for i in (1, 3, 5)])
        img.paste(Image.fromarray((lit + 0.5).astype(np.uint8)), (0, 0), on)
        if not back:                                    # its colour runs on under the clear, so its edge stays clean
            img = Image.merge('RGBA', (*Image.fromarray((lit + 0.5).astype(np.uint8)).split(), on))
    if shape is not None:
        cut = Image.new('L', (n, n), 0)
        ImageDraw.Draw(cut).rounded_rectangle([0, 0, n - 1, n - 1], radius=shape * n, fill=255)
        img.putalpha(ImageChops.multiply(img.getchannel('A'), cut))
    return img.resize((px, px), Image.LANCZOS)


SHOWN = (18, 90)


def main():
    if len(sys.argv) > 1:
        return draw(512, view=SHOWN, shape=0.22).save(sys.argv[1])
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    res, web = os.path.join(root, 'assets/android-icons'), os.path.join(root, 'public')
    for dpi, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
        put = lambda img, name: img.save(os.path.join(res, f'mipmap-{dpi}', name + '.webp'), lossless=True)
        put(draw(round(108 * k), back=False), 'ic_launcher_foreground')
        put(draw(round(108 * k), mark=False).convert('RGB'), 'ic_launcher_background')
        put(draw(round(48 * k), view=SHOWN, shape=0.22), 'ic_launcher')
        put(draw(round(48 * k), view=SHOWN, shape=0.5), 'ic_launcher_round')
    draw(512, view=SHOWN, shape=0.22).save(os.path.join(web, 'icon.png'), optimize=True)
    draw(512, view=SHOWN, shape=0.22).save(os.path.join(web, 'pwa-512x512.png'), optimize=True)
    draw(192, view=SHOWN, shape=0.22).save(os.path.join(web, 'pwa-192x192.png'), optimize=True)
    draw(512).convert('RGB').save(os.path.join(web, 'pwa-maskable-512x512.png'), optimize=True)
    draw(180, view=SHOWN).convert('RGB').save(os.path.join(web, 'apple-touch-icon.png'), optimize=True)
    draw(256, view=SHOWN, shape=0.22).save(os.path.join(web, 'favicon.ico'), sizes=[(s, s) for s in (16, 32, 48, 64, 256)])
    rings = [q.simplify(0.01) for p in PARTS for q in [p.exterior, *p.interiors]]
    path = ''.join('M' + 'L'.join(f'{x:.2f},{y:.2f}' for x, y in list(q.coords)[:-1]) + 'Z' for q in rings)
    with open(os.path.join(res, 'drawable/ic_launcher_monochrome.xml'), 'w') as f:
        f.write(f'''<?xml version="1.0" encoding="utf-8"?>
<!-- The themed icon's silhouette: the radar, drawn by scripts/icon.py -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#FFFFFFFF" android:fillType="evenOdd" android:pathData="{path}" />
</vector>
''')


if __name__ == '__main__':
    main()
