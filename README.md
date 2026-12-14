<div align="center">

<img src="icon.png" width="120" height="120" style="border-radius:28px" alt="Tether"/>

# Tether

**A private, two-person messaging app, games room and photo booth, built from scratch**

[![Live](https://img.shields.io/badge/live-satyam--64136.github.io%2FTether-b86070?style=flat-square&logo=github)](https://satyam-64136.github.io/Tether/)
[![PWA](https://img.shields.io/badge/PWA-installable-5e9af0?style=flat-square)](https://satyam-64136.github.io/Tether/)
[![Stack](https://img.shields.io/badge/stack-vanilla%20JS%20%2B%20Supabase-6ebd8a?style=flat-square)]()
[![Zero deps](https://img.shields.io/badge/frontend%20deps-zero-c4a468?style=flat-square)]()
[![Docs](https://img.shields.io/badge/docs-architecture%20%26%20flowcharts-c4a468?style=flat-square)](docs/README.md)

</div>

---

## What is this?

**Tether** ("us.") is a real-time private PWA built for exactly two people. There is no sign-up and no app store, and there are no third-party SDKs in the frontend. It is plain HTML, CSS and JavaScript, a Supabase backend, and a service worker, and together they give a native-app experience from the browser.

Open the link, tap **Add to Home Screen**, and it installs as a full-screen app with true Web Push notifications, voice notes, photos and video, view-once photos, a shared photo booth, six two-player games and realtime sync.

> Built solo as a personal project. Every feature was designed, engineered and debugged from scratch.

**New here?** Start with the [documentation hub](docs/README.md). It has the architecture, every flow as a flowchart or sequence diagram, the data model, and the performance design.

---

## Features

### Chat and media
- **Real-time chat** over Supabase Realtime. No polling in the foreground.
- **Photos and video**, including **multi-photo bundles** sent together as one album, a **lightbox** (pinch zoom, double-tap zoom, pan, swipe through the album, download) and a **media gallery** of everything shared.
- **View-once photos**. The photo is opened through a server function and cannot be opened again.
- **Photo editor**: crop, draw and add text, all baked onto a canvas before sending.
- **Voice messages**: hold to record, live waveform, tap to play or stop, tap or drag the waveform to seek. **Audio files** can be sent too.
- **Optimistic sending**: the message appears instantly, shows real upload progress, and offers retry if it fails.
- **Link previews**: URLs are detected and an Open Graph title and image are fetched.
- **Reply, edit, react, copy and delete**: swipe right to reply, swipe left or long-press for actions, emoji reactions (toggle on and off, plus the native emoji keyboard), edit with an "edited" label, soft delete, long-press multi-select.
- **Double-tap heart** on a message.
- **Read receipts that are honest**: a message turns "seen" only once it has actually scrolled into view while the app is in the foreground.
- **Instant open**: recent messages are cached in IndexedDB and shown immediately while the app syncs. Older history loads 25 at a time as you scroll up, without the view jumping.
- **Save to gallery** for any photo, video or audio.

### Together
- **IMY ring**: one button rings the other phone, with a loud alarm and a push notification that opens the app straight into the ring screen.
- **Presence**: online or last seen, plus a live typing indicator.
- **10 themes** (Dusty Rose, Midnight, Soft Violet, Rose Pink, Navy Blue, Classic Dark, Sage Green, Aurora, Soft Lavender, Warm Peach), synced to both phones. The status bar colour follows the theme.
- **Shared wallpaper**: upload once and both phones update.

### Games, Photo Booth and Retro Cam
The options menu shows them like a phone home screen: a three-column grid of icon tiles, Games first, then Extras. Each tile can carry its own artwork (see [the icon prompts](docs/ICON-PROMPTS.md)). Every page opens on top of the chat in a slide-up sheet, so the chat never unloads or reconnects. Game moves go through server-side functions, not straight into tables (see [Games and pages](docs/GAMES-AND-PAGES.md)).

| | |
|---|---|
| **Scribble** | Draw it, guess it |
| **WildGuess** | Guess each other's animal with questions and answers |
| **Who Am I To You** | Clues and guesses |
| **Tic Tac Toe** | Three in a row, played as a series |
| **Dots & Boxes** | Close the boxes |
| **Bingo** | Pick your numbers, race to 5 lines |
| **Photo Booth** | 15 film looks, 15 live WebGL lenses, 6 animated overlays, solo or couple mode, collage layouts, send straight to the chat |
| **Retro Cam** | A 12-shot roll of film: 6 film stocks, date stamp, light leaks, grain, instant-print and film-strip frames, flash, self-timer, prints that develop on screen, save, share or send to the chat |

New pages need no `index.html` edit. Add a few `<meta name="tether:...">` tags to a new `.html` file and it appears in the menu automatically.

### Privacy and security
- **PIN lock**. A 4-digit PIN is checked on the server (`verify_pin`), with attempt limiting that answers "too many tries".
- **One device at a time**. Logging in on a new phone locks the older one out in real time.
- **Anonymous Supabase Auth** per device. A `sessions` table links each device to Satyam or Snks, and the database permissions use it, for example to allow a message from the Photo Booth only as yourself.
- **Live API traffic is never cached** by the service worker, so a stale copy can never roll a game back.
- **No third-party SDKs** in the frontend other than Supabase JS.

### Notifications
- **True Web Push** (VAPID). A Supabase Edge Function sends the push, so notifications arrive even when the app is fully closed.
- **No duplicates**: everything goes through the service worker, which stays quiet if the app is already visible.
- **Ring pushes** open the app with `?ring=1` and ring on load.
- **User-initiated only**: the app never asks for notification permission on its own.
- **Notification check**: Notifications section of the menu, Check notifications. It walks the whole chain on this phone (permission, service worker, push registration, key match, saved on the server), can show a test notification, and has a Fix notifications button that registers the phone again.

### The opening animation
The app opens with a living **ASCII portrait**. A cut-out photo is drawn from text characters that decode into view from the face outward, then breathe, with drifting hair that ripples under a finger. It adapts to the phone:

- Phones with about 2 GB of memory or less get a **lightest mode**: the portrait is drawn once and the graphics chip does all the animation, with no per-frame JavaScript.
- Mid-range and modern phones get richer versions and step down on their own if frames run slow.
- It always plays from the start and always fades out only once the app is ready.

See [Performance and offline](docs/PERFORMANCE.md).

### Fast and offline-friendly
- **App shell served from the phone first** (stale-while-revalidate): opening the app never waits on the network. The next open already has the newest version, and the open app switches to it quietly the next time it goes to the background.
- Supabase JS and the web fonts are kept on the phone too.
- **Chat media is cache-first** and never re-downloaded, capped at 300 files so it cannot fill the phone.
- Manual **storage cleanup** shows what it found and asks before deleting anything.

### Technical details
- **Keyboard-aware layout**: a `visualViewport` listener repositions the header, messages and input when the keyboard opens, using batched reads then writes inside `requestAnimationFrame`.
- **Realtime guard**: each channel carries a generation token, so replacing a channel on purpose is never mistaken for a dropped connection. Real drops retry with backoff, and reconnects fetch only the missed messages with no flicker.
- **True fullscreen**: `viewport-fit=cover`, `black-translucent` on iOS, fixed body.
- **Performance**: GPU compositing on animated elements, `backdrop-filter` stripped on very small screens, `prefers-reduced-motion` respected everywhere.

---

## Architecture at a glance

```mermaid
flowchart LR
  subgraph Phones["Two phones, installed as a PWA"]
    PA["Satyam's phone"]
    PB["Snks's phone"]
  end
  GH["GitHub Pages<br/>static files"]
  subgraph SB["Supabase"]
    AUTH["Auth<br/>anonymous"]
    DB[("Postgres<br/>tables and RPC")]
    RT["Realtime"]
    ST[("Storage<br/>images bucket")]
    EF["Edge Function<br/>push-notify"]
  end
  PUSH["Browser push service"]

  GH -->|"HTML, JS, CSS"| PA
  GH -->|"HTML, JS, CSS"| PB
  PA <-->|"queries, RPC"| DB
  PB <-->|"queries, RPC"| DB
  DB --> RT
  RT -->|"live changes"| PA
  RT -->|"live changes"| PB
  PA -->|"uploads"| ST
  PB -->|"uploads"| ST
  DB -->|"new message"| EF
  EF -->|"VAPID push"| PUSH
  PUSH -->|"wakes the service worker"| PA
  PUSH -->|"wakes the service worker"| PB
  PA --- AUTH
  PB --- AUTH
```

The full set of diagrams is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/FLOWS.md](docs/FLOWS.md).

---

## Documentation

| Document | What is in it |
|---|---|
| [docs/README.md](docs/README.md) | Index and reading order |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System context, module map, security model, deployment, code composition |
| [docs/FLOWS.md](docs/FLOWS.md) | Launch, login, sending, realtime, push, ring, view-once, voice, caching as diagrams |
| [docs/DATA-MODEL.md](docs/DATA-MODEL.md) | Tables, RPC functions, realtime channels, storage, on-device storage |
| [docs/GAMES-AND-PAGES.md](docs/GAMES-AND-PAGES.md) | The page system, shared game framework, every game, the Photo Booth |
| [docs/PERFORMANCE.md](docs/PERFORMANCE.md) | The intro loader, device tiers, service worker strategy, update flow |
| [docs/ICON-PROMPTS.md](docs/ICON-PROMPTS.md) | Image-generator prompts for the app icon and every menu icon |

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla JS, no frameworks, no npm, no build step |
| Database | Supabase (Postgres, Row Level Security, RPC functions) |
| Realtime | Supabase Realtime (WebSocket) |
| Auth | Supabase anonymous auth plus a server-checked PIN |
| Storage | Supabase Storage (`images` bucket: photos, voice, video, wallpaper) |
| Push relay | Supabase Edge Function (Deno, `web-push`) |
| Hosting | GitHub Pages (custom domain supported) |
| Offline and speed | Service worker (stale-while-revalidate), IndexedDB message cache |
| Fonts | Geist and DM Serif Display |
| Effects | Canvas 2D, WebGL (photo booth lenses), Web Audio (sound), CSS compositor animations |

---

## Repository layout

```
Tether/
├── index.html                  # The chat app: UI, logic, themes, realtime (~5,800 lines)
├── tether-intro.js             # Opening ASCII-portrait animation and loader
├── sw.js                       # Service worker: caching, Web Push, notifications
├── manifest.json               # PWA manifest (relative paths, works at any address)
├── icon.png
├── tether-pages.js             # Auto-built menu and slide-up sheet for every sub-page
├── pages.json                  # The menu list (generated from the pages' tether:* tags)
├── build-pages-index.js        # Writes pages.json; run by a GitHub Action on each push
├── games-ui.js                 # Shared UI for games and booth: icons, sound, haptics, settings
├── games-live.js               # Shared live-sync hub (reconnect, backoff, catch-up)
├── games.css                   # Shared design tokens and components
├── scribble.html  wildguess.html  whoami.html
├── tictactoe.html  dotsandboxes.html  bingo.html
├── photobooth.html             # Photo Booth
├── retrocam.html               # Retro Cam
├── icons/                      # Optional artwork: icons/<page name>.png for the menu, plus app icon sizes
├── tools/make_icons.py         # Turns generated pictures into every icon size (icons/src/ in, icons/ out)
├── booth-lens.js               # WebGL lenses and animated overlays
├── photobooth_policies.sql     # Storage and message permissions for "send to chat"
├── supabase/functions/
│   └── push-notify/index.ts    # Web Push relay (Edge Function), with built-in self-test
├── CNAME                       # Custom domain
├── .github/workflows/pages-index.yml   # Keeps pages.json up to date
└── docs/                       # Architecture, flows, data model, performance
```

---

## Setup

### 1. Supabase project
Create a project, then create the tables, RPC functions and policies the app uses. Everything the code touches is listed in [docs/DATA-MODEL.md](docs/DATA-MODEL.md): the `messages`, `presence`, `settings`, `push_subscriptions` and `sessions` tables, the five account functions, the game tables and their functions, and the `images` storage bucket. Run `photobooth_policies.sql` once in the SQL editor to allow sending from the Photo Booth.

Enable Realtime for the tables the app subscribes to (at least `messages`, `presence`, `settings` and `sessions`, plus the game tables).

> The SQL for `sessions`, the PIN functions and the game tables lives in the live Supabase project and is not in this repository yet. Export it with `supabase db dump --schema public -f supabase/schema.sql` and commit it, so a fresh project can be rebuilt from the repo alone.

### 2. VAPID keys for push
```bash
npx web-push generate-vapid-keys
```
Put the public key in `index.html`:
```js
const VAPID_PUBLIC_KEY = 'your-public-key-here';
```
Set both keys, and a contact address, as Edge Function secrets (the project URL and service role key are provided to Edge Functions automatically):
```bash
supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com
```
The public key here and the one in `index.html` must be the same value.

### 3. Deploy the Edge Function and connect it
```bash
supabase functions deploy push-notify --no-verify-jwt
```
Then in the Supabase dashboard go to **Database, Webhooks**, create a webhook on the `messages` table for the **INSERT** event, and point it at the `push-notify` function URL. That is the whole trigger: the function receives the new row's id, looks the message up itself (so a forged request cannot make it send anything), and sends the push to everyone except the sender. See [the push flow](docs/FLOWS.md#6-push-notifications).

The function can also test itself. With your service-role key as a bearer token:

| Request | What it does |
|---|---|
| `GET .../push-notify?check=1` | Do the VAPID keys match? Who is subscribed, and since when? |
| `GET .../push-notify?test=Satyam` | Sends a real test notification and returns the push service's answer |
| `GET .../push-notify?test=Satyam&kind=ring` | Same, as a ring |

### 4. Configure index.html
```js
const SU = 'your-supabase-project-url';
const SK = 'your-supabase-anon-key';
```

### 5. Deploy to GitHub Pages
Push to GitHub with Pages enabled. There are no paths to edit: `sw.js`, `manifest.json` and the service-worker registration work out where the app lives, so it runs the same at `you.github.io/Tether/` and on a custom domain (set it under Settings, Pages, and point a CNAME record at `you.github.io`).

The games menu is built from `pages.json`, which `build-pages-index.js` writes from each page's `tether:*` tags. The workflow file must live at `.github/workflows/pages-index.yml`; GitHub ignores workflows anywhere else, so if your copy has `pages-index.yml` in the repository root, move it there. It runs on every push that changes an `.html` file, or run `node build-pages-index.js` yourself before committing.

### 6. Shipping an update
Change the code and push. Installed phones pick it up on their own: the service worker notices the change in the background and the open app switches to it the next time it goes to the background. Bump `CACHE` in `sw.js` only when you add or rename a cached file.

---

## Install as app

**Android (Chrome)**: open the link, tap the menu, then Add to Home Screen, then Install. Or use the Install button in the app menu.

**iOS (Safari)**: open in Safari, tap Share, then Add to Home Screen, then Add.

It launches full-screen with no browser bar, separate from the browser, with its own icon.

---

## Project stats

| Metric | Value |
|---|---|
| Source files | 17 code files plus 1 Edge Function |
| Lines of code | ~13,500 (chat app ~5,900, games ~3,400, shared framework, booth, Retro Cam and tools ~4,200) |
| Named JavaScript functions | ~480 |
| Database tables | 18 |
| Server-side functions (RPC) | 31 |
| Frontend dependencies | **0** (Supabase JS from a CDN, cached on the phone) |
| Build step | **None** |
| Framework | **None** |

---

## What I learned

Building this without a framework forced me to implement from scratch: realtime state sync and reconnect logic that cannot loop or flicker, DOM reconciliation without a virtual DOM, the service worker lifecycle and caching strategies (network-first, cache-first, and stale-while-revalidate, each in the place it fits), Web Push with VAPID and subscription management, PWA install and manifest details, audio recording with `MediaRecorder` and waveform rendering, WebGL shader lenses, server-validated game logic in Postgres functions, a PIN and single-device session model, `visualViewport` keyboard-aware layout, scroll pagination without position jump, and an animation that has to run on 2 GB phones.

The constraint of "no framework, no dependencies" turned out to be a feature: the app loads from the phone's own storage, updates quietly, and runs on almost anything with a browser.

---

<div align="center">

Built by [Satyam](https://github.com/satyam-64136) &nbsp;·&nbsp; BTech CS @ DIT University, Dehradun

</div>
