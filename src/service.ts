import { MIN_SAMPLE, type Snapshot } from "./analytics";
import { canPay, invoice, locked, plansView, productPayload, parsePayload } from "./billing";
import { PLAN_IDS, type Flag, type Product } from "./config";
import { FOREVER, type Ctx } from "./context";
import { postUrl, type Failure, type Profile } from "./provider";
import { day, listCard, plain, postCard, profileCard, regionCard, renderGrowth, renderReport, searchCard, type Loaded, type ReportService } from "./render";
import type { Payment } from "./storage";
import { tr, type Key } from "./text";
import type { OutMessage, Service } from "./types";
import { escapeHtml, hasPersonal } from "./validate";
import { startWatch, watchProblem } from "./watch";

const DAY = 86_400_000;
/** Data requests per person and day that nobody paid for: failed reports and checks before a purchase. */
const UNPAID_MAX = 10;

const FLAG: Record<Product, Flag> = {
  advanced: "analytics", engagement: "analytics", bundle: "analytics", score: "score", compare: "compare", value: "value", monitor7: "watch",
};
const INCLUDES: Record<Product, Key> = {
  advanced: "incAdvanced", engagement: "incEngagement", score: "incScore", compare: "incCompare", value: "incValue", monitor7: "incMonitor7", bundle: "incBundle",
};
const costOf = (svc: ReportService) => (svc === "compare" || svc === "bundle" ? 2 : 1);

const problem = (c: Ctx, e: Failure): OutMessage => {
  if (e === "failed") c.stats.push("errors", `err:provider_${c.provider.problem || "failed"}`);
  return plain(c.ui, tr(c.ui, e === "missing" ? "missing" : "busy"));
};

// Opening the same thing again on the same day is not counted twice.
const seenScope = (c: Ctx, svc: string, handles: string[]) => `seen:${Math.floor(c.now / DAY)}:${svc}:${handles.join(":")}`;
const seen = async (c: Ctx, svc: string, handles: string[]) => (await c.store.used(c.userId, seenScope(c, svc, handles))) > 0;
const markSeen = (c: Ctx, svc: string, handles: string[]) => c.store.take(c.userId, seenScope(c, svc, handles), Math.floor(c.now / DAY), 1);

// ----------------------------------------------------------------- scan

type Metered = { deny: OutMessage } | { left: number | null; undo: () => Promise<void>; done: (...also: string[]) => Promise<void> };

/** Counts one lookup against today's allowance, then against earned extras. */
async function meter(c: Ctx, svc: Service, key: string): Promise<Metered> {
  const nothing = async () => {};
  if (c.owner) return { left: null, undo: nothing, done: nothing };
  const today = Math.floor(c.now / DAY);
  const scope = `scan:${today}`;
  const max = c.cfg.plans[c.ent.plan].scans;
  if (await seen(c, svc, [key])) return { left: Math.max(0, max - (await c.store.used(c.userId, scope))), undo: nothing, done: nothing };
  const done = async (...also: string[]) => { for (const k of new Set([key, ...also])) await markSeen(c, svc, [k]); };
  const used = await c.store.take(c.userId, scope, today, max);
  if (used !== null) return { left: max - used, undo: () => c.store.refund(c.userId, scope), done };
  if (await c.store.spendBonus(c.uid, "scans", 1)) return { left: 0, undo: async () => { await c.store.addBonus(c.uid, "scans", 1); }, done };
  return { deny: plain(c.ui, tr(c.ui, "scanLimit", max), [[{ text: tr(c.ui, "seePlans"), callback_data: "v:plans" }], [{ text: tr(c.ui, "invite"), callback_data: "v:invite" }]]) };
}
const leftLine = (c: Ctx, left: number | null) => (left === null ? "" : `<i>${tr(c.ui, "scansLeft", left)}</i>`);

/** The lists of small or private accounts are not shown, as with monitoring. */
const listable = (c: Ctx, p: Profile) => c.cfg.flags.lists && !watchProblem(p, c.cfg);

async function download(c: Ctx, url: string, music: boolean): Promise<OutMessage> {
  if (!c.cfg.flags.download) return plain(c.ui, tr(c.ui, "off"));
  const m = await meter(c, "download", url);
  if ("deny" in m) return m.deny;
  const p = await c.provider.post(url);
  if (typeof p === "string") {
    if (p === "missing") return plain(c.ui, tr(c.ui, "missingPost"));
    await m.undo();
    return problem(c, p);
  }
  c.stats.push("lookups");
  // Under its full address too, so that the music of the same post is not counted again.
  await m.done(postUrl(p.handle, p.id));
  return postCard(p, c.ui, leftLine(c, m.left), music);
}

