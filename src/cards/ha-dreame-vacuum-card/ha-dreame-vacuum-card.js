/*
 * HA Dreame Vacuum Card (Claude AI, 2026-11-29): én side til en Dreame-robot fra integrationen dreame_vacuum
 * (Tasshack). Live-kort med rum man trykker på, start/pause/hjem, valgte rum, tilstande, station, slid med nulstilling
 * og statistik. Alle entiteter findes ud fra robottens navn (vacuum.<navn> → sensor.<navn>_battery_level …) og kan
 * overskrives i `entities:`.
 *
 * type: custom:ha-dreame-vacuum-card
 * vacuum: vacuum.min_robot          (påkrævet)
 * title: Min robot                  (valgfri, ellers robottens navn)
 * map: camera.min_robot_map         (valgfri)
 * room_names: { WC: Lille WC }      (valgfri: omdøb rum fra appen)
 * entities: { battery_level: sensor.x, … }  (valgfri: overskriv enkelte entiteter)
 */
import { keepScroll } from "../shared/keep-scroll.js";
import { calibrate, label, mapRooms } from "./geometry.js";

const VERSION = "0.1.0";
const RUNNING = new Set(["cleaning", "returning"]);
const MODES = [
  ["cleangenius", "CleanGenius"], ["cleangenius_mode", "CleanGenius-tilstand"], ["cleaning_mode", "Tilstand"],
  ["suction_level", "Sugestyrke"], ["mop_pad_humidity", "Fugtighed"], ["cleaning_route", "Rute"], ["mop_pressure", "Moppetryk"],
  ["water_temperature", "Vandtemperatur"], ["auto_empty_mode", "Auto-tømning"], ["drying_time", "Tørretid"],
];
const STATION = [
  ["self_wash_base_status", "Station", "mdi:home-roof"], ["clean_water_tank_status", "Rent vand", "mdi:water"],
  ["dirty_water_tank_status", "Spildevand", "mdi:water-off"], ["detergent_status", "Rengøringsmiddel", "mdi:bottle-tonic"],
  ["dust_bag_status", "Støvpose", "mdi:delete-variant"], ["low_water_warning", "Vandadvarsel", "mdi:water-alert"],
];
const STATION_ACTIONS = [
  ["self_clean", "Vask moppe", "mdi:water-sync"], ["manual_drying", "Tør nu", "mdi:weather-windy"],
  ["start_auto_empty", "Tøm støv", "mdi:delete-empty"], ["empty_water_tank", "Tøm vandtank", "mdi:water-minus"],
];
// [sensorkey, navn, nulstil-knap]
const PARTS = [
  ["main_brush", "Hovedbørste", "reset_main_brush"], ["side_brush", "Sidebørste", "reset_side_brush"], ["filter", "Filter", "reset_filter"],
  ["mop_pad", "Moppevalse", "reset_mop_pad"], ["sensor_dirty", "Sensorer", "reset_sensor"], ["wheel_dirty", "Hjul", "reset_wheel"],
  ["onboard_dirty_water_tank", "Robottens spildevand", "reset_onboard_dirty_water_tank"],
  ["water_outlet_filter_dirty", "Vandudløbsfilter", "reset_water_outlet_filter"],
];
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const OFF = new Set(["unavailable", "unknown", "", undefined, null]);

class HADreameVacuumCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = undefined;
    this._sig = "";
    this._mapSig = "";
    this._sel = new Set();
    this._confirm = "";
  }

  static getStubConfig() {
    return { vacuum: "vacuum.robot" };
  }

  setConfig(config) {
    if (!config?.vacuum || !String(config.vacuum).startsWith("vacuum.")) throw new Error("Kortet kræver vacuum: vacuum.<robot>");
    const prefix = config.prefix || String(config.vacuum).slice(7);
    this._config = { room_names: {}, entities: {}, ...config, prefix, map: config.map || `camera.${prefix}_map` };
    this._sig = "";
    this._mapSig = "";
    this._build();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._root) return;
    const ids = this._watched();
    const sig = ids.map((id) => hass.states[id]?.state ?? "-").join("|") + `|${[...this._sel].join(",")}|${this._confirm}`;
    if (sig !== this._sig) {
      this._sig = sig;
      keepScroll(this, () => this._update());
    }
    const cam = hass.states[this._config.map];
    const mapSig = `${cam?.state}|${cam?.attributes?.entity_picture}`;
    if (cam && mapSig !== this._mapSig) {
      this._mapSig = mapSig;
      this._loadMap(cam);
    }
  }

  getCardSize() {
    return 12;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  /* ---------- entiteter ---------- */

  _id(domain, key) {
    return this._config.entities[key] || `${domain}.${this._config.prefix}_${key}`;
  }
  _st(id) {
    return this._hass?.states?.[id];
  }
  _v(id) {
    return this._st(id)?.state;
  }
  _ok(id) {
    return !OFF.has(this._v(id));
  }
  _num(id) {
    const n = Number(this._v(id));
    return Number.isFinite(n) ? n : NaN;
  }
  _watched() {
    const s = (k) => this._id("sensor", k);
    return [
      this._config.vacuum, s("status"), s("battery_level"), s("current_room"), s("cleaning_progress"), s("cleaned_area"), s("cleaning_time"),
      s("error"), s("task_type"), s("drying_progress"), this._id("binary_sensor", "charging_state"),
      ...MODES.map(([k]) => this._id("select", k)), ...STATION.map(([k]) => s(k)), ...STATION_ACTIONS.map(([k]) => this._id("button", k)),
      ...PARTS.flatMap(([k, , r]) => [s(`${k}_left`), s(`${k}_time_left`), this._id("button", r)]),
      s("cleaning_count"), s("total_cleaned_area"), s("total_cleaning_time"), s("firmware_version"), this._config.map,
    ];
  }

  /* ---------- opbygning ---------- */

  _build() {
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>
<div class="shell">
  <section class="hero" data-r="hero"></section>
  <div class="grid">
    <section class="panel mapwrap">
      <div class="map" data-r="map"><img alt="Kort" data-r="img"><div class="layer" data-r="layer"></div><div class="nomap" data-r="nomap">Henter kort …</div></div>
      <div class="rooms" data-r="rooms"></div>
      <div class="actions" data-r="actions"></div>
    </section>
    <aside class="side">
      <section class="panel" data-r="modesP"><h3>Indstillinger</h3><div data-r="modes"></div></section>
      <section class="panel" data-r="stationP"><h3>Station</h3><div class="station" data-r="station"></div><div class="sacts" data-r="sacts"></div></section>
    </aside>
  </div>
  <section class="panel"><h3>Vedligehold</h3><div class="parts" data-r="parts"></div></section>
  <section class="panel stats" data-r="stats"></section>
</div>`;
    this._root = this.shadowRoot.querySelector(".shell");
    this._r = {};
    this.shadowRoot.querySelectorAll("[data-r]").forEach((el) => (this._r[el.dataset.r] = el));
    this._r.img.addEventListener("load", () => this._placeLayer());
    this._r.img.addEventListener("error", () => (this._r.nomap.textContent = "Kortet kunne ikke hentes"));
    this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
    this.shadowRoot.addEventListener("change", (ev) => {
      const sel = ev.target.closest?.("select[data-mode]");
      if (sel) this._call("select", "select_option", { entity_id: sel.dataset.mode, option: sel.value });
    });
    if (this._hass) this.hass = this._hass;
  }

  _update() {
    if (!this._hass || !this._r) return;
    this._renderHero();
    this._renderRooms();
    this._renderActions();
    this._renderModes();
    this._renderStation();
    this._renderParts();
    this._renderStats();
    this._placeLayer();
  }

  _roomName(raw) {
    return this._config.room_names[raw] || raw;
  }

  _renderHero() {
    const vac = this._st(this._config.vacuum);
    const s = (k) => this._id("sensor", k);
    const state = vac?.state;
    const status = this._ok(s("status")) ? this._v(s("status")) : state;
    const err = this._v(s("error"));
    const hasErr = state === "error" || (err && !["no_error", "none", "unknown", "unavailable"].includes(err));
    const bat = this._num(s("battery_level"));
    const charging = this._v(this._id("binary_sensor", "charging_state")) === "on";
    const running = RUNNING.has(state);
    const prog = this._num(s("cleaning_progress"));
    const room = this._ok(s("current_room")) ? this._roomName(this._v(s("current_room"))) : "";
    const task = this._ok(s("task_type")) ? label(this._v(s("task_type"))) : "";
    const name = this._config.title || vac?.attributes?.friendly_name || "Robot";
    const area = this._num(s("cleaned_area"));
    const time = this._num(s("cleaning_time"));
    const deg = Number.isFinite(bat) ? Math.round(bat * 3.6) : 0;
    this._r.hero.className = `hero ${running ? "run" : ""} ${hasErr ? "err" : ""}`;
    this._r.hero.innerHTML = `
      <div class="who"><span class="kicker">ROBOTSTØVSUGER</span><h2>${esc(name)}</h2>
        <div class="state"><i></i>${esc(hasErr ? `Fejl · ${label(err)}` : label(status))}${room && (running || state === "paused") ? ` · ${esc(room)}` : ""}</div>
        ${task && running ? `<small>${esc(task)}</small>` : ""}</div>
      <div class="kpis">
        ${running && Number.isFinite(prog) ? `<div class="kpi"><b>${prog} %</b><small>Fremskridt</small></div>` : ""}
        ${Number.isFinite(area) && (running || area > 0) ? `<div class="kpi"><b>${area} m²</b><small>Denne tur</small></div>` : ""}
        ${Number.isFinite(time) && (running || time > 0) ? `<div class="kpi"><b>${time} min</b><small>Tid</small></div>` : ""}
        <div class="bat" style="--deg:${deg}deg"><div><b>${Number.isFinite(bat) ? bat : "—"}<small>%</small></b><span>${charging ? "Lader" : "Batteri"}</span></div></div>
      </div>
      ${running && Number.isFinite(prog) ? `<div class="prog"><i style="width:${Math.max(0, Math.min(100, prog))}%"></i></div>` : ""}`;
  }

  _rooms() {
    return mapRooms(this._st(this._config.map)?.attributes?.rooms, this._config.room_names);
  }

  _renderRooms() {
    const rooms = this._rooms();
    for (const id of [...this._sel]) if (!rooms.some((r) => r.id === id)) this._sel.delete(id);
    const cur = this._v(this._id("sensor", "current_room"));
    const running = RUNNING.has(this._v(this._config.vacuum));
    this._r.rooms.innerHTML = rooms.length
      ? rooms.map((r) => `<button class="chip ${this._sel.has(r.id) ? "on" : ""} ${running && this._roomName(cur) === r.name ? "here" : ""}" data-room="${r.id}">${esc(r.name)}</button>`).join("")
      : `<span class="muted">Ingen rum på kortet endnu</span>`;
  }

  _renderActions() {
    const state = this._v(this._config.vacuum);
    const n = this._sel.size;
    const btn = (act, ic, txt, cls = "") => `<button class="act ${cls}" data-act="${act}"><ha-icon icon="${ic}"></ha-icon><span>${txt}</span></button>`;
    let html = "";
    if (state === "cleaning") html = btn("pause", "mdi:pause", "Pause") + btn("stop", "mdi:stop", "Stop") + btn("home", "mdi:home-import-outline", "Hjem");
    else if (state === "paused") html = btn("resume", "mdi:play", "Fortsæt", "pri") + btn("stop", "mdi:stop", "Stop") + btn("home", "mdi:home-import-outline", "Hjem");
    else if (state === "returning") html = btn("stop", "mdi:stop", "Stop");
    else
      html =
        (n ? btn("rooms", "mdi:play", `Gør ${n} ${n === 1 ? "rum" : "rum"} rent`, "pri") + btn("clear", "mdi:close", "Fravælg") : btn("start", "mdi:play", "Gør hele huset rent", "pri")) +
        (state !== "docked" && state !== "charging" ? btn("home", "mdi:home-import-outline", "Hjem") : "");
    this._r.actions.innerHTML = html;
  }

  _renderModes() {
    const rows = MODES.map(([k, title]) => [this._id("select", k), title]).filter(([id]) => this._ok(id));
    this._r.modesP.hidden = !rows.length;
    this._r.modes.innerHTML = rows
      .map(([id, title]) => {
        const st = this._st(id);
        const opts = (st.attributes.options || []).filter((o) => o !== "unavailable");
        if (opts.length <= 4)
          return `<div class="mode"><small>${esc(title)}</small><div class="seg">${opts
            .map((o) => `<button class="${o === st.state ? "on" : ""}" data-opt="${esc(o)}" data-sel="${esc(id)}">${esc(label(o))}</button>`)
            .join("")}</div></div>`;
        return `<div class="mode"><small>${esc(title)}</small><select data-mode="${esc(id)}">${opts
          .map((o) => `<option value="${esc(o)}" ${o === st.state ? "selected" : ""}>${esc(label(o))}</option>`)
          .join("")}</select></div>`;
      })
      .join("");
  }

  _renderStation() {
    const rows = STATION.map(([k, t, ic]) => [this._id("sensor", k), t, ic]).filter(([id]) => this._ok(id));
    const dry = this._num(this._id("sensor", "drying_progress"));
    const bad = (v) => ["not_installed", "low_water", "full", "error", "warning", "no_water"].some((w) => String(v).includes(w)) && v !== "no_warning";
    this._r.station.innerHTML =
      rows
        .map(([id, t, ic]) => {
          const v = this._v(id);
          return `<div class="srow ${bad(v) ? "bad" : ""}"><ha-icon icon="${ic}"></ha-icon><span>${esc(t)}</span><b>${esc(label(v))}</b></div>`;
        })
        .join("") + (Number.isFinite(dry) ? `<div class="srow"><ha-icon icon="mdi:weather-windy"></ha-icon><span>Tørring</span><b>${dry} %</b></div>` : "");
    const acts = STATION_ACTIONS.map(([k, t, ic]) => [this._id("button", k), t, ic]).filter(([id]) => this._ok(id));
    this._r.sacts.innerHTML = acts.map(([id, t, ic]) => `<button class="act sm" data-press="${esc(id)}"><ha-icon icon="${ic}"></ha-icon><span>${esc(t)}</span></button>`).join("");
    this._r.stationP.hidden = !rows.length && !acts.length;
  }

  _renderParts() {
    this._r.parts.innerHTML = PARTS.map(([k, t, r]) => {
      const pct = this._num(this._id("sensor", `${k}_left`));
      if (!Number.isFinite(pct)) return "";
      const hrs = this._num(this._id("sensor", `${k}_time_left`));
      const reset = this._id("button", r);
      const tone = pct <= 10 ? "bad" : pct <= 25 ? "warn" : "";
      const canReset = this._ok(reset) || this._v(reset) === "unknown";
      const asking = this._confirm === reset;
      return `<div class="part ${tone}"><div class="ph"><span>${esc(t)}</span><b>${pct} %</b></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>
        <div class="pf"><small>${Number.isFinite(hrs) ? `${Math.round(hrs)} t tilbage` : ""}</small>${
          this._st(reset) ? `<button class="reset ${asking ? "ask" : ""}" data-reset="${esc(reset)}" ${canReset ? "" : "disabled"}>${asking ? "Tryk igen for at nulstille" : "Nulstil"}</button>` : ""
        }</div></div>`;
    }).join("");
  }

  _renderStats() {
    const s = (k) => this._id("sensor", k);
    const count = this._num(s("cleaning_count"));
    const area = this._num(s("total_cleaned_area"));
    const time = this._num(s("total_cleaning_time"));
    const fw = this._v(s("firmware_version"));
    const t = Number.isFinite(time) ? (time >= 120 ? `${Math.round(time / 60)} t` : `${time} min`) : "—";
    this._r.stats.innerHTML = `
      <div><b>${Number.isFinite(count) ? count : "—"}</b><small>Ture i alt</small></div>
      <div><b>${Number.isFinite(area) ? `${area} m²` : "—"}</b><small>Gjort rent i alt</small></div>
      <div><b>${t}</b><small>Tid i alt</small></div>
      <div><b>${esc(OFF.has(fw) ? "—" : fw)}</b><small>Firmware</small></div>`;
  }

  /* ---------- kort ---------- */

  _loadMap(cam) {
    const pic = cam.attributes?.entity_picture;
    if (!pic || !this._r) return;
    const url = this._hass?.hassUrl ? this._hass.hassUrl(pic) : pic;
    const next = `${url}${url.includes("?") ? "&" : "?"}t=${encodeURIComponent(cam.state)}`;
    // Hent i baggrunden og skift først, når billedet er klar, så kortet ikke blinker.
    const img = new Image();
    img.onload = () => {
      this._r.img.src = next;
      this._r.nomap.hidden = true;
    };
    img.onerror = () => {
      if (!this._r.img.src) this._r.nomap.textContent = "Kortet kunne ikke hentes";
    };
    img.src = next;
  }

  _placeLayer() {
    const img = this._r?.img;
    const cam = this._st(this._config.map);
    if (!img?.naturalWidth || !cam) return;
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    this._r.map.style.aspectRatio = `${W} / ${H}`;
    const f = calibrate(cam.attributes.calibration_points);
    if (!f) {
      this._r.layer.innerHTML = "";
      return;
    }
    const pos = (x, y) => {
      const p = f(x, y);
      return `left:${((p.x / W) * 100).toFixed(2)}%;top:${((p.y / H) * 100).toFixed(2)}%`;
    };
    const rooms = this._rooms().filter((r) => Number.isFinite(r.x) && Number.isFinite(r.y));
    const vp = cam.attributes.vacuum_position;
    const cp = cam.attributes.charger_position;
    this._r.layer.innerHTML =
      rooms.map((r) => `<button class="pin ${this._sel.has(r.id) ? "on" : ""}" data-room="${r.id}" style="${pos(r.x, r.y)}" aria-label="${esc(r.name)}" title="${esc(r.name)}"><span>${esc(r.name)}</span></button>`).join("") +
      (cp && Number.isFinite(cp.x) ? `<span class="dock" style="${pos(cp.x, cp.y)}"><ha-icon icon="mdi:home-lightning-bolt"></ha-icon></span>` : "") +
      (vp && Number.isFinite(vp.x) ? `<span class="bot ${RUNNING.has(this._v(this._config.vacuum)) ? "run" : ""}" style="${pos(vp.x, vp.y)}"></span>` : "");
  }

  /* ---------- handlinger ---------- */

  _call(domain, service, data) {
    return this._hass?.callService(domain, service, data).catch((e) => console.warn("Dreame-kort:", e?.message || e));
  }

  _click(ev) {
    const t = ev.target;
    const room = t.closest?.("[data-room]");
    if (room) {
      const id = Number(room.dataset.room);
      if (this._sel.has(id)) this._sel.delete(id);
      else this._sel.add(id);
      this._sig = "";
      if (this._hass) this.hass = this._hass;
      return;
    }
    const opt = t.closest?.("[data-opt]");
    if (opt) return this._call("select", "select_option", { entity_id: opt.dataset.sel, option: opt.dataset.opt });
    const press = t.closest?.("[data-press]");
    if (press) return this._call("button", "press", { entity_id: press.dataset.press });
    const reset = t.closest?.("[data-reset]");
    if (reset) {
      const id = reset.dataset.reset;
      if (this._confirm === id) {
        this._confirm = "";
        this._call("button", "press", { entity_id: id });
      } else {
        this._confirm = id;
        clearTimeout(this._confirmT);
        this._confirmT = setTimeout(() => {
          this._confirm = "";
          this._sig = "";
          if (this._hass) this.hass = this._hass;
        }, 4000);
      }
      this._sig = "";
      if (this._hass) this.hass = this._hass;
      return;
    }
    const act = t.closest?.("[data-act]")?.dataset.act;
    if (!act) return;
    const v = { entity_id: this._config.vacuum };
    if (act === "start" || act === "resume") this._call("vacuum", "start", v);
    else if (act === "pause") this._call("vacuum", "pause", v);
    else if (act === "stop") this._call("vacuum", "stop", v);
    else if (act === "home") this._call("vacuum", "return_to_base", v);
    else if (act === "rooms" && this._sel.size) {
      this._call("dreame_vacuum", "vacuum_clean_segment", { ...v, segments: [...this._sel] });
      this._sel.clear();
    } else if (act === "clear") this._sel.clear();
    this._sig = "";
    if (this._hass) this.hass = this._hass;
  }
}

const STYLE = `
:host{display:block;--accent:var(--dashboard-accent,var(--primary-color,#19b9ff));--good:var(--dashboard-success,var(--success-color,#24df8b));--warn:var(--dashboard-warning,var(--warning-color,#ffbd59));--danger:var(--dashboard-danger,var(--error-color,#ff5275));--edge:var(--dashboard-border-neutral,var(--divider-color,rgba(255,255,255,.13)));--tile:linear-gradient(155deg,rgba(255,255,255,.09),rgba(255,255,255,.02) 45%,rgba(0,0,0,.14));color:var(--primary-text-color);container-type:inline-size}
*{box-sizing:border-box}button{font:inherit;color:inherit;cursor:pointer}
.shell{display:flex;flex-direction:column;gap:12px}
.panel{padding:14px;border:1px solid var(--edge);border-radius:20px;background:var(--tile);box-shadow:inset 0 1px 0 rgba(255,255,255,.08)}
.panel h3{margin:0 0 10px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--secondary-text-color);font-weight:800}
.panel[hidden]{display:none}
.hero{position:relative;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:16px 18px;border-radius:22px;border:1px solid color-mix(in srgb,var(--accent) 22%,var(--edge));background:radial-gradient(120% 140% at 0% 0%,color-mix(in srgb,var(--accent) 18%,transparent),transparent 60%),var(--tile);overflow:hidden}
.hero.err{border-color:color-mix(in srgb,var(--danger) 55%,transparent);background:radial-gradient(120% 140% at 0% 0%,color-mix(in srgb,var(--danger) 22%,transparent),transparent 60%),var(--tile)}
.kicker{font-size:10px;font-weight:850;letter-spacing:.16em;color:var(--accent)}
.hero h2{margin:3px 0 4px;font-size:clamp(22px,3.4vw,32px);line-height:1.1}
.state{display:flex;align-items:center;gap:8px;font-weight:650;font-size:14px}
.state i{width:9px;height:9px;border-radius:50%;background:var(--secondary-text-color)}
.hero.run .state i{background:var(--good);box-shadow:0 0 10px var(--good);animation:pulse 1.8s ease-in-out infinite}
.hero.err .state i{background:var(--danger)}
.who small{display:block;margin-top:3px;color:var(--secondary-text-color);font-size:12px}
.kpis{display:flex;align-items:center;gap:10px}
.kpi{padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid var(--edge);text-align:center}
.kpi b{display:block;font-size:17px}.kpi small{font-size:10.5px;color:var(--secondary-text-color)}
.bat{width:74px;height:74px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--good) var(--deg),rgba(255,255,255,.09) 0)}
.bat>div{width:60px;height:60px;border-radius:50%;display:grid;place-items:center;align-content:center;background:var(--ha-card-background,var(--card-background-color,#111))}
.bat b{font-size:18px;line-height:1}.bat b small{font-size:11px}.bat span{font-size:9.5px;color:var(--secondary-text-color)}
.prog{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.06)}.prog i{display:block;height:100%;background:var(--good);box-shadow:0 0 10px var(--good)}
.grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:12px;align-items:start}
.side{display:flex;flex-direction:column;gap:12px}
.map{position:relative;width:100%;max-height:560px;border-radius:14px;overflow:hidden;background:rgba(0,0,0,.18)}
.map img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
.map img:not([src]){display:none}
.layer{position:absolute;inset:0}
.nomap{position:absolute;inset:0;display:grid;place-items:center;color:var(--secondary-text-color);font-size:13px;min-height:200px}
.nomap[hidden]{display:none}
/* Kortbilledet har selv rumnavnene: trykfeltet er usynligt (stort mål), og først et valgt rum får et navneskilt */
.pin{position:absolute;width:56px;height:56px;margin:-28px 0 0 -28px;padding:0;border:0;border-radius:50%;background:transparent;display:grid;place-items:center;transition:background .15s}
.pin span{display:none}
.pin:hover{background:color-mix(in srgb,var(--accent) 18%,transparent);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--accent) 55%,transparent)}
.pin.on{width:auto;height:auto;margin:0;transform:translate(-50%,-50%);padding:5px 11px;border-radius:999px;background:var(--accent);color:#04121d;font-size:12px;font-weight:800;white-space:nowrap;box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 35%,transparent),0 6px 16px rgba(0,0,0,.45);z-index:2}
.pin.on span{display:inline}
.bot{position:absolute;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:#fff;border:3px solid var(--accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 30%,transparent)}
.bot.run{animation:pulse 1.6s ease-in-out infinite}
.dock{position:absolute;transform:translate(-50%,-50%);color:var(--good)}.dock ha-icon{--mdc-icon-size:20px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
.rooms{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.chip{padding:7px 12px;border-radius:999px;border:1px solid var(--edge);background:rgba(255,255,255,.05);font-size:12.5px;font-weight:650}
.chip.on{background:color-mix(in srgb,var(--accent) 24%,transparent);border-color:var(--accent)}
.chip.here{box-shadow:inset 0 0 0 1px var(--good)}
.muted{color:var(--secondary-text-color);font-size:12.5px}
.actions,.sacts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.act{display:inline-flex;align-items:center;gap:7px;padding:10px 16px;border-radius:14px;border:1px solid var(--edge);background:rgba(255,255,255,.06);font-weight:700;font-size:13.5px}
.act ha-icon{--mdc-icon-size:19px}
.act.pri{background:var(--accent);border-color:var(--accent);color:#04121d;box-shadow:0 8px 20px color-mix(in srgb,var(--accent) 30%,transparent)}
.act.sm{padding:8px 12px;font-size:12.5px}
.act:hover{filter:brightness(1.08)}.act:active{transform:translateY(1px)}
.mode{margin-bottom:10px}.mode small{display:block;margin-bottom:5px;color:var(--secondary-text-color);font-size:11.5px;font-weight:650}
.seg{display:flex;flex-wrap:wrap;gap:4px;padding:3px;border-radius:12px;background:rgba(0,0,0,.18);border:1px solid var(--edge)}
.seg button{flex:1;padding:6px 8px;border:0;border-radius:9px;background:none;font-size:12px;font-weight:650;color:var(--secondary-text-color)}
.seg button.on{background:color-mix(in srgb,var(--accent) 26%,transparent);color:var(--primary-text-color)}
select{width:100%;padding:8px 10px;border-radius:10px;border:1px solid var(--edge);background:rgba(0,0,0,.2);color:inherit;font:inherit}
.station{display:flex;flex-direction:column;gap:6px}
.srow{display:grid;grid-template-columns:22px 1fr auto;align-items:center;gap:8px;font-size:13px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.035)}
.srow ha-icon{--mdc-icon-size:18px;color:var(--accent)}.srow b{font-weight:700}
.srow.bad{background:color-mix(in srgb,var(--danger) 14%,transparent)}.srow.bad ha-icon,.srow.bad b{color:var(--danger)}
.parts{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}
.part{padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid var(--edge)}
.ph{display:flex;justify-content:space-between;font-size:13px}.ph b{font-weight:800}
.bar{height:6px;margin:7px 0;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden}.bar i{display:block;height:100%;background:var(--good);border-radius:6px}
.part.warn .bar i{background:var(--warn)}.part.bad .bar i{background:var(--danger)}.part.bad .ph b{color:var(--danger)}
.pf{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:24px}.pf small{color:var(--secondary-text-color);font-size:11px}
.reset{padding:4px 9px;border-radius:8px;border:1px solid var(--edge);background:none;font-size:11px;font-weight:650;color:var(--secondary-text-color)}
.reset.ask{border-color:var(--warn);color:var(--warn)}.reset:disabled{opacity:.4;cursor:default}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;text-align:center}
.stats b{display:block;font-size:18px}.stats small{font-size:11px;color:var(--secondary-text-color)}
@keyframes pulse{50%{opacity:.55}}
@container (max-width:760px){.grid{grid-template-columns:1fr}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.kpi{display:none}}
@container (max-width:420px){.hero{padding:14px}.parts{grid-template-columns:1fr 1fr}.act{padding:9px 12px}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

if (!customElements.get("ha-dreame-vacuum-card")) customElements.define("ha-dreame-vacuum-card", HADreameVacuumCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-dreame-vacuum-card", name: "HA Dreame Vacuum Card", description: "Dreame-robot: live-kort med rum, start, tilstande, station og slid", preview: false });
console.info(`%c HA DREAME VACUUM %c v${VERSION} `, "color:white;background:#187cb0;font-weight:700", "color:#57d4ff;background:#111827");

export { HADreameVacuumCard, VERSION };
