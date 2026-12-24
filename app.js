{
const $ = id => document.getElementById(id);
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const name = c => esc(`${c.year} ${c.make} ${c.model}`);

// Side-view drawings, one per body type: [body outline, windows]
const SHAPES = {
  sedan: ["M20 126C16 100 24 88 50 84L104 78C130 52 150 42 190 42C232 42 252 56 278 78C320 82 366 88 378 104Q386 120 378 130H22Z", "M120 78C138 58 156 51 186 51V78ZM194 51C224 51 240 60 260 78H194Z"],
  suv: ["M22 130V70C24 46 36 32 62 30H200C228 32 246 50 268 74C320 78 366 84 378 100L382 130Z", "M46 72L54 46Q56 41 66 41H118V72ZM126 41H182V72H126ZM190 41C216 42 230 54 248 72H190Z"],
  truck: ["M16 130V80H164L170 38Q172 28 184 28H232C252 30 264 52 276 74C322 76 368 80 380 96L384 130Z", "M178 74L183 43Q184 39 190 39H218V74ZM226 39C246 40 254 58 264 74H226Z"],
  hatch: ["M36 130C28 96 42 62 70 46C90 37 130 37 180 37C222 38 244 54 270 78C320 82 352 88 364 104L368 130Z", "M66 76C70 60 78 52 92 47H128V76ZM136 47H182V76H136ZM190 47C220 48 234 60 252 76H190Z"]
};
const wheel = x => `<circle cx="${x}" cy="130" r="33" fill="#17181b"/><circle cx="${x}" cy="132" r="17" fill="#c5cbce"/><circle cx="${x}" cy="132" r="6" fill="#4a5055"/>`;
const draw = (type, color) => {
  const [body, glass] = SHAPES[type];
  const tail = { sedan: 20, suv: 22, truck: 16, hatch: 34 }[type];
  const nose = { sedan: 358, suv: 358, truck: 360, hatch: 342 }[type];
  return `<ellipse cx="200" cy="162" rx="190" ry="7" fill="#1c1517" opacity=".3"/>
  <path d="${body}" fill="${color}" stroke="#1c1517" stroke-opacity=".25" stroke-width="1.5"/>
  <path d="M${tail + 4} 114H${nose + 19}L${nose + 21} 130H${tail + 4}Z" fill="#000" opacity=".2"/><path d="${glass}" fill="#1f333d"/>
  <path d="M${tail + 24} 92H350" stroke="#fff" stroke-width="2.5" opacity=".4"/>
  <path d="M200 102h16" stroke="#000" stroke-width="4" stroke-linecap="round" opacity=".4"/>
  <rect x="${nose}" y="97" width="18" height="9" rx="4" fill="#fff3c0"/><rect x="${tail + 3}" y="92" width="9" height="14" rx="3" fill="#d2231c"/>${wheel(95)}${wheel(305)}`;
};
const picture = c => `<svg viewBox="0 0 400 172" role="img" aria-label="Drawing of a ${c.type}">${draw(c.type, c.color)}</svg>`;

// Pennants along the hero string
$("flags").innerHTML = Array.from({ length: 28 }, (_, i) => {
  const x = i * 50 + 25, t = x < 700 ? x / 700 : (x - 700) / 700;
  const [a, b, c] = x < 700 ? [8, 90, 30] : [30, -30, 14];
  const y = (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
  return `<path d="M${x - 15} ${y}h30l-15 36z" fill="${["#fff", "#e9ff57", "#8f120e"][i % 3]}"/>`;
}).join("");

// Inventory
const LABELS = { all: "All", sedan: "Sedans", suv: "SUVs", truck: "Trucks", hatch: "Hatchbacks" };
let type = "all";
$("types").innerHTML = Object.entries(LABELS).map(([k, v]) => `<button type="button" data-type="${k}">${v}</button>`).join("");
const showCars = () => {
  const max = +$("max").value, key = $("sort").value;
  $("maxOut").value = usd(max);
  for (const b of $("types").children) b.setAttribute("aria-pressed", b.dataset.type === type);
  const list = SAMPLE_CARS.filter(c => (type === "all" || c.type === type) && c.price <= max)
    .sort((a, b) => key === "year" ? b.year - a.year : a[key] - b[key]);
  $("count").textContent = list.length ? `${list.length} ${list.length === 1 ? "car" : "cars"}` : "Nothing matches. Raise the price or pick another body style.";
  $("grid").innerHTML = list.map(c => `<li><div class="pic"><span class="tag">${usd(c.price)}</span>${picture(c)}</div>
    <h3>${name(c)}</h3><p>${c.miles.toLocaleString("en-US")} miles, ${esc(c.drive)}</p>
    <div class="acts"><a href="#trade" data-ask="${c.id}">Ask about it</a><a href="#pay" data-pay="${c.price}">See payment</a></div></li>`).join("");
};
$("types").onclick = e => { if (e.target.dataset.type) { type = e.target.dataset.type; showCars(); } };
$("filters").oninput = showCars;
$("filters").onsubmit = e => e.preventDefault();
$("grid").onclick = e => {
  const { ask, pay } = e.target.dataset;
  if (ask) $("want").value = ask;
  if (pay) { $("price").value = pay; showPay(); }
};

// Payment estimate
const showPay = () => {
  $("down").max = Math.min(8000, +$("price").value);
  const [price, down, apr, term] = ["price", "down", "apr", "term"].map(id => +$(id).value);
  const loan = Math.max(0, price - down), r = apr / 1200;
  const m = r ? loan * r / (1 - (1 + r) ** -term) : loan / term;
  const text = { price: usd(price), down: usd(down), apr: apr + "%", term };
  for (const id in text) $(id).previousElementSibling.value = text[id];
  $("monthly").value = usd(m);
  $("payNote").textContent = `${usd(loan)} borrowed, ${usd(m * term - loan)} total interest. An estimate, not a loan offer. Taxes and fees are not included, and your rate depends on the lender.`;
};
$("calc").oninput = showPay;

// Request form: concept only, sends nothing
$("want").innerHTML = `<option value="">Not sure yet</option>` + SAMPLE_CARS.map(c => `<option value="${c.id}">${name(c)}</option>`).join("");
$("ask").onsubmit = e => { e.preventDefault(); $("sent").textContent = "This is a concept, so nothing was sent. On the live site this goes to the dealer."; };
$("tradeCar").innerHTML = draw("hatch", "#7f9aa6");

// Hours, always in Lexington time
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const showHours = () => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date()).map(p => [p.type, p.value]));
  const d = DAYS.indexOf(parts.weekday), h = +parts.hour;
  const open = d > 0 && h >= 9 && h < 19;
  const next = d > 0 && h < 9 ? "today" : d === 6 || d === 0 ? "Monday" : "tomorrow";
  const line = open ? "until 7 tonight" : `back ${next} at 9`;
  $("paint1").textContent = open ? "Open" : "Closed";
  $("paint2").textContent = line;
  $("now").textContent = `${open ? "Open" : "Closed"}, ${line}`;
  $("hours").innerHTML = [1, 2, 3, 4, 5, 6, 0].map(i => `<tr${i === d ? ' class="today"' : ""}><th scope="row">${DAYS[i]}</th><td>${i ? "9 AM to 7 PM" : "Closed"}</td></tr>`).join("");
};
showCars(); showPay(); showHours(); setInterval(showHours, 60000);
}
