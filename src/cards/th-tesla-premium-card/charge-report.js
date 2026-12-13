// "Bilen er færdig": the finished charge report under the Tesla page's hero (Claude AI, 2026-12-13).
//
// EV Ledger – Smart Charge turns binary_sensor.<car>_charge_report on when a charge has finished and keeps it on while the
// cable is in (phase "plugged") and about ten minutes after it is pulled out (phase "unplugged"). Its attributes hold the
// whole charge: times, levels, energy, price, the saving against charging at once, the charging periods and the energy
// of every quarter. These pure functions turn the entity into a model and the model into HTML; the card only places it.

const CR_Q = 15 * 60e3;
const crNum = (v) => (v == null || v === "" || typeof v === "boolean" || !Number.isFinite(Number(v)) ? null : Number(v));
const crMs = (v) => {
  if (v == null || v === "") return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
};
const crEsc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const crIcon = (icon) => `<ha-icon icon="${icon}"></ha-icon>`;
const CR_DASH = "—";

/** Danish fallback formatting (tests, or a card without its own formatter): "1,32", "02:30", "2 t 58 min". */
export function crFormat(timeZone) {
  const nf = new Map();
  const tf = new Intl.DateTimeFormat("da-DK", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone });
  const hf = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone });
  const wf = new Intl.DateTimeFormat("da-DK", { weekday: "long", timeZone });
  return {
    number(n, d = 0) {
      if (n == null || !Number.isFinite(n)) return CR_DASH;
      if (!nf.has(d)) nf.set(d, new Intl.NumberFormat("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }));
      const r = Math.round(n * 10 ** d) / 10 ** d;
      return nf.get(d).format(r === 0 ? 0 : r);
    },
    time(v) {
      const parts = tf.formatToParts(v instanceof Date ? v : new Date(v));
      return `${parts.find((p) => p.type === "hour")?.value}:${parts.find((p) => p.type === "minute")?.value}`;
    },
    hour: (v) => Number(hf.format(v instanceof Date ? v : new Date(v))),
    weekday: (v) => wf.format(v instanceof Date ? v : new Date(v)),
    duration: crDuration,
  };
}

/** 178 -> "2 t 58 min", 45 -> "45 min", 120 -> "2 t". */
export function crDuration(minutes) {
  if (minutes == null || !Number.isFinite(minutes) || minutes < 0) return CR_DASH;
  const total = Math.round(minutes);
  const h = Math.floor(total / 60); const m = total % 60;
  return h ? (m ? `${h} t ${m} min` : `${h} t`) : `${m} min`;
}

/** The currency as a short unit: DKK/SEK/NOK -> "kr", EUR -> "€", anything else as given. */
export function crUnit(currency) {
  const c = String(currency || "DKK").trim().toUpperCase();
  return ["DKK", "SEK", "NOK", "KR", "KR."].includes(c) ? "kr" : c === "EUR" ? "€" : c || "kr";
}

/**
 * Which entity holds the report: the card's own `charge_report` (false = never), else EV Ledger's own: the entity on the
 * same device as the card's EV Ledger anchor (translation key or entity id ending), or the id derived from charge_status
 * or from the anchor (select.<car>_charge_mode). With `states`, the first of those that exists.
 */
export function crReportId({ explicit, scIds = {}, registry, anchor, states } = {}) {
  if (explicit === false) return null;
  if (typeof explicit === "string" && explicit.includes(".")) return explicit.trim();
  if (scIds.charge_report) return scIds.charge_report;
  const found = [];
  const own = anchor && registry ? registry[anchor] : null;
  if (own?.device_id) {
    for (const entry of Object.values(registry)) {
      const id = String(entry?.entity_id || "");
      if (entry.device_id === own.device_id && id.startsWith("binary_sensor.") && (entry.translation_key === "charge_report" || id.endsWith("_charge_report"))) { found.push(id); break; }
    }
  }
  const status = scIds.charge_status;
  if (typeof status === "string" && /^sensor\..+_charge_status$/.test(status)) found.push(status.replace(/^sensor\./, "binary_sensor.").replace(/_charge_status$/, "_charge_report"));
  if (typeof anchor === "string" && /^select\..+_charge_mode$/.test(anchor)) found.push(anchor.replace(/^select\./, "binary_sensor.").replace(/_charge_mode$/, "_charge_report"));
  return (states && found.find((id) => states[id])) || found[0] || null;
}

/** The report entity as a model; null when there is nothing to show (off, unavailable, missing, or past hide_at). */
export function crModel(stateObj, { name, nowMs = Date.now() } = {}) {
  if (!stateObj || stateObj.state !== "on") return null;
  const a = stateObj.attributes || {};
  const phase = a.phase === "unplugged" ? "unplugged" : "plugged";
  const hideAt = crMs(a.hide_at);
  // The server turns the entity off itself; a report left on past its time (a missed update) is not shown either.
  if (phase === "unplugged" && hideAt != null && nowMs > hideAt + 120e3) return null;
  const quarters = (Array.isArray(a.quarters) ? a.quarters : [])
    .map((q) => {
      const kwh = crNum(q?.kwh); const cost = crNum(q?.cost);
      return { t: crMs(q?.t ?? q?.start), kwh, cost, price: crNum(q?.price) ?? (kwh > 0 && cost != null ? cost / kwh : null) };
    })
    .filter((q) => q.t != null && q.kwh != null && q.kwh > 0)
    .sort((x, y) => x.t - y.t);
  const periods = (Array.isArray(a.periods) ? a.periods : [])
    .map((p) => ({ s: crMs(p?.start), e: crMs(p?.end), kwh: crNum(p?.kwh), cost: crNum(p?.cost) }))
    .filter((p) => p.s != null)
    .sort((x, y) => x.s - y.s);
  const kwh = crNum(a.kwh); const cost = crNum(a.cost);
  const avg = crNum(a.avg_price) ?? (kwh > 0 && cost != null ? cost / kwh : null);
  const started = crMs(a.started_at) ?? periods[0]?.s ?? quarters[0]?.t ?? null;
  const lastPeriodEnd = periods.length ? periods[periods.length - 1].e : null;
  const finished = crMs(a.finished_at) ?? lastPeriodEnd ?? (quarters.length ? quarters[quarters.length - 1].t + CR_Q : null);
  const socEnd = crNum(a.soc_end); const target = crNum(a.target_soc);
  const reached = a.reached === true ? true : a.reached === false ? false : !(socEnd != null && target != null && socEnd < target - 0.5);
  const deadline = crMs(a.deadline);
  const margin = crNum(a.margin_min) ?? (deadline != null && finished != null ? (deadline - finished) / 60e3 : null);
  const costNow = crNum(a.cost_now);
  const saved = crNum(a.saved) ?? (a.saved === undefined && costNow != null && cost != null ? costNow - cost : null);
  const starts = crNum(a.starts) ?? (periods.length || null);
  return {
    name: String(a.vehicle_name || name || "Bilen").trim() || "Bilen",
    phase, hideAt,
    plugged: crMs(a.plugged_at), started, finished, unplugged: crMs(a.unplugged_at),
    socStart: crNum(a.soc_start), socEnd, target, reached,
    kwh, cost, avg, unit: crUnit(a.currency),
    solar: crNum(a.solar_share_pct), co2: crNum(a.co2_kg),
    deadline, margin, starts, periods, quarters,
    maxKw: crNum(a.max_kw), avgKw: crNum(a.avg_kw), costNow, saved,
  };
}

/** The headline: "Bil er færdig · 100 %" or "Bil nåede ikke målet · 92 % af 100 %". */
export function crHeadline(m, f) {
  const pct = (n) => `${f.number(n, 0)}\u00a0%`;
  const soc = m.socEnd != null ? pct(m.socEnd) : "";
  if (m.reached) return `${m.name} er færdig${soc ? ` · ${soc}` : ""}`;
  return `${m.name} nåede ikke målet${soc ? ` · ${soc}${m.target != null ? `\u00a0af\u00a0${pct(m.target)}` : ""}` : ""}`;
}

/** The ready-by time: "08:00", or "tirsdag 08:00" when it lies a day or more after the charge. */
function crWhen(m, f) {
  const day = m.margin >= 1440 && typeof f.weekday === "function" ? `${f.weekday(new Date(m.deadline), "long")} ` : "";
  return `${day}${f.time(m.deadline)}`;
}

/** "Ladede 02:30–05:02 · 63 → 100 % · klar 2 t 58 min før 08:00" as parts; late: the index of the "finished after the ready-by time" part. */
export function crCourse(m, f) {
  const dur = f.duration || crDuration;
  const parts = [];
  let late = -1;
  if (m.started != null && m.finished != null) parts.push(`Ladede ${f.time(m.started)}–${f.time(m.finished)}${m.starts > 1 ? ` i ${f.number(m.starts, 0)} omgange` : ""}`);
  else if (m.finished != null) parts.push(`Færdig ${f.time(m.finished)}`);
  if (m.socStart != null && m.socEnd != null) parts.push(`${f.number(m.socStart, 0)} → ${f.number(m.socEnd, 0)} %`);
  if (m.deadline != null && m.margin != null) {
    const when = crWhen(m, f);
    if (m.margin >= 1440) parts.push(`klar i god tid til ${when}`);
    else if (m.margin >= 1) parts.push(`klar ${dur(m.margin)} før ${when}`);
    else if (m.margin > -1) parts.push(`klar til tiden ${when}`);
    else { late = parts.length; parts.push(`klar ${dur(-m.margin)} efter ${when}`); }
  }
  if (m.solar != null && m.solar >= 1) parts.push(`${f.number(m.solar, 0)} % solstrøm`);
  return { parts, late };
}

/** A quarter's colour: cheap = green, middle = amber, dear = red (spread at least 0,40 kr, so a flat night stays green). */
export function crPriceColor(price, lo, hi) {
  if (price == null || lo == null || hi == null) return "var(--cr-none)";
  const t = Math.max(0, Math.min(1, (price - lo) / Math.max(hi - lo, 0.4)));
  if (t <= 0.5) return `color-mix(in srgb,var(--cr-mid) ${Math.round(t * 200)}%,var(--cr-lo))`;
  return `color-mix(in srgb,var(--cr-hi) ${Math.round((t - 0.5) * 200)}%,var(--cr-mid))`;
}

/** The night as bars: kWh per quarter, coloured by price, on a time axis; the ready-by time when it is near enough. */
export function crChart(m, f, { maxTicks = 6 } = {}) {
  const q = m.quarters;
  if (!q.length) return "";
  let t0 = Math.min(q[0].t, m.started ?? Infinity);
  let t1 = Math.max(q[q.length - 1].t + CR_Q, m.finished ?? -Infinity);
  t0 = Math.floor(t0 / CR_Q) * CR_Q; t1 = Math.ceil(t1 / CR_Q) * CR_Q;
  let mark = null;
  if (m.deadline != null && m.deadline > t0) {
    if (m.deadline <= t1) mark = m.deadline;
    else if (m.deadline - t1 <= Math.max(t1 - t0, 3 * 3600e3)) { t1 = Math.ceil(m.deadline / CR_Q) * CR_Q; mark = m.deadline; }
  }
  const span = t1 - t0;
  const pos = (t) => ((t - t0) / span) * 100;
  const prices = q.map((x) => x.price).filter((p) => p != null);
  const lo = prices.length ? Math.min(...prices) : null; const hi = prices.length ? Math.max(...prices) : null;
  const top = Math.max(...q.map((x) => x.kwh));
  const w = (CR_Q / span) * 100;
  const bars = q.map((x) => {
    const title = [f.time(x.t), `${f.number(x.kwh, 1)} kWh`, x.price != null ? `${f.number(x.price, 2)} ${m.unit}/kWh` : null].filter(Boolean).join(" · ");
    return `<i class="pv-cr-b" data-gr="y" title="${crEsc(title)}" style="left:${pos(x.t).toFixed(2)}%;width:max(calc(${w.toFixed(2)}% - 2px),2px);height:${Math.max(6, (x.kwh / top) * 100).toFixed(1)}%;--c:${crPriceColor(x.price, lo, hi)}"></i>`;
  }).join("");
  const markHtml = mark != null
    ? `<span class="pv-cr-mark" style="left:${pos(mark).toFixed(2)}%"${pos(mark) > 70 ? ' data-edge="r"' : ""}><b>Klar ${crEsc(f.time(mark))}</b></span>` : "";
  const hours = span / 3600e3;
  const step = [1, 2, 3, 4, 6, 12].find((s) => hours / s <= maxTicks) || 24;
  const ticks = [];
  for (let t = Math.ceil(t0 / 3600e3) * 3600e3; t < t1; t += 3600e3) {
    const h = f.hour(new Date(t)); const left = pos(t);
    if (h % step || left < 7 || left > 93) continue;
    ticks.push(`<span style="left:${left.toFixed(2)}%">${String(h).padStart(2, "0")}:00</span>`);
  }
  const legend = lo != null
    ? `<p class="pv-cr-lg"><i aria-hidden="true"></i>billig → dyr${hi - lo >= 0.01 ? ` · ${f.number(lo, 2)}–${f.number(hi, 2)} ${m.unit}/kWh` : ` · ${f.number(lo, 2)} ${m.unit}/kWh`}</p>` : "";
  return `<div class="pv-cr-plot" role="img" aria-label="Opladning pr. kvarter, farvet efter elprisen">${bars}${markHtml}</div><div class="pv-cr-ax" aria-hidden="true">${ticks.join("")}</div>${legend}`;
}

const crTile = (label, value, unit, cls = "") => `<div class="pv-cr-tile${cls ? ` ${cls}` : ""}"><b>${crEsc(value)}${unit && value !== CR_DASH ? `<i>${crEsc(unit)}</i>` : ""}</b><small>${crEsc(label)}</small></div>`;

/** The section's inner HTML. */
export function crHtml(m, f, { phone = false } = {}) {
  const course = crCourse(m, f);
  const saved = m.saved != null && m.saved >= 1 ? m.saved : null;
  const tiles = [
    crTile("Pris", f.number(m.cost, 2), m.unit),
    crTile("Energi", f.number(m.kwh, 1), "kWh"),
    m.avg != null ? crTile("Gns. pris", f.number(m.avg, 2), `${m.unit}/kWh`) : "",
    saved != null ? crTile("Sparet", f.number(saved, 2), m.unit, "ok") : "",
  ].filter(Boolean);
  const savedTitle = saved != null ? ` title="${crEsc(`Sparet ${f.number(saved, 2)} ${m.unit} ved at vente på billig strøm`)}"` : "";
  const chart = crChart(m, f, { maxTicks: phone ? 4 : 6 });
  const out = m.phase === "unplugged" ? `<p class="pv-cr-out">${crIcon("mdi:power-plug-off-outline")}<span>Stikket er taget ud – forsvinder om lidt</span></p>` : "";
  return `<div class="pv-cr-h">
    <span class="pv-cr-ic" aria-hidden="true">${crIcon(m.reached ? "mdi:check-circle" : "mdi:battery-alert-variant-outline")}</span>
    <span class="pv-cr-t"><b>${crEsc(crHeadline(m, f))}</b>${course.parts.length ? `<small>${course.parts.map((x, i) => `<span${i === course.late ? ' data-late=""' : ""}>${crEsc(x)}</span>`).join(" · ")}</small>` : ""}</span>
    <button type="button" class="pv-cr-go" data-pvcr="open" aria-haspopup="dialog"><span>Se forløbet</span><i class="pv-chev2" aria-hidden="true"></i></button>
  </div>${out}
  <div class="pv-cr-body${chart ? "" : " solo"}"><div class="pv-cr-k" data-n="${tiles.length}" style="--n:${tiles.length}"${savedTitle}>${tiles.join("")}</div>${chart ? `<div class="pv-cr-c">${chart}</div>` : ""}</div>`;
}

/** The detail dialog's body: the course, figures and every charging period. */
export function crDetailHtml(m, f) {
  const dur = f.duration || crDuration;
  const kr = (n) => `${f.number(n, 2)} ${m.unit}`;
  const rows = [];
  const row = (label, value, cls = "") => { if (value) rows.push(`<div${cls ? ` class="${cls}"` : ""}><dt>${crEsc(label)}</dt><dd>${crEsc(value)}</dd></div>`); };
  row("Sat til", m.plugged != null ? f.time(m.plugged) : "");
  row("Ladede", m.started != null && m.finished != null ? `${f.time(m.started)}–${f.time(m.finished)}${m.starts > 1 ? ` · ${f.number(m.starts, 0)} omgange` : ""}` : "");
  if (m.unplugged != null) row("Taget ud", f.time(m.unplugged));
  row("Batteri", m.socStart != null && m.socEnd != null ? `${f.number(m.socStart, 0)} → ${f.number(m.socEnd, 0)} %${m.target != null ? ` (mål ${f.number(m.target, 0)} %)` : ""}`
    : m.socEnd != null ? `${f.number(m.socEnd, 0)} %` : "");
  if (m.deadline != null && m.margin != null) {
    const when = crWhen(m, f);
    row("Klar til", m.margin >= 1440 ? `${when} · i god tid` : m.margin >= 1 ? `${when} · ${dur(m.margin)} før` : m.margin > -1 ? `${when} · til tiden` : `${when} · ${dur(-m.margin)} for sent`, m.margin <= -1 ? "warn" : "");
  }
  row("Energi", m.kwh != null ? `${f.number(m.kwh, 1)} kWh` : "");
  row("Pris", m.cost != null ? `${kr(m.cost)}${m.avg != null ? ` · ${f.number(m.avg, 2)} ${m.unit}/kWh` : ""}` : "");
  if (m.costNow != null) row("Med det samme", kr(m.costNow));
  if (m.saved != null && m.saved >= 1) row("Sparet", kr(m.saved), "ok");
  row("Effekt", m.maxKw != null ? `højst ${f.number(m.maxKw, 1)} kW${m.avgKw != null ? ` · i snit ${f.number(m.avgKw, 1)} kW` : ""}` : m.avgKw != null ? `i snit ${f.number(m.avgKw, 1)} kW` : "");
  if (m.solar != null && m.solar >= 1) row("Solstrøm", `${f.number(m.solar, 0)} %`);
  if (m.co2 != null) row("CO₂", `${f.number(m.co2, 1)} kg`);
  const periods = m.periods.filter((p) => p.e != null).map((p) => `<li><b>${crEsc(`${f.time(p.s)}–${f.time(p.e)}`)}</b><span>${crEsc([p.kwh != null ? `${f.number(p.kwh, 1)} kWh` : null, p.cost != null ? kr(p.cost) : null].filter(Boolean).join(" · "))}</span></li>`).join("");
  const saving = m.saved != null && m.saved >= 1
    ? `<p class="pv-crd-save">${crIcon("mdi:piggy-bank-outline")}<span>Sparet <b>${crEsc(kr(m.saved))}</b> ved at vente på billig strøm${m.costNow != null ? ` – med det samme havde det kostet ${crEsc(kr(m.costNow))}` : ""}.</span></p>` : "";
  return `<h3>${crEsc(crHeadline(m, f))}</h3>${saving}<dl class="pv-crd-l">${rows.join("")}</dl>${periods ? `<h4>Ladeperioder</h4><ul class="pv-crd-p">${periods}</ul>` : ""}`;
}
