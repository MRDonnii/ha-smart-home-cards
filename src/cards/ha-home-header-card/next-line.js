/*
 * "Næste" line (Claude AI, 2026-12-02; user chose "en kort linje under med det næste vigtige"): one calm line under the
 * header status with the next thing worth knowing. Several take turns, most important first. Separate from the
 * insights chips (see insights.js), which the front page keeps for "Ferie · tomt siden" only. config.next (all optional):
 *   warnings: sensor with attribute `varsler` [{ overskrift, type, niveau, start, slut }] (DMI Vejr "Varsler")
 *   rain: true = the hourly forecast of config.weather (rain in the next 6 hours, or when it stops while it rains)
 *   rain_now: binary_sensor that is on while it rains (e.g. DMI Vejr "Regner nu")
 *   waste: sensor with days to the next pickup (attributes typer, kvitteret), waste_path
 *   car_ready: { name, weekly, time, days, once, last_goal, lead } the "Klar kl." helpers (shown only when a run is set)
 *   calendars: [calendar.*] the next appointment later today
 *   power_save: { entity, level, plan, plan_active, path } the low power mode ("sparetilstand", Claude AI 2026-12-02):
 *     entity on/off, level = the level in use now (state), plan = sensor with attribute `blocks` [{start, end}] (the periods
 *     that will run), plan_active = binary_sensor with attribute `slut` (end of the period running now). While it runs it is
 *     the first line ("Sparetilstand · Mellem til kl. 21.15 · sparet 3 kr"); a period starting within 24 hours is a calm
 *     line; after a day with savings "Sparede ca. 21 kr i dag – mest på varmepumperne". saved_today (optional, default
 *     sensor.<base>_sparet_i_dag when it exists) = kr today with attributes `dato` and `dele` {group: {kr}}.
 *   rotate_seconds: 8
 */
import { rsEpoch, rsNext } from "../../shared/ready-schedule.js";
import { psIds, psNow, daySummary, levelName, pauseWhen } from "../shared/power-save.js";

const p2 = (n) => String(n).padStart(2, "0");
const clock = (d) => `${p2(d.getHours())}.${p2(d.getMinutes())}`;
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const tomorrow = (a, b) => { const t = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1); return sameDay(t, b); };
const dayWord = (now, d) => (sameDay(now, d) ? "" : tomorrow(now, d) ? "i morgen " : `${d.toLocaleDateString("da-DK", { weekday: "long" })} `);
const wet = (h) => Number(h?.precipitation_probability) >= 50 || Number(h?.precipitation) >= 0.3;

/** The entities whose change should show at once. */
export function nextIds(cfg = {}) {
  const car = cfg.car_ready || {};
  const ps = cfg.power_save || {};
  return [cfg.warnings, cfg.rain_now, cfg.waste, car.weekly, car.time, car.days, car.once, car.last_goal, ps.entity, ps.level, ps.plan, ps.plan_active, ps.saved_today, ps.status].filter(Boolean);
}

/**
 * The lines right now, most important first: [{ key, icon, tone, text, path?, entity? }].
 * events: [{ start: Date, summary }] for today from the calendars (fetched by the card).
 */
