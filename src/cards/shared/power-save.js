// Low power mode ("sparetilstand") state shared by the power save card, the header "næste" line and the front status
// tile (Claude AI, 2026-12-02). Pure functions over hass.states so all three say the same thing. Every field is optional:
// the integration may add or drop attributes, so unknown shapes fall back to "nothing to show" instead of throwing.

export const LEVEL_COLORS = { Let: "#4ade80", Mellem: "#fbbf24", Fuld: "#f87171", "Høj": "#f87171" };
/** The level as the cards show it: the integration's "Fuld" is called "Høj" (the stored value stays "Fuld"). */
export const levelName = (x) => (x === "Fuld" ? "Høj" : x);
// Colour scale by level number (Claude AI, 2026-12-03; the integration may get 1–5 levels): green, yellow, orange, red, purple,
// picked by how many levels there are so 3 levels keep green / yellow / red.
const SCALE = ["#4ade80", "#fbbf24", "#fb923c", "#f87171", "#d946ef"];
const PICK = { 1: [3], 2: [1, 3], 3: [0, 1, 3], 4: [0, 1, 2, 3], 5: [0, 1, 2, 3, 4] };
export const DEFAULT_LEVELS = ["Let", "Mellem", "Fuld"];
/** The level names in order: a sensor attribute `niveauer` (list of 1–5 names, or [{ navn }]) wins, else Let / Mellem / Fuld. */
export function levelNames(...lists) {
  for (const l of lists) {
    if (!Array.isArray(l) || !l.length || l.length > 5) continue;
    const n = l.map((x) => (typeof x === "string" ? x : x?.navn ?? x?.name ?? x?.niveau)).filter((x) => typeof x === "string" && x);
    if (n.length === l.length) return n;
  }
  return DEFAULT_LEVELS;
}
/** { name: colour } for the levels in order. */
export function levelColors(names = DEFAULT_LEVELS) {
  const idx = PICK[names.length] || PICK[3], out = {};
  names.forEach((n, i) => { out[n] = SCALE[idx[Math.min(i, idx.length - 1)]]; });
  return out;
}
/** One level's colour (unknown names fall back to the fixed Let/Mellem/Fuld colours). */
export function levelColor(name, names = DEFAULT_LEVELS) { return levelColors(names)[name] || LEVEL_COLORS[name] || null; }
const BAD = ["unknown", "unavailable", "", undefined, null];
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const p2 = (n) => String(n).padStart(2, "0");
export const clock = (d) => `${p2(d.getHours())}.${p2(d.getMinutes())}`;
export const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const isoDay = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const date = (v) => { const d = v instanceof Date ? v : new Date(v); return Number.isFinite(d.getTime()) ? d : null; };

/** "3,20 kr" – whole kroner from 100 or when whole. */
export function money(v) {
  const n = num(v) ?? 0, d = n >= 100 || Number.isInteger(n) ? 0 : 2;
  return `${n.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d })} kr`;
}
/** "ca. 21 kr" for a day total – whole kroner from 10 kr, else two decimals. */
export function moneyRound(v) {
  const n = num(v) ?? 0;
  return n >= 10 ? `${Math.round(n).toLocaleString("da-DK")} kr` : money(n);
}

// Group names as the integration's sparet_i_dag attribute `dele` writes them → "mest på …".
const DEFINITE = { lys: "lyset", pynt: "pynten", "julelys og pynt": "pynten", skærm: "skærmen", varmepumper: "varmepumperne", ventilation: "ventilationen",
  udsugning: "udsugningen", "standby-stik": "standby-stikkene", stik: "stikkene", "lys i rummene": "lyset" };
/** "varmepumperne" for "Varmepumper"; unknown names are lower-cased. */
export function definite(name) {
  const k = String(name || "").trim().toLowerCase();
  return DEFINITE[k] || k;
}

/** The entity ids for one low power mode: the given ones, else `<domain>.<base>_…` when that entity exists. */
export function psIds(hass, cfg = {}) {
  const S = hass?.states || {};
  let base = cfg.base;
  if (!base && cfg.entity) base = String(cfg.entity).split(".")[1]?.replace(/_status$/, "");
  const pick = (given, id) => given || (base && S[id] ? id : undefined);
  return {
    entity: cfg.entity && !/_status$/.test(cfg.entity) ? cfg.entity : pick(undefined, `switch.${base}`) || cfg.entity,
    level: pick(cfg.level, `sensor.${base}_aktivt_niveau`),
    plan: pick(cfg.plan, `sensor.${base}_plan`),
    plan_active: pick(cfg.plan_active, `binary_sensor.${base}_plan_aktiv_nu`),
    saved_today: pick(cfg.saved_today, `sensor.${base}_sparet_i_dag`),
    parts: pick(cfg.parts, `sensor.${base}_dele`),
    status: pick(cfg.status, `sensor.${base}_status`),
    off_now: pick(cfg.off_now, `sensor.${base}_slukket_nu`), // b25: what is switched off right now (count)
  };
}

