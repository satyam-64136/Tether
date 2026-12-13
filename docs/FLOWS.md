# Flows

Step-by-step diagrams of how the app behaves. Each one is drawn from the code. Where a step happens inside a database function that is not in this repository, the diagram says so.

1. [App launch](#1-app-launch)
2. [Sign-in and single-device enforcement](#2-sign-in-and-single-device-enforcement)
3. [Sending a message](#3-sending-a-message)
4. [Realtime connection guard](#4-realtime-connection-guard)
5. [Opening the chat: cache and pagination](#5-opening-the-chat-cache-and-pagination)
6. [Push notifications](#6-push-notifications)
7. [IMY ring](#7-imy-ring)
8. [View-once photos](#8-view-once-photos)
9. [Voice messages](#9-voice-messages)
10. [Photos and the photo editor](#10-photos-and-the-photo-editor)
11. [Themes, wallpaper, presence and typing](#11-themes-wallpaper-presence-and-typing)
12. [Keyboard-aware layout](#12-keyboard-aware-layout)
13. [Notification check](#13-notification-check)

---

## 1. App launch

From tapping the icon to the first message on screen. The opening animation runs the whole time, and the app only asks it to leave once everything is ready.

```mermaid
sequenceDiagram
  autonumber
  actor U as You
  participant SW as Service worker
  participant P as index.html
  participant I as tether-intro.js
  participant S as Supabase

  U->>P: Tap the app icon
  P->>SW: Request index.html
  SW-->>P: Cached copy at once
  SW->>SW: Refresh the cache in the background
  P->>I: Script starts, draws the ASCII portrait
  P->>SW: Request Supabase JS from the CDN
  SW-->>P: Cached copy
  P->>S: Restore session or sign in anonymously
  alt Connected within 12 s
    S-->>P: Auth id
    P->>P: boot(): themes, install state
    P->>I: hide()
    Note over I: Waits until the animation has played<br/>for its minimum time, then fades out
    I-->>U: Fade to the app
    P->>P: Saved person on this device?
    alt Trusted and server agrees (check_session)
      P-->>U: Chat opens
    else Not trusted
      P-->>U: PIN pad, or the Satyam / Snks picker on first run
    end
  else Timeout or no network
    P-->>U: Retry screen (replaces the animation)
  end
```

The animation's own timeline is in [PERFORMANCE.md](PERFORMANCE.md#the-timeline).

---

## 2. Sign-in and single-device enforcement

Only one phone can be Satyam at a time, and only one can be Snks.

```mermaid
sequenceDiagram
  autonumber
  participant A as Phone A, already signed in
  participant S as Supabase
  participant B as Phone B, new sign-in

  Note over A,S: A is subscribed to its own sessions row
  B->>S: verify_pin(person, PIN)
  alt Correct
    S-->>B: "true"
    Note over S: sessions row for this person now<br/>holds Phone B's auth id
    S-->>A: Realtime: sessions row changed
    A->>A: auth id differs from mine, so kickOut()
    A->>A: Clear trusted flag, remove push subscription
    A-->>A: "Signed in on another device" overlay, then PIN pad
  else Too many wrong tries
    S-->>B: "locked"
    B-->>B: "Too many tries. Wait a bit."
  else Wrong
    S-->>B: "false"
    B-->>B: "Wrong PIN. Try again."
  end
```

The browser remembers a "trusted" flag per person in `localStorage`. On each launch it only skips the PIN pad if `check_session` confirms the server still agrees.

---

## 3. Sending a message

Text, photos, video, voice and files all take the same path: show it immediately, finish the work in the background, replace the placeholder when it lands.

```mermaid
sequenceDiagram
  autonumber
  actor U as You
  participant UI as Chat screen
  participant ST as Supabase Storage
  participant DB as messages table
  participant RT as Realtime
  participant O as Other phone

  U->>UI: Press send
  UI->>UI: Local echo: bubble appears, state "sending"
  opt Has media
    UI->>ST: Upload file, with real progress
    ST-->>UI: Public URL
  end
  UI->>DB: insert message (with media URL if any)
  alt Saved
    DB-->>UI: Row with id
    UI->>UI: Replace the echo with the saved message, single tick
  else Failed
    UI->>UI: Mark "failed", offer retry
  end
  DB->>RT: Change event
  RT-->>O: New message
  O->>O: Draw bubble, play chime if app is open
  Note over O: Marked seen only when the bubble is on screen<br/>while the app is in the foreground
  O->>DB: update seen = true
  DB->>RT: Change event
  RT-->>UI: Single tick becomes a double tick
```

Message ticks: a single tick means sent, a double tick means seen.

### When does a message count as "seen"?

```mermaid
flowchart TD
  A["New message from the other person"] --> B{"App in the foreground?"}
  B -- "no" --> W["Wait"]
  B -- "yes" --> C{"Bubble scrolled into view?"}
  C -- "no" --> W
  C -- "yes" --> D["Mark seen in the database"]
  W -->|"app returns to foreground<br/>or user scrolls"| B
```

---

## 4. Realtime connection guard

Live updates must survive flaky mobile networks without ever looping or flickering. The lesson behind this design: replacing a channel on purpose makes Supabase report `CLOSED` for the old one, and treating that as a dropped connection started an endless chain of re-subscribes.

```mermaid
stateDiagram-v2
  [*] --> Joining: begin(channel), new generation token
  Joining --> Live: SUBSCRIBED
  Joining --> Backoff: error or timeout
  Live --> Backoff: real drop of the current channel
  Live --> Joining: replaced on purpose (new token)
  Backoff --> Joining: wait grows each try, with jitter
  Live --> CatchUp: app returns to foreground
  CatchUp --> Live: fetch only the missed rows, no re-render
  Live --> [*]: stop()

  note right of Joining
    A status event from an OLD generation
    is ignored. Only the newest token counts.
  end note
```

The games use the same idea in `games-live.js`, with more: one channel per game however many tables it watches, a join watchdog, a calm "Reconnecting" label that appears only if an outage lasts a moment, catch-ups that never cancel each other (they coalesce into one follow-up run), and a full shutdown when nobody is looking.

```mermaid
flowchart LR
  E1["Change event"] --> C{"Catch-up already<br/>running?"}
  C -- "no" --> R["Run it now"]
  C -- "yes" --> F["Fold into one follow-up run"]
  R --> D{"Anything arrived<br/>meanwhile?"}
  D -- "yes" --> R
  D -- "no" --> Done["Idle"]
  F --> R
```

---

## 5. Opening the chat: cache and pagination

The chat shows something the instant it opens, then catches up.

```mermaid
flowchart TD
  A["Chat opens"] --> B["Read cached messages<br/>from IndexedDB"]
  B --> C["Draw them at once"]
  C --> D["Fetch the newest 25 from the server"]
  D --> E["Merge into the list, update the cache"]
  E --> F["Subscribe to live changes"]
  F --> G(["Chat is live"])
  G --> H{"User scrolls to the top?"}
  H -- "yes" --> I["Remember scrollHeight"]
  I --> J["Fetch the previous 25"]
  J --> K["Prepend bubbles"]
  K --> L["Set scrollTop = old scrollTop + height added"]
  L --> G
  H -- "no" --> G
```

Step L is why the view never jumps when older messages load above it.

---

## 6. Push notifications

Notifications must arrive when the app is closed, without ever showing twice.

### Subscribing (once per phone, when you choose to turn it on)

```mermaid
sequenceDiagram
  participant U as You
  participant P as Page
  participant SW as Service worker
  participant PS as Browser push service
  participant S as Supabase

  U->>P: Turn on notifications
  P->>P: Ask for browser permission (never automatic)
  P->>SW: pushManager.subscribe with the public VAPID key
  SW->>PS: Create subscription
  PS-->>P: Subscription object
  P->>S: save_push_subscription(subscription)
  S-->>P: Stored in push_subscriptions
```

### Delivering

```mermaid
sequenceDiagram
  autonumber
  participant DB as Supabase database
  participant EF as Edge Function push-notify
  participant PS as Browser push service
  participant SW as Service worker
  participant P as Page, if open
  actor U as Recipient

  Note over DB: A Database Webhook on messages INSERT<br/>calls the function (a dashboard setting, see DATA-MODEL)
  DB->>EF: { type: INSERT, table: messages, record: { id } }
  EF->>DB: Load the message by id (the webhook body is never trusted)
  EF->>EF: Skip if older than 5 minutes, deleted, or nothing to show
  EF->>DB: Find the subscriptions of everyone except the sender
  alt No subscription
    EF-->>DB: Nothing to send
  else Has some
    EF->>PS: web-push for each, signed with the private VAPID key
    alt Push service says 404 or 410 (expired)
      EF->>DB: Delete that exact subscription
    end
  end
  PS->>SW: push event
  SW->>SW: Is any app window visible?
  alt Message and app visible
    SW-->>SW: Do nothing, the app already shows it live
  else Message and app hidden or closed
    SW->>U: Notification (tag groups them, so no pile-up)
  else Ring
    Note over SW,U: See the ring flow
  end
  U->>SW: Tap the notification
  SW->>P: Focus the existing window, or open the app
```

### Notification when the app is open but hidden

```mermaid
flowchart LR
  M["Live message arrives<br/>while the tab is hidden"] --> PM["Page posts SHOW_NOTIF<br/>to the service worker"]
  PM --> V{"Any window visible?"}
  V -- "no" --> N["showNotification"]
  V -- "yes" --> X["Nothing"]
```

Two rules keep it clean: everything goes through the service worker (no `new Notification()` in the page), and the worker checks visibility before it shows anything. Clearing happens through `CLEAR_NOTIF` when you open the app.

---

## 7. IMY ring

One button, one loud "I'm thinking of you".

```mermaid
sequenceDiagram
  autonumber
  actor A as Sender
  participant DB as messages table
  participant EF as push-notify
  participant SW as Receiver's service worker
  participant P as Receiver's app
  actor R as Receiver

  A->>DB: insert message with content [imy-ring]
  A-->>A: Toast "ring sent", short vibration
  DB->>EF: Webhook for the new row, content is [imy-ring]
  EF->>SW: Push
  alt App open and visible
    SW->>P: postMessage DO_RING
    P-->>R: Ring screen and loud alarm
  else App closed or hidden
    SW->>R: Notification that stays until tapped, long vibration
    SW->>P: Open or navigate to the app with ?ring=1&from=name
    P-->>R: Ring screen and loud alarm on load
  end
  R->>P: Dismiss
  P-->>P: Alarm stops
```

The alarm is generated with the Web Audio API, two alternating square-wave tones, so there is no audio file to load and it cuts through silent mode on Android.

---

## 8. View-once photos

```mermaid
sequenceDiagram
  autonumber
  actor S as Sender
  participant ST as Storage
  participant DB as Database
  participant R as Receiver's chat
  actor U as Receiver

  S->>ST: Upload photo
  S->>DB: insert message flagged view-once
  DB-->>R: Realtime: new message
  R-->>U: Bubble "tap to view", no preview
  U->>R: Tap
  R->>DB: open_view_once(message id)
  alt Server allows it
    DB-->>R: Access to the photo, recorded as opened
    R-->>U: Full-screen viewer
    U->>R: Close
    R-->>U: Bubble shows it was opened
  else Already opened
    DB-->>R: Refused
    R-->>U: Cannot be opened again
  end
```

The function body is in the database. The client only asks, and shows what the server answers.

---

## 9. Voice messages

```mermaid
flowchart TD
  A["Hold the mic button"] --> B["Ask for the microphone"]
  B --> C["MediaRecorder starts"]
  C --> D["Live waveform drawn on a canvas"]
  D --> E{"Release"}
  E --> F["Stop recording, build the audio file"]
  F --> G["Optimistic bubble with waveform"]
  G --> H["Upload to Storage"]
  H --> I["Insert message flagged voice"]
  I --> J["Realtime to the other phone"]
  J --> K["Tap to play or stop"]
  K --> L["Tap or drag the waveform to seek"]
```

Audio files picked from the phone take the same upload path and show as a document-style preview.

---

## 10. Photos and the photo editor

```mermaid
flowchart TD
  A["Attach one or more photos"] --> B{"How many?"}
  B -- "one" --> C["Open the editor"]
  B -- "several" --> C2["Preview as one bundle"]
  C --> D["Crop, draw, add text"]
  D --> E["Bake every edit onto a canvas"]
  E --> F["Optimistic send"]
  C2 --> F
  F --> G["Upload with progress"]
  G --> H["Insert message(s)"]
  H --> I["Bundle shows as one album on both phones"]
  I --> J["Tap to open the lightbox"]
  J --> K["Pinch, double-tap zoom, pan,<br/>swipe through the album, download"]
```

Everything shared is also browsable in the media gallery, and any photo, video or audio can be saved to the phone.

---

## 11. Themes, wallpaper, presence and typing

Small shared state, all carried by Realtime.

```mermaid
sequenceDiagram
  participant A as Phone A
  participant S as Supabase
  participant B as Phone B

  rect rgb(245, 235, 238)
  Note over A,B: Theme and wallpaper
  A->>A: Pick a theme, save to localStorage, repaint, update status bar colour
  A->>S: upsert settings key theme
  S-->>B: Realtime settings change
  B->>B: Apply the same theme
  A->>S: Upload wallpaper to Storage, upsert settings key background
  S-->>B: Realtime settings change
  B->>B: Load and show the wallpaper
  end

  rect rgb(235, 240, 245)
  Note over A,B: Presence
  loop every 30 s while the app is visible
    A->>S: upsert presence with last_seen
  end
  S-->>B: Realtime presence change
  B->>B: Online if flagged online and last_seen under 45 s old, else "last seen ..."
  end

  rect rgb(238, 245, 238)
  Note over A,B: Typing
  A->>B: Broadcast on the typing2 channel while typing
  B->>B: Show "is typing..." in the header, back to presence after about 2 s of silence
  end
```

The 45-second stale check is what keeps "online" honest after a phone is killed or crashes, since a dead app can never send "offline".

---

## 12. Keyboard-aware layout

Every part of the chat is `position: fixed`, so the page itself never scrolls. A layout engine positions the parts by hand whenever the visible area changes.

```mermaid
flowchart LR
  EV["visualViewport resize or scroll<br/>(keyboard opens, rotation)"] --> RAF["Queue one requestAnimationFrame"]
  RAF --> RD["READ phase<br/>measure viewport and elements,<br/>no writes"]
  RD --> WR["WRITE phase<br/>pin header to the top of the visible area,<br/>size the messages area,<br/>dock the input above the keyboard"]
  WR --> DONE["One layout, no thrashing"]
```

Reading everything first and writing afterwards avoids forced reflows, and the `requestAnimationFrame` throttle collapses a burst of resize events into a single update.

---

## 13. Notification check

When notifications do not arrive, the cause is one broken link in a chain. The Notification check (menu, Notifications, Check notifications) tests the links that live on the phone and says which one is broken. A notification that never arrives has the same symptom whichever link fails, so this is what tells them apart.

```mermaid
flowchart TD
  A["Open Check notifications"] --> B{"Browser supports push?"}
  B -- "no" --> B1["Open Tether from its home-screen icon"]
  B -- "yes" --> C{"Permission allowed?"}
  C -- "blocked" --> C1["Phone settings, Apps, Tether, Notifications"]
  C -- "not asked" --> C2["Fix notifications asks for it"]
  C -- "allowed" --> D{"Signed in?"}
  D -- "no" --> D1["Sign in first"]
  D -- "yes" --> E{"Service worker running?"}
  E -- "no" --> E1["Close and reopen the app"]
  E -- "yes" --> F{"Push registration on this phone?"}
  F -- "none" --> F1["Fix notifications registers it"]
  F -- "yes" --> G{"Made with this app's key?"}
  G -- "no" --> G1["Fix notifications replaces it"]
  G -- "yes" --> H{"Saved on the server for this person?"}
  H -- "not confirmed" --> H1["Fix notifications saves it again"]
  H -- "yes" --> OK["Phone side is healthy"]
  OK --> S["If messages still do not arrive,<br/>the cause is on the server side"]
```

Fix notifications forgets the old registration, creates a fresh one with the app's key and saves it through `save_push_subscription`. If the server refuses, the exact error is shown on screen. The test button shows a notification through the service worker, which proves the phone can display one at all.

The server side has its own checks, described in [the push section](#6-push-notifications) and in the README: the Edge Function can report whether its keys match and who is subscribed, and can send a real test push.
