// HA EV Simple Card – meget enkelt elbilskort til telefonen: stort batterital, status i almindelige ord,
// tre store knapper (Billigst / Lad nu / Stop) og Lad op til X %. Bruger EV Ledger-enheder, intet er fastlagt.
// 0.1.0 – første version (Claude AI).

const VERSION = "0.1.0";
void VERSION;
const DEAD = new Set(["unavailable", "unknown", "none", ""]);

const DEFAULTS = {
  name: "Min elbil",
  paint: "#ffffff",
  battery: "",
  range: "",
  plugged: "",
  charger_power: "",
  session_energy: "",
  next_charge_start: "",
  charge_status: "",
  charge_mode: "",
  target_soc: "",
  today_energy: "",
  today_cost: "",
};

const MODES = [
  { key: "smart", option: "smart", label: "Billigst", icon: "mdi:piggy-bank-outline", hint: "Lader når strømmen er billig" },
  { key: "now", option: "now", label: "Lad nu", icon: "mdi:flash", hint: "Lader med det samme" },
  { key: "stop", option: "off", label: "Stop", icon: "mdi:stop-circle-outline", hint: "Lader ikke" },
];

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const live = (st) => !!st && !DEAD.has(String(st.state).toLowerCase());
const num = (st) => { if (!live(st)) return null; const n = Number(String(st.state).replace(",", ".")); return Number.isFinite(n) ? n : null; };
const dk = (n, d = 0) => Number(n).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d });
const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Power in kW from a sensor that may report W or kW. */
export function powerKw(st) {
  const n = num(st);
  if (n === null) return null;
  const unit = String(st.attributes?.unit_of_measurement || "").toLowerCase();
  return unit === "w" || (unit !== "kw" && n > 100) ? n / 1000 : n;
}

/** Start of the plan: the sensor state, else the first block. Returns a Date or null. */
export function planStart(st) {
  if (!st) return null;
  let t = live(st) ? Date.parse(st.state) : NaN;
  if (!Number.isFinite(t)) {
    const b = Array.isArray(st.attributes?.blocks) ? st.attributes.blocks.map((x) => Date.parse(x?.start)).filter(Number.isFinite) : [];
    t = b.length ? Math.min(...b) : NaN;
  }
  return Number.isFinite(t) ? new Date(t) : null;
}

function startText(d, now) {
  if (sameDay(d, now)) return `kl. ${hhmm(d)}`;
  const tomorrow = new Date(now.getTime() + 86400000);
  if (sameDay(d, tomorrow)) return `i morgen kl. ${hhmm(d)}`;
  return `${d.getDate()}/${d.getMonth() + 1} kl. ${hhmm(d)}`;
}

/** The status line in plain Danish. Returns { text, tone } (tone: go | wait | idle | done). */
export function statusInfo(hass, cfg, now = new Date()) {
  const S = (k) => (cfg[k] ? hass?.states?.[cfg[k]] : undefined);
  const plugged = S("plugged");
  const pluggedOn = live(plugged) ? ["on", "true", "connected", "plugged"].includes(String(plugged.state).toLowerCase()) : null;
  const status = live(S("charge_status")) ? String(S("charge_status").state).toLowerCase() : "";
  const kw = powerKw(S("charger_power"));
  const mode = live(S("charge_mode")) ? String(S("charge_mode").state) : "";
  const soc = num(S("battery"));
  const target = num(S("target_soc"));
  if (status === "charging" || (kw !== null && kw >= 0.1)) {
    return { text: kw !== null && kw >= 0.1 ? `Lader nu · ${dk(kw, 1)} kW` : "Lader nu", tone: "go" };
  }
  if (pluggedOn === false || status === "disconnected") return { text: "Ikke sat til", tone: "idle" };
  if (status === "done" || (pluggedOn && soc !== null && target !== null && soc >= target)) return { text: "Færdig", tone: "done" };
  if (pluggedOn === null && !status) return { text: "", tone: "idle" };
  if (mode === "off" || status === "manual") return { text: "Sat til – lader ikke (stoppet)", tone: "idle" };
  const start = planStart(S("next_charge_start"));
  if (start && start.getTime() > now.getTime() - 60000) {
    return { text: `Sat til – venter på billig strøm (starter ${startText(start, now)})`, tone: "wait" };
  }
  if (status === "starting") return { text: "Sat til – starter om lidt", tone: "wait" };
  return { text: "Sat til", tone: "wait" };
}

