import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import '@/styles/site.css';
import { NextNav } from '@/lib/NextNav';
import { SITE } from '@/content/site';

export const metadata: Metadata = { title: `Dashboard demo | ${SITE.name}`, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#063d2f' };
export default function Layout({ children }: { children: ReactNode }) {
  // The demo is part of the proposal only. It switches off when the site goes live.
  if (!SITE.proposal) notFound();
  return <html lang="en"><body><NextNav lang="en">{children}</NextNav></body></html>;
}
