// HA EV History Card – everything EV Ledger knows about the car's use: what was charged and what it cost, month by month
// or day by day, when in the day you charge, home or away, every charge and every trip with times, battery and distance.
// Claude AI, 2026-12-03 (user: "en Tesla-side … så jeg kan gå nemt ind og se, hvad vi har brugt, og hvornår det er blevet
// brugt … og alt, hvad der nu er at finde").
//
// Data: EV Ledger's `evledger/history` (0.16.3+, every charge and trip). Older EV Ledger: the sensors' latest 20 and the
// year sensor's month list, with a note.

import { onEnter, paint } from "../../shared/entry-anim.js";
import { STYLE as BASE } from "../ha-heat-insight-card/ha-heat-insight-card.js";

const VERSION = "0.3.1";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Count-up markers (shared/entry-anim.js) for a number rendered as num(v, d)
const ct = (key, v, d = 0) => (Number.isFinite(v) ? ` data-ct="${key}" data-v="${v}" data-d="${d}"` : "");
const num = (v, d = 0) => (v == null || !Number.isFinite(Number(v)) ? "–"
  : Number(v).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }));
// Outside Home Assistant (e.g. HA Smartdash) there is no <ha-icon>: simple line icons of our own then.
const SVG_ICONS = {
  "mdi:chevron-left": '<path d="M15 18l-6-6 6-6"/>', "mdi:chevron-right": '<path d="M9 18l6-6-6-6"/>',
  "mdi:chart-bar": '<path d="M5 20V11M11 20V5M17 20v-7M3 20h18"/>', "mdi:clock-outline": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  "mdi:ev-station": '<rect x="4" y="3" width="10" height="18" rx="2"/><path d="M14 9h2a2 2 0 0 1 2 2v5a2 2 0 0 0 4 0V8l-3-3M10 7l-2 4h3l-2 4"/>',
  "mdi:car-side": '<path d="M3 16v-3l2-5h10l4 5h2v3h-2M7 16h8"/><circle cx="6" cy="16.5" r="2"/><circle cx="17" cy="16.5" r="2"/>',
  "mdi:home-lightning-bolt": '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M13 9l-3 5h4l-3 5"/>',
  "mdi:information-outline": '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  "mdi:car-electric": '<path d="M3 16v-3l2-5h10l4 5h2v3h-2M7 16h8"/><circle cx="6" cy="16.5" r="2"/><circle cx="17" cy="16.5" r="2"/>',
};
const icon = (name, cls = "") => (typeof customElements !== "undefined" && !customElements.get("ha-icon") && SVG_ICONS[name]
  ? `<svg class="svgi ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SVG_ICONS[name]}</svg>`
  : `<ha-icon icon="${name}"${cls ? ` class="${cls}"` : ""}></ha-icon>`);
