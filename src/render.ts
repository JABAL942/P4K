import { WEIGHTS, analyze, growth, score, sponsorship, type Analysis, type Part, type Snapshot, type Video } from "./analytics";
import type { Config } from "./config";
import { postUrl, type PeopleList, type Person, type Post, type Profile } from "./provider";
import { ltr, tr, type Key } from "./text";
import type { Button, Keyboard, OutMessage, Service, UiLang } from "./types";
import { cleanText, escapeHtml, redactPersonal } from "./validate";

const DAY = 86_400_000;
export interface Loaded { profile: Profile; videos: Video[]; snaps: Snapshot[] }

export const int = (x: number) => Math.round(x).toLocaleString("en-US");
const pct = (x: number) => (Math.abs(x) < 10 ? x.toFixed(1) : x.toFixed(0));
const signed = (x: number) => ltr(`${x > 0 ? "+" : ""}${pct(x)}%`);
export const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const at = (h: string) => `@${escapeHtml(h)}`;
const cut = (v: string, max: number) => [...v].slice(0, max).join("");
const flag = (code: string) => String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));
const bar = (v: number) => "▰".repeat(Math.round(v / 10)).padEnd(10, "▱");
const row = (label: string, value: string) => `${label}: <b>${value}</b>`;

export const homeRow = (ui: UiLang): Button[] => [{ text: tr(ui, "home"), callback_data: "m:home" }];
export const run = (ui: UiLang, svc: Service, ...h: string[]): Button => ({ text: tr(ui, svc as Key), callback_data: `r:${svc}:${h.join(":")}` });
const watchButton = (ui: UiLang, h: string): Button => ({ text: tr(ui, "watchThis"), callback_data: `r:watch:${h}` });
export const plain = (ui: UiLang, text: string, rows: Keyboard = []): OutMessage => ({ text, keyboard: [...rows, homeRow(ui)] });

function named(kind: "region" | "language", code: string, ui: UiLang): string {
  try {
    return new Intl.DisplayNames([ui], { type: kind }).of(code) ?? code;
  } catch {
    return code;
  }
}

function span(months: number, ui: UiLang): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (ui !== "ar") {
    const [year, month] = ui === "fr" ? ["an", "mois"] : ["year", "month"];
    const s = (n: number, w: string) => (n ? `${n} ${w}${n > 1 && w !== "mois" ? "s" : ""}` : "");
    return [s(y, year!), s(m, month!)].filter(Boolean).join(" ");
  }
  return [
    y === 0 ? "" : y === 1 ? "سنة" : y === 2 ? "سنتان" : y <= 10 ? `${y} سنوات` : `${y} سنة`,
    m === 0 ? "" : m === 1 ? "شهر" : m === 2 ? "شهران" : m <= 10 ? `${m} أشهر` : `${m} شهراً`,
  ].filter(Boolean).join(" و");
}

