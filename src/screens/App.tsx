'use client';
import { useNav } from '@/lib/app';
import { GlobeSection } from '@/ui/GlobeSection';
import { Home } from './Home';
import { Department, Market, ProductView } from './Market';
import { Departments, NotFound, Privacy, ShoppingList, Visit } from './Misc';
import { Recipes, RecipeView } from './Recipes';

/** One place decides which screen belongs to a path; Next.js and the private preview both use it. */
export function Screen() {
  const [a = '', id, extra] = useNav().path.split('/').slice(1);
  if (extra) return <NotFound />;
  if (id) return a === 'market' ? <ProductView id={id} /> : a === 'departments' ? <Department id={id} /> : a === 'recipes' ? <RecipeView id={id} /> : <NotFound />;
  switch (a) { case '': return <Home />; case 'market': return <Market />; case 'departments': return <Departments />; case 'flavors': return <GlobeSection page />; case 'recipes': return <Recipes />; case 'list': return <ShoppingList />; case 'visit': return <Visit />; case 'privacy': return <Privacy />; default: return <NotFound />; }
}
