import type { Store } from "./storage";
import type { Env, Lang, OutMessage } from "./types";
import { cleanText, escapeHtml, parseTarget, redactPersonal } from "./validate";

const API = "https://api.scrapecreators.com/v1/tiktok/";
const DAY = 86_400_000;

/** Public profile facts only. Emails and phone numbers are never requested. */
export interface Profile {
  id: string; handle: string; name: string; bio: string;
  followers: number; following: number; likes: number; videos: number; friends: number;
  created: number; handleChanged: number; nameChanged: number;
  language: string; region: string; verified: boolean; private: boolean;
}
type Failure = "missing" | "credits" | "busy" | "disabled";
type Result = { ok: true; profile: Profile; credits?: number } | { ok: false; error: Failure; credits?: number };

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

async function call(path: string, handle: string, key: string): Promise<{ status: number; data: any }> {
  try {
    const r = await fetch(`${API}${path}?handle=${encodeURIComponent(handle)}`, {
      headers: { "x-api-key": key }, signal: AbortSignal.timeout(20_000),
    });
    return { status: r.status, data: await r.json().catch(() => null) };
  } catch {
    return { status: 0, data: null }; // The error could contain the username, so it is dropped.
  }
}

const num = (...v: unknown[]): number => {
  for (const x of v) if (x !== undefined && x !== null && Number.isFinite(Number(x))) return Number(x);
  return 0;
};
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** One credit for the profile and one for the region. */
export async function fetchProfile(key: string, handle: string): Promise<Result> {
  const { status, data } = await call("profile", handle, key);
  const left = typeof data?.credits_remaining === "number" ? { credits: data.credits_remaining as number } : {};
  if (status === 402) return { ok: false, error: "credits", ...left };
  if (status === 404 || (status === 200 && data?.account_deactivated)) return { ok: false, error: "missing", ...left };
  const u = data?.user;
  if (status !== 200 || !u?.id) return { ok: false, error: "busy", ...left };
  const region = await call("profile/region", handle, key);
  const s = data.stats ?? {};
  const v = data.statsV2 ?? {};
  const code = str(region.data?.region).toUpperCase();
  return {
    ok: true,
    credits: region.data?.credits_remaining ?? left.credits,
    profile: {
      id: String(u.id), handle: str(u.uniqueId) || handle, name: str(u.nickname), bio: str(u.signature),
      followers: num(v.followerCount, s.followerCount), following: num(v.followingCount, s.followingCount),
      likes: num(v.heartCount, s.heartCount), videos: num(v.videoCount, s.videoCount), friends: num(v.friendCount, s.friendCount),
      created: num(u.createTime), handleChanged: num(u.uniqueIdModifyTime), nameChanged: num(u.nickNameModifyTime),
      language: str(u.language), region: /^[A-Z]{2}$/.test(code) ? code : "",
      verified: !!u.verified, private: !!(u.privateAccount || u.secret),
    },
  };
}

const TXT = {
  ar: {
    stats: "الإحصائيات", followers: "المتابعون", following: "يتابع", likes: "الإعجابات", videos: "الفيديوهات", friends: "الأصدقاء",
    dates: "التواريخ", created: "إنشاء الحساب", handle: "آخر تعديل لليوزر", name: "آخر تعديل للاسم", none: "لا يظهر تعديل", unknown: "غير متوفر",
    country: "الدولة", language: "اللغة", verified: "موثّق", priv: "خاص", yes: "نعم ✅", no: "لا", bio: "البايو", id: "المعرّف",
    fresh: (d: number) => `🟠 حساب جديد، عمره ${d} يوماً فقط`,
    old: (y: number) => `🟢 حساب قديم، عمره أكثر من ${y} ${y === 1 ? "سنة" : y === 2 ? "سنتين" : y <= 10 ? "سنوات" : "سنة"}`,
    mid: "🟡 عمر الحساب أقل من سنة",
    note: "الدولة تقديرية وقد لا تكون دقيقة. هذه بيانات عامة ولا تكفي للحكم على أحد.",
    hidden: "[محذوف]", open: "فتح الحساب", copy: "نسخ المعرّف", report: "🛡️ تجهيز بلاغ عن حساب", home: "🏠 القائمة",
    left: (n: number) => `المتبقي لك اليوم: ${n}`,
    limit: "انتهت عمليات البحث المجانية لليوم. تتجدد عند منتصف الليل بتوقيت UTC.",
    invalid: "أرسل يوزر تيك توك واحداً مثل <code>@username</code> أو رابط الحساب.",
    errors: {
      missing: "لم أجد هذا الحساب. تأكد من كتابة اليوزر.",
      credits: "خدمة البحث متوقفة مؤقتاً. حاول لاحقاً من فضلك.",
      disabled: "خدمة البحث غير مفعّلة بعد.",
      busy: "تعذر جلب المعلومات الآن، ولم تُحسب عليك المحاولة. حاول بعد قليل.",
    } as Record<Failure, string>,
  },
  en: {
    stats: "Stats", followers: "Followers", following: "Following", likes: "Likes", videos: "Videos", friends: "Friends",
    dates: "Dates", created: "Account created", handle: "Username last changed", name: "Name last changed", none: "No change shown", unknown: "Not available",
    country: "Country", language: "Language", verified: "Verified", priv: "Private", yes: "Yes ✅", no: "No", bio: "Bio", id: "ID",
    fresh: (d: number) => `🟠 New account, only ${d} days old`,
    old: (y: number) => `🟢 Established account, over ${y} year${y === 1 ? "" : "s"} old`,
    mid: "🟡 Account is less than a year old",
    note: "The country is an estimate and may be wrong. This is public data and is not enough to judge anyone.",
    hidden: "[removed]", open: "Open account", copy: "Copy ID", report: "🛡️ Prepare an account report", home: "🏠 Menu",
    left: (n: number) => `Left today: ${n}`,
    limit: "You have used today's free lookups. They renew at midnight UTC.",
    invalid: "Send one TikTok username such as <code>@username</code>, or a profile link.",
    errors: {
      missing: "I could not find that account. Please check the username.",
      credits: "Lookups are paused for now. Please try again later.",
      disabled: "Lookups are not enabled yet.",
      busy: "I could not get the details right now, and this try was not counted. Please try again shortly.",
    } as Record<Failure, string>,
  },
} satisfies Record<Lang, unknown>;

