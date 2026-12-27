import { adminAction, runAdmin } from "./admin";
import { answerCheckout, recordPayment, refund, refundedText, runBilling, type Payment } from "./billing";
import { Vault, secureEqual } from "./crypto";
import { reduce, type Input, type Outcome } from "./flow";
import { WEBHOOK_PATH, cleanEnv, configIssue, fingerprint, readSetup, syncWebhook, validOwner, type SetupIssue, type WebhookInfo } from "./health";
import { T } from "./i18n";
import { runInsight } from "./insight";
import { runLookup } from "./lookup";
import { RATE, Store, type StatKey } from "./storage";
import { Telegram, type ApiResult } from "./telegram";
import type { Env, Lang, OutMessage } from "./types";

const MAX_BODY = 256 * 1024;

/** Only fixed event names and numeric codes are logged, never request content. */
const log = (event: string, code: string | number = "") => console.log(JSON.stringify({ event, code }));

let vaultCache: { key: string; vault: Promise<Vault> } | null = null;
function getStore(env: Env): Promise<Store> {
  const key = `${env.BOT_TOKEN}\n${env.WEBHOOK_SECRET}`;
  if (vaultCache?.key !== key) vaultCache = { key, vault: Vault.create(env.BOT_TOKEN!, env.WEBHOOK_SECRET!) };
  return vaultCache.vault.then((v) => new Store(env.DB, v));
}

// --------------------------------------------------------------- webhook

interface TgUser { id: number; is_bot?: boolean; first_name?: string }
interface TgChat { id: number; type: string }
interface TgMessage { message_id: number; from?: TgUser; chat: TgChat; text?: string; successful_payment?: Payment; refunded_payment?: Payment }
interface Update {
  update_id: number;
  message?: TgMessage;
  callback_query?: { id: string; from: TgUser; message?: { message_id: number; chat: TgChat }; data?: string };
  pre_checkout_query?: { id: string; from: TgUser & { language_code?: string }; currency: string; invoice_payload: string };
  my_chat_member?: { chat: TgChat; from: TgUser; new_chat_member: { status: string } };
}

/** At most one storage-failure notice per chat and minute, per isolate. */
const busyNotices = new Map<number, number>();

