// Sparetilstand b25 overview (Claude AI, 2026-12-03): "Det er slukket lige nu" (one row per device with its status and a
// "Tænd igen" button) and "Besparelse over tid" (saved per day in the month, the last 12 months, the devices that saved the
// most). Used by the power save card (the spare page) and by the small front card ha-power-save-off-card below.
// Data: sensor.<base>_slukket_nu (attribute liste) and sensor.<base>_besparelse_historik (dage, maaneder, top_*), both from
// the integration (0.1.0b25). The button calls sparetilstand.taend_igen { del: <row id> }.

const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const MONTHS = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
export const OFF_TAG = "ha-power-save-off-card";
const kr = (v) => { const n = num(v) ?? 0, d = Math.abs(n) >= 100 || Number.isInteger(n) ? 0 : 2; return `${n.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d })} kr`; };
const kwh = (v) => { const n = num(v) ?? 0; return `${n.toLocaleString("da-DK", { minimumFractionDigits: n > 0 && n < 0.1 ? 2 : 1, maximumFractionDigits: n > 0 && n < 0.1 ? 2 : 1 })} kWh`; };
const p2 = (n) => String(n).padStart(2, "0");

/** The status of a row → [label, css class, icon]. */
export const OFF_STATUS = {
  fejl: ["Fejlede", "bad", "mdi:alert-circle-outline"],
  slukket: ["Slukket af Sparetilstand", "ok", "mdi:power-off"],
  billig: ["Venter på den billigste time", "cheap", "mdi:clock-outline"],
  venter: ["Venter", "wait", "mdi:timer-sand"],
  overstyret: ["Tændt af en person", "person", "mdi:account-outline"],
};
export const OFF_INFO = "Her står alt, Sparetilstand holder slukket eller skruet ned lige nu. «Tænd igen» tænder enheden med det samme, og så lader Sparetilstand den være resten af perioden. Næste gang strømmen bliver dyr, sparer den igen som normalt.";
export const HIST_INFO = "Søjlerne viser, hvad Sparetilstand har sparet hver dag – det samme tal som «Sparet i dag». «År» viser de sidste 12 måneder. Enheder uden måler er ikke talt med.";

/** The ids the overview reads: given in the config, else from the main entity's base name (switch.sparetilstand → …). */
export function ovIds(cfg = {}) {
  const base = cfg.base || String(cfg.entity || "switch.sparetilstand").split(".")[1]?.replace(/_status$/, "") || "sparetilstand";
  return { off: cfg.off_now || `sensor.${base}_slukket_nu`, hist: cfg.history || `sensor.${base}_besparelse_historik` };
}
export function offRows(hass, id) { const a = hass?.states?.[id]?.attributes; return Array.isArray(a?.liste) ? a.liste.filter((r) => r && r.id) : null; }

function sinceTxt(iso) { const d = iso ? new Date(iso) : null; return d && Number.isFinite(d.getTime()) ? ` · siden kl. ${p2(d.getHours())}.${p2(d.getMinutes())}` : ""; }

/** One row. pend = Set of ids being switched on (button shows "Tænder …"). */
function rowHtml(r, pend, compact) {
  const [label, cls, icon] = OFF_STATUS[r.status] || [r.status_tekst || "", "wait", "mdi:help-circle-outline"];
  const busy = pend?.has(r.id), wait = r.status === "venter" && r.kan_taendes;
  const btn = r.kan_taendes ? `<button class="ov-btn" data-act="ov-rel" data-id="${esc(r.id)}" ${busy ? "disabled" : ""} aria-label="${esc(`${wait ? "Lad være" : "Tænd igen"}: ${r.navn}`)}">${busy ? "Tænder …" : wait ? "Lad være" : "Tænd igen"}</button>` : "";
  return `<li class="ov-r ov-${cls}"><span class="ov-i"><ha-icon icon="${esc(r.ikon || icon)}"></ha-icon></span>
    <span class="ov-x"><b>${esc(r.navn)}</b><small><i class="ov-dot"></i>${esc(label)}${compact ? "" : `${r.tekst ? ` – ${esc(r.tekst)}` : ""}${sinceTxt(r.siden)}`}</small></span>${btn}</li>`;
}

