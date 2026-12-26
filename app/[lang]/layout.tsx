import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import '@/styles/site.css';
import { isLang, isRtl, LANGS } from '@/content/types';
import { NextNav } from '@/lib/NextNav';
import { Shell } from '@/ui/Shell';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#063d2f' };
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const p = (await params).lang, lang = isLang(p) ? p : 'en';
  return <html lang={lang} dir={isRtl(lang) ? 'rtl' : 'ltr'}><body><NextNav lang={lang}><Shell>{children}</Shell></NextNav></body></html>;
}
