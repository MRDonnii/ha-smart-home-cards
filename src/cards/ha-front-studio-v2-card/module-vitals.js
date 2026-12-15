// V2 Live Vitals Cockpit — Brand-new, animated micro-visualization tiles for
// House Power (3-phase bars), Electricity Price, District Heating/Heat, Pool (waves),
// Ventilation (spinning turbine), Pet Feeder (3 meal dots), Security (shield),
// Power Save (leaf glow), Settings (running appliances), and Compact EV (ring).

import { evalConditions } from "./conditions.js";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const valid = (v) => v !== undefined && v !== null && v !== "" && !["unknown", "unavailable"].includes(String(v).toLowerCase());
const num = (hass, id) => {
  const s = id ? hass?.states?.[id]?.state : undefined;
  const n = valid(s) ? Number(s) : NaN;
  return Number.isFinite(n) ? n : NaN;
};
const str = (hass, id) => (id && valid(hass?.states?.[id]?.state) ? String(hass.states[id].state) : "");
const fmt = (n, d = 1) =>
  Number.isFinite(n) ? n.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—";

function computeTileModel(hass, tile) {
  const preset = tile.preset || "generic";
  const base = {
    name: tile.name || "Status",
    icon: tile.icon || "mdi:circle-outline",
    value: "—",
    sub: "",
    tone: "info", // info | ok | warn | err | accent | purple
    visual: "",
    nav: tile.navigation_path || "",
    entity: tile.entity || "",
  };

  if (preset === "home_energy") {
    const rawW = num(hass, tile.entity);
    const evW = num(hass, tile.vehicle_power_entity);
    const unit = String(hass?.states?.[tile.entity]?.attributes?.unit_of_measurement || "W").toLowerCase();
    let houseW = Number.isFinite(rawW) ? (unit === "kw" ? rawW * 1000 : rawW) : NaN;
    if (Number.isFinite(houseW) && Number.isFinite(evW) && evW > 20) {
      const evUnit = String(hass?.states?.[tile.vehicle_power_entity]?.attributes?.unit_of_measurement || "W").toLowerCase();
      houseW = Math.max(0, houseW - (evUnit === "kw" ? evW * 1000 : evW));
    }
    const kw = Number.isFinite(houseW) ? houseW / 1000 : NaN;
    const daily = num(hass, tile.daily_entity);
    base.value = Number.isFinite(kw) ? `${fmt(kw, 2)} kW` : "—";
    base.sub = Number.isFinite(daily) ? `I dag ${fmt(daily, 1)} kWh` : "Husforbrug";
    base.tone = kw > 4.5 ? "err" : kw > 2.6 ? "warn" : "info";
    const maxP = Number(tile.phase_max) || 5833;
    const phases = (tile.phase_entities || []).map((id) => {
      const w = num(hass, id);
      const pct = Number.isFinite(w) ? Math.max(8, Math.min(100, Math.round((w / maxP) * 100))) : 8;
      const col = pct > 80 ? "#ef4444" : pct > 55 ? "#f59e0b" : "#38bdf8";
      return `<span class="v-pbar"><i style="height:${pct}%;background:${col}"></i></span>`;
    });
    if (phases.length) base.visual = `<div class="v-phases" title="Fase A · B · C">${phases.join("")}</div>`;
    return base;
  }

  if (preset === "electricity_price") {
    const p = num(hass, tile.entity);
    base.value = Number.isFinite(p) ? `${fmt(p, 2)} kr` : "—";
    if (!Number.isFinite(p)) {
      base.sub = "Pris ukendt";
      return base;
    }
    if (p < 1.2) {
      base.tone = "ok";
      base.sub = "Billig strøm nu";
    } else if (p < 2.4) {
      base.tone = "info";
      base.sub = "Normal pris";
    } else if (p < 3.4) {
      base.tone = "warn";
      base.sub = "Dyr strøm";
    } else {
      base.tone = "err";
      base.sub = "Meget dyr strøm";
    }
    const meterPct = Math.max(10, Math.min(100, Math.round((p / 4.2) * 100)));
    base.visual = `<div class="v-bar"><i style="width:${meterPct}%"></i></div>`;
    return base;
  }

  if (preset === "heating") {
    const dhw = str(hass, tile.entity);
    const ch = str(hass, tile.heating_entity);
    const bar = num(hass, tile.pressure_entity);
    const valve = num(hass, tile.valve_entity);
    const daily = num(hass, tile.daily_entity);
    const lowPress = Number.isFinite(bar) && bar < 1.1;
    const active = (Number.isFinite(valve) && valve > 5) || /aktiv|varme|on|heating|kører/i.test(`${dhw} ${ch}`);
    base.tone = lowPress ? "err" : active ? "warn" : "info";
    base.value = Number.isFinite(bar) ? `${fmt(bar, 2)} bar` : dhw || "Klar";
    const parts = [];
    if (Number.isFinite(valve)) parts.push(`Ventil ${Math.round(valve)}%`);
    if (Number.isFinite(daily)) parts.push(`${fmt(daily, 1)} kWh`);
    base.sub = lowPress ? "Lavt anlægstryk!" : parts.join(" · ") || ch || dhw || "Fjernvarme";
    const pct = Number.isFinite(valve) ? Math.max(4, Math.min(100, Math.round(valve))) : active ? 65 : 10;
    base.visual = `<div class="v-heat-wave${active ? " on" : ""}"><div class="v-bar"><i style="width:${pct}%"></i></div></div>`;
    return base;
  }

  if (preset === "pool") {
    const temp = num(hass, tile.entity);
    const running = str(hass, tile.active_entity) === "on";
    const runtime = str(hass, tile.daily_entity);
    base.value = Number.isFinite(temp) ? `${fmt(temp, 1)} °C` : "—";
    base.sub = running ? `Pumpe kører${runtime ? ` · ${runtime}` : ""}` : str(hass, tile.status_entity) || "Standby";
    base.tone = running ? "info" : "ok";
    base.visual = `<div class="v-wave${running ? " on" : ""}"><span></span><span></span></div>`;
    return base;
  }

  if (preset === "ventilation" || tile.name === "Ventilation") {
    const lvl = num(hass, tile.entity);
    const frost = str(hass, tile.frost_protection_entity) === "on";
    const alarms = (tile.alarm_entities || []).filter((a) => str(hass, a.entity) === "on");
    base.value = Number.isFinite(lvl) ? `Trin ${Math.round(lvl)}` : str(hass, tile.entity) || "—";
    if (alarms.length) {
      base.tone = "err";
      base.sub = alarms[0].name || `${alarms.length} alarm`;
    } else if (frost) {
      base.tone = "info";
      base.sub = "Frostsikring aktiv ❄";
    } else {
      base.tone = lvl > 0 ? "ok" : "info";
      base.sub = lvl > 0 ? "Balanceret luft" : "Slukket";
    }
    const dur = Number.isFinite(lvl) && lvl > 0 ? Math.max(0.75, 4.2 - lvl * 0.55) : 0;
    base.visual = `<span class="v-fan${dur ? " spin" : ""}" style="${dur ? `--fan-dur:${dur}s` : ""}"><ha-icon icon="mdi:fan"></ha-icon></span>`;
    return base;
  }

  if (preset === "pet") {
    const rawMode = str(hass, tile.entity);
    const modeMap = { schedule: "Planlagt", manual: "Manuel", off: "Slukket", auto: "Auto" };
    const mode = modeMap[rawMode.toLowerCase()] || rawMode;
    const err = str(hass, tile.error_entity) === "on";
    const heat = str(hass, tile.heat_entity);
    const meals = (tile.status_entities || []).map((id) => {
      const s = str(hass, id).toLowerCase();
      const done = /fodret|givet|ok|done|færdig|ja/.test(s);
      const skip = /sprunget|nej|pause|fejl/.test(s);
      return done ? "done" : skip ? "warn" : "wait";
    });
    const doneCount = meals.filter((m) => m === "done").length;
    base.tone = err ? "err" : /løbetid|aktiv/i.test(heat) ? "purple" : "ok";
    base.value = err ? "Fejl!" : `${doneCount}/${meals.length || 3} måltider`;
    base.sub = heat && !/nej|ikke|normal|ingen|off|ukendt/i.test(heat) ? `Løbetid · ${heat}` : mode || "Planlagt";
    if (meals.length) {
      base.visual = `<div class="v-meals">${meals
        .map((m, i) => `<i class="m-${m}" title="${["Morgen", "Middag", "Aften"][i] || ""}"></i>`)
        .join("")}</div>`;
    }
    return base;
  }

  if (preset === "security") {
    const unlockedLocks = (tile.lock_entities || []).filter((id) => {
      const s = str(hass, id).toLowerCase();
      return s && s !== "locked";
    });
    const terraceOpen = tile.terrace_lock_entity && str(hass, tile.terrace_lock_entity) === "on";
    const gateRaw = tile.gate_lock_entity ? str(hass, tile.gate_lock_entity) : "";
    const gateUnlocked = tile.gate_lock_entity && (tile.gate_lock_inverted ? gateRaw === "off" : gateRaw === "on");
    const openDoors = (tile.door_entities || []).filter((id) => str(hass, id) === "on");
    const openWin = num(hass, tile.open_count_entity) || 0;
    const alarm = str(hass, tile.alarm_entity);
    const armed = alarm.startsWith("armed");
    const unlockedCount = unlockedLocks.length + (terraceOpen ? 1 : 0) + (gateUnlocked ? 1 : 0);
    const openTotal = openDoors.length + openWin;

    if (openTotal > 0) {
      base.tone = "err";
      base.value = `${openTotal} åben`;
      base.sub = unlockedCount ? `${unlockedCount} ulåst` : "Dør/vindue åben";
    } else if (unlockedCount > 0) {
      base.tone = "warn";
      base.value = `${unlockedCount} ulåst`;
      base.sub = armed ? "Alarm tilkoblet" : "Alt lukket";
    } else {
      base.tone = "ok";
      base.value = armed ? "Sikret" : "Alt låst";
      base.sub = armed ? "Alarm til" : "Alt lukket";
    }
    return base;
  }

  if (preset === "settings") {
    const edit = str(hass, tile.entity) === "on";
    const offAuto = num(hass, tile.off_count_entity);
    const apps = (tile.appliance_entities || []).filter((id) => str(hass, id) === "on");
    if (edit) {
      base.tone = "err";
      base.value = "Redigering";
      base.sub = "Kiosk-tilstand slået fra";
    } else if (apps.length) {
      base.tone = "accent";
      base.value = `${apps.length} maskine${apps.length > 1 ? "r" : ""}`;
      base.sub = "Kører lige nu";
    } else if (Number.isFinite(offAuto) && offAuto > 0) {
      base.tone = "warn";
      base.value = `${Math.round(offAuto)} slukket`;
      base.sub = "Automationer pauset";
    } else {
      base.tone = "info";
      base.value = "Normal";
      base.sub = "Kontrolcenter";
    }
    return base;
  }

  if (preset === "vehicle" || tile.name === "Bil") {
    const soc = num(hass, tile.entity);
    base.value = Number.isFinite(soc) ? `${Math.round(soc)} %` : "—";
    base.sub = "Elbil";
    base.tone = soc < 20 ? "err" : soc < 40 ? "warn" : "ok";
    const pct = Number.isFinite(soc) ? Math.max(4, Math.min(100, Math.round(soc))) : 0;
    base.visual = `<div class="v-bar"><i style="width:${pct}%"></i></div>`;
    return base;
  }

  // Generic / Sparetilstand
  const st = str(hass, tile.entity);
  const sec = str(hass, tile.secondary_entity);
  base.value = st || "—";
  base.sub = sec || "";
  if (/til|aktiv|on/i.test(st)) base.tone = "ok";
  return base;
}

