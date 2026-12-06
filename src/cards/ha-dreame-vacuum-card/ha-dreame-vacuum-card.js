/*
 * HA Dreame Vacuum Card 2.0 (Claude AI, 2026-11-29; bruger: "et helt nyt kort … kanon flot og eksklusivt design, der er
 * intuitivt"). Kortet over hjemmet er scenen: navn, status og batteri svæver i glas ovenpå, og én stor knap nederst gør
 * rent – hele huset eller de rum, man har trykket på. Under scenen: faner for Rengør (rum + tilstande som store
 * billedknapper og trin), Station (tanke, tørring, handlinger), Vedligehold (cirkelmålere med nulstilling) og Statistik.
 *
 * type: custom:ha-dreame-vacuum-card
 * vacuum: vacuum.min_robot          (påkrævet; integrationen dreame_vacuum)
 * title: Min robot                  (valgfri)
 * map: camera.min_robot_map         (valgfri)
 * room_names: { WC: Lille WC }      (valgfri: omdøb rum fra appen)
 * entities: { battery_level: sensor.x, … }  (valgfri: overskriv enkelte entiteter)
 * layout: studio                   (valgfri: kort og rum til venstre, valg og station til højre, slid-ringe nederst; farver fra HA-temaet)
 *   presets: [{ name: Efter aftensmad, icon: mdi:silverware-fork-knife, rooms: [Køkken, Spisestuen] }, { name: Alt, all: true }]
 *   power / energy_today / energy_month / plug / power_label   (valgfri: stikkontakten robotten sidder i)
 *   hide_battery: true             (når batteriet allerede står i robotcentrets top)
 *   Slid-ringene nulstilles med to tryk: første tryk starter en 5 sek. nedtælling, andet tryk inden for de 5 sek. nulstiller.
 */
import { keepScroll } from "../shared/keep-scroll.js";
import { calibrate, label, mapRooms } from "./geometry.js";
import { ROBOT_HERO_STYLE, batteryRing, robotHero, wearRows } from "../shared/robot-hero.js";
import { withEntry } from "../../shared/entry-auto.js"; // entry animation on every view entry (Claude AI, 2026-12-05)
import { CONFIRM_MS, presetRoomIds, studioMethods } from "./studio.js";

const VERSION = "0.5.0";
const RUNNING = new Set(["cleaning", "returning"]);
const OFF = new Set(["unavailable", "unknown", "", undefined, null]);
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Store billedknapper for "hvad skal den gøre"
const TILE_ICONS = {
  sweeping: "mdi:robot-vacuum", mopping: "mdi:water-outline", sweeping_and_mopping: "mdi:robot-vacuum-variant", mopping_after_sweeping: "mdi:swap-horizontal",
  off: "mdi:tune-variant", routine_cleaning: "mdi:auto-fix", deep_cleaning: "mdi:shimmer",
};
// Trin (lav → høj) tegnes som stigende søjler/dråber
const STEPS = [
  ["suction_level", "Sugestyrke", "bars"], ["mop_pad_humidity", "Fugtighed", "drops"], ["cleaning_route", "Rute", "bars"],
  ["water_temperature", "Vandtemperatur", "bars"], ["mop_pressure", "Moppetryk", "bars"],
];
const MORE = [["carpet_cleaning", "Tæpper"], ["auto_empty_mode", "Auto-tømning"], ["drying_time", "Tørretid"], ["washing_mode", "Moppevask"], ["self_clean_frequency", "Vask moppen"], ["mop_extend_frequency", "Mop i kanter"]];
const TANKS = [
  ["clean_water_tank_status", "Rent vand", "mdi:water", "#4fb3ff"], ["dirty_water_tank_status", "Spildevand", "mdi:water-opacity", "#b08a5a"],
  ["detergent_status", "Rengøringsmiddel", "mdi:bottle-tonic-outline", "#7be0c3"], ["dust_bag_status", "Støvpose", "mdi:delete-variant", "#c9b6ff"],
];
const STATION_ACTIONS = [
  ["self_clean", "Vask moppen", "mdi:water-sync"], ["manual_drying", "Tør nu", "mdi:weather-windy"],
  ["start_auto_empty", "Tøm støv", "mdi:delete-empty"], ["empty_water_tank", "Tøm vandtank", "mdi:water-minus"], ["water_tank_draining", "Tøm vandtank", "mdi:water-minus"],
];
const PARTS = [
  ["main_brush", "Hovedbørste", "reset_main_brush", "mdi:rotate-3d-variant"], ["side_brush", "Sidebørste", "reset_side_brush", "mdi:fan"],
  ["filter", "Filter", "reset_filter", "mdi:air-filter"], ["mop_pad", "Moppe", "reset_mop_pad", "mdi:water-outline"],
  ["sensor_dirty", "Sensorer", "reset_sensor", "mdi:eye-outline"], ["wheel_dirty", "Hjul", "reset_wheel", "mdi:tire"],
  ["onboard_dirty_water_tank", "Spildevand i robot", "reset_onboard_dirty_water_tank", "mdi:cup-water"],
  ["water_outlet_filter_dirty", "Vandfilter", "reset_water_outlet_filter", "mdi:filter-outline"],
];
const TABS = [["clean", "Rengør", "mdi:broom"], ["station", "Station", "mdi:home-roof"], ["care", "Vedligehold", "mdi:wrench-outline"], ["stats", "Statistik", "mdi:chart-box-outline"]];

class HADreameVacuumCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._sel = new Set();
    this._tab = "clean";
    this._confirm = "";
    this._sig = "";
    this._mapSig = "";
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
    this.toggleAttribute("premium", config.layout === "premium");
    this.toggleAttribute("studio", config.layout === "studio");
    this._build();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._r) return;
    const sig = this._watched().map((id) => hass.states[id]?.state ?? "-").join("|") + `|${[...this._sel]}|${this._tab}|${this._confirm}|${this._done || ""}|${hass.themes?.darkMode ? 1 : 0}`;
    if (sig !== this._sig) {
      this._sig = sig;
      keepScroll(this, () => this._update());
    }
    const cam = hass.states[this._config.map];
    const mapSig = `${cam?.state}|${cam?.attributes?.entity_picture}`;
    if (cam && mapSig !== this._mapSig) {
      this._mapSig = mapSig;
      this._loadMap(cam);
      this._renderLayer();
    }
  }

  getCardSize() {
    return 14;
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
  _s(k) {
    return this._id("sensor", k);
  }
  _watched() {
    const s = (k) => this._s(k);
    return [
      this._config.vacuum, s("status"), s("battery_level"), s("current_room"), s("cleaning_progress"), s("cleaned_area"), s("cleaning_time"),
      s("error"), s("task_type"), s("drying_progress"), s("self_wash_base_status"), s("low_water_warning"), this._id("binary_sensor", "charging_state"),
      ...["cleaning_mode", "cleangenius", "cleangenius_mode"].map((k) => this._id("select", k)),
      ...[...STEPS, ...MORE].map(([k]) => this._id("select", k)), ...TANKS.map(([k]) => s(k)), ...STATION_ACTIONS.map(([k]) => this._id("button", k)),
      ...PARTS.flatMap(([k, , r]) => [s(`${k}_left`), s(`${k}_time_left`), this._id("button", r)]),
      s("cleaning_count"), s("total_cleaned_area"), s("total_cleaning_time"), s("firmware_version"), s("first_cleaning_date"), s("cleaning_history"),
      ...[this._config.power, this._config.energy_today, this._config.energy_month, this._config.plug].filter(Boolean),
    ];
  }
  _roomName(raw) {
    return this._config.room_names[raw] || raw;
  }
  _rooms() {
    return mapRooms(this._st(this._config.map)?.attributes?.rooms, this._config.room_names);
  }

  /* ---------- opbygning ---------- */

  _build() {
    if (this._studio()) this._buildStudio();
    else this.shadowRoot.innerHTML = `<style>${STYLE}${this._premium() ? ROBOT_HERO_STYLE : ""}</style>
<div class="card">
  ${this._premium() ? `<section data-r="hero"></section>` : ""}
  <section class="stage" data-r="stage">
    <div class="glow"></div>
    <div class="map" data-r="map"><img alt="" data-r="img"><div class="layer" data-r="layer"></div></div>
    <div class="loading" data-r="loading"><span></span>Henter kortet …</div>
    <header class="top" data-r="top"></header>
    <div class="dockbar" data-r="dockbar"></div>
    <div class="progress" data-r="progress"><i></i></div>
  </section>
  <nav class="tabs" data-r="tabs"></nav>
  <section class="pane" data-r="pane"></section>
</div>`;
    this._r = {};
    this.shadowRoot.querySelectorAll("[data-r]").forEach((el) => (this._r[el.dataset.r] = el));
    this._r.img.addEventListener("load", () => {
      this._r.loading.hidden = true;
      this._renderLayer();
    });
    this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
    this.shadowRoot.addEventListener("change", (ev) => {
      const sel = ev.target.closest?.("select[data-mode]");
      if (sel) this._call("select", "select_option", { entity_id: sel.dataset.mode, option: sel.value });
    });
    if (this._hass) this.hass = this._hass;
  }

  _update() {
    if (!this._hass || !this._r) return;
    if (this._studio()) return this._renderStudio();
    this._renderHero();
    this._renderTop();
    this._renderDock();
    this._renderLayer();
    this._renderTabs();
    this._renderPane();
  }

  _state() {
    const vac = this._st(this._config.vacuum);
    const state = vac?.state;
    const err = this._v(this._s("error"));
    const hasErr = state === "error" || (err && !["no_error", "none", "unknown", "unavailable"].includes(err));
    return { vac, state, err, hasErr, running: RUNNING.has(state), paused: state === "paused" };
  }

  _premium() { return this._config.layout === "premium"; }

  /** layout: "premium": the state above the map, as on the energy pages (Claude AI, 2026-12-02). */
  _renderHero() {
    if (!this._r.hero) return;
    const { vac, state, err, hasErr, running, paused } = this._state();
    const status = this._ok(this._s("status")) ? this._v(this._s("status")) : state;
    const busy = running || paused;
    const room = this._ok(this._s("current_room")) ? this._roomName(this._v(this._s("current_room"))) : "";
    const bat = this._num(this._s("battery_level"));
    const charging = this._v(this._id("binary_sensor", "charging_state")) === "on";
    const area = this._num(this._s("cleaned_area")), time = this._num(this._s("cleaning_time")), prog = this._num(this._s("cleaning_progress"));
    const base = this._ok(this._s("self_wash_base_status")) ? this._v(this._s("self_wash_base_status")) : "";
    const dry = this._num(this._s("drying_progress"));
    const worst = PARTS.map(([k, t]) => [t, this._num(this._s(`${k}_left`))]).filter(([, n]) => Number.isFinite(n)).sort((a, b) => a[1] - b[1])[0];
    const last = new Date(this._v(this._s("cleaning_history")));
    const bad = this._attention();
    const docked = ["docked", "charging"].includes(state);
    const big = hasErr ? label(err) : busy ? label(status) : docked ? (bat >= 100 ? "Klar" : "Lader") : label(status);
    const sub = hasErr ? "Se til robotten, og prøv igen." : running ? (room ? `Arbejder i ${room}` : "Arbejder") : paused ? (room ? `Holder pause i ${room}` : "Holder pause")
      : docked ? `Står i stationen${base === "drying" ? ", mens moppen tørres" : ""}` : room ? `Står i ${room}` : "";
    const when = Number.isNaN(last.getTime()) ? "" : `${last.toLocaleDateString("da-DK", { weekday: "short", day: "numeric", month: "short" })} ${last.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" })}`;
    const size = [Number.isFinite(area) ? `${area} m²` : "", Number.isFinite(time) ? `${time} min` : ""].filter(Boolean).join(" · ");
    this._r.hero.innerHTML = robotHero({
      eyebrow: this._config.title || vac?.attributes?.friendly_name || "Robot", icon: "mdi:robot-vacuum", tone: hasErr ? "bad" : running ? "live" : paused ? "warn" : docked ? "ok" : "live", big, sub,
      ring: batteryRing(bat, { charging, icon: "mdi:robot-vacuum" }),
      stats: [
        busy ? ["Denne tur", size || "—", Number.isFinite(prog) ? `${prog} % færdig` : ""] : ["Seneste tur", when, size],
        base && ["Stationen", label(base), Number.isFinite(dry) && base === "drying" ? `${dry} % tør` : bad.station ? "Skal ses efter" : "Alt i orden", bad.station ? "warn" : ""],
        worst && ["Mest slidt", worst[0], `${worst[1]} % tilbage`, worst[1] <= 10 ? "bad" : worst[1] <= 25 ? "warn" : ""],
      ].filter(Boolean),
    });
  }

  _renderTop() {
    const { vac, state, err, hasErr, running, paused } = this._state();
    const status = this._ok(this._s("status")) ? this._v(this._s("status")) : state;
    const room = this._ok(this._s("current_room")) ? this._roomName(this._v(this._s("current_room"))) : "";
    const bat = this._num(this._s("battery_level"));
    const charging = this._v(this._id("binary_sensor", "charging_state")) === "on";
    const prog = this._num(this._s("cleaning_progress"));
    const area = this._num(this._s("cleaned_area"));
    const time = this._num(this._s("cleaning_time"));
    const name = this._config.title || vac?.attributes?.friendly_name || "Robot";
    const tone = hasErr ? "err" : running ? "run" : paused ? "pause" : charging ? "charge" : "idle";
    const deg = Number.isFinite(bat) ? Math.round(bat * 3.6) : 0;
    const batCol = bat <= 15 ? "var(--danger)" : bat <= 35 ? "var(--warn)" : "var(--good)";
    this._r.stage.dataset.tone = tone;
    this._r.top.innerHTML = `
      <div class="id">
        <h2>${esc(name)}</h2>
        <div class="pill ${tone}"><i></i><span>${esc(hasErr ? label(err) : label(status))}</span>${room && (running || paused) ? `<b>${esc(room)}</b>` : ""}</div>
      </div>
      <div class="meta">
        ${(running || paused) && Number.isFinite(area) ? `<div class="glass mini"><b>${area}</b><small>m²</small></div>` : ""}
        ${(running || paused) && Number.isFinite(time) ? `<div class="glass mini"><b>${time}</b><small>min</small></div>` : ""}
        <div class="ring" style="--deg:${deg}deg;--c:${batCol}" title="Batteri"><div><b>${Number.isFinite(bat) ? bat : "—"}</b><small>${charging ? '<ha-icon icon="mdi:lightning-bolt"></ha-icon>' : "%"}</small></div></div>
      </div>`;
    const showProg = (running || paused) && Number.isFinite(prog);
    this._r.progress.hidden = !showProg;
    if (showProg) this._r.progress.firstElementChild.style.width = `${Math.max(0, Math.min(100, prog))}%`;
  }

  _renderDock() {
    const { state, running, paused } = this._state();
    const n = this._sel.size;
    const side = (act, ic, title) => `<button class="side" data-act="${act}" title="${title}" aria-label="${title}"><ha-icon icon="${ic}"></ha-icon></button>`;
    let main;
    let left = "";
    let right = "";
    if (state === "cleaning") {
      main = `<button class="go pause" data-act="pause"><ha-icon icon="mdi:pause"></ha-icon><span>Pause</span></button>`;
      left = side("stop", "mdi:stop", "Stop");
      right = side("home", "mdi:home-import-outline", "Kør hjem");
    } else if (paused) {
      main = `<button class="go" data-act="resume"><ha-icon icon="mdi:play"></ha-icon><span>Fortsæt</span></button>`;
      left = side("stop", "mdi:stop", "Stop");
      right = side("home", "mdi:home-import-outline", "Kør hjem");
    } else if (state === "returning") {
      main = `<button class="go ghost" data-act="stop"><ha-icon icon="mdi:stop"></ha-icon><span>Stop – kører hjem</span></button>`;
    } else {
      main = n
        ? `<button class="go" data-act="rooms"><ha-icon icon="mdi:play"></ha-icon><span>Gør ${n} rum rent</span></button>`
        : `<button class="go" data-act="start"><ha-icon icon="mdi:play"></ha-icon><span>Gør hele hjemmet rent</span></button>`;
      left = n ? side("clear", "mdi:close", "Fravælg rum") : side("pickall", "mdi:checkbox-multiple-marked-outline", "Vælg alle rum");
      right = !["docked", "charging"].includes(state) ? side("home", "mdi:home-import-outline", "Kør hjem") : side("locate", "mdi:map-marker-radius", "Find robotten");
    }
    const hint = running || paused ? "" : n ? [...this._sel].map((id) => this._rooms().find((r) => r.id === id)?.name).filter(Boolean).join(" · ") : "Tryk på rum på kortet for at vælge";
    this._r.dockbar.innerHTML = `<div class="hint">${esc(hint)}</div><div class="dock glass">${left}${main}${right}</div>`;
  }

  /* ---------- kort ---------- */

  _loadMap(cam) {
    const pic = cam.attributes?.entity_picture;
    if (!pic || !this._r) return;
    const url = this._hass?.hassUrl ? this._hass.hassUrl(pic) : pic;
    const next = `${url}${url.includes("?") ? "&" : "?"}t=${encodeURIComponent(cam.state)}`;
    const img = new Image();
    img.onload = () => (this._r.img.src = next); // skift først når billedet er klar – ingen blink
    img.onerror = () => {
      if (!this._r.img.src) this._r.loading.lastChild.textContent = "Kortet kunne ikke hentes";
    };
    img.src = next;
  }

  _renderLayer() {
    if (this._studio()) return this._renderLayerStudio();
    const img = this._r?.img;
    const cam = this._st(this._config.map);
    if (!img?.naturalWidth || !cam) return;
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    this._r.map.style.aspectRatio = `${W} / ${H}`;
    this._r.map.style.setProperty("--ratio", String(W / H)); // boksen = billedets form, så rummenes trykfelter rammer præcist
    const f = calibrate(cam.attributes.calibration_points);
    if (!f) return void (this._r.layer.innerHTML = "");
    const at = (x, y) => {
      const p = f(x, y);
      return `left:${((p.x / W) * 100).toFixed(2)}%;top:${((p.y / H) * 100).toFixed(2)}%`;
    };
    const rooms = this._rooms().filter((r) => Number.isFinite(r.x) && Number.isFinite(r.y));
    const vp = cam.attributes.vacuum_position;
    const cp = cam.attributes.charger_position;
    const { running } = this._state();
    const cur = running ? this._roomName(this._v(this._s("current_room"))) : "";
    this._r.layer.innerHTML =
      rooms.map((r) => `<button class="pin ${this._sel.has(r.id) ? "on" : ""} ${cur === r.name ? "here" : ""}" data-room="${r.id}" style="${at(r.x, r.y)}" aria-label="${esc(r.name)}"><span>${esc(r.name)}</span></button>`).join("") +
      (cp && Number.isFinite(cp.x) ? `<span class="charger" style="${at(cp.x, cp.y)}"><ha-icon icon="mdi:lightning-bolt"></ha-icon></span>` : "") +
      (vp && Number.isFinite(vp.x) ? `<span class="bot ${running ? "run" : ""}" style="${at(vp.x, vp.y)};--a:${Number(vp.a) || 0}deg"><i></i></span>` : "");
  }

  /* ---------- faner ---------- */

  _renderTabs() {
    const bad = this._attention();
    this._r.tabs.innerHTML = TABS.map(([k, t, ic]) => `<button class="tab ${this._tab === k ? "on" : ""}" data-tab="${k}"><ha-icon icon="${ic}"></ha-icon><span>${t}</span>${bad[k] ? "<i></i>" : ""}</button>`).join("");
  }

  _attention() {
    const tankBad = TANKS.some(([k]) => this._isBad(this._v(this._s(k)))) || this._isBad(this._v(this._s("low_water_warning")));
    const partBad = PARTS.some(([k]) => this._num(this._s(`${k}_left`)) <= 10);
    return { station: tankBad, care: partBad };
  }

  _isBad(v) {
    if (OFF.has(v)) return false;
    return !["installed", "no_warning", "idle", "ok", "enabled", "disabled", "completed"].includes(v) && /not|low|full|error|warning|lack|no_/.test(String(v));
  }

  _renderPane() {
    const p = this._tab;
    this._r.pane.innerHTML = p === "station" ? this._paneStation() : p === "care" ? this._paneCare() : p === "stats" ? this._paneStats() : this._paneClean();
  }

  _paneClean() {
    const { running, paused } = this._state();
    const busy = running || paused;
    const rooms = this._rooms();
    const roomHtml = rooms.length
      ? `<div class="rooms">${rooms.map((r) => `<button class="room ${this._sel.has(r.id) ? "on" : ""}" data-room="${r.id}"><span class="tick"><ha-icon icon="mdi:check"></ha-icon></span>${esc(r.name)}</button>`).join("")}</div>`
      : `<p class="muted">Ingen rum på kortet endnu – lav et kort i Dreamehome-appen.</p>`;
    const sel = (k) => this._id("select", k);
    const cg = this._st(sel("cleangenius"));
    const cgOn = cg && cg.state !== "off" && !OFF.has(cg.state);
    const tiles = (k, title) => {
      const st = this._st(sel(k));
      if (!st || OFF.has(st.state)) return "";
      const opts = (st.attributes.options || []).filter((o) => o !== "unavailable");
      return `<div class="group"><h4>${title}</h4><div class="tiles">${opts
        .map((o) => `<button class="tile ${o === st.state ? "on" : ""}" data-opt="${esc(o)}" data-sel="${esc(sel(k))}"><ha-icon icon="${TILE_ICONS[o] || "mdi:circle-outline"}"></ha-icon><span>${esc(label(o))}</span></button>`)
        .join("")}</div></div>`;
    };
    const steps = STEPS.map(([k, title, kind]) => {
      const st = this._st(sel(k));
      if (!st || OFF.has(st.state)) return "";
      const opts = (st.attributes.options || []).filter((o) => o !== "unavailable");
      const idx = opts.indexOf(st.state);
      return `<div class="step"><div class="sh"><span>${title}</span><b>${esc(label(st.state))}</b></div><div class="levels ${kind}">${opts
        .map((o, i) => `<button class="lvl ${i <= idx ? "fill" : ""} ${i === idx ? "cur" : ""}" style="--i:${i + 1};--n:${opts.length}" data-opt="${esc(o)}" data-sel="${esc(sel(k))}" title="${esc(label(o))}"><i></i></button>`)
        .join("")}</div></div>`;
    }).join("");
    const anyCtl = ["cleangenius", "cleaning_mode", ...STEPS.map(([k]) => k)].some((k) => this._ok(sel(k)));
    const locked = busy && !anyCtl;
    // Kan integrationen ikke ændre dem (fx nogle nye modeller), vises robottens nuværende valg i stedet for et tomt felt.
    const va = this._st(this._config.vacuum)?.attributes || {};
    const key = (x) => String(x).toLowerCase().replace(/\s+/g, "_");
    const cur = !anyCtl && !busy
      ? [["cleangenius", "CleanGenius", "mdi:auto-fix"], ["cleangenius_mode", "CleanGenius gør", "mdi:robot-vacuum-variant"], ["cleaning_mode", "Tilstand", "mdi:robot-vacuum"],
         ["suction_level", "Sugestyrke", "mdi:fan"], ["mop_pad_humidity", "Fugtighed", "mdi:water-percent"], ["cleaning_route", "Rute", "mdi:map-marker-path"],
         ["water_temperature", "Vandtemperatur", "mdi:thermometer-water"]]
          .filter(([k]) => va[k] != null && !(k === "cleangenius_mode" && key(va.cleangenius) === "off"))
          .map(([k, t, ic]) => `<div class="now"><ha-icon icon="${ic}"></ha-icon><small>${t}</small><b>${esc(label(key(va[k])))}</b></div>`).join("")
      : "";
    const more = MORE.map(([k, title]) => {
      const st = this._st(sel(k));
      if (!st || OFF.has(st.state)) return "";
      const opts = (st.attributes.options || []).filter((o) => o !== "unavailable");
      return `<label class="more"><span>${title}</span><select data-mode="${esc(sel(k))}">${opts.map((o) => `<option value="${esc(o)}" ${o === st.state ? "selected" : ""}>${esc(label(o))}</option>`).join("")}</select></label>`;
    }).join("");
    return `
      <div class="block"><div class="bh"><h3>Rum</h3>${rooms.length ? `<button class="link" data-act="${this._sel.size ? "clear" : "pickall"}">${this._sel.size ? "Fravælg alle" : "Vælg alle"}</button>` : ""}</div>${roomHtml}</div>
      <div class="block"><div class="bh"><h3>Sådan gør den rent</h3></div>
        ${locked ? `<p class="note"><ha-icon icon="mdi:lock-outline"></ha-icon>Indstillingerne kan ændres, når robotten er færdig eller står i dock.</p>` : ""}
        ${cur ? `<div class="nows">${cur}</div><p class="note"><ha-icon icon="mdi:cellphone-cog"></ha-icon>Robotten bruger disse valg. Integrationen kan endnu ikke ændre dem for denne model – skift dem i Dreamehome-appen.</p>` : ""}
        ${tiles("cleangenius", "CleanGenius")}
        ${cgOn ? `<p class="note"><ha-icon icon="mdi:auto-fix"></ha-icon>CleanGenius vælger selv sugestyrke, fugtighed og rute ud fra rummet.</p>${tiles("cleangenius_mode", "CleanGenius gør")}` : `${tiles("cleaning_mode", "Tilstand")}<div class="steps">${steps}</div>`}
      </div>
      ${more ? `<details class="block"><summary><h3>Flere indstillinger</h3><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div class="mores">${more}</div></details>` : ""}`;
  }

  _paneStation() {
    const base = this._v(this._s("self_wash_base_status"));
    const dry = this._num(this._s("drying_progress"));
    const lowWater = this._v(this._s("low_water_warning"));
    const tanks = TANKS.filter(([k]) => this._ok(this._s(k)))
      .map(([k, t, ic, col]) => {
        const v = this._v(this._s(k));
        const bad = this._isBad(v);
        return `<div class="tank ${bad ? "bad" : ""}" style="--c:${col}"><div class="vessel"><div class="liquid"></div><ha-icon icon="${ic}"></ha-icon></div><b>${esc(t)}</b><small>${esc(label(v))}</small></div>`;
      })
      .join("");
    const acts = STATION_ACTIONS.filter(([k], i, a) => this._ok(this._id("button", k)) && a.findIndex((x) => x[1] === a[i][1] && this._ok(this._id("button", x[0]))) === i)
      .map(([k, t, ic]) => `<button class="action" data-press="${esc(this._id("button", k))}"><ha-icon icon="${ic}"></ha-icon><span>${esc(t)}</span></button>`)
      .join("");
    return `
      <div class="block"><div class="bh"><h3>Stationen</h3><span class="chip">${esc(label(base))}</span></div>
        ${this._isBad(lowWater) ? `<p class="note bad"><ha-icon icon="mdi:water-alert"></ha-icon>${esc(label(lowWater))}</p>` : ""}
        <div class="tanks">${tanks || `<p class="muted">Ingen tank-data</p>`}</div>
        ${Number.isFinite(dry) ? `<div class="dry"><div class="dring" style="--p:${dry}"><b>${dry}%</b></div><div><b>Tørrer moppen</b><small>Moppen tørres med varm luft efter vask</small></div></div>` : ""}
      </div>
      ${acts ? `<div class="block"><div class="bh"><h3>Handlinger</h3></div><div class="actions">${acts}</div></div>` : ""}`;
  }

  _paneCare() {
    if (this._premium()) {
      const rows = PARTS.map(([k, name, r, icon]) => {
        const pct = this._num(this._s(`${k}_left`)), hrs = this._num(this._s(`${k}_time_left`)), id = this._id("button", r);
        const asking = this._confirm === id;
        return Number.isFinite(pct) && { name, icon, pct, text: `${pct} %${Number.isFinite(hrs) ? ` · ${Math.round(hrs)} t` : ""}`,
          button: this._st(id) ? `<button class="reset ${asking ? "ask" : ""}" data-reset="${esc(id)}">${asking ? "Tryk igen" : "Nulstil"}</button>` : "" };
      }).filter(Boolean);
      return `<div class="block"><div class="bh"><h3>Slid og vedligehold</h3></div>${wearRows(rows)}<p class="muted">Nulstil, når delen er skiftet eller renset.</p></div>`;
    }
    const parts = PARTS.map(([k, t, r, ic]) => {
      const pct = this._num(this._s(`${k}_left`));
      if (!Number.isFinite(pct)) return "";
      const hrs = this._num(this._s(`${k}_time_left`));
      const reset = this._id("button", r);
      const tone = pct <= 10 ? "bad" : pct <= 25 ? "warn" : "ok";
      const has = !!this._st(reset);
      const asking = this._confirm === reset;
      return `<div class="gauge ${tone}" style="--p:${Math.max(0, Math.min(100, pct))}">
        <div class="gring"><ha-icon icon="${ic}"></ha-icon></div>
        <b>${esc(t)}</b><small>${pct} %${Number.isFinite(hrs) ? ` · ${Math.round(hrs)} t` : ""}</small>
        ${has ? `<button class="reset ${asking ? "ask" : ""}" data-reset="${esc(reset)}">${asking ? "Bekræft nulstil" : "Nulstil"}</button>` : ""}
      </div>`;
    }).join("");
    return `<div class="block"><div class="bh"><h3>Slid og vedligehold</h3><small class="muted">Nulstil når delen er skiftet eller renset</small></div><div class="gauges">${parts}</div></div>`;
  }

  _paneStats() {
    const count = this._num(this._s("cleaning_count"));
    const area = this._num(this._s("total_cleaned_area"));
    const time = this._num(this._s("total_cleaning_time"));
    const fw = this._v(this._s("firmware_version"));
    const first = this._v(this._s("first_cleaning_date"));
    const hours = Number.isFinite(time) ? (time >= 120 ? `${Math.round(time / 60)}<small>t</small>` : `${time}<small>min</small>`) : "—";
    const cell = (big, small, ic) => `<div class="stat"><ha-icon icon="${ic}"></ha-icon><b>${big}</b><small>${small}</small></div>`;
    return `<div class="block"><div class="stats">
      ${cell(Number.isFinite(count) ? count : "—", "ture i alt", "mdi:counter")}
      ${cell(Number.isFinite(area) ? `${area}<small>m²</small>` : "—", "gjort rent i alt", "mdi:texture-box")}
      ${cell(hours, "tid i alt", "mdi:timer-outline")}
      ${cell(esc(OFF.has(first) ? "—" : String(first).slice(0, 10)), "første tur", "mdi:calendar-start")}
    </div><p class="muted fw">Firmware ${esc(OFF.has(fw) ? "—" : fw)}</p></div>`;
  }

  /* ---------- handlinger ---------- */

  _call(domain, service, data) {
    return this._hass?.callService(domain, service, data).catch((e) => console.warn("Dreame-kort:", e?.message || e));
  }

  _refresh() {
    this._sig = "";
    if (this._hass) this.hass = this._hass;
  }

  _click(ev) {
    const t = ev.target;
    const tab = t.closest?.("[data-tab]");
    if (tab) {
      this._tab = tab.dataset.tab;
      return this._refresh();
    }
    const preset = t.closest?.("[data-preset]");
    if (preset) {
      const ids = presetRoomIds(this._config.presets?.[Number(preset.dataset.preset)], this._rooms());
      const same = ids.join(",") === [...this._sel].join(",");
      this._sel = new Set(same ? [] : ids);
      return this._refresh();
    }
    const cg = t.closest?.("[data-cg]");
    if (cg) {
      const st = this._st(cg.dataset.cg);
      const on = st && st.state !== "off";
      const opt = on ? "off" : (st?.attributes?.options || []).find((o) => o !== "off" && o !== "unavailable");
      if (opt) this._call("select", "select_option", { entity_id: cg.dataset.cg, option: opt });
      return undefined;
    }
    const more = t.closest?.("[data-more]");
    if (more) return this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: more.dataset.more }, bubbles: true, composed: true }));
    const room = t.closest?.("[data-room]");
    if (room) {
      const id = Number(room.dataset.room);
      if (this._sel.has(id)) this._sel.delete(id);
      else this._sel.add(id);
      return this._refresh();
    }
    const opt = t.closest?.("[data-opt]");
    if (opt) return this._call("select", "select_option", { entity_id: opt.dataset.sel, option: opt.dataset.opt });
    const press = t.closest?.("[data-press]");
    if (press) return this._call("button", "press", { entity_id: press.dataset.press });
    const reset = t.closest?.("[data-reset]");
    if (reset && this._studio()) return this._stReset(reset.dataset.reset);
    if (reset) {
      const id = reset.dataset.reset;
      clearTimeout(this._confirmT);
      if (this._confirm === id) {
        this._confirm = "";
        this._call("button", "press", { entity_id: id });
      } else {
        this._confirm = id;
        this._confirmT = setTimeout(() => {
          this._confirm = "";
          this._refresh();
        }, CONFIRM_MS);
      }
      return this._refresh();
    }
    const act = t.closest?.("[data-act]")?.dataset.act;
    if (!act) return;
    const v = { entity_id: this._config.vacuum };
    if (act === "start" || act === "resume") this._call("vacuum", "start", v);
    else if (act === "pause") this._call("vacuum", "pause", v);
    else if (act === "stop") this._call("vacuum", "stop", v);
    else if (act === "home") this._call("vacuum", "return_to_base", v);
    else if (act === "locate") this._call("vacuum", "locate", v);
    else if (act === "rooms" && this._sel.size) {
      this._call("dreame_vacuum", "vacuum_clean_segment", { ...v, segments: [...this._sel] });
      this._sel.clear();
    } else if (act === "clear") this._sel.clear();
    else if (act === "pickall") this._rooms().forEach((r) => this._sel.add(r.id));
    this._refresh();
  }
}

