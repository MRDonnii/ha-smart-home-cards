// The return limit of a Wavin Calefa: what it holds the radiator return to, what it should be, and how often it brakes.
const n1 = (v, d = 1) => (Number.isFinite(v) ? v.toLocaleString("da-DK", { minimumFractionDigits: 0, maximumFractionDigits: d }) : "—");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const LIMIT_HOURS = { day: 24, week: 168 };
const stamp = (v) => (typeof v === "number" ? (v < 1e11 ? v * 1000 : v) : Date.parse(v));

/** A step line from state history: the value that counted at each change, held from `t0` to `t1`. */
export function steps(list, t0, t1) {
  const out = [];
  for (const s of list || []) {
    const v = parseFloat(s.s ?? s.state), t = Math.max(t0, stamp(s.lu ?? s.lc ?? s.last_changed));
    if (Number.isFinite(v)) { if (out.length && out[out.length - 1].t === t) out.pop(); out.push({ t, v }); }
  }
  if (out.length) out.push({ t: t1, v: out[out.length - 1].v });
  return out;
}
export const at = (line, t) => { let v = NaN; for (const p of line) { if (p.t > t) break; v = p.v; } return v; };
/** Share of the shown time the return was at or above the limit. */
export function overShare(ret, limit) {
  const p = ret.map((x) => [x.v, at(limit, x.t)]).filter(([, l]) => Number.isFinite(l));
  return p.length ? p.filter(([v, l]) => v >= l).length / p.length * 100 : NaN;
}

export async function fetchLimit(hass, c, kind) {
  const t1 = Date.now(), t0 = t1 - LIMIT_HOURS[kind] * 3600000, start_time = new Date(t0).toISOString(), end_time = new Date(t1).toISOString();
  const stats = [c.return, c.calculated].filter(Boolean);
  const [s, h] = await Promise.all([
    hass.callWS({ type: "recorder/statistics_during_period", start_time, end_time, statistic_ids: stats, period: kind === "day" ? "5minute" : "hour", types: ["mean"] }),
    hass.callWS({ type: "history/history_during_period", start_time, end_time, entity_ids: [c.limit], minimal_response: true, no_attributes: true, significant_changes_only: false }),
  ]);
  const line = (id) => (s?.[id] || []).filter((r) => Number.isFinite(r.mean)).map((r) => ({ t: stamp(r.start), v: r.mean }));
  return { t0, t1, kind, ret: line(c.return), calc: c.calculated ? line(c.calculated) : [], limit: steps(h?.[c.limit], t0, t1) };
}

const W = 600, H = 190;
export function limitScale(d) {
  const all = [...d.ret, ...d.calc, ...d.limit].map((p) => p.v);
  let lo = Math.floor(Math.min(...all) - 1), hi = Math.ceil(Math.max(...all) + 1);
  if (hi - lo < 6) { lo -= 2; hi += 2; }
  return { lo, hi, x: (t) => (t - d.t0) / (d.t1 - d.t0), y: (v) => 1 - (v - lo) / (hi - lo) };
}

