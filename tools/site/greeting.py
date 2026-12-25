# The plain letters that stand on the home page until the dust has written its "hi, i'm mark": writes --greeting in
# home.css. The outlines are the site's own font, their places those of greeting() in dust/shapes.js, in units of the
# room the words get (1000 wide). Run it again when one of the two changes.
#
# usage: python3 tools/site/greeting.py [onest.ttf]     (needs fontTools; without the .ttf, which
#        woff2_decompress makes from fonts/onest-latin.woff2, it also needs brotli)
import re
import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
SPACING, EDGE = -14, 10  # word() in dust/shapes.js: "800 300px Onest", its letterSpacing and the edge round it
KERN = {'i’': 6}  # what the font moves two letters apart by, in px
FINE = 2  # steps to a unit

font = instantiateVariableFont(TTFont(sys.argv[1] if sys.argv[1:] else ROOT / 'fonts/onest-latin.woff2'), {'wght': 800})
glyphs, names, em = font.getGlyphSet(), font.getBestCmap(), 300 / font['head'].unitsPerEm


def word(text, wide):
    """its letters, how big they are drawn, where the first one starts, and how high it is above and below its line"""
    x, letters, box = 0, [], BoundsPen(glyphs)
    for c, after in zip(text, text[1:] + ' '):
        put = (em, 0, 0, -em, x, 0)
        letters.append((glyphs[names[ord(c)]], put))
        letters[-1][0].draw(TransformPen(box, put))
        x += letters[-1][0].width * em + SPACING + KERN.get(c + after, 0)
    left, top, right, foot = box.bounds
    k = wide / (right - left + 2 * EDGE)
    return letters, k, (EDGE - left) * k, (EDGE - top) * k, (EDGE + foot) * k


def outline(letters, k, x0, y0):
    """as the d of a path, every step but the first from the last point"""
    out, at, was = [], (0, 0), 'M'

    def step(cmd, *points):
        nonlocal at, was
        points = [(round((x0 + x * k) * FINE), round((y0 + y * k) * FINE)) for x, y in points]
        numbers = [n - at[i] for p in points for i, n in enumerate(p)]
        at = points[-1]
        if cmd == 'l':
            if not any(numbers):
                return
            cmd, numbers = ('h', numbers[:1]) if not numbers[1] else ('v', numbers[1:]) if not numbers[0] else (cmd, numbers)
        out.append(('' if cmd == was != 'm' else cmd) + ''.join((' ' if n >= 0 and (i or cmd == was) else '') + str(n) for i, n in enumerate(numbers)))
        was = cmd

    for glyph, put in letters:
        pen = DecomposingRecordingPen(glyphs)
        glyph.draw(TransformPen(pen, put))
        for name, points in pen.value:
            if name == 'moveTo':
                out.append('M' if was == 'M' else '')
                step('' if was == 'M' else 'm', *points)
                start = at
            elif name == 'lineTo':
                step('l', *points)
            elif name == 'curveTo':
                step('c', *points)
            elif name == 'qCurveTo':
                for i, p in enumerate(points[:-1]):
                    q = points[i + 1]
                    step('q', p, q if i == len(points) - 2 else ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2))
            else:
                out.append('z')
                at, was = start, 'z'
    return ''.join(out)


# as greeting(f, 'hi, i’m', 0.36) puts them, with y down and the middle of “mark” at 0
w = 930
mark, k, x, up, down = word('mark', w)
line = up - (up + down) / 2
hi, small, left, above, below = word('hi, i’m', w * 0.36)
high = (font['OS/2'].sxHeight * em + EDGE) * k + down  # the height of its x, from the lower edge
base = (up + down) / 2 - high - w * 0.012 - below
d = outline(mark, k, x - w / 2, line) + outline(hi, small, left - w / 2 + 10, base)

box = BoundsPen(glyphs)
for letters, size, x0, y0 in ((mark, k, x - w / 2, line), (hi, small, left - w / 2 + 10, base)):
    for glyph, (a, _, _, e, dx, _) in letters:
        glyph.draw(TransformPen(box, (a * size, 0, 0, e * size, x0 + dx * size, y0)))
left, _, right, _ = box.bounds
tall = 1000 / 2.3  # wordRoom() in dust/dust.js: at most 2.3 times as wide as it is high
view = ' '.join(str(round(v * FINE)) for v in (left, -tall / 2, right - left, tall))
svg = f"%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='{view}'%3E%3Cpath d='{d}'/%3E%3C/svg%3E"
css = ROOT / 'home.css'
text = css.read_text()
css.write_text(re.sub(r'(--greeting: )url\(.*?\);', lambda m: f'{m[1]}url("data:image/svg+xml,{svg}");', text))
print('ink', [round(v, 1) for v in box.bounds], 'written:', css.read_text() != text)
