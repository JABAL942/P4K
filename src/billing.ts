import { sellable, type Ctx } from "./context";
import { PLAN_IDS, PRODUCTS, type Config, type PlanId, type Product } from "./config";
import { day, homeRow, plain } from "./render";
import type { Payment, Person, Store } from "./storage";
import type { Telegram } from "./telegram";
import { tr, type Key } from "./text";
import type { Button, Keyboard, OutMessage, UiLang } from "./types";
import { escapeHtml } from "./validate";

/** Telegram only supports 30-day subscriptions. */
const PERIOD = 2_592_000;
const DAY = 86_400_000;
/** The 200-Star subscription sold before VITO INTEL. Its renewals keep PRO features. */
export const LEGACY = "sub-v1";

export interface TgPayment {
  currency: string; total_amount: number; invoice_payload: string;
  telegram_payment_charge_id: string; subscription_expiration_date?: number; is_recurring?: boolean;
}
export interface Subscription { charge: string; expires: number; canceled?: boolean; plan?: PlanId }

export const planName = (p: PlanId) => p.toUpperCase();
const rank = (p: PlanId) => PLAN_IDS.indexOf(p);

export interface Entitlement { plan: PlanId; expires: number; sub: Subscription | null }

/** The better of the paid plan and a complimentary one. */
export function entitlement(sub: Subscription | null, person: Person | null, now: number): Entitlement {
  const paid: PlanId = sub ? (sub.plan ?? "pro") : "free";
  const gift: PlanId = person?.plan && person.plan_until > now ? person.plan : "free";
  return rank(gift) > rank(paid) ? { plan: gift, expires: person!.plan_until, sub } : { plan: paid, expires: sub?.expires ?? 0, sub };
}

// ------------------------------------------------------------- payloads

export type Order =
  | { kind: "plan"; plan: PlanId; user: number }
  | { kind: "legacy" }
  | { kind: "one"; product: Product; user: number; handles: string[] };

export const planPayload = (plan: PlanId, user: number) => `s1:${plan}:${user}`;
export const productPayload = (product: Product, user: number, handles: string[]) => `o1:${[product, user, ...handles].join(":")}`;

export function parsePayload(raw: string): Order | null {
  if (raw === LEGACY) return { kind: "legacy" };
  const [type, what, user, ...handles] = raw.split(":");
  if (!/^\d{1,20}$/.test(user ?? "")) return null;
  if (type === "s1" && !handles.length && what !== "free" && PLAN_IDS.includes(what as PlanId)) return { kind: "plan", plan: what as PlanId, user: Number(user) };
  const count = what === "compare" ? 2 : 1;
  if (type === "o1" && PRODUCTS.includes(what as Product) && handles.length === count && handles.every((h) => /^[a-z0-9_.]{2,24}$/.test(h))) {
    return { kind: "one", product: what as Product, user: Number(user), handles };
  }
  return null;
}

const openFor = (cfg: Config, owner: boolean) => cfg.payments === "live" || (cfg.payments === "test" && owner);

/** A second subscription is refused, except right before the end of the current one. */
const duplicate = (sub: Subscription | null, plan: PlanId, now: number) =>
  !!sub && sub.expires - now > 2 * DAY && rank(plan) <= rank(sub.plan ?? "pro");

/** Last check before Telegram takes the Stars: person, currency, price and availability. */
export async function answerCheckout(
  q: { id: string; from: { id: number }; currency: string; total_amount: number; invoice_payload: string },
  cfg: Config, owner: boolean, store: Store, tg: Telegram, ui: UiLang, now: number,
): Promise<boolean> {
  const o = parsePayload(q.invoice_payload);
  let error: Key | null = "badCheckout";
  if (o && q.currency === "XTR") {
    if (o.kind === "legacy") {
      // The old offer is closed. Only somebody who already has it may continue.
      if (await store.subscription(q.from.id, now)) error = null;
    } else if (o.user === q.from.id && openFor(cfg, owner)) {
      if (o.kind === "plan") {
        if (q.total_amount === cfg.plans[o.plan].stars) error = duplicate(await store.subscription(q.from.id, now), o.plan, now) ? "already" : null;
      } else if (cfg.flags.products && q.total_amount === cfg.products[o.product]) error = null;
    }
  }
  await tg.call("answerPreCheckoutQuery", { pre_checkout_query_id: q.id, ok: !error, ...(error ? { error_message: tr(ui, error) } : {}) });
  return !error;
}

