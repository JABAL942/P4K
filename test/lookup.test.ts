import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseHandle } from "../src/lookup";
import { FakeTelegram, OWNER, Person, cron, env, nextId, post, textUpdate, wipeDb } from "./helpers";

let tg: FakeTelegram;
let logs: string[];
const reply = (extra: object = {}) => (path: string, handle: string) =>
  Response.json(path === "profile/region"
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
    for (const x of ["الأردن", "🇯🇴", "104,641", "2019-03-03", "2026-09-07", "لا يظهر تعديل", "&lt;b&gt;Demo", "المتبقي لك اليوم: 2"]) expect(text).toContain(x);
    expect(text).not.toContain("example.com");
    expect(text).not.toContain("1970");
    await p.say("/language");
    await p.tap("English");
    await p.say("demo.user");
    expect(p.screen.text).toContain("Jordan");
  });
  it("serves repeats from an encrypted cache without counting them", async () => {
    await new Person(tg, 1).say("demo.user");
    const other = new Person(tg, 2);
    await other.say("@DEMO.user");
    expect(tg.lookups).toEqual(["profile:demo.user", "profile/region:demo.user"]);
    expect(other.screen.text).toContain("المتبقي لك اليوم: 3");
    const dump = JSON.stringify([(await env.DB.prepare("SELECT * FROM profiles").all()).results, (await env.DB.prepare("SELECT * FROM lookups").all()).results]);
    expect(dump).not.toMatch(/demo|7000000000000000001/i);
    expect(logs.join()).not.toMatch(/demo/i);
    await cron(Date.now() + 7 * 3_600_000);
    expect((await env.DB.prepare("SELECT * FROM profiles").all()).results).toHaveLength(0);
  });
  it("enforces the daily limit even in parallel and after /delete; the owner is exempt", async () => {
    const p = new Person(tg, 1);
    await p.say("/start");
    await Promise.all(["aaa", "bbb", "ccc", "ddd", "eee"].map((h) => p.say(h)));
    expect(tg.lookups.filter((x) => x.startsWith("profile:"))).toHaveLength(3);
    await p.say("/delete");
    await p.say("fff");
    expect(p.screen.text).toContain("انتهت عمليات البحث");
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
    expect(p.screen.text).toContain("اليوم: 2");
    tg.provider = () => new Response("oops", { status: 500 });
    await p.say("demo1");
    expect(p.screen.text).toContain("لم تُحسب");
    tg.provider = () => Response.json({}, { status: 402 });
    await p.say("demo2");
    expect(p.screen.text).toContain("متوقفة مؤقتاً");
    tg.provider = (path, h) => (path === "profile/region" ? new Response("", { status: 500 }) : reply()(path, h));
    await p.say("demo3");
    expect(p.screen.text).toContain("🌍 الدولة: غير متوفر");
    expect(p.screen.text).toContain("اليوم: 1");
  });
  it("says so when no key is configured", async () => {
    await post(textUpdate(1, "demo.user"), undefined, { ...env, SCRAPECREATORS_KEY: undefined });
    expect(tg.last.text).toContain("غير مفعّلة");
    expect(tg.lookups).toHaveLength(0);
  });
  it("does not confuse a report's username with a lookup", async () => {
    const p = new Person(tg, 1);
    await p.say("/start");
    await p.tap("الإبلاغ عن حساب");
    await p.tap("تنمر");
    await p.say("@demo.user");
    expect(tg.lookups).toHaveLength(0);
    await p.say("/info demo.user");
    expect(p.screen.text).toContain("104,641");
    await p.say("شاهدت حساباً خيالياً يكرر عبارات مسيئة.");
    expect(p.screen.text).toContain("متى شاهدت");
  });
  it("looks up a redelivered message once", async () => {
    const u = textUpdate(1, "demo.user", nextId());
    await Promise.all([post(u), post(u)]);
    expect(tg.lookups).toHaveLength(2);
    expect(tg.messages).toHaveLength(1);
  });
});
