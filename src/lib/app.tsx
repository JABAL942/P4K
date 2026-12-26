'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { pick, isRtl, type Dept, type Hours, type L4, type Lang, type Offer, type Product } from '@/content/types';
import { UI, type UIKey } from '@/content/ui';
import { PRODUCTS } from '@/content/catalog';
import { SITE } from '@/content/site';
import { mergeList, type ListItem } from './logic';

/* ---- navigation: the Next.js site and the private preview each provide their own ---- */
export type Nav = { lang: Lang; path: string; preview: boolean; base: string; href: (to: string, lang?: Lang) => string; go: (to: string) => void; setLang: (l: Lang) => void };
const NavCtx = createContext<Nav | null>(null);
export const NavProvider = NavCtx.Provider;
export const useNav = () => useContext(NavCtx)!;
export function A({ to, onClick, ...p }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const nav = useNav();
  return <a href={nav.href(to)} {...p} onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); nav.go(to); }} />;
}
export function useText() {
  const { lang } = useNav();
  return useMemo(() => ({ t: (k: UIKey) => pick(UI[k], lang), l: (x: L4) => pick(x, lang), lang, rtl: isRtl(lang), sep: isRtl(lang) ? '، ' : ', ', num: (n: number) => new Intl.NumberFormat(LOCALE[lang]).format(n), digits: (s: string) => (lang === 'fa' ? s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]) : s) }), [lang]);
}
export const LOCALE: Record<Lang, string> = { en: 'en-US', ar: 'ar-u-nu-latn', fa: 'fa-IR', tr: 'tr-TR' };
export const useImg = () => { const { base } = useNav(); return useCallback((n: string) => (n.startsWith('data:') ? n : `${base}img/${n}.webp`), [base]); };

/* ---- storage on this device ---- */
const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem('parisa.' + k); return v ? JSON.parse(v) as T : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem('parisa.' + k, JSON.stringify(v)); return true; } catch { return false; } };

/** Edits made in the dashboard demo. They apply to this browser only. */
export type Edits = { hours?: Hours; banner?: L4; offers?: Offer[]; products?: Product[]; hiddenRecipes?: string[]; depts?: Record<string, { name?: L4; hidden?: boolean }> };
type Store = {
  list: ListItem[]; favs: string[]; edits: Edits; products: Product[]; hours: Hours; ready: boolean; deptName: (d: Dept) => L4;
  setList: (f: (l: ListItem[]) => ListItem[]) => void; add: (items: ListItem[]) => void; fav: (id: string) => void; setEdits: (f: (e: Edits) => Edits) => boolean;
  toast: (text: string, action?: { label: string; run: () => void }) => void; track: (event: string) => void;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;
export const readEvents = () => read<Record<string, number>>('events', {});

export function StoreProvider({ children }: { children: ReactNode }) {
  const [list, setL] = useState<ListItem[]>([]), [favs, setF] = useState<string[]>([]), [edits, setE] = useState<Edits>({}), [ready, setReady] = useState(false);
  const [note, setNote] = useState<{ text: string; action?: { label: string; run: () => void }; n: number } | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { const load = () => { setL(read('list', [])); setF(read('favs', [])); setE(read('edits', {})); }; load(); setReady(true); const f = (e: StorageEvent) => { if (e.key?.startsWith('parisa.') && e.key !== 'parisa.events') load(); }; addEventListener('storage', f); return () => removeEventListener('storage', f); }, []);
  const setList = useCallback((f: (l: ListItem[]) => ListItem[]) => setL((l) => { const n = f(l); write('list', n); return n; }), []);
  const track = useCallback((e: string) => { const all = readEvents(); all[e] = (all[e] || 0) + 1; write('events', all); }, []);
  const store = useMemo<Store>(() => {
    const over = new Map((edits.products ?? []).map((p) => [p.id, p]));
    return {
      list, favs, edits, ready, deptName: (d) => edits.depts?.[d.id]?.name ?? d.name, hours: edits.hours ?? SITE.hours, products: [...PRODUCTS.map((p) => over.get(p.id) ?? p), ...[...over.values()].filter((p) => !PRODUCTS.some((q) => q.id === p.id))],
      setList, track, add: (items) => setList((l) => mergeList(l, items)),
      fav: (id) => setF((f) => { const n = f.includes(id) ? f.filter((x) => x !== id) : [...f, id]; write('favs', n); return n; }),
      setEdits: (f) => { const n = f(edits); const ok = write('edits', n); if (ok) setE(n); return ok; },
      toast: (text, action) => { clearTimeout(timer.current); setNote({ text, action, n: Date.now() }); timer.current = setTimeout(() => setNote(null), action ? 6000 : 2800); },
    };
  }, [list, favs, edits, ready, setList, track]);
  return <Ctx.Provider value={store}>{children}<div className="toast" role="status">{note && <p key={note.n}>{note.text}{note.action && <button type="button" onClick={() => { note.action!.run(); setNote(null); }}>{note.action.label}</button>}</p>}</div></Ctx.Provider>;
}
export async function copyText(s: string) { try { await navigator.clipboard.writeText(s); return true; } catch { return false; } }