const CAR_SVG = (paint) => `<svg viewBox="0 0 400 160" role="img" aria-label="Elbil" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient></defs>
<ellipse cx="200" cy="152" rx="170" ry="7" fill="#000" opacity=".22"/>
<path d="M28 122 L28 90 Q28 82 38 78 L68 70 Q82 38 108 32 L250 32 Q272 36 286 62 L342 80 Q374 86 374 104 L374 122 Z" fill="${esc(paint)}" stroke="#9aa3ad" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M28 106 L374 106 L374 122 L28 122 Z" fill="url(#sh)"/>
<path d="M94 64 Q106 44 126 42 L196 42 L196 66 Z M206 42 L248 42 Q262 46 274 64 L206 66 Z" fill="#2c3744" stroke="#9aa3ad" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M200 42 L200 104" stroke="#9aa3ad" stroke-width="2"/>
<path d="M170 80 L188 80 M214 80 L232 80" stroke="#9aa3ad" stroke-width="3" stroke-linecap="round"/>
<path d="M352 84 L374 92 L374 98 L350 94 Z" fill="#ffe9a8" stroke="#9aa3ad" stroke-width="1.5"/>
<path d="M28 84 L38 82 L38 94 L28 94 Z" fill="#d93b3b"/>
<g><circle cx="98" cy="122" r="31" fill="#262b32"/><circle cx="98" cy="122" r="24" fill="#14171b"/><circle cx="98" cy="122" r="14" fill="#c9d0d8"/><circle cx="98" cy="122" r="5" fill="#6b7480"/>
<circle cx="304" cy="122" r="31" fill="#262b32"/><circle cx="304" cy="122" r="24" fill="#14171b"/><circle cx="304" cy="122" r="14" fill="#c9d0d8"/><circle cx="304" cy="122" r="5" fill="#6b7480"/></g>
</svg>`;

const CSS = `
:host{display:block}
ha-card{display:block;overflow:hidden}
.w{padding:16px;box-sizing:border-box;color:var(--primary-text-color,#111);font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
.name{font-size:20px;font-weight:600;color:var(--secondary-text-color,#555);text-align:center}
.car{margin:6px auto 0;max-width:340px}.car svg{display:block;width:100%;height:auto;max-height:160px}
.bat{text-align:center;margin-top:6px}
.pct{font-size:72px;line-height:1;font-weight:800;letter-spacing:-1px}.pct small{font-size:36px;font-weight:700}
.rng{font-size:28px;font-weight:600;margin-top:4px}
.off{font-size:24px;font-weight:700;text-align:center;margin:14px 0;color:var(--secondary-text-color,#555)}
.st{margin:14px 0;padding:14px 16px;border-radius:16px;font-size:24px;line-height:1.25;font-weight:700;text-align:center;background:var(--secondary-background-color,#eef0f2);color:var(--primary-text-color,#111);border:2px solid transparent}
.st.go{border-color:#1a9a4a;color:#0d7a37}.st.wait{border-color:#2b6fd6}.st.done{border-color:#1a9a4a}
@media (prefers-color-scheme:dark){.st.go{color:#5ee08f}}
.st small{display:block;font-size:18px;font-weight:600;opacity:.85;margin-top:2px}
.btns{display:grid;gap:16px;margin-top:6px}
button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.b{min-height:72px;width:100%;box-sizing:border-box;border-radius:18px;border:3px solid var(--divider-color,#bbb);background:var(--card-background-color,#fff);color:var(--primary-text-color,#111);font-size:26px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:12px;padding:8px 14px}
.b ha-icon{--mdc-icon-size:34px}.b .s{display:block;font-size:16px;font-weight:600;opacity:.85}
.b.on{background:var(--primary-color,#1565c0);border-color:var(--primary-color,#1565c0);color:#fff}
.b.stop.on{background:#c62828;border-color:#c62828}
.b:focus-visible,.t button:focus-visible{outline:4px solid var(--primary-color,#1565c0);outline-offset:3px}
.tg{margin-top:22px;text-align:center}
.tg .l{font-size:22px;font-weight:700}
.t{display:grid;grid-template-columns:76px 1fr 76px;align-items:center;gap:10px;margin-top:8px}
.t button{min-height:72px;border-radius:18px;border:3px solid var(--divider-color,#bbb);background:var(--card-background-color,#fff);color:var(--primary-text-color,#111);font-size:40px;font-weight:800;line-height:1}
.t button:disabled{opacity:.35}
.t .v{font-size:56px;font-weight:800}.t .v small{font-size:30px}
.ft{margin-top:20px;text-align:center;font-size:20px;color:var(--secondary-text-color,#555)}
`;

class HAEvSimpleCard extends HTMLElement {
  static getStubConfig() { return { ...DEFAULTS }; }

  static getConfigForm() {
    const e = (name, domain) => ({ name, selector: { entity: domain ? { domain } : {} } });
    return { schema: [
      { name: "name", selector: { text: {} } }, { name: "paint", selector: { text: {} } },
      e("battery", "sensor"), e("range", "sensor"), e("plugged", "binary_sensor"), e("charger_power", "sensor"),
      e("session_energy", "sensor"), e("next_charge_start", "sensor"), e("charge_status", "sensor"),
      e("charge_mode", "select"), e("target_soc", "number"), e("today_energy", "sensor"), e("today_cost", "sensor"),
    ] };
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Ugyldig opsætning");
    this._cfg = { ...DEFAULTS, ...config };
    this._last = "";
    this._render();
  }

  getCardSize() { return 8; }

  set hass(hass) { this._hass = hass; this._render(); }
  get hass() { return this._hass; }

