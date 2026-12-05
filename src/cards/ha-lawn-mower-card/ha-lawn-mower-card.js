import { keepScroll } from "../shared/keep-scroll.js";
import { ROBOT_HERO_STYLE, batteryRing, robotHero } from "../shared/robot-hero.js";
import { withEntry } from "../../shared/entry-auto.js"; // entry animation on every view entry (Claude AI, 2026-12-05)
const VERSION = "0.5.0";

const PREMIUM_STYLE = `
:host{display:block;container-type:inline-size;--ra:var(--dashboard-accent,var(--primary-color,#62b5ff));--rok:var(--dashboard-success,var(--success-color,#54d9aa));--rwarn:var(--dashboard-warning,var(--warning-color,#ffbd59));--rbad:var(--dashboard-danger,var(--error-color,#ff667a));--l:var(--divider-color,rgba(255,255,255,.12));--s:color-mix(in srgb,var(--primary-text-color) 4%,transparent);--m:var(--secondary-text-color);color:var(--primary-text-color)}
*{box-sizing:border-box}button,select,input{font:inherit;color:inherit}
ha-card{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding:0;border:0;border-radius:0;background:none;box-shadow:none;overflow:visible}
h3{margin:0;font-size:17px;font-weight:850}
.panel{display:grid;gap:12px;padding:18px;border-radius:20px;background:var(--s);border:1px solid var(--l)}
.bar{height:8px;border-radius:8px;background:color-mix(in srgb,var(--primary-text-color) 9%,transparent);overflow:hidden}.bar i{display:block;height:100%;border-radius:8px;background:var(--rok)}
.note{display:flex;align-items:center;gap:10px;margin:0;padding:12px 14px;border-radius:15px;background:var(--s);border:1px solid var(--l);font-size:14px}.note ha-icon{color:var(--ra)}.note.warn{border-color:color-mix(in srgb,var(--rwarn) 60%,transparent)}.note.warn ha-icon{color:var(--rwarn)}
.gos{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:10px}.go{display:flex;align-items:center;justify-content:center;gap:9px;min-height:56px;padding:0 10px;border-radius:17px;border:1px solid var(--l);background:var(--s);font-size:15px;font-weight:800;cursor:pointer}.go.primary{background:color-mix(in srgb,var(--ra) 22%,transparent);border-color:color-mix(in srgb,var(--ra) 75%,transparent)}.go:active,.act:active{transform:scale(.98)}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.tile{display:grid;grid-template-columns:26px minmax(0,1fr);column-gap:10px;align-items:center;padding:12px 14px;border-radius:15px;background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);border:1px solid var(--l)}.tile ha-icon{grid-row:span 2;--mdc-icon-size:24px;color:var(--ra)}.tile small{font-size:12px;color:var(--m)}.tile b{font-size:18px;font-weight:800;font-variant-numeric:tabular-nums}
.sws{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}.sw{display:flex;align-items:center;gap:11px;min-height:58px;padding:10px 14px;border-radius:15px;border:1px solid var(--l);background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);text-align:left;cursor:pointer}.sw span{flex:1;min-width:0}.sw b{display:block;font-size:14px}.sw small{font-size:12px;color:var(--m)}.sw ha-icon{color:var(--m)}.sw.on ha-icon{color:var(--rok)}.sw.on{border-color:color-mix(in srgb,var(--rok) 50%,transparent)}
.sw i{flex:none;position:relative;width:40px;height:24px;border-radius:24px;background:color-mix(in srgb,var(--primary-text-color) 16%,transparent)}.sw i::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .18s}.sw.on i{background:var(--rok)}.sw.on i::after{transform:translateX(16px)}
details summary{display:flex;align-items:center;justify-content:space-between;list-style:none;cursor:pointer}details summary::-webkit-details-marker{display:none}details[open] summary ha-icon{transform:rotate(180deg)}
.fields{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}.fields label{display:block;margin-bottom:5px;font-size:13px;color:var(--m)}.fields select,.fields input{width:100%;min-height:46px;padding:0 12px;border:1px solid var(--l);border-radius:13px;background:var(--card-background-color,#191919);font-size:16px}
.acts{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:10px}.act{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:74px;padding:8px;border-radius:18px;border:1px solid var(--l);background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);font-size:13px;font-weight:700;cursor:pointer}.act ha-icon{color:var(--ra)}.act.ask{border-color:var(--rwarn);color:var(--rwarn)}
@container(min-width:720px){.tiles{grid-template-columns:repeat(4,minmax(0,1fr))}}
@container(max-width:420px){.panel{padding:14px}.tile{padding:10px}.tile b{font-size:16px}}
${ROBOT_HERO_STYLE}`;

class HALawnMowerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = undefined;
    this._sig = "";
  }
  static getStubConfig() {
    return {
      title: "Robotplæneklipper",
      mower: "lawn_mower.lawn_mower_2",
      battery: "sensor.lawn_mower_battery_2",
      error: "sensor.lawn_mower_error_2",
      charging: "binary_sensor.lawn_mower_charging",
      connectivity: "binary_sensor.lawn_mower_mqtt",
      firmware: "update.lawn_mower_firmware",
      signal_strength: "sensor.lawn_mower_signal_strength",
      daily_progress: "sensor.lawn_mower_daily_progress_2",
      next_schedule: "sensor.lawn_mower_next_schedule",
      last_update: "sensor.lawn_mower_last_update_2",
      rain_sensor: "binary_sensor.lawn_mower_rain_sensor",
      rain_delay_remaining: "sensor.lawn_mower_rain_delay_remaining",
      battery_temperature: "sensor.lawn_mower_battery_temperature_2",
      battery_voltage: "sensor.lawn_mower_battery_voltage_2",
      battery_cycles_total: "sensor.lawn_mower_battery_charge_cycles_total",
      battery_cycles_since_reset: "sensor.lawn_mower_battery_charge_cycles_since_reset",
      blade_runtime_total: "sensor.lawn_mower_blade_runtime_total",
      blade_runtime_since_reset: "sensor.lawn_mower_blade_runtime_since_reset",
      distance_driven_total: "sensor.lawn_mower_distance_driven_total",
      mower_runtime_total: "sensor.lawn_mower_mower_runtime_total",
      zone: "select.lawn_mower_zone",
      auto_schedule_boost: "select.lawn_mower_auto_schedule_boost",
      auto_schedule_grass_type: "select.lawn_mower_auto_schedule_grass_type",
      auto_schedule_soil_type: "select.lawn_mower_auto_schedule_soil_type",
      rain_delay: "number.lawn_mower_rain_delay",
      time_extension: "number.lawn_mower_time_extension_2",
      torque: "number.lawn_mower_torque_2",
      lawn_size: "number.lawn_mower_lawn_size",
      lawn_perimeter: "number.lawn_mower_lawn_perimeter",
      auto_schedule: "switch.lawn_mower_auto_schedule",
      firmware_auto_update: "switch.lawn_mower_firmware_auto_update",
      party_mode: "switch.lawn_mower_party_mode_2",
      auto_schedule_irrigation: "switch.lawn_mower_auto_schedule_irrigation",
      auto_schedule_exclude_nights: "switch.lawn_mower_auto_schedule_exclude_nights",
      lock: "switch.lawn_mower_lock",
      acs: "switch.lawn_mower_acs_2",
      edge_cut: "button.lawn_mower_edge_cut",
      reset_blade_runtime: "button.lawn_mower_reset_blade_runtime",
      reset_battery_cycles: "button.lawn_mower_reset_battery_cycles",
    };
  }
  setConfig(config) {
    if (!config?.mower) throw new Error("Kortet kræver en lawn_mower-entity");
    this._config = { title: "Robotplæneklipper", ...config };
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    const ids = Object.values(this._config).filter(
      (v) => typeof v === "string" && v.includes("."),
    );
    const sig = JSON.stringify(
      ids.map((id) => [id, hass?.states?.[id]?.state]),
    );
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }
  disconnectedCallback() {
    clearTimeout(this._askTimer);
    this._askTimer = null;
    this._ask = undefined;
  }

  getCardSize() {
    return 14;
  }
  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }
  _e(id) {
    return id ? this._hass?.states?.[id] : undefined;
  }
  _s(id) {
    return this._e(id)?.state;
  }
  _num(id) {
    const n = Number(this._s(id));
    return Number.isFinite(n) ? n : undefined;
  }
  _on(id) {
    return this._s(id) === "on";
  }
  _esc(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  _fmt(v, digits = 0) {
    if (!Number.isFinite(v)) return "—";
    return v.toLocaleString("da-DK", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }
  _statusLabel(state) {
    const map = {
      mowing: "Klipper",
      docked: "Ladestation",
      paused: "Pause",
      returning: "På vej hjem",
      error: "Fejl",
      idle: "Klar",
    };
    return map[state] || state || "Ukendt";
  }
  _hasData(id) {
    if (!id) return false;
    const s = this._s(id);
    return s !== undefined && !["unknown", "unavailable", ""].includes(s);
  }
  _switchChip(id, label, icon) {
    if (!this._hasData(id)) return "";
    const on = this._on(id);
    return `<button class="chip switch ${on ? "" : "off"}" data-switch="${this._esc(id)}"><ha-icon icon="${icon}"></ha-icon>${label} ${on ? "til" : "fra"}</button>`;
  }
  _select(id, label) {
    if (!this._hasData(id)) return "";
    const options = this._e(id)?.attributes?.options || [];
    if (!options.length) return "";
    const current = this._s(id);
    return `<div><label>${label}</label><select data-select="${this._esc(id)}">${options.map((o) => `<option value="${this._esc(o)}" ${o === current ? "selected" : ""}>${this._esc(o)}</option>`).join("")}</select></div>`;
  }
  _numberField(id, label) {
    if (!this._hasData(id)) return "";
    const e = this._e(id);
    const min = e?.attributes?.min ?? 0;
    const max = e?.attributes?.max ?? 100;
    const step = e?.attributes?.step ?? 1;
    const unit = e?.attributes?.unit_of_measurement || "";
    const value = this._num(id);
    return `<div><label>${label}${unit ? ` (${this._esc(unit)})` : ""}</label><input type="number" min="${min}" max="${max}" step="${step}" value="${value ?? ""}" data-number="${this._esc(id)}"></div>`;
  }
  // Runtime and distance follow the sensor's unit; without one they are read as minutes and metres.
  _unit(id) {
    return String(this._hass?.states?.[id]?.attributes?.unit_of_measurement || "").toLowerCase();
  }

  _hours(id) {
    const v = this._num(id) || 0;
    const u = this._unit(id);
    if (u === "h") return v;
    if (u === "s") return v / 3600;
    if (u === "d") return v * 24;
    return v / 60;
  }

  _km(id) {
    const v = this._num(id) || 0;
    return this._unit(id) === "km" ? v : v / 1000;
  }

  _statItem(id, label, formatter) {
    if (!this._hasData(id)) return "";
    return `<div class="stat"><span>${label}</span><b>${formatter(id)}</b></div>`;
  }
  _call(service) {
    if (!this._config.mower) return;
    this._hass?.callService("lawn_mower", service, {
      entity_id: this._config.mower,
    });
  }
  _render() {
    return keepScroll(this, () => this._renderNow());
  }
  /** The card stays; only its content is redrawn, so it never drops to zero height while Home Assistant draws a new ha-card. */
  _paint(style, cls, body) {
    if (this._card?.parentNode !== this.shadowRoot) {
      this.shadowRoot.innerHTML = "<style></style><ha-card></ha-card>";
      [this._style, this._card] = this.shadowRoot.children;
    }
    if (this._style.textContent !== style) this._style.textContent = style;
    if (this._card.className !== cls) this._card.className = cls;
    this._card.innerHTML = body;
  }
  /** Error codes as plain Danish; an unknown code is shown with spaces. */
  _errorLabel(code) {
    const map = {
      trapped: "Sidder fast", lifted: "Løftet", wire_missing: "Mangler kabelsignal", outside_wire: "Uden for kablet",
      raining: "Regn", close_door_to_mow: "Luk lågen for at klippe", close_door_to_go_home: "Luk lågen for at køre hjem",
      blade_motor_blocked: "Knivene er blokeret", wheel_motor_blocked: "Hjulene er blokeret", trapped_timeout: "Sad fast for længe",
      upside_down: "Ligger på hovedet", battery_low: "Lavt batteri", reverse_wire: "Kablet er vendt", charge_error: "Fejl ved ladning",
      timeout_finding_home: "Fandt ikke hjem", locked: "Låst", battery_temperature_error: "Batteriet er for koldt eller for varmt",
      battery_trunk_open_timeout: "Batterilågen er åben", wire_sync: "Synkroniserer med kablet",
    };
    return map[code] || String(code || "").replaceAll("_", " ");
  }
  _when(id) {
    const s = this._s(id), d = new Date(s);
    if (!/^\d{4}-\d\d-\d\d/.test(String(s)) || Number.isNaN(d.getTime())) return String(s ?? "");
    const time = d.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" });
    const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
    const day = { 0: "I dag", 1: "I morgen", "-1": "I går" }[days] || d.toLocaleDateString("da-DK", { weekday: "short", day: "numeric", month: "short" });
    return `${day} ${time}`;
  }
  /** layout: "premium" (Claude AI, 2026-12-02). Fields without data are left out; a paused or offline mower gets a calm page. */
  _renderPremium() {
    const c = this._config, mower = this._e(c.mower), state = mower?.state || "unavailable";
    const paused = c.paused ? this._on(c.paused) : false;
    const gone = ["unavailable", "unknown"].includes(state);
    const offline = gone || (c.connectivity ? !this._on(c.connectivity) : false);
    const err = c.error ? this._s(c.error) : undefined;
    const hasError = !paused && !gone && (state === "error" || (err && !["no_error", "none", "ok", "unknown", "unavailable"].includes(err)));
    const active = ["mowing", "returning", "edgecut", "starting"].includes(state);
    const charging = c.charging ? this._on(c.charging) : false;
    const battery = this._hasData(c.battery) ? this._num(c.battery) : undefined;
    const big = paused ? c.paused_label || "Vinterpause" : gone ? "Ikke forbundet" : hasError ? this._errorLabel(err) : state === "docked" ? (charging ? "Lader" : "I ladestationen") : this._statusLabel(state);
    const sub = paused ? "Plæneklipperen er taget ind. Fejl og advarsler er slået fra, og siden fyldes igen, når pausen slutter."
      : gone ? "Plæneklipperen svarer ikke lige nu. Tjek at den er tændt og har forbindelse."
        : hasError ? "Ret fejlen på plæneklipperen, og prøv igen."
          : this._hasData(c.next_schedule) && !active ? `Næste klipning: ${this._when(c.next_schedule)}` : "";
    const data = (id) => this._hasData(id) && Number.isFinite(this._num(id));
    const pct = data(c.daily_progress) ? this._num(c.daily_progress) : undefined;
    const rainLeft = data(c.rain_delay_remaining) ? this._num(c.rain_delay_remaining) : 0;
    const stats = paused || gone ? [] : [
      Number.isFinite(pct) && ["Klippet i dag", `${this._fmt(pct)} %`],
      this._hasData(c.rain_sensor) && ["Regn", this._on(c.rain_sensor) ? "Det regner" : "Tørt", rainLeft > 0 ? `venter ${this._fmt(rainLeft)} min` : "", this._on(c.rain_sensor) ? "warn" : ""],
      data(c.signal_strength) && ["Wi-Fi", `${this._fmt(this._num(c.signal_strength))} dBm`, this._num(c.signal_strength) > -67 ? "Godt" : this._num(c.signal_strength) > -78 ? "Svagt" : "Meget svagt"],
      this._hasData(c.last_update) && ["Sidst hørt fra", this._when(c.last_update)],
    ].filter(Boolean);
    const sup = mower?.attributes?.supported_features || 0;
    const ctl = (bit, action, label, icon, primary) => (sup & bit) && !gone && !paused
      ? `<button class="go ${primary ? "primary" : ""}" data-action="${action}"><ha-icon icon="${icon}"></ha-icon><span>${label}</span></button>` : "";
    const controls = ctl(1, "start_mowing", state === "paused" ? "Fortsæt" : "Start", "mdi:play", !active) + ctl(2, "pause", "Pause", "mdi:pause", active) + ctl(4, "dock", "Kør hjem", "mdi:home-import-outline", false);
    const tile = (id, label, icon, text) => (data(id) ? `<div class="tile"><ha-icon icon="${icon}"></ha-icon><small>${label}</small><b>${text}</b></div>` : "");
    const wear = [
      tile(c.blade_runtime_since_reset, "Knive siden skift", "mdi:saw-blade", `${this._fmt(this._hours(c.blade_runtime_since_reset))} t`),
      tile(c.blade_runtime_total, "Knive i alt", "mdi:saw-blade", `${this._fmt(this._hours(c.blade_runtime_total))} t`),
      tile(c.mower_runtime_total, "Kørt i alt", "mdi:clock-outline", `${this._fmt(this._hours(c.mower_runtime_total))} t`),
      tile(c.distance_driven_total, "Afstand i alt", "mdi:map-marker-distance", `${this._fmt(this._km(c.distance_driven_total))} km`),
      tile(c.battery_temperature, "Batteriets varme", "mdi:thermometer", `${this._fmt(this._num(c.battery_temperature), 1)} °C`),
      tile(c.battery_voltage, "Spænding", "mdi:flash", `${this._fmt(this._num(c.battery_voltage), 1)} V`),
      tile(c.battery_cycles_total, "Opladninger i alt", "mdi:battery-sync", this._fmt(this._num(c.battery_cycles_total))),
      tile(c.battery_cycles_since_reset, "Siden nyt batteri", "mdi:battery-heart-variant", this._fmt(this._num(c.battery_cycles_since_reset))),
    ].join("");
    const sw = (id, label, icon) => (this._hasData(id)
      ? `<button class="sw ${this._on(id) ? "on" : ""}" data-switch="${this._esc(id)}" aria-pressed="${this._on(id)}"><ha-icon icon="${icon}"></ha-icon><span><b>${label}</b><small>${this._on(id) ? "Til" : "Fra"}</small></span><i></i></button>` : "");
    const switches = [
      sw(c.auto_schedule, "Automatisk skema", "mdi:calendar-sync"), sw(c.auto_schedule_exclude_nights, "Undgå nat", "mdi:weather-night"),
      sw(c.auto_schedule_irrigation, "Pause ved vanding", "mdi:sprinkler"), sw(c.party_mode, "Party-tilstand", "mdi:party-popper"),
      sw(c.lock, "Lås", "mdi:lock"), sw(c.acs, "Undgå sammenstød", "mdi:shield-alert"), sw(c.firmware_auto_update, "Opdatér selv", "mdi:cloud-download"),
    ].join("");
    const fields = [
      this._select(c.zone, "Zone"), this._select(c.auto_schedule_boost, "Ekstra klipning"), this._select(c.auto_schedule_grass_type, "Græstype"), this._select(c.auto_schedule_soil_type, "Jordtype"),
      this._numberField(c.rain_delay, "Vent efter regn"), this._numberField(c.time_extension, "Forlæng klipning"), this._numberField(c.torque, "Hjulkraft"),
      this._numberField(c.lawn_size, "Plænens areal"), this._numberField(c.lawn_perimeter, "Plænens omkreds"),
    ].filter(Boolean).join("");
    const press = (key, label, icon, ask) => {
      const id = c[key];
      if (!id || !this._e(id) || this._s(id) === "unavailable" || paused || gone) return "";
      const asking = this._ask === id;
      return `<button class="act ${asking ? "ask" : ""}" data-${ask ? "confirm" : "press"}="${this._esc(id)}"><ha-icon icon="${icon}"></ha-icon><span>${asking ? "Tryk igen" : label}</span></button>`;
    };
    const acts = press("edge_cut", "Klip kanten", "mdi:vector-polyline", false) + press("reset_blade_runtime", "Nulstil knivtid", "mdi:restore", true) + press("reset_battery_cycles", "Nulstil opladninger", "mdi:battery-sync", true);
    const calm = paused || gone;
    const notes = [
      !calm && offline && ["warn", "mdi:wifi-off", "Ingen forbindelse til plæneklipperen lige nu"],
      !calm && c.firmware && this._on(c.firmware) && ["", "mdi:update", "Der er en opdatering klar til plæneklipperen"],
    ].filter(Boolean).map(([k, i, t]) => `<p class="note ${k}"><ha-icon icon="${i}"></ha-icon>${t}</p>`).join("");
    const body = `${robotHero({
      eyebrow: c.title, icon: "mdi:robot-mower", tone: calm ? "rest" : hasError ? "bad" : active ? "live" : offline ? "warn" : "ok", big, sub,
      ring: batteryRing(calm ? undefined : battery, { charging, icon: paused ? "mdi:snowflake" : "mdi:robot-mower-outline" }), stats,
    })}${notes}${Number.isFinite(pct) && !calm ? `<div class="bar" role="img" aria-label="Klippet i dag ${this._fmt(pct)} %"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>` : ""}
      ${controls ? `<div class="gos">${controls}</div>` : ""}
      ${wear ? `<section class="panel"><h3>Slid og batteri</h3><div class="tiles">${wear}</div></section>` : ""}
      ${switches ? `<section class="panel"><h3>Til og fra</h3><div class="sws">${switches}</div></section>` : ""}
      ${fields ? `<details class="panel" data-fold ${this._open ? "open" : ""}><summary><h3>Indstillinger</h3><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div class="fields">${fields}</div></details>` : ""}
      ${acts ? `<section class="panel"><h3>Handlinger</h3><div class="acts">${acts}</div></section>` : ""}`;
    this._paint(PREMIUM_STYLE, "", body);
    const fold = this.shadowRoot.querySelector("[data-fold]");
    if (fold) fold.ontoggle = () => { this._open = fold.open; };
    this.shadowRoot.querySelectorAll("[data-confirm]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.confirm;
        clearTimeout(this._askTimer);
        if (this._ask === id) {
          this._ask = undefined;
          this._hass?.callService("button", "press", { entity_id: id });
        } else {
          this._ask = id;
          this._askTimer = setTimeout(() => { this._ask = undefined; this._render(); }, 5000);
        }
        this._render();
      };
    });
    this._bind();
  }
  _renderNow() {
    if (!this.shadowRoot) return;
    if (this._config.layout === "premium") return this._renderPremium();
    const mower = this._e(this._config.mower);
    const state = mower?.state || "unknown";
    const battery = this._config.battery
      ? this._num(this._config.battery)
      : undefined;
    const errorState = this._config.error ? this._s(this._config.error) : undefined;
    const hasError =
      errorState && !["no_error", "unknown", "unavailable"].includes(errorState);
    const active = state === "mowing" || state === "returning";
    const offline = this._config.connectivity
      ? !this._on(this._config.connectivity)
      : false;
    const firmwareUpdate = this._config.firmware
      ? this._on(this._config.firmware)
      : false;
    const rainWet = this._config.rain_sensor
      ? this._on(this._config.rain_sensor)
      : false;
    const rainDelay = this._config.rain_delay_remaining
      ? this._num(this._config.rain_delay_remaining)
      : undefined;
    const supported = mower?.attributes?.supported_features || 0;
    const canStart = (supported & 1) === 1;
    const canPause = (supported & 2) === 2;
    const canDock = (supported & 4) === 4;
    const selectFields = [
      ["zone", "Zone"],
      ["auto_schedule_boost", "Boost"],
      ["auto_schedule_grass_type", "Græstype"],
      ["auto_schedule_soil_type", "Jordtype"],
    ]
      .map(([key, label]) => this._select(this._config[key], label))
      .filter(Boolean);
    const numberFields = [
      ["rain_delay", "Regnforsinkelse"],
      ["time_extension", "Tidsforlængelse"],
      ["torque", "Moment"],
      ["lawn_size", "Plænestørrelse"],
      ["lawn_perimeter", "Plæneomkreds"],
    ]
      .map(([key, label]) => this._numberField(this._config[key], label))
      .filter(Boolean);
    const buttons = [
      ["edge_cut", "Kantklip", "mdi:vector-polyline-edit"],
      ["reset_blade_runtime", "Nulstil knivtid", "mdi:restore"],
      ["reset_battery_cycles", "Nulstil batteri-cyklusser", "mdi:battery-sync"],
    ].filter(
      ([key]) => this._config[key] && this._s(this._config[key]) !== "unavailable",
    );
    const systemChips = [
      this._switchChip(this._config.firmware_auto_update, "Auto-firmware", "mdi:cloud-download"),
      this._switchChip(this._config.auto_schedule_irrigation, "Vanding-pause", "mdi:sprinkler"),
      this._switchChip(this._config.auto_schedule_exclude_nights, "Undgå nat", "mdi:weather-night"),
    ].filter(Boolean);
    const todayStats = [
      this._statItem(this._config.daily_progress, "Fremgang", (id) => `${this._fmt(this._num(id))}%`),
      this._statItem(this._config.next_schedule, "Næste skema", (id) => this._esc(this._s(id))),
      this._statItem(this._config.signal_strength, "Signal", (id) => `${this._fmt(this._num(id))} dBm`),
      this._statItem(this._config.last_update, "Opdateret", (id) => this._esc(this._s(id))),
    ].filter(Boolean);
    const batteryStats = [
      this._statItem(this._config.battery_temperature, "Temperatur", (id) => `${this._fmt(this._num(id), 1)}°`),
      this._statItem(this._config.battery_voltage, "Spænding", (id) => `${this._fmt(this._num(id), 1)} V`),
      this._statItem(this._config.battery_cycles_total, "Cyklusser total", (id) => this._fmt(this._num(id))),
      this._statItem(this._config.battery_cycles_since_reset, "Siden nulstil", (id) => this._fmt(this._num(id))),
    ].filter(Boolean);
    const lifetimeStats = [
      this._statItem(this._config.blade_runtime_total, "Knivtid total", (id) => `${this._fmt(this._hours(id), 0)} t`),
      this._statItem(this._config.mower_runtime_total, "Køretid total", (id) => `${this._fmt(this._hours(id), 0)} t`),
      this._statItem(this._config.distance_driven_total, "Kørt distance", (id) => `${this._fmt(this._km(id), 1)} km`),
      this._statItem(this._config.blade_runtime_since_reset, "Knivtid siden nulstil", (id) => `${this._fmt(this._hours(id), 0)} t`),
    ].filter(Boolean);
    const style = `
      :host{display:block;--accent:var(--dashboard-accent, var(--primary-color, #62b5ff));--good:var(--dashboard-success, var(--success-color, #54d9aa));--warn:var(--dashboard-warning, var(--warning-color, #ffbd59));--danger:var(--dashboard-danger, var(--error-color, #ff667a));--edge:var(--dashboard-border-neutral, var(--divider-color, rgba(127,145,165,.2)))}
      *{box-sizing:border-box}
      ha-card{position:relative;overflow:hidden;padding:16px;border-left:calc(var(--dashboard-left-accent-width, 0) * 4px) solid var(--accent);border-radius:18px;background:var(--ha-card-background,var(--card-background-color));color:var(--primary-text-color);box-shadow:var(--ha-card-box-shadow)}
      ha-card.has-error{border-left-color:var(--danger);animation:pulse-danger 1.8s ease-in-out infinite}
      @keyframes pulse-danger{0%,100%{box-shadow:var(--ha-card-box-shadow)}50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--danger) 22%,transparent),var(--ha-card-box-shadow)}}
      @media(prefers-reduced-motion:reduce){ha-card.has-error{animation:none}}
      .head{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .identity{display:flex;align-items:center;gap:10px;min-width:0}
      .icon{display:grid;place-items:center;width:40px;height:40px;flex:0 0 40px;border-radius:12px;background:color-mix(in srgb,var(--accent) 15%,transparent);color:var(--accent)}
      .icon ha-icon{--mdc-icon-size:24px}
      .identity strong{display:block;font-size:16px}
      .status{display:flex;align-items:center;gap:6px;color:var(--secondary-text-color);font-size:11px;font-weight:700}
      .status i{width:7px;height:7px;border-radius:50%;background:${hasError ? "var(--danger)" : active ? "var(--good)" : "var(--secondary-text-color)"};box-shadow:0 0 8px currentColor}
      .battery{text-align:right}
      .battery strong{font-size:20px}
      .battery span{display:block;color:var(--secondary-text-color);font-size:10px}
      .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
      .chip{display:flex;align-items:center;gap:5px;padding:5px 10px;border-radius:10px;font-size:10px;font-weight:700;border:0;font-family:inherit}
      .chip.error{background:color-mix(in srgb,var(--danger) 16%,transparent);color:var(--danger)}
      .chip.warn{background:color-mix(in srgb,var(--warn) 16%,transparent);color:var(--warn)}
      .chip.good{background:color-mix(in srgb,var(--good) 14%,transparent);color:var(--good)}
      .chip.neutral{background:color-mix(in srgb,var(--secondary-text-color) 10%,transparent);color:var(--secondary-text-color)}
      .chip.switch{cursor:pointer;background:color-mix(in srgb,var(--good) 12%,transparent);color:var(--good)}
      .chip.switch.off{background:color-mix(in srgb,var(--secondary-text-color) 10%,transparent);color:var(--secondary-text-color)}
      .chip ha-icon{--mdc-icon-size:14px}
      .section-title{margin:14px 0 8px;color:var(--secondary-text-color);font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.06em}
      .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
      .stat{padding:8px;border:1px solid color-mix(in srgb,var(--accent) 16%,transparent);border-left:calc(var(--dashboard-left-accent-width, 0) * 3px) solid var(--accent);border-radius:10px;background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 6%,transparent),transparent 55%);box-shadow:0 4px 12px rgba(0,0,0,.08);text-align:center}
      .stat span{display:block;color:var(--secondary-text-color);font-size:8px;text-transform:uppercase;font-weight:700}
      .stat b{display:block;margin-top:3px;font-size:12px}
      .fields{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
      .fields label{display:block;color:var(--secondary-text-color);font-size:9px;font-weight:700;margin-bottom:4px;text-transform:uppercase}
      .fields select,.fields input{width:100%;padding:7px;border:1px solid color-mix(in srgb,var(--accent) 16%,var(--edge));border-radius:8px;background:transparent;color:var(--primary-text-color)}
      .btn-row{display:flex;flex-wrap:wrap;gap:6px}
      .btn-row button{flex:1;min-width:110px;padding:9px 6px;border:1px solid color-mix(in srgb,var(--accent) 16%,var(--edge));border-radius:10px;background:transparent;color:var(--primary-text-color);font-size:10px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px}
      .btn-row button:hover{border-color:var(--accent)}
      .btn-row ha-icon{--mdc-icon-size:15px;color:var(--accent)}
      .controls{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:14px}
      .controls button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:9px 2px;border:1px solid color-mix(in srgb,var(--accent) 16%,var(--edge));border-radius:10px;background:transparent;color:var(--secondary-text-color);font-size:9px;font-weight:700;cursor:pointer}
      .controls button:hover{border-color:var(--accent);color:var(--primary-text-color)}
      .controls button.primary{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--primary-text-color)}
      .controls button:disabled{opacity:.35;cursor:default}
      .controls ha-icon{--mdc-icon-size:18px}
      @media(max-width:480px){.stats{grid-template-columns:repeat(2,1fr)}.fields{grid-template-columns:1fr}}
    `;
    const body = `
      <div class="head">
        <div class="identity">
          <span class="icon"><ha-icon icon="mdi:robot-mower"></ha-icon></span>
          <div>
            <strong>${this._esc(this._config.title)}</strong>
            <span class="status"><i></i>${this._esc(this._statusLabel(state))}</span>
          </div>
        </div>
        <div class="battery"><strong>${Number.isFinite(battery) ? this._esc(String(Math.round(battery))) : "—"}%</strong><span>Batteri</span></div>
      </div>
      <div class="chips">
        ${hasError ? `<span class="chip error"><ha-icon icon="mdi:alert-circle"></ha-icon>${this._esc(errorState)}</span>` : ""}
        ${this._config.charging && this._on(this._config.charging) ? `<span class="chip good"><ha-icon icon="mdi:battery-charging"></ha-icon>Oplader</span>` : ""}
        ${offline ? `<span class="chip warn"><ha-icon icon="mdi:wifi-off"></ha-icon>Offline</span>` : ""}
        ${firmwareUpdate ? `<span class="chip neutral"><ha-icon icon="mdi:update"></ha-icon>Firmware klar</span>` : ""}
        ${rainWet ? `<span class="chip warn"><ha-icon icon="mdi:weather-pouring"></ha-icon>Regn registreret</span>` : ""}
        ${Number.isFinite(rainDelay) && rainDelay > 0 ? `<span class="chip warn"><ha-icon icon="mdi:timer-sand"></ha-icon>Regnforsinkelse ${this._fmt(rainDelay)} min</span>` : ""}
        ${this._switchChip(this._config.lock, "Lås", "mdi:lock")}
        ${this._switchChip(this._config.acs, "ACS", "mdi:shield-alert")}
        ${this._switchChip(this._config.party_mode, "Partymode", "mdi:party-popper")}
        ${this._switchChip(this._config.auto_schedule, "Auto-skema", "mdi:calendar-sync")}
      </div>
      ${todayStats.length ? `<div class="section-title">I dag</div><div class="stats">${todayStats.join("")}</div>` : ""}
      ${batteryStats.length ? `<div class="section-title">Batteri</div><div class="stats">${batteryStats.join("")}</div>` : ""}
      ${lifetimeStats.length ? `<div class="section-title">Livstid</div><div class="stats">${lifetimeStats.join("")}</div>` : ""}
      ${selectFields.length ? `<div class="section-title">Indstillinger</div><div class="fields">${selectFields.join("")}</div>` : ""}
      ${numberFields.length ? `<div class="section-title">Justeringer</div><div class="fields">${numberFields.join("")}</div>` : ""}
      ${systemChips.length ? `<div class="section-title">System</div><div class="chips">${systemChips.join("")}</div>` : ""}
      ${
        buttons.length
          ? `<div class="section-title">Handlinger</div><div class="btn-row">${buttons.map(([key, label, icon]) => `<button data-press="${this._esc(this._config[key])}"><ha-icon icon="${icon}"></ha-icon>${label}</button>`).join("")}</div>`
          : ""
      }
      <div class="controls">
        <button data-action="start_mowing" ${canStart ? "" : "disabled"}><ha-icon icon="mdi:play"></ha-icon>Start</button>
        <button data-action="pause" ${canPause ? "" : "disabled"}><ha-icon icon="mdi:pause"></ha-icon>Pause</button>
        <button class="primary" data-action="dock" ${canDock ? "" : "disabled"}><ha-icon icon="mdi:home-import-outline"></ha-icon>Hjem</button>
      </div>
    `;
    this._paint(style, hasError ? "has-error" : "", body);
    this._bind();
  }
  _bind() {
    this.shadowRoot.querySelectorAll("[data-action]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (!btn.disabled) this._call(btn.dataset.action);
      }),
    );
    this.shadowRoot.querySelectorAll("[data-switch]").forEach((btn) =>
      btn.addEventListener("click", () =>
        this._hass?.callService("switch", "toggle", {
          entity_id: btn.dataset.switch,
        }),
      ),
    );
    this.shadowRoot.querySelectorAll("[data-select]").forEach((sel) =>
      sel.addEventListener("change", () =>
        this._hass?.callService("select", "select_option", {
          entity_id: sel.dataset.select,
          option: sel.value,
        }),
      ),
    );
    this.shadowRoot.querySelectorAll("[data-number]").forEach((input) =>
      input.addEventListener("change", () =>
        this._hass?.callService("number", "set_value", {
          entity_id: input.dataset.number,
          value: input.value,
        }),
      ),
    );
    this.shadowRoot.querySelectorAll("[data-press]").forEach((btn) =>
      btn.addEventListener("click", () =>
        this._hass?.callService("button", "press", {
          entity_id: btn.dataset.press,
        }),
      ),
    );
  }
}

if (!customElements.get("ha-lawn-mower-card"))
  customElements.define('ha-lawn-mower-card', withEntry(HALawnMowerCard, {}));
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-lawn-mower-card",
  name: "HA Lawn Mower Card",
  description: "Fuldt kort til robotplæneklipper: status, batteri, zoner og justeringer",
  preview: true,
});
console.info(
  `%c HA LAWN MOWER CARD %c v${VERSION} `,
  "color:white;background:#357fc4;font-weight:700",
  "color:#69c4ff;background:#161b22",
);
