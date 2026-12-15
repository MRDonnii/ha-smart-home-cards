// HA Front Hero V2 Card — Cinematic animated weather hero with top menu button
// (works on both Phone and PC even with kiosk_mode), live clock, 6-hour forecast,
// 56+ alert rules + Alarm Center popup with snooze, robot activity, and next-line.

import { fillAlertText, isFilterRule, matchSignature, ruleHeld, ruleKey, scanRuleMatches } from "../shared/alert-rules.js";
import { computeInsights, insightIds } from "../ha-home-header-card/insights.js";
import { computeNext, nextIds, todayEvents } from "../ha-home-header-card/next-line.js";
import { SkyCloudCanvas, WeatherFxCanvas, skyTheme } from "./sky-engine.js";
import { animatedWeatherSvg } from "./weather-icons.js";
import { HERO_V2_CSS } from "./hero-styles.js";

const HERO_VERSION = "1.0.0";

const CONDITION_LABELS = {
  sunny: "Solrigt",
  "clear-night": "Klar nat",
  cloudy: "Overskyet",
  partlycloudy: "Let skyet",
  rainy: "Regn",
  pouring: "Kraftig regn",
  snowy: "Sne",
  "snowy-rainy": "Slud",
  fog: "Tåget",
  windy: "Blæsende",
  "windy-variant": "Blæsende",
  lightning: "Torden",
  "lightning-rainy": "Regn og torden",
  hail: "Hagl",
  exceptional: "Ekstremt vejr",
};

const ALERT_THEME_COLOR = {
  fire: "#ef4444",
  emergency: "#ef4444",
  intruder: "#f43f5e",
  battery: "#f59e0b",
  warning: "#f59e0b",
  info: "#38bdf8",
  mail: "#facc15",
  ok: "#34d399",
};

const HOUSE_MODE_ICONS = {
  Hjemme: "mdi:home-heart",
  "Ingen hjemme": "mdi:home-export-outline",
  Nat: "mdi:weather-night",
  Stille: "mdi:volume-mute",
  Gæster: "mdi:account-group",
  Ferie: "mdi:palm-tree",
};

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const isValidState = (v) =>
  v !== undefined && v !== null && v !== "" && !["unknown", "unavailable"].includes(String(v).toLowerCase());

function toWindMs(val, unit) {
  const n = Number(val);
  if (val === null || val === undefined || val === "" || !Number.isFinite(n)) return NaN;
  const u = String(unit || "km/h").toLowerCase();
  if (u.includes("km")) return n / 3.6;
  if (u.includes("mph")) return n * 0.44704;
  if (u.includes("kn") || u === "kt") return n * 0.514444;
  if (u.includes("ft")) return n * 0.3048;
  return n;
}

function fmtNum(n, digits = 1) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("da-DK", {
    minimumFractionDigits: digits > 0 ? digits : 0,
    maximumFractionDigits: digits,
  });
}

function greetingForHour(hour) {
  if (hour < 5) return "God nat";
  if (hour < 10) return "Godmorgen";
  if (hour < 12) return "God formiddag";
  if (hour < 17) return "God eftermiddag";
  if (hour < 22) return "God aften";
  return "God nat";
}

function formatSunEvent(sunState) {
  const a = sunState?.attributes;
  if (!a) return { label: "Sol", value: "—" };
  const above = sunState.state === "above_horizon";
  const raw = above ? a.next_setting : a.next_rising;
  const d = raw ? new Date(raw) : null;
  if (!d || Number.isNaN(d.getTime())) return { label: above ? "Sol ned" : "Sol op", value: "—" };
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return {
    label: above ? "Sol ned" : "Sol op",
    value: `${hh}:${mm}`,
    icon: above ? "mdi:weather-sunset-down" : "mdi:weather-sunset-up",
  };
}

