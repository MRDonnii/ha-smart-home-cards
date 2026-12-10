/* TH lys – en lysside til telefon og tablet: store fliser der tænder og slukker med et tryk, grupper, filter
 * (Alle/Inde/Ude/Jul), hurtigknapper med Fortryd og et panel til lysstyrke og lysfarve.
 * type: custom:th-lights-card   (see README.md)
 * The card is built once per configuration; Home Assistant updates only repaint the tiles whose entity changed, in
 * place, so a tap never rebuilds the card (no WebKit scroll jump). The panel is a <dialog> inside the shadow root
 * (top layer, so "Flere indstillinger" can still open more-info from the card). By Claude AI.
 */
import {
  normalizeConfig, zonesPresent, entityZones, countOn, quickActionsFor, actionTargets, groupTargets, turnCalls, restoreCalls,
  toggleCall, stateText, countText, groupText, doneText, isOn, isOffline, lightCaps, brightnessPct, tempWord, COLOR_PRESETS,
  glowRgb, ZONE_LABEL, domainOf,
} from "./model.js";
import { isNewLook, lookEditorHtml, wireLookEditor } from "../../shared/look.js";
import { editorConfigChanged } from "../../shared/editor-config.js";

export const TL_VERSION = "1.0.0";
const PENDING_MS = 4000;
const TOAST_MS = 6000;
const LONG_MS = 480;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const css = (v) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, "\\$&"));

