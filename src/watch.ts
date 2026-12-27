import { canPay, entitlement } from "./billing";
import type { Config } from "./config";
import type { Ctx } from "./context";
import { Provider, type Profile } from "./provider";
import { homeRow, int, plain } from "./render";
import type { StatKey, Store, Watch, WatchData } from "./storage";
import type { Telegram } from "./telegram";
import { tr } from "./text";
import type { Env, Keyboard, OutMessage, UiLang } from "./types";
import { cleanText, escapeHtml } from "./validate";

const DAY = 86_400_000;
const HOURS = [6, 9, 12, 15, 18, 21];
const MILESTONES = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000, 100_000].map((k) => k * 1000);
/** Accounts checked per minute. Keeps each run within the Free plan's limits. */
const BATCH = 5;

/** The next time the chosen hour comes round, in UTC. */
export function nextCheck(now: number, hour: number, weekly: boolean): number {
  const at = Math.floor(now / DAY) * DAY + hour * 3_600_000;
  return (at > now ? at : at + DAY) + (weekly ? 6 * DAY : 0);
}

/** Private and small accounts are likely to belong to private people. */
export const watchProblem = (p: Profile, cfg: Config): boolean => p.private || p.followers < cfg.watchMinFollowers;

/** TikTok signs picture addresses anew each time; only the file name identifies the picture. */
const pictureId = (url = "") => url.match(/\/([0-9a-f]{20,})[~./]/)?.[1] ?? "";

const facts = (p: Profile) => ({
  name: [...cleanText(p.name)].slice(0, 60).join(""), bio: cleanText(p.bio), pic: pictureId(p.avatar), videos: p.videos, followers: p.followers,
});

export async function startWatch(c: Ctx, handle: string, p: Profile, o: { until: number | null; pay?: string; limit?: number }): Promise<boolean> {
  const today = Math.floor(c.now / DAY);
  const data: WatchData = { user: c.userId, handle, lang: c.ui, ...facts(p) };
  const next = nextCheck(c.now, c.person?.hour ?? 9, !!c.person?.weekly && !o.until);
  if (!(await c.store.addWatch(c.uid, data, { since: today, next, ...o }))) return false;
  await c.store.snapshot(handle, { day: today, followers: p.followers, likes: p.likes, videos: p.videos });
  return true;
}

export async function watchView(c: Ctx): Promise<OutMessage> {
  const list = await c.store.watches(c.uid);
  const limit = c.cfg.plans[c.owner ? "business" : c.ent.plan].watch;
  // Without a plan there is nothing to add to, so say that before asking for a username.
  if (!limit && !list.length) {
    const open = canPay(c);
    return plain(c.ui, `${tr(c.ui, open ? "locked" : "soon", tr(c.ui, "watch"))}\n\n${tr(c.ui, "incMonitor7")}`, [
      ...(open ? [[{ text: tr(c.ui, "monitor7"), callback_data: "w:add" }]] : []), [{ text: tr(c.ui, "seePlans"), callback_data: "v:plans" }],
    ]);
  }
  const rows: Keyboard = list.map((w) => [
    { text: `📈 @${w.data.handle}`, callback_data: `r:growth:${w.data.handle}` }, { text: "🗑️", callback_data: `w:del:${w.data.handle}` },
  ]);
  const settings: Keyboard = list.length
    ? [[{ text: tr(c.ui, "watchHour", c.person?.hour ?? 9), callback_data: "w:hour" }, { text: tr(c.ui, "watchFreq", tr(c.ui, c.person?.weekly ? "everyWeek" : "everyDay")), callback_data: "w:freq" }]]
    : [];
  return { text: tr(c.ui, "watchHead", list.length, Math.max(limit, list.length)), keyboard: [...rows, [{ text: tr(c.ui, "watchAdd"), callback_data: "w:add" }], ...settings, homeRow(c.ui)] };
}

export async function changeWatch(c: Ctx, action: string, handle: string): Promise<OutMessage> {
  if (action === "del") {
    await c.store.removeWatch(await c.store.watchId(c.userId, handle));
    const v = await watchView(c);
    return { ...v, text: `${tr(c.ui, "watchOff", escapeHtml(handle))}\n\n${v.text}` };
  }
  if (c.person) {
    const hour = action === "hour" ? HOURS[(HOURS.indexOf(c.person.hour) + 1) % HOURS.length]! : c.person.hour;
    const weekly = action === "freq" ? !c.person.weekly : !!c.person.weekly;
    await c.store.schedule(c.uid, hour, weekly, nextCheck(c.now, hour, false));
    c.person = { ...c.person, hour, weekly: weekly ? 1 : 0 };
  }
  return watchView(c);
}

