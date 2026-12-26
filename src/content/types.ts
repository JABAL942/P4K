import type { ModelName } from '@/three/models';
export const LANGS = ['en', 'ar', 'fa', 'tr'] as const;
export type Lang = (typeof LANGS)[number];
/** One text in every language, in the order of LANGS. */
export type L4 = readonly [en: string, ar: string, fa: string, tr: string];
export const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);
export const isRtl = (l: Lang) => l === 'ar' || l === 'fa';
export const pick = (t: L4, l: Lang) => t[LANGS.indexOf(l)] || t[0];
export type Dept = { id: string; name: L4; text: L4; img: string; note?: L4 };
export type Product = { id: string; dept: string; from: string[]; name: L4; text: L4; img?: string; model?: ModelName; hidden?: boolean };
export type Unit = 'lb' | 'cup' | 'tbsp' | 'tsp' | 'clove' | 'pc' | 'g' | 'pinch';
export type Ingredient = { qty: number; unit: Unit; product?: string; pantry?: keyof typeof import('./recipes').PANTRY };
export type Recipe = { id: string; country: string; name: L4; text: L4; img?: string; prep: number; cook: number; level: 1 | 2 | 3; serves: number; items: Ingredient[]; steps: L4[] };
export type Country = { id: string; iso: string; lat: number; lon: number; name: L4; text: L4; products: string[]; recipes: string[] };
export type Offer = { id: string; campaign: string; title: L4; text: L4; products: string[]; start: string; end: string; price?: string; demo: boolean };
export type Hours = ([open: string, close: string] | null)[];
