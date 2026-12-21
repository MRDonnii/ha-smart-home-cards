import { chartHover, nearestPoint, hoverTime } from "../../shared/chart-hover.js";
import { onEnter, reveal, animOn } from "../../shared/entry-anim.js";
import { editorConfigChanged } from "../../shared/editor-config.js";
import {
  AC_FAN_LABELS,
  AC_MODE_ICONS,
  AC_MODE_LABELS,
  AIR_COLORS,
  DOMAIN_ICONS,
  PROFILE_ICONS,
  arr,
  clamp,
  esc,
  evaluateEnvironment,
  evaluateRoom,
  formatNum,
  formatTemp,
  formatWatts,
  niceName,
  normalizeItem,
  summarizeHouse,
} from "./room-model.js";
import {
  buildAcWindTunnelSvg,
  buildChartSvg,
  buildCo2ChartSvg,
  buildMiniGaugeSvg,
  buildOrbitalThermostatSvg,
  buildRoomDioramaSvg,
  buildThermalFlowSvg,
  co2Zone,
  summarizeCo2History,
} from "./room-scenes.js";
import { CARD_STYLE, MODAL_STYLE } from "./room-styles.js";
import { renderApplianceMachineSvg } from "../ha-appliances-card/appliances-svg.js";
import { formatKr, formatPower } from "../ha-appliances-card/appliances-model.js";

const VERSION = "3.1.0";

const HUD_PILLS = [
  { key: "temp", icon: "mdi:home-thermometer-outline", label: "Inde" },
  { key: "occupied", icon: "mdi:account-outline", label: "Aktivitet", filter: true },
  { key: "lit", icon: "mdi:lightbulb-outline", label: "Lys", filter: true },
  { key: "ac", icon: "mdi:air-conditioner", label: "Varmepumper", filter: true },
  { key: "heat", icon: "mdi:fire", label: "Varme", filter: true },
  { key: "open", icon: "mdi:window-open-variant", label: "Åbninger", filter: true },
];

const HISTORY_TTL_MS = 5 * 60 * 1000;
const CONFIRM_MS = 4000;

function confirmSecLeft(until) {
  return Math.max(1, Math.ceil((until - Date.now()) / 1000));
}

function haptic(type = "light") {
  try { window.dispatchEvent(new CustomEvent("haptic", { detail: type })); } catch (_) { /* ignore */ }
}

