// V2 Family Avatars (with animated SVG battery rings + Waze travel time)
// & V2 EV / Vehicle Cockpit (animated charging cable power pulses + live 1-tap controls).
import { EV_MODE_NAMES } from "../../shared/ev-words.js";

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

function firstValidEntity(hass, list) {
  const arr = Array.isArray(list) ? list : list ? [list] : [];
  for (const id of arr) {
    if (hass?.states?.[id]) return id;
  }
  return arr[0] || "";
}

export class FamilyV2Controller {
  constructor(rootEl, config, onNavigate, onMoreInfo) {
    this.root = rootEl;
    this.persons = Array.isArray(config?.persons) ? config.persons : [];
    this.onNavigate = onNavigate;
    this.onMoreInfo = onMoreInfo;
    this.built = false;
  }

  mount() {
    if (this.built) return;
    this.built = true;
    const r = 24;
    const circ = (2 * Math.PI * r).toFixed(1);
    this.circ = Number(circ);

    this.root.innerHTML = `<div class="fam-grid">${this.persons
      .map(
        (p, i) => `
          <button class="fam-card" type="button" data-idx="${i}">
            <div class="fam-av-wrap">
              <svg class="fam-ring" viewBox="0 0 56 56" aria-hidden="true">
                <circle class="fam-ring-bg" cx="28" cy="28" r="${r}"/>
                <circle class="fam-ring-fg" cx="28" cy="28" r="${r}" stroke-dasharray="${circ}" stroke-dashoffset="${circ}"/>
              </svg>
              <div class="fam-av">
                <img class="fam-img" alt="${esc(p.name || "")}" hidden />
                <span class="fam-init">${esc((p.name || "?").slice(0, 1).toUpperCase())}</span>
              </div>
              <span class="fam-bat-pill"></span>
            </div>
            <div class="fam-info">
              <div class="fam-name">${esc(p.name || "")}</div>
              <div class="fam-loc"><i class="fam-dot"></i><span class="fam-loc-txt">—</span></div>
              <div class="fam-meta"></div>
            </div>
          </button>`,
      )
      .join("")}</div>`;

    this.root.addEventListener("click", (e) => {
      const card = e.target.closest(".fam-card");
      if (!card) return;
      const p = this.persons[Number(card.dataset.idx)];
      if (!p) return;
      if (p.navigation_path) this.onNavigate?.(p.navigation_path);
      else if (p.entity) this.onMoreInfo?.(p.entity);
    });
  }

  update(hass) {
    if (!this.built) this.mount();
    this.persons.forEach((p, i) => {
      const card = this.root.querySelector(`.fam-card[data-idx="${i}"]`);
      if (!card) return;
      const ent = hass?.states?.[p.entity];
      const st = String(ent?.state || "").toLowerCase();
      const isHome = st === "home";
      const pic = ent?.attributes?.entity_picture || "";

      const img = card.querySelector(".fam-img");
      const init = card.querySelector(".fam-init");
      if (img && init) {
        if (pic) {
          img.hidden = false;
          init.hidden = true;
          if (img.getAttribute("src") !== pic) img.setAttribute("src", pic);
        } else {
          img.hidden = true;
          init.hidden = false;
        }
      }

      const bat = num(hass, p.battery);
      const chgRaw = str(hass, p.charging).toLowerCase();
      const charging = /charging|oplad|full|on/.test(chgRaw);
      const pct = Number.isFinite(bat) ? Math.max(0, Math.min(100, Math.round(bat))) : 0;
      const batCol = charging ? "#38bdf8" : pct <= 20 ? "#ef4444" : pct <= 40 ? "#f59e0b" : "#34d399";

      const ring = card.querySelector(".fam-ring-fg");
      if (ring) {
        const offset = this.circ * (1 - pct / 100);
        ring.style.strokeDashoffset = offset.toFixed(1);
        ring.style.stroke = batCol;
      }
      const batPill = card.querySelector(".fam-bat-pill");
      if (batPill) {
        batPill.textContent = Number.isFinite(bat) ? `${charging ? "⚡" : ""}${pct}%` : "";
        batPill.hidden = !Number.isFinite(bat);
        batPill.style.color = batCol;
      }

      card.classList.toggle("is-home", isHome);
      card.classList.toggle("is-charging", charging);

      const city = str(hass, p.city);
      const hasNamedZone = valid(ent?.state) && st !== "home" && st !== "not_home";
      const locTxt = isHome
        ? p.home_label || "Hjemme"
        : hasNamedZone
          ? ent.state
          : city || "Ude";
      const locEl = card.querySelector(".fam-loc-txt");
      if (locEl && locEl.textContent !== locTxt) locEl.textContent = locTxt;

      const dist = num(hass, p.distance);
      const distUnit = hass?.states?.[p.distance]?.attributes?.unit_of_measurement || "m";
      const distKm = Number.isFinite(dist) ? (distUnit === "m" ? dist / 1000 : dist) : NaN;
      const travel = num(hass, p.travel_time);
      const metaParts = [];
      if (!isHome && Number.isFinite(distKm) && distKm >= 0.3) {
        metaParts.push(`${distKm.toLocaleString("da-DK", { maximumFractionDigits: 1 })} km`);
      }
      if (!isHome && Number.isFinite(travel) && travel >= 1) {
        metaParts.push(`${Math.round(travel)} min`);
      }
      const metaTxt = isHome ? "Hjemme" : metaParts.join(" · ") || "På farten";
      const metaEl = card.querySelector(".fam-meta");
      if (metaEl && metaEl.textContent !== metaTxt) metaEl.textContent = metaTxt;
    });
  }
}

