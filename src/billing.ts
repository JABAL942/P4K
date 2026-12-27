import { validOwner } from "./health";
import type { Store } from "./storage";
import type { Telegram } from "./telegram";
import type { Env, Lang, OutMessage } from "./types";
import { escapeHtml } from "./validate";

/** Telegram only supports 30-day subscriptions. */
const PERIOD = 2_592_000;
export const PAYLOAD = "sub-v1";

export interface Payment {
  currency: string; total_amount: number; invoice_payload: string;
  telegram_payment_charge_id: string; subscription_expiration_date?: number;
}
export interface Subscription { charge: string; expires: number; canceled?: boolean }

const whole = (v: string | undefined, fallback: number): number => {
  const n = Number(v);
  return v !== undefined && v !== "" && Number.isInteger(n) && n >= 0 ? n : fallback;
};
export const plan = (env: Env) => ({
  free: whole(env.FREE_LOOKUPS, 10),
  analyses: whole(env.FREE_ANALYSES, 1),
  monthly: whole(env.SUB_LOOKUPS, 300),
  stars: whole(env.SUB_STARS, 200),
  usd: env.SUB_USD ?? "3.99",
});
const support = (env: Env) => env.SUPPORT_USERNAME?.trim().match(/^@?([A-Za-z0-9_]{5,32})$/)?.[1];

/** Nothing is sold until somebody can be contacted and can issue refunds. */
export const canSell = (env: Env): boolean => !!support(env) && validOwner(env.OWNER_ID) && !!env.SCRAPECREATORS_KEY && plan(env).stars > 0;

