#!/usr/bin/env python3
"""Turns the pictures from your image generator into every icon size Tether needs.

Put the generated images in  icons/src/  with these names (all optional, it does what it can):

    app.png            the app icon, square, at least 512 px (1024 is ideal)
    app-maskable.png   the same icon with extra empty margin (optional, made from app.png if missing)
    badge.png          the notification badge: a plain white shape on black or transparent (optional)
    wildguess.png  tictactoe.png  whoami.png  dotsandboxes.png  bingo.png  scribble.png
    photobooth.png  retrocam.png        one square picture per page for the menu

Run from the repository folder:

    pip install pillow
    python tools/make_icons.py

It writes icon.png, icons/*.png and updates manifest.json. Run it again any time you change a picture.
"""
import json
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.exit("Pillow is missing. Run:  pip install pillow")

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "icons" / "src"
OUT = ROOT / "icons"
PAGES = ["wildguess", "tictactoe", "whoami", "dotsandboxes", "bingo", "scribble", "photobooth", "retrocam"]
LANCZOS = getattr(getattr(Image, "Resampling", Image), "LANCZOS")


def square(img):
    """Centre-crop to a square so a slightly off-size picture still works."""
    w, h = img.size
    s = min(w, h)
    return img.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))


def save(img, path, size):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.resize((size, size), LANCZOS).save(path, optimize=True)
    print(f"  wrote {path.relative_to(ROOT)}  ({size}x{size})")


def main():
    if not SRC.exists():
        SRC.mkdir(parents=True)
        print(f"Created {SRC.relative_to(ROOT)}. Put your generated pictures in it, then run this again.")
        return
    made_manifest = set()

    app_path = SRC / "app.png"
    if app_path.exists():
        print("App icon")
        app = square(Image.open(app_path).convert("RGB"))
        if app.width < 512:
            print(f"  warning: app.png is only {app.width}px, 512 or more is better")
        save(app, ROOT / "icon.png", 512)                    # favicon, home-screen icon and notification icon
        save(app, OUT / "icon-192.png", 192)
        save(app, OUT / "icon-512.png", 512)
        made_manifest |= {"192", "512"}
        mask_path = SRC / "app-maskable.png"
        if mask_path.exists():
            mask = square(Image.open(mask_path).convert("RGB"))
        else:
            # Android crops maskable icons to a circle or squircle, so keep the art inside the middle 76%
            bg = app.getpixel((6, 6))
            mask = Image.new("RGB", (1024, 1024), bg)
            inner = app.resize((778, 778), LANCZOS)
            mask.paste(inner, (123, 123))
            print("  (app-maskable.png not found, made from app.png)")
        save(mask, OUT / "icon-maskable-512.png", 512)
        made_manifest.add("maskable")
    else:
        print("No icons/src/app.png yet, skipping the app icon.")

    badge_path = SRC / "badge.png"
    if badge_path.exists():
        print("Notification badge")
        b = square(Image.open(badge_path))
        has_alpha = b.mode in ("RGBA", "LA") and b.getchannel("A").getextrema()[0] < 250
        alpha = b.getchannel("A") if has_alpha else b.convert("L")      # white shape on black = the shape is the brightness
        white = Image.new("RGBA", b.size, (255, 255, 255, 255))
        white.putalpha(alpha)
        save(white, OUT / "badge-96.png", 96)
    else:
        print("No badge.png, skipping the notification badge (Android uses a default).")

    print("Menu pictures")
    found = 0
    for name in PAGES:
        p = SRC / f"{name}.png"
        if p.exists():
            save(square(Image.open(p).convert("RGB")), OUT / f"{name}.png", 256)
            found += 1
    if not found:
        print("  none found, the menu keeps its line icons")

    if {"192", "512", "maskable"} <= made_manifest:
        mp = ROOT / "manifest.json"
        m = json.loads(mp.read_text(encoding="utf-8"))
        m["icons"] = [
            {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ]
        mp.write_text(json.dumps(m, indent=2) + "\n", encoding="utf-8")
        print("manifest.json updated")
    print("\nDone. Commit icon.png, icons/ and manifest.json. Phones pick them up the next time the app opens.")


if __name__ == "__main__":
    main()
