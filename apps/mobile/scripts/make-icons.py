#!/usr/bin/env python3
"""Phone icon and splash, drawn from the web app's icon (apps/web/public/icon.svg), so both show one mark.

Needs rsvg-convert and ImageMagick. Run from the repo root: python3 apps/mobile/scripts/make-icons.py
"""
import re
import subprocess

OUT = "apps/mobile/assets/images/"
TOMATO, CREAM = "#B33A25", "#FFFAF2"
source = open("apps/web/public/icon.svg").read()
mark = re.search(r"<rect[^>]*/>(.*)</svg>", source, re.S).group(1)
CX, CY = 256, 262  # centre of the plate in the web icon


def placed(size, scale, body=mark):
    """The mark on a square canvas; scale 1 = as large as in the web icon."""
    k = size / 512 * scale
    return f'<g transform="translate({size / 2 - CX * k} {size / 2 - CY * k}) scale({k})">{body}</g>'


def write(file, size, body, bg=None):
    rect = f'<rect width="{size}" height="{size}" fill="{bg}"/>' if bg else ""
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}">{rect}{body}</svg>'
    subprocess.run(["rsvg-convert", "-o", OUT + file], input=svg.encode(), check=True)
    if bg:  # the App Store refuses an icon with an alpha channel
        subprocess.run(["magick", OUT + file, "-alpha", "off", "PNG24:" + OUT + file], check=True)


# One colour with a hole for the plate's rim: Android tints it (themed icon, notification icon).
hole = re.sub(r'(<circle[^>]*fill="none"[^>]*stroke=)"[^"]*"', r'\1"#000"', mark)
mono = f'<defs><mask id="m">{{}}</mask></defs><rect width="432" height="432" fill="#fff" mask="url(#m)"/>'

write("icon.png", 1024, placed(1024, 1.02), TOMATO)
write("favicon.png", 48, placed(48, 1.08), TOMATO)
# Adaptive icon: a circle of 61% is always visible, so the cutlery must fit inside it.
write("android-icon-foreground.png", 512, placed(512, 0.76))
write("android-icon-background.png", 512, "", TOMATO)
write("android-icon-monochrome.png", 432, mono.format(placed(432, 0.76, hole)))
# Splash sits on cream or near-black, so the mark brings its own tomato tile.
write("splash-icon.png", 456, f'<rect width="456" height="456" rx="100" fill="{TOMATO}"/>' + placed(456, 1.02))