export function computeNext(hass, cfg = {}, hourly = [], events = [], now = new Date()) {
  const S = (id) => (id ? hass?.states?.[id] : undefined), st = (id) => S(id)?.state;
  const out = [];
  const add = (prio, item) => out.push({ prio, ...item });

  // 0. Low power mode: while it runs it comes first (level, end and what it saved so far); a planned period within
  // 24 hours comes after the car; after a day with savings a calm summary line until midnight.
  const ps = cfg.power_save;
  if (ps?.entity && S(ps.entity)) {
    const P = psNow(hass, psIds(hass, ps), now);
    if (P.on) {
      const until = P.end ? ` til ${sameDay(now, P.end) ? "" : dayWord(now, P.end)}kl. ${clock(P.end)}` : "";
      const saved = P.saved >= 1 ? ` · sparet ${Math.round(P.saved).toLocaleString("da-DK")} kr` : ""; // whole kroner: the line is short
      add(0, { key: "save", icon: "mdi:leaf", tone: "save", text: `Sparetilstand${P.level ? ` · ${hass?.states?.[psIds(hass, ps).level]?.attributes?.navn || levelName(P.level)}` : ""}${until}${saved}`, path: ps.path, entity: ps.entity });
    } else {
      // b21: a pause comes first and replaces the "planned" line (the plan only goes on when the pause ends)
      if (P.pause) add(0, { key: "save", icon: "mdi:pause-circle-outline", tone: "save", text: `Sparetilstand · pause ${pauseWhen(now, P.pause)}`, path: ps.path, entity: ps.entity });
      else if (P.next && P.next.s - now < 864e5) add(4.5, { key: "save", icon: "mdi:leaf", tone: "save", text: `Sparetilstand ${dayWord(now, P.next.s)}kl. ${clock(P.next.s)}–${clock(P.next.e)}`, path: ps.path });
      const sum = daySummary(P.saved, P.best);
      if (sum) add(6.5, { key: "save-day", icon: "mdi:piggy-bank-outline", tone: "save", text: sum, path: ps.path });
    }
  }

  // 1. Weather warnings: the most severe one that is on now or starts within 24 hours
  const warns = (S(cfg.warnings)?.attributes?.varsler || [])
    .map((w) => ({ ...w, s: new Date(w.start), e: new Date(w.slut) }))
    .filter((w) => w.e > now && w.s - now < 864e5)
    .sort((a, b) => (Number(b.niveau) || 0) - (Number(a.niveau) || 0) || a.s - b.s);
  if (warns.length) {
    const w = warns[0], title = String(w.overskrift || w.type || "Vejrvarsel").trim();
    add(1, { key: "warn", icon: "mdi:alert-outline", tone: "warn", text: w.s > now ? `${title} fra ${dayWord(now, w.s)}kl. ${clock(w.s)}` : `${title} nu`, entity: cfg.warnings });
  }

  // 2. Rain soon (hourly forecast), or when it stops while it rains
  if (cfg.rain && hourly.length) {
    const next = hourly.filter((h) => new Date(h.datetime).getTime() > now.getTime() - 59 * 60e3).slice(0, 7);
    const raining = cfg.rain_now ? st(cfg.rain_now) === "on" : wet(next[0]);
    if (raining) {
      const dry = next.findIndex((h, i) => i > 0 && !wet(h));
      if (dry > 0) add(2, { key: "rain", icon: "mdi:weather-partly-cloudy", tone: "rain", text: `Tørt fra kl. ${p2(new Date(next[dry].datetime).getHours())}` });
    } else {
      const i = next.findIndex(wet);
      if (i >= 0) {
        const t = new Date(next[i].datetime);
        add(2, { key: "rain", icon: "mdi:weather-rainy", tone: "rain", text: t <= now ? "Regn inden for en time" : `Regn fra kl. ${p2(t.getHours())}` });
      }
    }
  }

  // 3. Waste today (before it is put out) or tomorrow
  if (cfg.waste) {
    const days = parseFloat(st(cfg.waste)), a = S(cfg.waste)?.attributes || {};
    if (Number.isFinite(days) && days <= 1 && days >= 0 && !a.kvitteret && !(days === 0 && now.getHours() >= 15)) {
      add(3, { key: "waste", icon: "mdi:trash-can-outline", tone: "waste", text: `Affald ${days === 0 ? "i dag" : "i morgen"}: ${a.typer || "skraldespand"}`, path: cfg.waste_path });
    }
  }

  // 4. The car's "Klar kl." run, only when one is set within the next 24 hours
  const car = cfg.car_ready;
  if (car && (car.weekly || car.once)) {
    const nowS = Math.floor(now.getTime() / 1000);
    const nx = rsNext({ nowS, weeklyOn: st(car.weekly) === "on", time: String(st(car.time) || "").slice(0, 5), days: st(car.days), onceS: rsEpoch(st(car.once)), lastS: rsEpoch(st(car.last_goal)), leadMin: Number(car.lead) || 20 });
    if (nx && nx.goal - nowS < 86400) {
      const d = new Date(nx.goal * 1000);
      add(4, { key: "car", icon: "mdi:car-clock", tone: "car", text: `${car.name || "Bilen"} er klar ${dayWord(now, d)}kl. ${clock(d)}`, path: car.path });
    }
  }

  // 5. The next appointment later today
  const ev = events.filter((e) => e.start > now && sameDay(e.start, now)).sort((a, b) => a.start - b.start)[0];
  if (ev) add(5, { key: "cal", icon: "mdi:calendar-clock", tone: "cal", text: `Kl. ${clock(ev.start)} · ${String(ev.summary || "Aftale").trim()}`, path: cfg.calendar_path });

  return out.sort((a, b) => a.prio - b.prio);
}

