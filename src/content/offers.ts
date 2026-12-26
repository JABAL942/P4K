import type { Offer } from './types';
const day = (today: string, n: number) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);

/**
 * DEMO campaigns for the proposal, with no prices and no discounts. Replace with real offers
 * ({ ..., demo: false, price: '$4.99' }) once the store approves them. Expired offers hide themselves.
 */
export const demoOffers = (today: string): Offer[] => [
  { id: 'demo-weekly', campaign: 'weekly', demo: true, start: day(today, -2), end: day(today, 5), products: ['oil', 'olives', 'flatbread'], title: ['The mezze table', 'سفرة المازة', 'سفرهٔ مزه', 'Meze sofrası'], text: ['Good oil, firm olives and bread to pass around.', 'زيت طيب وزيتون متماسك وخبز للكل.', 'روغن خوب، زیتون سفت و نانی برای همه.', 'İyi yağ, diri zeytin ve elden ele gezen ekmek.'] },
  { id: 'demo-seasonal', campaign: 'seasonal', demo: true, start: day(today, -6), end: day(today, 24), products: ['pomegranate', 'walnut', 'molasses'], title: ['Pomegranate season', 'موسم الرمان', 'فصل انار', 'Nar mevsimi'], text: ['Fresh seeds, dark molasses and walnuts to go with both.', 'حب رمان طازج ودبس غامق وجوز معهم.', 'دانه‌های تازه، رب تیره و گردو در کنارشان.', 'Taze taneler, koyu ekşi ve ikisine de yakışan ceviz.'] },
  { id: 'demo-mediterranean', campaign: 'mediterranean', demo: true, start: day(today, -1), end: day(today, 13), products: ['chickpeas', 'tahini', 'lemon'], title: ['Everything for hummus', 'كل شي للحمص', 'همه‌چیز برای هوموس', 'Humus için her şey'], text: ['Three ingredients and a little patience.', 'ثلاث مكونات وشوية صبر.', 'سه ماده و کمی حوصله.', 'Üç malzeme ve biraz sabır.'] },
  { id: 'demo-arrivals', campaign: 'arrivals', demo: true, start: day(today, 0), end: day(today, 20), products: ['tea', 'delight', 'baklava'], title: ['For the tea tray', 'لصينية الشاي', 'برای سینی چای', 'Çay tepsisi için'], text: ['Something hot, something soft, something with syrup.', 'شي سخن وشي طري وشي بالقطر.', 'چیزی گرم، چیزی نرم و چیزی شربتی.', 'Sıcak bir şey, yumuşak bir şey, şerbetli bir şey.'] },
  // Approximate 2027 dates; the exact days depend on the moon sighting.
  { id: 'demo-ramadan', campaign: 'ramadan', demo: true, start: '2027-01-25', end: '2027-03-09', products: ['dates', 'lentils', 'rice'], title: ['The iftar table', 'سفرة الإفطار', 'سفرهٔ افطار', 'İftar sofrası'], text: ['Dates first, then soup, then everyone at once.', 'التمر أولاً، ثم الشوربة، ثم الكل سوا.', 'نخست خرما، بعد سوپ، بعد همه با هم.', 'Önce hurma, sonra çorba, sonra herkes birden.'] },
  { id: 'demo-eid', campaign: 'eid', demo: true, start: '2027-03-01', end: '2027-03-16', products: ['pistachio', 'coffee', 'baklava'], title: ['Eid visitors', 'ضيوف العيد', 'مهمانان عید', 'Bayram misafirleri'], text: ['Coffee with cardamom and a tray worth lingering over.', 'قهوة بالهيل وصينية بتستاهل القعدة.', 'قهوه با هل و سینی‌ای که آدم را می‌نشاند.', 'Kakuleli kahve ve başından kalkılmayan bir tepsi.'] },
];
