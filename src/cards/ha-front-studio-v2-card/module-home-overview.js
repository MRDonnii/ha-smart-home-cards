// V2 Home Overview modules:
// 1) ConsumptionV2Controller — Monthly Electricity, District Heating & Water cards
//    with animated water flow wave + CO2 & Protect NVR/HDD telemetry strip.
// 2) RoomsV2Controller — Living 12-room mini-grid with live temp, humidity,
//    heating/AC glow, presence pulse, and active robot indicator.
// 3) CalendarV2Controller — 7-calendar color-coded family timeline (14 days).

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

export class ConsumptionV2Controller {
  constructor(rootEl, config, onNavigate) {
    this.root = rootEl;
    this.cfg = config || {};
    this.onNavigate = onNavigate;
    this.built = false;
  }

  mount() {
    if (this.built) return;
    this.built = true;
    this.root.innerHTML = `
      <div class="cons-v2">
        <div class="cons-grid">
          <button class="cons-card c-elec" type="button" data-nav="${esc(this.cfg.electricity_path || "/energi-overblik/energy")}">
            <div class="cons-top">
              <span class="cons-ic"><ha-icon icon="mdi:lightning-bolt"></ha-icon></span>
              <span class="cons-lbl">Strøm</span>
            </div>
            <div class="cons-val">—</div>
            <div class="cons-cost">— kr</div>
          </button>

          <button class="cons-card c-heat" type="button" data-nav="${esc(this.cfg.heat_path || "/energi-overblik/varme-center")}">
            <div class="cons-top">
              <span class="cons-ic"><ha-icon icon="mdi:fire"></ha-icon></span>
              <span class="cons-lbl">Varme</span>
            </div>
            <div class="cons-val">—</div>
            <div class="cons-cost">— kr</div>
          </button>

          <button class="cons-card c-water" type="button" data-nav="${esc(this.cfg.water_path || "/energi-overblik/vand")}">
            <div class="cons-top">
              <span class="cons-ic"><ha-icon icon="mdi:water"></ha-icon></span>
              <span class="cons-lbl">Vand</span>
              <span class="water-flow-pill" hidden></span>
            </div>
            <div class="cons-val">—</div>
            <div class="cons-cost">— kr</div>
          </button>
        </div>

        <div class="cons-strip">
          <span class="strip-item s-co2"><ha-icon icon="mdi:molecule-co2"></ha-icon><b>—</b></span>
          <span class="strip-item s-nvr"><ha-icon icon="mdi:harddisk"></ha-icon><b>—</b></span>
        </div>
      </div>
    `;

    this.root.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-nav]");
      if (btn?.dataset.nav) this.onNavigate?.(btn.dataset.nav);
    });
  }

  update(hass) {
    if (!this.built) this.mount();
    const c = this.cfg;

    // Electricity
    const elKwh = num(hass, c.monthly_energy_entity);
    const elCost = num(hass, c.electric_month_cost_entity);
    const elUnit = hass?.states?.[c.monthly_energy_entity]?.attributes?.unit_of_measurement || "kWh";
    this.root.querySelector(".c-elec .cons-val").textContent = Number.isFinite(elKwh) ? `${fmt(elKwh, 0)} ${elUnit}` : "—";
    this.root.querySelector(".c-elec .cons-cost").textContent = Number.isFinite(elCost) ? `${fmt(elCost, 0)} kr` : "";

    // District heating
    const htVal = num(hass, c.heat_month_entity);
    const htCost = num(hass, c.heat_month_cost_entity);
    const htUnit = hass?.states?.[c.heat_month_entity]?.attributes?.unit_of_measurement || "kWh";
    this.root.querySelector(".c-heat .cons-val").textContent = Number.isFinite(htVal)
      ? `${fmt(htVal, htUnit.toLowerCase() === "mwh" ? 2 : 0)} ${htUnit}`
      : "—";
    this.root.querySelector(".c-heat .cons-cost").textContent = Number.isFinite(htCost) ? `${fmt(htCost, 0)} kr` : "";

    // Water
    const wtVal = num(hass, c.water_month_entity);
    const wtCost = num(hass, c.water_month_cost_entity);
    const flow = num(hass, c.water_flow_entity);
    const flowUnit = hass?.states?.[c.water_flow_entity]?.attributes?.unit_of_measurement || "L/h";
    const wCard = this.root.querySelector(".c-water");
    wCard.classList.toggle("flowing", Number.isFinite(flow) && flow > 0.05);
    this.root.querySelector(".c-water .cons-val").textContent = Number.isFinite(wtVal) ? `${fmt(wtVal, 1)} m³` : "—";
    this.root.querySelector(".c-water .cons-cost").textContent = Number.isFinite(wtCost) ? `${fmt(wtCost, 0)} kr` : "";
    const fp = this.root.querySelector(".water-flow-pill");
    if (fp) {
      if (Number.isFinite(flow) && flow > 0.05) {
        fp.hidden = false;
        fp.textContent = `${fmt(flow, 1)} ${flowUnit}`;
      } else {
        fp.hidden = true;
      }
    }

    // CO2 + Protect storage/HDD
    const co2 = num(hass, c.co2_entity);
    const co2El = this.root.querySelector(".s-co2");
    if (co2El) {
      co2El.className = `strip-item s-co2 ${co2 > 1000 ? "tone-err" : co2 > 800 ? "tone-warn" : "tone-ok"}`;
      co2El.querySelector("b").textContent = Number.isFinite(co2) ? `CO₂ ${Math.round(co2)} ppm` : "CO₂ —";
    }
    const stor = num(hass, c.storage_entity);
    const hdds = (c.hdd_entities || []).map((id) => str(hass, id));
    const hddBad = hdds.some((s) => s === "on" || s === "problem");
    const nvrEl = this.root.querySelector(".s-nvr");
    if (nvrEl) {
      nvrEl.className = `strip-item s-nvr ${hddBad ? "tone-err" : "tone-ok"}`;
      nvrEl.querySelector("b").textContent = Number.isFinite(stor)
        ? `Protect ${Math.round(stor)}%${hddBad ? " · Diskfejl!" : " · Diske OK"}`
        : "Protect OK";
    }
  }
}