export class EvCockpitV2Controller {
  constructor(rootEl, config, onNavigate) {
    this.root = rootEl;
    this.cfg = config || {};
    this.onNavigate = onNavigate;
    this.hass = null;
    this.built = false;
  }

  mount() {
    if (this.built) return;
    this.built = true;
    const name = this.cfg.name || "Elbil";
    const chargerLbl = this.cfg.charger_label || "Lader";

    this.root.innerHTML = `
      <div class="ev-v2">
        <div class="ev-top" data-ev-nav="1">
          <div class="ev-left">
            <div class="ev-title-row">
              <strong class="ev-name">${esc(name)}</strong>
              <span class="ev-state-pill">Standby</span>
            </div>
            <div class="ev-soc-row">
              <span class="ev-soc">—</span>
              <span class="ev-range">— km</span>
            </div>
            <div class="ev-bat-bar"><div class="ev-bat-fill"></div></div>
            <div class="ev-sub-row">
              <span class="ev-sub-1">${esc(chargerLbl)}</span>
              <span class="ev-sub-2"></span>
            </div>
          </div>

          <div class="ev-scene" aria-hidden="true">
            <svg class="ev-svg" viewBox="0 0 210 92">
              <defs>
                <linearGradient id="evBody" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#e2e8f0" stop-opacity=".95"/>
                  <stop offset="55%" stop-color="#94a3b8" stop-opacity=".85"/>
                  <stop offset="100%" stop-color="#475569" stop-opacity=".9"/>
                </linearGradient>
                <linearGradient id="evGlass" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#0f172a"/>
                  <stop offset="55%" stop-color="#1e293b"/>
                  <stop offset="100%" stop-color="#334155"/>
                </linearGradient>
              </defs>
              <!-- Wallbox & Animated Power Cable -->
              <rect class="ev-wallbox" x="6" y="18" width="16" height="28" rx="4" fill="#1e293b" stroke="rgba(148,163,184,.45)" stroke-width="1.2"/>
              <circle class="ev-wb-led" cx="14" cy="28" r="2.6" fill="#38bdf8"/>
              <path class="ev-cable-base" d="M22 36 C32 36, 30 62, 46 62 L56 62 C64 62, 66 50, 74 49" fill="none" stroke="rgba(148,163,184,.35)" stroke-width="2.6" stroke-linecap="round"/>
              <path class="ev-cable-flow" d="M22 36 C32 36, 30 62, 46 62 L56 62 C64 62, 66 50, 74 49" fill="none" stroke="#38bdf8" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="10 18"/>
              <!-- Ground glow -->
              <ellipse class="ev-glow" cx="134" cy="76" rx="64" ry="7" fill="rgba(56,189,248,.16)"/>
              <!-- Sleek EV silhouette -->
              <path d="M68 58 L72 45 C78 36, 94 27, 118 26 L148 26 C164 27, 178 36, 188 44 L199 48 C203 50, 204 54, 203 60 L199 66 L72 66 Z" fill="url(#evBody)"/>
              <path d="M90 43 C97 34, 111 30, 128 30 L150 30 C162 31, 172 37, 178 43 Z" fill="url(#evGlass)"/>
              <!-- Headlight & Taillight -->
              <path d="M193 49 L202 51 L200 54 L191 52 Z" fill="#e0f2fe"/>
              <path d="M71 48 L77 48 L76 52 L70 52 Z" fill="#fb7185"/>
              <!-- Charge port glow -->
              <circle class="ev-port-glow" cx="75" cy="49" r="4" fill="#38bdf8"/>
              <!-- Wheels -->
              <circle cx="96" cy="66" r="12" fill="#0f172a" stroke="#64748b" stroke-width="2.2"/>
              <circle cx="96" cy="66" r="5" fill="#cbd5e1"/>
              <circle cx="176" cy="66" r="12" fill="#0f172a" stroke="#64748b" stroke-width="2.2"/>
              <circle cx="176" cy="66" r="5" fill="#cbd5e1"/>
            </svg>
          </div>
        </div>

        <div class="ev-actions">
          <button class="ev-btn" type="button" data-act="lock"><ha-icon icon="mdi:lock-outline"></ha-icon><span>Lås</span></button>
          <button class="ev-btn" type="button" data-act="climate"><ha-icon icon="mdi:fan"></ha-icon><span>Klima</span></button>
          <button class="ev-btn" type="button" data-act="port"><ha-icon icon="mdi:ev-plug-type2"></ha-icon><span>Port</span></button>
          <button class="ev-btn" type="button" data-act="sentry"><ha-icon icon="mdi:shield-car"></ha-icon><span>Sentry</span></button>
          <button class="ev-btn" type="button" data-act="flash"><ha-icon icon="mdi:car-light-high"></ha-icon><span>Blink</span></button>
        </div>
      </div>
    `;

    this.root.addEventListener("click", (e) => {
      const btn = e.target.closest(".ev-btn");
      if (btn) {
        e.stopPropagation();
        this._runControl(btn.dataset.act);
        return;
      }
      if (e.target.closest("[data-ev-nav]") && this.cfg.navigation_path) {
        this.onNavigate?.(this.cfg.navigation_path);
      }
    });
  }

