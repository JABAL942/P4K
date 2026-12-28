import { adminAction, runAdmin, summary } from "./admin";
import { answerCheckout, entitlement, planName, recordPayment, refund, type TgPayment } from "./billing";
import { readConfig, type Config } from "./config";
import { FOREVER, supportName, type Ctx } from "./context";
import { Vault, secureEqual } from "./crypto";
import { reduce, type Input, type Outcome } from "./flow";
import { WEBHOOK_PATH, cleanEnv, configIssue, fingerprint, readSetup, syncWebhook, validOwner, type SetupIssue, type WebhookInfo } from "./health";
import { T } from "./i18n";
import { perform } from "./perform";
import { Provider } from "./provider";
import { day } from "./render";
import { routeInput, type Routed } from "./router";
import { deliverAll } from "./service";
import { RATE, Store, type Person, type StatKey } from "./storage";
import { Telegram, type ApiResult } from "./telegram";
import { tr, type Key } from "./text";
import type { Env, OutMessage, UiLang } from "./types";
import { runWatches } from "./watch";

const MAX_BODY = 256 * 1024;

/** Only fixed event names and numeric codes are logged, never request content. */
const log = (event: string, code: string | number = "") => console.log(JSON.stringify({ event, code }));

let vaultCache: { key: string; vault: Promise<Vault> } | null = null;
function getStore(env: Env): Promise<Store> {
  const key = `${env.BOT_TOKEN}\n${env.WEBHOOK_SECRET}`;
  if (vaultCache?.key !== key) vaultCache = { key, vault: Vault.create(env.BOT_TOKEN!, env.WEBHOOK_SECRET!) };
  return vaultCache.vault.then((v) => new Store(env.DB, v));
}

const telegram = (env: Env) => new Telegram(env.BOT_TOKEN!, env.TELEGRAM_TEST === "1");

/** The language chosen in the bot, else a guess from the Telegram app. */
const uiLang = (saved: UiLang | null, code: string | undefined): UiLang =>
  saved ?? (code?.startsWith("fr") ? "fr" : code?.startsWith("en") ? "en" : "ar");

const isOwner = (env: Env, id: number) => env.OWNER_ID?.trim() === String(id);
const tellOwner = async (env: Env, tg: Telegram, text: string) => {
  if (validOwner(env.OWNER_ID)) await tg.send(Number(env.OWNER_ID), text);
};

async function context(env: Env, store: Store, tg: Telegram, from: TgUser, p: { uid: string; ui: UiLang; cfg: Config; person: Person | null }, now: number, stats: StatKey[]): Promise<Ctx> {
  return {
    ...p, userId: from.id, owner: isOwner(env, from.id), now, env, store, tg, stats, support: supportName(env),
    provider: new Provider(env.SCRAPECREATORS_KEY, store, now), ent: entitlement(await store.subscription(from.id, now), p.person, now),
  };
}
async function closeContext(c: Ctx) {
  for (let i = 0; i < c.provider.calls; i++) c.stats.push("credits_used");
  await c.provider.close();
}

// --------------------------------------------------------------- webhook

interface TgUser { id: number; is_bot?: boolean; first_name?: string; language_code?: string }
interface TgChat { id: number; type: string }
interface TgMessage { message_id: number; from?: TgUser; chat: TgChat; text?: string; successful_payment?: TgPayment; refunded_payment?: TgPayment }
interface Update {
  update_id: number;
  message?: TgMessage;
  callback_query?: { id: string; from: TgUser; message?: { message_id: number; chat: TgChat }; data?: string };
  pre_checkout_query?: { id: string; from: TgUser; currency: string; total_amount: number; invoice_payload: string };
  my_chat_member?: { chat: TgChat; from: TgUser; new_chat_member: { status: string } };
}