export function limitHtml(state, c, hass) {
  const st = (id) => hass?.states?.[id], txt = (id) => { const s = st(id)?.state; return s && !["unknown", "unavailable"].includes(s) ? s : ""; }, num = (id) => parseFloat(txt(id));
  const d = state.data, tab = (k, l) => `<button data-limit="${k}" class="${state.kind === k ? "on" : ""}">${l}</button>`;
  const on = txt(c.switch) === "on", auto = c.switch ? (on ? "Automatikken er slået til" : "Automatikken er slået fra") : "";
  const note = st(c.status)?.attributes?.description;
  const head = `<div class="ph row"><div><h3>Returgrænse</h3><small>Når vandet fra radiatorerne når op over grænsen, skruer anlægget ned for varmen.</small></div><div class="seg">${tab("day", "24 timer")}${tab("week", "7 dage")}</div></div>`;
  const chip = (id, html, cls = "") => (html ? `<button class="chip ${cls}" data-entity="${esc(id)}">${html}</button>` : "");
  const held = num(c.held_back), cool = num(c.cooling), want = num(c.wanted), last = txt(c.last_change), when = Date.parse(st(c.last_change)?.attributes?.time), why = st(c.last_change)?.attributes?.reason;
  const chips = [
    chip(c.switch, auto, on ? "pos" : ""),
    on && txt(c.status) ? chip(c.status, esc(txt(c.status))) : "",
    Number.isFinite(held) ? chip(c.held_back, `Holdt igen ${n1(held, 0)} % af varmetiden seneste døgn`) : "",
    Number.isFinite(cool) ? chip(c.cooling, `Afkøling seneste døgn ${n1(cool)}°${Number.isFinite(want) ? ` · ønsket ${n1(want)}°` : ""}`, Number.isFinite(want) ? (cool >= want ? "pos" : "neg") : "") : Number.isFinite(want) ? chip(c.wanted, `Ønsket afkøling ${n1(want)}°`) : "",
    Number.isFinite(when) ? chip(c.last_change, `Sidst ændret ${esc(last)} ${new Date(when).toLocaleString("da-DK", { weekday: "short", hour: "2-digit", minute: "2-digit" })}${why ? `: ${esc(why.charAt(0).toLowerCase() + why.slice(1))}` : ""}`) : "",
  ].join("");
  let body;
  if (!d) body = `<p class="muted">${state.failed ? "Kunne ikke hente historikken." : "Indlæser…"}</p>`;
  else if (d.ret.length < 2 || !d.limit.length) body = `<p class="muted">Der er ikke målinger nok endnu.</p>`;
  else {
    const s = limitScale(d), X = (t) => (s.x(t) * W).toFixed(1), Y = (v) => (s.y(v) * H).toFixed(1);
    const gap = (d.kind === "day" ? 5 : 60) * 60000 * 2.5;
    const path = (l) => l.map((p, i) => `${i && p.t - l[i - 1].t < gap ? "L" : "M"}${X(p.t)},${Y(p.v)}`).join("");
    const step = d.limit.map((p, i) => (i ? `H${X(p.t)}V${Y(p.v)}` : `M${X(p.t)},${Y(p.v)}`)).join("");
    // The part of the return above the limit: the area under the return, clipped to what lies above the limit.
    const under = `M${X(d.ret[0].t)},${H}${d.ret.map((p) => `L${X(p.t)},${Y(p.v)}`).join("")}L${X(d.ret[d.ret.length - 1].t)},${H}Z`;
    const above = `${step}V0H${X(d.limit[0].t)}Z`, uid = `lim${d.kind}${c.uid || ""}`;
    const marks = []; const stepT = (d.kind === "day" ? 6 : 24) * 3600000, first = new Date(d.t0); first.setHours(d.kind === "day" ? Math.ceil((first.getHours() + 0.01) / 6) * 6 : 24, 0, 0, 0);
    for (let t = +first; t < d.t1; t += stepT) marks.push(`<span style="left:${(s.x(t) * 100).toFixed(1)}%">${new Date(t).toLocaleString("da-DK", d.kind === "day" ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short" })}</span>`);
    const mid = Math.round((s.lo + s.hi) / 2), grid = [s.hi - 1, mid, s.lo + 1].filter((v) => d.limit.every((p) => p.v > v + 1.5 || p.v < v)); // a label sits just above its line
    const now = (l) => n1(l[l.length - 1]?.v), share = overShare(d.ret, d.limit);
    body = `<div class="limbox"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="${uid}"><path d="${above}"/></clipPath></defs>${grid.map((v) => `<line class="lg0" x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/>`).join("")}<path class="lover" clip-path="url(#${uid})" d="${under}"/>${d.calc.length > 1 ? `<path class="lcalc" d="${path(d.calc)}"/>` : ""}<path class="lret" d="${path(d.ret)}"/><path class="llim" d="${step}"/></svg>${grid.map((v) => `<em style="top:${(s.y(v) * 100).toFixed(1)}%">${v}°</em>`).join("")}</div>
<div class="limx">${marks.join("")}</div>
<div class="lg"><span data-entity="${esc(c.return)}"><i class="w"></i>Vand fra radiatorerne <b>${now(d.ret)}°</b></span><span data-entity="${esc(c.limit)}"><i class="kl"></i>Grænsen <b>${n1(num(c.limit))}°</b></span>${c.calculated ? `<span data-entity="${esc(c.calculated)}"><i class="kc"></i>Beregnet grænse <b>${n1(num(c.calculated))}°</b></span>` : ""}${Number.isFinite(share) ? `<span><i class="ko"></i>Over grænsen <b>${n1(share, 0)} % af tiden</b></span>` : ""}</div>`;
  }
  return `<section class="panel limit">${head}${body}<div class="chips">${chips}</div>${on && note ? `<p class="muted limnote">${esc(note)}</p>` : ""}</section>`;
}

// `inset` follows the tiles of the Calefa flow card (same side padding and widest size), so the two line up.
export const LIMIT_STYLE = `
.hi.inset{margin:0 max(clamp(6px,1.8%,22px),calc((100% - 980px)/2))}@media(min-width:900px){.hi.inset-wide{margin:0 max(clamp(6px,1.8%,22px),calc((100% - 980px)/2))}}
.limbox{position:relative;height:190px;touch-action:pan-y}.limbox svg{width:100%;height:100%;display:block;overflow:visible}.limbox path,.limbox line{vector-effect:non-scaling-stroke}.lg0{stroke:var(--l);stroke-width:1}.lret,.llim,.lcalc{fill:none;stroke-linejoin:round}.lret{stroke:var(--w);stroke-width:2}.llim{stroke:var(--primary-text-color);stroke-width:2}.lcalc{stroke:var(--ok);stroke-width:2;stroke-dasharray:5 4}.lover{fill:color-mix(in srgb,var(--bad) 60%,transparent)}
.limbox em{position:absolute;left:0;transform:translateY(-100%);font-style:normal;font-size:11px;color:var(--secondary-text-color);pointer-events:none}
.limx{position:relative;height:16px;margin:5px 0 10px}.limx span{position:absolute;transform:translateX(-50%);font-size:11px;color:var(--secondary-text-color);white-space:nowrap}
.lg .kl{height:3px;border-radius:0;vertical-align:middle;background:var(--primary-text-color)}.lg .kc{height:3px;border-radius:0;vertical-align:middle;background:repeating-linear-gradient(90deg,var(--ok) 0 4px,transparent 4px 6px)}.lg .ko{background:color-mix(in srgb,var(--bad) 60%,transparent)}
.limnote{margin-top:12px;font-size:13px}.limit .chip{text-align:left}`;