async function search(c: Ctx, query: string): Promise<OutMessage> {
  if (!c.cfg.flags.search) return plain(c.ui, tr(c.ui, "off"));
  // Finding the person behind a phone number or an email is not offered.
  if (hasPersonal(query)) return plain(c.ui, tr(c.ui, "searchPersonal"));
  const m = await meter(c, "search", query.toLowerCase());
  if ("deny" in m) return m.deny;
  const found = await c.provider.search(query);
  if (typeof found === "string") {
    await m.undo();
    return problem(c, found);
  }
  c.stats.push("lookups");
  await m.done();
  return searchCard(query, found, c.ui, leftLine(c, m.left));
}

async function people(c: Ctx, kind: "followers" | "following", handle: string): Promise<OutMessage> {
  if (!c.cfg.flags.lists) return plain(c.ui, tr(c.ui, "off"));
  const m = await meter(c, kind, handle);
  if ("deny" in m) return m.deny;
  const p = await c.provider.profile(handle);
  if (typeof p === "string") {
    if (p === "failed") await m.undo();
    return problem(c, p);
  }
  if (!listable(c, p)) return plain(c.ui, tr(c.ui, "listPrivate", c.cfg.watchMinFollowers));
  const l = await c.provider.list(kind, handle);
  if (typeof l === "string") {
    await m.undo();
    return problem(c, l);
  }
  c.stats.push("lookups");
  await m.done();
  return listCard(kind, handle, l, c.ui, leftLine(c, m.left));
}

export async function scan(c: Ctx, handle: string, svc: "scan" | "region" = "scan"): Promise<OutMessage> {
  const m = await meter(c, "scan", handle);
  if ("deny" in m) return m.deny;
  const { left } = m;
  const p = await c.provider.profile(handle);
  if (typeof p === "string") {
    c.stats.push("scan_failed");
    // The data source charges for unknown accounts, so only its own failures are given back.
    if (p === "failed") await m.undo();
    return problem(c, p);
  }
  c.stats.push("lookups");
  await m.done();
  if (c.person?.ref_by && !c.person.qualified && c.cfg.flags.referrals) {
    if (await c.store.qualify(c.uid, c.person.ref_by, c.cfg.referralMonthlyCap, c.now)) c.stats.push("referrals");
  }
  const foot = [
    ...(c.ent.plan === "free" && !c.owner ? [tr(c.ui, "preview")] : []),
    `<i>${tr(c.ui, "refreshed", new Date(c.now).toISOString().slice(0, 16).replace("T", " "))}${left === null ? "" : ` · ${tr(c.ui, "scansLeft", left)}`}</i>`,
  ].join("\n");
  // Asked for last, so that unknown accounts cost one credit instead of two.
  const region = await c.provider.region(handle);
  return svc === "region" ? regionCard(p, region, c.ui, foot) : profileCard(p, region, c.ui, c.now, foot, listable(c, p));
}

// -------------------------------------------------------------- reports

/** This person's own monitoring history of an account, within the plan's window. */
async function historyOf(c: Ctx, handle: string): Promise<Snapshot[]> {
  return (await monitored(c, handle))?.snaps ?? [];
}

async function monitored(c: Ctx, handle: string): Promise<{ since: number; snaps: Snapshot[] } | null> {
  const id = await c.store.watchId(c.userId, handle);
  const w = (await c.store.watches(c.uid)).find((x) => x.id === id);
  if (!w) return null;
  const days = c.owner ? 180 : Math.max(c.cfg.plans[c.ent.plan].history, 7);
  return { since: w.since, snaps: await c.store.history(handle, Math.max(w.since, Math.floor(c.now / DAY) - days)) };
}

async function load(c: Ctx, handle: string): Promise<Loaded | Failure> {
  const profile = await c.provider.profile(handle);
  if (typeof profile === "string") return profile;
  const videos = await c.provider.videos(handle);
  if (typeof videos === "string") return videos;
  return { profile, videos, snaps: await historyOf(c, handle) };
}

type Produced = { ok: true; out: OutMessage } | { ok: false; out: OutMessage };

