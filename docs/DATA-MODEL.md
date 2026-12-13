# Data model

Everything the code reads, writes or calls, found by reading the source. Column lists are the columns the client is known to use; a table may have more.

- [Overview](#overview)
- [Core tables](#core-tables)
- [Server functions (RPC)](#server-functions-rpc)
- [Game tables](#game-tables)
- [Realtime channels](#realtime-channels)
- [Storage](#storage)
- [On the phone](#on-the-phone)
- [Rebuilding the backend](#rebuilding-the-backend)

---

## Overview

```mermaid
erDiagram
  AUTH_USERS ||--o| SESSIONS : "auth_uid"
  SESSIONS ||--o{ MESSAGES : "sender is user_name"
  MESSAGES ||--o{ MESSAGES : "reply_to"
  SESSIONS ||--o| PUSH_SUBSCRIPTIONS : "username"
  SESSIONS ||--o| PRESENCE : "username"

  AUTH_USERS {
    uuid id
  }
  SESSIONS {
    text user_name
    uuid auth_uid
  }
  MESSAGES {
    uuid id PK
    text sender
    text content
    text image_url
    uuid reply_to FK
    boolean seen
    jsonb reactions
    boolean deleted
    boolean voice
    boolean video
    boolean edited
    timestamptz created_at
  }
  PRESENCE {
    text username PK
    timestamptz last_seen
    boolean online
  }
  SETTINGS {
    text key PK
    text value
  }
  PUSH_SUBSCRIPTIONS {
    text username
    jsonb subscription
    timestamptz updated_at
  }
```

`SETTINGS` stands alone: it is a key and value store shared by both phones.

---

## Core tables

| Table | Purpose | Realtime | Notes |
|---|---|---|---|
| `messages` | Every chat message, media message, ring and reaction | yes | `reactions` is `{emoji: count}`. Deleting sets `deleted`, so the bubble stays as "this message was deleted". The content `[imy-ring]` is a ring, not text. |
| `presence` | Online flag and last seen per person | yes | Written every 30 s while the app is visible. A row flagged online is treated as offline if `last_seen` is older than 45 s. |
| `settings` | Shared appearance | yes | Keys in use: `theme` (a theme id) and `background` (wallpaper URL, empty string clears it). |
| `push_subscriptions` | Web Push subscriptions, one per subscribed device | no | Written through `save_push_subscription`, removed through `delete_push_subscription`, and deleted by the Edge Function (that exact endpoint) if the push service says it expired. |
| `sessions` | Which device is currently Satyam or Snks | yes (own row) | Holds `user_name` and `auth_uid`. A change to your row with a different `auth_uid` signs this device out. |

Reactions are tracked per device too: each phone remembers in `localStorage` which emojis it has used on a message, so tapping one you already used removes it instead of adding another.

---

## Server functions (RPC)

The browser calls these with `sb.rpc(name, args)`. The rules live in the database, so a modified browser cannot skip them.

### Account and media (5)

| Function | Arguments | Returns / purpose |
|---|---|---|
| `verify_pin` | `p_user`, `p_pin` | `"true"`, `"false"` or `"locked"` (too many tries) |
| `check_session` | `p_user` | `true` if the server agrees this device is that person |
| `open_view_once` | `p_id` | Opens a view-once photo, once |
| `save_push_subscription` | `p_sub` | Stores this device's push subscription |
| `delete_push_subscription` | `p_endpoint` | Removes this device's subscription (used when signed out) |

### Games (26)

| Game | Functions |
|---|---|
| Scribble | `scr_stroke`, `scr_now`, `scr_timeup`, `scr_new_round`, `scr_guess`, `scr_clear`, `scr_skip`, `scr_reset_score` |
| WildGuess | `wg_ask_question`, `wg_answer_question`, `wg_lock_animal`, `wg_submit_guess`, `wg_new_match` |
| Who Am I To You | `whoami_resync`, `whoami_add_clue`, `whoami_submit_guess`, `whoami_new_round` |
| Tic Tac Toe | `ttt_start_new_series`, `ttt_new_game`, `ttt_make_move` |
| Dots & Boxes | `dab_make_move`, `dab_new_game` |
| Bingo | `bng_submit`, `bng_pick`, `bng_new_game`, `bng_reset_score` |

---

## Game tables

Each game keeps its own state in tables the pages read, and changes it only by calling its functions.

```mermaid
flowchart LR
  subgraph SCR["Scribble"]
    s1["scr_match"]
    s2["scr_strokes"]
    s3["scr_guesses"]
    s4["scr_secret"]
  end
  subgraph WG["WildGuess"]
    w1["wg_match"]
    w2["wg_secrets"]
    w3["wg_questions"]
    w4["wg_guess_counts"]
  end
  subgraph WHO["Who Am I To You"]
    h1["whoami_match"]
  end
  subgraph TTT["Tic Tac Toe"]
    t1["ttt_match"]
  end
  subgraph DAB["Dots & Boxes"]
    d1["dab_match"]
  end
  subgraph BNG["Bingo"]
    b1["bng_match"]
    b2["bng_cards"]
  end
```

Tables with `secret` or `secrets` in the name (`scr_secret`, `wg_secrets`) hold the answer that only one player may see, which is one more reason the pages talk to functions rather than to the tables directly.

---

## Realtime channels

| Channel | Carries | Used by |
|---|---|---|
| `msgs-<timestamp>` | New, edited and deleted messages | Chat |
| `pres-rt` | Presence changes | Chat header |
| `typing2` | Broadcast event `typ` with the typer's name | Typing indicator |
| `settings-rt` | Theme and wallpaper changes | Themes, wallpaper |
| `sess-<name>` | Changes to your own `sessions` row | Single-device enforcement |
| `ring-rt` | Incoming rings | IMY ring |
| `<game>-<player>` | Changes to that game's tables | One channel per game via `games-live.js` |
| `tether-booth-room` | Broadcast and presence between the two phones | Photo Booth couple mode |

Every channel is created through the guard described in [FLOWS.md](FLOWS.md#4-realtime-connection-guard).

---

## Storage

| Bucket | Public | Contents |
|---|---|---|
| `images` | yes | Photos, videos, voice notes, audio files and the wallpaper. Photo Booth sends are named `chat_<time>.jpg`. |

Uploaded files never change, so the app marks them as cacheable for a year and the service worker keeps its own copy (cache-first, newest 300 files). The Photo Booth's upload and message policies are in `photobooth_policies.sql`.

---

## On the phone

```mermaid
flowchart TB
  subgraph LS["localStorage"]
    a["us_user: which person this phone is"]
    b["us_trusted_Name: skip the PIN pad if the server agrees"]
    c["us_theme: chosen theme"]
    d["us_push_saved and us_push_vapid_key: push set-up state"]
    e["us_install_dismissed: install banner hidden"]
    f["tether:ui: sound, volume, haptics and motion settings for games"]
    r1["us_recent_emojis: your five most recent reaction emojis"]
    r2["us_rxn_messageId: which emojis you used on that message, so a tap can toggle off"]
  end
  subgraph IDB["IndexedDB tether_cache v1"]
    g["store msgs: recent messages for an instant first paint"]
  end
  subgraph CS["Cache Storage us-v15"]
    h["App shell: HTML, JS, CSS, icons, manifest, pages.json"]
    i["CDN files: Supabase JS, fonts"]
    j["Chat media: newest 300 files"]
  end
```

Nothing sensitive is stored: the PIN is never saved, only the "trusted" flag, and the server decides whether that flag is still honoured.

---

## Rebuilding the backend

The repository holds the app, the Edge Functions and one SQL file. Two backend pieces exist only in the live Supabase project:

1. **Schema**: the `sessions` table, the 31 functions above, the game tables, indexes, Row Level Security policies and Realtime publication settings.
2. **The push webhook**: a Database Webhook on `messages` (INSERT) that calls the `push-notify` Edge Function. It is a dashboard setting, so note it down somewhere safe.

To capture both in the repo:

```bash
# schema, functions and policies of the public schema
supabase db dump --schema public -f supabase/schema.sql
```

For the webhook, open Supabase, Database, Webhooks, and write down its settings (table `messages`, event INSERT, the `push-notify` function URL). The function needs nothing else from it: it reads only the new row's `id` from the webhook body and then fetches the message itself.

| Webhook body (what the function reads) | Meaning |
|---|---|
| `type` | Must be `INSERT` |
| `table` | Must be `messages` |
| `record.id` | The new message to look up |

The function then sends `{ title, body }` for a normal message (title is the sender, body is the text or "Photo", "Voice message", "Video"), or `{ type: "ring", from }` when the content is `[imy-ring]`. Messages older than five minutes and deleted messages are ignored.