function trunc(str, max) {
  const s = String(str || "").trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

const KELVIN_PRESETS = [
  { label: "Hygge", k: 2200 },
  { label: "Varm", k: 2700 },
  { label: "Neutral", k: 3300 },
  { label: "Klar", k: 4000 },
];
const RGB_SWATCHES = [
  { name: "Rav", rgb: [255, 168, 76] },
  { name: "Solnedgang", rgb: [255, 112, 88] },
  { name: "Nordlys", rgb: [74, 212, 174] },
  { name: "Fjord", rgb: [92, 168, 242] },
  { name: "Aftenlilla", rgb: [168, 128, 246] },
];

function applySceneClasses(el, ev, hass, env = null) {
  el.style.setProperty("--lrgb", ev.masterRgb.join(","));
  el.style.setProperty("--level", (ev.masterBrightness / 100).toFixed(2));
  const tv = ev.activeTv;
  const music = ev.activeMusic;
  const showGaming = Boolean(ev.gaming?.on && !tv?.playing);
  const tvColor = showGaming ? "#6366f1" : (tv?.appColor || "#38bdf8");
  el.style.setProperty("--tv-color", tvColor);
  el.style.setProperty("--music-color", music?.appColor || "#d8b77a");
  if (ev.thermal) {
    el.style.setProperty("--rad-power", ev.thermal.radPower.toFixed(2));
    el.style.setProperty("--heat-rgb", ev.thermal.rgb.join(","));
    el.classList.toggle("ac-slow", ev.thermal.acSpeed === "slow");
    el.classList.toggle("ac-med", ev.thermal.acSpeed === "med");
    el.classList.toggle("ac-fast", ev.thermal.acSpeed === "fast");
  }
  if (ev.zones) {
    el.style.setProperty("--z-ceiling", (ev.zones.ceiling || 0).toFixed(2));
    el.style.setProperty("--z-pendant", (ev.zones.pendant || 0).toFixed(2));
    el.style.setProperty("--z-accent", (ev.zones.accent || 0).toFixed(2));
    el.style.setProperty("--z-underbed", (ev.zones.underbed || 0).toFixed(2));
    el.style.setProperty("--z-strip", (ev.zones.strip || 0).toFixed(2));
    el.style.setProperty("--z-mirror", (ev.zones.mirror || 0).toFixed(2));
    el.classList.toggle("is-ceiling-lit", (ev.zones.ceiling || 0) > 0);
    el.classList.toggle("is-pendant-lit", (ev.zones.pendant || 0) > 0);
    el.classList.toggle("is-accent-lit", (ev.zones.accent || 0) > 0);
    el.classList.toggle("is-underbed-lit", (ev.zones.underbed || 0) > 0);
    el.classList.toggle("is-mirror-lit", (ev.zones.mirror || 0) > 0);
    el.classList.toggle("is-strip-lit", (ev.zones.strip || 0) > 0);
  }
  if (ev.zoneRgb) {
    el.style.setProperty("--z-ceiling-rgb", ev.zoneRgb.ceiling.join(","));
    el.style.setProperty("--z-pendant-rgb", ev.zoneRgb.pendant.join(","));
    el.style.setProperty("--z-mirror-rgb", ev.zoneRgb.mirror.join(","));
    el.style.setProperty("--z-strip-rgb", ev.zoneRgb.strip.join(","));
    el.style.setProperty("--z-accent-rgb", ev.zoneRgb.accent.join(","));
    el.style.setProperty("--z-underbed-rgb", ev.zoneRgb.underbed.join(","));
  }
  if (env) {
    el.classList.toggle("env-night", env.phase === "night");
    el.classList.toggle("env-dawn", env.phase === "dawn");
    el.classList.toggle("env-golden", env.phase === "golden");
    el.classList.toggle("env-day", env.phase === "day");
    el.classList.toggle("is-env-rain", Boolean(env.isRaining));
    el.style.setProperty("--daylight", env.daylight.toFixed(2));
    el.style.setProperty("--sun-skew", `${env.sunSkew.toFixed(1)}deg`);
  }
  el.classList.toggle("is-lit", ev.anyLightOn);
  el.classList.toggle("is-occupied", ev.occupied);
  el.classList.toggle("is-open", ev.isOpen);
  el.classList.toggle("is-alarm", ev.hasAlarm);
  el.classList.toggle("is-heating", ev.isHeating);
  el.classList.toggle("is-floor-heat", Boolean(ev.floorHeating?.active));
  el.style.setProperty("--fh-power", (ev.floorHeating?.power ?? 0).toFixed(2));
  el.classList.toggle("is-ac-heat", Boolean(ev.ac?.active && ev.ac.tone === "heat"));
  el.classList.toggle("is-ac-cool", Boolean(ev.ac?.active && ev.ac.tone === "cool"));
  el.classList.toggle("is-fire", ev.hasFire);
  el.classList.toggle("is-media", Boolean(tv || ev.gaming?.on));
  el.classList.toggle("is-tv-playing", Boolean(tv?.playing || ev.gaming?.on));
  el.classList.toggle("is-music", Boolean(ev.isMusicPlaying));
  el.classList.toggle("is-appliance", ev.activeAppliances.length > 0);
  el.classList.toggle("is-humid", Number.isFinite(ev.humidity) && ev.humidity >= 62);
  el.classList.toggle("is-rain", Boolean(ev.outdoorWeather && ["rainy", "pouring", "lightning-rainy", "snowy-rainy"].includes(ev.outdoorWeather.state)) || (Number.isFinite(ev.rainToday) && ev.rainToday > 0.2));
  const hasActivePrinter = ev.activeSpecials.some((sp) => sp.kind === "printer" || /print|bambu/i.test(sp.entity));
  el.classList.toggle("is-printer", hasActivePrinter);
  el.classList.toggle("is-pc", Boolean(ev.workstation?.on));
  el.classList.toggle("is-fan", Boolean(ev.fan?.on));
  el.classList.toggle("fan-fast", ev.fan?.speed === "fast");
  el.classList.toggle("is-vac-cleaning", Boolean(ev.vacuum?.cleaning));
  el.classList.toggle("is-vac-returning", Boolean(ev.vacuum?.returning));
  el.classList.toggle("is-vac-error", Boolean(ev.vacuum?.error));
  el.classList.toggle("is-oven-active", Boolean(ev.oven?.active));
  el.classList.toggle("is-oven-hot", Boolean(ev.oven?.hot));
  el.classList.toggle("is-oven-lamp", Boolean(ev.oven?.lampOn || ev.oven?.active));
  el.classList.toggle("is-oven-steam", Boolean(ev.oven?.steaming));
  el.classList.toggle("is-oven-door", Boolean(ev.oven?.doorOpen));
  el.classList.toggle("is-xmas", Boolean(ev.christmasLightsOn));
  el.style.setProperty("--facade-level", (ev.facadeLevel ?? 0).toFixed(2));
  el.classList.toggle("is-ev-away", Boolean(ev.ev && !ev.ev.home));
  el.classList.toggle("is-ev-plugged", Boolean(ev.ev?.pluggedIn));
  el.classList.toggle("is-ev-charging", Boolean(ev.ev?.charging));
  el.classList.toggle("is-ev-climate", Boolean(ev.ev?.climateOn));
  el.classList.toggle("is-pool-pump", Boolean(ev.pool?.pump));
  el.classList.toggle("is-pool-heat", Boolean(ev.pool?.heating));

  // Update live text directly on the miniature TV screen inside the SVG diorama!
  const appEl = el.querySelector(".sc-tv-app");
  const titleEl = el.querySelector(".sc-tv-title");
  const subEl = el.querySelector(".sc-tv-sub");
  if (appEl && titleEl) {
    if (showGaming) {
      appEl.textContent = "PLAYSTATION";
      titleEl.textContent = ev.gaming.locked ? "Forældrelås" : trunc(ev.gaming.gameName || "Gaming aktiv", 18);
      if (subEl) subEl.textContent = ev.gaming.watts != null ? `${ev.gaming.watts} W` : "";
    } else if (tv) {
      appEl.textContent = trunc(tv.appName || tv.name || "TV", 13);
      titleEl.textContent = trunc(tv.mediaTitle || (tv.playing ? "Afspiller" : "Pause"), 18);
      if (subEl) subEl.textContent = trunc(tv.artist || (tv.playing ? "Spiller nu" : "Sat på pause"), 18);
    } else {
      appEl.textContent = "";
      titleEl.textContent = "";
      if (subEl) subEl.textContent = "";
    }
  }

  // Live miniature Hvidevarer Studio machines embedded in Bryggerset & Køkkenet dioramas
  // Each machine animates independently ONLY when that specific machine is running/done!
  const miniSlots = el.querySelectorAll(".sc-mini-slot[data-ap-slot]");
  if (miniSlots.length) {
    const defaultAccent = { washer: "#4ea1ff", dryer: "#f5a553", dishwasher: "#34d399" };
    miniSlots.forEach((slot) => {
      const kind = slot.dataset.apSlot;
      const ap = (ev.appliances || []).find((a) => a.kind === kind);
      const m = ap?.studio || {
        kind,
        mode: "idle",
        animPhase: "idle",
        accent: defaultAccent[kind] || "#d8b77a",
        powerW: 0,
        progress: 0,
        endTime: "",
      };
      const sig = `${m.kind}|${m.mode}|${m.animPhase}|${m.endTime || ""}|${Math.round((m.progress || 0) / 10)}`;
      if (slot.dataset.apSig !== sig) {
        slot.dataset.apSig = sig;
        const rawSvg = renderApplianceMachineSvg(m, slot.dataset.uid || `m-${kind}`);
        slot.innerHTML = rawSvg.replace(
          "<svg ",
          `<svg x="${slot.dataset.x}" y="${slot.dataset.y}" width="${slot.dataset.w}" height="${slot.dataset.h}" `
        );
      }
    });
  }
}

/**
 * Over-engineered Holographic Room Command Deck Modal (mounted on document.body).
 * Houses all nerdy telemetry: live interactive diorama stage, thermal energy flow diagram,
 * AC wind-tunnel studio, orbital thermostat dial, radiator economics, air quality lab,
 * drag-dimmer light console, appliances, 2-step locks and media controls.
 */
class HaRoomStudioModal extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._host = null;
    this._roomIndex = -1;
    this._tab = "lights";
    this._closingTimer = null;
    this._armedEntity = null;
    this._armedUntil = 0;
    this._armedTick = null;
    this._expandedLight = null;
    this._draggingEntity = null;
    this._volDragging = null;
    this._prevDocOverscroll = null;
    this._prevBodyOverscroll = null;
    this._sheetDrag = null;
    this._stageRoomIdx = -1;
    this._lastPillKeys = "";
    this._lastActionKeys = "";
    this._lastTabKeys = "";
    this._resetFlashUntil = 0;
    this._resetFlashRoom = -1;
    this._resetFlashTimer = null;
    this._heroClimateMode = "rad";
    this._pendingTargets = new Map();
    this._mountedBodyKey = "";
    this._mountedHasHist = false;
    this._onKeyDown = (e) => this._handleKeyDown(e);
    this._buildShell();
  }

  _buildShell() {
    this.shadowRoot.innerHTML = `
      <style>${MODAL_STYLE}</style>
      <div class="backdrop" data-close="backdrop">
        <div class="deck" role="dialog" aria-modal="true" aria-label="Rum Command Deck">
          <div class="drag-handle" data-drag-sheet></div>
          <div class="deck-top">
            <div class="deck-crumb">
              <ha-icon icon="mdi:floor-plan"></ha-icon>
              <span class="deck-crumb-txt">Rum</span>
            </div>
            <button class="close-btn" type="button" data-close="btn" aria-label="Luk">
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </div>
          <div class="hero-stage">
            <div class="hero-scene"></div>
            <div class="hero-hud">
              <div class="hero-row">
                <div class="hero-title">
                  <h2></h2>
                  <div class="hero-insight"></div>
                  <div class="hero-sub"></div>
                </div>
                <div class="hero-right">
                  <div class="hero-metric">
                    <b class="hm-temp">—</b>
                    <small class="hm-meta"></small>
                    <div class="hm-ctrl" style="display:none">
                      <button class="hm-step" type="button" data-hero-step="-1" aria-label="Sænk temperatur">−</button>
                      <button class="hm-target" type="button" data-action="hero-climate-cycle">
                        <ha-icon icon="mdi:radiator"></ha-icon>
                        <span class="hm-tval">—</span>
                      </button>
                      <button class="hm-step" type="button" data-hero-step="1" aria-label="Hæv temperatur">+</button>
                    </div>
                  </div>
                  <button class="master-btn" type="button" data-action="master-light">
                    <ha-icon icon="mdi:power"></ha-icon><span>Lys</span>
                  </button>
                </div>
              </div>
              <div class="hero-pills"></div>
              <div class="hero-actions"></div>
            </div>
          </div>
          <div class="tabs-bar">
            <div class="tabs" role="tablist"></div>
            <div class="nav-slot"></div>
          </div>
          <div class="deck-body"></div>
          <div class="deck-dock">
            <div class="ribbon" role="navigation" aria-label="Skift rum"></div>
          </div>
        </div>
      </div>
    `;

    this._el = {
      backdrop: this.shadowRoot.querySelector(".backdrop"),
      deck: this.shadowRoot.querySelector(".deck"),
      deckCrumb: this.shadowRoot.querySelector(".deck-crumb-txt"),
      ribbon: this.shadowRoot.querySelector(".ribbon"),
      heroStage: this.shadowRoot.querySelector(".hero-stage"),
      heroScene: this.shadowRoot.querySelector(".hero-scene"),
      heroTitle: this.shadowRoot.querySelector(".hero-title h2"),
      heroInsight: this.shadowRoot.querySelector(".hero-insight"),
      heroSub: this.shadowRoot.querySelector(".hero-sub"),
      hmTemp: this.shadowRoot.querySelector(".hm-temp"),
      hmMeta: this.shadowRoot.querySelector(".hm-meta"),
      hmCtrl: this.shadowRoot.querySelector(".hm-ctrl"),
      hmTarget: this.shadowRoot.querySelector(".hm-target"),
      hmTargetIcon: this.shadowRoot.querySelector(".hm-target ha-icon"),
      hmTargetVal: this.shadowRoot.querySelector(".hm-tval"),
      masterBtn: this.shadowRoot.querySelector('[data-action="master-light"]'),
      heroPills: this.shadowRoot.querySelector(".hero-pills"),
      heroActions: this.shadowRoot.querySelector(".hero-actions"),
      tabs: this.shadowRoot.querySelector(".tabs"),
      navSlot: this.shadowRoot.querySelector(".nav-slot"),
      body: this.shadowRoot.querySelector(".deck-body"),
    };

    this.shadowRoot.addEventListener("click", (e) => this._handleClick(e));
    this.shadowRoot.addEventListener("pointerdown", (e) => this._handlePointerDown(e));
    this.shadowRoot.addEventListener("touchstart", (e) => this._handleTouchStart(e), { passive: false });
    this.shadowRoot.addEventListener("touchmove", (e) => this._handleTouchMove(e), { passive: false });
    this.shadowRoot.addEventListener("touchend", (e) => this._handleTouchEnd(e));
    this.shadowRoot.addEventListener("touchcancel", (e) => this._handleTouchEnd(e, true));
    this.shadowRoot.addEventListener("input", (e) => this._handleInput(e));
    this.shadowRoot.addEventListener("change", (e) => this._handleChange(e));
    this._el.ribbon.addEventListener("wheel", (e) => {
      if (this._el.ribbon.scrollWidth > this._el.ribbon.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        this._el.ribbon.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    chartHover(this.shadowRoot, ".pop-chart-box", (box, frac) => {
      const room = this._host?._rooms?.[this._roomIndex];
      const pts = room ? this._host?._history?.get(room.temperature) : null;
      if (!pts || pts.length < 2) return null;
      const t0 = pts[0].t;
      const spanT = Math.max(1, pts[pts.length - 1].t - t0);
      const pt = nearestPoint(pts, t0, pts[pts.length - 1].t, frac);
      if (!pt) return null;
      const vals = pts.map((p) => p.v);
      let min = Math.min(...vals);
      let max = Math.max(...vals);
      if (max - min < 0.6) { const mid = (min + max) / 2; min = mid - 0.35; max = mid + 0.35; }
      const x = clamp((pt.t - t0) / spanT, 0, 1);
      const y = clamp((12 + (112 - 24) * (1 - (pt.v - min) / (max - min))) / 112, 0.08, 0.92);
      return {
        x,
        y,
        color: "var(--cyan)",
        text: `${formatTemp(pt.v)}° · ${hoverTime(pt.t, this._host?._hass, { now: frac > 0.96 })}`,
      };
    });

    chartHover(this.shadowRoot, ".fh-chart-box", (box, frac) => {
      const room = this._host?._rooms?.[this._roomIndex];
      const fhId = typeof room?.floor_heating === "string" ? room.floor_heating : (room?.floor_heating?.temperature || room?.floor_heating?.entity);
      const pts = fhId ? this._host?._history?.get(fhId) : null;
      if (!pts || pts.length < 2) return null;
      const t0 = pts[0].t;
      const spanT = Math.max(1, pts[pts.length - 1].t - t0);
      const pt = nearestPoint(pts, t0, pts[pts.length - 1].t, frac);
      if (!pt) return null;
      const vals = pts.map((p) => p.v);
      let min = Math.min(...vals);
      let max = Math.max(...vals);
      if (max - min < 0.6) { const mid = (min + max) / 2; min = mid - 0.35; max = mid + 0.35; }
      const x = clamp((pt.t - t0) / spanT, 0, 1);
      const y = clamp((12 + (112 - 24) * (1 - (pt.v - min) / (max - min))) / 112, 0.08, 0.92);
      return {
        x,
        y,
        color: "var(--heat)",
        text: `${formatTemp(pt.v)}° · ${hoverTime(pt.t, this._host?._hass, { now: frac > 0.96 })}`,
      };
    });

    chartHover(this.shadowRoot, ".co2-chart-box", (box, frac) => {
      const room = this._host?._rooms?.[this._roomIndex];
      const pts = room ? this._host?._history?.get(room.co2) : null;
      if (!pts || pts.length < 2) return null;
      const t0 = pts[0].t;
      const spanT = Math.max(1, pts[pts.length - 1].t - t0);
      const pt = nearestPoint(pts, t0, pts[pts.length - 1].t, frac);
      if (!pt) return null;
      const vals = pts.map((p) => p.v);
      const min = Math.min(400, Math.floor(Math.min(...vals) / 50) * 50);
      const max = Math.max(1200, Math.ceil((Math.max(...vals) + 90) / 100) * 100);
      const x = clamp((pt.t - t0) / spanT, 0, 1);
      const y = clamp(1 - (pt.v - min) / (max - min), 0.08, 0.92);
      const z = co2Zone(pt.v);
      return {
        x,
        y,
        color: z.color,
        text: `${Math.round(pt.v)} ppm (${z.label}) · ${hoverTime(pt.t, this._host?._hass, { now: frac > 0.96 })}`,
      };
    });
  }

  _lockPullToRefresh() {
    if (this._prevDocOverscroll === null) {
      this._prevDocOverscroll = document.documentElement.style.overscrollBehaviorY;
      this._prevBodyOverscroll = document.body.style.overscrollBehaviorY;
      document.documentElement.style.overscrollBehaviorY = "none";
      document.body.style.overscrollBehaviorY = "none";
    }
  }

  _unlockPullToRefresh() {
    if (this._prevDocOverscroll !== null) {
      document.documentElement.style.overscrollBehaviorY = this._prevDocOverscroll;
      document.body.style.overscrollBehaviorY = this._prevBodyOverscroll;
      this._prevDocOverscroll = null;
      this._prevBodyOverscroll = null;
    }
  }

  open(host, roomIndex, preferredTab = null) {
    this._host = host;
    this._roomIndex = roomIndex;
    this._syncThemeVars();
    this._lockPullToRefresh();
    if (this._closingTimer) { clearTimeout(this._closingTimer); this._closingTimer = null; }
    const tabs = this._availableTabs();
    this._tab = preferredTab && tabs.some((t) => t.id === preferredTab) ? preferredTab : (tabs[0]?.id || "lights");
    this.setAttribute("open", "");
    this.update();
    requestAnimationFrame(() => {
      this.setAttribute("visible", "");
      this._scrollActivePillIntoView();
    });
    window.addEventListener("keydown", this._onKeyDown);
  }

  close() {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("visible");
    window.removeEventListener("keydown", this._onKeyDown);
    this._unlockPullToRefresh();
    this._sheetDrag = null;
    if (this._el?.deck) { this._el.deck.style.transition = ""; this._el.deck.style.transform = ""; }
    if (this._el?.backdrop) { this._el.backdrop.style.transition = ""; this._el.backdrop.style.opacity = ""; }
    this._clearArmed();
    if (this._resetFlashTimer) { clearTimeout(this._resetFlashTimer); this._resetFlashTimer = null; }
    this._resetFlashUntil = 0;
    this._resetFlashRoom = -1;
    this._heroClimateMode = "rad";
    this._pendingTargets.clear();
    this._expandedLight = null;
    this._closingTimer = setTimeout(() => {
      this.removeAttribute("open");
      this._roomIndex = -1;
      this._stageRoomIdx = -1;
      this._lastPillKeys = "";
      this._lastActionKeys = "";
      this._lastTabKeys = "";
      this._mountedBodyKey = "";
      this._mountedHasHist = false;
      this._closingTimer = null;
    }, 300);
    if (this._host) this._host._onModalClosed();
  }

  switchRoom(newIndex) {
    if (!this._host || newIndex < 0 || newIndex >= this._host._rooms.length || newIndex === this._roomIndex) return;
    this._roomIndex = newIndex;
    this._heroClimateMode = "rad";
    this._clearArmed();
    this._expandedLight = null;
    const tabs = this._availableTabs();
    if (!tabs.some((t) => t.id === this._tab)) this._tab = tabs[0]?.id || "lights";
    this._el.deck.classList.remove("switching");
    void this._el.deck.offsetWidth;
    this._el.deck.classList.add("switching");
    this.update();
    this._scrollActivePillIntoView();
    haptic("selection");
  }

  _syncThemeVars() {
    if (!this._host) return;
    const cs = getComputedStyle(this._host);
    for (const v of [
      "--primary-text-color", "--secondary-text-color", "--card-background-color",
      "--ha-card-background", "--primary-color", "--dashboard-accent",
      "--dashboard-success", "--dashboard-warning", "--dashboard-error",
      "--success-color", "--warning-color", "--error-color",
      "--divider-color", "--paper-font-body1_-_font-family",
    ]) {
      const val = cs.getPropertyValue(v).trim();
      if (val) this.style.setProperty(v, val);
    }
  }

  disconnectedCallback() {
    window.removeEventListener("keydown", this._onKeyDown);
    this._unlockPullToRefresh();
    if (this._closingTimer) { clearTimeout(this._closingTimer); this._closingTimer = null; }
    this._clearArmed();
  }

  _scrollActivePillIntoView() {
    const ribbon = this._el?.ribbon;
    const active = ribbon?.querySelector(".rpill.active");
    if (!ribbon || !active) return;
    // Scroll ONLY the horizontal room ribbon — NEVER call scrollIntoView() which scrolls the outer page!
    const targetLeft = Math.max(0, active.offsetLeft - (ribbon.clientWidth - active.offsetWidth) / 2);
    if (typeof ribbon.scrollTo === "function") ribbon.scrollTo({ left: targetLeft, behavior: "smooth" });
    else ribbon.scrollLeft = targetLeft;
  }

  _handleKeyDown(e) {
    if (!this.hasAttribute("open")) return;
    if (e.key === "Escape") { e.preventDefault(); this.close(); }
    else if (e.key === "ArrowRight" && this._host) this.switchRoom((this._roomIndex + 1) % this._host._rooms.length);
    else if (e.key === "ArrowLeft" && this._host) this.switchRoom((this._roomIndex - 1 + this._host._rooms.length) % this._host._rooms.length);
  }

  _availableTabs() {
    const room = this._host?._rooms?.[this._roomIndex];
    const ev = this._host?._evaluated?.[this._roomIndex];
    if (!room || !ev) return [];
    const tabs = [];
    if (ev.appliances.length > 0 || ev.oven) {
      const runningCnt = ev.appliances.filter((a) => a.running).length + (ev.oven?.active ? 1 : 0);
      const doneCnt = ev.appliances.filter((a) => a.done).length;
      const badge = runningCnt > 0 ? `${runningCnt} kører` : doneCnt > 0 ? "Færdig" : "";
      const apIcon = ev.appliances.length === 1 && !ev.oven ? ev.appliances[0].icon : (ev.appliances.length === 0 && ev.oven ? "mdi:stove" : "mdi:washing-machine");
      tabs.push({ id: "appliances", label: "Hvidevarer", icon: apIcon, badge });
    }
    if (ev.totalLights > 0 || ev.profileOptions.length > 0 || arr(room.controls).length > 0 || ev.gaming) {
      tabs.push({ id: "lights", label: "Lys & Styring", icon: "mdi:lightbulb-group-outline", badge: ev.litCount > 0 ? String(ev.litCount) : "" });
    }
    if (ev.ac) {
      tabs.push({ id: "heatpump", label: "Varmepumpe", icon: "mdi:air-conditioner", badge: ev.ac.active ? ev.ac.modeLabel : "" });
    }
    if (room.climate || Number.isFinite(ev.temp) || ev.aq || ev.opt || ev.luxStatus) {
      tabs.push({ id: "climate", label: "Varme & Klima", icon: "mdi:thermometer", badge: ev.airWarn || ev.opt?.stressed ? "!" : "", warn: ev.airWarn || ev.opt?.stressed });
    }
    if (arr(room.devices).length > 0 || arr(room.openings).length > 0 || ev.lockItems.length > 0 || ev.batteries.length > 0) {
      const a = ev.openItems.length + ev.unlockedLocks.length + ev.lowBatteries.length;
      tabs.push({ id: "devices", label: "Enheder", icon: "mdi:door-open", badge: a > 0 ? String(a) : "", warn: a > 0 });
    }
    if (ev.mediaDevices.length > 0) {
      tabs.push({ id: "media", label: "Medier", icon: "mdi:television-speaker", badge: ev.activeMedia.length > 0 ? String(ev.activeMedia.length) : "" });
    }
    if (ev.gaming?.game) {
      tabs.push({ id: "gaming", label: "PlayStation", icon: "mdi:sony-playstation", badge: ev.gaming.on ? "Tændt" : "" });
    }
    return tabs;
  }

  // The PlayStation card lives in its own tab. The element is kept, so switching tabs does not read the history again.
  _playstationCard(room, ev) {
    const g = room.gaming || {};
    const key = `${g.game}|${g.console}`;
    if (this._psKey !== key) {
      this._psKey = key;
      this._psCard = document.createElement("ha-playstation-card");
      this._psCard.setConfig({
        name: g.name || "PlayStation", game: ev.gaming.game, console: ev.gaming.console, active: g.active,
        cost_today: g.cost_today, power_w: g.power_sensor, embedded: true,
      });
    }
    this._psCard.hass = this._host._hass;
    return this._psCard;
  }

  update() {
    if (!this.hasAttribute("open") || !this._host) return;
    const room = this._host._rooms[this._roomIndex];
    const ev = this._host._evaluated[this._roomIndex];
    if (!room || !ev) return;

    this._renderRibbon();
    if (this._el.deckCrumb) {
      const crumbTxt = `${ev.name} · ${this._roomIndex + 1} / ${this._host._rooms.length}`;
      if (this._el.deckCrumb.textContent !== crumbTxt) this._el.deckCrumb.textContent = crumbTxt;
    }

    // Update live interactive hero diorama (only rebuild SVG when switching room!)
    if (this._stageRoomIdx !== this._roomIndex) {
      this._stageRoomIdx = this._roomIndex;
      this._el.heroScene.innerHTML = buildRoomDioramaSvg(room, `modal-${this._roomIndex}`, "xMidYMid meet");
    }
    applySceneClasses(this._el.heroStage, ev, this._host._hass, this._host._env);
    this._el.deck.style.setProperty("--lrgb", ev.masterRgb.join(","));
    this._el.deck.style.setProperty("--level", (ev.masterBrightness / 100).toFixed(2));

    this._el.heroTitle.textContent = ev.name;
    this._el.heroInsight.textContent = ev.insight;
    const subBits = [];
    if (ev.luxStatus) subBits.push(`Lys: ${ev.luxStatus.value} lx (${ev.luxStatus.note})`);
    if (ev.alBrightness != null) subBits.push(`Adaptive Lighting ${ev.alBrightness}%`);
    if (ev.presenceAgo && !ev.occupied) subBits.push(`Sidst aktivitet for ${ev.presenceAgo}`);
    this._el.heroSub.textContent = subBits.join(" · ");

    this._el.hmTemp.textContent = Number.isFinite(ev.temp) ? `${formatTemp(ev.temp)}°` : "—";
    const metaParts = [];
    if (Number.isFinite(ev.comfortTemp)) metaParts.push(`Føles ${formatTemp(ev.comfortTemp)}°`);
    if (Number.isFinite(ev.humidity)) metaParts.push(`${Math.round(ev.humidity)}% fugt`);
    this._el.hmMeta.textContent = metaParts.join(" · ");

    const heroClim = this._resolveHeroClimate(room, ev);
    if (heroClim) {
      this._el.hmCtrl.style.display = "";
      this._el.hmCtrl.classList.toggle("heating", heroClim.tone === "heat");
      this._el.hmCtrl.classList.toggle("cooling", heroClim.tone === "cool");
      this._el.hmTarget.classList.toggle("switchable", heroClim.canSwitch);
      this._el.hmTarget.title = heroClim.canSwitch
        ? `${heroClim.label} — tryk for at skifte mellem radiator og varmepumpe`
        : `${heroClim.label} — tryk for fuld termostat`;
      if (this._el.hmTargetIcon.getAttribute("icon") !== heroClim.icon) {
        this._el.hmTargetIcon.setAttribute("icon", heroClim.icon);
      }
      const tTxt = Number.isFinite(heroClim.target)
        ? `${formatTemp(heroClim.target, heroClim.step < 1 ? 1 : 0)}°`
        : "—";
      if (this._el.hmTargetVal.textContent !== tTxt) this._el.hmTargetVal.textContent = tTxt;
    } else {
      this._el.hmCtrl.style.display = "none";
    }

    if (ev.primaryLightId) {
      const armed = this._isArmed("master-light");
      this._el.masterBtn.style.display = "";
      this._el.masterBtn.classList.toggle("armed", armed);
      this._el.masterBtn.classList.toggle("on", ev.anyLightOn && !armed);
      const ic = this._el.masterBtn.querySelector("ha-icon");
      const wantedIc = armed ? "mdi:check-circle-outline" : "mdi:power";
      if (ic && ic.getAttribute("icon") !== wantedIc) ic.setAttribute("icon", wantedIc);
      const lbl = armed
        ? `Bekræft ${ev.anyLightOn ? "sluk" : "tænd"} · ${confirmSecLeft(this._armedUntil)}s`
        : (ev.anyLightOn ? `Sluk (${ev.masterBrightness}%)` : "Tænd lys");
      const sp = this._el.masterBtn.querySelector("span");
      if (sp && sp.textContent !== lbl) sp.textContent = lbl;
    } else {
      this._el.masterBtn.style.display = "none";
    }

    // Hero Live Telemetry Mini-Cards (all visible without clipping, 100% in-place DOM patching!)
    const hp = [];
    if (ev.occupied) hp.push({ k: "occ", cls: "hpill ok", icon: "mdi:motion-sensor", lbl: "Status", text: "Tilstede" });
    if (ev.workstation?.on) {
      hp.push({
        k: "pc",
        cls: "hpill ok",
        icon: "mdi:monitor-multiple",
        lbl: ev.workstation.label || "PC",
        text: ev.workstation.watts != null ? `Aktiv · ${ev.workstation.watts} W` : "Tændt",
      });
    }
    if (ev.fan?.on) {
      hp.push({
        k: "fan",
        cls: "hpill ok",
        icon: "mdi:ceiling-fan",
        lbl: "Blæser",
        text: ev.fan.preset || (ev.fan.pct != null ? `${ev.fan.pct}%` : "Tændt"),
      });
    }
    if (ev.vacuum) {
      hp.push({
        k: "vac",
        cls: `hpill ${ev.vacuum.error ? "warn" : (ev.vacuum.active ? "ok" : "")}`,
        icon: "mdi:robot-vacuum",
        lbl: ev.vacuum.name || "Støvsuger",
        text: ev.vacuum.label,
      });
    }
    if (ev.ev) {
      const e = ev.ev;
      const eTxt = e.charging
        ? `Lader${e.battery != null ? ` · ${e.battery}%` : ""}`
        : !e.home
          ? `Ude${e.battery != null ? ` · ${e.battery}%` : ""}`
          : `${e.pluggedIn ? "Tilsluttet" : "Hjemme"}${e.battery != null ? ` · ${e.battery}%` : ""}`;
      hp.push({
        k: "ev",
        cls: `hpill ${e.charging ? "ok" : ""}`,
        icon: "mdi:car-electric",
        lbl: e.name || "Elbil",
        text: eTxt,
      });
    }
    if (ev.activeTv) {
      const tvLbl = ev.activeTv.appName && ev.activeTv.mediaTitle
        ? `${ev.activeTv.appName}: ${trunc(ev.activeTv.mediaTitle, 20)}`
        : (ev.activeTv.title || ev.activeTv.name);
      hp.push({ k: "tv", cls: "hpill tv", icon: "mdi:television-play", lbl: "TV", text: tvLbl, tvColor: ev.activeTv.appColor });
    }
    if (ev.activeMusic) {
      const m = ev.activeMusic;
      const mLbl = m.artist && m.mediaTitle
        ? `${trunc(m.artist, 14)} · ${trunc(m.mediaTitle, 16)}`
        : (m.title ? trunc(m.title, 22) : m.name);
      hp.push({ k: "music", cls: "hpill tv", icon: "mdi:music-note", lbl: "Musik", text: mLbl, tvColor: m.appColor });
    }
    if (ev.ac) hp.push({ k: "ac", cls: `hpill ${ev.ac.active ? "heat" : ""}`, icon: "mdi:air-conditioner", lbl: "Varmepumpe", text: ev.ac.active ? `${ev.ac.modeLabel} ${formatTemp(ev.ac.target, 0)}°` : "Standby" });
    if (ev.opt) hp.push({ k: "opt", cls: `hpill ${ev.opt.outputW > 0 || ev.opt.valve > 0 ? "heat" : ""}`, icon: "mdi:radiator", lbl: "Ventil", text: `${ev.opt.valve ?? 0}% · ${formatWatts(ev.opt.outputW || 0)}` });
    if (ev.floorHeating) {
      const fh = ev.floorHeating;
      const fhTxt = Number.isFinite(fh.temp)
        ? `${formatTemp(fh.temp)}°${fh.active ? " · Aktiv" : ""}`
        : (fh.active ? "Aktiv" : "Slukket");
      hp.push({ k: "fh", cls: `hpill ${fh.active ? "heat" : ""}`, icon: "mdi:heating-coil", lbl: fh.label || "Gulvvarme", text: fhTxt });
    }
    if (Number.isFinite(ev.co2Val)) hp.push({ k: "co2", cls: `hpill ${ev.co2Val > 1000 ? "warn" : ""}`, icon: "mdi:molecule-co2", lbl: "CO₂", text: `${Math.round(ev.co2Val)} ppm` });
    if (ev.mould) hp.push({ k: "mould", cls: `hpill ${ev.mould.tone !== "ok" ? "warn" : ""}`, icon: "mdi:water-check-outline", lbl: "Skimmel", text: ev.mould.label });

    const pillKeys = hp.map((p) => p.k).join("|");
    if (this._lastPillKeys !== pillKeys) {
      this._lastPillKeys = pillKeys;
      this._el.heroPills.innerHTML = hp.map((p) =>
        `<div class="${p.cls}" data-pk="${p.k}"${p.tvColor ? ` style="--tv-color:${esc(p.tvColor)}"` : ""}><span class="hplbl"><ha-icon icon="${p.icon}"></ha-icon><span>${esc(p.lbl)}</span></span><span class="hptxt">${esc(p.text)}</span></div>`
      ).join("");
    } else {
      hp.forEach((p) => {
        const el = this._el.heroPills.querySelector(`[data-pk="${p.k}"]`);
        if (!el) return;
        if (el.className !== p.cls) el.className = p.cls;
        if (p.tvColor) el.style.setProperty("--tv-color", p.tvColor);
        const tx = el.querySelector(".hptxt");
        if (tx && tx.textContent !== p.text) tx.textContent = p.text;
      });
    }

    // Hero Room Actions Bar: Sluk rummet · Nulstil rum · Presence: OK/FRA (100% in-place DOM patching!)
    const haBtns = [];
    if (ev.roomOffAction) {
      const armed = this._isArmed("room-off");
      haBtns.push({
        k: "off",
        cls: `ha-btn ${armed ? "armed" : ""}`,
        icon: armed ? "mdi:check-circle-outline" : (ev.roomOffAction.icon || "mdi:power"),
        text: armed ? `Bekræft sluk · ${confirmSecLeft(this._armedUntil)}s` : (ev.roomOffAction.label || "Sluk rummet"),
        dot: false,
      });
    }
    const canReset = Boolean(ev.roomResetAction || room.override || (room.profile && ev.defaultProfile));
    if (canReset) {
      const flashed = this._resetFlashRoom === this._roomIndex && Date.now() < this._resetFlashUntil;
      haBtns.push({
        k: "reset",
        cls: `ha-btn ${flashed ? "just-done" : (ev.needsReset ? "needs-reset" : "")}`,
        icon: flashed ? "mdi:check-circle-outline" : (ev.roomResetAction?.icon || "mdi:restore"),
        text: flashed ? "Nulstillet" : (ev.roomResetAction?.label || "Nulstil rum"),
        dot: !flashed && ev.needsReset,
      });
    }
    if (room.override) {
      haBtns.push({
        k: "presence-override",
        cls: `ha-btn ${ev.overrideOn ? "pres-off" : "pres-ok"}`,
        icon: ev.overrideOn ? "mdi:motion-sensor-off" : "mdi:motion-sensor",
        text: ev.overrideOn
          ? (room.override_label_active || "Presence: FRA")
          : (room.override_label_ok || "Presence: OK"),
        dot: ev.overrideOn,
      });
    }
    const actionKeys = haBtns.map((b) => b.k).join("|");
    if (this._lastActionKeys !== actionKeys) {
      this._lastActionKeys = actionKeys;
      this._el.heroActions.innerHTML = haBtns.map((b) =>
        `<button class="${b.cls}" type="button" data-room-action="${b.k}"><ha-icon icon="${esc(b.icon)}"></ha-icon><span class="hatxt">${esc(b.text)}</span><span class="ha-dot" style="${b.dot ? "" : "display:none"}"></span></button>`
      ).join("");
    } else {
      haBtns.forEach((b) => {
        const el = this._el.heroActions.querySelector(`[data-room-action="${b.k}"]`);
        if (!el) return;
        if (el.className !== b.cls) el.className = b.cls;
        const ic = el.querySelector("ha-icon");
        if (ic && ic.getAttribute("icon") !== b.icon) ic.setAttribute("icon", b.icon);
        const tx = el.querySelector(".hatxt");
        if (tx && tx.textContent !== b.text) tx.textContent = b.text;
        const dot = el.querySelector(".ha-dot");
        if (dot) dot.style.display = b.dot ? "" : "none";
      });
    }

    // Tabs (DOM-stable: only rebuild when tab list changes, patch active/badges in-place!)
    const tabs = this._availableTabs();
    if (!tabs.some((t) => t.id === this._tab)) this._tab = tabs[0]?.id || "lights";
    const tabKeys = tabs.map((t) => t.id).join("|");
    if (this._lastTabKeys !== tabKeys) {
      this._lastTabKeys = tabKeys;
      this._el.tabs.innerHTML = tabs.map((t) => `
        <button class="tab ${t.id === this._tab ? "active" : ""}" type="button" role="tab" data-tab="${t.id}">
          <ha-icon icon="${t.icon}"></ha-icon><span>${esc(t.label)}</span>
          <span class="tbadge ${t.warn ? "warn" : ""}" ${t.badge ? "" : 'style="display:none"'}>${esc(t.badge || "")}</span>
        </button>
      `).join("");
    } else {
      tabs.forEach((t) => {
        const btn = this._el.tabs.querySelector(`[data-tab="${t.id}"]`);
        if (!btn) return;
        btn.classList.toggle("active", t.id === this._tab);
        const b = btn.querySelector(".tbadge");
        if (b) {
          b.style.display = t.badge ? "" : "none";
          b.classList.toggle("warn", Boolean(t.warn));
          if (b.textContent !== (t.badge || "")) b.textContent = t.badge || "";
        }
      });
    }

    const heatNav = room.heat_nav || this._host._config.heat_nav;
    const navHtml = heatNav ? `<button class="nav-chip" type="button" data-nav-path="${esc(heatNav)}"><ha-icon icon="mdi:thermostat-auto"></ha-icon>Varme Center</button>` : "";
    if (this._el.navSlot.dataset.sig !== navHtml) {
      this._el.navSlot.dataset.sig = navHtml;
      this._el.navSlot.innerHTML = navHtml;
    }

    if (this._draggingEntity || this._volDragging) return;
    this._renderBody(room, ev);
  }

  _renderRibbon() {
    const rooms = this._host._evaluated;
    if (this._el.ribbon.querySelectorAll(".rpill").length !== rooms.length) {
      this._el.ribbon.innerHTML = rooms.map((r, idx) => `
        <button class="rpill" type="button" data-switch-room="${idx}">
          <span class="rdot"></span><ha-icon icon="${esc(r.icon)}"></ha-icon><span>${esc(r.name)}</span>
        </button>
      `).join("");
    }
    this._el.ribbon.querySelectorAll(".rpill").forEach((btn, idx) => {
      const r = rooms[idx];
      if (!r) return;
      btn.classList.toggle("active", idx === this._roomIndex);
      btn.classList.toggle("occ", r.occupied);
    });
  }

  _renderBody(room, ev) {
    const key = `${this._roomIndex}:${this._tab}`;
    const fhId = typeof room.floor_heating === "string" ? room.floor_heating : (room.floor_heating?.temperature || room.floor_heating?.entity);
    const hasTempHist = Boolean(this._tab === "climate" && (this._host._history.get(room.temperature)?.length >= 2));
    const hasCo2Hist = Boolean(this._tab === "climate" && room.co2 && (this._host._history.get(room.co2)?.length >= 2));
    const hasFhHist = Boolean(this._tab === "climate" && fhId && (this._host._history.get(fhId)?.length >= 2));
    const hasHist = `${hasTempHist ? 1 : 0}:${hasCo2Hist ? 1 : 0}:${hasFhHist ? 1 : 0}`;
    // Mount full tab DOM ONLY once per (room, tab) — or when history charts arrive for the first time!
    // Every subsequent hass tick patches values/classes in-place so buttons and <ha-icon> NEVER flicker!
    if (this._mountedBodyKey === key && this._mountedHasHist === hasHist) {
      if (this._patchBody(room, ev)) return;
    }
    let html = "";
    if (this._tab === "lights") html = this._buildLightsTab(room, ev);
    else if (this._tab === "heatpump") html = this._buildHeatPumpTab(ev.ac);
    else if (this._tab === "appliances") html = this._buildAppliancesTab(ev);
    else if (this._tab === "climate") html = this._buildClimateTab(room, ev);
    else if (this._tab === "devices") html = this._buildDevicesTab(room, ev);
    else if (this._tab === "media") html = this._buildMediaTab(ev);
    if (this._tab === "gaming" && ev.gaming?.game) {
      this._mountedBodyKey = key;
      this._mountedHasHist = hasHist;
      this._el.body.replaceChildren(this._playstationCard(room, ev));
      this._el.body.scrollTop = 0;
      return;
    }
    const samePane = this._mountedBodyKey === key;
    const top = samePane ? this._el.body.scrollTop : 0;
    this._mountedBodyKey = key;
    this._mountedHasHist = hasHist;
    this._el.body.innerHTML = html;
    this._el.body.scrollTop = top;
  }

  /**
   * In-place DOM patcher for an already-mounted popup tab.
   * Updates only text, classes and inline progress values — never destroys <button> or <ha-icon>!
   */
  _patchBody(room, ev) {
    const root = this._el.body;
    const setTxt = (sel, txt) => { const n = root.querySelector(sel); if (n && n.textContent !== txt) n.textContent = txt; };

    if (this._tab === "lights") {
      setTxt('[data-bind="prof-cur"]', ev.profileCurrentLabel || ev.profileCurrent || "");
      root.querySelectorAll("[data-profile-option]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.profileOption === ev.profileCurrent);
      });
      const lights = ev.individualLights.length ? ev.individualLights : (ev.primaryLightId ? [{
        entity: ev.primaryLightId, on: ev.anyLightOn, pct: ev.masterBrightness, rgb: ev.masterRgb, unavailable: false, kelvin: null,
      }] : []);
      setTxt('[data-bind="lit-count"]', `${ev.litCount} / ${lights.length} tændt`);
      lights.forEach((l) => {
        const row = root.querySelector(`[data-light-row="${CSS.escape(l.entity)}"]`);
        if (!row) return;
        row.classList.toggle("on", l.on);
        row.style.setProperty("--rgb", l.rgb.join(","));
        row.style.setProperty("--pct", String(l.on ? l.pct : 0));
        const st = row.querySelector(".lrow-state");
        const txt = l.unavailable ? "Utilgængelig" : (l.on ? `${l.pct} %${l.kelvin ? ` · ${l.kelvin} K` : ""}` : "Slukket");
        if (st && st.textContent !== txt) st.textContent = txt;
      });
      this._patchControlTiles(root);
      return true;
    }

    if (this._tab === "heatpump" && ev.ac) {
      const ac = ev.ac;
      const stage = root.querySelector(".ac-stage");
      if (stage) stage.className = `ac-stage tone-${ac.tone}`;
      const tun = root.querySelector(".ac-tunnel");
      if (tun) {
        const spd = ac.fanMode === "Turbo" || ac.fanMode === "high" ? "fast" : (ac.fanMode === "Silent" || ac.fanMode === "low" ? "slow" : "med");
        tun.className = `ac-tunnel ${ac.active ? "active" : "off"} tone-${ac.tone} ${spd}`;
      }
      setTxt(".ac-unit-led", ac.active && Number.isFinite(ac.target) ? `${formatTemp(ac.target, 0)}°` : (ac.online ? "OFF" : "—"));
      setTxt('[data-bind="ac-status"]', ac.online ? ac.statusText : "Offline");
      setTxt(".ac-sp-val", Number.isFinite(ac.target) ? `${formatTemp(ac.target, 0)}°` : "—");
      setTxt(".ac-sp-meta", `${ac.modeLabel}${ac.fanLabel ? ` · Blæser ${ac.fanLabel}` : ""}${ac.priceLevel ? ` · ${ac.priceLevel}` : ""}`);
      root.querySelectorAll("[data-ac-mode]").forEach((btn) => {
        const m = btn.dataset.acMode;
        btn.classList.toggle("active", ac.mode === m);
        btn.classList.toggle("heat", ac.mode === m && m === "heat");
      });
      setTxt('[data-bind="ac-in"]', Number.isFinite(ac.inputW) ? formatWatts(ac.inputW) : "0 W");
      setTxt('[data-bind="ac-in-sub"]', Number.isFinite(ac.hourCost) ? `${formatNum(ac.hourCost, 2)} kr/t` : "Aktuel effekt");
      setTxt('[data-bind="ac-out"]', Number.isFinite(ac.outputW) ? formatWatts(ac.outputW) : "—");
      setTxt('[data-bind="ac-out-sub"]', Number.isFinite(ac.cop) && ac.cop > 0 ? `COP ${formatNum(ac.cop, 1)}` : "Estimeret");
      setTxt('[data-bind="ac-day"]', Number.isFinite(ac.dailyEnergy) ? `${formatNum(ac.dailyEnergy, 1)} kWh` : "—");
      setTxt('[data-bind="ac-day-sub"]', Number.isFinite(ac.dailyCost) ? `${formatNum(ac.dailyCost, 2)} kr i dag` : "Dagsforbrug");
      setTxt('[data-bind="ac-price"]', Number.isFinite(ac.heatPrice) ? `${formatNum(ac.heatPrice, 2)} kr` : "—");
      setTxt('[data-bind="ac-fan-lbl"]', ac.fanLabel || "—");
      root.querySelectorAll("[data-ac-fan]").forEach((btn) => btn.classList.toggle("active", ac.fanMode === btn.dataset.acFan));
      setTxt('[data-bind="ac-prog-lbl"]', ac.program || "");
      root.querySelectorAll("[data-select-option]").forEach((btn) => btn.classList.toggle("active", ac.program === btn.dataset.selectOption));
      this._patchControlTiles(root);
      if (ac.filterPct != null) {
        setTxt('[data-bind="ac-filt-lbl"]', `${Math.round(ac.filterHours)} / ${ac.filterAlarm} timer (${ac.filterPct}%)`);
        const bf = root.querySelector('[data-bind="ac-filt-bar"]');
        if (bf) { bf.style.width = `${ac.filterPct}%`; bf.className = `bar-fill ${ac.filterDue ? "danger" : "ok"}`; }
        const rst = root.querySelector("[data-armed-press]");
        if (rst) {
          const armed = this._isArmed(rst.dataset.armedPress);
          rst.classList.toggle("active", armed);
          const sp = rst.querySelector("span");
          const txt = armed ? `Bekræft nulstil (${confirmSecLeft(this._armedUntil)}s)` : "Nulstil tæller";
          if (sp && sp.textContent !== txt) sp.textContent = txt;
        }
      }
      return true;
    }

    if (this._tab === "appliances") {
      ev.appliances.forEach((ap, i) => {
        const card = root.querySelector(`[data-ap-idx="${i}"]`);
        if (!card || !ap.studio) return;
        const m = ap.studio;
        card.className = `ap-studio-card mode-${m.mode}`;
        card.style.setProperty("--ap-accent", m.accent);
        const vis = card.querySelector(".ap-studio-visual");
        const svgSig = `${m.kind}|${m.mode}|${m.animPhase}|${m.endTime || ""}|${Math.round((m.progress || 0) / 5)}`;
        if (vis && vis.dataset.svgSig !== svgSig) {
          vis.dataset.svgSig = svgSig;
          vis.innerHTML = renderApplianceMachineSvg(m, `rsap-${this._roomIndex}-${i}`);
        }
        const pill = card.querySelector(".ap-st-pill");
        if (pill) {
          const pCls = m.mode === "done" ? "done" : m.mode === "running" ? "running" : (m.mode === "paused" || m.mode === "delay" ? "warn" : "");
          pill.className = `ap-st-pill ${pCls}`;
          const sp = pill.querySelector("span:last-child");
          const stLbl = m.modeLabel || "Standby";
          if (sp && sp.textContent !== stLbl) sp.textContent = stLbl;
        }
        const progEl = card.querySelector(".ap-st-prog-name");
        const phaseTxt = m.phase && m.phase !== "—" ? m.phase : "";
        const progTxt = m.program && m.program !== "—" ? `${m.program}${phaseTxt && m.mode === "running" ? ` · ${phaseTxt}` : ""}` : (m.mode === "running" ? (phaseTxt || "Kører") : "Klar til næste kørsel");
        if (progEl && progEl.textContent !== progTxt) progEl.textContent = progTxt;
        const etaEl = card.querySelector(".ap-st-eta");
        const etaTxt = m.mode === "done" ? "Færdig" : m.mode === "running" ? (m.remainingText && m.remainingText !== "—" ? m.remainingText : (m.endTime ? `Kl. ${m.endTime}` : `${Math.round(m.progress)}%`)) : m.mode === "paused" ? "Pause" : m.mode === "delay" ? "Planlagt" : "Standby";
        if (etaEl) {
          etaEl.classList.toggle("done", m.mode === "done");
          if (etaEl.textContent !== etaTxt) etaEl.textContent = etaTxt;
        }
        const bar = card.querySelector(".ap-st-bar i");
        if (bar) bar.style.width = `${m.mode === "done" ? 100 : (m.mode === "running" || m.mode === "paused" ? Math.max(4, Math.round(m.progress || 0)) : 0)}%`;
        const wEl = card.querySelector('[data-ap-bind="power"]');
        if (wEl) { const t = formatPower(m.powerW); if (wEl.textContent !== t) wEl.textContent = t; }
        const cEl = card.querySelector('[data-ap-bind="cost"]');
        if (cEl) {
          const t = m.estimatedCost != null ? formatKr(m.estimatedCost) : (m.liveCost != null ? formatKr(m.liveCost) : (m.lastEnergyKwh != null ? `${formatNum(m.lastEnergyKwh, 2)} kWh` : "—"));
          if (cEl.textContent !== t) cEl.textContent = t;
        }
        const eEl = card.querySelector('[data-ap-bind="end"]');
        if (eEl) {
          const t = m.endTime ? `Kl. ${m.endTime}` : (m.mode === "running" ? `${Math.round(m.progress || 0)} %` : (m.lastDuration || "Klar"));
          if (eEl.textContent !== t) eEl.textContent = t;
        }
      });
      return true;
    }

    if (this._tab === "climate") {
      setTxt('[data-bind="tf-state"]', ev.isHeating ? "Tilfører varme" : "I termisk balance");
      setTxt('[data-bind="dial-cur"]', `${formatTemp(ev.temp)}°`);
      setTxt('[data-bind="dial-tgt"]', Number.isFinite(ev.targetTemp) ? `${formatTemp(ev.targetTemp)}°` : "—");
      if (ev.opt) {
        const o = ev.opt;
        setTxt('[data-bind="opt-valve"]', `${o.valve ?? 0} %`);
        const vb = root.querySelector('[data-bind="opt-vbar"]');
        if (vb) vb.style.width = `${o.valve ?? 0}%`;
        setTxt('[data-bind="opt-w"]', o.outputW != null ? formatWatts(o.outputW) : "0 W");
        setTxt('[data-bind="opt-util"]', o.utilisation != null ? `${o.utilisation} %` : "—");
        setTxt('[data-bind="opt-share"]', o.share != null ? `${formatNum(o.share, 1)} %` : "—");
        setTxt('[data-bind="opt-cost"]', o.cost != null ? `${formatNum(o.cost, 0)} kr` : "—");
        if (o.heatLoss != null) setTxt('[data-bind="opt-loss"]', formatNum(o.heatLoss, 4));
        if (o.heatingRate != null) setTxt('[data-bind="opt-rate"]', formatNum(o.heatingRate, 4));
      }
      if (ev.floorHeating) {
        const fh = ev.floorHeating;
        setTxt('[data-bind="fh-state"]', fh.active ? "Varmer aktivt" : "Slukket");
        setTxt('[data-bind="fh-temp"]', Number.isFinite(fh.temp) ? `${formatTemp(fh.temp)}°` : "—");
        setTxt('[data-bind="fh-delta"]', Number.isFinite(fh.delta) ? `${fh.delta >= 0 ? "+" : ""}${formatTemp(fh.delta)}°` : "—");
        setTxt('[data-bind="fh-status"]', fh.active ? "Varmer" : "Passiv");
        setTxt('[data-bind="fh-chart-now"]', Number.isFinite(fh.temp) ? `Nu (${formatTemp(fh.temp)}°)` : "");
      }
      setTxt('[data-bind="chart-now"]', `Nu (${formatTemp(ev.temp)}°)`);
      if (Number.isFinite(ev.co2Val)) setTxt('[data-bind="co2-now"]', `Nu (${Math.round(ev.co2Val)} ppm)`);
      return true;
    }

    if (this._tab === "devices") {
      const states = this._host._hass?.states || {};
      ev.lockItems.forEach((l) => {
        const btn = root.querySelector(`[data-lock-entity="${CSS.escape(l.entity)}"]`);
        if (!btn) return;
        const armed = this._isArmed(l.entity);
        btn.className = `ctrl-tile ${l.unlocked ? "danger" : "on"} ${armed ? "warn armed" : ""}`;
        const v = btn.querySelector(".ctrl-val");
        const txt = armed ? `Tryk igen (${confirmSecLeft(this._armedUntil)}s)` : (l.unlocked ? "Ulåst" : "Låst");
        if (v && v.textContent !== txt) v.textContent = txt;
      });
      root.querySelectorAll("[data-dev-entity]").forEach((btn) => {
        const ent = btn.dataset.devEntity;
        const st = states[ent];
        const domain = ent.split(".")[0];
        const active = Boolean(st && ["on", "open", "opening", "detected", "home"].includes(st.state));
        const isOpening = btn.dataset.devOpening === "1";
        btn.className = `ctrl-tile ${isOpening && active ? "warn" : (active ? "on" : "")}`;
        let valText = st ? st.state : "Ukendt";
        if (isOpening) valText = active ? "Åben" : "Lukket";
        else if (btn.dataset.devMotion === "1") valText = active ? "Aktiv nu" : "Rolig";
        else if (domain === "sensor" && st) valText = `${st.state}${st.attributes?.unit_of_measurement ? ` ${st.attributes.unit_of_measurement}` : ""}`;
        else if (domain === "fan") valText = active ? (st?.attributes?.preset_mode || "Tændt") : "Slukket";
        else if (domain === "switch") valText = active ? "Tændt" : "Slukket";
        const v = btn.querySelector(".ctrl-val");
        if (v && v.textContent !== valText) v.textContent = valText;
      });
      return true;
    }

    if (this._tab === "gaming" && ev.gaming?.game) {
      this._playstationCard(room, ev);
      return this._psCard.parentNode === root;
    }

    if (this._tab === "media") {
      ev.mediaDevices.forEach((m) => {
        const card = root.querySelector(`[data-media-card="${CSS.escape(m.entity)}"]`);
        if (!card) return;
        card.classList.toggle("active", m.active);
        const sub = card.querySelector(".media-meta small");
        const txt = m.title ? (m.artist ? `${m.title} · ${m.artist}` : m.title) : (m.active ? "Aktiv" : "Standby");
        if (sub && sub.textContent !== txt) sub.textContent = txt;
        const ppIcon = card.querySelector('[data-media-cmd="media_play_pause"] ha-icon');
        const wantedIc = m.playing ? "mdi:pause" : "mdi:play";
        if (ppIcon && ppIcon.getAttribute("icon") !== wantedIc) ppIcon.setAttribute("icon", wantedIc);
        const sl = card.querySelector(".vol-slider");
        if (sl && this._volDragging !== m.entity && Number(sl.value) !== m.volume) {
          sl.value = String(m.volume);
          if (sl.nextElementSibling) sl.nextElementSibling.textContent = `${m.volume}%`;
        }
      });
      return true;
    }
    return false;
  }

  _patchControlTiles(root) {
    const states = this._host._hass?.states || {};
    root.querySelectorAll("[data-ctrl-entity]").forEach((btn) => {
      const ent = btn.dataset.ctrlEntity;
      const st = states[ent];
      const domain = ent.split(".")[0];
      const on = Boolean(st && ["on", "open", "cleaning", "playing", "unlocked"].includes(st.state));
      btn.classList.toggle("on", on);
      const valText = !st ? "Ukendt"
        : on ? (domain === "valve" ? "Åben" : domain === "fan" ? (st.attributes?.preset_mode || "Aktiv") : "Aktiv")
        : (domain === "automation" ? "Pauset" : "Fra");
      const v = btn.querySelector(".ctrl-val");
      if (v && v.textContent !== valText) v.textContent = valText;
    });
    root.querySelectorAll("[data-fan-card]").forEach((card) => {
      const ent = card.dataset.fanCard;
      const st = states[ent];
      const on = Boolean(st && st.state === "on");
      const activeMode = on ? (st?.attributes?.preset_mode || "") : "off";
      card.classList.toggle("on", on);
      const valText = !st ? "Ukendt" : on ? (st.attributes?.preset_mode || "Tændt") : "Slukket";
      const v = card.querySelector(".ctrl-val");
      if (v && v.textContent !== valText) v.textContent = valText;
      card.querySelectorAll("[data-fan-mode]").forEach((b) => {
        b.classList.toggle("on", b.dataset.fanMode === activeMode);
      });
    });
  }

  _buildHeatPumpTab(ac) {
    if (!ac) return "";
    const c = ac.cfg;
    const modes = ac.modes.length ? ac.modes : ["off", "heat", "cool", "dry", "fan_only"];
    const fans = ac.fanModes.length ? ac.fanModes : ["auto", "Silent", "low", "medium", "high", "Turbo"];
    const toggles = [
      c.turbo && { entity: c.turbo, name: "Turbo 30 min", icon: "mdi:fan-chevron-up", on: ac.turboOn, kind: "switch" },
      c.price_control && { entity: c.price_control, name: "Prisstyring", icon: "mdi:currency-usd", on: ac.priceControlOn, kind: "switch" },
      c.follow_me && { entity: c.follow_me, name: "Follow Me", icon: "mdi:thermometer-check", on: ac.followMeOn, kind: "switch" },
      c.swing_toggle && { entity: c.swing_toggle, name: "Swing til/fra", icon: "mdi:swap-vertical", on: false, kind: "button" },
      c.swing_step && { entity: c.swing_step, name: "Lamel ét trin", icon: "mdi:angle-acute", on: false, kind: "button" },
      c.display && { entity: c.display, name: "Enhed-display", icon: "mdi:led-on", on: false, kind: "button" },
      c.beep && { entity: c.beep, name: "Lydsignal", icon: "mdi:volume-medium", on: ac.beepOn, kind: "switch" },
      c.openings && { entity: c.openings, name: "Vinduesvagt", icon: "mdi:window-open-variant", on: ac.openingsOn, kind: "switch" },
      c.auto_wake && { entity: c.auto_wake, name: "Auto-vågn", icon: "mdi:weather-sunset-up", on: ac.autoWakeOn, kind: "switch" },
      c.supply && { entity: c.supply, name: "Strømforsyning", icon: "mdi:power-plug-outline", on: ac.supplyOn, kind: "switch" },
    ].filter(Boolean);

    return `
      <div class="ac-stage tone-${esc(ac.tone)}">
        <div>${buildAcWindTunnelSvg(ac)}</div>
        <div>
          <div class="sec-title"><span>Varmepumpe · ${esc(ac.name)}</span><span data-bind="ac-status">${esc(ac.online ? ac.statusText : "Offline")}</span></div>
          <div class="ac-sp-row">
            <div>
              <div class="ac-sp-val">${Number.isFinite(ac.target) ? `${formatTemp(ac.target, 0)}°` : "—"}</div>
              <div class="ac-sp-meta">${esc(ac.modeLabel)}${ac.fanLabel ? ` · Blæser ${esc(ac.fanLabel)}` : ""}${ac.priceLevel ? ` · ${esc(ac.priceLevel)}` : ""}</div>
            </div>
            <div style="display:flex;gap:8px">
              <button class="step-btn" type="button" data-climate-step="-1" data-climate-entity="${esc(ac.climate)}" aria-label="Sænk 1 grad"><ha-icon icon="mdi:minus"></ha-icon></button>
              <button class="step-btn" type="button" data-climate-step="1" data-climate-entity="${esc(ac.climate)}" aria-label="Hæv 1 grad"><ha-icon icon="mdi:plus"></ha-icon></button>
            </div>
          </div>
          <div class="ac-modes">
            ${modes.map((m) => `
              <button class="pill-btn ${ac.mode === m ? `active ${m === "heat" ? "heat" : ""}` : ""}" type="button"
                data-ac-mode="${esc(m)}" data-ac-entity="${esc(ac.climate)}">
                <ha-icon icon="${esc(AC_MODE_ICONS[m] || "mdi:thermostat")}"></ha-icon><span>${esc(AC_MODE_LABELS[m] || m)}</span>
              </button>
            `).join("")}
          </div>
        </div>
      </div>

      <div>
        <div class="sec-title"><span>Live drift & økonomi</span><span>${ac.nextChange ? `Næste: ${esc(ac.nextChange)}` : ""}</span></div>
        <div class="kpi-strip">
          <div class="kpi-card"><small>Elforbrug</small><b data-bind="ac-in">${Number.isFinite(ac.inputW) ? formatWatts(ac.inputW) : "0 W"}</b><div class="ksub" data-bind="ac-in-sub">${Number.isFinite(ac.hourCost) ? `${formatNum(ac.hourCost, 2)} kr/t` : "Aktuel effekt"}</div></div>
          <div class="kpi-card"><small>Varmeeffekt</small><b data-bind="ac-out">${Number.isFinite(ac.outputW) ? formatWatts(ac.outputW) : "—"}</b><div class="ksub" data-bind="ac-out-sub">${Number.isFinite(ac.cop) && ac.cop > 0 ? `COP ${formatNum(ac.cop, 1)}` : "Estimeret"}</div></div>
          <div class="kpi-card"><small>I dag</small><b data-bind="ac-day">${Number.isFinite(ac.dailyEnergy) ? `${formatNum(ac.dailyEnergy, 1)} kWh` : "—"}</b><div class="ksub" data-bind="ac-day-sub">${Number.isFinite(ac.dailyCost) ? `${formatNum(ac.dailyCost, 2)} kr i dag` : "Dagsforbrug"}</div></div>
          <div class="kpi-card"><small>Varmepris</small><b data-bind="ac-price">${Number.isFinite(ac.heatPrice) ? `${formatNum(ac.heatPrice, 2)} kr` : "—"}</b><div class="ksub">pr. kWh varme</div></div>
        </div>
      </div>

      <div>
        <div class="sec-title"><span>Blæserhastighed</span><span data-bind="ac-fan-lbl">${esc(ac.fanLabel || "—")}</span></div>
        <div class="profiles">
          ${fans.map((f) => `<button class="pill-btn ${ac.fanMode === f ? "active" : ""}" type="button" data-ac-fan="${esc(f)}" data-ac-entity="${esc(ac.climate)}"><ha-icon icon="mdi:fan"></ha-icon><span>${esc(AC_FAN_LABELS[f] || f)}</span></button>`).join("")}
        </div>
      </div>

      ${ac.programOptions.length && c.program ? `
        <div>
          <div class="sec-title"><span>Program</span><span data-bind="ac-prog-lbl">${esc(ac.program)}</span></div>
          <div class="profiles">
            ${ac.programOptions.map((opt) => `<button class="pill-btn ${ac.program === opt ? "active" : ""}" type="button" data-select-entity="${esc(c.program)}" data-select-option="${esc(opt)}"><ha-icon icon="mdi:tune-variant"></ha-icon><span>${esc(opt)}</span></button>`).join("")}
          </div>
        </div>
      ` : ""}

      <div>
        <div class="sec-title"><span>Funktioner & Avanceret styring</span></div>
        <div class="ctrl-grid">
          ${toggles.map((t) => `
            <button class="ctrl-tile ${t.on ? "on" : ""}" type="button" ${t.kind === "button" ? `data-press-entity="${esc(t.entity)}"` : `data-ctrl-entity="${esc(t.entity)}"`}>
              <span class="ci"><ha-icon icon="${esc(t.icon)}"></ha-icon></span>
              <span class="ctrl-meta"><div class="ctrl-name">${esc(t.name)}</div><div class="ctrl-val">${t.kind === "button" ? "Tryk" : (t.on ? "Aktiv" : "Fra")}</div></span>
            </button>
          `).join("")}
        </div>
      </div>

      ${ac.filterPct != null ? `
        <div class="panel">
          <div class="sec-title"><span>Filtervedligehold</span><span data-bind="ac-filt-lbl">${Math.round(ac.filterHours)} / ${ac.filterAlarm} timer (${ac.filterPct}%)</span></div>
          <div class="bar-track"><div class="bar-fill ${ac.filterDue ? "danger" : "ok"}" data-bind="ac-filt-bar" style="width:${ac.filterPct}%"></div></div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:10px;gap:10px">
            <span style="font-size:11.5px;color:var(--muted)">${ac.filterDue ? "Tid til filterrens." : "Filteret har god driftstid tilbage."}</span>
            ${c.filter_reset ? `<button class="pill-btn ${this._isArmed(c.filter_reset) ? "active" : ""}" type="button" data-armed-press="${esc(c.filter_reset)}"><ha-icon icon="mdi:restore"></ha-icon><span>${this._isArmed(c.filter_reset) ? `Bekræft nulstil (${confirmSecLeft(this._armedUntil)}s)` : "Nulstil tæller"}</span></button>` : ""}
          </div>
        </div>
      ` : ""}
    `;
  }

  _buildLightsTab(room, ev) {
    const sections = [];
    if (room.profile && ev.profileOptions.length) {
      sections.push(`<div>
        <div class="sec-title"><span>Lysprofil</span><span data-bind="prof-cur">${esc(ev.profileCurrentLabel || ev.profileCurrent)}</span></div>
        <div class="profiles">
          ${ev.profileOptions.map((p) => `<button class="pill-btn ${ev.profileCurrent === p.option ? "active" : ""}" type="button" data-profile-entity="${esc(room.profile)}" data-profile-option="${esc(p.option)}"><ha-icon icon="${esc(PROFILE_ICONS[String(p.label).toLowerCase()] || PROFILE_ICONS[String(p.option).toLowerCase()] || "mdi:palette-outline")}"></ha-icon><span>${esc(p.label)}</span></button>`).join("")}
        </div>
      </div>`);
    }

    const lights = ev.individualLights.length ? ev.individualLights : (ev.primaryLightId ? [{
      entity: ev.primaryLightId, name: `${ev.name} lys`, icon: "mdi:lightbulb-group-outline",
      on: ev.anyLightOn, pct: ev.masterBrightness, rgb: ev.masterRgb, supportsBrightness: true,
    }] : []);

    if (lights.length) {
      sections.push(`<div>
        <div class="sec-title"><span>Lamper · træk vandret for at dæmpe</span><span data-bind="lit-count">${ev.litCount} / ${lights.length} tændt</span></div>
        <div class="lights-list">
          ${lights.map((l) => {
            const isOpen = this._expandedLight === l.entity;
            const kMin = l.minKelvin || 2000;
            const kMax = l.maxKelvin || 6500;
            const kOpts = KELVIN_PRESETS.filter((p) => p.k >= kMin - 150 && p.k <= kMax + 150);
            return `<div class="lrow-wrap">
              <div class="lrow ${l.on ? "on" : ""}" data-light-row="${esc(l.entity)}" data-light-zone="${esc(l.zone || "ceiling")}" data-dimmable="${l.supportsBrightness ? "1" : "0"}" style="--rgb:${l.rgb.join(",")};--pct:${l.on ? l.pct : 0}">
                <div class="lrow-fill"></div>
                <button class="lrow-toggle" type="button" data-toggle-entity="${esc(l.entity)}" aria-label="Skift ${esc(l.name)}"><ha-icon icon="${esc(l.icon)}"></ha-icon></button>
                <div class="lrow-info">
                  <div class="lrow-name">${esc(l.name)}</div>
                  <div class="lrow-state">${l.unavailable ? "Utilgængelig" : (l.on ? `${l.pct} %${l.kelvin ? ` · ${l.kelvin} K` : ""}` : "Slukket")}</div>
                </div>
                <button class="lrow-more ${isOpen ? "open" : ""}" type="button" data-toggle-studio="${esc(l.entity)}" aria-label="Farve og lysstyrke"><ha-icon icon="mdi:tune-variant"></ha-icon></button>
              </div>
              <div class="lrow-studio ${isOpen ? "open" : ""}" data-light-studio="${esc(l.entity)}">
                ${l.supportsBrightness ? `<div class="ls-row"><span class="ls-lbl">Styrke</span><div class="ls-chips">${[15, 40, 75, 100].map((v) => `<button class="ls-chip" type="button" data-light-bright="${esc(l.entity)}" data-val="${v}">${v}%</button>`).join("")}</div></div>` : ""}
                ${l.supportsTemp && kOpts.length ? `<div class="ls-row"><span class="ls-lbl">Hvidtone</span><div class="ls-chips">${kOpts.map((p) => `<button class="ls-chip ${l.kelvin && Math.abs(l.kelvin - p.k) < 250 ? "active" : ""}" type="button" data-light-kelvin="${esc(l.entity)}" data-val="${p.k}">${esc(p.label)} ${p.k}K</button>`).join("")}</div></div>` : ""}
                ${l.supportsColor ? `<div class="ls-row"><span class="ls-lbl">Stemning</span><div class="ls-chips">${RGB_SWATCHES.map((sw) => `<button class="ls-swatch" type="button" style="--sw:${sw.rgb.join(",")}" title="${esc(sw.name)}" aria-label="${esc(sw.name)}" data-light-rgb="${esc(l.entity)}" data-val="${sw.rgb.join(",")}"></button>`).join("")}</div></div>` : ""}
                <div class="ls-row"><span class="ls-lbl">Flere valg</span><button class="ls-ext" type="button" data-more-info="${esc(l.entity)}"><ha-icon icon="mdi:open-in-new"></ha-icon>HA detaljer</button></div>
              </div>
            </div>`;
          }).join("")}
        </div>
      </div>`);
    }

    const controls = arr(room.controls).map(normalizeItem).filter(Boolean);
    if (ev.gaming?.lock && !controls.some((c) => c.entity === ev.gaming.lock)) {
      controls.push({ entity: ev.gaming.lock, name: "Forældrelås", icon: "mdi:shield-lock-outline" });
    }
    if (controls.length) {
      const states = this._host._hass?.states || {};
      sections.push(`<div>
        <div class="sec-title"><span>Styring & Tilstande</span></div>
        <div class="ctrl-grid">
          ${controls.map((c) => {
            const st = states[c.entity];
            const domain = c.entity.split(".")[0];
            const on = st && ["on", "open", "cleaning", "playing", "unlocked"].includes(st.state);
            const name = niceName(c.entity, this._host._hass, c.name || c.label);
            const ic = c.icon || st?.attributes?.icon || DOMAIN_ICONS[domain] || "mdi:toggle-switch-outline";
            const fanPresets = domain === "fan" && Array.isArray(st?.attributes?.preset_modes) && st.attributes.preset_modes.length >= 2
              ? st.attributes.preset_modes.map(String)
              : [];
            if (fanPresets.length >= 2) {
              const activeMode = on ? String(st?.attributes?.preset_mode || "") : "off";
              const valText = !st ? "Ukendt" : on ? (st.attributes?.preset_mode || "Tændt") : "Slukket";
              const pills = [
                `<button class="ctrl-fan-btn ${activeMode === "off" ? "on off-pill" : ""}" type="button" data-fan-entity="${esc(c.entity)}" data-fan-mode="off">Sluk</button>`,
                ...fanPresets.map((m) => `<button class="ctrl-fan-btn ${activeMode === m ? "on" : ""}" type="button" data-fan-entity="${esc(c.entity)}" data-fan-mode="${esc(m)}">${esc(m)}</button>`),
              ].join("");
              return `<div class="ctrl-fan-card ${on ? "on" : ""}" data-fan-card="${esc(c.entity)}">
                <div class="ctrl-fan-top">
                  <span class="ci"><ha-icon icon="${esc(ic)}"></ha-icon></span>
                  <span class="ctrl-meta"><div class="ctrl-name">${esc(name)}</div><div class="ctrl-val">${esc(valText)}</div></span>
                </div>
                <div class="ctrl-fan-pills" style="--n:${fanPresets.length + 1}">${pills}</div>
              </div>`;
            }
            const valText = !st ? "Ukendt" : on ? (domain === "valve" ? "Åben" : domain === "fan" ? (st.attributes?.preset_mode || "Aktiv") : "Aktiv") : (domain === "automation" ? "Pauset" : "Fra");
            return `<button class="ctrl-tile ${on ? "on" : ""}" type="button" data-ctrl-entity="${esc(c.entity)}">
              <span class="ci"><ha-icon icon="${esc(ic)}"></ha-icon></span>
              <span class="ctrl-meta"><div class="ctrl-name">${esc(name)}</div><div class="ctrl-val">${esc(valText)}</div></span>
            </button>`;
          }).join("")}
        </div>
      </div>`);
    }
    return sections.join("");
  }

  _buildClimateTab(room, ev) {
    const blocks = [];

    // Over-engineered live Thermal Energy Flow Diagram (when AC or Radiator exists)
    if (ev.ac || ev.opt) {
      blocks.push(`<div class="panel">
        <div class="sec-title"><span>Varmefordeling · Live</span><span data-bind="tf-state">${ev.isHeating ? "Tilfører varme" : "I balance"}</span></div>
        ${buildThermalFlowSvg(ev)}
      </div>`);
    }

    const topPanels = [];
    if (room.climate || Number.isFinite(ev.temp)) {
      const hasTarget = Boolean(room.climate && Number.isFinite(ev.targetTemp));
      const hvacLabel = ev.isHeating ? "Varmer nu" : ({ heat: "Varme", cool: "Køl", auto: "Auto", off: "Fra" }[ev.hvacMode] || "Passiv");
      topPanels.push(`<div class="panel">
        <div class="sec-title"><span>Termostat</span><span>${esc(hvacLabel)}</span></div>
        <div class="dial-wrap">
          ${buildOrbitalThermostatSvg(ev.temp, hasTarget ? ev.targetTemp : ev.temp, ev.isHeating)}
          <div class="dial-center">
            <div class="dial-cur" data-bind="dial-cur">${formatTemp(ev.temp)}°</div>
            <div class="dial-lbl ${ev.isHeating ? "heat" : ""}">${ev.isHeating ? "Varmer op" : (Number.isFinite(ev.comfortTemp) ? `Føles ${formatTemp(ev.comfortTemp)}°` : "Aktuel")}</div>
          </div>
        </div>
        ${hasTarget ? `
          <div class="thermo-ctrls">
            <button class="step-btn" type="button" data-climate-step="-0.5" data-climate-entity="${esc(room.climate)}" aria-label="Sænk 0,5 grad"><ha-icon icon="mdi:minus"></ha-icon></button>
            <div class="tgt-readout"><b data-bind="dial-tgt">${formatTemp(ev.targetTemp)}°</b><small>Måltemperatur</small></div>
            <button class="step-btn" type="button" data-climate-step="0.5" data-climate-entity="${esc(room.climate)}" aria-label="Hæv 0,5 grad"><ha-icon icon="mdi:plus"></ha-icon></button>
          </div>
        ` : ""}
      </div>`);
    }

    if (ev.aq || ev.luxStatus || ev.mould) {
      const aqRows = [];
      if (Number.isFinite(ev.co2Val)) {
        const col = AIR_COLORS[ev.co2Level >= 4 ? "bad" : ev.co2Level >= 2 ? "moderate" : "good"] || "#34d399";
        aqRows.push(`<div class="aq-item"><div class="aq-ring-box">${buildMiniGaugeSvg(ev.co2Val, 1600, col)}<span class="aq-ring-val">${Math.round(ev.co2Val)}</span></div><div class="aq-meta"><b>CO₂</b><small>${ev.co2Val > 1000 ? "Luft ud snart" : "Frisk luft"}</small></div></div>`);
      }
      if (Number.isFinite(ev.pm25Val)) {
        const col = AIR_COLORS[ev.pm25Level >= 3 ? "bad" : ev.pm25Level >= 2 ? "moderate" : "good"] || "#34d399";
        aqRows.push(`<div class="aq-item"><div class="aq-ring-box">${buildMiniGaugeSvg(ev.pm25Val, 60, col)}<span class="aq-ring-val">${Math.round(ev.pm25Val)}</span></div><div class="aq-meta"><b>PM2.5</b><small>µg/m³ partikler</small></div></div>`);
      }
      if (ev.luxStatus) {
        const col = ev.luxStatus.tone === "dark" ? "#fb923c" : "#34d399";
        aqRows.push(`<div class="aq-item"><div class="aq-ring-box">${buildMiniGaugeSvg(ev.luxStatus.value, Math.max(ev.luxStatus.threshold || 40, ev.luxStatus.value || 10, 50), col)}<span class="aq-ring-val">${ev.luxStatus.value}</span></div><div class="aq-meta"><b>Lys (lx)</b><small>${esc(ev.luxStatus.note)}</small></div></div>`);
      }
      if (ev.mould) {
        const col = ev.mould.tone === "danger" ? "#f87171" : ev.mould.tone === "warn" ? "#f59e0b" : "#34d399";
        aqRows.push(`<div class="aq-item"><div class="aq-ring-box">${buildMiniGaugeSvg(Number.isFinite(ev.mould.num) ? ev.mould.num : 15, 100, col)}<span class="aq-ring-val">${esc(Number.isFinite(ev.mould.num) ? `${Math.round(ev.mould.num)}%` : "OK")}</span></div><div class="aq-meta"><b>Skimmel 3d</b><small>${esc(ev.mould.label)}</small></div></div>`);
      }
      topPanels.push(`<div class="panel"><div class="sec-title"><span>Indeklima</span><span>${ev.aq ? esc(ev.aq.label) : ""}</span></div><div class="aq-grid">${aqRows.join("")}</div></div>`);
    }

    if (topPanels.length) blocks.push(`<div class="climate-grid">${topPanels.join("")}</div>`);

    if (ev.opt) {
      const o = ev.opt;
      blocks.push(`<div class="panel">
        <div class="sec-title"><span>Radiator & Rumenergi</span><span>${esc(o.stressed ? "Radiator presset" : (o.demandStatus || o.loopNote || ""))}</span></div>
        ${o.valve != null ? `<div style="display:flex;justify-content:space-between;font-size:12px;font-weight:650"><span>Ventilåbning</span><span data-bind="opt-valve">${o.valve} %</span></div><div class="bar-track" style="margin-bottom:13px"><div class="bar-fill ${o.stressed ? "danger" : ""}" data-bind="opt-vbar" style="width:${o.valve}%"></div></div>` : ""}
        <div class="kpi-strip">
          <div class="kpi-card"><small>Varmeeffekt</small><b data-bind="opt-w">${o.outputW != null ? formatWatts(o.outputW) : "0 W"}</b><div class="ksub">${o.rated ? `af ${o.rated} W nom.` : "Aktuel"}</div></div>
          <div class="kpi-card"><small>Udnyttelse</small><b data-bind="opt-util">${o.utilisation != null ? `${o.utilisation} %` : "—"}</b><div class="ksub">${o.area ? `${formatNum(o.area, 1)} m²` : "Kapacitet"}</div></div>
          <div class="kpi-card"><small>Månedsandel</small><b data-bind="opt-share">${o.share != null ? `${formatNum(o.share, 1)} %` : "—"}</b><div class="ksub">${o.hours != null ? `${formatNum(o.hours, 0)} ventiltimer` : "af husets varme"}</div></div>
          <div class="kpi-card"><small>Est. pris / mdr</small><b data-bind="opt-cost">${o.cost != null ? `${formatNum(o.cost, 0)} kr` : "—"}</b><div class="ksub">${esc(o.loopNote || "Denne måned")}</div></div>
          ${o.heatLoss != null ? `<div class="kpi-card"><small>Varmetab</small><b data-bind="opt-loss">${formatNum(o.heatLoss, 4)}</b><div class="ksub">°C / min indlært</div></div>` : ""}
          ${o.heatingRate != null ? `<div class="kpi-card"><small>Opvarmning</small><b data-bind="opt-rate">${formatNum(o.heatingRate, 4)}</b><div class="ksub">K / min rate</div></div>` : ""}
        </div>
      </div>`);
    }

    if (ev.floorHeating) {
      const fh = ev.floorHeating;
      const fhPts = fh.entity ? this._host._history.get(fh.entity) : null;
      const fhVals = fhPts && fhPts.length >= 2 ? fhPts.map((p) => p.v) : null;
      blocks.push(`<div class="panel">
        <div class="sec-title"><span>${esc(fh.label)} · Returløb</span><span data-bind="fh-state">${fh.active ? "Varmer aktivt" : "Slukket"}</span></div>
        <div class="kpi-strip">
          <div class="kpi-card" ${fh.entity ? `data-more-info="${esc(fh.entity)}" style="cursor:pointer"` : ""}><small>Returtemperatur</small><b data-bind="fh-temp">${Number.isFinite(fh.temp) ? `${formatTemp(fh.temp)}°` : "—"}</b><div class="ksub">Rørføler</div></div>
          <div class="kpi-card"><small>Over rumtemp.</small><b data-bind="fh-delta">${Number.isFinite(fh.delta) ? `${fh.delta >= 0 ? "+" : ""}${formatTemp(fh.delta)}°` : "—"}</b><div class="ksub">ΔT mod rum</div></div>
          <div class="kpi-card" ${fh.activeEntity ? `data-more-info="${esc(fh.activeEntity)}" style="cursor:pointer"` : ""}><small>Status</small><b data-bind="fh-status">${fh.active ? "Varmer" : "Passiv"}</b><div class="ksub">Returventil</div></div>
        </div>
        ${fhVals ? `
          <div class="sec-title" style="margin-top:12px"><span>Returtemperatur · 24 timer</span><span>Min ${formatTemp(Math.min(...fhVals))}° · Maks ${formatTemp(Math.max(...fhVals))}°</span></div>
          <div class="fh-chart-box">${buildChartSvg(fhPts, `fh-${this._roomIndex}`)}</div>
          <div class="chart-legend"><span>24 t siden</span><span>Træk på grafen</span><span data-bind="fh-chart-now">Nu (${formatTemp(fh.temp)}°)</span></div>
        ` : ""}
      </div>`);
    }

    const co2Pts = room.co2 ? this._host._history.get(room.co2) : null;
    if (co2Pts && co2Pts.length >= 2) {
      const cs = summarizeCo2History(co2Pts);
      const curZ = co2Zone(ev.co2Val);
      const maxZ = co2Zone(cs.max);
      const avgZ = co2Zone(cs.avg);
      blocks.push(`<div class="panel">
        <div class="sec-title">
          <span>CO₂-historik · 24 timer</span>
          <span class="co2-verdict ${cs.tone}">${esc(cs.verdict)}</span>
        </div>
        <div class="co2-chart-box">${buildCo2ChartSvg(co2Pts, `co2-${this._roomIndex}`)}</div>
        <div class="co2-stats">
          <div class="co2-stat ${curZ.key}"><small>Aktuel</small><b>${Number.isFinite(ev.co2Val) ? `${Math.round(ev.co2Val)} ppm` : "—"}</b></div>
          <div class="co2-stat ${maxZ.key}"><small>Maks 24t</small><b>${cs.max} ppm</b></div>
          <div class="co2-stat ${avgZ.key}"><small>Gns 24t</small><b>${cs.avg} ppm</b></div>
          <div class="co2-stat ${cs.highMin > 0 ? "high" : (cs.modMin > 0 ? "mod" : "good")}"><small>Over 1000</small><b>${esc(cs.highText)}</b></div>
        </div>
        <div class="co2-legend">
          <span class="co2-dots">
            <span class="co2-dot-item"><i style="background:#5ec299"></i>Frisk (&lt;800)</span>
            <span class="co2-dot-item"><i style="background:#e2a94b"></i>Moderat (800–1000)</span>
            <span class="co2-dot-item"><i style="background:#e06c75"></i>For højt (&gt;1000)</span>
          </span>
          <span data-bind="co2-now">${Number.isFinite(ev.co2Val) ? `Nu (${Math.round(ev.co2Val)} ppm)` : ""}</span>
        </div>
      </div>`);
    }

    const pts = this._host._history.get(room.temperature);
    if (pts && pts.length >= 2) {
      const vals = pts.map((p) => p.v);
      blocks.push(`<div class="panel">
        <div class="sec-title"><span>Temperaturhistorik · 24 timer</span><span>Min ${formatTemp(Math.min(...vals))}° · Maks ${formatTemp(Math.max(...vals))}°</span></div>
        <div class="pop-chart-box">${buildChartSvg(pts, `pop-${this._roomIndex}`)}</div>
        <div class="chart-legend"><span>24 t siden</span><span>Træk på grafen</span><span data-bind="chart-now">Nu (${formatTemp(ev.temp)}°)</span></div>
      </div>`);
    }
    return blocks.join("");
  }

  _buildAppliancesTab(ev) {
    const cards = ev.appliances.map((ap, i) => {
      const m = ap.studio;
      const svgSig = `${m.kind}|${m.mode}|${m.animPhase}|${m.endTime || ""}|${Math.round((m.progress || 0) / 5)}`;
      const pCls = m.mode === "done" ? "done" : m.mode === "running" ? "running" : (m.mode === "paused" || m.mode === "delay" ? "warn" : "");
      const phaseTxt = m.phase && m.phase !== "—" ? m.phase : "";
      const progTxt = m.program && m.program !== "—"
        ? `${m.program}${phaseTxt && m.mode === "running" ? ` · ${phaseTxt}` : ""}`
        : (m.mode === "running" ? (phaseTxt || "Kører") : "Klar til næste kørsel");
      const etaTxt = m.mode === "done"
        ? "Færdig"
        : m.mode === "running"
          ? (m.remainingText && m.remainingText !== "—" ? m.remainingText : (m.endTime ? `Kl. ${m.endTime}` : `${Math.round(m.progress)}%`))
          : m.mode === "paused"
            ? "Pause"
            : m.mode === "delay"
              ? "Planlagt"
              : "Standby";
      const pct = m.mode === "done" ? 100 : (m.mode === "running" || m.mode === "paused" ? Math.max(4, Math.round(m.progress || 0)) : 0);
      const costTxt = m.estimatedCost != null
        ? formatKr(m.estimatedCost)
        : (m.liveCost != null ? formatKr(m.liveCost) : (m.lastEnergyKwh != null ? `${formatNum(m.lastEnergyKwh, 2)} kWh` : "—"));
      const endTxt = m.endTime ? `Kl. ${m.endTime}` : (m.mode === "running" ? `${Math.round(m.progress || 0)} %` : (m.lastDuration || "Klar"));

      const actions = [];
      if (m.mode === "done" && ap.cfg?.mark_unloaded_entity) {
        actions.push(`<button class="ap-st-btn ok" type="button" data-press-entity="${esc(ap.cfg.mark_unloaded_entity)}"><ha-icon icon="mdi:check"></ha-icon>Markér tømt</button>`);
      }
      if (m.mode === "running" && ap.cfg?.pause_entity) {
        actions.push(`<button class="ap-st-btn" type="button" data-press-entity="${esc(ap.cfg.pause_entity)}"><ha-icon icon="mdi:pause"></ha-icon>Pause</button>`);
      }
      if (m.mode === "paused" && ap.cfg?.resume_entity) {
        actions.push(`<button class="ap-st-btn" type="button" data-press-entity="${esc(ap.cfg.resume_entity)}"><ha-icon icon="mdi:play"></ha-icon>Genoptag</button>`);
      }
      if (ap.cfg?.entity) {
        actions.push(`<button class="ap-st-btn" type="button" data-more-info="${esc(ap.cfg.entity)}"><ha-icon icon="mdi:information-outline"></ha-icon>Detaljer</button>`);
      }

      return `<div class="ap-studio-card mode-${esc(m.mode)}" data-ap-idx="${i}" style="--ap-accent:${esc(m.accent)}">
        <div class="ap-studio-visual" data-svg-sig="${esc(svgSig)}">${renderApplianceMachineSvg(m, `rsap-${this._roomIndex}-${i}`)}</div>
        <div class="ap-studio-info">
          <div class="ap-st-head">
            <div class="ap-st-title">
              <b>${esc(m.name)}</b>
              ${ap.subtitle ? `<small>${esc(ap.subtitle)}</small>` : ""}
            </div>
            <span class="ap-st-pill ${pCls}"><span class="dot"></span><span>${esc(m.modeLabel || "Standby")}</span></span>
          </div>
          <div>
            <div class="ap-st-prog-row">
              <span class="ap-st-prog-name">${esc(progTxt)}</span>
              <span class="ap-st-eta ${m.mode === "done" ? "done" : ""}">${esc(etaTxt)}</span>
            </div>
            <div class="ap-st-bar" style="margin-top:6px"><i style="width:${pct}%"></i></div>
          </div>
          <div class="ap-st-metrics">
            <div class="ap-st-m"><small>Effekt</small><b data-ap-bind="power">${esc(formatPower(m.powerW))}</b></div>
            <div class="ap-st-m"><small>${m.estimatedCost != null || m.liveCost != null ? "Pris" : "Seneste"}</small><b data-ap-bind="cost">${esc(costTxt)}</b></div>
            <div class="ap-st-m"><small>${m.endTime ? "Færdig" : "Varighed"}</small><b data-ap-bind="end">${esc(endTxt)}</b></div>
          </div>
          ${actions.length ? `<div class="ap-st-actions">${actions.join("")}</div>` : ""}
        </div>
      </div>`;
    }).join("");

    let ovenCard = "";
    if (ev.oven) {
      const ov = ev.oven;
      const ovMode = ov.active ? "running" : (ov.hot ? "paused" : "idle");
      const ovPillCls = ov.active ? "running" : (ov.hot ? "warn" : "");
      const ovTempTxt = ov.temp != null ? `${formatTemp(ov.temp, 0)}°` : "—";
      const ovTargetTxt = ov.targetTemp != null ? `${formatTemp(ov.targetTemp, 0)}°` : "—";
      const ovProg = ov.active && ov.temp != null && ov.targetTemp > 25
        ? clamp(Math.round(((ov.temp - 20) / Math.max(1, ov.targetTemp - 20)) * 100), 8, 100)
        : 0;
      const ovSubLine = ov.active
        ? `${ov.steaming ? "Damp · " : ""}${ov.recipe || `Mål ${ovTargetTxt}`}`
        : (ov.recipe ? `Valgt: ${ov.recipe}` : "Klar til tilberedning");
      const ovActions = [];
      if (ov.lampEntity) {
        ovActions.push(`<button class="ap-st-btn ${ov.lampOn ? "ok" : ""}" type="button" data-ctrl-entity="${esc(ov.lampEntity)}"><ha-icon icon="mdi:lightbulb-outline"></ha-icon>${ov.lampOn ? "Lys tændt" : "Ovnlys"}</button>`);
      }
      if (ov.active && ov.stopEntity) {
        ovActions.push(`<button class="ap-st-btn" type="button" data-press-entity="${esc(ov.stopEntity)}"><ha-icon icon="mdi:stop"></ha-icon>Stop</button>`);
      }
      if (ov.entity) {
        ovActions.push(`<button class="ap-st-btn" type="button" data-more-info="${esc(ov.entity)}"><ha-icon icon="mdi:information-outline"></ha-icon>Detaljer</button>`);
      }
      ovenCard = `<div class="ap-studio-card mode-${ovMode}" style="--ap-accent:#f59e0b">
        <div class="ap-studio-visual ap-oven-visual ${ov.active ? "is-oven-active" : ""} ${ov.hot ? "is-oven-hot" : ""} ${ov.lampOn || ov.active ? "is-oven-lamp" : ""} ${ov.steaming ? "is-oven-steam" : ""}">
          <svg viewBox="0 0 110 88" aria-hidden="true">
            <rect x="8" y="14" width="94" height="62" rx="7" fill="#1b202b" stroke="rgba(226,232,240,0.22)" stroke-width="1.3"/>
            <rect x="86" y="21" width="11" height="48" rx="3" fill="rgba(56,189,248,0.14)" stroke="rgba(125,211,252,0.34)" stroke-width="1"/>
            <rect x="87.5" y="34" width="8" height="33.5" rx="2" fill="rgba(56,189,248,0.44)"/>
            <rect x="16" y="21" width="64" height="4.5" rx="2" fill="#64748b"/>
            <rect x="16" y="28" width="64" height="39" rx="4" class="sc-oven-glass"/>
            <ellipse class="sc-oven-glow" cx="48" cy="48" rx="28" ry="16" fill="#f59e0b"/>
            <line class="sc-oven-coil" x1="22" y1="32.5" x2="74" y2="32.5"/>
            <g class="sc-oven-fan" transform="translate(48 48)">
              <circle r="8" fill="none" stroke="rgba(226,232,240,0.2)" stroke-width="1"/>
              <line x1="-6.5" y1="0" x2="6.5" y2="0" stroke="rgba(226,232,240,0.45)" stroke-width="1.5" stroke-linecap="round"/>
              <line x1="0" y1="-6.5" x2="0" y2="6.5" stroke="rgba(226,232,240,0.45)" stroke-width="1.5" stroke-linecap="round"/>
            </g>
            <line x1="20" y1="45" x2="76" y2="45" stroke="rgba(226,232,240,0.22)" stroke-width="1.1"/>
            <line x1="20" y1="56" x2="76" y2="56" stroke="rgba(226,232,240,0.22)" stroke-width="1.1"/>
          </svg>
        </div>
        <div class="ap-studio-info">
          <div class="ap-st-head">
            <div class="ap-st-title">
              <b>${esc(ov.name)}</b>
              <small>${esc(ov.subtitle)}</small>
            </div>
            <span class="ap-st-pill ${ovPillCls}"><span class="dot"></span><span>${esc(ov.modeLabel)}</span></span>
          </div>
          <div>
            <div class="ap-st-prog-row">
              <span class="ap-st-prog-name">${esc(ovSubLine)}</span>
              <span class="ap-st-eta">${esc(ov.timerText || (ov.active ? `${ovTempTxt} / ${ovTargetTxt}` : ovTempTxt))}</span>
            </div>
            <div class="ap-st-bar" style="margin-top:6px"><i style="width:${ovProg}%"></i></div>
          </div>
          <div class="ap-st-metrics">
            <div class="ap-st-m"><small>Temperatur</small><b>${esc(ovTempTxt)}${ov.targetTemp != null ? ` / ${esc(ovTargetTxt)}` : ""}</b></div>
            <div class="ap-st-m"><small>Effekt</small><b>${esc(ov.watts != null ? formatPower(ov.watts) : "—")}</b></div>
            <div class="ap-st-m"><small>Fugtighed</small><b>${esc(ov.humidity != null ? `${ov.humidity} %` : "—")}</b></div>
          </div>
          ${ovActions.length ? `<div class="ap-st-actions">${ovActions.join("")}</div>` : ""}
        </div>
      </div>`;
    }

    const totalActive = ev.activeAppliances.length + (ev.oven?.active ? 1 : 0);
    return `<div>
      <div class="sec-title"><span>Hvidevarer · Live Studio</span><span>${totalActive ? `${totalActive} aktiv` : "Alle klar"}</span></div>
      <div class="ap-studio-grid">${cards}${ovenCard}</div>
    </div>`;
  }

  _buildDevicesTab(room, ev) {
    const sections = [];
    const states = this._host._hass?.states || {};
    if (ev.lockItems.length) {
      sections.push(`<div><div class="sec-title"><span>Låse · 2-trins sikkerhed</span></div><div class="ctrl-grid">
        ${ev.lockItems.map((l) => {
          const armed = this._isArmed(l.entity);
          return `<button class="ctrl-tile ${l.unlocked ? "danger" : "on"} ${armed ? "warn armed" : ""}" type="button" data-lock-entity="${esc(l.entity)}">
            <span class="ci"><ha-icon icon="${l.unlocked ? "mdi:lock-open-variant" : "mdi:lock"}"></ha-icon></span>
            <span class="ctrl-meta"><div class="ctrl-name">${esc(l.name)}</div><div class="ctrl-val">${armed ? `Tryk igen (${confirmSecLeft(this._armedUntil)}s)` : (l.unlocked ? "Ulåst" : "Låst")}</div></span>
          </button>`;
        }).join("")}
      </div></div>`);
    }
    const seen = new Set();
    const allDevs = [...arr(room.openings), ...arr(room.devices)].map(normalizeItem).filter((d) => {
      if (!d || seen.has(d.entity)) return false;
      seen.add(d.entity);
      return true;
    });
    if (allDevs.length) {
      sections.push(`<div><div class="sec-title"><span>Døre, Vinduer & Sensorer</span></div><div class="ctrl-grid">
        ${allDevs.map((d) => {
          const st = states[d.entity];
          const domain = d.entity.split(".")[0];
          const isSwitchable = ["switch", "fan", "valve", "cover"].includes(domain);
          const active = st && ["on", "open", "opening", "detected", "home"].includes(st.state);
          const dc = st?.attributes?.device_class || "";
          const isOpening = ["door", "window", "garage_door", "opening"].includes(dc) || d.entity.includes("vindue") || d.entity.includes("dor") || d.entity.includes("port");
          const name = niceName(d.entity, this._host._hass, d.name || d.label);
          const ic = d.icon || st?.attributes?.icon || (isOpening ? (active ? "mdi:window-open-variant" : "mdi:window-closed-variant") : DOMAIN_ICONS[domain] || "mdi:radiobox-marked");
          const isMotion = dc === "motion" || dc === "occupancy" || dc === "presence" || d.entity.includes("presence");
          let valText = st ? st.state : "Ukendt";
          if (isOpening) valText = active ? "Åben" : "Lukket";
          else if (isMotion) valText = active ? "Aktiv nu" : "Rolig";
          else if (domain === "sensor" && st) valText = `${st.state}${st.attributes?.unit_of_measurement ? ` ${st.attributes.unit_of_measurement}` : ""}`;
          else if (domain === "fan") valText = active ? (st?.attributes?.preset_mode || "Tændt") : "Slukket";
        else if (domain === "switch") valText = active ? "Tændt" : "Slukket";
          return `<button class="ctrl-tile ${isOpening && active ? "warn" : (active ? "on" : "")}" type="button" data-dev-entity="${esc(d.entity)}" data-dev-opening="${isOpening ? "1" : "0"}" data-dev-motion="${isMotion ? "1" : "0"}" ${isSwitchable ? `data-ctrl-entity="${esc(d.entity)}"` : `data-more-info="${esc(d.entity)}"`}>
            <span class="ci"><ha-icon icon="${esc(ic)}"></ha-icon></span>
            <span class="ctrl-meta"><div class="ctrl-name">${esc(name)}</div><div class="ctrl-val">${esc(valText)}</div></span>
          </button>`;
        }).join("")}
      </div></div>`);
    }
    if (ev.batteries.length) {
      sections.push(`<div><div class="sec-title"><span>Batterier</span><span>${ev.lowBatteries.length ? `${ev.lowBatteries.length} lav` : "Alle OK"}</span></div><div class="bat-list">
        ${ev.batteries.map((b) => {
          const low = b.pct != null && b.pct <= 20;
          return `<span class="bat-pill ${low ? "low" : ""}"><ha-icon icon="${low ? "mdi:battery-alert-variant-outline" : "mdi:battery-high"}" style="--mdc-icon-size:13px"></ha-icon>${esc(b.name.replace(/\s*battery$/i, ""))}: ${b.pct != null ? `${b.pct}%` : "—"}</span>`;
        }).join("")}
      </div></div>`);
    }
    return sections.join("");
  }

  _buildMediaTab(ev) {
    return ev.mediaDevices.map((m) => `
      <div class="media-card ${m.active ? "active" : ""}" data-media-card="${esc(m.entity)}">
        <div class="media-head">
          <div class="media-ic"><ha-icon icon="${esc(m.icon)}"></ha-icon></div>
          <div class="media-meta"><b>${esc(m.name)}</b><small>${esc(m.title ? (m.artist ? `${m.title} · ${m.artist}` : m.title) : (m.active ? "Aktiv" : "Standby"))}</small></div>
          <button class="mbtn" type="button" data-more-info="${esc(m.entity)}" aria-label="Fjernbetjening"><ha-icon icon="mdi:remote"></ha-icon></button>
        </div>
        <div class="media-btns">
          <button class="mbtn" type="button" data-media-cmd="toggle" data-media-entity="${esc(m.entity)}" aria-label="Tænd/sluk"><ha-icon icon="mdi:power"></ha-icon></button>
          <button class="mbtn" type="button" data-media-cmd="media_previous_track" data-media-entity="${esc(m.entity)}" aria-label="Forrige"><ha-icon icon="mdi:skip-previous"></ha-icon></button>
          <button class="mbtn primary" type="button" data-media-cmd="media_play_pause" data-media-entity="${esc(m.entity)}" aria-label="Afspil/Pause"><ha-icon icon="${m.playing ? "mdi:pause" : "mdi:play"}"></ha-icon></button>
          <button class="mbtn" type="button" data-media-cmd="media_next_track" data-media-entity="${esc(m.entity)}" aria-label="Næste"><ha-icon icon="mdi:skip-next"></ha-icon></button>
        </div>
        ${m.supportsVolume ? `<div class="vol-row"><ha-icon icon="${m.muted ? "mdi:volume-off" : "mdi:volume-high"}"></ha-icon><input class="vol-slider" type="range" min="0" max="100" value="${m.volume}" data-vol-entity="${esc(m.entity)}"><span style="min-width:34px;text-align:right;font-size:11.5px;font-weight:700">${m.volume}%</span></div>` : ""}
      </div>
    `).join("");
  }

  _clearArmed() {
    this._armedEntity = null;
    this._armedUntil = 0;
    if (this._armedTick) { clearInterval(this._armedTick); this._armedTick = null; }
  }
  _isArmed(key) {
    return Boolean(this._armedEntity === key && this._armedUntil > Date.now());
  }
  _startArmedTick() {
    if (this._armedTick) clearInterval(this._armedTick);
    this._armedTick = setInterval(() => {
      if (!this._armedEntity || this._armedUntil <= Date.now()) {
        this._clearArmed();
      }
      this.update();
    }, 250);
  }
  _armOrRun(entity, fn) {
    if (this._isArmed(entity)) {
      this._clearArmed();
      fn();
      haptic("success");
    } else {
      this._clearArmed();
      this._armedEntity = entity;
      this._armedUntil = Date.now() + CONFIRM_MS;
      this._startArmedTick();
      haptic("warning");
    }
    this.update();
  }

  _getEffectiveTarget(entityId) {
    const st = this._host?._hass?.states?.[entityId];
    const real = Number(st?.attributes?.temperature);
    const pending = this._pendingTargets.get(entityId);
    if (pending) {
      if (Date.now() > pending.until || (Number.isFinite(real) && Math.abs(real - pending.val) < 0.05)) {
        this._pendingTargets.delete(entityId);
      } else {
        return pending.val;
      }
    }
    return real;
  }

  _stepClimateTarget(entityId, delta) {
    const st = this._host?._hass?.states?.[entityId];
    const cur = this._getEffectiveTarget(entityId);
    if (!Number.isFinite(cur)) return;
    const minT = Number.isFinite(Number(st?.attributes?.min_temp)) ? Number(st.attributes.min_temp) : 5;
    const maxT = Number.isFinite(Number(st?.attributes?.max_temp)) ? Number(st.attributes.max_temp) : 30;
    const next = clamp(Math.round((cur + delta) * 2) / 2, minT, maxT);
    this._pendingTargets.set(entityId, { val: next, until: Date.now() + 2600 });
    this._host._callService("climate", "set_temperature", { entity_id: entityId, temperature: next });
    haptic("selection");
    this.update();
  }

  _resolveHeroClimate(room, ev) {
    const radEnt = room.climate || "";
    const acEnt = ev.ac?.climate || "";
    if (!radEnt && !acEnt) return null;
    const useAc = Boolean(acEnt && (!radEnt || this._heroClimateMode === "ac"));
    const entity = useAc ? acEnt : radEnt;
    const st = this._host?._hass?.states?.[entity];
    const attrStep = Number(st?.attributes?.target_temp_step);
    const step = Number.isFinite(attrStep) && attrStep > 0 ? attrStep : (useAc ? 1 : 0.5);
    const target = this._getEffectiveTarget(entity);
    const hvacAct = String(st?.attributes?.hvac_action || "").toLowerCase();
    const tone = useAc
      ? (ev.ac?.active ? ev.ac.tone : "")
      : (hvacAct === "heating" || ev.isHeating ? "heat" : "");
    return {
      entity,
      step,
      target,
      tone,
      icon: useAc ? "mdi:air-conditioner" : "mdi:radiator",
      label: useAc ? "Varmepumpe" : "Radiator",
      canSwitch: Boolean(radEnt && acEnt),
    };
  }

  _handleClick(e) {
    const target = e.composedPath().find((n) => n instanceof HTMLElement && (
      n.dataset?.close || n.dataset?.tab || n.dataset?.switchRoom != null || n.dataset?.action ||
      n.dataset?.roomAction || n.dataset?.heroStep != null ||
      n.dataset?.profileEntity || n.dataset?.selectEntity || n.dataset?.toggleEntity ||
      n.dataset?.toggleStudio || n.dataset?.lightBright || n.dataset?.lightKelvin || n.dataset?.lightRgb ||
      n.dataset?.moreInfo || n.dataset?.ctrlEntity || n.dataset?.fanEntity || n.dataset?.pressEntity || n.dataset?.armedPress ||
      n.dataset?.climateStep || n.dataset?.acMode || n.dataset?.acFan || n.dataset?.navPath ||
      n.dataset?.lockEntity || n.dataset?.mediaCmd
    ));
    if (!target) {
      if (this._armedEntity) { this._clearArmed(); this.update(); }
      return;
    }
    if (target.dataset.close === "backdrop") { if (e.composedPath()[0] === this._el.backdrop) this.close(); return; }
    if (target.dataset.close === "btn") { this.close(); return; }
    if (target.dataset.switchRoom != null) { this.switchRoom(Number(target.dataset.switchRoom)); return; }
    if (target.dataset.tab) { this._clearArmed(); this._tab = target.dataset.tab; this.update(); haptic("selection"); return; }
    if (target.dataset.action === "hero-climate-cycle") {
      const room = this._host?._rooms?.[this._roomIndex];
      const ev = this._host?._evaluated?.[this._roomIndex];
      if (!room || !ev) return;
      if (room.climate && ev.ac?.climate) {
        this._heroClimateMode = this._heroClimateMode === "ac" ? "rad" : "ac";
        haptic("selection");
        this.update();
      } else {
        const tabs = this._availableTabs();
        const wanted = ev.ac?.climate && !room.climate ? "heatpump" : "climate";
        if (tabs.some((t) => t.id === wanted)) {
          this._clearArmed();
          this._tab = wanted;
          haptic("selection");
          this.update();
        }
      }
      return;
    }
    if (target.dataset.heroStep != null) {
      const room = this._host?._rooms?.[this._roomIndex];
      const ev = this._host?._evaluated?.[this._roomIndex];
      const hc = room && ev ? this._resolveHeroClimate(room, ev) : null;
      if (hc) this._stepClimateTarget(hc.entity, Number(target.dataset.heroStep) * hc.step);
      return;
    }
    if (target.dataset.action === "master-light") {
      const ev = this._host?._evaluated?.[this._roomIndex];
      if (ev?.primaryLightId) {
        this._armOrRun("master-light", () => {
          const latest = this._host?._evaluated?.[this._roomIndex] || ev;
          this._host._callService("light", latest.anyLightOn ? "turn_off" : "turn_on", { entity_id: latest.primaryLightId });
        });
      }
      return;
    }
    if (target.dataset.roomAction) {
      const kind = target.dataset.roomAction;
      const room = this._host?._rooms?.[this._roomIndex];
      const ev = this._host?._evaluated?.[this._roomIndex];
      if (!room || !ev) return;
      const callSvcObj = (act) => {
        if (!act?.service || !act.service.includes(".")) return;
        const [domain, svc] = act.service.split(".", 2);
        this._host._callService(domain, svc, act.data || {});
      };
      const runReset = () => {
        if (ev.roomResetAction) {
          callSvcObj(ev.roomResetAction);
        } else if (room.override && ev.overrideOn) {
          this._host._callService("input_boolean", "turn_off", { entity_id: room.override });
        }
        if (room.profile && ev.defaultProfile && ev.profileCurrent !== ev.defaultProfile) {
          this._host._callService("input_select", "select_option", { entity_id: room.profile, option: ev.defaultProfile });
        }
        this._resetFlashRoom = this._roomIndex;
        this._resetFlashUntil = Date.now() + 1800;
        if (this._resetFlashTimer) clearTimeout(this._resetFlashTimer);
        this._resetFlashTimer = setTimeout(() => { this._resetFlashTimer = null; this.update(); }, 1850);
        haptic("success");
        this.update();
      };
      if (kind === "off" && ev.roomOffAction) {
        const execOff = () => { callSvcObj(ev.roomOffAction); haptic("light"); };
        if (ev.roomOffAction.confirm === false) execOff();
        else this._armOrRun("room-off", execOff);
        return;
      }
      if (kind === "reset" || kind === "presence-override") {
        this._clearArmed();
        runReset();
        return;
      }
      return;
    }
    if (target.dataset.profileEntity) { this._host._callService("input_select", "select_option", { entity_id: target.dataset.profileEntity, option: target.dataset.profileOption }); haptic("selection"); return; }
    if (target.dataset.selectEntity) { this._host._callService("select", "select_option", { entity_id: target.dataset.selectEntity, option: target.dataset.selectOption }); haptic("selection"); return; }
    if (target.dataset.acMode) { this._host._callService("climate", "set_hvac_mode", { entity_id: target.dataset.acEntity, hvac_mode: target.dataset.acMode }); haptic("selection"); return; }
    if (target.dataset.acFan) { this._host._callService("climate", "set_fan_mode", { entity_id: target.dataset.acEntity, fan_mode: target.dataset.acFan }); haptic("selection"); return; }
    if (target.dataset.pressEntity) { this._host._callService("button", "press", { entity_id: target.dataset.pressEntity }); haptic("light"); return; }
    if (target.dataset.armedPress) { const ent = target.dataset.armedPress; this._armOrRun(ent, () => this._host._callService("button", "press", { entity_id: ent })); return; }
    if (target.dataset.toggleEntity) { this._host._toggleEntity(target.dataset.toggleEntity); haptic("light"); return; }
    if (target.dataset.toggleStudio) {
      const ent = target.dataset.toggleStudio;
      this._expandedLight = this._expandedLight === ent ? null : ent;
      this._el.body.querySelectorAll("[data-light-studio]").forEach((el) => {
        el.classList.toggle("open", el.dataset.lightStudio === this._expandedLight);
      });
      this._el.body.querySelectorAll("[data-toggle-studio]").forEach((el) => {
        el.classList.toggle("open", el.dataset.toggleStudio === this._expandedLight);
      });
      haptic("selection");
      return;
    }
    if (target.dataset.lightBright) {
      this._host._callService("light", "turn_on", { entity_id: target.dataset.lightBright, brightness_pct: Number(target.dataset.val) });
      haptic("selection");
      return;
    }
    if (target.dataset.lightKelvin) {
      this._host._callService("light", "turn_on", { entity_id: target.dataset.lightKelvin, color_temp_kelvin: Number(target.dataset.val) });
      haptic("selection");
      return;
    }
    if (target.dataset.lightRgb) {
      const rgb = target.dataset.val.split(",").map(Number);
      this._host._callService("light", "turn_on", { entity_id: target.dataset.lightRgb, rgb_color: rgb });
      haptic("selection");
      return;
    }
    if (target.dataset.moreInfo) { const ent = target.dataset.moreInfo; this.close(); this._host._openMoreInfo(ent); return; }
    if (target.dataset.fanEntity) {
      const ent = target.dataset.fanEntity;
      const mode = target.dataset.fanMode;
      if (!mode || mode === "off") this._host._callService("fan", "turn_off", { entity_id: ent });
      else this._host._callService("fan", "set_preset_mode", { entity_id: ent, preset_mode: mode });
      haptic("selection");
      return;
    }
    if (target.dataset.ctrlEntity) { this._host._toggleEntity(target.dataset.ctrlEntity); haptic("light"); return; }
    if (target.dataset.lockEntity) {
      const ent = target.dataset.lockEntity;
      this._armOrRun(ent, () => { const st = this._host._hass?.states?.[ent]?.state; this._host._callService("lock", st === "unlocked" ? "lock" : "unlock", { entity_id: ent }); });
      return;
    }
    if (target.dataset.climateStep) {
      this._stepClimateTarget(target.dataset.climateEntity, Number(target.dataset.climateStep));
      return;
    }
    if (target.dataset.navPath) { const p = target.dataset.navPath; this.close(); window.history.pushState(null, "", p); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); return; }
    if (target.dataset.mediaCmd) { this._host._callService("media_player", target.dataset.mediaCmd, { entity_id: target.dataset.mediaEntity }); haptic("light"); }
  }

  _handleTouchStart(e) {
    if (e.touches.length !== 1) return;
    const path = e.composedPath();
    const isHandle = path.some((n) => n instanceof HTMLElement && n.dataset?.dragSheet !== undefined);
    const isInteractiveBtn = path.some((n) => n instanceof HTMLElement && (
      n.tagName === "BUTTON" || n.tagName === "INPUT" || n.dataset?.lightRow ||
      n.classList?.contains("fh-chart-box") || n.classList?.contains("pop-chart-box") || n.classList?.contains("co2-chart-box")
    ));
    const isHero = !isInteractiveBtn && path.some((n) => n instanceof HTMLElement && (n.classList?.contains("hero-stage") || n.classList?.contains("deck-top")));
    const isBodyAtTop = !isInteractiveBtn && path.some((n) => n === this._el.body) && this._el.body.scrollTop <= 0;
    if (!isHandle && !isHero && !isBodyAtTop) return;
    const t = e.touches[0];
    this._sheetDrag = {
      startX: t.clientX,
      startY: t.clientY,
      lastY: t.clientY,
      startAt: Date.now(),
      isHandle,
      fromBody: isBodyAtTop && !isHandle && !isHero,
      active: isHandle,
      dy: 0,
    };
    if (isHandle) {
      e.preventDefault();
      this.shadowRoot.querySelector("[data-drag-sheet]")?.classList.add("dragging");
    }
  }

  _handleTouchMove(e) {
    const d = this._sheetDrag;
    if (!d || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - d.startX;
    const dy = t.clientY - d.startY;
    if (!d.active) {
      if (d.fromBody && (dy < 0 || this._el.body.scrollTop > 0)) {
        this._sheetDrag = null;
        return;
      }
      if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) {
        this._sheetDrag = null;
        return;
      }
      if (dy > 8 && dy > Math.abs(dx) * 1.2) {
        d.active = true;
        this.shadowRoot.querySelector("[data-drag-sheet]")?.classList.add("dragging");
      } else {
        return;
      }
    }
    // Critical on iOS / HA Companion App: block native pull-to-refresh!
    e.preventDefault();
    d.lastY = t.clientY;
    d.dy = Math.max(0, dy);
    this._el.deck.style.transition = "none";
    this._el.deck.style.transform = `translateY(${d.dy}px)`;
    this._el.backdrop.style.transition = "none";
    this._el.backdrop.style.opacity = String(clamp(1 - d.dy / 460, 0.25, 1));
  }

  _handleTouchEnd(_e, cancelled = false) {
    const d = this._sheetDrag;
    if (!d) return;
    this._sheetDrag = null;
    this.shadowRoot.querySelector("[data-drag-sheet]")?.classList.remove("dragging");
    if (!d.active) return;
    const dt = Math.max(1, Date.now() - d.startAt);
    const vel = d.dy / dt;
    this._el.deck.style.transition = "";
    this._el.backdrop.style.transition = "";
    if (!cancelled && (d.dy > 75 || (d.dy > 32 && vel > 0.42))) {
      this._el.deck.style.transform = "";
      this._el.backdrop.style.opacity = "";
      this.close();
      haptic("light");
    } else {
      this._el.deck.style.transform = "";
      this._el.backdrop.style.opacity = "";
    }
  }

  _handlePointerDown(e) {
    const handle = e.composedPath().find((n) => n instanceof HTMLElement && n.dataset?.dragSheet !== undefined);
    if (handle) {
      if (e.pointerType === "touch") return; // handled by non-passive touch listeners above
      const startY = e.clientY;
      const startAt = Date.now();
      const deck = this._el.deck;
      const backdrop = this._el.backdrop;
      handle.classList.add("dragging");
      let dy = 0;
      const onMove = (ev) => {
        dy = Math.max(0, ev.clientY - startY);
        deck.style.transition = "none";
        deck.style.transform = `translateY(${dy}px)`;
        backdrop.style.transition = "none";
        backdrop.style.opacity = String(clamp(1 - dy / 460, 0.25, 1));
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        handle.classList.remove("dragging");
        deck.style.transition = "";
        deck.style.transform = "";
        backdrop.style.transition = "";
        backdrop.style.opacity = "";
        const vel = dy / Math.max(1, Date.now() - startAt);
        if (dy > 75 || (dy > 32 && vel > 0.42)) { this.close(); haptic("light"); }
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      return;
    }
    const row = e.composedPath().find((n) => n instanceof HTMLElement && n.dataset?.lightRow);
    if (!row || row.dataset.dimmable !== "1") return;
    if (e.composedPath().some((n) => n instanceof HTMLElement && (n.dataset?.toggleEntity || n.dataset?.toggleStudio || n.dataset?.moreInfo))) return;

    const entity = row.dataset.lightRow;
    const zone = row.dataset.lightZone || "ceiling";
    const rect = row.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const wasOn = row.classList.contains("on");
    let moved = false;
    let cancelled = false;
    let pct = clamp(Math.round(((e.clientX - rect.left) / rect.width) * 100), 1, 100);

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
    const onCancel = () => {
      cancelled = true;
      cleanup();
      row.classList.remove("dragging");
      if (this._draggingEntity === entity) {
        this._draggingEntity = null;
        this.update();
      }
    };
    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { onCancel(); return; }
        if (!wasOn) {
          if (Math.abs(dx) > 18) onCancel();
          return;
        }
        if (Math.abs(dx) < 14 || Math.abs(dx) <= Math.abs(dy) * 1.6) return;
      }
      moved = true;
      pct = clamp(Math.round(((ev.clientX - rect.left) / rect.width) * 100), 1, 100);
      this._draggingEntity = entity;
      row.classList.add("dragging", "on");
      row.style.setProperty("--pct", String(pct));
      const stateEl = row.querySelector(".lrow-state");
      if (stateEl) stateEl.textContent = `${pct} %`;
      // Zone-reactive live preview directly on the top Diorama stage while dragging!
      this._el.heroStage.classList.add("is-lit");
      this._el.heroStage.style.setProperty(`--z-${zone}`, (pct / 100).toFixed(2));
      this._el.heroStage.classList.add(`is-${zone}-lit`);
      if (zone === "ceiling") this._el.heroStage.style.setProperty("--level", (pct / 100).toFixed(2));
    };
    const onUp = (ev) => {
      cleanup();
      row.classList.remove("dragging");
      if (cancelled) return;
      if (!moved && (Math.abs(ev.clientY - startY) > 10 || Math.abs(ev.clientX - startX) > 14)) return;
      if (moved) { this._host._callService("light", "turn_on", { entity_id: entity, brightness_pct: pct }); haptic("selection"); }
      else { this._host._toggleEntity(entity); haptic("light"); }
      setTimeout(() => { this._draggingEntity = null; this.update(); }, 280);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  }

  _handleInput(e) {
    const slider = e.composedPath().find((n) => n instanceof HTMLInputElement && n.dataset?.volEntity);
    if (!slider) return;
    this._volDragging = slider.dataset.volEntity;
    if (slider.nextElementSibling) slider.nextElementSibling.textContent = `${slider.value}%`;
  }

  _handleChange(e) {
    const slider = e.composedPath().find((n) => n instanceof HTMLInputElement && n.dataset?.volEntity);
    if (!slider) return;
    this._host._callService("media_player", "volume_set", { entity_id: slider.dataset.volEntity, volume_level: clamp(Number(slider.value) / 100, 0, 1) });
    setTimeout(() => { this._volDragging = null; this.update(); }, 260);
  }
}

