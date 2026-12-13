// Tether push relay: turns a new chat message into a Web Push notification for the other person.
// Deploy:  supabase functions deploy push-notify --no-verify-jwt
// Secrets: supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com
// Trigger: Database Webhook on table `messages`, event INSERT, pointing at this function.
//
// It also diagnoses itself. With your service-role key as a bearer token:
//   GET  .../push-notify?check=1               -> do the VAPID keys match? who is subscribed, and since when?
//   GET  .../push-notify?test=Satyam           -> sends a real test notification, returns the push service's answer
//   GET  .../push-notify?test=Satyam&kind=ring -> same, as a ring
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { Buffer } from "node:buffer";
import { createECDH } from "node:crypto";

export type Msg = {
  id: string; sender: string; content: string | null; image_url?: string | null;
  voice?: boolean | null; video?: boolean | null; deleted?: boolean | null; created_at: string;
};
export type PushSub = { endpoint: string; keys: { p256dh: string; auth: string } };
export type SubRow = { username: string; subscription: PushSub; updated_at?: string };
export type Deps = {
  adminKey: string;
  vapid: { subject: string; pub: string; priv: string };
  getMessage(id: string): Promise<Msg | null>;
  subsExcept(username: string): Promise<SubRow[]>;
  subsFor(username: string): Promise<SubRow[]>;
  allSubs(): Promise<SubRow[]>;
  dropSub(username: string, endpoint: string): Promise<void>;
  send(sub: PushSub, payload: string, opts: { TTL: number; urgency: string }): Promise<{ status: number; body?: string }>;
};

const RING = "[imy-ring]";
const MAX_AGE_MS = 5 * 60 * 1000;      // a webhook for a message older than this is not a live message

/** What to show for a message. null = nothing worth a notification. */
export function describe(m: Msg): { kind: "ring" } | { kind: "message"; title: string; body: string } | null {
  if (m.content === RING) return { kind: "ring" };
  if (m.deleted) return null;
  let body = (m.content ?? "").trim();
  if (!body) body = m.voice ? "🎤 Voice message" : m.video ? "🎥 Video" : m.image_url ? "📷 Photo" : "New message";
  if (body.length > 140) body = body.slice(0, 137) + "…";
  return { kind: "message", title: m.sender, body };
}

const b64u = (b: Uint8Array | Buffer) => Buffer.from(b).toString("base64url");
function derivePublicKey(priv: string): string {
  const e = createECDH("prime256v1");
  e.setPrivateKey(Buffer.from(priv, "base64url"));
  return b64u(e.getPublicKey());
}
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o, null, 2), { status, headers: { "content-type": "application/json" } });
const hostOf = (u: string) => { try { return new URL(u).host; } catch { return "?"; } };