const STYLE = `
:host{display:block;container-type:inline-size;--accent:var(--dashboard-accent,var(--primary-color,#2bb8ff));--good:var(--dashboard-success,var(--success-color,#2fe09a));--warn:var(--dashboard-warning,var(--warning-color,#ffbe5c));--danger:var(--dashboard-danger,var(--error-color,#ff5d7a));--ink:var(--primary-text-color,#eef3fa);--mute:var(--secondary-text-color,#93a1b5);--edge:rgba(255,255,255,.10);--glass:rgba(14,18,26,.62);--glass-hi:rgba(255,255,255,.08);color:var(--ink);font-feature-settings:"tnum"}
*{box-sizing:border-box}button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0}
ha-icon{display:inline-flex}
.card{display:flex;flex-direction:column;gap:12px}
.glass{background:var(--glass);border:1px solid var(--edge);box-shadow:inset 0 1px 0 var(--glass-hi),0 12px 30px rgba(0,0,0,.35)}

/* ---- scenen ---- */
.stage{position:relative;border-radius:26px;overflow:hidden;min-height:360px;padding:84px 18px 110px;border:1px solid var(--edge);
  background:radial-gradient(120% 80% at 50% 0%,color-mix(in srgb,var(--accent) 16%,transparent),transparent 60%),radial-gradient(90% 70% at 50% 110%,rgba(120,90,255,.12),transparent 60%),linear-gradient(180deg,#0b1018,#070a10)}
.stage::before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.06) 1px,transparent 1.2px);background-size:18px 18px;mask-image:radial-gradient(80% 70% at 50% 50%,#000,transparent);pointer-events:none}
.stage[data-tone=err]{background:radial-gradient(120% 80% at 50% 0%,color-mix(in srgb,var(--danger) 22%,transparent),transparent 60%),linear-gradient(180deg,#140b10,#0a0709)}
.glow{position:absolute;left:50%;top:50%;width:70%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 14%,transparent),transparent 65%);filter:blur(10px);pointer-events:none}
.stage[data-tone=run] .glow{animation:breathe 4s ease-in-out infinite}
.map{position:relative;margin:0 auto;width:min(100%,760px,calc(var(--mh,600px) * var(--ratio,1)))}
.map img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 18px 30px rgba(0,0,0,.55)) saturate(1.08)}
.map img:not([src]){display:none}
.layer{position:absolute;inset:0}
.loading{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:12px;color:var(--mute);font-size:13px}
.loading span{width:28px;height:28px;border-radius:50%;border:3px solid var(--edge);border-top-color:var(--accent);animation:spin 1s linear infinite}
.loading[hidden]{display:none}

/* rum på kortet: usynlige trykfelter, valgte får et glødende skilt */
.pin{position:absolute;width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;display:grid;place-items:center;transition:background .2s,box-shadow .2s}
.pin span{display:none}
.pin:hover{background:color-mix(in srgb,var(--accent) 16%,transparent);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--accent) 50%,transparent)}
.pin.on{width:auto;height:auto;margin:0;transform:translate(-50%,-50%);padding:6px 12px 6px 9px;border-radius:999px;background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 92%,white),var(--accent));color:#03131e;font-size:12px;font-weight:800;white-space:nowrap;box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 28%,transparent),0 10px 24px rgba(0,0,0,.5);z-index:3;animation:pop .25s ease}
.pin.on span{display:inline-flex;align-items:center;gap:5px}.pin.on span::before{content:"";width:7px;height:7px;border-radius:50%;background:#03131e;opacity:.7}
.pin.here:not(.on){box-shadow:0 0 0 2px var(--good),0 0 24px color-mix(in srgb,var(--good) 45%,transparent);background:color-mix(in srgb,var(--good) 14%,transparent)}
.bot{position:absolute;width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#dfe8f5 55%,#9fb2c8);box-shadow:0 0 0 3px var(--accent),0 6px 16px rgba(0,0,0,.6);z-index:4}
.bot i{position:absolute;left:50%;top:-9px;width:0;height:0;margin-left:-5px;border:5px solid transparent;border-bottom:8px solid var(--accent);transform-origin:5px 21px;transform:rotate(var(--a))}
.bot.run::after{content:"";position:absolute;inset:-10px;border-radius:50%;border:2px solid var(--accent);animation:ping 1.8s ease-out infinite}
.charger{position:absolute;transform:translate(-50%,-50%);width:26px;height:26px;border-radius:9px;display:grid;place-items:center;background:var(--glass);border:1px solid color-mix(in srgb,var(--good) 55%,transparent);color:var(--good);z-index:3}
.charger ha-icon{--mdc-icon-size:16px}

/* toppen */
.top{position:absolute;left:14px;right:14px;top:14px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;z-index:5;pointer-events:none}
.top>*{pointer-events:auto}
.id h2{margin:0 0 7px;font-size:clamp(22px,3.6cqw,34px);font-weight:800;letter-spacing:-.02em;text-shadow:0 2px 14px rgba(0,0,0,.6)}
.pill{display:inline-flex;align-items:center;gap:8px;padding:6px 12px 6px 10px;border-radius:999px;background:var(--glass);border:1px solid var(--edge);font-size:13px;font-weight:650;backdrop-filter:blur(2px)}
.pill i{width:8px;height:8px;border-radius:50%;background:var(--mute)}
.pill b{padding-left:8px;margin-left:2px;border-left:1px solid var(--edge);font-weight:700}
.pill.run i{background:var(--good);box-shadow:0 0 10px var(--good);animation:blink 1.6s ease-in-out infinite}
.pill.pause i{background:var(--warn)}.pill.charge i{background:var(--good)}.pill.err{border-color:color-mix(in srgb,var(--danger) 60%,transparent)}.pill.err i{background:var(--danger)}
.meta{display:flex;align-items:center;gap:8px}
.mini{padding:7px 11px;border-radius:14px;text-align:center;line-height:1.05}.mini b{display:block;font-size:17px}.mini small{font-size:10px;color:var(--mute)}
.ring{width:62px;height:62px;border-radius:50%;padding:4px;background:conic-gradient(var(--c) var(--deg),rgba(255,255,255,.1) 0);box-shadow:0 10px 24px rgba(0,0,0,.45)}
.ring>div{width:100%;height:100%;border-radius:50%;display:grid;place-items:center;align-content:center;background:#0c1118}
.ring b{font-size:17px;line-height:1}.ring small{font-size:10px;color:var(--mute)}.ring ha-icon{--mdc-icon-size:12px;color:var(--good)}

/* kontrolbjælken */
.dockbar{position:absolute;left:0;right:0;bottom:16px;display:flex;flex-direction:column;align-items:center;gap:8px;z-index:6;pointer-events:none}
.hint{max-width:90%;padding:4px 12px;border-radius:999px;background:rgba(0,0,0,.45);color:var(--mute);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hint:empty{display:none}
.dock{display:flex;align-items:center;gap:8px;padding:7px;border-radius:999px;pointer-events:auto;backdrop-filter:blur(3px)}
.side{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.07);border:1px solid var(--edge);transition:background .15s,transform .15s}
.side:hover{background:rgba(255,255,255,.14)}.side:active{transform:scale(.94)}
.go{display:inline-flex;align-items:center;gap:9px;height:52px;padding:0 24px 0 18px;border-radius:999px;font-weight:800;font-size:15px;color:#03131e;background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 80%,white),var(--accent));box-shadow:0 0 0 1px color-mix(in srgb,var(--accent) 60%,white) inset,0 10px 28px color-mix(in srgb,var(--accent) 45%,transparent);transition:transform .15s,filter .15s}
.go:hover{filter:brightness(1.06)}.go:active{transform:scale(.97)}
.go ha-icon{--mdc-icon-size:24px}
.go.pause{background:linear-gradient(180deg,#fff,#dfe6ef);box-shadow:0 10px 28px rgba(0,0,0,.4)}
.go.ghost{background:rgba(255,255,255,.1);color:var(--ink);box-shadow:none}
.progress{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.06);z-index:6}.progress i{display:block;height:100%;background:linear-gradient(90deg,var(--accent),var(--good));box-shadow:0 0 14px var(--good);transition:width .6s}
.progress[hidden]{display:none}

/* faner */
.tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px;border-radius:18px;background:rgba(255,255,255,.04);border:1px solid var(--edge)}
.tab{position:relative;display:flex;align-items:center;justify-content:center;gap:7px;padding:10px 6px;border-radius:14px;color:var(--mute);font-weight:700;font-size:13px;transition:background .2s,color .2s}
.tab ha-icon{--mdc-icon-size:18px}
.tab.on{color:var(--ink);background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,.04));box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 6px 16px rgba(0,0,0,.25)}
.tab i{position:absolute;top:8px;right:12px;width:7px;height:7px;border-radius:50%;background:var(--warn);box-shadow:0 0 8px var(--warn)}

/* paneler */
.pane{display:flex;flex-direction:column;gap:12px;animation:fade .25s ease}
.block{padding:16px;border-radius:22px;background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(255,255,255,.015) 50%,rgba(0,0,0,.12));border:1px solid var(--edge)}
.bh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
h3{margin:0;font-size:15px;font-weight:800;letter-spacing:-.01em}
h4{margin:0 0 8px;font-size:11.5px;font-weight:750;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.link{color:var(--accent);font-weight:700;font-size:13px}
.muted{color:var(--mute);font-size:12.5px;margin:0}
.note{display:flex;align-items:center;gap:8px;margin:0 0 12px;padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.04);color:var(--mute);font-size:12.5px}
.note ha-icon{--mdc-icon-size:17px;color:var(--accent)}.note.bad ha-icon{color:var(--danger)}
.chip{padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid var(--edge);font-size:12px;font-weight:700}

.rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.room{display:flex;align-items:center;gap:9px;padding:11px 12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid var(--edge);font-weight:650;font-size:13.5px;text-align:left;transition:background .15s,border-color .15s}
.room:hover{background:rgba(255,255,255,.08)}
.tick{width:20px;height:20px;border-radius:7px;display:grid;place-items:center;border:1.5px solid var(--edge);flex:none}.tick ha-icon{--mdc-icon-size:14px;opacity:0}
.room.on{background:color-mix(in srgb,var(--accent) 16%,transparent);border-color:color-mix(in srgb,var(--accent) 65%,transparent)}
.room.on .tick{background:var(--accent);border-color:var(--accent);color:#03131e}.room.on .tick ha-icon{opacity:1}

.nows{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-bottom:12px}
.now{display:grid;grid-template-columns:30px 1fr;grid-template-rows:auto auto;column-gap:8px;align-items:center;padding:11px 12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid var(--edge)}
.now ha-icon{grid-row:span 2;--mdc-icon-size:22px;color:var(--accent)}.now small{color:var(--mute);font-size:11.5px}.now b{font-size:14px}
.group{margin-bottom:14px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}
.tile{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 8px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid var(--edge);font-size:12.5px;font-weight:700;transition:all .2s}
.tile ha-icon{--mdc-icon-size:26px;color:var(--mute);transition:color .2s}
.tile:hover{background:rgba(255,255,255,.08)}
.tile.on{background:radial-gradient(120% 120% at 50% 0%,color-mix(in srgb,var(--accent) 30%,transparent),color-mix(in srgb,var(--accent) 8%,transparent));border-color:color-mix(in srgb,var(--accent) 70%,transparent);box-shadow:0 8px 22px color-mix(in srgb,var(--accent) 20%,transparent)}
.tile.on ha-icon{color:var(--accent)}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.step{padding:12px;border-radius:16px;background:rgba(255,255,255,.035);border:1px solid var(--edge)}
.sh{display:flex;justify-content:space-between;font-size:12.5px;color:var(--mute);margin-bottom:10px}.sh b{color:var(--ink)}
.levels{display:flex;align-items:flex-end;gap:6px;height:38px}
.lvl{flex:1;height:100%;display:flex;align-items:flex-end;border-radius:8px;transition:transform .15s}
.lvl:hover{transform:translateY(-2px)}
.lvl i{display:block;width:100%;border-radius:7px;background:rgba(255,255,255,.1);transition:background .2s}
.bars .lvl i{height:calc(28% + 72% * var(--i) / var(--n))}
.bars .lvl.fill i{background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 85%,white),var(--accent))}
.bars .lvl.cur i{box-shadow:0 0 14px color-mix(in srgb,var(--accent) 60%,transparent)}
.drops .lvl{align-items:center;justify-content:center}
.drops .lvl i{width:calc(16px + 8px * var(--i));height:calc(16px + 8px * var(--i));border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:rgba(255,255,255,.1)}
.drops .lvl.fill i{background:linear-gradient(135deg,#7fd3ff,#2f8fff)}
.drops .lvl.cur i{box-shadow:0 0 14px rgba(79,179,255,.6)}
details.block summary{list-style:none;display:flex;justify-content:space-between;align-items:center;cursor:pointer}
details.block summary::-webkit-details-marker{display:none}
details[open] summary ha-icon{transform:rotate(180deg)}
.mores{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:12px}
.more{display:flex;flex-direction:column;gap:6px;font-size:12px;color:var(--mute);font-weight:650}
select{padding:9px 10px;border-radius:11px;border:1px solid var(--edge);background:rgba(0,0,0,.25);color:var(--ink);font:inherit;font-size:13px}

.tanks{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}
.tank{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 8px;border-radius:18px;background:rgba(255,255,255,.035);border:1px solid var(--edge);text-align:center}
.vessel{position:relative;width:54px;height:72px;border-radius:14px 14px 16px 16px;border:2px solid color-mix(in srgb,var(--c) 55%,transparent);overflow:hidden;display:grid;place-items:center;background:rgba(0,0,0,.25)}
.liquid{position:absolute;left:0;right:0;bottom:0;height:62%;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 75%,white),var(--c));opacity:.75}
.liquid::before{content:"";position:absolute;left:-50%;top:-6px;width:200%;height:12px;border-radius:40%;background:color-mix(in srgb,var(--c) 70%,white);opacity:.8;animation:wave 4s linear infinite}
.vessel ha-icon{position:relative;--mdc-icon-size:22px;color:#fff;filter:drop-shadow(0 1px 3px rgba(0,0,0,.5))}
.tank b{font-size:13px}.tank small{color:var(--mute);font-size:12px}
.tank.bad .vessel{border-color:var(--danger)}.tank.bad .liquid{height:16%}.tank.bad small{color:var(--danger);font-weight:700}
.dry{display:flex;align-items:center;gap:14px;margin-top:12px;padding:12px;border-radius:16px;background:rgba(255,255,255,.035)}
.dry small{display:block;color:var(--mute);font-size:12px}
.dring{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--accent) calc(var(--p) * 1%),rgba(255,255,255,.1) 0);position:relative}
.dring::before{content:"";position:absolute;inset:5px;border-radius:50%;background:#0c1118}.dring b{position:relative;font-size:13px}
.actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}
.action{display:flex;align-items:center;gap:10px;padding:13px 14px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid var(--edge);font-weight:700;font-size:13.5px;transition:background .15s,transform .15s}
.action ha-icon{--mdc-icon-size:22px;color:var(--accent)}.action:hover{background:rgba(255,255,255,.1)}.action:active{transform:scale(.97)}

.gauges{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px}
.gauge{display:flex;flex-direction:column;align-items:center;gap:5px;padding:14px 8px 12px;border-radius:18px;background:rgba(255,255,255,.035);border:1px solid var(--edge);text-align:center;--gc:var(--good)}
.gauge.warn{--gc:var(--warn)}.gauge.bad{--gc:var(--danger)}
.gring{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;position:relative;background:conic-gradient(var(--gc) calc(var(--p) * 1%),rgba(255,255,255,.09) 0);margin-bottom:4px}
.gring::before{content:"";position:absolute;inset:6px;border-radius:50%;background:#0c1118}
.gring ha-icon{position:relative;--mdc-icon-size:22px;color:var(--gc)}
.gauge b{font-size:13px}.gauge small{color:var(--mute);font-size:11.5px}
.reset{margin-top:4px;padding:5px 11px;border-radius:999px;border:1px solid var(--edge);font-size:11.5px;font-weight:700;color:var(--mute)}
.reset:hover{color:var(--ink)}.reset.ask{border-color:var(--warn);color:var(--warn);background:color-mix(in srgb,var(--warn) 12%,transparent)}

.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.stat{display:flex;flex-direction:column;align-items:center;gap:4px;padding:16px 8px;border-radius:18px;background:rgba(255,255,255,.035);border:1px solid var(--edge);text-align:center}
.stat ha-icon{--mdc-icon-size:22px;color:var(--accent)}
.stat b{font-size:24px;font-weight:800;letter-spacing:-.02em}.stat b small{font-size:13px;color:var(--mute);margin-left:2px}.stat>small{color:var(--mute);font-size:12px}
.fw{margin-top:12px;text-align:center}

@keyframes spin{to{transform:rotate(360deg)}}
@keyframes ping{0%{transform:scale(.6);opacity:.9}100%{transform:scale(1.8);opacity:0}}
@keyframes blink{50%{opacity:.45}}
@keyframes breathe{50%{opacity:.55;transform:translate(-50%,-50%) scale(1.06)}}
@keyframes pop{from{transform:translate(-50%,-50%) scale(.7);opacity:0}}
@keyframes wave{to{transform:translateX(25%)}}
@keyframes fade{from{opacity:0;transform:translateY(4px)}}
@container (max-width:640px){
  .stage{padding:74px 8px 116px;border-radius:22px;min-height:300px;--mh:520px}
  .top{left:10px;right:10px;top:10px}.mini{display:none}.ring{width:54px;height:54px}
  .tab span{display:none}.tab{padding:11px 4px}.tab ha-icon{--mdc-icon-size:20px}
  .stats{grid-template-columns:1fr 1fr}
  .go{height:50px;padding:0 18px 0 14px;font-size:14px}.side{width:44px;height:44px}
  .rooms{grid-template-columns:1fr 1fr}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}

/* premium: the map as a calm panel, the name and battery are in the hero, the buttons stand below the map */
:host([premium]){--ra:var(--accent);--rok:var(--good);--rwarn:var(--warn);--rbad:var(--danger)}
:host([premium]) .stage,:host([premium]) .stage[data-tone=err]{display:flex;flex-direction:column;gap:14px;min-height:0;padding:16px;background:color-mix(in srgb,var(--ink) 4%,transparent);border-color:var(--divider-color,var(--edge))}
:host([premium]) .stage::before,:host([premium]) .glow,:host([premium]) .top{display:none}:host([premium]) .loading{position:static;min-height:220px}:host([premium]) .loading[hidden]{display:none}
:host([premium]) .map img{filter:saturate(1.05)}:host([premium]) .dockbar{position:static;align-items:stretch;gap:10px}:host([premium]) .hint{align-self:center;padding:0;background:none;font-size:13.5px;white-space:normal;text-align:center}
:host([premium]) .dock{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;padding:0;border:0;background:none;box-shadow:none;backdrop-filter:none}
:host([premium]) .side{width:56px;height:56px;border-radius:17px;background:color-mix(in srgb,var(--ink) 6%,transparent);border-color:var(--divider-color,var(--edge))}:host([premium]) .go{grid-column:2;justify-content:center;height:56px;padding:0 14px;border-radius:17px;font-size:16px;box-shadow:none}:host([premium]) .go.pause{box-shadow:none}
:host([premium]) .room,:host([premium]) .tile,:host([premium]) .now,:host([premium]) .step,:host([premium]) .tank,:host([premium]) .stat{border-radius:15px;background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);border-color:var(--divider-color,var(--edge))}
:host([premium]) .room{min-height:50px}:host([premium]) .room.on,:host([premium]) .tile.on{background:color-mix(in srgb,var(--accent) 16%,transparent);border-color:color-mix(in srgb,var(--accent) 70%,transparent);box-shadow:none}
:host([premium]) .reset{flex:none;margin:0;min-height:40px;padding:0 14px;font-size:13px}:host([premium]) .tank b,:host([premium]) .dry b{font-size:14px}:host([premium]) .tank small,:host([premium]) .stat small,:host([premium]) .dry small{font-size:13px}
/* layout: "premium": the panels look like the energy pages', and the small texts are larger (Claude AI, 2026-12-02) */
:host([premium]) .card{gap:14px}:host([premium]) .stage,:host([premium]) .block{border-radius:20px}
:host([premium]) .block{padding:18px;background:color-mix(in srgb,var(--ink) 4%,transparent);border-color:var(--divider-color,var(--edge))}
:host([premium]) h3{font-size:17px;font-weight:850}:host([premium]) h4{font-size:13px;letter-spacing:0;text-transform:none}
:host([premium]) .tabs{border-radius:16px}:host([premium]) .tab{padding:11px 6px;font-size:14px}:host([premium]) .tab.on{background:color-mix(in srgb,var(--accent) 14%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 70%,transparent)}
:host([premium]) .tab.on ha-icon{color:var(--accent)}
:host([premium]) .pill,:host([premium]) .room,:host([premium]) .now b{font-size:14px}:host([premium]) .now small,:host([premium]) .tile,:host([premium]) .muted,:host([premium]) .note,:host([premium]) .sh,:host([premium]) .more,:host([premium]) .mini small{font-size:13px}:host([premium]) .mini small{font-size:11.5px}
@container (max-width:420px){:host([premium]) .tab{font-size:12.5px;gap:5px}:host([premium]) .block{padding:14px}}
`;

Object.assign(HADreameVacuumCard.prototype, studioMethods({ TANKS, PARTS, STEPS, MORE, STATION_ACTIONS, TILE_ICONS, OFF, esc }));
HADreameVacuumCard.prototype._baseStyle = STYLE;

if (!customElements.get("ha-dreame-vacuum-card")) customElements.define('ha-dreame-vacuum-card', withEntry(HADreameVacuumCard, { blocks: '.card > .stage, .card > .tabs, .card > .pane, .st > header, .st-grid > *, .st > .st-wear' }));
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-dreame-vacuum-card", name: "HA Dreame Vacuum Card", description: "Dreame-robot med kortet som scene: tryk på rum, én stor start-knap, tilstande, station og slid", preview: false });
console.info(`%c HA DREAME VACUUM %c v${VERSION} `, "color:white;background:#187cb0;font-weight:700", "color:#57d4ff;background:#111827");

export { HADreameVacuumCard, VERSION };
