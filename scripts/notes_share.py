"""Typeset the update date as a static, center-crop-safe Notes card."""
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.teePen import TeePen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
from resvg_py import svg_to_bytes

WIDTH, HEIGHT = 1200, 630
PADDING = 47  # Inside the central 630 × 630 square, including the outline.
GAP = 19
STROKE = 4.5


def image_path(updated):
    return 'notes/share/' + updated.replace('-', '') + '.png'


def digit_row(font, digits):
    glyphs = font.getGlyphSet()
    cmap = font.getBestCmap()
    bounds, path = BoundsPen(glyphs), SVGPathPen(glyphs)
    pen = TeePen(bounds, path)
    x = 0
    for digit in digits:
        glyph = glyphs[cmap[ord(digit)]]
        glyph.draw(TransformPen(pen, (1, 0, 0, 1, x, 0)))
        x += glyph.width - .09 * font['head'].unitsPerEm  # Match .article-number.
    return path.getCommands(), bounds.bounds


def render_date(font, updated):
    digits = updated.replace('-', '')
    rows = [digit_row(font, digits[:4]), digit_row(font, digits[4:])]
    # Use the ink bounds, not advance widths. In particular, "1" is very narrow.
    width = max(right - left for _, (left, _, right, _) in rows)
    height = sum(top - bottom for _, (_, bottom, _, top) in rows)
    available = HEIGHT - 2 * PADDING - STROKE
    scale = min(available / width, (available - GAP) / height)
    y = (HEIGHT - height * scale - GAP) / 2
    paths = []
    for path, (left, bottom, right, top) in rows:
        x = (WIDTH - (left + right) * scale) / 2
        paths.append(f'<path transform="translate({x} {y + top * scale}) scale({scale} {-scale})" '
                     f'd="{path}"/>')
        y += (top - bottom) * scale + GAP
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{HEIGHT}" '
           f'fill="#c6ee55" stroke="#111" stroke-width="{STROKE / scale}">'
           + ''.join(paths) + '</svg>')
    return svg_to_bytes(svg_string=svg, background='white', skip_system_fonts=True)


def date_images(root, dates):
    if not dates:
        return {}
    # The bundled font defaults to Bricolage Grotesque 96pt ExtraBold (800).
    with TTFont(root / 'assets/fonts/bricolage-latin.woff2') as font:
        # Merge contours within each digit (notably 4 and 8), never between digits.
        cmap = font.getBestCmap()
        removeOverlaps(font, [cmap[ord(c)] for c in '0123456789'])
        return {image_path(day): render_date(font, day) for day in sorted(dates)}
