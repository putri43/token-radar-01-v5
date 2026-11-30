#!/usr/bin/env python3
"""Take the three token-radar screenshots with the headless shell.

Each shot is 1440x1400 at JPEG quality 95 with NO byte cap: the v4 failure
was shrinking the screenshots to chase the bytes tie-break, and this build
refuses to do that. Every shot must land at or above 250 KB or the script
exits non-zero — a small screenshot is a failed gate, not a file to ship.

Views: the board (Launch filter, the default), one detail view, one filtered
view. The page is read from out/dashboard/, which main.ts writes first.
"""
import os
import subprocess
import sys

CH = "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
REPO = "/home/hatch/workspace/makefun/token-radar-01-v5"
PAGE = "file://" + os.path.join(REPO, "out", "dashboard", "index.html")
SHOTS = [
    ("1-board.jpg", PAGE, "board"),
    ("2-detail.jpg", PAGE + "#p=sentora-curator", "detail"),
    ("3-filtered.jpg", PAGE + "#verdict=FARM", "filtered"),
]
WIDTH, HEIGHT = 1440, 1400
MIN_BYTES = 250_000
QUALITY = 95

from PIL import Image


def capture(url):
    png = "/tmp/v5-shot.png"
    subprocess.run(
        [CH, "--no-sandbox", "--headless", "--disable-gpu", "--hide-scrollbars",
         f"--window-size={WIDTH},{HEIGHT}", "--screenshot=" + png,
         "--virtual-time-budget=8000", url],
        check=True, capture_output=True, text=True)
    return png


def to_jpeg(png):
    im = Image.open(png).convert("RGB")
    out = "/tmp/v5-shot.jpg"
    im.save(out, "JPEG", quality=QUALITY, optimize=True)
    return out, os.path.getsize(out)


def main():
    for name, url, _label in SHOTS:
        png = capture(url)
        jpg, size = to_jpeg(png)
        dest = os.path.join(REPO, "screenshots", name)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(jpg, "rb") as src, open(dest, "wb") as dst:
            dst.write(src.read())
        im = Image.open(dest)
        print(f"{name}: {im.size[0]}x{im.size[1]} {size} bytes quality={QUALITY}")
        if im.size != (WIDTH, HEIGHT):
            print(f"FAIL: {name} is {im.size}, expected {(WIDTH, HEIGHT)}")
            sys.exit(1)
        if size < MIN_BYTES:
            print(f"FAIL: {name} is {size} bytes, under the {MIN_BYTES} gate")
            sys.exit(1)
    print("all three screenshots pass: 1440x1400, >=250KB, no byte cap")


if __name__ == "__main__":
    main()
