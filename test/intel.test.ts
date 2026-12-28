import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { productPayload } from "../src/billing";
import { FakeTelegram, OWNER, Person, configure, cron, env, nextId, post, textUpdate, wipeDb } from "./helpers";

let tg: FakeTelegram;
let logs: string[];
const DAY = 86_400_000;
const AVATAR = "https://p16-common-sign.tiktokcdn-us.com/tos/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa~crop.jpeg?x=1";
const videos = (n = 6, base = 1000) => Array.from({ length: n }, (_, i) => ({
  aweme_id: `730000000000000000${i}`, create_time: 1_790_000_000 - i * 172_800, statistics: { play_count: base * (i + 1), digg_count: 50 * (i + 1), comment_count: 0, share_count: 0 },
}));
let user: Record<string, unknown>;
let followers: number;
let count: number;
let list: unknown[];
const provider = (path: string, handle: string) =>
  Response.json(path === "profile/videos" ? { success: true, credits_remaining: 949, aweme_list: list } : path === "profile/region"
    ? { success: true, credits_remaining: 950, region: "JO" }
    : {
        success: true, credits_remaining: 951,
        user: { id: "7000000000000000001", uniqueId: handle, nickname: "<b>Demo</b>", signature: "راسلني demo@example.com", createTime: 1551621362, uniqueIdModifyTime: 0, nickNameModifyTime: 1788809393, language: "en", ...user },
        stats: { followerCount: 1 }, statsV2: { followerCount: String(followers), heartCount: "7", videoCount: String(count) },
      });

