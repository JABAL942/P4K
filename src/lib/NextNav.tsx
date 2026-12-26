'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, type ReactNode } from 'react';
import { NavProvider, StoreProvider, type Nav } from './app';
import type { Lang } from '@/content/types';

export function NextNav({ lang, children }: { lang: Lang; children: ReactNode }) {
  const router = useRouter(), full = usePathname(), path = full.replace(/^\/(en|ar|fa|tr)(?=\/|$)/, '') || '/';
  const nav = useMemo<Nav>(() => { const href = (to: string, l = lang) => (to === '/' ? `/${l}` : `/${l}${to}`); return { lang, path, preview: false, base: '/', href, go: (to) => router.push(href(to)), setLang: (l) => { document.cookie = `parisa_lang=${l};path=/;max-age=31536000;samesite=lax`; location.assign(href(path, l)); } }; }, [lang, path, router]);
  return <NavProvider value={nav}><StoreProvider>{children}</StoreProvider></NavProvider>;
}
