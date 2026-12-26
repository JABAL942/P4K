import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/styles/site.css';
import { NavProvider, StoreProvider, type Nav } from '@/lib/app';
import { isLang, isRtl, type Lang } from '@/content/types';
import { Shell } from '@/ui/Shell';
import { Screen } from '@/screens/App';
import { Dashboard } from '@/dashboard/Dashboard';

/* Private review build: pages live in the hash (#ar-recipes-mansaf), so it works from any folder. */
const read = (): { lang: Lang; path: string } => {
  const [l, ...rest] = location.hash.slice(1).split('-'); let saved: string | null = null; try { saved = localStorage.getItem('parisa.lang'); } catch { /* storage blocked */ }
  return { lang: isLang(l) ? l : isLang(saved) ? saved : 'en', path: isLang(l) ? '/' + rest.join('/') : '/' };
};
const href = (path: string, lang: Lang) => '#' + [lang, ...path.split('/').filter(Boolean)].join('-');
function App() {
  const [at, setAt] = useState(read);
  useEffect(() => { const f = () => setAt(read()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { document.documentElement.lang = at.lang; document.documentElement.dir = isRtl(at.lang) ? 'rtl' : 'ltr'; try { localStorage.setItem('parisa.lang', at.lang); } catch { /* storage blocked */ } }, [at.lang]);
  const nav = useMemo<Nav>(() => ({ ...at, preview: true, base: './', href: (to, l = at.lang) => href(to, l), go: (to) => { location.hash = href(to, at.lang); }, setLang: (l) => { location.hash = href(at.path, l); } }), [at]);
  return <NavProvider value={nav}><StoreProvider>{at.path === '/dashboard' ? <Dashboard /> : <Shell><Screen key={at.path} /></Shell>}</StoreProvider></NavProvider>;
}
createRoot(document.getElementById('root')!).render(<App />);
