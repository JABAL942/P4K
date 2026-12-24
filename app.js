{
const $ = id => document.getElementById(id);
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const name = c => `${c.year} ${c.make} ${c.model}`;
const miles = c => `${c.about ? "About " : ""}${c.miles.toLocaleString("en-US")} miles`;

// Outline drawings for cars that have no photo yet: [body, windows, front wheel x, rear wheel x]
const SHAPES = {
  sedan: ["M62 134H24C16 130 14 116 20 104C24 96 34 92 52 90L108 86C134 62 160 52 198 52C238 52 262 66 290 88C332 92 364 98 378 110C386 118 386 128 378 134H338M130 134H270", "M118 86C140 68 162 60 194 60V86ZM202 60C232 61 250 70 274 88L202 86Z", 304, 96],
  suv: ["M62 134H24C18 124 18 92 24 72C28 52 40 42 62 40H204C232 42 252 60 274 82C322 86 362 92 376 106C384 116 384 128 378 134H338M130 134H270", "M44 78L52 54C54 50 58 48 64 48H112V80ZM120 48H176V80H120ZM184 48C218 50 234 62 256 82L184 80Z", 304, 96],
  truck: ["M62 134H18V86H136L142 48C144 42 148 40 154 40H226C248 42 262 60 276 82C324 84 366 88 380 102C386 112 386 126 380 134H338M130 134H270", "M150 80L154 52C155 49 157 48 160 48H188V80ZM196 48H222C240 50 250 64 260 82L196 80Z", 304, 96],
  van: ["M62 134H26C18 120 18 84 26 60C32 44 46 36 70 36H200C240 38 270 60 300 88C342 92 368 100 378 112C384 120 384 128 378 134H338M130 134H270", "M42 76L50 52C53 47 58 44 66 44H112V78ZM120 44H184V78H120ZM192 44C226 46 252 62 280 86L192 78Z", 304, 96]
};
const outline = type => {
  const [body, glass, front, rear] = SHAPES[type];
  const wheel = x => `<path d="M${x - 34} 134A34 34 0 0 1 ${x + 34} 134"/><circle cx="${x}" cy="136" r="26"/><circle cx="${x}" cy="136" r="17" opacity=".5"/>`;
  return `<svg viewBox="-60 -30 520 260" aria-hidden="true"><ellipse cx="200" cy="166" rx="215" ry="9" fill="url(#floor)"/>
  <g fill="none" stroke="url(#edge)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${body}"/><path d="${glass}" opacity=".6"/>${wheel(front)}${wheel(rear)}</g>
  <path d="M352 103L374 110" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M20 106V114" stroke="#e0b368" stroke-width="4" stroke-linecap="round"/></svg>`;
};
const picture = c => c.photo ? `<img src="${esc(c.photo)}" alt="" loading="lazy" style="object-position:${esc(c.focus)}"><i>Stock photo</i>` : `${outline(c.type)}<i>Photo to come</i>`;

// Hero: the light drifts across the car once, then follows the pointer
const hero = $("hero");
const aim = (x, y) => { hero.style.setProperty("--x", x + "%"); hero.style.setProperty("--y", y + "%"); };
if (matchMedia("(hover:hover) and (min-width:901px) and (prefers-reduced-motion:no-preference)").matches) {
  let at = [6, 58], to = [40, 60], running = false;
  const step = () => {
    at = at.map((v, i) => v + (to[i] - v) * 0.045);
    aim(...at);
    running = Math.hypot(to[0] - at[0], to[1] - at[1]) > 0.1;
    if (running) requestAnimationFrame(step);
  };
  const go = () => { if (!running) { running = true; requestAnimationFrame(step); } };
  hero.addEventListener("pointermove", e => {
    const r = hero.getBoundingClientRect();
    to = [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100];
    go();
  });
  hero.addEventListener("pointerleave", () => { to = [40, 60]; go(); });
  go();
}

// Cars
const LABELS = { sedan: "Sedans", suv: "SUVs", truck: "Trucks", van: "Vans" };
const kinds = Object.keys(LABELS).filter(k => CARS.some(c => c.type === k));
let type = "all";
$("types").innerHTML = ["all", ...kinds].map(k => `<button type="button" data-type="${k}">${LABELS[k] || "All"}</button>`).join("");
const showCars = () => {
  const key = $("sort").value;
  for (const b of $("types").children) b.setAttribute("aria-pressed", b.dataset.type === type);
  const list = CARS.filter(c => type === "all" || c.type === type);
  if (key !== "pick") list.sort((a, b) => key === "year" ? b.year - a.year : a[key] - b[key]);
  $("count").textContent = `${list.length} ${list.length === 1 ? "car" : "cars"}, from public listings. Not yet confirmed with the dealer.`;
  $("grid").innerHTML = list.map(c => `<button type="button" class="card${c.photo ? " lead" : ""}" data-id="${c.id}"><span class="pic">${picture(c)}</span>
    <span class="cap"><b>${esc(name(c))}</b><b>${usd(c.price)}</b><small>${miles(c)}</small></span></button>`).join("");
};
$("types").onclick = e => { if (e.target.dataset.type) { type = e.target.dataset.type; showCars(); } };
$("sort").onchange = showCars;

// Car view with payment estimate
let car = CARS[0];
const showPay = () => {
  const [down, apr, term] = ["down", "apr", "term"].map(id => +$(id).value);
  const loan = Math.max(0, car.price - down), r = apr / 1200;
  const text = { down: usd(down), apr: apr + "%", term };
  for (const id in text) $(id).previousElementSibling.value = text[id];
  $("monthly").value = usd(r ? loan * r / (1 - (1 + r) ** -term) : loan / term);
};
$("grid").onclick = e => {
  const card = e.target.closest("[data-id]");
  if (!card) return;
  car = CARS.find(c => c.id === +card.dataset.id);
  $("dPic").innerHTML = picture(car);
  $("dName").textContent = name(car);
  $("dSpec").textContent = miles(car);
  $("dPrice").textContent = usd(car.price);
  $("down").max = car.price;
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