/** The list for the spare page (all rows) or the compact one (max rows, rest as "+ N mere"). */
export function offListHtml(rows, { pend, compact = false, max = 0, more = "" } = {}) {
  if (!rows?.length) return `<p class="ov-empty">Intet er slukket af Sparetilstand lige nu.</p>`;
  const shown = max && rows.length > max ? rows.slice(0, max) : rows, rest = rows.length - shown.length;
  return `<ul class="ov-l${compact ? " ov-c" : ""}">${shown.map((r) => rowHtml(r, pend, compact)).join("")}</ul>${rest > 0 ? `<p class="ov-more">${more ? `<a href="${esc(more)}" data-act="ov-nav">` : ""}+ ${rest} mere${more ? " – se alle</a>" : ""}</p>` : ""}`;
}

/** Short count line: "3 slukket · 1 venter". */
export function offCount(rows) {
  const c = {}; for (const r of rows || []) c[r.status] = (c[r.status] || 0) + 1;
  const parts = []; const off = (c.slukket || 0) + (c.billig || 0);
  if (off) parts.push(`${off} slukket`); if (c.venter) parts.push(`${c.venter} venter`); if (c.fejl) parts.push(`${c.fejl} fejlede`); if (c.overstyret) parts.push(`${c.overstyret} tændt igen`);
  return parts.join(" · ");
}