export class HaFrontHeroV2Card extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._built = false;
    this._sig = "";
    this._filterSig = "";
    this._filterMatches = {};
    this._wxHourly = [];
    this._wxFor = null;
    this._wxUnsub = null;
    this._calEvents = [];
    this._calAt = 0;
    this._alertIdx = 0;
    this._nextIdx = 0;
    this._lastCycle = Date.now();
    this._lastNextCycle = Date.now();
    this._updAt = 0;
    this._updN = 0;
    this._timer = null;
    this._filterTimer = null;
    this._clouds = null;
    this._fx = null;
    this._skyKey = "";
    this._popupEl = null;
    this._popupCard = null;
    this._escHandler = null;
    this._currentAlerts = [];
    this._currentNext = [];
    this._currentInsights = [];
  }

  static getStubConfig() {
    return {
      title: "Hjemmet lige nu",
      weather: "weather.home",
      sun_entity: "sun.sun",
      desktop_sidebar: "drawer",
      animation: true,
      show_weather_fx: true,
      show_hourly: true,
      alerts: [],
      activities: [],
    };
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { rows: 4, columns: 12, min_columns: 6 };
  }

  setConfig(config) {
    if (!config?.weather) throw new Error("ha-front-hero-v2-card kræver en weather-entity");
    this._config = {
      title: "Hjemmet lige nu",
      weather_path: "/energi-overblik/vejret",
      sun_entity: "sun.sun",
      desktop_sidebar: "drawer",
      animation: true,
      show_weather_fx: true,
      show_hourly: true,
      cycle_seconds: 8,
      quick_buttons: [],
      alerts: [],
      activities: [],
      notes: [],
      ...config,
    };
    this._sig = "";
    this._render();
  }

  connectedCallback() {
    this._wxSub();
    if (!this._timer) this._timer = setInterval(() => this._tick(), 1000);
    if (!this._filterTimer) this._filterTimer = setInterval(() => this._scanFilters(), 15000);
    this._scanFilters();
    this._tick();
    setTimeout(() => this._applySidebarMode(), 0);
    if (this._built) this._attachEngines();
  }

  disconnectedCallback() {
    this._wxUnsub?.();
    this._wxUnsub = null;
    this._wxFor = null;
    clearInterval(this._timer);
    this._timer = null;
    clearInterval(this._filterTimer);
    this._filterTimer = null;
    this._clouds?.stop();
    this._fx?.stop();
    this._closeAlarmPopup();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    this._updBadge(false);
    this._wxSub();
    this._refreshCalendars(false);
    if (this._popupCard) this._popupCard.hass = hass;

    const states = hass?.states || {};
    const ids = [
      this._config.weather,
      this._config.outdoor_temperature,
      this._config.wind_speed_entity,
      this._config.mode_entity,
      this._config.sun_entity,
      this._config.snooze_entity,
      this._config.snow_ground_entity,
      this._config.snow_depth_entity,
      ...(this._config.alerts || []).flatMap((a) => [a.entity, a.snapshot, ...(a.conditions || []).map((c) => c.entity)]),
      ...(this._config.activities || []).flatMap((a) => [a.entity, a.battery, a.charging, a.error]),
      ...(this._config.notes || []).map((n) => n?.entity),
      ...insightIds(this._config.insights),
      ...nextIds(this._config.next),
    ].filter(Boolean);

    const vals = ids.map((id) => {
      const e = states[id];
      if (!e) return [id, null];
      if (id === this._config.weather) {
        const a = e.attributes || {};
        return [id, e.state, a.temperature, a.apparent_temperature, a.humidity, a.wind_speed, a.wind_bearing, a.cloud_coverage, a.pressure];
      }
      if (id === this._config.sun_entity) {
        return [id, e.state, Math.round((Number(e.attributes?.elevation) || 0) / 2)];
      }
      return [id, e.state];
    });
    const sig = JSON.stringify(vals);
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  _e(id) {
    return id ? this._hass?.states?.[id] : undefined;
  }

  _s(id) {
    return this._e(id)?.state;
  }

  _applySidebarMode() {
    const mode = this._config?.desktop_sidebar;
    const dock = mode === "drawer" ? "always_hidden" : mode === "docked" ? "docked" : null;
    if (!dock || !this.isConnected) return;
    let current = null;
    try {
      current = JSON.parse(localStorage.getItem("dockedSidebar") || "null");
    } catch (_) {}
    if (current === dock) return;
    this.dispatchEvent(new CustomEvent("hass-dock-sidebar", { detail: { dock }, bubbles: true, composed: true }));
  }

  _navigate(path) {
    if (!path) return;
    history.pushState(null, "", path);
    window.dispatchEvent(new Event("location-changed"));
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  _runAction(action, fallbackEntity) {
    if (!action) {
      if (fallbackEntity) this._moreInfo(fallbackEntity);
      return;
    }
    const type = action.action || "more-info";
    if (type === "navigate") this._navigate(action.navigation_path || action.path);
    else if (type === "url" && action.url_path) window.open(action.url_path, "_blank", "noopener");
    else if (type === "call-service" || type === "perform-action") {
      const svc = String(action.perform_action || action.service || "");
      const [domain, service] = svc.split(".");
      if (domain && service && this._hass) {
        this._hass.callService(domain, service, action.data || action.service_data || {}, action.target);
      }
    } else if (type === "more-info") {
      this._moreInfo(action.entity || fallbackEntity);
    }
  }

  _wxSub() {
    const id = this._config?.weather;
    const want = id && this.isConnected && this._hass?.connection ? id : null;
    if (want === (this._wxFor || null)) return;
    this._wxUnsub?.();
    this._wxUnsub = null;
    this._wxFor = want;
    if (!want) return;
    const p = this._hass.connection.subscribeMessage(
      (msg) => {
        if (this._wxFor !== want) return;
        this._wxHourly = Array.isArray(msg?.forecast) ? msg.forecast : [];
        this._updateHourly();
        this._updateNext();
      },
      { type: "weather/subscribe_forecast", forecast_type: "hourly", entity_id: want },
    );
    p.catch(() => {});
    this._wxUnsub = () => {
      p.then((unsub) => unsub && unsub()).catch(() => {});
    };
  }

  _refreshCalendars(force) {
    const cals = this._config?.next?.calendars;
    if (!Array.isArray(cals) || !cals.length || !this._hass) return;
    const now = Date.now();
    if (!force && this._calAt && now - this._calAt < 5 * 60 * 1000) return;
    this._calAt = now;
    todayEvents(this._hass, cals)
      .then((ev) => {
        this._calEvents = Array.isArray(ev) ? ev : [];
        this._updateNext();
      })
      .catch(() => {});
  }

  _updBadge(force) {
    const btn = this.shadowRoot?.querySelector(".menu-btn");
    const dot = btn?.querySelector(".upd-dot");
    if (!btn || !dot) return;
    if (this._config?.update_badge === false) {
      dot.hidden = true;
      return;
    }
    const now = Date.now();
    if (force || !this._updAt || now - this._updAt > 5000) {
      this._updAt = now;
      const st = this._hass?.states || {};
      let n = 0;
      for (const id in st) {
        if (id.startsWith("update.") && st[id].state === "on") n++;
      }
      this._updN = n;
    }
    const n = this._updN || 0;
    if (dot.hidden !== !n) dot.hidden = !n;
    const title = n ? `Åbn menu · ${n} ${n === 1 ? "opdatering" : "opdateringer"} klar` : "Åbn menu";
    if (btn.title !== title) {
      btn.title = title;
      btn.setAttribute("aria-label", title);
    }
  }

  _scanFilters() {
    if (!this._hass || !this._config) return;
    const rules = this._config.alerts || [];
    if (!rules.some(isFilterRule)) return;
    const states = this._hass.states || {};
    const matches = scanRuleMatches(states, rules);
    const sig = matchSignature(states, rules, matches);
    if (sig === this._filterSig) return;
    this._filterSig = sig;
    this._filterMatches = matches;
    this._updateAlerts();
  }

  _matchRule(a, e) {
    if (!e) return false;
    const left = e.state;
    const right = String(a.state ?? "on");
    const op = a.operator || "=";
    if (op === "=") return left === right;
    if (op === "!=") return left !== right;
    const l = Number(left);
    const r = Number(right);
    if (!Number.isFinite(l) || !Number.isFinite(r)) return false;
    if (op === "<") return l < r;
    if (op === "<=") return l <= r;
    if (op === ">") return l > r;
    if (op === ">=") return l >= r;
    return false;
  }

  _snoozed() {
    const raw = this._s(this._config?.snooze_entity);
    if (!isValidState(raw)) return new Set();
    const now = Date.now();
    const ids = new Set();
    for (const token of String(raw).split(",").map((x) => x.trim()).filter(Boolean)) {
      const at = token.lastIndexOf("@");
      if (at < 1) {
        ids.add(token);
        continue;
      }
      const id = token.slice(0, at);
      const until = Number(token.slice(at + 1));
      if (!isValidState(id)) continue;
      if (Number.isFinite(until) && until > now) ids.add(id);
    }
    return ids;
  }

  _alerts() {
    const out = [];
    const snoozed = this._snoozed();
    for (const a of this._config?.alerts || []) {
      const checks = (a.conditions || []).map((c) => this._matchRule(c, this._e(c.entity)));
      const ok = !checks.length || (a.conditions_logic === "or" ? checks.some(Boolean) : checks.every(Boolean));
      if (!ok) continue;
      let entities = [];
      if (a.entity) entities = [this._e(a.entity)].filter(Boolean);
      else if (isFilterRule(a)) {
        entities = (this._filterMatches[ruleKey(a)] || []).map((id) => this._e(id)).filter(Boolean);
      }
      for (const e of entities) {
        if (this._matchRule(a, e) && ruleHeld(a, e) && !snoozed.has(e.entity_id)) {
          out.push({
            ...a,
            entity: e.entity_id,
            name: fillAlertText(a.name || a.message || "Alarm", e, this._hass),
            message: fillAlertText(a.message, e, this._hass),
            secondary_text: fillAlertText(a.secondary_text, e, this._hass),
            priority: Number(a.priority) || 0,
          });
        }
      }
    }
    // Group header_title rules just like ha-home-header-card
    const grouped = [];
    const groups = new Map();
    for (const r of out) {
      if (!r.header_title) {
        grouped.push(r);
        continue;
      }
      const key = JSON.stringify([r.header_title, r.header_title_one || "", r.header_text || ""]);
      let g = groups.get(key);
      if (!g) {
        g = { ...r, members: [] };
        groups.set(key, g);
        grouped.push(g);
      }
      g.members.push(r);
    }
    for (const g of groups.values()) {
      const n = g.members.length;
      const first = this._e(g.members[0].entity);
      g.entity = g.members[0].entity;
      g.name =
        n === 1 && g.header_title_one
          ? fillAlertText(g.header_title_one, first, this._hass)
          : String(g.header_title).replace(/\{count\}/g, String(n));
      if (g.header_text) g.secondary_text = String(g.header_text).replace(/\{count\}/g, String(n));
    }
    return grouped.sort((a, b) => b.priority - a.priority);
  }

  _activeRobots() {
    const active = [];
    for (const act of this._config?.activities || []) {
      const e = this._e(act.entity);
      if (!e) continue;
      const st = String(e.state || "").toLowerCase();
      const custom = act.active_states
        ? String(act.active_states).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
        : ["cleaning", "mowing", "returning", "on", "running", "active", "working"];
      const hasErr = act.error && isValidState(this._s(act.error)) && !["none", "off", "ok", "0", "false"].includes(String(this._s(act.error)).toLowerCase());
      if (custom.includes(st) || hasErr) {
        active.push({
          name: act.name || e.attributes?.friendly_name || "Robot",
          icon: act.icon || (act.entity?.startsWith("lawn_mower.") ? "mdi:robot-mower" : "mdi:robot-vacuum"),
          entity: act.entity,
          state: st,
          error: hasErr,
        });
      }
    }
    return active;
  }

  _weatherData() {
    const wEnt = this._e(this._config.weather);
    const a = wEnt?.attributes || {};
    const cond = String(wEnt?.state || "cloudy").toLowerCase();
    const extTemp = this._config.outdoor_temperature ? this._s(this._config.outdoor_temperature) : null;
    const rawTemp = isValidState(extTemp) ? extTemp : a.temperature;
    const temp = isValidState(rawTemp) ? Number(rawTemp) : NaN;
    const feels = isValidState(a.apparent_temperature) ? Number(a.apparent_temperature) : NaN;
    const humidity = isValidState(a.humidity) ? Math.min(100, Math.round(Number(a.humidity))) : null;
    const windEnt = this._config.wind_speed_entity ? this._e(this._config.wind_speed_entity) : null;
    const windMs = windEnt
      ? toWindMs(windEnt.state, windEnt.attributes?.unit_of_measurement || "m/s")
      : toWindMs(a.wind_speed, a.wind_speed_unit);
    const gustMs = toWindMs(a.wind_gust_speed, a.wind_speed_unit);
    const bearing = Number(a.wind_bearing);
    const pressure = isValidState(a.pressure) ? Math.round(Number(a.pressure)) : null;
    const cloudCover = Number.isFinite(Number(a.cloud_coverage)) ? Number(a.cloud_coverage) : 50;

    const snowOn = this._config.snow_ground_entity && this._s(this._config.snow_ground_entity) === "on";
    const snowDepth = this._config.snow_depth_entity ? Number(this._s(this._config.snow_depth_entity)) : NaN;
    const snowGround = snowOn ? (Number.isFinite(snowDepth) && snowDepth > 0 ? snowDepth : 3) : Number.isFinite(snowDepth) && snowDepth >= 1 ? snowDepth : 0;

    return {
      cond,
      label: CONDITION_LABELS[cond] || cond,
      temp,
      feels,
      humidity,
      windMs,
      gustMs,
      bearing: Number.isFinite(bearing) ? bearing : null,
      pressure,
      cloudCover,
      snowGround,
    };
  }

  _snapshotUrl(snapshotEntity) {
    if (!snapshotEntity) return "";
    const raw = snapshotEntity.startsWith("camera.") ? snapshotEntity : this._s(snapshotEntity);
    const camId = String(raw || "").split("|", 1)[0];
    if (!camId.startsWith("camera.")) return "";
    return this._e(camId)?.attributes?.entity_picture || "";
  }

  _openAlarmPopup() {
    if (this._popupEl) return;
    try {
      const backdrop = document.createElement("div");
      backdrop.style.cssText =
        "position:fixed;inset:0;z-index:999999;background:rgba(6,10,18,.68);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px";
      const panel = document.createElement("div");
      panel.style.cssText =
        "width:100%;max-width:490px;max-height:84vh;overflow:visible;border-radius:22px;box-shadow:0 26px 70px rgba(0,0,0,.55);position:relative";
      const close = document.createElement("button");
      close.textContent = "Luk ✕";
      close.setAttribute("aria-label", "Luk");
      close.style.cssText =
        "position:absolute;top:-20px;right:10px;z-index:4;min-height:38px;padding:8px 15px;border:1px solid rgba(255,255,255,.20);border-radius:999px;background:rgba(12,18,30,.94);box-shadow:0 8px 20px rgba(0,0,0,.3);color:#fff;font-size:13px;font-weight:750;cursor:pointer";
      const CardCtor = customElements.get("ha-alarm-center-card");
      const card = CardCtor ? new CardCtor() : document.createElement("ha-alarm-center-card");
      card.setConfig({
        title: "Alarmer & fejl",
        alerts: this._config.alerts || [],
        snooze_entity: this._config.snooze_entity || "input_text.dashboard_alarm_snooze",
      });
      card.style.cssText = "display:block;max-height:82vh;overflow:auto;border-radius:20px";
      card.hass = this._hass;
      panel.appendChild(close);
      panel.appendChild(card);
      backdrop.appendChild(panel);
      backdrop.addEventListener("click", (ev) => {
        if (ev.target === backdrop) this._closeAlarmPopup();
      });
      close.addEventListener("click", () => this._closeAlarmPopup());
      this._escHandler = (ev) => {
        if (ev.key === "Escape") this._closeAlarmPopup();
      };
      document.addEventListener("keydown", this._escHandler);
      document.body.appendChild(backdrop);
      this._popupEl = backdrop;
      this._popupCard = card;
    } catch (err) {
      console.warn("ha-front-hero-v2-card: alarm-popup", err);
    }
  }

  _closeAlarmPopup() {
    this._popupEl?.remove();
    this._popupEl = null;
    this._popupCard = null;
    if (this._escHandler) {
      document.removeEventListener("keydown", this._escHandler);
      this._escHandler = null;
    }
  }

  _build() {
    const qbs = Array.isArray(this._config.quick_buttons) ? this._config.quick_buttons.slice(0, 3) : [];
    const quickHtml = qbs
      .map(
        (b, i) => `
          <button class="glass-btn quick-btn" data-quick="${i}" title="${esc(b?.title || b?.name || "")}" aria-label="${esc(b?.title || b?.name || "")}">
            <ha-icon icon="${esc(b?.icon || "mdi:cube-outline")}"></ha-icon>
            ${b?.label ? `<span class="btn-lbl">${esc(b.label)}</span>` : ""}
          </button>`,
      )
      .join("");

    this.shadowRoot.innerHTML = `
      <style>${HERO_V2_CSS}</style>
      <ha-card class="hero-v2${this._config?.compact ? " is-compact" : ""}">
        <div class="sky-bg"></div>
        <canvas class="sky-clouds" aria-hidden="true"></canvas>
        <canvas class="sky-fx" aria-hidden="true"></canvas>
        <div class="sky-vignette"></div>
        <div class="robot-runway"></div>

        <div class="hero-inner">
          <div class="top-bar">
            <div class="top-left">
              <button class="glass-btn menu-btn" type="button" title="Åbn menu" aria-label="Åbn menu">
                <ha-icon icon="mdi:menu"></ha-icon>
                <span class="btn-lbl">Menu</span>
                <i class="upd-dot" hidden></i>
              </button>
              ${quickHtml}
            </div>
            <div class="top-right">
              <div class="robots-slot"></div>
              <div class="insights-slot"></div>
              <button class="pill mode-pill" type="button" hidden>
                <i class="mode-dot"></i>
                <ha-icon icon="mdi:home-heart"></ha-icon>
                <span class="mode-txt">Hjemme</span>
              </button>
            </div>
          </div>

          <div class="hero-main">
            <div class="clock-zone">
              <div class="greeting-line"></div>
              <div class="clock-row">
                <div class="clock-time"><span class="ch">--</span><span class="clock-colon">:</span><span class="cm">--</span></div>
                <div class="date-text"></div>
              </div>
            </div>

            <div class="weather-zone" role="button" tabindex="0" aria-label="Åbn vejrside">
              <div class="media-banner" hidden>
                <img class="media-thumb" alt="">
                <div class="media-copy">
                  <strong class="media-title"></strong>
                  <span class="media-sub"></span>
                </div>
              </div>
              <div class="weather-top">
                <div class="weather-primary">
                  <div class="wx-icon-box"></div>
                  <div class="wx-temp-wrap">
                    <div class="wx-temp-row">
                      <span class="wx-temp">—</span>
                      <span class="wx-unit">°C</span>
                    </div>
                    <div class="wx-cond">—</div>
                    <div class="wx-feels"></div>
                  </div>
                </div>
                <div class="wx-metrics">
                  <div class="wx-metric m-wind">
                    <span class="wind-arrow" title="Vindretning">↑</span>
                    <div class="wx-metric-body">
                      <span class="wx-metric-lbl">Vind</span>
                      <span class="wx-metric-val">—</span>
                    </div>
                  </div>
                  <div class="wx-metric m-hum">
                    <ha-icon icon="mdi:water-percent"></ha-icon>
                    <div class="wx-metric-body">
                      <span class="wx-metric-lbl">Fugt</span>
                      <span class="wx-metric-val">—</span>
                    </div>
                  </div>
                  <div class="wx-metric m-extra">
                    <ha-icon icon="mdi:gauge"></ha-icon>
                    <div class="wx-metric-body">
                      <span class="wx-metric-lbl">Tryk</span>
                      <span class="wx-metric-val">—</span>
                    </div>
                  </div>
                  <div class="wx-metric m-sun">
                    <ha-icon icon="mdi:weather-sunset-down"></ha-icon>
                    <div class="wx-metric-body">
                      <span class="wx-metric-lbl">Sol</span>
                      <span class="wx-metric-val">—</span>
                    </div>
                  </div>
                </div>
              </div>
              <div class="hours-strip" hidden></div>
            </div>
          </div>

          <div class="hero-dock">
            <div class="alert-bar" role="button" tabindex="0">
              <div class="alert-ic"><ha-icon icon="mdi:shield-check-outline"></ha-icon></div>
              <div class="alert-copy">
                <div class="alert-title">Alt ser godt ud</div>
                <div class="alert-sub">Ingen aktive alarmer</div>
              </div>
              <span class="alert-badge" hidden></span>
            </div>
            <button class="next-pill" type="button" hidden>
              <ha-icon icon="mdi:calendar-clock"></ha-icon>
              <span class="next-txt"></span>
            </button>
          </div>
        </div>
      </ha-card>
    `;

    this._built = true;

    // Bind events once (DOM-stable)
    this.shadowRoot.querySelector(".menu-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
    });
    this.shadowRoot.querySelectorAll(".quick-btn").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const b = (this._config.quick_buttons || [])[Number(el.dataset.quick)] || {};
        if (b.tap_action) this._runAction(b.tap_action);
        else this._navigate(b.navigation_path || b.path);
      });
    });
    this.shadowRoot.querySelector(".mode-pill")?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this._config?.mode_entity) this._moreInfo(this._config.mode_entity);
    });
    this.shadowRoot.querySelector(".weather-zone")?.addEventListener("click", (e) => {
      const mediaEl = e.target.closest(".media-banner");
      if (mediaEl && this._currentMediaAlert) {
        this._handleAlertClick(this._currentMediaAlert);
        return;
      }
      this._navigate(this._config?.weather_path);
    });
    const bindPress = (el, onTap, onHold) => {
      if (!el) return;
      let timer = null;
      let held = false;
      el.addEventListener("pointerdown", () => {
        held = false;
        clearTimeout(timer);
        timer = setTimeout(() => {
          held = true;
          onHold?.();
        }, 550);
      });
      const cancel = () => clearTimeout(timer);
      el.addEventListener("pointerup", cancel);
      el.addEventListener("pointerleave", cancel);
      el.addEventListener("pointercancel", cancel);
      el.addEventListener("click", (ev) => {
        if (held) {
          held = false;
          ev.preventDefault();
          ev.stopPropagation();
          return;
        }
        onTap?.(ev);
      });
    };

    bindPress(
      this.shadowRoot.querySelector(".alert-bar"),
      () => {
        const active = this._currentAlerts.length ? this._currentAlerts[this._alertIdx % this._currentAlerts.length] : null;
        if (!active) {
          this._openAlarmPopup();
          return;
        }
        this._handleAlertClick(active);
      },
      () => {
        const active = this._currentAlerts.length ? this._currentAlerts[this._alertIdx % this._currentAlerts.length] : null;
        if (active?.hold_action) this._runAction(active.hold_action, active.entity);
        else this._openAlarmPopup();
      },
    );
    this.shadowRoot.querySelector(".next-pill")?.addEventListener("click", () => {
      const item = this._currentNext.length ? this._currentNext[this._nextIdx % this._currentNext.length] : null;
      if (!item) return;
      if (item.path) this._navigate(item.path);
      else if (item.entity) this._moreInfo(item.entity);
    });
    this.shadowRoot.querySelector(".insights-slot")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ins]");
      if (!btn) return;
      const item = this._currentInsights[Number(btn.dataset.ins)];
      if (!item) return;
      if (item.path) this._navigate(item.path);
      else if (item.entity) this._moreInfo(item.entity);
    });
    this.shadowRoot.querySelector(".robots-slot")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-rob]");
      if (btn?.dataset.rob) this._moreInfo(btn.dataset.rob);
    });

    this._updBadge(true);
    this._attachEngines();
  }

  _handleAlertClick(alert) {
    if (alert?.tap_action) {
      this._runAction(alert.tap_action, alert.entity);
      return;
    }
    if (alert?.path) {
      this._navigate(alert.path);
      return;
    }
    this._openAlarmPopup();
  }

  _attachEngines() {
    const cloudCanvas = this.shadowRoot?.querySelector("canvas.sky-clouds");
    const fxCanvas = this.shadowRoot?.querySelector("canvas.sky-fx");
    const allowFx = this._config?.show_weather_fx !== false;
    const reduced =
      this._config?.animation === false ||
      (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);

    if (cloudCanvas && allowFx && SkyCloudCanvas.isSupported()) {
      if (!this._clouds || this._clouds.canvas !== cloudCanvas) {
        this._clouds?.destroy();
        this._clouds = new SkyCloudCanvas(cloudCanvas);
        if (this._clouds.failed) this._clouds = null;
      }
    }
    if (fxCanvas && allowFx) {
      if (!this._fx || this._fx.canvas !== fxCanvas) {
        this._fx?.destroy();
        this._fx = new WeatherFxCanvas(fxCanvas);
      }
    }
    this._updateSkyEngines(reduced);
  }

  _updateSkyEngines(reduced) {
    const w = this._weatherData();
    const sun = this._e(this._config?.sun_entity || "sun.sun");
    const theme = skyTheme(w.cond, sun);

    const skyBg = this.shadowRoot?.querySelector(".sky-bg");
    if (skyBg) skyBg.style.background = theme.gradient;
    this.style.setProperty("--v2-accent", theme.accent);

    // Emit ambient accent event so the parent Studio V2 card can sync its ambient glow!
    if (this._skyKey !== `${theme.cat}|${theme.tod}|${theme.accent}`) {
      this._skyKey = `${theme.cat}|${theme.tod}|${theme.accent}`;
      this.dispatchEvent(
        new CustomEvent("front-v2-theme", {
          detail: { cat: theme.cat, tod: theme.tod, accent: theme.accent, stops: theme.stops },
          bubbles: true,
          composed: true,
        }),
      );
    }

    const still =
      reduced !== undefined
        ? reduced
        : this._config?.animation === false ||
          (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);

    const windMs = Number.isFinite(w.windMs) ? w.windMs : 3.2;
    const bearing = Number.isFinite(w.bearing) ? w.bearing : 250;
    const windDir = Math.sin(((bearing + 180) * Math.PI) / 180) >= 0 ? 1 : -1;

    if (this._clouds) {
      const coverMap = { sunny: 0.14, partly: 0.48, cloudy: 0.84, rain: 0.90, storm: 0.94, snow: 0.80, fog: 0.86, windy: 0.56 };
      const cover = Number.isFinite(w.cloudCover)
        ? Math.max(0.12, Math.min(0.96, (w.cloudCover / 100) * 0.85 + (coverMap[theme.cat] || 0.4) * 0.25))
        : coverMap[theme.cat] || 0.5;
      const isNight = theme.tod === "night";
      const isWarm = theme.tod === "dawn" || theme.tod === "dusk" || theme.tod === "golden";
      this._clouds.set({
        cover,
        drift: [windDir * (0.006 + Math.min(0.024, windMs * 0.0018)), 0.0015],
        lit: isNight ? [0.46, 0.55, 0.72] : isWarm ? [1.0, 0.84, 0.72] : [0.98, 0.99, 1.0],
        dark: isNight ? [0.10, 0.14, 0.24] : theme.cat === "storm" ? [0.18, 0.22, 0.30] : [0.36, 0.43, 0.52],
        sun: [0.86, isNight ? 0.80 : theme.tod === "day" ? 0.86 : 0.52],
        sunK: isNight ? 0.35 : theme.cat === "sunny" || theme.cat === "partly" ? 1.0 : 0.35,
        mist: theme.cat === "fog" ? 0.85 : 0,
        still,
      });
      this._clouds.start();
    }

    if (this._fx) {
      this._fx.set({
        condition: w.cond,
        cat: theme.cat,
        tod: theme.tod,
        windMs,
        windDir,
        cloudCover: w.cloudCover,
        snowGround: w.snowGround,
        still,
      });
      this._fx.start();
    }
  }

  _updateClock() {
    const root = this.shadowRoot;
    if (!root) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ch = root.querySelector(".ch");
    const cm = root.querySelector(".cm");
    if (ch && ch.textContent !== hh) ch.textContent = hh;
    if (cm && cm.textContent !== mm) cm.textContent = mm;

    const dateStr = now.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long" });
    const dEl = root.querySelector(".date-text");
    if (dEl && dEl.textContent !== dateStr) dEl.textContent = dateStr;

    const modeName = isValidState(this._s(this._config?.mode_entity)) ? this._s(this._config.mode_entity) : "";
    const greet = `${greetingForHour(now.getHours())}${modeName ? ` · ${modeName}` : ""}`;
    const gEl = root.querySelector(".greeting-line");
    if (gEl && gEl.textContent !== greet) gEl.textContent = greet;
  }

  _updateModeAndInsights() {
    const root = this.shadowRoot;
    if (!root) return;

    // House mode pill
    const modePill = root.querySelector(".mode-pill");
    const modeVal = this._config?.mode_entity ? this._s(this._config.mode_entity) : null;
    if (modePill) {
      if (isValidState(modeVal)) {
        modePill.hidden = false;
        const ic = modePill.querySelector("ha-icon");
        const txt = modePill.querySelector(".mode-txt");
        const iconName = HOUSE_MODE_ICONS[modeVal] || "mdi:home-heart";
        if (ic && ic.getAttribute("icon") !== iconName) ic.setAttribute("icon", iconName);
        if (txt && txt.textContent !== modeVal) txt.textContent = modeVal;
      } else {
        modePill.hidden = true;
      }
    }

    // Active robots
    const robots = this._activeRobots();
    const robSlot = root.querySelector(".robots-slot");
    const runway = root.querySelector(".robot-runway");
    if (robSlot) {
      const robHtml = robots
        .map(
          (r) =>
            `<button class="pill robot-pill${r.error ? " tone-warn" : ""}" type="button" data-rob="${esc(r.entity)}"><ha-icon icon="${esc(r.icon)}"></ha-icon><span>${esc(r.name)}${r.error ? " · Fejl" : ""}</span></button>`,
        )
        .join("");
      if (robSlot.dataset.sig !== robHtml) {
        robSlot.dataset.sig = robHtml;
        robSlot.innerHTML = robHtml;
      }
    }
    if (runway) {
      const rSig = robots.map((r) => r.entity + r.icon).join("|");
      if (runway.dataset.sig !== rSig) {
        runway.dataset.sig = rSig;
        runway.innerHTML = robots
          .map(
            (r, i) =>
              `<ha-icon class="robot-roam" icon="${esc(r.icon)}" style="animation-delay:${i * -6}s,${i * -4}s"></ha-icon>`,
          )
          .join("");
      }
    }

    // Notes + Insights
    const insSlot = root.querySelector(".insights-slot");
    if (insSlot) {
      const items = [];
      for (const n of this._config?.notes || []) {
        if (!n?.entity || !n.text) continue;
        if (String(this._s(n.entity)) === String(n.state ?? "on")) {
          items.push({ icon: "mdi:information-outline", tone: "note", text: String(n.text), entity: n.entity });
        }
      }
      if (this._config?.insights && this._hass) {
        const computed = computeInsights(this._hass, this._config.insights, this._wxHourly);
        for (const it of computed.slice(0, 2)) items.push(it);
      }
      this._currentInsights = items;
      const html = items
        .slice(0, 3)
        .map(
          (it, idx) =>
            `<button class="pill ${it.tone === "note" ? "note-pill" : `tone-${esc(it.tone || "info")}`}" type="button" data-ins="${idx}"><ha-icon icon="${esc(it.icon || "mdi:sparkles")}"></ha-icon><span>${esc(it.text)}</span></button>`,
        )
        .join("");
      if (insSlot.dataset.sig !== html) {
        insSlot.dataset.sig = html;
        insSlot.innerHTML = html;
      }
    }
  }

  _updateWeather() {
    const root = this.shadowRoot;
    if (!root) return;
    const w = this._weatherData();
    const sun = this._e(this._config?.sun_entity || "sun.sun");
    const theme = skyTheme(w.cond, sun);
    const isNight = theme.tod === "night";

    const iconBox = root.querySelector(".wx-icon-box");
    const iconKey = `${w.cond}|${isNight}`;
    if (iconBox && iconBox.dataset.key !== iconKey) {
      iconBox.dataset.key = iconKey;
      iconBox.innerHTML = animatedWeatherSvg(w.cond, { isNight });
    }

    const tempEl = root.querySelector(".wx-temp");
    const tempStr = Number.isFinite(w.temp) ? fmtNum(w.temp, 1) : "—";
    if (tempEl && tempEl.textContent !== tempStr) tempEl.textContent = tempStr;

    const condEl = root.querySelector(".wx-cond");
    if (condEl && condEl.textContent !== w.label) condEl.textContent = w.label;

    const feelsEl = root.querySelector(".wx-feels");
    const feelsStr = Number.isFinite(w.feels) ? `Føles som ${fmtNum(w.feels, 1)}°` : "";
    if (feelsEl && feelsEl.textContent !== feelsStr) feelsEl.textContent = feelsStr;

    // Telemetry
    const windVal = root.querySelector(".m-wind .wx-metric-val");
    const windArrow = root.querySelector(".m-wind .wind-arrow");
    if (windVal) {
      const wTxt = Number.isFinite(w.windMs)
        ? `${fmtNum(w.windMs, 1)} m/s${Number.isFinite(w.gustMs) && w.gustMs > w.windMs + 1.5 ? ` (${fmtNum(w.gustMs, 0)})` : ""}`
        : "—";
      if (windVal.textContent !== wTxt) windVal.textContent = wTxt;
    }
    if (windArrow && w.bearing !== null) {
      windArrow.style.transform = `rotate(${Math.round(w.bearing + 180)}deg)`;
    }

    const humVal = root.querySelector(".m-hum .wx-metric-val");
    const humTxt = w.humidity !== null ? `${w.humidity} %` : "—";
    if (humVal && humVal.textContent !== humTxt) humVal.textContent = humTxt;

    const extraLbl = root.querySelector(".m-extra .wx-metric-lbl");
    const extraVal = root.querySelector(".m-extra .wx-metric-val");
    const extraIc = root.querySelector(".m-extra ha-icon");
    if (w.snowGround > 0) {
      if (extraLbl) extraLbl.textContent = "Sne";
      if (extraVal) extraVal.textContent = `${fmtNum(w.snowGround, 0)} cm`;
      if (extraIc) extraIc.setAttribute("icon", "mdi:snowflake");
    } else {
      if (extraLbl) extraLbl.textContent = "Tryk";
      if (extraVal) extraVal.textContent = w.pressure ? `${w.pressure} hPa` : "—";
      if (extraIc) extraIc.setAttribute("icon", "mdi:gauge");
    }

    const sunInfo = formatSunEvent(sun);
    const sunLbl = root.querySelector(".m-sun .wx-metric-lbl");
    const sunVal = root.querySelector(".m-sun .wx-metric-val");
    const sunIc = root.querySelector(".m-sun ha-icon");
    if (sunLbl) sunLbl.textContent = sunInfo.label;
    if (sunVal) sunVal.textContent = sunInfo.value;
    if (sunIc && sunInfo.icon) sunIc.setAttribute("icon", sunInfo.icon);
  }

  _updateHourly() {
    const strip = this.shadowRoot?.querySelector(".hours-strip");
    if (!strip) return;
    if (this._config?.show_hourly === false || !this._wxHourly.length) {
      strip.hidden = true;
      return;
    }
    const now = Date.now();
    const upcoming = this._wxHourly
      .filter((h) => h?.datetime && new Date(h.datetime).getTime() >= now - 35 * 60 * 1000)
      .slice(0, 6);
    if (!upcoming.length) {
      strip.hidden = true;
      return;
    }
    strip.hidden = false;
    const html = upcoming
      .map((h) => {
        const d = new Date(h.datetime);
        const hr = `${String(d.getHours()).padStart(2, "0")}:00`;
        const isNight = d.getHours() < 6 || d.getHours() >= 21;
        const deg = Number.isFinite(Number(h.temperature)) ? `${Math.round(Number(h.temperature))}°` : "—";
        const prob = Number(h.precipitation_probability);
        const mm = Number(h.precipitation);
        const wet = (Number.isFinite(prob) && prob >= 35) || (Number.isFinite(mm) && mm >= 0.2);
        const rainTxt =
          Number.isFinite(mm) && mm >= 0.2
            ? `${fmtNum(mm, 1)} mm`
            : Number.isFinite(prob) && prob >= 20
              ? `${Math.round(prob)}%`
              : "";
        return `
          <div class="hour-cell${wet ? " wet" : ""}">
            <span class="hour-t">${hr}</span>
            <div class="hour-ic">${animatedWeatherSvg(h.condition || "cloudy", { isNight, mini: true })}</div>
            <span class="hour-deg">${deg}</span>
            <span class="hour-rain">${rainTxt}</span>
          </div>`;
      })
      .join("");
    if (strip.dataset.sig !== html) {
      strip.dataset.sig = html;
      strip.innerHTML = html;
    }
  }

  _updateAlerts() {
    const root = this.shadowRoot;
    if (!root) return;
    const alerts = this._alerts();
    this._currentAlerts = alerts;

    const card = root.querySelector("ha-card.hero-v2");
    const bar = root.querySelector(".alert-bar");
    const icWrap = bar?.querySelector(".alert-ic");
    const titleEl = bar?.querySelector(".alert-title");
    const subEl = bar?.querySelector(".alert-sub");
    const badgeEl = bar?.querySelector(".alert-badge");

    if (alerts.length) {
      const a = alerts[this._alertIdx % alerts.length];
      const tone = ALERT_THEME_COLOR[a.theme] || "#f59e0b";
      card?.classList.add("has-alert");
      card?.style.setProperty("--alert-tone", tone);
      bar?.classList.add("active");
      if (icWrap) {
        const iconHtml =
          a.use_ha_icon !== false && String(a.icon || "").includes(":")
            ? `<ha-icon icon="${esc(a.icon)}"></ha-icon>`
            : a.icon
              ? esc(a.icon)
              : `<ha-icon icon="mdi:alert-outline"></ha-icon>`;
        if (icWrap.dataset.ic !== iconHtml) {
          icWrap.dataset.ic = iconHtml;
          icWrap.innerHTML = iconHtml;
        }
      }
      if (titleEl) titleEl.textContent = a.name || a.message || "Alarm";
      if (subEl) subEl.textContent = a.secondary_text || "Tryk for detaljer eller pause";
      if (badgeEl) {
        if (alerts.length > 1) {
          badgeEl.hidden = false;
          badgeEl.textContent = `${(this._alertIdx % alerts.length) + 1}/${alerts.length}`;
        } else {
          badgeEl.hidden = true;
        }
      }
    } else {
      card?.classList.remove("has-alert");
      card?.style.setProperty("--alert-tone", "#34d399");
      bar?.classList.remove("active");
      if (icWrap && icWrap.dataset.ic !== "ok") {
        icWrap.dataset.ic = "ok";
        icWrap.innerHTML = `<ha-icon icon="mdi:shield-check-outline"></ha-icon>`;
      }
      if (titleEl) titleEl.textContent = this._config?.title || "Hjemmet lige nu";
      if (subEl) subEl.textContent = "Alt roligt · ingen aktive alarmer";
      if (badgeEl) badgeEl.hidden = true;
    }

    // Media alert banner (doorbell / license plate / person in garden)
    const mediaAlerts = alerts.filter((a) => a.media);
    const mediaBanner = root.querySelector(".media-banner");
    if (mediaBanner) {
      if (mediaAlerts.length) {
        const ma = mediaAlerts[this._alertIdx % mediaAlerts.length];
        this._currentMediaAlert = ma;
        const url = this._snapshotUrl(ma.snapshot);
        mediaBanner.hidden = false;
        const img = mediaBanner.querySelector(".media-thumb");
        if (img) {
          img.hidden = !url;
          if (url && img.src !== url) img.src = url;
        }
        mediaBanner.querySelector(".media-title").textContent = ma.name || ma.message || "Hændelse";
        mediaBanner.querySelector(".media-sub").textContent = ma.secondary_text || "Tryk for at åbne";
      } else {
        this._currentMediaAlert = null;
        mediaBanner.hidden = true;
      }
    }
  }

  _updateNext() {
    const pill = this.shadowRoot?.querySelector(".next-pill");
    if (!pill || !this._config?.next || !this._hass) {
      if (pill) pill.hidden = true;
      return;
    }
    const items = computeNext(this._hass, this._config.next, this._wxHourly, this._calEvents);
    this._currentNext = items;
    if (!items.length) {
      pill.hidden = true;
      return;
    }
    const item = items[this._nextIdx % items.length];
    pill.hidden = false;
    pill.className = `next-pill tone-${item.tone || "info"}`;
    const ic = pill.querySelector("ha-icon");
    if (ic && ic.getAttribute("icon") !== (item.icon || "mdi:calendar-clock")) {
      ic.setAttribute("icon", item.icon || "mdi:calendar-clock");
    }
    const txt = pill.querySelector(".next-txt");
    if (txt && txt.textContent !== item.text) txt.textContent = item.text;
  }

  _tick() {
    if (!this._built) return;
    this._updateClock();
    const cycleMs = (Number(this._config?.cycle_seconds) || 8) * 1000;
    const now = Date.now();
    if (this._currentAlerts.length > 1 && now - this._lastCycle >= cycleMs) {
      this._alertIdx++;
      this._lastCycle = now;
      this._updateAlerts();
    }
    if (this._currentNext.length > 1 && now - this._lastNextCycle >= cycleMs) {
      this._nextIdx++;
      this._lastNextCycle = now;
      this._updateNext();
    }
  }

  _render() {
    if (!this._config) return;
    if (!this._built) this._build();
    this._updateClock();
    this._updateModeAndInsights();
    this._updateWeather();
    this._updateHourly();
    this._updateAlerts();
    this._updateNext();
    this._updateSkyEngines();
  }
}

if (!customElements.get("ha-front-hero-v2-card")) {
  customElements.define("ha-front-hero-v2-card", HaFrontHeroV2Card);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ha-front-hero-v2-card")) {
  window.customCards.push({
    type: "ha-front-hero-v2-card",
    name: "HA Front Hero V2 Card",
    description: "Animeret vejr-hero med menu-knap til mobil & PC, 6-timers prognose, alarmer og næste-linje",
    preview: true,
  });
}

console.info(`%c HA FRONT HERO V2 %c v${HERO_VERSION} `, "color:#fff;background:#0ea5e9;font-weight:700", "color:#bae6fd;background:#0f172a");
