import "../ha-ai-usage-card/ha-card-list-editor.js";
import { keepScroll } from "../shared/keep-scroll.js";

const VERSION = "0.4.0";

// 0.1.0 (Claude AI, 2026-12-23): overblik over hjemmesimuleringen. Læser historikken på én input_text, hvor
// automationerne skriver en linje pr. hændelse: "type|nøgle|navn|lysstyrke|minutter|tidspunkt(sek)".
// type = start, stop, on, off. Linjer med andre typer (fx prøvekørsler) springes over.
// 0.2.0 (Claude AI, 2026-12-23; bruger: "man kan se en forudsigelse"): fanen Forudsigelse viser planen fra
// plan_entity (attributten plan: [{t: sek, r: nøgle, l: lys, p: %, m: min}]), som automationen følger.
// 0.3.0 (Claude AI, 2026-12-23; bruger: "designet lidt mere à la mit"): samme stil som Sparetilstand og Sikkerhed:
// farvet topfelt med døgnring, paneler, ikon og samlet tid pr. rum. Bjælkens styrke viser lysstyrken.
// 0.4.0 (Claude AI, 2026-12-23; bruger: "en tidslinje man kan trække i ... med vores 3D-husrendering ... opfra"): et punkt i
// tiden kan trækkes hen over tidslinjen eller afspilles, både for det der skete og for planen. Med `house` vises et husbillede,
// der følger med. house: { dashboard, type, options, height } finder et andet korts opsætning på et dashboard (så den ikke skal
// skrives to gange). Kortet skal have metoden setReplay({ at: ms, lights: { "light.x": 0..1 } }).
// lamps: { "light.gruppe": ["light.pære", ...] } når husbilledet kender pærerne og ikke gruppen. Logbogens linje må slutte med
// "|light.a,light.b" (det der blev tændt).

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
  const [type, key, name, pct, min, stamp, lights] = String(value || "").split("|");
  const t = Number(stamp) * 1000;
  if (!["start", "stop", "on", "off"].includes(type) || !Number.isFinite(t) || t <= 0) return null;
  return { type, key, name, pct: Number(pct) || 0, min: Number(min) || 0, t, lights: String(lights || "").split(",").filter(Boolean) };
}

