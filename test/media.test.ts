import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeTelegram, Person, configure, wipeDb } from "./helpers";

const ID = "7300000000000000001";
const LINK = `https://www.tiktok.com/@demo.user/video/${ID}`;
const CDN = "https://v16m.tiktokcdn-us.com/a/";
let tg: FakeTelegram;
let post: any;
let followers: number;
let secret: boolean;
const user = (n: string, extra = {}) => ({ unique_id: n, nickname: "x", follower_count: 1234, secret: 0, ...extra });

beforeEach(async () => {
  await wipeDb();
  vi.spyOn(console, "log").mockImplementation(() => {});
  tg = new FakeTelegram();
  [followers, secret] = [5000, false];
  post = {
    aweme_id: ID, desc: "<b>hi</b> call me demo@example.com", create_time: 1_790_000_000, author: { unique_id: "demo.user", secret: 0 },
    statistics: { play_count: 609135, digg_count: 99580, comment_count: 1269, share_count: 819, collect_count: 5 },
    video: { duration: 24564, play_addr: { data_size: 3_000_000, url_list: ["https://evil.example/x.mp4", `${CDN}video`] } },
    music: { title: "song", play_url: { url_list: [`${CDN}music`] } },
  };
  tg.provider = (path) => {
    if (path === "video") return Response.json({ success: true, aweme_detail: post });
    if (path === "search/users") return Response.json({ success: true, user_list: [{ user_info: user("found.one") }] });
    if (path === "user/followers") return Response.json({ success: true, total: 5000, followers: [user("fan.one"), user("hidden.fan", { secret: 1 })] });
    if (path === "user/following") return Response.json({ success: true, total: 1, followings: [user("idol.one")] });
    if (path === "profile/region") return Response.json({ success: true, region: "JO" });
    return Response.json({ success: true, user: { id: "7", uniqueId: "demo.user", nickname: "Demo", privateAccount: secret }, statsV2: { followerCount: String(followers) } });
  };
});
afterEach(() => vi.restoreAllMocks());
const sent = (m: string) => tg.calls.filter((c) => c.method === m);

