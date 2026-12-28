import type { Video } from "./analytics";
import type { StatKey, Store } from "./storage";
import { cleanText, parseTarget } from "./validate";

const API = "https://api.scrapecreators.com/";
const DAY = 86_400_000;
/** Shorter than the six hours TikTok signs video addresses for. */
const POST_TTL = 3 * 3_600_000;

/** Public profile facts only. Emails and phone numbers are never requested. */
export interface Profile {
  id: string; handle: string; name: string; bio: string;
  followers: number; following: number; likes: number; videos: number; friends: number;
  created: number; handleChanged: number; nameChanged: number;
  language: string; region: string; verified: boolean; private: boolean;
  /** Address of the public profile picture on TikTok's servers. */
  avatar?: string;
}
/** missing: no such account. failed: provider trouble, worth telling the owner. */
export type Failure = "missing" | "failed";

/** Accepts a bare username, @username, or a link to a profile, video or LIVE. */
export function parseHandle(input: string): string | null {
  const text = cleanText(input);
  if (/^@?(?!.*\.$)[A-Za-z0-9_.]{2,24}$/.test(text)) return text.replace(/^@/, "").toLowerCase();
  for (const type of ["account", "video", "live"] as const) {
    const r = parseTarget(text, type);
    const name = r.ok && r.value.match(/@([A-Za-z0-9_.]{2,24})/)?.[1];
    if (name) return name.toLowerCase();
  }
  return null;
}

/** A public post. File addresses are signed by TikTok and expire after some hours. */
export interface Post {
  id: string; handle: string; text: string; at: number; seconds: number;
  views: number; likes: number; comments: number; shares: number; saves: number;
  /** Empty when Telegram cannot be given the file. */
  video: string; bytes: number; photos: string[]; music: string; musicTitle: string;
}
export interface Person { handle: string; name: string; followers: number; verified: boolean }
export interface PeopleList { total: number; people: Person[] }

/** The clean address of a video, photo post or short link, or null. */
export function parsePost(input: string): string | null {
  const r = parseTarget(input, "video");
  return r.ok ? r.value : null;
}
export const postUrl = (handle: string, id: string) => `https://www.tiktok.com/@${handle}/video/${id}`;

/** Only TikTok's own file servers are ever passed on. */
const FILE = /^https:\/\/[a-z0-9.-]+\.(tiktokcdn(-us|-eu)?\.com|tiktokv\.(com|us|eu)|akamaized\.net)\//;
const file = (list: unknown, bad?: RegExp): string => {
  const ok = (Array.isArray(list) ? list : []).filter((u): u is string => typeof u === "string" && FILE.test(u) && !bad?.test(u));
  return ok.find((u) => /\.tiktokcdn/.test(u)) ?? ok[0] ?? "";
};
const people = (list: unknown): Person[] =>
  (Array.isArray(list) ? list : []).filter((u) => u && !u.secret && /^[A-Za-z0-9_.]{2,24}$/.test(str(u.unique_id)))
    .map((u) => ({ handle: u.unique_id, name: str(u.nickname), followers: num(u.follower_count), verified: num(u.verification_type) > 0 || !!str(u.custom_verify) }));

