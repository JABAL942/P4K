{
const $ = id => document.getElementById(id);
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const name = c => `${c.year} ${c.make} ${c.model}`;
const price = c => c.price ? usd(c.price) : "Call for price";
const miles = c => !c.miles ? "Ask for mileage" : `${c.about ? "About " : ""}${c.miles.toLocaleString("en-US")} miles`;

// Outline drawings for cars that have no photo yet: [body, windows, front wheel x, rear wheel x]
const SHAPES = {
  sedan: ["M62 134H24C16 130 14 116 20 104C24 96 34 92 52 90L108 86C134 62 160 52 198 52C238 52 262 66 290 88C332 92 364 98 378 110C386 118 386 128 378 134H338M130 134H270", "M118 86C140 68 162 60 194 60V86ZM202 60C232 61 250 70 274 88L202 86Z", 304, 96],
  suv: ["M62 134H24C18 124 18 92 24 72C28 52 40 42 62 40H204C232 42 252 60 274 82C322 86 362 92 376 106C384 116 384 128 378 134H338M130 134H270", "M44 78L52 54C54 50 58 48 64 48H112V80ZM120 48H176V80H120ZM184 48C218 50 234 62 256 82L184 80Z", 304, 96],
  truck: ["M62 134H18V86H136L142 48C144 42 148 40 154 40H226C248 42 262 60 276 82C324 84 366 88 380 102C386 112 386 126 380 134H338M130 134H270", "M150 80L154 52C155 49 157 48 160 48H188V80ZM196 48H222C240 50 250 64 260 82L196 80Z", 304, 96],
  van: ["M62 134H26C18 120 18 84 26 60C32 44 46 36 70 36H200C240 38 270 60 300 88C342 92 368 100 378 112C384 120 384 128 378 134H338M130 134H270", "M42 76L50 52C53 47 58 44 66 44H112V78ZM120 44H184V78H120ZM192 44C226 46 252 62 280 86L192 78Z", 304, 96]
};
const drawing = type => {
  const [body, glass, front, rear] = SHAPES[type];
  const solid = body.replace("H338M130 134H270", "H20Z");
  const wheel = x => `<circle cx="${x}" cy="136" r="32" fill="#030303"/><circle cx="${x}" cy="136" r="27" fill="#0a0a09" stroke="url(#edge)" stroke-width="1"/>${[0, 72, 144, 216, 288].map(a => `<path d="M${x - 2.5} 133L${x - 4} 114h8L${x + 2.5} 133z" fill="#8b7a58" transform="rotate(${a} ${x} 136)"/>`).join("")}<circle cx="${x}" cy="136" r="3.5" fill="#d9b06a"/>`;
  const car = `<path d="${solid}" fill="url(#skin)"/><path d="${glass}" fill="url(#pane)" stroke="#d9b06a" stroke-opacity=".35" stroke-width=".7"/>
    <path d="M28 100C120 92 260 94 366 110" fill="none" stroke="#fff4dc" stroke-opacity=".28" stroke-width="1"/><path d="${body}" fill="none" stroke="url(#edge)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${wheel(front)}${wheel(rear)}<path d="M352 103L375 110" stroke="#fff8e6" stroke-width="3" stroke-linecap="round"/><path d="M21 105V113" stroke="#c8462c" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg viewBox="-60 -40 520 270" aria-hidden="true"><ellipse cx="200" cy="166" rx="240" ry="12" fill="url(#floor)"/>${car}
    <g transform="matrix(1 0 0 -1 0 328)" opacity=".16">${car}</g><circle cx="368" cy="108" r="34" fill="url(#beam)" opacity=".55"/></svg>`;
};
const picture = c => c.photo ? `<img src="${esc(c.photo)}" alt="" ><i>${esc(c.label || "Stock photo")}</i>` : `${drawing(c.type)}<i>Photo to come</i>`;

// Opening film: one photo, with the camera moved by scrolling.
// Each stop is [focus x, focus y (0 to 1 in the photo), zoom, where the focus sits on screen x, y]
const film = $("film"), shot = $("shot"), lines = [...document.querySelectorAll("#stage .line")];
const calm = matchMedia("(prefers-reduced-motion:reduce)");
const STOPS = {
  wide: [[.50, .44, 1.0, .53, .39], [.40, .47, 1.42, .79, .43], [.583, .655, 2.4, .67, .50], [.76, .44, 1.6, .36, .46], [.50, .50, 1.0, .50, .50]],
  tall: [[.33, .50, .62, .50, .42], [.40, .48, .98, .50, .38], [.583, .655, 1.35, .50, .38], [.78, .47, .86, .52, .40], [.50, .50, .45, .50, .42]]
};
const smooth = t => t * t * (3 - 2 * t);
const place = () => {
  const W = $("stage").clientWidth, H = $("stage").clientHeight, side = W > H * 1.25, stops = side ? STOPS.wide : STOPS.tall;
  const run = film.offsetHeight - H, p = calm.matches || run <= 0 ? 0 : Math.min(1, Math.max(0, -film.getBoundingClientRect().top / run));
  const at = p * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(at));
  const t = smooth(Math.min(1, Math.max(0, (at - i - .18) / .64)));      // rest at each stop
  const [fx, fy, z, sx, sy] = stops[i].map((v, k) => v + (stops[i + 1][k] - v) * t);
  const w = side ? Math.min(W, H * 1.7) : Math.max(W, H * 1.5), h = w / 1.5, s = z;
  const x = W * sx - fx * w * s, rise = H * sy - fy * h * s;
  const y = rise;   // the photo fades to black at its edges, so it can float
  shot.style.width = w + "px"; shot.style.height = h + "px";
  shot.style.transform = `translate3d(${x}px,${y}px,0) scale(${s})`;
  shot.classList.toggle("on", calm.matches || at > .1);   // the first scroll switches the lights on
  if (calm.matches) return;
  lines.forEach((el, k) => {
    const o = Math.max(0, 1 - Math.max(0, Math.abs(at - k) - .22) / .2);
    el.style.opacity = o; el.style.visibility = o ? "visible" : "hidden";
    el.style.transform = `translateY(${(k - at) * 46}px)`;
  });
  $("now").style.opacity = Math.max(0, 1 - at * 3);
  shot.style.opacity = 1 - smooth(Math.max(0, at - 3.55) / .45);
};
let queued = false;
const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; place(); $("bar").classList.toggle("solid", scrollY > 80); $("dock").classList.toggle("up", film.getBoundingClientRect().bottom < innerHeight); }); } };
addEventListener("scroll", later, { passive: true });
addEventListener("resize", later);
place();
$("stage").onpointermove = e => { if (e.pointerType === "mouse" && !calm.matches) $("shade").style.transform = `translate(${(e.clientX / innerWidth - .5) * 34}%,${(e.clientY / innerHeight - .5) * 26}%)`; };

