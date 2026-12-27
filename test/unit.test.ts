import { describe, expect, it } from "vitest";
import { CATEGORIES, LINKS, TYPES } from "../src/catalog";
import { Vault } from "../src/crypto";
import { buildDraft, buildSummary, type Complete } from "../src/draft";
import { cleanText, parseTarget, redactPersonal } from "../src/validate";
import type { Category, ContentType } from "../src/types";

const ID = "7300000000000000001";

describe("link validation", () => {
  it.each<[string, ContentType, string]>([
    [`https://www.tiktok.com/@demo/video/${ID}?_t=track&_r=1`, "video", `https://www.tiktok.com/@demo/video/${ID}`],
    [`tiktok.com/@demo/photo/${ID}`, "video", `https://www.tiktok.com/@demo/photo/${ID}`],
    [`شاهد هذا: https://vm.tiktok.com/ZMabc1234/`, "video", "https://vm.tiktok.com/ZMabc1234/"],
    ["https://www.tiktok.com/t/ZPabc1234/", "account", "https://www.tiktok.com/t/ZPabc1234/"],
    ["https://www.tiktok.com/@demo/live", "live", "https://www.tiktok.com/@demo/live"],
    ["@demo.user_1", "account", "@demo.user_1"],
    ["https://www.tiktok.com/@demo", "dm", "https://www.tiktok.com/@demo"],
  ])("accepts %s", (input, type, value) => {
    expect(parseTarget(input, type)).toMatchObject({ ok: true, value });
  });
  it.each<[string, ContentType, string]>([
    [`https://tiktok.com@evil.example/@demo/video/${ID}`, "video", "invalid"],
    [`https://eviltiktok.com/@demo/video/${ID}`, "video", "notTiktok"],
    [`https://www.tiktok.com:8443/@demo/video/${ID}`, "video", "invalid"],
    ["https://www.tiktоk.com/@demo", "account", "notTiktok"], // Cyrillic о
    ["javascript:alert(1)", "video", "invalid"],
    ["ftp://www.tiktok.com/@demo", "account", "invalid"],
    ["https://www.tiktok.com/@demo/video/12", "video", "invalid"],
    ["@demo.", "account", "badUsername"],
    ["@a", "account", "badUsername"],
    ["@مستخدم", "account", "badUsername"],
    [`https://www.tiktok.com/@demo/video/${ID}`, "account", "needAccount"],
    [`https://www.tiktok.com/@demo/video/${ID}`, "live", "needLive"],
    ["@one @two", "account", "invalid"],
  ])("rejects %s", (input, type, error) => {
    expect(parseTarget(input, type)).toEqual({ ok: false, error });
  });
});

describe("text handling", () => {
  it("strips control and direction-override characters", () => {
    expect(cleanText("  a\u202Eb\u0000c \n\n\n\n d ")).toBe("abc\n\nd");
  });
  it("redacts emails and phones but keeps dates, times and links", () => {
    expect(redactPersonal("x@y.com، 0790000000، +962 79 000 0000، ٠٧٩٠٠٠٠٠٠٠", "#")).toBe("#، #، #، #");
    expect(redactPersonal("+962 79 000 0000 ٠٧٩٠٠٠٠٠٠٠", "#")).not.toMatch(/[\d٠-٩]/);
    const keep = `2026-12-25 21:30 في 25/12/2026 عند 01:15 https://www.tiktok.com/@d/video/${ID}`;
    expect(redactPersonal(keep, "#")).toBe(keep);
  });
});

describe("drafts", () => {
  const base = { sid: "x", step: "review", target: `https://www.tiktok.com/@${"a".repeat(24)}/video/${ID}`, desc: "وصف خيالي للاختبار فقط" } as const;
  it("fit Telegram's limits for every type and category, in both languages", () => {
    for (const type of Object.keys(TYPES) as ContentType[])
      for (const cat of Object.keys(CATEGORIES) as Category[])
        for (const lang of ["ar", "en"] as const) {
          const s: Complete = { ...base, type, cat, desc: "ط".repeat(1000), role: "rep", when: "و".repeat(80) };
          expect(buildDraft(s, lang).length).toBeLessThan(3500);
          expect(buildSummary(s, lang).length).toBeLessThanOrEqual(256);
          expect(buildSummary(s, lang)).toContain(s.target);
        }
  });
  it("never invents a time or role", () => {
    const d = buildDraft({ ...base, type: "video", cat: "spam" }, "en");
    expect(d).toContain("When I saw it: not specified");
    expect(d).not.toContain("reporting as");
  });
  it("links only to HTTPS addresses", () => {
    for (const u of [...Object.values(LINKS), ...Object.values(TYPES).map((t) => t.page)]) expect(new URL(u).protocol).toBe("https:");
  });
});

describe("session encryption", () => {
  it("cannot be opened for another user or with other secrets", async () => {
    const v = await Vault.create("t", "s");
    const sealed = await v.seal({ a: 1 }, "u1");
    expect(await v.open(sealed, "u1")).toEqual({ a: 1 });
    expect(await v.open(sealed, "u2")).toBeNull();
    expect(await (await Vault.create("t", "other")).open(sealed, "u1")).toBeNull();
  });
});

describe("usernames without @", () => {
  it("are accepted in reports and shown with @", () => {
    expect(parseTarget("demo_user", "account")).toEqual({ ok: true, value: "@demo_user", shortLink: false });
    expect(parseTarget("demo.user", "live")).toMatchObject({ ok: true, value: "@demo.user" });
    expect(parseTarget("example.com", "account")).toMatchObject({ ok: false, error: "notTiktok" });
    expect(parseTarget("two words", "account")).toMatchObject({ ok: false });
    expect(parseTarget("demo_user", "video")).toMatchObject({ ok: false, error: "needVideo" });
  });
});
