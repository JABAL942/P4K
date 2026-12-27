import type { Video } from "./analytics";
import type { Store } from "./storage";
import { cleanText, parseTarget } from "./validate";

const API = "https://api.scrapecreators.com/";
const DAY = 86_400_000;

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

const num = (...v: unknown[]): number => {
  for (const x of v) if (x !== undefined && x !== null && Number.isFinite(Number(x))) return Number(x);
  return 0;
};
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** The licensed data source (ScrapeCreators). One credit per call; repeats come from the cache. */
export class Provider {
  calls = 0;
  /** Reason of the last failure: a fixed word, safe to log. */
  problem = "";
  private credits: number | undefined;

  constructor(private key: string | undefined, private store: Store, private now: number) {}

  private async call(path: string, handle: string, extra = ""): Promise<{ status: number; data: any }> {
    this.calls++;
    try {
      const r = await fetch(`${API}${path}?handle=${encodeURIComponent(handle)}${extra}`, {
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

  async profile(handle: string): Promise<Profile | Failure> {
    const cached = await this.store.cached<Profile>(handle, this.now);
    if (cached) return cached;
    if (!this.key?.trim()) return this.fail("disabled");
    const { status, data } = await this.call("v1/tiktok/profile", handle);
    if (status === 402) return this.fail("credits");
    if (status === 404 || (status === 200 && data?.account_deactivated)) return "missing";
    const u = data?.user;
    if (status !== 200 || !u?.id) return this.fail("profile");
    const avatar = str(u.avatarMedium);
    const s = data.stats ?? {};
    const v = data.statsV2 ?? {};
    const p: Profile = {
      id: String(u.id), handle: str(u.uniqueId) || handle, name: str(u.nickname), bio: str(u.signature),
      followers: num(v.followerCount, s.followerCount), following: num(v.followingCount, s.followingCount),
      likes: num(v.heartCount, s.heartCount), videos: num(v.videoCount, s.videoCount), friends: num(v.friendCount, s.friendCount),
      created: num(u.createTime), handleChanged: num(u.uniqueIdModifyTime), nameChanged: num(u.nickNameModifyTime),
      language: str(u.language), region: "", verified: !!u.verified, private: !!(u.privateAccount || u.secret),
      ...(/^https:\/\/[a-z0-9.-]+\.(tiktokcdn|tiktokcdn-us|tiktokcdn-eu)\.com\//.test(avatar) ? { avatar } : {}),
    };
    await this.store.cache(handle, p, this.now);
    return p;
  }

  /** Two-letter code, or empty when unknown. It rarely changes, so it is kept for a month. */
  async region(handle: string): Promise<string> {
    const cached = await this.store.cached<string>(`region:${handle}`, this.now);
    if (cached !== null) return cached;
    if (!this.key?.trim()) return "";
    const { status, data } = await this.call("v1/tiktok/profile/region", handle);
    const code = str(data?.region).toUpperCase();
    if (status !== 200 || !/^[A-Z]{2}$/.test(code)) return "";
    await this.store.cache(`region:${handle}`, code, this.now, 30 * DAY);
    return code;
  }

  async videos(handle: string): Promise<Video[] | Failure> {
    const cached = await this.store.cached<Video[]>(`videos:${handle}`, this.now);
    if (cached) return cached;
    if (!this.key?.trim()) return this.fail("disabled");
    const { status, data } = await this.call("v3/tiktok/profile/videos", handle, "&trim=true");
    if (status === 402) return this.fail("credits");
    if (status !== 200 || !data?.success) return this.fail("videos");
    const videos = ((data.aweme_list ?? []) as any[]).map((x): Video => {
      const s = x?.statistics ?? {};
      return { id: String(x?.aweme_id ?? ""), at: num(x?.create_time), views: num(s.play_count), likes: num(s.digg_count), comments: num(s.comment_count), shares: num(s.share_count) };
    }).filter((x) => /^\d+$/.test(x.id) && x.at > 0);
    await this.store.cache(`videos:${handle}`, videos, this.now);
    return videos;
  }

  /** Call once at the end. Keeps the balance for the owner's dashboard. */
  async close() {
    if (this.credits !== undefined) await this.store.set("credits", String(this.credits));
  }
}
