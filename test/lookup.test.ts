import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { summarize } from "../src/insight";
import { parseHandle } from "../src/lookup";
import { FakeTelegram, OWNER, Person, cron, env, nextId, post, tapUpdate, textUpdate, wipeDb } from "./helpers";

let tg: FakeTelegram;
let logs: string[];
const VIDEOS = [[1000, 40], [2000, 60], [9000, 100]].map(([play_count, digg_count], i) => ({
  aweme_id: `730000000000000000${i}`, create_time: 1790000000 + i * 864_000, statistics: { play_count, digg_count, comment_count: 0, share_count: 0 },
}));
const reply = (extra: object = {}) => (path: string, handle: string) =>
  Response.json(path === "profile/videos" ? { success: true, credits_remaining: 49, aweme_list: VIDEOS } : path === "profile/region"
    ? { success: true, credits_remaining: 50, region: "JO" }
    : {
        success: true, credits_remaining: 51,
        user: {
          id: "7000000000000000001", uniqueId: handle, nickname: "<b>Demo</b>", signature: "راسلني demo@example.com", createTime: 1551621362,
          uniqueIdModifyTime: 0, nickNameModifyTime: 1788809393, language: "en", verified: false, privateAccount: false, ...extra,
        },
        stats: { followerCount: 104600 }, statsV2: { followerCount: "104641", heartCount: "7", videoCount: "8" },
      });

