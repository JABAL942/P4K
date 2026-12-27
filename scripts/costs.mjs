// Unit economics from the real defaults in src/config.ts. Run: npm run costs
import { DEFAULTS as c, PLAN_IDS, PRODUCTS } from "../src/config.ts";

const usd = (n) => (n < 0 ? "-$" : "$") + Math.abs(n).toFixed(2);
const row = (...x) => console.log("| " + x.join(" | ") + " |");
const head = (...x) => {
  row(...x);
  row(...x.map(() => "---"));
};

// Provider credits, assuming nothing is served from the cache (worst case).
const SCAN = 2;
const REPORT = 2;
const WATCH = 30;
const credits = (p, use) => (p.scans * 30 * SCAN + p.reports * REPORT + p.watch * WATCH) * use;
// Assumption: share of the allowance an average subscriber uses.
const TYPICAL = 0.15;

console.log("### Plans, per subscriber and 30 days\n");
head("Plan", "Reward", "Cost, typical", "Margin, typical", "Cost, maximum", "Margin, maximum");
for (const id of PLAN_IDS.filter((x) => x !== "free")) {
  const p = c.plans[id];
  const income = p.stars * c.usdPerStar;
  const cost = (use) => credits(p, use) * c.usdPerCredit;
  const margin = (use) => usd(income - cost(use)) + " (" + (100 * (1 - cost(use) / income)).toFixed(0) + "%)";
  row(id.toUpperCase(), usd(income), usd(cost(TYPICAL)), margin(TYPICAL), usd(cost(1)), margin(1) + (cost(1) > income ? " LOSS" : ""));
}

console.log("\n### One-time purchases\n");
head("Product", "Stars", "Reward", "Data cost", "Margin");
for (const id of PRODUCTS) {
  const n = { compare: 4, monitor7: 8 }[id] ?? 2;
  const income = c.products[id] * c.usdPerStar;
  row(id, c.products[id], usd(income), usd(n * c.usdPerCredit), usd(income - n * c.usdPerCredit));
}

// Assumptions per monthly active user. Replace them with real numbers from /admin.
const A = { scans: 6, reports: 0.5, updates: 25, rows: 9, pro: 0.02, vip: 0.004, business: 0.001 };
console.log("\n### Monthly cost by active users\n");
head("Active users", "Credits", "Data", "Cloudflare", "Total cost", "Estimated rewards", "Estimated profit");
for (const users of [1000, 10_000, 50_000, 100_000]) {
  const paid = ["pro", "vip", "business"].map((id) => [c.plans[id], users * A[id]]);
  const n = users * (A.scans * SCAN + A.reports * REPORT) + paid.reduce((a, [p, k]) => a + k * credits(p, TYPICAL), 0);
  const requests = users * A.updates;
  const writes = requests * A.rows;
  // Workers Paid: $5 with 10M requests, 30M CPU ms and 50M D1 row writes included. 15 ms CPU per request assumed.
  const free = requests / 30 < 80_000 && writes / 30 < 80_000;
  const over = (used, included, price) => (Math.max(0, used - included) / 1e6) * price;
  const hosting = free ? 0 : 5 + over(requests, 10e6, 0.3) + over(requests * 15, 30e6, 0.02) + over(writes, 50e6, 1);
  const income = paid.reduce((a, [p, k]) => a + k * p.stars * c.usdPerStar, 0);
  const data = n * c.usdPerCredit;
  row(users.toLocaleString("en-US"), Math.round(n).toLocaleString("en-US"), usd(data), usd(hosting), usd(data + hosting), usd(income), usd(income - data - hosting));
}