const TXT = {
  ar: {
    title: "اشتراك VITO الشهري",
    desc: (n: number) => `${n} استخدام كل 30 يوماً: بحث عن الحسابات وتحليل الفيديوهات ومقارنة الحسابات. يتجدد تلقائياً ويمكن إلغاؤه في أي وقت.`,
    offer: (n: number, stars: number, usd: string) =>
      `⭐ <b>الاشتراك الشهري</b>\n\n🔎 معلومات أي حساب ودولته\n📊 تحليل الفيديوهات مع نصائح\n⚔️ مقارنة حسابين\n\n• ${n} استخدام كل 30 يوماً (المقارنة باستخدامين)\n• السعر: <b>${stars} نجمة</b> (حوالي $${usd}، ويختلف قليلاً حسب جهازك وبلدك)\n• يتجدد تلقائياً كل 30 يوماً، وتلغيه متى شئت من /subscription\n\nكتابة البلاغات تبقى مجانية دائماً. المشاكل والاسترداد: /paysupport`,
    ended: (n: number) => `انتهت عمليات البحث المجانية (${n}).`,
    monthEnded: (d: string) => `استخدمت كل رصيد اشتراكك لهذا الشهر. تتجدد مع اشتراكك في ${d}.`,
    soon: "الاشتراك غير متاح بعد. سيتوفر قريباً.",
    failed: "تعذر فتح صفحة الدفع الآن. حاول بعد قليل.",
    pay: (s: number) => `⭐ اشترك بـ ${s} نجمة`,
    active: (d: string, left: number) => `✅ <b>اشتراكك فعّال</b>\n\nالمتبقي: ${left} استخدام\nيتجدد في: ${d}`,
    canceled: (d: string, left: number) => `ℹ️ <b>أُلغي التجديد</b>\n\nيبقى اشتراكك فعّالاً حتى ${d}، ولن يُخصم منك شيء بعدها.\nالمتبقي: ${left} استخدام`,
    cancel: "إلغاء التجديد", resume: "إعادة التجديد", cancelFailed: "تعذر تغيير الاشتراك الآن. حاول مجدداً، أو من تيليجرام: الإعدادات ← نجومي.",
    thanks: "🎉 <b>شكراً لك! اشتراكك فعّال الآن.</b>\n\nأرسل أي يوزر تيك توك. إدارة الاشتراك: /subscription",
    refunded: "تم استرداد المبلغ وانتهى الاشتراك.",
    support: (u: string) => `💬 <b>الدفع والاسترداد</b>\n\nراسل @${u} واشرح المشكلة. لا ترسل كلمات مرور أو رموز تحقق.`,
    ref: "أرفق هذا الرمز مع رسالتك", bad: "تعذر إتمام الدفع. افتح /subscribe وحاول من جديد.", home: "🏠 القائمة",
  },
  en: {
    title: "VITO monthly subscription",
    desc: (n: number) => `${n} uses every 30 days: account lookups, video analysis and comparisons. Renews automatically, cancel any time.`,
    offer: (n: number, stars: number, usd: string) =>
      `⭐ <b>Monthly subscription</b>\n\n🔎 Any account's info and country\n📊 Video analysis with tips\n⚔️ Compare two accounts\n\n• ${n} uses every 30 days (a comparison counts as two)\n• Price: <b>${stars} Stars</b> (about $${usd}, varies a little by device and country)\n• Renews automatically every 30 days. Cancel any time in /subscription\n\nWriting reports is always free. Problems and refunds: /paysupport`,
    ended: (n: number) => `You have used your ${n} free lookups.`,
    monthEnded: (d: string) => `You have used your whole allowance for this month. They renew with your subscription on ${d}.`,
    soon: "The subscription is not available yet. It is coming soon.",
    failed: "I could not open the payment page right now. Please try again shortly.",
    pay: (s: number) => `⭐ Subscribe for ${s} Stars`,
    active: (d: string, left: number) => `✅ <b>Your subscription is active</b>\n\nUses left: ${left}\nRenews on: ${d}`,
    canceled: (d: string, left: number) => `ℹ️ <b>Renewal cancelled</b>\n\nYour subscription stays active until ${d}, and nothing is charged after that.\nUses left: ${left}`,
    cancel: "Cancel renewal", resume: "Resume renewal", cancelFailed: "I could not change the subscription right now. Try again, or use Telegram: Settings → My Stars.",
    thanks: "🎉 <b>Thank you! Your subscription is active.</b>\n\nSend any TikTok username. Manage it with /subscription",
    refunded: "Your payment was refunded and the subscription has ended.",
    support: (u: string) => `💬 <b>Payments and refunds</b>\n\nMessage @${u} and explain the problem. Never send passwords or verification codes.`,
    ref: "Include this code in your message", bad: "The payment could not be completed. Open /subscribe and try again.", home: "🏠 Menu",
  },
} satisfies Record<Lang, unknown>;

const date = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const FOREVER = 9_999_999;

/** Where this person's lookups are counted: the paid period, or the lifetime free ones. */
export function allowance(sub: Subscription | null, env: Env): { scope: string; day: number; max: number } {
  const p = plan(env);
  return sub
    ? { scope: `sub:${sub.expires}`, day: Math.floor(sub.expires / 86_400_000), max: p.monthly }
    : { scope: "free", day: FOREVER, max: p.free };
}

export async function offer(head: string, env: Env, tg: Telegram, lang: Lang): Promise<OutMessage> {
  const t = TXT[lang];
  const p = plan(env);
  const home = [{ text: t.home, callback_data: "m:home" }];
  const say = (text: string): OutMessage => ({ text: [head, text].filter(Boolean).join("\n\n"), keyboard: [home] });
  if (!canSell(env)) return say(t.soon);
  const link = await tg.call<string>("createInvoiceLink", {
    title: t.title, description: t.desc(p.monthly), payload: PAYLOAD, provider_token: "", currency: "XTR",
    prices: [{ label: t.title, amount: p.stars }], subscription_period: PERIOD,
  });
  if (!link.ok || typeof link.result !== "string") return say(t.failed);
  return { ...say(t.offer(p.monthly, p.stars, p.usd)), keyboard: [[{ text: t.pay(p.stars), url: link.result, style: "primary" }], home] };
}