const pad = (n) => String(n).padStart(2, "0");
const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const MONTHS_LONG = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const dayKey = (d) => `${monthKey(d)}-${pad(d.getDate())}`;
const hourKey = (d) => `${dayKey(d)}T${pad(d.getHours())}`;
const WEEKDAYS = ["man", "tir", "ons", "tor", "fre", "lør", "søn"];
const LEVELS = [["year", "År"], ["month", "Måned"], ["week", "Uge"], ["day", "Dag"]];
const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); };
const ratio = (a, b, k = 1) => (b > 0 && a > 0 ? (a / b) * k : NaN);
/** What the bars can show; `total` is the headline for the whole period. */
const METRICS = {
  kwh: { label: "kWh", stack: true, v: (b) => b.kwh, total: (t) => t.kwh, fmt: (x) => `${num(x, x < 100 ? 1 : 0)} kWh`, short: (x) => num(x, x < 10 ? 1 : 0), hint: () => "Grøn er hjemme, orange er ude, grå er perioden før" },
  cost: { label: "Kr", stack: true, v: (b) => b.cost, total: (t) => t.cost, fmt: (x) => `${num(x)} kr`, short: (x) => num(x), hint: () => "Hvad opladningen kostede – grøn hjemme, orange ude" },
  km: { label: "Km", v: (b) => b.km, total: (t) => t.km, fmt: (x) => `${num(x)} km`, short: (x) => num(x), hint: () => "Kørt distance fra bilens ture" },
  per100: { label: "kWh/100 km", v: (b) => ratio(b.kwh, b.km, 100), total: (t) => ratio(t.bothKwh, t.bothKm, 100), fmt: (x) => `${num(x, 1)} kWh/100 km`, short: (x) => num(x, 0), hint: () => "Ladet energi pr. 100 kørte km (kun hvor begge er logget)" },
  price: { label: "Kr/kWh", v: (b) => ratio(b.cost, b.kwh), total: (t) => ratio(t.cost, t.kwh), fmt: (x) => `${num(x, 2)} kr/kWh`, short: (x) => num(x, 2), hint: () => "Hvad strømmen i gennemsnit kostede" },
  n: { label: "Antal", v: (b) => b.n, total: (t) => t.n, fmt: (x) => `${num(x)} opladninger`, short: (x) => num(x), hint: () => "Antal opladninger" },
};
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
    this._view = this._view || { kind: "year", at: Date.now(), list: "charges", shown: LIST_STEP, pick: null, metric: {} };
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
    }
    this._data = null;
    this._render();
  }

  connectedCallback() {
    // Entry animation: numbers count up, ring and bars grow, sections slide in (shared/entry-anim.js).
    // Armed only once the history is loaded, so it is not spent on the "Henter…" placeholder.
    this._ea = {}; this._en?.dispose(); this._en = null;
    if (this._data) this._enArm();
  }

  _enArm() {
    this._en = onEnter(this, () => paint(this.shadowRoot, this._ea, true, "section.hero, section.panel"));
    this._en.poke();
  }

  disconnectedCallback() {
    this._en?.dispose();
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

  /** The period on show. Levels: year → month → week → day; `at` is a date inside it. */
  _range(kind = this._view.kind, at = this._view.at) {
    const a = new Date(at);
    if (kind === "day") {
      const from = new Date(a.getFullYear(), a.getMonth(), a.getDate()), to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1);
      return { kind, from, to, label: `${dateLong(from)} ${from.getFullYear()}`, short: `${from.getDate()}. ${MONTHS[from.getMonth()]}`,
        slots: Array.from({ length: 24 }, (_, h) => new Date(from.getFullYear(), from.getMonth(), from.getDate(), h)), key: hourKey };
    }
    if (kind === "week") {
      const from = new Date(a.getFullYear(), a.getMonth(), a.getDate() - ((a.getDay() + 6) % 7)), to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7);
      const last = new Date(to.getFullYear(), to.getMonth(), to.getDate() - 1);
      return { kind, from, to, label: `Uge ${isoWeek(from)} · ${from.getDate()}. ${MONTHS[from.getMonth()]} – ${last.getDate()}. ${MONTHS[last.getMonth()]}`, short: `uge ${isoWeek(from)}`,
        slots: Array.from({ length: 7 }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)), key: dayKey };
    }
    if (kind === "month") {
      const from = new Date(a.getFullYear(), a.getMonth(), 1), to = new Date(from.getFullYear(), from.getMonth() + 1, 1);
      const days = new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate();
      return { kind, from, to, label: `${MONTHS_LONG[from.getMonth()]} ${from.getFullYear()}`, short: MONTHS_LONG[from.getMonth()],
        slots: Array.from({ length: days }, (_, i) => new Date(from.getFullYear(), from.getMonth(), i + 1)), key: dayKey };
    }
    const from = new Date(a.getFullYear(), 0, 1), to = new Date(from.getFullYear() + 1, 0, 1);
    return { kind: "year", from, to, label: String(from.getFullYear()), short: String(from.getFullYear()),
      slots: Array.from({ length: 12 }, (_, i) => new Date(from.getFullYear(), i, 1)), key: monthKey };
  }

  /** The same level one step back (dir -1) or on (dir 1). */
  _shift(kind, at, dir) {
    const a = new Date(at);
    if (kind === "day") return new Date(a.getFullYear(), a.getMonth(), a.getDate() + dir);
    if (kind === "week") return new Date(a.getFullYear(), a.getMonth(), a.getDate() + 7 * dir);
    if (kind === "month") return new Date(a.getFullYear(), a.getMonth() + dir, 1);
    return new Date(a.getFullYear() + dir, 0, 1);
  }

  _inRange(list, r) { return list.filter((x) => (x.when || x.start) >= r.from && (x.when || x.start) < r.to); }

  /** Months from the year sensor (older EV Ledger): {month: {kwh, cost}} for this year and the year before. */
  _sensorMonths() {
    const a = this._hass?.states?.[this._yearId()]?.attributes;
    const out = new Map();
    for (const m of [...(a?.months || []), ...(a?.months_year_before || [])]) if (m?.month) out.set(String(m.month), m);
    return out;
  }

  /**
   * Everything per bar: kWh home/away, cost home/away, number of charges, km and trips. A charge counts where it
   * finished (as in EV Ledger's month totals); on the day level it is spread over the hours it ran.
   */
  _buckets(r) {
    const d = this._data, now = new Date(), map = new Map();
    const get = (k) => { let b = map.get(k); if (!b) { b = { kwh: 0, home: 0, away: 0, cost: 0, costHome: 0, costAway: 0, n: 0, km: 0, trips: 0 }; map.set(k, b); } return b; };
    const add = (b, c, share) => {
      const kwh = c.kwh * share, cost = (Number.isFinite(c.price) ? c.price : 0) * share;
      b.kwh += kwh; b[c.away ? "away" : "home"] += kwh; b.cost += cost; b[c.away ? "costAway" : "costHome"] += cost;
    };
    for (const c of d.charges) {
      if (r.kind === "day") {
        const s = c.start, e = c.end && c.end > c.start ? c.end : new Date(c.start.getTime() + 3600e3), span = e - s;
        if (e <= r.from || s >= r.to) continue;
        for (const slot of r.slots) {
          const a = Math.max(slot.getTime(), s.getTime()), z = Math.min(slot.getTime() + 3600e3, e.getTime());
          if (z > a) add(get(r.key(slot)), c, (z - a) / span);
        }
        if (s >= r.from && s < r.to) get(r.key(s)).n += 1;
      } else {
        const w = c.when || c.start;
        if (w < r.from || w >= r.to) continue;
        const b = get(r.key(w)); add(b, c, 1); b.n += 1;
      }
    }
    for (const t of d.trips) {
      if (t.start < r.from || t.start >= r.to) continue;
      const b = get(r.key(t.start)); b.km += t.km; b.trips += 1;
    }
    if (r.kind === "year") {
      // Months without logged trips: the month list's distance; without the full history: its charging totals
      const perf = this._perfMonths(), months = d.full ? null : this._sensorMonths();
      for (const s of r.slots) {
        const k = monthKey(s), b = get(k), p = perf.get(k);
        if (b.km <= 0 && Number(p?.distance_km) > 0) { b.km = Number(p.distance_km); b.trips = Number(p.trip_count) || b.trips; }
        const m = months?.get(k);
        if (m && Number(m.charges) > 0) Object.assign(b, { kwh: Number(m.kwh) || 0, home: Number(m.kwh) || 0, away: 0, cost: Number(m.cost) || 0, costHome: Number(m.cost) || 0, costAway: 0, n: Number(m.charges) || 0 });
      }
    }
    return r.slots.map((s, i) => {
      const end = r.slots[i + 1] || r.to;
      return { start: s, key: r.key(s), future: s > now, now: s <= now && end > now, ...get(r.key(s)) };
    });
  }

  _total(list, kind = "year") {
    const t = { kwh: 0, home: 0, away: 0, cost: 0, costHome: 0, costAway: 0, n: 0, km: 0, trips: 0 };
    for (const b of list) for (const k of Object.keys(t)) t[k] += b[k] || 0;
    // kWh per 100 km only where both charging and driving are logged
    const both = list.filter((b) => b.km > 0 && b.kwh > 0);
    t.bothKwh = both.reduce((a, b) => a + b.kwh, 0); t.bothKm = both.reduce((a, b) => a + b.km, 0); t.bothCost = both.reduce((a, b) => a + b.cost, 0);
    // A week or a month: what was charged against what was driven in it (a single hour or day says little on its own)
    if ((kind === "month" || kind === "week") && t.km > 0 && t.kwh > 0) Object.assign(t, { bothKwh: t.kwh, bothKm: t.km, bothCost: t.cost });
    return t;
  }

  _click(e) {
    const q = (s) => e.target.closest?.(s), v = this._view;
    const kind = q("[data-kind]"), step = q("[data-step]"), list = q("[data-list]"), more = q("[data-more]"), bar = q("[data-bar]");
    const metric = q("[data-metric]"), drill = q("[data-drill]"), crumb = q("[data-crumb]");
    if (kind) { if (kind.dataset.kind !== v.kind) Object.assign(v, { kind: kind.dataset.kind, pick: null, shown: LIST_STEP }); }
    else if (step) { const next = this._shift(v.kind, v.at, Number(step.dataset.step)); if (Number(step.dataset.step) < 0 || this._range(v.kind, next).from <= new Date()) Object.assign(v, { at: next.getTime(), pick: null, shown: LIST_STEP }); }
    else if (metric) v.metric = { ...v.metric, [v.kind]: metric.dataset.metric };
    else if (drill) Object.assign(v, { kind: drill.dataset.drill, at: Number(drill.dataset.at), pick: null, shown: LIST_STEP });
    else if (crumb) Object.assign(v, { kind: crumb.dataset.crumb, pick: null, shown: LIST_STEP });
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
    const v = this._view, r = this._range(), slots = this._buckets(r), T = this._total(slots, r.kind);
    const charges = this._inRange(d.charges, r), trips = d.trips.filter((t) => t.start >= r.from && t.start < r.to);
    const prevR = this._range(v.kind, this._shift(v.kind, v.at, -1)), prevSlots = this._buckets(prevR);
    // Like with like: only the part of the running period that has passed
    const P = this._total(prevSlots.filter((b, i) => slots[i] && !slots[i].future), r.kind);
    const diff = P.kwh > 0 && T.kwh > 0 && !(slots.some((s) => s.now) && v.kind !== "year") ? ((T.kwh - P.kwh) / P.kwh) * 100 : NaN;
    const canBack = d.charges.some((x) => (x.when || x.start) < r.from) || d.trips.some((t) => t.start < r.from) || (!d.full && v.kind === "year" && r.from.getFullYear() >= new Date().getFullYear());
    const canFwd = this._range(v.kind, this._shift(v.kind, v.at, 1)).from <= new Date();
    const per100 = T.bothKm > 2 && T.bothKwh > 0 ? (T.bothKwh / T.bothKm) * 100 : NaN;
    const krKm = T.bothKm > 2 && T.bothCost > 0 ? T.bothCost / T.bothKm : NaN;
    const avgPrice = T.kwh > 0 && T.cost > 0 ? T.cost / T.kwh : NaN;

    // The measure on the bars, chosen per level
    const mk = (v.metric && v.metric[v.kind]) || "kwh", M = METRICS[mk];
    const val = (b) => M.v(b);
    const vals = slots.map(val), pvals = prevSlots.map(val);
    const max = Math.max(1e-9, ...vals.filter(Number.isFinite), ...pvals.filter(Number.isFinite));
    const h = (x) => `${Math.max(0, Math.min(100, (x / max) * 100)).toFixed(1)}%`;
    const pick = slots.find((s) => s.key === v.pick);
    const lab = (s, i) => r.kind === "year" ? MONTHS[s.start.getMonth()]
      : r.kind === "week" ? WEEKDAYS[i]
      : r.kind === "day" ? (i % 3 === 0 ? pad(i) : "")
      : (s.start.getDate() === 1 || s.start.getDate() % 5 === 0 ? String(s.start.getDate()) : "");
    const showVal = r.slots.length <= 12;
    const bars = slots.map((s, i) => {
      const x = vals[i], p = pvals[i];
      const stack = M.stack && Number.isFinite(x) && x > 0;
      const awayPart = stack ? (mk === "cost" ? s.costAway : s.away) : 0;
      const label = Number.isFinite(x) && x > 0 && (showVal || x >= max * 0.3) ? M.short(x) : "";
      return `<button type="button" class="bar ${s.future ? "fut" : ""} ${v.pick === s.key ? "on" : ""}" data-bar="${s.key}" aria-label="${esc(this._slotName(r, s))}: ${M.fmt(x)}">
        <span class="bcol">${Number.isFinite(p) && p > 0 ? `<i class="ghost" data-gr="y" style="height:${h(p)}"></i>` : ""}${Number.isFinite(x) && x > 0 ? `<i class="home ${M.stack ? "" : "solo"}" data-gr="y" style="height:${h(x)}"></i>` : ""}${awayPart > 0 ? `<i class="away" data-gr="y" style="height:${h(awayPart)}"></i>` : ""}${label ? `<b style="bottom:calc(${h(x)} + 3px)">${label}</b>` : ""}</span><span class="blab">${lab(s, i)}</span></button>`;
    }).join("");
    const down = { year: "month", month: "day", week: "day" }[r.kind];
    const readout = pick
      ? `<div class="read"><b>${esc(this._slotName(r, pick))}</b><span>${num(pick.kwh, 1)} kWh · ${num(pick.cost)} kr${pick.n ? ` · ${pick.n} opladning${pick.n === 1 ? "" : "er"}` : ""}${pick.km > 0 ? ` · ${num(pick.km)} km` : ""}${pick.km > 2 && pick.kwh > 0 ? ` · ${num((pick.kwh / pick.km) * 100, 1)} kWh/100 km` : ""}${pick.away > 0 ? ` · ${num(pick.away, 1)} kWh ude` : ""}</span>
          ${down ? `<button type="button" class="drill" data-drill="${down}" data-at="${pick.start.getTime()}">Åbn ${down === "month" ? MONTHS_LONG[pick.start.getMonth()] : "dagen"} ${icon("mdi:chevron-right")}</button>` : ""}</div>`
      : `<div class="read muted">Tryk på en søjle for detaljer${down ? " – og åbn den for at gå et niveau ned" : ""}.</div>`;

    // When in the day the car charges (kWh by start hour)
    const hours = new Array(24).fill(0);
    for (const x of charges) hours[x.start.getHours()] += x.kwh;
    const hMax = Math.max(1, ...hours), hSum = hours.reduce((a, x) => a + x, 0);
    const hourBars = hours.map((x, hh) => `<i data-gr="y" style="height:${((x / hMax) * 100).toFixed(1)}%" title="kl. ${pad(hh)}: ${num(x, 1)} kWh"></i>`).join("");
    const night = hours.slice(0, 6).reduce((a, x) => a + x, 0);

    // Hero: the period's charging, a ring home vs away, tiles
    const homePct = T.kwh > 0 ? (T.home / T.kwh) * 100 : NaN;
    const R = 62, C = 2 * Math.PI * R;
    let ring = `<circle class="bg" cx="75" cy="75" r="${R}"/>`;
    if (T.kwh > 0) {
      let at = 0;
      for (const [k, color, rk] of [[T.home / T.kwh, "var(--h)", "home"], [T.away / T.kwh, "var(--away)", "away"]]) {
        if (k <= 0) continue;
        ring += `<circle class="seg-a" data-ring="${rk}" cx="75" cy="75" r="${R}" style="stroke:${color}" stroke-dasharray="${Math.max(0, k * C - (T.away > 0 ? 3 : 0)).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-at * C).toFixed(1)}"/>`;
        at += k;
      }
    }
    const st = this._hass?.states?.[String(c.entity).replace(/_charges$/, "_charge_status")]?.state;
    const status = { charging: "Lader nu", disconnected: "Ikke sat til", not_plugged: "Ikke sat til", connected: "Tilsluttet", waiting: "Venter på billig strøm", waiting_cheap: "Venter på billig strøm", finished: "Færdig", idle: "Holder stille" }[st] || r.short;
    const diffChip = Number.isFinite(diff) ? `<span class="chip ${diff > 0 ? "up" : "down"}">${diff > 0 ? "▲" : "▼"} ${num(Math.abs(diff))} % mod ${{ year: "samme tid året før", month: "måneden før", week: "ugen før", day: "dagen før" }[r.kind]}</span>` : "";
    const stat = (label, value, unit, sub = "", n = "") => `<div class="stat"><small>${label}</small><b${n}>${value}<i>${unit}</i></b><em>${sub || "&nbsp;"}</em></div>`;
    const stats = [
      stat("Kostet", num(T.cost), "kr", Number.isFinite(avgPrice) ? `snit ${num(avgPrice, 2)} kr/kWh` : `${T.n} opladninger`, ct("cost", T.cost)),
      stat("Kørt", T.km > 0 ? num(T.km) : "–", "km", T.trips ? `${num(T.trips)} ture` : "ingen ture logget", T.km > 0 ? ct("km", T.km) : ""),
      stat("Forbrug", Number.isFinite(per100) ? num(per100, 1) : "–", "kWh/100 km", Number.isFinite(krKm) ? `${num(krKm, 2)} kr/km` : r.kind === "day" ? "vælg uge, måned eller år" : "", ct("p100", per100, 1)),
      stat("Opladninger", num(T.n), "", T.away > 0 ? `${num(T.away, 1)} kWh ude` : "alle hjemme", ct("n", T.n)),
    ].join("");
    const seg = `<div class="seg lv">${LEVELS.map(([k, l]) => `<button type="button" data-kind="${k}" class="${v.kind === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
    const nav = `<div class="pnav"><button type="button" data-step="-1" ${canBack ? "" : "disabled"} aria-label="Perioden før">${icon("mdi:chevron-left")}</button><b>${esc(r.label)}</b><button type="button" data-step="1" ${canFwd ? "" : "disabled"} aria-label="Perioden efter">${icon("mdi:chevron-right")}</button></div>`;
    // Breadcrumb: the bigger periods around this one, a tap goes up
    const crumbs = LEVELS.slice(0, LEVELS.findIndex(([k]) => k === r.kind)).filter(([k]) => k !== "week" || r.kind === "day")
      .map(([k]) => `<button type="button" class="crumb" data-crumb="${k}">${esc(this._range(k, v.at).short)}</button>`).join(`<span class="sep">›</span>`);
    const head = (ic, title, sub, right = "") => `<div class="phx"><span class="pic">${icon(ic)}</span><div class="pt"><h3>${title}</h3>${sub ? `<small>${sub}</small>` : ""}</div>${right ? `<div class="pr">${right}</div>` : ""}</div>`;
    const metrics = `<div class="mets">${Object.entries(METRICS).map(([k, m]) => `<button type="button" data-metric="${k}" class="${k === mk ? "on" : ""}">${m.label}</button>`).join("")}</div>`;
    const totalM = M.total(T);
    const list = v.list === "trips" ? this._tripList(trips) : this._chargeList(charges);
    const note = d.full ? "" : `<p class="note">${icon("mdi:information-outline")}Viser kun de seneste 20 opladninger og ture. Hele historikken kommer, når Home Assistant er genstartet med EV Ledger 0.16.3.</p>`;
    const per = { year: "Pr. måned", month: "Pr. dag", week: "Pr. dag", day: "Pr. time" }[r.kind];

    this.shadowRoot.innerHTML = `<style>${BASE}${CSS}</style><div class="hi">
      <section class="hero"><div class="aurora"></div>
        <div class="top"><div class="now"><div class="eyebrow">${esc(c.title)}<span class="pill"><i class="${st === "charging" ? "live" : ""}"></i><span>${esc(status)}</span></span></div>
          <div class="mega"><b${ct("kwh", T.kwh, T.kwh < 100 ? 1 : 0)}>${num(T.kwh, T.kwh < 100 ? 1 : 0)}</b><span>kWh</span></div><div class="sub">ladet · ${esc(r.label)} · ${num(T.cost)} kr</div>${diffChip ? `<div class="chips">${diffChip}</div>` : ""}</div>
          <div class="ring"><svg viewBox="0 0 150 150" aria-hidden="true">${ring}</svg><div class="ring-in"><b${ct("home", homePct)}>${Number.isFinite(homePct) ? num(homePct) : "–"}</b><span>%</span><small>ladet hjemme</small></div></div></div>
        <div class="pbar">${seg}${nav}</div>${crumbs ? `<div class="crumbs">${crumbs}<span class="sep">›</span><b>${esc(r.short)}</b></div>` : ""}
        <div class="stats">${stats}</div></section>
      <section class="panel">${head("mdi:chart-bar", per, M.hint(r.kind), `<b class="acc">${M.fmt(totalM)}</b>`)}
        ${metrics}<div class="chart k-${r.kind}">${bars}</div>${readout}</section>
      ${r.kind === "day" ? "" : `<section class="panel">${head("mdi:clock-outline", "Hvornår lader I", "Ladet energi fordelt på døgnets timer", hSum > 0 ? `<b class="acc">${num((night / hSum) * 100)} %</b><small>om natten</small>` : "")}
        <div class="hours">${hourBars}</div><div class="hax"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></section>`}
      <section class="panel">${head(v.list === "trips" ? "mdi:car-side" : "mdi:ev-station", v.list === "trips" ? "Ture" : "Opladninger", `${esc(r.label)} · nyeste først`)}
        <div class="seg ltabs">${[["charges", `Opladninger · ${charges.length}`], ["trips", `Ture · ${trips.length}`]].map(([k, l]) => `<button type="button" data-list="${k}" class="${v.list === k ? "on" : ""}">${l}</button>`).join("")}</div>${list}</section>
      ${note}</div>`;
    if (this._en) { if (!this._en.armed) paint(this.shadowRoot, this._ea, false); this._en.poke(); }
    else if (this._ea && this.isConnected) this._enArm();
  }

  _slotName(r, s) {
    if (r.kind === "year") return `${MONTHS_LONG[s.start.getMonth()]} ${s.start.getFullYear()}`;
    if (r.kind === "day") return `kl. ${pad(s.start.getHours())}–${pad((s.start.getHours() + 1) % 24)}`;
    return dateLong(s.start);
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
.svgi{width:var(--mdc-icon-size,22px);height:var(--mdc-icon-size,22px);flex:none}.pnav .svgi,.drill .svgi{width:18px;height:18px}.row .ic.svgi{box-sizing:border-box;padding:8px;width:34px;height:34px}.note .svgi{width:18px;height:18px}
.pic{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;color:var(--h);background:color-mix(in srgb,var(--h) 16%,transparent)}.pic ha-icon{--mdc-icon-size:22px}
.pt h3{margin:0;font-size:17px;font-weight:850}.pt small{display:block;font-size:12.5px;color:var(--secondary-text-color);line-height:1.4}
.pr{display:grid;justify-items:end}.pr .acc{font-size:20px;font-weight:850;color:var(--h)}.pr small{font-size:11.5px;color:var(--secondary-text-color)}
.chart{display:grid;gap:4px;align-items:end;height:190px;padding-top:18px}
.bar{position:relative;height:100%;min-width:0;padding:0;border:0;background:none;cursor:pointer;color:inherit;font:inherit}
.bar .bcol{position:absolute;left:0;right:0;top:0;bottom:18px}
.bar i{position:absolute;left:0;right:0;bottom:0;border-radius:6px 6px 2px 2px}
.bar .ghost{left:-3px;right:-3px;background:color-mix(in srgb,var(--primary-text-color) 12%,transparent)}
.bar .home{background:linear-gradient(180deg,color-mix(in srgb,var(--h) 70%,#fff),var(--h))}
.bar .away{background:var(--away)}
.bar.on .home{box-shadow:0 0 0 2px var(--primary-text-color)}.bar.fut{opacity:.35}
.bar b{position:absolute;left:50%;transform:translateX(-50%);font-size:11px;font-weight:800;white-space:nowrap;pointer-events:none}
.bar .blab{position:absolute;left:0;right:0;bottom:0;font-size:11px;color:var(--secondary-text-color);text-align:center;white-space:nowrap}
.pbar .lv button{padding:8px 11px}
.crumbs{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;color:var(--secondary-text-color)}.crumbs b{color:var(--primary-text-color);text-transform:capitalize}
.crumb{padding:4px 10px;border-radius:999px;border:1px solid var(--l);font-weight:700;text-transform:capitalize}.sep{opacity:.6}
.mets{display:flex;gap:6px;flex-wrap:wrap;margin:-2px 0 6px}.mets button{padding:6px 11px;border-radius:999px;font-size:12.5px;font-weight:750;border:1px solid var(--l);color:var(--secondary-text-color)}
.mets button.on{color:#fff;background:var(--h);border-color:transparent}
.chart.k-week{grid-template-columns:repeat(7,minmax(0,1fr));gap:10px}.chart.k-day{grid-template-columns:repeat(24,minmax(0,1fr));gap:3px}.chart.k-year{grid-template-columns:repeat(12,minmax(0,1fr));gap:8px}.chart.k-month{grid-template-columns:repeat(31,minmax(0,1fr));gap:2px}
.bar .home.solo{background:linear-gradient(180deg,color-mix(in srgb,var(--w) 65%,#fff),var(--w))}
.read .drill{margin-left:auto;display:inline-flex;align-items:center;gap:2px;padding:7px 12px;border-radius:999px;background:var(--h);color:#fff;font-size:12.5px;font-weight:800}.read .drill ha-icon{--mdc-icon-size:16px}
.k-day .bar i,.k-month .bar i{border-radius:3px 3px 1px 1px}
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
@media (max-width:620px){.chart{height:170px}.chart.k-year{gap:4px}.chart.k-week{gap:6px}.pbar{gap:8px}.pbar .lv button{padding:7px 9px;font-size:12.5px}.bar b{font-size:10px}.row .v span{white-space:normal}.pnav b{min-width:96px}}
`;

if (!customElements.get("ha-ev-history-card")) customElements.define("ha-ev-history-card", HAEvHistoryCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ha-ev-history-card")) {
  window.customCards.push({ type: "ha-ev-history-card", name: "EV History Card", description: "Bilens forbrug fra EV Ledger: opladning og udgifter pr. måned og dag, hvornår der lades, og alle opladninger og ture." });
}
console.info(`%c HA-EV-HISTORY-CARD %c ${VERSION} `, "background:#34c27a;color:#000;font-weight:700", "");