describe("download", () => {
  it("sends the video of a pasted link with its stats, then its music for free", async () => {
    const p = new Person(tg, 1);
    await p.say(`شاهد ${LINK}?_t=track`);
    expect(tg.lookups).toEqual([`video:${LINK}`]);
    expect(sent("sendVideo")[0]!.body.video).toBe(`${CDN}video`);
    for (const x of ["609,135", "99,580", "0:25", "&lt;b&gt;hi", "المتبقي اليوم: 2"]) expect(p.screen.text).toContain(x);
    expect(p.screen.text).not.toContain("demo@example.com");
    await p.tap("الموسيقى");
    expect(sent("sendAudio")[0]!.body.audio).toBe(`${CDN}music`);
    expect(p.screen.text).toContain("المتبقي اليوم: 2");
    expect(tg.lookups).toHaveLength(1);
  });
  it("accepts a short link through the menu and explains a wrong one", async () => {
    const p = new Person(tg, 1);
    await p.say("/start");
    await p.tap("تحميل فيديو");
    await p.say("https://evil.example/video/1");
    expect(p.screen.text).toContain("ليس رابط فيديو");
    await p.say("https://vm.tiktok.com/ZMabc1234/");
    expect(tg.lookups).toEqual(["video:https://vm.tiktok.com/ZMabc1234/"]);
    await p.tap("الموسيقى");
    expect(tg.lookups).toHaveLength(1);
  });
  it("offers a link when Telegram refuses the file, or it is too large", async () => {
    tg.responder = (m) => (m === "sendVideo" ? Response.json({ ok: false }, { status: 400 }) : undefined);
    const p = new Person(tg, 1);
    await p.say(LINK);
    expect(p.button("فتح الملف").url).toBe(`${CDN}video`);
    tg.calls = [];
    await wipeDb();
    post.video.play_addr.data_size = 30_000_000;
    await p.say(LINK);
    expect(sent("sendVideo")).toHaveLength(0);
    expect(p.button("فتح الملف").url).toBe(`${CDN}video`);
  });
  it.each([1, 2, 3, 12])("sends all %i pictures of a photo post", async (n) => {
    post.image_post_info = { images: Array.from({ length: n }, (_, i) => ({ display_image: { url_list: [`${CDN}${i}.heic`, `${CDN}${i}.jpeg`] } })) };
    const p = new Person(tg, 1);
    await p.say(LINK);
    const all = tg.calls.flatMap((c) => (c.method === "sendMediaGroup" ? c.body.media.map((x: any) => x.media) : c.method === "sendPhoto" ? [c.body.photo] : []));
    expect(all).toEqual(Array.from({ length: n }, (_, i) => `${CDN}${i}.jpeg`));
    for (const c of sent("sendMediaGroup")) expect(c.body.media.length).toBeGreaterThan(1);
    expect(p.screen.text).toContain("609,135");
  });
  it("hides private and missing posts, and gives the lookup back when the source fails", async () => {
    const p = new Person(tg, 1);
    post.author.secret = 1;
    await p.say(LINK);
    expect(p.screen.text).toContain("محذوفاً أو خاصاً");
    tg.provider = () => Response.json({}, { status: 500 });
    await p.say(LINK);
    await p.say(LINK);
    await p.say(LINK);
    expect(p.screen.text).toContain("لم يُحسب عليك شيء");
  });
  it("shares the daily allowance", async () => {
    const p = new Person(tg, 1);
    for (const i of [1, 2, 3, 4]) await p.say(LINK.replace(/1$/, String(i)));
    expect(p.screen.text).toContain("انتهت فحوصات اليوم");
    expect(tg.lookups).toHaveLength(3);
  });
  it("can be switched off", async () => {
    await configure({ "flags.download": "off", "flags.search": "off", "flags.lists": "off" });
    const p = new Person(tg, 1);
    for (const x of [LINK, "/search demo"]) {
      await p.say(x);
      expect(p.screen.text).toContain("غير متاحة");
    }
    await p.tapData("r:followers:demo.user");
    expect(p.screen.text).toContain("غير متاحة");
    expect(tg.lookups).toHaveLength(0);
  });
});

describe("search and lists", () => {
  it("finds accounts by name and never by phone or email", async () => {
    const p = new Person(tg, 1);
    await p.say("/search محمد أحمد");
    expect(tg.lookups).toEqual(["search/users:محمد أحمد"]);
    expect(p.button("found.one").callback_data).toBe("r:scan:found.one");
    for (const q of ["+962791234567", "a.b@example.com"]) {
      await p.say(`/search ${q}`);
      expect(p.screen.text).toContain("لا أبحث برقم أو بريد");
    }
    expect(tg.lookups).toHaveLength(1);
  });
  it("lists followers and following of a public account, without private people", async () => {
    const p = new Person(tg, 1);
    await p.say("demo.user");
    await p.tap("قائمة المتابعين");
    expect(p.screen.text).toContain("fan.one");
    expect(p.screen.text).not.toContain("hidden.fan");
    await p.tapData("r:following:demo.user");
    expect(p.screen.text).toContain("idol.one");
  });
  it.each([["small", 999, false], ["private", 5000, true]])("protects %s accounts", async (_n, f, s) => {
    [followers, secret] = [f as number, s as boolean];
    const p = new Person(tg, 1);
    await p.say("demo.user");
    expect(p.buttons.some((b) => b.callback_data?.startsWith("r:follow"))).toBe(false);
    await p.tapData("r:followers:demo.user");
    expect(p.screen.text).toContain("حمايةً لخصوصية");
    expect(tg.lookups.some((x) => x.startsWith("user/"))).toBe(false);
  });
});
