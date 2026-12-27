import type { WebhookInfo } from "./health";
import type { Store } from "./storage";
import type { Telegram } from "./telegram";
import type { Keyboard, OutMessage } from "./types";

export type AdminAction = "status" | "pause" | "resume";

/** Returns an action only for the exact owner ID; everyone else gets null. */
export function adminAction(input: string, isCallback: boolean, userId: number, ownerId: string | undefined): AdminAction | null {
  if (!ownerId || String(userId) !== ownerId.trim()) return null;
  if (isCallback) return ({ "a:status": "status", "a:pause": "pause", "a:resume": "resume" } as const)[input as "a:status"] ?? null;
  const cmd = input.trim().match(/^\/(admin|status|pause|resume)(?:@\w+)?$/i)?.[1]?.toLowerCase();
  return cmd === "admin" ? "status" : ((cmd as AdminAction | undefined) ?? null);
}

export async function runAdmin(action: AdminAction, store: Store, tg: Telegram, edit: boolean): Promise<OutMessage> {
  if (action !== "status") await store.set("paused", action === "pause" ? "1" : "0");
  const [paused, credits, subs, stats, info] = await Promise.all([store.get("paused"), store.get("credits"), store.subscribers(Date.now()), store.stats(), tg.call<WebhookInfo>("getWebhookInfo")]);
  const n = (k: string) => (stats[k] ?? 0).toLocaleString("en-US");
  const kinds = Object.entries(stats).filter(([k]) => k.startsWith("err:")).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const w = info.ok ? info.result : null;
  const lastError = w?.last_error_date ? new Date(w.last_error_date * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "لا يوجد";
  const keyboard: Keyboard = [
    [paused === "1"
      ? { text: "▶️ استئناف الاستقبال", callback_data: "a:resume", style: "success" }
      : { text: "⏸️ إيقاف مؤقت", callback_data: "a:pause", style: "danger" }],
    [{ text: "🔄 تحديث", callback_data: "a:status" }],
  ];
  return {
    edit,
    keyboard,
    text: [
      "🧭 <b>لوحة المالك</b>",
      "",
      `الخدمة: ${paused === "1" ? "⏸️ متوقفة مؤقتاً" : "✅ تعمل"}`,
      `الربط مع تيليجرام: ${w ? (w.url ? "✅ مرتبط" : "❌ غير مرتبط") : "⚠️ تعذر الفحص"}`,
      `رسائل بالانتظار: ${w?.pending_update_count ?? "?"}`,
      `آخر خطأ تسليم: ${lastError}`,
      "",
      `الاستخدامات: ${n("updates")}`,
      `عمليات بحث: ${n("lookups")}`,
      `تحليلات ومقارنات: ${n("insights")}`,
      `مشتركون الآن: ${subs}`,
      `رصيد البحث المتبقي: ${credits ?? "غير معروف"}`,
      `بلاغات بدأت: ${n("reports_started")}`,
      `مسودات اكتملت: ${n("drafts")}`,
      `أخطاء: ${n("errors")}`,
      ...kinds.map(([k, v]) => `  • <code>${k.slice(4)}</code>: ${v}`),
      "",
      "<i>أرقام إجمالية فقط، بلا هويات أو محادثات.</i>",
    ].join("\n"),
  };
}
