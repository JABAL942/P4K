import { PLAN_IDS, applySetting, type Config, type PlanId } from "./config";
import type { WebhookInfo } from "./health";
import { int } from "./render";
import type { Store } from "./storage";
import { ltr } from "./text";
import type { Telegram } from "./telegram";
import type { Keyboard, OutMessage } from "./types";
import { escapeHtml } from "./validate";

const DAY = 86_400_000;
export type AdminAction =
  | { page: "status" | "money" | "settings" | "export" | "audit" }
  | { pause: boolean }
  | { set: string }
  | { grant: string }
  | { block: string; on: boolean };

/** Returns an action only for the exact owner ID; everyone else gets null. */
export function adminAction(input: string, isCallback: boolean, userId: number, ownerId: string | undefined): AdminAction | null {
  if (!ownerId || String(userId) !== ownerId.trim()) return null;
  if (isCallback) {
    const a = input.match(/^a:(\w+)$/)?.[1];
    if (a === "pause" || a === "resume") return { pause: a === "pause" };
    return a === "status" || a === "money" || a === "settings" || a === "export" || a === "audit" ? { page: a } : null;
  }
  const m = input.trim().match(/^\/(admin|status|money|config|export|audit|pause|resume|set|grant|block|unblock)(?:@\w+)?(?:\s+([\s\S]*))?$/i);
  if (!m) return null;
  const [cmd, rest = ""] = [m[1]!.toLowerCase(), m[2]?.trim()];
  switch (cmd) {
    case "pause": case "resume": return { pause: cmd === "pause" };
    case "set": return { set: rest };
    case "grant": return { grant: rest };
    case "block": case "unblock": return { block: rest, on: cmd === "block" };
    case "money": case "export": case "audit": return { page: cmd };
    case "config": return { page: "settings" };
    default: return { page: "status" };
  }
}

const TABS: Keyboard = [
  [{ text: "📊 الحالة", callback_data: "a:status" }, { text: "💰 الأرباح", callback_data: "a:money" }],
  [{ text: "⚙️ الأسعار والميزات", callback_data: "a:settings" }, { text: "📤 تصدير", callback_data: "a:export" }],
];
const rate = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "لا بيانات");
const usd = (n: number) => ltr(`${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`);

export interface Period { stars: number; refunded: number; credits: number; dataCost: number; hosting: number; profit: number }

/** Estimated rewards minus known costs. Nothing here is money already withdrawn. */
export async function period(store: Store, cfg: Config, from: number, to: number): Promise<Period> {
  const [rows, stats, after] = await Promise.all([
    store.revenue(from * DAY, to * DAY), store.stats(from), to * DAY > Date.now() ? {} as Record<string, number> : store.stats(to),
  ]);
  const stars = rows.reduce((a, r) => a + r.stars, 0);
  const credits = (stats.credits_used ?? 0) - (after.credits_used ?? 0);
  const dataCost = credits * cfg.usdPerCredit;
  const hosting = (cfg.usdHosting * (to - from)) / 30;
  return { stars, refunded: rows.reduce((a, r) => a + r.refunded, 0), credits, dataCost, hosting, profit: stars * cfg.usdPerStar - dataCost - hosting };
}

