/**
 * The front page's compact charge popup (Claude AI, 2026-12-04; user: the old one, the whole Tesla charge layout, was
 * "lidt voldsom"). One calm glass card: the battery ring and what the plan does, Lad nu and Stop, the plan to charge
 * after, one line on what waiting saves, and a link to the whole plan. Used by ha-tesla-glance-card and the car tile in
 * ha-home-status-grid-card when the car is plugged in.
 *
 * Everything that can start or stop the charger takes a second tap within a few seconds (as in th-tesla-dashboard-card).
 * While EV Ledger 0.17 holds Lad nu / Pause until the car is unplugged (`manual_hold` on the charge status), another plan
 * asks first, with th-tesla-dashboard-card's wording (ttdHoldInfo / ttdHoldLine / ttdHoldAsk there; keep them alike).
 *
 * Body-level popup: it lies outside Home Assistant's app element, so a more-info from inside is sent on to the app, and
 * the sheet is built once and updated in place (no innerHTML redraw of tapped controls: WebKit scroll jump).
 */

import { EV_MODE_NAMES, evDoubleTap, evErrorText, evLit, evMode, evOption, evSmartMode, evStatusText } from "./ev-words.js";

export const SHEET_ARM_MS = 4000;
const SHEET_PENDING_MS = 8000;
const SHEET_CLOSE_MS = 200;

const MODE_LABELS = {
  ...EV_MODE_NAMES, fixed: "Fast tid",
  weekly: "Ugeplan", week_plan: "Ugeplan", schedule: "Ugeplan", solar: "Solstrøm",
};
const MODE_ICONS = {
  smart: "mdi:piggy-bank-outline",
  fixed: "mdi:clock-time-four-outline",
  now: "mdi:lightning-bolt",
  price_cap: "mdi:cash-lock",
  off: "mdi:stop",
  manual: "mdi:hand-back-right-outline",
  weekly: "mdi:calendar-clock",
  week_plan: "mdi:calendar-clock",
  schedule: "mdi:calendar-clock",
  solar: "mdi:solar-power",
};
const MODE_ORDER = ["smart", "fixed", "now", "price_cap", "off", "manual"];
const STATUS = {
  charging: ["Lader", "ok"], waiting: ["Venter på billig strøm", "info"], starting: ["Starter", "info"], paused: ["Stoppet", "warn"],
  done: ["Færdig", "ok"], awaiting_confirmation: ["Venter på din godkendelse", "warn"], manual: ["Du styrer selv", "muted"],
  plan_only: ["Kun plan", "muted"], disconnected: ["Ikke sat til", "warn"], other_car: ["Anden bil i laderen", "muted"],
  stopped_externally: ["Stoppet fra bilen eller appen", "warn"], not_responding: ["Laderen svarer ikke", "crit"], unknown: ["Ukendt", "muted"],
  // EV Ledger Server's own status names (sensor.<car>_charge_status).
  not_plugged: ["Ikke sat til", "warn"], waiting_cheap: ["Venter på billig strøm", "info"], waiting_cheap_or_solar: ["Venter på sol eller billig strøm", "info"],
  waiting_solar: ["Venter på solstrøm", "info"], target_reached: ["Færdig", "ok"], user_started: ["Lader", "ok"],
  scheduled_charging: ["Lader", "ok"], deadline_guard: ["Lader", "ok"], charging_now: ["Lader", "ok"],
};
// Statuses that mean the cable is out (EV Ledger Server 0.25.47+ "not_plugged", the older integration's "disconnected").
const UNPLUGGED_STATUS = new Set(["not_plugged", "disconnected"]);

