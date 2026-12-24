{
const $ = id => document.getElementById(id);
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const slug = c => `${c.year} ${c.make} ${c.model}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const name = c => `${c.year} ${c.make} ${c.model}`;
const price = c => c.sold ? "Sold" : c.price ? usd(c.price) : "Call for price";
const miles = c => !c.miles ? "Ask for mileage" : `${c.about ? "About " : ""}${c.miles.toLocaleString("en-US")} miles`;
const calm = matchMedia("(prefers-reduced-motion:reduce)");

// Cars: inventory.js is the starting list. Anything saved in the dealer desk sits on top of it.
const BASE = CARS.map(c => ({ id: slug(c), ...c }));
let cars = BASE;
const clean = (id, r) => ({ id, year: +r.year || 0, make: String(r.make || ""), model: String(r.model || ""), type: String(r.type || "sedan"), price: +r.price || 0, miles: +r.miles || 0, about: !!r.about, sold: !!r.sold, gone: !!r.gone, photo: String(r.photo || ""), label: String(r.label || "") });
const merge = rows => {
  const known = new Set(BASE.map(c => c.id));
  const added = Object.keys(rows).filter(id => !known.has(id)).map(id => clean(id, rows[id]));
  cars = [...BASE.map(c => rows[c.id] ? clean(c.id, { photo: c.photo, label: c.label, ...rows[c.id] }) : c), ...added].filter(c => !c.gone);
};
// A car with no photo gets a plate with its name
const picture = c => c.photo ? `<img src="${esc(c.photo)}" alt="${esc(name(c))}">${c.label ? `<i>${esc(c.label)}</i>` : ""}`
  : `<div class="plate" aria-hidden="true"><span style="--n:${Math.max(5, c.model.split(" ")[0].length)}">${esc(c.model.split(" ")[0])}</span></div><i>Photo to come</i>`;

// Opening: three cars in the dark. The first scroll lights them, then the camera moves in on the Escalade.
// Each stop is [focus x, focus y (0 to 1 in the photo), zoom, where that point sits on screen x, y]
const film = $("film"), shot = $("shot"), sides = [$("left"), $("right")], stage = $("stage"), second = stage.querySelector(".second"), open = stage.querySelector(".open");
const STOPS = { wide: [[.50, .50, .74, .50, .405], [.40, .47, 1.42, .79, .46]], tall: [[.50, .50, .46, .50, .37], [.40, .48, .94, .50, .35]] };
// The cars behind: size, distance from the middle, and how far up they stand, all as a share of the Escalade photo
const BEHIND = { wide: [.80, .45, .085], tall: [.74, .30, .17] };
const ease = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const place = () => {
  const W = stage.clientWidth, H = stage.clientHeight, side = W > H * 1.1, [from, to] = side ? STOPS.wide : STOPS.tall;
  const run = film.offsetHeight - H, p = calm.matches || run <= 0 ? 0 : Math.min(1, Math.max(0, -film.getBoundingClientRect().top / run));
  const w = side ? Math.min(W, H * 1.7) : Math.max(W, H * 1.5), h = w / 1.5, t = ease(p, .12, .62);
  const [fx, fy, z, sx, sy] = from.map((v, k) => v + (to[k] - v) * t);
  shot.style.width = w + "px"; shot.style.height = h + "px";
  shot.style.transform = `translate3d(${W * sx - fx * w * z}px,${H * sy - fy * h * z}px,0) scale(${z})`;
  const [size, gap, up] = side ? BEHIND.wide : BEHIND.tall, base = w * from[2], away = ease(p, .1, .5);
  sides.forEach((el, k) => {
    const s = base * size * (1 + away * .25), x = W / 2 + (k ? 1 : -1) * base * (gap + away * .55), y = H * from[4] + base * (.2 - up);
    el.style.width = base * size + "px"; el.style.transformOrigin = "0 0";
    el.style.transform = `translate3d(${x - s / 2}px,${y - s * .533}px,0) scale(${s / (base * size)})`; el.style.opacity = 1 - away;
  });
  stage.classList.toggle("on", calm.matches || p > .035);              // the first scroll switches the lights on
  open.style.opacity = 1 - ease(p, .12, .28); open.style.visibility = p > .28 ? "hidden" : "visible";
  const o = ease(p, .5, .66); second.style.opacity = o; second.style.visibility = o ? "visible" : "hidden";
  second.style.transform = `translateY(${(1 - o) * 40}px)`;
};
let queued = false;
const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; place(); $("bar").classList.toggle("solid", film.getBoundingClientRect().bottom < 90); $("dock").classList.toggle("up", film.getBoundingClientRect().bottom < innerHeight); }); } };
addEventListener("scroll", later, { passive: true });
addEventListener("resize", later);
document.fonts?.ready.then(place);
place();

// The lot
const LABELS = { sedan: "Sedans", suv: "SUVs", truck: "Trucks", van: "Vans" };
let type = "all";
const STAR = "2022-chevrolet-silverado-ltd-rst";   // the car shown large below the list
const showCars = () => {
  const kinds = Object.keys(LABELS).filter(k => cars.some(c => c.type === k)), key = $("sort").value;
  $("types").innerHTML = ["all", ...kinds].map(k => `<button type="button" data-type="${k}" aria-pressed="${k === type}">${LABELS[k] || "All"}</button>`).join("");
  const list = cars.filter(c => type === "all" || c.type === type);
  if (key !== "pick") list.sort((a, b) => key === "year" ? b.year - a.year : (a[key] || Infinity) - (b[key] || Infinity));
  list.sort((a, b) => !!a.sold - !!b.sold);
  $("list").innerHTML = list.map(c => `<li class="${c.sold ? "sold" : ""}"><a href="#car-${esc(c.id)}"><div class="pic">${picture(c)}</div><h3><small>${c.year} ${esc(c.make)}</small>${esc(c.model)}</h3><p><span>${price(c)}</span>${miles(c)}</p></a></li>`).join("");
  $("count").textContent = `${list.length} ${list.length === 1 ? "car" : "cars"}, mostly from public listings. Not yet confirmed with the dealer.`;
  const live = cars.filter(c => !c.sold), low = Math.min(...live.map(c => c.price || Infinity));
  $("stock").textContent = `${live.length} cars at Kings Motors${low < Infinity ? `, from ${usd(low)}` : ""}.`;
  second.hidden = !live.some(c => c.id === "2018-cadillac-escalade");
  const star = live.find(c => c.id === STAR && c.photo);
  $("feature").hidden = !star;
  if (star) $("feature").innerHTML = `<img src="${esc(star.photo)}" alt="${esc(name(star))}" loading="lazy"><div><h2>${esc(star.model.split(" ")[0])}</h2><p>${esc(name(star))}</p><p class="price">${price(star)}</p><a class="btn" href="#car-${esc(star.id)}">View the ${esc(star.model.split(" ")[0])}</a></div><i>${esc(star.label)}</i>`;
  const kept = $("want").value;
  $("want").innerHTML = `<option value="">Not sure yet</option>` + live.map(c => `<option>${esc(name(c))}</option>`).join("");
  $("want").value = kept; if ($("want").selectedIndex < 0) $("want").value = "";
};
$("types").onclick = e => { if (e.target.dataset.type) { type = e.target.dataset.type; showCars(); $("types").querySelector(`[data-type=${type}]`).focus(); } };
$("sort").onchange = showCars;

// One car, with its own link: #car-2021-toyota-camry-xse
let car = cars[0];
const showPay = () => {
  if (!car.price) return;
  const [down, apr, term] = ["down", "apr", "term"].map(id => +$(id).value);
  const loan = Math.max(0, car.price - down), r = apr / 1200;
  const text = { down: usd(down), apr: apr + "%", term };
  for (const id in text) $(id).previousElementSibling.value = text[id];
  $("monthly").value = usd(r ? loan * r / (1 - (1 + r) ** -term) : loan / term);
};
const fillCar = () => {
  $("dPic").innerHTML = picture(car); $("dName").textContent = name(car); $("dSpec").textContent = miles(car); $("dPrice").textContent = price(car);
  $("calc").hidden = !car.price || car.sold; $("down").max = car.price || 40000; $("copy").textContent = "Copy link to this car";
  showPay();
};
const route = () => {
  const hash = decodeURIComponent(location.hash.slice(1)), found = hash.startsWith("car-") && cars.find(c => c.id === hash.slice(4));
  if (found) { car = found; fillCar(); if (!$("car").open) $("car").showModal(); $("car").scrollTop = 0; } else if ($("car").open) $("car").close();
  if (hash === "desk") { if (!$("desk").open) $("desk").showModal(); } else if ($("desk").open) $("desk").close();
};
addEventListener("hashchange", route);
for (const d of [$("car"), $("desk")]) {
  d.querySelector(".close").onclick = () => d.close();
  d.addEventListener("close", () => { if (/^#(car-|desk)/.test(location.hash)) history.replaceState(null, "", "#cars"); });
}
$("calc").oninput = showPay;
$("calc").onsubmit = e => e.preventDefault();
$("copy").onclick = async () => {
  const link = location.href.split("#")[0] + "#car-" + car.id;
  try { await navigator.clipboard.writeText(link); $("copy").textContent = "Link copied"; } catch { $("copy").textContent = link; }
};

// Requests
const topic = () => document.querySelector("[name=topic]:checked").value;
const showTopic = () => { for (const l of $("form").querySelectorAll("[data-for]")) l.hidden = l.dataset.for !== topic(); $("sent").textContent = ""; };
$("topics").onchange = showTopic;
addEventListener("click", e => {
  const a = e.target.closest("[data-topic]");
  if (!a) return;
  document.querySelector(`[name=topic][value="${a.dataset.topic}"]`).checked = true; showTopic();
  if (a.closest("#car")) { $("want").value = car.sold ? "" : name(car); $("car").close(); }
});
$("form").onsubmit = async e => {
  e.preventDefault();
  const button = $("form").querySelector("button"), row = { topic: topic(), car: $("want").value, name: $("who").value.trim(), phone: $("phone").value.trim(), at: Date.now(), done: false };
  for (const l of $("form").querySelectorAll("[data-for]:not([hidden]) input")) if (l.value) row[l.id] = l.value;
  button.disabled = true; $("sent").textContent = "Sending…";
  try {
    await store.put("leads", Date.now().toString(36) + Math.random().toString(36).slice(2, 7), row);
    $("form").reset();
    $("sent").textContent = "Saved to the dealer desk of this concept. Kings Motors has not been contacted.";
  } catch { $("sent").textContent = "That didn't send. Please call (859) 537-2745."; }
  button.disabled = false;
};

// Dealer desk
let editing = null;
const ago = t => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
let leads = {}, locked = false;
const showWhere = () => { $("where").textContent = locked ? "This page is for the dealer only." : store.shared() ? "Changes here update the page for everyone who can open it." : "Changes here are kept in this browser only."; };
store.watch("leads", (rows, problem) => {
  leads = rows;
  locked = !!problem; $("desk").querySelector(".split").hidden = locked; showWhere();   // customers who find the address see nothing
  const ids = Object.keys(rows).sort((a, b) => !!rows[a].done - !!rows[b].done || rows[b].at - rows[a].at);
  $("leads").innerHTML = problem ? "<li>Only the dealer can read requests.</li>" : ids.map(id => {
    const r = rows[id], extra = [["Day", r.day], ["Money down", r.cash], ["Monthly budget", r.budget], ["Trade", r.have]].filter(x => x[1]).map(x => `${x[0]}: ${esc(x[1])}`).join(". ");
    return `<li class="${r.done ? "done" : ""}"><b>${esc(r.topic)}${r.car ? `, ${esc(r.car)}` : ""}</b><p>${esc(r.name)}, <a href="tel:${esc(String(r.phone).replace(/[^0-9+]/g, ""))}">${esc(r.phone)}</a></p>${extra ? `<p>${extra}</p>` : ""}<p class="when">${ago(+r.at || 0)}<button class="text" data-done="${esc(id)}">${r.done ? "Reopen" : "Mark done"}</button><button class="text" data-drop="${esc(id)}">Delete</button></p></li>`;
  }).join("") || "<li>No requests yet. Send one from the form to see it here.</li>";
});
const attempt = async (job, good) => { try { await job(); $("saved").textContent = good; return true; } catch { $("saved").textContent = "Not saved. Only the dealer can change this."; } };
$("leads").onclick = e => {
  const { done, drop } = e.target.dataset;
  if (done) attempt(() => store.put("leads", done, { ...leads[done], done: !leads[done].done }), "");
  if (drop) attempt(() => store.drop("leads", drop), "Request deleted.");
};
const showStock = () => { $("stocklist").innerHTML = cars.map(c => `<li><span>${esc(name(c))}<small>${price(c)}, ${miles(c).toLowerCase()}</small></span><button class="text" data-edit="${esc(c.id)}" aria-label="Edit ${esc(name(c))}">Edit</button></li>`).join(""); };
const startEdit = c => {
  editing = c; $("edit").reset(); $("edit").hidden = false; $("remove").hidden = !c.id; $("saved").textContent = "";
  for (const [id, k] of [["eYear", "year"], ["eMake", "make"], ["eModel", "model"], ["ePrice", "price"], ["eMiles", "miles"]]) $(id).value = c[k] || "";
  $("eType").value = c.type || "sedan"; $("eSold").checked = !!c.sold; $("eYear").focus();
};
$("add").onclick = () => startEdit({});
$("stocklist").onclick = e => { const c = cars.find(c => c.id === e.target.dataset.edit); if (c) startEdit(c); };
$("cancel").onclick = () => { $("edit").hidden = true; };
$("remove").onclick = async () => { if (await attempt(() => store.put("cars", editing.id, { gone: true }), `${name(editing)} is off the site.`)) $("edit").hidden = true; };
$("edit").onsubmit = async e => {
  e.preventDefault();
  const row = { year: +$("eYear").value, make: $("eMake").value.trim(), model: $("eModel").value.trim(), type: $("eType").value, price: +$("ePrice").value || 0, miles: +$("eMiles").value || 0, sold: $("eSold").checked, photo: editing.photo || "", label: editing.label || "", about: !!editing.about && +$("eMiles").value === editing.miles };
  const file = $("ePhoto").files[0], id = editing.id || `${slug(row)}-${Date.now().toString(36).slice(-4)}`;
  $("saved").textContent = "Saving…";
  if (await attempt(async () => { if (file) { row.photo = await store.photo(file); row.label = ""; } if (BASE.some(c => c.id === id && c.photo === row.photo)) { delete row.photo; delete row.label; } await store.put("cars", id, row); }, `${name(row)} is saved and live on the page.`)) $("edit").hidden = true;
};
store.watch("cars", rows => { merge(rows); showCars(); showStock(); if ($("car").open) { const c = cars.find(c => c.id === car.id); if (c) { car = c; fillCar(); } } });
store.ready.then(showWhere);

// Hours, always in Lexington time
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const showHours = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const d = DAYS.indexOf(p.weekday), h = +p.hour, isOpen = d > 0 && h >= 9 && h < 19;
  const next = d > 0 && h < 9 ? "today" : d === 6 ? "Monday" : "tomorrow";
  $("now").textContent = isOpen ? "Open until 7 PM" : `Closed, opens ${next} at 9 AM`;
  $("now").classList.toggle("yes", isOpen);
  $("hours").innerHTML = [1, 2, 3, 4, 5, 6, 0].map(i => `<tr${i === d ? ' class="today"' : ""}><th scope="row">${DAYS[i]}</th><td>${i ? "9 AM to 7 PM" : "Closed"}</td></tr>`).join("");
};
showTopic(); showHours(); setInterval(showHours, 60000); route();
}
