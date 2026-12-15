/* Vietnam & Bangkok 2026 — family travel guide */
(function () {
  "use strict";
  const T = self.TRIP;
  const CFG = window.TRIP_CONFIG || {};
  const SCRIPT = (CFG.photoScriptUrl || "").trim();
  const app = document.getElementById("app");
  const DAYS = T.days;

  /* ---------------- helpers ---------------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const wimg = (name, w = 1280) => "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(name.replace(/ /g, "_")) + "?width=" + w;
  const pad = (n) => String(n).padStart(2, "0");
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  function toast(msg, ms = 2600) {
    const t = document.createElement("div");
    t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }
  const mapsLink = (q) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  /* Booking PDFs live in a private Google Drive folder shared only with the family — this opens a Drive search for the file */
  const DOCS_FOLDER = (CFG.docsFolderUrl || "").trim();
  const docLink = (q) => "https://drive.google.com/drive/search?q=" + encodeURIComponent(q);
  const telHref = (t) => (t.includes("@") ? "mailto:" + t : "tel:" + t.replace(/[^+\d]/g, ""));
  const waHref = (t) => "https://wa.me/" + t.replace(/[^\d]/g, "");

  /* Time in Vietnam/Thailand (both UTC+7). ?sim=2026-12-20T10:30 lets you preview a moment. */
  (function () {
    const m = location.search.match(/sim=([0-9T:\-]+)/);
    if (m) sessionStorage.setItem("vb_sim", m[1]);
  })();
  function nowICT() {
    const sim = sessionStorage.getItem("vb_sim");
    let d = new Date();
    if (sim) { const s = new Date(sim + ":00+07:00"); if (!isNaN(s)) d = s; }
    const p = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: T.tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(d).forEach((x) => (p[x.type] = x.value));
    const hh = p.hour === "24" ? 0 : +p.hour;
    return { real: d, date: `${p.year}-${p.month}-${p.day}`, min: hh * 60 + +p.minute };
  }
  const dayByDate = (date) => DAYS.find((d) => d.date === date);
  function itemMin(it) {
    const [h, m] = it.t.split(":").map(Number);
    let v = h * 60 + m;
    if (it.tz === "IST") v += 90;
    if (it.nextDay) v += 1440;
    return v;
  }
  function nowIndex(day) {
    const n = nowICT();
    if (n.date !== day.date) return n.date > day.date ? day.schedule.length : -1;
    let idx = -1;
    day.schedule.forEach((it, i) => { if (itemMin(it) <= n.min) idx = i; });
    return idx;
  }
  function phase() {
    const n = nowICT();
    if (n.date < DAYS[0].date) return "before";
    if (n.date > DAYS[DAYS.length - 1].date) return "after";
    return "during";
  }

  /* ---------------- shared bits ---------------- */
  const hotelById = (id) => T.hotels.find((h) => h.id === id);

  function heroHTML({ img, by, eyebrow, title, lede, short, back, extra = "" }) {
    return `<section class="hero ${short ? "short" : ""}">
      <div class="bg" style="background-image:url('${wimg(img, 1280)}')"></div>
      <div class="top">${back ? `<a class="backbtn" href="${back}" aria-label="Back">←</a>` : `<div class="brand">V<b>·</b>B <b>MMXXVI</b></div>`}<span></span></div>
      <div class="inner">
        ${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ""}
        <h1>${title}</h1>
        ${lede ? `<p class="lede">${lede}</p>` : ""}
        ${extra}
      </div>
      <div class="credit">Photo: ${esc(by)} · Wikimedia Commons</div>
    </section>`;
  }

  function timelineHTML(day) {
    const ni = nowIndex(day);
    const isToday = nowICT().date === day.date;
    return `<div class="legend"><span class="p">Booked / your plan</span><span>Suggested</span></div>
    <ul class="tl">${day.schedule.map((it, i) => {
      const cls = [it.plan ? "plan" : "", isToday && i < ni ? "past" : "", isToday && i === ni ? "now" : ""].join(" ");
      const sub = it.tz === "IST" ? "India time" : it.nextDay ? "+1 day" : "";
      return `<li class="${cls}"><div class="time">${esc(it.t)}${sub ? `<small>${sub}</small>` : ""}</div>
        <div><div class="txt">${esc(it.txt)}</div>${isToday && i === ni ? `<span class="chip plan">Now</span>` : ""}</div></li>`;
    }).join("")}</ul>`;
  }

  /* Shared checklist: ticks sync to all three phones through the Google script */
  function getChecks() {
    const raw = store.get("vb_check", {}), out = {};
    Object.keys(raw).forEach((k) => (out[k] = typeof raw[k] === "object" && raw[k] ? raw[k] : { done: !!raw[k] }));
    return out;
  }
  const isDone = (id) => !!(getChecks()[id] || {}).done;
  function checklistHTML() {
    const st = getChecks();
    const items = T.checklist;
    const done = items.filter((c) => (st[c.id] || {}).done).length;
    const who = store.get("vb_who", "");
    const synced = store.get("vb_check_synced", 0);
    const pending = Object.keys(store.get("vb_check_pending", {})).length;
    const status = !SCRIPT ? "ticks are saved on this phone"
      : pending ? `${pending} change${pending > 1 ? "s" : ""} waiting to sync`
      : synced ? `shared with the family · synced ${new Date(synced).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : "shared with the family";
    return `<div class="progress"><i style="width:${Math.round((done / items.length) * 100)}%"></i></div>
      <div class="muted" style="font-size:12px;margin-bottom:6px">${done} of ${items.length} done · ${status}</div>
      ${SCRIPT && !who ? `<div class="note" style="margin:8px 0">Who's ticking on this phone? <div class="who" style="margin-top:8px">${T.family.map((f) => `<button data-iam="${f}">${f}</button>`).join("")}</div></div>` : ""}
      ${items.map((c) => { const s = st[c.id] || {}; return `<label class="check ${s.done ? "done" : ""}">
        <input type="checkbox" data-check="${c.id}" ${s.done ? "checked" : ""}>
        <div><div class="h">${esc(c.item)}${c.key && !s.done ? `<span class="key">Important</span>` : ""}</div>${c.detail ? `<div class="d muted" style="font-size:13.5px">${esc(c.detail)}</div>` : ""}${s.done && s.by ? `<div style="font-size:11.5px;color:var(--gold);margin-top:3px">✓ ${esc(s.by)}</div>` : ""}</div>
      </label>`; }).join("")}`;
  }
  function bindChecklist(root) {
    root.querySelectorAll("[data-iam]").forEach((b) => (b.onclick = (e) => { e.preventDefault(); store.set("vb_who", b.dataset.iam); render(true); }));
    root.querySelectorAll("[data-check]").forEach((el) =>
      el.addEventListener("change", () => {
        setMark(el.dataset.check, el.checked);
      })
    );
  }
  function setMark(id, done) {
    const st = getChecks();
    const rec = { done, by: store.get("vb_who", ""), at: Date.now() };
    st[id] = rec; store.set("vb_check", st);
    if (SCRIPT) { const p = store.get("vb_check_pending", {}); p[id] = rec; store.set("vb_check_pending", p); }
    render(true);
    syncChecks();
  }
  function ensureWho() {
    let who = store.get("vb_who", "");
    if (!who) {
      const a = (prompt("Who's this? Type Dhruv, Preeti or Kavin") || "").trim().toLowerCase();
      who = T.family.find((f) => f.toLowerCase() === a) || "";
      if (who) store.set("vb_who", who);
    }
    return who;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mark]");
    if (!b) return;
    e.preventDefault();
    ensureWho();
    setMark(b.dataset.mark, !isDone(b.dataset.mark));
  });
  let syncing = false;
  async function syncChecks() {
    if (!SCRIPT || syncing) return;
    syncing = true;
    try {
      const pending = store.get("vb_check_pending", {});
      const ids = Object.keys(pending);
      if (ids.length) {
        const code = askCode();
        if (code) for (const id of ids) {
          const r = await fetch(SCRIPT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "check", code, id, done: pending[id].done, by: pending[id].by }) });
          const j = await r.json();
          if (j.ok) { const p = store.get("vb_check_pending", {}); delete p[id]; store.set("vb_check_pending", p); }
          else if (j.error === "bad code") { store.set("vb_code", ""); toast("Wrong family code — tick again to retry"); break; }
        }
      }
      const r = await fetch(SCRIPT + "?action=checks&t=" + Date.now());
      const j = await r.json();
      if (j.ok && j.checks) {
        const p = store.get("vb_check_pending", {});
        const before = JSON.stringify(store.get("vb_check", {}));
        const merged = Object.assign({}, j.checks, p);
        store.set("vb_check", merged);
        store.set("vb_check_synced", Date.now());
        const tab = (location.hash.replace("#", "") || "today").split("/")[0];
        if (tab !== "photos" && before !== JSON.stringify(merged)) render(true);
      }
    } catch (e) { /* offline — will retry */ }
    syncing = false;
  }

  function showDriver(id) {
    const h = hotelById(id); if (!h || !h.local) return;
    const o = document.createElement("div");
    o.className = "overlay";
    o.innerHTML = `<button class="close" aria-label="Close">×</button>
      <div class="driver"><div class="eyebrow" style="margin-bottom:18px">Please take us here</div>
      <div class="local">${esc(h.local)}</div><div class="en">${esc(h.name)}<br>${esc(h.address)}</div>
      <div class="btnrow" style="justify-content:center;margin-top:26px"><a class="btn sm" href="${mapsLink(h.map)}" target="_blank" rel="noopener">Open in Maps</a>${h.phone ? `<a class="btn sm" href="tel:${h.phone.replace(/\s/g, "")}">Call hotel</a>` : ""}</div></div>`;
    o.querySelector(".close").onclick = () => o.remove();
    document.body.appendChild(o);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-driver]");
    if (b) { e.preventDefault(); showDriver(b.dataset.driver); }
  });

  /* ---------------- WEATHER (Open-Meteo: live forecast + typical from past years) ---------------- */
  const PLACES = T.places;
  const placeById = (id) => PLACES.find((p) => p.id === id);
  const omq = () => `latitude=${PLACES.map((p) => p.lat).join(",")}&longitude=${PLACES.map((p) => p.lon).join(",")}&elevation=${PLACES.map((p) => p.elev).join(",")}&timezone=Asia%2FBangkok`;
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  let wxLoading = false;
  async function loadWeather() {
    if (wxLoading || !navigator.onLine) return;
    wxLoading = true;
    let changed = false;
    try {
      if (!store.get("vb_wx_typ", null)) {
        const years = []; for (let y = 2016; y <= 2025; y++) years.push(y);
        const res = await Promise.all(years.map((y) =>
          fetch(`https://archive-api.open-meteo.com/v1/archive?${omq()}&start_date=${y}-12-14&end_date=${y}-12-28&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max`)
            .then((r) => r.json()).catch(() => null)));
        const data = {};
        let ok = 0;
        PLACES.forEach((p, pi) => {
          data[p.id] = {};
          for (let d = 16; d <= 26; d++) {
            const tx = [], tn = [], rn = [], wd = [];
            res.forEach((yr) => {
              const loc = Array.isArray(yr) ? yr[pi] : null;
              if (!loc || !loc.daily) return;
              loc.daily.time.forEach((t, i) => {
                if (Math.abs(+t.slice(8, 10) - d) > 1) return;
                const D = loc.daily;
                if (D.temperature_2m_max[i] != null) tx.push(D.temperature_2m_max[i]);
                if (D.temperature_2m_min[i] != null) tn.push(D.temperature_2m_min[i]);
                if (D.precipitation_sum[i] != null) rn.push(D.precipitation_sum[i]);
                if (D.wind_speed_10m_max[i] != null) wd.push(D.wind_speed_10m_max[i]);
              });
            });
            if (tx.length) { ok++; data[p.id][d] = { tmax: avg(tx), tmin: avg(tn), rain: Math.round((100 * rn.filter((v) => v >= 1).length) / (rn.length || 1)), wind: avg(wd) }; }
          }
        });
        if (ok > 40) { store.set("vb_wx_typ", { at: Date.now(), data }); changed = true; }
      }
      const fc = store.get("vb_wx_fc", null);
      const now = nowICT().real;
      const toStart = (new Date("2026-12-16T00:00:00+07:00") - now) / 864e5;
      const toEnd = (new Date("2026-12-27T00:00:00+07:00") - now) / 864e5;
      if (toStart <= 15.5 && toEnd > 0 && (!fc || Date.now() - fc.at > 3 * 3600e3)) {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?${omq()}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max&forecast_days=16`);
        const arr = await r.json();
        if (Array.isArray(arr)) {
          const data = {};
          PLACES.forEach((p, pi) => {
            const D = arr[pi] && arr[pi].daily; data[p.id] = {};
            if (D) D.time.forEach((t, i) => (data[p.id][t] = { code: D.weather_code[i], tmax: D.temperature_2m_max[i], tmin: D.temperature_2m_min[i], pop: D.precipitation_probability_max[i], mm: D.precipitation_sum[i], wind: D.wind_speed_10m_max[i] }));
          });
          store.set("vb_wx_fc", { at: Date.now(), data }); changed = true;
        }
      }
    } catch (e) { /* offline or service busy — keep saved data */ }
    wxLoading = false;
    if (changed) { const tab = (location.hash.replace("#", "") || "today").split("/")[0]; if (["today", "day", "essentials"].includes(tab)) render(true); }
  }
  function wxFor(day, pid) {
    const fc = store.get("vb_wx_fc", null);
    const f = fc && fc.data[pid] && fc.data[pid][day.date];
    if (f && f.tmax != null) return Object.assign({ src: "forecast", at: fc.at }, f);
    const t = store.get("vb_wx_typ", null);
    const ty = t && t.data[pid] && t.data[pid][+day.date.slice(8)];
    return ty ? Object.assign({ src: "typical" }, ty) : null;
  }
  function wxIcon(w) {
    if (w.src === "forecast") {
      const c = w.code;
      if (c === 0) return ["☀", "Clear"]; if (c <= 2) return ["🌤", "Mostly sunny"]; if (c === 3) return ["☁", "Cloudy"];
      if (c === 45 || c === 48) return ["🌫", "Mist / fog"]; if (c >= 51 && c <= 57) return ["🌦", "Drizzle"];
      if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return ["🌧", "Rain / showers"]; if (c >= 95) return ["⛈", "Thunderstorms"];
      return ["⛅", "Mixed"];
    }
    return w.rain >= 50 ? ["🌧", "Often rainy"] : w.rain >= 25 ? ["🌦", "Some showers"] : ["⛅", "Mostly dry"];
  }
  function wearAdvice(w, place, dayN) {
    const hi = w.tmax, lo = w.tmin, a = [];
    const rain = w.src === "forecast" ? (w.pop || 0) : w.rain;
    if (hi <= 18) a.push("Cool all day — sweater or light jacket, long trousers, closed shoes.");
    else if (lo <= 17) a.push(`Cool morning and evening (about ${Math.round(lo)}°C), milder in the afternoon — dress in layers: T-shirt plus a sweater or light jacket.`);
    else if (hi >= 31) a.push("Hot — light, breathable cotton, a cap, sunscreen and water.");
    else if (hi >= 27) a.push("Warm — light cotton clothes; carry a thin layer for air-conditioning.");
    else a.push("Mild — light clothes, plus a thin layer for the evening.");
    if (rain >= 50) a.push("Rain likely — umbrella or rain jacket, and shoes that can get wet.");
    else if (rain >= 25) a.push("Chance of showers — keep a compact umbrella in the bag.");
    if (place.kind === "water") a.push("Windier on deck — an extra layer for the evening.");
    else if ((w.wind || 0) >= 30) a.push("Breezy — a windproof layer helps.");
    if (place.kind === "mountain") a.push("It feels like a hill station up there — wear the layers, don't just pack them.");
    if (dayN === 10 && place.id === "bangkok") a.push("Grand Palace day: shoulders and knees covered.");
    return a.join(" ");
  }
  function wxItemHTML(day, pid) {
    const p = placeById(pid), w = wxFor(day, pid);
    if (!w) return "";
    const [ic, desc] = wxIcon(w);
    const src = w.src === "forecast"
      ? `Live forecast · updated ${new Date(w.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
      : "Typical for this date · past 10 years";
    const rainTxt = w.src === "forecast" ? `Rain chance ${w.pop == null ? "—" : w.pop + "%"}` : `Rain on ${w.rain}% of past years`;
    return `<div class="card wx"><div class="wxhead"><div><div class="eyebrow">${esc(p.name)} · ${esc(day.label)}</div><div class="wxsrc">${src}</div></div><div class="wxicon" title="${desc}">${ic}</div></div>
      <div class="wxtemp">${Math.round(w.tmax)}°<span> / ${Math.round(w.tmin)}°C</span></div>
      <div class="wxmeta">${desc} · ${rainTxt} · Wind up to ${Math.round(w.wind || 0)} km/h</div>
      ${p.note ? `<div class="wxnote">${esc(p.note)}</div>` : ""}
      <div class="wxwear"><b>What to wear</b> ${esc(wearAdvice(w, p, day.n))}</div></div>`;
  }
  function weatherHTML(day) {
    const items = day.places.map((pid) => wxItemHTML(day, pid)).join("");
    return items || `<div class="card wx"><div class="muted" style="font-size:14px">Weather appears the first time the app is opened with internet.</div></div>`;
  }
  function weatherEssentialsHTML() {
    const rows = PLACES.map((p) => {
      const ds = DAYS.filter((d) => d.places.includes(p.id));
      const ws = ds.map((d) => wxFor(d, p.id)).filter(Boolean);
      if (!ws.length) return "";
      const agg = { tmax: Math.max(...ws.map((w) => w.tmax)), tmin: Math.min(...ws.map((w) => w.tmin)), wind: Math.max(...ws.map((w) => w.wind || 0)),
        src: ws.some((w) => w.src === "forecast") ? "forecast" : "typical" };
      agg.rain = Math.max(...ws.map((w) => (w.src === "forecast" ? w.pop || 0 : w.rain))); agg.pop = agg.rain;
      const dates = ds.length > 1 ? `${ds[0].label.replace(/ Dec/, "")} – ${ds[ds.length - 1].label}` : ds[0].label;
      return `<div class="wxrow"><div class="wxrow-h"><b>${esc(p.name)}</b><span>${esc(dates)}</span></div>
        <div class="wxrow-t">${Math.round(agg.tmin)}–${Math.round(agg.tmax)}°C · rain up to ${agg.rain}% · ${agg.src === "forecast" ? "forecast" : "typical"}</div>
        <div class="wxrow-w">${esc(wearAdvice(agg, p, 0))}</div></div>`;
    }).join("");
    return (rows || `<p class="muted">Open the app once with internet to load the weather for each stop.</p>`) +
      `<div class="muted" style="font-size:11.5px;margin-top:10px">Each day page shows that day's weather for exactly where you'll be. Up to about 15 days ahead it's the live forecast; before that, the average of the same dates over the past 10 years. Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (includes Copernicus ERA5 data).</div>`;
  }

  /* ---------------- HIDDEN GEMS ---------------- */
  const GEMS = T.gems;
  const GEM_CITIES = [...new Set(GEMS.map((g) => g.city))];
  function markBy(id) { const r = getChecks()[id]; return r && r.done && r.by ? r.by : ""; }
  function gemCardHTML(g, compact) {
    const want = isDone("gw-" + g.id), vis = isDone("gv-" + g.id);
    const wb = markBy("gw-" + g.id), vb = markBy("gv-" + g.id);
    return `<div class="card gem ${vis ? "visited" : ""}">
      <div class="eyebrow">${esc(g.cat)} · ${esc(g.city)}</div>
      <h3>${esc(g.name)}</h3>${g.local ? `<div class="gemlocal">${esc(g.local)}</div>` : ""}
      <p class="why">${esc(g.why)}</p>
      ${compact ? `<div class="gemfit"><b>Fits our plan:</b> ${esc(g.fits)} · ${esc(g.time)}</div>` : `<table class="t gemt">
        <tr><td>Where</td><td>${esc(g.where)}</td></tr><tr><td>From our hotel</td><td>${esc(g.from)}</td></tr>
        <tr><td>Time needed</td><td>${esc(g.time)}</td></tr><tr><td>Best time</td><td>${esc(g.when)}</td></tr>
        <tr><td>Fits our plan</td><td>${esc(g.fits)}</td></tr><tr><td>Cost</td><td>${esc(g.cost)}</td></tr><tr><td>Effort</td><td>${esc(g.effort)}</td></tr></table>`}
      <div class="btnrow"><button class="btn sm ${want ? "solid" : ""}" data-mark="gw-${g.id}">${want ? "★ Want to go" : "☆ Want to go"}</button>
        <button class="btn sm ${vis ? "solid" : ""}" data-mark="gv-${g.id}">${vis ? "✓ Visited" : "Mark visited"}</button>
        <a class="btn sm" href="${mapsLink(g.map)}" target="_blank" rel="noopener">Map</a></div>
      ${wb || vb ? `<div class="gemwho">${wb ? `★ ${esc(wb)}` : ""}${wb && vb ? " · " : ""}${vb ? `✓ visited · ${esc(vb)}` : ""}</div>` : ""}
    </div>`;
  }
  let gemMark = "All";
  function viewGems(city) {
    city = city ? decodeURIComponent(city) : "All";
    let list = GEMS.filter((g) => city === "All" || g.city === city);
    if (gemMark === "Want") list = list.filter((g) => isDone("gw-" + g.id));
    if (gemMark === "Visited") list = list.filter((g) => isDone("gv-" + g.id));
    const wantN = GEMS.filter((g) => isDone("gw-" + g.id)).length, visN = GEMS.filter((g) => isDone("gv-" + g.id)).length;
    return `<div class="sec" style="padding-top:calc(var(--safe-t) + 34px)"><div class="seg"><a href="#journey">Days</a><a class="on" href="#gems">Hidden gems</a></div>
      <div class="eyebrow" style="margin-top:22px">Off the beaten path</div><h2 style="font-size:44px;margin-bottom:6px">Hidden <em class="serif" style="color:var(--gold2)">Gems</em></h2>
      <div class="muted">${GEMS.length} researched spots near our route — easy on the legs, most within minutes of our hotels. ${wantN} on the wish list · ${visN} visited.</div>
      <div class="filters" style="margin-top:16px">${["All", ...GEM_CITIES].map((c) => `<a class="fchip ${c === city ? "on" : ""}" href="#gems${c === "All" ? "" : "/" + encodeURIComponent(c)}">${c === "Ho Chi Minh City" ? "Saigon" : c}</a>`).join("")}</div>
      <div class="filters" style="margin-top:8px">${[["All", "Everything"], ["Want", "★ Want to go"], ["Visited", "✓ Visited"]].map(([k, l]) => `<button data-gemmark="${k}" class="${gemMark === k ? "on" : ""}">${l}</button>`).join("")}</div>
    </div>
    <div class="sec" style="padding-top:6px"><div class="cards">${list.map((g) => gemCardHTML(g)).join("") || `<div class="card empty"><div class="serif">Nothing here yet</div><p>Tap ☆ Want to go on any gem to build the family wish list.</p></div>`}</div></div>`;
  }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-gemmark]"); if (b) { gemMark = b.dataset.gemmark; render(true); } });
  const gemsForDay = (n) => GEMS.filter((g) => g.days.includes(n));

  /* ---------------- SHOPPING (Day 11 outlets + Thai VAT refund) ---------------- */
  const SHOP = T.shopping;
  function outletCardHTML(o) {
    const want = isDone("gw-" + o.id), wb = markBy("gw-" + o.id);
    return `<div class="card gem"><div class="eyebrow">Outlet · ${esc(o.tag)}</div><h3>${esc(o.name)}</h3>
      <table class="t gemt">
        <tr><td>Brands</td><td>${esc(o.brands)}</td></tr><tr><td>Where</td><td>${esc(o.where)}</td></tr>
        <tr><td>To the airport</td><td>${esc(o.fromAirport)}</td></tr><tr><td>From our hotel</td><td>${esc(o.fromHotel)}</td></tr>
        <tr><td>Hours</td><td>${esc(o.hours)}</td></tr><tr><td>Getting there</td><td>${esc(o.getting)}</td></tr><tr><td>VAT refund</td><td>${esc(o.vat)}</td></tr></table>
      <div class="btnrow"><button class="btn sm ${want ? "solid" : ""}" data-mark="gw-${o.id}">${want ? "★ We're going" : "☆ Pick this one"}</button>
        <a class="btn sm" href="${mapsLink(o.map)}" target="_blank" rel="noopener">Map</a></div>
      ${wb ? `<div class="gemwho">★ ${esc(wb)}</div>` : ""}</div>`;
  }
  function vatHTML() {
    return `<ol class="vat">${SHOP.vat.map(([h, d]) => `<li><b>${esc(h)}</b><span>${esc(d)}</span></li>`).join("")}</ol>
      <div class="note">At Suvarnabhumi the VAT Refund office for the customs stamp is in the departure hall (4th floor); the refund itself is collected after immigration. Rules can change — check the signs on the day.</div>`;
  }
  function shoppingHTML(full) {
    return `<div class="sec" id="shop-anchor"><div class="eyebrow">Last afternoon · optional</div><h2>Outlet shopping near the airport</h2>
      <p class="muted" style="margin-top:-6px">Both outlets are 10–15 minutes from Suvarnabhumi, so you can shop after check-out and go straight to the 22:15 flight. Genuine brands at outlet prices, plus up to about 5–6% VAT back.</p>
      <div class="cards">${SHOP.outlets.map(outletCardHTML).join("")}</div>
      <h3>Suggested timing</h3><div class="card"><ul class="tl">${SHOP.plan.map(([t, x]) => `<li class="plan"><div class="time">${esc(t)}</div><div class="txt">${esc(x)}</div></li>`).join("")}</ul></div>
      <h3>Getting the VAT back — 5 steps</h3><div class="card">${vatHTML()}</div>
      <h3>Good to know</h3><div class="card"><ul class="rows">${SHOP.tips.map((t) => `<li><div class="d" style="color:#e6ddcf">${esc(t)}</div></li>`).join("")}</ul></div>
      ${full ? `<div class="note">${esc(SHOP.vietnam)}</div>` : ""}</div>`;
  }

  /* ---------------- BOOKED (vouchers) ---------------- */
  function bookedCardHTML(b, compact) {
    const contacts = (b.contacts || []).map((c) => `<a class="btn sm" href="${telHref(c.tel)}">${c.tel.includes("@") ? "Email" : "Call"} · ${esc(c.n)}</a>${c.wa ? `<a class="btn sm" href="${waHref(c.tel)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}`).join("");
    return `<div class="card booked"><div class="bk-kind">✓ Booked · ${esc(b.kind)}</div>
      <div class="bk-title">${esc(b.title)}</div><div class="bk-time">${esc(b.time)}</div>
      ${b.meet ? `<div class="bk-meet"><b>Where:</b> ${esc(b.meet)}</div>` : ""}
      ${!compact && b.incl && b.incl.length ? `<ul class="bk-list">${b.incl.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${!compact && b.note && b.note.length ? b.note.map((x) => `<div class="bk-note">${esc(x)}</div>`).join("") : ""}
      <div class="btnrow">${b.doc ? `<a class="btn sm solid" href="${docLink(b.doc)}" target="_blank" rel="noopener">Open voucher</a>` : ""}${compact ? "" : contacts}</div></div>`;
  }
  function bookedHTML(d, compact) {
    if (!d.booked || !d.booked.length) return "";
    return `<div class="sec o1"><div class="eyebrow">${compact ? "Booked today" : "Booked for this day"}</div>${d.booked.map((b) => bookedCardHTML(b, compact)).join("")}
      ${compact ? `<a class="btn sm" href="#day/${d.n}" style="margin-top:4px">Contacts, inclusions &amp; notes →</a>` : `<div class="note" style="font-size:12.5px">“Open voucher” opens the PDF from our private Google Drive folder — sign in with your own Gmail. Booking numbers are kept only in the PDFs, not on this website.</div>`}</div>`;
  }

  /* ---------------- TODAY ---------------- */
  function viewToday() {
    const ph = phase();
    if (ph === "before") return viewBefore();
    if (ph === "after") return viewAfter();
    const n = nowICT();
    const day = dayByDate(n.date);
    const ni = nowIndex(day);
    const cur = day.schedule[ni], next = day.schedule[ni + 1];
    const tomorrow = DAYS[day.n];
    const h = hotelById(day.hotel);
    const tdacDue = day.n >= 6 && day.n <= 9 && !isDone("tdac");
    let nowBlock;
    if (!cur) nowBlock = `<div class="k"><span class="pulse"></span>First up today</div><div class="t">${esc(next.t)}</div><div class="x">${esc(next.txt)}</div>`;
    else nowBlock = `<div class="k"><span class="pulse"></span>Right now</div><div class="t">${esc(cur.t)}</div><div class="x">${esc(cur.txt)}</div>` +
      (next ? `<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)"><div class="k">Next · ${esc(next.t)}${next.tz === "IST" ? " India time" : ""}</div><div class="x" style="margin-top:4px">${esc(next.txt)}</div></div>`
        : tomorrow ? `<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)"><div class="k">Tomorrow · Day ${tomorrow.n}</div><div class="x" style="margin-top:4px">${esc(tomorrow.title)} — first up at ${esc(tomorrow.schedule[0].t)}</div></div>` : "");
    return heroHTML({ img: day.img, by: day.imgBy, short: true, eyebrow: `Day ${pad(day.n)} of 11 · ${esc(day.label)} · ${esc(day.city)}`, title: esc(day.title), lede: esc(day.tagline) }) +
      `<div class="split"><div class="col-main">
      <div class="sec o2"><div class="eyebrow">Today's rhythm</div><h2>The day, hour by hour</h2>${timelineHTML(day)}</div>
      </div><div class="col-side">
      <div class="sec o1" style="padding-top:8px">
        <div class="card nowcard">${nowBlock}</div>
        ${tdacDue ? `<div class="flag"><div class="h">Thailand arrival card (TDAC)</div><div class="d">Fill it in for all three before Thu 24 Dec at <a href="https://tdac.immigration.go.th/" target="_blank" rel="noopener">tdac.immigration.go.th</a>. Tick it off in Essentials when done.</div></div>` : ""}
        <div class="btnrow">
          ${h && h.local ? `<button class="btn sm" data-driver="${h.id}">Tonight: ${esc(h.city)} hotel</button>` : ""}
          <a class="btn sm" href="#photos">Add today's photos</a>
          <a class="btn sm" href="#day/${day.n}">Full day details</a>
          ${day.n === 11 ? `<a class="btn sm" href="#day/11/shop">🛍 Outlets &amp; VAT refund</a>` : ""}
          ${gemsForDay(day.n).length ? `<a class="btn sm" href="#day/${day.n}/gems">★ ${gemsForDay(day.n).length} hidden gems nearby</a>` : ""}
        </div>
      </div>
      ${bookedHTML(day, true)}
      <div class="sec o1"><div class="eyebrow">Weather today</div>${weatherHTML(day)}</div>
      <div class="sec o3"><div class="eyebrow">Where we sleep tonight</div><div class="card"><div class="h" style="font-family:var(--serif);font-size:22px">${esc(day.sleep)}</div></div></div>
      </div></div>`;
  }

  function countdownParts() {
    const ms = new Date(T.departUTC) - nowICT().real;
    const s = Math.max(0, Math.floor(ms / 1000));
    return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60) };
  }
  function viewBefore() {
    const c = countdownParts();
    return heroHTML({
      img: T.hero, by: T.heroBy,
      eyebrow: "16 – 26 December 2026",
      title: `Vietnam <em>&amp;</em><br>Bangkok`,
      lede: "Eleven days, five cities, three of us.",
      extra: `<div class="count" id="count"><div><div class="num">${c.d}</div><div class="lab">days</div></div><div><div class="num">${pad(c.h)}</div><div class="lab">hours</div></div><div><div class="num">${pad(c.m)}</div><div class="lab">minutes</div></div></div>
      <div class="muted" style="font-size:12px;margin-top:8px">until the 04:10 flight to Hanoi</div>`,
    }) +
      `<div class="split"><div class="col-main"><div class="sec"><div class="eyebrow">Before we fly</div><h2>Things to sort out</h2><div class="card">${checklistHTML()}</div></div></div>
      <div class="col-side"><div class="sec"><div class="eyebrow">At a glance</div><h2>The route</h2>
        <div class="card"><ul class="rows">${DAYS.map((d) => `<li><a href="#day/${d.n}" style="text-decoration:none;color:inherit;display:flex;gap:14px;align-items:baseline">
          <span class="serif" style="font-size:22px;color:var(--gold2);min-width:28px">${pad(d.n)}</span>
          <span><span class="h">${esc(d.title)}</span><span class="d" style="display:block">${esc(d.label)} · ${esc(d.city)}</span></span></a></li>`).join("")}</ul></div>
        <div class="btnrow"><a class="btn solid block" href="#journey">Explore the journey</a></div>
      </div></div></div>`;
  }
  function viewAfter() {
    const n = store.get("vb_photos", []).length;
    return heroHTML({ img: T.extraImg, by: T.extraBy, eyebrow: "Vietnam & Bangkok · December 2026", title: "Welcome <em>home</em>", lede: "Eleven days we'll talk about for years." }) +
      `<div class="sec"><div class="card" style="text-align:center"><div class="big">${n}</div><div class="muted">memories in our album</div>
      <div class="btnrow" style="justify-content:center"><a class="btn solid" href="#photos">Open our album</a><a class="btn" href="#journey">Relive each day</a></div></div></div>`;
  }

  /* ---------------- JOURNEY ---------------- */
  function viewJourney() {
    const today = nowICT().date;
    return `<div class="sec" style="padding-top:calc(var(--safe-t) + 34px)"><div class="seg"><a class="on" href="#journey">Days</a><a href="#gems">Hidden gems</a></div><div class="eyebrow" style="margin-top:22px">Eleven days · Five cities</div><h2 style="font-size:44px;margin-bottom:22px">The <em class="serif" style="color:var(--gold2)">Journey</em></h2></div>
    <div class="journey">${DAYS.map((d) => `<a class="dcard ${d.date === today ? "today" : ""}" href="#day/${d.n}">
      <div class="bg" style="background-image:url('${wimg(d.img, 960)}')"></div>
      ${d.date === today ? `<span class="badge">Today</span>` : ""}
      <div class="n">${pad(d.n)}</div>
      <div class="in"><div class="eyebrow">${esc(d.label)} · ${esc(d.city)}</div><h3>${esc(d.title)}</h3><div class="tg">${esc(d.tagline)}</div></div>
    </a>`).join("")}</div>`;
  }

  /* ---------------- DAY ---------------- */
  function viewDay(n) {
    const d = DAYS[n - 1]; if (!d) return viewJourney();
    const prev = DAYS[n - 2], next = DAYS[n];
    const h = hotelById(d.hotel);
    const flags = d.bookings.filter((b) => b.flag), books = d.bookings.filter((b) => !b.flag);
    const photos = store.get("vb_photos", []).filter((p) => +p.day === d.n);
    return heroHTML({ img: d.img, by: d.imgBy, short: true, back: "#journey", eyebrow: `Day ${pad(d.n)} · ${esc(d.label)} · ${esc(d.city)}`, title: esc(d.title), lede: esc(d.tagline) }) +
      `${flags.map((f) => `<div class="flagwrap"><div class="flag"><div class="h">${esc(f.type.replace(/^Flag:\s*/i, ""))}</div><div class="d">${esc(f.detail)}</div></div></div>`).join("")}
      <div class="split"><div class="col-main"><div class="sec o2"><div class="eyebrow">Hour by hour</div><h2>The day</h2>${timelineHTML(d)}</div></div><div class="col-side">
      ${bookedHTML(d, false)}
      <div class="sec o1"><div class="eyebrow">Tonight</div><div class="card"><div style="font-family:var(--serif);font-size:23px">${esc(d.sleep)}</div>
        ${h ? `<div class="muted" style="font-size:13.5px;margin-top:4px">${esc(h.address)}</div><div class="btnrow">${h.local ? `<button class="btn sm" data-driver="${h.id}">Show the driver</button>` : ""}<a class="btn sm" href="${mapsLink(h.map)}" target="_blank" rel="noopener">Map</a></div>` : ""}
      </div></div>
      <div class="sec o1"><div class="eyebrow">Weather &amp; what to wear</div>${weatherHTML(d)}</div>
      <div class="sec o3"><div class="eyebrow">Getting around</div><h2>How to get there</h2><div class="card"><ul class="rows">${d.travel.map((t) => `<li><div class="h">${esc(t.place)}</div><div class="d">${esc(t.how)}</div><a href="${mapsLink(t.place.replace(/\(transfer\)/i, "") + ", " + d.city)}" target="_blank" rel="noopener" style="font-size:12px">Map →</a></li>`).join("")}</ul></div></div>
      <div class="sec o4"><div class="eyebrow">Where to eat</div><h2>Lunch &amp; dinner</h2><div class="food">
        ${["Lunch", "Dinner"].map((m) => d.food[m].length ? `<div class="card"><div class="meal">${m}</div><ul>${d.food[m].map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>` : "").join("")}
      </div><div class="note">Restaurant names are suggestions — check opening hours on the day. See the Dish decoder in Essentials for what's in each dish.</div></div>
      <div class="sec o5"><div class="eyebrow">Bookings</div><h2>What's booked</h2><div class="card"><ul class="rows">${books.map((b) => `<li><div class="d" style="color:#e5ddcf">${esc(b.detail)}</div></li>`).join("")}</ul></div></div>
      </div></div>
      ${d.n === 11 ? shoppingHTML(false) : ""}
      ${gemsForDay(d.n).length ? `<div class="sec" id="gems-anchor"><div class="eyebrow">Off the beaten path</div><h2>Hidden gems nearby</h2><div class="cards">${gemsForDay(d.n).map((g) => gemCardHTML(g, true)).join("")}</div><a class="btn sm" style="margin-top:12px" href="#gems/${encodeURIComponent(gemsForDay(d.n)[0].city)}">All ${esc(gemsForDay(d.n)[0].city)} gems with full details →</a></div>` : ""}
      ${photos.length ? `<div class="sec"><div class="eyebrow">Our photos from this day</div><div class="masonry" style="margin-top:12px">${photos.slice(0, 6).map((p) => `<button data-open="${esc(p.id)}"><img loading="lazy" src="${thumb(p.id, 600)}" onerror="this.onerror=null;this.src='${thumbAlt(p.id, 600)}'" alt=""></button>`).join("")}</div><a class="btn sm" href="#photos" style="margin-top:6px">See all ${photos.length}</a></div>` : ""}
      <div class="daynav">${prev ? `<a href="#day/${prev.n}">← Day ${prev.n}<b>${esc(prev.title)}</b></a>` : "<span></span>"}${next ? `<a class="r" href="#day/${next.n}">Day ${next.n} →<b>${esc(next.title)}</b></a>` : "<span></span>"}</div>`;
  }

  /* ---------------- STAYS & FLIGHTS ---------------- */
  function viewStays() {
    return `<div class="sec" style="padding-top:calc(var(--safe-t) + 34px)"><div class="eyebrow">Getting there</div><h2 style="font-size:40px">Flights</h2>
      <div class="cards">${T.flights.map((f) => `<div class="card flight">
        <div class="eyebrow">Day ${f.day} · ${esc(f.date)}${f.airline ? " · " + esc(f.airline) : ""}</div>
        <div class="route"><div class="code">${esc(f.fromCode)}</div><div class="line"></div><div class="code">${esc(f.toCode)}</div></div>
        <div class="tm"><div><b>${esc(f.dep)}</b>${esc(f.from)}${f.depTz ? `<br><small>${esc(f.depTz)}</small>` : ""}</div><div style="text-align:right"><b>${esc(f.arr)}</b>${esc(f.to)}${f.arrTz ? `<br><small>${esc(f.arrTz)}</small>` : ""}</div></div>
        ${f.seats ? `<div style="font-size:13.5px;margin-top:10px;color:#e1d8ca">Seats ${esc(f.seats)} · ${esc(f.bags)}</div>` : ""}
        ${f.via ? `<div class="muted" style="font-size:12.5px;margin-top:6px">Booked on ${esc(f.via)}</div>` : ""}
        ${f.doc ? `<div class="btnrow"><a class="btn sm" href="${docLink(f.doc)}" target="_blank" rel="noopener">Open ticket</a></div>` : ""}
        ${f.flag ? `<div class="flag" style="margin-bottom:0"><div class="d">${esc(f.flag)}</div></div>` : ""}
      </div>`).join("")}</div>
      <div class="note">Times are local unless marked. Vietnam and Thailand are both 1 hr 30 min ahead of India.</div>
      <div class="btnrow"><a class="btn sm solid" href="${DOCS_FOLDER || docLink("AAA VB Personal Travel Doc")}" target="_blank" rel="noopener">All travel documents (private Drive)</a></div>
    </div>
    <div class="rule"></div>
    <div class="sec"><div class="eyebrow">Where we sleep</div><h2 style="font-size:40px">Stays</h2>
      <div class="cards">${T.hotels.map((h) => `<div class="card hotel">
        <div class="eyebrow">${esc(h.city)} · ${esc(h.dates)}</div>
        <h3>${esc(h.name)}</h3>
        <div class="muted" style="font-size:14px">${esc(h.address)}</div>
        ${h.room ? `<div style="font-size:13.5px;margin-top:8px;color:var(--gold2)">${esc(h.room)}</div>` : ""}
        <div style="font-size:14px;margin-top:10px;color:#e1d8ca">${esc(h.note)}</div>
        ${h.via ? `<div class="muted" style="font-size:12.5px;margin-top:8px">Booked on ${esc(h.via)}</div>` : ""}
        <div class="btnrow">${h.local ? `<button class="btn sm solid" data-driver="${h.id}">Show the driver</button>` : ""}<a class="btn sm" href="${mapsLink(h.map)}" target="_blank" rel="noopener">Map</a>${h.phone ? `<a class="btn sm" href="tel:${h.phone.replace(/\s/g, "")}">Call</a>` : ""}${h.doc ? `<a class="btn sm" href="${docLink(h.doc)}" target="_blank" rel="noopener">Open voucher</a>` : ""}</div>
      </div>`).join("")}</div>
    </div>`;
  }

  /* ---------------- PHOTOS ---------------- */
  const thumb = (id, w) => `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w${w}`;
  const thumbAlt = (id, w) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w}`;
  let photoFilter = "All";
  let loadingList = false;

  async function refreshPhotos(silent) {
    if (!SCRIPT || loadingList) return;
    loadingList = true;
    try {
      const r = await fetch(SCRIPT + "?action=list&t=" + Date.now(), { redirect: "follow" });
      const j = await r.json();
      if (j.ok) { store.set("vb_photos", j.photos || []); if (location.hash.startsWith("#photos") || location.hash.startsWith("#day")) render(true); }
      else if (!silent) toast("Couldn't load photos: " + (j.error || "unknown"));
    } catch (e) { if (!silent) toast("Offline — showing saved photos"); }
    loadingList = false;
  }

  function currentTripDay() {
    const d = dayByDate(nowICT().date);
    return d ? d.n : 1;
  }

  function viewPhotos() {
    const photos = store.get("vb_photos", []);
    const who = store.get("vb_who", "");
    const head = `<div class="sec" style="padding-top:calc(var(--safe-t) + 34px)"><div class="eyebrow">Our memories</div><h2 style="font-size:44px;margin-bottom:6px">The <em class="serif" style="color:var(--gold2)">Album</em></h2>
      <div class="muted">${photos.length} photo${photos.length === 1 ? "" : "s"} from the three of us</div></div>`;
    if (!SCRIPT) {
      return head + `<div class="sec"><div class="card empty"><div class="serif">The album isn't connected yet</div><p>Paste the Google script link into <b>config.js</b> (Step 3 of the setup guide) and this page will come alive.</p></div></div>`;
    }
    const filters = ["All", ...T.family];
    const shown = photos.filter((p) => photoFilter === "All" || p.by === photoFilter);
    const byDay = {};
    shown.forEach((p) => (byDay[p.day] = byDay[p.day] || []).push(p));
    return head + `<div class="sec" style="padding-top:14px"><div class="card uploader">
        <div class="eyebrow">Add photos</div>
        <div class="who">${T.family.map((f) => `<button data-who="${f}" class="${who === f ? "on" : ""}">${f}</button>`).join("")}</div>
        <select class="field" id="upDay">${DAYS.map((d) => `<option value="${d.n}" ${d.n === currentTripDay() ? "selected" : ""}>Day ${d.n} · ${esc(d.label)} · ${esc(d.city)}</option>`).join("")}</select>
        <input class="field" id="upCap" placeholder="Caption (optional)" maxlength="140">
        <label class="filelab"><input type="file" id="upFiles" accept="image/*" multiple>＋ Choose photos</label>
        <div class="qlist" id="qlist"></div>
      </div>
      <div class="btnrow" style="justify-content:space-between"><div class="filters">${filters.map((f) => `<button data-filter="${f}" class="${photoFilter === f ? "on" : ""}">${f}</button>`).join("")}</div>
      <button class="btn sm" id="refresh">↻</button></div>
      ${shown.length ? "" : `<div class="card empty" style="margin-top:16px"><div class="serif">No photos yet</div><p>Choose your name, pick the day and add your first memory.</p></div>`}
      ${Object.keys(byDay).sort((a, b) => a - b).map((k) => { const d = DAYS[k - 1]; const ps = byDay[k].sort((a, b) => a.ts - b.ts); return `<div class="gallery-day"><h3>Day ${k} · ${esc(d ? d.city : "")}<small>${ps.length}</small></h3>
        <div class="masonry">${ps.map((p) => `<button data-open="${esc(p.id)}"><img loading="lazy" src="${thumb(p.id, 600)}" onerror="this.onerror=null;this.src='${thumbAlt(p.id, 600)}'" alt="${esc(p.caption || "")}"><span class="by">${esc(p.by || "")}</span></button>`).join("")}</div></div>`; }).join("")}
    </div>`;
  }

  function bindPhotos() {
    app.querySelectorAll("[data-who]").forEach((b) => (b.onclick = () => { store.set("vb_who", b.dataset.who); render(true); }));
    app.querySelectorAll("[data-filter]").forEach((b) => (b.onclick = () => { photoFilter = b.dataset.filter; render(true); }));
    const rf = app.querySelector("#refresh"); if (rf) rf.onclick = () => { toast("Refreshing…", 1200); refreshPhotos(); };
    const inp = app.querySelector("#upFiles"); if (inp) inp.onchange = () => uploadFiles([...inp.files]);
  }

  function askCode() {
    let code = store.get("vb_code", "");
    if (!code) {
      code = (prompt("Family code (only needed the first time on this phone):") || "").trim();
      if (code) store.set("vb_code", code);
    }
    return code;
  }

  function resizeImage(file, max = 2048, q = 0.85) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        let w = im.naturalWidth, h = im.naturalHeight;
        const s = Math.min(1, max / Math.max(w, h));
        w = Math.round(w * s); h = Math.round(h * s);
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        c.getContext("2d").drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", q).split(",")[1]);
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This photo format couldn't be read")); };
      im.src = url;
    });
  }

  let uploading = false;
  async function uploadFiles(files) {
    if (!files.length || uploading) return;
    const who = store.get("vb_who", "");
    if (!who) { toast("First tap your name"); return; }
    const code = askCode(); if (!code) return;
    const day = +app.querySelector("#upDay").value;
    const caption = app.querySelector("#upCap").value.trim();
    const q = app.querySelector("#qlist");
    uploading = true;
    q.innerHTML = files.map((f, i) => `<div id="q${i}"><span>${esc(f.name.slice(0, 28))}</span><span>waiting</span></div>`).join("");
    let ok = 0;
    for (let i = 0; i < files.length; i++) {
      const row = q.querySelector("#q" + i + " span:last-child");
      try {
        row.textContent = "preparing…";
        const data = await resizeImage(files[i]);
        row.textContent = "uploading…";
        const r = await fetch(SCRIPT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "upload", code, day, by: who, caption, name: files[i].name, data, taken: files[i].lastModified || Date.now() }) });
        const j = await r.json();
        if (!j.ok) { if (j.error === "bad code") { store.set("vb_code", ""); throw new Error("wrong family code"); } throw new Error(j.error || "failed"); }
        row.textContent = "✓ saved"; ok++;
      } catch (e) { row.textContent = "✗ " + e.message; if (/family code/.test(e.message)) break; }
    }
    uploading = false;
    toast(ok ? `${ok} photo${ok > 1 ? "s" : ""} added to the album` : "Nothing uploaded — check the list");
    if (ok) refreshPhotos(true);
  }

  /* Lightbox */
  function openLightbox(id) {
    const all = store.get("vb_photos", []).slice().sort((a, b) => a.day - b.day || a.ts - b.ts);
    let i = Math.max(0, all.findIndex((p) => p.id === id));
    let timer = null;
    const o = document.createElement("div");
    o.className = "lb";
    o.innerHTML = `<div class="bar"><button class="ib" data-x>×</button><div style="display:flex;gap:8px"><button class="ib" data-play title="Slideshow">▶</button><a class="ib" data-dl target="_blank" rel="noopener" title="Download">↓</a><button class="ib" data-del title="Delete">🗑</button></div></div>
      <div class="stage"><img alt=""></div><div class="cap"></div>`;
    const img = o.querySelector("img"), cap = o.querySelector(".cap");
    function show() {
      const p = all[i]; if (!p) return;
      img.style.opacity = 0;
      img.onload = () => (img.style.opacity = 1);
      img.onerror = () => { img.onerror = null; img.src = thumbAlt(p.id, 2000); };
      img.src = thumb(p.id, 2000);
      const d = DAYS[p.day - 1];
      cap.innerHTML = `<b>${esc(p.caption || (d ? d.title : ""))}</b><br>Day ${p.day}${d ? " · " + esc(d.city) : ""} · by ${esc(p.by || "")} · ${i + 1} of ${all.length}`;
      o.querySelector("[data-dl]").href = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(p.id)}`;
    }
    const go = (k) => { i = (i + k + all.length) % all.length; show(); };
    o.querySelector("[data-x]").onclick = () => { clearInterval(timer); o.remove(); };
    o.querySelector("[data-play]").onclick = (e) => {
      if (timer) { clearInterval(timer); timer = null; e.target.textContent = "▶"; }
      else { timer = setInterval(() => go(1), 4000); e.target.textContent = "❚❚"; }
    };
    o.querySelector("[data-del]").onclick = async () => {
      const p = all[i];
      if (!confirm("Remove this photo from the album?")) return;
      const code = askCode(); if (!code) return;
      try {
        const r = await fetch(SCRIPT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "delete", code, id: p.id }) });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error);
        store.set("vb_photos", store.get("vb_photos", []).filter((x) => x.id !== p.id));
        all.splice(i, 1); toast("Removed");
        if (!all.length) { o.remove(); render(true); return; }
        i = i % all.length; show(); render(true);
      } catch (e) { toast("Couldn't remove: " + e.message); }
    };
    let sx = 0;
    o.querySelector(".stage").addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
    o.querySelector(".stage").addEventListener("touchend", (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
    o.querySelector(".stage").addEventListener("click", (e) => { const x = e.clientX / window.innerWidth; if (x < 0.3) go(-1); else if (x > 0.7) go(1); });
    document.body.appendChild(o);
    show();
  }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) openLightbox(b.dataset.open); });

  /* ---------------- ESSENTIALS ---------------- */
  const E = {
    visa: `<table class="t">
      <tr><td>Vietnam</td><td>Indian passports need a visa. Apply for the <b>e-visa</b> only on the official site <a href="https://evisa.gov.vn" target="_blank" rel="noopener">evisa.gov.vn</a> — USD 25 single entry (you enter Vietnam once). Allow about a week. Print or save the PDF approval for each of you.</td></tr>
      <tr><td>Thailand</td><td>From 15 Sep 2026 Indian passport holders can visit visa-free for up to 30 days. Passport must be valid at least 6 months from arrival. Carry your return ticket and hotel booking.</td></tr>
      <tr><td>Thai arrival card</td><td>The <b>TDAC</b> is free and must be filled in within 72 hours before arrival — so from the afternoon of Mon 21 Dec. <a href="https://tdac.immigration.go.th/" target="_blank" rel="noopener">tdac.immigration.go.th</a>. Avoid look-alike sites that charge a fee.</td></tr>
      <tr><td>Rules change</td><td>Re-check both countries' rules about a week before you fly.</td></tr></table>`,
    weather: `<table class="t">
      <tr><td>Hanoi &amp; Ha Long<br><small class="muted">16–19 Dec</small></td><td>Coolest stop. Typically about 15–21°C, grey and sometimes drizzly; colder on the water at night. Light jacket or sweater, closed shoes.</td></tr>
      <tr><td>Da Nang &amp; Hoi An<br><small class="muted">19–22 Dec</small></td><td>Mild, about 19–25°C. End of the rainy season, so showers are likely. Ba Na Hills is several degrees cooler and can be misty — carry a layer and an umbrella.</td></tr>
      <tr><td>Ho Chi Minh City<br><small class="muted">22–24 Dec</small></td><td>Warm and dry, about 23–32°C. Summer clothes, sunscreen, water.</td></tr>
      <tr><td>Bangkok<br><small class="muted">24–26 Dec</small></td><td>Best season — about 22–32°C, dry. Temple-friendly clothes for the Grand Palace.</td></tr></table>
      <div class="muted" style="font-size:12px;margin-top:8px">Typical December ranges, not a forecast. Check the weather app a day ahead.</div>`,
    dishes: `<p class="muted" style="margin-top:0">What's usually in the dishes on our food list — handy for ordering.</p>
      <table class="t">
      <tr><td>Bún chả</td><td>Grilled <b>pork</b> patties and noodles in broth</td></tr>
      <tr><td>Phở</td><td>Rice noodle soup. Usually <b>beef</b> (phở bò). Ask for <b>phở gà</b> — chicken</td></tr>
      <tr><td>Chả cá Thăng Long</td><td>Turmeric <b>fish</b> with dill, fried at the table</td></tr>
      <tr><td>Bánh mì</td><td>Baguette, usually <b>pork</b>/pâté. Ask for <b>bánh mì gà</b> (chicken) or <b>trứng</b> (egg)</td></tr>
      <tr><td>Bánh xèo</td><td>Crispy pancake, usually <b>pork + shrimp</b>. Say <b>chỉ tôm</b> — shrimp only</td></tr>
      <tr><td>Mì Quảng</td><td>Turmeric noodles, often shrimp + pork. Chicken version: <b>mì Quảng gà</b></td></tr>
      <tr><td>Cao lầu (Hoi An)</td><td>Thick noodles with <b>pork</b> slices</td></tr>
      <tr><td>White rose dumplings</td><td>Shrimp in rice paper — Hoi An speciality</td></tr>
      <tr><td>Cơm gà Hội An</td><td>Hoi An chicken rice — a safe, tasty choice</td></tr>
      <tr><td>Ninh Binh goat (dê)</td><td>Goat meat — red meat. Crispy rice (cơm cháy) on its own is fine</td></tr>
      <tr><td>Bún bò Nam Bộ</td><td><b>Beef</b> noodle salad</td></tr>
      <tr><td>Pad thai</td><td>Usually shrimp or chicken — ask: <b>goong</b> (prawn) or <b>gai</b> (chicken)</td></tr>
      <tr><td>Thai words</td><td>moo = pork · neua = beef · gai = chicken · goong = prawn · pla muek = squid</td></tr>
      <tr><td>Vietnamese words</td><td>heo / lợn = pork · bò = beef · gà = chicken · tôm = shrimp · cá = fish · mực = squid</td></tr>
      </table>`,
    phrases: `<h3 style="margin-top:4px">Vietnamese</h3><table class="t phr">
      <tr><td>Hello</td><td>Xin chào<small>sin chow</small></td></tr>
      <tr><td>Thank you</td><td>Cảm ơn<small>gahm un</small></td></tr>
      <tr><td>How much?</td><td>Bao nhiêu tiền?<small>bow nyew tee-en</small></td></tr>
      <tr><td>Not spicy</td><td>Không cay<small>khom kai</small></td></tr>
      <tr><td>No pork, please</td><td>Không thịt heo<small>khom tit heh-oh (say "thịt lợn" in Hanoi)</small></td></tr>
      <tr><td>No beef</td><td>Không thịt bò<small>khom tit baw</small></td></tr>
      <tr><td>Bill, please</td><td>Tính tiền<small>ting tee-en</small></td></tr>
      <tr><td>Delicious!</td><td>Ngon quá!<small>ngon kwa</small></td></tr>
      <tr><td>Excuse me / sorry</td><td>Xin lỗi<small>sin loy</small></td></tr></table>
      <h3>Thai <span class="muted" style="font-size:14px;font-family:var(--sans)">(men end with "krab", women with "ka")</span></h3><table class="t phr">
      <tr><td>Hello</td><td>Sawasdee krab / ka</td></tr>
      <tr><td>Thank you</td><td>Khob khun krab / ka</td></tr>
      <tr><td>How much?</td><td>Tao rai?</td></tr>
      <tr><td>Not spicy</td><td>Mai phet</td></tr>
      <tr><td>No pork</td><td>Mai sai moo</td></tr>
      <tr><td>No beef</td><td>Mai sai neua</td></tr>
      <tr><td>Bill, please</td><td>Check bin</td></tr>
      <tr><td>Delicious!</td><td>Aroi mak</td></tr>
      <tr><td>No problem</td><td>Mai pen rai</td></tr></table>`,
    around: `<table class="t">
      <tr><td>Grab</td><td>The easiest way to move around in both countries — fixed price shown before you book, pay by card. Install and add a card before the trip.</td></tr>
      <tr><td>Crossing streets</td><td>In Vietnam, walk slowly and steadily — motorbikes flow around you. Don't run or stop suddenly.</td></tr>
      <tr><td>Bangkok</td><td>Our hotel is near BTS Asok and MRT Sukhumvit. MRT goes direct to Sanam Chai (Grand Palace, Wat Pho) and Wat Mangkon (Chinatown). Use river boats on the Chao Phraya.</td></tr>
      <tr><td>Hotel cards</td><td>Use "Show the driver" in Stays — it shows the address in Vietnamese or Thai.</td></tr></table>`,
    phone: `<table class="t">
      <tr><td>Data</td><td>Buy a Vietnam + Thailand (or Southeast Asia) eSIM before flying, or a local SIM at the airport. An Indian roaming pack also works.</td></tr>
      <tr><td>Offline</td><td>Open this website once on Wi-Fi — the itinerary then works without signal. Download offline Google Maps for each city.</td></tr>
      <tr><td>Power</td><td>Both countries use 220V. Indian two-pin round chargers usually fit; carry one universal adapter for three-pin plugs.</td></tr>
      <tr><td>Time</td><td>Vietnam and Thailand are both 1 hr 30 min ahead of India.</td></tr></table>`,
    etiquette: `<table class="t">
      <tr><td>Temples</td><td>Cover shoulders and knees — no shorts, sleeveless tops or ripped jeans. Grand Palace is strict; carry a scarf or light trousers. Remove shoes where asked.</td></tr>
      <tr><td>Christmas Day</td><td>Grand Palace and Wat Pho will be busy on Fri 25 Dec — go early.</td></tr>
      <tr><td>Money tips</td><td>Vietnamese notes have many zeros. The 20,000 and 500,000 notes are both blue — check before paying.</td></tr>
      <tr><td>Water</td><td>Drink bottled water. Ice in restaurants and cafés is generally factory-made.</td></tr>
      <tr><td>Tipping</td><td>Not expected but appreciated — round up, or 20,000–50,000 VND / 20–50 THB for good service.</td></tr></table>`,
    emergency: `<table class="t">
      <tr><td>Vietnam</td><td>Police <a href="tel:113">113</a> · Fire <a href="tel:114">114</a> · Ambulance <a href="tel:115">115</a></td></tr>
      <tr><td>Thailand</td><td>Tourist Police <a href="tel:1155">1155</a> · Ambulance <a href="tel:1669">1669</a> · Police <a href="tel:191">191</a></td></tr>
      <tr><td>Embassy of India, Hanoi</td><td>Emergency <a href="tel:+84913089165">+84 913 089 165</a> (also WhatsApp)<br>58-60 Tran Hung Dao Street, Hanoi</td></tr>
      <tr><td>Consulate General of India, Ho Chi Minh City</td><td>Emergency <a href="tel:+84917180776">+84 917 180 776</a><br>Office <a href="tel:+842837442400">+84 28 3744 2400</a></td></tr>
      <tr><td>Embassy of India, Bangkok</td><td>24/7 helpline <a href="tel:+66618819218">+66 61 881 9218</a><br>46 Prasarnmitr, Sukhumvit Soi 23 — close to our hotel</td></tr>
      <tr><td>Travel insurance (HDFC ERGO, via Policybazaar)</td><td>From abroad: assistance <a href="tel:+911246656507">+91 124 665 6507</a> · claims <a href="tel:+911246166633">+91 124 616 6633</a><br>In India (toll-free): 1800-208-8787 · claims 1800-258-5881<br>Email travelclaims@hdfcergo.com · policy PDFs in our Drive folder</td></tr>
      <tr><td>Lost passport</td><td>Report at the local police station first, then go to the Embassy for an Emergency Certificate. Keep photos of passports in your phone.</td></tr></table>`,
    packing: [
      "Passports + e-visa PDFs + printed hotel and flight bookings", "Forex card, a little USD cash, one credit card", "Light jacket / sweater for Hanoi and the boat days",
      "Compact umbrella or rain jacket (Da Nang, Hoi An)", "Comfortable walking shoes + sandals", "Temple clothes: covers shoulders and knees",
      "Swimwear (cruise, hotel pools)", "Universal adapter + power bank", "Sunscreen, sunglasses, cap", "Basic medicines you normally carry + motion-sickness tablets for the boat",
      "Small day bag for the tours", "Insect repellent", "Printouts: e-visas + booking PDFs (phones can die)",
    ],
  };
  const CREDITS = [[T.hero, T.heroBy], ...DAYS.map((d) => [d.img, d.imgBy]), [T.extraImg, T.extraBy]];

  function viewEssentials() {
    const rates = store.get("vb_rates", { VND: 275, THB: 0.36 });
    const pk = store.get("vb_pack", {});
    return `<div class="sec" style="padding-top:calc(var(--safe-t) + 34px)"><div class="eyebrow">Everything else</div><h2 style="font-size:44px">Essentials</h2></div>
    <div class="sec acc-wrap" style="padding-top:0">
      <details class="acc" ${phase() === "before" ? "open" : ""}><summary>Before we fly</summary><div class="body">${checklistHTML()}</div></details>
      <details class="acc"><summary>Visas &amp; entry</summary><div class="body">${E.visa}</div></details>
      <details class="acc"><summary>Money converter</summary><div class="body conv">
        <label>Amount</label><input class="field" id="cvAmt" inputmode="decimal" value="100000">
        <select class="field" id="cvCur"><option value="VND">Vietnamese dong (VND)</option><option value="THB">Thai baht (THB)</option></select>
        <div><span class="big" id="cvOut">—</span></div>
        <div class="btnrow" id="cvQuick" style="margin-top:0"></div>
        <div class="muted" style="font-size:12px">Rates used: ₹1 = <input id="rV" class="field" style="width:80px;padding:4px 8px;font-size:13px;display:inline-block" value="${rates.VND}"> VND · ₹1 = <input id="rT" class="field" style="width:70px;padding:4px 8px;font-size:13px;display:inline-block" value="${rates.THB}"> THB. Approximate (Nov 2026) — edit to today's rate.</div>
      </div></details>
      <details class="acc"><summary>Weather &amp; what to wear</summary><div class="body">${weatherEssentialsHTML()}</div></details>
      <details class="acc"><summary>Shopping &amp; VAT refund</summary><div class="body"><p style="margin-top:0">${esc(SHOP.vietnam)}</p>
        <h3 style="margin-top:12px">Bangkok outlets (Day 11)</h3><p class="muted">${SHOP.outlets.map((o) => esc(o.name) + " — " + esc(o.tag.toLowerCase())).join("<br>")}</p><a class="btn sm" href="#day/11/shop">Full details on Day 11 →</a>
        <h3>Thai VAT refund — 5 steps</h3>${vatHTML()}</div></details>
      <details class="acc"><summary>Dish decoder</summary><div class="body">${E.dishes}</div></details>
      <details class="acc"><summary>Useful phrases</summary><div class="body">${E.phrases}</div></details>
      <details class="acc"><summary>Getting around</summary><div class="body">${E.around}</div></details>
      <details class="acc"><summary>Phone, power &amp; time</summary><div class="body">${E.phone}</div></details>
      <details class="acc"><summary>Temples &amp; local tips</summary><div class="body">${E.etiquette}</div></details>
      <details class="acc"><summary>Emergency contacts</summary><div class="body">${E.emergency}</div></details>
      <details class="acc"><summary>Packing list</summary><div class="body">${E.packing.map((p, i) => `<label class="check ${pk[i] ? "done" : ""}"><input type="checkbox" data-pack="${i}" ${pk[i] ? "checked" : ""}><div class="h">${esc(p)}</div></label>`).join("")}</div></details>
      <details class="acc"><summary>Photo credits</summary><div class="body muted" style="font-size:12.5px">Destination photos from Wikimedia Commons under Creative Commons licences:<br>${CREDITS.map(([f, a]) => `<a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, "_"))}" target="_blank" rel="noopener">${esc(f)}</a> — ${esc(a)}`).join("<br>")}</div></details>
    </div>
    <div class="foot"><div class="serif">Have a beautiful trip</div>Built from our itinerary sheet · bookings added 15 Dec 2026</div>`;
  }
  function bindEssentials() {
    bindChecklist(app);
    app.querySelectorAll("[data-pack]").forEach((el) => el.addEventListener("change", () => { const p = store.get("vb_pack", {}); p[el.dataset.pack] = el.checked; store.set("vb_pack", p); el.closest(".check").classList.toggle("done", el.checked); }));
    const amt = app.querySelector("#cvAmt"), cur = app.querySelector("#cvCur"), out = app.querySelector("#cvOut"), rv = app.querySelector("#rV"), rt = app.querySelector("#rT"), qk = app.querySelector("#cvQuick");
    const QUICK = { VND: [50000, 100000, 200000, 500000, 1000000], THB: [100, 500, 1000, 2000] };
    function calc() {
      const rates = { VND: parseFloat(rv.value) || 275, THB: parseFloat(rt.value) || 0.36 };
      store.set("vb_rates", rates);
      const a = parseFloat(String(amt.value).replace(/,/g, "")) || 0;
      out.textContent = "≈ ₹" + Math.round(a / rates[cur.value]).toLocaleString("en-IN");
      qk.innerHTML = QUICK[cur.value].map((v) => `<button class="btn sm" data-q="${v}">${v.toLocaleString("en-IN")}</button>`).join("");
      qk.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => { amt.value = b.dataset.q; calc(); }));
    }
    [amt, cur, rv, rt].forEach((el) => el && el.addEventListener("input", calc));
    if (amt) { cur.addEventListener("change", () => { amt.value = cur.value === "VND" ? 100000 : 500; calc(); }); calc(); }
  }

  /* ---------------- router ---------------- */
  let countTimer = null;
  function render(keepScroll) {
    const h = location.hash.replace(/^#/, "") || "today";
    const [tab, arg] = h.split("/");
    const y = window.scrollY;
    let html;
    if (tab === "journey") html = viewJourney();
    else if (tab === "day") html = viewDay(+arg);
    else if (tab === "gems") html = viewGems(arg);
    else if (tab === "stays") html = viewStays();
    else if (tab === "photos") html = viewPhotos();
    else if (tab === "essentials") html = viewEssentials();
    else html = viewToday();
    app.innerHTML = `<div class="view">${html}</div>`;
    const active = tab === "day" || tab === "gems" ? "journey" : ["journey", "stays", "photos", "essentials"].includes(tab) ? tab : "today";
    document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === active));
    if (tab === "photos") bindPhotos();
    if (tab === "essentials") bindEssentials();
    if (active === "today") bindChecklist(app);
    clearInterval(countTimer);
    if (active === "today") countTimer = setInterval(() => {
      const el = document.getElementById("count");
      if (el) { const c = countdownParts(); el.querySelectorAll(".num").forEach((n, i) => (n.textContent = i === 0 ? c.d : pad(i === 1 ? c.h : c.m))); }
      else if (phase() === "during") render(true);
    }, 30000);
    if (keepScroll) window.scrollTo(0, y);
    else if (tab === "day" && h.split("/")[2]) { const a = document.getElementById(h.split("/")[2] + "-anchor"); if (a) a.scrollIntoView(); else window.scrollTo(0, 0); }
    else window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", () => { render(); if (location.hash.startsWith("#photos")) refreshPhotos(true); });

  /* offline indicator */
  function net() {
    let el = document.querySelector(".offline");
    if (!navigator.onLine) { if (!el) { el = document.createElement("div"); el.className = "offline"; el.textContent = "Offline · saved copy"; document.body.appendChild(el); } }
    else if (el) el.remove();
  }
  window.addEventListener("online", net); window.addEventListener("offline", net);

  render(); net();
  refreshPhotos(true);
  syncChecks();
  loadWeather();
  window.addEventListener("online", () => { syncChecks(); loadWeather(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { syncChecks(); loadWeather(); } });
  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();