beforeEach(async () => {
  await wipeDb();
  tg = new FakeTelegram();
  tg.provider = reply();
  logs = [];
  vi.spyOn(console, "log").mockImplementation((...a) => void logs.push(a.join(" ")));
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("account lookup", () => {
  it("reads usernames and links, and rejects everything else", () => {
    for (const x of ["demo.user", "@Demo.User", "https://www.tiktok.com/@demo.user?lang=ar", "https://www.tiktok.com/@demo.user/video/7300000000000000001"]) {
      expect(parseHandle(x)).toBe("demo.user");
    }
    for (const x of ["مرحبا", "two words", "https://evil.example/@demo", "https://vm.tiktok.com/ABCDEF1/", "a", "a@b.com/x"]) expect(parseHandle(x)).toBeNull();
  });
  it("shows public details in both languages, escaped and without contact data", async () => {
    const p = new Person(tg, 1);
    await p.say("@demo.user");
    const text = p.screen.text;
    for (const x of ["الأردن", "🇯🇴", "104,641", "2019-03-03", "2026-09-07", "لا يظهر تعديل", "&lt;b&gt;Demo", "المتبقي لك: 9"]) expect(text).toContain(x);
    expect(text).not.toContain("example.com");
    expect(text).not.toContain("1970");
    await p.say("/language");
    await p.tap("English");
    await p.say("demo.user");
    expect(p.screen.text).toContain("Jordan");
  });
  it("serves repeats from an encrypted cache", async () => {
    await new Person(tg, 1).say("demo.user");
    const other = new Person(tg, 2);
    await other.say("@DEMO.user");
    expect(tg.lookups).toEqual(["profile:demo.user", "profile/region:demo.user"]);
    expect(other.screen.text).toContain("المتبقي لك: 9");
    const dump = JSON.stringify([(await env.DB.prepare("SELECT * FROM profiles").all()).results, (await env.DB.prepare("SELECT * FROM lookups").all()).results]);
    expect(dump).not.toMatch(/demo|7000000000000000001/i);
    expect(logs.join()).not.toMatch(/demo/i);
    await cron(Date.now() + 7 * 3_600_000);
    expect((await env.DB.prepare("SELECT * FROM profiles").all()).results).toHaveLength(0);
  });
  it("enforces the free limit even in parallel and after /delete; the owner is exempt", async () => {
    const p = new Person(tg, 1);
    await p.say("/start");
    for (const b of [0, 4, 8]) await Promise.all([0, 1, 2, 3].map((i) => p.say(`user${b + i}`)));
    expect(tg.lookups.filter((x) => x.startsWith("profile:"))).toHaveLength(10);
    await cron(Date.now() + 40 * 86_400_000);
    await p.say("/delete");
    await p.say("fff");
    expect(p.screen.text).toContain("انتهت عمليات البحث المجانية (10)");
    const o = new Person(tg, OWNER);
    for (const h of ["g11", "g22", "g33", "g44"]) await o.say(h);
    expect(o.screen.text).toContain("104,641");
    await o.say("/admin");
    expect(o.screen.text).toContain("رصيد البحث المتبقي: 50");
  });
  it("explains failures and only refunds the ones that cost nothing", async () => {
    const p = new Person(tg, 1);
    tg.provider = () => Response.json({ success: true, account_deactivated: true });
    await p.say("ghost1");
    expect(p.screen.text).toContain("لم أجد هذا الحساب");
    expect(p.screen.text).toContain("المتبقي لك: 9");
    tg.provider = () => new Response("oops", { status: 500 });
    await p.say("demo1");
    expect(p.screen.text).toContain("لم تُحسب");
    tg.provider = () => Response.json({}, { status: 402 });
    await p.say("demo2");
    expect(p.screen.text).toContain("متوقفة مؤقتاً");
    tg.provider = (path, h) => (path === "profile/region" ? new Response("", { status: 500 }) : reply()(path, h));
    await p.say("demo3");
    expect(p.screen.text).toContain("🌍 الدولة: غير متوفر");
    expect(p.screen.text).toContain("المتبقي لك: 8");
  });
  it("says so when no key is configured", async () => {
    await post(textUpdate(1, "demo.user"), undefined, { ...env, SCRAPECREATORS_KEY: undefined });
    expect(tg.last.text).toContain("غير مفعّلة");
    expect(tg.lookups).toHaveLength(0);
  });
  it("does not confuse a report's username with a lookup", async () => {
    const p = new Person(tg, 1);
    await p.say("/start");
    await p.tap("البلاغات");
    await p.tap("حساب");
    await p.tap("تنمر");
    await p.say("@demo.user");
    expect(tg.lookups).toHaveLength(0);
    await p.say("/info demo.user");
    expect(p.screen.text).toContain("104,641");
    await p.say("شاهدت حساباً خيالياً يكرر عبارات مسيئة.");
    expect(p.screen.text).toContain("متى شاهدت");
  });
  it("looks up a username typed after only opening the reports list", async () => {
    const p = new Person(tg, 1);
    await p.say("/start");
    await p.tap("البلاغات");
    expect(p.buttons.map((b) => b.text).join()).toMatch(/بث.*فيديو.*حساب.*تعليق.*دليل/);
    await p.say("demo.user");
    expect(p.screen.text).toContain("104,641");
  });
  it("looks up a redelivered message once", async () => {
    const u = textUpdate(1, "demo.user", nextId());
    await Promise.all([post(u), post(u)]);
    expect(tg.lookups).toHaveLength(2);
    expect(tg.messages).toHaveLength(1);
  });
});

const shop = { ...env, SUPPORT_USERNAME: "demo_support", FREE_LOOKUPS: "1", SUB_LOOKUPS: "2" };
const say = (user: number, text: string, e = shop) => post(textUpdate(user, text), undefined, e);
const tap = (user: number, data: string) => post(tapUpdate(user, data), undefined, shop);
const pay = (user: number, charge: string, days: number, kind = "successful_payment", id = nextId()) => {
  const u: any = textUpdate(user, "", id);
  delete u.message.text;
  u.message[kind] = {
    currency: "XTR", total_amount: 200, invoice_payload: "sub-v1", telegram_payment_charge_id: charge,
    subscription_expiration_date: Math.floor(Date.now() / 1000) + days * 86_400,
  };
  return post(u, undefined, shop);
};

describe("subscription", () => {
  it("offers a 30-day Stars subscription when free lookups run out", async () => {
    await say(1, "demo1");
    await say(1, "demo2");
    expect(tg.last.text).toContain("200 نجمة");
    expect(tg.last.text).toContain("$3.99");
    expect(tg.last.reply_markup.inline_keyboard[0][0].url).toBe("https://t.me/$demo");
    expect(tg.calls.find((c) => c.method === "createInvoiceLink")!.body).toMatchObject({ currency: "XTR", subscription_period: 2592000, prices: [{ amount: 200 }] });
  });
  it("sells nothing without a support contact or an owner", async () => {
    for (const e of [{ ...shop, SUPPORT_USERNAME: "" }, { ...shop, OWNER_ID: undefined }]) {
      await say(1, "/subscribe", e);
      expect(tg.last.text).toContain("غير متاح بعد");
    }
    expect(tg.calls.some((c) => c.method === "createInvoiceLink")).toBe(false);
  });
  it("approves only its own checkout", async () => {
    const q = (invoice_payload: string) => post({ update_id: nextId(), pre_checkout_query: { id: "q", from: { id: 1 }, currency: "XTR", total_amount: 200, invoice_payload } });
    await q("sub-v1");
    expect(tg.calls.at(-1)).toMatchObject({ method: "answerPreCheckoutQuery", body: { ok: true } });
    await q("other");
    expect(tg.calls.at(-1)!.body.ok).toBe(false);
  });
  it("activates once, counts per period, renews, and expires", async () => {
    await say(1, "demo1");
    const id = nextId();
    await pay(1, "charge-one", 30, "successful_payment", id);
    await pay(1, "charge-one", 30, "successful_payment", id);
    expect(tg.messages.filter((m) => m.body.text.includes("شكراً"))).toHaveLength(1);
    await say(1, "demo2");
    await say(1, "demo3");
    expect(tg.last.text).toContain("المتبقي لك: 0");
    await say(1, "demo4");
    expect(tg.last.text).toContain("لهذا الشهر");
    await say(1, "/delete");
    await pay(1, "charge-two", 60);
    await say(1, "demo4");
    expect(tg.last.text).toContain("المتبقي لك: 1");
    expect(JSON.stringify((await env.DB.prepare("SELECT * FROM subs").all()).results)).not.toContain("charge");
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 61 * 86_400_000 });
    await say(1, "demo5");
    expect(tg.last.text).toContain("انتهت عمليات البحث المجانية");
  });
  it("cancels and resumes renewal while keeping access", async () => {
    await pay(1, "charge-one", 30);
    await say(1, "/subscription");
    expect(tg.last.text).toContain("اشتراكك فعّال");
    await tap(1, "p:cancel");
    expect(tg.last.text).toContain("أُلغي التجديد");
    expect(tg.calls.find((c) => c.method === "editUserStarSubscription")!.body).toEqual({ user_id: 1, telegram_payment_charge_id: "charge-one", is_canceled: true });
    await say(1, "demo1");
    expect(tg.last.text).toContain("104,641");
    await tap(1, "p:resume");
    expect(tg.last.text).toContain("اشتراكك فعّال");
  });
  it("lets only the owner refund, using the code from /paysupport", async () => {
    await pay(1, "charge-one", 30);
    await say(1, "/paysupport");
    expect(tg.last.text).toContain("@demo_support");
    const code = tg.last.text.match(/<code>(.+)<\/code>/)![1];
    await say(2, `/refund ${code}`);
    expect(tg.last.text).toContain("لا أعرف هذا الأمر");
    await say(OWNER, `/refund ${code}`);
    expect(tg.calls.filter((c) => c.method === "refundStarPayment").map((c) => c.body)).toEqual([{ user_id: 1, telegram_payment_charge_id: "charge-one" }]);
    await say(1, "/subscription");
    expect(tg.last.text).toContain("200 نجمة");
  });
  it("ends access when Telegram reports a refund, and asks for redelivery if a payment cannot be saved", async () => {
    await pay(1, "charge-one", 30);
    await pay(1, "charge-one", 30, "refunded_payment");
    await say(1, "/subscription");
    expect(tg.last.text).toContain("200 نجمة");
    const broken = { ...shop, DB: { prepare() { throw new Error("quota"); }, batch() { throw new Error("quota"); } } as any };
    const u: any = textUpdate(3, "");
    u.message.successful_payment = { currency: "XTR", total_amount: 200, invoice_payload: "sub-v1", telegram_payment_charge_id: "x" };
    expect((await post(u, undefined, broken)).status).toBe(503);
  });
});

