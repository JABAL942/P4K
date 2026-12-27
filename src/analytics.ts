/** Pure calculations. Every formula and assumption is documented in docs/METHODOLOGY.md. */
export interface Video { id: string; at: number; views: number; likes: number; comments: number; shares: number }
export interface Snapshot { day: number; followers: number; likes: number; videos: number }

export const MIN_SAMPLE = 5;

export interface Analysis {
  sample: number; from: number; to: number;
  avgViews: number; medianViews: number; avgLikes: number; avgComments: number; avgShares: number;
  /** Percent. */
  engagementByViews: number; engagementByFollowers: number | null;
  /** Median days between posts. */
  gap: number;
  /** 0 irregular to 100 perfectly regular. */
  regularity: number;
  top: Video[];
  /** Change of the typical views, newer half against older half, in percent. */
  trend: number | null;
  /** Six-hour UTC block (0-3) with the best typical views, when the sample supports it. */
  bestBlock: number | null;
}

export const median = (values: number[]): number => {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return !s.length ? 0 : s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** Null when there are too few videos to say anything honest. */
export function analyze(videos: Video[], followers: number): Analysis | null {
  const v = [...videos].sort((a, b) => b.at - a.at);
  if (v.length < MIN_SAMPLE) return null;
  const views = v.map((x) => x.views);
  const actions = v.map((x) => x.likes + x.comments + x.shares);
  const total = views.reduce((a, b) => a + b, 0);
  if (!total) return null;
  // Medians, so that one old or viral video does not distort the picture.
  const gaps = v.slice(1).map((x, i) => (v[i]!.at - x.at) / 86_400);
  const gap = median(gaps);
  const spread = median(gaps.map((g) => Math.abs(g - gap)));
  const half = v.length >> 1;
  const older = median(views.slice(-half));
  const blocks = [0, 1, 2, 3].map((b) => v.filter((x) => Math.floor(new Date(x.at * 1000).getUTCHours() / 6) === b).map((x) => x.views));
  const usable = blocks.map((x, i) => ({ i, n: x.length, m: median(x) })).filter((x) => x.n >= 3).sort((a, b) => b.m - a.m);
  return {
    sample: v.length, from: v.at(-1)!.at, to: v[0]!.at,
    avgViews: mean(views), medianViews: median(views), avgLikes: mean(v.map((x) => x.likes)),
    avgComments: mean(v.map((x) => x.comments)), avgShares: mean(v.map((x) => x.shares)),
    engagementByViews: (actions.reduce((a, b) => a + b, 0) / total) * 100,
    engagementByFollowers: followers ? (mean(actions) / followers) * 100 : null,
    gap, regularity: gap ? Math.max(0, 100 * (1 - spread / gap)) : 100,
    top: [...v].sort((a, b) => b.views - a.views).slice(0, 3),
    trend: v.length >= 8 && older ? (median(views.slice(0, half)) / older - 1) * 100 : null,
    bestBlock: v.length >= 12 && usable.length >= 2 ? usable[0]!.i : null,
  };
}

/** Follower change across our own snapshots, never reconstructed for earlier dates. */
export function growth(s: Snapshot[]): { days: number; from: number; to: number; percent: number } | null {
  const a = s[0];
  const b = s.at(-1);
  if (!a || !b || b.day <= a.day || !a.followers) return null;
  return { days: b.day - a.day, from: a.followers, to: b.followers, percent: (b.followers / a.followers - 1) * 100 };
}

const scale = (x: number, zero: number, full: number) => Math.max(0, Math.min(100, ((x - zero) / (full - zero)) * 100));
export type Part = "engagement" | "growth" | "consistency" | "video" | "audience";
export const WEIGHTS: Record<Part, number> = { engagement: 30, growth: 25, consistency: 15, video: 20, audience: 10 };
export interface Score { total: number | null; coverage: number; parts: Record<Part, number | null> }

/**
 * Missing parts are left out and the rest re-weighted; below 60% coverage there
 * is no score. Audience quality has no licensed source, so it is always missing.
 */
export function score(a: Analysis | null, followers: number, snaps: Snapshot[]): Score {
  const g = growth(snaps);
  const parts: Score["parts"] = {
    engagement: a ? scale(a.engagementByViews, 0, 10) : null,
    growth: g && g.days >= 7 ? scale((g.percent / g.days) * 30, 0, 10) : null,
    consistency: a ? scale(a.gap, 21, 2) * 0.6 + a.regularity * 0.4 : null,
    video: a && followers ? scale((a.medianViews / followers) * 100, 0, 30) : null,
    audience: null,
  };
  let sum = 0;
  let coverage = 0;
  for (const k of Object.keys(WEIGHTS) as Part[]) {
    if (parts[k] === null) continue;
    sum += parts[k]! * WEIGHTS[k];
    coverage += WEIGHTS[k];
  }
  return { total: coverage >= 60 ? Math.round(sum / coverage) : null, coverage, parts };
}

/** Assumed price per 1,000 views times typical views, nudged by engagement. */
export function sponsorship(a: Analysis, cpm: { low: number; mid: number; high: number }) {
  const factor = Math.max(0.6, Math.min(1.6, a.engagementByViews / 5));
  const usd = (c: number) => Math.round((a.medianViews / 1000) * c * factor);
  return {
    low: usd(cpm.low), mid: usd(cpm.mid), high: usd(cpm.high), factor,
    confidence: a.sample >= 20 && a.regularity >= 50 ? "high" : a.sample >= 10 ? "medium" : "low",
  } as const;
}