export function limitReached(sub: Subscription | null, env: Env, tg: Telegram, lang: Lang): Promise<OutMessage> | OutMessage {
  const t = TXT[lang];
  if (sub) return { text: t.monthEnded(date(sub.expires)), keyboard: [[{ text: t.home, callback_data: "m:home" }]] };
  return offer(t.ended(plan(env).free), env, tg, lang);
}

export type BillingAction = "view" | "cancel" | "resume" | "support";

export async function runBilling(action: BillingAction, userId: number, env: Env, store: Store, tg: Telegram, lang: Lang, now: number): Promise<OutMessage> {
  const t = TXT[lang];
  const home = [{ text: t.home, callback_data: "m:home" }];
  let sub = await store.subscription(userId, now);
  if (action === "support") {
    const u = support(env);
    const ref = sub ? `\n\n${t.ref}:\n<code>${userId} ${escapeHtml(sub.charge)}</code>` : "";
    return { text: u ? t.support(u) + ref : t.soon, keyboard: [home] };
  }
  if (!sub) return offer("", env, tg, lang);
  let head = "";
  if (action !== "view") {
    const canceled = action === "cancel";
    const r = await tg.call("editUserStarSubscription", { user_id: userId, telegram_payment_charge_id: sub.charge, is_canceled: canceled });
    if (r.ok) {
      sub = { ...sub, canceled };
      await store.saveSubscription(userId, sub);
    } else head = `⚠️ ${t.cancelFailed}\n\n`;
  }
  const a = allowance(sub, env);
  const left = Math.max(0, a.max - (await store.used(userId, a.scope)));
  return {
    text: head + (sub.canceled ? t.canceled : t.active)(date(sub.expires), left),
    keyboard: [[{ text: sub.canceled ? t.resume : t.cancel, callback_data: sub.canceled ? "p:resume" : "p:cancel" }], home],
  };
}

export async function answerCheckout(q: { id: string; currency: string; invoice_payload: string }, tg: Telegram, lang: Lang) {
  const ok = q.currency === "XTR" && q.invoice_payload === PAYLOAD;
  return tg.call("answerPreCheckoutQuery", { pre_checkout_query_id: q.id, ok, ...(ok ? {} : { error_message: TXT[lang].bad }) });
}

/** First payments and renewals. Safe to repeat when Telegram delivers it again. */
export async function recordPayment(p: Payment, userId: number, store: Store, lang: Lang, now: number): Promise<OutMessage | null> {
  if (p.currency !== "XTR" || p.invoice_payload !== PAYLOAD) return null;
  const old = await store.subscription(userId, now);
  const expires = (p.subscription_expiration_date ?? Math.floor(now / 1000) + PERIOD) * 1000;
  if (old && old.expires >= expires) return null;
  await store.saveSubscription(userId, { charge: p.telegram_payment_charge_id, expires });
  return old ? null : { text: TXT[lang].thanks };
}

/** Owner only: /refund <user id> <charge id>, both taken from the user's /paysupport code. */
export async function refund(text: string, store: Store, tg: Telegram): Promise<OutMessage> {
  const m = text.trim().match(/^\/refund(?:@\w+)?\s+(\d{1,20})\s+(\S{5,200})$/i);
  if (!m) return { text: "الاستخدام: <code>/refund رمز_المشترك</code>\n\nانسخ الرمز كاملاً كما يظهر للمشترك في /paysupport." };
  const user_id = Number(m[1]);
  const r = await tg.call("refundStarPayment", { user_id, telegram_payment_charge_id: m[2] });
  if (!r.ok) return { text: "❌ رفض تيليجرام الاسترداد. تأكد من الرمز، فقد يكون المبلغ مسترداً من قبل." };
  await tg.call("editUserStarSubscription", { user_id, telegram_payment_charge_id: m[2], is_canceled: true });
  await store.dropSubscription(user_id);
  return { text: "✅ تم رد النجوم وإيقاف الاشتراك." };
}
export const refundedText = (lang: Lang): OutMessage => ({ text: TXT[lang].refunded });
