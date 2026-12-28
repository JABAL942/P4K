import type { Store } from "./storage";
import type { Telegram } from "./telegram";
import type { Env } from "./types";

export const WEBHOOK_PATH = "/webhook";
const HOOK_VERSION = "7"; // Raise to re-apply webhook, commands and texts on the next check.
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

const COMMANDS: [string, string, string, string][] = [
  ["start", "القائمة الرئيسية", "Main menu", "Menu principal"],
  ["scan", "فحص حساب تيك توك", "Scan a TikTok account", "Scanner un compte TikTok"],
  ["download", "تحميل فيديو", "Download a video", "Télécharger une vidéo"],
  ["search", "بحث بالاسم", "Search by name", "Recherche par nom"],
  ["analyze", "تحليل متقدم", "Advanced analytics", "Analyse avancée"],
  ["compare", "مقارنة حسابين", "Compare two accounts", "Comparer deux comptes"],
  ["score", "نقاط VITO", "VITO Score", "Score VITO"],
  ["watch", "قائمة المتابعة", "Watchlist", "Liste de suivi"],
  ["plans", "الباقات", "Premium plans", "Abonnements"],
  ["account", "حسابي", "My account", "Mon compte"],
  ["invite", "ادعُ أصدقاءك", "Invite friends", "Inviter des amis"],
  ["newreport", "تجهيز بلاغ", "Prepare a report", "Préparer un signalement"],
  ["language", "تغيير اللغة", "Change language", "Changer de langue"],
  ["help", "المساعدة", "Help", "Aide"],
  ["paysupport", "الدفع والاسترداد", "Payments and refunds", "Paiements et remboursements"],
  ["terms", "الشروط", "Terms", "Conditions"],
  ["privacy", "الخصوصية", "Privacy", "Confidentialité"],
  ["delete", "حذف بياناتي", "Delete my data", "Supprimer mes données"],
];
const ADMIN = [["admin", "لوحة المالك"], ["money", "الأرباح"], ["config", "الأسعار والميزات"], ["pause", "إيقاف مؤقت"], ["resume", "استئناف الاستقبال"], ["refund", "رد نجوم"]];
const ABOUT = {
  ar: ["💎 VITO INTEL: تحليلات تيك توك لصنّاع المحتوى.\n\n🔍 دولة أي حساب وإحصائياته العامة\n📊 تحليل الفيديوهات ونقاط VITO\n⚔️ مقارنة الحسابات ومتابعتها\n\nبيانات عامة فقط. أداة مستقلة غير تابعة لتيك توك.", "تحليلات حسابات تيك توك العامة. أداة مستقلة 💎"],
  en: ["💎 VITO INTEL: TikTok analytics for creators.\n\n🔍 Any account's region and public stats\n📊 Video analysis and VITO Score\n⚔️ Compare and monitor accounts\n\nPublic data only. Independent, not affiliated with TikTok.", "Public TikTok account analytics. Independent 💎"],
  fr: ["💎 VITO INTEL : analyses TikTok pour créateurs.\n\n🔍 Région et statistiques publiques d'un compte\n📊 Analyse des vidéos et Score VITO\n⚔️ Comparer et suivre des comptes\n\nDonnées publiques uniquement. Indépendant, non affilié à TikTok.", "Analyses publiques TikTok. Outil indépendant 💎"],
} as const;

/** Name, command list and profile texts. Cosmetic, so failures are ignored. */
async function describeBot(env: Env, tg: Telegram) {
  const list = (i: 1 | 2 | 3) => COMMANDS.map((c) => ({ command: c[0], description: c[i] }));
  const scope = { type: "all_private_chats" };
  await Promise.all([
    tg.call("setMyName", { name: "VITO INTEL" }),
    ...(["ar", "en", "fr"] as const).flatMap((code, i) => {
      // Arabic is what everybody else sees.
      const lang = code === "ar" ? {} : { language_code: code };
      return [
        tg.call("setMyCommands", { commands: list((i + 1) as 1 | 2 | 3), scope, ...lang }),
        tg.call("setMyDescription", { description: ABOUT[code][0], ...lang }),
        tg.call("setMyShortDescription", { short_description: ABOUT[code][1], ...lang }),
      ];
    }),
    ...(validOwner(env.OWNER_ID)
      ? [tg.call("setMyCommands", { commands: [...ADMIN.map(([command, description]) => ({ command, description })), ...list(1)], scope: { type: "chat", chat_id: Number(env.OWNER_ID) } })]
      : []),
  ]);
}