/** Fits a photo caption: Telegram allows 1024 visible characters. */
export function profileCard(p: Profile, region: string, ui: UiLang, now: number, foot: string, lists = false): OutMessage {
  const none = tr(ui, "unknown");
  const months = Math.floor((now - p.created * 1000) / DAY / 30.44);
  const bio = cut(redactPersonal(cleanText(p.bio), tr(ui, "hidden")), 140);
  const n = (x: number, k: Key) => `<b>${int(x)}</b> ${tr(ui, k)}`;
  const changed = (sec: number) => (sec ? day(sec * 1000) : tr(ui, "noChange"));
  return {
    ...(p.avatar ? { photo: p.avatar } : {}),
    text: [
      `<b>${escapeHtml(cut(cleanText(p.name), 60) || p.handle)}</b>${p.verified ? " ✔️" : ""}${p.private ? " 🔒" : ""}`,
      `<code>${at(p.handle)}</code>`,
      "",
      `${tr(ui, "region")}: <b>${region ? `${escapeHtml(named("region", region, ui))} ${flag(region)}` : none}</b>`,
      `🎂 ${tr(ui, "ageLabel")}: <b>${!p.created ? none : months < 3 ? tr(ui, "fresh") : span(months, ui)}</b>`,
      "",
      `👥 ${n(p.followers, "followers")}`,
      `❤️ ${n(p.likes, "likes")}`,
      `🎬 ${n(p.videos, "videos")}`,
      ...(bio ? ["", `<blockquote>${escapeHtml(bio)}</blockquote>`] : []),
      `<blockquote expandable>📅 <b>${tr(ui, "details")}</b>`,
      `${tr(ui, "created")}: ${p.created ? day(p.created * 1000) : none}`,
      `${tr(ui, "handleChanged")}: ${changed(p.handleChanged)}`,
      `${tr(ui, "nameChanged")}: ${changed(p.nameChanged)}`,
      `${tr(ui, "following")}: ${int(p.following)}`,
      `${tr(ui, "language")}: ${p.language ? escapeHtml(named("language", p.language, ui)) : none}`,
      `${tr(ui, "id")}: <code>${escapeHtml(p.id)}</code>`,
      `${tr(ui, "regionNote")}</blockquote>`,
      foot,
    ].join("\n"),
    keyboard: [
      [{ ...run(ui, "advanced", p.handle), style: "primary" }, run(ui, "score", p.handle)],
      [{ text: tr(ui, "compare"), callback_data: `x:cmp:${p.handle}` }, run(ui, "value", p.handle)],
      ...(lists ? [(["followers", "following"] as const).map((k): Button => ({ text: tr(ui, `${k}List`), callback_data: `r:${k}:${p.handle}` }))] : []),
      [watchButton(ui, p.handle), { text: tr(ui, "openAccount"), url: `https://www.tiktok.com/@${p.handle}` }],
      [{ text: tr(ui, "copyId"), copy_text: { text: p.id } }, ...homeRow(ui)],
    ],
  };
}

const sample = (a: Analysis, ui: UiLang) => `<i>${tr(ui, "sample", a.sample, day(a.from * 1000), day(a.to * 1000))}</i>`;
const pace = (a: Analysis, ui: UiLang) => (a.gap <= 1 ? tr(ui, "daily") : tr(ui, "every", a.gap.toFixed(a.gap < 10 ? 1 : 0)));

function engagementLines(a: Analysis, ui: UiLang): string[] {
  return [
    row(`❤️ ${tr(ui, "avgLikes")}`, int(a.avgLikes)), row(`💬 ${tr(ui, "avgComments")}`, int(a.avgComments)), row(`🔁 ${tr(ui, "avgShares")}`, int(a.avgShares)),
    row(`📌 ${tr(ui, "erViews")}`, `${pct(a.engagementByViews)}%`),
    row(`📌 ${tr(ui, "erFollowers")}`, a.engagementByFollowers === null ? tr(ui, "unknown") : `${pct(a.engagementByFollowers)}%`),
  ];
}

function advancedLines(d: Loaded, a: Analysis, ui: UiLang): string[] {
  const g = growth(d.snaps);
  const ratio = a.medianViews ? a.top[0]!.views / a.medianViews : 0;
  const tips = [
    ...(ratio >= 2 ? [tr(ui, "tipBest", ratio.toFixed(1))] : []),
    ...(a.gap > 7 ? [tr(ui, "tipGap")] : []),
    ...(a.engagementByViews < 3 ? [tr(ui, "tipLow")] : []),
    ...(a.trend !== null && a.trend <= -20 ? [tr(ui, "tipDown")] : []),
  ];
  const block = a.bestBlock;
  return [
    row(`👁 ${tr(ui, "avgViews")}`, int(a.avgViews)), row(`🎯 ${tr(ui, "medViews")}`, int(a.medianViews)),
    ...engagementLines(a, ui),
    row(`🗓 ${tr(ui, "pace")}`, pace(a, ui)), row(`📏 ${tr(ui, "regular")}`, `${Math.round(a.regularity)}%`),
    ...(a.trend === null ? [] : [row(`📈 ${tr(ui, "trend")}`, signed(a.trend))]),
    ...(g ? [row(`👥 ${tr(ui, "pGrowth")}`, `${signed(g.percent)} · ${g.days} ${tr(ui, "dayWord")}`)] : []),
    ...(block === null ? [] : [row(`🕘 ${tr(ui, "bestTime")}`, ltr(`${String(block * 6).padStart(2, "0")}:00–${String(block * 6 + 6).padStart(2, "0")}:00 UTC`))]),
    "",
    `🔥 <b>${tr(ui, "top")}</b>`,
    ...a.top.map((v, i) => `${i + 1}. <a href="https://www.tiktok.com/@${d.profile.handle}/video/${v.id}">${int(v.views)} ${tr(ui, "views")}</a> · ${day(v.at * 1000)}`),
    "",
    `💡 <b>${tr(ui, "tips")}</b>`,
    `<blockquote>${(tips.length ? tips : [tr(ui, "tipOk")]).join("\n\n")}</blockquote>`,
    `<i>${tr(ui, "audienceNote")}</i>`,
  ];
}