/** Today's saving: { kr, best } where best = the group that saved most ({ name, kr }) – kr 0 when the day is not today. */
export function savedToday(st, now = new Date()) {
  if (!st || BAD.includes(st.state)) return { kr: null, best: null };
  const a = st.attributes || {};
  if (a.dato && a.dato !== isoDay(now)) return { kr: 0, best: null };
  let best = null;
  if (a.dele && typeof a.dele === "object" && !Array.isArray(a.dele)) {
    for (const [name, v] of Object.entries(a.dele)) {
      const k = num(v && typeof v === "object" ? v.kr : v);
      if (k != null && k > 0 && (!best || k > best.kr)) best = { name, kr: k };
    }
  }
  return { kr: num(st.state), best };
}

/** "Sparede ca. 21 kr i dag – mest på varmepumperne" (or "" under half a krone). */
export function daySummary(kr, best) {
  if (!(num(kr) >= 0.5)) return "";
  const most = best && num(best.kr) > 0 && num(best.kr) < num(kr) - 0.005 ? ` – mest på ${definite(best.name)}` : best && num(best.kr) > 0 ? ` – alt på ${definite(best.name)}` : "";
  return `Sparede ca. ${moneyRound(kr)} i dag${most}`;
}

/** Plan periods that will run ({ s, e, niveauer }) from the plan sensor: `perioder` that are in `blocks`, else the blocks. */
export function runBlocks(planState) {
  const a = planState?.attributes || {};
  const blocks = (Array.isArray(a.blocks) ? a.blocks : []).map((b) => ({ s: date(b?.start), e: date(b?.end ?? b?.slut) })).filter((b) => b.s && b.e);
  const per = Array.isArray(a.perioder) ? a.perioder : [];
  return blocks.map((b) => {
    const p = per.find((x) => date(x?.start)?.getTime() === b.s.getTime());
    const niveauer = (Array.isArray(p?.niveauer) ? p.niveauer : []).map((x) => ({ s: date(x?.start), e: date(x?.slut ?? x?.end), niveau: x?.niveau }))
      .filter((x) => x.s && x.e && x.e > x.s);
    return { s: b.s, e: b.e, maks: num(p?.maks), niveauer };
  }).sort((x, y) => x.s - y.s);
}

/**
 * Everything the front needs in one object:
 * { ok, on, level, period: {s,e,niveauer}|null, end: Date|null, progress: 0..1|null, next: {s,e}|null,
 *   saved: kr|null (today), best: { name, kr }|null (the group that saved most today), dry: bool (test run),
 *   pause: Date|null (integration b21: paused until then; only while the main switch is off) }
 */
export function psNow(hass, ids, now = new Date()) {
  const S = (id) => (id ? hass?.states?.[id] : undefined);
  const main = S(ids.entity);
  const ok = !!main && !BAD.includes(main.state);
  const on = ok && main.state === "on";
  const lv = S(ids.level)?.state;
  const level = !BAD.includes(lv) ? lv : main?.attributes?.aktivt_niveau || "";
  const blocks = runBlocks(S(ids.plan));
  let period = on ? blocks.find((b) => b.s <= now && now < b.e) || null : null;
  let end = null;
  const pa = S(ids.plan_active);
  if (on && pa?.state === "on") end = date(pa.attributes?.slut);
  if (period && !end) end = period.e;
  if (period && end && Math.abs(end - period.e) > 6e4) period = { ...period, e: end };
  const progress = period ? Math.min(1, Math.max(0, (now - period.s) / (period.e - period.s))) : null;
  const next = blocks.find((b) => b.s > now) || null;
  const { kr, best } = savedToday(S(ids.saved_today), now);
  const dry = !!(main?.attributes?.provekorsel ?? S(ids.parts)?.attributes?.provekorsel);
  // b21 pause: main switch pause_til, else sensor.<base>_status, else the parts sensor's `pause` (all optional).
  const later = (v) => { const d = v ? date(v) : null; return d && d > now ? d : null; };
  const statusId = ids.status || (ids.entity ? `sensor.${String(ids.entity).split(".")[1]?.replace(/_status$/, "")}_status` : undefined);
  const pause = ok && !on ? later(main?.attributes?.pause_til) || later(S(statusId)?.attributes?.pause_til) || later(S(ids.parts)?.attributes?.pause?.til) : null;
  return { ok, on, level, period, end, progress, next, saved: kr, best, dry, pause };
}

/** A pause end as words: "til kl. 15.30", "til i morgen kl. 06.00" or "resten af dagen" (a pause to midnight). */
export function pauseWhen(now, d) {
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (Math.abs(d - mid) <= 6e4) return "resten af dagen";
  const day = sameDay(now, d) ? "" : sameDay(mid, d) ? "i morgen " : `${d.toLocaleDateString("da-DK", { weekday: "long" })} `;
  return `til ${day}kl. ${clock(d)}`;
}

/** "5 t 20 min" / "12 min" – time left. */
export function left(ms) {
  const m = Math.max(0, Math.round(ms / 6e4)), h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} t${r ? ` ${r} min` : ""}` : `${r} min`;
}