  _runControl(act) {
    if (!this.hass) return;
    const ctrl = this.cfg.car_controls || {};
    if (act === "lock") {
      const id = firstValidEntity(this.hass, ctrl.lock);
      if (!id) return;
      const locked = this.hass.states[id]?.state === "locked";
      this.hass.callService("lock", locked ? "unlock" : "lock", { entity_id: id });
    } else if (act === "climate") {
      const id = firstValidEntity(this.hass, ctrl.climate);
      if (!id) return;
      const on = this.hass.states[id]?.state !== "off";
      this.hass.callService("climate", on ? "turn_off" : "turn_on", { entity_id: id });
    } else if (act === "port") {
      const id = firstValidEntity(this.hass, ctrl.charge_port);
      if (!id) return;
      if (id.startsWith("cover.")) {
        const open = this.hass.states[id]?.state === "open";
        this.hass.callService("cover", open ? "close_cover" : "open_cover", { entity_id: id });
      } else {
        this.hass.callService("button", "press", { entity_id: id });
      }
    } else if (act === "sentry") {
      const id = firstValidEntity(this.hass, ctrl.sentry);
      if (!id) return;
      this.hass.callService("switch", "toggle", { entity_id: id });
    } else if (act === "flash") {
      const id = firstValidEntity(this.hass, ctrl.flash);
      if (!id) return;
      this.hass.callService("button", "press", { entity_id: id });
    }
  }