/** Resolves to false when Telegram should deliver the update again. */
async function handleUpdate(u: Update, env: Env, tg: Telegram, ctx: ExecutionContext): Promise<boolean> {
  if (u.pre_checkout_query) {
    // Telegram waits only seconds for this answer, so storage is not touched.
    await answerCheckout(u.pre_checkout_query, tg, u.pre_checkout_query.from.language_code?.startsWith("en") ? "en" : "ar");
    return true;
  }
  const chat = u.message?.chat ?? u.callback_query?.message?.chat ?? u.my_chat_member?.chat;
  if (!chat) return true;
  if (chat.type !== "private") {
    const gone = ["left", "kicked"].includes(u.my_chat_member?.new_chat_member.status ?? "");
    if (!gone) await tg.call("leaveChat", { chat_id: chat.id });
    return true;
  }
  const store = await getStore(env);
  if (u.my_chat_member) {
    if (u.my_chat_member.new_chat_member.status === "kicked") await store.forget(chat.id).catch(() => log("forget_failed"));
    return true;
  }
  const from = u.message?.from ?? u.callback_query?.from;
  if (!from || from.is_bot || from.id !== chat.id) return true;

  const paid = u.message?.successful_payment;
  const refunded = u.message?.refunded_payment;
  if (paid || refunded) {
    // Handled even while paused. A storage failure makes Telegram deliver it again.
    try {
      const now = Date.now();
      const { lang } = await store.load(from.id, now);
      if (refunded) {
        const sub = await store.subscription(from.id, now);
        if (sub?.charge === refunded.telegram_payment_charge_id) await store.dropSubscription(from.id);
        await tg.send(chat.id, refundedText(lang ?? "ar").text);
        return true;
      }
      const thanks = await recordPayment(paid!, from.id, store, lang ?? "ar", now);
      if (thanks) await tg.send(chat.id, thanks.text);
      ctx.waitUntil(store.bump(["payments"]).catch(() => log("stats_failed")));
      return true;
    } catch {
      log("error", "payment_storage");
      return false;
    }
  }

  const cb = u.callback_query;
  const raw = cb ? (cb.data ?? "") : u.message!.text;
  const input: Input = cb ? { kind: "callback", data: raw! } : raw === undefined ? { kind: "media" } : { kind: "text", text: raw };
  if (cb) ctx.waitUntil(tg.call("answerCallbackQuery", { callback_query_id: cb.id }));

  const deliver = async (m: OutMessage): Promise<ApiResult> => {
    if (m.photo) {
      const r = await tg.photo(chat.id, m.photo, m.text, m.keyboard);
      // Telegram could not load the picture: the text alone is still useful.
      if (r.ok || r.kind !== "fatal" || r.code !== 400) return r;
    }
    return m.edit && cb?.message ? tg.edit(chat.id, cb.message.message_id, m.text, m.keyboard) : tg.send(chat.id, m.text, m.keyboard);
  };

  const stats: StatKey[] = [];
  const fail = (code: string) => {
    log("error", code);
    stats.push("errors", `err:${code}`);
  };

  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const now = Date.now();
      const state = await store.load(from.id, now);
      if (state.recent.includes(u.update_id)) return true; // Already handled.

      const fresh = now - state.winStart >= RATE.window;
      const count = fresh ? 1 : state.winCount + 1;
      if (count > RATE.max + 1) return true; // Notice already sent: drop without writing.

      const lang: Lang = state.lang ?? "ar";
      const t = T[lang];
      const admin = adminAction(raw ?? "", !!cb, from.id, env.OWNER_ID);
      const isOwner = env.OWNER_ID?.trim() === String(from.id);
      const isRefund = isOwner && !cb && /^\/refund(?:@\w+)?(?:\s|$)/i.test(raw ?? "");
      let result: Outcome;
      if (count > RATE.max) result = { session: state.session, out: [{ text: t.slow }], stats: [] };
      else if (admin || isRefund) result = { session: state.session, out: [], stats: [] };
      else if (state.paused && !isOwner) result = { session: state.session, out: [{ text: t.paused }], stats: [] };
      else result = reduce({ session: state.session, lang, firstName: from.first_name ?? "", userId: from.id, now }, input);

      const base = { recent: [...state.recent, u.update_id], winStart: fresh ? now : state.winStart, winCount: count };
      if (!(await store.commit(state, { ...base, session: result.session }, now))) continue; // Lost a race: reload.

      if (result.setLang) await store.setLang(state.uid, result.setLang, now);
      if (result.forget) await store.clearLang(state.uid);

      const out = admin && count <= RATE.max ? [await runAdmin(admin, store, tg, !!cb)] : result.out;
      stats.push("updates", ...result.stats);
      if (result.lookup) {
        ctx.waitUntil(tg.call("sendChatAction", { chat_id: chat.id, action: "typing" }));
        const r = await runLookup(result.lookup, from.id, isOwner, env, store, tg, lang, now);
        stats.push("lookups");
        if (r.code) fail(r.code);
        out.push(r.out);
      }
      if (result.insight) {
        ctx.waitUntil(tg.call("sendChatAction", { chat_id: chat.id, action: "typing" }));
        const r = await runInsight(result.insight, from.id, isOwner, env, store, tg, lang, now);
        stats.push("insights");
        if (r.code) fail(r.code);
        out.push(r.out);
      }
      if (result.billing) out.push({ ...(await runBilling(result.billing, from.id, env, store, tg, lang, now)), edit: !!cb });
      if (isRefund && count <= RATE.max) out.push(await refund(raw ?? "", store, tg));
      for (const [i, m] of out.entries()) {
        const r = await deliver(m);
        if (r.ok) continue;
        if (r.code !== 403) fail(`telegram_${r.kind}_${r.code}`); // 403: the user blocked the bot.
        if (i === 0 && r.kind === "retry" && !result.lookup && !result.insight && !result.billing && !isRefund) {
          // Nothing reached the user, so undo and let Telegram deliver again.
          const undone = await store.commit(
            { ...state, rev: state.rev + 1 },
            { session: state.session, recent: state.recent, winStart: base.winStart, winCount: state.winCount },
            now,
          );
          if (undone) {
            stats.splice(0, stats.length, "errors", `err:telegram_${r.kind}_${r.code}`);
            return false;
          }
        }
        break;
      }
      return true;
    }
    fail("conflict");
    return true;
  } catch {
    // Usually the daily D1 allowance. Answer without storage instead of going silent.
    fail("storage");
    const now = Date.now();
    if (now - (busyNotices.get(chat.id) ?? 0) > 60_000) {
      if (busyNotices.size > 1000) busyNotices.clear();
      busyNotices.set(chat.id, now);
      await tg.send(chat.id, "⚠️ الخدمة مزدحمة حالياً، حاول لاحقاً. يمكنك دائماً الإبلاغ مباشرة داخل تيك توك.\n\nThe service is busy. Please try again later. You can always report directly in TikTok.");
    }
    return true;
  } finally {
    if (stats.length) ctx.waitUntil(store.bump(stats).catch(() => log("stats_failed")));
  }
}

