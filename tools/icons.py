"""Rasterize Google's Material Symbols Rounded 'landscape' on a sunset tile."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

assets = Path(__file__).resolve().parents[1] / 'assets'
side = 1024
icon = Image.new('RGBA', (side, side))
draw = ImageDraw.Draw(icon)
for y in range(side):
    t = y / (side - 1)
    color = tuple(round(a * (1 - t) + b * t) for a, b in zip((165, 103, 221), (80, 46, 158)))
    draw.line((0, y, side, y), fill=color)
mask = Image.new('L', icon.size)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, side - 1, side - 1), radius=258, fill=255)
icon.putalpha(mask)
draw.ellipse((208, 192, 392, 376), fill='#ffda9e')
font = ImageFont.truetype(str(assets / 'symbols.ttf'), 944)
draw.text((40, 992), '\ue3f7', font=font, anchor='ls', fill='white')
for size in (16, 32, 48, 128):
    icon.resize((size, size), Image.Resampling.LANCZOS).save(assets / f'icon{size}.png')