const PART: Record<Part, Key> = { engagement: "pEngagement", growth: "pGrowth", consistency: "pConsistency", video: "pVideo", audience: "pAudience" };

function scoreLines(d: Loaded, a: Analysis, ui: UiLang): string[] {
  const s = score(a, d.profile.followers, d.snaps);
  return [
    `🏆 <b>${s.total === null ? tr(ui, "unknown") : ltr(`${s.total} / 100`)}</b>`,
    ...(s.total === null ? [] : [bar(s.total)]),
    "",
    ...(Object.keys(WEIGHTS) as Part[]).map((k) => {
      const v = s.parts[k];
      return `${v === null ? "▫️" : "🔹"} ${tr(ui, PART[k])} (${WEIGHTS[k]}%): <b>${v === null ? tr(ui, "unknown") : Math.round(v)}</b>`;
    }),
    "",
    `<i>${tr(ui, "coverage", s.coverage)}${s.parts.growth === null ? ` ${tr(ui, "growthHint")}` : ""}</i>`,
  ];
}

function valueLines(a: Analysis, cfg: Config, ui: UiLang): string[] {
  const v = sponsorship(a, cfg.cpm);
  return [
    `💰 <b>${tr(ui, "perVideo")}</b>`,
    row(tr(ui, "low"), `$${int(v.low)}`), row(tr(ui, "mid"), `$${int(v.mid)}`), row(tr(ui, "high"), `$${int(v.high)}`),
    row(tr(ui, "confidence"), tr(ui, ({ low: "confLow", medium: "confMid", high: "confHigh" } as const)[v.confidence])),
    "",
    `<i>${tr(ui, "valueNote", cfg.cpm.low, cfg.cpm.mid, cfg.cpm.high, v.factor.toFixed(2))}</i>`,
  ];
}

function compareLines(x: Loaded, a: Analysis, y: Loaded, b: Analysis, ui: UiLang): string[] {
  const s = [score(a, x.profile.followers, x.snaps), score(b, y.profile.followers, y.snaps)];
  const g = [growth(x.snaps), growth(y.snaps)];
  const wins: [string[], string[]] = [[], []];
  const line = (icon: string, k: Key, p: number | null, q: number | null, show: (v: number) => string, lowWins = false): string[] => {
    const [l, r] = lowWins ? [q, p] : [p, q];
    const won = p === null || q === null || p === q ? null : l! > r! ? 0 : 1;
    if (won !== null) wins[won].push(tr(ui, k));
    const cell = (h: string, v: number | null, i: number) => `${won === i ? "🏆" : "▫️"} ${at(h)}: ${v === null ? tr(ui, "unknown") : show(v)}`;
    return [`<b>${`${icon} ${tr(ui, k)}`.trim()}</b>`, cell(x.profile.handle, p, 0), cell(y.profile.handle, q, 1)];
  };
  const body = [
    ...line("👥", "followersTitle", x.profile.followers, y.profile.followers, int),
    ...line("👁", "avgViews", a.avgViews, b.avgViews, int),
    ...line("🎯", "medViews", a.medianViews, b.medianViews, int),
    ...line("💬", "erViews", a.engagementByViews, b.engagementByViews, (v) => `${pct(v)}%`),
    ...line("🗓", "pace", a.gap, b.gap, (v) => pace({ ...a, gap: v }, ui), true),
    ...line("📈", "trend", a.trend, b.trend, signed),
    ...line("🌱", "pGrowth", g[0]?.percent ?? null, g[1]?.percent ?? null, signed),
    ...line("", "score", s[0]!.total, s[1]!.total, String),
  ];
  const why = [x, y].flatMap((d, i) => (wins[i]!.length ? [tr(ui, "leads", escapeHtml(d.profile.handle), wins[i]!.join("، ").replaceAll("، ", ui === "ar" ? "، " : ", "))] : []));
  return [...body, "", `📌 <b>${tr(ui, "why")}</b>`, `<blockquote>${(why.length ? why : [tr(ui, "tie")]).join("\n")}</blockquote>`];
}