async function webhook(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  if (configIssue(env)) return new Response(null, { status: 503 });
  if (!(await secureEqual(req.headers.get("x-telegram-bot-api-secret-token") ?? "", env.WEBHOOK_SECRET!))) {
    return new Response(null, { status: 401 });
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return new Response(null, { status: 413 });
  let update: Update;
  try {
    const body = await req.text();
    if (body.length > MAX_BODY) return new Response(null, { status: 413 });
    update = JSON.parse(body) as Update;
    if (!Number.isSafeInteger(update?.update_id)) throw new Error();
  } catch {
    return new Response(null, { status: 400 });
  }
  try {
    const done = await handleUpdate(update, env, new Telegram(env.BOT_TOKEN!), ctx);
    return new Response(null, { status: done ? 200 : 503 });
  } catch {
    log("error", "unhandled"); // A malformed update must not be redelivered forever.
    return new Response(null, { status: 200 });
  }
}

// ---------------------------------------------------------------- health

interface Health {
  service: "VITO STUDIO";
  status: "ready" | "setup_incomplete";
  checks: { bot_token: boolean; webhook_secret: boolean; owner_id: boolean; database: boolean; bot_username: boolean; webhook: boolean };
  issue?: SetupIssue;
}

async function health(url: URL, env: Env): Promise<Health> {
  const issue = configIssue(env);
  const h: Health = {
    service: "VITO STUDIO",
    status: "setup_incomplete",
    checks: {
      bot_token: !!env.BOT_TOKEN && issue !== "token_malformed", webhook_secret: !!env.WEBHOOK_SECRET && issue !== "secret_weak", owner_id: validOwner(env.OWNER_ID),
      database: false, bot_username: false, webhook: false,
    },
  };
  try {
    await env.DB.prepare("SELECT 1").first();
    h.checks.database = true;
    if (issue) return { ...h, issue };
    const store = await getStore(env);
    // Cloudflare only routes this Worker's own hostnames here, so the address
    // is trustworthy. The first one seen is kept.
    if (!env.PUBLIC_ORIGIN && url.protocol === "https:" && url.hostname.endsWith(".workers.dev") && !(await store.get("origin"))) {
      await store.set("origin", url.origin);
    }
    const now = Date.now();
    let setup = await readSetup(store);
    if (!setup || (now - setup.at > 15_000 && (!setup.ready || (await isStale(env, store, setup.fp))))) {
      setup = await syncWebhook(env, store, new Telegram(env.BOT_TOKEN!), now);
    }
    h.checks.bot_username = setup.username;
    h.checks.webhook = setup.webhook;
    if (setup.ready) h.status = "ready";
    else h.issue = setup.issue;
  } catch {
    log("error", "health_storage");
    h.issue = "database_error";
  }
  return h;
}

async function isStale(env: Env, store: Store, fp: string | undefined): Promise<boolean> {
  const origin = env.PUBLIC_ORIGIN || (await store.get("origin"));
  return !!origin && fp !== (await fingerprint(store, origin, env));
}

const ISSUE_AR: Record<SetupIssue, string> = {
  secrets_missing: "أضف BOT_TOKEN وWEBHOOK_SECRET من إعدادات الـWorker في Cloudflare، ثم حدّث هذه الصفحة.",
  secret_weak: "WEBHOOK_SECRET غير صالح: استخدم 20 حرفاً على الأقل من A-Z a-z 0-9 _ - فقط.",
  origin_unknown: "افتح هذه الصفحة من رابط workers.dev الخاص بالـWorker.",
  token_malformed: "القيمة المحفوظة في BOT_TOKEN ليست توكناً. شكل التوكن: أرقام ثم نقطتان ثم حروف طويلة. انسخه مجدداً من BotFather.",
  token_rejected: "رفض تيليجرام BOT_TOKEN. انسخه مجدداً من BotFather إلى إعدادات Cloudflare.",
  username_mismatch: "التوكن يخص بوتاً آخر غير المتوقع. استخدم توكن @VitoShieldSupportBot.",
  webhook_failed: "تعذر ربط Webhook. انتظر دقيقة ثم حدّث الصفحة.",
  telegram_unreachable: "تعذر الاتصال بتيليجرام مؤقتاً. انتظر دقيقة ثم حدّث الصفحة.",
  database_error: "تعذر الوصول إلى قاعدة البيانات D1، أو استُنفد الحد اليومي المجاني.",
};

function healthPage(h: Health): string {
  const names: [keyof Health["checks"], string][] = [
    ["bot_token", "BOT_TOKEN"], ["webhook_secret", "WEBHOOK_SECRET"], ["owner_id", "OWNER_ID"],
    ["database", "قاعدة البيانات"], ["bot_username", "اسم البوت"], ["webhook", "ربط تيليجرام"],
  ];
  const rows = names.map(([k, n]) => `<li><span>${n}</span><b class="${h.checks[k] ? "ok" : "no"}">${h.checks[k] ? "سليم" : "ناقص"}</b></li>`).join("");
  const note = h.issue ? ISSUE_AR[h.issue] : "الربط مكتمل. أرسل /start إلى البوت للتأكد من الاستقبال.";
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>VITO STUDIO</title>
<style>:root{color-scheme:light dark}body{font:17px/1.7 system-ui;margin:0 auto;max-width:28rem;padding:2rem 1.25rem}ul{list-style:none;padding:0}li{display:flex;justify-content:space-between;padding:.6rem 0;border-bottom:1px solid #8884}.ok{color:#1a8a4a}.no{color:#d0453a}</style>
<h1>VITO STUDIO</h1><p>${note}</p><ul>${rows}</ul></html>`;
}

const SECURITY_HEADERS = {
  "cache-control": "no-store",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};

// ------------------------------------------------------------- scheduled

async function scheduled(env: Env, now: number) {
  if (configIssue(env)) return;
  const store = await getStore(env);
  await store.purge(now);

  const setup = await readSetup(store);
  const quarter = Math.floor(now / 60_000) % 15 === 0;
  const tg = new Telegram(env.BOT_TOKEN!);
  if (quarter || (setup && (!setup.ready || (await isStale(env, store, setup.fp))))) await syncWebhook(env, store, tg, now);
  if (!quarter || !validOwner(env.OWNER_ID)) return;

  const [info, stats, seen, alerted] = await Promise.all([
    tg.call<WebhookInfo>("getWebhookInfo"), store.stats(), store.get("errors_seen"), store.get("alerted_at"),
  ]);
  const errors = stats.errors ?? 0;
  const grown = errors - Number(seen ?? 0);
  if (grown) await store.set("errors_seen", String(errors));
  const failing = info.ok && (info.result.pending_update_count > 50 || now - (info.result.last_error_date ?? 0) * 1000 < 15 * 60_000);
  if ((failing || grown >= 20) && now - Number(alerted ?? 0) > 6 * 3_600_000) {
    await store.set("alerted_at", String(now));
    await tg.send(Number(env.OWNER_ID), "🩺 رُصدت أخطاء في الخدمة خلال آخر 15 دقيقة. التفاصيل: /admin");
  }
}

export default {
  async fetch(req, rawEnv, ctx) {
    const env = cleanEnv(rawEnv);
    const url = new URL(req.url);
    if (url.pathname === WEBHOOK_PATH) return webhook(req, env, ctx);
    if (req.method !== "GET" || (url.pathname !== "/" && url.pathname !== "/health")) return new Response(null, { status: 404 });
    const h = await health(url, env);
    return (req.headers.get("accept") ?? "").includes("text/html")
      ? new Response(healthPage(h), { headers: { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8" } })
      : Response.json(h, { headers: SECURITY_HEADERS });
  },
  async scheduled(event, rawEnv) {
    const env = cleanEnv(rawEnv);
    try {
      await scheduled(env, event.scheduledTime);
    } catch {
      log("error", "cron_storage");
    }
  },
} satisfies ExportedHandler<Env>;
