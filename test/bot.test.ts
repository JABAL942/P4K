import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CATEGORIES, CATEGORY_KEYS } from "../src/catalog";
import { FakeTelegram, OWNER, Person, cron, env, get, nextId, post, tapUpdate, textUpdate, wipeDb } from "./helpers";

let tg: FakeTelegram;
let logs: string[];
const VIDEO = "https://www.tiktok.com/@demo.user/video/7300000000000000001";
const STORY = "شاهدت شخصاً يكرر عبارات مسيئة بحق مستخدم خيالي في الدقيقة الأولى.";

beforeEach(async () => {
  await wipeDb();
  tg = new FakeTelegram();
  logs = [];
  vi.spyOn(console, "log").mockImplementation((...a) => void logs.push(a.join(" ")));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const rows = async (t: string) => (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results as any[];

async function toReview(p: Person, cat = "تنمر") {
  await p.say("/newreport");
  await p.tap("فيديو");
  await p.tap(cat);
  await p.say(VIDEO);
  await p.say(STORY);
  await p.tap("لا أعرف");
}

describe("webhook authentication", () => {
  it("rejects missing and wrong secrets without touching Telegram", async () => {
    expect((await post(textUpdate(1, "/start"), {})).status).toBe(401);
    expect((await post(textUpdate(1, "/start"), { "x-telegram-bot-api-secret-token": "nope" })).status).toBe(401);
    expect(tg.calls).toHaveLength(0);
  });
  it("rejects bad methods, bodies and unknown paths", async () => {
    expect((await get("/webhook")).status).toBe(405);
    expect((await post("not json")).status).toBe(400);
    expect((await post("{}")).status).toBe(400);
    expect((await post("x".repeat(300_000))).status).toBe(413);
    expect((await get("/admin")).status).toBe(404);
  });
  it("answers 503 while secrets are missing", async () => {
    expect((await post(textUpdate(1, "/start"), {}, { ...env, WEBHOOK_SECRET: undefined })).status).toBe(503);
  });
});

describe("menu and commands", () => {
  it("/start greets by name, escaped, with a short menu that leads to every service", async () => {
    const u = textUpdate(1, "/start");
    u.message.from.first_name = "<b>Ali</b>";
    await post(u);
    expect(tg.last.text).toContain("&lt;b&gt;Ali");
    expect(new Person(tg, 1).buttons.map((b) => b.callback_data)).toEqual(["scan", "download", "search", "analysis", "plans", "account", "settings"].map((x) => `v:${x}`));
    const p = new Person(tg, 1);
    const nested: Record<string, string[]> = { analysis: ["advanced", "score", "compare", "value", "growth", "watch", "region"], account: ["invite"], settings: ["support", "identity"] };
    for (const [page, inside] of Object.entries(nested)) {
      await p.tapData(`v:${page}`);
      expect(p.buttons.map((b) => b.callback_data)).toEqual(expect.arrayContaining([...inside.map((x) => `v:${x}`), "m:home"]));
    }
    await post(u);
    expect(tg.last.link_preview_options.is_disabled).toBe(true);
  });
  it("every menu button and every nested button answers", async () => {
    const seen = new Set<string>();
    let user = 100;
    const visit = async (path: string[]) => {
      const p = new Person(tg, user++);
      await p.say("/start");
      for (const label of path) await p.tap(label);
      const here = p.buttons.filter((b) => b.callback_data).map((b) => b.text);
      if (path.length === 3) return;
      for (const label of here) {
        const key = [...path, label].join(">");
        if (seen.has(key)) continue;
        seen.add(key);
        await visit([...path, label]);
        expect(tg.last.text.length).toBeGreaterThan(0);
        expect(tg.last.text.length).toBeLessThan(4096);
      }
    };
    await visit([]);
    expect(seen.size).toBeGreaterThan(50);
    expect(tg.calls.filter((c) => c.method === "answerCallbackQuery").length).toBeGreaterThan(50);
  }, 60_000);
  it("supports every command", async () => {
    const p = new Person(tg, 1);
    const expected: Record<string, string> = {
      "/help": "المساعدة", "/privacy": "الخصوصية", "/language": "اللغة الحالية", "/newreport": "ما الذي تريد",
      "/cancel": "أُلغي", "/delete": "تم حذف", "/myid": "<code>1</code>", "/nope": "لا أعرف هذا الأمر",
    };
    for (const [cmd, text] of Object.entries(expected)) {
      await p.say(cmd);
      expect(p.screen.text).toContain(text);
    }
  });
  it("switches to English and back, and remembers it", async () => {
    const p = new Person(tg, 1);
    await p.say("/language");
    await p.tap("English");
    await p.say("/start");
    expect(p.screen.text).toContain("Hi سالم");
    await p.say("/language");
    await p.tap("العربية");
    await p.say("/start");
    expect(p.screen.text).toContain("أهلاً سالم");
  });
});

describe("report flow", () => {
  it("produces an Arabic and an English draft from fictional data", async () => {
    const p = new Person(tg, 1);
    await toReview(p);
    expect(p.screen.text).toContain("راجع معلوماتك");
    await p.tap("مسودة عربية");
    const [draft, how] = tg.messages.slice(-2).map((c) => c.body);
    expect(draft.text).toContain("<pre>");
    expect(draft.text).toContain(STORY);
    expect(draft.text).toContain(VIDEO);
    expect(draft.text).toContain("قد يخالف");
    expect(draft.text).toContain("لم تُقدَّم إلى تيك توك");
    for (const b of draft.reply_markup.inline_keyboard.flat()) {
      expect(b.copy_text.text.length).toBeGreaterThan(0);
      expect(b.copy_text.text.length).toBeLessThanOrEqual(256);
    }
    expect(how.text).toContain("لا أعرف نتيجة بلاغك");
    await p.tap("English draft");
    expect(tg.messages.at(-2)!.body.text).toContain("may violate");
  });
  it.each(CATEGORY_KEYS)("completes category %s", async (cat) => {
    const p = new Person(tg, 1);
    await p.say("/newreport");
    await p.tap("فيديو");
    await p.tap(CATEGORIES[cat].name.ar);
    if (CATEGORIES[cat].safety) {
      expect(p.screen.text).toMatch(/الطوارئ/);
      await p.tap("فهمت");
    }
    if (CATEGORIES[cat].askRole) await p.tap(cat === "ip" ? "لست صاحب" : "شاهدت");
    await p.say(VIDEO);
    await p.say(STORY);
    await p.tap("الآن");
    await p.tap("English draft");
    expect(tg.messages.at(-2)!.body.text).toContain("UTC");
    expect(p.buttons.some((b) => b.url?.startsWith("https://www.tiktok.com/safety/ar/policies-and-engagement/"))).toBe(true);
    if (cat === "ip") expect(p.buttons.some((b) => b.url?.includes("/legal/report/Copyright"))).toBe(true);
  });
  it("handles account, LIVE and message reports with a username", async () => {
    const p = new Person(tg, 1);
    for (const path of [["m:account"], ["m:live"], ["m:cm", "رسالة خاصة"], ["m:cm", "تعليق في بث"]]) {
      await p.say("/start");
      await p.tapData(path[0]!);
      if (path[1]) await p.tap(path[1]);
      await p.tap("سبام");
      await p.say("@demo_user");
      expect(p.screen.text).toContain("صف");
    }
  });
  it("rejects bad links and keeps the step", async () => {
    const p = new Person(tg, 1);
    await p.say("/newreport");
    await p.tap("فيديو");
    await p.tap("سبام");
    for (const [bad, msg] of [
      ["two words", "غير صحيح"], ["hello", "رابط الفيديو نفسه"], ["https://tiktok.com.evil.example/@a/video/7300000000000000001", "ليس من tiktok.com"],
      ["@demo_user", "رابط الفيديو نفسه"], [`${VIDEO} https://vm.tiktok.com/ZMabcdef1/`, "رابطاً واحداً"],
    ] as const) {
      await p.say(bad);
      expect(p.screen.text).toContain(msg);
    }
    await p.say(VIDEO);
    expect(p.screen.text).toContain("صف");
    await p.say("قصير");
    expect(p.screen.text).toContain("قصير جداً");
    await p.say("ط".repeat(1001));
    expect(p.screen.text).toContain("الحد الأقصى");
  });
  it("goes back, keeps answers, cancels and restarts", async () => {
    const p = new Person(tg, 1);
    await toReview(p);
    await p.tap("رجوع");
    expect(p.screen.text).toContain("متى شاهدت");
    await p.tap("رجوع");
    expect(p.screen.text).toContain("صف");
    await p.tap("التالي");
    expect(p.screen.text).toContain(STORY);
    await p.tap("بدء جديد");
    expect(p.screen.text).toContain("ما الذي تريد");
    await p.tap("إلغاء");
    expect(p.screen.text).toContain("أُلغي");
    expect((await rows("users"))[0].data).toBeNull();
  });
  it("offers back, cancel and restart at every step", async () => {
    const p = new Person(tg, 1);
    const check = () => ["رجوع", "إلغاء", "بدء جديد"].forEach((l) => p.button(l));
    await p.say("/newreport"); check();
    await p.tap("تعليق أو رسالة"); check();
    await p.tap("تعليق على فيديو"); check();
    await p.tap("تهديد"); check();
    await p.tap("فهمت"); check();
    await p.say(VIDEO); check();
    await p.say(STORY); check();
    await p.tap("لا أعرف"); check();
    await p.tap("تعديل"); check();
  });
  it("edits one field and re-asks for a link that no longer fits", async () => {
    const p = new Person(tg, 1);
    await toReview(p);
    await p.tap("تعديل");
    await p.tap("الوقت");
    await p.say("أمس مساءً");
    expect(p.screen.text).toContain("أمس مساءً");
    await p.tap("تعديل");
    await p.tap("نوع المحتوى");
    await p.tap("حساب");
    expect(p.screen.text).toContain("معرّف الحساب");
    await p.say("@demo_user");
    expect(p.screen.text).toContain("راجع معلوماتك");
    expect(p.screen.text).toContain(STORY);
  });
  it("escapes markup in user text and can hide personal data", async () => {
    const p = new Person(tg, 1);
    await toReview(p);
    await p.tap("تعديل");
    await p.tap("الوصف");
    await p.say("نشر <script> ورقماً +962 79 000 0000 وبريداً demo@example.com");
    expect(p.screen.text).toContain("&lt;script&gt;");
    await p.tap("إخفاء");
    expect(p.screen.text).not.toMatch(/example\.com|000 0000/);
  });
  it("refuses media without storing or naming the file", async () => {
    const u: any = textUpdate(1, "");
    delete u.message.text;
    u.message.photo = [{ file_id: "SECRET_FILE" }];
    await post(u);
    expect(tg.last.text).toContain("لا أستقبل الصور");
    expect(JSON.stringify(await rows("users"))).not.toContain("SECRET_FILE");
    expect(tg.calls.some((c) => c.method === "getFile")).toBe(false);
  });
});

describe("sessions and privacy", () => {
  it("isolates users, even when one replays another's button", async () => {
    const [a, b] = [new Person(tg, 1), new Person(tg, 2)];
    await toReview(a);
    const stolen = a.button("مسودة عربية").callback_data!;
    await b.tapData(stolen);
    expect(b.screen.text).toContain("انتهت هذه الجلسة");
    await toReview(b, "سبام");
    await b.tapData(stolen);
    expect(b.screen.text).toContain("انتهت هذه الجلسة");
    expect(tg.messages.filter((c) => c.body.chat_id === 2).some((c) => c.body.text.includes("<pre>"))).toBe(false);
  });
  it("expires after 15 minutes and cron deletes the row", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const p = new Person(tg, 1);
    await toReview(p);
    const button = p.button("مسودة عربية").callback_data!;
    vi.setSystemTime(Date.now() + 15 * 60_000 + 1);
    await p.tapData(button);
    expect(p.screen.text).toContain("انتهت هذه الجلسة");
    await cron(Date.now() + 15 * 60_000 + 1);
    expect(await rows("users")).toHaveLength(0);
  });
  it("stays alive just before 15 minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const p = new Person(tg, 1);
    await toReview(p);
    vi.setSystemTime(Date.now() + 14 * 60_000);
    await p.tap("مسودة عربية");
    expect(tg.messages.at(-2)!.body.text).toContain("<pre>");
  });
  it("stores no readable text, link or Telegram ID, and logs none", async () => {
    const p = new Person(tg, 987654321);
    await toReview(p);
    await p.tap("مسودة عربية");
    const dump = JSON.stringify([await rows("users"), await rows("prefs"), await rows("config"), await rows("stats")]) + logs.join();
    for (const secret of ["987654321", "demo.user", "شاهدت", "سالم", env.BOT_TOKEN, env.WEBHOOK_SECRET]) expect(dump).not.toContain(secret);
  });
  it("/delete and blocking the bot remove stored data", async () => {
    const p = new Person(tg, 1);
    await p.say("/language");
    await p.tap("English");
    await p.say("/newreport");
    await p.say("/delete");
    expect(await rows("prefs")).toHaveLength(0);
    expect((await rows("users"))[0].data).toBeNull();
    await post({ update_id: nextId(), my_chat_member: { chat: { id: 1, type: "private" }, from: { id: 1 }, new_chat_member: { status: "kicked" } } });
    expect(await rows("users")).toHaveLength(0);
  });
});

describe("reliability", () => {
  it("answers a repeated update once, in sequence and in parallel", async () => {
    const u = textUpdate(1, "/start");
    await post(u);
    await post(u);
    expect(tg.messages).toHaveLength(1);
    const v = textUpdate(1, "/help");
    await Promise.all([post(v), post(v), post(v)]);
    expect(tg.messages).toHaveLength(2);
  });
  it("rate limits with one notice", async () => {
    for (let i = 0; i < 36; i++) await post(textUpdate(1, "/help"));
    expect(tg.messages).toHaveLength(31);
    expect(tg.last.text).toContain("طلبات كثيرة");
    await post(textUpdate(2, "/help"));
    expect(tg.last.text).toContain("المساعدة");
  });
  it("retries a 429 and then succeeds", async () => {
    tg.responder = (m, _b, n) => (m === "sendMessage" && n === 1 ? Response.json({ ok: false, parameters: { retry_after: 0 } }, { status: 429 }) : undefined);
    expect((await post(textUpdate(1, "/start"))).status).toBe(200);
    expect(tg.messages).toHaveLength(2);
  });
  it("asks Telegram to redeliver when nothing was sent, then recovers", async () => {
    tg.responder = (m) => (m === "sendMessage" ? new Error(`https://api.telegram.org/bot${env.BOT_TOKEN}/x`) : undefined);
    const u = textUpdate(1, "/newreport");
    expect((await post(u)).status).toBe(503);
    expect(logs.join()).not.toContain("TEST-TOKEN");
    tg.responder = () => undefined;
    expect((await post(u)).status).toBe(200);
    expect(tg.last.text).toContain("ما الذي تريد");
  });
  it("does not repeat an ambiguous timeout", async () => {
    tg.responder = (m) => (m === "sendMessage" ? Object.assign(new Error("t"), { name: "TimeoutError" }) : undefined);
    expect((await post(textUpdate(1, "/start"))).status).toBe(200);
    expect(tg.messages).toHaveLength(1);
  });
  it("falls back to a new message when the old one cannot be edited", async () => {
    tg.responder = (m) => (m === "editMessageText" ? Response.json({ ok: false, description: "message can't be edited" }, { status: 400 }) : undefined);
    await post(tapUpdate(1, "m:help"));
    expect(tg.messages.at(-1)!.method).toBe("sendMessage");
  });
  it("replies once when the database is unavailable", async () => {
    const boom = () => { throw new Error("D1 daily limit exceeded"); };
    const broken = { ...env, DB: { prepare: boom, batch: boom } as any };
    const headers = { "x-telegram-bot-api-secret-token": env.WEBHOOK_SECRET };
    expect((await post(textUpdate(77, "/start"), headers, broken)).status).toBe(200);
    await post(textUpdate(77, "/start"), headers, broken);
    expect(tg.messages).toHaveLength(1);
    expect(tg.last.text).toContain("مزدحمة");
  });
  it("leaves groups without replying", async () => {
    await post({ update_id: nextId(), message: { message_id: 1, from: { id: 1 }, chat: { id: -5, type: "supergroup" }, text: "/start" } });
    expect(tg.calls.map((c) => c.method)).toEqual(["leaveChat"]);
  });
});

describe("owner tools", () => {
  it("are invisible to everyone else", async () => {
    const p = new Person(tg, 1);
    for (const cmd of ["/admin", "/pause", "/resume"]) {
      await p.say(cmd);
      expect(p.screen.text).toContain("لا أعرف هذا الأمر");
    }
    await p.tapData("a:pause");
    expect(p.screen.text).toContain("القائمة الرئيسية");
    await p.say("/start");
    expect(p.screen.text).toContain("أهلاً");
  });
  it("show totals, pause and resume", async () => {
    const [owner, p] = [new Person(tg, OWNER), new Person(tg, 1)];
    await p.say("/newreport");
    await owner.say("/admin");
    expect(owner.screen.text).toContain("بلاغات بدأت: 1");
    await owner.tap("إيقاف مؤقت");
    await p.say("/start");
    expect(p.screen.text).toContain("متوقفة مؤقتاً");
    await owner.tap("استئناف");
    await p.say("/start");
    expect(p.screen.text).toContain("أهلاً");
  });
});

describe("setup and health", () => {
  it("verifies the bot, registers the webhook and reports ready", async () => {
    const h: any = await (await get("/health")).json();
    expect(h.status).toBe("ready");
    const set = tg.calls.find((c) => c.method === "setWebhook")!.body;
    expect(set.url).toBe("https://vito-shield.demo.workers.dev/webhook");
    expect(set.secret_token).toBe(env.WEBHOOK_SECRET);
    await get("/health");
    expect(tg.calls.filter((c) => c.method === "setWebhook")).toHaveLength(1);
  });
  it("refuses to connect a different bot", async () => {
    tg.username = "SomeOtherBot";
    const h: any = await (await get("/health")).json();
    expect(h.issue).toBe("username_mismatch");
    expect(tg.calls.some((c) => c.method === "setWebhook")).toBe(false);
  });
  it("explains missing or weak secrets and never shows values", async () => {
    expect(((await (await get("/health", {}, { ...env, BOT_TOKEN: undefined })).json()) as any).issue).toBe("secrets_missing");
    expect(((await (await get("/health", {}, { ...env, WEBHOOK_SECRET: "short" })).json()) as any).issue).toBe("secret_weak");
    const page = await (await get("/health", { accept: "text/html" })).text();
    expect(page).not.toContain(env.BOT_TOKEN);
    expect(page).not.toContain(env.WEBHOOK_SECRET);
  });
  it("finds the token inside a pasted message, and rejects a non-token", async () => {
    const h: any = await (await get("/health", {}, { ...env, BOT_TOKEN: `Use this token:\n ${env.BOT_TOKEN} \nKeep it safe` })).json();
    expect(h.status).toBe("ready");
    const bad: any = await (await get("/health", {}, { ...env, BOT_TOKEN: "@VitoShieldSupportBot" })).json();
    expect(bad.issue).toBe("token_malformed");
  });
  it("re-registers from cron after the webhook is lost, and alerts the owner once", async () => {
    await get("/health");
    const quarter = Math.ceil(Date.now() / 900_000) * 900_000;
    tg.webhook = { url: "", pending_update_count: 99 };
    await cron(quarter);
    expect(tg.webhook.url).toContain("/webhook");
    await cron(quarter + 900_000);
    expect(tg.messages.filter((c) => c.body.chat_id === OWNER && c.body.text.includes("🩺"))).toHaveLength(1);
    // The daily summary is sent once a day at most, whenever 06:00 UTC has passed.
    expect(tg.messages.filter((c) => c.body.text.includes("ملخص")).length).toBeLessThanOrEqual(2);
  });
});