export class VitalsRowV2Controller {
  constructor(rootEl, tiles, maxCols, onNavigate, onMoreInfo) {
    this.root = rootEl;
    this.tiles = Array.isArray(tiles) ? tiles : [];
    this.maxCols = Number(maxCols) || 4;
    this.onNavigate = onNavigate;
    this.onMoreInfo = onMoreInfo;
    this.built = false;
  }

  mount() {
    if (this.built) return;
    this.built = true;
    this.root.innerHTML = `<div class="vitals-grid">${this.tiles
      .map(
        (t, i) => `
          <button class="vital-tile tone-info" type="button" data-idx="${i}">
            <div class="vt-top">
              <span class="vt-ic"><ha-icon icon="${esc(t.icon || "mdi:circle-outline")}"></ha-icon></span>
              <span class="vt-name">${esc(t.name || "")}</span>
              <span class="vt-vis"></span>
            </div>
            <div class="vt-val">—</div>
            <div class="vt-sub"></div>
          </button>`,
      )
      .join("")}</div>`;

    this.root.addEventListener("click", (e) => {
      const btn = e.target.closest(".vital-tile");
      if (!btn) return;
      const t = this.tiles[Number(btn.dataset.idx)];
      if (!t) return;
      if (t.navigation_path) this.onNavigate?.(t.navigation_path);
      else if (t.entity) this.onMoreInfo?.(t.entity);
    });
  }