export type Recorded =
  | { kind: "duplicate" }
  | { kind: "unknown" }
  | { kind: "plan"; plan: PlanId; expires: number; renewal: boolean }
  | { kind: "one"; product: Product };

/** Runs only for Telegram's successful_payment message. Safe when delivered twice. */
export async function recordPayment(p: TgPayment, userId: number, store: Store, tg: Telegram, now: number): Promise<Recorded> {
  const o = parsePayload(p.invoice_payload);
  const data = { user: userId, charge: p.telegram_payment_charge_id, payload: p.invoice_payload };
  const base = { stars: p.total_amount, data };
  if (!o || p.currency !== "XTR" || (o.kind !== "legacy" && o.user !== userId)) {
    // Kept for a refund, but it unlocks nothing.
    return (await store.recordPayment({ ...base, product: "unknown", status: "paid" }, now)) ? { kind: "unknown" } : { kind: "duplicate" };
  }
  if (o.kind === "one") {
    return (await store.recordPayment({ ...base, product: o.product, status: "paid" }, now)) ? { kind: "one", product: o.product } : { kind: "duplicate" };
  }
  const plan: PlanId = o.kind === "legacy" ? "pro" : o.plan;
  const old = await store.subscription(userId, now);
  const expires = (p.subscription_expiration_date ?? Math.floor(now / 1000) + PERIOD) * 1000;
  const oldPlan = old?.plan ?? "pro";
  // A late message about an earlier period, or a lower plan, must not shorten what is active.
  const keep = !!old && (rank(oldPlan) > rank(plan) || (oldPlan === plan && old.expires >= expires));
  const fresh = await store.recordPayment({ ...base, product: plan, status: "delivered" }, now, keep ? undefined : { charge: data.charge, expires, plan });
  if (!fresh) return { kind: "duplicate" };
  // A new purchase replaces the old one, which must not keep renewing alongside it.
  if (old && !keep && !p.is_recurring && old.charge !== data.charge && !old.canceled) {
    await tg.call("editUserStarSubscription", { user_id: userId, telegram_payment_charge_id: old.charge, is_canceled: true });
  }
  return { kind: "plan", plan, expires, renewal: !!p.is_recurring || (!!old && oldPlan === plan) };
}

// ---------------------------------------------------------------- views

export async function invoice(c: Ctx, title: string, description: string, payload: string, stars: number, monthly: boolean): Promise<string | null> {
  const r = await c.tg.call<string>("createInvoiceLink", {
    title: title.slice(0, 32), description: description.slice(0, 255), payload, provider_token: "", currency: "XTR",
    prices: [{ label: title.slice(0, 32), amount: stars }], ...(monthly ? { subscription_period: PERIOD } : {}),
  });
  return r.ok && typeof r.result === "string" ? r.result : null;
}

export const canPay = (c: Ctx) => sellable(c.env) && openFor(c.cfg, c.owner);

const planText = (ui: UiLang, cfg: Config, id: PlanId) => {
  const p = cfg.plans[id];
  return tr(ui, "planLine", int(p.scans), p.reports, p.watch, p.history);
};
const int = (n: number) => n.toLocaleString("en-US");

