// HA EV History Card – everything EV Ledger knows about the car's use: what was charged and what it cost, month by month
// or day by day, when in the day you charge, home or away, every charge and every trip with times, battery and distance.
// Claude AI, 2026-12-03 (user: "en Tesla-side … så jeg kan gå nemt ind og se, hvad vi har brugt, og hvornår det er blevet
// brugt … og alt, hvad der nu er at finde").
//
// Data: EV Ledger's `evledger/history` (0.16.3+, every charge and trip). Older EV Ledger: the sensors' latest 20 and the
// year sensor's month list, with a note.

import { STYLE as BASE } from "../ha-heat-insight-card/ha-heat-insight-card.js";

const VERSION = "0.2.0";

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
      this.shadowRoot.innerHTML = `<style>${BASE}${CSS}</style><div class="hi"><section class="hero"><div class="aurora"></div><div class="empty">Henter bilens historik…</div></section></div>`;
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
        <span class="bcol">${prev > 0 ? `<i class="ghost" style="height:${h(prev)}"></i>` : ""}<i class="home" style="height:${h(s.kwh)}"></i>${s.away > 0 ? `<i class="away" style="height:${h(s.away)}"></i>` : ""}${value ? `<b style="bottom:calc(${h(s.kwh)} + 3px)">${value}</b>` : ""}</span><span class="blab">${label}</span></button>`;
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

    // Hero (same look as the energy center's heroes): the period's charging, a ring home vs away, four tiles
    const homeKwh = Math.max(0, kwh - away), homePct = kwh > 0 ? (homeKwh / kwh) * 100 : NaN;
    const R = 62, C = 2 * Math.PI * R;
    let ring = `<circle class="bg" cx="75" cy="75" r="${R}"/>`;
    if (kwh > 0) {
      let at = 0;
      for (const [k, color] of [[homeKwh / kwh, "var(--h)"], [away / kwh, "var(--away)"]]) {
        if (k <= 0) continue;
        const len = Math.max(0, k * C - (away > 0 ? 3 : 0));
        ring += `<circle class="seg-a" cx="75" cy="75" r="${R}" style="stroke:${color}" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-at * C).toFixed(1)}"/>`;
        at += k;
      }
    }
    const st = this._hass?.states?.[String(this._config.entity).replace(/_charges$/, "_charge_status")]?.state;
    const status = { charging: "Lader nu", disconnected: "Ikke tilsluttet", connected: "Tilsluttet", waiting: "Venter på billig strøm", finished: "Færdig", idle: "Holder stille" }[st] || (st && st !== "unknown" && st !== "unavailable" ? st : r.label);
    const diffChip = Number.isFinite(diff) ? `<span class="chip ${diff > 0 ? "up" : "down"}">${diff > 0 ? "▲" : "▼"} ${num(Math.abs(diff))} % mod ${v.kind === "year" ? "samme tid året før" : "måneden før"}</span>` : "";
    const stat = (label, value, unit, sub = "", dot = "") => `<div class="stat"${dot ? ` style="--dot:${dot}"` : ""}><small>${label}</small><b>${value}<i>${unit}</i></b><em>${sub || "&nbsp;"}</em></div>`;
    const stats = [
      stat("Kostet", num(cost), "kr", Number.isFinite(avgPrice) ? `snit ${num(avgPrice, 2)} kr/kWh` : `${n} opladninger`),
      stat("Kørt", km > 0 ? num(km) : "–", "km", tripCount ? `${num(tripCount)} ture` : "ture logges ikke endnu"),
      stat("Forbrug", Number.isFinite(per100) ? num(per100, 1) : "–", "kWh/100 km", Number.isFinite(krKm) ? `${num(krKm, 2)} kr/km` : ""),
      stat("Opladninger", num(n), "", away > 0 ? `${num(away, 1)} kWh ude` : "alle hjemme"),
    ].join("");
    const seg = `<div class="seg">${[["month", "Måned"], ["year", "År"]].map(([k, l]) => `<button type="button" data-kind="${k}" class="${v.kind === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
    const nav = `<div class="pnav"><button type="button" data-step="1" ${canBack ? "" : "disabled"} aria-label="Perioden før">${icon("mdi:chevron-left")}</button><b>${esc(r.label)}</b><button type="button" data-step="-1" ${v.off > 0 ? "" : "disabled"} aria-label="Perioden efter">${icon("mdi:chevron-right")}</button></div>`;
    const head = (ic, title, sub, right = "") => `<div class="phx"><span class="pic">${icon(ic)}</span><div class="pt"><h3>${title}</h3>${sub ? `<small>${sub}</small>` : ""}</div>${right ? `<div class="pr">${right}</div>` : ""}</div>`;

    const list = v.list === "trips" ? this._tripList(trips) : this._chargeList(charges);
    const note = d.full ? "" : `<p class="note">${icon("mdi:information-outline")}Viser kun de seneste 20 opladninger og ture. Hele historikken kommer, når Home Assistant er genstartet med EV Ledger 0.16.3.</p>`;
    const nightPct = hours.some((x) => x > 0) ? (night / hours.reduce((a, x) => a + x, 0)) * 100 : NaN;

    this.shadowRoot.innerHTML = `<style>${BASE}${CSS}</style><div class="hi">
      <section class="hero"><div class="aurora"></div>
        <div class="top"><div class="now"><div class="eyebrow">${esc(c.title)}<span class="pill"><i class="${st === "charging" ? "live" : ""}"></i><span>${esc(status)}</span></span></div>
          <div class="mega"><b>${num(kwh, kwh < 100 ? 1 : 0)}</b><span>kWh</span></div><div class="sub">ladet i ${esc(r.label)} · ${num(cost)} kr</div>${diffChip ? `<div class="chips">${diffChip}</div>` : ""}</div>
          <div class="ring"><svg viewBox="0 0 150 150" aria-hidden="true">${ring}</svg><div class="ring-in"><b>${Number.isFinite(homePct) ? num(homePct) : "–"}</b><span>%</span><small>ladet hjemme</small></div></div></div>
        <div class="pbar">${seg}${nav}</div>
        <div class="stats">${stats}</div></section>
      <section class="panel">${head("mdi:chart-bar", v.kind === "year" ? "Pr. måned" : "Pr. dag", "Grøn er hjemme, orange er ude" + (v.kind === "year" ? ", grå er året før" : ""), `<b class="acc">${num(kwh, kwh < 100 ? 1 : 0)} kWh</b>`)}
        <div class="chart ${v.kind}">${bars}</div>${readout}</section>
      <section class="panel">${head("mdi:clock-outline", "Hvornår lader I", "Ladet energi fordelt på døgnets timer", Number.isFinite(nightPct) ? `<b class="acc">${num(nightPct)} %</b><small>om natten</small>` : "")}
        <div class="hours">${hourBars}</div><div class="hax"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></section>
      <section class="panel">${head(v.list === "trips" ? "mdi:car-side" : "mdi:ev-station", v.list === "trips" ? "Ture" : "Opladninger", `${esc(r.label)} · nyeste først`)}
        <div class="seg ltabs">${[["charges", `Opladninger · ${charges.length}`], ["trips", `Ture · ${trips.length}`]].map(([k, l]) => `<button type="button" data-list="${k}" class="${v.list === k ? "on" : ""}">${l}</button>`).join("")}</div>${list}</section>
      ${note}</div>`;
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
/* Built on the energy center's hero/panel look (ha-heat-insight-card STYLE); EV tone like the "Billader" tab. */
:host{--h:#2fae5f;--u:#2fae5f;--w:#338ced;--away:#f0a03c;--trip:#338ced}
.hi{gap:14px}
.hero{gap:16px}.pill i.live{background:var(--h);box-shadow:0 0 0 3px color-mix(in srgb,var(--h) 30%,transparent)}
.ring .seg-a{fill:none;stroke-width:12;stroke-linecap:butt}.ring-in b{font-size:34px}
.chips{margin-top:10px}.chip.up{color:var(--away);border-color:color-mix(in srgb,var(--away) 45%,transparent)}.chip.down{color:var(--h);border-color:color-mix(in srgb,var(--h) 45%,transparent)}
.pbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.pnav{display:grid;grid-template-columns:38px auto 38px;align-items:center;gap:10px}.pnav b{min-width:120px;text-align:center;font-size:16px;font-weight:850;text-transform:capitalize}
.pnav button{display:grid;place-items:center;width:38px;height:38px;border-radius:12px;border:1px solid var(--l);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent)}
.pnav button:disabled{opacity:.3;cursor:default}
.stat{position:relative;overflow:hidden}.stat>b i{margin-left:2px}
.phx{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;margin-bottom:12px}
.pic{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;color:var(--h);background:color-mix(in srgb,var(--h) 16%,transparent)}.pic ha-icon{--mdc-icon-size:22px}
.pt h3{margin:0;font-size:17px;font-weight:850}.pt small{display:block;font-size:12.5px;color:var(--secondary-text-color);line-height:1.4}
.pr{display:grid;justify-items:end}.pr .acc{font-size:20px;font-weight:850;color:var(--h)}.pr small{font-size:11.5px;color:var(--secondary-text-color)}
.chart{display:grid;gap:4px;align-items:end;height:190px;padding-top:18px}
.chart.year{grid-template-columns:repeat(12,minmax(0,1fr));gap:8px}.chart.month{grid-template-columns:repeat(31,minmax(0,1fr));gap:2px}
.bar{position:relative;height:100%;min-width:0;padding:0;border:0;background:none;cursor:pointer;color:inherit;font:inherit}
.bar .bcol{position:absolute;left:0;right:0;top:0;bottom:18px}
.bar i{position:absolute;left:0;right:0;bottom:0;border-radius:6px 6px 2px 2px}
.bar .ghost{left:-3px;right:-3px;background:color-mix(in srgb,var(--primary-text-color) 12%,transparent)}
.bar .home{background:linear-gradient(180deg,color-mix(in srgb,var(--h) 70%,#fff),var(--h))}
.bar .away{background:var(--away)}
.bar.on .home{box-shadow:0 0 0 2px var(--primary-text-color)}.bar.fut{opacity:.35}
.bar b{position:absolute;left:50%;transform:translateX(-50%);font-size:11px;font-weight:800;white-space:nowrap;pointer-events:none}
.bar .blab{position:absolute;left:0;right:0;bottom:0;font-size:11px;color:var(--secondary-text-color);text-align:center;white-space:nowrap}
.month .bar i{border-radius:3px 3px 1px 1px}
.read{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;margin-top:10px;font-size:13px}.read b{text-transform:capitalize}.read span{color:var(--secondary-text-color)}.read.muted{color:var(--secondary-text-color)}
.hours{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:3px;align-items:end;height:80px}
.hours i{display:block;min-height:2px;border-radius:3px 3px 1px 1px;background:var(--h)}
.hax{display:flex;justify-content:space-between;margin-top:5px;font-size:11px;color:var(--secondary-text-color)}
.ltabs{display:inline-flex;margin-bottom:10px}
.list{display:grid;gap:6px}
.day{margin-top:8px;font-size:12px;font-weight:800;color:var(--secondary-text-color);text-transform:capitalize}
.row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 12px;border-radius:15px;background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);border:1px solid var(--l)}
.row .ic{--mdc-icon-size:18px;display:grid;place-items:center;width:34px;height:34px;border-radius:11px;color:var(--h);background:color-mix(in srgb,var(--h) 14%,transparent)}
.row .ic.away{color:var(--away);background:color-mix(in srgb,var(--away) 14%,transparent)}.row .ic.trip{color:var(--trip);background:color-mix(in srgb,var(--trip) 14%,transparent)}
.row .m{display:grid;min-width:0}.row .m b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row .m span{font-size:12px;color:var(--secondary-text-color)}
.row .v{display:grid;text-align:right}.row .v b{font-size:14px;white-space:nowrap}.row .v span{font-size:12px;color:var(--secondary-text-color);white-space:nowrap}
.more{font-weight:750;padding:10px;border-radius:12px;border:1px solid var(--l)}
.empty{padding:20px;text-align:center;color:var(--secondary-text-color)}
.note{display:flex;gap:8px;align-items:flex-start;margin:0;font-size:12.5px;color:var(--secondary-text-color)}.note ha-icon{--mdc-icon-size:18px;flex:none}
@media (min-width:900px){.top{grid-template-columns:minmax(0,1fr) auto;gap:24px}}
@media (max-width:620px){.chart{height:170px}.chart.year{gap:4px}.bar b{font-size:10px}.row .v span{white-space:normal}.pnav b{min-width:96px}}
`;

if (!customElements.get("ha-ev-history-card")) customElements.define("ha-ev-history-card", HAEvHistoryCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ha-ev-history-card")) {
  window.customCards.push({ type: "ha-ev-history-card", name: "EV History Card", description: "Bilens forbrug fra EV Ledger: opladning og udgifter pr. måned og dag, hvornår der lades, og alle opladninger og ture." });
}
console.info(`%c HA-EV-HISTORY-CARD %c ${VERSION} `, "background:#34c27a;color:#000;font-weight:700", "");