/** Handled even while paused. A storage failure makes Telegram deliver it again. */
async function handlePayment(paid: TgPayment | undefined, refunded: TgPayment | undefined, from: TgUser, env: Env, store: Store, tg: Telegram, ctx: ExecutionContext): Promise<boolean> {
  const stats: StatKey[] = [];
  const now = Date.now();
  try {
    const state = await store.load(from.id, now);
    const ui = uiLang(state.lang, from.language_code);
    const product = (name: string) => `<b>${name}</b>`;
    if (refunded) {
      await store.undoPayment(from.id, refunded.telegram_payment_charge_id, now);
      await tg.send(from.id, tr(ui, "refunded"));
      await tellOwner(env, tg, `↩️ استرداد: ${refunded.total_amount} ⭐`);
      return true;
    }
    const r = await recordPayment(paid!, from.id, store, tg, now);
    if (r.kind === "duplicate") return true;
    stats.push("payments");
    if (r.kind === "unknown") {
      stats.push("errors", "err:payment_unknown");
      await tellOwner(env, tg, `⚠️ وصلت دفعة غير معروفة بقيمة ${paid!.total_amount} ⭐. راجعها قبل أي استرداد:\n<code>${from.id} ${paid!.telegram_payment_charge_id.replace(/[<>&]/g, "")}</code>`);
      return true;
    }
    if (r.kind === "plan") {
      stats.push(r.renewal ? "subs_renewed" : "subs_new");
      if (!r.renewal) await tg.send(from.id, tr(ui, "thanksPlan", planName(r.plan), day(r.expires)));
      await tellOwner(env, tg, `${r.renewal ? "🔄 تجديد" : "🎉 اشتراك جديد"}: ${product(planName(r.plan))} · ${paid!.total_amount} ⭐`);
      return true;
    }
    await tg.send(from.id, tr(ui, "thanksOne", tr(ui, r.product as Key)));
    await tellOwner(env, tg, `🛒 شراء: ${product(r.product)} · ${paid!.total_amount} ⭐`);
    // From here on the purchase is safe: whatever fails can be retried from /account.
    try {
      const c = await context(env, store, tg, from, { uid: state.uid, ui, cfg: state.config, person: state.person }, now, stats);
      const kept = await deliverAll(c);
      await closeContext(c);
      if (kept) await tg.send(from.id, kept.text, kept.keyboard);
    } catch {
      stats.push("errors", "err:delivery");
      await tg.send(from.id, tr(ui, "kept"), [[{ text: tr(ui, "retry"), callback_data: "p:retry" }]]);
    }
    return true;
  } catch {
    log("error", "payment_storage");
    return false;
  } finally {
    if (stats.length) ctx.waitUntil(store.bump(stats).catch(() => log("stats_failed")));
  }
}

/** At most one storage-failure notice per chat and minute, per isolate. */
const busyNotices = new Map<number, number>();