// ---------------------------------------------------------------------------------------------- history
/** Bars for the month (one per day 1..n) or the year (12 months). sel = { mode: "maaned"|"aar", m: "YYYY-MM" }. */
export function histHtml(a, sel = {}, now = new Date()) {
  if (!a || !Array.isArray(a.dage)) return "";
  const mode = sel.mode === "aar" ? "aar" : "maaned";
  const curM = `${now.getFullYear()}-${p2(now.getMonth() + 1)}`;
  const months = Array.isArray(a.maaneder) ? a.maaneder : [];
  const m = sel.m || curM;
  const tabs = `<div class="hs-tabs" role="tablist"><button role="tab" class="hs-tab ${mode === "maaned" ? "on" : ""}" data-act="hs-mode" data-v="maaned" aria-selected="${mode === "maaned"}">Måned</button><button role="tab" class="hs-tab ${mode === "aar" ? "on" : ""}" data-act="hs-mode" data-v="aar" aria-selected="${mode === "aar"}">År</button></div>`;
  let bars = [], big = 0, bigKwh = 0, title = "", top = [], nav = "", axis = [];
  if (mode === "maaned") {
    const [y, mo] = m.split("-").map(Number), days = new Date(y, mo, 0).getDate(), byDay = new Map(a.dage.filter((d) => String(d[0]).startsWith(m)).map((d) => [Number(String(d[0]).slice(8, 10)), d]));
    for (let d = 1; d <= days; d++) { const x = byDay.get(d), future = m === curM && d > now.getDate();
      bars.push({ v: x ? num(x[1]) ?? 0 : 0, k: x ? num(x[2]) ?? 0 : 0, lbl: `${d}. ${MONTHS[mo - 1]}`, now: m === curM && d === now.getDate(), empty: !x, future }); }
    big = bars.reduce((s, b) => s + b.v, 0); bigKwh = bars.reduce((s, b) => s + b.k, 0);
    const mm = months.find((x) => x.maaned === m);
    if (mm && mm.kilde === "rapport" && !byDay.size) { big = num(mm.kr) ?? 0; bigKwh = num(mm.kwh) ?? 0; }
    title = m === curM ? "Denne måned" : `${MONTHS[mo - 1].replace(/^./, (c) => c.toUpperCase())} ${y}`;
    top = m === curM ? a.top_maaned || [] : [];
    axis = [1, Math.ceil(days / 2), days].map((d) => ({ i: d - 1, t: String(d) }));
    const idx = months.findIndex((x) => x.maaned === m), prev = months[idx - 1], next = months[idx + 1];
    nav = `<div class="hs-nav"><button class="hs-arr" data-act="hs-m" data-m="${esc(prev?.maaned || "")}" ${prev ? "" : "disabled"} aria-label="Måneden før">‹</button><b>${esc(title)}</b><button class="hs-arr" data-act="hs-m" data-m="${esc(next?.maaned || "")}" ${next ? "" : "disabled"} aria-label="Måneden efter">›</button></div>`;
  } else {
    bars = months.map((x) => ({ v: num(x.kr) ?? 0, k: num(x.kwh) ?? 0, lbl: x.navn, now: x.maaned === curM, empty: !x.kilde, m: x.maaned }));
    big = num(a.aar_kr) ?? bars.reduce((s, b) => s + b.v, 0); bigKwh = num(a.aar_kwh) ?? 0;
    title = "De sidste 12 måneder"; top = a.top_aar || [];
    axis = months.map((x, i) => ({ i, t: String(x.kort || "").slice(0, 3) }));
    nav = `<div class="hs-nav"><b>${esc(title)}</b></div>`;
  }
  const max = Math.max(0.01, ...bars.map((b) => b.v)), n = bars.length;
  const grid = [max, max / 2].map((g) => `<i class="hs-g" style="bottom:${(g / max) * 100}%"><span>${esc(kr(roundNice(g)))}</span></i>`).join("");
  const cols = bars.map((b, i) => `<button class="hs-b${i === sel.i ? " sel" : ""}${b.now ? " now" : ""}${b.empty ? " em" : ""}${b.future ? " fu" : ""}" data-act="hs-pick" data-i="${i}" ${b.m ? `data-m="${esc(b.m)}"` : ""} aria-label="${esc(`${b.lbl}: ${kr(b.v)}`)}"><i style="height:${b.v > 0 ? Math.max(3, (b.v / max) * 100) : 0}%"></i></button>`).join("");
  const pick = Number.isInteger(sel.i) && bars[sel.i] ? bars[sel.i] : null;
  const read = pick ? `<b>${esc(pick.lbl)}</b> · ${esc(kr(pick.v))}${pick.k ? ` · ${esc(kwh(pick.k))}` : ""}${pick.m && mode === "aar" ? ` · <a href="#" data-act="hs-open" data-m="${esc(pick.m)}">se dagene</a>` : ""}` : `<span>Tryk på en søjle for at se ${mode === "aar" ? "måneden" : "dagen"}</span>`;
  const axisHtml = `<div class="hs-ax">${axis.map((x) => `<span style="left:${((x.i + 0.5) / n) * 100}%">${esc(x.t)}</span>`).join("")}</div>`;
  const tmax = Math.max(0.01, ...top.map((x) => num(x.kr) ?? 0));
  const topHtml = top.length ? `<p class="hs-th">Mest sparet ${mode === "aar" ? "i året" : "i måneden"}</p><ul class="mo-t">${top.map((x) => `<li><span class="mo-n">${esc(x.navn)}</span><span class="mo-b"><i style="width:${Math.max(4, Math.round(((num(x.kr) ?? 0) / tmax) * 100))}%"></i></span><b>${esc(kr(x.kr))}</b></li>`).join("")}</ul>` : "";
  const empty = !a.dage.length && !months.some((x) => x.kilde) ? `<p class="lead">Der er ikke gemt nogen dage endnu. Den første dag kommer i morgen.</p>` : "";
  return `${tabs}${nav}<p class="mo-big"><b>${esc(kr(big))}</b><span>${esc(kwh(bigKwh))}</span></p>
    <div class="hs-c hs-${mode}" style="--n:${n}">${grid}<div class="hs-bars">${cols}</div></div>${axisHtml}<p class="hs-read" aria-live="polite">${read}</p>${empty}${topHtml}`;
}
function roundNice(v) { if (v >= 100) return Math.round(v / 10) * 10; if (v >= 10) return Math.round(v); return Math.round(v * 10) / 10; }

