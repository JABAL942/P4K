'use client';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { A, copyText, LOCALE, useNav, useStore, useText } from '@/lib/app';
import { DEPTS } from '@/content/catalog';
import { RECIPES } from '@/content/recipes';
import { PRIVACY } from '@/content/ui';
import { SITE, address } from '@/content/site';
import { decodeList, encodeList, storeNow, type ListItem } from '@/lib/logic';
import { Bay, CallLink, DirLink, Icon, OpenBadge, Out, ProductCard, RecipeCard, useClock, useTime } from '@/ui/bits';
import { Reviews } from './Home';

export const NotFound = () => { const { t } = useText(); return <div className="wrap pt-44 pb-40"><h1>{t('notFound')}</h1><p className="lead mt-5">{t('notFoundP')}</p><p className="mt-8"><A to="/market" className="btn gold">{t('ctaMarket')}</A></p></div>; };
export function Departments() { const { t } = useText(), { edits } = useStore(); return <div className="wrap pt-32 pb-28"><h1>{t('departments')}</h1><p className="lead soft mt-5 mb-14">{t('deptP')}</p><div className="arcade">{DEPTS.filter((d) => !edits.depts?.[d.id]?.hidden).map((d) => <Bay key={d.id} d={d} />)}</div><p className="small soft mt-12">{t('proposed')}</p></div>; }
export function Privacy() { const { t, l } = useText(); return <div className="wrap pt-32 pb-28"><h1>{t('privacy')}</h1><div className="max-w-[62ch] mt-10 grid gap-9">{PRIVACY.map((x) => <section key={x.h[0]}><h2 className="text-[1.7rem]!">{l(x.h)}</h2><p className="soft mt-2">{l(x.p)}</p></section>)}</div></div>; }