async function produce(c: Ctx, svc: ReportService, handles: string[], foot = ""): Promise<Produced> {
  const data: Loaded[] = [];
  for (const h of handles) {
    const d = await load(c, h);
    if (typeof d === "string") return { ok: false, out: problem(c, d) };
    data.push(d);
  }
  const r = renderReport(svc, data, c.cfg, c.ui, foot);
  return "text" in r ? { ok: true, out: r } : { ok: false, out: plain(c.ui, tr(c.ui, "insufficient", escapeHtml(r.handle), r.count, MIN_SAMPLE)) };
}

/** While nothing can be bought, says so instead of pointing at a purchase. */
const lockedView = (c: Ctx, product: Product, handles: string[], name: Key): OutMessage => {
  // Earned reports cover the single ones only.
  const earnable = c.cfg.flags.referrals && product !== "monitor7" && costOf(product) === 1;
  return locked(c, product, handles, `${tr(c.ui, canPay(c) ? "locked" : earnable ? "lockedSoon" : "soon", tr(c.ui, name))}\n\n${tr(c.ui, INCLUDES[product])}`);
};

type Charge = { undo: () => Promise<unknown>; foot: string } | { deny: OutMessage };

/** Plan allowance first, then earned extras, then the one-time trial. */
async function charge(c: Ctx, svc: ReportService, handles: string[]): Promise<Charge> {
  if (c.owner) return { undo: async () => {}, foot: "" };
  const cost = costOf(svc);
  const max = c.cfg.plans[c.ent.plan].reports;
  if (max) {
    const scope = `rep:${c.ent.expires}`;
    let used: number | null = null;
    let taken = 0;
    while (taken < cost && (used = await c.store.take(c.userId, scope, Math.floor(c.ent.expires / DAY), max)) !== null) taken++;
    const undo = async () => { for (let i = 0; i < taken; i++) await c.store.refund(c.userId, scope); };
    if (used !== null) return { undo, foot: `<i>${tr(c.ui, "leftReports", max - used)}</i>` };
    await undo();
  }
  if (await c.store.spendBonus(c.uid, "reports", cost)) return { undo: () => c.store.addBonus(c.uid, "reports", cost), foot: "" };
  if (max) return { deny: locked(c, svc, handles, tr(c.ui, "spent", day(c.ent.expires))) };
  if (svc === "advanced" && (await c.store.take(c.userId, "analysis", FOREVER, c.cfg.trial)) !== null) {
    return { undo: () => c.store.refund(c.userId, "analysis"), foot: tr(c.ui, "trialUsed") };
  }
  return { deny: lockedView(c, svc, handles, svc) };
}

const unpaid = (c: Ctx) => c.store.take(c.userId, `unpaid:${Math.floor(c.now / DAY)}`, Math.floor(c.now / DAY), UNPAID_MAX);
const tooMany = async (c: Ctx) => !c.owner && (await c.store.used(c.userId, `unpaid:${Math.floor(c.now / DAY)}`)) >= UNPAID_MAX;

async function report(c: Ctx, svc: ReportService, handles: string[]): Promise<OutMessage> {
  if (!c.cfg.flags[FLAG[svc]]) return plain(c.ui, tr(c.ui, "off"));
  if (await tooMany(c)) return plain(c.ui, tr(c.ui, "guard"));
  const again = !c.owner && (await seen(c, svc, handles));
  const paid: Charge = again ? { undo: async () => {}, foot: "" } : await charge(c, svc, handles);
  if ("deny" in paid) return paid.deny;
  const r = await produce(c, svc, handles, paid.foot);
  if (r.ok) {
    c.stats.push("insights");
    if (!c.owner && !again) await markSeen(c, svc, handles);
  }
  else {
    await paid.undo();
    if (!c.owner) await unpaid(c);
  }
  return r.out;
}

export async function runService(c: Ctx, svc: Service, handles: string[]): Promise<OutMessage> {
  const h = handles[0]!;
  switch (svc) {
    case "scan":
    case "region": return scan(c, h, svc);
    case "watch": return watch(c, h);
    case "download":
    case "music": return download(c, h, svc === "music");
    case "search": return search(c, h);
    case "followers":
    case "following": return people(c, svc, h);
    case "growth": {
      const m = await monitored(c, h);
      return renderGrowth(h, m?.snaps ?? [], c.ui, m?.since ?? null);
    }
    default: return report(c, svc, handles);
  }
}