export type ReportService = "advanced" | "engagement" | "score" | "value" | "compare" | "bundle";
export interface Short { handle: string; count: number }

/** The report, or the account that has too few videos for an honest one. */
export function renderReport(svc: ReportService, data: Loaded[], cfg: Config, ui: UiLang, foot: string): OutMessage | Short {
  const done = data.map((d) => analyze(d.videos, d.profile.followers));
  const lacking = done.findIndex((a) => !a);
  if (lacking >= 0) return { handle: data[lacking]!.profile.handle, count: data[lacking]!.videos.length };
  const [d, e] = data;
  const [a, b] = done as Analysis[];
  const h = d!.profile.handle;
  const body: Record<ReportService, () => string[]> = {
    advanced: () => advancedLines(d!, a!, ui),
    engagement: () => engagementLines(a!, ui),
    score: () => scoreLines(d!, a!, ui),
    value: () => valueLines(a!, cfg, ui),
    compare: () => compareLines(d!, a!, e!, b!, ui),
    bundle: () => [...advancedLines(d!, a!, ui), "", ...scoreLines(d!, a!, ui), "", ...valueLines(a!, cfg, ui)],
  };
  const next: Button[][] = svc === "compare"
    ? [[d!, e!].map((x) => ({ text: `📊 @${x.profile.handle}`, callback_data: `r:advanced:${x.profile.handle}` }))]
    : [(["advanced", "score", "value"] as const).filter((x) => x !== svc && svc !== "bundle").map((x) => run(ui, x, h)), [watchButton(ui, h), { text: tr(ui, "compare"), callback_data: `x:cmp:${h}` }]];
  return {
    text: [
      `💎 <b>VITO INTEL</b> · ${tr(ui, svc)}`,
      data.map((x) => `<b>${at(x.profile.handle)}</b>`).join(" ⚔️ "),
      ...(svc === "compare" ? [] : [sample(a!, ui)]),
      "",
      ...body[svc](),
      "",
      `<i>${tr(ui, "basis")}</i>`,
      foot,
    ].filter((x, i, all) => x || all[i - 1]).join("\n").trim(),
    keyboard: [...next.filter((r) => r.length), homeRow(ui)],
  };
}

export function renderGrowth(handle: string, snaps: Snapshot[], ui: UiLang, since: number | null): OutMessage {
  const g = growth(snaps);
  const head = `${tr(ui, "growth")} · <b>${at(handle)}</b>\n\n`;
  if (!g) return since === null ? plain(ui, head + tr(ui, "growthNone"), [[watchButton(ui, handle)]]) : plain(ui, head + tr(ui, "growthStarted", day(since * DAY)));
  const recent = snaps.slice(-10);
  const lo = Math.min(...recent.map((s) => s.followers));
  const hi = Math.max(...recent.map((s) => s.followers));
  const chart = recent.map((s) => `${day(s.day * DAY).slice(5)} ${"█".repeat(1 + Math.round(hi > lo ? ((s.followers - lo) / (hi - lo)) * 9 : 0)).padEnd(10)} ${int(s.followers)}`);
  return plain(ui, `${head}${tr(ui, "growthFrom", g.days)}\n👥 ${ltr(`${int(g.from)} → <b>${int(g.to)}</b>`)} (${signed(g.percent)})\n\n<pre>\u200E${chart.join("\n\u200E")}</pre>`);
}

/** Just the answer to "which country?", for the menu's region button. */
export function regionCard(p: Profile, region: string, ui: UiLang, foot: string): OutMessage {
  return {
    text: [
      `<code>${at(p.handle)}</code>`, "",
      `${tr(ui, "region")}: <b>${region ? `${escapeHtml(named("region", region, ui))} ${flag(region)}` : tr(ui, "unknown")}</b>`, "",
      `<i>${tr(ui, "regionNote")}</i>`, foot,
    ].join("\n"),
    keyboard: [[run(ui, "scan", p.handle)], homeRow(ui)],
  };
}

/** Telegram loads files of up to 20 MB from an address. */
const REMOTE_MAX = 20_000_000;