export function ShoppingList() {
  const { t, l, num, lang, sep } = useText(), s = useStore(), nav = useNav(), [own, setOwn] = useState(''), [incoming, setIncoming] = useState<ListItem[]>([]);
  const known = useMemo(() => new Set(s.products.filter((p) => !p.hidden).map((p) => p.id)), [s.products]);
  useEffect(() => { if (nav.preview) return; const q = new URLSearchParams(location.search).get('l'); if (q) setIncoming(decodeList(q, known)); }, [nav.preview, known]);
  const close = () => { setIncoming([]); history.replaceState(null, '', location.pathname); };
  const byId = new Map(s.products.map((p) => [p.id, p])), rows = s.list.filter((i) => i.own || (byId.has(i.id) && !byId.get(i.id)!.hidden)), name = (i: ListItem) => i.own ?? l(byId.get(i.id)!.name);
  const groups = [...DEPTS.map((d) => ({ id: d.id, name: l(s.deptName(d)), rows: rows.filter((i) => !i.own && byId.get(i.id)!.dept === d.id) })), { id: 'own', name: '', rows: rows.filter((i) => i.own) }].filter((g) => g.rows.length);
  const set = (id: string, x: Partial<ListItem>) => s.setList((a) => a.map((i) => (i.id === id ? { ...i, ...x } : i)));
  const drop = (gone: ListItem[], msg: string) => { const before = s.list; s.setList((a) => a.filter((i) => !gone.some((g) => g.id === i.id))); s.toast(msg, { label: t('undo'), run: () => s.setList(() => before) }); };
  const submit = (e: FormEvent) => { e.preventDefault(); const v = own.trim().slice(0, 60); if (!v) return; s.add([{ id: 'own-' + Date.now(), own: v, qty: 1, done: false }]); setOwn(''); };
  const share = async () => {
    const text = rows.map((i) => `${i.done ? '✓' : '-'} ${name(i)}${i.qty > 1 ? ` × ${i.qty}` : ''}`).join('\n'), code = encodeList(rows), url = !nav.preview && code ? `${location.origin}/${lang}/list?l=${code}` : '', full = `${SITE.name}\n${text}${url ? '\n' + url : ''}`;
    if (!nav.preview && navigator.share) { try { await navigator.share({ title: t('list'), text: full }); } catch { /* closed by the visitor */ } return; }
    s.toast((await copyText(full)) ? t('copied') : t('copyFail'));
  };
  const saved = s.favs.flatMap((f) => (f.startsWith('r-') ? [] : byId.get(f) && !byId.get(f)!.hidden ? [byId.get(f)!] : [])), dishes = RECIPES.filter((r) => s.favs.includes('r-' + r.id));
  return (<div className="wrap pt-32 pb-28">
    <h1>{t('list')}</h1><p className="lead soft mt-5 max-w-[50ch]!">{t('listP')}</p>
    {incoming.length > 0 && <div className="bg-cream p-6 mt-8 flex flex-wrap items-center gap-4"><p className="m-0 me-auto">{t('incoming')} {incoming.map(name).join(sep)}</p><button type="button" className="btn gold" onClick={() => { s.add(incoming); close(); }}>{t('merge')}</button><button type="button" className="link" onClick={close}>{t('dismiss')}</button></div>}
    <div className="grid gap-x-20 gap-y-14 lg:grid-cols-[1.5fr_1fr] mt-12">
      <div>
        <form className="flex gap-2 mb-10 noprint" onSubmit={submit}><label className="flex-1"><span className="sr-only">{t('own')}</span><input className="field" value={own} maxLength={60} onChange={(e) => setOwn(e.target.value)} placeholder={t('own')} /></label><button className="btn" disabled={!own.trim()}>{t('addBtn')}</button></form>
        {s.ready && !rows.length && <div className="py-8"><p className="lead max-w-[44ch]!">{t('listEmpty')}</p><div className="flex flex-wrap gap-3 mt-6"><A to="/market" className="btn gold">{t('ctaMarket')}</A><A to="/recipes" className="btn">{t('allRec')}</A></div></div>}
        {rows.length > 0 && <p className="soft num">{num(rows.filter((i) => i.done).length)} / {num(rows.length)} {t('got')}</p>}
        {groups.map((g) => <section key={g.id} className="mt-7">{g.name && <h2 className="text-[1.5rem]! mb-2">{g.name}</h2>}<ul className="rows list-none p-0 m-0"><AnimatePresence initial={false}>{g.rows.map((i) => <motion.li key={i.id} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="flex items-center gap-3 py-2.5 overflow-hidden"><label className="flex items-center gap-4 flex-1 min-w-0 min-h-11"><input type="checkbox" className="check" checked={i.done} onChange={() => set(i.id, { done: !i.done })} /><span className={'min-w-0 [overflow-wrap:anywhere]' + (i.done ? ' line-through soft' : '')}>{name(i)}</span></label>
          <span className="step noprint"><button type="button" className="round" aria-label={`${t('fewer')}: ${name(i)}`} disabled={i.qty <= 1} onClick={() => set(i.id, { qty: i.qty - 1 })}><Icon n="minus" /></button><b>{num(i.qty)}</b><button type="button" className="round" aria-label={`${t('moreQ')}: ${name(i)}`} disabled={i.qty >= 99} onClick={() => set(i.id, { qty: i.qty + 1 })}><Icon n="plus" /></button></span><button type="button" className="round noprint" aria-label={`${t('remove')}: ${name(i)}`} onClick={() => drop([i], `${t('remove')}: ${name(i)}`)}><Icon n="x" /></button></motion.li>)}</AnimatePresence></ul></section>)}
        {rows.length > 0 && <div className="flex flex-wrap gap-3 mt-10 noprint"><button type="button" className="btn gold" onClick={share}>{t('share')}</button>{!nav.preview && <button type="button" className="btn" onClick={() => print()}>{t('print')}</button>}<button type="button" className="link ms-2 min-h-11" onClick={() => drop(rows, t('cleared'))}>{t('clearList')}</button></div>}
      </div>
      <aside className="dark emerald girih p-8 self-start noprint"><p className="m-0 text-xl"><OpenBadge /></p><p className="mt-3" dir="ltr" style={{ textAlign: 'start' }}>{address}<br />{SITE.phone}</p><div className="grid gap-3 mt-6"><CallLink className="btn gold"><Icon n="phone" />{t('avail')}</CallLink><DirLink /></div><p className="small soft mt-5 mb-0">{t('availNote')}</p></aside>
    </div>
    {(saved.length > 0 || dishes.length > 0) && <section className="mt-24 noprint"><h2 className="mb-10">{t('favs')}</h2><div className="goods">{saved.map((p) => <ProductCard key={p.id} p={p} />)}{dishes.map((r) => <RecipeCard key={r.id} r={r} />)}</div></section>}
  </div>);
}