  disconnectedCallback() { clearTimeout(this._tTimer); clearTimeout(this._fTimer); }

  _st(k) { return this._cfg?.[k] ? this._hass?.states?.[this._cfg[k]] : undefined; }

  _targetInfo() {
    const st = this._st("target_soc");
    const cur = num(st);
    if (cur === null) return null;
    const a = st.attributes || {};
    const min = Number.isFinite(Number(a.min)) ? Number(a.min) : 10;
    const max = Number.isFinite(Number(a.max)) ? Number(a.max) : 100;
    return { value: this._pendingTarget ?? cur, min, max };
  }

  /** Change the charge target by `dir` x 10 %, clamped to the entity's range; sent after 1 s without more taps. */
  _stepTarget(dir) {
    const t = this._targetInfo();
    if (!t) return;
    const next = Math.min(t.max, Math.max(t.min, Math.round((t.value + dir * 10) / 10) * 10));
    if (next === t.value) return;
    this._pendingTarget = next;
    clearTimeout(this._tTimer);
    this._tTimer = setTimeout(() => {
      const v = this._pendingTarget;
      this._pendingTarget = null;
      this._hass?.callService("number", "set_value", { entity_id: this._cfg.target_soc, value: v });
      this._flashKey = "target"; this._render(true);
      this._fTimer = setTimeout(() => { this._flashKey = ""; this._render(true); }, 2500);
    }, 1000);
    this._render(true);
  }

  _pickMode(option) {
    if (!this._cfg.charge_mode) return;
    this._pendingMode = option;
    this._hass?.callService("select", "select_option", { entity_id: this._cfg.charge_mode, option });
    this._flashKey = option; this._render(true);
    clearTimeout(this._fTimer);
    this._fTimer = setTimeout(() => { this._flashKey = ""; this._pendingMode = ""; this._render(true); }, 2500);
  }

  _html() {
    const c = this._cfg;
    const bat = num(this._st("battery"));
    const rng = num(this._st("range"));
    const info = statusInfo(this._hass, c);
    let top;
    if (bat === null) top = `<div class="off">Bilen er ikke forbundet endnu</div>`;
    else top = `<div class="bat"><div class="pct">${dk(bat)}<small>%</small></div>${rng !== null ? `<div class="rng">${dk(rng)} km</div>` : ""}</div>`;
    const energy = num(this._st("session_energy"));
    const extra = energy !== null && energy > 0 ? `<small>${dk(energy, 1)} kWh på denne opladning</small>` : "";
    const status = info.text ? `<div class="st ${info.tone}">${esc(info.text)}${extra}</div>` : "";
    const modeSt = this._st("charge_mode");
    const cur = this._pendingMode || (live(modeSt) ? String(modeSt.state) : "");
    const buttons = c.charge_mode ? `<div class="btns">${MODES.map((m) => `<button class="b ${m.key}${cur === m.option ? " on" : ""}" data-mode="${m.option}" aria-pressed="${cur === m.option}"><ha-icon icon="${m.icon}"></ha-icon><span>${m.label}${this._flashKey === m.option ? `<span class="s">✓ Valgt</span>` : ""}</span></button>`).join("")}</div>` : "";
    const t = this._targetInfo();
    const target = t ? `<div class="tg"><div class="l">Lad op til</div><div class="t"><button data-step="-1" aria-label="Mindre" ${t.value <= t.min ? "disabled" : ""}>−</button><div class="v">${dk(t.value)}<small> %</small></div><button data-step="1" aria-label="Mere" ${t.value >= t.max ? "disabled" : ""}>+</button></div>${this._flashKey === "target" ? `<div class="ft">✓ Valgt</div>` : ""}</div>` : "";
    const kwh = num(this._st("today_energy"));
    const kr = num(this._st("today_cost"));
    const parts = [kwh !== null ? `${dk(kwh, 1)} kWh` : "", kr !== null ? `${dk(kr, 2)} kr` : ""].filter(Boolean);
    const foot = parts.length ? `<div class="ft">I dag: ${parts.join(" · ")}</div>` : "";
    return `<style>${CSS}</style><ha-card><div class="w"><div class="name">${esc(c.name)}</div><div class="car">${CAR_SVG(c.paint || "#ffffff")}</div>${top}${status}${buttons}${target}${foot}</div></ha-card>`;
  }

  _render(force) {
    if (!this._cfg || !this._hass) return;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => {
        const el = ev.target?.closest?.("[data-mode],[data-step]");
        if (!el) return;
        if (el.dataset.mode) this._pickMode(el.dataset.mode);
        else this._stepTarget(Number(el.dataset.step));
      });
    }
    const html = this._html();
    if (!force && html === this._last) return;
    this._last = html;
    this.shadowRoot.innerHTML = html;
  }
}

if (!customElements.get("ha-ev-simple-card")) customElements.define("ha-ev-simple-card", HAEvSimpleCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-ev-simple-card", name: "HA EV Simple Card", description: "Meget enkelt elbilskort med store tal og store knapper (EV Ledger)", preview: true });
