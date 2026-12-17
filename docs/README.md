# Tether documentation

Everything here is written from the code itself. Diagrams are [Mermaid](https://mermaid.js.org/), which GitHub renders directly in the page, so there are no images to keep in sync.

## Reading order

| # | Document | Read it to learn |
|---|---|---|
| 1 | [ARCHITECTURE.md](ARCHITECTURE.md) | What the pieces are and how they connect: system context, module map, security model, deployment |
| 2 | [FLOWS.md](FLOWS.md) | What happens, step by step: launch, login, sending, realtime, push, ring, view-once, voice, caching |
| 3 | [DATA-MODEL.md](DATA-MODEL.md) | Every table, server function, realtime channel, storage bucket and on-device key |
| 4 | [GAMES-AND-PAGES.md](GAMES-AND-PAGES.md) | The auto-menu page system, the shared game framework, each game, the Photo Booth |
| 5 | [PERFORMANCE.md](PERFORMANCE.md) | The opening animation, device tiers, the service worker strategy, how updates reach phones |
| 6 | [MENU.md](MENU.md) | The slide-out menu: layout, tabs, how to add an item |
| 7 | [ICON-PROMPTS.md](ICON-PROMPTS.md) | Image-generator prompts for the app icon and every menu icon, and the script that makes all the sizes |

## The app in one picture

```mermaid
flowchart TB
  U(("You")) --> APP["Tether PWA on your phone"]
  APP --> CHAT["Chat<br/>text, photos, video, voice,<br/>view-once, ring"]
  APP --> PAGES["Pages<br/>6 games and the Photo Booth"]
  APP --> SYS["System<br/>lock, themes, push,<br/>offline cache"]
  CHAT --> SUPA[("Supabase<br/>auth, database, realtime,<br/>storage, edge function")]
  PAGES --> SUPA
  SYS --> SUPA
  APP --> SW["Service worker<br/>local cache and push"]
```

## Conventions used in these docs

- **Satyam** and **Snks** are the two identities the app knows.
- **RPC** means a Postgres function called through Supabase (`sb.rpc('name', ...)`). The browser asks, the database decides.
- **Realtime** means Supabase Realtime: Postgres changes pushed to the phones over a WebSocket.
- **SW** is the service worker, `sw.js`.

## Things the repository does not contain yet

Two pieces of the backend live only in the live Supabase project, so the repo alone cannot rebuild it:

1. The SQL for the `sessions` table, the PIN and session functions, and the game tables and their functions.
2. The Database Webhook (table `messages`, event INSERT) that calls the `push-notify` Edge Function. It is a dashboard setting, not code.

[DATA-MODEL.md](DATA-MODEL.md#rebuilding-the-backend) says how to export both.