/** What changed since the last check, worded for the person. */
export function changes(old: WatchData, now: Omit<WatchData, "user" | "handle" | "lang">, ui: UiLang): string[] {
  const out: string[] = [];
  if (old.name !== now.name) out.push(`✏️ ${tr(ui, "evName", escapeHtml(now.name))}`);
  if (old.pic && now.pic && old.pic !== now.pic) out.push(`🖼 ${tr(ui, "evPhoto")}`);
  if (old.bio !== now.bio) out.push(`📝 ${tr(ui, "evBio")}`);
  if (now.videos > old.videos) out.push(`🎬 ${tr(ui, "evVideo", now.videos - old.videos)}`);
  const passed = MILESTONES.filter((m) => old.followers < m && now.followers >= m).at(-1);
  if (passed) out.push(tr(ui, "evMilestone", int(passed)));
  const change = old.followers ? (now.followers / old.followers - 1) * 100 : 0;
  if (Math.abs(change) >= 5) out.push(`👥 ${tr(ui, "evGrowth", int(now.followers), `${change > 0 ? "+" : ""}${change.toFixed(1)}`)}`);
  return out;
}

/** Checks the accounts that are due. Called every minute. */
export async function runWatches(env: Env, cfg: Config, store: Store, tg: Telegram, now: number): Promise<StatKey[]> {
  if (!cfg.flags.watch) return [];
  const stats: StatKey[] = [];
  const provider = new Provider(env.SCRAPECREATORS_KEY, store, now);
  for (const w of await store.dueWatches(now, BATCH)) {
    // Reserved first: a crash or a failure leads to a retry in an hour, never to a double alert.
    if (!(await store.claimWatch(w, now + 3_600_000))) continue;
    await checkWatch(w, env, cfg, store, tg, provider, now, stats);
  }
  for (let i = 0; i < provider.calls; i++) stats.push("credits_used");
  await provider.close();
  return stats;
}

async function checkWatch(w: Watch, env: Env, cfg: Config, store: Store, tg: Telegram, provider: Provider, now: number, stats: StatKey[]) {
  const { data } = w;
  const ui = data.lang;
  const end = async () => {
    await store.removeWatch(w.id);
    await tg.send(data.user, tr(ui, "watchEnded", escapeHtml(data.handle)), [[{ text: tr(ui, "seePlans"), callback_data: "v:plans" }]]);
  };
  if (w.until !== null && w.until <= now) return end();
  const person = await store.person(w.uid);
  const next = nextCheck(now, person?.hour ?? 9, !!person?.weekly && w.until === null);
  if (w.until === null && String(data.user) !== env.OWNER_ID?.trim()) {
    const plan = entitlement(await store.subscription(data.user, now), person, now).plan;
    const mine = (await store.watches(w.uid)).filter((x) => x.until === null);
    const place = mine.findIndex((x) => x.id === w.id);
    if (place >= cfg.plans[plan].watch) {
      if (data.lapsed) return end();
      return store.saveWatch(w, { ...data, lapsed: true }, nextCheck(now, person?.hour ?? 9, false));
    }
  }
  const p = await provider.profile(data.handle);
  if (p === "failed") {
    stats.push("errors", `err:provider_${provider.problem || "failed"}`);
    return;
  }
  const alert = async (lines: string[]) => {
    const r = await tg.send(data.user, plain(ui, `${tr(ui, "alertHead", escapeHtml(data.handle))}\n\n${lines.join("\n")}`).text, [
      [{ text: `📈 @${data.handle}`, callback_data: `r:growth:${data.handle}` }, { text: tr(ui, "watch"), callback_data: "v:watch" }],
    ]);
    if (r.ok) stats.push("alerts");
    // Blocked by the user: stop spending on them.
    else if (r.code === 403) await store.removeWatch(w.id);
  };
  if (p === "missing") {
    await store.removeWatch(w.id);
    return alert([tr(ui, "evGone")]);
  }
  const fresh = facts(p);
  const { lapsed: _, ...rest } = data;
  await store.snapshot(data.handle, { day: Math.floor(now / DAY), followers: p.followers, likes: p.likes, videos: p.videos });
  await store.saveWatch(w, { ...rest, ...fresh, pic: fresh.pic || data.pic }, next);
  const lines = changes(data, fresh, ui);
  if (lines.length) await alert(lines);
}