// Planlagte perioder, der ikke er forbi endnu.
export function planSpans(plan, rooms, now) {
  const names = new Map((rooms || []).map((r) => [r.key, r.name]));
  return (Array.isArray(plan) ? plan : [])
    .map((e) => ({ key: e.r, name: names.get(e.r) || e.r, pct: Number(e.p) || 0, min: Number(e.m) || 0, lights: [].concat(e.l || []), start: Number(e.t) * 1000, end: Number(e.t) * 1000 + (Number(e.m) || 0) * 60e3 }))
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
      const span = { key: e.key, name: e.name, pct: e.pct, min: e.min, lights: e.lights || [], start: e.t, end: null };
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

// Samlet tid med mindst ét lys tændt; perioder der overlapper tælles kun én gang.
export function mergeSpans(spans) {
  const out = [];
  for (const s of spans.slice().sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else out.push({ start: s.start, end: s.end });
  }
  return out;
}

// Hvad der er tændt på et tidspunkt: perioderne og lysene med styrke 0..1 (grupper foldes ud med lamps).
export function litAt(spans, t, lamps = {}) {
  const on = spans.filter((s) => s.start <= t && t < s.end);
  const lights = {};
  for (const s of on) for (const id of s.lights || []) for (const lamp of lamps[id] || [id]) lights[lamp] = Math.max(lights[lamp] || 0, (s.pct || 60) / 100);
  return { on, lights };
}

class HAPresenceSimCard extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._events = null; this._sel = null; this._all = false; this._pick = null; this._sig = ""; this._stamp = ""; this._error = false; this._tab = null; this._next = null; this._busy = ""; this._cur = null; this._range = null; this._house = null; this._houseState = ""; }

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
        { key: "rooms", label: "Rum (rækkefølge på tidslinjen)", itemLabel: "rum", defaults: { key: "", name: "Rum" }, fields: [{ key: "key", label: "Nøgle i logbogen" }, { key: "name", label: "Navn" }, { key: "icon", label: "Ikon" }] },
        { key: "plan", label: "Forklaring af døgnet", itemLabel: "tidsrum", defaults: { when: "", text: "" }, fields: [{ key: "when", label: "Hvornår" }, { key: "text", label: "Hvad der sker" }] },
      ],
    };
    return e;
  }

  setConfig(config) {
    const c = { ...HAPresenceSimCard.getStubConfig(), ...config };
    c.rooms = (Array.isArray(c.rooms) ? c.rooms : []).filter((r) => r?.key);
    c.plan = Array.isArray(c.plan) ? c.plan : [];
    c.lamps = c.lamps && typeof c.lamps === "object" ? c.lamps : {};
    if (JSON.stringify(c.house) !== JSON.stringify(this._config?.house)) { this._stop(); this._house = null; this._houseState = ""; this._root = null; }
    this._config = c; this._events = null; this._stamp = ""; this._sig = "";
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    const c = this._config; if (!c) return;
    if (this._house) this._house.hass = this._quietHass();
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

  disconnectedCallback() { clearInterval(this._tick); clearInterval(this._reload); clearTimeout(this._later); this._stop(); }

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
    if (on && armed) return this._above() ? ["wait", "Venter på mørke", "Den går i gang, når det bliver mørkt."] : ["run", "Kører nu", "Huset ser beboet ud."];
    if (on) return ["wait", "Klar", "Den går i gang, når alarmen er slået til."];
    return ["off", "Slået fra", "Vælg hjemmesimulering, når I kører hjemmefra."];
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (this._drag) { this._late = true; return; } // tegn først om, når fingeren er sluppet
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
    if (this._busy && this._busy !== `${plan?.last_updated}`) this._busy = "";
    const next = planSpans(plan?.attributes?.plan, c.rooms, now);
    const nextDays = [...new Set(next.map((s) => dayKey(s.start)))].sort();
    const nextSel = nextDays.includes(this._next) ? this._next : nextDays[0];
    const tab = this._tab || (days.length ? "past" : "next");
    const fc = tab === "next";
    const shown = fc ? next.filter((s) => dayKey(s.start) === nextSel) : daySpans;
    const coming = next.find((s) => s.start > now);
    const when = (t) => `${dayKey(t) === dayKey(now) ? "" : `${dayName(dayKey(t), now).toLowerCase()} `}kl. ${clock(t)}`;
    const chips = (fc ? nextDays : days).map((d) => `<button class="chip${d === (fc ? nextSel : sel) ? " on" : ""}" data-${fc ? "next" : "day"}="${d}">${esc(dayName(d, now))}</button>`).join("");

    const tabs = c.plan_entity ? `<div class="seg">${[["past", "Det der skete", "Hvad den har tændt"], ["next", "Forudsigelse", "Hvad den vil gøre"]].map(([k, t, u]) => `<button class="sg${tab === k ? " on" : ""}" data-tab="${k}" aria-pressed="${tab === k}"><b>${t}</b><small>${u}</small></button>`).join("")}</div>` : "";
    const newPlan = fc && c.plan_script ? `<button class="btn" data-new="1"${this._busy ? " disabled" : ""}><ha-icon icon="mdi:dice-multiple-outline"></ha-icon>${this._busy ? "Laver ny plan …" : "Lav en ny plan"}</button>` : "";

    let main;
    if (!shown.length) {
      const [icon, head, text] = fc ? ["mdi:calendar-clock", "Ingen plan endnu", "Planen laves af sig selv hver time. Du kan også lave en nu."]
        : !this._events ? ["mdi:timer-sand", "Henter logbogen …", ""]
        : this._error ? ["mdi:alert-circle-outline", "Logbogen kunne ikke hentes", "Prøv at genindlæse siden."]
        : days.length ? ["mdi:lightbulb-off-outline", "Intet lys denne dag", "Simuleringen var i gang, men nåede ikke at tænde noget."]
        : ["mdi:home-clock-outline", "Ingen kørsler endnu", `Når simuleringen har kørt, kan du se her, hvad der blev tændt og hvornår. Der vises ${Number(c.days) || 7} dage.`];
      main = `<section class="panel">${chips ? `<div class="chips">${chips}</div>` : ""}<div class="empty"><ha-icon icon="${icon}"></ha-icon><b>${head}</b><span>${text}</span>${newPlan}</div></section>`;
    } else main = `<section class="panel${fc ? " fc" : ""}">
        <div class="ph"><h3>Rum for rum</h3><div class="chips">${chips}</div></div>
        ${this._timeline(shown, fc ? [] : dayEvents, now)}
      </section>`;

    // Husbilledet må ikke flyttes eller tegnes om (så starter det forfra), så kun det over og under skiftes ud.
    if (!this._root) {
      this.shadowRoot.innerHTML = `<style>${HAPresenceSimCard.css}</style><ha-card lang="da"><div class="part" data-part="top"></div><section class="panel see" hidden>${this._playerHtml()}</section><div class="part" data-part="rest"></div></ha-card>`;
      this._root = this.shadowRoot.querySelector("ha-card");
      this._bindPlayer();
    }
    const part = (name, html) => { this._root.querySelector(`[data-part="${name}"]`).innerHTML = html; };
    part("top", `
        <section class="hero ${state}">
          <div class="h-top">
            <div class="h-txt">
              <div class="h-eye"><span class="leaf"><ha-icon icon="mdi:home-lightbulb-outline"></ha-icon></span>${esc(c.title)}</div>
              <div class="h-big">${label}</div>
              <div class="h-sub">${esc(sub)}</div>
            </div>
            ${this._dial(shown, fc, now)}
          </div>
          ${live.length ? `<div class="live"><span>Tændt lige nu</span>${live.map((s) => `<b><ha-icon icon="${this._icon(s.key)}"></ha-icon>${esc(s.name)}</b>`).join("")}</div>` : ""}
          ${coming ? `<div class="h-next"><ha-icon icon="${this._icon(coming.key)}"></ha-icon><div><small>${state === "off" ? "Næste i planen" : "Næste"}</small><b>${esc(coming.name)}</b></div><em>${esc(when(coming.start))}</em></div>` : ""}
          ${shown.length ? this._tiles(shown) : ""}
        </section>
        ${tabs}`);
    part("rest", `
        ${main}
        <div class="cols${shown.length && c.plan.length ? " two" : ""}">
          ${shown.length ? `<section class="panel${fc ? " fc" : ""}"><div class="ph"><h3>${fc ? "Planen" : "Logbog"}</h3>${newPlan}</div>${this._list(shown, fc ? [] : dayEvents)}
            ${fc ? `<p class="lead">Ser et kamera en person i haven, tændes der også lys. Det kan planen ikke vide på forhånd.</p>` : ""}</section>` : ""}
          ${c.plan.length ? `<section class="panel"><h3>Sådan fordeler den døgnet</h3><ul class="plan">${c.plan.map((p) => `<li><b>${esc(p.when)}</b><span>${esc(p.text)}</span></li>`).join("")}</ul></section>` : ""}
        </div>`);
    const see = this._root.querySelector(".see");
    see.hidden = !shown.length; see.classList.toggle("fc", fc);
    this._setMoment(shown, fc, fc ? nextSel : sel, now);
    this._bindDrag();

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

  // ---- Punktet i tiden: skyder, afspilning, tidslinje og husbillede følges ad ----
  _playerHtml() {
    return `<div class="ph"><h3 data-clock></h3><span class="lit" data-lit></span></div>
      ${this._config.house ? `<div class="house" style="--hh:${Number(this._config.house.height) || 560}px"><span class="wait">Henter huset …</span></div>` : ""}
      <div class="play"><button class="btn round" data-play aria-label="Afspil"><ha-icon icon="mdi:play"></ha-icon></button>
        <div class="slide"><canvas aria-hidden="true"></canvas><input type="range" min="0" max="1000" step="1" aria-label="Tidspunkt"><div class="ends"><span data-from></span><span data-to></span></div></div></div>`;
  }

  _bindPlayer() {
    const see = this._root.querySelector(".see"), input = see.querySelector("input");
    input.addEventListener("input", () => { this._stop(); this._moveTo(this._range.from + (Number(input.value) / 1000) * (this._range.to - this._range.from)); });
    see.querySelector("[data-play]").addEventListener("click", () => (this._playing ? this._stop() : this._play()));
  }

  // Kan også trækkes direkte på tidslinjen. Et tryk på en bjælke viser stadig bjælkens detaljer.
  _bindDrag() {
    const rows = this._root.querySelector(".rows"), track = rows?.querySelector(".track"); if (!track) return;
    const at = (e) => { const r = track.getBoundingClientRect(); return this._range.from + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (this._range.to - this._range.from); };
    let start = null;
    rows.addEventListener("pointerdown", (e) => { const r = track.getBoundingClientRect(); if (e.button || e.clientX < r.left - 6 || e.clientX > r.right + 6) return; start = { x: e.clientX, id: e.pointerId, moved: false }; });
    rows.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id) return;
      if (!start.moved && Math.abs(e.clientX - start.x) < 5) return;
      if (!start.moved) { start.moved = true; this._drag = true; this._stop(); try { rows.setPointerCapture(e.pointerId); } catch { /* slap allerede */ } }
      this._moveTo(at(e));
    });
    const end = (e) => {
      if (!start || e.pointerId !== start.id) return;
      const moved = start.moved; start = null; this._drag = false;
      if (this._late) { this._late = false; this._render(); }
      if (e.type !== "pointerup") return;
      if (!moved) { this._stop(); this._moveTo(at(e)); }
    };
    rows.addEventListener("pointerup", end); rows.addEventListener("pointercancel", end);
  }

  _setMoment(spans, fc, day, now) {
    if (!spans.length || !this._range) { this._stop(); this._spans = []; return; }
    const { from, to } = this._range;
    const view = `${fc}|${day}`;
    this._spans = spans;
    // En ny dag eller fane: stå på nu, hvis nu er på tidslinjen, ellers der hvor flest lys er tændt.
    if (view !== this._view || this._cur === null) {
      this._view = view; this._stop();
      const best = spans.reduce((a, s) => { const n = spans.filter((x) => x.start <= s.start && s.start < x.end).length; return n > a.n ? { n, t: s.start + 30e3 } : a; }, { n: 0, t: from }).t;
      this._cur = now >= from && now <= to && litAt(spans, now).on.length ? now : best;
    }
    this._root.querySelector("[data-from]").textContent = clock(from); this._root.querySelector("[data-to]").textContent = clock(to);
    this._strip(); this._mountHouse();
    this._moveTo(Math.min(to, Math.max(from, this._cur)));
  }

  // Den lille stribe bag skyderen: jo flere lys, jo kraftigere.
  _strip() {
    const cv = this._root.querySelector(".slide canvas"), { from, to } = this._range; const w = 480;
    cv.width = w; cv.height = 1; const g = cv.getContext("2d"); if (!g) return;
    g.fillStyle = getComputedStyle(this._root.querySelector(".see")).getPropertyValue("--strip").trim() || "#fbbf24";
    for (let x = 0; x < w; x++) { const n = litAt(this._spans, from + ((x + 0.5) / w) * (to - from)).on.length; if (n) { g.globalAlpha = Math.min(1, 0.35 + 0.22 * n); g.fillRect(x, 0, 1, 1); } }
  }

  _moveTo(t) {
    if (!this._range) return;
    this._cur = t;
    const { from, to } = this._range, see = this._root.querySelector(".see"), f = (t - from) / (to - from);
    const { on, lights } = litAt(this._spans, t, this._config.lamps);
    const input = see.querySelector("input"); if (Math.abs(Number(input.value) - f * 1000) >= 0.5) input.value = String(Math.round(f * 1000));
    input.setAttribute("aria-valuetext", `kl. ${clock(t)}`);
    see.style.setProperty("--f", String(f));
    see.querySelector("[data-clock]").textContent = `Kl. ${clock(t)}`;
    const key = on.map((s) => `${s.key}${s.start}`).join();
    const lit = see.querySelector("[data-lit]");
    if (lit._key !== key || !lit.firstChild) { lit._key = key; lit.innerHTML = on.length ? on.map((s) => `<b><ha-icon icon="${this._icon(s.key)}"></ha-icon>${esc(s.name)}${s.pct ? ` <i>${s.pct} %</i>` : ""}</b>`).join("") : "<em>Alt er slukket</em>"; }
    const line = this._root.querySelector(".rows .cursor u"); if (line) line.style.left = `${f * 100}%`;
    this._showHouse(t, lights);
  }

  _play() {
    const R = this._range; if (!R) return;
    if (this._cur >= R.to - 30e3) this._cur = R.from;
    this._playing = true; this._playIcon();
    const speed = (R.to - R.from) / 45e3; // hele tidslinjen på højst 45 sekunder; mørke huller går fire gange så hurtigt
    let last = performance.now();
    const step = (n) => {
      if (!this._playing) return;
      const dt = Math.min(100, n - last); last = n;
      const lit = this._spans.some((s) => s.start <= this._cur && this._cur < s.end);
      const t = this._cur + dt * speed * (lit ? 1 : 4);
      this._moveTo(Math.min(this._range.to, t));
      if (t >= this._range.to) { this._stop(); return; }
      this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }

  _stop() { cancelAnimationFrame(this._raf); if (!this._playing) return; this._playing = false; this._playIcon(); }

  _playIcon() { const b = this._root?.querySelector("[data-play]"); if (!b) return; b.firstElementChild.setAttribute("icon", this._playing ? "mdi:pause" : "mdi:play"); b.setAttribute("aria-label", this._playing ? "Pause" : "Afspil"); }

  // Husbilledet får de rigtige tilstande at læse, men kan ikke styre noget.
  _quietHass() { return Object.assign(Object.create(Object.getPrototypeOf(this._hass)), this._hass, { callService: async () => {} }); }

  async _mountHouse() {
    const h = this._config.house; if (!h || this._houseState) return;
    this._houseState = "wait";
    const box = this._root.querySelector(".house");
    const fail = (why) => { this._houseState = "fail"; console.warn("[ha-presence-sim-card] husbillede:", why); box.hidden = true; };
    try {
      let config = h.card || null;
      if (!config && h.dashboard) {
        const found = await this._hass.callWS({ type: "lovelace/config", url_path: h.dashboard === "lovelace" ? null : h.dashboard, force: false });
        const look = (o) => { if (!o || typeof o !== "object") return null; if (o.type === h.type) return o; for (const v of Object.values(o)) { const r = look(v); if (r) return r; } return null; };
        config = look(found);
      }
      const tag = String(h.type || config?.type || "").replace(/^custom:/, "");
      if (!config || !tag.includes("-")) return fail("fandt ikke kortet");
      await Promise.race([customElements.whenDefined(tag), new Promise((_, no) => setTimeout(() => no(new Error("kortet er ikke indlæst")), 20e3))]);
      if (this._config.house !== h) return;
      const el = document.createElement(tag);
      if (typeof el.setReplay !== "function") return fail("kortet kan ikke vise en afspilning");
      el.setConfig({ ...config, ...(h.options || {}) });
      el.hass = this._quietHass();
      this._house = el; this._houseState = "ok"; box.append(el); box.classList.add("ok");
      this._houseKey = ""; this._moveTo(this._cur);
    } catch (err) { fail(err?.message || err); }
  }

  _showHouse(t, lights) {
    if (!this._house) return;
    const key = `${Math.round(t / 3e5)}|${JSON.stringify(lights)}`;
    if (key === this._houseKey) return;
    this._houseKey = key; this._house.setReplay({ at: t, lights });
  }

  _icon(key) { return esc(this._config.rooms.find((r) => r.key === key)?.icon || (key === "have" ? "mdi:account-alert-outline" : "mdi:lightbulb-outline")); }

  // Døgnring: 0 øverst, 12 nederst. Buerne viser, hvornår der er lys et sted i huset.
  _dial(spans, fc, now) {
    const merged = mergeSpans(spans);
    const total = merged.reduce((sum, s) => sum + s.end - s.start, 0);
    const minute = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
    const arcs = merged.map((s) => `<circle class="arc" r="52" pathLength="1440" stroke-dasharray="${Math.max(6, (s.end - s.start) / 60e3).toFixed(1)} 1440" transform="rotate(${(minute(s.start) / 4 - 90).toFixed(1)})"/>`).join("");
    const text = total ? this._short(total) : "–";
    return `<svg class="dial${fc ? " fc" : ""}" viewBox="-74 -74 148 148" role="img" aria-label="Lys et sted i huset: ${text}">
      <circle class="ring" r="52"/>${arcs}
      <line class="now" y1="-43" y2="-61" transform="rotate(${(minute(now) / 4).toFixed(1)})"/>
      <text class="hr" y="-64">0</text><text class="hr" x="67" y="4">6</text><text class="hr" y="72">12</text><text class="hr" x="-67" y="4">18</text>
      <text class="val" y="2">${text}</text><text class="cap" y="18">med lys</text></svg>`;
  }

  _short(ms) { const m = Math.max(1, Math.round(ms / 60e3)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}t ${p2(m % 60)}m`; }

  _tiles(spans) {
    const rooms = new Set(spans.map((s) => s.key)).size;
    const longest = spans.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a));
    const tile = (t, v, u) => `<div class="h-stat"><small>${t}</small><b>${v}</b><em>${u}</em></div>`;
    return `<div class="h-stats">
      ${tile("Lys tændt", `${spans.length} gange`, `i ${rooms} rum`)}
      ${tile("Fra og til", `${clock(Math.min(...spans.map((s) => s.start)))}–${clock(Math.max(...spans.map((s) => s.end)))}`, "første og sidste lys")}
      ${tile("Længst tændt", esc(longest.name), mins(longest.end - longest.start))}</div>`;
  }

  _timeline(spans, events, now) {
    const HOUR = 3600e3;
    const floor = (t) => { const d = new Date(t); d.setMinutes(0, 0, 0); return d.getTime(); };
    let from = floor(Math.min(...spans.map((s) => s.start), ...events.map((e) => e.t)));
    let to = floor(Math.max(...spans.map((s) => s.end), ...events.map((e) => e.t))) + HOUR;
    if (to - from < 3 * HOUR) to = from + 3 * HOUR;
    const span = to - from;
    const step = Math.max(1, Math.ceil(span / HOUR / 6));
    const ticks = [];
    for (let t = from, i = 0; t <= to; t += HOUR, i++) if (i % step === 0) ticks.push(t);
    this._range = { from, to };
    const left = (t) => ((t - from) / span) * 100;
    const grid = ticks.map((t) => `<i style="left:${left(t)}%"></i>`).join("");

    const order = this._config.rooms.map((r) => ({ key: r.key, name: r.name || r.key }));
    for (const s of spans) if (!order.some((r) => r.key === s.key)) order.push({ key: s.key, name: s.name });

    const rows = order.map((room) => {
      const bars = spans.filter((s) => s.key === room.key).map((s) => {
        const id = `${s.key}-${s.start}`;
        const text = `${s.name}: ${clock(s.start)}–${s.live ? "nu" : clock(s.end)}`;
        return `<button class="bar${s.live ? " liv" : ""}${this._pick === id ? " sel" : ""}" data-span="${esc(id)}" style="--b:${Math.round(45 + Math.min(100, s.pct || 60) * 0.55)}%;left:${left(s.start)}%;width:${Math.max(0.8, left(s.end) - left(s.start))}%" title="${esc(text)}" aria-label="${esc(text)}"></button>`;
      }).join("");
      const sum = spans.filter((s) => s.key === room.key).reduce((n, s) => n + s.end - s.start, 0);
      return `<div class="row${bars ? "" : " none"}"><span class="rn"><ha-icon icon="${this._icon(room.key)}"></ha-icon><b>${esc(room.name)}</b></span><div class="track">${grid}${bars}</div><span class="rs">${sum ? this._short(sum) : "–"}</span></div>`;
    }).join("");

    const picked = spans.find((s) => `${s.key}-${s.start}` === this._pick);
    const info = picked
      ? `<b>${esc(picked.name)}</b> ${clock(picked.start)}–${picked.live ? "nu" : clock(picked.end)} · ${mins(picked.end - picked.start)}${picked.pct ? ` · ${picked.pct} % lys` : ""}`
      : "Træk hen over tidslinjen for at flytte tiden, eller tryk på en bjælke for detaljer.";
    const cursor = `<div class="row nowrow cursor"><span class="rn"></span><div class="track"><u></u></div><span class="rs"></span></div>`;
    const nowLine = now >= from && now <= to ? `<div class="row nowrow"><span class="rn"></span><div class="track"><u style="left:${left(now)}%"></u></div><span class="rs"></span></div>` : "";

    return `<div class="tl">
        <div class="row axis"><span class="rn"></span><div class="track">${ticks.map((t) => `<em${left(t) > 97 ? ` class="end"` : ""} style="left:${left(t)}%">${p2(new Date(t).getHours())}</em>`).join("")}</div><span class="rs"></span></div>
        <div class="rows">${rows}${nowLine}${cursor}</div>
      </div>
      <div class="info">${info}</div>`;
  }

  _list(spans, events) {
    const items = spans.map((s) => ({ t: s.start, html: `<li${s.live ? ` class="liv"` : ""}><span class="pi"><ha-icon icon="${this._icon(s.key)}"></ha-icon></span><div><b>${esc(s.name)}</b><small>${[mins(s.end - s.start), s.pct ? `${s.pct} % lys` : ""].filter(Boolean).join(" · ")}</small></div><time>${clock(s.start)}–${s.live ? "nu" : clock(s.end)}</time></li>` }));
    for (const e of events) if (e.type === "start" || e.type === "stop") items.push({ t: e.t, html: `<li class="ev"><span class="pi"><ha-icon icon="mdi:${e.type === "start" ? "play" : "stop"}"></ha-icon></span><div><b>Simuleringen ${e.type === "start" ? "startede" : "stoppede"}</b></div><time>${clock(e.t)}</time></li>` });
    items.sort((a, b) => a.t - b.t);
    const shown = this._all ? items : items.slice(0, 8);
    return `<ul class="log">${shown.map((i) => i.html).join("")}</ul>${items.length > 8 ? `<button class="btn wide" data-more="1">${this._all ? "Vis færre" : `Vis alle ${items.length}`}</button>` : ""}`;
  }
}

HAPresenceSimCard.css = `
:host{display:block;container-type:inline-size;--ra:var(--dashboard-accent,var(--primary-color,#38bdf8));--rok:var(--dashboard-success,var(--success-color,#20e3a2));--rwarn:var(--dashboard-warning,var(--warning-color,#f59e0b));--l:var(--divider-color,rgba(255,255,255,.12));--s:color-mix(in srgb,var(--primary-text-color) 4%,transparent);--in:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);--m:var(--secondary-text-color);--lys:#fbbf24}
*{box-sizing:border-box}button{font:inherit;color:inherit;margin:0}
ha-card{display:flex;flex-direction:column;gap:16px;padding:16px;color:var(--primary-text-color);background:var(--dashboard-card-bg,var(--ha-card-background,var(--card-background-color)));border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--l));border-radius:var(--ha-card-border-radius,18px);box-shadow:var(--ha-card-box-shadow,none);overflow:hidden}
.hero{--rt:var(--m);display:grid;gap:14px;padding:20px;border-radius:20px;border:1px solid color-mix(in srgb,var(--rt) 30%,var(--l));background:linear-gradient(160deg,color-mix(in srgb,var(--rt) 16%,transparent),color-mix(in srgb,var(--primary-text-color) 4%,transparent) 50%,color-mix(in srgb,var(--rt) 8%,transparent))}
.hero.run{--rt:var(--rok)}.hero.wait{--rt:var(--rwarn)}
.h-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center}.h-txt{min-width:0}
.h-eye{display:flex;align-items:center;gap:10px;font-size:17px;font-weight:850}
.leaf{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:14px;color:var(--rt);background:color-mix(in srgb,var(--rt) 16%,transparent);border:1px solid color-mix(in srgb,var(--rt) 36%,transparent)}.leaf ha-icon{--mdc-icon-size:26px}
.hero.off .leaf{color:var(--lys)}
.hero.run .leaf{animation:simBreathe 4s ease-in-out infinite}@keyframes simBreathe{50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--rt) 12%,transparent)}}
.h-big{margin-top:12px;font-size:clamp(28px,7cqw,46px);line-height:1.05;font-weight:850;letter-spacing:-.02em}
.h-sub{margin-top:6px;font-size:15px;line-height:1.4;color:var(--m)}
.dial{width:clamp(126px,25cqw,176px);height:auto;overflow:visible}
.dial circle{fill:none;stroke-width:11}.dial .ring{stroke:color-mix(in srgb,var(--primary-text-color) 10%,transparent)}
.dial .arc{stroke:var(--lys);filter:drop-shadow(0 0 3px color-mix(in srgb,var(--lys) 55%,transparent))}.dial.fc .arc{stroke:var(--ra);filter:drop-shadow(0 0 3px color-mix(in srgb,var(--ra) 55%,transparent))}
.dial .now{stroke:var(--primary-text-color);stroke-width:2.5;stroke-linecap:round}
.dial text{text-anchor:middle;fill:var(--primary-text-color);font-variant-numeric:tabular-nums}.dial .val{font-size:19px;font-weight:850}.dial .cap{font-size:11px;fill:var(--m)}.dial .hr{font-size:11px;font-weight:650;fill:var(--m)}
.live{display:flex;flex-wrap:wrap;align-items:center;gap:7px}.live span{font-size:13px;color:var(--m)}
.live b{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:750;padding:5px 12px 5px 9px;border-radius:999px;background:color-mix(in srgb,var(--lys) 18%,transparent);border:1px solid color-mix(in srgb,var(--lys) 55%,transparent)}.live ha-icon{--mdc-icon-size:17px;color:var(--lys)}
.h-next{display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:15px;background:color-mix(in srgb,var(--ra) 12%,transparent);border:1px solid color-mix(in srgb,var(--ra) 38%,transparent)}.h-next ha-icon{flex:none;--mdc-icon-size:22px;color:var(--ra)}
.h-next div{flex:1;min-width:0}.h-next small{display:block;font-size:12px;color:var(--m)}.h-next b{display:block;font-size:15px;font-weight:800}.h-next em{font-style:normal;font-size:16px;font-weight:850;font-variant-numeric:tabular-nums;white-space:nowrap}
.h-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.h-stat{min-width:0;padding:12px 14px;border-radius:15px;background:var(--in);border:1px solid var(--l)}.h-stat small{display:block;font-size:12px;color:var(--m)}.h-stat b{display:block;margin-top:3px;font-size:17px;font-weight:800;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.h-stat em{display:block;margin-top:2px;font-style:normal;font-size:12px;color:var(--m)}
.seg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:5px;border-radius:16px;background:var(--in);border:1px solid var(--l)}
.sg{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;min-height:52px;padding:8px 6px;border:0;border-radius:12px;background:transparent;cursor:pointer;text-align:center;transition:background-color .18s}
.sg b{font-size:14.5px;font-weight:800}.sg small{font-size:12px;color:var(--m)}.sg.on{background:color-mix(in srgb,var(--ra) 22%,transparent);box-shadow:inset 0 0 0 1.5px var(--ra)}.sg.on small{color:var(--primary-text-color)}.sg:active{transform:scale(.98)}
.part{display:contents}[hidden]{display:none!important}
.panel{--bar:var(--lys);--strip:#fbbf24;display:block;min-width:0;padding:18px;border-radius:20px;background:var(--s);border:1px solid var(--l)}.panel.fc{--bar:var(--ra)}
h3{margin:0 0 10px;font-size:17px;font-weight:850}.ph{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}.ph h3{margin:0}
.lead{margin:12px 0 0;font-size:13px;line-height:1.45;color:var(--m)}
.chips{display:flex;gap:7px;min-width:0;overflow-x:auto;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}
.chip{flex:none;min-height:36px;padding:6px 14px;border-radius:999px;border:1px solid var(--l);background:none;font-size:13px;font-weight:750;color:var(--m);cursor:pointer}.chip.on{color:var(--primary-text-color);border-color:var(--ra);background:color-mix(in srgb,var(--ra) 18%,transparent)}
.row{display:grid;grid-template-columns:152px minmax(0,1fr) 72px;align-items:center;gap:12px;min-height:38px}
.rn{display:flex;align-items:center;gap:9px;min-width:0;font-size:13.5px}.rn b{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rn ha-icon{flex:none;--mdc-icon-size:20px;color:var(--bar)}
.rs{font-size:12.5px;font-weight:700;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.row.none .rn ha-icon,.row.none .rn b,.row.none .rs{color:var(--m);font-weight:600}
.track{position:relative;align-self:stretch}.rows{position:relative}.rows .row+.row{border-top:1px solid var(--l)}
.track i{position:absolute;top:0;bottom:0;width:1px;background:var(--l)}
.row.axis{min-height:20px}.axis em{position:absolute;top:0;transform:translateX(-50%);font-style:normal;font-size:12px;font-weight:650;font-variant-numeric:tabular-nums;color:var(--m)}.axis em:first-child{transform:none}.axis em.end{transform:translateX(-100%)}
.bar{position:absolute;top:50%;height:16px;margin-top:-8px;min-width:5px;padding:0;border:0;border-radius:6px;background:color-mix(in srgb,var(--bar) var(--b,80%),transparent);box-shadow:0 0 10px -2px color-mix(in srgb,var(--bar) 60%,transparent);cursor:pointer}
.bar::after{content:"";position:absolute;inset:-11px -4px}
.bar.sel{outline:2px solid var(--primary-text-color);outline-offset:2px}
.bar.liv{animation:simPulse 2s ease-in-out infinite}@keyframes simPulse{50%{opacity:.55}}
.row.nowrow{position:absolute;inset:0;pointer-events:none;border:0!important}
.nowrow u{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;border-radius:2px;background:var(--primary-text-color);opacity:.35}
.cursor u{background:var(--ra);opacity:1;box-shadow:0 0 8px color-mix(in srgb,var(--ra) 70%,transparent)}.cursor u::before{content:"";position:absolute;top:-6px;left:50%;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--ra);border:2px solid var(--card-background-color,#191919)}
.rows{touch-action:pan-y;cursor:ew-resize;user-select:none;-webkit-user-select:none}
.see.fc{--strip:#38bdf8}.see .ph{min-height:34px}.see h3{font-size:24px;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.lit{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;min-width:0}.lit b{display:inline-flex;align-items:center;gap:5px;padding:4px 11px 4px 8px;border-radius:999px;font-size:13px;font-weight:750;background:color-mix(in srgb,var(--bar) 18%,transparent);border:1px solid color-mix(in srgb,var(--bar) 50%,transparent)}.lit ha-icon{--mdc-icon-size:16px;color:var(--bar)}.lit i{font-style:normal;font-weight:650;color:var(--m)}.lit em{font-style:normal;font-size:13.5px;color:var(--m)}
.house{position:relative;height:min(84cqw,var(--hh));overflow:hidden;border-radius:16px;background:#0b0f14;border:1px solid var(--l)}
.house>:not(.wait){position:absolute;inset:0;display:block;opacity:0;transition:opacity .6s}.house.ok>:not(.wait){opacity:1}.house .wait{position:absolute;inset:0;display:grid;place-items:center;font-size:13.5px;color:#9fb0c0}
.play{display:grid;grid-template-columns:auto minmax(0,1fr);gap:14px;align-items:center;margin-top:14px}.btn.round{width:50px;height:50px;padding:0;border-radius:50%;background:color-mix(in srgb,var(--ra) 20%,transparent);border-color:color-mix(in srgb,var(--ra) 60%,transparent)}.btn.round ha-icon{--mdc-icon-size:26px;color:var(--primary-text-color)}
.slide{position:relative;padding-top:2px}.slide canvas{position:absolute;left:12px;top:14px;width:calc(100% - 24px);height:10px;border-radius:5px;background:color-mix(in srgb,var(--primary-text-color) 11%,transparent)}
.slide input{position:relative;display:block;width:100%;height:34px;margin:0;background:none;-webkit-appearance:none;appearance:none;cursor:ew-resize;touch-action:pan-y}
.slide input::-webkit-slider-runnable-track{height:34px;background:none}.slide input::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:5px;border-radius:50%;border:3px solid var(--ra);background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.45)}
.slide input::-moz-range-track{height:34px;background:none}.slide input::-moz-range-thumb{width:18px;height:18px;border-radius:50%;border:3px solid var(--ra);background:#fff}
.slide input:focus-visible{outline:2px solid var(--ra);outline-offset:2px;border-radius:8px}
.ends{display:flex;justify-content:space-between;padding:0 6px;font-size:12px;font-weight:650;color:var(--m);font-variant-numeric:tabular-nums}
.info{margin-top:12px;padding:10px 14px;border-radius:14px;font-size:13px;line-height:1.4;background:var(--in);border:1px solid var(--l);color:var(--m)}.info b{color:var(--primary-text-color)}
.cols{display:grid;gap:16px;align-items:start}@container(min-width:820px){.cols.two{grid-template-columns:repeat(2,minmax(0,1fr))}}
ul{list-style:none;margin:0;padding:0}
.log li{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:center;padding:9px 0;border-top:1px solid var(--l)}.log li:first-child{border-top:0;padding-top:0}
.pi{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:color-mix(in srgb,var(--bar) 15%,transparent);color:var(--bar)}.pi ha-icon{--mdc-icon-size:21px}
.log b{display:block;font-size:14.5px;font-weight:750}.log small{display:block;margin-top:1px;font-size:12.5px;color:var(--m)}.log time{font-size:14px;font-weight:750;font-variant-numeric:tabular-nums;white-space:nowrap}
.log .ev .pi{background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);color:var(--m)}.log .ev b{color:var(--m);font-weight:650}.log .liv time{color:var(--rok)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:40px;padding:8px 15px;border-radius:13px;border:1px solid var(--l);background:var(--s);font-weight:750;font-size:13.5px;cursor:pointer}.btn ha-icon{--mdc-icon-size:18px;color:var(--ra)}.btn:active{transform:scale(.98)}.btn[disabled]{opacity:.6;cursor:default}.btn.wide{width:100%;margin-top:8px}
.plan li{display:grid;grid-template-columns:88px minmax(0,1fr);gap:12px;padding:9px 0;border-top:1px solid var(--l);font-size:13.5px;line-height:1.4}.plan li:first-child{border-top:0;padding-top:0}.plan b{font-weight:750;font-variant-numeric:tabular-nums}.plan span{color:var(--m)}
.empty{display:flex;flex-direction:column;align-items:center;gap:7px;padding:18px 8px;text-align:center}.empty>ha-icon{--mdc-icon-size:36px;color:var(--m)}.empty b{font-size:16px;font-weight:800}.empty span{max-width:380px;font-size:13.5px;line-height:1.45;color:var(--m)}.empty .btn{margin-top:8px}
@container(max-width:620px){.row{grid-template-columns:146px minmax(0,1fr) 52px;gap:8px}.rs{font-size:12px}}
@container(max-width:470px){ha-card{padding:12px;gap:12px}.hero{padding:16px}.panel{padding:14px}.h-stats{gap:6px}.h-stat{padding:9px 10px}.h-stat b{font-size:14.5px}.h-txt{display:contents}.h-top{gap:4px 12px}.h-eye{grid-column:1/-1}.h-big{align-self:end}.h-sub{align-self:start;margin:0}.dial{grid-column:2;grid-row:2/span 2}.row{grid-template-columns:122px minmax(0,1fr)}.rs{display:none}.rn{gap:6px;font-size:12px}.rn b{white-space:normal;line-height:1.2}.rn ha-icon{--mdc-icon-size:18px}}
@media(prefers-reduced-motion:reduce){.hero.run .leaf,.bar.liv{animation:none}}
`;

if (!customElements.get("ha-presence-sim-card")) customElements.define("ha-presence-sim-card", HAPresenceSimCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-presence-sim-card", name: "HA Presence Sim Card", description: "Overblik over hjemmesimuleringen: tidslinje pr. rum og logbog over hvad der blev tændt hvornår", preview: false });
console.info(`%c HA PRESENCE SIM CARD %c v${VERSION} `, "background:#f59e0b;color:#111;font-weight:700", "");
