// layout: "studio" for the Dreame card (Antigravity on Kiosk, 2026-12-06): forslag 1 + 3 merged. One calm surface,
// a bento split on PC (map and rooms on the left, cleaning choices and the station on the right, both columns the same
// height), one column on a phone, and the wear rings at the bottom: tap one, a 5 s countdown runs, tap again within the
// 5 s to reset the part. Every colour comes from the Home Assistant theme (--dashboard-*, --card-background-color, ...).
import { calibrate, label } from "./geometry.js";
import { setHtml } from "../../shared/entry-auto.js";

export const CONFIRM_MS = 5000;

/** Whole seconds left of a confirm window that ends at `until` (5, 4, ... 1, then 0). */
export function secondsLeft(until, now = Date.now()) {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

/** Room ids for a preset ({ rooms: ["Køkken", …] } or { all: true }) in the preset's order; unknown names are skipped. */
export function presetRoomIds(preset, rooms) {
  if (!preset) return [];
  if (preset.all) return rooms.map((r) => r.id);
  const key = (s) => String(s).trim().toLowerCase();
  return (preset.rooms || []).map((n) => rooms.find((r) => key(r.name) === key(n))?.id).filter((id) => id != null);
}

const MODE_TEXT = { sweeping: "Kun støvsug", mopping: "Kun mop", sweeping_and_mopping: "Støvsug + mop", mopping_after_sweeping: "Mop efter støvsug" };
const MODE_SUB = { sweeping: "Hurtig tør-tur", mopping: "Kun gulvvask", sweeping_and_mopping: "Begge på én tur", mopping_after_sweeping: "To ture i træk" };
const TANK_SHORT = { detergent_status: "Sæbe", dirty_water_tank_status: "Spildevand", clean_water_tank_status: "Rent vand" };
const TANK_COLOR = {
  clean_water_tank_status: "var(--blue, var(--st-ac))", dirty_water_tank_status: "var(--st-warn)",
  detergent_status: "var(--st-ok)", dust_bag_status: "var(--purple, var(--st-ac))",
};

export function studioMethods({ TANKS, PARTS, STEPS, MORE, STATION_ACTIONS, TILE_ICONS, OFF, esc }) {
  const icon = (i) => `<ha-icon icon="${i}"></ha-icon>`;
  // Buttons are "unknown" until pressed the first time; only "unavailable" (or missing) means the robot can't do it now.
  const can = (card, id) => { const v = card._v(id); return v != null && v !== "unavailable"; };
  return {
    _studio() { return this._config.layout === "studio"; },

    _buildStudio() {
      this.shadowRoot.innerHTML = `<style>${this._baseStyle}${STUDIO_STYLE}</style>
<div class="card st">
  <header class="st-head" data-r="head"></header>
  <div class="st-prog" data-r="progress" hidden><i></i></div>
  <div class="st-grid">
    <section class="st-card st-mapcard">
      <div class="st-bh" data-r="maphead"></div>
      <div class="st-presets" data-r="presets"></div>
      <div class="st-stage" data-r="stage">
        <div class="map" data-r="map"><img alt="" data-r="img"><svg class="route" data-r="route" viewBox="0 0 100 100" preserveAspectRatio="none"></svg><div class="layer" data-r="layer"></div></div>
        <div class="loading" data-r="loading"><span></span>Henter kortet …</div>
      </div>
      <div class="st-rooms" data-r="rooms"></div>
      <div class="st-cta" data-r="dockbar"></div>
    </section>
    <div class="st-right">
      <section class="st-card" data-r="dna"></section>
      <section class="st-card" data-r="station"></section>
    </div>
  </div>
  <section class="st-card st-wear" data-r="wear"></section>
  <details class="st-more" data-r="more"></details>
</div>`;
    },

    _renderStudio() {
      this.toggleAttribute("dark", !!this._hass?.themes?.darkMode);
      const s = this._state();
      setHtml(this._r.head, this._stHead(s));
      const prog = this._num(this._s("cleaning_progress"));
      const showProg = (s.running || s.paused) && Number.isFinite(prog);
      this._r.progress.hidden = !showProg;
      if (showProg) this._r.progress.firstElementChild.style.width = `${Math.max(0, Math.min(100, prog))}%`;
      const rooms = this._rooms();
      const n = this._sel.size;
      setHtml(this._r.maphead, `<h3>Rum og plantegning</h3><span>${n ? `${n} rum valgt` : rooms.length ? "Tryk på rum for at vælge" : ""}</span>`);
      setHtml(this._r.presets, this._stPresets(rooms));
      setHtml(this._r.rooms, this._stRooms(rooms));
      setHtml(this._r.dockbar, this._stCta(s, rooms));
      setHtml(this._r.dna, this._stDna(s));
      setHtml(this._r.station, this._stStation());
      setHtml(this._r.wear, this._stWear());
      setHtml(this._r.more, this._stMore());
      this._renderLayer();
    },

    /** The map layer in studio: invisible tap targets, numbered pins for the chosen rooms and a route from the dock. */
    _renderLayerStudio() {
      const img = this._r?.img;
      const cam = this._st(this._config.map);
      if (!img?.naturalWidth || !cam) return;
      const W = img.naturalWidth, H = img.naturalHeight;
      this._r.stage.style.setProperty("--ratio", String(W / H));
      this._r.map.style.setProperty("--ratio", String(W / H));
      const f = calibrate(cam.attributes.calibration_points);
      if (!f) { setHtml(this._r.layer, ""); setHtml(this._r.route, ""); return; }
      const pt = (x, y) => { const p = f(x, y); return [(p.x / W) * 100, (p.y / H) * 100]; };
      const pos = ([x, y]) => `left:${x.toFixed(2)}%;top:${y.toFixed(2)}%`;
      const order = [...this._sel];
      const rooms = this._rooms().filter((r) => Number.isFinite(r.x) && Number.isFinite(r.y));
      const { running } = this._state();
      const cur = running ? this._roomName(this._v(this._s("current_room"))) : "";
      const vp = cam.attributes.vacuum_position, cp = cam.attributes.charger_position;
      const dock = cp && Number.isFinite(cp.x) ? pt(cp.x, cp.y) : null;
      setHtml(this._r.layer,
        rooms.map((r) => {
          const i = order.indexOf(r.id);
          return `<button class="pin ${i >= 0 ? "on" : ""} ${cur === r.name ? "here" : ""}" data-room="${r.id}" style="${pos(pt(r.x, r.y))}" aria-label="${esc(r.name)}"><span>${i >= 0 ? `<b>${i + 1}</b>` : ""}${esc(r.name)}</span></button>`;
        }).join("") +
        (dock ? `<span class="charger" style="${pos(dock)}">${icon("mdi:lightning-bolt")}</span>` : "") +
        (vp && Number.isFinite(vp.x) && running ? `<span class="bot run" style="${pos(pt(vp.x, vp.y))};--a:${Number(vp.a) || 0}deg"><i></i></span>` : ""));
      const stops = order.map((id) => rooms.find((r) => r.id === id)).filter(Boolean).map((r) => pt(r.x, r.y));
      const line = (dock ? [dock, ...stops] : stops);
      setHtml(this._r.route, line.length > 1 ? `<polyline points="${line.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ")}" />` : "");
    },

    _stHead({ vac, state, err, hasErr, running, paused }) {
      const status = this._ok(this._s("status")) ? this._v(this._s("status")) : state;
      const docked = ["docked", "charging"].includes(state);
      const bat = this._num(this._s("battery_level"));
      const room = this._ok(this._s("current_room")) ? this._roomName(this._v(this._s("current_room"))) : "";
      const base = this._ok(this._s("self_wash_base_status")) ? this._v(this._s("self_wash_base_status")) : "";
      const big = hasErr ? label(err) : running || paused ? label(status) : docked ? (bat >= 100 ? "Klar" : "Lader") : label(status);
      const sub = hasErr ? "Se til robotten" : running ? (room ? `Arbejder i ${room}` : "Arbejder") : paused ? (room ? `Pause i ${room}` : "Pause")
        : docked ? (base === "drying" ? "Tørrer moppen i stationen" : "Står i stationen") : room ? `Står i ${room}` : "";
      const tone = hasErr ? "bad" : running ? "live" : paused ? "warn" : "ok";
      const kpis = [];
      if (this._config.hide_battery !== true && Number.isFinite(bat)) kpis.push(["Batteri", `${Math.round(bat)} %`]);
      const area = this._num(this._s("cleaned_area")), time = this._num(this._s("cleaning_time"));
      const size = [area > 0 ? `${area} m²` : "", time > 0 ? `${time} min` : ""].filter(Boolean).join(" · ");
      if (running || paused) kpis.push(["Denne tur", size || "Starter …"]);
      else {
        const last = new Date(this._v(this._s("cleaning_history")));
        if (!Number.isNaN(last.getTime())) kpis.push(["Seneste tur", this._stWhen(last)]);
      }
      const tanks = TANKS.filter(([k]) => this._ok(this._s(k)));
      if (tanks.length) {
        const bad = tanks.filter(([k]) => this._isBad(this._v(this._s(k)))).length;
        kpis.push(["Stationen", bad ? `${bad} skal ses efter` : `${tanks.length}/${tanks.length} tanke OK`, bad ? "warn" : ""]);
      }
      const c = this._config;
      if (c.power && this._ok(c.power)) {
        const w = this._num(c.power), today = this._num(c.energy_today);
        kpis.push([c.power_label || "Stikket", `${Number.isFinite(w) ? Math.round(w) : "—"} W${Number.isFinite(today) ? ` · ${this._stNum(today, 2)} kWh i dag` : ""}`]);
      }
      return `<div class="st-id"><h2>${esc(c.title || vac?.attributes?.friendly_name || "Robot")}</h2><span class="st-pill ${tone}"><i></i>${esc(big)}${sub ? `<em>${esc(sub)}</em>` : ""}</span></div>
        ${kpis.length ? `<div class="st-kpis">${kpis.map(([l, v, t]) => `<div class="${t || ""}"><small>${esc(l)}</small><b>${esc(v)}</b></div>`).join("")}</div>` : ""}`;
    },

    _stWhen(d) {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const day = new Date(d); day.setHours(0, 0, 0, 0);
      const diff = Math.round((today - day) / 864e5);
      const t = d.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" });
      return `${diff === 0 ? "I dag" : diff === 1 ? "I går" : d.toLocaleDateString("da-DK", { weekday: "short", day: "numeric", month: "short" })} ${t}`;
    },

    _stNum(n, d) { return n.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }); },

    _stPresets(rooms) {
      const presets = Array.isArray(this._config.presets) ? this._config.presets : [];
      if (!presets.length || !rooms.length) return "";
      const now = [...this._sel].join(",");
      return presets.map((p, i) => {
        const ids = presetRoomIds(p, rooms);
        if (!ids.length) return "";
        const on = now && ids.join(",") === now;
        return `<button class="st-chip ${on ? "on" : ""}" data-preset="${i}">${icon(p.icon || (p.all ? "mdi:home-outline" : "mdi:broom"))}<span>${esc(p.name || "Rum")}</span></button>`;
      }).join("");
    },

    _stRooms(rooms) {
      if (!rooms.length) return `<p class="muted">Ingen rum på kortet endnu – lav et kort i Dreamehome-appen.</p>`;
      const order = [...this._sel];
      return rooms.map((r) => {
        const i = order.indexOf(r.id);
        return `<button class="st-room ${i >= 0 ? "on" : ""}" data-room="${r.id}">${i >= 0 ? `<b>${i + 1}</b>` : ""}${esc(r.name)}</button>`;
      }).join("");
    },

    _stCta({ state, running, paused }, rooms) {
      const side = (act, ic, text) => `<button class="st-btn" data-act="${act}" aria-label="${text}" title="${text}">${icon(ic)}<span>${text}</span></button>`;
      const go = (act, ic, text, cls = "") => `<button class="st-go ${cls}" data-act="${act}">${icon(ic)}<span>${esc(text)}</span></button>`;
      if (state === "cleaning") return go("pause", "mdi:pause", "Pause") + side("stop", "mdi:stop", "Stop") + side("home", "mdi:home-import-outline", "Hjem");
      if (paused) return go("resume", "mdi:play", "Fortsæt") + side("stop", "mdi:stop", "Stop") + side("home", "mdi:home-import-outline", "Hjem");
      if (state === "returning") return go("stop", "mdi:stop", "Stop – kører hjem", "ghost");
      const names = [...this._sel].map((id) => rooms.find((r) => r.id === id)?.name).filter(Boolean);
      const text = !names.length ? "Gør hele hjemmet rent" : names.length <= 2 ? `Gør ${names.join(" og ")} rent` : `Gør ${names.length} rum rent`;
      return go(names.length ? "rooms" : "start", "mdi:play", text)
        + (names.length ? side("clear", "mdi:close", "Ryd") : side("pickall", "mdi:checkbox-multiple-marked-outline", "Alle"))
        + (["docked", "charging"].includes(state) ? side("locate", "mdi:map-marker-radius", "Find") : side("home", "mdi:home-import-outline", "Hjem"));
    },

    _stDna({ running, paused }) {
      const sel = (k) => this._id("select", k);
      const busy = running || paused;
      const cg = this._st(sel("cleangenius"));
      const cgOk = cg && !OFF.has(cg.state);
      const cgOn = cgOk && cg.state !== "off";
      const mode = this._st(sel("cleaning_mode"));
      const modeOk = mode && !OFF.has(mode.state);
      const tiles = modeOk ? (mode.attributes.options || []).filter((o) => o !== "unavailable").map((o) =>
        `<button class="st-mode ${o === mode.state ? "on" : ""}" data-opt="${esc(o)}" data-sel="${esc(sel("cleaning_mode"))}"><span class="mi">${icon(TILE_ICONS[o] || "mdi:circle-outline")}</span><span><b>${esc(MODE_TEXT[o] || label(o))}</b><small>${esc(o === mode.state ? "Valgt" : MODE_SUB[o] || "")}</small></span></button>`).join("") : "";
      const steps = STEPS.filter(([k]) => this._ok(sel(k))).slice(0, 3).map(([k, title, kind]) => {
        const st = this._st(sel(k));
        const opts = (st.attributes.options || []).filter((o) => o !== "unavailable");
        const idx = opts.indexOf(st.state);
        return `<div class="step"><div class="sh"><span>${title}</span><b>${esc(label(st.state))}</b></div><div class="levels ${kind}">${opts.map((o, i) =>
          `<button class="lvl ${i <= idx ? "fill" : ""} ${i === idx ? "cur" : ""}" style="--i:${i + 1};--n:${opts.length}" data-opt="${esc(o)}" data-sel="${esc(sel(k))}" title="${esc(label(o))}"><i></i></button>`).join("")}</div></div>`;
      }).join("");
      const anyCtl = cgOk || modeOk || steps;
      let body = "";
      if (busy && !anyCtl) body = `<p class="note">${icon("mdi:lock-outline")}Valgene kan ændres, når robotten er færdig eller står i stationen.</p>`;
      else if (!anyCtl) {
        const va = this._st(this._config.vacuum)?.attributes || {};
        const key = (x) => String(x).toLowerCase().replace(/\s+/g, "_");
        const cur = [["cleaning_mode", "Tilstand", "mdi:robot-vacuum"], ["suction_level", "Sugestyrke", "mdi:fan"], ["mop_pad_humidity", "Fugtighed", "mdi:water-percent"], ["cleaning_route", "Rute", "mdi:map-marker-path"]]
          .filter(([k]) => va[k] != null).map(([k, t, ic]) => `<div class="now">${icon(ic)}<small>${t}</small><b>${esc(label(key(va[k])))}</b></div>`).join("");
        body = cur ? `<div class="nows">${cur}</div><p class="note">${icon("mdi:cellphone-cog")}Skift valgene i Dreamehome-appen for denne model.</p>` : `<p class="muted">Ingen valg fra integrationen.</p>`;
      } else {
        body = (cgOk ? `<button class="st-switch ${cgOn ? "on" : ""}" data-cg="${esc(sel("cleangenius"))}"><span class="mi">${icon("mdi:auto-fix")}</span><span><b>CleanGenius</b><small>${cgOn ? "Robotten vælger selv styrke og fugt" : "Fra – du vælger selv herunder"}</small></span><i></i></button>` : "")
          + (tiles && !cgOn ? `<div class="st-modes">${tiles}</div>` : "")
          + (steps && !cgOn ? `<div class="st-steps">${steps}</div>` : "");
      }
      return `<div class="st-bh"><h3>Sådan gør den rent</h3>${modeOk ? `<span>${esc(MODE_TEXT[mode.state] || label(mode.state))}</span>` : ""}</div>${body}`;
    },

    _stStation() {
      const base = this._v(this._s("self_wash_base_status"));
      const dry = this._num(this._s("drying_progress"));
      const low = this._v(this._s("low_water_warning"));
      const tanks = TANKS.filter(([k]) => this._ok(this._s(k))).map(([k, t, ic]) => {
        const v = this._v(this._s(k));
        const bad = this._isBad(v);
        return `<div class="st-tank ${bad ? "bad" : ""}" style="--tc:${TANK_COLOR[k] || "var(--st-ac)"}"><div class="vessel"><i></i>${icon(ic)}</div><b>${esc(TANK_SHORT[k] || t)}</b><small>${esc(label(v))}</small></div>`;
      }).join("");
      const c = this._config;
      let power = "";
      if (c.power && this._ok(c.power)) {
        const w = this._num(c.power), today = this._num(c.energy_today), month = this._num(c.energy_month);
        const plug = c.plug ? this._v(c.plug) : "";
        const rest = [Number.isFinite(today) ? `${this._stNum(today, 2)} kWh i dag` : "", Number.isFinite(month) ? `${this._stNum(month, 1)} kWh denne måned` : ""].filter(Boolean).join(" · ");
        power = `<button class="st-power" data-more="${esc(c.power)}">${icon("mdi:power-plug-outline")}<span><b>${esc(c.power_label || "Stikket")}${plug === "on" ? " · tændt" : plug === "off" ? " · slukket" : ""} · ${Number.isFinite(w) ? Math.round(w) : "—"} W</b>${rest ? `<small>${esc(rest)}</small>` : ""}</span></button>`;
      }
      const acts = STATION_ACTIONS.filter(([k], i, a) => can(this, this._id("button", k)) && a.findIndex((x) => x[1] === a[i][1] && can(this, this._id("button", x[0]))) === i)
        .slice(0, 3).map(([k, t, ic]) => `<button class="st-btn" data-press="${esc(this._id("button", k))}">${icon(ic)}<span>${esc(t)}</span></button>`).join("");
      return `<div class="st-bh"><h3>Stationen</h3>${base && !OFF.has(base) ? `<span>${esc(label(base))}</span>` : ""}</div>
        ${this._isBad(low) ? `<p class="note bad">${icon("mdi:water-alert")}${esc(label(low))}</p>` : ""}
        ${tanks ? `<div class="st-tanks">${tanks}</div>` : `<p class="muted">Ingen tank-data</p>`}
        ${Number.isFinite(dry) ? `<div class="st-dry"><span style="--p:${dry}">${dry} %</span>Tørrer moppen</div>` : ""}
        ${power}${acts ? `<div class="st-acts">${acts}</div>` : ""}`;
    },

    _stWear() {
      const now = Date.now();
      const rows = PARTS.map(([k, name, r, ic]) => {
        const pct = this._num(this._s(`${k}_left`));
        if (!Number.isFinite(pct)) return "";
        const hrs = this._num(this._s(`${k}_time_left`));
        const id = this._id("button", r);
        const has = can(this, id);
        const p = Math.max(0, Math.min(100, pct));
        const tone = p <= 10 ? "bad" : p <= 25 ? "warn" : "ok";
        const asking = this._confirm === id && this._confirmUntil > now;
        const done = this._done === id;
        const elapsed = asking ? CONFIRM_MS - (this._confirmUntil - now) : 0;
        const sub = asking ? "Tryk igen for at nulstille" : done ? "Nulstillet ✓" : Number.isFinite(hrs) ? `${Math.round(hrs)} t tilbage` : `${pct} % tilbage`;
        const ring = `<span class="ring"><svg viewBox="0 0 36 36"><circle class="tr" cx="18" cy="18" r="15.5"/><circle class="fl" cx="18" cy="18" r="15.5" pathLength="100" stroke-dasharray="${p} 100"/>${asking ? `<circle class="cdr" cx="18" cy="18" r="15.5" pathLength="100" style="animation-delay:-${Math.max(0, elapsed)}ms"/>` : ""}</svg><b ${asking ? "data-cd" : ""}>${asking ? secondsLeft(this._confirmUntil, now) : `${Math.round(pct)}%`}</b></span>`;
        const inner = `${ring}<span class="wt"><b>${esc(name)}</b><small>${esc(sub)}</small></span>`;
        return has
          ? `<button class="st-wr ${tone} ${asking ? "ask" : ""} ${done ? "done" : ""}" data-reset="${esc(id)}" aria-label="${esc(asking ? `Tryk igen for at nulstille ${name}` : `Nulstil ${name}`)}">${inner}</button>`
          : `<div class="st-wr ${tone}">${inner}</div>`;
      }).filter(Boolean);
      if (!rows.length) return "";
      return `<div class="st-bh"><h3>Slid og vedligehold</h3><span class="st-hint">Tryk på en del – og igen inden 5 sek. – for at nulstille den</span></div><div class="st-wears">${rows.join("")}</div>`;
    },

    _stMore() {
      const sel = (k) => this._id("select", k);
      const pick = (k, title) => {
        const st = this._st(sel(k));
        if (!st || OFF.has(st.state)) return "";
        const opts = (st.attributes.options || []).filter((o) => o !== "unavailable");
        return `<label class="more"><span>${title}</span><select data-mode="${esc(sel(k))}">${opts.map((o) => `<option value="${esc(o)}" ${o === st.state ? "selected" : ""}>${esc(label(o))}</option>`).join("")}</select></label>`;
      };
      const extra = [...STEPS.filter(([k]) => this._ok(sel(k))).slice(3), ...MORE].map(([k, t]) => pick(k, t)).join("");
      const count = this._num(this._s("cleaning_count")), area = this._num(this._s("total_cleaned_area")), time = this._num(this._s("total_cleaning_time"));
      const fw = this._v(this._s("firmware_version")), first = this._v(this._s("first_cleaning_date"));
      const stats = [Number.isFinite(count) && [`${count}`, "ture i alt"], Number.isFinite(area) && [`${area} m²`, "gjort rent"],
        Number.isFinite(time) && [time >= 120 ? `${Math.round(time / 60)} t` : `${time} min`, "tid i alt"],
        !OFF.has(first) && [String(first).slice(0, 10), "første tur"]].filter(Boolean);
      const sum = stats.map(([v, l]) => `${v} ${l}`).join(" · ");
      return `<summary>${icon("mdi:tune-variant")}<b>Flere indstillinger og historik</b><span>${esc(sum)}</span>${icon("mdi:chevron-down")}</summary>
        <div class="st-morebody">${extra ? `<div class="mores">${extra}</div>` : ""}
        ${stats.length ? `<div class="st-stats">${stats.map(([v, l]) => `<div><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join("")}</div>` : ""}
        <p class="muted fw">Firmware ${esc(OFF.has(fw) ? "—" : fw)}</p></div>`;
    },

    /** First tap on a wear ring: 5 s window with a countdown. Second tap inside it presses the reset button. */
    _stReset(id) {
      clearTimeout(this._confirmT);
      clearInterval(this._cdTimer);
      if (this._confirm === id && this._confirmUntil > Date.now()) {
        this._confirm = "";
        this._call("button", "press", { entity_id: id });
        this._done = id;
        clearTimeout(this._doneT);
        this._doneT = setTimeout(() => { this._done = ""; this._refresh(); }, 3000);
        return this._refresh();
      }
      this._confirm = id;
      this._confirmUntil = Date.now() + CONFIRM_MS;
      this._confirmT = setTimeout(() => { this._confirm = ""; clearInterval(this._cdTimer); this._refresh(); }, CONFIRM_MS);
      this._cdTimer = setInterval(() => {
        const el = this.shadowRoot?.querySelector("[data-cd]");
        if (!this.isConnected || !el) return clearInterval(this._cdTimer);
        el.textContent = String(secondsLeft(this._confirmUntil));
      }, 200);
      return this._refresh();
    },
  };
}

export const STUDIO_STYLE = `
:host([studio]){--st-ac:var(--dashboard-accent,var(--primary-color,#2bb8ff));--st-ok:var(--battery-good,var(--dashboard-success,var(--success-color,#2fe09a)));--st-warn:var(--dashboard-warning,var(--warning-color,#ffbe5c));--st-bad:var(--dashboard-danger,var(--error-color,#ff5d7a));
  --st-hair:color-mix(in srgb,var(--primary-text-color) 9%,transparent);--st-tile:color-mix(in srgb,var(--card-background-color,#1c1d1f) 62%,transparent);--st-sub:color-mix(in srgb,var(--primary-text-color) 4.5%,transparent);
  --st-edge:var(--dashboard-button-neutral-border,var(--st-hair));--st-on-bg:var(--dashboard-tab-selected-bg,color-mix(in srgb,var(--st-ac) 16%,transparent));--st-on-edge:var(--dashboard-tab-selected-border,var(--st-ac));
  --st-on-text:var(--primary-background-color,#fff);--ink:var(--primary-text-color);--mute:var(--secondary-text-color);font-family:inherit}
@supports (color:contrast-color(red)){:host([studio]){--st-on-text:contrast-color(var(--st-ac))}}
:host([studio]) .st{gap:16px;padding:20px;border-radius:calc(var(--ha-card-border-radius,16px) + 10px);background:var(--dashboard-card-bg,var(--ha-card-background,var(--card-background-color)));border:1px solid var(--st-edge);box-shadow:var(--ha-card-box-shadow,none)}
:host([studio][embedded]) .st{padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.st button{transition:background-color .18s,border-color .18s,transform .12s}.st button:active{transform:scale(.97)}
.st h2{margin:0;font-size:clamp(22px,3.2cqw,30px);font-weight:800;letter-spacing:-.02em;line-height:1.1}
.st h3{margin:0;font-size:16px;font-weight:800;letter-spacing:-.01em}
.st-head{display:flex;align-items:center;justify-content:space-between;gap:12px 24px;flex-wrap:wrap}
.st-id{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;min-width:0}
.st-pill{display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:999px;font-size:13px;font-weight:750;border:1px solid color-mix(in srgb,var(--pc,var(--st-ok)) 50%,transparent);background:color-mix(in srgb,var(--pc,var(--st-ok)) 14%,transparent)}
.st-pill i{width:8px;height:8px;border-radius:50%;background:var(--pc,var(--st-ok))}.st-pill em{font-style:normal;font-weight:600;color:var(--mute);padding-left:8px;border-left:1px solid var(--st-hair)}
.st-pill.live{--pc:var(--st-ac)}.st-pill.live i{animation:blink 1.6s ease-in-out infinite}.st-pill.warn{--pc:var(--st-warn)}.st-pill.bad{--pc:var(--st-bad)}
.st-kpis{display:flex;flex-wrap:wrap;gap:8px 0}.st-kpis div{padding:0 18px;border-left:1px solid var(--st-hair);min-width:0}.st-kpis div:first-child{border-left:0;padding-left:0}
.st-kpis small{display:block;font-size:11px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}.st-kpis b{display:block;margin-top:2px;font-size:14.5px;font-weight:750;white-space:nowrap}.st-kpis .warn b{color:var(--st-warn)}
.st-prog{height:4px;border-radius:4px;overflow:hidden;background:var(--st-sub)}.st-prog[hidden]{display:none}.st-prog i{display:block;height:100%;border-radius:4px;background:var(--st-ac);transition:width .6s}
.st-grid{display:grid;grid-template-columns:minmax(0,1.18fr) minmax(0,1fr);gap:16px;align-items:stretch}
.st-right{display:flex;flex-direction:column;gap:16px;min-width:0}.st-right>.st-card{flex:1 1 auto}
.st-card{display:flex;flex-direction:column;gap:14px;min-width:0;padding:18px;border-radius:22px;background:var(--st-tile);border:1px solid var(--st-edge)}
.st-bh{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.st-bh>span{font-size:13px;font-weight:700;color:var(--st-ac)}.st-bh .st-hint{font-weight:600;color:var(--mute)}
.st-presets{display:flex;flex-wrap:wrap;gap:7px}.st-presets:empty{display:none}
.st-chip{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 13px;border-radius:999px;background:var(--st-sub);border:1px solid var(--st-hair);font-size:13px;font-weight:700;color:var(--mute)}
.st-chip ha-icon{--mdc-icon-size:17px;color:var(--st-ac)}.st-chip.on{background:var(--st-on-bg);border-color:var(--st-on-edge);color:var(--ink)}
.st-stage{position:relative;flex:1 1 0;min-height:340px;display:grid;place-items:center;padding:10px;border-radius:18px;container-type:size;overflow:hidden;
  background:radial-gradient(65% 65% at 50% 50%,color-mix(in srgb,var(--st-ac) 9%,transparent),transparent 72%),var(--st-sub);border:1px solid var(--st-hair)}
.st-stage .map{width:min(100cqw,calc(100cqh * var(--ratio,1)));height:auto;aspect-ratio:var(--ratio,1);margin:0}
.st-stage .map img{filter:drop-shadow(0 10px 22px rgba(0,0,0,.18))}:host([dark]) .st-stage .map img{filter:brightness(.82) saturate(.88) drop-shadow(0 12px 24px rgba(0,0,0,.5))}
.st-stage .route{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.st-stage .route polyline{fill:none;stroke:var(--st-ac);stroke-width:1.3;stroke-dasharray:2.4 1.8;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke;stroke-width:3}
.st-stage .pin.on{background:var(--st-ac);color:var(--st-on-text);box-shadow:0 0 0 3px var(--card-background-color,#111),0 8px 20px rgba(0,0,0,.35)}
.st-stage .pin.on span::before{display:none}.st-stage .pin.on b{display:inline-grid;place-items:center;width:19px;height:19px;border-radius:50%;background:var(--st-on-text);color:var(--st-ac);font-size:11px;font-weight:900}
.st-stage .charger{background:var(--st-ok);color:#fff;border:0;border-radius:50%;box-shadow:0 0 0 4px color-mix(in srgb,var(--st-ok) 28%,transparent)}
.st-stage .bot{box-shadow:0 0 0 3px var(--st-ac),0 6px 16px rgba(0,0,0,.5)}.st-stage .bot i{border-bottom-color:var(--st-ac)}.st-stage .bot.run::after{border-color:var(--st-ac)}
.st-rooms{display:flex;flex-wrap:wrap;gap:7px}
.st-room{display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:0 13px;border-radius:12px;background:var(--st-sub);border:1px solid var(--st-hair);font-size:13px;font-weight:650;color:var(--mute)}
.st-room b{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--st-ac);color:var(--st-on-text);font-size:11px;font-weight:900}
.st-room.on{background:var(--st-on-bg);border-color:var(--st-on-edge);color:var(--ink);font-weight:750}
.st-cta{display:flex;gap:8px}
.st-go{flex:1;display:flex;align-items:center;justify-content:center;gap:9px;min-height:52px;padding:0 16px;border-radius:15px;background:var(--st-ac);color:var(--st-on-text);font-size:15px;font-weight:800;box-shadow:0 8px 22px color-mix(in srgb,var(--st-ac) 30%,transparent)}
.st-go ha-icon{--mdc-icon-size:22px}.st-go.ghost{background:var(--st-sub);color:var(--ink);box-shadow:none;border:1px solid var(--st-hair)}
.st-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:52px;padding:0 15px;border-radius:15px;background:var(--st-sub);border:1px solid var(--st-hair);font-size:13px;font-weight:700}
.st-btn ha-icon{--mdc-icon-size:19px;color:var(--st-ac)}
.st-switch{display:flex;align-items:center;gap:12px;width:100%;padding:11px 13px;border-radius:15px;background:var(--st-sub);border:1px solid var(--st-hair);text-align:left}
.st-switch>span:nth-child(2){flex:1;min-width:0}.st-switch b{display:block;font-size:14px}.st-switch small{display:block;font-size:12px;color:var(--mute)}
.st-switch>i{flex:none;position:relative;width:40px;height:24px;border-radius:24px;background:color-mix(in srgb,var(--primary-text-color) 18%,transparent)}
.st-switch>i::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .18s}
.st-switch.on{background:var(--st-on-bg);border-color:var(--st-on-edge)}.st-switch.on>i{background:var(--st-ac)}.st-switch.on>i::after{transform:translateX(16px)}
.mi{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:11px;background:color-mix(in srgb,var(--st-ac) 14%,transparent);color:var(--st-ac)}.mi ha-icon{--mdc-icon-size:19px}
.st-modes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.st-mode{display:flex;align-items:center;gap:10px;min-width:0;padding:10px 11px;border-radius:15px;background:var(--st-sub);border:1px solid var(--st-hair);text-align:left}
.st-mode b{display:block;font-size:13.5px;font-weight:750}.st-mode small{display:block;font-size:11.5px;color:var(--mute)}.st-mode.on{background:var(--st-on-bg);border-color:var(--st-on-edge)}
.st-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.st .step{padding:11px 12px;border-radius:14px;background:var(--st-sub);border:1px solid var(--st-hair)}
.st .bars .lvl.fill i{background:var(--st-ac)}.st .bars .lvl.cur i{box-shadow:0 0 12px color-mix(in srgb,var(--st-ac) 50%,transparent)}.st .levels{height:30px}
.st .drops .lvl.fill i{background:var(--blue,var(--st-ac))}.st .lvl i{background:color-mix(in srgb,var(--primary-text-color) 12%,transparent)}
.st .note{background:var(--st-sub);margin:0}.st .note ha-icon{color:var(--st-ac)}
.st-tanks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.st-tank{display:flex;flex-direction:column;align-items:center;gap:5px;padding:12px 6px;border-radius:15px;background:var(--st-sub);border:1px solid var(--st-hair);text-align:center;min-width:0}
.st-tank .vessel{position:relative;width:40px;height:50px;border-radius:12px;overflow:hidden;display:grid;place-items:center;background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);border:1.5px solid color-mix(in srgb,var(--tc) 60%,transparent)}
.st-tank .vessel i{position:absolute;inset:auto 0 0;height:66%;background:var(--tc);opacity:.6}.st-tank .vessel ha-icon{position:relative;--mdc-icon-size:18px;color:var(--ink)}
.st-tank b{max-width:100%;font-size:12px;font-weight:750;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.st-tank small{font-size:11.5px;font-weight:700;color:var(--st-ok)}
.st-tank.bad .vessel{border-color:var(--st-bad)}.st-tank.bad .vessel i{height:16%}.st-tank.bad small{color:var(--st-bad)}
.st-dry{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--mute)}.st-dry span{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;font-size:11px;font-weight:800;color:var(--ink);background:radial-gradient(closest-side,var(--card-background-color,#111) 78%,transparent 80%),conic-gradient(var(--st-ac) calc(var(--p)*1%),var(--st-sub) 0)}
.st-power{display:flex;align-items:center;gap:11px;width:100%;padding:11px 13px;border-radius:14px;text-align:left;background:color-mix(in srgb,var(--st-ac) 9%,transparent);border:1px solid color-mix(in srgb,var(--st-ac) 30%,transparent)}
.st-power ha-icon{--mdc-icon-size:20px;color:var(--st-ac)}.st-power b{display:block;font-size:13.5px;font-weight:750}.st-power small{display:block;font-size:12px;color:var(--mute)}
.st-acts{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}.st-acts .st-btn{min-height:46px;padding:0 10px}
.st-right>.st-card:last-child{justify-content:space-between}
.st-wears{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.st-wr{display:flex;align-items:center;gap:10px;min-width:0;padding:9px 11px;border-radius:15px;background:var(--st-sub);border:1px solid var(--st-hair);text-align:left;--wc:var(--st-ok)}
button.st-wr:hover{border-color:color-mix(in srgb,var(--st-ac) 50%,transparent)}
.st-wr.warn{--wc:var(--st-warn)}.st-wr.bad{--wc:var(--st-bad)}
.st-wr .ring{position:relative;flex:none;width:44px;height:44px;display:grid;place-items:center}
.st-wr svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}.st-wr circle{fill:none;stroke-width:3.4}
.st-wr .tr{stroke:color-mix(in srgb,var(--primary-text-color) 11%,transparent)}.st-wr .fl{stroke:var(--wc);stroke-linecap:round}
.st-wr .ring b{position:relative;font-size:11px;font-weight:800}
.st-wr .wt{min-width:0}.st-wr .wt b{display:block;font-size:13px;font-weight:750;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.st-wr .wt small{display:block;font-size:11.5px;color:var(--mute)}
.st-wr.ask{border-color:var(--st-warn);background:color-mix(in srgb,var(--st-warn) 13%,transparent)}
.st-wr.ask .fl{opacity:.25}.st-wr.ask .cdr{stroke:var(--st-warn);stroke-linecap:round;stroke-dasharray:100 100;animation:stDrain ${CONFIRM_MS}ms linear forwards}
.st-wr.ask .ring b{font-size:17px;color:var(--st-warn)}.st-wr.ask .wt small{color:var(--st-warn);font-weight:700}
.st-wr.done{border-color:var(--st-ok)}.st-wr.done .wt small{color:var(--st-ok);font-weight:700}
@keyframes stDrain{from{stroke-dashoffset:0}to{stroke-dashoffset:100}}
.st-more{border-radius:18px;background:var(--st-tile);border:1px solid var(--st-edge)}
.st-more summary{display:flex;align-items:center;gap:10px;min-height:52px;padding:0 16px;list-style:none;cursor:pointer;font-size:13px}
.st-more summary::-webkit-details-marker{display:none}.st-more summary>ha-icon:first-child{color:var(--mute)}
.st-more summary b{font-size:12px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--mute);white-space:nowrap}
.st-more summary span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.st-more[open] summary>ha-icon:last-child{transform:rotate(180deg)}
.st-morebody{padding:0 16px 16px;display:flex;flex-direction:column;gap:14px}
.st-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px}.st-stats div{padding:11px 12px;border-radius:13px;background:var(--st-sub)}.st-stats b{display:block;font-size:17px}.st-stats small{font-size:12px;color:var(--mute)}
.st select{background:var(--card-background-color);border-color:var(--st-hair)}
@container (max-width:860px){
  .st-grid{grid-template-columns:minmax(0,1fr)}
  .st-stage{flex:none;min-height:0;aspect-ratio:var(--ratio,1);max-height:72vh}
  .st-kpis{width:100%}
  .st-wears{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@container (max-width:520px){
  :host([studio]) .st{padding:12px;gap:12px}:host([studio][embedded]) .st{padding:0}
  .st-card{padding:13px;gap:12px;border-radius:18px}
  .st-kpis div{padding:0 10px}.st-kpis b{font-size:13px}
  .st-pill em{display:none}
  .st-room,.st-chip{min-height:34px;padding:0 10px;font-size:12px}
  .st-go{min-height:48px;font-size:14px}.st-btn{min-height:48px;padding:0 12px}.st-cta .st-btn span{display:none}
  .st-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.st-kpis div,.st-kpis div:first-child{padding:0;border:0}
  .st-steps{gap:6px}.st .step{padding:9px 8px}.st .sh{flex-direction:column;gap:1px;font-size:11.5px}.st-acts{grid-template-columns:repeat(3,minmax(0,1fr))}.st-acts .st-btn{flex-direction:column;gap:3px;min-height:58px;font-size:11.5px}
  .st-wears{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .st-tanks{gap:6px}.st-tank{padding:10px 4px}.st-tank b{font-size:11px}
  .st-more summary span{display:none}
}
`;