export class RoomsV2Controller {
  constructor(rootEl, config, onNavigate, onMoreInfo) {
    this.root = rootEl;
    this.rooms = Array.isArray(config?.rooms) ? config.rooms : [];
    this.robots = Array.isArray(config?.robots) ? config.robots : [];
    this.navPath = config?.rooms_navigation_path || "/hjem-overblik/cards";
    this.onNavigate = onNavigate;
    this.onMoreInfo = onMoreInfo;
    this.built = false;
  }

  mount() {
    if (this.built) return;
    this.built = true;
    this.root.innerHTML = `<div class="rooms-grid">${this.rooms
      .map(
        (r, i) => `
          <button class="rm-tile${r.outdoor ? " is-outdoor" : ""}" type="button" data-idx="${i}">
            <div class="rm-top">
              <ha-icon icon="${esc(r.icon || "mdi:home-outline")}"></ha-icon>
              <span class="rm-dots">
                <i class="rm-pres" title="Tilstede" hidden></i>
                <i class="rm-heat" title="Varmer" hidden></i>
                <i class="rm-rob" hidden></i>
              </span>
            </div>
            <div class="rm-temp">—</div>
            <div class="rm-name">${esc(r.name || "")}</div>
            <div class="rm-hum"></div>
          </button>`,
      )
      .join("")}</div>`;

    this.root.addEventListener("click", (e) => {
      const btn = e.target.closest(".rm-tile");
      if (!btn) return;
      const r = this.rooms[Number(btn.dataset.idx)];
      if (!r) return;
      const target = r.climate || r.ac || r.temperature;
      if (target) this.onMoreInfo?.(target);
      else this.onNavigate?.(this.navPath);
    });
  }

  update(hass) {
    if (!this.built) this.mount();

    // Map active robots to room names
    const activeRobotRooms = new Map();
    for (const rob of this.robots) {
      const st = str(hass, rob.entity).toLowerCase();
      if (!["cleaning", "mowing", "returning"].includes(st)) continue;
      let rm = rob.room_entity ? str(hass, rob.room_entity) : rob.room || "";
      if (rob.room_map && rob.room_map[rm]) rm = rob.room_map[rm];
      if (rm) activeRobotRooms.set(rm.toLowerCase(), rob.icon || "mdi:robot-vacuum");
    }

    this.rooms.forEach((r, i) => {
      const btn = this.root.querySelector(`.rm-tile[data-idx="${i}"]`);
      if (!btn) return;
      const t = num(hass, r.temperature);
      const hum = num(hass, r.humidity);
      const pres = r.presence && str(hass, r.presence) === "on";
      const climAct = r.climate ? String(hass?.states?.[r.climate]?.attributes?.hvac_action || "").toLowerCase() : "";
      const acAct = r.ac ? String(hass?.states?.[r.ac]?.attributes?.hvac_action || "").toLowerCase() : "";
      const acSt = r.ac ? str(hass, r.ac).toLowerCase() : "";
      const heating = climAct === "heating" || acAct === "heating" || acSt === "heat";
      const cooling = acAct === "cooling" || acSt === "cool";
      const robIcon = activeRobotRooms.get(String(r.name || "").toLowerCase()) || "";

      btn.classList.toggle("is-pres", Boolean(pres));
      btn.classList.toggle("is-heat", heating);
      btn.classList.toggle("is-cool", cooling && !heating);

      const tEl = btn.querySelector(".rm-temp");
      const tTxt = Number.isFinite(t) ? `${fmt(t, 1)}°` : "—";
      if (tEl && tEl.textContent !== tTxt) tEl.textContent = tTxt;

      const hEl = btn.querySelector(".rm-hum");
      const hTxt = Number.isFinite(hum) ? `${Math.round(hum)}%` : r.outdoor ? "Ude" : "";
      if (hEl && hEl.textContent !== hTxt) hEl.textContent = hTxt;

      const pDot = btn.querySelector(".rm-pres");
      if (pDot) pDot.hidden = !pres;
      const htDot = btn.querySelector(".rm-heat");
      if (htDot) htDot.hidden = !(heating || cooling);
      const rDot = btn.querySelector(".rm-rob");
      if (rDot) {
        rDot.hidden = !robIcon;
        if (robIcon && rDot.dataset.ic !== robIcon) {
          rDot.dataset.ic = robIcon;
          rDot.innerHTML = `<ha-icon icon="${esc(robIcon)}"></ha-icon>`;
        }
      }
    });
  }
}