describe("profile card, analysis and comparison", () => {
  const AVATAR = "https://p16-common-sign.tiktokcdn-us.com/demo.jpeg?x=1";
  const visible = (html: string) => html.replace(/<[^>]+>/g, "").length;

  it("shows the picture, stays within the caption limit, and falls back to text", async () => {
    tg.provider = reply({ avatarMedium: AVATAR, nickname: "ن".repeat(300), signature: "ب".repeat(900) });
    await say(1, "demo1");
    const photo = tg.calls.find((c) => c.method === "sendPhoto")!.body;
    expect(photo.photo).toBe(AVATAR);
    expect(visible(photo.caption)).toBeLessThan(1024);
    expect(photo.caption).toContain("7 سنوات و");
    tg.responder = (m) => (m === "sendPhoto" ? Response.json({ ok: false, description: "wrong file" }, { status: 400 }) : undefined);
    await say(2, "demo1");
    expect(tg.calls.filter((c) => c.method === "sendMessage")).toHaveLength(1);
    expect(tg.last.text).toContain("104,641");
  });
  it("ignores pictures hosted elsewhere", async () => {
    tg.provider = reply({ avatarMedium: "https://evil.example/tiktokcdn.com/x.jpeg" });
    await say(1, "demo1");
    expect(tg.calls.some((c) => c.method === "sendPhoto")).toBe(false);
  });
  it("gives one free analysis with correct numbers, then offers the subscription", async () => {
    const p = new Person(tg, 1);
    await say(1, "demo1");
    await tap(1, p.button("حلّل").callback_data!);
    for (const x of ["4,000", "2,000", "1.7%", "9,000", "4.5 ضعف", "النشر متباعد"]) expect(p.screen.text).toContain(x);
    expect(p.button("شاهد").url).toBe("https://www.tiktok.com/@demo1/video/7300000000000000002");
    await tap(1, "x:an:demo2");
    expect(p.screen.text).toContain("استخدمت التحليل المجاني");
    expect(p.screen.text).toContain("200 نجمة");
    expect(tg.lookups.filter((x) => x.startsWith("profile/videos"))).toEqual(["profile/videos:demo1"]);
  });
  it("keeps comparison for subscribers and counts it as two uses", async () => {
    const p = new Person(tg, 1);
    await tap(1, "x:cmp:demo1");
    expect(p.screen.text).toContain("/compare demo1");
    await say(1, "/compare demo1 @demo2");
    expect(p.screen.text).toContain("للمشتركين");
    expect(tg.lookups).toHaveLength(0);
    await pay(1, "charge-one", 30);
    await say(1, "/compare demo1 @demo2");
    expect(p.screen.text).toContain("@demo2: 2,000");
    expect(p.screen.text).toContain("المتبقي لك: 0");
    expect(tg.lookups).toHaveLength(4);
    await say(1, "/compare demo1");
    expect(p.screen.text).toContain("أرسل الأمر");
  });
  it("returns the use when the provider fails, and handles accounts without videos", async () => {
    tg.provider = (path, h) => (path === "profile/videos" ? new Response("", { status: 500 }) : reply()(path, h));
    await tap(1, "x:an:demo1");
    expect(tg.last.text).toContain("لم تُحسب");
    tg.provider = (path, h) => (path === "profile/videos" ? Response.json({ success: true, aweme_list: [] }) : reply()(path, h));
    await tap(1, "x:an:demo1");
    expect(tg.last.text).toContain("لا توجد فيديوهات");
  });
});

it("is not misled by one old video when measuring posting pace", () => {
  const day = 86_400;
  const at = [300, 299, 290, 280, 1].map((d) => d * day);
  expect(summarize(at.map((t, i) => ({ id: String(i), at: t, views: 1, actions: 0 }))).gap).toBe(9.5);
});
