# Games and pages

Everything beyond the chat itself (the six games, the Photo Booth and the Retro Cam) is a **page**: one `.html` file that opens on top of the chat. This document covers how pages are found and opened, what they share, each game, and the Photo Booth.

- [The page system](#the-page-system)
- [Adding a page](#adding-a-page)
- [The shared framework](#the-shared-framework)
- [How a game move travels](#how-a-game-move-travels)
- [The games](#the-games)
- [Photo Booth](#photo-booth)
- [Retro Cam](#retro-cam)

---

## The page system

No page is listed in `index.html`. Each page declares itself in its own `<head>`, a script turns those declarations into a list, and the chat builds its menu from the list.

```mermaid
flowchart LR
  subgraph Repo["In the repository"]
    P1["scribble.html<br/>meta tether:page, title, icon..."]
    P2["photobooth.html<br/>meta tether:page, title, icon..."]
    P3["any new .html page"]
  end
  BUILD["build-pages-index.js"]
  ACT["GitHub Action<br/>runs on push"]
  PJ["pages.json"]
  subgraph Phone["On the phone"]
    TP["tether-pages.js"]
    CACHE[("Cached menu<br/>refreshed every 6 h")]
    MENU["Menu in the chat"]
    SHEET["Slide-up sheet<br/>iframe over the chat"]
  end

  P1 --> BUILD
  P2 --> BUILD
  P3 --> BUILD
  ACT --> BUILD
  BUILD --> PJ
  PJ --> TP
  TP --> CACHE
  CACHE --> MENU
  MENU -->|"tap an entry"| SHEET
```

If `pages.json` is missing, `tether-pages.js` falls back, in order, to asking GitHub for the repository's `.html` files (only when the repository is known) and then to a built-in list. The menu therefore never comes up empty.

### How the menu looks

The options menu lists pages like a phone home screen: a three-column grid of rounded icon tiles with the page name underneath, one grid for Games and one for Extras. Eight pages take three short rows instead of a long scrolling list. The blurb is not shown on the tile but stays as its tooltip and screen-reader label. The look lives in `tether-pages.js` (the `tp-grid` and `tp-tile` styles), so it applies to every page the menu discovers.

**Artwork.** Every page has a picture in `icons/<page name>.webp` (for example `icons/wildguess.webp` for `wildguess.html`): a 256 by 256 transparent WebP of about 10 KB. The menu tile shows it with no plate behind it, and the same picture is used in the header of that page and on the start screens of Photo Booth and Retro Cam. A page without a picture keeps its line icon in the menu, and a missing picture is remembered for a few hours so the menu does not keep asking for it. The pictures are kept on the phone from the first install (they are in the service worker's list of files). They are WebP rather than SVG on purpose: a traced SVG of a detailed drawing is megabytes of tiny paths, which a weak phone has to redraw, while a small WebP is drawn once. How to make the pictures is in [ICON-PROMPTS.md](ICON-PROMPTS.md).

### Opening and closing

```mermaid
sequenceDiagram
  actor U as You
  participant C as Chat
  participant T as tether-pages.js
  participant F as Page in an iframe

  U->>C: Open the menu, tap a game
  C->>T: open(page)
  T->>F: Slide a sheet up over the chat, load the page
  Note over C: The chat stays loaded and connected,<br/>and the opening animation never replays
  U->>F: Play
  U->>F: Back arrow, or the phone's back button
  F->>T: Close
  T-->>U: Sheet slides away, chat is right where it was
```

Because the sheet is an iframe over the live chat, opening a game costs no reconnect, and a message that arrives while you play still arrives.

---

## Adding a page

1. Create `mygame.html` next to `index.html`.
2. Put these lines in its `<head>`:

```html
<meta name="tether:page"   content="game">            <!-- game | tool | any word -->
<meta name="tether:title"  content="My New Game">
<meta name="tether:icon"   content="g-ttt">           <!-- an icon name from games-ui.js -->
<meta name="tether:blurb"  content="One short line">  <!-- optional -->
<meta name="tether:order"  content="60">              <!-- optional, lower = higher up -->
<meta name="tether:action" content="Play">            <!-- optional button word -->
```

3. Link `games.css`, `games-ui.js` and (for live games) `games-live.js`.
4. Commit and push. The Action rebuilds `pages.json` and the menu updates by itself.

`index.html` is never edited. The current menu order:

| Order | Page | Type |
|---|---|---|
| 10 | Photo Booth | tool |
| 10 | WildGuess | game |
| 15 | Retro Cam | tool |
| 20 | Tic Tac Toe | game |
| 30 | Who Am I To You | game |
| 40 | Dots & Boxes | game |
| 50 | Bingo | game |
| 60 | Scribble | game |

---

## The shared framework

Three files give every page the same look, feel and connection behaviour, which is why six games fit in about 3,400 lines.

```mermaid
flowchart TB
  subgraph Framework["Shared by every page"]
    CSS["games.css<br/>colours, spacing, buttons, cards,<br/>sheets, switches"]
    UI["games-ui.js: TetherUI<br/>icons, sound, haptics,<br/>settings sheet, viewport"]
    LIVE["games-live.js: TetherLive<br/>one live channel per game,<br/>reconnect, catch-up"]
  end
  G["A game page"] --> CSS
  G --> UI
  G --> LIVE
  UI --> I1["One SVG icon sprite<br/>no emoji, no icon font"]
  UI --> I2["Synthesised sound<br/>no audio files"]
  UI --> I3["Haptics and settings<br/>saved on the device"]
  UI --> I4["Viewport fit<br/>no scroll or jump when the keyboard opens"]
  LIVE --> L1["Generation tokens"]
  LIVE --> L2["Backoff with jitter and join watchdog"]
  LIVE --> L3["Coalesced catch-up"]
  LIVE --> L4["Suspend when in the background,<br/>resume and catch up on return"]
```

`TetherUI.mount()` adds the gear button and the settings sheet (sound, volume, vibration, animations, theme) to any page, and the settings are shared by every game. `TetherLive` costs nothing when nobody is looking: leaving the page stops every timer, listener and channel, and a stopped hub can never bring itself back.

---

## How a game move travels

The browser never edits a game table. It calls a function, the database applies the rules, and the change comes back to both phones.

```mermaid
sequenceDiagram
  autonumber
  actor A as Player A
  participant PA as A's page
  participant DB as Postgres function
  participant T as Game tables
  participant RT as Realtime
  participant PB as B's page
  actor B as Player B

  A->>PA: Tap a square
  PA->>DB: ttt_make_move(...)
  DB->>DB: Is it A's turn? Is the square free? Did someone win?
  alt Legal
    DB->>T: Write the new state
    T->>RT: Change
    RT-->>PA: New state
    RT-->>PB: New state
    PA-->>A: Animate, play sound, vibrate
    PB-->>B: Animate, play sound, vibrate
  else Not legal
    DB-->>PA: Refused
    PA-->>A: Nothing changes
  end
```

Both phones draw from the same row, so they cannot disagree about the board. If a phone drops off and comes back, `TetherLive` re-reads the state once and carries on.

---

## The games

| Game | The idea | Tables | Functions |
|---|---|---|---|
| **Scribble** | One draws, the other guesses. Strokes are streamed live. A timer and a skip button keep rounds moving, with a running score. | `scr_match`, `scr_strokes`, `scr_guesses`, `scr_secret` | 8 |
| **WildGuess** | Each of you locks in a secret animal, then you ask each other questions and make guesses. | `wg_match`, `wg_secrets`, `wg_questions`, `wg_guess_counts` | 5 |
| **Who Am I To You** | Add clues about each other and submit guesses, round after round. | `whoami_match` | 4 |
| **Tic Tac Toe** | Three in a row, played as a series with a score. | `ttt_match` | 3 |
| **Dots & Boxes** | Draw lines and close boxes. | `dab_match` | 2 |
| **Bingo** | Fill a card with your numbers, then take turns picking. The letters B-I-N-G-O light up one by one for every completed line, and five lines wins. | `bng_match`, `bng_cards` | 4 |

Each game is a single page of its own logic. Everything shared (look, sound, haptics, connection handling) comes from the framework above.

### Where each game keeps its secrets

```mermaid
flowchart LR
  subgraph Visible["Readable by both players"]
    V1["match state"]
    V2["strokes, guesses, questions"]
  end
  subgraph Hidden["Only through a function"]
    H1["scr_secret: the word being drawn"]
    H2["wg_secrets: each player's animal"]
  end
  G["Game page"] --> V1
  G --> V2
  G -. "asks a function" .-> H1
  G -. "asks a function" .-> H2
```

---

## Photo Booth

`photobooth.html` (with `booth-lens.js`) is a camera tool with film looks, live lenses and animated overlays. It works alone or as a pair, and finished pictures can go straight into the chat.

```mermaid
flowchart TD
  A["Open Photo Booth"] --> B{"Mode"}
  B -- "Solo" --> C1["Layouts: Film strip, Polaroids,<br/>Booth, Plain"]
  B -- "Couple" --> C2["Layouts: Blend, Split, Strip,<br/>Polaroids, Plain"]
  C1 --> D["Pick a look and a lens"]
  C2 --> D
  D --> E["Add an overlay"]
  E --> F{"Photos from"}
  F -- "Camera" --> G["Countdown, then shoot<br/>(mirrored selfie preview)"]
  F -- "Your gallery" --> H["Choose existing photos"]
  G --> I["Four frames in the layout"]
  H --> I
  I --> J["Composite at full resolution<br/>with the same shader as the preview"]
  J --> K{"Result"}
  K -- "Save" --> L["Download to the phone"]
  K -- "Send to chat" --> M["Upload chat_time.jpg to the images bucket"]
  M --> N["Insert a message as yourself"]
```

### Looks, lenses and overlays

| Kind | How it works | Options |
|---|---|---|
| **Looks** | A recipe of saturation, contrast, colour balance, lifted blacks, grain, vignette and light leak. The live preview uses a matching CSS filter, and the saved photo is rendered from the full recipe. | Kodak, Faded, Mono, Sepia, Vivid, Cool, Noir, Rose, Golden, Cyber, Dream, Lomo, Mint, Sunset, Instant, and None |
| **Lenses** | WebGL fragment shaders that reshape or recolour the live picture. The same shader draws the preview and the final photo, so what you see is what you get. If WebGL is missing the shader lenses simply hide. | Fisheye, Tiny, Swirl, Mirror, Kaleido, Pixel, Glitch, Thermal, Sketch, Comic, Wavy, Pulse, Dreamy, Pop, VHS, and None |
| **Overlays** | Animated particles drawn on top, described in 0 to 1 coordinates so they work at any size. | Hearts, Sparkle, Snow, Confetti, Bubbles, Fireflies |

### Couple mode

Two phones take the pictures together. They meet in a Realtime room, `tether-booth-room`. The phones announce themselves with presence and exchange four small events: `sync`, `go`, `shot` and `bye`, so the strip is built from both of you in the same order on both screens (round one with both of you, then round two).

```mermaid
sequenceDiagram
  participant A as Phone A
  participant R as tether-booth-room
  participant B as Phone B

  A->>R: Join (presence)
  B->>R: Join (presence)
  A->>R: sync (keep the two phones in step)
  A->>R: go (start the countdown)
  Note over A,B: Both countdowns run, both cameras fire
  A->>R: shot (my frame)
  B->>R: shot (my frame)
  Note over A,B: Each phone assembles the same strip
  B->>R: bye (leaving)
  A->>A: Send to chat uploads chat_time.jpg and inserts a message
```

Sending to the chat works like the chat's own image sending: the file goes into the `images` bucket named `chat_<time>.jpg` and the message is inserted as the signed-in person. `photobooth_policies.sql` allows exactly that and nothing wider: signed-in users only, only the `images` bucket, only `chat_` names, and a message only as yourself.

---

## Retro Cam

`retrocam.html` is a one-page film camera. It uses the same shared framework as the other pages and appears in the menu from its own `tether:*` tags.

```mermaid
flowchart TD
  A["Open Retro Cam"] --> B["Pick a film stock and options<br/>date stamp, flash, timer, frame"]
  B --> C{"Photo from"}
  C -- "Camera" --> D["Viewfinder with the stock's look,<br/>optional timer and flash"]
  C -- "Your gallery" --> E["Choose a photo"]
  D --> F["Shutter: grab a square frame"]
  E --> G["Crop to a square"]
  F --> H["Switch the camera off"]
  G --> H
  H --> I["Darkroom"]
  I --> J["Print develops on screen"]
  J --> K["Added to the roll, 12 shots per roll"]
  K --> L{"Then"}
  L -- "Save" --> M["Download a JPEG"]
  L -- "Share" --> N["System share sheet"]
  L -- "Send" --> O["Hand the file to the chat"]
  L -- "Next shot" --> D
```

### The darkroom

Every print goes through the same steps, in order. Each film stock is a small recipe of numbers, so adding a stock is adding one entry.

```mermaid
flowchart LR
  P["Square photo"] --> G1["Colour and contrast<br/>saturation, contrast,<br/>lifted blacks, colour balance,<br/>shadow and highlight tint"]
  G1 --> G2["Grain and darker corners"]
  G2 --> G3["Light leak"]
  G3 --> G4["Dust and scratches"]
  G4 --> G5["Date stamp"]
  G5 --> G6["Frame<br/>none, instant print<br/>or film strip"]
  G6 --> OUT["JPEG print and a small thumbnail"]
```

| Stock | Character | Default frame |
|---|---|---|
| Gold 200 | Warm, saturated, golden | none |
| Green 400 | Cool greens, crisp contrast | none |
| Instant | Soft, lifted blacks | instant print |
| Mono 400 | Black and white, heavy grain | film strip |
| Teal 500 | Teal shadows, warm highlights | none |
| Faded 87 | Washed out, strong light leaks | none |

The Frame option cycles through auto (the stock's own frame), off, instant print and film strip.

### Behaviour worth knowing

| Topic | What happens |
|---|---|
| The roll | 12 shots. When it is full the shutter becomes "Roll full: new roll". The roll lives on the page only, so save or send what you want to keep. |
| Camera light | The camera is switched off while the print develops, when you leave, and whenever the page is hidden. |
| Flash | Back camera with a torch uses the torch. Otherwise the screen lights up briefly. |
| Timer | Off, 3 s or 10 s, with a countdown on the viewfinder. |
| Low-memory phones | Photos are processed at 800 px instead of 1080 px when the browser reports 2 GB of memory or less. |
| Send to chat | Inside the home screen it hands the file to the chat (`tether:send-image`), exactly like the Photo Booth, so the chat uploads it with its own permissions and retry. Opened on its own it signs in the way the chat does and posts the message itself. |
| Saved settings | Film stock, date stamp, flash, timer, frame and which camera are remembered on the device. |
