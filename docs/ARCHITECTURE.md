# Architecture

Tether is two static web pages' worth of idea scaled up: a single-page chat app, a set of sub-pages that open on top of it, and a service worker, all served as plain files from GitHub Pages. Everything stateful lives in Supabase.

- [1. System context](#1-system-context)
- [2. Client modules](#2-client-modules)
- [3. Runtime layers](#3-runtime-layers)
- [4. Security model](#4-security-model)
- [5. Deployment and updates](#5-deployment-and-updates)
- [6. Code composition](#6-code-composition)
- [7. Design decisions](#7-design-decisions)

---

## 1. System context

Who talks to whom.

```mermaid
flowchart LR
  subgraph Phones["Two phones, each an installed PWA"]
    PA["Satyam's phone<br/>chat, pages, service worker"]
    PB["Snks's phone<br/>chat, pages, service worker"]
  end

  subgraph Static["Static hosting"]
    GH["GitHub Pages<br/>HTML, JS, CSS, icons"]
    CDN["CDNs<br/>Supabase JS, Google Fonts"]
  end

  subgraph SB["Supabase project"]
    AUTH["Auth<br/>anonymous sign-in"]
    DB[("Postgres<br/>tables, RLS, RPC functions")]
    RT["Realtime<br/>Postgres changes and broadcast"]
    ST[("Storage<br/>images bucket")]
    EF["Edge Function<br/>push-notify"]
  end

  PS["Browser push service<br/>FCM, APNs, Mozilla"]
  PX["Link-preview proxy"]

  GH -->|"app files"| PA
  GH -->|"app files"| PB
  CDN -->|"libraries, fonts"| PA
  CDN -->|"libraries, fonts"| PB
  PA --> AUTH
  PB --> AUTH
  PA <-->|"select, insert, RPC"| DB
  PB <-->|"select, insert, RPC"| DB
  DB --> RT
  RT -->|"live changes"| PA
  RT -->|"live changes"| PB
  PA -->|"upload photo, voice, video"| ST
  PB -->|"upload photo, voice, video"| ST
  ST -->|"public URLs"| PA
  ST -->|"public URLs"| PB
  DB -->|"message inserted"| EF
  EF -->|"VAPID-signed push"| PS
  PS -->|"push event"| PA
  PS -->|"push event"| PB
  PA -->|"fetch page title and image"| PX
```

Two things to notice:

- **There is no application server of our own.** The browser talks to Supabase directly. The "server logic" is Postgres functions (RPC) and one Edge Function.
- **The two phones never talk to each other.** They both talk to Supabase, and Realtime carries changes from one to the other. The one exception is the Photo Booth's couple mode, which uses a Realtime broadcast room for live coordination.

---

## 2. Client modules

What each file is responsible for, and what it depends on.

```mermaid
flowchart TB
  subgraph Shell["App shell"]
    IDX["index.html<br/>chat app: UI, logic, themes"]
    INTRO["tether-intro.js<br/>opening ASCII animation"]
    SW["sw.js<br/>cache, push, notifications"]
    MAN["manifest.json"]
  end

  subgraph Pages["Sub-page system"]
    TP["tether-pages.js<br/>menu and slide-up sheet"]
    PJ["pages.json<br/>menu list"]
    BP["build-pages-index.js<br/>writes pages.json"]
  end

  subgraph Shared["Shared framework"]
    UI["games-ui.js<br/>icons, sound, haptics,<br/>settings, viewport"]
    LIVE["games-live.js<br/>live-sync hub"]
    CSS["games.css<br/>design tokens"]
  end

  subgraph Sub["Sub-pages"]
    G1["scribble.html"]
    G2["wildguess.html"]
    G3["whoami.html"]
    G4["tictactoe.html"]
    G5["dotsandboxes.html"]
    G6["bingo.html"]
    PB2["photobooth.html"]
    LENS["booth-lens.js<br/>WebGL lenses, overlays"]
  end

  IDX --> INTRO
  IDX --> TP
  IDX -. registers .-> SW
  IDX -. linked .-> MAN
  BP --> PJ
  PJ --> TP
  TP -->|"opens in iframe sheet"| G1
  TP --> G2
  TP --> G3
  TP --> G4
  TP --> G5
  TP --> G6
  TP --> PB2
  G1 --> UI
  G2 --> UI
  G3 --> UI
  G4 --> UI
  G5 --> UI
  G6 --> UI
  PB2 --> UI
  G1 --> LIVE
  G2 --> LIVE
  G3 --> LIVE
  G4 --> LIVE
  G5 --> LIVE
  G6 --> LIVE
  G1 --> CSS
  PB2 --> LENS
```

Inside `index.html` the code is organised in labelled sections. The main ones, in file order:

| Section | Responsibility |
|---|---|
| Layout engine | Keeps header, messages and input in the right place as the keyboard opens (batched reads, then writes, in `requestAnimationFrame`) |
| Boot | Loads Supabase JS, signs in anonymously, starts the app, tells the intro to leave |
| Themes, Background, Settings | Ten themes and the shared wallpaper, synced through the `settings` table |
| Lock / PIN, Session | The PIN pad, `verify_pin`, and single-device enforcement |
| Presence | Online and last-seen, typing indicator |
| Message cache (IndexedDB) | Shows the last messages instantly on open |
| Realtime and Realtime guard | Subscriptions with generation tokens, backoff, and catch-up |
| Send (optimistic) | Local echo, upload progress, retry |
| Seen receipts | Marks seen only when a message is actually on screen |
| Reply, Edit, Reactions, Multi-select | Message actions |
| Link detection | Finds URLs and fetches previews |
| Voice messages, Audio files | Recording, waveform, playback, seeking |
| IMY ring | Ring button, alarm, ring screen |
| Lightbox, Media gallery, Photo editor | Viewing, browsing and editing media |
| Notifications, Install, Storage cleanup | Push setup, install prompt, manual cleanup |
| Service worker registration | Registers `sw.js` and applies updates |

---

## 3. Runtime layers

The same app seen as layers. Data flows down on writes and up on live changes.

```mermaid
flowchart TB
  L1["Presentation<br/>screens, bubbles, sheets, animations, themes"]
  L2["Interaction<br/>gestures, keyboard-aware layout, recording, editor"]
  L3["State and sync<br/>optimistic send, realtime guard, seen tracking, catch-up"]
  L4["Local storage<br/>IndexedDB messages, localStorage keys, Cache Storage"]
  L5["Network<br/>Supabase client, service worker fetch handler"]
  L6["Backend<br/>Auth, Postgres, Realtime, Storage, Edge Function"]

  L1 --> L2 --> L3 --> L4 --> L5 --> L6
  L6 -. "live changes" .-> L3
  L4 -. "instant first paint" .-> L1
```

---

## 4. Security model

What is checked where. The browser is never trusted with anything that matters.

```mermaid
flowchart TD
  A["Open app"] --> B["Anonymous Supabase sign-in<br/>gives this device an auth id"]
  B --> C{"Known identity on this device<br/>and trusted flag set?"}
  C -- "no" --> D["Pick Satyam or Snks"]
  D --> E["PIN pad"]
  C -- "yes" --> F["check_session RPC<br/>does the server agree this device is this person?"]
  F -- "yes" --> G["Chat opens"]
  F -- "no" --> E
  E --> H["verify_pin RPC<br/>checked on the server"]
  H -- "true" --> I["Server links this device's auth id<br/>to the person in sessions"]
  I --> G
  H -- "locked" --> J["Too many tries: wait"]
  H -- "false" --> K["Wrong PIN"]
  G --> L["Subscribe to sessions row"]
  L --> M{"Another device logs in<br/>as the same person?"}
  M -- "yes" --> N["This device is kicked out<br/>trusted flag cleared, push removed,<br/>back to the PIN pad"]
  M -- "no" --> L
```

> The bodies of `verify_pin`, `check_session` and the other functions live in the database, not in this repository. Where this page says what they do on the server, it is read from how the browser uses them and from the SQL policies in the repo.

| Concern | How it is handled |
|---|---|
| Who are you? | PIN checked by `verify_pin` on the server. The browser only sends the digits and gets `true`, `locked` or `false` back. |
| Guessing the PIN | The server answers `locked` after too many tries, so brute force is rate limited. |
| Two devices as one person | A `sessions` row ties a person to one auth id. A new login replaces it and Realtime tells the old device to lock itself. |
| Who wrote this? | Database policies compare the sender to the `sessions` row, for example the booth's insert policy in `photobooth_policies.sql`. |
| Game cheating | Game moves are Postgres functions (`ttt_make_move`, `dab_make_move`, ...). The browser asks, the database applies the rules. |
| Secrets in the browser | Only the Supabase anon key and the public VAPID key. The service role key and VAPID private key exist only inside the Edge Function. |
| Stale data | The service worker never caches Supabase API traffic, so a game can never be rolled back by an old cached response. |
| One-time photos | Opened through `open_view_once`, a server call, not by reading the file directly. |

---

## 5. Deployment and updates

```mermaid
flowchart LR
  DEV["Edit code"] --> GIT["git push to main"]
  GIT --> GHP["GitHub Pages<br/>serves the new files"]
  GIT --> ACT{"An .html file or<br/>build-pages-index.js changed?"}
  ACT -- "yes" --> WF["GitHub Action<br/>node build-pages-index.js"]
  WF --> PJ{"pages.json changed?"}
  PJ -- "yes" --> COM["Action commits pages.json"]
  COM --> GHP
  GHP --> PH["Phones refresh files in the background"]
  PH --> NEW["Open app is told NEW_VERSION"]
  NEW --> RL["Reloads the next time it goes to the background"]
```

The update path from the phone's side is drawn in [PERFORMANCE.md](PERFORMANCE.md#how-updates-reach-phones).

Backend changes are separate:

| Change | How |
|---|---|
| Edge Function | `supabase functions deploy push-notify --no-verify-jwt` |
| Database | SQL editor or migrations (see [DATA-MODEL.md](DATA-MODEL.md#rebuilding-the-backend)) |
| App files | `git push`, nothing else |

---

## 6. Code composition

Lines of code by area (about 12,700 in total).

```mermaid
pie showData title Lines of code by area
  "Chat app (index.html)" : 5787
  "Games (6 pages)" : 3368
  "Photo Booth and lenses" : 1191
  "Shared UI, live sync, CSS" : 991
  "Opening animation" : 557
  "Pages system" : 384
  "Service worker" : 272
  "Edge Functions" : 124
```

---

## 7. Design decisions

| Decision | Why |
|---|---|
| No framework, no build step | One file to read, nothing to install, loads from the phone's own storage, and every update is just a file change. |
| Supabase instead of a custom server | Auth, Postgres, Realtime, Storage and push relay are all there, and a two-person app should not need a server to maintain. |
| Game rules in Postgres functions | Both phones must always agree, and a browser can be edited. The database is the one referee. |
| Realtime guard with generation tokens | Replacing a channel reports `CLOSED` for the old one. Treating that as a dropped connection caused endless re-subscribe loops. A token per channel makes intentional replacements invisible. |
| Optimistic send | The message shows instantly and uploads in the background, so a slow connection feels fast and a failure is retryable. |
| Seen only when seen | Marking read when the app is merely open produced "seen" before anyone looked. Receipts now wait until the bubble is on screen in the foreground. |
| Stale-while-revalidate for the app shell | Opening the app should never wait on the network. The phone's copy is shown at once and refreshed behind the scenes. |
| Live API never cached | A cached game board is a wrong game board. |
| Chat media cache-first, capped | Uploaded media never changes, so re-downloading it only wastes data. The cap stops it filling the phone. |
| Pages found by meta tags | Adding a game means adding a file. The menu builds itself. |
| One CSS-driven lightest mode for the intro | On a 2 GB phone, JavaScript animating during app start-up competes with the app itself. The graphics chip does the work instead. |
