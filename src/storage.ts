import type { Subscription } from "./billing";
import { Vault } from "./crypto";
import type { Lang, Session } from "./types";

export const SESSION_TTL = 15 * 60_000;
export const RATE = { window: 60_000, max: 30 } as const;
const PREF_TTL = 180 * 86_400_000;
const CACHE_TTL = 6 * 3_600_000;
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
];

interface Row { rev: number; win_start: number; win_count: number; recent: string; data: string | null; expires_at: number }

export interface UserState {
  uid: string;
  /** 0 means there is no row yet. */
  rev: number;
  winStart: number;
  winCount: number;
  recent: number[];
  session: Session | null;
  lang: Lang | null;
  paused: boolean;
}

export type StatKey = "updates" | "reports_started" | "drafts" | "lookups" | "insights" | "payments" | "errors" | `err:${string}`;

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
    const uid = await this.vault.tag(`user:${userId}`);
    const [u, p, c] = await this.run(() =>
      this.db.batch([
        this.db.prepare("SELECT rev, win_start, win_count, recent, data, expires_at FROM users WHERE uid = ?").bind(uid),
        this.db.prepare("SELECT lang FROM prefs WHERE uid = ?").bind(uid),
        this.db.prepare("SELECT value FROM config WHERE key = 'paused'"),
      ]),
    );
    const row = u!.results[0] as Row | undefined;
    const live = row && row.expires_at > now;
    return {
      uid,
      rev: row?.rev ?? 0,
      winStart: row?.win_start ?? 0,
      winCount: row?.win_count ?? 0,
      recent: row ? (JSON.parse(row.recent) as number[]) : [],
      session: live && row.data ? await this.vault.open<Session>(row.data, uid) : null,
      lang: ((p!.results[0] as { lang: Lang } | undefined)?.lang) ?? null,
      paused: (c!.results[0] as { value: string } | undefined)?.value === "1",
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

  async setLang(uid: string, lang: Lang, now: number) {
    await this.db
      .prepare("INSERT INTO prefs (uid, lang, set_at) VALUES (?, ?, ?) ON CONFLICT (uid) DO UPDATE SET lang = excluded.lang, set_at = excluded.set_at")
      .bind(uid, lang, now).run();
  }

  async clearLang(uid: string) {
    await this.db.prepare("DELETE FROM prefs WHERE uid = ?").bind(uid).run();
  }

  async forget(userId: number) {
    const uid = await this.vault.tag(`user:${userId}`);
    await this.run(() => this.db.batch(["users", "prefs"].map((t) => this.db.prepare(`DELETE FROM ${t} WHERE uid = ?`).bind(uid))));
  }

  async purge(now: number) {
    await this.run(() =>
      this.db.batch([
        this.db.prepare("DELETE FROM users WHERE expires_at <= ?").bind(now),
        this.db.prepare("DELETE FROM prefs WHERE set_at <= ?").bind(now - PREF_TTL),
        this.db.prepare("DELETE FROM lookups WHERE day < ?").bind(Math.floor(now / 86_400_000)),
        this.db.prepare("DELETE FROM subs WHERE expires_at <= ?").bind(now),
        this.db.prepare("DELETE FROM profiles WHERE expires_at <= ?").bind(now),
      ]),
    );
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

  async saveSubscription(userId: number, sub: Subscription) {
    const k = await this.vault.tag(`sub:${userId}`);
    const data = await this.vault.seal(sub, k);
    await this.run(() =>
      this.db.prepare("INSERT INTO subs (k, data, expires_at) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at")
        .bind(k, data, sub.expires).run(),
    );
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

  async cache(handle: string, profile: unknown, now: number) {
    const k = await this.vault.tag(`profile:${handle}`);
    const data = await this.vault.seal(profile, k);
    await this.run(() =>
      this.db.prepare("INSERT INTO profiles (k, data, expires_at) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at")
        .bind(k, data, now + CACHE_TTL).run(),
    );
  }

  async bump(keys: StatKey[]) {
    if (!keys.length) return;
    const sql = "INSERT INTO stats (key, n) VALUES (?, 1) ON CONFLICT (key) DO UPDATE SET n = n + 1";
    await this.run(() => this.db.batch(keys.map((k) => this.db.prepare(sql).bind(k))));
  }

  async stats(): Promise<Record<string, number>> {
    const r = await this.run(() => this.db.prepare("SELECT key, n FROM stats").all<{ key: string; n: number }>());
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

  tag(v: string) {
    return this.vault.tag(v);
  }
}