// Showroom
const LABELS = { sedan: "Sedans", suv: "SUVs", truck: "Trucks", van: "Vans" };
const kinds = Object.keys(LABELS).filter(k => CARS.some(c => c.type === k));
let type = "all";
$("types").innerHTML = ["all", ...kinds].map(k => `<button type="button" data-type="${k}">${LABELS[k] || "All"}</button>`).join("");
const showCars = () => {
  const key = $("sort").value;
  for (const b of $("types").children) b.setAttribute("aria-pressed", b.dataset.type === type);
  const list = CARS.filter(c => type === "all" || c.type === type);
  if (key !== "pick") list.sort((a, b) => key === "year" ? b.year - a.year : (a[key] || Infinity) - (b[key] || Infinity));
  $("count").textContent = `${list.length} ${list.length === 1 ? "car" : "cars"}, mostly from public listings. Not yet confirmed with the dealer.`;
  $("list").innerHTML = list.map(c => `<li><button type="button" data-id="${c.id}"><span class="yr">${c.year}</span><span class="nm">${esc(c.make)} ${esc(c.model)}<small>${miles(c)}</small></span><span class="pr">${price(c)}</span></button></li>`).join("");
  if (list[0]) show(list[0]);
};
let shown = "";
const show = c => {
  for (const b of $("list").querySelectorAll("button")) b.classList.toggle("on", +b.dataset.id === c.id);
  const key = c.photo || c.type;
  if (key === shown) return;
  shown = key;
  $("podium").innerHTML = picture(c);
};
const rowOf = e => { const b = e.target.closest("[data-id]"); return b && CARS.find(c => c.id === +b.dataset.id); };
$("list").onpointerover = e => { const c = rowOf(e); if (c) show(c); };
$("list").addEventListener("focusin", e => { const c = rowOf(e); if (c) show(c); });
$("types").onclick = e => { if (e.target.dataset.type) { type = e.target.dataset.type; showCars(); } };
$("sort").onchange = showCars;

// Car view with payment estimate
let car = CARS[0];
const showPay = () => {
  if (!car.price) return;
  const [down, apr, term] = ["down", "apr", "term"].map(id => +$(id).value);
  const loan = Math.max(0, car.price - down), r = apr / 1200;
  const text = { down: usd(down), apr: apr + "%", term };
  for (const id in text) $(id).previousElementSibling.value = text[id];
  $("monthly").value = usd(r ? loan * r / (1 - (1 + r) ** -term) : loan / term);
};
$("list").onclick = e => {
  const c = rowOf(e);
  if (!c) return;
  car = c;
  $("dPic").innerHTML = picture(car);
  $("dName").textContent = name(car);
  $("dSpec").textContent = miles(car);
  $("dPrice").textContent = price(car);
  $("calc").hidden = !car.price;
  $("down").max = car.price || 40000;
  showPay();
  $("car").showModal(); $("car").scrollTop = 0;
};
$("calc").oninput = showPay;
$("calc").onsubmit = e => e.preventDefault();
$("close").onclick = () => $("car").close();
$("dAsk").onclick = () => { $("want").value = car.id; $("car").close(); };

// Request form: concept only, sends nothing
$("want").innerHTML = `<option value="">Not sure yet</option>` + CARS.map(c => `<option value="${c.id}">${esc(name(c))}</option>`).join("");
$("ask").onsubmit = e => { e.preventDefault(); $("sent").textContent = "This is a concept, so nothing was sent. On the live site this goes to the dealer."; };

// Hours, always in Lexington time
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const showHours = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const d = DAYS.indexOf(p.weekday), h = +p.hour, open = d > 0 && h >= 9 && h < 19;
  const next = d > 0 && h < 9 ? "today" : d === 6 ? "Monday" : "tomorrow";
  $("now").textContent = open ? "Open until 7 PM" : `Closed, opens ${next} at 9 AM`;
  $("now").classList.toggle("yes", open);
  $("hours").innerHTML = [1, 2, 3, 4, 5, 6, 0].map(i => `<tr${i === d ? ' class="today"' : ""}><th scope="row">${DAYS[i]}</th><td>${i ? "9 AM to 7 PM" : "Closed"}</td></tr>`).join("");
};
showCars(); showHours(); setInterval(showHours, 60000);
}
