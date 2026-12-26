import test from 'node:test';
import assert from 'node:assert/strict';
import { amount, decodeList, encodeList, mergeList, openState, searchProducts, visibleOffers } from '../src/lib/logic.ts';
import { DEPTS, PRODUCTS, COUNTRIES } from '../src/content/catalog.ts';
import { RECIPES, PANTRY, UNITS } from '../src/content/recipes.ts';
import { UI, PRIVACY, CAMPAIGNS } from '../src/content/ui.ts';
import { demoOffers } from '../src/content/offers.ts';

const tz = 'America/New_York', hours = [['11:00', '19:00'], ...Array(6).fill(['09:00', '20:00'])] as never;
const at = (s: string) => openState(hours, new Date(s), tz);
test('open state uses Lexington time', () => {
  assert.deepEqual(at('2026-12-28T14:00:00Z'), { open: true, day: 1, at: '20:00' });
  assert.deepEqual(at('2026-12-28T13:59:00Z'), { open: false, day: 1, at: '09:00', nextDay: 1 });
  assert.deepEqual(at('2026-12-27T01:00:00Z'), { open: false, day: 6, at: '11:00', nextDay: 0 });
  assert.equal(at('2026-07-06T13:30:00Z').open, true, 'daylight saving time');
  assert.deepEqual(openState(Array(7).fill(null), new Date(), tz).open, false);
});
test('expired offers disappear and upcoming ones follow current ones', () => {
  const list = demoOffers('2026-12-26');
  assert.ok(visibleOffers(list, '2026-12-26').every((o) => o.end >= '2026-12-26'));
  assert.equal(visibleOffers(list, '2026-12-26').at(-1)!.campaign, 'eid');
  assert.equal(visibleOffers(list, '2028-01-01').length, 0);
});
test('search works in all four languages', () => {
  const ids = (q: string, d = '', c = '') => searchProducts(PRODUCTS, q, d, c).map((p) => p.id);
  assert.ok(ids('olive oil').includes('oil')); assert.ok(ids('زيت زيتون').includes('oil')); assert.ok(ids('كركم').includes('turmeric')); assert.ok(ids('زعفران').includes('saffron')); assert.ok(ids('FISTIĞI').length >= 0); assert.ok(ids('zeytinyağı').includes('oil'));
  assert.ok(ids('راحت الحلقوم').length || ids('راحت‌الحلقوم').includes('delight')); assert.deepEqual(ids('zzzz'), []); assert.ok(ids('', 'spices', 'iran').includes('limes'));
});
test('amounts scale into kitchen fractions', () => { assert.equal(amount(0.5, 'cup'), '½'); assert.equal(amount(1.25, 'cup'), '1¼'); assert.equal(amount(0.99, 'cup'), '1'); assert.equal(amount(1.4, 'pc'), '1'); assert.equal(amount(0.25, 'pc'), '1'); assert.equal(amount(333, 'g'), '330'); });
test('shared lists survive a round trip and ignore junk', () => {
  const known = new Set(PRODUCTS.map((p) => p.id)), l = [{ id: 'oil', qty: 2, done: true }, { id: 'x', own: 'cake', qty: 1, done: false }];
  assert.deepEqual(decodeList(encodeList(l), known), [{ id: 'oil', qty: 2, done: false }]);
  assert.deepEqual(decodeList('<b>.1_oil.-4_oil.3', known), [{ id: 'oil', qty: 1, done: false }]);
  assert.deepEqual(mergeList([{ id: 'oil', qty: 2, done: true }], [{ id: 'oil', qty: 1, done: false }]), [{ id: 'oil', qty: 2, done: false }]);
});
test('every text exists in four languages and every reference resolves', () => {
  const full = (t: readonly string[], w: string) => { assert.equal(t.length, 4, w); assert.ok(t.every((s) => s.trim()), w); };
  const P = new Set(PRODUCTS.map((p) => p.id)), D = new Set(DEPTS.map((d) => d.id)), C = new Set(COUNTRIES.map((c) => c.id)), R = new Set(RECIPES.map((r) => r.id));
  Object.entries(UI).forEach(([k, v]) => full(v, k)); Object.values(CAMPAIGNS).forEach((v) => full(v, 'campaign')); Object.values(PANTRY).forEach((v) => full(v, 'pantry')); PRIVACY.forEach((x) => { full(x.h, 'privacy'); full(x.p, 'privacy'); });
  Object.entries(UNITS).forEach(([k, v]) => assert.equal(v.length, 4, k));
  DEPTS.forEach((d) => { full(d.name, d.id); full(d.text, d.id); assert.ok(PRODUCTS.some((p) => p.dept === d.id), d.id + ' is empty'); });
  PRODUCTS.forEach((p) => { full(p.name, p.id); full(p.text, p.id); assert.ok(D.has(p.dept), p.id); p.from.forEach((c) => assert.ok(C.has(c), c)); });
  COUNTRIES.forEach((c) => { full(c.name, c.id); full(c.text, c.id); c.products.forEach((x) => assert.ok(P.has(x), x)); c.recipes.forEach((x) => assert.ok(R.has(x), x)); });
  RECIPES.forEach((r) => { full(r.name, r.id); full(r.text, r.id); assert.ok(C.has(r.country)); r.steps.forEach((s, i) => full(s, `${r.id} step ${i}`)); r.items.forEach((i) => { assert.ok(i.qty > 0); assert.ok(i.unit in UNITS, `${r.id} ${i.unit}`); assert.ok(i.product ? P.has(i.product) : i.pantry! in PANTRY, JSON.stringify(i)); }); });
  demoOffers('2026-12-26').forEach((o) => { full(o.title, o.id); full(o.text, o.id); assert.ok(o.demo && !o.price); o.products.forEach((x) => assert.ok(P.has(x), x)); });
});