export function Visit() {
  const { t, lang } = useText(), { hours, toast } = useStore(), { preview } = useNav(), f = useTime(), now = useClock(), [map, setMap] = useState(false), today = now ? storeNow(now, SITE.timezone).day : -1;
  return (<>
    <section className="dark emerald girih"><div className="wrap pt-36 pb-20"><h1>{t('visitH')}</h1><p className="text-xl mt-6"><OpenBadge /></p><p className="soft min-h-8">{now && <>{t('localTime')}: <span className="num">{new Intl.DateTimeFormat(LOCALE[lang], { timeZone: SITE.timezone, weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(now)}</span></>}</p><div className="flex flex-wrap gap-3 mt-6"><DirLink className="btn gold" /><CallLink><Icon n="phone" /><span dir="ltr">{SITE.phone}</span></CallLink></div></div></section>
    <section className="wrap sec grid gap-x-20 gap-y-14 lg:grid-cols-[1fr_1.35fr]">
      <div><h2 className="text-[2.4rem]!">{t('hours')}</h2><table className="hours mt-6"><tbody>{[1, 2, 3, 4, 5, 6, 0].map((d) => <tr key={d} className={d === today ? 'today' : ''}><th scope="row">{f.day(d)}</th><td className="num">{hours[d] ? `${f.time(hours[d][0])} – ${f.time(hours[d][1])}` : t('closed')}</td></tr>)}</tbody></table><p className="small soft mt-5">{t('hoursNote')}</p></div>
      <div>{map ? <iframe title={`${SITE.name}, Google Maps`} className="w-full h-[26rem] border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${encodeURIComponent(`${SITE.name}, ${address}`)}&hl=${lang}&z=15&output=embed`} /> : <div className="dark girih h-[26rem] grid place-items-center text-center p-6"><div><svg viewBox="0 0 24 30" className="w-12 mx-auto" aria-hidden="true"><path fill="#c6a15b" d="M12 0a11 11 0 0 0-11 11c0 8 11 19 11 19s11-11 11-19A11 11 0 0 0 12 0zm0 15a4 4 0 1 1 0-8 4 4 0 0 1 0 8z" /></svg><p className="text-2xl font-display mt-4 mb-5" dir="ltr">{address}</p>{preview ? <Out className="btn gold" href={SITE.maps}>{t('openMap')}</Out> : <><button type="button" className="btn gold" onClick={() => setMap(true)}>{t('showMap')}</button><p className="small soft mt-3 mb-0">{t('mapNote')}</p></>}</div></div>}
        <div className="flex flex-wrap gap-x-8 gap-y-2 mt-4"><button type="button" className="link min-h-11" onClick={async () => toast((await copyText(address)) ? t('copied') : t('copyFail'))}>{t('copyAddr')}</button><Out className="link min-h-11 inline-flex items-center" href={SITE.maps}>{t('openMap')}</Out></div></div>
    </section>
    <section className="bg-cream"><div className="wrap sec"><Reviews /></div></section>
  </>);
}
