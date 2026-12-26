import type { Hours, Offer, Product, Unit } from '../content/types';

/* Pure functions, covered by tests/logic.test.ts. */
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function storeNow(now: Date, tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
  return { day: DAYS.indexOf(p.weekday), time: `${p.hour}:${p.minute}`, date: `${p.year}-${p.month}-${p.day}` };
}
export type OpenState = { open: true; day: number; at: string } | { open: false; day: number; at?: string; nextDay?: number };
export function openState(hours: Hours, now: Date, tz: string): OpenState {
  const { day, time } = storeNow(now, tz), today = hours[day];
  if (today && time >= today[0] && time < today[1]) return { open: true, day, at: today[1] };
  for (let n = 0; n < 8; n++) { const d = (day + n) % 7, h = hours[d]; if (h && (n || time < h[0])) return { open: false, day, at: h[0], nextDay: d }; }
  return { open: false, day };
}
/** Current offers first, then those starting within `ahead` days. Expired offers never appear. */
export function visibleOffers(offers: Offer[], today: string, ahead = 120): Offer[] {
  const limit = new Date(Date.parse(today) + ahead * 864e5).toISOString().slice(0, 10);
  return offers.filter((o) => o.end >= today && o.start <= limit).sort((a, b) => Number(a.start > today) - Number(b.start > today) || a.start.localeCompare(b.start));
}
export const fold = (s: string) => s.toLocaleLowerCase('en').normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652\u0640\u200c]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىيئ]/g, 'ی').replace(/ك/g, 'ک').replace(/ؤ/g, 'و').replace(/ı/g, 'i').replace(/[’']/g, '');
export function searchProducts(list: Product[], q: string, dept = '', country = '') {
  const words = fold(q.trim()).split(/\s+/).filter(Boolean);
  return list.filter((p) => !p.hidden && (!dept || p.dept === dept) && (!country || p.from.includes(country)) && words.every((w) => fold([...p.name, ...p.text].join(' ')).includes(w)));
}
const FRACTIONS: [number, string][] = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
export function amount(qty: number, unit: Unit): string {
  if (unit === 'g') return String(Math.round(qty / 10) * 10);
  if (unit === 'pc' || unit === 'clove') return String(Math.max(1, Math.round(qty)));
  if (qty < 0.2) return '⅛';
  if (qty >= 10) return String(Math.round(qty));
  const whole = Math.floor(qty), rest = qty - whole, [v, f] = FRACTIONS.reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a)), n = whole + (v === 1 ? 1 : 0);
  return n ? `${n}${f}` : f || '¼';
}
export type ListItem = { id: string; own?: string; qty: number; done: boolean };
export const encodeList = (l: ListItem[]) => l.filter((i) => !i.own).map((i) => `${i.id}.${i.qty}`).join('_');
export function decodeList(s: string, known: Set<string>): ListItem[] {
  const seen = new Set<string>();
  return s.split('_').flatMap((x) => { const [id, q] = x.split('.'), qty = Number(q); if (!known.has(id) || seen.has(id)) return []; seen.add(id); return [{ id, qty: Number.isInteger(qty) && qty > 0 && qty < 100 ? qty : 1, done: false }]; });
}
/** Folds new items into a list: already listed items keep the larger quantity and become unticked. */
export function mergeList(list: ListItem[], add: ListItem[]): ListItem[] {
  const out = list.map((i) => ({ ...i }));
  for (const a of add) { const e = out.find((i) => i.id === a.id); if (e) { e.qty = Math.max(e.qty, a.qty); e.done = false; } else out.push({ ...a }); }
  return out;
}