if (!customElements.get("ha-room-studio-modal")) customElements.define("ha-room-studio-modal", HaRoomStudioModal);

/**
 * Main Card: custom:ha-room-studio-card (v3.0 Living Diorama Overview + Command Deck Popup)
 */
class HaRoomStudioCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._rooms = [];
    this._evaluated = [];
    this._hass = null;
    this._env = null;
    this._filter = null;
    this._allOffUntil = 0;
    this._armedDimmer = null;
    this._confirmTimer = null;
    this._history = new Map();
    this._historyFetchedAt = 0;
    this._historyLoading = false;
    this._draggingCardIdx = -1;
    this._modal = null;
    this._entered = false;
    this._enterCtrl = null;
    this._rootClickBound = false;
    this._watchIds = [];
    this._lastStates = null;
    this._editMode = false;
    this._refreshTimer = null;
    this._lastRefreshAt = 0;
    this._onVisibility = () => this.toggleAttribute("data-paused", document.hidden || this._config.animations === false);
  }

  static getConfigElement() { return document.createElement("ha-room-studio-card-editor"); }

  static getStubConfig() {
    return {
      title: "Hjemmets rum",
      desktop_columns: 4,
      rooms: [
        { name: "Stue", icon: "mdi:sofa-outline", temperature: "sensor.living_room_temperature", humidity: "sensor.living_room_humidity", light: "light.living_room", presence: "binary_sensor.living_room_presence" },
        { name: "Køkken", icon: "mdi:countertop-outline", temperature: "sensor.kitchen_temperature", humidity: "sensor.kitchen_humidity", light: "light.kitchen", presence: "binary_sensor.kitchen_presence" },
      ],
    };
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.rooms)) throw new Error("ha-room-studio-card kræver en 'rooms'-liste");
    const prevKey = JSON.stringify(this._rooms.map((r) => [r.name, r.icon, r.light, Boolean(r.ac), Boolean(r.outdoor)]));
    this._config = { ...config };
    this._rooms = config.rooms.map((r, i) => ({ ...r, key: r.key || r.popup || `room-${i}` }));
    this._watchIds = this._collectWatchIds(this._rooms);
    this._lastStates = null;
    const nextKey = JSON.stringify(this._rooms.map((r) => [r.name, r.icon, r.light, Boolean(r.ac), Boolean(r.outdoor)]));
    if (!this._built || prevKey !== nextKey) this._buildDom();
    this._applyConfigMeta();
    if (this._hass) this._refresh();
  }

  _collectWatchIds(rooms) {
    const found = new Set(["sun.sun", "weather.dmi_vejr", "weather.forecast_home"]);
    const walk = (v) => {
      if (typeof v === "string" && /^[a-z0-9_]+\.[a-z0-9_]+$/i.test(v)) found.add(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(rooms);
    return [...found];
  }

  _hasRelevantChange(states) {
    if (!this._lastStates || !states) return true;
    const prev = this._lastStates;
    for (let i = 0; i < this._watchIds.length; i += 1) {
      const id = this._watchIds[i];
      if (states[id] !== prev[id]) return true;
    }
    return false;
  }

  set editMode(val) {
    const next = Boolean(val);
    if (this._editMode === next) return;
    this._editMode = next;
    this.toggleAttribute("data-edit-mode", next);
  }

  get editMode() { return this._editMode; }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) return;
    const states = hass?.states;
    if (this._hasRelevantChange(states)) {
      this._lastStates = states || null;
      const minGap = this._editMode ? 1500 : 500;
      const elapsed = Date.now() - this._lastRefreshAt;
      if (this._lastRefreshAt === 0 || elapsed >= minGap) {
        if (this._refreshTimer) { clearTimeout(this._refreshTimer); this._refreshTimer = null; }
        this._lastRefreshAt = Date.now();
        this._refresh();
      } else if (!this._refreshTimer) {
        this._refreshTimer = setTimeout(() => {
          this._refreshTimer = null;
          this._lastRefreshAt = Date.now();
          this._refresh();
        }, minGap - elapsed);
      }
    }
    if (!this._editMode) this._maybeFetchHistory();
  }

  getCardSize() { return Math.max(4, Math.ceil(this._rooms.length / 2) * 3); }

  connectedCallback() {
    document.addEventListener("visibilitychange", this._onVisibility);
    this._onVisibility();
    // Strictly one-shot, layout-free entrance fade (never re-runs on scroll/navigation)
    if (this._built && !this._entered && !this._editMode && animOn() && this._config.animations !== false) {
      this._entered = true;
    }
  }

  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this._onVisibility);
    if (this._enterCtrl) { this._enterCtrl.dispose(); this._enterCtrl = null; }
    if (this._refreshTimer) { clearTimeout(this._refreshTimer); this._refreshTimer = null; }
    if (this._confirmTimer) { clearInterval(this._confirmTimer); this._confirmTimer = null; }
    this._armedDimmer = null;
    this._allOffUntil = 0;
    if (this._modal) { this._modal.remove(); this._modal = null; }
  }

  _ensureModal() {
    if (!this._modal || !this._modal.isConnected) {
      this._modal = document.createElement("ha-room-studio-modal");
      document.body.appendChild(this._modal);
    }
    return this._modal;
  }

  _openRoomModal(idx, preferredTab = null) {
    this._ensureModal().open(this, idx, preferredTab);
    haptic("light");
  }

  _onModalClosed() {}

  _buildDom() {
    this._built = true;
    const cols = clamp(Number(this._config.desktop_columns) || 4, 1, 6);
    this.shadowRoot.innerHTML = `
      <style>${CARD_STYLE}</style>
      <div class="shell">
        <div class="top">
          <div class="head-left">
            <div class="eyebrow"><span class="pulse-dot"></span><span>${esc(this._config.eyebrow || "Hjemmet · Live Overblik")}</span></div>
            <h1 class="title">${esc(this._config.title || "Alle rum")}</h1>
            <div class="sub">Tryk på et rum for fuld nørdet styring · træk på lysbjælken for at dæmpe</div>
          </div>
          <div class="hud-strip">
            ${HUD_PILLS.map((p) => `
              <button class="hud-pill" type="button" ${p.filter ? `data-filter="${p.key}"` : ""} data-pill="${p.key}">
                <span class="hi"><ha-icon icon="${p.icon}"></ha-icon></span>
                <span><b class="pv">—</b><small>${p.label}</small></span>
              </button>
            `).join("")}
            <button class="alloff-btn hidden" type="button" data-action="all-off">
              <ha-icon icon="mdi:lightbulb-off-outline"></ha-icon><span>Sluk alt</span>
            </button>
          </div>
        </div>
        <div class="grid" style="--cols:${cols}">
          ${this._rooms.map((room, idx) => this._cardHtml(room, idx)).join("")}
        </div>
      </div>
    `;

    this._grid = this.shadowRoot.querySelector(".grid");
    this._subEl = this.shadowRoot.querySelector(".sub");
    this._allOffBtn = this.shadowRoot.querySelector('[data-action="all-off"]');
    this._cardEls = [...this.shadowRoot.querySelectorAll(".dcard")];
    this._bindEvents();
  }

  _cardHtml(room, idx) {
    const hasLight = Boolean(room.light || arr(room.lights).length);
    return `<article class="dcard" tabindex="0" role="button" data-room-idx="${idx}">
      <div class="stage">
        ${buildRoomDioramaSvg(room, `card-${idx}`, "xMidYMid meet")}
        <div class="stage-overlay-top">
          <div class="stage-temp">
            <b class="tv">—°</b>
            <small class="hm">—</small>
          </div>
        </div>
      </div>
      <div class="foot">
        <div class="foot-head">
          <div class="foot-ident">
            <div class="fname"><span class="live-dot"></span><span class="fname-txt">${esc(room.name || "Rum")}</span></div>
            <div class="fsub" data-fsub="${idx}">Indlæser…</div>
          </div>
          <div class="foot-icons" data-mtags="${idx}"></div>
        </div>
        <div class="tv-now hide" data-tvnow="${idx}"><span class="tvdot"></span><span class="tveq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="tvtxt"></span></div>
        <div class="nerd-row" data-nerd="${idx}"></div>
        <div class="bar-row">
          ${hasLight ? `
            <div class="dimmer" data-dimmer="${idx}" role="slider" aria-label="Lys i ${esc(room.name)}">
              <div class="dimmer-fill"></div>
              <ha-icon icon="mdi:lightbulb-outline"></ha-icon>
              <span class="dl">Lys</span>
              <span class="dv">Fra</span>
            </div>
          ` : `<div style="flex:1"></div>`}
          ${room.ac ? `<button class="qbtn" type="button" data-open-ac="${idx}" title="Åbn varmepumpe"><ha-icon icon="mdi:air-conditioner"></ha-icon></button>` : ""}
          ${arr(room.appliances).length ? `<button class="qbtn" type="button" data-open-ap="${idx}" title="Åbn hvidevarer"><ha-icon icon="${arr(room.appliances).length === 1 && String(room.appliances[0]?.kind || room.appliances[0]?.label || room.appliances[0]?.name || "").toLowerCase().includes("opvask") ? "mdi:dishwasher" : "mdi:washing-machine"}"></ha-icon></button>` : ""}
        </div>
      </div>
    </article>`;
  }

  _applyConfigMeta() {
    if (!this._built) return;
    this._grid.style.setProperty("--cols", String(clamp(Number(this._config.desktop_columns) || 4, 1, 6)));
    const titleEl = this.shadowRoot.querySelector(".title");
    if (titleEl) titleEl.textContent = this._config.title || "Alle rum";
    this._onVisibility();
  }

  _bindEvents() {
    // Specular glass glint on desktop hover (flat GPU-safe without 3D clipping side effects)
    this._grid.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const card = e.composedPath().find((n) => n instanceof HTMLElement && n.classList?.contains("dcard"));
      if (!card) return;
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / Math.max(1, r.width);
      const py = (e.clientY - r.top) / Math.max(1, r.height);
      card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    });

    // Direct drag-to-dim (when light is ON) + 2-step countdown confirm for on/off (scroll-safe)
    this._grid.addEventListener("pointerdown", (e) => {
      const pill = e.composedPath().find((n) => n instanceof HTMLElement && n.dataset?.dimmer != null);
      if (!pill) return;
      e.stopPropagation();
      const idx = Number(pill.dataset.dimmer);
      const ev = this._evaluated[idx];
      if (!ev?.primaryLightId) return;

      const card = this._cardEls[idx];
      const rect = pill.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const wasOn = Boolean(ev.anyLightOn);
      let moved = false;
      let cancelled = false;
      let pct = clamp(Math.round(((e.clientX - rect.left) / rect.width) * 100), 1, 100);

      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
      };
      const onCancel = () => {
        cancelled = true;
        cleanup();
        pill.classList.remove("dragging");
        if (this._draggingCardIdx === idx) {
          this._draggingCardIdx = -1;
          if (this._evaluated[idx]) this._updateCard(idx, this._evaluated[idx]);
        }
      };
      const onMove = (me) => {
        const dx = me.clientX - startX;
        const dy = me.clientY - startY;
        if (!moved) {
          // Vertical scroll gesture: abort completely so scrolling never toggles or dims
          if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { onCancel(); return; }
          // Do not turn an OFF light on via stray swipe; require 2-step tap confirm
          if (!wasOn) {
            if (Math.abs(dx) > 18) onCancel();
            return;
          }
          if (Math.abs(dx) < 14 || Math.abs(dx) <= Math.abs(dy) * 1.6) return;
          if (this._armedDimmer?.idx === idx) this._clearArmedDimmer(false);
        }
        moved = true;
        this._draggingCardIdx = idx;
        pct = clamp(Math.round(((me.clientX - rect.left) / rect.width) * 100), 1, 100);
        pill.classList.remove("armed");
        pill.classList.add("dragging", "on");
        card.classList.add("is-lit");
        card.style.setProperty("--level", (pct / 100).toFixed(2));
        pill.querySelector(".dl").textContent = ev.totalLights > 1 ? `${ev.litCount}/${ev.totalLights}` : "Tændt";
        pill.querySelector(".dv").textContent = `${pct}%`;
      };
      const onUp = (ue) => {
        cleanup();
        pill.classList.remove("dragging");
        if (cancelled) return;
        if (!moved && (Math.abs(ue.clientY - startY) > 10 || Math.abs(ue.clientX - startX) > 14)) return;
        if (moved) {
          this._callService("light", "turn_on", { entity_id: ev.primaryLightId, brightness_pct: pct });
          haptic("selection");
          setTimeout(() => { this._draggingCardIdx = -1; this._refresh(); }, 280);
          return;
        }
        // Stationary tap on dimmer -> 2-step countdown confirm before turning light ON or OFF
        const latest = this._evaluated[idx] || ev;
        const armed = this._armedDimmer && this._armedDimmer.idx === idx && this._armedDimmer.until > Date.now();
        if (armed) {
          const action = this._armedDimmer.action;
          this._armedDimmer = null;
          this._callService("light", action, { entity_id: latest.primaryLightId });
          haptic("success");
          this._updateDimmer(idx, latest);
        } else {
          const prevIdx = this._armedDimmer?.idx;
          this._armedDimmer = { idx, action: latest.anyLightOn ? "turn_off" : "turn_on", until: Date.now() + CONFIRM_MS };
          haptic("warning");
          if (prevIdx != null && prevIdx !== idx && this._evaluated[prevIdx]) this._updateDimmer(prevIdx, this._evaluated[prevIdx]);
          this._updateDimmer(idx, latest);
          this._ensureConfirmTimer();
        }
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    });

    if (!this._rootClickBound) {
      this._rootClickBound = true;
      this.shadowRoot.addEventListener("click", (e) => {
        const path = e.composedPath();
        if (!path.some((n) => n instanceof HTMLElement && n.dataset?.dimmer != null) && this._armedDimmer) {
          this._clearArmedDimmer();
        }
        const fpill = path.find((n) => n instanceof HTMLElement && n.dataset?.filter);
        if (fpill) {
          const key = fpill.dataset.filter;
          this._filter = this._filter === key ? null : key;
          this._applyFilter();
          haptic("selection");
          return;
        }
        const allOff = path.find((n) => n instanceof HTMLElement && n.dataset?.action === "all-off");
        if (allOff) {
          if (this._allOffUntil > Date.now()) {
            this._allOffUntil = 0;
            const litIds = this._evaluated.filter((r) => r.anyLightOn && r.primaryLightId).map((r) => r.primaryLightId);
            if (litIds.length) this._callService("light", "turn_off", { entity_id: litIds });
            haptic("success");
          } else {
            this._allOffUntil = Date.now() + CONFIRM_MS;
            this._ensureConfirmTimer();
            haptic("warning");
          }
          this._updateAllOffBtn(summarizeHouse(this._evaluated).litCount);
          return;
        }
        const acBtn = path.find((n) => n instanceof HTMLElement && n.dataset?.openAc != null);
        if (acBtn) { e.stopPropagation(); this._openRoomModal(Number(acBtn.dataset.openAc), "heatpump"); return; }
        const apBtn = path.find((n) => n instanceof HTMLElement && n.dataset?.openAp != null);
        if (apBtn) { e.stopPropagation(); this._openRoomModal(Number(apBtn.dataset.openAp), "appliances"); return; }
        if (path.some((n) => n instanceof HTMLElement && n.dataset?.dimmer != null)) return;
        const card = path.find((n) => n instanceof HTMLElement && n.dataset?.roomIdx != null);
        if (card) this._openRoomModal(Number(card.dataset.roomIdx));
      });
    }

    this._grid.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const card = e.composedPath().find((n) => n instanceof HTMLElement && n.dataset?.roomIdx != null);
      if (card) { e.preventDefault(); this._openRoomModal(Number(card.dataset.roomIdx)); }
    });
  }

  _refresh() {
    if (!this._hass || !this._built) return;
    const now = Date.now();
    this._env = evaluateEnvironment(this._hass, now, this._config.weather_entity || null);
    this._evaluated = this._rooms.map((r) => evaluateRoom(r, this._hass, now));
    const summary = summarizeHouse(this._evaluated);
    this._updateHud(summary);
    this._evaluated.forEach((ev, idx) => this._updateCard(idx, ev));
    this._applyFilter();
    if (this._modal && this._modal.hasAttribute("open")) this._modal.update();
  }

  _updateHud(summary) {
    const vals = {
      temp: Number.isFinite(summary.avgTemp) ? `${formatTemp(summary.avgTemp)}°` : "—",
      occupied: String(summary.occupiedCount),
      lit: String(summary.litCount),
      ac: summary.acActiveCount > 0 ? `${summary.acActiveCount} aktiv` : "Standby",
      heat: summary.totalHeatW > 0 ? formatWatts(summary.totalHeatW) : "0 W",
      open: String(summary.openCount),
    };
    const zeroes = {
      temp: false, occupied: summary.occupiedCount === 0, lit: summary.litCount === 0,
      ac: summary.acActiveCount === 0, heat: summary.totalHeatW === 0, open: summary.openCount === 0,
    };
    for (const p of HUD_PILLS) {
      const el = this.shadowRoot.querySelector(`[data-pill="${p.key}"]`);
      if (!el) continue;
      el.querySelector(".pv").textContent = vals[p.key];
      el.classList.toggle("zero", Boolean(zeroes[p.key]));
      el.classList.toggle("hot", p.key === "open" && summary.openCount > 0);
      el.classList.toggle("sel", this._filter === p.key);
    }
    if (!this._config.subtitle) {
      const bits = [];
      if (summary.occupiedCount) bits.push(`${summary.occupiedCount} rum med aktivitet`);
      if (summary.litCount) bits.push(`${summary.litCount} rum med lys`);
      if (summary.acActiveCount) bits.push(`${summary.acActiveCount} varmepumpe aktiv`);
      if (summary.openCount) bits.push(`${summary.openCount} åbning${summary.openCount > 1 ? "er" : ""}`);
      this._subEl.textContent = bits.length ? `${bits.join(" · ")} — tryk på et rum for alle detaljer` : "Huset er roligt — tryk på et rum for alle detaljer";
    }
    this._updateAllOffBtn(summary.litCount);
  }

  _clearArmedDimmer(refresh = true) {
    const prevIdx = this._armedDimmer?.idx;
    this._armedDimmer = null;
    if (refresh && prevIdx != null && this._evaluated[prevIdx]) {
      this._updateDimmer(prevIdx, this._evaluated[prevIdx]);
    }
  }

  _ensureConfirmTimer() {
    if (this._confirmTimer) return;
    this._confirmTimer = setInterval(() => {
      const now = Date.now();
      let active = false;
      if (this._armedDimmer) {
        const { idx, until } = this._armedDimmer;
        if (until <= now) {
          this._armedDimmer = null;
        } else {
          active = true;
        }
        if (this._evaluated[idx]) this._updateDimmer(idx, this._evaluated[idx]);
      }
      if (this._allOffUntil) {
        if (this._allOffUntil <= now) {
          this._allOffUntil = 0;
        } else {
          active = true;
        }
        this._updateAllOffBtn(summarizeHouse(this._evaluated).litCount);
      }
      if (!active) {
        clearInterval(this._confirmTimer);
        this._confirmTimer = null;
      }
    }, 250);
  }

  _updateAllOffBtn(litCount) {
    if (!this._allOffBtn) return;
    const armed = this._allOffUntil > Date.now();
    this._allOffBtn.classList.toggle("hidden", litCount === 0);
    this._allOffBtn.classList.toggle("armed", armed);
    const sp = this._allOffBtn.querySelector("span");
    const txt = armed ? `Bekræft (${litCount}) · ${confirmSecLeft(this._allOffUntil)}s` : `Sluk alt (${litCount})`;
    if (sp && sp.textContent !== txt) sp.textContent = txt;
  }

  _updateDimmer(idx, ev) {
    const card = this._cardEls[idx];
    if (!card || !ev) return;
    const dimmer = card.querySelector(`[data-dimmer="${idx}"]`);
    if (!dimmer || this._draggingCardIdx === idx) return;
    const armed = Boolean(this._armedDimmer && this._armedDimmer.idx === idx && this._armedDimmer.until > Date.now());
    dimmer.classList.toggle("armed", armed);
    dimmer.classList.toggle("on", ev.anyLightOn);
    const ic = dimmer.querySelector("ha-icon");
    const dl = dimmer.querySelector(".dl");
    const dv = dimmer.querySelector(".dv");
    if (armed) {
      const wantedIc = "mdi:check-circle-outline";
      if (ic && ic.getAttribute("icon") !== wantedIc) ic.setAttribute("icon", wantedIc);
      const lbl = this._armedDimmer.action === "turn_off" ? "Bekræft sluk" : "Bekræft tænd";
      if (dl && dl.textContent !== lbl) dl.textContent = lbl;
      const cd = `${confirmSecLeft(this._armedDimmer.until)}s`;
      if (dv && dv.textContent !== cd) dv.textContent = cd;
    } else {
      const wantedIc = ev.anyLightOn ? "mdi:lightbulb-on" : "mdi:lightbulb-outline";
      if (ic && ic.getAttribute("icon") !== wantedIc) ic.setAttribute("icon", wantedIc);
      const lbl = ev.anyLightOn ? (ev.totalLights > 1 ? `${ev.litCount}/${ev.totalLights}` : "Tændt") : "Lys";
      if (dl && dl.textContent !== lbl) dl.textContent = lbl;
      const val = ev.anyLightOn ? `${ev.masterBrightness}%` : "Fra";
      if (dv && dv.textContent !== val) dv.textContent = val;
    }
  }

  _updateCard(idx, ev) {
    const card = this._cardEls[idx];
    if (!card) return;
    if (this._draggingCardIdx !== idx) applySceneClasses(card, ev, this._hass, this._env);

    // Floating temperature + humidity inside diorama corner (unobstructed gallery artwork — zero overlay badges!)
    const tvEl = card.querySelector(".tv");
    const tvTxt = Number.isFinite(ev.temp) ? `${formatTemp(ev.temp)}°` : "—";
    if (tvEl && tvEl.textContent !== tvTxt) tvEl.textContent = tvTxt;
    const hmEl = card.querySelector(".hm");
    const hmTxt = Number.isFinite(ev.humidity) ? `${Math.round(ev.humidity)}% fugt` : (ev.outdoorWeather ? ev.outdoorWeather.label : "");
    if (hmEl && hmEl.textContent !== hmTxt) hmEl.textContent = hmTxt;

    // Clean subtitle (guarded text write)
    const fsub = card.querySelector(`[data-fsub="${idx}"]`);
    const fsubCls = `fsub ${ev.subtitleTone}`;
    if (fsub.className !== fsubCls) fsub.className = fsubCls;
    if (fsub.textContent !== ev.subtitle) fsub.textContent = ev.subtitle;

    // Essential micro tags (DOM-stable in-place patching)
    const mtags = [];
    if (Number.isFinite(ev.targetTemp)) {
      mtags.push({ k: "t", cls: `micro-tag ${ev.isHeating ? "heat" : ""}`, icon: ev.isHeating ? "mdi:fire" : "mdi:thermostat", text: `${formatTemp(ev.targetTemp)}°` });
    }
    if (ev.ac && Number.isFinite(ev.co2Val) && ev.co2Val >= 800) {
      mtags.push({ k: "c", cls: `micro-tag ${ev.co2Val >= 1000 ? "danger" : "warn"}`, icon: "mdi:molecule-co2", text: String(Math.round(ev.co2Val)) });
    }
    const mtTop = mtags.slice(0, 2);
    const mtBox = card.querySelector(`[data-mtags="${idx}"]`);
    const mtStruct = mtTop.map((m) => m.k).join("|");
    if (mtBox.dataset.struct !== mtStruct) {
      mtBox.dataset.struct = mtStruct;
      mtBox.innerHTML = mtTop.map((m) => `<span class="${m.cls}"><ha-icon icon="${m.icon}"></ha-icon><span class="mtxt">${esc(m.text)}</span></span>`).join("");
    } else {
      const nodes = mtBox.children;
      mtTop.forEach((m, i) => {
        const el = nodes[i];
        if (!el) return;
        if (el.className !== m.cls) el.className = m.cls;
        const ic = el.querySelector("ha-icon");
        if (ic && ic.getAttribute("icon") !== m.icon) ic.setAttribute("icon", m.icon);
        const tx = el.querySelector(".mtxt");
        if (tx && tx.textContent !== m.text) tx.textContent = m.text;
      });
    }

    // Live Now Playing Strip (Gaming, TV, or actively playing Music — never paused!)
    const tvNow = card.querySelector(`[data-tvnow="${idx}"]`);
    if (tvNow) {
      const showGamingNow = Boolean(ev.gaming?.on && !ev.activeTv?.playing);
      if (showGamingNow) {
        tvNow.classList.remove("hide", "is-music-bar");
        tvNow.style.setProperty("--tv-color", "#6366f1");
        tvNow.querySelector(".tvtxt").textContent = ev.gaming.locked
          ? "PlayStation · Forældrelås"
          : ev.gaming.gameName ? `PlayStation · ${ev.gaming.gameName}`
          : (ev.gaming.watts != null ? `PlayStation · ${ev.gaming.watts} W` : "Gaming aktiv");
      } else if (ev.activeTv) {
        const tvText = ev.activeTv.appName && ev.activeTv.mediaTitle
          ? `${ev.activeTv.appName} · ${ev.activeTv.mediaTitle}`
          : (ev.activeTv.title || `${ev.activeTv.name} spiller`);
        tvNow.classList.remove("hide", "is-music-bar");
        tvNow.style.setProperty("--tv-color", ev.activeTv.appColor);
        tvNow.querySelector(".tvtxt").textContent = tvText;
      } else if (ev.activeMusic) {
        const m = ev.activeMusic;
        const mText = m.artist && m.mediaTitle
          ? `${m.artist} · ${m.mediaTitle}`
          : (m.mediaTitle || m.appName || `${m.name} spiller`);
        tvNow.classList.remove("hide");
        tvNow.classList.add("is-music-bar");
        tvNow.style.setProperty("--tv-color", m.appColor);
        tvNow.querySelector(".tvtxt").textContent = mText;
      } else {
        tvNow.classList.add("hide");
        tvNow.classList.remove("is-music-bar");
      }
    }

    // Compact Nerdy Stats Row on Card (Radiator Valve % + Thermal Feeling, Heat Pump, CO2)
    const nerdCells = [];
    const tFeel = ev.thermal && ev.thermal.label !== "Ukendt" ? ev.thermal : null;
    const feelCls = tFeel ? (tFeel.tone === "cool" ? "cool" : tFeel.tone === "hot" ? "danger" : tFeel.tone === "heat" ? "heat" : "ok") : "";
    if (ev.opt) {
      const v = ev.opt.valve ?? 0;
      const wStr = ev.opt.outputW > 0 ? ` · ${formatWatts(ev.opt.outputW)}` : "";
      nerdCells.push({
        label: tFeel ? `Ventil · ${tFeel.label}` : "Radiator ventil",
        val: `${v}%${wStr}`,
        cls: ev.opt.stressed ? "warn" : (v > 0 ? "heat" : feelCls),
        bar: v,
      });
    } else if (ev.floorHeating) {
      const fh = ev.floorHeating;
      nerdCells.push({
        label: `${fh.label} · ${fh.active ? "Varmer" : "Slukket"}`,
        val: Number.isFinite(fh.temp) ? `${formatTemp(fh.temp)}°` : (fh.active ? "Aktiv" : "Fra"),
        cls: fh.active ? "heat" : feelCls,
      });
      if (!ev.ac && !Number.isFinite(ev.co2Val) && tFeel) {
        nerdCells.push({
          label: "Rumklima",
          val: tFeel.label,
          cls: feelCls,
        });
      }
    } else if (!ev.outdoor && tFeel) {
      nerdCells.push({
        label: "Rumklima",
        val: tFeel.label,
        cls: feelCls,
      });
    }
    if (ev.ac) {
      const acVal = ev.ac.active
        ? `${formatTemp(ev.ac.target, 0)}°${Number.isFinite(ev.ac.inputW) && ev.ac.inputW > 0 ? ` · ${formatWatts(ev.ac.inputW)}` : ""}`
        : "Standby";
      nerdCells.push({
        label: ev.ac.active ? `VP · ${ev.ac.modeLabel}` : "Varmepumpe",
        val: acVal,
        cls: ev.ac.active ? (ev.ac.tone === "cool" ? "cool" : "heat") : "",
      });
    }
    if (!ev.ac && Number.isFinite(ev.co2Val)) {
      nerdCells.push({
        label: "CO₂",
        val: `${Math.round(ev.co2Val)} ppm`,
        cls: ev.co2Val >= 1000 ? "danger" : (ev.co2Val >= 800 ? "warn" : "ok"),
      });
    }
    const nerdBox = card.querySelector(`[data-nerd="${idx}"]`);
    const nTop = nerdCells.slice(0, 2);
    const nerdStruct = nTop.map((n) => `${n.bar != null ? "1" : "0"}`).join("|");
    if (nerdBox) {
      if (nerdBox.dataset.struct !== nerdStruct) {
        nerdBox.dataset.struct = nerdStruct;
        nerdBox.innerHTML = nTop.map((n) => `
          <div class="ncell ${n.cls}">
            <small>${esc(n.label)}</small>
            <b>${esc(n.val)}</b>
            ${n.bar != null ? `<span class="nbar"><i style="width:${n.bar}%"></i></span>` : ""}
          </div>
        `).join("");
      } else {
        const nodes = nerdBox.children;
        nTop.forEach((n, i) => {
          const el = nodes[i];
          if (!el) return;
          const cls = `ncell ${n.cls}`;
          if (el.className !== cls) el.className = cls;
          const sm = el.querySelector("small");
          if (sm && sm.textContent !== n.label) sm.textContent = n.label;
          const b = el.querySelector("b");
          if (b && b.textContent !== n.val) b.textContent = n.val;
          if (n.bar != null) {
            const bar = el.querySelector(".nbar i");
            const w = `${n.bar}%`;
            if (bar && bar.style.width !== w) bar.style.width = w;
          }
        });
      }
    }

    // Light dimmer (drag to dim when ON, 2-step countdown confirm for ON/OFF)
    this._updateDimmer(idx, ev);

    // Heat pump & appliance quick buttons
    const acBtn = card.querySelector(`[data-open-ac="${idx}"]`);
    if (acBtn && ev.ac) {
      acBtn.classList.toggle("on", ev.ac.active);
      acBtn.classList.toggle("heat", ev.ac.active && ev.ac.tone === "heat");
    }
    const apBtn = card.querySelector(`[data-open-ap="${idx}"]`);
    if (apBtn && ev.appliances.length) {
      apBtn.classList.toggle("on", ev.activeAppliances.length > 0);
    }
  }

  _applyFilter() {
    if (!this._grid) return;
    if (!this._filter) {
      this._grid.removeAttribute("data-filter");
      this._cardEls.forEach((c) => c.classList.remove("match"));
      return;
    }
    this._grid.setAttribute("data-filter", this._filter);
    this._evaluated.forEach((ev, idx) => {
      const match =
        (this._filter === "occupied" && ev.occupied) ||
        (this._filter === "lit" && ev.anyLightOn) ||
        (this._filter === "ac" && Boolean(ev.ac)) ||
        (this._filter === "heat" && (ev.isHeating || (ev.opt?.outputW > 0))) ||
        (this._filter === "open" && (ev.isOpen || ev.unlockedLocks.length > 0));
      this._cardEls[idx]?.classList.toggle("match", Boolean(match));
    });
  }

  async _maybeFetchHistory() {
    if (!this._hass || this._historyLoading) return;
    const ttl = this._history.size > 0 ? HISTORY_TTL_MS : 60 * 1000;
    if (this._historyFetchedAt > 0 && Date.now() - this._historyFetchedAt < ttl) return;
    const histIds = [...new Set([
      ...this._rooms.map((r) => r.temperature),
      ...this._rooms.map((r) => r.co2),
      ...this._rooms.map((r) => (typeof r.floor_heating === "string" ? r.floor_heating : (r.floor_heating?.temperature || r.floor_heating?.entity))),
    ].filter(Boolean))];
    if (!histIds.length || typeof this._hass.callApi !== "function") return;
    this._historyLoading = true;
    this._historyFetchedAt = Date.now();
    try {
      const start = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const url = `history/period/${encodeURIComponent(start)}?filter_entity_id=${encodeURIComponent(histIds.join(","))}&minimal_response&no_attributes&significant_changes_only`;
      const data = await this._hass.callApi("GET", url);
      if (Array.isArray(data)) {
        for (const series of data) {
          if (!Array.isArray(series) || !series.length) continue;
          const pts = [];
          for (const it of series) {
            const v = Number(it.state);
            const t = new Date(it.last_changed || it.last_updated).getTime();
            if (Number.isFinite(v) && Number.isFinite(t)) pts.push({ t, v });
          }
          if (pts.length >= 2) {
            let maxIdx = 0;
            for (let i = 1; i < pts.length; i += 1) if (pts[i].v > pts[maxIdx].v) maxIdx = i;
            const step = Math.max(1, Math.floor(pts.length / 64));
            this._history.set(series[0].entity_id, pts.filter((_, i) => i % step === 0 || i === pts.length - 1 || i === maxIdx));
          }
        }
        if (this._modal?.hasAttribute("open")) this._modal.update();
      }
    } catch (_) { /* optional */ }
    finally {
      this._historyFetchedAt = Date.now();
      this._historyLoading = false;
    }
  }

  _callService(domain, service, data) { if (this._hass) this._hass.callService(domain, service, data); }

  _toggleEntity(entityId) {
    if (!this._hass || !entityId) return;
    const domain = entityId.split(".")[0];
    if (domain === "valve") this._callService("valve", this._hass.states?.[entityId]?.state === "open" ? "close_valve" : "open_valve", { entity_id: entityId });
    else if (domain === "vacuum") this._callService("vacuum", this._hass.states?.[entityId]?.state === "cleaning" ? "return_to_base" : "start", { entity_id: entityId });
    else if (domain === "media_player") this._callService("media_player", !["off", "standby"].includes(this._hass.states?.[entityId]?.state) ? "turn_off" : "turn_on", { entity_id: entityId });
    else if (domain === "scene" || domain === "script") this._callService(domain, "turn_on", { entity_id: entityId });
    else this._callService("homeassistant", "toggle", { entity_id: entityId });
  }

  _openMoreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
  }
}

