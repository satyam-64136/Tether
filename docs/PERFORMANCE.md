# Performance and offline

How Tether stays fast on a 2 GB phone and on a slow connection. There are three ideas, and they reinforce each other:

1. **Serve from the phone first.** The app shell and its CDN files come from local storage. The network only refreshes them quietly afterwards.
2. **Draw less, and let the graphics chip do the rest.** The opening animation adapts to the phone and, on the weakest ones, does no per-frame JavaScript at all.
3. **Never stand in the app's way.** Nothing in the animation or the cache delays the app starting, and nothing keeps working once the app is ready.

- [The opening animation](#the-opening-animation)
- [Service worker strategy](#service-worker-strategy)
- [How updates reach phones](#how-updates-reach-phones)
- [Low-spec checklist](#low-spec-checklist)
- [Tuning knobs](#tuning-knobs)

---

## The opening animation

`tether-intro.js` draws a photo as a living ASCII portrait while the app starts. The photo is a 94 x 80 pixel cut-out (about 13 KB), one pixel per character at the finest setting, so the phone decodes almost nothing and never has to remove a background.

It always plays from the start, on every open and every reload. It leaves only when the app calls `TetherIntro.hide()` **and** the animation has run for its minimum time, so it never cuts itself short and never makes anyone wait longer than that minimum.

### Picking a level for the phone

```mermaid
flowchart TD
  A["Script starts"] --> B{"Data Saver on,<br/>or memory 2 GB or less?"}
  B -- "yes" --> L0["Level 0: lightest"]
  B -- "no" --> C{"Memory 4 GB or less,<br/>or 4 cores or fewer?"}
  C -- "yes" --> L1["Level 1: lean"]
  C -- "no" --> L2["Level 2: full"]
  R{"Reduced motion<br/>requested?"} -- "yes" --> L0
  A --> R
  L2 --> G["Speed check every frame"]
  L1 --> G
  G --> H{"After 8 frames: average cost over budget,<br/>or any frame over 60 ms?"}
  H -- "yes" --> D["Step down one level and rebuild"]
  D --> G
  H -- "no" --> OK["Stay"]
```

It never steps back up, because a phone that struggled once will struggle again. Browsers that do not report memory (Safari, Firefox) fall back to the core count, and the speed check covers the rest.

| | Level 2: full | Level 1: lean | Level 0: lightest |
|---|---|---|---|
| For | Modern phones | Mid-range, 4 GB or 4 cores | 2 GB phones, Data Saver, reduced motion |
| Characters redrawn per frame | about 2,000 | about 1,000 to 1,400 | **none** |
| Pixel density cap | 2x | 1.5x | 1.5x |
| Frame rate | the screen's | about 30 fps | no loop |
| Camera pull-back | yes, with drift | yes | simple CSS zoom |
| Breathing and drifting hair | yes | yes | no |
| Ripples and spotlight on touch | yes | yes | no |
| Fog behind the figure | animated | painted once | none |
| Glow (bloom) and bright flash | yes | no | no |

The character counts come from a simulated run on 360 x 640 and 390 x 844 screens. The lightest mode draws about 1,400 characters once (and about 770 scrambled ones once) and then stops.

### How the lightest mode works

Instead of redrawing text 30 or 60 times a second, it draws two pictures one time and lets the phone's graphics chip fade and zoom them. That work is independent of the main thread, so a busy app start-up cannot make it stutter.

```mermaid
flowchart LR
  subgraph Once["Drawn once, in two small steps"]
    FIN["Final portrait<br/>the real characters"]
    SCR["Scrambled copy<br/>random symbols, about half the cells"]
  end
  subgraph CSS["Animated by CSS only: transform and opacity"]
    Z["Zoom out from the face"]
    F1["Scrambled layer fades in,<br/>flickers, then fades out"]
    F2["Final portrait fades in"]
  end
  FIN --> F2
  SCR --> F1
  Z --- F1
  Z --- F2
```

### The timeline

Everything scales with one number, `SLOW` (currently 1.8). Times below are seconds from the moment the portrait starts.

```mermaid
gantt
  title Opening animation, full and lean levels
  dateFormat x
  axisFormat %S s
  section Portrait
  Characters decode from the face outward :a1, 450, 4500
  Camera pulls back and drifts            :a2, 0, 6660
  section Leaving
  Minimum play time before it may leave   :b1, 0, 5940
  Fade out once the app is ready          :crit, b2, 5940, 700
```

| Moment | When |
|---|---|
| First characters appear near the face | about 0.5 s |
| Last character settles | about 5 s |
| Camera pull-back finishes | about 6.7 s |
| Earliest the fade-out can begin | 5.9 s (`FULL_MS`) |
| Fade-out length | 0.7 s |

If the app takes longer than that to be ready, the portrait simply keeps living (breathing, drifting) until it is.

Reduced motion gets the lightest mode with the zoom and flicker removed, so the portrait just fades in gently. It is never skipped to the final frame.

### What happens when something goes wrong

| Situation | Behaviour |
|---|---|
| No network, or Supabase JS fails to load | The animation is replaced by a retry screen |
| Sign-in takes over 12 s | Retry screen |
| The loader is replaced by an error screen | The animation notices its canvas is gone and stops itself |
| The phone rotates, or a keyboard or address bar changes the height slightly | Ignored unless the size changes a lot, so the animation is never restarted by a small resize |
| Animation finishes and fades | Every timer, listener and canvas is released |

---

## Service worker strategy

`sw.js` decides, per request, where the answer comes from.

```mermaid
flowchart TD
  R["Request reaches the service worker"] --> A{"Supabase API?<br/>(.supabase.co)"}
  A -- "yes" --> P1["Pass straight through<br/>never cached"]
  A -- "no" --> B{"Chat media in Supabase Storage?"}
  B -- "yes" --> M["Cache first<br/>keep the newest 300 files"]
  B -- "no" --> C{"Our own site or a CDN host<br/>(jsDelivr, Google Fonts)?"}
  C -- "no" --> P2["Pass straight through<br/>link-preview proxy, GitHub API"]
  C -- "yes" --> D{"Asked for fresh data?<br/>cache: no-cache, no-store or reload"}
  D -- "yes" --> N["Network first,<br/>cache only as the offline fallback"]
  D -- "no" --> S["Stale while revalidate"]
  S --> S1{"Copy on the phone?"}
  S1 -- "yes" --> S2["Return it instantly<br/>and refresh it in the background"]
  S1 -- "no" --> S3["Fetch from the network, then keep it"]
```

| Resource | Strategy | Why |
|---|---|---|
| Supabase API (database, auth, realtime) | Never touched | A cached game board or message list is wrong data |
| Chat photos, voice, video | Cache first, newest 300 | Uploaded files never change, so never re-download them |
| App shell: `index.html`, scripts, CSS, icons, manifest, game pages | Stale while revalidate | Opens instantly, next open is already current |
| `pages.json` (the menu) | Network first when it asks for fresh data | New games should appear without delay, and the menu is cached for offline |
| Supabase JS and Google Fonts | Stale while revalidate, precached | Needed at every start, so they should never wait on the network |
| Link-preview proxy, GitHub API | Not cached | Nothing to gain, and previews are cheap |

Details that matter:

- **Pages are cached once per address.** Opening `/?ring=1&from=Snks` finds the same cached page as opening `/`, so a ring notification works offline.
- **CDN files are fetched with CORS** so the copies are ordinary, small, cacheable responses rather than opaque ones that count heavily against the phone's storage quota.
- **One missing file never blocks the install.** Each shell file is added to the cache on its own.
- **Redirected responses are never cached.**

---

## How updates reach phones

Two cases: a normal code change, and a change to the list of cached files.

```mermaid
sequenceDiagram
  autonumber
  participant GH as GitHub Pages
  participant SW as Service worker
  participant P as Open app
  actor U as You

  Note over GH: New version published
  U->>P: Open the app
  P->>SW: Request index.html
  SW-->>P: Cached (old) copy, instantly
  SW->>GH: Refresh in the background
  GH-->>SW: New copy, different ETag
  SW->>SW: Store it
  SW->>P: postMessage NEW_VERSION
  P->>P: Wait for the app to go to the background
  U->>P: Switch to another app
  P->>P: Reload, so the next open is the new version
```

The reload happens only when the app is hidden, never while someone is typing or in a game.

```mermaid
flowchart LR
  A["Change the CACHE name in sw.js<br/>when files are added or renamed"] --> B["Browser sees a new sw.js"]
  B --> C["Install: precache every shell file<br/>and the CDN files"]
  C --> D["skipWaiting, take control"]
  D --> E["Old caches deleted"]
  E --> F["Page reloads when hidden"]
```

You only bump `CACHE` when you add or rename a file in the list at the top of `sw.js`. Editing an existing file needs nothing: the background refresh picks it up.

---

## Low-spec checklist

What the design does so that a 2 GB phone is comfortable.

| Cost | What was done |
|---|---|
| Decoding a big photo | A 13 KB pre-sized cut-out, no on-device background removal |
| Redrawing text every frame | Level 0 draws once and animates with CSS only |
| Main-thread competition with app start-up | CSS animation runs off the main thread, and no loop exists at level 0 |
| Per-character style changes | Characters of the same colour are grouped and drawn together |
| Per-character transparency | The soft edge is mixed into the colour instead |
| Heavy blur filters | The glow is a small copy scaled up, only at level 2 |
| High pixel density | Capped at 1.5x on lean and lightest, 2x on full |
| Memory | Two small canvases at level 0, everything freed after the fade |
| Network at start-up | App shell, Supabase JS and fonts served from local storage |
| Waiting on the network to show anything | Stale while revalidate: the phone's copy is shown first |
| Re-downloading chat media | Cache first, never revalidated, newest 300 kept |
| Slow first message screen | Messages shown from IndexedDB instantly, synced after |
| Reconnect storms | Generation-token guard, backoff with jitter, coalesced catch-up |
| Idle games using the battery | `TetherLive` stops every timer and channel when nobody is looking |
| Tiny screens | `backdrop-filter` stripped at 360 px and below, and `prefers-reduced-motion` respected |

---

## Tuning knobs

| Where | Setting | Effect |
|---|---|---|
| `tether-intro.js` | `SLOW` | Speed of the whole animation: 1 is fast, 2 is twice as slow. All timings and the CSS durations follow it. |
| `tether-intro.js` | `FULL_MS` | Shortest the animation plays before it may fade. It is `3300 * SLOW` by default. |
| `tether-intro.js` | `BUDGET` | Frame cost (ms) above which a level steps down. |
| `tether-intro.js` | `MIN_DT` | Minimum time between drawn frames at each level. |
| `tether-intro.js` | the first `level` rule | Which phones start at which level. |
| `sw.js` | `CACHE` | Bump when the list of cached files changes. |
| `sw.js` | `MAX_MEDIA_ENTRIES` | How many chat media files are kept (300). |
| `sw.js` | `CDN_HOSTS`, `CDN_ASSETS` | Third-party files kept on the phone. |