/** Timed events today from the calendar REST API answer (all-day events are left out). */
export function todayEvents(list = [], now = new Date()) {
  return list.filter((e) => e?.start?.dateTime).map((e) => ({ start: new Date(e.start.dateTime), summary: e.summary }))
    .filter((e) => Number.isFinite(e.start.getTime()) && sameDay(e.start, now));
}

export const NEXT_CSS = `
ha-card .status-group>.nx{display:flex;align-items:center;justify-content:center;gap:5px;max-width:100%;min-width:0;margin-top:4px;font-style:normal;font-size:12px;line-height:16px;font-weight:650;letter-spacing:0;text-transform:none;color:var(--v3-ink-soft,var(--secondary-text-color));text-shadow:var(--v3-ink-shadow,none);pointer-events:none;transition:opacity .35s ease,transform .35s ease}
ha-card .status-group>.nx[hidden],ha-card .status-group.has-alert>.nx{display:none}
ha-card .status-group>.nx.swap{opacity:0;transform:translateY(3px)}
ha-card .status-group>.nx>ha-icon{flex:none;width:14px;height:14px;margin:0;--mdc-icon-size:14px;color:var(--nx-c,currentColor);filter:none}
ha-card .status-group>.nx>i{display:block;min-width:0;overflow:hidden;font-style:normal;white-space:nowrap;text-overflow:ellipsis}
ha-card .status-group>.nx.t-warn{--nx-c:#fbbf24}ha-card .status-group>.nx.t-rain{--nx-c:#7dd3fc}ha-card .status-group>.nx.t-waste{--nx-c:#86efac}ha-card .status-group>.nx.t-car{--nx-c:#a5b4fc}ha-card .status-group>.nx.t-cal{--nx-c:#f9a8d4}ha-card .status-group>.nx.t-save{--nx-c:#4ade80}
@media(max-width:700px){ha-card .status-group>.nx{margin-top:2px;font-size:10.5px;line-height:13px;gap:4px}ha-card .status-group>.nx>ha-icon{width:12px;height:12px;--mdc-icon-size:12px}ha-card .status-group.has-note>.nx{display:none}ha-card .status-group.has-next:not(.has-alert):not(.has-note)>ha-icon{width:18px;height:18px;--mdc-icon-size:18px;margin-bottom:1px}}
/* phones: the status itself is hidden here, so the line stands alone in the gap between the clock and the weather */
@media(max-width:430px){
  ha-card .status-group.has-next:not(.has-alert){display:flex;min-width:0;width:calc(100% - 262px);max-width:150px;min-height:0;padding:0}
  ha-card .status-group.has-next:not(.has-alert)>ha-icon,ha-card .status-group.has-next:not(.has-alert)>div{display:none}
  ha-card .status-group.has-next:not(.has-alert)>.nx{display:flex;flex-direction:column;gap:2px;width:100%;margin:0;font-size:10.5px;line-height:13px;text-align:center}
  ha-card .status-group.has-next:not(.has-alert)>.nx>i{width:100%;white-space:normal;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
}
@media (prefers-reduced-motion:reduce){ha-card .status-group>.nx{transition:none}}
`;