/** The post with its files, or only its music. */
export function postCard(p: Post, ui: UiLang, foot: string, music = false): OutMessage {
  const about = cut(redactPersonal(cleanText(p.text), tr(ui, "hidden")), 300);
  const text = music
    ? `🎵 <b>${escapeHtml(cut(cleanText(p.musicTitle), 100))}</b>\n\n<i>${tr(ui, "rights")}</i>\n${foot}`
    : [
        `<b>${ltr(at(p.handle))}</b> · ${day(p.at * 1000)}`,
        ...(about ? [`<blockquote>${escapeHtml(about)}</blockquote>`] : []),
        `👁 <b>${int(p.views)}</b> ${tr(ui, "views")}`,
        `❤️ <b>${int(p.likes)}</b> · 💬 <b>${int(p.comments)}</b> · 🔁 <b>${int(p.shares)}</b> · 🔖 <b>${int(p.saves)}</b>`,
        ...(p.photos.length ? [`🖼 ${p.photos.length}`] : p.seconds ? [`⏱ ${ltr(`${Math.floor(p.seconds / 60)}:${String(p.seconds % 60).padStart(2, "0")}`)}`] : []),
        "", `<i>${tr(ui, "rights")}</i>`, foot,
      ].join("\n");
  const keyboard: Keyboard = [
    [...(p.music && !music ? [{ text: tr(ui, "music"), callback_data: `d:music:${p.handle}:${p.id}` }] : []), run(ui, "scan", p.handle)],
    [{ text: tr(ui, "openPost"), url: postUrl(p.handle, p.id) }, ...homeRow(ui)],
  ];
  const urls = music ? [p.music] : p.photos.length ? p.photos : [p.video];
  const known = urls.filter(Boolean);
  const link: Button[] = known.length ? [{ text: tr(ui, "openFile"), url: known[0]! }] : [];
  const fallback = { text: `${text}\n\n${tr(ui, known.length ? "fileLink" : "noFile")}`, keyboard: link.length ? [link, ...keyboard] : keyboard };
  if (!known.length || (!music && !p.photos.length && p.bytes > REMOTE_MAX)) return fallback;
  return { text, keyboard, media: { kind: music ? "audio" : p.photos.length ? "photos" : "video", urls: known, fallback } };
}

const personLine = (p: Person) => `<a href="https://www.tiktok.com/@${p.handle}">${ltr(at(p.handle))}</a>${p.verified ? " ✔️" : ""} · 👥 ${int(p.followers)}`;

export function listCard(kind: "followers" | "following", handle: string, l: PeopleList, ui: UiLang, foot: string): OutMessage {
  const title = tr(ui, kind === "followers" ? "followersList" : "followingList");
  return plain(ui, [
    `${title} · <b>${ltr(at(handle))}</b>`, `<i>${tr(ui, "listNote", l.people.length, int(l.total))}</i>`, "",
    ...(l.people.length ? l.people.map(personLine) : [tr(ui, "listEmpty")]), "", foot,
  ].join("\n"), [[run(ui, "scan", handle)]]);
}

export function searchCard(query: string, found: Person[], ui: UiLang, foot: string): OutMessage {
  return plain(ui, [
    `${tr(ui, "search")} · <b>${escapeHtml(query)}</b>`, "", ...(found.length ? found.map(personLine) : [tr(ui, "searchNone")]), "", foot,
  ].join("\n"), found.map((p) => [{ text: `🔍 @${p.handle}`, callback_data: `r:scan:${p.handle}` }]));
}

export const viewButton = (ui: UiLang, k: Key): Button => ({ text: tr(ui, k), callback_data: `v:${k}` });

/** Everything that studies an account, behind one button of the main menu. */
export function analysisPage(ui: UiLang): OutMessage {
  const v = (k: Key) => viewButton(ui, k);
  return plain(ui, tr(ui, "analysisText"), [
    [v("advanced"), v("score")],
    [v("compare"), v("value")],
    [v("growth"), v("watch")],
    [v("region")],
  ]);
}

export function menuKeyboard(ui: UiLang, resume?: string): Keyboard {
  const v = (k: Key) => viewButton(ui, k);
  return [
    ...(resume ? [[{ text: tr(ui, "resume"), callback_data: `s:${resume}:resume`, style: "success" } as Button]] : []),
    [{ ...v("scan"), style: "primary" }],
    [v("download"), v("search")],
    [v("analysis")],
    [{ ...v("plans"), style: "success" }, v("account")],
    [v("settings")],
  ];
}
