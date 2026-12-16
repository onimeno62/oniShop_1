#!/usr/bin/env python3
"""Oniisho v1.0.0 PWA icons — deterministic PIL render of the brand icon.

Design (from src/app/icon.svg, 64x64 base, scaled x8 for 512):
  - teal #0F766E rounded square (rx 14/64)
  - white alef stroke (vertical rounded bar)
  - light-teal #5eead4 dot below
Variants: 192 any / 512 any / 512 maskable (full-bleed, content in safe zone) / 180 apple.
"""
from PIL import Image, ImageDraw
import os

OUT = "/home/z/my-project/public/icons"
os.makedirs(OUT, exist_ok=True)

TEAL = (15, 118, 110, 255)        # #0F766E
TEAL_LIGHT = (94, 234, 212, 255)  # #5eead4
WHITE = (255, 255, 255, 255)
TRANSPARENT = (0, 0, 0, 0)


def draw_mark(d: ImageDraw.ImageDraw, s: float, cx: float, top: float) -> None:
    """Draw alef bar + dot inside a box of size 64*s whose top-left is (cx-32*s, top)."""
    # alef: vertical rounded bar, ~4.5px wide at 64-scale, from y=16 to y=44
    bw = 4.6 * s
    bar_h = 28 * s
    bx = cx - bw / 2
    by = top + 16 * s
    d.rounded_rectangle([bx, by, bx + bw, by + bar_h], radius=bw / 2, fill=WHITE)
    # dot below: r=3 at (32, 52)
    r = 3 * s
    d.ellipse([cx - r, top + 52 * s - r, cx + r, top + 52 * s + r], fill=TEAL_LIGHT)


def make_icon(size: int, maskable: bool = False) -> Image.Image:
    img = Image.new("RGBA", (size, size), TRANSPARENT)
    d = ImageDraw.Draw(img)
    radius = 0 if maskable else int(size * 14 / 64)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=TEAL)
    if maskable:
        # safe zone: content within inner 66% diameter
        s = size * 0.66 / 64
        draw_mark(d, s, size / 2, (size - 64 * s) / 2)
    else:
        draw_mark(d, size / 64, size / 2, 0)
    return img


jobs = [
    ("icon-192.png", 192, False),
    ("icon-512.png", 512, False),
    ("icon-maskable-512.png", 512, True),
    ("apple-touch-icon.png", 180, False),
]
for name, size, maskable in jobs:
    p = os.path.join(OUT, name)
    make_icon(size, maskable).convert("RGB").save(p, "PNG") if name == "apple-touch-icon.png" else make_icon(size, maskable).save(p, "PNG")
    print(f"OK {name} {size}x{size} maskable={maskable} bytes={os.path.getsize(p)}")
