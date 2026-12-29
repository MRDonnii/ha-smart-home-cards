// th-tesla-premium-card: the Tesla page as one premium surface (Claude AI, 2026-12-04).
//
// It is th-tesla-dashboard-card underneath: the same config, the same controls, the same EV Ledger logic and service
// calls. Only the surface is new. After the dashboard card has built its DOM, this card moves its parts into one glass
// surface: one hero picture of the car (the plugged-in photo with the animated cable, or the parked photo), the battery
// ring and the car controls around it, and below it calm, folding sections that open on their own when they matter
// (charging while plugged in, the map while away, tyre pressure on a warning, ...) and stay a single line otherwise.
import "../th-tesla-dashboard-card/th-tesla-dashboard-card.js";
import { growBars } from "../../shared/entry-anim.js";
import { overlay, mountTick } from "../shared/price-plan.js";
import { crReportId, crModel, crHtml, crDetailHtml } from "./charge-report.js";
import { evIsV2 } from "../../shared/ev-words.js";

const TPV_TAG = "th-tesla-premium-card";
const TPV_VERSION = "0.1.1";
const TPV_BASE_TAG = "th-tesla-dashboard-card";
// Numbers that count up from zero when the page is entered and glide to new values afterwards (like th-energy-card).
const TPV_COUNT_REFS = new Set(["soc", "range", "power", "rate", "chargeSoc", "odometer", "inside", "outside", "month", "totalDist", "tripCount",
  "costKm", "effScore", "monthly", "chargeCount", "lcKwh", "lcPrice", "scCost", "costYear", "tFLV", "tFRV", "tRLV", "tRRV"]);
const TPV_ENTER_MS = 2600;
const tpvCalm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const TPV_TYRE_MONTHS = new Set([3, 4, 10, 11]);
const TPV_AWAY_CHARGE_DAYS = 3;

const tpvEsc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const tpvIcon = (icon, cls = "") => `<ha-icon icon="${icon}"${cls ? ` class="${cls}"` : ""}></ha-icon>`;
const tpvOn = (value) => value != null && value !== false && value !== "false" && value !== 0 && value !== "";

/** "1.234,5 km" -> { n: 1234.5, digits: 1, pre: "", post: " km" }; null when the text holds no plain Danish number. */
function tpvParse(text) {
  const match = /^(-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:,\d+)?)(\D*)$/.exec(String(text ?? "").trim());
  if (!match) return null;
  const n = Number(match[1].replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return { n, digits: (match[1].split(",")[1] || "").length, post: match[2] };
}