export const OV_CSS = `
.ov-l{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.ov-r{--c:var(--m);display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:10px;padding:9px 10px;border-radius:14px;background:var(--in);border:1px solid var(--l)}
.ov-ok{--c:var(--rok)}.ov-cheap{--c:var(--ra)}.ov-wait{--c:var(--rwarn)}.ov-bad{--c:var(--rbad);border-color:color-mix(in srgb,var(--rbad) 45%,var(--l))}.ov-person{--c:var(--m)}
.ov-i{display:grid;place-items:center;width:34px;height:34px;border-radius:11px;color:var(--c);background:color-mix(in srgb,var(--c) 14%,transparent)}.ov-i ha-icon{--mdc-icon-size:20px}
.ov-x{display:grid;min-width:0;gap:1px}.ov-x b{font-size:14px;font-weight:750;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ov-x small{font-size:12.5px;line-height:1.35;color:var(--m);overflow-wrap:anywhere}.ov-dot{display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:var(--c);vertical-align:1px}
.ov-c .ov-x small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ov-btn{flex:none;min-height:36px;padding:0 13px;border-radius:999px;border:1px solid color-mix(in srgb,var(--rok) 55%,var(--l));background:color-mix(in srgb,var(--rok) 12%,transparent);font-size:13px;font-weight:750;cursor:pointer;white-space:nowrap}
.ov-btn:disabled{opacity:.55;cursor:default}.ov-btn:not(:disabled):active{transform:scale(.97)}
.ov-empty{margin:0;font-size:13.5px;color:var(--m)}.ov-more{margin:8px 2px 0;font-size:12.5px;color:var(--m)}.ov-more a{color:inherit}
.ov-sum{margin:-4px 0 10px;font-size:13px;color:var(--m)}
.hs-tabs{display:inline-grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:12px;background:var(--in);border:1px solid var(--l)}
.hs-tab{min-width:72px;min-height:32px;border:0;border-radius:9px;background:transparent;font-size:13px;font-weight:750;cursor:pointer;color:var(--m)}
.hs-tab.on{background:color-mix(in srgb,var(--rok) 18%,transparent);color:var(--primary-text-color);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--rok) 55%,transparent)}
.hs-nav{display:flex;align-items:center;gap:8px;margin-top:12px;font-size:14px}.hs-nav b{font-weight:800}
.hs-arr{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;border:1px solid var(--l);background:var(--in);font-size:18px;line-height:1;cursor:pointer}.hs-arr:disabled{opacity:.35;cursor:default}
.hs-c{position:relative;height:132px;margin:8px 0 0;padding-left:0}
.hs-g{position:absolute;left:0;right:0;height:0;border-top:1px dashed color-mix(in srgb,var(--primary-text-color) 12%,transparent)}
.hs-g span{position:absolute;right:0;top:-15px;font-size:10.5px;font-style:normal;color:var(--m);font-variant-numeric:tabular-nums}
.hs-bars{position:absolute;inset:0;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:2px;align-items:end}
.hs-aar .hs-bars{gap:6px}
.hs-b{position:relative;height:100%;padding:0;border:0;background:transparent;cursor:pointer;display:flex;align-items:flex-end}
.hs-b i{display:block;width:100%;border-radius:4px 4px 0 0;background:color-mix(in srgb,var(--rok) 70%,transparent)}
.hs-b.now i{background:var(--rok)}.hs-b.sel i{background:var(--rok);box-shadow:0 0 0 2px color-mix(in srgb,var(--primary-text-color) 70%,transparent)}.hs-b:hover i,.hs-b:focus-visible i{background:var(--rok);filter:brightness(1.15)}
.hs-b.em::after{content:"";position:absolute;left:15%;right:15%;bottom:0;height:2px;border-radius:2px;background:color-mix(in srgb,var(--primary-text-color) 10%,transparent)}
.hs-b.fu::after{display:none}
.hs-ax{position:relative;height:16px;margin-top:4px;border-top:1px solid var(--l)}.hs-ax span{position:absolute;top:3px;transform:translateX(-50%);font-size:10.5px;color:var(--m);white-space:nowrap}
.hs-read{min-height:18px;margin:8px 0 0;font-size:13px;color:var(--m)}.hs-read b{color:var(--primary-text-color)}.hs-read a{color:var(--ra)}
.hs-th{margin:14px 0 0;font-size:12.5px;font-weight:800;color:var(--m)}
@container(max-width:420px){.hs-aar .hs-bars{gap:3px}.hs-ax span{font-size:10px}}
`;

// ---------------------------------------------------------------------------------------------- the compact front card
/** ha-power-save-off-card: a small "Slukket lige nu" list for the front page. Hidden (no space) while Sparetilstand is
    off or nothing is held. Config: { entity?: switch.sparetilstand, off_now?, max?: 3, navigation_path?, title? } */