function display(kind: "region" | "language", code: string, lang: Lang): string {
  try {
    return new Intl.DisplayNames([lang], { type: kind }).of(code) ?? code;
  } catch {
    return code;
  }
}
const flag = (code: string) => String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));
const date = (sec: number) => new Date(sec * 1000).toISOString().slice(0, 10);

export function renderProfile(p: Profile, lang: Lang, now: number, left: number | null): OutMessage {
  const t = TXT[lang];
  const n = (x: number) => `<b>${x.toLocaleString("en-US")}</b>`;
  const row = (k: string, v: string) => `${k}: ${v}`;
  const days = Math.floor((now - p.created * 1000) / DAY);
  const age = !p.created ? "" : days < 90 ? t.fresh(Math.max(days, 0)) : days < 365 ? t.mid : t.old(Math.floor(days / 365.25) || 1);
  const bio = [...redactPersonal(cleanText(p.bio), t.hidden)].slice(0, 300).join("");
  const url = `https://www.tiktok.com/@${p.handle}`;
  return {
    text: [
      `👤 <b>${escapeHtml(cleanText(p.name) || p.handle)}</b>`,
      `<code>@${escapeHtml(p.handle)}</code>`,
      ...(age ? ["", age] : []),
      "",
      row(`🌍 ${t.country}`, p.region ? `<b>${escapeHtml(display("region", p.region, lang))}</b> ${flag(p.region)}` : t.unknown),
      row(`🗣️ ${t.language}`, p.language ? escapeHtml(display("language", p.language, lang)) : t.unknown),
      "",
      `📊 <b>${t.stats}</b>`,
      row(t.followers, n(p.followers)), row(t.following, n(p.following)), row(t.likes, n(p.likes)), row(t.videos, n(p.videos)), row(t.friends, n(p.friends)),
      "",
      `📅 <b>${t.dates}</b>`,
      row(t.created, p.created ? date(p.created) : t.unknown),
      row(t.handle, p.handleChanged ? date(p.handleChanged) : t.none),
      row(t.name, p.nameChanged ? date(p.nameChanged) : t.none),
      "",
      `${row(t.verified, p.verified ? t.yes : t.no)} · ${row(t.priv, p.private ? t.yes : t.no)}`,
      row(t.id, `<code>${escapeHtml(p.id)}</code>`),
      ...(bio ? ["", `📝 <b>${t.bio}</b>`, `<blockquote>${escapeHtml(bio)}</blockquote>`] : []),
      "",
      `<i>${t.note}</i>`,
      ...(left === null ? [] : [`<i>${t.left(left)}</i>`]),
    ].join("\n"),
    keyboard: [
      [{ text: t.open, url }, { text: t.copy, copy_text: { text: p.id } }],
      [{ text: t.report, callback_data: "m:account" }],
      [{ text: t.home, callback_data: "m:home" }],
    ],
  };
}

export const freePerDay = (env: Env): number => {
  const n = Number(env.FREE_LOOKUPS_PER_DAY);
  return Number.isInteger(n) && n >= 0 ? n : 1;
};

/** `code` is set only for problems the owner should know about. */
export async function runLookup(input: string, userId: number, unlimited: boolean, env: Env, store: Store, lang: Lang, now: number): Promise<{ out: OutMessage; code?: string }> {
  const t = TXT[lang];
  const plain = (text: string): OutMessage => ({ text, keyboard: [[{ text: t.home, callback_data: "m:home" }]] });
  const handle = parseHandle(input);
  if (!handle) return { out: plain(t.invalid) };
  const key = env.SCRAPECREATORS_KEY?.trim();
  if (!key) return { out: plain(t.errors.disabled), code: "lookup_disabled" };

  const max = freePerDay(env);
  const day = Math.floor(now / DAY);
  // Repeats within a few hours come from the cache, cost nothing and are not counted.
  const cached = await store.cached<Profile>(handle, now);
  if (cached) return { out: renderProfile(cached, lang, now, unlimited ? null : Math.max(0, max - (await store.used(userId, day)))) };

  let left: number | null = null;
  if (!unlimited) {
    const used = await store.take(userId, day, max);
    if (used === null) return { out: plain(t.limit) };
    left = max - used;
  }
  const r = await fetchProfile(key, handle);
  if (r.credits !== undefined) await store.set("credits", String(r.credits));
  if (r.ok) {
    await store.cache(handle, r.profile, now);
    return { out: renderProfile(r.profile, lang, now, left) };
  }
  // The provider charges for unknown accounts, so those still count.
  if (r.error === "missing") return { out: plain(`${t.errors.missing}${left === null ? "" : `\n\n${t.left(left)}`}`) };
  if (!unlimited) await store.refund(userId, day);
  return { out: plain(t.errors[r.error]), code: `lookup_${r.error}` };
}
