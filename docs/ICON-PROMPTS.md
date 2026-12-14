# Icon prompts

Prompts for an image generation tool, one per icon, written to match the look of the app (chunky rounded shapes, thick plum outlines, pastel fills). The generated pictures feed `tools/make_icons.py`, which makes every size the app needs.

## How to use them

1. Generate the app icon first. Make 4 variants and keep the best one.
2. For every other prompt, give the tool that app icon as a style reference (most tools call it a style reference or image reference) so the whole set looks like one family. If yours has a seed setting, reuse one seed.
3. Choose square 1:1 and the highest resolution on offer (1024 x 1024 is ideal).
4. Save each result with the file name shown, inside `icons/src/` in the repository.
5. Run `pip install pillow` once, then `python tools/make_icons.py`.
6. Commit `icon.png`, `icons/` and `manifest.json`. Phones pick the new icons up the next time the app opens.

A page picture is used only if `icons/<page name>.webp` exists, so you can add them one at a time. Pages without a picture keep their line icon in the menu. Transparent backgrounds are kept, and empty margin is trimmed so every picture fills its tile the same way.

Do not commit huge SVG files: a traced SVG of a detailed picture is megabytes of tiny paths, which is much heavier to draw than a 10 KB WebP at the size the app shows it.

## Style paragraph

Paste this first, then the subject line of the icon you want. Tools with a negative prompt box get the second block there.

```text
Style: friendly chunky flat illustration for a mobile app icon, thick smooth dark-plum outlines (#3b2a45), soft pastel fills (butter #ffe27a, peach #ffc7a1, lilac #cdbbff, coral #ff8a80, mint #a6ebc9, sky #8ccfff, pink #ff9cc0), a subtle top-left highlight and a soft bottom shadow, slightly squishy rounded shapes. ONE single centered symbol that fills about 60 percent of the canvas with generous empty margin, on a full-bleed solid background with a soft radial glow behind the symbol. Square 1:1, 1024 x 1024. No text, no letters, no numbers, no watermark, no border, no rounded corners on the canvas, not photorealistic.
```

```text
Negative prompt: text, letters, numbers, watermark, frame, border, rounded canvas corners, photo, realistic, 3d render, blurry, extra objects, many small details, cropped symbol
```

## Prompts

### The app icon

Save as `icons/src/app.png`.

```text
Subject: two soft rounded shapes, one dusty rose (#b86070) and one lavender (#9b7fff), joined by a short loop of thread so together they read as a heart. It means 'just the two of you'. Background: deep plum-navy (#1c1426) with a warm rose glow behind the symbol.
```

### The app icon with extra margin (optional)

Save as `icons/src/app-maskable.png`.

```text
Same design as the app icon, but the symbol fills only about 45 percent of the canvas, with the background colour running right to every edge. Phones crop this version into a circle, so nothing important may sit near the edges.
```

### The notification badge (optional)

Save as `icons/src/badge.png`.

```text
Subject: a very simple bold heart made of two linked rounded shapes, as a flat pure white silhouette on a solid pure black background. No outline, no shading, no glow, no colour. The symbol fills about 70 percent of the canvas. (Use this prompt on its own, without the style paragraph above.)
```

### WildGuess

Save as `icons/src/wildguess.png`.

```text
Subject: a friendly fox face peeking up from the bottom with one paw raised, and a small question mark floating beside it. Background: coral (#ff8a80).
```

### Tic Tac Toe

Save as `icons/src/tictactoe.png`.

```text
Subject: a chunky hash-shaped tic tac toe grid with one bold X in one cell and one round O in another, the rest empty. Background: sky blue (#8ccfff).
```

### Who Am I To You

Save as `icons/src/whoami.png`.

```text
Subject: a round thought bubble with a small cloud-style tail, and a single small question mark inside it. Background: lilac (#cdbbff).
```

### Dots & Boxes

Save as `icons/src/dotsandboxes.png`.

```text
Subject: a 3 by 3 grid of round dots joined by thick lines so that exactly one square is closed and filled with a small star; the other lines are partly drawn. Background: mint (#a6ebc9).
```

### Bingo

Save as `icons/src/bingo.png`.

```text
Subject: a bingo card as a 3 by 3 grid of rounded squares, three of them stamped with a big round dauber blot in a bright colour and the middle one showing a star. No numbers on the squares. Background: pink (#ff9cc0).
```

### Scribble

Save as `icons/src/scribble.png`.

```text
Subject: a chunky pencil drawing one loopy squiggle line that curls across the canvas. Background: butter yellow (#ffe27a).
```

### Photo Booth

Save as `icons/src/photobooth.png`.

```text
Subject: a chunky rounded camera with a big lens, and beside it a vertical strip of four small photo frames. Background: peach (#ffc7a1).
```

### Retro Cam

Save as `icons/src/retrocam.png`.

```text
Subject: a vintage 35mm film camera seen from the front, chunky, with a round lens and a small viewfinder, plus a warm orange light-leak glow on one side and a small film canister next to it. Background: deep plum (#3b2a45) so the camera pops in butter and coral.
```

## What the script makes

| From | To | Used for |
|---|---|---|
| `app.png` | `icon.png` (512) | Home-screen icon, favicon, notification icon |
| `app.png` | `icons/icon-192.png`, `icons/icon-512.png` | App install icon |
| `app-maskable.png` or `app.png` | `icons/icon-maskable-512.png` | Android adaptive icon (cropped to a circle or squircle) |
| `badge.png` | `icons/badge-96.png` | Small status-bar icon on Android notifications |
| `<page>.png` or `.webp` | `icons/<page>.webp` (256, about 10 KB each) | The tile in the options menu, the header of that page and the start screens of Photo Booth and Retro Cam |

The script also rewrites the icon list in `manifest.json`. A missing source picture is simply skipped.

## Page names

`wildguess`, `tictactoe`, `whoami`, `dotsandboxes`, `bingo`, `scribble`, `photobooth`, `retrocam`. A new page uses its own file name without `.html`.