  update(hass) {
    if (!this.built) this.mount();
    const grid = this.root.querySelector(".vitals-grid");
    if (!grid) return 0;

    let visibleCount = 0;
    let lastVisibleBtn = null;

    this.tiles.forEach((tile, i) => {
      const btn = grid.querySelector(`.vital-tile[data-idx="${i}"]`);
      if (!btn) return;
      const conds = tile.visibility || tile.conditions;
      const show = evalConditions(hass, conds);
      btn.hidden = !show;
      btn.classList.remove("span-mobile");
      if (!show) return;

      visibleCount++;
      lastVisibleBtn = btn;
      const m = computeTileModel(hass, tile);
      const cls = `vital-tile tone-${m.tone}`;
      if (btn.className !== cls) btn.className = cls;

      const valEl = btn.querySelector(".vt-val");
      if (valEl && valEl.textContent !== m.value) valEl.textContent = m.value;
      const subEl = btn.querySelector(".vt-sub");
      if (subEl && subEl.textContent !== m.sub) subEl.textContent = m.sub;
      const visEl = btn.querySelector(".vt-vis");
      if (visEl && visEl.dataset.sig !== m.visual) {
        visEl.dataset.sig = m.visual;
        visEl.innerHTML = m.visual;
      }
    });

    const cols = Math.max(1, Math.min(this.maxCols, visibleCount));
    grid.style.setProperty("--v-cols", String(cols));
    if (lastVisibleBtn && visibleCount % 2 === 1 && visibleCount > 1) {
      lastVisibleBtn.classList.add("span-mobile");
    }
    return visibleCount;
  }
}
