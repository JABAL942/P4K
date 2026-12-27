import type { Store } from "./storage";
import type { Telegram } from "./telegram";
import type { Env } from "./types";

export const WEBHOOK_PATH = "/webhook";
const HOOK_VERSION = "5"; // Raise to re-apply webhook, commands and texts on the next check.
export const ALLOWED_UPDATES = ["message", "callback_query", "pre_checkout_query", "my_chat_member"];

export interface WebhookInfo { url: string; pending_update_count: number; last_error_date?: number; last_error_message?: string }

export type SetupIssue =
  | "secrets_missing" | "secret_weak" | "origin_unknown" | "token_malformed" | "token_rejected" | "username_mismatch"
  | "webhook_failed" | "telegram_unreachable" | "database_error";

export interface Setup { ready: boolean; username: boolean; webhook: boolean; issue?: SetupIssue; fp?: string; at: number }

/** iPhone's suggested passwords (20 characters with hyphens) satisfy this. */
export const validSecret = (s: string | undefined): boolean => !!s && /^[A-Za-z0-9_-]{20,256}$/.test(s);
export const validOwner = (s: string | undefined): boolean => !!s && /^[1-9]\d{3,19}$/.test(s.trim());

/**
 * Pasting on a phone often brings spaces or BotFather's whole message along,
 * so the token is picked out of the saved value.
 */
export function cleanEnv(env: Env): Env {
  const token = env.BOT_TOKEN?.match(/(?<!\d)\d{5,15}:[A-Za-z0-9_-]{30,64}/)?.[0];
  return { ...env, BOT_TOKEN: token ?? env.BOT_TOKEN?.trim(), WEBHOOK_SECRET: env.WEBHOOK_SECRET?.trim() };
}

export function configIssue(env: Env): SetupIssue | null {
  if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) return "secrets_missing";
  if (!/^\d{5,15}:[A-Za-z0-9_-]{30,64}$/.test(env.BOT_TOKEN)) return "token_malformed";
  return validSecret(env.WEBHOOK_SECRET) ? null : "secret_weak";
}

export const fingerprint = (store: Store, origin: string, env: Env) =>
  store.tag(`hook:${HOOK_VERSION}:${origin}:${env.OWNER_ID ?? ""}:${env.EXPECTED_BOT_USERNAME ?? ""}`);

/**
 * Connects the bot to this Worker. Runs inside the Worker, so the token never
 * has to be typed into a browser address bar. Safe to run repeatedly.
 */
export async function syncWebhook(env: Env, store: Store, tg: Telegram, now: number): Promise<Setup> {
  const finish = async (s: Omit<Setup, "at">): Promise<Setup> => {
    const setup = { ...s, at: now };
    await store.set("setup", JSON.stringify(setup));
    return setup;
  };
  const no = (issue: SetupIssue, username = false) => finish({ ready: false, username, webhook: false, issue });

  const origin = env.PUBLIC_ORIGIN || (await store.get("origin"));
  if (!origin) return no("origin_unknown");

  const me = await tg.call<{ username?: string }>("getMe");
  if (!me.ok) return no(me.code === 401 || me.code === 404 ? "token_rejected" : "telegram_unreachable");
  const expected = (env.EXPECTED_BOT_USERNAME ?? "").replace(/^@/, "").toLowerCase();
  if (expected && me.result.username?.toLowerCase() !== expected) return no("username_mismatch");

  const fp = await fingerprint(store, origin, env);
  const previous = await readSetup(store);
  const url = origin + WEBHOOK_PATH;
  let info = await tg.call<WebhookInfo>("getWebhookInfo");
  if (!info.ok) return no("telegram_unreachable", true);

  if (info.result.url !== url || previous?.fp !== fp) {
    const set = await tg.call("setWebhook", {
      url, secret_token: env.WEBHOOK_SECRET, allowed_updates: ALLOWED_UPDATES, max_connections: 20,
    });
    if (!set.ok) return no("webhook_failed", true);
    await describeBot(env, tg);
    info = await tg.call<WebhookInfo>("getWebhookInfo");
    if (!info.ok || info.result.url !== url) return no("webhook_failed", true);
  }
  return finish({ ready: true, username: true, webhook: true, fp });
}

export async function readSetup(store: Store): Promise<Setup | null> {
  const raw = await store.get("setup");
  return raw ? (JSON.parse(raw) as Setup) : null;
}

/** Command list and profile texts. Cosmetic, so failures are ignored. */
async function describeBot(env: Env, tg: Telegram) {
  const ar = [
    ["start", "القائمة الرئيسية"], ["info", "معلومات حساب تيك توك"], ["compare", "مقارنة حسابين"], ["subscription", "الاشتراك الشهري"], ["paysupport", "مشاكل الدفع والاسترداد"], ["newreport", "إنشاء بلاغ جديد"], ["cancel", "إلغاء البلاغ الحالي"], ["language", "تغيير اللغة"],
    ["help", "المساعدة"], ["privacy", "سياسة الخصوصية"], ["delete", "حذف جلستي وبياناتي"],
  ];
  const en = [
    ["start", "Main menu"], ["info", "TikTok account info"], ["compare", "Compare two accounts"], ["subscription", "Monthly subscription"], ["paysupport", "Payment help and refunds"], ["newreport", "Create a new report"], ["cancel", "Cancel the current report"], ["language", "Change language"],
    ["help", "Help"], ["privacy", "Privacy policy"], ["delete", "Delete my session and data"],
  ];
  const admin = [["admin", "حالة الخدمة"], ["pause", "إيقاف مؤقت"], ["resume", "استئناف الاستقبال"], ["refund", "رد نجوم مشترك"]];
  const list = (x: string[][]) => x.map(([command, description]) => ({ command, description }));
  const scope = { type: "all_private_chats" };
  await Promise.all([
    tg.call("setMyCommands", { commands: list(ar), scope }),
    tg.call("setMyCommands", { commands: list(en), scope, language_code: "en" }),
    ...(validOwner(env.OWNER_ID)
      ? [tg.call("setMyCommands", { commands: list([...ar, ...admin]), scope: { type: "chat", chat_id: Number(env.OWNER_ID) } })]
      : []),
    tg.call("setMyDescription", {
      description: "🔎 أرسل يوزر تيك توك لتعرف دولته وعمره وإحصائياته العامة.\n\n🛡️ ويساعدك VITO STUDIO على كتابة بلاغ واضح وصادق عن محتوى مخالف في تيك توك، ويرشدك لتقديمه بنفسك.\n\nلا يرسل بلاغات نيابة عنك ولا يضمن الحظر. أداة مستقلة غير تابعة لتيك توك.",
    }),
    tg.call("setMyDescription", {
      language_code: "en",
      description: "🔎 Send a TikTok username to see its country, age and public stats.\n\n🛡️ VITO STUDIO also helps you write a clear, honest report about violating TikTok content and shows you how to submit it yourself.\n\nIt never submits reports for you and guarantees no ban. Independent, not affiliated with TikTok.",
    }),
    tg.call("setMyShortDescription", { short_description: "معلومات حسابات تيك توك العامة، ومساعد لصياغة البلاغات. أداة مستقلة 🔎" }),
    tg.call("setMyShortDescription", { language_code: "en", short_description: "Public TikTok account info and report writing help. Independent 🔎" }),
  ]);
}