const num = (...v: unknown[]): number => {
  for (const x of v) if (x !== undefined && x !== null && Number.isFinite(Number(x))) return Number(x);
  return 0;
};
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** The same fields come from TikTok's page and from ScrapeCreators. */
function toProfile(handle: string, u: any, s: any, v: any): Profile {
  const avatar = str(u.avatarMedium);
  return {
    id: String(u.id), handle: str(u.uniqueId) || handle, name: str(u.nickname), bio: str(u.signature),
    followers: num(v?.followerCount, s?.followerCount), following: num(v?.followingCount, s?.followingCount),
    likes: num(v?.heartCount, s?.heartCount), videos: num(v?.videoCount, s?.videoCount), friends: num(v?.friendCount, s?.friendCount),
    created: num(u.createTime), handleChanged: num(u.uniqueIdModifyTime), nameChanged: num(u.nickNameModifyTime),
    language: str(u.language), region: "", verified: !!u.verified, private: !!(u.privateAccount || u.secret),
    ...(/^https:\/\/[a-z0-9.-]+\.(tiktokcdn|tiktokcdn-us|tiktokcdn-eu)\.com\//.test(avatar) ? { avatar } : {}),
  };
}

/** The JSON object after `"key":`. Only that part is parsed, because the page around it is large and CPU time is limited. */
function embedded(html: string, key: string): any {
  const at = html.indexOf(`"${key}":{`);
  if (at < 0) return null;
  const start = at + key.length + 3;
  let depth = 0;
  let quoted = false;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (quoted) {
      if (ch === "\\") i++;
      else if (ch === '"') quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) {
      try {
        return JSON.parse(html.slice(start, i + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}
/** TikTok's code for a username that does not exist. */
const NO_SUCH_USER = 10221;

/** Profiles come free from TikTok's public page. The rest, and profiles the page did not give, cost one ScrapeCreators credit per call. Repeats come from the cache. */
export class Provider {
  calls = 0;
  /** Profile pages read without paying, and those that gave nothing. */
  free = 0;
  freeFailed = 0;
  /** Reason of the last failure: a fixed word, safe to log. */
  problem = "";
  private credits: number | undefined;

  constructor(private key: string | undefined, private store: Store, private now: number) {}

  private async call(path: string, params: Record<string, string>): Promise<{ status: number; data: any }> {
    this.calls++;
    try {
      const r = await fetch(`${API}${path}?${new URLSearchParams(params)}`, {
        headers: { "x-api-key": this.key!.trim() }, signal: AbortSignal.timeout(20_000),
      });
      const data: any = await r.json().catch(() => null);
      if (typeof data?.credits_remaining === "number") this.credits = data.credits_remaining;
      return { status: r.status, data };
    } catch {
      return { status: 0, data: null }; // The error could contain the username, so it is dropped.
    }
  }

  private fail(problem: string): "failed" {
    this.problem = problem;
    return "failed";
  }

  /** The account page anyone can open, read once and without signing in. Null when it gave no answer. */
  private async publicProfile(handle: string): Promise<Profile | "missing" | null> {
    let detail: any = null;
    try {
      const r = await fetch(`https://www.tiktok.com/@${handle}`, {
        headers: { "user-agent": "Mozilla/5.0 (compatible; ProfileInfoBot/1.0)", accept: "text/html" }, redirect: "manual", signal: AbortSignal.timeout(8_000),
      });
      if (r.status === 200) detail = embedded(await r.text(), "webapp.user-detail");
    } catch { /* The error could contain the username, so it is dropped. */ }
    const info = detail?.userInfo;
    const found = !!info?.user?.id && str(info.user.uniqueId).toLowerCase() === handle && !!(info.statsV2 ?? info.stats);
    if (!found && detail?.statusCode !== NO_SUCH_USER) {
      this.freeFailed++;
      return null;
    }
    this.free++;
    return found ? toProfile(handle, info.user, info.stats, info.statsV2) : "missing";
  }

  async profile(handle: string): Promise<Profile | Failure> {
    const cached = await this.store.cached<Profile>(handle, this.now);
    if (cached) return cached;
    const open = await this.publicProfile(handle);
    if (open === "missing") return open;
    if (open) {
      await this.store.cache(handle, open, this.now);
      return open;
    }
    if (!this.key?.trim()) return this.fail("disabled");
    const { status, data } = await this.call("v1/tiktok/profile", { handle });
    if (status === 402) return this.fail("credits");
    if (status === 404 || (status === 200 && data?.account_deactivated)) return "missing";
    const u = data?.user;
    if (status !== 200 || !u?.id) return this.fail("profile");
    const p = toProfile(handle, u, data.stats, data.statsV2);
    await this.store.cache(handle, p, this.now);
    return p;
  }

  /** Two-letter code, or empty when unknown. It rarely changes, so it is kept for a month. */
  async region(handle: string): Promise<string> {
    const cached = await this.store.cached<string>(`region:${handle}`, this.now);
    if (cached !== null) return cached;
    if (!this.key?.trim()) return "";
    const { status, data } = await this.call("v1/tiktok/profile/region", { handle });
    const code = str(data?.region).toUpperCase();
    if (status !== 200 || !/^[A-Z]{2}$/.test(code)) return "";
    await this.store.cache(`region:${handle}`, code, this.now, 30 * DAY);
    return code;
  }

  async videos(handle: string): Promise<Video[] | Failure> {
    const cached = await this.store.cached<Video[]>(`videos:${handle}`, this.now);
    if (cached) return cached;
    if (!this.key?.trim()) return this.fail("disabled");
    const { status, data } = await this.call("v3/tiktok/profile/videos", { handle, trim: "true" });
    if (status === 402) return this.fail("credits");
    if (status !== 200 || !data?.success) return this.fail("videos");
    const videos = ((data.aweme_list ?? []) as any[]).map((x): Video => {
      const s = x?.statistics ?? {};
      return { id: String(x?.aweme_id ?? ""), at: num(x?.create_time), views: num(s.play_count), likes: num(s.digg_count), comments: num(s.comment_count), shares: num(s.share_count) };
    }).filter((x) => /^\d+$/.test(x.id) && x.at > 0);
    await this.store.cache(`videos:${handle}`, videos, this.now);
    return videos;
  }

  async post(url: string): Promise<Post | Failure> {
    const cached = await this.store.cached<Post>(`post:${url}`, this.now);
    if (cached) return cached;
    if (!this.key?.trim()) return this.fail("disabled");
    const { status, data } = await this.call("v2/tiktok/video", { url });
    if (status === 402) return this.fail("credits");
    const x = data?.aweme_detail;
    if (status === 404 || status === 400 || (status === 200 && !x)) return "missing";
    const [id, handle] = [str(x?.aweme_id), str(x?.author?.unique_id)];
    if (status !== 200 || !/^\d+$/.test(id) || !/^[A-Za-z0-9_.]{2,24}$/.test(handle)) return this.fail("post");
    if (x.author.secret || x.status?.is_delete || x.status?.private_status) return "missing";
    const s = x.statistics ?? {};
    const photos = ((x.image_post_info?.images ?? []) as any[]).map((i) => file(i?.display_image?.url_list, /\.heic/i)).filter(Boolean);
    const p: Post = {
      id, handle, text: str(x.desc), at: num(x.create_time), seconds: Math.round(num(x.video?.duration) / 1000),
      views: num(s.play_count), likes: num(s.digg_count), comments: num(s.comment_count), shares: num(s.share_count), saves: num(s.collect_count),
      video: photos.length ? "" : file(x.video?.play_addr?.url_list), bytes: num(x.video?.play_addr?.data_size), photos,
      music: file(x.music?.play_url?.url_list), musicTitle: str(x.music?.title),
    };
    // Also under its full address, which the music button uses.
    for (const k of new Set([url, postUrl(handle, id)])) await this.store.cache(`post:${k}`, p, this.now, POST_TTL);
    return p;
  }

  /** The first page only. */
  async list(kind: "followers" | "following", handle: string): Promise<PeopleList | Failure> {
    const cached = await this.store.cached<PeopleList>(`${kind}:${handle}`, this.now);
    if (cached) return cached;
    if (!this.key?.trim()) return this.fail("disabled");
    const { status, data } = await this.call(`v1/tiktok/user/${kind}`, { handle });
    if (status === 402) return this.fail("credits");
    if (status !== 200 || !data?.success) return this.fail(kind);
    const r = { total: num(data.total), people: people(kind === "followers" ? data.followers : data.followings).slice(0, 15) };
    await this.store.cache(`${kind}:${handle}`, r, this.now);
    return r;
  }

  async search(query: string): Promise<Person[] | Failure> {
    const key = `search:${query.toLowerCase()}`;
    const cached = await this.store.cached<Person[]>(key, this.now);
    if (cached) return cached;
    if (!this.key?.trim()) return this.fail("disabled");
    const { status, data } = await this.call("v1/tiktok/search/users", { query });
    if (status === 402) return this.fail("credits");
    if (status !== 200 || !data?.success) return this.fail("search");
    const found = people(((data.user_list ?? []) as any[]).map((x) => x?.user_info)).slice(0, 8);
    await this.store.cache(key, found, this.now);
    return found;
  }

  /** What was used, for the counters. */
  usage(): StatKey[] {
    return [...Array<StatKey>(this.calls).fill("credits_used"), ...Array<StatKey>(this.free).fill("free_ok"), ...Array<StatKey>(this.freeFailed).fill("free_failed")];
  }

  /** Call once at the end. Keeps the balance for the owner's dashboard. */
  async close() {
    if (this.credits !== undefined) await this.store.set("credits", String(this.credits));
  }
}
