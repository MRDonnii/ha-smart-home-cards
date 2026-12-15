// V2 Interactive Electricity Price & EV Charge Plan module
// Aggregates quarter-hourly/hourly prices into crisp 24h day bars (Today / Tomorrow),
// renders animated rising lightning bolts over EV charge hours, gentle bubbles over cheap
// hours, power-save bands at the bottom, and supports both hover and touch inspection.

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
const fmtKr = (n) =>
  Number.isFinite(n) ? n.toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—";

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function extractHourlyPrices(hass, cfg, now = new Date()) {
  const currentId = cfg?.classic?.stromligning_current || cfg?.current_entity || "";
  const tomorrowId = cfg?.classic?.stromligning_tomorrow || cfg?.tomorrow_entity || "";
  const forecastId = cfg?.classic?.stromligning_forecast || cfg?.forecast_entity || "";
  const edsId = cfg?.classic?.energidataservice || cfg?.eds_entity || "";
  const rawList = [];

  // Strømligning splits prices across three entities:
  //   current_price_vat -> today's prices (attributes.prices)
  //   tomorrow_available_vat -> tomorrow's prices (attributes.prices)
  //   forecasts_vat -> future forecast days (attributes.prices)
  // Combine all available Strømligning price arrays without duplicating timestamps.
  const seenStarts = new Set();
  for (const eid of [currentId, tomorrowId, forecastId]) {
    const arr = eid ? hass?.states?.[eid]?.attributes?.prices : null;
    if (!Array.isArray(arr) || !arr.length) continue;
    for (const row of arr) {
      const start = new Date(row.start);
      const price = Number(row.price);
      if (!Number.isNaN(start.getTime()) && Number.isFinite(price)) {
        const key = start.getTime();
        if (!seenStarts.has(key)) {
          seenStarts.add(key);
          rawList.push({ start, price });
        }
      }
    }
  }

  // Fallback to Energi Data Service (raw_today / raw_tomorrow) if no Strømligning prices for today
  const todayRef = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const hasToday = rawList.some((r) => sameDay(r.start, todayRef));
  if (!hasToday && edsId && hass?.states?.[edsId]?.attributes) {
    const a = hass.states[edsId].attributes;
    for (const arr of [a.raw_today, a.raw_tomorrow]) {
      if (!Array.isArray(arr)) continue;
      for (const row of arr) {
        const start = new Date(row.hour || row.start);
        const price = Number(row.price);
        if (!Number.isNaN(start.getTime()) && Number.isFinite(price)) {
          const key = start.getTime();
          if (!seenStarts.has(key)) {
            seenStarts.add(key);
            rawList.push({ start, price });
          }
        }
      }
    }
  }

  // Group into exact hourly buckets keyed by YYYY-MM-DD-HH
  const buckets = new Map();
  for (const item of rawList) {
    const d = item.start;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}`;
    let b = buckets.get(key);
    if (!b) {
      b = {
        key,
        date: new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), 0, 0, 0),
        hour: d.getHours(),
        sum: 0,
        n: 0,
      };
      buckets.set(key, b);
    }
    b.sum += item.price;
    b.n += 1;
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const todayHours = [];
  const tomorrowHours = [];

  for (const b of buckets.values()) {
    const row = {
      key: b.key,
      date: b.date,
      hour: b.hour,
      price: b.sum / b.n,
      startMs: b.date.getTime(),
      endMs: b.date.getTime() + 3600000,
    };
    if (sameDay(b.date, today)) todayHours.push(row);
    else if (sameDay(b.date, tomorrow)) tomorrowHours.push(row);
  }

  todayHours.sort((a, b) => a.hour - b.hour);
  tomorrowHours.sort((a, b) => a.hour - b.hour);
  return { today: todayHours, tomorrow: tomorrowHours };
}

function getThresholds(hass, cfg) {
  const lv = cfg?.levels || {};
  const cheap = num(hass, lv.cheap);
  const dear = num(hass, lv.dear);
  const veryDear = num(hass, lv.very_dear);
  const extreme = num(hass, lv.extreme);
  return {
    cheap: Number.isFinite(cheap) ? cheap : 1.2,
    dear: Number.isFinite(dear) ? dear : 2.5,
    veryDear: Number.isFinite(veryDear) ? veryDear : 3.5,
    extreme: Number.isFinite(extreme) ? extreme : 4.5,
  };
}

function priceLevel(p, th) {
  if (!Number.isFinite(p)) return { key: "normal", label: "Normal", color: "#38bdf8" };
  if (p <= th.cheap) return { key: "cheap", label: "Billig", color: "#22c55e" };
  if (p >= th.extreme) return { key: "extreme", label: "Ekstremt dyr", color: "#f43f5e" };
  if (p >= th.veryDear) return { key: "very-dear", label: "Meget dyr", color: "#ef4444" };
  if (p >= th.dear) return { key: "dear", label: "Dyr", color: "#f59e0b" };
  return { key: "normal", label: "Normal", color: "#38bdf8" };
}

function overlapsRange(startMs, endMs, blocks) {
  for (const b of blocks || []) {
    const bs = new Date(b.start).getTime();
    const be = new Date(b.end).getTime();
    if (Number.isFinite(bs) && Number.isFinite(be) && bs < endMs && be > startMs) return true;
  }
  return false;
}

export class EnergyPriceV2Controller {
  constructor(rootEl, config, onNavigate) {
    this.root = rootEl;
    this.cfg = config || {};
    this.onNavigate = onNavigate;
    this.day = "today"; // today | tomorrow
    this.selectedIdx = null;
    this.lastRows = [];
    this.built = false;
    this.hass = null;
  }

  mount() {
    if (this.built) return;
    this.built = true;
    this.root.innerHTML = `
      <div class="ep-v2">
        <div class="ep-head">
          <div class="ep-now-block" data-ep-nav="1">
            <div class="ep-now-row">
              <span class="ep-now-val">—</span>
              <span class="ep-now-unit">kr/kWh</span>
              <span class="ep-lvl-pill">Normal</span>
            </div>
            <div class="ep-sub-line">Henter elpriser…</div>
          </div>
          <div class="ep-day-tabs">
            <button class="ep-tab active" type="button" data-day="today">I dag</button>
            <button class="ep-tab" type="button" data-day="tomorrow" hidden>I morgen</button>
          </div>
        </div>

        <div class="ep-chips">
          <div class="ep-chip ep-cheap-chip" hidden>
            <ha-icon icon="mdi:trending-down"></ha-icon>
            <span></span>
          </div>
          <div class="ep-chip ep-ev-chip" hidden>
            <ha-icon icon="mdi:lightning-bolt"></ha-icon>
            <span></span>
          </div>
        </div>

        <div class="ep-inspect" hidden></div>

        <div class="ep-chart-wrap">
          <div class="ep-bars"></div>
          <div class="ep-axis"></div>
        </div>
      </div>
    `;

    this.root.addEventListener("click", (e) => {
      const tab = e.target.closest(".ep-tab");
      if (tab) {
        this.day = tab.dataset.day;
        this.selectedIdx = null;
        if (this.hass) this.update(this.hass);
        return;
      }
      const bar = e.target.closest(".ep-bar-col");
      if (bar) {
        const idx = Number(bar.dataset.idx);
        this.selectedIdx = this.selectedIdx === idx ? null : idx;
        this._updateInspector();
        return;
      }
      if (e.target.closest("[data-ep-nav]")) {
        this.onNavigate?.("/energi-overblik/pris-eksempler");
      }
    });

    this.root.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const bar = e.target.closest(".ep-bar-col");
      if (!bar) return;
      const idx = Number(bar.dataset.idx);
      if (idx !== this.selectedIdx) {
        this.selectedIdx = idx;
        this._updateInspector();
      }
    });
    this.root.addEventListener("pointerleave", () => {
      if (this.selectedIdx !== null) {
        this.selectedIdx = null;
        this._updateInspector();
      }
    });
  }

  _updateInspector() {
    const box = this.root.querySelector(".ep-inspect");
    if (!box) return;
    this.root.querySelectorAll(".ep-bar-col").forEach((el) => {
      el.classList.toggle("selected", Number(el.dataset.idx) === this.selectedIdx);
    });
    if (this.selectedIdx === null || !this.lastRows[this.selectedIdx]) {
      box.hidden = true;
      return;
    }
    const r = this.lastRows[this.selectedIdx];
    const hh = String(r.hour).padStart(2, "0");
    const tags = [r.level.label];
    if (r.isEv) tags.push("⚡ Ladeplan");
    if (r.isSave) tags.push("🍃 Sparetilstand");
    box.hidden = false;
    box.innerHTML = `<strong>Kl. ${hh}:00–${String((r.hour + 1) % 24).padStart(2, "0")}:00</strong> · <span style="color:${r.level.color};font-weight:800">${fmtKr(r.price)} kr</span> · <span>${tags.join(" · ")}</span>`;
  }

  update(hass) {
    this.hass = hass;
    if (!this.built) this.mount();
    const now = new Date();
    const th = getThresholds(hass, this.cfg);
    const curId = this.cfg?.classic?.stromligning_current || "sensor.stromligning_current_price_vat";
    const curPrice = num(hass, curId);
    const curLvl = priceLevel(curPrice, th);

    const { today, tomorrow } = extractHourlyPrices(hass, this.cfg, now);
    const hasTomorrow = tomorrow.length >= 12;
    const tomTab = this.root.querySelector('.ep-tab[data-day="tomorrow"]');
    if (tomTab) tomTab.hidden = !hasTomorrow;
    if (this.day === "tomorrow" && !hasTomorrow) this.day = "today";

    this.root.querySelectorAll(".ep-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.day === this.day);
    });

    // Current price header
    const nowVal = this.root.querySelector(".ep-now-val");
    if (nowVal) nowVal.textContent = fmtKr(curPrice);
    const lvlPill = this.root.querySelector(".ep-lvl-pill");
    if (lvlPill) {
      lvlPill.textContent = curLvl.label;
      lvlPill.style.setProperty("--ep-col", curLvl.color);
    }

    const activeList = this.day === "tomorrow" ? tomorrow : today;
    const minP = activeList.length ? Math.min(...activeList.map((r) => r.price)) : NaN;
    const maxP = activeList.length ? Math.max(...activeList.map((r) => r.price)) : NaN;
    const avgP = activeList.length ? activeList.reduce((s, r) => s + r.price, 0) / activeList.length : NaN;
    const subLine = this.root.querySelector(".ep-sub-line");
    if (subLine) {
      subLine.textContent = activeList.length
        ? `Min ${fmtKr(minP)} · Gns ${fmtKr(avgP)} · Maks ${fmtKr(maxP)} kr`
        : "Afventer timepriser";
    }

    // EV charge blocks + active charging
    const chCfg = this.cfg.charge || {};
    const planEnt = chCfg.plan ? hass?.states?.[chCfg.plan] : null;
    const evBlocks = Array.isArray(planEnt?.attributes?.blocks) ? planEnt.attributes.blocks : [];
    const evChargingNow = chCfg.charging && hass?.states?.[chCfg.charging]?.state === "on";

    // Power-save blocks
    const psPlan = hass?.states?.["sensor.sparetilstand_plan"]?.attributes?.blocks || [];

    // Next cheap period chip
    const allUpcoming = [...today, ...tomorrow].filter((r) => r.endMs > now.getTime());
    const cheapChip = this.root.querySelector(".ep-cheap-chip");
    if (cheapChip && allUpcoming.length) {
      const cheapRuns = [];
      let curRun = null;
      for (const r of allUpcoming) {
        if (r.price <= th.cheap) {
          if (!curRun) curRun = { start: r, end: r, sum: r.price, n: 1 };
          else {
            curRun.end = r;
            curRun.sum += r.price;
            curRun.n++;
          }
        } else if (curRun) {
          cheapRuns.push(curRun);
          curRun = null;
        }
      }
      if (curRun) cheapRuns.push(curRun);
      const best = cheapRuns[0] || (() => {
        const sorted = [...allUpcoming].sort((a, b) => a.price - b.price);
        return sorted[0] ? { start: sorted[0], end: sorted[0], sum: sorted[0].price, n: 1 } : null;
      })();
      if (best) {
        cheapChip.hidden = false;
        const sh = String(best.start.hour).padStart(2, "0");
        const eh = String((best.end.hour + 1) % 24).padStart(2, "0");
        const avg = best.sum / best.n;
        cheapChip.querySelector("span").textContent = `Billigst kl. ${sh}–${eh} · ${fmtKr(avg)} kr`;
      } else {
        cheapChip.hidden = true;
      }
    }

    // EV Charge plan chip
    const evChip = this.root.querySelector(".ep-ev-chip");
    if (evChip) {
      const nextStart = planEnt?.attributes?.next_start || (valid(planEnt?.state) ? planEnt.state : "");
      const d = nextStart ? new Date(nextStart) : null;
      if (evChargingNow) {
        evChip.hidden = false;
        evChip.classList.add("charging");
        evChip.querySelector("span").textContent = `${chCfg.name || "Elbil"} lader nu`;
      } else if (d && !Number.isNaN(d.getTime()) && d.getTime() > now.getTime() - 3600e3) {
        evChip.hidden = false;
        evChip.classList.remove("charging");
        const hh = String(d.getHours()).padStart(2, "0");
        const mm = String(d.getMinutes()).padStart(2, "0");
        const kwh = Number(planEnt?.attributes?.planned_kwh);
        const cost = Number(planEnt?.attributes?.planned_cost);
        const extra = Number.isFinite(kwh) ? ` · ${kwh.toLocaleString("da-DK", { maximumFractionDigits: 1 })} kWh` : "";
        const costTxt = Number.isFinite(cost) ? ` (${Math.round(cost)} kr)` : "";
        evChip.querySelector("span").textContent = `Ladeplan kl. ${hh}:${mm}${extra}${costTxt}`;
      } else {
        evChip.hidden = true;
      }
    }

    // Render bars
    const barsEl = this.root.querySelector(".ep-bars");
    const axisEl = this.root.querySelector(".ep-axis");
    if (!barsEl || !axisEl) return;

    const scaleMax = Math.max(2.0, maxP * 1.12 || 3.0);
    const scaleMin = Math.min(0, minP || 0);
    const span = Math.max(0.5, scaleMax - scaleMin);

    const rows = activeList.map((r) => {
      const isNow = sameDay(r.date, now) && r.hour === now.getHours();
      const isPast = r.endMs <= now.getTime();
      const isEv = (isNow && evChargingNow) || overlapsRange(r.startMs, r.endMs, evBlocks);
      const isSave = overlapsRange(r.startMs, r.endMs, psPlan);
      const level = priceLevel(r.price, th);
      const hPct = Math.max(10, Math.min(100, Math.round(((r.price - scaleMin) / span) * 100)));
      return { ...r, isNow, isPast, isEv, isSave, level, hPct };
    });
    this.lastRows = rows;

    const barsHtml = rows
      .map((r, idx) => {
        const bolts = r.isEv
          ? `<span class="ep-bolts" aria-hidden="true"><i class="b1">⚡</i><i class="b2">⚡</i></span>`
          : r.level.key === "cheap" && !r.isPast
            ? `<span class="ep-bubbles" aria-hidden="true"><i class="u1"></i><i class="u2"></i></span>`
            : "";
        return `
          <div class="ep-bar-col${r.isNow ? " is-now" : ""}${r.isPast ? " is-past" : ""}${r.isEv ? " is-ev" : ""}${r.isSave ? " is-save" : ""}" data-idx="${idx}" title="Kl. ${String(r.hour).padStart(2, "0")}:00 · ${fmtKr(r.price)} kr">
            <div class="ep-bar-track">
              ${bolts}
              <div class="ep-bar-fill" style="height:${r.hPct}%;--bar-col:${r.level.color}">
                ${r.isNow ? `<span class="ep-now-dot"></span>` : ""}
              </div>
            </div>
            <span class="ep-save-band"></span>
          </div>`;
      })
      .join("");

    if (barsEl.dataset.sig !== barsHtml) {
      barsEl.dataset.sig = barsHtml;
      barsEl.innerHTML = barsHtml;
    }

    const axisHtml = [0, 6, 12, 18, 23]
      .map((h) => `<span>${String(h).padStart(2, "0")}</span>`)
      .join("");
    if (axisEl.innerHTML !== axisHtml) axisEl.innerHTML = axisHtml;

    this._updateInspector();
  }
}
