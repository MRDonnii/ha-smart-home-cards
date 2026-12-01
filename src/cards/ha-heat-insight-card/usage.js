// "Fjernvarmeforbrug": heat use for a day, a week, a month or a year, with the same period before it (Claude AI,
// 2026-12-01; user: the old chart "skal altså også redesignes og laves mere lækker, ligesom alt det andet").
const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const DAYS = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];
const fmt = (n, d = 0) => (Number.isFinite(n) ? (Number(n.toFixed(d)) || 0).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
const dm = (d) => `${d.getDate()}. ${MONTHS[d.getMonth()]}`;

export const PERIODS = [["day", "Dag"], ["week", "Uge"], ["month", "Måned"], ["year", "År"]];
const UNIT = { day: "time", week: "dag", month: "dag", year: "måned" };

/** The slots (bars) of a period; off = how many periods back. */
export function usageRange(kind, off = 0, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  if (kind === "day") { const s = new Date(y, m, d - off); return { from: s, to: new Date(y, m, d - off + 1), stat: "hour", slots: Array.from({ length: 24 }, (_, h) => new Date(y, m, d - off, h)) }; }
  if (kind === "month") { const s = new Date(y, m - off, 1), n = new Date(y, m - off + 1, 0).getDate(); return { from: s, to: new Date(y, m - off + 1, 1), stat: "day", slots: Array.from({ length: n }, (_, i) => new Date(y, m - off, i + 1)) }; }
  if (kind === "year") return { from: new Date(y - off, 0, 1), to: new Date(y - off + 1, 0, 1), stat: "month", slots: Array.from({ length: 12 }, (_, i) => new Date(y - off, i, 1)) };
  const first = d - 6 - off * 7;
  return { from: new Date(y, m, first), to: new Date(y, m, first + 7), stat: "day", slots: Array.from({ length: 7 }, (_, i) => new Date(y, m, first + i)) };
}

/** Bars for one period from recorder statistics. */
export function usageRows(range, stats, ids, now = new Date()) {
  const map = (id, f) => new Map(((id && stats?.[id]) || []).map((r) => [r.start, Number(r[f])]));
  const k = map(ids.energy, "change"), c = map(ids.cost, "change"), t = map(ids.outdoor, "mean");
  return range.slots.map((s, i) => {
    const start = s.getTime(), end = (range.slots[i + 1] || range.to).getTime(), n = now.getTime();
    const get = (m) => (m.has(start) && Number.isFinite(m.get(start)) ? m.get(start) : NaN);
    return { start, kwh: get(k), cost: get(c), temp: get(t), state: start > n ? "future" : end > n ? "now" : "done" };
  });
}

/** Totals, and the difference to the period before on the bars that are finished and measured in both. */
export function usageSummary(rows, prev) {
  const has = rows.filter((r) => Number.isFinite(r.kwh)), done = has.filter((r) => r.state === "done");
  const sum = (l, f) => l.reduce((a, r) => a + (Number.isFinite(r[f]) ? r[f] : 0), 0);
  let a = 0, b = 0, n = 0;
  rows.forEach((r, i) => { const p = prev[i]; if (r.state === "done" && Number.isFinite(r.kwh) && p && Number.isFinite(p.kwh)) { a += r.kwh; b += p.kwh; n += 1; } });
  const temps = has.filter((r) => Number.isFinite(r.temp));
  return {
    total: sum(has, "kwh"), cost: has.some((r) => Number.isFinite(r.cost)) ? sum(has, "cost") : NaN, count: has.length,
    avg: done.length ? sum(done, "kwh") / done.length : NaN,
    max: done.reduce((x, r) => (!x || r.kwh > x.kwh ? r : x), null), min: done.reduce((x, r) => (!x || r.kwh < x.kwh ? r : x), null),
    temp: temps.length ? sum(temps, "temp") / temps.length : NaN,
    diff: n && b > 0 ? (a - b) / b * 100 : NaN, compared: n,
  };
}

export async function fetchUsage(hass, c, kind, off) {
  const cur = usageRange(kind, off), prev = usageRange(kind, off + 1);
  const ids = [c.energy, c.cost, c.outdoor].filter(Boolean);
  const ask = (r) => hass.callWS({ type: "recorder/statistics_during_period", start_time: r.from.toISOString(), end_time: r.to.toISOString(), statistic_ids: ids, period: r.stat, types: ["change", "mean"] });
  const [a, b] = await Promise.all([ask(cur), ask(prev)]);
  return { range: cur, rows: usageRows(cur, a, c), prev: usageRows(prev, b, c) };
}

const slotName = (kind, t) => {
  const d = new Date(t);
  if (kind === "day") return `kl. ${d.getHours()}–${(d.getHours() + 1) % 24}`;
  if (kind === "year") return d.toLocaleDateString("da-DK", { month: "long", year: "numeric" });
  return d.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long" });
};
const axis = (kind, t, i, n) => {
  const d = new Date(t);
  if (kind === "day") return i % 6 === 0 ? `${d.getHours()}` : "";
  if (kind === "week") return DAYS[d.getDay()];
  if (kind === "year") return MONTHS[d.getMonth()];
  return i === 0 || d.getDate() % 7 === 0 ? `${d.getDate()}` : "";
};
export function periodName(kind, off, range) {
  if (kind === "day") return off === 0 ? "I dag" : off === 1 ? "I går" : range.from.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long" });
  if (kind === "month") return range.from.toLocaleDateString("da-DK", { month: "long", year: "numeric" });
  if (kind === "year") return `${range.from.getFullYear()}`;
  return `${dm(range.from)} – ${dm(range.slots[6])}`;
}

const chev = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** The whole panel. u: {kind, off, pick, data, busy}. */
export function usageHtml(u, price) {
  const { kind, off, data } = u;
  const before = { day: "dagen før", week: "ugen før", month: "måneden før", year: "året før" }[kind];
  const seg = `<div class="seg useg">${PERIODS.map(([k, l]) => `<button data-use="${k}" class="${k === kind ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const head = `<div class="ph row"><div><h3>Fjernvarmeforbrug</h3><small>Skygge: ${before} · stiplet: snit</small></div>${seg}</div>`;
  if (!data) return `<section class="panel use"><div class="uwrap">${head}<div class="uempty">${u.failed ? "Kunne ikke hente forbruget." : "Indlæser…"}</div></div></section>`;
  const { rows, prev, range } = data, s = usageSummary(rows, prev);
  const cost = (r) => (Number.isFinite(r.cost) ? r.cost : r.kwh * price);
  const total = Number.isFinite(s.cost) ? s.cost : s.total * price;
  const max = Math.max(1, ...rows.map((r) => r.kwh || 0), ...prev.map((r) => r.kwh || 0)) * (kind === "year" ? 1.14 : 1.04);
  const pick = rows.find((r) => r.start === u.pick), pi = rows.indexOf(pick);
  const labels = kind === "week" || kind === "year";
  const dec = kind === "day" ? 1 : 0;
  const more = s.diff >= 0;
  const diff = Number.isFinite(s.diff) ? `<span class="udiff ${more ? "up" : "down"}">${Math.abs(s.diff) < 0.5 ? "Som" : `${more ? "▲" : "▼"} ${fmt(Math.abs(s.diff))} % ${more ? "mere" : "mindre"} end`} ${before}</span>` : "";
  const stat = (l, v, e) => `<div class="stat"><small>${l}</small><b>${v}</b><em>${e}</em></div>`;
  const read = pick
    ? `<b>${slotName(kind, pick.start)}</b><strong>${fmt(pick.kwh, dec)} kWh</strong><span>${[Number.isFinite(cost(pick)) ? `${fmt(cost(pick), kind === "day" ? 2 : 0)} kr` : "", Number.isFinite(pick.temp) ? `${fmt(pick.temp, 1)}° ude` : "", Number.isFinite(prev[pi]?.kwh) ? `${before}: ${fmt(prev[pi].kwh, dec)} kWh` : "", pick.state === "now" ? "indtil nu" : ""].filter(Boolean).join(" · ")}</span>`
    : `<span>Tryk på en søjle for detaljer.</span>`;
  const canBack = prev.some((r) => Number.isFinite(r.kwh));
  return `<section class="panel use ${u.busy ? "busy" : ""}"><div class="uwrap">${head}
<div class="unav"><button data-step="1" ${canBack ? "" : "disabled"} aria-label="Perioden før">${chev("M15 5l-7 7 7 7")}</button><b>${periodName(kind, off, range)}</b><button data-step="-1" ${off > 0 ? "" : "disabled"} aria-label="Næste periode">${chev("M9 5l7 7-7 7")}</button></div>
<div class="exp"><div><b class="big">${fmt(s.total)}</b><span class="unit">kWh</span></div><div class="kr"><b>${Number.isFinite(total) ? `${fmt(total)} kr` : ""}</b>${diff}</div></div>
<div class="readout ex">${read}</div>
<div class="uplot">${Number.isFinite(s.avg) ? `<div class="uavg" style="bottom:${(s.avg / max * 100).toFixed(1)}%"></div>` : ""}
<div class="ucols n${rows.length}">${rows.map((r, i) => `<button class="ucol ${r.start === u.pick ? "sel" : ""}" data-slot="${r.start}" ${Number.isFinite(r.kwh) ? "" : "disabled"} aria-label="${slotName(kind, r.start)}: ${fmt(r.kwh, dec)} kWh">${Number.isFinite(prev[i]?.kwh) ? `<u style="height:${(prev[i].kwh / max * 100).toFixed(1)}%"></u>` : ""}<i class="${r.state}" style="height:${Number.isFinite(r.kwh) ? (r.kwh / max * 100).toFixed(1) : 0}%;--i:${i}"></i>${labels && Number.isFinite(r.kwh) ? `<span class="uv ${kind === "year" || r.kwh / max < 0.16 ? "out" : ""}" style="bottom:${(r.kwh / max * 100).toFixed(1)}%">${fmt(r.kwh)}</span>` : ""}</button>`).join("")}</div></div>
<div class="uax n${rows.length}">${rows.map((r, i) => `<span>${axis(kind, r.start, i, rows.length)}${labels && Number.isFinite(r.temp) ? `<em>${fmt(r.temp)}°</em>` : ""}</span>`).join("")}</div>
<div class="stats ustats">${stat(`Snit pr. ${UNIT[kind]}`, `${fmt(s.avg, dec)} <i>kWh</i>`, "kun hele " + { time: "timer", dag: "dage", måned: "måneder" }[UNIT[kind]])}${stat("Mest", `${fmt(s.max?.kwh, dec)} <i>kWh</i>`, s.max ? short(kind, s.max.start) : "&nbsp;")}${stat("Mindst", `${fmt(s.min?.kwh, dec)} <i>kWh</i>`, s.min ? short(kind, s.min.start) : "&nbsp;")}${stat("Ude i snit", Number.isFinite(s.temp) ? `${fmt(s.temp, 1)}°` : "—", "i perioden")}</div></div></section>`;
}
const short = (kind, t) => { const d = new Date(t); return kind === "day" ? `kl. ${d.getHours()}–${(d.getHours() + 1) % 24}` : kind === "year" ? d.toLocaleDateString("da-DK", { month: "long" }) : `${DAYS[d.getDay()]} ${dm(d)}`; };

export const USAGE_STYLE = `
.use{background:linear-gradient(165deg,color-mix(in srgb,var(--h) 10%,transparent),color-mix(in srgb,var(--primary-text-color) 4%,transparent) 42%)}
.use .uwrap{transition:opacity .2s}.use.busy .uwrap{opacity:.55}.uempty{display:grid;place-items:center;height:420px;color:var(--secondary-text-color)}
.useg .on{background:linear-gradient(135deg,#e76624,#c4481a);color:#fff}
.unav{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;text-align:center;margin:2px 0 14px}.unav b{font-size:15px;font-weight:800}.unav b::first-letter{text-transform:uppercase}.unav button{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);border:1px solid var(--l)}.unav button:disabled{opacity:.25}
.udiff{display:inline-block;margin-top:5px;font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid var(--l)}.udiff.up{border-color:color-mix(in srgb,var(--bad) 75%,transparent)}.udiff.down{border-color:color-mix(in srgb,var(--ok) 75%,transparent)}
.uplot{position:relative;height:220px;border-bottom:1px solid var(--l)}.ucols{position:absolute;inset:0;display:flex;gap:8px}.ucols.n24,.ucols.n28,.ucols.n29,.ucols.n30,.ucols.n31{gap:2px}
.ucol{position:relative;flex:1;min-width:0;height:100%;display:flex;align-items:flex-end;justify-content:center;border-radius:10px 10px 0 0}.ucol.sel{background:color-mix(in srgb,var(--primary-text-color) 8%,transparent)}
.ucol i{display:block;position:relative;width:min(52px,66%);border-radius:8px 8px 0 0;background:linear-gradient(180deg,#f08a3c,#e76624 35%,color-mix(in srgb,#e76624 55%,transparent));transform-origin:bottom;animation:ugrow .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i)*12ms)}.n24 .ucol i,.n28 .ucol i,.n29 .ucol i,.n30 .ucol i,.n31 .ucol i{border-radius:4px 4px 0 0}.use.still .ucol i{animation:none}@keyframes ugrow{from{transform:scaleY(0)}}
.ucol i.now{opacity:.6}.ucol.sel i{filter:brightness(1.12)}.ucol u{position:absolute;left:0;right:0;bottom:0;border-radius:8px 8px 0 0;background:color-mix(in srgb,var(--primary-text-color) 13%,transparent);pointer-events:none}.n24 .ucol u,.n28 .ucol u,.n29 .ucol u,.n30 .ucol u,.n31 .ucol u{border-radius:3px 3px 0 0}
.uv{position:absolute;left:-6px;right:-6px;transform:translateY(100%);padding-top:7px;text-align:center;font-size:13px;font-weight:800;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.55);font-variant-numeric:tabular-nums;pointer-events:none}.uv.out{transform:none;padding:0 0 5px;color:var(--primary-text-color);text-shadow:none}
.uavg{position:absolute;left:0;right:0;border-top:2px dashed color-mix(in srgb,var(--primary-text-color) 40%,transparent);z-index:1;pointer-events:none}
.uax{display:flex;gap:8px;margin-top:8px}.uax.n24,.uax.n28,.uax.n29,.uax.n30,.uax.n31{gap:2px}.uax span{flex:1;min-width:0;text-align:center;font-size:12px;color:var(--secondary-text-color);white-space:nowrap}.uax em{display:block;font-style:normal;font-size:11.5px;margin-top:1px;color:var(--primary-text-color);opacity:.8}
.ustats{margin-top:16px}@media(min-width:471px) and (max-width:620px){.ustats.stats{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.ustats .stat{padding:10px 11px}.ustats .stat>b{font-size:18px}.ustats .stat em{font-size:11px}}
@media(max-width:470px){.ucols{gap:5px}.uax{gap:5px}.uplot{height:190px}.n12 .uv{font-size:10px}.uax.n12 span{font-size:10.5px}}
`;
