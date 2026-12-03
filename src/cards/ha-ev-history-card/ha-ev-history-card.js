// HA EV History Card – everything EV Ledger knows about the car's use: what was charged and what it cost, month by month
// or day by day, when in the day you charge, home or away, every charge and every trip with times, battery and distance.
// Claude AI, 2026-12-03 (user: "en Tesla-side … så jeg kan gå nemt ind og se, hvad vi har brugt, og hvornår det er blevet
// brugt … og alt, hvad der nu er at finde").
//
// Data: EV Ledger's `evledger/history` (0.16.3+, every charge and trip). Older EV Ledger: the sensors' latest 20 and the
// year sensor's month list, with a note.

const VERSION = "0.1.1";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v, d = 0) => (v == null || !Number.isFinite(Number(v)) ? "–"
  : Number(v).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }));
const icon = (name, cls = "") => `<ha-icon icon="${name}"${cls ? ` class="${cls}"` : ""}></ha-icon>`;
const pad = (n) => String(n).padStart(2, "0");
const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const MONTHS_LONG = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const dayKey = (d) => `${monthKey(d)}-${pad(d.getDate())}`;
const time = (d) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;
const dateLong = (d) => d.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long" });
const duration = (ms) => {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} t ${pad(m % 60)} min`;
};
const LIST_STEP = 25;

class HAEvHistoryCard extends HTMLElement {
  static getStubConfig(hass) {
    const found = Object.keys(hass?.states || {}).find((id) => /^sensor\..+_charges$/.test(id) && hass.states[id].attributes.charges);
    return { entity: found || "sensor.bil_charges" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: "sensor", integration: "evledger" } } },
        { name: "trips_entity", selector: { entity: { domain: "sensor", integration: "evledger" } } },
        { name: "year_entity", selector: { entity: { domain: "sensor", integration: "evledger" } } },
        { name: "efficiency_entity", selector: { entity: { domain: "sensor", integration: "evledger" } } },
        { name: "performance_entity", selector: { entity: { domain: "sensor", integration: "evledger" } } },
        { name: "title", selector: { text: {} } },
      ],
      computeLabel: (s) => ({
        entity: "Opladninger (sensor.<bil>_charges)", trips_entity: "Ture (sensor.<bil>_trips)",
        year_entity: "Ladeudgifter i år (sensor.<bil>_charging_cost_this_year)",
        efficiency_entity: "Effektivitet (batteriets størrelse)", performance_entity: "Månedsoversigt (km pr. måned)", title: "Titel",
      })[s.name] || s.name,
    };
  }

  setConfig(config) {
    if (!config?.entity) throw new Error("entity mangler (sensor.<bil>_charges fra EV Ledger)");
    this._config = { title: "Forbrug", ...config };
    this._view = this._view || { kind: "year", off: 0, list: "charges", shown: LIST_STEP, pick: null };
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
    }
    this._data = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const st = hass?.states?.[this._config?.entity];
    const sig = st ? `${st.state}|${hass.states[this._tripsId()]?.state}` : "";
    if (sig !== this._sig || !this._data || Date.now() - (this._loadedAt || 0) > 10 * 60000) {
      this._sig = sig;
      this._load();
    }
  }

  getCardSize() { return 12; }

  _tripsId() {
    return this._config.trips_entity || String(this._config.entity).replace(/_charges$/, "_trips");
  }

  _yearId() {
    return this._config.year_entity || String(this._config.entity).replace(/_charges$/, "_charging_cost_this_year");
  }

  _perfId() {
    return this._config.performance_entity || String(this._config.entity).replace(/_charges$/, "_monthly_performance");
  }

  /** Distance and trips per month from EV Ledger's monthly performance sensor (it covers every logged trip). */
  _perfMonths() {
    const out = new Map();
    for (const m of this._hass?.states?.[this._perfId()]?.attributes?.months || []) if (m?.month) out.set(String(m.month), m);
    return out;
  }

  _capacity() {
    const id = this._config.efficiency_entity || String(this._config.entity).replace(/_charges$/, "_efficiency_vs_rated");
    const v = Number(this._hass?.states?.[id]?.attributes?.battery_capacity_kwh ?? this._config.battery_kwh);
    return Number.isFinite(v) && v > 0 ? v : NaN;
  }

  async _load() {
    if (!this._hass || this._loading) return;
    this._loading = true;
    let data = null;
    try {
      const r = await this._hass.callWS({ type: "evledger/history", entity_id: this._config.entity, limit: 5000 });
      data = { charges: r.charges || [], trips: r.trips || [], full: true, currency: r.currency || "DKK" };
    } catch (err) {
      // EV Ledger before 0.16.3: the sensors' latest 20
      const s = this._hass.states;
      data = {
        charges: s[this._config.entity]?.attributes?.charges || [], trips: s[this._tripsId()]?.attributes?.trips || [],
        full: false, currency: s[this._config.entity]?.attributes?.currency || "DKK",
      };
    }
    this._loading = false;
    this._loadedAt = Date.now();
    this._data = this._prepare(data);
    this._render();
  }

  _prepare(data) {
    const charges = data.charges.map((c) => {
      const start = new Date(c.started_at), end = c.ended_at ? new Date(c.ended_at) : null;
      return {
        // A charge counts in the period it finished, as in EV Ledger's own month totals
        ...c, start, end, when: end && !Number.isNaN(end.getTime()) ? end : start, kwh: Number(c.kwh) || 0, price: Number.isFinite(Number(c.price)) ? Number(c.price) : NaN,
        away: c.location_kind === "public" || c.location_kind === "away",
      };
    }).filter((c) => !Number.isNaN(c.start.getTime()));
    const trips = data.trips.map((t) => {
      const start = new Date(t.started_at), end = t.ended_at ? new Date(t.ended_at) : null;
      return { ...t, start, end, km: Number(t.distance_km) || 0 };
    }).filter((t) => !Number.isNaN(t.start.getTime()));
    return { ...data, charges, trips };
  }

  /** The period on show: a year or a month, `off` steps back from now. */
  _range() {
    const v = this._view, now = new Date();
    if (v.kind === "month") {
      const from = new Date(now.getFullYear(), now.getMonth() - v.off, 1);
      const to = new Date(from.getFullYear(), from.getMonth() + 1, 1);
      const days = new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate();
      return { from, to, label: `${MONTHS_LONG[from.getMonth()]} ${from.getFullYear()}`, slots: Array.from({ length: days }, (_, i) => new Date(from.getFullYear(), from.getMonth(), i + 1)), key: dayKey };
    }
    const from = new Date(now.getFullYear() - v.off, 0, 1), to = new Date(from.getFullYear() + 1, 0, 1);
    return { from, to, label: String(from.getFullYear()), slots: Array.from({ length: 12 }, (_, i) => new Date(from.getFullYear(), i, 1)), key: monthKey };
  }

  _inRange(list, r) { return list.filter((x) => (x.when || x.start) >= r.from && (x.when || x.start) < r.to); }

  /** Months from the year sensor (older EV Ledger): {month: {kwh, cost}} for this year and the year before. */
  _sensorMonths() {
    const a = this._hass?.states?.[this._yearId()]?.attributes;
    const out = new Map();
    for (const m of [...(a?.months || []), ...(a?.months_year_before || [])]) if (m?.month) out.set(String(m.month), m);
    return out;
  }

  _slots(r, charges) {
    const now = new Date(), byKey = new Map();
    for (const c of charges) {
      const k = r.key(c.when || c.start), b = byKey.get(k) || { kwh: 0, home: 0, away: 0, cost: 0, n: 0 };
      b.kwh += c.kwh; b[c.away ? "away" : "home"] += c.kwh; b.cost += Number.isFinite(c.price) ? c.price : 0; b.n += 1;
      byKey.set(k, b);
    }
    // Without the full history the year view takes the month totals from the year sensor
    if (!this._data.full && this._view.kind === "year") {
      const months = this._sensorMonths();
      for (const s of r.slots) {
        const m = months.get(monthKey(s));
        if (m && Number(m.charges) > 0) byKey.set(monthKey(s), { kwh: Number(m.kwh) || 0, home: Number(m.kwh) || 0, away: 0, cost: Number(m.cost) || 0, n: Number(m.charges) || 0 });
      }
    }
    return r.slots.map((s) => {
      const k = r.key(s), b = byKey.get(k);
      return { start: s, key: k, future: s > now, ...(b || { kwh: 0, home: 0, away: 0, cost: 0, n: 0 }) };
    });
  }

  _click(e) {
    const q = (s) => e.target.closest?.(s), v = this._view;
    const kind = q("[data-kind]"), step = q("[data-step]"), list = q("[data-list]"), more = q("[data-more]"), bar = q("[data-bar]");
    if (kind) { if (kind.dataset.kind !== v.kind) Object.assign(v, { kind: kind.dataset.kind, off: 0, pick: null, shown: LIST_STEP }); }
    else if (step) Object.assign(v, { off: Math.max(0, v.off + Number(step.dataset.step)), pick: null, shown: LIST_STEP });
    else if (list) Object.assign(v, { list: list.dataset.list, shown: LIST_STEP });
    else if (more) v.shown += LIST_STEP;
    else if (bar) v.pick = v.pick === bar.dataset.bar ? null : bar.dataset.bar;
    else return;
    this._render();
  }

  _render() {
    if (!this.shadowRoot) return;
    const c = this._config, d = this._data;
    if (!d) {
      this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="wrap"><div class="empty">Henter bilens historik…</div></div></ha-card>`;
      return;
    }
    const v = this._view, r = this._range(), charges = this._inRange(d.charges, r), trips = this._inRange(d.trips, r);
    const slots = this._slots(r, charges);
    const kwh = slots.reduce((a, s) => a + s.kwh, 0), cost = slots.reduce((a, s) => a + s.cost, 0);
    const n = slots.reduce((a, s) => a + s.n, 0);
    // Distance: the month list when it has the period, otherwise the trips themselves
    const perf = this._perfMonths(), months = v.kind === "year" ? r.slots.map(monthKey) : [monthKey(r.from)];
    const perfKm = months.reduce((a, k) => a + (Number(perf.get(k)?.distance_km) || 0), 0);
    const perfTrips = months.reduce((a, k) => a + (Number(perf.get(k)?.trip_count) || 0), 0);
    const tripKm = trips.reduce((a, t) => a + t.km, 0);
    const km = d.full || perfKm <= 0 ? Math.max(tripKm, perfKm) : perfKm;
    const tripCount = d.full ? trips.length : Math.max(perfTrips, trips.length);
    // kWh per 100 km and kr per km only over the months where both charging and driving are logged
    let both = { kwh: 0, cost: 0, km: 0 };
    if (v.kind === "year") {
      for (const sl of slots) { const k = Number(perf.get(sl.key)?.distance_km) || 0; if (k > 0 && sl.kwh > 0) both = { kwh: both.kwh + sl.kwh, cost: both.cost + sl.cost, km: both.km + k }; }
    } else if (km > 0) both = { kwh, cost, km };
    const away = charges.reduce((a, x) => a + (x.away ? x.kwh : 0), 0);
    const per100 = both.km > 20 && both.kwh > 0 ? (both.kwh / both.km) * 100 : NaN;
    const krKm = both.km > 20 && both.cost > 0 ? both.cost / both.km : NaN;
    const avgPrice = kwh > 0 && cost > 0 ? cost / kwh : NaN;
    // Same period one step back, for the comparison
    const prevView = { ...v, off: v.off + 1 }, keep = this._view;
    this._view = prevView; const pr = this._range(); const prevSlots = this._slots(pr, this._inRange(d.charges, pr)); this._view = keep;
    // Compare like with like: in the running year only the months so far; the running month is not compared
    const prevKwh = v.kind === "month" && v.off === 0 ? NaN : prevSlots.reduce((a, s, i) => a + (slots[i] && !slots[i].future ? s.kwh : 0), 0);
    const canBack = d.charges.some((x) => x.start < r.from) || (!d.full && v.kind === "year" && v.off < 1);
    const diff = prevKwh > 0 && kwh > 0 && v.off >= 0 ? ((kwh - prevKwh) / prevKwh) * 100 : NaN;

    const max = Math.max(1, ...slots.map((s) => s.kwh), ...(v.kind === "year" ? prevSlots.map((s) => s.kwh) : []));
    const pick = slots.find((s) => s.key === v.pick);
    const bars = slots.map((s, i) => {
      const prev = v.kind === "year" ? prevSlots[i]?.kwh || 0 : 0;
      const h = (x) => `${Math.max(0, Math.min(100, (x / max) * 100)).toFixed(1)}%`;
      const label = v.kind === "year" ? MONTHS[s.start.getMonth()] : (s.start.getDate() === 1 || s.start.getDate() % 5 === 0 ? String(s.start.getDate()) : "");
      const value = s.kwh > 0 && (v.kind === "year" || s.kwh >= max * 0.25) ? num(s.kwh, v.kind === "year" ? 0 : 0) : "";
      return `<button type="button" class="bar ${s.future ? "fut" : ""} ${v.pick === s.key ? "on" : ""}" data-bar="${s.key}" aria-label="${esc(v.kind === "year" ? MONTHS_LONG[s.start.getMonth()] : dateLong(s.start))}: ${num(s.kwh, 1)} kWh">
        <span class="col">${prev > 0 ? `<i class="ghost" style="height:${h(prev)}"></i>` : ""}<i class="home" style="height:${h(s.kwh)}"></i>${s.away > 0 ? `<i class="away" style="height:${h(s.away)}"></i>` : ""}${value ? `<b style="bottom:calc(${h(s.kwh)} + 3px)">${value}</b>` : ""}</span><span class="lab">${label}</span></button>`;
    }).join("");
    const readout = pick
      ? `<div class="read"><b>${esc(v.kind === "year" ? `${MONTHS_LONG[pick.start.getMonth()]} ${pick.start.getFullYear()}` : dateLong(pick.start))}</b><span>${num(pick.kwh, 1)} kWh · ${num(pick.cost)} kr · ${pick.n} opladning${pick.n === 1 ? "" : "er"}${pick.away > 0 ? ` · ${num(pick.away, 1)} kWh ude` : ""}</span></div>`
      : `<div class="read muted">Tryk på en søjle for detaljer.</div>`;

    // When in the day the car charges (kWh by start hour)
    const hours = new Array(24).fill(0);
    for (const x of charges) hours[x.start.getHours()] += x.kwh;
    const hMax = Math.max(1, ...hours);
    const hourBars = hours.map((x, h) => `<i style="height:${((x / hMax) * 100).toFixed(1)}%" title="kl. ${pad(h)}: ${num(x, 1)} kWh"></i>`).join("");
    const night = hours.slice(0, 6).reduce((a, x) => a + x, 0);

    const kpi = (ic, label, value, unit, sub = "") => `<div class="kpi">${icon(ic)}<small>${label}</small><b>${value}<em>${unit}</em></b>${sub ? `<span>${sub}</span>` : ""}</div>`;
    const kpis = [
      kpi("mdi:lightning-bolt", "Ladet", num(kwh, kwh < 100 ? 1 : 0), "kWh", Number.isFinite(diff) ? `<span class="${diff > 0 ? "up" : "down"}">${diff > 0 ? "▲" : "▼"} ${num(Math.abs(diff))} %</span> mod ${v.kind === "year" ? "året" : "måneden"} før` : `${n} opladninger`),
      kpi("mdi:cash", "Kostet", num(cost), "kr", Number.isFinite(avgPrice) ? `snit ${num(avgPrice, 2)} kr/kWh` : ""),
      kpi("mdi:map-marker-distance", "Kørt", km > 0 ? num(km) : "–", "km", tripCount ? `${tripCount} ture` : "ture logges ikke endnu"),
      kpi("mdi:gauge", "Forbrug", Number.isFinite(per100) ? num(per100, 1) : "–", "kWh/100 km", Number.isFinite(krKm) ? `${num(krKm, 2)} kr/km` : ""),
    ].join("");

    const list = v.list === "trips" ? this._tripList(trips) : this._chargeList(charges);
    const note = d.full ? "" : `<p class="note">${icon("mdi:information-outline")}Viser kun de seneste 20 opladninger og ture. Hele historikken kommer, når Home Assistant er genstartet med EV Ledger 0.16.3.</p>`;

    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="wrap">
      <header class="head"><div class="tt">${icon("mdi:car-electric", "hi")}<div><h2>${esc(c.title)}</h2><small>Opladning, udgifter og ture fra EV Ledger</small></div></div>
        <div class="seg">${[["month", "Måned"], ["year", "År"]].map(([k, l]) => `<button type="button" data-kind="${k}" class="${v.kind === k ? "on" : ""}">${l}</button>`).join("")}</div></header>
      <div class="nav"><button type="button" data-step="1" ${canBack ? "" : "disabled"} aria-label="Perioden før">${icon("mdi:chevron-left")}</button><b>${esc(r.label)}</b><button type="button" data-step="-1" ${v.off > 0 ? "" : "disabled"} aria-label="Perioden efter">${icon("mdi:chevron-right")}</button></div>
      <div class="kpis">${kpis}</div>
      <section class="box"><div class="bh"><h3>${v.kind === "year" ? "Pr. måned" : "Pr. dag"}</h3><span class="legend"><i class="lh"></i>Hjemme<i class="la"></i>Ude${v.kind === "year" ? `<i class="lg"></i>Året før` : ""}</span></div>
        <div class="chart ${v.kind}">${bars}</div>${readout}</section>
      <section class="box"><div class="bh"><h3>Hvornår lader I</h3><span class="legend">${hours.some((x) => x > 0) ? `${num((night / hours.reduce((a, x) => a + x, 0)) * 100)} % om natten (kl. 0–6)` : ""}</span></div>
        <div class="hours">${hourBars}</div><div class="hax"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></section>
      <section class="box"><div class="bh"><div class="tabs">${[["charges", `Opladninger · ${charges.length}`], ["trips", `Ture · ${trips.length}`]].map(([k, l]) => `<button type="button" data-list="${k}" class="${v.list === k ? "on" : ""}">${l}</button>`).join("")}</div>
        ${away > 0 ? `<span class="legend">${num(away, 1)} kWh ladet ude</span>` : ""}</div>${list}</section>
      ${note}</div></ha-card>`;
  }

  _grouped(items, row) {
    const shown = items.slice(0, this._view.shown);
    let last = "", html = "";
    for (const x of shown) {
      const k = dayKey(x.start);
      if (k !== last) { html += `<div class="day">${esc(dateLong(x.start))}</div>`; last = k; }
      html += row(x);
    }
    if (!items.length) html = `<div class="empty">Intet i perioden.</div>`;
    if (items.length > shown.length) html += `<button type="button" class="more" data-more>Vis flere (${items.length - shown.length} til)</button>`;
    return `<div class="list">${html}</div>`;
  }

  _chargeList(charges) {
    return this._grouped(charges, (x) => {
      const place = x.away ? (x.operator || x.location_name || "Ude") : (x.location_name && !/^home$/i.test(x.location_name) ? x.location_name : "Hjemme");
      const bat = Number.isFinite(Number(x.start_battery_pct)) && Number.isFinite(Number(x.end_battery_pct)) ? `${num(x.start_battery_pct)} → ${num(x.end_battery_pct)} %` : "";
      const per = x.kwh > 0 && Number.isFinite(x.price) ? `${num(x.price / x.kwh, 2)} kr/kWh` : "";
      return `<div class="row">${icon(x.away ? "mdi:ev-station" : "mdi:home-lightning-bolt", x.away ? "ic away" : "ic")}
        <div class="m"><b>${esc(place)}</b><span>${time(x.start)}${x.end ? `–${time(x.end)}` : ""}${x.end ? ` · ${duration(x.end - x.start)}` : ""}${bat ? ` · ${bat}` : ""}</span></div>
        <div class="v"><b>${num(x.kwh, 1)} kWh</b><span>${Number.isFinite(x.price) ? `${num(x.price, 2)} kr` : "ingen pris"}${per ? ` · ${per}` : ""}</span></div></div>`;
    });
  }

  _tripList(trips) {
    const cap = this._capacity();
    return this._grouped(trips, (t) => {
      const used = Number(t.start_battery_pct) - Number(t.end_battery_pct);
      const kwh = Number.isFinite(used) && Number.isFinite(cap) && used > 0 ? (used / 100) * cap : NaN;
      const temp = Number(t.start_outside_temp_c);
      return `<div class="row">${icon("mdi:car-side", "ic trip")}
        <div class="m"><b>${num(t.km, 1)} km</b><span>${time(t.start)}${t.end ? `–${time(t.end)}` : ""}${t.end ? ` · ${duration(t.end - t.start)}` : ""}${Number.isFinite(temp) ? ` · ${num(temp, 1)}° ude` : ""}</span></div>
        <div class="v"><b>${Number.isFinite(used) ? `${num(t.start_battery_pct)} → ${num(t.end_battery_pct)} %` : "–"}</b><span>${Number.isFinite(kwh) ? `ca. ${num(kwh, 1)} kWh` : ""}${Number.isFinite(kwh) && t.km > 0.5 ? ` · ${num((kwh / t.km) * 100, 1)} kWh/100 km` : ""}</span></div></div>`;
    });
  }
}

const CSS = `
:host{display:block;--evh-accent:var(--dashboard-accent,var(--success-color,#34c27a));--evh-away:var(--warning-color,#f0a03c);--evh-trip:var(--info-color,#5fb8ff);--evh-text:var(--primary-text-color);--evh-muted:var(--secondary-text-color);--evh-line:color-mix(in srgb,var(--evh-text) 10%,transparent);--evh-tile:color-mix(in srgb,var(--evh-text) 4%,transparent)}
ha-card{overflow:hidden}
.wrap{display:grid;gap:14px;padding:18px}
.head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.tt{display:flex;align-items:center;gap:12px;min-width:0}.tt h2{margin:0;font-size:20px;font-weight:800;line-height:1.25}.tt small{color:var(--evh-muted);font-size:12.5px}
.hi{--mdc-icon-size:22px;display:grid;place-items:center;width:42px;height:42px;border-radius:14px;color:var(--evh-accent);background:color-mix(in srgb,var(--evh-accent) 16%,transparent)}
.seg,.tabs{display:inline-flex;gap:2px;padding:3px;border-radius:12px;background:var(--evh-tile);border:1px solid var(--evh-line)}
.seg button,.tabs button{font:inherit;font-size:13px;font-weight:700;color:var(--evh-muted);background:none;border:0;border-radius:9px;padding:7px 14px;cursor:pointer;white-space:nowrap}
.seg button.on,.tabs button.on{color:var(--text-primary-color,#fff);background:var(--evh-accent)}
.nav{display:grid;grid-template-columns:40px 1fr 40px;align-items:center;text-align:center}
.nav b{font-size:16px;text-transform:capitalize}
.nav button{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;border:1px solid var(--evh-line);background:var(--evh-tile);color:var(--evh-text);cursor:pointer}
.nav button:disabled{opacity:.3;cursor:default}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.kpi{display:grid;gap:2px;min-width:0;padding:12px 14px;border-radius:16px;background:var(--evh-tile);border:1px solid var(--evh-line)}
.kpi ha-icon{--mdc-icon-size:18px;color:var(--evh-accent)}
.kpi small{color:var(--evh-muted);font-size:12px;font-weight:600}
.kpi b{font-size:22px;font-weight:800;line-height:1.2;white-space:nowrap}.kpi em{font-style:normal;font-size:12px;font-weight:600;color:var(--evh-muted);margin-left:4px}
.kpi>span{font-size:11.5px;color:var(--evh-muted);line-height:1.3}.up{color:var(--warning-color,#f0a03c)}.down{color:var(--success-color,#34c27a)}
.box{display:grid;gap:10px;padding:14px;border-radius:18px;background:var(--evh-tile);border:1px solid var(--evh-line)}
.bh{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.bh h3{margin:0;font-size:14px;font-weight:800}
.legend{display:inline-flex;align-items:center;gap:6px;color:var(--evh-muted);font-size:12px}
.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-left:6px}.lh{background:var(--evh-accent)}.la{background:var(--evh-away)}.lg{background:color-mix(in srgb,var(--evh-text) 18%,transparent)}
.chart{display:grid;gap:4px;align-items:end;height:190px;padding-top:18px}
.chart.year{grid-template-columns:repeat(12,minmax(0,1fr));gap:8px}.chart.month{grid-template-columns:repeat(31,minmax(0,1fr));gap:2px}
.bar{position:relative;height:100%;min-width:0;padding:0;border:0;background:none;cursor:pointer;color:inherit;font:inherit}
.bar .col{position:absolute;left:0;right:0;top:0;bottom:18px}
.bar i{position:absolute;left:0;right:0;bottom:0;border-radius:6px 6px 2px 2px}
.bar .ghost{left:-3px;right:-3px;background:color-mix(in srgb,var(--evh-text) 12%,transparent)}
.bar .home{background:linear-gradient(180deg,color-mix(in srgb,var(--evh-accent) 85%,#fff),var(--evh-accent))}
.bar .away{background:var(--evh-away);border-radius:6px 6px 2px 2px}
.bar.on .home{box-shadow:0 0 0 2px var(--evh-text)}.bar.fut{opacity:.35}
.bar b{position:absolute;left:50%;transform:translateX(-50%);font-size:11px;font-weight:800;white-space:nowrap;pointer-events:none}
.bar .lab{position:absolute;left:0;right:0;bottom:0;font-size:11px;color:var(--evh-muted);text-align:center;white-space:nowrap}
.month .bar i{border-radius:3px 3px 1px 1px}
.read{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;font-size:13px}.read b{text-transform:capitalize}.read span{color:var(--evh-muted)}.read.muted{color:var(--evh-muted)}
.hours{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:3px;align-items:end;height:70px}
.hours i{display:block;min-height:2px;border-radius:3px 3px 1px 1px;background:color-mix(in srgb,var(--evh-accent) 75%,transparent)}
.hax{display:flex;justify-content:space-between;font-size:11px;color:var(--evh-muted)}
.list{display:grid;gap:6px}
.day{margin-top:6px;font-size:12px;font-weight:800;color:var(--evh-muted);text-transform:capitalize}
.row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 12px;border-radius:14px;background:color-mix(in srgb,var(--evh-text) 3%,transparent);border:1px solid var(--evh-line)}
.row .ic{--mdc-icon-size:18px;display:grid;place-items:center;width:34px;height:34px;border-radius:11px;color:var(--evh-accent);background:color-mix(in srgb,var(--evh-accent) 14%,transparent)}
.row .ic.away{color:var(--evh-away);background:color-mix(in srgb,var(--evh-away) 14%,transparent)}.row .ic.trip{color:var(--evh-trip);background:color-mix(in srgb,var(--evh-trip) 14%,transparent)}
.row .m{display:grid;min-width:0}.row .m b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row .m span{font-size:12px;color:var(--evh-muted)}
.row .v{display:grid;text-align:right}.row .v b{font-size:14px;white-space:nowrap}.row .v span{font-size:12px;color:var(--evh-muted);white-space:nowrap}
.more{font:inherit;font-weight:700;padding:10px;border-radius:12px;border:1px solid var(--evh-line);background:none;color:var(--evh-text);cursor:pointer}
.empty{padding:16px;text-align:center;color:var(--evh-muted)}
.note{display:flex;gap:8px;align-items:flex-start;margin:0;font-size:12.5px;color:var(--evh-muted)}.note ha-icon{--mdc-icon-size:18px;flex:none}
@media (max-width:640px){.wrap{padding:14px;gap:12px}.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.chart{height:170px}.chart.year{gap:4px}.bar b{font-size:10px}
  .row .v span{white-space:normal}}
`;

if (!customElements.get("ha-ev-history-card")) customElements.define("ha-ev-history-card", HAEvHistoryCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ha-ev-history-card")) {
  window.customCards.push({ type: "ha-ev-history-card", name: "EV History Card", description: "Bilens forbrug fra EV Ledger: opladning og udgifter pr. måned og dag, hvornår der lades, og alle opladninger og ture." });
}
console.info(`%c HA-EV-HISTORY-CARD %c ${VERSION} `, "background:#34c27a;color:#000;font-weight:700", "");