/** Resolves to false when Telegram should deliver the update again. */
async function handleUpdate(u: Update, env: Env, tg: Telegram, ctx: ExecutionContext): Promise<boolean> {
  if (u.pre_checkout_query) {
    const q = u.pre_checkout_query;
    const store = await getStore(env);
    const now = Date.now();
    try {
      const state = await store.load(q.from.id, now);
      const ok = !state.blocked && (await answerCheckout(q, state.config, isOwner(env, q.from.id), store, tg, uiLang(state.lang, q.from.language_code), now));
      if (state.blocked) await tg.call("answerPreCheckoutQuery", { pre_checkout_query_id: q.id, ok: false, error_message: tr("ar", "badCheckout") });
      if (!ok) ctx.waitUntil(store.bump(["pay_failed"]).catch(() => log("stats_failed")));
    } catch {
      // Without storage a purchase could not be recorded, so it is refused.
      log("error", "checkout_storage");
      await tg.call("answerPreCheckoutQuery", { pre_checkout_query_id: q.id, ok: false, error_message: tr(uiLang(null, q.from.language_code), "badCheckout") });
    }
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
    return handlePayment(paid, refunded, from, env, store, tg, ctx);
  }

  const cb = u.callback_query;
  const raw = cb ? (cb.data ?? "") : u.message!.text;
  const input: Input = cb ? { kind: "callback", data: raw! } : raw === undefined ? { kind: "media" } : { kind: "text", text: raw };
  if (cb) ctx.waitUntil(tg.call("answerCallbackQuery", { callback_query_id: cb.id }));

  const deliver = async (m: OutMessage): Promise<ApiResult> => {
    if (m.media) {
      const r = await tg.media(chat.id, m.media, m.text, m.keyboard);
      if (r.ok || r.code === 403) return r;
      return tg.send(chat.id, m.media.fallback.text, m.media.fallback.keyboard);
    }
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

      const ui = uiLang(state.lang, from.language_code);
      const lang = ui === "fr" ? "en" : ui;
      const t = T[lang];
      const owner = isOwner(env, from.id);
      const admin = adminAction(raw ?? "", !!cb, from.id, env.OWNER_ID);
      const isRefund = owner && !cb && /^\/refund(?:@\w+)?(?:\s|$)/i.test(raw ?? "");
      let result: Outcome = { session: state.session, out: [], stats: [] };
      let routed: Routed | null = null;
      if (count > RATE.max) result.out = [{ text: t.slow }];
      else if (admin || isRefund) { /* Answered below. */ }
      else if (state.blocked && !owner) result.out = [{ text: tr(ui, "blocked", supportName(env)) }];
      else if (state.paused && !owner) result.out = [{ text: t.paused }];
      else {
        routed = routeInput(state.session, input);
        if (routed) result.session = routed.session;
        else {
          result = reduce({ session: state.session, lang, ui, userId: from.id, now }, input);
          if (result.lookup) routed = { session: result.session, action: { do: "run", svc: "scan", handles: [result.lookup] } };
        }
      }

      const base = { recent: [...state.recent, u.update_id], winStart: fresh ? now : state.winStart, winCount: count };
      if (!(await store.commit(state, { ...base, session: result.session }, now))) continue; // Lost a race: reload.

      if (routed?.setLang) await store.setLang(state.uid, routed.setLang, now);
      if (result.forget) await store.erase(state.uid);
      let person = state.person;
      if (!result.forget && person?.last !== Math.floor(now / 86_400_000)) {
        // Only somebody who never used the bot counts as invited.
        const isNew = !person && !(await store.used(from.id, "free")) && (await store.take(from.id, "joined", FOREVER, 1)) !== null;
        await store.touch(state.uid, routed?.setLang ?? ui, now, isNew && routed?.ref && routed.ref !== state.uid ? routed.ref : null);
        if (isNew) stats.push("new_users");
        person = await store.person(state.uid);
      }

      const out = [...result.out];
      stats.push("updates", ...result.stats);
      if (admin && count <= RATE.max) out.push({ ...(await runAdmin(admin, state.config, store, tg, from.id, now)), edit: !!cb });
      if (isRefund && count <= RATE.max) out.push(await refund(raw ?? "", store, tg, now));
      if (routed) {
        if (routed.action.do === "run" || routed.action.do === "buy") ctx.waitUntil(tg.call("sendChatAction", { chat_id: chat.id, action: "typing" }));
        const c = await context(env, store, tg, from, { uid: state.uid, ui: routed.setLang ?? ui, cfg: state.config, person }, now, stats);
        const m = await perform(c, routed.action, result.session, from.first_name ?? "");
        await closeContext(c);
        if (c.cancelled) {
          stats.push("subs_cancelled");
          ctx.waitUntil(tellOwner(env, tg, "🔕 مشترك ألغى التجديد."));
        }
        if (m) out.push(m);
      }
      // Undoing is safe only when nothing was spent or changed.
      const replay = !isRefund && !admin && (!routed || routed.action.do === "view" || routed.action.do === "ask");
      for (const [i, m] of out.entries()) {
        const r = await deliver(m);
        if (r.ok) continue;
        if (r.code !== 403) fail(`telegram_${r.kind}_${r.code}`); // 403: the user blocked the bot.
        if (i === 0 && r.kind === "retry" && replay) {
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
    const done = await handleUpdate(update, env, telegram(env), ctx);
    return new Response(null, { status: done ? 200 : 503 });
  } catch {
    log("error", "unhandled"); // A malformed update must not be redelivered forever.
    return new Response(null, { status: 200 });
  }
}

// ---------------------------------------------------------------- health

interface Health {
  service: "VITO INTEL";
  status: "ready" | "setup_incomplete";
  checks: { bot_token: boolean; webhook_secret: boolean; owner_id: boolean; database: boolean; bot_username: boolean; webhook: boolean };
  issue?: SetupIssue;
}

async function health(url: URL, env: Env): Promise<Health> {
  const issue = configIssue(env);
  const h: Health = {
    service: "VITO INTEL",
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
      setup = await syncWebhook(env, store, telegram(env), now);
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
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>VITO INTEL</title>
<style>:root{color-scheme:light dark}body{font:17px/1.7 system-ui;margin:0 auto;max-width:28rem;padding:2rem 1.25rem}ul{list-style:none;padding:0}li{display:flex;justify-content:space-between;padding:.6rem 0;border-bottom:1px solid #8884}.ok{color:#1a8a4a}.no{color:#d0453a}</style>
<h1>VITO INTEL</h1><p>${note}</p><ul>${rows}</ul></html>`;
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
  const ended = await store.purge(now);
  if (ended) await store.bump(Array<StatKey>(ended).fill("subs_ended"));

  const setup = await readSetup(store);
  const quarter = Math.floor(now / 60_000) % 15 === 0;
  const tg = telegram(env);
  if (quarter || (setup && (!setup.ready || (await isStale(env, store, setup.fp))))) await syncWebhook(env, store, tg, now);
  const cfg = readConfig(await store.get("settings"));
  await store.bump(await runWatches(env, cfg, store, tg, now));
  if (!quarter || !validOwner(env.OWNER_ID)) return;
  await businessAlerts(env, cfg, store, tg, now);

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

/** Each alert at most once a day; the summary after 06:00 UTC. */
async function businessAlerts(env: Env, cfg: Config, store: Store, tg: Telegram, now: number) {
  const today = Math.floor(now / 86_400_000);
  const once = async (name: string, when: boolean, text: () => string | Promise<string>) => {
    if (!when || (await store.get(`sent:${name}`)) === String(today)) return;
    await store.set(`sent:${name}`, String(today));
    await tellOwner(env, tg, await text());
  };
  const [stats, credits, sales] = await Promise.all([store.stats(today), store.get("credits"), store.revenue(today * 86_400_000)]);
  const stars = sales.reduce((a, r) => a + r.stars, 0);
  const provider = Object.entries(stats).reduce((a, [k, n]) => (k.startsWith("err:provider") ? a + n : a), 0);
  const cost = (stats.credits_used ?? 0) * cfg.usdPerCredit;
  await once("credits", credits !== null && Number(credits) < cfg.lowCredits, () => `🪫 رصيد مزوّد البيانات منخفض: ${Number(credits)}. اشحنه حتى لا تتوقف الخدمة.`);
  await once("provider", provider >= 10, () => `⚠️ مزوّد البيانات فشل ${provider} مرة اليوم. التفاصيل: /admin`);
  await once("target", stars >= cfg.dailyTargetStars, () => `🎯 وصلت هدف اليوم: ${stars} ⭐`);
  await once("cost", cost > 5 && cost > stars * cfg.usdPerStar, () => `💸 مصاريف البيانات اليوم ($${cost.toFixed(2)}) أعلى من الإيراد التقديري.`);
  await once("payments", (stats.pay_failed ?? 0) >= 10, () => `⚠️ ${stats.pay_failed} محاولة دفع مرفوضة اليوم.`);
  await once("summary", new Date(now).getUTCHours() >= 6, () => summary(store, cfg, now));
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
