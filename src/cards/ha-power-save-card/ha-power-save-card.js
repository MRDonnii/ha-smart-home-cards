// HA Power Save Card (Claude AI, 2026-12-02): the whole "sparetilstand" (low power mode) page in one card – the state and a
// big on/off button, the level, the light and "when" choices as buttons, what the chosen level switches off (and what each
// part does right now), the plan with the price chart, which parts each level holds, and the limits.
// The card holds no saving logic: everything comes from the entities in the config (see README.md for the attribute
// shapes the card reads), so a YAML package and an integration can feed it the same way. Services follow each entity's
// domain: input_boolean/switch turn_on/off, input_select/select select_option, input_number/number and input_text/text
// set_value; the level in use may be an input_select or a sensor.
import { keepScroll } from "../shared/keep-scroll.js";

const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const p2 = (n) => String(n).padStart(2, "0");
const clock = (d) => `${p2(d.getHours())}.${p2(d.getMinutes())}`;
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const kr = (v, d = 2) => Number(v).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const BAD = ["unknown", "unavailable", "", undefined, null];

/** Money for the saving lines: "3,20 kr" (whole kroner from 100 or when exactly whole). */
export function fmtKr(v) { const n = num(v) ?? 0; return `${kr(n, n >= 100 || Number.isInteger(n) ? 0 : 2)} kr`; }
/** Energy: one decimal, two when under 0,1. */
export function fmtKwh(v) { const n = num(v) ?? 0; return `${kr(n, n > 0 && n < 0.1 ? 2 : 1)} kWh`; }
/** The small saving text of one part, or "" – saved (now/today) wins over expected; hidden when null or 0. Fields are optional. */
export function rowSaving(p) {
  const sk = num(p?.sparet_kr), sw = num(p?.sparet_kwh), fk = num(p?.forventet_kr), fw = num(p?.forventet_kwh);
  const txt = (k, w, pre) => {
    const parts = [k != null && k >= 0.005 ? `ca. ${fmtKr(k)}` : "", w != null && w >= 0.05 ? fmtKwh(w) : ""].filter(Boolean);
    return parts.length ? `${pre} ${parts.join(" · ")}` : "";
  };
  const saved = txt(sk, sw, "sparet"), expected = txt(fk, fw, "forventet");
  return p?.aktiv === true || (sk != null && sk > 0) ? saved || expected : expected;
}
/** The total line from `besparelse` (or ""): expected for the coming period, or saved today. */
export function totalSaving(b, now = new Date()) {
  if (!b || typeof b !== "object") return "";
  const join = (k, w) => [num(k) > 0 ? `ca. ${fmtKr(k)}` : "", num(w) > 0 ? fmtKwh(w) : ""].filter(Boolean).join(" · ");
  const fc = join(b.forventet_kr, b.forventet_kwh), sv = join(b.sparet_kr, b.sparet_kwh);
  if ((b.fase === "sparet" && sv) || (!fc && sv)) return `Sparet i dag ${sv}`;
  if (!fc) return "";
  let when = "";
  const d = b.dag ? new Date(`${b.dag}T12:00:00`) : null;
  if (d && Number.isFinite(d.getTime())) when = dayWord(now, d);
  if (b.periode) when = `${when} ${b.periode}`.trim();
  return `Forventet besparelse ${fc}${when ? ` (${when})` : ""}`;
}

const FN_SW = { lysprofiler: "switch.sparetilstand_lysprofiler", dagsrapport: "switch.sparetilstand_dagsrapport", tomt_hus_fuld: "switch.sparetilstand_tomt_hus_fuld", maskineforslag: "switch.sparetilstand_maskineforslag", forvarmning: "switch.sparetilstand_forvarmning" };
const FN_NAMES = { lysprofiler: ["Lysprofiler", "Bestemmer hvilke lamper der tænder svagt"], dagsrapport: ["Dagsrapport", "En kort opsummering af dagens besparelse"], tomt_hus_fuld: ["Fuld når alle er væk", "Højeste niveau, mens ingen er hjemme"], maskineforslag: ["Starttids-forslag til maskiner", "Foreslår billige tidspunkter"], forvarmning: ["Forvarm før dyre perioder", "Varmer lidt ekstra op, før det bliver dyrt"] };
/** One line about a room's light profile ("3 lamper · 25 % · kun når mørkt"). */
export function profilResume(p) {
  if (!p || typeof p !== "object") return "Ingen profil – tænder normalt dæmpet";
  const n = Array.isArray(p.lys) ? p.lys.length : 0, pct = num(p.pct);
  if (p.altid && !n) return `Altid svagt${pct != null ? ` ${Math.round(pct)} %` : ""}`;
  const out = [];
  if (n) out.push(n === 1 ? "1 lampe" : `${n} lamper`);
  if (pct != null) out.push(`${Math.round(pct)} %`);
  if (p.altid) out.push("altid svagt");
  if (p.mork) out.push("kun når mørkt");
  return out.length ? out.join(" · ") : "Tom profil";
}
/** "i dag", "i morgen" or the weekday. */
export function dayWord(now, d) {
  if (sameDay(now, d)) return "i dag";
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return sameDay(t, d) ? "i morgen" : d.toLocaleDateString("da-DK", { weekday: "long" });
}
/** "kl. 07.15–21.15" or "hele dagen". */
export function span(a, b) {
  const s = clock(a), e = clock(b);
  return s === "00.00" && e === "00.00" ? "hele dagen" : `kl. ${s}–${e}`;
}

export const LEVELS = ["Let", "Mellem", "Fuld"];
// Matrix keys (see README): l light choice, p decorations, s screen, k standby plugs, u extractor fan, v heat pumps, e ventilation.
export const KEYS = ["l", "p", "s", "k", "u", "v", "e"];
const KEY_NAMES = { l: "Lys i rummene", p: "Julelys og pynt", s: "Skærm", k: "Standby-stik", u: "Udsugning", v: "Varmepumper", e: "Ventilation" };
const SHORT = { l: "lys", p: "pynt", s: "skærm", k: "stik", u: "udsugning", v: "varmepumper", e: "ventilation" };
const LIGHTS = ["Normalt", "Svagt", "Slukket"];
const WHEN_SHORT = { "Kun de dyreste timer": "Dyreste timer", "Over prisgrænsen": "Over grænsen", "Hele dagen": "Hele dagen" };
const WHEN_INFO = {
  "Kun de dyreste timer": "Kun når prisen er over \"kør altid ved\".",
  "Over prisgrænsen": "Når prisen er over grænsen og det varer længe nok – eller prisen et sted er over \"kør altid ved\".",
  "Hele dagen": "Hele døgnet på de dage, der er dyre.",
};
const LIGHT_INFO = {
  Normalt: "Lyset tænder og slukker, som det plejer.",
  Svagt: "Lyset tænder svagt af sig selv. Kontakter og appen virker som altid.",
  Slukket: "Lyset tænder ikke af sig selv. Kontakter og appen virker som altid.",
};

/** The level whose parts are shown: the chosen one, or – for an automatic choice – the level in use now. */
export function shownLevel(chosen, active) {
  return LEVELS.includes(chosen) ? chosen : LEVELS.includes(active) ? active : "Let";
}