async function watch(c: Ctx, handle: string): Promise<OutMessage> {
  if (!c.cfg.flags.watch) return plain(c.ui, tr(c.ui, "off"));
  const limit = c.owner ? PLAN_IDS.reduce((m, p) => Math.max(m, c.cfg.plans[p].watch), 0) : c.cfg.plans[c.ent.plan].watch;
  if (!limit) return lockedView(c, "monitor7", [handle], "watch");
  if (await tooMany(c)) return plain(c.ui, tr(c.ui, "guard"));
  const p = await c.provider.profile(handle);
  if (typeof p === "string") {
    if (!c.owner) await unpaid(c);
    return problem(c, p);
  }
  const why = watchProblem(p, c.cfg);
  if (why) {
    if (!c.owner) await unpaid(c);
    return plain(c.ui, tr(c.ui, "watchPrivate", c.cfg.watchMinFollowers));
  }
  if (!(await startWatch(c, handle, p, { until: null, limit }))) return plain(c.ui, tr(c.ui, "watchFull", limit), [[{ text: tr(c.ui, "watch"), callback_data: "v:watch" }]]);
  return plain(c.ui, tr(c.ui, "watchOn", escapeHtml(handle)), [[{ text: tr(c.ui, "watch"), callback_data: "v:watch" }]]);
}

// ----------------------------------------------------- one-time purchases

/** Fetches the data before offering the payment, so nobody pays for something unavailable. */
export async function checkout(c: Ctx, product: Product, handles: string[]): Promise<OutMessage> {
  if (!canPay(c) || !c.cfg.flags.products) return plansView(c);
  if (!c.cfg.flags[FLAG[product]]) return plain(c.ui, tr(c.ui, "off"));
  if (!c.owner && (await unpaid(c)) === null) return plain(c.ui, tr(c.ui, "guard"));
  if (product === "monitor7") {
    const p = await c.provider.profile(handles[0]!);
    if (typeof p === "string") return problem(c, p);
    if (watchProblem(p, c.cfg)) return plain(c.ui, tr(c.ui, "watchPrivate", c.cfg.watchMinFollowers));
  } else {
    const r = await produce(c, product, handles);
    if (!r.ok) return r.out;
  }
  const stars = c.cfg.products[product];
  const name = tr(c.ui, product);
  const url = await invoice(c, `VITO INTEL ${name}`, `${tr(c.ui, INCLUDES[product])} (${handles.map((h) => `@${h}`).join(", ")})`, productPayload(product, c.userId, handles), stars, false);
  if (!url) return plain(c.ui, tr(c.ui, "payFailed"));
  return plain(
    c.ui, tr(c.ui, "checkout", name, handles.map((h) => `@${escapeHtml(h)}`).join(" ⚔️ "), tr(c.ui, INCLUDES[product]), stars),
    [[{ text: tr(c.ui, "payBtn", stars), url, style: "primary" }]],
  );
}

/** Sends what was bought. It stays "paid", and can be retried, until Telegram accepted the message. */
async function deliver(c: Ctx, p: Payment): Promise<boolean> {
  const o = parsePayload(p.data.payload);
  if (o?.kind !== "one") return false;
  let out: OutMessage;
  if (o.product === "monitor7") {
    const profile = await c.provider.profile(o.handles[0]!);
    if (typeof profile === "string") return false;
    await startWatch(c, o.handles[0]!, profile, { until: p.at + 7 * DAY, pay: p.k });
    out = plain(c.ui, tr(c.ui, "watchOn", escapeHtml(o.handles[0]!)));
  } else {
    const r = await produce(c, o.product, o.handles);
    if (!r.ok) return false;
    out = r.out;
  }
  const sent = await c.tg.send(c.userId, out.text, out.keyboard);
  if (!sent.ok && sent.kind !== "unknown") return false;
  await c.store.setPayment(p.k, "paid", "delivered");
  c.stats.push("insights");
  return true;
}

/** Delivers every waiting purchase. Null when all went out. */
export async function deliverAll(c: Ctx): Promise<OutMessage | null> {
  const waiting = (await c.store.payments(c.uid, 5, "paid")).filter((p) => p.product !== "unknown");
  let ok = true;
  for (const p of waiting) ok = (await deliver(c, p)) && ok;
  return ok ? null : plain(c.ui, tr(c.ui, "kept"), [[{ text: tr(c.ui, "retry"), callback_data: "p:retry", style: "primary" }]]);
}