function tpvFormat(n, digits) {
  return new Intl.NumberFormat("da-DK", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

/**
 * What waiting for the plan saves, or what charging now costs extra (Claude AI, 2026-12-04).
 * EV Ledger's own price of "now" (planned cost's alternatives) is used when it is there; otherwise the needed energy times
 * the prices from now over as long as the plan charges. Returns null under minSaving kr. or without enough data.
 */
function tpvSaving({ plan = {}, plannedCost, plannedEnergy, mode, nowMs = Date.now(), minSaving = 2 } = {}) {
  const num = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const blocks = (Array.isArray(plan.blocks) ? plan.blocks : []).map((b) => ({ s: Date.parse(b.start), e: Date.parse(b.end), kwh: num(b.kwh), cost: num(b.cost) }))
    .filter((b) => Number.isFinite(b.s) && Number.isFinite(b.e) && b.e > b.s);
  const prices = (Array.isArray(plan.prices) ? plan.prices : []).map((x) => ({ t: Date.parse(x.t ?? x.start), p: num(x.p ?? x.price) }))
    .filter((x) => Number.isFinite(x.t) && x.p != null).sort((a, b) => a.t - b.t);
  const slotMs = (num(plan.slot_minutes) || 15) * 60000;
  const alt = plan.alternatives || {};
  const need = num(plannedEnergy) ?? (blocks.length && blocks.every((b) => b.kwh != null) ? blocks.reduce((a, b) => a + b.kwh, 0) : null);
  const avg = (from, ms) => {
    const list = prices.filter((x) => x.t + slotMs > from && x.t < from + ms);
    return list.length ? list.reduce((a, x) => a + x.p, 0) / list.length : null;
  };
  const charging = mode === "now";
  const planAlt = charging ? alt.smart || alt[plan.default_mode] : alt[mode];
  let planCost = num(planAlt?.cost) ?? (charging ? null : num(plannedCost));
  if (planCost == null && !charging && blocks.length && blocks.every((b) => b.cost != null)) planCost = blocks.reduce((a, b) => a + b.cost, 0);
  if (planCost == null && need != null && blocks.length) {
    const ms = blocks.reduce((a, b) => a + (b.e - b.s), 0);
    const parts = blocks.map((b) => [avg(b.s, b.e - b.s), b.e - b.s]).filter(([p]) => p != null);
    if (parts.length) planCost = need * parts.reduce((a, [p, w]) => a + p * w, 0) / ms;
  }
  let nowCost = num(alt.now?.cost);
  if (nowCost == null && need != null) {
    const ms = blocks.reduce((a, b) => a + (b.e - b.s), 0) || (need / 11) * 3600e3;
    const p = avg(nowMs, ms);
    if (p != null) nowCost = need * p;
  }
  const out = { more: null, wait: null };
  if (planCost != null && nowCost != null) {
    const diff = Math.round(nowCost - planCost);
    const start = blocks.map((b) => b.s).filter((s) => s > nowMs).sort((a, b) => a - b)[0];
    if (diff >= minSaving) out.more = { amount: diff, charging, at: charging ? null : start ?? null };
  }
  // EV Ledger's own offer: wait with the part above the price limit for a cheaper day.
  const limitSaving = Math.round(num(plan.limit_saving) ?? 0);
  if (plan.limit_wait === false && limitSaving >= minSaving) {
    const cheaper = Array.isArray(plan.limit_cheaper) ? plan.limit_cheaper[0] : null;
    out.wait = { amount: limitSaving, at: cheaper ? Date.parse(cheaper.start) : null };
  }
  return out.more || out.wait ? out : null;
}

/** "01:45 · 1,23 kr/kWh · lader" -> 1.23 (the price inside a bar's title). */
function tpvBarPrice(title) {
  const m = /·\s*(-?[\d.]*\d(?:,\d+)?)\s*kr\/kWh/.exec(String(title || ""));
  return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : null;
}

/** Hour ticks between t0 and t1 (ms): at most about `max` labels, on whole hours, every 1/2/3/4/6 hours. */
function tpvHourTicks(t0, t1, max = 7) {
  const span = (t1 - t0) / 3600e3;
  if (!(span > 0)) return [];
  const step = [1, 2, 3, 4, 6, 12].find((s) => span / s <= max) || 24;
  const out = [];
  const d = new Date(t0); d.setMinutes(0, 0, 0);
  for (let t = d.getTime() + 3600e3; t < t1; t += 3600e3) {
    const h = new Date(t).getHours();
    if (h % step) continue;
    const left = ((t - t0) / (t1 - t0)) * 100;
    if (left > 6 && left < 96) out.push({ left, h });
  }
  return out;
}

/** A phone's notify service as a short name: "notify.mobile_app_pixel_8" -> "Pixel 8". */
function tpvPhoneName(id) {
  const s = String(id || "").replace(/^notify\./, "").replace(/^mobile_app_/, "").replace(/_/g, " ").trim();
  const t = s.replace(/\biphone\b/gi, "iPhone").replace(/\bipad\b/gi, "iPad");
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

/** The folding sections below the hero: key, icon and title. */
const TPV_FOLDS = [
  ["commute", "mdi:map-marker-path", "Pendling & ladeplan"],
  ["charge", "mdi:ev-station", "Opladning"],
  ["climate", "mdi:fan", "Klima"],
  ["map", "mdi:map-marker-radius-outline", "Placering"],
  ["tpms", "mdi:car-tire-alert", "Dæktryk"],
  ["tyres", "mdi:tire", "Hjul & dækforbrug"],
  ["history", "mdi:chart-timeline-variant", "Kørsel og økonomi"],
];

const TPV_STYLES = `
.wrap .pv-onebar .sc-modes [data-scmode="smart"],.wrap .pv-onebar .sc-modes [data-scmode="now"],.wrap .pv-onebar .sc-modes [data-scmode="off"],.wrap .pv-onebar .monta .acts{display:none}
.wrap .pv-onebar .sc-modes::before{content:"Andre valg";grid-column:1/-1;flex-basis:100%;font-size:12px;opacity:.7;text-align:left}
/* ---------- one surface ---------- */
.wrap .pv-dash{display:block;position:relative;isolation:isolate;max-width:1220px;margin-left:auto;margin-right:auto;padding:18px 24px 12px;border-radius:22px;overflow:hidden;
  --pv-glass:linear-gradient(155deg,rgba(16,26,48,.94),rgba(9,15,29,.97));--pv-hair:rgba(148,163,184,.14);
  --pv-glow:rgba(56,189,248,.16);
  background:var(--pv-glass);
  border:1px solid rgba(148,163,184,.18);
  box-shadow:0 22px 54px rgba(0,0,0,.55);
  -webkit-backdrop-filter:blur(26px) saturate(1.4);backdrop-filter:blur(26px) saturate(1.4);
  margin-top:3px;font-variant-numeric:tabular-nums}
.wrap.dark .pv-dash{border-color:rgba(148,163,184,.18);box-shadow:0 22px 54px rgba(0,0,0,.55)}
.pv-dash[data-pv=charging]{--pv-glow:rgba(34,197,94,.22);border-color:rgba(74,222,128,.36)}
.pv-dash[data-pv=away]{--pv-glow:rgba(245,158,11,.18)}
.pv-dash[data-pv=idle]{--pv-glow:rgba(56,189,248,.12)}
.pv-aura{position:absolute;z-index:-1;left:50%;top:40px;width:min(1100px,120%);height:520px;transform:translateX(-50%);pointer-events:none;
  background:radial-gradient(50% 46% at 50% 56%,var(--pv-glow),transparent 72%);transition:background .9s ease;animation:pvBreath 7s ease-in-out infinite}
.pv-dash[data-pv=charging] .pv-aura{animation-duration:3.2s}
@keyframes pvBreath{0%,100%{opacity:.75}50%{opacity:1}}
/* every panel of the dashboard card becomes plain typography on the surface */
.pv-dash .panel{grid-area:auto;grid-column:auto;grid-row:auto;min-height:0;background:none;border:0;border-radius:0;box-shadow:none;padding:0;overflow:visible}
.pv-dash .box,.pv-dash .stat,.pv-dash .kpi,.pv-dash .cell,.pv-dash .lc,.pv-dash .tire{background:none;border-color:transparent;box-shadow:none}
.pv-dash .ph{margin-bottom:12px}
.pv-dash .ph-i{display:none}
.pv-dash .ph h3{font-size:12px;font-weight:650;letter-spacing:.14em;text-transform:uppercase;color:var(--tdc-muted)}
.pv-dash .ph h3 .light{display:none}
.pv-dash .ph p{font-size:14px}
.pv-dash .icon-btn,.pv-dash .range-sel{border-radius:999px}
/* ---------- hero ---------- */
.wrap .pv-dash .hero{display:grid;grid-template-columns:minmax(230px,1fr) minmax(0,2.05fr) minmax(265px,auto);
  grid-template-areas:"left car right" "qc qc qc";grid-template-rows:auto auto;align-items:center;column-gap:24px;row-gap:10px;
  padding:0 0 6px;background:none;overflow:visible}
.pv-left-col{grid-area:left;display:flex;flex-direction:column;gap:14px;align-self:center}
.pv-right-col{grid-area:right;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;align-self:center}
.pv-epills{display:none!important}
.pv-dash .hero-info{align-self:start}
.pv-dash .name{font-size:28px;font-weight:700;letter-spacing:-.02em;line-height:1.1;white-space:nowrap}
.pv-dash .hero-title{display:flex;align-items:center;flex-wrap:nowrap;gap:10px}
.pv-dash .pill{font-size:12px;font-weight:700;padding:3px 10px;white-space:nowrap}
.pv-dash .model{font-size:13px;letter-spacing:.01em;margin-top:4px;color:#94a3b8}
.pv-dash .updated{margin-top:4px;font-size:12px;display:flex;gap:6px;color:#64748b}
.pv-dash .hero-car{grid-area:car;position:relative;height:256px;padding:0;align-items:center;transform:translateX(clamp(0px,5.8vw,72px))}
.pv-dash .hero-car[data-flow]{height:256px}
.pv-dash .hero-car>img{max-height:100%}
.pv-dash .hero-car:has(.charge-art:not([hidden]))>img{display:none}
.pv-dash .hero-car .charge-art{position:absolute;inset:0;margin:0;min-height:0;transition:bottom .35s ease}
.pv-dash .hero-car[data-flow] .charge-art{bottom:0}
.pv-dash .hero-car .charge-art img{width:100%;height:100%;filter:drop-shadow(0 26px 22px rgba(0,0,0,.28))}
.pv-dash .hero-car::after{content:"";position:absolute;left:14%;right:14%;bottom:4%;height:18px;border-radius:50%;
  background:radial-gradient(closest-side,rgba(0,0,0,.28),transparent);z-index:-1}
.pv-dash .hero[data-plugin] .charge-art img{animation:pvPlugIn 1.4s cubic-bezier(.2,.8,.2,1)}
.pv-dash .hero[data-plugin] .cable .cable-base{animation:pvCableDraw 1.4s ease-out}
@keyframes pvPlugIn{0%{opacity:.4;transform:translateY(8px) scale(.985)}100%{opacity:1;transform:none}}
@keyframes pvCableDraw{0%{stroke-dasharray:0 2000px}100%{stroke-dasharray:2000px 0}}
.pv-dash .ring-wrap{align-self:center;justify-self:center;--ring:168px}
.pv-dash .ring circle{stroke-width:5}
.pv-dash .ring-track{stroke:color-mix(in srgb,var(--tdc-text) 9%,transparent)}
.pv-dash .hero[data-charging] .ring-fill{filter:drop-shadow(0 0 8px color-mix(in srgb,var(--tone) 70%,transparent));animation:pvRingGlow 2.6s ease-in-out infinite}
@keyframes pvRingGlow{0%,100%{opacity:1}50%{opacity:.72}}
.pv-dash .soc b{font-weight:250;letter-spacing:-.04em}
/* Estimated level: one "anslået" tag under the figure (no "ca.", no dashed ring: the ring always fills to the value). */
.pv-dash .soc-ca{display:none}
.pv-dash .ring-t{padding:0 14%;box-sizing:border-box}
.pv-dash .ring-t>*{max-width:100%;white-space:nowrap}
.pv-dash .hero-stats{align-self:stretch;display:grid;grid-template-columns:1fr;gap:0;margin:0}
.pv-dash .stat{padding:7px 0;border-radius:0;border:0;border-top:1px solid var(--pv-hair)}
.pv-dash .stat:first-child{border-top:0}
.pv-dash .stat ha-icon{--mdc-icon-size:18px;opacity:.7}
.pv-dash .stat-t{display:flex;flex-direction:row-reverse;justify-content:space-between;align-items:baseline;gap:12px;width:100%}
.pv-dash .stat b{font-size:16px;font-weight:550}
.pv-dash .stat small{font-size:13px}
.wrap .pv-dash .qc{grid-area:qc;justify-self:center;margin:8px 0 0;padding:6px;background:color-mix(in srgb,var(--tdc-panel) 60%,transparent);
  box-shadow:0 10px 30px -14px rgba(15,23,42,.35)}
.pv-dash .qc-b{height:42px;min-width:42px;background:transparent}
.pv-dash .qc-b:hover{background:var(--tdc-hover)}
/* the status line under the hero: manual hold and what is wrong, only when there is something to say */
.pv-notes{display:grid;gap:8px;margin:2px 0 14px}
.pv-hero-flow{align-self:center;width:100%;pointer-events:none;z-index:4;overflow:visible}
.pv-hf-stage{position:relative;width:100%;height:100%}
.pv-hf-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.pv-hf-dock{position:relative;display:flex;align-items:center;justify-content:center;gap:0;width:100%;padding:0;box-sizing:border-box;flex-wrap:nowrap}
.pv-hf-node{position:relative;display:inline-flex;align-items:center;gap:7px;padding:5px 10px 5px 7px;border-radius:12px;background:linear-gradient(145deg,rgba(15,23,42,.9),rgba(9,15,29,.94));border:1px solid rgba(148,163,184,.24);color:#e2e8f0;font-size:11px;backdrop-filter:blur(12px);box-shadow:0 6px 18px rgba(0,0,0,.38);white-space:nowrap;transition:border-color .25s,box-shadow .25s,background .25s}
.pv-hf-node.wallbox{border-color:rgba(56,189,248,.45)}
.pv-hf-node.wallbox.charging{border-color:rgba(74,222,128,.85);background:linear-gradient(145deg,rgba(14,48,34,.94),rgba(8,24,20,.96));box-shadow:0 0 24px rgba(74,222,128,.3),0 10px 24px rgba(0,0,0,.44)}
.pv-hf-node.wallbox.solar{border-color:rgba(250,204,21,.88);background:linear-gradient(145deg,rgba(52,40,10,.94),rgba(24,18,6,.96));box-shadow:0 0 24px rgba(250,204,21,.3),0 10px 24px rgba(0,0,0,.44)}
.pv-hf-node.grid.active{border-color:rgba(74,222,128,.82);background:linear-gradient(145deg,rgba(14,48,34,.94),rgba(8,24,20,.96));box-shadow:0 0 22px rgba(74,222,128,.28)}
.pv-hf-node.solar.active{border-color:rgba(250,204,21,.86);background:linear-gradient(145deg,rgba(52,40,10,.94),rgba(24,18,6,.96));box-shadow:0 0 22px rgba(250,204,21,.3)}
.pv-hf-node.battery.active{border-color:rgba(56,189,248,.86);background:linear-gradient(145deg,rgba(12,42,62,.94),rgba(8,22,36,.96));box-shadow:0 0 22px rgba(56,189,248,.3)}
.pv-hf-ico{width:30px;height:34px;flex:none;display:grid;place-items:center}
.pv-hf-txt{display:flex;flex-direction:column;gap:2px;line-height:1.15}
.pv-hf-node b{display:block;font-size:12px;font-weight:700;color:#f8fafc}
.pv-hf-node small{display:block;font-size:10.5px;color:#94a3b8;font-weight:600}
.pv-hf-node.active small,.pv-hf-node.charging small{color:#bbf7d0}
.pv-hf-node.solar.active small{color:#fef08a}
.pv-hf-node.battery.active small{color:#bae6fd}
.pv-hf-wire{position:relative;width:24px;height:3px;border-radius:3px;background:rgba(148,163,184,.26);overflow:visible;flex:0 0 auto;margin:0 4px}
.pv-hf-wire.on{background:color-mix(in srgb,var(--wc,#4ade80) 35%,transparent);box-shadow:0 0 10px color-mix(in srgb,var(--wc,#4ade80) 65%,transparent)}
.pv-hf-wire.on::before{content:"";position:absolute;inset:0;border-radius:3px;background:linear-gradient(90deg,transparent 0%,var(--wc,#4ade80) 45%,#fff 55%,var(--wc,#4ade80) 65%,transparent 100%);background-size:200% 100%;animation:pvhf-pulse var(--wspd,1.15s) linear infinite}
.pv-hf-wire.rev.on::before{animation-name:pvhf-pulse-rev}
.pv-hf-wire.on::after{content:"";position:absolute;top:50%;left:0;width:7px;height:7px;border-radius:50%;background:#fff;box-shadow:0 0 8px var(--wc,#4ade80),0 0 14px var(--wc,#4ade80);transform:translateY(-50%);animation:pvhf-dot var(--wspd,1.15s) linear infinite}
.pv-hf-wire.rev.on::after{animation-name:pvhf-dot-rev}
.pv-hf-car-pill{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;background:rgba(15,23,42,.82);border:1px solid rgba(74,222,128,.45);color:#bbf7d0;font-size:10.5px;font-weight:700;letter-spacing:.02em;box-shadow:0 0 14px rgba(74,222,128,.2)}
.pv-hf-car-pill.idle{border-color:rgba(148,163,184,.28);color:#94a3b8;box-shadow:none}
@keyframes pvhf-pulse{0%{background-position:200% 0}100%{background-position:-200% 0}}
@keyframes pvhf-pulse-rev{0%{background-position:-200% 0}100%{background-position:200% 0}}
@keyframes pvhf-dot{0%{left:-4px;opacity:0}15%{opacity:1}85%{opacity:1}100%{left:calc(100% - 3px);opacity:0}}
@keyframes pvhf-dot-rev{0%{left:calc(100% - 3px);opacity:0}15%{opacity:1}85%{opacity:1}100%{left:-4px;opacity:0}}
@keyframes pvLedPulse{0%,100%{opacity:1}50%{opacity:.38}}
@keyframes pvGridGlow{0%,100%{opacity:.16;transform:scale(1)}50%{opacity:.42;transform:scale(1.12)}}
.pv-wb-led.pulse{animation:pvLedPulse 1.25s ease-in-out infinite}
.pv-grid-aura{transform-origin:center;animation:pvGridGlow 1.6s ease-in-out infinite}
@media (max-width:720px){
  .pv-dash .hero-car[data-flow]{height:210px}
  .pv-dash .hero-car[data-flow] .charge-art{bottom:0}
  .pv-hero-flow{height:auto}
  .pv-hf-node{padding:5px 8px 5px 6px;gap:6px;border-radius:11px}
  .pv-hf-ico{width:22px;height:24px}
  .pv-hf-wire{width:20px;margin:0 2px}
  .pv-hf-node b{font-size:10.5px}
  .pv-hf-node small{font-size:9.5px}
}
.pv-notes:empty{display:none}
.pv-note{display:flex;align-items:center;gap:12px;width:100%;padding:10px 14px;border-radius:14px;font-size:14px;text-align:left;
  background:color-mix(in srgb,var(--tone,var(--tdc-orange)) 11%,transparent);color:var(--tdc-text)}
.pv-note ha-icon{color:var(--tone,var(--tdc-orange));--mdc-icon-size:20px}
.pv-note b{font-weight:650}
.pv-note small{margin-left:auto;color:var(--tdc-muted);white-space:nowrap}
.pv-note[data-tone=info]{--tone:var(--tdc-blue)}
/* ---------- folding sections ---------- */
.pv-fold{border-top:1px solid var(--pv-hair)}
.pv-fh{display:flex;align-items:center;gap:14px;width:100%;padding:15px 4px;border-radius:12px;min-height:56px}
.pv-fh:hover{background:var(--tdc-hover)}
.pv-fh>ha-icon{--mdc-icon-size:21px;color:var(--tdc-muted)}
.pv-ft{display:flex;align-items:baseline;gap:12px;min-width:0;flex:1}
.pv-ft b{font-size:12px;font-weight:650;letter-spacing:.14em;text-transform:uppercase;color:var(--tdc-muted);white-space:nowrap}
.pv-ft small{font-size:15px;color:var(--tdc-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.pv-chev{flex:none;width:9px;height:9px;margin-right:6px;border-right:1.6px solid var(--tdc-muted);border-bottom:1.6px solid var(--tdc-muted);transform:rotate(45deg);transition:transform .3s ease}
.pv-fold[data-open] .pv-chev{transform:rotate(225deg)}
.pv-fold[data-open] .pv-ft small{color:var(--tdc-muted)}
.pv-fb{display:grid;grid-template-rows:0fr;transition:grid-template-rows .42s cubic-bezier(.2,.8,.2,1)}
.pv-fold[data-open] .pv-fb{grid-template-rows:1fr}
.pv-fi{min-height:0;overflow:hidden}
.pv-fold[data-open] .pv-fi{overflow:visible;animation:pvFade .5s ease}
.pv-fold:not([data-open]) .pv-fi{visibility:hidden}
@keyframes pvFade{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.pv-pad{padding:4px 4px 22px}
.pv-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:0 40px}
.pv-two>.panel+.panel{border-left:1px solid var(--pv-hair);padding-left:40px}
/* charging: figures instead of tiles, the photo moved up into the hero */
.pv-dash .charge .soc-row b{font-size:30px;font-weight:300}
.pv-dash .bar{height:6px}
.pv-dash .kpis{border:0;margin-top:6px}
.pv-dash .kpi{padding:12px 14px 12px 0}
.pv-dash .kpi+.kpi{padding-left:14px;border-left:1px solid var(--pv-hair)}
.pv-dash .kpi .tile-i{display:none}
.pv-dash .kpi b{font-size:22px;font-weight:350}
.pv-dash .kpi small{font-size:12px}
.pv-dash .monta,.pv-dash .ptl{border:0;border-top:1px solid var(--pv-hair);border-radius:0;padding-left:0;padding-right:0}
.pv-dash .plan-top{border:0;border-top:1px solid var(--pv-hair);border-bottom:1px solid var(--pv-hair);border-radius:0}
.pv-dash .plan-top .cell ha-icon{display:none}
.pv-dash .plan-top .cell b{font-size:20px;font-weight:350}
.pv-dash .sc-trip{background:none;border:0;border-top:1px solid var(--pv-hair);border-radius:0}
.pv-dash .sc-trip-h{padding-left:0;padding-right:0}
.pv-dash .cmp-i{border-color:var(--pv-hair);background:none}
.pv-dash .cmp-i[aria-checked=true]{background:color-mix(in srgb,var(--tdc-blue) 9%,transparent)}
.pv-dash .monta{background:none!important;box-shadow:none!important;border:0!important;border-top:1px solid var(--pv-hair)!important;border-radius:0!important;margin-top:10px}
.pv-dash .charge .ph h3,.pv-dash .charge .badge{display:none}
.pv-dash .tile-i,.pv-dash .lc-i,.pv-dash .stat>ha-icon,.pv-dash .cell>ha-icon,.pv-dash .tire>ha-icon{display:none!important}
.pv-dash .cell em,.pv-dash .tire em,.pv-dash .cell small,.pv-dash .tire small,.pv-dash .kpi small,.pv-dash .lc small{padding-right:0}
.pv-save{display:flex;align-items:flex-start;gap:10px;margin:10px 0 2px;font-size:14px;line-height:1.4;color:var(--tdc-text)}
.pv-save ha-icon{--mdc-icon-size:18px;color:var(--tdc-green);margin-top:1px}
.pv-save[data-tone=warn] ha-icon{color:var(--tdc-orange)}
.pv-save b{font-weight:650}
/* climate */
.pv-cl{display:grid;grid-template-columns:auto auto minmax(0,1fr);align-items:center;gap:14px 30px}
.pv-cl-t{display:grid;gap:2px}
.pv-cl-t small{font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--tdc-muted)}
.pv-cl-t b{font-size:30px;font-weight:300}
.pv-cl-step{display:inline-flex;align-items:center;gap:6px}
.pv-cl-step button,.pv-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:42px;min-width:42px;padding:0 14px;border-radius:999px;
  border:1px solid var(--pv-hair);font-size:14px;font-weight:600;transition:background .2s ease,border-color .2s ease}
.pv-cl-step button{padding:0}
.pv-cl-step button:hover,.pv-btn:hover{background:var(--tdc-hover)}
.pv-btn[data-on]{border-color:color-mix(in srgb,var(--tdc-blue) 60%,transparent);background:color-mix(in srgb,var(--tdc-blue) 14%,transparent);color:var(--tdc-blue)}
.pv-btn ha-icon,.pv-cl-step ha-icon{--mdc-icon-size:19px;color:inherit}
.pv-cl-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
.pv-cl-line{grid-column:1/-1;font-size:14px;color:var(--tdc-muted)}
/* map, tyres */
.pv-dash .map>.map-body{flex:0 0 auto;height:420px;min-height:0;border-radius:20px;overflow:hidden}
.pv-dash .tpms-body{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:auto;gap:0}
.pv-dash .tpms .topcar{display:none}
.pv-dash .tire{grid-area:auto;display:grid;justify-items:start;align-content:start;gap:1px;padding:6px 16px;border-left:1px solid var(--pv-hair);border-radius:0;text-align:left;align-items:flex-start}
.pv-dash .tire:first-child{border-left:0;padding-left:0}
.pv-dash .tire>*{justify-self:start!important;margin-left:0!important;margin-right:0!important}
.pv-dash .tire{justify-content:start!important;justify-self:stretch!important;align-self:start!important;width:100%;margin:0!important}
.pv-dash .tire,.pv-dash .tire *{text-align:left!important;justify-items:start!important;align-items:flex-start!important}
/* the fold line already names these sections and says their state */
.pv-dash .tpms .ph-t,.pv-dash .map .ph-t{visibility:hidden}
.pv-dash .tire b{font-size:22px;font-weight:350}
.pv-dash .tyres{padding:0}
/* history: two calm columns, then the charts */
.pv-hist{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:26px 40px}
.pv-hist>.panel{min-width:0}
.pv-hist>.panel+.panel{border-left:1px solid var(--pv-hair);padding-left:40px}
.pv-hist>.daily,.pv-hist>.cost{border-top:1px solid var(--pv-hair);padding-top:22px}
.pv-hist>.daily{border-left:0!important;padding-left:0!important}
.pv-hist>.cost{grid-column:span 2}
.pv-dash .row{padding-left:0;padding-right:0;border-color:var(--pv-hair)}
.pv-dash .lc-grid{gap:0}
.pv-dash .lc{padding:10px 0;border-radius:0;border-top:1px solid var(--pv-hair)}
.pv-dash .lc-i{display:none}
.pv-dash .lc b{font-size:18px;font-weight:450}
.pv-dash .navlink{border-top:1px solid var(--pv-hair);border-radius:0;padding:16px 4px}
/* the confirm before leaving "Lad nu" */
.pv-dlg{border:0;padding:0;border-radius:22px;max-width:min(420px,calc(100vw - 32px));background:var(--tdc-dlg-bg,var(--tdc-panel));color:var(--tdc-text);box-shadow:0 30px 80px rgba(0,0,0,.45)}
.pv-dlg::backdrop{background:rgba(8,12,18,.45);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.pv-dlg-b{display:grid;gap:12px;padding:22px}
.pv-dlg-b h3{font-size:19px;font-weight:600}
.pv-dlg-b p{font-size:15px;color:var(--tdc-muted)}
.pv-dlg-a{display:flex;justify-content:flex-end;gap:8px;margin-top:6px}
.pv-btn.go{background:var(--tdc-blue);border-color:var(--tdc-blue);color:#fff}
/* ---------- page entry (each time the view is opened) ---------- */
.pv-dash[data-enter] .hero-car{animation:pvCarIn 1.1s cubic-bezier(.16,1,.3,1) both}
.pv-dash[data-enter] .ring-fill{animation:pvRingIn 1.4s cubic-bezier(.65,0,.35,1) both}
.pv-dash[data-enter] .hero-info,.pv-dash[data-enter] .hero-stats,.pv-dash[data-enter] .qc{animation:pvUp .8s cubic-bezier(.16,1,.3,1) both}
.pv-dash[data-enter] .hero-stats{animation-delay:.12s}.pv-dash[data-enter] .qc{animation-delay:.25s}
.pv-dash[data-enter] .pv-fold{animation:pvUp .7s cubic-bezier(.16,1,.3,1) both}
.pv-dash[data-enter] .pv-fold:nth-of-type(2){animation-delay:.08s}.pv-dash[data-enter] .pv-fold:nth-of-type(3){animation-delay:.14s}
.pv-dash[data-enter] .pv-fold:nth-of-type(4){animation-delay:.2s}.pv-dash[data-enter] .pv-fold:nth-of-type(5){animation-delay:.26s}
.pv-dash[data-enter] .pv-fold:nth-of-type(6){animation-delay:.32s}.pv-dash[data-enter] .pv-fold:nth-of-type(7){animation-delay:.38s}
.pv-dash[data-enter] .bar-fill{animation:pvGrowX 1.2s .2s cubic-bezier(.65,0,.35,1) both;transform-origin:left center}
.pv-dash[data-enter] .sc-chart svg rect,.pv-dash[data-enter] .cost-bar,.pv-dash[data-enter] .cost-before,.pv-dash[data-enter] .bars i{
  transform-box:fill-box;transform-origin:50% 100%;animation:pvGrow 1.1s cubic-bezier(.16,1,.3,1) both}
.pv-dash[data-enter] .sc-chart svg rect:nth-child(3n+1),.pv-dash[data-enter] .cost-m:nth-child(3n+1) .cost-bar{animation-delay:.08s}
.pv-dash[data-enter] .sc-chart svg rect:nth-child(3n+2),.pv-dash[data-enter] .cost-m:nth-child(3n+2) .cost-bar{animation-delay:.16s}
.pv-dash[data-enter] .ctl-tl{animation:pvUp .9s .3s both}
@keyframes pvCarIn{from{opacity:0;transform:translateY(18px) scale(.97);filter:blur(4px)}}
@keyframes pvRingIn{from{stroke-dasharray:0 100}}
@keyframes pvUp{from{opacity:0;transform:translateY(12px)}}
@keyframes pvGrow{from{transform:scaleY(0)}}
@keyframes pvGrowX{from{transform:scaleX(0)}}
/* ---------- Smart opladning: the price chart ---------- */
.pv-dash .sc-chart{height:150px;margin:30px 0 26px;overflow:visible}
.pv-dash .sc-chart>.pvc{position:absolute;inset:0}
.pvc-grid{position:absolute;left:0;right:0;height:0;border-top:1px dashed color-mix(in srgb,var(--tdc-text) 9%,transparent)}
.pvc-b{position:absolute;bottom:0;border-radius:7px 7px 3px 3px;min-height:4px;
  background:linear-gradient(180deg,color-mix(in srgb,var(--tdc-text) 22%,transparent),color-mix(in srgb,var(--tdc-text) 8%,transparent))}
.pvc-b.on{background:linear-gradient(180deg,color-mix(in srgb,var(--tdc-blue) 70%,#fff),var(--tdc-blue) 55%,color-mix(in srgb,var(--tdc-blue) 45%,transparent));
  box-shadow:0 8px 18px -8px color-mix(in srgb,var(--tdc-blue) 80%,transparent)}
.pvc-b.on.late{background:linear-gradient(180deg,color-mix(in srgb,var(--tdc-green) 65%,#fff),color-mix(in srgb,var(--tdc-green) 50%,transparent))}
.pvc-b.dear{box-shadow:inset 0 2px 0 color-mix(in srgb,var(--tdc-orange) 85%,transparent),0 8px 18px -8px color-mix(in srgb,var(--tdc-blue) 80%,transparent)}
.pvc-b.over{box-shadow:inset 0 2px 0 color-mix(in srgb,var(--tdc-orange) 55%,transparent)}
.pvc-b.est{opacity:.55}
.pvc-b em{position:absolute;bottom:calc(100% + 5px);left:50%;transform:translateX(-50%);font-style:normal;font-size:11.5px;font-weight:650;white-space:nowrap;color:var(--tdc-muted);padding:1px 7px;border-radius:999px;background:color-mix(in srgb,var(--primary-background-color,#fff) 88%,transparent);box-shadow:0 2px 8px -4px rgba(15,23,42,.35)}
.pvc-b em.lo{color:var(--tdc-green)}
.pvc-b em[data-edge=l]{left:0;transform:none}.pvc-b em[data-edge=r]{left:auto;right:0;transform:none}
.pvc-now{position:absolute;left:0;top:-8px;bottom:0;border-left:2px solid var(--tdc-text);opacity:.85}
.pvc-now::after{content:"";position:absolute;left:-6px;bottom:-5px;width:10px;height:10px;border-radius:50%;background:var(--tdc-text);
  box-shadow:0 0 0 4px color-mix(in srgb,var(--tdc-text) 14%,transparent);animation:pvNow 2.4s ease-in-out infinite}
@keyframes pvNow{50%{box-shadow:0 0 0 8px color-mix(in srgb,var(--tdc-text) 0%,transparent)}}
.pvc-mark{position:absolute;top:-26px;bottom:0;border-left:1.5px dashed var(--tdc-text)}
.pvc-mark b{position:absolute;top:0;right:6px;font-size:11.5px;font-weight:650;white-space:nowrap;padding:2px 8px;border-radius:999px;
  background:color-mix(in srgb,var(--tdc-text) 8%,transparent)}
.pvc-mark.trip{border-color:var(--tdc-blue)}.pvc-mark.trip b{color:var(--tdc-blue)}
.pvc-mark[data-edge=l] b{right:auto;left:6px}
.pvc-lim{position:absolute;left:0;right:0;border-top:1.5px dashed var(--tdc-orange)}
.pvc-lim span{position:absolute;left:8px;bottom:3px;font-size:11px;font-weight:650;color:var(--tdc-orange);white-space:nowrap}
.pvc-ax{position:absolute;left:0;right:0;top:calc(100% + 8px);height:14px;pointer-events:none}
.pvc-ax span{position:absolute;transform:translateX(-50%);font-size:11.5px;line-height:14px;color:var(--tdc-muted);white-space:nowrap}
.pvc-ax span.n{transform:none;color:var(--tdc-text);font-weight:700}
.pv-dash .sc-axis{margin-top:4px}.pv-dash .sc-axis [data-r=scAxisL]{visibility:hidden}
/* ---------- phone messages: a settings list instead of chips ---------- */
.pv-dash .sc-phone{display:none!important}
.pv-nl{margin-top:16px;border-top:1px solid var(--pv-hair)}
.pv-nl[hidden]{display:none}
.pv-nr{display:flex;align-items:center;gap:14px;width:100%;min-width:0;padding:12px 2px;border-bottom:1px solid var(--pv-hair);border-radius:0;text-align:left}
.pv-nr:hover{background:var(--tdc-hover)}
.pv-nr>ha-icon{--mdc-icon-size:21px;color:var(--tdc-blue)}
.pv-nt{display:grid;gap:2px;flex:1;min-width:0}
.pv-nt b{font-size:15px;font-weight:600}
.pv-nt small{font-size:13px;line-height:1.35;color:var(--tdc-muted);overflow-wrap:anywhere}
.pv-tog{position:relative;flex:none;width:46px;height:28px;border-radius:999px;background:color-mix(in srgb,var(--tdc-text) 16%,transparent);transition:background .25s ease}
.pv-tog::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.pv-nr[aria-checked=true] .pv-tog{background:var(--tdc-blue)}
.pv-nr[aria-checked=true] .pv-tog::after{transform:translateX(18px)}
.pv-go{flex:none;padding:7px 14px;border-radius:999px;border:1px solid var(--pv-hair);font-size:13px;font-weight:650;color:var(--tdc-blue);white-space:nowrap}
.pv-nr[data-armed] .pv-go{border-color:var(--tdc-orange);color:var(--tdc-orange);background:color-mix(in srgb,var(--tdc-orange) 10%,transparent)}
.pv-chev2{flex:none;width:8px;height:8px;margin-right:6px;border-right:1.6px solid var(--tdc-muted);border-top:1.6px solid var(--tdc-muted);transform:rotate(45deg)}
@container ttd (max-width:699px){.pv-dash .sc-chart{height:118px}.pvc-b{border-radius:5px 5px 2px 2px}}
@media (prefers-reduced-motion:reduce){.pvc-now::after{animation:none}.pv-tog,.pv-tog::after{transition:none}}
@media (prefers-reduced-motion:reduce){.pv-dash[data-enter] *{animation:none!important}.pv-aura,.pv-dash .hero[data-charging] .ring-fill,.pv-fold[data-open] .pv-fi{animation:none}.pv-fb{transition:none}}
/* ---------- "Bilen er færdig": the finished charge report right under the hero ---------- */
/* The surface is dark glass in every theme, so the section keeps light text like the hero flow nodes do. */
.pv-cr{--tdc-text:#eef2f7;--tdc-muted:#94a3b8;--tone:var(--tdc-green);--cr-lo:var(--tdc-green);--cr-mid:var(--tdc-amber,#eab308);--cr-hi:var(--tdc-red);
  --cr-none:rgba(148,163,184,.4);color:var(--tdc-text);
  display:grid;gap:10px;margin:4px 0 14px;padding:12px 14px;border-radius:18px;cursor:pointer;min-width:0;
  background:color-mix(in srgb,var(--tone) 9%,transparent);border:1px solid color-mix(in srgb,var(--tone) 26%,transparent);
  transition:background .2s ease;animation:pvUp .6s cubic-bezier(.16,1,.3,1) both}
.pv-cr[hidden]{display:none!important}
.pv-cr:hover{background:color-mix(in srgb,var(--tone) 13%,transparent)}
.pv-cr[data-tone=warn]{--tone:var(--tdc-orange)}
.pv-cr-h{display:flex;align-items:center;gap:12px;min-width:0}
.pv-cr-ic{flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:color-mix(in srgb,var(--tone) 18%,transparent);color:var(--tone)}
.pv-cr-ic ha-icon{--mdc-icon-size:21px}
.pv-cr-t{display:grid;gap:2px;flex:1;min-width:0}
.pv-cr-t b{font-size:16px;font-weight:650;line-height:1.25;overflow-wrap:anywhere}
.pv-cr-t small{font-size:13px;line-height:1.35;color:var(--tdc-muted)}
.pv-cr-t small [data-late]{color:var(--tdc-orange);font-weight:600}
.pv-cr-t small span{white-space:nowrap}
.pv-cr-go{flex:none;display:inline-flex;align-items:center;gap:8px;padding:7px 12px 7px 14px;border-radius:999px;border:1px solid var(--pv-hair);
  font-size:13px;font-weight:650;color:var(--tdc-text);white-space:nowrap}
.pv-cr-go:hover{background:rgba(238,242,247,.07)}
.pv-cr-go .pv-chev2{margin:0 2px 0 0}
.pv-cr-out{display:flex;align-items:center;gap:8px;margin:-4px 0 0 48px;font-size:13px;color:var(--tdc-muted)}
.pv-cr-out ha-icon{--mdc-icon-size:16px;flex:none}
.pv-cr-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:8px 28px;align-items:center;min-width:0}
.pv-cr-body.solo{grid-template-columns:minmax(0,1fr)}
.pv-cr-k{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));min-width:0}
.pv-cr-tile{display:grid;gap:2px;min-width:0;padding:4px 10px}
.pv-cr-tile:first-child{padding-left:0}
.pv-cr-tile+.pv-cr-tile{border-left:1px solid var(--pv-hair)}
.pv-cr-tile b{font-size:21px;font-weight:350;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:clip}
.pv-cr-tile b i{font-style:normal;font-size:12px;font-weight:500;margin-left:3px;color:var(--tdc-muted)}
.pv-cr-tile.ok b{color:var(--tdc-green)}
.pv-cr-tile small{font-size:12px;color:var(--tdc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pv-cr-c{min-width:0;padding-top:20px}
.pv-cr-plot{position:relative;height:64px;border-bottom:1px solid var(--pv-hair)}
.pv-cr-b{position:absolute;bottom:0;border-radius:4px 4px 1px 1px;background:linear-gradient(180deg,var(--c),color-mix(in srgb,var(--c) 55%,transparent))}
.pv-cr-mark{position:absolute;top:-20px;bottom:0;border-left:1.5px dashed rgba(238,242,247,.5)}
.pv-cr-mark b{position:absolute;top:0;left:5px;font-size:11px;font-weight:650;line-height:14px;white-space:nowrap;color:var(--tdc-muted)}
.pv-cr-mark[data-edge=r] b{left:auto;right:5px}
.pv-cr-ax{position:relative;height:14px;margin-top:4px}
.pv-cr-ax span{position:absolute;transform:translateX(-50%);font-size:11px;line-height:14px;color:var(--tdc-muted);white-space:nowrap}
.pv-cr-lg{display:flex;align-items:center;justify-content:flex-end;gap:6px;margin-top:3px;font-size:11px;color:var(--tdc-muted);white-space:nowrap;overflow:hidden}
.pv-cr-lg i{flex:none;width:26px;height:6px;border-radius:3px;background:linear-gradient(90deg,var(--cr-lo),var(--cr-mid),var(--cr-hi))}
/* its detail dialog (the same dialog as the "Lad nu" confirm) */
.pv-crd{--pv-hair:color-mix(in srgb,var(--tdc-text) 12%,transparent);width:min(420px,calc(100vw - 32px))}
.pv-crd .pv-dlg-b{gap:10px;max-height:calc(100dvh - 64px);overflow:auto;-webkit-overflow-scrolling:touch}
.pv-crd h3{font-size:18px;font-weight:650;line-height:1.25}
.pv-crd h4{margin-top:6px;font-size:12px;font-weight:650;letter-spacing:.14em;text-transform:uppercase;color:var(--tdc-muted)}
.pv-crd-save{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:12px;font-size:14px;line-height:1.4;
  background:color-mix(in srgb,var(--tdc-green) 11%,transparent)}
.pv-crd-save ha-icon{--mdc-icon-size:18px;color:var(--tdc-green);flex:none;margin-top:1px}
.pv-crd-save b{font-weight:650}
.pv-crd-l{display:grid;margin:0}
.pv-crd-l>div{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:8px 0;border-top:1px solid var(--pv-hair)}
.pv-crd-l dt{font-size:14px;color:var(--tdc-muted);white-space:nowrap}
.pv-crd-l dd{margin:0;font-size:14px;font-weight:600;text-align:right}
.pv-crd-l .ok dd{color:var(--tdc-green)}
.pv-crd-l .warn dd{color:var(--tdc-orange)}
.pv-crd-p{display:grid;margin:0;padding:0;list-style:none}
.pv-crd-p li{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-top:1px solid var(--pv-hair);font-size:14px}
.pv-crd-p li b{font-weight:600}
.pv-crd-p li span{color:var(--tdc-muted);text-align:right}
@media (prefers-reduced-motion:reduce){.pv-cr{animation:none;transition:none}}
/* ---------- tablet ---------- */
@container ttd (max-width:1199px){
  .wrap .pv-dash .hero{grid-template-columns:minmax(200px,1fr) minmax(0,1.8fr) minmax(250px,auto)}
  .pv-hist{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pv-hist>.panel:nth-child(3){border-left:0;padding-left:0}
  .pv-hist>.cost{grid-column:1/-1}
  .pv-hist>.daily{grid-column:1/-1}
}
@container ttd (max-width:899px){
  .pv-two{grid-template-columns:minmax(0,1fr)}
  .pv-two>.panel+.panel{border-left:0;padding-left:0;border-top:1px solid var(--pv-hair);padding-top:20px;margin-top:20px}
}
/* ---------- phone ---------- */
@container ttd (max-width:699px){
  .wrap .pv-dash{padding:12px 14px 8px;border-radius:22px}
  .wrap .pv-dash .hero{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"info ring" "car car" "facts facts" "qc qc";column-gap:10px;row-gap:4px;padding-bottom:8px}
  .pv-left-col,.pv-right-col{display:contents}
  .pv-dash .hero-info{grid-area:info;align-self:center;width:100%}
  .pv-dash .hero-title{flex-wrap:wrap;gap:6px}
  .pv-dash .hero-facts,.pv-dash .hero-stats{grid-area:facts;align-self:stretch;width:100%;margin-top:0}
  .pv-dash .ring-wrap{grid-area:ring;--ring:94px;--soc-size:21px;align-self:center;justify-self:end}
  .pv-dash .ring-t .muted{display:block;font-size:9px;color:#38bdf8;margin-top:1px}
  .pv-dash .ring-t .range{font-size:11px;margin-top:0}
  .pv-hero-flow{grid-area:car;align-self:center;justify-self:start;width:auto;margin:0;z-index:5}
  .pv-hf-dock{flex-direction:column;align-items:stretch;justify-content:center;gap:3px}
  .pv-hf-node.wallbox .pv-hf-ico{display:grid}
  .pv-hf-node{padding:5px 9px;gap:6px;border-radius:11px;background:rgba(11,18,34,.92)}
  .pv-hf-ico{width:20px;height:22px;flex:0 0 20px}
  .pv-hf-ico svg{width:100%;height:100%;display:block}
  .pv-hf-node b{font-size:11px;line-height:1.15}
  .pv-hf-node small{font-size:10px;line-height:1.15}
  .pv-hf-wire{width:3px;height:10px;margin:0 auto}
  .pv-dash .name{font-size:24px}
  .pv-dash .hero-car,.pv-dash .hero-car[data-flow]{height:176px;width:100%;margin:0;padding-left:102px;box-sizing:border-box;transform:none}
  .pv-dash .soc-est{font-size:9px;padding:1px 6px;margin:1px 0 0;letter-spacing:.06em}
  .pv-dash .hero-stats{align-self:center}
  .pv-dash .stat{padding:6px 0}
  .pv-dash .stat b{font-size:14px}
  .wrap .pv-dash .qc{justify-self:stretch;justify-content:space-between;margin-top:10px;border-radius:999px;border:1px solid rgba(148,163,184,.16);padding:5px 8px}
  .pv-aura{top:80px;height:360px}
  .pv-ft{flex-direction:column;gap:1px}
  .pv-ft small{font-size:14px;max-width:100%}
  .pv-fh{padding:12px 2px;min-height:52px}
  .pv-cl{grid-template-columns:auto minmax(0,1fr)}
  .pv-cl-acts{grid-column:1/-1;justify-content:flex-start}
  .pv-dash .map>.map-body{height:340px}
  .pv-dash .tpms-body{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pv-dash .tire{padding:8px 0 8px 14px}.pv-dash .tire:nth-child(odd){border-left:0;padding-left:0}
  .pv-hist{grid-template-columns:minmax(0,1fr);gap:0}
  .pv-hist>.cost,.pv-hist>.daily{grid-column:auto}
  .pv-hist>.panel+.panel{border-left:0;padding-left:0;border-top:1px solid var(--pv-hair);padding-top:18px;margin-top:18px}
  .pv-dash .kpi b{font-size:19px}
  .pv-note small{display:none}
  .pv-cr{padding:12px;margin:2px 0 12px;gap:9px}
  .pv-cr-h{gap:10px}
  .pv-cr-ic{width:32px;height:32px}
  .pv-cr-ic ha-icon{--mdc-icon-size:19px}
  .pv-cr-go{padding:8px 4px;border:0}
  .pv-cr-go span{display:none}
  .pv-cr-out{margin-left:42px}
  .pv-cr-body{grid-template-columns:minmax(0,1fr)}
  .pv-cr-tile{padding:2px 7px}
  .pv-cr-tile b{font-size:18px}
  .pv-cr-tile b i{font-size:11px;margin-left:2px}
  .pv-cr-tile small{font-size:11.5px}
  .pv-cr-c{padding-top:18px}
  .pv-cr-plot{height:56px}
}
/* a very narrow phone: four figures in two rows */
@container ttd (max-width:389px){
  .pv-cr-k[data-n="4"]{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:8px}
  .pv-cr-k[data-n="4"] .pv-cr-tile:nth-child(odd){border-left:0;padding-left:0}
}
`;

function definePremium(Base) {
  return class ThTeslaPremiumCard extends Base {
    static getStubConfig() {
      return Base.getStubConfig();
    }

    constructor() {
      super();
      this._pvOpen = {};
      this._pvRel = {};
      // In the capture phase, ahead of the dashboard card's own click handler.
      this.shadowRoot.addEventListener("click", (event) => this._pvClick(event), true);
    }

    getCardSize() {
      return 12;
    }

    /** charge_report: the finished charge report's entity, or false to never show it; without it EV Ledger's own is found. */
    setConfig(config) {
      const own = config?.charge_report;
      this._pvCrCfg = own === false ? false : typeof own === "string" && own.includes(".") ? own.trim() : null;
      this._pvCrId = undefined;
      super.setConfig(config);
    }

    /* ------------------------------------------------------------ build */

    _build() {
      super._build();
      this._pvCompose();
    }

    _pvCompose() {
      const root = this.shadowRoot; const r = this._r;
      const dash = r.wrap?.querySelector(".dash");
      if (!dash || !r.hero) return;
      const style = document.createElement("style");
      style.textContent = TPV_STYLES;
      root.appendChild(style);
      dash.classList.add("pv-dash");
      const aura = document.createElement("div");
      aura.className = "pv-aura";
      aura.setAttribute("aria-hidden", "true");
      dash.prepend(aura);
      // One picture of the car: the photo (with its cable while plugged in) takes the hero's place; the drawn car is only
      // the fallback when no photos are configured. The top-view photo in the tyre section is not used.
      const heroCar = r.hero.querySelector(".hero-car");
      const heroInfo = r.hero.querySelector(".hero-info");
      const heroStats = r.hero.querySelector(".hero-stats");
      const ringWrap = r.hero.querySelector(".ring-wrap");
      if (heroInfo && heroStats) {
        const leftCol = document.createElement("div");
        leftCol.className = "pv-left-col";
        leftCol.appendChild(heroInfo);
        leftCol.appendChild(heroStats);
        r.hero.prepend(leftCol);
      }
      const rightCol = document.createElement("div");
      rightCol.className = "pv-right-col";
      if (ringWrap) rightCol.appendChild(ringWrap);
      if (r.chargeArt && heroCar) heroCar.appendChild(r.chargeArt);
      let heroFlow = null;
      if (r.hero) {
        heroFlow = document.createElement("div");
        heroFlow.className = "pv-hero-flow";
        heroFlow.hidden = true;
        rightCol.appendChild(heroFlow);
      }
      r.hero.appendChild(rightCol);
      const epills = document.createElement("div");
      epills.className = "pv-epills";
      epills.hidden = true;
      r.hero.appendChild(epills);
      r.topPhoto?.remove();
      r.tyres?.remove();
      const notes = document.createElement("div");
      notes.className = "pv-notes"; notes.setAttribute("aria-live", "polite");
      r.hero.after(notes);
      // "Bilen er færdig": EV Ledger's report of the finished charge, right under the hero while it is on (Claude AI).
      const crSec = document.createElement("section");
      crSec.className = "pv-cr"; crSec.hidden = true; crSec.dataset.pvcr = "open";
      crSec.setAttribute("aria-label", "Opladningen er færdig"); crSec.setAttribute("aria-live", "polite");
      r.hero.after(crSec);
      const crDlg = document.createElement("dialog");
      crDlg.className = "pv-dlg pv-crd";
      crDlg.innerHTML = `<div class="pv-dlg-b"><div class="pv-crd-b" data-pvcrbody></div><div class="pv-dlg-a"><button type="button" class="pv-btn" data-pvcr="close">Luk</button></div></div>`;
      r.wrap.appendChild(crDlg);
      const commuteEntity = this._cfg.commute_entity || (this._cfg.smart_charge ? this._cfg.smart_charge.replace(/^select\./, "sensor.").replace(/_charge_mode$/, "_commute_advisor") : "sensor.my_ev_commute_advisor");
      const modeEntity = this._cfg.smart_charge || "select.my_ev_charge_mode";

      // Always-visible charging mode buttons + 7-day commute timeline right under car controls
      const compactWrap = document.createElement("div");
      compactWrap.className = "pv-commute-compact";
      compactWrap.style.cssText = "margin: 10px 0 8px 0;";
      const commuteCompactEl = document.createElement("evledger-commute-card");
      const initCompact = () => {
        if (typeof commuteCompactEl.setConfig === "function") {
          commuteCompactEl.setConfig({ entity: commuteEntity, mode_entity: modeEntity, layout: "compact" });
          if (this._hass) commuteCompactEl.hass = this._hass;
        }
      };
      if (typeof commuteCompactEl.setConfig === "function") initCompact();
      else customElements.whenDefined("evledger-commute-card").then(initCompact);
      compactWrap.appendChild(commuteCompactEl);
      notes.after(compactWrap);

      // Detailed commute panel inside collapsible top fold
      const commuteEl = document.createElement("evledger-commute-card");
      const initCommute = () => {
        if (typeof commuteEl.setConfig === "function") {
          commuteEl.setConfig({ entity: commuteEntity, mode_entity: modeEntity, layout: "details", title: "Pendler- & Lade-rådgiver" });
          if (this._hass) commuteEl.hass = this._hass;
        }
      };
      if (typeof commuteEl.setConfig === "function") initCommute();
      else customElements.whenDefined("evledger-commute-card").then(initCommute);

      const tyreEl = document.createElement("evledger-tyre-card");
      const tyreEntity = this._cfg.smart_charge ? this._cfg.smart_charge.replace(/^select\./, "sensor.").replace(/_charge_mode$/, "_tyres") : "sensor.my_ev_tyres";
      const initTyres = () => {
        if (typeof tyreEl.setConfig === "function") {
          tyreEl.setConfig({ entity: tyreEntity });
          if (this._hass) tyreEl.hass = this._hass;
        }
      };
      if (typeof tyreEl.setConfig === "function") initTyres();
      else customElements.whenDefined("evledger-tyre-card").then(initTyres);

      this._pv = { dash, notes, heroFlow, epills, commuteCompactEl, commuteEl, commuteEntity, tyreEl, tyreEntity, folds: {}, sums: {},
        cr: { sec: crSec, dlg: crDlg, body: crDlg.querySelector("[data-pvcrbody]"), sig: "", model: null } };
      let anchor = compactWrap;
      const fold = (key, nodes, cls = "pv-pad") => {
        const [, icon, title] = TPV_FOLDS.find(([k]) => k === key);
        const list = nodes.filter(Boolean);
        if (!list.length) return;
        const sec = document.createElement("section");
        sec.className = "pv-fold"; sec.dataset.fold = key;
        sec.innerHTML = `<button type="button" class="pv-fh" data-pvfold="${key}" aria-expanded="false">${tpvIcon(icon)}<span class="pv-ft"><b>${title}</b><small data-pvsum></small></span><i class="pv-chev" aria-hidden="true"></i></button><div class="pv-fb"><div class="pv-fi"><div class="${cls}"></div></div></div>`;
        sec.querySelector(`.${cls.split(" ")[0]}`).append(...list);
        anchor.after(sec); anchor = sec;
        this._pv.folds[key] = sec; this._pv.sums[key] = sec.querySelector("[data-pvsum]");
      };
      fold("commute", [commuteEl]);
      fold("charge", [r.charge, r.plan?.hidden && !this._cfg.smart_charge ? null : r.plan], "pv-pad pv-two");
      fold("climate", [this._pvClimateNode()]);
      fold("map", [r.mapPanel]);
      fold("tpms", [r.tpms]);
      fold("tyres", [tyreEl]);
      fold("history", [r.drive, r.econ, r.last, r.daily, r.cost], "pv-pad pv-hist");
      // The saving of waiting (or the extra price of charging now) right under "Lad nu".
      const monta = r.charge?.querySelector(".monta");
      if (monta && this._cfg.smart_charge) {
        const save = document.createElement("p");
        save.className = "pv-save"; save.hidden = true; save.setAttribute("aria-live", "polite");
        monta.after(save);
        this._pv_save = save;
      }
      // Phone messages as a settings list (the old chip row stays in the DOM, hidden, so nothing else changes).
      if (r.scPhone) {
        const nl = document.createElement("div");
        nl.className = "pv-nl"; nl.hidden = true; nl.setAttribute("role", "group"); nl.setAttribute("aria-label", "Beskeder på mobilen");
        const row = (attrs, icon, title, ref, end) => `<button type="button" class="pv-nr" ${attrs}>${tpvIcon(icon)}<span class="pv-nt"><b data-pvn="${ref.replace(/S$/, "T")}">${title}</b><small data-pvn="${ref}"></small></span>${end}</button>`;
        nl.innerHTML = row('role="switch" aria-checked="false" data-scinfo data-pvn="info"', "mdi:cellphone-message", "Besked om planen", "infoS", '<i class="pv-tog" aria-hidden="true"></i>')
          + row('role="switch" aria-checked="false" data-scphone data-pvn="confirm"', "mdi:cellphone-check", "Bekræft på mobilen", "confirmS", '<i class="pv-tog" aria-hidden="true"></i>')
          + row('data-pvsend data-pvn="send"', "mdi:send-outline", "Send planen nu", "sendS", '<span class="pv-go" data-pvn="sendGo">Send</span>')
          + row('data-pvphones data-pvn="phones"', "mdi:cellphone-link", "Sendes til mobilerne", "phonesS", '<i class="pv-chev2" aria-hidden="true"></i>');
        r.scPhone.after(nl);
        this._pv_nl = nl;
      }
      const nav = dash.querySelector(".navlink");
      if (nav) dash.appendChild(nav);
      // The confirm before leaving "Lad nu" while it holds until the car is unplugged.
      const dlg = document.createElement("dialog");
      dlg.className = "pv-dlg"; dlg.dataset.r = "pvHoldDlg";
      dlg.innerHTML = `<div class="pv-dlg-b"><h3>Skift ladeplan?</h3><p>Lad nu gælder, til bilen tages fra. Vil du skifte til <b data-pvmode></b> nu i stedet?</p><div class="pv-dlg-a"><button type="button" class="pv-btn" data-pvhold="keep">Behold Lad nu</button><button type="button" class="pv-btn go" data-pvhold="switch">Skift</button></div></div>`;
      r.wrap.appendChild(dlg);
      this._pv.dlg = dlg;
      this._pv.save = this._pv_save || null; delete this._pv_save;
      this._pv.nl = this._pv_nl || null; delete this._pv_nl;
      for (const el of root.querySelectorAll(".pv-dash [data-r]")) this._r[el.dataset.r] = el;
      if (this._pvEntering || !this._pvEntered) { this._pvEntered = true; this._pvEnter(); }
    }

    _pvClimateNode() {
      if (!this._cfg.carControls?.climate) return null;
      const box = document.createElement("div");
      box.className = "pv-cl";
      box.innerHTML = `<div class="pv-cl-t"><small>Inde</small><b data-pvcl="inside">—</b></div>
        <div class="pv-cl-t"><small>Mål</small><span class="pv-cl-step"><button type="button" data-qctemp="-1" aria-label="Koldere">${tpvIcon("mdi:minus")}</button><b data-pvcl="target">—</b><button type="button" data-qctemp="1" aria-label="Varmere">${tpvIcon("mdi:plus")}</button></span></div>
        <div class="pv-cl-acts"><button type="button" class="pv-btn" data-qcpower data-pvcl="power">${tpvIcon("mdi:power")}<span data-pvcl="powerText">Tænd</span></button>${this._cfg.readySchedule ? `<button type="button" class="pv-btn" data-rsopen>${tpvIcon("mdi:clock-check-outline")}<span>Klar kl.</span></button>` : ""}<button type="button" class="pv-btn" data-pvclmore aria-label="Flere klimaindstillinger">${tpvIcon("mdi:dots-horizontal")}</button></div>
        <p class="pv-cl-line" data-pvcl="line"></p>`;
      return box;
    }

    /* ------------------------------------------------------------ update */

    _apply(m) {
      super._apply(m);
      if (this._pv) this._pvApply(m);
      // The entry count-up covers the first full update after the page was entered.
      if (this._pvEntering) this._pvEntering = false;
    }

    /** Every time the view is entered (HA attaches the card again): numbers count up, rings, bars and charts grow in. */
    connectedCallback() {
      super.connectedCallback();
      this._pvEnter();
    }

    _pvEnter() {
      if (tpvCalm()) return;
      this._pvEntering = true;
      for (const ref of TPV_COUNT_REFS) { const el = this._r?.[ref]; if (el) delete el.dataset.pvTo; }
      const dash = this._pv?.dash;
      if (dash) {
        dash.removeAttribute("data-enter");
        void dash.offsetWidth; // restart the CSS entry animations
        dash.setAttribute("data-enter", "");
        clearTimeout(this._pvEnterTimer);
        this._pvEnterTimer = setTimeout(() => dash.removeAttribute("data-enter"), TPV_ENTER_MS);
      }
      this._force = true;
      if (this._hass && this._built) this._queue(true);
    }

    /** Numbers glide to their new value instead of jumping. */
    _t(ref, value) {
      const el = this._r?.[ref];
      if (!el || !TPV_COUNT_REFS.has(ref) || typeof requestAnimationFrame !== "function") { super._t(ref, value); return; }
      const text = value == null ? "" : String(value);
      if (el.dataset.pvTo === text) return;
      const to = tpvParse(text);
      // On page entry every number starts from zero; afterwards it glides from the value shown.
      const from = to && this._pvEntering ? { ...to, n: 0 } : tpvParse(el.textContent);
      el.dataset.pvTo = text;
      if (!from || !to || from.post !== to.post || from.n === to.n || tpvCalm()) { el.textContent = text; return; }
      const start = performance.now(); const ms = this._pvEntering ? 1100 : 700;
      const step = (now) => {
        if (el.dataset.pvTo !== text) return;
        const k = Math.min(1, (now - start) / ms); const e = 1 - (1 - k) ** 4;
        el.textContent = k >= 1 ? text : `${tpvFormat(from.n + (to.n - from.n) * e, to.digits)}${to.post}`;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    // The ring shows EV Ledger's level whenever it has one (Claude AI, 2026-12-05): the car's own reading while that is
    // fresh, moved forward between the car's late readings while charging, so the figure no longer jumps between two
    // sources. { fresh: true } = the car's reading: no "ca.".
    _ledgerSoc() {
      const a = this._cfg.smart_charge ? this._sc("charge_status")?.attributes : null;
      const value = Number(a?.battery_level);
      if (!a || a.battery_level == null || a.battery_level === "" || !Number.isFinite(value)) return null;
      const age = a.battery_level_age_minutes;
      return { value, age: age != null && Number.isFinite(Number(age)) ? Number(age) : null, fresh: a.battery_level_estimated !== true };
    }

    // Range from the same level as the figure: the car's range scaled by shown level / the car's level.
    _heroRange(soc) {
      const range = this._num("range"); const car = this._num("battery");
      if (range == null || soc == null || !(car > 0) || Math.abs(soc - car) < 0.05) return super._heroRange(soc);
      return this._value("range", 0, "", (range * soc) / car);
    }

    _pvState(id) {
      return id ? this._hass?.states?.[id] : undefined;
    }

    _pvApply(m) {
      const r = this._r; const pv = this._pv;
      if (pv?.heroFlow && this._hass) {
        const rawChg = !!(m.status?.charging || m.charge?.active);
        const plg = !!(m.status?.plugged || m.charge?.plugged);
        const heroCar = r.hero?.querySelector?.(".hero-car");
        const cfgEnt = this._cfg?.entities || {};
        const gridSt = this._pvState(cfgEnt.grid_power) || this._pvState("sensor.ev_ledger_server_grid_power") || this._pvState("sensor.teknikrum_hovedmaler_power");
        const solSt = this._pvState(cfgEnt.solar_power) || this._pvState("sensor.ev_ledger_server_solar_power");
        const battWSt = this._pvState(cfgEnt.home_battery_power) || this._pvState("sensor.ev_ledger_server_battery_power");
        const battSocSt = this._pvState(cfgEnt.home_battery_soc) || this._pvState("sensor.ev_ledger_server_battery_soc");
        const chPwrSt = this._pvState(cfgEnt.charger_power) || this._pvState("sensor.my_charger_charge_power") || this._pvState("sensor.my_ev_charge_power");
        const chCurSt = this._pvState(cfgEnt.charger_current) || this._pvState("sensor.my_charger_current");
        const numVal = (st) => {
          if (!st || st.state == null || st.state === "unknown" || st.state === "unavailable") return null;
          const n = Number(st.state);
          return Number.isFinite(n) ? n : null;
        };
        const rawGrid = numVal(gridSt);
        const gridW = rawGrid != null && String(gridSt?.attributes?.unit_of_measurement || "").toLowerCase() === "kw" ? rawGrid * 1000 : rawGrid;
        const rawSol = numVal(solSt);
        const solW = rawSol != null && String(solSt?.attributes?.unit_of_measurement || "").toLowerCase() === "kw" ? rawSol * 1000 : rawSol;
        const rawBatt = numVal(battWSt);
        const battW = rawBatt != null && String(battWSt?.attributes?.unit_of_measurement || "").toLowerCase() === "kw" ? rawBatt * 1000 : rawBatt;
        const battSoc = numVal(battSocSt);
        const rawChPwr = numVal(chPwrSt);
        const chPowerW = rawChPwr != null ? (String(chPwrSt?.attributes?.unit_of_measurement || "").toLowerCase() === "kw" ? rawChPwr * 1000 : rawChPwr) : (rawChg ? 11000 : 0);
        const chAmps = numVal(chCurSt);
        const chg = rawChPwr != null ? (chPowerW > 120 || (chAmps != null && chAmps >= 0.8) || (rawChg && chPowerW >= 50)) : (rawChg || (chAmps != null && chAmps >= 0.8));
        const hasSolar = solW != null && (solW > 10 || solSt?.attributes?.has_solar === true || !!cfgEnt.solar_power);
        const hasBattery = (battW != null || battSoc != null) && (!!cfgEnt.home_battery_power || !!cfgEnt.home_battery_soc || (battSoc != null && battSoc > 0) || (battW != null && Math.abs(battW) > 10));
        const solActive = chg && hasSolar && (solW || 0) > 150;
        const battActive = chg && hasBattery && (battW || 0) > 100;
        const gridActive = chg && (!solActive || chPowerW > (solW || 0) + (battActive ? (battW || 0) : 0) + 150);
        const fmtW = (w) => {
          if (w == null) return "";
          const abs = Math.abs(w);
          return abs >= 1000 ? `${(abs / 1000).toFixed(1).replace(".", ",")} kW` : `${Math.round(abs)} W`;
        };
        if (pv.epills) {
          const houseSt = this._pvState(cfgEnt.house_power) || this._pvState("sensor.ev_ledger_server_house_power");
          const rawHouse = numVal(houseSt);
          const houseW = rawHouse != null
            ? (String(houseSt?.attributes?.unit_of_measurement || "").toLowerCase() === "kw" ? rawHouse * 1000 : rawHouse)
            : Math.max(0, (gridW || 0) + (solW || 0) + (battW || 0) - (chg ? (chPowerW || 0) : 0));
          const epHtml = [
            hasSolar ? `<span class="pv-epill solar">☀️ Sol <strong>${fmtW(solW) || "0 W"}</strong></span>` : "",
            hasBattery ? `<span class="pv-epill batt">🔋 Batteri <strong>${battSoc != null ? `${Math.round(battSoc)}%` : (fmtW(battW) || "0 W")}</strong></span>` : "",
            `<span class="pv-epill">🔌 Elnet <strong>${fmtW(gridW) || "0 W"}</strong></span>`,
            `<span class="pv-epill">🏠 Hus <strong>${fmtW(houseW) || "0 W"}</strong></span>`,
          ].filter(Boolean).join("");
          if (pv.epills.dataset.sig !== epHtml) {
            pv.epills.dataset.sig = epHtml;
            pv.epills.innerHTML = epHtml;
          }
        }
        if (chg || plg) {
          if (heroCar) heroCar.setAttribute("data-flow", "");
          const mainCol = chg ? (solActive && !gridActive ? "#facc15" : (battActive && !gridActive && !solActive ? "#38bdf8" : "#4ade80")) : "#38bdf8";
          const flowDur = chg ? (chPowerW > 8000 ? "1.05s" : (chPowerW > 3500 ? "1.45s" : "1.95s")) : "3.2s";
          const mkWb = (col, act) => `<svg viewBox="0 0 36 44" width="30" height="36" fill="none"><defs><linearGradient id="pvwb-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><rect x="4" y="2" width="28" height="40" rx="7" fill="url(#pvwb-b)" stroke="${act ? col : "rgba(148,163,184,.4)"}" stroke-width="1.4"/><rect x="7" y="5" width="22" height="34" rx="5" fill="#090f1d"/><rect class="pv-wb-led ${act ? "pulse" : ""}" x="16.2" y="9" width="3.6" height="10" rx="1.8" fill="${col}"/>${act ? `<rect x="14.5" y="7.5" width="7" height="13" rx="3.5" fill="${col}" opacity="0.22"/>` : ""}<circle cx="18" cy="28.5" r="5.2" fill="#0b1324" stroke="${act ? col : "rgba(148,163,184,.45)"}" stroke-width="1.3"/><circle cx="16.2" cy="27.3" r="0.9" fill="${col}"/><circle cx="19.8" cy="27.3" r="0.9" fill="${col}"/><circle cx="18" cy="30.2" r="0.9" fill="${col}"/></svg>`;
          const mkGrid = (act) => { const c = act ? "#4ade80" : "#94a3b8"; const g = act ? "#86efac" : "#64748b"; return `<svg viewBox="0 0 38 42" width="28" height="32" fill="none">${act ? `<circle class="pv-grid-aura" cx="19" cy="18" r="15" fill="rgba(74,222,128,.22)"/>` : ""}<path d="M19 3L13.5 38M19 3L24.5 38" stroke="${c}" stroke-width="1.9" stroke-linecap="round"/><path d="M7 12H31M5 20H33M11.5 29H26.5M8 38H30" stroke="${c}" stroke-width="1.7" stroke-linecap="round"/><path d="M15.5 12L23 20M22.5 12L15 20M14.5 20L24 29M23.5 20L14 29M13.5 29L24.5 38M24.5 29L13.5 38" stroke="${c}" stroke-width="1.15" opacity="0.78"/><circle cx="7" cy="14" r="1.6" fill="${g}"/><circle cx="31" cy="14" r="1.6" fill="${g}"/><circle cx="5" cy="22" r="1.6" fill="${g}"/><circle cx="33" cy="22" r="1.6" fill="${g}"/></svg>`; };
          const mkSol = (act) => `<svg viewBox="0 0 40 38" width="28" height="28" fill="none"><circle cx="30" cy="9" r="5" fill="${act ? "#facc15" : "#64748b"}" opacity="${act ? "0.95" : "0.5"}"/>${act ? `<circle class="pv-grid-aura" cx="30" cy="9" r="9" fill="#facc15" opacity="0.28"/>` : ""}<path d="M4 31L9.5 16.5H29.5L35 31H4Z" fill="${act ? "#0369a1" : "#1e293b"}" stroke="${act ? "#fde047" : "#94a3b8"}" stroke-width="1.4" stroke-linejoin="round"/><path d="M14.5 16.5L11.5 31M19.5 16.5V31M24.5 16.5L27.5 31M6.8 23.8H32.2" stroke="${act ? "rgba(254,240,138,.55)" : "rgba(148,163,184,.4)"}" stroke-width="1.1"/><path d="M19.5 31V35.5M14.5 35.5H24.5" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/></svg>`;
          const mkBat = (sv, act) => { const p = Math.max(8, Math.min(100, sv ?? 65)); const bh = (p / 100) * 20; const c = act ? "#38bdf8" : "#94a3b8"; return `<svg viewBox="0 0 34 40" width="24" height="30" fill="none"><rect x="11" y="2" width="12" height="3.2" rx="1.4" fill="${c}"/><rect x="5" y="5.5" width="24" height="31" rx="5" fill="#132034" stroke="${c}" stroke-width="1.4"/><rect x="9.5" y="10" width="15" height="20" rx="2.5" fill="#090f1d"/><rect x="9.5" y="${(30 - bh).toFixed(1)}" width="15" height="${bh.toFixed(1)}" rx="2.2" fill="${act ? "#38bdf8" : "rgba(56,189,248,.45)"}"/></svg>`; };
          const sources = [];
          if (hasSolar) sources.push({ key: "solar", label: "Solceller", sub: fmtW(solW) || "0 W", active: solActive, col: "#facc15", glow: "#fef08a", ico: mkSol(solActive) });
          sources.push({ key: "grid", label: "Elnet", sub: fmtW(gridW) || (chg ? fmtW(chPowerW) : "Klar"), active: gridActive, col: "#4ade80", glow: "#86efac", ico: mkGrid(gridActive) });
          if (hasBattery) sources.push({ key: "battery", label: "Batteri", sub: [battSoc != null ? `${Math.round(battSoc)}%` : "", fmtW(battW)].filter(Boolean).join(" · ") || "Klar", active: battActive, col: "#38bdf8", glow: "#bae6fd", ico: mkBat(battSoc, battActive) });
          const wbSub = chg ? `${fmtW(chPowerW)}${chAmps && chAmps >= 1 ? ` · ${Math.round(chAmps)} A` : ""}` : "Tilsluttet";
          const wbCol = chg ? mainCol : "#38bdf8";
          const srcNodes = sources.map((s) => `
            <div class="pv-hf-wire rev ${s.active ? "on" : ""}" style="--wc:${s.col};--wspd:${flowDur}"></div>
            <div class="pv-hf-node ${s.key} ${s.active ? "active" : ""}">
              <div class="pv-hf-ico">${s.ico}</div>
              <div class="pv-hf-txt"><b>${s.label}</b><small>${s.sub}</small></div>
            </div>
          `).join("");
          const html = `
            <div class="pv-hf-dock">
              <div class="pv-hf-node wallbox ${chg ? (solActive && !gridActive ? "solar" : "charging") : ""}">
                <div class="pv-hf-ico">${mkWb(wbCol, chg)}</div>
                <div class="pv-hf-txt"><b>${chg ? "Ladestander" : "Ladeboks"}</b><small>${wbSub}</small></div>
              </div>
              ${srcNodes}
            </div>
          `;
          if (pv.heroFlow.dataset.sig !== html) {
            pv.heroFlow.dataset.sig = html;
            pv.heroFlow.innerHTML = html;
          }
          pv.heroFlow.hidden = false;
        } else {
          if (heroCar) heroCar.removeAttribute("data-flow");
          pv.heroFlow.hidden = true;
        }
      }
      if (pv?.commuteCompactEl && this._hass) pv.commuteCompactEl.hass = this._hass;
      if (pv?.commuteEl && this._hass) {
        pv.commuteEl.hass = this._hass;
        const cst = this._pvState(pv.commuteEntity);
        const ca = cst?.attributes || {};
        if (pv.sums?.commute) {
          const s = ca.safe_option;
          const c = ca.cheapest_option;
          pv.sums.commute.textContent = s?.day_name
            ? `Tryg: ${s.day_name.toLowerCase()} kl. ${s.hour} (${Number(s.price || 0).toFixed(2).replace(".", ",")} kr) · Billigst: ${c?.day_name?.toLowerCase() || ""}`
            : (ca.dest_label || "Opsæt rute");
        }
      }
      if (pv?.tyreEl && this._hass) {
        pv.tyreEl.hass = this._hass;
        const tst = this._pvState(pv.tyreEntity);
        const ta = tst?.attributes || {};
        const act = (ta.sets || []).find((x) => x.active) || (ta.sets || [])[0];
        if (pv.sums?.tyres) {
          pv.sums.tyres.textContent = act
            ? `${act.kind === "winter" ? "❄️" : "☀️"} ${act.name} · ${Number(act.km_total || 0).toLocaleString("da-DK")} km${act.wh_per_km ? ` · ${act.wh_per_km} Wh/km` : ""}`
            : "Ingen dæksæt";
        }
        if (pv.folds?.tyres) pv.folds.tyres.hidden = false;
      }
      const status = m.status || {};
      const charging = !!(status.charging || m.charge?.active);
      const plugged = !!(status.plugged || m.charge?.plugged);
      const loc = this._pvState(this._loc());
      const known = (o) => o && !["unknown", "unavailable", ""].includes(o.state);
      const away = known(loc) && loc.state !== "home";
      const ids = this._cfg.smart_charge ? this._scIds() : {};
      const cs = this._pvState(ids.charge_status);
      const cn = this._pvState(ids.charge_now);
      const csa = cs?.attributes || {};
      const hold = tpvOn(csa.manual_hold);
      this._pvHold = hold;
      const csState = String(cs?.state || "").toLowerCase();
      const chModeNow = String(this._pvState(this._cfg?.entities?.charger_mode)?.state || "").toLowerCase();
      const isStarting = !charging && plugged && (
        cn?.state === "on" || ["starting", "scheduled_charging", "charging_now", "emergency_min_soc", "cheap_price_override", "solar_charging"].includes(csState) || chModeNow === "connected_charging"
      );
      if (r.statusText && !charging && plugged) {
        const mapTxt = {
          waiting_cheap: "Venter på billig strøm",
          waiting: "Venter på billig strøm",
          waiting_solar: "Venter på solstrøm",
          waiting_cheap_or_solar: "Venter på sol/billig strøm",
          paused: "Stoppet",
          manual: "Styr selv",
          target_reached: "Mål nået",
          done: "Mål nået",
          fuse_overload_protection: "Afventer sikring",
        };
        const said = typeof csa.status_text === "string" ? csa.status_text.trim() : "";
        const txt = said || (isStarting ? "Starter laderen…" : mapTxt[csState]);
        if (txt) {
          r.statusText.textContent = txt;
          if (r.pill) r.pill.dataset.tone = isStarting ? "warn" : "info";
        }
      }
      // Surface mood: the glow behind the car follows what the car is doing.
      pv.dash.dataset.pv = charging ? "charging" : plugged ? "plugged" : away ? "away" : "idle";
      // The plug-in moment: the photo settles and the cable draws itself once.
      if (this._pvPlugged === false && plugged) {
        r.hero.setAttribute("data-plugin", "");
        clearTimeout(this._pvPlugTimer);
        this._pvPlugTimer = setTimeout(() => r.hero.removeAttribute("data-plugin"), 1600);
      }
      this._pvPlugged = plugged;
      // Estimated battery level (EV Ledger 0.17): tooltip; the tag comes from the dashboard card.
      const battery = this._so?.("battery");
      if (r.target) r.target.hidden = !(plugged || charging);
      const estimated = !!this._socEst;
      this._attrSet(r.ring, "data-est", estimated);
      if (r.ring) r.ring.title = estimated ? "Batteriniveauet er anslået ud fra den seneste kendte værdi" : "";

      // Notes under the hero: only when something needs attention.
      const notes = [];
      if (hold) notes.push({ tone: "info", icon: "mdi:flash", text: "<b>Lad nu gælder, til bilen tages fra</b>", side: "Skift plan under Opladning", fold: "charge" });
      if (battery && battery.state === "unavailable") notes.push({ tone: "warn", icon: "mdi:car-off", text: "<b>Bilen svarer ikke lige nu</b>", side: "Viser de sidst kendte værdier" });
      const tires = Object.values(m.tpms?.tires || {});
      if (tires.some((t) => t && (t.tone === "warn" || t.tone === "crit"))) {
        notes.push({ tone: tires.some((t) => t?.tone === "crit") ? "crit" : "warn", icon: "mdi:car-tire-alert", text: `<b>Dæktryk</b> · ${tpvEsc(r.tpmsSum?.textContent || "tjek dækkene")}`, fold: "tpms" });
      }
      const pending = Number(this._pvState(this._id?.("charges_needing_price") || ids.pending_review)?.state) || 0;
      if (pending > 0) notes.push({ tone: "warn", icon: "mdi:cash-edit", text: `<b>${pending} ${pending === 1 ? "opladning mangler" : "opladninger mangler"} pris</b>`, side: "Tryk for at rette", more: "charges_needing_price" });
      if (r.scLate && !r.scLate.hidden && r.scLate.textContent) notes.push({ tone: "warn", icon: "mdi:clock-alert-outline", text: tpvEsc(r.scLate.textContent), fold: "charge" });
      const notesHtml = notes.map((n) => `<button type="button" class="pv-note" data-tone="${n.tone}"${n.fold ? ` data-pvgo="${n.fold}"` : ""}${n.more ? ` data-more="${n.more}"` : ""}>${tpvIcon(n.icon)}<span>${n.text}</span>${n.side ? `<small>${tpvEsc(n.side)}</small>` : ""}</button>`).join("");
      if (pv.notes.dataset.sig !== notesHtml) { pv.notes.dataset.sig = notesHtml; pv.notes.innerHTML = notesHtml; }

      // What matters right now decides which sections stand open.
      const tripActive = tpvOn(csa.trip_active);
      const climate = this._ccState?.("climate");
      const climateOn = !!climate && !["off", "unknown", "unavailable"].includes(climate.state);
      const rs = this._rs?.();
      const nowS = Math.floor(Date.now() / 1000);
      const warming = !!rs && rs.stopS > nowS;
      const soon = !!rs?.next && rs.next.start - nowS < 12 * 3600 && rs.next.goal > nowS;
      const tyreState = this._pvState(ids.tyres);
      const tyreDue = tpvOn(tyreState?.attributes?.suggestion) || tpvOn(tyreState?.attributes?.reminder);
      const month = new Date().getMonth() + 1;
      const rel = {
        charge: plugged || charging || hold || tripActive,
        climate: climateOn || warming || soon,
        map: away,
        tpms: tires.some((t) => t && (t.tone === "warn" || t.tone === "crit")),
        tyres: tyreDue || TPV_TYRE_MONTHS.has(month),
        // The history stands open on a wide screen; on the phone it is one line until tapped.
        history: (this._r.wrap?.offsetWidth || 0) >= 900,
      };
      for (const [key, value] of Object.entries(rel)) {
        this._pvRel[key] = value;
      }
      // Public charging opens by itself after a charge away from home (or one still missing its price).
      const last = this._pvState(this._id?.("last_charge") || ids.last_charge)?.attributes || {};
      const lastEnd = Date.parse(last.ended_at || last.started_at || "");
      const awayCharge = !!last.location_kind && last.location_kind !== "home" && Number.isFinite(lastEnd) && Date.now() - lastEnd < TPV_AWAY_CHARGE_DAYS * 864e5;
      const pcRel = awayCharge || pending > 0;
      if (this._pvPcRel !== pcRel) { this._pvPcRel = pcRel; if (r.pc) { this._pcOpen = pcRel; this._hide("pcBody", !pcRel); this._attrSet("pcHead", "aria-expanded", String(pcRel)); } }

      // One line for each section while it is folded.
      const f = this._format();
      const chargeSum = [
        hold ? "Lad nu til bilen tages fra" : charging ? `Lader · ${r.power?.dataset.pvTo || r.power?.textContent || ""}` : plugged ? "Kabel i" : "Ikke tilsluttet",
        r.scSub?.textContent && r.scSub.textContent !== "—" ? r.scSub.textContent : r.chargeSub?.textContent,
      ].filter((x) => x && x !== "—").join(" · ");
      const target = this._qcTemp ?? (climate?.attributes?.temperature != null ? Number(climate.attributes.temperature) : null);
      const rsLine = rs ? this._rsLine(rs) : "";
      const climateSum = [climateOn ? `Tændt · ${target != null ? `${f.number(target, 1)} °C` : ""}` : "Slukket", rsLine ? `Klar kl.: ${rsLine}` : null].filter(Boolean).join(" · ");
      const tyreSum = tyreState && known(tyreState) ? `${tyreState.state} på${tyreDue ? " · tid til hjulskifte" : ""}` : "";
      // A number may still be counting: the summaries use the value it is heading for.
      const fin = (el) => el?.dataset?.pvTo || el?.textContent || "";
      const cst2 = this._pvState(pv.commuteEntity);
      const ca2 = cst2?.attributes || {};
      const commuteSum = ca2.safe_option?.day_name
        ? `Tryg: ${ca2.safe_option.day_name.toLowerCase()} kl. ${ca2.safe_option.hour} (${Number(ca2.safe_option.price || 0).toFixed(2).replace(".", ",")} kr) · Billigst: ${ca2.cheapest_option?.day_name?.toLowerCase() || ""}`
        : (ca2.dest_label || "Opsæt rute");
      const tst2 = this._pvState(pv.tyreEntity);
      const ta2 = tst2?.attributes || {};
      const actTyre = (ta2.sets || []).find((x) => x.active) || (ta2.sets || [])[0];
      const tyreSum2 = actTyre
        ? `${actTyre.kind === "winter" ? "❄️" : "☀️"} ${actTyre.name} · ${Number(actTyre.km_total || 0).toLocaleString("da-DK")} km${actTyre.wh_per_km ? ` · ${actTyre.wh_per_km} Wh/km` : ""}`
        : tyreSum;
      const sums = {
        commute: commuteSum,
        charge: chargeSum,
        climate: climateSum,
        map: r.mapMetaText?.textContent || "",
        tpms: [r.tpmsSum?.textContent, tires.filter(Boolean).map((t) => t.text).join(" · ")].filter((x) => x && x !== "—").join(" · "),
        tyres: tyreSum2,
        history: [fin(r.month) && fin(r.month) !== "—" ? `${fin(r.month)} denne måned` : null, fin(r.lcPrice) && fin(r.lcPrice) !== "—" ? `seneste opladning ${fin(r.lcPrice)}` : null].filter(Boolean).join(" · "),
      };
      // EV Ledger 2.x: the three main buttons stand once, right under the car. The section below keeps the plan itself.
      const v2 = evIsV2(this._hass, cs);
      const onTop = v2 && plugged && !!customElements.get("evledger-commute-card");
      if (pv.dash.classList.contains("pv-onebar") !== onTop) pv.dash.classList.toggle("pv-onebar", onTop);
      for (const [key, sec] of Object.entries(pv.folds)) {
        const hidden = key === "tyres" ? !!r.tyres?.hidden : key === "map" ? !this._loc() : key === "charge" ? !(plugged || charging || hold || tripActive) : key === "commute" ? v2 : false;
        if (sec.hidden !== hidden) sec.hidden = hidden;
        const el = pv.sums[key];
        if (el && el.textContent !== (sums[key] || "")) el.textContent = sums[key] || "";
      }
      this._pvFolds();

      // Saving line near "Lad nu".
      if (pv.save) {
        const plan = this._pvState(ids.next_charge_start)?.attributes || {};
        const cost = this._pvState(ids.planned_cost);
        const res = tpvSaving({ plan: { ...plan, alternatives: cost?.attributes?.alternatives, default_mode: this._sc("charge_mode")?.attributes?.default_mode },
          plannedCost: cost?.state, plannedEnergy: this._pvState(ids.planned_energy)?.state, mode: this._sc("charge_mode")?.state });
        const kr = (n) => `ca. ${f.number(n, 0)} kr.`;
        const clock = (ms) => (Number.isFinite(ms) ? f.time(new Date(ms)) : null);
        const parts = [];
        if (res?.more) parts.push(res.more.charging ? `Lader du nu, koster det <b>${kr(res.more.amount)} mere</b> end planen.`
          : `Venter du${clock(res.more.at) ? ` til kl. ${clock(res.more.at)}` : " på planen"}, sparer du <b>${kr(res.more.amount)}</b> mod at lade nu.`);
        if (res?.wait) parts.push(`Venter du med resten til en billigere dag${res.wait.at && f.relativeDay ? ` (${f.relativeDay(new Date(res.wait.at))})` : ""}, sparer du yderligere <b>${kr(res.wait.amount)}</b>`);
        const html = parts.length ? `${tpvIcon(res?.more?.charging ? "mdi:cash-plus" : "mdi:piggy-bank-outline")}<span>${parts.join(" ")}</span>` : "";
        if (pv.save.dataset.sig !== html) { pv.save.dataset.sig = html; pv.save.innerHTML = html; }
        pv.save.hidden = !html || !plugged;
        this._attrSet(pv.save, "data-tone", res?.more?.charging ? "warn" : null);
      }

      if (pv.nl) this._pvNotify();

      // Climate section: inside temperature, target with ±, power and "Klar kl.".
      const cl = (name) => this.shadowRoot.querySelector(`[data-pvcl="${name}"]`);
      if (cl("inside")) {
        cl("inside").textContent = m.hero?.inside || "—";
        cl("target").textContent = target != null ? `${f.number(target, 1)} °C` : "—";
        this._attrSet(cl("power"), "data-on", climateOn);
        cl("powerText").textContent = climateOn ? "Sluk" : "Tænd";
        cl("line").textContent = [`Ude ${m.hero?.outside || "—"}`, rsLine ? `Klar kl.: ${rsLine}` : "Klar kl. er ikke planlagt"].join(" · ");
      }

      this._pvReport();
    }

    /* ------------------------------------------------------------ the finished charge report */

    /** The report entity: charge_report from the config, or EV Ledger's binary_sensor.<car>_charge_report (cached per registry). */
    _pvReportId() {
      const registry = this._hass?.entities;
      if (this._pvCrId !== undefined && this._pvCrIdSrc === registry && this._pvCrIdCfg === this._cfg) return this._pvCrId;
      this._pvCrId = crReportId({ explicit: this._pvCrCfg, scIds: this._cfg?.smart_charge ? this._scIds() : {}, registry, anchor: this._cfg?.smart_charge, states: this._hass?.states });
      this._pvCrIdSrc = registry; this._pvCrIdCfg = this._cfg;
      return this._pvCrId;
    }

    /** The report entity is not one the dashboard card watches: a change of it alone must redraw the card too. */
    _statesChanged() {
      const changed = super._statesChanged();
      const id = this._pv ? this._pvReportId() : null;
      const st = id ? this._hass?.states?.[id] : undefined;
      if (st === this._pvCrSeen) return changed;
      this._pvCrSeen = st;
      return true;
    }

    /** Shown only while the report is on; drawn again only when the report (or the width class or locale) changes. */
    _pvReport() {
      const cr = this._pv?.cr;
      if (!cr) return;
      const id = this._pvReportId();
      const st = id ? this._pvState(id) : undefined;
      const model = crModel(st, { name: this._cfg?.name });
      cr.model = model;
      if (!model) {
        if (!cr.sec.hidden) cr.sec.hidden = true;
        if (cr.dlg.open) { cr.dlg.close?.(); cr.dlg.removeAttribute("open"); }
        cr.sig = "";
        return;
      }
      const f = this._format();
      const phone = (this._r.wrap?.offsetWidth || 1000) < 700;
      const sig = JSON.stringify([st.attributes, phone, f.lang, f.numberLocale, f.timeZone, f.hour12]);
      const appear = cr.sec.hidden;
      if (cr.sig !== sig) {
        cr.sig = sig;
        cr.sec.innerHTML = crHtml(model, f, { phone });
        cr.sec.dataset.tone = model.reached ? "ok" : "warn";
        cr.sec.dataset.phase = model.phase;
        if (cr.dlg.open) cr.body.innerHTML = crDetailHtml(model, f);
      }
      if (appear) cr.sec.hidden = false;
      if (appear || this._pvEntering) growBars(cr.sec.querySelector(".pv-cr-plot"), "[data-gr]", 120, "y", 14);
    }

    _pvReportOpen() {
      const cr = this._pv?.cr;
      if (!cr?.model) return;
      cr.body.innerHTML = crDetailHtml(cr.model, this._format());
      if (typeof cr.dlg.showModal === "function") { if (!cr.dlg.open) cr.dlg.showModal(); } else cr.dlg.setAttribute("open", "");
    }

    _pvFolds() {
      for (const [key, sec] of Object.entries(this._pv?.folds || {})) {
        const open = !!this._pvOpen[key];
        if (sec.hasAttribute("data-open") !== open) {
          sec.toggleAttribute("data-open", open);
          sec.querySelector(".pv-fh")?.setAttribute("aria-expanded", String(open));
          // The map was laid out while folded away: let it measure itself again.
          if (open && key === "map") setTimeout(() => { this._map?.requestUpdate?.(); window.dispatchEvent(new Event("resize")); }, 450);
        }
      }
    }

    /** The target temperature follows the ± taps at once, before the car answers. */
    _applyCarControls() {
      super._applyCarControls();
      const el = this.shadowRoot.querySelector('[data-pvcl="target"]');
      const climate = this._ccState?.("climate");
      const target = this._qcTemp ?? (climate?.attributes?.temperature != null ? Number(climate.attributes.temperature) : null);
      if (el) el.textContent = target != null ? `${this._format().number(target, 1)} °C` : "—";
    }

    /* ------------------------------------------------------------ input */

    /** The dashboard card already confirms leaving "Lad nu" itself from EV Ledger 0.17 on; then this card leaves it to it. */
    _pvParentConfirms() {
      if (this._pvParentHold === undefined) {
        const src = [Base.prototype._chooseMode, Base.prototype._onClick].map((fn) => (typeof fn === "function" ? fn.toString() : "")).join("");
        this._pvParentHold = src.includes("manual_hold");
      }
      return this._pvParentHold;
    }

    /* ------------------------------------------------------------ price chart */

    _applySmart(sc) {
      super._applySmart(sc);
      if (this._pv && sc) this._pvChart(sc);
    }

    /** The plan's prices as soft rounded bars: planned quarters in the theme accent, "nu", Klar kl., hours, min and max. */
    _pvChart(sc) {
      const box = this._r.scChart;
      if (!box || !Array.isArray(sc.chart)) return;
      const t0 = sc.win?.t0 instanceof Date ? sc.win.t0.getTime() : Number(sc.win?.t0);
      const t1 = sc.win?.t1 instanceof Date ? sc.win.t1.getTime() : Number(sc.win?.t1);
      const po = overlay(sc.plans || [], sc.win?.t0, sc.win?.t1);
      const sig = JSON.stringify([sc.chart, sc.marks, sc.limitLine, po.html, Math.floor(t0 / 60000)]);
      if (box.dataset.pvsig === sig && box.querySelector(".pvc")) return;
      box.dataset.pvsig = sig;
      if (!sc.chart.length) { box.innerHTML = ""; return; }
      const f = this._format();
      const prices = sc.chart.map((b) => tpvBarPrice(b.title));
      const known = prices.filter((p) => p != null);
      const lo = known.length ? Math.min(...known) : null; const hi = known.length ? Math.max(...known) : null;
      const iLo = lo != null && hi - lo >= 0.05 ? prices.indexOf(lo) : -1; const iHi = iLo >= 0 ? prices.indexOf(hi) : -1;
      const edge = (left) => (left < 7 ? ' data-edge="l"' : left > 93 ? ' data-edge="r"' : "");
      const bars = sc.chart.map((b, i) => {
        const cls = ["pvc-b", b.on ? "on" : "", b.late ? "late" : "", b.over ? "over" : "", b.dear ? "dear" : "", b.est ? "est" : ""].filter(Boolean).join(" ");
        const label = i === iLo || i === iHi ? `<em class="${i === iLo ? "lo" : "hi"}"${edge(b.left + b.width / 2)}>${f.number(prices[i], 2)} kr</em>` : "";
        return `<i class="${cls}" data-gr="y" style="left:${b.left.toFixed(2)}%;width:max(calc(${b.width.toFixed(2)}% - 2px),1px);height:${(Math.max(0.04, b.h) * 88).toFixed(1)}%">${label}</i>`;
      }).join("");
      const at = (left) => (Number.isFinite(t0) && Number.isFinite(t1) ? new Date(t0 + (left / 100) * (t1 - t0)) : null);
      const marks = (sc.marks || []).map((m) => {
        const d = at(m.left);
        const text = `${m.kind === "trip" ? "Afgang" : "Klar"}${d ? ` ${f.time(d)}` : ""}`;
        return `<span class="pvc-mark ${m.kind}" style="left:${m.left.toFixed(2)}%"${m.left < 30 ? ' data-edge="l"' : ""}><b>${tpvEsc(text)}</b></span>`;
      }).join("");
      const lim = sc.limitLine ? `<span class="pvc-lim" style="bottom:${(sc.limitLine.h * 88).toFixed(1)}%"><span>Senere ca. ${tpvEsc(sc.limitLine.label)}</span></span>` : "";
      const grid = [88, 44].map((y) => `<span class="pvc-grid" style="bottom:${y}%"></span>`).join("");
      const ticks = Number.isFinite(t0) && Number.isFinite(t1) ? tpvHourTicks(t0, t1, (this._r.wrap?.offsetWidth || 1000) < 700 ? 5 : 8) : [];
      const axis = `<div class="pvc-ax" aria-hidden="true"><span class="n" style="left:0">nu</span>${ticks.map((x) => `<span style="left:${x.left.toFixed(2)}%">${String(x.h).padStart(2, "0")}</span>`).join("")}</div>`;
      box.innerHTML = `<div class="pvc" role="img" aria-label="Priser og ladetider">${grid}${bars}${lim}${marks}<span class="pvc-now" aria-hidden="true"></span></div>${axis}${po.html ? `<div class="ppo" style="--ppo-b:0px">${po.html}</div>` : ""}`;
      const layer = box.querySelector(".ppo");
      if (layer) mountTick(layer, po);
      if (this._pvEntering) growBars(box);
    }

    /** The hover/tap point sits on top of the new, taller bars. */
    _scPoint(fraction) {
      const point = super._scPoint(fraction);
      const bars = this._scBars;
      if (!point || !this._pv || !bars?.length) return point;
      const x = fraction * 100;
      const bar = bars.find((b) => x >= b.left && x < b.left + b.width) || bars.reduce((a, b) => (Math.abs(b.left + b.width / 2 - x) < Math.abs(a.left + a.width / 2 - x) ? b : a));
      return { ...point, y: 1 - Math.max(0.04, bar.h) * 0.88, color: bar.on ? "var(--tdc-blue)" : point.color };
    }

    /* ------------------------------------------------------------ phone messages */

    _pvNotify() {
      const nl = this._pv.nl;
      const sw = this._sc("confirm_on_phone");
      const show = !!sw && sw.state !== "unavailable";
      nl.hidden = !show;
      if (!show) return;
      const q = (k) => nl.querySelector(`[data-pvn="${k}"]`);
      const text = (k, v) => { const el = q(k); if (el && el.textContent !== v) el.textContent = v; };
      const info = this._sc("notify_plan");
      const infoOn = info && info.state !== "unavailable" ? info.state === "on" : null;
      q("info").hidden = infoOn == null;
      q("info").setAttribute("aria-checked", String(!!infoOn));
      text("infoS", infoOn ? "Du får en besked, når planen er lagt eller ændret." : "Slået fra – du får ingen besked om planen.");
      const confirmOn = sw.state === "on";
      q("confirm").setAttribute("aria-checked", String(confirmOn));
      text("confirmS", confirmOn ? "Planen starter først, når du har sagt ja på mobilen." : "Planen starter af sig selv uden at spørge.");
      const phones = Array.isArray(sw.attributes?.phones) ? sw.attributes.phones : [];
      const send = this._sc("send_plan");
      const canSend = !!phones.length && !!send && send.state !== "unavailable";
      q("send").hidden = !canSend;
      const armed = this._armed === "pv:send";
      this._attrSet(q("send"), "data-armed", armed);
      text("sendS", armed ? "Tryk igen for at sende planen til mobilen." : "Send den nuværende plan til mobilen igen.");
      text("sendGo", armed ? "Send nu" : "Send");
      text("phonesT", phones.length ? `Sendes til ${phones.length} ${phones.length === 1 ? "mobil" : "mobiler"}` : "Ingen mobiler valgt");
      const names = phones.map(tpvPhoneName).filter(Boolean).join(", ");
      text("phonesS", phones.length ? `${names || "Valgt i EV Ledger"} · tryk for at vælge` : "Vælg mobiler i EV Ledger under Konfigurer.");
    }

    _pvClick(event) {
      const target = event.target?.closest?.("[data-pvfold],[data-pvgo],[data-pvhold],[data-pvclmore],[data-pvsend],[data-pvphones],[data-scmode],[data-pvcr]");
      if (!target) {
        if (event.target === this._pv?.dlg) { this._pv.dlg.close?.(); event.stopImmediatePropagation(); }
        if (event.target === this._pv?.cr?.dlg) { this._pv.cr.dlg.close?.(); event.stopImmediatePropagation(); }
        return;
      }
      const ds = target.dataset;
      if (ds.pvcr) {
        event.stopImmediatePropagation();
        if (ds.pvcr === "close") { this._pv.cr.dlg.close?.(); this._pv.cr.dlg.removeAttribute("open"); }
        else this._pvReportOpen();
        return;
      }
      if (ds.pvsend != null) {
        event.stopImmediatePropagation();
        // Second tap sends: the first only asks (4 s, like the card's other confirms).
        if (this._armed === "pv:send") { this._disarm(false); this._scCall("send_plan", "button", "press"); }
        else { this._disarm(false); this._armed = "pv:send"; clearTimeout(this._armTimer); this._armTimer = setTimeout(() => this._disarm(true), 4000); }
        this._pvNotify();
        return;
      }
      if (ds.pvphones != null) {
        event.stopImmediatePropagation();
        // The phones are chosen in EV Ledger's own options.
        const path = "/config/integrations/integration/evledger";
        try { window.history.pushState(null, "", path); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); } catch (e) { /* not in HA */ }
        return;
      }
      if (ds.pvfold || ds.pvgo) {
        event.stopImmediatePropagation();
        const key = ds.pvfold || ds.pvgo;
        const open = !!this._pvOpen[key];
        this._pvOpen[key] = ds.pvgo ? true : !open;
        this._pvFolds();
        if (ds.pvgo) this._pv.folds[key]?.scrollIntoView?.({ behavior: "smooth", block: "start" });
        return;
      }
      if (ds.pvclmore != null) {
        event.stopImmediatePropagation();
        const id = this._ccTarget("climate");
        if (id) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } }));
        return;
      }
      if (ds.pvhold) {
        event.stopImmediatePropagation();
        const mode = this._pvHoldMode;
        this._pvHoldMode = null;
        this._pv.dlg.close?.(); this._pv.dlg.removeAttribute("open");
        // The answer here is the confirmation: no second "tap again" after it.
        if (ds.pvhold === "switch" && mode) { this._armed = `mode:${mode}`; this._chooseMode(mode); }
        return;
      }
      // A plan change while "Lad nu" holds until the car is unplugged: ask first.
      if (ds.scmode && this._pvHold && !this._pvParentConfirms() && this._sc("charge_mode")?.state !== ds.scmode) {
        event.stopImmediatePropagation();
        this._pvHoldMode = ds.scmode;
        const label = target.querySelector("span")?.textContent || ds.scmode;
        const b = this._pv.dlg.querySelector("[data-pvmode]");
        if (b) b.textContent = label;
        if (typeof this._pv.dlg.showModal === "function") this._pv.dlg.showModal(); else this._pv.dlg.setAttribute("open", "");
      }
    }
  };
}

const TPV_Base = customElements.get(TPV_BASE_TAG);
if (TPV_Base && !customElements.get(TPV_TAG)) customElements.define(TPV_TAG, definePremium(TPV_Base));
window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === TPV_TAG)) {
  window.customCards.push({
    type: TPV_TAG,
    name: "TH Tesla Premium Card",
    description: `Tesla-siden som én samlet flade: bilen i midten, sektioner der folder sig ud, når de er aktuelle v${TPV_VERSION}`,
    preview: false,
    documentationURL: "https://github.com/MRDonnii/ha-smart-home-cards/tree/main/src/cards/th-tesla-premium-card",
  });
}
