import type { Subscription } from "./billing";
import { Vault } from "./crypto";
import { readConfig, type Config, type PlanId } from "./config";
import type { Snapshot } from "./analytics";
import type { Session, UiLang } from "./types";

export const SESSION_TTL = 15 * 60_000;
export const RATE = { window: 60_000, max: 30 } as const;
const PREF_TTL = 180 * 86_400_000;
const CACHE_TTL = 6 * 3_600_000;
const DAY = 86_400_000;
const SNAP_DAYS = 180;
const RECENT_MAX = 30;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     uid TEXT PRIMARY KEY, rev INTEGER NOT NULL, win_start INTEGER NOT NULL, win_count INTEGER NOT NULL,
     recent TEXT NOT NULL, data TEXT, expires_at INTEGER NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS prefs (uid TEXT PRIMARY KEY, lang TEXT NOT NULL, set_at INTEGER NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS lookups (k TEXT PRIMARY KEY, day INTEGER NOT NULL, n INTEGER NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS subs (k TEXT PRIMARY KEY, data TEXT NOT NULL, expires_at INTEGER NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS profiles (k TEXT PRIMARY KEY, data TEXT NOT NULL, expires_at INTEGER NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS stats (key TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID`,
  // Added by VITO INTEL. Everything above is untouched, so older versions keep working.
  `CREATE TABLE IF NOT EXISTS people (
     uid TEXT PRIMARY KEY, first INTEGER NOT NULL, last INTEGER NOT NULL, lang TEXT NOT NULL, ref_by TEXT, qualified INTEGER NOT NULL DEFAULT 0,
     scans INTEGER NOT NULL DEFAULT 0, reports INTEGER NOT NULL DEFAULT 0, refs INTEGER NOT NULL DEFAULT 0, month INTEGER NOT NULL DEFAULT 0,
     month_refs INTEGER NOT NULL DEFAULT 0, plan TEXT, plan_until INTEGER NOT NULL DEFAULT 0, hour INTEGER NOT NULL DEFAULT 9, weekly INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS people_last ON people (last)`,
  `CREATE TABLE IF NOT EXISTS payments (
     k TEXT PRIMARY KEY, uid TEXT NOT NULL, at INTEGER NOT NULL, product TEXT NOT NULL, stars INTEGER NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS payments_uid ON payments (uid, at)`,
  `CREATE INDEX IF NOT EXISTS payments_at ON payments (at)`,
  `CREATE TABLE IF NOT EXISTS watches (
     id TEXT PRIMARY KEY, uid TEXT NOT NULL, since INTEGER NOT NULL, until INTEGER, next INTEGER NOT NULL, pay TEXT, data TEXT NOT NULL) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS watches_next ON watches (next)`,
  `CREATE INDEX IF NOT EXISTS watches_uid ON watches (uid)`,
  `CREATE TABLE IF NOT EXISTS snaps (acct TEXT NOT NULL, day INTEGER NOT NULL, followers INTEGER NOT NULL, likes INTEGER NOT NULL, videos INTEGER NOT NULL, PRIMARY KEY (acct, day)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS daily (day INTEGER NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, key)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS audit (at INTEGER NOT NULL, action TEXT NOT NULL)`,
];

const PERSON = "SELECT last, ref_by, qualified, scans, reports, refs, plan, plan_until, hour, weekly FROM people";

interface Row { rev: number; win_start: number; win_count: number; recent: string; data: string | null; expires_at: number }

export interface UserState {
  uid: string;
  /** 0 means there is no row yet. */
  rev: number;
  winStart: number;
  winCount: number;
  recent: number[];
  session: Session | null;
  lang: UiLang | null;
  paused: boolean;
  blocked: boolean;
  config: Config;
  person: Person | null;
}

export interface Person {
  last: number; ref_by: string | null; qualified: number; scans: number; reports: number; refs: number;
  plan: PlanId | null; plan_until: number; hour: number; weekly: number;
}
export type PayStatus = "paid" | "delivered" | "refunded";
export interface PayData { user: number; charge: string; payload: string }
export interface Payment { k: string; at: number; product: string; stars: number; status: PayStatus; data: PayData }
export interface WatchData {
  user: number; handle: string; lang: UiLang; name: string; bio: string; pic: string; videos: number; followers: number;
  /** Set when the plan was already gone at the previous check: renewals can arrive late. */
  lapsed?: boolean;
}
export interface Watch { id: string; uid: string; since: number; until: number | null; next: number; data: WatchData }

export type StatKey = "updates" | "reports_started" | "drafts" | "lookups" | "scan_failed" | "insights" | "payments" | "pay_failed" | "new_users" | "referrals"
  | "subs_new" | "subs_renewed" | "subs_cancelled" | "subs_ended" | "credits_used" | "free_ok" | "free_failed" | "alerts" | "errors" | `err:${string}`;

export class Store {
  constructor(private db: D1Database, private vault: Vault) {}

  static migrate(db: D1Database) {
    return db.batch(SCHEMA.map((s) => db.prepare(s)));
  }

  /** Creates the tables the first time any query finds them missing. */
  private async run<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (!/no such table/i.test(String((e as Error)?.message))) throw e;
      await Store.migrate(this.db);
      return fn();
    }
  }

  async load(userId: number, now: number): Promise<UserState> {
    const [uid, blockKey] = await Promise.all([this.uid(userId), this.quotaKey(userId, "blocked")]);
    const [u, p, c, person, block] = await this.run(() =>
      this.db.batch([
        this.db.prepare("SELECT rev, win_start, win_count, recent, data, expires_at FROM users WHERE uid = ?").bind(uid),
        this.db.prepare("SELECT lang FROM prefs WHERE uid = ?").bind(uid),
        this.db.prepare("SELECT key, value FROM config WHERE key IN ('paused', 'settings')"),
        this.db.prepare(`${PERSON} WHERE uid = ?`).bind(uid),
        this.db.prepare("SELECT n FROM lookups WHERE k = ?").bind(blockKey),
      ]),
    );
    const row = u!.results[0] as Row | undefined;
    const live = row && row.expires_at > now;
    const conf = Object.fromEntries((c!.results as { key: string; value: string }[]).map((x) => [x.key, x.value]));
    return {
      uid,
      rev: row?.rev ?? 0,
      winStart: row?.win_start ?? 0,
      winCount: row?.win_count ?? 0,
      recent: row ? (JSON.parse(row.recent) as number[]) : [],
      session: live && row.data ? await this.vault.open<Session>(row.data, uid) : null,
      lang: ((p!.results[0] as { lang: UiLang } | undefined)?.lang) ?? null,
      paused: conf.paused === "1",
      blocked: !!block!.results.length,
      config: readConfig(conf.settings),
      person: (person!.results[0] as Person | undefined) ?? null,
    };
  }

  /**
   * Writes only if nobody changed the row since it was loaded, which keeps two
   * parallel or duplicated updates from both being handled.
   */
  async commit(s: UserState, next: { session: Session | null; recent: number[]; winStart: number; winCount: number }, now: number): Promise<boolean> {
    const data = next.session ? await this.vault.seal(next.session, s.uid) : null;
    const r = await this.run(() =>
      this.db
        .prepare(
          `INSERT INTO users (uid, rev, win_start, win_count, recent, data, expires_at) VALUES (?1, ?2 + 1, ?3, ?4, ?5, ?6, ?7)
           ON CONFLICT (uid) DO UPDATE SET rev = excluded.rev, win_start = excluded.win_start, win_count = excluded.win_count,
             recent = excluded.recent, data = excluded.data, expires_at = excluded.expires_at
           WHERE users.rev = ?2`,
        )
        .bind(s.uid, s.rev, next.winStart, next.winCount, JSON.stringify(next.recent.slice(-RECENT_MAX)), data, now + SESSION_TTL)
        .run(),
    );
    return r.meta.changes > 0;
  }

  async setLang(uid: string, lang: UiLang, now: number) {
    await this.db
      .prepare("INSERT INTO prefs (uid, lang, set_at) VALUES (?, ?, ?) ON CONFLICT (uid) DO UPDATE SET lang = excluded.lang, set_at = excluded.set_at")
      .bind(uid, lang, now).run();
  }

  /** /delete: everything except payments, a paid subscription and anonymous counters. */
  async erase(uid: string) {
    await this.run(() => this.db.batch(["prefs", "people", "watches"].map((t) => this.db.prepare(`DELETE FROM ${t} WHERE uid = ?`).bind(uid))));
  }

  /** The user blocked the bot, so nothing can be sent any more. */
  async forget(userId: number) {
    const uid = await this.uid(userId);
    await this.run(() => this.db.batch(["users", "prefs", "watches"].map((t) => this.db.prepare(`DELETE FROM ${t} WHERE uid = ?`).bind(uid))));
  }

  /** Returns how many paid subscriptions just ended. */
  async purge(now: number): Promise<number> {
    const today = Math.floor(now / DAY);
    const r = await this.run(() =>
      this.db.batch([
        this.db.prepare("DELETE FROM users WHERE expires_at <= ?").bind(now),
        this.db.prepare("DELETE FROM prefs WHERE set_at <= ?").bind(now - PREF_TTL),
        this.db.prepare("DELETE FROM lookups WHERE day < ?").bind(today),
        this.db.prepare("DELETE FROM subs WHERE expires_at <= ?").bind(now),
        this.db.prepare("DELETE FROM profiles WHERE expires_at <= ?").bind(now),
        this.db.prepare("DELETE FROM people WHERE last < ? AND plan_until < ?").bind(today - 180, now),
        // Once an hour is enough, and it has to read the whole table.
        ...(Math.floor(now / 60_000) % 60 === 7 ? [this.db.prepare("DELETE FROM snaps WHERE day < ?").bind(today - SNAP_DAYS)] : []),
      ]),
    );
    return r[3]!.meta.changes;
  }

  // Lookup allowance. It survives /delete, which would otherwise reset the limit.
  private quotaKey = (userId: number, scope: string) => this.vault.tag(`quota:${scope}:${userId}`);

  /** Takes one lookup and returns the number used, or null when none is left. */
  async take(userId: number, scope: string, day: number, max: number): Promise<number | null> {
    if (max < 1) return null;
    const k = await this.quotaKey(userId, scope);
    return this.run(() =>
      this.db
        .prepare("INSERT INTO lookups (k, day, n) VALUES (?1, ?2, 1) ON CONFLICT (k) DO UPDATE SET n = n + 1 WHERE n < ?3 RETURNING n")
        .bind(k, day, max).first<number>("n"),
    );
  }

  async refund(userId: number, scope: string) {
    await this.db.prepare("UPDATE lookups SET n = n - 1 WHERE k = ? AND n > 0").bind(await this.quotaKey(userId, scope)).run();
  }

  async used(userId: number, scope: string): Promise<number> {
    const k = await this.quotaKey(userId, scope);
    return (await this.run(() => this.db.prepare("SELECT n FROM lookups WHERE k = ?").bind(k).first<number>("n"))) ?? 0;
  }

  /** The current paid subscription. Encrypted like everything else. */
  async subscription(userId: number, now: number): Promise<Subscription | null> {
    const k = await this.vault.tag(`sub:${userId}`);
    const data = await this.run(() => this.db.prepare("SELECT data FROM subs WHERE k = ? AND expires_at > ?").bind(k, now).first<string>("data"));
    if (!data) return null;
    const sub = await this.vault.open<Subscription>(data, k);
    if (!sub) throw new Error("unreadable subscription");
    return sub;
  }

  private async subStatement(userId: number, sub: Subscription) {
    const k = await this.vault.tag(`sub:${userId}`);
    const data = await this.vault.seal(sub, k);
    return () => this.db
      .prepare("INSERT INTO subs (k, data, expires_at) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at")
      .bind(k, data, sub.expires);
  }

  async saveSubscription(userId: number, sub: Subscription) {
    const s = await this.subStatement(userId, sub);
    await this.run(() => s().run());
  }

  async dropSubscription(userId: number) {
    const k = await this.vault.tag(`sub:${userId}`);
    await this.run(() => this.db.prepare("DELETE FROM subs WHERE k = ?").bind(k).run());
  }

  async subscribers(now: number): Promise<number> {
    return (await this.run(() => this.db.prepare("SELECT COUNT(*) AS n FROM subs WHERE expires_at > ?").bind(now).first<number>("n"))) ?? 0;
  }

  /** Looked-up profiles, encrypted and not linked to whoever asked. */
  async cached<P>(handle: string, now: number): Promise<P | null> {
    const k = await this.vault.tag(`profile:${handle}`);
    const data = await this.run(() => this.db.prepare("SELECT data FROM profiles WHERE k = ? AND expires_at > ?").bind(k, now).first<string>("data"));
    return data ? this.vault.open<P>(data, k) : null;
  }

  async cache(handle: string, profile: unknown, now: number, ttl = CACHE_TTL) {
    const k = await this.vault.tag(`profile:${handle}`);
    const data = await this.vault.seal(profile, k);
    await this.run(() =>
      this.db.prepare("INSERT INTO profiles (k, data, expires_at) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at")
        .bind(k, data, now + ttl).run(),
    );
  }

  async bump(keys: StatKey[]) {
    if (!keys.length) return;
    const counts = new Map<string, number>();
    for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1);
    const day = Math.floor(Date.now() / DAY);
    const sql = "INSERT INTO daily (day, key, n) VALUES (?1, ?2, ?3) ON CONFLICT (day, key) DO UPDATE SET n = n + ?3";
    await this.run(() => this.db.batch([...counts].map(([k, n]) => this.db.prepare(sql).bind(day, k, n))));
  }

  /** Totals since `day`. Without a day it includes the counters kept before VITO INTEL. */
  async stats(day = 0): Promise<Record<string, number>> {
    const r = await this.run(() =>
      this.db.prepare(`SELECT key, SUM(n) AS n FROM (SELECT key, n FROM daily WHERE day >= ?1${day ? "" : " UNION ALL SELECT key, n FROM stats"}) GROUP BY key`)
        .bind(day).all<{ key: string; n: number }>());
    return Object.fromEntries(r.results.map((x) => [x.key, x.n]));
  }

  async get(key: string): Promise<string | null> {
    return (await this.run(() => this.db.prepare("SELECT value FROM config WHERE key = ?").bind(key).first<string>("value"))) ?? null;
  }

  async set(key: string, value: string) {
    await this.run(() =>
      this.db.prepare("INSERT INTO config (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").bind(key, value).run(),
    );
  }

  uid(userId: number) {
    return this.vault.tag(`user:${userId}`);
  }

  // ------------------------------------------------------------- people

  async person(uid: string): Promise<Person | null> {
    return (await this.run(() => this.db.prepare(`${PERSON} WHERE uid = ?`).bind(uid).first<Person>())) ?? null;
  }

  /** Written once a day per person, to spare the write allowance. */
  async touch(uid: string, lang: UiLang, now: number, refBy: string | null) {
    const day = Math.floor(now / DAY);
    await this.run(() =>
      this.db.prepare("INSERT INTO people (uid, first, last, lang, ref_by) VALUES (?1, ?2, ?2, ?3, ?4) ON CONFLICT (uid) DO UPDATE SET last = ?2, lang = ?3")
        .bind(uid, day, lang, refBy).run());
  }

  /** Spends earned extras. False when there are not enough. */
  async spendBonus(uid: string, kind: "scans" | "reports", n: number): Promise<boolean> {
    const r = await this.run(() => this.db.prepare(`UPDATE people SET ${kind} = ${kind} - ?2 WHERE uid = ?1 AND ${kind} >= ?2`).bind(uid, n).run());
    return r.meta.changes > 0;
  }

  async addBonus(uid: string, kind: "scans" | "reports", n: number) {
    await this.run(() => this.db.prepare(`UPDATE people SET ${kind} = ${kind} + ?2 WHERE uid = ?1`).bind(uid, n).run());
  }

  /** Counts a new user for whoever invited them, once. Returns true when it was rewarded. */
  async qualify(uid: string, inviter: string, cap: number, now: number): Promise<boolean> {
    const first = await this.db.prepare("UPDATE people SET qualified = 1 WHERE uid = ? AND qualified = 0").bind(uid).run();
    if (!first.meta.changes) return false;
    const d = new Date(now);
    const month = d.getUTCFullYear() * 100 + d.getUTCMonth() + 1;
    const refs = await this.db
      .prepare(`UPDATE people SET refs = refs + 1, scans = scans + 2, reports = reports + ((refs + 1) % 5 = 0),
                  month_refs = CASE WHEN month = ?2 THEN month_refs + 1 ELSE 1 END, month = ?2
                WHERE uid = ?1 AND (month <> ?2 OR month_refs < ?3) AND ?3 > 0 RETURNING refs`)
      .bind(inviter, month, cap).first<number>("refs");
    if (refs === 15) await this.grant(inviter, "pro", 3, now);
    if (refs === 30) await this.grant(inviter, "vip", 7, now);
    return refs !== null;
  }

  /** A complimentary plan. It never replaces a better one that is still running. */
  async grant(uid: string, plan: PlanId, days: number, now: number): Promise<boolean> {
    const r = await this.run(() =>
      this.db.prepare(`UPDATE people SET plan_until = CASE WHEN plan = ?2 AND plan_until > ?3 THEN plan_until ELSE ?3 END + ?4, plan = ?2
                       WHERE uid = ?1 AND (plan IS NULL OR plan_until <= ?3 OR instr('free pro vip business', plan) <= instr('free pro vip business', ?2))`)
        .bind(uid, plan, now, days * DAY).run());
    return r.meta.changes > 0;
  }

  async block(userId: number, on: boolean) {
    if (on) await this.take(userId, "blocked", 9_999_999, 1);
    else {
      const k = await this.quotaKey(userId, "blocked");
      await this.run(() => this.db.prepare("DELETE FROM lookups WHERE k = ?").bind(k).run());
    }
  }

  // ----------------------------------------------------------- payments

  payKey(charge: string) {
    return this.vault.tag(`pay:${charge}`);
  }

  /** Saves the payment and what it unlocks together. False when it was already recorded. */
  async recordPayment(p: { product: string; stars: number; status: PayStatus; data: PayData }, now: number, sub?: Subscription): Promise<boolean> {
    const [k, uid] = await Promise.all([this.payKey(p.data.charge), this.uid(p.data.user)]);
    const data = await this.vault.seal(p.data, k);
    const s = sub ? await this.subStatement(p.data.user, sub) : null;
    const r = await this.run(() =>
      this.db.batch([
        this.db.prepare("INSERT INTO payments (k, uid, at, product, stars, status, data) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (k) DO NOTHING")
          .bind(k, uid, now, p.product, p.stars, p.status, data),
        ...(s ? [s()] : []),
      ]));
    return r[0]!.meta.changes > 0;
  }

  async payments(uid: string, limit: number, status?: PayStatus): Promise<Payment[]> {
    const r = await this.run(() =>
      this.db.prepare(`SELECT k, at, product, stars, status, data FROM payments WHERE uid = ?1${status ? " AND status = ?3" : ""} ORDER BY at DESC LIMIT ?2`)
        .bind(...(status ? [uid, limit, status] : [uid, limit])).all<Omit<Payment, "data"> & { data: string }>());
    const out: Payment[] = [];
    for (const x of r.results) {
      const data = await this.vault.open<PayData>(x.data, x.k);
      if (data) out.push({ ...x, data });
    }
    return out;
  }

  async setPayment(k: string, from: PayStatus | null, to: PayStatus) {
    await this.run(() => this.db.prepare("UPDATE payments SET status = ?2 WHERE k = ?1 AND (?3 IS NULL OR status = ?3)").bind(k, to, from).run());
  }

  /** Marks a payment refunded and ends what it unlocked. */
  async undoPayment(userId: number, charge: string, now: number) {
    const k = await this.payKey(charge);
    await this.setPayment(k, null, "refunded");
    await this.db.prepare("DELETE FROM watches WHERE pay = ?").bind(k).run();
    if ((await this.subscription(userId, now))?.charge === charge) await this.dropSubscription(userId);
  }

  /** Stars by product since a moment, without refunds. */
  async revenue(since: number, until = Number.MAX_SAFE_INTEGER): Promise<{ product: string; stars: number; n: number; refunded: number }[]> {
    const r = await this.run(() =>
      this.db.prepare(`SELECT product, SUM(CASE WHEN status <> 'refunded' THEN stars ELSE 0 END) AS stars, COUNT(*) AS n,
                         SUM(CASE WHEN status = 'refunded' THEN stars ELSE 0 END) AS refunded
                       FROM payments WHERE at >= ? AND at < ? GROUP BY product ORDER BY stars DESC`).bind(since, until).all<any>());
    return r.results;
  }

  async audience(now: number) {
    const d = Math.floor(now / DAY);
    const [people, langs, payers, plans, watches] = await this.run(() =>
      this.db.batch([
        this.db.prepare("SELECT COUNT(*) AS total, SUM(last >= ?1) AS day, SUM(last >= ?1 - 6) AS week, SUM(last >= ?1 - 29) AS month, SUM(first >= ?1 - 29) AS fresh FROM people").bind(d),
        this.db.prepare("SELECT lang, COUNT(*) AS n FROM people GROUP BY lang ORDER BY n DESC"),
        this.db.prepare("SELECT COUNT(DISTINCT uid) AS n FROM payments WHERE status <> 'refunded'"),
        this.db.prepare("SELECT k, data FROM subs WHERE expires_at > ? LIMIT 2000").bind(now),
        this.db.prepare("SELECT COUNT(*) AS n FROM watches"),
      ]));
    const byPlan: Record<string, number> = {};
    for (const x of plans!.results as { k: string; data: string }[]) {
      const id = (await this.vault.open<Subscription>(x.data, x.k))?.plan ?? "pro";
      byPlan[id] = (byPlan[id] ?? 0) + 1;
    }
    const p = people!.results[0] as Record<string, number | null>;
    return {
      total: p.total ?? 0, day: p.day ?? 0, week: p.week ?? 0, month: p.month ?? 0, fresh: p.fresh ?? 0,
      langs: langs!.results as { lang: string; n: number }[], payers: (payers!.results[0] as { n: number }).n, byPlan,
      watches: (watches!.results[0] as { n: number }).n,
    };
  }

  async audit(action: string, now: number) {
    await this.run(() => this.db.prepare("INSERT INTO audit (at, action) VALUES (?, ?)").bind(now, action).run());
  }

  async auditLog() {
    return (await this.run(() => this.db.prepare("SELECT at, action FROM audit ORDER BY at DESC LIMIT 20").all<{ at: number; action: string }>())).results;
  }

  /** Daily totals and sales as CSV, without any identities. */
  async report(): Promise<string> {
    const [stats, sales] = await this.run(() =>
      this.db.batch([
        this.db.prepare("SELECT day, key, n FROM daily ORDER BY day DESC, key LIMIT 5000"),
        this.db.prepare(`SELECT at / ${DAY} AS day, product || '_' || status AS key, SUM(stars) AS n FROM payments GROUP BY 1, 2 ORDER BY 1 DESC LIMIT 5000`),
      ]));
    const rows = (r: D1Result, kind: string) => (r.results as { day: number; key: string; n: number }[]).map((x) => `${new Date(x.day * DAY).toISOString().slice(0, 10)},${kind},${x.key},${x.n}`);
    return ["date,kind,name,value", ...rows(stats!, "count"), ...rows(sales!, "stars")].join("\n");
  }

  // ---------------------------------------------------------- watchlist

  watchId(userId: number, handle: string) {
    return this.vault.tag(`watch:${userId}:${handle}`);
  }

  private async openWatch(x: any): Promise<Watch | null> {
    const data = await this.vault.open<WatchData>(x.data, x.id);
    return data ? { ...x, data } : null;
  }

  async watches(uid: string): Promise<Watch[]> {
    const r = await this.run(() => this.db.prepare("SELECT id, uid, since, until, next, data FROM watches WHERE uid = ? ORDER BY since, id").bind(uid).all());
    return (await Promise.all(r.results.map((x) => this.openWatch(x)))).filter((x) => !!x);
  }

  /** `limit` counts only watches included in a plan, not separately bought ones. */
  async addWatch(uid: string, d: WatchData, o: { since: number; until: number | null; next: number; pay?: string; limit?: number }): Promise<boolean> {
    const id = await this.watchId(d.user, d.handle);
    const data = await this.vault.seal(d, id);
    const r = await this.run(() =>
      this.db.prepare(`INSERT INTO watches (id, uid, since, until, next, pay, data)
                       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE ?8 IS NULL OR (SELECT COUNT(*) FROM watches WHERE uid = ?2 AND until IS NULL) < ?8
                       ON CONFLICT (id) DO UPDATE SET until = CASE WHEN watches.until IS NULL OR excluded.until IS NULL THEN NULL ELSE MAX(watches.until, excluded.until) END,
                         pay = COALESCE(excluded.pay, watches.pay)`)
        .bind(id, uid, o.since, o.until, o.next, o.pay ?? null, data, o.limit ?? null).run());
    return r.meta.changes > 0;
  }

  async removeWatch(id: string) {
    await this.run(() => this.db.prepare("DELETE FROM watches WHERE id = ?").bind(id).run());
  }

  async dueWatches(now: number, limit: number): Promise<Watch[]> {
    const r = await this.run(() => this.db.prepare("SELECT id, uid, since, until, next, data FROM watches WHERE next <= ? ORDER BY next LIMIT ?").bind(now, limit).all());
    return (await Promise.all(r.results.map((x) => this.openWatch(x)))).filter((x) => !!x);
  }

  /** Reserves one check, so that overlapping runs never alert twice. */
  async claimWatch(w: Watch, retryAt: number): Promise<boolean> {
    return (await this.db.prepare("UPDATE watches SET next = ? WHERE id = ? AND next = ?").bind(retryAt, w.id, w.next).run()).meta.changes > 0;
  }

  async saveWatch(w: Watch, data: WatchData, next: number) {
    const sealed = await this.vault.seal(data, w.id);
    await this.db.prepare("UPDATE watches SET data = ?, next = ? WHERE id = ?").bind(sealed, next, w.id).run();
  }

  async schedule(uid: string, hour: number, weekly: boolean, next: number) {
    await this.run(() =>
      this.db.batch([
        this.db.prepare("UPDATE people SET hour = ?, weekly = ? WHERE uid = ?").bind(hour, weekly ? 1 : 0, uid),
        this.db.prepare("UPDATE watches SET next = ? WHERE uid = ?").bind(next, uid),
      ]));
  }

  async snapshot(handle: string, s: Snapshot) {
    const acct = await this.vault.tag(`acct:${handle}`);
    await this.run(() =>
      this.db.prepare("INSERT INTO snaps (acct, day, followers, likes, videos) VALUES (?, ?, ?, ?, ?) ON CONFLICT (acct, day) DO NOTHING")
        .bind(acct, s.day, s.followers, s.likes, s.videos).run());
  }

  /** Only what was recorded since this person started monitoring. */
  async history(handle: string, since: number): Promise<Snapshot[]> {
    const acct = await this.vault.tag(`acct:${handle}`);
    const r = await this.run(() =>
      this.db.prepare("SELECT day, followers, likes, videos FROM snaps WHERE acct = ? AND day >= ? ORDER BY day").bind(acct, since).all<Snapshot>());
    return r.results;
  }

  tag(v: string) {
    return this.vault.tag(v);
  }
}