export function plansView(c: Ctx, head = ""): OutMessage {
  const paid = PLAN_IDS.filter((p) => p !== "free");
  const current = c.ent.plan;
  const body = [
    ...(head ? [head, ""] : []),
    `${tr(c.ui, "plans")}\n${tr(c.ui, "current", planName(current))}`,
    "",
    `<b>FREE</b>\n${tr(c.ui, "freeLine", c.cfg.plans.free.scans, c.cfg.trial)}`,
    ...paid.map((p) => `\n<b>${planName(p)}</b> · ${int(c.cfg.plans[p].stars)} ⭐\n${planText(c.ui, c.cfg, p)}`),
    "",
    `<i>${tr(c.ui, "plansFoot")}</i>`,
    ...(canPay(c) ? [] : ["", tr(c.ui, "closed")]),
  ].join("\n");
  const buttons: Keyboard = canPay(c)
    ? paid.filter((p) => !duplicate(c.ent.sub, p, c.now)).map((p) => [{ text: tr(c.ui, "subscribeBtn", planName(p), int(c.cfg.plans[p].stars)), callback_data: `b:plan:${p}` }])
    : [];
  return { text: body, keyboard: [...buttons, homeRow(c.ui)] };
}

export async function planCheckout(c: Ctx, plan: PlanId): Promise<OutMessage> {
  if (!canPay(c)) return plansView(c);
  if (duplicate(c.ent.sub, plan, c.now)) return plain(c.ui, tr(c.ui, "already"));
  const stars = c.cfg.plans[plan].stars;
  const text = planText(c.ui, c.cfg, plan);
  const url = await invoice(c, `VITO INTEL ${planName(plan)}`, text.replace(/• /g, "").replace(/\n/g, ", "), planPayload(plan, c.userId), stars, true);
  if (!url) return plain(c.ui, tr(c.ui, "payFailed"));
  return plain(c.ui, `💎 <b>${planName(plan)}</b> · ${int(stars)} ⭐\n\n${text}\n\n<i>${tr(c.ui, "plansFoot")}</i>\n\n/terms · /paysupport`, [[{ text: tr(c.ui, "payBtn", int(stars)), url, style: "primary" }]]);
}

/** Shown when a service is not included. Buying once appears only while it can be bought. */
export function locked(c: Ctx, svc: Product, handles: string[], head: string): OutMessage {
  const buy: Button[][] = canPay(c) && c.cfg.flags.products
    ? [[{ text: tr(c.ui, "buyOne", c.cfg.products[svc]), callback_data: `b:${svc}:${handles.join(":")}`, style: "primary" }]]
    : [];
  const other: Button[][] = canPay(c) || !c.cfg.flags.referrals ? [] : [[{ text: tr(c.ui, "invite"), callback_data: "v:invite" }]];
  return plain(c.ui, head, [...buy, ...other, [{ text: tr(c.ui, "seePlans"), callback_data: "v:plans" }]]);
}

export async function accountView(c: Ctx, head = ""): Promise<OutMessage> {
  const { ent, ui } = c;
  const today = Math.floor(c.now / DAY);
  const p = c.cfg.plans[ent.plan];
  const [scans, reports, trial, waiting] = await Promise.all([
    c.store.used(c.userId, `scan:${today}`), p.reports ? c.store.used(c.userId, `rep:${ent.expires}`) : 0,
    c.store.used(c.userId, "analysis"), c.store.payments(c.uid, 10, "paid"),
  ]);
  const undelivered = waiting.filter((x) => x.product !== "unknown").length;
  const left = p.reports ? p.reports - reports : Math.max(0, c.cfg.trial - trial);
  const sub = ent.sub;
  const paid = sub && ent.expires === sub.expires;
  const buttons: Keyboard = [
    ...(undelivered ? [[{ text: tr(ui, "retry"), callback_data: "p:retry", style: "primary" } as Button]] : []),
    [{ text: tr(ui, "seePlans"), callback_data: "v:plans" }],
    ...(sub?.charge ? [[{ text: tr(ui, sub.canceled ? "resumeBtn" : "cancelBtn"), callback_data: sub.canceled ? "p:resume" : "p:cancel" }]] : []),
    ...(c.cfg.flags.referrals ? [[{ text: tr(ui, "invite"), callback_data: "v:invite" }]] : []),
    [{ text: tr(ui, "historyBtn"), callback_data: "p:history" }],
  ];
  return plain(ui, [
    ...(head ? [head, ""] : []),
    `<b>${tr(ui, "account")}</b>`, "",
    tr(ui, "current", planName(ent.plan)),
    ...(ent.plan === "free" ? [] : [tr(ui, paid && !sub.canceled ? "renews" : "ends", day(ent.expires))]),
    "",
    tr(ui, "scansToday", Math.max(0, p.scans - scans)),
    tr(ui, "leftReports", Math.max(0, left) + (c.person?.reports ?? 0)),
    ...(c.person?.scans ? [tr(ui, "extra", c.person.scans)] : []),
    ...(undelivered ? [tr(ui, "passes", undelivered)] : []),
  ].join("\n"), buttons);
}

