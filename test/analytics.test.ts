import { describe, expect, it } from "vitest";
import { analyze, growth, score, sponsorship, type Video } from "../src/analytics";
import { DEFAULTS, applySetting, readConfig } from "../src/config";
import { parsePayload, productPayload } from "../src/billing";
import { parseHandle } from "../src/provider";
import { allTexts } from "../src/text";

const DAY = 86_400;
const video = (i: number, daysAgo: number, views: number, likes = views / 20): Video => ({ id: String(i), at: 1_790_000_000 - daysAgo * DAY, views, likes, comments: 0, shares: 0 });

describe("analytics", () => {
  const steady = [0, 2, 4, 6, 8].map((d, i) => video(i, d, 1000));
  it("refuses to analyse too little data", () => {
    expect(analyze(steady.slice(0, 4), 100)).toBeNull();
    expect(analyze(steady.map((v) => ({ ...v, views: 0 })), 100)).toBeNull();
  });
  it("calculates averages, medians, engagement and pace", () => {
    const a = analyze([video(1, 0, 1000), video(2, 1, 2000), video(3, 10, 3000), video(4, 20, 4000), video(5, 300, 90_000)], 10_000)!;
    expect(a).toMatchObject({ sample: 5, avgViews: 20_000, medianViews: 3000, gap: 9.5, trend: null, bestBlock: null });
    expect(a.engagementByViews).toBeCloseTo(5);
    expect(a.engagementByFollowers).toBeCloseTo(10);
    expect(a.top[0]!.id).toBe("5");
  });
  it("measures the trend only with eight videos or more", () => {
    const v = [2000, 2000, 2000, 2000, 1000, 1000, 1000, 1000].map((n, i) => video(i, i, n));
    expect(analyze(v, 1)!.trend).toBeCloseTo(100);
    expect(analyze(v.slice(1), 1)!.trend).toBeNull();
  });
  it("scores from available parts only, never inventing growth or audience quality", () => {
    const a = analyze(steady, 10_000)!;
    const s = score(a, 10_000, []);
    expect(s.parts).toMatchObject({ growth: null, audience: null, engagement: 50, consistency: 100 });
    expect(s.coverage).toBe(65);
    expect(s.total).toBe(Math.round((50 * 30 + 100 * 15 + (10 / 30) * 100 * 20) / 65));
    expect(score(null, 10_000, []).total).toBeNull();
    const snaps = [{ day: 1, followers: 100, likes: 0, videos: 0 }, { day: 31, followers: 105, likes: 0, videos: 0 }];
    expect(score(a, 10_000, snaps).parts.growth).toBeCloseTo(50);
    expect(score(a, 10_000, snaps).coverage).toBe(90);
    expect(growth(snaps.slice(0, 1))).toBeNull();
    // A week is the minimum for a growth figure in the score.
    expect(score(a, 10_000, [snaps[0]!, { ...snaps[1]!, day: 4 }]).parts.growth).toBeNull();
  });
  it("estimates sponsorship from the stated assumptions", () => {
    expect(sponsorship(analyze([0, 1, 2, 3, 4].map((d) => video(d, d, 10_000)), 1)!, { low: 3, mid: 8, high: 15 })).toMatchObject({ low: 30, mid: 80, high: 150, confidence: "low" });
  });
});

describe("settings", () => {
  it("keeps defaults for damaged or partial values", () => {
    expect(readConfig("{bad")).toEqual(DEFAULTS);
    expect(readConfig('{"plans":{"pro":{"stars":5,"scans":"x"}},"evil":1}')).toMatchObject({ plans: { pro: { stars: 5, scans: 30 }, vip: { stars: 999 } } });
    expect(DEFAULTS.payments).toBe("off");
  });
  it("accepts only known settings and sensible values", () => {
    expect((applySetting(DEFAULTS, "plans.pro.stars", "450") as any).plans.pro.stars).toBe(450);
    expect((applySetting(DEFAULTS, "payments", "test") as any).payments).toBe("test");
    for (const [k, v] of [["plans.pro.stars", "0"], ["plans.pro.stars", "10001"], ["trial", "1.5"], ["trial", ""], ["payments", "yes"], ["flags.score", "1"]]) expect(applySetting(DEFAULTS, k!, v!)).toBe("value");
    for (const k of ["plans.gold.stars", "__proto__.x", "constructor", "plans"]) expect(applySetting(DEFAULTS, k, "1")).toBe("unknown");
    expect(applySetting(DEFAULTS, "flags.ai", "on")).toBe("unbuilt");
  });
});

it("reads only well-formed payment payloads", () => {
  expect(parsePayload(productPayload("compare", 5, ["one", "two"]))).toEqual({ kind: "one", product: "compare", user: 5, handles: ["one", "two"] });
  expect(productPayload("compare", 99_999_999_999, ["a".repeat(24), "b".repeat(24)]).length).toBeLessThanOrEqual(128);
  for (const x of ["", "s1:free:5", "s1:gold:5", "s1:pro:x", "s1:pro:5:extra", "o1:compare:5:one", "o1:score:5:BAD!", "o1:score:5:a1:b1"]) expect(parsePayload(x)).toBeNull();
});

it("reads usernames and links, and rejects everything else", () => {
  for (const x of ["demo.user", "@Demo.User", "https://www.tiktok.com/@demo.user?lang=ar", "https://www.tiktok.com/@demo.user/video/7300000000000000001"]) expect(parseHandle(x)).toBe("demo.user");
  for (const x of ["مرحبا", "two words", "https://evil.example/@demo", "https://vm.tiktok.com/ABCDEF1/", "a", "a@b.com/x"]) expect(parseHandle(x)).toBeNull();
});

it("has every text in three languages, with balanced tags", () => {
  for (const [key, texts] of Object.entries(allTexts())) {
    expect(texts, key).toHaveLength(3);
    for (const t of texts) {
      expect(t.trim().length, key).toBeGreaterThan(0);
      expect((t.match(/<(b|i|code)>/g) ?? []).length, key).toBe((t.match(/<\/(b|i|code)>/g) ?? []).length);
    }
    const holes = texts.map((t) => new Set(t.match(/\{\d\}/g) ?? []));
    if (key !== "freeLine") for (const h of holes) expect([...h].sort(), key).toEqual([...holes[0]!].sort());
  }
});
