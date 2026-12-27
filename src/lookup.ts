import { allowance, limitReached } from "./billing";
import type { Store } from "./storage";
import type { Telegram } from "./telegram";
import type { Env, Lang, OutMessage } from "./types";
import { cleanText, escapeHtml, parseTarget, redactPersonal } from "./validate";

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

export const creditsLeft = (data: any): number | undefined => (typeof data?.credits_remaining === "number" ? data.credits_remaining : undefined);

export async function call(path: string, handle: string, key: string, extra = ""): Promise<{ status: number; data: any }> {
  try {
    const r = await fetch(`${API}${path}?handle=${encodeURIComponent(handle)}${extra}`, {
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

/** One credit for the profile and, when wanted, one for the region. */
export async function fetchProfile(key: string, handle: string, withRegion = true): Promise<Result> {
  const { status, data } = await call("v1/tiktok/profile", handle, key);
  const left = typeof data?.credits_remaining === "number" ? { credits: data.credits_remaining as number } : {};
  if (status === 402) return { ok: false, error: "credits", ...left };
  if (status === 404 || (status === 200 && data?.account_deactivated)) return { ok: false, error: "missing", ...left };
  const u = data?.user;
  if (status !== 200 || !u?.id) return { ok: false, error: "busy", ...left };
  const region = withRegion ? await call("v1/tiktok/profile/region", handle, key) : { data: null };
  const avatar = str(u.avatarMedium);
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
      ...(/^https:\/\/[a-z0-9.-]+\.(tiktokcdn|tiktokcdn-us|tiktokcdn-eu)\.com\//.test(avatar) ? { avatar } : {}),
    },
  };
}

const TXT = {
  ar: {
    followers: "متابع", following: "يتابع", likes: "إعجاب", videos: "فيديو", friends: "الأصدقاء",
    details: "تفاصيل أكثر", created: "إنشاء الحساب", handle: "آخر تعديل لليوزر", name: "آخر تعديل للاسم", none: "لا يظهر تعديل", unknown: "غير متوفر",
    country: "الدولة", id: "المعرّف", age: "عمر الحساب",
    fresh: "🟠 <b>حساب جديد</b>، عمره أقل من 3 أشهر",
    span: (y: number, m: number): string =>
      [
        y === 0 ? "" : y === 1 ? "سنة" : y === 2 ? "سنتان" : y <= 10 ? `${y} سنوات` : `${y} سنة`,
        m === 0 ? "" : m === 1 ? "شهر" : m === 2 ? "شهران" : m <= 10 ? `${m} أشهر` : `${m} شهراً`,
      ].filter(Boolean).join(" و"),
    note: "بيانات عامة، والدولة تقديرية.",
    analyze: "📊 حلّل فيديوهاته", compare: "⚔️ قارنه بحساب ثانٍ",
    hidden: "[محذوف]", open: "فتح الحساب", copy: "نسخ المعرّف", report: "🛡️ البلاغات", home: "🏠 القائمة",
    left: (n: number) => `المتبقي لك: ${n}`,
    invalid: "أرسل يوزر تيك توك واحداً مثل <code>username</code> أو رابط الحساب.",
    errors: {
      missing: "لم أجد هذا الحساب. تأكد من كتابة اليوزر.",
      credits: "خدمة البحث متوقفة مؤقتاً. حاول لاحقاً من فضلك.",
      disabled: "خدمة البحث غير مفعّلة بعد.",
      busy: "تعذر جلب المعلومات الآن، ولم تُحسب عليك المحاولة. حاول بعد قليل.",
    } as Record<Failure, string>,
  },
  en: {
    followers: "followers", following: "Following", likes: "likes", videos: "videos", friends: "Friends",
    details: "More details", created: "Account created", handle: "Username last changed", name: "Name last changed", none: "No change shown", unknown: "Not available",
    country: "Country", id: "ID", age: "Account age",
    fresh: "🟠 <b>New account</b>, less than 3 months old",
    span: (y: number, m: number): string => [y ? `${y} year${y > 1 ? "s" : ""}` : "", m ? `${m} month${m > 1 ? "s" : ""}` : ""].filter(Boolean).join(" "),
    note: "Public data. The country is an estimate.",
    analyze: "📊 Analyse videos", compare: "⚔️ Compare with another",
    hidden: "[removed]", open: "Open account", copy: "Copy ID", report: "🛡️ Reports", home: "🏠 Menu",
    left: (n: number) => `Lookups left: ${n}`,
    invalid: "Send one TikTok username such as <code>username</code>, or a profile link.",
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

/** Fits a photo caption: Telegram allows 1024 visible characters. */
export function renderProfile(p: Profile, lang: Lang, now: number, left: number | null): OutMessage {
  const t = TXT[lang];
  const n = (x: number) => `<b>${x.toLocaleString("en-US")}</b>`;
  const row = (k: string, v: string) => `${k}: ${v}`;
  const cut = (v: string, max: number) => [...v].slice(0, max).join("");
  const months = Math.floor((now - p.created * 1000) / DAY / 30.44);
  const age = !p.created ? "" : months < 3 ? t.fresh : `🎂 ${t.age}: <b>${t.span(Math.floor(months / 12), months % 12)}</b>`;
  const bio = cut(redactPersonal(cleanText(p.bio), t.hidden), 160);
  const url = `https://www.tiktok.com/@${p.handle}`;
  return {
    ...(p.avatar ? { photo: p.avatar } : {}),
    text: [
      `<b>${escapeHtml(cut(cleanText(p.name), 60) || p.handle)}</b>${p.verified ? " ✔️" : ""}${p.private ? " 🔒" : ""}`,
      `<code>@${escapeHtml(p.handle)}</code>`,
      "",
      `🌍 ${p.region ? `<b>${escapeHtml(display("region", p.region, lang))}</b> ${flag(p.region)}` : `${t.country}: ${t.unknown}`}`,
      ...(age ? [age] : []),
      ...(p.language ? [`🗣️ ${escapeHtml(display("language", p.language, lang))}`] : []),
      "",
      `👥 ${n(p.followers)} ${t.followers}`,
      `❤️ ${n(p.likes)} ${t.likes}`,
      `🎬 ${n(p.videos)} ${t.videos}`,
      ...(bio ? ["", `<blockquote>${escapeHtml(bio)}</blockquote>`] : []),
      `<blockquote expandable>📅 <b>${t.details}</b>`,
      row(t.created, p.created ? date(p.created) : t.unknown),
      row(t.handle, p.handleChanged ? date(p.handleChanged) : t.none),
      row(t.name, p.nameChanged ? date(p.nameChanged) : t.none),
      `${row(t.following, n(p.following))} · ${row(t.friends, n(p.friends))}`,
      `${row(t.id, `<code>${escapeHtml(p.id)}</code>`)}</blockquote>`,
      `<i>${t.note}${left === null ? "" : ` ${t.left(left)}`}</i>`,
    ].join("\n"),
    keyboard: [
      [{ text: t.analyze, callback_data: `x:an:${p.handle}`, style: "primary" }],
      [{ text: t.compare, callback_data: `x:cmp:${p.handle}` }],
      [{ text: t.open, url }, { text: t.copy, copy_text: { text: p.id } }],
      [{ text: t.report, callback_data: "m:reports" }, { text: t.home, callback_data: "m:home" }],
    ],
  };
}

/** `code` is set only for problems the owner should know about. */
export async function runLookup(
  input: string, userId: number, unlimited: boolean, env: Env, store: Store, tg: Telegram, lang: Lang, now: number,
): Promise<{ out: OutMessage; code?: string }> {
  const t = TXT[lang];
  const plain = (text: string): OutMessage => ({ text, keyboard: [[{ text: t.home, callback_data: "m:home" }]] });
  const handle = parseHandle(input);
  if (!handle) return { out: plain(t.invalid) };
  const key = env.SCRAPECREATORS_KEY?.trim();
  if (!key) return { out: plain(t.errors.disabled), code: "lookup_disabled" };

  let left: number | null = null;
  let scope = "";
  if (!unlimited) {
    const sub = await store.subscription(userId, now);
    const a = allowance(sub, env);
    scope = a.scope;
    const used = await store.take(userId, scope, a.day, a.max);
    if (used === null) return { out: await limitReached(sub, env, tg, lang) };
    left = a.max - used;
  }
  // Repeats within a few hours come from the cache and cost no credits.
  const cached = await store.cached<Profile>(handle, now);
  if (cached) return { out: renderProfile(cached, lang, now, left) };

  const r = await fetchProfile(key, handle);
  if (r.credits !== undefined) await store.set("credits", String(r.credits));
  if (r.ok) {
    await store.cache(handle, r.profile, now);
    return { out: renderProfile(r.profile, lang, now, left) };
  }
  // The provider charges for unknown accounts, so those still count.
  if (r.error === "missing") return { out: plain(`${t.errors.missing}${left === null ? "" : `\n\n${t.left(left)}`}`) };
  if (!unlimited) await store.refund(userId, scope);
  return { out: plain(t.errors[r.error]), code: `lookup_${r.error}` };
}