class HaRoomStudioCardEditor extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._config = {}; this._rendered = false; }
  set hass(hass) { this._hass = hass; }
  setConfig(config) {
    const next = structuredClone(config || {});
    if (!editorConfigChanged(this, next, (next.rooms || []).length)) { this._config = next; this._syncValues(); return; }
    this._config = next;
    this._render();
  }
  _emit() { this.dispatchEvent(new CustomEvent("config-changed", { bubbles: true, composed: true, detail: { config: structuredClone(this._config) } })); }
  _render() {
    this._rendered = true;
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; font-family: inherit; color: var(--primary-text-color); }
        .wrap { display: grid; gap: 12px; }
        .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        label { display: grid; gap: 4px; font-size: 12px; font-weight: 600; color: var(--secondary-text-color); }
        input[type="text"], input[type="number"] { width: 100%; box-sizing: border-box; padding: 9px 10px; border-radius: 10px; border: 1px solid var(--divider-color, rgba(255,255,255,.16)); background: var(--card-background-color, transparent); color: var(--primary-text-color); font: inherit; }
        .chk { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--primary-text-color); cursor: pointer; }
        .note { font-size: 12px; color: var(--secondary-text-color); padding: 10px; border-radius: 10px; background: rgba(127,127,127,.08); }
      </style>
      <div class="wrap">
        <div class="row">
          <label>Titel<input type="text" data-key="title" value="${esc(c.title || "")}" placeholder="Alle rum"></label>
          <label>Kolonner på desktop<input type="number" min="1" max="6" data-key="desktop_columns" value="${esc(c.desktop_columns ?? 4)}"></label>
        </div>
        <label>Undertekst (valgfri)<input type="text" data-key="subtitle" value="${esc(c.subtitle || "")}" placeholder="Tom = automatisk overblik"></label>
        <label>Genvej til varmecenter<input type="text" data-key="heat_nav" value="${esc(c.heat_nav || "")}" placeholder="/energi-overblik/varme-center"></label>
        <label class="chk"><input type="checkbox" data-key="animations" ${c.animations !== false ? "checked" : ""}><span>Animerede rum-dioramaer aktiveret</span></label>
        <div class="note">Konfigureret med ${(c.rooms || []).length} levende rum-dioramaer.</div>
      </div>
    `;
    this.shadowRoot.querySelectorAll("[data-key]").forEach((el) => el.addEventListener("change", () => {
      const k = el.dataset.key;
      if (el.type === "checkbox") this._config[k] = el.checked;
      else if (el.type === "number") { const n = Number(el.value); if (Number.isFinite(n)) this._config[k] = n; }
      else { const v = el.value.trim(); if (v) this._config[k] = v; else delete this._config[k]; }
      this._emit();
    }));
  }
  _syncValues() {
    if (!this._rendered) return;
    this.shadowRoot.querySelectorAll("[data-key]").forEach((el) => {
      const k = el.dataset.key;
      if (el.type === "checkbox") el.checked = k === "animations" ? this._config[k] !== false : Boolean(this._config[k]);
      else if (document.activeElement !== el) el.value = this._config[k] ?? "";
    });
  }
}

if (!customElements.get("ha-room-studio-card-editor")) customElements.define("ha-room-studio-card-editor", HaRoomStudioCardEditor);
if (!customElements.get("ha-room-studio-card")) customElements.define("ha-room-studio-card", HaRoomStudioCard);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ha-room-studio-card")) {
  window.customCards.push({
    type: "ha-room-studio-card",
    name: "Room Studio Card",
    description: `Levende animerede rum-dioramaer og Command Deck popup (v${VERSION})`,
    preview: true,
  });
}