  update(hass) {
    this.hass = hass;
    if (!this.built) this.mount();
    const wrap = this.root.querySelector(".ev-v2");
    if (!wrap) return;
    const e = this.cfg.entities || {};
    const soc = num(hass, e.battery);
    const range = num(hass, e.range);
    const plugged = str(hass, e.charger) === "on";
    const charging = str(hass, e.charging) === "on";
    const rawPower = num(hass, e.charger_power);
    const pUnit = String(hass?.states?.[e.charger_power]?.attributes?.unit_of_measurement || "W").toLowerCase();
    const powerKw = Number.isFinite(rawPower) ? (pUnit === "kw" ? rawPower : rawPower / 1000) : NaN;
    const isCharging = charging || (Number.isFinite(powerKw) && powerKw > 0.15);
    const tempIn = num(hass, e.temperature_inside);
    const smartRaw = str(hass, this.cfg.smart_charge);
    const smartMap = { ...EV_MODE_NAMES, schedule: "Planlagt" };
    const smartMode = smartMap[smartRaw.toLowerCase()] || smartRaw;
    const readyOn = this.cfg.ready_schedule?.weekly && str(hass, this.cfg.ready_schedule.weekly) === "on";
    const readyTime = this.cfg.ready_schedule?.time ? str(hass, this.cfg.ready_schedule.time).slice(0, 5) : "";

    wrap.classList.toggle("is-charging", isCharging);
    wrap.classList.toggle("is-plugged", plugged || isCharging);

    const pill = wrap.querySelector(".ev-state-pill");
    if (pill) {
      pill.textContent = isCharging
        ? `Lader · ${Number.isFinite(powerKw) ? powerKw.toLocaleString("da-DK", { maximumFractionDigits: 1 }) + " kW" : "Aktiv"}`
        : plugged
          ? "Tilsluttet · Klar"
          : "Parkeret";
    }

    const socEl = wrap.querySelector(".ev-soc");
    if (socEl) socEl.textContent = Number.isFinite(soc) ? `${Math.round(soc)}%` : "—";
    const rngEl = wrap.querySelector(".ev-range");
    if (rngEl) rngEl.textContent = Number.isFinite(range) ? `${Math.round(range)} km` : "";

    const fill = wrap.querySelector(".ev-bat-fill");
    if (fill) {
      const pct = Number.isFinite(soc) ? Math.max(2, Math.min(100, soc)) : 0;
      fill.style.width = `${pct}%`;
      fill.style.background = isCharging
        ? "linear-gradient(90deg, #0ea5e9, #34d399)"
        : pct <= 20
          ? "#ef4444"
          : pct <= 40
            ? "#f59e0b"
            : "linear-gradient(90deg, #22c55e, #38bdf8)";
    }

    const sub1 = wrap.querySelector(".ev-sub-1");
    const sub2 = wrap.querySelector(".ev-sub-2");
    if (sub1) {
      const bits = [];
      if (smartMode) bits.push(smartMode);
      if (Number.isFinite(tempIn)) bits.push(`Kabine ${Math.round(tempIn)}°`);
      sub1.textContent = bits.join(" · ") || this.cfg.charger_label || "";
    }
    if (sub2) {
      sub2.textContent = readyOn && readyTime ? `Klar kl. ${readyTime}` : "";
    }

    // Highlight active control states
    const ctrl = this.cfg.car_controls || {};
    const lockId = firstValidEntity(hass, ctrl.lock);
    const climId = firstValidEntity(hass, ctrl.climate);
    const sentId = firstValidEntity(hass, ctrl.sentry);
    const locked = lockId && hass?.states?.[lockId]?.state === "locked";
    const climOn = climId && valid(hass?.states?.[climId]?.state) && hass.states[climId].state !== "off";
    const sentOn = sentId && hass?.states?.[sentId]?.state === "on";

    const lockBtn = wrap.querySelector('[data-act="lock"]');
    if (lockBtn) {
      lockBtn.classList.toggle("active", !locked);
      lockBtn.querySelector("ha-icon")?.setAttribute("icon", locked ? "mdi:lock" : "mdi:lock-open-variant");
      const sp = lockBtn.querySelector("span");
      if (sp) sp.textContent = locked ? "Låst" : "Ulåst";
    }
    wrap.querySelector('[data-act="climate"]')?.classList.toggle("active", Boolean(climOn));
    wrap.querySelector('[data-act="sentry"]')?.classList.toggle("active", Boolean(sentOn));
  }
}
