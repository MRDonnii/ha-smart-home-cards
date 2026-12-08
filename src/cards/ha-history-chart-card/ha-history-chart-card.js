const CARD_TAG = "ha-history-chart-card";
const EDITOR_TAG = "ha-history-chart-card-editor";
const VERSION = "1.0.0";

const DEFAULT_CONFIG = {
  entity: "",
  title: "Historik",
  days: 30,
  aggregate: "max",
  chart_type: "area",
  color: "#2196f3",
  unit: "",
  y_axis_title: "",
  decimals: 3,
  height: 260,
  show_stats: true,
  show_extremas: true,
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function dayKeyLocal(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function fmtShortDate(date) {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

function fmtFullDate(date) {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function fmtNumber(val, decimals) {
  if (!Number.isFinite(val)) return "—";
  return val.toLocaleString("da-DK", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function niceMax(rawMax) {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 1;
  const exp = Math.floor(Math.log10(rawMax));
  const mag = Math.pow(10, exp);
  const norm = rawMax / mag;
  let nice = 1;
  if (norm <= 1) nice = 1;
  else if (norm <= 1.25) nice = 1.25;
  else if (norm <= 1.5) nice = 1.5;
  else if (norm <= 2) nice = 2;
  else if (norm <= 2.5) nice = 2.5;
  else if (norm <= 3) nice = 3;
  else if (norm <= 4) nice = 4;
  else if (norm <= 5) nice = 5;
  else if (norm <= 6) nice = 6;
  else if (norm <= 8) nice = 8;
  else nice = 10;
  return nice * mag;
}

function buildSmoothPath(points, baseY) {
  if (!points.length) return { line: "", area: "" };
  if (points.length === 1) {
    const p = points[0];
    return {
      line: `M ${p.x.toFixed(2)} ${p.y.toFixed(2)}`,
      area: `M ${p.x.toFixed(2)} ${baseY.toFixed(2)} L ${p.x.toFixed(2)} ${p.y.toFixed(2)} L ${p.x.toFixed(2)} ${baseY.toFixed(2)} Z`,
    };
  }
  let line = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const tension = 0.2;
    let cp1x = p1.x + (p2.x - p0.x) * tension;
    let cp1y = p1.y + (p2.y - p0.y) * tension;
    let cp2x = p2.x - (p3.x - p1.x) * tension;
    let cp2y = p2.y - (p3.y - p1.y) * tension;
    cp1y = Math.min(baseY, Math.max(4, cp1y));
    cp2y = Math.min(baseY, Math.max(4, cp2y));
    line += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  const first = points[0];
  const last = points[points.length - 1];
  const area = `${line} L ${last.x.toFixed(2)} ${baseY.toFixed(2)} L ${first.x.toFixed(2)} ${baseY.toFixed(2)} Z`;
  return { line, area };
}

class HaHistoryChartCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = { ...DEFAULT_CONFIG };
    this._hass = null;
    this._points = [];
    this._loading = false;
    this._error = "";
    this._lastFetchTs = 0;
    this._lastEntity = "";
    this._lastStateVal = null;
    this._hoverIndex = null;
    this._gradId = `hc-grad-${Math.random().toString(36).slice(2, 9)}`;
  }

  static getConfigElement() {
    return document.createElement(EDITOR_TAG);
  }

  static getStubConfig() {
    return {
      type: `custom:${CARD_TAG}`,
      entity: "sensor.example_daily_water",
      title: "Forbrug - sidste 30 dage",
      days: 30,
      aggregate: "max",
      chart_type: "area",
      color: "#2196f3",
      decimals: 3,
      show_stats: true,
      show_extremas: true,
    };
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("Vælg en sensor (entity) i kortets opsætning.");
    }
    const next = {
      ...DEFAULT_CONFIG,
      ...config,
      days: Math.max(2, Math.min(365, Number(config.days ?? DEFAULT_CONFIG.days) || 30)),
      decimals: Math.max(0, Math.min(4, Number(config.decimals ?? DEFAULT_CONFIG.decimals))),
      height: Math.max(150, Math.min(500, Number(config.height ?? DEFAULT_CONFIG.height) || 260)),
    };
    const changedQuery =
      next.entity !== this._config.entity ||
      next.days !== this._config.days ||
      next.aggregate !== this._config.aggregate;
    this._config = next;
    if (changedQuery) {
      this._lastFetchTs = 0;
      this._points = [];
    }
    this._render();
    if (this._hass && changedQuery) {
      this._fetchData(true);
    }
  }

  set hass(hass) {
    this._hass = hass;
    const stateObj = this._config.entity ? hass?.states?.[this._config.entity] : null;
    const rawState = stateObj ? stateObj.state : null;
    const now = Date.now();
    const stale = now - this._lastFetchTs > 5 * 60 * 1000;
    const changed = rawState !== this._lastStateVal || this._config.entity !== this._lastEntity;
    if (this._config.entity && (stale || (!this._points.length && !this._loading))) {
      this._lastStateVal = rawState;
      this._lastEntity = this._config.entity;
      this._fetchData(false);
    } else if (changed) {
      this._lastStateVal = rawState;
      this._mergeLiveToday();
      this._render();
    }
  }

  getCardSize() {
    return 5;
  }

  _getUnit() {
    if (this._config.unit) return this._config.unit;
    const st = this._hass?.states?.[this._config.entity];
    return st?.attributes?.unit_of_measurement || "";
  }

  _getLiveNumeric() {
    const st = this._hass?.states?.[this._config.entity];
    if (!st) return null;
    const num = Number(st.state);
    return Number.isFinite(num) ? num : null;
  }

  _mergeLiveToday() {
    if (!this._points.length) return;
    const live = this._getLiveNumeric();
    if (live === null) return;
    const todayKey = dayKeyLocal(new Date());
    const last = this._points[this._points.length - 1];
    if (last && last.key === todayKey) {
      if (this._config.aggregate === "max") {
        last.value = last.value === null ? live : Math.max(last.value, live);
      } else {
        last.value = live;
      }
    }
  }

  async _fetchData(force) {
    if (!this._hass || !this._config.entity) return;
    if (this._loading && !force) return;
    this._loading = true;
    this._error = "";
    this._lastFetchTs = Date.now();
    if (!this._points.length) this._render();

    const days = this._config.days;
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));

    const buckets = new Map();
    for (let i = 0; i < days; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = dayKeyLocal(d);
      buckets.set(key, { key, date: d, value: null });
    }

    const agg = this._config.aggregate || "max";
    let gotAny = false;

    try {
      const res = await this._hass.callWS({
        type: "recorder/statistics_during_period",
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        statistic_ids: [this._config.entity],
        period: "day",
        types: ["max", "mean", "sum", "change", "state"],
      });
      const rows = res?.[this._config.entity] || [];
      for (const row of rows) {
        const ts = typeof row.start === "number" ? (row.start < 1e12 ? row.start * 1000 : row.start) : Date.parse(row.start);
        if (!Number.isFinite(ts)) continue;
        const key = dayKeyLocal(new Date(ts));
        const bucket = buckets.get(key);
        if (!bucket) continue;
        const val = row[agg] ?? row.max ?? row.mean ?? row.state ?? row.change;
        if (typeof val === "number" && Number.isFinite(val)) {
          bucket.value = val;
          gotAny = true;
        }
      }
    } catch (_err) {
      // Fall back to history below
    }

    if (!gotAny) {
      try {
        const hRes = await this._hass.callWS({
          type: "history/history_during_period",
          start_time: start.toISOString(),
          end_time: end.toISOString(),
          entity_ids: [this._config.entity],
          minimal_response: true,
          no_attributes: true,
          significant_changes_only: false,
        });
        const rows = hRes?.[this._config.entity] || [];
        const perDay = new Map();
        for (const r of rows) {
          const val = Number(r.s ?? r.state);
          const rawTs = r.lu ?? r.lc ?? r.last_updated ?? r.last_changed;
          const ts = typeof rawTs === "number" ? (rawTs < 1e12 ? rawTs * 1000 : rawTs) : Date.parse(rawTs);
          if (!Number.isFinite(val) || !Number.isFinite(ts)) continue;
          const key = dayKeyLocal(new Date(ts));
          if (!buckets.has(key)) continue;
          if (!perDay.has(key)) perDay.set(key, []);
          perDay.get(key).push(val);
        }
        for (const [key, vals] of perDay.entries()) {
          const b = buckets.get(key);
          if (!b || !vals.length) continue;
          if (agg === "mean") b.value = vals.reduce((a, x) => a + x, 0) / vals.length;
          else if (agg === "sum") b.value = vals.reduce((a, x) => a + x, 0);
          else if (agg === "state") b.value = vals[vals.length - 1];
          else b.value = Math.max(...vals);
          gotAny = true;
        }
      } catch (err) {
        this._error = err?.message || "Kunne ikke hente historikdata";
      }
    }

    this._points = Array.from(buckets.values());
    this._mergeLiveToday();
    this._loading = false;
    this._render();
  }

  _render() {
    const cfg = this._config;
    const unit = this._getUnit();
    const decimals = cfg.decimals;
    const color = cfg.color || "#2196f3";
    const live = this._getLiveNumeric();
    const valid = this._points.filter((p) => Number.isFinite(p.value));

    let minPt = null;
    let maxPt = null;
    let sum = 0;
    for (const p of valid) {
      sum += p.value;
      if (!minPt || p.value < minPt.value) minPt = p;
      if (!maxPt || p.value > maxPt.value) maxPt = p;
    }
    const avg = valid.length ? sum / valid.length : null;

    const svgWidth = 640;
    const svgHeight = cfg.height;
    const padL = cfg.y_axis_title ? 58 : 46;
    const padR = 18;
    const padT = 22;
    const padB = 30;
    const plotW = svgWidth - padL - padR;
    const plotH = svgHeight - padT - padB;
    const baseY = padT + plotH;

    const yMax = niceMax(maxPt ? maxPt.value * 1.12 : 1);
    const yTicks = 4;
    const count = Math.max(1, this._points.length);

    const coords = this._points.map((p, idx) => {
      const x =
        cfg.chart_type === "bar"
          ? padL + ((idx + 0.5) / count) * plotW
          : padL + (count === 1 ? plotW / 2 : (idx / (count - 1)) * plotW);
      const val = Number.isFinite(p.value) ? Math.max(0, p.value) : null;
      const y = val === null ? null : baseY - (val / yMax) * plotH;
      return { ...p, idx, x, y };
    });

    const validCoords = coords.filter((c) => c.y !== null);
    const { line, area } = buildSmoothPath(validCoords, baseY);

    let gridSvg = "";
    for (let i = 0; i <= yTicks; i++) {
      const ratio = i / yTicks;
      const y = baseY - ratio * plotH;
      const val = yMax * ratio;
      gridSvg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${svgWidth - padR}" y2="${y.toFixed(1)}" class="grid-line" />`;
      gridSvg += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="axis-label">${esc(fmtNumber(val, Math.min(decimals, val >= 10 ? 1 : decimals)))}</text>`;
    }

    const xStep = Math.max(1, Math.ceil(count / 7));
    let xLabelsSvg = "";
    for (let i = 0; i < coords.length; i++) {
      if (i % xStep === 0 || i === coords.length - 1) {
        const c = coords[i];
        xLabelsSvg += `<text x="${c.x.toFixed(1)}" y="${svgHeight - 8}" text-anchor="middle" class="axis-label">${esc(fmtShortDate(c.date))}</text>`;
      }
    }

    const yTitleSvg = cfg.y_axis_title
      ? `<text x="14" y="${(padT + plotH / 2).toFixed(1)}" transform="rotate(-90 14 ${(padT + plotH / 2).toFixed(1)})" text-anchor="middle" class="axis-title">${esc(cfg.y_axis_title)}</text>`
      : "";

    let seriesSvg = "";
    if (cfg.chart_type === "bar") {
      const barW = Math.max(4, Math.min(22, (plotW / count) * 0.68));
      seriesSvg = validCoords
        .map((c) => {
          const h = Math.max(1, baseY - c.y);
          return `<rect x="${(c.x - barW / 2).toFixed(2)}" y="${c.y.toFixed(2)}" width="${barW.toFixed(2)}" height="${h.toFixed(2)}" rx="4" fill="url(#${this._gradId})" stroke="${esc(color)}" stroke-width="1" class="bar-item" data-idx="${c.idx}" />`;
        })
        .join("");
    } else {
      seriesSvg = `
        ${area ? `<path d="${area}" fill="url(#${this._gradId})" />` : ""}
        ${line ? `<path d="${line}" fill="none" stroke="${esc(color)}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />` : ""}
        ${validCoords
          .map((c) => {
            const isMax = cfg.show_extremas && maxPt && c.key === maxPt.key;
            const isMin = cfg.show_extremas && minPt && c.key === minPt.key && minPt.key !== maxPt?.key;
            const r = isMax || isMin ? 5 : 3.2;
            const cls = isMax ? "pt pt-max" : isMin ? "pt pt-min" : "pt";
            return `<circle cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="${r}" class="${cls}" data-idx="${c.idx}" />`;
          })
          .join("")}
      `;
    }

    let extremaSvg = "";
    if (cfg.show_extremas && validCoords.length >= 2) {
      const maxC = validCoords.find((c) => maxPt && c.key === maxPt.key);
      if (maxC) {
        const lx = Math.min(svgWidth - padR - 36, Math.max(padL + 36, maxC.x));
        const ly = Math.max(13, maxC.y - 10);
        extremaSvg += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" class="extrema-label">Maks ${esc(fmtNumber(maxC.value, decimals))}${unit ? ` ${esc(unit)}` : ""}</text>`;
      }
    }

    const hitW = plotW / count;
    const hitSvg = coords
      .map(
        (c) =>
          `<rect x="${(c.x - hitW / 2).toFixed(2)}" y="${padT}" width="${Math.max(8, hitW).toFixed(2)}" height="${plotH}" fill="transparent" class="hit-zone" data-idx="${c.idx}" />`
      )
      .join("");

    const activeCoord = this._hoverIndex !== null ? coords[this._hoverIndex] : null;
    const hoverLineSvg =
      activeCoord && activeCoord.y !== null
        ? `<line x1="${activeCoord.x.toFixed(1)}" y1="${padT}" x2="${activeCoord.x.toFixed(1)}" y2="${baseY}" class="hover-line" />
           <circle cx="${activeCoord.x.toFixed(1)}" cy="${activeCoord.y.toFixed(1)}" r="6" class="pt-hover" />`
        : "";

    const statsHtml =
      cfg.show_stats && valid.length
        ? `<div class="stats-row">
            <div class="stat-chip"><span class="k">Total (${cfg.days}d)</span><span class="v">${esc(fmtNumber(sum, decimals))}${unit ? ` ${esc(unit)}` : ""}</span></div>
            <div class="stat-chip"><span class="k">Gns./dag</span><span class="v">${esc(fmtNumber(avg, decimals))}${unit ? ` ${esc(unit)}` : ""}</span></div>
            <div class="stat-chip"><span class="k">Maks</span><span class="v">${esc(fmtNumber(maxPt.value, decimals))}${unit ? ` ${esc(unit)}` : ""}</span></div>
            <div class="stat-chip"><span class="k">Min</span><span class="v">${esc(fmtNumber(minPt.value, decimals))}${unit ? ` ${esc(unit)}` : ""}</span></div>
          </div>`
        : "";

    const tooltipHtml = activeCoord
      ? `<div class="tooltip" style="left:${Math.min(82, Math.max(18, (activeCoord.x / svgWidth) * 100)).toFixed(1)}%">
          <div class="tt-date">${esc(fmtFullDate(activeCoord.date))}</div>
          <div class="tt-val">${activeCoord.value !== null ? `${esc(fmtNumber(activeCoord.value, decimals))}${unit ? ` ${esc(unit)}` : ""}` : "Ingen data"}</div>
        </div>`
      : "";

    const bodyHtml = this._loading && !valid.length
      ? `<div class="empty">Henter historik...</div>`
      : this._error && !valid.length
        ? `<div class="empty">${esc(this._error)}</div>`
        : !valid.length
          ? `<div class="empty">Ingen historikdata endnu for ${esc(cfg.entity)}</div>`
          : `<div class="chart-wrap">
              <svg viewBox="0 0 ${svgWidth} ${svgHeight}" preserveAspectRatio="none" class="chart-svg">
                <defs>
                  <linearGradient id="${this._gradId}" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="${esc(color)}" stop-opacity="0.52" />
                    <stop offset="100%" stop-color="${esc(color)}" stop-opacity="0.06" />
                  </linearGradient>
                </defs>
                ${gridSvg}
                ${yTitleSvg}
                ${xLabelsSvg}
                ${seriesSvg}
                ${extremaSvg}
                ${hoverLineSvg}
                ${hitSvg}
              </svg>
              ${tooltipHtml}
            </div>`;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          --hc-accent: ${esc(color)};
        }
        ha-card {
          padding: 16px 16px 14px;
          border-radius: 18px;
          border-left: calc(var(--dashboard-left-accent-width, 1) * 5px) solid var(--hc-accent);
          overflow: hidden;
        }
        .header {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 10px;
        }
        .title {
          font-size: 16px;
          font-weight: 700;
          color: var(--primary-text-color);
          margin: 0;
        }
        .live-val {
          font-size: 18px;
          font-weight: 800;
          color: var(--hc-accent);
          white-space: nowrap;
        }
        .stats-row {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 8px;
          margin-bottom: 10px;
        }
        @media (max-width: 480px) {
          .stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        .stat-chip {
          background: rgba(127, 140, 160, 0.11);
          border: 1px solid rgba(127, 140, 160, 0.18);
          border-radius: 10px;
          padding: 6px 8px;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .stat-chip .k {
          font-size: 11px;
          color: var(--secondary-text-color);
        }
        .stat-chip .v {
          font-size: 13px;
          font-weight: 700;
          color: var(--primary-text-color);
        }
        .chart-wrap {
          position: relative;
          width: 100%;
        }
        .chart-svg {
          width: 100%;
          height: ${cfg.height}px;
          display: block;
          overflow: visible;
        }
        .grid-line {
          stroke: rgba(127, 140, 160, 0.24);
          stroke-dasharray: 4 4;
          stroke-width: 1;
        }
        .axis-label {
          fill: var(--secondary-text-color);
          font-size: 11px;
          font-weight: 600;
        }
        .axis-title {
          fill: var(--secondary-text-color);
          font-size: 11px;
          font-weight: 700;
        }
        .extrema-label {
          fill: var(--hc-accent);
          font-size: 11px;
          font-weight: 700;
        }
        .pt {
          fill: var(--hc-accent);
          stroke: var(--card-background-color, #1c1c1c);
          stroke-width: 1.4;
          cursor: pointer;
        }
        .pt-max {
          fill: var(--hc-accent);
          stroke: #ffffff;
          stroke-width: 2;
        }
        .pt-min {
          fill: var(--secondary-text-color);
          stroke: #ffffff;
          stroke-width: 1.6;
        }
        .pt-hover {
          fill: var(--hc-accent);
          stroke: #ffffff;
          stroke-width: 2.2;
          pointer-events: none;
        }
        .hover-line {
          stroke: var(--hc-accent);
          stroke-opacity: 0.45;
          stroke-dasharray: 3 3;
          stroke-width: 1.5;
          pointer-events: none;
        }
        .hit-zone {
          cursor: crosshair;
        }
        .tooltip {
          position: absolute;
          top: 8px;
          transform: translateX(-50%);
          background: var(--card-background-color, #1e2430);
          border: 1px solid color-mix(in srgb, var(--hc-accent) 55%, transparent);
          border-radius: 10px;
          padding: 6px 10px;
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
          pointer-events: none;
          z-index: 5;
          text-align: center;
          white-space: nowrap;
        }
        .tt-date {
          font-size: 11px;
          color: var(--secondary-text-color);
        }
        .tt-val {
          font-size: 13px;
          font-weight: 800;
          color: var(--primary-text-color);
        }
        .empty {
          padding: 36px 12px;
          text-align: center;
          color: var(--secondary-text-color);
          font-size: 13px;
        }
      </style>
      <ha-card>
        <div class="header">
          <h2 class="title">${esc(cfg.title)}</h2>
          <div class="live-val">${live !== null ? `${esc(fmtNumber(live, decimals))}${unit ? ` ${esc(unit)}` : ""}` : "—"}</div>
        </div>
        ${statsHtml}
        ${bodyHtml}
      </ha-card>
    `;

    const svg = this.shadowRoot.querySelector(".chart-svg");
    if (svg) {
      svg.querySelectorAll(".hit-zone").forEach((el) => {
        el.addEventListener("mouseenter", () => {
          const idx = Number(el.getAttribute("data-idx"));
          if (idx !== this._hoverIndex) {
            this._hoverIndex = idx;
            this._render();
          }
        });
        el.addEventListener("click", () => {
          const idx = Number(el.getAttribute("data-idx"));
          this._hoverIndex = this._hoverIndex === idx ? null : idx;
          this._render();
        });
      });
      svg.addEventListener("mouseleave", () => {
        if (this._hoverIndex !== null) {
          this._hoverIndex = null;
          this._render();
        }
      });
    }
  }
}

class HaHistoryChartCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = { ...DEFAULT_CONFIG };
    this._rendered = false;
  }

  setConfig(config) {
    this._config = { ...DEFAULT_CONFIG, ...(config || {}) };
    if (!this._rendered) {
      this._render();
    } else {
      this._syncValues();
    }
  }

  set hass(_hass) {}

  _emit(patch) {
    this._config = { ...this._config, ...patch };
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: this._config },
        bubbles: true,
        composed: true,
      })
    );
  }

  _syncValues() {
    const root = this.shadowRoot;
    if (!root) return;
    for (const [id, val] of Object.entries({
      entity: this._config.entity || "",
      title: this._config.title || "",
      days: String(this._config.days ?? 30),
      aggregate: this._config.aggregate || "max",
      chart_type: this._config.chart_type || "area",
      color: this._config.color || "#2196f3",
      unit: this._config.unit || "",
      y_axis_title: this._config.y_axis_title || "",
      decimals: String(this._config.decimals ?? 3),
    })) {
      const el = root.getElementById(id);
      if (el && document.activeElement !== el && root.activeElement !== el) {
        el.value = val;
      }
    }
    const statsEl = root.getElementById("show_stats");
    if (statsEl) statsEl.checked = this._config.show_stats !== false;
    const extEl = root.getElementById("show_extremas");
    if (extEl) extEl.checked = this._config.show_extremas !== false;
  }

  _render() {
    this._rendered = true;
    this.shadowRoot.innerHTML = `
      <style>
        .form { display: grid; gap: 10px; padding: 6px 0; }
        .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--secondary-text-color); }
        input, select {
          padding: 8px 10px;
          border-radius: 8px;
          border: 1px solid var(--divider-color, rgba(127,140,160,0.35));
          background: var(--card-background-color, transparent);
          color: var(--primary-text-color);
          font-size: 13px;
        }
        .checks { display: flex; gap: 16px; padding-top: 4px; }
        .check { flex-direction: row; align-items: center; gap: 6px; color: var(--primary-text-color); }
      </style>
      <div class="form">
        <label>Sensor (entity)<input id="entity" type="text" placeholder="sensor.example_daily_water" /></label>
        <label>Titel<input id="title" type="text" /></label>
        <div class="row">
          <label>Antal dage<input id="days" type="number" min="2" max="365" /></label>
          <label>Decimaler<input id="decimals" type="number" min="0" max="4" /></label>
        </div>
        <div class="row">
          <label>Aggregering
            <select id="aggregate">
              <option value="max">Dagligt maks (max)</option>
              <option value="mean">Gennemsnit (mean)</option>
              <option value="sum">Sum (sum)</option>
              <option value="change">Ændring (change)</option>
              <option value="state">Sidste værdi (state)</option>
            </select>
          </label>
          <label>Graftype
            <select id="chart_type">
              <option value="area">Område / kurve</option>
              <option value="bar">Søjlediagram</option>
            </select>
          </label>
        </div>
        <div class="row">
          <label>Enhed (valgfri)<input id="unit" type="text" placeholder="m³" /></label>
          <label>Y-akse titel (valgfri)<input id="y_axis_title" type="text" placeholder="m³ pr. dag" /></label>
        </div>
        <label>Farve<input id="color" type="text" placeholder="#2196f3" /></label>
        <div class="checks">
          <label class="check"><input id="show_stats" type="checkbox" /> Vis nøgletal</label>
          <label class="check"><input id="show_extremas" type="checkbox" /> Vis maks-label</label>
        </div>
      </div>
    `;
    this._syncValues();
    const bindText = (id, num = false) => {
      const el = this.shadowRoot.getElementById(id);
      el.addEventListener("change", () => {
        this._emit({ [id]: num ? Number(el.value) : el.value });
      });
    };
    bindText("entity");
    bindText("title");
    bindText("days", true);
    bindText("decimals", true);
    bindText("aggregate");
    bindText("chart_type");
    bindText("unit");
    bindText("y_axis_title");
    bindText("color");
    this.shadowRoot.getElementById("show_stats").addEventListener("change", (e) => {
      this._emit({ show_stats: e.target.checked });
    });
    this.shadowRoot.getElementById("show_extremas").addEventListener("change", (e) => {
      this._emit({ show_extremas: e.target.checked });
    });
  }
}

if (!customElements.get(CARD_TAG)) {
  customElements.define(CARD_TAG, HaHistoryChartCard);
}
if (!customElements.get(EDITOR_TAG)) {
  customElements.define(EDITOR_TAG, HaHistoryChartCardEditor);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "HA History Chart Card",
    description: `Daglig historik- og forbrugsgraf uden eksterne afhængigheder (v${VERSION}).`,
    preview: false,
  });
}