/**
 * What one part does on a level. part: an item of the parts sensor's `dele`; matrix: `niveau_dele`;
 * light: the light choice to use for "l" (the live one on the level in use, else the level's own).
 * Returns { on, text, info }.
 */
export function partOnLevel(part, level, matrix, light) {
  const d = part.del;
  if (d === "l") {
    const lv = LIGHTS.includes(light) ? light : matrix?.[level]?.l || "Normalt";
    return { on: lv !== "Normalt", text: part.gor_lys?.[lv] || lv, info: part.info_lys?.[lv] || LIGHT_INFO[lv] || "" };
  }
  const on = part.med && typeof part.med === "object" ? !!part.med[level] : Number(matrix?.[level]?.[d]) === 1;
  return { on, text: on ? part.gor || "Slukkes" : "Slukkes ikke på dette niveau", info: part.info || "" };
}

/** A short line for a level from the matrix: what it adds compared with the level below. */
export function levelBlurb(matrix, level) {
  const m = matrix?.[level]; if (!m) return "";
  const i = LEVELS.indexOf(level), prev = i > 0 ? matrix[LEVELS[i - 1]] : null;
  const has = (x, k) => (k === "l" ? x?.l && x.l !== "Normalt" : Number(x?.[k]) === 1);
  const light = (x) => (x?.l === "Svagt" ? "svagt lys" : x?.l === "Slukket" ? "lys slukket" : "");
  if (!prev) {
    const list = KEYS.filter((k) => k !== "l" && has(m, k)).map((k) => SHORT[k]);
    if (light(m)) list.push(light(m));
    return list.length ? list.join(", ").replace(/^./, (c) => c.toUpperCase()) : "Intet";
  }
  const add = KEYS.filter((k) => k !== "l" && has(m, k) && !has(prev, k)).map((k) => SHORT[k]);
  if (m.l !== prev.l && light(m)) add.push(light(m));
  return add.length ? `+ ${add.join(", ")}` : "Som " + LEVELS[i - 1];
}

/** The plan periods still to come: [{ s, e, maks, runs, kor, niveauer }]. blocks = periods that will run. */
export function planPeriods(plan, now = new Date()) {
  const a = plan?.attributes || {};
  const runs = (a.blocks || []).map((b) => Date.parse(b.start));
  return (a.perioder || []).map((p) => ({ s: new Date(p.start), e: new Date(p.slut), maks: num(p.maks), kor: !!p.kor,
    runs: runs.includes(Date.parse(p.start)), niveauer: (p.niveauer || []).map((x) => ({ s: new Date(x.start), e: new Date(x.slut), niveau: x.niveau })) }))
    .filter((p) => Number.isFinite(p.s.getTime()) && p.e > now).sort((x, y) => x.s - y.s);
}

class HAPowerSaveCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._sig = new Map(); this._pend = new Map(); this._num = new Map(); this._ed = null; this._lpPend = new Map(); this._saved = null;
    this.shadowRoot.addEventListener("input", (e) => this._input(e));
    this.shadowRoot.addEventListener("click", (e) => this._click(e));
  }
  static getStubConfig() { return { entity: "input_boolean.power_save", level: "input_select.power_save_level", parts: "sensor.power_save_parts", plan: "sensor.power_save_plan" }; }
  setConfig(c) {
    if (!c?.entity) throw new Error("ha-power-save-card: entity (hovedkontakten) mangler");
    this._cfg = { title: "Sparetilstand", label_name: "Sparetilstand sluk", settings: [], ...c };
    this._built = false; this._priceCard = null;
    if (this.isConnected) this._mount();
  }
  set hass(h) {
    this._hass = h;
    if (!this._built) this._mount();
    if (this._priceCard) this._priceCard.hass = h;
    this._update();
  }
  get hass() { return this._hass; }
  connectedCallback() { if (!this._built) this._mount(); this._tick = this._tick || setInterval(() => this._update(), 60e3); }
  disconnectedCallback() { clearInterval(this._tick); this._tick = null; clearTimeout(this._numTimer); }
  getCardSize() { return 14; }
  getGridOptions() { return { columns: "full" }; }

  // --- state helpers -------------------------------------------------------------------------------------------
  _s(id) { return id ? this._hass?.states?.[id] : undefined; }
  /** State with a pending tap shown at once (until HA confirms it, at most 8 s). */
  _v(id) {
    const st = this._s(id)?.state, p = this._pend.get(id);
    if (p && (st === p.v || Date.now() - p.t > 8000)) this._pend.delete(id);
    return this._pend.has(id) ? this._pend.get(id).v : st;
  }
  _matrix() {
    const a = this._s(this._cfg.parts)?.attributes?.niveau_dele;
    const p = this._pend.get("matrix");
    if (p && (Date.now() - p.t > 8000 || JSON.stringify(a) === JSON.stringify(p.v))) this._pend.delete("matrix");
    return this._pend.has("matrix") ? this._pend.get("matrix").v : a && typeof a === "object" ? a : null;
  }
  _call(domain, service, data) { return this._hass?.callService(domain, service, data); }
  _set(id, v) {
    if (!id) return;
    this._pend.set(id, { v, t: Date.now() });
    const d = id.split(".")[0];
    if (d === "input_boolean" || d === "switch") this._call(d, v === "on" ? "turn_on" : "turn_off", { entity_id: id });
    else if (d === "input_select" || d === "select") this._call(d, "select_option", { entity_id: id, option: v });
    this._update();
  }

  // --- layout --------------------------------------------------------------------------------------------------
  _mount() {
    if (!this._cfg || !this.shadowRoot) return;
    const c = this._cfg;
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card lang="da">
      <div id="hero"></div><div id="errs"></div>
      <div class="cols">
        <div class="col">
          <section class="panel"><h3>Valg</h3><div id="choose"></div></section>
          <section class="panel" id="ideasP" hidden><div id="ideas"></div></section>
          <section class="panel"><div id="partsHead"></div><div id="parts"></div></section>
        </div>
        <div class="col">
          <section class="panel"><h3>Plan</h3>${c.price_card ? `<div id="price" class="price"></div>` : ""}<div id="plan"></div></section>
          ${c.parts_setup ? `<details class="panel" id="mx"><summary><h3>Tilpas niveauer</h3><span>Hvad hvert niveau slukker</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="matrix"></div></details>` : ""}
          ${(c.settings || []).length ? `<details class="panel" id="st"><summary><h3>Indstillinger</h3><span>Grænser og tider</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="settings"></div></details>` : ""}
          <details class="panel" id="lp" hidden><summary><h3>Lysprofiler</h3><span id="lpSub">Hvilke lamper tænder svagt</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="lpb"></div></details>
          <section class="panel" id="exP" hidden><div id="extra"></div></section>
          <section class="panel"><div id="about"></div></section>
        </div>
      </div></ha-card>`;
    this._sig.clear(); this._built = true;
    if (c.price_card) this._mountPrice();
  }
  async _mountPrice() {
    const host = this.shadowRoot.getElementById("price");
    try {
      const helpers = await window.loadCardHelpers();
      if (!host?.isConnected) return;
      const card = await helpers.createCardElement(this._cfg.price_card);
      if (this._hass) card.hass = this._hass;
      host.replaceChildren(card); this._priceCard = card;
    } catch (e) { host.textContent = "Prisgrafen kunne ikke vises"; console.warn("ha-power-save-card", e); }
  }
  _patch(id, html, sigOnly = false) {
    const el = this.shadowRoot.getElementById(id);
    if (!el || this._sig.get(id) === html) return;
    this._sig.set(id, html);
    if (sigOnly) return; // the DOM already shows it (a slider being dragged)
    keepScroll(this, () => { el.innerHTML = html; });
  }
  _update() {
    if (!this._built || !this._hass) return;
    const now = new Date();
    this._patch("hero", this._hero(now));
    this._patch("errs", this._errors());
    const ideas = this._ideas(); this.shadowRoot.getElementById("ideasP").hidden = !ideas; this._patch("ideas", ideas);
    this._patch("choose", this._choose());
    const [head, rows] = this._parts();
    this._patch("partsHead", head); this._patch("parts", rows);
    this._patch("plan", this._plan(now));
    if (this._cfg.parts_setup) this._patch("matrix", this._matrixHtml());
    if ((this._cfg.settings || []).length) this._patch("settings", this._settings());
    this._lightProfiles(); this._extras();
    this._patch("about", this._about());
  }

  // --- sections ------------------------------------------------------------------------------------------------
  _levels() {
    const c = this._cfg, chosen = this._v(c.level), active = this._v(c.active_level) || this._s(c.parts)?.attributes?.aktivt_niveau;
    return { chosen, active, shown: shownLevel(chosen, active), auto: !!chosen && !LEVELS.includes(chosen) };
  }
  /** Optional top-level attribute (besparelse, forslag, fejl) of the parts sensor, else of the plan sensor. */
  _extra(key) { const c = this._cfg; return this._s(c.parts)?.attributes?.[key] ?? this._s(c.plan)?.attributes?.[key]; }
  _errors() {
    const f = this._extra("fejl");
    const l = (Array.isArray(f) ? f : []).map((x) => String(x ?? "").trim()).filter(Boolean);
    return l.length ? `<div class="warn" role="alert"><ha-icon icon="mdi:alert-outline"></ha-icon><div>${l.map((x) => `<p>${esc(x)}</p>`).join("")}</div></div>` : "";
  }
  _ideas() {
    const f = this._extra("forslag");
    const l = (Array.isArray(f) ? f : []).filter((x) => x && x.tekst);
    if (!l.length) return "";
    return `<h3>Gode tidspunkter</h3><div class="ids">${l.map((x) => `<div class="id"><span class="pi"><ha-icon icon="${esc(x.ikon || "mdi:clock-outline")}"></ha-icon></span><div class="pm"><b>${esc(x.navn || "")}</b><small>${esc(x.tekst)}</small></div></div>`).join("")}</div>`;
  }
  _fnOn(key) {
    const id = FN_SW[key], st = this._s(id) ? this._v(id) : this._pend.get(id)?.v;
    if (st === "on" || st === "off") return st === "on";
    const a = this._s(this._cfg.parts)?.attributes;
    return key === "lysprofiler" && a?.lysprofiler_til != null ? !!a.lysprofiler_til : !!a?.funktioner?.[key];
  }
  _extras() {
    const f = this._extra("funktioner"), host = this.shadowRoot.getElementById("exP");
    const ok = f && typeof f === "object" && !Array.isArray(f);
    host.hidden = !ok; if (!ok) return;
    const keys = Object.keys(FN_NAMES).filter((k) => k in f);
    this._patch("extra", `<h3>Ekstra</h3><div class="sws tight">${keys.map((k) => { const on = this._fnOn(k); return `<button class="sw ${on ? "on" : ""}" data-act="fn" data-key="${k}" role="switch" aria-checked="${on}"><span><b>${esc(FN_NAMES[k][0])}</b><small>${esc(FN_NAMES[k][1])}</small></span><i></i></button>`; }).join("")}</div>`);
  }
  /** Rooms with the optimistic (just saved) profile applied until HA confirms it. */
  _rooms() {
    const l = this._extra("lysprofiler");
    if (!Array.isArray(l)) return null;
    return l.filter((r) => r && r.rum).map((r) => {
      const p = this._lpPend.get(r.rum);
      if (p && (Date.now() - p.t > 8000 || JSON.stringify(p.v) === JSON.stringify(r.profil ?? null))) this._lpPend.delete(r.rum);
      return this._lpPend.has(r.rum) ? { ...r, profil: this._lpPend.get(r.rum).v } : r;
    });
  }
  _lightProfiles(sigOnly = false) {
    const rooms = this._rooms(), host = this.shadowRoot.getElementById("lp");
    host.hidden = !rooms; if (!rooms) return;
    const sw = this._fnOn("lysprofiler");
    const rows = rooms.map((r) => {
      if (this._ed?.rum === r.rum) return this._editor(r);
      const active = r.aktiv ? `<em class="pill sm"><i></i>i brug nu</em>` : "";
      const saved = this._saved?.rum === r.rum && Date.now() - this._saved.t < 4000 ? `<em class="chip ok sv2">Gemt</em>` : "";
      return `<button class="lr" data-act="lp-open" data-rum="${esc(r.rum)}" aria-label="${esc(`Redigér lysprofil for ${r.navn || r.rum}`)}"><span class="pm"><b>${esc(r.navn || r.rum)}</b><small>${esc(profilResume(r.profil))}</small></span>${saved}${active}<ha-icon icon="mdi:chevron-right"></ha-icon></button>`;
    }).join("");
    this.shadowRoot.getElementById("lpSub").textContent = `${rooms.filter((r) => r.profil).length} af ${rooms.length} rum har en profil`;
    this._patch("lpb", `<button class="sw ${sw ? "on" : ""}" data-act="fn" data-key="lysprofiler" role="switch" aria-checked="${sw}"><span><b>Brug lysprofiler</b></span><i></i></button>
      <p class="lead">Mellem: kun de valgte lamper tænder, svagt. Fuld: kun rum med "altid svagt". Let: som normalt.</p>
      ${rooms.length ? `<div class="lrs">${rows}</div>` : `<p class="lead">Ingen rum fundet.</p>`}`, sigOnly);
  }
  _editor(r) {
    const e = this._ed, lamps = Array.isArray(r.lamper) ? r.lamper : [];
    return `<div class="le"><div class="le-h"><b>${esc(r.navn || r.rum)}</b></div>
      <div class="lbl">Lamper der tænder</div>
      <div class="lamps">${lamps.length ? lamps.map((l) => { const on = e.lys.has(l.id); return `<button class="lamp ${on ? "on" : ""}" data-act="lp-lamp" data-id="${esc(l.id)}" role="checkbox" aria-checked="${on}"><ha-icon icon="${on ? "mdi:checkbox-marked" : "mdi:checkbox-blank-outline"}"></ha-icon><span>${esc(l.navn || l.id)}</span>${l.gruppe ? `<em>gruppe</em>` : ""}</button>`; }).join("") : `<p class="lead">Ingen lamper i rummet.</p>`}</div>
      <div class="lbl">Lysstyrke</div>
      <div class="rng"><input type="range" min="1" max="100" step="1" value="${e.pct}" data-lp="pct" aria-label="Lysstyrke i procent"><b id="lpPct">${e.pct} %</b></div>
      <div class="sws tight"><button class="sw ${e.mork ? "on" : ""}" data-act="lp-flag" data-flag="mork" role="switch" aria-checked="${!!e.mork}"><span><b>Kun når det er mørkt</b></span><i></i></button>
      <button class="sw ${e.altid ? "on" : ""}" data-act="lp-flag" data-flag="altid" role="switch" aria-checked="${!!e.altid}"><span><b>Tænder altid svagt</b><small>Også på Fuld</small></span><i></i></button></div>
      <div class="le-b"><button class="btn pri" data-act="lp-save">Gem</button><button class="btn" data-act="lp-cancel">Annullér</button>${r.profil ? `<button class="btn bad" data-act="lp-del">Slet profil</button>` : ""}</div></div>`;
  }
  _lpOpen(rum) {
    const r = (this._rooms() || []).find((x) => x.rum === rum); if (!r) return;
    const p = r.profil || {};
    this._ed = { rum, lys: new Set(Array.isArray(p.lys) ? p.lys : []), pct: Math.min(100, Math.max(1, Math.round(num(p.pct) ?? 25))), mork: p.mork ?? true, altid: !!p.altid };
    this._lightProfiles();
  }
  _lpSave() {
    const e = this._ed; if (!e) return;
    const data = { area_id: e.rum, lys: [...e.lys], pct: e.pct, mork: !!e.mork, altid: !!e.altid };
    this._call("sparetilstand", "set_lysprofil", data);
    const old = (this._rooms() || []).find((x) => x.rum === e.rum)?.profil || {};
    this._lpPend.set(e.rum, { v: { ...old, lys: data.lys, pct: data.pct, mork: data.mork, altid: data.altid }, t: Date.now() });
    this._saved = { rum: e.rum, t: Date.now() }; this._ed = null;
    this._lightProfiles();
    clearTimeout(this._savedT); this._savedT = setTimeout(() => this._update(), 4100);
  }
  _lpDelete() {
    const e = this._ed; if (!e) return;
    this._call("sparetilstand", "slet_lysprofil", { area_id: e.rum });
    this._lpPend.set(e.rum, { v: null, t: Date.now() });
    this._ed = null; this._lightProfiles();
  }
  _input(e) {
    const el = e.target;
    if (el?.dataset?.lp === "pct" && this._ed) {
      this._ed.pct = Math.min(100, Math.max(1, Math.round(Number(el.value) || 1)));
      const o = this.shadowRoot.getElementById("lpPct"); if (o) o.textContent = `${this._ed.pct} %`;
      this._lightProfiles(true);
    }
  }
  _hero(now) {
    const c = this._cfg, on = this._v(c.entity) === "on", L = this._levels();
    const periods = planPeriods(this._s(c.plan), now);
    const next = periods.find((p) => p.runs && p.s > now);
    const tone = on ? "on" : next ? "plan" : "off";
    const big = on ? "Til" : next ? "Planlagt" : "Fra";
    let sub = "";
    if (on) {
      const endIso = this._s(c.plan_active)?.state === "on" ? this._s(c.plan_active)?.attributes?.slut : null;
      const end = endIso ? new Date(endIso) : null;
      sub = end && Number.isFinite(end.getTime()) ? `Kører nu til ${sameDay(now, end) ? "" : dayWord(now, end) + " "}kl. ${clock(end)}` : "Slået til i hånden – kører, til du slår den fra";
    } else if (next) {
      sub = `Næste: ${dayWord(now, next.s)} ${span(next.s, next.e)}${next.maks != null ? ` (op til ${kr(next.maks)} kr)` : ""}`;
    } else {
      const p = periods[0];
      if (p) sub = `Dyrt ${dayWord(now, p.s)} ${span(p.s, p.e)}${p.maks != null ? ` (op til ${kr(p.maks)} kr)` : ""} · ${p.kor ? "planen er ikke slået til" : "ikke nødvendig"}`;
      else sub = "Ingen dyre timer i dag eller i morgen";
    }
    const bs = this._extra("besparelse"), tot = totalSaving(bs, now);
    const pill = L.auto ? `Automatisk · ${L.shown}` : L.shown;
    const today = num(this._s(c.saved_today)?.state), total = num(this._s(c.saved_total)?.state), w = num(this._s(c.saved_power)?.state);
    const stats = [
      c.saved_today ? ["Sparet i dag", today == null ? "–" : `ca. ${kr(today)} kr`] : null,
      c.saved_total ? ["Sparet i alt", total == null ? "–" : `ca. ${kr(total)} kr`] : null,
      c.saved_power ? ["Sparer lige nu", w == null ? "–" : `${Math.round(w)} W`] : null,
    ].filter(Boolean);
    return `<div class="hero ${tone}"><div class="h-top"><div class="h-txt"><div class="h-eye"><span class="leaf"><ha-icon icon="mdi:leaf"></ha-icon></span><span>${esc(c.title)}</span><em class="pill"><i></i>${esc(pill)}</em></div>
      <div class="h-big">${big}</div><div class="h-sub">${esc(sub)}</div>${tot ? `<div class="h-save"><ha-icon icon="mdi:piggy-bank-outline"></ha-icon><span>${esc(tot)}</span></div>${bs?.metode ? `<div class="h-how">${esc(bs.metode)}</div>` : ""}` : ""}</div>
      <button class="pw ${on ? "on" : ""}" data-act="power" aria-pressed="${on}" aria-label="${on ? "Slå sparetilstand fra" : "Slå sparetilstand til"}"><ha-icon icon="mdi:power"></ha-icon><b>${on ? "Slå fra" : "Slå til"}</b></button></div>
      ${stats.length ? `<div class="h-stats n${stats.length}">${stats.map(([l, v]) => `<div class="h-stat"><small>${esc(l)}</small><b>${esc(v)}</b></div>`).join("")}</div>` : ""}</div>`;
  }
  _seg(entity, options, current, label, sub = () => "", cls = "") {
    if (!options?.length) return "";
    return `<div class="seg ${cls}" role="radiogroup" aria-label="${esc(label)}" style="--n:${options.length}">${options.map((o) => {
      const t = typeof o === "string" ? o : o.v, txt = typeof o === "string" ? o : o.label, s = sub(t);
      return `<button class="sg ${t === current ? "on" : ""}" role="radio" aria-checked="${t === current}" data-act="select" data-entity="${esc(entity)}" data-option="${esc(t)}"><b>${esc(txt)}</b>${s ? `<small>${esc(s)}</small>` : ""}</button>`;
    }).join("")}</div>`;
  }
  _choose() {
    const c = this._cfg, L = this._levels(), mx = this._matrix();
    const opts = this._s(c.level)?.attributes?.options || LEVELS;
    const levelSeg = this._seg(c.level, opts.map((o) => ({ v: o, label: LEVELS.includes(o) ? o : "Automatisk" })), L.chosen, "Niveau",
      (o) => (LEVELS.includes(o) ? levelBlurb(mx, o) : "Efter prisen"), opts.length > 3 ? "four" : "");
    const pa = this._s(c.parts)?.attributes || {};
    let autoLine = "";
    if (L.auto) {
      const lim = (id) => num(this._s(id)?.state);
      const m = lim(c.auto_medium), f = lim(c.auto_full), price = num(pa.pris_nu);
      autoLine = `<p class="lead">Niveauet følger prisen: Let${m != null ? ` under ${kr(m)} kr` : ""}${m != null ? `, Mellem fra ${kr(m)} kr` : ""}${f != null ? `, Fuld fra ${kr(f)} kr` : ""}. Lige nu <b>${esc(L.shown)}</b>${price != null ? ` (${kr(price)} kr)` : ""}.</p>`;
    }
    const light = this._v(c.light), when = this._v(c.when);
    const lightOpts = this._s(c.light)?.attributes?.options || LIGHTS;
    const whenOpts = this._s(c.when)?.attributes?.options || [];
    return `<div class="ch"><div class="lbl">Niveau</div>${levelSeg}${autoLine}</div>
      ${c.light ? `<div class="ch"><div class="lbl">Lys</div>${this._seg(c.light, lightOpts, light, "Lys")}<p class="lead">${esc(LIGHT_INFO[light] || "")} Niveauet vælger lyset, men det kan ændres her.</p></div>` : ""}
      ${c.when ? `<div class="ch"><div class="lbl">Hvornår</div>${this._seg(c.when, whenOpts.map((o) => ({ v: o, label: WHEN_SHORT[o] || o })), when, "Hvornår")}${WHEN_INFO[when] ? `<p class="lead">${esc(WHEN_INFO[when])}</p>` : ""}</div>` : ""}`;
  }
  _parts() {
    const c = this._cfg, L = this._levels(), mx = this._matrix(), on = this._v(c.entity) === "on";
    const parts = this._s(c.parts)?.attributes?.dele;
    const live = on && L.shown === L.active;
    const head = `<div class="ph"><h3>Det slukker</h3><span class="pill sm"><i></i>${esc(L.shown)}${L.auto ? " · automatisk" : ""}</span></div>
      <p class="lead">${on ? (live ? "Hvad hvert punkt gør lige nu." : "Sparetilstanden kører på et andet niveau lige nu.") : `Det her sker, når sparetilstanden kører på ${esc(L.shown)}.`}</p>`;
    if (!Array.isArray(parts)) return [head, `<p class="lead">Listen mangler (${esc(c.parts || "parts")}).</p>`];
    const light = L.shown === L.active || !L.active ? this._v(c.light) : null;
    const rows = parts.map((p) => {
      const r = partOnLevel(p, L.shown, mx, p.del === "l" ? light : null);
      const st = live && r.on && p.status ? p.status : "";
      const sv = rowSaving(p);
      const tone = st ? (p.tone === "ok" ? "ok" : p.tone === "wait" ? "wait" : "info") : "";
      return `<div class="pr ${r.on ? "" : "off"}"><span class="pi"><ha-icon icon="${esc(p.ikon || "mdi:power-plug-outline")}"></ha-icon></span>
        <div class="pm"><b>${esc(p.navn)}</b>${r.on && r.info ? `<small>${esc(r.info)}</small>` : ""}${sv ? `<small class="sv">${esc(sv)}</small>` : ""}</div>
        <div class="pc"><span class="chip ${r.on ? "do" : "no"}">${esc(r.text)}</span>${st ? `<span class="chip ${tone}">${esc(st)}</span>` : ""}</div></div>`;
    }).join("");
    return [head, `<div class="prs">${rows}</div>`];
  }
  _timeline(p) {
    const tot = p.e - p.s; if (!(tot > 0) || !p.niveauer.length) return "";
    const segs = p.niveauer.filter((x) => x.e > x.s);
    return `<div class="tl" role="img" aria-label="${esc(segs.map((x) => `${clock(x.s)}–${clock(x.e)} ${x.niveau}`).join(", "))}">${segs.map((x) => `<i class="lv-${esc(String(x.niveau).toLowerCase())}" style="flex:${(x.e - x.s) / tot}"></i>`).join("")}</div>
      <div class="tlx">${segs.map((x) => `<span><i class="lv-${esc(String(x.niveau).toLowerCase())}"></i>${clock(x.s)}–${clock(x.e)} ${esc(x.niveau)}</span>`).join("")}</div>`;
  }
  _plan(now) {
    const c = this._cfg, periods = planPeriods(this._s(c.plan), now), L = this._levels();
    const limit = num(this._s(c.price_limit)?.state), when = this._v(c.when);
    const lead = `<p class="lead">${limit != null ? `Grænse ${kr(limit)} kr · ` : ""}${esc((when || "").toLowerCase())}</p>`;
    const rows = periods.length ? periods.map((p) => {
      const [txt, tone] = p.runs ? ["Kører", "ok"] : p.kor ? ["Kører ikke – planen er ikke slået til", "wait"] : ["Ikke nødvendig", "no"];
      const multi = p.niveauer.length > 1 || L.auto;
      return `<div class="pl"><div class="pl-h"><div><b>${esc(dayWord(now, p.s).replace(/^./, (x) => x.toUpperCase()))} ${esc(span(p.s, p.e))}</b>${p.maks != null ? `<small>op til ${kr(p.maks)} kr</small>` : ""}</div><span class="chip ${tone}">${esc(txt)}</span></div>${multi ? this._timeline(p) : ""}</div>`;
    }).join("") : `<p class="lead">Ingen dyre timer i dag eller i morgen.</p>`;
    const sw = (id, title, sub) => {
      if (!id) return "";
      const on = this._v(id) === "on";
      return `<button class="sw ${on ? "on" : ""}" data-act="switch" data-entity="${esc(id)}" role="switch" aria-checked="${on}"><span><b>${esc(title)}</b><small>${esc(sub)}</small></span><i></i></button>`;
    };
    return `${lead}<div class="pls">${rows}</div><div class="sws">${sw(c.follow_plan, "Følg planen efter pris", "Tænder og slukker selv i de dyre perioder")}${sw(c.notify, "Besked dagen før", "En besked, når morgendagens priser kommer")}</div>`;
  }
  _matrixHtml() {
    const c = this._cfg, mx = this._matrix(), parts = this._s(c.parts)?.attributes?.dele || [];
    if (!mx) return `<p class="lead">Opsætningen mangler.</p>`;
    const name = (k) => { const l = parts.filter((p) => p.del === k); return l.length === 1 && k !== "k" ? l[0].navn : KEY_NAMES[k]; };
    const keys = KEYS.filter((k) => LEVELS.some((L) => mx[L] && k in mx[L]));
    return `<p class="lead">Tryk for at slå et punkt til eller fra på et niveau. Lyset skifter mellem normalt, svagt og slukket.</p>
      <div class="mx" role="table"><div class="mx-r mx-h" role="row"><span role="columnheader"></span>${LEVELS.map((L) => `<span role="columnheader">${L}</span>`).join("")}</div>
      ${keys.map((k) => `<div class="mx-r" role="row"><span class="mx-n" role="rowheader">${esc(name(k))}</span>${LEVELS.map((L) => {
        const v = mx[L]?.[k];
        if (k === "l") return `<button class="mx-c lt ${v !== "Normalt" ? "y" : ""}" data-act="mx" data-level="${L}" data-key="${k}" aria-label="${esc(`${name(k)} på ${L}: ${v}`)}">${esc(v || "Normalt")}</button>`;
        const y = Number(v) === 1;
        return `<button class="mx-c ${y ? "y" : ""}" data-act="mx" data-level="${L}" data-key="${k}" role="switch" aria-checked="${y}" aria-label="${esc(`${name(k)} på ${L}`)}"><ha-icon icon="${y ? "mdi:check-bold" : "mdi:minus"}"></ha-icon></button>`;
      }).join("")}</div>`).join("")}</div>`;
  }
  _numVal(id) {
    const p = this._num.get(id), st = num(this._s(id)?.state);
    if (p != null && (st === p.v && !p.sending || Date.now() - p.t > 10000)) this._num.delete(id);
    return this._num.has(id) ? this._num.get(id).v : st;
  }
  _settings() {
    return `<div class="sts">${(this._cfg.settings || []).map((x) => {
      const id = typeof x === "string" ? x : x.entity, s = this._s(id); if (!s) return "";
      const a = s.attributes || {}, v = this._numVal(id), step = num(a.step) || 1, dec = step < 1 ? (String(step).split(".")[1] || "").length : 0;
      const name = (typeof x === "object" && x.name) || a.friendly_name || id;
      return `<div class="st-r"><div class="st-n"><b>${esc(name)}</b>${typeof x === "object" && x.info ? `<small>${esc(x.info)}</small>` : ""}</div>
        <div class="st-c"><button class="stp" data-act="step" data-entity="${esc(id)}" data-dir="-1" aria-label="${esc(name)} ned" ${v != null && v <= num(a.min) ? "disabled" : ""}><ha-icon icon="mdi:minus"></ha-icon></button>
        <span class="st-v">${v == null ? "–" : esc(v.toLocaleString("da-DK", { minimumFractionDigits: dec, maximumFractionDigits: dec }))}<em>${esc(a.unit_of_measurement || "")}</em></span>
        <button class="stp" data-act="step" data-entity="${esc(id)}" data-dir="1" aria-label="${esc(name)} op" ${v != null && v >= num(a.max) ? "disabled" : ""}><ha-icon icon="mdi:plus"></ha-icon></button></div></div>`;
    }).join("")}</div>`;
  }
  _about() {
    const c = this._cfg;
    const how = this._extra("besparelse")
      ? "for hver del ser vi, hvad den plejer at bruge i de samme timer (de sidste 14 dage). Forventet = det × prisen i den planlagte periode. Sparet = det den plejer at bruge minus det, der faktisk blev målt, × prisen. For varmepumper trækkes prisen for fjernvarmen fra. Lyset er et skøn."
      : "det målte forbrug på det, der er slukket, gange elprisen. Varme fra fjernvarmen trækkes fra, og lys der ikke blev tændt, tælles ikke med.";
    return `<div class="ab"><p><ha-icon icon="mdi:calculator-variant-outline"></ha-icon><span><b>Sådan regnes besparelsen:</b> ${how}</span></p>
      <p><ha-icon icon="mdi:power-plug-outline"></ha-icon><span><b>Tilføj et stik:</b> giv stikkets kontakt mærket "${esc(c.label_name)}" (Indstillinger → Enheder og tjenester → Entiteter → stikket → tandhjulet → Mærker).</span></p></div>`;
  }

  // --- taps ----------------------------------------------------------------------------------------------------
  _click(e) {
    const el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
    const c = this._cfg, a = el.dataset.act;
    if (a === "power") this._set(c.entity, this._v(c.entity) === "on" ? "off" : "on");
    else if (a === "switch") this._set(el.dataset.entity, this._v(el.dataset.entity) === "on" ? "off" : "on");
    else if (a === "select") { if (this._v(el.dataset.entity) !== el.dataset.option) this._set(el.dataset.entity, el.dataset.option); }
    else if (a === "fn") { const k = el.dataset.key, id = FN_SW[k]; if (id) this._set(id, this._fnOn(k) ? "off" : "on"); }
    else if (a === "lp-open") this._lpOpen(el.dataset.rum);
    else if (a === "lp-lamp" && this._ed) { const s = this._ed.lys; s.has(el.dataset.id) ? s.delete(el.dataset.id) : s.add(el.dataset.id); this._lightProfiles(); }
    else if (a === "lp-flag" && this._ed) { this._ed[el.dataset.flag] = !this._ed[el.dataset.flag]; this._lightProfiles(); }
    else if (a === "lp-save") this._lpSave();
    else if (a === "lp-cancel") { this._ed = null; this._lightProfiles(); }
    else if (a === "lp-del") this._lpDelete();
    else if (a === "mx") this._toggleMatrix(el.dataset.level, el.dataset.key);
    else if (a === "step") this._step(el.dataset.entity, Number(el.dataset.dir));
  }
  _toggleMatrix(level, key) {
    const mx = JSON.parse(JSON.stringify(this._matrix() || {})); if (!mx[level]) return;
    if (key === "l") mx[level].l = LIGHTS[(LIGHTS.indexOf(mx[level].l) + 1) % LIGHTS.length];
    else mx[level][key] = Number(mx[level][key]) === 1 ? 0 : 1;
    const value = JSON.stringify(mx);
    if (value.length > 255) { console.warn("ha-power-save-card: opsætningen er for lang til input_text"); return; }
    this._pend.set("matrix", { v: mx, t: Date.now() });
    this._call(this._cfg.parts_setup.split(".")[0], "set_value", { entity_id: this._cfg.parts_setup, value }); // input_text or text
    this._update();
  }
  _step(id, dir) {
    const a = this._s(id)?.attributes || {}, step = num(a.step) || 1;
    const cur = this._numVal(id); if (cur == null) return;
    const v = Math.min(num(a.max) ?? Infinity, Math.max(num(a.min) ?? -Infinity, Math.round((cur + dir * step) / step) * step));
    this._num.set(id, { v: Number(v.toFixed(4)), t: Date.now(), sending: true });
    this._update();
    // Several quick taps become one change.
    clearTimeout(this._numTimer);
    this._numTimer = setTimeout(() => {
      for (const [eid, p] of this._num) if (p.sending) { p.sending = false; p.t = Date.now(); this._call(eid.split(".")[0], "set_value", { entity_id: eid, value: p.v }); /* input_number or number */ }
    }, 700);
  }
}

const CSS = `
:host{display:block;container-type:inline-size;--ra:var(--dashboard-accent,var(--primary-color,#38bdf8));--rok:var(--dashboard-success,var(--success-color,#20e3a2));--rwarn:var(--dashboard-warning,var(--warning-color,#f59e0b));--rbad:var(--dashboard-danger,var(--error-color,#ff5d7a));--l:var(--divider-color,rgba(255,255,255,.12));--s:color-mix(in srgb,var(--primary-text-color) 4%,transparent);--in:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);--m:var(--secondary-text-color);--lv-let:#4ade80;--lv-mellem:#fbbf24;--lv-fuld:#f87171;color:var(--primary-text-color);font-family:var(--primary-font-family,inherit)}
*{box-sizing:border-box}button{font:inherit;color:inherit;margin:0}
ha-card{display:flex;flex-direction:column;gap:16px;padding:16px;background:var(--dashboard-card-bg,var(--ha-card-background,var(--card-background-color)));border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--l));border-radius:var(--ha-card-border-radius,18px);box-shadow:var(--ha-card-box-shadow,none);overflow:hidden}
.hero{--rt:var(--m);display:grid;gap:16px;padding:20px;border-radius:20px;border:1px solid color-mix(in srgb,var(--rt) 30%,var(--l));background:linear-gradient(160deg,color-mix(in srgb,var(--rt) 16%,transparent),color-mix(in srgb,var(--primary-text-color) 4%,transparent) 50%,color-mix(in srgb,var(--rt) 8%,transparent))}
.hero.on{--rt:var(--rok)}.hero.plan{--rt:var(--ra)}
.h-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center}.h-txt{min-width:0}
.h-eye{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;font-size:17px;font-weight:850}
.leaf{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;color:var(--rt);background:color-mix(in srgb,var(--rt) 16%,transparent);border:1px solid color-mix(in srgb,var(--rt) 36%,transparent)}.leaf ha-icon{--mdc-icon-size:28px}
.hero.off .leaf{color:var(--rok)}
.pill{display:inline-flex;align-items:center;gap:7px;padding:4px 11px;border-radius:999px;border:1px solid color-mix(in srgb,var(--rt,var(--ra)) 60%,transparent);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent);font-style:normal;font-size:12.5px;font-weight:750;white-space:nowrap}.pill i{width:8px;height:8px;border-radius:50%;background:var(--rt,var(--ra))}.pill.sm{--rt:var(--ra)}
.h-big{margin-top:10px;font-size:clamp(30px,7cqw,46px);line-height:1.05;font-weight:850;letter-spacing:-.02em}
.h-sub{margin-top:6px;font-size:15px;line-height:1.4;color:var(--m)}.hero.on .h-sub,.hero.plan .h-sub{color:var(--primary-text-color)}
.pw{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:112px;height:112px;border-radius:50%;border:2px solid color-mix(in srgb,var(--rok) 55%,transparent);background:color-mix(in srgb,var(--rok) 10%,var(--in));cursor:pointer;transition:transform .12s,background-color .2s}
.pw ha-icon{--mdc-icon-size:36px;color:var(--rok)}.pw b{font-size:14px;font-weight:800}
.pw.on{background:var(--rok);border-color:var(--rok);color:#05291a}.pw.on ha-icon{color:#05291a}.pw:active{transform:scale(.96)}
.h-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
@container(min-width:520px){.h-stats.n3{grid-template-columns:repeat(3,minmax(0,1fr))}}
.h-stat{min-width:0;padding:12px 14px;border-radius:15px;background:var(--in);border:1px solid var(--l)}.h-stat small{display:block;font-size:12px;color:var(--m)}.h-stat b{display:block;margin-top:3px;font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}.col{display:flex;flex-direction:column;gap:14px;min-width:0}
@container(max-width:860px){.cols{grid-template-columns:minmax(0,1fr)}}
.panel{display:block;min-width:0;padding:18px;border-radius:20px;background:var(--s);border:1px solid var(--l)}
h3{margin:0 0 12px;font-size:17px;font-weight:850}.lead{margin:8px 0 0;font-size:13.5px;line-height:1.45;color:var(--m)}.lead b{color:var(--primary-text-color)}
.ph{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.ph h3{margin:0}
.ch+.ch{margin-top:18px}.lbl{margin-bottom:8px;font-size:12.5px;font-weight:750;letter-spacing:.04em;text-transform:uppercase;color:var(--m)}
.seg{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:6px;padding:5px;border-radius:16px;background:var(--in);border:1px solid var(--l)}
.sg{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;min-height:50px;padding:8px 6px;border:0;border-radius:12px;background:transparent;cursor:pointer;text-align:center;transition:background-color .18s}
.sg b{font-size:14.5px;font-weight:800;line-height:1.2;overflow-wrap:anywhere}.sg small{font-size:11.5px;line-height:1.25;color:var(--m);overflow-wrap:anywhere}
.sg.on{background:color-mix(in srgb,var(--ra) 22%,transparent);box-shadow:inset 0 0 0 1.5px var(--ra)}.sg.on small{color:var(--primary-text-color)}.sg:active{transform:scale(.98)}
@container(max-width:600px){.seg.four{grid-template-columns:repeat(2,minmax(0,1fr))}}
.prs{display:grid;margin-top:8px}
.pr{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:center;padding:11px 0;border-top:1px solid var(--l)}.pr:first-child{border-top:0}
.pi{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:color-mix(in srgb,var(--rok) 14%,transparent);color:var(--rok)}.pi ha-icon{--mdc-icon-size:22px}
.pm{min-width:0}.pm b{display:block;font-size:14.5px;font-weight:750}.pm small{display:block;margin-top:2px;font-size:12.5px;line-height:1.35;color:var(--m)}
.pc{display:flex;flex-direction:column;align-items:flex-end;gap:5px;min-width:0}
.chip{display:inline-block;max-width:100%;padding:5px 10px;border-radius:999px;font-size:12.5px;font-weight:750;line-height:1.25;text-align:center;border:1px solid var(--l);background:var(--in)}
.chip.do{border-color:color-mix(in srgb,var(--rok) 55%,transparent);background:color-mix(in srgb,var(--rok) 14%,transparent)}
.chip.no{color:var(--m);font-weight:600}.chip.ok{background:var(--rok);border-color:var(--rok);color:#05291a}
.chip.wait{border-color:color-mix(in srgb,var(--rwarn) 70%,transparent);background:color-mix(in srgb,var(--rwarn) 16%,transparent)}.chip.info{color:var(--m)}
.pr.off .pi{background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);color:var(--m)}.pr.off .pm b{color:var(--m);font-weight:600}
.h-save{display:flex;align-items:flex-start;gap:7px;margin-top:10px;font-size:14.5px;font-weight:750;line-height:1.35;color:var(--primary-text-color)}.h-save ha-icon{--mdc-icon-size:18px;flex:none;margin-top:1px;color:var(--rok)}.h-save span{min-width:0;overflow-wrap:anywhere}
.h-how{margin-top:3px;font-size:12px;line-height:1.35;color:var(--m);overflow-wrap:anywhere}
.warn{display:flex;gap:10px;align-items:flex-start;margin:10px 0 0;padding:10px 12px;border-radius:14px;border:1px solid color-mix(in srgb,var(--rwarn) 70%,transparent);background:color-mix(in srgb,var(--rwarn) 14%,transparent);font-size:13px;line-height:1.4}.warn ha-icon{--mdc-icon-size:20px;flex:none;color:var(--rwarn)}.warn div{min-width:0}.warn p{margin:0;overflow-wrap:anywhere}.warn p+p{margin-top:3px}
.pm small.sv{color:color-mix(in srgb,var(--rok) 55%,var(--primary-text-color));font-weight:650;font-variant-numeric:tabular-nums}
.ids{display:grid;gap:2px}.id{display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;align-items:center;padding:8px 0;border-top:1px solid var(--l)}.id:first-child{border-top:0}.id .pm small{font-size:13px;color:var(--primary-text-color)}
.chip{max-width:100%;overflow-wrap:anywhere}
[hidden]{display:none!important}
.sws.tight{margin-top:10px}.lrs{display:grid;margin-top:8px}
.lr{display:flex;align-items:center;gap:10px;width:100%;padding:11px 0;border:0;border-top:1px solid var(--l);background:none;text-align:left;cursor:pointer}.lr:first-child{border-top:0}.lr .pm{flex:1}.lr>ha-icon{flex:none;color:var(--m)}.lr .pill,.lr .chip{flex:none}.lr .pm small{overflow-wrap:anywhere}
.le{display:grid;gap:8px;padding:12px;margin:8px 0;border-radius:16px;border:1px solid var(--ra);background:var(--in)}.le-h b{font-size:15px}.le .lbl{margin-top:4px}
.lamps{display:grid;gap:4px}.lamp{display:flex;align-items:center;gap:8px;width:100%;min-height:40px;padding:6px 8px;border:1px solid var(--l);border-radius:12px;background:none;text-align:left;cursor:pointer;font-size:13.5px}.lamp.on{border-color:var(--ra)}.lamp span{flex:1;min-width:0;overflow-wrap:anywhere}.lamp em{flex:none;font-style:normal;font-size:11.5px;color:var(--m);border:1px solid var(--l);border-radius:999px;padding:1px 7px}.lamp ha-icon{flex:none;--mdc-icon-size:20px;color:var(--ra)}
.rng{display:flex;align-items:center;gap:12px}.rng input{flex:1;min-width:0;accent-color:var(--ra);height:32px}.rng b{flex:none;min-width:48px;text-align:right;font-variant-numeric:tabular-nums}
.le-b{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}.btn{min-height:40px;padding:8px 16px;border-radius:12px;border:1px solid var(--l);background:var(--in);font-weight:750;font-size:14px;cursor:pointer}.btn.pri{background:var(--ra);border-color:var(--ra);color:#06222f}.btn.bad{margin-left:auto;color:var(--rbad);border-color:color-mix(in srgb,var(--rbad) 60%,transparent)}
@container(max-width:520px){.pr{grid-template-columns:36px minmax(0,1fr);row-gap:7px}.pi{width:36px;height:36px}.pc{grid-column:2;flex-direction:row;flex-wrap:wrap;justify-content:flex-start}}
.price{margin:0 -4px 6px}.price>*{display:block}
.pls{display:grid;gap:10px;margin-top:12px}.pl{padding:12px 14px;border-radius:15px;background:var(--in);border:1px solid var(--l)}
.pl-h{display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:wrap}.pl-h b{display:block;font-size:15px}.pl-h small{display:block;margin-top:2px;font-size:12.5px;color:var(--m)}
.tl{display:flex;gap:2px;height:10px;margin-top:12px;border-radius:6px;overflow:hidden}.tl i{display:block;min-width:2px}
.lv-let{background:var(--lv-let)}.lv-mellem{background:var(--lv-mellem)}.lv-fuld{background:var(--lv-fuld)}
.tlx{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:8px;font-size:12.5px;color:var(--m);font-variant-numeric:tabular-nums}.tlx span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.tlx i{width:9px;height:9px;border-radius:3px}
.sws{display:grid;gap:10px;margin-top:12px}
.sw{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:10px 14px;border-radius:15px;border:1px solid var(--l);background:var(--in);text-align:left;cursor:pointer}.sw>span{flex:1;min-width:0}.sw b{display:block;font-size:14.5px}.sw small{display:block;font-size:12.5px;color:var(--m)}
.sw>i{position:relative;flex:none;width:44px;height:26px;border-radius:26px;background:color-mix(in srgb,var(--primary-text-color) 18%,transparent);transition:background-color .18s}.sw>i::after{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .18s}
.sw.on{border-color:color-mix(in srgb,var(--rok) 50%,transparent)}.sw.on>i{background:var(--rok)}.sw.on>i::after{transform:translateX(18px)}
summary{display:flex;align-items:center;gap:12px;list-style:none;cursor:pointer;min-height:28px}summary::-webkit-details-marker{display:none}summary h3{margin:0}summary span{flex:1;min-width:0;font-size:13px;color:var(--m)}summary ha-icon{flex:none;transition:transform .2s}details[open] summary{margin-bottom:6px}details[open] summary ha-icon{transform:rotate(180deg)}
.mx{display:grid;gap:4px;margin-top:12px}.mx-r{display:grid;grid-template-columns:minmax(86px,1.4fr) repeat(3,minmax(0,1fr));gap:6px;align-items:center}
.mx-h span{font-size:12.5px;font-weight:800;text-align:center;color:var(--m)}.mx-n{font-size:13.5px;font-weight:650;line-height:1.25;overflow-wrap:break-word;hyphens:auto}
.mx-c{display:grid;place-items:center;min-width:0;min-height:42px;padding:4px;border-radius:12px;border:1px solid var(--l);background:var(--in);cursor:pointer;font-size:12.5px;font-weight:750;color:var(--m)}
.mx-c ha-icon{--mdc-icon-size:20px}.mx-c.y{color:var(--primary-text-color);border-color:color-mix(in srgb,var(--rok) 60%,transparent);background:color-mix(in srgb,var(--rok) 16%,transparent)}.mx-c.y ha-icon{color:var(--rok)}
.sts{display:grid;margin-top:6px}.st-r{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--l)}.st-r:first-child{border-top:0}
.st-n{min-width:0}.st-n b{display:block;font-size:14px;font-weight:650}.st-n small{display:block;font-size:12px;color:var(--m)}
.st-c{display:flex;align-items:center;gap:6px;flex:none}.stp{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;border:1px solid var(--l);background:var(--in);cursor:pointer}.stp:disabled{opacity:.4;cursor:default}.stp ha-icon{--mdc-icon-size:20px}
.st-v{display:flex;flex-direction:column;align-items:center;min-width:72px;font-size:15px;font-weight:800;line-height:1.15;font-variant-numeric:tabular-nums}.st-v em{font-style:normal;font-size:11.5px;font-weight:600;color:var(--m)}
.ab{display:grid;gap:10px}.ab p{display:flex;gap:10px;margin:0;font-size:13px;line-height:1.45;color:var(--m)}.ab ha-icon{flex:none;--mdc-icon-size:20px;color:var(--ra)}.ab b{color:var(--primary-text-color)}
button:focus-visible,summary:focus-visible{outline:2px solid var(--ra);outline-offset:2px}
@container(max-width:470px){ha-card{padding:12px;gap:12px}.panel{padding:14px}.hero{padding:16px}.h-top{grid-template-columns:minmax(0,1fr) auto}.pw{width:92px;height:92px}.pw ha-icon{--mdc-icon-size:30px}.h-stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.h-stat{padding:9px 10px}.h-stat b{font-size:15px}.sg{padding:7px 4px}.sg b{font-size:13.5px}.st-v{min-width:66px}.mx-n{font-size:13px}.mx-c{font-size:11.5px;padding:4px 2px}.mx-r{grid-template-columns:minmax(96px,1.4fr) repeat(3,minmax(0,1fr));gap:5px}.stp{width:38px;height:38px}}
@container(max-width:360px){.h-top{grid-template-columns:minmax(0,1fr)}.pw{width:100%;height:56px;flex-direction:row;border-radius:16px}.h-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (prefers-reduced-motion:reduce){.pw,.sg,.sw>i,.sw>i::after,summary ha-icon{transition:none}}
`;

if (!customElements.get("ha-power-save-card")) customElements.define("ha-power-save-card", HAPowerSaveCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-power-save-card", name: "HA Power Save Card", description: "Sparetilstand: niveau, hvad der slukkes, plan efter pris og besparelse", preview: false });