async function moneyPage(store: Store, cfg: Config, now: number): Promise<string> {
  const today = Math.floor(now / DAY);
  const [d, w, m, products, audience, stats] = await Promise.all([
    period(store, cfg, today, today + 1), period(store, cfg, today - 6, today + 1), period(store, cfg, today - 29, today + 1),
    store.revenue(0), store.audience(now), store.stats(),
  ]);
  const total = products.reduce((a, r) => a + r.stars, 0);
  const s = (k: string) => stats[k] ?? 0;
  const line = (name: string, p: Period) => `${name}: <b>${int(p.stars)} ⭐</b> · ربح تقديري ${usd(p.profit)}`;
  return [
    "💰 <b>الأرباح</b>", "",
    line("اليوم", d), line("7 أيام", w), line("30 يوماً", m),
    "",
    `مجموع النجوم: <b>${int(total)} ⭐</b> ≈ ${usd(total * cfg.usdPerStar)}`,
    `مُسترد: ${int(products.reduce((a, r) => a + r.refunded, 0))} ⭐`,
    `معدل الدفع لكل مشترٍ: ${audience.payers ? `${int(total / audience.payers)} ⭐` : "لا بيانات"}`,
    `دفعات فاشلة أو مرفوضة: ${s("pay_failed")}`,
    "",
    "<b>مصاريف آخر 30 يوماً</b>",
    `مزوّد البيانات: ${int(m.credits)} رصيد ≈ ${usd(m.dataCost)}`, `الاستضافة: ${usd(m.hosting)}`, "الذكاء الاصطناعي: $0 (غير مفعّل)",
    "",
    `التحويل من مجاني لمدفوع: ${rate(audience.payers, audience.total)}`,
    `التجديد: ${rate(s("subs_renewed"), s("subs_renewed") + s("subs_ended"))}`,
    `الإلغاء من البوت: ${rate(s("subs_cancelled"), s("subs_new"))}`,
    "",
    "<b>الأكثر مبيعاً</b>",
    ...(products.length ? products.slice(0, 8).map((r) => `• ${escapeHtml(r.product)}: ${r.n} × = ${int(r.stars)} ⭐`) : ["لا مبيعات بعد"]),
    "",
    `<i>تقدير على أساس $${cfg.usdPerStar} للنجمة. ليس مبلغاً مسحوباً ولا ربحاً محققاً.</i>`,
  ].join("\n");
}

function settingsPage(cfg: Config, head = ""): string {
  const list = (o: object) => Object.entries(o).map(([k, v]) => `${k}=${typeof v === "boolean" ? (v ? "on" : "off") : v}`).join("  ");
  return [
    ...(head ? [head, ""] : []),
    "⚙️ <b>الأسعار والميزات</b>", "",
    `الدفع: <b>${{ off: "⛔ مقفل", test: "🧪 لك فقط", live: "✅ مفتوح للجميع" }[cfg.payments]}</b>`,
    "",
    ...PLAN_IDS.map((p) => `<b>plans.${p}</b>\n${list(cfg.plans[p])}`),
    `<b>products</b>\n${list(cfg.products)}`, `<b>flags</b>\n${list(cfg.flags)}`, `<b>cpm</b>\n${list(cfg.cpm)}`,
    list({ trial: cfg.trial, usdPerStar: cfg.usdPerStar, usdPerCredit: cfg.usdPerCredit, usdHosting: cfg.usdHosting, watchMinFollowers: cfg.watchMinFollowers, referralMonthlyCap: cfg.referralMonthlyCap, dailyTargetStars: cfg.dailyTargetStars, lowCredits: cfg.lowCredits }),
    "",
    "<b>التعديل:</b>",
    "<code>/set payments test</code>", "<code>/set plans.pro.stars 450</code>", "<code>/set flags.value off</code>",
    "<code>/grant USER_ID pro 7</code> منح باقة", "<code>/block USER_ID</code> · <code>/unblock USER_ID</code>",
  ].join("\n");
}

