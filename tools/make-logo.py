"""Builds the ShineOps logo files from the owner's skyline-badge logo.

    assets/img/logo.svg           badge + "SHINE" in Ink + "OPS" in Shine Blue, for light backgrounds
    assets/img/logo-reversed.svg  white badge with blue buildings, all-white wordmark, for dark or blue
    assets/img/favicon.svg        badge only, simplified for small sizes

The wordmark is set in Archivo and converted to outlines, so the logo renders the
same inside an <img> tag, where web fonts never load.

    python3 -m venv .venv && .venv/bin/pip install fonttools uharfbuzz
    curl -L -o Archivo.ttf "https://github.com/google/fonts/raw/main/ofl/archivo/Archivo%5Bwdth%2Cwght%5D.ttf"
    .venv/bin/python tools/make-logo.py Archivo.ttf
"""

import sys
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent

SHINE_BLUE = "#1636A0"
SPARKLE_GREEN = "#5DB83A"
INK = "#111318"
WHITE = "#FFFFFF"

# Badge geometry: a circle of radius 50 centred on (50, 50), measured off the owner's board.
BUILDINGS = [  # x, top, width; all stand on the ground line at y = 81
    (22.4, 44.8, 17.3),
    (42.1, 25.9, 19.3),
    (63.8, 37.9, 14.8),
]
GROUND = (15.5, 81, 69, 2.8)  # x, y, width, height
WINDOWS = [  # x, y, width, height
    *[(x, y, 4.2, 5.2) for y in (50.0, 59.7) for x in (25.35, 32.55)],
    *[(x, y, 4.2, 5.2) for y in (30.9, 41.2, 51.5, 61.8) for x in (45.7, 53.6)],
    *[(x, y, 3.6, 5.2) for y in (42.9, 52.6) for x in (66.3, 72.5)],
]
LIT_WINDOW = (53.6, 41.2, 4.2, 5.2)
SPARKLE_CENTRE = (75.9, 20.7)
SPARKLE_SIZE = 10.2


def sparkle(cx: float, cy: float, r: float) -> str:
    k = r * 0.22
    return (
        f"M{cx} {cy - r} C{cx + k} {cy - k} {cx + k} {cy - k} {cx + r} {cy} "
        f"C{cx + k} {cy + k} {cx + k} {cy + k} {cx} {cy + r} "
        f"C{cx - k} {cy + k} {cx - k} {cy + k} {cx - r} {cy} "
        f"C{cx - k} {cy - k} {cx - k} {cy - k} {cx} {cy - r} Z"
    )


def rects(items, fill: str) -> str:
    return "".join(
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}"/>' for x, y, w, h in items
    )


def badge(disc: str, building: str, window: str, grid: bool = True) -> str:
    gx, gy, gw, gh = GROUND
    towers = "".join(
        f'<rect x="{x}" y="{top}" width="{w}" height="{gy - top + 0.4}" fill="{building}"/>'
        for x, top, w in BUILDINGS
    )
    windows = rects(WINDOWS, window) if grid else ""
    return (
        f'<circle cx="50" cy="50" r="50" fill="{disc}"/>'
        f"{towers}{windows}{rects([LIT_WINDOW], SPARKLE_GREEN)}"
        f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" rx="{gh / 2}" fill="{building}"/>'
        f'<path d="{sparkle(*SPARKLE_CENTRE, SPARKLE_SIZE)}" fill="{SPARKLE_GREEN}"/>'
    )


class Setter:
    """Shapes a string with HarfBuzz and draws it as outlines at a given cap height."""

    def __init__(self, font_path: Path, axes: dict[str, float]):
        face = hb.Face(hb.Blob.from_file_path(str(font_path)))
        self.hb_font = hb.Font(face)
        self.hb_font.set_variations(axes)
        self.tt = instantiateVariableFont(TTFont(font_path), axes)
        self.glyphs = self.tt.getGlyphSet()
        self.order = self.tt.getGlyphOrder()
        self.cap = self.tt["OS/2"].sCapHeight
        self.upem = self.tt["head"].unitsPerEm

    def run(self, text: str, x: float, baseline: float, cap: float, tracking: float = 0.0):
        """Returns (svg path data, advance width) for text whose capitals stand `cap` units tall."""
        buf = hb.Buffer()
        buf.add_str(text)
        buf.guess_segment_properties()
        hb.shape(self.hb_font, buf, {"kern": True})
        scale = cap / self.cap
        pen = SVGPathPen(self.glyphs)
        pos_x = 0.0
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
            transform = (scale, 0, 0, -scale, x + pos_x * scale, baseline)
            self.glyphs[self.order[info.codepoint]].draw(TransformPen(pen, transform))
            pos_x += pos.x_advance + tracking * self.upem
        width = (pos_x - tracking * self.upem) * scale
        return pen.getCommands(), width


def lockup(font_path: Path):
    """Horizontal lockup laid out like the owner's 'on brand blue' version."""
    heavy = Setter(font_path, {"wdth": 112, "wght": 900})
    tag = Setter(font_path, {"wdth": 112, "wght": 700})
    x0 = 100 + 25.3
    shine, shine_w = heavy.run("SHINE", x0, 56.9, 39.7)
    space = 0.30 * 39.7  # the word space on the board is about a third of the cap height
    ops, ops_w = heavy.run("OPS", x0 + shine_w + space, 56.9, 39.7)
    word_w = shine_w + space + ops_w
    tagline, tag_w = tag.run("WINDOW CLEANING", x0 + 1, 85.6, 12.3, tracking=0.0)
    # Spread the tagline to 70% of the wordmark width, as on the board.
    letters = len("WINDOW CLEANING")
    tracking = (0.70 * word_w - tag_w) / (letters - 1) / (12.3 / tag.cap) / tag.upem
    tagline, tag_w = tag.run("WINDOW CLEANING", x0 + 1, 85.6, 12.3, tracking=tracking)
    width = round(x0 + word_w + 2, 1)
    return shine, ops, tagline, width


def svg(width: float, height: float, body: str, title: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" '
        f'width="{width * 2:.0f}" height="{height * 2:.0f}" role="img" aria-label="{title}">\n'
        f"  <title>{title}</title>\n  {body}\n</svg>\n"
    )


def main() -> None:
    shine, ops, tagline, width = lockup(Path(sys.argv[1]))
    title = "ShineOps Window Cleaning"

    light = (
        badge(SHINE_BLUE, WHITE, SHINE_BLUE)
        + f'<path fill="{INK}" d="{shine}"/><path fill="{SHINE_BLUE}" d="{ops}"/>'
        + f'<path fill="{INK}" opacity="0.78" d="{tagline}"/>'
    )
    dark = (
        badge(WHITE, SHINE_BLUE, WHITE)
        + f'<path fill="{WHITE}" d="{shine}"/><path fill="{WHITE}" d="{ops}"/>'
        + f'<path fill="{WHITE}" d="{tagline}"/>'
    )
    favicon = badge(SHINE_BLUE, WHITE, SHINE_BLUE, grid=False)

    img = ROOT / "assets/img"
    (img / "logo.svg").write_text(svg(width, 100, light, title))
    (img / "logo-reversed.svg").write_text(svg(width, 100, dark, title))
    (img / "favicon.svg").write_text(svg(100, 100, favicon, "ShineOps"))
    print(f"lockups {width} x 100, favicon 100 x 100")


if __name__ == "__main__":
    main()
