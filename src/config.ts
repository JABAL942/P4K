/** Business settings. Defaults live here; the owner's changes are stored in D1 under `settings`. */
export type PlanId = "free" | "pro" | "vip" | "business";
export const PLAN_IDS: PlanId[] = ["free", "pro", "vip", "business"];
export interface Plan { stars: number; scans: number; reports: number; watch: number; history: number; ai: number; pdf: number }

export type Product = "advanced" | "engagement" | "score" | "compare" | "value" | "monitor7" | "bundle";
export const PRODUCTS: Product[] = ["advanced", "engagement", "score", "compare", "value", "monitor7", "bundle"];
export type Flag = "analytics" | "score" | "compare" | "value" | "watch" | "referrals" | "products" | "ai" | "pdf" | "live" | "audience" | "similar" | "download" | "search" | "lists";

export interface Config {
  /** off: nothing is sold. test: only the owner can buy. live: open to everyone. */
  payments: "off" | "test" | "live";
  plans: Record<PlanId, Plan>;
  products: Record<Product, number>;
  flags: Record<Flag, boolean>;
  trial: number;
  usdPerStar: number;
  usdPerCredit: number;
  /** Fixed monthly hosting cost, for the profit estimate. */
  usdHosting: number;
  /** Assumed price brands pay per 1,000 views. Assumptions, not market data. */
  cpm: { low: number; mid: number; high: number };
  /** Accounts below this size cannot be monitored, which keeps private people out. */
  watchMinFollowers: number;
  referralMonthlyCap: number;
  dailyTargetStars: number;
  lowCredits: number;
}

export const DEFAULTS: Config = {
  payments: "off",
  plans: {
    free: { stars: 0, scans: 3, reports: 0, watch: 0, history: 0, ai: 0, pdf: 0 },
    pro: { stars: 399, scans: 30, reports: 15, watch: 3, history: 30, ai: 5, pdf: 2 },
    vip: { stars: 999, scans: 100, reports: 60, watch: 10, history: 90, ai: 20, pdf: 10 },
    business: { stars: 2499, scans: 200, reports: 200, watch: 30, history: 180, ai: 60, pdf: 30 },
  },
  products: { advanced: 99, engagement: 79, score: 99, compare: 149, value: 149, monitor7: 199, bundle: 349 },
  // The last five have no verified data source or need a paid host: see docs/CAPABILITIES.md.
  flags: {
    analytics: true, score: true, compare: true, value: true, watch: true, referrals: true, products: true,
    download: true, search: true, lists: true,
    ai: false, pdf: false, live: false, audience: false, similar: false,
  },
  trial: 1, usdPerStar: 0.013, usdPerCredit: 0.00188, usdHosting: 0, cpm: { low: 3, mid: 8, high: 15 },
  watchMinFollowers: 1000, referralMonthlyCap: 30, dailyTargetStars: 2000, lowCredits: 200,
};
/** Switches with nothing behind them yet cannot be turned on. */
const UNBUILT: Flag[] = ["ai", "pdf", "live", "audience", "similar"];

function merge(base: any, over: any): any {
  if (typeof base !== "object") return typeof over === typeof base ? over : base;
  return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, over && typeof over === "object" && k in over ? merge(v, over[k]) : v]));
}
export function readConfig(raw: string | null | undefined): Config {
  try {
    return merge(DEFAULTS, raw ? JSON.parse(raw) : {});
  } catch {
    return DEFAULTS;
  }
}

/** Applies "plans.pro.stars" = "450". Returns an error text, or the new settings. */
export function applySetting(c: Config, path: string, value: string): Config | string {
  const keys = path.split(".");
  const next = structuredClone(c) as any;
  let node = next;
  for (const k of keys.slice(0, -1)) {
    if (!Object.hasOwn(node, k) || typeof node[k] !== "object") return "unknown";
    node = node[k];
  }
  const last = keys.at(-1)!;
  if (!Object.hasOwn(node, last) || typeof node[last] === "object") return "unknown";
  if (path === "payments") {
    if (!["off", "test", "live"].includes(value)) return "value";
    node[last] = value;
  } else if (typeof node[last] === "boolean") {
    if (!["on", "off"].includes(value)) return "value";
    if (value === "on" && UNBUILT.includes(last as Flag)) return "unbuilt";
    node[last] = value === "on";
  } else {
    const n = Number(value);
    const fraction = /^(usd|cpm)/.test(path);
    if (value === "" || !Number.isFinite(n) || n < 0 || n > 1_000_000 || (!fraction && !Number.isInteger(n))) return "value";
    // Telegram accepts 1 to 10,000 Stars for a subscription.
    if ((/^plans\.(pro|vip|business)\.stars$/.test(path) || path.startsWith("products.")) && (n < 1 || n > 10_000)) return "value";
    node[last] = n;
  }
  return next;
}