async function statusPage(store: Store, tg: Telegram, now: number): Promise<{ text: string; paused: boolean }> {
  const [paused, credits, stats, info, a] = await Promise.all([
    store.get("paused"), store.get("credits"), store.stats(), tg.call<WebhookInfo>("getWebhookInfo"), store.audience(now),
  ]);
  const n = (k: string) => int(stats[k] ?? 0);
  const kinds = Object.entries(stats).filter(([k]) => k.startsWith("err:")).sort((x, y) => y[1] - x[1]).slice(0, 5);
  const w = info.ok ? info.result : null;
  const lastError = w?.last_error_date ? new Date(w.last_error_date * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "لا يوجد";
  const paying = Object.values(a.byPlan).reduce((x, y) => x + y, 0);
  return {
    paused: paused === "1",
    text: [
      "🧭 <b>لوحة المالك</b>", "",
      `الخدمة: ${paused === "1" ? "⏸️ متوقفة مؤقتاً" : "✅ تعمل"}`,
      `الربط مع تيليجرام: ${w ? (w.url ? "✅ مرتبط" : "❌ غير مرتبط") : "⚠️ تعذر الفحص"}`,
      `رسائل بالانتظار: ${w?.pending_update_count ?? "?"} · آخر خطأ تسليم: ${lastError}`,
      `رصيد المزوّد المتبقي: ${credits ?? "غير معروف"}`,
      "",
      `👥 المستخدمون: <b>${int(a.total)}</b> · جدد خلال 30 يوماً: ${int(a.fresh)}`,
      `نشطون: اليوم ${int(a.day)} · 7 أيام ${int(a.week)} · 30 يوماً ${int(a.month)}`,
      `مجاني ${int(Math.max(0, a.total - paying))} · ${(["pro", "vip", "business"] as const).map((p) => `${p.toUpperCase()} ${a.byPlan[p] ?? 0}`).join(" · ")}`,
      `اللغات: ${a.langs.map((x) => `${x.lang} ${x.n}`).join(" · ") || "لا بيانات"}`,
      `دعوات ناجحة: ${n("referrals")}`,
      "",
      `🔍 فحوصات ناجحة: ${n("lookups")} · فاشلة: ${n("scan_failed")}`,
      `🆓 حسابات جُلبت مجاناً: ${n("free_ok")} · تعذّرت: ${n("free_failed")}`,
      `📊 تقارير: ${n("insights")}`,
      `👁 حسابات متابَعة: ${a.watches} · تنبيهات أُرسلت: ${n("alerts")}`,
      `📝 بلاغات بدأت: ${n("reports_started")} · مسودات اكتملت: ${n("drafts")}`,
      `أخطاء: ${n("errors")}`,
      ...kinds.map(([k, v]) => `  • <code>${escapeHtml(k.slice(4))}</code>: ${v}`),
      "",
      "<i>أرقام إجمالية فقط، بلا هويات أو محادثات.</i>",
    ].join("\n"),
  };
}

export async function runAdmin(a: AdminAction, cfg: Config, store: Store, tg: Telegram, ownerId: number, now: number): Promise<OutMessage> {
  if ("set" in a) {
    const [path = "", value = "", extra] = a.set.split(/\s+/);
    if (!path) return { text: settingsPage(cfg), keyboard: TABS };
    const next = extra !== undefined ? "value" : applySetting(cfg, path, value);
    if (typeof next === "string") {
      return { text: { unknown: "❌ لا يوجد إعداد بهذا الاسم. القائمة: /config", value: "❌ قيمة غير صالحة لهذا الإعداد.", unbuilt: "❌ هذه الميزة ليس لها مصدر بيانات جاهز، فلا يمكن تفعيلها." }[next] ?? "❌" };
    }
    await store.set("settings", JSON.stringify(next));
    await store.audit(`set ${path} ${value}`, now);
    return { text: settingsPage(next, `✅ <code>${escapeHtml(path)}</code> = ${escapeHtml(value)}`), keyboard: TABS };
  }
  if ("grant" in a) {
    const m = a.grant.match(/^(\d{1,20})\s+(pro|vip|business)\s+(\d{1,3})$/i);
    if (!m || Number(m[3]) < 1) return { text: "الاستخدام: <code>/grant USER_ID pro 7</code>\nيعرف المستخدم رقمه من /myid" };
    const ok = await store.grant(await store.uid(Number(m[1])), m[2]!.toLowerCase() as PlanId, Number(m[3]), now);
    if (ok) await store.audit(`grant ${m[2]!.toLowerCase()} ${m[3]}`, now);
    return { text: ok ? "✅ تم منح الباقة." : "❌ المستخدم لم يراسل البوت بعد، أو لديه باقة مجانية أعلى." };
  }
  if ("block" in a) {
    if (!/^\d{1,20}$/.test(a.block) || Number(a.block) === ownerId) return { text: "الاستخدام: <code>/block USER_ID</code>" };
    await store.block(Number(a.block), a.on);
    await store.audit(a.on ? "block" : "unblock", now);
    return { text: a.on ? "✅ تم حظر المستخدم من البوت." : "✅ تم رفع الحظر." };
  }
  if ("page" in a && a.page === "money") return { text: await moneyPage(store, cfg, now), keyboard: TABS };
  if ("page" in a && a.page === "settings") return { text: settingsPage(cfg), keyboard: TABS };
  if ("page" in a && a.page === "audit") {
    const log = await store.auditLog();
    return { text: `🗒 <b>سجل الإدارة</b>\n\n${log.map((x) => `${new Date(x.at).toISOString().slice(0, 16).replace("T", " ")} · <code>${escapeHtml(x.action)}</code>`).join("\n") || "فارغ"}`, keyboard: TABS };
  }
  if ("page" in a && a.page === "export") {
    const r = await tg.document(ownerId, `vito-intel-${new Date(now).toISOString().slice(0, 10)}.csv`, await store.report(), "text/csv");
    return { text: r.ok ? "📤 هذا تقرير الأعمال، بأرقام إجمالية فقط." : "❌ تعذر إرسال الملف.", keyboard: TABS };
  }
  if ("pause" in a) {
    await store.set("paused", a.pause ? "1" : "0");
    await store.audit(a.pause ? "pause" : "resume", now);
  }
  const s = await statusPage(store, tg, now);
  return {
    text: s.text,
    keyboard: [
      ...TABS,
      [s.paused ? { text: "▶️ استئناف الاستقبال", callback_data: "a:resume", style: "success" } : { text: "⏸️ إيقاف مؤقت", callback_data: "a:pause", style: "danger" }],
    ],
  };
}

/** Sent after the end of a day, a week (Mondays) and a month (the 1st). */
export async function summary(store: Store, cfg: Config, now: number): Promise<string> {
  const today = Math.floor(now / DAY);
  const d = new Date(now);
  const spans: [string, number][] = [["أمس", 1], ...(d.getUTCDay() === 1 ? [["آخر 7 أيام", 7] as [string, number]] : []), ...(d.getUTCDate() === 1 ? [["آخر 30 يوماً", 30] as [string, number]] : [])];
  const out = ["📬 <b>ملخص VITO INTEL</b>"];
  for (const [name, days] of spans) {
    const [p, before, stats, after] = await Promise.all([
      period(store, cfg, today - days, today), period(store, cfg, today - 2 * days, today - days), store.stats(today - days), store.stats(today),
    ]);
    const n = (k: string) => int((stats[k] ?? 0) - (after[k] ?? 0));
    out.push(
      "", `<b>${name}</b>`, `النجوم: <b>${int(p.stars)} ⭐</b> (قبلها ${int(before.stars)})`, `ربح تقديري: ${usd(p.profit)}`,
      `مستخدمون جدد: ${n("new_users")} · فحوصات: ${n("lookups")} · تقارير: ${n("insights")}`, `اشتراكات جديدة: ${n("subs_new")} · أخطاء: ${n("errors")}`,
      ...(before.stars >= 200 && p.stars < before.stars / 2 ? ["📉 الإيراد نزل أكثر من النصف."] : []),
      ...(p.profit < 0 ? ["⚠️ المصاريف أعلى من الإيراد في هذه الفترة."] : []),
    );
  }
  return out.join("\n");
}
