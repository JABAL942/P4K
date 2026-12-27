import { allowance, limitReached, offer, plan, FOREVER } from "./billing";
import { call, creditsLeft, fetchProfile, parseHandle, type Profile } from "./lookup";
import type { Store } from "./storage";
import type { Telegram } from "./telegram";
import type { Env, Keyboard, Lang, OutMessage } from "./types";
import { escapeHtml } from "./validate";

export type Insight = { kind: "analyze"; handle: string } | { kind: "compare"; handles: [string, string] };

interface Video { id: string; at: number; views: number; actions: number }
export interface Summary { count: number; average: number; median: number; engagement: number; best: Video | null; gap: number; last: number }

/** Accepts "/compare one two", with or without @ and links. */
export function parsePair(text: string): [string, string] | null {
  const parts = text.trim().split(/\s+/);
  const [a, b] = parts.map(parseHandle);
  return parts.length === 2 && a && b && a !== b ? [a, b] : null;
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

const middle = (sorted: number[]): number => {
  const m = sorted.length >> 1;
  return !sorted.length ? 0 : sorted.length % 2 ? sorted[m]! : (sorted[m - 1]! + sorted[m]!) / 2;
};

export function summarize(videos: Video[]): Summary {
  const v = [...videos].sort((a, b) => b.at - a.at);
  const views = v.map((x) => x.views).sort((a, b) => a - b);
  const total = views.reduce((a, b) => a + b, 0);
  // Medians, so that one old or viral video does not distort the picture.
  const gaps = v.slice(1).map((x, i) => (v[i]!.at - x.at) / 86_400).sort((a, b) => a - b);
  return {
    count: v.length,
    average: v.length ? Math.round(total / v.length) : 0,
    median: Math.round(middle(views)),
    engagement: total ? (v.reduce((a, x) => a + x.actions, 0) / total) * 100 : 0,
    best: v.reduce<Video | null>((m, x) => (!m || x.views > m.views ? x : m), null),
    gap: middle(gaps),
    last: v[0]?.at ?? 0,
  };
}

const TXT = {
  ar: {
    title: "تحليل", videos: (n: number) => `آخر ${n} فيديو`, average: "معدل المشاهدات", median: "المشاهدات المعتادة", engagement: "التفاعل",
    reach: (p: string) => `${p}% من عدد المتابعين`, best: "أقوى فيديو", watch: "🔥 شاهد أقوى فيديو", gap: "وتيرة النشر",
    every: (d: number) => (d < 1 ? "أكثر من فيديو باليوم" : `فيديو كل ${d.toFixed(d < 10 ? 1 : 0)} يوم`),
    tips: "نصائح", tipBest: (x: string) => `أقوى فيديو جاب ${x} ضعف المعتاد. جزء ثانٍ من نفس الفكرة يستحق التجربة.`,
    tipGap: "النشر متباعد. جرّب موعداً ثابتاً كل بضعة أيام وقارن النتيجة.",
    tipLow: "التفاعل منخفض. اسأل سؤالاً واضحاً في الفيديو ليرد الناس عليه.",
    tipOk: "الأداء متقارب بين الفيديوهات. جرّب فكرة أو بداية مختلفة لترى ما يكسر المعدل.",
    none: "لا توجد فيديوهات عامة لتحليلها في هذا الحساب.", note: "محسوب من فيديوهات الحساب العامة الأخيرة.",
    locked: "🔒 <b>هذه الميزة للمشتركين</b>", tasted: "🔒 <b>استخدمت التحليل المجاني</b>",
    askPair: (h: string) => `⚔️ <b>مقارنة حسابين</b>\n\nأرسل الأمر مع اليوزرين:\n<code>/compare ${h} username</code>`,
    versus: "مقارنة", followers: "المتابعون", failed: "تعذر جلب المعلومات الآن، ولم تُحسب عليك المحاولة. حاول بعد قليل.",
    missing: "لم أجد أحد الحسابات. تأكد من اليوزر.", analyze: "📊 حلّل", compare: "⚔️ قارنه بحساب ثانٍ", home: "🏠 القائمة", left: (n: number) => `المتبقي لك: ${n}`,
  },
  en: {
    title: "Analysis of", videos: (n: number) => `Last ${n} videos`, average: "Average views", median: "Typical views", engagement: "Engagement",
    reach: (p: string) => `${p}% of follower count`, best: "Top video", watch: "🔥 Watch top video", gap: "Posting pace",
    every: (d: number) => (d < 1 ? "more than one a day" : `one every ${d.toFixed(d < 10 ? 1 : 0)} days`),
    tips: "Tips", tipBest: (x: string) => `The top video got ${x} times the usual views. A second part of that idea is worth trying.`,
    tipGap: "Posts are far apart. Try a fixed schedule every few days and compare.",
    tipLow: "Engagement is low. Ask one clear question in the video so people reply.",
    tipOk: "Videos perform alike. Try a different idea or opening to see what breaks the average.",
    none: "This account has no public videos to analyse.", note: "Based on the account's recent public videos.",
    locked: "🔒 <b>This feature is for subscribers</b>", tasted: "🔒 <b>You have used your free analysis</b>",
    askPair: (h: string) => `⚔️ <b>Compare two accounts</b>\n\nSend the command with both usernames:\n<code>/compare ${h} username</code>`,
    versus: "Comparison", followers: "Followers", failed: "I could not get the details right now, and this try was not counted. Please try again shortly.",
    missing: "I could not find one of the accounts. Please check the username.", analyze: "📊 Analyse", compare: "⚔️ Compare with another", home: "🏠 Menu", left: (n: number) => `Uses left: ${n}`,
  },
} satisfies Record<Lang, unknown>;

export const askPair = (lang: Lang, handle = "username1"): OutMessage => ({
  text: TXT[lang].askPair(escapeHtml(handle)), keyboard: [[{ text: TXT[lang].home, callback_data: "m:home" }]],
});

type Loaded = { followers: number; summary: Summary };

/** At most two credits per account; repeats within hours are free. */
async function load(handle: string, key: string, store: Store, now: number): Promise<Loaded | "missing" | "failed"> {
  const cached = await store.cached<Loaded>(`insight:${handle}`, now);
  if (cached) return cached;
  let followers = (await store.cached<Profile>(handle, now))?.followers;
  if (followers === undefined) {
    const p = await fetchProfile(key, handle, false);
    if (!p.ok) return p.error === "missing" ? "missing" : "failed";
    followers = p.profile.followers;
  }
  const { status, data } = await call("v3/tiktok/profile/videos", handle, key, "&trim=true");
  await store.set("credits", String(creditsLeft(data) ?? (await store.get("credits")) ?? ""));
  if (status !== 200 || !data?.success) return "failed";
  const videos = ((data.aweme_list ?? []) as any[]).map((x): Video => {
    const s = x?.statistics ?? {};
    return { id: String(x?.aweme_id ?? ""), at: num(x?.create_time), views: num(s.play_count), actions: num(s.digg_count) + num(s.comment_count) + num(s.share_count) };
  }).filter((x) => /^\d+$/.test(x.id) && x.at > 0);
  const out = { followers, summary: summarize(videos) };
  await store.cache(`insight:${handle}`, out, now);
  return out;
}

const n = (x: number) => x.toLocaleString("en-US");
const pct = (x: number) => x.toFixed(x < 10 ? 1 : 0);

export function renderAnalysis(handle: string, d: Loaded, lang: Lang, left: number | null): OutMessage {
  const t = TXT[lang];
  const s = d.summary;
  const end: Keyboard = [[{ text: t.compare, callback_data: `x:cmp:${handle}` }], [{ text: t.home, callback_data: "m:home" }]];
  if (!s.best) return { text: `📊 <b>${t.title}</b> @${escapeHtml(handle)}\n\n${t.none}`, keyboard: end };
  const ratio = s.median ? s.best.views / s.median : 0;
  const tips = [
    ...(s.count > 2 && ratio >= 2 ? [t.tipBest(ratio.toFixed(1))] : []),
    ...(s.gap > 7 ? [t.tipGap] : []),
    ...(s.engagement < 3 ? [t.tipLow] : []),
  ];
  return {
    text: [
      `📊 <b>${t.title}</b> @${escapeHtml(handle)}`,
      `<i>${t.videos(s.count)}</i>`,
      "",
      `👁️ ${t.average}: <b>${n(s.average)}</b>`,
      `🎯 ${t.median}: <b>${n(s.median)}</b>${d.followers ? ` (${t.reach(pct((s.median / d.followers) * 100))})` : ""}`,
      `💬 ${t.engagement}: <b>${pct(s.engagement)}%</b>`,
      ...(s.gap ? [`🗓️ ${t.gap}: <b>${t.every(s.gap)}</b>`] : []),
      `🔥 ${t.best}: <b>${n(s.best.views)}</b>`,
      "",
      `💡 <b>${t.tips}</b>`,
      `<blockquote>${(tips.length ? tips : [t.tipOk]).join("\n\n")}</blockquote>`,
      `<i>${t.note}${left === null ? "" : ` ${t.left(left)}`}</i>`,
    ].join("\n"),
    keyboard: [[{ text: t.watch, url: `https://www.tiktok.com/@${handle}/video/${s.best.id}` }], ...end],
  };
}

export function renderComparison(a: string, x: Loaded, b: string, y: Loaded, lang: Lang, left: number | null): OutMessage {
  const t = TXT[lang];
  const block = (label: string, p: number, q: number, show: (v: number) => string) =>
    [`<b>${label}</b>`, `${p > q ? "🏆" : "▫️"} @${escapeHtml(a)}: ${show(p)}`, `${q > p ? "🏆" : "▫️"} @${escapeHtml(b)}: ${show(q)}`, ""];
  return {
    text: [
      `⚔️ <b>${t.versus}</b>`, "",
      ...block(`👥 ${t.followers}`, x.followers, y.followers, n),
      ...block(`🎯 ${t.median}`, x.summary.median, y.summary.median, n),
      ...block(`💬 ${t.engagement}`, x.summary.engagement, y.summary.engagement, (v) => `${pct(v)}%`),
      ...block(`🔥 ${t.best}`, x.summary.best?.views ?? 0, y.summary.best?.views ?? 0, n),
      `<i>${t.note}${left === null ? "" : ` ${t.left(left)}`}</i>`,
    ].join("\n"),
    keyboard: [[a, b].map((h) => ({ text: `${t.analyze} @${h}`, callback_data: `x:an:${h}` })), [{ text: t.home, callback_data: "m:home" }]],
  };
}

/** Subscribers use their monthly allowance; everyone else gets one free analysis. */
export async function runInsight(
  req: Insight, userId: number, unlimited: boolean, env: Env, store: Store, tg: Telegram, lang: Lang, now: number,
): Promise<{ out: OutMessage; code?: string }> {
  const t = TXT[lang];
  const plain = (text: string): OutMessage => ({ text, keyboard: [[{ text: t.home, callback_data: "m:home" }]] });
  const key = env.SCRAPECREATORS_KEY?.trim();
  if (!key) return { out: plain(t.failed), code: "lookup_disabled" };

  let left: number | null = null;
  const taken: string[] = [];
  const giveBack = async () => { for (const s of taken) await store.refund(userId, s); };
  if (!unlimited) {
    const sub = await store.subscription(userId, now);
    if (sub) {
      const a = allowance(sub, env);
      for (let i = 0; i < (req.kind === "compare" ? 2 : 1); i++) {
        const used = await store.take(userId, a.scope, a.day, a.max);
        if (used === null) {
          await giveBack();
          return { out: await limitReached(sub, env, tg, lang) };
        }
        taken.push(a.scope);
        left = a.max - used;
      }
    } else {
      if (req.kind === "compare") return { out: await offer(t.locked, env, tg, lang) };
      if ((await store.take(userId, "analysis", FOREVER, plan(env).analyses)) === null) return { out: await offer(t.tasted, env, tg, lang) };
      taken.push("analysis");
    }
  }
  const handles = req.kind === "compare" ? req.handles : [req.handle];
  const found: Loaded[] = [];
  for (const h of handles) {
    const r = await load(h, key, store, now);
    if (typeof r === "string") {
      if (r === "failed") await giveBack(); // Unknown accounts are charged by the provider.
      return r === "failed" ? { out: plain(t.failed), code: "insight_failed" } : { out: plain(t.missing) };
    }
    found.push(r);
  }
  return {
    out: req.kind === "compare"
      ? renderComparison(req.handles[0], found[0]!, req.handles[1], found[1]!, lang, left)
      : renderAnalysis(req.handle, found[0]!, lang, left),
  };
}