beforeEach(async () => {
  await wipeDb();
  tg = new FakeTelegram();
  [user, followers, count, list] = [{}, 104_641, 8, videos()];
  tg.provider = provider;
  logs = [];
  vi.spyOn(console, "log").mockImplementation((...a) => void logs.push(a.join(" ")));
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const person = (id: number) => new Person(tg, id);
const travel = (ms: number) => vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + ms });
const dump = async (...tables: string[]) => JSON.stringify(await Promise.all(tables.map(async (t) => (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results)));
const visible = (html: string) => html.replace(/<[^>]+>/g, "").length;

interface PayOptions { kind?: string; days?: number; id?: number; recurring?: boolean; currency?: string }
const pay = (id: number, payload: string, stars: number, charge: string, o: PayOptions = {}) => {
  const u: any = textUpdate(id, "", o.id ?? nextId());
  delete u.message.text;
  u.message[o.kind ?? "successful_payment"] = {
    currency: o.currency ?? "XTR", total_amount: stars, invoice_payload: payload, telegram_payment_charge_id: charge,
    ...(o.days ? { subscription_expiration_date: Math.floor(Date.now() / 1000) + o.days * 86_400 } : {}), ...(o.recurring ? { is_recurring: true } : {}),
  };
  return post(u);
};
const checkout = async (id: number, payload: string, stars: number, currency = "XTR") => {
  await post({ update_id: nextId(), pre_checkout_query: { id: "q", from: { id }, currency, total_amount: stars, invoice_payload: payload } });
  return tg.calls.filter((c) => c.method === "answerPreCheckoutQuery").at(-1)!.body.ok as boolean;
};
const status = async () => (await env.DB.prepare("SELECT product, status FROM payments ORDER BY at").all()).results;

describe("scan", () => {
  it("shows public facts, escaped, without contact data, and says what region means", async () => {
    const p = person(1);
    await p.say("@demo.user");
    for (const x of ["الأردن", "🇯🇴", "104,641", "2019-03-03", "2026-09-07", "لا يظهر تعديل", "&lt;b&gt;Demo", "المتبقي اليوم: 2", "ليست موقع الشخص", "آخر تحديث"]) expect(p.screen.text).toContain(x);
    expect(p.screen.text).not.toMatch(/example\.com|1970/);
  });
  it("starts in Arabic whatever the Telegram app uses, and remembers a manual choice", async () => {
    const u: any = textUpdate(1, "/start");
    u.message.from.language_code = "fr-CA";
    await post(u);
    expect(tg.last.text).toContain("أهلاً");
    const p = person(1);
    await p.say("/language");
    await p.tap("Français");
    await p.say("demo1");
    expect(p.screen.text).toContain("Jordanie");
    expect(p.screen.text).toContain("abonnés");
    await p.say("/language");
    await p.tap("English");
    await p.say("demo1");
    expect(p.screen.text).toContain("Jordan");
  });
  it("shows the picture within the caption limit in every language, and falls back to text", async () => {
    user = { avatarMedium: AVATAR, nickname: "ن".repeat(300), signature: "ب".repeat(900) };
    const p = person(1);
    for (const l of ["ar", "en", "fr"]) {
      await p.tapData(`l:${l}`);
      await p.say("demo1");
      const photo = tg.calls.filter((c) => c.method === "sendPhoto").at(-1)!.body;
      expect(photo.photo).toBe(AVATAR);
      expect(visible(photo.caption)).toBeLessThan(1024);
    }
    tg.responder = (m) => (m === "sendPhoto" ? Response.json({ ok: false, description: "wrong file" }, { status: 400 }) : undefined);
    await person(2).say("demo1");
    expect(tg.last.text).toContain("104,641");
    user = { avatarMedium: "https://evil.example/tiktokcdn.com/x.jpeg" };
    tg.calls = [];
    await person(2).say("demo2");
    expect(tg.calls.some((c) => c.method === "sendPhoto")).toBe(false);
  });
  it("allows three a day even in parallel and after /delete, and renews the next day", async () => {
    const p = person(1);
    await p.say("/start");
    await Promise.all([0, 1, 2, 3].map((i) => p.say(`user${i}`)));
    expect(tg.lookups.filter((x) => x.startsWith("profile:"))).toHaveLength(3);
    await p.say("/delete");
    await p.say("other");
    expect(p.screen.text).toContain("انتهت فحوصات اليوم (3)");
    travel(DAY);
    await p.say("other");
    expect(p.screen.text).toContain("104,641");
  });
  it("does not limit the owner", async () => {
    const o = person(OWNER);
    for (const h of ["g11", "g22", "g33", "g44"]) await o.say(h);
    expect(o.screen.text).toContain("104,641");
  });
  it("serves repeats from an encrypted cache and logs no usernames", async () => {
    await person(1).say("demo.user");
    await person(2).say("@DEMO.user");
    expect(tg.lookups).toEqual(["profile:demo.user", "profile/region:demo.user"]);
    expect(await dump("profiles", "lookups", "people", "users")).not.toMatch(/demo|7000000000000000001/i);
    expect(logs.join()).not.toMatch(/demo/i);
    await cron(Date.now() + 31 * DAY);
    expect(await dump("profiles")).toBe("[[]]");
  });
  it("explains failures and gives back only what cost nothing", async () => {
    const p = person(1);
    tg.provider = () => Response.json({ success: true, account_deactivated: true });
    await p.say("ghost1");
    expect(p.screen.text).toContain("لم أجد هذا الحساب");
    expect(tg.lookups).toHaveLength(1);
    for (const r of [() => new Response("oops", { status: 500 }), () => Response.json({}, { status: 402 })]) {
      tg.provider = r;
      await p.say("demo1");
      expect(p.screen.text).toContain("لم يُحسب");
    }
    tg.provider = (path, h) => (path === "profile/region" ? new Response("", { status: 500 }) : provider(path, h));
    await p.say("demo3");
    expect(p.screen.text).toContain("دولة الحساب: <b>غير متوفر</b>");
    expect(p.screen.text).toContain("المتبقي اليوم: 1");
    await post(textUpdate(2, "demo9"), undefined, { ...env, SCRAPECREATORS_KEY: undefined });
    expect(tg.last.text).toContain("تعذر جلب");
  });
  it("reads the public page for free, and pays only when it gives nothing", async () => {
    const html = (detail: unknown) => new Response(`<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">{"__DEFAULT_SCOPE__":{"webapp.a":{"x":1},"webapp.user-detail":${JSON.stringify(detail)},"webapp.b":{}}}</script></html>`);
    const found = (h: string) => ({
      statusCode: 0, userInfo: {
        user: { id: "42", uniqueId: h, nickname: 'a "}{\\', signature: "", createTime: 1551621362 },
        stats: { followerCount: 1, heartCount: -5 }, statsV2: { followerCount: "222333", heartCount: "2707466391" },
      },
    });
    const p = person(1);
    tg.page = (h) => html(found(h));
    await p.say("demo1");
    for (const x of ["222,333", "2,707,466,391", 'a "}{\\', "2019-03-03"]) expect(p.screen.text.replace(/&quot;/g, '"')).toContain(x);
    expect(tg.lookups).toEqual(["profile/region:demo1"]);
    await post(textUpdate(2, "demo2"), undefined, { ...env, SCRAPECREATORS_KEY: undefined });
    expect(tg.last.text).toContain("222,333");
    tg.page = () => html({ statusCode: 10221 });
    await p.say("ghost1");
    expect(p.screen.text).toContain("لم أجد هذا الحساب");
    expect(tg.lookups).toHaveLength(1);
    // A blocked, changed, cut or mismatched page never shows wrong data.
    const bad = [() => new Response("captcha"), () => html({ statusCode: 10222 }), () => new Response('"webapp.user-detail":{"a":"'), () => html(found("someone.else")), () => new Response(null, { status: 302, headers: { location: "/login" } })];
    for (const [i, page] of bad.entries()) {
      tg.page = page;
      await person(OWNER).say(`other${i}`);
      expect(tg.last.text).toContain("104,641");
      expect(tg.lookups).toContain(`profile:other${i}`);
    }
    await person(OWNER).say("/admin");
    expect(tg.last.text).toContain("جُلبت مجاناً: 3 · تعذّرت: 5");
  });
  it("keeps a report's username and an open question apart from scans", async () => {
    const p = person(1);
    await p.say("/newreport");
    await p.tap("حساب");
    await p.tap("تنمر");
    await p.say("@demo.user");
    expect(tg.lookups).toHaveLength(0);
    await p.say("/scan demo.user");
    expect(p.screen.text).toContain("104,641");
    await p.say("شاهدت حساباً خيالياً يكرر عبارات مسيئة.");
    expect(p.screen.text).toContain("متى شاهدت");
  });
  it("handles a redelivered message once", async () => {
    const u = textUpdate(1, "demo.user", nextId());
    await Promise.all([post(u), post(u)]);
    expect(tg.lookups).toHaveLength(2);
    expect(tg.messages).toHaveLength(1);
  });
});

describe("reports", () => {
  it("gives one free advanced analysis with its sample and correct numbers", async () => {
    const p = person(1);
    await p.say("/start");
    await p.tap("قسم التحليل");
    await p.tap("تحليل متقدم");
    await p.say("not valid!");
    expect(p.screen.text).toContain("ليس يوزر صحيحاً");
    await p.say("demo1");
    for (const x of ["آخر 6 فيديو", "3,500", "5.0%", "كل 2.0 يوم", "6,000", "جودة الجمهور غير متاحة", "تجربتك المجانية"]) expect(p.screen.text).toContain(x);
    await p.tapData("r:advanced:demo2");
    expect(p.screen.text).toContain("ضمن الباقات المدفوعة");
    // Payments are closed by default, so nothing may be offered for sale.
    expect(p.buttons.some((b) => b.callback_data?.startsWith("b:"))).toBe(false);
  });
  it("does not count a report without enough data, and limits such attempts", async () => {
    list = videos(4);
    const p = person(1);
    await p.tapData("r:advanced:demo1");
    expect(p.screen.text).toContain("بيانات غير كافية");
    tg.provider = (path, h) => (path === "profile/videos" ? new Response("", { status: 500 }) : provider(path, h));
    await p.tapData("r:advanced:demo2");
    expect(p.screen.text).toContain("لم يُحسب");
    for (let i = 0; i < 9; i++) await p.tapData(`r:advanced:extra${i}`);
    expect(p.screen.text).toContain("حاول غداً");
    [list, tg.provider] = [videos(), provider];
    travel(DAY);
    await p.tapData("r:advanced:demo3");
    expect(p.screen.text).toContain("3,500");
  });
  it("counts plan reports: two for a comparison, none for a failure", async () => {
    await configure({ "plans.pro.reports": "3" });
    await pay(1, "s1:pro:1", 399, "c1", { days: 30 });
    const p = person(1);
    await p.say("/compare");
    await p.say("demo1");
    await p.say("demo1");
    expect(p.screen.text).toContain("حسابين مختلفين");
    await p.say("demo2");
    for (const x of ["@demo1", "@demo2", "الخلاصة", "متقاربان", "التقارير المتبقية: 1"]) expect(p.screen.text).toContain(x);
    // The same comparison again today is free.
    await p.say("/compare demo1 demo2");
    expect(p.screen.text).toContain("الخلاصة");
    await p.say("/compare demo1 demo3");
    expect(p.screen.text).toContain("استخدمت كل تقارير باقتك");
    await p.say("/score demo1");
    for (const x of ["/ 100", "65%", "مؤشرات الجمهور (10%): <b>غير متوفر</b>", "التقارير المتبقية: 0"]) expect(p.screen.text).toContain(x);
  });
  it("labels the marketing value as an estimate, with its assumptions", async () => {
    await person(OWNER).say("/value demo1");
    for (const x of ["تقدير وليس دخلاً فعلياً", "3$ / 8$ / 15$", "درجة الثقة"]) expect(tg.last.text).toContain(x);
  });
  it("keeps every report within Telegram's limit in every language", async () => {
    const o = person(OWNER);
    list = videos(30, 123_456);
    for (const l of ["ar", "en", "fr"]) {
      await o.tapData(`l:${l}`);
      for (const h of [`a${"x".repeat(23)}`]) for (const cmd of [`/bundle ${h}`, `/compare ${h} b${"x".repeat(23)}`]) {
        await o.say(cmd);
        expect(visible(o.screen.text)).toBeLessThan(4096);
        for (const b of o.buttons) if (b.callback_data) expect(new TextEncoder().encode(b.callback_data).length).toBeLessThanOrEqual(64);
      }
    }
  });
  it("switches single features off", async () => {
    await configure({ "flags.score": "off" });
    await person(OWNER).say("/score demo1");
    expect(tg.last.text).toContain("غير متاحة");
    expect(tg.lookups).toHaveLength(0);
  });
});

describe("wording and layout", () => {
  it("never points at a purchase while nothing is for sale", async () => {
    const p = person(1);
    for (const say of ["/score demo1", "/compare demo1 demo2", "/watch demo1", "/watch"]) {
      await p.say(say);
      expect(p.screen.text).toContain("ستفتح قريباً");
      expect(p.screen.text).not.toMatch(/شراء|⭐/);
    }
    await configure({ payments: "live" });
    await p.say("/score demo1");
    expect(p.screen.text).toContain("شراء واحدة");
  });
  it("answers text it cannot read without talking about reports", async () => {
    await person(1).say("شو هذا البوت");
    expect(tg.last.text).toContain("لم أفهم");
    expect(tg.last.text).not.toContain("بلاغ قيد");
  });
  it("keeps usernames, scores and changes in reading order in Arabic", async () => {
    const o = person(OWNER);
    await o.say("/score demo1");
    expect(o.screen.raw).toMatch(/\u2066\d+ \/ 100\u2069/);
    await o.say("/watch demo1");
    expect(o.screen.raw).toContain("\u2066@demo1\u2069");
    await o.say("/growth demo1");
    expect(o.screen.text).toContain("المتابعة شغالة");
  });
  it("does not count the same account or report twice in a day", async () => {
    const p = person(1);
    for (let i = 0; i < 3; i++) {
      await p.say("demo1");
      expect(p.screen.text).toContain("المتبقي اليوم: 2");
      await p.say("/analyze demo1");
      expect(p.screen.text).toContain("3,500");
    }
    expect(tg.lookups).toHaveLength(3);
    await p.say("/analyze demo2");
    expect(p.screen.text).toContain("ستفتح قريباً");
  });
  it("answers the region button with the region only", async () => {
    const p = person(1);
    await p.tapData("v:region");
    await p.say("demo1");
    expect(p.screen.text).toContain("الأردن");
    expect(p.screen.text).not.toContain("104,641");
  });
});

describe("payments", () => {
  it("sells nothing by default, only to the owner in test mode, to everybody when live", async () => {
    const [p, o] = [person(1), person(OWNER)];
    await p.say("/plans");
    expect(p.screen.text).toContain("غير مفتوحة");
    await p.tapData("b:plan:pro");
    await configure({ payments: "test" });
    await p.tapData("b:plan:pro");
    expect(tg.calls.some((c) => c.method === "createInvoiceLink")).toBe(false);
    expect(await checkout(1, "s1:pro:1", 399)).toBe(false);
    expect(await checkout(OWNER, `s1:pro:${OWNER}`, 399)).toBe(true);
    await o.tapData("b:plan:vip");
    expect(tg.calls.find((c) => c.method === "createInvoiceLink")!.body).toMatchObject({ currency: "XTR", subscription_period: 2592000, payload: `s1:vip:${OWNER}`, prices: [{ amount: 999 }] });
    await configure({ payments: "live" });
    await p.say("/plans");
    await p.tap("BUSINESS");
    expect(p.button("ادفع").url).toBe("https://t.me/$demo");
    expect(await checkout(1, "s1:pro:1", 399)).toBe(true);
    await post(textUpdate(1, "/plans"), undefined, { ...env, SUPPORT_USERNAME: "" });
    expect(tg.last.text).toContain("غير مفتوحة");
  });
  it("refuses a checkout with the wrong person, price, currency or product", async () => {
    await configure({ payments: "live" });
    expect(await checkout(2, "s1:pro:1", 399)).toBe(false);
    expect(await checkout(1, "s1:pro:1", 1)).toBe(false);
    expect(await checkout(1, "s1:pro:1", 399, "USD")).toBe(false);
    expect(await checkout(1, "nonsense", 399)).toBe(false);
    expect(await checkout(1, "sub-v1", 200)).toBe(false);
    expect(await checkout(1, productPayload("score", 1, ["demo1"]), 99)).toBe(true);
    await configure({ "products.score": "120" });
    expect(await checkout(1, productPayload("score", 1, ["demo1"]), 99)).toBe(false);
    const broken = { ...env, DB: { prepare() { throw new Error("quota"); }, batch() { throw new Error("quota"); } } as any };
    await post({ update_id: nextId(), pre_checkout_query: { id: "q", from: { id: 1 }, currency: "XTR", total_amount: 399, invoice_payload: "s1:pro:1" } }, undefined, broken);
    expect(tg.calls.at(-1)!.body.ok).toBe(false);
  });
  it("activates a plan once, renews quietly, refuses a duplicate, and expires", async () => {
    await configure({ payments: "live" });
    const p = person(1);
    await Promise.all([1, 2].map(() => pay(1, "s1:pro:1", 399, "c1", { days: 30 })));
    expect(tg.messages.filter((m) => m.body.chat_id === 1 && m.body.text.includes("فعّالة الآن"))).toHaveLength(1);
    expect(tg.messages.filter((m) => m.body.chat_id === OWNER && m.body.text.includes("اشتراك جديد"))).toHaveLength(1);
    expect(await checkout(1, "s1:pro:1", 399)).toBe(false);
    expect(await checkout(1, "s1:vip:1", 999)).toBe(true);
    await p.say("/account");
    expect(p.screen.text).toContain("PRO");
    expect(p.screen.text).toContain("فحوصات اليوم المتبقية: 30");
    await pay(1, "s1:pro:1", 399, "c2", { days: 60, recurring: true });
    expect(tg.messages.filter((m) => m.body.chat_id === 1 && m.body.text.includes("فعّالة الآن"))).toHaveLength(1);
    expect(await dump("subs", "payments")).not.toMatch(/"c1|c2"|s1:pro/);
    travel(61 * DAY);
    await p.say("/account");
    expect(p.screen.text).toContain("FREE");
    await cron(Date.now());
    expect(await dump("daily")).toContain("subs_ended");
  });
  it("stops the old renewal on an upgrade, and a late lower payment changes nothing", async () => {
    await pay(1, "s1:pro:1", 399, "c1", { days: 30 });
    await pay(1, "s1:vip:1", 999, "c2", { days: 30 });
    expect(tg.calls.filter((c) => c.method === "editUserStarSubscription").map((c) => c.body)).toEqual([{ user_id: 1, telegram_payment_charge_id: "c1", is_canceled: true }]);
    await pay(1, "s1:pro:1", 399, "c3", { days: 60, recurring: true });
    await person(1).say("/account");
    expect(tg.last.text).toContain("VIP");
  });
  it("keeps the 200-Star subscriptions sold earlier, including their renewals", async () => {
    await pay(1, "sub-v1", 200, "old1", { days: 30 });
    await pay(1, "sub-v1", 200, "old2", { days: 60, recurring: true });
    await person(1).say("/account");
    expect(tg.last.text).toContain("PRO");
    expect(await checkout(1, "sub-v1", 200)).toBe(true);
  });
  it("records an unexpected payment without unlocking anything, and tells the owner", async () => {
    await pay(1, "s1:vip:2", 999, "c1", { days: 30 });
    await pay(1, "s1:vip:1", 999, "c2", { days: 30, currency: "USD" });
    expect(tg.last.chat_id).toBe(OWNER);
    expect(tg.last.text).toContain("غير معروفة");
    await person(1).say("/account");
    expect(tg.last.text).toContain("FREE");
    expect(await status()).toEqual([{ product: "unknown", status: "paid" }, { product: "unknown", status: "paid" }]);
  });
  it("cancels and resumes renewal while keeping access, and says when Telegram refuses", async () => {
    await pay(1, "s1:pro:1", 399, "c1", { days: 30 });
    const p = person(1);
    await p.say("/account");
    await p.tap("إلغاء التجديد");
    expect(p.screen.text).toContain("ولن تتجدد");
    expect(tg.messages.some((m) => m.body.chat_id === OWNER && m.body.text.includes("ألغى"))).toBe(true);
    await p.tap("إعادة التجديد");
    expect(p.screen.text).toContain("تتجدد في");
    tg.responder = (m) => (m === "editUserStarSubscription" ? Response.json({ ok: false }, { status: 400 }) : undefined);
    await p.tap("إلغاء التجديد");
    expect(p.screen.text).toContain("تعذر التغيير");
  });
  it("lets only the owner refund, with the code from /paysupport", async () => {
    await pay(1, "s1:pro:1", 399, "charge-one", { days: 30 });
    await person(1).say("/paysupport");
    expect(tg.last.text).toContain("@jabal_911");
    const code = tg.last.text.match(/<code>(.+)<\/code>/)![1];
    await person(2).say(`/refund ${code}`);
    expect(tg.calls.some((c) => c.method === "refundStarPayment")).toBe(false);
    await person(OWNER).say(`/refund ${code}`);
    expect(tg.calls.filter((c) => c.method === "refundStarPayment").map((c) => c.body)).toEqual([{ user_id: 1, telegram_payment_charge_id: "charge-one" }]);
    await pay(1, "s1:pro:1", 399, "charge-one", { kind: "refunded_payment" });
    await person(1).say("/account");
    expect(tg.last.text).toContain("FREE");
    expect(await status()).toEqual([{ product: "pro", status: "refunded" }]);
    await person(1).tap("سجل المدفوعات");
    expect(tg.last.text).toContain("مُسترد");
  });
  it("asks Telegram to deliver a payment again when it cannot be saved", async () => {
    const broken = { ...env, DB: { prepare() { throw new Error("quota"); }, batch() { throw new Error("quota"); } } as any };
    const u: any = textUpdate(3, "");
    u.message.successful_payment = { currency: "XTR", total_amount: 399, invoice_payload: "s1:pro:3", telegram_payment_charge_id: "x" };
    expect((await post(u, undefined, broken)).status).toBe(503);
  });
});

describe("one-time purchases", () => {
  beforeEach(() => configure({ payments: "live" }));

  it("checks the data before offering payment", async () => {
    list = videos(2);
    const p = person(1);
    await p.tapData("b:score:demo1");
    expect(p.screen.text).toContain("بيانات غير كافية");
    expect(tg.calls.some((c) => c.method === "createInvoiceLink")).toBe(false);
  });
  it("sells, delivers from the data already fetched, and is not delivered twice", async () => {
    const p = person(1);
    await p.tapData("r:score:demo1");
    await p.tap("شراء مرة واحدة");
    expect(p.screen.text).toContain("تأكدت أن البيانات متوفرة");
    const { payload, prices, subscription_period } = tg.calls.find((c) => c.method === "createInvoiceLink")!.body;
    expect([prices[0].amount, subscription_period]).toEqual([99, undefined]);
    const before = tg.lookups.length;
    await pay(1, payload, 99, "c1");
    await pay(1, payload, 99, "c1");
    expect(tg.messages.filter((m) => m.body.chat_id === 1 && m.body.text.includes("/ 100"))).toHaveLength(1);
    expect(tg.lookups).toHaveLength(before);
    expect(await status()).toEqual([{ product: "score", status: "delivered" }]);
  });
  it("keeps a paid order when delivery fails, and retries without a new payment", async () => {
    tg.provider = () => new Response("", { status: 500 });
    const p = person(1);
    await pay(1, productPayload("bundle", 1, ["demo1"]), 349, "c1");
    expect(p.screen.text).toContain("مشترياتك محفوظة");
    expect(await status()).toEqual([{ product: "bundle", status: "paid" }]);
    await p.say("/account");
    expect(p.screen.text).toContain("مشتريات جاهزة للاستخدام: 1");
    tg.provider = provider;
    await p.tap("إعادة المحاولة");
    expect(p.screen.text).toContain("سعر مقترح");
    expect(await status()).toEqual([{ product: "bundle", status: "delivered" }]);
  });
  it("sells seven days of monitoring, and a refund ends it", async () => {
    const p = person(1);
    await p.tapData("r:watch:demo1");
    await p.tap("شراء مرة واحدة");
    await pay(1, productPayload("monitor7", 1, ["demo1"]), 199, "c1");
    expect(p.screen.text).toContain("بدأت متابعة");
    await pay(1, productPayload("monitor7", 1, ["demo1"]), 199, "c1", { kind: "refunded_payment" });
    expect(await dump("watches")).toBe("[[]]");
  });
});

describe("watchlist", () => {
  const vip = () => pay(1, "s1:vip:1", 999, "c1", { days: 30 });
  it("refuses private and small accounts, and enforces the limit", async () => {
    await configure({ "plans.vip.watch": "1" });
    await vip();
    const p = person(1);
    followers = 999;
    await p.say("/watch small1");
    expect(p.screen.text).toContain("لخصوصية الأشخاص");
    [followers, user] = [5000, { privateAccount: true }];
    await p.say("/watch priv1");
    expect(p.screen.text).toContain("لخصوصية الأشخاص");
    user = {};
    await p.say("/watch demo1");
    expect(p.screen.text).toContain("بدأت متابعة @demo1");
    await p.say("/watch demo2");
    expect(p.screen.text).toContain("حد باقتك");
    expect(await dump("watches", "snaps")).not.toMatch(/demo/);
  });
  it("alerts once about real changes, builds history, and stays silent otherwise", async () => {
    await vip();
    const p = person(1);
    user = { avatarMedium: AVATAR };
    [followers, count] = [9000, 8];
    await p.say("/watch demo1");
    tg.calls = [];
    travel(DAY);
    await cron(Date.now());
    expect(tg.messages.filter((m) => m.body.chat_id === 1)).toHaveLength(0);
    // A new signature on the same picture is not a change.
    user = { avatarMedium: AVATAR.replace("x=1", "x=2").replace("p16", "p19"), nickname: "New", signature: "bio" };
    [followers, count] = [10_500, 10];
    travel(DAY);
    await Promise.all([cron(Date.now()), cron(Date.now())]);
    const alerts = tg.messages.filter((m) => m.body.chat_id === 1);
    expect(alerts).toHaveLength(1);
    for (const x of ["الاسم الظاهر: New", "تغيّر البايو", "فيديوهات جديدة: 2", "تخطى 10,000", "+16.7%"]) expect(alerts[0]!.body.text).toContain(x);
    expect(alerts[0]!.body.text).not.toContain("صورة");
    await p.tapData("r:growth:demo1");
    expect(p.screen.text).toContain("9,000 → <b>10,500</b>");
    // Somebody who did not monitor it sees no history.
    await person(2).say("/growth demo1");
    expect(tg.last.text).toContain("لا يوجد سجل نمو");
  });
  it("retries after a provider failure, reports a vanished account, and lets people stop", async () => {
    await vip();
    const p = person(1);
    await p.say("/watch demo1");
    await p.say("/watch demo2");
    await p.tapData("w:del:demo2");
    expect(p.screen.text).toContain("تم إيقاف متابعة @demo2");
    await p.tap("وقت التنبيه");
    expect(p.screen.reply_markup.inline_keyboard.flat().some((b: any) => b.text.includes("12:00"))).toBe(true);
    travel(DAY);
    tg.provider = () => new Response("", { status: 500 });
    await cron(Date.now());
    tg.provider = () => new Response("", { status: 404 });
    await cron(Date.now() + 60_000);
    expect(p.screen.text).not.toContain("لم يعد");
    await cron(Date.now() + 3_700_000);
    expect(p.screen.text).toContain("لم يعد الحساب متاحاً");
    expect(await dump("watches")).toBe("[[]]");
  });
  it("ends with the plan, after a day of grace for a late renewal", async () => {
    await vip();
    await person(1).say("/watch demo1");
    tg.calls = [];
    travel(31 * DAY);
    await cron(Date.now());
    expect(tg.messages.filter((m) => m.body.chat_id === 1)).toHaveLength(0);
    travel(DAY);
    await cron(Date.now());
    expect(tg.messages.find((m) => m.body.chat_id === 1)!.body.text).toContain("انتهت متابعة @demo1");
  });
});

describe("referrals", () => {
  const link = async (id: number) => {
    await person(id).say("/invite");
    return tg.last.text.match(/start=(r_[A-Za-z0-9_-]{24})/)![1] as string;
  };
  const refs = async () => (await env.DB.prepare("SELECT MAX(refs) AS n FROM people").first<number>("n"));

  it("rewards a new person's first scan, once, and never oneself or existing users", async () => {
    const code = await link(1);
    await person(1).say(`/start ${code}`);
    await person(1).say("demo1");
    await person(3).say("/start");
    await person(3).say(`/start ${code}`);
    await person(3).say("demo1");
    expect(await refs()).toBe(0);
    await person(2).say(`/start ${code}`);
    expect(await refs()).toBe(0);
    await person(2).say("demo1");
    await person(2).say("demo1");
    expect(await refs()).toBe(1);
    // Deleting the data does not make somebody new again.
    await person(2).say("/delete");
    await person(2).say(`/start ${code}`);
    await person(2).say("demo1");
    expect(await refs()).toBe(1);
    await person(1).say("/account");
    expect(tg.last.text).toContain("فحوصات إضافية: 2");
  });
  it("adds a report at five and PRO at fifteen, up to the monthly cap", async () => {
    await configure({ referralMonthlyCap: "15" });
    const code = await link(1);
    for (let i = 100; i < 117; i++) {
      await person(i).say(`/start ${code}`);
      await person(i).say("demo1");
    }
    expect(await refs()).toBe(15);
    expect(await env.DB.prepare("SELECT scans, reports, plan FROM people WHERE refs = 15").first()).toEqual({ scans: 30, reports: 3, plan: "pro" });
    await person(1).say("/account");
    expect(tg.last.text).toContain("PRO");
  }, 30_000);
});

describe("owner dashboard", () => {
  it("is closed to everybody else", async () => {
    const p = person(1);
    for (const cmd of ["/admin", "/money", "/config", "/set payments live", "/grant 1 vip 30", "/block 2", "/export", "/audit"]) {
      await p.say(cmd);
      expect(p.screen.text).toContain("لا أعرف هذا الأمر");
    }
    for (const b of ["a:status", "a:money", "a:settings", "a:export"]) {
      await p.tapData(b);
      expect(p.screen.text).toContain("القائمة الرئيسية");
    }
    expect(await dump("audit")).toBe("[[]]");
  });
  it("shows users, sales and an estimated profit after costs", async () => {
    const o = person(OWNER);
    await person(1).say("demo1");
    await pay(1, "s1:pro:1", 399, "c1", { days: 30 });
    await o.say("/admin");
    for (const x of ["رصيد المزوّد المتبقي: 950", "PRO 1", "فحوصات ناجحة: 1"]) expect(o.screen.text).toContain(x);
    await o.tap("الأرباح");
    for (const x of ["399 ⭐", "≈ $5.19", "2 رصيد", "$5.18", "ليس مبلغاً مسحوباً"]) expect(o.screen.text).toContain(x);
    await o.tap("تصدير");
    const csv = tg.calls.find((c) => c.method === "sendDocument")!.body.document;
    expect(csv).toContain("pro_delivered,399");
    expect(csv).not.toMatch(/demo|c1/);
  });
  it("changes prices and features, grants plans, blocks people, and records it", async () => {
    const [o, p] = [person(OWNER), person(1)];
    await p.say("/start");
    await o.say("/set plans.pro.stars 450");
    await p.say("/plans");
    expect(p.screen.text).toContain("450 ⭐");
    for (const bad of ["/set nope 1", "/set plans.pro.stars -1", "/set flags.pdf on", "/grant 1 gold 3", "/grant 77 pro 3"]) {
      await o.say(bad);
      expect(o.screen.text).toMatch(/❌|الاستخدام/);
    }
    await o.say("/grant 1 business 7");
    await p.say("/account");
    expect(p.screen.text).toContain("BUSINESS");
    await o.say("/block 1");
    await p.say("demo1");
    expect(p.screen.text).toContain("موقوف");
    expect(tg.lookups).toHaveLength(0);
    await o.say("/unblock 1");
    await p.say("demo1");
    expect(p.screen.text).toContain("104,641");
    await o.say("/audit");
    for (const x of ["set plans.pro.stars 450", "grant business 7", "block"]) expect(o.screen.text).toContain(x);
  });
  it("sends each business alert once a day", async () => {
    const noon = (Math.floor(Date.now() / DAY) + 1) * DAY + DAY / 2;
    vi.useFakeTimers({ toFake: ["Date"], now: noon });
    tg.provider = (path, h) => Response.json({ ...(({ success: true, credits_remaining: 20, region: "JO" })), ...(path === "profile" ? { user: { id: "1", uniqueId: h } } : {}) });
    await person(1).say("demo1");
    await pay(1, "s1:business:1", 2499, "c1", { days: 30 });
    await cron(noon);
    await cron(noon + 900_000);
    const texts = tg.messages.filter((m) => m.body.chat_id === OWNER).map((m) => m.body.text as string);
    for (const x of ["رصيد مزوّد البيانات منخفض: 20", "وصلت هدف اليوم: 2499", "ملخص VITO INTEL"]) expect(texts.filter((t) => t.includes(x))).toHaveLength(1);
  });
});

it("upgrades a database created by the previous version without losing anything", async () => {
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE prefs (uid TEXT PRIMARY KEY, lang TEXT NOT NULL, set_at INTEGER NOT NULL) WITHOUT ROWID"),
    env.DB.prepare("CREATE TABLE stats (key TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID"),
    env.DB.prepare("CREATE TABLE config (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID"),
    env.DB.prepare("INSERT INTO stats VALUES ('lookups', 41)"),
  ]);
  await person(1).say("/language");
  await person(1).tap("English");
  await person(1).say("demo1");
  expect(tg.last.text).toContain("Jordan");
  await person(OWNER).say("/admin");
  expect(tg.last.text).toContain("فحوصات ناجحة: 42");
});

it("erases a person's data but keeps payments and the paid plan", async () => {
  await pay(1, "s1:vip:1", 999, "c1", { days: 30 });
  const p = person(1);
  await p.say("/watch demo1");
  await p.say("/delete");
  expect(await dump("watches", "people", "prefs")).toBe("[[],[],[]]");
  await p.say("/account");
  expect(p.screen.text).toContain("VIP");
});

it("handles a burst of 300 different people", async () => {
  await person(1).say("demo1");
  for (let i = 0; i < 300; i += 30) await Promise.all(Array.from({ length: 30 }, (_, j) => person(1000 + i + j).say("demo1")));
  expect(tg.messages.filter((m) => m.body.text.includes("104,641"))).toHaveLength(301);
  expect(tg.lookups).toHaveLength(2);
}, 60_000);
