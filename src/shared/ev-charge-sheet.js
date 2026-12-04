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

export const SHEET_ARM_MS = 4000;
const SHEET_PENDING_MS = 8000;
const SHEET_CLOSE_MS = 200;

const MODE_LABELS = {
  smart: "Billigst", fixed: "Fast tid", now: "Lad nu", price_cap: "Prisloft", off: "Pause", manual: "Manuel",
  weekly: "Ugeplan", week_plan: "Ugeplan", schedule: "Ugeplan", solar: "Solstrøm",
};
const STATUS = {
  charging: ["Lader", "ok"], waiting: ["Venter på billig strøm", "info"], starting: ["Starter", "info"], paused: ["På pause", "warn"],
  done: ["Fyldt til målet", "ok"], awaiting_confirmation: ["Venter på din godkendelse", "warn"], manual: ["Du styrer selv", "muted"],
  plan_only: ["Kun plan", "muted"], disconnected: ["Ikke sat i", "muted"], other_car: ["Anden bil i laderen", "muted"],
  stopped_externally: ["Stoppet fra bilen eller appen", "warn"], not_responding: ["Laderen svarer ikke", "crit"], unknown: ["Ukendt", "muted"],
};

export const sheetModeLabel = (mode) => MODE_LABELS[mode]
  || String(mode || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** EV Ledger 0.17's hold (Lad nu / Pause until the car is unplugged): { mode, label, unplug, back } or null. */
export function sheetHoldInfo(attrs) {
  const held = attrs?.manual_hold;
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
  const why = charging ? "Bilen lader nu, fordi du trykkede Lad nu." : "Laderen holder pause, fordi du trykkede Pause.";
  let ask; let yes = `Ja, skift til ${name}`;
  if (option === "now") { ask = "Vil du starte ladningen nu?"; yes = "Ja, lad nu"; }
  else if (option === "off") { ask = "Vil du sætte ladningen på pause?"; yes = "Ja, sæt på pause"; }
  else if (option === "manual") ask = charging ? "Vil du stoppe og styre laderen selv?" : "Vil du styre laderen selv i stedet?";
  else ask = charging ? `Vil du stoppe og lade EV Ledger styre efter ${name}?` : `Vil du lade EV Ledger styre efter ${name} i stedet?`;
  return { why, ask, yes, no: charging ? "Nej, fortsæt ladningen" : "Nej, behold pausen", note: hold.unplug ? `Trykker du nej, gælder ${hold.label} stadig, til bilen tages fra.` : "" };
}

/** The ids EV Ledger names after its plan select (English entity ids). */
export function sheetIds(mode) {
  const m = /^select\.(.+)_charge_mode$/.exec(String(mode || ""));
  if (!m) return null;
  const p = m[1];
  return { mode, status: `sensor.${p}_charge_status`, start: `sensor.${p}_next_charge_start`, end: `sensor.${p}_next_charge_end`,
    cost: `sensor.${p}_planned_charge_cost`, energy: `sensor.${p}_planned_charge_energy`, target: `sensor.${p}_plan_target_soc` };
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
    return { kind: "wait", saving: limitSave, text: `Venter du til ${sheetWhen(best.t, now)}, sparer du ca. ${kr(limitSave)}` };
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
  if (first && first.t > now) return { kind: "later", saving: diff, text: `Venter du til ${sheetWhen(first.t, now)}, sparer du ca. ${kr(diff)}` };
  return { kind: "now", saving: diff, text: `Lader du nu, koster det ca. ${kr(diff)} mere end planen` };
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
    power: extra.power || e.charger_power || e.charging_rate,
    finish: extra.finish || e.charging_finish_time,
    smart_charge: extra.smart_charge || popup.smart_charge,
    navigation_path: extra.navigation_path || popup.navigation_path || "",
    image: extra.image || photos.charging || popup.vehicle?.image || "",
    max_kw: Number(extra.max_kw) || 11,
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
.acts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px}
.act{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;padding:10px 12px;border-radius:17px;cursor:pointer;
  font:inherit;font-size:16px;font-weight:700;color:#fff;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08);transition:transform .14s ease,background .25s,border-color .25s,box-shadow .25s}
.act svg{flex:none;width:20px;height:20px}
.act:active{transform:scale(.97)}
.act[data-act=now]{--b:var(--ok);background:linear-gradient(180deg,color-mix(in srgb,var(--b) 30%,transparent),color-mix(in srgb,var(--b) 14%,transparent));border-color:color-mix(in srgb,var(--b) 45%,transparent)}
.act[data-act=off]{--b:var(--crit)}
.act[aria-pressed=true]{box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 0 0 2px color-mix(in srgb,var(--b,#fff) 55%,transparent),0 0 22px -6px var(--b,#fff);cursor:default}
.act[aria-pressed=true]:active{transform:none}
.act[data-armed]{background:color-mix(in srgb,var(--b,#fff) 34%,rgba(0,0,0,.2));border-color:var(--b,#fff)}
.act[data-armed]::after,.mode[data-armed]::after{content:"";position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--b,#fff);transform-origin:left;animation:drain ${SHEET_ARM_MS}ms linear forwards}
.act[data-busy]{opacity:.7;cursor:progress}
.save{display:flex;align-items:center;gap:8px;margin:10px 2px 0;font-size:13.5px;line-height:1.35;color:#d7f5e8}
.save svg{flex:none;width:17px;height:17px;color:var(--ok)}
.save[data-kind=now]{color:#fde7b0}.save[data-kind=now] svg{color:var(--warn)}
.hint{margin:8px 2px 0;font-size:13px;color:var(--muted);text-align:center}
.hint:empty{margin:0}
.hint[data-tone=err]{color:var(--crit)}
.mh{margin:14px 2px 8px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.modes{display:flex;flex-wrap:wrap;gap:8px}
.mode{position:relative;overflow:hidden;display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:8px 14px;border-radius:999px;cursor:pointer;
  font:inherit;font-size:14.5px;font-weight:600;color:#dfe5ee;border:1px solid var(--line);background:rgba(255,255,255,.05);--b:var(--info);
  transition:transform .14s ease,background .25s,border-color .25s,color .25s}
.mode svg{width:17px;height:17px;flex:none;opacity:.85}
.mode:active{transform:scale(.96)}
.mode[aria-checked=true]{color:#fff;background:color-mix(in srgb,var(--b) 22%,transparent);border-color:color-mix(in srgb,var(--b) 55%,transparent);box-shadow:0 0 16px -6px var(--b)}
.mode[data-armed]{background:color-mix(in srgb,var(--b) 30%,transparent);border-color:var(--b);color:#fff}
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
@keyframes flow{to{stroke-dashoffset:-36}}
@keyframes breathe{0%,100%{opacity:.55;transform:scale(.96)}50%{opacity:.95;transform:scale(1.04)}}
@keyframes pulse{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.18);opacity:1}}
@keyframes blink{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes drain{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@keyframes fade{from{opacity:0}}
@keyframes pop{from{opacity:0;transform:scale(.94)}}
@media (max-width:600px){.sheet{border-radius:26px 26px 0 0;padding:14px 16px calc(14px + env(safe-area-inset-bottom,0px))}.grab{display:block}
  .ring{width:118px;height:118px}.ring .soc b{font-size:34px}.big{font-size:20px}.hero{gap:14px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important;transition:none !important}}
`;

const ICON = {
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11 15H6l7-14v8h5l-7 14z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 19h4V5h-4M6 19h4V5H6z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 17a2 2 0 0 0 2-2 2 2 0 0 0-2-2 2 2 0 0 0-2 2 2 2 0 0 0 2 2m6-9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h1V6a5 5 0 0 1 5-5 5 5 0 0 1 5 5v2zm-6-5a3 3 0 0 0-3 3v2h6V6a3 3 0 0 0-3-3"/></svg>',
  piggy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15 10a1 1 0 0 1 1 1 1 1 0 0 1-1 1 1 1 0 0 1-1-1 1 1 0 0 1 1-1M8 9h5V7H8zm14-1.5v6.97l-2.82.94L17.5 21H12v-2h-2v2H4.5S2 12.54 2 9.5 4.46 4 7.5 4h5c.91-1.21 2.36-2 4-2a1.5 1.5 0 0 1 1.5 1.5c0 .21-.04.4-.12.58-.14.34-.26.73-.32 1.15l2.27 2.27z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.59 16.58 13.17 12 8.59 7.41 10 6l6 6-6 6z"/></svg>',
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
    clearTimeout(this._armTimer); clearTimeout(this._pendingTimer);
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
    const status = this._val(ids.status);
    const modeObj = this._st(ids.mode);
    const mode = this._val(ids.mode);
    const options = (Array.isArray(modeObj?.attributes?.options) ? modeObj.attributes.options : []).filter((o) => o !== "now" && o !== "off");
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
    const saving = charging && !ownNow ? null : sheetSaving({ plan, costState: this._st(ids.cost), energy: this._val(ids.energy), now, kw: Number.isFinite(power) && power > 0.5 ? power : c.max_kw,
      mode, charging: charging && ownNow });
    return { status, mode, options, soc, est, target, power, charging, next, startT, endT, finishT, cost, hold, saving, range: num(this._val(c.range)) };
  }

  _texts(m, now = Date.now()) {
    const [chip, tone] = STATUS[m.status] || (m.charging ? STATUS.charging : ["", "muted"]);
    const aim = Number.isFinite(m.target) ? ` · til ${Math.round(m.target)} %` : "";
    const endAt = Number.isFinite(m.finishT) && m.finishT > now ? m.finishT : Number.isFinite(m.endT) && m.endT > now ? m.endT : NaN;
    const planName = m.mode && m.mode !== "now" && m.mode !== "off" ? sheetModeLabel(m.mode) : "";
    let big; let sub = ""; let sub2 = "";
    if (m.charging) {
      big = `Lader nu${Number.isFinite(m.power) && m.power > 0 ? ` · <em>${tw("power", m.power, 1)} kW</em>` : ""}`;
      sub = Number.isFinite(endAt) ? `Færdig ${sheetWhen(endAt, now)}${aim}` : aim ? `Lader${aim}` : "";
    } else if (m.mode === "off" || m.status === "paused") {
      big = "Ladningen holder pause";
      sub = m.next && m.next.t > now ? `Planen ville starte ${sheetWhen(m.next.t, now)}` : "Tryk Lad nu for at starte";
    } else if (m.status === "done") {
      big = "Batteriet er fyldt til målet";
      sub = Number.isFinite(m.target) ? `Målet er ${Math.round(m.target)} %` : "";
    } else if (m.mode === "manual") {
      big = "Du styrer laderen selv";
      sub = "EV Ledger starter og stopper ikke";
    } else if ((m.next && m.next.t > now) || (Number.isFinite(m.startT) && m.startT > now)) {
      const t = m.next && m.next.t > now ? m.next.t : m.startT;
      big = `Lader ${sheetWhen(t, now)}`;
      sub = Number.isFinite(endAt) ? `Klar ${sheetWhen(endAt, now)}${aim}` : aim.replace(" · ", "");
    } else if (m.status === "awaiting_confirmation") {
      big = "Planen venter på dig";
      sub = "Godkend den på telefonen eller på Tesla-siden";
    } else {
      big = chip || "Bilen er sat i";
      sub = aim.replace(" · ", "");
    }
    if (planName) sub2 = `Plan: ${esc(planName)}${Number.isFinite(m.cost) && m.cost > 0 ? ` · ca. ${tw("cost", Math.round(m.cost))} kr` : ""}`;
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
      <p class="hold" data-r="hold" hidden>${ICON.lock}<span data-r="holdT"></span></p>
      <div class="acts">
        <button type="button" class="act" data-act="now" aria-pressed="false">${ICON.bolt}<span data-r="nowT">Lad nu</span></button>
        <button type="button" class="act" data-act="off" aria-pressed="false">${ICON.stop}<span data-r="offT">Stop</span></button>
      </div>
      <p class="save" data-r="save" hidden>${ICON.piggy}<span data-r="saveT"></span></p>
      <p class="hint" data-r="hint" aria-live="polite"></p>
      <div data-r="modesBox"><p class="mh">Lad efter</p><div class="modes" role="radiogroup" aria-label="Lad efter" data-r="modes"></div></div>
      <button type="button" class="more" data-more hidden>Se hele planen ${ICON.arrow}</button>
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
    if (hit("[data-more]")) {
      const path = this._cfg.navigation_path;
      this._emitClose();
      if (path) { history.pushState(null, "", path); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
      return;
    }
    const act = hit("[data-act]");
    if (act) { this.press(act.dataset.act); return; }
    const mode = hit("[data-mode]");
    if (mode) this.choose(mode.dataset.mode);
  }

  _emitClose() { this.dispatchEvent(new CustomEvent("tesla-popup-close", { bubbles: true, composed: true })); }

  /** Lad nu ("now") or Stop ("off"): the first tap arms, the second within a few seconds sends. */
  press(option) {
    if (!this._ids?.mode || this._busy) return;
    if (this._val(this._ids.mode) === option) return;
    const send = () => this._select(option);
    if (this._guard(option, send)) return;
    if (this._armed !== option) { this._arm(option); return; }
    this._disarm();
    send();
  }

  /** Another plan: the same two taps; during a hold the question instead. */
  choose(option) {
    if (!this._ids?.mode || this._busy || this._val(this._ids.mode) === option) return;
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

  _select(option) {
    this._busy = option; this._err = false;
    clearTimeout(this._pendingTimer);
    this._pendingTimer = setTimeout(() => { this._busy = null; this._render(); }, SHEET_PENDING_MS);
    this._render();
    return this._call("select", "select_option", { entity_id: this._ids.mode, option }).catch(() => {
      clearTimeout(this._pendingTimer); this._busy = null; this._err = true; this._render();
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
  _html(key, html) { const el = this._r[key]; if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }

  _render() {
    if (!this._hass || !this._cfg) return;
    if (!this._r) this._build();
    const r = this._r; const now = Date.now();
    const m = this._model(now);
    const tx = this._texts(m, now);
    // The tapped control's plan arrived: the wait is over.
    if (this._busy && m.mode === this._busy) { clearTimeout(this._pendingTimer); this._busy = null; }
    // The hold ended by itself (the car was unplugged) while its question was open: nothing left to ask.
    if (this._q && !m.hold) this._answer(false);
    const sheet = this.shadowRoot.querySelector(".sheet");
    sheet.classList.toggle("charging", m.charging);
    const ac = m.soc < 20 ? "var(--crit)" : m.charging ? "var(--ok)" : m.mode === "off" || m.status === "paused" ? "var(--warn)" : m.soc < 45 ? "var(--warn)" : "var(--info)";
    sheet.style.setProperty("--ac", ac);
    this._set("name", this._cfg.name);
    this._set("chipT", tx.chip);
    r.chip.dataset.tone = tx.tone;
    this._html("big", tx.big);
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
    const actText = { now: ["Lad nu", "Lader nu", "Tryk igen for at lade nu"], off: ["Stop", "Stoppet", "Tryk igen for at stoppe"] };
    for (const key of ["now", "off"]) {
      const btn = this.shadowRoot.querySelector(`[data-act="${key}"]`);
      const on = m.mode === key;
      const armed = this._armed === key;
      btn.setAttribute("aria-pressed", String(on));
      btn.toggleAttribute("data-armed", armed);
      btn.toggleAttribute("data-busy", this._busy === key);
      this._set(`${key}T`, this._busy === key ? "Sender …" : armed ? actText[key][2] : on ? actText[key][1] : actText[key][0]);
    }
    // What waiting saves, next to Lad nu (hidden when Lad nu runs already, or under 2 kr).
    const save = m.saving && (m.mode !== "now" || m.saving.kind === "now") ? m.saving : null;
    r.save.hidden = !save;
    if (save) { this._html("saveT", esc(save.text).replace(kr(save.saving), `${tw("save", Math.round(save.saving))} kr`)); r.save.dataset.kind = save.kind; }
    // The plans.
    r.modesBox.hidden = !m.options.length;
    const sig = m.options.join("|");
    if (this._modesSig !== sig) {
      this._modesSig = sig;
      r.modes.innerHTML = m.options.map((o) => `<button type="button" class="mode" role="radio" data-mode="${esc(o)}" aria-checked="false"><span>${esc(sheetModeLabel(o))}</span></button>`).join("");
    }
    r.modes.querySelectorAll?.("[data-mode]").forEach((btn) => {
      const o = btn.dataset.mode; const armed = this._armed === `mode:${o}`;
      btn.setAttribute("aria-checked", String(m.mode === o));
      btn.toggleAttribute("data-armed", armed);
      const label = this._busy === o ? "Sender …" : armed ? `Tryk igen: ${sheetModeLabel(o)}` : sheetModeLabel(o);
      const span = btn.querySelector("span"); if (span && span.textContent !== label) span.textContent = label;
    });
    // One line under the buttons: what is armed, on its way or went wrong.
    const hint = this._err ? "Det lykkedes ikke. Prøv igen." : this._busy ? `Skifter til ${sheetModeLabel(this._busy)} …`
      : this._armed?.startsWith("mode:") ? `Tryk igen for at lade efter ${sheetModeLabel(this._armed.slice(5))}` : "";
    this._set("hint", hint); r.hint.dataset.tone = this._err ? "err" : "";
    const more = this.shadowRoot.querySelector("[data-more]");
    if (more) more.hidden = !this._cfg.navigation_path;
    this._tweens();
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