class PowerSaveOffCard extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._pend = new Map();
    this.shadowRoot.addEventListener("click", (e) => this._click(e)); }
  static getStubConfig() { return { entity: "switch.sparetilstand", max: 3 }; }
  setConfig(c) { this._cfg = { max: 3, title: "Slukket lige nu", ...c }; this._sig = null; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  getCardSize() { return this._rows()?.length ? 1 + Math.min(this._rows().length, this._cfg?.max || 3) : 0; }
  getGridOptions() { return { columns: 12, rows: "auto" }; }
  _rows() { return this._hass ? offRows(this._hass, ovIds(this._cfg).off) : null; }
  _active() { const st = this._hass?.states?.[ovIds(this._cfg).off]; return !!st?.attributes?.aktiv; }
  _render() {
    if (!this._cfg || !this._hass) return;
    for (const [id, t] of this._pend) if (Date.now() - t > 20000 || !this._rows()?.some((r) => r.id === id && r.kan_taendes)) this._pend.delete(id);
    const rows = this._active() ? (this._rows() || []).filter((r) => r.status !== "overstyret") : [];
    const show = rows.length > 0;
    if (this.style.display !== (show ? "" : "none")) this.style.display = show ? "" : "none";
    const html = show ? `<ha-card><div class="hd"><ha-icon icon="mdi:leaf"></ha-icon><b>${esc(this._cfg.title)}</b><span>${esc(offCount(rows))}</span>${this._cfg.navigation_path && rows.length <= this._cfg.max ? `<a href="${esc(this._cfg.navigation_path)}" data-act="ov-nav" aria-label="Åbn Sparetilstand">Alle</a>` : ""}</div>
      ${offListHtml(rows, { pend: new Set(this._pend.keys()), compact: true, max: this._cfg.max, more: this._cfg.navigation_path || "" })}</ha-card>` : "";
    if (html === this._sig) return; this._sig = html;
    this.shadowRoot.innerHTML = show ? `<style>${OFF_CARD_CSS}${OV_CSS}</style>${html}` : "";
  }
  _click(e) {
    const el = e.target.closest?.("[data-act]"); if (!el || el.disabled) return;
    if (el.dataset.act === "ov-nav") { e.preventDefault(); const p = el.getAttribute("href"); history.pushState(null, "", p); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); return; }
    if (el.dataset.act === "ov-rel") { const id = el.dataset.id; this._pend.set(id, Date.now()); this._sig = null; this._render();
      this._hass?.callService("sparetilstand", "taend_igen", { del: id }).catch((err) => { this._pend.delete(id); this._sig = null; this._render(); console.warn(OFF_TAG, err); }); }
  }
}
const OFF_CARD_CSS = `
:host{display:block;container-type:inline-size;--ra:var(--dashboard-accent,var(--primary-color,#38bdf8));--rok:var(--dashboard-success,var(--success-color,#20e3a2));--rwarn:var(--dashboard-warning,var(--warning-color,#f59e0b));--rbad:var(--dashboard-danger,var(--error-color,#ff5d7a));--l:var(--divider-color,rgba(255,255,255,.1));--m:var(--secondary-text-color);--in:color-mix(in srgb,var(--primary-text-color) 5%,transparent)}
*{box-sizing:border-box}button{font:inherit;color:inherit;margin:0}
ha-card{padding:12px;border-radius:var(--ha-card-border-radius,18px)}
.hd{display:flex;align-items:center;gap:8px;margin:0 2px 10px;font-size:14px;min-width:0}.hd ha-icon{--mdc-icon-size:18px;color:var(--rok)}.hd b{font-weight:800;white-space:nowrap}
.hd span{flex:1;min-width:0;font-size:12.5px;color:var(--m);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hd a{font-size:12.5px;font-weight:700;color:var(--ra);text-decoration:none}
.ov-r{padding:6px 8px;grid-template-columns:28px minmax(0,1fr) auto;gap:8px}.ov-i{width:28px;height:28px;border-radius:9px}.ov-i ha-icon{--mdc-icon-size:17px}
.ov-x b{font-size:13px}.ov-x small{font-size:11.5px}.ov-btn{min-height:32px;padding:0 11px;font-size:12px}.ov-l{gap:6px}
`;
if (!customElements.get(OFF_TAG)) {
  customElements.define(OFF_TAG, PowerSaveOffCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === OFF_TAG)) window.customCards.push({ type: OFF_TAG, name: "Sparetilstand – slukket lige nu", description: "Lille liste til forsiden med «Tænd igen» (vises kun, mens Sparetilstand sparer)." });
}