export class CalendarV2Controller {
  constructor(rootEl, config, onNavigate) {
    this.root = rootEl;
    this.calendars = Array.isArray(config?.calendars) ? config.calendars : [];
    this.days = Number(config?.event_days) || 14;
    this.maxEvents = Math.min(12, Number(config?.max_events) || 8);
    this.navPath = config?.calendar_navigation_path || "/hjem-overblik/kalender";
    this.onNavigate = onNavigate;
    this.fetchedAt = 0;
    this.events = [];
    this.built = false;
  }

  mount() {
    if (this.built) return;
    this.built = true;
    this.root.innerHTML = `<div class="cal-v2" role="button" tabindex="0"><div class="cal-empty">Henter kalender…</div></div>`;
    this.root.querySelector(".cal-v2")?.addEventListener("click", () => {
      if (this.navPath) this.onNavigate?.(this.navPath);
    });
  }

  async _fetch(hass) {
    if (!hass?.callApi || !this.calendars.length) return;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const end = new Date(now.getTime() + this.days * 86400000).toISOString();
    const all = [];
    await Promise.all(
      this.calendars.map(async (cal) => {
        try {
          const list = await hass.callApi(
            "GET",
            `calendars/${encodeURIComponent(cal.entity)}?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
          );
          if (!Array.isArray(list)) return;
          for (const ev of list) {
            const rawStart = ev.start?.dateTime || ev.start?.date;
            if (!rawStart) continue;
            const allDay = Boolean(ev.start?.date && !ev.start?.dateTime);
            const dt = allDay ? new Date(`${rawStart}T00:00:00`) : new Date(rawStart);
            if (Number.isNaN(dt.getTime())) continue;
            all.push({
              start: dt,
              allDay,
              summary: ev.summary || "Begivenhed",
              calName: cal.name || "",
              color: cal.color || "#38bdf8",
            });
          }
        } catch (_) {}
      }),
    );
    all.sort((a, b) => a.start.getTime() - b.start.getTime());
    this.events = all.slice(0, this.maxEvents);
    this._renderEvents();
  }

  _renderEvents() {
    const box = this.root.querySelector(".cal-v2");
    if (!box) return;
    if (!this.events.length) {
      box.innerHTML = `<div class="cal-empty">Ingen kommende aftaler de næste ${this.days} dage</div>`;
      return;
    }
    const now = new Date();
    const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const todayK = dayKey(now);
    const tomK = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));

    const labelFor = (d) => {
      const k = dayKey(d);
      if (k === todayK) return "I dag";
      if (k === tomK) return "I morgen";
      return d.toLocaleDateString("da-DK", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
    };

    const html = this.events
      .map((ev) => {
        const hh = String(ev.start.getHours()).padStart(2, "0");
        const mm = String(ev.start.getMinutes()).padStart(2, "0");
        const timeTxt = ev.allDay ? "Hele dagen" : `${hh}:${mm}`;
        return `
          <div class="cal-row">
            <span class="cal-bar" style="background:${esc(ev.color)}"></span>
            <div class="cal-when">
              <span class="cal-day">${esc(labelFor(ev.start))}</span>
              <span class="cal-time">${esc(timeTxt)}</span>
            </div>
            <div class="cal-main">
              <strong class="cal-title">${esc(ev.summary)}</strong>
              <span class="cal-src">${esc(ev.calName)}</span>
            </div>
          </div>`;
      })
      .join("");
    if (box.dataset.sig !== html) {
      box.dataset.sig = html;
      box.innerHTML = html;
    }
  }

  update(hass) {
    if (!this.built) this.mount();
    const now = Date.now();
    if (!this.fetchedAt || now - this.fetchedAt > 5 * 60 * 1000) {
      this.fetchedAt = now;
      if (hass?.callApi) this._fetch(hass);
      else if (Array.isArray(hass?.__mockEvents)) {
        this.events = hass.__mockEvents;
        this._renderEvents();
      }
    }
  }
}