export const sheetModeLabel = (mode) => MODE_LABELS[mode]
  || String(mode || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** EV Ledger 0.17's hold (Lad nu / Pause until the car is unplugged): { mode, label, unplug, back } or null. */
export function sheetHoldInfo(attrs) {
  const held = evMode(attrs?.manual_hold);
  if (held !== "now" && held !== "off") return null;
  return { mode: held, label: sheetModeLabel(held), unplug: attrs.hold_until === "unplug", back: attrs.hold_return_mode ? String(attrs.hold_return_mode) : "" };
}

/** The hold in one line: "Lad nu gælder, til bilen tages fra · derefter Billigst". */
export function sheetHoldLine(hold) {
  if (!hold) return "";
  const head = hold.unplug ? `${hold.label} gælder, til bilen tages fra` : `${hold.label} er valgt af dig`;
  return hold.unplug && hold.back && hold.back !== hold.mode ? `${head} · derefter ${sheetModeLabel(hold.back)}` : head;
}

/** The question before another plan ends the hold: { why, ask, yes, no, note }. */
export function sheetHoldAsk(hold, option) {
  const name = sheetModeLabel(option);
  const charging = hold.mode === "now";
  const why = charging ? "Bilen lader nu, fordi du trykkede Lad nu." : "Ladningen er stoppet, fordi du trykkede Stop.";
  let ask; let yes = `Ja, skift til ${name}`;
  if (option === "now") { ask = "Vil du starte ladningen nu?"; yes = "Ja, lad nu"; }
  else if (option === "off") { ask = "Vil du stoppe ladningen?"; yes = "Ja, stop ladningen"; }
  else if (option === "manual") ask = charging ? "Vil du stoppe og styre laderen selv?" : "Vil du styre laderen selv i stedet?";
  else ask = charging ? `Vil du stoppe og lade EV Ledger styre efter ${name}?` : `Vil du lade EV Ledger styre efter ${name} i stedet?`;
  return { why, ask, yes, no: charging ? "Nej, fortsæt ladningen" : "Nej, lad den være stoppet", note: hold.unplug ? `Trykker du nej, gælder ${hold.label} stadig, til bilen tages fra.` : "" };
}

/** The ids EV Ledger names after its plan select (English entity ids). */
export function sheetIds(mode) {
  const m = /^select\.(.+)_charge_mode$/.exec(String(mode || ""));
  if (!m) return null;
  const p = m[1];
  return { mode, status: `sensor.${p}_charge_status`, start: `sensor.${p}_next_charge_start`, end: `sensor.${p}_next_charge_end`,
    cost: `sensor.${p}_planned_charge_cost`, energy: `sensor.${p}_planned_charge_energy`, target: `sensor.${p}_plan_target_soc`,
    // The quick choices (th-tesla-dashboard-card's TTD_SC_ROLES, same English ids).
    wait: `switch.${p}_wait_above_the_price_limit`, limit: `switch.${p}_price_limit_in_cheapest`, cheapDay: `switch.${p}_wait_for_a_cheaper_day`,
    targetSoc: `number.${p}_target_soc`, readyBy: `time.${p}_ready_by`, weekPlan: `switch.${p}_week_plan`, trip: `datetime.${p}_temporary_departure`,
    // The car's own "plugged in" sensor, when the card gives none (Tesla integrations name it <car>_plugged_in).
    plugged: `binary_sensor.${p}_plugged_in` };
}

const num = (v) => { const n = Number.parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : NaN; };
const kr = (v) => `${Math.round(v)} kr`;
const fmt = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–");
const hm = (t) => new Date(t).toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" });

/** "kl. 01:45", "i nat kl. 01:45", "i morgen kl. 07:00" or "fre kl. 01:45", seen from `now`. */
export function sheetWhen(t, now = Date.now()) {
  const a = new Date(now); const b = new Date(t);
  const diff = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
  if (diff <= 0) return `kl. ${hm(t)}`;
  if (diff === 1) return b.getHours() < 6 && a.getHours() >= 12 ? `i nat kl. ${hm(t)}` : `i morgen kl. ${hm(t)}`;
  return `${b.toLocaleDateString("da-DK", { weekday: "short" }).replace(".", "")} kl. ${hm(t)}`;
}

/**
 * What postponing saves, in one line, or null under 2 kr (Claude AI, 2026-12-04; user: show the price of charging now
 * before Lad nu is confirmed). In order:
 *  1. EV Ledger's price limit: kWh held back for a cheaper window (`limit_saving`, `limit_cheaper`).
 *  2. EV Ledger's own estimate for charging now (`alternatives.now` on the planned cost) against the plan's cost.
 *  3. Else the price slots (`prices` on next_charge_start) over the hours the car needs, at the charger's power.
 * `charging` = the car charges now outside the plan (Lad nu): the line says what the plan would have saved.
 */
export function sheetSaving({ plan, costState, energy, now = Date.now(), kw = 11, mode = "", charging = false } = {}) {
  const pa = plan?.attributes || {};
  const blocks = (Array.isArray(pa.blocks) ? pa.blocks : []).map((b) => ({ ...b, t: Date.parse(b.start), e: Date.parse(b.end) })).filter((b) => Number.isFinite(b.t));
  const kwh = Number.isFinite(num(energy)) && num(energy) > 0 ? num(energy) : blocks.reduce((a, b) => a + (num(b.kwh) || 0), 0);
  const planCost = Number.isFinite(num(costState?.state)) ? num(costState.state) : blocks.reduce((a, b) => a + (num(b.cost) || 0), 0);
  // 1. The price limit holds kWh back until a cheaper day.
  const limitSave = num(pa.limit_saving);
  const cheaper = (Array.isArray(pa.limit_cheaper) ? pa.limit_cheaper : []).map((w) => ({ ...w, t: Date.parse(w.start) })).filter((w) => Number.isFinite(w.t) && w.t > now);
  const best = cheaper.reduce((m, w) => (!m || num(w.saving) > num(m.saving) ? w : m), null);
  if (mode === "smart" && Number.isFinite(limitSave) && limitSave >= 2 && best && (num(pa.above_limit_kwh) || 0) >= 0.5) {
    return { kind: "wait", saving: limitSave, at: best.t, text: `Venter du til ${sheetWhen(best.t, now)}, sparer du ca. ${kr(limitSave)}` };
  }
  if (!(kwh > 0) || !Number.isFinite(planCost)) return null;
  // 2. EV Ledger's price for charging now.
  let nowCost = num(costState?.attributes?.alternatives?.now?.cost);
  // 3. The price slots over the next hours.
  if (!Number.isFinite(nowCost)) {
    const slots = (Array.isArray(pa.prices) ? pa.prices : []).map((x) => ({ t: Date.parse(x?.t ?? x?.start), p: num(x?.p ?? x?.price) })).filter((x) => Number.isFinite(x.t) && Number.isFinite(x.p)).sort((a, b) => a.t - b.t);
    const minutes = num(pa.slot_minutes) || 15;
    const until = now + (kwh / Math.max(1, kw)) * 3600000;
    const used = slots.filter((s) => s.t + minutes * 60000 > now && s.t < until);
    if (used.length) nowCost = kwh * (used.reduce((a, s) => a + s.p, 0) / used.length);
  }
  if (!Number.isFinite(nowCost)) return null;
  const diff = nowCost - planCost;
  if (!(diff >= 2)) return null;
  const first = blocks.find((b) => b.e > now) || blocks[0];
  if (charging) return { kind: "now", saving: diff, text: `Lader du efter planen i stedet, sparer du ca. ${kr(diff)}` };
  if (first && first.t > now) return { kind: "later", saving: diff, at: first.t, text: `Venter du til ${sheetWhen(first.t, now)}, sparer du ca. ${kr(diff)}` };
  return { kind: "now", saving: diff, text: `Lader du nu, koster det ca. ${kr(diff)} mere end planen` };
}

/**
 * EV Ledger's price limit question in one sentence (Claude AI, 2026-12-05; user: every "lad billigere senere" choice in the
 * popup). Shown on Billigst when energy lies above the limit and EV Ledger asks (`limit_ask`), or the plan waits with the
 * rest already, as on th-tesla-dashboard-card (its `relevant`). Returns null, or
 * { waiting, reach, above, saving, when, head, text }. `wait` / `limit` = the two switches' states ("on" / "off" / "").
 */
export function sheetLimit(pa = {}, { soc = NaN, mode = "", wait = "", limit = "", now = Date.now() } = {}) {
  if (mode !== "smart" || !wait || wait === "unavailable" || limit === "off") return null;
  const above = num(pa.above_limit_kwh) || 0;
  const waiting = wait === "on";
  if (!(above >= 0.5) || !(pa.limit_ask == null || pa.limit_ask === true || waiting)) return null;
  const reach = num(pa.limit_soc);
  const price = num(pa.price_limit);
  const cheaper = (Array.isArray(pa.limit_cheaper) ? pa.limit_cheaper : []).map((w) => ({ ...w, t: Date.parse(w.start) })).filter((w) => Number.isFinite(w.t) && w.t > now);
  const best = cheaper.reduce((m, w) => (!m || num(w.saving) > num(m.saving) ? w : m), null);
  const saving = Number.isFinite(num(pa.limit_saving)) ? num(pa.limit_saving) : best ? num(best.saving) : NaN;
  const when = best ? sheetWhen(best.t, now) : "det bliver billigere";
  const save = Number.isFinite(saving) && saving >= 1 ? ` – sparer ca. ${kr(saving)}` : "";
  const nothing = !Number.isFinite(reach) || (Number.isFinite(soc) && reach <= soc + 0.5);
  const at = Number.isFinite(price) ? ` for højst ${fmt(price, 2)} kr/kWh` : "";
  const kwh = `${fmt(above, above < 10 ? 1 : 0)} kWh`;
  const text = waiting
    ? `${nothing ? "Lader ikke nu" : `Lader til ${Math.round(reach)} % nu`} og tager de sidste ${kwh} ${best ? sheetWhen(best.t, now) : "når det bliver billigere"}${save}.`
    : `${nothing ? "Lad ikke nu" : `Lad til ${Math.round(reach)} % nu${at}`}, og vent med de sidste ${kwh} til ${when}${save}.`;
  return { waiting, reach: Number.isFinite(reach) ? reach : null, above, saving, when, head: waiting ? "Venter med resten" : "Vil du vente med resten?", text };
}

/** The sheet's settings from the Tesla popup config the cards already have (`popup:`) and the card's own fields. */
export function sheetConfig(popup = {}, extra = {}) {
  const e = popup.entities || {};
  const photos = popup.vehicle?.photos || {};
  return {
    name: extra.name || popup.name || "Bil",
    battery: extra.battery || e.battery,
    range: extra.range || e.range,
    charging: extra.charging || e.charging,
    // The car's "plugged in" sensor: the truth for every "sat til / lader" text in the sheet.
    plugged: extra.plugged || e.plugged_in || e.plugged || "",
    power: extra.power || e.charger_power || e.charging_rate,
    finish: extra.finish || e.charging_finish_time,
    smart_charge: extra.smart_charge || popup.smart_charge,
    navigation_path: extra.navigation_path || popup.navigation_path || "",
    image: extra.image || photos.charging || popup.vehicle?.image || "",
    max_kw: Number(extra.max_kw) || 11,
    // Optional quick car buttons (th-tesla-front-card): an object with carItems() and pressCar(key), and the car's page.
    car: extra.car || null,
    car_page: extra.car_page || "",
  };
}

/** A number that counts up on open and glides to new values (like huawei-solar-card's tween()). */
const tw = (key, v, d = 0) => `<span data-n="${key}" data-v="${v}" data-d="${d}">${fmt(0, d)}</span>`;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const R = 54; const CIRC = 2 * Math.PI * R;

const CSS = `
:host{all:initial;display:block;font-family:var(--paper-font-body1_-_font-family,Roboto,"Helvetica Neue",Arial,sans-serif);color:#f3f6fb;
  --ok:#34d399;--info:#60a5fa;--warn:#fbbf24;--crit:#f87171;--muted:#9aa4b2;--line:rgba(255,255,255,.09);--ac:var(--ok);-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box}
[hidden]{display:none !important}
.sheet{position:relative;overflow:hidden;border-radius:26px;padding:18px 18px 16px;
  background:radial-gradient(120% 70% at 18% 0%,color-mix(in srgb,var(--ac) 16%,transparent),transparent 60%),radial-gradient(90% 60% at 100% 100%,rgba(96,165,250,.10),transparent 70%),linear-gradient(180deg,rgba(24,30,42,.92),rgba(10,13,20,.94));
  border:1px solid rgba(255,255,255,.10);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 30px 80px rgba(0,0,0,.55),0 0 0 1px rgba(0,0,0,.3);
  -webkit-backdrop-filter:blur(22px) saturate(140%);backdrop-filter:blur(22px) saturate(140%);transition:--ac .6s}
.sheet::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(115deg,rgba(255,255,255,.07),transparent 28%)}
.grab{display:none;width:40px;height:5px;margin:-6px auto 10px;border-radius:3px;background:rgba(255,255,255,.22)}
header{display:flex;align-items:center;gap:10px;position:relative}
.ttl{flex:1;min-width:0;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ttl b{font-size:18px;font-weight:700;letter-spacing:.01em}
.chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:12.5px;font-weight:650;--c:var(--muted);color:color-mix(in srgb,var(--c) 85%,#fff);background:color-mix(in srgb,var(--c) 15%,transparent);border:1px solid color-mix(in srgb,var(--c) 32%,transparent)}
.chip i{width:7px;height:7px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c)}
.chip[data-tone=ok]{--c:var(--ok)}.chip[data-tone=info]{--c:var(--info)}.chip[data-tone=warn]{--c:var(--warn)}.chip[data-tone=crit]{--c:var(--crit)}
.chip[data-tone=ok] i{animation:blink 2.4s ease-in-out infinite}
.x{flex:none;display:grid;place-items:center;width:44px;height:44px;margin:-6px -6px -6px 0;border:0;border-radius:50%;background:rgba(255,255,255,.07);color:#dfe5ee;cursor:pointer;transition:background .2s,transform .15s}
.x:hover{background:rgba(255,255,255,.13)}.x:active{transform:scale(.92)}
.x svg{width:18px;height:18px}
.hero{display:flex;align-items:center;gap:18px;margin:16px 0 4px;position:relative}
.ring{position:relative;flex:none;width:132px;height:132px}
.ring::before{content:"";position:absolute;inset:14px;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--ac) 26%,transparent),transparent 70%);filter:blur(10px);opacity:.75}
.charging .ring::before{animation:breathe 3.2s ease-in-out infinite}
.ring svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
.ring .tr{fill:none;stroke:rgba(255,255,255,.08);stroke-width:9}
.ring .pr{fill:none;stroke:url(#evsG);stroke-width:9;stroke-linecap:round;stroke-dasharray:${CIRC.toFixed(2)};stroke-dashoffset:${CIRC.toFixed(2)};filter:drop-shadow(0 0 6px color-mix(in srgb,var(--ac) 60%,transparent));transition:stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)}
.ring .fl{fill:none;stroke:rgba(255,255,255,.85);stroke-width:3;stroke-linecap:round;stroke-dasharray:2 16;opacity:0;transition:opacity .4s}
.charging .ring .fl{opacity:.55;animation:flow 1.6s linear infinite}
.ring .mk{transition:stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)}
.ring .tg{stroke:#fff;stroke-width:3;stroke-linecap:round;opacity:.75}
.ring .s0{stop-color:color-mix(in srgb,var(--ac) 45%,#0b1220)}.ring .s1{stop-color:var(--ac)}
.ring .mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
.ring .soc{display:flex;align-items:baseline;font-variant-numeric:tabular-nums}
.ring .soc b{font-size:38px;font-weight:700;letter-spacing:-.02em}
.ring .soc small{font-size:16px;font-weight:600;margin-left:2px;color:#cbd3df}
.ring .soc .ca{font-size:13px;font-weight:600;color:var(--muted);margin-right:3px}
.ring .rg{margin-top:6px;font-size:12px;color:var(--muted)}
.ring .bolt{position:absolute;top:24px;left:50%;width:16px;height:16px;margin-left:-8px;color:var(--ac);opacity:0;transition:opacity .3s}
.charging .ring .bolt{opacity:1;animation:pulse 1.8s ease-in-out infinite}
.info{flex:1;min-width:0}
.big{margin:0;font-size:22px;font-weight:700;line-height:1.2;letter-spacing:-.01em}
.big em{font-style:normal;color:var(--ac)}
.sub{margin:6px 0 0;font-size:14.5px;line-height:1.35;color:#c9d1dc}
.sub2{margin:4px 0 0;font-size:13.5px;line-height:1.35;color:var(--muted)}
.hold{display:flex;align-items:center;gap:8px;margin:12px 0 0;padding:9px 12px;border-radius:14px;font-size:13.5px;font-weight:600;line-height:1.3;
  --hc:var(--warn);background:color-mix(in srgb,var(--hc) 12%,transparent);border:1px solid color-mix(in srgb,var(--hc) 34%,transparent)}
.hold[data-mode=off]{--hc:var(--crit)}
.hold svg{flex:none;width:17px;height:17px;color:var(--hc)}
.acts{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;margin-top:16px}
.act[hidden]{display:none}
.act{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;padding:10px 12px;border-radius:17px;cursor:pointer;
  font:inherit;font-size:16px;font-weight:700;color:#fff;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08);transition:transform .14s ease,background .25s,border-color .25s,box-shadow .25s}
.act svg{flex:none;width:20px;height:20px}
.act:active{transform:scale(.97)}
.act[data-act=now]{--b:var(--ok)}.act[data-act=smart]{--b:var(--info,#60a5fa)}
.act[data-act][aria-pressed=true]{background:linear-gradient(180deg,color-mix(in srgb,var(--b) 30%,transparent),color-mix(in srgb,var(--b) 14%,transparent));border-color:color-mix(in srgb,var(--b) 45%,transparent)}
.act[data-act=off]{--b:var(--crit)}
.act[aria-pressed=true]{box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 0 0 2px color-mix(in srgb,var(--b,#fff) 55%,transparent),0 0 22px -6px var(--b,#fff);cursor:default}
.act[aria-pressed=true]:active{transform:none}
.act[data-armed]{background:color-mix(in srgb,var(--b,#fff) 34%,rgba(0,0,0,.2));border-color:var(--b,#fff)}
.act[data-armed]::after,.mode[data-armed]::after{content:"";position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--b,#fff);transform-origin:left;animation:drain ${SHEET_ARM_MS}ms linear forwards}
.act[data-busy]{opacity:.7;cursor:progress}
.act:disabled{opacity:.45;cursor:default}.act:disabled:active{transform:none}
.save{display:flex;align-items:center;gap:8px;margin:10px 2px 0;font-size:13.5px;line-height:1.35;color:#d7f5e8}
.save svg{flex:none;width:17px;height:17px;color:var(--ok)}
.save[data-kind=now]{color:#fde7b0}.save[data-kind=now] svg{color:var(--warn)}
.save{flex-wrap:wrap;row-gap:8px}.save .svt{flex:1 1 150px;min-width:0}
/* A saving's own wait button, the confirmed "Sparer ca. 18 kr" and the way back (Claude AI, 2026-12-05). */
.sb{position:relative;overflow:hidden;flex:none;min-height:40px;padding:8px 14px;border-radius:13px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;--b:var(--ok);
  color:#fff;background:color-mix(in srgb,var(--b) 22%,transparent);border:1px solid color-mix(in srgb,var(--b) 50%,transparent);transition:transform .14s,background .25s}
.sb:active{transform:scale(.96)}.sb[data-back]{--b:var(--info);background:rgba(255,255,255,.06);border-color:var(--line)}
.sb[data-armed]{background:color-mix(in srgb,var(--b) 36%,transparent);border-color:var(--b)}
.sb[data-armed]::after{content:"";position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--b);transform-origin:left;animation:drain ${SHEET_ARM_MS}ms linear forwards}
.okc{display:inline-flex;align-items:center;gap:5px;flex:none;padding:5px 11px 5px 8px;border-radius:999px;font-size:13.5px;font-weight:700;color:#d1fae5;
  background:color-mix(in srgb,var(--ok) 20%,transparent);border:1px solid color-mix(in srgb,var(--ok) 45%,transparent);box-shadow:0 0 18px -8px var(--ok);animation:okpop .5s cubic-bezier(.2,.8,.2,1.3)}
.okc svg{width:16px;height:16px;color:var(--ok)}.okc svg path{stroke-dasharray:24;stroke-dashoffset:0;animation:draw .5s .15s ease-out backwards}
.act[data-done]{--b:var(--ok);cursor:default;color:#d1fae5;background:color-mix(in srgb,var(--ok) 18%,transparent);border-color:color-mix(in srgb,var(--ok) 45%,transparent);animation:okpop .5s cubic-bezier(.2,.8,.2,1.3)}
.act[data-done]:active{transform:none}.act[data-done] svg{width:18px;height:18px;color:var(--ok)}
.act[data-done] svg path{stroke-dasharray:24;animation:draw .5s .15s ease-out backwards}
.tlb{position:relative;width:100%;height:6px;margin:7px 0 1px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}
.tlb i{position:absolute;top:0;bottom:0;border-radius:3px;background:linear-gradient(90deg,color-mix(in srgb,var(--ok) 70%,#fff),var(--ok));box-shadow:0 0 8px color-mix(in srgb,var(--ok) 60%,transparent);
  transition:left .9s cubic-bezier(.2,.8,.2,1),width .9s cubic-bezier(.2,.8,.2,1),opacity .4s}
.tlb u{position:absolute;top:-1px;bottom:-1px;width:2px;margin-left:-1px;background:#fff;opacity:.8;transition:left .9s cubic-bezier(.2,.8,.2,1)}
.mo{display:inline-block;animation:morph .6s cubic-bezier(.2,.8,.2,1)}
.hint{margin:8px 2px 0;font-size:13px;color:var(--muted);text-align:center}
.hint:empty{margin:0}
.hint[data-tone=err]{color:var(--crit)}
.mh{margin:14px 2px 8px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
@media (max-width:360px){.modes{grid-template-columns:repeat(2,minmax(0,1fr))}}
.mode{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:0;min-height:42px;padding:0 8px;border-radius:12px;cursor:pointer;
  font:inherit;font-size:13.5px;font-weight:600;color:#dfe5ee;border:1px solid var(--line);background:rgba(255,255,255,.05);--b:var(--info);
  transition:transform .14s ease,background .25s,border-color .25s,color .25s}
.mode ha-icon{--mdc-icon-size:18px;flex:none;opacity:.88}
.mode span{overflow:hidden;text-overflow:ellipsis;line-height:1.15;text-align:center}
.mode svg{width:17px;height:17px;flex:none;opacity:.85}
.mode:active{transform:scale(.96)}
.mode[aria-checked=true]{color:#fff;background:color-mix(in srgb,var(--b) 24%,transparent);border-color:color-mix(in srgb,var(--b) 65%,transparent);box-shadow:0 0 16px -6px var(--b)}
.mode[aria-checked=true] ha-icon{color:var(--b);opacity:1}
.mode[data-armed]{outline:2px solid var(--warn);outline-offset:2px;background:color-mix(in srgb,var(--warn) 22%,transparent);border-color:var(--warn);color:#fff}
/* quick car buttons: compact, two taps each (the host card sends them, Bluetooth first) */
.car{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:8px;margin-top:12px}
.cb{position:relative;overflow:hidden;display:grid;justify-items:center;gap:3px;min-height:58px;padding:8px 4px;border-radius:15px;cursor:pointer;font:inherit;color:#fff;
  border:1px solid rgba(255,255,255,.10);background:rgba(255,255,255,.05);transition:transform .14s ease,background .25s,border-color .25s}
.cb:active{transform:scale(.96)}
.cb ha-icon{--mdc-icon-size:22px;color:var(--muted)}
.cb b{font-size:12.5px;font-weight:700;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.cb small{font-size:10.5px;color:var(--muted);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.cb[data-tone=on]{background:color-mix(in srgb,var(--info) 16%,transparent);border-color:color-mix(in srgb,var(--info) 40%,transparent)}.cb[data-tone=on] ha-icon{color:var(--info)}
.cb[data-tone=bad]{background:color-mix(in srgb,var(--warn) 15%,transparent);border-color:color-mix(in srgb,var(--warn) 45%,transparent)}.cb[data-tone=bad] ha-icon{color:var(--warn)}
.cb[data-tone=ok] ha-icon{color:var(--ok)}
.cb[data-armed]{border-color:var(--info)}
.cb[data-armed]::after{content:"";position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--info);transform-origin:left;animation:cbDrain ${SHEET_ARM_MS}ms linear forwards}
.cb[data-busy]{opacity:.7;pointer-events:none}
@keyframes cbDrain{to{transform:scaleX(0)}}
.links{display:flex}.links .more{flex:1}
.more{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:44px;margin-top:12px;padding:8px;border:0;border-top:1px solid var(--line);background:none;
  font:inherit;font-size:14px;font-weight:600;color:#cfe0ff;cursor:pointer}
.more svg{width:16px;height:16px;transition:transform .2s}.more:hover svg{transform:translateX(3px)}
.ask{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(8,11,18,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);animation:fade .2s ease}
.ask[hidden]{display:none}
.ask .bx{width:100%;max-width:400px;text-align:center;animation:pop .26s cubic-bezier(.2,.8,.2,1)}
.ask .ic{display:grid;place-items:center;width:54px;height:54px;margin:0 auto 12px;border-radius:18px;--hc:var(--warn);color:var(--hc);background:color-mix(in srgb,var(--hc) 16%,transparent)}
.ask .ic svg{width:28px;height:28px}
.ask .why{margin:0;font-size:15px;line-height:1.4;color:var(--muted)}
.ask h3{margin:8px 0 0;font-size:20px;line-height:1.3;font-weight:650;outline:none}
.ask .nt{margin:10px 0 0;font-size:13.5px;line-height:1.4;color:var(--muted)}
.ask .bt{display:grid;gap:10px;margin-top:18px}
.ask .bt button{min-height:54px;padding:10px 16px;border-radius:16px;font:inherit;font-size:16px;font-weight:650;cursor:pointer;transition:transform .14s}
.ask .bt button:active{transform:scale(.97)}
.ask .yes{color:#06140d;background:var(--ok);border:0}
.ask .no{color:#fff;background:rgba(255,255,255,.07);border:1px solid var(--line)}
/* The price limit question (EV Ledger "Vent over prisgrænsen"), the quick glance tiles and the cheaper-day switch. */
.lim{position:relative;margin:14px 0 0;padding:13px 14px 14px;border-radius:20px;--lc:var(--warn);
  background:linear-gradient(160deg,color-mix(in srgb,var(--lc) 15%,transparent),rgba(255,255,255,.03) 70%);border:1px solid color-mix(in srgb,var(--lc) 32%,transparent)}
.lim[data-waiting]{--lc:var(--ok)}
.lim .lh{display:flex;align-items:center;gap:8px;margin:0;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:color-mix(in srgb,var(--lc) 80%,#fff)}
.lim .lh svg{width:17px;height:17px;flex:none}
.lim .lt{margin:6px 0 0;font-size:15.5px;line-height:1.4;font-weight:550;color:#eef2f8}
.lim .lb{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.lim .act{min-height:50px;font-size:15px;border-radius:15px}
.act[data-wait=on]{--b:var(--ok)}.sw[data-armed]{box-shadow:0 0 0 2px var(--ok)}.act[data-wait=off]{--b:var(--info)}
.act[data-wait][aria-pressed=true]{background:color-mix(in srgb,var(--b) 20%,transparent);border-color:color-mix(in srgb,var(--b) 50%,transparent);box-shadow:inset 0 1px 0 rgba(255,255,255,.1)}
.warnl{display:flex;align-items:center;gap:8px;margin:10px 2px 0;font-size:13.5px;line-height:1.35;color:#fde7b0}
.warnl svg{flex:none;width:17px;height:17px;color:var(--warn)}
.gl{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}
.tl{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0;min-height:72px;padding:10px 12px;border-radius:16px;text-align:left;
  font:inherit;color:inherit;background:rgba(255,255,255,.045);border:1px solid var(--line);box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.tl.wide{grid-column:1 / -1}
button.tl{cursor:pointer;transition:background .2s,transform .14s}button.tl:hover{background:rgba(255,255,255,.075)}button.tl:active{transform:scale(.98)}
button.tl .go{position:absolute;top:10px;right:9px;width:16px;height:16px;color:var(--muted)}
.tk{font-size:11.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--muted)}
.tl b{font-size:20px;font-weight:700;letter-spacing:-.01em;font-variant-numeric:tabular-nums;white-space:nowrap}
.tl small{font-size:12.5px;color:#aeb7c4;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.st{display:flex;align-items:center;gap:6px;width:100%}
.st b{flex:1;text-align:center}
.st button{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.06);color:#fff;font:inherit;font-size:22px;font-weight:600;line-height:1;cursor:pointer;transition:background .2s,transform .12s}
.st button:active{transform:scale(.92)}.st button:disabled{opacity:.35;cursor:default}
.tl[data-pending] b{color:var(--warn)}
.ok{display:flex;align-items:center;gap:8px;margin:8px 0 0;padding:8px 8px 8px 12px;border-radius:14px;font-size:14px;font-weight:600;background:color-mix(in srgb,var(--warn) 12%,transparent);border:1px solid color-mix(in srgb,var(--warn) 34%,transparent)}
.ok span{flex:1;min-width:0}
.ok button{min-height:40px;padding:6px 14px;border-radius:12px;font:inherit;font-size:14px;font-weight:650;cursor:pointer}
.ok .no{color:#fff;background:rgba(255,255,255,.07);border:1px solid var(--line)}.ok .go{color:#06140d;background:var(--ok);border:0}
.cd{display:flex;align-items:center;gap:10px;margin-top:8px;padding:8px 8px 8px 12px;border-radius:16px;background:rgba(255,255,255,.035);border:1px solid var(--line)}
.cd>svg{flex:none;width:18px;height:18px;color:var(--info)}
.cd .cdt{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.cd .cdt b{font-size:14.5px;font-weight:650}.cd .cdt small{font-size:12.5px;line-height:1.3;color:#aeb7c4}
.sw{flex:none;position:relative;width:52px;height:44px;border:0;background:none;cursor:pointer;padding:0}
.sw::before{content:"";position:absolute;left:2px;right:2px;top:9px;height:26px;border-radius:13px;background:rgba(255,255,255,.14);transition:background .25s}
.sw i{position:absolute;top:12px;left:5px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.4);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.sw[aria-checked=true]::before{background:var(--ok)}.sw[aria-checked=true] i{transform:translateX(22px)}
.sw[data-busy]{opacity:.6}
.rv{animation:rise .55s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 70ms + 140ms)}
@keyframes okpop{0%{opacity:0;transform:scale(.8)}60%{opacity:1;transform:scale(1.05)}100%{transform:scale(1)}}
@keyframes draw{from{stroke-dashoffset:24}}
@keyframes morph{0%{opacity:0;transform:translateY(60%);filter:blur(3px)}100%{opacity:1;transform:none;filter:none}}
@keyframes rise{from{opacity:0;transform:translateY(8px)}}
@keyframes flow{to{stroke-dashoffset:-36}}
@keyframes breathe{0%,100%{opacity:.55;transform:scale(.96)}50%{opacity:.95;transform:scale(1.04)}}
@keyframes pulse{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.18);opacity:1}}
@keyframes blink{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes drain{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@keyframes fade{from{opacity:0}}
@keyframes pop{from{opacity:0;transform:scale(.94)}}
@media (max-width:600px){.sheet{border-radius:26px 26px 0 0;padding:14px 16px calc(14px + env(safe-area-inset-bottom,0px))}.grab{display:block}
  .ring{width:118px;height:118px}.ring .soc b{font-size:34px}.big{font-size:20px}.hero{gap:14px}.lim .lt{font-size:15px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important;transition:none !important}}
`;

const ICON = {
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11 15H6l7-14v8h5l-7 14z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 19h4V5h-4M6 19h4V5H6z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 17a2 2 0 0 0 2-2 2 2 0 0 0-2-2 2 2 0 0 0-2 2 2 2 0 0 0 2 2m6-9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h1V6a5 5 0 0 1 5-5 5 5 0 0 1 5 5v2zm-6-5a3 3 0 0 0-3 3v2h6V6a3 3 0 0 0-3-3"/></svg>',
  piggy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15 10a1 1 0 0 1 1 1 1 1 0 0 1-1 1 1 1 0 0 1-1-1 1 1 0 0 1 1-1M8 9h5V7H8zm14-1.5v6.97l-2.82.94L17.5 21H12v-2h-2v2H4.5S2 12.54 2 9.5 4.46 4 7.5 4h5c.91-1.21 2.36-2 4-2a1.5 1.5 0 0 1 1.5 1.5c0 .21-.04.4-.12.58-.14.34-.26.73-.32 1.15l2.27 2.27z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.59 16.58 13.17 12 8.59 7.41 10 6l6 6-6 6z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 3h-1V1h-2v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7v-2H5V8h14v3h2V5a2 2 0 0 0-2-2m-1.5 9.5L22 17l-4.5 4.5-1.41-1.41L18.17 18H13v-2h5.17l-2.08-2.09z"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 14h-2V9h2m0 9h-2v-2h2M1 21h22L12 2z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16m0-18a10 10 0 1 1 0 20 10 10 0 0 1 0-20m.5 5v5.25l4.5 2.67-.75 1.23L11 13V7z"/></svg>',
};

export class HaEvChargeSheet extends HTMLElement {
  setConfig(config) {
    this._cfg = { ...sheetConfig({}, {}), ...(config || {}) };
    this._ids = sheetIds(this._cfg.smart_charge);
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  get hass() { return this._hass; }

  disconnectedCallback() {
    clearTimeout(this._armTimer); clearTimeout(this._pendingTimer); clearTimeout(this._sendTimer); clearTimeout(this._tgtTimer);
  }

  _st(id) { return id ? this._hass?.states?.[id] : undefined; }

  _val(id) {
    const s = this._st(id)?.state;
    return s == null || s === "unknown" || s === "unavailable" ? "" : s;
  }

  _call(domain, service, data) {
    try {
      return Promise.resolve(this._hass?.callService?.(domain, service, data));
    } catch (err) {
      return Promise.reject(err);
    }
  }

  /** The plan's state, read once per update. */
  _model(now = Date.now()) {
    const c = this._cfg; const ids = this._ids || {};
    const statusObj = this._st(ids.status); const sa = statusObj?.attributes || {};
    const told = this._val(ids.status); const status = told === "target_reached" ? "done" : told; // EV Ledger 2.x and 0.x say the same with two names
    const modeObj = this._st(ids.mode);
    const mode = evMode(this._val(ids.mode));
    // "pause" and "off" are both Stop: one chip.
    const rawOpts = Array.isArray(modeObj?.attributes?.options) ? [...new Set(modeObj.attributes.options.map((o) => evMode(String(o))))] : [];
    const options = [...rawOpts].sort((a, b) => {
      const ia = MODE_ORDER.indexOf(a); const ib = MODE_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return 0;
    });
    // EV Ledger 0.17's estimated level between late car readings.
    const est = sa.battery_level_estimated === true && Number.isFinite(num(sa.battery_level));
    const soc = est ? num(sa.battery_level) : num(this._val(c.battery));
    const target = num(this._val(ids.target));
    const power = (() => {
      const o = this._st(c.power); const v = num(o?.state);
      if (!Number.isFinite(v)) return NaN;
      return String(o?.attributes?.unit_of_measurement || "").toLowerCase() === "w" ? v / 1000 : v;
    })();
    const chargingRaw = String(this._val(c.charging)).toLowerCase();
    const charging = status === "charging" || ["on", "charging", "true"].includes(chargingRaw) || (Number.isFinite(power) && power > 0.3 && status !== "paused");
    // Plugged in? The car's own sensor decides; without one, EV Ledger's "not plugged" status. Not plugged in, the plan
    // is only what WOULD happen if the car is plugged in (EV Ledger marks it plan_if_plugged).
    const plugObj = this._st(c.plugged) || this._st(ids.plugged);
    const plugRaw = String(plugObj?.state ?? "").toLowerCase();
    const plugKnown = ["on", "off", "true", "false", "connected", "disconnected"].includes(plugRaw);
    const unplugged = !charging && (plugKnown ? ["off", "false", "disconnected"].includes(plugRaw) : UNPLUGGED_STATUS.has(status));
    const plan = this._st(ids.start);
    const blocks = (Array.isArray(plan?.attributes?.blocks) ? plan.attributes.blocks : []).map((b) => ({ t: Date.parse(b.start), e: Date.parse(b.end) })).filter((b) => Number.isFinite(b.t));
    const next = blocks.find((b) => b.e > now) || null;
    const startT = Date.parse(this._val(ids.start));
    const endT = Date.parse(this._val(ids.end));
    const finishT = Date.parse(this._val(c.finish));
    const cost = num(this._val(ids.cost));
    const hold = sheetHoldInfo(sa);
    // Charging on the plan already: nothing to compare. Lad nu: what the plan would have saved.
    const ownNow = mode === "now" || hold?.mode === "now";
    const stopped = mode === "off" || mode === "manual";
    const saving = (charging && !ownNow) || unplugged || stopped ? null : sheetSaving({ plan, costState: this._st(ids.cost), energy: this._val(ids.energy), now, kw: Number.isFinite(power) && power > 0.5 ? power : c.max_kw,
      mode, charging: charging && ownNow });
    // The quick glance and choices (EV Ledger's plan attributes and its switches).
    const pa = plan?.attributes || {};
    const future = blocks.filter((b) => b.e > now);
    const tgtObj = this._st(ids.targetSoc);
    const trip = Date.parse(this._val(ids.trip));
    // No answer from Home Assistant's plan select: nothing can be chosen.
    const down = !!ids.mode && (!modeObj || modeObj.state === "unavailable");
    return { down, lit: down ? "" : evLit(mode, statusObj), status, mode, options, soc, est, target, power, charging, unplugged, next, startT, endT, finishT, cost, hold, saving, range: num(this._val(c.range)),
      said: evStatusText(statusObj), limit: unplugged || stopped || status === "disconnected" ? null : sheetLimit(pa, { soc, mode, wait: this._val(ids.wait), limit: this._val(ids.limit), now }),
      wait: this._val(ids.wait), energy: num(this._val(ids.energy)), periods: future.length, future, lastEnd: future.length ? Math.max(...future.map((b) => b.e)) : NaN,
      deadline: Date.parse(pa.deadline), goal: pa.deadline_target != null && Number.isFinite(num(pa.deadline_target)) ? num(pa.deadline_target) : target,
      trip: Number.isFinite(trip) && trip > now ? trip : NaN, shortfall: num(pa.shortfall_kwh),
      waitFor: pa.waiting_for && typeof pa.waiting_for === "object" ? pa.waiting_for : null, cheapDay: this._val(ids.cheapDay),
      tgt: tgtObj && !["unknown", "unavailable"].includes(tgtObj.state) ? { v: num(tgtObj.state), min: num(tgtObj.attributes?.min) || 50, max: num(tgtObj.attributes?.max) || 100 } : null,
      weekPlan: this._val(ids.weekPlan) === "on", readyBy: !!this._val(ids.readyBy) };
  }

  _texts(m, now = Date.now()) {
    if (m.down) return { chip: "Ingen forbindelse", tone: "warn", big: "Ingen forbindelse", sub: "", sub2: "" };
    // "idle" covers many things (a failed start, no answer from the charger …): the badge only says what the car does.
    const [chip, tone] = m.status === "idle" ? (m.charging ? STATUS.charging : ["Sat i", "muted"])
      : STATUS[m.status] || (m.charging ? STATUS.charging : ["", "muted"]);
    const aim = Number.isFinite(m.target) ? ` · til ${Math.round(m.target)} %` : "";
    const endAt = Number.isFinite(m.finishT) && m.finishT > now ? m.finishT : Number.isFinite(m.endT) && m.endT > now ? m.endT : NaN;
    const planName = m.mode && m.mode !== "now" && m.mode !== "off" ? sheetModeLabel(m.mode) : "";
    let big; let sub = ""; let sub2 = "";
    if (m.unplugged) {
      // Not plugged in: say so first, and the plan only as "if you plug it in".
      const t = m.next && m.next.t > now ? m.next.t : Number.isFinite(m.startT) && m.startT > now ? m.startT : NaN;
      const e = m.next && m.next.t > now ? m.next.e : m.endT;
      const cheap = ["smart", "cheapest"].includes(m.mode) ? " (billigst)" : "";
      big = "Ikke sat til";
      sub = Number.isFinite(t)
        ? `Sæt den til – så lader den ${sheetWhen(t, now)}${Number.isFinite(e) && e > t ? `–${hm(e)}` : ""}${cheap}`
        : "Sæt den til for at lade";
      if (planName) sub2 = `Plan: ${esc(planName)}`;
      if (m.said) { big = ""; sub = m.said; }
      return { chip: "Ikke sat til", tone: "warn", big, sub, sub2 };
    }
    if (m.charging) {
      big = `Lader nu${Number.isFinite(m.power) && m.power > 0 ? ` · <em>${tw("power", m.power, 1)} kW</em>` : ""}`;
      sub = Number.isFinite(endAt) ? `Færdig ${sheetWhen(endAt, now)}${aim}` : aim ? `Lader${aim}` : "";
    } else if (m.mode === "off" || m.status === "paused") {
      big = "Ladningen er stoppet";
      sub = "Tryk Smart for at følge planen igen";
    } else if (m.status === "done") {
      big = "Færdig";
      sub = Number.isFinite(m.soc) ? `Bilen er på ${Math.round(m.soc)} %` : "";
    } else if (m.mode === "manual") {
      big = "Du styrer laderen selv";
      sub = "EV Ledger starter og stopper ikke";
    } else if ((m.next && m.next.t > now) || (Number.isFinite(m.startT) && m.startT > now)) {
      const t = m.next && m.next.t > now ? m.next.t : m.startT;
      big = `Lader ${sheetWhen(t, now)}`;
      sub = Number.isFinite(endAt) ? `Færdig ${sheetWhen(endAt, now)}${aim}` : aim.replace(" · ", "");
    } else if (m.status === "awaiting_confirmation") {
      big = "Planen venter på dig";
      sub = "Godkend den på telefonen eller på Tesla-siden";
    } else {
      big = (m.status !== "idle" && chip) || "Bilen er sat i";
      sub = aim.replace(" · ", "");
    }
    if (planName) sub2 = `Plan: ${esc(planName)}`;
    // The server's own sentence replaces the card's; while charging the power stays in the big line.
    if (m.said) { if (!m.charging) big = ""; sub = m.said; }
    return { chip: chip || (m.charging ? "Lader" : "Sat i"), tone: m.charging ? "ok" : tone, big, sub, sub2 };
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style><div class="sheet" part="sheet">
      <div class="grab" aria-hidden="true"></div>
      <header><div class="ttl"><b id="evs-t" data-r="name"></b><span class="chip" data-r="chip"><i></i><span data-r="chipT"></span></span></div>
        <button type="button" class="x" data-close aria-label="Luk">${ICON.close}</button></header>
      <section class="hero">
        <div class="ring" data-r="ring" role="img">
          <svg viewBox="0 0 132 132" aria-hidden="true"><defs><linearGradient id="evsG" x1="0" y1="0" x2="1" y2="1"><stop class="s0" offset="0"/><stop class="s1" offset="1"/></linearGradient>
              <mask id="evsM" maskUnits="userSpaceOnUse" x="-10" y="-10" width="152" height="152"><circle class="mk" data-r="mask" cx="66" cy="66" r="${R}" fill="none" stroke="#fff" stroke-width="12" stroke-dasharray="${CIRC.toFixed(2)}" stroke-dashoffset="${CIRC.toFixed(2)}"/></mask></defs>
            <circle class="tr" cx="66" cy="66" r="${R}"/><circle class="pr" data-r="arc" cx="66" cy="66" r="${R}"/>
            <circle class="fl" data-r="flow" cx="66" cy="66" r="${R}" mask="url(#evsM)"/><line class="tg" data-r="tick" x1="66" y1="6" x2="66" y2="18" visibility="hidden"/></svg>
          <span class="bolt">${ICON.bolt}</span>
          <span class="mid"><span class="soc"><span class="ca" data-r="ca" hidden>ca.</span><b data-r="soc"></b><small>%</small></span><span class="rg" data-r="range"></span></span>
        </div>
        <div class="info"><p class="big" data-r="big"></p><p class="sub" data-r="sub"></p><p class="sub2" data-r="sub2"></p></div>
      </section>
      <div class="car" data-r="car" hidden role="group" aria-label="Bilen"></div>
      <p class="hold" data-r="hold" hidden>${ICON.lock}<span data-r="holdT"></span></p>
      <div class="lim rv" data-r="lim" hidden role="group" aria-labelledby="evs-lh"><p class="lh">${ICON.piggy}<span id="evs-lh" data-r="limH"></span></p><p class="lt" data-r="limT"></p>
        <div class="lb"><button type="button" class="act" data-wait="off" aria-pressed="true"><span data-r="waitOffT">Følg planen</span></button>
          <button type="button" class="act" data-wait="on" aria-pressed="false"><span data-r="waitOnT">Vent med resten</span></button></div></div>
      <div class="acts">
        <button type="button" class="act" data-act="smart" data-r="smartB" aria-pressed="false">${ICON.piggy}<span data-r="smartT">Smart</span></button>
        <button type="button" class="act" data-act="now" aria-pressed="false">${ICON.bolt}<span data-r="nowT">Lad nu</span></button>
        <button type="button" class="act" data-act="off" aria-pressed="false">${ICON.stop}<span data-r="offT">Stop</span></button>
      </div>
      <div class="save" data-r="save" hidden>${ICON.piggy}<span class="svt" data-r="saveT"></span><span class="okc" data-r="saveOk" hidden>${ICON.check}<span data-r="saveOkT"></span></span>
        <button type="button" class="sb" data-saveact data-r="saveB" hidden></button></div>
      <p class="warnl" data-r="short" hidden>${ICON.alert}<span data-r="shortT"></span></p>
      <div class="gl" data-r="gl">
        <button type="button" class="tl rv" style="--i:0" data-r="tReady" data-ready><span class="tk" data-r="readyK">Klar senest</span><b data-r="readyV"></b><small data-r="readyS"></small><span class="go">${ICON.arrow}</span></button>
        <div class="tl rv" style="--i:1" data-r="tNext"><span class="tk" data-r="nextK">Næste ladning</span><b data-r="nextV"></b><small data-r="nextS"></small><span class="tlb" data-r="tlb" aria-hidden="true"></span></div>
        <div class="tl rv" style="--i:2" data-r="tCost"><span class="tk" data-r="costK">Planlagt</span><b data-r="costV"></b><small data-r="costS"></small></div>
        <div class="tl rv" style="--i:3" data-r="tTgt"><span class="tk">Mål</span><div class="st"><button type="button" data-step="-1" aria-label="Lavere mål">−</button><b data-r="tgtV"></b><button type="button" data-step="1" aria-label="Højere mål">+</button></div></div>
      </div>
      <div class="ok" data-r="tgtOk" hidden role="group" aria-label="Bekræft nyt mål"><span data-r="tgtOkT"></span><button type="button" class="no" data-tgt="undo">Fortryd</button><button type="button" class="go" data-tgt="save">Gem</button></div>
      <div class="cd rv" style="--i:4" data-r="cd" hidden>${ICON.cal}<span class="cdt"><b>Vent på billigere dag</b><small data-r="cdS"></small></span>
        <span class="okc" data-r="cdOk" hidden>${ICON.check}<span data-r="cdOkT"></span></span>
        <button type="button" class="sb" data-back data-cheapback data-r="cdBack" hidden>Lad som før</button>
        <button type="button" class="sw" role="switch" data-cheap aria-checked="false" aria-label="Vent på billigere dag"><i></i></button></div>
      <p class="hint" data-r="hint" aria-live="polite"></p>
      <div data-r="modesBox"><p class="mh">Andre valg</p><div class="modes" role="radiogroup" aria-label="Andre valg" data-r="modes"></div></div>
      <div class="links"><button type="button" class="more" data-more hidden>Se hele planen ${ICON.arrow}</button>
        <button type="button" class="more" data-carpage hidden>Bilens side ${ICON.arrow}</button></div>
      <div class="ask" data-r="ask" hidden role="alertdialog" aria-modal="true" aria-labelledby="evs-q"></div>
    </div>`;
    this._r = {};
    root.querySelectorAll("[data-r]").forEach((el) => { this._r[el.dataset.r] = el; });
    root.querySelector(".sheet")?.setAttribute("aria-labelledby", "evs-t");
    root.addEventListener("click", (ev) => this._click(ev));
    this._shownSoc = null;
  }

  _click(ev) {
    const t = ev.target;
    const hit = (sel) => t?.closest?.(sel);
    if (hit("[data-close]")) { this._emitClose(); return; }
    if (t === this._r.ask) { this._answer(false); return; }
    const ans = hit("[data-ans]");
    if (ans) { this._answer(ans.dataset.ans === "yes"); return; }
    if (hit("[data-more]")) { this._goPlan(); return; }
    if (hit("[data-carpage]")) { this._go(this._cfg.car_page); return; }
    const cb = hit("[data-car]");
    if (cb) { this._cfg.car?.pressCar?.(cb.dataset.car); return; }
    const act = hit("[data-act]");
    if (act) { this.press(act.dataset.act); return; }
    const wait = hit("[data-wait]");
    if (wait) { this.chooseWait(wait.dataset.wait === "on"); return; }
    const step = hit("[data-step]");
    if (step) { this.stepTarget(Number(step.dataset.step)); return; }
    const tgt = hit("[data-tgt]");
    if (tgt) { if (tgt.dataset.tgt === "save") this.saveTarget(); else this.undoTarget(); return; }
    if (hit("[data-cheap]") || hit("[data-cheapback]")) { this.toggleCheapDay(); return; }
    const sa = hit("[data-saveact]");
    if (sa) { if (sa.dataset.saveact === "back") this.undoWait(); else this.saveWait(); return; }
    if (hit("[data-ready]")) { this.openReady(); return; }
    const mode = hit("[data-mode]");
    if (mode) this.choose(mode.dataset.mode);
  }

  _goPlan() { this._go(this._cfg.navigation_path); }

  _go(path) {
    this._emitClose();
    if (path) { history.pushState(null, "", path); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
  }

  /**
   * The price limit question: "Ja, vent med resten" turns EV Ledger's "Vent over prisgrænsen" on, "Nej, lad det hele"
   * off. A second tap within a few seconds sends, as th-tesla-dashboard-card's _chooseWait.
   */
  chooseWait(on) {
    const id = this._ids?.wait;
    if (!id || this._sending || this._down() || (this._val(id) === "on") === on) return;
    const key = `wait:${on}`;
    if (this._armed !== key) { this._arm(key); return; }
    this._disarm();
    this._send(key, () => (this._val(id) === "on") === on, "switch", on ? "turn_on" : "turn_off", { entity_id: id });
  }

  /**
   * "Vent og spar" on the savings line while Lad nu runs: back to the plan that charges at the cheaper time (the hold's
   * return plan, else EV Ledger's default), as th-tesla-dashboard-card's _planAct("back"): the hold question when Lad nu
   * holds, else a second tap. What it replaced is kept, so "Lad som før" restores exactly that.
   */
  saveWait() {
    const id = this._ids?.mode;
    if (!id || this._busy) return;
    const was = evMode(this._val(id));
    const hold = sheetHoldInfo(this._st(this._ids.status)?.attributes);
    const back = hold?.back || this._st(id)?.attributes?.default_mode || "smart";
    if (!was || back === was) return;
    const send = () => { this._undo = { mode: was, to: back }; return this._select(back); };
    if (this._guard(back, send)) return;
    if (this._armed !== "save") { this._arm("save"); return; }
    this._disarm();
    send();
  }

  /** "Lad som før": the plan the wait replaced, with a second tap (it can start the charger). */
  undoWait() {
    const u = this._undo; const id = this._ids?.mode;
    if (!u || !id || this._busy || evMode(this._val(id)) === u.mode) return;
    if (this._armed !== "undo") { this._arm("undo"); return; }
    this._disarm();
    this._undo = null;
    this._select(u.mode);
  }

  /** "Vent på billigere dag" on or off: one tap, as on the Tesla page's option chips. */
  toggleCheapDay() {
    const id = this._ids?.cheapDay;
    const was = this._val(id);
    if (!id || !was || this._sending) return;
    // Waiting for a cheaper day is an active choice: turning it on takes a second tap (user, 2026-12-05).
    if (was === "off" && this._armed !== "cheap") { this._arm("cheap"); return; }
    this._send("cheap", () => this._val(id) !== was, "switch", "toggle", { entity_id: id });
  }

  /** −/+ on the charge limit: only a new value to confirm (Gem), forgotten after 20 s, as the Tesla page's slider. */
  stepTarget(dir) {
    const m = this._model();
    if (!m.tgt || this._sending) return;
    const from = this._tgtPending ?? m.tgt.v;
    const next = Math.max(m.tgt.min, Math.min(m.tgt.max, Math.round((from + dir * 5) / 5) * 5));
    clearTimeout(this._tgtTimer);
    this._tgtPending = Math.round(next) === Math.round(m.tgt.v) ? null : next;
    if (this._tgtPending != null) this._tgtTimer = setTimeout(() => { this._tgtPending = null; this._render(); }, 20000);
    this._render();
  }

  saveTarget() {
    const value = this._tgtPending; const id = this._ids?.targetSoc;
    this._tgtPending = null; clearTimeout(this._tgtTimer);
    if (value == null || !id) { this._render(); return; }
    this._send("tgt", () => Math.round(num(this._val(id))) === Math.round(value), "number", "set_value", { entity_id: id, value });
  }

  undoTarget() { this._tgtPending = null; clearTimeout(this._tgtTimer); this._render(); }

  /** Klar kl.: the one time in Home Assistant's own dialog; with the week plan on, the whole plan instead. */
  openReady() {
    const id = this._ids?.readyBy;
    if (!id || !this._val(id) || this._val(this._ids.weekPlan) === "on") { this._goPlan(); return; }
    this._emitClose();
    // The sheet lies over Home Assistant: close it first so the dialog is not under it.
    const app = typeof document !== "undefined" ? document.querySelector("home-assistant") : null;
    (app || this).dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } }));
  }

  /** A switch or number: busy until Home Assistant shows the new state (or 8 s). */
  _send(key, done, domain, service, data) {
    this._sending = { key, done }; this._err = false;
    clearTimeout(this._sendTimer);
    this._sendTimer = setTimeout(() => { this._sending = null; this._render(); }, SHEET_PENDING_MS);
    this._render();
    return this._call(domain, service, data).catch((err) => {
      clearTimeout(this._sendTimer); this._sending = null; this._err = evErrorText(err); this._render();
    });
  }

  _emitClose() { this.dispatchEvent(new CustomEvent("tesla-popup-close", { bubbles: true, composed: true })); }

  _down() { const s = this._st(this._ids?.mode); return !s || s.state === "unavailable"; }

  _doubleTap(option) {
    const id = this._ids?.mode;
    return evDoubleTap(this._sent, `${id}:${evOption(option, this._st(id)?.attributes?.options)}`);
  }

  /**
   * Smart, Lad nu ("now") or Stop ("off"): the first tap arms, the second within a few seconds sends. Smart and Lad nu
   * are sent also when the select already says so (that press clears a stop or a failed start).
   */
  press(key) {
    const id = this._ids?.mode;
    if (!id || this._busy || this._down()) return;
    if (key === "off" && evMode(this._val(id)) === "off") { if (this._armed) { this._disarm(); this._render(); } return; }
    const option = key === "smart" ? evSmartMode(this._st(id), this._st(this._ids.status)) : key;
    if (this._doubleTap(option)) return;
    const send = () => this._select(option, key);
    if (this._guard(option, send)) return;
    if (this._armed !== key) { this._arm(key); return; }
    this._disarm();
    send();
  }

  /** Another plan: the same two taps; during a hold the question instead. */
  choose(option) {
    const id = this._ids?.mode;
    if (!id || this._busy || this._down()) return;
    if (evMode(this._val(id)) === option && evLit(this._val(id), this._st(this._ids.status)) === option) return;
    if (this._doubleTap(option)) return;
    const send = () => this._select(option);
    if (this._guard(option, send)) return;
    const key = `mode:${option}`;
    if (this._armed !== key) { this._arm(key); return; }
    this._disarm();
    send();
  }

  _arm(key) {
    clearTimeout(this._armTimer);
    this._armed = key;
    this._armTimer = setTimeout(() => { this._armed = null; this._render(); }, SHEET_ARM_MS);
    this._render();
  }

  _disarm() { clearTimeout(this._armTimer); this._armed = null; }

  _select(option, key = option) {
    const send = evOption(option, this._st(this._ids.mode)?.attributes?.options);
    const sent = `${this._ids.mode}:${send}`;
    if (evDoubleTap(this._sent, sent)) return Promise.resolve();
    this._sent = { key: sent, at: Date.now() };
    // The same choice again: the select will not change, so the wait ends when Home Assistant has taken the call.
    const again = evMode(this._val(this._ids.mode)) === option;
    this._busy = option; this._busyKey = key; this._again = again; this._err = false;
    clearTimeout(this._pendingTimer);
    this._pendingTimer = setTimeout(() => { this._busy = null; this._render(); }, SHEET_PENDING_MS);
    this._render();
    return this._call("select", "select_option", { entity_id: this._ids.mode, option: send }).then(() => {
      if (!again || this._busy !== option) return;
      clearTimeout(this._pendingTimer); this._busy = null; this._render();
    }, (err) => {
      clearTimeout(this._pendingTimer); this._busy = null; this._sent = null; this._err = evErrorText(err); this._render();
    });
  }

  /** During an EV Ledger hold, another plan asks first. True when it asked. */
  _guard(option, run) {
    const hold = sheetHoldInfo(this._st(this._ids?.status)?.attributes);
    if (!hold || option === hold.mode) return false;
    this._disarm();
    this._q = { option, run };
    const q = sheetHoldAsk(hold, option);
    const box = this._r.ask;
    box.innerHTML = `<div class="bx"><span class="ic" style="--hc:${hold.mode === "now" ? "var(--warn)" : "var(--crit)"}">${hold.mode === "now" ? ICON.bolt : ICON.stop}</span>
      <p class="why">${esc(q.why)}</p><h3 id="evs-q" tabindex="-1">${esc(q.ask)}</h3>${q.note ? `<p class="nt">${esc(q.note)}</p>` : ""}
      <div class="bt"><button type="button" class="yes" data-ans="yes">${esc(q.yes)}</button><button type="button" class="no" data-ans="no">${esc(q.no)}</button></div></div>`;
    box.hidden = false;
    box.querySelector?.("h3")?.focus?.({ preventScroll: true });
    this._render();
    return true;
  }

  /** "Ja" sends what was tapped, "Nej" (or a tap beside the question) sends nothing. */
  _answer(yes) {
    const q = this._q; this._q = null;
    if (this._r?.ask) this._r.ask.hidden = true;
    if (yes && q) q.run();
    this._render();
  }

  /** Escape closes the question first, then the sheet. True when it closed the question. */
  escape() {
    if (this._q) { this._answer(false); return true; }
    return false;
  }

  _set(key, text) { const el = this._r[key]; if (el && el.textContent !== text) el.textContent = text; }
  /** The quick car buttons, keyed and updated in place (no redraw under the finger). */
  _carButtons() {
    const box = this._r.car; const items = this._cfg.car?.carItems?.() || [];
    box.hidden = !items.length; box.style.setProperty("--n", String(Math.max(1, items.length)));
    const keep = new Set(items.map((x) => x.key));
    for (const el of [...box.children]) if (!keep.has(el.dataset.car)) el.remove();
    items.forEach((x, i) => {
      let el = box.querySelector(`[data-car="${x.key}"]`);
      if (!el) { el = document.createElement("button"); el.type = "button"; el.className = "cb"; el.dataset.car = x.key; el.innerHTML = "<ha-icon></ha-icon><b></b><small></small>"; }
      if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
      el.dataset.tone = x.tone || "";
      el.toggleAttribute("data-armed", !!x.armed); el.toggleAttribute("data-busy", !!x.busy);
      const ic = el.children[0]; if (ic.getAttribute("icon") !== x.icon) ic.setAttribute("icon", x.icon);
      if (el.children[1].textContent !== x.label) el.children[1].textContent = x.label;
      if (el.children[2].textContent !== (x.sub || "")) el.children[2].textContent = x.sub || "";
      el.title = x.title || x.label;
    });
  }

  _html(key, html) { const el = this._r[key]; if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }

  _render() {
    if (!this._hass || !this._cfg) return;
    if (!this._r) this._build();
    const r = this._r; const now = Date.now();
    const m = this._model(now);
    const tx = this._texts(m, now);
    // The tapped control's plan arrived: the wait is over.
    if (this._busy && !this._again && m.mode === this._busy) { clearTimeout(this._pendingTimer); this._busy = null; }
    if (this._sending && this._sending.done()) { clearTimeout(this._sendTimer); this._sending = null; }
    // The hold ended by itself (the car was unplugged) while its question was open: nothing left to ask.
    if (this._q && !m.hold) this._answer(false);
    const sheet = this.shadowRoot.querySelector(".sheet");
    sheet.classList.toggle("charging", m.charging);
    const ac = m.soc < 20 ? "var(--crit)" : m.charging ? "var(--ok)" : m.mode === "off" || m.status === "paused" ? "var(--warn)" : m.soc < 45 ? "var(--warn)" : "var(--info)";
    sheet.style.setProperty("--ac", ac);
    this._set("name", this._cfg.name);
    this._set("chipT", tx.chip);
    r.chip.dataset.tone = tx.tone;
    this._html("big", tx.big); r.big.hidden = !tx.big;
    this._set("sub", tx.sub); r.sub.hidden = !tx.sub;
    this._html("sub2", tx.sub2); r.sub2.hidden = !tx.sub2;
    // Battery ring: drawn from empty on open, then follows the level.
    const soc = Number.isFinite(m.soc) ? Math.max(0, Math.min(100, m.soc)) : 0;
    const off = (CIRC * (1 - soc / 100)).toFixed(2);
    if (this._shownSoc == null) {
      // First paint: the empty ring, then the level on the next frame so it draws in.
      r.arc.style.strokeDashoffset = CIRC.toFixed(2);
      requestAnimationFrame(() => requestAnimationFrame(() => { r.arc.style.strokeDashoffset = off; r.mask.style.strokeDashoffset = off; }));
    } else { r.arc.style.strokeDashoffset = off; r.mask.style.strokeDashoffset = off; }
    this._shownSoc = soc;
    this._html("soc", Number.isFinite(m.soc) ? tw("soc", Math.round(m.soc)) : "–");
    if (Number.isFinite(m.target) && m.target > 0 && m.target < 100) {
      const a = (m.target / 100) * 2 * Math.PI;
      const c = (rad) => [66 + rad * Math.cos(a), 66 + rad * Math.sin(a)];
      const [x1, y1] = c(R - 7); const [x2, y2] = c(R + 7);
      r.tick.setAttribute("x1", x1.toFixed(1)); r.tick.setAttribute("y1", y1.toFixed(1)); r.tick.setAttribute("x2", x2.toFixed(1)); r.tick.setAttribute("y2", y2.toFixed(1));
      r.tick.setAttribute("visibility", "visible");
    } else r.tick.setAttribute("visibility", "hidden");
    r.ca.hidden = !m.est;
    this._html("range", Number.isFinite(m.range) ? `${tw("range", Math.round(m.range))} km` : "");
    r.ring.setAttribute("aria-label", `Batteri ${m.est ? "ca. " : ""}${Number.isFinite(m.soc) ? Math.round(m.soc) : "ukendt"} %${Number.isFinite(m.target) ? `, mål ${Math.round(m.target)} %` : ""}`);
    // Hold line.
    r.hold.hidden = !m.hold;
    if (m.hold) { this._set("holdT", sheetHoldLine(m.hold)); r.hold.dataset.mode = m.hold.mode; }
    // Lad nu / Stop.
    const actText = { smart: ["Smart", "Smart", "Tryk igen"], now: ["Lad nu", "Lader nu", "Tryk igen"], off: ["Stop", "Stoppet", "Tryk igen"] };
    // The three main buttons stand once; every other plan the server offers is a chip under "Andre valg".
    r.smartB.hidden = !m.down && !m.options.includes("smart");
    const others = m.options.filter((o) => !["smart", "now", "off"].includes(o));
    for (const key of ["smart", "now", "off"]) {
      const btn = this.shadowRoot.querySelector(`[data-act="${key}"]`);
      const on = m.lit === key;
      btn.disabled = m.down;
      const armed = this._armed === key;
      btn.setAttribute("aria-pressed", String(on));
      btn.toggleAttribute("data-armed", armed);
      const busy = !!this._busy && this._busyKey === key;
      btn.toggleAttribute("data-busy", busy);
      this._set(`${key}T`, busy ? "Sender …" : armed ? actText[key][2] : on && (key !== "now" || m.charging) ? actText[key][1] : actText[key][0]);
    }
    // What waiting saves, next to Lad nu (hidden when Lad nu runs already, or under 2 kr).
    // (The price limit question says the same as a "wait" line, so that line gives way to it.)
    const save = m.saving && (m.mode !== "now" || m.saving.kind === "now") && !(m.limit && m.saving.kind === "wait") ? m.saving : null;
    r.save.hidden = !save;
    if (save) this._saveLine(m, save, now);
    this._quick(m, now);
    // The plans.
    r.modesBox.hidden = !others.length;
    const sig = others.join("|");
    if (this._modesSig !== sig) {
      this._modesSig = sig;
      r.modes.innerHTML = others.map((o) => `<button type="button" class="mode" role="radio" data-mode="${esc(o)}" aria-checked="false"><ha-icon icon="${esc(MODE_ICONS[o] || "mdi:lightning-bolt")}"></ha-icon><span>${esc(sheetModeLabel(o))}</span></button>`).join("");
    }
    r.modes.querySelectorAll?.("[data-mode]").forEach((btn) => {
      const o = btn.dataset.mode; const armed = this._armed === `mode:${o}`;
      btn.setAttribute("aria-checked", String(m.lit === o));
      btn.toggleAttribute("data-armed", armed);
      const label = this._busy === o ? "Sender …" : armed ? "Bekræft" : sheetModeLabel(o);
      const span = btn.querySelector("span"); if (span && span.textContent !== label) span.textContent = label;
    });
    // One line under the buttons: what is armed, on its way or went wrong.
    const hint = this._err ? this._err : this._busy ? `Skifter til ${sheetModeLabel(this._busy)} …` : this._sending ? "Sender …"
      : ["smart", "now", "off"].includes(this._armed) ? { smart: "Tryk igen for at følge planen", now: "Tryk igen for at lade med det samme", off: "Tryk igen for at stoppe" }[this._armed]
      : this._armed?.startsWith("mode:") ? `Tryk igen for at vælge ${sheetModeLabel(this._armed.slice(5))}` : "";
    this._set("hint", hint); r.hint.dataset.tone = this._err ? "err" : "";
    const more = this.shadowRoot.querySelector("[data-more]");
    if (more) more.hidden = !this._cfg.navigation_path || this._cfg.navigation_path === this._cfg.car_page;
    const cp = this.shadowRoot.querySelector("[data-carpage]");
    if (cp) cp.hidden = !this._cfg.car_page;
    this._carButtons();
    this._tweens();
  }

  /**
   * The savings line. Lad nu runs while the plan would be cheaper: "Vent og spar ca. 18 kr". The plan waits for the
   * cheaper time: "Venter til …" with the confirmed "Sparer ca. 18 kr", and "Lad som før" when the wait was chosen here.
   */
  _saveLine(m, save, now) {
    const r = this._r;
    const amount = `ca. ${kr(save.saving)}`;
    const back = this._undo && m.mode !== this._undo.mode && m.mode === this._undo.to ? this._undo : null;
    let text; let ok = ""; let btn = null;
    if (save.kind === "now" && m.charging && (m.mode === "now" || m.hold?.mode === "now")) {
      text = esc(save.text).replace(kr(save.saving), `${tw("save", Math.round(save.saving))} kr`);
      btn = { act: "go", label: this._busy ? "Sender …" : this._armed === "save" ? "Tryk igen for at vente" : `Vent og spar ${amount}` };
    } else if ((save.kind === "later" || save.kind === "wait") && Number.isFinite(save.at)) {
      text = esc(`Venter til ${sheetWhen(save.at, now)}`);
      ok = `Sparer ${amount}`;
      if (back) btn = { act: "back", label: this._armed === "undo" ? "Tryk igen" : back.mode === "now" ? "Lad alligevel nu" : "Lad som før" };
    } else text = esc(save.text).replace(kr(save.saving), `${tw("save", Math.round(save.saving))} kr`);
    this._html("saveT", text);
    r.save.dataset.kind = ok ? "ok" : save.kind;
    r.saveOk.hidden = !ok;
    if (ok) this._set("saveOkT", ok);
    r.saveB.hidden = !btn;
    if (btn) {
      r.saveB.dataset.saveact = btn.act;
      r.saveB.toggleAttribute("data-back", btn.act === "back");
      r.saveB.toggleAttribute("data-armed", this._armed === (btn.act === "back" ? "undo" : "save"));
      this._set("saveB", btn.label);
    }
  }

  /** The price limit question, the warning when the target is not reached, the glance tiles and the cheaper-day switch. */
  _quick(m, now) {
    const r = this._r; const root = this.shadowRoot;
    const sending = this._sending?.key;
    // Price limit question.
    const L = m.limit;
    r.lim.hidden = !L;
    if (L) {
      this._set("limH", L.head);
      const saveTxt = Number.isFinite(L.saving) && L.saving >= 1 ? kr(L.saving) : null;
      this._html("limT", saveTxt ? esc(L.text).replace(saveTxt, `${tw("limS", Math.round(L.saving))} kr`) : esc(L.text));
      r.lim.toggleAttribute("data-waiting", L.waiting);
      const sv = Number.isFinite(L.saving) && L.saving >= 1 ? `ca. ${kr(L.saving)}` : "";
      // Default is always the plan; waiting is an active choice that needs a second tap (user, 2026-12-05).
      const words = { on: [L.waiting ? (sv ? `Sparer ${sv}` : "Venter med resten") : sv ? `Vent med resten · spar ${sv}` : "Vent med resten", "Tryk igen for at vente"],
        off: [L.waiting ? "Følg planen igen" : "Følger planen", "Tryk igen for at følge planen"] };
      const onBtn = root.querySelector('[data-wait="on"]');
      if (L.waiting !== onBtn.hasAttribute("data-done")) {
        onBtn.toggleAttribute("data-done", L.waiting);
        onBtn.innerHTML = `${L.waiting ? ICON.check : ""}<span data-r="waitOnT"></span>`;
        r.waitOnT = onBtn.querySelector("span");
      }
      for (const key of ["on", "off"]) {
        const btn = root.querySelector(`[data-wait="${key}"]`);
        const k = `wait:${key === "on"}`;
        const armed = this._armed === k;
        btn.setAttribute("aria-pressed", String(L.waiting === (key === "on")));
        btn.toggleAttribute("data-armed", armed);
        btn.toggleAttribute("data-busy", sending === k);
        this._set(key === "on" ? "waitOnT" : "waitOffT", sending === k ? "Sender …" : armed ? words[key][1] : words[key][0]);
      }
    }
    // The target is not reached by Klar kl.
    const short = Number.isFinite(m.shortfall) && m.shortfall >= 0.5 && m.status !== "done";
    r.short.hidden = !short;
    if (short) this._set("shortT", `Målet nås ikke${Number.isFinite(m.deadline) ? ` ${sheetWhen(m.deadline, now)}` : ""}: der mangler ca. ${fmt(m.shortfall, m.shortfall < 10 ? 1 : 0)} kWh`);
    // Glance tiles: Klar kl., the next charge, the planned cost and the charge limit, each only when it has something.
    const day = (t) => sheetWhen(t, now).replace(/\s*kl\.\s*\d\d.\d\d$/, "") || "i dag";
    const tripFirst = Number.isFinite(m.trip) && (!Number.isFinite(m.deadline) || m.trip <= m.deadline + 60000);
    const readyT = tripFirst ? m.trip : m.deadline;
    const shown = [];
    r.tReady.hidden = !Number.isFinite(readyT) || readyT <= now;
    if (!r.tReady.hidden) {
      shown.push(r.tReady);
      this._set("readyK", tripFirst ? "Afgang" : "Klar senest");
      this._set("readyV", hm(readyT));
      this._set("readyS", [day(readyT), Number.isFinite(m.goal) ? `${Math.round(m.goal)} %` : ""].filter(Boolean).join(" · "));
      r.tReady.setAttribute("aria-label", `${tripFirst ? "Afgang" : "Klar"} ${sheetWhen(readyT, now)}${Number.isFinite(m.goal) ? `, ${Math.round(m.goal)} %` : ""}. Tryk for at ændre`);
    }
    const stopped = m.mode === "off" || m.mode === "manual";
    const nextShown = m.charging || (!!m.next && m.status !== "done" && !stopped);
    r.tNext.hidden = !nextShown;
    if (nextShown) {
      shown.push(r.tNext);
      this._set("nextK", m.unplugged ? "Hvis sat til" : "Næste ladning");
      const endAt = m.charging && Number.isFinite(m.finishT) && m.finishT > now ? m.finishT : m.lastEnd;
      const inNow = m.charging || m.next.t <= now;
      this._morph("nextV", inNow ? "Nu" : hm(m.next.t));
      this._timeline(m, now);
      this._set("nextS", [inNow ? "" : day(m.next.t), Number.isFinite(endAt) ? `til ${hm(endAt)}` : "", m.periods > 1 ? `${m.periods} perioder` : ""].filter(Boolean).join(" · "));
    }
    const costShown = !(stopped && !m.charging) && ((Number.isFinite(m.cost) && m.cost > 0) || (Number.isFinite(m.energy) && m.energy > 0));
    r.tCost.hidden = !costShown;
    if (costShown) {
      shown.push(r.tCost);
      this._set("costK", m.unplugged ? "Pris hvis sat til" : "Planlagt");
      this._html("costV", Number.isFinite(m.cost) && m.cost > 0 ? `${tw("cost", Math.round(m.cost))} kr` : "–");
      this._html("costS", Number.isFinite(m.energy) && m.energy > 0 ? `${tw("kwh", m.energy, 1)} kWh` : "");
    }
    r.tTgt.hidden = !m.tgt;
    if (m.tgt) {
      shown.push(r.tTgt);
      const v = this._tgtPending ?? m.tgt.v;
      this._set("tgtV", Number.isFinite(v) ? `${Math.round(v)} %` : "–");
      r.tTgt.toggleAttribute("data-pending", this._tgtPending != null);
      const [down, up] = r.tTgt.querySelectorAll("[data-step]");
      if (down) down.disabled = !(v > m.tgt.min) || !!sending;
      if (up) up.disabled = !(v < m.tgt.max) || !!sending;
    }
    // An odd last tile takes the whole row.
    [r.tReady, r.tNext, r.tCost, r.tTgt].forEach((el) => el.classList.toggle("wide", shown.length % 2 === 1 && el === shown[shown.length - 1]));
    r.gl.hidden = !shown.length;
    r.tgtOk.hidden = this._tgtPending == null;
    if (this._tgtPending != null) this._set("tgtOkT", `Nyt mål ${Math.round(this._tgtPending)} %`);
    // Wait for a cheaper day (EV Ledger), on Billigst.
    const cd = m.mode === "smart" && !!m.cheapDay && m.status !== "disconnected";
    r.cd.hidden = !cd;
    if (cd) {
      const on = m.cheapDay === "on"; const w = m.waitFor;
      const wd = w ? Date.parse(w.deadline) : NaN;
      const text = on && w && Number.isFinite(wd)
        ? `Venter til ${new Date(wd).toLocaleDateString("da-DK", { weekday: "long" })}: ca. ${fmt(num(w.price), 2)} mod ${fmt(num(w.price_now), 2)} kr/kWh${Number.isFinite(num(w.saving)) ? ` – sparer ca. ${kr(num(w.saving))}` : ""}`
        : on ? "Ingen billigere dag lige nu" : "Slået fra: lader inden Klar kl.";
      const saved = on && w && Number.isFinite(wd) && Number.isFinite(num(w.saving)) && num(w.saving) >= 1;
      this._set("cdS", saved ? text.replace(/ – sparer ca\. .*$/, "") : text);
      r.cdOk.hidden = !saved; r.cdBack.hidden = !saved;
      if (saved) this._set("cdOkT", `Sparer ca. ${kr(num(w.saving))}`);
      const sw = root.querySelector("[data-cheap]");
      sw.hidden = saved;
      sw.setAttribute("aria-checked", String(on));
      sw.toggleAttribute("data-busy", sending === "cheap");
      sw.toggleAttribute("data-armed", this._armed === "cheap");
      if (this._armed === "cheap") this._set("cdS", "Tryk igen for at vente på en billigere dag");
    }
  }

  /** A new value slides in (the start time moved); the first paint just sets it. */
  _morph(key, text) {
    const el = this._r[key];
    if (!el || el._t === text) return;
    const first = el._t == null; el._t = text;
    el.innerHTML = first ? esc(text) : `<span class="mo">${esc(text)}</span>`;
  }

  /** The plan's charge blocks from now to Klar kl. (or the last block); they glide when the plan moves. */
  _timeline(m, now) {
    const bar = this._r.tlb;
    const ends = [m.lastEnd, m.deadline, m.trip].filter((t) => Number.isFinite(t) && t > now);
    const t1 = Math.min(now + 96 * 3600000, Math.max(now + 3 * 3600000, ...ends) + 1800000);
    const at = (t) => Math.max(0, Math.min(100, ((t - now) / (t1 - now)) * 100));
    const blocks = (m.charging && !(m.future || []).some((b) => b.t <= now) ? [{ t: now, e: Number.isFinite(m.finishT) ? m.finishT : now + 3600000 }, ...(m.future || [])] : m.future || []).slice(0, 8);
    while (bar.children.length < 9) bar.appendChild(document.createElement(bar.children.length ? "i" : "u"));
    const mark = bar.children[0]; const ready = Number.isFinite(m.deadline) && m.deadline > now ? m.deadline : NaN;
    mark.hidden = !Number.isFinite(ready); if (!mark.hidden) mark.style.left = `${at(ready)}%`;
    for (let i = 1; i < 9; i += 1) {
      const el = bar.children[i]; const b = blocks[i - 1];
      if (!b) { el.style.opacity = "0"; el.style.width = "0%"; continue; }
      const l = at(b.t); el.style.opacity = "1"; el.style.left = `${l}%`; el.style.width = `${Math.max(1.5, at(b.e) - l)}%`;
    }
  }

  /** Every [data-n] number counts from 0 on open and glides to a new value later; at once with reduced motion. */
  _tweens() {
    this._tw = this._tw || {};
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.shadowRoot.querySelectorAll?.("[data-n]").forEach((el) => {
      const key = el.dataset.n; const v = Number(el.dataset.v); const d = Number(el.dataset.d) || 0;
      if (!Number.isFinite(v) || el._v === v) return;
      el._v = v;
      const from = this._tw[key] ?? 0; this._tw[key] = v;
      if (reduce || typeof requestAnimationFrame !== "function" || Math.abs(from - v) < 1e-6) { el.textContent = fmt(v, d); return; }
      el.textContent = fmt(from, d);
      const t0 = performance.now();
      const step = (t) => {
        if (el._v !== v) return;
        const k = Math.min(1, (t - t0) / 1000); const e = 1 - (1 - k) ** 4;
        el.textContent = fmt(from + (v - from) * e, d);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
}

if (!customElements.get("ha-ev-charge-sheet")) customElements.define("ha-ev-charge-sheet", HaEvChargeSheet);

/**
 * Opens the sheet on document.body: a dark blurred backdrop, the sheet scaled in (a sheet from the bottom on a phone),
 * clear of the notch and the home bar. Returns { card, close }. Tap beside it, the X, Escape or "Se hele planen" close it.
 */
export function openChargeSheet({ config, hass, onClose } = {}) {
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = typeof matchMedia === "function" && matchMedia("(max-width: 600px)").matches;
  const backdrop = document.createElement("div");
  backdrop.className = "ha-ev-charge-sheet-backdrop";
  backdrop.style.cssText = `position:fixed;inset:0;z-index:999999;display:flex;justify-content:center;align-items:${phone ? "flex-end" : "center"};
    padding:${phone ? "calc(12px + env(safe-area-inset-top,0px)) 0 0" : "calc(16px + env(safe-area-inset-top,0px)) 16px calc(16px + env(safe-area-inset-bottom,0px))"};
    background:rgba(4,7,12,.62);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);opacity:0;transition:opacity ${reduce ? 0 : 220}ms ease`;
  const panel = document.createElement("div");
  panel.style.cssText = `width:100%;max-width:${phone ? "100%" : "440px"};max-height:calc(100dvh - ${phone ? 12 : 32}px - env(safe-area-inset-top,0px) - ${phone ? "0px" : "env(safe-area-inset-bottom,0px)"});
    overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;border-radius:26px ${phone ? "26px 0 0" : "26px"};
    transform:${reduce ? "none" : phone ? "translateY(100%)" : "translateY(10px) scale(.96)"};opacity:${reduce ? 1 : 0};
    transition:transform ${reduce ? 0 : phone ? 340 : 280}ms cubic-bezier(.2,.8,.2,1),opacity ${reduce ? 0 : 220}ms ease`;
  const card = document.createElement("ha-ev-charge-sheet");
  card.setConfig(config);
  card.hass = hass;
  panel.appendChild(card);
  backdrop.appendChild(panel);
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    document.removeEventListener("keydown", onKey);
    backdrop.style.opacity = "0";
    panel.style.transform = reduce ? "none" : phone ? "translateY(100%)" : "translateY(6px) scale(.97)";
    panel.style.opacity = phone ? "1" : "0";
    setTimeout(() => backdrop.remove(), reduce ? 0 : SHEET_CLOSE_MS + (phone ? 120 : 0));
    onClose?.();
  };
  const onKey = (event) => {
    if (event.key !== "Escape" || document.querySelector("home-assistant")?.contains(event.target)) return;
    if (!card.escape()) close();
  };
  backdrop.addEventListener("click", (event) => { if (event.target === backdrop) close(); });
  // Outside Home Assistant's app element: a more-info from inside goes on to the app.
  backdrop.addEventListener("hass-more-info", (event) => {
    const app = document.querySelector("home-assistant"); if (!app) return;
    event.stopPropagation(); app.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: event.detail }));
  });
  card.addEventListener("tesla-popup-close", close);
  document.addEventListener("keydown", onKey);
  document.body.appendChild(backdrop);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    backdrop.style.opacity = "1"; panel.style.transform = "none"; panel.style.opacity = "1";
  }));
  return { card, close, el: backdrop };
}