export async function handle(req: Request, d: Deps): Promise<Response> {
  const url = new URL(req.url);
  const admin = req.headers.get("authorization") === `Bearer ${d.adminKey}`;

  // ── diagnostics (service-role key only) ──────────────────────────────
  if (req.method === "GET" || url.searchParams.has("check") || url.searchParams.has("test")) {
    if (!admin) return json({ error: "send your service-role key as: Authorization: Bearer <key>" }, 401);
    if (url.searchParams.has("test")) {
      const who = url.searchParams.get("test") ?? "";
      const kind = url.searchParams.get("kind") === "ring" ? "ring" : "message";
      const subs = await d.subsFor(who);
      if (!subs.length) return json({ ok: false, problem: `no subscription saved for "${who}". Open the app on that phone (signed in) and allow notifications.` });
      const payload = kind === "ring" ? { type: "ring", from: "Test" } : { title: "Tether test", body: "If you can read this, push works." };
      const out = [];
      for (const s of subs) out.push({ endpoint: hostOf(s.subscription.endpoint), ...(await d.send(s.subscription, JSON.stringify(payload), { TTL: 120, urgency: "high" })) });
      return json({ ok: out.every((r) => r.status >= 200 && r.status < 300), results: out });
    }
    let derived = "", match: boolean | null = null, err = "";
    try { if (d.vapid.priv) { derived = derivePublicKey(d.vapid.priv); match = !!d.vapid.pub && derived === d.vapid.pub; } } catch (e) { err = String(e); }
    const subs = await d.allSubs();
    return json({
      vapid: {
        publicKeySet: !!d.vapid.pub, privateKeySet: !!d.vapid.priv, subjectSet: !!d.vapid.subject,
        privateMatchesPublic: match, derivedPublicKey: derived || undefined, error: err || undefined,
        hint: match === false ? "The private key does not belong to the public key. Set VAPID_PUBLIC_KEY to the derivedPublicKey above AND use that same value as VAPID_PUBLIC_KEY in index.html, or set the matching private key." : undefined,
      },
      subscriptions: subs.map((s) => ({
        username: s.username, push_service: hostOf(s.subscription?.endpoint ?? ""),
        saved: s.updated_at, hoursAgo: s.updated_at ? Math.round((Date.now() - Date.parse(s.updated_at)) / 36e5) : undefined,
      })),
    });
  }

  // ── database webhook: a message was inserted ─────────────────────────
  let body: { type?: string; table?: string; record?: { id?: string } };
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  if (body.type !== "INSERT" || body.table !== "messages" || !body.record?.id) return json({ skipped: "not a new message" });

  // Never trust the webhook body: look the message up ourselves, so nobody can fake a notification
  const m = await d.getMessage(body.record.id);
  if (!m) return json({ skipped: "message not found" });
  if (Date.now() - Date.parse(m.created_at) > MAX_AGE_MS) return json({ skipped: "message too old" });
  const what = describe(m);
  if (!what) return json({ skipped: "nothing to show" });

  const subs = await d.subsExcept(m.sender);                 // everyone but the sender: no names written in here
  if (!subs.length) { console.log(`[push] no subscription for the recipient of message ${m.id}`); return json({ sent: 0, note: "recipient has no saved subscription" }); }
  const payload = what.kind === "ring"
    ? JSON.stringify({ type: "ring", from: m.sender })
    : JSON.stringify({ title: what.title, body: what.body });
  const opts = what.kind === "ring" ? { TTL: 120, urgency: "high" } : { TTL: 86400, urgency: "high" };

  const results = [];
  for (const s of subs) {
    const r = await d.send(s.subscription, payload, opts);
    if (r.status === 404 || r.status === 410) await d.dropSub(s.username, s.subscription.endpoint);   // expired: remove that exact one
    console.log(`[push] ${what.kind} -> ${s.username} via ${hostOf(s.subscription.endpoint)}: HTTP ${r.status}${r.body ? " " + r.body.slice(0, 200) : ""}`);
    results.push({ to: s.username, status: r.status });
  }
  return json({ sent: results.filter((r) => r.status >= 200 && r.status < 300).length, results });
}

// ── real wiring (only used when deployed) ──────────────────────────────
const env = (...n: string[]) => { for (const k of n) { const v = Deno.env.get(k); if (v) return v.trim(); } return ""; };
export function realDeps(): Deps {
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const vapid = { subject: env("VAPID_SUBJECT") || "mailto:admin@example.com", pub: env("VAPID_PUBLIC_KEY", "VAPID_PUBLIC"), priv: env("VAPID_PRIVATE_KEY", "VAPID_PRIVATE") };
  return {
    adminKey: env("PUSH_ADMIN_KEY") || env("SUPABASE_SERVICE_ROLE_KEY"),
    vapid,
    async getMessage(id) {
      const { data } = await db.from("messages").select("id,sender,content,image_url,voice,video,deleted,created_at").eq("id", id).maybeSingle();
      return data as Msg | null;
    },
    async subsExcept(u) { const { data } = await db.from("push_subscriptions").select("username,subscription,updated_at").neq("username", u); return (data ?? []) as SubRow[]; },
    async subsFor(u) { const { data } = await db.from("push_subscriptions").select("username,subscription,updated_at").eq("username", u); return (data ?? []) as SubRow[]; },
    async allSubs() { const { data } = await db.from("push_subscriptions").select("username,subscription,updated_at"); return (data ?? []) as SubRow[]; },
    async dropSub(u, endpoint) { await db.from("push_subscriptions").delete().eq("username", u).eq("subscription->>endpoint", endpoint); },
    async send(sub, payload, o) {
      try {
        const r = await webpush.sendNotification(sub, payload, { TTL: o.TTL, urgency: o.urgency as "high", vapidDetails: { subject: vapid.subject, publicKey: vapid.pub, privateKey: vapid.priv } });
        return { status: r.statusCode };
      } catch (e) {
        const x = e as { statusCode?: number; body?: string; message?: string };
        return { status: x.statusCode ?? 0, body: String(x.body ?? x.message ?? e) };
      }
    },
  };
}

if (!Deno.env.get("PUSH_NOSERVE")) {
  Deno.serve(async (req) => {
    try { return await handle(req, realDeps()); }
    catch (e) { console.error("[push] failed:", e); return json({ error: String(e) }, 500); }
  });
}