const TL_CSS = `
:host{display:block;--ink:#f4f1ea;--mut:rgba(244,241,234,.6);--faint:rgba(244,241,234,.34);--hair:rgba(244,241,234,.09);--gold:#e8c37e;--warm:255,196,110;
  --surface:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.015)),rgba(12,14,20,.74);--tile:rgba(255,255,255,.035);--btn:rgba(255,255,255,.05);
  color:var(--ink);-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
*{box-sizing:border-box}
button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.c{position:relative;isolation:isolate;container:tl/inline-size;border-radius:var(--tl-radius,28px);padding:clamp(14px,2.2vw,24px);
  background:var(--surface);backdrop-filter:blur(18px) saturate(1.2);-webkit-backdrop-filter:blur(18px) saturate(1.2);
  box-shadow:0 30px 60px -40px rgba(0,0,0,.9),inset 0 1px 0 rgba(255,255,255,.06);animation:tin .7s cubic-bezier(.16,1,.3,1) both}
.c::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;z-index:3;
  background:linear-gradient(150deg,rgba(255,255,255,.2),rgba(255,255,255,.03) 32%,rgba(255,255,255,.02) 70%,rgba(232,195,126,.3));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.c.classic{--ink:var(--primary-text-color,#f4f1ea);--mut:var(--secondary-text-color,rgba(244,241,234,.6));--gold:var(--primary-color,#e8c37e);
  --surface:var(--ha-card-background,var(--card-background-color,#1c1c1c));--tile:color-mix(in srgb,var(--ink) 4%,transparent);
  backdrop-filter:none;-webkit-backdrop-filter:none;border-radius:var(--ha-card-border-radius,16px);box-shadow:var(--ha-card-box-shadow,none)}
.c.classic::before{display:none}
@keyframes tin{from{opacity:0;transform:translateY(12px)}}
.hd{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.orb{flex:none;width:52px;height:52px;border-radius:18px;display:grid;place-items:center;color:var(--faint);background:var(--btn);box-shadow:inset 0 0 0 1px var(--hair);transition:color .4s,background .4s,box-shadow .4s}
.orb ha-icon{--mdc-icon-size:28px}
.orb.lit{color:rgb(var(--warm));background:radial-gradient(circle at 50% 40%,rgba(var(--warm),.3),rgba(var(--warm),.06));box-shadow:inset 0 0 0 1px rgba(var(--warm),.35),0 0 30px -6px rgba(var(--warm),.6)}
.hd .t{min-width:0;flex:1}
.hd .k{font-size:11px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:var(--mut)}
.hd h2{margin:2px 0 0;font-size:clamp(22px,3vw,28px);font-weight:500;letter-spacing:-.01em;line-height:1.15}
.hd .sub{font-size:14px;color:var(--mut);margin-top:3px}
.hd .sub b{color:var(--ink);font-weight:600}
.hd .sub .n{display:block;font-size:18px;font-weight:600;color:var(--ink)}
.qa{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:16px}
@container tl (min-width:720px){.qa{grid-template-columns:repeat(4,minmax(0,1fr))}}
.qa button{display:flex;align-items:center;gap:10px;min-height:54px;padding:10px 14px;border-radius:16px;background:var(--btn);box-shadow:inset 0 0 0 1px var(--hair);
  font-size:15px;font-weight:600;text-align:left;transition:transform .15s,background .25s,opacity .25s}
.qa button ha-icon{flex:none;--mdc-icon-size:22px;color:var(--gold)}
.qa button[data-turn="off"] ha-icon{color:var(--mut)}
.qa button:active{transform:scale(.97)}
.qa button[aria-disabled="true"]{opacity:.42}
.chips{display:flex;gap:8px;margin-top:14px;overflow-x:auto;scrollbar-width:none}
.chips::-webkit-scrollbar{display:none}
.chips button{flex:none;min-height:42px;padding:0 18px;border-radius:99px;font-size:15px;font-weight:600;color:var(--mut);background:var(--btn);box-shadow:inset 0 0 0 1px var(--hair);transition:background .25s,color .25s}
.chips button[aria-pressed="true"]{color:#15110a;background:linear-gradient(180deg,#f3d79e,#e8c37e);box-shadow:0 8px 20px -12px rgba(232,195,126,.9)}
.c.classic .chips button[aria-pressed="true"]{color:var(--text-primary-color,#fff);background:var(--gold)}
.chips button small{font-weight:500;opacity:.75;margin-left:5px}
.groups{margin-top:16px;columns:1;column-gap:14px}
@container tl (min-width:760px){.groups{columns:2}}
@container tl (min-width:1200px){.groups{columns:3}}
.grp{break-inside:avoid;margin:0 0 14px;padding:14px;border-radius:22px;background:rgba(255,255,255,.022);box-shadow:inset 0 0 0 1px var(--hair);
  border-left:calc(var(--dashboard-left-accent-width, 1) * 3px) solid color-mix(in srgb,var(--gold) 65%,transparent);container:grp/inline-size}
.grp[hidden]{display:none}
.gh{display:flex;align-items:center;gap:12px;min-height:48px}
.gi{flex:none;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:var(--btn);color:var(--mut);transition:color .3s,background .3s}
.gi ha-icon{--mdc-icon-size:24px}
.grp.lit .gi{color:rgb(var(--warm));background:rgba(var(--warm),.14)}
.gh .gt{flex:1;min-width:0}
.gh b{display:block;font-size:18px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gh small{display:block;font-size:14px;color:var(--mut);margin-top:1px}
.sw{flex:none;position:relative;width:62px;height:36px;border-radius:99px;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1px var(--hair);transition:background .25s}
.sw::after{content:"";position:absolute;top:4px;left:4px;width:28px;height:28px;border-radius:50%;background:#d9d6cf;box-shadow:0 2px 6px rgba(0,0,0,.4);transition:transform .25s cubic-bezier(.3,1.4,.5,1),background .25s}
.sw[aria-checked="true"]{background:linear-gradient(180deg,#f3d79e,#e8c37e)}
.sw[aria-checked="true"]::after{transform:translateX(26px);background:#fff}
.sw[disabled]{opacity:.35;cursor:default}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}
@container grp (min-width:560px){.tiles{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}}
.tile{position:relative;min-width:0}
.tb{display:flex;flex-direction:column;align-items:flex-start;gap:4px;width:100%;min-height:118px;padding:14px;border-radius:20px;text-align:left;
  background:var(--tile);box-shadow:inset 0 0 0 1px var(--hair);transition:background .35s,box-shadow .35s,transform .15s;
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
.tb:active{transform:scale(.97)}
.ti{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;color:var(--faint);background:rgba(255,255,255,.06);margin-bottom:6px;transition:color .35s,background .35s,box-shadow .35s}
.ti ha-icon{--mdc-icon-size:26px}
.tn{font-size:16px;font-weight:600;line-height:1.2;width:100%;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.ts{font-size:14px;color:var(--mut)}
.tile.on .tb{background:linear-gradient(160deg,rgba(var(--glow),.2),rgba(var(--glow),.05) 70%);box-shadow:inset 0 0 0 1px rgba(var(--glow),.32),0 14px 30px -20px rgba(var(--glow),.8)}
.tile.on .ti{color:rgb(var(--glow));background:radial-gradient(circle,rgba(var(--glow),.38),rgba(var(--glow),.1) 70%);box-shadow:0 0 calc(10px + var(--lvl,1) * 18px) calc(var(--lvl,1) * 2px) rgba(var(--glow),.45)}
.tile.on .ts{color:var(--ink)}
.tile.wait .ts{color:var(--gold)}
.tile.fail .ts{color:#ff9e7a}
.tile.off-line .tb{opacity:.45;cursor:default;box-shadow:inset 0 0 0 1px var(--hair);background:transparent}
.tile.off-line .tb:active{transform:none}
.more{position:absolute;top:8px;right:8px;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;color:var(--mut);background:rgba(255,255,255,.06)}
.more ha-icon{--mdc-icon-size:22px}
.tile.on .more{color:var(--ink);background:rgba(0,0,0,.18)}
.tile.off-line .more,.more[hidden]{display:none}
.warn{display:inline-flex;align-items:center;gap:4px;margin-top:4px;max-width:100%;padding:3px 8px;border-radius:99px;font-size:12px;font-weight:600;color:#ffcf8a;background:rgba(255,170,60,.13);box-shadow:inset 0 0 0 1px rgba(255,170,60,.28);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.warn ha-icon{flex:none;--mdc-icon-size:14px}
.empty{padding:26px 6px;text-align:center;color:var(--mut);font-size:15px}
.toast{position:fixed;inset:auto 0 max(20px,calc(env(safe-area-inset-bottom) + 12px)) 0;margin:0 auto;width:max-content;max-width:calc(100vw - 24px);padding:8px 8px 8px 18px;border:0;border-radius:18px;
  display:none;align-items:center;gap:14px;color:#f4f1ea;font-size:16px;font-weight:600;background:rgba(22,24,30,.96);overflow:hidden;
  box-shadow:0 20px 40px -12px rgba(0,0,0,.8),inset 0 0 0 1px rgba(255,255,255,.1)}
.toast.show,.toast:popover-open{display:flex}
.toast button{min-height:44px;padding:0 18px;border-radius:12px;font-weight:700;color:#15110a;background:linear-gradient(180deg,#f3d79e,#e8c37e)}
.toast button[hidden]{display:none}
.toast i{position:absolute;left:0;bottom:0;height:3px;width:100%;background:#e8c37e;transform-origin:left}
.toast.run i{animation:tbar var(--ms,6000ms) linear forwards}
@keyframes tbar{to{transform:scaleX(0)}}
dialog{border:0;padding:0;margin:auto auto 0;width:100%;max-width:560px;max-height:92vh;color:var(--ink);background:transparent;overflow:visible}
dialog::backdrop{background:rgba(0,0,0,.55);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
dialog[open]{animation:sheet .35s cubic-bezier(.16,1,.3,1)}
@keyframes sheet{from{transform:translateY(40px);opacity:0}}
@media(min-width:700px){dialog{margin:auto}}
.sh{padding:12px 20px max(22px,calc(env(safe-area-inset-bottom) + 16px));border-radius:28px 28px 0 0;background:linear-gradient(180deg,rgba(40,42,50,.98),rgba(18,20,26,.98));box-shadow:0 -20px 60px -20px #000,inset 0 1px 0 rgba(255,255,255,.08);max-height:92vh;overflow:auto}
@media(min-width:700px){.sh{border-radius:28px}}
.grab{width:44px;height:5px;border-radius:5px;background:rgba(255,255,255,.22);margin:0 auto 12px}
.shh{display:flex;align-items:center;gap:14px}
.shh .ti{margin:0;flex:none;width:52px;height:52px}
.shh .tt{flex:1;min-width:0}
.shh b{display:block;font-size:20px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shh .tt>span{font-size:15px;color:var(--mut)}
.x{flex:none;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:var(--btn)}
.pw{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:58px;margin-top:18px;border-radius:18px;font-size:17px;font-weight:700;background:var(--btn);box-shadow:inset 0 0 0 1px var(--hair)}
.pw.on{color:#15110a;background:linear-gradient(180deg,#f3d79e,#e8c37e)}
.row{margin-top:20px}
.row[hidden]{display:none}
.lab{display:flex;justify-content:space-between;align-items:baseline;font-size:15px;font-weight:600;color:var(--mut);margin-bottom:10px}
.lab b{color:var(--ink);font-size:18px}
input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:56px;margin:0;border-radius:18px;background:var(--track);box-shadow:inset 0 0 0 1px var(--hair);cursor:pointer;touch-action:pan-y}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:30px;height:56px;border-radius:14px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.5),inset 0 0 0 4px rgba(0,0,0,.08)}
input[type=range]::-moz-range-thumb{width:30px;height:56px;border:0;border-radius:14px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.5)}
#br{--track:linear-gradient(90deg,rgba(var(--warm),.85) 0 var(--p,50%),rgba(255,255,255,.07) var(--p,50%))}
#ct{--track:linear-gradient(90deg,#ffa94d,#ffe2b8 45%,#f4f6ff 65%,#a9c8ff)}
.ends{display:flex;justify-content:space-between;font-size:13px;color:var(--faint);margin-top:6px}
.cols{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:10px}
.cols button{height:52px;border-radius:16px;background:rgb(var(--c));box-shadow:inset 0 0 0 2px rgba(255,255,255,.15)}
.cols button:active{transform:scale(.94)}
.mi{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;margin-top:20px;border-radius:16px;font-size:15px;font-weight:600;color:var(--mut);background:var(--btn)}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;

const ICON_ON = { light: "mdi:lightbulb", switch: "mdi:lightbulb" };
const ICON_OFF = "mdi:lightbulb-outline";

class ThLightsCard extends HTMLElement {
  static getStubConfig(hass) {
    const lights = Object.keys(hass?.states || {}).filter((id) => id.startsWith("light.")).slice(0, 4);
    return { title: "Lys", groups: [{ name: "Stue", icon: "mdi:sofa", zone: "inde", entities: lights.length ? lights : ["light.example_lamp"] }] };
  }
  static getConfigElement() { return document.createElement("th-lights-card-editor"); }

  constructor() {
    super();
    this._pending = new Map(); // id -> { on, timer }
    this._seen = new Map(); // id -> last state object painted
    this._fail = new Map(); // id -> timer for the "Svarede ikke" note
  }

  setConfig(config) {
    this._raw = config || {};
    this.cfg = normalizeConfig(this._raw);
    this._built = false;
    if (this._h) this._build();
  }

  set hass(h) {
    this._h = h;
    if (!this.cfg) return;
    if (!this._built) this._build();
    else this._update();
  }
  get hass() { return this._h; }

  getCardSize() { return 3 + Math.ceil((this.cfg?.groups || []).reduce((n, g) => n + g.entities.length, 0) / 2) * 2; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

  connectedCallback() { if (this._h && this.cfg && !this._built) this._build(); }
  disconnectedCallback() {
    for (const p of this._pending.values()) clearTimeout(p.timer);
    this._pending.clear();
    for (const t of this._fail.values()) clearTimeout(t);
    this._fail.clear();
    clearTimeout(this._toastTimer);
    clearTimeout(this._lpTimer);
  }

  // ---------- state helpers ----------
  _st(id) { return this._h?.states?.[id]; }
  _on(id) { const p = this._pending.get(id); return p ? p.on : isOn(this._st(id)); }
  _filterKey() { return `th-lights-card:filter:${this.cfg.title}`; }
  _loadFilter() {
    let f = "alle";
    try { f = localStorage.getItem(this._filterKey()) || "alle"; } catch (_) { /* private mode */ }
    return f === "alle" || zonesPresent(this.cfg).includes(f) ? f : "alle";
  }
  _call({ domain, service, data }) {
    try { return Promise.resolve(this._h.callService(domain, service, data)); } catch (e) { return Promise.reject(e); }
  }

  // ---------- build (once per configuration) ----------
  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const root = this.shadowRoot;
    const cfg = this.cfg;
    const zones = zonesPresent(cfg);
    this._filter = this._loadFilter();
    this._seen.clear();
    const ids = [...entityZones(cfg).keys()];
    this._ids = ids;
    const qa = cfg.quickActions ? quickActionsFor(cfg) : [];
    const tile = (g, e) => {
      const name = e.name || this._st(e.entity)?.attributes?.friendly_name || e.entity;
      return `<div class="tile" data-e="${esc(e.entity)}">
        <button class="tb" data-act="toggle" data-id="${esc(e.entity)}" aria-label="${esc(name)}">
          <span class="ti"><ha-icon icon="${esc(e.icon || ICON_OFF)}"></ha-icon></span>
          <span class="tn">${esc(name)}</span><span class="ts"></span>
          ${e.warning ? `<span class="warn"><ha-icon icon="mdi:alert-outline"></ha-icon>${esc(e.warning)}</span>` : ""}
        </button>
        <button class="more" data-act="sheet" data-id="${esc(e.entity)}" aria-label="Lysstyrke for ${esc(name)}" hidden><ha-icon icon="mdi:tune-variant"></ha-icon></button>
      </div>`;
    };
    const groups = cfg.groups.map((g) => `<section class="grp" data-g="${g.index}" data-zone="${g.zone}">
        <div class="gh"><span class="gi"><ha-icon icon="${esc(g.icon)}"></ha-icon></span>
          <span class="gt"><b>${esc(g.name)}</b><small data-gc></small></span>
          ${g.entities.length ? `<button class="sw" role="switch" data-act="group" data-g="${g.index}" aria-label="Alt lys i ${esc(g.name)}" aria-checked="false"></button>` : ""}
        </div>
        <div class="tiles">${g.entities.map((e) => tile(g, e)).join("")}</div></section>`).join("");
    root.innerHTML = `<style>${TL_CSS}</style>
      <div class="c" part="card">
        <div class="hd"><span class="orb" id="orb"><ha-icon icon="mdi:lightbulb-group"></ha-icon></span>
          <div class="t"><div class="k">Lys</div><h2>${esc(cfg.title)}</h2><div class="sub" id="sum"></div></div></div>
        ${qa.length ? `<div class="qa">${qa.map((a) => `<button data-act="qa" data-qa="${a.key}" data-turn="${a.turn}"><ha-icon icon="${a.icon}"></ha-icon><span>${a.label}</span></button>`).join("")}</div>` : ""}
        ${zones.length > 1 ? `<div class="chips" role="group" aria-label="Vis">${["alle", ...zones].map((z) => `<button data-act="filter" data-f="${z}" aria-pressed="${z === this._filter}">${ZONE_LABEL[z]}<small data-fc="${z}"></small></button>`).join("")}</div>` : ""}
        <div class="groups">${groups || `<div class="empty">Tilføj grupper med lys i kortets opsætning.</div>`}</div>
      </div>
      <div class="toast" id="toast" role="status" aria-live="polite" popover="manual"><span id="tmsg"></span><button id="tundo">Fortryd</button><i></i></div>
      <dialog id="sheet" aria-label="Lys">
        <div class="sh">
          <div class="grab"></div>
          <div class="shh"><span class="ti" id="sico"><ha-icon></ha-icon></span><span class="tt"><b id="sname"></b><span id="sstate"></span></span>
            <button class="x" data-act="close" aria-label="Luk"><ha-icon icon="mdi:close"></ha-icon></button></div>
          <button class="pw" id="spw" data-act="power"></button>
          <div class="row" id="rbr"><div class="lab">Lysstyrke <b id="bv"></b></div><input type="range" id="br" min="1" max="100" step="1" aria-label="Lysstyrke"></div>
          <div class="row" id="rct"><div class="lab">Lysfarve <b id="cv"></b></div><input type="range" id="ct" step="50" aria-label="Lysfarve"><div class="ends"><span>Varm</span><span>Kold</span></div></div>
          <div class="row" id="rcol"><div class="lab">Farver</div><div class="cols">${COLOR_PRESETS.map((p, i) => `<button data-act="color" data-c="${i}" style="--c:${p.rgb.join(",")}" aria-label="${p.name}"></button>`).join("")}</div></div>
          <button class="mi" data-act="moreinfo"><ha-icon icon="mdi:cog-outline"></ha-icon>Flere indstillinger</button>
        </div>
      </dialog>`;
    this._card = root.querySelector(".c");
    this._sheet = root.querySelector("#sheet");
    this._toastEl = root.querySelector("#toast");
    if (!this._wired) this._wire();
    this._built = true;
    this._applyFilter();
    this._update(true);
  }

  // ---------- events (delegated, wired once per shadow root) ----------
  _wire() {
    this._wired = true;
    const root = this.shadowRoot;
    root.addEventListener("click", (ev) => {
      // The click that ends a long press must neither toggle the lamp nor close the panel it just opened.
      if (this._swallow) { this._swallow = false; return; }
      const el = ev.target?.closest?.("[data-act]");
      if (!el) {
        if (ev.target === this._sheet) this._closeSheet(); // tap on the dimmed background
        return;
      }
      const id = el.dataset.id;
      switch (el.dataset.act) {
        case "toggle": this._toggle(id); break;
        case "sheet": this._openSheet(id); break;
        case "group": this._group(Number(el.dataset.g)); break;
        case "qa": this._quick(el.dataset.qa); break;
        case "filter": this._setFilter(el.dataset.f); break;
        case "close": this._closeSheet(); break;
        case "power": this._toggle(this._sid); break;
        case "color": this._color(Number(el.dataset.c)); break;
        case "moreinfo": this._moreInfo(); break;
        default: break;
      }
    });
    root.getElementById?.("tundo")?.addEventListener("click", () => this._undo());
    // Long press on a dimmable lamp opens the panel (the ⋯ button does the same with a short tap).
    root.addEventListener("pointerdown", (ev) => {
      const tb = ev.target?.closest?.(".tb");
      if (!tb || ev.button > 0) return;
      const id = tb.dataset.id;
      if (!lightCaps(this._st(id)).dim || isOffline(this._st(id))) return;
      this._lpStart = [ev.clientX, ev.clientY];
      clearTimeout(this._lpTimer);
      this._lpTimer = setTimeout(() => { this._swallow = true; this._openSheet(id); }, LONG_MS);
    });
    const cancel = () => clearTimeout(this._lpTimer);
    root.addEventListener("pointerup", cancel);
    root.addEventListener("pointercancel", cancel);
    root.addEventListener("pointermove", (ev) => {
      if (this._lpStart && Math.hypot(ev.clientX - this._lpStart[0], ev.clientY - this._lpStart[1]) > 10) cancel();
    });
    root.addEventListener("contextmenu", (ev) => { if (ev.target?.closest?.(".tb")) ev.preventDefault(); });
    // A swallowed click that never comes (released on the panel, or no click after a long touch) must not eat the next
    // tap: every new touch starts clean (the long press sets the flag only after its own pointerdown).
    root.addEventListener("pointerdown", () => { this._swallow = false; }, true);
    // Panel sliders: show the value while dragging, send once on release (kind to Zigbee).
    root.addEventListener("input", (ev) => {
      if (ev.target.id === "br") { this._drag = true; this._paintBrightness(Number(ev.target.value)); }
      if (ev.target.id === "ct") { this._drag = true; root.getElementById("cv").textContent = tempWord(Number(ev.target.value)); }
    });
    root.addEventListener("change", (ev) => {
      const id = this._sid;
      if (!id) return;
      if (ev.target.id === "br") this._call({ domain: "light", service: "turn_on", data: { entity_id: id, brightness_pct: Number(ev.target.value) } }).catch(() => this._toast("Lampen svarede ikke"));
      if (ev.target.id === "ct") this._call({ domain: "light", service: "turn_on", data: { entity_id: id, color_temp_kelvin: Number(ev.target.value) } }).catch(() => this._toast("Lampen svarede ikke"));
      this._drag = false;
    });
    this._sheet?.addEventListener?.("close", () => { this._sid = null; this._drag = false; });
  }

  // ---------- painting ----------
  _update(force = false) {
    if (!this._built || !this._h) return;
    const root = this.shadowRoot;
    if (this._card?.classList) this._card.classList.toggle("classic", !isNewLook(this._h, this._raw, { fallback: true }));
    let changed = force;
    for (const id of this._ids) {
      const st = this._st(id);
      const p = this._pending.get(id);
      if (p && st && isOn(st) === p.on && st !== this._seen.get(id)) { clearTimeout(p.timer); this._pending.delete(id); }
      if (force || st !== this._seen.get(id)) { this._seen.set(id, st); this._paintTile(id); changed = true; }
    }
    if (changed) this._paintSummary();
    if (this._sid && (force || this._sheetSeen !== this._st(this._sid))) this._paintSheet();
    void root;
  }

  _paintTile(id) {
    const st = this._st(id);
    const p = this._pending.get(id);
    const on = p ? p.on : isOn(st);
    const off = isOffline(st);
    const caps = lightCaps(st);
    const fail = this._fail.has(id);
    const text = fail ? "Svarede ikke" : stateText(st, p);
    const pct = brightnessPct(st);
    const glow = on ? glowRgb(st) : "";
    for (const tile of this.shadowRoot.querySelectorAll(`.tile[data-e="${css(id)}"]`)) {
      tile.classList.toggle("on", on && !off);
      tile.classList.toggle("off-line", off);
      tile.classList.toggle("wait", Boolean(p));
      tile.classList.toggle("fail", fail);
      if (glow) { tile.style.setProperty("--glow", glow); tile.style.setProperty("--lvl", pct != null ? (0.35 + (pct / 100) * 0.65).toFixed(2) : "1"); }
      const tb = tile.querySelector(".tb");
      tb.disabled = off;
      tb.setAttribute("aria-pressed", String(on && !off));
      const ts = tile.querySelector(".ts");
      if (ts.textContent !== text) ts.textContent = text;
      const icon = tile.querySelector(".ti ha-icon");
      const conf = this.cfg.groups.flatMap((g) => g.entities).find((e) => e.entity === id)?.icon;
      const want = conf || st?.attributes?.icon || (on ? ICON_ON[domainOf(id)] || "mdi:lightbulb" : ICON_OFF);
      if (icon.getAttribute("icon") !== want) icon.setAttribute("icon", want);
      const more = tile.querySelector(".more");
      more.hidden = !caps.dim || off;
    }
  }

  _paintSummary() {
    const root = this.shadowRoot;
    const cfg = this.cfg;
    const n = countOn(cfg, (id) => !isOffline(this._st(id)) && this._on(id));
    const zones = zonesPresent(cfg);
    const sum = root.getElementById("sum");
    const parts = zones.length > 1 ? zones.map((z) => `${ZONE_LABEL[z]} <b>${n[z]}</b>`).join(" · ") : "";
    const html = `<span class="n">${countText(n.total)}</span>${parts}`;
    if (sum.innerHTML !== html) sum.innerHTML = html;
    root.getElementById("orb")?.classList?.toggle("lit", n.total > 0);
    for (const z of ["alle", ...zones]) {
      const el = root.querySelector(`[data-fc="${z}"]`);
      const v = z === "alle" ? String(n.total) : String(n[z]);
      if (el && el.textContent !== v) el.textContent = v;
    }
    for (const g of cfg.groups) {
      const sec = root.querySelector(`section[data-g="${g.index}"]`);
      if (!sec) continue;
      const ids = [...new Set(g.entities.map((e) => e.entity))];
      const live = ids.filter((id) => !isOffline(this._st(id)));
      const on = live.filter((id) => this._on(id)).length;
      const gc = sec.querySelector("[data-gc]");
      const t = ids.length && !live.length ? "Ikke forbundet" : groupText(on, ids.length);
      if (gc.textContent !== t) gc.textContent = t;
      sec.classList.toggle("lit", on > 0);
      const sw = sec.querySelector(".sw");
      if (sw) { sw.setAttribute("aria-checked", String(on > 0)); sw.disabled = live.length === 0; }
    }
    const states = this._h.states || {};
    for (const btn of root.querySelectorAll("[data-qa]")) {
      const none = actionTargets(cfg, btn.dataset.qa, states, (id) => this._on(id)).length === 0;
      btn.setAttribute("aria-disabled", String(none));
    }
  }

  _applyFilter() {
    const root = this.shadowRoot;
    for (const sec of root.querySelectorAll("section.grp")) sec.hidden = this._filter !== "alle" && sec.dataset.zone !== this._filter;
    for (const b of root.querySelectorAll("[data-f]")) b.setAttribute("aria-pressed", String(b.dataset.f === this._filter));
  }

  _setFilter(f) {
    this._filter = f;
    try { localStorage.setItem(this._filterKey(), f); } catch (_) { /* private mode */ }
    this._applyFilter();
  }

  // ---------- actions ----------
  _setPending(id, on) {
    const old = this._pending.get(id);
    if (old) clearTimeout(old.timer);
    const timer = setTimeout(() => {
      // No answer in time: show the real state again and say so on the tile.
      this._pending.delete(id);
      this._markFail(id);
      this._paintTile(id);
      this._paintSummary();
    }, PENDING_MS);
    this._pending.set(id, { on, timer });
  }

  _markFail(id) {
    clearTimeout(this._fail.get(id));
    this._fail.set(id, setTimeout(() => { this._fail.delete(id); this._paintTile(id); }, 3000));
  }

  _rollback(ids) {
    for (const id of ids) { clearTimeout(this._pending.get(id)?.timer); this._pending.delete(id); this._markFail(id); this._paintTile(id); }
    this._paintSummary();
  }

  _toggle(id) {
    const st = this._st(id);
    if (!id || isOffline(st)) return;
    this._fail.delete(id);
    this._setPending(id, !this._on(id));
    this._paintTile(id);
    this._paintSummary();
    if (this._sid === id) this._paintSheet();
    this._call(toggleCall(id)).catch(() => this._rollback([id]));
  }

  _bulk(ids, turn, okText) {
    const snapshot = Object.fromEntries(ids.map((id) => [id, this._on(id)]));
    for (const id of ids) { this._fail.delete(id); this._setPending(id, turn === "on"); this._paintTile(id); }
    this._paintSummary();
    Promise.all(turnCalls(ids, turn).map((c) => this._call(c))).catch(() => this._rollback(ids));
    this._undoSnap = snapshot;
    this._toast(okText || doneText(turn, ids.length), true);
  }

  _quick(key) {
    const states = this._h?.states || {};
    const ids = actionTargets(this.cfg, key, states, (id) => this._on(id));
    if (!ids.length) {
      const msg = { inde_off: "Lyset inde er allerede slukket", ude_on: "Udelyset er allerede tændt", ude_off: "Udelyset er allerede slukket", all_off: "Alt lys er allerede slukket" }[key];
      this._toast(msg || "Der er ikke noget at ændre");
      return;
    }
    this._bulk(ids, key.endsWith("_on") ? "on" : "off");
  }

  _group(index) {
    const g = this.cfg.groups.find((x) => x.index === index);
    if (!g) return;
    const { turn, ids } = groupTargets(g, this._h?.states || {}, (id) => this._on(id));
    if (ids.length) this._bulk(ids, turn, `${doneText(turn, ids.length)} i ${g.name}`);
  }

  _undo() {
    const snap = this._undoSnap;
    this._undoSnap = null;
    this._hideToast();
    if (!snap) return;
    const ids = Object.keys(snap);
    for (const id of ids) { this._setPending(id, snap[id]); this._paintTile(id); }
    this._paintSummary();
    Promise.all(restoreCalls(snap).map((c) => this._call(c))).catch(() => this._rollback(ids));
    this._toast("Lyset er sat tilbage");
  }

  // ---------- toast (top layer when the browser can, so it is never clipped by the card) ----------
  _toast(text, undo = false) {
    const t = this._toastEl;
    if (!t) return;
    if (!undo) this._undoSnap = null;
    this.shadowRoot.getElementById("tmsg").textContent = text;
    this.shadowRoot.getElementById("tundo").hidden = !undo;
    const ms = undo ? TOAST_MS : 2600;
    t.style.setProperty("--ms", `${ms}ms`);
    t.classList.remove("run");
    void t.offsetWidth; // restart the countdown bar
    t.classList.add("run");
    try { if (typeof t.showPopover === "function") { if (t.matches?.(":popover-open")) t.hidePopover(); t.showPopover(); } else t.classList.add("show"); } catch (_) { t.classList.add("show"); }
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { this._undoSnap = null; this._hideToast(); }, ms);
  }
  _hideToast() {
    const t = this._toastEl;
    if (!t) return;
    clearTimeout(this._toastTimer);
    t.classList.remove("show", "run");
    try { if (typeof t.hidePopover === "function" && t.matches?.(":popover-open")) t.hidePopover(); } catch (_) { /* already closed */ }
  }

  // ---------- panel ----------
  _openSheet(id) {
    if (!id || isOffline(this._st(id))) return;
    this._sid = id;
    this._paintSheet();
    const d = this._sheet;
    try { if (!d.open) d.showModal(); } catch (_) { d.setAttribute("open", ""); }
  }
  _closeSheet() {
    const d = this._sheet;
    try { d.close(); } catch (_) { d.removeAttribute("open"); }
    this._sid = null;
  }
  _paintSheet() {
    const id = this._sid;
    const root = this.shadowRoot;
    const st = this._st(id);
    if (!id || !st) return;
    this._sheetSeen = st;
    const caps = lightCaps(st);
    const on = this._on(id);
    const conf = this.cfg.groups.flatMap((g) => g.entities).find((e) => e.entity === id) || {};
    root.getElementById("sname").textContent = conf.name || st.attributes?.friendly_name || id;
    root.getElementById("sstate").textContent = stateText(st, this._pending.get(id));
    const ico = root.getElementById("sico");
    ico.style.setProperty("--glow", glowRgb(st));
    ico.style.color = on ? `rgb(${glowRgb(st)})` : "";
    ico.style.background = on ? `radial-gradient(circle,rgba(${glowRgb(st)},.38),rgba(${glowRgb(st)},.1) 70%)` : "";
    ico.querySelector("ha-icon").setAttribute("icon", conf.icon || st.attributes?.icon || (on ? "mdi:lightbulb" : ICON_OFF));
    const pw = root.getElementById("spw");
    pw.classList.toggle("on", on);
    pw.textContent = on ? "Sluk" : "Tænd";
    root.getElementById("rbr").hidden = !caps.dim;
    root.getElementById("rct").hidden = !caps.temp;
    root.getElementById("rcol").hidden = !caps.color;
    if (this._drag) return;
    const pct = brightnessPct(st) ?? 0;
    const br = root.getElementById("br");
    br.value = String(Math.max(1, pct));
    this._paintBrightness(on ? Math.max(1, pct) : 0);
    if (caps.temp) {
      const ct = root.getElementById("ct");
      ct.min = String(caps.minK);
      ct.max = String(caps.maxK);
      const k = Number(st.attributes?.color_temp_kelvin) || Math.round((caps.minK + caps.maxK) / 2);
      ct.value = String(k);
      root.getElementById("cv").textContent = st.attributes?.color_mode === "color_temp" || !caps.color ? tempWord(k) : "Farve";
    }
  }
  _paintBrightness(pct) {
    const root = this.shadowRoot;
    root.getElementById("bv").textContent = pct ? `${pct} %` : "Slukket";
    root.getElementById("br").style.setProperty("--p", `${pct}%`);
  }
  _color(i) {
    const p = COLOR_PRESETS[i];
    if (!p || !this._sid) return;
    this._call({ domain: "light", service: "turn_on", data: { entity_id: this._sid, rgb_color: p.rgb } }).catch(() => this._toast("Lampen svarede ikke"));
  }
  _moreInfo() {
    const id = this._sid;
    this._closeSheet();
    // Fired from the card itself (in the page), so Home Assistant opens its own dialog.
    this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } }));
  }
}

class ThLightsCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    if (!editorConfigChanged(this, this._config)) return;
    this._render();
  }
  set hass(h) { this._hass = h; }
  _render() {
    const c = this._config;
    this.innerHTML = `<div style="display:grid;gap:12px;padding:4px 0">
      <label style="display:grid;gap:4px;font-weight:600">Overskrift<input data-k="title" value="${esc(c.title ?? "Lys")}" style="padding:9px"></label>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-k="quick_actions" ${c.quick_actions === false ? "" : "checked"}> Vis hurtigknapper (Sluk alt inde, Tænd/Sluk udelys, Sluk alt)</label>
      ${lookEditorHtml(c, { fallback: true })}
      <div style="font-size:13px;color:var(--secondary-text-color)">Grupper og lys sættes op i kodeeditoren (YAML): <code>groups</code> med <code>name</code>, <code>icon</code>, <code>zone</code> (inde, ude eller jul) og <code>entities</code>.</div></div>`;
    this.querySelectorAll("[data-k]").forEach((el) => el.addEventListener("change", () => {
      const config = { ...this._config };
      if (el.type === "checkbox") { if (el.checked) delete config[el.dataset.k]; else config[el.dataset.k] = false; } else config[el.dataset.k] = el.value;
      this._config = config;
      this.dispatchEvent(new CustomEvent("config-changed", { bubbles: true, composed: true, detail: { config } }));
    }));
    wireLookEditor(this, this, () => this._config);
  }
}

if (!customElements.get("th-lights-card")) customElements.define("th-lights-card", ThLightsCard);
if (!customElements.get("th-lights-card-editor")) customElements.define("th-lights-card-editor", ThLightsCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "th-lights-card")) window.customCards.push({ type: "th-lights-card", name: "TH lys", description: "Lysside med store fliser, grupper, Inde/Ude/Jul, hurtigknapper med Fortryd og lysstyrke", preview: true });