export async function setRenewal(c: Ctx, on: boolean): Promise<OutMessage> {
  const sub = c.ent.sub;
  if (!sub) return accountView(c);
  const r = await c.tg.call("editUserStarSubscription", { user_id: c.userId, telegram_payment_charge_id: sub.charge, is_canceled: !on });
  if (!r.ok) return accountView(c, tr(c.ui, "cancelFailed"));
  const next = { ...sub, canceled: !on };
  await c.store.saveSubscription(c.userId, next);
  c.ent.sub = next;
  if (!on) c.cancelled = true;
  return accountView(c);
}

const label = (ui: UiLang, product: string) => (PRODUCTS.includes(product as Product) ? tr(ui, product as Key) : product === "unknown" ? "?" : `💎 ${product.toUpperCase()}`);
const receipt = (ui: UiLang, p: Payment) =>
  `${day(p.at)} · ${label(ui, p.product)} · <b>${p.stars} ⭐</b>${p.status === "refunded" ? ` (${tr(ui, "refundedTag")})` : ""}\n<code>${p.data.user} ${escapeHtml(p.data.charge)}</code>`;

export async function historyView(c: Ctx): Promise<OutMessage> {
  const list = await c.store.payments(c.uid, 10);
  return plain(c.ui, `<b>${tr(c.ui, "historyBtn")}</b>\n\n${list.length ? list.map((p) => receipt(c.ui, p)).join("\n\n") : tr(c.ui, "noPayments")}`);
}

export async function supportView(c: Ctx): Promise<OutMessage> {
  const list = await c.store.payments(c.uid, 3);
  // Subscriptions sold before payments were recorded separately.
  const old = c.ent.sub && !list.some((p) => p.data.charge === c.ent.sub!.charge) ? [`<code>${c.userId} ${escapeHtml(c.ent.sub.charge)}</code>`] : [];
  const refs = [...list.map((p) => receipt(c.ui, p)), ...old];
  return plain(c.ui, `${tr(c.ui, "supportText", c.support)}${refs.length ? `\n\n${tr(c.ui, "supportRef")}\n\n${refs.join("\n\n")}` : ""}`);
}

/** Owner only: /refund <user id> <charge id>, as shown to the user in /paysupport. */
export async function refund(text: string, store: Store, tg: Telegram, now: number): Promise<OutMessage> {
  const m = text.trim().match(/^\/refund(?:@\w+)?\s+(\d{1,20})\s+(\S{5,200})$/i);
  if (!m) return { text: "الاستخدام: <code>/refund رمز_العملية</code>\n\nانسخ الرمز كاملاً كما يظهر للمستخدم في /paysupport." };
  const user_id = Number(m[1]);
  const r = await tg.call("refundStarPayment", { user_id, telegram_payment_charge_id: m[2] });
  if (!r.ok) return { text: "❌ رفض تيليجرام الاسترداد. تأكد من الرمز، فقد يكون المبلغ مسترداً من قبل." };
  if ((await store.subscription(user_id, now))?.charge === m[2]) {
    await tg.call("editUserStarSubscription", { user_id, telegram_payment_charge_id: m[2], is_canceled: true });
  }
  await store.undoPayment(user_id, m[2]!, now);
  await store.audit("refund", now);
  return { text: "✅ تم رد النجوم وإيقاف ما اشتراه بها." };
}
