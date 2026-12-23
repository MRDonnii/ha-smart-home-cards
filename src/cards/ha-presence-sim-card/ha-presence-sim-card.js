import "../ha-ai-usage-card/ha-card-list-editor.js";
import { keepScroll } from "../shared/keep-scroll.js";

const VERSION = "0.2.0";

// 0.1.0 (Claude AI, 2026-12-23): overblik over hjemmesimuleringen. Læser historikken på én input_text, hvor
// automationerne skriver en linje pr. hændelse: "type|nøgle|navn|lysstyrke|minutter|tidspunkt(sek)".
// type = start, stop, on, off. Linjer med andre typer (fx prøvekørsler) springes over.
// 0.2.0 (Claude AI, 2026-12-23; bruger: "man kan se en forudsigelse"): fanen Forudsigelse viser planen fra
// plan_entity (attributten plan: [{t: sek, r: nøgle, l: lys, p: %, m: min}]), som automationen følger.

const DAY = 864e5;
const SHIFT = 5 * 3600e3; // natten indtil kl. 05 hører til aftenen før
const WD = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const p2 = (n) => String(n).padStart(2, "0");
const clock = (t) => { const d = new Date(t); return `${p2(d.getHours())}.${p2(d.getMinutes())}`; };
const dayKey = (t) => { const d = new Date(t - SHIFT); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const dayName = (key, now) => {
  if (key === dayKey(now)) return "I dag";
  if (key === dayKey(now - DAY)) return "I går";
  if (key === dayKey(now + DAY)) return "I morgen";
  const [y, m, d] = key.split("-").map(Number);
  return `${WD[new Date(y, m - 1, d).getDay()]} ${d}/${m}`;
};
const mins = (ms) => { const m = Math.max(1, Math.round(ms / 60e3)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} t ${m % 60 ? `${m % 60} min` : ""}`.trim(); };

export function parseSimLine(value) {
  const [type, key, name, pct, min, stamp] = String(value || "").split("|");
  const t = Number(stamp) * 1000;
  if (!["start", "stop", "on", "off"].includes(type) || !Number.isFinite(t) || t <= 0) return null;
  return { type, key, name, pct: Number(pct) || 0, min: Number(min) || 0, t };
}

// Planlagte perioder, der ikke er forbi endnu.
export function planSpans(plan, rooms, now) {
  const names = new Map((rooms || []).map((r) => [r.key, r.name]));
  return (Array.isArray(plan) ? plan : [])
    .map((e) => ({ key: e.r, name: names.get(e.r) || e.r, pct: Number(e.p) || 0, min: Number(e.m) || 0, start: Number(e.t) * 1000, end: Number(e.t) * 1000 + (Number(e.m) || 0) * 60e3 }))
    .filter((s) => s.key && s.min > 0 && s.end > now)
    .sort((a, b) => a.start - b.start);
}

// Parrer tændt/slukket til perioder. En periode uden slutning er stadig i gang, hvis simuleringen kører.
export function buildSpans(events, now, running) {
  const spans = [];
  const open = new Map();
  for (const e of events) {
    if (e.type === "on") {
      const prev = open.get(e.key);
      if (prev) prev.end = Math.min(e.t, prev.start + prev.min * 60e3 || e.t);
      const span = { key: e.key, name: e.name, pct: e.pct, min: e.min, start: e.t, end: null };
      open.set(e.key, span); spans.push(span);
    } else if (e.type === "off") {
      const span = open.get(e.key);
      if (span) { span.end = e.t; open.delete(e.key); }
    }
  }
  for (const span of open.values()) {
    const planned = span.start + Math.max(1, span.min) * 60e3;
    if (running && now < planned + 90e3) { span.end = now; span.live = true; }
    else span.end = Math.min(planned, now);
  }
  return spans;
}

class HAPresenceSimCard extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._events = null; this._sel = null; this._all = false; this._pick = null; this._sig = ""; this._stamp = ""; this._error = false; this._tab = null; this._next = null; this._busy = ""; }

  static getStubConfig() {
    return { title: "Hjemmesimulering", log_entity: "input_text.hjemmesimulering_log", switch_entity: "input_boolean.hjemmesimulering", alarm_entity: "alarm_control_panel.alarm", plan_entity: "sensor.hjemmesimulering_plan", plan_script: "script.hjemmesimulering_lav_plan", days: 7, rooms: [], plan: [] };
  }

  static getConfigElement() {
    const e = document.createElement("ha-card-list-editor");
    e.schema = {
      fields: [
        { key: "title", label: "Titel" },
        { key: "log_entity", label: "Logbog (input_text)", type: "entity" },
        { key: "switch_entity", label: "Kontakt for simuleringen", type: "entity" },
        { key: "alarm_entity", label: "Alarm", type: "entity" },
        { key: "plan_entity", label: "Plan-sensor (forudsigelse)", type: "entity" },
        { key: "plan_script", label: "Script der laver en ny plan", type: "entity" },
      ],
      collections: [
        { key: "rooms", label: "Rum (rækkefølge på tidslinjen)", itemLabel: "rum", defaults: { key: "", name: "Rum" }, fields: [{ key: "key", label: "Nøgle i logbogen" }, { key: "name", label: "Navn" }] },
        { key: "plan", label: "Forklaring af døgnet", itemLabel: "tidsrum", defaults: { when: "", text: "" }, fields: [{ key: "when", label: "Hvornår" }, { key: "text", label: "Hvad der sker" }] },
      ],
    };
    return e;
  }

  setConfig(config) {
    const c = { ...HAPresenceSimCard.getStubConfig(), ...config };
    c.rooms = (Array.isArray(c.rooms) ? c.rooms : []).filter((r) => r?.key);
    c.plan = Array.isArray(c.plan) ? c.plan : [];
    this._config = c; this._events = null; this._stamp = ""; this._sig = "";
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    const c = this._config; if (!c) return;
    const log = hass.states[c.log_entity];
    const stamp = `${log?.last_updated}`;
    if (stamp !== this._stamp) { this._stamp = stamp; this._queueLoad(this._events ? 900 : 0); }
    const sig = `${hass.states[c.switch_entity]?.state}|${hass.states[c.alarm_entity]?.state}|${this._above()}|${hass.states[c.plan_entity]?.last_updated}`;
    if (sig !== this._sig) { this._sig = sig; this._render(); }
  }

  getCardSize() { return 12; }

  connectedCallback() {
    // Tidslinjen rykker sig, mens noget er tændt; hent også igen af og til, hvis en opdatering blev overset.
    this._tick = setInterval(() => this._render(), 60e3);
    this._reload = setInterval(() => this._queueLoad(0), 5 * 60e3);
  }

  disconnectedCallback() { clearInterval(this._tick); clearInterval(this._reload); clearTimeout(this._later); }

  _above() { return (this._hass?.states["sun.sun"]?.attributes?.elevation ?? -1) >= 3; }

  _queueLoad(delay) { clearTimeout(this._later); this._later = setTimeout(() => this._load(), delay); }

  async _load() {
    const c = this._config, hass = this._hass; if (!c || !hass) return;
    const now = Date.now();
    const start = now - (Number(c.days) || 7) * DAY;
    try {
      const result = await hass.callWS({ type: "history/history_during_period", start_time: new Date(start).toISOString(), end_time: new Date(now + 60e3).toISOString(), entity_ids: [c.log_entity], minimal_response: true, no_attributes: true, significant_changes_only: false });
      const seen = new Set();
      this._events = (result?.[c.log_entity] || [])
        .map((row) => ({ raw: row.s ?? row.state }))
        .filter((row) => !seen.has(row.raw) && seen.add(row.raw))
        .map((row) => parseSimLine(row.raw))
        .filter((e) => e && e.t >= start)
        .sort((a, b) => a.t - b.t);
      this._error = false;
    } catch (err) { this._error = true; this._events = this._events || []; }
    this._render();
  }

  _status() {
    const c = this._config, st = this._hass.states;
    const on = st[c.switch_entity]?.state === "on";
    const armed = st[c.alarm_entity]?.state === "armed_away";
    if (on && armed) return this._above() ? ["wait", "Venter på mørke", "Den går i gang, når det begynder at blive mørkt."] : ["run", "Kører nu", "Huset ser beboet ud."];
    if (on) return ["wait", "Valgt", "Venter på at alarmen bliver slået til."];
    return ["off", "Slået fra", "Vælg «hjemmesimulering», når du kører hjemmefra."];
  }

  _render() {
    if (!this._hass || !this._config) return;
    keepScroll(this, () => this._paint());
  }

  _paint() {
    const c = this._config, now = Date.now();
    const [state, label, sub] = this._status();
    const events = this._events || [];
    const spans = buildSpans(events, now, state !== "off");
    const days = [...new Set(events.map((e) => dayKey(e.t)))].sort().reverse();
    const sel = days.includes(this._sel) ? this._sel : days[0];
    const dayEvents = events.filter((e) => dayKey(e.t) === sel);
    const daySpans = spans.filter((s) => dayKey(s.start) === sel);
    const live = spans.filter((s) => s.live);

    const plan = this._hass.states[c.plan_entity];
    const tab = this._tab || (days.length ? "past" : "next");
    const tabs = c.plan_entity ? `<div class="tabs">${[["past", "Det der skete"], ["next", "Forudsigelse"]].map(([k, t]) => `<button class="tab${tab === k ? " on" : ""}" data-tab="${k}">${t}</button>`).join("")}</div>` : "";

    let body;
    if (tab === "next") body = this._forecast(plan, state, now);
    else if (!this._events) body = `<p class="mut">Henter logbogen …</p>`;
    else if (!days.length) body = `<div class="empty"><ha-icon icon="mdi:home-clock-outline"></ha-icon><b>${this._error ? "Logbogen kunne ikke hentes" : "Ingen kørsler endnu"}</b><span>${this._error ? "Prøv at genindlæse siden." : `Når simuleringen har kørt, kan du se her, hvad der blev tændt og hvornår. Der vises ${Number(c.days) || 7} dage.`}</span></div>`;
    else body = `<div class="chips">${days.map((d) => `<button class="chip${d === sel ? " on" : ""}" data-day="${d}">${esc(dayName(d, now))}</button>`).join("")}</div>
      ${this._tiles(daySpans)}
      ${this._timeline(daySpans, dayEvents, now)}
      ${this._list(dayEvents)}`;

    this.shadowRoot.innerHTML = `<style>${HAPresenceSimCard.css}</style>
      <ha-card>
        <div class="head">
          <div class="ic ${state}"><ha-icon icon="mdi:home-lightbulb-outline"></ha-icon></div>
          <div class="ttl"><h2>${esc(c.title)}</h2><span>${esc(sub)}</span></div>
          <em class="pill ${state}">${label}</em>
        </div>
        ${live.length ? `<div class="live"><span>Tændt lige nu</span>${live.map((s) => `<b>${esc(s.name)}</b>`).join("")}</div>` : ""}
        ${tabs}
        ${body}
        ${c.plan.length ? `<div class="sec">Sådan fordeler den døgnet</div><ul class="plan">${c.plan.map((p) => `<li><b>${esc(p.when)}</b><span>${esc(p.text)}</span></li>`).join("")}</ul>` : ""}
      </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { this._tab = b.dataset.tab; this._all = false; this._pick = null; this._render(); }));
    this.shadowRoot.querySelectorAll("[data-next]").forEach((b) => b.addEventListener("click", () => { this._next = b.dataset.next; this._all = false; this._pick = null; this._render(); }));
    this.shadowRoot.querySelector("[data-new]")?.addEventListener("click", () => this._newPlan());
    this.shadowRoot.querySelectorAll("[data-day]").forEach((b) => b.addEventListener("click", () => { this._sel = b.dataset.day; this._all = false; this._pick = null; this._render(); }));
    this.shadowRoot.querySelectorAll("[data-span]").forEach((b) => b.addEventListener("click", () => { this._pick = b.dataset.span; this._render(); }));
    this.shadowRoot.querySelector("[data-more]")?.addEventListener("click", () => { this._all = !this._all; this._render(); });
  }

  async _newPlan() {
    const c = this._config, [domain, name] = String(c.plan_script).split(".");
    this._busy = `${this._hass.states[c.plan_entity]?.last_updated}`; this._pick = null; this._render();
    try { await this._hass.callService(domain, name, { ny: true }); }
    catch (err) { this._busy = ""; this._render(); }
  }

  _forecast(plan, state, now) {
    const c = this._config;
    if (this._busy && this._busy !== `${plan?.last_updated}`) this._busy = "";
    const button = c.plan_script ? `<button class="more" data-new="1"${this._busy ? " disabled" : ""}>${this._busy ? "Laver ny plan …" : "Lav en ny plan"}</button>` : "";
    const spans = planSpans(plan?.attributes?.plan, c.rooms, now);
    if (!spans.length) return `<div class="empty"><ha-icon icon="mdi:calendar-clock"></ha-icon><b>Ingen plan endnu</b><span>Planen laves automatisk hver time. Du kan også lave en nu.</span></div>${button}`;
    const days = [...new Set(spans.map((s) => dayKey(s.start)))].sort();
    const sel = days.includes(this._next) ? this._next : days[0];
    const day = spans.filter((s) => dayKey(s.start) === sel);
    const coming = spans.find((s) => s.start > now);
    const note = state === "off" ? "Sådan vil den gøre, hvis du slår hjemmesimulering til." : "Det her har den tænkt sig at gøre.";
    const rows = day.map((s) => `<li class="on"><time>${clock(s.start)}</time><ha-icon icon="mdi:lightbulb-outline"></ha-icon><b>${esc(s.name)}</b><span>${s.pct} % · ${mins(s.end - s.start)}</span></li>`);
    const shown = this._all ? rows : rows.slice(0, 12);
    return `<p class="note">${note} Lys ved person i haven kan ikke forudses.</p>
      ${coming ? `<div class="next"><ha-icon icon="mdi:clock-fast"></ha-icon><span>Næste</span><b>${esc(coming.name)}</b><em>${dayKey(coming.start) === dayKey(now) ? "" : `${esc(dayName(dayKey(coming.start), now).toLowerCase())} `}kl. ${clock(coming.start)}</em></div>` : ""}
      <div class="chips">${days.map((d) => `<button class="chip${d === sel ? " on" : ""}" data-next="${d}">${esc(dayName(d, now))}</button>`).join("")}</div>
      ${this._tiles(day)}
      <div class="fc">${this._timeline(day, [], now)}</div>
      <div class="sec">Planen time for time</div><ul class="log">${shown.join("")}</ul>${rows.length > 12 ? `<button class="more" data-more="1">${this._all ? "Vis færre" : `Vis alle ${rows.length}`}</button>` : ""}
      ${button}`;
  }

  _tiles(spans) {
    const rooms = new Set(spans.map((s) => s.key)).size;
    const total = spans.reduce((sum, s) => sum + Math.max(0, s.end - s.start), 0);
    const first = spans.length ? Math.min(...spans.map((s) => s.start)) : 0;
    const last = spans.length ? Math.max(...spans.map((s) => s.end)) : 0;
    const tile = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`;
    return `<div class="tiles">${tile(spans.length, "tændinger")}${tile(rooms, "rum")}${tile(total ? mins(total) : "0 min", "lys i alt")}${tile(spans.length ? `${clock(first)}–${clock(last)}` : "–", "tidsrum")}</div>`;
  }

  _timeline(spans, events, now) {
    if (!spans.length) return `<p class="mut">Der blev ikke tændt noget lys denne dag.</p>`;
    const HOUR = 3600e3;
    const floor = (t) => { const d = new Date(t); d.setMinutes(0, 0, 0); return d.getTime(); };
    let from = floor(Math.min(...spans.map((s) => s.start), ...events.map((e) => e.t)));
    let to = floor(Math.max(...spans.map((s) => s.end), ...events.map((e) => e.t))) + HOUR;
    if (to - from < 3 * HOUR) to = from + 3 * HOUR;
    const span = to - from;
    const step = Math.max(1, Math.ceil(span / HOUR / 6));
    const ticks = [];
    for (let t = from, i = 0; t <= to; t += HOUR, i++) if (i % step === 0) ticks.push(t);
    const left = (t) => ((t - from) / span) * 100;
    const grid = ticks.map((t) => `<i style="left:${left(t)}%"></i>`).join("");

    const order = this._config.rooms.map((r) => ({ key: r.key, name: r.name }));
    for (const s of spans) if (!order.some((r) => r.key === s.key)) order.push({ key: s.key, name: s.name });

    const rows = order.map((room) => {
      const bars = spans.filter((s) => s.key === room.key).map((s) => {
        const id = `${s.key}-${s.start}`;
        const text = `${s.name}: ${clock(s.start)}–${s.live ? "nu" : clock(s.end)}`;
        return `<button class="bar${s.live ? " liv" : ""}${this._pick === id ? " sel" : ""}" data-span="${esc(id)}" style="left:${left(s.start)}%;width:${Math.max(0.8, left(s.end) - left(s.start))}%" title="${esc(text)}" aria-label="${esc(text)}"></button>`;
      }).join("");
      return `<div class="row${bars ? "" : " none"}"><span>${esc(room.name)}</span><div class="track">${grid}${bars}</div></div>`;
    }).join("");

    const picked = spans.find((s) => `${s.key}-${s.start}` === this._pick);
    const info = picked
      ? `<b>${esc(picked.name)}</b> ${clock(picked.start)}–${picked.live ? "nu" : clock(picked.end)} · ${mins(picked.end - picked.start)}${picked.pct ? ` · ${picked.pct} % lys` : ""}`
      : "Tryk på en bjælke for at se detaljer.";
    const nowLine = now >= from && now <= to ? `<div class="row nowrow"><span></span><div class="track"><u style="left:${left(now)}%"></u></div></div>` : "";

    return `<div class="sec">Tidslinje</div>
      <div class="tl">
        <div class="row axis"><span></span><div class="track">${ticks.map((t) => `<em style="left:${left(t)}%">${p2(new Date(t).getHours())}</em>`).join("")}</div></div>
        <div class="rows">${rows}${nowLine}</div>
      </div>
      <div class="info">${info}</div>`;
  }

  _list(events) {
    const items = events.slice().reverse().map((e) => {
      const map = {
        start: ["mdi:play-circle-outline", "Simuleringen startede", ""],
        stop: ["mdi:stop-circle-outline", "Simuleringen stoppede", ""],
        on: ["mdi:lightbulb-on", `${e.name} tændt`, [e.pct ? `${e.pct} %` : "", e.min ? `ca. ${e.min} min` : ""].filter(Boolean).join(" · ")],
        off: ["mdi:lightbulb-outline", `${e.name} slukket`, ""],
      };
      const [icon, text, extra] = map[e.type];
      return `<li class="${e.type}"><time>${clock(e.t)}</time><ha-icon icon="${icon}"></ha-icon><b>${esc(text)}</b><span>${esc(extra)}</span></li>`;
    });
    const shown = this._all ? items : items.slice(0, 12);
    return `<div class="sec">Hvad der skete</div><ul class="log">${shown.join("")}</ul>${items.length > 12 ? `<button class="more" data-more="1">${this._all ? "Vis færre" : `Vis alle ${items.length}`}</button>` : ""}`;
  }
}

HAPresenceSimCard.css = `
:host{display:block}
ha-card{padding:18px;overflow:hidden;--sim:color-mix(in srgb,#f59e0b 82%,var(--primary-text-color));--line:color-mix(in srgb,var(--primary-text-color) 9%,transparent)}
.head{display:flex;align-items:center;gap:12px}
.ic{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;flex:0 0 auto;background:var(--line);color:var(--secondary-text-color)}
.ic.run{background:color-mix(in srgb,#f59e0b 20%,transparent);color:var(--sim)}
.ttl{flex:1;min-width:0}
h2{margin:0;font-size:19px;line-height:1.25;color:var(--primary-text-color)}
.ttl span{font-size:13px;color:var(--secondary-text-color)}
.pill{font-style:normal;font-size:12px;font-weight:700;padding:5px 11px;border-radius:999px;background:var(--line);color:var(--secondary-text-color);white-space:nowrap}
.pill.run{background:color-mix(in srgb,#10b981 18%,transparent);color:color-mix(in srgb,#10b981 62%,var(--primary-text-color))}
.pill.wait{background:color-mix(in srgb,#3b82f6 18%,transparent);color:color-mix(in srgb,#3b82f6 62%,var(--primary-text-color))}
.live{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px}
.live span{font-size:12.5px;color:var(--secondary-text-color);margin-right:2px}
.live b{font-size:12.5px;padding:4px 10px;border-radius:999px;background:color-mix(in srgb,#f59e0b 20%,transparent);color:var(--primary-text-color)}
.chips{display:flex;gap:8px;margin-top:14px;overflow-x:auto;scrollbar-width:none}
.chip{flex:0 0 auto;font:inherit;font-size:13px;font-weight:600;padding:7px 13px;border-radius:999px;border:0;cursor:pointer;background:var(--line);color:var(--secondary-text-color)}
.chip.on{background:#2563eb;color:#fff}
.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}
.tiles div{padding:10px 8px;border-radius:12px;background:color-mix(in srgb,var(--primary-text-color) 5%,transparent);text-align:center}
.tiles b{display:block;font-size:16px;color:var(--primary-text-color);white-space:nowrap}
.tiles span{font-size:11.5px;color:var(--secondary-text-color)}
@media(max-width:480px){.tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
.sec{margin:18px 0 8px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--secondary-text-color)}
.row{display:flex;align-items:center;gap:8px}
.row>span{flex:0 0 96px;font-size:12.5px;color:var(--primary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row.none>span{opacity:.45}
.row>.track{position:relative;flex:1;height:22px}
.rows{position:relative}
.rows .row+.row{border-top:1px solid var(--line)}
.track i{position:absolute;top:0;bottom:0;width:1px;background:var(--line)}
.axis .track{height:16px}
.axis em{position:absolute;transform:translateX(-50%);font-style:normal;font-size:11px;font-variant-numeric:tabular-nums;color:var(--secondary-text-color)}
.axis em:first-child{transform:none}
.axis em:last-child{transform:translateX(-100%)}
.bar{position:absolute;top:4px;height:14px;min-width:4px;padding:0;border:0;border-radius:4px;background:var(--sim);cursor:pointer}
.bar::after{content:"";position:absolute;inset:-4px -3px}
.bar.sel{outline:2px solid var(--primary-text-color);outline-offset:1px}
.bar.liv{animation:pulse 2s ease-in-out infinite}
@keyframes pulse{50%{opacity:.5}}
@media(prefers-reduced-motion:reduce){.bar.liv{animation:none}}
.nowrow{position:absolute;inset:0;pointer-events:none;border:0!important}
.nowrow .track{height:100%}
.nowrow u{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:#ef4444}
.info{margin-top:8px;padding:8px 12px;border-radius:10px;font-size:13px;background:color-mix(in srgb,var(--primary-text-color) 5%,transparent);color:var(--secondary-text-color)}
.info b{color:var(--primary-text-color)}
ul{list-style:none;margin:0;padding:0}
.log li{display:flex;align-items:center;gap:10px;padding:7px 0;font-size:14px}
.log li+li{border-top:1px solid var(--line)}
.log time{flex:0 0 40px;font-size:13px;font-variant-numeric:tabular-nums;color:var(--secondary-text-color)}
.log ha-icon{--mdc-icon-size:18px;color:var(--secondary-text-color);flex:0 0 auto}
.log li.on ha-icon{color:var(--sim)}
.log b{font-weight:600;color:var(--primary-text-color)}
.log li.off b{font-weight:500;color:var(--secondary-text-color)}
.log span{margin-left:auto;font-size:12.5px;color:var(--secondary-text-color);white-space:nowrap}
.more{display:block;margin:8px auto 0;font:inherit;font-size:13px;font-weight:600;padding:7px 14px;border:0;border-radius:999px;background:var(--line);color:var(--primary-text-color);cursor:pointer}
.plan li{display:flex;gap:12px;padding:6px 0;font-size:13.5px;line-height:1.4}
.plan li+li{border-top:1px solid var(--line)}
.plan b{flex:0 0 96px;font-variant-numeric:tabular-nums;color:var(--primary-text-color)}
.plan span{color:var(--secondary-text-color)}
.empty{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:26px 14px;margin-top:14px;border-radius:14px;background:color-mix(in srgb,var(--primary-text-color) 4%,transparent)}
.empty ha-icon{--mdc-icon-size:34px;color:var(--secondary-text-color)}
.empty b{color:var(--primary-text-color)}
.empty span{font-size:13.5px;color:var(--secondary-text-color);line-height:1.45;max-width:360px}
.mut{font-size:13.5px;color:var(--secondary-text-color)}
.tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:14px;padding:4px;border-radius:14px;background:var(--line)}
.tab{font:inherit;font-size:14px;font-weight:700;padding:9px;border:0;border-radius:11px;background:none;color:var(--secondary-text-color);cursor:pointer}
.tab.on{background:color-mix(in srgb,var(--primary-text-color) 14%,transparent);color:var(--primary-text-color)}
.note{margin:12px 0 0;font-size:13.5px;line-height:1.45;color:var(--secondary-text-color)}
.next{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#3b82f6 14%,transparent);color:var(--primary-text-color);font-size:14px}
.next ha-icon{--mdc-icon-size:18px;color:color-mix(in srgb,#3b82f6 70%,var(--primary-text-color))}
.next span{color:var(--secondary-text-color)}
.next em{margin-left:auto;font-style:normal;font-weight:700;font-variant-numeric:tabular-nums}
.fc .bar{background:color-mix(in srgb,#3b82f6 78%,var(--primary-text-color))}
.more[disabled]{opacity:.6;cursor:default}
`;

if (!customElements.get("ha-presence-sim-card")) customElements.define("ha-presence-sim-card", HAPresenceSimCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-presence-sim-card", name: "HA Presence Sim Card", description: "Overblik over hjemmesimuleringen: tidslinje pr. rum og logbog over hvad der blev tændt hvornår", preview: false });
console.info(`%c HA PRESENCE SIM CARD %c v${VERSION} `, "background:#f59e0b;color:#111;font-weight:700", "");
